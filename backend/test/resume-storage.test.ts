import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { approved, createIntakeStorage, createResumeStorage, quarantine } from '../src/intake/storage.js';

it('stores private objects atomically, preserves the first write, and separates quarantine from approval', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'prostaffino-storage-'));
  try {
    const root = join(temporary, 'resumes');
    const source = join(temporary, 'fixture');
    const sample = Buffer.from('synthetic file');
    await writeFile(source, sample, { mode: 0o600 });
    const key = randomUUID() + '.pdf';
    const putInQuarantine = createIntakeStorage(root);
    const worker = createResumeStorage(root);

    const incomplete = randomUUID() + '.pdf';
    await expect(putInQuarantine(incomplete, source, sample.length + 1)).rejects.toThrow();
    await expect(worker.get(quarantine, incomplete)).rejects.toMatchObject({ code: 'ENOENT' });

    const concurrent = await Promise.all([
      putInQuarantine(key, source, sample.length),
      putInQuarantine(key, source, sample.length),
    ]);
    expect(concurrent.sort()).toEqual(['exists', 'stored']);
    const pending = join(root, quarantine, key);
    expect((await stat(root)).mode & 0o777).toBe(0o700);
    expect((await stat(join(root, quarantine))).mode & 0o777).toBe(0o700);
    expect((await stat(pending)).mode & 0o777).toBe(0o600);
    expect(await readFile(pending)).toEqual(sample);
    await expect(worker.get(approved, key)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await worker.put(approved, key, source, sample.length)).toBe('stored');

    const list = [];
    for await (const entry of worker.list(approved)) list.push(entry.key);
    expect(list).toEqual([key]);
    await worker.remove(quarantine, key);
    await expect(worker.get(quarantine, key)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await readFile(join(root, approved, key))).toEqual(sample);

    const invalid = randomUUID() + '.pdf';
    await symlink(source, join(root, approved, invalid));
    await expect(worker.get(approved, invalid)).rejects.toThrow();
    await expect(putInQuarantine('../outside.pdf', source, sample.length)).rejects.toThrow('Invalid résumé storage key');
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
