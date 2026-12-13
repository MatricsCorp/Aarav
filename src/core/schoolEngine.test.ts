import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAttendancePercentage,
  calculateStudentFeeSummary,
  createAutomatedNotification,
  createImmutableReversal,
  detectTimetableConflicts,
  evaluateExamMarks,
  generatePermanentStudentId,
  generateReceiptNumber,
  getGuardianScopedPortfolio,
  hasPermission,
  promoteStudentPreservingIdentity,
  resolveGuardianChannel,
  upsertAttendancePreventingDuplicates,
} from './schoolEngine';
import type { AttendanceRecord, FeeStructure, FeeTransaction, GradingRule, SchoolState, Student, TimetableSlot } from '../types/school';

const sampleStudent: Student = {
  studentId: 'ANPS-2026-0001',
  admissionNo: 'ADM-101',
  fullName: 'Aarav Sahu',
  dob: '2016-04-12',
  gender: 'Male',
  address: 'Ward 3, Nagarda, Janjgir-Champa, CG',
  admissionDate: '2024-04-02',
  session: '2026-27',
  className: 'Class 5',
  section: 'A',
  rollNumber: 1,
  subjects: ['Hindi', 'English', 'Mathematics', 'EVS'],
  status: 'active',
  guardianId: 'GRD-001',
  fatherName: 'Ramesh Sahu',
  motherName: 'Sunita Sahu',
  primaryGuardianName: 'Ramesh Sahu',
  relationship: 'Father',
  primaryPhone: '9826100001',
  emergencyContact: '9826100001',
  whatsappAvailable: true,
  smsAvailable: true,
  internetAvailable: false,
  guardianTier: 'whatsapp_basic',
  preferredLanguage: 'hi',
  preferredChannel: 'whatsapp',
  documents: { birthCertificate: true, previousRecords: true, transferCertificate: false, photographs: true },
  concessionPercent: 10,
  promotionHistory: [],
};

test('RBAC enforces role permissions accurately across roles', () => {
  assert.equal(hasPermission('super_admin', 'manage_roles'), true);
  assert.equal(hasPermission('accountant', 'collect_fees'), true);
  assert.equal(hasPermission('accountant', 'approve_results'), false);
  assert.equal(hasPermission('teacher', 'mark_attendance'), true);
  assert.equal(hasPermission('teacher', 'collect_fees'), false);
  assert.equal(hasPermission('guardian', 'view_parent_portal'), true);
  assert.equal(hasPermission('guardian', 'view_students'), false);
});

test('Permanent Student ID and Receipt Number generators produce sequential unique IDs', () => {
  assert.equal(generatePermanentStudentId('2026-27', ['ANPS-2026-0001', 'ANPS-2026-0004']), 'ANPS-2026-0005');
  assert.equal(generateReceiptNumber('2026-27', ['RCP-2026-0009']), 'RCP-2026-0010');
});

test('Student promotion preserves permanent studentId and records promotion history', () => {
  const promoted = promoteStudentPreservingIdentity(sampleStudent, '2027-28', 'Class 6', 'A', 'Principal');
  assert.equal(promoted.studentId, sampleStudent.studentId);
  assert.equal(promoted.className, 'Class 6');
  assert.equal(promoted.session, '2027-28');
  assert.equal(promoted.promotionHistory.length, 1);
  assert.equal(promoted.promotionHistory[0].fromClass, 'Class 5-A');
  assert.equal(promoted.promotionHistory[0].toClass, 'Class 6-A');
});

test('Attendance prevents duplicate entries for same student and date unless authorized correction', () => {
  const rec: AttendanceRecord = {
    id: 'ANPS-2026-0001_2026-12-11',
    studentId: 'ANPS-2026-0001',
    guardianId: 'GRD-001',
    className: 'Class 5',
    section: 'A',
    date: '2026-12-11',
    status: 'present',
    markedBy: 'Teacher A',
    markedAt: '2026-12-11T09:00:00Z',
    synced: true,
  };
  const first = upsertAttendancePreventingDuplicates([], rec, false);
  assert.equal(first.status, 'created');
  assert.equal(first.records.length, 1);

  const dup = upsertAttendancePreventingDuplicates(first.records, { ...rec, status: 'absent' }, false);
  assert.equal(dup.status, 'duplicate_blocked');
  assert.equal(dup.records[0].status, 'present');

  const corrected = upsertAttendancePreventingDuplicates(first.records, { ...rec, status: 'absent', markedBy: 'Principal' }, true);
  assert.equal(corrected.status, 'corrected');
  assert.equal(corrected.records[0].status, 'absent');
  assert.equal(corrected.records[0].correctedBy, 'Principal');
});

test('Attendance percentage accounts for present, half_day, and absent accurately', () => {
  const records: AttendanceRecord[] = [
    { id: '1', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', date: '2026-12-01', status: 'present', markedBy: 'T', markedAt: '', synced: true },
    { id: '2', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', date: '2026-12-02', status: 'absent', markedBy: 'T', markedAt: '', synced: true },
    { id: '3', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', date: '2026-12-03', status: 'half_day', markedBy: 'T', markedAt: '', synced: true },
    { id: '4', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', date: '2026-12-04', status: 'present', markedBy: 'T', markedAt: '', synced: true },
  ];
  const stats = calculateAttendancePercentage(records, 'ANPS-2026-0001');
  assert.equal(stats.totalDays, 4);
  assert.equal(stats.presentDays, 2.5);
  assert.equal(stats.percentage, 62.5);
});

test('Fee calculation and immutable reversal ledger compute accurate balances without deleting receipts', () => {
  const structures: FeeStructure[] = [
    { id: 'FS-5', session: '2026-27', className: 'Class 5', admissionFee: 500, tuitionAnnual: 6000, examFee: 400, transportAnnual: 2400, installmentPlan: 'quarterly', lateFeePerMonth: 50 },
  ];
  const paymentTx: FeeTransaction = {
    id: 'RCP-2026-0001',
    receiptNumber: 'RCP-2026-0001',
    studentId: 'ANPS-2026-0001',
    guardianId: 'GRD-001',
    entryType: 'payment',
    amount: 2000,
    paymentMode: 'upi',
    feeHead: 'Quarterly Tuition',
    date: '2026-12-10',
    receivedBy: 'Accountant',
  };
  // Gross 6400, 10% concession = 640, Net = 5760, Paid 2000 -> Outstanding 3760
  const before = calculateStudentFeeSummary(sampleStudent, structures, [paymentTx]);
  assert.equal(before.netPayable, 5760);
  assert.equal(before.outstandingBalance, 3760);

  const reversal = createImmutableReversal(paymentTx, 'Duplicate UPI entry', 'Accountant', '2026-27', ['RCP-2026-0001']);
  assert.equal(reversal.amount, -2000);
  assert.equal(reversal.reversedReceiptNumber, 'RCP-2026-0001');

  const after = calculateStudentFeeSummary(sampleStudent, structures, [paymentTx, reversal]);
  assert.equal(after.totalPaid, 0);
  assert.equal(after.totalReversed, 2000);
  assert.equal(after.outstandingBalance, 5760);
});

test('Configurable grading scale calculates percentage, grade, and pass/fail status', () => {
  const rules: GradingRule[] = [
    { grade: 'A+', minPercentage: 90, remarkEn: 'Outstanding', remarkHi: 'उत्कृष्ट' },
    { grade: 'A', minPercentage: 75, remarkEn: 'Very Good', remarkHi: 'बहुत अच्छा' },
    { grade: 'B', minPercentage: 60, remarkEn: 'Good', remarkHi: 'अच्छा' },
    { grade: 'C', minPercentage: 33, remarkEn: 'Pass', remarkHi: 'उत्तीर्ण' },
    { grade: 'E', minPercentage: 0, remarkEn: 'Needs Improvement', remarkHi: 'सुधार आवश्यक' },
  ];
  const passedRes = evaluateExamMarks(
    [
      { subject: 'Hindi', maxMarks: 100, passingMarks: 33, obtainedMarks: 82 },
      { subject: 'Maths', maxMarks: 100, passingMarks: 33, obtainedMarks: 78 },
    ],
    rules
  );
  assert.equal(passedRes.percentage, 80);
  assert.equal(passedRes.grade, 'A');
  assert.equal(passedRes.passed, true);

  const failedRes = evaluateExamMarks(
    [
      { subject: 'Hindi', maxMarks: 100, passingMarks: 33, obtainedMarks: 88 },
      { subject: 'Maths', maxMarks: 100, passingMarks: 33, obtainedMarks: 22 },
    ],
    rules
  );
  assert.equal(failedRes.passed, false);
  assert.equal(failedRes.grade, 'E');
});

test('Timetable conflict detector flags teacher double-booking and class overlaps', () => {
  const slots: TimetableSlot[] = [
    { id: '1', day: 'Monday', period: 1, timeLabel: '09:00', className: 'Class 5', section: 'A', subject: 'Maths', teacherName: 'Suresh Patel', room: 'R1' },
    { id: '2', day: 'Monday', period: 1, timeLabel: '09:00', className: 'Class 6', section: 'A', subject: 'Science', teacherName: 'Suresh Patel', room: 'R2' },
  ];
  const conflicts = detectTimetableConflicts(slots);
  assert.equal(conflicts.length, 1);
  assert.match(conflicts[0], /Teacher conflict/);
});

test('Guardian channel routing respects non-digital fallback and prevents duplicate notifications', () => {
  const nonDigitalStudent: Student = {
    ...sampleStudent,
    whatsappAvailable: false,
    smsAvailable: false,
    internetAvailable: false,
    preferredChannel: 'call',
  };
  assert.equal(resolveGuardianChannel(nonDigitalStudent), 'call');

  const first = createAutomatedNotification([], {
    eventType: 'student_absent',
    student: sampleStudent,
    idempotencyKey: 'absent_ANPS-2026-0001_2026-12-11',
    messageHi: 'आरव आज अनुपस्थित है।',
    messageEn: 'Aarav is absent today.',
  });
  assert.equal(first.duplicatePrevented, false);
  assert.equal(first.job?.channel, 'whatsapp');

  const second = createAutomatedNotification([first.job!], {
    eventType: 'student_absent',
    student: sampleStudent,
    idempotencyKey: 'absent_ANPS-2026-0001_2026-12-11',
    messageHi: 'आरव आज अनुपस्थित है।',
    messageEn: 'Aarav is absent today.',
  });
  assert.equal(second.duplicatePrevented, true);
  assert.equal(second.job, null);
});

test('Parent portal strictly isolates guardian children and hides unpublished exam results', () => {
  const otherStudent: Student = { ...sampleStudent, studentId: 'ANPS-2026-0002', guardianId: 'GRD-002', fullName: 'Other Child' };
  const mockState = {
    students: [sampleStudent, otherStudent],
    attendance: [],
    feeTransactions: [],
    examResults: [
      { id: 'EX1', examId: 'HY', examName: 'Half Yearly', session: '2026-27', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', marks: [], totalObtained: 80, totalMax: 100, percentage: 80, grade: 'A', passed: true, attendancePercent: 92, teacherRemark: 'Good', status: 'draft', enteredBy: 'T' },
      { id: 'EX2', examId: 'UT1', examName: 'Unit Test 1', session: '2026-27', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', marks: [], totalObtained: 85, totalMax: 100, percentage: 85, grade: 'A', passed: true, attendancePercent: 94, teacherRemark: 'Good', status: 'published', enteredBy: 'T' },
      { id: 'EX3', examId: 'UT1', examName: 'Unit Test 1', session: '2026-27', studentId: 'ANPS-2026-0002', guardianId: 'GRD-002', className: 'Class 5', section: 'A', marks: [], totalObtained: 90, totalMax: 100, percentage: 90, grade: 'A+', passed: true, attendancePercent: 98, teacherRemark: 'Great', status: 'published', enteredBy: 'T' },
    ],
    homework: [],
    notices: [],
    leaveRequests: [],
  } as unknown as SchoolState;

  const scoped = getGuardianScopedPortfolio('GRD-001', mockState);
  assert.equal(scoped.children.length, 1);
  assert.equal(scoped.children[0].studentId, 'ANPS-2026-0001');
  assert.equal(scoped.examResults.length, 1);
  assert.equal(scoped.examResults[0].id, 'EX2');
});
