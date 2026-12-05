export class StaffApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  const response = await fetch('/api/v1' + path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
  });
  if (response.status === 204) return undefined;
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const result = isJson ? await response.json() : undefined;
  if (!response.ok || !isJson) {
    throw new StaffApiError(
      response.status, result?.error?.code,
      result?.error?.message ?? 'The local staff service is unavailable.',
    );
  }
  return result;
}

async function change(path, body = {}, method = 'POST') {
  const { token } = await request('/auth/csrf');
  return request(path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
    body: JSON.stringify(body),
  });
}

function consoleSession(session) {
  return {
    ...session,
    id: session.staffId,
    name: session.displayName,
    mfaVerified: true,
    recentMfaAt: session.recentMfaUntil
      ? new Date(Date.parse(session.recentMfaUntil) - 300_000).toISOString()
      : null,
  };
}

async function verifyFactor(factorId, code) {
  const { challengeId } = await change('/auth/mfa/challenge', { factorId });
  return consoleSession(await change('/auth/mfa/verify', { factorId, challengeId, code }));
}

export const staffApi = {
  login: (identifier, password) => change('/auth/login', { identifier, password }),
  enroll: () => change('/auth/mfa/enroll'),
  verify: verifyFactor,
  async stepUp(code) {
    const { factors } = await request('/auth/mfa/factors');
    if (!factors[0]) throw new StaffApiError(403, 'MFA_REQUIRED', 'No verified authenticator is available.');
    return verifyFactor(factors[0].id, code);
  },
  async session() { return consoleSession(await request('/auth/session')); },
  logout: () => change('/auth/logout'),
  dashboard: () => request('/admin/dashboard'),
  staff: cursor => request('/admin/staff' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : '')),
  invite: input => change('/admin/staff/invitations', input),
  updateStaff: (id, input) => change('/admin/staff/' + encodeURIComponent(id), input, 'PATCH'),
  requestRecovery: identifier => change('/auth/recovery/request', { email: identifier }),
  exchangeRecovery: code => change('/auth/recovery/exchange', { code }),
  resetPassword: newPassword => change('/auth/recovery/complete', { newPassword }),
  acceptInvitation: (code, newPassword) => change('/auth/invitations/accept', { code, newPassword }),
};
