import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { staffApi } from '../services/staffApi';
import { button, panel, secondary } from './AdminCollection';

const reportTypes = [
  ['traffic', 'Website Traffic Report', 'Daily page views, job interactions, and hiring clicks.'],
  ['recruitment', 'Recruitment Pipeline Report', 'Linked applications by current stage.'],
  ['job_wise', 'Applications by Requirement', 'Applications for the top 200 requirements in the selected range.'],
  ['conversion', 'Public Form Activity Report', 'Form starts, errors, retained candidate submissions, and corporate enquiries.'],
  ['enquiries', 'Corporate Enquiry Report', 'Enquiries grouped by current review status.'],
];
const candidateReport = ['candidates', 'Candidate Export', 'Candidate contact details for owners with recent MFA.'];

function saveCsv(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AdminReports({ session, dateRange, onRequireStepUp }) {
  const [kind, setKind] = useState('recruitment');
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const types = session.permissions.includes('candidate:export') ? [...reportTypes, candidateReport] : reportTypes;
  const rangeKey = kind + ':' + dateRange.fromDate + ':' + dateRange.toDate;
  const report = preview?.rangeKey === rangeKey ? preview.report : null;

  async function generate(download) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage(null);
    try {
      if (kind === 'candidates') {
        saveCsv(await staffApi.candidateExport(dateRange), 'prostaffino-candidates.csv');
      } else {
        const result = await staffApi.report(kind, dateRange);
        setPreview({ rangeKey, report: result });
        if (download) saveCsv(new Blob([result.csv], { type: 'text/csv;charset=utf-8' }), 'prostaffino-' + kind + '.csv');
      }
      if (download) setMessage({ text: 'CSV downloaded and recorded in the audit log.' });
    } catch (failure) {
      if (failure.code === 'RECENT_MFA_REQUIRED') {
        onRequireStepUp();
        setMessage({ text: 'After verifying your authenticator, select Download CSV again.' });
      } else {
        setMessage({ error: true, text: failure.message });
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {message && (
        <p role={message.error ? 'alert' : 'status'} className={'rounded-xl px-4 py-3 text-sm print:hidden ' +
          (message.error ? 'bg-rose-50 text-rose-800' : 'bg-[#E0F7F4] text-[#004D4D]')}>{message.text}</p>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 print:hidden">
        {types.map(([id, title, summary]) => (
          <button type="button" key={id} disabled={busy} aria-pressed={kind === id}
            className={'rounded-xl border p-5 text-left ' + (kind === id ? 'border-[#008080] bg-[#E0F7F4]/80' : 'border-[#D1EAE6] bg-white')}
            onClick={() => { setKind(id); setMessage(null); }}>
            <span className="text-sm font-extrabold">{title}</span>
            <span className="mt-1.5 block text-xs text-[#486865]">{summary}</span>
          </button>
        ))}
      </div>
      <div className={panel + ' print:hidden'}>
        <p className="text-xs text-[#486865]">{dateRange.fromDate || 'All time'} through {dateRange.toDate || 'today'} · Exports are audited</p>
        <div className="flex flex-wrap gap-2">
          {kind !== 'candidates' && (
            <button type="button" className={secondary + ' inline-flex items-center gap-2'} disabled={busy} onClick={() => generate(false)}>
              <FileSpreadsheet className="h-4 w-4" /> Generate preview
            </button>
          )}
          <button type="button" className={button + ' inline-flex items-center gap-2'} disabled={busy} onClick={() => generate(true)}>
            <Download className="h-4 w-4" /> {busy ? 'Working…' : 'Download CSV'}
          </button>
          {report && <button type="button" className={secondary + ' inline-flex items-center gap-2'} onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print / PDF
          </button>}
        </div>
      </div>
      {report && (
        <section className={panel + ' print:border-0 print:p-0'}>
          <h2 className="font-extrabold">{report.title}</h2>
          <p className="text-xs text-[#486865]">{dateRange.fromDate || 'All time'} through {dateRange.toDate || 'today'} · {report.rows.length} rows</p>
          {report.rows.length > 0 && <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#D1EAE6] bg-[#F5FBFA]">
                <tr>{report.headers.map(label => <th scope="col" key={label} className="p-2">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-[#D1EAE6]">
                {report.rows.map((row, index) => (
                  <tr key={index}>{row.map((cell, column) => <td key={column} className="p-2">{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>}
        </section>
      )}
    </div>
  );
}
