import React from 'react';

export default function Footer({ onOpenStartHiring }) {
  return (
    <footer className="bg-[#F5FBFA] border-t border-[#D1EAE6] pt-14 pb-10 text-[#486865]">
      <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#D1EAE6]">
          
          {/* Brand Column */}
          <div className="space-y-4">
            <a href="/" className="inline-flex items-center" aria-label="ProStaffino Home">
              <img
                src="/images/prostaffino-logo.png"
                alt="ProStaffino"
                className="h-7 sm:h-8 w-auto object-contain"
              />
            </a>
            <p className="text-xs sm:text-sm leading-relaxed max-w-xs">
              Connecting ambitious individuals and growing businesses through transparent, verified local hiring.
            </p>
          </div>

          {/* Platform Links */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#102E2C] mb-4">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a href="/#featured-jobs" className="hover:text-[#008080] transition-colors">
                  Find Jobs
                </a>
              </li>
              <li><a href="/apply" className="hover:text-[#008080] transition-colors">Apply for Work</a></li>
              <li>
                <button type="button" onClick={onOpenStartHiring} className="hover:text-[#008080] transition-colors">
                  Start Hiring
                </button>
              </li>
              <li><a href="/employers" className="hover:text-[#008080] transition-colors">For Employers</a></li>
              <li>
                <a href="/#how-it-works" className="hover:text-[#008080] transition-colors">
                  How It Works
                </a>
              </li>
            </ul>
          </div>

          {/* Company Links */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#102E2C] mb-4">
              Company
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a href="/about" className="hover:text-[#008080] transition-colors">
                  About Us
                </a>
              </li>
              <li>
                <a href="/#faqs" className="hover:text-[#008080] transition-colors">
                  FAQs
                </a>
              </li>
              <li>
                <a href="/admin/login" className="hover:text-[#008080] transition-colors">Staff Login</a>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#102E2C] mb-4">
              Contact
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><a href="/contact" className="hover:text-[#008080] transition-colors">Contact Us</a></li>
              <li>
                <a href="mailto:talent@prostaffino.com" className="hover:text-[#008080] transition-colors">
                  talent@prostaffino.com
                </a>
              </li>
              <li className="text-xs text-[#486865]">
                Mon – Sat • 9:30 AM – 6:30 PM IST
              </li>
            </ul>
          </div>

        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#486865]">
          <div>
            © {new Date().getFullYear()} ProStaffino. All rights reserved.
          </div>
          <div className="flex items-center space-x-6">
            <a href="/privacy" className="hover:text-[#008080] transition-colors">Privacy requests</a>
            <a href="/#faqs" className="hover:text-[#008080] transition-colors">Terms of Service</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
