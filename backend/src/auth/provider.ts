import { AuthClient } from '@supabase/auth-js';
import type { Session } from '@supabase/auth-js';
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';
import { z } from 'zod';
import { authOrigin } from './config.js';
import type { AuthConfig } from './config.js';

const claimsSchema = z.object({
  sub: z.uuid(), session_id: z.uuid(), aal: z.enum(['aal1', 'aal2']),
  exp: z.number().int(), role: z.literal('authenticated'),
});

// Let the loopback provider return its own bounded request timeout first.
function fetchLocalAuth(input: Parameters<typeof fetch>[0], init?: RequestInit) {
  const timeout = AbortSignal.timeout(12_000);
  return fetch(input, {
    ...init,
    redirect: 'error',
    signal: init?.signal ? AbortSignal.any([timeout, init.signal]) : timeout,
  });
}

export function isProviderUnavailable(error: { status?: number | undefined }) {
  return !error.status || error.status >= 500;
}

export function createProvider(config: AuthConfig) {
  const origin = config.SUPABASE_AUTH_ORIGIN ?? authOrigin;
  const algorithm = config.SUPABASE_JWT_ALGORITHM ?? 'HS256';
  const signatureKey = config.SUPABASE_JWT_SECRET && new TextEncoder().encode(config.SUPABASE_JWT_SECRET);
  const jwks = algorithm === 'HS256' ? undefined : createRemoteJWKSet(new URL(origin + '/.well-known/jwks.json'), {
    timeoutDuration: 3000,
    [customFetch]: (input, init) => fetch(input, { ...init, redirect: 'error' }),
  });

  function client(stored?: Session) {
    const memory = new Map<string, string>();
    const storageKey = 'local-staff-auth';
    if (stored) memory.set(storageKey, JSON.stringify(stored));
    return new AuthClient({
      url: origin, storageKey, persistSession: true, autoRefreshToken: false,
      ...(config.SUPABASE_PUBLISHABLE_KEY ? { headers: { apikey: config.SUPABASE_PUBLISHABLE_KEY } } : {}),
      detectSessionInUrl: false,
      storage: {
        getItem: key => memory.get(key) ?? null,
        setItem: (key, value) => { memory.set(key, value); },
        removeItem: key => { memory.delete(key); },
      },
      fetch: fetchLocalAuth,
    });
  }

  function admin() {
    return new AuthClient({
      url: origin, persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
      headers: { Authorization: 'Bearer ' + config.SUPABASE_SERVICE_KEY, apikey: config.SUPABASE_SERVICE_KEY },
      fetch: fetchLocalAuth,
    }).admin;
  }

  async function claims(token: string) {
    const requirements = {
      algorithms: [algorithm], issuer: origin, audience: 'authenticated',
      requiredClaims: ['iss', 'aud', 'exp', 'iat', 'sub', 'session_id', 'aal'], clockTolerance: 5,
    };
    if (jwks) return claimsSchema.parse((await jwtVerify(token, jwks, requirements)).payload);
    if (!signatureKey) throw new Error('A legacy local Auth signing key is required.');
    return claimsSchema.parse((await jwtVerify(token, signatureKey, requirements)).payload);
  }

  return { client, admin, claims };
}

export type Provider = ReturnType<typeof createProvider>;
