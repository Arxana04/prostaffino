import React, { useState, useEffect } from 'react';
import { X, Check, MapPin, Briefcase } from 'lucide-react';

export default function ApplyModal({ isOpen, onClose, job }) {
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    city: '',
    experience: '1–3 years',
    availability: 'Immediate'
  });
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !job) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const resetClose = () => {
    setSubmitted(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102E2C]/45 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={resetClose} />

      <div className="relative w-full max-w-lg rounded-2xl bg-white border border-[#D1EAE6] shadow-elevated overflow-hidden z-10">
        <div className="bg-[#E0F7F4] px-6 py-5 border-b border-[#D1EAE6] flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#008080]">
              Apply for Opening
            </span>
            <h3 className="text-lg font-extrabold text-[#102E2C] mt-0.5">
              {job.title}
            </h3>
            <div className="flex items-center space-x-3 text-xs text-[#486865] mt-1">
              <span className="inline-flex items-center space-x-1">
                <Briefcase className="w-3.5 h-3.5 text-[#008080]" />
                <span>{job.company}</span>
              </span>
              <span className="inline-flex items-center space-x-1">
                <MapPin className="w-3.5 h-3.5 text-[#008080]" />
                <span>{job.location}</span>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={resetClose}
            className="p-1.5 rounded-lg bg-white text-[#486865] hover:text-[#102E2C] border border-[#D1EAE6]"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {submitted ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#E0F7F4] text-[#008080] flex items-center justify-center mx-auto">
                <Check className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-[#102E2C]">
                Application submitted
              </h4>
              <p className="text-sm text-[#486865]">
                Thank you, <strong className="text-[#102E2C]">{formData.fullName}</strong>. Your profile has been shared for <strong className="text-[#008080]">{job.title}</strong>. The hiring team will contact you at <strong className="text-[#102E2C]">{formData.phone}</strong>.
              </p>
              <button
                type="button"
                onClick={resetClose}
                className="px-6 py-2.5 rounded-lg bg-[#008080] text-white text-sm font-bold"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-[#102E2C] block mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your full name"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3.5 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3.5 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">
                    Current City *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bengaluru"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3.5 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">
                    Relevant Experience
                  </label>
                  <select
                    value={formData.experience}
                    onChange={(e) => setFormData({ ...formData, experience: e.target.value })}
                    className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                  >
                    <option>Fresher (0–1 year)</option>
                    <option>1–3 years</option>
                    <option>3–5 years</option>
                    <option>5+ years</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">
                    Availability
                  </label>
                  <select
                    value={formData.availability}
                    onChange={(e) => setFormData({ ...formData, availability: e.target.value })}
                    className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                  >
                    <option>Immediate</option>
                    <option>Within 15 days</option>
                    <option>Within 30 days</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-sm font-bold transition-colors"
                >
                  Submit Application
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
