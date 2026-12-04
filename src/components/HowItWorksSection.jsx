import React from 'react';
import { UserPlus, MessageSquare, CalendarCheck } from 'lucide-react';
import RevealSection from './RevealSection';

export default function HowItWorksSection() {
  const steps = [
    {
      step: "01",
      title: "Create your profile or post a role",
      desc: "Job seekers highlight core skills and preferred city in minutes; employers outline role requirements, experience, and salary clarity.",
      icon: UserPlus
    },
    {
      step: "02",
      title: "Connect directly with verified matches",
      desc: "Review relevant opportunities or qualified candidates without noisy intermediaries or delayed agency handoffs.",
      icon: MessageSquare
    },
    {
      step: "03",
      title: "Schedule interviews and hire with confidence",
      desc: "Coordinate interview times cleanly, align expectations early, and move smoothly from first conversation to job offer.",
      icon: CalendarCheck
    }
  ];

  return (
    <section id="how-it-works" className="py-16 sm:py-24 bg-[#F5FBFA] border-t border-[#D1EAE6]/60">
      <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12">
        <RevealSection>
          <div className="max-w-2xl mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-[#008080] block mb-2">
              How It Works
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#102E2C] tracking-tight">
              Three simple steps to your next hire or role
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12">
            {steps.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="relative space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-11 h-11 rounded-xl bg-[#E0F7F4] border border-[#D1EAE6] text-[#008080] flex items-center justify-center">
                      <Icon className="w-5 h-5" strokeWidth={1.8} />
                    </div>
                    <span className="text-xs font-extrabold tracking-widest text-[#008080]">
                      STEP {item.step}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-[#102E2C] leading-snug">
                    {item.title}
                  </h3>

                  <p className="text-sm text-[#486865] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </RevealSection>
      </div>
    </section>
  );
}
