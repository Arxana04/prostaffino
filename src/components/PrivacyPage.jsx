import React, { useEffect, useRef, useState } from 'react';
import SubmissionChallenge from './SubmissionChallenge';
import { getPrivacyNotice } from '../services/candidateApi';

const field = 'w-full rounded-lg border border-[#D1EAE6] bg-[#F5FBFA] px-3 py-2 text-sm';
const button = 'rounded-lg bg-[#008080] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#004D4D] disabled:opacity-50';

export default function PrivacyPage() {
  const [proof] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('proof'));
  const [talentNetwork] = useState(() => new URLSearchParams(window.location.search).get('notice') === 'talent-network');
  const [type, setType] = useState('access');
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [challengeAttempt, resetChallenge] = useState(0);
  const pending = useRef(false);
  const idempotency = useRef(null);

  useEffect(() => {
    if (proof) window.history.replaceState({}, '', '/privacy');
    const controller = new AbortController();
    getPrivacyNotice(controller.signal, talentNetwork)
      .then(result => { if (result && !controller.signal.aborted) setNotice(result.text); })
      .catch(() => {});
    return () => controller.abort();
  }, [proof, talentNetwork]);

  async function submit(event) {
    event.preventDefault();
    if (pending.current || (!proof && !turnstileToken)) return;
    pending.current = true;
    setBusy(true);
    setError('');
    const headers = { 'Content-Type': 'application/json' };
    const fields = { type, email: email.trim().toLowerCase() };
    const body = proof ? { proofToken: proof } : { ...fields, turnstileToken };
    if (!proof) {
      const payload = JSON.stringify(fields);
      if (idempotency.current?.payload !== payload) idempotency.current = { payload, key: crypto.randomUUID() };
      headers['Idempotency-Key'] = idempotency.current.key;
    }
    try {
      const result = await fetch('/api/v1/public/privacy-requests' + (proof ? '/verify' : ''), {
        method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
      });
      if (result.status !== 202) {
        const data = await result.json().catch(() => null);
        throw new Error(data?.error?.message || 'The request could not be sent. Try again.');
      }
      setSent(true);
      setEmail('');
    } catch (failure) {
      setError(failure.name === 'TimeoutError' ? 'The request took too long. Try again.' : failure.message);
    } finally {
      pending.current = false;
      if (!proof) {
        setTurnstileToken('');
        resetChallenge(attempt => attempt + 1);
      }
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F5FBFA] px-4 py-10 text-[#102E2C] sm:py-16">
      <div className="mx-auto max-w-xl space-y-5">
        <a className="text-sm font-semibold text-[#008080] hover:underline" href="/">Back to ProStaffino</a>
        <section className="space-y-4 rounded-2xl border border-[#D1EAE6] bg-white p-5 shadow-subtle sm:p-7">
          <h1 className="text-2xl font-bold">{proof ? 'Verify a privacy request' : 'Privacy requests'}</h1>
          {sent ? <p role="status" className="rounded-lg bg-[#E0F7F4] p-3 text-sm">
            {proof ? 'We received your verification submission. Valid requests move to staff review.'
              : 'We received your request. If the address is on file, we will send a verification link.'}
          </p> : <form className="space-y-4" onSubmit={submit}>
            {proof ? <p className="text-sm text-[#486865]">Confirm that you opened the link from your mailbox so staff can review your request.</p>
              : <>
                <label className="block space-y-1 text-sm font-semibold">Request type
                  <select className={field} value={type} onChange={event => setType(event.target.value)} disabled={busy}>
                    <option value="access">Access my data</option>
                    <option value="correction">Correct my data</option>
                    <option value="withdrawal">Withdraw consent</option>
                    <option value="deletion">Request deletion</option>
                  </select>
                </label>
                <label className="block space-y-1 text-sm font-semibold">Email used on your application
                  <input className={field} type="email" required maxLength={254} autoComplete="email" value={email}
                    onChange={event => setEmail(event.target.value)} disabled={busy} />
                </label>
              </>}
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
            {!proof && <SubmissionChallenge key={challengeAttempt} action="privacy" onToken={setTurnstileToken} />}
            <button className={button} type="submit" disabled={busy || (!proof && !turnstileToken)}>
              {busy ? 'Sending…' : proof ? 'Confirm verification' : 'Send privacy request'}
            </button>
          </form>}
        </section>
        {notice && <section className="space-y-2 text-sm text-[#486865]">
          <h2 className="font-bold text-[#102E2C]">Recruitment privacy notice</h2>
          <p className="whitespace-pre-wrap">{notice}</p>
        </section>}
      </div>
    </main>
  );
}
