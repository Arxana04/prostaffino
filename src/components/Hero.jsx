import React from 'react';
import { ArrowRight, Users, Handshake, TrendingUp } from 'lucide-react';

export default function Hero({ onOpenQuote }) {
  return (
    <section className="relative min-h-screen w-full flex flex-col justify-between pt-24 sm:pt-28 pb-10 sm:pb-14 overflow-hidden bg-[#00033D]">
    <section className="relative min-h-screen w-full flex flex-col justify-between pt-24 sm:pt-28 pb-10 sm:pb-12 overflow-hidden bg-[#00033D]">
      
      {/* FULL BACKGROUND PHOTO WITH PRECISE LEFT-TO-RIGHT GRADIENT BLEND */}
      {/* FULL BACKGROUND PHOTO - CRISP & UNBLURRED */}
      <div className="absolute inset-0 z-0">
        <img 
          src="/images/team-better-together.jpg" 
          alt="Prostaffino Team — Better Together"
          className="w-full h-full object-cover object-[70%_center] sm:object-[62%_center] filter brightness-[0.92] contrast-[1.05]"
          className="w-full h-full object-cover object-[78%_center] sm:object-[82%_center] md:object-[85%_center] lg:object-[88%_center]"
          className="w-full h-full object-cover object-[80%_center] sm:object-[84%_center] md:object-[86%_center] lg:object-[88%_center]"
        />

        {/* Smooth Dark Gradient Mask: Solid navy on the left fading into transparent on the right */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#00033D] via-[#00033D]/92 via-45% to-transparent sm:to-[#00033D]/20" />
        
        {/* Subtle Top & Bottom Vignettes */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#00033D]/80 via-transparent via-50% to-[#00033D]/90" />
        {/* Clean left-focused gradient: Solid dark navy ONLY on the left for text readability, fading completely to 100% transparent before the people */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#00033D] via-[#00033D]/95 via-30% sm:via-35% to-transparent to-55%" />

        {/* Ambient Delicate Curved Contour Accent Lines (as seen in inspiration image) */}
        {/* Minimal top gradient only for header navigation contrast */}
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-[#00033D]/70 to-transparent pointer-events-none" />

        {/* Very subtle curved contour lines in top right */}
        <svg 
          className="absolute top-0 right-0 w-[550px] h-[550px] pointer-events-none opacity-25" 
          className="absolute top-0 right-0 w-[450px] h-[450px] pointer-events-none opacity-20" 
          viewBox="0 0 500 500" 
          fill="none"
        >
          <path 
            d="M500,80 C320,120 220,280 180,500" 
            stroke="url(#curved-line-grad)" 
            strokeWidth="1.5" 
            stroke="#ffffff" 
            strokeWidth="1" 
          />
          <defs>
            <linearGradient id="curved-line-grad" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#0033FF" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>

        <svg 
          className="absolute bottom-0 right-0 w-[450px] h-[300px] pointer-events-none opacity-20" 
          className="absolute bottom-0 right-0 w-[400px] h-[250px] pointer-events-none opacity-15" 
          viewBox="0 0 500 300" 
          fill="none"
        >
          <path 
            d="M500,280 C360,260 280,180 220,0" 
            stroke="#977DFF" 
            strokeWidth="1" 
          />
        </svg>
      </div>

      {/* MAIN HERO CONTENT - VERTICALLY CENTERED */}
      <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 relative z-10 w-full my-auto py-12 sm:py-16">
        <div className="max-w-2xl lg:max-w-3xl space-y-6 sm:space-y-8">
      {/* MAIN HERO CONTENT - SHIFTED TO THE LEFT SO IT DOES NOT OVERLAP THE PEOPLE */}
      <div className="w-full max-w-[1500px] mx-auto px-6 sm:px-10 md:px-14 lg:px-20 relative z-10 my-auto py-10 sm:py-14">
        <div className="max-w-lg lg:max-w-[520px] space-y-6 sm:space-y-7">
          
          {/* Main Headline matching inspiration image */}
          <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-[76px] font-bold text-white tracking-tight leading-[1.08]">
          {/* Main Headline */}
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[70px] font-bold text-white tracking-tight leading-[1.08]">
            Great people<br />
            build great<br />
            <span className="text-[#0033FF]">businesses.</span>
          </h1>

          {/* Subheading matching inspiration image */}
          <p className="text-base sm:text-lg md:text-xl text-slate-300 leading-relaxed font-normal max-w-xl">
          {/* Subheading */}
          <p className="text-sm sm:text-base md:text-lg text-slate-300 leading-relaxed font-normal max-w-md">
            We connect ambitious businesses with exceptional talent, creating opportunities that move careers and companies forward.
          </p>

          {/* Action CTA Buttons matching inspiration image */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
          {/* Action CTA Buttons */}
          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            {/* Primary Blue Pill Button */}
            <button
              onClick={onOpenQuote}
              className="px-8 py-3.5 sm:py-4 rounded-full bg-[#0033FF] hover:bg-[#0600AB] text-white text-sm sm:text-base font-semibold transition-all duration-200 flex items-center space-x-2 shadow-lg shadow-[#0033FF]/30 hover:shadow-[#0033FF]/50 hover:scale-[1.02]"
              className="px-7 sm:px-8 py-3 sm:py-3.5 rounded-full bg-[#0033FF] hover:bg-[#0600AB] text-white text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center space-x-2 shadow-lg shadow-[#0033FF]/30 hover:shadow-[#0033FF]/50 hover:scale-[1.02]"
            >
              <span>Hire Talent</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* Secondary Outlined Pill Button */}
            <a
              href="#jobs"
              className="px-8 py-3.5 sm:py-4 rounded-full border border-white/25 hover:border-white/60 text-white text-sm sm:text-base font-medium transition-all duration-200 flex items-center space-x-2 hover:bg-white/10 backdrop-blur-sm"
              className="px-7 sm:px-8 py-3 sm:py-3.5 rounded-full border border-white/25 hover:border-white/60 text-white text-xs sm:text-sm font-medium transition-all duration-200 flex items-center space-x-2 hover:bg-white/10 backdrop-blur-sm"
            >
              <span>Find Opportunities</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

        </div>
      </div>

      {/* BOTTOM TRUST FEATURES BAR (Bottom Left under the text matching inspiration image) */}
      <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 relative z-10 w-full pt-4">
        <div className="flex flex-wrap items-center gap-6 sm:gap-10 text-xs sm:text-sm font-medium text-slate-300">
      {/* BOTTOM TRUST FEATURES BAR - ALIGNED TO THE LEFT */}
      <div className="w-full max-w-[1500px] mx-auto px-6 sm:px-10 md:px-14 lg:px-20 relative z-10 pb-2">
        <div className="flex flex-wrap items-center gap-5 sm:gap-8 text-xs sm:text-sm font-medium text-slate-300">
          
          {/* Feature 1 */}
          <div className="flex items-center space-x-3 group">
            <div className="text-slate-300 group-hover:text-white transition-colors">
              <Users className="w-5 h-5" />
            </div>
          <div className="flex items-center space-x-2.5 group">
            <Users className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 group-hover:text-white transition-colors shrink-0" />
            <span className="text-slate-200 font-medium">Top Talent Worldwide</span>
          </div>

          {/* Divider */}
          <div className="hidden sm:block w-[1px] h-6 bg-white/15" />
          <div className="hidden sm:block w-[1px] h-5 bg-white/15" />

          {/* Feature 2 */}
          <div className="flex items-center space-x-3 group">
            <div className="text-slate-300 group-hover:text-white transition-colors">
              <Handshake className="w-5 h-5" />
            </div>
          <div className="flex items-center space-x-2.5 group">
            <Handshake className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 group-hover:text-white transition-colors shrink-0" />
            <span className="text-slate-200 font-medium">Trusted by Leading Businesses</span>
          </div>

          {/* Divider */}
          <div className="hidden sm:block w-[1px] h-6 bg-white/15" />
          <div className="hidden sm:block w-[1px] h-5 bg-white/15" />

          {/* Feature 3 */}
          <div className="flex items-center space-x-3 group">
            <div className="text-slate-300 group-hover:text-white transition-colors">
              <TrendingUp className="w-5 h-5" />
            </div>
          <div className="flex items-center space-x-2.5 group">
            <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 group-hover:text-white transition-colors shrink-0" />
            <span className="text-slate-200 font-medium">Building Stronger Teams Together</span>
          </div>

        </div>
      </div>

    </section>
  );
}
