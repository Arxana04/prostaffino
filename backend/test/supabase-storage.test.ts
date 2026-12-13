import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { SignJWT } from 'jose';
import { createSupabaseDownload, createSupabaseIntake, createSupabaseWorker, readSupabaseStorageConfig } from '../src/intake/supabase-storage.js';
import { approved, quarantine } from '../src/intake/storage.js';

it('exchanges only scoped credentials, uploads without overwrites, verifies downloads, and confirms deletion', async () => {
  const origin = 'https://abcdefghijklmnopqrst.supabase.co';
  const apiKey = 'sb_publishable_synthetic-test-value';
  const login = { origin, apiKey, email: 'storage-test@example.test', password: 'a-synthetic-test-password' };
  const token = await new SignJWT({ role: 'authenticated' }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .sign(new TextEncoder().encode('synthetic-storage-token-signing-key'));
  const bytes = Buffer.from('synthetic storage contract fixture');
  const digest = createHash('sha256').update(bytes).digest('hex');
  const key = randomUUID() + '.pdf';
  let exchanges = 0;
  let writes = 0;
  let removed = false;
  const fetcher: typeof fetch = async (url, options) => {
    expect(options?.redirect).toBe('error');
    const route = String(url).replace(origin, '');
    const headers = new Headers(options?.headers);
    expect(headers.get('apikey')).toBe(apiKey);
    const body = options?.body;
    if (route === '/auth/v1/token?grant_type=password') {
      exchanges++;
      expect(JSON.parse(String(body))).toEqual({ email: login.email, password: login.password });
      return Response.json({ access_token: token, expires_in: 3600 });
    }
    expect(headers.get('authorization')).toBe('Bearer ' + token);
    if (route === `/storage/v1/object/${quarantine}/${key}` && options?.method === 'POST') {
      expect(headers.get('x-upsert')).toBe('false');
      expect(headers.get('content-type')).toBe('application/pdf');
      const chunks = [];
      for await (const chunk of body as unknown as AsyncIterable<Buffer>) chunks.push(chunk);
      expect(Buffer.concat(chunks)).toEqual(bytes);
      if (writes++ > 0) return Response.json({ error: 'Duplicate' }, { status: 409 });
      return Response.json({ Key: `${quarantine}/${key}` });
    }
    if (route === `/storage/v1/object/authenticated/${approved}/${key}`) {
      return new Response(new Uint8Array(bytes), { headers: { 'Content-Length': String(bytes.length) } });
    }
    if (route === `/storage/v1/object/${quarantine}` && options?.method === 'DELETE') {
      expect(JSON.parse(String(body))).toEqual({ prefixes: [key] });
      removed = true;
      return Response.json([]);
    }
    if (route === `/storage/v1/object/list/${quarantine}`) {
      return Response.json(removed ? [] : [{ name: key, updated_at: new Date().toISOString() }]);
    }
    throw new Error('Unexpected Storage API request.');
  };

  const temp = await mkdtemp(join(tmpdir(), 'prostaffino-storage-'));
  try {
    const file = join(temp, 'synthetic.pdf');
    await writeFile(file, bytes);
    const intake = createSupabaseIntake(login, fetcher);
    expect(await intake.put(key, file, bytes.length)).toBe('stored');
    expect(await intake.put(key, file, bytes.length)).toBe('exists');
    await expect(intake.put('../invalid.pdf', file, bytes.length)).rejects.toThrow(/key/);
    expect(exchanges).toBe(1);

    const download = createSupabaseDownload(login, fetcher);
    await expect(download.open(key, bytes.length, '0'.repeat(64))).rejects.toThrow(/digest/);
    const handle = await download.open(key, bytes.length, digest);
    try {
      const chunks = [];
      for await (const chunk of handle.createReadStream({ start: 0, end: bytes.length - 1 })) chunks.push(chunk);
      expect(Buffer.concat(chunks)).toEqual(bytes);
    } finally { await handle.close(); }

    const worker = createSupabaseWorker(login, fetcher);
    const listed = [];
    for await (const item of worker.list(quarantine)) listed.push(item);
    expect(listed).toEqual([{ key, modifiedAt: expect.any(Date) }]);
    await worker.remove(quarantine, key);
    expect((await worker.list(quarantine).next()).done).toBe(true);
    expect(exchanges).toBe(3);
  } finally {
    await rm(temp, { force: true, recursive: true });
  }
});

it('requires a pinned HTTPS project origin and a public Storage API key', () => {
  const source = {
    SUPABASE_STORAGE_ORIGIN: 'https://abcdefghijklmnopqrst.supabase.co',
    SUPABASE_STORAGE_PUBLISHABLE_KEY: 'sb_publishable_synthetic-test-key',
    SUPABASE_STORAGE_WORKER_EMAIL: 'test@example.test', SUPABASE_STORAGE_WORKER_PASSWORD: 'test-synthetic-password-only',
  };
  expect(readSupabaseStorageConfig(source, 'worker').email).toBe('test@example.test');
  expect(() => readSupabaseStorageConfig(source, 'intake')).toThrow();
  expect(() => readSupabaseStorageConfig({ ...source, SUPABASE_STORAGE_ORIGIN: 'https://example.test' }, 'worker')).toThrow();
  expect(() => readSupabaseStorageConfig({ ...source, SUPABASE_STORAGE_PUBLISHABLE_KEY: 'sb_secret_synthetic-key' }, 'worker')).toThrow();
});
