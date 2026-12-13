import React, { useCallback, useRef, useState } from 'react';
import { staffApi } from '../services/staffApi';
import { button, Choice, formatDate, input, PageFeedback, panel, secondary, usePage, useRecord } from './AdminCollection';

const route = '/admin/requirements';
const labels = { draft: 'Draft', open: 'Open', paused: 'Paused', filled: 'Filled', closed: 'Closed' };
const options = {
  draft: ['open', 'closed'], open: ['paused', 'filled', 'closed'],
  paused: ['open', 'closed'], filled: ['closed'], closed: [],
};

function RequirementEditor({ record, busy, onSave }) {
  const [title, setTitle] = useState(record.title);
  const [details, setDetails] = useState(record.details);
  const [headcount, setHeadcount] = useState(record.headcount);
  const [status, setStatus] = useState(record.status);

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={event => {
      event.preventDefault();
      const values = { title: title.trim(), details: details.trim(), headcount: Number(headcount), status };
      const patch = Object.fromEntries(Object.entries(values).filter(([field, value]) => record[field] !== value));
      if (Object.keys(patch).length) onSave(patch);
    }}>
      <label className="space-y-1 text-sm font-semibold sm:col-span-2">Title
        <input className={input} value={title} onChange={event => setTitle(event.target.value)} required maxLength={160} disabled={busy} />
      </label>
      <label className="space-y-1 text-sm font-semibold sm:col-span-2">Details
        <textarea className={input} value={details} onChange={event => setDetails(event.target.value)}
          required maxLength={4000} rows={5} disabled={busy} />
      </label>
      <label className="space-y-1 text-sm font-semibold">Headcount
        <input className={input} type="number" min={1} max={10000} value={headcount}
          onChange={event => setHeadcount(event.target.value)} required disabled={busy} />
      </label>
      <label className="space-y-1 text-sm font-semibold">Status
        <select className={input} value={status} onChange={event => setStatus(event.target.value)} disabled={busy}>
          {[record.status, ...options[record.status]].map(item => <option key={item} value={item}>{labels[item]}</option>)}
        </select>
      </label>
      <div className="sm:col-span-2">
        <button className={button} type="submit" disabled={busy || !title.trim() || !details.trim()}>Save requirement</button>
      </div>
    </form>
  );
}

function AssignmentEditor({ id }) {
  const [revision, setRevision] = useState(0);
  const [assignee, setAssignee] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fetchAssignments = useCallback((cursor, signal) => staffApi.requirementAssignments(id, cursor, signal), [id]);
  const assignments = usePage(fetchAssignments, revision);
  const assignees = usePage(staffApi.assignees);
  const eligible = { ...assignees, items: assignees.items.filter(item => !assignments.items.some(existing => existing.staffId === item.id)) };

  async function change(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      setRevision(value => value + 1);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={panel}>
      <h3 className="font-bold">Staff assignments</h3>
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      {assignments.items.map(person => (
        <div key={person.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D1EAE6] pt-3">
          <span className="text-sm font-semibold">{person.displayName}</span>
          <button type="button" className={secondary} disabled={busy}
            onClick={() => void change(() => staffApi.unassignRequirement(id, person.staffId))}>Remove assignment</button>
        </div>
      ))}
      <PageFeedback page={assignments} empty="No staff assigned." />
      <form className="space-y-2" onSubmit={event => {
        event.preventDefault();
        void change(async () => {
          await staffApi.assignRequirement(id, assignee);
          setAssignee('');
        });
      }}>
        <Choice label="Staff member" page={eligible} value={assignee} onChange={setAssignee}
          getLabel={person => person.displayName} disabled={busy} />
        <button className={button} type="submit" disabled={busy || !assignee}>Assign staff</button>
      </form>
    </section>
  );
}

function RequirementDetail({ id, onNavigate, canManage }) {
  const { record, setRecord, failure, reload } = useRecord(id, staffApi.requirement);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function save(patch) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setRecord(await staffApi.updateRequirement(id, patch));
      setNotice('Requirement saved.');
    } catch (failure) {
      setError(failure.message);
      if (failure.status === 409) reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <button type="button" className={secondary} onClick={() => onNavigate(route)}>Back to requirements</button>
      {(failure || error) && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{failure || error}</p>}
      {notice && <p role="status" className="text-sm text-[#004D4D]">{notice}</p>}
      {!record && !failure && <p role="status">Loading requirement…</p>}
      {record && <>
        <section className={panel}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="break-words text-lg font-bold">{record.title}</h2>
            <span className="rounded-md bg-[#E0F7F4] px-2.5 py-1 text-sm font-semibold">{labels[record.status]}</span>
          </div>
          {canManage
            ? <RequirementEditor key={record.updatedAt} record={record} busy={busy} onSave={patch => void save(patch)} />
            : <>
              <p className="text-sm text-[#486865]">Headcount {record.headcount}</p>
              <p className="whitespace-pre-wrap break-words text-sm">{record.details}</p>
            </>}
        </section>
        {canManage && <AssignmentEditor id={id} />}
      </>}
    </div>
  );
}

function RequirementList({ onNavigate }) {
  const [status, setStatus] = useState('');
  const [revision, setRevision] = useState(0);
  const fetchPage = useCallback((cursor, signal) => staffApi.requirements(status, cursor, signal), [status]);
  const page = usePage(fetchPage, revision);
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label className="space-y-1 text-sm font-semibold">Requirement status
          <select className={input} value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All requirements</option>
            {Object.entries(labels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <button className={secondary} type="button" onClick={() => setRevision(value => value + 1)}>Refresh</button>
      </div>
      {page.items.map(item => (
        <article key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D1EAE6] pt-3">
          <div className="min-w-0 break-words">
            <h2 className="font-bold">{item.title}</h2>
            <p className="text-sm text-[#486865]">{labels[item.status]} · Headcount {item.headcount} · Updated {formatDate(item.updatedAt)}</p>
          </div>
          <button type="button" className={secondary} aria-label={'Open requirement ' + item.title}
            onClick={() => onNavigate(route + '?requirement=' + encodeURIComponent(item.id))}>Open requirement</button>
        </article>
      ))}
      <PageFeedback page={page} empty="No requirements in this view." />
    </section>
  );
}

function NewRequirement({ onNavigate }) {
  const [companyId, setCompanyId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [newCompany, setNewCompany] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const companies = usePage(staffApi.companies, 0);

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get('title')).trim();
    const details = String(fields.get('details')).trim();
    if (!title || !details) {
      setError('Enter a title and details.');
      return;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      let id = companyId;
      if (!id) {
        const company = newCompany ?? await staffApi.createCompany(companyName.trim());
        setNewCompany(company);
        id = company.id;
      }
      const record = await staffApi.createRequirement({
        companyId: id, title, details, headcount: Number(fields.get('headcount')),
      });
      onNavigate(route + '?requirement=' + encodeURIComponent(record.id));
    } catch (failure) {
      setError(failure.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className={panel}>
      <h2 className="font-bold">New hiring requirement</h2>
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      <form onSubmit={submit} className="space-y-3">
        <fieldset disabled={busy} className="space-y-3">
          <Choice label="Existing company" page={companies} value={companyId} onChange={setCompanyId} getLabel={item => item.displayName} />
          {!companyId && (newCompany ? <p className="text-sm">Company created: {newCompany.displayName}</p> : (
            <label className="block space-y-1 text-sm font-semibold">New company name
              <input className={input} required minLength={2} maxLength={160} value={companyName}
                onChange={event => setCompanyName(event.target.value)} />
            </label>
          ))}
          <label className="block space-y-1 text-sm font-semibold">Title
            <input className={input} name="title" required maxLength={160} />
          </label>
          <label className="block space-y-1 text-sm font-semibold">Details
            <textarea className={input} name="details" required maxLength={4000} rows={5} />
          </label>
          <label className="block max-w-48 space-y-1 text-sm font-semibold">Headcount
            <input className={input} name="headcount" type="number" min={1} max={10000} required />
          </label>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={button} disabled={busy}>{busy ? 'Saving…' : 'Create draft'}</button>
          <button type="button" className={secondary} disabled={busy} onClick={() => onNavigate(route)}>Cancel</button>
        </div>
      </form>
    </section>
  );
}

export default function AdminRequirements({ session, requirementId, createNew, onNavigate }) {
  const canManage = session.permissions.includes('requirement:manage');
  if (createNew && canManage) return <NewRequirement onNavigate={onNavigate} />;
  return requirementId
    ? <RequirementDetail key={requirementId} id={requirementId} onNavigate={onNavigate} canManage={canManage} />
    : <RequirementList onNavigate={onNavigate} />;
}
