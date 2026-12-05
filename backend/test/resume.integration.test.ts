import { createHash, randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import pg from 'pg';
import { expect, it } from 'vitest';
import { signatureVersion } from '../src/intake/clamav.js';
import { readWorkerConfig } from '../src/intake/config.js';
import { createResumeStorage, approved, quarantine } from '../src/intake/storage.js';
import { createResumeWorker } from '../src/intake/worker.js';

const address = 'http://localhost:3000';
const intakeEnabled = process.env.PROSTAFFINO_RESUME_TEST === '1';
function pdf(blocked = false) {
  const stream = 'q\nQ\n';
  const parts = [
    '<< /Type /Catalog /Pages 2 0 R' + (blocked ? ' /OpenAction [3 0 R /Fit]' : '') + ' >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents 4 0 R >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream',
  ];
  let output = '%PDF-1.4\n';
  const offsets = parts.map((object, index) => {
    const start = output.length;
    output += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return start.toString().padStart(10, '0') + ' 00000 n \n';
  });
  const position = output.length;
  output += 'xref\n0 5\n0000000000 65535 f \n' + offsets.join('') +
    'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + position + '\n%%EOF\n';
  return Buffer.from(output, 'ascii');
}

function submit(email: string, bytes: Buffer, key = randomUUID(), changes: Record<string, unknown> = {}, origin = address) {
  const form = new FormData();
  form.append('manifest', JSON.stringify({
    fullName: 'Synthetic Resume Applicant', email, phone: '+911234567890', location: 'Test City',
    experienceYears: 2.5, preferredRole: 'Test Role', recruitmentConsent: true,
    privacyNoticeAcknowledged: true, privacyNoticeVersion: 'local-recruitment-v1',
    resumeSha256: createHash('sha256').update(bytes).digest('hex'),
    turnstileToken: 'local-candidate-application', ...changes,
  }));
  form.append('resume', new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'sample.pdf');
  return fetch(address + '/api/v1/public/candidate-submissions', {
    method: 'POST', body: form, headers: { Origin: origin, 'Idempotency-Key': key },
  });
}

it('requires a current and parseable ClamAV signature database', () => {
  const when = Date.parse('2026-12-05T12:00:00Z');
  expect(signatureVersion('ClamAV 1.5.5/125/Sat Dec  5 10:00:00 2026', when)).toBe('ClamAV 1.5.5/125');
  expect(() => signatureVersion('ClamAV 1.5.5', when)).toThrow();
  expect(() => signatureVersion('ClamAV 1.5.5/125/Thu Nov 19 10:00:00 2026', when)).toThrow();
});

it.skipIf(!intakeEnabled)('keeps résumés private and pending until scan, handles retries, and rejects unsafe uploads', async () => {
  const config = readWorkerConfig(process.env);
  const migration = new pg.Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
  const pool = new pg.Pool({ connectionString: config.DATABASE_URL_WORKER });
  const storage = createResumeStorage();
  const worker = createResumeWorker(pool, storage);
  const unavailable = createResumeWorker(pool, storage, async () => { throw new Error('Synthetic scanner outage'); });
  const rejected = createResumeWorker(pool, storage, async () => ({ verdict: 'rejected', version: 'synthetic-verdict' }));
  const suffix = randomUUID();
  const email = 'phase3-clean-' + suffix + '@example.test';
  const rejectedEmail = 'phase3-rejected-' + suffix + '@example.test';
  const duplicateKey = randomUUID();
  const notice = await fetch(address + '/api/v1/public/privacy-notice');
  expect(notice.status).toBe(200);
  expect((await notice.json()).version).toBe('local-recruitment-v1');

  async function record(contact: string) {
    const { rows } = await migration.query<{
      candidate_id: string; object_id: string; quarantine_key: string; approved_key: string | null; state: string;
    }>(`
      SELECT c.id AS candidate_id, r.id AS object_id, r.quarantine_key, r.approved_key, r.state
      FROM recruitment.candidates c JOIN recruitment.resume_objects r ON r.candidate_id = c.id
      WHERE c.email = $1
    `, [contact]);
    expect(rows.length).toBe(1);
    return rows[0]!;
  }

  try {
    const malformed = 'phase3-invalid-' + suffix + '@example.test';
    expect((await submit(malformed, pdf(), randomUUID(), { recruitmentConsent: false })).status).toBe(422);
    expect((await submit(malformed, pdf(), randomUUID(), { turnstileToken: 'incorrect-test-token' })).status).toBe(422);
    expect((await submit(malformed, pdf(), randomUUID(), {}, 'http://example.test')).status).toBe(403);
    expect((await submit(malformed, Buffer.from('Not a PDF, despite the declared type'))).status).toBe(422);
    expect((await submit(malformed, pdf(true))).status).toBe(422);
    expect((await submit(malformed, Buffer.alloc(5_000_001, 32))).status).toBe(413);
    expect((await migration.query('SELECT count(*)::int AS total FROM recruitment.candidates WHERE email = $1', [malformed])).rows[0]).toEqual({ total: 0 });

    const parallel = await Promise.all([submit(email, pdf(), duplicateKey), submit(email, pdf(), duplicateKey)]);
    expect(parallel.map(response => response.status)).toContain(202);
    expect(parallel.every(response => response.status === 202 || response.status === 409)).toBe(true);
    const replay = await submit(email, pdf(), duplicateKey);
    expect(replay.status).toBe(202);
    expect(await replay.json()).toEqual({ message: 'Your request was received.' });
    expect((await submit(email, pdf(), duplicateKey, { fullName: 'Changed applicant' })).status).toBe(409);
    const pending = await record(email);
    expect(pending).toMatchObject({ state: 'pending', approved_key: null });
    expect((await fetch(address + '/backend/.local/resumes/' + quarantine + '/' + pending.quarantine_key)).ok).toBe(false);
    await expect(storage.get(approved, pending.quarantine_key)).rejects.toThrow();
    const consent = await migration.query('SELECT granted, notice_acknowledged FROM recruitment.consent_records WHERE candidate_id = $1', [pending.candidate_id]);
    expect(consent.rows).toEqual([{ granted: true, notice_acknowledged: true }]);

    expect(await unavailable.runOnce()).toBe('retry');
    expect((await record(email)).state).toBe('pending');
    expect((await migration.query('SELECT state, attempts FROM recruitment.background_jobs WHERE object_id = $1', [pending.object_id])).rows)
      .toEqual([{ state: 'pending', attempts: 1 }]);
    await migration.query('UPDATE recruitment.background_jobs SET run_after = now() WHERE object_id = $1', [pending.object_id]);
    expect(await worker.runOnce()).toBe('processed');
    const completed = await record(email);
    expect(completed).toMatchObject({ state: 'approved', approved_key: pending.quarantine_key });
    const safe = await storage.get(approved, pending.quarantine_key);
    const chunks: Buffer[] = [];
    for await (const chunk of safe) chunks.push(chunk);
    expect(Buffer.concat(chunks)).toEqual(pdf());
    expect((await fetch(address + '/backend/.local/resumes/' + approved + '/' + pending.quarantine_key)).ok).toBe(false);
    expect(await worker.runOnce()).toBe('processed');
    await expect(storage.get(quarantine, pending.quarantine_key)).rejects.toThrow();

    expect((await submit(rejectedEmail, pdf())).status).toBe(202);
    const second = await record(rejectedEmail);
    expect(await rejected.runOnce()).toBe('processed');
    expect(await record(rejectedEmail)).toMatchObject({ state: 'rejected', approved_key: null });
    expect(await worker.runOnce()).toBe('processed');
    await expect(storage.get(approved, second.quarantine_key)).rejects.toThrow();
    await expect(storage.get(quarantine, second.quarantine_key)).rejects.toThrow();

    const orphan = randomUUID() + '.pdf';
    const { spool } = await import('../src/intake/files.js');
    const { Readable } = await import('node:stream');
    const document = await spool(Readable.from([pdf()]));
    try {
      await storage.put(quarantine, orphan, document.path, document.bytes);
      await migration.query(`
        INSERT INTO recruitment.background_jobs (kind, dedupe_key, payload)
        VALUES ('orphan_cleanup', 'quarantine:' || $1::text, jsonb_build_object('quarantineKey', $1::text))
      `, [orphan]);
      expect(await worker.runOnce()).toBe('processed');
      await expect(storage.get(quarantine, orphan)).rejects.toThrow();
    } finally {
      await storage.remove(quarantine, orphan);
      await migration.query("DELETE FROM recruitment.background_jobs WHERE dedupe_key = 'quarantine:' || $1::text", [orphan]);
      await document.cleanup();
    }
  } finally {
    const { rows } = await migration.query<{ cid: string; oid: string; key: string }>(`
      SELECT c.id AS cid, o.id AS oid, o.quarantine_key AS key
      FROM recruitment.candidates c JOIN recruitment.resume_objects o ON o.candidate_id = c.id
      WHERE c.email = ANY($1::text[])
    `, [[email, rejectedEmail]]);
    for (const { cid, oid, key } of rows) {
      await storage.remove(quarantine, key).catch(() => {});
      await storage.remove(approved, key).catch(() => {});
      await migration.query('DELETE FROM recruitment.background_jobs WHERE object_id = $1 OR dedupe_key = $2', [oid, 'quarantine:' + key]);
      await migration.query('DELETE FROM recruitment.submission_requests WHERE candidate_id = $1', [cid]);
      await migration.query('DELETE FROM recruitment.consent_records WHERE candidate_id = $1', [cid]);
      await migration.query('DELETE FROM recruitment.resumes WHERE candidate_id = $1', [cid]);
      await migration.query('DELETE FROM recruitment.resume_objects WHERE candidate_id = $1', [cid]);
      await migration.query('DELETE FROM recruitment.candidates WHERE id = $1', [cid]);
    }
    await Promise.all([pool.end(), migration.end()]);
  }
}, 60_000);

it.skipIf(!intakeEnabled)('rate limits candidate submission requests at the HTTP boundary', async () => {
  const responseCodes: number[] = [];
  for (let index = 0; index < 23; index += 1) {
    const request = await fetch(address + '/api/v1/public/candidate-submissions', {
      method: 'POST', headers: { Origin: address }, body: 'malformed form',
    });
    responseCodes.push(request.status);
    if (request.status === 429) break;
    await setTimeout(10);
  }
  expect(responseCodes).toContain(429);
});
