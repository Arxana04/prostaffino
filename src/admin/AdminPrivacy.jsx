import React, { useState } from 'react';
import { staffApi } from '../services/staffApi';
import { button, Choice, formatDate, input, PageFeedback, panel, secondary, usePage, useRecord } from './AdminCollection';

const route = '/admin/privacy-requests';
const stateLabels = { verified: 'Verified', in_review: 'In review', resolved: 'Resolved', denied: 'Denied' };
const typeLabels = { access: 'Data access', correction: 'Correction', withdrawal: 'Consent withdrawal', deletion: 'Deletion' };
const approval = { correction: 'approved_correction', withdrawal: 'approved_withdrawal', deletion: 'approved_deletion' };

function PrivacyActions({ record, session, onRequireStepUp, reload }) {
  const owner = session.role === 'owner';
  const assignees = usePage(owner ? staffApi.privacyReviewers : emptyPage);
  const [assigned, setAssigned] = useState('');
  const [holdDate, setHoldDate] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [queued, setQueued] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const open = record.status === 'verified' || record.status === 'in_review';

  async function run(action, done, refresh = true) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(done);
      if (refresh) reload();
    } catch (failure) {
      if (failure.code === 'RECENT_MFA_REQUIRED') onRequireStepUp();
      else setError(failure.message);
    } finally { setBusy(false); }
  }

  return (
    <>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="text-sm font-medium text-[#004D4D]">{notice}</p>}
      {open && (
        <section className={panel}>
          <h3 className="font-bold">Staff review</h3>
          {owner && <form className="space-y-2" onSubmit={event => {
            event.preventDefault();
            void run(() => staffApi.updatePrivacyCase(record.id, { reviewerId: assigned }), 'Reviewer assigned.');
          }}>
            <Choice label="Admin reviewer" page={assignees} value={assigned} onChange={setAssigned}
              getLabel={staff => staff.displayName} disabled={busy} />
            <button className={secondary} type="submit" disabled={busy || !assigned}>Assign reviewer</button>
          </form>}
          {record.status === 'verified' && (
            <button className={button} type="button" disabled={busy}
              onClick={() => void run(() => staffApi.updatePrivacyCase(record.id, { status: 'in_review' }), 'Review started.')}>Start review</button>
          )}
          {record.status === 'in_review' && (
            <div className="flex flex-wrap gap-2">
              {approval[record.type] && record.candidate && (
                <button className={button} type="button" disabled={busy} onClick={() => void run(() =>
                  staffApi.updatePrivacyCase(record.id, { status: 'resolved', resolutionCode: approval[record.type] }),
                'Approval recorded.')}>Approve {record.type}</button>
              )}
              <button className={secondary} type="button" disabled={busy} onClick={() => void run(() =>
                staffApi.updatePrivacyCase(record.id, { status: 'resolved', resolutionCode: 'review_completed' }),
              'Review marked complete.')}>Complete review</button>
              <button className={secondary} type="button" disabled={busy} onClick={() => void run(() =>
                staffApi.updatePrivacyCase(record.id, { status: 'denied', resolutionCode: 'declined' }),
              'Request declined.')}>Decline request</button>
            </div>
          )}
          {!record.candidateId && <p className="text-sm text-[#486865]">No candidate is linked. Verify the person’s identity separately before taking action.</p>}
        </section>
      )}
      {owner && record.candidate && (
        <section className={panel}>
          <h3 className="font-bold">Preservation hold</h3>
          {record.candidate.holdUntil && <p className="text-sm">Hold until {formatDate(record.candidate.holdUntil)}</p>}
          <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
            event.preventDefault();
            const until = new Date(holdDate).toISOString();
            void run(() => staffApi.setCandidateHold(record.candidateId, until), 'Preservation hold saved.');
          }}>
            <label className="space-y-1 text-sm font-semibold">Hold through date and time
              <input className={input} type="datetime-local" value={holdDate} onChange={event => setHoldDate(event.target.value)} required />
            </label>
            <button className={secondary} type="submit" disabled={busy || !holdDate}>Set hold</button>
            {record.candidate.holdUntil && <button className={secondary} type="button" disabled={busy}
              onClick={() => void run(() => staffApi.setCandidateHold(record.candidateId, null), 'Preservation hold lifted.')}>Lift hold</button>}
          </form>
        </section>
      )}
      {owner && record.candidate && record.status === 'resolved' && record.resolutionCode === 'approved_deletion' && (
        <section className={panel}>
          <h3 className="font-bold">Approved deletion</h3>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-1" />
            <span>Permanently delete the linked candidate record and private résumés.</span>
          </label>
          <button className="rounded-lg bg-rose-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
            type="button" disabled={!confirmed || busy || queued} onClick={() => void run(async () => {
              await staffApi.queueCandidatePurge(record.candidateId, { reasonCode: 'verified_privacy_request', privacyRequestId: record.id });
              setQueued(true);
            }, 'Deletion queued.', false)}>Queue deletion</button>
        </section>
      )}
    </>
  );
}

const emptyPage = async () => ({ items: [], nextCursor: null });

function PrivacyDetail({ id, onNavigate, session, onRequireStepUp }) {
  const { record, failure, reload } = useRecord(id, staffApi.privacyCase);
  return <div className="space-y-4">
    <button type="button" className={secondary} onClick={() => onNavigate(route)}>Back to privacy requests</button>
    {failure && <p role="alert" className="text-sm text-rose-800">{failure}</p>}
    {!failure && !record && <p role="status">Loading privacy case…</p>}
    {record && <>
      <section className={panel}>
        <h2 className="text-lg font-bold">{typeLabels[record.type]}</h2>
        <p className="text-sm text-[#486865]">{stateLabels[record.status]} · Due {formatDate(record.dueAt)}</p>
        {record.candidate && <p className="break-words text-sm">{record.candidate.fullName} · {record.candidate.email}</p>}
      </section>
      <PrivacyActions {...{ record, session, reload, onRequireStepUp }} />
    </>}
  </div>;
}

function PrivacyList({ onNavigate }) {
  const [revision, setRevision] = useState(0);
  const page = usePage(staffApi.privacyCases, revision);
  return <section className={panel}>
    <button className={secondary} type="button" onClick={() => setRevision(value => value + 1)}>Refresh</button>
    {page.items.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D1EAE6] pt-3">
      <div>
        <h2 className="font-bold">{typeLabels[item.type]}</h2>
        <p className="text-sm text-[#486865]">{stateLabels[item.status]} · Due {formatDate(item.dueAt)}</p>
      </div>
      <button className={secondary} type="button" onClick={() => onNavigate(route + '?case=' + encodeURIComponent(item.id))}>Open case</button>
    </article>)}
    <PageFeedback page={page} empty="No verified cases in your scope." />
  </section>;
}

export default function AdminPrivacy({ privacyId, ...props }) {
  return privacyId ? <PrivacyDetail key={privacyId} id={privacyId} {...props} /> : <PrivacyList onNavigate={props.onNavigate} />;
}
