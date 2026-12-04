import React from 'react';
import { ArrowRight } from 'lucide-react';
import RevealSection from './RevealSection';

export default function FinalCTA({ onFindJob, onStartHiring }) {
  return (
    <section className="py-16 sm:py-20 bg-white border-t border-[#D1EAE6]/60">
      <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12">
        <RevealSection>
          <div className="rounded-2xl bg-[#004D4D] text-white px-6 sm:px-12 py-12 sm:py-16 flex flex-col lg:flex-row items-center justify-between gap-8 shadow-elevated">
            <div className="max-w-xl text-center lg:text-left space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#E0F7F4]/85 block">
                Get Started Today
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
                Ready to connect with your next opportunity or hire?
              </h2>
              <p className="text-sm sm:text-base text-[#E0F7F4]/90">
                Join growing businesses and skilled professionals building stronger teams together on Prostaffino.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3.5 shrink-0">
              <button
                type="button"
                onClick={onFindJob}
                className="w-full sm:w-auto px-7 py-3.5 rounded-lg bg-[#E0F7F4] hover:bg-white text-[#004D4D] text-sm font-bold transition-colors flex items-center justify-center space-x-2"
              >
                <span>Find a Job</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onStartHiring}
                className="w-full sm:w-auto px-7 py-3.5 rounded-lg bg-[#008080] hover:bg-[#006666] text-white border border-white/20 text-sm font-bold transition-colors"
              >
                Start Hiring
              </button>
            </div>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}
