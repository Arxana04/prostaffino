import React, { useState } from 'react';
import { 
  Mail, Phone, MapPin, Send, ArrowRight, ShieldCheck, 
  Linkedin, Twitter, Instagram, Facebook, Github, CheckCircle2 
} from 'lucide-react';

export default function Footer({ onOpenQuote }) {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (newsletterEmail) {
      setSubscribed(true);
      setTimeout(() => setSubscribed(false), 5000);
      setNewsletterEmail('');
    }
  };

  return (
    <footer className="bg-[#000227] border-t border-[#977DFF]/25 pt-16 pb-12 text-slate-400 relative overflow-hidden">
      {/* Subtle bottom glow */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[900px] h-[300px] bg-gradient-to-t from-[#0600AB]/20 via-[#0033FF]/10 to-transparent blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Top Newsletter & CTA Section */}
        <div className="pb-12 border-b border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-2">
            <h3 className="text-xl sm:text-2xl font-bold text-white">
              Stay Ahead with Prostaffino Talent Insights
            </h3>
            <p className="text-xs sm:text-sm text-slate-300">
              Receive quarterly executive compensation benchmarks, global engineering hiring trends, and market mapping intelligence.
            </p>
          </div>

          <div className="lg:col-span-6">
            {subscribed ? (
              <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Thank you for subscribing! Your quarterly talent report will arrive shortly.</span>
              </div>
            ) : (
              <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  placeholder="Enter your corporate email address..."
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  className="flex-1 bg-[#02064a] border border-[#977DFF]/30 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#FFCCF2]"
                />
                <button
                  type="submit"
                  className="btn-gradient-primary px-6 py-3 rounded-xl text-xs font-bold shrink-0 flex items-center justify-center space-x-2"
                >
                  <span>Subscribe</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        </div>

        {/* 4-Column Footer Navigation Links (Matching T3Cogno) */}
        <div className="py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          
          {/* Col 1: Brand & Bio */}
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FFCCF2] via-[#977DFF] to-[#0033FF] p-[1.5px] shadow-glow-sm">
                <div className="w-full h-full bg-[#00033D] rounded-[10px] flex items-center justify-center">
                  <span className="font-extrabold text-lg text-gradient-accent">P</span>
                </div>
              </div>
              <span className="text-xl font-extrabold text-white tracking-tight">
                Prostaffino
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Global executive search, technical headhunting, and strategic workforce solutions partner. Empowering high-growth companies with precision talent.
            </p>

            <div className="flex items-center space-x-3 pt-2">
              <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-white/5 hover:bg-[#977DFF]/20 text-slate-300 hover:text-white transition-colors">
                <Linkedin className="w-4 h-4" />
              </a>
              <a href="https://twitter.com" target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-white/5 hover:bg-[#977DFF]/20 text-slate-300 hover:text-white transition-colors">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="https://instagram.com" target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-white/5 hover:bg-[#977DFF]/20 text-slate-300 hover:text-white transition-colors">
                <Instagram className="w-4 h-4" />
              </a>
              <a href="https://facebook.com" target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-white/5 hover:bg-[#977DFF]/20 text-slate-300 hover:text-white transition-colors">
                <Facebook className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Col 2: Core Talent Acquisition Services */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
              Talent Acquisition Services
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="#service-permanent-recruitment" className="hover:text-white transition-colors">
                  Permanent Recruitment
                </a>
              </li>
              <li>
                <a href="#service-contract-staffing" className="hover:text-white transition-colors">
                  Contract Staffing & EOR
                </a>
              </li>
              <li>
                <a href="#service-executive-search" className="hover:text-white transition-colors">
                  Executive Search & C-Suite
                </a>
              </li>
              <li>
                <a href="#service-volume-hiring" className="hover:text-white transition-colors">
                  Volume Hiring & Rampups
                </a>
              </li>
              <li>
                <a href="#service-talent-pool-analysis" className="hover:text-white transition-colors">
                  Talent Pool Analysis
                </a>
              </li>
              <li>
                <a href="#service-rpo" className="hover:text-white transition-colors">
                  Recruitment Process Outsourcing (RPO)
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: HR Services & Solutions (T3Cogno links) */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
              Complete HR Solutions
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="#hr-suite" className="hover:text-white transition-colors">
                  Virtual HR Manager
                </a>
              </li>
              <li>
                <a href="#hr-suite" className="hover:text-white transition-colors">
                  Virtual CHRO Advisory
                </a>
              </li>
              <li>
                <a href="#hr-suite" className="hover:text-white transition-colors">
                  Build Captive Teams (GCC)
                </a>
              </li>
              <li>
                <a href="#hr-suite" className="hover:text-white transition-colors">
                  HR Back Office & Payroll
                </a>
              </li>
              <li>
                <a href="#hr-suite" className="hover:text-white transition-colors">
                  HR Consulting & Governance
                </a>
              </li>
              <li>
                <a href="#hr-suite" className="hover:text-white transition-colors">
                  HR Automation & RPA
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Contact & Locations */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
              Global Practice Coordinates
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li className="flex items-center space-x-2 text-slate-300">
                <Phone className="w-3.5 h-3.5 text-[#0033FF] shrink-0" />
                <span>+1 (800) 776-7823 / +91 80 4920 1800</span>
              </li>
              <li className="flex items-center space-x-2 text-slate-300">
                <Mail className="w-3.5 h-3.5 text-[#977DFF] shrink-0" />
                <span>talent@prostaffino.com</span>
              </li>
              <li className="flex items-start space-x-2 text-slate-300">
                <MapPin className="w-3.5 h-3.5 text-[#FFCCF2] shrink-0 mt-0.5" />
                <span>HQ: 550 Montgomery St, Suite 400, San Francisco, CA 94111</span>
              </li>
            </ul>

            <div className="mt-4 pt-3 border-t border-white/10">
              <button
                onClick={onOpenQuote}
                className="w-full btn-glass py-2 rounded-xl text-xs font-bold text-center block text-white"
              >
                Request Free Quote
              </button>
            </div>
          </div>

        </div>

        {/* Bottom Sub-footer */}
        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-4">
          <div>
            © {new Date().getFullYear()} Prostaffino Inc. All rights reserved.
          </div>

          <div className="flex items-center space-x-6">
            <a href="#" className="hover:text-slate-300 transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-slate-300 transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-slate-300 transition-colors">Equal Opportunity Employer</a>
            <a href="#" className="hover:text-slate-300 transition-colors">Security & SOC-2</a>
          </div>
        </div>

      </div>
    </footer>
  );
}

