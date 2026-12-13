import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const endpoint = process.env.DOCKER_HOST ?? execFileSync('docker',
  ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'],
  { encoding: 'utf8', timeout: 10000 }).trim();
if (!endpoint.startsWith('unix:///')) throw new Error('The R2 rehearsal requires a local Docker socket.');
const env = { ...process.env, DOCKER_HOST: endpoint };
delete env.DOCKER_CONTEXT;
delete env.R2_ACCOUNT_ID;
const run = (...args) => execFileSync('docker', ['--host', endpoint, ...args],
  { cwd: root, env, encoding: 'utf8', timeout: 15000, stdio: 'pipe' });
const image = 'dxflrs/garage:v2.6.0@sha256:4b5a318fc9fe2fbec5d3af590eeafe05d83492e6411266fa0b9e215c20264013';
await mkdir(join(root, '.local'), { recursive: true, mode: 0o700 });
const directory = await mkdtemp(join(root, '.local', 'r2-test-'));
const name = 'prostaffino-r2-test-' + randomBytes(5).toString('hex');
const quarantine = 'resume-quarantine';
const approved = 'resume-approved';
let started = false;
try {
  const config = join(directory, 'garage.toml');
  await writeFile(config, `metadata_dir = "/tmp/meta"
data_dir = "/tmp/data"
db_engine = "sqlite"
replication_factor = 1
rpc_bind_addr = "127.0.0.1:3901"
rpc_public_addr = "127.0.0.1:3901"
rpc_secret = "${randomBytes(32).toString('hex')}"

[s3_api]
s3_region = "auto"
api_bind_addr = "0.0.0.0:3900"
`, { mode: 0o600 });
  run('run', '--detach', '--pull', 'never', '--name', name, '--publish', '127.0.0.1::3900',
    '--volume', config + ':/etc/garage.toml:ro', image, '/garage', 'server', '--single-node');
  started = true;
  const port = run('port', name, '3900/tcp').trim().match(/^127\.0\.0\.1:(\d+)$/)?.[1];
  if (!port) throw new Error('The object store did not receive a loopback port.');

  const garage = (...args) => run('exec', name, '/garage', ...args);
  for (let attempt = 0; ; attempt += 1) {
    try {
      garage('status');
      break;
    } catch {
      if (attempt === 15) throw new Error('The disposable Garage instance did not start.');
      await delay(500);
    }
  }
  garage('bucket', 'create', quarantine);
  garage('bucket', 'create', approved);
  const scopes = {
    intake: [[quarantine, '--write']],
    download: [[approved, '--read']],
    worker: [[quarantine, '--read', '--write'], [approved, '--read', '--write']],
  };
  for (const [role, grants] of Object.entries(scopes)) {
    const response = garage('key', 'create', role);
    const access = response.match(/^Key ID:\s*(GK[a-f0-9]+)\s*$/im)?.[1];
    const secret = response.match(/^Secret key:\s*([a-f0-9]+)\s*$/im)?.[1];
    if (!access || !secret) throw new Error('Garage did not return the requested test credentials.');
    for (const [bucket, ...permissions] of grants) garage('bucket', 'allow', ...permissions, bucket, '--key', role);
    env['R2_' + role.toUpperCase() + '_ACCESS_KEY_ID'] = access;
    env['R2_' + role.toUpperCase() + '_SECRET_ACCESS_KEY'] = secret;
  }

  const test = spawnSync(process.execPath, ['scripts/test-deployment.mjs'], {
    cwd: root, env: {
      ...env, PROSTAFFINO_R2_TEST: '1', RESUME_STORAGE: 'r2',
      R2_LOCAL_ENDPOINT: 'http://127.0.0.1:' + port,
      R2_QUARANTINE_BUCKET: quarantine, R2_APPROVED_BUCKET: approved,
    }, stdio: 'inherit', timeout: 270000,
  });
  if (test.error || test.status !== 0) process.exitCode = 1;
} catch (error) {
  const diagnostic = String(error.stderr || error.message).replace(/\b(?:GK)?[a-f0-9]{24,}\b/gi, '[redacted]').trim();
  console.error('The localhost R2 rehearsal could not complete. ' + diagnostic.split('\n').slice(-3).join('\n'));
  process.exitCode = 1;
} finally {
  if (started) run('rm', '--force', name);
  await rm(directory, { recursive: true, force: true });
}
