import React, { useCallback, useEffect, useState } from 'react';
import { staffApi } from '../services/staffApi';
import { button, formatDate, input, PageFeedback, panel, secondary, usePage } from './AdminCollection';

const alerts = {
  dead_jobs: 'Background jobs exhausted retries',
  delayed_jobs: 'Background jobs overdue',
  rejected_resumes: 'Résumés rejected by ClamAV',
  storage_budget: 'Résumé storage approaching its limit',
  low_disk_space: 'Local volume low on space',
  auth_denials: 'Repeated sign-in or MFA denials',
  overdue_privacy: 'Privacy review deadlines missed',
  high_download_count: 'Résumé download threshold exceeded',
  scanner_unavailable: 'Scanner unavailable or signatures stale',
};

function RetentionForm({ policy, onSave, busy }) {
  const [days, setDays] = useState({
    candidateDays: policy.candidateDays, auditDays: policy.auditDays, backupDays: policy.backupDays,
  });
  return <form className={panel} onSubmit={event => {
    event.preventDefault();
    onSave({
      expectedVersion: policy.version, noticeVersion: policy.noticeVersion,
      candidateDays: Number(days.candidateDays), auditDays: Number(days.auditDays), backupDays: Number(days.backupDays),
    });
  }}>
    <h2 className="font-bold">Retention policy</h2>
    <p className="text-sm text-[#486865]">{policy.version ? 'Version ' + policy.version : 'Local defaults'}
      {' · '}{policy.noticeVersion}</p>
    <div className="grid gap-3 sm:grid-cols-3">
      {[
        ['candidateDays', 'Candidate retention (days)'],
        ['auditDays', 'Audit retention (days)'],
        ['backupDays', 'Backup reconciliation window (days)'],
      ].map(([key, label]) => <label key={key} className="space-y-1 text-sm font-semibold">{label}
        <input className={input} disabled={busy} type="number" min={1} max={3650} required value={days[key]}
          onChange={event => {
            const value = event.target.value;
            setDays(previous => ({ ...previous, [key]: value }));
          }} />
      </label>)}
    </div>
    <p className="text-sm text-[#486865]">Candidate retention changes apply to new submissions. Activating the policy starts audit expiry.</p>
    <button className={button} disabled={busy} type="submit">Activate policy version</button>
  </form>;
}

export default function AdminSecurity({ session, onRequireStepUp }) {
  const [revision, setRevision] = useState(0);
  const [policy, setPolicy] = useState(null);
  const [operational, setOperational] = useState(null);
  const [status, setStatus] = useState('');
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const [requiresMfa, setRequiresMfa] = useState(false);
  const fetchAudit = useCallback((cursor, signal) => staffApi.auditEvents(cursor, signal), []);
  const audit = usePage(fetchAudit, revision);

  useEffect(() => {
    const controller = new AbortController();
    setFailure('');
    setRequiresMfa(false);
    setPolicy(null);
    setOperational(null);
    const fail = error => {
      if (controller.signal.aborted) return;
      if (error.code === 'RECENT_MFA_REQUIRED') setRequiresMfa(true);
      else setFailure(error.message);
    };
    void staffApi.retention(controller.signal).then(data => {
      if (!controller.signal.aborted) setPolicy(data);
    }).catch(fail);
    void staffApi.operationalAlerts(controller.signal).then(data => {
      if (!controller.signal.aborted) setOperational(data.items);
    }).catch(fail);
    return () => controller.abort();
  }, [revision]);

  useEffect(() => { setRevision(value => value + 1); }, [session.recentMfaUntil]);

  async function save(value) {
    setBusy(true);
    setFailure('');
    setStatus('');
    try {
      const updated = await staffApi.saveRetention(value);
      setStatus('Retention policy version ' + updated.version + ' activated.');
      setRevision(previous => previous + 1);
    } catch (error) {
      if (error.code === 'RECENT_MFA_REQUIRED') setRequiresMfa(true);
      else setFailure(error.message);
    } finally { setBusy(false); }
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <button className={secondary} type="button" onClick={() => setRevision(value => value + 1)}>Refresh</button>
      {requiresMfa && <button className={button} type="button" onClick={onRequireStepUp}>Verify authenticator</button>}
      {requiresMfa && <p className="text-sm text-[#486865]">A recent authenticator check is required.</p>}
    </div>
    {failure && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{failure}</p>}
    {status && <p role="status" className="text-sm text-[#004D4D]">{status}</p>}
    {policy && <RetentionForm key={policy.version} policy={policy} busy={busy} onSave={value => void save(value)} />}
    {!requiresMfa && <section className={panel}>
      <h2 className="font-bold">Operational alerts</h2>
      {!operational && !failure && <p role="status" className="text-sm text-[#486865]">Loading alerts…</p>}
      {operational?.length === 0 && <p className="text-sm text-[#486865]">No operational alerts.</p>}
      {operational?.map(item => <div key={item.id} className="flex flex-wrap justify-between gap-2 border-t border-[#D1EAE6] pt-3 text-sm">
        <span className="font-semibold">{alerts[item.code] || 'Maintenance alert'}</span>
        <span className="text-[#486865]">{formatDate(item.createdAt)} · {item.state} · {item.attempts} attempts</span>
      </div>)}
    </section>}
    {!requiresMfa && <section className={panel}>
      <h2 className="font-bold">Audit events</h2>
      <div className="overflow-x-auto">
        {audit.items.length > 0 && <table className="w-full text-left text-sm">
          <thead className="text-[#486865]"><tr>
            {['Time', 'Action', 'Resource', 'Outcome', 'Request ID'].map(value => <th scope="col" className="px-2 pb-2" key={value}>{value}</th>)}
          </tr></thead>
          <tbody>{audit.items.map(item => <tr key={item.id} className="border-t border-[#D1EAE6]">
            <td className="whitespace-nowrap p-2">{new Date(item.occurredAt).toLocaleString()}</td>
            <td className="p-2 font-semibold">{item.action}</td>
            <td className="p-2">{item.resourceType}{item.resourceId && <span className="block text-xs text-[#486865]">{item.resourceId}</span>}</td>
            <td className="p-2 capitalize">{item.outcome}</td>
            <td className="p-2 font-mono text-xs">{item.requestId}</td>
          </tr>)}</tbody>
        </table>}
      </div>
      <PageFeedback page={audit} empty="No audit events." />
    </section>}
  </div>;
}
