import React, { useState, useEffect } from 'react';
import { X, ArrowRight, CheckCircle2, Phone, ShieldCheck, Briefcase, MapPin } from 'lucide-react';
import { categoriesData } from '../data/categoriesData';
import { featuredCities } from '../data/citiesData';

export default function RecruiterLoginModal({ isOpen, onClose, initialContext, onSwitchToJobSeeker }) {
  // Flow steps: 'phone' -> 'otp' -> 'post-job' -> 'success'
  const [step, setStep] = useState('phone');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [jobData, setJobData] = useState({
    roleTitle: '',
    category: 'Delivery',
    city: 'Delhi',
    vacancies: '2',
    salaryMin: '15000',
    salaryMax: '25000',
    companyName: '',
    description: ''
  });

  useEffect(() => {
    if (initialContext) {
      setJobData(prev => ({
        ...prev,
        category: initialContext.category || prev.category,
        city: initialContext.city || prev.city,
        roleTitle: initialContext.category ? `${initialContext.category} Executive` : prev.roleTitle
      }));
    }
  }, [initialContext]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cleanMobile = mobile.replace(/\D/g, '').slice(0, 10);

  const handleContinueStaff = (e) => {
    e.preventDefault();
    if (cleanMobile.length !== 10) return;
    setStep('otp');
  };

  const handleVerifyOtp = (e) => {
    e.preventDefault();
    if (otp.trim().length < 4) return;
    setStep('post-job');
  };

  const handlePublishJob = (e) => {
    e.preventDefault();
    setStep('success');
  };

  const resetAndClose = () => {
    setStep('phone');
    setOtp('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="absolute inset-0" onClick={resetAndClose} />

      <div className="relative w-full max-w-lg bg-white rounded-3xl border border-[#B4EBE4] shadow-2xl overflow-hidden z-10">
        
        {/* Top Mint Header */}
        <div className="bg-[#E0F7F4] px-6 py-5 border-b border-[#B4EBE4] flex items-center justify-between">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">
              {step === 'phone' && 'Hire local staff now!'}
              {step === 'otp' && 'Verify your mobile number'}
              {step === 'post-job' && 'Post a free job in < 1 minute'}
              {step === 'success' && 'Job Posted Successfully!'}
            </h3>
            <p className="text-xs font-semibold text-[#008080] mt-0.5">
              {step === 'phone' && 'Get started from here 👉'}
              {step === 'otp' && `OTP sent to +91 ${cleanMobile}`}
              {step === 'post-job' && 'Fill your role details to receive direct candidate calls'}
              {step === 'success' && 'Your job is live across your selected city'}
            </p>
          </div>
          <button
            onClick={resetAndClose}
            className="p-1.5 rounded-full bg-white text-slate-500 hover:text-[#008080] border border-[#B4EBE4]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          
          {/* STEP 1: MOBILE NUMBER + DUAL INTENT ROUTING (Matching JobHai /hire/recruiter-login) */}
          {step === 'phone' && (
            <form onSubmit={handleContinueStaff} className="space-y-5">
              <div>
                <div className="text-sm font-bold text-slate-800 mb-3">
                  Enter your number to continue
                </div>
                <div className="flex items-center border-2 border-[#B4EBE4] focus-within:border-[#008080] rounded-2xl px-4 py-3 bg-[#F0FBF9]">
                  <Phone className="w-4 h-4 text-[#008080] mr-2" />
                  <span className="text-sm font-bold text-slate-700 pr-2.5 border-r border-slate-300 mr-2.5">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    autoFocus
                    placeholder="Enter 10 digit mobile number to get OTP"
                    value={cleanMobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full bg-transparent text-sm font-semibold text-slate-900 placeholder-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Dual Intent Buttons */}
              <div className="space-y-3 pt-1">
                <button
                  type="submit"
                  disabled={cleanMobile.length !== 10}
                  className={`w-full py-3.5 rounded-full text-sm font-bold flex items-center justify-center space-x-2 transition-all ${
                    cleanMobile.length === 10
                      ? 'bg-[#008080] hover:bg-[#006363] text-white shadow-teal-glow'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <span>I want staff</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {/* Bilingual English/Hindi escape hatch for job seekers */}
                <button
                  type="button"
                  onClick={() => {
                    resetAndClose();
                    onSwitchToJobSeeker();
                  }}
                  className="w-full py-3 rounded-full border-2 border-[#008080] text-[#008080] hover:bg-[#E0F7F4] text-xs sm:text-sm font-bold transition-all"
                >
                  I want a job / मुझे नौकरी चाहिए
                </button>
              </div>

              <p className="text-[11px] text-slate-500 text-center leading-relaxed pt-2">
                By continuing, you agree to Prostaffino’s{' '}
                <span className="text-[#008080] font-semibold">Terms & Conditions</span> and{' '}
                <span className="text-[#008080] font-semibold">Privacy Policy</span>.
              </p>
            </form>
          )}

          {/* STEP 2: OTP VERIFICATION */}
          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block mb-2">
                  Enter 4-Digit OTP (Use 1234 for demo)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  required
                  autoFocus
                  placeholder="• • • •"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  className="w-full text-center tracking-[0.8em] text-2xl font-extrabold border-2 border-[#B4EBE4] focus:border-[#008080] rounded-2xl py-3.5 bg-[#F0FBF9] text-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setStep('phone')}
                  className="text-slate-500 hover:text-[#008080] font-semibold"
                >
                  ← Change number
                </button>
                <button
                  type="button"
                  onClick={() => setOtp('1234')}
                  className="text-[#008080] font-bold hover:underline"
                >
                  Auto-fill demo OTP (1234)
                </button>
              </div>

              <button
                type="submit"
                disabled={otp.length < 4}
                className="w-full py-3.5 rounded-full bg-[#008080] hover:bg-[#006363] disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold transition-all"
              >
                Verify & Continue to Job Posting
              </button>
            </form>
          )}

          {/* STEP 3: QUICK 1-MINUTE JOB POSTING */}
          {step === 'post-job' && (
            <form onSubmit={handlePublishJob} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Job Category *
                  </label>
                  <select
                    value={jobData.category}
                    onChange={(e) => setJobData({ ...jobData, category: e.target.value })}
                    className="w-full border border-[#B4EBE4] rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-900 bg-[#F0FBF9] focus:outline-none focus:border-[#008080]"
                  >
                    {categoriesData.map((c) => (
                      <option key={c.slug} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Hiring City *
                  </label>
                  <select
                    value={jobData.city}
                    onChange={(e) => setJobData({ ...jobData, city: e.target.value })}
                    className="w-full border border-[#B4EBE4] rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-900 bg-[#F0FBF9] focus:outline-none focus:border-[#008080]"
                  >
                    {featuredCities.map((c) => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Role Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Delivery Partner / Telecaller"
                    value={jobData.roleTitle}
                    onChange={(e) => setJobData({ ...jobData, roleTitle: e.target.value })}
                    className="w-full border border-[#B4EBE4] rounded-xl px-3 py-2.5 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#008080]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Company / Shop Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Your business name"
                    value={jobData.companyName}
                    onChange={(e) => setJobData({ ...jobData, companyName: e.target.value })}
                    className="w-full border border-[#B4EBE4] rounded-xl px-3 py-2.5 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#008080]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Vacancies
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={jobData.vacancies}
                    onChange={(e) => setJobData({ ...jobData, vacancies: e.target.value })}
                    className="w-full border border-[#B4EBE4] rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#008080]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Min Salary (₹)
                  </label>
                  <input
                    type="number"
                    value={jobData.salaryMin}
                    onChange={(e) => setJobData({ ...jobData, salaryMin: e.target.value })}
                    className="w-full border border-[#B4EBE4] rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#008080]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Max Salary (₹)
                  </label>
                  <input
                    type="number"
                    value={jobData.salaryMax}
                    onChange={(e) => setJobData({ ...jobData, salaryMax: e.target.value })}
                    className="w-full border border-[#B4EBE4] rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#008080]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-full bg-[#008080] hover:bg-[#006363] text-white text-sm font-bold shadow-teal-glow transition-all"
              >
                Publish Free Job Now
              </button>
            </form>
          )}

          {/* STEP 4: CONFIRMATION */}
          {step === 'success' && (
            <div className="py-4 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#E0F7F4] text-[#008080] flex items-center justify-center mx-auto border-2 border-[#008080]">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h4 className="text-xl font-extrabold text-slate-900">
                Your Free Job is Live!
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                <strong>{jobData.roleTitle || jobData.category}</strong> ({jobData.vacancies} openings) in{' '}
                <strong className="text-[#008080]">{jobData.city}</strong> is now visible to local candidates. Expect direct phone calls on{' '}
                <strong>+91 {cleanMobile}</strong> within hours.
              </p>
              <div className="p-3 rounded-xl bg-[#E0F7F4] border border-[#B4EBE4] text-xs font-semibold text-[#006363] flex items-center justify-center space-x-2">
                <ShieldCheck className="w-4 h-4" />
                <span>Free Job Plan Active • Verified Local Matching</span>
              </div>
              <button
                onClick={resetAndClose}
                className="px-8 py-3 rounded-full bg-[#008080] text-white text-sm font-bold"
              >
                Done
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
