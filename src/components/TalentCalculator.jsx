import React, { useState } from 'react';
import { Calculator, Sparkles, ArrowRight, ShieldCheck, Clock, Users, DollarSign, CheckCircle2 } from 'lucide-react';

export default function TalentCalculator({ onOpenQuoteWithData }) {
  const [serviceType, setServiceType] = useState('Permanent Recruitment');
  const [headcount, setHeadcount] = useState('3-5');
  const [seniority, setSeniority] = useState('Senior / Lead');
  const [industry, setIndustry] = useState('Artificial Intelligence & SaaS');
  const [urgency, setUrgency] = useState('Standard (15-30 Days)');

  // Dynamic calculations based on state
  const calculateEstimates = () => {
    let slaDays = "14 - 21 Days";
    let recruiters = "2 Dedicated Recruiters";
    let poolDepth = "4,200+ Active Candidates";
    let estSavings = "35% Lower Cost-Per-Hire";

    if (serviceType === 'Executive Search') {
      slaDays = "21 - 35 Days";
      recruiters = "1 Retained Partner + 2 Researchers";
      poolDepth = "450+ Vetted C-Suite Profiles";
      estSavings = "Confidential Retained Governance";
    } else if (serviceType === 'Contract Staffing') {
      slaDays = "48 - 72 Hours";
      recruiters = "Contract Squad Lead + Sourcer";
      poolDepth = "12,000+ Pre-cleared Contractors";
      estSavings = "Zero Statutory Employer Liability";
    } else if (serviceType === 'Volume Hiring & Rampups') {
      slaDays = "30 - 45 Days (Batch Rollout)";
      recruiters = "Full Sprint Pod (5-8 Recruiters)";
      poolDepth = "25,000+ Assessed Applicants";
      estSavings = "45% Savings over standard agency";
    } else if (serviceType === 'Recruitment Process Outsourcing (RPO)') {
      slaDays = "Continuous On-Demand Pipeline";
      recruiters = "Embedded On-site / Remote Talent Team";
      poolDepth = "Proprietary Talent Pipeline";
      estSavings = "Up to 50% Annualized Cost Reduction";
    }

    if (urgency === 'Immediate Sprint (< 14 Days)') {
      slaDays = "Priority Sprint: 7 - 12 Days";
    }

    return { slaDays, recruiters, poolDepth, estSavings };
  };

  const estimates = calculateEstimates();

  const handleProceed = () => {
    onOpenQuoteWithData({
      service: serviceType,
      headcount,
      seniority,
      industry,
      urgency,
      calculatedSLA: estimates.slaDays
    });
  };

  return (
    <section id="calculator" className="py-24 bg-[#00033D] relative overflow-hidden">
      {/* Subtle Glow backdrop */}
      <div className="absolute top-1/2 right-1/4 w-[600px] h-[600px] bg-[#977DFF]/15 blur-[160px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <Calculator className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>Interactive Estimator</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Calculate Your Talent SLA & Delivery Metrics
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg">
            Configure your hiring requirements to receive a real-time turnaround estimate, team allocation model, and projected cost savings.
          </p>
        </div>

        {/* Calculator Interactive Box */}
        <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-b from-[#02064a] to-[#00033D] border border-[#977DFF]/30 p-6 sm:p-10 shadow-2xl backdrop-blur-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Input Controls: 7 cols */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Service Selection */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#FFCCF2] block mb-2">
                  1. Select Recruitment Solution
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    "Permanent Recruitment",
                    "Contract Staffing",
                    "Executive Search",
                    "Volume Hiring & Rampups",
                    "Talent Pool Analysis",
                    "Recruitment Process Outsourcing (RPO)"
                  ].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setServiceType(s)}
                      className={`p-2.5 rounded-xl text-xs font-semibold text-left transition-all border ${
                        serviceType === s
                          ? 'bg-[#0033FF] border-[#977DFF] text-white shadow-glow-sm'
                          : 'bg-[#00033D]/60 border-white/10 text-slate-300 hover:border-[#977DFF]/30'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Headcount Required */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#FFCCF2] block mb-2">
                  2. Positions / Headcount Target
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {["1 - 2 Roles", "3 - 5 Roles", "6 - 15 Roles", "20+ Roles"].map((hc) => (
                    <button
                      key={hc}
                      type="button"
                      onClick={() => setHeadcount(hc)}
                      className={`p-2.5 rounded-xl text-xs font-semibold text-center transition-all border ${
                        headcount === hc
                          ? 'bg-[#977DFF] text-[#00033D] font-bold border-white'
                          : 'bg-[#00033D]/60 border-white/10 text-slate-300 hover:border-[#977DFF]/30'
                      }`}
                    >
                      {hc}
                    </button>
                  ))}
                </div>
              </div>

              {/* Seniority Level */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#FFCCF2] block mb-2">
                  3. Seniority Calibration
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {["Mid-Level Specialist", "Senior / Tech Lead", "Director / C-Suite"].map((sen) => (
                    <button
                      key={sen}
                      type="button"
                      onClick={() => setSeniority(sen)}
                      className={`p-2.5 rounded-xl text-xs font-semibold text-center transition-all border ${
                        seniority === sen
                          ? 'bg-[#0600AB] border-[#FFCCF2] text-white'
                          : 'bg-[#00033D]/60 border-white/10 text-slate-300 hover:border-[#977DFF]/30'
                      }`}
                    >
                      {sen}
                    </button>
                  ))}
                </div>
              </div>

              {/* Industry & Urgency Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Target Domain / Industry
                  </label>
                  <select
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full bg-[#00033D] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                  >
                    <option>Artificial Intelligence & SaaS</option>
                    <option>Banking & FinTech</option>
                    <option>HealthTech & Life Sciences</option>
                    <option>Global Capability Centers (GCC)</option>
                    <option>E-Commerce & Supply Chain</option>
                    <option>Cybersecurity & Infrastructure</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Hiring Urgency
                  </label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    className="w-full bg-[#00033D] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                  >
                    <option>Immediate Sprint (&lt; 14 Days)</option>
                    <option>Standard (15-30 Days)</option>
                    <option>Strategic Pipeline (Quarterly)</option>
                  </select>
                </div>
              </div>

            </div>

            {/* Real-Time Calculated Metrics: 5 cols */}
            <div className="lg:col-span-5 bg-[#00033D]/90 border border-[#977DFF]/40 rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <span className="text-xs font-bold uppercase tracking-wider text-[#FFCCF2]">
                  Estimated Mandate Deliverables
                </span>
                <Sparkles className="w-4 h-4 text-[#977DFF]" />
              </div>

              {/* SLA Metric */}
              <div>
                <span className="text-xs text-slate-400 block">Turnaround Time SLA</span>
                <div className="text-2xl sm:text-3xl font-black text-white mt-0.5 text-gradient-primary">
                  {estimates.slaDays}
                </div>
              </div>

              {/* Recruiter Allocation */}
              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center space-x-2 text-xs text-slate-400">
                  <Users className="w-3.5 h-3.5 text-[#977DFF]" />
                  <span>Dedicated Delivery Team:</span>
                </div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {estimates.recruiters}
                </div>
              </div>

              {/* Talent Pool Access */}
              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center space-x-2 text-xs text-slate-400">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Calibrated Candidate Pool:</span>
                </div>
                <div className="text-sm font-bold text-[#FFCCF2] mt-0.5">
                  {estimates.poolDepth}
                </div>
              </div>

              {/* Economic Advantage */}
              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center space-x-2 text-xs text-slate-400">
                  <DollarSign className="w-3.5 h-3.5 text-[#0033FF]" />
                  <span>Commercial Advantage:</span>
                </div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {estimates.estSavings}
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-4">
                <button
                  onClick={handleProceed}
                  className="w-full btn-gradient-primary py-3.5 rounded-xl text-sm font-bold flex items-center justify-center space-x-2 shadow-glow-sm"
                >
                  <span>Request Proposal With These Specs</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="text-center text-[11px] text-slate-400 mt-2">
                  No commitment required • Free SLA audit & consultation
                </div>
              </div>

            </div>

          </div>
        </div>

      </div>
    </section>
  );
}

