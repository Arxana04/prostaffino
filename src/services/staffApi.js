import {
  clearDemoSession,
  demoStaffHandler,
  isDemoSession,
  startDemoSession,
} from './demoStaffApi.js';

export class StaffApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}, responseType = 'application/json') {
  const response = await fetch('/api/v1' + path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
  });
  if (response.status === 204) return undefined;
  const contentType = response.headers.get('content-type') ?? '';
  const expectedType = Array.isArray(responseType) ? responseType : [responseType];
  if (response.ok && responseType !== 'application/json' && expectedType.includes(contentType.split(';')[0])) {
    return response.blob();
  }
  const isJson = contentType.includes('application/json');
  const result = isJson ? await response.json() : undefined;
  if (!response.ok || !isJson || responseType !== 'application/json') {
    throw new StaffApiError(
      response.status, result?.error?.code,
      result?.error?.message ?? 'The local staff service is unavailable.',
    );
  }
  return result;
}

async function change(path, body = {}, method = 'POST', signal, responseType) {
  const { token } = await request('/auth/csrf', { signal });
  return request(path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
    body: JSON.stringify(body),
    signal,
  }, responseType);
}

const candidatePath = id => '/admin/candidates/' + encodeURIComponent(id);
const applicationPath = id => '/admin/applications/' + encodeURIComponent(id);
const enquiryPath = id => '/admin/enquiries/' + encodeURIComponent(id);
const submissionPath = id => '/admin/client-submissions/' + encodeURIComponent(id);
const requirementPath = id => '/admin/requirements/' + encodeURIComponent(id);

function readPage(path, cursor, signal, filters = {}) {
  const query = new URLSearchParams(filters);
  if (cursor) query.set('cursor', cursor);
  return request(path + (query.size ? '?' + query : ''), { signal });
}

function reportRange({ fromDate, toDate }) {
  return { ...(fromDate ? { fromDate } : {}), ...(toDate ? { toDate } : {}) };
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

function withDemo(name, liveCall) {
  return (...args) => (isDemoSession() ? demoStaffHandler[name](...args) : liveCall(...args));
}

export const staffApi = {
  demoSignIn: async (role = 'owner') => startDemoSession(role),
  login: (identifier, password) => {
    clearDemoSession();
    return change('/auth/login', { identifier, password });
  },
  enroll: () => change('/auth/mfa/enroll'),
  verify: verifyFactor,
  async stepUp(code) {
    if (isDemoSession()) return demoStaffHandler.stepUp(code);
    const { factors } = await request('/auth/mfa/factors');
    if (!factors[0]) throw new StaffApiError(403, 'MFA_REQUIRED', 'No verified authenticator is available.');
    return verifyFactor(factors[0].id, code);
  },
  async session() {
    if (isDemoSession()) return demoStaffHandler.session();
    return consoleSession(await request('/auth/session'));
  },
  logout: () => (isDemoSession() ? demoStaffHandler.logout() : change('/auth/logout')),
  dashboard: withDemo('dashboard', () => request('/admin/dashboard')),
  insights: withDemo('insights', (range, signal) => readPage('/admin/insights', null, signal, reportRange(range))),
  report: withDemo('report', (kind, range, signal) => change('/admin/reports', { kind, ...reportRange(range) }, 'POST', signal)),
  candidateExport: withDemo('candidateExport', ({ fromDate, toDate }, signal) => change('/admin/exports/candidates', {
    ...(fromDate ? { from: fromDate + 'T00:00:00.000Z' } : {}),
    ...(toDate ? { to: toDate + 'T23:59:59.999Z' } : {}),
  }, 'POST', signal, 'text/csv')),
  candidates: withDemo('candidates', (filter, cursor, signal) => filter
    ? change('/admin/candidates/search', { ...filter, ...(cursor ? { cursor } : {}) }, 'POST', signal)
    : readPage('/admin/candidates', cursor, signal)),
  candidate: withDemo('candidate', (id, signal) => request(candidatePath(id), { signal })),
  resumes: withDemo('resumes', (id, cursor, signal) => readPage(candidatePath(id) + '/resumes', cursor, signal)),
  downloadResume: withDemo('downloadResume', (id, resumeId) => request(candidatePath(id) + '/resumes/' + encodeURIComponent(resumeId) + '/download', {}, [
    'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ])),
  candidateNotes: withDemo('candidateNotes', (id, cursor, signal) => readPage(candidatePath(id) + '/notes', cursor, signal)),
  addCandidateNote: withDemo('addCandidateNote', (id, text, requirementId) => change(candidatePath(id) + '/notes', { text, requirementId })),
  pipeline: withDemo('pipeline', (cursor, signal) => readPage('/admin/applications', cursor, signal)),
  applications: withDemo('applications', (candidateId, cursor, signal) => readPage('/admin/applications', cursor, signal, { candidateId })),
  createApplication: withDemo('createApplication', (candidateId, requirementId) => change('/admin/applications', { candidateId, requirementId })),
  updateApplication: withDemo('updateApplication', (id, status, expectedVersion) => change(applicationPath(id), { status, expectedVersion }, 'PATCH')),
  applicationHistory: withDemo('applicationHistory', (id, cursor, signal) => readPage(applicationPath(id) + '/history', cursor, signal)),
  candidateAssignments: withDemo('candidateAssignments', (id, cursor, signal) => readPage(candidatePath(id) + '/assignments', cursor, signal)),
  assignCandidate: withDemo('assignCandidate', (id, staffId) => change(candidatePath(id) + '/assignments', { staffId })),
  unassignCandidate: withDemo('unassignCandidate', (id, staffId) => change(candidatePath(id) + '/assignments/' + encodeURIComponent(staffId), {}, 'DELETE')),
  assignees: withDemo('assignees', (cursor, signal) => readPage('/admin/assignees', cursor, signal)),
  openRequirements: withDemo('openRequirements', (cursor, signal) => readPage('/admin/requirements/options', cursor, signal)),
  enquiries: withDemo('enquiries', (status, cursor, signal) => readPage('/admin/enquiries', cursor, signal, status ? { status } : {})),
  enquiry: withDemo('enquiry', (id, signal) => request(enquiryPath(id), { signal })),
  clientSubmissions: withDemo('clientSubmissions', (filters, cursor, signal) =>
    change('/admin/client-submissions/search', { ...filters, ...(cursor ? { cursor } : {}) }, 'POST', signal)),
  clientSubmission: withDemo('enquiry', (id, signal) => request(submissionPath(id), { signal })),
  assignSubmission: (id, staffId) => change(submissionPath(id) + '/assignment', { staffId }, 'PATCH'),
  submissionNotes: (id, cursor, signal) => readPage(submissionPath(id) + '/notes', cursor, signal),
  addSubmissionNote: (id, body) => change(submissionPath(id) + '/notes', { body }),
  exportSubmissions: filters => change('/admin/client-submissions/export', filters, 'POST', undefined, 'text/csv'),
  reviewEnquiry: withDemo('reviewEnquiry', (id, status) => change(enquiryPath(id), { status }, 'PATCH')),
  convertEnquiry: withDemo('convertEnquiry', (id, input) => change(enquiryPath(id) + '/convert', input)),
  createCompany: withDemo('createCompany', displayName => change('/admin/companies', { displayName })),
  createRequirement: withDemo('createRequirement', input => change('/admin/requirements', input)),
  companies: withDemo('companies', (cursor, signal) => readPage('/admin/companies', cursor, signal)),
  requirements: withDemo('requirements', (status, cursor, signal) => readPage('/admin/requirements', cursor, signal, status ? { status } : {})),
  requirement: withDemo('requirement', (id, signal) => request(requirementPath(id), { signal })),
  updateRequirement: withDemo('updateRequirement', (id, input) => change(requirementPath(id), input, 'PATCH')),
  requirementAssignments: withDemo('requirementAssignments', (id, cursor, signal) => readPage(requirementPath(id) + '/assignments', cursor, signal)),
  assignRequirement: withDemo('assignRequirement', (id, staffId) => change(requirementPath(id) + '/assignments', { staffId })),
  unassignRequirement: withDemo('unassignRequirement', (id, staffId) => change(requirementPath(id) + '/assignments/' + encodeURIComponent(staffId), {}, 'DELETE')),
  privacyCases: withDemo('privacyCases', (cursor, signal) => readPage('/admin/privacy-requests', cursor, signal)),
  privacyReviewers: withDemo('privacyReviewers', (cursor, signal) => readPage('/admin/privacy-reviewers', cursor, signal)),
  privacyCase: withDemo('privacyCase', (id, signal) => request('/admin/privacy-requests/' + encodeURIComponent(id), { signal })),
  updatePrivacyCase: withDemo('updatePrivacyCase', (id, input) => change('/admin/privacy-requests/' + encodeURIComponent(id), input, 'PATCH')),
  setCandidateHold: withDemo('setCandidateHold', (id, holdUntil) => change(candidatePath(id) + '/hold', { holdUntil }, 'PUT')),
  queueCandidatePurge: withDemo('queueCandidatePurge', (id, input) => change(candidatePath(id) + '/purge', input)),
  retention: withDemo('retention', (signal) => request('/admin/settings/retention', { signal })),
  saveRetention: withDemo('saveRetention', (input) => change('/admin/settings/retention', input, 'PUT')),
  auditEvents: withDemo('auditEvents', (cursor, signal) => readPage('/admin/audit-events', cursor, signal)),
  operationalAlerts: withDemo('operationalAlerts', (signal) => request('/admin/operational-alerts', { signal })),
  staff: withDemo('staff', cursor => request('/admin/staff' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''))),
  invite: withDemo('invite', input => change('/admin/staff/invitations', input)),
  updateStaff: withDemo('updateStaff', (id, input) => change('/admin/staff/' + encodeURIComponent(id), input, 'PATCH')),
  requestRecovery: identifier => change('/auth/recovery/request', { email: identifier }),
  exchangeRecovery: code => change('/auth/recovery/exchange', { code }),
  resetPassword: newPassword => change('/auth/recovery/complete', { newPassword }),
  acceptInvitation: (code, newPassword) => change('/auth/invitations/accept', { code, newPassword }),
};
