import React, { useState } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import BetterTogetherSection from './components/BetterTogetherSection';
import TalentServices from './components/TalentServices';
import TalentInfographic from './components/TalentInfographic';
import Workflow from './components/Workflow';
import TalentCalculator from './components/TalentCalculator';
import HRServicesSuite from './components/HRServicesSuite';
import Industries from './components/Industries';
import JobBoard from './components/JobBoard';
import WhyUs from './components/WhyUs';
import Testimonials from './components/Testimonials';
import ContactSection from './components/ContactSection';
import FAQ from './components/FAQ';
import Footer from './components/Footer';
import SearchModal from './components/SearchModal';
import QuoteModal from './components/QuoteModal';
import ApplyModal from './components/ApplyModal';
import PostJobModal from './components/PostJobModal';

export default function App() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteData, setQuoteData] = useState(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [postJobOpen, setPostJobOpen] = useState(false);

  // Attach global shortcut for search
  window.__openSearchModal = () => setSearchOpen(true);

  const handleOpenQuote = (data = null) => {
    setQuoteData(data);
    setQuoteOpen(true);
  };

  const handleApplyJob = (job) => {
    setSelectedJob(job);
    setApplyOpen(true);
  };

  const handleSelectServiceQuote = (serviceName) => {
    handleOpenQuote({ service: serviceName });
  };

  const handleExploreServices = () => {
    const el = document.getElementById('services');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#00033D] text-slate-100 flex flex-col font-sans selection:bg-[#977DFF] selection:text-[#00033D]">
      {/* Fixed Sticky Header */}
      <Header 
        onOpenSearch={() => setSearchOpen(true)}
        onOpenQuote={() => handleOpenQuote()}
      />

      {/* Main Content Sections */}
      <main className="flex-1">
        {/* Full-Screen Hero Section with the fitted team photo as immersive background + lightbox */}
        <Hero 
          onOpenQuote={() => handleOpenQuote()}
          onExploreServices={handleExploreServices}
        />

        {/* Dedicated "Better Together" Widescreen Photo & Squad Assembler Section */}
        <BetterTogetherSection 
          onOpenQuoteWithSquad={(data) => handleOpenQuote(data)}
        />

        {/* 6 Core Talent Acquisition Services (Permanent, Contract, Executive Search, Volume, Talent Pool, RPO) */}
        <TalentServices 
          onSelectServiceQuote={handleSelectServiceQuote}
        />

        {/* Empirical Performance Comparison Infographic (Legacy Agencies vs. Prostaffino) */}
        <TalentInfographic 
          onOpenQuote={() => handleOpenQuote()}
        />

        {/* 5-Stage Precision Recruitment Pipeline */}
        <Workflow 
          onOpenQuote={() => handleOpenQuote()}
        />

        {/* Interactive Talent SLA & Cost Calculator */}
        <TalentCalculator 
          onOpenQuoteWithData={(data) => handleOpenQuote(data)}
        />

        {/* Extended Complete HR Services Suite */}
        <HRServicesSuite 
          onOpenQuote={() => handleOpenQuote()}
        />

        {/* Industry Verticals */}
        <Industries 
          onOpenQuote={() => handleOpenQuote()}
        />

        {/* Candidate Portal & Active Job Board */}
        <JobBoard 
          onApplyJob={handleApplyJob}
          onOpenQuote={() => setPostJobOpen(true)}
        />

        {/* Why Choose Prostaffino? Advantage & 25-Year Experience */}
        <WhyUs 
          onOpenQuote={() => handleOpenQuote()}
        />

        {/* Client Testimonials & Enterprise Logos */}
        <Testimonials />

        {/* FAQ Section */}
        <FAQ />

        {/* Contact Us & Direct Quote Section */}
        <ContactSection />
      </main>

      {/* Footer */}
      <Footer 
        onOpenQuote={() => handleOpenQuote()}
      />

      {/* Interactive Global Modals */}
      <SearchModal 
        isOpen={searchOpen} 
        onClose={() => setSearchOpen(false)}
        onSelectService={(serviceId) => {
          const el = document.getElementById(`service-${serviceId}`);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}
        onSelectJob={(job) => {
          handleApplyJob(job);
        }}
      />

      <QuoteModal 
        isOpen={quoteOpen} 
        onClose={() => setQuoteOpen(false)} 
        initialData={quoteData}
      />

      <ApplyModal 
        isOpen={applyOpen} 
        onClose={() => setApplyOpen(false)} 
        job={selectedJob}
      />

      <PostJobModal 
        isOpen={postJobOpen}
        onClose={() => setPostJobOpen(false)}
      />
    </div>
  );
}
