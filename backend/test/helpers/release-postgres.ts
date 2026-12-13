import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

const roles = ['migrator', 'health', 'intake', 'auth', 'admin', 'worker', 'purge', 'audit_read'] as const;
type Role = typeof roles[number];

export async function releaseDatabase(root: string) {
  const binaries = process.env.PG_BIN ?? execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim();
  const data = join(root, 'postgres');
  const socket = join(root, 'socket');
  const run = (tool: string, args: string[]) =>
    execFileSync(join(binaries, tool), args, { encoding: 'utf8', timeout: 30000 });
  const url = (role: Role | 'bootstrap', database = 'prostaffino') =>
    'postgresql://prostaffino_' + role + '@localhost/' + database + '?host=' + encodeURIComponent(socket);
  let started = false;

  function close() {
    if (started) run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
    rmSync(data, { recursive: true, force: true });
  }

  mkdirSync(socket, { mode: 0o700 });
  try {
    run('initdb', ['-D', data, '-U', 'prostaffino_bootstrap', '-A', 'trust', '--encoding=UTF8', '--locale=C']);
    run('pg_ctl', ['-D', data, '-l', join(root, 'postgres.log'), '-w', 'start', '-o',
      "-c listen_addresses='' -c unix_socket_directories='" + socket + "' -c unix_socket_permissions=0700"]);
    started = true;
    const bootstrap = new pg.Client({ connectionString: url('bootstrap', 'postgres') });
    await bootstrap.connect();
    try {
      for (const role of roles) await bootstrap.query('CREATE ROLE prostaffino_' + role + ' LOGIN');
      await bootstrap.query('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS');
      await bootstrap.query('CREATE DATABASE prostaffino OWNER prostaffino_migrator');
    } finally {
      await bootstrap.end();
    }
    const migrator = new pg.Client({ connectionString: url('migrator') });
    await migrator.connect();
    try {
      await migrate(drizzle(migrator), {
        migrationsFolder: fileURLToPath(new URL('../../drizzle/', import.meta.url)),
        migrationsSchema: 'prostaffino_migrations',
      });
    } finally {
      await migrator.end();
    }
    return { url, close };
  } catch (error) {
    close();
    throw error;
  }
}
