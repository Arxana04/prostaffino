import React, { useState } from 'react';
import { 
  HeartHandshake, Users, Sparkles, CheckCircle2, ArrowRight, 
  ShieldCheck, Zap, Award, Layers, Target, Clock, Maximize2
} from 'lucide-react';

export default function BetterTogetherSection({ onOpenQuoteWithSquad }) {
  const [selectedSquad, setSelectedSquad] = useState('saas');

  const squads = {
    saas: {
      title: "Full-Stack Cloud & SaaS Squad",
      roles: ["1 Principal Architect", "3 Senior Full-Stack Engineers", "1 DevOps / SRE Lead", "1 Senior Product Designer"],
      turnaround: "18 Business Days",
      synergyScore: "99.4%",
      idealFor: "Accelerating MVP to Enterprise SaaS or microservices migration",
      highlight: "Rapid Agile Sprint Deployment"
    },
    ai: {
      title: "Generative AI & Data Intelligence Squad",
      roles: ["1 Head of AI / Research Scientist", "2 Senior ML / LLM Engineers", "1 Data Platform Engineer", "1 MLOps Specialist"],
      turnaround: "21 Business Days",
      synergyScore: "98.9%",
      idealFor: "Fine-tuning foundational models, autonomous agents, and enterprise AI",
      highlight: "High Technical Velocity"
    },
    gcc: {
      title: "Global Capability Center (GCC) Rampup Core",
      roles: ["1 Center Director / Site Lead", "2 Engineering Managers", "8 Core Senior Engineers", "1 Embedded People Ops Lead"],
      turnaround: "35 Business Days",
      synergyScore: "99.1%",
      idealFor: "Setting up turnkey offshore R&D hubs in Bangalore or Southeast Asia",
      highlight: "Turnkey Infrastructure & Staffing"
    }
  };

  const currentSquad = squads[selectedSquad];

  const handleHireSquad = () => {
    onOpenQuoteWithSquad({
      service: "Volume Hiring & Rampups",
      headcount: currentSquad.title,
      notes: `Squad Selected: ${currentSquad.title}. Estimated SLA: ${currentSquad.turnaround}.`
    });
  };

  return (
    <section className="py-24 bg-[#00033D] relative overflow-hidden border-t border-b border-white/5">
      {/* Ambient glow */}
      <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[700px] h-[700px] bg-[#977DFF]/15 blur-[170px] rounded-full pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[600px] h-[600px] bg-[#0033FF]/15 blur-[160px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#0600AB]/50 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <HeartHandshake className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>The Prostaffino Philosophy</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Better Together: The Science of High-Synergy Teams
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg leading-relaxed">
            Hiring top individual talent is only half the equation. Peak velocity occurs when professionals complement each other's technical craft, trust each other implicitly, and execute as one cohesive unit.
          </p>
        </div>

        {/* EXPANSIVE WIDESCREEN FULL-WIDTH FITTED PHOTO SHOWCASE */}
        <div className="relative rounded-3xl overflow-hidden border border-[#977DFF]/40 bg-[#02064a]/80 shadow-2xl mb-16 group">
          <div className="relative w-full h-[380px] sm:h-[500px] lg:h-[600px] overflow-hidden">
            <img 
              src="/images/team-better-together.jpg" 
              alt="Prostaffino Team Collaboration — Better Together"
              className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-700"
            />
            {/* Subtle multi-layer gradient mask */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#00033D] via-[#00033D]/30 to-transparent opacity-90" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#00033D]/60 via-transparent to-[#00033D]/60" />
          </div>

          {/* Floating Pill on Photo */}
          <div className="absolute top-6 left-6 bg-[#00033D]/85 border border-[#977DFF]/40 px-4 py-2 rounded-full backdrop-blur-xl shadow-lg flex items-center space-x-2 text-xs font-bold text-white">
            <HeartHandshake className="w-4 h-4 text-[#FFCCF2]" />
            <span>#BetterTogether • Building High-Performance Team Culture</span>
          </div>

          {/* Bottom Overlay Glass Banner */}
          <div className="absolute bottom-6 left-6 right-6 p-6 sm:p-8 rounded-2xl bg-[#00033D]/90 border border-[#977DFF]/40 backdrop-blur-2xl shadow-2xl flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="space-y-1.5 text-center lg:text-left">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FFCCF2] block">
                The Prostaffino Team Benchmark
              </span>
              <p className="text-sm sm:text-lg font-bold text-white max-w-2xl">
                "Great organizations are not built on isolated heroes. They are built on cohesive squads that share vision and achieve breakthroughs together."
              </p>
            </div>

            <div className="flex items-center space-x-4 sm:space-x-6 shrink-0">
              <div className="text-center">
                <span className="text-xl sm:text-2xl font-black text-gradient-primary block">98.6%</span>
                <span className="text-[10px] text-slate-400 font-medium">1-Year Retention</span>
              </div>
              <div className="w-[1px] h-10 bg-white/10" />
              <div className="text-center">
                <span className="text-xl sm:text-2xl font-black text-gradient-accent block">&lt; 4.2%</span>
                <span className="text-[10px] text-slate-400 font-medium">Offer Dropouts</span>
              </div>
              <div className="w-[1px] h-10 bg-white/10" />
              <div className="text-center">
                <span className="text-xl sm:text-2xl font-black text-white block">90 Days</span>
                <span className="text-[10px] text-slate-400 font-medium">Full Guarantee</span>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Squad Assembler Section */}
        <div className="rounded-3xl bg-gradient-to-b from-[#02064a]/90 to-[#00033D]/95 border border-[#977DFF]/30 p-6 sm:p-10 shadow-2xl backdrop-blur-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#FFCCF2]">
                <Layers className="w-3.5 h-3.5 text-[#977DFF]" />
                <span>Turnkey Squad Architecture</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
                Assemble Pre-Vetted Project Squads
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Rather than recruiting individual contributors one-by-one over months, deploy calibrated, cross-functional squads calibrated to hit the ground running.
              </p>

              {/* Selector Tabs */}
              <div className="space-y-2 pt-2">
                {[
                  { key: 'saas', label: 'Cloud SaaS Engineering Squad' },
                  { key: 'ai', label: 'Generative AI & LLM Squad' },
                  { key: 'gcc', label: 'Offshore GCC Rampup Pod' }
                ].map((s) => (
                  <button
                    key={s.key}
                    onClick={() => setSelectedSquad(s.key)}
                    className={`w-full p-3.5 rounded-xl text-xs sm:text-sm font-semibold text-left transition-all border flex items-center justify-between ${
                      selectedSquad === s.key
                        ? 'bg-[#0033FF] border-[#977DFF] text-white shadow-glow-sm'
                        : 'bg-[#00033D]/60 border-white/10 text-slate-300 hover:border-[#977DFF]/30'
                    }`}
                  >
                    <span>{s.label}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ))}
              </div>
            </div>

            {/* Right 7 Cols: Squad Details */}
            <div className="lg:col-span-7 bg-[#00033D]/90 border border-[#977DFF]/30 rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h4 className="text-lg font-bold text-white">
                  {currentSquad.title}
                </h4>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#977DFF]/20 text-[#FFCCF2]">
                  {currentSquad.highlight}
                </span>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-3">
                  Included Squad Members:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentSquad.roles.map((role, idx) => (
                    <div key={idx} className="flex items-center space-x-2 text-xs sm:text-sm text-slate-200">
                      <CheckCircle2 className="w-4 h-4 text-[#977DFF] shrink-0" />
                      <span>{role}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/10 text-xs">
                <div>
                  <span className="text-slate-400 block">Deployment SLA:</span>
                  <strong className="text-white text-base font-bold flex items-center space-x-1.5 mt-0.5">
                    <Clock className="w-4 h-4 text-[#0033FF]" />
                    <span>{currentSquad.turnaround}</span>
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Synergy Alignment Rating:</span>
                  <strong className="text-emerald-400 text-base font-bold flex items-center space-x-1.5 mt-0.5">
                    <Zap className="w-4 h-4" />
                    <span>{currentSquad.synergyScore}</span>
                  </strong>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/5 text-xs text-slate-300">
                <strong className="text-white">Recommended Engagement: </strong>
                {currentSquad.idealFor}
              </div>

              <button
                onClick={handleHireSquad}
                className="w-full btn-gradient-primary py-3.5 rounded-xl text-sm font-bold flex items-center justify-center space-x-2 shadow-glow-sm"
              >
                <span>Deploy This {currentSquad.title.split(' ')[0]} Squad</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

          </div>
        </div>

      </div>
    </section>
  );
}
