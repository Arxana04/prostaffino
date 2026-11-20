import React, { useState } from 'react';
import { Star, Quote, ChevronLeft, ChevronRight, CheckCircle2, Building2 } from 'lucide-react';
import { testimonialsData, clientLogos } from '../data/testimonialsData';

export default function Testimonials() {
  const [currentIndex, setCurrentIndex] = useState(0);

  const prev = () => {
    setCurrentIndex((prev) => (prev === 0 ? testimonialsData.length - 1 : prev - 1));
  };

  const next = () => {
    setCurrentIndex((prev) => (prev === testimonialsData.length - 1 ? 0 : prev + 1));
  };

  const t = testimonialsData[currentIndex];

  return (
    <section className="py-24 bg-[#00033D] relative overflow-hidden border-t border-white/5">
      {/* Background glow */}
      <div className="absolute top-1/2 right-0 w-[500px] h-[500px] bg-[#977DFF]/15 blur-[160px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header (Matching T3Cogno's testimonials heading) */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>Client Endorsements & Proof</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Testimonials from Our Esteemed Partners
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg">
            Hear how enterprise leaders, high-growth tech founders, and CHROs achieve hiring velocity and cultural alignment with Prostaffino.
          </p>
        </div>

        {/* Featured Testimonial Carousel Box */}
        <div className="max-w-4xl mx-auto rounded-3xl bg-gradient-to-b from-[#02064a] to-[#00033D] border border-[#977DFF]/30 p-8 sm:p-12 shadow-2xl relative">
          <div className="absolute top-6 right-8 text-[#977DFF]/20">
            <Quote className="w-16 h-16 sm:w-20 sm:h-20" />
          </div>

          <div className="relative z-10 space-y-6">
            {/* Stars & Highlight Tag */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-1">
                {[...Array(t.rating)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 text-amber-400 fill-amber-400" />
                ))}
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#0600AB]/60 text-[#FFCCF2] border border-[#977DFF]/40">
                {t.highlight}
              </span>
            </div>

            {/* Quote Text */}
            <p className="text-lg sm:text-2xl text-white font-medium leading-relaxed italic">
              "{t.quote}"
            </p>

            {/* Author Details */}
            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">
                  {t.author}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300">
                  {t.role} • <span className="text-[#977DFF] font-semibold">{t.company}</span>
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {t.location}
                </p>
              </div>

              {/* Slider Controls */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={prev}
                  className="p-2.5 rounded-xl bg-white/5 hover:bg-[#977DFF]/20 text-slate-300 hover:text-white border border-white/10 transition-colors"
                  aria-label="Previous testimonial"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={next}
                  className="p-2.5 rounded-xl bg-white/5 hover:bg-[#977DFF]/20 text-slate-300 hover:text-white border border-white/10 transition-colors"
                  aria-label="Next testimonial"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Slider Dots Indicator */}
            <div className="flex justify-center space-x-2 pt-2">
              {testimonialsData.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === currentIndex ? 'w-8 bg-[#977DFF]' : 'w-2 bg-white/20'
                  }`}
                  aria-label={`Slide ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Client Logos Row (Inspired by T3Cogno's trusted by top companies) */}
        <div className="mt-16 text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-6">
            Trusted by Forward-Thinking Enterprise Brands Worldwide
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            {clientLogos.map((client, idx) => (
              <div
                key={idx}
                className="px-6 py-3 rounded-2xl bg-[#02064a]/50 border border-white/5 hover:border-[#977DFF]/30 transition-all flex items-center space-x-2"
              >
                <Building2 className="w-4 h-4 text-[#977DFF]" />
                <span className="text-sm font-bold text-slate-200">{client.name}</span>
                <span className="text-[10px] text-slate-400 hidden sm:inline">({client.industry})</span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
}

