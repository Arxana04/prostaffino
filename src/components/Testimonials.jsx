import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Quote } from 'lucide-react';
import { testimonialsData } from '../data/testimonialsData';

export default function Testimonials() {
  const [slide, setSlide] = useState(0); // 0 = 3 cards, 1 = 2 cards

  const visibleTestimonials = testimonialsData.filter(t => t.slide === slide);

  return (
    <section className="py-16 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* H2 Heading */}
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
            Our Happy Recruiters 🎉
          </h2>
        </div>

        {/* Carousel Wrapper */}
        <div className="relative">
          {/* Left Arrow */}
          <button
            onClick={() => setSlide(slide === 0 ? 1 : 0)}
            aria-label="Previous testimonials"
            className="hidden md:flex absolute -left-5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white border border-[#B4EBE4] shadow-lg text-[#008080] hover:bg-[#E0F7F4] items-center justify-center transition-all"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Right Arrow */}
          <button
            onClick={() => setSlide(slide === 0 ? 1 : 0)}
            aria-label="Next testimonials"
            className="hidden md:flex absolute -right-5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white border border-[#B4EBE4] shadow-lg text-[#008080] hover:bg-[#E0F7F4] items-center justify-center transition-all"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Cards Grid (3 cards on slide 1, 2 cards centered on slide 2) */}
          <div className={`grid gap-6 ${
            slide === 0 
              ? 'grid-cols-1 md:grid-cols-3' 
              : 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
          }`}>
            {visibleTestimonials.map((item) => (
              <div
                key={item.id}
                className="relative rounded-2xl bg-white border border-[#B4EBE4] p-7 shadow-card hover:shadow-card-hover transition-all flex flex-col justify-between min-h-[230px] animate-fadeIn"
              >
                {/* Quote text with bolded key phrases */}
                <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed relative z-10">
                  “
                  {item.quoteParts.map((part, idx) =>
                    part.bold ? (
                      <strong key={idx} className="font-bold text-[#008080]">
                        {part.text}
                      </strong>
                    ) : (
                      <span key={idx}>{part.text}</span>
                    )
                  )}
                  ”
                </p>

                {/* Bottom Author & Faint Teal Quote Mark */}
                <div className="pt-6 mt-6 border-t border-slate-100 flex items-end justify-between">
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {item.author}
                    </div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">
                      {item.company}
                    </div>
                  </div>
                  <Quote className="w-9 h-9 text-[#E0F7F4] fill-[#E0F7F4]" />
                </div>
              </div>
            ))}
          </div>

          {/* 2 Pagination Dots */}
          <div className="flex items-center justify-center space-x-2.5 mt-8">
            {[0, 1].map((dotIdx) => (
              <button
                key={dotIdx}
                onClick={() => setSlide(dotIdx)}
                aria-label={`Testimonial slide ${dotIdx + 1}`}
                className={`h-2.5 rounded-full transition-all ${
                  slide === dotIdx ? 'w-8 bg-[#008080]' : 'w-2.5 bg-[#B4EBE4] hover:bg-[#008080]/50'
                }`}
              />
            ))}
          </div>
        </div>

      </div>
    </section>
  );
}
