import React from 'react';
import { Briefcase, TrendingUp, CheckCircle, ArrowRight, ShieldCheck, Cpu } from 'lucide-react';
import { industriesData } from '../data/jobsData';

export default function Industries({ onOpenQuote }) {
  return (
    <section id="industries" className="py-24 bg-[#00033D] relative overflow-hidden">
      {/* Glow elements */}
      <div className="absolute top-1/2 right-10 w-[500px] h-[500px] bg-[#0033FF]/15 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <Briefcase className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>Vertical Specialization</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Industry-Specific Search & Staffing Expertise
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg">
            Recruiting high-caliber specialists requires native industry vocabulary, deep regulatory awareness, and nuanced talent networks.
          </p>
        </div>

        {/* 6 Industry Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {industriesData.map((ind, idx) => (
            <div
              key={idx}
              className="rounded-3xl bg-[#02064a]/60 border border-[#977DFF]/20 p-6 flex flex-col justify-between hover:border-[#977DFF]/50 hover:bg-[#02064a]/90 transition-all group hover:-translate-y-1 shadow-lg"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-[#FFCCF2] transition-colors">
                    {ind.name}
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    {ind.metric}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {ind.desc}
                </p>

                <div className="p-3 rounded-xl bg-[#00033D]/60 border border-white/5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#977DFF] block mb-1">
                    Representative Roles Placed:
                  </span>
                  <p className="text-xs text-slate-300 font-medium leading-snug">
                    {ind.roles}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between">
                <span className="text-xs text-slate-400">Specialized Practice</span>
                <button
                  onClick={onOpenQuote}
                  className="text-xs font-semibold text-[#FFCCF2] hover:text-white flex items-center space-x-1"
                >
                  <span>Inquire for {ind.name.split(' ')[0]}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}

