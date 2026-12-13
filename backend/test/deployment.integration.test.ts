import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { stat, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer as createHttp } from 'node:http';
import { createServer as createHttps } from 'node:https';
import { join } from 'node:path';
import pg from 'pg';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { readAuthConfig, secureStaffCookie } from '../src/auth/config.js';
import { createProvider } from '../src/auth/provider.js';
import { createDatabase } from '../src/db/connection.js';
import { createSiteverify, localChallenge } from '../src/intake/challenge.js';
import { approved, createResumeStorage, quarantine } from '../src/intake/storage.js';
import { createR2Download, createR2Intake, createR2Worker, readR2Config } from '../src/intake/r2.js';
import { createResumeWorker } from '../src/intake/worker.js';
import { createResumeExtractionWorker } from '../src/intake/extraction.js';
import { localHttps } from '../src/web-profile.js';
import { browser, enroll } from './helpers/local-staff.js';
import { docx, pdf } from './helpers/local-submission.js';
import { resumeMediaTypes } from '../src/intake/resume-formats.js';
import { certificate, closeLoopback, listenLoopback, tlsFetch } from './helpers/loopback-https.js';
import { releaseDatabase } from './helpers/release-postgres.js';
import { listSubmissions } from '../src/recruitment/submission-search.js';
import { verifyStoragePolicies } from './helpers/storage-policies.js';
import { benchmarkSubmissions } from './helpers/submission-benchmark.js';

const enabled = process.env.PROSTAFFINO_DEPLOYMENT_TEST === '1';
const hostedR2 = process.env.PROSTAFFINO_R2_TEST === 'hosted';
const r2Enabled = hostedR2 || process.env.PROSTAFFINO_R2_TEST === '1';

it('verifies asymmetric Auth tokens against the configured loopback issuer JWKS', async () => {
  const { publicKey, privateKey } = await generateKeyPair('ES256', { extractable: true });
  const { privateKey: otherPrivate } = await generateKeyPair('ES256');
  const jwk = { ...await exportJWK(publicKey), kid: 'test-signing-key', alg: 'ES256', use: 'sig' };
  let keyRequests = 0;
  const keyServer = createHttp((request, reply) => {
    if (request.url !== '/.well-known/jwks.json') {
      reply.writeHead(404).end();
      return;
    }
    keyRequests += 1;
    reply.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ keys: [jwk] }));
  });
  const issuer = 'http://127.0.0.1:' + await listenLoopback(keyServer);
  try {
    const provider = createProvider({
      SUPABASE_AUTH_ORIGIN: issuer, SUPABASE_JWT_ALGORITHM: 'ES256',
      DATABASE_URL_AUTH: '', DATABASE_URL_ADMIN: '', SUPABASE_SERVICE_KEY: '',
      SESSION_SIGNING_SECRET: '', SESSION_ENCRYPTION_KEY: '',
    });
    const subject = randomUUID();
    const claims = () => new SignJWT({ session_id: randomUUID(), aal: 'aal2', role: 'authenticated' })
      .setSubject(subject).setAudience('authenticated').setIssuer(issuer).setIssuedAt().setExpirationTime('2m');
    const header = { alg: 'ES256', kid: jwk.kid };
    const signed = await claims().setProtectedHeader(header).sign(privateKey);
    expect(await provider.claims(signed)).toMatchObject({ sub: subject, aal: 'aal2' });
    await expect(provider.claims(await claims().setProtectedHeader(header).sign(otherPrivate))).rejects.toThrow();
    await expect(provider.claims(await claims().setIssuer('http://127.0.0.1:1').setProtectedHeader(header).sign(privateKey))).rejects.toThrow();
    await expect(provider.claims(await claims().setAudience('service_role').setProtectedHeader(header).sign(privateKey))).rejects.toThrow();
    await expect(provider.claims(await claims().setProtectedHeader({ alg: 'HS256' }).sign(randomBytes(32)))).rejects.toThrow();
    expect(keyRequests).toBe(1);
  } finally {
    await closeLoopback(keyServer);
  }
});

it.skipIf(!enabled)('rehearses HTTPS, secure sessions, Siteverify and private approved file delivery on loopback', async () => {
  const localAuthConfig = readAuthConfig(process.env);
  if (!localAuthConfig || localAuthConfig.SUPABASE_JWT_ALGORITHM !== 'ES256') {
    throw new Error('Run the deployment rehearsal with disposable asymmetric local Auth.');
  }
  // Keep the Unix socket path short for PostgreSQL on macOS.
  const root = await mkdtemp('/tmp/ps-https-');
  const tokens = new Map<string, { action: string; hostname: string; createdAt: string }>();
  const mockSecret = randomBytes(24).toString('base64url');
  const outage = randomUUID();
  const mock = createHttp(async (request, response) => {
    try {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const payload = JSON.parse(Buffer.concat(chunks).toString());
      if (request.method !== 'POST' || request.url !== '/turnstile/v0/siteverify' || payload.secret !== mockSecret
        || typeof payload.idempotency_key !== 'string' || payload.remoteip !== undefined) {
        response.writeHead(400).end();
        return;
      }
      if (payload.response === outage) {
        response.writeHead(503).end();
        return;
      }
      const ticket = tokens.get(payload.response);
      tokens.delete(payload.response);
      const result = ticket
        ? { success: true, hostname: ticket.hostname, action: ticket.action, challenge_ts: ticket.createdAt }
        : { success: false, 'error-codes': ['timeout-or-duplicate'] };
      response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result));
    } catch {
      response.writeHead(400).end();
    }
  });

  let app: ReturnType<typeof createApp> | undefined;
  let server: ReturnType<typeof createHttps> | undefined;
  let database: Awaited<ReturnType<typeof releaseDatabase>> | undefined;
  let db: pg.Pool | undefined;
  let workerPool: pg.Pool | undefined;
  const identities: string[] = [];
  let hostedKey: string | undefined;
  let hostedStorage: ReturnType<typeof createR2Worker> | undefined;
  const clients: Array<{ destroy: () => void }> = [];
  const authProvider = createProvider(localAuthConfig).admin();

  try {
    const backendPort = await listenLoopback(mock);
    const challenge = createSiteverify(mockSecret, (url, options) => {
      expect(String(url)).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
      return fetch('http://127.0.0.1:' + backendPort + '/turnstile/v0/siteverify', options);
    });
    const { ca, key, cert } = certificate(root);
    server = createHttps({ key, cert, minVersion: 'TLSv1.2' }, (request, reply) => app!.routing(request, reply));
    const port = await listenLoopback(server);
    const origin = 'https://localhost:' + port;
    const web = localHttps(port);
    const resumeRoot = join(root, 'resumes');
    const uploadConfig = r2Enabled ? readR2Config(process.env, 'intake') : undefined;
    const downloadConfig = r2Enabled ? readR2Config(process.env, 'download') : undefined;
    const workerConfig = r2Enabled ? readR2Config(process.env, 'worker') : undefined;
    if (r2Enabled && (!uploadConfig || !downloadConfig || !workerConfig)) throw new Error('R2 credentials are required.');
    if (hostedR2 && new Set([uploadConfig, downloadConfig, workerConfig].map(config => config?.credentials.accessKeyId)).size !== 3) {
      throw new Error('Use separate R2 credentials for intake, download and the worker.');
    }
    const upload = uploadConfig && createR2Intake(uploadConfig);
    const downloadStorage = downloadConfig && createR2Download(downloadConfig);
    const r2Worker = workerConfig && createR2Worker(workerConfig);
    if (hostedR2) hostedStorage = r2Worker;
    if (upload && downloadStorage && r2Worker) clients.push(upload, downloadStorage, r2Worker);
    const storage = r2Worker ?? createResumeStorage(resumeRoot);
    database = await releaseDatabase(root);
    await verifyStoragePolicies(database.url('bootstrap', 'postgres'));
    db = new pg.Pool({ connectionString: database.url('migrator') });
    workerPool = new pg.Pool({ connectionString: database.url('worker') });
    const readiness = createDatabase({
      APP_ENV: 'local', API_BIND_HOST: '127.0.0.1', API_PORT: port, LOG_LEVEL: 'silent',
      DB_POOL_MAX: 1, DATABASE_URL_HEALTH: database.url('health'),
    }, () => {});
    const intakeConfig = {
      CANDIDATE_INTAKE: 'local' as const, LOCAL_CANDIDATE_RETENTION_DAYS: 30,
      DATABASE_URL_INTAKE: database.url('intake'),
    };
    expect(() => createApp({ checkReadiness: readiness.checkReadiness, web, intakeConfig })).toThrow(/Siteverify/);
    expect(() => createApp({ checkReadiness: readiness.checkReadiness, web, intakeConfig, challenge: localChallenge })).toThrow(/Siteverify/);
    app = createApp({
      checkReadiness: readiness.checkReadiness, closeDatabase: readiness.close, logLevel: 'silent',
      web, challenge, intakeConfig, resumeRoot,
      ...(upload && downloadStorage ? {
        async putInQuarantine(key, path, size) {
          if (hostedR2) hostedKey = key;
          const result = await upload.put(key, path, size);
          if (hostedR2 && result === 'exists') hostedKey = undefined;
          return result;
        },
        openResume: downloadStorage.open,
      } : {}),
      authConfig: { ...localAuthConfig, DATABASE_URL_AUTH: database.url('auth'), DATABASE_URL_ADMIN: database.url('admin'),
        DATABASE_URL_AUDIT_READ: database.url('audit_read') },
    });
    await app.ready();

    const trust = tlsFetch(ca);
    await expect(tlsFetch()(origin + '/api/v1/health/ready')).rejects.toThrow(/certificate|verify/i);
    await expect(trust('https://127.0.0.1:' + port + '/api/v1/health/ready')).rejects.toMatchObject({ code: 'ERR_TLS_CERT_ALTNAME_INVALID' });
    const health = await trust(origin + '/api/v1/health/ready');
    expect(health.status).toBe(200);
    expect(health.headers.get('strict-transport-security')).toBe('max-age=300');
    const plain = await app.inject({ url: '/api/v1/auth/csrf', headers: {
      host: 'localhost:' + port, 'x-forwarded-proto': 'https',
    } });
    expect(plain.statusCode).toBe(403);
    expect(plain.headers['set-cookie']).toBeUndefined();

    const email = 'release-' + randomUUID() + '@prostaffino.test';
    const password = randomBytes(24).toString('base64url');
    const created = await authProvider.createUser({ email, password, email_confirm: true });
    if (created.error) throw new Error('Unable to create a synthetic TOTP identity.');
    const identity = created.data.user.id;
    identities.push(identity);
    const { rows: [staff] } = await db.query<{ id: string }>(`INSERT INTO recruitment.staff
      (email, display_name, role, state, provider_user_id) VALUES ($1,'Synthetic Release Recruiter','recruiter','active',$2) RETURNING id`,
    [email, identity]);
    const cookieHeaders: string[] = [];
    const staffBrowser = browser('', { origin, cookieName: secureStaffCookie, transport: async (url, init) => {
      const response = await trust(url, init);
      cookieHeaders.push(...response.headers.getSetCookie().filter(value => value.startsWith(secureStaffCookie + '=')));
      return response;
    } });
    expect((await staffBrowser.call('/admin/dashboard')).status).toBe(401);
    const csrf = await staffBrowser.csrf();
    expect((await staffBrowser.call('/auth/login', { method: 'POST', origin: 'http://localhost:' + port,
      token: csrf, body: { identifier: email, password } })).status).toBe(403);
    expect(await enroll(staffBrowser, email, password)).toBe(staff!.id);
    expect((await staffBrowser.call('/admin/dashboard')).status).toBe(200);
    expect(cookieHeaders.length).toBeGreaterThanOrEqual(3);
    for (const cookie of cookieHeaders) {
      for (const attribute of [/; Secure(?:;|$)/i, /; HttpOnly(?:;|$)/i, /; SameSite=Lax(?:;|$)/i, /; Path=\/(?:;|$)/i]) {
        expect(cookie).toMatch(attribute);
      }
      expect(cookie).not.toMatch(/; Domain=/i);
    }

    function issue(action: string, hostname = 'localhost', age = 0) {
      const token = randomUUID();
      tokens.set(token, { action, hostname, createdAt: new Date(Date.now() - age).toISOString() });
      return token;
    }
    const job = {
      companyName: 'Synthetic Release Company', contactName: 'Synthetic Contact', businessEmail: 'release@example.test',
      phone: '+910000000000', estimatedHiringVolume: 1, requirementDetails: 'Synthetic test requirement.',
    };
    function enquiry(token: string) {
      return trust(origin + '/api/v1/public/corporate-enquiries', { method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() },
        body: JSON.stringify({ ...job, turnstileToken: token }),
      });
    }
    for (const invalid of ['local-corporate-enquiry', issue('application'), issue('enquiry', 'wrong.test'), issue('enquiry','localhost',360_000)]) {
      expect((await enquiry(invalid)).status).toBe(422);
    }
    expect((await enquiry(outage)).status).toBe(503);
    expect((await db.query('SELECT id FROM recruitment.corporate_enquiries')).rowCount).toBe(0);
    const valid = issue('enquiry');
    expect((await enquiry(valid)).status).toBe(202);
    expect((await enquiry(valid)).status).toBe(422);
    expect((await db.query('SELECT id FROM recruitment.corporate_enquiries')).rowCount).toBe(1);

    const notice = await (await trust(origin + '/api/v1/public/corporate-enquiry-notice')).json();
    const { estimatedHiringVolume: _count, requirementDetails: _details, ...contact } = job;
    const structured = { ...contact, companyName: '=Test Formula Employer', noticeVersion: notice.version, privacyAcknowledged: true,
      brief: { objective: 'Launch customer service operations', industry: 'Customer Support', location: 'Bengaluru',
        targetDate: '2027-04-01', roles: [{ title: 'Support Specialist', headcount: 4 }, { title: 'Shift Lead', headcount: 1 }],
        budget: { currency: 'INR', minimumMinor: 500000, maximumMinor: 950000 } } };
    const submissionKey = randomUUID();
    function submit(payload: unknown, key = submissionKey) {
      return trust(origin + '/api/v1/public/corporate-enquiries', { method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify({ ...(payload as object), turnstileToken: issue('enquiry') }) });
    }
    expect((await submit({ ...structured, organisationId: randomUUID() })).status).toBe(422);
    expect((await submit({ ...structured, privacyAcknowledged: false })).status).toBe(422);
    expect((await submit({ ...structured, noticeVersion: 'stale-enquiry-v1' })).status).toBe(409);
    const submittedBrief = await submit(structured);
    expect(submittedBrief.status).toBe(202);
    const accepted = await submittedBrief.json();
    expect(accepted.reference).toMatch(/^[a-f0-9-]{36}$/);
    expect(await (await submit(structured)).json()).toEqual(accepted);
    expect((await submit({ ...structured, companyName: 'Changed company' })).status).toBe(409);
    expect((await db.query(`SELECT hiring_brief AS brief, notice_version, privacy_acknowledged_at,
      estimated_hiring_volume FROM recruitment.corporate_enquiries WHERE id=$1`, [accepted.reference])).rows).toEqual([
      { brief: structured.brief, notice_version: notice.version, privacy_acknowledged_at: expect.any(Date), estimated_hiring_volume: 5 },
    ]);
    expect((await staffBrowser.post('/admin/client-submissions/search', {})).status).toBe(403);

    const ownerEmail = 'release-owner-' + randomUUID() + '@prostaffino.test';
    const ownerPassword = randomBytes(24).toString('base64url');
    const ownerIdentity = await authProvider.createUser({ email: ownerEmail, password: ownerPassword, email_confirm: true });
    if (ownerIdentity.error) throw new Error('Unable to create the synthetic owner.');
    identities.push(ownerIdentity.data.user.id);
    await db.query(`INSERT INTO recruitment.staff (email, display_name, role, state, provider_user_id)
      VALUES ($1,'Synthetic Release Owner','owner','active',$2)`, [ownerEmail, ownerIdentity.data.user.id]);
    const owner = browser('', { origin, cookieName: secureStaffCookie, transport: trust });
    await enroll(owner, ownerEmail, ownerPassword);
    const filters = { company: 'Formula', role: 'Shift', status: 'new', order: 'oldest' } as const;
    const restrictedAdmin = new pg.Pool({ connectionString: database.url('admin') });
    try { expect(await listSubmissions(restrictedAdmin, filters, [null, null, 2])).toHaveLength(1); }
    finally { await restrictedAdmin.end(); }
    const matches = await owner.post('/admin/client-submissions/search', filters);
    expect(matches.status).toBe(200);
    const { items } = await matches.json();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: accepted.reference, roles: ['Support Specialist', 'Shift Lead'] });
    expect(items[0]).not.toHaveProperty('businessEmail');
    const firstPage = await (await owner.post('/admin/client-submissions/search', { limit: 1, order: 'oldest' })).json();
    expect(firstPage.nextCursor).toBeTypeOf('string');
    const secondPage = await (await owner.post('/admin/client-submissions/search', { limit: 1, order: 'oldest', cursor: firstPage.nextCursor })).json();
    expect(secondPage.items[0].id).toBe(accepted.reference);
    expect((await owner.post('/admin/client-submissions/search', { ...filters, cursor: firstPage.nextCursor })).status).toBe(400);
    const submission = '/admin/client-submissions/' + accepted.reference;
    expect((await staffBrowser.call(submission)).status).toBe(403);
    const detail = await owner.call(submission);
    expect(await detail.json()).toMatchObject({ brief: structured.brief, businessEmail: contact.businessEmail });
    expect((await owner.post(submission + '/assignment', { staffId: staff!.id }, 'PATCH')).status).toBe(200);
    expect((await owner.post(submission + '/notes', { body: 'Internal synthetic follow-up' })).status).toBe(204);
    expect(await (await owner.call(submission + '/notes')).json()).toMatchObject({ items: [{ body: 'Internal synthetic follow-up' }] });
    const exporter = await owner.post('/admin/client-submissions/export', filters);
    expect(exporter.status).toBe(200);
    const csv = await exporter.text();
    expect(csv).toContain("'=Test Formula Employer");
    expect(csv).not.toContain(contact.businessEmail);
    expect((await db.query(`SELECT action FROM recruitment.audit_logs WHERE action LIKE 'enquiry.%'
      AND (resource_id = $1 OR action = 'enquiry.exported') ORDER BY action`, [accepted.reference])).rows)
      .toEqual(['enquiry.assigned', 'enquiry.exported', 'enquiry.note_added'].map(action => ({ action })));
    const enquiryStaffPath = '/admin/enquiries/' + accepted.reference;
    expect((await owner.post(enquiryStaffPath, { status: 'reviewing' }, 'PATCH')).status).toBe(200);
    expect((await owner.post(enquiryStaffPath, { status: 'confirmed' }, 'PATCH')).status).toBe(200);
    const converted = await owner.post(enquiryStaffPath + '/convert', {
      title: 'Synthetic support hiring', details: 'Test-only private requirement', headcount: 5,
    });
    expect(converted.status).toBe(201);
    const requirement = await converted.json();
    expect((await staffBrowser.call('/admin/requirements/' + requirement.id)).status).toBe(200);

    const privacy = await trust(origin + '/api/v1/public/privacy-requests', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() },
      body: JSON.stringify({ type: 'access', email: 'unmatched@example.test', turnstileToken: issue('privacy') }),
    });
    expect(privacy.status).toBe(202);

    const bytes = pdf();
    const candidateEmail = 'release-candidate@example.test';
    const file = new FormData();
    file.append('manifest', JSON.stringify({
      fullName: 'Synthetic Release Applicant', email: candidateEmail, phone: '+910000000000',
      location: 'Test City', experienceYears: 2, preferredRole: 'Test Role', recruitmentConsent: true,
      privacyNoticeAcknowledged: true, privacyNoticeVersion: 'local-recruitment-v1',
      resumeSha256: createHash('sha256').update(bytes).digest('hex'), turnstileToken: issue('application'),
    }));
    file.append('resume', new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'sample.pdf');
    const submitted = await trust(origin + '/api/v1/public/candidate-submissions', {
      method: 'POST', headers: { Origin: origin, 'Idempotency-Key': randomUUID() }, body: file,
    });
    expect(submitted.status).toBe(202);
    expect(await submitted.json()).toEqual({ message: 'Your request was received.' });
    const { rows: [record] } = await db.query<{ candidate: string; resume: string; key: string }>(`
      SELECT c.id AS candidate,r.id AS resume,o.quarantine_key AS key FROM recruitment.candidates c
      JOIN recruitment.resumes r ON r.candidate_id=c.id JOIN recruitment.resume_objects o ON o.id=r.object_id
      WHERE c.email=$1`, [candidateEmail]);
    expect(record).toBeDefined();
    await db.query('INSERT INTO recruitment.candidate_assignments (candidate_id,staff_id,granted_by) VALUES($1,$2,$2)',
      [record!.candidate, staff!.id]);
    const download = '/admin/candidates/' + record!.candidate + '/resumes/' + record!.resume + '/download';
    expect((await staffBrowser.call(download)).status).toBe(404);
    if (hostedR2 && upload && uploadConfig) {
      const anonymous = await fetch(uploadConfig.endpoint + '/' + uploadConfig.buckets[quarantine] + '/' + record!.key,
        { signal: AbortSignal.timeout(10000) });
      await anonymous.body?.cancel();
      expect([400, 401, 403, 404]).toContain(anonymous.status);
      const fixture = join(root, 'conditional-upload.pdf');
      await writeFile(fixture, bytes, { mode: 0o600 });
      expect(await upload.put(record!.key, fixture, bytes.length)).toBe('exists');
    } else if (uploadConfig && downloadConfig) {
      expect((await fetch(uploadConfig.endpoint + '/' + uploadConfig.buckets[quarantine] + '/' + record!.key)).status).toBe(403);
      const quarantineCredential = new S3Client({ ...uploadConfig, region: 'auto', forcePathStyle: true });
      const readOnly = new S3Client({ ...downloadConfig, region: 'auto', forcePathStyle: true });
      clients.push(quarantineCredential, readOnly);
      await expect(quarantineCredential.send(new GetObjectCommand({ Bucket: uploadConfig.buckets[quarantine],
        Key: record!.key }))).rejects.toMatchObject({ $metadata: { httpStatusCode: 403 } });
      await expect(readOnly.send(new PutObjectCommand({ Bucket: downloadConfig.buckets[approved],
        Key: record!.key, Body: bytes }))).rejects.toMatchObject({ $metadata: { httpStatusCode: 403 } });
    } else {
      expect((await stat(join(resumeRoot, quarantine, record!.key))).mode & 0o777).toBe(0o600);
      expect((await stat(join(resumeRoot, quarantine))).mode & 0o777).toBe(0o700);
    }
    expect((await trust(origin + '/' + quarantine + '/' + record!.key)).status).toBe(404);
    const worker = createResumeWorker(workerPool, storage);
    expect(await worker.runOnce()).toBe('processed');
    expect((await trust(origin + '/api/v1' + download)).status).toBe(401);
    expect((await trust(origin + '/' + approved + '/' + record!.key)).status).toBe(404);
    if (hostedR2 && downloadConfig) {
      const anonymous = await fetch(downloadConfig.endpoint + '/' + downloadConfig.buckets[approved] + '/' + record!.key,
        { signal: AbortSignal.timeout(10000) });
      await anonymous.body?.cancel();
      expect([400, 401, 403, 404]).toContain(anonymous.status);
    } else if (downloadConfig) {
      expect((await fetch(downloadConfig.endpoint + '/' + downloadConfig.buckets[approved] + '/' + record!.key)).status).toBe(403);
      const listed = [];
      for await (const item of storage.list(approved)) listed.push(item.key);
      expect(listed).toContain(record!.key);
    }
    const attachment = await staffBrowser.call(download);
    expect(attachment.status).toBe(200);
    expect(attachment.headers.get('content-disposition')).toBe('attachment; filename="resume.pdf"');
    expect(attachment.headers.get('cache-control')).toBe('private, no-store');
    expect(Buffer.from(await attachment.arrayBuffer())).toEqual(bytes);
    const extraction = createResumeExtractionWorker(workerPool, storage, async () => ({
      state: 'indexed', parserVersion: 'explicit-skills-v1', skills: ['PostgreSQL', 'Python'],
    }));
    expect(await extraction.runOnce()).toBe('succeeded');
    expect(await extraction.runOnce()).toBe('idle');
    const findSkill = await staffBrowser.post('/admin/candidates/search', { keyword: 'PostgreSQL' });
    expect(findSkill.status).toBe(200);
    expect((await findSkill.json()).items).toHaveLength(1);
    const summaries = await staffBrowser.call('/admin/candidates/' + record!.candidate + '/resumes');
    expect(await summaries.json()).toMatchObject({ items: [{ extractionStatus: 'indexed', extractedSkills: ['postgresql', 'python'] }] });
    if (!hostedR2) {
      const corrupt = Buffer.from(bytes);
      corrupt[corrupt.length - 1] = corrupt.at(-1)! ^ 1;
      if (r2Worker) {
        const fixture = join(root, 'corrupted.pdf');
        await writeFile(fixture, corrupt, { mode: 0o600 });
        await storage.remove(approved, record!.key);
        expect(await storage.put(approved, record!.key, fixture, corrupt.length)).toBe('stored');
      } else {
        await writeFile(join(resumeRoot, approved, record!.key), corrupt, { mode: 0o600 });
      }
      expect((await staffBrowser.call(download)).status).toBe(503);
    }
    expect(await worker.runOnce()).toBe('processed');
    await expect(storage.get(quarantine, record!.key)).rejects.toMatchObject(r2Worker
      ? { $metadata: { httpStatusCode: 404 } } : { code: 'ENOENT' });

    if (!hostedR2) {
      const newNotice = await (await trust(origin + '/api/v1/public/talent-network-notice')).json();
      const contact = 'talent-network-fixture@example.test';
      const talentProfile = {
        relocation: 'discussion', experienceBand: '3_to_5', noticePeriod: 'serving', keySkills: 'Process Mapping',
        currentCtc: { preference: 'amount', amountLpa: '12.50' }, accuracyConfirmed: true,
      };
      const uploadKey = randomUUID();
      function sendTalent(document: Buffer, profile: unknown, key = uploadKey) {
        const data = new FormData();
        data.append('manifest', JSON.stringify({ fullName: 'Synthetic Talent Applicant', email: contact,
          phone: '+910000000000', location: 'Test City and State', talentProfile: profile,
          recruitmentConsent: true, privacyNoticeAcknowledged: true, privacyNoticeVersion: newNotice.version,
          resumeFormat: 'docx', resumeSha256: createHash('sha256').update(document).digest('hex'), turnstileToken: issue('application'),
        }));
        data.append('resume', new Blob([new Uint8Array(document)], { type: resumeMediaTypes.docx }), 'sample.docx');
        return trust(origin + '/api/v1/public/candidate-submissions', {
          method: 'POST', headers: { Origin: origin, 'Idempotency-Key': key }, body: data,
        });
      }
      const word = docx();
      expect((await sendTalent(word, { ...talentProfile, accuracyConfirmed: false }, randomUUID())).status).toBe(422);
      expect((await sendTalent(docx(false), talentProfile, randomUUID())).status).toBe(422);
      expect((await sendTalent(word, talentProfile)).status).toBe(202);
      expect((await sendTalent(word, talentProfile)).status).toBe(202);
      const { rows } = await db.query<{ candidate: string; resume: string; version: string }>(`
        SELECT c.id AS candidate, r.id AS resume, n.version FROM recruitment.candidates c JOIN recruitment.resumes r ON r.candidate_id = c.id
        JOIN recruitment.consent_records s ON s.candidate_id = c.id JOIN recruitment.notice_versions n ON n.id = s.notice_version_id
        WHERE c.email = $1`, [contact]);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.version).toBe('talent-network-v1');
      const profilePath = '/admin/candidates/' + rows[0]!.candidate;
      const wordPath = profilePath + '/resumes/' + rows[0]!.resume + '/download';
      expect(await (await owner.call(profilePath)).json()).toMatchObject({ talentProfile, experienceYears: null, preferredRole: null });
      expect((await owner.call(wordPath)).status).toBe(404);
      expect(await worker.runOnce()).toBe('processed');
      const wordDownload = await owner.call(wordPath);
      expect(wordDownload.status).toBe(200);
      expect(wordDownload.headers.get('content-type')).toBe(resumeMediaTypes.docx);
      expect(wordDownload.headers.get('content-disposition')).toBe('attachment; filename="resume.docx"');
      expect(Buffer.from(await wordDownload.arrayBuffer())).toEqual(word);
      expect((await staffBrowser.call(wordPath)).status).toBe(404);
      expect(await (await owner.post('/admin/candidates/search', { keyword: 'Process Mapping' })).json())
        .toMatchObject({ items: [{ id: rows[0]!.candidate }] });
      expect(await extraction.runOnce()).toBe('idle');
    }

    const signed = staffBrowser.sessionCookie();
    expect((await staffBrowser.post('/auth/logout')).status).toBe(204);
    expect(cookieHeaders.at(-1)).toMatch(/; Secure(?:;|$)/i);
    expect((await staffBrowser.call('/auth/session', { savedCookie: signed })).status).toBe(401);
    await benchmarkSubmissions(db);
  } finally {
    const key = hostedKey;
    const remote = hostedStorage;
    const cleanup = key && remote ? await Promise.allSettled([
      remote.remove(quarantine, key), remote.remove(approved, key),
    ]) : [];
    for (const client of clients) client.destroy();
    await closeLoopback(server);
    await app?.close();
    await Promise.all([db?.end(), workerPool?.end(), closeLoopback(mock)]);
    database?.close();
    await rm(root, { recursive: true, force: true });
    for (const identity of identities) {
      const deleted = await authProvider.deleteUser(identity);
      if (deleted.error) throw new Error('Synthetic identity cleanup failed.');
    }
    if (cleanup.some(result => result.status === 'rejected')) {
      throw new Error('Unable to confirm removal of synthetic R2 object ' + key);
    }
  }
}, 90000);
