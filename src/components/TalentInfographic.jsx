import React, { useState } from 'react';
import { 
  BarChart2, Check, X, Sparkles, TrendingUp, ShieldCheck, 
  Clock, Users, Zap, ArrowRight, Layers, Target, Award
} from 'lucide-react';

export default function TalentInfographic({ onOpenQuote }) {
  const [activeCategory, setActiveCategory] = useState('engineering');

  const comparisonData = {
    engineering: {
      category: "Engineering & Technical Talent",
      stats: [
        {
          factor: "Average Time-to-Fill",
          conventional: "55 - 75 Days",
          prostaffino: "14 - 18 Days",
          winner: "prostaffino",
          impact: "74% Faster Time to Productivity"
        },
        {
          factor: "Talent Market Coverage",
          conventional: "Top 15% (Active Job Boards)",
          prostaffino: "Top 85% (Confidential Passive Networks)",
          winner: "prostaffino",
          impact: "Access to Employed High-Performers"
        },
        {
          factor: "Technical & Code Auditing",
          conventional: "Keyword Resume Matching",
          prostaffino: "360° Peer Technical & System Design Audits",
          winner: "prostaffino",
          impact: "Zero Interview Waste for Engineering Leads"
        },
        {
          factor: "1-Year Candidate Retention",
          conventional: "68% Industry Average",
          prostaffino: "98.6% Audited Retention",
          winner: "prostaffino",
          impact: "Eliminates Costly Early Regret Churn"
        },
        {
          factor: "Placement Warranty",
          conventional: "30 Days (Conditional)",
          prostaffino: "90 Days Full Priority Replacement",
          winner: "prostaffino",
          impact: "100% Contractual Risk Elimination"
        }
      ]
    },
    executive: {
      category: "Executive Search & Leadership",
      stats: [
        {
          factor: "Market Intelligence & Org Mapping",
          conventional: "Recycled Rolodex & Generic Lists",
          prostaffino: "Live Competitor Org Charts & Compensation Heatmaps",
          winner: "prostaffino",
          impact: "Empirical Talent Availability Intelligence"
        },
        {
          factor: "Discretion & Confidentiality",
          conventional: "Public Postings & Leaked Mandates",
          prostaffino: "100% Bilateral NDA & Discreet Outreach",
          winner: "prostaffino",
          impact: "Protects Enterprise Market Reputation"
        },
        {
          factor: "Leadership Synergy Calibration",
          conventional: "Subjective Interviews Only",
          prostaffino: "Psychometric Agility & Team Dynamic Profiling",
          winner: "prostaffino",
          impact: "High Cultural Resonance from Day 1"
        },
        {
          factor: "Turnaround to Shortlist",
          conventional: "60 - 90 Days",
          prostaffino: "21 - 30 Days",
          winner: "prostaffino",
          impact: "Rapid C-Suite & Board Alignment"
        },
        {
          factor: "Search Completion Rate",
          conventional: "78% Completion",
          prostaffino: "99.4% Mandate Closure Rate",
          winner: "prostaffino",
          impact: "Guaranteed Executive Delivery"
        }
      ]
    },
    volume: {
      category: "High-Volume Rampups & GCC Setup",
      stats: [
        {
          factor: "Processing Velocity",
          conventional: "Manual Resume Screening (50/week)",
          prostaffino: "AI-Assisted Assessment Funnels (2,500+/week)",
          winner: "prostaffino",
          impact: "50x Screening Scalability"
        },
        {
          factor: "Offer Dropout Rate",
          conventional: "25% - 35% Counter-Offer Dropouts",
          prostaffino: "< 4.2% Post-Offer Dropouts",
          winner: "prostaffino",
          impact: "Continuous Pre-Boarding Engagement"
        },
        {
          factor: "Hiring Cost Efficiency",
          conventional: "Standard 20-25% Per-Hire Agency Fees",
          prostaffino: "Tiered Volume / RPO Sprints (Saving 42%)",
          winner: "prostaffino",
          impact: "Predictable, Scaled Unit Economics"
        },
        {
          factor: "Turnkey Onboarding & EOR",
          conventional: "Client Internal HR Must Handle All Paperwork",
          prostaffino: "End-to-End Compliance, EOR & Hardware Logistics",
          winner: "prostaffino",
          impact: "Turnkey Day-1 Readiness"
        },
        {
          factor: "Delivery SLA",
          conventional: "Open-Ended Timeline",
          prostaffino: "Contractual Sprint Milestone Guarantees",
          winner: "prostaffino",
          impact: "Guaranteed Rampup Dates"
        }
      ]
    }
  };

  const current = comparisonData[activeCategory];

  return (
    <section className="py-24 bg-[#00033D] relative overflow-hidden border-t border-white/5">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/3 w-[600px] h-[600px] bg-[#0600AB]/20 blur-[170px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <BarChart2 className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>Empirical Performance Benchmarks</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Conventional Hiring vs. Prostaffino Strategic Acquisition
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg">
            See the measurable difference between legacy transactional recruiting agencies and Prostaffino's high-tech, SLA-backed workforce architecture.
          </p>

          {/* Category Tabs */}
          <div className="mt-8 inline-flex p-1 rounded-2xl bg-[#02064a]/80 border border-white/10 text-xs font-medium">
            <button
              onClick={() => setActiveCategory('engineering')}
              className={`px-4 py-2 rounded-xl transition-all ${
                activeCategory === 'engineering'
                  ? 'bg-[#977DFF] text-[#00033D] font-bold shadow-md'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Technical & Engineering
            </button>
            <button
              onClick={() => setActiveCategory('executive')}
              className={`px-4 py-2 rounded-xl transition-all ${
                activeCategory === 'executive'
                  ? 'bg-[#977DFF] text-[#00033D] font-bold shadow-md'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Executive & Leadership
            </button>
            <button
              onClick={() => setActiveCategory('volume')}
              className={`px-4 py-2 rounded-xl transition-all ${
                activeCategory === 'volume'
                  ? 'bg-[#977DFF] text-[#00033D] font-bold shadow-md'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Volume Rampups & GCC
            </button>
          </div>
        </div>

        {/* Comparison Table / Matrix */}
        <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-b from-[#02064a]/90 to-[#00033D]/95 border border-[#977DFF]/30 overflow-hidden shadow-2xl backdrop-blur-xl">
          
          {/* Table Header */}
          <div className="grid grid-cols-12 bg-[#00033D]/90 border-b border-white/10 p-4 sm:p-6 text-xs font-bold uppercase tracking-wider text-slate-400">
            <div className="col-span-4 sm:col-span-4 text-white">
              Recruitment Dimension
            </div>
            <div className="col-span-4 sm:col-span-4 text-slate-400">
              Traditional Agency
            </div>
            <div className="col-span-4 sm:col-span-4 text-[#FFCCF2] flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#977DFF]" />
              <span>Prostaffino Standard</span>
            </div>
          </div>

          {/* Table Rows */}
          <div className="divide-y divide-white/5">
            {current.stats.map((row, idx) => (
              <div 
                key={idx}
                className="grid grid-cols-12 p-4 sm:p-6 items-center hover:bg-white/[0.02] transition-colors gap-2 sm:gap-4"
              >
                {/* Dimension & Business Impact */}
                <div className="col-span-4 sm:col-span-4 space-y-1">
                  <div className="text-sm font-bold text-white">
                    {row.factor}
                  </div>
                  <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                    {row.impact}
                  </span>
                </div>

                {/* Conventional Agency */}
                <div className="col-span-4 sm:col-span-4 text-xs sm:text-sm text-slate-400 flex items-center space-x-2">
                  <div className="p-1 rounded bg-rose-500/10 text-rose-400 shrink-0">
                    <X className="w-3.5 h-3.5" />
                  </div>
                  <span>{row.conventional}</span>
                </div>

                {/* Prostaffino Advantage */}
                <div className="col-span-4 sm:col-span-4 text-xs sm:text-sm font-bold text-[#FFCCF2] flex items-center space-x-2">
                  <div className="p-1 rounded bg-[#0033FF]/40 text-[#977DFF] shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-white font-semibold">{row.prostaffino}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Matrix Bottom Action Footer */}
          <div className="p-6 bg-[#00033D]/95 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-3 text-xs text-slate-300">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>All metrics verified across 500+ client deliverables with audited 98.6% retention.</span>
            </div>

            <button
              onClick={onOpenQuote}
              className="btn-gradient-primary px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center space-x-2 shrink-0"
            >
              <span>Experience The Prostaffino Standard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </div>

      </div>
    </section>
  );
}

