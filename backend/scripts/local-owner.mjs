import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { AuthClient } from '@supabase/auth-js';
import pg from 'pg';

const login = process.argv[2]?.trim().toLowerCase();
if (!login || !/^[a-z0-9][a-z0-9._-]{2,79}$/.test(login) || !process.stdin.isTTY) {
  console.error('Run npm run auth:owner -- <staff-id> in a terminal. The password is read without echo.');
  process.exit(1);
}
const url = new URL(process.env.DATABASE_MIGRATION_URL ?? '');
if (url.hostname !== '127.0.0.1' || url.username !== 'prostaffino_migrator' || url.pathname !== '/prostaffino'
  || !['postgres:', 'postgresql:'].includes(url.protocol) || url.search || url.hash) {
  console.error('Expected the local migration database.');
  process.exit(1);
}

const provider = new AuthClient({
  url: 'http://127.0.0.1:54321', persistSession: false, autoRefreshToken: false,
  headers: { Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_KEY },
});
const db = new pg.Client({ connectionString: url.toString(), statement_timeout: 10_000 });
try {
  await db.connect();
  await db.query('SELECT pg_advisory_lock(472916, 2)');
  if ((await db.query("SELECT 1 FROM recruitment.staff WHERE role = 'owner'")).rowCount) {
    console.error('An owner already exists. Use the staff invitation or local recovery flow.');
    process.exitCode = 1;
  } else {
    const output = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
    const reader = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
    process.stdout.write('Owner password: ');
    let password;
    try { password = await reader.question(''); } finally {
      reader.close();
      process.stdout.write('\n');
    }
    if (password.length < 12 || password.length > 256) throw new Error('Invalid password length');
    const email = login + '@prostaffino.test';
    const result = await provider.admin.createUser({ email, password, email_confirm: true });
    if (result.error) throw new Error('Provider did not create the owner');
    try {
      await db.query(`
        INSERT INTO recruitment.staff (login_identifier, email, display_name, role, state, provider_user_id)
        VALUES ($1, $2, 'ProStaffino Owner', 'owner', 'active', $3)
      `, [login, email, result.data.user.id]);
    } catch (error) {
      const saved = await db.query('SELECT 1 FROM recruitment.staff WHERE provider_user_id = $1', [result.data.user.id]);
      if (!saved.rowCount) await provider.admin.deleteUser(result.data.user.id);
      throw error;
    }
    console.log('Local owner created. The first sign-in requires authenticator enrollment.');
  }
} catch {
  console.error('Local owner setup did not complete. Check the migration and local Auth service.');
  process.exitCode = 1;
} finally {
  await db.end();
}
