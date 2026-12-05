import { randomBytes, randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import { URI, TOTP } from 'otpauth';
import pg from 'pg';
import { expect, it } from 'vitest';
import { readAuthConfig, staffCookie } from '../src/auth/config.js';
import { createProvider } from '../src/auth/provider.js';

const base = 'http://localhost:3000';
const testEnabled = Boolean(process.env.PROSTAFFINO_AUTH_TEST === '1');

function browser() {
  let cookie = '';
  async function call(path: string, options: {
    method?: string; body?: unknown; token?: string; origin?: string; savedCookie?: string;
  } = {}) {
    const headers = new Headers();
    if (options.savedCookie ?? cookie) headers.set('cookie', options.savedCookie ?? cookie);
    if (options.method) {
      headers.set('Content-Type', 'application/json');
      headers.set('Origin', options.origin ?? base);
      if (options.token) headers.set('X-CSRF-Token', options.token);
    }
    const response = await fetch(base + '/api/v1' + path, {
      headers, ...(options.method ? { method: options.method, body: JSON.stringify(options.body ?? {}) } : {}),
    });
    if (!options.savedCookie) {
      const set = response.headers.getSetCookie().find(value => value.startsWith(staffCookie + '='));
      if (set) cookie = set.split(';')[0] ?? '';
    }
    return response;
  }
  async function csrf() {
    const response = await call('/auth/csrf');
    expect(response.status).toBe(200);
    return (await response.json()).token as string;
  }
  async function post(path: string, body?: unknown, method = 'POST') {
    return call(path, { method, body, token: await csrf() });
  }
  return { call, csrf, post, sessionCookie: () => cookie };
}

async function readProof(recipient: string) {
  const response = await fetch('http://127.0.0.1:55026/api/v1/messages');
  const { messages } = await response.json() as {messages: {ID: string; To: {Address: string}[]}[]};
  const matching = messages.find(message => message.To.some(address => address.Address === recipient));
  if (!matching) throw new Error('Test email was not delivered.');
  const message = await fetch('http://127.0.0.1:55026/api/v1/message/' + matching.ID);
  const { Text: text } = await message.json() as {Text: string};
  const link = text.match(/http:\/\/localhost:3000\/admin\/login#[^\s]+/)?.[0];
  const proof = link && new URLSearchParams(new URL(link).hash.slice(1)).get('proof');
  if (!proof) throw new Error('Test email did not include a proof.');
  return proof;
}

it.skipIf(!testEnabled)('authenticates through local Supabase, enforces TOTP and role scope, and revokes sessions', async () => {
  const config = readAuthConfig(process.env);
  if (!config) throw new Error('Local Auth configuration is unavailable.');
  const provider = createProvider(config);
  const db = new pg.Client({ connectionString: process.env.DATABASE_MIGRATION_URL, connectionTimeoutMillis: 2500 });
  const suffix = randomUUID().slice(0, 12);
  const ownerEmail = 'phase2-owner-' + suffix + '@prostaffino.test';
  const recruiterEmail = 'phase2-recruiter-' + suffix + '@prostaffino.test';
  const accessPassword = randomBytes(24).toString('base64url');
  const replacementPassword = randomBytes(24).toString('base64url');
  const actors: string[] = [];
  const providerUsers: string[] = [];
  const candidates: string[] = [];
  await db.connect();

  async function enroll(client: ReturnType<typeof browser>, email: string, secret: string, proveDenials = false) {
    const response = await client.post('/auth/login', { identifier: email, password: secret });
    expect(response.status).toBe(200);
    expect((await response.json()).stage).toBe('mfa_enrollment_required');
    const beforeMfa = client.sessionCookie();
    expect((await client.call('/admin/dashboard')).status).toBe(401);
    const enrollment = await client.post('/auth/mfa/enroll');
    expect(enrollment.status).toBe(200);
    const { factorId, provisioningUri } = await enrollment.json();
    const otp = URI.parse(provisioningUri);
    if (!(otp instanceof TOTP)) throw new Error('A TOTP enrollment was expected.');
    const code = otp.generate();
    if (proveDenials) {
      const challenge = await client.post('/auth/mfa/challenge', { factorId });
      expect(challenge.status).toBe(200);
      const { challengeId } = await challenge.json();
      expect((await client.post('/auth/mfa/verify', {
        factorId, challengeId, code: code === '000000' ? '000001' : '000000',
      })).status).toBe(401);
      expect((await client.call('/admin/dashboard')).status).toBe(401);
    }
    const challenge = await client.post('/auth/mfa/challenge', { factorId });
    expect(challenge.status).toBe(200);
    const { challengeId } = await challenge.json();
    const verified = await client.post('/auth/mfa/verify', { factorId, challengeId, code: otp.generate() });
    expect(verified.status).toBe(200);
    expect(client.sessionCookie() !== beforeMfa).toBe(true);
    expect((await client.call('/admin/dashboard', { savedCookie: beforeMfa })).status).toBe(401);
    const body = await verified.json();
    expect(Object.keys(body)).not.toContain('access_token');
    expect(Object.keys(body)).not.toContain('refresh_token');
    return body.staffId as string;
  }

  try {
    const syntheticOwner = await provider.admin().createUser({ email: ownerEmail, password: accessPassword, email_confirm: true });
    if (syntheticOwner.error) throw new Error('Synthetic owner provisioning failed.');
    providerUsers.push(syntheticOwner.data.user.id);
    const ownerInsert = await db.query<{id: string}>(`
      INSERT INTO recruitment.staff (email, display_name, role, state, provider_user_id)
      VALUES ($1, 'Synthetic Phase 2 Owner', 'owner', 'active', $2) RETURNING id
    `, [ownerEmail, syntheticOwner.data.user.id]);
    if (!ownerInsert.rows[0]) throw new Error('Synthetic owner row missing.');
    actors.push(ownerInsert.rows[0].id);

    const owner = browser();
    expect((await owner.call('/admin/staff')).status).toBe(401);
    const csrf = await owner.csrf();
    expect((await owner.call('/auth/login', { method: 'POST', body: {}, origin: 'http://example.test', token: csrf })).status).toBe(403);
    expect((await owner.call('/auth/login', { method: 'POST', body: {} })).status).toBe(403);
    expect((await owner.post('/auth/login', { identifier: ownerEmail, password: 'Incorrect test password' })).status).toBe(401);
    await enroll(owner, ownerEmail, accessPassword, true);
    expect((await owner.call('/admin/staff')).status).toBe(200);

    const invite = await owner.post('/admin/staff/invitations', { displayName: 'Synthetic Phase 2 Recruiter', email: recruiterEmail, role: 'recruiter' });
    expect(invite.status).toBe(202);
    const invited = (await db.query<{id: string; provider_user_id: string}>(
      'SELECT id, provider_user_id FROM recruitment.staff WHERE email = $1',
      [recruiterEmail],
    )).rows[0];
    if (!invited) throw new Error('Synthetic invitation row missing.');
    actors.push(invited.id);
    providerUsers.push(invited.provider_user_id);

    const recruiter = browser();
    const inviteProof = await readProof(recruiterEmail);
    expect((await recruiter.post('/auth/invitations/accept', { code: inviteProof, newPassword: accessPassword })).status).toBe(204);
    const recruiterId = await enroll(recruiter, recruiterEmail, accessPassword);
    expect((await recruiter.call('/admin/staff')).status).toBe(403);
    expect((await recruiter.post('/admin/staff/' + invited.id, { role: 'owner' }, 'PATCH')).status).toBe(403);

    for (const ordinal of [1, 2]) {
      const result = await db.query<{id: string}>(`
        INSERT INTO recruitment.candidates (full_name, email, phone, location, experience_years, preferred_role, retention_due_at)
        VALUES ('Synthetic Phase 2 Candidate', $1, '+910000000000', 'Test City', 0, 'Test Role', now() + interval '1 day')
        RETURNING id
      `, ['phase2-candidate-' + ordinal + '-' + suffix + '@example.test']);
      if (!result.rows[0]) throw new Error('Synthetic candidate row missing.');
      candidates.push(result.rows[0].id);
    }
    await db.query('INSERT INTO recruitment.candidate_assignments (candidate_id, staff_id, granted_by) VALUES ($1, $2, $3)',
      [candidates[0], recruiterId, actors[0]]);
    const dashboard = await recruiter.call('/admin/dashboard');
    expect(dashboard.status).toBe(200);
    expect(await dashboard.json()).toEqual({ candidateCount: 1, openRequirementCount: 0 });

    expect((await recruiter.post('/auth/recovery/request', { email: recruiterEmail })).status).toBe(202);
    const recoverProof = await readProof(recruiterEmail);
    const recovery = browser();
    expect((await recovery.post('/auth/recovery/exchange', { code: recoverProof })).status).toBe(200);
    expect((await recovery.call('/admin/dashboard')).status).toBe(401);
    expect((await recovery.post('/auth/recovery/complete', { newPassword: replacementPassword })).status).toBe(204);
    expect((await recruiter.call('/auth/session')).status).toBe(401);
    const next = await recruiter.post('/auth/login', { identifier: recruiterEmail, password: replacementPassword });
    expect(next.status).toBe(200);
    expect((await next.json()).stage).toBe('mfa_required');

    const deactivated = await owner.post('/admin/staff/' + recruiterId, { status: 'inactive' }, 'PATCH');
    expect(deactivated.status).toBe(200);
    expect((await recruiter.post('/auth/login', { identifier: recruiterEmail, password: replacementPassword })).status).toBe(401);
    expect((await owner.post('/auth/logout')).status).toBe(204);
    expect((await owner.call('/auth/session')).status).toBe(401);
  } finally {
    await db.query('DELETE FROM recruitment.candidate_assignments WHERE candidate_id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.candidates WHERE id = ANY($1::uuid[])', [candidates]);
    await db.query('DELETE FROM recruitment.audit_logs WHERE actor_id = ANY($1::uuid[]) OR resource_id = ANY($1::uuid[])', [actors]);
    await db.query('DELETE FROM recruitment.staff_sessions WHERE staff_id = ANY($1::uuid[])', [actors]);
    await db.query('UPDATE recruitment.staff SET invited_by = NULL WHERE id = ANY($1::uuid[])', [actors]);
    await db.query('DELETE FROM recruitment.staff WHERE id = ANY($1::uuid[])', [actors]);
    await db.end();
    await Promise.all(providerUsers.map(id => provider.admin().deleteUser(id)));
  }
}, 45_000);

it('rejects the wrong JWT signer, issuer, audience, expiration and authentication claims', async () => {
  const secret = randomBytes(48).toString('base64url');
  const { claims } = createProvider({
    SUPABASE_JWT_SECRET: secret, SUPABASE_SERVICE_KEY: '',
    DATABASE_URL_AUTH: '', DATABASE_URL_ADMIN: '', SESSION_SIGNING_SECRET: '', SESSION_ENCRYPTION_KEY: '',
  });
  const key = new TextEncoder().encode(secret);
  const subject = randomUUID();
  const providerId = randomUUID();
  const issue = async ({
    signer = key, issuer = 'http://127.0.0.1:54321', audience = 'authenticated', expires = '2m', aal = 'aal2',
  } = {}) => new SignJWT({ session_id: providerId, aal, role: 'authenticated' })
    .setProtectedHeader({ alg: 'HS256' }).setIssuer(issuer).setAudience(audience).setSubject(subject)
    .setIssuedAt().setExpirationTime(expires).sign(signer);

  expect(await claims(await issue())).toMatchObject({ sub: subject, aal: 'aal2' });
  await expect(claims(await issue({ signer: randomBytes(48) }))).rejects.toThrow();
  await expect(claims(await issue({ issuer: 'http://other.test' }))).rejects.toThrow();
  await expect(claims(await issue({ audience: 'anon' }))).rejects.toThrow();
  await expect(claims(await issue({ expires: '-2m' }))).rejects.toThrow();
  await expect(claims(await issue({ aal: 'unexpected' }))).rejects.toThrow();
});
