import type {
  AttendanceRecord,
  AttendanceStatus,
  FoundationRecord,
  Student,
  UserRole,
} from '../types/school';

export type StudentProfileTabId =
  | 'overview'
  | 'attendance'
  | 'academics'
  | 'fees_welfare'
  | 'family_safety'
  | 'health_docs'
  | 'notes_activities';

export interface AttendanceCalendarDay {
  date: string;
  dayOfMonth: number;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  status: AttendanceStatus | 'unmarked';
  remarks?: string;
}

export interface MonthlyAttendanceSummary {
  yearMonth: string; // YYYY-MM
  leadingBlankDays: number;
  days: AttendanceCalendarDay[];
  counts: {
    present: number;
    absent: number;
    late: number;
    half_day: number;
    leave: number;
    totalMarked: number;
  };
  monthlyPercentage: number;
}

export interface AttendanceRiskReport {
  totalDays: number;
  presentEquivalent: number;
  percentage: number;
  currentConsecutiveAbsences: number;
  maxConsecutiveAbsences: number;
  belowThreshold: boolean;
  hasConsecutiveAbsenceAlert: boolean;
  atRisk: boolean;
  reasonEn: string;
  reasonHi: string;
}

export interface DocumentCompleteness {
  verifiedCount: number;
  totalCount: number;
  percentage: number;
  missingKeys: ('birthCertificate' | 'previousRecords' | 'transferCertificate' | 'photographs')[];
}

const ALL_TABS: StudentProfileTabId[] = [
  'overview',
  'attendance',
  'academics',
  'fees_welfare',
  'family_safety',
  'health_docs',
  'notes_activities',
];

/**
 * Role-based privacy matrix for Student 360° Profile tabs.
 * Prevents leaking sensitive fee ledgers to subject teachers or private medical/behavior notes to finance staff.
 */
export function getVisibleProfileTabsForRole(role: UserRole): StudentProfileTabId[] {
  switch (role) {
    case 'super_admin':
    case 'principal':
    case 'school_admin':
      return ALL_TABS;
    case 'teacher':
    case 'class_teacher':
      return ['overview', 'attendance', 'academics', 'family_safety', 'health_docs', 'notes_activities'];
    case 'accountant':
      return ['overview', 'fees_welfare', 'family_safety'];
    case 'office_staff':
    case 'librarian':
    case 'transport_manager':
      return ['overview', 'attendance', 'family_safety', 'health_docs'];
    case 'guardian':
    case 'student':
      return ['overview', 'attendance', 'academics', 'fees_welfare', 'family_safety'];
    default:
      return ['overview'];
  }
}

export function canEditStudentProfileSection(
  role: UserRole,
  section: 'core' | 'health' | 'pickups' | 'documents' | 'notes' | 'achievements'
): boolean {
  if (role === 'super_admin' || role === 'principal' || role === 'school_admin') {
    return true;
  }
  if (role === 'office_staff') {
    return section === 'core' || section === 'pickups' || section === 'documents' || section === 'health';
  }
  if (role === 'teacher' || role === 'class_teacher') {
    return section === 'notes' || section === 'achievements' || section === 'health';
  }
  return false;
}

/**
 * Builds a complete month grid (YYYY-MM) for a single student with status counts and monthly percentage.
 */
export function buildMonthlyAttendanceCalendar(
  records: AttendanceRecord[],
  studentId: string,
  yearMonth: string
): MonthlyAttendanceSummary {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr) || 2026;
  const month = Number(monthStr) || 1; // 1-12

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  const byDate = new Map<string, AttendanceRecord>();
  for (const r of records) {
    if (r.studentId === studentId && r.date.startsWith(yearMonth)) {
      byDate.set(r.date, r);
    }
  }

  const counts = {
    present: 0,
    absent: 0,
    late: 0,
    half_day: 0,
    leave: 0,
    totalMarked: 0,
  };

  const days: AttendanceCalendarDay[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dow = new Date(Date.UTC(year, month - 1, d)).getUTCDay();
    const rec = byDate.get(iso);
    const status: AttendanceStatus | 'unmarked' = rec ? rec.status : 'unmarked';
    if (rec) {
      counts[rec.status] += 1;
      counts.totalMarked += 1;
    }
    days.push({
      date: iso,
      dayOfMonth: d,
      dayOfWeek: dow,
      status,
      remarks: rec?.remarks,
    });
  }

  const presentUnits = counts.present + counts.late + counts.half_day * 0.5;
  const monthlyPercentage =
    counts.totalMarked === 0 ? 100 : Math.round((presentUnits / counts.totalMarked) * 100);

  return {
    yearMonth,
    leadingBlankDays: firstDayOfWeek,
    days,
    counts,
    monthlyPercentage,
  };
}

/**
 * Evaluates early-warning attendance risks:
 * - Below 75% overall attendance (when at least 3 days are recorded)
 * - 3 or more consecutive absences (most recent streak or historical peak)
 */
export function detectAttendanceRisk(
  records: AttendanceRecord[],
  studentId: string,
  minPercentageThreshold = 75,
  consecutiveAbsenceThreshold = 3
): AttendanceRiskReport {
  const mine = records
    .filter((r) => r.studentId === studentId)
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalDays = mine.length;
  let presentEquivalent = 0;
  let maxConsecutiveAbsences = 0;
  let runningAbsences = 0;

  for (const r of mine) {
    if (r.status === 'present' || r.status === 'late') {
      presentEquivalent += 1;
      runningAbsences = 0;
    } else if (r.status === 'half_day') {
      presentEquivalent += 0.5;
      runningAbsences = 0;
    } else if (r.status === 'absent') {
      runningAbsences += 1;
      if (runningAbsences > maxConsecutiveAbsences) {
        maxConsecutiveAbsences = runningAbsences;
      }
    } else {
      // Approved leave breaks unexcused absence streak
      runningAbsences = 0;
    }
  }

  const currentConsecutiveAbsences = runningAbsences;
  const percentage = totalDays === 0 ? 100 : Math.round((presentEquivalent / totalDays) * 100);
  const belowThreshold = totalDays >= 3 && percentage < minPercentageThreshold;
  const hasConsecutiveAbsenceAlert = currentConsecutiveAbsences >= consecutiveAbsenceThreshold;
  const atRisk = belowThreshold || hasConsecutiveAbsenceAlert;

  let reasonEn = 'Attendance is regular and healthy.';
  let reasonHi = 'उपस्थिति नियमित और संतोषजनक है।';

  if (hasConsecutiveAbsenceAlert && belowThreshold) {
    reasonEn = `Absent ${currentConsecutiveAbsences} consecutive days and overall attendance (${percentage}%) is below ${minPercentageThreshold}%. Office follow-up call recommended.`;
    reasonHi = `लगातार ${currentConsecutiveAbsences} दिन अनुपस्थित और कुल उपस्थिति (${percentage}%) ${minPercentageThreshold}% से कम है। अभिभावक को फ़ोन करें।`;
  } else if (hasConsecutiveAbsenceAlert) {
    reasonEn = `Absent for ${currentConsecutiveAbsences} consecutive school days. Recommend office check-in call with guardian.`;
    reasonHi = `लगातार ${currentConsecutiveAbsences} विद्यालय दिवसों से अनुपस्थित। अभिभावक से फ़ोन संपर्क की अनुशंसा।`;
  } else if (belowThreshold) {
    reasonEn = `Overall attendance (${percentage}%) is below the ${minPercentageThreshold}% benchmark.`;
    reasonHi = `कुल उपस्थिति (${percentage}%) ${minPercentageThreshold}% के मानक से कम है।`;
  }

  return {
    totalDays,
    presentEquivalent,
    percentage,
    currentConsecutiveAbsences,
    maxConsecutiveAbsences,
    belowThreshold,
    hasConsecutiveAbsenceAlert,
    atRisk,
    reasonEn,
    reasonHi,
  };
}

export function getStudentSiblings(students: Student[], target: Student): Student[] {
  return students.filter(
    (s) => s.guardianId === target.guardianId && s.studentId !== target.studentId
  );
}

export function computeDocumentCompleteness(student: Student): DocumentCompleteness {
  const keys: ('birthCertificate' | 'previousRecords' | 'transferCertificate' | 'photographs')[] = [
    'birthCertificate',
    'previousRecords',
    'transferCertificate',
    'photographs',
  ];
  const missingKeys = keys.filter((k) => !student.documents[k]);
  const verifiedCount = keys.length - missingKeys.length;
  return {
    verifiedCount,
    totalCount: keys.length,
    percentage: Math.round((verifiedCount / keys.length) * 100),
    missingKeys,
  };
}

/**
 * Matches Foundation aid records relevant to a student (explicitly mentioning name/ID/class or scholarship tag).
 */
export function getRelatedFoundationAid(
  records: FoundationRecord[],
  student: Student
): FoundationRecord[] {
  const firstName = student.fullName.split(' ')[0]?.toLowerCase() ?? '';
  const classToken = student.className.toLowerCase();
  const hasFoundationScholarship =
    (student.scholarshipTag?.toLowerCase().includes('foundation') ?? false) ||
    student.concessionPercent >= 25;

  return records.filter((rec) => {
    if (rec.recordType === 'donation') return false;
    if (rec.beneficiaryStudentId && rec.beneficiaryStudentId === student.studentId) {
      return true;
    }
    const hay = `${rec.title} ${rec.beneficiarySummary} ${rec.itemsDistributed ?? ''}`.toLowerCase();
    if (hay.includes(student.studentId.toLowerCase()) || (firstName && hay.includes(firstName))) {
      return true;
    }
    if (hay.includes(classToken)) return true;
    if (hasFoundationScholarship && rec.recordType === 'scholarship') return true;
    return false;
  });
}

export function getStudentInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
