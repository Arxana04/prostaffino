import React, { useCallback, useState } from 'react';
import { staffApi } from '../services/staffApi';
import { button, Choice, formatDate, input, PageFeedback, panel, secondary, usePage, useRecord } from './AdminCollection';

const route = '/admin/enquiries';
const labels = { new: 'New', reviewing: 'Under review', confirmed: 'Validated', closed: 'Archived', converted: 'Converted' };
const options = {
  new: [['reviewing', 'Start review'], ['closed', 'Archive submission']],
  reviewing: [['confirmed', 'Validate requirements'], ['closed', 'Archive submission']],
  confirmed: [['reviewing', 'Return to review'], ['closed', 'Archive submission']],
  closed: [], converted: [],
};
const requirementLink = id => '/admin/requirements?requirement=' + encodeURIComponent(id);

function ConversionForm({ enquiry, onConverted, disabled }) {
  const prefilledTitle = enquiry.brief?.roles[0]?.title ?? enquiry.requirementDetails.match(/^Role: (.+)/)?.[1] ?? '';
  const [title, setTitle] = useState(prefilledTitle);
  const [details, setDetails] = useState(enquiry.requirementDetails);
  const [headcount, setHeadcount] = useState(enquiry.estimatedHiringVolume);
  const [existingCompanyId, setCompanyId] = useState('');
  const [linkExisting, setLinkExisting] = useState(false);
  const companies = usePage(staffApi.companies);

  return (
    <form className={panel} onSubmit={event => {
      event.preventDefault();
      onConverted({
        title: title.trim(), details: details.trim(), headcount: Number(headcount),
        ...(linkExisting && existingCompanyId ? { existingCompanyId } : {}),
      });
    }}>
      <h3 className="font-bold">Convert to hiring requirement</h3>
      <label className="block space-y-1 text-sm font-semibold">
        <span>Company record</span>
        <select className={input} value={linkExisting ? 'existing' : 'new'} disabled={disabled}
          onChange={event => setLinkExisting(event.target.value === 'existing')}>
          <option value="new">Create company from enquiry</option>
          <option value="existing">Link an existing company</option>
        </select>
      </label>
      {linkExisting && (
        <Choice label="Existing company" page={companies} value={existingCompanyId} disabled={disabled}
          onChange={setCompanyId} getLabel={item => item.displayName} />
      )}
      <label className="block space-y-1 text-sm font-semibold">
        <span>Requirement title</span>
        <input className={input} value={title} onChange={event => setTitle(event.target.value)}
          maxLength={160} required disabled={disabled} />
      </label>
      <label className="block space-y-1 text-sm font-semibold">
        <span>Requirement details</span>
        <textarea className={input} rows={5} value={details} onChange={event => setDetails(event.target.value)}
          maxLength={4000} required disabled={disabled} />
      </label>
      <label className="block max-w-xs space-y-1 text-sm font-semibold">
        <span>Headcount</span>
        <input className={input} value={headcount} onChange={event => setHeadcount(event.target.value)}
          required min={1} max={10000} type="number" step={1} disabled={disabled} />
      </label>
      <button className={button} type="submit" disabled={disabled || !title.trim() || !details.trim() || (linkExisting && !existingCompanyId)}>
        Create draft requirement
      </button>
    </form>
  );
}

function SubmissionNotes({ id, archived }) {
  const [revision, setRevision] = useState(0);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fetchPage = useCallback((cursor, signal) => staffApi.submissionNotes(id, cursor, signal), [id]);
  const page = usePage(fetchPage, revision);

  async function addNote(event) {
    event.preventDefault();
    if (saving || !body.trim()) return;
    setSaving(true);
    setError('');
    try {
      await staffApi.addSubmissionNote(id, body);
      setBody('');
      setRevision(value => value + 1);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return <section className={panel}>
    <h3 className="font-bold">Internal notes</h3>
    {!archived && <form className="space-y-2" onSubmit={addNote}>
      <label className="block text-sm font-semibold">Add a note <textarea className={input} rows={3} maxLength={2000} required
        value={body} onChange={event => setBody(event.target.value)} disabled={saving} /></label>
      <button type="submit" className={button} disabled={saving || !body.trim()}>{saving ? 'Saving…' : 'Save note'}</button>
    </form>}
    {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
    {page.items.map(note => <article key={note.id} className="border-t border-[#D1EAE6] pt-2 text-sm">
      <p className="whitespace-pre-wrap break-words">{note.body}</p>
      <p className="text-xs text-[#486865]">{note.author || 'Former staff member'} · {formatDate(note.createdAt)}</p>
    </article>)}
    <PageFeedback page={page} empty="No internal notes yet." />
  </section>;
}

function Assignment({ record, onAssign, busy }) {
  const assignees = usePage(staffApi.assignees);
  const [assignee, setAssignee] = useState(record.assignedStaffId || '');
  return <form className={panel} onSubmit={event => { event.preventDefault(); onAssign(assignee || null); }}>
    <h3 className="font-bold">Responsible staff member</h3>
    <label className="block text-sm font-semibold">Assign to <select className={input} value={assignee} disabled={busy}
      onChange={event => setAssignee(event.target.value)}>
      <option value="">Unassigned</option>
      {assignee && !assignees.items.some(item => item.id === assignee) && <option value={assignee}>Current assignment</option>}
      {assignees.items.map(item => <option key={item.id} value={item.id}>{item.displayName}</option>)}
    </select></label>
    <PageFeedback page={assignees} />
    <button className={button} type="submit" disabled={busy || assignee === (record.assignedStaffId || '')}>Save assignment</button>
  </form>;
}

function BriefDetails({ brief }) {
  const budgetAmount = amount => new Intl.NumberFormat(undefined, { style: 'currency', currency: brief.budget.currency }).format(amount / 100);
  const items = [
    ['Hiring objective', brief.objective], ['Industry', brief.industry], ['Location', brief.location],
    ['Work arrangement', brief.workMode], ['Target date', brief.targetDate],
    ['Budget', brief.budget && `${budgetAmount(brief.budget.minimumMinor)} – ${budgetAmount(brief.budget.maximumMinor)}`],
    ['Recruiting capabilities', brief.capabilities], ['Engagement model', brief.engagement],
    ['Recruitment challenges', brief.challenges], ['Additional requirements', brief.details],
  ];
  return <div className="space-y-4 rounded-lg bg-[#F5FBFA] p-3 text-sm">
    <dl className="grid gap-2 sm:grid-cols-2">{items.filter(([, value]) => value).map(([label, value]) =>
      <div key={label}><dt className="text-[#486865]">{label}</dt><dd className="break-words font-semibold">{value}</dd></div>)}</dl>
    <ul className="space-y-2">{brief.roles.map((role, index) => <li key={index} className="border-t border-[#D1EAE6] pt-2">
      <p className="font-semibold">{role.title} · {role.headcount} {role.headcount === 1 ? 'hire' : 'hires'}</p>
      {role.skills && <p>Skills — {role.skills}</p>}{role.experience && <p>Experience — {role.experience}</p>}
    </li>)}</ul>
  </div>;
}

function EnquiryDetail({ id, onNavigate, session }) {
  const { record, setRecord, failure, reload } = useRecord(id, staffApi.clientSubmission);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [contactVisible, setContactVisible] = useState(false);

  async function run(action) {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
      if (failure.status === 409) reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <button type="button" className={secondary} onClick={() => onNavigate(route)}>Back to submissions</button>
      {(error || failure) && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error || failure}</p>}
      {!record && !failure && <p role="status">Loading enquiry…</p>}
      {record && (
        <>
          <section className={panel}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold">{record.companyName}</h2>
              <span className="rounded-md bg-[#E0F7F4] px-2.5 py-1 text-sm font-semibold">{labels[record.status]}</span>
            </div>
            <dl className="grid gap-3 break-words text-sm sm:grid-cols-2">
              {[
                ['Reference', record.id], ['Estimated hires', record.estimatedHiringVolume],
                ['Received', formatDate(record.createdAt)], ['Privacy notice', record.noticeVersion],
                ...(contactVisible ? [['Contact', record.contactName], ['Business email', record.businessEmail], ['Phone', record.phone]] : []),
              ].filter(([, value]) => value != null).map(([label, value]) => <div key={label} className="min-w-0">
                <dt className="text-[#486865]">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>)}
            </dl>
            <button type="button" className={secondary} aria-expanded={contactVisible}
              onClick={() => setContactVisible(value => !value)}>{contactVisible ? 'Hide contact details' : 'Show contact details'}</button>
            {record.brief ? <BriefDetails brief={record.brief} /> :
              <p className="whitespace-pre-wrap break-words rounded-lg bg-[#F5FBFA] p-3 text-sm">{record.requirementDetails}</p>}
            <div className="flex flex-wrap gap-2">
              {options[record.status].map(([status, label]) => (
                <button key={status} type="button" className={status === 'closed' ? secondary : button} disabled={busy}
                  onClick={() => void run(async () => {
                    const result = await staffApi.reviewEnquiry(id, status);
                    setRecord(previous => ({ ...previous, ...result }));
                  })}>{label}</button>
              ))}
              {record.requirementId && (
                <button type="button" className={button} onClick={() => onNavigate(requirementLink(record.requirementId))}>View hiring requirement</button>
              )}
            </div>
          </section>
          {!session.demo && !['closed', 'converted'].includes(record.status) && <Assignment record={record} busy={busy}
            onAssign={assignee => void run(async () => setRecord(await staffApi.assignSubmission(id, assignee)))} />}
          {!session.demo && <SubmissionNotes id={id} archived={record.status === 'closed'} />}
          {record.status === 'confirmed' && (
            <ConversionForm enquiry={record} disabled={busy} onConverted={values => void run(async () => {
              const requirement = await staffApi.convertEnquiry(id, values);
              onNavigate(requirementLink(requirement.id));
            })} />
          )}
        </>
      )}
    </div>
  );
}

const initialFilters = { company: '', role: '', fromDate: '', toDate: '', status: '', order: 'newest' };
const columns = [
  ['createdAt', 'Received', item => formatDate(item.createdAt)],
  ['roles', 'Roles', item => item.roles.join(', ') || '—'],
  ['estimatedHiringVolume', 'Hires', item => item.estimatedHiringVolume],
  ['targetDate', 'Target date', item => item.targetDate || '—'],
  ['assignee', 'Assigned to', item => item.assignee || '—'],
];

function EnquiryList({ onNavigate, session, onRequireStepUp }) {
  const [draft, setDraft] = useState(initialFilters);
  const [filters, setFilters] = useState({ order: 'newest' });
  const [revision, setRevision] = useState(0);
  const [hidden, setHidden] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const fetchPage = useCallback((cursor, signal) => staffApi.clientSubmissions(filters, cursor, signal), [filters]);
  const page = usePage(fetchPage, revision);
  const visibleColumns = columns.filter(([key]) => !hidden.includes(key));
  const field = name => ({ value: draft[name], onChange: event => setDraft({ ...draft, [name]: event.target.value }), className: input });

  async function exportCsv() {
    if (exporting) return;
    setExporting(true);
    setExportError('');
    try {
      const url = URL.createObjectURL(await staffApi.exportSubmissions(filters));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'client-submissions.csv';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch (failure) {
      if (failure.code === 'RECENT_MFA_REQUIRED') onRequireStepUp();
      setExportError(failure.code === 'RECENT_MFA_REQUIRED' ? 'Verify your authenticator, then select Export CSV again.' : failure.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className={panel}>
      <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={event => {
        event.preventDefault();
        setFilters(Object.fromEntries(Object.entries(draft).flatMap(([key, value]) => value.trim() ? [[key, value.trim()]] : [])));
        setExportError('');
      }}>
        <label className="text-sm font-semibold">Company <input {...field('company')} maxLength={160} /></label>
        <label className="text-sm font-semibold">Role <input {...field('role')} maxLength={120} /></label>
        <label className="text-sm font-semibold">Status
          <select {...field('status')}>
            <option value="">All statuses</option>
            {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">From (UTC) <input {...field('fromDate')} type="date" max={draft.toDate || undefined} /></label>
        <label className="text-sm font-semibold">Through (UTC) <input {...field('toDate')} type="date" min={draft.fromDate || undefined} /></label>
        <label className="text-sm font-semibold">Sort by submission date <select {...field('order')}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        </select></label>
        <button className={button + ' justify-self-start'} type="submit">Apply filters</button>
      </form>
      <div className="flex flex-wrap items-start gap-2">
        <button className={secondary} type="button" onClick={() => setRevision(value => value + 1)}>Refresh</button>
        {!session.demo && session.permissions.includes('enquiry:export') && <button className={secondary} type="button" disabled={exporting}
          onClick={() => void exportCsv()}>{exporting ? 'Exporting…' : 'Export CSV'}</button>}
        <details className="space-y-2 text-sm">
          <summary className="cursor-pointer rounded-lg border border-[#D1EAE6] px-3 py-2 font-semibold text-[#004D4D]">Columns</summary>
          {columns.map(([key, label]) => <label key={key} className="mr-3 inline-flex gap-1">
            <input type="checkbox" checked={!hidden.includes(key)} onChange={event => {
              const { checked } = event.target;
              setHidden(previous => checked ? previous.filter(value => value !== key) : [...previous, key]);
            }} />{label}</label>)}
        </details>
      </div>
      {exportError && <p role="alert" className="text-sm text-rose-800">{exportError}</p>}
      {page.items.length > 0 && <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Client submissions matching the applied filters</caption>
          <thead className="bg-[#F5FBFA]"><tr>
            <th scope="col" className="p-2">Company</th>
            {visibleColumns.map(([key, label]) => <th scope="col" key={key} className="p-2">{label}</th>)}
            <th scope="col" className="p-2">Status</th>
          </tr></thead>
          <tbody>{page.items.map(item => <tr key={item.id} className="border-b border-[#D1EAE6]">
            <th scope="row" className="p-2"><a className="text-[#004D4D] underline" href={route + '?enquiry=' + encodeURIComponent(item.id)}
              onClick={event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                onNavigate(route + '?enquiry=' + encodeURIComponent(item.id));
              }}>{item.companyName}</a></th>
            {visibleColumns.map(([key, , display]) => <td key={key} className="p-2">{display(item)}</td>)}
            <td className="p-2">{labels[item.status]}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      <PageFeedback page={page} empty="No submissions match these filters." />
    </section>
  );
}

export default function AdminEnquiries({ enquiryId, onNavigate, session, onRequireStepUp }) {
  return enquiryId
    ? <EnquiryDetail key={enquiryId} id={enquiryId} onNavigate={onNavigate} session={session} />
    : <EnquiryList onNavigate={onNavigate} session={session} onRequireStepUp={onRequireStepUp} />;
}
