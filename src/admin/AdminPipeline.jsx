import React, { useEffect, useState } from 'react';
import { Clock, AlertCircle } from 'lucide-react';
import { PIPELINE_STATUSES } from '../data/adminMockData';
import { adminApi } from '../services/adminApi';

export default function AdminPipeline({ session }) {
  const [applications, setApplications] = useState([]);
  const [viewMode, setViewMode] = useState('board'); // 'board' | 'table'
  const [selectedApp, setSelectedApp] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const list = await adminApi.listPipelineApplications(session);
      setApplications(list);
      if (selectedApp) {
        const updated = list.find((a) => a.id === selectedApp.id);
        if (updated) setSelectedApp(updated);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, [session]);

  const handleTransition = async (appId, nextStatus) => {
    setError('');
    try {
      await adminApi.transitionApplicationStatus(session, appId, nextStatus);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-rose-700 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Top Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-xl border border-[#D1EAE6] p-4 shadow-subtle">
        <div>
          <h2 className="text-sm font-extrabold text-[#102E2C]">
            6-Stage Recruitment Pipeline
          </h2>
          <p className="text-xs text-[#486865]">
            Supports multiple applications per candidate and tracks every recruiter status change
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-[#F5FBFA] border border-[#D1EAE6] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`px-3.5 py-1.5 rounded-md ${
              viewMode === 'board' ? 'bg-[#008080] text-white' : 'text-[#486865]'
            }`}
          >
            Pipeline Board
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`px-3.5 py-1.5 rounded-md ${
              viewMode === 'table' ? 'bg-[#008080] text-white' : 'text-[#486865]'
            }`}
          >
            History Table
          </button>
        </div>
      </div>

      {/* Board View */}
      {viewMode === 'board' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {PIPELINE_STATUSES.map((stage) => {
            const stageApps = applications.filter((a) => a.status === stage);
            return (
              <div
                key={stage}
                className="rounded-xl bg-white border border-[#D1EAE6] p-4 shadow-subtle flex flex-col"
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#F0F7F6]">
                  <span className="text-sm font-extrabold text-[#102E2C]">{stage}</span>
                  <span className="px-2 py-0.5 rounded bg-[#E0F7F4] text-[#004D4D] text-xs font-bold">
                    {stageApps.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {stageApps.map((app) => (
                    <div
                      key={app.id}
                      onClick={() => setSelectedApp(app)}
                      className={`rounded-lg border p-3.5 cursor-pointer transition-all ${
                        selectedApp?.id === app.id
                          ? 'bg-[#E0F7F4]/60 border-[#008080]'
                          : 'bg-[#F5FBFA] border-[#D1EAE6] hover:border-[#008080]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#102E2C]">
                            {app.candidateName}
                          </div>
                          <div className="text-[11px] font-semibold text-[#008080]">
                            {app.positionTitle}
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold text-[#486865]">
                          {app.clientScope}
                        </span>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#D1EAE6]/60 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-[#486865]">
                          Owner: {app.assignedStaffName}
                        </span>
                        <select
                          value={app.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleTransition(app.id, e.target.value)}
                          className="border border-[#D1EAE6] rounded px-2 py-1 text-[11px] font-bold bg-white text-[#102E2C]"
                        >
                          {PIPELINE_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                  {stageApps.length === 0 && (
                    <div className="py-6 text-center text-xs text-[#486865]">
                      No applications in {stage}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Table View */}
      {viewMode === 'table' && (
        <div className="rounded-xl bg-white border border-[#D1EAE6] shadow-subtle overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F5FBFA] border-b border-[#D1EAE6] text-[11px] font-bold uppercase tracking-wider text-[#486865]">
                  <th className="py-3 px-5">Candidate</th>
                  <th className="py-3 px-4">Position</th>
                  <th className="py-3 px-4">Client Scope</th>
                  <th className="py-3 px-4">Recruiter</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F7F6]">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-[#F5FBFA]">
                    <td className="py-3 px-5 font-bold text-[#102E2C]">{app.candidateName}</td>
                    <td className="py-3 px-4 text-xs font-bold text-[#008080]">
                      {app.positionTitle}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#486865]">{app.clientScope}</td>
                    <td className="py-3 px-4 text-xs text-[#102E2C]">{app.assignedStaffName}</td>
                    <td className="py-3 px-4">
                      <select
                        value={app.status}
                        onChange={(e) => handleTransition(app.id, e.target.value)}
                        className="border border-[#D1EAE6] rounded px-2.5 py-1 text-xs font-bold bg-[#F5FBFA] text-[#102E2C]"
                      >
                        {PIPELINE_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedApp(app)}
                        className="text-xs font-bold text-[#008080] hover:underline"
                      >
                        {app.history?.length || 0} transitions
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Status-Change History & Recruiter Activity Panel */}
      {selectedApp && (
        <div className="rounded-xl bg-white border border-[#008080]/40 p-6 shadow-subtle space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-[#102E2C]">
                Status-Change History — {selectedApp.candidateName} ({selectedApp.positionTitle})
              </h3>
              <p className="text-xs text-[#486865]">
                Recruiter activity log for application {selectedApp.id}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedApp(null)}
              className="text-xs font-bold text-[#486865] hover:text-[#102E2C]"
            >
              Close
            </button>
          </div>

          <div className="space-y-2.5">
            {(selectedApp.history || []).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between rounded-lg bg-[#F5FBFA] border border-[#D1EAE6] px-4 py-2.5 text-xs"
              >
                <div className="flex items-center space-x-2.5">
                  <Clock className="w-3.5 h-3.5 text-[#008080]" />
                  <span className="font-bold text-[#102E2C]">
                    {entry.from ? `${entry.from} → ${entry.to}` : `Created as ${entry.to}`}
                  </span>
                  <span className="text-[#486865]">by {entry.actor}</span>
                </div>
                <span className="font-mono text-[11px] text-[#486865]">
                  {entry.at.replace('T', ' ').slice(0, 16)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
