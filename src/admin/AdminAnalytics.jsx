import React from 'react';
import { Activity, Briefcase, Eye, FileText, MousePointerClick, TriangleAlert } from 'lucide-react';
import { InsightsFeedback, useInsights } from './adminInsights';

const metrics = [
  ['pageViews', 'Page views', Eye],
  ['formStarts', 'Form starts', FileText],
  ['abandoned', 'Form abandonment', Activity],
  ['failed', 'Upload or submission errors', TriangleAlert],
  ['jobInteractions', 'Job interactions', Briefcase],
  ['hiringClicks', 'Start Hiring clicks', MousePointerClick],
];

export default function AdminAnalytics({ dateRange }) {
  const state = useInsights(dateRange);
  if (!state.data) return <InsightsFeedback state={state} />;
  const { site, daily } = state.data;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(([key, label, Icon]) => (
          <div key={key} className="rounded-xl border border-[#D1EAE6] bg-white p-5 shadow-subtle">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#486865]">
              {label}<Icon className="h-4 w-4 text-[#008080]" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">{site[key].toLocaleString()}</p>
          </div>
        ))}
      </div>
      <section className="rounded-xl border border-[#D1EAE6] bg-white p-5 shadow-subtle">
        <h2 className="mb-2 font-extrabold">Daily website activity</h2>
        <p className="mb-4 text-xs text-[#486865]">Aggregate counts cover the most recent 90 days and include repeat visits.</p>
        {!daily.length ? <p className="text-sm text-[#486865]">No website activity in this date range.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#D1EAE6] text-xs text-[#486865]">
                <tr><th scope="col" className="p-2">Date</th>
                  {metrics.map(([key, label]) => <th key={key} scope="col" className="p-2">{label}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D1EAE6]">
                {daily.map(day => (
                  <tr key={day.date}><th scope="row" className="whitespace-nowrap p-2 font-semibold">{day.date}</th>
                    {metrics.map(([key]) => <td key={key} className="p-2">{day[key].toLocaleString()}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
