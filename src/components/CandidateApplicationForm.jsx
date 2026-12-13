import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { ctcOptions, experienceOptions, noticeOptions, relocationOptions } from '../data/talentApplication';
import { getPrivacyNotice, resumeMetadata, submitCandidate } from '../services/candidateApi.js';
import { trackAnalyticsEvent } from '../services/analyticsClient.js';
import SubmissionChallenge from './SubmissionChallenge';

const field = 'block w-full rounded-lg border border-[#AECFCB] bg-[#F5FBFA] px-3.5 py-2.5 text-sm text-[#102E2C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008080]';
const label = 'block space-y-1.5 text-sm font-semibold';
const pairedLabel = 'flex min-w-0 flex-col gap-1.5 text-sm font-semibold';
const legend = 'mb-4 text-lg font-extrabold text-[#102E2C]';
const help = 'block text-sm font-normal text-[#486865]';
const pairedHelp = help + ' sm:grow';
const checkbox = 'mt-0.5 h-4 w-4 shrink-0 accent-[#008080]';

function Options({ options, placeholder }) {
  return <><option value="">{placeholder}</option>
    {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</>;
}

export default function CandidateApplicationForm({ job, onClose, onBusyChange }) {
  const [notice, setNotice] = useState(null);
  const [noticeError, setNoticeError] = useState('');
  const [noticeAttempt, setNoticeAttempt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ctc, setCtc] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [challengeAttempt, resetChallenge] = useState(0);
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const previous = useRef(null);
  const started = useRef(false);
  const submitted = useRef(false);
  const receipt = useRef(null);
  const positionSlug = job?.slug;

  useEffect(() => {
    const control = new AbortController();
    getPrivacyNotice(control.signal, true).then(setNotice).catch(() => {
      if (!control.signal.aborted) setNoticeError('The privacy notice could not be loaded.');
    });
    return () => control.abort();
  }, [noticeAttempt]);

  useEffect(() => { if (message) receipt.current?.focus(); }, [message]);

  const analytics = event => trackAnalyticsEvent(event, {
    formType: 'application', ...(positionSlug ? { positionSlug } : {}),
  });

  useEffect(() => () => {
    if (started.current && !submitted.current) trackAnalyticsEvent('form_abandoned', {
      formType: 'application', ...(positionSlug ? { positionSlug } : {}),
    });
  }, [positionSlug]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!notice || !turnstileToken || pending.current) return;
    pending.current = true;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const value = name => String(form.get(name) ?? '').trim();
    setError('');
    setBusy(true);
    onBusyChange?.(true);
    try {
      const resume = form.get('resume');
      const { format, sha256 } = await resumeMetadata(resume);
      const currentCtc = ctc === 'amount' ? { preference: ctc, amountLpa: value('amountLpa') }
        : ctc ? { preference: ctc } : undefined;
      const manifest = {
        fullName: value('fullName'),
        email: value('email').toLowerCase(),
        phone: value('phone').replace(/[\s()-]/g, ''),
        location: value('location'),
        ...(positionSlug ? { sourceJobSlug: positionSlug, preferredRole: job.title } : {}),
        talentProfile: {
          relocation: value('relocation'),
          experienceBand: value('experienceBand'),
          ...(currentCtc ? { currentCtc } : {}),
          noticePeriod: value('noticePeriod'),
          keySkills: value('keySkills'),
          accuracyConfirmed: form.get('accuracy') === 'on',
        },
        recruitmentConsent: form.get('consent') === 'on',
        privacyNoticeAcknowledged: form.get('consent') === 'on',
        privacyNoticeVersion: notice.version,
        resumeFormat: format,
        resumeSha256: sha256,
      };
      const signature = JSON.stringify(manifest);
      if (previous.current?.signature !== signature) previous.current = { signature, key: crypto.randomUUID() };
      const result = await submitCandidate({ ...manifest, turnstileToken }, resume, previous.current.key);
      previous.current = null;
      submitted.current = true;
      setMessage(result.message);
    } catch (failure) {
      analytics('submission_failure');
      if (failure.code === 'NOTICE_VERSION_CHANGED') {
        formElement.elements.consent.checked = false;
        setNotice(null);
        setNoticeError('');
        setNoticeAttempt(attempt => attempt + 1);
      }
      if (failure.code === 'IDEMPOTENCY_CONFLICT') previous.current = null;
      const suffix = failure.retryAfter > 0 ? ' Retry in ' + failure.retryAfter + ' seconds.' : '';
      const detail = failure.name === 'TimeoutError' ? 'The request took too long. Try again.' : failure.message;
      setError((detail || 'The profile could not be submitted.') + suffix);
    } finally {
      pending.current = false;
      setTurnstileToken('');
      resetChallenge(attempt => attempt + 1);
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  if (message) {
    return (
      <div ref={receipt} tabIndex={-1} role="status" className="space-y-4 py-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E0F7F4] text-[#008080]">
          <Check className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-lg font-bold">Profile submitted</p>
        <p className="text-sm text-[#486865]">Our recruitment team will contact you if your profile aligns with suitable opportunities.</p>
        {onClose
          ? <button type="button" onClick={onClose} className="text-sm font-bold text-[#004D4D]">Done</button>
          : <a href="/#featured-jobs" className="text-sm font-bold text-[#004D4D] hover:underline">Back to jobs</a>}
      </div>
    );
  }

  return (
    <form className="space-y-7" onSubmit={handleSubmit} onFocus={() => {
      if (!started.current) { started.current = true; analytics('form_started'); }
    }}>
      <p className="text-sm text-[#486865]">* Required fields.</p>
      <fieldset disabled={busy}>
        <legend className={legend}>Personal Information</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={pairedLabel}><span id="legal-name-label">Full Name (as per Government ID) *</span>
            <small id="legal-name-help" className={pairedHelp}>Enter your full legal name.</small>
            <input className={field} name="fullName" autoComplete="name" aria-labelledby="legal-name-label" aria-describedby="legal-name-help" required minLength={2} maxLength={120} />
          </label>
          <label className={pairedLabel}><span id="contact-number-label">Contact Number *</span>
            <small id="contact-number-help" className={pairedHelp}>Enter your active mobile number with country code.</small>
            <input className={field} type="tel" name="phone" autoComplete="tel" aria-labelledby="contact-number-label" aria-describedby="contact-number-help" placeholder="+91 98765 43210" required maxLength={30} />
          </label>
          <label className={pairedLabel}><span id="application-email-label">Email Address *</span>
            <small id="application-email-help" className={pairedHelp}>Enter your active email address.</small>
            <input className={field} type="email" name="email" autoComplete="email" aria-labelledby="application-email-label" aria-describedby="application-email-help" required maxLength={254} />
          </label>
          <label className={pairedLabel}><span id="application-location-label">Current Location *</span>
            <small id="application-location-help" className={pairedHelp}>Enter your current city and state.</small>
            <input className={field} name="location" aria-labelledby="application-location-label" aria-describedby="application-location-help" required minLength={2} maxLength={160} />
          </label>
          <label className={label}><span className="block">Are you willing to relocate? *</span>
            <select className={field} name="relocation" required><Options options={relocationOptions} placeholder="Select an option" /></select>
          </label>
        </div>
      </fieldset>
      <fieldset disabled={busy} className="border-t border-[#D1EAE6] pt-4">
        <legend className={legend}>Professional Information</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}><span id="application-experience-label">Total Work Experience *</span>
            <small id="application-experience-help" className={help}>Select your total professional experience.</small>
            <select className={field} name="experienceBand" required aria-labelledby="application-experience-label" aria-describedby="application-experience-help"><Options options={experienceOptions} placeholder="Select experience" /></select>
          </label>
          <div className="space-y-2">
            <label className={label}><span id="application-ctc-label">Current CTC (optional)</span>
              <small id="application-ctc-help" className={help}>Enter your current annual CTC in INR.</small>
              <select className={field} name="ctc" value={ctc} onChange={event => setCtc(event.target.value)} aria-labelledby="application-ctc-label" aria-describedby="application-ctc-help">
                <Options options={ctcOptions} placeholder="Select an option" />
              </select>
            </label>
            {ctc === 'amount' && <label className={label}>Amount in LPA *
              <input className={field} name="amountLpa" type="text" inputMode="decimal" pattern="[0-9]{1,6}(\.[0-9]{1,2})?" maxLength={9} placeholder="e.g. 12.50" required />
            </label>}
          </div>
          <label className={label}><span className="block">Notice Period *</span>
            <select className={field} name="noticePeriod" required><Options options={noticeOptions} placeholder="Select notice period" /></select>
          </label>
          <label className={label + ' sm:col-span-2'}><span id="application-skills-label">Key Skills *</span>
            <small id="application-skills-help" className={help}>Mention your primary professional skills and areas of expertise.</small>
            <textarea className={field} name="keySkills" rows={3} aria-labelledby="application-skills-label" aria-describedby="application-skills-help" maxLength={600} required />
          </label>
        </div>
      </fieldset>
      <fieldset disabled={busy} className="border-t border-[#D1EAE6] pt-4">
        <legend className={legend}>Resume</legend>
        <label className={label}><span id="application-resume-label">Upload Your Latest Resume *</span>
          <input className={field + ' file:mr-3 file:rounded-md file:border-0 file:bg-[#E0F7F4] file:px-3 file:py-1.5 file:font-semibold file:text-[#004D4D]'} type="file"
            name="resume" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required aria-labelledby="application-resume-label" aria-describedby="application-resume-help" />
          <small id="application-resume-help" className={help}>Accepted formats: PDF and DOCX. Maximum file size: 5 MB.</small>
        </label>
      </fieldset>
      <fieldset disabled={busy} className="space-y-4 border-t border-[#D1EAE6] pt-4">
        <legend className={legend}>Declaration &amp; Privacy</legend>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="accuracy" required className={checkbox} />
          <span>I confirm that the information provided is accurate to the best of my knowledge. *</span>
        </label>
        <div className="flex items-start gap-3 text-sm">
          <input id="talent-consent" type="checkbox" name="consent" required className={checkbox} />
          <div>
            <label htmlFor="talent-consent">I consent to Pro Staffino processing and retaining my submitted information and resume for recruitment purposes and relevant career opportunities, as described in the Privacy Policy. *</label>
            <a href="/privacy?notice=talent-network" target="_blank" rel="noopener" className="mt-1 block w-fit font-semibold text-[#004D4D] underline">Read the Privacy Policy (opens in a new tab)</a>
          </div>
        </div>
        {notice && <details className="rounded-lg border border-[#D1EAE6] bg-[#F5FBFA] p-3 text-sm">
          <summary className="cursor-pointer font-semibold text-[#004D4D]">Recruitment privacy notice</summary>
          <p className="mt-2 leading-relaxed text-[#486865]">{notice.text}</p>
        </details>}
        {noticeError && <p role="alert" className="text-sm text-rose-800">{noticeError}{' '}
          <button type="button" className="underline" onClick={() => {
            setNoticeError('');
            setNoticeAttempt(attempt => attempt + 1);
          }}>Retry</button>
        </p>}
      </fieldset>
      <SubmissionChallenge key={challengeAttempt} action="application" onToken={setTurnstileToken} />
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="space-y-3">
        <button type="submit" disabled={!notice || !turnstileToken || busy} className="w-full rounded-lg bg-[#008080] px-6 py-3 text-sm font-bold text-white hover:bg-[#004D4D] disabled:opacity-60 sm:w-auto">
          {busy ? 'Submitting…' : 'Submit Profile'}
        </button>
        <p className="text-sm leading-relaxed text-[#486865]">Your information will be kept confidential and accessed only by authorised personnel for permitted recruitment purposes. Our team will contact you if your profile aligns with suitable opportunities.</p>
      </div>
    </form>
  );
}
