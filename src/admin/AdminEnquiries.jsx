import React, { useEffect, useState } from 'react';
import { Building2, Mail, Phone, Users, Calendar, AlertCircle } from 'lucide-react';
import { adminApi } from '../services/adminApi';

const ENQUIRY_STATUSES = ['New', 'Reviewing', 'Follow-up', 'Qualified', 'Closed'];

export default function AdminEnquiries({ session }) {
  const [enquiries, setEnquiries] = useState([]);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const list = await adminApi.listCorporateEnquiries(session);
      setEnquiries(list);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, [session]);

  const handlePatch = async (id, patch) => {
    setError('');
    try {
      await adminApi.updateCorporateEnquiry(session, id, patch);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddNote = async (e, id) => {
    e.preventDefault();
    const text = noteDrafts[id] || '';
    if (!text.trim()) return;
    try {
      await adminApi.addEnquiryNote(session, id, text);
      setNoteDrafts((prev) => ({ ...prev, [id]: '' }));
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (error && enquiries.length === 0) {
    return (
      <div className="rounded-xl bg-rose-50 border border-rose-200 p-5 text-sm font-semibold text-rose-700 flex items-center space-x-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-white border border-[#D1EAE6] p-4 shadow-subtle">
        <h2 className="text-sm font-extrabold text-[#102E2C]">Corporate Enquiries</h2>
        <p className="text-xs text-[#486865]">
          Manage inbound corporate hiring volume enquiries, follow-up dates, and internal account notes
        </p>
      </div>

      <div className="space-y-4">
        {enquiries.map((enq) => (
          <div
            key={enq.id}
            className="rounded-xl bg-white border border-[#D1EAE6] p-5 sm:p-6 shadow-subtle space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center space-x-1.5 text-base font-extrabold text-[#102E2C]">
                    <Building2 className="w-4 h-4 text-[#008080]" />
                    <span>{enq.companyName}</span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-[#E0F7F4] text-[#004D4D] text-xs font-bold inline-flex items-center space-x-1">
                    <Users className="w-3 h-3" />
                    <span>Est. Volume: {enq.estimatedVolume}</span>
                  </span>
                  <span className="text-xs text-[#486865]">
                    Enquiry Date: {enq.enquiryDate.slice(0, 10)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[#486865]">
                  <span>
                    Contact: <strong className="text-[#102E2C]">{enq.contactPerson}</strong>
                  </span>
                  <span className="inline-flex items-center space-x-1">
                    <Mail className="w-3.5 h-3.5 text-[#008080]" />
                    <span>{enq.email}</span>
                  </span>
                  <span className="inline-flex items-center space-x-1">
                    <Phone className="w-3.5 h-3.5 text-[#008080]" />
                    <span>{enq.phone}</span>
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#102E2C] bg-[#F5FBFA] border border-[#D1EAE6] rounded-lg p-3 leading-relaxed">
                  {enq.hiringRequirements}
                </p>
              </div>

              {/* Status & Follow-up Controls */}
              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 lg:w-52">
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#486865] block mb-1">
                    Enquiry Status
                  </label>
                  <select
                    value={enq.status}
                    onChange={(e) => handlePatch(enq.id, { status: e.target.value })}
                    className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-xs font-bold bg-[#F5FBFA] text-[#102E2C]"
                  >
                    {ENQUIRY_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#486865] flex items-center space-x-1 mb-1">
                    <Calendar className="w-3 h-3 text-[#008080]" />
                    <span>Follow-up Date</span>
                  </label>
                  <input
                    type="date"
                    value={enq.followUpAt || ''}
                    onChange={(e) => handlePatch(enq.id, { followUpAt: e.target.value })}
                    className="w-full border border-[#D1EAE6] rounded-lg px-3 py-1.5 text-xs bg-[#F5FBFA] text-[#102E2C]"
                  />
                </div>
              </div>
            </div>

            {/* Internal Notes */}
            <div className="pt-3 border-t border-[#F0F7F6] space-y-2.5">
              <form onSubmit={(e) => handleAddNote(e, enq.id)} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add internal account note or call summary..."
                  value={noteDrafts[enq.id] || ''}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))
                  }
                  className="flex-1 border border-[#D1EAE6] focus:border-[#008080] rounded-lg px-3 py-2 text-xs bg-[#F5FBFA] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs font-bold"
                >
                  Save Note
                </button>
              </form>

              {(enq.notes || []).length > 0 && (
                <div className="space-y-1.5">
                  {enq.notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-lg bg-[#F5FBFA] border border-[#D1EAE6] px-3 py-2 text-xs flex items-center justify-between gap-3"
                    >
                      <div>
                        <strong className="text-[#008080]">{n.author}:</strong>{' '}
                        <span className="text-[#102E2C]">{n.body}</span>
                      </div>
                      <span className="text-[10px] text-[#486865] shrink-0">
                        {n.createdAt.slice(0, 10)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
