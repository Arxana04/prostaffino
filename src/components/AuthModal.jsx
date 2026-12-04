import React, { useState, useEffect } from 'react';
import { X, Check, ArrowRight } from 'lucide-react';

export default function AuthModal({ isOpen, onClose, onSwitchToHire }) {
  const [roleType, setRoleType] = useState('seeker'); // 'seeker' | 'employer'
  const [phone, setPhone] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const digits = phone.replace(/\D/g, '').slice(0, 10);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (digits.length !== 10) return;
    setSubmitted(true);
  };

  const resetClose = () => {
    setSubmitted(false);
    setPhone('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102E2C]/45 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={resetClose} />

      <div className="relative w-full max-w-md rounded-2xl bg-white border border-[#D1EAE6] shadow-elevated overflow-hidden z-10">
        <div className="bg-[#E0F7F4] px-6 py-5 border-b border-[#D1EAE6] flex items-center justify-between">
          <div>
            <img
              src="/images/prostaffino-logo.png"
              alt="ProStaffino"
              className="h-6 w-auto object-contain mb-1.5"
            />
            <p className="text-xs text-[#486865]">
              Log in to access your job applications or hiring dashboard
            </p>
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
                Verification code sent
              </h4>
              <p className="text-sm text-[#486865]">
                A one-time verification code has been requested for <strong className="text-[#102E2C]">+91 {digits}</strong> ({roleType === 'seeker' ? 'Job Seeker' : 'Employer'}).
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
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Role Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#F5FBFA] border border-[#D1EAE6]">
                <button
                  type="button"
                  onClick={() => setRoleType('seeker')}
                  className={`py-2 rounded-md text-xs font-bold transition-colors ${
                    roleType === 'seeker'
                      ? 'bg-[#008080] text-white'
                      : 'text-[#486865] hover:text-[#102E2C]'
                  }`}
                >
                  Job Seeker
                </button>
                <button
                  type="button"
                  onClick={() => setRoleType('employer')}
                  className={`py-2 rounded-md text-xs font-bold transition-colors ${
                    roleType === 'employer'
                      ? 'bg-[#008080] text-white'
                      : 'text-[#486865] hover:text-[#102E2C]'
                  }`}
                >
                  Employer
                </button>
              </div>

              <div>
                <label className="text-xs font-bold text-[#102E2C] block mb-1.5">
                  Mobile Number
                </label>
                <div className="flex items-center border border-[#D1EAE6] focus-within:border-[#008080] rounded-lg px-3.5 py-2.5 bg-[#F5FBFA]">
                  <span className="text-sm font-bold text-[#008080] pr-2.5 border-r border-[#D1EAE6] mr-2.5">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    placeholder="Enter 10-digit mobile number"
                    value={digits}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-transparent text-sm text-[#102E2C] placeholder-[#486865]/60 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={digits.length !== 10}
                className={`w-full py-3 rounded-lg text-sm font-bold flex items-center justify-center space-x-2 transition-colors ${
                  digits.length === 10
                    ? 'bg-[#008080] hover:bg-[#004D4D] text-white'
                    : 'bg-[#E0F7F4] text-[#486865]/60 cursor-not-allowed'
                }`}
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {roleType === 'employer' && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      resetClose();
                      onSwitchToHire();
                    }}
                    className="text-xs font-semibold text-[#008080] hover:underline"
                  >
                    Want to post a role directly? Start Hiring →
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
