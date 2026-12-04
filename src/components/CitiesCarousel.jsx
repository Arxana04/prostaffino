import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowUpRight, MapPin, Building2 } from 'lucide-react';
import { featuredCities } from '../data/citiesData';

export default function CitiesCarousel({ onSelectCity, onViewAllCities }) {
  // 3 views across 14 cities + 1 "View all cities" slot (5 cards per view)
  const [page, setPage] = useState(0);

  const items = [
    ...featuredCities.map(c => ({ ...c, isViewAll: false })),
    { name: "View all cities", isViewAll: true }
  ];

  const totalPages = 3; // 15 items / 5 per page
  const visibleItems = items.slice(page * 5, page * 5 + 5);

  const handlePrev = () => {
    setPage(p => Math.max(0, p - 1));
  };

  const handleNext = () => {
    setPage(p => Math.min(totalPages - 1, p + 1));
  };

  return (
    <section id="cities" className="py-16 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* H2 Heading */}
        <div className="text-center mb-10 sm:mb-12">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
            Hire from <span className="text-[#008080]">500+ cities</span>
          </h2>
        </div>

        {/* 5-Card Carousel with Circular < and > Arrows */}
        <div className="relative">
          {/* Left Arrow (appears once scrolled past page 0) */}
          {page > 0 && (
            <button
              onClick={handlePrev}
              aria-label="Previous cities"
              className="hidden md:flex absolute -left-5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white border border-[#B4EBE4] shadow-lg text-[#008080] hover:bg-[#E0F7F4] items-center justify-center transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {/* Right Arrow */}
          {page < totalPages - 1 && (
            <button
              onClick={handleNext}
              aria-label="Next cities"
              className="hidden md:flex absolute -right-5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white border border-[#B4EBE4] shadow-lg text-[#008080] hover:bg-[#E0F7F4] items-center justify-center transition-all"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* 5-Card Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 sm:gap-5">
            {visibleItems.map((city, idx) => {
              if (city.isViewAll) {
                return (
                  <button
                    key="view-all"
                    onClick={onViewAllCities}
                    className="rounded-2xl bg-[#E0F7F4] border-2 border-dashed border-[#008080]/40 hover:border-[#008080] p-5 flex flex-col items-center justify-center text-center min-h-[190px] transition-all group hover:shadow-card-hover"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#008080] text-white flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                      <ArrowUpRight className="w-6 h-6" />
                    </div>
                    <span className="text-base font-bold text-[#008080]">
                      View all cities
                    </span>
                    <span className="text-xs text-slate-600 mt-1">
                      500+ locations active
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={city.name}
                  onClick={() => onSelectCity(city.name)}
                  className="rounded-2xl bg-white border border-slate-200 hover:border-[#008080] overflow-hidden shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all text-left group flex flex-col"
                >
                  {/* City Landmark Visual Header */}
                  <div className="w-full h-28 bg-gradient-to-br from-[#E0F7F4] to-[#c5f0ea] relative flex flex-col items-center justify-center p-4 overflow-hidden">
                    <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#B4EBE4] flex items-center justify-center text-[#008080] shadow-sm group-hover:scale-110 transition-transform">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <span className="mt-2 inline-flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider text-[#006363] bg-white/75 px-2 py-0.5 rounded-full">
                      <MapPin className="w-2.5 h-2.5" />
                      <span>{city.landmark}</span>
                    </span>
                  </div>

                  {/* City Name & Candidate Count */}
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div className="text-base font-bold text-slate-900 group-hover:text-[#008080] transition-colors">
                      {city.name}
                    </div>
                    <div className="text-xs font-bold text-[#008080] mt-1">
                      {city.candidates}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Mobile Pagination Controls */}
          <div className="flex md:hidden items-center justify-center space-x-4 mt-6">
            <button
              onClick={handlePrev}
              disabled={page === 0}
              className="w-9 h-9 rounded-full border border-[#008080] text-[#008080] disabled:opacity-30 flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-slate-600">
              {page + 1} / {totalPages}
            </span>
            <button
              onClick={handleNext}
              disabled={page === totalPages - 1}
              className="w-9 h-9 rounded-full border border-[#008080] text-[#008080] disabled:opacity-30 flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom CTA Button */}
        <div className="mt-10 text-center">
          <button
            onClick={onViewAllCities}
            className="px-8 py-3 rounded-full bg-[#008080] hover:bg-[#006363] text-white text-sm font-bold transition-all shadow-sm hover:shadow-teal-glow"
          >
            View all cities
          </button>
        </div>

      </div>
    </section>
  );
}
