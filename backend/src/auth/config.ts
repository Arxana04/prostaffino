import { z } from 'zod';
import { databaseUrl, localDatabaseUrl } from '../config.js';

const providerOrigin = z.url().refine(value => {
  const url = URL.parse(value);
  return url !== null && url.protocol === 'http:' && url.hostname === '127.0.0.1'
    && url.port !== '' && url.origin === value;
}, 'Expected a loopback Auth origin.');

const base = z.object({
  DATABASE_URL_AUTH: localDatabaseUrl('prostaffino_auth'),
  DATABASE_URL_ADMIN: localDatabaseUrl('prostaffino_admin'),
  DATABASE_URL_AUDIT_READ: localDatabaseUrl('prostaffino_audit_read').optional(),
  SUPABASE_AUTH_ORIGIN: providerOrigin.optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().regex(/^sb_publishable_[a-zA-Z0-9_-]{16,}$/).optional(),
  SUPABASE_SERVICE_KEY: z.jwt(),
  SESSION_SIGNING_SECRET: z.string().regex(/^[a-zA-Z0-9_-]{64}$/),
  SESSION_ENCRYPTION_KEY: z.string().regex(/^[a-zA-Z0-9_-]{43}$/),
});
const schema = z.union([
  base.extend({ SUPABASE_JWT_ALGORITHM: z.literal('HS256').optional(), SUPABASE_JWT_SECRET: z.string().regex(/^[a-zA-Z0-9_-]{64}$/) }),
  base.extend({ SUPABASE_JWT_ALGORITHM: z.enum(['ES256', 'RS256']), SUPABASE_JWT_SECRET: z.undefined().optional() }),
]);

export const authOrigin = 'http://127.0.0.1:54321';
export const staffCookie = 'prostaffino_local_staff';
export const secureStaffCookie = '__Host-prostaffino-session';

export function readAuthConfig(source: NodeJS.ProcessEnv) {
  if (!source.DATABASE_URL_AUTH && !source.SESSION_SIGNING_SECRET) return undefined;
  const staging = source.APP_ENV === 'staging';
  const parser = staging ? base.extend({
    DATABASE_URL_AUTH: databaseUrl('prostaffino_auth', source),
    DATABASE_URL_ADMIN: databaseUrl('prostaffino_admin', source),
    DATABASE_URL_AUDIT_READ: databaseUrl('prostaffino_audit_read', source),
    SUPABASE_AUTH_ORIGIN: z.literal(`https://${source.SUPABASE_PROJECT_REF}.supabase.co/auth/v1`),
    SUPABASE_PUBLISHABLE_KEY: base.shape.SUPABASE_PUBLISHABLE_KEY.unwrap(),
    SUPABASE_JWT_ALGORITHM: z.enum(['ES256', 'RS256']),
    SUPABASE_JWT_SECRET: z.undefined().optional(),
  }) : schema;
  const result = parser.safeParse(source);
  if (!result.success) {
    throw new Error('Invalid staff authentication configuration.');
  }
  return result.data;
}

export type AuthConfig = z.infer<typeof schema>;
