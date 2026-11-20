import React, { useState, useEffect } from 'react';
import { X, Send, CheckCircle2, ShieldCheck, Sparkles, Building2 } from 'lucide-react';

export default function QuoteModal({ isOpen, onClose, initialData }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    service: 'Permanent Recruitment',
    headcount: '3-5 Roles',
    seniority: 'Senior / Lead',
    notes: ''
  });

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData(prev => ({
        ...prev,
        service: initialData.service || prev.service,
        headcount: initialData.headcount || prev.headcount,
        seniority: initialData.seniority || prev.seniority,
        notes: initialData.calculatedSLA 
          ? `Calculated SLA: ${initialData.calculatedSLA}. Industry: ${initialData.industry || 'General'}.` 
          : prev.notes
      }));
    }
  }, [initialData]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-xl bg-[#00033D] border border-[#977DFF]/40 rounded-3xl shadow-2xl overflow-hidden z-10">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-[#02064a] to-[#00033D] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-[#0033FF]/30 border border-[#977DFF]/40 flex items-center justify-center text-[#977DFF]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Request Custom Talent Proposal
              </h3>
              <p className="text-[11px] text-slate-400">
                Prostaffino Enterprise Talent Services
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 sm:p-8">
          {submitted ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-xl font-bold text-white">
                Proposal Request Confirmed!
              </h4>
              <p className="text-xs text-slate-300 max-w-sm mx-auto">
                Thank you, <strong className="text-white">{formData.name}</strong>. A Senior Practice Partner will review your requirements for <strong className="text-[#FFCCF2]">{formData.service}</strong> and share a calibrated SLA and cost breakdown at <strong className="text-white">{formData.email}</strong> within 4 hours.
              </p>
              <button
                onClick={() => { setSubmitted(false); onClose(); }}
                className="btn-gradient-primary px-6 py-2 rounded-xl text-xs font-bold"
              >
                Close Window
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Work Email *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+1 (555) 000-0000"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Company or Startup"
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Talent Service Needed
                  </label>
                  <select
                    value={formData.service}
                    onChange={(e) => setFormData({ ...formData, service: e.target.value })}
                    className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                  >
                    <option>Permanent Recruitment</option>
                    <option>Contract Staffing</option>
                    <option>Executive Search</option>
                    <option>Volume Hiring & Rampups</option>
                    <option>Talent Pool Analysis</option>
                    <option>Recruitment Process Outsourcing (RPO)</option>
                    <option>Virtual CHRO / GCC Build</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Headcount Required
                  </label>
                  <select
                    value={formData.headcount}
                    onChange={(e) => setFormData({ ...formData, headcount: e.target.value })}
                    className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                  >
                    <option>1 - 2 Roles</option>
                    <option>3 - 5 Roles</option>
                    <option>6 - 15 Roles</option>
                    <option>20+ Roles (Volume Sprint)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Specific Requirements or Candidate Specs
                </label>
                <textarea
                  rows={2}
                  placeholder="Key technical skills, target timeline, or location preferences..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF] resize-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full btn-gradient-primary py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center space-x-2"
                >
                  {loading ? (
                    <span>Generating Proposal...</span>
                  ) : (
                    <>
                      <span>Submit Request & Get SLA Proposal</span>
                      <Send className="w-4 h-4" />
                    </>
                  )}
                </button>
                <div className="flex items-center justify-center space-x-1.5 text-[10px] text-slate-400 mt-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Backed by 90-Day Placement Guarantee • 100% Confidential</span>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

