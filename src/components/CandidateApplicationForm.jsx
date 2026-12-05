import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { getPrivacyNotice, resumeMetadata, submitCandidate } from '../services/candidateApi.js';
import { trackAnalyticsEvent } from '../services/analyticsClient.js';

const field = 'w-full rounded-lg border border-[#D1EAE6] bg-[#F5FBFA] px-3.5 py-2.5 text-sm text-[#102E2C] focus:outline-none focus:border-[#008080]';

export default function CandidateApplicationForm({ job, onClose, onBusyChange }) {
  const [notice, setNotice] = useState(null);
  const [noticeError, setNoticeError] = useState('');
  const [noticeAttempt, setNoticeAttempt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const previous = useRef(null);
  const started = useRef(false);
  const submitted = useRef(false);
  const positionSlug = job?.slug || job?.id;

  useEffect(() => {
    const control = new AbortController();
    getPrivacyNotice(control.signal).then(setNotice).catch(() => {
      if (!control.signal.aborted) setNoticeError('The privacy notice could not be loaded.');
    });
    return () => control.abort();
  }, [noticeAttempt]);

  const analytics = (event) => trackAnalyticsEvent(event, {
    formType: 'application',
    ...(positionSlug ? { positionSlug } : {}),
  });

  useEffect(() => () => {
    if (started.current && !submitted.current) trackAnalyticsEvent('form_abandoned', {
      formType: 'application', ...(positionSlug ? { positionSlug } : {}),
    });
  }, [positionSlug]);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setBusy(true);
    onBusyChange?.(true);
    try {
      const resume = form.get('resume');
      const qualifications = String(form.get('qualifications')).trim();
      const manifest = {
        fullName: String(form.get('fullName')).trim(),
        email: String(form.get('email')).trim().toLowerCase(),
        phone: String(form.get('phone')).replace(/\s|\(|\)|-/g, ''),
        location: String(form.get('location')).trim(),
        experienceYears: Number(form.get('experienceYears')),
        preferredRole: String(form.get('preferredRole')).trim(),
        ...(qualifications ? { qualifications } : {}),
        recruitmentConsent: form.get('consent') === 'on',
        privacyNoticeAcknowledged: form.get('acknowledgement') === 'on',
        privacyNoticeVersion: notice.version,
        resumeSha256: await resumeMetadata(resume),
      };
      const signature = JSON.stringify(manifest);
      if (previous.current?.signature !== signature) previous.current = { signature, key: crypto.randomUUID() };
      const result = await submitCandidate(manifest, resume, previous.current.key);
      previous.current = null;
      submitted.current = true;
      analytics('form_submitted');
      setMessage(result.message);
    } catch (failure) {
      const suffix = failure.retryAfter > 0 ? ' Retry in ' + failure.retryAfter + ' seconds.' : '';
      setError((failure.message || 'The application could not be submitted.') + suffix);
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  if (message) {
    return (
      <div role="status" className="text-center py-6 space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#E0F7F4] text-[#008080] flex items-center justify-center mx-auto">
          <Check className="w-6 h-6" aria-hidden="true" />
        </div>
        <p className="text-lg font-bold text-[#102E2C]">{message}</p>
        {onClose
          ? <button type="button" onClick={onClose} className="text-sm font-bold text-[#008080]">Done</button>
          : <a href="/" className="text-sm font-bold text-[#008080] hover:underline">Back to homepage</a>}
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} onFocus={() => {
      if (!started.current) {
        started.current = true;
        analytics('form_started');
      }
    }}>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-semibold space-y-1">
          <span>Full name</span>
          <input className={field} name="fullName" autoComplete="name" required minLength={2} maxLength={120} />
        </label>
        <label className="text-xs font-semibold space-y-1">
          <span>Email</span>
          <input className={field} type="email" name="email" autoComplete="email" required maxLength={254} />
        </label>
        <label className="text-xs font-semibold space-y-1">
          <span>Phone with country code</span>
          <input className={field} type="tel" name="phone" autoComplete="tel" placeholder="+91 98765 43210" required maxLength={30} />
        </label>
        <label className="text-xs font-semibold space-y-1">
          <span>Location</span>
          <input className={field} name="location" autoComplete="address-level2" required minLength={2} maxLength={160} />
        </label>
        <label className="text-xs font-semibold space-y-1">
          <span>Years of experience</span>
          <input className={field} type="number" name="experienceYears" min={0} max={80} step={0.5} required />
        </label>
        <label className="text-xs font-semibold space-y-1">
          <span>Preferred role</span>
          <input className={field} name="preferredRole" defaultValue={job?.title ?? ''} required minLength={2} maxLength={160} />
        </label>
      </div>
      <label className="block text-xs font-semibold space-y-1">
        <span>Qualifications (optional)</span>
        <textarea className={field} name="qualifications" rows={2} maxLength={1000} />
      </label>
      <label className="block text-xs font-semibold space-y-1">
        <span>Résumé (PDF, up to 5 MB)</span>
        <input className={field} type="file" name="resume" accept="application/pdf,.pdf" required />
      </label>
      {notice && (
        <>
          <details className="text-xs rounded-lg border border-[#D1EAE6] bg-[#F5FBFA] p-3">
            <summary className="cursor-pointer font-bold text-[#008080]">Read the recruitment privacy notice</summary>
            <p className="mt-2 leading-relaxed text-[#486865]">{notice.text}</p>
          </details>
          <label className="flex gap-2 items-start text-xs">
            <input type="checkbox" name="acknowledgement" required className="accent-[#008080]" />
            <span>I have read the recruitment privacy notice.</span>
          </label>
          <label className="flex gap-2 items-start text-xs">
            <input type="checkbox" name="consent" required className="accent-[#008080]" />
            <span>I consent to ProStaffino processing my application for recruitment.</span>
          </label>
        </>
      )}
      {noticeError && (
        <p role="alert" className="text-xs text-rose-800">
          {noticeError}{' '}
          <button type="button" className="underline" onClick={() => {
            setNoticeError('');
            setNoticeAttempt(attempt => attempt + 1);
          }}>Retry</button>
        </p>
      )}
      <button type="submit" disabled={!notice || busy} className="w-full rounded-lg bg-[#008080] px-4 py-3 text-sm font-bold text-white hover:bg-[#004D4D] disabled:opacity-60">
        {busy ? 'Submitting…' : 'Submit application'}
      </button>
    </form>
  );
}
