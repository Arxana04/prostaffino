import {
  INITIAL_ANALYTICS_BREAKDOWNS,
  INITIAL_ANALYTICS_DAYS,
  INITIAL_APPLICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CANDIDATES,
  INITIAL_CORPORATE_ENQUIRIES,
  INITIAL_POSITIONS,
  INITIAL_RETENTION_SETTINGS
} from './adminMockData.js';

const STORAGE_KEY = 'prostaffino_platform_store_v2';
const STORE_EVENT = 'prostaffino-store-updated';

export const DEFAULT_PARTNERS = [
  {
    id: 'iks',
    name: 'IKS Health',
    sector: 'Healthcare Enablement',
    description:
      'Partnering across clinical support, care coordination, and healthcare operations roles helping medical teams deliver stronger patient outcomes.',
    logoType: 'image',
    logoSrc: '/images/logos/iks-health.png',
    anchorStyle: { left: '9.09%', bottom: '75.70%' }
  },
  {
    id: 'data-marshall',
    name: 'Data Marshall',
    sector: 'Data & Revenue Ops',
    description:
      'Connecting skilled back-office, data analytics, and revenue-cycle specialists with technology-driven healthcare and enterprise operations.',
    logoType: 'image',
    logoSrc: '/images/logos/data-marshall.png',
    anchorStyle: { left: '27.84%', top: '70.38%' }
  },
  {
    id: 'medusind',
    name: 'Medusind',
    sector: 'Healthcare & RCM',
    description:
      'Partnering across US healthcare revenue cycle management, medical billing, coding, and patient support operations.',
    logoType: 'image',
    logoSrc: '/images/logos/medusind.png',
    anchorStyle: { left: '46.78%', bottom: '75.70%' }
  },
  {
    id: 'transcom',
    name: 'Transcom',
    sector: 'Customer Experience & BPO',
    description:
      'Delivering multilingual customer experience, technical support, and omnichannel service specialists for global brands.',
    logoType: 'image',
    logoSrc: '/images/logos/transcom.png',
    anchorStyle: { left: '65.53%', top: '70.38%' }
  }
];

function createInitialState() {
  return {
    positions: INITIAL_POSITIONS,
    candidates: INITIAL_CANDIDATES,
    applications: INITIAL_APPLICATIONS,
    corporateEnquiries: INITIAL_CORPORATE_ENQUIRIES,
    analyticsDays: INITIAL_ANALYTICS_DAYS,
    analyticsBreakdowns: INITIAL_ANALYTICS_BREAKDOWNS,
    auditLogs: INITIAL_AUDIT_LOGS,
    retention: INITIAL_RETENTION_SETTINGS,
    partners: DEFAULT_PARTNERS
  };
}

export function loadStore() {
  try {
    if (typeof localStorage === 'undefined') return createInitialState();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    const initial = createInitialState();
    const defaultById = new Map(DEFAULT_PARTNERS.map((item) => [item.id, item]));
    let partners = Array.isArray(parsed.partners)
      ? parsed.partners.map((p) => {
          if (!p) return p;
          if (p.id === 'medicine' || p.logoType === 'medicine' || p.name === 'Medicine') {
            return defaultById.get('medusind');
          }
          const matched = defaultById.get(p.id);
          return matched ? { ...p, anchorStyle: matched.anchorStyle } : p;
        })
      : initial.partners;
    if (!partners.some((p) => p?.id === 'transcom')) {
      partners = [...partners, defaultById.get('transcom')];
    }
    return {
      positions: Array.isArray(parsed.positions) ? parsed.positions : initial.positions,
      candidates: Array.isArray(parsed.candidates) ? parsed.candidates : initial.candidates,
      applications: Array.isArray(parsed.applications) ? parsed.applications : initial.applications,
      corporateEnquiries: Array.isArray(parsed.corporateEnquiries)
        ? parsed.corporateEnquiries
        : initial.corporateEnquiries,
      analyticsDays: Array.isArray(parsed.analyticsDays) ? parsed.analyticsDays : initial.analyticsDays,
      analyticsBreakdowns: parsed.analyticsBreakdowns || initial.analyticsBreakdowns,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : initial.auditLogs,
      retention: parsed.retention ? { ...initial.retention, ...parsed.retention } : initial.retention,
      partners
    };
  } catch {
    return createInitialState();
  }
}

export function saveStore(nextState) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(STORE_EVENT));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function updateStore(updater) {
  const current = loadStore();
  const next = updater(current);
  saveStore(next);
  return next;
}

export function resetStore() {
  const fresh = createInitialState();
  saveStore(fresh);
  return fresh;
}

export function subscribeStore(callback) {
  if (typeof window === 'undefined') return () => {};
  const onCustom = () => callback(loadStore());
  const onStorage = (e) => {
    if (e.key === STORAGE_KEY) callback(loadStore());
  };
  window.addEventListener(STORE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(STORE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function addJobApplication(job, formData) {
  const now = new Date().toISOString();
  const expYears =
    formData.experience?.includes('5+')
      ? 5.0
      : formData.experience?.includes('3–5')
      ? 4.0
      : formData.experience?.includes('1–3')
      ? 2.0
      : 0.5;

  const candId = `cand-${Date.now()}`;
  const appId = `app-${Date.now()}`;
  const resId = `res-${Date.now()}`;

  return updateStore((state) => {
    const retentionDue = new Date(
      Date.now() + (state.retention?.candidateRetentionDays || 180) * 86400000
    ).toISOString();

    const newCandidate = {
      id: candId,
      fullName: formData.fullName,
      email: formData.email || `${formData.fullName.toLowerCase().replace(/[^a-z0-9]/g, '.')}@candidate.local`,
      phone: formData.phone,
      location: formData.city,
      experienceYears: expYears,
      retentionDueAt: retentionDue,
      holdUntil: null,
      assignedToStaffId: 'staff-recruiter-1',
      createdAt: now,
      resume: {
        id: resId,
        fileLabel: formData.resumeName || `${formData.fullName.replace(/\s+/g, '_')}_Resume.pdf`,
        sizeBytes: 310400,
        scanState: 'approved',
        scanVersion: 'clamav-1.4.2-intake'
      },
      notes: []
    };

    const newApp = {
      id: appId,
      candidateId: candId,
      positionId: job.id,
      positionTitle: job.title,
      clientScope: job.clientScope || job.industry || 'General',
      assignedStaffName: 'Kavya Iyer',
      status: 'New',
      appliedAt: now,
      updatedAt: now,
      history: [{ id: `h-${Date.now()}`, from: null, to: 'New', actor: 'Public Intake', at: now }]
    };

    return {
      ...state,
      candidates: [newCandidate, ...state.candidates],
      applications: [newApp, ...state.applications]
    };
  });
}

export function addEmployerRequest(formData) {
  const now = new Date().toISOString();
  return updateStore((state) => ({
    ...state,
    corporateEnquiries: [
      {
        id: `enq-${Date.now()}`,
        companyName: formData.companyName,
        contactPerson: formData.contactPerson || 'Hiring Contact',
        email: formData.email || 'contact@company.local',
        phone: formData.contactPhone,
        hiringRequirements: `${formData.roleTitle} (${formData.industry}) in ${formData.city}. Salary: ${formData.salaryRange || 'Standard'}`,
        estimatedVolume: Number(formData.estimatedVolume) || 5,
        enquiryDate: now,
        status: 'New',
        followUpAt: '',
        notes: []
      },
      ...state.corporateEnquiries
    ]
  }));
}

