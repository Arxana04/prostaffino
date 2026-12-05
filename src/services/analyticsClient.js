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

export function trackAnalyticsEvent(eventName, props = {}) {
  try {
    const sanitized = sanitizeAnalyticsPayload(eventName, props);
    if (typeof localStorage === 'undefined') return sanitized;
    const raw = localStorage.getItem(ANALYTICS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = [sanitized, ...(Array.isArray(list) ? list : [])].slice(0, 500);
    localStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(next));
    return sanitized;
  } catch {
    return null;
  }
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
