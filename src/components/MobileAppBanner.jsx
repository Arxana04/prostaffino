import React, { useState } from 'react';
import { Phone, CalendarCheck, CheckCircle2, Smartphone, Sparkles, MapPin } from 'lucide-react';

export default function MobileAppBanner() {
  const [mobileInput, setMobileInput] = useState('');
  const [linkSent, setLinkSent] = useState(false);
  const [appTab, setAppTab] = useState('review'); // 'review' | 'called'

  const cleanDigits = mobileInput.replace(/\D/g, '').slice(0, 10);
  const isValid10Digits = cleanDigits.length === 10;

  const handleSendLink = (e) => {
    e.preventDefault();
    if (!isValid10Digits) return;
    setLinkSent(true);
    setTimeout(() => setLinkSent(false), 5000);
  };

  return (
    <section className="py-10 sm:py-14 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#E0F7F4] border border-[#B4EBE4] p-7 sm:p-12 shadow-card overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            
            {/* Left Column: App Headline + Inline 10-Digit Mobile Form */}
            <div className="lg:col-span-7 space-y-5 text-center lg:text-left">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white border border-[#B4EBE4] text-xs font-bold text-[#008080]">
                <Smartphone className="w-3.5 h-3.5" />
                <span>Prostaffino Recruiter Android App</span>
              </div>

              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Hiring is <span className="text-[#008080]">45% Faster</span> on the mobile app
              </h2>

              <p className="text-sm sm:text-base font-medium text-slate-700">
                0.1L+ Employers are already using Prostaffino Recruiter on the go
              </p>

              {/* Inline Pill Form (Button starts disabled until 10 digits entered) */}
              {linkSent ? (
                <div className="inline-flex items-center space-x-2 px-5 py-3.5 rounded-full bg-[#008080] text-white text-sm font-semibold shadow-md animate-fadeIn">
                  <CheckCircle2 className="w-5 h-5 text-[#E0F7F4]" />
                  <span>App download link sent via SMS to +91 {cleanDigits}!</span>
                </div>
              ) : (
                <form 
                  onSubmit={handleSendLink}
                  className="max-w-lg mx-auto lg:mx-0 flex flex-col sm:flex-row items-stretch sm:items-center bg-white border border-[#B4EBE4] rounded-3xl sm:rounded-full p-1.5 shadow-sm focus-within:border-[#008080]"
                >
                  <div className="flex items-center flex-1 px-4 py-2">
                    <span className="text-sm font-bold text-[#008080] pr-2 border-r border-slate-200 mr-2.5">
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      placeholder="Enter your 10-digit mobile number..."
                      value={cleanDigits}
                      onChange={(e) => setMobileInput(e.target.value)}
                      className="w-full text-sm text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent font-medium"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!isValid10Digits}
                    className={`px-6 py-3 rounded-full text-sm font-bold transition-all shrink-0 ${
                      isValid10Digits
                        ? 'bg-[#008080] hover:bg-[#006363] text-white shadow-sm cursor-pointer'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    Get App Link
                  </button>
                </form>
              )}
            </div>

            {/* Right Column: Interactive Recruiter Smartphone UI Mockup */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="w-full max-w-[330px] rounded-[2rem] bg-slate-900 p-3 shadow-2xl border-4 border-[#008080]/30">
                <div className="rounded-[1.5rem] bg-white overflow-hidden">
                  
                  {/* App Top Header */}
                  <div className="bg-[#008080] text-white px-4 py-3 flex items-center justify-between">
                    <span className="text-sm font-extrabold">prostaffino. Recruiter</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 font-semibold">
                      Live
                    </span>
                  </div>

                  {/* Interactive Tabs: To Review (30) / Called/invited (13) */}
                  <div className="grid grid-cols-2 border-b border-slate-200 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setAppTab('review')}
                      className={`py-2.5 text-center transition-colors ${
                        appTab === 'review'
                          ? 'text-[#008080] border-b-2 border-[#008080] bg-[#E0F7F4]/50'
                          : 'text-slate-500'
                      }`}
                    >
                      To Review (30)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAppTab('called')}
                      className={`py-2.5 text-center transition-colors ${
                        appTab === 'called'
                          ? 'text-[#008080] border-b-2 border-[#008080] bg-[#E0F7F4]/50'
                          : 'text-slate-500'
                      }`}
                    >
                      Called/invited (13)
                    </button>
                  </div>

                  {/* Filter Chips */}
                  <div className="px-3.5 pt-3 flex items-center gap-1.5 overflow-x-auto text-[10px] font-semibold">
                    <span className="px-2.5 py-1 rounded-full bg-[#008080] text-white shrink-0">All Nearby</span>
                    <span className="px-2.5 py-1 rounded-full bg-[#E0F7F4] text-[#008080] shrink-0">Strong Match</span>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 shrink-0">Immediate Joiner</span>
                  </div>

                  {/* Candidate Profile Card inside Phone */}
                  <div className="p-3.5 space-y-3">
                    <div className="rounded-xl border border-[#B4EBE4] bg-[#F0FBF9] p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {appTab === 'review' ? 'Rohan Sharma' : 'Priya Verma'}
                          </div>
                          <div className="text-[11px] text-slate-600 flex items-center space-x-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-[#008080]" />
                            <span>{appTab === 'review' ? '2.1 km away • 3 yrs exp' : '1.4 km away • Interviewed'}</span>
                          </div>
                        </div>
                        <span className="inline-flex items-center space-x-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#008080] text-white">
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>Strong Match</span>
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-700">
                        Role: <strong>{appTab === 'review' ? 'Field Sales Executive' : 'Telecaller / Support'}</strong>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          className="py-2 rounded-lg border border-[#008080] text-[#008080] text-[11px] font-bold flex items-center justify-center space-x-1 bg-white"
                        >
                          <CalendarCheck className="w-3.5 h-3.5" />
                          <span>Invite for Interview</span>
                        </button>
                        <button
                          type="button"
                          className="py-2 rounded-lg bg-[#008080] text-white text-[11px] font-bold flex items-center justify-center space-x-1"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Call</span>
                        </button>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}
