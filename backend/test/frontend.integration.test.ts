import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { expect, it } from 'vitest';
import { readAuthConfig } from '../src/auth/config.js';
import { csvRows } from '../src/recruitment/insight-routes.js';
import { createLocalAuthorizedStaff } from './helpers/local-authorized-staff.js';
import { base, browser } from './helpers/local-staff.js';

it('protects exported spreadsheet cells and preserves quote escaping', () => {
  expect(csvRows([[' =2+2', '\tvalue', 'A "B"', '+91234567890', 'regular']])).toBe(
    '"\' =2+2","\'\tvalue","A ""B""","\'+91234567890","regular"\r\n',
  );
});

it.skipIf(process.env.PROSTAFFINO_INTEGRATION_TEST !== '1')('uses live website metrics and protects candidate exports', async () => {
  const config = readAuthConfig(process.env);
  if (!config) throw new Error('Local Auth is required.');
  const db = new pg.Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
  const staffIds: string[] = [];
  const stamp = new Date();
  const email = randomUUID() + '@prostaffino.test';
  try {
    for (const route of ['/', '/about', '/apply', '/employers', '/contact', '/privacy', '/admin/login', '/admin/settings']) {
      const response = await fetch(base + route);
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('id="root"');
    }
    for (const route of ['/backend/.env', '/backend/.local/resumes/approved/synthetic.pdf', '/.git/config']) {
      const response = await fetch(base + route);
      expect(response.status).toBe(404);
      expect(await response.text()).toBe('');
    }

    const anonymous = browser();
    expect((await anonymous.call('/admin/insights')).status).toBe(401);
    const admin = await createLocalAuthorizedStaff(db, config, 'admin', 'phase7');
    staffIds.push(admin.id);
    const recruiter = await createLocalAuthorizedStaff(db, config, 'recruiter', 'phase7');
    staffIds.push(recruiter.id);
    const staleOwner = await createLocalAuthorizedStaff(db, config, 'owner', 'phase7-stale', 6 * 60_000);
    staffIds.push(staleOwner.id);
    const owner = await createLocalAuthorizedStaff(db, config, 'owner', 'phase7');
    staffIds.push(owner.id);

    async function siteViews() {
      const response = await admin.client.call('/admin/insights');
      expect(response.status).toBe(200);
      return (await response.json()).site.pageViews as number;
    }
    const before = await siteViews();
    const metric = { event: 'page_view', context: 'employers' };
    const publicRoute = '/public/website-metrics';
    expect((await anonymous.call(publicRoute, { method: 'POST', body: metric })).status).toBe(204);
    expect((await anonymous.call(publicRoute, { method: 'POST', body: { ...metric, email } })).status).toBe(400);
    expect((await anonymous.call(publicRoute, { method: 'POST', body: metric, origin: 'http://example.test' })).status).toBe(403);
    expect(await siteViews()).toBeGreaterThanOrEqual(before + 1);
    expect((await recruiter.client.call('/admin/insights')).status).toBe(403);

    const period = await admin.client.call('/admin/insights?fromDate=2026-12-07&toDate=2026-12-06');
    expect(period.status).toBe(400);
    const report = await admin.client.post('/admin/reports', { kind: 'traffic' });
    expect(report.status).toBe(200);
    expect(await report.json()).toMatchObject({
      title: 'Website activity', rows: expect.any(Array), csv: expect.stringContaining('"Page views"'),
    });
    expect((await recruiter.client.post('/admin/reports', { kind: 'traffic' })).status).toBe(403);

    const path = '/admin/exports/candidates';
    const range = { from: stamp.toISOString(), to: stamp.toISOString() };
    await db.query(`INSERT INTO recruitment.candidates
      (full_name,email,phone,location,experience_years,preferred_role,created_at,retention_due_at)
      VALUES ('=1+1',$1,'+911234567890','Synthetic City',1,'Synthetic Role',$2,now() + interval '1 day')`, [email, stamp]);
    expect((await admin.client.post(path, range)).status).toBe(403);
    const stale = await staleOwner.client.post(path, range);
    expect(stale.status).toBe(403);
    expect(await stale.json()).toMatchObject({ error: { code: 'RECENT_MFA_REQUIRED' } });
    const exported = await owner.client.post(path, range);
    expect(exported.status).toBe(200);
    expect(exported.headers.get('content-type')).toContain('text/csv');
    expect(exported.headers.get('content-disposition')).toContain('attachment');
    expect((await exported.text()).includes('"\'=1+1","' + email + '"')).toBe(true);
    const { rows } = await db.query<{ action: string }>('SELECT action FROM recruitment.audit_logs WHERE actor_id = ANY($1::uuid[])', [staffIds]);
    expect(rows.map(row => row.action)).toEqual(expect.arrayContaining(['report.generated', 'candidate.exported']));
  } finally {
    await db.query('DELETE FROM recruitment.candidates WHERE email=$1', [email]);
    await db.query('DELETE FROM recruitment.audit_logs WHERE actor_id = ANY($1::uuid[])', [staffIds]);
    await db.query('DELETE FROM recruitment.staff_sessions WHERE staff_id = ANY($1::uuid[])', [staffIds]);
    await db.query('DELETE FROM recruitment.staff WHERE id = ANY($1::uuid[])', [staffIds]);
    await db.end();
  }
}, 30_000);
