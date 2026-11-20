import React, { useState, useEffect } from 'react';
import { Search, X, ArrowRight, Briefcase, Sparkles, Building2, UserCheck, Layers } from 'lucide-react';
import { talentServices, hrServicesSuite } from '../data/servicesData';
import { jobListings } from '../data/jobsData';

export default function SearchModal({ isOpen, onClose, onSelectService, onSelectJob }) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else if (window.__openSearchModal) window.__openSearchModal();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const quickKeywords = [
    "Executive Search",
    "Contract Staffing",
    "RPO",
    "Volume Hiring",
    "Permanent Recruitment",
    "Talent Pool Analysis",
    "AI Engineers",
    "Payroll",
    "Global Captive Teams"
  ];

  const filteredServices = talentServices.filter(s => 
    s.title.toLowerCase().includes(query.toLowerCase()) ||
    s.overview.toLowerCase().includes(query.toLowerCase()) ||
    s.shortDesc.toLowerCase().includes(query.toLowerCase())
  );

  const filteredHR = hrServicesSuite.filter(h => 
    h.title.toLowerCase().includes(query.toLowerCase()) ||
    h.description.toLowerCase().includes(query.toLowerCase())
  );

  const filteredJobs = jobListings.filter(j => 
    j.title.toLowerCase().includes(query.toLowerCase()) ||
    j.tags.some(t => t.toLowerCase().includes(query.toLowerCase())) ||
    j.department.toLowerCase().includes(query.toLowerCase())
  );

  const hasResults = query.trim() !== '' && (filteredServices.length > 0 || filteredHR.length > 0 || filteredJobs.length > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      {/* Click outside to close */}
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-2xl bg-[#00033D] border border-[#977DFF]/40 rounded-2xl shadow-2xl overflow-hidden z-10">
        {/* Search Input Bar */}
        <div className="p-4 border-b border-white/10 flex items-center space-x-3 bg-[#02064a]">
          <Search className="w-5 h-5 text-[#977DFF]" />
          <input 
            type="text" 
            placeholder="Search talent services, open positions, HR solutions..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full bg-transparent text-white placeholder-slate-400 focus:outline-none text-base font-medium"
          />
          {query && (
            <button 
              onClick={() => setQuery('')}
              className="text-slate-400 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button 
            onClick={onClose}
            className="px-2.5 py-1 text-xs rounded-lg bg-white/10 text-slate-300 hover:text-white border border-white/15"
          >
            ESC
          </button>
        </div>

        {/* Quick keywords suggestions */}
        {!query && (
          <div className="p-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
              Popular Search Keywords
            </div>
            <div className="flex flex-wrap gap-2">
              {quickKeywords.map((kw, i) => (
                <button
                  key={i}
                  onClick={() => setQuery(kw)}
                  className="px-3 py-1.5 rounded-lg bg-[#0600AB]/40 hover:bg-[#977DFF]/30 text-xs font-medium text-slate-200 border border-[#977DFF]/20 hover:border-[#977DFF]/50 transition-all"
                >
                  {kw}
                </button>
              ))}
            </div>

            <div className="mt-6 pt-5 border-t border-white/10">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Core Service Portals
              </div>
              <div className="grid grid-cols-2 gap-2">
                {talentServices.slice(0, 4).map((s, i) => (
                  <a
                    key={i}
                    href={`#service-${s.id}`}
                    onClick={() => {
                      if (onSelectService) onSelectService(s.id);
                      onClose();
                    }}
                    className="p-3 rounded-xl bg-white/5 hover:bg-[#977DFF]/15 border border-white/5 hover:border-[#977DFF]/30 transition-all flex items-center justify-between group"
                  >
                    <div className="text-sm font-medium text-white group-hover:text-[#FFCCF2]">
                      {s.title}
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Search Results Display */}
        {query && (
          <div className="p-4 max-h-[60vh] overflow-y-auto space-y-4">
            {/* Services Results */}
            {filteredServices.length > 0 && (
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#977DFF] px-2 mb-2">
                  Talent Acquisition Services ({filteredServices.length})
                </div>
                <div className="space-y-1.5">
                  {filteredServices.map((s) => (
                    <a
                      key={s.id}
                      href={`#service-${s.id}`}
                      onClick={() => {
                        if (onSelectService) onSelectService(s.id);
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-white/5 hover:bg-[#977DFF]/20 border border-transparent hover:border-[#977DFF]/40 transition-all flex items-start justify-between group block"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white group-hover:text-[#FFCCF2] flex items-center space-x-2">
                          <span>{s.title}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0033FF]/40 text-blue-200 border border-[#0033FF]/60">
                            {s.badge}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 mt-1 line-clamp-1">
                          {s.shortDesc}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-white mt-1 shrink-0 ml-2" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* HR Solutions Results */}
            {filteredHR.length > 0 && (
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#FFCCF2] px-2 mb-2">
                  HR & Advisory Solutions ({filteredHR.length})
                </div>
                <div className="space-y-1.5">
                  {filteredHR.map((h) => (
                    <a
                      key={h.id}
                      href="#hr-suite"
                      onClick={onClose}
                      className="p-3 rounded-xl bg-white/5 hover:bg-[#977DFF]/20 border border-transparent hover:border-[#977DFF]/40 transition-all flex items-start justify-between group block"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white group-hover:text-[#FFCCF2]">
                          {h.title}
                        </div>
                        <div className="text-xs text-slate-300 mt-1 line-clamp-1">
                          {h.description}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-white mt-1 shrink-0 ml-2" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Job Openings Results */}
            {filteredJobs.length > 0 && (
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#0033FF] px-2 mb-2">
                  Open Positions ({filteredJobs.length})
                </div>
                <div className="space-y-1.5">
                  {filteredJobs.map((j) => (
                    <a
                      key={j.id}
                      href="#jobs"
                      onClick={() => {
                        if (onSelectJob) onSelectJob(j);
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-white/5 hover:bg-[#977DFF]/20 border border-transparent hover:border-[#977DFF]/40 transition-all flex items-start justify-between group block"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white group-hover:text-[#FFCCF2]">
                          {j.title}
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5">
                          {j.department} • {j.location} • <span className="text-[#FFCCF2]">{j.compensation}</span>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-[#977DFF] group-hover:text-white shrink-0 ml-2 mt-1">
                        View Role →
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {!hasResults && (
              <div className="py-12 text-center text-slate-400">
                <Search className="w-10 h-10 mx-auto text-slate-500 mb-2 opacity-50" />
                <p className="text-sm">No exact matches found for "{query}".</p>
                <p className="text-xs text-slate-500 mt-1">Try keywords like "Executive", "Contract", "RPO", "AI", or "Permanent".</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

