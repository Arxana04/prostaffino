import React, { useEffect, useState } from 'react';
import { staffApi } from '../services/staffApi';

const field = 'border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-white w-full';
const button = 'px-4 py-2 rounded-lg bg-[#008080] text-white text-sm font-bold disabled:opacity-50';

export default function AdminStaff({ session, onRequireStepUp }) {
  const [records, setRecords] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState('');
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState({ displayName: '', email: '', role: 'recruiter' });

  useEffect(() => {
    let current = true;
    staffApi.staff().then(page => {
      if (!current) return;
      setRecords(page.items);
      setCursor(page.nextCursor);
      setFailure(null);
    }).catch(error => {
      if (!current) return;
      setRecords([]);
      setCursor(null);
      setFailure(error);
    });
    return () => { current = false; };
  }, [session.recentMfaUntil, revision]);

  async function perform(action, success) {
    setStatus('');
    setFailure(null);
    setBusy(true);
    try {
      await action();
      setStatus(success);
      setRevision(value => value + 1);
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  }

  async function showMore() {
    setBusy(true);
    try {
      const page = await staffApi.staff(cursor);
      setRecords(previous => [...previous, ...page.items]);
      setCursor(page.nextCursor);
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {failure && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {failure.message}
          {failure.code === 'RECENT_MFA_REQUIRED' && (
            <button className="ml-3 underline font-bold" type="button" onClick={onRequireStepUp}>Verify authenticator</button>
          )}
        </div>
      )}
      {status && <p role="status" className="text-sm text-[#004D4D]">{status}</p>}
      <form className="rounded-xl border border-[#D1EAE6] bg-white p-5 space-y-4" onSubmit={event => {
        event.preventDefault();
        void perform(async () => {
          await staffApi.invite(invite);
          setInvite({ displayName: '', email: '', role: 'recruiter' });
        }, 'Invitation sent to the local test inbox.');
      }}>
        <h2 className="font-bold text-[#102E2C]">Invite staff</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold space-y-1">
            <span>Display name</span>
            <input className={field} required minLength={2} maxLength={120} value={invite.displayName}
              onChange={event => setInvite({ ...invite, displayName: event.target.value })} />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Email</span>
            <input className={field} type="email" required value={invite.email}
              onChange={event => setInvite({ ...invite, email: event.target.value })} />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Role</span>
            <select className={field} value={invite.role} onChange={event => setInvite({ ...invite, role: event.target.value })}>
              <option value="recruiter">Recruiter</option><option value="admin">Admin</option><option value="owner">Owner</option>
            </select>
          </label>
        </div>
        <button className={button} type="submit" disabled={busy}>Send invitation</button>
      </form>
      <div className="rounded-xl border border-[#D1EAE6] bg-white p-5 space-y-3">
        <h2 className="font-bold text-[#102E2C]">Staff accounts</h2>
        {records.map(record => (
          <div key={record.id} className="flex justify-between items-center gap-3 flex-wrap border-t border-[#E0F0ED] pt-3">
            <div>
              <p className="font-semibold text-sm">{record.displayName}</p>
              <p className="text-xs text-[#486865]">{record.email} · {record.status}</p>
            </div>
            <div className="flex items-center gap-2">
              <select aria-label={'Role for ' + record.displayName} className={field} value={record.role}
                disabled={busy || session.staffId === record.id}
                onChange={event => void perform(() => staffApi.updateStaff(record.id, { role: event.target.value }), 'Staff role updated.')}>
                <option value="recruiter">Recruiter</option><option value="admin">Admin</option><option value="owner">Owner</option>
              </select>
              {record.status !== 'invited' && record.id !== session.staffId && (
                <button type="button" disabled={busy} className="text-xs font-bold text-[#008080] hover:underline"
                  onClick={() => void perform(() => staffApi.updateStaff(record.id, {
                    status: record.status === 'active' ? 'inactive' : 'active',
                  }), 'Staff account updated.')}>
                  {record.status === 'active' ? 'Deactivate' : 'Reactivate'}
                </button>
              )}
            </div>
          </div>
        ))}
        {cursor && <button type="button" className="text-sm font-bold text-[#008080]" disabled={busy} onClick={() => void showMore()}>Show more</button>}
      </div>
    </div>
  );
}

export function RecruitmentCounts({ assignedOnly }) {
  const [counts, setCounts] = useState(null);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let current = true;
    staffApi.dashboard().then(value => { if (current) setCounts(value); })
      .catch(error => { if (current) setFailure(error.message); });
    return () => { current = false; };
  }, []);
  if (failure) return <p role="alert">{failure}</p>;
  if (!counts) return <p role="status">Loading recruitment totals…</p>;
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-[#D1EAE6] bg-white p-5">
        <dt className="text-sm text-[#486865]">{assignedOnly ? 'Assigned candidates' : 'Active candidates'}</dt>
        <dd className="text-2xl font-bold">{counts.candidateCount}</dd>
      </div>
      <div className="rounded-xl border border-[#D1EAE6] bg-white p-5">
        <dt className="text-sm text-[#486865]">{assignedOnly ? 'Assigned open requirements' : 'Open requirements'}</dt>
        <dd className="text-2xl font-bold">{counts.openRequirementCount}</dd>
      </div>
    </dl>
  );
}
