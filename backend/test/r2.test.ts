import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createR2Intake, readR2Config } from '../src/intake/r2.js';
import { closeLoopback, listenLoopback } from './helpers/loopback-https.js';

it('uses the R2 conditional PUT contract to preserve an existing private object', async () => {
  const bytes = Buffer.from('Synthetic immutable-write fixture');
  const requests: Array<{ condition: string | undefined; url: string | undefined; body: Buffer }> = [];
  const receiver = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    requests.push({ condition: request.headers['if-none-match'], url: request.url, body: Buffer.concat(chunks) });
    if (requests.length === 1) response.writeHead(200).end();
    else response.writeHead(412, { 'Content-Type': 'application/xml' })
      .end('<Error><Code>PreconditionFailed</Code><Message>Object already exists</Message></Error>');
  });
  const port = await listenLoopback(receiver);
  const root = await mkdtemp(join(tmpdir(), 'ps-r2-contract-'));
  const config = readR2Config({
    RESUME_STORAGE: 'r2', R2_LOCAL_ENDPOINT: 'http://127.0.0.1:' + port,
    R2_QUARANTINE_BUCKET: 'resume-quarantine', R2_APPROVED_BUCKET: 'resume-approved',
    R2_INTAKE_ACCESS_KEY_ID: 'synthetic-test-key', R2_INTAKE_SECRET_ACCESS_KEY: 'synthetic-test-secret-for-r2',
  }, 'intake');
  const writer = createR2Intake(config!);
  try {
    const file = join(root, 'fixture.pdf');
    const key = randomUUID() + '.pdf';
    await writeFile(file, bytes, { mode: 0o600 });
    expect(await writer.put(key, file, bytes.length)).toBe('stored');
    expect(await writer.put(key, file, bytes.length)).toBe('exists');
    expect(requests).toEqual(Array.from({ length: 2 }, () => ({
      condition: '*', url: '/resume-quarantine/' + key + '?x-id=PutObject', body: bytes,
    })));
  } finally {
    writer.destroy();
    await closeLoopback(receiver);
    await rm(root, { recursive: true, force: true });
  }
});

it('fails startup for incomplete R2 configuration instead of falling back to local disks', () => {
  expect(readR2Config({}, 'worker')).toBeUndefined();
  expect(() => readR2Config({ RESUME_STORAGE: 'r2' }, 'worker')).toThrow(/Invalid R2 storage/);
  expect(() => readR2Config({ RESUME_STORAGE: 'unrecognized' }, 'worker')).toThrow(/Unknown résumé storage/);
});
