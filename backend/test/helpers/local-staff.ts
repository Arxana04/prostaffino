import { URI, TOTP } from 'otpauth';
import { expect } from 'vitest';
import { staffCookie } from '../../src/auth/config.js';

export const base = 'http://localhost:3000';
export function browser(initialCookie = '', {
  origin = base, cookieName = staffCookie, transport = fetch as (url: string, init?: RequestInit) => Promise<Response>,
} = {}) {
  let cookie = initialCookie;
  let csrfToken: string | undefined;
  async function call(path: string, options: {
    method?: string; body?: unknown; token?: string; origin?: string; savedCookie?: string;
  } = {}) {
    const headers = new Headers();
    if (options.savedCookie ?? cookie) headers.set('cookie', options.savedCookie ?? cookie);
    if (options.method) {
      headers.set('Content-Type', 'application/json');
      headers.set('Origin', options.origin ?? origin);
      if (options.token) headers.set('X-CSRF-Token', options.token);
    }
    const response = await transport(origin + '/api/v1' + path, {
      headers, ...(options.method ? { method: options.method, body: JSON.stringify(options.body ?? {}) } : {}),
    });
    if (!options.savedCookie) {
      const set = response.headers.getSetCookie().find(value => value.startsWith(cookieName + '='));
      const next = set?.split(';')[0];
      if (next && next !== cookie) {
        cookie = next;
        csrfToken = undefined;
      }
    }
    return response;
  }
  async function csrf() {
    if (csrfToken) return csrfToken;
    const response = await call('/auth/csrf');
    expect(response.status).toBe(200);
    csrfToken = (await response.json()).token as string;
    return csrfToken;
  }
  async function post(path: string, body?: unknown, method = 'POST') {
    return call(path, { method, body, token: await csrf() });
  }
  return { call, csrf, post, sessionCookie: () => cookie };
}

export async function enroll(client: ReturnType<typeof browser>, email: string, secret: string, proveDenials = false) {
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
