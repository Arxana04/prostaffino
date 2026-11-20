import React, { useState, useEffect } from 'react';
import { 
  X, Briefcase, Sparkles, Send, CheckCircle2, ShieldCheck, 
  ArrowRight, ArrowLeft, Clock, DollarSign, Building2, User 
} from 'lucide-react';

export default function PostJobModal({ isOpen, onClose }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    title: '',
    department: 'Engineering',
    employmentType: 'Permanent Full-time',
    seniority: 'Senior / Lead',
    workModel: 'Hybrid',
    location: '',
    techStack: '',
    minExp: '5+ Years',
    salaryRange: '',
    startDate: 'Within 30 Days',
    companyName: '',
    hiringManagerName: '',
    workEmail: '',
    phone: '',
    notes: ''
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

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

  const handleNext = (e) => {
    e.preventDefault();
    setStep(step + 1);
  };

  const handleBack = () => {
    setStep(step - 1);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-2xl bg-[#00033D] border border-[#977DFF]/40 rounded-3xl shadow-2xl overflow-hidden z-10">
        
        {/* Modal Header */}
        <div className="p-6 bg-gradient-to-r from-[#02064a] to-[#00033D] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#0600AB]/40 border border-[#977DFF]/40 flex items-center justify-center text-[#977DFF]">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                Submit Employer Talent Requisition
              </h3>
              <p className="text-xs text-slate-400">
                Launch a vetted search with dedicated practice recruiters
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

        {/* Step Indicator */}
        {!submitted && (
          <div className="px-6 pt-4 pb-2 bg-[#02064a]/50 border-b border-white/5 flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center space-x-2">
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                step >= 1 ? 'bg-[#977DFF] text-[#00033D] font-bold' : 'bg-white/10 text-slate-400'
              }`}>
                1
              </span>
              <span className={step >= 1 ? 'text-white' : 'text-slate-500'}>Role Details</span>
            </div>
            <div className="w-8 h-[1px] bg-white/10" />
            <div className="flex items-center space-x-2">
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                step >= 2 ? 'bg-[#977DFF] text-[#00033D] font-bold' : 'bg-white/10 text-slate-400'
              }`}>
                2
              </span>
              <span className={step >= 2 ? 'text-white' : 'text-slate-500'}>Tech & Qualifications</span>
            </div>
            <div className="w-8 h-[1px] bg-white/10" />
            <div className="flex items-center space-x-2">
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                step >= 3 ? 'bg-[#977DFF] text-[#00033D] font-bold' : 'bg-white/10 text-slate-400'
              }`}>
                3
              </span>
              <span className={step >= 3 ? 'text-white' : 'text-slate-500'}>Budget & Company</span>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 sm:p-8">
          {submitted ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-2xl font-bold text-white">
                Requisition Successfully Received!
              </h4>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                Thank you, <strong className="text-white">{formData.hiringManagerName}</strong>. Our Practice Lead has created requisition ID <span className="text-[#FFCCF2] font-mono">#PRF-{Math.floor(100000 + Math.random() * 900000)}</span> for <strong className="text-white">{formData.title}</strong>. We will share your calibrated candidate shortlist at <strong className="text-white">{formData.workEmail}</strong>.
              </p>
              <div className="p-4 rounded-xl bg-[#02064a] border border-white/10 text-xs text-slate-300 max-w-sm mx-auto flex items-center space-x-3">
                <Clock className="w-4 h-4 text-[#977DFF] shrink-0" />
                <span>Estimated Shortlist Delivery SLA: <strong>5 - 7 Business Days</strong></span>
              </div>
              <button
                onClick={() => { setSubmitted(false); setStep(1); onClose(); }}
                className="btn-gradient-primary px-6 py-2.5 rounded-xl text-xs font-bold"
              >
                Close Window
              </button>
            </div>
          ) : (
            <form onSubmit={step === 3 ? handleSubmit : handleNext}>
              
              {/* STEP 1: ROLE BASICS */}
              {step === 1 && (
                <div className="space-y-4 animate-fadeIn">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Job Position Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Lead Machine Learning Engineer / VP of Product"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Functional Department
                      </label>
                      <select
                        value={formData.department}
                        onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                      >
                        <option>Engineering & Cloud</option>
                        <option>Executive & Leadership</option>
                        <option>AI, Data & ML</option>
                        <option>Product & Design</option>
                        <option>People & Human Resources</option>
                        <option>Revenue & Operations</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Employment Structure
                      </label>
                      <select
                        value={formData.employmentType}
                        onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                      >
                        <option>Permanent Full-time</option>
                        <option>Contract Staffing (3-12 Mos)</option>
                        <option>Executive Search (Retained)</option>
                        <option>Volume Hiring Sprint</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Work Arrangement
                      </label>
                      <select
                        value={formData.workModel}
                        onChange={(e) => setFormData({ ...formData, workModel: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                      >
                        <option>Hybrid (2-3 Days Office)</option>
                        <option>100% Fully Remote</option>
                        <option>On-site Mandatory</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Location / Geographic Preference
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. San Francisco, CA / London / Bangalore"
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: TECH & SPECS */}
              {step === 2 && (
                <div className="space-y-4 animate-fadeIn">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Must-Have Tech Stack / Core Competencies *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Python, PyTorch, Kubernetes, AWS, Distributed Systems"
                      value={formData.techStack}
                      onChange={(e) => setFormData({ ...formData, techStack: e.target.value })}
                      className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Minimum Experience Required
                      </label>
                      <select
                        value={formData.minExp}
                        onChange={(e) => setFormData({ ...formData, minExp: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                      >
                        <option>3+ Years (Mid-Level)</option>
                        <option>5+ Years (Senior)</option>
                        <option>8+ Years (Staff / Lead)</option>
                        <option>12+ Years (Director / VP)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Target Start Date
                      </label>
                      <select
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                      >
                        <option>Immediate (Urgent Sprint)</option>
                        <option>Within 30 Days</option>
                        <option>Within 60 Days</option>
                        <option>Next Quarter</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Key Responsibilities & Candidate Deliverables
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Outline primary duties or paste snippet from job description..."
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF] resize-none"
                    />
                  </div>
                </div>
              )}

              {/* STEP 3: BUDGET & CONTACT */}
              {step === 3 && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Compensation Budget Range *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. $180k - $240k or £120k + Equity"
                        value={formData.salaryRange}
                        onChange={(e) => setFormData({ ...formData, salaryRange: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Company Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Company or Enterprise"
                        value={formData.companyName}
                        onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Hiring Manager / Recruiter Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Your Full Name"
                        value={formData.hiringManagerName}
                        onChange={(e) => setFormData({ ...formData, hiringManagerName: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Work Email *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="manager@company.com"
                        value={formData.workEmail}
                        onChange={(e) => setFormData({ ...formData, workEmail: e.target.value })}
                        className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Direct Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+1 (555) 000-0000"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0600AB]/20 border border-[#977DFF]/30 flex items-center space-x-3 text-xs text-slate-300">
                    <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span>Includes Prostaffino 90-Day Free Replacement Guarantee.</span>
                  </div>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="pt-6 border-t border-white/10 flex items-center justify-between">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="btn-glass px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                ) : (
                  <div />
                )}

                {step < 3 ? (
                  <button
                    type="submit"
                    className="btn-gradient-primary px-6 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-1.5"
                  >
                    <span>Continue to Step {step + 1}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-gradient-primary px-7 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2"
                  >
                    {loading ? (
                      <span>Launching Requisition...</span>
                    ) : (
                      <>
                        <span>Submit Requisition</span>
                        <Send className="w-4 h-4" />
                      </>
                    )}
                  </button>
                )}
              </div>

            </form>
          )}
        </div>

      </div>
    </div>
  );
}

