// Isolated synthetic preview provider for client-side Admin Console Demo Sign-In.
// Never sends requests to /api/v1/admin/* and never accesses real candidate PostgreSQL records.

const DEMO_STORAGE_KEY = 'prostaffino_demo_session_v1';

const RECRUITER_PERMISSIONS = ['overview:read', 'candidate:read', 'application:update', 'requirement:read'];
const ADMIN_PERMISSIONS = [
  ...RECRUITER_PERMISSIONS,
  'requirement:manage',
  'enquiry:read',
  'privacy:review',
  'report:read',
];
const OWNER_PERMISSIONS = [
  ...ADMIN_PERMISSIONS,
  'staff:manage',
  'audit:read',
  'policy:manage',
  'candidate:export',
  'candidate:purge',
];

const DEMO_PROFILES = {
  owner: {
    staffId: 'demo-owner-1',
    displayName: 'Arjun Menon (Demo)',
    email: 'demo-owner@prostaffino.example',
    role: 'owner',
    permissions: OWNER_PERMISSIONS,
  },
  admin: {
    staffId: 'demo-admin-1',
    displayName: 'Meera Nair (Demo)',
    email: 'demo-admin@prostaffino.example',
    role: 'admin',
    permissions: ADMIN_PERMISSIONS,
  },
  recruiter: {
    staffId: 'demo-recruiter-1',
    displayName: 'Kavya Iyer (Demo)',
    email: 'demo-recruiter@prostaffino.example',
    role: 'recruiter',
    permissions: RECRUITER_PERMISSIONS,
  },
};

function daysAgoIso(daysAgo) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString();
}

function daysAgoDate(daysAgo) {
  return daysAgoIso(daysAgo).slice(0, 10);
}

function escapeCsvCell(value) {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildCsv(headers, rows) {
  return [headers.map(escapeCsvCell).join(','), ...rows.map((row) => row.map(escapeCsvCell).join(','))].join('\r\n');
}

function makeInitialState() {
  return {
    staffMembers: [
      { id: 'demo-owner-1', displayName: 'Arjun Menon (Demo)', email: 'demo-owner@prostaffino.example', role: 'owner', status: 'active' },
      { id: 'demo-admin-1', displayName: 'Meera Nair (Demo)', email: 'demo-admin@prostaffino.example', role: 'admin', status: 'active' },
      { id: 'demo-recruiter-1', displayName: 'Kavya Iyer (Demo)', email: 'demo-recruiter@prostaffino.example', role: 'recruiter', status: 'active' },
      { id: 'demo-recruiter-2', displayName: 'Rohan Sharma (Demo)', email: 'demo-recruiter2@prostaffino.example', role: 'recruiter', status: 'active' },
    ],
    companies: [
      { id: 'comp-1', displayName: 'IKS Health Partner Ops' },
      { id: 'comp-2', displayName: 'Data Marshall RCM' },
      { id: 'comp-3', displayName: 'MedCore Health Systems' },
    ],
    requirements: [
      {
        id: 'req-1',
        companyId: 'comp-1',
        title: 'AR Caller',
        details: 'US Healthcare Revenue Cycle Management (AR Follow-up & Denial Resolution). Night shift, Bengaluru.',
        headcount: 15,
        status: 'open',
        updatedAt: daysAgoIso(2),
      },
      {
        id: 'req-2',
        companyId: 'comp-2',
        title: 'Payment Posting',
        details: 'ERA/EOB reconciliation, contractual adjustments, and denial code posting.',
        headcount: 8,
        status: 'open',
        updatedAt: daysAgoIso(3),
      },
      {
        id: 'req-3',
        companyId: 'comp-3',
        title: 'Medical Billing',
        details: 'End-to-end CMS-1500 / UB-04 claim scrubbing, charge entry, and rejections.',
        headcount: 12,
        status: 'open',
        updatedAt: daysAgoIso(5),
      },
      {
        id: 'req-4',
        companyId: 'comp-1',
        title: 'Prior Authorization',
        details: 'Insurance verification & clinical prior authorization via Availity / CoverMyMeds.',
        headcount: 6,
        status: 'open',
        updatedAt: daysAgoIso(7),
      },
      {
        id: 'req-5',
        companyId: 'comp-2',
        title: 'Information Technology',
        details: 'IT Support & Healthcare Systems Administration for RCM operations.',
        headcount: 4,
        status: 'paused',
        updatedAt: daysAgoIso(9),
      },
    ],
    candidates: [
      {
        id: 'cand-101',
        fullName: 'Aarav Kulkarni',
        email: 'aarav.kulkarni@example.org',
        phone: '+91 98451 11204',
        location: 'Bengaluru, KA',
        preferredRole: 'AR Caller',
        sourceJobSlug: 'ar-caller-rcm',
        experienceYears: 2.5,
        qualifications: 'B.Com · US Healthcare AR Follow-up',
        createdAt: daysAgoIso(1),
        holdUntil: null,
        resumes: [{ id: 'res-101', version: 1, status: 'approved', sizeBytes: 342180 }],
        notes: [{ id: 'note-1', authorName: 'Meera Nair (Demo)', text: 'Clear US healthcare voice clarity; strong commercial payer knowledge.', createdAt: daysAgoIso(1) }],
        assignments: [{ id: 'assign-c1', staffId: 'demo-recruiter-1', displayName: 'Kavya Iyer (Demo)' }],
      },
      {
        id: 'cand-102',
        fullName: 'Priya Subramanian',
        email: 'priya.sub@example.org',
        phone: '+91 98842 44019',
        location: 'Chennai, TN',
        preferredRole: 'Prior Authorization',
        sourceJobSlug: 'prior-authorization-specialist',
        experienceYears: 3,
        qualifications: 'B.Sc · CoverMyMeds & Availity Specialist',
        createdAt: daysAgoIso(2),
        holdUntil: null,
        resumes: [{ id: 'res-102', version: 1, status: 'approved', sizeBytes: 289400 }],
        notes: [{ id: 'note-2', authorName: 'Kavya Iyer (Demo)', text: 'Experienced with oncology and specialty prior authorizations.', createdAt: daysAgoIso(2) }],
        assignments: [{ id: 'assign-c2', staffId: 'demo-recruiter-1', displayName: 'Kavya Iyer (Demo)' }],
      },
      {
        id: 'cand-103',
        fullName: 'Rohan Deshpande',
        email: 'rohan.deshpande@example.org',
        phone: '+91 97650 88211',
        location: 'Pune, MH',
        preferredRole: 'Payment Posting',
        sourceJobSlug: 'payment-posting-executive',
        experienceYears: 2,
        qualifications: 'BBA · ERA/EOB Reconciliation',
        createdAt: daysAgoIso(4),
        holdUntil: null,
        resumes: [{ id: 'res-103', version: 1, status: 'scanning', sizeBytes: 412000 }],
        notes: [],
        assignments: [{ id: 'assign-c3', staffId: 'demo-recruiter-1', displayName: 'Kavya Iyer (Demo)' }],
      },
      {
        id: 'cand-104',
        fullName: 'Sneha Reddy',
        email: 'sneha.reddy@example.org',
        phone: '+91 90004 71923',
        location: 'Hyderabad, TS',
        preferredRole: 'Medical Billing',
        sourceJobSlug: 'medical-billing-associate',
        experienceYears: 4,
        qualifications: 'CPC Certified · CMS-1500 / UB-04',
        createdAt: daysAgoIso(5),
        holdUntil: null,
        resumes: [{ id: 'res-104', version: 1, status: 'approved', sizeBytes: 518420 }],
        notes: [{ id: 'note-3', authorName: 'Arjun Menon (Demo)', text: 'Shortlisted for final client technical screening.', createdAt: daysAgoIso(3) }],
        assignments: [{ id: 'assign-c4', staffId: 'demo-recruiter-2', displayName: 'Rohan Sharma (Demo)' }],
      },
      {
        id: 'cand-105',
        fullName: 'Vikramaditya Joshi',
        email: 'vikram.joshi@example.org',
        phone: '+91 98201 55392',
        location: 'Bengaluru, KA',
        preferredRole: 'Information Technology',
        sourceJobSlug: 'it-systems-support',
        experienceYears: 3.5,
        qualifications: 'B.E. CS · Endpoint & Network Support',
        createdAt: daysAgoIso(6),
        holdUntil: null,
        resumes: [{ id: 'res-105', version: 1, status: 'approved', sizeBytes: 615300 }],
        notes: [],
        assignments: [{ id: 'assign-c5', staffId: 'demo-recruiter-1', displayName: 'Kavya Iyer (Demo)' }],
      },
    ],
    applications: [
      {
        id: 'app-1',
        candidateId: 'cand-101',
        candidateName: 'Aarav Kulkarni',
        requirementId: 'req-1',
        requirementTitle: 'AR Caller',
        status: 'screening',
        version: 1,
        createdAt: daysAgoIso(1),
        history: [
          { fromStatus: null, toStatus: 'new', changedAt: daysAgoIso(1) },
          { fromStatus: 'new', toStatus: 'screening', changedAt: daysAgoIso(0) },
        ],
      },
      {
        id: 'app-2',
        candidateId: 'cand-102',
        candidateName: 'Priya Subramanian',
        requirementId: 'req-4',
        requirementTitle: 'Prior Authorization',
        status: 'shortlisted',
        version: 1,
        createdAt: daysAgoIso(2),
        history: [
          { fromStatus: null, toStatus: 'new', changedAt: daysAgoIso(2) },
          { fromStatus: 'new', toStatus: 'screening', changedAt: daysAgoIso(2) },
          { fromStatus: 'screening', toStatus: 'shortlisted', changedAt: daysAgoIso(1) },
        ],
      },
      {
        id: 'app-3',
        candidateId: 'cand-103',
        candidateName: 'Rohan Deshpande',
        requirementId: 'req-2',
        requirementTitle: 'Payment Posting',
        status: 'new',
        version: 1,
        createdAt: daysAgoIso(4),
        history: [{ fromStatus: null, toStatus: 'new', changedAt: daysAgoIso(4) }],
      },
      {
        id: 'app-4',
        candidateId: 'cand-104',
        candidateName: 'Sneha Reddy',
        requirementId: 'req-3',
        requirementTitle: 'Medical Billing',
        status: 'interview',
        version: 1,
        createdAt: daysAgoIso(5),
        history: [
          { fromStatus: null, toStatus: 'new', changedAt: daysAgoIso(5) },
          { fromStatus: 'new', toStatus: 'shortlisted', changedAt: daysAgoIso(4) },
          { fromStatus: 'shortlisted', toStatus: 'interview', changedAt: daysAgoIso(3) },
        ],
      },
      {
        id: 'app-5',
        candidateId: 'cand-105',
        candidateName: 'Vikramaditya Joshi',
        requirementId: 'req-5',
        requirementTitle: 'Information Technology',
        status: 'offered',
        version: 1,
        createdAt: daysAgoIso(6),
        history: [{ fromStatus: null, toStatus: 'offered', changedAt: daysAgoIso(3) }],
      },
    ],
    enquiries: [
      {
        id: 'enq-1',
        companyName: 'Apex Care RCM Partners',
        contactName: 'Siddharth Rao',
        businessEmail: 'siddharth.rao@apexcare.example',
        phone: '+91 99801 23456',
        estimatedHiringVolume: 20,
        requirementDetails: 'Role: AR Caller & Denial Analysts\nShift: US EST\nLocation: Bengaluru / Hybrid',
        status: 'confirmed',
        requirementId: null,
        createdAt: daysAgoIso(2),
      },
      {
        id: 'enq-2',
        companyName: 'MedVantage Billing',
        contactName: 'Neha Kapoor',
        businessEmail: 'neha.k@medvantage.example',
        phone: '+91 98110 77812',
        estimatedHiringVolume: 10,
        requirementDetails: 'Role: Medical Billing & Coding Specialists\nExperience: 2+ years',
        status: 'new',
        requirementId: null,
        createdAt: daysAgoIso(1),
      },
    ],
    requirementAssignments: {
      'req-1': [{ id: 'ra-1', staffId: 'demo-recruiter-1', displayName: 'Kavya Iyer (Demo)' }],
    },
    privacyCases: [
      {
        id: 'priv-1',
        type: 'access',
        status: 'verified',
        resolutionCode: null,
        dueAt: daysAgoIso(-10),
        candidateId: 'cand-101',
      },
    ],
    retention: {
      version: 1,
      noticeVersion: '2026-12-01',
      candidateDays: 30,
      auditDays: 365,
      backupDays: 90,
    },
    auditEvents: [
      { id: 'aud-1', occurredAt: daysAgoIso(0), action: 'demo.preview_initialized', resourceType: 'session', resourceId: 'demo', outcome: 'success', requestId: 'demo-req-001' },
      { id: 'aud-2', occurredAt: daysAgoIso(1), action: 'application.status_changed', resourceType: 'application', resourceId: 'app-1', outcome: 'success', requestId: 'demo-req-002' },
    ],
    operationalAlerts: [],
    dailyMetrics: Array.from({ length: 14 }, (_, idx) => {
      const daysBack = 13 - idx;
      return {
        date: daysAgoDate(daysBack),
        pageViews: 140 + ((idx * 19) % 85),
        formStarts: 18 + ((idx * 5) % 14),
        abandoned: 4 + (idx % 4),
        failed: idx % 3 === 0 ? 1 : 0,
        jobInteractions: 42 + ((idx * 7) % 24),
        hiringClicks: 9 + (idx % 6),
      };
    }),
  };
}

let state = makeInitialState();

function buildDemoSession(role = 'owner', recentMfaMs = 15 * 60 * 1000) {
  const profile = DEMO_PROFILES[role] || DEMO_PROFILES.owner;
  return {
    ...profile,
    id: profile.staffId,
    name: profile.displayName,
    mfaVerified: true,
    demo: true,
    recentMfaUntil: new Date(Date.now() + recentMfaMs).toISOString(),
    recentMfaAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
  };
}

// Node tests use the synthetic handlers without a Vite environment.
export const demoEnabled = import.meta.env?.DEV !== false ||
  (import.meta.env?.MODE === 'staging-loopback' && globalThis.location?.origin === 'http://127.0.0.1:3100');

export function isDemoSession() {
  if (!demoEnabled) return false;
  try {
    if (typeof sessionStorage === 'undefined') return false;
    return Boolean(sessionStorage.getItem(DEMO_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function getDemoSession() {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(DEMO_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function startDemoSession(role = 'owner') {
  if (!demoEnabled) throw demoError(403, 'DEMO_DISABLED', 'Demo access is disabled.');
  state = makeInitialState();
  const session = buildDemoSession(role);
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(session));
  }
  return session;
}

export function clearDemoSession() {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem(DEMO_STORAGE_KEY);
  }
}

function demoError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function visibleCandidatesForSession(session) {
  if (session?.role === 'recruiter') {
    return state.candidates.filter((c) => c.assignments.some((a) => a.staffId === session.staffId));
  }
  return state.candidates;
}

function visibleAppsForSession(session) {
  const allowedIds = new Set(visibleCandidatesForSession(session).map((c) => c.id));
  return state.applications.filter((a) => allowedIds.has(a.candidateId));
}

function filterDaily({ fromDate, toDate } = {}) {
  return state.dailyMetrics.filter((d) => {
    if (fromDate && d.date < fromDate) return false;
    if (toDate && d.date > toDate) return false;
    return true;
  });
}

export const demoStaffHandler = {
  async session() {
    const s = getDemoSession();
    if (!s) throw demoError(401, 'AUTH_REQUIRED', 'Demo session ended.');
    return s;
  },
  async stepUp(code) {
    if (!/^[0-9]{6}$/.test(String(code || '').trim())) {
      throw demoError(401, 'INVALID_MFA', 'Enter any 6-digit code in Demo Preview mode.');
    }
    const current = getDemoSession();
    const updated = buildDemoSession(current?.role || 'owner', 15 * 60 * 1000);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(updated));
    }
    return updated;
  },
  async logout() {
    clearDemoSession();
  },
  async dashboard() {
    const session = getDemoSession();
    return {
      candidateCount: visibleCandidatesForSession(session).length,
      openRequirementCount: state.requirements.filter((r) => r.status === 'open').length,
    };
  },
  async insights(range = {}) {
    const session = getDemoSession();
    const daily = filterDaily(range);
    const site = daily.reduce(
      (acc, d) => {
        acc.pageViews += d.pageViews;
        acc.formStarts += d.formStarts;
        acc.abandoned += d.abandoned;
        acc.failed += d.failed;
        acc.jobInteractions += d.jobInteractions;
        acc.hiringClicks += d.hiringClicks;
        return acc;
      },
      { pageViews: 0, formStarts: 0, abandoned: 0, failed: 0, jobInteractions: 0, hiringClicks: 0 }
    );
    const apps = visibleAppsForSession(session);
    const positions = state.requirements.map((req) => ({
      id: req.id,
      title: req.title,
      total: apps.filter((a) => a.requirementId === req.id).length,
    }));
    const recent = apps.slice(0, 8).map((a) => {
      const cand = state.candidates.find((c) => c.id === a.candidateId);
      return {
        id: a.id,
        candidateName: a.candidateName,
        requirementTitle: a.requirementTitle,
        location: cand?.location || '',
        status: a.status,
        createdAt: a.createdAt,
      };
    });
    return {
      daily,
      positions,
      recent,
      site,
      candidateCount: visibleCandidatesForSession(session).length,
      enquiryCount: state.enquiries.length,
      openCount: state.requirements.filter((r) => r.status === 'open').length,
    };
  },
  async report(kind, range) {
    const insights = await this.insights(range);
    let title = 'Demo Report';
    let headers = [];
    let rows = [];
    if (kind === 'traffic') {
      title = 'Website Traffic Report (Demo)';
      headers = ['Date', 'Page Views', 'Job Interactions', 'Hiring Clicks'];
      rows = insights.daily.map((d) => [d.date, d.pageViews, d.jobInteractions, d.hiringClicks]);
    } else if (kind === 'job_wise') {
      title = 'Applications by Requirement (Demo)';
      headers = ['Requirement', 'Applications'];
      rows = insights.positions.map((p) => [p.title, p.total]);
    } else if (kind === 'conversion') {
      title = 'Public Form Activity Report (Demo)';
      headers = ['Date', 'Form Starts', 'Abandoned', 'Errors'];
      rows = insights.daily.map((d) => [d.date, d.formStarts, d.abandoned, d.failed]);
    } else if (kind === 'enquiries') {
      title = 'Corporate Enquiry Report (Demo)';
      headers = ['Company', 'Contact', 'Estimated Hires', 'Status'];
      rows = state.enquiries.map((e) => [e.companyName, e.contactName, e.estimatedHiringVolume, e.status]);
    } else {
      title = 'Recruitment Pipeline Report (Demo)';
      headers = ['Candidate', 'Requirement', 'Stage', 'Date'];
      rows = state.applications.map((a) => [a.candidateName, a.requirementTitle, a.status, a.createdAt.slice(0, 10)]);
    }
    return { title, headers, rows, csv: buildCsv(headers, rows) };
  },
  async candidateExport() {
    const headers = ['ID', 'Full Name', 'Email', 'Phone', 'Location', 'Preferred Role', 'Experience (Years)'];
    const rows = state.candidates.map((c) => [c.id, c.fullName, c.email, c.phone, c.location, c.preferredRole, c.experienceYears]);
    return new Blob([buildCsv(headers, rows)], { type: 'text/csv;charset=utf-8' });
  },
  async candidates(filter) {
    const session = getDemoSession();
    let list = visibleCandidatesForSession(session);
    if (filter?.email) list = list.filter((c) => c.email.toLowerCase() === filter.email.toLowerCase());
    if (filter?.phone) list = list.filter((c) => c.phone.includes(filter.phone));
    if (filter?.preferredRole) list = list.filter((c) => c.preferredRole.toLowerCase().includes(filter.preferredRole.toLowerCase()));
    if (filter?.keyword) list = list.filter((c) => [c.preferredRole, c.location, c.qualifications].some(value =>
      value?.toLowerCase().includes(filter.keyword.toLowerCase())));
    return { items: list, nextCursor: null };
  },
  async candidate(id) {
    const c = state.candidates.find((item) => item.id === id);
    if (!c) throw demoError(404, 'NOT_FOUND', 'Candidate not found.');
    return c;
  },
  async resumes(id) {
    const c = state.candidates.find((item) => item.id === id);
    return { items: c?.resumes || [], nextCursor: null };
  },
  async downloadResume(id, resumeId) {
    const c = state.candidates.find((item) => item.id === id);
    const r = c?.resumes.find((item) => item.id === resumeId);
    if (!r || r.status !== 'approved') throw demoError(422, 'SCAN_NOT_CLEAN', 'Résumé scan is not approved yet.');
    return new Blob([`%PDF-1.4\n% ProStaffino Demo Resume for ${c.fullName}\n`], { type: 'application/pdf' });
  },
  async candidateNotes(id) {
    const c = state.candidates.find((item) => item.id === id);
    return { items: c?.notes || [], nextCursor: null };
  },
  async addCandidateNote(id, text) {
    const session = getDemoSession();
    const c = state.candidates.find((item) => item.id === id);
    if (!c) throw demoError(404, 'NOT_FOUND', 'Candidate not found.');
    const note = { id: `note-${Date.now()}`, authorName: session.displayName, text, createdAt: new Date().toISOString() };
    c.notes = [note, ...c.notes];
    return note;
  },
  async pipeline() {
    return { items: visibleAppsForSession(getDemoSession()), nextCursor: null };
  },
  async applications(candidateId) {
    return { items: state.applications.filter((a) => a.candidateId === candidateId), nextCursor: null };
  },
  async createApplication(candidateId, requirementId) {
    const c = state.candidates.find((item) => item.id === candidateId);
    const r = state.requirements.find((item) => item.id === requirementId);
    if (!c || !r) throw demoError(404, 'NOT_FOUND', 'Candidate or requirement not found.');
    const app = {
      id: `app-${Date.now()}`,
      candidateId,
      candidateName: c.fullName,
      requirementId,
      requirementTitle: r.title,
      status: 'new',
      version: 1,
      createdAt: new Date().toISOString(),
      history: [{ fromStatus: null, toStatus: 'new', changedAt: new Date().toISOString() }],
    };
    state.applications = [app, ...state.applications];
    return app;
  },
  async updateApplication(id, status) {
    const app = state.applications.find((a) => a.id === id);
    if (!app) throw demoError(404, 'NOT_FOUND', 'Application not found.');
    app.history = [...app.history, { fromStatus: app.status, toStatus: status, changedAt: new Date().toISOString() }];
    app.status = status;
    app.version += 1;
    return app;
  },
  async applicationHistory(id) {
    const app = state.applications.find((a) => a.id === id);
    return { items: app?.history || [], nextCursor: null };
  },
  async candidateAssignments(id) {
    const c = state.candidates.find((item) => item.id === id);
    return { items: c?.assignments || [], nextCursor: null };
  },
  async assignCandidate(id, staffId) {
    const c = state.candidates.find((item) => item.id === id);
    const staff = state.staffMembers.find((s) => s.id === staffId);
    if (c && staff && !c.assignments.some((a) => a.staffId === staffId)) {
      c.assignments = [...c.assignments, { id: `ca-${Date.now()}`, staffId, displayName: staff.displayName }];
    }
    return { assigned: true };
  },
  async unassignCandidate(id, staffId) {
    const c = state.candidates.find((item) => item.id === id);
    if (c) c.assignments = c.assignments.filter((a) => a.staffId !== staffId);
  },
  async assignees() {
    return {
      items: state.staffMembers.filter((s) => s.status === 'active').map((s) => ({ id: s.id, displayName: s.displayName })),
      nextCursor: null,
    };
  },
  async openRequirements() {
    return { items: state.requirements.filter((r) => r.status === 'open').map((r) => ({ id: r.id, title: r.title })), nextCursor: null };
  },
  async enquiries(status) {
    const list = status ? state.enquiries.filter((e) => e.status === status) : state.enquiries;
    return { items: list, nextCursor: null };
  },
  async clientSubmissions({ status, company, role, fromDate, toDate, order }) {
    const contains = (value, filter) => !filter || value.toLowerCase().includes(filter.toLowerCase());
    const items = state.enquiries.flatMap(enquiry => {
      const title = enquiry.requirementDetails?.match(/^Role: (.+)/)?.[1] ?? '';
      const date = enquiry.createdAt.slice(0, 10);
      if ((status && enquiry.status !== status) || !contains(enquiry.companyName, company) || !contains(title, role)
        || (fromDate && date < fromDate) || (toDate && date > toDate)) return [];
      return [{ ...enquiry, roles: title ? [title] : [] }];
    });
    items.sort((a, b) => (order === 'oldest' ? 1 : -1) * a.createdAt.localeCompare(b.createdAt));
    return { items, nextCursor: null };
  },
  async enquiry(id) {
    const e = state.enquiries.find((item) => item.id === id);
    if (!e) throw demoError(404, 'NOT_FOUND', 'Enquiry not found.');
    return e;
  },
  async reviewEnquiry(id, status) {
    const e = state.enquiries.find((item) => item.id === id);
    if (!e) throw demoError(404, 'NOT_FOUND', 'Enquiry not found.');
    e.status = status;
    return { ...e };
  },
  async convertEnquiry(id, input) {
    const e = state.enquiries.find((item) => item.id === id);
    if (!e) throw demoError(404, 'NOT_FOUND', 'Enquiry not found.');
    let companyId = input.existingCompanyId;
    if (!companyId) {
      const comp = await this.createCompany(e.companyName);
      companyId = comp.id;
    }
    const req = await this.createRequirement({ companyId, title: input.title, details: input.details, headcount: input.headcount });
    e.status = 'converted';
    e.requirementId = req.id;
    return req;
  },
  async createCompany(displayName) {
    const comp = { id: `comp-${Date.now()}`, displayName };
    state.companies = [comp, ...state.companies];
    return comp;
  },
  async companies() {
    return { items: state.companies, nextCursor: null };
  },
  async requirements(status) {
    const list = status ? state.requirements.filter((r) => r.status === status) : state.requirements;
    return { items: list, nextCursor: null };
  },
  async requirement(id) {
    const r = state.requirements.find((item) => item.id === id);
    if (!r) throw demoError(404, 'NOT_FOUND', 'Requirement not found.');
    return r;
  },
  async createRequirement(input) {
    const req = {
      id: `req-${Date.now()}`,
      companyId: input.companyId,
      title: input.title,
      details: input.details,
      headcount: input.headcount,
      status: 'draft',
      updatedAt: new Date().toISOString(),
    };
    state.requirements = [req, ...state.requirements];
    return req;
  },
  async updateRequirement(id, input) {
    const idx = state.requirements.findIndex((r) => r.id === id);
    if (idx === -1) throw demoError(404, 'NOT_FOUND', 'Requirement not found.');
    state.requirements[idx] = { ...state.requirements[idx], ...input, updatedAt: new Date().toISOString() };
    return state.requirements[idx];
  },
  async requirementAssignments(id) {
    return { items: state.requirementAssignments[id] || [], nextCursor: null };
  },
  async assignRequirement(id, staffId) {
    const staff = state.staffMembers.find((s) => s.id === staffId);
    const list = state.requirementAssignments[id] || [];
    if (staff && !list.some((a) => a.staffId === staffId)) {
      state.requirementAssignments[id] = [...list, { id: `ra-${Date.now()}`, staffId, displayName: staff.displayName }];
    }
  },
  async unassignRequirement(id, staffId) {
    state.requirementAssignments[id] = (state.requirementAssignments[id] || []).filter((a) => a.staffId !== staffId);
  },
  async privacyCases() {
    return {
      items: state.privacyCases.map((p) => ({
        ...p,
        candidate: state.candidates.find((c) => c.id === p.candidateId) || null,
      })),
      nextCursor: null,
    };
  },
  async privacyReviewers() {
    return { items: state.staffMembers.filter((s) => s.role !== 'recruiter'), nextCursor: null };
  },
  async privacyCase(id) {
    const p = state.privacyCases.find((item) => item.id === id);
    if (!p) throw demoError(404, 'NOT_FOUND', 'Privacy case not found.');
    return { ...p, candidate: state.candidates.find((c) => c.id === p.candidateId) || null };
  },
  async updatePrivacyCase(id, input) {
    const p = state.privacyCases.find((item) => item.id === id);
    if (!p) throw demoError(404, 'NOT_FOUND', 'Privacy case not found.');
    Object.assign(p, input);
    return p;
  },
  async setCandidateHold(id, holdUntil) {
    const c = state.candidates.find((item) => item.id === id);
    if (c) c.holdUntil = holdUntil;
  },
  async queueCandidatePurge(id) {
    state.candidates = state.candidates.filter((c) => c.id !== id);
    state.applications = state.applications.filter((a) => a.candidateId !== id);
  },
  async retention() {
    return state.retention;
  },
  async saveRetention(input) {
    state.retention = {
      ...state.retention,
      ...input,
      version: state.retention.version + 1,
    };
    return state.retention;
  },
  async auditEvents() {
    return { items: state.auditEvents, nextCursor: null };
  },
  async operationalAlerts() {
    return { items: state.operationalAlerts };
  },
  async staff() {
    return { items: state.staffMembers, nextCursor: null };
  },
  async invite(input) {
    const member = {
      id: `demo-staff-${Date.now()}`,
      displayName: input.displayName,
      email: input.email,
      role: input.role,
      status: 'invited',
    };
    state.staffMembers = [...state.staffMembers, member];
    return member;
  },
  async updateStaff(id, input) {
    state.staffMembers = state.staffMembers.map((m) => (m.id === id ? { ...m, ...input } : m));
    return state.staffMembers.find((m) => m.id === id);
  },
};
