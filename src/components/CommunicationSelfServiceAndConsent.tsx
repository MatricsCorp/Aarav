import { useState } from 'react';
import { MessageSquare, ShieldCheck, UserCheck } from 'lucide-react';
import { getEffectiveConsent, isServiceWindowActive } from '../core/notificationEngine';
import type { SchoolStore } from '../state/useSchoolStore';
import type { GuardianChannel } from '../types/school';

interface Props {
  store: SchoolStore;
}

const QUICK_QUERIES = [
  { label: 'FEES / फ़ीस', value: 'FEES' },
  { label: 'ATTENDANCE / उपस्थिति', value: 'ATTENDANCE' },
  { label: 'HOMEWORK / होमवर्क', value: 'HOMEWORK' },
  { label: 'RESULTS / परिणाम', value: 'RESULTS' },
  { label: 'NOTICES / सूचना', value: 'NOTICES' },
  { label: 'STOP (Opt-Out)', value: 'STOP' },
  { label: 'START (Opt-In)', value: 'START' },
];

export function CommunicationSelfServiceAndConsent({ store }: Props) {
  const { state, submitSelfServiceQuery, updateGuardianPreferences } = store;

  // Distinct primary families (keep first student's family record and list all siblings)
  const familyMap = new Map<
    string,
    { guardianId: string; primaryStudent: (typeof state.students)[number]; children: (typeof state.students)[number][] }
  >();
  for (const s of state.students) {
    const existing = familyMap.get(s.guardianId);
    if (existing) {
      existing.children.push(s);
    } else {
      familyMap.set(s.guardianId, { guardianId: s.guardianId, primaryStudent: s, children: [s] });
    }
  }
  const families = Array.from(familyMap.values());

  const [phoneInput, setPhoneInput] = useState(families[0]?.primaryStudent.primaryPhone ?? '9826100101');
  const [queryText, setQueryText] = useState('FEES');
  const [submitting, setSubmitting] = useState(false);

  const handleSelfServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput.trim() || !queryText.trim()) return;
    setSubmitting(true);
    try {
      await submitSelfServiceQuery(phoneInput.trim(), queryText.trim());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Parent-Initiated Official 24-Hour WhatsApp Service Window */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <form
          onSubmit={(e) => void handleSelfServiceSubmit(e)}
          className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="border-b border-slate-100 pb-3 space-y-1">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#1557C0]" />
              Parent-Initiated Self-Service (24h Window · ₹0)
            </h3>
            <p className="text-xs text-slate-500">
              When parents message the school’s official WhatsApp number first, Meta’s 24-hour Customer Service Window lets the school reply with ₹0 Meta charges.
            </p>
          </div>

          <div>
            <label htmlFor="ss-guardian-phone" className="block text-xs font-medium text-slate-700 mb-1">
              Registered Primary Guardian Phone
            </label>
            <select
              id="ss-guardian-phone"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white font-mono-tabular"
            >
              {families.map((fam) => (
                <option key={fam.guardianId} value={fam.primaryStudent.primaryPhone}>
                  {fam.primaryStudent.primaryGuardianName} — {fam.primaryStudent.primaryPhone} ({fam.children.length} child
                  {fam.children.length > 1 ? 'ren' : ''})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ss-query-input" className="block text-xs font-medium text-slate-700">
              Parent WhatsApp Message (Hindi or English)
            </label>
            <input
              id="ss-query-input"
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g. FEES, ATTENDANCE, HOMEWORK, RESULTS, NOTICES, STOP"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              required
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_QUERIES.map((q) => (
                <button
                  key={q.value}
                  type="button"
                  onClick={() => setQueryText(q.value)}
                  className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg disabled:opacity-50"
          >
            {submitting ? 'Resolving in 24h Service Window…' : 'Simulate Parent Self-Service Query (₹0.00)'}
          </button>

          <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
            <p className="font-semibold text-slate-700">Official Webhook Endpoint:</p>
            <p className="font-mono-tabular text-slate-600 break-all">POST /api/whatsapp/webhook (HMAC X-Hub-Signature-256 verified)</p>
            <p>Strictly scoped to the verified phone’s own children; never exposes draft results or other families.</p>
          </div>
        </form>

        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Recent 24h Service Window Exchanges</h3>
              <p className="text-xs text-slate-500">All replies billed at ₹0.00 Meta charge inside the official parent-initiated window.</p>
            </div>
            <span className="text-xs font-mono-tabular font-semibold text-emerald-700">
              {state.selfServiceLogs.length} logged
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
            {state.selfServiceLogs.map((log) => (
              <div key={log.id} className="p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500">
                  <span>
                    <strong className="text-slate-900">{log.guardianName}</strong> ({log.guardianPhone}) · Intent:{' '}
                    <span className="uppercase font-semibold text-[#1557C0]">{log.detectedIntent}</span>
                  </span>
                  <span className="font-mono-tabular text-emerald-700 font-semibold">
                    24h Service Window · ₹{log.metaChargeInr.toFixed(2)}
                  </span>
                </div>
                <p className="text-slate-600">
                  <span className="font-semibold text-slate-800">Parent:</span> “{log.queryText}”
                </p>
                <p className="text-slate-800 bg-slate-50 border border-slate-200/80 rounded-lg p-3 leading-relaxed">
                  {log.replyText}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Guardian Primary/Secondary Routing & Consent Registry */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#1557C0]" />
              Guardian Consent, Primary/Secondary Routing &amp; Opt-Out Registry
            </h3>
            <p className="text-xs text-slate-500">
              Routine alerts go only to the Primary Guardian. Optional Secondary Guardian receives Critical / Emergency alerts only.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-800 font-medium">
            <ShieldCheck className="w-4 h-4" /> Official Opt-In &amp; STOP Compliance Enforced
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {families.map((fam) => {
            const s = fam.primaryStudent;
            const consent = getEffectiveConsent(s);
            const windowActive = isServiceWindowActive(consent);
            return (
              <div key={fam.guardianId} className="p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 text-sm">{s.primaryGuardianName}</span>
                    <span className="font-mono-tabular text-slate-600">Primary: {s.primaryPhone}</span>
                    {s.secondaryPhone && (
                      <span className="font-mono-tabular text-slate-500">
                        · Secondary (Emergency only): {s.secondaryGuardianName || 'Family'} ({s.secondaryPhone})
                      </span>
                    )}
                    {windowActive && (
                      <span className="text-emerald-700 font-semibold">· 24h Service Window Active (₹0)</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Children: {fam.children.map((c) => `${c.fullName} (${c.className})`).join(', ')} · Tier:{' '}
                    <span className="uppercase font-medium text-slate-700">{s.guardianTier.replace('_', ' ')}</span>
                    {s.guardianEmail ? ` · Email: ${s.guardianEmail}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={consent.whatsappOptIn}
                      onChange={(e) =>
                        updateGuardianPreferences(fam.guardianId, {
                          consentPatch: { whatsappOptIn: e.target.checked },
                        })
                      }
                      className="rounded border-slate-300"
                    />
                    WhatsApp Opt-In
                  </label>

                  <label className="inline-flex items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={consent.smsOptIn}
                      onChange={(e) =>
                        updateGuardianPreferences(fam.guardianId, {
                          consentPatch: { smsOptIn: e.target.checked },
                        })
                      }
                      className="rounded border-slate-300"
                    />
                    SMS
                  </label>

                  <label className="inline-flex items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(s.browserPushEnabled && consent.pushOptIn)}
                      onChange={(e) =>
                        updateGuardianPreferences(fam.guardianId, {
                          browserPushEnabled: e.target.checked,
                          consentPatch: { pushOptIn: e.target.checked },
                        })
                      }
                      className="rounded border-slate-300"
                    />
                    Free Push
                  </label>

                  <select
                    aria-label={`Preferred channel for ${s.primaryGuardianName}`}
                    value={s.preferredChannel}
                    onChange={(e) =>
                      updateGuardianPreferences(fam.guardianId, {
                        preferredChannel: e.target.value as GuardianChannel,
                      })
                    }
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="app">Parent Portal / Push</option>
                    <option value="whatsapp">WhatsApp (Selective)</option>
                    <option value="sms">SMS (Offline)</option>
                    <option value="call">Office Call</option>
                    <option value="print">Printed Notice</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
