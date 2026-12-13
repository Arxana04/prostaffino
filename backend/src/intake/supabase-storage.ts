import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import type { ReadableStream } from 'node:stream/web';
import { z } from 'zod';
import { maxResumeBytes } from './config.js';
import { approved, objectPattern, quarantine, verifiedRemoteDownload } from './storage.js';
import type { Bucket, IntakeWriter, ResumeStorage } from './storage.js';
import { resumeFormatForKey, resumeMediaTypes } from './resume-formats.js';

type StorageRole = 'intake' | 'download' | 'worker';
const identity = z.object({ email: z.email(), password: z.string().min(24).max(256) });
const session = z.object({ access_token: z.jwt(), expires_in: z.number().int().min(60).max(86400) });
const entry = z.object({ name: z.string(), updated_at: z.iso.datetime({ offset: true }).nullable() });

export function readSupabaseStorageConfig(source: NodeJS.ProcessEnv, role: StorageRole) {
  const origin = source.SUPABASE_STORAGE_ORIGIN;
  const apiKey = source.SUPABASE_STORAGE_PUBLISHABLE_KEY;
  const prefix = 'SUPABASE_STORAGE_' + role.toUpperCase();
  const login = identity.safeParse({ email: source[prefix + '_EMAIL'], password: source[prefix + '_PASSWORD'] });
  if (!origin || !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(origin) ||
      !apiKey || !/^sb_publishable_[a-zA-Z0-9_-]{16,}$/.test(apiKey) || !login.success) {
    throw new Error('Invalid scoped Supabase Storage configuration for the ' + role + ' process.');
  }
  return { origin, apiKey, ...login.data };
}

type StorageConfig = ReturnType<typeof readSupabaseStorageConfig>;

function connect(config: StorageConfig, fetcher: typeof fetch) {
  let access: { token: string; expires: number } | undefined;
  let pending: Promise<string> | undefined;
  function accessToken() {
    if (access && access.expires - Date.now() > 30_000) return Promise.resolve(access.token);
    pending ??= (async () => {
      const response = await fetcher(config.origin + '/auth/v1/token?grant_type=password', {
        method: 'POST', headers: { apikey: config.apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: config.email, password: config.password }),
        signal: AbortSignal.timeout(8_000), redirect: 'error',
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error('Storage identity could not authenticate.');
      }
      const result = session.parse(await response.json());
      access = { token: result.access_token, expires: Date.now() + result.expires_in * 1000 };
      return access.token;
    })().finally(() => { pending = undefined; });
    return pending;
  }

  async function request(path: string, init: RequestInit = {}) {
    const token = await accessToken();
    const headers = new Headers(init.headers);
    headers.set('apikey', config.apiKey);
    headers.set('Authorization', 'Bearer ' + token);
    const response = await fetcher(config.origin + '/storage/v1/object/' + path, {
      ...init, headers, signal: AbortSignal.timeout(12_000), redirect: 'error',
    });
    if (response.status === 401 && access?.token === token) access = undefined;
    return response;
  }

  function address(bucket: Bucket, key: string) {
    if (!objectPattern.test(key)) throw new Error('Invalid résumé object key.');
    return `${bucket}/${key}`;
  }

  async function put(bucket: Bucket, key: string, path: string, size: number) {
    if (!Number.isInteger(size) || size < 1 || size > maxResumeBytes) throw new Error('Invalid résumé size.');
    const target = address(bucket, key);
    const stream = createReadStream(path);
    try {
      const init = {
        method: 'POST', body: stream, duplex: 'half', headers: { 'Content-Type': resumeMediaTypes[resumeFormatForKey(key)],
          'Content-Length': String(size), 'Cache-Control': 'private, no-store', 'x-upsert': 'false' },
      } as unknown as RequestInit;
      const response = await request(target, init);
      if (response.ok) {
        await response.body?.cancel();
        return 'stored' as const;
      }
      if (response.status === 400 || response.status === 409) {
        const result: unknown = await response.json().catch(() => undefined);
        if (z.object({ error: z.enum(['Duplicate', 'ResourceAlreadyExists', 'KeyAlreadyExists']) }).safeParse(result).success ||
          z.object({ code: z.enum(['ResourceAlreadyExists', 'KeyAlreadyExists']) }).safeParse(result).success) return 'exists' as const;
      } else {
        await response.body?.cancel();
      }
      throw new Error('Storage did not accept the résumé.');
    } finally {
      stream.destroy();
    }
  }

  async function get(bucket: Bucket, key: string) {
    const response = await request('authenticated/' + address(bucket, key));
    const size = Number(response.headers.get('Content-Length'));
    if (!response.ok || !response.body || !Number.isInteger(size) || size < 1 || size > maxResumeBytes) {
      await response.body?.cancel();
      throw new Error('Storage did not return an eligible résumé.');
    }
    return Readable.fromWeb(response.body as unknown as ReadableStream<Uint8Array>);
  }

  async function remove(bucket: Bucket, key: string) {
    address(bucket, key);
    const response = await request(bucket, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [key] }),
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error('Storage cleanup failed.');
    // Confirm absence through the worker's listing permission, which also distinguishes filtered writes from failed access.
    const remaining = await listPage(bucket, 0, key);
    if (remaining.some(item => item.name === key)) throw new Error('Storage cleanup could not confirm removal.');
  }

  const limit = 100;
  async function listPage(bucket: Bucket, offset: number, search?: string) {
    const response = await request('list/' + bucket, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: '', limit, offset, sortBy: { column: 'name', order: 'asc' }, ...(search ? { search } : {}) }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('Storage inventory is unavailable.');
    }
    return z.array(entry).max(limit).parse(await response.json());
  }

  async function* list(bucket: Bucket) {
    for (let offset = 0; offset < 10_000; offset += limit) {
      const page = await listPage(bucket, offset);
      for (const item of page) {
        if (objectPattern.test(item.name) && item.updated_at) yield { key: item.name, modifiedAt: new Date(item.updated_at) };
      }
      if (page.length < limit) return;
    }
    throw new Error('Storage inventory exceeded the configured sweep limit.');
  }

  return { put, get, remove, list, async cleanStaging() {} } satisfies ResumeStorage;
}

export function createSupabaseIntake(config: StorageConfig, fetcher = fetch) {
  const storage = connect(config, fetcher);
  const put: IntakeWriter = (key, path, size) => storage.put(quarantine, key, path, size);
  return { put };
}

export function createSupabaseDownload(config: StorageConfig, fetcher = fetch) {
  const storage = connect(config, fetcher);
  return { open: verifiedRemoteDownload(key => storage.get(approved, key)) };
}

export function createSupabaseWorker(config: StorageConfig, fetcher = fetch) {
  return connect(config, fetcher);
}
