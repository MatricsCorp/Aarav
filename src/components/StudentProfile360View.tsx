import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  Bus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  HeartPulse,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  calculateStudentFeeSummary,
  formatINR,
} from '../core/schoolEngine';
import {
  buildMonthlyAttendanceCalendar,
  canEditStudentProfileSection,
  computeDocumentCompleteness,
  detectAttendanceRisk,
  getRelatedFoundationAid,
  getStudentInitials,
  getStudentSiblings,
  getVisibleProfileTabsForRole,
  type StudentProfileTabId,
} from '../core/studentProfileEngine';
import { TODAY_ISO } from '../data/seedData';
import type { SchoolStore } from '../state/useSchoolStore';
import type {
  AttendanceStatus,
  IssuedCertificateRecord,
  Student,
  StudentAchievement,
  StudentObservationNote,
} from '../types/school';
import type { PrintablePayload } from './PrintableDocumentModal';

interface Props {
  store: SchoolStore;
  student: Student;
  onBack: () => void;
  onSelectStudent: (studentId: string) => void;
  onPrint: (doc: PrintablePayload) => void;
}

const TAB_LABELS: Record<StudentProfileTabId, { en: string; hi: string }> = {
  overview: { en: 'Overview', hi: 'सारांश' },
  attendance: { en: 'Attendance', hi: 'उपस्थिति' },
  academics: { en: 'Academics', hi: 'शिक्षा व परीक्षा' },
  fees_welfare: { en: 'Fees & Welfare', hi: 'शुल्क व छात्रवृत्ति' },
  family_safety: { en: 'Family & Safety', hi: 'परिवार व सुरक्षा' },
  health_docs: { en: 'Health & Docs', hi: 'स्वास्थ्य व दस्तावेज़' },
  notes_activities: { en: 'Notes & Activities', hi: 'टिप्पणी व गतिविधियाँ' },
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function shiftYearMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, 1));
  return dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function attendanceCellStyle(status: AttendanceStatus | 'unmarked'): { bg: string; code: string; label: string } {
  switch (status) {
    case 'present':
      return { bg: 'bg-emerald-50 border-emerald-200 text-emerald-900', code: 'P', label: 'Present' };
    case 'absent':
      return { bg: 'bg-red-50 border-red-200 text-red-900', code: 'A', label: 'Absent' };
    case 'late':
      return { bg: 'bg-amber-50 border-amber-200 text-amber-900', code: 'L', label: 'Late' };
    case 'half_day':
      return { bg: 'bg-sky-50 border-sky-200 text-sky-900', code: 'H', label: 'Half-Day' };
    case 'leave':
      return { bg: 'bg-indigo-50 border-indigo-200 text-indigo-900', code: 'V', label: 'Leave' };
    default:
      return { bg: 'bg-slate-50/70 border-slate-200/80 text-slate-400', code: '—', label: 'Not Marked' };
  }
}

export function StudentProfile360View({ store, student, onBack, onSelectStudent, onPrint }: Props) {
  const {
    state,
    language,
    activeRole,
    can,
    promoteStudentById,
    updateStudentProfileDetails,
    addStudentAuthorizedPickup,
    removeStudentAuthorizedPickup,
    addStudentHealthCheckup,
    addStudentObservationNote,
    addStudentAchievement,
    recordIssuedCertificate,
  } = store;

  const isHi = language === 'hi';
  const visibleTabs = useMemo(() => getVisibleProfileTabsForRole(activeRole), [activeRole]);
  const [activeTab, setActiveTab] = useState<StudentProfileTabId>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(TODAY_ISO.slice(0, 7));

  // Reset to overview if active role does not have access to current tab
  useEffect(() => {
    if (!visibleTabs.includes(activeTab)) {
      setActiveTab('overview');
    }
  }, [visibleTabs, activeTab]);

  // Core Identity Edit Form
  const [editingCore, setEditingCore] = useState(false);
  const [editFullNameHi, setEditFullNameHi] = useState(student.fullNameHi ?? '');
  const [editPenId, setEditPenId] = useState(student.penId ?? '');
  const [editApaarId, setEditApaarId] = useState(student.apaarId ?? '');
  const [editHouse, setEditHouse] = useState(student.house ?? '');
  const [editMedium, setEditMedium] = useState<'Hindi & English' | 'Hindi' | 'English'>(student.medium ?? 'Hindi & English');
  const [editAddress, setEditAddress] = useState(student.address);
  const [editFatherOcc, setEditFatherOcc] = useState(student.fatherOccupation ?? '');
  const [editMotherOcc, setEditMotherOcc] = useState(student.motherOccupation ?? '');
  const [editPickupStop, setEditPickupStop] = useState(student.pickupStop ?? '');

  // Authorized Pickup Add Form
  const [pickupName, setPickupName] = useState('');
  const [pickupRelation, setPickupRelation] = useState('');
  const [pickupPhone, setPickupPhone] = useState('');
  const [pickupNote, setPickupNote] = useState('');
  const [pickupError, setPickupError] = useState('');

  // Health Profile Edit Form
  const [editingHealth, setEditingHealth] = useState(false);
  const [bloodGroup, setBloodGroup] = useState(student.bloodGroup ?? '');
  const [allergies, setAllergies] = useState(student.healthProfile?.allergies ?? '');
  const [medicalConditions, setMedicalConditions] = useState(student.healthProfile?.medicalConditions ?? '');
  const [regularMedications, setRegularMedications] = useState(student.healthProfile?.regularMedications ?? '');
  const [preferredClinic, setPreferredClinic] = useState(student.healthProfile?.preferredDoctorOrClinic ?? '');
  const [specialCareNotes, setSpecialCareNotes] = useState(student.healthProfile?.specialCareNotes ?? '');
  const [accessibilityNotes, setAccessibilityNotes] = useState(student.accessibilityNotes ?? '');

  // Health Checkup Form
  const [checkupDate, setCheckupDate] = useState(TODAY_ISO);
  const [checkupHeight, setCheckupHeight] = useState('138');
  const [checkupWeight, setCheckupWeight] = useState('32');
  const [checkupVision, setCheckupVision] = useState('6/6 Normal');
  const [checkupDental, setCheckupDental] = useState('Healthy');
  const [checkupRemarks, setCheckupRemarks] = useState('');

  // Observation / PTM Note Form
  const [noteCategory, setNoteCategory] = useState<StudentObservationNote['category']>('ptm');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteParentAttended, setNoteParentAttended] = useState(true);
  const [noteError, setNoteError] = useState('');

  // Achievement Form
  const [achCategory, setAchCategory] = useState<StudentAchievement['category']>('academic');
  const [achTitle, setAchTitle] = useState('');
  const [achLevel, setAchLevel] = useState('School Level');
  const [achDate, setAchDate] = useState(TODAY_ISO);
  const [achRemarks, setAchRemarks] = useState('');
  const [achError, setAchError] = useState('');

  // Promotion Form
  const [promoteSession, setPromoteSession] = useState('2027-28');
  const [promoteToClass, setPromoteToClass] = useState('Class 6');

  // Sync local form fields when switching to another student
  useEffect(() => {
    setEditingCore(false);
    setEditFullNameHi(student.fullNameHi ?? '');
    setEditPenId(student.penId ?? '');
    setEditApaarId(student.apaarId ?? '');
    setEditHouse(student.house ?? '');
    setEditMedium(student.medium ?? 'Hindi & English');
    setEditAddress(student.address);
    setEditFatherOcc(student.fatherOccupation ?? '');
    setEditMotherOcc(student.motherOccupation ?? '');
    setEditPickupStop(student.pickupStop ?? '');

    setEditingHealth(false);
    setBloodGroup(student.bloodGroup ?? '');
    setAllergies(student.healthProfile?.allergies ?? '');
    setMedicalConditions(student.healthProfile?.medicalConditions ?? '');
    setRegularMedications(student.healthProfile?.regularMedications ?? '');
    setPreferredClinic(student.healthProfile?.preferredDoctorOrClinic ?? '');
    setSpecialCareNotes(student.healthProfile?.specialCareNotes ?? '');
    setAccessibilityNotes(student.accessibilityNotes ?? '');
  }, [student]);

  const attendanceRisk = useMemo(
    () => detectAttendanceRisk(state.attendance, student.studentId),
    [state.attendance, student.studentId]
  );

  const monthlyCalendar = useMemo(
    () => buildMonthlyAttendanceCalendar(state.attendance, student.studentId, selectedMonth),
    [state.attendance, student.studentId, selectedMonth]
  );

  const studentAttendanceLog = useMemo(
    () =>
      state.attendance
        .filter((a) => a.studentId === student.studentId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.attendance, student.studentId]
  );

  const feeSummary = useMemo(
    () => calculateStudentFeeSummary(student, state.feeStructures, state.feeTransactions),
    [student, state.feeStructures, state.feeTransactions]
  );

  const studentReceipts = useMemo(
    () =>
      state.feeTransactions
        .filter((t) => t.studentId === student.studentId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.feeTransactions, student.studentId]
  );

  const studentExams = useMemo(() => {
    const all = state.examResults.filter((r) => r.studentId === student.studentId);
    if (activeRole === 'guardian' || activeRole === 'student') {
      return all.filter((r) => r.status === 'published');
    }
    return all;
  }, [state.examResults, student.studentId, activeRole]);

  const latestExam = studentExams[0];

  const classHomework = useMemo(
    () => state.homework.filter((h) => h.className === student.className && h.section === student.section),
    [state.homework, student.className, student.section]
  );

  const siblings = useMemo(() => getStudentSiblings(state.students, student), [state.students, student]);
  const docStats = useMemo(() => computeDocumentCompleteness(student), [student]);
  const transportRoute = useMemo(
    () => state.transportRoutes.find((r) => r.id === student.transportRouteId),
    [state.transportRoutes, student.transportRouteId]
  );
  const issuedBooks = useMemo(
    () => state.libraryBooks.filter((b) => b.issuedToStudentId === student.studentId),
    [state.libraryBooks, student.studentId]
  );
  const studentNotifications = useMemo(
    () =>
      state.notifications
        .filter((n) => n.studentId === student.studentId || n.guardianId === student.guardianId)
        .slice(0, 10),
    [state.notifications, student.studentId, student.guardianId]
  );
  const relatedFoundationAid = useMemo(
    () => getRelatedFoundationAid(state.foundationRecords, student),
    [state.foundationRecords, student]
  );

  const canSeeFees = visibleTabs.includes('fees_welfare');
  const canEditCore = canEditStudentProfileSection(activeRole, 'core');
  const canEditHealth = canEditStudentProfileSection(activeRole, 'health');
  const canEditPickups = canEditStudentProfileSection(activeRole, 'pickups');
  const canEditDocs = canEditStudentProfileSection(activeRole, 'documents');
  const canEditNotes = canEditStudentProfileSection(activeRole, 'notes');
  const canEditAchievements = canEditStudentProfileSection(activeRole, 'achievements');

  const handleSaveCore = (e: React.FormEvent) => {
    e.preventDefault();
    updateStudentProfileDetails(student.studentId, {
      fullNameHi: editFullNameHi.trim() || undefined,
      penId: editPenId.trim() || undefined,
      apaarId: editApaarId.trim() || undefined,
      house: editHouse.trim() || undefined,
      medium: editMedium,
      address: editAddress.trim() || student.address,
      fatherOccupation: editFatherOcc.trim() || undefined,
      motherOccupation: editMotherOcc.trim() || undefined,
      pickupStop: editPickupStop.trim() || undefined,
    });
    setEditingCore(false);
  };

  const handleAddPickup = (e: React.FormEvent) => {
    e.preventDefault();
    if (pickupName.trim().length < 2 || pickupRelation.trim().length < 2) {
      setPickupError('Please enter both full name and relationship.');
      return;
    }
    if (!/^[0-9+\-\s]{8,15}$/.test(pickupPhone.trim())) {
      setPickupError('Please enter a valid phone number.');
      return;
    }
    setPickupError('');
    addStudentAuthorizedPickup(student.studentId, {
      name: pickupName,
      relationship: pickupRelation,
      phone: pickupPhone,
      idNote: pickupNote,
    });
    setPickupName('');
    setPickupRelation('');
    setPickupPhone('');
    setPickupNote('');
  };

  const handleSaveHealth = (e: React.FormEvent) => {
    e.preventDefault();
    updateStudentProfileDetails(student.studentId, {
      bloodGroup: bloodGroup.trim() || undefined,
      accessibilityNotes: accessibilityNotes.trim() || undefined,
      healthProfile: {
        allergies: allergies.trim() || undefined,
        medicalConditions: medicalConditions.trim() || undefined,
        regularMedications: regularMedications.trim() || undefined,
        preferredDoctorOrClinic: preferredClinic.trim() || undefined,
        specialCareNotes: specialCareNotes.trim() || undefined,
      },
    });
    setEditingHealth(false);
  };

  const handleAddCheckup = (e: React.FormEvent) => {
    e.preventDefault();
    const h = Number(checkupHeight);
    const w = Number(checkupWeight);
    if (!Number.isFinite(h) || h < 50 || h > 220 || !Number.isFinite(w) || w < 8 || w > 120) {
      return;
    }
    addStudentHealthCheckup(student.studentId, {
      date: checkupDate || TODAY_ISO,
      heightCm: h,
      weightKg: w,
      visionStatus: checkupVision.trim() || 'Normal',
      dentalStatus: checkupDental.trim() || 'Healthy',
      remarks: checkupRemarks.trim() || undefined,
    });
    setCheckupRemarks('');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (noteTitle.trim().length < 2 || noteBody.trim().length < 4) {
      setNoteError('Please enter a short title and detailed observation note.');
      return;
    }
    setNoteError('');
    addStudentObservationNote(student.studentId, {
      category: noteCategory,
      title: noteTitle,
      note: noteBody,
      parentAttended: noteCategory === 'ptm' ? noteParentAttended : undefined,
    });
    setNoteTitle('');
    setNoteBody('');
  };

  const handleAddAchievement = (e: React.FormEvent) => {
    e.preventDefault();
    if (achTitle.trim().length < 2) {
      setAchError('Please enter the achievement or activity title.');
      return;
    }
    setAchError('');
    addStudentAchievement(student.studentId, {
      category: achCategory,
      title: achTitle,
      level: achLevel || 'School Level',
      date: achDate || TODAY_ISO,
      remarks: achRemarks,
    });
    setAchTitle('');
    setAchRemarks('');
  };

  const handleIssueAndPrintCert = (certKind: IssuedCertificateRecord['certKind']) => {
    if (canEditDocs) {
      recordIssuedCertificate(student.studentId, certKind);
    }
    onPrint({ type: 'certificate', certKind, student });
  };

  const handlePrintFullDossier = () => {
    onPrint({
      type: 'student_dossier',
      student,
      attendanceSummary: {
        percentage: attendanceRisk.percentage,
        totalDays: attendanceRisk.totalDays,
        presentEquivalent: attendanceRisk.presentEquivalent,
        atRisk: attendanceRisk.atRisk,
        reasonEn: attendanceRisk.reasonEn,
      },
      feeSummary: canSeeFees
        ? {
            grossAnnualFee: feeSummary.grossAnnualFee,
            concessionAmount: feeSummary.concessionAmount,
            netAnnualFee: feeSummary.netPayable,
            totalPaid: feeSummary.totalPaid,
            outstandingBalance: feeSummary.outstandingBalance,
          }
        : undefined,
      examResults: studentExams,
      transportRouteName: transportRoute ? `${transportRoute.routeName} (${transportRoute.vehicleNo})` : undefined,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Contextual Breadcrumb & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isHi ? 'छात्र निर्देशिका पर वापस जाएँ' : 'Back to Student Directory'}
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <label htmlFor="switch-student-360" className="sr-only">Switch Student Profile</label>
            <select
              id="switch-student-360"
              aria-label="Switch Student Profile"
              value={student.studentId}
              onChange={(e) => onSelectStudent(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg"
            >
              {state.students.map((s) => (
                <option key={s.studentId} value={s.studentId}>
                  {s.fullName} ({s.className}-{s.section} · {s.studentId})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onPrint({ type: 'student_id', student })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            {isHi ? 'पहचान पत्र प्रिंट करें' : 'Print ID Card'}
          </button>
          <button
            type="button"
            onClick={handlePrintFullDossier}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            {isHi ? 'पूर्ण प्रोफ़ाइल डोज़ियर प्रिंट करें' : 'Print Full Dossier'}
          </button>
        </div>
      </div>

      {/* Student Identity Header Surface */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-slate-200">
          <div className="flex items-start sm:items-center gap-4">
            <div
              aria-hidden="true"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-slate-900 text-white flex flex-col items-center justify-center shrink-0 font-display"
            >
              <span className="text-xl sm:text-2xl font-semibold tracking-tight">
                {getStudentInitials(student.fullName)}
              </span>
              <span className="text-[10px] font-mono-tabular text-sky-200 mt-0.5">
                Roll {student.rollNumber}
              </span>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono-tabular font-semibold text-slate-800">{student.studentId}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">Adm {student.admissionNo}</span>
                {student.penId && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{student.penId}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="capitalize font-medium text-emerald-700">{student.status}</span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950">
                {student.fullName}
                {student.fullNameHi && (
                  <span className="text-lg sm:text-xl font-normal text-slate-500 ml-2">
                    ({student.fullNameHi})
                  </span>
                )}
              </h2>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
                <span className="font-semibold text-slate-900">
                  {student.className} – Section {student.section}
                </span>
                <span aria-hidden="true">·</span>
                <span>Session {student.session}</span>
                {student.house && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{student.house}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>DOB <span className="font-mono-tabular">{student.dob}</span></span>
                {student.bloodGroup && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Blood Group <strong className="text-slate-900">{student.bloodGroup}</strong></span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Early-Warning Attendance Callout (Inline & Non-Pill) */}
          <div className="lg:text-right space-y-1 shrink-0">
            <p className="text-xs text-slate-500">
              {isHi ? 'प्राथमिक अभिभावक' : 'Primary Guardian'}: <strong className="text-slate-900">{student.primaryGuardianName}</strong>
            </p>
            <p className="text-xs text-slate-600 font-mono-tabular">
              {student.primaryPhone} · {student.preferredChannel.toUpperCase()} ({student.preferredLanguage.toUpperCase()})
            </p>
            {attendanceRisk.atRisk && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 pt-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {isHi
                  ? `उपस्थिति चेतावनी: ${attendanceRisk.percentage}% (${attendanceRisk.currentConsecutiveAbsences} लगातार अनुपस्थित)`
                  : `Attendance Alert: ${attendanceRisk.percentage}% (${attendanceRisk.currentConsecutiveAbsences} consecutive absent)`}
              </p>
            )}
          </div>
        </div>

        {/* 4-Column Summary KPI Strip (Hairline Divided) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200 bg-slate-50/50">
          <div className="p-4">
            <p className="text-xs text-slate-500">{isHi ? 'कुल उपस्थिति' : 'Overall Attendance'}</p>
            <p className={`text-xl font-bold font-mono-tabular mt-0.5 ${attendanceRisk.atRisk ? 'text-red-700' : 'text-slate-950'}`}>
              {attendanceRisk.percentage}%
            </p>
            <p className="text-xs text-slate-500 font-mono-tabular">
              {attendanceRisk.presentEquivalent}/{attendanceRisk.totalDays} marked days
            </p>
          </div>

          {canSeeFees ? (
            <div className="p-4">
              <p className="text-xs text-slate-500">{isHi ? 'बकाया शुल्क' : 'Fee Balance Due'}</p>
              <p className={`text-xl font-bold font-mono-tabular mt-0.5 ${feeSummary.outstandingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                {formatINR(feeSummary.outstandingBalance)}
              </p>
              <p className="text-xs text-slate-500 font-mono-tabular">
                Paid {formatINR(feeSummary.totalPaid)} of {formatINR(feeSummary.netPayable)}
              </p>
            </div>
          ) : (
            <div className="p-4">
              <p className="text-xs text-slate-500">{isHi ? 'अध्ययन विषय' : 'Enrolled Subjects'}</p>
              <p className="text-xl font-bold font-mono-tabular mt-0.5 text-slate-950">
                {student.subjects.length}
              </p>
              <p className="text-xs text-slate-500 truncate">{student.medium || 'Hindi & English'}</p>
            </div>
          )}

          <div className="p-4">
            <p className="text-xs text-slate-500">{isHi ? 'नवीनतम परीक्षा परिणाम' : 'Latest Exam Result'}</p>
            <p className="text-xl font-bold font-mono-tabular mt-0.5 text-slate-950">
              {latestExam ? `${latestExam.percentage}% (${latestExam.grade})` : 'Pending'}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {latestExam ? latestExam.examName : 'No published exam yet'}
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs text-slate-500">{isHi ? 'दस्तावेज़ सत्यापन' : 'Admission Documents'}</p>
            <p className="text-xl font-bold font-mono-tabular mt-0.5 text-slate-950">
              {docStats.verifiedCount}/{docStats.totalCount}
            </p>
            <p className="text-xs text-slate-500">
              {docStats.percentage}% complete · Aadhaar optional
            </p>
          </div>
        </div>
      </section>

      {/* Role-Aware Tab Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div role="tablist" aria-label="Student 360 Profile Sections" className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {visibleTabs.map((tabId) => {
            const selected = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tabId)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selected ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isHi ? TAB_LABELS[tabId].hi : TAB_LABELS[tabId].en}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-500">
          Role scope: <span className="font-medium text-slate-700 capitalize">{activeRole.replace('_', ' ')}</span> ({visibleTabs.length}/7 sections visible)
        </p>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-950">
                  {isHi ? 'छात्र पहचान एवं पंजीकरण विवरण' : 'Student Identity & School Register'}
                </h3>
                <p className="text-xs text-slate-500">
                  Permanent academic identity preserved across sessions; Aadhaar is never mandatory.
                </p>
              </div>
              {canEditCore && (
                <button
                  type="button"
                  onClick={() => setEditingCore((v) => !v)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#1557C0] border border-[#1557C0]/30 hover:bg-sky-50 rounded-lg whitespace-nowrap shrink-0"
                >
                  {editingCore ? 'Cancel Edit' : 'Edit Profile'}
                </button>
              )}
            </div>

            {editingCore ? (
              <form onSubmit={handleSaveCore} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <label htmlFor="edit-name-hi" className="block text-xs font-medium text-slate-700 mb-1">Student Name (Hindi)</label>
                    <input id="edit-name-hi" type="text" value={editFullNameHi} onChange={(e) => setEditFullNameHi(e.target.value)} placeholder="उदा. आरव साहू" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  </div>
                  <div>
                    <label htmlFor="edit-pen" className="block text-xs font-medium text-slate-700 mb-1">UDISE+ PEN ID (Optional)</label>
                    <input id="edit-pen" type="text" value={editPenId} onChange={(e) => setEditPenId(e.target.value)} placeholder="PEN-2214..." className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
                  </div>
                  <div>
                    <label htmlFor="edit-apaar" className="block text-xs font-medium text-slate-700 mb-1">APAAR ID (Optional)</label>
                    <input id="edit-apaar" type="text" value={editApaarId} onChange={(e) => setEditApaarId(e.target.value)} placeholder="Optional 12-digit APAAR" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
                  </div>
                  <div>
                    <label htmlFor="edit-house" className="block text-xs font-medium text-slate-700 mb-1">School House</label>
                    <input id="edit-house" type="text" value={editHouse} onChange={(e) => setEditHouse(e.target.value)} placeholder="e.g. Narmada House" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  </div>
                  <div>
                    <label htmlFor="edit-medium" className="block text-xs font-medium text-slate-700 mb-1">Instruction Medium</label>
                    <select id="edit-medium" value={editMedium} onChange={(e) => setEditMedium(e.target.value as typeof editMedium)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                      <option value="Hindi & English">Hindi & English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="English">English</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="edit-pickup-stop" className="block text-xs font-medium text-slate-700 mb-1">Bus / Pickup Stop</label>
                    <input id="edit-pickup-stop" type="text" value={editPickupStop} onChange={(e) => setEditPickupStop(e.target.value)} placeholder="Self Drop or Bus Stand" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  </div>
                  <div>
                    <label htmlFor="edit-father-occ" className="block text-xs font-medium text-slate-700 mb-1">Father Occupation</label>
                    <input id="edit-father-occ" type="text" value={editFatherOcc} onChange={(e) => setEditFatherOcc(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  </div>
                  <div>
                    <label htmlFor="edit-mother-occ" className="block text-xs font-medium text-slate-700 mb-1">Mother Occupation</label>
                    <input id="edit-mother-occ" type="text" value={editMotherOcc} onChange={(e) => setEditMotherOcc(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="edit-address" className="block text-xs font-medium text-slate-700 mb-1">Residential Address</label>
                    <input id="edit-address" type="text" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg">
                    Save Core Profile
                  </button>
                </div>
              </form>
            ) : (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Admission Date</dt>
                  <dd className="font-mono-tabular font-medium text-slate-900 mt-0.5">{student.admissionDate}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Gender & Date of Birth</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">{student.gender} · <span className="font-mono-tabular">{student.dob}</span></dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">UDISE+ PEN / APAAR ID</dt>
                  <dd className="font-mono-tabular font-medium text-slate-900 mt-0.5">
                    {student.penId || 'Not assigned'}{student.apaarId ? ` · ${student.apaarId}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">House & Medium</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {student.house || 'General Wing'} · {student.medium || 'Hindi & English'}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Residential Address</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">{student.address}</dd>
                </div>
                {student.accessibilityNotes && (
                  <div className="sm:col-span-2 pt-2 border-t border-slate-100">
                    <dt className="text-xs text-slate-500">Guardian & Accessibility Support Note</dt>
                    <dd className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3 mt-1">
                      {student.accessibilityNotes}
                    </dd>
                  </div>
                )}
              </dl>
            )}

            {/* Transport & Library Snapshot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                  <Bus className="w-3.5 h-3.5 text-[#1557C0]" /> Transport Assignment
                </p>
                {transportRoute ? (
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <p className="font-semibold text-slate-900">{transportRoute.routeName}</p>
                    <p>Vehicle: <span className="font-mono-tabular">{transportRoute.vehicleNo}</span> · Driver: {transportRoute.driverName} (<span className="font-mono-tabular">{transportRoute.driverPhone}</span>)</p>
                    {student.pickupStop && <p>Stop: {student.pickupStop}</p>}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Self / Parent Drop & Pickup (no bus route assigned).</p>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#1557C0]" /> Library Books Currently Issued
                </p>
                {issuedBooks.length > 0 ? (
                  <ul className="text-xs text-slate-700 space-y-1">
                    {issuedBooks.map((b) => (
                      <li key={b.id}>
                        <span className="font-medium text-slate-900">{b.title}</span>
                        {b.dueDate && <span className="text-slate-500 font-mono-tabular"> · Due {b.dueDate}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">No active library books issued.</p>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Siblings + Promotion */}
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-950 inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#1557C0]" />
                {isHi ? 'विद्यालय में भाई-बहन' : 'Linked Siblings in School'}
              </h3>
              {siblings.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {siblings.map((sib) => (
                    <div key={sib.studentId} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{sib.fullName}</p>
                        <p className="text-xs text-slate-500 font-mono-tabular">
                          {sib.className}-{sib.section} · {sib.studentId}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectStudent(sib.studentId)}
                        className="text-xs font-semibold text-[#1557C0] hover:underline whitespace-nowrap shrink-0"
                      >
                        Open Profile
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No siblings linked under Guardian ID {student.guardianId}.</p>
              )}
            </div>

            {can('promote_students') && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-950">Academic Class Promotion</h3>
                <p className="text-xs text-slate-500">
                  Promotes student while keeping permanent ID <span className="font-mono-tabular font-semibold text-slate-800">{student.studentId}</span> unchanged.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Promotion target session"
                    value={promoteSession}
                    onChange={(e) => setPromoteSession(e.target.value)}
                    className="px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="2027-28">2027-28</option>
                    <option value="2028-29">2028-29</option>
                  </select>
                  <select
                    aria-label="Promotion target class"
                    value={promoteToClass}
                    onChange={(e) => setPromoteToClass(e.target.value)}
                    className="px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {state.config.classes.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => promoteStudentById(student.studentId, promoteSession, promoteToClass, student.section)}
                  className="w-full py-2 text-xs font-semibold text-[#1557C0] border border-[#1557C0]/30 rounded-lg hover:bg-sky-50 transition-colors"
                >
                  Promote to {promoteToClass} ({promoteSession})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ATTENDANCE CALENDAR & EARLY WARNING */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          {/* Early Warning / Health Status Banner */}
          <div
            className={`border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              attendanceRisk.atRisk
                ? 'bg-red-50/80 border-red-200 text-red-950'
                : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
            }`}
          >
            <div className="flex items-start gap-3">
              {attendanceRisk.atRisk ? (
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-bold">
                  {attendanceRisk.atRisk
                    ? isHi
                      ? 'प्रारंभिक उपस्थिति चेतावनी सक्रिय'
                      : 'Early-Warning Attendance Follow-Up Flagged'
                    : isHi
                      ? 'नियमित उपस्थिति स्थिति'
                      : 'Regular Attendance Standing'}
                </p>
                <p className="text-xs opacity-90 mt-0.5">
                  {isHi ? attendanceRisk.reasonHi : attendanceRisk.reasonEn}
                </p>
              </div>
            </div>
            <div className="text-xs font-mono-tabular shrink-0">
              Max Absence Streak: <strong>{attendanceRisk.maxConsecutiveAbsences} day(s)</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Visual Monthly Calendar */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-950">
                    {isHi ? 'मासिक उपस्थिति कैलेंडर' : 'Monthly Attendance Calendar'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {formatMonthLabel(selectedMonth)} · Monthly Average:{' '}
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {monthlyCalendar.monthlyPercentage}%
                    </span>{' '}
                    ({monthlyCalendar.counts.totalMarked} marked days)
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => setSelectedMonth((m) => shiftYearMonth(m, -1))}
                    className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 text-xs font-mono-tabular font-semibold text-slate-800">
                    {selectedMonth}
                  </span>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => setSelectedMonth((m) => shiftYearMonth(m, 1))}
                    className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Monthly Breakdown Strip */}
              <div className="grid grid-cols-5 gap-2 text-center text-xs">
                <div className="border border-emerald-200 bg-emerald-50/70 rounded-lg py-2">
                  <p className="text-emerald-800">Present (P)</p>
                  <p className="text-base font-bold font-mono-tabular text-emerald-950">{monthlyCalendar.counts.present}</p>
                </div>
                <div className="border border-red-200 bg-red-50/70 rounded-lg py-2">
                  <p className="text-red-800">Absent (A)</p>
                  <p className="text-base font-bold font-mono-tabular text-red-950">{monthlyCalendar.counts.absent}</p>
                </div>
                <div className="border border-amber-200 bg-amber-50/70 rounded-lg py-2">
                  <p className="text-amber-800">Late (L)</p>
                  <p className="text-base font-bold font-mono-tabular text-amber-950">{monthlyCalendar.counts.late}</p>
                </div>
                <div className="border border-sky-200 bg-sky-50/70 rounded-lg py-2">
                  <p className="text-sky-800">Half-Day (H)</p>
                  <p className="text-base font-bold font-mono-tabular text-sky-950">{monthlyCalendar.counts.half_day}</p>
                </div>
                <div className="border border-indigo-200 bg-indigo-50/70 rounded-lg py-2">
                  <p className="text-indigo-800">Leave (V)</p>
                  <p className="text-base font-bold font-mono-tabular text-indigo-950">{monthlyCalendar.counts.leave}</p>
                </div>
              </div>

              {/* 7-Column Calendar Grid */}
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {WEEKDAYS.map((dayName) => (
                  <div key={dayName} className="py-1 text-[11px] font-semibold text-slate-500">
                    {dayName}
                  </div>
                ))}

                {Array.from({ length: monthlyCalendar.leadingBlankDays }).map((_, i) => (
                  <div key={`blank-${i}`} className="h-14 rounded-lg bg-slate-50/40" />
                ))}

                {monthlyCalendar.days.map((day) => {
                  const style = attendanceCellStyle(day.status);
                  const isSunday = day.dayOfWeek === 0;
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${style.label}${day.remarks ? ` — ${day.remarks}` : ''}`}
                      className={`h-14 rounded-lg border p-1.5 flex flex-col justify-between text-left ${
                        isSunday && day.status === 'unmarked'
                          ? 'bg-slate-100/80 border-slate-200/70 text-slate-400'
                          : style.bg
                      }`}
                    >
                      <span className="text-[11px] font-mono-tabular font-semibold">{day.dayOfMonth}</span>
                      <span className="text-xs font-bold font-mono-tabular self-end">
                        {isSunday && day.status === 'unmarked' ? 'SUN' : style.code}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Detailed Attendance Register & Remarks Log */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-sm font-bold text-slate-950">Daily Register Log</h3>
                <p className="text-xs text-slate-500">Chronological attendance entries & remarks.</p>
              </div>
              {studentAttendanceLog.length === 0 ? (
                <p className="text-xs text-slate-500">No attendance marked yet for this student.</p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto pr-1">
                  {studentAttendanceLog.map((rec) => (
                    <div key={rec.id} className="py-2.5 space-y-0.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold text-slate-900">{rec.date}</span>
                        <span
                          className={`font-semibold uppercase ${
                            rec.status === 'absent'
                              ? 'text-red-700'
                              : rec.status === 'present'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {rec.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-slate-500">Marked by {rec.markedBy}</p>
                      {rec.remarks && <p className="text-slate-700">Note: {rec.remarks}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ACADEMICS, EXAMS & HOMEWORK */}
      {activeTab === 'academics' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Exam Results & Report Cards */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-950">Examinations & Report Cards</h3>
                <p className="text-xs text-slate-500">
                  Only Principal-approved published results appear in the Parent Portal.
                </p>
              </div>

              {studentExams.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No examination records available yet for {student.fullName}.</p>
              ) : (
                <div className="space-y-4">
                  {studentExams.map((res) => (
                    <div key={res.id} className="border border-slate-200 rounded-lg p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-slate-950">{res.examName}</p>
                          <p className="text-xs text-slate-500">
                            Status: <span className="capitalize font-medium text-slate-800">{res.status}</span> · Overall:{' '}
                            <span className="font-mono-tabular font-semibold text-slate-900">
                              {res.totalObtained}/{res.totalMax} ({res.percentage}% · Grade {res.grade})
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onPrint({ type: 'report_card', result: res, student })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1557C0] border border-[#1557C0]/30 hover:bg-sky-50 rounded-lg whitespace-nowrap shrink-0"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print Report Card
                        </button>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="border-b border-slate-200 text-slate-500">
                            <tr>
                              <th className="py-1.5 font-medium">Subject</th>
                              <th className="py-1.5 font-medium text-right">Max</th>
                              <th className="py-1.5 font-medium text-right">Obtained</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {res.marks.map((m) => (
                              <tr key={m.subject}>
                                <td className="py-1.5 font-medium text-slate-800">{m.subject}</td>
                                <td className="py-1.5 text-right font-mono-tabular text-slate-500">{m.maxMarks}</td>
                                <td className="py-1.5 text-right font-mono-tabular font-semibold text-slate-900">{m.obtainedMarks}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {res.teacherRemark && (
                        <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                          Teacher Remark: <span className="text-slate-900">{res.teacherRemark}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Promotion History */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-950">Academic Promotion Timeline</h3>
              {student.promotionHistory.length === 0 ? (
                <p className="text-xs text-slate-500">Enrolled directly in {student.className}-{student.section} for session {student.session}.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {student.promotionHistory.map((h, i) => (
                    <div key={`${h.toSession}-${i}`} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {h.fromClass} ({h.fromSession}) → {h.toClass} ({h.toSession})
                      </span>
                      <span className="text-slate-500 font-mono-tabular">
                        {h.promotedAt} · Approved by {h.approvedBy}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Subjects & Class Homework */}
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-950">Enrolled Subjects ({student.subjects.length})</h3>
              <ul className="divide-y divide-slate-100 text-xs text-slate-800">
                {student.subjects.map((sub) => (
                  <li key={sub} className="py-2 font-medium">{sub}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-950">Class Homework & Diary</h3>
              {classHomework.length === 0 ? (
                <p className="text-xs text-slate-500">No homework posted for {student.className}-{student.section} yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {classHomework.map((hw) => (
                    <div key={hw.id} className="py-2.5 space-y-1">
                      <p className="font-semibold text-slate-900">{hw.subject} · {hw.title}</p>
                      <p className="text-slate-600">{hw.description}</p>
                      <p className="text-slate-500 font-mono-tabular">Due {hw.dueDate} · {hw.teacherName}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FEES & FOUNDATION WELFARE (Role-Restricted) */}
      {activeTab === 'fees_welfare' && canSeeFees && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-950">Immutable School Fee Ledger</h3>
                <p className="text-xs text-slate-500">
                  Sequential receipts for {student.className} ({student.session}). Financial entries are append-only.
                </p>
              </div>
              {student.scholarshipTag && (
                <span className="text-xs font-semibold text-[#1557C0]">
                  {student.scholarshipTag} ({student.concessionPercent}% off)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <p className="text-slate-500">Gross Annual</p>
                <p className="text-base font-bold font-mono-tabular text-slate-900 mt-0.5">{formatINR(feeSummary.grossAnnualFee)}</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <p className="text-slate-500">Concession</p>
                <p className="text-base font-bold font-mono-tabular text-[#1557C0] mt-0.5">-{formatINR(feeSummary.concessionAmount)}</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <p className="text-slate-500">Total Paid</p>
                <p className="text-base font-bold font-mono-tabular text-emerald-700 mt-0.5">{formatINR(feeSummary.totalPaid)}</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <p className="text-slate-500">Balance Due</p>
                <p className={`text-base font-bold font-mono-tabular mt-0.5 ${feeSummary.outstandingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {formatINR(feeSummary.outstandingBalance)}
                </p>
              </div>
            </div>

            {studentReceipts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No fee payments recorded yet for this session.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-y border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Receipt No.</th>
                      <th className="px-3 py-2 font-semibold">Date</th>
                      <th className="px-3 py-2 font-semibold">Fee Head & Mode</th>
                      <th className="px-3 py-2 font-semibold text-right">Amount</th>
                      <th className="px-3 py-2 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentReceipts.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-3 py-2.5 font-mono-tabular font-semibold text-slate-900">{tx.receiptNumber}</td>
                        <td className="px-3 py-2.5 font-mono-tabular text-slate-600">{tx.date}</td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {tx.feeHead} · <span className="uppercase font-mono-tabular text-slate-500">{tx.paymentMode}</span>
                        </td>
                        <td className={`px-3 py-2.5 text-right font-mono-tabular font-semibold ${tx.amount < 0 ? 'text-red-700' : 'text-slate-900'}`}>
                          {formatINR(tx.amount)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onPrint({ type: 'fee_receipt', tx, student })}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1557C0] hover:underline"
                          >
                            <Printer className="w-3.5 h-3.5" /> Receipt
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* A New Hope Welfare Foundation Aid Panel (Strictly Isolated) */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <p className="text-xs font-medium text-slate-500">Isolated Welfare Ledger</p>
              <h3 className="text-sm font-bold text-slate-950 mt-0.5">{state.config.foundationName}</h3>
              <p className="text-xs text-slate-500 mt-1">
                Scholarships, books, bags, and welfare support are accounted separately from school fee collections.
              </p>
            </div>

            {student.scholarshipTag && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
                <p className="font-semibold text-slate-900">Active Tuition Concession</p>
                <p className="text-[#1557C0] font-medium">{student.scholarshipTag} ({student.concessionPercent}%)</p>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">Related Foundation Aid Programs</p>
              {relatedFoundationAid.length === 0 ? (
                <p className="text-xs text-slate-500">No direct Foundation disbursements recorded for this student yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {relatedFoundationAid.map((rec) => (
                    <div key={rec.id} className="py-2.5 space-y-0.5">
                      <p className="font-semibold text-slate-900">{rec.title}</p>
                      <p className="text-slate-500 font-mono-tabular">
                        {rec.date} · {formatINR(rec.amount)} · {rec.recordType.replace('_', ' ')}
                      </p>
                      <p className="text-slate-600">{rec.beneficiarySummary}{rec.itemsDistributed ? ` · ${rec.itemsDistributed}` : ''}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FAMILY, GUARDIANS & SAFE PICKUP */}
      {activeTab === 'family_safety' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Family & Guardians Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-950 border-b border-slate-200 pb-3">
                Parents, Guardians & Communication Preferences
              </h3>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Father</dt>
                  <dd className="font-semibold text-slate-900">{student.fatherName}</dd>
                  {student.fatherOccupation && <dd className="text-xs text-slate-500">{student.fatherOccupation}</dd>}
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Mother</dt>
                  <dd className="font-semibold text-slate-900">{student.motherName}</dd>
                  {student.motherOccupation && <dd className="text-xs text-slate-500">{student.motherOccupation}</dd>}
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Primary Guardian ({student.relationship})</dt>
                  <dd className="font-semibold text-slate-900">{student.primaryGuardianName}</dd>
                  <dd className="text-xs font-mono-tabular text-slate-600">{student.primaryPhone}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Secondary / Emergency Contact</dt>
                  <dd className="font-semibold text-slate-900">{student.secondaryGuardianName || student.primaryGuardianName}</dd>
                  <dd className="text-xs font-mono-tabular text-slate-600">{student.secondaryPhone || student.emergencyContact}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Guardian Connectivity Tier</dt>
                  <dd className="font-medium text-slate-900 capitalize">{student.guardianTier.replace('_', ' ')}</dd>
                  <dd className="text-xs text-slate-500">
                    Preferred: {student.preferredChannel.toUpperCase()} · Language: {student.preferredLanguage === 'hi' ? 'Hindi' : 'English'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Channel Availability & Consent</dt>
                  <dd className="text-xs text-slate-700 mt-0.5">
                    WhatsApp: {student.whatsappAvailable ? 'Yes' : 'No'} · SMS: {student.smsAvailable ? 'Yes' : 'No'} · Internet: {student.internetAvailable ? 'Yes' : 'No'}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Authorized Pickup List */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-950 inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1557C0]" />
                  Authorized Campus Pickup List
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Campus gate staff verify student release strictly against this approved list.
                </p>
              </div>

              {(student.authorizedPickups ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">Only registered parents listed above are authorized for pickup.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {(student.authorizedPickups ?? []).map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {p.name} <span className="font-normal text-slate-500">· {p.relationship}</span>
                        </p>
                        <p className="text-slate-600 font-mono-tabular">
                          {p.phone}{p.idNote ? ` · ${p.idNote}` : ''}
                        </p>
                      </div>
                      {canEditPickups && (
                        <button
                          type="button"
                          aria-label={`Remove ${p.name} from authorized pickups`}
                          onClick={() => removeStudentAuthorizedPickup(student.studentId, p.id)}
                          className="p-2 text-slate-400 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {canEditPickups && (
                <form onSubmit={handleAddPickup} className="pt-4 border-t border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">Add Authorized Pickup Person</p>
                  {pickupError && <p className="text-xs text-red-700">{pickupError}</p>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={pickupName}
                      onChange={(e) => setPickupName(e.target.value)}
                      placeholder="Full Name *"
                      aria-label="Authorized pickup full name"
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={pickupRelation}
                      onChange={(e) => setPickupRelation(e.target.value)}
                      placeholder="Relationship (e.g. Uncle, Grandfather) *"
                      aria-label="Authorized pickup relationship"
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                    <input
                      type="tel"
                      value={pickupPhone}
                      onChange={(e) => setPickupPhone(e.target.value)}
                      placeholder="10-Digit Phone *"
                      aria-label="Authorized pickup phone"
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
                    />
                    <input
                      type="text"
                      value={pickupNote}
                      onChange={(e) => setPickupNote(e.target.value)}
                      placeholder="ID / Verification Note (optional)"
                      aria-label="Authorized pickup note"
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Authorized Pickup
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Right Column: Recent Guardian Communication History */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-950 border-b border-slate-200 pb-3">
              Recent Guardian Notifications
            </h3>
            {studentNotifications.length === 0 ? (
              <p className="text-xs text-slate-500">No messages dispatched for this family yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs max-h-[480px] overflow-y-auto">
                {studentNotifications.map((n) => (
                  <div key={n.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-slate-500">
                      <span className="uppercase font-mono-tabular font-semibold text-slate-800">{n.channel}</span>
                      <span className="capitalize">{n.deliveryStatus.replace('_', ' ')}</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{n.message}</p>
                    <p className="text-[11px] text-slate-400 font-mono-tabular">{n.createdAt.slice(0, 10)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: HEALTH, MEDICAL & DOCUMENTS */}
      {activeTab === 'health_docs' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Medical & Special Care Profile */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-950 inline-flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-[#1557C0]" />
                  Health, Allergies & Special Care
                </h3>
                {canEditHealth && (
                  <button
                    type="button"
                    onClick={() => setEditingHealth((v) => !v)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#1557C0] border border-[#1557C0]/30 hover:bg-sky-50 rounded-lg"
                  >
                    {editingHealth ? 'Cancel' : 'Edit Health Info'}
                  </button>
                )}
              </div>

              {editingHealth ? (
                <form onSubmit={handleSaveHealth} className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="hlth-bg" className="block font-medium text-slate-700 mb-1">Blood Group</label>
                      <input id="hlth-bg" type="text" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="e.g. B+, O+" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                    </div>
                    <div>
                      <label htmlFor="hlth-clinic" className="block font-medium text-slate-700 mb-1">Preferred Doctor / Clinic</label>
                      <input id="hlth-clinic" type="text" value={preferredClinic} onChange={(e) => setPreferredClinic(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                    </div>
                    <div>
                      <label htmlFor="hlth-allergies" className="block font-medium text-slate-700 mb-1">Allergies (Food / Medicine)</label>
                      <input id="hlth-allergies" type="text" value={allergies} onChange={(e) => setAllergies(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                    </div>
                    <div>
                      <label htmlFor="hlth-cond" className="block font-medium text-slate-700 mb-1">Medical Conditions</label>
                      <input id="hlth-cond" type="text" value={medicalConditions} onChange={(e) => setMedicalConditions(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                    </div>
                    <div>
                      <label htmlFor="hlth-meds" className="block font-medium text-slate-700 mb-1">Regular Medications</label>
                      <input id="hlth-meds" type="text" value={regularMedications} onChange={(e) => setRegularMedications(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                    </div>
                    <div>
                      <label htmlFor="hlth-care" className="block font-medium text-slate-700 mb-1">Classroom / Seating Care Notes</label>
                      <input id="hlth-care" type="text" value={specialCareNotes} onChange={(e) => setSpecialCareNotes(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="hlth-access" className="block font-medium text-slate-700 mb-1">Accessibility / Guardian Support Note</label>
                      <input id="hlth-access" type="text" value={accessibilityNotes} onChange={(e) => setAccessibilityNotes(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg">
                      Save Health Profile
                    </button>
                  </div>
                </form>
              ) : (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Blood Group</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">{student.bloodGroup || 'Not recorded'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Preferred Clinic / PHC</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{student.healthProfile?.preferredDoctorOrClinic || 'Nagarda Primary Health Centre'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Allergies</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{student.healthProfile?.allergies || 'None reported'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Chronic Conditions / Medications</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {student.healthProfile?.medicalConditions || 'None'} · {student.healthProfile?.regularMedications || 'No regular medication'}
                    </dd>
                  </div>
                  {student.healthProfile?.specialCareNotes && (
                    <div className="sm:col-span-2 pt-2 border-t border-slate-100">
                      <dt className="text-xs text-slate-500">Classroom & Special Care Notes</dt>
                      <dd className="text-sm text-slate-800 mt-0.5">{student.healthProfile.specialCareNotes}</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>

            {/* Annual Health Checkup Log */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-950 border-b border-slate-200 pb-3">
                Annual School Health Camp Checkups
              </h3>
              {(student.healthCheckups ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">No health camp checkups logged yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-y border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Date</th>
                        <th className="px-3 py-2 font-semibold text-right">Height</th>
                        <th className="px-3 py-2 font-semibold text-right">Weight</th>
                        <th className="px-3 py-2 font-semibold">Vision</th>
                        <th className="px-3 py-2 font-semibold">Dental</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(student.healthCheckups ?? []).map((c) => (
                        <tr key={c.id}>
                          <td className="px-3 py-2 font-mono-tabular text-slate-800">{c.date}</td>
                          <td className="px-3 py-2 text-right font-mono-tabular">{c.heightCm} cm</td>
                          <td className="px-3 py-2 text-right font-mono-tabular">{c.weightKg} kg</td>
                          <td className="px-3 py-2 text-slate-700">{c.visionStatus}</td>
                          <td className="px-3 py-2 text-slate-700">{c.dentalStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {canEditHealth && (
                <form onSubmit={handleAddCheckup} className="pt-4 border-t border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">Log New Health Checkup</p>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                    <input type="date" aria-label="Checkup date" value={checkupDate} onChange={(e) => setCheckupDate(e.target.value)} className="px-2.5 py-2 border border-slate-200 rounded-lg" />
                    <input type="number" aria-label="Height in cm" value={checkupHeight} onChange={(e) => setCheckupHeight(e.target.value)} placeholder="Height (cm)" className="px-2.5 py-2 border border-slate-200 rounded-lg font-mono-tabular" />
                    <input type="number" aria-label="Weight in kg" value={checkupWeight} onChange={(e) => setCheckupWeight(e.target.value)} placeholder="Weight (kg)" className="px-2.5 py-2 border border-slate-200 rounded-lg font-mono-tabular" />
                    <input type="text" aria-label="Vision status" value={checkupVision} onChange={(e) => setCheckupVision(e.target.value)} placeholder="Vision" className="px-2.5 py-2 border border-slate-200 rounded-lg" />
                    <input type="text" aria-label="Dental status" value={checkupDental} onChange={(e) => setCheckupDental(e.target.value)} placeholder="Dental" className="px-2.5 py-2 border border-slate-200 rounded-lg" />
                  </div>
                  <button type="submit" className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg">
                    <Plus className="w-3.5 h-3.5" /> Record Checkup
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Right Column: Document Verification Checklist & Issued Certificates */}
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-sm font-bold text-slate-950">Document Verification Vault</h3>
                <p className="text-xs text-slate-500">
                  {docStats.verifiedCount}/{docStats.totalCount} verified · Aadhaar strictly optional
                </p>
              </div>
              <div className="space-y-2.5 text-xs">
                {(
                  [
                    ['birthCertificate', 'Birth Certificate'],
                    ['previousRecords', 'Previous School Record / Marksheet'],
                    ['transferCertificate', 'Transfer Certificate (TC)'],
                    ['photographs', '2 Passport Photographs'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-2 py-1 text-slate-800">
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      disabled={!canEditDocs}
                      checked={student.documents[key]}
                      onChange={(e) =>
                        updateStudentProfileDetails(student.studentId, {
                          documents: { ...student.documents, [key]: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-[#1557C0]"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-950">Issue & Print Certificates</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleIssueAndPrintCert('Bonafide Certificate')}
                  className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
                >
                  Bonafide Cert
                </button>
                <button
                  type="button"
                  onClick={() => handleIssueAndPrintCert('Character Certificate')}
                  className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
                >
                  Character Cert
                </button>
                <button
                  type="button"
                  onClick={() => handleIssueAndPrintCert('Transfer Certificate')}
                  className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
                >
                  Transfer Cert (TC)
                </button>
              </div>

              {(student.issuedCertificates ?? []).length > 0 && (
                <div className="pt-3 border-t border-slate-200 divide-y divide-slate-100 text-xs">
                  {(student.issuedCertificates ?? []).map((c) => (
                    <div key={c.id} className="py-2">
                      <p className="font-semibold text-slate-900">{c.certKind}</p>
                      <p className="text-slate-500 font-mono-tabular">{c.serialNo} · {c.issuedAt}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: PTM NOTES, BEHAVIOR & CO-CURRICULAR ACHIEVEMENTS */}
      {activeTab === 'notes_activities' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* PTM & Teacher Observation Log */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-950">PTM & Teacher Observation Log</h3>
              <p className="text-xs text-slate-500">
                Visible only to Principal, School Admin, and Teachers (never exposed to finance-only accounts).
              </p>
            </div>

            {canEditNotes && (
              <form onSubmit={handleAddNote} className="space-y-3 bg-slate-50 border border-slate-200 rounded-lg p-4">
                <p className="text-xs font-semibold text-slate-800">Add PTM or Teacher Note</p>
                {noteError && <p className="text-xs text-red-700">{noteError}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    aria-label="Note category"
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value as StudentObservationNote['category'])}
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="ptm">Parent-Teacher Meeting (PTM)</option>
                    <option value="academic">Academic Progress</option>
                    <option value="commendation">Commendation / Merit</option>
                    <option value="behavior">Behavior / Counseling</option>
                  </select>
                  <input
                    type="text"
                    aria-label="Observation note title"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Short heading *"
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <textarea
                  rows={2}
                  aria-label="Observation note details"
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Write teacher observation, PTM feedback, or action items..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {noteCategory === 'ptm' ? (
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={noteParentAttended}
                        onChange={(e) => setNoteParentAttended(e.target.checked)}
                        className="accent-[#1557C0]"
                      />
                      Guardian attended PTM in person
                    </label>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" /> Save Note
                  </button>
                </div>
              </form>
            )}

            {(student.observationNotes ?? []).length === 0 ? (
              <p className="text-xs text-slate-500">No observation or PTM notes logged yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {(student.observationNotes ?? []).map((n) => (
                  <article key={n.id} className="py-3.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular">{n.date}</span>
                      <span className="uppercase font-semibold text-slate-700">
                        {n.category}{n.parentAttended ? ' · Parent Attended' : ''}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-950">{n.title}</h4>
                    <p className="text-xs text-slate-700 leading-relaxed">{n.note}</p>
                    <p className="text-[11px] text-slate-400">Logged by {n.authorName}</p>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Co-Curriculars, Sports & Achievements */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-950 inline-flex items-center gap-2">
                <Award className="w-4 h-4 text-[#1557C0]" />
                Co-Curriculars & Achievements
              </h3>
              <p className="text-xs text-slate-500">Sports, cultural events, arts, and student leadership roles.</p>
            </div>

            {canEditAchievements && (
              <form onSubmit={handleAddAchievement} className="space-y-3 bg-slate-50 border border-slate-200 rounded-lg p-4">
                <p className="text-xs font-semibold text-slate-800">Record Achievement or Role</p>
                {achError && <p className="text-xs text-red-700">{achError}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    aria-label="Achievement category"
                    value={achCategory}
                    onChange={(e) => setAchCategory(e.target.value as StudentAchievement['category'])}
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="academic">Academic Merit</option>
                    <option value="sports">Sports & Athletics</option>
                    <option value="cultural">Cultural & Debate</option>
                    <option value="art">Drawing & Craft</option>
                    <option value="leadership">Leadership / Monitor</option>
                  </select>
                  <input
                    type="date"
                    aria-label="Achievement date"
                    value={achDate}
                    onChange={(e) => setAchDate(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white font-mono-tabular"
                  />
                  <input
                    type="text"
                    aria-label="Achievement title"
                    value={achTitle}
                    onChange={(e) => setAchTitle(e.target.value)}
                    placeholder="e.g. 1st Prize — Science Quiz *"
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                  <input
                    type="text"
                    aria-label="Event or competition level"
                    value={achLevel}
                    onChange={(e) => setAchLevel(e.target.value)}
                    placeholder="Event / Level"
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <input
                  type="text"
                  aria-label="Achievement remarks"
                  value={achRemarks}
                  onChange={(e) => setAchRemarks(e.target.value)}
                  placeholder="Optional remarks or certificate note"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Achievement
                  </button>
                </div>
              </form>
            )}

            {(student.achievements ?? []).length === 0 ? (
              <p className="text-xs text-slate-500">No achievements or co-curricular records logged yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {(student.achievements ?? []).map((a) => (
                  <article key={a.id} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="uppercase font-semibold text-[#1557C0]">{a.category}</span>
                      <span className="font-mono-tabular">{a.date}</span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-950">{a.title}</h4>
                    <p className="text-xs text-slate-600">{a.level}{a.remarks ? ` · ${a.remarks}` : ''}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
