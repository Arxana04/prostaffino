import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ctcOptions, experienceOptions, noticeOptions, relocationOptions } from '../data/talentApplication';
import { Download, FileText, RefreshCw, Search, X } from 'lucide-react';
import { staffApi } from '../services/staffApi';

import { button, Choice, formatDate, input, PageFeedback, panel, secondary, usePage } from './AdminCollection';

import { nextStatuses, stageLabels } from './applicationStages';

const statusLabels = {
  active: 'Active', pending: 'Pending scan', scanning: 'Scanning', approved: 'Approved', rejected: 'Rejected',
  ...stageLabels,
};

function ApplicationHistory({ id, revision }) {
  const fetchPage = useCallback((cursor, signal) => staffApi.applicationHistory(id, cursor, signal), [id]);
  const page = usePage(fetchPage, revision);
  return (
    <div className="space-y-2 border-l-2 border-[#D1EAE6] pl-3 text-sm">
      {page.items.map((event, index) => (
        <p key={index}>
          {event.fromStatus && <>{statusLabels[event.fromStatus]} → </>}
          {statusLabels[event.toStatus]} <span className="text-[#486865]">· {formatDate(event.changedAt)}</span>
        </p>
      ))}
      <PageFeedback page={page} empty="No status history." />
    </div>
  );
}

function CandidateProfile({ id, onClose, session }) {
  const heading = useRef(null);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [expanded, setExpanded] = useState(null);
  const [note, setNote] = useState('');
  const [noteRequirement, setNoteRequirement] = useState('');
  const [requirement, setRequirement] = useState('');
  const [assignee, setAssignee] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const manage = session.permissions.includes('requirement:manage');
  const fetchResumes = useCallback((cursor, signal) => staffApi.resumes(id, cursor, signal), [id]);
  const fetchNotes = useCallback((cursor, signal) => staffApi.candidateNotes(id, cursor, signal), [id]);
  const fetchApplications = useCallback((cursor, signal) => staffApi.applications(id, cursor, signal), [id]);
  const fetchAssignments = useCallback((cursor, signal) => manage
    ? staffApi.candidateAssignments(id, cursor, signal) : Promise.resolve({ items: [], nextCursor: null }), [id, manage]);
  const fetchAssignees = useCallback((cursor, signal) => manage
    ? staffApi.assignees(cursor, signal) : Promise.resolve({ items: [], nextCursor: null }), [manage]);
  const fetchRequirements = useCallback((cursor, signal) => manage
    ? staffApi.openRequirements(cursor, signal) : Promise.resolve({ items: [], nextCursor: null }), [manage]);
  const resumes = usePage(fetchResumes, revision);
  const notes = usePage(fetchNotes, revision);
  const applications = usePage(fetchApplications, revision);
  const assignments = usePage(fetchAssignments, revision);
  const assignees = usePage(fetchAssignees);
  const requirements = usePage(fetchRequirements);

  useEffect(() => {
    const controller = new AbortController();
    staffApi.candidate(id, controller.signal).then(value => {
      if (!controller.signal.aborted) setProfile(value);
    }).catch(failure => {
      if (!controller.signal.aborted) {
        setProfile(null);
        setError(failure.message);
      }
    });
    return () => controller.abort();
  }, [id, revision]);

  useEffect(() => { heading.current?.focus(); }, []);

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      setRevision(previous => previous + 1);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function download(resumeId) {
    setDownloadError('');
    setBusy(true);
    try {
      const file = await staffApi.downloadResume(id, resumeId);
      const url = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.type === 'application/pdf' ? 'resume.pdf' : 'resume.docx';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setDownloadError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="candidate-profile">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="candidate-profile" tabIndex={-1} ref={heading} className="text-lg font-bold">
          {profile?.fullName ?? 'Candidate profile'}
        </h2>
        <div className="flex items-center gap-2">
          <button type="button" className={secondary} disabled={busy} onClick={() => {
            setError('');
            setDownloadError('');
            setRevision(previous => previous + 1);
          }}><RefreshCw aria-hidden="true" className="mr-1 inline w-4" /> Refresh</button>
          <button type="button" className={secondary} onClick={onClose}>
            <X aria-hidden="true" className="mr-1 inline w-4" /> Close profile
          </button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {!profile && !error && <p role="status">Loading profile…</p>}
      {profile && (
        <>
          <dl className={panel + ' grid gap-x-6 sm:grid-cols-2'}>
            {[
              ['Email', profile.email], ['Phone', profile.phone], ['Location', profile.location],
              ...(profile.preferredRole ? [['Preferred role', profile.preferredRole]] : []),
              ...(profile.sourceJobSlug ? [['Source listing', profile.sourceJobSlug.replaceAll('-', ' ')]] : []),
              ...(profile.experienceYears != null ? [['Experience', profile.experienceYears + ' years']] : []),
              ['Submitted', formatDate(profile.createdAt)], ['Qualifications', profile.qualifications || 'Unspecified'],
            ].map(([label, value]) => <div key={label} className="min-w-0">
              <dt className="text-sm text-[#486865]">{label}</dt>
              <dd className="break-words font-semibold">{value}</dd>
            </div>)}
          </dl>
          {profile.talentProfile && <section className={panel} aria-label="Talent Network details">
            <h3 className="font-bold">Talent Network details</h3>
            <dl className="grid gap-3 break-words sm:grid-cols-2">
              {[
                ['Willing to relocate', relocationOptions[profile.talentProfile.relocation]],
                ['Total work experience', experienceOptions[profile.talentProfile.experienceBand]],
                ['Notice period', noticeOptions[profile.talentProfile.noticePeriod]],
                ['Current CTC', profile.talentProfile.currentCtc?.preference === 'amount'
                  ? '₹' + profile.talentProfile.currentCtc.amountLpa + ' LPA'
                  : ctcOptions[profile.talentProfile.currentCtc?.preference] ?? 'Unspecified'],
                ['Key skills', profile.talentProfile.keySkills],
              ].map(([term, description]) => <div key={term}>
                <dt className="text-sm text-[#486865]">{term}</dt><dd className="font-semibold">{description}</dd>
              </div>)}
            </dl>
          </section>}
          <div className={panel}>
            <h3 className="font-bold">Résumés</h3>
            {downloadError && <p role="alert" className="text-sm text-rose-800">{downloadError}</p>}
            {resumes.items.map(resume => (
              <div key={resume.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D1EAE6] pt-3">
                <span className="text-sm"><FileText aria-hidden="true" className="mr-1 inline w-4" />
                  Version {resume.version} · {statusLabels[resume.status]} · {Math.ceil(resume.sizeBytes / 1024)} KB
                  {resume.extractionStatus === 'indexed' && <span className="block text-xs text-[#486865]">
                    Skills listed in résumé · {resume.extractedSkills.join(', ')}
                  </span>}
                  {resume.extractionStatus === 'needs_review' && <span className="block text-xs text-[#486865]">Skills need manual review</span>}
                </span>
                {resume.status === 'approved' && <button type="button" className={button} disabled={busy}
                  onClick={() => void download(resume.id)}><Download aria-hidden="true" className="mr-1 inline w-4" /> Download {resume.mediaType?.includes('wordprocessingml') ? 'DOCX' : 'PDF'}</button>}
              </div>
            ))}
            <PageFeedback page={resumes} empty="No résumé versions available." />
          </div>
          <div className={panel}>
            <h3 className="font-bold">Applications</h3>
            {applications.items.map(application => (
              <div key={application.id} className="space-y-2 border-t border-[#D1EAE6] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-auto text-sm font-semibold">{application.requirementTitle} · {statusLabels[application.status]}</span>
                  {nextStatuses[application.status].length > 0 && (
                    <select className={input + ' sm:w-auto'} aria-label={'Change status for ' + application.requirementTitle}
                      value="" disabled={busy} onChange={event => {
                        const status = event.target.value;
                        if (status) void run(() => staffApi.updateApplication(application.id, status, application.version));
                      }}>
                      <option value="">Change status</option>
                      {nextStatuses[application.status].map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
                    </select>
                  )}
                  <button type="button" className={secondary} aria-expanded={expanded === application.id}
                    onClick={() => setExpanded(expanded === application.id ? null : application.id)}>Status history</button>
                </div>
                {expanded === application.id && <ApplicationHistory id={application.id} revision={revision} />}
              </div>
            ))}
            <PageFeedback page={applications} empty="No linked applications in your scope." />
            {manage && (requirements.items.length > 0 || requirements.loading || requirements.error) && (
              <form className="space-y-2 border-t border-[#D1EAE6] pt-3" onSubmit={event => {
                event.preventDefault();
                void run(async () => {
                  await staffApi.createApplication(id, requirement);
                  setRequirement('');
                });
              }}>
                <Choice label="Open requirement" page={requirements} value={requirement}
                  onChange={setRequirement} getLabel={item => item.title} disabled={busy} />
                <button className={button} type="submit" disabled={busy || !requirement}>Link application</button>
              </form>
            )}
          </div>
          <div className={panel}>
            <h3 className="font-bold">Internal notes</h3>
            {notes.items.map(item => <article key={item.id} className="border-t border-[#D1EAE6] pt-3">
              <p className="text-xs text-[#486865]">{item.authorName} · {formatDate(item.createdAt)}</p>
              <p className="whitespace-pre-wrap break-words text-sm">{item.text}</p>
            </article>)}
            <PageFeedback page={notes} empty="No notes in your scope." />
            {(manage || applications.items.length > 0) && (
              <form className="space-y-2" onSubmit={event => {
                event.preventDefault();
                void run(async () => {
                  await staffApi.addCandidateNote(id, note.trim(), noteRequirement || undefined);
                  setNote('');
                });
              }}>
                <label className="block space-y-1 text-sm font-semibold">
                  <span>New note</span>
                  <textarea className={input} value={note} onChange={event => setNote(event.target.value)}
                    rows={3} required maxLength={2000} />
                </label>
                {applications.items.length > 0 && (
                  <label className="block space-y-1 text-sm font-semibold">
                    <span>Note scope</span>
                    <select className={input} value={noteRequirement} required={!manage}
                      onChange={event => setNoteRequirement(event.target.value)}>
                      <option value="">{manage ? 'Candidate-wide' : 'Select an application'}</option>
                      {applications.items.map(item => <option key={item.id} value={item.requirementId}>{item.requirementTitle}</option>)}
                    </select>
                  </label>
                )}
                <button className={button} type="submit" disabled={busy || !note.trim() || (!manage && !noteRequirement)}>Save note</button>
              </form>
            )}
          </div>
          {manage && (
            <div className={panel}>
              <h3 className="font-bold">Staff assignments</h3>
              {assignments.items.map(item => (
                <div key={item.id} className="flex items-center justify-between gap-2 border-t border-[#D1EAE6] pt-3">
                  <span className="text-sm">{item.displayName}</span>
                  <button type="button" disabled={busy} className={secondary}
                    onClick={() => void run(() => staffApi.unassignCandidate(id, item.staffId))}>Remove assignment</button>
                </div>
              ))}
              <PageFeedback page={assignments} empty="No direct staff assignments." />
              <form className="space-y-2" onSubmit={event => {
                event.preventDefault();
                void run(async () => {
                  await staffApi.assignCandidate(id, assignee);
                  setAssignee('');
                });
              }}>
                <Choice label="Staff member" page={assignees} value={assignee}
                  onChange={setAssignee} getLabel={item => item.displayName} disabled={busy} />
                <button className={button} type="submit" disabled={busy || !assignee}>Assign staff</button>
              </form>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default function AdminCandidates({ session, initialCandidateId, onNavigate }) {
  const [revision, setRevision] = useState(0);
  const [candidateId, setCandidateId] = useState(initialCandidateId);
  const [kind, setKind] = useState('email');
  const [text, setText] = useState('');
  const [filter, setFilter] = useState(null);
  const fetchPage = useCallback((cursor, signal) => staffApi.candidates(filter, cursor, signal), [filter]);
  const page = usePage(fetchPage, revision);

  if (candidateId) return <CandidateProfile key={candidateId} id={candidateId} session={session}
    onClose={() => {
      if (initialCandidateId) onNavigate('/admin/candidates');
      else setCandidateId(null);
      setRevision(value => value + 1);
    }} />;

  return (
    <div className="space-y-4">
      <form className={panel + ' flex flex-wrap items-end gap-3'} onSubmit={event => {
        event.preventDefault();
        setFilter(text.trim() ? { [kind]: text.trim() } : null);
        setRevision(value => value + 1);
      }}>
        <label className="space-y-1 text-sm font-semibold">
          <span>Search by</span>
          <select value={kind} className={input} onChange={event => { setKind(event.target.value); setText(''); }}>
            <option value="email">Email</option><option value="phone">Phone</option><option value="preferredRole">Preferred role</option>
            <option value="keyword">Skill or keyword</option>
          </select>
        </label>
        <label className="min-w-44 flex-1 space-y-1 text-sm font-semibold">
          <span>{kind === 'phone' ? 'International phone number' : kind === 'keyword' ? 'Skill or keyword' : 'Exact match'}</span>
          <input className={input} value={text} onChange={event => setText(event.target.value)} maxLength={kind === 'keyword' ? 120 : 254}
            type={kind === 'email' ? 'email' : kind === 'phone' ? 'tel' : 'text'} />
        </label>
        <button type="submit" className={button}><Search aria-hidden="true" className="mr-1 inline w-4" /> Search</button>
        <button type="button" className={secondary} onClick={() => {
          setText('');
          setFilter(null);
          setRevision(value => value + 1);
        }}>{filter ? 'Clear search' : 'Refresh list'}</button>
      </form>
      <div className={panel}>
        {page.items.map(item => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D1EAE6] pb-3">
            <div className="min-w-0 break-words">
              <h2 className="font-bold">{item.fullName}</h2>
              <p className="text-sm text-[#486865]">{[item.preferredRole, item.location, formatDate(item.createdAt)].filter(Boolean).join(' · ')}</p>
            </div>
            <button type="button" className={secondary} aria-label={'View profile for ' + item.fullName}
              onClick={() => setCandidateId(item.id)}>View profile</button>
          </div>
        ))}
        <PageFeedback page={page} empty={filter ? 'No candidates match this search.' : 'No candidates in your scope.'} />
      </div>
    </div>
  );
}
