import type {
  AttendanceRecord,
  AttendanceStatus,
  ExamResult,
  FeeStructure,
  FeeTransaction,
  GradingRule,
  GuardianChannel,
  Language,
  NotificationJob,
  Permission,
  SchoolState,
  Student,
  SubjectMark,
  TimetableSlot,
  UserRole,
} from '../types/school';

export const ALL_PERMISSIONS: Permission[] = [
  'view_dashboard',
  'manage_settings',
  'manage_roles',
  'view_students',
  'manage_admissions',
  'promote_students',
  'mark_attendance',
  'correct_attendance',
  'manage_academics',
  'collect_fees',
  'reverse_fees',
  'manage_expenses',
  'enter_marks',
  'approve_results',
  'manage_notices',
  'manage_communications',
  'view_parent_portal',
  'manage_staff_hr',
  'manage_library',
  'manage_transport',
  'manage_inventory',
  'manage_visitors',
  'manage_foundation',
  'use_ai_assistant',
  'view_audit_logs',
];

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  super_admin: [...ALL_PERMISSIONS],
  principal: [
    'view_dashboard',
    'manage_settings',
    'view_students',
    'manage_admissions',
    'promote_students',
    'mark_attendance',
    'correct_attendance',
    'manage_academics',
    'collect_fees',
    'reverse_fees',
    'manage_expenses',
    'enter_marks',
    'approve_results',
    'manage_notices',
    'manage_communications',
    'manage_staff_hr',
    'manage_inventory',
    'manage_visitors',
    'manage_foundation',
    'use_ai_assistant',
    'view_audit_logs',
  ],
  school_admin: [
    'view_dashboard',
    'view_students',
    'manage_admissions',
    'promote_students',
    'correct_attendance',
    'manage_academics',
    'manage_notices',
    'manage_communications',
    'manage_inventory',
    'manage_visitors',
    'use_ai_assistant',
    'view_audit_logs',
  ],
  accountant: [
    'view_dashboard',
    'view_students',
    'collect_fees',
    'reverse_fees',
    'manage_expenses',
    'manage_communications',
    'manage_foundation',
    'use_ai_assistant',
  ],
  teacher: [
    'view_dashboard',
    'view_students',
    'mark_attendance',
    'manage_academics',
    'enter_marks',
    'manage_communications',
    'use_ai_assistant',
  ],
  class_teacher: [
    'view_dashboard',
    'view_students',
    'mark_attendance',
    'manage_academics',
    'enter_marks',
    'manage_communications',
    'use_ai_assistant',
  ],
  office_staff: [
    'view_dashboard',
    'view_students',
    'manage_admissions',
    'manage_notices',
    'manage_communications',
    'manage_visitors',
    'manage_inventory',
    'use_ai_assistant',
  ],
  librarian: ['view_dashboard', 'view_students', 'manage_library'],
  transport_manager: ['view_dashboard', 'view_students', 'manage_transport'],
  guardian: ['view_parent_portal'],
  student: ['view_parent_portal'],
};

export function hasPermission(
  role: UserRole,
  permission: Permission,
  matrix: Record<UserRole, Permission[]> = DEFAULT_ROLE_PERMISSIONS
): boolean {
  const perms = matrix[role] ?? [];
  return perms.includes(permission);
}

export function generatePermanentStudentId(session: string, existingIds: string[]): string {
  const year = session.split('-')[0] || String(new Date().getFullYear());
  const prefix = `ANPS-${year}-`;
  let maxSeq = 0;
  for (const id of existingIds) {
    if (id.startsWith(prefix)) {
      const n = Number.parseInt(id.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function generateReceiptNumber(session: string, existingReceipts: string[], prefixCode = 'RCP'): string {
  const year = session.split('-')[0] || String(new Date().getFullYear());
  const prefix = `${prefixCode}-${year}-`;
  let maxSeq = 0;
  for (const r of existingReceipts) {
    if (r.startsWith(prefix)) {
      const n = Number.parseInt(r.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function makeAttendanceId(studentId: string, date: string): string {
  return `${studentId}_${date}`;
}

export function upsertAttendancePreventingDuplicates(
  existing: AttendanceRecord[],
  incoming: AttendanceRecord,
  allowCorrection: boolean
): { records: AttendanceRecord[]; status: 'created' | 'corrected' | 'duplicate_blocked' } {
  const deterministicId = makeAttendanceId(incoming.studentId, incoming.date);
  const idx = existing.findIndex((r) => r.id === deterministicId || (r.studentId === incoming.studentId && r.date === incoming.date));
  if (idx === -1) {
    return {
      records: [{ ...incoming, id: deterministicId }, ...existing],
      status: 'created',
    };
  }
  if (!allowCorrection) {
    return { records: existing, status: 'duplicate_blocked' };
  }
  const updated = [...existing];
  updated[idx] = {
    ...existing[idx],
    status: incoming.status,
    remarks: incoming.remarks,
    correctedBy: incoming.markedBy,
    correctedAt: incoming.markedAt,
    synced: incoming.synced,
  };
  return { records: updated, status: 'corrected' };
}

export function calculateAttendancePercentage(
  records: AttendanceRecord[],
  studentId: string
): { totalDays: number; presentDays: number; absentDays: number; percentage: number } {
  const studentRecs = records.filter((r) => r.studentId === studentId);
  if (studentRecs.length === 0) {
    return { totalDays: 0, presentDays: 0, absentDays: 0, percentage: 100 };
  }
  let presentWeight = 0;
  let absentDays = 0;
  for (const r of studentRecs) {
    if (r.status === 'present' || r.status === 'late') presentWeight += 1;
    else if (r.status === 'half_day') presentWeight += 0.5;
    else if (r.status === 'absent') absentDays += 1;
  }
  return {
    totalDays: studentRecs.length,
    presentDays: Math.round(presentWeight * 10) / 10,
    absentDays,
    percentage: Math.round((presentWeight / studentRecs.length) * 1000) / 10,
  };
}

export function calculateStudentFeeSummary(
  student: Student,
  feeStructures: FeeStructure[],
  transactions: FeeTransaction[]
): {
  grossAnnualFee: number;
  concessionAmount: number;
  netPayable: number;
  totalPaid: number;
  totalReversed: number;
  outstandingBalance: number;
} {
  const structure = feeStructures.find((f) => f.className === student.className && f.session === student.session)
    ?? feeStructures.find((f) => f.className === student.className);

  const baseTuition = structure ? structure.tuitionAnnual + structure.examFee : 0;
  const transportFee = structure && student.transportRouteId ? structure.transportAnnual : 0;
  const grossAnnualFee = baseTuition + transportFee;
  const concessionAmount = Math.round((grossAnnualFee * Math.min(Math.max(student.concessionPercent, 0), 100)) / 100);
  const netPayable = Math.max(0, grossAnnualFee - concessionAmount);

  const studentTxs = transactions.filter((t) => t.studentId === student.studentId);
  let totalPaid = 0;
  let totalReversed = 0;
  for (const tx of studentTxs) {
    if (tx.entryType === 'payment' || tx.entryType === 'waiver') {
      totalPaid += tx.amount;
    } else if (tx.entryType === 'reversal' || tx.entryType === 'adjustment') {
      totalPaid += tx.amount; // reversals carry negative amount
      if (tx.amount < 0) totalReversed += Math.abs(tx.amount);
    }
  }

  return {
    grossAnnualFee,
    concessionAmount,
    netPayable,
    totalPaid: Math.max(0, totalPaid),
    totalReversed,
    outstandingBalance: Math.max(0, netPayable - totalPaid),
  };
}

export function createImmutableReversal(
  originalTx: FeeTransaction,
  reason: string,
  actorName: string,
  session: string,
  existingReceipts: string[]
): FeeTransaction {
  if (originalTx.entryType !== 'payment') {
    throw new Error('Only confirmed payment receipts can be reversed.');
  }
  const receiptNumber = generateReceiptNumber(session, existingReceipts, 'REV');
  return {
    id: receiptNumber,
    receiptNumber,
    studentId: originalTx.studentId,
    guardianId: originalTx.guardianId,
    entryType: 'reversal',
    amount: -Math.abs(originalTx.amount),
    paymentMode: 'adjustment',
    feeHead: `Reversal of ${originalTx.receiptNumber} (${originalTx.feeHead})`,
    date: new Date().toISOString().slice(0, 10),
    receivedBy: actorName,
    notes: reason.trim() || 'Authorized reversal entry',
    reversedReceiptNumber: originalTx.receiptNumber,
  };
}

export function evaluateExamMarks(
  marks: SubjectMark[],
  gradingRules: GradingRule[]
): {
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  passed: boolean;
} {
  if (marks.length === 0) {
    return { totalObtained: 0, totalMax: 0, percentage: 0, grade: 'N/A', passed: false };
  }
  let totalObtained = 0;
  let totalMax = 0;
  let passed = true;

  for (const m of marks) {
    const score = (m.obtainedMarks || 0) + (m.internalMarks || 0);
    totalObtained += score;
    totalMax += m.maxMarks;
    if (score < m.passingMarks) {
      passed = false;
    }
  }

  const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
  const sortedRules = [...gradingRules].sort((a, b) => b.minPercentage - a.minPercentage);
  const matched = sortedRules.find((r) => percentage >= r.minPercentage) ?? sortedRules[sortedRules.length - 1];
  const grade = passed ? (matched?.grade ?? 'E') : 'E';

  return { totalObtained, totalMax, percentage, grade, passed };
}

export function detectTimetableConflicts(slots: TimetableSlot[]): string[] {
  const conflicts: string[] = [];
  const teacherMap = new Map<string, TimetableSlot>();
  const classMap = new Map<string, TimetableSlot>();

  for (const s of slots) {
    const teacherKey = `${s.day}|${s.period}|${s.teacherName.toLowerCase()}`;
    const classKey = `${s.day}|${s.period}|${s.className}-${s.section}`;
    const prevTeacher = teacherMap.get(teacherKey);
    if (prevTeacher) {
      conflicts.push(
        `Teacher conflict: ${s.teacherName} is scheduled on ${s.day} Period ${s.period} for both ${prevTeacher.className}-${prevTeacher.section} and ${s.className}-${s.section}.`
      );
    } else {
      teacherMap.set(teacherKey, s);
    }

    const prevClass = classMap.get(classKey);
    if (prevClass) {
      conflicts.push(
        `Class conflict: ${s.className}-${s.section} has overlapping subjects (${prevClass.subject} & ${s.subject}) on ${s.day} Period ${s.period}.`
      );
    } else {
      classMap.set(classKey, s);
    }
  }
  return conflicts;
}

export function resolveGuardianChannel(student: Student): GuardianChannel {
  if (student.preferredChannel === 'whatsapp' && student.whatsappAvailable) return 'whatsapp';
  if (student.preferredChannel === 'app' && student.internetAvailable) return 'app';
  if (student.preferredChannel === 'sms' && student.smsAvailable) return 'sms';
  if (student.preferredChannel === 'call') return 'call';
  if (student.preferredChannel === 'print') return 'print';
  if (student.whatsappAvailable) return 'whatsapp';
  if (student.smsAvailable) return 'sms';
  return 'call';
}

export function createAutomatedNotification(
  existingJobs: NotificationJob[],
  params: {
    eventType: NotificationJob['eventType'];
    student: Student;
    idempotencyKey: string;
    messageHi: string;
    messageEn: string;
  }
): { job: NotificationJob | null; duplicatePrevented: boolean } {
  if (existingJobs.some((j) => j.idempotencyKey === params.idempotencyKey)) {
    return { job: null, duplicatePrevented: true };
  }
  const channel = resolveGuardianChannel(params.student);
  const lang: Language = params.student.preferredLanguage;
  const message = lang === 'hi' ? params.messageHi : params.messageEn;

  const job: NotificationJob = {
    id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    idempotencyKey: params.idempotencyKey,
    eventType: params.eventType,
    studentId: params.student.studentId,
    studentName: params.student.fullName,
    guardianName: params.student.primaryGuardianName,
    guardianPhone: params.student.primaryPhone,
    channel: channel === 'app' ? 'in_app' : channel,
    language: lang,
    message,
    deliveryStatus: channel === 'call' ? 'manual_followup' : 'queued',
    providerMode: channel === 'call' || channel === 'print' || channel === 'app' ? 'local' : 'test_mode',
    createdAt: new Date().toISOString(),
    retryCount: 0,
  };
  return { job, duplicatePrevented: false };
}

export function promoteStudentPreservingIdentity(
  student: Student,
  nextSession: string,
  nextClass: string,
  nextSection: string,
  approvedBy: string
): Student {
  return {
    ...student,
    // Permanent Student ID is strictly preserved across sessions
    studentId: student.studentId,
    session: nextSession,
    className: nextClass,
    section: nextSection,
    status: 'active',
    promotionHistory: [
      ...student.promotionHistory,
      {
        fromSession: student.session,
        toSession: nextSession,
        fromClass: `${student.className}-${student.section}`,
        toClass: `${nextClass}-${nextSection}`,
        promotedAt: new Date().toISOString().slice(0, 10),
        approvedBy,
      },
    ],
  };
}

export function getGuardianScopedPortfolio(guardianId: string, state: SchoolState) {
  const children = state.students.filter((s) => s.guardianId === guardianId);
  const childIds = new Set(children.map((c) => c.studentId));
  const childClasses = new Set(children.map((c) => c.className));

  return {
    children,
    attendance: state.attendance.filter((a) => childIds.has(a.studentId)),
    feeTransactions: state.feeTransactions.filter((t) => childIds.has(t.studentId)),
    // Guardians only see PUBLISHED exam results
    examResults: state.examResults.filter((r) => childIds.has(r.studentId) && r.status === 'published'),
    homework: state.homework.filter((h) => childClasses.has(h.className)),
    notices: state.notices.filter(
      (n) => n.audience === 'all' || n.audience === 'guardians' || (n.audience === 'class' && n.targetClass && childClasses.has(n.targetClass))
    ),
    leaveRequests: state.leaveRequests.filter((l) => l.applicantType === 'student' && childIds.has(l.applicantId)),
  };
}

export function summarizeSchoolMetrics(state: SchoolState, todayDate: string) {
  const activeStudents = state.students.filter((s) => s.status === 'active' || s.status === 'admitted');
  const todayAttendance = state.attendance.filter((a) => a.date === todayDate);
  const presentToday = todayAttendance.filter((a) => a.status === 'present' || a.status === 'late').length;
  const absentToday = todayAttendance.filter((a) => a.status === 'absent').length;

  let totalFeesCollected = 0;
  let totalOutstandingFees = 0;
  const collectionByMode: Record<string, number> = { cash: 0, upi: 0, bank_transfer: 0, online: 0 };

  for (const tx of state.feeTransactions) {
    if (tx.entryType === 'payment' || tx.entryType === 'reversal' || tx.entryType === 'adjustment') {
      totalFeesCollected += tx.amount;
      if (tx.paymentMode in collectionByMode && tx.entryType === 'payment') {
        collectionByMode[tx.paymentMode] += tx.amount;
      }
    }
  }

  for (const s of activeStudents) {
    totalOutstandingFees += calculateStudentFeeSummary(s, state.feeStructures, state.feeTransactions).outstandingBalance;
  }

  const totalExpenses = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  const foundationDonations = state.foundationRecords
    .filter((f) => f.recordType === 'donation')
    .reduce((sum, f) => sum + f.amount, 0);
  const foundationDisbursed = state.foundationRecords
    .filter((f) => f.recordType !== 'donation')
    .reduce((sum, f) => sum + f.amount, 0);

  const lowAttendanceStudents = activeStudents.filter(
    (s) => calculateAttendancePercentage(state.attendance, s.studentId).percentage < 75
  );

  return {
    totalEnrolled: activeStudents.length,
    presentToday,
    absentToday,
    attendanceMarkedToday: todayAttendance.length,
    lowAttendanceCount: lowAttendanceStudents.length,
    lowAttendanceStudents: lowAttendanceStudents.map((s) => ({ studentId: s.studentId, fullName: s.fullName, className: s.className })),
    totalFeesCollected,
    totalOutstandingFees,
    collectionByMode,
    totalExpenses,
    schoolNetCashPosition: totalFeesCollected - totalExpenses,
    pendingAdmissions: state.admissions.filter((a) => a.stage !== 'enrolled').length,
    pendingLeaves: state.leaveRequests.filter((l) => l.status === 'pending').length,
    failedOrFollowupNotifications: state.notifications.filter(
      (n) => n.deliveryStatus === 'failed' || n.deliveryStatus === 'retry_required' || n.deliveryStatus === 'manual_followup'
    ).length,
    staffTotal: state.staff.length,
    staffPresent: state.staff.filter((s) => s.todayAttendance === 'present').length,
    staffUnmarked: state.staff.filter((s) => s.todayAttendance === 'unmarked').length,
    // Strictly separated Foundation totals
    foundationDonations,
    foundationDisbursed,
    foundationBalance: foundationDonations - foundationDisbursed,
  };
}

export function formatINR(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}₹${Math.abs(Math.round(amount)).toLocaleString('en-IN')}`;
}
