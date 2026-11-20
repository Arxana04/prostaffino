import React from 'react';
import { 
  Award, Sparkles, Layers, Sliders, Headset, TrendingUp, 
  ShieldCheck, CheckCircle2, ArrowRight 
} from 'lucide-react';

export default function WhyUs({ onOpenQuote }) {
  const pillars = [
    {
      title: "Highly Experienced Practice Leads",
      desc: "Our recruiters are seasoned domain specialists who have worked inside tech hubs and enterprises, ensuring high technical fluency and zero wasted interviews.",
      icon: Award
    },
    {
      title: "AI-Powered Talent Intelligence",
      desc: "We combine generative candidate mapping, sentiment analysis, and passive talent discovery to unearth high-performing candidates outside standard boards.",
      icon: Sparkles
    },
    {
      title: "End-To-End Human Capital Solutions",
      desc: "From one-off executive headhunting to continuous RPO and turnkey Global Capability Center (GCC) ramp-ups, we support your entire workforce journey.",
      icon: Layers
    },
    {
      title: "Customized Agile Engagements",
      desc: "No rigid one-size-fits-all contracts. Choose between retained executive searches, success-fee permanent recruitment, or flexible contractor models.",
      icon: Sliders
    },
    {
      title: "Dedicated Account Concierge",
      desc: "A single senior partner oversees your mandate, providing real-time pipeline dashboards, weekly sprint calibrations, and SLA accountability.",
      icon: Headset
    },
    {
      title: "Unmatched 90-Day Guarantee",
      desc: "Every permanent placement is secured by our contractual 90-day replacement warranty. We stand 100% behind the caliber of talent we recommend.",
      icon: ShieldCheck
    }
  ];

  return (
    <section id="about" className="py-24 bg-[#00033D] relative overflow-hidden border-t border-white/5">
      {/* Background glow */}
      <div className="absolute top-1/2 left-0 w-[500px] h-[500px] bg-[#0600AB]/25 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header (Inspired by T3Cogno's Why us section) */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <Award className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>The Prostaffino Advantage</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Why Us? Why Choose Prostaffino?
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg">
            In a fiercely competitive global market, average recruiting yields average results. We partner with leaders who demand precision, speed, and long-term retention.
          </p>
        </div>

        {/* 6 Value Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {pillars.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="rounded-3xl bg-[#02064a]/70 border border-[#977DFF]/20 p-7 hover:border-[#977DFF]/50 hover:bg-[#02064a]/95 transition-all group hover:-translate-y-1 shadow-lg"
              >
                <div className="p-3.5 rounded-2xl bg-[#0600AB]/50 text-[#977DFF] group-hover:bg-[#0033FF] group-hover:text-white transition-colors w-fit mb-5">
                  <Icon className="w-6 h-6" />
                </div>

                <h3 className="text-lg font-bold text-white group-hover:text-[#FFCCF2] transition-colors mb-2">
                  {item.title}
                </h3>

                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* Experience banner (Matching T3Cogno's "25 Years Empowering Growth") */}
        <div className="mt-16 rounded-3xl bg-gradient-to-r from-[#02064a] via-[#0600AB]/40 to-[#00033D] border border-[#977DFF]/30 p-8 sm:p-10 shadow-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-3 text-center lg:text-left">
              <div className="text-5xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-br from-[#FFCCF2] via-[#977DFF] to-[#0033FF]">
                25+
              </div>
              <div className="text-lg font-bold text-white mt-1">
                Years Combined
              </div>
              <div className="text-xs text-slate-400">
                Senior HR & Talent Practice Leadership
              </div>
            </div>

            <div className="lg:col-span-6 space-y-2 text-center lg:text-left">
              <h3 className="text-xl sm:text-2xl font-bold text-white">
                Empowering Growth & Social Impact Across Continents
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Founded on the belief that human potential drives every breakthrough, Prostaffino connects ambitious enterprises with talent that sparks innovation, builds inclusive cultures, and scales resilient global operations.
              </p>
            </div>

            <div className="lg:col-span-3 flex justify-center lg:justify-end">
              <button
                onClick={onOpenQuote}
                className="btn-gradient-primary px-6 py-3.5 rounded-xl text-sm font-bold flex items-center space-x-2 shadow-glow-sm"
              >
                <span>Partner With Us</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

          </div>
        </div>

      </div>
    </section>
  );
}

