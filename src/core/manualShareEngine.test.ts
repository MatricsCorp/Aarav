import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppShareUrl,
  formatFeeReceiptShareMessage,
  formatFeeReminderShareMessage,
  formatHomeworkShareMessage,
  formatNoticeShareMessage,
  formatTimetableShareMessage,
  HYBRID_ACTIVITY_MATRIX,
  MANUAL_SHARE_DELIVERY_DISCLAIMER,
  MANUAL_VS_API_COMPARISON,
  summarizeClassWhatsappReadiness,
  validateIndianWhatsappPhone,
} from './manualShareEngine';
import { createInitialSchoolState } from '../data/seedData';
import type { Student } from '../types/school';

test('validateIndianWhatsappPhone validates 10-digit, +91, and 0-prefixed numbers and rejects invalid ones', () => {
  assert.deepEqual(validateIndianWhatsappPhone('9826100101'), {
    valid: true,
    e164Digits: '919826100101',
    localTenDigits: '9826100101',
  });
  assert.equal(validateIndianWhatsappPhone('+91 98261-00202').e164Digits, '919826100202');
  assert.equal(validateIndianWhatsappPhone('09826100303').e164Digits, '919826100303');
  assert.equal(validateIndianWhatsappPhone('12345').valid, false);
  assert.equal(validateIndianWhatsappPhone('5551234567').valid, false); // Indian mobiles start with 6-9
  assert.equal(validateIndianWhatsappPhone('').valid, false);
});

test('buildWhatsAppShareUrl generates safe https://wa.me/ URLs for class sharing and individual parent sharing', () => {
  const classUrl = buildWhatsAppShareUrl('Class 5 – Mathematics – Complete exercises 1–5.');
  assert.ok(classUrl.startsWith('https://wa.me/?text='));
  assert.ok(classUrl.includes(encodeURIComponent('Class 5 – Mathematics')));

  const parentUrl = buildWhatsAppShareUrl('Receipt RCP-2026-0001 received', '9826100101');
  assert.ok(parentUrl.startsWith('https://wa.me/919826100101?text='));

  // Invalid phone gracefully falls back to manual recipient picker without injecting malformed path
  const fallbackUrl = buildWhatsAppShareUrl('Hello', 'invalid-phone');
  assert.ok(fallbackUrl.startsWith('https://wa.me/?text='));
});

test('summarizeClassWhatsappReadiness counts Class 5 families, identifies missing/non-WhatsApp guardians, and deduplicates siblings', () => {
  const state = createInitialSchoolState();
  const class5 = summarizeClassWhatsappReadiness(state.students, ['Class 5']);

  // Seed Class 5 has 3 students: Aarav Sahu (GRD-001 WA), Priya Kashyap (GRD-002 WA), Devansh Rathore (GRD-003 no WA)
  assert.equal(class5.totalStudents, 3);
  assert.equal(class5.totalParents, 3);
  assert.equal(class5.whatsappAvailableCount, 2);
  assert.equal(class5.missingOrInvalidCount, 1);
  assert.equal(class5.missingFamilies[0].guardianName, 'Dinesh Rathore');

  // All Classes: 6 students, but GRD-001 has 2 siblings (Aarav + Ananya) -> 5 distinct parent accounts
  const all = summarizeClassWhatsappReadiness(state.students, ['ALL']);
  assert.equal(all.totalStudents, 6);
  assert.equal(all.totalParents, 5);
  assert.equal(all.whatsappAvailableCount, 3); // GRD-001, GRD-002, GRD-005
  assert.equal(all.missingOrInvalidCount, 2); // GRD-003, GRD-004

  // Opted-out guardian with valid WhatsApp number is excluded from availableFamilies
  const optedOutStudents: Student[] = state.students.map((s) =>
    s.guardianId === 'GRD-002'
      ? {
          ...s,
          communicationConsent: {
            whatsappOptIn: false,
            smsOptIn: true,
            emailOptIn: false,
            pushOptIn: false,
            optedOutCategories: [],
            consentUpdatedAt: '2026-12-10',
          },
        }
      : s
  );
  const class5WithOptOut = summarizeClassWhatsappReadiness(optedOutStudents, ['Class 5']);
  assert.equal(class5WithOptOut.whatsappAvailableCount, 1);
  assert.equal(class5WithOptOut.optedOutCount, 1);
  assert.equal(class5WithOptOut.missingOrInvalidCount, 2);
});

test('bilingual formatters produce clean homework, notice, timetable, receipt, and reminder messages', () => {
  const state = createInitialSchoolState();
  const hwEn = formatHomeworkShareMessage(state.homework[0], state.config, 'en');
  const hwHi = formatHomeworkShareMessage(state.homework[0], state.config, 'hi');
  assert.ok(hwEn.includes('Class 5-A'));
  assert.ok(hwEn.includes('Mathematics'));
  assert.ok(hwHi.includes('गृहकार्य सूचना'));

  const ntcHi = formatNoticeShareMessage(state.notices[0], state.config, 'hi');
  assert.ok(ntcHi.includes('अभिभावक-शिक्षक बैठक'));

  const ttEn = formatTimetableShareMessage(state.timetable, 'Class 5', state.config, 'en');
  assert.ok(ttEn.includes('09:00 - 09:40'));
  assert.ok(ttEn.includes('Mathematics'));

  const receiptEn = formatFeeReceiptShareMessage(
    state.feeTransactions[0],
    state.students[0],
    '/?portal_doc=fee_receipt&ref=RCP-2026-0001',
    state.config,
    'en'
  );
  assert.ok(receiptEn.includes('RCP-2026-0001'));
  assert.ok(receiptEn.includes('₹3,200'));
  assert.ok(receiptEn.includes('portal_doc=fee_receipt'));

  const remHi = formatFeeReminderShareMessage(state.students[0], 3200, state.config, 'hi');
  assert.ok(remHi.includes('₹3,200'));
  assert.ok(remHi.includes('शुल्क स्मरण पत्र'));
});

test('hybrid policy matrix and disclaimer accurately separate manual sharing from emergency API alerts', () => {
  const emergency = HYBRID_ACTIVITY_MATRIX.find((r) => r.category === 'emergency_alert');
  assert.equal(emergency?.tier, 'automated_api_critical');
  const homework = HYBRID_ACTIVITY_MATRIX.find((r) => r.category === 'homework');
  assert.equal(homework?.tier, 'manual_zero_cost');
  assert.ok(MANUAL_VS_API_COMPARISON.length >= 5);
  assert.ok(MANUAL_SHARE_DELIVERY_DISCLAIMER.toLowerCase().includes('not tracked'));
});
