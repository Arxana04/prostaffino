import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { expect, it, vi } from 'vitest';
import { readAuthConfig } from '../src/auth/config.js';
import { createEnquiryNotifier } from '../src/intake/enquiry-notifications.js';
import { createLocalAuthorizedStaff } from './helpers/local-authorized-staff.js';
import { base, browser } from './helpers/local-staff.js';

const live = process.env.PROSTAFFINO_EMPLOYER_TEST === '1';
const inbox = 'http://127.0.0.1:55026';

it('saves an SMTP outage for retry and acknowledges a recovered delivery using the new lease', async () => {
  const id = randomUUID();
  const enquiryId = randomUUID();
  const firstLease = randomUUID();
  const secondLease = randomUUID();
  const job = { id, payload: { enquiryId }, payload_version: 1 };
  const query = vi.fn().mockResolvedValue({ rowCount: 1 })
    .mockResolvedValueOnce({ rowCount: 0 })
    .mockResolvedValueOnce({ rows: [{ ...job, lease_token: firstLease, attempts: 1 }] })
    .mockResolvedValueOnce({ rowCount: 1 })
    .mockResolvedValueOnce({ rowCount: 0 })
    .mockResolvedValueOnce({ rows: [{ ...job, lease_token: secondLease, attempts: 2 }] });
  const send = vi.fn().mockRejectedValueOnce(new Error('Test SMTP outage')).mockResolvedValueOnce(undefined);
  const worker = createEnquiryNotifier({ query } as unknown as pg.Pool, send);

  expect(await worker.runOnce()).toBe('pending');
  expect(query.mock.calls[2]?.[1]).toEqual([id, firstLease, 'pending', 'MAIL_UNAVAILABLE', expect.any(Number)]);
  expect(await worker.runOnce()).toBe('succeeded');
  expect(query.mock.calls[5]?.[1]).toEqual([id, secondLease, 'succeeded', null, expect.any(Number)]);
  expect(send.mock.calls).toEqual([[enquiryId], [enquiryId]]);
});

it.skipIf(!live)('receives, reviews and converts a real public enquiry exactly once, then scopes the requirement to assigned staff', async () => {
  const config = readAuthConfig(process.env);
  if (!config) throw new Error('Local Auth is required.');
  const db = new pg.Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
  const marker = randomUUID();
  const contacts = ['one-' + marker + '@example.test', 'two-' + marker + '@example.test'];
  const name = 'Synthetic Employer ' + marker;
  const staffIds: string[] = [];
  const mailIds = new Set<string>();
  const enquiryInput = {
    companyName: name, contactName: 'Synthetic Employer Contact', businessEmail: contacts[0],
    phone: '+911234567890', estimatedHiringVolume: 4, requirementDetails: 'Role: Local Test Analyst\nHire an analyst for the local smoke test.',
    turnstileToken: 'local-corporate-enquiry',
  };
  const publicPath = '/api/v1/public/corporate-enquiries';
  function submit(body: unknown, key = randomUUID(), origin = base) {
    return fetch(base + publicPath, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, 'Idempotency-Key': key },
      body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
    });
  }

  async function readEnquiry(email: string) {
    const { rows } = await db.query<{ id: string }>('SELECT id FROM recruitment.corporate_enquiries WHERE business_email = $1', [email]);
    expect(rows).toHaveLength(1);
    return rows[0]!.id;
  }

  async function receiptMail(id: string) {
    const response = await fetch(inbox + '/api/v1/messages', { signal: AbortSignal.timeout(5000) });
    const result = await response.json() as { messages: { ID: string; MessageID?: string; Subject: string }[] };
    const message = result.messages.find(item => item.MessageID?.includes(id));
    if (!message) return null;
    mailIds.add(message.ID);
    const detail = await fetch(inbox + '/api/v1/message/' + message.ID);
    return await detail.json() as { Text: string; To: { Address: string }[] };
  }

  try {
    const admin = await createLocalAuthorizedStaff(db, config, 'admin', 'phase5');
    staffIds.push(admin.id);
    const recruiter = await createLocalAuthorizedStaff(db, config, 'recruiter', 'phase5');
    staffIds.push(recruiter.id);
    expect((await browser().call('/admin/enquiries')).status).toBe(401);
    expect((await recruiter.client.call('/admin/enquiries')).status).toBe(403);
    expect((await submit(enquiryInput, randomUUID(), 'http://example.test')).status).toBe(403);
    expect((await submit({ ...enquiryInput, turnstileToken: 'wrong' })).status).toBe(422);
    expect((await submit({ ...enquiryInput, estimatedHiringVolume: 0 })).status).toBe(422);

    const key = randomUUID();
    const receipts = await Promise.all([submit(enquiryInput, key), submit(enquiryInput, key)]);
    for (const receipt of receipts) {
      expect(receipt.status).toBe(202);
      expect(await receipt.json()).toEqual({ message: 'Your request was received.' });
    }
    expect((await submit({ ...enquiryInput, estimatedHiringVolume: 5 }, key)).status).toBe(409);
    const enquiryId = await readEnquiry(contacts[0]!);
    const second = await submit({ ...enquiryInput, businessEmail: contacts[1] });
    expect(second.status).toBe(202);
    await second.body?.cancel();
    const secondId = await readEnquiry(contacts[1]!);
    const enquiryPath = '/admin/enquiries/' + enquiryId;
    const listing = await admin.client.call('/admin/enquiries?status=new');
    expect(listing.status).toBe(200);
    expect((await listing.json()).items).toContainEqual(expect.objectContaining({
      id: enquiryId, companyName: name, status: 'new', requirementId: null,
    }));
    expect((await recruiter.client.call(enquiryPath)).status).toBe(403);
    expect((await admin.client.call(enquiryPath, { method: 'PATCH', body: { status: 'reviewing' } })).status).toBe(403);
    expect((await admin.client.post(enquiryPath, { status: 'confirmed' }, 'PATCH')).status).toBe(409);

    const convert = { title: 'Synthetic Analyst Requirement', details: 'Test-only hiring requirement.', headcount: 4 };
    expect((await admin.client.post(enquiryPath + '/convert', convert)).status).toBe(409);
    expect((await admin.client.post(enquiryPath, { status: 'reviewing' }, 'PATCH')).status).toBe(200);
    expect((await admin.client.post(enquiryPath, { status: 'confirmed' }, 'PATCH')).status).toBe(200);
    expect((await recruiter.client.post(enquiryPath + '/convert', convert)).status).toBe(403);
    const conversions = await Promise.all([
      admin.client.post(enquiryPath + '/convert', convert), admin.client.post(enquiryPath + '/convert', convert),
    ]);
    expect(conversions.map(response => response.status).sort()).toEqual([200, 201]);
    const [draft, replay] = await Promise.all(conversions.map(response => response.json()));
    expect(draft).toEqual(replay);
    expect(draft).toMatchObject({ status: 'draft', title: convert.title, headcount: 4 });
    expect((await admin.client.post(enquiryPath + '/convert', { ...convert, headcount: 5 })).status).toBe(409);
    expect(await (await admin.client.call(enquiryPath)).json()).toMatchObject({ status: 'converted', requirementId: draft.id });
    expect((await db.query('SELECT count(*)::int AS total FROM recruitment.hiring_requirements WHERE source_enquiry_id=$1',
      [enquiryId])).rows[0]).toEqual({ total: 1 });
    expect((await db.query(`SELECT count(*)::int AS total FROM recruitment.audit_logs
      WHERE resource_id=$1 AND action='enquiry.converted' AND outcome='success'`, [enquiryId])).rows[0]).toEqual({ total: 1 });

    const secondPath = '/admin/enquiries/' + secondId;
    expect((await admin.client.post(secondPath, { status: 'reviewing' }, 'PATCH')).status).toBe(200);
    expect((await admin.client.post(secondPath, { status: 'confirmed' }, 'PATCH')).status).toBe(200);
    const invalidCompany = await admin.client.post(secondPath + '/convert', { ...convert, existingCompanyId: randomUUID() });
    expect(invalidCompany.status).toBe(404);
    const linked = await admin.client.post(secondPath + '/convert', { ...convert, existingCompanyId: draft.companyId });
    expect(linked.status).toBe(201);
    expect(await linked.json()).toMatchObject({ companyId: draft.companyId });
    expect((await db.query('SELECT count(*)::int AS total FROM recruitment.companies WHERE display_name=$1',
      [name])).rows[0]).toEqual({ total: 1 });

    const requirementPath = '/admin/requirements/' + draft.id;
    expect((await recruiter.client.call(requirementPath)).status).toBe(404);
    expect((await recruiter.client.post(requirementPath + '/assignments', { staffId: recruiter.id })).status).toBe(403);
    expect((await admin.client.post(requirementPath, { status: 'open' }, 'PATCH')).status).toBe(200);
    expect((await (await admin.client.call('/admin/requirements/options')).json()).items)
      .toContainEqual({ id: draft.id, title: convert.title });
    expect((await admin.client.post(requirementPath + '/assignments', { staffId: recruiter.id })).status).toBe(204);
    const scoped = await recruiter.client.call(requirementPath);
    expect(scoped.status).toBe(200);
    const scopedRecord = await scoped.json();
    expect(scopedRecord).toMatchObject({ id: draft.id, status: 'open' });
    expect(scopedRecord).not.toHaveProperty('businessEmail');
    expect(scopedRecord).not.toHaveProperty('phone');
    expect((await (await recruiter.client.call('/admin/requirements')).json()).items.map((item: { id: string }) => item.id))
      .toEqual([draft.id]);
    expect((await recruiter.client.post(requirementPath, { status: 'closed' }, 'PATCH')).status).toBe(403);
    expect((await admin.client.post(requirementPath + '/assignments/' + recruiter.id, {}, 'DELETE')).status).toBe(204);
    expect((await recruiter.client.call(requirementPath)).status).toBe(404);

    for (const id of [enquiryId, secondId]) {
      await expect.poll(async () => (await db.query<{ state: string }>(`SELECT state FROM recruitment.background_jobs
        WHERE kind='enquiry_notification' AND dedupe_key=$1`, [id])).rows, { timeout: 25000, interval: 350 })
        .toEqual([{ state: 'succeeded' }]);
      const notification = await receiptMail(id);
      expect(notification?.Text).toContain(base + '/admin/enquiries?enquiry=' + id);
      expect(notification?.Text).not.toContain(name);
      expect(notification?.Text).not.toContain(contacts[0]!);
      expect(notification?.To).toEqual([expect.objectContaining({ Address: 'recruitment@prostaffino.test' })]);
    }
  } finally {
    const { rows } = await db.query<{ id: string; company_id: string | null }>(
      'SELECT id, company_id FROM recruitment.corporate_enquiries WHERE business_email = ANY($1::text[])', [contacts]);
    const ids = rows.map(item => item.id);
    const companyIds = rows.flatMap(item => item.company_id ? [item.company_id] : []);
    const requirementIds = (await db.query<{ id: string }>(
      'SELECT id FROM recruitment.hiring_requirements WHERE source_enquiry_id = ANY($1::uuid[])', [ids])).rows.map(item => item.id);
    await db.query("DELETE FROM recruitment.background_jobs WHERE kind='enquiry_notification' AND dedupe_key = ANY($1::text[])", [ids]);
    await db.query('DELETE FROM recruitment.requirement_assignments WHERE requirement_id = ANY($1::uuid[])', [requirementIds]);
    await db.query('DELETE FROM recruitment.hiring_requirements WHERE id = ANY($1::uuid[])', [requirementIds]);
    await db.query('DELETE FROM recruitment.submission_requests WHERE enquiry_id = ANY($1::uuid[])', [ids]);
    await db.query('DELETE FROM recruitment.corporate_enquiries WHERE id = ANY($1::uuid[])', [ids]);
    await db.query('DELETE FROM recruitment.companies WHERE id = ANY($1::uuid[]) AND display_name=$2', [companyIds, name]);
    await db.query('DELETE FROM recruitment.audit_logs WHERE actor_id = ANY($1::uuid[])', [staffIds]);
    await db.query('DELETE FROM recruitment.staff_sessions WHERE staff_id = ANY($1::uuid[])', [staffIds]);
    await db.query('DELETE FROM recruitment.staff WHERE id = ANY($1::uuid[])', [staffIds]);
    await db.end();
    for (const id of ids) await receiptMail(id).catch(() => {});
    if (mailIds.size) {
      await fetch(inbox + '/api/v1/messages', {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ IDs: [...mailIds] }),
        signal: AbortSignal.timeout(5000),
      }).catch(() => {});
    }
  }
}, 110_000);
