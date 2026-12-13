import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

const root = fileURLToPath(new URL('../', import.meta.url));
const hosted = process.argv.includes('--hosted-r2');
const hostedEnv = {};
if (hosted) {
  const settings = new URL('../.local/r2-hosted-test.env', import.meta.url);
  try {
    if ((statSync(settings).mode & 0o077) !== 0) throw new Error('Use permissions 600 for the R2 test settings.');
    const values = parseEnv(readFileSync(settings, 'utf8'));
    const fields = ['R2_ACCOUNT_ID', 'R2_QUARANTINE_BUCKET', 'R2_APPROVED_BUCKET',
      ...['INTAKE', 'DOWNLOAD', 'WORKER'].flatMap(role => [
        `R2_${role}_ACCESS_KEY_ID`, `R2_${role}_SECRET_ACCESS_KEY`,
      ])];
    const missing = fields.filter(name => !values[name]?.trim());
    if (missing.length) throw new Error('Missing R2 settings: ' + missing.join(', '));
    for (const name of fields) hostedEnv[name] = values[name].trim();
  } catch (error) {
    if (error.code === 'ENOENT') console.error('Add private R2 settings in backend/.local/r2-hosted-test.env.');
    else if (error instanceof Error && /^(Use permissions|Missing R2 settings)/.test(error.message)) console.error(error.message);
    else console.error('Unable to read the private R2 test settings.');
    process.exit(1);
  }
}
const project = 'prostaffino-release-' + randomBytes(5).toString('hex');
const dockerHost = process.env.DOCKER_HOST ?? execFileSync('docker',
  ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'], { encoding: 'utf8', timeout: 10000 }).trim();
if (!dockerHost.startsWith('unix://')) throw new Error('Use a local Docker Unix socket for the HTTPS deployment rehearsal.');

const probe = createServer();
await new Promise((resolve, reject) => {
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', resolve);
});
const { port } = probe.address();
await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
const origin = 'http://127.0.0.1:' + port;
const { privateKey } = await generateKeyPair('ES256', { extractable: true });
const kid = randomUUID();
const key = { ...await exportJWK(privateKey), kid, alg: 'ES256', use: 'sig', key_ops: ['sign','verify'] };
const env = {
  ...process.env,
  SUPABASE_AUTH_ORIGIN: origin,
  SUPABASE_JWT_ALGORITHM: 'ES256',
  SUPABASE_SERVICE_KEY: await new SignJWT({ role: 'service_role' })
    .setProtectedHeader({ kid, alg: 'ES256' }).setIssuer(origin).setIssuedAt().setExpirationTime('15m').sign(privateKey),
  SESSION_SIGNING_SECRET: randomBytes(48).toString('base64url'),
  SESSION_ENCRYPTION_KEY: randomBytes(32).toString('base64url'),
  REHEARSAL_AUTH_PORT: String(port),
  REHEARSAL_IDENTITY_PASSWORD: randomBytes(28).toString('hex'),
  REHEARSAL_GOTRUE_KEY: randomBytes(48).toString('base64url'),
  REHEARSAL_JWT_KEYS: JSON.stringify([key]),
  REHEARSAL_JWT_KEY_ID: kid,
};
delete env.SUPABASE_JWT_SECRET;
delete env.DOCKER_CONTEXT;

function compose(args) {
  const result = spawnSync('docker', ['--host', dockerHost, 'compose', '-p', project, '-f', 'compose.release-test.yaml', ...args], {
    cwd: root, env, stdio: 'inherit', timeout: 90000,
  });
  if (result.error || result.status !== 0) throw new Error('The disposable local Auth stack could not complete: ' + args[0]);
}

try {
  compose(['up', '-d', '--pull', 'never', '--no-build', '--wait', '--wait-timeout', '45']);
  let ready = false;
  for (let attempt = 0; attempt < 25 && !ready; attempt += 1) {
    try {
      const response = await fetch(origin + '/.well-known/jwks.json', { signal: AbortSignal.timeout(1200), redirect: 'error' });
      if (response.ok) {
        const keys = (await response.json()).keys;
        ready = Array.isArray(keys) && keys.length === 1 && keys[0].kid === kid && keys[0].alg === 'ES256' && !keys[0].d;
      }
    } catch {
      // Wait for GoTrue to finish its database migrations.
    }
    if (!ready) await delay(750);
  }
  if (!ready) throw new Error('The disposable Auth service did not publish its expected public key.');

  const { REHEARSAL_IDENTITY_PASSWORD, REHEARSAL_GOTRUE_KEY, REHEARSAL_JWT_KEYS, ...testEnv } = env;
  if (hosted) delete testEnv.R2_LOCAL_ENDPOINT;
  const result = spawnSync(process.execPath, ['./node_modules/vitest/vitest.mjs', 'run',
    'test/deployment.integration.test.ts', '--maxWorkers=1'], {
    env: { ...testEnv, PROSTAFFINO_DEPLOYMENT_TEST: '1',
      ...(hosted ? { ...hostedEnv, RESUME_STORAGE: 'r2', PROSTAFFINO_R2_TEST: 'hosted' } : {}),
      DATABASE_URL_AUTH: 'postgresql://prostaffino_auth:unused@127.0.0.1:1/prostaffino',
      DATABASE_URL_ADMIN: 'postgresql://prostaffino_admin:unused@127.0.0.1:1/prostaffino',
    }, cwd: root, stdio: 'inherit', timeout: 120000,
  });
  if (result.error || result.status !== 0) process.exitCode = 1;
} finally {
  compose(['down', '--volumes']);
}
