import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { faqData } from '../data/faqData';
import RevealSection from './RevealSection';

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id="faqs" className="py-16 sm:py-24 bg-[#F5FBFA] border-t border-[#D1EAE6]/60">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 lg:px-12">
        <RevealSection>
          <div className="text-center mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-[#008080] block mb-2">
              Support
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#102E2C] tracking-tight">
              Frequently asked questions
            </h2>
          </div>

          <div className="space-y-3">
            {faqData.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={idx}
                  className={`rounded-xl bg-white border transition-all ${
                    isOpen ? 'border-[#008080]/50 shadow-subtle' : 'border-[#D1EAE6]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 focus:outline-none"
                  >
                    <span className="text-sm sm:text-base font-bold text-[#102E2C]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#008080] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-5 pt-1 text-sm text-[#486865] leading-relaxed border-t border-[#F0F7F6]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </RevealSection>
      </div>
    </section>
  );
}
