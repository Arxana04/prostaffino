import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { pdf } from '../test/helpers/local-submission.ts';

const image = process.env.PROSTAFFINO_PDF_TEST_IMAGE ?? 'prostaffino-resume-validator:skill-rehearsal';
const name = 'prostaffino-extraction-test-' + randomUUID().slice(0, 10);
const transport = `
  import { setTimeout } from 'node:timers/promises';
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const pdf = Buffer.concat(chunks);
  const base = 'http://127.0.0.1:8080';
  for (let attempt = 0; attempt < 40; attempt++) {
    if (await fetch(base + '/health').then(res => res.ok, () => false)) break;
    await setTimeout(100);
  }
  const response = await fetch(base + '/extract-skills', {
    method: 'POST', body: pdf, headers: { 'Content-Type': 'application/pdf' }, signal: AbortSignal.timeout(6500),
  });
  if (response.status === 422) { process.stdout.write(JSON.stringify({ status: 422 })); process.exit(0); }
  if (!response.ok) throw new Error('PDF extraction failed with HTTP ' + response.status);
  process.stdout.write(JSON.stringify(await response.json()));`;

try {
  execFileSync('docker', ['run', '--detach', '--name', name, '--network', 'none', '--read-only',
    '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--memory', '256m', '--pids-limit', '32',
    '--tmpfs', '/tmp:rw,noexec,nosuid,nodev,size=28m', image], { timeout: 20_000 });
  function extract(bytes) {
    return JSON.parse(execFileSync('docker', ['exec', '-i', name, 'node', '--input-type=module', '-e', transport],
      { input: bytes, encoding: 'utf8', timeout: 15_000 }));
  }
  assert.deepEqual(extract(pdf(false, ['Synthetic Applicant', 'Skills: Python, PostgreSQL, C++', 'Experience', 'Salesforce'])),
    { state: 'indexed', parserVersion: 'explicit-skills-v1', skills: ['C++', 'PostgreSQL', 'Python'] });
  assert.deepEqual(extract(pdf()), { state: 'needs_review', parserVersion: 'explicit-skills-v1', skills: [] });
  assert.deepEqual(extract(pdf(true, ['Skills: Python'])), { status: 422 });
  console.log('Isolated PDF extraction passed for explicit skills, a text-free document and rejection of active content.');
} finally {
  try { execFileSync('docker', ['rm', '-f', name], { timeout: 15_000, stdio: 'pipe' }); } catch { /* Container may not have started. */ }
}
