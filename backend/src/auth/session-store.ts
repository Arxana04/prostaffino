import { createHash, randomBytes } from 'node:crypto';
import type session from '@fastify/session';
import type { Session as FastifySession } from 'fastify';
import type { Session as ProviderSession } from '@supabase/auth-js';
import type pg from 'pg';
import { CompactEncrypt, compactDecrypt } from 'jose';

export interface StaffSession {
  stage: 'pre_auth' | 'mfa' | 'recovery' | 'authorized';
  csrf: string;
  expiresAt: number;
  staffId?: string;
  recentMfaAt?: number;
  provider?: ProviderSession;
}

declare module 'fastify' {
  interface Session {
    staffAuth?: StaffSession;
  }
}

export const shortSessionMs = 10 * 60_000;
export const authorizedSessionMs = 30 * 60_000;
export const newCsrf = () => randomBytes(32).toString('base64url');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');

function stateUnavailable() {
  return Object.assign(new Error('The staff session is no longer active.'), { code: 'ENOENT' });
}

export function createSessionStore(pool: pg.Pool, encodedKey: string): session.SessionStore {
  const key = Buffer.from(encodedKey, 'base64url');
  type StoredSession = FastifySession & { __fastifySessionMetadata?: { generation: string } };

  async function save(identifier: string, snapshot: StoredSession, expected?: string) {
    const state = snapshot.staffAuth;
    const generation = snapshot.__fastifySessionMetadata?.generation ?? identifier;
    if (!state || state.expiresAt <= Date.now()) throw stateUnavailable();

    const encrypted = await new CompactEncrypt(Buffer.from(JSON.stringify(state)))
      .setProtectedHeader({ alg: 'dir', enc: 'A256GCM', kid: digest(identifier + ':' + generation) })
      .encrypt(key);
    const expires = new Date(state.expiresAt);
    const bindings = [
      generation, digest(identifier), state.staffId ?? null, state.stage, encrypted,
      digest(state.csrf), state.recentMfaAt ? new Date(state.recentMfaAt) : null, expires,
    ];
    const result = expected ? await pool.query(`
      UPDATE recruitment.staff_sessions
      SET id = $1, staff_id = $3, stage = $4, encrypted_provider_tokens = $5,
          csrf_token_digest = $6, recent_mfa_at = $7, idle_expires_at = $8, absolute_expires_at = $8, updated_at = now()
      WHERE session_identifier = $2 AND id = $9 AND revoked_at IS NULL AND absolute_expires_at > now()
    `, [...bindings, expected]) : await pool.query(`
      INSERT INTO recruitment.staff_sessions
        (id, session_identifier, staff_id, stage, encrypted_provider_tokens, csrf_token_digest, recent_mfa_at, idle_expires_at, absolute_expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
      ON CONFLICT DO NOTHING
    `, bindings);
    if (result.rowCount !== 1) throw stateUnavailable();
  }

  async function load(identifier: string): Promise<StoredSession | null> {
    const { rows } = await pool.query<{id: string; encrypted_provider_tokens: string; absolute_expires_at: Date}>(`
      SELECT id, encrypted_provider_tokens, absolute_expires_at
      FROM recruitment.staff_sessions
      WHERE session_identifier = $1 AND revoked_at IS NULL AND absolute_expires_at > now()
    `, [digest(identifier)]);
    const row = rows[0];
    if (!row?.encrypted_provider_tokens) return null;
    const envelope = await compactDecrypt(row.encrypted_provider_tokens, key, {
      keyManagementAlgorithms: ['dir'], contentEncryptionAlgorithms: ['A256GCM'],
    });
    if (envelope.protectedHeader.kid !== digest(identifier + ':' + row.id)) throw stateUnavailable();
    const staffAuth = JSON.parse(Buffer.from(envelope.plaintext).toString()) as StaffSession;
    return {
      cookie: { expires: row.absolute_expires_at, originalMaxAge: null },
      __fastifySessionMetadata: { generation: row.id },
      staffAuth,
    };
  }

  return {
    set(identifier, snapshot, callback) {
      void save(identifier, snapshot).then(() => callback(), callback);
    },
    compareAndSet(identifier, expected, snapshot, callback) {
      void save(identifier, snapshot, expected).then(() => callback(), callback);
    },
    get(identifier, callback) {
      void load(identifier).then(value => callback(null, value), callback);
    },
    destroy(identifier, callback) {
      void pool.query(`
        UPDATE recruitment.staff_sessions SET revoked_at = now(), encrypted_provider_tokens = NULL
        WHERE session_identifier = $1 AND revoked_at IS NULL
      `, [digest(identifier)]).then(() => callback(), callback);
    },
  };
}
