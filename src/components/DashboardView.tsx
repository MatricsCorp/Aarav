import { ArrowRight, CalendarCheck, CreditCard, PhoneCall, UserPlus, Users } from 'lucide-react';
import { formatINR, summarizeSchoolMetrics } from '../core/schoolEngine';
import { t } from '../data/i18n';
import { TODAY_ISO } from '../data/seedData';
import type { SchoolStore } from '../state/useSchoolStore';

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'attendance'
  | 'fees'
  | 'exams'
  | 'communications'
  | 'parent_portal'
  | 'campus_hr'
  | 'ai_settings';

interface Props {
  store: SchoolStore;
  onNavigate: (section: NavSection) => void;
}

export function DashboardView({ store, onNavigate }: Props) {
  const { state, language, can } = store;
  const metrics = summarizeSchoolMetrics(state, TODAY_ISO);

  // Class-wise active enrolment calculated strictly from real state records
  const classCounts = new Map<string, number>();
  for (const s of state.students) {
    if (s.status === 'active' || s.status === 'admitted') {
      classCounts.set(s.className, (classCounts.get(s.className) ?? 0) + 1);
    }
  }
  const classStrengthRows = Array.from(classCounts.entries());

  return (
    <div className="space-y-6">
      {/* Institutional Confirmation Banner (only shown while unverified fields exist) */}
      {state.config.unverifiedFields.length > 0 && can('manage_settings') && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-amber-950">{t(language, 'unverifiedBannerTitle')}</p>
            <p className="text-xs text-amber-900/80">
              {t(language, 'unverifiedBannerDesc')} ({state.config.unverifiedFields.length} items pending)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ai_settings')}
            className="px-4 py-2 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {t(language, 'reviewSettings')}
          </button>
        </div>
      )}

      {/* Primary KPI Strip — Live calculated figures only */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">{t(language, 'totalStudents')}</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular">{metrics.totalEnrolled}</p>
          <p className="text-xs text-slate-500">
            Session {state.config.activeSession} · {metrics.pendingAdmissions} open enquiries
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">{t(language, 'todayAttendance')}</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular">
            {metrics.presentToday} / {metrics.attendanceMarkedToday || metrics.totalEnrolled}
          </p>
          <p className="text-xs text-slate-500">
            <span className="text-red-700 font-medium">{metrics.absentToday} absent</span> · {metrics.lowAttendanceCount} below 75%
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">{t(language, 'feesCollected')}</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono-tabular">{formatINR(metrics.totalFeesCollected)}</p>
          <p className="text-xs text-slate-500">
            Outstanding: <span className="font-mono-tabular font-medium text-amber-700">{formatINR(metrics.totalOutstandingFees)}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">{t(language, 'alertQueue')}</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular">{metrics.failedOrFollowupNotifications}</p>
          <p className="text-xs text-slate-500">
            Staff present: {metrics.staffPresent}/{metrics.staffTotal} · {metrics.pendingLeaves} pending leaves
          </p>
        </div>
      </div>

      {/* Quick Action Bar — Large rural-friendly buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {can('mark_attendance') && (
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="flex items-center justify-between gap-3 px-4 py-3.5 bg-[#1557C0] text-white rounded-xl hover:bg-[#10459E] transition-colors text-left min-h-[52px]"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <CalendarCheck className="w-4 h-4 shrink-0" />
              {t(language, 'markAttendanceNow')}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0 opacity-80" />
          </button>
        )}
        {can('collect_fees') && (
          <button
            type="button"
            onClick={() => onNavigate('fees')}
            className="flex items-center justify-between gap-3 px-4 py-3.5 bg-white border border-slate-200 text-slate-900 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors text-left min-h-[52px]"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <CreditCard className="w-4 h-4 shrink-0 text-[#1557C0]" />
              {t(language, 'collectFeeNow')}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0 text-slate-400" />
          </button>
        )}
        {can('manage_admissions') && (
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="flex items-center justify-between gap-3 px-4 py-3.5 bg-white border border-slate-200 text-slate-900 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors text-left min-h-[52px]"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <UserPlus className="w-4 h-4 shrink-0 text-[#1557C0]" />
              {t(language, 'newAdmissionNow')}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0 text-slate-400" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onNavigate('parent_portal')}
          className="flex items-center justify-between gap-3 px-4 py-3.5 bg-white border border-slate-200 text-slate-900 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors text-left min-h-[52px]"
        >
          <span className="flex items-center gap-2.5 text-sm font-semibold">
            <Users className="w-4 h-4 shrink-0 text-[#1557C0]" />
            {t(language, 'openParentPortal')}
          </span>
          <ArrowRight className="w-4 h-4 shrink-0 text-slate-400" />
        </button>
      </div>

      {/* Main 2-Column Operational Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Class Strength & Guardian Channel Reach */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {language === 'hi' ? 'कक्षा-वार नामांकन एवं वित्तीय स्थिति' : 'Class Enrolment & School Cash Reconciliation'}
              </h2>
              <p className="text-xs text-slate-500">
                Computed directly from authoritative student, attendance, and immutable fee ledgers
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono-tabular">{TODAY_ISO}</span>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-500">Active Enrolment by Class</h3>
              <div className="divide-y divide-slate-100 border-t border-slate-200">
                {classStrengthRows.map(([cls, count]) => (
                  <div key={cls} className="py-2.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800">{cls}</span>
                    <span className="font-mono-tabular text-slate-600">{count} student{count !== 1 ? 's' : ''}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-500">School Accounts vs. Welfare Foundation (Strict Separation)</h3>
              <div className="divide-y divide-slate-100 border-t border-slate-200 text-sm">
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-600">Cash Fee Collection</span>
                  <span className="font-mono-tabular font-medium">{formatINR(metrics.collectionByMode.cash)}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-600">UPI &amp; Bank Transfer</span>
                  <span className="font-mono-tabular font-medium">
                    {formatINR(metrics.collectionByMode.upi + metrics.collectionByMode.bank_transfer)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-600">School Operating Expenses</span>
                  <span className="font-mono-tabular text-red-700">-{formatINR(metrics.totalExpenses)}</span>
                </div>
                <div className="py-2.5 px-2 -mx-2 rounded bg-slate-50 flex justify-between font-semibold">
                  <span className="text-slate-900">School Net Cash Position</span>
                  <span className="font-mono-tabular text-slate-900">{formatINR(metrics.schoolNetCashPosition)}</span>
                </div>
                <div className="py-2.5 px-2 -mx-2 rounded bg-sky-50/60 flex justify-between">
                  <span className="text-slate-700">A New Hope Welfare Fund (Separate)</span>
                  <span className="font-mono-tabular font-semibold text-[#1557C0]">{formatINR(metrics.foundationBalance)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Non-Digital Guardian Follow-up & Low Attendance Alerts */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              {language === 'hi' ? 'अभिभावक फ़ॉलो-अप एवं चेतावनी' : 'Action Queue & Low Attendance'}
            </h2>
            <p className="text-xs text-slate-500">Zero parent exclusion: phone &amp; print follow-ups</p>
          </div>
          <div className="p-5 space-y-5 flex-1">
            {metrics.lowAttendanceStudents.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-red-700">Low Attendance (&lt;75%)</p>
                <div className="divide-y divide-slate-100 border-t border-slate-200">
                  {metrics.lowAttendanceStudents.map((s) => (
                    <div key={s.studentId} className="py-2 text-xs flex justify-between items-center gap-2">
                      <span className="font-medium text-slate-800">{s.fullName}</span>
                      <span className="text-slate-500 font-mono-tabular">{s.className} · {s.studentId}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600">Recent Automated / Manual Alerts</p>
              <div className="divide-y divide-slate-100 border-t border-slate-200">
                {state.notifications.slice(0, 4).map((n) => (
                  <div key={n.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{n.studentName || n.guardianName}</span>
                      <span className="text-slate-500 uppercase font-mono-tabular">{n.channel}</span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{n.message}</p>
                    <p className="text-[11px] text-slate-500">
                      Status: <strong className="text-slate-700">{n.deliveryStatus.replace('_', ' ')}</strong> · {n.guardianPhone}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('communications')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#1557C0] border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Open Parent Communication Queue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
