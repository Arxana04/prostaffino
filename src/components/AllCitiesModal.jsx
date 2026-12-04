import React, { useState, useEffect } from 'react';
import { X, Search, MapPin, ArrowRight } from 'lucide-react';
import { featuredCities, extraCities } from '../data/citiesData';

export default function AllCitiesModal({ isOpen, onClose, onSelectCity }) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const allCities = [...featuredCities, ...extraCities];
  const filtered = allCities.filter(c =>
    c.name.toLowerCase().includes(query.toLowerCase()) ||
    c.region.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-3xl bg-white rounded-3xl border border-[#B4EBE4] shadow-2xl overflow-hidden z-10 max-h-[85vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-[#E0F7F4] px-6 py-5 border-b border-[#B4EBE4] flex items-center justify-between">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">
              Hire across 500+ Cities
            </h3>
            <p className="text-xs font-semibold text-[#008080] mt-0.5">
              Select a city to post your job and reach nearby candidates
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white text-slate-500 hover:text-[#008080] border border-[#B4EBE4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Input */}
        <div className="p-4 border-b border-slate-100 bg-white">
          <div className="flex items-center border border-[#B4EBE4] focus-within:border-[#008080] rounded-full px-4 py-2.5 bg-[#F0FBF9]">
            <Search className="w-4 h-4 text-[#008080] mr-2.5" />
            <input
              type="text"
              placeholder="Search city or state (e.g., Delhi, Mumbai, Surat, Kochi)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Cities Grid */}
        <div className="p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {filtered.map((city) => (
            <button
              key={city.name}
              onClick={() => {
                onClose();
                onSelectCity(city.name);
              }}
              className="p-4 rounded-2xl border border-slate-200 hover:border-[#008080] hover:bg-[#F0FBF9] text-left transition-all group flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-bold text-slate-900 group-hover:text-[#008080] flex items-center space-x-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#008080]" />
                  <span>{city.name}</span>
                </div>
                <div className="text-xs font-semibold text-[#008080] mt-1">
                  {city.candidates}
                </div>
                <div className="text-[10px] text-slate-400">{city.region}</div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#008080] transition-colors" />
            </button>
          ))}
        </div>

      </div>
    </div>
  );
}
