import React, { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import useDialogFocus from './useDialogFocus';
import SubmissionChallenge from './SubmissionChallenge';
import { trackAnalyticsEvent } from '../services/analyticsClient';

const fieldClass = 'w-full rounded-lg border border-[#D1EAE6] bg-[#F5FBFA] px-3.5 py-2.5 text-sm focus:border-[#008080] focus:outline-none';
const initial = {
  companyName: '', contactName: '', businessEmail: '', phone: '', objective: '', city: '', industry: '',
  workMode: '', targetDate: '', minimum: '', maximum: '', currency: 'INR',
  capabilities: '', engagement: '', challenges: '', details: '',
};
const firstRole = { id: 0, title: '', headcount: '', skills: '', experience: '' };
const optional = (key, value) => value.trim() ? { [key]: value.trim() } : {};

export default function StartHiringModal({ isOpen, onClose, inline = false }) {
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState('');
  const [roles, setRoles] = useState([firstRole]);
  const [notice, setNotice] = useState(null);
  const [noticeError, setNoticeError] = useState(false);
  const [noticeAttempt, retryNotice] = useState(0);
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [challengeAttempt, resetChallenge] = useState(0);
  const request = useRef(null);
  const started = useRef(false);
  const pending = useRef(false);
  const nextRoleId = useRef(1);

  useEffect(() => {
    if (!inline && !isOpen) return;
    const controller = new AbortController();
    setNoticeError(false);
    fetch('/api/v1/public/corporate-enquiry-notice', { cache: 'no-store', signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('The notice is unavailable.');
        return response.json();
      }).then(result => {
        if (typeof result.version !== 'string' || typeof result.text !== 'string') throw new Error('The notice is unavailable.');
        if (!controller.signal.aborted) setNotice(result);
      }).catch(() => { if (!controller.signal.aborted) setNoticeError(true); });
    return () => controller.abort();
  }, [inline, isOpen, noticeAttempt]);

  function close() {
    if (pending.current) return;
    if (started.current && !submitted) trackAnalyticsEvent('form_abandoned', { formType: 'enquiry' });
    started.current = false;
    if (submitted) {
      setValues(initial);
      setRoles([firstRole]);
      request.current = null;
    }
    setSubmitted('');
    setAcknowledged(false);
    setTurnstileToken('');
    resetChallenge(attempt => attempt + 1);
    setError('');
    onClose?.();
  }

  const dialog = useDialogFocus(isOpen && !inline, close, busy);

  if (!isOpen && !inline) return null;

  function field(name) {
    return {
      name, className: fieldClass, value: values[name],
      onChange: event => setValues(previous => ({ ...previous, [name]: event.target.value })),
    };
  }

  function roleField(role, name) {
    return {
      className: fieldClass, value: role[name],
      onChange: event => {
        const { value } = event.target;
        setRoles(previous => previous.map(item => item.id === role.id ? { ...item, [name]: value } : item));
      },
    };
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current || !turnstileToken || !notice || !acknowledged) return;
    const phone = values.phone.trim().replace(/[\s()-]/g, '');
    const normalizedPhone = /^\d{10}$/.test(phone) ? '+91' + phone : phone;
    if (!/^\+[1-9]\d{6,14}$/.test(normalizedPhone)) {
      setError('Enter a 10-digit Indian phone number or include the international country code.');
      return;
    }
    const total = roles.reduce((sum, role) => sum + Number(role.headcount), 0);
    if (total > 10000) { setError('Enter a total headcount of 10,000 or fewer.'); return; }
    let budget;
    if (values.minimum || values.maximum) {
      if (!values.maximum || Number(values.maximum) < Math.max(1, Number(values.minimum))) {
        setError('Enter a maximum budget of at least the minimum amount.');
        return;
      }
      budget = { currency: values.currency, minimumMinor: Number(values.minimum) * 100, maximumMinor: Number(values.maximum) * 100 };
    }
    const fields = {
      companyName: values.companyName.trim(), contactName: values.contactName.trim(),
      businessEmail: values.businessEmail.trim().toLowerCase(), phone: normalizedPhone,
      brief: {
        objective: values.objective.trim(), industry: values.industry.trim(), location: values.city.trim(),
        roles: roles.map(role => ({ title: role.title.trim(), headcount: Number(role.headcount),
          ...optional('skills', role.skills), ...optional('experience', role.experience) })),
        ...optional('workMode', values.workMode), ...optional('targetDate', values.targetDate),
        ...optional('engagement', values.engagement), ...optional('capabilities', values.capabilities),
        ...optional('challenges', values.challenges), ...optional('details', values.details),
        ...(budget ? { budget } : {}),
      },
      noticeVersion: notice.version,
      privacyAcknowledged: acknowledged,
    };
    const signature = JSON.stringify(fields);
    if (request.current?.signature !== signature) request.current = { signature, key: window.crypto.randomUUID() };
    setError('');
    setBusy(true);
    pending.current = true;
    try {
      const response = await fetch('/api/v1/public/corporate-enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': request.current.key },
        body: JSON.stringify({ ...fields, turnstileToken }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json().catch(() => null);
      if (response.status !== 202 || typeof result?.reference !== 'string') {
        if (result?.error?.code === 'IDEMPOTENCY_CONFLICT') request.current = null;
        if (result?.error?.code === 'NOTICE_CHANGED') {
          setNotice(null);
          setAcknowledged(false);
          retryNotice(value => value + 1);
        }
        throw new Error(result?.error?.message || 'The enquiry could not be sent. Try again.');
      }
      setSubmitted(result.reference);
    } catch (failure) {
      trackAnalyticsEvent('submission_failure', { formType: 'enquiry' });
      setError(failure.name === 'TimeoutError' ? 'The request took too long. Try again.' : failure.message);
    } finally {
      pending.current = false;
      setTurnstileToken('');
      resetChallenge(attempt => attempt + 1);
      setBusy(false);
    }
  }

  const content = (
    <section ref={dialog} tabIndex={inline ? undefined : -1} role={inline ? undefined : 'dialog'}
      aria-modal={inline ? undefined : true} aria-labelledby="hiring-enquiry-heading"
      className="relative z-10 flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#D1EAE6] bg-white shadow-elevated">
        <header className="flex items-center justify-between gap-3 bg-[#004D4D] px-6 py-5 text-white">
          <div>
            <h2 id="hiring-enquiry-heading" className="text-lg font-extrabold">Start hiring</h2>
            <p className="mt-0.5 text-xs text-[#E0F7F4]/85">Tell us who you need and how to reach you.</p>
          </div>
          {!inline && <button type="button" onClick={close} disabled={busy} aria-label="Close hiring enquiry"
            className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25 disabled:opacity-50"><X className="w-4" /></button>}
        </header>
        <div className="overflow-y-auto p-5 sm:p-6">
          {submitted ? (
            <div role="status" className="space-y-4 py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E0F7F4] text-[#008080]">
                <Check aria-hidden="true" className="w-6" />
              </div>
              <h3 className="text-lg font-bold">Enquiry received</h3>
              <p className="text-sm text-[#486865]">Our team will review your hiring requirements.</p>
              <p className="break-all text-xs text-[#486865]">Reference {submitted}</p>
              <button type="button" onClick={close} className="rounded-lg bg-[#008080] px-6 py-2.5 text-sm font-bold text-white">{inline ? 'Send another enquiry' : 'Done'}</button>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={submit} onFocus={() => {
              if (!started.current) {
                started.current = true;
                trackAnalyticsEvent('form_started', { formType: 'enquiry' });
              }
            }}>
              {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
              <fieldset disabled={busy} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm font-semibold">Company name
                  <input {...field('companyName')} required minLength={2} maxLength={160} autoComplete="organization" />
                </label>
                <label className="space-y-1 text-sm font-semibold">Contact name
                  <input {...field('contactName')} required minLength={2} maxLength={120} autoComplete="name" />
                </label>
                <label className="space-y-1 text-sm font-semibold">Business email
                  <input {...field('businessEmail')} type="email" required maxLength={254} autoComplete="email" />
                </label>
                <label className="space-y-1 text-sm font-semibold">Phone
                  <input {...field('phone')} type="tel" required maxLength={25} autoComplete="tel" placeholder="+91 98765 43210" />
                </label>
                <label className="space-y-1 text-sm font-semibold sm:col-span-2">Hiring objective
                  <textarea {...field('objective')} required rows={2} minLength={5} maxLength={300} />
                </label>
                <label className="space-y-1 text-sm font-semibold">Industry
                  <select {...field('industry')} required>
                    <option value="">Select industry</option>
                    {['Sales', 'Retail', 'Logistics', 'Customer Support', 'Back Office', 'Technology', 'Other'].map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-sm font-semibold">Hiring location
                  <input {...field('city')} required maxLength={160} />
                </label>
                {roles.map((role, index) => <fieldset key={role.id} className="grid gap-3 rounded-lg border border-[#D1EAE6] p-3 sm:col-span-2 sm:grid-cols-2">
                  <legend className="px-1 text-sm font-bold">Role {index + 1}</legend>
                  <label className="text-sm font-semibold">Role title <input {...roleField(role, 'title')} required maxLength={120} /></label>
                  <label className="text-sm font-semibold">Number of hires <input {...roleField(role, 'headcount')} type="number" required min={1} max={10000} /></label>
                  <label className="text-sm font-semibold">Skills (optional) <input {...roleField(role, 'skills')} maxLength={180} /></label>
                  <label className="text-sm font-semibold">Experience or seniority (optional) <input {...roleField(role, 'experience')} maxLength={120} /></label>
                  {roles.length > 1 && <button type="button" className="justify-self-start text-sm font-bold text-[#004D4D] underline"
                    onClick={() => setRoles(previous => previous.filter(item => item.id !== role.id))}>Remove role {index + 1}</button>}
                </fieldset>)}
                {roles.length < 5 && <button type="button" className="justify-self-start text-sm font-bold text-[#004D4D] underline" onClick={() => {
                  const id = nextRoleId.current++;
                  setRoles(previous => [...previous, { ...firstRole, id }]);
                }}>Add another role</button>}
                <details className="space-y-3 rounded-lg border border-[#D1EAE6] p-3 sm:col-span-2">
                  <summary className="cursor-pointer text-sm font-bold">Timeline, budget and other details (optional)</summary>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-semibold">Target date <input {...field('targetDate')} type="date" /></label>
                    <label className="text-sm font-semibold">Work arrangement <select {...field('workMode')}>
                      <option value="">Select arrangement</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="on-site">On-site</option>
                    </select></label>
                    <label className="text-sm font-semibold">Budget currency <select {...field('currency')}>
                      {['INR', 'USD', 'GBP', 'EUR'].map(currency => <option key={currency}>{currency}</option>)}
                    </select></label>
                    <label className="text-sm font-semibold">Minimum budget <input {...field('minimum')} type="number" min={0} max={1000000000} /></label>
                    <label className="text-sm font-semibold">Maximum budget <input {...field('maximum')} type="number" min={1} max={1000000000} /></label>
                    <label className="text-sm font-semibold">Preferred recruitment model <input {...field('engagement')} maxLength={120} /></label>
                    <label className="text-sm font-semibold">Current recruiting capabilities <input {...field('capabilities')} maxLength={200} /></label>
                    <label className="text-sm font-semibold">Recruitment challenges <input {...field('challenges')} maxLength={200} /></label>
                    <label className="text-sm font-semibold sm:col-span-2">Additional requirements <textarea {...field('details')} rows={3} maxLength={500} /></label>
                  </div>
                </details>
              </fieldset>
              {notice && <div className="space-y-2 rounded-lg bg-[#F5FBFA] p-3 text-xs">
                <p>{notice.text} <a href="/privacy" className="font-semibold text-[#004D4D] underline">Privacy requests</a></p>
                <label className="flex items-start gap-2"><input type="checkbox" required disabled={busy} checked={acknowledged}
                  onChange={event => setAcknowledged(event.target.checked)} />I have read the enquiry privacy notice.</label>
              </div>}
              {noticeError && <p role="alert" className="text-sm text-rose-800">The privacy notice could not load. <button type="button"
                className="font-bold underline" onClick={() => retryNotice(value => value + 1)}>Retry</button></p>}
              {!notice && !noticeError && <p role="status" className="text-xs text-[#486865]">Loading privacy notice…</p>}
              <SubmissionChallenge key={challengeAttempt} action="enquiry" onToken={setTurnstileToken} />
              <button type="submit" disabled={busy || !turnstileToken || !notice || !acknowledged}
                className="w-full rounded-lg bg-[#008080] py-3 text-sm font-bold text-white hover:bg-[#004D4D] disabled:opacity-60">
                {busy ? 'Sending enquiry…' : 'Send hiring enquiry'}
              </button>
            </form>
          )}
        </div>
    </section>
  );
  return inline ? content : (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102E2C]/45 p-4 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={close} />
      {content}
    </div>
  );
}
