import React from 'react';
import { ArrowRight } from 'lucide-react';

export default function PreFooterCTA({ onStartHiring }) {
  return (
    <section className="w-full bg-[#E0F7F4] border-t border-b border-[#B4EBE4] py-12 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Hire faster, <span className="text-[#008080]">hire better!</span>
          </h2>
          <p className="text-sm sm:text-base font-medium text-slate-700 mt-1">
            Best way to hire staff in your city
          </p>
        </div>

        <button
          onClick={() => onStartHiring()}
          className="px-9 py-4 rounded-full bg-[#008080] hover:bg-[#006363] text-white text-sm sm:text-base font-bold transition-all shadow-teal-glow hover:scale-[1.02] flex items-center space-x-2 shrink-0"
        >
          <span>Post a Job Now</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}
