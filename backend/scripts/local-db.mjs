import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import pg from 'pg';
import format from 'pg-format';

const root = fileURLToPath(new URL('../', import.meta.url));
const local = join(root, '.local');
const data = join(local, 'postgres');
const secretsFile = join(local, 'database.env');
const bootstrapRole = 'prostaffino_bootstrap';
const dbName = 'prostaffino';
const port = 55432;
const roles = ['migrator', 'health', 'intake', 'auth', 'admin', 'worker', 'purge', 'audit_read'];
const driver = process.argv[2] ?? 'native';

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', ...options });
  if (result.error || result.status !== 0) throw new Error(command + ' failed.');
  return result;
}

function writePrivate(path, contents) {
  writeFileSync(path, contents, { flag: 'wx', mode: 0o600 });
}

function databaseUrl(username, password, database) {
  return 'postgresql://' + username + ':' + password + '@127.0.0.1:' + port + '/' + database;
}

function readOrCreateSecrets() {
  mkdirSync(local, { recursive: true, mode: 0o700 });
  if (!existsSync(secretsFile)) {
    const entries = [['LOCAL_DB_DRIVER', driver], ['POSTGRES_PASSWORD', randomBytes(32).toString('hex')]];
    for (const role of roles) {
      entries.push(['DATABASE_URL_' + role.toUpperCase(), databaseUrl('prostaffino_' + role, randomBytes(32).toString('hex'), dbName)]);
    }
    writePrivate(secretsFile, entries.map(([key, value]) => key + '=' + value).join('\n') + '\n');
  }
  const settings = parseEnv(readFileSync(secretsFile, 'utf8'));
  if (settings.LOCAL_DB_DRIVER !== driver) {
    throw new Error('This workspace already uses a different database driver.');
  }
  if (!/^[a-f0-9]{64}$/.test(settings.POSTGRES_PASSWORD ?? '')) {
    throw new Error('Local database bootstrap credentials are invalid.');
  }
  for (const role of roles) {
    const value = settings['DATABASE_URL_' + role.toUpperCase()];
    const prefix = 'postgresql://prostaffino_' + role + ':';
    const suffix = '@127.0.0.1:' + port + '/' + dbName;
    if (!value?.startsWith(prefix) || !value.endsWith(suffix) || !/^[a-f0-9]{64}$/.test(value.slice(prefix.length, -suffix.length))) {
      throw new Error('A local database role credential is invalid.');
    }
  }
  return settings;
}

function startNative(settings) {
  const binaryDir = process.env.PG_BIN ?? run('pg_config', ['--bindir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).stdout.trim();
  const pgCtl = join(binaryDir, 'pg_ctl');
  if (!existsSync(join(data, 'PG_VERSION'))) {
    const passwordFile = join(local, 'bootstrap-password');
    writePrivate(passwordFile, settings.POSTGRES_PASSWORD + '\n');
    try {
      run(join(binaryDir, 'initdb'), [
        '-D', data, '-U', bootstrapRole, '-A', 'scram-sha-256',
        '--encoding=UTF8', '--locale=C', '--pwfile', passwordFile,
      ]);
    } finally {
      unlinkSync(passwordFile);
    }
  }
  const status = spawnSync(pgCtl, ['-D', data, 'status'], { stdio: 'ignore' });
  if (status.error) throw new Error('Could not check native PostgreSQL.');
  if (status.status !== 0) {
    run(pgCtl, [
      '-D', data, '-l', join(local, 'postgres.log'), '-w', 'start', '-o',
      '-p ' + port + ' -c listen_addresses=127.0.0.1 -c unix_socket_directories= -c log_min_error_statement=panic -c log_error_verbosity=terse',
    ]);
  }
}

async function provision(settings) {
  const client = new pg.Client({
    connectionString: databaseUrl(bootstrapRole, settings.POSTGRES_PASSWORD, 'postgres'),
    connectionTimeoutMillis: 2500,
    statement_timeout: 10_000,
  });
  try {
    await client.connect();
    await client.query('SELECT pg_advisory_lock(472916, 0)');
    for (const role of roles) {
      const username = 'prostaffino_' + role;
      const [existing] = (await client.query(
        'SELECT rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls FROM pg_roles WHERE rolname = $1',
        [username],
      )).rows;
      if (existing) {
        if (!existing.rolcanlogin || existing.rolsuper || existing.rolcreatedb || existing.rolcreaterole || existing.rolreplication || existing.rolbypassrls) {
          throw new Error('An existing ProStaffino role has unexpected privileges.');
        }
      } else {
        const password = new URL(settings['DATABASE_URL_' + role.toUpperCase()]).password;
        await client.query(format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L', username, password));
      }
    }

    for (const name of ['anon', 'authenticated', 'service_role']) {
      const { rowCount } = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [name]);
      if (rowCount === 0) {
        await client.query(format('CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE %s', name, name === 'service_role' ? 'BYPASSRLS' : 'NOBYPASSRLS'));
      }
    }

    const [database] = (await client.query(
      'SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname = $1',
      [dbName],
    )).rows;
    if (!database) {
      await client.query('CREATE DATABASE prostaffino OWNER prostaffino_migrator');
    } else if (database.owner !== 'prostaffino_migrator') {
      throw new Error('The local ProStaffino database has an unexpected owner.');
    }
  } finally {
    await client.end();
  }
}

async function main() {
  if (!['native', 'docker'].includes(driver)) throw new Error('Select the native or docker database driver.');
  const settings = readOrCreateSecrets();
  if (driver === 'native') {
    startNative(settings);
  } else {
    run('docker', ['compose', 'up', '--detach', '--wait'], {
      env: { ...process.env, POSTGRES_PASSWORD: settings.POSTGRES_PASSWORD },
    });
  }
  await provision(settings);
  const envFile = join(root, '.env');
  const migrateFile = join(root, '.env.migrate');
  if (!existsSync(envFile)) {
    writePrivate(envFile, 'APP_ENV=local\nAPI_BIND_HOST=127.0.0.1\nAPI_PORT=4001\nDATABASE_URL_HEALTH=' + settings.DATABASE_URL_HEALTH + '\n');
  }
  if (!existsSync(migrateFile)) {
    writePrivate(migrateFile, 'DATABASE_MIGRATION_URL=' + settings.DATABASE_URL_MIGRATOR + '\n');
  }
  console.log('Local PostgreSQL is available at 127.0.0.1:' + port + '.');
}

main().catch((error) => {
  const code = typeof error.code === 'string' && /^[0-9A-Z_]{5,24}$/.test(error.code) ? ' (' + error.code + ')' : '';
  console.error('Local database setup failed' + code + '. Check the selected driver, loopback port and local database log.');
  process.exitCode = 1;
});
