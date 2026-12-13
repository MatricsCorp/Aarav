import { useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  Globe,
  GraduationCap,
  Languages,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AcademicsAttendanceView } from './components/AcademicsAttendanceView';
import { AiAssistantSettingsView } from './components/AiAssistantSettingsView';
import { CampusHrWelfareView } from './components/CampusHrWelfareView';
import { CommunicationAutomationView } from './components/CommunicationAutomationView';
import { DashboardView, type NavSection } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExamsDocumentsView } from './components/ExamsDocumentsView';
import { FeesAccountingView } from './components/FeesAccountingView';
import { LandingPageView } from './components/LandingPageView';
import { ParentPortalView } from './components/ParentPortalView';
import { PrintableDocumentModal, type PrintablePayload } from './components/PrintableDocumentModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SchoolCrestLogo } from './components/SchoolCrestLogo';
import { StudentsAdmissionsView } from './components/StudentsAdmissionsView';
import { ROLE_LABELS, t } from './data/i18n';
import { useSchoolStore } from './state/useSchoolStore';
import type { UserRole } from './types/school';

export default function App() {
  const store = useSchoolStore();
  const {
    state,
    language,
    setLanguage,
    activeRole,
    setActiveRole,
    firebaseUser,
    effectivelyOnline,
    simulatedOffline,
    setSimulatedOffline,
    offlineQueue,
    syncOfflineQueueNow,
    toast,
    setToast,
    handleGoogleSignIn,
    handleSignOut,
  } = store;

  const [showLanding, setShowLanding] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('portal_doc') || params.get('autostart') === '1') return false;
    return true;
  });
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [printableDoc, setPrintableDoc] = useState<PrintablePayload | null>(null);

  // Open secure Parent Portal deep links (?portal_doc=fee_receipt|report_card|notice&ref=...&g=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const docType = params.get('portal_doc');
    const refId = params.get('ref');
    const guardianId = params.get('g');
    if (!docType) return;

    if (guardianId && state.students.some((s) => s.guardianId === guardianId)) {
      store.setActiveGuardianId(guardianId);
    }
    setActiveSection('parent_portal');

    if (docType === 'fee_receipt' && refId) {
      const tx = state.feeTransactions.find((t) => t.receiptNumber === refId);
      const student = tx ? state.students.find((s) => s.studentId === tx.studentId) : undefined;
      if (tx && student && (!guardianId || student.guardianId === guardianId)) {
        setPrintableDoc({ type: 'fee_receipt', tx, student });
      }
    } else if (docType === 'report_card' && refId) {
      const result = state.examResults.find((r) => r.id === refId && r.status === 'published');
      const student = result ? state.students.find((s) => s.studentId === result.studentId) : undefined;
      if (result && student && (!guardianId || student.guardianId === guardianId)) {
        setPrintableDoc({ type: 'report_card', result, student });
      }
    } else if (docType === 'notice' && refId) {
      const notice = state.notices.find((n) => n.id === refId);
      if (notice) {
        setPrintableDoc({ type: 'notice', notice });
      }
    }
    // Run once on initial deep-link mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navItems: { id: NavSection; label: string; icon: typeof LayoutDashboard; hidden?: boolean }[] = [
    { id: 'dashboard', label: t(language, 'dashboard'), icon: LayoutDashboard, hidden: activeRole === 'guardian' || activeRole === 'student' },
    { id: 'students', label: t(language, 'students'), icon: GraduationCap, hidden: activeRole === 'guardian' || activeRole === 'student' },
    { id: 'attendance', label: t(language, 'attendance'), icon: CalendarCheck, hidden: activeRole === 'guardian' || activeRole === 'student' },
    { id: 'fees', label: t(language, 'fees'), icon: CreditCard, hidden: activeRole === 'guardian' || activeRole === 'student' },
    { id: 'exams', label: t(language, 'exams'), icon: ClipboardCheck, hidden: activeRole === 'guardian' || activeRole === 'student' },
    { id: 'communications', label: t(language, 'communications'), icon: Bell, hidden: activeRole === 'guardian' || activeRole === 'student' },
    { id: 'parent_portal', label: t(language, 'parentPortal'), icon: Users },
    { id: 'campus_hr', label: t(language, 'campusHr'), icon: Building2, hidden: activeRole === 'guardian' || activeRole === 'student' },
    { id: 'ai_settings', label: t(language, 'aiSettings'), icon: Bot, hidden: activeRole === 'guardian' || activeRole === 'student' },
  ];

  const effectiveSection: NavSection =
    activeRole === 'guardian' || activeRole === 'student' ? 'parent_portal' : activeSection;

  const currentNavLabel = navItems.find((n) => n.id === effectiveSection)?.label ?? t(language, 'dashboard');

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim() && activeRole !== 'guardian' && activeRole !== 'student') {
      setActiveSection('students');
    }
  };

  const handleEnterWorkspace = (section?: NavSection) => {
    if (section) {
      if (section !== 'parent_portal' && (activeRole === 'guardian' || activeRole === 'student')) {
        setActiveRole('super_admin');
      }
      setActiveSection(section);
    }
    setShowLanding(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  if (showLanding) {
    return (
      <ErrorBoundary>
        <LandingPageView
          store={store}
          onEnterWorkspace={handleEnterWorkspace}
          onPrint={setPrintableDoc}
        />
        <PrintableDocumentModal doc={printableDoc} config={state.config} onClose={() => setPrintableDoc(null)} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F4F8FF] text-[#0E2356] flex">
        {/* Desktop Sidebar Navigation */}
        <aside className="no-print hidden lg:flex lg:flex-col sticky top-0 h-screen w-64 bg-[#0E2356] text-blue-50 shrink-0 border-r border-[#1A3882]">
          <div className="px-4 py-5 border-b border-[#1A3882] space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="bg-white rounded-xl p-1 shrink-0 shadow-sm">
                <SchoolCrestLogo className="w-8 h-7" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold tracking-tight text-white leading-snug truncate">
                  {language === 'hi' ? state.config.schoolNameHi : state.config.schoolName}
                </p>
                <p className="text-[11px] text-blue-200/80 leading-snug truncate">
                  {language === 'hi' ? state.config.locationHi : state.config.location}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowLanding(true);
                window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#FFCA3A] hover:text-[#FFE07D] transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              {language === 'hi' ? 'पब्लिक वेबसाइट देखें' : 'School Website'}
            </button>
          </div>

          <nav aria-label="Main School Navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {navItems
              .filter((item) => !item.hidden)
              .map((item) => {
                const Icon = item.icon;
                const isActive = effectiveSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-semibold rounded-xl transition-colors text-left ${
                      isActive
                        ? 'bg-[#1557C0] text-white shadow-sm shadow-blue-950/30'
                        : 'text-blue-100/80 hover:text-white hover:bg-[#17357C]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FFCA3A]' : ''}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </nav>

          {/* Role Switcher & Offline Resilience Panel */}
          <div className="p-4 border-t border-[#1A3882] space-y-3 text-xs">
            <div>
              <label htmlFor="desktop-role-select" className="block text-[11px] text-blue-200/80 mb-1">
                {t(language, 'roleView')}
              </label>
              <select
                id="desktop-role-select"
                value={activeRole}
                onChange={(e) => {
                  const nextRole = e.target.value as UserRole;
                  setActiveRole(nextRole);
                  if (nextRole === 'guardian' || nextRole === 'student') {
                    setActiveSection('parent_portal');
                  }
                }}
                className="w-full px-2.5 py-2 bg-[#163173] border border-[#28499C] text-white rounded-xl text-xs focus:outline-none focus:border-[#FFCA3A]"
              >
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((roleKey) => (
                  <option key={roleKey} value={roleKey}>
                    {ROLE_LABELS[roleKey][language]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setSimulatedOffline((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[11px] text-blue-100/85 hover:text-white"
              >
                {effectivelyOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-[#FFCA3A]" />}
                {effectivelyOnline ? t(language, 'onlineSynced') : t(language, 'offlineMode')}
              </button>
              {offlineQueue.length > 0 && (
                <button
                  type="button"
                  onClick={syncOfflineQueueNow}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FFCA3A] hover:text-[#FFE07D]"
                >
                  <RefreshCw className="w-3 h-3" /> {offlineQueue.length}
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-40 lg:hidden flex">
            <div className="w-72 bg-[#0E2356] text-blue-50 flex flex-col h-full shadow-xl">
              <div className="px-4 py-4 border-b border-[#1A3882] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="bg-white rounded-lg p-1 shrink-0">
                    <SchoolCrestLogo className="w-7 h-6" />
                  </div>
                  <span className="text-sm font-extrabold text-white truncate">
                    {language === 'hi' ? state.config.schoolNameHi : state.config.schoolName}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-blue-100 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems
                  .filter((item) => !item.hidden)
                  .map((item) => {
                    const Icon = item.icon;
                    const isActive = effectiveSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveSection(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-3 text-sm font-semibold rounded-xl text-left min-h-[44px] ${
                          isActive ? 'bg-[#1557C0] text-white' : 'text-blue-100/85 hover:bg-[#17357C]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FFCA3A]' : ''}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowLanding(true);
                    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 text-sm font-bold rounded-xl text-left text-[#FFCA3A] hover:bg-[#17357C] min-h-[44px]"
                >
                  <Globe className="w-4 h-4 shrink-0" />
                  <span>{language === 'hi' ? 'पब्लिक वेबसाइट देखें' : 'School Website'}</span>
                </button>
              </nav>
              <div className="p-4 border-t border-[#1A3882] space-y-2">
                <label htmlFor="mobile-role-select" className="block text-xs text-blue-200/80">{t(language, 'roleView')}</label>
                <select
                  id="mobile-role-select"
                  value={activeRole}
                  onChange={(e) => {
                    const r = e.target.value as UserRole;
                    setActiveRole(r);
                    if (r === 'guardian' || r === 'student') setActiveSection('parent_portal');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 bg-[#163173] border border-[#28499C] text-white rounded-xl text-sm"
                >
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((roleKey) => (
                    <option key={roleKey} value={roleKey}>{ROLE_LABELS[roleKey][language]}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex-1 bg-[#0E2356]/50" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Workspace Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Clean Top Bar (Contextual Breadcrumb + Search + Language + Auth) */}
          <header className="no-print bg-white/95 backdrop-blur-sm border-b border-[#DCE8FA] px-4 lg:px-8 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 text-[#0E2356] hover:bg-[#EEF5FF] rounded-xl min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-[#0E2356] truncate">{currentNavLabel}</h1>
                <p className="hidden sm:block text-xs text-[#4C648F] truncate">
                  {t(language, 'locationTag')} · Session {state.config.activeSession}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {activeRole !== 'guardian' && activeRole !== 'student' && (
                <form onSubmit={handleGlobalSearchSubmit} className="hidden md:block relative w-64">
                  <Search className="w-4 h-4 text-[#6B83AE] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={globalSearch}
                    onChange={(e) => setGlobalSearch(e.target.value)}
                    aria-label="Global student search"
                    placeholder={t(language, 'searchPlaceholder')}
                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-[#CFE0FB] rounded-full bg-[#F8FBFF] focus:bg-white focus:outline-none focus:border-[#1557C0]"
                  />
                </form>
              )}

              <PWAInstallButton language={language} compact />

              <button
                type="button"
                onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
                aria-label="Switch language between English and Hindi"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#0E2356] bg-[#EEF5FF] hover:bg-[#DCEBFF] rounded-full transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <Languages className="w-3.5 h-3.5 text-[#1557C0]" />
                {language === 'en' ? 'हिन्दी' : 'English'}
              </button>

              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0E2356] border border-[#CFE0FB] hover:bg-[#EEF5FF] rounded-full whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t(language, 'signOut')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleGoogleSignIn()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-full transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t(language, 'signInGoogle')}</span>
                  <span className="sm:hidden">Sign In</span>
                </button>
              )}
            </div>
          </header>

          {/* Toast Notification Feedback */}
          {toast && (
            <div className="no-print px-4 lg:px-8 pt-3">
              <div
                role="status"
                className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg text-xs font-medium border ${
                  toast.kind === 'error'
                    ? 'bg-red-50 text-red-900 border-red-200'
                    : toast.kind === 'success'
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : 'bg-sky-50 text-sky-900 border-sky-200'
                }`}
              >
                <span>{toast.message}</span>
                <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification" className="text-current opacity-70 hover:opacity-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Active Module Content */}
          <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
            {effectiveSection === 'dashboard' && <DashboardView store={store} onNavigate={setActiveSection} />}
            {effectiveSection === 'students' && (
              <StudentsAdmissionsView store={store} globalSearch={globalSearch} onPrint={setPrintableDoc} />
            )}
            {effectiveSection === 'attendance' && <AcademicsAttendanceView store={store} />}
            {effectiveSection === 'fees' && <FeesAccountingView store={store} onPrint={setPrintableDoc} />}
            {effectiveSection === 'exams' && <ExamsDocumentsView store={store} onPrint={setPrintableDoc} />}
            {effectiveSection === 'communications' && (
              <CommunicationAutomationView store={store} onPrint={setPrintableDoc} />
            )}
            {effectiveSection === 'parent_portal' && <ParentPortalView store={store} onPrint={setPrintableDoc} />}
            {effectiveSection === 'campus_hr' && <CampusHrWelfareView store={store} onPrint={setPrintableDoc} />}
            {effectiveSection === 'ai_settings' && <AiAssistantSettingsView store={store} />}
          </main>
        </div>

        <PrintableDocumentModal doc={printableDoc} config={state.config} onClose={() => setPrintableDoc(null)} />
      </div>
    </ErrorBoundary>
  );
}
