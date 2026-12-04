import React from 'react';
import {
  TrendingUp, ShoppingBag, Truck, Headphones, FileSpreadsheet,
  Code2, Calculator, Wrench, ArrowRight
} from 'lucide-react';
import { jobCategories } from '../data/jobsData';
import RevealSection from './RevealSection';

const iconMap = {
  TrendingUp,
  ShoppingBag,
  Truck,
  Headphones,
  FileSpreadsheet,
  Code2,
  Calculator,
  Wrench
};

export default function CategoriesSection({ onSelectCategory }) {
  return (
    <section id="categories" className="py-16 sm:py-24 bg-white border-t border-[#D1EAE6]/60">
      <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12">
        <RevealSection>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#008080] block mb-2">
                Explore Roles
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#102E2C] tracking-tight">
                Browse jobs by category
              </h2>
            </div>
            <p className="text-sm text-[#486865] max-w-md">
              Select a functional area below to view verified openings matched to your skills and preferred location.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {jobCategories.map((cat) => {
              const IconComp = iconMap[cat.icon] || TrendingUp;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => onSelectCategory(cat.industry)}
                  className="p-6 rounded-xl bg-[#F5FBFA] hover:bg-[#E0F7F4]/70 border border-[#D1EAE6] hover:border-[#008080]/50 transition-all text-left group flex flex-col justify-between"
                >
                  <div>
                    <div className="w-10 h-10 rounded-lg bg-white border border-[#D1EAE6] text-[#008080] flex items-center justify-center mb-4 group-hover:bg-[#008080] group-hover:text-white transition-colors">
                      <IconComp className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <h3 className="text-base font-bold text-[#102E2C] group-hover:text-[#008080] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-[#486865] mt-1.5 leading-relaxed">
                      {cat.roles}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#D1EAE6]/70 flex items-center justify-between text-xs font-semibold text-[#008080]">
                    <span>View openings</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              );
            })}
          </div>
        </RevealSection>
      </div>
    </section>
  );
}
