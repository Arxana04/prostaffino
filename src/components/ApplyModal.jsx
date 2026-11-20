import React, { useState, useEffect } from 'react';
import { X, Upload, CheckCircle2, FileText, Send, Briefcase } from 'lucide-react';

export default function ApplyModal({ isOpen, onClose, job }) {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    linkedin: '',
    portfolio: '',
    coverNote: ''
  });
  const [fileName, setFileName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFileName(e.target.files[0].name);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 700);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-xl bg-[#00033D] border border-[#977DFF]/40 rounded-3xl shadow-2xl overflow-hidden z-10">
        
        {/* Modal Header */}
        <div className="p-6 bg-gradient-to-r from-[#02064a] to-[#00033D] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#0600AB]/40 border border-[#977DFF]/40 flex items-center justify-center text-[#977DFF]">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Submit Candidate Application
              </h3>
              <p className="text-[11px] text-[#FFCCF2]">
                {job?.title || "Executive & Tech Talent Network"}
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

        {/* Modal Body */}
        <div className="p-6 sm:p-8">
          {submitted ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-xl font-bold text-white">
                Application Submitted Successfully!
              </h4>
              <p className="text-xs text-slate-300 max-w-sm mx-auto">
                Thank you, <strong className="text-white">{formData.fullName}</strong>. Your profile has been confidentially routed to our Senior Practice Recruiter for <strong className="text-[#FFCCF2]">{job?.title}</strong>. We will contact you at <strong className="text-white">{formData.email}</strong>.
              </p>
              <button
                onClick={() => { setSubmitted(false); onClose(); }}
                className="btn-gradient-primary px-6 py-2 rounded-xl text-xs font-bold"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Full Legal Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Alex Henderson"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="alex@domain.com"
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
                    LinkedIn / Portfolio URL *
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://linkedin.com/in/..."
                    value={formData.linkedin}
                    onChange={(e) => setFormData({ ...formData, linkedin: e.target.value })}
                    className="w-full bg-[#02064a] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                  />
                </div>
              </div>

              {/* Resume Upload Dropzone */}
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Upload Resume / CV (PDF or DOCX) *
                </label>
                <label className="border-2 border-dashed border-[#977DFF]/30 hover:border-[#977DFF]/70 bg-[#02064a]/50 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer transition-all">
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  {fileName ? (
                    <div className="flex items-center space-x-2 text-xs text-emerald-300 font-medium">
                      <FileText className="w-4 h-4 text-emerald-400" />
                      <span>{fileName}</span>
                    </div>
                  ) : (
                    <div className="text-center space-y-1">
                      <Upload className="w-5 h-5 text-[#977DFF] mx-auto" />
                      <span className="text-xs text-slate-300 font-medium block">
                        Click to browse or drag file here
                      </span>
                      <span className="text-[10px] text-slate-500 block">
                        Max file size: 10MB (PDF, DOCX)
                      </span>
                    </div>
                  )}
                </label>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Executive Summary / Note to Recruiter
                </label>
                <textarea
                  rows={2}
                  placeholder="Key accomplishments, current notice period, target compensation..."
                  value={formData.coverNote}
                  onChange={(e) => setFormData({ ...formData, coverNote: e.target.value })}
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
                    <span>Submitting Application...</span>
                  ) : (
                    <>
                      <span>Submit Application Confidentially</span>
                      <Send className="w-4 h-4" />
                    </>
                  )}
                </button>
                <div className="text-center text-[10px] text-slate-400 mt-2">
                  Prostaffino adheres strictly to GDPR, CCPA, and global candidate privacy standards.
                </div>
              </div>

            </form>
          )}
        </div>

      </div>
    </div>
  );
}

