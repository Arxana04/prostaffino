import React from 'react';
import { 
  UserCheck, Award, Building2, FileCheck, Sparkles, Cpu, 
  ArrowRight, ShieldCheck, CheckCircle2 
} from 'lucide-react';
import { hrServicesSuite } from '../data/servicesData';

export default function HRServicesSuite({ onOpenQuote }) {
  const iconMap = {
    UserCheck,
    Award,
    Building2,
    FileCheck,
    Sparkles,
    Cpu
  };

  return (
    <section id="hr-suite" className="py-24 bg-[#00033D] relative overflow-hidden border-t border-white/5">
      {/* Background radial glow */}
      <div className="absolute top-1/3 left-10 w-[500px] h-[500px] bg-[#0600AB]/20 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <Building2 className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>Beyond Recruitment • Complete HR Infrastructure</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Full-Spectrum HR Services Solutions
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg">
            From fractional HR leadership and multi-country payroll compliance to turnkey Global Capability Centers (GCCs), Prostaffino empowers organizations at every growth inflection point.
          </p>
        </div>

        {/* 6-Card Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {hrServicesSuite.map((hr, idx) => {
            const Icon = iconMap[hr.icon] || Sparkles;
            return (
              <div
                key={hr.id}
                className="rounded-3xl bg-[#02064a]/70 border border-[#977DFF]/20 p-7 flex flex-col justify-between hover:border-[#977DFF]/50 hover:bg-[#02064a]/95 transition-all group hover:-translate-y-1 shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 rounded-2xl bg-[#0600AB]/50 text-[#977DFF] group-hover:bg-[#0033FF] group-hover:text-white transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/5 text-[#FFCCF2] border border-white/10">
                      {hr.tag}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-white group-hover:text-[#FFCCF2] transition-colors mb-2">
                    {hr.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {hr.description}
                  </p>
                </div>

                <div className="pt-6 mt-6 border-t border-white/10 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Enterprise Ready</span>
                  <button
                    onClick={onOpenQuote}
                    className="text-xs font-semibold text-[#977DFF] group-hover:text-white flex items-center space-x-1"
                  >
                    <span>Consult Practice</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Global Captive Team Special Spotlight Banner */}
        <div className="mt-12 rounded-3xl bg-gradient-to-r from-[#0600AB]/40 via-[#00033D] to-[#02064a] border border-[#977DFF]/30 p-8 flex flex-col lg:flex-row items-center justify-between gap-6 shadow-2xl">
          <div className="space-y-2 text-center lg:text-left">
            <div className="inline-flex items-center space-x-2 text-xs font-bold text-[#FFCCF2] uppercase tracking-wider">
              <Building2 className="w-4 h-4 text-[#977DFF]" />
              <span>Turnkey Offshore Center Setup</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-white">
              Planning to Build a Global Capability Center (GCC)?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              We manage legal entity formation, physical facility acquisition, IT security compliance, and staff 100+ multidisciplinary engineers in Bangalore or Southeast Asia within 90 days.
            </p>
          </div>

          <button
            onClick={onOpenQuote}
            className="btn-gradient-primary px-7 py-3.5 rounded-xl text-sm font-bold shrink-0 flex items-center space-x-2 shadow-glow-sm"
          >
            <span>GCC Feasibility Briefing</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>
    </section>
  );
}

