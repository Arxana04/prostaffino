import React from 'react';
import CandidateApplicationForm from './CandidateApplicationForm';

export default function CandidateApplicationPage() {
  return (
    <main className="min-h-screen bg-[#F5FBFA] px-5 py-10 font-sans text-[#102E2C]">
      <div className="mx-auto max-w-lg space-y-5">
        <a href="/" aria-label="ProStaffino home" className="inline-block">
          <img src="/images/prostaffino-logo.png" alt="ProStaffino" className="h-7 w-auto" />
        </a>
        <section className="overflow-hidden rounded-2xl border border-[#D1EAE6] bg-white shadow-elevated">
          <header className="border-b border-[#D1EAE6] bg-[#E0F7F4] px-6 py-5">
            <h1 className="text-xl font-extrabold">Apply for work</h1>
          </header>
          <div className="p-6"><CandidateApplicationForm /></div>
        </section>
      </div>
    </main>
  );
}
