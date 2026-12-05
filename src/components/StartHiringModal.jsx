import React, { useState, useEffect, useRef } from 'react';
import { X, Check } from 'lucide-react';
import { addEmployerRequest } from '../data/platformStore';
import { trackAnalyticsEvent } from '../services/analyticsClient';

export default function StartHiringModal({ isOpen, onClose }) {
  const [formData, setFormData] = useState({
    roleTitle: '',
    industry: 'Sales',
    city: '',
    companyName: '',
    contactPhone: '',
    salaryRange: ''
  });
  const [submitted, setSubmitted] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && isOpen) resetClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    addEmployerRequest(formData);
    trackAnalyticsEvent('form_submitted', { formType: 'enquiry' });
    setSubmitted(true);
  };

  const resetClose = () => {
    if (startedRef.current && !submitted) {
      trackAnalyticsEvent('form_abandoned', { formType: 'enquiry' });
    }
    startedRef.current = false;
    setSubmitted(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102E2C]/45 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={resetClose} />

      <div className="relative w-full max-w-lg rounded-2xl bg-white border border-[#D1EAE6] shadow-elevated overflow-hidden z-10">
        <div className="bg-[#004D4D] text-white px-6 py-5 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-extrabold">
              Post a Role &amp; Start Hiring
            </h3>
            <p className="text-xs text-[#E0F7F4]/85 mt-0.5">
              Share role details to connect with qualified applicants in your city
            </p>
          </div>
          <button
            type="button"
            onClick={resetClose}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white"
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
                Role requirements submitted
              </h4>
              <p className="text-sm text-[#486865]">
                Your listing for <strong className="text-[#008080]">{formData.roleTitle}</strong> in <strong className="text-[#102E2C]">{formData.city}</strong> has been created for <strong className="text-[#102E2C]">{formData.companyName}</strong>.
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
                  Job Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Logistics Coordinator / Sales Executive"
                  value={formData.roleTitle}
                  onChange={(e) => setFormData({ ...formData, roleTitle: e.target.value })}
                  className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3.5 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">
                    Industry *
                  </label>
                  <select
                    value={formData.industry}
                    onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                    className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                  >
                    <option>Sales</option>
                    <option>Retail</option>
                    <option>Logistics</option>
                    <option>Customer Support</option>
                    <option>Back Office</option>
                    <option>Technology</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">
                    Hiring City *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mumbai"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3.5 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Your business name"
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3.5 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">
                    Monthly Salary Range
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ₹22,000 – ₹32,000"
                    value={formData.salaryRange}
                    onChange={(e) => setFormData({ ...formData, salaryRange: e.target.value })}
                    className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3.5 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#102E2C] block mb-1">
                  Contact Phone / Email *
                </label>
                <input
                  type="text"
                  required
                  placeholder="+91 98765 43210 or hr@company.com"
                  value={formData.contactPhone}
                  onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                  className="w-full border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3.5 py-2.5 text-sm text-[#102E2C] bg-[#F5FBFA] focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-sm font-bold transition-colors"
                >
                  Publish Job Listing
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
