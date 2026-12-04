import React, { useEffect } from 'react';
import { X, CheckCircle2, Sparkles } from 'lucide-react';

export default function PlansModal({ isOpen, onClose, onSelectPlan }) {
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const plans = [
    {
      name: "Free Job Post",
      price: "₹0",
      credits: "Free Forever",
      features: [
        "1 active job posting in your city",
        "Direct calls from nearby candidates",
        "Basic candidate filter & review dashboard"
      ],
      highlighted: false
    },
    {
      name: "Premium Job Pack",
      price: "₹999",
      credits: "5 Prostaffino Credits",
      features: [
        "3x boosted job visibility in top search",
        "Unlock 100+ verified local candidate numbers",
        "90-day credit validity • Priority support"
      ],
      highlighted: true
    },
    {
      name: "Bulk Hiring Bundle",
      price: "₹3,999",
      credits: "25 Prostaffino Credits",
      features: [
        "Multi-city & multi-category volume hiring",
        "500+ direct candidate contact unlocks",
        "180-day credit validity • GST Invoice included"
      ],
      highlighted: false
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-4xl bg-white rounded-3xl border border-[#B4EBE4] shadow-2xl overflow-hidden z-10 max-h-[90vh] overflow-y-auto">
        
        <div className="bg-[#E0F7F4] px-6 py-5 border-b border-[#B4EBE4] flex items-center justify-between">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">
              Prostaffino Credits & Hiring Plans
            </h3>
            <p className="text-xs font-semibold text-[#008080] mt-0.5">
              Start with a FREE job post or boost urgent roles with Prostaffino Credits
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white text-slate-500 hover:text-[#008080] border border-[#B4EBE4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl p-6 flex flex-col justify-between border-2 ${
                plan.highlighted
                  ? 'bg-[#E0F7F4] border-[#008080] shadow-card-hover'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-extrabold text-slate-900">{plan.name}</span>
                  {plan.highlighted && (
                    <span className="inline-flex items-center space-x-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#008080] text-white">
                      <Sparkles className="w-3 h-3" />
                      <span>Most Popular</span>
                    </span>
                  )}
                </div>

                <div className="text-3xl font-extrabold text-[#008080] mt-2">{plan.price}</div>
                <div className="text-xs font-bold text-slate-600 mb-5">{plan.credits}</div>

                <ul className="space-y-2.5 text-xs text-slate-700">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => {
                  onClose();
                  onSelectPlan();
                }}
                className={`mt-6 w-full py-3 rounded-full text-xs font-bold transition-all ${
                  plan.highlighted
                    ? 'bg-[#008080] hover:bg-[#006363] text-white'
                    : 'btn-teal-outline'
                }`}
              >
                Get Started
              </button>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}
