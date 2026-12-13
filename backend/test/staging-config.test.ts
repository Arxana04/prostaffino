import { expect, it } from 'vitest';
import { readConfig } from '../src/config.js';
import { createApp } from '../src/app.js';
import { stagingWeb } from '../src/web-profile.js';

it('requires direct or session-pooled PostgreSQL with TLS and the expected database role', () => {
  const ref = 'abcdefghijklmnopqrst';
  const uri = `postgresql://prostaffino_health:test-only@db.${ref}.supabase.co:5432/prostaffino?sslmode=verify-full&sslrootcert=%2Ftest%2Fca.crt`;
  const source = { APP_ENV: 'staging', SUPABASE_PROJECT_REF: ref };
  expect(readConfig({ ...source, DATABASE_URL_HEALTH: uri }).APP_ENV).toBe('staging');
  const sessionPool = uri.replace('health:', `health.${ref}:`).replace(`db.${ref}.supabase.co`, 'aws-0-ap-south-1.pooler.supabase.com');
  expect(readConfig({ ...source, DATABASE_URL_HEALTH: sessionPool }).DATABASE_URL_HEALTH).toBe(sessionPool);
  for (const invalid of [uri.replace('verify-full', 'require'), uri.replace('health', 'migrator'),
    uri.replace('5432', '6543'), uri.replace('db.', 'other.'), uri + '&sslmode=disable']) {
    expect(() => readConfig({ ...source, DATABASE_URL_HEALTH: invalid })).toThrow(/DATABASE_URL_HEALTH/);
  }
  expect(() => readConfig({ ...source, APP_ENV: 'production', DATABASE_URL_HEALTH: uri })).toThrow(/APP_ENV/);
});

it('accepts HTTPS forwarding only from the loopback proxy in staging', async () => {
  expect(() => stagingWeb('https://user:pass@example.test')).toThrow();
  expect(() => stagingWeb('http://staging.example.test')).toThrow();
  const app = createApp({ checkReadiness: async () => true, logLevel: 'silent', web: stagingWeb('https://staging.example.test') });
  try {
    const url = '/api/v1/health/ready';
    expect((await app.inject({ url, remoteAddress: '127.0.0.1' })).statusCode).toBe(403);
    const headers = { 'x-forwarded-proto': 'https', host: 'staging.example.test' };
    expect((await app.inject({ url, remoteAddress: '192.0.2.5', headers })).statusCode).toBe(403);
    expect((await app.inject({ url, remoteAddress: '127.0.0.1', headers })).statusCode).toBe(200);
  } finally { await app.close(); }
});
