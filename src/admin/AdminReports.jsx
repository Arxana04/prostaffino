import React, { useState } from 'react';
import { Download, FileSpreadsheet, Printer, AlertCircle, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../services/adminApi';

const REPORT_TYPES = [
  {
    id: 'traffic',
    label: 'Website Traffic Report',
    desc: 'Daily visitors, page views, form starts, abandonment, and upload error rates.'
  },
  {
    id: 'recruitment',
    label: 'Recruitment Pipeline Report',
    desc: 'Applications across all 6 stages with assigned recruiters and dates.'
  },
  {
    id: 'job_wise',
    label: 'Job-Wise Application Report',
    desc: 'Application volume and selections broken down per open & closed job position.'
  },
  {
    id: 'conversion',
    label: 'Form Conversion Report',
    desc: 'Position views, clicks, form starts, submissions, and completion rates.'
  },
  {
    id: 'candidates',
    label: 'Candidate Export (Owner + MFA)',
    desc: 'Full candidate roster export with strict Owner + recent MFA enforcement.'
  },
  {
    id: 'enquiries',
    label: 'Corporate Enquiry Report',
    desc: 'Company contacts, hiring requirements, estimated volumes, and statuses.'
  }
];

export default function AdminReports({ session, dateRange, onRequireStepUp }) {
  const [selectedType, setSelectedType] = useState('recruitment');
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState(null);

  const runReport = async (format) => {
    setMessage(null);
    try {
      const res = await adminApi.generateReport(session, {
        reportType: selectedType,
        format,
        ...dateRange
      });

      if (res.content) {
        // Candidate CSV response path
        downloadBlob(res.content, res.filename, res.mimeType);
        setMessage({
          type: 'success',
          text: `Authorized export completed (${res.rowCount} rows). Logged to audit trail.`
        });
        return;
      }

      setPreview(res);

      if (format === 'csv') {
        downloadBlob(res.csvContent, res.filename, 'text/csv;charset=utf-8');
        setMessage({ type: 'success', text: `Downloaded ${res.filename} (audit logged).` });
      } else if (format === 'excel') {
        const tableHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table><thead><tr>${res.headers
          .map((h) => `<th>${escapeHtml(h)}</th>`)
          .join('')}</tr></thead><tbody>${res.rows
          .map(
            (r) =>
              `<tr>${r.map((c) => `<td>${escapeHtml(String(c ?? ''))}</td>`).join('')}</tr>`
          )
          .join('')}</tbody></table></body></html>`;
        downloadBlob(tableHtml, res.filename, 'application/vnd.ms-excel;charset=utf-8');
        setMessage({ type: 'success', text: `Downloaded Excel workbook ${res.filename} (audit logged).` });
      } else if (format === 'pdf') {
        setMessage({
          type: 'success',
          text: `Prepared printable PDF view for "${res.title}" (${res.rows.length} rows).`
        });
        setTimeout(() => window.print(), 200);
      }
    } catch (err) {
      if (err.code === 'RECENT_MFA_REQUIRED') {
        onRequireStepUp?.();
      } else {
        setMessage({ type: 'error', text: err.message });
      }
    }
  };

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-bold border flex items-center space-x-2 ${
            message.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-[#E0F7F4] border-[#008080]/40 text-[#004D4D]'
          }`}
        >
          {message.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Report Selector Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORT_TYPES.map((rep) => {
          const active = selectedType === rep.id;
          return (
            <button
              key={rep.id}
              type="button"
              onClick={() => setSelectedType(rep.id)}
              className={`rounded-xl p-5 text-left border transition-all ${
                active
                  ? 'bg-[#E0F7F4]/80 border-[#008080] shadow-subtle'
                  : 'bg-white border-[#D1EAE6] hover:border-[#008080]/50'
              }`}
            >
              <div className="text-sm font-extrabold text-[#102E2C]">{rep.label}</div>
              <p className="text-xs text-[#486865] mt-1.5 leading-relaxed">{rep.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Export Controls */}
      <div className="rounded-xl bg-white border border-[#D1EAE6] p-5 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-extrabold text-[#102E2C]">
            Generate Protected Report
          </h3>
          <p className="text-xs text-[#486865]">
            Window: {dateRange.fromDate || 'All time'} → {dateRange.toDate || 'Today'} • Every export is recorded in the audit log
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => runReport('csv')}
            className="px-4 py-2.5 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs font-bold flex items-center space-x-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => runReport('excel')}
            className="px-4 py-2.5 rounded-lg border border-[#008080] text-[#008080] hover:bg-[#E0F7F4] text-xs font-bold flex items-center space-x-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            onClick={() => runReport('pdf')}
            className="px-4 py-2.5 rounded-lg border border-[#D1EAE6] text-[#102E2C] hover:bg-[#F5FBFA] text-xs font-bold flex items-center space-x-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Preview Table */}
      {preview && (
        <div className="rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#102E2C]">{preview.title}</h3>
            <span className="text-xs text-[#486865]">{preview.rows.length} rows</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F5FBFA] border-b border-[#D1EAE6] text-[#486865] uppercase font-bold">
                  {preview.headers.map((h) => (
                    <th key={h} className="py-2.5 px-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F7F6]">
                {preview.rows.slice(0, 20).map((row, idx) => (
                  <tr key={idx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2 px-3 text-[#102E2C]">
                        {String(cell ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
