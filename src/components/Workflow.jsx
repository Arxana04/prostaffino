import React from 'react';
import { 
  ClipboardCheck, Search, Filter, MessageSquare, CheckCheck, 
  ArrowRight, ShieldCheck, Zap, Sparkles 
} from 'lucide-react';

export default function Workflow({ onOpenQuote }) {
  const steps = [
    {
      num: "01",
      title: "Discovery & Role Calibration",
      desc: "We dissect technical specifications, team dynamics, leadership expectations, and cultural DNA to formulate an airtight hiring scorecard.",
      icon: ClipboardCheck,
      badge: "Stage 1: Alignment"
    },
    {
      num: "02",
      title: "AI-Powered Sourcing & Mapping",
      desc: "Our practice leads activate proprietary talent databases, competitive intelligence, and confidential networks to reach passive top-tier candidates.",
      icon: Search,
      badge: "Stage 2: Intelligence"
    },
    {
      num: "03",
      title: "360° Multi-Tier Vetting",
      desc: "Candidates undergo rigorous domain evaluations, technical case reviews, and psychometric behavioral interviews before you ever see a resume.",
      icon: Filter,
      badge: "Stage 3: Evaluation"
    },
    {
      num: "04",
      title: "Calibrated Client Interviews",
      desc: "We present a curated shortlist of top 3 to 5 contenders with comparative scoring matrices, facilitating streamlined interview rounds.",
      icon: MessageSquare,
      badge: "Stage 4: Selection"
    },
    {
      num: "05",
      title: "Offer, Diligence & 90-Day Assurance",
      desc: "We manage compensation alignment, exhaustive background checks, pre-boarding engagement, and monitor post-hire integration for 90 days.",
      icon: CheckCheck,
      badge: "Stage 5: Integration"
    }
  ];

  return (
    <section id="workflow" className="py-24 bg-[#00033D] relative overflow-hidden border-t border-b border-white/5">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-gradient-to-r from-[#0600AB]/20 via-[#977DFF]/15 to-[#0033FF]/20 blur-[140px] pointer-events-none rounded-full" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Title */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <Zap className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>The Prostaffino Methodology</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Our 5-Stage Precision Recruitment Pipeline
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg leading-relaxed">
            Engineered to minimize time-to-hire while eliminating bad-hire risk. A battle-tested workflow trusted by high-growth startups and global enterprises.
          </p>
        </div>

        {/* 5-Step Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div 
                key={idx}
                className="relative rounded-2xl bg-[#02064a]/75 border border-[#977DFF]/20 p-5 flex flex-col justify-between hover:border-[#977DFF]/60 hover:bg-[#02064a]/95 transition-all group hover:-translate-y-1 shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-br from-[#FFCCF2] to-[#977DFF]">
                      {step.num}
                    </span>
                    <div className="p-2 rounded-xl bg-[#0600AB]/40 text-[#977DFF] group-hover:bg-[#0033FF] group-hover:text-white transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>

                  <span className="text-[10px] uppercase font-bold tracking-wider text-[#FFCCF2] block mb-1">
                    {step.badge}
                  </span>

                  <h3 className="text-base font-bold text-white mb-2 leading-snug">
                    {step.title}
                  </h3>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {step.desc}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-white/10 flex items-center text-[11px] font-semibold text-[#977DFF] group-hover:text-white">
                  <span>Standard SLA: Verified</span>
                  <CheckCheck className="w-3.5 h-3.5 ml-1 text-emerald-400" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Banner with Guarantee */}
        <div className="mt-12 p-6 rounded-2xl bg-gradient-to-r from-[#0600AB]/30 via-[#00033D] to-[#0600AB]/30 border border-[#977DFF]/30 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3 text-center md:text-left">
            <div className="p-3 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                Backed by Our 90-Day Free Replacement Guarantee
              </div>
              <div className="text-xs text-slate-400">
                If a placed candidate leaves within 90 days, we replace them immediately at zero additional fee.
              </div>
            </div>
          </div>

          <button
            onClick={onOpenQuote}
            className="btn-gradient-primary px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold shrink-0 flex items-center space-x-2"
          >
            <span>Start Hiring Mandate</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>
    </section>
  );
}

