import { createHmac, randomUUID } from 'node:crypto';
import type pg from 'pg';
import { digest } from './session-store.js';

export const roles = ['owner', 'admin', 'recruiter'] as const;
export type Role = typeof roles[number];

const recruiterPermissions = ['overview:read', 'candidate:read', 'application:update', 'requirement:read'] as const;
const adminPermissions = [...recruiterPermissions, 'requirement:manage', 'enquiry:read', 'prototype:manage'] as const;
export const permissions = {
  owner: [...adminPermissions, 'staff:manage', 'audit:read', 'policy:manage', 'candidate:export'],
  admin: adminPermissions,
  recruiter: recruiterPermissions,
} as const;
export type Permission = typeof permissions.owner[number];

export function hasPermission(role: Role, permission: Permission) {
  return (permissions[role] as readonly Permission[]).includes(permission);
}

export interface Staff {
  id: string;
  provider_user_id: string;
  email: string;
  display_name: string;
  role: Role;
  state: 'active' | 'inactive' | 'invited';
}

export class AuthFailure extends Error {
  constructor(
    readonly statusCode: 400 | 401 | 403 | 404 | 409 | 429 | 503,
    readonly publicCode: string,
    readonly publicMessage: string,
  ) {
    super(publicMessage);
  }
}

export const rejectLogin = () => new AuthFailure(401, 'AUTH_REQUIRED', 'Sign-in could not be verified.');
export const rejectAccess = () => new AuthFailure(403, 'FORBIDDEN', 'This account does not have access.');
export const rejectProvider = () => new AuthFailure(503, 'UNAVAILABLE', 'Staff authentication is temporarily unavailable.');

const staffFields = 'id, provider_user_id, email, display_name, role, state';

export function createAccess(auth: pg.Pool, admin: pg.Pool, rateKey: string) {
  async function find(field: 'login' | 'provider', value: string) {
    const condition = field === 'login' ? '(email = $1 OR login_identifier = $1)' : 'provider_user_id = $1';
    const { rows } = await auth.query<Staff>(`SELECT ${staffFields} FROM recruitment.staff WHERE ${condition} LIMIT 1`, [value]);
    return rows[0];
  }

  async function audit(requestId: string, action: string, actorId?: string, resourceId?: string, denied = false) {
    await auth.query(`
      INSERT INTO recruitment.audit_logs (actor_id, system_actor, action, resource_type, resource_id, outcome, request_id)
      VALUES ($1, $2, $3, 'staff', $4, $5, $6)
    `, [actorId ?? null, actorId ? null : 'local-auth', action, resourceId ?? null, denied ? 'denied' : 'success', requestId]);
  }

  async function throttle(scope: string, identity: string, limit: number) {
    const digest = createHmac('sha256', rateKey).update(scope + ':' + identity).digest('hex');
    const windowEnd = new Date((Math.floor(Date.now() / 600_000) + 1) * 600_000);
    const { rows } = await auth.query<{count: number}>(`
      INSERT INTO recruitment.rate_limit_windows (scope, key_digest, window_expires_at)
      VALUES ($1, $2, $3)
      ON CONFLICT (scope, key_digest, window_expires_at)
      DO UPDATE SET count = least(recruitment.rate_limit_windows.count + 1, $4), updated_at = now()
      RETURNING count
    `, [scope, digest, windowEnd, limit + 1]);
    if ((rows[0]?.count ?? limit + 1) > limit) {
      throw new AuthFailure(429, 'RATE_LIMITED', 'Too many attempts. Try again later.');
    }
  }

  async function dashboard(staff: Staff) {
    const { rows } = await admin.query<{candidate_count: number; requirement_count: number}>(`
      SELECT
        (SELECT count(*)::int
         FROM recruitment.candidates c
         WHERE c.state = 'active' AND ($2 OR EXISTS (
           SELECT 1 FROM recruitment.candidate_assignments ca WHERE ca.staff_id = $1 AND ca.candidate_id = c.id
         ) OR EXISTS (
           SELECT 1 FROM recruitment.applications a
           JOIN recruitment.requirement_assignments ra ON ra.requirement_id = a.requirement_id
           WHERE a.candidate_id = c.id AND ra.staff_id = $1
         ))) AS candidate_count,
        (SELECT count(*)::int FROM recruitment.hiring_requirements r
         WHERE r.state = 'open' AND ($2 OR EXISTS (
           SELECT 1 FROM recruitment.requirement_assignments ra WHERE ra.staff_id = $1 AND ra.requirement_id = r.id
         ))) AS requirement_count
    `, [staff.id, staff.role !== 'recruiter']);
    const row = rows[0];
    return { candidateCount: row?.candidate_count ?? 0, openRequirementCount: row?.requirement_count ?? 0 };
  }

  async function listStaff(before?: string, limit = 25) {
    const { rows } = await admin.query<Staff>(`
      SELECT ${staffFields} FROM recruitment.staff
      WHERE ($1::uuid IS NULL OR id < $1)
      ORDER BY id DESC LIMIT $2
    `, [before ?? null, limit + 1]);
    const page = rows.slice(0, limit);
    return { items: page.map(staffRecord), nextCursor: rows.length > limit ? page.at(-1)?.id ?? null : null };
  }

  async function addInvite(actor: Staff, email: string, display: string, role: Role, providerId: string) {
    const { rows } = await admin.query<Staff>(`
      INSERT INTO recruitment.staff (email, display_name, role, state, provider_user_id, invited_by, invitation_ref)
      VALUES ($1, $2, $3, 'invited', $4, $5, $6)
      RETURNING ${staffFields}
    `, [email, display, role, providerId, actor.id, randomUUID()]);
    return rows[0];
  }

  async function activateInvite(staff: Staff) {
    const { rows } = await admin.query<Staff>(`
      UPDATE recruitment.staff SET state = 'active', updated_at = now()
      WHERE id = $1 AND state = 'invited' RETURNING ${staffFields}
    `, [staff.id]);
    if (!rows[0]) throw rejectAccess();
    return rows[0];
  }

  async function changeStaff(actor: Staff, id: string, role?: Role, state?: 'active' | 'inactive') {
    const db = await admin.connect();
    try {
      await db.query('BEGIN');
      await db.query('SELECT pg_advisory_xact_lock(472916, 2)');
      const currentActor = (await db.query<Staff>(`SELECT ${staffFields} FROM recruitment.staff WHERE id = $1`, [actor.id])).rows[0];
      if (currentActor?.state !== 'active' || currentActor.role !== 'owner') throw rejectAccess();
      const existing = (await db.query<Staff>(`SELECT ${staffFields} FROM recruitment.staff WHERE id = $1`, [id])).rows[0];
      if (!existing) throw new AuthFailure(404, 'NOT_FOUND', 'Staff account not found.');
      if (existing.state === 'invited' && state === 'active') throw new AuthFailure(409, 'INVITATION_REQUIRED', 'The invitation must be accepted first.');
      if (existing.role === 'owner' && existing.state === 'active' && ((role && role !== 'owner') || state === 'inactive')) {
        const { rows } = await db.query<{active: boolean}>(`
          SELECT EXISTS (SELECT 1 FROM recruitment.staff WHERE role = 'owner' AND state = 'active' AND id <> $1) AS active
        `, [id]);
        if (!rows[0]?.active) throw new AuthFailure(409, 'OWNER_REQUIRED', 'At least one active owner is required.');
      }
      const result = await db.query<Staff>(`
        UPDATE recruitment.staff SET role = coalesce($2, role), state = coalesce($3, state), updated_at = now()
        WHERE id = $1 RETURNING ${staffFields}
      `, [id, role ?? null, state ?? null]);
      await db.query(`
        UPDATE recruitment.staff_sessions SET revoked_at = now(), encrypted_provider_tokens = NULL
        WHERE staff_id = $1 AND revoked_at IS NULL
      `, [id]);
      await db.query('COMMIT');
      return result.rows[0]!;
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
  }

  async function revokeStaff(staffId: string) {
    await auth.query(`
      UPDATE recruitment.staff_sessions SET revoked_at = now(), encrypted_provider_tokens = NULL
      WHERE staff_id = $1 AND revoked_at IS NULL
    `, [staffId]);
  }

  async function consumeRecovery(identifier: string, generation: string) {
    const result = await auth.query(`
      UPDATE recruitment.staff_sessions SET revoked_at = now(), encrypted_provider_tokens = NULL
      WHERE session_identifier = $1 AND id = $2 AND stage = 'recovery'
        AND revoked_at IS NULL AND absolute_expires_at > now()
    `, [digest(identifier), generation]);
    if (result.rowCount !== 1) throw rejectLogin();
  }

  return { find, audit, throttle, dashboard, listStaff, addInvite, activateInvite, changeStaff, revokeStaff, consumeRecovery };
}

export const staffRecord = (row: Staff) => ({
  id: row.id, displayName: row.display_name, email: row.email, role: row.role, status: row.state,
});

export type Access = ReturnType<typeof createAccess>;
