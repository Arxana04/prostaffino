import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { SignJWT } from 'jose';

const path = '.local/auth.env';
if (!existsSync('.local/database.env')) {
  console.error('Start the local recruitment database before configuring Auth.');
  process.exit(1);
}
if (!existsSync(path)) {
  const database = parseEnv(readFileSync('.local/database.env', 'utf8'));
  const key = randomBytes(48).toString('base64url');
  const issuedKey = await new SignJWT({ role: 'service_role' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('http://127.0.0.1:54321')
    .setIssuedAt()
    .setExpirationTime('365d')
    .sign(new TextEncoder().encode(key));
  const settings = {
    IDENTITY_DB_PASSWORD: randomBytes(32).toString('hex'),
    SUPABASE_JWT_SECRET: key,
    SUPABASE_SERVICE_KEY: issuedKey,
    SESSION_SIGNING_SECRET: randomBytes(48).toString('base64url'),
    SESSION_ENCRYPTION_KEY: randomBytes(32).toString('base64url'),
    DATABASE_URL_AUTH: database.DATABASE_URL_AUTH,
    DATABASE_URL_ADMIN: database.DATABASE_URL_ADMIN,
  };
  writeFileSync(path, Object.entries(settings).map(([name, value]) => name + '=' + value).join('\n') + '\n', {
    flag: 'wx', mode: 0o600,
  });
}
const result = spawnSync('docker', ['compose', '--env-file', path, '-f', 'compose.auth.yaml', 'up', '-d'], { stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status ?? 1);
for (let attempt = 0; attempt < 30; attempt += 1) {
  const ready = await fetch('http://127.0.0.1:54321/health', { signal: AbortSignal.timeout(900) })
    .then(response => response.ok, () => false);
  if (ready) {
    console.log('Local Supabase Auth is ready.');
    process.exit(0);
  }
  await new Promise(resolve => setTimeout(resolve, 1000));
}
console.error('Local Supabase Auth did not become ready. Check the Auth container.');
process.exitCode = 1;
