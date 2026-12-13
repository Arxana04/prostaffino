import type { FastifyInstance, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { AuthFailure } from '../auth/access.js';
import type { Permission, Staff } from '../auth/access.js';
import { withTransaction } from '../db/transaction.js';
import { noticeVersion } from '../intake/config.js';
import { pageQuery, pagination } from '../recruitment/pagination.js';
import type { PageRow } from '../recruitment/pagination.js';

const uuid = z.uuid();
const caseParams = z.strictObject({ privacyId: uuid });
const candidateParams = z.strictObject({ candidateId: uuid });
const days = z.number().int().min(1).max(3650);
const resolution = z.enum(['review_completed', 'approved_withdrawal', 'approved_deletion', 'approved_correction', 'declined']);
const updateCase = z.strictObject({
  reviewerId: uuid.optional(),
  status: z.enum(['in_review', 'resolved', 'denied']).optional(),
  resolutionCode: resolution.optional(),
}).refine(value => Object.keys(value).length > 0);
const write = { config: { rateLimit: { max: 24, timeWindow: '1 minute' } } };
const missing = () => new AuthFailure(404, 'NOT_FOUND', 'The resource was not found.');
const conflict = (message: string) => new AuthFailure(409, 'CONFLICT', message);
const unavailable = () => new AuthFailure(503, 'UNAVAILABLE', 'Local maintenance data is temporarily unavailable.');

type PrivacyCase = {
  id: string; candidateId: string | null; reviewerId: string | null;
  type: 'access' | 'correction' | 'withdrawal' | 'deletion';
  status: 'verified' | 'in_review' | 'resolved' | 'denied';
  dueAt: Date; createdAt: Date; resolutionCode: string | null;
};
type Policy = { version: number; candidateDays: number; auditDays: number; backupDays: number; noticeVersion: string };
const caseColumns = `p.id, p.candidate_id AS "candidateId", p.kind AS type, p.state AS status,
  p.reviewer_id AS "reviewerId", p.due_at AS "dueAt", p.created_at AS "createdAt", p.resolution_code AS "resolutionCode"`;
const caseScope = `p.verified_at IS NOT NULL AND ($2::boolean OR p.reviewer_id = $1)`;
const policySelect = `SELECT p.version, p.candidate_days AS "candidateDays", p.audit_days AS "auditDays",
  p.backup_days AS "backupDays", n.version AS "noticeVersion"
  FROM recruitment.retention_policy p JOIN recruitment.notice_versions n ON n.id = p.notice_version_id
  WHERE p.effective_at <= now() ORDER BY p.effective_at DESC, p.version DESC LIMIT 1`;

function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.infer<Schema> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new AuthFailure(400, 'INVALID_REQUEST', 'Check the submitted fields.');
  return parsed.data;
}
const viewer = (staff: Staff) => [staff.id, staff.role === 'owner'] as const;

async function audit(db: pg.Pool | pg.PoolClient, staff: Staff, requestId: string, action: string, type: string,
  id: string | null, metadata: Record<string, string | number> = {}) {
  await db.query(`INSERT INTO recruitment.audit_logs (actor_id, request_id, action, resource_type, resource_id, outcome, metadata)
    VALUES ($1,$2,$3,$4,$5,'success',$6)`, [staff.id, requestId, action, type, id, metadata]);
}

export function registerPrivacyAdminRoutes(api: FastifyInstance, pool: pg.Pool, auditPool: pg.Pool | undefined,
  secret: string, defaultCandidateDays: number,
  permit: (request: FastifyRequest, permission: Permission, fresh?: boolean) => Promise<{ staff: Staff }>) {
  const fallbackPolicy: Policy = { version: 0, candidateDays: defaultCandidateDays, auditDays: 90, backupDays: 30, noticeVersion };
  const reader = () => {
    if (!auditPool) throw unavailable();
    return auditPool;
  };
  async function policy(db: pg.Pool | pg.PoolClient = pool) {
    return (await db.query<Policy>(policySelect)).rows[0] ?? fallbackPolicy;
  }
  async function detail(staff: Staff, id: string, db: pg.Pool | pg.PoolClient = pool, lock = false) {
    const { rows } = await db.query<PrivacyCase>(`SELECT ${caseColumns} FROM recruitment.privacy_requests p
      WHERE ${caseScope} AND p.id=$3 ${lock ? 'FOR UPDATE OF p' : ''}`, [...viewer(staff), id]);
    if (!rows[0]) throw missing();
    return rows[0];
  }

  api.get('/admin/privacy-requests', async request => {
    const { staff } = await permit(request, 'privacy:review');
    const page = pagination(secret, staff, 'privacy-cases', parse(pageQuery, request.query));
    const { rows } = await pool.query<PageRow & PrivacyCase>(`SELECT ${caseColumns}, p.created_at::text AS "pageTime"
      FROM recruitment.privacy_requests p WHERE ${caseScope}
      AND ($3::timestamptz IS NULL OR (p.created_at,p.id)<($3,$4::uuid)) ORDER BY p.created_at DESC,p.id DESC LIMIT $5`,
    [...viewer(staff), ...page.args]);
    return page.finish(rows);
  });

  api.get('/admin/privacy-reviewers', async request => {
    const { staff } = await permit(request, 'policy:manage');
    const page = pagination(secret, staff, 'privacy-reviewers', parse(pageQuery, request.query));
    const { rows } = await pool.query<PageRow & { displayName: string }>(`SELECT id, display_name AS "displayName",
      '0' AS "pageTime" FROM recruitment.staff WHERE role='admin' AND state='active'
      AND ($1::uuid IS NULL OR id<$1) ORDER BY id DESC LIMIT $2`, [page.args[1], page.args[2]]);
    return page.finish(rows);
  });

  api.get('/admin/privacy-requests/:privacyId', async request => {
    const { staff } = await permit(request, 'privacy:review');
    const item = await detail(staff, parse(caseParams, request.params).privacyId);
    const { rows } = await pool.query<{ fullName: string; email: string; holdUntil: Date | null }>(`
      SELECT c.full_name AS "fullName", c.email, c.hold_until AS "holdUntil"
      FROM recruitment.privacy_requests p JOIN recruitment.candidates c ON c.id=p.candidate_id
      WHERE ${caseScope} AND p.id=$3 AND c.state <> 'purging'
        AND NOT EXISTS (SELECT 1 FROM recruitment.deletion_markers d WHERE d.candidate_id=c.id)`,
    [...viewer(staff), item.id]);
    await audit(pool, staff, request.id, 'privacy.accessed', 'privacy', item.id);
    return { ...item, candidate: rows[0] ?? null };
  });

  api.patch('/admin/privacy-requests/:privacyId', write, async request => {
    const { staff } = await permit(request, 'privacy:review');
    const { privacyId } = parse(caseParams, request.params);
    const input = parse(updateCase, request.body);
    if (input.reviewerId && staff.role !== 'owner') {
      throw new AuthFailure(403, 'FORBIDDEN', 'Only an owner can assign a privacy reviewer.');
    }
    return withTransaction(pool, async db => {
      const current = await detail(staff, privacyId, db, true);
      if (current.status === 'resolved' || current.status === 'denied') throw conflict('This privacy case is closed.');
      if (input.reviewerId && !(await db.query("SELECT id FROM recruitment.staff WHERE id=$1 AND role='admin' AND state='active'",
        [input.reviewerId])).rowCount) throw missing();

      const status = input.status ?? current.status;
      if ((status === 'resolved' || status === 'denied') && current.status !== 'in_review') {
        throw conflict('Start staff review before closing the case.');
      }
      if (status === 'denied' && input.resolutionCode !== 'declined') throw conflict('Record the declined decision.');
      if (status === 'resolved') {
        const required = current.type === 'access' ? 'review_completed' : 'approved_' + current.type;
        if (input.resolutionCode !== required && input.resolutionCode !== 'review_completed') throw conflict('Record the review decision.');
        if (input.resolutionCode !== 'review_completed' && !current.candidateId) {
          throw conflict('The case needs manual identity review before approving a candidate action.');
        }
      } else if (status !== 'denied' && input.resolutionCode) {
        throw conflict('A resolution code belongs to a closing decision.');
      }

      const { rows } = await db.query<PrivacyCase>(`UPDATE recruitment.privacy_requests p SET
        reviewer_id=coalesce($2, reviewer_id), state=$3, resolution_code=$4, updated_at=now()
        WHERE id=$1 RETURNING ${caseColumns}`, [privacyId, input.reviewerId ?? null, status, input.resolutionCode ?? null]);
      await audit(db, staff, request.id, 'privacy.' + (input.status ?? 'assigned'), 'privacy', privacyId,
        input.resolutionCode ? { resolution: input.resolutionCode } : {});
      return rows[0]!;
    });
  });

  api.put('/admin/candidates/:candidateId/hold', write, async request => {
    const { staff } = await permit(request, 'candidate:purge', true);
    const { candidateId } = parse(candidateParams, request.params);
    const { holdUntil } = parse(z.strictObject({ holdUntil: z.iso.datetime().nullable() }), request.body);
    if (holdUntil && Date.parse(holdUntil) <= Date.now()) throw conflict('Choose a future hold date.');
    return withTransaction(pool, async db => {
      const changed = await db.query(`UPDATE recruitment.candidates SET hold_until=$2, updated_at=now()
        WHERE id=$1 AND state <> 'purging' AND NOT EXISTS
          (SELECT 1 FROM recruitment.deletion_markers WHERE candidate_id=$1)`, [candidateId, holdUntil]);
      if (!changed.rowCount) throw missing();
      await audit(db, staff, request.id, holdUntil ? 'candidate.hold_set' : 'candidate.hold_released', 'candidate', candidateId);
      return { holdUntil };
    });
  });

  api.post('/admin/candidates/:candidateId/purge', write, async (request, reply) => {
    const { staff } = await permit(request, 'candidate:purge', true);
    const { candidateId } = parse(candidateParams, request.params);
    const input = parse(z.strictObject({
      reasonCode: z.enum(['verified_privacy_request', 'approved_retention', 'authorized_correction']),
      privacyRequestId: uuid.optional(),
    }), request.body);
    await withTransaction(pool, async db => {
      const result = await db.query<{ state: string; held: boolean; due: boolean }>(`SELECT state,
        coalesce(hold_until > now(), false) AS held, retention_due_at <= now() AS due
        FROM recruitment.candidates WHERE id=$1 FOR UPDATE`, [candidateId]);
      const candidate = result.rows[0];
      if (!candidate) throw missing();
      if (candidate.held) throw conflict('This candidate is under an active preservation hold.');
      if (candidate.state === 'purging') return;
      if (input.reasonCode === 'approved_retention') {
        if (!candidate.due) throw conflict('The candidate retention period has not ended.');
      } else {
        if (!input.privacyRequestId) throw conflict('An approved and verified privacy case is required.');
        const item = await detail(staff, input.privacyRequestId, db, true);
        const needed = input.reasonCode === 'authorized_correction' ? 'approved_correction' : 'approved_deletion';
        if (item.candidateId !== candidateId || item.status !== 'resolved' || item.resolutionCode !== needed) {
          throw conflict('This privacy case does not approve the requested action.');
        }
      }
      await db.query("UPDATE recruitment.candidates SET state='purging', updated_at=now() WHERE id=$1", [candidateId]);
      await db.query(`INSERT INTO recruitment.background_jobs (kind, payload, dedupe_key)
        VALUES ('candidate_purge',jsonb_build_object('candidateId',$1::uuid),$1::uuid::text)
        ON CONFLICT (kind,dedupe_key) DO NOTHING`, [candidateId]);
      await audit(db, staff, request.id, 'candidate.purge_queued', 'candidate', candidateId, { reason: input.reasonCode });
    });
    return reply.code(202).send({ message: 'Your request was received.' });
  });

  api.get('/admin/settings/retention', async request => {
    await permit(request, 'policy:manage', true);
    return policy();
  });

  api.put('/admin/settings/retention', write, async request => {
    const { staff } = await permit(request, 'policy:manage', true);
    const input = parse(z.strictObject({
      expectedVersion: z.number().int().min(0).max(2147483646), candidateDays: days, auditDays: days,
      backupDays: days.optional(), noticeVersion: z.string().trim().min(1).max(40),
    }), request.body);
    return withTransaction(pool, async db => {
      await db.query('SELECT pg_advisory_xact_lock(472916, 6)');
      const previous = await policy(db);
      if (previous.version !== input.expectedVersion) throw conflict('The policy has changed. Refresh and try again.');
      const backupDays = input.backupDays ?? previous.backupDays;
      const saved = await db.query<{ id: string; version: number }>(`INSERT INTO recruitment.retention_policy
        (version,notice_version_id,candidate_days,audit_days,backup_days,changed_by,effective_at)
        SELECT $1,n.id,$2,$3,$4,$5,now() FROM recruitment.notice_versions n
        WHERE n.version=$6 AND n.locale='en' AND n.purpose='recruitment' AND n.published_at <= now()
        RETURNING id,version`, [previous.version + 1, input.candidateDays, input.auditDays, backupDays, staff.id, input.noticeVersion]);
      if (!saved.rows[0]) throw conflict('Select a published recruitment privacy notice.');
      await audit(db, staff, request.id, 'retention.activated', 'retention', saved.rows[0].id, { version: saved.rows[0].version });
      return { version: saved.rows[0].version, candidateDays: input.candidateDays, auditDays: input.auditDays,
        backupDays, noticeVersion: input.noticeVersion };
    });
  });

  api.get('/admin/audit-events', async request => {
    const { staff } = await permit(request, 'audit:read', true);
    const page = pagination(secret, staff, 'audit-events', parse(pageQuery, request.query));
    const { rows } = await reader().query<PageRow>(`SELECT id, actor_id AS "actorId", action,
      resource_type AS "resourceType", resource_id AS "resourceId", outcome, request_id AS "requestId",
      occurred_at AS "occurredAt", occurred_at::text AS "pageTime"
      FROM recruitment.audit_logs
      WHERE ($1::timestamptz IS NULL OR (occurred_at,id)<($1,$2::uuid))
      ORDER BY occurred_at DESC,id DESC LIMIT $3`, [...page.args]);
    await audit(pool, staff, request.id, 'audit.accessed', 'audit', null);
    return page.finish(rows);
  });

  api.get('/admin/operational-alerts', async request => {
    await permit(request, 'audit:read', true);
    const { rows } = await reader().query(`SELECT id, code, state, attempts, created_at AS "createdAt",
      updated_at AS "updatedAt" FROM recruitment.local_operational_alerts ORDER BY created_at DESC LIMIT 40`);
    return { items: rows };
  });
}
