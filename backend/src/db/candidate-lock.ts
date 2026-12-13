import type pg from 'pg';

export async function lockCandidateStorage(db: pg.PoolClient, candidateId: string) {
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 472917))', [candidateId]);
}
