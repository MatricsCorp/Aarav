import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMonthlyAttendanceCalendar,
  canEditStudentProfileSection,
  computeDocumentCompleteness,
  detectAttendanceRisk,
  getStudentInitials,
  getStudentSiblings,
  getVisibleProfileTabsForRole,
} from './studentProfileEngine';
import type { AttendanceRecord, Student } from '../types/school';

const sampleStudent: Student = {
  studentId: 'ANPS-2026-0001',
  admissionNo: 'ADM-2024-014',
  fullName: 'Aarav Sahu',
  dob: '2016-05-14',
  gender: 'Male',
  address: 'Nagarda, CG',
  admissionDate: '2024-04-03',
  session: '2026-27',
  className: 'Class 5',
  section: 'A',
  rollNumber: 1,
  subjects: ['Hindi', 'English', 'Mathematics'],
  status: 'active',
  guardianId: 'GRD-001',
  fatherName: 'Ramesh Sahu',
  motherName: 'Sunita Sahu',
  primaryGuardianName: 'Ramesh Sahu',
  relationship: 'Father',
  primaryPhone: '9826100101',
  emergencyContact: '9826100101',
  whatsappAvailable: true,
  smsAvailable: true,
  internetAvailable: true,
  guardianTier: 'digital',
  preferredLanguage: 'hi',
  preferredChannel: 'app',
  documents: {
    birthCertificate: true,
    previousRecords: true,
    transferCertificate: false,
    photographs: true,
  },
  concessionPercent: 0,
  promotionHistory: [],
};

const siblingStudent: Student = {
  ...sampleStudent,
  studentId: 'ANPS-2026-0002',
  fullName: 'Ananya Sahu',
  className: 'Class 3',
};

const unrelatedStudent: Student = {
  ...sampleStudent,
  studentId: 'ANPS-2026-0003',
  fullName: 'Priya Kashyap',
  guardianId: 'GRD-002',
};

test('RBAC tab visibility isolates fees from teachers and health/notes from accountants', () => {
  const adminTabs = getVisibleProfileTabsForRole('principal');
  assert.equal(adminTabs.length, 7);

  const teacherTabs = getVisibleProfileTabsForRole('teacher');
  assert.equal(teacherTabs.includes('fees_welfare'), false);
  assert.equal(teacherTabs.includes('attendance'), true);
  assert.equal(teacherTabs.includes('health_docs'), true);
  assert.equal(teacherTabs.includes('notes_activities'), true);

  const accountantTabs = getVisibleProfileTabsForRole('accountant');
  assert.equal(accountantTabs.includes('fees_welfare'), true);
  assert.equal(accountantTabs.includes('health_docs'), false);
  assert.equal(accountantTabs.includes('notes_activities'), false);

  assert.equal(canEditStudentProfileSection('teacher', 'notes'), true);
  assert.equal(canEditStudentProfileSection('teacher', 'documents'), false);
  assert.equal(canEditStudentProfileSection('accountant', 'health'), false);
  assert.equal(canEditStudentProfileSection('principal', 'core'), true);
});

test('Monthly attendance calendar computes accurate day grid, counts, and percentage', () => {
  const records: AttendanceRecord[] = [
    { id: '1', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', date: '2026-12-01', status: 'present', markedBy: 'T1', markedAt: '2026-12-01', synced: true },
    { id: '2', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', date: '2026-12-02', status: 'late', markedBy: 'T1', markedAt: '2026-12-02', synced: true },
    { id: '3', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', date: '2026-12-03', status: 'half_day', markedBy: 'T1', markedAt: '2026-12-03', synced: true },
    { id: '4', studentId: 'ANPS-2026-0001', guardianId: 'GRD-001', className: 'Class 5', section: 'A', date: '2026-12-04', status: 'absent', markedBy: 'T1', markedAt: '2026-12-04', synced: true },
  ];

  const cal = buildMonthlyAttendanceCalendar(records, 'ANPS-2026-0001', '2026-12');
  assert.equal(cal.days.length, 31);
  assert.equal(cal.counts.present, 1);
  assert.equal(cal.counts.late, 1);
  assert.equal(cal.counts.half_day, 1);
  assert.equal(cal.counts.absent, 1);
  assert.equal(cal.counts.totalMarked, 4);
  // (1 + 1 + 0.5) / 4 = 62.5% -> 63%
  assert.equal(cal.monthlyPercentage, 63);
  assert.equal(cal.days[3].status, 'absent');
  assert.equal(cal.days[4].status, 'unmarked');
});

test('Early-warning attendance detector flags 3 consecutive absences and sub-75% attendance', () => {
  const records: AttendanceRecord[] = [
    { id: '1', studentId: 'ANPS-2026-0004', guardianId: 'GRD-003', className: 'Class 5', section: 'A', date: '2026-12-07', status: 'present', markedBy: 'T1', markedAt: '2026-12-07', synced: true },
    { id: '2', studentId: 'ANPS-2026-0004', guardianId: 'GRD-003', className: 'Class 5', section: 'A', date: '2026-12-08', status: 'absent', markedBy: 'T1', markedAt: '2026-12-08', synced: true },
    { id: '3', studentId: 'ANPS-2026-0004', guardianId: 'GRD-003', className: 'Class 5', section: 'A', date: '2026-12-09', status: 'absent', markedBy: 'T1', markedAt: '2026-12-09', synced: true },
    { id: '4', studentId: 'ANPS-2026-0004', guardianId: 'GRD-003', className: 'Class 5', section: 'A', date: '2026-12-10', status: 'absent', markedBy: 'T1', markedAt: '2026-12-10', synced: true },
  ];

  const risk = detectAttendanceRisk(records, 'ANPS-2026-0004');
  assert.equal(risk.atRisk, true);
  assert.equal(risk.belowThreshold, true);
  assert.equal(risk.hasConsecutiveAbsenceAlert, true);
  assert.equal(risk.currentConsecutiveAbsences, 3);
  assert.equal(risk.percentage, 25);
});

test('Sibling discovery, document completeness, and initials work accurately', () => {
  const siblings = getStudentSiblings([sampleStudent, siblingStudent, unrelatedStudent], sampleStudent);
  assert.equal(siblings.length, 1);
  assert.equal(siblings[0].studentId, 'ANPS-2026-0002');

  const docs = computeDocumentCompleteness(sampleStudent);
  assert.equal(docs.verifiedCount, 3);
  assert.equal(docs.totalCount, 4);
  assert.equal(docs.percentage, 75);
  assert.deepEqual(docs.missingKeys, ['transferCertificate']);

  assert.equal(getStudentInitials('Aarav Sahu'), 'AS');
  assert.equal(getStudentInitials('Priya'), 'PR');
});
