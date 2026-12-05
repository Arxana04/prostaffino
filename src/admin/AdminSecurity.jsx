import React, { useEffect, useState } from 'react';
import { ShieldCheck, KeyRound, Save, AlertCircle, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../services/adminApi';

export default function AdminSecurity({ session, onRequireStepUp }) {
  const [auditLogs, setAuditLogs] = useState([]);
  const [retention, setRetention] = useState(null);
  const [message, setMessage] = useState(null);

  const load = async () => {
    try {
      const res = await adminApi.getSecurityState(session);
      setAuditLogs(res.auditLogs);
      setRetention(res.retention);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  useEffect(() => {
    load();
  }, [session]);

  const handleSaveRetention = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const updated = await adminApi.updateRetentionPolicy(session, retention);
      setRetention(updated);
      await load();
      setMessage({
        type: 'success',
        text: `Retention policy v${updated.version} saved and audited.`
      });
    } catch (err) {
      if (err.code === 'RECENT_MFA_REQUIRED') {
        onRequireStepUp?.();
      } else {
        setMessage({ type: 'error', text: err.message });
      }
    }
  };

  if (message?.type === 'error' && !retention) {
    return (
      <div className="rounded-xl bg-rose-50 border border-rose-200 p-5 text-sm font-semibold text-rose-700 flex items-center space-x-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{message.text}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-bold border flex items-center space-x-2 ${
            message.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-[#E0F7F4] border-[#008080]/40 text-[#004D4D]'
          }`}
        >
          {message.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Session Assurance & Security Posture */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#102E2C]">
              Active Staff Session &amp; MFA
            </h2>
            <ShieldCheck className="w-5 h-5 text-[#008080]" />
          </div>

          <div className="rounded-lg bg-[#F5FBFA] border border-[#D1EAE6] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#486865]">Staff Identity:</span>
              <strong className="text-[#102E2C]">{session.name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#486865]">Role Scope:</span>
              <strong className="uppercase text-[#008080]">{session.role}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#486865]">MFA Assurance:</span>
              <strong className="text-[#004D4D]">AAL2 Verified</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#486865]">Recent MFA Timestamp:</span>
              <span className="font-mono text-[#102E2C]">
                {session.recentMfaAt?.replace('T', ' ').slice(0, 19)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onRequireStepUp}
            className="w-full py-2.5 rounded-lg border border-[#008080] text-[#008080] hover:bg-[#E0F7F4] text-xs font-bold flex items-center justify-center space-x-2"
          >
            <KeyRound className="w-4 h-4" />
            <span>Re-verify MFA Step-Up</span>
          </button>

          <ul className="space-y-1.5 text-[11px] text-[#486865] pt-2 border-t border-[#F0F7F6]">
            <li>• Private R2 résumé storage with malware scan gate</li>
            <li>• Short-lived signed downloads &amp; no-store cache headers</li>
            <li>• CSRF protection &amp; strict RBAC role predicates</li>
            <li>• Zero candidate PII in logs or third-party analytics</li>
          </ul>
        </div>

        {/* Retention Policy Configuration */}
        {retention && (
          <form
            onSubmit={handleSaveRetention}
            className="lg:col-span-7 rounded-xl bg-white border border-[#D1EAE6] p-6 shadow-subtle space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-[#102E2C]">
                  Privacy &amp; Retention Configuration
                </h2>
                <p className="text-xs text-[#486865]">
                  Policy Version v{retention.version} • Owner + recent MFA required to save changes
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-[#102E2C] block mb-1">
                  Candidate Retention (Days)
                </label>
                <input
                  type="number"
                  min={30}
                  max={3650}
                  value={retention.candidateRetentionDays}
                  onChange={(e) =>
                    setRetention({ ...retention, candidateRetentionDays: Number(e.target.value) })
                  }
                  className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none focus:border-[#008080]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#102E2C] block mb-1">
                  Audit Log Retention (Days)
                </label>
                <input
                  type="number"
                  min={90}
                  max={3650}
                  value={retention.auditRetentionDays}
                  onChange={(e) =>
                    setRetention({ ...retention, auditRetentionDays: Number(e.target.value) })
                  }
                  className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none focus:border-[#008080]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#102E2C] block mb-1">
                  Signed Résumé Link TTL (Seconds)
                </label>
                <input
                  type="number"
                  min={15}
                  max={300}
                  value={retention.signedUrlTtlSeconds}
                  onChange={(e) =>
                    setRetention({ ...retention, signedUrlTtlSeconds: Number(e.target.value) })
                  }
                  className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none focus:border-[#008080]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#102E2C] block mb-1">
                  Step-Up MFA Window (Minutes)
                </label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={retention.mfaMaxAgeMinutes}
                  onChange={(e) =>
                    setRetention({ ...retention, mfaMaxAgeMinutes: Number(e.target.value) })
                  }
                  className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none focus:border-[#008080]"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-center space-x-2.5 text-xs font-semibold text-[#102E2C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={retention.requireMalwareCleanForDownload}
                  onChange={(e) =>
                    setRetention({
                      ...retention,
                      requireMalwareCleanForDownload: e.target.checked
                    })
                  }
                  className="accent-[#008080] rounded"
                />
                <span>Require verified clean malware scan verdict before issuing résumé download URLs</span>
              </label>

              <label className="flex items-center space-x-2.5 text-xs font-semibold text-[#102E2C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={retention.anonymizeAnalytics}
                  onChange={(e) =>
                    setRetention({ ...retention, anonymizeAnalytics: e.target.checked })
                  }
                  className="accent-[#008080] rounded"
                />
                <span>Enforce strict PII stripping on all website analytics events</span>
              </label>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs font-bold flex items-center space-x-1.5"
              >
                <Save className="w-4 h-4" />
                <span>Save Retention Policy</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Append-Only Security Audit Logs */}
      <div className="rounded-xl bg-white border border-[#D1EAE6] shadow-subtle overflow-hidden">
        <div className="px-6 py-4 border-b border-[#D1EAE6] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#102E2C]">
              Security &amp; Compliance Audit Logs
            </h2>
            <p className="text-xs text-[#486865]">
              Immutable record of exports, résumé downloads, status changes, and deletions
            </p>
          </div>
          <span className="text-xs font-bold text-[#008080]">{auditLogs.length} events</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F5FBFA] border-b border-[#D1EAE6] text-[11px] uppercase tracking-wider text-[#486865]">
                <th className="py-3 px-5">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Outcome</th>
                <th className="py-3 px-5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F7F6]">
              {auditLogs.slice(0, 25).map((log) => (
                <tr key={log.id} className="hover:bg-[#F5FBFA]">
                  <td className="py-3 px-5 font-mono text-[#486865] whitespace-nowrap">
                    {log.occurredAt.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="py-3 px-4 font-bold text-[#102E2C]">
                    {log.actorName}{' '}
                    <span className="font-normal text-[#486865]">({log.actorRole})</span>
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-[#008080]">
                    {log.action}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                        log.outcome === 'success'
                          ? 'bg-[#E0F7F4] text-[#004D4D]'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {log.outcome}
                    </span>
                  </td>
                  <td className="py-3 px-5 text-[#486865]">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
