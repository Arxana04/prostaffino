import { randomUUID } from 'node:crypto';
import type pg from 'pg';

export type LeasedJob = {
  id: string; kind: string; object_id: string | null; lease_token: string; attempts: number; payload: unknown; payload_version: number;
};
type JobKind = 'enquiry_notification' | 'privacy_verification' | 'operational_alert' | 'candidate_purge' | 'resume_extract';
type Failure = 'INVALID_PAYLOAD' | 'MAIL_UNAVAILABLE' | 'PURGE_RETRY' | 'EXTRACTION_UNAVAILABLE';
const maxAttempts = 8;

export function createLeasedJobs(pool: pg.Pool, kinds: readonly JobKind[],
  execute: (job: LeasedJob) => Promise<Failure | null>) {
  return {
    async runOnce() {
      await pool.query(`UPDATE recruitment.background_jobs
        SET state='dead', lease_token=NULL, lease_expires_at=NULL, last_error_code='LEASE_EXPIRED', updated_at=now()
        WHERE kind=ANY($2::recruitment.job_kind[]) AND state='running'
          AND lease_expires_at<=now() AND attempts >= $1`, [maxAttempts, kinds]);
      const { rows } = await pool.query<LeasedJob>(`
        WITH next_job AS (
          SELECT id FROM recruitment.background_jobs
          WHERE kind=ANY($3::recruitment.job_kind[]) AND attempts < $2
            AND ((state='pending' AND run_after<=now()) OR (state='running' AND lease_expires_at<=now()))
          ORDER BY run_after,id FOR UPDATE SKIP LOCKED LIMIT 1
        )
        UPDATE recruitment.background_jobs j SET state='running', lease_token=$1,
          lease_expires_at=now() + interval '90 seconds', attempts=j.attempts+1, updated_at=now()
        FROM next_job WHERE j.id=next_job.id
        RETURNING j.id,j.kind,j.object_id,j.lease_token,j.attempts,j.payload,j.payload_version`, [randomUUID(), maxAttempts, kinds]);
      const job = rows[0];
      if (!job) return 'idle' as const;
      const failure = job.payload_version !== 1 ? 'INVALID_PAYLOAD' : await execute(job);
      const state = !failure ? 'succeeded' : failure === 'INVALID_PAYLOAD' || job.attempts >= maxAttempts ? 'dead' : 'pending';
      const delay = Math.min(900, 5 * 2 ** job.attempts + Math.floor(Math.random() * 5));
      const finished = await pool.query(`UPDATE recruitment.background_jobs SET state=$3::recruitment.job_state,
          lease_token=NULL,lease_expires_at=NULL,last_error_code=$4,
          run_after=CASE WHEN $3::recruitment.job_state='pending' THEN now()+make_interval(secs=>$5) ELSE run_after END,
          updated_at=now()
        WHERE id=$1 AND lease_token=$2 AND state='running' AND lease_expires_at>now()`,
      [job.id, job.lease_token, state, failure, delay]);
      return finished.rowCount === 1 ? state : 'lease_expired' as const;
    },
  };
}
