import { createHash, createHmac, randomUUID } from 'node:crypto';
import { statfs } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { z } from 'zod';
import { lockCandidateStorage } from '../db/candidate-lock.js';
import { withTransaction } from '../db/transaction.js';
import { readScannerVersion } from '../intake/clamav.js';
import { createLeasedJobs } from '../intake/leased-jobs.js';
import type { LeasedJob } from '../intake/leased-jobs.js';
import { approved, objectPattern, quarantine } from '../intake/storage.js';
import type { ResumeStorage } from '../intake/storage.js';
import { localMail } from '../mail.js';
import type { HostedMail } from '../mail.js';

const alerts = {
  dead_jobs: 'Jobs need attention after exhausting their retries.',
  delayed_jobs: 'Background jobs are overdue or have expired leases.',
  rejected_resumes: 'ClamAV rejected one or more résumés in the last hour.',
  storage_budget: 'Tracked private résumé storage has crossed the local budget threshold.',
  storage_warning: 'Tracked private résumé storage has crossed the warning threshold.',
  storage_high: 'Tracked private résumé storage has crossed the high threshold.',
  storage_critical: 'Tracked private résumé storage has crossed the critical threshold.',
  low_disk_space: 'The local volume is running low on available storage.',
  auth_denials: 'Repeated staff sign-in or MFA denials were recorded.',
  overdue_privacy: 'Verified privacy cases are past their review deadline.',
  high_download_count: 'The local résumé download count passed its alert threshold.',
  scanner_unavailable: 'ClamAV is unavailable or its signatures are outside the allowed age.',
} as const;
type AlertCode = keyof typeof alerts;
const alertPayload = z.strictObject({ code: z.enum(Object.keys(alerts) as [AlertCode, ...AlertCode[]]) });
const purgePayload = z.strictObject({ candidateId: z.uuid() });
const privacyPayload = z.strictObject({ privacyId: z.uuid() });
const privateStorage = fileURLToPath(new URL('../../.local/resumes/', import.meta.url));
type Counts = {
  dead_jobs: string; delayed_jobs: string; rejected_resumes: string; storage_bytes: string;
  denied_logins: string; overdue_cases: string; download_count: string;
};

export async function queueExpiredCandidates(pool: pg.Pool) {
  await withTransaction(pool, async db => {
    const { rows } = await db.query<{ id: string }>(`WITH due AS (
      SELECT c.id FROM recruitment.candidates c WHERE c.state IN ('active','restricted')
        AND c.retention_due_at <= now() AND (c.hold_until IS NULL OR c.hold_until <= now())
        AND NOT EXISTS (SELECT 1 FROM recruitment.privacy_requests p
          WHERE p.candidate_id=c.id AND p.state IN ('verified','in_review'))
      ORDER BY c.retention_due_at,c.id LIMIT 20 FOR UPDATE OF c SKIP LOCKED
    ) UPDATE recruitment.candidates c SET state='purging', updated_at=now()
      FROM due WHERE c.id=due.id RETURNING c.id`);
    for (const { id } of rows) {
      await db.query(`INSERT INTO recruitment.background_jobs (kind,payload,dedupe_key)
        VALUES ('candidate_purge',jsonb_build_object('candidateId',$1::uuid),$1::uuid::text)
        ON CONFLICT DO NOTHING`, [id]);
      await db.query(`INSERT INTO recruitment.audit_logs
        (system_actor,action,resource_type,resource_id,outcome,request_id)
        VALUES ('retention-worker','candidate.purge_queued','candidate',$1,'success',$2)`, [id, randomUUID()]);
    }
  });
}

async function purgeCandidate(pool: pg.Pool, storage: ResumeStorage, candidateId: string, job: LeasedJob) {
  await withTransaction(pool, async db => {
    await lockCandidateStorage(db, candidateId);
    const lock = await db.query(`SELECT id FROM recruitment.background_jobs WHERE id=$1 AND lease_token=$2
      AND state='running' AND lease_expires_at>now() FOR UPDATE`, [job.id, job.lease_token]);
    if (!lock.rowCount) throw new Error('Purge lease changed');
    const candidate = await db.query<{ state: string; held: boolean }>(
      'SELECT state,coalesce(hold_until>now(),false) AS held FROM recruitment.candidates WHERE id=$1 FOR UPDATE', [candidateId]);
    if (!candidate.rows[0]) return;
    if (candidate.rows[0].state !== 'purging' || candidate.rows[0].held) throw new Error('Candidate is not eligible for purge');

    // Rows stay in PostgreSQL as the deletion manifest until all files are removed.
    const { rows } = await db.query<{ quarantine_key: string | null; approved_key: string | null }>(`
      SELECT quarantine_key,approved_key FROM recruitment.resume_objects WHERE candidate_id=$1`, [candidateId]);
    const keys = new Set(rows.flatMap(item => [item.quarantine_key, item.approved_key]).filter(key => key !== null));
    for (const key of keys) {
      if (!objectPattern.test(key)) throw new Error('Invalid purge object key');
      await storage.remove(quarantine, key);
      await storage.remove(approved, key);
    }

    await db.query(`DELETE FROM recruitment.background_jobs j USING recruitment.resume_objects o
      WHERE j.object_id=o.id AND o.candidate_id=$1`, [candidateId]);
    await db.query('DELETE FROM recruitment.resumes WHERE candidate_id=$1', [candidateId]);
    await db.query('DELETE FROM recruitment.resume_objects WHERE candidate_id=$1', [candidateId]);
    await db.query(`DELETE FROM recruitment.status_history h USING recruitment.applications a
      WHERE h.application_id=a.id AND a.candidate_id=$1`, [candidateId]);
    await db.query('DELETE FROM recruitment.candidate_notes WHERE candidate_id=$1', [candidateId]);
    await db.query('DELETE FROM recruitment.applications WHERE candidate_id=$1', [candidateId]);
    await db.query('DELETE FROM recruitment.candidate_assignments WHERE candidate_id=$1', [candidateId]);
    await db.query('DELETE FROM recruitment.consent_records WHERE candidate_id=$1', [candidateId]);
    await db.query('DELETE FROM recruitment.submission_requests WHERE candidate_id=$1', [candidateId]);
    await db.query('UPDATE recruitment.privacy_requests SET delivery_route_ref=NULL WHERE delivery_route_ref=$1', [candidateId]);
    await db.query(`INSERT INTO recruitment.deletion_markers (candidate_id,purged_at,retain_until)
      SELECT $1,now(),now() + make_interval(days=>greatest(90,coalesce(max(backup_days),30)+30))
      FROM recruitment.retention_policy ON CONFLICT (candidate_id) DO NOTHING`, [candidateId]);
    await db.query('DELETE FROM recruitment.candidates WHERE id=$1', [candidateId]);
    await db.query(`INSERT INTO recruitment.audit_logs
      (system_actor,action,resource_type,resource_id,outcome,request_id)
      VALUES ('retention-worker','candidate.purged','candidate',$1,'success',$2)`, [candidateId, job.id]);
  });
}

const capacitySchema = z.object({
  RESUME_STORAGE_BUDGET_BYTES: z.coerce.number().int().min(5_000_000).max(1_000_000_000_000),
  RESUME_STORAGE_WARNING_PCT: z.coerce.number().int().min(1).max(100).default(70),
  RESUME_STORAGE_HIGH_PCT: z.coerce.number().int().min(1).max(100).default(85),
  RESUME_STORAGE_CRITICAL_PCT: z.coerce.number().int().min(1).max(100).default(95),
}).refine(config => config.RESUME_STORAGE_WARNING_PCT < config.RESUME_STORAGE_HIGH_PCT
  && config.RESUME_STORAGE_HIGH_PCT < config.RESUME_STORAGE_CRITICAL_PCT);
type StorageCapacity = z.infer<typeof capacitySchema>;

export function readStorageCapacity(source: NodeJS.ProcessEnv) {
  if (!source.RESUME_STORAGE_BUDGET_BYTES && source.APP_ENV !== 'staging') return undefined;
  const parsed = capacitySchema.safeParse(source);
  if (!parsed.success) throw new Error('Invalid résumé storage budget or thresholds.');
  return parsed.data;
}

export async function observeLocalOperations(pool: pg.Pool, capacity?: StorageCapacity) {
  const [counts, free, scanner] = await Promise.all([
    pool.query<Counts>('SELECT * FROM recruitment.local_operational_counts()'),
    statfs(privateStorage, { bigint: true }).then(result => result.bavail * result.bsize, () => undefined),
    readScannerVersion().then(() => true, () => false),
  ]);
  const row = counts.rows[0]!;
  const bytes = Number(row.storage_bytes);
  const percentage = capacity ? 100 * bytes / capacity.RESUME_STORAGE_BUDGET_BYTES : 0;
  const enabled: [AlertCode, boolean][] = [
    ['dead_jobs', Number(row.dead_jobs) > 0],
    ['delayed_jobs', Number(row.delayed_jobs) > 0],
    ['rejected_resumes', Number(row.rejected_resumes) > 0],
    ['storage_budget', !capacity && bytes >= 200_000_000],
    ['storage_warning', Boolean(capacity && percentage >= capacity.RESUME_STORAGE_WARNING_PCT && percentage < capacity.RESUME_STORAGE_HIGH_PCT)],
    ['storage_high', Boolean(capacity && percentage >= capacity.RESUME_STORAGE_HIGH_PCT && percentage < capacity.RESUME_STORAGE_CRITICAL_PCT)],
    ['storage_critical', Boolean(capacity && percentage >= capacity.RESUME_STORAGE_CRITICAL_PCT)],
    ['low_disk_space', free !== undefined && free < 2_000_000_000n],
    ['auth_denials', Number(row.denied_logins) >= 10],
    ['overdue_privacy', Number(row.overdue_cases) > 0],
    ['high_download_count', Number(row.download_count) >= 25],
    ['scanner_unavailable', !scanner],
  ];
  const bucket = Math.floor(Date.now() / 3_600_000);
  for (const [code, raised] of enabled) {
    if (!raised) continue;
    await pool.query(`INSERT INTO recruitment.background_jobs (kind,payload,dedupe_key)
      VALUES ('operational_alert',jsonb_build_object('code',$1::text),$2)
      ON CONFLICT (kind,dedupe_key) DO NOTHING`, [code, code + ':' + bucket]);
  }
}

export function createMaintenance(workerPool: pg.Pool, purgePool: pg.Pool, storage: ResumeStorage, mailKey: string,
  origin = 'http://localhost:3000', mail?: HostedMail, capacity?: StorageCapacity) {
  const smtp = mail?.transport ?? localMail();
  const mailDomain = mail?.domain ?? 'prostaffino.test';
  const jobs = createLeasedJobs(workerPool, ['candidate_purge', 'privacy_verification', 'operational_alert'], async job => {
    if (job.kind === 'candidate_purge') {
      const input = purgePayload.safeParse(job.payload);
      if (!input.success) return 'INVALID_PAYLOAD';
      try {
        await purgeCandidate(purgePool, storage, input.data.candidateId, job);
        return null;
      } catch { return 'PURGE_RETRY'; }
    }
    try {
      if (job.kind === 'privacy_verification') {
        const input = privacyPayload.safeParse(job.payload);
        if (!input.success) return 'INVALID_PAYLOAD';
        const proof = createHmac('sha256', mailKey).update(input.data.privacyId).digest('base64url');
        const digest = createHash('sha256').update(proof).digest('hex');
        const { rows } = await workerPool.query<{ mailbox: string | null }>(
          'SELECT recruitment.prepare_local_privacy_mail($1,$2,$3) AS mailbox', [job.id, job.lease_token, digest]);
        const mailbox = rows[0]?.mailbox;
        if (!mailbox) return null;
        const url = new URL('/privacy', origin);
        url.hash = new URLSearchParams({ proof }).toString();
        const result = await smtp.sendMail({
          from: mail?.from ?? 'ProStaffino Local <privacy@prostaffino.test>', to: mail?.testRecipient ?? mailbox,
          messageId: '<privacy-' + job.id + '@' + mailDomain + '>',
          subject: 'Verify your ProStaffino privacy request',
          text: 'Verify your request within 30 minutes to send it for staff review:\n' + url.href,
        });
        return result.accepted.length === 1 ? null : 'MAIL_UNAVAILABLE';
      }

      const input = alertPayload.safeParse(job.payload);
      if (!input.success) return 'INVALID_PAYLOAD';
      const result = await smtp.sendMail({
        from: mail?.from ?? 'ProStaffino Local <alerts@prostaffino.test>', to: mail?.operations ?? 'ops@prostaffino.test',
        messageId: '<operational-alert-' + job.id + '@' + mailDomain + '>',
        subject: 'ProStaffino operational alert',
        text: alerts[input.data.code] + '\nReview Security & Audit: ' + new URL('/admin/security', origin).href,
      });
      return result.accepted.length === 1 ? null : 'MAIL_UNAVAILABLE';
    } catch { return 'MAIL_UNAVAILABLE'; }
  });
  return {
    runOnce: jobs.runOnce,
    async enforceRetention() {
      await queueExpiredCandidates(purgePool);
      await purgePool.query('SELECT recruitment.trim_local_privacy_and_audit()');
    },
    observe: () => observeLocalOperations(workerPool, capacity),
  };
}
