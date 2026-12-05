import React, { Suspense, lazy, useState } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import HeroLoader from './components/HeroLoader';
import IndustryConnectionsSection from './components/IndustryConnectionsSection';
import CategoriesSection from './components/CategoriesSection';
import FeaturedJobsSection from './components/FeaturedJobsSection';
import HowItWorksSection from './components/HowItWorksSection';
import AudienceSections from './components/AudienceSections';
import PlatformBenefits from './components/PlatformBenefits';
import FAQ from './components/FAQ';
import FinalCTA from './components/FinalCTA';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import ApplyModal from './components/ApplyModal';
import StartHiringModal from './components/StartHiringModal';

const AdminPortal = lazy(() => import('./admin/AdminPortal'));
const CandidateApplicationPage = lazy(() => import('./components/CandidateApplicationPage'));

function isAdminRoute() {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const host = window.location.hostname.toLowerCase();
  return path === '/admin' || path.startsWith('/admin/') || host.startsWith('admin.');
}

function PublicSite() {
  const [selectedIndustry, setSelectedIndustry] = useState('All');
  const [loginOpen, setLoginOpen] = useState(false);
  const [startHiringOpen, setStartHiringOpen] = useState(false);
  const [applyJob, setApplyJob] = useState(null);
  const [heroRevealed, setHeroRevealed] = useState(false);
  const [loaderDone, setLoaderDone] = useState(false);

  const scrollToJobs = (industry = null) => {
    if (industry) {
      setSelectedIndustry(industry);
    }
    const el = document.getElementById('featured-jobs');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F5FBFA] text-[#102E2C] flex flex-col font-sans selection:bg-[#008080] selection:text-[#E0F7F4]">
      {/* Top-Right Palette Dots Intro Loader */}
      {!loaderDone && (
        <HeroLoader
          onReveal={() => setHeroRevealed(true)}
          onComplete={() => setLoaderDone(true)}
        />
      )}

      {/* Minimal Horizontal Navigation Bar */}
      <Header
        onOpenLogin={() => setLoginOpen(true)}
        onOpenStartHiring={() => setStartHiringOpen(true)}
      />

      {/* Main Homepage Flow */}
      <main className="flex-1">
        {/* Hero Section */}
        <Hero
          isRevealed={heroRevealed}
          onFindJob={() => scrollToJobs('All')}
          onStartHiring={() => setStartHiringOpen(true)}
        />

        {/* Our Industry Connections */}
        <IndustryConnectionsSection onExploreMore={() => scrollToJobs('All')} />

        {/* 1. Find Jobs: Browse by Category & Featured Job Opportunities */}
        <CategoriesSection onSelectCategory={(ind) => scrollToJobs(ind)} />

        <FeaturedJobsSection
          selectedIndustry={selectedIndustry}
          onChangeIndustry={setSelectedIndustry}
          onApplyJob={(job) => setApplyJob(job)}
        />

        {/* 2. Find Talent: Employers & Job Seekers */}
        <AudienceSections
          onFindJob={() => scrollToJobs('All')}
          onStartHiring={() => setStartHiringOpen(true)}
        />

        {/* 3. How It Works — Three Simple Steps */}
        <HowItWorksSection />

        {/* 4. About Us: Platform Benefits, FAQs & Final CTA */}
        <PlatformBenefits />

        <FAQ />

        <FinalCTA
          onFindJob={() => scrollToJobs('All')}
          onStartHiring={() => setStartHiringOpen(true)}
        />
      </main>

      {/* Professional Footer */}
      <Footer
        onOpenLogin={() => setLoginOpen(true)}
        onOpenStartHiring={() => setStartHiringOpen(true)}
      />

      {/* Interactive Modals */}
      <AuthModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSwitchToHire={() => setStartHiringOpen(true)}
      />

      <ApplyModal
        isOpen={Boolean(applyJob)}
        onClose={() => setApplyJob(null)}
        job={applyJob}
      />

      <StartHiringModal
        isOpen={startHiringOpen}
        onClose={() => setStartHiringOpen(false)}
      />
    </div>
  );
}

export default function App() {
  if (isAdminRoute()) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F5FBFA] flex items-center justify-center text-sm font-semibold text-[#008080]">
            Loading ProStaffino Admin Console...
          </div>
        }
      >
        <AdminPortal />
      </Suspense>
    );
  }

  if (window.location.pathname.replace(/\/+$/, '') === '/apply') {
    return <Suspense fallback={null}><CandidateApplicationPage /></Suspense>;
  }

  return <PublicSite />;
}
