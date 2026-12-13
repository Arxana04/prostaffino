import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Users,
  GitPullRequest,
  Briefcase,
  Building2,
  FileSpreadsheet,
  ShieldCheck,
  LogOut,
  Plus,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Calendar,
  KeyRound
} from 'lucide-react';
import { staffApi } from '../services/staffApi';
import useDialogFocus from '../components/useDialogFocus';
import AdminLogin from './AdminLogin';
import AdminOverview from './AdminOverview';
import AdminAnalytics from './AdminAnalytics';
import AdminCandidates from './AdminCandidates';
import AdminPipeline from './AdminPipeline';
import AdminEnquiries from './AdminEnquiries';
import AdminRequirements from './AdminRequirements';
import AdminReports from './AdminReports';
import AdminSecurity from './AdminSecurity';
import AdminPrivacy from './AdminPrivacy';
import AdminStaff, { RecruitmentCounts } from './AdminStaff';

const ROUTES = [
  { path: '/admin', label: 'Overview', icon: LayoutDashboard },
  { path: '/admin/analytics', label: 'Website Analytics', icon: BarChart3 },
  { path: '/admin/candidates', label: 'Candidates', icon: Users },
  { path: '/admin/pipeline', label: 'Pipeline', icon: GitPullRequest },
  { path: '/admin/enquiries', label: 'Client Submissions', icon: Building2 },
  { path: '/admin/requirements', label: 'Hiring Requirements', icon: Briefcase },
  { path: '/admin/reports', label: 'Reports', icon: FileSpreadsheet },
  { path: '/admin/security', label: 'Security & Audit', icon: ShieldCheck },
  { path: '/admin/privacy-requests', label: 'Privacy Requests', icon: ShieldCheck },
  { path: '/admin/staff', label: 'Staff & Access', icon: KeyRound }
];

function canAccessRoute(path, permissions) {
  if (path === '/admin') return true;
  if (path === '/admin/staff') return permissions.includes('staff:manage');
  if (path === '/admin/candidates') return permissions.includes('candidate:read');
  if (path === '/admin/enquiries') return permissions.includes('enquiry:read');
  if (path === '/admin/requirements') return permissions.includes('requirement:read');
  if (path === '/admin/privacy-requests') return permissions.includes('privacy:review');
  if (path === '/admin/security') return permissions.includes('audit:read');
  if (path === '/admin/pipeline') return permissions.includes('candidate:read');
  if (path === '/admin/analytics' || path === '/admin/reports') return permissions.includes('report:read');
  return false;
}

function getInitialLocation() {
  if (typeof window === 'undefined') return '/admin';
  const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  if (p === '/admin/settings') return '/admin/security' + window.location.search;
  if (p === '/admin/jobs') return '/admin/requirements' + window.location.search;
  if (ROUTES.some((r) => r.path === p)) return p + window.location.search;
  return '/admin';
}

function computePresetDates(preset) {
  const end = new Date();
  const start = new Date(end);
  if (preset === '7d') start.setUTCDate(start.getUTCDate() - 6);
  else if (preset === '30d') start.setUTCDate(start.getUTCDate() - 29);
  else if (preset === '90d') start.setUTCDate(start.getUTCDate() - 89);
  else return { fromDate: '', toDate: '' };

  return {
    fromDate: start.toISOString().slice(0, 10),
    toDate: end.toISOString().slice(0, 10)
  };
}

export default function AdminPortal() {
  const [session, setSession] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [sessionCheckError, setSessionCheckError] = useState('');
  const [sessionCheckAttempt, setSessionCheckAttempt] = useState(0);
  const [activeLocation, setActiveLocation] = useState(() => getInitialLocation());
  const [activeRoute, query] = activeLocation.split('?');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [datePreset, setDatePreset] = useState('30d');
  const [customRange, setCustomRange] = useState(() => computePresetDates('30d'));
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [stepUpCode, setStepUpCode] = useState('');
  const [stepUpError, setStepUpError] = useState('');
  const [stepUpBusy, setStepUpBusy] = useState(false);
  function closeStepUp() {
    setStepUpOpen(false);
    setStepUpCode('');
    setStepUpError('');
  }
  const stepUpDialog = useDialogFocus(Boolean(session) && stepUpOpen, closeStepUp, stepUpBusy);

  useEffect(() => {
    document.title = 'Admin Console — ProStaffino';
    const onPop = () => setActiveLocation(getInitialLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    let live = true;
    if (new URLSearchParams(window.location.hash.slice(1)).has('proof')) {
      setCheckingSession(false);
      return () => { live = false; };
    }
    async function refresh() {
      try {
        const current = await staffApi.session();
        if (!live) return;
        setSessionCheckError('');
        setSession(previous => previous?.staffId === current.staffId
          && previous.role === current.role && previous.expiresAt === current.expiresAt
          && previous.recentMfaUntil === current.recentMfaUntil && previous.permissions.join() === current.permissions.join() ? previous : current);
      } catch (failure) {
        if (!live) return;
        if (failure.status === 401 || failure.status === 403) {
          setSession(null);
          setSessionCheckError('');
          closeStepUp();
        } else {
          setSessionCheckError('The local staff service is temporarily unavailable.');
        }
      } finally {
        if (live) setCheckingSession(false);
      }
    }
    if (!session?.staffId) void refresh();
    const interval = session?.staffId ? window.setInterval(refresh, 20_000) : undefined;
    return () => {
      live = false;
      window.clearInterval(interval);
    };
  }, [session?.staffId, sessionCheckAttempt]);

  const navigate = (path) => {
    setActiveLocation(path);
    setMobileNavOpen(false);
    if (window.location.pathname + window.location.search !== path) {
      window.history.pushState({}, '', path);
    }
  };

  const handlePresetChange = (preset) => {
    setDatePreset(preset);
    if (preset !== 'custom') {
      setCustomRange(computePresetDates(preset));
    }
  };

  const handleLogout = async () => {
    setSessionError('');
    try {
      await staffApi.logout();
      setSession(null);
      setSessionCheckError('');
      closeStepUp();
      navigate('/admin/login');
    } catch (error) {
      setSessionError(error.message);
    }
  };

  const handleStepUpSubmit = async (e) => {
    e.preventDefault();
    if (stepUpBusy) return;
    setStepUpError('');
    setStepUpBusy(true);
    try {
      const updated = await staffApi.stepUp(stepUpCode);
      setSession(updated);
      closeStepUp();
    } catch (err) {
      setStepUpError(err.message);
    } finally {
      setStepUpBusy(false);
    }
  };

  if (checkingSession) return <p className="p-8 text-center text-sm text-[#486865]">Checking staff session…</p>;

  if (!session && sessionCheckError) {
    return (
      <main className="space-y-3 p-8 text-center text-sm text-[#486865]">
        <p role="alert">{sessionCheckError}</p>
        <button type="button" className="rounded-lg bg-[#008080] px-4 py-2 font-bold text-white"
          onClick={() => { setCheckingSession(true); setSessionCheckAttempt(value => value + 1); }}>Retry</button>
      </main>
    );
  }

  if (!session) {
    return (
      <AdminLogin
        onLoginSuccess={(authorized) => {
          setSession(authorized);
          navigate(canAccessRoute(activeRoute, authorized.permissions) ? activeLocation : '/admin');
        }}
      />
    );
  }

  const reportAccess = session.permissions.includes('report:read');
  const visibleRoutes = ROUTES.filter(({ path }) => canAccessRoute(path, session.permissions));
  const currentMeta = visibleRoutes.find((route) => route.path === activeRoute) || visibleRoutes[0];
  const currentRoute = currentMeta.path;
  const showDateControls = reportAccess && ['/admin', '/admin/analytics', '/admin/reports'].includes(currentRoute);
  const canCreateRequirement = session.permissions.includes('requirement:manage');
  const params = new URLSearchParams(query);

  return (
    <div className="min-h-screen bg-[#F5FBFA] text-[#102E2C] flex font-sans">
      {/* Collapsible Desktop Sidebar */}
      <aside
        className={`hidden lg:flex print:hidden bg-white border-r border-[#D1EAE6] flex-col justify-between shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="min-h-0 overflow-y-auto">
          <div className="px-4 py-5 border-b border-[#D1EAE6] flex items-center justify-between min-h-[76px]">
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <img
                  src="/images/prostaffino-logo.png"
                  alt="ProStaffino"
                  className="h-6 w-auto object-contain"
                />
                <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-[#E0F7F4] text-[#004D4D] text-[10px] font-extrabold uppercase tracking-wider">
                  Admin Console
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-2 rounded-lg border border-[#D1EAE6] text-[#486865] hover:text-[#008080] hover:bg-[#E0F7F4]/60 mx-auto"
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {visibleRoutes.map((item) => {
              const Icon = item.icon;
              const isActive = currentRoute === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full px-3 py-2.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center transition-colors ${
                    sidebarCollapsed ? 'justify-center' : 'space-x-3'
                  } ${
                    isActive
                      ? 'bg-[#008080] text-white shadow-subtle'
                      : 'text-[#486865] hover:bg-[#E0F7F4]/70 hover:text-[#102E2C]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.8} />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-[#D1EAE6] space-y-2.5">
          {!sidebarCollapsed && (
            <div className="px-3 py-2 rounded-lg bg-[#F5FBFA] border border-[#D1EAE6]">
              <div className="text-xs font-extrabold text-[#102E2C] truncate">
                {session.name}
              </div>
              <div className="text-[10px] font-bold uppercase text-[#008080]">
                Role: {session.role} • {session.demo ? 'Demo Preview' : 'MFA Active'}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="w-full px-3 py-2 rounded-lg border border-[#D1EAE6] hover:border-rose-200 hover:bg-rose-50 text-xs font-bold text-[#486865] hover:text-rose-700 flex items-center justify-center space-x-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar with Global Date-Range Filtering */}
        <header className="sticky top-0 z-30 print:hidden bg-white/95 backdrop-blur-md border-b border-[#D1EAE6] px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="lg:hidden p-2 rounded-lg border border-[#D1EAE6] text-[#102E2C]"
              aria-label="Toggle admin navigation"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-[#102E2C]">
                  {currentMeta.label}
                </h1>
                {session.demo && (
                  <span className="px-2 py-0.5 rounded-md bg-[#E0F7F4] border border-[#9AD9D2] text-[#004D4D] text-[10px] font-extrabold uppercase tracking-wider">
                    Demo Preview • Synthetic Data
                  </span>
                )}
              </div>
              <p className="text-[11px] font-mono text-[#486865]">{currentMeta.path}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Global Date-Range Selector */}
            {showDateControls && <div className="flex items-center space-x-1.5 bg-[#F5FBFA] border border-[#D1EAE6] rounded-lg px-2.5 py-1.5 text-xs">
              <Calendar className="w-3.5 h-3.5 text-[#008080]" />
              <select
                value={datePreset}
                onChange={(e) => handlePresetChange(e.target.value)}
                aria-label="Global date range filter"
                className="bg-transparent font-bold text-[#102E2C] focus:outline-none"
              >
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
                <option value="all">All time</option>
                <option value="custom">Custom range</option>
              </select>
            </div>}

            {showDateControls && datePreset === 'custom' && (
              <div className="flex items-center gap-1.5 text-xs">
                <input
                  type="date"
                  aria-label="Report start date"
                  value={customRange.fromDate}
                  onChange={(e) => setCustomRange({ ...customRange, fromDate: e.target.value })}
                  className="border border-[#D1EAE6] rounded-lg px-2 py-1 bg-white text-[#102E2C]"
                />
                <input
                  type="date"
                  aria-label="Report end date"
                  value={customRange.toDate}
                  onChange={(e) => setCustomRange({ ...customRange, toDate: e.target.value })}
                  className="border border-[#D1EAE6] rounded-lg px-2 py-1 bg-white text-[#102E2C]"
                />
              </div>
            )}

            {canCreateRequirement && ['/admin', '/admin/requirements'].includes(currentRoute) && !params.has('new') && (
              <button
                type="button"
                onClick={() => navigate('/admin/requirements?new=1')}
                className="px-3.5 py-2 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs font-bold flex items-center space-x-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Requirement</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden print:hidden bg-white border-b border-[#D1EAE6] p-4 space-y-1">
            {visibleRoutes.map((item) => {
              const Icon = item.icon;
              const isActive = currentRoute === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`w-full px-3 py-2 rounded-lg text-sm font-semibold flex items-center space-x-2.5 ${
                    isActive ? 'bg-[#008080] text-white' : 'text-[#486865]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full px-3 py-2 rounded-lg border border-[#D1EAE6] text-xs font-bold text-rose-700 mt-2"
            >
              Sign Out ({session.role})
            </button>
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {(sessionError || sessionCheckError) && (
            <p role="alert" className="mb-4 text-sm text-rose-800">{sessionError || sessionCheckError}</p>
          )}
          {currentRoute === '/admin' && (
            <section className="mb-6 space-y-3" aria-labelledby="recruitment-counts">
              <h2 id="recruitment-counts" className="font-bold">Live recruitment totals</h2>
              <RecruitmentCounts key={`${session.staffId}:${session.role}`} assignedOnly={session.role === 'recruiter'} />
            </section>
          )}
          {currentRoute === '/admin' && reportAccess && (
            <AdminOverview dateRange={customRange} onNavigate={navigate} />
          )}
          {currentRoute === '/admin/staff' && <AdminStaff session={session} onRequireStepUp={() => setStepUpOpen(true)} />}
          {currentRoute === '/admin/analytics' && (
            <AdminAnalytics dateRange={customRange} />
          )}
          {currentRoute === '/admin/candidates' && (
            <AdminCandidates key={`${session.staffId}:${session.role}:${params.get('candidate') ?? ''}`} session={session}
              initialCandidateId={params.get('candidate')} onNavigate={navigate} />
          )}
          {currentRoute === '/admin/pipeline' && <AdminPipeline session={session} onNavigate={navigate} />}
          {currentRoute === '/admin/enquiries' && <AdminEnquiries key={session.staffId} enquiryId={params.get('enquiry')} session={session}
            onNavigate={navigate} onRequireStepUp={() => setStepUpOpen(true)} />}
          {currentRoute === '/admin/requirements' && <AdminRequirements key={session.staffId} session={session} requirementId={params.get('requirement')} createNew={params.get('new') === '1'} onNavigate={navigate} />}
          {currentRoute === '/admin/reports' && (
            <AdminReports
              session={session}
              dateRange={customRange}
              onRequireStepUp={() => setStepUpOpen(true)}
            />
          )}
          {currentRoute === '/admin/security' && (
            <AdminSecurity
              session={session}
              onRequireStepUp={() => setStepUpOpen(true)}
            />
          )}
          {currentRoute === '/admin/privacy-requests' && (
            <AdminPrivacy key={session.staffId} session={session} privacyId={params.get('case')}
              onNavigate={navigate} onRequireStepUp={() => setStepUpOpen(true)} />
          )}
        </main>
      </div>

      {/* Step-Up MFA Verification Modal */}
      {stepUpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102E2C]/45 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={stepUpBusy ? undefined : closeStepUp} />
          <div ref={stepUpDialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="step-up-heading"
            className="relative w-full max-w-sm rounded-2xl bg-white border border-[#D1EAE6] shadow-elevated overflow-hidden z-10">
            <div className="bg-[#E0F7F4] px-5 py-4 border-b border-[#D1EAE6] flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <KeyRound className="w-4 h-4 text-[#008080]" />
                <h3 id="step-up-heading" className="text-sm font-extrabold text-[#102E2C]">
                  Step-Up MFA Verification
                </h3>
              </div>
              <button
                type="button"
                onClick={closeStepUp}
                disabled={stepUpBusy}
                aria-label="Close verification"
                className="p-1 rounded bg-white border border-[#D1EAE6] text-[#486865]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStepUpSubmit} className="p-5 space-y-4">
              <p className="text-xs text-[#486865]">
                Enter the six-digit code from your authenticator to authorize sensitive operations.
              </p>
              {stepUpError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {stepUpError}
                </div>
              )}
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                aria-label="Six-digit authenticator code"
                disabled={stepUpBusy}
                value={stepUpCode}
                onChange={(e) => setStepUpCode(e.target.value.replace(/\D/g, ''))}
                className="w-full text-center tracking-[0.4em] text-lg font-extrabold border border-[#D1EAE6] rounded-lg py-2.5 bg-[#F5FBFA] focus:outline-none focus:border-[#008080]"
              />
              <button
                type="submit"
                disabled={stepUpBusy || stepUpCode.length !== 6}
                className="w-full py-2.5 rounded-lg bg-[#008080] hover:bg-[#004D4D] text-white text-xs font-bold disabled:opacity-60"
              >
                {stepUpBusy ? 'Verifying…' : 'Confirm MFA Code'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
