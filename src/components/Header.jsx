import React, { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';

export default function Header({ onOpenLogin, onOpenStartHiring }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHref, setActiveHref] = useState('');

  useEffect(() => {
    const sectionMap = [
      { id: 'categories', href: '#featured-jobs' },
      { id: 'featured-jobs', href: '#featured-jobs' },
      { id: 'employers', href: '#employers' },
      { id: 'how-it-works', href: '#how-it-works' },
      { id: 'about-us', href: '#about-us' }
    ];

    const updateActive = () => {
      setScrolled(window.scrollY > 24);

      const triggerY = window.scrollY + Math.min(200, window.innerHeight * 0.28);
      let current = '';

      for (const item of sectionMap) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (top <= triggerY) {
          current = item.href;
        }
      }

      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24
      ) {
        current = '#about-us';
      }

      setActiveHref(current);
    };

    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    window.addEventListener('resize', updateActive, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateActive);
      window.removeEventListener('resize', updateActive);
    };
  }, []);

  const navLinks = [
    { label: "Find Jobs", href: "#featured-jobs" },
    { label: "Find Talent", href: "#employers" },
    { label: "How It Works", href: "#how-it-works" },
    { label: "About Us", href: "#about-us" }
  ];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 border-b border-[#C6E0D6] backdrop-blur-md transition-all duration-300 ${
        scrolled
          ? 'bg-white/95 shadow-subtle py-3.5'
          : 'bg-white/85 py-5'
      }`}
    >
      <div className="w-full px-6 sm:px-10 lg:px-16 flex items-center justify-between">
        
        {/* Left: Official ProStaffino Logo */}
        <a href="#" className="flex items-center group" aria-label="ProStaffino Home">
          <img
            src="/images/prostaffino-logo.png"
            alt="ProStaffino"
            className="h-7 sm:h-8 w-auto object-contain transition-opacity group-hover:opacity-90"
          />
        </a>

        {/* Centre: Minimal Navigation Links */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-7" aria-label="Main Navigation">
          {navLinks.map((link, idx) => {
            const isActive = activeHref === link.href;
            return (
              <React.Fragment key={link.label}>
                {idx > 0 && (
                  <span
                    aria-hidden="true"
                    className="w-1 h-1 rounded-full bg-[#008080]/50 shrink-0"
                  />
                )}
                <a
                  href={link.href}
                  onClick={() => setActiveHref(link.href)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`text-sm transition-colors ${
                    isActive
                      ? 'font-bold text-[#102E2C]'
                      : 'font-medium text-[#102E2C]/50 hover:text-[#102E2C]'
                  }`}
                >
                  {link.label}
                </a>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Right: Log In & Start Hiring */}
        <div className="hidden md:flex items-center space-x-4">
          <button
            onClick={onOpenLogin}
            className="px-4 py-2 text-sm font-semibold rounded-lg text-[#102E2C] hover:text-[#008080] hover:bg-[#E0F7F4]/60 transition-colors"
          >
            Log In
          </button>

          <button
            onClick={onOpenStartHiring}
            className={`px-5 py-2.5 text-sm font-bold rounded-lg transition-all shadow-sm ${
              scrolled
                ? 'bg-[#008080] text-white hover:bg-[#004D4D]'
                : 'bg-white text-[#102E2C] hover:bg-[#E0F7F4] border border-white/60'
            }`}
          >
            Start Hiring
          </button>
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 rounded-lg text-[#102E2C] bg-white/80 border border-[#D1EAE6]"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-b border-[#D1EAE6] px-5 py-5 space-y-4 shadow-elevated">
          <div className="flex flex-col space-y-3">
            {navLinks.map((link) => {
              const isActive = activeHref === link.href;
              return (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => {
                    setActiveHref(link.href);
                    setMobileOpen(false);
                  }}
                  aria-current={isActive ? 'location' : undefined}
                  className={`text-sm transition-colors ${
                    isActive
                      ? 'font-bold text-[#102E2C]'
                      : 'font-medium text-[#102E2C]/55 hover:text-[#102E2C]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </div>
          <div className="pt-3 border-t border-[#D1EAE6] flex items-center gap-3">
            <button
              onClick={() => {
                setMobileOpen(false);
                onOpenLogin();
              }}
              className="flex-1 py-2.5 rounded-lg border border-[#008080]/30 text-sm font-semibold text-[#102E2C]"
            >
              Log In
            </button>
            <button
              onClick={() => {
                setMobileOpen(false);
                onOpenStartHiring();
              }}
              className="flex-1 py-2.5 rounded-lg bg-[#008080] text-white text-sm font-bold"
            >
              Start Hiring
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
