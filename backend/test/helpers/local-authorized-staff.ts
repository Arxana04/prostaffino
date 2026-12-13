import { randomUUID } from 'node:crypto';
import cookie from '@fastify/cookie';
import { SignJWT } from 'jose';
import type pg from 'pg';
import { authOrigin, staffCookie } from '../../src/auth/config.js';
import type { AuthConfig } from '../../src/auth/config.js';
import type { Role } from '../../src/auth/access.js';
import { createSessionStore, newCsrf } from '../../src/auth/session-store.js';
import { browser } from './local-staff.js';

export async function createLocalAuthorizedStaff(db: pg.Pool, config: AuthConfig, role: Role, namespace: string, mfaAgeMs = 0) {
  if (!config.SUPABASE_JWT_SECRET) throw new Error('The HTTP fixture requires the legacy local signing profile.');
  const subject = randomUUID();
  const email = `${namespace}-${role}-${subject}@prostaffino.test`;
  const { rows } = await db.query<{ id: string }>(`INSERT INTO recruitment.staff
    (email, display_name, role, state, provider_user_id)
    VALUES ($1, $2, $3, 'active', $4) RETURNING id`, [email, 'Synthetic ' + namespace + ' ' + role, role, subject]);
  const id = rows[0]!.id;
  try {
    const identifier = randomUUID();
    const now = Date.now();
    const accessToken = await new SignJWT({ session_id: identifier, aal: 'aal2', role: 'authenticated' })
      .setProtectedHeader({ alg: 'HS256' }).setIssuer(authOrigin).setAudience('authenticated').setSubject(subject)
      .setIssuedAt().setExpirationTime('4m').sign(Buffer.from(config.SUPABASE_JWT_SECRET));
    const expiresAt = now + 230_000;
    const sessions = createSessionStore(db, config.SESSION_ENCRYPTION_KEY);
    await new Promise<void>((resolve, reject) => {
      sessions.set(identifier, {
        cookie: { expires: new Date(expiresAt), originalMaxAge: null },
        staffAuth: {
          stage: 'authorized', csrf: newCsrf(), expiresAt, staffId: id, recentMfaAt: now - mfaAgeMs,
          provider: {
            access_token: accessToken, refresh_token: 'unused-test-token', token_type: 'bearer', expires_in: 240,
            user: { id: subject, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date(now).toISOString() },
          },
        },
      }, error => { if (error) reject(error); else resolve(); });
    });
    const client = browser(staffCookie + '=' + encodeURIComponent(cookie.sign(identifier, config.SESSION_SIGNING_SECRET)));
    return { id, client };
  } catch (error) {
    await db.query('DELETE FROM recruitment.staff_sessions WHERE staff_id = $1', [id]);
    await db.query('DELETE FROM recruitment.staff WHERE id = $1', [id]);
    throw error;
  }
}
