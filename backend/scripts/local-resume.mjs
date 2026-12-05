import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

if (!existsSync('.local/database.env')) {
  console.error('Start the local recruitment database first.');
  process.exit(1);
}

const database = parseEnv(readFileSync('.local/database.env', 'utf8'));
function ensureEnv(path, settings) {
  if (existsSync(path)) return;
  const source = Object.entries(settings).map(([name, value]) => name + '=' + value).join('\n') + '\n';
  writeFileSync(path, source, { flag: 'wx', mode: 0o600 });
}

ensureEnv('.local/intake.env', {
  CANDIDATE_INTAKE: 'local',
  DATABASE_URL_INTAKE: database.DATABASE_URL_INTAKE,
  LOCAL_CANDIDATE_RETENTION_DAYS: 30,
});
ensureEnv('.local/resume-worker.env', {
  APP_ENV: 'local',
  DATABASE_URL_WORKER: database.DATABASE_URL_WORKER,
});
for (const directory of ['.local/resumes', '.local/resumes/resume-quarantine', '.local/resumes/resume-approved']) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (!lstatSync(directory).isDirectory()) throw new Error('Invalid local résumé storage directory.');
  chmodSync(directory, 0o700);
}

const prepare = process.argv.includes('--prepare');
const command = prepare ? ['build', 'validator', 'scanner'] : ['up', '-d', '--build'];
const result = spawnSync('docker', ['compose', '-f', 'compose.resume.yaml', ...command], { stdio: 'inherit' });
process.exitCode = result.status ?? 1;
