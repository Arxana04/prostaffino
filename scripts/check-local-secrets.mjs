import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const sourcePaths = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  cwd: root, encoding: 'utf8',
}).split('\0').filter(Boolean);
const exampleFiles = new Set(['backend/.env.example', 'backend/.env.migrate.example', 'backend/.env.staging.example']);
const paths = process.argv.includes('--build') ? ['dist', 'backend/dist'].flatMap(directory =>
  readdirSync(join(root, directory), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name))) : sourcePaths;
const patterns = [
  ['private key', /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ['GitHub token', /(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})/],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['live Stripe key', /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}\b/],
  ['Supabase publishable key', /\bsb_publishable_[A-Za-z0-9_-]{28,}\b/],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{24,}\b/],
  ['literal JWT', /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{32,}\b/],
];

for (const path of new Set(paths)) {
  if ((!exampleFiles.has(path) && /(?:^|\/)\.env(?:\.|$)/.test(path)) || path.startsWith('backend/.local/')) {
    console.error('A local configuration or data file is eligible for Git: ' + path);
    process.exitCode = 1;
    continue;
  }
  const absolute = process.argv.includes('--build') ? path : join(root, path);
  if (!existsSync(absolute) || !lstatSync(absolute).isFile()) continue;
  const data = readFileSync(absolute);
  if (data.includes(0)) continue;
  const content = data.toString('utf8');
  for (const [kind, pattern] of patterns) {
    if (!pattern.test(content)) continue;
    console.error(kind + ' pattern found in ' + path);
    process.exitCode = 1;
  }
}
if (!process.exitCode) console.log('Local files are excluded and the scanned source has no matching credential patterns.');
