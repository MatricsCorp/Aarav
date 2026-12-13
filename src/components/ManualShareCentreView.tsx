import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  Info,
  Megaphone,
  PhoneOff,
  Printer,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  buildWhatsAppShareUrl,
  formatHomeworkShareMessage,
  formatNoticeShareMessage,
  formatTimetableShareMessage,
  HYBRID_ACTIVITY_MATRIX,
  MANUAL_SHARE_GOVERNANCE_RULES,
  MANUAL_VS_API_COMPARISON,
  summarizeClassWhatsappReadiness,
} from '../core/manualShareEngine';
import type { SchoolStore } from '../state/useSchoolStore';
import type { Language, ManualShareCategory } from '../types/school';

interface Props {
  store: SchoolStore;
}

interface SelectableCommunicationItem {
  id: string;
  sourceEntityId?: string;
  category: ManualShareCategory;
  title: string;
  meta: string;
  status: 'Ready' | 'Draft' | 'Shared';
  lastSharedNote?: string;
  messageEn: string;
  messageHi: string;
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', 'true');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function ManualShareCentreView({ store }: Props) {
  const { state, recordManualShareLog, notify } = store;

  // Classes that have enrolled students first, plus all configured classes
  const activeClassNames = useMemo(() => {
    const set = new Set<string>();
    for (const s of state.students) {
      if (s.status === 'active' || s.status === 'admitted') set.add(s.className);
    }
    return state.config.classes.filter((c) => set.has(c));
  }, [state.students, state.config.classes]);

  const [selectedClasses, setSelectedClasses] = useState<string[]>(['Class 5']);
  const [shareLanguage, setShareLanguage] = useState<Language>('en');
  const [selectedCommId, setSelectedCommId] = useState<string>('hw-first');
  const [customTitle, setCustomTitle] = useState('Class 5 – Holiday & Diary Reminder');
  const [customCategory, setCustomCategory] = useState<ManualShareCategory>('holiday_notice');
  const [customBody, setCustomBody] = useState(
    `📋 *School Update* — ${state.config.schoolName}\nDear Parents, please note the updated schedule and check your child's school diary today.`
  );
  const [editedMessage, setEditedMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isAllClasses = selectedClasses.length === 0 || selectedClasses.includes('ALL');

  const toggleClassSelection = (cls: string) => {
    setEditedMessage(null);
    if (cls === 'ALL') {
      setSelectedClasses(['ALL']);
      return;
    }
    setSelectedClasses((prev) => {
      const withoutAll = prev.filter((c) => c !== 'ALL');
      if (withoutAll.includes(cls)) {
        const next = withoutAll.filter((c) => c !== cls);
        return next.length === 0 ? ['ALL'] : next;
      }
      return [...withoutAll, cls];
    });
  };

  const readiness = useMemo(
    () => summarizeClassWhatsappReadiness(state.students, selectedClasses),
    [state.students, selectedClasses]
  );

  const scopeLabel = isAllClasses ? 'All Classes' : selectedClasses.join(', ');

  // Build selectable communications for the chosen class(es)
  const communications = useMemo<SelectableCommunicationItem[]>(() => {
    const items: SelectableCommunicationItem[] = [];

    const findLastShare = (entityId?: string) =>
      entityId ? state.manualShareLogs.find((l) => l.sourceEntityId === entityId) : undefined;

    // 1. Homework items matching selected classes (or all if All Classes)
    const matchingHomework = state.homework.filter(
      (hw) => isAllClasses || selectedClasses.includes(hw.className)
    );
    matchingHomework.forEach((hw, idx) => {
      const last = findLastShare(hw.id);
      items.push({
        id: idx === 0 ? 'hw-first' : `hw-${hw.id}`,
        sourceEntityId: hw.id,
        category: 'homework',
        title: `Homework notice — ${hw.className} ${hw.subject}`,
        meta: `${hw.title} · Due ${hw.dueDate}`,
        status: last ? 'Shared' : 'Ready',
        lastSharedNote: last
          ? `Shared by ${last.sharedByName} (${new Date(last.sharedAt).toLocaleDateString('en-IN')})`
          : undefined,
        messageEn: formatHomeworkShareMessage(hw, state.config, 'en'),
        messageHi: formatHomeworkShareMessage(hw, state.config, 'hi'),
      });
    });

    // 2. Class Timetable / Exam Timetable
    const primaryClassForTT = isAllClasses ? 'ALL' : selectedClasses[0];
    const ttEntityId = `TT-${primaryClassForTT}`;
    const lastTT = findLastShare(ttEntityId);
    const hasSlots = state.timetable.some(
      (slot) => primaryClassForTT === 'ALL' || slot.className === primaryClassForTT
    );
    items.push({
      id: 'exam-timetable',
      sourceEntityId: ttEntityId,
      category: 'exam_timetable',
      title: `Exam & Class Timetable — ${scopeLabel}`,
      meta: hasSlots ? 'Prepared from school timetable schedule' : 'Draft template — add dates before sharing',
      status: lastTT ? 'Shared' : hasSlots ? 'Ready' : 'Draft',
      lastSharedNote: lastTT
        ? `Shared by ${lastTT.sharedByName} (${new Date(lastTT.sharedAt).toLocaleDateString('en-IN')})`
        : undefined,
      messageEn: formatTimetableShareMessage(state.timetable, primaryClassForTT, state.config, 'en'),
      messageHi: formatTimetableShareMessage(state.timetable, primaryClassForTT, state.config, 'hi'),
    });

    // 3. Active School Circulars & Notices
    state.notices.forEach((notice) => {
      const last = findLastShare(notice.id);
      items.push({
        id: `notice-${notice.id}`,
        sourceEntityId: notice.id,
        category: notice.priority === 'normal' ? 'general_circular' : 'holiday_notice',
        title: notice.titleEn,
        meta: `Published ${notice.publishedAt} · ${notice.priority.toUpperCase()}`,
        status: last ? 'Shared' : 'Ready',
        lastSharedNote: last
          ? `Shared by ${last.sharedByName} (${new Date(last.sharedAt).toLocaleDateString('en-IN')})`
          : undefined,
        messageEn: formatNoticeShareMessage(notice, state.config, 'en'),
        messageHi: formatNoticeShareMessage(notice, state.config, 'hi'),
      });
    });

    // 4. Upcoming Holiday Template
    const nextHoliday = state.config.holidays[0];
    if (nextHoliday) {
      items.push({
        id: 'tpl-holiday',
        sourceEntityId: `HOL-${nextHoliday.date}`,
        category: 'holiday_notice',
        title: `Holiday Notice — ${nextHoliday.nameEn}`,
        meta: `${nextHoliday.date} · Draft template ready to customise`,
        status: findLastShare(`HOL-${nextHoliday.date}`) ? 'Shared' : 'Draft',
        messageEn: `🎉 *Holiday Notice* — ${state.config.schoolName}\nDear Parents (${scopeLabel}), the school will remain closed on *${nextHoliday.date}* on account of *${nextHoliday.nameEn}*. Classes will resume on the next working day.`,
        messageHi: `🎉 *अवकाश सूचना (Holiday)* — ${state.config.schoolNameHi}\nप्रिय अभिभावक (${scopeLabel}), *${nextHoliday.nameHi}* के अवसर पर दिनांक *${nextHoliday.date}* को विद्यालय बंद रहेगा। अगले कार्यदिवस पर कक्षाएँ नियमित समय पर लगेंगी।`,
      });
    }

    // 5. Event Photos & Admission Campaign (with consent note)
    items.push({
      id: 'tpl-admission',
      sourceEntityId: 'TPL-ADMISSION-2026',
      category: 'admission_campaign',
      title: `Admission Enquiry Notice (${state.config.activeSession})`,
      meta: 'Manual share avoids ₹0.88/msg Marketing API fee · Respect consent',
      status: findLastShare('TPL-ADMISSION-2026') ? 'Shared' : 'Draft',
      messageEn: `🏫 *Admissions Open (${state.config.activeSession})* — ${state.config.schoolName}, ${state.config.location}\nNursery to Class 8. Visit the school office during working hours or contact ${state.config.phone}. (Shared manually respecting parent consent.)`,
      messageHi: `🏫 *प्रवेश प्रारंभ (${state.config.activeSession})* — ${state.config.schoolNameHi}, ${state.config.locationHi}\nनर्सरी से कक्षा 8 तक प्रवेश जारी। विद्यालय कार्यालय में संपर्क करें: ${state.config.phone}।`,
    });

    // 6. Custom Message option
    items.push({
      id: 'custom-message',
      category: customCategory,
      title: 'Custom Class Message / Event Update',
      meta: 'Compose a custom bilingual notice to share manually',
      status: 'Draft',
      messageEn: customBody,
      messageHi: customBody,
    });

    return items;
  }, [
    state.homework,
    state.notices,
    state.timetable,
    state.config,
    state.manualShareLogs,
    isAllClasses,
    selectedClasses,
    scopeLabel,
    customCategory,
    customBody,
  ]);

  const activeComm =
    communications.find((c) => c.id === selectedCommId) ?? communications[0];

  const baseMessage =
    activeComm.id === 'custom-message'
      ? customBody
      : shareLanguage === 'hi'
        ? activeComm.messageHi
        : activeComm.messageEn;

  const finalMessage = editedMessage !== null ? editedMessage : baseMessage;
  const classShareUrl = buildWhatsAppShareUrl(finalMessage);

  const handleSelectComm = (id: string) => {
    setSelectedCommId(id);
    setEditedMessage(null);
    setCopied(false);
  };

  const handleCopyClassMessage = async () => {
    const ok = await copyTextSafely(finalMessage);
    if (ok) {
      setCopied(true);
      notify('info', 'Class message copied. Paste into your WhatsApp class group or contact chat.');
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      notify('error', 'Unable to copy automatically — please copy from the message box.');
    }
  };

  const handleMarkClassMessageShared = () => {
    if (!finalMessage.trim()) {
      notify('error', 'Message text cannot be empty before marking as shared.');
      return;
    }
    recordManualShareLog({
      category: activeComm.id === 'custom-message' ? customCategory : activeComm.category,
      title: activeComm.id === 'custom-message' ? customTitle.trim() || 'Custom Class Message' : activeComm.title,
      targetClasses: isAllClasses ? ['All Classes'] : selectedClasses,
      targetScope: 'class_group_or_manual',
      recipientSummary: `${scopeLabel} (${readiness.whatsappAvailableCount} WhatsApp available · ${readiness.missingOrInvalidCount} offline/missing)`,
      recipientCountEstimate: readiness.totalParents,
      whatsappAvailableCount: readiness.whatsappAvailableCount,
      missingOrInvalidCount: readiness.missingOrInvalidCount,
      language: shareLanguage,
      messagePreview: finalMessage.slice(0, 240),
      sourceEntityId: activeComm.sourceEntityId,
    });
  };

  const totalManualShares = state.manualShareLogs.length;

  return (
    <div className="space-y-6">
      {/* Hybrid Strategy Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <Share2 className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">
              Manual WhatsApp Share Centre — Hybrid Zero-Fee Routine Desk
            </h2>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              ₹0 Meta API Charge
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Route <strong>80–90% of routine school messages</strong> (homework, holiday circulars, exam timetables, event updates, receipts) through staff-assisted manual WhatsApp sharing + Parent Portal + printed slips. Reserve the paid Official WhatsApp Business API strictly for the <strong>10–20% critical &amp; emergency alerts</strong>.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 pt-3 lg:pt-0 lg:pl-5">
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">Logged Manual Shares</p>
            <p className="text-2xl font-bold font-mono-tabular text-slate-900">{totalManualShares}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">Meta API Cost</p>
            <p className="text-2xl font-bold font-mono-tabular text-emerald-700">₹0.00</p>
          </div>
        </div>
      </div>

      {/* Class Selector + Readiness KPIs */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {scopeLabel} — Communication Centre
            </h3>
            <p className="text-xs text-slate-500">
              Select one class, multiple classes, or all classes to verify parent WhatsApp availability before sharing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select classes for manual WhatsApp sharing">
            <button
              type="button"
              onClick={() => toggleClassSelection('ALL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                isAllClasses
                  ? 'bg-[#1557C0] text-white border-[#1557C0]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Classes
            </button>
            {activeClassNames.map((cls) => {
              const active = !isAllClasses && selectedClasses.includes(cls);
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => toggleClassSelection(cls)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#1557C0] text-white border-[#1557C0]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cls}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 Readiness KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="class-readiness-kpis">
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium">Parents (Distinct Families)</span>
              <Users className="w-4 h-4 text-[#1557C0]" />
            </div>
            <p className="text-3xl font-bold font-mono-tabular text-slate-900 mt-1.5" data-testid="kpi-total-parents">
              {readiness.totalParents}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Covering {readiness.totalStudents} active student(s) in {scopeLabel}
            </p>
          </div>

          <div className="border border-emerald-200 rounded-xl p-4 bg-emerald-50/40">
            <div className="flex items-center justify-between text-xs text-emerald-800">
              <span className="font-medium">WhatsApp numbers available</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="text-3xl font-bold font-mono-tabular text-emerald-900 mt-1.5" data-testid="kpi-wa-available">
              {readiness.whatsappAvailableCount}
            </p>
            <p className="text-[11px] text-emerald-800 mt-1">
              Valid 10-digit mobile + WhatsApp active &amp; opted-in
            </p>
          </div>

          <div className="border border-amber-200 rounded-xl p-4 bg-amber-50/40">
            <div className="flex items-center justify-between text-xs text-amber-900">
              <span className="font-medium">Missing / invalid numbers</span>
              <PhoneOff className="w-4 h-4 text-amber-700" />
            </div>
            <p className="text-3xl font-bold font-mono-tabular text-amber-950 mt-1.5" data-testid="kpi-wa-missing">
              {readiness.missingOrInvalidCount}
            </p>
            <p className="text-[11px] text-amber-900 mt-1">
              Requires printed diary slip, DLT SMS, or office call
            </p>
          </div>
        </div>

        {/* Main Workspace: Select Communication (Left) + Preview & Share Actions (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-1">
          {/* Left: Select Communication */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Select Communication
              </h4>
              <span className="text-[11px] text-slate-500">{communications.length} items</span>
            </div>

            <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
              {communications.map((item) => {
                const isSelected = activeComm.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectComm(item.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-[#1557C0] bg-blue-50/40 ring-1 ring-[#1557C0]/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 leading-snug">
                        {item.title}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded shrink-0 ${
                          item.status === 'Shared'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.status === 'Ready'
                              ? 'bg-blue-100 text-[#1557C0]'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.meta}</p>
                    {item.lastSharedNote && (
                      <p className="text-[11px] text-emerald-700 font-medium mt-1">
                        {item.lastSharedNote}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Composer, Preview, Copy, Open WhatsApp, Mark as Shared */}
          <div className="lg:col-span-7 border border-slate-200 rounded-xl p-4 sm:p-5 bg-slate-50/40 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Prepared WhatsApp Message
                </p>
                <h4 className="text-sm font-bold text-slate-900 mt-0.5">{activeComm.title}</h4>
              </div>
              <div className="inline-flex items-center p-0.5 bg-slate-200/80 rounded-md">
                <button
                  type="button"
                  onClick={() => {
                    setShareLanguage('en');
                    setEditedMessage(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded ${
                    shareLanguage === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShareLanguage('hi');
                    setEditedMessage(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded ${
                    shareLanguage === 'hi' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  हिन्दी
                </button>
              </div>
            </div>

            {activeComm.id === 'custom-message' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="custom-share-title" className="block text-xs font-medium text-slate-700 mb-1">
                    Notice Title
                  </label>
                  <input
                    id="custom-share-title"
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="custom-share-cat" className="block text-xs font-medium text-slate-700 mb-1">
                    Activity Category
                  </label>
                  <select
                    id="custom-share-cat"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as ManualShareCategory)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="holiday_notice">Holiday Notice</option>
                    <option value="homework">Homework</option>
                    <option value="classwork_digest">Classwork / Daily Digest</option>
                    <option value="exam_timetable">Exam Timetable</option>
                    <option value="general_circular">General Circular</option>
                    <option value="event_photos">School Event Photos Update</option>
                    <option value="admission_campaign">Admission Campaign (Opt-in)</option>
                    <option value="fee_reminder">Gentle Fee Reminder</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="class-wa-message-box" className="sr-only">
                Message text to share on WhatsApp
              </label>
              <textarea
                id="class-wa-message-box"
                rows={7}
                value={finalMessage}
                onChange={(e) => {
                  if (activeComm.id === 'custom-message') {
                    setCustomBody(e.target.value);
                  }
                  setEditedMessage(e.target.value);
                }}
                className="w-full px-3.5 py-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1557C0]/20 focus:border-[#1557C0]"
              />
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyClassMessage()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied Class Message' : 'Copy class message'}
              </button>

              <a
                href={classShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="open-whatsapp-sharing-link"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
              >
                <ExternalLink className="w-4 h-4" />
                Open WhatsApp sharing
              </a>

              <button
                type="button"
                onClick={handleMarkClassMessageShared}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg sm:ml-auto"
              >
                <CheckCircle2 className="w-4 h-4" />
                Mark as Shared
              </button>
            </div>

            {/* Honest Limitation Note */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 text-[11px] text-amber-950 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Important Limitation:</strong> Normal WhatsApp share links cannot reliably preselect dozens of individual parents (e.g., 42 recipients). The teacher selects recipients inside WhatsApp — for larger classes, post to an existing <strong>Class Parent Group</strong> (with consent &amp; admin-only privacy safeguards). The application does not auto-send or track WhatsApp delivery/read receipts.
              </p>
            </div>
          </div>
        </div>

        {/* Two-Column Family Directory: Individual WhatsApp Direct Links + Offline/Missing Fallback List */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          {/* Individual Opted-In Parents */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-emerald-50/50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-700" />
                <h4 className="text-xs font-bold text-slate-900">
                  Individual Parent Direct Share ({readiness.availableFamilies.length})
                </h4>
              </div>
              <span className="text-[11px] text-emerald-800 font-medium">1-click wa.me chat · ₹0</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {readiness.availableFamilies.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">No opted-in WhatsApp parent numbers in this selection.</p>
              ) : (
                readiness.availableFamilies.map((fam) => (
                  <div key={fam.guardianId} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{fam.guardianName}</p>
                      <p className="text-slate-500 truncate">
                        {fam.studentNames.join(', ')} ({fam.classes.join(', ')}) ·{' '}
                        <span className="font-mono-tabular">{fam.phone}</span>
                      </p>
                    </div>
                    <a
                      href={buildWhatsAppShareUrl(finalMessage, fam.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" /> Chat
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Missing / Non-WhatsApp / Opted-Out Offline Follow-up */}
          <div className="border border-amber-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-amber-50/60 border-b border-amber-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <h4 className="text-xs font-bold text-amber-950">
                  Missing / Offline / Opted-Out Families ({readiness.missingFamilies.length})
                </h4>
              </div>
              <span className="text-[11px] text-amber-900 font-medium">Diary / Print / SMS / Call</span>
            </div>
            <div className="divide-y divide-amber-100 max-h-56 overflow-y-auto bg-white">
              {readiness.missingFamilies.length === 0 ? (
                <p className="p-4 text-xs text-emerald-700">
                  All families in {scopeLabel} have valid, opted-in WhatsApp numbers.
                </p>
              ) : (
                readiness.missingFamilies.map((fam) => (
                  <div key={fam.guardianId} className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {fam.guardianName}{' '}
                        <span className="font-normal text-slate-500">({fam.studentNames.join(', ')})</span>
                      </p>
                      <p className="text-[11px] text-amber-900 mt-0.5">{fam.issueReason}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase bg-amber-50 text-amber-900 border border-amber-200 rounded shrink-0">
                      <Printer className="w-3 h-3" /> {fam.preferredChannel}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Manual Share History Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden" data-testid="manual-share-history">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#1557C0]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Manual WhatsApp Share Log ({state.manualShareLogs.length})
              </h3>
              <p className="text-xs text-slate-500">
                Records staff member, role, target class, and timestamp when marked as shared. Does not claim delivery or read receipts.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-tabular font-semibold text-emerald-700">
            Total API Spend: ₹0.00
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {state.manualShareLogs.map((log) => (
            <div key={log.id} className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
              <div className="space-y-1 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">{log.title}</span>
                  <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {log.category.replace('_', ' ')}
                  </span>
                  <span className="text-emerald-800 font-semibold">₹0 API</span>
                </div>
                <p className="text-slate-600 line-clamp-2">{log.messagePreview}</p>
                <p className="text-[11px] text-slate-500">
                  Target: <strong className="text-slate-700">{log.recipientSummary}</strong> ·{' '}
                  <span className="italic">Manual share logged (WhatsApp delivery/read not tracked)</span>
                </p>
              </div>
              <div className="md:text-right shrink-0 space-y-0.5">
                <p className="font-semibold text-slate-900">
                  {log.sharedByName}{' '}
                  <span className="text-[11px] font-normal text-slate-500">({log.sharedByRole.replace('_', ' ')})</span>
                </p>
                <p className="font-mono-tabular text-[11px] text-slate-500">
                  {new Date(log.sharedAt).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Hybrid Activity Policy Matrix & Manual vs Business API Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Hybrid Activity Matrix */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#1557C0]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Hybrid School Communication Policy (Manual vs. Official API)
              </h3>
              <p className="text-xs text-slate-500">
                Recommended channel per school activity to eliminate unnecessary API spend while keeping safety alerts instant.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">School Activity</th>
                  <th className="px-4 py-2.5 font-semibold">Recommended Method</th>
                  <th className="px-4 py-2.5 font-semibold">Operational Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {HYBRID_ACTIVITY_MATRIX.map((row) => (
                  <tr key={row.activity} className="hover:bg-slate-50/50">
                    <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">{row.activity}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                          row.tier === 'automated_api_critical'
                            ? 'bg-red-50 text-red-800 border border-red-200'
                            : row.tier === 'hybrid_selective'
                              ? 'bg-blue-50 text-[#1557C0] border border-blue-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {row.recommendedMethod}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{row.rationale}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Manual vs Business API Comparison + Governance Rules */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900">Manual Sharing vs. Business API</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Feature</th>
                    <th className="px-3.5 py-2.5 font-semibold text-emerald-800">Manual WhatsApp</th>
                    <th className="px-3.5 py-2.5 font-semibold text-[#1557C0]">Business API</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MANUAL_VS_API_COMPARISON.map((row) => (
                    <tr key={row.feature}>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900">{row.feature}</td>
                      <td className="px-3.5 py-2.5 text-slate-700">{row.manualWhatsapp}</td>
                      <td className="px-3.5 py-2.5 text-slate-700">{row.businessApi}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1557C0]" />
              <h3 className="text-sm font-bold text-slate-900">School Account &amp; Data Protection SOP</h3>
            </div>
            <ul className="space-y-2 text-xs text-slate-600">
              {MANUAL_SHARE_GOVERNANCE_RULES.map((rule) => (
                <li key={rule} className="flex items-start gap-2">
                  <span className="text-emerald-700 font-bold mt-0.5">•</span>
                  <span className="leading-relaxed">{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
