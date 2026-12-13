import type {
  AttendanceStatus,
  CommunicationPolicyConfig,
  GuardianCommunicationConsent,
  Language,
  NotificationBatch,
  NotificationChannel,
  NotificationJob,
  SchoolState,
  SelfServiceInteraction,
  Student,
  WhatsAppMessageCategory,
} from '../types/school';
import {
  calculateAttendancePercentage,
  calculateStudentFeeSummary,
  formatINR,
  getGuardianScopedPortfolio,
} from './schoolEngine';

export const DEFAULT_COMMUNICATION_POLICY: CommunicationPolicyConfig = {
  activeWhatsappProvider: 'meta_cloud_api',
  attendanceExceptionOnly: true,
  sendPresentNotifications: false,
  homeworkDigestFrequency: 'daily',
  digestSendTime: '17:00',
  noticeDigestMode: 'consolidate_normal',
  feeReminderSchedule: 'monthly_5th',
  feeReminderCooldownDays: 14,
  suppressRepeatedSameAmountFeeReminder: true,
  sendDocumentLinksInsteadOfAttachments: true,
  preferPortalAndPushOverWhatsapp: true,
  allowSecondaryGuardianForEmergencyOnly: true,
  enableSelfServiceWindow: true,
  monthlyBudgetLimitInr: 2500,
  budgetWarningThresholdPercent: 80,
  autoDowngradeNonEmergencyAtCap: true,
  neverSuppressEmergency: true,
  enforceOfficialApiOnly: true,
  maxRetryAttempts: 3,
  rateCardInr: {
    // Official India Meta Cloud API pricing + typical BSP fee (configurable in Policy tab)
    whatsappUtilityMeta: 0.115,
    whatsappUtilityProvider: 0.035,
    whatsappMarketingMeta: 0.785,
    whatsappMarketingProvider: 0.035,
    whatsappAuthMeta: 0.115,
    whatsappAuthProvider: 0.035,
    whatsappServiceMeta: 0,
    whatsappServiceProvider: 0,
    smsUnit: 0.18,
    emailUnit: 0.01,
    pushUnit: 0,
    inAppUnit: 0,
    printUnit: 0.5,
  },
};

export function getBillingMonth(isoDateOrTimestamp = new Date().toISOString()): string {
  return isoDateOrTimestamp.slice(0, 7);
}

export function getEffectiveConsent(student: Student): GuardianCommunicationConsent {
  if (student.communicationConsent) return student.communicationConsent;
  return {
    whatsappOptIn: student.whatsappAvailable,
    smsOptIn: student.smsAvailable,
    emailOptIn: Boolean(student.guardianEmail),
    pushOptIn: Boolean(student.browserPushEnabled),
    optedOutCategories: [],
    consentUpdatedAt: student.admissionDate || new Date().toISOString().slice(0, 10),
  };
}

export function isServiceWindowActive(consent: GuardianCommunicationConsent, nowIso = new Date().toISOString()): boolean {
  if (!consent.whatsappServiceWindowExpiresAt) return false;
  return new Date(consent.whatsappServiceWindowExpiresAt).getTime() > new Date(nowIso).getTime();
}

export function shouldTriggerAttendanceAlert(
  status: AttendanceStatus,
  policy: CommunicationPolicyConfig
): boolean {
  if (status === 'absent' || status === 'late' || status === 'half_day') {
    return true;
  }
  if (status === 'present') {
    return policy.sendPresentNotifications && !policy.attendanceExceptionOnly;
  }
  return false;
}

export function computeUnitCost(
  channel: NotificationChannel,
  category: WhatsAppMessageCategory,
  policy: CommunicationPolicyConfig
): { metaChargeInr: number; providerFeeInr: number; totalCostInr: number; providerName: string } {
  const r = policy.rateCardInr;
  if (channel === 'in_app') {
    return { metaChargeInr: 0, providerFeeInr: 0, totalCostInr: r.inAppUnit, providerName: 'in_app_portal' };
  }
  if (channel === 'push') {
    return { metaChargeInr: 0, providerFeeInr: 0, totalCostInr: r.pushUnit, providerName: 'web_push' };
  }
  if (channel === 'call') {
    return { metaChargeInr: 0, providerFeeInr: 0, totalCostInr: 0, providerName: 'office_desk' };
  }
  if (channel === 'print') {
    return { metaChargeInr: 0, providerFeeInr: r.printUnit, totalCostInr: r.printUnit, providerName: 'office_printer' };
  }
  if (channel === 'email') {
    return { metaChargeInr: 0, providerFeeInr: r.emailUnit, totalCostInr: r.emailUnit, providerName: 'smtp_email' };
  }
  if (channel === 'sms') {
    return { metaChargeInr: 0, providerFeeInr: r.smsUnit, totalCostInr: r.smsUnit, providerName: 'dlt_sms_gateway' };
  }

  // Official WhatsApp Business Platform
  if (category === 'service') {
    return {
      metaChargeInr: r.whatsappServiceMeta,
      providerFeeInr: r.whatsappServiceProvider,
      totalCostInr: roundMoney(r.whatsappServiceMeta + r.whatsappServiceProvider),
      providerName: policy.activeWhatsappProvider,
    };
  }
  if (category === 'marketing') {
    return {
      metaChargeInr: r.whatsappMarketingMeta,
      providerFeeInr: r.whatsappMarketingProvider,
      totalCostInr: roundMoney(r.whatsappMarketingMeta + r.whatsappMarketingProvider),
      providerName: policy.activeWhatsappProvider,
    };
  }
  if (category === 'authentication') {
    return {
      metaChargeInr: r.whatsappAuthMeta,
      providerFeeInr: r.whatsappAuthProvider,
      totalCostInr: roundMoney(r.whatsappAuthMeta + r.whatsappAuthProvider),
      providerName: policy.activeWhatsappProvider,
    };
  }
  // utility or emergency over official WhatsApp Business Platform
  return {
    metaChargeInr: r.whatsappUtilityMeta,
    providerFeeInr: r.whatsappUtilityProvider,
    totalCostInr: roundMoney(r.whatsappUtilityMeta + r.whatsappUtilityProvider),
    providerName: policy.activeWhatsappProvider,
  };
}

export function roundMoney(val: number): number {
  return Math.round(val * 1000) / 1000;
}

export function formatExactINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buildSecurePortalDocumentUrl(
  docType: 'fee_receipt' | 'report_card' | 'notice' | 'portal',
  docId: string,
  guardianId: string,
  baseUrl = ''
): string {
  // Deterministic lightweight token for local preview; live server signs HMAC-SHA256 tokens via /api/portal-links/sign
  const raw = `${docType}:${docId}:${guardianId}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const sig = (hash >>> 0).toString(36).toUpperCase();
  const path = `/?portal_doc=${encodeURIComponent(docType)}&ref=${encodeURIComponent(docId)}&g=${encodeURIComponent(guardianId)}&sig=${sig}`;
  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${path}` : path;
}

export interface ChannelSelectionResult {
  channel: NotificationChannel;
  category: WhatsAppMessageCategory;
  suppressed: boolean;
  suppressionReason?: string;
  costNote: string;
}

/**
 * Core Cost-Optimisation Policy Router:
 * - Emergency/safety notifications are NEVER suppressed for budget or routine opt-out reasons.
 * - Routine digests & normal notices prefer FREE Parent Portal + Browser Push + Email (never WhatsApp by default).
 * - Actionable/time-sensitive events (absent/late, fee receipt link, published results, fee reminders) prefer Free Browser Push when opted in,
 *   then Official WhatsApp Utility (or ₹0 active 24h service window), then DLT SMS / Office Call / Print for zero-internet families.
 * - When monthly spending cap is reached, non-emergency paid WhatsApp/SMS automatically downgrades to free channels (or print/call for offline families).
 */
export function selectOptimalChannel(params: {
  student: Student;
  eventType: NotificationJob['eventType'];
  priority: 'routine' | 'important' | 'emergency';
  policy: CommunicationPolicyConfig;
  currentMonthSpendInr: number;
  nowIso?: string;
}): ChannelSelectionResult {
  const { student, eventType, priority, policy, currentMonthSpendInr, nowIso = new Date().toISOString() } = params;
  const consent = getEffectiveConsent(student);
  const inFreeWindow = policy.enableSelfServiceWindow && isServiceWindowActive(consent, nowIso);
  const budgetExceeded =
    policy.monthlyBudgetLimitInr > 0 && currentMonthSpendInr >= policy.monthlyBudgetLimitInr;

  // 1. SAFETY INVARIANT: Emergency alerts NEVER suppressed for cost or routine opt-out
  if (priority === 'emergency' || eventType === 'emergency_alert') {
    if (student.whatsappAvailable && consent.whatsappOptIn) {
      return {
        channel: 'whatsapp',
        category: inFreeWindow ? 'service' : 'emergency',
        suppressed: false,
        costNote: budgetExceeded
          ? 'Emergency safety override: delivered despite budget limit.'
          : inFreeWindow
            ? 'Delivered via free 24h WhatsApp Service Window.'
            : 'Essential emergency alert via Official WhatsApp.',
      };
    }
    if (student.smsAvailable) {
      return {
        channel: 'sms',
        category: 'emergency',
        suppressed: false,
        costNote: 'Emergency safety override via DLT SMS (no WhatsApp).',
      };
    }
    return {
      channel: 'call',
      category: 'offline_manual',
      suppressed: false,
      costNote: 'Emergency safety override routed to immediate School Office telephone call.',
    };
  }

  // 2. Respect guardian category opt-outs for non-emergency events
  if (
    (eventType === 'homework_digest' || eventType === 'homework_published') &&
    consent.optedOutCategories.includes('homework')
  ) {
    return {
      channel: 'in_app',
      category: 'portal_free',
      suppressed: true,
      suppressionReason: 'Guardian opted out of homework notifications (portal view remains available).',
      costNote: 'Suppressed per guardian preference.',
    };
  }
  if (
    (eventType === 'notice_digest' || eventType === 'notice_published') &&
    consent.optedOutCategories.includes('notices')
  ) {
    return {
      channel: 'in_app',
      category: 'portal_free',
      suppressed: true,
      suppressionReason: 'Guardian opted out of routine notice alerts.',
      costNote: 'Suppressed per guardian preference.',
    };
  }
  if (eventType === 'fee_reminder' && consent.optedOutCategories.includes('fee_reminders')) {
    return {
      channel: 'in_app',
      category: 'portal_free',
      suppressed: true,
      suppressionReason: 'Guardian opted out of automated fee reminders (portal ledger still visible).',
      costNote: 'Suppressed per guardian preference.',
    };
  }

  // 3. Routine Digests & Normal Notices -> NEVER default to paid WhatsApp!
  const isRoutineDigestOrNotice =
    eventType === 'homework_digest' ||
    eventType === 'homework_published' ||
    eventType === 'notice_digest' ||
    (eventType === 'notice_published' && priority === 'routine');

  if (isRoutineDigestOrNotice) {
    if (student.internetAvailable && consent.pushOptIn && student.browserPushEnabled) {
      return {
        channel: 'push',
        category: 'portal_free',
        suppressed: false,
        costNote: 'Cost-optimised: routed to FREE Browser Push + Parent Portal (saved WhatsApp fee).',
      };
    }
    if (student.internetAvailable) {
      return {
        channel: 'in_app',
        category: 'portal_free',
        suppressed: false,
        costNote: 'Cost-optimised: published to FREE Parent Portal (WhatsApp avoided for routine digest).',
      };
    }
    if (student.guardianEmail && consent.emailOptIn) {
      return {
        channel: 'email',
        category: 'email',
        suppressed: false,
        costNote: 'Cost-optimised: routed to low-cost Email digest.',
      };
    }
    // Zero-internet family: printable notice slip or physical school diary
    return {
      channel: 'print',
      category: 'offline_manual',
      suppressed: false,
      costNote: 'Zero-internet family: routed to Printable Notice / Physical Diary slip.',
    };
  }

  // 4. Essential / Actionable / Time-Sensitive Events
  // (student_absent, student_late, fee_received, fee_reminder, result_published, important notice)
  if (
    policy.preferPortalAndPushOverWhatsapp &&
    student.internetAvailable &&
    consent.pushOptIn &&
    student.browserPushEnabled &&
    eventType !== 'student_absent'
  ) {
    return {
      channel: 'push',
      category: 'portal_free',
      suppressed: false,
      costNote: 'Cost-optimised: guardian has active Browser Push — delivered free with portal link.',
    };
  }

  // If monthly budget cap reached & auto-downgrade enabled -> downgrade non-emergency paid alerts to free channels
  if (budgetExceeded && policy.autoDowngradeNonEmergencyAtCap) {
    if (student.internetAvailable) {
      return {
        channel: consent.pushOptIn && student.browserPushEnabled ? 'push' : 'in_app',
        category: 'portal_free',
        suppressed: false,
        costNote: 'Monthly spending cap reached: auto-downgraded non-emergency alert to FREE Parent Portal/Push.',
      };
    }
    if (student.guardianEmail && consent.emailOptIn) {
      return {
        channel: 'email',
        category: 'email',
        suppressed: false,
        costNote: 'Monthly spending cap reached: auto-downgraded to low-cost Email.',
      };
    }
    return {
      channel: student.preferredChannel === 'print' ? 'print' : 'call',
      category: 'offline_manual',
      suppressed: false,
      costNote: 'Monthly spending cap reached: routed to offline Staff Call / Printed Slip.',
    };
  }

  // Official WhatsApp (selective, essential events only, requiring explicit opt-in)
  if (student.whatsappAvailable && consent.whatsappOptIn) {
    return {
      channel: 'whatsapp',
      category: inFreeWindow ? 'service' : 'utility',
      suppressed: false,
      costNote: inFreeWindow
        ? 'Active 24h parent service window: ₹0.00 Meta fee.'
        : 'Selective essential alert via Official WhatsApp Business Utility template.',
    };
  }

  // Fallback chain for non-WhatsApp / zero-internet families
  if (student.smsAvailable && consent.smsOptIn) {
    return {
      channel: 'sms',
      category: 'sms_transactional',
      suppressed: false,
      costNote: 'Offline / feature-phone guardian: routed via DLT SMS fallback.',
    };
  }
  if (student.guardianEmail && consent.emailOptIn) {
    return {
      channel: 'email',
      category: 'email',
      suppressed: false,
      costNote: 'Routed via Email fallback.',
    };
  }
  if (student.internetAvailable) {
    return {
      channel: 'in_app',
      category: 'portal_free',
      suppressed: false,
      costNote: 'WhatsApp opted out: delivered via FREE Parent Portal.',
    };
  }
  return {
    channel: student.preferredChannel === 'print' ? 'print' : 'call',
    category: 'offline_manual',
    suppressed: false,
    costNote: 'Zero-internet guardian without SMS/WhatsApp: routed to Office Call / Printed Notice.',
  };
}

export function createOptimizedNotifications(
  existingJobs: NotificationJob[],
  params: {
    eventType: NotificationJob['eventType'];
    student: Student;
    idempotencyKey: string;
    messageHi: string;
    messageEn: string;
    priority?: 'routine' | 'important' | 'emergency';
    policy: CommunicationPolicyConfig;
    currentMonthSpendInr: number;
    scheduledFor?: string;
    batchId?: string;
    documentRef?: { type: 'fee_receipt' | 'report_card' | 'notice'; id: string };
    outstandingAmountSnapshot?: number;
    nowIso?: string;
  }
): { jobs: NotificationJob[]; duplicatePrevented: boolean; suppressedCount: number } {
  const {
    eventType,
    student,
    idempotencyKey,
    messageHi,
    messageEn,
    priority = 'routine',
    policy,
    currentMonthSpendInr,
    scheduledFor,
    batchId,
    documentRef,
    outstandingAmountSnapshot,
    nowIso = new Date().toISOString(),
  } = params;

  if (existingJobs.some((j) => j.idempotencyKey === idempotencyKey)) {
    return { jobs: [], duplicatePrevented: true, suppressedCount: 0 };
  }

  const lang: Language = student.preferredLanguage;
  const securePortalUrl =
    policy.sendDocumentLinksInsteadOfAttachments && documentRef
      ? buildSecurePortalDocumentUrl(documentRef.type, documentRef.id, student.guardianId)
      : undefined;

  const baseMessage = lang === 'hi' ? messageHi : messageEn;
  const finalMessage = securePortalUrl
    ? `${baseMessage} ${lang === 'hi' ? 'सुरक्षित पोर्टल लिंक:' : 'Secure portal link:'} ${securePortalUrl}`
    : baseMessage;

  const billingMonth = getBillingMonth(nowIso);
  const createdJobs: NotificationJob[] = [];
  let suppressedCount = 0;

  // Primary Guardian (always receives eligible routine + critical alerts)
  const primaryRoute = selectOptimalChannel({
    student,
    eventType,
    priority,
    policy,
    currentMonthSpendInr,
    nowIso,
  });

  const primaryCost = primaryRoute.suppressed
    ? { metaChargeInr: 0, providerFeeInr: 0, totalCostInr: 0, providerName: 'policy_guard' }
    : computeUnitCost(primaryRoute.channel, primaryRoute.category, policy);

  if (primaryRoute.suppressed) suppressedCount += 1;

  createdJobs.push({
    id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    idempotencyKey,
    eventType,
    studentId: student.studentId,
    studentName: student.fullName,
    guardianId: student.guardianId,
    guardianName: student.primaryGuardianName,
    guardianPhone: student.primaryPhone,
    guardianEmail: student.guardianEmail,
    recipientTier: 'primary',
    priority,
    channel: primaryRoute.channel,
    language: lang,
    message: finalMessage,
    messageCategory: primaryRoute.category,
    providerName: primaryCost.providerName,
    metaChargeInr: primaryCost.metaChargeInr,
    providerFeeInr: primaryCost.providerFeeInr,
    totalCostInr: primaryCost.totalCostInr,
    billingMonth,
    scheduledFor,
    batchId,
    securePortalUrl,
    documentRef,
    outstandingAmountSnapshot,
    suppressionReason: primaryRoute.suppressionReason,
    deliveryStatus: primaryRoute.suppressed
      ? 'suppressed'
      : scheduledFor
        ? 'scheduled'
        : primaryRoute.channel === 'call'
          ? 'manual_followup'
          : primaryRoute.channel === 'in_app' || primaryRoute.channel === 'push'
            ? 'delivered'
            : 'queued',
    providerMode:
      primaryRoute.channel === 'call' ||
      primaryRoute.channel === 'print' ||
      primaryRoute.channel === 'in_app' ||
      primaryRoute.channel === 'push'
        ? 'local'
        : 'test_mode',
    createdAt: nowIso,
    retryCount: 0,
    notes: primaryRoute.costNote,
  });

  // Optional Secondary Guardian: ONLY for critical/emergency notifications (prevents doubling routine costs)
  if (
    priority === 'emergency' &&
    student.secondaryPhone &&
    student.secondaryPhone.trim() &&
    student.secondaryPhone.trim() !== student.primaryPhone.trim()
  ) {
    const secKey = `${idempotencyKey}__secondary`;
    if (!existingJobs.some((j) => j.idempotencyKey === secKey)) {
      const secChannel: NotificationChannel = student.whatsappAvailable ? 'whatsapp' : student.smsAvailable ? 'sms' : 'call';
      const secCategory: WhatsAppMessageCategory =
        secChannel === 'whatsapp' ? 'emergency' : secChannel === 'sms' ? 'emergency' : 'offline_manual';
      const secCost = computeUnitCost(secChannel, secCategory, policy);

      createdJobs.push({
        id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        idempotencyKey: secKey,
        eventType,
        studentId: student.studentId,
        studentName: student.fullName,
        guardianId: student.guardianId,
        guardianName: student.secondaryGuardianName || `${student.primaryGuardianName} (Secondary Contact)`,
        guardianPhone: student.secondaryPhone,
        recipientTier: 'secondary',
        priority: 'emergency',
        channel: secChannel,
        language: lang,
        message: finalMessage,
        messageCategory: secCategory,
        providerName: secCost.providerName,
        metaChargeInr: secCost.metaChargeInr,
        providerFeeInr: secCost.providerFeeInr,
        totalCostInr: secCost.totalCostInr,
        billingMonth,
        batchId,
        deliveryStatus: secChannel === 'call' ? 'manual_followup' : 'queued',
        providerMode: secChannel === 'call' ? 'local' : 'test_mode',
        createdAt: nowIso,
        retryCount: 0,
        notes: 'Secondary guardian notified automatically for critical emergency alert.',
      });
    }
  }

  return { jobs: createdJobs, duplicatePrevented: false, suppressedCount };
}

/**
 * Consolidates Homework + Normal Class Notices into ONE Daily or Weekly Digest per Primary Guardian.
 * Avoids sending 4-6 separate daily WhatsApp messages per child!
 */
export function buildConsolidatedDigestBatch(
  state: SchoolState,
  createdBy: string,
  nowIso = new Date().toISOString()
): { batch: NotificationBatch; jobs: NotificationJob[] } {
  const policy = state.communicationPolicy;
  const dateTag = nowIso.slice(0, 10);
  const batchId = `BATCH-DIGEST-${dateTag}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const currentMonthSpend = calculateMonthlySpend(state.notifications, getBillingMonth(nowIso)).totalSpendInr;

  // Group active students by primary guardianId so multi-child families receive ONE consolidated digest
  const guardianMap = new Map<string, Student[]>();
  for (const s of state.students) {
    if (s.status !== 'active' && s.status !== 'admitted') continue;
    const list = guardianMap.get(s.guardianId) ?? [];
    list.push(s);
    guardianMap.set(s.guardianId, list);
  }

  const jobs: NotificationJob[] = [];
  let suppressedCount = 0;
  let individualAlertsConsolidated = 0;

  for (const [guardianId, children] of guardianMap.entries()) {
    const primaryChild = children[0];
    const childClasses = new Set(children.map((c) => c.className));
    const relevantHomework = state.homework.filter((h) => childClasses.has(h.className));
    const relevantNotices = state.notices.filter(
      (n) =>
        n.priority === 'normal' &&
        (n.audience === 'all' || n.audience === 'guardians' || (n.audience === 'class' && n.targetClass && childClasses.has(n.targetClass)))
    );

    const itemCount = relevantHomework.length + relevantNotices.length;
    if (itemCount === 0) continue;
    individualAlertsConsolidated += itemCount;

    const childNames = children.map((c) => `${c.fullName} (${c.className})`).join(', ');
    const hwSummary = relevantHomework.slice(0, 3).map((h) => `${h.subject}: ${h.title}`).join('; ');
    const noticeSummary = relevantNotices.slice(0, 2).map((n) => n.titleEn).join('; ');
    const noticeSummaryHi = relevantNotices.slice(0, 2).map((n) => n.titleHi || n.titleEn).join('; ');

    const freqLabel = policy.homeworkDigestFrequency === 'weekly' ? 'Weekly' : 'Daily';
    const freqLabelHi = policy.homeworkDigestFrequency === 'weekly' ? 'साप्ताहिक' : 'दैनिक';
    const idempotencyKey = `digest_${policy.homeworkDigestFrequency}_${guardianId}_${dateTag}`;

    const res = createOptimizedNotifications([...state.notifications, ...jobs], {
      eventType: 'homework_digest',
      student: primaryChild,
      idempotencyKey,
      priority: 'routine',
      policy,
      currentMonthSpendInr: currentMonthSpend,
      batchId,
      scheduledFor: `${dateTag}T${policy.digestSendTime}:00`,
      documentRef: relevantNotices[0] ? { type: 'notice', id: relevantNotices[0].id } : undefined,
      messageEn: `${freqLabel} School Digest for ${childNames}: ${relevantHomework.length} homework item(s)${hwSummary ? ` (${hwSummary})` : ''}; ${relevantNotices.length} notice(s)${noticeSummary ? ` (${noticeSummary})` : ''}. View full details in Parent Portal.`,
      messageHi: `${freqLabelHi} स्कूल सार (${childNames}): ${relevantHomework.length} होमवर्क${hwSummary ? ` (${hwSummary})` : ''} और ${relevantNotices.length} सूचनाएँ${noticeSummaryHi ? ` (${noticeSummaryHi})` : ''}। पूरा विवरण अभिभावक पोर्टल पर देखें।`,
      nowIso,
    });

    suppressedCount += res.suppressedCount;
    jobs.push(...res.jobs);
  }

  const estimatedCostInr = roundMoney(jobs.reduce((sum, j) => sum + (j.totalCostInr ?? 0), 0));
  const unoptimizedWhatsappUnit = policy.rateCardInr.whatsappUtilityMeta + policy.rateCardInr.whatsappUtilityProvider;
  const estimatedSavingsInr = roundMoney(Math.max(0, individualAlertsConsolidated * unoptimizedWhatsappUnit - estimatedCostInr));

  const batch: NotificationBatch = {
    id: batchId,
    batchType: 'homework_digest',
    label: `${policy.homeworkDigestFrequency === 'weekly' ? 'Weekly' : 'Daily'} Homework & Class Notice Digest (${dateTag})`,
    scheduledFor: `${dateTag}T${policy.digestSendTime}:00`,
    createdAt: nowIso,
    createdBy,
    totalRecipients: guardianMap.size,
    queuedCount: jobs.filter((j) => j.deliveryStatus !== 'suppressed').length,
    suppressedCount,
    estimatedCostInr,
    estimatedSavingsInr,
    status: 'scheduled',
  };

  return { batch, jobs };
}

/**
 * Consolidated Fee Reminder Batch with Same-Amount Deduplication Guard:
 * - Groups dues per guardian/student on configurable schedule.
 * - Never re-sends a reminder for the exact same outstanding amount within the configured cooldown window.
 */
export function buildConsolidatedFeeReminderBatch(
  state: SchoolState,
  createdBy: string,
  nowIso = new Date().toISOString()
): { batch: NotificationBatch; jobs: NotificationJob[]; skippedSameAmountCount: number } {
  const policy = state.communicationPolicy;
  const dateTag = nowIso.slice(0, 10);
  const nowMs = new Date(nowIso).getTime();
  const cooldownMs = Math.max(1, policy.feeReminderCooldownDays) * 86_400_000;
  const batchId = `BATCH-FEE-${dateTag}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  let runningMonthSpend = calculateMonthlySpend(state.notifications, getBillingMonth(nowIso)).totalSpendInr;

  const jobs: NotificationJob[] = [];
  let suppressedCount = 0;
  let skippedSameAmountCount = 0;

  // Group outstanding students by primary guardian (1 consolidated reminder per family!)
  const familyDues = new Map<string, { primaryStudent: Student; totalDue: number; childSummaries: string[] }>();

  for (const student of state.students) {
    if (student.status !== 'active' && student.status !== 'admitted') continue;
    const summary = calculateStudentFeeSummary(student, state.feeStructures, state.feeTransactions);
    if (summary.outstandingBalance <= 0) continue;

    const existing = familyDues.get(student.guardianId);
    if (existing) {
      existing.totalDue += summary.outstandingBalance;
      existing.childSummaries.push(`${student.fullName}: ${formatINR(summary.outstandingBalance)}`);
    } else {
      familyDues.set(student.guardianId, {
        primaryStudent: student,
        totalDue: summary.outstandingBalance,
        childSummaries: [`${student.fullName}: ${formatINR(summary.outstandingBalance)}`],
      });
    }
  }

  for (const [guardianId, entry] of familyDues.entries()) {
    // Check same-amount repeat guard
    const priorSameAmount = state.notifications.find(
      (n) =>
        n.eventType === 'fee_reminder' &&
        n.guardianId === guardianId &&
        n.deliveryStatus !== 'suppressed' &&
        n.outstandingAmountSnapshot === entry.totalDue &&
        nowMs - new Date(n.createdAt).getTime() < cooldownMs
    );

    if (policy.suppressRepeatedSameAmountFeeReminder && priorSameAmount) {
      skippedSameAmountCount += 1;
      suppressedCount += 1;
      continue;
    }

    const cycleKey = `fee_rem_${policy.feeReminderSchedule}_${guardianId}_${entry.totalDue}_${dateTag}`;
    const res = createOptimizedNotifications([...state.notifications, ...jobs], {
      eventType: 'fee_reminder',
      student: entry.primaryStudent,
      idempotencyKey: cycleKey,
      priority: 'important',
      policy,
      currentMonthSpendInr: runningMonthSpend,
      batchId,
      outstandingAmountSnapshot: entry.totalDue,
      documentRef: { type: 'fee_receipt', id: entry.primaryStudent.studentId },
      messageEn: `Consolidated Fee Reminder (${state.config.activeSession}): Total outstanding balance ${formatINR(entry.totalDue)} (${entry.childSummaries.join(', ')}). View digital ledger & receipts in Parent Portal.`,
      messageHi: `समेकित फ़ीस अनुस्मारक (${state.config.activeSession}): कुल बकाया राशि ${formatINR(entry.totalDue)} (${entry.childSummaries.join(', ')})। डिजिटल खाता व रसीद अभिभावक पोर्टल में देखें।`,
      nowIso,
    });

    for (const j of res.jobs) {
      runningMonthSpend = roundMoney(runningMonthSpend + (j.totalCostInr ?? 0));
    }
    suppressedCount += res.suppressedCount;
    jobs.push(...res.jobs);
  }

  const estimatedCostInr = roundMoney(jobs.reduce((sum, j) => sum + (j.totalCostInr ?? 0), 0));
  const waUnit = policy.rateCardInr.whatsappUtilityMeta + policy.rateCardInr.whatsappUtilityProvider;
  const totalStudentsWithDues = state.students.filter(
    (s) => calculateStudentFeeSummary(s, state.feeStructures, state.feeTransactions).outstandingBalance > 0
  ).length;
  const estimatedSavingsInr = roundMoney(Math.max(0, totalStudentsWithDues * waUnit - estimatedCostInr));

  const batch: NotificationBatch = {
    id: batchId,
    batchType: 'fee_reminder',
    label: `Consolidated Fee Reminders (${policy.feeReminderSchedule.replace('_', ' ')}) — ${dateTag}`,
    scheduledFor: nowIso,
    createdAt: nowIso,
    createdBy,
    totalRecipients: familyDues.size,
    queuedCount: jobs.filter((j) => j.deliveryStatus !== 'suppressed').length,
    suppressedCount,
    estimatedCostInr,
    estimatedSavingsInr,
    status: 'dispatched',
  };

  return { batch, jobs, skippedSameAmountCount };
}

/**
 * Parent-Initiated Self-Service WhatsApp Query Handler (Official 24-Hour Customer Service Window -> ₹0 Meta charge)
 * Strictly scopes data to the verified guardian phone number's linked children only.
 */
export function resolveParentSelfServiceQuery(
  phoneInput: string,
  queryText: string,
  state: SchoolState,
  nowIso = new Date().toISOString()
): {
  interaction: SelfServiceInteraction;
  matchedGuardianId?: string;
  consentAction?: 'opt_out_whatsapp' | 'opt_in_whatsapp';
  windowExpiresAt: string;
} {
  const digits = phoneInput.replace(/\D/g, '').slice(-10);
  const matchedStudent = state.students.find(
    (s) => s.primaryPhone.replace(/\D/g, '').slice(-10) === digits
  );
  const windowExpiresAt = new Date(new Date(nowIso).getTime() + 24 * 60 * 60 * 1000).toISOString();
  const normalized = queryText.trim().toLowerCase();

  if (!matchedStudent) {
    return {
      windowExpiresAt,
      interaction: {
        id: `SS-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        timestamp: nowIso,
        guardianPhone: phoneInput,
        guardianName: 'Unregistered Number',
        queryText,
        detectedIntent: 'help',
        replyText:
          'This mobile number is not registered as a primary guardian with Aarav National Public School, Nagarda. Please contact the school office to link your mobile number.',
        windowStatus: 'active_24h_free',
        metaChargeInr: 0,
        providerFeeInr: 0,
      },
    };
  }

  const guardianId = matchedStudent.guardianId;
  const lang = matchedStudent.preferredLanguage;
  const portfolio = getGuardianScopedPortfolio(guardianId, state);
  const portalUrl = buildSecurePortalDocumentUrl('portal', matchedStudent.studentId, guardianId);

  // Opt-out / Opt-in compliance keywords (Official WhatsApp policy requirement)
  if (normalized === 'stop' || normalized.includes('opt out') || normalized.includes('optout') || normalized.includes('बंद')) {
    return {
      matchedGuardianId: guardianId,
      consentAction: 'opt_out_whatsapp',
      windowExpiresAt,
      interaction: {
        id: `SS-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        timestamp: nowIso,
        guardianId,
        guardianPhone: matchedStudent.primaryPhone,
        guardianName: matchedStudent.primaryGuardianName,
        queryText,
        detectedIntent: 'opt_out',
        replyText:
          lang === 'hi'
            ? `आपने WhatsApp सूचनाएँ बंद (OPT-OUT) कर दी हैं। आपातकालीन सुरक्षा सूचनाएँ SMS/कॉल से मिलेंगी और सभी विवरण अभिभावक पोर्टल में उपलब्ध रहेंगे। पुनः चालू करने के लिए START लिखें।`
            : `You have opted out of routine WhatsApp notifications. Critical safety alerts will still reach you via SMS/Call, and full records remain available in the Parent Portal. Reply START anytime to re-enable.`,
        windowStatus: 'active_24h_free',
        metaChargeInr: 0,
        providerFeeInr: 0,
        securePortalUrl: portalUrl,
      },
    };
  }

  if (normalized === 'start' || normalized.includes('opt in') || normalized.includes('शुरू')) {
    return {
      matchedGuardianId: guardianId,
      consentAction: 'opt_in_whatsapp',
      windowExpiresAt,
      interaction: {
        id: `SS-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        timestamp: nowIso,
        guardianId,
        guardianPhone: matchedStudent.primaryPhone,
        guardianName: matchedStudent.primaryGuardianName,
        queryText,
        detectedIntent: 'opt_in',
        replyText:
          lang === 'hi'
            ? `धन्यवाद! आवश्यक विद्यालय सूचनाओं के लिए WhatsApp सहमति पुनः सक्रिय हो गई है। (फ़ीस, उपस्थिति, होमवर्क, परिणाम या सूचना जानने के लिए संदेश भेजें)`
            : `Thank you! WhatsApp consent is now active for essential school alerts. Reply FEES, ATTENDANCE, HOMEWORK, RESULTS, or NOTICES anytime.`,
        windowStatus: 'active_24h_free',
        metaChargeInr: 0,
        providerFeeInr: 0,
      },
    };
  }

  // 1. FEES
  if (normalized === '1' || normalized.includes('fee') || normalized.includes('फ़ीस') || normalized.includes('फीस')) {
    const lines = portfolio.children.map((child) => {
      const f = calculateStudentFeeSummary(child, state.feeStructures, portfolio.feeTransactions);
      return `${child.fullName} (${child.className}): Paid ${formatINR(f.totalPaid)}, Balance ${formatINR(f.outstandingBalance)}`;
    });
    const lastTx = portfolio.feeTransactions[0];
    const receiptLink = lastTx
      ? buildSecurePortalDocumentUrl('fee_receipt', lastTx.receiptNumber, guardianId)
      : portalUrl;

    return {
      matchedGuardianId: guardianId,
      windowExpiresAt,
      interaction: {
        id: `SS-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        timestamp: nowIso,
        guardianId,
        guardianPhone: matchedStudent.primaryPhone,
        guardianName: matchedStudent.primaryGuardianName,
        queryText,
        detectedIntent: 'fees',
        replyText:
          lang === 'hi'
            ? `फ़ीस विवरण (${matchedStudent.primaryGuardianName}): ${lines.join(' | ')}। डिजिटल रसीद पोर्टल लिंक: ${receiptLink}`
            : `Fee Summary for ${matchedStudent.primaryGuardianName}: ${lines.join(' | ')}. View receipts securely: ${receiptLink}`,
        windowStatus: 'active_24h_free',
        metaChargeInr: 0,
        providerFeeInr: 0,
        securePortalUrl: receiptLink,
      },
    };
  }

  // 2. ATTENDANCE
  if (normalized === '2' || normalized.includes('att') || normalized.includes('उपस्थिति') || normalized.includes('हाजिरी')) {
    const lines = portfolio.children.map((child) => {
      const stats = calculateAttendancePercentage(portfolio.attendance, child.studentId);
      const latest = portfolio.attendance.find((a) => a.studentId === child.studentId);
      return `${child.fullName}: ${stats.percentage}% (${stats.presentDays}/${stats.totalDays} days; latest ${latest ? `${latest.date} ${latest.status}` : 'no record'})`;
    });
    return {
      matchedGuardianId: guardianId,
      windowExpiresAt,
      interaction: {
        id: `SS-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        timestamp: nowIso,
        guardianId,
        guardianPhone: matchedStudent.primaryPhone,
        guardianName: matchedStudent.primaryGuardianName,
        queryText,
        detectedIntent: 'attendance',
        replyText:
          lang === 'hi'
            ? `उपस्थिति सारांश: ${lines.join(' | ')}। पूरा रिकॉर्ड: ${portalUrl}`
            : `Attendance Summary: ${lines.join(' | ')}. Full calendar: ${portalUrl}`,
        windowStatus: 'active_24h_free',
        metaChargeInr: 0,
        providerFeeInr: 0,
        securePortalUrl: portalUrl,
      },
    };
  }

  // 3. HOMEWORK
  if (normalized === '3' || normalized.includes('home') || normalized.includes('hw') || normalized.includes('होमवर्क')) {
    const hwLines = portfolio.homework
      .slice(0, 3)
      .map((h) => `[${h.className} · ${h.subject}] ${h.title} (Due ${h.dueDate})`);
    return {
      matchedGuardianId: guardianId,
      windowExpiresAt,
      interaction: {
        id: `SS-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        timestamp: nowIso,
        guardianId,
        guardianPhone: matchedStudent.primaryPhone,
        guardianName: matchedStudent.primaryGuardianName,
        queryText,
        detectedIntent: 'homework',
        replyText:
          hwLines.length > 0
            ? `Latest Homework: ${hwLines.join(' | ')}. Details: ${portalUrl}`
            : `No pending homework entries right now. Parent Portal: ${portalUrl}`,
        windowStatus: 'active_24h_free',
        metaChargeInr: 0,
        providerFeeInr: 0,
        securePortalUrl: portalUrl,
      },
    };
  }

  // 4. RESULTS (STRICTLY PUBLISHED ONLY!)
  if (normalized === '4' || normalized.includes('res') || normalized.includes('exam') || normalized.includes('परिणाम') || normalized.includes('रिजल्ट')) {
    const resLines = portfolio.examResults.map((r) => {
      const child = portfolio.children.find((c) => c.studentId === r.studentId);
      return `${child?.fullName ?? r.studentId} — ${r.examName}: ${r.percentage}% (Grade ${r.grade})`;
    });
    const resultLink = portfolio.examResults[0]
      ? buildSecurePortalDocumentUrl('report_card', portfolio.examResults[0].id, guardianId)
      : portalUrl;

    return {
      matchedGuardianId: guardianId,
      windowExpiresAt,
      interaction: {
        id: `SS-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        timestamp: nowIso,
        guardianId,
        guardianPhone: matchedStudent.primaryPhone,
        guardianName: matchedStudent.primaryGuardianName,
        queryText,
        detectedIntent: 'results',
        replyText:
          resLines.length > 0
            ? `Published Results: ${resLines.join(' | ')}. Secure Report Card Link: ${resultLink}`
            : lang === 'hi'
              ? `अभी कोई घोषित परीक्षा परिणाम उपलब्ध नहीं है। पोर्टल: ${portalUrl}`
              : `No published exam results available yet. Parent Portal: ${portalUrl}`,
        windowStatus: 'active_24h_free',
        metaChargeInr: 0,
        providerFeeInr: 0,
        securePortalUrl: resultLink,
      },
    };
  }

  // 5. NOTICES
  if (normalized === '5' || normalized.includes('notic') || normalized.includes('सूचना')) {
    const nLines = portfolio.notices
      .slice(0, 2)
      .map((n) => `${n.publishedAt}: ${lang === 'hi' ? n.titleHi || n.titleEn : n.titleEn}`);
    const noticeLink = portfolio.notices[0]
      ? buildSecurePortalDocumentUrl('notice', portfolio.notices[0].id, guardianId)
      : portalUrl;
    return {
      matchedGuardianId: guardianId,
      windowExpiresAt,
      interaction: {
        id: `SS-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        timestamp: nowIso,
        guardianId,
        guardianPhone: matchedStudent.primaryPhone,
        guardianName: matchedStudent.primaryGuardianName,
        queryText,
        detectedIntent: 'notices',
        replyText: `Latest School Notices: ${nLines.join(' | ')}. Circular link: ${noticeLink}`,
        windowStatus: 'active_24h_free',
        metaChargeInr: 0,
        providerFeeInr: 0,
        securePortalUrl: noticeLink,
      },
    };
  }

  // Default Bilingual Self-Service Menu (Free 24h Service Window)
  return {
    matchedGuardianId: guardianId,
    windowExpiresAt,
    interaction: {
      id: `SS-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      timestamp: nowIso,
      guardianId,
      guardianPhone: matchedStudent.primaryPhone,
      guardianName: matchedStudent.primaryGuardianName,
      queryText,
      detectedIntent: 'help',
      replyText:
        lang === 'hi'
          ? `नमस्ते ${matchedStudent.primaryGuardianName} जी (${state.config.schoolNameHi})! मुफ़्त स्व-सेवा मेनू — लिखें: 1 (फ़ीस), 2 (उपस्थिति), 3 (होमवर्क), 4 (परिणाम), 5 (सूचना), या STOP (बंद करने हेतु)। पोर्टल: ${portalUrl}`
          : `Welcome ${matchedStudent.primaryGuardianName} (${state.config.schoolName})! Free Self-Service Menu — Reply: 1 (FEES), 2 (ATTENDANCE), 3 (HOMEWORK), 4 (RESULTS), 5 (NOTICES), or STOP to opt out. Portal: ${portalUrl}`,
      windowStatus: 'active_24h_free',
      metaChargeInr: 0,
      providerFeeInr: 0,
      securePortalUrl: portalUrl,
    },
  };
}

export interface MonthlyCostReport {
  billingMonth: string;
  totalMessages: number;
  deliveredOrSentCount: number;
  failedOrRetryCount: number;
  suppressedCount: number;
  totalMetaChargesInr: number;
  totalProviderFeesInr: number;
  totalSpendInr: number;
  costPerStudentInr: number;
  costPerGuardianInr: number;
  budgetLimitInr: number;
  budgetUsedPercent: number;
  budgetStatus: 'healthy' | 'warning' | 'exceeded';
  channelBreakdown: Record<NotificationChannel, { count: number; spendInr: number; failedCount: number }>;
  categoryBreakdown: Record<string, { count: number; metaInr: number; providerInr: number; totalInr: number }>;
  freeServiceWindowReplies: number;
}

export function calculateMonthlySpend(
  jobs: NotificationJob[],
  billingMonth = getBillingMonth()
): { totalMetaChargesInr: number; totalProviderFeesInr: number; totalSpendInr: number } {
  let meta = 0;
  let provider = 0;
  for (const j of jobs) {
    const jobMonth = j.billingMonth || j.createdAt.slice(0, 7);
    if (jobMonth !== billingMonth) continue;
    if (j.deliveryStatus === 'suppressed' || j.deliveryStatus === 'failed') continue;
    meta += j.metaChargeInr ?? 0;
    provider += j.providerFeeInr ?? 0;
  }
  return {
    totalMetaChargesInr: roundMoney(meta),
    totalProviderFeesInr: roundMoney(provider),
    totalSpendInr: roundMoney(meta + provider),
  };
}

export function buildMonthlyCostReport(
  state: SchoolState,
  billingMonth = getBillingMonth()
): MonthlyCostReport {
  const monthJobs = state.notifications.filter((j) => (j.billingMonth || j.createdAt.slice(0, 7)) === billingMonth);
  const monthSelfService = state.selfServiceLogs.filter((s) => s.timestamp.slice(0, 7) === billingMonth);
  const activeStudents = state.students.filter((s) => s.status === 'active' || s.status === 'admitted');
  const distinctGuardians = new Set(activeStudents.map((s) => s.guardianId)).size;

  const channelBreakdown: MonthlyCostReport['channelBreakdown'] = {
    whatsapp: { count: 0, spendInr: 0, failedCount: 0 },
    sms: { count: 0, spendInr: 0, failedCount: 0 },
    email: { count: 0, spendInr: 0, failedCount: 0 },
    push: { count: 0, spendInr: 0, failedCount: 0 },
    in_app: { count: 0, spendInr: 0, failedCount: 0 },
    print: { count: 0, spendInr: 0, failedCount: 0 },
    call: { count: 0, spendInr: 0, failedCount: 0 },
  };

  const categoryBreakdown: MonthlyCostReport['categoryBreakdown'] = {};

  let totalMeta = 0;
  let totalProvider = 0;
  let deliveredOrSentCount = 0;
  let failedOrRetryCount = 0;
  let suppressedCount = 0;

  for (const job of monthJobs) {
    const ch = (job.channel in channelBreakdown ? job.channel : 'in_app') as NotificationChannel;
    const cat = job.messageCategory || (ch === 'whatsapp' ? 'utility' : ch === 'sms' ? 'sms_transactional' : 'portal_free');
    const isBillable = job.deliveryStatus !== 'suppressed' && job.deliveryStatus !== 'failed';
    const meta = isBillable ? (job.metaChargeInr ?? 0) : 0;
    const provider = isBillable ? (job.providerFeeInr ?? 0) : 0;
    const total = roundMoney(meta + provider);

    channelBreakdown[ch].count += 1;
    channelBreakdown[ch].spendInr = roundMoney(channelBreakdown[ch].spendInr + total);
    if (job.deliveryStatus === 'failed' || job.deliveryStatus === 'retry_required') {
      channelBreakdown[ch].failedCount += 1;
      failedOrRetryCount += 1;
    } else if (job.deliveryStatus === 'suppressed') {
      suppressedCount += 1;
    } else if (job.deliveryStatus === 'sent' || job.deliveryStatus === 'delivered' || job.deliveryStatus === 'read') {
      deliveredOrSentCount += 1;
    }

    if (!categoryBreakdown[cat]) {
      categoryBreakdown[cat] = { count: 0, metaInr: 0, providerInr: 0, totalInr: 0 };
    }
    categoryBreakdown[cat].count += 1;
    categoryBreakdown[cat].metaInr = roundMoney(categoryBreakdown[cat].metaInr + meta);
    categoryBreakdown[cat].providerInr = roundMoney(categoryBreakdown[cat].providerInr + provider);
    categoryBreakdown[cat].totalInr = roundMoney(categoryBreakdown[cat].totalInr + total);

    totalMeta += meta;
    totalProvider += provider;
  }

  // Include free 24h self-service replies in category transparency
  if (monthSelfService.length > 0) {
    if (!categoryBreakdown.service) {
      categoryBreakdown.service = { count: 0, metaInr: 0, providerInr: 0, totalInr: 0 };
    }
    categoryBreakdown.service.count += monthSelfService.length;
    channelBreakdown.whatsapp.count += monthSelfService.length;
    deliveredOrSentCount += monthSelfService.length;
  }

  const totalSpendInr = roundMoney(totalMeta + totalProvider);
  const budgetLimitInr = state.communicationPolicy.monthlyBudgetLimitInr;
  const budgetUsedPercent = budgetLimitInr > 0 ? Math.round((totalSpendInr / budgetLimitInr) * 1000) / 10 : 0;
  const budgetStatus: MonthlyCostReport['budgetStatus'] =
    budgetUsedPercent >= 100
      ? 'exceeded'
      : budgetUsedPercent >= state.communicationPolicy.budgetWarningThresholdPercent
        ? 'warning'
        : 'healthy';

  return {
    billingMonth,
    totalMessages: monthJobs.length + monthSelfService.length,
    deliveredOrSentCount,
    failedOrRetryCount,
    suppressedCount,
    totalMetaChargesInr: roundMoney(totalMeta),
    totalProviderFeesInr: roundMoney(totalProvider),
    totalSpendInr,
    costPerStudentInr: activeStudents.length > 0 ? roundMoney(totalSpendInr / activeStudents.length) : 0,
    costPerGuardianInr: distinctGuardians > 0 ? roundMoney(totalSpendInr / distinctGuardians) : 0,
    budgetLimitInr,
    budgetUsedPercent,
    budgetStatus,
    channelBreakdown,
    categoryBreakdown,
    freeServiceWindowReplies: monthSelfService.length,
  };
}

/**
 * 1,000-Student Cost Model Calculator:
 * Transparently compares Naive "WhatsApp for Everything" vs. ANPS Cost-Optimised Multi-Channel Routing.
 */
export function calculate1000StudentMonthlyBenchmark(
  policy: CommunicationPolicyConfig,
  studentCount = 1000
): {
  studentCount: number;
  estimatedGuardians: number;
  unoptimizedMessagesPerMonth: number;
  unoptimizedMonthlySpendInr: number;
  optimizedPaidWhatsappPerMonth: number;
  optimizedFreePortalPushPerMonth: number;
  optimizedSmsOfflinePerMonth: number;
  optimizedMonthlySpendInr: number;
  monthlySavingsInr: number;
  savingsPercent: number;
  optimizedCostPerStudentInr: number;
  optimizedCostPerGuardianInr: number;
} {
  const estimatedGuardians = Math.round(studentCount * 0.82); // Sibling consolidation (~1.22 children/family)
  const waUtility = policy.rateCardInr.whatsappUtilityMeta + policy.rateCardInr.whatsappUtilityProvider;
  const smsUnit = policy.rateCardInr.smsUnit;
  const workingDays = 22;

  // Unoptimized: routine daily present/absent (22 * 1000) + 2 guardians * notices + daily homework (22 * 1000) + 2x fee reminders + receipts
  const unoptimizedMessagesPerMonth =
    studentCount * workingDays + // daily present/absent
    studentCount * workingDays + // daily homework on WhatsApp
    studentCount * 2 * 4 + // 4 notices sent to both parents
    studentCount * 2 + // repeated fee reminders
    studentCount; // monthly receipts
  const unoptimizedMonthlySpendInr = roundMoney(unoptimizedMessagesPerMonth * waUtility);

  // Optimised ANPS Multi-Channel Model (~1,000 students):
  // - Only ~7% daily absence/late exceptions -> 1000 * 0.07 * 22 = 1,540 events/mo (70% WhatsApp, 20% Push/Portal, 10% SMS/Call)
  // - Digests (homework & normal notices) -> 100% FREE Portal / Browser Push / Print (0 WhatsApp!)
  // - Consolidated Fee Reminders (1x/mo, ~45% families with dues, primary guardian only, 35% via Push/Portal, 50% WhatsApp, 15% SMS)
  // - Digital Receipt Links (~60% families paying/mo, 40% Push/Portal, 45% WhatsApp, 15% SMS/Print)
  // - Parent-initiated self-service queries (~1,200/mo) -> ₹0.00 in official 24h Service Window!
  const absenceExceptions = Math.round(studentCount * 0.07 * workingDays);
  const feeReminderFamilies = Math.round(estimatedGuardians * 0.45);
  const receiptEvents = Math.round(estimatedGuardians * 0.6);
  const emergencyBroadcast = Math.round(estimatedGuardians * 0.25); // occasional urgent weather/holiday alert

  const paidWaAbsence = Math.round(absenceExceptions * 0.7);
  const paidWaFees = Math.round(feeReminderFamilies * 0.5);
  const paidWaReceipts = Math.round(receiptEvents * 0.45);
  const paidWaEmergency = Math.round(emergencyBroadcast * 0.75);
  const optimizedPaidWhatsappPerMonth = paidWaAbsence + paidWaFees + paidWaReceipts + paidWaEmergency;

  const optimizedSmsOfflinePerMonth =
    Math.round(absenceExceptions * 0.12) +
    Math.round(feeReminderFamilies * 0.15) +
    Math.round(receiptEvents * 0.1) +
    Math.round(emergencyBroadcast * 0.2);

  const optimizedFreePortalPushPerMonth =
    estimatedGuardians * workingDays + // daily consolidated homework/notice digests on Portal/Push
    Math.round(absenceExceptions * 0.18) +
    Math.round(feeReminderFamilies * 0.35) +
    Math.round(receiptEvents * 0.45) +
    1200; // parent-initiated 24h service window queries

  const optimizedMonthlySpendInr = roundMoney(
    optimizedPaidWhatsappPerMonth * waUtility + optimizedSmsOfflinePerMonth * smsUnit
  );
  const monthlySavingsInr = roundMoney(Math.max(0, unoptimizedMonthlySpendInr - optimizedMonthlySpendInr));
  const savingsPercent =
    unoptimizedMonthlySpendInr > 0
      ? Math.round((monthlySavingsInr / unoptimizedMonthlySpendInr) * 1000) / 10
      : 0;

  return {
    studentCount,
    estimatedGuardians,
    unoptimizedMessagesPerMonth,
    unoptimizedMonthlySpendInr,
    optimizedPaidWhatsappPerMonth,
    optimizedFreePortalPushPerMonth,
    optimizedSmsOfflinePerMonth,
    optimizedMonthlySpendInr,
    monthlySavingsInr,
    savingsPercent,
    optimizedCostPerStudentInr: roundMoney(optimizedMonthlySpendInr / studentCount),
    optimizedCostPerGuardianInr: roundMoney(optimizedMonthlySpendInr / estimatedGuardians),
  };
}
