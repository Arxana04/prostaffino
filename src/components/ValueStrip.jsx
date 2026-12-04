import React from 'react';
import { Users, Clock, CheckCircle2 } from 'lucide-react';

export default function ValueStrip() {
  const items = [
    {
      title: "Hire from 262 lac candidates",
      desc: "Candidates from your locality are on Prostaffino",
      icon: Users
    },
    {
      title: "Hire staff in 48 hours",
      desc: "Connect with candidates fast through direct calling",
      icon: Clock
    },
    {
      title: "Hire without any effort",
      desc: "Hire your staff from people screened by our team",
      icon: CheckCircle2
    }
  ];

  return (
    <section className="py-6 sm:py-10 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#E0F7F4] border border-[#B4EBE4] p-7 sm:p-10 shadow-card">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 divide-y md:divide-y-0 md:divide-x divide-[#008080]/20">
            {items.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div 
                  key={idx} 
                  className={`flex items-start space-x-4 ${idx > 0 ? 'pt-6 md:pt-0 md:pl-8' : ''}`}
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#008080] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-700 mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
