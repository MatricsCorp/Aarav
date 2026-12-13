import { useState } from 'react';
import {
  Bell,
  ExternalLink,
  Megaphone,
  PhoneCall,
  Printer,
  RefreshCw,
  Send,
  Settings2,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import {
  formatNoticeShareMessage,
  summarizeClassWhatsappReadiness,
} from '../core/manualShareEngine';
import { formatExactINR, getEffectiveConsent } from '../core/notificationEngine';
import type { SchoolStore } from '../state/useSchoolStore';
import type { CommunicationPolicyConfig, NotificationChannel, SchoolNotice } from '../types/school';
import { CommunicationCostDashboard } from './CommunicationCostDashboard';
import { CommunicationSelfServiceAndConsent } from './CommunicationSelfServiceAndConsent';
import { ManualShareCentreView } from './ManualShareCentreView';
import { type ManualShareDraft, ManualWhatsAppShareModal } from './ManualWhatsAppShareModal';
import type { PrintablePayload } from './PrintableDocumentModal';

interface Props {
  store: SchoolStore;
  onPrint: (doc: PrintablePayload) => void;
}

export function CommunicationAutomationView({ store, onPrint }: Props) {
  const {
    state,
    can,
    publishNotice,
    updateNotificationStatus,
    updateCommunicationPolicy,
    runDigestBatchNow,
    runFeeReminderBatchNow,
    retryOrFallbackNotification,
    notify,
  } = store;

  const [tab, setTab] = useState<'cost' | 'manual_share' | 'queue' | 'policy' | 'self_service' | 'notices'>('cost');
  const [channelFilter, setChannelFilter] = useState<'all' | NotificationChannel>('all');
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [shareDraft, setShareDraft] = useState<ManualShareDraft | null>(null);

  // Bilingual Notice Composer
  const [titleEn, setTitleEn] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [bodyHi, setBodyHi] = useState('');
  const [audience, setAudience] = useState<SchoolNotice['audience']>('all');
  const [priority, setPriority] = useState<SchoolNotice['priority']>('normal');

  const policy = state.communicationPolicy;

  const filteredNotifications =
    channelFilter === 'all'
      ? state.notifications
      : state.notifications.filter((n) => n.channel === channelFilter);

  const handleDispatch = async (job: (typeof state.notifications)[number]) => {
    setDispatchingId(job.id);
    const matchedStudent = state.students.find((s) => s.studentId === job.studentId);
    const consent = matchedStudent ? getEffectiveConsent(matchedStudent) : null;
    const optedIn =
      job.channel === 'whatsapp'
        ? consent?.whatsappOptIn ?? true
        : job.channel === 'sms'
          ? consent?.smsOptIn ?? true
          : true;

    try {
      const resp = await fetch('/api/integrations/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: job.channel,
          recipientPhone: job.guardianPhone,
          recipientEmail: job.guardianEmail,
          message: job.message,
          idempotencyKey: job.idempotencyKey,
          messageCategory: job.messageCategory,
          providerName: job.providerName || policy.activeWhatsappProvider,
          priority: job.priority,
          guardianOptedIn: optedIn,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        updateNotificationStatus(job.id, 'failed', data.error || 'Dispatch error');
        notify('error', data.error || 'Dispatch failed');
      } else {
        updateNotificationStatus(
          job.id,
          data.deliveryStatus || 'delivered',
          data.note,
          {
            metaChargeInr: typeof data.metaChargeInr === 'number' ? data.metaChargeInr : job.metaChargeInr,
            providerFeeInr: typeof data.providerFeeInr === 'number' ? data.providerFeeInr : job.providerFeeInr,
            providerMode: data.providerMode,
          }
        );
      }
    } catch {
      updateNotificationStatus(
        job.id,
        'retry_required',
        'Network error while dispatching. Queued for retry or offline SMS/Call fallback.'
      );
    } finally {
      setDispatchingId(null);
    }
  };

  const handlePublishNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn.trim() || !bodyEn.trim()) return;
    publishNotice({
      titleEn: titleEn.trim(),
      titleHi: titleHi.trim() || titleEn.trim(),
      bodyEn: bodyEn.trim(),
      bodyHi: bodyHi.trim() || bodyEn.trim(),
      audience,
      priority,
    });
    setTitleEn('');
    setTitleHi('');
    setBodyEn('');
    setBodyHi('');
  };

  return (
    <div className="space-y-6">
      {/* Primary Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { id: 'cost', label: 'Cost & Budget Report' },
              { id: 'manual_share', label: `Manual Share Centre (₹0 · ${state.manualShareLogs.length})` },
              { id: 'queue', label: `Queue & Batches (${state.notifications.length})` },
              { id: 'policy', label: 'Optimisation Policy' },
              { id: 'self_service', label: '24h Self-Service & Consent' },
              { id: 'notices', label: `Notice Board (${state.notices.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Cost Reporting & 1,000-Student Optimisation Model */}
      {tab === 'cost' && (
        <CommunicationCostDashboard
          store={store}
          onRunDigest={runDigestBatchNow}
          onRunFeeReminders={runFeeReminderBatchNow}
        />
      )}

      {/* Tab 2: Hybrid Manual WhatsApp Share Centre & Class Communication Desk */}
      {tab === 'manual_share' && <ManualShareCentreView store={store} />}

      {/* Tab 2: Notification Queue, Batches, Retries & Channel Fallbacks */}
      {tab === 'queue' && (
        <div className="space-y-6">
          {/* Batch History Summary */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Consolidated Digest &amp; Reminder Batches</h3>
                <p className="text-xs text-slate-500">
                  Homework, normal notices, and fee reminders are consolidated per family with same-amount duplicate suppression.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={runDigestBatchNow}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg"
                >
                  Run Digest Now
                </button>
                <button
                  type="button"
                  onClick={runFeeReminderBatchNow}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Run Fee Reminders
                </button>
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {state.notificationBatches.map((b) => (
                <div key={b.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{b.label}</p>
                    <p className="text-slate-500 font-mono-tabular">
                      {b.id} · Scheduled: {b.scheduledFor.replace('T', ' ').slice(0, 16)} · Queued: {b.queuedCount} · Suppressed:{' '}
                      {b.suppressedCount}
                    </p>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <p className="font-semibold text-slate-900">Cost: {formatExactINR(b.estimatedCostInr)}</p>
                    <p className="text-emerald-700">Est. Saved: {formatExactINR(b.estimatedSavingsInr)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Individual Notification Delivery Queue */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#1557C0]" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Central Provider-Independent Delivery Queue</h3>
                  <p className="text-xs text-slate-500">
                    Tracks channel, Meta/provider cost, idempotency, retries, and offline SMS/Call/Print failover.
                  </p>
                </div>
              </div>
              <select
                aria-label="Filter notification queue by channel"
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value as 'all' | NotificationChannel)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">All Channels ({state.notifications.length})</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="push">Browser Push (Free)</option>
                <option value="in_app">In-App Portal (Free)</option>
                <option value="sms">DLT SMS</option>
                <option value="email">Email</option>
                <option value="call">Office Call</option>
                <option value="print">Printable Slip</option>
              </select>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredNotifications.map((job) => (
                <div key={job.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{job.guardianName}</span>
                      {job.recipientTier === 'secondary' && (
                        <span className="font-semibold text-red-700">(Secondary Emergency)</span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{job.guardianPhone}</span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase font-mono-tabular font-semibold text-[#1557C0]">{job.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{job.messageCategory || 'utility'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular font-semibold text-slate-800">
                        {formatExactINR(job.totalCostInr ?? 0)}
                      </span>
                      {job.priority === 'emergency' && (
                        <span className="font-semibold text-red-700">· EMERGENCY OVERRIDE</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-800">{job.message}</p>
                    <p className="text-xs text-slate-500">
                      Status: <strong className="text-slate-800">{job.deliveryStatus.replace('_', ' ').toUpperCase()}</strong>
                      {' · '}Retries: <span className="font-mono-tabular">{job.retryCount}</span>
                      {job.securePortalUrl ? (
                        <span className="inline-flex items-center gap-1 ml-2 text-[#1557C0] font-medium">
                          <ExternalLink className="w-3 h-3" /> Portal Document Link Attached (No PDF fee)
                        </span>
                      ) : null}
                      {job.suppressionReason ? ` · ${job.suppressionReason}` : job.notes ? ` · ${job.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {job.channel === 'call' ? (
                      <button
                        type="button"
                        onClick={() => updateNotificationStatus(job.id, 'delivered', 'Guardian contacted via school office telephone.')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Mark Call Done
                      </button>
                    ) : job.deliveryStatus !== 'suppressed' ? (
                      <button
                        type="button"
                        disabled={dispatchingId === job.id}
                        onClick={() => void handleDispatch(job)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg disabled:opacity-50"
                      >
                        {job.deliveryStatus === 'failed' || job.deliveryStatus === 'retry_required' ? (
                          <><RefreshCw className="w-3.5 h-3.5" /> Retry Dispatch</>
                        ) : (
                          <><Send className="w-3.5 h-3.5" /> Dispatch</>
                        )}
                      </button>
                    ) : null}

                    {job.channel === 'whatsapp' && job.deliveryStatus !== 'suppressed' && (
                      <button
                        type="button"
                        onClick={() => retryOrFallbackNotification(job.id, 'fallback_sms')}
                        className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                      >
                        Fallback SMS
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => retryOrFallbackNotification(job.id, 'fallback_call')}
                      className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                    >
                      Call / Print
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Cost Optimisation Policy, Schedules, Spending Limits & Official API Compliance */}
      {tab === 'policy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Settings2 className="w-4 h-4 text-[#1557C0]" />
              <h3 className="text-sm font-semibold text-slate-900">Routing, Digest &amp; Deduplication Rules</h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="wa-provider-select" className="block font-medium text-slate-700 mb-1">
                  Official WhatsApp Business Platform Provider (Vendor-Independent)
                </label>
                <select
                  id="wa-provider-select"
                  value={policy.activeWhatsappProvider}
                  onChange={(e) =>
                    updateCommunicationPolicy({
                      activeWhatsappProvider: e.target.value as CommunicationPolicyConfig['activeWhatsappProvider'],
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="meta_cloud_api">Meta WhatsApp Cloud API (Direct Official)</option>
                  <option value="bsp_interakt">Interakt (Official Meta BSP)</option>
                  <option value="bsp_gupshup">Gupshup (Official Meta BSP)</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 pt-1">
                <input
                  type="checkbox"
                  checked={policy.attendanceExceptionOnly}
                  onChange={(e) =>
                    updateCommunicationPolicy({
                      attendanceExceptionOnly: e.target.checked,
                      sendPresentNotifications: e.target.checked ? false : policy.sendPresentNotifications,
                    })
                  }
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  <strong className="text-slate-900">Exception-Only Attendance Alerts</strong>
                  <span className="block text-slate-500">
                    Alert only for Absent, Late, or Half-Day. Routine Present notifications stay OFF (~22,000 msgs/mo saved for 1,000 students).
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={policy.preferPortalAndPushOverWhatsapp}
                  onChange={(e) => updateCommunicationPolicy({ preferPortalAndPushOverWhatsapp: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  <strong className="text-slate-900">Prefer Parent Portal &amp; Free Browser Push First</strong>
                  <span className="block text-slate-500">
                    Route digests, receipts, and notices to Portal/Push at ₹0 before paying for WhatsApp.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={policy.suppressRepeatedSameAmountFeeReminder}
                  onChange={(e) =>
                    updateCommunicationPolicy({ suppressRepeatedSameAmountFeeReminder: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  <strong className="text-slate-900">Suppress Repeated Fee Reminders for Identical Outstanding Balance</strong>
                  <span className="block text-slate-500">
                    Prevents re-billing WhatsApp/SMS reminders when a family’s outstanding amount hasn’t changed within cooldown.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={policy.sendDocumentLinksInsteadOfAttachments}
                  onChange={(e) =>
                    updateCommunicationPolicy({ sendDocumentLinksInsteadOfAttachments: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  <strong className="text-slate-900">Send Short Secure Portal Links Instead of Repeated Document Attachments</strong>
                  <span className="block text-slate-500">
                    Digital receipts, report cards, and circulars open directly in the mobile Parent Portal without installing an app.
                  </span>
                </span>
              </label>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label htmlFor="digest-freq-select" className="block font-medium text-slate-700 mb-1">
                    Homework &amp; Notice Digest
                  </label>
                  <select
                    id="digest-freq-select"
                    value={policy.homeworkDigestFrequency}
                    onChange={(e) =>
                      updateCommunicationPolicy({
                        homeworkDigestFrequency: e.target.value as 'daily' | 'weekly',
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="daily">Daily Consolidated Digest</option>
                    <option value="weekly">Weekly Consolidated Digest</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fee-schedule-select" className="block font-medium text-slate-700 mb-1">
                    Fee Reminder Schedule
                  </label>
                  <select
                    id="fee-schedule-select"
                    value={policy.feeReminderSchedule}
                    onChange={(e) =>
                      updateCommunicationPolicy({
                        feeReminderSchedule: e.target.value as CommunicationPolicyConfig['feeReminderSchedule'],
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="monthly_5th">Monthly (5th of Month)</option>
                    <option value="biweekly">Bi-Weekly</option>
                    <option value="quarterly">Quarterly Installment</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Monthly Budget Cap, Rate Card & Policy Compliance */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-semibold text-slate-900">Monthly Spending Cap, Rate Card &amp; Compliance</h3>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="monthly-budget-input" className="block font-medium text-slate-700 mb-1">
                  Monthly Budget Limit (₹ INR)
                </label>
                <input
                  id="monthly-budget-input"
                  type="number"
                  min={0}
                  step={100}
                  value={policy.monthlyBudgetLimitInr}
                  onChange={(e) =>
                    updateCommunicationPolicy({ monthlyBudgetLimitInr: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label htmlFor="budget-warn-input" className="block font-medium text-slate-700 mb-1">
                  Alert Warning Threshold (%)
                </label>
                <input
                  id="budget-warn-input"
                  type="number"
                  min={10}
                  max={100}
                  value={policy.budgetWarningThresholdPercent}
                  onChange={(e) =>
                    updateCommunicationPolicy({
                      budgetWarningThresholdPercent: Math.min(100, Math.max(10, Number(e.target.value) || 80)),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-tabular"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs">
              <input
                type="checkbox"
                checked={policy.autoDowngradeNonEmergencyAtCap}
                onChange={(e) => updateCommunicationPolicy({ autoDowngradeNonEmergencyAtCap: e.target.checked })}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                <strong className="text-slate-900">Auto-Downgrade Non-Emergency Paid Alerts at Budget Cap</strong>
                <span className="block text-slate-500">
                  When monthly spend hits the cap, non-emergency paid alerts fall back to free Portal/Push/Email or offline Call/Print.
                </span>
              </span>
            </label>

            {/* Transparent Rate Card */}
            <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
              <p className="font-semibold text-slate-800">Unit Cost Rate Card (₹ INR per message)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label htmlFor="rate-wa-meta" className="block text-[11px] text-slate-500">WA Utility Meta</label>
                  <input
                    id="rate-wa-meta"
                    type="number"
                    step="0.005"
                    min={0}
                    value={policy.rateCardInr.whatsappUtilityMeta}
                    onChange={(e) =>
                      updateCommunicationPolicy({
                        rateCardInr: { ...policy.rateCardInr, whatsappUtilityMeta: Math.max(0, Number(e.target.value) || 0) },
                      })
                    }
                    className="w-full px-2 py-1.5 border border-slate-200 rounded font-mono-tabular"
                  />
                </div>
                <div>
                  <label htmlFor="rate-wa-prov" className="block text-[11px] text-slate-500">WA Provider Fee</label>
                  <input
                    id="rate-wa-prov"
                    type="number"
                    step="0.005"
                    min={0}
                    value={policy.rateCardInr.whatsappUtilityProvider}
                    onChange={(e) =>
                      updateCommunicationPolicy({
                        rateCardInr: { ...policy.rateCardInr, whatsappUtilityProvider: Math.max(0, Number(e.target.value) || 0) },
                      })
                    }
                    className="w-full px-2 py-1.5 border border-slate-200 rounded font-mono-tabular"
                  />
                </div>
                <div>
                  <label htmlFor="rate-sms" className="block text-[11px] text-slate-500">DLT SMS</label>
                  <input
                    id="rate-sms"
                    type="number"
                    step="0.01"
                    min={0}
                    value={policy.rateCardInr.smsUnit}
                    onChange={(e) =>
                      updateCommunicationPolicy({
                        rateCardInr: { ...policy.rateCardInr, smsUnit: Math.max(0, Number(e.target.value) || 0) },
                      })
                    }
                    className="w-full px-2 py-1.5 border border-slate-200 rounded font-mono-tabular"
                  />
                </div>
                <div>
                  <label htmlFor="rate-wa-svc" className="block text-[11px] text-slate-500">24h Service Win</label>
                  <input
                    id="rate-wa-svc"
                    type="number"
                    disabled
                    value={0}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50 font-mono-tabular text-emerald-700"
                  />
                </div>
              </div>
            </div>

            {/* Hard Governance Guarantees */}
            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
              <p className="font-semibold text-slate-900">Locked Governance &amp; Policy Guarantees:</p>
              <p>• Emergency &amp; safety broadcasts are never suppressed for budget savings.</p>
              <p>• Official WhatsApp Business Platform API only — unofficial automation, scraping, and multi-account fee evasion are blocked at both UI and server API layers.</p>
              <p>• Guardian opt-outs (including STOP replies) take effect immediately.</p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: 24-Hour Self-Service & Guardian Consent */}
      {tab === 'self_service' && <CommunicationSelfServiceAndConsent store={store} />}

      {/* Tab 5: Bilingual Notice Board (Preserved + Cost-Aware Routing Guidance) */}
      {tab === 'notices' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form onSubmit={handlePublishNotice} className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <Megaphone className="w-4 h-4 text-[#1557C0]" />
              <h3 className="text-base font-semibold text-slate-900">Publish Bilingual School Notice</h3>
            </div>
            <input type="text" aria-label="Notice title in English" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder="Notice Title (English) *" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
            <input type="text" aria-label="Notice title in Hindi" value={titleHi} onChange={(e) => setTitleHi(e.target.value)} placeholder="सूचना शीर्षक (हिन्दी)" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <textarea rows={3} aria-label="Notice body in English" value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} placeholder="Notice details in English *" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
            <textarea rows={3} aria-label="Notice body in Hindi" value={bodyHi} onChange={(e) => setBodyHi(e.target.value)} placeholder="हिन्दी में विवरण लिखें" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <div className="grid grid-cols-2 gap-3">
              <select aria-label="Notice audience" value={audience} onChange={(e) => setAudience(e.target.value as SchoolNotice['audience'])} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                <option value="all">All (Parents &amp; Staff)</option>
                <option value="guardians">Guardians Only</option>
                <option value="teachers">Teachers Only</option>
              </select>
              <select aria-label="Notice priority" value={priority} onChange={(e) => setPriority(e.target.value as SchoolNotice['priority'])} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                <option value="normal">Normal (Portal/Push · ₹0)</option>
                <option value="important">Important (Selective WA/SMS)</option>
                <option value="emergency">Emergency (Primary + Secondary)</option>
              </select>
            </div>
            <p className="text-[11px] text-slate-500">
              {priority === 'normal'
                ? 'Normal notices publish to Parent Portal, Free Browser Push, and Printable Circulars (no WhatsApp fee).'
                : priority === 'emergency'
                  ? 'Emergency notices override budget caps and immediately notify both Primary & Secondary guardians.'
                  : 'Important notices route selectively to Primary guardians using free Push first, then official WhatsApp/SMS.'}
            </p>
            <button type="submit" disabled={!can('manage_notices')} className="w-full py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50">
              Publish &amp; Route Cost-Optimised Alerts
            </button>
          </form>

          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            <div className="px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">Active School Circulars</h3>
            </div>
            {state.notices.map((n) => {
              const targetClasses = n.audience === 'class' && n.targetClass ? [n.targetClass] : ['ALL'];
              const readiness = summarizeClassWhatsappReadiness(state.students, targetClasses);
              const lastShare = state.manualShareLogs.find((l) => l.sourceEntityId === n.id);
              return (
                <div key={n.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {n.publishedAt} · Audience: {n.audience} · Priority:{' '}
                      <strong className={n.priority === 'emergency' ? 'text-red-700' : 'text-slate-700'}>
                        {n.priority.toUpperCase()}
                      </strong>
                      {lastShare && (
                        <span className="ml-2 text-emerald-700 font-semibold">
                          · Manually Shared ({new Date(lastShare.sharedAt).toLocaleDateString('en-IN')})
                        </span>
                      )}
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setShareDraft({
                            category: n.priority === 'normal' ? 'general_circular' : 'holiday_notice',
                            title: n.titleEn,
                            subtitle: `School Circular · ${n.publishedAt} · ${readiness.whatsappAvailableCount}/${readiness.totalParents} families on WhatsApp`,
                            targetClasses: readiness.targetClasses,
                            targetScope: 'class_group_or_manual',
                            recipientSummary: `${readiness.targetClasses.join(', ')} Parent Groups (${readiness.whatsappAvailableCount} WA · ${readiness.missingOrInvalidCount} offline)`,
                            recipientCountEstimate: readiness.totalParents,
                            whatsappAvailableCount: readiness.whatsappAvailableCount,
                            missingOrInvalidCount: readiness.missingOrInvalidCount,
                            sourceEntityId: n.id,
                            messageEn: formatNoticeShareMessage(n, state.config, 'en'),
                            messageHi: formatNoticeShareMessage(n, state.config, 'hi'),
                            defaultLanguage: store.language,
                            onPrintPdf: () => onPrint({ type: 'notice', notice: n }),
                            printButtonLabel: 'Print Circular PDF',
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 font-semibold"
                      >
                        <Share2 className="w-3.5 h-3.5" /> Share via WhatsApp (₹0)
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrint({ type: 'notice', notice: n })}
                        className="inline-flex items-center gap-1 text-[#1557C0] font-semibold hover:underline"
                      >
                        <Printer className="w-3.5 h-3.5" /> Printable Circular
                      </button>
                    </div>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{n.titleEn}</h4>
                  <p className="text-sm text-slate-700">{n.bodyEn}</p>
                  {n.titleHi && (
                    <div className="pt-2 border-t border-slate-100">
                      <p className="text-sm font-semibold text-slate-900">{n.titleHi}</p>
                      <p className="text-sm text-slate-700">{n.bodyHi}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ManualWhatsAppShareModal draft={shareDraft} store={store} onClose={() => setShareDraft(null)} />
    </div>
  );
}
