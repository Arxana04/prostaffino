import { createHash, randomUUID } from 'node:crypto';
import type pg from 'pg';
import { withTransaction } from '../db/transaction.js';
import { z } from 'zod';
import { maxResumeBytes, noticeVersion } from './config.js';
import { IntakeFailure, unavailable } from './files.js';
import { resumeMediaTypes } from './resume-formats.js';
import type { ResumeFormat } from './resume-formats.js';
import { talentNoticeVersion, talentProfile } from './talent-profile.js';

const base = {
  fullName: z.string().trim().min(2).max(120),
  email: z.email().max(254).transform(value => value.toLowerCase()),
  phone: z.string().regex(/^\+[1-9][0-9]{6,14}$/),
  location: z.string().trim().min(2).max(160),
};
const position = {
  sourceJobSlug: z.string().max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
};
const submission = {
  recruitmentConsent: z.literal(true),
  privacyNoticeAcknowledged: z.literal(true),
  privacyNoticeVersion: z.string().min(1).max(40),
  resumeSha256: z.string().regex(/^[a-f0-9]{64}$/),
  turnstileToken: z.string().min(1).max(2048),
};
const legacyManifest = z.strictObject({
  ...base,
  experienceYears: z.number().min(0).max(80).multipleOf(0.5),
  preferredRole: z.string().trim().min(2).max(160),
  qualifications: z.string().trim().max(1000).optional(),
  ...position,
  ...submission,
});
const talentManifest = z.strictObject({
  ...base,
  ...position,
  preferredRole: z.string().trim().min(2).max(160).optional(),
  talentProfile,
  resumeFormat: z.enum(['pdf', 'docx']),
  ...submission,
});
export const candidateManifest = z.union([legacyManifest, talentManifest]);

export type Manifest = z.infer<typeof candidateManifest>;
type FingerprintInput = Omit<z.infer<typeof legacyManifest>, 'turnstileToken'> | Omit<z.infer<typeof talentManifest>, 'turnstileToken'>;
const hash = (input: string) => createHash('sha256').update(input).digest('hex');

export type RequestIdentity = { key: string; fingerprint: string };
export const identity = (key: string, manifest: FingerprintInput): RequestIdentity => ({
  key: hash(key.toLowerCase()),
  fingerprint: hash(JSON.stringify(manifest)),
});

type Reservation = RequestIdentity & { token: string; objectKey: string };
type Receipt = { fingerprint: string; state: 'reserved' | 'accepted' | 'retryable' };

function requireEquivalent(receipt: Receipt | undefined, request: RequestIdentity) {
  if (receipt && receipt.fingerprint !== request.fingerprint) {
    throw new IntakeFailure(409, 'IDEMPOTENCY_CONFLICT', 'This retry uses different application details. Start a new submission.');
  }
}

export function createIntakeRepository(pool: pg.Pool, retentionDays: number) {
  async function receipt(request: RequestIdentity, db: pg.Pool | pg.PoolClient = pool) {
    const { rows } = await db.query<Receipt>(`
      SELECT fingerprint, state FROM recruitment.submission_requests
      WHERE operation = 'candidate' AND key_digest = $1
    `, [request.key]);
    requireEquivalent(rows[0], request);
    return rows[0];
  }

  async function reserve(request: RequestIdentity, format: ResumeFormat) {
    return withTransaction(pool, async db => {
      await db.query('SELECT pg_advisory_xact_lock(472916, 3)');
      const existing = await receipt(request, db);
      if (existing?.state === 'accepted') return null;

      const { rows } = await db.query<{ pressure: string }>('SELECT recruitment.intake_pressure() AS pressure');
      if (!rows[0] || Number(rows[0].pressure) + maxResumeBytes > 250_000_000) throw unavailable();
      const reservation = { ...request, token: randomUUID(), objectKey: randomUUID() + '.' + format };
      const result = await db.query(`
        INSERT INTO recruitment.submission_requests
          (operation, key_digest, fingerprint, state, lease_token, lease_expires_at, expires_at, temporary_object_key)
        VALUES ('candidate', $1, $2, 'reserved', $3, now() + interval '90 seconds', now() + interval '48 hours', $4)
        ON CONFLICT (operation, key_digest) DO UPDATE
        SET state = 'reserved', lease_token = excluded.lease_token, lease_expires_at = excluded.lease_expires_at,
          expires_at = excluded.expires_at, temporary_object_key = excluded.temporary_object_key, updated_at = now()
        WHERE recruitment.submission_requests.fingerprint = excluded.fingerprint
          AND (recruitment.submission_requests.state = 'retryable'
            OR (recruitment.submission_requests.state = 'reserved' AND recruitment.submission_requests.lease_expires_at < now()))
      `, [request.key, request.fingerprint, reservation.token, reservation.objectKey]);
      if (result.rowCount !== 1) {
        if ((await receipt(request, db))?.state === 'accepted') return null;
        throw new IntakeFailure(409, 'SUBMISSION_IN_PROGRESS', 'This application is still being received. Try again shortly.');
      }
      return reservation;
    });
  }

  async function accept(reservation: Reservation, manifest: FingerprintInput, bytes: number) {
    return withTransaction(pool, async db => {
      const configured = await db.query<{ days: number; version: string }>(`
        SELECT policy.candidate_days AS days, notice.version FROM recruitment.retention_policy policy
        JOIN recruitment.notice_versions notice ON notice.id = policy.notice_version_id
        WHERE policy.effective_at <= now() ORDER BY policy.effective_at DESC, policy.version DESC LIMIT 1`);
      const current = configured.rows[0] ?? { days: retentionDays, version: noticeVersion };
      const expectedNotice = 'talentProfile' in manifest ? talentNoticeVersion : current.version;
      if (manifest.privacyNoticeVersion !== expectedNotice) {
        throw new IntakeFailure(422, 'NOTICE_VERSION_CHANGED', 'Refresh the application form and acknowledge the current privacy notice.');
      }
      const candidate = await db.query<{ id: string }>(`
        INSERT INTO recruitment.candidates (full_name, email, phone, location, experience_years,
          preferred_role, qualifications, retention_due_at, source_job_slug, talent_profile)
        VALUES ($1, $2, $3, $4, $5, $6, $7, now() + make_interval(days => $8), $9, $10)
        RETURNING id
      `, [manifest.fullName, manifest.email, manifest.phone, manifest.location, 'experienceYears' in manifest ? manifest.experienceYears : null,
        manifest.preferredRole ?? null, 'qualifications' in manifest ? manifest.qualifications || null : null,
        current.days, manifest.sourceJobSlug ?? null, 'talentProfile' in manifest ? manifest.talentProfile : null]);
      const candidateId = candidate.rows[0]?.id;
      const object = await db.query<{ id: string }>(`
        INSERT INTO recruitment.resume_objects (candidate_id, quarantine_key, sha256, size_bytes, media_type)
        VALUES ($1, $2, $3, $4, $5) RETURNING id
      `, [candidateId, reservation.objectKey, manifest.resumeSha256, bytes, resumeMediaTypes['resumeFormat' in manifest ? manifest.resumeFormat : 'pdf']]);
      const objectId = object.rows[0]?.id;
      await db.query('INSERT INTO recruitment.resumes (candidate_id, object_id, version) VALUES ($1, $2, 1)', [candidateId, objectId]);
      const consent = await db.query(`
        INSERT INTO recruitment.consent_records (candidate_id, notice_version_id, purpose, granted, notice_acknowledged)
        SELECT $1, id, purpose, true, true FROM recruitment.notice_versions
        WHERE version = $2 AND purpose = 'recruitment' AND locale = 'en'
      `, [candidateId, manifest.privacyNoticeVersion]);
      if (consent.rowCount !== 1) throw unavailable();
      await db.query(`
        INSERT INTO recruitment.background_jobs (kind, object_id, dedupe_key)
        VALUES ('resume_scan', $1::uuid, $1::uuid::text)
      `, [objectId]);
      const update = await db.query(`
        UPDATE recruitment.submission_requests
        SET state = 'accepted', candidate_id = $3, lease_token = NULL, lease_expires_at = NULL,
          temporary_object_key = NULL, updated_at = now()
        WHERE operation = 'candidate' AND key_digest = $1 AND lease_token = $2
          AND state = 'reserved' AND lease_expires_at > now()
      `, [reservation.key, reservation.token, candidateId]);
      if (update.rowCount !== 1) throw unavailable();
    });
  }

  async function release(reservation: Reservation, objectMayExist: boolean) {
    await withTransaction(pool, async db => {
      const update = await db.query(`
        UPDATE recruitment.submission_requests
        SET state = 'retryable', lease_token = NULL, lease_expires_at = NULL,
          temporary_object_key = NULL, updated_at = now()
        WHERE operation = 'candidate' AND key_digest = $1 AND lease_token = $2 AND state = 'reserved'
      `, [reservation.key, reservation.token]);
      if (update.rowCount === 1 && objectMayExist) {
        await db.query(`
          INSERT INTO recruitment.background_jobs (kind, dedupe_key, payload)
          VALUES ('orphan_cleanup', ('quarantine:' || $1::text), jsonb_build_object('quarantineKey', $1::text))
          ON CONFLICT (kind, dedupe_key) DO NOTHING
        `, [reservation.objectKey]);
      }
    });
  }

  async function notice(talentNetwork = false) {
    const { rows } = await pool.query<{ version: string; locale: string; text: string }>(`
      SELECT version, locale, notice_text AS text FROM recruitment.notice_versions
      WHERE version = CASE WHEN $2::boolean THEN $3 ELSE coalesce((SELECT n.version FROM recruitment.retention_policy p
        JOIN recruitment.notice_versions n ON n.id = p.notice_version_id
        WHERE p.effective_at <= now() ORDER BY p.effective_at DESC, p.version DESC LIMIT 1), $1) END
        AND purpose = 'recruitment' AND locale = 'en'
    `, [noticeVersion, talentNetwork, talentNoticeVersion]);
    if (!rows[0]) throw unavailable();
    return rows[0];
  }

  return { receipt, reserve, accept, release, notice };
}
