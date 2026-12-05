import React, { useEffect, useState } from 'react';
import {
  Search,
  Download,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Lock
} from 'lucide-react';
import { PIPELINE_STATUSES } from '../data/adminMockData';
import { adminApi } from '../services/adminApi';

const INITIAL_POSITION_FILTERS = [
  'All',
  'AR Caller',
  'Payment Posting',
  'Medical Billing',
  'Prior Authorization',
  'Information Technology',
  'Territory Sales Executive',
  'Retail Store Supervisor'
];

export default function AdminCandidates({ session, onRequireStepUp }) {
  const [filters, setFilters] = useState({
    q: '',
    position: 'All',
    status: 'All',
    fromDate: '',
    toDate: '',
    duplicatesOnly: false,
    page: 1,
    pageSize: 6
  });
  const [result, setResult] = useState({ items: [], total: 0, page: 1, totalPages: 1, duplicateTotal: 0 });
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStatus, setBulkStatus] = useState('Shortlisted');
  const [drawerCandidate, setDrawerCandidate] = useState(null);
  const [noteInput, setNoteInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [downloadPreview, setDownloadPreview] = useState(null);

  const loadCandidates = async () => {
    try {
      const res = await adminApi.listCandidates(session, filters);
      setResult(res);
      if (drawerCandidate) {
        const refreshed = res.items.find((i) => i.id === drawerCandidate.id);
        if (refreshed) setDrawerCandidate(refreshed);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  useEffect(() => {
    loadCandidates();
  }, [session, filters]);

  const showMessage = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllPage = () => {
    const pageIds = result.items.map((i) => i.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await adminApi.bulkUpdateApplicationStatus(session, selectedIds, bulkStatus);
      setSelectedIds([]);
      await loadCandidates();
      showMessage('success', `Updated ${res.updatedCount} applications to "${bulkStatus}".`);
    } catch (err) {
      showMessage('error', err.message);
    }
  };

  const handleExportCsv = async () => {
    try {
      const targetIds = selectedIds.length > 0 ? selectedIds : null;
      const doc = await adminApi.exportCandidatesCsv(session, targetIds);
      const blob = new Blob([doc.content], { type: doc.mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.filename;
      link.click();
      URL.revokeObjectURL(url);
      showMessage('success', `Exported ${doc.rowCount} candidates (${doc.filename}). Audit logged.`);
    } catch (err) {
      if (err.code === 'RECENT_MFA_REQUIRED') {
        onRequireStepUp?.();
      } else {
        showMessage('error', err.message);
      }
    }
  };

  const handleSecureDownload = async (candidate, resume) => {
    setDownloadPreview(null);
    try {
      const linkData = await adminApi.getSignedResumeDownload(session, candidate.id, resume.id);
      setDownloadPreview(linkData);
      showMessage(
        'success',
        `Authorized ${linkData.ttlSeconds}s private download link generated for ${linkData.fileName}.`
      );
    } catch (err) {
      showMessage('error', err.message);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!drawerCandidate || !noteInput.trim()) return;
    try {
      await adminApi.addCandidateNote(session, drawerCandidate.id, noteInput);
      setNoteInput('');
      await loadCandidates();
      showMessage('success', 'Internal note saved.');
    } catch (err) {
      showMessage('error', err.message);
    }
  };

  const handleToggleHold = async (cand) => {
    try {
      const nextHold = cand.holdUntil
        ? null
        : new Date(Date.now() + 90 * 86400000).toISOString();
      await adminApi.setCandidateHold(session, cand.id, nextHold);
      await loadCandidates();
      showMessage(
        'success',
        nextHold ? '90-day preservation hold enabled.' : 'Preservation hold cleared.'
      );
    } catch (err) {
      showMessage('error', err.message);
    }
  };

  const handleDeleteCandidate = async (candId) => {
    try {
      await adminApi.deleteCandidate(session, candId);
      setDrawerCandidate(null);
      setSelectedIds((prev) => prev.filter((id) => id !== candId));
      await loadCandidates();
      showMessage('success', 'Candidate record purged and deletion logged.');
    } catch (err) {
      if (err.code === 'RECENT_MFA_REQUIRED') {
        onRequireStepUp?.();
      } else {
        showMessage('error', err.message);
      }
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-bold border flex items-center space-x-2 ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-[#E0F7F4] border-[#008080]/40 text-[#004D4D]'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search & Multi-Filters Bar */}
      <div className="rounded-xl bg-white border border-[#D1EAE6] p-4 shadow-subtle space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="flex items-center border border-[#D1EAE6] focus-within:border-[#008080] rounded-lg px-3 py-2 bg-[#F5FBFA] lg:col-span-2">
            <Search className="w-4 h-4 text-[#008080] mr-2 shrink-0" />
            <input
              type="text"
              placeholder="Search name, email, phone, or city..."
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
              className="w-full bg-transparent text-xs sm:text-sm text-[#102E2C] focus:outline-none"
            />
          </div>

          <select
            value={filters.position}
            onChange={(e) => setFilters({ ...filters, position: e.target.value, page: 1 })}
            className="border border-[#D1EAE6] rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold text-[#102E2C] bg-[#F5FBFA] focus:outline-none focus:border-[#008080]"
          >
            {INITIAL_POSITION_FILTERS.map((pos) => (
              <option key={pos} value={pos}>
                {pos === 'All' ? 'All Positions' : pos}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
            className="border border-[#D1EAE6] rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold text-[#102E2C] bg-[#F5FBFA] focus:outline-none focus:border-[#008080]"
          >
            <option value="All">All Statuses</option>
            {PIPELINE_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 rounded-lg bg-[#004D4D] hover:bg-[#008080] text-white text-xs sm:text-sm font-bold flex items-center justify-center space-x-1.5 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Date Filter & Duplicate Check Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0F7F6] text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#486865]">Applied Date:</span>
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters({ ...filters, fromDate: e.target.value, page: 1 })}
              className="border border-[#D1EAE6] rounded-md px-2.5 py-1 bg-[#F5FBFA] text-[#102E2C]"
            />
            <span className="text-[#486865]">to</span>
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters({ ...filters, toDate: e.target.value, page: 1 })}
              className="border border-[#D1EAE6] rounded-md px-2.5 py-1 bg-[#F5FBFA] text-[#102E2C]"
            />
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center space-x-2 cursor-pointer font-semibold text-[#102E2C]">
              <input
                type="checkbox"
                checked={filters.duplicatesOnly}
                onChange={(e) =>
                  setFilters({ ...filters, duplicatesOnly: e.target.checked, page: 1 })
                }
                className="accent-[#008080] rounded"
              />
              <span>Potential Duplicates ({result.duplicateTotal})</span>
            </label>
          </div>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="rounded-xl bg-[#E0F7F4] border border-[#008080]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs sm:text-sm font-bold text-[#004D4D]">
            {selectedIds.length} candidate{selectedIds.length > 1 ? 's' : ''} selected
          </span>
          <div className="flex items-center gap-2.5">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="border border-[#B4EBE4] rounded-lg px-3 py-1.5 text-xs font-bold bg-white text-[#102E2C]"
            >
              {PIPELINE_STATUSES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleBulkUpdate}
              className="px-4 py-1.5 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs font-bold"
            >
              Apply Bulk Status
            </button>
          </div>
        </div>
      )}

      {/* Candidates Table */}
      <div className="rounded-xl bg-white border border-[#D1EAE6] shadow-subtle overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5FBFA] border-b border-[#D1EAE6] text-[11px] font-bold uppercase tracking-wider text-[#486865]">
                <th className="py-3.5 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={
                      result.items.length > 0 &&
                      result.items.every((i) => selectedIds.includes(i.id))
                    }
                    onChange={toggleSelectAllPage}
                    className="accent-[#008080] rounded"
                    aria-label="Select all on page"
                  />
                </th>
                <th className="py-3.5 px-4">Candidate</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Position</th>
                <th className="py-3.5 px-4">Résumé Scan</th>
                <th className="py-3.5 px-4">Applied</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F7F6] text-sm">
              {result.items.map((cand) => (
                <tr key={cand.id} className="hover:bg-[#F5FBFA]/80 transition-colors">
                  <td className="py-3.5 px-4">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(cand.id)}
                      onChange={() => toggleSelect(cand.id)}
                      className="accent-[#008080] rounded"
                      aria-label={`Select ${cand.fullName}`}
                    />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-[#102E2C]">{cand.fullName}</span>
                      {cand.isPotentialDuplicate && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                          Duplicate?
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#486865]">
                      {cand.location} • {cand.experienceYears} yrs
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <div className="font-medium text-[#102E2C]">{cand.email}</div>
                    <div className="text-[#486865]">{cand.phone}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-xs font-bold text-[#008080]">
                      {cand.primaryPosition}
                    </div>
                    {cand.applications.length > 1 && (
                      <div className="text-[10px] text-[#486865]">
                        +{cand.applications.length - 1} more application(s)
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <span
                      className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded font-bold ${
                        cand.resume?.scanState === 'approved'
                          ? 'bg-[#E0F7F4] text-[#004D4D]'
                          : cand.resume?.scanState === 'rejected'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {cand.resume?.scanState === 'approved' ? (
                        <ShieldCheck className="w-3 h-3" />
                      ) : (
                        <ShieldAlert className="w-3 h-3" />
                      )}
                      <span className="capitalize">{cand.resume?.scanState || 'pending'}</span>
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#486865]">
                    {cand.latestAppliedAt.slice(0, 10)}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2.5 py-1 rounded-md bg-[#E0F7F4] text-[#004D4D] text-[11px] font-bold">
                      {cand.primaryStatus}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerCandidate(cand);
                        setDownloadPreview(null);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#D1EAE6] hover:border-[#008080] text-xs font-bold text-[#008080] hover:bg-[#E0F7F4]"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
              {result.items.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-[#486865]">
                    No candidates match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3.5 bg-[#F5FBFA] border-t border-[#D1EAE6] flex items-center justify-between text-xs text-[#486865]">
          <span>
            Showing page <strong className="text-[#102E2C]">{result.page}</strong> of{' '}
            <strong className="text-[#102E2C]">{result.totalPages}</strong> ({result.total} total)
          </span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={result.page <= 1}
              onClick={() => setFilters({ ...filters, page: result.page - 1 })}
              className="p-1.5 rounded-lg border border-[#D1EAE6] bg-white disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={result.page >= result.totalPages}
              onClick={() => setFilters({ ...filters, page: result.page + 1 })}
              className="p-1.5 rounded-lg border border-[#D1EAE6] bg-white disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Candidate Profile Drawer */}
      {drawerCandidate && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#102E2C]/40 backdrop-blur-sm">
          <div
            className="flex-1"
            onClick={() => {
              setDrawerCandidate(null);
              setDownloadPreview(null);
            }}
          />
          <div className="w-full max-w-lg bg-white h-full border-l border-[#D1EAE6] shadow-elevated flex flex-col overflow-hidden">
            <div className="bg-[#E0F7F4] px-6 py-5 border-b border-[#D1EAE6] flex items-start justify-between">
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-extrabold text-[#102E2C]">
                    {drawerCandidate.fullName}
                  </h3>
                  {drawerCandidate.isPotentialDuplicate && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                      Potential Duplicate
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#486865] mt-0.5">
                  {drawerCandidate.email} • {drawerCandidate.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerCandidate(null);
                  setDownloadPreview(null);
                }}
                className="p-1.5 rounded-lg bg-white border border-[#D1EAE6] text-[#486865]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Secure Résumé Box */}
              <div className="rounded-xl bg-[#F5FBFA] border border-[#D1EAE6] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-[#008080]" />
                    <span className="text-xs font-extrabold text-[#102E2C]">
                      {drawerCandidate.resume?.fileLabel}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#008080] capitalize">
                    Scan: {drawerCandidate.resume?.scanState}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#486865]">
                    Private R2 bucket • Short-lived authorized link
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleSecureDownload(drawerCandidate, drawerCandidate.resume)
                    }
                    className="px-3.5 py-1.5 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs font-bold flex items-center space-x-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Authorize Download</span>
                  </button>
                </div>

                {downloadPreview && (
                  <div className="rounded-lg bg-white border border-[#008080]/30 p-3 text-[11px] text-[#102E2C] space-y-1">
                    <div className="font-bold text-[#008080]">
                      Signed URL Active ({downloadPreview.ttlSeconds}s TTL)
                    </div>
                    <div className="font-mono break-all text-[#486865]">
                      {downloadPreview.signedUrl}
                    </div>
                  </div>
                )}
              </div>

              {/* Multiple Applications List */}
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#486865] mb-2.5">
                  Applications ({drawerCandidate.applications.length})
                </h4>
                <div className="space-y-2">
                  {drawerCandidate.applications.map((app) => (
                    <div
                      key={app.id}
                      className="rounded-lg border border-[#D1EAE6] p-3 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#102E2C]">{app.positionTitle}</div>
                        <div className="text-[#486865]">
                          Applied {app.appliedAt.slice(0, 10)} • Owner: {app.assignedStaffName}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded bg-[#E0F7F4] text-[#004D4D] font-bold">
                        {app.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Internal Notes */}
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#486865] mb-2.5">
                  Internal Recruiter Notes
                </h4>
                <form onSubmit={handleAddNote} className="flex gap-2 mb-3">
                  <input
                    type="text"
                    placeholder="Add confidential screening note..."
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    className="flex-1 border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3 py-2 text-xs bg-[#F5FBFA] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#008080] text-white text-xs font-bold"
                  >
                    Add
                  </button>
                </form>

                <div className="space-y-2">
                  {(drawerCandidate.notes || []).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-lg bg-[#F5FBFA] border border-[#D1EAE6] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#008080] mb-1">
                        <span>{n.authorName}</span>
                        <span className="text-[#486865] font-normal">
                          {n.createdAt.slice(0, 10)}
                        </span>
                      </div>
                      <p className="text-[#102E2C]">{n.body}</p>
                    </div>
                  ))}
                  {(!drawerCandidate.notes || drawerCandidate.notes.length === 0) && (
                    <p className="text-xs text-[#486865]">No internal notes recorded.</p>
                  )}
                </div>
              </div>

              {/* Retention & Deletion Controls */}
              <div className="rounded-xl border border-[#D1EAE6] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#102E2C]">Retention Scheduled Purge</span>
                  <span className="font-mono text-[#486865]">
                    {drawerCandidate.retentionDueAt.slice(0, 10)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F7F6]">
                  <button
                    type="button"
                    onClick={() => handleToggleHold(drawerCandidate)}
                    className="px-3.5 py-2 rounded-lg border border-[#D1EAE6] hover:border-[#008080] text-xs font-bold text-[#102E2C]"
                  >
                    {drawerCandidate.holdUntil ? 'Release Preservation Hold' : 'Set 90-Day Hold'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteCandidate(drawerCandidate.id)}
                    className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center space-x-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Purge Candidate</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
