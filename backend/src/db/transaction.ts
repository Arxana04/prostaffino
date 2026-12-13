import type pg from 'pg';

export async function withTransaction<T>(pool: pg.Pool, work: (db: pg.PoolClient) => Promise<T>) {
  const db = await pool.connect();
  let rollbackFailed = false;
  try {
    await db.query('BEGIN');
    const result = await work(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await db.query('ROLLBACK');
    } catch {
      rollbackFailed = true;
    }
    throw error;
  } finally {
    db.release(rollbackFailed);
  }
}
