import { z } from 'zod';

export const databaseName = 'prostaffino';
export const healthRole = 'prostaffino_health';
export const migrationRole = 'prostaffino_migrator';

export function localDatabaseUrl(role: string) {
  return z.url().refine((value) => {
    const uri = URL.parse(value);
    return uri !== null
      && (uri.protocol === 'postgres:' || uri.protocol === 'postgresql:')
      && uri.hostname === '127.0.0.1'
      && uri.port !== ''
      && uri.username === role
      && uri.password !== ''
      && uri.pathname === '/' + databaseName
      && uri.search === ''
      && uri.hash === '';
  }, 'Expected a loopback PostgreSQL URL using the designated role.');
}

const environment = z.object({
  APP_ENV: z.literal('local').default('local'),
  API_BIND_HOST: z.literal('127.0.0.1').default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1024).max(65535).default(4001),
  DATABASE_URL_HEALTH: localDatabaseUrl(healthRole),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(10).default(3),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug', 'silent']).default('info'),
});

export function readConfig(source: NodeJS.ProcessEnv) {
  const result = environment.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues.map(({path}) => path.join('.')).join(', ');
    throw new Error('Invalid local configuration fields: ' + fields);
  }
  return result.data;
}

export type AppConfig = ReturnType<typeof readConfig>;
