import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { parseEnv } from 'node:util';

const databaseFile = '.local/database.env';
if (!existsSync(databaseFile)) throw new Error('Start the local recruitment database first.');
const database = parseEnv(readFileSync(databaseFile, 'utf8'));
if (!database.DATABASE_URL_AUDIT_READ || !database.DATABASE_URL_PURGE) {
  throw new Error('The local database credentials are incomplete.');
}
for (const [path, values] of [
  ['.local/audit.env', { DATABASE_URL_AUDIT_READ: database.DATABASE_URL_AUDIT_READ }],
  ['.local/maintenance.env', {
    DATABASE_URL_PURGE: database.DATABASE_URL_PURGE,
    LOCAL_PRIVACY_MAIL_KEY: randomBytes(32).toString('base64url'),
  }],
]) {
  if (!existsSync(path)) {
    writeFileSync(path, Object.entries(values).map(([key, value]) => key + '=' + value).join('\n') + '\n',
      { mode: 0o600, flag: 'wx' });
  }
}
console.log('Local privacy and maintenance credentials are ready.');
