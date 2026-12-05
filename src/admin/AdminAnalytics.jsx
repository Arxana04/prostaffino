import React, { useEffect, useState } from 'react';
import { ShieldCheck, Eye, MousePointerClick, AlertTriangle } from 'lucide-react';
import { adminApi } from '../services/adminApi';

export default function AdminAnalytics({ session, dateRange }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    adminApi.getAnalytics(session, dateRange).then((res) => {
      if (active) setData(res);
    });
    return () => {
      active = false;
    };
  }, [session, dateRange]);

  if (!data) {
    return (
      <div className="py-12 text-center text-sm font-medium text-[#486865]">
        Loading website analytics...
      </div>
    );
  }

  const {
    summary,
    funnel,
    trafficSources,
    devices,
    geoApprox,
    popularPages,
    ctaClicks,
    positionInteractions,
    liveAnonEventsCount
  } = data;

  const abandonRate =
    summary.formsStarted > 0
      ? ((summary.formsAbandoned / summary.formsStarted) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      {/* Privacy Isolation Notice */}
      <div className="rounded-xl bg-[#E0F7F4] border border-[#B4EBE4] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center space-x-2.5 text-xs sm:text-sm font-bold text-[#004D4D]">
          <ShieldCheck className="w-4 h-4 text-[#008080] shrink-0" />
          <span>
            Zero-PII Analytics Isolation Active — Candidate names, emails, phones, and résumés are never sent to analytics.
          </span>
        </div>
        <span className="text-[11px] font-semibold text-[#008080] shrink-0">
          {liveAnonEventsCount} live session events captured
        </span>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-[#D1EAE6] p-5 shadow-subtle">
          <div className="flex items-center justify-between text-xs font-bold text-[#486865] mb-2">
            <span>Visitors &amp; Page Views</span>
            <Eye className="w-4 h-4 text-[#008080]" />
          </div>
          <div className="text-2xl font-extrabold text-[#102E2C]">
            {summary.visitors.toLocaleString()}
          </div>
          <div className="text-xs font-semibold text-[#008080] mt-1">
            {summary.pageViews.toLocaleString()} total page views
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#D1EAE6] p-5 shadow-subtle">
          <div className="flex items-center justify-between text-xs font-bold text-[#486865] mb-2">
            <span>Form Abandonment</span>
            <MousePointerClick className="w-4 h-4 text-[#008080]" />
          </div>
          <div className="text-2xl font-extrabold text-[#102E2C]">{abandonRate}%</div>
          <div className="text-xs text-[#486865] mt-1">
            {summary.formsAbandoned.toLocaleString()} abandoned of {summary.formsStarted.toLocaleString()} started
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#D1EAE6] p-5 shadow-subtle">
          <div className="flex items-center justify-between text-xs font-bold text-[#486865] mb-2">
            <span>Upload Failures</span>
            <AlertTriangle className="w-4 h-4 text-[#008080]" />
          </div>
          <div className="text-2xl font-extrabold text-[#102E2C]">
            {summary.uploadFailures.toLocaleString()}
          </div>
          <div className="text-xs text-[#486865] mt-1">
            PDF size limit or malformed file rejections
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#D1EAE6] p-5 shadow-subtle">
          <div className="flex items-center justify-between text-xs font-bold text-[#486865] mb-2">
            <span>Submission Failures</span>
            <AlertTriangle className="w-4 h-4 text-[#008080]" />
          </div>
          <div className="text-2xl font-extrabold text-[#102E2C]">
            {summary.submissionFailures.toLocaleString()}
          </div>
          <div className="text-xs text-[#486865] mt-1">
            Challenge or rate-limit retries
          </div>
        </div>
      </div>

      {/* Funnel & Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle space-y-4">
          <h2 className="text-sm font-extrabold text-[#102E2C]">
            Application Conversion Funnel
          </h2>
          <div className="space-y-3.5">
            {funnel.map((step, i) => {
              const pct = Math.max(
                4,
                Math.round((step.count / Math.max(1, funnel[0].count)) * 100)
              );
              return (
                <div key={step.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#102E2C]">
                      {i + 1}. {step.stage}
                    </span>
                    <span className="text-[#008080] font-bold">
                      {step.count.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#F5FBFA] border border-[#D1EAE6] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#008080]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle space-y-4">
          <h2 className="text-sm font-extrabold text-[#102E2C]">Traffic Sources</h2>
          <div className="space-y-3.5">
            {trafficSources.map((src) => (
              <div key={src.source} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#102E2C]">{src.source}</span>
                  <span className="text-[#008080] font-bold">{src.share}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#F5FBFA] border border-[#D1EAE6] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#004D4D]"
                    style={{ width: `${src.share}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Devices, Geographic Distribution & Popular Pages */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle space-y-3.5">
          <h2 className="text-sm font-extrabold text-[#102E2C]">Device Breakdown</h2>
          {devices.map((d) => (
            <div key={d.device} className="flex items-center justify-between text-xs py-1.5 border-b border-[#F0F7F6] last:border-none">
              <span className="font-semibold text-[#102E2C]">{d.device}</span>
              <span className="px-2 py-0.5 rounded bg-[#E0F7F4] text-[#004D4D] font-bold">
                {d.share}%
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle space-y-3.5">
          <h2 className="text-sm font-extrabold text-[#102E2C]">
            Approximate Geo Distribution
          </h2>
          {geoApprox.map((g) => (
            <div key={g.region} className="flex items-center justify-between text-xs py-1.5 border-b border-[#F0F7F6] last:border-none">
              <span className="font-semibold text-[#102E2C]">{g.region}</span>
              <span className="font-bold text-[#008080]">{g.share}%</span>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle space-y-3.5">
          <h2 className="text-sm font-extrabold text-[#102E2C]">Popular Pages</h2>
          {popularPages.map((p) => (
            <div key={p.path} className="flex items-center justify-between text-xs py-1.5 border-b border-[#F0F7F6] last:border-none">
              <div className="min-w-0 pr-2">
                <div className="font-semibold text-[#102E2C] truncate">{p.label}</div>
                <div className="text-[11px] text-[#486865] font-mono">{p.path}</div>
              </div>
              <span className="font-bold text-[#008080] shrink-0">
                {p.views.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Job Position Interactions & CTA Clicks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle">
          <h2 className="text-sm font-extrabold text-[#102E2C] mb-4">
            Job Position Interactions
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#D1EAE6] text-[11px] uppercase tracking-wider text-[#486865]">
                  <th className="py-2 pr-3">Position</th>
                  <th className="py-2 px-3">Views</th>
                  <th className="py-2 px-3">Clicks</th>
                  <th className="py-2 px-3">Form Starts</th>
                  <th className="py-2 pl-3 text-right">Submits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F7F6]">
                {positionInteractions.map((item) => (
                  <tr key={item.positionTitle}>
                    <td className="py-2.5 pr-3 font-bold text-[#102E2C]">
                      {item.positionTitle}
                    </td>
                    <td className="py-2.5 px-3 text-[#486865]">{item.views.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-[#486865]">{item.clicks.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-[#486865]">{item.starts.toLocaleString()}</td>
                    <td className="py-2.5 pl-3 text-right font-bold text-[#008080]">
                      {item.submits.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle">
          <h2 className="text-sm font-extrabold text-[#102E2C] mb-4">CTA Clicks</h2>
          <div className="space-y-3">
            {ctaClicks.map((cta) => (
              <div
                key={cta.ctaId}
                className="flex items-center justify-between p-3 rounded-lg bg-[#F5FBFA] border border-[#D1EAE6]"
              >
                <span className="text-xs font-bold text-[#102E2C]">{cta.label}</span>
                <span className="text-xs font-extrabold text-[#008080]">
                  {cta.clicks.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
