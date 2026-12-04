import React from 'react';
import { FilePlus2, PhoneCall, UserCheck } from 'lucide-react';

export default function HowToHire({ onStartHiring }) {
  const steps = [
    {
      num: 1,
      title: "Post a free job in less than 1 minute",
      icon: FilePlus2
    },
    {
      num: 2,
      title: "Get direct phone calls from relevant candidates",
      icon: PhoneCall
    },
    {
      num: 3,
      title: "Interview and hire the right staff",
      icon: UserCheck
    }
  ];

  return (
    <section className="py-16 sm:py-20 bg-[#F0FBF9] border-t border-b border-[#E0F7F4]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* H2 Heading */}
        <div className="text-center mb-14">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
            How to hire in <span className="text-[#008080]">less than 48 hours</span>
          </h2>
        </div>

        {/* 3 Columns connected horizontally by dashed lines */}
        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8 items-start">
          
          {/* Horizontal Dashed Connector (Desktop) */}
          <div className="hidden md:block absolute top-11 left-[18%] right-[18%] border-t-2 border-dashed border-[#008080]/35 z-0" />

          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.num} className="relative z-10 flex flex-col items-center text-center px-4">
                {/* Circular Mint Icon Badge (matching JobHai's circular badge) */}
                <div className="w-24 h-24 rounded-full bg-[#E0F7F4] border-2 border-[#008080]/20 shadow-card flex items-center justify-center mb-5 relative">
                  <Icon className="w-10 h-10 text-[#008080]" />
                  <span className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-[#008080] text-white text-xs font-extrabold flex items-center justify-center shadow">
                    {step.num}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-bold text-slate-900 max-w-[260px] leading-snug">
                  {step.title}
                </h3>
              </div>
            );
          })}
        </div>

        {/* Bottom CTA Button */}
        <div className="mt-12 text-center">
          <button
            onClick={() => onStartHiring()}
            className="px-9 py-3.5 rounded-full bg-[#008080] hover:bg-[#006363] text-white text-sm sm:text-base font-bold transition-all shadow-teal-glow"
          >
            Start Hiring
          </button>
        </div>

      </div>
    </section>
  );
}
