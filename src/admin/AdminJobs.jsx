import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Eye, EyeOff, Lock, X, AlertCircle } from 'lucide-react';
import { adminApi } from '../services/adminApi';

const INDUSTRIES = ['Sales', 'Retail', 'Logistics', 'Customer Support', 'Back Office', 'Technology'];

const EMPTY_POSITION = {
  title: '',
  company: 'ProStaffino Healthcare Network',
  industry: 'Customer Support',
  department: 'Revenue Cycle Management',
  location: '',
  workType: 'Full-time • On-site',
  experience: '1–3 years',
  compensation: '',
  skillsText: '',
  description: '',
  visibility: 'published',
  clientScope: 'Healthcare Ops'
};

export default function AdminJobs({ session, externalCreateTrigger, onClearExternalCreate }) {
  const [positions, setPositions] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formState, setFormState] = useState(EMPTY_POSITION);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const list = await adminApi.listJobs(session);
      setPositions(list);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, [session]);

  useEffect(() => {
    if (externalCreateTrigger) {
      setEditing(null);
      setFormState(EMPTY_POSITION);
      setModalOpen(true);
    }
  }, [externalCreateTrigger]);

  const close = () => {
    setModalOpen(false);
    setEditing(null);
    onClearExternalCreate?.();
  };

  const openEdit = (pos) => {
    setEditing(pos);
    setFormState({
      title: pos.title,
      company: pos.company,
      industry: pos.industry,
      department: pos.department || 'Operations',
      location: pos.location,
      workType: pos.workType,
      experience: pos.experience,
      compensation: pos.compensation,
      skillsText: (pos.skills || []).join(', '),
      description: pos.description,
      visibility: pos.visibility,
      clientScope: pos.clientScope || 'General'
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const skills = formState.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await adminApi.saveJob(session, {
        ...(editing ? { id: editing.id } : {}),
        ...formState,
        skills
      });
      await load();
      close();
    } catch (err) {
      setError(err.message);
    }
  };

  const changeVisibility = async (posId, visibility) => {
    setError('');
    try {
      await adminApi.setJobVisibility(session, posId, visibility);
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

      <div className="rounded-xl bg-white border border-[#D1EAE6] p-4 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold text-[#102E2C]">
            Job Position Management
          </h2>
          <p className="text-xs text-[#486865]">
            Published openings sync live to the public site. Closing a position preserves all candidate applications.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormState(EMPTY_POSITION);
            setModalOpen(true);
          }}
          className="px-4 py-2.5 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs sm:text-sm font-bold flex items-center space-x-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Position</span>
        </button>
      </div>

      {/* Positions Table */}
      <div className="rounded-xl bg-white border border-[#D1EAE6] shadow-subtle overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F5FBFA] border-b border-[#D1EAE6] text-[11px] font-bold uppercase tracking-wider text-[#486865]">
                <th className="py-3.5 px-5">Position &amp; Department</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Applications</th>
                <th className="py-3.5 px-4">Visibility</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F7F6]">
              {positions.map((pos) => (
                <tr key={pos.id} className="hover:bg-[#F5FBFA]">
                  <td className="py-3.5 px-5">
                    <div className="font-bold text-[#102E2C]">{pos.title}</div>
                    <div className="text-xs text-[#486865]">
                      {pos.department} • {pos.compensation}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#102E2C]">{pos.location}</td>
                  <td className="py-3.5 px-4">
                    <span className="px-2.5 py-1 rounded bg-[#E0F7F4] text-[#004D4D] text-xs font-bold">
                      {pos.applicationCount} preserved
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-1 rounded-md text-xs font-bold capitalize ${
                        pos.visibility === 'published'
                          ? 'bg-[#008080] text-white'
                          : pos.visibility === 'hidden'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {pos.visibility}
                    </span>
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center justify-end gap-2">
                      {pos.visibility !== 'published' && (
                        <button
                          type="button"
                          onClick={() => changeVisibility(pos.id, 'published')}
                          title="Publish to public site"
                          className="p-1.5 rounded-lg border border-[#D1EAE6] text-[#008080] hover:bg-[#E0F7F4]"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      )}
                      {pos.visibility === 'published' && (
                        <button
                          type="button"
                          onClick={() => changeVisibility(pos.id, 'hidden')}
                          title="Hide from public site"
                          className="p-1.5 rounded-lg border border-[#D1EAE6] text-amber-700 hover:bg-amber-50"
                        >
                          <EyeOff className="w-4 h-4" />
                        </button>
                      )}
                      {pos.visibility !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => changeVisibility(pos.id, 'closed')}
                          title="Close position (preserves applications)"
                          className="p-1.5 rounded-lg border border-[#D1EAE6] text-[#486865] hover:bg-slate-100"
                        >
                          <Lock className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(pos)}
                        title="Edit position"
                        className="p-1.5 rounded-lg border border-[#D1EAE6] text-[#102E2C] hover:bg-[#E0F7F4]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Position Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102E2C]/45 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={close} />
          <div className="relative w-full max-w-xl rounded-2xl bg-white border border-[#D1EAE6] shadow-elevated overflow-hidden z-10 max-h-[90vh] flex flex-col">
            <div className="bg-[#E0F7F4] px-6 py-4 border-b border-[#D1EAE6] flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#102E2C]">
                {editing ? 'Edit Job Position' : 'Create Job Position'}
              </h3>
              <button
                type="button"
                onClick={close}
                className="p-1.5 rounded-lg bg-white border border-[#D1EAE6] text-[#486865]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={formState.title}
                    onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                    className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none focus:border-[#008080]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">Company *</label>
                  <input
                    type="text"
                    required
                    value={formState.company}
                    onChange={(e) => setFormState({ ...formState, company: e.target.value })}
                    className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none focus:border-[#008080]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">Industry *</label>
                  <select
                    value={formState.industry}
                    onChange={(e) => setFormState({ ...formState, industry: e.target.value })}
                    className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none"
                  >
                    {INDUSTRIES.map((i) => (
                      <option key={i} value={i}>{i}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">Location *</label>
                  <input
                    type="text"
                    required
                    value={formState.location}
                    onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                    className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">Visibility</label>
                  <select
                    value={formState.visibility}
                    onChange={(e) => setFormState({ ...formState, visibility: e.target.value })}
                    className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none"
                  >
                    <option value="published">Published</option>
                    <option value="hidden">Hidden</option>
                    <option value="draft">Draft</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">Experience</label>
                  <input
                    type="text"
                    value={formState.experience}
                    onChange={(e) => setFormState({ ...formState, experience: e.target.value })}
                    className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#102E2C] block mb-1">Compensation *</label>
                  <input
                    type="text"
                    required
                    value={formState.compensation}
                    onChange={(e) => setFormState({ ...formState, compensation: e.target.value })}
                    className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#102E2C] block mb-1">
                  Skills (comma separated)
                </label>
                <input
                  type="text"
                  value={formState.skillsText}
                  onChange={(e) => setFormState({ ...formState, skillsText: e.target.value })}
                  className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#102E2C] block mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  className="w-full border border-[#D1EAE6] rounded-lg px-3 py-2 text-sm bg-[#F5FBFA] focus:outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={close}
                  className="px-4 py-2 rounded-lg border border-[#D1EAE6] text-xs font-bold text-[#486865]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs sm:text-sm font-bold"
                >
                  Save Position
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
