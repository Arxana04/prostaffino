import React, { useState, useEffect } from 'react';
import { X, MapPin, Briefcase, CheckCircle2, Phone } from 'lucide-react';

export default function JobSeekerModal({ isOpen, onClose }) {
  const [selectedCity, setSelectedCity] = useState('All Cities');
  const [appliedId, setAppliedId] = useState(null);
  const [candidatePhone, setCandidatePhone] = useState('');

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sampleJobs = [
    { id: 1, title: "Delivery Partner (Bike/EV)", company: "QuickCart Logistics", city: "Delhi", salary: "₹22,000 - ₹30,000 / mo" },
    { id: 2, title: "Customer Support / Telecaller", company: "Silaris Informations", city: "Noida", salary: "₹18,000 - ₹26,000 / mo" },
    { id: 3, title: "Warehouse Supervisor", company: "Apex Supply Chain", city: "Mumbai", salary: "₹24,000 - ₹32,000 / mo" },
    { id: 4, title: "AC & Appliance Technician", company: "CoolCare Services", city: "Bangalore", salary: "₹20,000 - ₹35,000 / mo" },
    { id: 5, title: "Back Office / Data Entry", company: "Jiva Health Ops", city: "Pune", salary: "₹16,000 - ₹24,000 / mo" }
  ];

  const filtered = selectedCity === 'All Cities' 
    ? sampleJobs 
    : sampleJobs.filter(j => j.city === selectedCity);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-2xl bg-white rounded-3xl border border-[#B4EBE4] shadow-2xl overflow-hidden z-10 max-h-[85vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-[#008080] text-white px-6 py-5 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-extrabold">
              Looking for a job? / नौकरी खोजें
            </h3>
            <p className="text-xs text-[#E0F7F4] mt-0.5">
              Apply directly to verified employers in your city — 100% free for candidates
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* City Filter Bar */}
        <div className="px-6 py-3 bg-[#E0F7F4] border-b border-[#B4EBE4] flex flex-wrap items-center gap-2">
          {['All Cities', 'Delhi', 'Mumbai', 'Bangalore', 'Noida', 'Pune'].map((city) => (
            <button
              key={city}
              onClick={() => setSelectedCity(city)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                selectedCity === city
                  ? 'bg-[#008080] text-white'
                  : 'bg-white text-[#008080] border border-[#B4EBE4]'
              }`}
            >
              {city}
            </button>
          ))}
        </div>

        {/* Jobs List */}
        <div className="p-6 overflow-y-auto space-y-3.5">
          {filtered.map((job) => (
            <div
              key={job.id}
              className="p-4 rounded-2xl border border-[#B4EBE4] bg-[#F0FBF9] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="text-sm font-extrabold text-slate-900">{job.title}</div>
                <div className="text-xs text-slate-600 mt-0.5 flex items-center space-x-3">
                  <span className="inline-flex items-center space-x-1">
                    <Briefcase className="w-3.5 h-3.5 text-[#008080]" />
                    <span>{job.company}</span>
                  </span>
                  <span className="inline-flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5 text-[#008080]" />
                    <span>{job.city}</span>
                  </span>
                </div>
                <div className="text-xs font-bold text-[#008080] mt-1">{job.salary}</div>
              </div>

              {appliedId === job.id ? (
                <div className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-full bg-white border border-[#008080] text-xs font-bold text-[#008080]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Applied! HR will call you</span>
                </div>
              ) : (
                <button
                  onClick={() => setAppliedId(job.id)}
                  className="px-5 py-2.5 rounded-full bg-[#008080] hover:bg-[#006363] text-white text-xs font-bold shrink-0 flex items-center justify-center space-x-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call / Apply Free</span>
                </button>
              )}
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}
