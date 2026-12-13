import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Calendar, Check, Clock, Share2, WifiOff } from 'lucide-react';
import {
  formatHomeworkShareMessage,
  formatTimetableShareMessage,
  summarizeClassWhatsappReadiness,
} from '../core/manualShareEngine';
import { detectTimetableConflicts, makeAttendanceId } from '../core/schoolEngine';
import { t } from '../data/i18n';
import { TODAY_ISO } from '../data/seedData';
import type { SchoolStore } from '../state/useSchoolStore';
import type { AttendanceStatus } from '../types/school';
import { type ManualShareDraft, ManualWhatsAppShareModal } from './ManualWhatsAppShareModal';

interface Props {
  store: SchoolStore;
}

const STATUS_OPTIONS: { value: AttendanceStatus; short: string; labelEn: string; labelHi: string; activeClass: string }[] = [
  { value: 'present', short: 'P', labelEn: 'Present', labelHi: 'उपस्थित', activeClass: 'bg-emerald-700 text-white border-emerald-700' },
  { value: 'absent', short: 'A', labelEn: 'Absent', labelHi: 'अनुपस्थित', activeClass: 'bg-red-700 text-white border-red-700' },
  { value: 'leave', short: 'L', labelEn: 'Leave', labelHi: 'अवकाश', activeClass: 'bg-amber-600 text-white border-amber-600' },
  { value: 'late', short: 'Lt', labelEn: 'Late', labelHi: 'विलंब', activeClass: 'bg-sky-700 text-white border-sky-700' },
];

export function AcademicsAttendanceView({ store }: Props) {
  const {
    state,
    language,
    can,
    effectivelyOnline,
    saveClassAttendance,
    reviewLeaveRequest,
    addHomework,
    addTimetableSlot,
  } = store;

  const [tab, setTab] = useState<'attendance' | 'homework' | 'timetable'>('attendance');
  const [selectedClass, setSelectedClass] = useState('Class 5');
  const [selectedDate, setSelectedDate] = useState(TODAY_ISO);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [shareDraft, setShareDraft] = useState<ManualShareDraft | null>(null);

  // Homework form
  const [hwClass, setHwClass] = useState('Class 5');
  const [hwSubject, setHwSubject] = useState('Mathematics');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwClasswork, setHwClasswork] = useState('');
  const [hwPhysicalDiary, setHwPhysicalDiary] = useState(true);

  // Timetable form
  const [ttDay, setTtDay] = useState<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday'>('Monday');
  const [ttPeriod, setTtPeriod] = useState(1);
  const [ttClass, setTtClass] = useState('Class 5');
  const [ttSubject, setTtSubject] = useState('Science');
  const [ttTeacher, setTtTeacher] = useState('Rajesh Shukla');
  const [ttRoom, setTtRoom] = useState('Room 5');

  const classStudents = useMemo(
    () => state.students.filter((s) => s.className === selectedClass && (s.status === 'active' || s.status === 'admitted')),
    [state.students, selectedClass]
  );

  // Load existing saved statuses or default to 'present' for quick 2-minute rural teacher entry
  useEffect(() => {
    const next: Record<string, AttendanceStatus> = {};
    for (const s of classStudents) {
      const existing = state.attendance.find((a) => a.id === makeAttendanceId(s.studentId, selectedDate));
      next[s.studentId] = existing?.status ?? 'present';
    }
    setDraftStatuses(next);
  }, [classStudents, selectedDate, state.attendance]);

  const holidayMatch = state.config.holidays.find((h) => h.date === selectedDate);
  const timetableConflicts = useMemo(() => detectTimetableConflicts(state.timetable), [state.timetable]);

  const handleSaveAttendance = () => {
    const entries = classStudents.map((s) => ({
      studentId: s.studentId,
      status: draftStatuses[s.studentId] ?? 'present',
    }));
    saveClassAttendance(selectedDate, entries);
  };

  const handlePublishHomework = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    addHomework({
      date: TODAY_ISO,
      dueDate: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
      className: hwClass,
      section: 'A',
      subject: hwSubject,
      title: hwTitle.trim(),
      description: hwDesc.trim() || 'Complete neatly in notebook.',
      classworkNote: hwClasswork.trim() || 'Reviewed in class.',
      teacherName: store.actorName,
      physicalDiarySent: hwPhysicalDiary,
    });
    setHwTitle('');
    setHwDesc('');
    setHwClasswork('');
  };

  const handleAddTimetable = (e: React.FormEvent) => {
    e.preventDefault();
    addTimetableSlot({
      day: ttDay,
      period: ttPeriod,
      timeLabel: `${8 + ttPeriod}:00 - ${8 + ttPeriod}:40`,
      className: ttClass,
      section: 'A',
      subject: ttSubject,
      teacherName: ttTeacher,
      room: ttRoom,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('attendance')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'attendance' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'hi' ? 'दैनिक उपस्थिति' : 'Daily Attendance'}
          </button>
          <button
            type="button"
            onClick={() => setTab('homework')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'homework' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'hi' ? 'होमवर्क एवं डायरी' : 'Homework & Diary'}
          </button>
          <button
            type="button"
            onClick={() => setTab('timetable')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'timetable' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'hi' ? 'समय-सारणी' : 'Timetable'}
          </button>
        </div>

        {!effectivelyOnline && (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
            <WifiOff className="w-3.5 h-3.5" />
            Offline Safe Mode — Attendance drafts will sync automatically once internet returns
          </div>
        )}
      </div>

      {tab === 'attendance' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Select class for attendance"
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="px-3 py-2 text-sm font-medium border border-slate-200 rounded-lg bg-white min-h-[44px]"
                >
                  {state.config.classes.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input
                  type="date"
                  aria-label="Select attendance date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular min-h-[44px]"
                />
              </div>
              <button
                type="button"
                disabled={!can('mark_attendance') || classStudents.length === 0}
                onClick={handleSaveAttendance}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50 transition-colors min-h-[44px]"
              >
                <Check className="w-4 h-4" />
                {language === 'hi' ? 'उपस्थिति सहेजें' : 'Save Attendance'}
              </button>
            </div>

            {holidayMatch && (
              <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
                Holiday Calendar Alert: <strong>{holidayMatch.nameEn}</strong> ({holidayMatch.nameHi})
              </div>
            )}

            <div className="divide-y divide-slate-100">
              {classStudents.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No active students enrolled in {selectedClass}. Select Class 5, Class 3, Class 8, or Nursery.
                </div>
              ) : (
                classStudents.map((s) => {
                  const alreadyMarked = state.attendance.find((a) => a.id === makeAttendanceId(s.studentId, selectedDate));
                  const currentStatus = draftStatuses[s.studentId] ?? 'present';
                  return (
                    <div key={s.studentId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {s.rollNumber}. {s.fullName}
                        </p>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono-tabular">{s.studentId}</span> · Guardian: {s.primaryGuardianName} ({s.preferredChannel.toUpperCase()})
                          {alreadyMarked ? ` · Saved (${alreadyMarked.synced ? 'Synced' : 'Offline Draft'})` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {STATUS_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setDraftStatuses((prev) => ({ ...prev, [s.studentId]: opt.value }))}
                            aria-label={`Mark ${s.fullName} as ${opt.labelEn}`}
                            className={`px-3.5 py-2 text-xs font-semibold border rounded-lg transition-colors min-h-[44px] min-w-[48px] ${
                              currentStatus === opt.value
                                ? opt.activeClass
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {language === 'hi' ? opt.labelHi : opt.labelEn}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-600">
              Duplicate attendance for the same student and date is blocked automatically unless user holds Correction authority. Marking Absent automatically queues a bilingual guardian alert.
            </div>
          </div>

          {/* Pending Student & Staff Leave Requests */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#1557C0]" />
              <h3 className="text-base font-semibold text-slate-900">Leave Applications</h3>
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {state.leaveRequests.map((lv) => (
                <div key={lv.id} className="p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-900">{lv.applicantName}</span>
                    <span className="capitalize text-slate-500">{lv.status}</span>
                  </div>
                  <p className="text-slate-600">{lv.classOrDept} · {lv.fromDate} to {lv.toDate}</p>
                  <p className="text-slate-700">{lv.reason}</p>
                  {lv.status === 'pending' && can('mark_attendance') && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => reviewLeaveRequest(lv.id, 'approved')}
                        className="px-3 py-1.5 font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewLeaveRequest(lv.id, 'rejected')}
                        className="px-3 py-1.5 font-semibold text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'homework' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handlePublishHomework} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <BookOpen className="w-4 h-4 text-[#1557C0]" />
              <h3 className="text-base font-semibold text-slate-900">Assign Homework &amp; Digital Diary</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select aria-label="Homework class" value={hwClass} onChange={(e) => setHwClass(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                {state.config.classes.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input type="text" aria-label="Homework subject" value={hwSubject} onChange={(e) => setHwSubject(e.target.value)} placeholder="Subject" className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            </div>
            <input type="text" aria-label="Homework title" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} placeholder="Homework Title (English / हिन्दी)" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
            <textarea rows={3} aria-label="Homework instructions" value={hwDesc} onChange={(e) => setHwDesc(e.target.value)} placeholder="Clear instructions for student and guardian..." className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <input type="text" aria-label="Classwork summary" value={hwClasswork} onChange={(e) => setHwClasswork(e.target.value)} placeholder="Today's classwork summary" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={hwPhysicalDiary} onChange={(e) => setHwPhysicalDiary(e.target.checked)} />
              Also written in students&apos; physical school diary (for non-digital families)
            </label>
            <button type="submit" disabled={!can('manage_academics')} className="w-full py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50">
              Publish Homework
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            <div className="px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">Active Digital &amp; Physical Diary Feed</h3>
            </div>
            {state.homework.map((hw) => {
              const readiness = summarizeClassWhatsappReadiness(state.students, [hw.className]);
              const lastShare = state.manualShareLogs.find((l) => l.sourceEntityId === hw.id);
              return (
                <div key={hw.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#1557C0]">{hw.className}-{hw.section} · {hw.subject}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span>Due: <span className="font-mono-tabular">{hw.dueDate}</span> · {hw.physicalDiarySent ? 'Physical Diary Synced' : 'Digital Only'}</span>
                      {lastShare && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                          Shared ({new Date(lastShare.sharedAt).toLocaleDateString('en-IN')})
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{hw.title}</p>
                  <p className="text-sm text-slate-700">{hw.description}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <p className="text-xs text-slate-500">Classwork: {hw.classworkNote} · By {hw.teacherName}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setShareDraft({
                          category: 'homework',
                          title: `${hw.className} – ${hw.subject} Homework`,
                          subtitle: `Manual WhatsApp Share · ${hw.title}`,
                          targetClasses: [hw.className],
                          targetScope: 'class_group_or_manual',
                          recipientSummary: `${hw.className} Parent WhatsApp Group (${readiness.whatsappAvailableCount} WA · ${readiness.missingOrInvalidCount} offline)`,
                          recipientCountEstimate: readiness.totalParents,
                          whatsappAvailableCount: readiness.whatsappAvailableCount,
                          missingOrInvalidCount: readiness.missingOrInvalidCount,
                          sourceEntityId: hw.id,
                          messageEn: formatHomeworkShareMessage(hw, state.config, 'en'),
                          messageHi: formatHomeworkShareMessage(hw, state.config, 'hi'),
                          defaultLanguage: language,
                        })
                      }
                      aria-label={`Share ${hw.className} ${hw.subject} homework via WhatsApp`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Share via WhatsApp (₹0)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'timetable' && (
        <div className="space-y-4">
          {timetableConflicts.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-1">
              <p className="text-sm font-semibold text-red-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Timetable Conflicts Detected ({timetableConflicts.length})
              </p>
              {timetableConflicts.map((c) => (
                <p key={c} className="text-xs text-red-800">{c}</p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleAddTimetable} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                <Clock className="w-4 h-4 text-[#1557C0]" />
                <h3 className="text-base font-semibold text-slate-900">Add Period Slot</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select aria-label="Timetable day" value={ttDay} onChange={(e) => setTtDay(e.target.value as typeof ttDay)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <input type="number" min={1} max={8} aria-label="Period number" value={ttPeriod} onChange={(e) => setTtPeriod(Number(e.target.value))} className="px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
              </div>
              <select aria-label="Timetable class" value={ttClass} onChange={(e) => setTtClass(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                {state.config.classes.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input type="text" aria-label="Subject name" value={ttSubject} onChange={(e) => setTtSubject(e.target.value)} placeholder="Subject" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input type="text" aria-label="Teacher name" value={ttTeacher} onChange={(e) => setTtTeacher(e.target.value)} placeholder="Teacher Name" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input type="text" aria-label="Room" value={ttRoom} onChange={(e) => setTtRoom(e.target.value)} placeholder="Room" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <button type="submit" disabled={!can('manage_academics')} className="w-full py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50">
                Add to Timetable
              </button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">Class &amp; Teacher Schedule</h3>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const readiness = summarizeClassWhatsappReadiness(state.students, [ttClass]);
                      setShareDraft({
                        category: 'exam_timetable',
                        title: `${ttClass} Timetable Share`,
                        subtitle: 'Share prepared class schedule via WhatsApp at ₹0 API cost',
                        targetClasses: [ttClass],
                        targetScope: 'class_group_or_manual',
                        recipientSummary: `${ttClass} Parent Group (${readiness.whatsappAvailableCount} WA · ${readiness.missingOrInvalidCount} offline)`,
                        recipientCountEstimate: readiness.totalParents,
                        whatsappAvailableCount: readiness.whatsappAvailableCount,
                        missingOrInvalidCount: readiness.missingOrInvalidCount,
                        sourceEntityId: `TT-${ttClass}`,
                        messageEn: formatTimetableShareMessage(state.timetable, ttClass, state.config, 'en'),
                        messageHi: formatTimetableShareMessage(state.timetable, ttClass, state.config, 'hi'),
                        defaultLanguage: language,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share {ttClass} Timetable (₹0)
                  </button>
                  <button type="button" onClick={() => window.print()} className="text-xs font-medium text-[#1557C0] hover:underline">
                    {t(language, 'print')}
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Day &amp; Period</th>
                      <th className="px-4 py-3 font-semibold">Class</th>
                      <th className="px-4 py-3 font-semibold">Subject</th>
                      <th className="px-4 py-3 font-semibold">Teacher &amp; Room</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.timetable.map((slot) => (
                      <tr key={slot.id}>
                        <td className="px-4 py-3">{slot.day} · P{slot.period} <span className="text-xs text-slate-500 font-mono-tabular">({slot.timeLabel})</span></td>
                        <td className="px-4 py-3 font-medium">{slot.className}-{slot.section}</td>
                        <td className="px-4 py-3">{slot.subject}</td>
                        <td className="px-4 py-3 text-slate-600">{slot.teacherName} · {slot.room}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      <ManualWhatsAppShareModal draft={shareDraft} store={store} onClose={() => setShareDraft(null)} />
    </div>
  );
}
