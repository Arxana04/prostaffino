import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Lightweight in-memory storage & window shims for Node test execution
function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    }
  };
}

globalThis.localStorage = createMemoryStorage();
globalThis.sessionStorage = createMemoryStorage();
if (!globalThis.window) {
  globalThis.window = { innerWidth: 1280, dispatchEvent() {} };
}

// Simulated /api/v1/auth/* backend harness matching src/services/staffApi.js contract
const MOCK_STAFF = {
  'owner@prostaffino.com': {
    staffId: 'staff-owner-1',
    displayName: 'Arjun Menon',
    role: 'owner',
    permissions: ['prototype:manage', 'staff:manage'],
    password: 'ProStaffino@2026',
    totp: '123456'
  },
  'admin@prostaffino.com': {
    staffId: 'staff-admin-1',
    displayName: 'Meera Nair',
    role: 'admin',
    permissions: ['prototype:manage', 'staff:manage'],
    password: 'ProStaffino@2026',
    totp: '123456'
  },
  'recruiter@prostaffino.com': {
    staffId: 'staff-recruiter-1',
    displayName: 'Kavya Iyer',
    role: 'recruiter',
    permissions: ['prototype:manage'],
    password: 'ProStaffino@2026',
    totp: '123456'
  }
};

let serverSession = null;
let pendingStaff = null;

globalThis.fetch = async (url, init = {}) => {
  const path = String(url).replace(/^\/api\/v1/, '');
  const body = init.body ? JSON.parse(init.body) : {};
  const jsonResponse = (status, data) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { 'content-type': 'application/json' }
    });

  if (path === '/auth/csrf') {
    return jsonResponse(200, { token: 'csrf-test-token' });
  }
  if (path === '/auth/login') {
    const staff = MOCK_STAFF[String(body.identifier || '').toLowerCase()];
    if (!staff || staff.password !== body.password) {
      return jsonResponse(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid credentials.' } });
    }
    pendingStaff = staff;
    return jsonResponse(200, { stage: 'mfa_required', factors: [{ id: `fac-${staff.staffId}` }] });
  }
  if (path === '/auth/mfa/challenge') {
    return jsonResponse(200, { challengeId: 'ch-test-1' });
  }
  if (path === '/auth/mfa/factors') {
    if (!serverSession) {
      return jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'No active session.' } });
    }
    return jsonResponse(200, { factors: [{ id: `fac-${serverSession.staffId}` }] });
  }
  if (path === '/auth/mfa/verify') {
    const active = pendingStaff || Object.values(MOCK_STAFF).find((s) => s.staffId === serverSession?.staffId);
    if (!active || body.code !== active.totp) {
      return jsonResponse(401, { error: { code: 'INVALID_MFA', message: 'Invalid authenticator code.' } });
    }
    serverSession = {
      staffId: active.staffId,
      role: active.role,
      displayName: active.displayName,
      permissions: active.permissions,
      recentMfaUntil: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      expiresAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString()
    };
    pendingStaff = null;
    return jsonResponse(200, serverSession);
  }
  if (path === '/auth/session') {
    if (!serverSession) {
      return jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Authentication is required.' } });
    }
    return jsonResponse(200, serverSession);
  }
  if (path === '/auth/logout') {
    serverSession = null;
    pendingStaff = null;
    return new Response(null, { status: 204 });
  }
  return jsonResponse(404, { error: { code: 'NOT_FOUND', message: `Unhandled test route ${path}` } });
};

const { adminApi, publicApi, escapeCsvCell } = await import('../src/services/adminApi.js');
const { staffApi } = await import('../src/services/staffApi.js');
const { resetStore, loadStore } = await import('../src/data/platformStore.js');
const { sanitizeAnalyticsPayload, trackAnalyticsEvent, getRecordedAnonymousEvents } = await import(
  '../src/services/analyticsClient.js'
);

async function signIn(identifier, password = 'ProStaffino@2026', totp = '123456') {
  const login = await staffApi.login(identifier, password);
  return staffApi.verify(login.factors[0].id, totp);
}

beforeEach(() => {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();
  serverSession = null;
  pendingStaff = null;
  resetStore();
});

test('Authentication rejects invalid credentials, wrong MFA, unauthenticated and unverified/missing permission sessions', async () => {
  await assert.rejects(
    () => staffApi.login('owner@prostaffino.com', 'wrong-pass'),
    (err) => err.status === 401 && err.code === 'INVALID_CREDENTIALS'
  );

  const login = await staffApi.login('owner@prostaffino.com', 'ProStaffino@2026');
  await assert.rejects(
    () => staffApi.verify(login.factors[0].id, '000000'),
    (err) => err.status === 401 && err.code === 'INVALID_MFA'
  );

  await assert.rejects(
    () => adminApi.getOverview(null),
    (err) => err.status === 401 && err.code === 'UNAUTHORIZED'
  );
  await assert.rejects(
    () => adminApi.listCandidates(null),
    (err) => err.status === 401 && err.code === 'UNAUTHORIZED'
  );
  await assert.rejects(
    () => adminApi.exportCandidatesCsv(null),
    (err) => err.status === 401 && err.code === 'UNAUTHORIZED'
  );
  await assert.rejects(
    () => adminApi.deleteCandidate(null, 'cand-101'),
    (err) => err.status === 401 && err.code === 'UNAUTHORIZED'
  );
  await assert.rejects(
    () => adminApi.saveJob(null, { title: 'Test' }),
    (err) => err.status === 401 && err.code === 'UNAUTHORIZED'
  );

  // Server session lacking prototype:manage permission is blocked with 403 MFA_REQUIRED
  serverSession = {
    staffId: 'staff-owner-1',
    role: 'owner',
    displayName: 'Arjun Menon',
    permissions: [],
    recentMfaUntil: new Date(Date.now() + 60_000).toISOString()
  };
  await assert.rejects(
    () => adminApi.listCandidates({ id: 'staff-owner-1' }),
    (err) => err.status === 403 && err.code === 'MFA_REQUIRED'
  );
});

test('Recruiter role is scoped to assigned candidates and blocked from admin/owner operations', async () => {
  const recruiterSession = await signIn('recruiter@prostaffino.com');

  const { items } = await adminApi.listCandidates(recruiterSession, { pageSize: 50 });
  assert.ok(items.length > 0);
  assert.ok(items.every((c) => c.assignedToStaffId === 'staff-recruiter-1'));
  assert.equal(items.some((c) => c.id === 'cand-104'), false);

  const apps = await adminApi.listPipelineApplications(recruiterSession);
  const assignedApp = apps.find((a) => a.candidateId === 'cand-101');
  assert.ok(assignedApp);
  await adminApi.transitionApplicationStatus(recruiterSession, assignedApp.id, 'Interview');

  await assert.rejects(
    () => adminApi.getSignedResumeDownload(recruiterSession, 'cand-104', 'res-104'),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => adminApi.saveJob(recruiterSession, { title: 'Unauthorized Job' }),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => adminApi.setJobVisibility(recruiterSession, 'pos-ar-caller', 'hidden'),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => adminApi.listCorporateEnquiries(recruiterSession),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => adminApi.bulkUpdateApplicationStatus(recruiterSession, ['cand-101'], 'Shortlisted'),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => adminApi.exportCandidatesCsv(recruiterSession),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => adminApi.deleteCandidate(recruiterSession, 'cand-101'),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => adminApi.updateRetentionPolicy(recruiterSession, { candidateRetentionDays: 180 }),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
});

test('Admin role can manage jobs, enquiries, and bulk updates, but cannot export CSV, purge candidates, or alter retention', async () => {
  const adminSession = await signIn('admin@prostaffino.com');

  const created = await adminApi.saveJob(adminSession, {
    title: 'Senior Claims Analyst',
    department: 'RCM Operations',
    visibility: 'published'
  });
  assert.equal(created.title, 'Senior Claims Analyst');

  const enquiries = await adminApi.listCorporateEnquiries(adminSession);
  assert.ok(enquiries.length > 0);

  const bulkResult = await adminApi.bulkUpdateApplicationStatus(adminSession, ['cand-101'], 'Interview');
  assert.ok(bulkResult.updatedCount >= 1);

  await assert.rejects(
    () => adminApi.exportCandidatesCsv(adminSession),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => adminApi.deleteCandidate(adminSession, 'cand-101'),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => adminApi.updateRetentionPolicy(adminSession, { candidateRetentionDays: 180 }),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  );
});

test('Owner step-up MFA, CSV formula neutralization, preservation holds, and retention policy audit trail', async () => {
  const ownerSession = await signIn('owner@prostaffino.com');

  // Expire server-side recentMfaUntil
  serverSession.recentMfaUntil = new Date(Date.now() - 60_000).toISOString();

  await assert.rejects(
    () => adminApi.exportCandidatesCsv(ownerSession),
    (err) => err.status === 403 && err.code === 'RECENT_MFA_REQUIRED'
  );
  await assert.rejects(
    () => adminApi.deleteCandidate(ownerSession, 'cand-106'),
    (err) => err.status === 403 && err.code === 'RECENT_MFA_REQUIRED'
  );
  await assert.rejects(
    () => adminApi.updateRetentionPolicy(ownerSession, { candidateRetentionDays: 240 }),
    (err) => err.status === 403 && err.code === 'RECENT_MFA_REQUIRED'
  );

  // Step up MFA refreshes serverSession.recentMfaUntil
  const freshOwner = await staffApi.stepUp('123456');

  // Formula escaping check
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), '"\'=SUM(A1:A2)"');
  assert.equal(escapeCsvCell('+CMD()'), '"\'+CMD()"');
  assert.equal(escapeCsvCell('@evil'), '"\'@evil"');

  const csvExport = await adminApi.exportCandidatesCsv(freshOwner);
  assert.ok(csvExport.rowCount >= 10);
  assert.match(csvExport.content, /"Candidate ID","Full Name","Email"/);
  assert.match(csvExport.content, /"'\+91 98451 11204"/);

  // Preservation hold blocks purge, clearing it allows purge
  const futureHold = new Date(Date.now() + 7 * 86400000).toISOString();
  await adminApi.setCandidateHold(freshOwner, 'cand-106', futureHold);
  await assert.rejects(
    () => adminApi.deleteCandidate(freshOwner, 'cand-106'),
    (err) => err.status === 409 && err.code === 'PRESERVATION_HOLD'
  );

  await adminApi.setCandidateHold(freshOwner, 'cand-106', null);
  const delRes = await adminApi.deleteCandidate(freshOwner, 'cand-106');
  assert.equal(delRes.deleted, true);

  // Retention update increments version & writes audit log
  const prevVersion = loadStore().retention.version;
  const updatedRetention = await adminApi.updateRetentionPolicy(freshOwner, {
    candidateRetentionDays: 540
  });
  assert.equal(updatedRetention.version, prevVersion + 1);
  assert.equal(updatedRetention.candidateRetentionDays, 540);
  assert.ok(
    loadStore().auditLogs.some((log) => log.action === 'UPDATE_RETENTION_POLICY' && log.outcome === 'success')
  );
});

test('Malware scan enforcement blocks unapproved resumes and records denied audit logs', async () => {
  const ownerSession = await signIn('owner@prostaffino.com');

  const clean = await adminApi.getSignedResumeDownload(ownerSession, 'cand-101', 'res-101');
  assert.equal(clean.fileName, 'Aarav_Kulkarni_RCM_CV.pdf');
  assert.ok(clean.ttlSeconds > 0);
  assert.match(clean.signedUrl, /token=r2sig_res-101_/);

  await assert.rejects(
    () => adminApi.getSignedResumeDownload(ownerSession, 'cand-106', 'res-106'),
    (err) => err.status === 422 && err.code === 'SCAN_NOT_CLEAN'
  );

  await assert.rejects(
    () => adminApi.getSignedResumeDownload(ownerSession, 'cand-108', 'res-108'),
    (err) => err.status === 422 && err.code === 'SCAN_NOT_CLEAN'
  );

  const logs = loadStore().auditLogs;
  assert.ok(logs.some((l) => l.action === 'DOWNLOAD_RESUME_BLOCKED' && l.resourceId === 'res-106' && l.outcome === 'denied'));
  assert.ok(logs.some((l) => l.action === 'DOWNLOAD_RESUME_BLOCKED' && l.resourceId === 'res-108' && l.outcome === 'denied'));
});

test('Closing a job position removes it from public API while preserving existing applications', async () => {
  const ownerSession = await signIn('owner@prostaffino.com');
  const beforeApps = loadStore().applications.filter((a) => a.positionId === 'pos-ar-caller');
  assert.ok(beforeApps.length > 0);

  await adminApi.setJobVisibility(ownerSession, 'pos-ar-caller', 'closed');

  const publicJobs = await publicApi.getPublishedJobs();
  assert.equal(publicJobs.some((j) => j.id === 'pos-ar-caller'), false);

  const afterApps = loadStore().applications.filter((a) => a.positionId === 'pos-ar-caller');
  assert.equal(afterApps.length, beforeApps.length);
});

test('Zero-PII analytics client strips PII keys/patterns and rejects disallowed event names', () => {
  assert.throws(() => sanitizeAnalyticsPayload('candidate_raw_dump', {}), /Disallowed analytics event/);

  const sanitized = sanitizeAnalyticsPayload('form_submitted', {
    positionTitle: 'AR Caller',
    fullName: 'Aarav Kulkarni',
    email: 'aarav@example.org',
    phone: '+91 98451 11204',
    resumeFile: 'cv.pdf',
    sneakyFieldEmailValue: 'person@domain.com',
    sneakyFieldPhoneValue: '+1 555 234 5678',
    step: 'completed'
  });

  assert.equal(sanitized.props.positionTitle, 'AR Caller');
  assert.equal(sanitized.props.step, 'completed');
  assert.equal('fullName' in sanitized.props, false);
  assert.equal('email' in sanitized.props, false);
  assert.equal('phone' in sanitized.props, false);
  assert.equal('resumeFile' in sanitized.props, false);
  assert.equal('sneakyFieldEmailValue' in sanitized.props, false);
  assert.equal('sneakyFieldPhoneValue' in sanitized.props, false);

  const requests = [];
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return new Response(null, { status: 204 });
  };
  try {
    trackAnalyticsEvent('cta_click', { label: 'Apply Now', email: 'leak@example.com' });
    trackAnalyticsEvent('page_view', { page: '/apply?private=value' });
    trackAnalyticsEvent('candidate_raw_dump', {});
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, '/api/v1/public/website-metrics');
    assert.equal(requests[0].options.credentials, 'omit');
    assert.deepEqual(JSON.parse(requests[0].options.body), { event: 'cta_click', context: 'site' });
    assert.deepEqual(getRecordedAnonymousEvents(), []);
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('Dummy demo preview session serves isolated synthetic data and respects role scoping', async () => {
  const ownerDemo = await staffApi.demoSignIn('owner');
  assert.equal(ownerDemo.demo, true);
  assert.equal(ownerDemo.role, 'owner');
  const overview = await staffApi.insights({});
  assert.equal(overview.candidateCount, 5);
  assert.ok(overview.daily.length > 0);

  const recruiterDemo = await staffApi.demoSignIn('recruiter');
  assert.equal(recruiterDemo.role, 'recruiter');
  const scoped = await staffApi.candidates(null);
  assert.ok(scoped.items.length < 5);

  await staffApi.logout();
  await assert.rejects(() => staffApi.session(), (err) => err.status === 401);
});
