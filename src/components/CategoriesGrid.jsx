import React, { useState } from 'react';
import {
  Bike, Car, Package, Factory, Sparkles, Briefcase, Shield, Paintbrush,
  Hammer, Wrench, Snowflake, Scissors, Heart, ChefHat, Utensils, HeartPulse,
  Stethoscope, FlaskConical, Award, Calendar, Laptop, PhoneCall, Headset,
  TrendingUp, Megaphone, BarChart3, PenTool, MapPin, ShoppingBag, CreditCard,
  Users, UserCheck, GraduationCap, Video, Palette, Code2, Cpu, Zap,
  Droplets, Settings, Compass, Shirt, Scale, Calculator
} from 'lucide-react';
import { categoriesData } from '../data/categoriesData';

const iconMap = {
  Bike, Car, Package, Factory, Sparkles, Briefcase, Shield, Paintbrush,
  Hammer, Wrench, Snowflake, Scissors, Heart, ChefHat, Utensils, HeartPulse,
  Stethoscope, FlaskConical, Award, Calendar, Laptop, PhoneCall, Headset,
  TrendingUp, Megaphone, BarChart3, PenTool, MapPin, ShoppingBag, CreditCard,
  Users, UserCheck, GraduationCap, Video, Palette, Code2, Cpu, Zap,
  Droplets, Settings, Compass, Shirt, Scale, Calculator
};

export default function CategoriesGrid({ onSelectCategory }) {
  const [expanded, setExpanded] = useState(false);

  const visibleCategories = expanded ? categoriesData : categoriesData.slice(0, 10);

  return (
    <section id="categories" className="py-16 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* H2 Heading */}
        <div className="text-center mb-10 sm:mb-12">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
            Hire from <span className="text-[#008080]">40+ categories</span>
          </h2>
        </div>

        {/* 5-Column Grid of Category Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
          {visibleCategories.map((cat) => {
            const IconComp = iconMap[cat.icon] || Briefcase;
            return (
              <button
                key={cat.slug}
                onClick={() => onSelectCategory(cat.name)}
                className="rounded-2xl bg-white border border-slate-200 hover:border-[#008080] overflow-hidden shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all text-left group flex flex-col animate-fadeIn"
              >
                {/* Top Worker Category Visual Banner */}
                <div className="w-full h-24 bg-[#E0F7F4] flex items-center justify-center relative overflow-hidden">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-[#B4EBE4] flex items-center justify-center text-[#008080] shadow-sm group-hover:bg-[#008080] group-hover:text-white transition-colors">
                    <IconComp className="w-6 h-6" />
                  </div>
                  <span className="absolute top-2 right-2 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/80 text-[#006363]">
                    {cat.group}
                  </span>
                </div>

                {/* Title & Candidate Count */}
                <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
                  <div className="text-sm font-bold text-slate-900 group-hover:text-[#008080] transition-colors leading-snug">
                    {cat.name}
                  </div>
                  <div className="text-xs font-semibold text-[#008080] mt-1.5">
                    ({cat.candidates} candidates)
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Expand Button (One-way expand; disappears after expansion matching JobHai) */}
        {!expanded && (
          <div className="mt-10 text-center">
            <button
              onClick={() => setExpanded(true)}
              className="px-8 py-3 rounded-full btn-teal-outline text-sm font-bold"
            >
              Show all categories
            </button>
          </div>
        )}

      </div>
    </section>
  );
}
