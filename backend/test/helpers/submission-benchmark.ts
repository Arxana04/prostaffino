import type pg from 'pg';
import { expect } from 'vitest';
import { listSubmissions } from '../../src/recruitment/submission-search.js';

export async function benchmarkSubmissions(pool: pg.Pool) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query(`INSERT INTO recruitment.corporate_enquiries
      (company_name, contact_name, business_email, phone, estimated_hiring_volume, requirement_details, hiring_brief,
        notice_version, privacy_acknowledged_at, created_at)
      SELECT 'Synthetic Bench ' || i, 'Synthetic Contact', 'bench@example.test', '+910000000000', 1, 'Test-only benchmark',
        jsonb_build_object('roles', jsonb_build_array(jsonb_build_object('title', CASE WHEN i % 40 = 0 THEN 'Data Analyst' ELSE 'Coordinator' END))),
        'benchmark', now(), now() - i * interval '1 minute'
      FROM generate_series(1, 10000) AS i`);
    await db.query('ANALYZE recruitment.corporate_enquiries');
    const { rows } = await db.query<{ 'QUERY PLAN': { 'Execution Time': number; Plan: { 'Index Name'?: string; Plans?: unknown[] } }[] }>(`
      EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT id, created_at FROM recruitment.corporate_enquiries
      ORDER BY created_at DESC NULLS LAST, id DESC NULLS LAST LIMIT 26`);
    const plan = rows[0]!['QUERY PLAN'][0]!;
    expect(JSON.stringify(plan.Plan)).toContain('corporate_enquiries_created_idx');
    const elapsed: number[] = [];
    for (let run = 0; run < 12; run++) {
      const start = performance.now();
      const items = await listSubmissions(db, { company: 'Synthetic Bench', role: 'Data Analyst', order: 'newest' }, [null, null, 26]);
      const milliseconds = performance.now() - start;
      expect(items).toHaveLength(26);
      if (run > 1) elapsed.push(milliseconds);
    }
    elapsed.sort((a, b) => a - b);
    const p50 = (elapsed[4]! + elapsed[5]!) / 2;
    console.info(`Synthetic submissions benchmark (10000 rows): indexed page ${plan['Execution Time'].toFixed(2)} ms PostgreSQL execution, ` +
      `filtered 26-row page ${p50.toFixed(2)} ms median, ${elapsed[9]!.toFixed(2)} ms slowest of 10 samples.`);
  } finally {
    try { await db.query('ROLLBACK'); } finally { db.release(); }
  }
}
