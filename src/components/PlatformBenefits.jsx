import React from 'react';
import { ShieldCheck, MapPin, MessageCircle, FileCheck2 } from 'lucide-react';
import RevealSection from './RevealSection';

export default function PlatformBenefits() {
  const benefits = [
    {
      title: "Verified Identities",
      desc: "Contact verification and structured profile fields ensure authentic communication between applicants and hiring managers.",
      icon: ShieldCheck
    },
    {
      title: "Local City Discovery",
      desc: "Filter opportunities and talent by specific neighbourhoods and cities to reduce commute friction and improve retention.",
      icon: MapPin
    },
    {
      title: "Direct Scheduling",
      desc: "Move directly from application review to interview coordination without waiting on third-party intermediaries.",
      icon: MessageCircle
    },
    {
      title: "Clear Expectations",
      desc: "Upfront role descriptions, experience levels, and compensation ranges align both sides before the first call.",
      icon: FileCheck2
    }
  ];

  return (
    <section id="about-us" className="py-16 sm:py-24 bg-white border-t border-[#D1EAE6]/60">
      <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12">
        <RevealSection>
          <div className="max-w-2xl mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-[#008080] block mb-2">
              Why Prostaffino
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#102E2C] tracking-tight">
              Built for practical, trustworthy hiring
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
            {benefits.map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="space-y-3.5">
                  <div className="w-11 h-11 rounded-xl bg-[#E0F7F4] text-[#008080] flex items-center justify-center">
                    <Icon className="w-5 h-5" strokeWidth={1.8} />
                  </div>
                  <h3 className="text-base font-bold text-[#102E2C]">
                    {b.title}
                  </h3>
                  <p className="text-sm text-[#486865] leading-relaxed">
                    {b.desc}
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
