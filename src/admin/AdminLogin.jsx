import React, { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react';
import { demoEnabled } from '../services/demoStaffApi.js';
import { staffApi } from '../services/staffApi';

const inputStyle = 'w-full px-3.5 py-2.5 bg-[#F5FBFA] border border-[#D1EAE6] rounded-lg text-sm focus:outline-none focus:border-[#008080]';

export default function AdminLogin({ onLoginSuccess }) {
  const [entry] = useState(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const flow = params.get('flow');
    return { flow: ['invite', 'recover'].includes(flow) ? flow : null, proof: params.get('proof') };
  });
  const [stage, setStage] = useState(entry.flow && entry.proof ? entry.flow : 'login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [factor, setFactor] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [demoRole, setDemoRole] = useState('owner');

  useEffect(() => {
    if (entry.proof) window.history.replaceState({}, '', '/admin/login');
  }, [entry.proof]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (stage === 'login') {
        const login = await staffApi.login(identifier, password);
        setPassword('');
        setFactor(login.stage === 'mfa_enrollment_required'
          ? await staffApi.enroll()
          : { factorId: login.factors[0].id });
        setStage('mfa');
      } else if (stage === 'mfa') {
        const authorized = await staffApi.verify(factor.factorId, code);
        setFactor(null);
        onLoginSuccess(authorized);
      } else if (stage === 'request') {
        await staffApi.requestRecovery(identifier);
        setMessage('If the account is active, a reset link will appear in the local test inbox.');
      } else if (stage === 'recover') {
        await staffApi.exchangeRecovery(entry.proof);
        setStage('password');
      } else {
        if (stage === 'invite') await staffApi.acceptInvitation(entry.proof, password);
        else await staffApi.resetPassword(password);
        setPassword('');
        setStage('login');
        setMessage('Password saved. Sign in to continue.');
      }
    } catch (failure) {
      setError(failure.message || 'The request could not be completed.');
    } finally {
      setBusy(false);
    }
  }

  function switchStage(next) {
    setStage(next);
    setFactor(null);
    setPassword('');
    setCode('');
    setError('');
    setMessage('');
  }

  const title = {
    login: 'Staff Console Sign In', mfa: factor?.qr ? 'Set up your authenticator' : 'Verify your authenticator',
    request: 'Reset staff password', recover: 'Verify password reset', password: 'Choose a new password',
    invite: 'Accept staff invitation',
  }[stage];

  return (
    <div className="min-h-screen bg-[#F5FBFA] flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      <div className="absolute -top-36 -right-36 w-96 h-96 rounded-full blur-[120px] opacity-35 pointer-events-none bg-[#008080]" />
      <div className="absolute -bottom-36 -left-36 w-96 h-96 rounded-full blur-[120px] opacity-40 pointer-events-none bg-[#9AD9D2]" />
      <div className="w-full max-w-md relative z-10 bg-white rounded-2xl border border-[#D1EAE6] shadow-elevated overflow-hidden">
        <div className="bg-[#E0F7F4] px-7 py-6 border-b border-[#D1EAE6] flex items-center justify-between">
          <div>
            <img src="/images/prostaffino-logo.png" alt="ProStaffino" className="h-7 w-auto object-contain mb-2" />
            <h1 className="text-base font-extrabold text-[#102E2C]">{title}</h1>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#004D4D] text-[#E0F7F4] flex items-center justify-center shrink-0">
            {stage === 'mfa' ? <KeyRound className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
          </div>
        </div>
        <form onSubmit={submit} className="p-7 space-y-5">
          {error && <p role="alert" className="p-3 rounded-lg bg-rose-50 text-sm text-rose-800">{error}</p>}
          {message && <p role="status" className="p-3 rounded-lg bg-[#E0F7F4] text-sm text-[#102E2C]">{message}</p>}
          {(stage === 'login' || stage === 'request') && (
            <label className="block text-xs font-bold space-y-1.5">
              <span>Staff ID or email</span>
              <input className={inputStyle} required autoComplete="username" value={identifier} onChange={event => setIdentifier(event.target.value)} />
            </label>
          )}
          {(stage === 'login' || stage === 'invite' || stage === 'password') && (
            <label className="block text-xs font-bold space-y-1.5">
              <span>{stage === 'login' ? 'Password' : 'New password'}</span>
              <input className={inputStyle} type="password" required minLength={stage === 'login' ? 1 : 12} maxLength={256}
                autoComplete={stage === 'login' ? 'current-password' : 'new-password'}
                value={password} onChange={event => setPassword(event.target.value)} />
            </label>
          )}
          {stage === 'mfa' && (
            <>
              {factor.qr && (
                <div className="space-y-3 text-sm text-[#486865]">
                  <p>Scan this QR code with your authenticator app, then enter the code it generates.</p>
                  <img src={factor.qr} alt="Authenticator enrollment QR code" className="w-44 h-44 mx-auto" />
                  <details>
                    <summary className="cursor-pointer font-semibold text-[#008080]">Enter a setup key instead</summary>
                    <code className="block mt-2 break-all select-all text-xs">{new URL(factor.provisioningUri).searchParams.get('secret')}</code>
                  </details>
                </div>
              )}
              <label className="block text-xs font-bold space-y-1.5">
                <span>Six-digit authenticator code</span>
                <input className={inputStyle + ' text-center tracking-[0.4em]'} inputMode="numeric"
                  autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6}
                  value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} />
              </label>
            </>
          )}
          <button type="submit" disabled={busy} className="w-full py-3 rounded-lg bg-[#008080] hover:bg-[#004D4D] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2">
            {busy ? 'Please wait…' : ({
              login: 'Continue to MFA', mfa: 'Verify and sign in', request: 'Send a reset link',
              recover: 'Verify reset link', password: 'Save password', invite: 'Set password',
            })[stage]}
            {!busy && <ArrowRight className="w-4 h-4" />}
          </button>
          <button type="button" disabled={busy} className="text-xs font-semibold text-[#008080] hover:underline"
            onClick={() => switchStage(stage === 'login' ? 'request' : 'login')}>
            {stage === 'login' ? 'Forgot password?' : 'Back to sign in'}
          </button>

          {stage === 'login' && demoEnabled && (
            <div className="pt-4 border-t border-[#D1EAE6] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#486865]">
                  Temporary Preview Access
                </span>
                <select
                  aria-label="Demo role"
                  value={demoRole}
                  onChange={(e) => setDemoRole(e.target.value)}
                  disabled={busy}
                  className="text-xs font-semibold text-[#102E2C] bg-[#F5FBFA] border border-[#D1EAE6] rounded-md px-2 py-1 focus:outline-none focus:border-[#008080]"
                >
                  <option value="owner">Owner</option>
                  <option value="admin">Admin</option>
                  <option value="recruiter">Recruiter</option>
                </select>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError('');
                  try {
                    const demoSession = await staffApi.demoSignIn(demoRole);
                    onLoginSuccess(demoSession);
                  } catch (failure) {
                    setError(failure.message || 'Could not start demo preview.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="w-full py-2.5 rounded-lg bg-[#E0F7F4] hover:bg-[#CBEFE9] border border-[#9AD9D2] text-[#004D4D] text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <span>One-tap demo login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <p className="text-[11px] leading-relaxed text-[#486865]">
                Uses sample data only. Sign in above with MFA to test hosted résumé uploads and downloads.
              </p>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
