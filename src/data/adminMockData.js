export const PIPELINE_STATUSES = [
  'New',
  'Contacted',
  'Shortlisted',
  'Interview',
  'Selected',
  'Rejected'
];

export const INITIAL_POSITIONS = [
  {
    id: 'pos-ar-caller',
    slug: 'ar-caller',
    title: 'AR Caller',
    company: 'ProStaffino Healthcare Network',
    industry: 'Customer Support',
    department: 'Revenue Cycle Management',
    location: 'Bengaluru, KA',
    workType: 'Full-time • On-site',
    experience: '1–3 years',
    compensation: '₹24,000 – ₹36,000 / month',
    skills: ['US Healthcare RCM', 'Denial Management', 'Insurance Follow-up'],
    description:
      'Manage insurance follow-ups, resolve unpaid claims with payers, and document accurate EOB updates for US healthcare providers.',
    visibility: 'published', // published | hidden | closed | draft
    clientScope: 'Healthcare Ops',
    createdAt: '2026-11-10T09:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    closedAt: null
  },
  {
    id: 'pos-payment-posting',
    slug: 'payment-posting',
    title: 'Payment Posting',
    company: 'ProStaffino Healthcare Network',
    industry: 'Back Office',
    department: 'Revenue Cycle Management',
    location: 'Pune, MH',
    workType: 'Full-time • On-site',
    experience: '1–4 years',
    compensation: '₹22,000 – ₹34,000 / month',
    skills: ['ERA / EOB Posting', 'Reconciliation', 'Adjustment Codes'],
    description:
      'Post electronic remittance advice (ERA) and manual EOB payments accurately, reconcile daily bank deposits, and flag variance adjustments.',
    visibility: 'published',
    clientScope: 'Healthcare Ops',
    createdAt: '2026-11-12T09:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    closedAt: null
  },
  {
    id: 'pos-medical-billing',
    slug: 'medical-billing',
    title: 'Medical Billing',
    company: 'ProStaffino Healthcare Network',
    industry: 'Back Office',
    department: 'Revenue Cycle Management',
    location: 'Hyderabad, TS',
    workType: 'Full-time • Hybrid',
    experience: '2–5 years',
    compensation: '₹28,000 – ₹44,000 / month',
    skills: ['CPT / ICD-10', 'Claims Scrubbing', 'Charge Entry'],
    description:
      'Prepare clean electronic claims, audit CPT/ICD-10 modifier accuracy, and coordinate timely claim submissions across multi-specialty clinics.',
    visibility: 'published',
    clientScope: 'Healthcare Ops',
    createdAt: '2026-11-14T09:00:00Z',
    updatedAt: '2026-12-02T11:30:00Z',
    closedAt: null
  },
  {
    id: 'pos-prior-authorization',
    slug: 'prior-authorization',
    title: 'Prior Authorization',
    company: 'ProStaffino Healthcare Network',
    industry: 'Customer Support',
    department: 'Clinical Intake & Ops',
    location: 'Chennai, TN',
    workType: 'Full-time • On-site',
    experience: '1–4 years',
    compensation: '₹25,000 – ₹38,000 / month',
    skills: ['Benefits Verification', 'Payer Portals', 'Clinical Documentation'],
    description:
      'Verify patient eligibility, submit payer prior-authorization requests with clinical notes, and track approval turnarounds before scheduled care.',
    visibility: 'published',
    clientScope: 'Healthcare Ops',
    createdAt: '2026-11-16T09:00:00Z',
    updatedAt: '2026-12-02T12:00:00Z',
    closedAt: null
  },
  {
    id: 'pos-information-technology',
    slug: 'information-technology',
    title: 'Information Technology',
    company: 'ProStaffino Tech Partners',
    industry: 'Technology',
    department: 'Engineering & IT Support',
    location: 'Bengaluru, KA',
    workType: 'Full-time • Hybrid',
    experience: '2–5 years',
    compensation: '₹50,000 – ₹85,000 / month',
    skills: ['Systems Administration', 'Full-Stack Web', 'Cloud & Security'],
    description:
      'Maintain secure enterprise IT infrastructure, support internal web applications, and automate operational reporting workflows.',
    visibility: 'published',
    clientScope: 'Enterprise Tech',
    createdAt: '2026-11-18T09:00:00Z',
    updatedAt: '2026-12-03T15:00:00Z',
    closedAt: null
  },
  {
    id: 'pos-territory-sales',
    slug: 'territory-sales-executive',
    title: 'Territory Sales Executive',
    company: 'Regional Distribution Partner',
    industry: 'Sales',
    department: 'Commercial Growth',
    location: 'Mumbai, MH',
    workType: 'Full-time • On-site',
    experience: '1–3 years',
    compensation: '₹25,000 – ₹38,000 / month',
    skills: ['B2B Sales', 'Client Onboarding', 'CRM'],
    description:
      'Manage retail distributor accounts, expand local merchant coverage, and coordinate weekly order targets across Mumbai.',
    visibility: 'published',
    clientScope: 'Retail & Sales',
    createdAt: '2026-11-20T09:00:00Z',
    updatedAt: '2026-12-03T16:00:00Z',
    closedAt: null
  },
  {
    id: 'pos-warehouse-lead',
    slug: 'warehouse-coordinator',
    title: 'Warehouse & Inventory Coordinator',
    company: 'Metro Supply Network',
    industry: 'Logistics',
    department: 'Supply Chain',
    location: 'Gurugram, HR',
    workType: 'Full-time • On-site',
    experience: '2–4 years',
    compensation: '₹24,000 – ₹34,000 / month',
    skills: ['Inventory Audit', 'Dispatch', 'WMS'],
    description:
      'Oversee daily inbound stock verification, route scheduling, and dispatch reconciliation with delivery partners.',
    visibility: 'hidden',
    clientScope: 'Logistics',
    createdAt: '2026-11-21T09:00:00Z',
    updatedAt: '2026-12-04T09:00:00Z',
    closedAt: null
  },
  {
    id: 'pos-retail-supervisor',
    slug: 'retail-store-supervisor',
    title: 'Retail Store Supervisor',
    company: 'Urban Mart Retail',
    industry: 'Retail',
    department: 'Store Operations',
    location: 'Noida, UP',
    workType: 'Full-time • On-site',
    experience: '2–5 years',
    compensation: '₹26,000 – ₹36,000 / month',
    skills: ['POS Billing', 'Floor Management', 'Stock Replenishment'],
    description:
      'Lead daily store opening/closing checklists, mentor counter sales staff, and ensure smooth customer billing.',
    visibility: 'closed',
    clientScope: 'Retail',
    createdAt: '2026-10-15T09:00:00Z',
    updatedAt: '2026-11-28T17:00:00Z',
    closedAt: '2026-11-28T17:00:00Z'
  }
];

export const INITIAL_CANDIDATES = [
  {
    id: 'cand-101',
    fullName: 'Aarav Kulkarni',
    email: 'aarav.kulkarni@example.org',
    phone: '+91 98451 11204',
    location: 'Bengaluru, KA',
    experienceYears: 2.5,
    retentionDueAt: '2027-06-01T00:00:00Z',
    holdUntil: null,
    assignedToStaffId: 'staff-recruiter-1',
    createdAt: '2026-12-04T09:20:00Z',
    resume: {
      id: 'res-101',
      fileLabel: 'Aarav_Kulkarni_RCM_CV.pdf',
      sizeBytes: 342180,
      scanState: 'approved', // approved | scanning | rejected
      scanVersion: 'clamav-1.4.2-20261204'
    },
    notes: [
      {
        id: 'note-1',
        authorName: 'Meera Nair (Admin)',
        body: 'Clear US healthcare voice clarity; handled commercial payer denials at prior firm.',
        createdAt: '2026-12-04T11:00:00Z'
      }
    ]
  },
  {
    id: 'cand-102',
    fullName: 'Priya Subramanian',
    email: 'priya.sub@example.org',
    phone: '+91 98842 44019',
    location: 'Chennai, TN',
    experienceYears: 3.0,
    retentionDueAt: '2027-06-02T00:00:00Z',
    holdUntil: null,
    assignedToStaffId: 'staff-recruiter-1',
    createdAt: '2026-12-03T15:10:00Z',
    resume: {
      id: 'res-102',
      fileLabel: 'Priya_S_PriorAuth.pdf',
      sizeBytes: 289400,
      scanState: 'approved',
      scanVersion: 'clamav-1.4.2-20261203'
    },
    notes: [
      {
        id: 'note-2',
        authorName: 'Kavya Iyer (Recruiter)',
        body: 'Strong familiarity with CoverMyMeds and Availity payer portals.',
        createdAt: '2026-12-04T09:15:00Z'
      }
    ]
  },
  {
    id: 'cand-103',
    fullName: 'Rohan Deshpande',
    email: 'rohan.deshpande@example.org',
    phone: '+91 97650 88211',
    location: 'Pune, MH',
    experienceYears: 2.0,
    retentionDueAt: '2027-05-29T00:00:00Z',
    holdUntil: null,
    assignedToStaffId: 'staff-recruiter-1',
    createdAt: '2026-12-02T12:45:00Z',
    resume: {
      id: 'res-103',
      fileLabel: 'Rohan_PaymentPosting.pdf',
      sizeBytes: 412000,
      scanState: 'approved',
      scanVersion: 'clamav-1.4.2-20261202'
    },
    notes: []
  },
  {
    id: 'cand-104',
    fullName: 'Sneha Reddy',
    email: 'sneha.reddy@example.org',
    phone: '+91 90004 71923',
    location: 'Hyderabad, TS',
    experienceYears: 4.0,
    retentionDueAt: '2027-05-27T00:00:00Z',
    holdUntil: null,
    assignedToStaffId: 'staff-recruiter-2',
    createdAt: '2026-12-01T10:30:00Z',
    resume: {
      id: 'res-104',
      fileLabel: 'Sneha_MedicalBilling_2026.pdf',
      sizeBytes: 518420,
      scanState: 'approved',
      scanVersion: 'clamav-1.4.2-20261201'
    },
    notes: [
      {
        id: 'note-3',
        authorName: 'Arjun Menon (Owner)',
        body: 'Certified CPC; shortlisted for second-round technical billing review.',
        createdAt: '2026-12-02T14:20:00Z'
      }
    ]
  },
  {
    id: 'cand-105',
    fullName: 'Vikramaditya Joshi',
    email: 'vikram.joshi@example.org',
    phone: '+91 98201 55392',
    location: 'Bengaluru, KA',
    experienceYears: 3.5,
    retentionDueAt: '2027-06-03T00:00:00Z',
    holdUntil: null,
    assignedToStaffId: 'staff-recruiter-1',
    createdAt: '2026-12-04T17:05:00Z',
    resume: {
      id: 'res-105',
      fileLabel: 'Vikram_IT_Systems.pdf',
      sizeBytes: 615300,
      scanState: 'approved',
      scanVersion: 'clamav-1.4.2-20261204'
    },
    notes: []
  },
  {
    id: 'cand-106',
    fullName: 'Aarav Kulkarni',
    email: 'aarav.kulkarni@example.org',
    phone: '+91 98451 11204',
    location: 'Bengaluru, KA',
    experienceYears: 2.5,
    retentionDueAt: '2027-06-04T00:00:00Z',
    holdUntil: null,
    assignedToStaffId: 'staff-recruiter-1',
    createdAt: '2026-12-05T07:50:00Z',
    resume: {
      id: 'res-106',
      fileLabel: 'Aarav_Updated_Resume.pdf',
      sizeBytes: 356010,
      scanState: 'scanning',
      scanVersion: null
    },
    notes: [
      {
        id: 'note-4',
        authorName: 'System Integrity Check',
        body: 'Potential duplicate phone/email detected with record cand-101.',
        createdAt: '2026-12-05T07:51:00Z'
      }
    ]
  },
  {
    id: 'cand-107',
    fullName: 'Farhan Siddiqui',
    email: 'farhan.s@example.org',
    phone: '+91 99104 38712',
    location: 'Noida, UP',
    experienceYears: 1.5,
    retentionDueAt: '2027-05-25T00:00:00Z',
    holdUntil: null,
    assignedToStaffId: 'staff-recruiter-2',
    createdAt: '2026-11-26T11:25:00Z',
    resume: {
      id: 'res-107',
      fileLabel: 'Farhan_AR_Profile.pdf',
      sizeBytes: 274100,
      scanState: 'approved',
      scanVersion: 'clamav-1.4.2-20261126'
    },
    notes: []
  },
  {
    id: 'cand-108',
    fullName: 'Nandini Verma',
    email: 'nandini.verma@example.org',
    phone: '+91 97118 60245',
    location: 'Hyderabad, TS',
    experienceYears: 2.0,
    retentionDueAt: '2027-06-04T00:00:00Z',
    holdUntil: null,
    assignedToStaffId: 'staff-recruiter-2',
    createdAt: '2026-12-05T09:10:00Z',
    resume: {
      id: 'res-108',
      fileLabel: 'Nandini_Verma_Attachment.pdf',
      sizeBytes: 198400,
      scanState: 'rejected',
      scanVersion: 'clamav-1.4.2-20261205'
    },
    notes: [
      {
        id: 'note-5',
        authorName: 'Security Scanner',
        body: 'Quarantined attachment failed structural/malware inspection; download blocked.',
        createdAt: '2026-12-05T09:12:00Z'
      }
    ]
  },
  {
    id: 'cand-109',
    fullName: 'Deepak Sharma',
    email: 'deepak.sharma@example.org',
    phone: '+91 98119 32018',
    location: 'Gurugram, HR',
    experienceYears: 3.0,
    retentionDueAt: '2027-05-20T00:00:00Z',
    holdUntil: null,
    assignedToStaffId: 'staff-recruiter-1',
    createdAt: '2026-11-22T13:15:00Z',
    resume: {
      id: 'res-109',
      fileLabel: 'Deepak_Retail_Ops.pdf',
      sizeBytes: 312800,
      scanState: 'approved',
      scanVersion: 'clamav-1.4.2-20261122'
    },
    notes: []
  },
  {
    id: 'cand-110',
    fullName: 'Lakshmi Menon',
    email: 'lakshmi.m@example.org',
    phone: '+91 94472 19044',
    location: 'Chennai, TN',
    experienceYears: 4.5,
    retentionDueAt: '2027-06-01T00:00:00Z',
    holdUntil: '2027-09-01T00:00:00Z',
    assignedToStaffId: 'staff-recruiter-1',
    createdAt: '2026-11-30T16:40:00Z',
    resume: {
      id: 'res-110',
      fileLabel: 'Lakshmi_Menon_IT.pdf',
      sizeBytes: 445900,
      scanState: 'approved',
      scanVersion: 'clamav-1.4.2-20261130'
    },
    notes: [
      {
        id: 'note-6',
        authorName: 'Meera Nair (Admin)',
        body: 'Preservation hold placed per hiring panel review until offer sign-off.',
        createdAt: '2026-12-01T10:00:00Z'
      }
    ]
  }
];

export const INITIAL_APPLICATIONS = [
  {
    id: 'app-501',
    candidateId: 'cand-101',
    positionId: 'pos-ar-caller',
    positionTitle: 'AR Caller',
    clientScope: 'Healthcare Ops',
    assignedStaffName: 'Kavya Iyer',
    status: 'Interview',
    appliedAt: '2026-12-04T09:20:00Z',
    updatedAt: '2026-12-05T09:00:00Z',
    history: [
      { id: 'h-1', from: null, to: 'New', actor: 'Public Intake', at: '2026-12-04T09:20:00Z' },
      { id: 'h-2', from: 'New', to: 'Contacted', actor: 'Kavya Iyer', at: '2026-12-04T11:30:00Z' },
      { id: 'h-3', from: 'Contacted', to: 'Shortlisted', actor: 'Meera Nair', at: '2026-12-04T16:15:00Z' },
      { id: 'h-4', from: 'Shortlisted', to: 'Interview', actor: 'Kavya Iyer', at: '2026-12-05T09:00:00Z' }
    ]
  },
  {
    id: 'app-502',
    candidateId: 'cand-101',
    positionId: 'pos-prior-authorization',
    positionTitle: 'Prior Authorization',
    clientScope: 'Healthcare Ops',
    assignedStaffName: 'Kavya Iyer',
    status: 'Contacted',
    appliedAt: '2026-12-04T09:25:00Z',
    updatedAt: '2026-12-04T13:10:00Z',
    history: [
      { id: 'h-5', from: null, to: 'New', actor: 'Public Intake', at: '2026-12-04T09:25:00Z' },
      { id: 'h-6', from: 'New', to: 'Contacted', actor: 'Kavya Iyer', at: '2026-12-04T13:10:00Z' }
    ]
  },
  {
    id: 'app-503',
    candidateId: 'cand-102',
    positionId: 'pos-prior-authorization',
    positionTitle: 'Prior Authorization',
    clientScope: 'Healthcare Ops',
    assignedStaffName: 'Kavya Iyer',
    status: 'Shortlisted',
    appliedAt: '2026-12-03T15:10:00Z',
    updatedAt: '2026-12-04T09:20:00Z',
    history: [
      { id: 'h-7', from: null, to: 'New', actor: 'Public Intake', at: '2026-12-03T15:10:00Z' },
      { id: 'h-8', from: 'New', to: 'Shortlisted', actor: 'Kavya Iyer', at: '2026-12-04T09:20:00Z' }
    ]
  },
  {
    id: 'app-504',
    candidateId: 'cand-103',
    positionId: 'pos-payment-posting',
    positionTitle: 'Payment Posting',
    clientScope: 'Healthcare Ops',
    assignedStaffName: 'Meera Nair',
    status: 'New',
    appliedAt: '2026-12-02T12:45:00Z',
    updatedAt: '2026-12-02T12:45:00Z',
    history: [
      { id: 'h-9', from: null, to: 'New', actor: 'Public Intake', at: '2026-12-02T12:45:00Z' }
    ]
  },
  {
    id: 'app-505',
    candidateId: 'cand-104',
    positionId: 'pos-medical-billing',
    positionTitle: 'Medical Billing',
    clientScope: 'Healthcare Ops',
    assignedStaffName: 'Arjun Menon',
    status: 'Selected',
    appliedAt: '2026-12-01T10:30:00Z',
    updatedAt: '2026-12-04T15:00:00Z',
    history: [
      { id: 'h-10', from: null, to: 'New', actor: 'Public Intake', at: '2026-12-01T10:30:00Z' },
      { id: 'h-11', from: 'New', to: 'Shortlisted', actor: 'Meera Nair', at: '2026-12-02T10:00:00Z' },
      { id: 'h-12', from: 'Shortlisted', to: 'Interview', actor: 'Arjun Menon', at: '2026-12-03T11:30:00Z' },
      { id: 'h-13', from: 'Interview', to: 'Selected', actor: 'Arjun Menon', at: '2026-12-04T15:00:00Z' }
    ]
  },
  {
    id: 'app-506',
    candidateId: 'cand-105',
    positionId: 'pos-information-technology',
    positionTitle: 'Information Technology',
    clientScope: 'Enterprise Tech',
    assignedStaffName: 'Meera Nair',
    status: 'Shortlisted',
    appliedAt: '2026-12-04T17:05:00Z',
    updatedAt: '2026-12-05T10:00:00Z',
    history: [
      { id: 'h-14', from: null, to: 'New', actor: 'Public Intake', at: '2026-12-04T17:05:00Z' },
      { id: 'h-15', from: 'New', to: 'Shortlisted', actor: 'Meera Nair', at: '2026-12-05T10:00:00Z' }
    ]
  },
  {
    id: 'app-507',
    candidateId: 'cand-106',
    positionId: 'pos-ar-caller',
    positionTitle: 'AR Caller',
    clientScope: 'Healthcare Ops',
    assignedStaffName: 'Kavya Iyer',
    status: 'New',
    appliedAt: '2026-12-05T07:50:00Z',
    updatedAt: '2026-12-05T07:50:00Z',
    history: [
      { id: 'h-16', from: null, to: 'New', actor: 'Public Intake', at: '2026-12-05T07:50:00Z' }
    ]
  },
  {
    id: 'app-508',
    candidateId: 'cand-107',
    positionId: 'pos-ar-caller',
    positionTitle: 'AR Caller',
    clientScope: 'Healthcare Ops',
    assignedStaffName: 'Kavya Iyer',
    status: 'Rejected',
    appliedAt: '2026-11-26T11:25:00Z',
    updatedAt: '2026-11-29T16:00:00Z',
    history: [
      { id: 'h-17', from: null, to: 'New', actor: 'Public Intake', at: '2026-11-26T11:25:00Z' },
      { id: 'h-18', from: 'New', to: 'Contacted', actor: 'Kavya Iyer', at: '2026-11-27T12:00:00Z' },
      { id: 'h-19', from: 'Contacted', to: 'Rejected', actor: 'Kavya Iyer', at: '2026-11-29T16:00:00Z' }
    ]
  },
  {
    id: 'app-509',
    candidateId: 'cand-108',
    positionId: 'pos-medical-billing',
    positionTitle: 'Medical Billing',
    clientScope: 'Healthcare Ops',
    assignedStaffName: 'Meera Nair',
    status: 'New',
    appliedAt: '2026-12-05T09:10:00Z',
    updatedAt: '2026-12-05T09:10:00Z',
    history: [
      { id: 'h-20', from: null, to: 'New', actor: 'Public Intake', at: '2026-12-05T09:10:00Z' }
    ]
  },
  {
    id: 'app-510',
    candidateId: 'cand-109',
    positionId: 'pos-retail-supervisor',
    positionTitle: 'Retail Store Supervisor',
    clientScope: 'Retail',
    assignedStaffName: 'Meera Nair',
    status: 'Selected',
    appliedAt: '2026-11-22T13:15:00Z',
    updatedAt: '2026-11-28T16:55:00Z',
    history: [
      { id: 'h-21', from: null, to: 'New', actor: 'Public Intake', at: '2026-11-22T13:15:00Z' },
      { id: 'h-22', from: 'New', to: 'Interview', actor: 'Meera Nair', at: '2026-11-25T10:30:00Z' },
      { id: 'h-23', from: 'Interview', to: 'Selected', actor: 'Meera Nair', at: '2026-11-28T16:55:00Z' }
    ]
  },
  {
    id: 'app-511',
    candidateId: 'cand-110',
    positionId: 'pos-information-technology',
    positionTitle: 'Information Technology',
    clientScope: 'Enterprise Tech',
    assignedStaffName: 'Arjun Menon',
    status: 'Interview',
    appliedAt: '2026-11-30T16:40:00Z',
    updatedAt: '2026-12-03T11:00:00Z',
    history: [
      { id: 'h-24', from: null, to: 'New', actor: 'Public Intake', at: '2026-11-30T16:40:00Z' },
      { id: 'h-25', from: 'New', to: 'Shortlisted', actor: 'Meera Nair', at: '2026-12-01T14:00:00Z' },
      { id: 'h-26', from: 'Shortlisted', to: 'Interview', actor: 'Arjun Menon', at: '2026-12-03T11:00:00Z' }
    ]
  }
];

export const INITIAL_CORPORATE_ENQUIRIES = [
  {
    id: 'enq-301',
    companyName: 'MedVantage RCM Solutions',
    contactPerson: 'Suresh Natarajan',
    email: 'suresh.n@medvantage.example.org',
    phone: '+91 98401 77210',
    hiringRequirements: 'Need 25 US Healthcare AR Callers and 10 Payment Posting specialists for night shift operations.',
    estimatedVolume: 35,
    enquiryDate: '2026-12-04T11:20:00Z',
    status: 'Reviewing', // New | Reviewing | Follow-up | Qualified | Closed
    followUpAt: '2026-12-06',
    notes: [
      {
        id: 'enote-1',
        author: 'Meera Nair (Admin)',
        body: 'Confirmed shift timings (6:30 PM – 3:30 AM IST) and Bengaluru office onboarding.',
        createdAt: '2026-12-04T15:30:00Z'
      }
    ]
  },
  {
    id: 'enq-302',
    companyName: 'CareBridge Diagnostics',
    contactPerson: 'Dr. Shalini Rao',
    email: 'talent@carebridgedx.example.org',
    phone: '+91 98802 65109',
    hiringRequirements: 'Hiring Prior Authorization coordinators and Medical Billing specialists for multi-city clinics.',
    estimatedVolume: 18,
    enquiryDate: '2026-12-03T09:45:00Z',
    status: 'Follow-up',
    followUpAt: '2026-12-07',
    notes: []
  },
  {
    id: 'enq-303',
    companyName: 'NexaCore IT Systems',
    contactPerson: 'Raghavendra Bhat',
    email: 'rbhat@nexacore.example.org',
    phone: '+91 99001 33487',
    hiringRequirements: 'Looking for L2 IT Support engineers and full-stack developers in Hyderabad & Bengaluru.',
    estimatedVolume: 12,
    enquiryDate: '2026-12-01T14:10:00Z',
    status: 'Qualified',
    followUpAt: '2026-12-05',
    notes: [
      {
        id: 'enote-2',
        author: 'Arjun Menon (Owner)',
        body: 'Requirements aligned with our active Information Technology pipeline.',
        createdAt: '2026-12-02T10:15:00Z'
      }
    ]
  },
  {
    id: 'enq-304',
    companyName: 'QuickHaul Express',
    contactPerson: 'Amitabh Khurana',
    email: 'ops@quickhaul.example.org',
    phone: '+91 98102 77341',
    hiringRequirements: 'Logistics dispatch coordinators across Delhi NCR hubs.',
    estimatedVolume: 20,
    enquiryDate: '2026-11-28T16:00:00Z',
    status: 'New',
    followUpAt: '',
    notes: []
  }
];

// Separate zero-PII daily analytics time series (90 days ending 2026-12-05)
export const INITIAL_ANALYTICS_DAYS = Array.from({ length: 90 }, (_, idx) => {
  const date = new Date('2026-12-05T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - (89 - idx));
  const isoDate = date.toISOString().slice(0, 10);

  // Smooth deterministic wave for realistic synthetic traffic
  const wave = Math.sin(idx * 0.25) * 35 + Math.cos(idx * 0.11) * 20;
  const trend = idx * 1.4;
  const visitors = Math.round(240 + trend + wave);
  const pageViews = Math.round(visitors * 2.65);
  const formsStarted = Math.round(visitors * 0.21);
  const formsSubmitted = Math.round(formsStarted * 0.64);
  const formsAbandoned = Math.max(0, formsStarted - formsSubmitted);
  const uploadFailures = Math.max(1, Math.round(formsStarted * 0.045));
  const submissionFailures = Math.max(0, Math.round(formsStarted * 0.018));

  return {
    date: isoDate,
    visitors,
    pageViews,
    formsStarted,
    formsSubmitted,
    formsAbandoned,
    uploadFailures,
    submissionFailures
  };
});

export const INITIAL_ANALYTICS_BREAKDOWNS = {
  trafficSources: [
    { source: 'Organic Search', visitors: 8420, share: 42 },
    { source: 'Direct', visitors: 5210, share: 26 },
    { source: 'LinkedIn & Referral', visitors: 3610, share: 18 },
    { source: 'Job Boards & Partner Links', visitors: 2805, share: 14 }
  ],
  devices: [
    { device: 'Mobile', share: 58 },
    { device: 'Desktop', share: 37 },
    { device: 'Tablet', share: 5 }
  ],
  geoApprox: [
    { region: 'Karnataka (Bengaluru metro)', share: 28 },
    { region: 'Maharashtra (Mumbai / Pune)', share: 24 },
    { region: 'Telangana (Hyderabad)', share: 18 },
    { region: 'Tamil Nadu (Chennai)', share: 14 },
    { region: 'Delhi NCR & North', share: 16 }
  ],
  popularPages: [
    { path: '/', label: 'Home & Job Discovery', views: 29410, avgTime: '2m 18s' },
    { path: '/#featured-jobs', label: 'Featured Openings', views: 14820, avgTime: '3m 05s' },
    { path: '/#categories', label: 'Browse by Category', views: 8940, avgTime: '1m 42s' },
    { path: '/#employers', label: 'Employers & Hiring', views: 6120, avgTime: '2m 10s' },
    { path: '/#how-it-works', label: 'How It Works', views: 4380, avgTime: '1m 24s' }
  ],
  ctaClicks: [
    { ctaId: 'hero_find_job', label: 'Hero: Find a Job', clicks: 3120 },
    { ctaId: 'apply_now_modal', label: 'Job Card: Apply Now', clicks: 2480 },
    { ctaId: 'hero_start_hiring', label: 'Hero: Start Hiring', clicks: 1290 },
    { ctaId: 'industry_wave_more', label: 'Industry Wave: + More connections', clicks: 940 }
  ],
  positionInteractions: [
    { positionTitle: 'AR Caller', views: 4120, clicks: 890, starts: 410, submits: 274 },
    { positionTitle: 'Medical Billing', views: 3490, clicks: 720, starts: 335, submits: 218 },
    { positionTitle: 'Prior Authorization', views: 2980, clicks: 615, starts: 284, submits: 186 },
    { positionTitle: 'Payment Posting', views: 2640, clicks: 540, starts: 245, submits: 158 },
    { positionTitle: 'Information Technology', views: 3810, clicks: 790, starts: 350, submits: 212 }
  ]
};

export const INITIAL_AUDIT_LOGS = [
  {
    id: 'aud-901',
    actorName: 'Arjun Menon',
    actorRole: 'owner',
    action: 'EXPORT_CANDIDATES_CSV',
    resourceType: 'export',
    resourceId: 'exp-2026-12-04',
    outcome: 'success',
    details: 'Exported filtered candidate CSV (Position: Medical Billing, 18 rows)',
    occurredAt: '2026-12-04T18:12:00Z'
  },
  {
    id: 'aud-902',
    actorName: 'Meera Nair',
    actorRole: 'admin',
    action: 'DOWNLOAD_RESUME_AUTHORIZED',
    resourceType: 'resume',
    resourceId: 'res-104',
    outcome: 'success',
    details: 'Issued 60s signed download link after verifying clean ClamAV verdict',
    occurredAt: '2026-12-04T16:40:00Z'
  },
  {
    id: 'aud-903',
    actorName: 'Kavya Iyer',
    actorRole: 'recruiter',
    action: 'UPDATE_APPLICATION_STATUS',
    resourceType: 'application',
    resourceId: 'app-501',
    outcome: 'success',
    details: 'Transitioned application app-501 from Shortlisted -> Interview',
    occurredAt: '2026-12-05T09:00:00Z'
  },
  {
    id: 'aud-904',
    actorName: 'Security Scanner',
    actorRole: 'system',
    action: 'RESUME_SCAN_REJECTED',
    resourceType: 'resume',
    resourceId: 'res-108',
    outcome: 'denied',
    details: 'Blocked download access for res-108 (ClamAV verdict: rejected)',
    occurredAt: '2026-12-05T09:12:00Z'
  }
];

export const INITIAL_RETENTION_SETTINGS = {
  version: 2,
  candidateRetentionDays: 180,
  auditRetentionDays: 365,
  signedUrlTtlSeconds: 60,
  mfaMaxAgeMinutes: 15,
  requireMalwareCleanForDownload: true,
  anonymizeAnalytics: true
};
