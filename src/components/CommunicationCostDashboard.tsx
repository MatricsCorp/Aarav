import { useState } from 'react';
import { AlertTriangle, IndianRupee, ShieldAlert, TrendingDown } from 'lucide-react';
import {
  buildMonthlyCostReport,
  calculate1000StudentMonthlyBenchmark,
  formatExactINR,
  getBillingMonth,
} from '../core/notificationEngine';
import type { SchoolStore } from '../state/useSchoolStore';
import type { NotificationChannel } from '../types/school';

interface Props {
  store: SchoolStore;
  onRunDigest: () => void;
  onRunFeeReminders: () => void;
}

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  whatsapp: 'Official WhatsApp Business',
  sms: 'DLT SMS (Offline Fallback)',
  email: 'Email Digest / Alerts',
  push: 'Browser Push (Free)',
  in_app: 'Parent Portal In-App (Free)',
  print: 'Printable Notice / Slip',
  call: 'Office Staff Call',
};

const CATEGORY_LABELS: Record<string, string> = {
  utility: 'WhatsApp Utility (Essential)',
  service: 'WhatsApp 24h Service Window (Free)',
  emergency: 'Safety & Emergency Override',
  authentication: 'WhatsApp Authentication',
  marketing: 'WhatsApp Marketing',
  portal_free: 'Parent Portal / Push (Free)',
  sms_transactional: 'DLT SMS Transactional',
  email: 'Transactional Email',
  offline_manual: 'Offline Call / Print',
};

export function CommunicationCostDashboard({ store, onRunDigest, onRunFeeReminders }: Props) {
  const { state, can } = store;
  const [benchmarkStudents, setBenchmarkStudents] = useState(1000);

  const report = buildMonthlyCostReport(state, getBillingMonth());
  const benchmark = calculate1000StudentMonthlyBenchmark(state.communicationPolicy, benchmarkStudents);

  const progressWidth = Math.min(100, Math.max(0, report.budgetUsedPercent));

  return (
    <div className="space-y-6">
      {/* Top Action & Budget Guardrail Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Billing Month {report.billingMonth} · Official Provider: <span className="text-slate-800 uppercase">{state.communicationPolicy.activeWhatsappProvider.replaceAll('_', ' ')}</span>
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              Multi-Channel Communication &amp; WhatsApp Cost Report
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!can('manage_communications')}
              onClick={onRunDigest}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg disabled:opacity-50"
            >
              Run {state.communicationPolicy.homeworkDigestFrequency === 'weekly' ? 'Weekly' : 'Daily'} Digest Batch
            </button>
            <button
              type="button"
              disabled={!can('manage_communications') && !can('collect_fees')}
              onClick={onRunFeeReminders}
              className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-50"
            >
              Run Consolidated Fee Reminders
            </button>
          </div>
        </div>

        {/* Budget Progress & Safety Override Note */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-700">
              Monthly Spending Limit: <strong className="font-mono-tabular text-slate-900">{formatExactINR(report.totalSpendInr)}</strong> /{' '}
              <span className="font-mono-tabular">{formatExactINR(report.budgetLimitInr)}</span> ({report.budgetUsedPercent}%)
            </span>
            <span
              className={`font-semibold ${
                report.budgetStatus === 'exceeded'
                  ? 'text-red-700'
                  : report.budgetStatus === 'warning'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {report.budgetStatus === 'exceeded'
                ? 'Cap Reached — Non-emergency auto-downgraded to Free Portal/Push'
                : report.budgetStatus === 'warning'
                  ? `Warning — Above ${state.communicationPolicy.budgetWarningThresholdPercent}% threshold`
                  : 'Within Monthly Budget'}
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${
                report.budgetStatus === 'exceeded'
                  ? 'bg-red-600'
                  : report.budgetStatus === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-[#1557C0]'
              }`}
              style={{ width: `${progressWidth}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-[#1557C0] shrink-0" />
            Safety Policy Active: Emergency &amp; child-safety alerts bypass budget caps and notify both primary and secondary guardians.
          </p>
        </div>
      </div>

      {/* 4 Primary Actual Cost Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500">Actual Monthly Expenditure</p>
          <p className="text-2xl font-bold font-mono-tabular text-slate-900">{formatExactINR(report.totalSpendInr)}</p>
          <p className="text-xs text-slate-600 font-mono-tabular">
            Meta {formatExactINR(report.totalMetaChargesInr)} · Provider {formatExactINR(report.totalProviderFeesInr)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500">Cost per Student / Guardian</p>
          <p className="text-2xl font-bold font-mono-tabular text-slate-900">{formatExactINR(report.costPerStudentInr)}</p>
          <p className="text-xs text-slate-600 font-mono-tabular">
            Per Guardian: {formatExactINR(report.costPerGuardianInr)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500">Delivered &amp; Free 24h Self-Service</p>
          <p className="text-2xl font-bold font-mono-tabular text-emerald-700">{report.deliveredOrSentCount}</p>
          <p className="text-xs text-slate-600 font-mono-tabular">
            {report.freeServiceWindowReplies} free 24h window replies · {report.totalMessages} total
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500">Failures &amp; Suppressed</p>
          <p className={`text-2xl font-bold font-mono-tabular ${report.failedOrRetryCount > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {report.failedOrRetryCount}
          </p>
          <p className="text-xs text-slate-600 font-mono-tabular">
            {report.suppressedCount} suppressed (opt-out / duplicate guard)
          </p>
        </div>
      </div>

      {/* Channel-Wise & Category-Wise Breakdown Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Channel-Wise Spending &amp; Delivery</h3>
            <IndianRupee className="w-4 h-4 text-slate-400" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Channel</th>
                  <th className="px-4 py-2.5 font-medium text-right">Volume</th>
                  <th className="px-4 py-2.5 font-medium text-right">Failures</th>
                  <th className="px-4 py-2.5 font-medium text-right">Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(Object.keys(CHANNEL_LABELS) as NotificationChannel[]).map((ch) => {
                  const row = report.channelBreakdown[ch];
                  return (
                    <tr key={ch}>
                      <td className="px-4 py-2.5 font-medium text-slate-800">{CHANNEL_LABELS[ch]}</td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-700">{row.count}</td>
                      <td className={`px-4 py-2.5 text-right font-mono-tabular ${row.failedCount > 0 ? 'text-red-700 font-semibold' : 'text-slate-500'}`}>
                        {row.failedCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold text-slate-900">
                        {formatExactINR(row.spendInr)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Cost per Message Category (Meta vs Provider)</h3>
            <AlertTriangle className="w-4 h-4 text-slate-400" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium text-right">Msgs</th>
                  <th className="px-4 py-2.5 font-medium text-right">Meta</th>
                  <th className="px-4 py-2.5 font-medium text-right">Provider</th>
                  <th className="px-4 py-2.5 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.entries(report.categoryBreakdown).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                      No messages recorded in this billing month yet.
                    </td>
                  </tr>
                ) : (
                  Object.entries(report.categoryBreakdown).map(([cat, stats]) => (
                    <tr key={cat}>
                      <td className="px-4 py-2.5 font-medium text-slate-800">{CATEGORY_LABELS[cat] || cat}</td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-700">{stats.count}</td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-600">{formatExactINR(stats.metaInr)}</td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-600">{formatExactINR(stats.providerInr)}</td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold text-slate-900">
                        {formatExactINR(stats.totalInr)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 1,000-Student Monthly Benchmark & Cost Optimisation Simulator */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-emerald-700" />
              1,000-Student School Monthly Cost Model (Unoptimised vs. Optimised)
            </h3>
            <p className="text-xs text-slate-500">
              Calculated from your live rate card (Meta + Provider charges) with sibling consolidation (~{benchmark.estimatedGuardians} primary guardians).
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="benchmark-student-count" className="text-slate-600 font-medium whitespace-nowrap">
              School Size:
            </label>
            <select
              id="benchmark-student-count"
              value={benchmarkStudents}
              onChange={(e) => setBenchmarkStudents(Number(e.target.value))}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-mono-tabular"
            >
              <option value={500}>500 Students</option>
              <option value={1000}>1,000 Students</option>
              <option value={1500}>1,500 Students</option>
              <option value={2000}>2,000 Students</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <p className="text-slate-500">Naive WhatsApp-for-Everything</p>
            <p className="text-xl font-bold font-mono-tabular text-slate-700">
              {formatExactINR(benchmark.unoptimizedMonthlySpendInr)}/mo
            </p>
            <p className="text-slate-500 font-mono-tabular">
              ~{benchmark.unoptimizedMessagesPerMonth.toLocaleString('en-IN')} paid messages/mo (present alerts, daily HW, dual parents)
            </p>
          </div>

          <div className="p-4 rounded-lg bg-sky-50/60 border border-sky-200 space-y-1">
            <p className="text-[#1557C0] font-medium">ANPS Optimised Multi-Channel</p>
            <p className="text-xl font-bold font-mono-tabular text-[#1557C0]">
              {formatExactINR(benchmark.optimizedMonthlySpendInr)}/mo
            </p>
            <p className="text-slate-600 font-mono-tabular">
              {formatExactINR(benchmark.optimizedCostPerStudentInr)}/student · {formatExactINR(benchmark.optimizedCostPerGuardianInr)}/guardian
            </p>
          </div>

          <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1">
            <p className="text-emerald-800 font-medium">Projected Monthly Savings</p>
            <p className="text-xl font-bold font-mono-tabular text-emerald-700">
              {formatExactINR(benchmark.monthlySavingsInr)} ({benchmark.savingsPercent}%)
            </p>
            <p className="text-slate-600 font-mono-tabular">
              {benchmark.optimizedFreePortalPushPerMonth.toLocaleString('en-IN')} free portal/push/24h replies ·{' '}
              {benchmark.optimizedPaidWhatsappPerMonth.toLocaleString('en-IN')} selective WhatsApp
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
