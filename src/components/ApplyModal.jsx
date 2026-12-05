import React, { useEffect, useState } from 'react';
import { X, MapPin, Briefcase } from 'lucide-react';
import CandidateApplicationForm from './CandidateApplicationForm';
import { trackAnalyticsEvent } from '../services/analyticsClient';

export default function ApplyModal({ isOpen, onClose, job }) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isOpen && job) {
      trackAnalyticsEvent('job_interaction', {
        positionSlug: job.slug || job.id,
        industry: job.industry,
        actionType: 'open_apply_modal',
      });
    }
  }, [isOpen, job]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = event => { if (event.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, busy, onClose]);

  if (!isOpen || !job) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102E2C]/45 backdrop-blur-sm">
      <button type="button" aria-label="Close application" className="absolute inset-0" onClick={onClose} disabled={busy} tabIndex={-1} />
      <section role="dialog" aria-modal="true" aria-labelledby="apply-modal-title"
        className="relative z-10 w-full max-w-lg max-h-[90dvh] overflow-auto rounded-2xl border border-[#D1EAE6] bg-white shadow-elevated">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#D1EAE6] bg-[#E0F7F4] px-6 py-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#008080]">Apply for opening</span>
            <h2 id="apply-modal-title" className="mt-0.5 text-base font-extrabold text-[#102E2C]">{job.title}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-[#486865]">
              <span className="inline-flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" />{job.company}</span>
              <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{job.location}</span>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close modal"
            className="rounded-lg border border-[#D1EAE6] bg-white p-1.5 text-[#486865] hover:text-[#008080] disabled:opacity-60">
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="p-6"><CandidateApplicationForm job={job} onClose={onClose} onBusyChange={setBusy} /></div>
      </section>
    </div>
  );
}
