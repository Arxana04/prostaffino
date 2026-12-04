import React from 'react';
import { Check, Calendar, MapPin, Clock, Briefcase } from 'lucide-react';
import AmbientHeroBackground from './AmbientHeroBackground';

export default function Hero({ onFindJob, onStartHiring, isRevealed = true }) {
  return (
    <section className="relative min-h-screen flex items-center pt-24 sm:pt-28 pb-12 sm:pb-16 overflow-hidden">
      {/* Reusable CSS Ambient Breathing Teal & Mint Background */}
      <AmbientHeroBackground />

      <div className="w-full px-6 sm:px-10 lg:px-16 relative z-10">

        {/* Asymmetrical 2-Column Hero Composition */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center py-3 sm:py-6">

          {/* Left Side: Left-Aligned Headline, Supporting Text, CTAs */}
          <div className="lg:col-span-6 space-y-6 text-left">
            {/* Large Bold Stacked Headline with "Opportunities" highlighted in #008080 */}
            <h1
              className={`-ml-[2px] lg:-ml-[3px] text-[42px] sm:text-[54px] lg:text-[64px] xl:text-[74px] font-extrabold text-[#102E2C] tracking-tight leading-[1.04] ${isRevealed ? 'animate-entrance-2' : 'opacity-0'
                }`}
            >
              Connections<br />
              that matter.<br />
              <span className="text-[#008080]">Opportunities</span><br />
              that last.
            </h1>

            {/* Supporting Text */}
            <p
              className={`text-lg sm:text-xl lg:text-[21px] text-[#486865] leading-relaxed max-w-xl ${isRevealed ? 'animate-entrance-3' : 'opacity-0'
                }`}
            >
              Bringing ambitious individuals and growing businesses together. Your next opportunity starts here.
            </p>

            {/* Primary & Secondary CTAs (Restrained 8-10px rounding) */}
            <div
              className={`flex flex-wrap items-center justify-start gap-4 pt-2 ${isRevealed ? 'animate-entrance-4' : 'opacity-0'
                }`}
            >
              <button
                onClick={onFindJob}
                className="px-8 py-4 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-sm sm:text-base font-bold transition-all shadow-sm hover:shadow-elevated"
              >
                Find a Job
              </button>

              <button
                onClick={onStartHiring}
                className="px-7 py-4 rounded-lg bg-white/80 hover:bg-white text-[#102E2C] border border-[#008080]/25 hover:border-[#008080] text-sm sm:text-base font-semibold transition-all"
              >
                Start Hiring
              </button>
            </div>
          </div>

          {/* Right Side: Overlapping Composition of 3 Custom HTML/CSS Interface Cards */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end lg:pr-14 xl:pr-24">
            <div className="relative w-full max-w-[460px] pt-8 pb-10 sm:px-4">

              {/* 1. Main Card: Translucent Mint-Tinted Glass Surface */}
              <div
                className="animate-float-main relative z-10 rounded-xl p-6 sm:p-7 border border-white/70 shadow-hero-card backdrop-blur-md"
                style={{ backgroundColor: 'rgba(224, 247, 244, 0.72)' }}
              >
                {/* Header Row: Candidate Identity */}
                <div className="flex items-start justify-between pr-20">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-11 h-11 rounded-lg bg-[#004D4D] text-[#E0F7F4] flex items-center justify-center text-sm font-bold shrink-0">
                      RM
                    </div>
                    <div>
                      <div className="text-base font-bold text-[#102E2C]">
                        Rohan Mehta
                      </div>
                      <div className="text-xs font-medium text-[#008080]">
                        Operations &amp; Dispatch Lead
                      </div>
                    </div>
                  </div>
                </div>

                {/* Role & Skills */}
                <div className="mt-6 pt-5 border-t border-[#008080]/15 space-y-3">
                  <div className="flex items-center space-x-2 text-xs font-medium text-[#486865]">
                    <Briefcase className="w-3.5 h-3.5 text-[#008080]" strokeWidth={1.75} />
                    <span>4 Years Experience</span>
                  </div>

                  <div className="text-xs sm:text-sm font-bold tracking-wide text-[#102E2C] uppercase">
                    INVENTORY OPS &nbsp;|&nbsp; DISPATCH &nbsp;|&nbsp; TEAM COORDINATION
                  </div>
                </div>

                {/* Bottom Metadata: Location & Availability */}
                <div className="mt-6 pt-4 border-t border-[#008080]/15 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-1.5 text-[#486865] font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#008080]" strokeWidth={1.75} />
                    <span>Bengaluru, KA</span>
                  </div>

                  <div className="flex items-center space-x-1.5 text-[#102E2C] font-semibold">
                    <Clock className="w-3.5 h-3.5 text-[#008080]" strokeWidth={1.75} />
                    <span>Available: Immediate</span>
                  </div>
                </div>
              </div>

              {/* 2. Small Upper-Right Card: Profile Verified Indicator */}
              <div className="animate-float-upper absolute top-0 right-0 sm:-right-2 z-20 w-44 rounded-xl bg-white border border-[#D1EAE6] p-4 shadow-elevated">
                <div className="w-9 h-9 rounded-lg bg-[#E0F7F4] text-[#008080] flex items-center justify-center mb-3">
                  <Check className="w-5 h-5" strokeWidth={2.25} />
                </div>
                <div className="text-sm font-bold text-[#102E2C]">
                  Profile verified
                </div>
                <div className="text-[11px] text-[#486865] mt-0.5 leading-snug">
                  Contact &amp; work history confirmed
                </div>
              </div>

              {/* 3. Small Lower-Left Notification Card: Deep Teal Background */}
              <div className="animate-float-lower absolute bottom-0 left-0 sm:-left-6 z-20 rounded-xl bg-[#004D4D] text-white px-5 py-3.5 shadow-elevated border border-white/15 flex items-center space-x-3.5">
                <div className="w-8 h-8 rounded-lg bg-[#008080] text-[#E0F7F4] flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-white">
                    Interview scheduled
                  </div>
                  <div className="text-[11px] text-[#E0F7F4]/90">
                    Calendar synced • Tomorrow, 11:00 AM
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
