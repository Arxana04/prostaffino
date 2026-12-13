import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import type { AppConfig } from '../config.js';
import { schemaMetadata } from './schema.js';

const requiredSchemaVersion = 5;

export function createDatabase(config: AppConfig, onIdleError: () => void) {
  const pool = new pg.Pool({
    connectionString: config.DATABASE_URL_HEALTH,
    application_name: 'prostaffino-health',
    max: config.DB_POOL_MAX,
    connectionTimeoutMillis: 1500,
    statement_timeout: 1000,
    query_timeout: 1500,
  });
  pool.on('error', onIdleError);
  const db = drizzle(pool);

  return {
    async checkReadiness() {
      const [row] = await db.select({ version: schemaMetadata.version })
        .from(schemaMetadata)
        .where(eq(schemaMetadata.id, 1));
      return row?.version === requiredSchemaVersion;
    },
    close: () => pool.end(),
  };
}
