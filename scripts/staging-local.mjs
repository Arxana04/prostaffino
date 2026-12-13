import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const profiles = {
  'supabase-staging.env': ['SUPABASE_SERVICE_KEY', 'SUPABASE_STORAGE_INTAKE_EMAIL', 'SUPABASE_STORAGE_INTAKE_PASSWORD',
    'SUPABASE_STORAGE_DOWNLOAD_EMAIL', 'SUPABASE_STORAGE_DOWNLOAD_PASSWORD'],
  'supabase-worker.env': ['SUPABASE_STORAGE_WORKER_EMAIL', 'SUPABASE_STORAGE_WORKER_PASSWORD'],
};

for (const [name, required] of Object.entries(profiles)) {
  const file = new URL(`../backend/.local/${name}`, import.meta.url);
  let config;
  try {
    config = parseEnv(readFileSync(file, 'utf8'));
  } catch {
    console.error(`Could not read backend/.local/${name}.`);
    process.exit(1);
  }
  const missing = required.filter(key => !config[key]);
  if (missing.length) {
    console.error(`Missing settings in backend/.local/${name}: ${missing.join(', ')}`);
    process.exit(1);
  }
}

const children = new Map();
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children.keys()) child.kill('SIGTERM');
}

function launch(name, args, overrides = {}) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...overrides } });
  children.set(child, name);
  child.once('error', () => {
    console.error(`${name} failed to launch.`);
    stop(1);
  });
  child.once('exit', (code) => {
    children.delete(child);
    if (stopping) return;
    console.error(`${name} stopped.`);
    stop(code || 1);
  });
}

process.once('SIGINT', () => stop(0));
process.once('SIGTERM', () => stop(0));

launch('Staging API', ['--env-file=backend/.local/supabase-staging.env', 'backend/dist/server.js', '--staging-loopback'], {
  API_PORT: '4401', PUBLIC_CHALLENGE: 'turnstile-test', TURNSTILE_SITE_KEY: '', TURNSTILE_SECRET_KEY: '',
});

const deadline = Date.now() + 12000;
while (!stopping && Date.now() < deadline) {
  const response = await fetch('http://127.0.0.1:4401/api/v1/health/ready', {
    signal: AbortSignal.timeout(1500),
  }).catch(() => undefined);
  if (response?.ok) {
    await response.body?.cancel();
    launch('Staging site', ['node_modules/vite/bin/vite.js', 'preview', '--mode', 'staging-loopback']);
    launch('Staging résumé worker', ['--env-file=backend/.local/supabase-worker.env',
      'backend/dist/intake/worker-main.js', '--staging-loopback']);
    break;
  }
  await response?.body?.cancel();
  await delay(400);
}

if (!stopping && children.size === 1) {
  console.error('The staging API did not become ready.');
  stop(1);
}
