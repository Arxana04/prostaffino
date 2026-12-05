import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { chmod, copyFile, link, lstat, mkdir, open, opendir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const quarantine = 'resume-quarantine';
export const approved = 'resume-approved';
export type Bucket = typeof quarantine | typeof approved;
export const objectPattern = /^[a-f0-9-]{36}\.pdf$/;
const temporaryPattern = /^\.write-[a-f0-9-]{36}$/;
const defaultRoot = fileURLToPath(new URL('../../.local/resumes/', import.meta.url));

async function privateDirectory(path: string) {
  await mkdir(path, { recursive: true, mode: 0o700 });
  const details = await lstat(path);
  if (!details.isDirectory()) throw new Error('Invalid résumé storage directory');
  if ((details.mode & 0o777) !== 0o700) await chmod(path, 0o700);
}

function localStorage(root: string) {
  async function directory(bucket: Bucket) {
    if (bucket !== quarantine && bucket !== approved) throw new Error('Invalid résumé storage bucket');
    await privateDirectory(root);
    const path = join(root, bucket);
    await privateDirectory(path);
    return path;
  }

  function filename(folder: string, key: string) {
    if (!objectPattern.test(key)) throw new Error('Invalid résumé storage key');
    return join(folder, key);
  }

  async function put(bucket: Bucket, key: string, source: string, size: number) {
    const folder = await directory(bucket);
    const target = filename(folder, key);
    const temporary = join(folder, '.write-' + randomUUID());
    try {
      await copyFile(source, temporary, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
      await chmod(temporary, 0o600);
      const file = await open(temporary, constants.O_RDONLY | constants.O_NOFOLLOW);
      try {
        if ((await file.stat()).size !== size) throw new Error('Résumé storage size mismatch');
        await file.sync();
      } finally {
        await file.close();
      }
      try {
        await link(temporary, target);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') return 'exists' as const;
        throw error;
      }
      const parent = await open(folder, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
      try {
        await parent.sync();
      } finally {
        await parent.close();
      }
      return 'stored' as const;
    } finally {
      await rm(temporary, { force: true });
    }
  }

  async function get(bucket: Bucket, key: string) {
    const path = filename(await directory(bucket), key);
    const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      if (!(await file.stat()).isFile()) throw new Error('Invalid résumé storage object');
      return file.createReadStream();
    } catch (error) {
      await file.close();
      throw error;
    }
  }

  async function remove(bucket: Bucket, key: string) {
    await rm(filename(await directory(bucket), key), { force: true });
  }

  async function* entries(bucket: Bucket, pattern: RegExp) {
    const folder = await directory(bucket);
    for await (const entry of await opendir(folder)) {
      if (!entry.isFile() || !pattern.test(entry.name)) continue;
      const path = join(folder, entry.name);
      const details = await lstat(path).catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return undefined;
        throw error;
      });
      if (details?.isFile()) yield { name: entry.name, path, modifiedAt: details.mtime };
    }
  }

  async function* list(bucket: Bucket) {
    for await (const { name, modifiedAt } of entries(bucket, objectPattern)) yield { key: name, modifiedAt };
  }

  async function cleanStaging(cutoff: Date) {
    for (const bucket of [quarantine, approved] as const) {
      for await (const entry of entries(bucket, temporaryPattern)) {
        if (entry.modifiedAt < cutoff) await rm(entry.path, { force: true });
      }
    }
  }

  return { put, get, remove, list, cleanStaging };
}

export function createIntakeStorage(root = defaultRoot) {
  const { put } = localStorage(root);
  return (key: string, path: string, size: number) => put(quarantine, key, path, size);
}

export function createResumeStorage(root = defaultRoot) {
  return localStorage(root);
}

export type ResumeStorage = ReturnType<typeof createResumeStorage>;
