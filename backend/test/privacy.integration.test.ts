import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { expect, it } from 'vitest';
import { readAuthConfig } from '../src/auth/config.js';
import { approved, createResumeStorage, quarantine } from '../src/intake/storage.js';
import { createLocalAuthorizedStaff } from './helpers/local-authorized-staff.js';
import { base, browser } from './helpers/local-staff.js';
import { pdf, submit } from './helpers/local-submission.js';

const enabled = process.env.PROSTAFFINO_PRIVACY_TEST === '1';
const inbox = 'http://127.0.0.1:55026';
const privacyPath = '/admin/privacy-requests';
const auditPath = '/admin/audit-events';
const policyPath = '/admin/settings/retention';
const sha = (data: string) => createHash('sha256').update(data).digest('hex');

function postPublic(path: string, input: unknown, key?: string, origin = base) {
  return fetch(base + '/api/v1/public/privacy-requests' + path, {
    method: 'POST', body: JSON.stringify(input),
    headers: { 'Content-Type': 'application/json', Origin: origin, ...(key ? { 'Idempotency-Key': key } : {}) },
    signal: AbortSignal.timeout(15000),
  });
}

it.skipIf(!enabled)('verifies mailbox ownership, scopes review, honors holds, deletes approved files and records audit and alerts', async () => {
  const config = readAuthConfig(process.env);
  if (!config) throw new Error('Local Auth is required.');
  const db = new pg.Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
  const storage = createResumeStorage();
  const marker = randomUUID();
  const email = 'phase6-upload-' + marker + '@example.test';
  const scheduledEmail = 'phase6-retention-' + marker + '@example.test';
  const missingEmail = 'phase6-unmatched-' + marker + '@example.test';
  const staffIds: string[] = [];
  const candidateIds: string[] = [];
  const caseIds: string[] = [];
  const objectKeys = new Set<string>();
  const mailIds = new Set<string>();
  const receipts = [randomUUID(), randomUUID()];
  let syntheticDeadId: string | undefined;
  let alertFixtureId: string | undefined;

  async function mail(messageId: string) {
    const response = await fetch(inbox + '/api/v1/messages');
    const items = (await response.json() as { messages: { ID: string; MessageID?: string }[] }).messages;
    const item = items.find(entry => entry.MessageID?.includes(messageId));
    if (!item) return null;
    mailIds.add(item.ID);
    return await (await fetch(inbox + '/api/v1/message/' + item.ID)).json() as { Text: string; To: { Address: string }[] };
  }

  async function lookupCase(index: number) {
    const row = (await db.query<{ id: string }>(`SELECT privacy_request_id AS id FROM recruitment.submission_requests
      WHERE operation='privacy' AND key_digest=$1`, [sha(receipts[index]!)])).rows[0]!;
    caseIds.push(row.id);
    return row.id;
  }

  try {
    const owner = await createLocalAuthorizedStaff(db, config, 'owner', 'phase6');
    staffIds.push(owner.id);
    const reviewer = await createLocalAuthorizedStaff(db, config, 'admin', 'phase6');
    staffIds.push(reviewer.id);
    const recruiter = await createLocalAuthorizedStaff(db, config, 'recruiter', 'phase6');
    staffIds.push(recruiter.id);
    const stale = await createLocalAuthorizedStaff(db, config, 'owner', 'phase6', 360_000);
    staffIds.push(stale.id);

    expect((await browser().call(auditPath)).status).toBe(401);
    expect((await reviewer.client.call(auditPath)).status).toBe(403);
    expect((await stale.client.call(auditPath)).status).toBe(403);
    expect((await recruiter.client.call(privacyPath)).status).toBe(403);
    const previous = await (await owner.client.call(policyPath)).json();
    expect(previous).toMatchObject({ candidateDays: expect.any(Number), noticeVersion: 'local-recruitment-v1' });
    const policy = {
      expectedVersion: previous.version, candidateDays: previous.candidateDays, auditDays: previous.auditDays,
      backupDays: previous.backupDays, noticeVersion: previous.noticeVersion,
    };
    expect((await stale.client.post(policyPath, policy, 'PUT')).status).toBe(403);
    const activated = await owner.client.post(policyPath, policy, 'PUT');
    expect(activated.status).toBe(200);
    expect(await activated.json()).toMatchObject({ version: previous.version + 1 });
    expect((await owner.client.post(policyPath, policy, 'PUT')).status).toBe(409);

    const submissionKey = randomUUID();
    let submission = await submit(email, pdf(), submissionKey);
    for (let retry = 0; retry < 3 && (submission.status >= 500 || submission.status === 409); retry += 1) {
      await submission.body?.cancel();
      await delay(1500);
      submission = await submit(email, pdf(), submissionKey);
    }
    expect(submission.status).toBe(202);
    const { rows } = await db.query<{ id: string; key: string; days: number }>(`SELECT c.id,o.quarantine_key AS key,
      round(extract(epoch FROM (c.retention_due_at-c.created_at))/86400)::int AS days
      FROM recruitment.candidates c JOIN recruitment.resume_objects o ON o.candidate_id=c.id WHERE c.email=$1`, [email]);
    const candidate = rows[0]!;
    candidateIds.push(candidate.id);
    objectKeys.add(candidate.key);
    expect(candidate.days).toBe(previous.candidateDays);
    await expect.poll(async () => (await db.query('SELECT state FROM recruitment.resume_objects WHERE quarantine_key=$1',
      [candidate.key])).rows[0]?.state, { timeout: 25000, interval: 300 }).toBe('approved');

    const input = { type: 'deletion', email, turnstileToken: 'local-privacy-request' };
    expect((await postPublic('', input, randomUUID(), 'http://example.test')).status).toBe(403);
    expect((await postPublic('', { ...input, turnstileToken: 'wrong' }, randomUUID())).status).toBe(422);
    const first = await postPublic('', input, receipts[0]);
    expect(first.status).toBe(202);
    const firstBody = await first.json();
    const missing = await postPublic('', { ...input, email: missingEmail }, receipts[1]);
    expect(missing.status).toBe(202);
    expect(await missing.json()).toEqual(firstBody);
    expect((await postPublic('', input, receipts[0])).status).toBe(202);
    expect((await postPublic('', { ...input, type: 'access' }, receipts[0])).status).toBe(409);
    const caseId = await lookupCase(0);
    const unknownId = await lookupCase(1);
    const casePath = privacyPath + '/' + caseId;
    expect((await owner.client.call(casePath)).status).toBe(404);
    expect((await db.query('SELECT count(*)::int AS total FROM recruitment.background_jobs WHERE dedupe_key=$1', [unknownId])).rows[0])
      .toEqual({ total: 0 });

    const mailJob = (await db.query<{ id: string }>(`SELECT id FROM recruitment.background_jobs
      WHERE kind='privacy_verification' AND dedupe_key=$1`, [caseId])).rows[0]!;
    await expect.poll(async () => (await mail('privacy-' + mailJob.id))?.To[0]?.Address,
      { timeout: 25000, interval: 400 }).toBe(email);
    const proofMail = await mail('privacy-' + mailJob.id);
    const link = proofMail!.Text.match(/http:\/\/localhost:3000\/privacy#proof=[\w-]+/)?.[0];
    const proof = new URLSearchParams(new URL(link!).hash.slice(1)).get('proof')!;
    expect((await postPublic('/verify', { proofToken: randomBytes(32).toString('base64url') })).status).toBe(202);
    expect((await owner.client.call(casePath)).status).toBe(404);
    expect((await postPublic('/verify', { proofToken: proof })).status).toBe(202);
    expect((await postPublic('/verify', { proofToken: proof })).status).toBe(202);
    expect(await (await owner.client.call(casePath)).json()).toMatchObject({ status: 'verified', candidateId: candidate.id });
    expect((await reviewer.client.call(casePath)).status).toBe(404);
    expect((await owner.client.call('/admin/candidates/' + candidate.id)).status).toBe(404);
    expect((await owner.client.post(casePath, { reviewerId: reviewer.id }, 'PATCH')).status).toBe(200);
    expect((await reviewer.client.post(casePath, { reviewerId: recruiter.id }, 'PATCH')).status).toBe(403);
    expect((await reviewer.client.post(casePath, { status: 'in_review' }, 'PATCH')).status).toBe(200);
    expect((await reviewer.client.post(casePath, { status: 'resolved', resolutionCode: 'approved_deletion' }, 'PATCH')).status).toBe(200);
    const candidatePath = '/admin/candidates/' + candidate.id;
    const purge = { reasonCode: 'verified_privacy_request', privacyRequestId: caseId };
    expect((await reviewer.client.post(candidatePath + '/purge', purge)).status).toBe(403);
    expect((await stale.client.post(candidatePath + '/purge', purge)).status).toBe(403);
    expect((await owner.client.post(candidatePath + '/hold', { holdUntil: new Date(Date.now() + 600000).toISOString() }, 'PUT')).status).toBe(200);
    expect((await owner.client.post(candidatePath + '/purge', purge)).status).toBe(409);
    expect((await owner.client.post(candidatePath + '/hold', { holdUntil: null }, 'PUT')).status).toBe(200);
    expect((await owner.client.post(candidatePath + '/purge', purge)).status).toBe(202);
    await expect.poll(async () => (await db.query('SELECT 1 FROM recruitment.deletion_markers WHERE candidate_id=$1',
      [candidate.id])).rowCount, { timeout: 35000, interval: 350 }).toBe(1);
    expect((await db.query('SELECT 1 FROM recruitment.candidates WHERE id=$1', [candidate.id])).rowCount).toBe(0);
    await expect(storage.get(approved, candidate.key)).rejects.toThrow();
    await expect(storage.get(quarantine, candidate.key)).rejects.toThrow();
    expect((await db.query(`SELECT count(*)::int AS total FROM recruitment.audit_logs
      WHERE resource_id=$1 AND action='privacy.mailbox_verified'`, [caseId])).rows[0]).toEqual({ total: 1 });

    const restored = await db.query(`INSERT INTO recruitment.candidates
      (id,full_name,email,phone,location,experience_years,preferred_role,retention_due_at)
      VALUES ($1,'Synthetic Restored Candidate',$2,'+911234567890','Test City',0,'Test Role',now()+interval '1 day')`, [candidate.id, email]);
    expect(restored.rowCount).toBe(1);
    expect((await owner.client.call(candidatePath)).status).toBe(404);

    const expired = (await db.query<{ id: string }>(`INSERT INTO recruitment.candidates
      (full_name,email,phone,location,experience_years,preferred_role,retention_due_at)
      VALUES ('Synthetic Expired Candidate',$1,'+911234567890','Test City',0,'Test Role',now()-interval '1 day') RETURNING id`,
    [scheduledEmail])).rows[0]!.id;
    candidateIds.push(expired);
    await expect.poll(async () => (await db.query('SELECT 1 FROM recruitment.deletion_markers WHERE candidate_id=$1',
      [expired])).rowCount, { timeout: 105000, interval: 600 }).toBe(1);
    const response = await owner.client.call(auditPath + '?limit=100');
    expect(response.status).toBe(200);
    expect((await response.json()).items).toContainEqual(expect.objectContaining({
      action: 'candidate.purged', resourceId: candidate.id, outcome: 'success',
    }));

    syntheticDeadId = (await db.query<{ id: string }>(`INSERT INTO recruitment.background_jobs
      (kind,dedupe_key,state) VALUES ('enquiry_notification',$1,'dead') RETURNING id`, ['phase6-smoke:' + marker])).rows[0]!.id;
    const before = (await db.query<{ id: string }>(
      "SELECT id FROM recruitment.background_jobs WHERE kind='operational_alert' AND payload->>'code'='dead_jobs' ORDER BY created_at DESC LIMIT 1")).rows[0];
    await expect.poll(async () => {
      const { rows } = await db.query<{ id: string; state: string }>(`
        SELECT id,state FROM recruitment.background_jobs WHERE kind='operational_alert' AND payload->>'code'='dead_jobs'
        ORDER BY created_at DESC LIMIT 1`);
      if (rows[0] && rows[0].id !== before?.id) alertFixtureId = rows[0].id;
      return rows[0]?.state;
    }, { timeout: 105000, interval: 600 }).toBe('succeeded');
    if (alertFixtureId) expect((await mail('operational-alert-' + alertFixtureId))?.To[0]?.Address).toBe('ops@prostaffino.test');
    const ops = await owner.client.call('/admin/operational-alerts');
    expect(ops.status).toBe(200);
    expect((await ops.json()).items).toContainEqual(expect.objectContaining({ code: 'dead_jobs', state: 'succeeded' }));
  } finally {
    const remaining = await db.query<{ id: string }>(
      'SELECT id FROM recruitment.candidates WHERE email=ANY($1::text[])', [[email, scheduledEmail]]);
    for (const { id } of remaining.rows) if (!candidateIds.includes(id)) candidateIds.push(id);
    const recovered = await db.query<{ id: string }>(`SELECT privacy_request_id AS id FROM recruitment.submission_requests
      WHERE operation='privacy' AND key_digest=ANY($1::text[])`, [receipts.map(sha)]);
    const ids = Array.from(new Set([...caseIds, ...recovered.rows.map(item => item.id)]));
    const jobs = await db.query<{ id: string }>(`SELECT id FROM recruitment.background_jobs
      WHERE kind='privacy_verification' AND dedupe_key=ANY($1::text[])`, [ids]);
    for (const job of jobs.rows) await mail('privacy-' + job.id).catch(() => {});
    await db.query(`DELETE FROM recruitment.background_jobs WHERE (kind='privacy_verification' AND dedupe_key=ANY($1::text[]))
      OR (kind='candidate_purge' AND dedupe_key=ANY($2::text[])) OR id=$3 OR id=$4`,
    [ids, candidateIds, syntheticDeadId ?? null, alertFixtureId ?? null]);
    const candidates = (await db.query<{ id: string }>(
      'SELECT id FROM recruitment.candidates WHERE email=ANY($1::text[])', [[email, scheduledEmail]])).rows.map(row => row.id);
    const keys = await db.query<{ quarantine_key: string | null; approved_key: string | null }>(`
      SELECT quarantine_key,approved_key FROM recruitment.resume_objects WHERE candidate_id=ANY($1::uuid[])`, [candidates]);
    for (const row of keys.rows) {
      if (row.quarantine_key) objectKeys.add(row.quarantine_key);
      if (row.approved_key) objectKeys.add(row.approved_key);
    }
    for (const key of objectKeys) {
      await storage.remove(quarantine, key);
      await storage.remove(approved, key);
    }
    await db.query('DELETE FROM recruitment.background_jobs WHERE dedupe_key=ANY($1::text[])',
      [[...objectKeys].map(key => 'quarantine:' + key)]);
    await db.query('DELETE FROM recruitment.submission_requests WHERE privacy_request_id=ANY($1::uuid[]) OR candidate_id=ANY($2::uuid[])', [ids, candidates]);
    await db.query('DELETE FROM recruitment.privacy_verification_challenges WHERE privacy_request_id=ANY($1::uuid[])', [ids]);
    await db.query('DELETE FROM recruitment.privacy_requests WHERE id=ANY($1::uuid[])', [ids]);
    await db.query('DELETE FROM recruitment.consent_records WHERE candidate_id=ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.resumes WHERE candidate_id=ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.resume_objects WHERE candidate_id=ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.candidates WHERE id=ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.deletion_markers WHERE candidate_id=ANY($1::uuid[])', [candidateIds]);
    await db.query('DELETE FROM recruitment.retention_policy WHERE changed_by=ANY($1::uuid[])', [staffIds]);
    await db.query('DELETE FROM recruitment.audit_logs WHERE actor_id=ANY($1::uuid[]) OR resource_id=ANY($2::uuid[])',
      [staffIds, [...candidateIds, ...ids]]);
    await db.query('DELETE FROM recruitment.staff_sessions WHERE staff_id=ANY($1::uuid[])', [staffIds]);
    await db.query('DELETE FROM recruitment.staff WHERE id=ANY($1::uuid[])', [staffIds]);
    await db.end();
    if (alertFixtureId) await mail('operational-alert-' + alertFixtureId).catch(() => {});
    if (mailIds.size) await fetch(inbox + '/api/v1/messages', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ IDs: [...mailIds] }),
    }).catch(() => {});
  }
}, 230_000);
