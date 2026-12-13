import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { expect, it } from 'vitest';
import { readAuthConfig } from '../src/auth/config.js';
import { approved, createResumeStorage, quarantine } from '../src/intake/storage.js';
import { browser } from './helpers/local-staff.js';
import { createLocalAuthorizedStaff } from './helpers/local-authorized-staff.js';
import { pdf, submit } from './helpers/local-submission.js';

const live = process.env.PROSTAFFINO_RECRUITMENT_TEST === '1';

it.skipIf(!live)('lists real submissions and only streams authorized approved bytes, with scoped notes and history', async () => {
  const config = readAuthConfig(process.env);
  if (!config) throw new Error('Local Auth is required.');
  const auth = config;
  const db = new pg.Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
  const storage = createResumeStorage();
  const suffix = randomUUID();
  const contact = 'phase4-candidate-' + suffix + '@example.test';
  const hiddenContact = 'phase4-other-' + suffix + '@example.test';
  const staffIds: string[] = [];
  const candidates: string[] = [];
  const resumes: string[] = [];
  const objects: string[] = [];
  const storageKeys: string[] = [];
  const requirements: string[] = [];
  let companyId: string | undefined;

  async function staff(role: 'admin' | 'recruiter') {
    const account = await createLocalAuthorizedStaff(db, auth, role, 'phase4');
    staffIds.push(account.id);
    expect(await (await account.client.call('/auth/session')).json()).toMatchObject({ role, staffId: account.id });
    return account;
  }

  const root = '/admin/candidates';
  try {
    expect((await browser().call(root)).status).toBe(401);
    const admin = await staff('admin');
    const recruiter = await staff('recruiter');
    const submissionKey = randomUUID();
    let submission = await submit(contact, pdf(), submissionKey, { sourceJobSlug: 'medical-billing' });
    for (let retry = 0; retry < 3 && (submission.status >= 500 || submission.status === 409); retry += 1) {
      await submission.body?.cancel();
      await delay(1500);
      submission = await submit(contact, pdf(), submissionKey, { sourceJobSlug: 'medical-billing' });
    }
    expect(submission.status, `Candidate intake response type ${submission.headers.get('content-type')}`).toBe(202);

    const uploaded = (await db.query<{
      candidate: string; resume: string; object: string; key: string; digest: string; bytes: number;
    }>(`SELECT r.candidate_id AS candidate, r.id AS resume, o.id AS object, o.quarantine_key AS key,
        o.sha256 AS digest, o.size_bytes AS bytes FROM recruitment.candidates c
      JOIN recruitment.resumes r ON r.candidate_id = c.id JOIN recruitment.resume_objects o ON o.id = r.object_id
      WHERE c.email = $1`, [contact])).rows[0]!;
    candidates.push(uploaded.candidate);
    resumes.push(uploaded.resume);
    objects.push(uploaded.object);
    storageKeys.push(uploaded.key);

    const hidden = (await db.query<{ id: string }>(`INSERT INTO recruitment.candidates
      (full_name, email, phone, location, experience_years, preferred_role, retention_due_at)
      VALUES ('Synthetic Other Candidate', $1, '+911234567890', 'Test City', 0, 'Test Role', now() + interval '1 day')
      RETURNING id`, [hiddenContact])).rows[0]!.id;
    candidates.push(hidden);
    const pendingKey = randomUUID() + '.pdf';
    const pendingObject = (await db.query<{ id: string }>(`INSERT INTO recruitment.resume_objects
      (candidate_id, quarantine_key, size_bytes, sha256) VALUES ($1, $2, $3, $4) RETURNING id`,
    [uploaded.candidate, pendingKey, uploaded.bytes, uploaded.digest])).rows[0]!.id;
    objects.push(pendingObject);
    const pending = (await db.query<{ id: string }>(`INSERT INTO recruitment.resumes (candidate_id, object_id, version)
      VALUES ($1, $2, 2) RETURNING id`, [uploaded.candidate, pendingObject])).rows[0]!.id;
    resumes.push(pending);

    const path = root + '/' + uploaded.candidate;
    const downloadPath = path + '/resumes/' + uploaded.resume + '/download';
    const search = await admin.client.post(root + '/search', { email: contact });
    expect(search.status).toBe(200);
    const listing = await search.json();
    expect(listing.items).toHaveLength(1);
    expect(listing.items[0]).toMatchObject({ id: uploaded.candidate, fullName: 'Synthetic Resume Applicant' });
    expect(listing.items[0]).not.toHaveProperty('email');
    expect(await (await admin.client.call(path)).json()).toMatchObject({ email: contact, experienceYears: 2.5 });
    expect((await recruiter.client.call(path)).status).toBe(404);
    expect(await (await recruiter.client.post(root + '/search', { email: contact })).json()).toEqual({ items: [], nextCursor: null });
    const first = await (await admin.client.call(root + '?limit=1')).json();
    expect(first.nextCursor).toBeTruthy();
    const next = root + '?limit=1&cursor=' + encodeURIComponent(first.nextCursor);
    expect((await admin.client.call(next)).status).toBe(200);
    expect((await recruiter.client.call(next)).status).toBe(400);
    expect((await admin.client.call(next + '&status=active')).status).toBe(400);
    expect((await admin.client.call(next + 'bad')).status).toBe(400);

    expect((await recruiter.client.post(path + '/assignments', { staffId: recruiter.id })).status).toBe(403);
    expect((await admin.client.post(path + '/assignments', { staffId: recruiter.id })).status).toBe(204);
    expect((await recruiter.client.call(path)).status).toBe(200);
    const versions = await (await recruiter.client.call(path + '/resumes')).json();
    expect(versions.items).toContainEqual(expect.objectContaining({ id: pending, status: 'pending' }));
    expect(JSON.stringify(versions)).not.toContain(uploaded.key);
    expect((await recruiter.client.call(path + '/resumes/' + pending + '/download')).status).toBe(404);
    expect((await admin.client.call(root + '/' + hidden + '/resumes/' + uploaded.resume + '/download')).status).toBe(404);
    expect((await browser().call(downloadPath)).status).toBe(401);

    await expect.poll(async () => (await db.query<{ state: string }>(
      'SELECT state FROM recruitment.resume_objects WHERE id = $1', [uploaded.object])).rows[0]?.state,
    { timeout: 30_000, interval: 350 }).toBe('approved');
    const download = await recruiter.client.call(downloadPath);
    expect(download.status).toBe(200);
    expect(download.headers.get('content-disposition')).toBe('attachment; filename="resume.pdf"');
    expect(download.headers.get('cache-control')).toBe('private, no-store');
    expect(download.headers.get('x-content-type-options')).toBe('nosniff');
    expect(Buffer.from(await download.arrayBuffer())).toEqual(pdf());
    expect((await db.query(`SELECT action FROM recruitment.audit_logs
      WHERE actor_id = $1 AND request_id = $2 AND resource_id = $3 AND outcome = 'success'`,
    [recruiter.id, download.headers.get('x-request-id'), uploaded.resume])).rows)
      .toEqual([{ action: 'resume.download.authorized' }]);

    expect((await admin.client.post(path + '/assignments/' + recruiter.id, {}, 'DELETE')).status).toBe(204);
    expect((await recruiter.client.call(downloadPath)).status).toBe(404);

    companyId = (await db.query<{ id: string }>(`INSERT INTO recruitment.companies (display_name)
      VALUES ('Synthetic Phase 4 Ltd') RETURNING id`)).rows[0]!.id;
    for (const title of ['Assigned Test Requirement', 'Other Test Requirement']) {
      const result = await db.query<{ id: string }>(`INSERT INTO recruitment.hiring_requirements
        (company_id, title, details, headcount, owner_staff_id, state)
        VALUES ($1, $2, 'Test only', 1, $3, 'open') RETURNING id`, [companyId, title, admin.id]);
      requirements.push(result.rows[0]!.id);
    }
    const [assigned, unrelated] = requirements;
    await db.query(`INSERT INTO recruitment.requirement_assignments (requirement_id, staff_id, granted_by)
      VALUES ($1, $2, $3)`, [assigned, recruiter.id, admin.id]);
    const app = await admin.client.post('/admin/applications', { candidateId: uploaded.candidate, requirementId: assigned });
    expect(app.status).toBe(201);
    const application = await app.json();
    const other = await admin.client.post('/admin/applications', { candidateId: uploaded.candidate, requirementId: unrelated });
    expect(other.status).toBe(201);
    const otherId = (await other.json()).id;
    const appPath = '/admin/applications/' + application.id;

    expect((await recruiter.client.call(path)).status).toBe(200);
    const scopedProfile = await recruiter.client.call(root + '/' + uploaded.candidate);
    expect(scopedProfile.status).toBe(200);
    expect(await scopedProfile.json()).toMatchObject({ sourceJobSlug: 'medical-billing' });
    const pipeline = await recruiter.client.call('/admin/applications');
    expect(pipeline.status).toBe(200);
    const { items: pipelineItems } = await pipeline.json();
    expect(pipelineItems).toEqual(expect.arrayContaining([expect.objectContaining({
      id: application.id, candidateName: 'Synthetic Resume Applicant', createdAt: expect.any(String),
    })]));
    expect(pipelineItems.some((item: { id: string }) => item.id === otherId)).toBe(false);
    const appList = await (await recruiter.client.call('/admin/applications?candidateId=' + uploaded.candidate)).json();
    expect(appList.items.map((item: { id: string }) => item.id)).toEqual([application.id]);
    expect((await recruiter.client.call('/admin/applications/' + otherId + '/history')).status).toBe(404);
    expect((await admin.client.post(path + '/notes', { text: 'Candidate-wide test note' })).status).toBe(201);
    expect((await recruiter.client.post(path + '/notes', { text: 'Out of scope', requirementId: unrelated })).status).toBe(404);
    expect((await recruiter.client.post(path + '/notes', { text: 'Scoped test note', requirementId: assigned })).status).toBe(201);
    const notes = await (await recruiter.client.call(path + '/notes')).json();
    expect(notes.items.map((item: { text: string }) => item.text)).toEqual(['Scoped test note']);
    expect((await recruiter.client.post(appPath, { status: 'placed', expectedVersion: 1 }, 'PATCH')).status).toBe(409);
    const updated = await recruiter.client.post(appPath, { status: 'screening', expectedVersion: 1 }, 'PATCH');
    expect(updated.status).toBe(200);
    expect(await updated.json()).toMatchObject({ status: 'screening', version: 2 });
    expect((await recruiter.client.post(appPath, { status: 'closed', expectedVersion: 1 }, 'PATCH')).status).toBe(409);
    const history = await (await recruiter.client.call(appPath + '/history')).json();
    expect(history.items.map(({ fromStatus, toStatus }: { fromStatus: string | null; toStatus: string }) =>
      [fromStatus, toStatus])).toEqual([['new', 'screening'], [null, 'new']]);

    await db.query("UPDATE recruitment.resume_objects SET state = 'rejected' WHERE id = $1", [pendingObject]);
    expect((await admin.client.call(path + '/resumes/' + pending + '/download')).status).toBe(404);
    await db.query(`INSERT INTO recruitment.privacy_requests (candidate_id, kind, state, verified_at, due_at)
      VALUES ($1, 'withdrawal', 'verified', now(), now() + interval '1 day')`, [uploaded.candidate]);
    expect((await admin.client.call(downloadPath)).status).toBe(404);
    expect((await admin.client.call(path)).status).toBe(404);
    await db.query('DELETE FROM recruitment.privacy_requests WHERE candidate_id = $1', [uploaded.candidate]);
    await db.query("UPDATE recruitment.candidates SET retention_due_at = now() - interval '1 second' WHERE id = $1", [uploaded.candidate]);
    expect((await admin.client.call(downloadPath)).status).toBe(404);
    const attempts = await db.query(`SELECT outcome FROM recruitment.audit_logs
      WHERE resource_id = ANY($1::uuid[]) AND action LIKE 'resume.download.%'`, [resumes]);
    expect(attempts.rows.filter(row => row.outcome === 'denied').length).toBeGreaterThanOrEqual(5);
  } finally {
    // Let the real worker finish the temporary upload if a check failed before the download.
    for (let attempt = 0; objects.length && attempt < 30; attempt += 1) {
      const active = await db.query(`SELECT 1 FROM recruitment.background_jobs
        WHERE (object_id = ANY($1::uuid[]) OR dedupe_key = ANY($2::text[])) AND state IN ('pending', 'running')`,
      [objects, storageKeys.map(key => 'quarantine:' + key)]);
      if (!active.rowCount) break;
      await delay(250);
    }
    for (const key of storageKeys) {
      await storage.remove(quarantine, key);
      await storage.remove(approved, key);
    }
    await db.query('DELETE FROM recruitment.background_jobs WHERE object_id = ANY($1::uuid[]) OR dedupe_key = ANY($2::text[])',
      [objects, storageKeys.map(key => 'quarantine:' + key)]);
    await db.query('DELETE FROM recruitment.submission_requests WHERE candidate_id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.privacy_requests WHERE candidate_id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.consent_records WHERE candidate_id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.candidate_notes WHERE candidate_id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.status_history h USING recruitment.applications a WHERE h.application_id = a.id AND a.candidate_id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.applications WHERE candidate_id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.candidate_assignments WHERE candidate_id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.requirement_assignments WHERE requirement_id = ANY($1::uuid[])', [requirements]);
    await db.query('DELETE FROM recruitment.hiring_requirements WHERE id = ANY($1::uuid[])', [requirements]);
    if (companyId) await db.query('DELETE FROM recruitment.companies WHERE id = $1', [companyId]);
    await db.query('DELETE FROM recruitment.resumes WHERE id = ANY($1::uuid[])', [resumes]);
    await db.query('DELETE FROM recruitment.resume_objects WHERE id = ANY($1::uuid[])', [objects]);
    await db.query('DELETE FROM recruitment.candidates WHERE id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.audit_logs WHERE actor_id = ANY($1::uuid[]) OR resource_id = ANY($2::uuid[])', [staffIds, resumes]);
    await db.query('DELETE FROM recruitment.staff_sessions WHERE staff_id = ANY($1::uuid[])', [staffIds]);
    await db.query('DELETE FROM recruitment.staff WHERE id = ANY($1::uuid[])', [staffIds]);
    await db.end();
  }
}, 140_000);
