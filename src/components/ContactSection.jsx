import React, { useState } from 'react';
import { 
  Mail, Phone, MapPin, Send, CheckCircle2, ShieldCheck, 
  Sparkles, Clock, Globe, ArrowRight 
} from 'lucide-react';

export default function ContactSection() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    service: 'Permanent Recruitment',
    hiringTimeline: 'Immediate (Within 30 Days)',
    message: ''
  });

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 800);
  };

  return (
    <section id="contact" className="py-24 bg-[#00033D] relative overflow-hidden border-t border-white/5">
      {/* Background glow */}
      <div className="absolute top-1/3 left-0 w-[500px] h-[500px] bg-[#0600AB]/20 blur-[150px] rounded-full pointer-events-none" />
      <div className="absolute bottom-10 right-0 w-[600px] h-[600px] bg-[#977DFF]/15 blur-[160px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#0600AB]/40 border border-[#977DFF]/30 text-xs font-semibold uppercase tracking-wider text-[#FFCCF2] mb-3">
            <Mail className="w-3.5 h-3.5 text-[#977DFF]" />
            <span>Connect With Our Practice</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Partnering with You for Your Talent Success Story
          </h2>
          <p className="mt-4 text-slate-300 text-base sm:text-lg">
            Ready to hire exceptional talent or scale a dedicated engineering division? Request your complimentary talent consultation and custom quote.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          
          {/* Left 5 Cols: Contact Information & Global Hubs */}
          <div className="lg:col-span-5 space-y-6">
            
            <div className="p-8 rounded-3xl bg-gradient-to-br from-[#02064a] to-[#00033D] border border-[#977DFF]/30 shadow-xl space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white mb-2">
                  Get in Touch Directly
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Our Managing Partners and Practice Leaders respond to all enterprise mandate inquiries within 4 business hours.
                </p>
              </div>

              <div className="space-y-4 text-sm">
                <a 
                  href="tel:+18007767823" 
                  className="flex items-start space-x-3 text-slate-200 hover:text-[#FFCCF2] transition-colors p-3 rounded-2xl bg-white/5 border border-white/5 hover:border-[#977DFF]/30"
                >
                  <div className="p-2 rounded-xl bg-[#0033FF]/30 text-[#977DFF] mt-0.5">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block font-medium">Global Direct Hotline</span>
                    <span className="font-bold text-white">+1 (800) 776-7823 / +91 80 4920 1800</span>
                  </div>
                </a>

                <a 
                  href="mailto:talent@prostaffino.com" 
                  className="flex items-start space-x-3 text-slate-200 hover:text-[#FFCCF2] transition-colors p-3 rounded-2xl bg-white/5 border border-white/5 hover:border-[#977DFF]/30"
                >
                  <div className="p-2 rounded-xl bg-[#977DFF]/20 text-[#FFCCF2] mt-0.5">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block font-medium">Enterprise & Search Inquiries</span>
                    <span className="font-bold text-white">talent@prostaffino.com</span>
                  </div>
                </a>
              </div>

              {/* Global Footprint */}
              <div className="pt-4 border-t border-white/10 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#FFCCF2] flex items-center space-x-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#977DFF]" />
                  <span>Global Office Locations</span>
                </div>
                
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                  <div className="p-2.5 rounded-xl bg-[#00033D] border border-white/5">
                    <strong className="text-white block font-semibold">San Francisco</strong>
                    <span className="text-[11px] text-slate-400">Silicon Valley HQ</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#00033D] border border-white/5">
                    <strong className="text-white block font-semibold">London</strong>
                    <span className="text-[11px] text-slate-400">Canary Wharf Hub</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#00033D] border border-white/5">
                    <strong className="text-white block font-semibold">Bangalore</strong>
                    <span className="text-[11px] text-slate-400">GCC & Tech Ops</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#00033D] border border-white/5">
                    <strong className="text-white block font-semibold">Singapore</strong>
                    <span className="text-[11px] text-slate-400">APAC Regional Center</span>
                  </div>
                </div>
              </div>

              {/* Trust Box */}
              <div className="p-3.5 rounded-2xl bg-[#0600AB]/30 border border-[#977DFF]/20 flex items-center space-x-3 text-xs text-slate-300">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>NDA & Confidentiality guaranteed for all searches.</span>
              </div>

            </div>

          </div>

          {/* Right 7 Cols: The Quote & Consultation Form */}
          <div className="lg:col-span-7">
            <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-b from-[#02064a]/90 to-[#00033D] border border-[#977DFF]/30 shadow-2xl backdrop-blur-xl">
              
              {submitted ? (
                <div className="py-12 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-2xl font-bold text-white">
                    Talent Inquiry Received!
                  </h3>
                  <p className="text-sm text-slate-300 max-w-md mx-auto">
                    Thank you, <strong className="text-white">{formData.name}</strong>. A dedicated Prostaffino Practice Director has been assigned and will contact you at <strong className="text-white">{formData.email}</strong> within 4 business hours with your custom SLA proposal.
                  </p>
                  <button
                    onClick={() => { setSubmitted(false); }}
                    className="btn-glass px-6 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white"
                  >
                    Submit Another Inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <h3 className="text-xl font-bold text-white">
                      Request Your Free Custom Talent Quote
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Tell us about your hiring roadmap or upcoming talent requirements.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Sarah Jenkins"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full bg-[#00033D] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Work Email *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="sarah@company.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="w-full bg-[#00033D] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="+1 (555) 000-0000"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className="w-full bg-[#00033D] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Company Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Company or Organization"
                        value={formData.company}
                        onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                        className="w-full bg-[#00033D] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Service of Interest
                      </label>
                      <select
                        value={formData.service}
                        onChange={(e) => setFormData({ ...formData, service: e.target.value })}
                        className="w-full bg-[#00033D] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                      >
                        <option>Permanent Recruitment</option>
                        <option>Contract Staffing</option>
                        <option>Executive Search</option>
                        <option>Volume Hiring & Rampups</option>
                        <option>Talent Pool Analysis</option>
                        <option>Recruitment Process Outsourcing (RPO)</option>
                        <option>Virtual HR / CHRO Advisory</option>
                        <option>Build Captive Teams (GCC)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Target Hiring Timeline
                      </label>
                      <select
                        value={formData.hiringTimeline}
                        onChange={(e) => setFormData({ ...formData, hiringTimeline: e.target.value })}
                        className="w-full bg-[#00033D] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#977DFF]"
                      >
                        <option>Immediate (Within 30 Days)</option>
                        <option>1 to 3 Months</option>
                        <option>Next Quarter Expansion</option>
                        <option>Confidential / Exploratory</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Role Details & Specific Requirements
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Briefly describe the roles, required seniority, tech stack, or headcount needed..."
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      className="w-full bg-[#00033D] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#977DFF] resize-none"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full btn-gradient-primary py-3.5 rounded-xl text-sm font-bold flex items-center justify-center space-x-2 shadow-glow-sm"
                    >
                      {loading ? (
                        <span>Processing Request...</span>
                      ) : (
                        <>
                          <span>Submit & Get Free Talent Quote</span>
                          <Send className="w-4 h-4" />
                        </>
                      )}
                    </button>
                    <div className="text-center text-[10px] text-slate-400 mt-2">
                      Your information is protected under strict bilateral confidentiality. No spam ever.
                    </div>
                  </div>
                </form>
              )}

            </div>
          </div>

        </div>

      </div>
    </section>
  );
}

