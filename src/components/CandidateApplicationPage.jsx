import React from 'react';
import { sampleJobs } from '../data/publicJobs';
import AmbientHeroBackground from './AmbientHeroBackground';
import CandidateApplicationForm from './CandidateApplicationForm';

export default function CandidateApplicationPage() {
  const slug = new URLSearchParams(window.location.search).get('role');
  const job = sampleJobs.find(item => item.slug === slug);
  return (
    <div className="min-h-screen bg-brand-bg font-sans text-brand-ink lg:grid lg:h-dvh lg:min-h-[38rem] lg:grid-rows-[auto_minmax(0,1fr)]">
      <header className="relative z-10 border-b border-brand-border bg-white">
        <nav aria-label="Application navigation" className="flex items-center justify-between gap-4 px-6 py-5 sm:px-10 lg:px-16">
          <a href="/" aria-label="ProStaffino home"><img src="/images/prostaffino-logo.png" alt="ProStaffino" className="h-7 w-auto" /></a>
          <a href="/#featured-jobs" className="text-sm font-bold text-brand-deep hover:underline">Back to jobs</a>
        </nav>
      </header>
      <main className="relative isolate min-h-0">
        <div className="pointer-events-none fixed inset-0">
          <AmbientHeroBackground />
        </div>

        <section aria-labelledby="talent-heading" className="relative z-10 grid items-start gap-8 px-6 py-9 sm:gap-10 sm:px-10 sm:py-12 lg:h-full lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:gap-8 lg:px-16 lg:pb-12 xl:gap-12">
          <header className="space-y-5 text-left sm:space-y-6 lg:col-span-5 lg:min-w-0 xl:col-span-6">
            <h1 id="talent-heading" className="hero-heading text-balance">
              Join the Pro Staffino <span className="block text-brand-teal">Talent Network</span>
            </h1>
            <p className="hero-description">Take the next step in your professional journey with Pro Staffino. Share your details and latest resume, and our recruitment team will reach out if your profile aligns with relevant opportunities.</p>
            {job && <p className="text-sm font-bold text-brand-deep">Applying for {job.title}</p>}
          </header>

          <div role="region" aria-label="Talent Network application form" tabIndex={0}
            className="application-form-panel w-full min-w-0 max-w-3xl rounded-2xl border border-white/70 bg-white/45 p-5 shadow-hero-card backdrop-blur-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal sm:p-8 lg:col-span-7 lg:max-h-full lg:overflow-y-auto lg:overscroll-y-contain xl:col-span-6">
            <CandidateApplicationForm job={job} />
          </div>
        </section>
      </main>
    </div>
  );
}
