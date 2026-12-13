import { useState } from 'react';
import { Bot, CheckCircle2, Download, KeyRound, Send, Settings, ShieldAlert } from 'lucide-react';
import { ALL_PERMISSIONS, summarizeSchoolMetrics } from '../core/schoolEngine';
import { ROLE_LABELS } from '../data/i18n';
import { TODAY_ISO } from '../data/seedData';
import type { SchoolStore } from '../state/useSchoolStore';
import type { UserRole } from '../types/school';

interface Props {
  store: SchoolStore;
}

const SAMPLE_PROMPTS = [
  'कितने बच्चे आज अनुपस्थित हैं?',
  'किस क्लास की फीस सबसे ज्यादा बाकी है?',
  'आज की स्कूल गतिविधियों का सारांश बनाओ।',
  'Draft a polite Hindi PTM reminder notice for guardians.',
];

export function AiAssistantSettingsView({ store }: Props) {
  const { state, language, activeRole, can, updateSchoolConfig, toggleRolePermission } = store;
  const [tab, setTab] = useState<'ai' | 'settings' | 'rbac' | 'audit'>('ai');

  // AI Assistant state
  const [query, setQuery] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);

  // Settings form state
  const [schoolName, setSchoolName] = useState(state.config.schoolName);
  const [schoolNameHi, setSchoolNameHi] = useState(state.config.schoolNameHi);
  const [phone, setPhone] = useState(state.config.phone);
  const [principalName, setPrincipalName] = useState(state.config.principalName);
  const [activeSession, setActiveSession] = useState(state.config.activeSession);
  const [cutoff, setCutoff] = useState(state.config.attendanceCutoffTime);

  const askAssistant = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setLoadingAi(true);
    setAiError('');
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuery('');

    // Build role-scoped read-only snapshot (never exposes unrelated private guardian data)
    const metrics = summarizeSchoolMetrics(state, TODAY_ISO);
    const schoolSnapshot = {
      school: state.config.schoolName,
      session: state.config.activeSession,
      date: TODAY_ISO,
      metrics,
      classList: state.config.classes,
      pendingAdmissions: state.admissions.filter((a) => a.stage !== 'enrolled').map((a) => ({
        applicationNo: a.applicationNo,
        className: a.applyingClass,
        stage: a.stage,
      })),
      staffAttendanceUnmarked: state.staff.filter((s) => s.todayAttendance === 'unmarked').map((s) => s.fullName),
      recentNotices: state.notices.slice(0, 3).map((n) => ({ title: n.titleEn, date: n.publishedAt })),
    };

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          language,
          role: activeRole,
          schoolSnapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'AI Assistant could not complete the request.');
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', text: data.answer }]);
      }
    } catch {
      setAiError('Unable to reach server AI endpoint. Please check internet connection.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSchoolConfig({
      schoolName: schoolName.trim() || state.config.schoolName,
      schoolNameHi: schoolNameHi.trim() || state.config.schoolNameHi,
      phone: phone.trim(),
      principalName: principalName.trim(),
      activeSession: activeSession.trim(),
      attendanceCutoffTime: cutoff,
    });
  };

  const downloadBackupJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ANPS_Full_Backup_${TODAY_ISO}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const rolesList = Object.keys(ROLE_LABELS) as UserRole[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('ai')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'ai' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            AI School Assistant (हिन्दी / EN)
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'settings' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            School Settings
          </button>
          <button
            type="button"
            onClick={() => setTab('rbac')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'rbac' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            11-Role Permissions
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'audit' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Audit Log ({state.auditLogs.length})
          </button>
        </div>

        <button
          type="button"
          onClick={downloadBackupJson}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
        >
          <Download className="w-3.5 h-3.5" /> Download Full School Backup (JSON)
        </button>
      </div>

      {tab === 'ai' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#1557C0]" /> Bilingual AI School Assistant (Read-Only Advisory)
              </h3>
              <p className="text-xs text-slate-500">
                Ask in Hindi or English over authorized school data. AI never modifies marks, attendance, admissions, or financial ledgers.
              </p>
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {SAMPLE_PROMPTS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  disabled={!can('use_ai_assistant') || loadingAi}
                  onClick={() => void askAssistant(sp)}
                  className="px-3 py-1.5 text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors text-left"
                >
                  {sp}
                </button>
              ))}
            </div>

            {aiError && (
              <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                {aiError}
              </div>
            )}

            <div className="min-h-[200px] max-h-[380px] overflow-y-auto space-y-3 border border-slate-200 rounded-lg p-4 bg-slate-50/50">
              {messages.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Ask a question in Hindi or English above — e.g. &ldquo;कितने बच्चे आज अनुपस्थित हैं?&rdquo; or &ldquo;Summarize today&apos;s school status.&rdquo;
                </p>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-lg text-sm whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#1557C0] text-white ml-8'
                        : 'bg-white border border-slate-200 text-slate-800 mr-8'
                    }`}
                  >
                    {m.text}
                  </div>
                ))
              )}
              {loadingAi && <p className="text-xs text-slate-500">Analyzing authorized school records...</p>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askAssistant(query);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Ask AI school assistant in Hindi or English"
                placeholder="हिन्दी या English में प्रश्न पूछें..."
                disabled={!can('use_ai_assistant') || loadingAi}
                className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                disabled={!can('use_ai_assistant') || loadingAi || !query.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50"
              >
                <Send className="w-4 h-4" /> Ask
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form onSubmit={handleSaveSettings} className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <Settings className="w-4 h-4 text-[#1557C0]" />
              <h3 className="text-base font-semibold text-slate-900">Configurable Institutional Settings</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cfg-name" className="block text-xs font-medium text-slate-700 mb-1">School Name (English)</label>
                <input id="cfg-name" type="text" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label htmlFor="cfg-name-hi" className="block text-xs font-medium text-slate-700 mb-1">विद्यालय का नाम (हिन्दी)</label>
                <input id="cfg-name-hi" type="text" value={schoolNameHi} onChange={(e) => setSchoolNameHi(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label htmlFor="cfg-phone" className="block text-xs font-medium text-slate-700 mb-1">Official Office Phone</label>
                <input id="cfg-phone" type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
              </div>
              <div>
                <label htmlFor="cfg-principal" className="block text-xs font-medium text-slate-700 mb-1">Principal / Signatory Name</label>
                <input id="cfg-principal" type="text" value={principalName} onChange={(e) => setPrincipalName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label htmlFor="cfg-session" className="block text-xs font-medium text-slate-700 mb-1">Active Academic Session</label>
                <input id="cfg-session" type="text" value={activeSession} onChange={(e) => setActiveSession(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
              </div>
              <div>
                <label htmlFor="cfg-cutoff" className="block text-xs font-medium text-slate-700 mb-1">Daily Attendance Closing Time</label>
                <input id="cfg-cutoff" type="time" value={cutoff} onChange={(e) => setCutoff(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
              </div>
            </div>

            <div className="pt-2 space-y-2 text-xs text-slate-700 border-t border-slate-100">
              <p className="font-semibold text-slate-800">Optional Modules (Enable only if school operates them)</p>
              <div className="flex flex-wrap gap-5">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={state.config.enableTransportModule}
                    onChange={(e) => updateSchoolConfig({ enableTransportModule: e.target.checked })}
                  />
                  Transport Management
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={state.config.enableLibraryModule}
                    onChange={(e) => updateSchoolConfig({ enableLibraryModule: e.target.checked })}
                  />
                  Library Management
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={state.config.enableFoundationModule}
                    onChange={(e) => updateSchoolConfig({ enableFoundationModule: e.target.checked })}
                  />
                  A New Hope Welfare Foundation Module
                </label>
              </div>
              <p className="text-[11px] text-slate-500">
                DPDP Child Privacy Safeguard: Aadhaar collection is disabled by default (`collectAadhaar: false`).
              </p>
            </div>

            <button
              type="submit"
              disabled={!can('manage_settings')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50"
            >
              Save School Configuration
            </button>
          </form>

          {/* Unverified Institutional Confirmation Checklist */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Institutional Confirmation Checklist</h3>
            <p className="text-xs text-slate-600">
              Items flagged below are initial defaults and must be verified with Aarav National Public School administration:
            </p>
            {state.config.unverifiedFields.length === 0 ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                All institutional details have been verified by administration.
              </div>
            ) : (
              <>
                <ul className="space-y-2 text-xs text-slate-700 list-disc pl-5">
                  {state.config.unverifiedFields.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={!can('manage_settings')}
                  onClick={() => updateSchoolConfig({ unverifiedFields: [] })}
                  className="w-full py-2.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 disabled:opacity-50"
                >
                  Confirm &amp; Mark All Institutional Details Verified
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'rbac' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#1557C0]" /> Configurable 11-Role RBAC Permission Matrix
            </h3>
            <p className="text-xs text-slate-500">
              Permissions are enforced in both Firestore Security Rules and application workflows. Super Administrator can toggle role capabilities.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-3 font-semibold sticky left-0 bg-slate-50">Permission</th>
                  {rolesList.map((r) => (
                    <th key={r} className="px-2.5 py-3 font-semibold text-center whitespace-nowrap">
                      {ROLE_LABELS[r].en.split(' ')[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ALL_PERMISSIONS.slice(0, 14).map((perm) => (
                  <tr key={perm} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono-tabular text-slate-800 sticky left-0 bg-white whitespace-nowrap">{perm}</td>
                    {rolesList.map((r) => {
                      const enabled = (state.rolePermissions[r] ?? []).includes(perm);
                      return (
                        <td key={r} className="px-2.5 py-2 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${ROLE_LABELS[r].en} ${perm}`}
                            checked={enabled}
                            disabled={!can('manage_roles') || (r === 'super_admin' && perm === 'manage_roles')}
                            onChange={() => toggleRolePermission(r, perm)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#1557C0]" /> Append-Only Compliance &amp; Activity Audit Trail
            </h3>
            <p className="text-xs text-slate-500">Sensitive operations across admissions, attendance, fees, results, and settings are permanently logged.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor &amp; Role</th>
                  <th className="px-4 py-3">Action &amp; Module</th>
                  <th className="px-4 py-3">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-mono-tabular text-slate-500 whitespace-nowrap">{log.timestamp.slice(0, 19).replace('T', ' ')}</td>
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-900">{log.actorName} <span className="text-slate-500">({log.actorRole})</span></td>
                    <td className="px-4 py-3 font-mono-tabular text-slate-700 whitespace-nowrap">{log.action} · {log.module}</td>
                    <td className="px-4 py-3 text-slate-700">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
