import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { scanResume } from './clamav.js';
import { cleanStaleSpool, spool } from './files.js';
import { approved, objectPattern, quarantine } from './storage.js';
import type { Bucket, ResumeStorage } from './storage.js';

type Job = {
  id: string; kind: 'resume_scan' | 'orphan_cleanup'; object_id: string | null;
  lease_token: string; attempts: number; payload: { quarantineKey?: string };
};
type ObjectRecord = {
  quarantine_key: string | null; approved_key: string | null; sha256: string; size_bytes: number;
  state: 'pending' | 'scanning' | 'approved' | 'rejected' | 'purging' | 'deleted'; candidate_state: string;
};

const maxAttempts = 8;
const orphanGraceMs = 15 * 60_000;

export function createResumeWorker(pool: pg.Pool, storage: ResumeStorage, scan = scanResume) {
  async function claim() {
    await pool.query(`
      UPDATE recruitment.background_jobs SET state = 'dead', lease_token = NULL, lease_expires_at = NULL,
        last_error_code = 'LEASE_EXPIRED', updated_at = now()
      WHERE kind IN ('resume_scan', 'orphan_cleanup') AND state = 'running' AND lease_expires_at < now() AND attempts >= $1
    `, [maxAttempts]);
    const { rows } = await pool.query<Job>(`
      WITH claim AS (
        SELECT id FROM recruitment.background_jobs
        WHERE kind IN ('resume_scan', 'orphan_cleanup') AND attempts < $2
          AND ((state = 'pending' AND run_after <= now()) OR (state = 'running' AND lease_expires_at < now()))
        ORDER BY run_after, id FOR UPDATE SKIP LOCKED LIMIT 1
      )
      UPDATE recruitment.background_jobs j
      SET state = 'running', lease_token = $1, lease_expires_at = now() + interval '120 seconds',
        attempts = j.attempts + 1, updated_at = now()
      FROM claim WHERE j.id = claim.id
      RETURNING j.id, j.kind, j.object_id, j.lease_token, j.attempts, j.payload
    `, [randomUUID(), maxAttempts]);
    return rows[0];
  }

  async function finish(job: Job, verdict?: { safe: boolean; key: string; version: string }) {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      const lock = await db.query(`
        SELECT id FROM recruitment.background_jobs WHERE id = $1 AND lease_token = $2
          AND state = 'running' AND lease_expires_at > now() FOR UPDATE
      `, [job.id, job.lease_token]);
      if (lock.rowCount !== 1) throw new Error('Job lease changed');
      if (verdict) {
        const result = await db.query(`
          UPDATE recruitment.resume_objects o
          SET state = CASE WHEN $2 THEN 'approved'::recruitment.resume_state ELSE 'rejected'::recruitment.resume_state END,
            approved_key = CASE WHEN $2 THEN $3 ELSE NULL END,
            scan_version = $4, verdict_at = now(), updated_at = now()
          WHERE o.id = $1 AND o.state IN ('pending','scanning')
            AND EXISTS (SELECT 1 FROM recruitment.candidates c WHERE c.id = o.candidate_id AND c.state = 'active')
        `, [job.object_id, verdict.safe, verdict.key, verdict.version]);
        if (result.rowCount === 1) {
          await db.query(`
            INSERT INTO recruitment.background_jobs (kind, dedupe_key, payload)
            VALUES ('orphan_cleanup', ('quarantine:' || $1::text), jsonb_build_object('quarantineKey', $1::text))
            ON CONFLICT (kind, dedupe_key) DO NOTHING
          `, [verdict.key]);
        }
      }
      await db.query(`
        UPDATE recruitment.background_jobs SET state = 'succeeded', lease_token = NULL, lease_expires_at = NULL,
          last_error_code = NULL, updated_at = now() WHERE id = $1
      `, [job.id]);
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      db.release();
    }
  }

  async function retry(job: Job) {
    const delay = Math.min(120, 2 ** job.attempts + Math.floor(Math.random() * 3));
    await pool.query(`
      UPDATE recruitment.background_jobs SET
        state = CASE WHEN attempts >= $3 THEN 'dead'::recruitment.job_state ELSE 'pending'::recruitment.job_state END,
        lease_token = NULL, lease_expires_at = NULL, last_error_code = 'DEPENDENCY_FAILED',
        run_after = now() + make_interval(secs => $4), updated_at = now()
      WHERE id = $1 AND lease_token = $2 AND state = 'running' AND lease_expires_at > now()
    `, [job.id, job.lease_token, maxAttempts, delay]);
  }

  async function processScan(job: Job) {
    const { rows } = await pool.query<ObjectRecord>(`
      SELECT o.quarantine_key, o.approved_key, o.sha256, o.size_bytes, o.state, c.state AS candidate_state
      FROM recruitment.resume_objects o JOIN recruitment.candidates c ON c.id = o.candidate_id
      WHERE o.id = $1
    `, [job.object_id]);
    const object = rows[0];
    const key = object?.quarantine_key;
    if (!object || !key || !objectPattern.test(key) || !['pending', 'scanning'].includes(object.state)
      || object.candidate_state !== 'active') {
      await finish(job);
      return;
    }

    const file = await spool(await storage.get(quarantine, key));
    try {
      if (file.digest !== object.sha256 || file.bytes !== object.size_bytes) {
        await finish(job, { safe: false, key, version: 'integrity-check' });
        return;
      }
      const result = await scan(file.path);
      if (result.verdict === 'rejected') {
        await finish(job, { safe: false, key, version: result.version });
        return;
      }

      if (await storage.put(approved, key, file.path, file.bytes) === 'exists') {
        const previous = await spool(await storage.get(approved, key));
        try {
          if (previous.digest !== file.digest || previous.bytes !== file.bytes) throw new Error('Approved object mismatch');
        } finally {
          await previous.cleanup();
        }
      }
      await finish(job, { safe: true, key, version: result.version });
    } finally {
      await file.cleanup();
    }
  }

  async function isReferenced(bucket: Bucket, key: string) {
    const sql = bucket === quarantine ? `
      SELECT 1 FROM recruitment.resume_objects WHERE quarantine_key = $1 AND state IN ('pending','scanning','purging')
      UNION ALL
      SELECT 1 FROM recruitment.submission_requests
      WHERE temporary_object_key = $1 AND state = 'reserved' AND lease_expires_at > now()
    ` : `
      SELECT 1 FROM recruitment.resume_objects
      WHERE (approved_key = $1 AND state IN ('approved','purging'))
         OR (quarantine_key = $1 AND state IN ('pending','scanning'))
    `;
    return (await pool.query(sql, [key])).rowCount !== 0;
  }

  async function cleanJob(job: Job) {
    const key = job.payload.quarantineKey;
    if (key && objectPattern.test(key) && !(await isReferenced(quarantine, key))) {
      await storage.remove(quarantine, key);
    }
    await finish(job);
  }

  async function runOnce() {
    const job = await claim();
    if (!job) return 'idle' as const;
    try {
      if (job.kind === 'resume_scan') await processScan(job);
      else await cleanJob(job);
      return 'processed' as const;
    } catch {
      await retry(job);
      return job.attempts >= maxAttempts ? 'dead' as const : 'retry' as const;
    }
  }

  async function reconcile() {
    const cutoff = new Date(Date.now() - orphanGraceMs);
    for (const bucket of [quarantine, approved] as const) {
      for await (const { key, modifiedAt } of storage.list(bucket)) {
        if (modifiedAt < cutoff && !(await isReferenced(bucket, key))) await storage.remove(bucket, key);
      }
    }
    await storage.cleanStaging(cutoff);
    await pool.query(`
      DELETE FROM recruitment.submission_requests WHERE expires_at < now()
      AND (state <> 'reserved' OR lease_expires_at < now() - interval '15 minutes')
    `);
    await pool.query('DELETE FROM recruitment.rate_limit_windows WHERE window_expires_at < now()');
    await cleanStaleSpool(cutoff);
  }

  return { runOnce, reconcile };
}
