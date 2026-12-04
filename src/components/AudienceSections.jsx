import React from 'react';
import { Check, ArrowRight } from 'lucide-react';
import RevealSection from './RevealSection';

export default function AudienceSections({ onFindJob, onStartHiring }) {
  const jobSeekerPoints = [
    "Browse verified local and hybrid openings with transparent compensation",
    "Apply directly with your skills, experience, and availability",
    "Receive timely interview invites without paying any candidate fees",
    "Track active roles across Sales, Retail, Logistics, Support, and Tech"
  ];

  const employerPoints = [
    "Publish clear role requirements in minutes with structured skill tags",
    "Review verified applicant profiles matched to your city and industry",
    "Coordinate interviews directly without external consultancy commissions",
    "Scale single-city teams or multi-location operations from one place"
  ];

  return (
    <section id="employers" className="py-16 sm:py-24 bg-white border-t border-[#D1EAE6]/60">
      <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12 space-y-16 sm:space-y-20">
        
        {/* Block 1: For Employers (Find Talent) */}
        <RevealSection>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center rounded-2xl bg-[#E0F7F4]/60 border border-[#D1EAE6] p-8 sm:p-12 shadow-subtle">
            <div className="lg:col-span-5 order-2 lg:order-1 bg-white rounded-xl border border-[#D1EAE6] p-6 space-y-3.5">
              {employerPoints.map((pt, idx) => (
                <div key={idx} className="flex items-start space-x-3 text-sm text-[#102E2C]">
                  <span className="w-5 h-5 rounded-md bg-[#004D4D] text-[#E0F7F4] flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </span>
                  <span>{pt}</span>
                </div>
              ))}
            </div>

            <div className="lg:col-span-7 order-1 lg:order-2 space-y-5">
              <span className="inline-block px-3 py-1 rounded-md bg-[#004D4D] text-[#E0F7F4] text-xs font-bold uppercase tracking-wider">
                For Employers
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#102E2C] tracking-tight">
                Hire reliable staff without agency friction
              </h2>
              <p className="text-sm sm:text-base text-[#486865] leading-relaxed max-w-xl">
                Whether hiring one store supervisor or building an entire regional logistics team, Prostaffino helps you reach ready candidates quickly and schedule interviews directly.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onStartHiring}
                  className="px-6 py-3 rounded-lg bg-[#004D4D] hover:bg-[#008080] text-white text-sm font-bold transition-colors inline-flex items-center space-x-2"
                >
                  <span>Start Hiring</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* Block 2: For Job Seekers */}
        <RevealSection>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center rounded-2xl bg-[#F5FBFA] border border-[#D1EAE6] p-8 sm:p-12 shadow-subtle">
            <div className="lg:col-span-7 space-y-5">
              <span className="inline-block px-3 py-1 rounded-md bg-[#E0F7F4] text-[#004D4D] text-xs font-bold uppercase tracking-wider">
                For Job Seekers
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#102E2C] tracking-tight">
                Find dependable work matched to your skills and city
              </h2>
              <p className="text-sm sm:text-base text-[#486865] leading-relaxed max-w-xl">
                Skip confusing job portals and unverified listings. Discover clear job descriptions, upfront salary brackets, and direct employer interviews.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onFindJob}
                  className="px-6 py-3 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-sm font-bold transition-colors inline-flex items-center space-x-2"
                >
                  <span>Find a Job</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-[#D1EAE6] p-6 space-y-3.5">
              {jobSeekerPoints.map((pt, idx) => (
                <div key={idx} className="flex items-start space-x-3 text-sm text-[#102E2C]">
                  <span className="w-5 h-5 rounded-md bg-[#E0F7F4] text-[#008080] flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </span>
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

      </div>
    </section>
  );
}
