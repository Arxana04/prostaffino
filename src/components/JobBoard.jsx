import React, { useState } from 'react';
import { Briefcase, MapPin, DollarSign, Clock, Filter, ArrowRight, Upload, Sparkles, CheckCircle2 } from 'lucide-react';
import { jobListings } from '../data/jobsData';

export default function JobBoard({ onApplyJob, onOpenQuote }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  const categories = ['All', 'Executive & AI', 'Engineering', 'Human Resources', 'Product & Marketing'];

  const filteredJobs = jobListings.filter(job => {
    const matchesCat = activeCategory === 'All' || job.department === activeCategory;
    const matchesSearch = searchTerm === '' || 
      job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.tags.some(t => t.toLowerCase().includes(searchTerm.toLowerCase())) ||
      job.location.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <section id="jobs" className="py-24 bg-[#00033D] relative overflow-hidden border-t border-white/5">
      {/* Background glow */}
      <div className="absolute top-1/3 left-1/4 w-[600px] h-[600px] bg-[#977DFF]/10 blur-[160px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <Briefcase className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>Candidate Portal • Career Opportunities</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Featured Active Career Openings
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg">
            We partner with visionary companies seeking premier leadership and specialized tech talent. Explore live opportunities represented by Prostaffino.
          </p>
        </div>

        {/* Filters and Search Bar */}
        <div className="max-w-4xl mx-auto mb-10 flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Category Pills */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-[#02064a]/80 border border-white/10 w-full md:w-auto">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  activeCategory === cat
                    ? 'bg-[#977DFF] text-[#00033D] font-bold shadow-md'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Quick search input */}
          <div className="w-full md:w-64">
            <input
              type="text"
              placeholder="Search by title, tech stack..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#02064a] border border-[#977DFF]/30 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#FFCCF2]"
            />
          </div>
        </div>

        {/* Job Listings Grid */}
        <div className="max-w-5xl mx-auto space-y-4">
          {filteredJobs.length > 0 ? (
            filteredJobs.map((job) => (
              <div
                key={job.id}
                className="rounded-2xl bg-[#02064a]/80 border border-[#977DFF]/20 hover:border-[#977DFF]/50 p-6 transition-all hover:bg-[#02064a] shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6 group"
              >
                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#0033FF]/30 text-blue-200 border border-[#0033FF]/50">
                      {job.service}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/5 text-slate-300">
                      {job.type}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Posted {job.posted}
                    </span>
                  </div>

                  <h3 className="text-lg sm:text-xl font-bold text-white group-hover:text-gradient-primary transition-colors">
                    {job.title}
                  </h3>

                  <p className="text-xs text-slate-300 line-clamp-2 max-w-2xl">
                    {job.description}
                  </p>

                  {/* Metadata and tags */}
                  <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-xs text-slate-300 pt-1">
                    <div className="flex items-center space-x-1 text-slate-400">
                      <MapPin className="w-3.5 h-3.5 text-[#977DFF]" />
                      <span>{job.location}</span>
                    </div>
                    <div className="flex items-center space-x-1 font-semibold text-[#FFCCF2]">
                      <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{job.compensation}</span>
                    </div>
                    <div className="flex items-center space-x-1 text-slate-400">
                      <Clock className="w-3.5 h-3.5 text-[#0033FF]" />
                      <span>{job.experience}</span>
                    </div>
                  </div>

                  {/* Skill tags */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {job.tags.map((t, i) => (
                      <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-[#00033D] text-slate-300 border border-white/5">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Right Action Button */}
                <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-white/10">
                  <button
                    onClick={() => onApplyJob(job)}
                    className="btn-gradient-primary px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center space-x-1.5 shadow-glow-sm"
                  >
                    <span>Apply for Role</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <span className="text-[10px] text-slate-400">
                    Confidential Submission
                  </span>
                </div>

              </div>
            ))
          ) : (
            <div className="py-12 text-center text-slate-400 bg-white/5 rounded-2xl border border-white/10">
              <Briefcase className="w-10 h-10 mx-auto text-slate-500 mb-2 opacity-50" />
              <p className="text-sm font-medium">No open positions matching your search filters.</p>
              <button 
                onClick={() => { setActiveCategory('All'); setSearchTerm(''); }}
                className="mt-3 text-xs text-[#977DFF] hover:underline"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* Passive Candidate Dropzone Box */}
        <div className="max-w-5xl mx-auto mt-12 rounded-3xl bg-gradient-to-r from-[#0600AB]/30 via-[#00033D] to-[#02064a] border border-[#977DFF]/30 p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="space-y-1 text-center md:text-left">
            <h3 className="text-lg sm:text-xl font-bold text-white">
              Don't see your ideal role listed above?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300">
              Join the Prostaffino Confidential Executive & Engineering Network. Over 65% of our leadership and principal mandates are filled discreetly without public posting.
            </p>
          </div>

          <div className="flex items-center space-x-3 shrink-0">
            <button
              onClick={() => onApplyJob({ title: "General Talent Pool Application", department: "Confidential Roster" })}
              className="btn-glass px-6 py-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center space-x-2 text-white"
            >
              <Upload className="w-4 h-4 text-[#977DFF]" />
              <span>Submit Resume / CV</span>
            </button>
            <button
              onClick={onOpenQuote}
              className="btn-gradient-primary px-6 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center space-x-1.5"
            >
              <span>Employers: Post a Job</span>
            </button>
          </div>
        </div>

      </div>
    </section>
  );
}

