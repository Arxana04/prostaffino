import React, { useEffect, useState } from 'react';
import { MapPin, Briefcase, Clock, Search, ArrowRight } from 'lucide-react';
import { subscribeStore } from '../data/platformStore';
import { publicApi } from '../services/adminApi';
import { trackAnalyticsEvent } from '../services/analyticsClient';
import RevealSection from './RevealSection';

export default function FeaturedJobsSection({
  selectedIndustry,
  onChangeIndustry,
  onApplyJob
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      publicApi.getPublishedJobs().then((list) => {
        if (active) setJobs(list);
      });
    };
    refresh();
    const unsub = subscribeStore(refresh);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const filterOptions = [
    'All',
    'Sales',
    'Retail',
    'Logistics',
    'Customer Support',
    'Back Office',
    'Technology'
  ];

  const filteredJobs = jobs.filter((job) => {
    const matchesIndustry = selectedIndustry === 'All' || job.industry === selectedIndustry;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      q === '' ||
      job.title.toLowerCase().includes(q) ||
      job.location.toLowerCase().includes(q) ||
      job.skills.some((s) => s.toLowerCase().includes(q));
    return matchesIndustry && matchesSearch;
  });

  return (
    <section id="featured-jobs" className="py-16 sm:py-24 bg-[#F5FBFA] border-t border-[#D1EAE6]/60">
      <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12">
        <RevealSection>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#008080] block mb-2">
                Active Listings
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#102E2C] tracking-tight">
                Featured job opportunities
              </h2>
            </div>

            {/* Search Input */}
            <div className="w-full lg:w-80">
              <div className="flex items-center bg-white border border-[#D1EAE6] focus-within:border-[#008080] rounded-lg px-3.5 py-2.5 shadow-subtle">
                <Search className="w-4 h-4 text-[#008080] mr-2.5 shrink-0" />
                <input
                  type="text"
                  placeholder="Search role, city, or skill..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-sm text-[#102E2C] placeholder-[#486865]/70 focus:outline-none bg-transparent"
                />
              </div>
            </div>
          </div>

          {/* Industry Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-8">
            {filterOptions.map((ind) => {
              const active = selectedIndustry === ind;
              return (
                <button
                  key={ind}
                  type="button"
                  onClick={() => {
                    onChangeIndustry(ind);
                    trackAnalyticsEvent('job_interaction', { industry: ind, actionType: 'filter_select' });
                  }}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all border ${
                    active
                      ? 'bg-[#008080] text-white border-[#008080] shadow-subtle'
                      : 'bg-white text-[#102E2C] border-[#D1EAE6] hover:border-[#008080]/50 hover:bg-[#E0F7F4]/50'
                  }`}
                >
                  {ind}
                </button>
              );
            })}
          </div>

          {/* Stable Job Cards Grid */}
          {filteredJobs.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredJobs.map((job) => (
                <div
                  key={job.id}
                  className="rounded-xl bg-white border border-[#D1EAE6] hover:border-[#008080]/60 p-6 shadow-subtle hover:shadow-elevated transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="px-2.5 py-1 rounded-md bg-[#E0F7F4] text-[#004D4D] text-[11px] font-bold">
                        {job.industry}
                      </span>
                      <span className="text-xs font-medium text-[#486865]">
                        {job.workType}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-[#102E2C]">
                      {job.title}
                    </h3>
                    <p className="text-xs font-semibold text-[#008080] mt-0.5">
                      {job.company}
                    </p>

                    <p className="text-xs sm:text-sm text-[#486865] mt-3 leading-relaxed">
                      {job.description}
                    </p>

                    <div className="mt-4 pt-4 border-t border-[#F0F7F6] space-y-2 text-xs text-[#486865]">
                      <div className="flex items-center space-x-2">
                        <MapPin className="w-3.5 h-3.5 text-[#008080]" />
                        <span>{job.location}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Briefcase className="w-3.5 h-3.5 text-[#008080]" />
                        <span>Experience: {job.experience}</span>
                      </div>
                      <div className="flex items-center space-x-2 font-semibold text-[#102E2C]">
                        <Clock className="w-3.5 h-3.5 text-[#008080]" />
                        <span>{job.compensation}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-4">
                      {job.skills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-md bg-[#F5FBFA] border border-[#D1EAE6] text-[11px] font-medium text-[#102E2C]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#D1EAE6]/60">
                    <button
                      type="button"
                      onClick={() => onApplyJob(job)}
                      className="w-full py-2.5 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs sm:text-sm font-bold transition-colors flex items-center justify-center space-x-2"
                    >
                      <span>Apply Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-white border border-[#D1EAE6] p-12 text-center">
              <p className="text-sm font-semibold text-[#102E2C]">
                No job openings match your current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  onChangeIndustry('All');
                  setSearchQuery('');
                }}
                className="mt-3 text-xs font-bold text-[#008080] hover:underline"
              >
                Reset filters
              </button>
            </div>
          )}
        </RevealSection>
      </div>
    </section>
  );
}
