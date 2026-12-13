import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import HeroLoader from './components/HeroLoader';
import IndustryConnectionsSection from './components/IndustryConnectionsSection';
import FeaturedJobsSection from './components/FeaturedJobsSection';
import HowItWorksSection from './components/HowItWorksSection';
import AudienceSections from './components/AudienceSections';
import PlatformBenefits from './components/PlatformBenefits';
import FAQ from './components/FAQ';
import FinalCTA from './components/FinalCTA';
import Footer from './components/Footer';
import StartHiringModal from './components/StartHiringModal';
import { trackAnalyticsEvent } from './services/analyticsClient';

const AdminPortal = lazy(() => import('./admin/AdminPortal'));
const CandidateApplicationPage = lazy(() => import('./components/CandidateApplicationPage'));
const PrivacyPage = lazy(() => import('./components/PrivacyPage'));

function isAdminRoute() {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const host = window.location.hostname.toLowerCase();
  return path === '/admin' || path.startsWith('/admin/') || host.startsWith('admin.');
}

const pages = new Set(['about', 'apply', 'employers', 'contact', 'privacy']);

function PublicPageView({ page, children }) {
  const tracked = useRef(null);
  useEffect(() => {
    if (tracked.current === page) return;
    tracked.current = page;
    trackAnalyticsEvent('page_view', { page });
  }, [page]);
  return children;
}

function PublicSite({ page }) {
  const onHome = page === 'home';
  const [selectedIndustry, setSelectedIndustry] = useState('All');
  const [startHiringOpen, setStartHiringOpen] = useState(false);
  const [heroRevealed, setHeroRevealed] = useState(false);
  const [loaderDone, setLoaderDone] = useState(false);

  function openHiring() {
    trackAnalyticsEvent('cta_click');
    const inlineForm = document.getElementById('hiring-enquiry');
    if (inlineForm) {
      inlineForm.focus();
      inlineForm.scrollIntoView({ block: 'start' });
    } else {
      setStartHiringOpen(true);
    }
  }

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
      {onHome && !loaderDone && (
        <HeroLoader
          onReveal={() => setHeroRevealed(true)}
          onComplete={() => setLoaderDone(true)}
        />
      )}

      {/* Minimal Horizontal Navigation Bar */}
      <Header
        onHome={onHome}
        onOpenStartHiring={openHiring}
      />

      {/* Main Homepage Flow */}
      <main className="flex-1">
        {onHome ? <>
            {/* Hero Section */}
            <Hero
              isRevealed={heroRevealed}
              onFindJob={() => scrollToJobs('All')}
              onStartHiring={openHiring}
            />

            {/* Our Industry Connections */}
            <IndustryConnectionsSection onExploreMore={() => scrollToJobs('All')} />

            {/* 1. Find Jobs: Featured Job Opportunities */}
            <FeaturedJobsSection
              selectedIndustry={selectedIndustry}
              onChangeIndustry={setSelectedIndustry}
            />

            {/* 2. Find Talent: Employers & Job Seekers */}
            <AudienceSections
              onFindJob={() => scrollToJobs('All')}
              onStartHiring={openHiring}
            />

            {/* 3. How It Works — Three Simple Steps */}
            <HowItWorksSection />

            {/* 4. About Us: Platform Benefits, FAQs & Final CTA */}
            <PlatformBenefits />

            <FAQ />

            <FinalCTA
              onFindJob={() => scrollToJobs('All')}
              onStartHiring={openHiring}
            />
        </> : page === 'about' ? (
          <div className="pt-20">
            <h1 className="sr-only">About ProStaffino</h1>
            <PlatformBenefits />
            <HowItWorksSection />
            <FAQ />
          </div>
        ) : (
          <div className="mx-auto max-w-screen-2xl px-5 pb-16 pt-32 sm:px-8 lg:px-12">
            <div className="mx-auto grid max-w-5xl items-start gap-8 lg:grid-cols-[1fr_1.4fr]">
              <div className="space-y-4">
                <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{page === 'employers' ? 'Find talent' : 'Contact us'}</h1>
                <p className="max-w-md text-sm leading-relaxed text-[#486865]">
                  {page === 'employers'
                    ? 'Tell us about the roles you need to fill. Our team will review your enquiry.'
                    : 'Send us a hiring enquiry or email us for general questions.'}
                </p>
                {page === 'contact' && <a className="text-sm font-bold text-[#008080]" href="mailto:talent@prostaffino.com">talent@prostaffino.com</a>}
              </div>
              <div id="hiring-enquiry" tabIndex={-1} className="scroll-mt-24">
                <StartHiringModal inline />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Professional Footer */}
      <Footer onOpenStartHiring={openHiring} />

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

  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  const page = pages.has(path) ? path : 'home';
  return (
    <PublicPageView page={page}>
      <Suspense fallback={<p role="status" className="p-8 text-center text-sm text-[#486865]">Loading…</p>}>
        {page === 'apply' ? <CandidateApplicationPage />
          : page === 'privacy' ? <PrivacyPage />
          : <PublicSite page={page} />}
      </Suspense>
    </PublicPageView>
  );
}
