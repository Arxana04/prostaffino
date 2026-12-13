// Zero-PII Public Analytics Tracker
// Strictly separates behavioral telemetry from candidate PII (names, emails, phones, resumes, raw inputs).

const ANALYTICS_STORAGE_KEY = 'prostaffino_anon_telemetry_v1';

const BLOCKED_PII_KEYS = new Set([
  'fullname',
  'full_name',
  'name',
  'email',
  'businessemail',
  'business_email',
  'phone',
  'mobile',
  'contact',
  'contactphone',
  'resume',
  'resumefile',
  'filename',
  'filebytes',
  'password',
  'token',
  'notes',
  'description'
]);

const ALLOWED_EVENTS = new Set([
  'page_view',
  'job_interaction',
  'cta_click',
  'form_started',
  'form_abandoned',
  'form_submitted',
  'upload_failure',
  'submission_failure'
]);

export function sanitizeAnalyticsPayload(eventName, rawProps = {}) {
  if (!ALLOWED_EVENTS.has(eventName)) {
    throw new Error(`Disallowed analytics event: ${eventName}`);
  }

  const cleanProps = {};
  for (const [key, value] of Object.entries(rawProps || {})) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (BLOCKED_PII_KEYS.has(normalizedKey)) {
      continue;
    }
    if (
      typeof value === 'string' &&
      (/\S+@\S+\.\S+/.test(value) || /\+?\d[\d\s-]{7,}/.test(value))
    ) {
      // Never allow email-like or phone-like strings into telemetry
      continue;
    }
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      cleanProps[key] = value;
    }
  }

  return {
    eventName,
    occurredAt: new Date().toISOString(),
    deviceType:
      typeof window !== 'undefined' && window.innerWidth < 768
        ? 'Mobile'
        : typeof window !== 'undefined' && window.innerWidth < 1024
        ? 'Tablet'
        : 'Desktop',
    props: cleanProps
  };
}

const metricPages = new Set(['home', 'about', 'apply', 'employers', 'contact', 'privacy']);
const metricForms = new Set(['application', 'enquiry', 'privacy']);
const formEvents = new Set(['form_started', 'form_abandoned', 'upload_failure', 'submission_failure']);

export function trackAnalyticsEvent(event, { page, formType } = {}) {
  let context;
  if (event === 'page_view' && metricPages.has(page)) context = page;
  if (event === 'cta_click') context = 'site';
  if (event === 'job_interaction') context = 'job';
  if (formEvents.has(event) && metricForms.has(formType)) context = formType;
  if (!context || typeof window === 'undefined') return;

  void fetch('/api/v1/public/website-metrics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, context }),
    credentials: 'omit',
    keepalive: true,
  }).catch(() => {});
}

export function getRecordedAnonymousEvents() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(ANALYTICS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
