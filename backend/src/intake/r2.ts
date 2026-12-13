import { createReadStream } from 'node:fs';
import {
  DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client, S3ServiceException,
} from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import { z } from 'zod';
import { maxResumeBytes } from './config.js';
import { approved, objectPattern, quarantine, verifiedRemoteDownload } from './storage.js';
import type { Bucket, IntakeWriter, ResumeStorage } from './storage.js';
import { resumeFormatForKey, resumeMediaTypes } from './resume-formats.js';

const distinctBuckets = z.object({
  R2_QUARANTINE_BUCKET: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,61})[a-z0-9]$/),
  R2_APPROVED_BUCKET: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,61})[a-z0-9]$/),
}).refine(config => config.R2_QUARANTINE_BUCKET !== config.R2_APPROVED_BUCKET);

const credentialsSchema = z.object({
  accessKeyId: z.string().min(12).max(128),
  secretAccessKey: z.string().min(20).max(256),
});

export type R2Role = 'intake' | 'download' | 'worker';

export function readR2Config(source: NodeJS.ProcessEnv, role: R2Role) {
  if ((source.RESUME_STORAGE ?? 'filesystem') === 'filesystem') return undefined;
  if (source.RESUME_STORAGE !== 'r2') throw new Error('Unknown résumé storage configuration.');
  const buckets = distinctBuckets.safeParse(source);
  const prefix = 'R2_' + role.toUpperCase();
  const credentials = credentialsSchema.safeParse({
    accessKeyId: source[prefix + '_ACCESS_KEY_ID'],
    secretAccessKey: source[prefix + '_SECRET_ACCESS_KEY'],
  });
  const local = source.R2_LOCAL_ENDPOINT;
  const accountId = source.R2_ACCOUNT_ID;
  const validLocal = local && /^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}$/.test(local) && URL.canParse(local);
  const validAccount = accountId && /^[a-f0-9]{32}$/.test(accountId);
  if (!buckets.success || !credentials.success ||
    !((validLocal && !accountId) || (validAccount && !local))) {
    throw new Error('Invalid R2 storage configuration for the ' + role + ' process.');
  }
  return {
    endpoint: local ?? 'https://' + accountId + '.r2.cloudflarestorage.com',
    credentials: credentials.data,
    buckets: { [quarantine]: buckets.data.R2_QUARANTINE_BUCKET, [approved]: buckets.data.R2_APPROVED_BUCKET },
  };
}

type R2Config = NonNullable<ReturnType<typeof readR2Config>>;

function connect(config: R2Config) {
  const client = new S3Client({
    endpoint: config.endpoint, credentials: config.credentials, region: 'auto', forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
    maxAttempts: 2,
  });
  const timeout = () => ({ abortSignal: AbortSignal.timeout(10000) });
  function address(bucket: Bucket, key: string) {
    if (!objectPattern.test(key)) throw new Error('Invalid résumé object key.');
    return { Bucket: config.buckets[bucket], Key: key };
  }

  async function put(bucket: Bucket, key: string, path: string, bytes: number) {
    if (!Number.isInteger(bytes) || bytes < 1 || bytes > maxResumeBytes) throw new Error('Invalid résumé size.');
    const target = address(bucket, key);
    const stream = createReadStream(path);
    try {
      await client.send(new PutObjectCommand({
        ...target, Body: stream, ContentType: resumeMediaTypes[resumeFormatForKey(key)], ContentLength: bytes,
        CacheControl: 'private, no-store', IfNoneMatch: '*',
      }), timeout());
      return 'stored' as const;
    } catch (error) {
      if (error instanceof S3ServiceException && error.$metadata.httpStatusCode === 412) return 'exists' as const;
      throw error;
    } finally {
      stream.destroy();
    }
  }

  async function get(bucket: Bucket, key: string) {
    const result = await client.send(new GetObjectCommand(address(bucket, key)), timeout());
    if (!(result.Body instanceof Readable)) throw new Error('The résumé object did not include a readable body.');
    const length = result.ContentLength;
    if (length === undefined || length < 1 || length > maxResumeBytes) {
      result.Body.destroy();
      throw new Error('Invalid résumé object size.');
    }
    return result.Body;
  }

  async function remove(bucket: Bucket, key: string) {
    await client.send(new DeleteObjectCommand(address(bucket, key)), timeout());
  }

  async function* list(bucket: Bucket) {
    let cursor: string | undefined;
    do {
      const page = await client.send(new ListObjectsV2Command({
        Bucket: config.buckets[bucket], ...(cursor ? { ContinuationToken: cursor } : {}),
      }), timeout());
      for (const { Key, LastModified } of page.Contents ?? []) {
        if (Key && LastModified && objectPattern.test(Key)) yield { key: Key, modifiedAt: LastModified };
      }
      if (!page.IsTruncated) return;
      if (!page.NextContinuationToken || page.NextContinuationToken === cursor) {
        throw new Error('Incomplete résumé object listing.');
      }
      cursor = page.NextContinuationToken;
    } while (cursor);
  }

  return { put, get, remove, list, destroy: () => client.destroy() };
}

export function createR2Intake(config: R2Config) {
  const client = connect(config);
  const put: IntakeWriter = (key, path, size) => client.put(quarantine, key, path, size);
  return { put, destroy: client.destroy };
}

export function createR2Worker(config: R2Config): ResumeStorage & { destroy: () => void } {
  return {
    ...connect(config),
    // R2 commits a conditional single-part put directly to its destination key.
    async cleanStaging() {},
  };
}

export function createR2Download(config: R2Config) {
  const client = connect(config);
  return { open: verifiedRemoteDownload(key => client.get(approved, key)), destroy: client.destroy };
}
