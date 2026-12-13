import { createReadStream } from 'node:fs';
import type pg from 'pg';
import { z } from 'zod';
import { lockCandidateStorage } from '../db/candidate-lock.js';
import { withTransaction } from '../db/transaction.js';
import { spool } from './files.js';
import { createLeasedJobs } from './leased-jobs.js';
import { approved, objectPattern } from './storage.js';
import type { ResumeStorage } from './storage.js';

const parserVersion = 'explicit-skills-v1';
const extraction = z.discriminatedUnion('state', [
  z.strictObject({ state: z.literal('indexed'), parserVersion: z.literal(parserVersion),
    skills: z.array(z.string().regex(/^[a-z0-9][a-z0-9.+# -]{0,39}$/i)).min(1).max(25) }),
  z.strictObject({ state: z.literal('needs_review'), parserVersion: z.literal(parserVersion), skills: z.tuple([]) }),
]);
type Extraction = z.infer<typeof extraction>;

async function extract(path: string, bytes: number): Promise<Extraction> {
  const stream = createReadStream(path);
  try {
    const response = await fetch('http://127.0.0.1:55028/extract-skills', {
      method: 'POST', headers: { 'Content-Length': String(bytes), 'Content-Type': 'application/pdf' },
      body: stream, duplex: 'half', signal: AbortSignal.timeout(15_000), redirect: 'error',
    } as unknown as RequestInit);
    if (response.status === 200) return extraction.parse(await response.json());
    await response.body?.cancel();
    if (response.status === 422) return { state: 'needs_review', parserVersion, skills: [] };
    throw new Error('The isolated résumé extractor is unavailable.');
  } finally {
    stream.destroy();
  }
}

export function createResumeExtractionWorker(pool: pg.Pool, storage: ResumeStorage, parse = extract) {
  return createLeasedJobs(pool, ['resume_extract'], async job => {
    if (!job.object_id) return 'INVALID_PAYLOAD';
    try {
      const { rows: [object] } = await pool.query<{ candidate_id: string; approved_key: string; sha256: string; size_bytes: number }>(`
        SELECT o.candidate_id, o.approved_key, o.sha256, o.size_bytes FROM recruitment.resume_objects o
        JOIN recruitment.candidates c ON c.id = o.candidate_id WHERE o.id = $1 AND o.state = 'approved' AND o.media_type = 'application/pdf'
          AND c.state = 'active' AND c.retention_due_at > now()
          AND NOT EXISTS (SELECT 1 FROM recruitment.resume_extractions x WHERE x.object_id = o.id)`, [job.object_id]);
      if (!object || !objectPattern.test(object.approved_key)) return null;

      const file = await spool(await storage.get(approved, object.approved_key));
      let result: Extraction;
      try {
        if (file.digest !== object.sha256 || file.bytes !== object.size_bytes) return 'EXTRACTION_UNAVAILABLE';
        result = extraction.parse(await parse(file.path, file.bytes));
      } finally { await file.cleanup(); }

      await withTransaction(pool, async db => {
        await lockCandidateStorage(db, object.candidate_id);
        await db.query(`INSERT INTO recruitment.resume_extractions (object_id, source_sha256, parser_version, state, skills)
          SELECT o.id, o.sha256, $3, $4, $5 FROM recruitment.resume_objects o
          JOIN recruitment.candidates c ON c.id = o.candidate_id JOIN recruitment.background_jobs j ON j.object_id = o.id
          WHERE j.id = $1 AND j.lease_token = $2 AND j.state = 'running' AND j.lease_expires_at > now()
           AND o.sha256 = $6 AND o.state = 'approved' AND c.state = 'active' AND c.retention_due_at > now()
           AND NOT EXISTS (SELECT 1 FROM recruitment.deletion_markers d WHERE d.candidate_id = c.id)
          ON CONFLICT (object_id) DO NOTHING`, [job.id, job.lease_token, result.parserVersion,
          result.state, [...new Set(result.skills.map(skill => skill.toLowerCase()))], object.sha256]);
      });
      return null;
    } catch { return 'EXTRACTION_UNAVAILABLE'; }
  });
}
