import React, { useState } from 'react';
import { 
  UserCheck, Clock, Crown, Users, BarChart3, Layers, CheckCircle2, 
  ArrowRight, Sparkles, Shield, Target, FileText, ChevronRight, Award
} from 'lucide-react';
import { talentServices } from '../data/servicesData';

export default function TalentServices({ onSelectServiceQuote }) {
  const [activeTab, setActiveTab] = useState(talentServices[0].id);
  const [viewMode, setViewMode] = useState('tabs'); // 'tabs' or 'grid'

  const iconMap = {
    UserCheck,
    Clock,
    Crown,
    Users,
    BarChart3,
    Layers
  };

  const currentService = talentServices.find(s => s.id === activeTab) || talentServices[0];
  const CurrentIcon = iconMap[currentService.icon] || UserCheck;

  return (
    <section id="services" className="py-24 relative bg-[#00033D] overflow-hidden">
      {/* Background Accent Gradients */}
      <div className="absolute top-1/4 right-0 w-[500px] h-[500px] bg-[#977DFF]/10 blur-[130px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 left-0 w-[600px] h-[600px] bg-[#0033FF]/10 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header (mirroring T3Cogno's subtitle & title) */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>HR Services • Talent Acquisition</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Comprehensive Talent Acquisition Services
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg leading-relaxed">
            Discover your next high-impact hire with <strong className="text-white">Prostaffino</strong>. Whether you need confidential executive search, rapid contract augmentation, high-volume rampups, or embedded RPO, our specialized practices deliver with speed, precision, and guaranteed retention.
          </p>

          {/* View mode toggle */}
          <div className="mt-6 inline-flex p-1 rounded-xl bg-white/5 border border-white/10 text-xs font-medium">
            <button
              onClick={() => setViewMode('tabs')}
              className={`px-4 py-1.5 rounded-lg transition-all ${
                viewMode === 'tabs' ? 'bg-[#977DFF] text-[#00033D] font-bold shadow-md' : 'text-slate-300 hover:text-white'
              }`}
            >
              Interactive Tabs View
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`px-4 py-1.5 rounded-lg transition-all ${
                viewMode === 'grid' ? 'bg-[#977DFF] text-[#00033D] font-bold shadow-md' : 'text-slate-300 hover:text-white'
              }`}
            >
              All 6 Services Grid
            </button>
          </div>
        </div>

        {/* TABS VIEW */}
        {viewMode === 'tabs' && (
          <div>
            {/* Horizontal Tabs Bar */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 mb-8">
              {talentServices.map((service) => {
                const IconComponent = iconMap[service.icon] || UserCheck;
                const isActive = service.id === activeTab;
                return (
                  <button
                    key={service.id}
                    id={`service-${service.id}`}
                    onClick={() => setActiveTab(service.id)}
                    className={`relative p-3.5 rounded-2xl text-left transition-all duration-200 border flex flex-col justify-between ${
                      isActive 
                        ? 'bg-gradient-to-br from-[#0600AB]/70 to-[#00033D] border-[#977DFF] shadow-glow-sm' 
                        : 'bg-[#02064a]/50 border-white/10 hover:border-[#977DFF]/30 hover:bg-[#02064a]/80'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className={`p-2 rounded-xl transition-colors ${
                        isActive ? 'bg-[#0033FF] text-white' : 'bg-white/5 text-[#977DFF]'
                      }`}>
                        <IconComponent className="w-4 h-4" />
                      </div>
                      {isActive && (
                        <span className="w-2 h-2 rounded-full bg-[#FFCCF2] animate-ping" />
                      )}
                    </div>
                    <div>
                      <div className={`text-xs font-bold leading-snug line-clamp-2 ${
                        isActive ? 'text-white' : 'text-slate-300'
                      }`}>
                        {service.title}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {service.badge}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Tab Detailed Showcase (Full layout inspired by T3Cogno) */}
            <div className="relative rounded-3xl bg-gradient-to-b from-[#02064a]/90 to-[#00033D]/95 border border-[#977DFF]/30 p-6 sm:p-10 shadow-2xl backdrop-blur-xl">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Left 7 Cols: Overview & Detailed Key Points */}
                <div className="lg:col-span-7 space-y-6">
                  {/* Badge + Title */}
                  <div>
                    <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#977DFF]/15 border border-[#977DFF]/30 text-xs font-semibold text-[#FFCCF2] mb-3">
                      <CurrentIcon className="w-3.5 h-3.5 text-[#977DFF]" />
                      <span>{currentService.badge}</span>
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                      {currentService.title}
                    </h3>
                  </div>

                  {/* Deep description paragraphs */}
                  <div className="space-y-3 text-slate-300 text-sm sm:text-base leading-relaxed">
                    <p className="text-white font-medium">
                      {currentService.overview}
                    </p>
                    <p className="text-slate-300">
                      When your organization engages Prostaffino for {currentService.title.toLowerCase()}, we start with exhaustive stakeholder calibration—clarifying your exact hiring milestones, technical parameters, and organizational dynamics to eliminate misaligned submissions.
                    </p>
                  </div>

                  {/* Key Highlights list (matching T3Cogno bullet styling) */}
                  <div className="pt-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#FFCCF2] mb-3">
                      Key Highlights & Methodology
                    </h4>
                    <div className="space-y-2.5">
                      {currentService.keyPoints.map((point, idx) => (
                        <div key={idx} className="flex items-start space-x-3">
                          <CheckCircle2 className="w-4 h-4 text-[#977DFF] shrink-0 mt-0.5" />
                          <span className="text-sm text-slate-200">{point}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Ideal For callout */}
                  <div className="p-4 rounded-xl bg-[#00033D]/70 border border-[#977DFF]/20 text-xs text-slate-300 flex items-start space-x-3">
                    <Target className="w-4 h-4 text-[#FFCCF2] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-white block mb-0.5">Recommended Engagement:</strong>
                      {currentService.idealFor}
                    </div>
                  </div>

                  {/* Action CTA */}
                  <div className="pt-4 flex flex-wrap items-center gap-4">
                    <button
                      onClick={() => onSelectServiceQuote(currentService.title)}
                      className="btn-gradient-primary px-6 py-3.5 rounded-xl text-sm font-bold flex items-center space-x-2"
                    >
                      <span>Request Proposal for {currentService.title}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <a
                      href="#contact"
                      className="btn-glass px-5 py-3.5 rounded-xl text-sm font-semibold text-slate-200 hover:text-white"
                    >
                      Schedule Specialist Discovery
                    </a>
                  </div>
                </div>

                {/* Right 5 Cols: Deliverables & Key Metrics Box */}
                <div className="lg:col-span-5 space-y-6">
                  {/* KPI Stat Callout Card */}
                  <div className="p-6 rounded-2xl bg-gradient-to-br from-[#0600AB]/40 to-[#00033D] border border-[#977DFF]/40 shadow-glow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#FFCCF2]">
                        Service Performance SLA
                      </span>
                      <Award className="w-5 h-5 text-[#977DFF]" />
                    </div>
                    <div className="text-4xl font-extrabold text-gradient-primary">
                      {currentService.stat}
                    </div>
                    <div className="text-sm font-medium text-white mt-1">
                      {currentService.statLabel}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Audited across 500+ client deliverables in 2025-2026.
                    </div>
                  </div>

                  {/* Core Deliverables list */}
                  <div className="p-6 rounded-2xl bg-[#00033D]/80 border border-white/10">
                    <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#FFCCF2] mb-4">
                      <FileText className="w-4 h-4 text-[#977DFF]" />
                      <span>Formal Deliverables & Governance</span>
                    </div>
                    <div className="space-y-3">
                      {currentService.deliverables.map((deliv, idx) => (
                        <div key={idx} className="flex items-start space-x-2.5 text-xs text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0033FF] mt-1.5 shrink-0" />
                          <span>{deliv}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Prostaffino Guarantee Badge */}
                  <div className="p-4 rounded-xl bg-[#0600AB]/20 border border-[#977DFF]/25 flex items-center space-x-3">
                    <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div className="text-xs">
                      <span className="font-semibold text-white block">100% Satisfaction & Compliance Warranty</span>
                      <span className="text-slate-400">Backed by our strict contractual placement guarantee.</span>
                    </div>
                  </div>

                </div>

              </div>
            </div>
          </div>
        )}

        {/* GRID VIEW (Alternative for comprehensive overview) */}
        {viewMode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {talentServices.map((service) => {
              const IconComp = iconMap[service.icon] || UserCheck;
              return (
                <div
                  key={service.id}
                  className="rounded-3xl bg-[#02064a]/80 border border-[#977DFF]/25 p-6 flex flex-col justify-between hover:border-[#977DFF]/60 hover:shadow-glow-sm transition-all group"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="p-2.5 rounded-xl bg-[#0600AB]/50 text-[#977DFF] group-hover:bg-[#0033FF] group-hover:text-white transition-colors">
                        <IconComp className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#977DFF]/15 text-[#FFCCF2] border border-[#977DFF]/25">
                        {service.badge}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-white group-hover:text-gradient-primary transition-colors">
                        {service.title}
                      </h3>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                        {service.shortDesc}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-white/10 space-y-2">
                      {service.keyPoints.slice(0, 3).map((p, i) => (
                        <div key={i} className="flex items-start space-x-2 text-xs text-slate-400">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#977DFF] shrink-0 mt-0.5" />
                          <span className="line-clamp-1">{p}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6 mt-6 border-t border-white/10 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-400 block">Key SLA / Stat</span>
                      <span className="text-sm font-bold text-[#FFCCF2]">{service.stat}</span>
                    </div>
                    <button
                      onClick={() => onSelectServiceQuote(service.title)}
                      className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-[#977DFF]/20 text-xs font-semibold text-white border border-[#977DFF]/30 flex items-center space-x-1.5"
                    >
                      <span>Inquire</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </section>
  );
}

