import { staffApi } from './staffApi.js';
import {
  loadStore,
  resetStore,
  updateStore
} from '../data/platformStore.js';
import { getRecordedAnonymousEvents } from './analyticsClient.js';

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function requireAuthorizedSession(session, options = {}) {
  const { roles = ['owner', 'admin', 'recruiter'], requireRecentMfa = false } = options;

  if (!session || !session.id) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication is required.');
  }
  session = await staffApi.session();
  if (!session.permissions.includes('prototype:manage') || !session.mfaVerified) {
    throw new ApiError(403, 'MFA_REQUIRED', 'Multi-factor verification is required.');
  }
  if (!roles.includes(session.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'Your staff role does not permit this action.');
  }
  if (requireRecentMfa) {
    if (!(Date.parse(session.recentMfaUntil) > Date.now())) {
      throw new ApiError(
        403,
        'RECENT_MFA_REQUIRED',
        'Please re-verify your MFA code before exporting or deleting candidate records.'
      );
    }
  }
  return session;
}

function appendAuditLog(state, session, action, resourceType, resourceId, outcome, details) {
  const entry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    actorName: session ? session.name : 'Anonymous',
    actorRole: session ? session.role : 'unauthenticated',
    action,
    resourceType,
    resourceId: String(resourceId || 'n/a'),
    outcome,
    details,
    occurredAt: new Date().toISOString()
  };
  return [entry, ...(state.auditLogs || [])].slice(0, 250);
}

function filterByDateRange(isoTimestamp, fromDate, toDate) {
  if (!isoTimestamp) return true;
  const day = isoTimestamp.slice(0, 10);
  if (fromDate && day < fromDate) return false;
  if (toDate && day > toDate) return false;
  return true;
}

// Neutralize spreadsheet formula prefixes (=, +, -, @, tab, cr) per SECURITY.md
export function escapeCsvCell(value) {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(','))
  ];
  return lines.join('\r\n');
}

function computeDuplicateSet(candidates) {
  const emailCounts = new Map();
  const phoneCounts = new Map();

  for (const c of candidates) {
    const emailKey = (c.email || '').trim().toLowerCase();
    const phoneKey = (c.phone || '').replace(/\D/g, '').slice(-10);
    if (emailKey) emailCounts.set(emailKey, (emailCounts.get(emailKey) || 0) + 1);
    if (phoneKey) phoneCounts.set(phoneKey, (phoneCounts.get(phoneKey) || 0) + 1);
  }

  const duplicateIds = new Set();
  for (const c of candidates) {
    const emailKey = (c.email || '').trim().toLowerCase();
    const phoneKey = (c.phone || '').replace(/\D/g, '').slice(-10);
    if ((emailKey && emailCounts.get(emailKey) > 1) || (phoneKey && phoneCounts.get(phoneKey) > 1)) {
      duplicateIds.add(c.id);
    }
  }
  return duplicateIds;
}

export const publicApi = {
  async getPublishedJobs() {
    const store = loadStore();
    return store.positions
      .filter((p) => p.visibility === 'published')
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        company: p.company,
        industry: p.industry,
        location: p.location,
        workType: p.workType,
        experience: p.experience,
        compensation: p.compensation,
        skills: p.skills,
        description: p.description
      }));
  }
};

export const adminApi = {
  async stepUpMfa(_session, code) {
    return staffApi.stepUp(code);
  },

  async getOverview(session, { fromDate, toDate } = {}) {
    session = await requireAuthorizedSession(session);
    const store = loadStore();

    const days = store.analyticsDays.filter((d) => filterByDateRange(d.date, fromDate, toDate));
    const totals = days.reduce(
      (acc, d) => {
        acc.visitors += d.visitors;
        acc.pageViews += d.pageViews;
        acc.formsStarted += d.formsStarted;
        acc.formsSubmitted += d.formsSubmitted;
        return acc;
      },
      { visitors: 0, pageViews: 0, formsStarted: 0, formsSubmitted: 0 }
    );

    const liveEvents = getRecordedAnonymousEvents().filter((ev) =>
      filterByDateRange(ev.occurredAt, fromDate, toDate)
    );
    const liveStarts = liveEvents.filter((e) => e.eventName === 'form_started').length;
    const liveSubmits = liveEvents.filter((e) => e.eventName === 'form_submitted').length;

    const totalFormsStarted = totals.formsStarted + liveStarts;
    const totalSuccessfulApps = totals.formsSubmitted + liveSubmits;
    const formCompletionRate =
      totalFormsStarted > 0 ? Number(((totalSuccessfulApps / totalFormsStarted) * 100).toFixed(1)) : 0;
    const conversionRate =
      totals.visitors > 0 ? Number(((totalSuccessfulApps / totals.visitors) * 100).toFixed(1)) : 0;

    const filteredEnquiries = store.corporateEnquiries.filter((e) =>
      filterByDateRange(e.enquiryDate, fromDate, toDate)
    );

    const scopedApps =
      session.role === 'recruiter'
        ? store.applications.filter((a) => {
            const cand = store.candidates.find((c) => c.id === a.candidateId);
            return cand?.assignedToStaffId === session.id;
          })
        : store.applications;

    const byPosition = store.positions.map((pos) => ({
      positionId: pos.id,
      title: pos.title,
      visibility: pos.visibility,
      count: scopedApps.filter((a) => a.positionId === pos.id || a.positionTitle === pos.title).length
    }));

    const recentApplications = scopedApps
      .slice()
      .sort((a, b) => (a.appliedAt < b.appliedAt ? 1 : -1))
      .slice(0, 6)
      .map((app) => {
        const cand = store.candidates.find((c) => c.id === app.candidateId);
        return {
          ...app,
          candidateName: cand?.fullName || 'Unknown',
          candidateLocation: cand?.location || ''
        };
      });

    return {
      kpis: {
        websiteVisitors: totals.visitors,
        formsStarted: totalFormsStarted,
        successfulApplications: totalSuccessfulApps,
        corporateEnquiries: filteredEnquiries.length,
        activePositions: store.positions.filter((p) => p.visibility === 'published').length,
        formCompletionRate,
        applicationConversionRate: conversionRate
      },
      trafficSeries: days.slice(-14),
      applicationsByPosition: byPosition,
      recentApplications
    };
  },

  async getAnalytics(session, { fromDate, toDate } = {}) {
    session = await requireAuthorizedSession(session);
    const store = loadStore();
    const days = store.analyticsDays.filter((d) => filterByDateRange(d.date, fromDate, toDate));
    const liveEvents = getRecordedAnonymousEvents().filter((ev) =>
      filterByDateRange(ev.occurredAt, fromDate, toDate)
    );

    const summary = days.reduce(
      (acc, d) => {
        acc.visitors += d.visitors;
        acc.pageViews += d.pageViews;
        acc.formsStarted += d.formsStarted;
        acc.formsSubmitted += d.formsSubmitted;
        acc.formsAbandoned += d.formsAbandoned;
        acc.uploadFailures += d.uploadFailures;
        acc.submissionFailures += d.submissionFailures;
        return acc;
      },
      {
        visitors: 0,
        pageViews: 0,
        formsStarted: 0,
        formsSubmitted: 0,
        formsAbandoned: 0,
        uploadFailures: 0,
        submissionFailures: 0
      }
    );

    summary.pageViews += liveEvents.filter((e) => e.eventName === 'page_view').length;
    summary.formsStarted += liveEvents.filter((e) => e.eventName === 'form_started').length;
    summary.formsSubmitted += liveEvents.filter((e) => e.eventName === 'form_submitted').length;
    summary.formsAbandoned += liveEvents.filter((e) => e.eventName === 'form_abandoned').length;
    summary.uploadFailures += liveEvents.filter((e) => e.eventName === 'upload_failure').length;
    summary.submissionFailures += liveEvents.filter((e) => e.eventName === 'submission_failure').length;

    const funnel = [
      { stage: 'Website Visitors', count: summary.visitors },
      { stage: 'Job Card Views', count: Math.round(summary.visitors * 0.62) },
      { stage: 'Forms Started', count: summary.formsStarted },
      { stage: 'Successful Submissions', count: summary.formsSubmitted }
    ];

    return {
      summary,
      dailySeries: days.slice(-21),
      funnel,
      ...store.analyticsBreakdowns,
      liveAnonEventsCount: liveEvents.length
    };
  },

  async listCandidates(session, filters = {}) {
    session = await requireAuthorizedSession(session);
    const store = loadStore();
    const duplicateIds = computeDuplicateSet(store.candidates);

    const scopedCandidates =
      session.role === 'recruiter'
        ? store.candidates.filter((c) => c.assignedToStaffId === session.id)
        : store.candidates;

    const joined = scopedCandidates.map((c) => {
      const candidateApps = store.applications
        .filter((a) => a.candidateId === c.id)
        .sort((a, b) => (a.appliedAt < b.appliedAt ? 1 : -1));
      const latestApp = candidateApps[0] || null;
      return {
        ...c,
        applications: candidateApps,
        primaryPosition: latestApp?.positionTitle || 'General',
        primaryStatus: latestApp?.status || 'New',
        latestAppliedAt: latestApp?.appliedAt || c.createdAt,
        isPotentialDuplicate: duplicateIds.has(c.id)
      };
    });

    const {
      q = '',
      position = 'All',
      status = 'All',
      fromDate = '',
      toDate = '',
      duplicatesOnly = false,
      page = 1,
      pageSize = 6
    } = filters;

    const query = q.trim().toLowerCase();
    const filtered = joined.filter((item) => {
      const matchesQ =
        query === '' ||
        item.fullName.toLowerCase().includes(query) ||
        item.email.toLowerCase().includes(query) ||
        item.phone.toLowerCase().includes(query) ||
        item.location.toLowerCase().includes(query);
      const matchesPosition =
        position === 'All' || item.applications.some((a) => a.positionTitle === position);
      const matchesStatus =
        status === 'All' || item.applications.some((a) => a.status === status);
      const matchesDate = filterByDateRange(item.latestAppliedAt, fromDate, toDate);
      const matchesDup = !duplicatesOnly || item.isPotentialDuplicate;
      return matchesQ && matchesPosition && matchesStatus && matchesDate && matchesDup;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize),
      total,
      page: safePage,
      pageSize,
      totalPages,
      duplicateTotal: joined.filter((j) => j.isPotentialDuplicate).length
    };
  },

  async addCandidateNote(session, candidateId, body) {
    session = await requireAuthorizedSession(session);
    const trimmed = String(body || '').trim();
    if (!trimmed) throw new ApiError(400, 'INVALID_NOTE', 'Note content cannot be empty.');

    let addedNote = null;
    updateStore((state) => {
      const cand = state.candidates.find((c) => c.id === candidateId);
      if (!cand) throw new ApiError(404, 'NOT_FOUND', 'Candidate not found.');
      if (session.role === 'recruiter' && cand.assignedToStaffId !== session.id) {
        throw new ApiError(403, 'FORBIDDEN', 'You can only annotate assigned candidates.');
      }

      addedNote = {
        id: `note-${Date.now()}`,
        authorName: `${session.name} (${session.role})`,
        body: trimmed,
        createdAt: new Date().toISOString()
      };

      return {
        ...state,
        candidates: state.candidates.map((c) =>
          c.id === candidateId ? { ...c, notes: [addedNote, ...(c.notes || [])] } : c
        ),
        auditLogs: appendAuditLog(
          state,
          session,
          'ADD_CANDIDATE_NOTE',
          'candidate',
          candidateId,
          'success',
          `Added internal note on candidate ${candidateId}`
        )
      };
    });
    return addedNote;
  },

  async getSignedResumeDownload(session, candidateId, resumeId) {
    session = await requireAuthorizedSession(session);
    const store = loadStore();
    const cand = store.candidates.find((c) => c.id === candidateId);
    if (!cand || !cand.resume || cand.resume.id !== resumeId) {
      throw new ApiError(404, 'NOT_FOUND', 'Résumé record not found.');
    }
    if (session.role === 'recruiter' && cand.assignedToStaffId !== session.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Access denied for unassigned candidate résumé.');
    }
    if (store.retention.requireMalwareCleanForDownload && cand.resume.scanState !== 'approved') {
      updateStore((state) => ({
        ...state,
        auditLogs: appendAuditLog(
          state,
          session,
          'DOWNLOAD_RESUME_BLOCKED',
          'resume',
          resumeId,
          'denied',
          `Blocked download for ${resumeId} (scan state: ${cand.resume.scanState})`
        )
      }));
      throw new ApiError(
        422,
        'SCAN_NOT_CLEAN',
        `Download blocked: malware scan status is "${cand.resume.scanState}". Only approved PDFs can be downloaded.`
      );
    }

    const ttl = store.retention.signedUrlTtlSeconds || 60;
    const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
    const token = `r2sig_${resumeId}_${Math.random().toString(36).slice(2, 10)}`;

    updateStore((state) => ({
      ...state,
      auditLogs: appendAuditLog(
        state,
        session,
        'DOWNLOAD_RESUME_AUTHORIZED',
        'resume',
        resumeId,
        'success',
        `Issued ${ttl}s short-lived résumé download link for ${cand.resume.fileLabel}`
      )
    }));

    return {
      fileName: cand.resume.fileLabel,
      expiresAt,
      ttlSeconds: ttl,
      signedUrl: `/api/v1/admin/candidates/${candidateId}/resumes/${resumeId}/stream?token=${token}`,
      candidateSummary: {
        fullName: cand.fullName,
        location: cand.location,
        experienceYears: cand.experienceYears
      }
    };
  },

  async bulkUpdateApplicationStatus(session, candidateIds, nextStatus) {
    session = await requireAuthorizedSession(session, { roles: ['owner', 'admin'] });
    const now = new Date().toISOString();
    let updatedCount = 0;

    updateStore((state) => {
      const nextApps = state.applications.map((app) => {
        if (!candidateIds.includes(app.candidateId) || app.status === nextStatus) return app;
        updatedCount += 1;
        return {
          ...app,
          status: nextStatus,
          updatedAt: now,
          history: [
            ...(app.history || []),
            {
              id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              from: app.status,
              to: nextStatus,
              actor: session.name,
              at: now
            }
          ]
        };
      });

      return {
        ...state,
        applications: nextApps,
        auditLogs: appendAuditLog(
          state,
          session,
          'BULK_UPDATE_APPLICATION_STATUS',
          'application',
          'bulk',
          'success',
          `Bulk updated ${updatedCount} applications across ${candidateIds.length} candidates to "${nextStatus}"`
        )
      };
    });

    return { updatedCount };
  },

  async deleteCandidate(session, candidateId) {
    session = await requireAuthorizedSession(session, { roles: ['owner'], requireRecentMfa: true });
    updateStore((state) => {
      const cand = state.candidates.find((c) => c.id === candidateId);
      if (!cand) throw new ApiError(404, 'NOT_FOUND', 'Candidate not found.');
      if (cand.holdUntil && new Date(cand.holdUntil).getTime() > Date.now()) {
        throw new ApiError(
          409,
          'PRESERVATION_HOLD',
          `Candidate is under an active preservation hold until ${cand.holdUntil.slice(0, 10)}.`
        );
      }

      return {
        ...state,
        candidates: state.candidates.filter((c) => c.id !== candidateId),
        applications: state.applications.filter((a) => a.candidateId !== candidateId),
        auditLogs: appendAuditLog(
          state,
          session,
          'PURGE_CANDIDATE_RECORD',
          'candidate',
          candidateId,
          'success',
          `Purged candidate record and associated applications/résumé metadata (${candidateId})`
        )
      };
    });
    return { deleted: true };
  },

  async setCandidateHold(session, candidateId, holdUntilIso) {
    session = await requireAuthorizedSession(session, { roles: ['owner', 'admin'] });
    updateStore((state) => ({
      ...state,
      candidates: state.candidates.map((c) =>
        c.id === candidateId ? { ...c, holdUntil: holdUntilIso || null } : c
      ),
      auditLogs: appendAuditLog(
        state,
        session,
        holdUntilIso ? 'SET_PRESERVATION_HOLD' : 'CLEAR_PRESERVATION_HOLD',
        'candidate',
        candidateId,
        'success',
        holdUntilIso
          ? `Set preservation hold until ${holdUntilIso.slice(0, 10)}`
          : 'Cleared candidate preservation hold'
      )
    }));
  },

  async exportCandidatesCsv(session, candidateIds = null) {
    session = await requireAuthorizedSession(session, { roles: ['owner'], requireRecentMfa: true });
    const store = loadStore();
    const list = candidateIds?.length
      ? store.candidates.filter((c) => candidateIds.includes(c.id))
      : store.candidates;

    const headers = [
      'Candidate ID',
      'Full Name',
      'Email',
      'Contact Number',
      'Location',
      'Experience (Years)',
      'Latest Position',
      'Pipeline Status',
      'Resume File',
      'Applied At'
    ];

    const rows = list.map((c) => {
      const latestApp = store.applications
        .filter((a) => a.candidateId === c.id)
        .sort((a, b) => (a.appliedAt < b.appliedAt ? 1 : -1))[0];
      return [
        c.id,
        c.fullName,
        c.email,
        c.phone,
        c.location,
        c.experienceYears,
        latestApp?.positionTitle || 'N/A',
        latestApp?.status || 'New',
        c.resume?.fileLabel || 'None',
        c.createdAt.slice(0, 10)
      ];
    });

    updateStore((state) => ({
      ...state,
      auditLogs: appendAuditLog(
        state,
        session,
        'EXPORT_CANDIDATES_CSV',
        'export',
        `exp-${Date.now()}`,
        'success',
        `Authorized owner CSV export of ${rows.length} candidate records`
      )
    }));

    return {
      filename: `prostaffino-candidates-${new Date().toISOString().slice(0, 10)}.csv`,
      mimeType: 'text/csv;charset=utf-8',
      content: buildCsvDocument(headers, rows),
      rowCount: rows.length
    };
  },

  async listPipelineApplications(session) {
    session = await requireAuthorizedSession(session);
    const store = loadStore();
    const scoped =
      session.role === 'recruiter'
        ? store.applications.filter((a) => {
            const cand = store.candidates.find((c) => c.id === a.candidateId);
            return cand?.assignedToStaffId === session.id;
          })
        : store.applications;

    return scoped.map((app) => {
      const cand = store.candidates.find((c) => c.id === app.candidateId);
      const pos = store.positions.find((p) => p.id === app.positionId);
      return {
        ...app,
        candidateName: cand?.fullName || 'Unknown',
        candidateLocation: cand?.location || '',
        candidateEmail: cand?.email || '',
        positionVisibility: pos?.visibility || 'published'
      };
    });
  },

  async transitionApplicationStatus(session, applicationId, nextStatus) {
    session = await requireAuthorizedSession(session);
    const now = new Date().toISOString();
    updateStore((state) => {
      const app = state.applications.find((a) => a.id === applicationId);
      if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
      const cand = state.candidates.find((c) => c.id === app.candidateId);
      if (session.role === 'recruiter' && cand?.assignedToStaffId !== session.id) {
        throw new ApiError(403, 'FORBIDDEN', 'You can only update assigned applications.');
      }

      return {
        ...state,
        applications: state.applications.map((a) =>
          a.id === applicationId
            ? {
                ...a,
                status: nextStatus,
                updatedAt: now,
                history: [
                  ...(a.history || []),
                  {
                    id: `h-${Date.now()}`,
                    from: a.status,
                    to: nextStatus,
                    actor: session.name,
                    at: now
                  }
                ]
              }
            : a
        ),
        auditLogs: appendAuditLog(
          state,
          session,
          'UPDATE_APPLICATION_STATUS',
          'application',
          applicationId,
          'success',
          `Changed status from ${app.status} -> ${nextStatus}`
        )
      };
    });
  },

  async listJobs(session) {
    session = await requireAuthorizedSession(session);
    const store = loadStore();
    return store.positions.map((pos) => ({
      ...pos,
      applicationCount: store.applications.filter(
        (a) => a.positionId === pos.id || a.positionTitle === pos.title
      ).length
    }));
  },

  async saveJob(session, jobPayload) {
    session = await requireAuthorizedSession(session, { roles: ['owner', 'admin'] });
    const now = new Date().toISOString();
    let savedJob = null;

    updateStore((state) => {
      const existing = jobPayload.id ? state.positions.find((p) => p.id === jobPayload.id) : null;
      if (existing) {
        savedJob = {
          ...existing,
          ...jobPayload,
          updatedAt: now,
          closedAt: jobPayload.visibility === 'closed' ? existing.closedAt || now : null
        };
        return {
          ...state,
          positions: state.positions.map((p) => (p.id === existing.id ? savedJob : p)),
          auditLogs: appendAuditLog(
            state,
            session,
            'UPDATE_JOB_POSITION',
            'job_position',
            savedJob.id,
            'success',
            `Updated "${savedJob.title}" (visibility: ${savedJob.visibility})`
          )
        };
      }

      const slug = jobPayload.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

      savedJob = {
        id: `pos-${Date.now()}`,
        slug,
        title: jobPayload.title,
        company: jobPayload.company || 'ProStaffino Client Partner',
        industry: jobPayload.industry || 'Customer Support',
        department: jobPayload.department || 'Operations',
        location: jobPayload.location || 'Bengaluru, KA',
        workType: jobPayload.workType || 'Full-time • On-site',
        experience: jobPayload.experience || '1–3 years',
        compensation: jobPayload.compensation || 'Competitive',
        skills: Array.isArray(jobPayload.skills) ? jobPayload.skills : [],
        description: jobPayload.description || '',
        visibility: jobPayload.visibility || 'published',
        clientScope: jobPayload.clientScope || 'General',
        createdAt: now,
        updatedAt: now,
        closedAt: jobPayload.visibility === 'closed' ? now : null
      };

      return {
        ...state,
        positions: [savedJob, ...state.positions],
        auditLogs: appendAuditLog(
          state,
          session,
          'CREATE_JOB_POSITION',
          'job_position',
          savedJob.id,
          'success',
          `Created job position "${savedJob.title}" (${savedJob.visibility})`
        )
      };
    });

    return savedJob;
  },

  async setJobVisibility(session, jobId, visibility) {
    session = await requireAuthorizedSession(session, { roles: ['owner', 'admin'] });
    const now = new Date().toISOString();
    updateStore((state) => {
      const target = state.positions.find((p) => p.id === jobId);
      if (!target) throw new ApiError(404, 'NOT_FOUND', 'Position not found.');

      return {
        ...state,
        positions: state.positions.map((p) =>
          p.id === jobId
            ? {
                ...p,
                visibility,
                updatedAt: now,
                closedAt: visibility === 'closed' ? now : null
              }
            : p
        ),
        auditLogs: appendAuditLog(
          state,
          session,
          `JOB_VISIBILITY_${visibility.toUpperCase()}`,
          'job_position',
          jobId,
          'success',
          `Changed "${target.title}" visibility to ${visibility} (existing applications preserved)`
        )
      };
    });
  },

  async listCorporateEnquiries(session) {
    session = await requireAuthorizedSession(session, { roles: ['owner', 'admin'] });
    return loadStore().corporateEnquiries;
  },

  async updateCorporateEnquiry(session, enquiryId, patch) {
    session = await requireAuthorizedSession(session, { roles: ['owner', 'admin'] });
    updateStore((state) => ({
      ...state,
      corporateEnquiries: state.corporateEnquiries.map((e) =>
        e.id === enquiryId ? { ...e, ...patch } : e
      ),
      auditLogs: appendAuditLog(
        state,
        session,
        'UPDATE_CORPORATE_ENQUIRY',
        'corporate_enquiry',
        enquiryId,
        'success',
        `Updated corporate enquiry (${Object.keys(patch).join(', ')})`
      )
    }));
  },

  async addEnquiryNote(session, enquiryId, body) {
    session = await requireAuthorizedSession(session, { roles: ['owner', 'admin'] });
    const trimmed = String(body || '').trim();
    if (!trimmed) throw new ApiError(400, 'INVALID_NOTE', 'Note cannot be empty.');
    updateStore((state) => ({
      ...state,
      corporateEnquiries: state.corporateEnquiries.map((e) =>
        e.id === enquiryId
          ? {
              ...e,
              notes: [
                {
                  id: `enote-${Date.now()}`,
                  author: `${session.name} (${session.role})`,
                  body: trimmed,
                  createdAt: new Date().toISOString()
                },
                ...(e.notes || [])
              ]
            }
          : e
      )
    }));
  },

  async generateReport(session, { reportType, format, fromDate, toDate }) {
    const isPiiReport = reportType === 'candidates';
    session = await requireAuthorizedSession(session, {
      roles: isPiiReport ? ['owner'] : ['owner', 'admin'],
      requireRecentMfa: isPiiReport
    });

    const store = loadStore();
    let headers = [];
    let rows = [];
    let title = 'ProStaffino Report';

    if (reportType === 'traffic') {
      title = 'Website Traffic & Telemetry Report';
      headers = ['Date', 'Visitors', 'Page Views', 'Forms Started', 'Forms Submitted', 'Abandonment', 'Upload Errors'];
      rows = store.analyticsDays
        .filter((d) => filterByDateRange(d.date, fromDate, toDate))
        .map((d) => [d.date, d.visitors, d.pageViews, d.formsStarted, d.formsSubmitted, d.formsAbandoned, d.uploadFailures]);
    } else if (reportType === 'recruitment') {
      title = 'Recruitment Pipeline Summary Report';
      headers = ['Application ID', 'Position', 'Status', 'Assigned Staff', 'Applied Date'];
      rows = store.applications
        .filter((a) => filterByDateRange(a.appliedAt, fromDate, toDate))
        .map((a) => [a.id, a.positionTitle, a.status, a.assignedStaffName, a.appliedAt.slice(0, 10)]);
    } else if (reportType === 'job_wise') {
      title = 'Job-Wise Application Breakdown';
      headers = ['Position', 'Department', 'Location', 'Visibility', 'Total Applications', 'Selected'];
      rows = store.positions.map((p) => {
        const apps = store.applications.filter(
          (a) => (a.positionId === p.id || a.positionTitle === p.title) && filterByDateRange(a.appliedAt, fromDate, toDate)
        );
        return [
          p.title,
          p.department,
          p.location,
          p.visibility,
          apps.length,
          apps.filter((a) => a.status === 'Selected').length
        ];
      });
    } else if (reportType === 'conversion') {
      title = 'Form Conversion & Funnel Report';
      headers = ['Position', 'Card Views', 'Clicks', 'Form Starts', 'Submissions', 'Completion Rate %'];
      rows = store.analyticsBreakdowns.positionInteractions.map((p) => [
        p.positionTitle,
        p.views,
        p.clicks,
        p.starts,
        p.submits,
        `${((p.submits / Math.max(1, p.starts)) * 100).toFixed(1)}%`
      ]);
    } else if (reportType === 'enquiries') {
      title = 'Corporate Enquiries Report';
      headers = ['Company', 'Contact Person', 'Email', 'Phone', 'Est. Volume', 'Status', 'Date'];
      rows = store.corporateEnquiries
        .filter((e) => filterByDateRange(e.enquiryDate, fromDate, toDate))
        .map((e) => [e.companyName, e.contactPerson, e.email, e.phone, e.estimatedVolume, e.status, e.enquiryDate.slice(0, 10)]);
    } else if (reportType === 'candidates') {
      return this.exportCandidatesCsv(session);
    }

    updateStore((state) => ({
      ...state,
      auditLogs: appendAuditLog(
        state,
        session,
        `GENERATE_REPORT_${String(format || 'CSV').toUpperCase()}`,
        'report',
        reportType,
        'success',
        `Generated ${reportType} report (${format}, ${rows.length} rows)`
      )
    }));

    return {
      title,
      headers,
      rows,
      format,
      filename: `prostaffino-${reportType}-${new Date().toISOString().slice(0, 10)}.${
        format === 'excel' ? 'xls' : format === 'pdf' ? 'pdf' : 'csv'
      }`,
      csvContent: buildCsvDocument(headers, rows)
    };
  },

  async getSecurityState(session) {
    session = await requireAuthorizedSession(session, { roles: ['owner', 'admin'] });
    const store = loadStore();
    return {
      auditLogs: store.auditLogs,
      retention: store.retention
    };
  },

  async updateRetentionPolicy(session, patch) {
    session = await requireAuthorizedSession(session, { roles: ['owner'], requireRecentMfa: true });
    let nextRetention = null;
    updateStore((state) => {
      nextRetention = {
        ...state.retention,
        ...patch,
        version: (state.retention?.version || 1) + 1
      };
      return {
        ...state,
        retention: nextRetention,
        auditLogs: appendAuditLog(
          state,
          session,
          'UPDATE_RETENTION_POLICY',
          'retention_policy',
          String(nextRetention.version),
          'success',
          `Updated retention policy v${nextRetention.version} (candidates: ${nextRetention.candidateRetentionDays}d)`
        )
      };
    });
    return nextRetention;
  },

  async resetDemoStore(session) {
    session = await requireAuthorizedSession(session, { roles: ['owner'] });
    return resetStore();
  }
};
