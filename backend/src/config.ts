import { isAbsolute } from 'node:path';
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

export function databaseUrl(role: string, source: NodeJS.ProcessEnv) {
  if (source.APP_ENV !== 'staging') return localDatabaseUrl(role);
  return z.url().refine(value => {
    const uri = URL.parse(value);
    const ref = source.SUPABASE_PROJECT_REF;
    if (!uri || !ref || !/^[a-z0-9]{20}$/.test(ref)) return false;
    const direct = uri.hostname === `db.${ref}.supabase.co` && uri.username === role;
    const sessionPool = /^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(uri.hostname) && uri.username === `${role}.${ref}`;
    return (uri.protocol === 'postgres:' || uri.protocol === 'postgresql:') && (direct || sessionPool)
      && uri.port === '5432' && uri.pathname === '/' + databaseName && uri.password !== '' && uri.hash === ''
      && uri.searchParams.size === 2 && uri.searchParams.get('sslmode') === 'verify-full'
      && isAbsolute(uri.searchParams.get('sslrootcert') ?? '');
  }, 'Expected a Supabase session or direct connection with a verified CA.');
}

const environment = z.object({
  APP_ENV: z.enum(['local', 'staging']).default('local'),
  API_BIND_HOST: z.literal('127.0.0.1').default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1024).max(65535).default(4001),
  DATABASE_URL_HEALTH: localDatabaseUrl(healthRole),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(10).default(3),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug', 'silent']).default('info'),
});

export function readConfig(source: NodeJS.ProcessEnv) {
  const result = environment.extend({ DATABASE_URL_HEALTH: databaseUrl(healthRole, source) }).safeParse(source);
  if (!result.success) {
    const fields = new Set(result.error.issues.map(({path}) => path.join('.')));
    const profile = source.APP_ENV === 'staging' ? 'staging' : 'local';
    throw new Error(`Invalid ${profile} configuration fields: ` + [...fields].join(', '));
  }
  return result.data;
}

export type AppConfig = ReturnType<typeof readConfig>;
