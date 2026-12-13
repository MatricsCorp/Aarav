import { getEffectiveConsent } from './notificationEngine';
import type {
  FeeTransaction,
  HomeworkItem,
  Language,
  ManualShareCategory,
  SchoolConfig,
  SchoolNotice,
  Student,
  TimetableSlot,
} from '../types/school';

export const MANUAL_SHARE_DELIVERY_DISCLAIMER =
  'Shared manually via normal WhatsApp app (₹0 API charge). Staff selects recipients and presses Send; WhatsApp delivery/read receipts are not tracked by this application.';

export interface PhoneValidationResult {
  valid: boolean;
  e164Digits?: string; // e.g., 919826100101
  localTenDigits?: string; // e.g., 9826100101
  reason?: string;
}

/**
 * Validates Indian mobile numbers for WhatsApp wa.me links.
 * Accepts 10 digits starting with 6-9, or 12 digits starting with 91 + [6-9].
 */
export function validateIndianWhatsappPhone(rawPhone?: string | null): PhoneValidationResult {
  if (!rawPhone || !rawPhone.trim()) {
    return { valid: false, reason: 'Missing mobile number' };
  }
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return { valid: true, e164Digits: `91${digits}`, localTenDigits: digits };
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return { valid: true, e164Digits: digits, localTenDigits: digits.slice(2) };
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]\d{9}$/.test(digits.slice(1))) {
    return { valid: true, e164Digits: `91${digits.slice(1)}`, localTenDigits: digits.slice(1) };
  }
  return { valid: false, reason: 'Invalid Indian 10-digit mobile number' };
}

/**
 * Builds an official, iframe-safe `https://wa.me/` share link.
 * - When `phone` is omitted (or invalid), returns `https://wa.me/?text=...` so the teacher
 *   selects the class parent group or individual contacts inside WhatsApp manually.
 * - When a valid `phone` is provided (e.g., sharing a fee receipt to one parent), returns
 *   `https://wa.me/91XXXXXXXXXX?text=...`.
 * Strictly enforces https://wa.me/ (never javascript: or unofficial automation protocols).
 */
export function buildWhatsAppShareUrl(message: string, phone?: string | null): string {
  const cleanMessage = message.trim();
  const encoded = encodeURIComponent(cleanMessage);
  if (phone) {
    const check = validateIndianWhatsappPhone(phone);
    if (check.valid && check.e164Digits) {
      return `https://wa.me/${check.e164Digits}?text=${encoded}`;
    }
  }
  return `https://wa.me/?text=${encoded}`;
}

export interface FamilyWhatsappReadiness {
  guardianId: string;
  guardianName: string;
  phone: string;
  studentNames: string[];
  classes: string[];
  preferredLanguage: Language;
  preferredChannel: Student['preferredChannel'];
  status: 'available' | 'missing_or_invalid' | 'opted_out';
  issueReason?: string;
  e164Digits?: string;
}

export interface ClassWhatsappReadinessSummary {
  targetClasses: string[];
  totalStudents: number;
  totalParents: number; // Deduplicated by guardianId
  whatsappAvailableCount: number;
  missingOrInvalidCount: number;
  optedOutCount: number;
  availableFamilies: FamilyWhatsappReadiness[];
  missingFamilies: FamilyWhatsappReadiness[];
}

/**
 * Summarizes parent WhatsApp readiness for one class, multiple classes, or all active students.
 * Deduplicates multi-child families by `guardianId` so siblings in selected classes count once.
 */
export function summarizeClassWhatsappReadiness(
  students: Student[],
  targetClasses: string[]
): ClassWhatsappReadinessSummary {
  const activeStudents = students.filter((s) => s.status === 'active' || s.status === 'admitted');
  const includeAll = targetClasses.length === 0 || targetClasses.includes('ALL');
  const scopedStudents = includeAll
    ? activeStudents
    : activeStudents.filter((s) => targetClasses.includes(s.className));

  const familyMap = new Map<string, FamilyWhatsappReadiness>();

  for (const student of scopedStudents) {
    const existing = familyMap.get(student.guardianId);
    if (existing) {
      if (!existing.studentNames.includes(student.fullName)) {
        existing.studentNames.push(student.fullName);
      }
      if (!existing.classes.includes(student.className)) {
        existing.classes.push(student.className);
      }
      continue;
    }

    const phoneCheck = validateIndianWhatsappPhone(student.primaryPhone);
    const consent = getEffectiveConsent(student);

    let status: FamilyWhatsappReadiness['status'] = 'available';
    let issueReason: string | undefined;

    if (!phoneCheck.valid) {
      status = 'missing_or_invalid';
      issueReason = phoneCheck.reason || 'Invalid number';
    } else if (!student.whatsappAvailable) {
      status = 'missing_or_invalid';
      issueReason = `No WhatsApp on phone (use ${student.preferredChannel.toUpperCase()} / printed slip)`;
    } else if (!consent.whatsappOptIn) {
      status = 'opted_out';
      issueReason = 'Guardian opted out of WhatsApp (respect consent — use Portal/SMS/Print)';
    }

    familyMap.set(student.guardianId, {
      guardianId: student.guardianId,
      guardianName: student.primaryGuardianName,
      phone: student.primaryPhone,
      studentNames: [student.fullName],
      classes: [student.className],
      preferredLanguage: student.preferredLanguage,
      preferredChannel: student.preferredChannel,
      status,
      issueReason,
      e164Digits: phoneCheck.e164Digits,
    });
  }

  const allFamilies = Array.from(familyMap.values());
  const availableFamilies = allFamilies.filter((f) => f.status === 'available');
  const missingFamilies = allFamilies.filter((f) => f.status !== 'available');
  const optedOutCount = allFamilies.filter((f) => f.status === 'opted_out').length;

  return {
    targetClasses: includeAll ? ['All Classes'] : targetClasses,
    totalStudents: scopedStudents.length,
    totalParents: allFamilies.length,
    whatsappAvailableCount: availableFamilies.length,
    missingOrInvalidCount: missingFamilies.length,
    optedOutCount,
    availableFamilies,
    missingFamilies,
  };
}

export function formatHomeworkShareMessage(
  hw: HomeworkItem,
  config: Pick<SchoolConfig, 'schoolName' | 'schoolNameHi'>,
  lang: Language
): string {
  if (lang === 'hi') {
    return [
      `📚 *गृहकार्य सूचना (Homework)* — ${config.schoolNameHi}`,
      `कक्षा: *${hw.className}-${hw.section}* | विषय: *${hw.subject}*`,
      `दिनांक: ${hw.date} | जमा करने की अंतिम तिथि: ${hw.dueDate}`,
      ``,
      `*कार्य:* ${hw.title}`,
      hw.description,
      hw.classworkNote ? `कक्षा कार्य (Classwork): ${hw.classworkNote}` : '',
      ``,
      `शिक्षक: ${hw.teacherName}${hw.physicalDiarySent ? ' | छात्र डायरी में भी दर्ज' : ''}`,
    ]
      .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
      .join('\n')
      .trim();
  }

  return [
    `📚 *Homework Notification* — ${config.schoolName}`,
    `Class: *${hw.className}-${hw.section}* | Subject: *${hw.subject}*`,
    `Date: ${hw.date} | Due Date: ${hw.dueDate}`,
    ``,
    `*Task:* ${hw.title}`,
    hw.description,
    hw.classworkNote ? `Classwork Covered: ${hw.classworkNote}` : '',
    ``,
    `Teacher: ${hw.teacherName}${hw.physicalDiarySent ? ' | Also noted in student diary' : ''}`,
  ]
    .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
    .join('\n')
    .trim();
}

export function formatNoticeShareMessage(
  notice: SchoolNotice,
  config: Pick<SchoolConfig, 'schoolName' | 'schoolNameHi'>,
  lang: Language
): string {
  const priorityTag =
    notice.priority === 'emergency'
      ? lang === 'hi'
        ? '🚨 *आपातकालीन सूचना*'
        : '🚨 *EMERGENCY NOTICE*'
      : notice.priority === 'important'
        ? lang === 'hi'
          ? '📢 *महत्वपूर्ण विद्यालय सूचना*'
          : '📢 *Important School Notice*'
        : lang === 'hi'
          ? '📋 *विद्यालय परिपत्र (Circular)*'
          : '📋 *School Circular*';

  if (lang === 'hi') {
    return [
      `${priorityTag} — ${config.schoolNameHi}`,
      `दिनांक: ${notice.publishedAt}${notice.targetClass ? ` | कक्षा: ${notice.targetClass}` : ''}`,
      ``,
      `*${notice.titleHi || notice.titleEn}*`,
      notice.bodyHi || notice.bodyEn,
      ``,
      `— ${notice.createdBy} (${config.schoolNameHi})`,
    ].join('\n');
  }

  return [
    `${priorityTag} — ${config.schoolName}`,
    `Date: ${notice.publishedAt}${notice.targetClass ? ` | Class: ${notice.targetClass}` : ''}`,
    ``,
    `*${notice.titleEn}*`,
    notice.bodyEn,
    ``,
    `— ${notice.createdBy} (${config.schoolName})`,
  ].join('\n');
}

export function formatTimetableShareMessage(
  slots: TimetableSlot[],
  className: string,
  config: Pick<SchoolConfig, 'schoolName' | 'schoolNameHi'>,
  lang: Language
): string {
  const scoped = slots
    .filter((s) => className === 'ALL' || s.className === className)
    .sort((a, b) => a.day.localeCompare(b.day) || a.period - b.period);

  if (scoped.length === 0) {
    return lang === 'hi'
      ? `🗓️ *समय-सारणी (Timetable)* — ${config.schoolNameHi}\n${className === 'ALL' ? 'सभी कक्षाएँ' : className} के लिए समय-सारणी विद्यालय कार्यालय व अभिभावक पोर्टल पर उपलब्ध है।`
      : `🗓️ *Class Timetable* — ${config.schoolName}\nTimetable for ${className === 'ALL' ? 'All Classes' : className} is available at the school office and Parent Portal.`;
  }

  const lines = scoped.map(
    (s) => `• ${s.day} P${s.period} (${s.timeLabel}): ${s.subject} — ${s.teacherName} (${s.room})`
  );

  return lang === 'hi'
    ? [
        `🗓️ *कक्षा समय-सारणी* — ${config.schoolNameHi}`,
        `कक्षा: *${className === 'ALL' ? 'सभी कक्षाएँ' : className}*`,
        ``,
        ...lines,
        ``,
        `कृपया समय पर विद्यालय पहुँचें।`,
      ].join('\n')
    : [
        `🗓️ *Class Timetable* — ${config.schoolName}`,
        `Class: *${className === 'ALL' ? 'All Classes' : className}*`,
        ``,
        ...lines,
        ``,
        `Please ensure students arrive on time.`,
      ].join('\n');
}

export function formatFeeReceiptShareMessage(
  tx: FeeTransaction,
  student: Pick<Student, 'fullName' | 'studentId' | 'className' | 'section' | 'primaryGuardianName'>,
  portalReceiptUrl: string | undefined,
  config: Pick<SchoolConfig, 'schoolName' | 'schoolNameHi'>,
  lang: Language
): string {
  const formattedAmt = `₹${Math.abs(tx.amount).toLocaleString('en-IN')}`;
  if (lang === 'hi') {
    return [
      `🧾 *शुल्क रसीद (Fee Receipt)* — ${config.schoolNameHi}`,
      `अभिभावक: ${student.primaryGuardianName}`,
      `छात्र/छात्रा: *${student.fullName}* (${student.className}-${student.section}, ID: ${student.studentId})`,
      `रसीद क्र.: *${tx.receiptNumber}* | दिनांक: ${tx.date}`,
      `प्राप्त राशि: *${formattedAmt}* (${tx.feeHead}, माध्यम: ${tx.paymentMode.toUpperCase()})`,
      portalReceiptUrl ? `डिजिटल रसीद पोर्टल लिंक: ${portalReceiptUrl}` : '',
      `नोट: प्रिंटेड PDF रसीद विद्यालय कार्यालय से भी प्राप्त की जा सकती है। धन्यवाद।`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `🧾 *Fee Payment Receipt* — ${config.schoolName}`,
    `Guardian: ${student.primaryGuardianName}`,
    `Student: *${student.fullName}* (${student.className}-${student.section}, ID: ${student.studentId})`,
    `Receipt No: *${tx.receiptNumber}* | Date: ${tx.date}`,
    `Amount Received: *${formattedAmt}* (${tx.feeHead}, Mode: ${tx.paymentMode.toUpperCase()})`,
    portalReceiptUrl ? `Digital Receipt Portal Link: ${portalReceiptUrl}` : '',
    `Note: Printable PDF receipt is also available at the school office. Thank you.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatFeeReminderShareMessage(
  student: Pick<Student, 'fullName' | 'studentId' | 'className' | 'section' | 'primaryGuardianName'>,
  outstandingBalance: number,
  config: Pick<SchoolConfig, 'schoolName' | 'schoolNameHi'>,
  lang: Language
): string {
  const formattedAmt = `₹${Math.max(0, Math.round(outstandingBalance)).toLocaleString('en-IN')}`;
  if (lang === 'hi') {
    return [
      `📌 *शुल्क स्मरण पत्र (Fee Reminder)* — ${config.schoolNameHi}`,
      `नमस्ते ${student.primaryGuardianName} जी,`,
      `${student.fullName} (${student.className}-${student.section}) की बकाया विद्यालय फ़ीस *${formattedAmt}* है।`,
      `कृपया सुविधा अनुसार विद्यालय कार्यालय (नकद/UPI/बैंक) में जमा कर पक्की रसीद प्राप्त करें। यदि भुगतान पहले ही किया जा चुका है तो कृपया इस संदेश को अनदेखा करें।`,
    ].join('\n');
  }

  return [
    `📌 *Fee Reminder* — ${config.schoolName}`,
    `Dear ${student.primaryGuardianName},`,
    `The pending school fee balance for ${student.fullName} (${student.className}-${student.section}) is *${formattedAmt}*.`,
    `Kindly deposit at the school office (Cash/UPI/Bank) and collect an official receipt. Please ignore if already paid.`,
  ].join('\n');
}

export interface HybridActivityPolicyRow {
  activity: string;
  category: ManualShareCategory | 'emergency_alert';
  recommendedMethod: 'Manual WhatsApp Sharing (₹0)' | 'Manual or Daily Digest (₹0)' | 'Manual or Official API (Selective)' | 'Generate PDF + Manual Share (₹0)' | 'Official WhatsApp API + SMS / Call';
  tier: 'manual_zero_cost' | 'hybrid_selective' | 'automated_api_critical';
  rationale: string;
}

export const HYBRID_ACTIVITY_MATRIX: HybridActivityPolicyRow[] = [
  {
    activity: 'Homework',
    category: 'homework',
    recommendedMethod: 'Manual WhatsApp Sharing (₹0)',
    tier: 'manual_zero_cost',
    rationale: 'Class teacher opens WhatsApp and posts once to the Class Parent Group — ₹0 API charge.',
  },
  {
    activity: 'Classwork',
    category: 'classwork_digest',
    recommendedMethod: 'Manual or Daily Digest (₹0)',
    tier: 'manual_zero_cost',
    rationale: 'Combine with daily homework or Portal/Push digest instead of per-subject messages.',
  },
  {
    activity: 'Holiday notices',
    category: 'holiday_notice',
    recommendedMethod: 'Manual WhatsApp Sharing (₹0)',
    tier: 'manual_zero_cost',
    rationale: 'School office shares bilingual holiday circular to class groups + printable notice board.',
  },
  {
    activity: 'Exam timetable',
    category: 'exam_timetable',
    recommendedMethod: 'Manual WhatsApp Sharing (₹0)',
    tier: 'manual_zero_cost',
    rationale: 'Share timetable text or printable PDF manually to each class group.',
  },
  {
    activity: 'General circulars',
    category: 'general_circular',
    recommendedMethod: 'Manual WhatsApp Sharing (₹0)',
    tier: 'manual_zero_cost',
    rationale: 'Publish in Parent Portal + share link/summary manually via school WhatsApp.',
  },
  {
    activity: 'School event photographs',
    category: 'event_photos',
    recommendedMethod: 'Manual WhatsApp Sharing (₹0)',
    tier: 'manual_zero_cost',
    rationale: 'Avoids costly API media attachment bills; share curated photos manually with parent consent.',
  },
  {
    activity: 'Admission campaigns',
    category: 'admission_campaign',
    recommendedMethod: 'Manual WhatsApp Sharing (₹0)',
    tier: 'manual_zero_cost',
    rationale: 'Respect opt-in consent; avoids expensive WhatsApp Marketing template fees (₹0.78–₹0.95/msg).',
  },
  {
    activity: 'Attendance alerts',
    category: 'attendance_followup',
    recommendedMethod: 'Manual or Official API (Selective)',
    tier: 'hybrid_selective',
    rationale: 'Automated Official API for daily absent/late exceptions, or manual call/WhatsApp for small classes.',
  },
  {
    activity: 'Fee reminders',
    category: 'fee_reminder',
    recommendedMethod: 'Manual or Official API (Selective)',
    tier: 'hybrid_selective',
    rationale: 'Manual sharing for gentle class reminders; automated API only for critical scheduled overdue reminders.',
  },
  {
    activity: 'Payment receipts',
    category: 'payment_receipt',
    recommendedMethod: 'Generate PDF + Manual Share (₹0)',
    tier: 'manual_zero_cost',
    rationale: 'Generate official receipt PDF/portal link in Fees module, then share directly to that parent via WhatsApp.',
  },
  {
    activity: 'Emergency alerts',
    category: 'emergency_alert',
    recommendedMethod: 'Official WhatsApp API + SMS / Call',
    tier: 'automated_api_critical',
    rationale: 'Never rely solely on manual sharing during emergencies. Instant Official API + SMS + Office Calls.',
  },
];

export interface ManualVsApiRow {
  feature: string;
  manualWhatsapp: string;
  businessApi: string;
}

export const MANUAL_VS_API_COMPARISON: ManualVsApiRow[] = [
  { feature: 'Meta messaging charge', manualWhatsapp: 'No API charge (₹0)', businessApi: 'Per-message category charges' },
  { feature: 'Human clicks Send', manualWhatsapp: 'Yes — staff selects & sends', businessApi: 'Automated (no manual Send)' },
  { feature: 'Choose recipients', manualWhatsapp: 'Manually in WhatsApp (groups/contacts)', businessApi: 'Automated per-guardian targeting' },
  { feature: 'Best volume', manualWhatsapp: 'Routine class updates (80–90% of school traffic)', businessApi: '10–20% essential & emergency alerts' },
  { feature: 'Delivery & read tracking', manualWhatsapp: 'Not tracked by app (logs staff + time only)', businessApi: 'Automated webhooks (sent/delivered/read)' },
  { feature: 'Audit & consent control', manualWhatsapp: 'Staff marks shared + official school phone SOP', businessApi: 'Centralized opt-out, idempotency & caps' },
];

export const MANUAL_SHARE_GOVERNANCE_RULES: string[] = [
  'Use an official school WhatsApp Business account on a school-managed phone/desktop — avoid exposing staff personal numbers.',
  'Normal WhatsApp share links cannot reliably preselect dozens of individual contacts; teachers select the existing Class Parent Group or individual contacts inside WhatsApp.',
  'Always follow up with Missing / Offline families (feature-phone or opted-out guardians) via printed school diary slips, DLT SMS, or office telephone calls.',
  'For parent groups, enable Admin-Only posting where appropriate to prevent spam and respect guardian phone-number privacy and consent.',
  'Never use unofficial WhatsApp Web bots, browser-extension auto-clickers, or multiple personal SIMs to bulk-blast messages.',
];
