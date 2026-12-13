import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { databaseUrl, migrationRole } from '../config.js';

const allowed = [undefined, 'local', 'staging'].includes(process.env.APP_ENV);
const result = databaseUrl(migrationRole, process.env).safeParse(process.env.DATABASE_MIGRATION_URL);
if (!allowed || !result.success) {
  console.error('Invalid migration configuration. Use the provisioned migration role.');
  process.exitCode = 1;
} else {
  const client = new pg.Client({
    connectionString: result.data,
    application_name: 'prostaffino-migrate',
    connectionTimeoutMillis: 6000,
    statement_timeout: 30_000,
  });
  try {
    await client.connect();
    await client.query('SELECT pg_advisory_lock(472916, 1)');
    await migrate(drizzle(client), {
      migrationsFolder: fileURLToPath(new URL('../../drizzle/', import.meta.url)),
      migrationsSchema: 'prostaffino_migrations',
    });
    console.log('PostgreSQL migrations are up to date.');
  } catch (error) {
    const driverError = error instanceof Error && error.cause instanceof Error ? error.cause : error;
    const code = driverError instanceof Error && 'code' in driverError ? driverError.code : undefined;
    const suffix = typeof code === 'string' && /^[0-9A-Z_]{5,24}$/.test(code) ? ' (' + code + ')' : '';
    console.error('Database migration failed' + suffix + '.');
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
