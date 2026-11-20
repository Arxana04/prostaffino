import React, { useState, useEffect } from 'react';
import { 
  Phone, Mail, MapPin, Search, ChevronDown, Menu, X, ArrowRight, 
  Sparkles, ShieldCheck, Briefcase, Users, FileText, UserCheck, Layers, Crown, Clock, BarChart3
  Phone, Mail, Search, ChevronDown, Menu, X, ArrowRight 
} from 'lucide-react';

export default function Header({ onOpenSearch, onOpenQuote, activeSection }) {
export default function Header({ onOpenSearch, onOpenQuote }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const talentLinks = [
    { name: "Permanent Recruitment", id: "permanent-recruitment", desc: "Direct full-time talent acquisition" },
    { name: "Contract Staffing", id: "contract-staffing", desc: "Agile project squads & contractors" },
    { name: "Executive Search", id: "executive-search", desc: "C-suite & strategic leadership" },
    { name: "Volume Hiring & Rampups", id: "volume-hiring", desc: "High-velocity batch recruitment" },
    { name: "Talent Pool Analysis", id: "talent-pool-analysis", desc: "Market mapping & intelligence" },
    { name: "Recruitment Process Outsourcing", id: "rpo", desc: "End-to-end embedded RPO" }
  ];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 transition-all duration-300">
      {/* Top subtle notification/contact bar */}
      <div className={`hidden xl:block bg-[#00033D]/90 border-b border-white/5 text-xs py-1.5 px-8 backdrop-blur-md transition-all duration-300 ${isScrolled ? 'h-0 py-0 opacity-0 overflow-hidden border-none' : 'h-auto opacity-100'}`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between text-slate-300">
        <div className="w-full max-w-[1500px] mx-auto flex items-center justify-between text-slate-300">
          <div className="flex items-center space-x-6">
            <span className="flex items-center space-x-1.5">
              <Mail className="w-3.5 h-3.5 text-[#0033FF]" />
              <span>talent@prostaffino.com</span>
            </span>
            <span className="flex items-center space-x-1.5">
              <Phone className="w-3.5 h-3.5 text-[#977DFF]" />
              <span>Global Hotline: +1 (800) 776-7823 / +91 80 4920 1800</span>
            </span>
          </div>
          <div className="flex items-center space-x-4 text-xs text-slate-400">
            <span>San Francisco • London • Bangalore • Singapore</span>
            <span>•</span>
            <span className="text-[#FFCCF2]">ISO 9001 & SOC-2 Certified Partner</span>
          </div>
        </div>
      </div>

      {/* Main Navbar matching inspiration layout */}
      <nav className={`px-6 sm:px-10 lg:px-16 transition-all duration-300 ${
      <nav className={`transition-all duration-300 ${
        isScrolled 
          ? 'bg-[#00033D]/95 backdrop-blur-xl border-b border-white/10 shadow-xl py-4' 
          : 'bg-transparent py-5 sm:py-7'
      }`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="w-full max-w-[1500px] mx-auto px-6 sm:px-10 md:px-14 lg:px-20 flex items-center justify-between">
          
          {/* Brand Logo: Clean "prostaffino." exactly as in inspiration image */}
          <a href="#" className="flex items-center group">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              prostaffino<span className="text-[#0033FF] text-3xl sm:text-4xl">.</span>
            </span>
          </a>

          {/* Center Navigation Links: Home, About, Services, Contact */}
          <div className="hidden md:flex items-center space-x-8 lg:space-x-10 text-sm font-medium">
            <a 
              href="#" 
              className="text-white font-semibold relative py-1 after:absolute after:bottom-0 after:left-0 after:w-full after:h-[2.5px] after:bg-[#0033FF] after:rounded-full transition-all"
            >
              Home
            </a>

            <a 
              href="#about" 
              className="text-slate-300 hover:text-white transition-colors"
            >
              About
            </a>

            {/* Services Dropdown */}
            <div 
              className="relative"
              onMouseEnter={() => setServicesDropdownOpen(true)}
              onMouseLeave={() => setServicesDropdownOpen(false)}
            >
              <a 
                href="#services" 
                className="text-slate-300 hover:text-white transition-colors flex items-center space-x-1"
              >
                <span>Services</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${servicesDropdownOpen ? 'rotate-180 text-[#0033FF]' : 'text-slate-400'}`} />
              </a>

              {servicesDropdownOpen && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 pt-3 w-80">
                  <div className="bg-[#00033D]/95 border border-[#977DFF]/30 rounded-2xl p-3 shadow-2xl backdrop-blur-2xl space-y-1">
                    <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FFCCF2] border-b border-white/10">
                      Core Recruitment Practices
                    </div>
                    {talentLinks.map((item, idx) => (
                      <a
                        key={idx}
                        href={`#service-${item.id}`}
                        onClick={() => setServicesDropdownOpen(false)}
                        className="block px-3 py-2 rounded-xl text-xs text-slate-200 hover:text-white hover:bg-[#0033FF]/20 transition-all"
                      >
                        <div className="font-semibold">{item.name}</div>
                        <div className="text-[10px] text-slate-400">{item.desc}</div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <a 
              href="#contact" 
              className="text-slate-300 hover:text-white transition-colors"
            >
              Contact
            </a>
          </div>

          {/* Right Action Buttons: "Find Jobs →" and "Hire Talent →" */}
          <div className="hidden sm:flex items-center space-x-3.5">
            {/* Search quick button */}
            <button 
              onClick={onOpenSearch}
              className="p-2.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              title="Search (⌘K)"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Outlined "Find Jobs →" button */}
            <a 
              href="#jobs"
              className="px-5 py-2.5 rounded-full border border-white/25 hover:border-white/60 text-white text-xs sm:text-sm font-semibold transition-all hover:bg-white/10 flex items-center space-x-1.5 backdrop-blur-sm"
            >
              <span>Find Jobs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>

            {/* Solid Blue "Hire Talent →" button */}
            <button 
              onClick={onOpenQuote}
              className="px-6 py-2.5 rounded-full bg-[#0033FF] hover:bg-[#0600AB] text-white text-xs sm:text-sm font-semibold transition-all flex items-center space-x-1.5 shadow-lg shadow-[#0033FF]/30 hover:shadow-[#0033FF]/50 hover:scale-[1.02]"
            >
              <span>Hire Talent</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile hamburger */}
          <div className="flex items-center space-x-2 md:hidden">
            <button 
              onClick={onOpenSearch}
              className="p-2 rounded-lg bg-white/5 text-slate-300"
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg bg-white/10 text-white"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#00033D]/98 border-b border-white/10 px-6 py-6 backdrop-blur-2xl">
          <div className="space-y-4">
            <a 
              href="#" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-base font-semibold text-white"
            >
              Home
            </a>
            <a 
              href="#about" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-base font-semibold text-slate-300 hover:text-white"
            >
              About
            </a>
            <a 
              href="#services" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-base font-semibold text-slate-300 hover:text-white"
            >
              Services
            </a>
            <a 
              href="#jobs" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-base font-semibold text-slate-300 hover:text-white"
            >
              Find Jobs
            </a>
            <a 
              href="#contact" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-base font-semibold text-slate-300 hover:text-white"
            >
              Contact
            </a>

            <div className="pt-4 space-y-3">
              <button 
                onClick={() => { setMobileMenuOpen(false); onOpenQuote(); }}
                className="w-full py-3 rounded-full bg-[#0033FF] text-white font-bold text-center block text-sm"
              >
                Hire Talent →
              </button>
              <a 
                href="#jobs"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-3 rounded-full border border-white/25 text-white font-semibold text-center block text-sm"
              >
                Find Jobs →
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
