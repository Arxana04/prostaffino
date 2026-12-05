import { AuthClient } from '@supabase/auth-js';
import type { Session } from '@supabase/auth-js';
import { jwtVerify } from 'jose';
import { z } from 'zod';
import { authOrigin } from './config.js';
import type { AuthConfig } from './config.js';

const claimsSchema = z.object({
  sub: z.uuid(), session_id: z.uuid(), aal: z.enum(['aal1', 'aal2']),
  exp: z.number().int(), role: z.literal('authenticated'),
});

export function createProvider(config: AuthConfig) {
  const signatureKey = new TextEncoder().encode(config.SUPABASE_JWT_SECRET);

  function client(stored?: Session) {
    const memory = new Map<string, string>();
    const storageKey = 'local-staff-auth';
    if (stored) memory.set(storageKey, JSON.stringify(stored));
    return new AuthClient({
      url: authOrigin, storageKey, persistSession: true, autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem: key => memory.get(key) ?? null,
        setItem: (key, value) => { memory.set(key, value); },
        removeItem: key => { memory.delete(key); },
      },
      fetch: (input, init) => fetch(input, {
        ...init,
        signal: AbortSignal.any([AbortSignal.timeout(5000), ...(init?.signal ? [init.signal] : [])]),
      }),
    });
  }

  function admin() {
    return new AuthClient({
      url: authOrigin, persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
      headers: { Authorization: 'Bearer ' + config.SUPABASE_SERVICE_KEY },
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(5000) }),
    }).admin;
  }

  async function claims(token: string) {
    const { payload } = await jwtVerify(token, signatureKey, {
      algorithms: ['HS256'], issuer: authOrigin, audience: 'authenticated',
      requiredClaims: ['iss', 'aud', 'exp', 'iat', 'sub', 'session_id', 'aal'], clockTolerance: 5,
    });
    return claimsSchema.parse(payload);
  }

  return { client, admin, claims };
}

export type Provider = ReturnType<typeof createProvider>;
