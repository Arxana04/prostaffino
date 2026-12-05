import React, { useEffect, useState } from 'react';
import {
  Users,
  FileText,
  CheckCircle2,
  Building2,
  Briefcase,
  Percent,
  TrendingUp,
  ArrowRight
} from 'lucide-react';
import { adminApi } from '../services/adminApi';

export default function AdminOverview({ session, dateRange, onNavigate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminApi
      .getOverview(session, dateRange)
      .then((res) => {
        if (active) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [session, dateRange]);

  if (error) {
    return (
      <div className="rounded-xl bg-rose-50 border border-rose-200 p-5 text-sm font-semibold text-rose-700">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-12 text-center text-sm font-medium text-[#486865]">
        Loading overview metrics...
      </div>
    );
  }

  const { kpis, trafficSeries, applicationsByPosition, recentApplications } = data;

  const cards = [
    { label: 'Website Visitors', value: kpis.websiteVisitors.toLocaleString(), icon: Users, route: '/admin/analytics' },
    { label: 'Forms Started', value: kpis.formsStarted.toLocaleString(), icon: FileText, route: '/admin/analytics' },
    { label: 'Successful Applications', value: kpis.successfulApplications.toLocaleString(), icon: CheckCircle2, route: '/admin/candidates' },
    { label: 'Corporate Enquiries', value: kpis.corporateEnquiries.toLocaleString(), icon: Building2, route: '/admin/enquiries' },
    { label: 'Active Job Positions', value: kpis.activePositions.toLocaleString(), icon: Briefcase, route: '/admin/jobs' },
    { label: 'Form Completion Rate', value: `${kpis.formCompletionRate}%`, icon: Percent, route: '/admin/analytics' },
    { label: 'Application Conversion', value: `${kpis.applicationConversionRate}%`, icon: TrendingUp, route: '/admin/reports' }
  ];

  const maxVisitors = Math.max(1, ...trafficSeries.map((d) => d.visitors));
  const maxPosCount = Math.max(1, ...applicationsByPosition.map((p) => p.count));

  // Build minimalist SVG polyline for traffic trend
  const chartW = 540;
  const chartH = 160;
  const padX = 10;
  const padY = 14;
  const points = trafficSeries
    .map((d, idx) => {
      const x =
        trafficSeries.length > 1
          ? padX + (idx / (trafficSeries.length - 1)) * (chartW - padX * 2)
          : chartW / 2;
      const y = chartH - padY - (d.visitors / maxVisitors) * (chartH - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.route)}
              className="rounded-xl bg-white border border-[#D1EAE6] hover:border-[#008080]/55 p-5 text-left shadow-subtle transition-all group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-[#486865]">{card.label}</span>
                <div className="w-8 h-8 rounded-lg bg-[#E0F7F4] text-[#008080] flex items-center justify-center group-hover:bg-[#008080] group-hover:text-white transition-colors">
                  <Icon className="w-4 h-4" strokeWidth={1.8} />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-[#102E2C] tracking-tight">
                {card.value}
              </div>
              <div className="text-[11px] font-semibold text-[#008080] mt-1 inline-flex items-center space-x-1 opacity-80 group-hover:opacity-100">
                <span>View details</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row: Traffic Trends & Applications by Position */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Traffic Trends */}
        <div className="lg:col-span-7 rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-extrabold text-[#102E2C]">
                Website Traffic Trends
              </h2>
              <p className="text-xs text-[#486865]">
                Daily anonymous visitors across selected window
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/admin/analytics')}
              className="text-xs font-bold text-[#008080] hover:underline"
            >
              Full analytics →
            </button>
          </div>

          {trafficSeries.length > 0 ? (
            <div>
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-44 overflow-visible">
                <line x1={padX} y1={chartH - padY} x2={chartW - padX} y2={chartH - padY} stroke="#E0F7F4" strokeWidth="1.5" />
                <line x1={padX} y1={chartH / 2} x2={chartW - padX} y2={chartH / 2} stroke="#F0F7F6" strokeWidth="1" strokeDasharray="4 4" />
                <polyline
                  fill="none"
                  stroke="#008080"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={points}
                />
                {trafficSeries.map((d, idx) => {
                  const x =
                    trafficSeries.length > 1
                      ? padX + (idx / (trafficSeries.length - 1)) * (chartW - padX * 2)
                      : chartW / 2;
                  const y = chartH - padY - (d.visitors / maxVisitors) * (chartH - padY * 2);
                  return <circle key={d.date} cx={x} cy={y} r="3" fill="#004D4D" />;
                })}
              </svg>
              <div className="flex items-center justify-between text-[11px] font-medium text-[#486865] pt-2">
                <span>{trafficSeries[0]?.date}</span>
                <span>Peak: {maxVisitors} visitors/day</span>
                <span>{trafficSeries[trafficSeries.length - 1]?.date}</span>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-[#486865]">
              No traffic data in selected range.
            </div>
          )}
        </div>

        {/* Applications by Job Position */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-extrabold text-[#102E2C]">
                Applications by Position
              </h2>
              <p className="text-xs text-[#486865]">
                Distribution across open &amp; closed roles
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/admin/jobs')}
              className="text-xs font-bold text-[#008080] hover:underline"
            >
              Positions →
            </button>
          </div>

          <div className="space-y-3">
            {applicationsByPosition.slice(0, 6).map((pos) => (
              <div key={pos.positionId} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#102E2C] truncate">{pos.title}</span>
                  <span className="text-[#008080] font-bold">{pos.count}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#F5FBFA] border border-[#D1EAE6]/70 overflow-hidden">
                  <div
                    className="h-full bg-[#008080] rounded-full transition-all duration-300"
                    style={{ width: `${Math.round((pos.count / maxPosCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Applications */}
      <div className="rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-extrabold text-[#102E2C]">Recent Applications</h2>
          <button
            type="button"
            onClick={() => onNavigate('/admin/pipeline')}
            className="text-xs font-bold text-[#008080] hover:underline"
          >
            Open pipeline →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#D1EAE6] text-[11px] font-bold uppercase tracking-wider text-[#486865]">
                <th className="py-2.5 pr-4">Candidate</th>
                <th className="py-2.5 px-4">Position</th>
                <th className="py-2.5 px-4">Location</th>
                <th className="py-2.5 px-4">Stage</th>
                <th className="py-2.5 pl-4 text-right">Applied</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F7F6]">
              {recentApplications.map((app) => (
                <tr key={app.id} className="hover:bg-[#F5FBFA]">
                  <td className="py-3 pr-4 font-bold text-[#102E2C]">{app.candidateName}</td>
                  <td className="py-3 px-4 text-xs font-semibold text-[#008080]">
                    {app.positionTitle}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#486865]">{app.candidateLocation}</td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-1 rounded-md bg-[#E0F7F4] text-[#004D4D] text-[11px] font-bold">
                      {app.status}
                    </span>
                  </td>
                  <td className="py-3 pl-4 text-right text-xs text-[#486865]">
                    {app.appliedAt.slice(0, 10)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
