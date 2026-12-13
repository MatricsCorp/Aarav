import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConsolidatedDigestBatch,
  buildConsolidatedFeeReminderBatch,
  buildMonthlyCostReport,
  calculate1000StudentMonthlyBenchmark,
  createOptimizedNotifications,
  DEFAULT_COMMUNICATION_POLICY,
  resolveParentSelfServiceQuery,
  selectOptimalChannel,
  shouldTriggerAttendanceAlert,
} from './notificationEngine';
import { createInitialSchoolState } from '../data/seedData';

test('Requirement 4: attendance alerts fire only for exceptional statuses, never routine present by default', () => {
  assert.equal(shouldTriggerAttendanceAlert('absent', DEFAULT_COMMUNICATION_POLICY), true);
  assert.equal(shouldTriggerAttendanceAlert('late', DEFAULT_COMMUNICATION_POLICY), true);
  assert.equal(shouldTriggerAttendanceAlert('half_day', DEFAULT_COMMUNICATION_POLICY), true);
  assert.equal(shouldTriggerAttendanceAlert('present', DEFAULT_COMMUNICATION_POLICY), false);
});

test('Requirement 3 & 13: routine alerts target primary guardian only, while emergency overrides budget cap and notifies secondary guardian too', () => {
  const state = createInitialSchoolState();
  const aarav = state.students.find((s) => s.studentId === 'ANPS-2026-0001')!;
  assert.ok(aarav.secondaryPhone, 'Seed student should have a secondary emergency phone');

  // Routine alert -> single primary guardian job only, routed free via Push/Portal
  const routine = createOptimizedNotifications([], {
    eventType: 'homework_digest',
    student: aarav,
    idempotencyKey: 'routine_test_1',
    priority: 'routine',
    policy: DEFAULT_COMMUNICATION_POLICY,
    currentMonthSpendInr: 0,
    messageEn: 'Daily digest',
    messageHi: 'दैनिक सार',
  });
  assert.equal(routine.jobs.length, 1);
  assert.equal(routine.jobs[0].recipientTier, 'primary');
  assert.equal(routine.jobs[0].totalCostInr, 0);
  assert.notEqual(routine.jobs[0].channel, 'whatsapp');

  // Emergency alert even when budget cap is ₹1 and currentMonthSpendInr is ₹5000 -> NEVER suppressed, reaches both primary & secondary
  const tightPolicy = { ...DEFAULT_COMMUNICATION_POLICY, monthlyBudgetLimitInr: 1, autoDowngradeNonEmergencyAtCap: true };
  const emergency = createOptimizedNotifications([], {
    eventType: 'emergency_alert',
    student: aarav,
    idempotencyKey: 'emergency_test_1',
    priority: 'emergency',
    policy: tightPolicy,
    currentMonthSpendInr: 5000,
    messageEn: 'Heavy storm: school closing early at 12:30 PM.',
    messageHi: 'भारी तूफान: विद्यालय दोपहर 12:30 बजे बंद होगा।',
  });
  assert.equal(emergency.suppressedCount, 0);
  assert.equal(emergency.jobs.length, 2);
  assert.equal(emergency.jobs[0].recipientTier, 'primary');
  assert.equal(emergency.jobs[1].recipientTier, 'secondary');
  assert.notEqual(emergency.jobs[0].deliveryStatus, 'suppressed');
  assert.notEqual(emergency.jobs[1].deliveryStatus, 'suppressed');
});

test('Requirement 13: non-emergency paid WhatsApp auto-downgrades to free/offline channels when monthly spending cap is reached', () => {
  const state = createInitialSchoolState();
  const priya = state.students.find((s) => s.studentId === 'ANPS-2026-0003')!; // whatsapp_basic, no internet
  const tightPolicy = { ...DEFAULT_COMMUNICATION_POLICY, monthlyBudgetLimitInr: 100, autoDowngradeNonEmergencyAtCap: true };

  const route = selectOptimalChannel({
    student: priya,
    eventType: 'student_absent',
    priority: 'important',
    policy: tightPolicy,
    currentMonthSpendInr: 150,
  });
  assert.equal(route.suppressed, false);
  assert.notEqual(route.channel, 'whatsapp');
  assert.ok(route.channel === 'call' || route.channel === 'print');
});

test('Requirement 5: homework & normal notices consolidate into ONE digest per family with zero paid WhatsApp cost', () => {
  const state = createInitialSchoolState();
  const { batch, jobs } = buildConsolidatedDigestBatch(state, 'Admin', '2027-01-15T17:00:00Z');
  assert.ok(jobs.length > 0);
  // GRD-001 has 2 siblings (Aarav & Ananya) -> consolidated into exactly ONE digest job
  const grd001Jobs = jobs.filter((j) => j.guardianId === 'GRD-001');
  assert.equal(grd001Jobs.length, 1);
  // No digest job defaults to paid WhatsApp
  assert.equal(jobs.some((j) => j.channel === 'whatsapp'), false);
  assert.ok(batch.estimatedSavingsInr >= 0);
});

test('Requirement 6: consolidated fee reminders suppress repeated reminders for identical outstanding balance within cooldown', () => {
  const state = createInitialSchoolState();
  const firstRun = buildConsolidatedFeeReminderBatch(state, 'Accountant', '2026-12-11T10:00:00Z');
  assert.ok(firstRun.jobs.length > 0);
  assert.equal(firstRun.skippedSameAmountCount, 0);

  // Running again 2 days later with identical outstanding balances -> all suppressed!
  const updatedState = {
    ...state,
    notifications: [...firstRun.jobs, ...state.notifications],
  };
  const secondRun = buildConsolidatedFeeReminderBatch(updatedState, 'Accountant', '2026-12-13T10:00:00Z');
  assert.equal(secondRun.jobs.length, 0);
  assert.ok(secondRun.skippedSameAmountCount > 0);
});

test('Requirement 7: fee receipts and report cards attach short secure portal links instead of repeated PDF attachments', () => {
  const state = createInitialSchoolState();
  const priya = state.students.find((s) => s.studentId === 'ANPS-2026-0003')!;
  const res = createOptimizedNotifications([], {
    eventType: 'fee_received',
    student: priya,
    idempotencyKey: 'fee_link_test_1',
    priority: 'important',
    policy: DEFAULT_COMMUNICATION_POLICY,
    currentMonthSpendInr: 0,
    documentRef: { type: 'fee_receipt', id: 'RCP-2026-9999' },
    messageEn: 'Fee received ₹1,000.',
    messageHi: '₹1,000 फ़ीस प्राप्त हुई।',
  });
  assert.equal(res.jobs.length, 1);
  assert.ok(res.jobs[0].securePortalUrl?.includes('portal_doc=fee_receipt'));
  assert.ok(res.jobs[0].message.includes('portal_doc=fee_receipt'));
});

test('Requirement 8 & 14: parent-initiated 24h self-service queries cost ₹0, enforce strict child isolation, hide draft results, and honour STOP opt-out', () => {
  const state = createInitialSchoolState();

  // Ramesh (GRD-001) asks for FEES -> gets Aarav & Ananya only, ₹0 charge
  const feeReply = resolveParentSelfServiceQuery('9826100101', 'FEES', state);
  assert.equal(feeReply.interaction.metaChargeInr, 0);
  assert.equal(feeReply.interaction.providerFeeInr, 0);
  assert.equal(feeReply.interaction.detectedIntent, 'fees');
  assert.ok(feeReply.interaction.replyText.includes('Aarav Sahu'));
  assert.ok(feeReply.interaction.replyText.includes('Ananya Sahu'));
  assert.equal(feeReply.interaction.replyText.includes('Priya Kashyap'), false);

  // Meena (GRD-002) asks for RESULTS -> Priya's exam result is 'submitted' (draft/unapproved), MUST NOT be leaked!
  const resReply = resolveParentSelfServiceQuery('9826100202', 'RESULTS', state);
  assert.equal(resReply.interaction.metaChargeInr, 0);
  assert.equal(resReply.interaction.replyText.includes('86%'), false);

  // Guardian replies STOP -> triggers immediate opt-out compliance action
  const stopReply = resolveParentSelfServiceQuery('9826100202', 'STOP', state);
  assert.equal(stopReply.consentAction, 'opt_out_whatsapp');
  assert.equal(stopReply.interaction.detectedIntent, 'opt_out');
});

test('Requirement 10 & 14: offline guardians route to SMS/Call/Print and WhatsApp opt-out is respected for non-emergency alerts', () => {
  const state = createInitialSchoolState();
  const khushi = state.students.find((s) => s.studentId === 'ANPS-2026-0005')!; // no internet, no whatsapp, no sms -> call
  const offlineRoute = selectOptimalChannel({
    student: khushi,
    eventType: 'student_absent',
    priority: 'important',
    policy: DEFAULT_COMMUNICATION_POLICY,
    currentMonthSpendInr: 0,
  });
  assert.equal(offlineRoute.channel, 'call');

  // Guardian with WhatsApp available but opted out -> falls back to SMS, NOT WhatsApp
  const priyaOptedOut = {
    ...state.students.find((s) => s.studentId === 'ANPS-2026-0003')!,
    communicationConsent: {
      whatsappOptIn: false,
      smsOptIn: true,
      emailOptIn: false,
      pushOptIn: false,
      optedOutCategories: [],
      consentUpdatedAt: '2026-12-11',
    },
  };
  const optedOutRoute = selectOptimalChannel({
    student: priyaOptedOut,
    eventType: 'student_absent',
    priority: 'important',
    policy: DEFAULT_COMMUNICATION_POLICY,
    currentMonthSpendInr: 0,
  });
  assert.equal(optedOutRoute.channel, 'sms');
});

test('Requirement 12 & Cost Reporting: actual monthly expenditure, Meta+provider fees, per-student/guardian costs, and 1,000-student benchmark', () => {
  const state = createInitialSchoolState();
  const report = buildMonthlyCostReport(state);
  assert.equal(report.totalSpendInr, Math.round((report.totalMetaChargesInr + report.totalProviderFeesInr) * 1000) / 1000);
  assert.ok(report.costPerStudentInr >= 0);
  assert.ok(report.costPerGuardianInr >= report.costPerStudentInr);
  assert.ok(report.freeServiceWindowReplies >= 1);

  const bench = calculate1000StudentMonthlyBenchmark(DEFAULT_COMMUNICATION_POLICY, 1000);
  assert.equal(bench.studentCount, 1000);
  assert.ok(bench.savingsPercent >= 85, `Expected >85% monthly savings for 1,000 students, got ${bench.savingsPercent}%`);
  assert.ok(bench.optimizedMonthlySpendInr < bench.unoptimizedMonthlySpendInr);
  assert.ok(bench.optimizedCostPerStudentInr < 1.5, 'Optimised cost per student should be well under ₹1.50/month');
});
