import { Writable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';

describe('local configuration', () => {
  const url = 'postgresql://prostaffino_health:test-secret@127.0.0.1:55432/prostaffino';

  it('defaults to a loopback API with a dedicated database login', () => {
    expect(readConfig({ DATABASE_URL_HEALTH: url })).toMatchObject({
      APP_ENV: 'local', API_BIND_HOST: '127.0.0.1', API_PORT: 4001,
    });
  });

  it.each([
    { APP_ENV: 'production' },
    { API_BIND_HOST: '0.0.0.0' },
    { DATABASE_URL_HEALTH: url.replace('127.0.0.1', 'example.test') },
    { DATABASE_URL_HEALTH: url.replace('prostaffino_health', 'prostaffino_migrator') },
    { DATABASE_URL_HEALTH: url + '?options=something' },
    { DATABASE_URL_HEALTH: 'malformed-secret-content' },
  ])('rejects configuration that violates the local profile', (invalid) => {
    expect(() => readConfig({ DATABASE_URL_HEALTH: url, ...invalid })).toThrow(/^Invalid local configuration fields: /);
    try {
      readConfig({ DATABASE_URL_HEALTH: url, ...invalid });
    } catch (error) {
      expect(String(error)).not.toContain('test-secret');
      expect(String(error)).not.toContain('malformed-secret-content');
    }
  });
});

describe('Phase 1 health endpoints', () => {
  it('reports liveness independently of PostgreSQL', async () => {
    const checkReadiness = vi.fn(async () => false);
    const app = createApp({ checkReadiness, logLevel: 'silent' });
    try {
      const response = await app.inject({ url: '/api/v1/health/live' });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ status: 'ok' });
      expect(response.headers['cache-control']).toBe('private, no-store');
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(checkReadiness).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('returns safe readiness results before and after a dependency failure', async () => {
    const checkReadiness = vi.fn(async () => true).mockResolvedValueOnce(false);
    const app = createApp({ checkReadiness, logLevel: 'silent' });
    try {
      const unavailable = await app.inject({ url: '/api/v1/health/ready' });
      expect(unavailable.statusCode).toBe(503);
      expect(unavailable.json()).toEqual({
        error: {
          code: 'UNAVAILABLE',
          message: 'The service is temporarily unavailable.',
          requestId: unavailable.headers['x-request-id'],
        },
      });
      const ready = await app.inject({ url: '/api/v1/health/ready' });
      expect(ready.statusCode).toBe(200);
      expect(ready.json()).toEqual({ status: 'ok' });
    } finally {
      await app.close();
    }
  });

  it('closes the pool through Fastify shutdown', async () => {
    const closeDatabase = vi.fn(async () => undefined);
    const app = createApp({ checkReadiness: async () => true, closeDatabase, logLevel: 'silent' });
    await app.ready();
    await app.close();
    expect(closeDatabase).toHaveBeenCalledOnce();
  });

  it('keeps request secrets, query strings, caller IDs, and dependency errors out of logs', async () => {
    let output = '';
    const logStream = new Writable({
      write(chunk: Buffer, _encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });
    const app = createApp({
      checkReadiness: async () => { throw new Error('synthetic-database-secret'); },
      logStream,
    });
    try {
      const response = await app.inject({
        url: '/api/v1/health/ready?contact=synthetic-query-secret',
        headers: { authorization: 'Bearer synthetic-header-secret', 'request-id': 'synthetic-id' },
      });
      expect(response.statusCode).toBe(503);
      expect(response.body).not.toContain('synthetic');
      expect(output).toContain('/api/v1/health/ready');
      expect(output).not.toContain('synthetic');
    } finally {
      await app.close();
    }
  });

  it('serves generic API errors for unavailable routes and rate-limited requests', async () => {
    const app = createApp({ checkReadiness: async () => true, logLevel: 'silent' });
    try {
      const missing = await app.inject({ method: 'POST', url: '/api/v1/admin/candidates' });
      expect(missing.statusCode).toBe(404);
      expect(missing.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
      for (let attempt = 0; attempt < 120; attempt += 1) {
        expect((await app.inject({ url: '/api/v1/health/live' })).statusCode).toBe(200);
      }
      const throttled = await app.inject({ url: '/api/v1/health/live' });
      expect(throttled.statusCode).toBe(429);
      expect(throttled.json()).toMatchObject({ error: { code: 'RATE_LIMITED' } });
      expect(throttled.headers['retry-after']).toBeDefined();
    } finally {
      await app.close();
    }
  });
});
