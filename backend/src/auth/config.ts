import { z } from 'zod';
import { localDatabaseUrl } from '../config.js';

const schema = z.object({
  DATABASE_URL_AUTH: localDatabaseUrl('prostaffino_auth'),
  DATABASE_URL_ADMIN: localDatabaseUrl('prostaffino_admin'),
  SUPABASE_JWT_SECRET: z.string().regex(/^[a-zA-Z0-9_-]{64}$/),
  SUPABASE_SERVICE_KEY: z.jwt({ alg: 'HS256' }),
  SESSION_SIGNING_SECRET: z.string().regex(/^[a-zA-Z0-9_-]{64}$/),
  SESSION_ENCRYPTION_KEY: z.string().regex(/^[a-zA-Z0-9_-]{43}$/),
});

export const authOrigin = 'http://127.0.0.1:54321';
export const staffOrigins = ['http://localhost:3000', 'http://127.0.0.1:3000'];
export const staffCookie = 'prostaffino_local_staff';

export function readAuthConfig(source: NodeJS.ProcessEnv) {
  if (!source.DATABASE_URL_AUTH && !source.SESSION_SIGNING_SECRET) return undefined;
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error('Invalid local staff configuration. Run the local Auth setup.');
  }
  return result.data;
}

export type AuthConfig = z.infer<typeof schema>;
