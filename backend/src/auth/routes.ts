import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import cookie from '@fastify/cookie';
import session from '@fastify/session';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import pg from 'pg';
import { z } from 'zod';
import { AuthFailure, createAccess, hasPermission, permissions, rejectAccess, rejectLogin, rejectProvider, roles, staffRecord } from './access.js';
import type { Permission, Staff } from './access.js';
import { secureStaffCookie, staffCookie } from './config.js';
import type { AuthConfig } from './config.js';
import { localHttp, requestOrigin } from '../web-profile.js';
import type { WebProfile } from '../web-profile.js';
import type { ApprovedOpener } from '../intake/storage.js';
import { createProvider, isProviderUnavailable } from './provider.js';
import { authorizedSessionMs, createSessionStore, newCsrf, shortSessionMs } from './session-store.js';
import type { StaffSession } from './session-store.js';
import { registerRecruitmentRoutes } from '../recruitment/routes.js';
import { registerEmployerRoutes } from '../recruitment/employer-routes.js';
import { registerPrivacyAdminRoutes } from '../privacy/admin-routes.js';
import { registerInsightRoutes } from '../recruitment/insight-routes.js';
import { localMail } from '../mail.js';
import type { HostedMail } from '../mail.js';

const loginIdentifier = z.string().trim().toLowerCase().max(254).pipe(z.union([
  z.email(), z.string().regex(/^[a-z0-9][a-z0-9._-]{2,79}$/),
]));
const emailAddress = z.string().trim().toLowerCase().max(254).pipe(z.email());
const credential = z.strictObject({ identifier: loginIdentifier, password: z.string().min(1).max(256) });
const factor = z.strictObject({ factorId: z.uuid() });
const verifyFactor = factor.extend({ challengeId: z.uuid(), code: z.string().regex(/^[0-9]{6}$/) });
const password = z.string().min(12).max(256);
const proof = z.string().min(20).max(256);
const statuses = z.enum(['active', 'inactive']);
const manage = { config: { rateLimit: { max: 12, timeWindow: '1 minute' } } };
const accepted = { message: 'Your request was received.' };

function data<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) throw new AuthFailure(400, 'INVALID_REQUEST', 'Check the submitted fields.');
  return result.data;
}

function sessionDto(staff: Staff, state: StaffSession) {
  return {
    staffId: staff.id, displayName: staff.display_name, email: staff.email,
    role: staff.role, permissions: permissions[staff.role],
    expiresAt: new Date(state.expiresAt).toISOString(),
    recentMfaUntil: state.recentMfaAt ? new Date(state.recentMfaAt + 5 * 60_000).toISOString() : null,
  };
}

export async function registerStaffRoutes(api: FastifyInstance, config: AuthConfig, candidateRetentionDays = 30,
  web: WebProfile = localHttp, resumeRoot?: string, openResume?: ApprovedOpener, mail?: HostedMail) {
  const authPool = new pg.Pool({ connectionString: config.DATABASE_URL_AUTH, max: 4, connectionTimeoutMillis: 1500, statement_timeout: 3000 });
  const adminPool = new pg.Pool({ connectionString: config.DATABASE_URL_ADMIN, max: 3, connectionTimeoutMillis: 1500, statement_timeout: 3000 });
  const auditPool = config.DATABASE_URL_AUDIT_READ ? new pg.Pool({
    connectionString: config.DATABASE_URL_AUDIT_READ, max: 2, connectionTimeoutMillis: 1500, statement_timeout: 3000,
  }) : undefined;
  for (const pool of [authPool, adminPool]) pool.on('error', () => api.log.warn('idle staff database connection failed'));
  auditPool?.on('error', () => api.log.warn('idle audit database connection failed'));
  api.addHook('onClose', async () => { await Promise.all([authPool.end(), adminPool.end(), auditPool?.end()]); });
  const access = createAccess(authPool, adminPool, config.SESSION_SIGNING_SECRET);
  const provider = createProvider(config);
  const inbox = mail?.transport ?? localMail();

  const cookieName = web.secure ? secureStaffCookie : web.staffCookieName ?? staffCookie;
  const cookieOptions = { path: '/', secure: web.secure, httpOnly: true, sameSite: 'lax' } as const;
  await api.register(cookie);
  await api.register(session, {
    secret: config.SESSION_SIGNING_SECRET,
    cookieName, cookie: cookieOptions,
    rolling: false, saveUninitialized: false, idGenerator: () => randomUUID(),
    store: createSessionStore(authPool, config.SESSION_ENCRYPTION_KEY),
  });

  if (web.secure) {
    api.addHook('onSend', async (_request, reply, payload) => {
      const header = reply.getHeader('Set-Cookie');
      if (typeof header !== 'string' && !Array.isArray(header)) return payload;
      const values = [header].flat();
      const prefix = cookieName + '=;';
      if (!values.some(value => value.startsWith(prefix))) return payload;
      // The session plugin clears invalid sessions without copying the Secure attribute.
      const expired = api.serializeCookie(cookieName, '', { ...cookieOptions, maxAge: 0, expires: new Date(0) });
      reply.removeHeader('Set-Cookie');
      reply.header('Set-Cookie', values.map(value => value.startsWith(prefix) ? expired : value));
      return payload;
    });
  }

  api.addHook('onRequest', async (request) => {
    const origin = requestOrigin(request, web);
    if (!origin) throw rejectAccess();
    if (request.method !== 'GET' && request.headers.origin !== origin) {
      throw new AuthFailure(403, 'ORIGIN_FORBIDDEN', 'The request origin is not allowed.');
    }
  });

  api.addHook('preHandler', async (request) => {
    if (request.method === 'GET') return;
    const provided = request.headers['x-csrf-token'];
    const expected = request.session.get('staffAuth')?.csrf;
    if (!expected || typeof provided !== 'string' || !/^[a-zA-Z0-9_-]{43}$/.test(provided)
      || !timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) {
      throw new AuthFailure(403, 'CSRF_FORBIDDEN', 'Refresh the page and try again.');
    }
  });

  const preAuth = () => ({ stage: 'pre_auth' as const, csrf: newCsrf(), expiresAt: Date.now() + shortSessionMs });

  function setSession(request: FastifyRequest, state: StaffSession) {
    request.session.options({ expires: new Date(state.expiresAt) });
    request.session.set('staffAuth', state);
  }

  async function rotate(request: FastifyRequest, state: Omit<StaffSession, 'csrf'>) {
    const updated = { ...state, csrf: newCsrf() };
    setSession(request, updated);
    await request.session.regenerate(['staffAuth']);
    return updated;
  }

  async function verifyToken(token: string) {
    try { return await provider.claims(token); } catch { throw rejectLogin(); }
  }

  async function current(request: FastifyRequest, stages: StaffSession['stage'][]) {
    const state = request.session.get('staffAuth');
    if (!state?.provider || !state.staffId || state.expiresAt <= Date.now() || !stages.includes(state.stage)) throw rejectLogin();
    const claims = await verifyToken(state.provider.access_token);
    const staff = await access.find('provider', claims.sub);
    if (!staff || staff.state !== 'active' || staff.id !== state.staffId) throw rejectLogin();
    if (state.stage === 'authorized' && (claims.aal !== 'aal2' || !state.recentMfaAt)) throw rejectLogin();
    return { staff, state, providerSession: state.provider };
  }

  async function permit(request: FastifyRequest, action: Permission, fresh = false) {
    const verified = await current(request, ['authorized']);
    if (!hasPermission(verified.staff.role, action)) {
      await access.audit(request.id, 'authorization.denied', verified.staff.id, undefined, true);
      throw rejectAccess();
    }
    if (fresh && Date.now() - (verified.state.recentMfaAt ?? 0) >= 5 * 60_000) {
      throw new AuthFailure(403, 'RECENT_MFA_REQUIRED', 'Verify your authenticator again to continue.');
    }
    return verified;
  }

  async function mailProof(staff: Staff, reason: 'invite' | 'recover', origin: string) {
    const result = await provider.admin().generateLink({ type: 'recovery', email: staff.email });
    if (result.error || result.data.user?.id !== staff.provider_user_id || !result.data.properties?.hashed_token) throw rejectProvider();
    const url = new URL('/admin/login', origin);
    url.hash = new URLSearchParams({ flow: reason, proof: result.data.properties.hashed_token }).toString();
    const delivery = await inbox.sendMail({
      from: mail?.from ?? 'ProStaffino Local <access@prostaffino.test>',
      to: mail?.testRecipient ?? { name: staff.display_name, address: staff.email },
      subject: reason === 'invite' ? 'Set up your ProStaffino staff account' : 'Reset your ProStaffino staff password',
      text: 'Open this one-time link within ten minutes:\n\n' + url.href,
    });
    if (!delivery.accepted.length) throw rejectProvider();
  }

  api.get('/auth/csrf', async (request) => {
    const state = request.session.get('staffAuth') ?? preAuth();
    if (!request.session.get('staffAuth')) setSession(request, state);
    return { token: state.csrf };
  });

  api.post('/auth/login', manage, async (request) => {
    const input = data(credential, request.body);
    const staff = await access.find('login', input.identifier);
    await access.throttle('staff-login', staff?.id ?? input.identifier, 8);
    const email = staff?.email ?? (input.identifier.includes('@') ? input.identifier : 'unrecognized@prostaffino.test');
    const result = await provider.client().signInWithPassword({ email, password: input.password });
    if (result.error && isProviderUnavailable(result.error)) throw rejectProvider();
    const authenticated = result.data.session;
    if (!authenticated || !staff || staff.state !== 'active') {
      if (authenticated) await provider.admin().signOut(authenticated.access_token, 'local');
      await access.audit(request.id, 'login.denied', undefined, undefined, true);
      throw rejectLogin();
    }

    const claims = await verifyToken(authenticated.access_token);
    if (claims.sub !== staff.provider_user_id) throw rejectLogin();
    const factors = await provider.client(authenticated).mfa.listFactors();
    if (factors.error) throw rejectProvider();
    await rotate(request, {
      stage: 'mfa', staffId: staff.id, provider: authenticated,
      expiresAt: Math.min(claims.exp * 1000 - 1000, Date.now() + shortSessionMs),
    });
    await access.audit(request.id, 'login.password_verified', staff.id);
    return {
      stage: factors.data.totp.length ? 'mfa_required' : 'mfa_enrollment_required',
      factors: factors.data.totp.map(({ id }) => ({ id, type: 'totp' })),
    };
  });

  api.post('/auth/mfa/enroll', manage, async (request) => {
    const { staff, providerSession } = await current(request, ['mfa']);
    await access.throttle('staff-enrollment', staff.id, 10);
    const client = provider.client(providerSession);
    const factors = await client.mfa.listFactors();
    if (factors.error) throw rejectProvider();
    if (factors.data.totp.length) throw rejectAccess();
    for (const previous of factors.data.all.filter(item => item.factor_type === 'totp' && item.status === 'unverified')) {
      const discarded = await client.mfa.unenroll({ factorId: previous.id });
      if (discarded.error) throw rejectProvider();
    }
    const result = await client.mfa.enroll({ factorType: 'totp', issuer: 'ProStaffino', friendlyName: 'Staff authenticator' });
    if (result.error) throw rejectProvider();
    return { factorId: result.data.id, provisioningUri: result.data.totp.uri, qr: result.data.totp.qr_code };
  });

  api.post('/auth/mfa/challenge', manage, async (request) => {
    const input = data(factor, request.body);
    const { staff, providerSession } = await current(request, ['mfa', 'authorized']);
    await access.throttle('staff-challenge', staff.id, 10);
    const result = await provider.client(providerSession).mfa.challenge(input);
    if (result.error) {
      if (isProviderUnavailable(result.error)) throw rejectProvider();
      throw rejectLogin();
    }
    return { challengeId: result.data.id, expiresAt: new Date(result.data.expires_at * 1000).toISOString() };
  });

  api.post('/auth/mfa/verify', manage, async (request) => {
    const input = data(verifyFactor, request.body);
    const { staff, providerSession } = await current(request, ['mfa', 'authorized']);
    await access.throttle('staff-mfa', staff.id, 8);
    const result = await provider.client(providerSession).mfa.verify(input);
    if (result.error) {
      if (isProviderUnavailable(result.error)) throw rejectProvider();
      await access.audit(request.id, 'mfa.denied', staff.id, undefined, true);
      throw new AuthFailure(401, 'INVALID_MFA', 'The authenticator code could not be verified.');
    }
    const claims = await verifyToken(result.data.access_token);
    if (claims.sub !== staff.provider_user_id || claims.aal !== 'aal2') throw rejectLogin();
    const updatedStaff = await access.find('provider', claims.sub);
    if (updatedStaff?.state !== 'active') throw rejectLogin();
    const state = await rotate(request, {
      stage: 'authorized', staffId: staff.id, provider: { ...result.data, expires_at: claims.exp },
      expiresAt: Math.min(claims.exp * 1000 - 1000, Date.now() + authorizedSessionMs), recentMfaAt: Date.now(),
    });
    await access.audit(request.id, 'login.mfa_verified', staff.id);
    return sessionDto(updatedStaff, state);
  });

  api.get('/auth/session', async (request) => {
    const { staff, state } = await current(request, ['authorized']);
    return sessionDto(staff, state);
  });

  api.get('/auth/mfa/factors', manage, async (request) => {
    const { providerSession } = await current(request, ['authorized']);
    const result = await provider.client(providerSession).mfa.listFactors();
    if (result.error) throw rejectProvider();
    return { factors: result.data.totp.map(({ id }) => ({ id, type: 'totp' })) };
  });

  api.post('/auth/logout', manage, async (request, reply) => {
    const state = request.session.get('staffAuth');
    await request.session.destroy();
    reply.clearCookie(cookieName, cookieOptions);
    if (state?.provider) {
      const result = await provider.admin().signOut(state.provider.access_token, 'local');
      if (result.error) request.log.warn('provider sign-out could not be confirmed');
    }
    if (state?.staffId) await access.audit(request.id, 'logout', state.staffId);
    return reply.code(204).send();
  });

  api.post('/auth/recovery/request', manage, async (request, reply) => {
    const { email } = data(z.strictObject({ email: loginIdentifier }), request.body);
    const staff = await access.find('login', email);
    await access.throttle('staff-recovery', staff?.id ?? email, 4);
    if (staff?.state === 'active') {
      try {
        await mailProof(staff, 'recover', request.headers.origin!);
        await access.audit(request.id, 'recovery.requested', staff.id);
      } catch {
        request.log.warn('local recovery delivery did not complete');
      }
    }
    return reply.code(202).send(accepted);
  });

  api.post('/auth/recovery/exchange', manage, async (request) => {
    const { code } = data(z.strictObject({ code: proof }), request.body);
    const result = await provider.client().verifyOtp({ type: 'recovery', token_hash: code });
    const providerSession = result.data.session;
    if (result.error || !providerSession) throw rejectLogin();
    const claims = await verifyToken(providerSession.access_token);
    const staff = await access.find('provider', claims.sub);
    if (staff?.state !== 'active') throw rejectAccess();
    await rotate(request, {
      stage: 'recovery', staffId: staff.id, provider: providerSession,
      expiresAt: Math.min(claims.exp * 1000 - 1000, Date.now() + shortSessionMs),
    });
    return { stage: 'recovery_required' };
  });

  api.post('/auth/recovery/complete', manage, async (request, reply) => {
    const input = data(z.strictObject({ newPassword: password }), request.body);
    const { staff, providerSession } = await current(request, ['recovery']);
    await access.consumeRecovery(request.session.sessionStoreId, request.session.sessionId);
    await request.session.destroy();
    await access.revokeStaff(staff.id);
    const result = await provider.admin().updateUserById(staff.provider_user_id, { password: input.newPassword });
    if (result.error) throw new AuthFailure(400, 'PASSWORD_REJECTED', 'The password reset did not complete. Request another link.');
    await provider.admin().signOut(providerSession.access_token, 'global');
    await access.audit(request.id, 'recovery.completed', staff.id);
    reply.clearCookie(cookieName, cookieOptions);
    return reply.code(204).send();
  });

  api.post('/auth/invitations/accept', manage, async (request, reply) => {
    const input = data(z.strictObject({ code: proof, newPassword: password }), request.body);
    const result = await provider.client().verifyOtp({ type: 'recovery', token_hash: input.code });
    const providerSession = result.data.session;
    if (result.error || !providerSession) throw rejectLogin();
    const claims = await verifyToken(providerSession.access_token);
    const staff = await access.find('provider', claims.sub);
    if (staff?.state !== 'invited') throw rejectAccess();
    const changed = await provider.admin().updateUserById(staff.provider_user_id, { password: input.newPassword });
    if (changed.error) throw rejectProvider();
    await access.activateInvite(staff);
    await provider.admin().signOut(providerSession.access_token, 'global');
    await access.audit(request.id, 'invitation.accepted', staff.id);
    return reply.code(204).send();
  });

  registerRecruitmentRoutes(api, adminPool, config.SESSION_SIGNING_SECRET, permit, access.throttle, resumeRoot, openResume);
  registerEmployerRoutes(api, adminPool, config.SESSION_SIGNING_SECRET, permit);
  registerPrivacyAdminRoutes(api, adminPool, auditPool, config.SESSION_SIGNING_SECRET, candidateRetentionDays, permit);
  registerInsightRoutes(api, adminPool, permit);

  api.get('/admin/dashboard', async (request) => {
    const { staff } = await permit(request, 'overview:read');
    return access.dashboard(staff);
  });

  api.get('/admin/staff', manage, async (request) => {
    await permit(request, 'staff:manage', true);
    const { cursor, limit } = data(z.strictObject({
      cursor: z.uuid().optional(), limit: z.coerce.number().int().min(1).max(100).optional(),
    }), request.query);
    return access.listStaff(cursor, limit);
  });

  api.post('/admin/staff/invitations', manage, async (request, reply) => {
    const { staff } = await permit(request, 'staff:manage', true);
    const input = data(z.strictObject({ email: emailAddress, displayName: z.string().trim().min(2).max(120), role: z.enum(roles) }), request.body);
    let invited = await access.find('login', input.email);
    if (invited && (invited.state !== 'invited' || invited.role !== input.role)) {
      throw new AuthFailure(409, 'STAFF_EXISTS', 'A staff account already exists for this address.');
    }
    if (!invited) {
      const created = await provider.admin().createUser({
        email: input.email, email_confirm: true, password: randomBytes(32).toString('base64url'),
      });
      if (created.error) throw rejectProvider();
      const providerId = created.data.user.id;
      try {
        invited = await access.addInvite(staff, input.email, input.displayName, input.role, providerId);
      } catch (error) {
        const saved = await access.find('provider', providerId);
        if (!saved) await provider.admin().deleteUser(providerId);
        throw error;
      }
    }
    if (!invited) throw rejectProvider();
    await mailProof(invited, 'invite', request.headers.origin!);
    await access.audit(request.id, 'staff.invited', staff.id, invited.id);
    return reply.code(202).send(accepted);
  });

  api.patch('/admin/staff/:staffId', manage, async (request) => {
    const { staff } = await permit(request, 'staff:manage', true);
    const { staffId } = data(z.strictObject({ staffId: z.uuid() }), request.params);
    const update = data(z.strictObject({ role: z.enum(roles).optional(), status: statuses.optional() })
      .refine(input => Boolean(input.role || input.status)), request.body);
    const changed = await access.changeStaff(staff, staffId, update.role, update.status);
    await access.audit(request.id, 'staff.access_changed', staff.id, changed.id);
    return staffRecord(changed);
  });
}
