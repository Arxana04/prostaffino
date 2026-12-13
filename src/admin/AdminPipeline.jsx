import React, { useState, useRef } from 'react';
import { staffApi } from '../services/staffApi';
import { button, formatDate, input, PageFeedback, panel, secondary, usePage } from './AdminCollection';
import { nextStatuses, stageLabels } from './applicationStages';

export default function AdminPipeline({ session, onNavigate }) {
  const [view, setView] = useState('board');
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const page = usePage(staffApi.pipeline, revision);
  const canUpdate = session.permissions.includes('application:update');

  async function move(application, status) {
    if (!status || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await staffApi.updateApplication(application.id, status, application.version);
      setRevision(value => value + 1);
    } catch (failure) {
      setError(failure.message);
      if (failure.status === 409) setRevision(value => value + 1);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function renderActions(item) {
    return (
      <div className="space-y-2">
        <button type="button" className="text-left text-xs font-bold text-[#008080] hover:underline"
          onClick={() => onNavigate('/admin/candidates?candidate=' + encodeURIComponent(item.candidateId))}>
          Open candidate
        </button>
        {canUpdate && nextStatuses[item.status]?.length > 0 && (
          <select aria-label={'Move ' + item.candidateName + ' to stage'} className={input}
            value="" disabled={busy} onChange={event => move(item, event.target.value)}>
            <option value="">Move to stage</option>
            {nextStatuses[item.status].map(status => <option key={status} value={status}>{stageLabels[status]}</option>)}
          </select>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {['board', 'table'].map(mode => (
          <button key={mode} type="button" className={view === mode ? button : secondary}
            aria-pressed={view === mode} onClick={() => setView(mode)}>{mode === 'board' ? 'Pipeline Board' : 'Applications Table'}</button>
        ))}
        <button type="button" className={secondary} disabled={busy} onClick={() => setRevision(value => value + 1)}>Refresh</button>
      </div>
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      {view === 'board' && page.items.length > 0 && (
        <div className="grid grid-flow-col auto-cols-[minmax(13rem,1fr)] gap-3 overflow-x-auto pb-2">
          {Object.entries(stageLabels).map(([stage, label]) => (
            <section key={stage} className={panel}>
              <h2 className="text-sm font-extrabold">{label}</h2>
              {page.items.filter(item => item.status === stage).map(item => (
                <article key={item.id} className="space-y-2 rounded-lg border border-[#D1EAE6] bg-[#F5FBFA] p-3">
                  <h3 className="break-words text-sm font-bold">{item.candidateName}</h3>
                  <p className="break-words text-xs text-[#486865]">{item.requirementTitle}</p>
                  <p className="text-xs text-[#486865]">{formatDate(item.createdAt)}</p>
                  {renderActions(item)}
                </article>
              ))}
            </section>
          ))}
        </div>
      )}
      {view === 'table' && page.items.length > 0 && (
        <div className={panel + ' overflow-x-auto'}>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#D1EAE6] text-[#486865]">
              <tr>{['Candidate', 'Requirement', 'Stage', 'Linked', 'Actions'].map(label => <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#D1EAE6]">
              {page.items.map(item => (
                <tr key={item.id}>
                  <th scope="row" className="px-3 py-2">{item.candidateName}</th>
                  <td className="px-3 py-2">{item.requirementTitle}</td>
                  <td className="px-3 py-2">{stageLabels[item.status]}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatDate(item.createdAt)}</td>
                  <td className="min-w-40 px-3 py-2">{renderActions(item)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PageFeedback page={page} empty="No linked applications in your pipeline." />
    </div>
  );
}
