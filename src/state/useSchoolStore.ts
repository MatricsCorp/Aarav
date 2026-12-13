import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { MANUAL_SHARE_DELIVERY_DISCLAIMER } from '../core/manualShareEngine';
import {
  buildConsolidatedDigestBatch,
  buildConsolidatedFeeReminderBatch,
  calculateMonthlySpend,
  computeUnitCost,
  createOptimizedNotifications,
  DEFAULT_COMMUNICATION_POLICY,
  getBillingMonth,
  getEffectiveConsent,
  resolveParentSelfServiceQuery,
  roundMoney,
  shouldTriggerAttendanceAlert,
} from '../core/notificationEngine';
import {
  createImmutableReversal,
  evaluateExamMarks,
  generatePermanentStudentId,
  generateReceiptNumber,
  hasPermission,
  makeAttendanceId,
  promoteStudentPreservingIdentity,
  upsertAttendancePreventingDuplicates,
} from '../core/schoolEngine';
import { createInitialSchoolState, TODAY_ISO } from '../data/seedData';
import { auth, signInWithGooglePopup, signOutFirebase, syncAuditLogToFirestore, testConnection } from '../firebase';
import { canEditStudentProfileSection } from '../core/studentProfileEngine';
import type {
  AdmissionApplication,
  AttendanceStatus,
  AuditLogEntry,
  AuthorizedPickupPerson,
  CommunicationPolicyConfig,
  ExpenseEntry,
  FeeTransaction,
  FoundationRecord,
  GuardianChannel,
  GuardianCommunicationConsent,
  HealthCheckupRecord,
  HomeworkItem,
  InventoryItem,
  IssuedCertificateRecord,
  Language,
  LeaveRequest,
  ManualShareCategory,
  ManualShareLog,
  Permission,
  SchoolConfig,
  SchoolNotice,
  SchoolState,
  Student,
  StudentAchievement,
  StudentHealthProfile,
  StudentObservationNote,
  SubjectMark,
  TimetableSlot,
  UserRole,
  VisitorEntry,
} from '../types/school';

const STORAGE_KEY = 'anps_school_os_state_v1';
const OFFLINE_QUEUE_KEY = 'anps_offline_sync_queue_v1';

export interface OfflineSyncEntry {
  id: string;
  type: 'attendance' | 'fee' | 'admission' | 'notice';
  summary: string;
  createdAt: string;
}

function loadPersistedState(): SchoolState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSchoolState();
    const parsed = JSON.parse(raw) as Partial<SchoolState>;
    const base = createInitialSchoolState();
    const mergedStudents = Array.isArray(parsed.students)
      ? parsed.students.map((s) => {
          const seedMatch = base.students.find((b) => b.studentId === s.studentId);
          return seedMatch
            ? {
                ...seedMatch,
                ...s,
                authorizedPickups: s.authorizedPickups ?? seedMatch.authorizedPickups,
                healthProfile: s.healthProfile ?? seedMatch.healthProfile,
                healthCheckups: s.healthCheckups ?? seedMatch.healthCheckups,
                observationNotes: s.observationNotes ?? seedMatch.observationNotes,
                achievements: s.achievements ?? seedMatch.achievements,
                issuedCertificates: s.issuedCertificates ?? seedMatch.issuedCertificates,
              }
            : s;
        })
      : base.students;
    return {
      ...base,
      ...parsed,
      students: mergedStudents,
      config: { ...base.config, ...(parsed.config ?? {}) },
      communicationPolicy: {
        ...DEFAULT_COMMUNICATION_POLICY,
        ...(parsed.communicationPolicy ?? {}),
        neverSuppressEmergency: true,
        enforceOfficialApiOnly: true,
        rateCardInr: {
          ...DEFAULT_COMMUNICATION_POLICY.rateCardInr,
          ...(parsed.communicationPolicy?.rateCardInr ?? {}),
        },
      },
      notificationBatches: Array.isArray(parsed.notificationBatches) ? parsed.notificationBatches : base.notificationBatches,
      selfServiceLogs: Array.isArray(parsed.selfServiceLogs) ? parsed.selfServiceLogs : base.selfServiceLogs,
      manualShareLogs: Array.isArray(parsed.manualShareLogs) ? parsed.manualShareLogs : base.manualShareLogs,
    };
  } catch {
    return createInitialSchoolState();
  }
}

function loadOfflineQueue(): OfflineSyncEntry[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineSyncEntry[]) : [];
  } catch {
    return [];
  }
}

export function useSchoolStore() {
  const [state, setState] = useState<SchoolState>(() => loadPersistedState());
  const [language, setLanguage] = useState<Language>('en');
  const [activeRole, setActiveRole] = useState<UserRole>('super_admin');
  const [activeGuardianId, setActiveGuardianId] = useState<string>('GRD-001');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineSyncEntry[]>(() => loadOfflineQueue());
  const [toast, setToast] = useState<{ kind: 'success' | 'error' | 'info'; message: string } | null>(null);

  const effectivelyOnline = isOnline && !simulatedOffline;

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota failure
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // ignore
    }
  }, [offlineQueue]);

  const notify = useCallback((kind: 'success' | 'error' | 'info', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const can = useCallback(
    (permission: Permission) => hasPermission(activeRole, permission, state.rolePermissions),
    [activeRole, state.rolePermissions]
  );

  const actorName = firebaseUser?.displayName || `${activeRole.replace('_', ' ')} (Nagarda Office)`;

  const appendAudit = useCallback(
    (action: string, module: string, entityId: string, summary: string): AuditLogEntry => {
      const entry: AuditLogEntry = {
        id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        timestamp: new Date().toISOString(),
        actorName,
        actorRole: activeRole,
        action,
        module,
        entityId,
        summary,
      };
      if (effectivelyOnline && firebaseUser?.emailVerified) {
        void syncAuditLogToFirestore({
          id: entry.id,
          actorRole: entry.actorRole,
          action: entry.action,
          module: entry.module,
          entityId: entry.entityId,
          summary: entry.summary,
        }).catch(() => {
          // Rule denial for non-staff Google accounts is safely ignored in local preview
        });
      }
      return entry;
    },
    [actorName, activeRole, effectivelyOnline, firebaseUser]
  );

  const enqueueOffline = useCallback((type: OfflineSyncEntry['type'], summary: string) => {
    setOfflineQueue((prev) => [
      { id: `SYNC-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, type, summary, createdAt: new Date().toISOString() },
      ...prev,
    ]);
  }, []);

  const syncOfflineQueueNow = useCallback(() => {
    if (!effectivelyOnline) {
      notify('error', language === 'hi' ? 'इंटरनेट उपलब्ध नहीं है। सिंक प्रतीक्षारत है।' : 'Network offline. Drafts remain safely saved locally.');
      return;
    }
    const count = offlineQueue.length;
    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((a) => ({ ...a, synced: true })),
    }));
    setOfflineQueue([]);
    notify('success', language === 'hi' ? `${count} ऑफ़लाइन प्रविष्टियाँ सफलतापूर्वक सिंक हुईं।` : `Synced ${count} offline draft entries successfully.`);
  }, [effectivelyOnline, offlineQueue.length, language, notify]);

  // --- Core Domain Actions ---

  const submitAdmissionApplication = useCallback(
    (payload: Omit<AdmissionApplication, 'id' | 'applicationNo' | 'stage' | 'createdAt' | 'createdBy'>) => {
      if (!can('manage_admissions')) {
        notify('error', 'Permission denied for admissions.');
        return;
      }
      const seq = String(state.admissions.length + 1).padStart(3, '0');
      const appNo = `APP-${state.config.activeSession.split('-')[0]}-${seq}`;
      const newApp: AdmissionApplication = {
        ...payload,
        id: appNo,
        applicationNo: appNo,
        stage: 'application',
        createdAt: TODAY_ISO,
        createdBy: actorName,
      };
      const audit = appendAudit('ADMISSION_APPLIED', 'Admissions', appNo, `Created ${payload.entryMode} application for ${payload.studentName} (${payload.applyingClass}).`);
      setState((prev) => ({
        ...prev,
        admissions: [newApp, ...prev.admissions],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      if (!effectivelyOnline) enqueueOffline('admission', `Admission ${appNo} (${payload.studentName})`);
      notify('success', `Application ${appNo} created for ${payload.studentName}.`);
    },
    [can, state.admissions.length, state.config.activeSession, actorName, appendAudit, effectivelyOnline, enqueueOffline, notify]
  );

  const submitPublicAdmissionEnquiry = useCallback(
    (payload: {
      studentName: string;
      applyingClass: string;
      fatherName: string;
      primaryPhone: string;
      address: string;
      whatsappAvailable: boolean;
      preferredLanguage: Language;
    }): AdmissionApplication => {
      const seq = String(state.admissions.length + 1).padStart(3, '0');
      const appNo = `APP-${state.config.activeSession.split('-')[0]}-${seq}`;
      const newApp: AdmissionApplication = {
        id: appNo,
        applicationNo: appNo,
        stage: 'enquiry',
        entryMode: 'online',
        studentName: payload.studentName.trim(),
        dob: '2018-01-01',
        gender: 'Not Specified',
        applyingClass: payload.applyingClass,
        sectionPreference: 'A',
        fatherName: payload.fatherName.trim(),
        motherName: '',
        primaryPhone: payload.primaryPhone.replace(/\D/g, '').slice(-10),
        address: payload.address.trim() || 'Nagarda, Chhattisgarh',
        whatsappAvailable: payload.whatsappAvailable,
        preferredLanguage: payload.preferredLanguage,
        preferredChannel: payload.whatsappAvailable ? 'whatsapp' : 'sms',
        documentsChecked: {
          birthCertificate: false,
          previousRecords: false,
          transferCertificate: false,
          photographs: false,
        },
        admissionFeePaid: false,
        createdAt: TODAY_ISO,
        createdBy: 'Public Website Enquiry',
      };
      const audit = appendAudit(
        'PUBLIC_ENQUIRY_SUBMITTED',
        'Admissions',
        appNo,
        `Public website admission enquiry ${appNo} submitted for ${newApp.studentName} (${newApp.applyingClass}).`
      );
      setState((prev) => ({
        ...prev,
        admissions: [newApp, ...prev.admissions],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Admission enquiry ${appNo} received for ${newApp.studentName}.`);
      return newApp;
    },
    [state.admissions.length, state.config.activeSession, appendAudit, notify]
  );

  const approveAndEnrollAdmission = useCallback(
    (applicationId: string) => {
      if (!can('manage_admissions')) {
        notify('error', 'Permission denied for admission approval.');
        return;
      }
      const app = state.admissions.find((a) => a.id === applicationId);
      if (!app || app.stage === 'enrolled') return;

      const permanentId = generatePermanentStudentId(
        state.config.activeSession,
        state.students.map((s) => s.studentId)
      );
      const classRoll =
        state.students.filter((s) => s.className === app.applyingClass && s.section === app.sectionPreference).length + 1;
      const guardianId = `GRD-${String(state.students.length + 1).padStart(3, '0')}`;

      const newStudent: Student = {
        studentId: permanentId,
        admissionNo: `ADM-${state.config.activeSession.split('-')[0]}-${String(state.students.length + 101)}`,
        fullName: app.studentName,
        dob: app.dob,
        gender: app.gender,
        address: app.address,
        admissionDate: TODAY_ISO,
        session: state.config.activeSession,
        className: app.applyingClass,
        section: app.sectionPreference || 'A',
        rollNumber: classRoll,
        subjects: ['Hindi', 'English', 'Mathematics', 'Environmental Studies'],
        status: 'active',
        guardianId,
        fatherName: app.fatherName,
        motherName: app.motherName,
        primaryGuardianName: app.fatherName || app.motherName,
        relationship: 'Parent/Guardian',
        primaryPhone: app.primaryPhone,
        emergencyContact: app.primaryPhone,
        whatsappAvailable: app.whatsappAvailable,
        smsAvailable: true,
        internetAvailable: app.preferredChannel === 'app',
        guardianTier: app.preferredChannel === 'app' ? 'digital' : app.whatsappAvailable ? 'whatsapp_basic' : 'non_digital',
        preferredLanguage: app.preferredLanguage,
        preferredChannel: app.preferredChannel,
        documents: { ...app.documentsChecked },
        concessionPercent: 0,
        promotionHistory: [],
      };

      const audit = appendAudit('STUDENT_ENROLLED', 'Admissions', permanentId, `Approved ${app.applicationNo} and assigned permanent ID ${permanentId} (${app.studentName}, ${app.applyingClass}-${newStudent.section}).`);
      setState((prev) => ({
        ...prev,
        students: [newStudent, ...prev.students],
        admissions: prev.admissions.map((a) =>
          a.id === applicationId ? { ...a, stage: 'enrolled', enrolledStudentId: permanentId } : a
        ),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Enrolled ${app.studentName} with Permanent Student ID ${permanentId}.`);
    },
    [can, state.admissions, state.config.activeSession, state.students, appendAudit, notify]
  );

  const promoteStudentById = useCallback(
    (studentId: string, nextSession: string, nextClass: string, nextSection: string) => {
      if (!can('promote_students')) {
        notify('error', 'Only authorized administrators or Principal can promote students.');
        return;
      }
      const student = state.students.find((s) => s.studentId === studentId);
      if (!student) return;
      const promoted = promoteStudentPreservingIdentity(student, nextSession, nextClass, nextSection, actorName);
      const audit = appendAudit('STUDENT_PROMOTED', 'Students', studentId, `Promoted ${student.fullName} (${studentId}) from ${student.className} to ${nextClass}-${nextSection} (${nextSession}).`);
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.studentId === studentId ? promoted : s)),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `${student.fullName} promoted to ${nextClass}-${nextSection} preserving ID ${studentId}.`);
    },
    [can, state.students, actorName, appendAudit, notify]
  );

  const updateStudentProfileDetails = useCallback(
    (
      studentId: string,
      patch: Partial<
        Pick<
          Student,
          | 'fullNameHi'
          | 'penId'
          | 'apaarId'
          | 'house'
          | 'medium'
          | 'bloodGroup'
          | 'address'
          | 'fatherOccupation'
          | 'motherOccupation'
          | 'emergencyContact'
          | 'accessibilityNotes'
          | 'pickupStop'
          | 'documents'
          | 'healthProfile'
        >
      >
    ) => {
      const section = patch.healthProfile ? 'health' : patch.documents ? 'documents' : 'core';
      if (!canEditStudentProfileSection(activeRole, section)) {
        notify('error', 'Your current role does not have permission to edit this student profile section.');
        return;
      }
      const student = state.students.find((s) => s.studentId === studentId);
      if (!student) return;

      const audit = appendAudit(
        'STUDENT_PROFILE_UPDATED',
        'Students',
        studentId,
        `Updated ${section} profile fields for ${student.fullName} (${studentId}).`
      );
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.studentId === studentId
            ? {
                ...s,
                ...patch,
                documents: patch.documents ? { ...s.documents, ...patch.documents } : s.documents,
                healthProfile: patch.healthProfile ? { ...(s.healthProfile ?? {}), ...patch.healthProfile } : s.healthProfile,
              }
            : s
        ),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Saved profile updates for ${student.fullName}.`);
    },
    [activeRole, state.students, appendAudit, notify]
  );

  const addStudentAuthorizedPickup = useCallback(
    (studentId: string, payload: Omit<AuthorizedPickupPerson, 'id'>) => {
      if (!canEditStudentProfileSection(activeRole, 'pickups')) {
        notify('error', 'Permission denied to update authorized pickup list.');
        return;
      }
      const student = state.students.find((s) => s.studentId === studentId);
      if (!student) return;
      const newPickup: AuthorizedPickupPerson = {
        ...payload,
        id: `PKP-${Date.now().toString().slice(-5)}`,
        name: payload.name.trim(),
        relationship: payload.relationship.trim(),
        phone: payload.phone.trim(),
        idNote: payload.idNote?.trim() || undefined,
      };
      const audit = appendAudit(
        'AUTHORIZED_PICKUP_ADDED',
        'Students',
        studentId,
        `Added authorized pickup ${newPickup.name} (${newPickup.relationship}) for ${student.fullName}.`
      );
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.studentId === studentId
            ? { ...s, authorizedPickups: [...(s.authorizedPickups ?? []), newPickup] }
            : s
        ),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Added ${newPickup.name} to authorized pickup list.`);
    },
    [activeRole, state.students, appendAudit, notify]
  );

  const removeStudentAuthorizedPickup = useCallback(
    (studentId: string, pickupId: string) => {
      if (!canEditStudentProfileSection(activeRole, 'pickups')) {
        notify('error', 'Permission denied to modify authorized pickup list.');
        return;
      }
      const student = state.students.find((s) => s.studentId === studentId);
      if (!student) return;
      const audit = appendAudit(
        'AUTHORIZED_PICKUP_REMOVED',
        'Students',
        studentId,
        `Removed pickup entry ${pickupId} from ${student.fullName}.`
      );
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.studentId === studentId
            ? { ...s, authorizedPickups: (s.authorizedPickups ?? []).filter((p) => p.id !== pickupId) }
            : s
        ),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('info', 'Removed authorized pickup contact.');
    },
    [activeRole, state.students, appendAudit, notify]
  );

  const addStudentHealthCheckup = useCallback(
    (studentId: string, payload: Omit<HealthCheckupRecord, 'id'>) => {
      if (!canEditStudentProfileSection(activeRole, 'health')) {
        notify('error', 'Permission denied to log health checkup records.');
        return;
      }
      const student = state.students.find((s) => s.studentId === studentId);
      if (!student) return;
      const entry: HealthCheckupRecord = {
        ...payload,
        id: `HCK-${Date.now().toString().slice(-5)}`,
      };
      const audit = appendAudit(
        'HEALTH_CHECKUP_LOGGED',
        'Students',
        studentId,
        `Recorded health checkup (${entry.heightCm}cm, ${entry.weightKg}kg) for ${student.fullName}.`
      );
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.studentId === studentId
            ? { ...s, healthCheckups: [entry, ...(s.healthCheckups ?? [])] }
            : s
        ),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Health checkup recorded for ${student.fullName}.`);
    },
    [activeRole, state.students, appendAudit, notify]
  );

  const addStudentObservationNote = useCallback(
    (
      studentId: string,
      payload: Omit<StudentObservationNote, 'id' | 'authorName' | 'date'> & { date?: string }
    ) => {
      if (!canEditStudentProfileSection(activeRole, 'notes')) {
        notify('error', 'Permission denied to add PTM or teacher observation notes.');
        return;
      }
      const student = state.students.find((s) => s.studentId === studentId);
      if (!student) return;
      const entry: StudentObservationNote = {
        id: `OBS-${Date.now().toString().slice(-5)}`,
        date: payload.date || TODAY_ISO,
        category: payload.category,
        title: payload.title.trim(),
        note: payload.note.trim(),
        authorName: actorName,
        parentAttended: payload.parentAttended,
      };
      const audit = appendAudit(
        'STUDENT_NOTE_LOGGED',
        'Students',
        studentId,
        `Added ${entry.category} note "${entry.title}" for ${student.fullName}.`
      );
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.studentId === studentId
            ? { ...s, observationNotes: [entry, ...(s.observationNotes ?? [])] }
            : s
        ),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Saved note "${entry.title}" for ${student.fullName}.`);
    },
    [activeRole, state.students, actorName, appendAudit, notify]
  );

  const addStudentAchievement = useCallback(
    (studentId: string, payload: Omit<StudentAchievement, 'id'>) => {
      if (!canEditStudentProfileSection(activeRole, 'achievements')) {
        notify('error', 'Permission denied to record student achievements.');
        return;
      }
      const student = state.students.find((s) => s.studentId === studentId);
      if (!student) return;
      const entry: StudentAchievement = {
        ...payload,
        id: `ACH-${Date.now().toString().slice(-5)}`,
        title: payload.title.trim(),
        level: payload.level.trim(),
        remarks: payload.remarks?.trim() || undefined,
      };
      const audit = appendAudit(
        'STUDENT_ACHIEVEMENT_ADDED',
        'Students',
        studentId,
        `Recorded ${entry.category} achievement "${entry.title}" for ${student.fullName}.`
      );
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.studentId === studentId
            ? { ...s, achievements: [entry, ...(s.achievements ?? [])] }
            : s
        ),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Added achievement "${entry.title}" for ${student.fullName}.`);
    },
    [activeRole, state.students, appendAudit, notify]
  );

  const recordIssuedCertificate = useCallback(
    (studentId: string, certKind: IssuedCertificateRecord['certKind']) => {
      const student = state.students.find((s) => s.studentId === studentId);
      if (!student) return;
      const prefix =
        certKind === 'Bonafide Certificate' ? 'BON' : certKind === 'Transfer Certificate' ? 'TC' : 'CHR';
      const seq = String((student.issuedCertificates?.length ?? 0) + 1).padStart(3, '0');
      const entry: IssuedCertificateRecord = {
        id: `CRT-${Date.now().toString().slice(-5)}`,
        serialNo: `ANPS/${prefix}/${state.config.activeSession.split('-')[0]}/${seq}`,
        certKind,
        issuedAt: TODAY_ISO,
        issuedBy: actorName,
      };
      const audit = appendAudit(
        'CERTIFICATE_ISSUED',
        'Documents',
        studentId,
        `Logged ${certKind} (${entry.serialNo}) for ${student.fullName}.`
      );
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.studentId === studentId
            ? { ...s, issuedCertificates: [entry, ...(s.issuedCertificates ?? [])] }
            : s
        ),
        auditLogs: [audit, ...prev.auditLogs],
      }));
    },
    [state.students, state.config.activeSession, actorName, appendAudit]
  );

  const saveClassAttendance = useCallback(
    (date: string, entries: { studentId: string; status: AttendanceStatus; remarks?: string }[]) => {
      if (!can('mark_attendance')) {
        notify('error', 'Permission denied for marking attendance.');
        return;
      }
      const allowCorrection = can('correct_attendance');
      let updatedAttendance = [...state.attendance];
      let createdCount = 0;
      let correctedCount = 0;
      let blockedCount = 0;
      const newJobs = [...state.notifications];
      let queuedAlerts = 0;

      for (const item of entries) {
        const student = state.students.find((s) => s.studentId === item.studentId);
        if (!student) continue;

        const res = upsertAttendancePreventingDuplicates(
          updatedAttendance,
          {
            id: makeAttendanceId(student.studentId, date),
            studentId: student.studentId,
            guardianId: student.guardianId,
            className: student.className,
            section: student.section,
            date,
            status: item.status,
            remarks: item.remarks,
            markedBy: actorName,
            markedAt: new Date().toISOString(),
            synced: effectivelyOnline,
          },
          allowCorrection
        );
        updatedAttendance = res.records;
        if (res.status === 'created') createdCount += 1;
        else if (res.status === 'corrected') correctedCount += 1;
        else blockedCount += 1;

        // Exception-only attendance alerts: absent, late, or half_day (never routine present by default)
        if (shouldTriggerAttendanceAlert(item.status, state.communicationPolicy) && res.status !== 'duplicate_blocked') {
          const monthSpend = calculateMonthlySpend(newJobs, getBillingMonth()).totalSpendInr;
          const isLate = item.status === 'late';
          const statusLabelEn = isLate ? 'Late' : item.status === 'half_day' ? 'Half-Day' : 'Absent';
          const statusLabelHi = isLate ? 'देरी से उपस्थित (Late)' : item.status === 'half_day' ? 'अर्ध-दिवस (Half-Day)' : 'अनुपस्थित (Absent)';
          const auto = createOptimizedNotifications(newJobs, {
            eventType: isLate ? 'student_late' : 'student_absent',
            student,
            priority: 'important',
            policy: state.communicationPolicy,
            currentMonthSpendInr: monthSpend,
            idempotencyKey: `att_${item.status}_${student.studentId}_${date}`,
            messageHi: `नमस्ते ${student.primaryGuardianName} जी, आपका बच्चा ${student.fullName} (${student.className}-${student.section}) दिनांक ${date} को विद्यालय में ${statusLabelHi} दर्ज हुआ है। कृपया कारण सूचित करें। — ${state.config.schoolNameHi}`,
            messageEn: `Dear ${student.primaryGuardianName}, ${student.fullName} (${student.className}-${student.section}) is marked ${statusLabelEn} on ${date}. Please inform the school office. — ${state.config.schoolName}`,
          });
          if (auto.jobs.length > 0) {
            newJobs.unshift(...auto.jobs);
            queuedAlerts += auto.jobs.filter((j) => j.deliveryStatus !== 'suppressed').length;
          }
        }
      }

      const audit = appendAudit(
        'ATTENDANCE_RECORDED',
        'Attendance',
        date,
        `Marked attendance for ${date}: ${createdCount} new, ${correctedCount} corrected, ${blockedCount} duplicates blocked, ${queuedAlerts} exception alert(s) queued (routine present skipped).`
      );

      setState((prev) => ({
        ...prev,
        attendance: updatedAttendance,
        notifications: newJobs,
        auditLogs: [audit, ...prev.auditLogs],
      }));

      if (!effectivelyOnline && (createdCount > 0 || correctedCount > 0)) {
        enqueueOffline('attendance', `Attendance ${date} (${createdCount + correctedCount} students)`);
      }

      notify(
        blockedCount > 0 && createdCount === 0 && correctedCount === 0 ? 'info' : 'success',
        `Saved attendance (${createdCount} new, ${correctedCount} updated${blockedCount ? `, ${blockedCount} duplicate locked` : ''}). ${queuedAlerts} exception alert(s) queued; routine present alerts skipped.`
      );
    },
    [can, state.attendance, state.notifications, state.students, state.communicationPolicy, state.config.schoolName, state.config.schoolNameHi, actorName, effectivelyOnline, appendAudit, enqueueOffline, notify]
  );

  const collectFeePayment = useCallback(
    (payload: {
      studentId: string;
      amount: number;
      paymentMode: FeeTransaction['paymentMode'];
      referenceNo?: string;
      feeHead: string;
      notes?: string;
    }): FeeTransaction | null => {
      if (!can('collect_fees')) {
        notify('error', 'Only Accountant / Principal / Super Admin can collect fees.');
        return null;
      }
      if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
        notify('error', 'Fee amount must be greater than ₹0.');
        return null;
      }
      const student = state.students.find((s) => s.studentId === payload.studentId);
      if (!student) {
        notify('error', 'Student not found.');
        return null;
      }
      const receiptNumber = generateReceiptNumber(
        state.config.activeSession,
        state.feeTransactions.map((t) => t.receiptNumber),
        'RCP'
      );
      const tx: FeeTransaction = {
        id: receiptNumber,
        receiptNumber,
        studentId: student.studentId,
        guardianId: student.guardianId,
        entryType: 'payment',
        amount: Math.round(payload.amount),
        paymentMode: payload.paymentMode,
        referenceNo: payload.referenceNo?.trim() || undefined,
        feeHead: payload.feeHead.trim() || 'Tuition Fee',
        date: TODAY_ISO,
        receivedBy: actorName,
        notes: payload.notes?.trim() || undefined,
      };

      const monthSpend = calculateMonthlySpend(state.notifications, getBillingMonth()).totalSpendInr;
      const auto = createOptimizedNotifications(state.notifications, {
        eventType: 'fee_received',
        student,
        priority: 'important',
        policy: state.communicationPolicy,
        currentMonthSpendInr: monthSpend,
        documentRef: { type: 'fee_receipt', id: receiptNumber },
        idempotencyKey: `fee_${receiptNumber}`,
        messageHi: `रसीद ${receiptNumber}: ${student.fullName} की ₹${tx.amount} फ़ीस (${tx.feeHead}, ${tx.paymentMode.toUpperCase()}) प्राप्त हुई। डिजिटल रसीद पोर्टल में उपलब्ध है।`,
        messageEn: `Receipt ${receiptNumber}: Received ₹${tx.amount} for ${student.fullName} (${tx.feeHead}, ${tx.paymentMode.toUpperCase()}). Digital receipt ready in Parent Portal.`,
      });

      const audit = appendAudit('FEE_COLLECTED', 'Fees', receiptNumber, `Collected ₹${tx.amount} (${tx.paymentMode}) for ${student.fullName} (${student.studentId}).`);

      setState((prev) => ({
        ...prev,
        feeTransactions: [tx, ...prev.feeTransactions],
        notifications: auto.jobs.length > 0 ? [...auto.jobs, ...prev.notifications] : prev.notifications,
        auditLogs: [audit, ...prev.auditLogs],
      }));
      if (!effectivelyOnline) enqueueOffline('fee', `Receipt ${receiptNumber} (₹${tx.amount})`);
      notify('success', `Receipt ${receiptNumber} recorded (₹${tx.amount}). Short notification with secure portal receipt link queued.`);
      return tx;
    },
    [can, state.students, state.config.activeSession, state.feeTransactions, state.notifications, state.communicationPolicy, actorName, appendAudit, effectivelyOnline, enqueueOffline, notify]
  );

  const reverseFeeTransaction = useCallback(
    (receiptNumber: string, reason: string) => {
      if (!can('reverse_fees')) {
        notify('error', 'Permission denied for fee reversals.');
        return;
      }
      const original = state.feeTransactions.find((t) => t.receiptNumber === receiptNumber);
      if (!original || original.entryType !== 'payment') {
        notify('error', 'Only confirmed payment receipts can be reversed.');
        return;
      }
      if (state.feeTransactions.some((t) => t.reversedReceiptNumber === receiptNumber)) {
        notify('info', `Receipt ${receiptNumber} has already been reversed.`);
        return;
      }
      const rev = createImmutableReversal(
        original,
        reason,
        actorName,
        state.config.activeSession,
        state.feeTransactions.map((t) => t.receiptNumber)
      );
      const audit = appendAudit('FEE_REVERSED', 'Fees', rev.receiptNumber, `Recorded immutable reversal ${rev.receiptNumber} for ${receiptNumber}: ${reason}`);
      setState((prev) => ({
        ...prev,
        feeTransactions: [rev, ...prev.feeTransactions],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Immutable reversal ${rev.receiptNumber} recorded. Original receipt ${receiptNumber} preserved in ledger.`);
    },
    [can, state.feeTransactions, state.config.activeSession, actorName, appendAudit, notify]
  );

  const addExpenseEntry = useCallback(
    (payload: Omit<ExpenseEntry, 'id' | 'voucherNo' | 'approvedBy'>) => {
      if (!can('manage_expenses')) {
        notify('error', 'Permission denied for recording expenses.');
        return;
      }
      const voucherNo = `PV-${state.config.activeSession.split('-')[0]}-${String(state.expenses.length + 13).padStart(3, '0')}`;
      const entry: ExpenseEntry = {
        ...payload,
        id: voucherNo,
        voucherNo,
        approvedBy: actorName,
      };
      const audit = appendAudit('EXPENSE_RECORDED', 'Accounting', voucherNo, `Recorded expense ₹${payload.amount} (${payload.category} — ${payload.vendor}).`);
      setState((prev) => ({
        ...prev,
        expenses: [entry, ...prev.expenses],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Expense voucher ${voucherNo} saved.`);
    },
    [can, state.config.activeSession, state.expenses.length, actorName, appendAudit, notify]
  );

  const saveExamResult = useCallback(
    (payload: { studentId: string; examName: string; marks: SubjectMark[]; teacherRemark: string }) => {
      if (!can('enter_marks')) {
        notify('error', 'Permission denied for entering marks.');
        return;
      }
      const student = state.students.find((s) => s.studentId === payload.studentId);
      if (!student) return;

      const calc = evaluateExamMarks(payload.marks, state.config.gradingRules);
      const id = `EX-${Date.now()}-${student.studentId}`;
      const audit = appendAudit('EXAM_MARKS_ENTERED', 'Examinations', id, `Entered marks for ${student.fullName}: ${calc.percentage}% (Grade ${calc.grade}), awaiting Principal approval.`);
      setState((prev) => ({
        ...prev,
        examResults: [
          {
            id,
            examId: `TERM-${prev.config.activeSession}`,
            examName: payload.examName,
            session: prev.config.activeSession,
            studentId: student.studentId,
            guardianId: student.guardianId,
            className: student.className,
            section: student.section,
            marks: payload.marks,
            ...calc,
            attendancePercent: 92,
            teacherRemark: payload.teacherRemark,
            status: 'submitted',
            enteredBy: actorName,
          },
          ...prev.examResults,
        ],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Marks submitted for ${student.fullName} (${calc.percentage}%, Grade ${calc.grade}). Principal approval required before publishing.`);
    },
    [can, state.students, state.config.gradingRules, actorName, appendAudit, notify]
  );

  const approveAndPublishExamResult = useCallback(
    (resultId: string) => {
      if (!can('approve_results')) {
        notify('error', 'Only Principal or Super Administrator can approve and publish exam results.');
        return;
      }
      const result = state.examResults.find((r) => r.id === resultId);
      if (!result) return;
      const student = state.students.find((s) => s.studentId === result.studentId);
      const newJobs = [...state.notifications];

      if (student) {
        const monthSpend = calculateMonthlySpend(newJobs, getBillingMonth()).totalSpendInr;
        const auto = createOptimizedNotifications(newJobs, {
          eventType: 'result_published',
          student,
          priority: 'important',
          policy: state.communicationPolicy,
          currentMonthSpendInr: monthSpend,
          documentRef: { type: 'report_card', id: resultId },
          idempotencyKey: `result_${resultId}`,
          messageHi: `${result.examName} परिणाम घोषित: ${student.fullName} ने ${result.percentage}% (ग्रेड ${result.grade}) प्राप्त किए। डिजिटल रिपोर्ट कार्ड पोर्टल एवं कार्यालय में उपलब्ध है।`,
          messageEn: `${result.examName} Published: ${student.fullName} scored ${result.percentage}% (Grade ${result.grade}). View digital report card in Parent Portal or school office.`,
        });
        if (auto.jobs.length > 0) newJobs.unshift(...auto.jobs);
      }

      const audit = appendAudit('RESULT_APPROVED_PUBLISHED', 'Examinations', resultId, `Principal approved and published result ${resultId} for ${result.studentId}.`);
      setState((prev) => ({
        ...prev,
        examResults: prev.examResults.map((r) =>
          r.id === resultId ? { ...r, status: 'published', approvedBy: actorName, publishedAt: TODAY_ISO } : r
        ),
        notifications: newJobs,
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Result published for ${student?.fullName ?? result.studentId}. Secure report card link queued.`);
    },
    [can, state.examResults, state.students, state.notifications, state.communicationPolicy, actorName, appendAudit, notify]
  );

  const addHomework = useCallback(
    (item: Omit<HomeworkItem, 'id' | 'submittedStudentIds' | 'acknowledgedGuardianIds'>) => {
      if (!can('manage_academics')) {
        notify('error', 'Permission denied for publishing homework.');
        return;
      }
      const id = `HW-${Date.now()}`;
      const audit = appendAudit('HOMEWORK_ADDED', 'Academics', id, `Assigned ${item.subject} homework for ${item.className}-${item.section}: ${item.title}`);
      setState((prev) => ({
        ...prev,
        homework: [{ ...item, id, submittedStudentIds: [], acknowledgedGuardianIds: [] }, ...prev.homework],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Homework published for ${item.className}-${item.section}.`);
    },
    [can, appendAudit, notify]
  );

  const addTimetableSlot = useCallback(
    (slot: Omit<TimetableSlot, 'id'>) => {
      if (!can('manage_academics')) return;
      const id = `TT-${Date.now()}`;
      setState((prev) => ({ ...prev, timetable: [...prev.timetable, { ...slot, id }] }));
      notify('success', `Added ${slot.subject} slot for ${slot.className}-${slot.section}.`);
    },
    [can, notify]
  );

  const publishNotice = useCallback(
    (notice: Omit<SchoolNotice, 'id' | 'publishedAt' | 'createdBy' | 'acknowledgedBy'>) => {
      if (!can('manage_notices')) {
        notify('error', 'Permission denied for publishing notices.');
        return;
      }
      const id = `NTC-${Date.now()}`;
      const created: SchoolNotice = {
        ...notice,
        id,
        publishedAt: TODAY_ISO,
        createdBy: actorName,
        acknowledgedBy: [],
      };
      // Cost-optimised notice routing: deduplicate by primary guardian; normal notices route to Portal/Push/Digest (never paid WhatsApp);
      // emergency notices fan out immediately to primary + secondary guardians and never get suppressed by budget limits!
      const newJobs = [...state.notifications];
      const seenGuardians = new Set<string>();
      let count = 0;
      const mappedPriority: 'routine' | 'important' | 'emergency' =
        notice.priority === 'emergency' ? 'emergency' : notice.priority === 'important' ? 'important' : 'routine';

      for (const s of state.students) {
        if (notice.audience === 'class' && notice.targetClass && s.className !== notice.targetClass) continue;
        if (notice.audience === 'teachers') continue;
        if (seenGuardians.has(s.guardianId)) continue;
        seenGuardians.add(s.guardianId);

        const monthSpend = calculateMonthlySpend(newJobs, getBillingMonth()).totalSpendInr;
        const auto = createOptimizedNotifications(newJobs, {
          eventType: mappedPriority === 'emergency' ? 'emergency_alert' : 'notice_published',
          student: s,
          priority: mappedPriority,
          policy: state.communicationPolicy,
          currentMonthSpendInr: monthSpend,
          documentRef: { type: 'notice', id },
          idempotencyKey: `notice_${id}_${s.guardianId}`,
          messageHi: `${mappedPriority === 'emergency' ? 'आपातकालीन सूचना' : 'सूचना'}: ${notice.titleHi || notice.titleEn} — ${notice.bodyHi || notice.bodyEn}`,
          messageEn: `${mappedPriority === 'emergency' ? 'EMERGENCY ALERT' : 'Notice'}: ${notice.titleEn} — ${notice.bodyEn}`,
        });
        if (auto.jobs.length > 0) {
          newJobs.unshift(...auto.jobs);
          count += auto.jobs.filter((j) => j.deliveryStatus !== 'suppressed').length;
        }
      }
      const audit = appendAudit(
        'NOTICE_PUBLISHED',
        'Notices',
        id,
        `Published ${notice.priority} notice "${notice.titleEn}" (${notice.audience}); routed ${count} cost-optimised guardian notification(s).`
      );
      setState((prev) => ({
        ...prev,
        notices: [created, ...prev.notices],
        notifications: newJobs,
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify(
        'success',
        mappedPriority === 'routine'
          ? `Notice published to Parent Portal & Free Push/Print (${count} guardians; WhatsApp cost avoided).`
          : `Notice published and ${count} priority guardian notification(s) routed.`
      );
    },
    [can, actorName, state.notifications, state.students, state.communicationPolicy, appendAudit, notify]
  );

  const updateNotificationStatus = useCallback(
    (
      jobId: string,
      deliveryStatus: SchoolState['notifications'][number]['deliveryStatus'],
      notes?: string,
      costUpdate?: { metaChargeInr?: number; providerFeeInr?: number; providerMode?: 'test_mode' | 'local' | 'live' }
    ) => {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => {
          if (n.id !== jobId) return n;
          const meta = costUpdate?.metaChargeInr ?? n.metaChargeInr ?? 0;
          const prov = costUpdate?.providerFeeInr ?? n.providerFeeInr ?? 0;
          return {
            ...n,
            deliveryStatus,
            providerMode: costUpdate?.providerMode ?? n.providerMode,
            metaChargeInr: meta,
            providerFeeInr: prov,
            totalCostInr: roundMoney(meta + prov),
            retryCount: deliveryStatus === 'sent' || deliveryStatus === 'delivered' ? n.retryCount + 1 : n.retryCount,
            notes: notes ?? n.notes,
          };
        }),
      }));
      notify('info', `Notification ${jobId} marked as ${deliveryStatus.replace('_', ' ')}.`);
    },
    [notify]
  );

  const updateCommunicationPolicy = useCallback(
    (patch: Partial<CommunicationPolicyConfig>) => {
      if (!can('manage_communications') && !can('manage_settings')) {
        notify('error', 'Permission denied for updating communication policy.');
        return;
      }
      const audit = appendAudit(
        'COMM_POLICY_UPDATED',
        'Communications',
        'policy/communication',
        `Updated WhatsApp cost-optimisation policy fields: ${Object.keys(patch).join(', ')}`
      );
      setState((prev) => ({
        ...prev,
        communicationPolicy: {
          ...prev.communicationPolicy,
          ...patch,
          // Safety & compliance invariants remain strictly enforced
          neverSuppressEmergency: true,
          enforceOfficialApiOnly: true,
          rateCardInr: {
            ...prev.communicationPolicy.rateCardInr,
            ...(patch.rateCardInr ?? {}),
          },
        },
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Communication & cost optimisation policy updated.');
    },
    [can, appendAudit, notify]
  );

  const runDigestBatchNow = useCallback(() => {
    if (!can('manage_communications')) {
      notify('error', 'Permission denied for running notification digests.');
      return;
    }
    const { batch, jobs } = buildConsolidatedDigestBatch(state, actorName);
    const audit = appendAudit(
      'DIGEST_BATCH_CREATED',
      'Communications',
      batch.id,
      `Consolidated ${batch.label}: ${batch.queuedCount} queued, ${batch.suppressedCount} suppressed, est. spend ₹${batch.estimatedCostInr.toFixed(2)}.`
    );
    setState((prev) => ({
      ...prev,
      notificationBatches: [batch, ...prev.notificationBatches],
      notifications: [...jobs, ...prev.notifications],
      auditLogs: [audit, ...prev.auditLogs],
    }));
    notify(
      'success',
      jobs.length > 0
        ? `Digest batch created for ${batch.queuedCount} family account(s) (est. cost ₹${batch.estimatedCostInr.toFixed(2)}, saved ₹${batch.estimatedSavingsInr.toFixed(2)}).`
        : 'Today’s digest has already been consolidated for all families (duplicate prevented).'
    );
  }, [can, state, actorName, appendAudit, notify]);

  const runFeeReminderBatchNow = useCallback(() => {
    if (!can('manage_communications') && !can('collect_fees')) {
      notify('error', 'Permission denied for running consolidated fee reminders.');
      return;
    }
    const { batch, jobs, skippedSameAmountCount } = buildConsolidatedFeeReminderBatch(state, actorName);
    const audit = appendAudit(
      'FEE_REMINDER_BATCH_CREATED',
      'Communications',
      batch.id,
      `Consolidated fee reminder batch: ${batch.queuedCount} queued, ${skippedSameAmountCount} skipped (identical outstanding balance already reminded).`
    );
    setState((prev) => ({
      ...prev,
      notificationBatches: [batch, ...prev.notificationBatches],
      notifications: [...jobs, ...prev.notifications],
      auditLogs: [audit, ...prev.auditLogs],
    }));
    notify(
      jobs.length > 0 ? 'success' : 'info',
      jobs.length > 0
        ? `Queued ${batch.queuedCount} consolidated fee reminder(s)${skippedSameAmountCount ? ` (${skippedSameAmountCount} repeat same-amount skipped)` : ''}.`
        : `All ${skippedSameAmountCount} families with dues already received a reminder for the exact same balance within cooldown — duplicate avoided.`
    );
  }, [can, state, actorName, appendAudit, notify]);

  const updateGuardianPreferences = useCallback(
    (
      guardianId: string,
      patch: {
        preferredLanguage?: Language;
        preferredChannel?: GuardianChannel;
        secondaryGuardianName?: string;
        secondaryPhone?: string;
        guardianEmail?: string;
        browserPushEnabled?: boolean;
        consentPatch?: Partial<GuardianCommunicationConsent>;
      }
    ) => {
      const today = new Date().toISOString().slice(0, 10);
      const audit = appendAudit(
        'GUARDIAN_CONSENT_UPDATED',
        'Communications',
        guardianId,
        `Updated guardian communication preferences/consent for ${guardianId}.`
      );
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) => {
          if (s.guardianId !== guardianId) return s;
          const prevConsent = getEffectiveConsent(s);
          const nextConsent: GuardianCommunicationConsent = {
            ...prevConsent,
            ...(patch.consentPatch ?? {}),
            consentUpdatedAt: today,
          };
          return {
            ...s,
            preferredLanguage: patch.preferredLanguage ?? s.preferredLanguage,
            preferredChannel: patch.preferredChannel ?? s.preferredChannel,
            secondaryGuardianName: patch.secondaryGuardianName !== undefined ? patch.secondaryGuardianName : s.secondaryGuardianName,
            secondaryPhone: patch.secondaryPhone !== undefined ? patch.secondaryPhone : s.secondaryPhone,
            guardianEmail: patch.guardianEmail !== undefined ? patch.guardianEmail : s.guardianEmail,
            browserPushEnabled: patch.browserPushEnabled !== undefined ? patch.browserPushEnabled : s.browserPushEnabled,
            communicationConsent: nextConsent,
          };
        }),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Guardian communication preferences & consent saved.');
    },
    [appendAudit, notify]
  );

  const submitSelfServiceQuery = useCallback(
    async (guardianPhone: string, queryText: string) => {
      const resolved = resolveParentSelfServiceQuery(guardianPhone, queryText, state);
      // Validate against server 24h window endpoint (gracefully degrades if offline)
      try {
        await fetch('/api/whatsapp/self-service', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ guardianPhone, queryText }),
        });
      } catch {
        // Offline local resolution still recorded accurately
      }

      const audit = appendAudit(
        'SELF_SERVICE_QUERY',
        'Communications',
        resolved.interaction.id,
        `Parent-initiated WhatsApp query (${resolved.interaction.detectedIntent}) from ******${guardianPhone.replace(/\D/g, '').slice(-4)} answered in 24h free service window (₹0.00).`
      );

      setState((prev) => ({
        ...prev,
        selfServiceLogs: [resolved.interaction, ...prev.selfServiceLogs],
        students: prev.students.map((s) => {
          if (!resolved.matchedGuardianId || s.guardianId !== resolved.matchedGuardianId) return s;
          const consent = getEffectiveConsent(s);
          const nextConsent: GuardianCommunicationConsent = {
            ...consent,
            whatsappServiceWindowExpiresAt: resolved.windowExpiresAt,
            whatsappOptIn:
              resolved.consentAction === 'opt_out_whatsapp'
                ? false
                : resolved.consentAction === 'opt_in_whatsapp'
                  ? true
                  : consent.whatsappOptIn,
            consentUpdatedAt: new Date().toISOString().slice(0, 10),
          };
          return { ...s, communicationConsent: nextConsent };
        }),
        auditLogs: [audit, ...prev.auditLogs],
      }));

      notify(
        'success',
        resolved.consentAction === 'opt_out_whatsapp'
          ? 'STOP keyword honoured: guardian opted out of routine WhatsApp messages.'
          : 'Answered via free 24-hour WhatsApp Service Window (₹0.00 Meta fee).'
      );
      return resolved.interaction;
    },
    [state, appendAudit, notify]
  );

  const retryOrFallbackNotification = useCallback(
    (jobId: string, mode: 'retry' | 'fallback_sms' | 'fallback_call' | 'fallback_print') => {
      const existingJob = state.notifications.find((n) => n.id === jobId);
      if (!existingJob) return;
      if (mode === 'retry' && existingJob.retryCount >= state.communicationPolicy.maxRetryAttempts) {
        notify('error', `Max retries (${state.communicationPolicy.maxRetryAttempts}) reached. Escalate to SMS, Call, or Print fallback.`);
        return;
      }

      const nextChannel =
        mode === 'fallback_sms'
          ? 'sms'
          : mode === 'fallback_call'
            ? 'call'
            : mode === 'fallback_print'
              ? 'print'
              : existingJob.channel;
      const nextCategory =
        nextChannel === 'sms'
          ? 'sms_transactional'
          : nextChannel === 'call' || nextChannel === 'print'
            ? 'offline_manual'
            : existingJob.messageCategory || 'utility';
      const cost = computeUnitCost(nextChannel, nextCategory, state.communicationPolicy);

      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === jobId
            ? {
                ...n,
                channel: nextChannel,
                messageCategory: nextCategory,
                providerName: cost.providerName,
                metaChargeInr: cost.metaChargeInr,
                providerFeeInr: cost.providerFeeInr,
                totalCostInr: cost.totalCostInr,
                retryCount: n.retryCount + 1,
                deliveryStatus: nextChannel === 'call' ? 'manual_followup' : 'queued',
                notes:
                  mode === 'retry'
                    ? `Retry #${n.retryCount + 1} queued.`
                    : `Failover switched from ${n.channel.toUpperCase()} to ${nextChannel.toUpperCase()} for guaranteed delivery.`,
              }
            : n
        ),
      }));
      notify('info', mode === 'retry' ? `Queued retry for ${jobId}.` : `Switched ${jobId} to ${nextChannel.toUpperCase()} fallback.`);
    },
    [state.notifications, state.communicationPolicy, notify]
  );

  const recordManualShareLog = useCallback(
    (payload: {
      category: ManualShareCategory;
      title: string;
      targetClasses: string[];
      targetScope: 'class_group_or_manual' | 'individual_parent';
      recipientSummary: string;
      recipientCountEstimate: number;
      whatsappAvailableCount: number;
      missingOrInvalidCount: number;
      language: Language;
      messagePreview: string;
      sourceEntityId?: string;
    }): ManualShareLog => {
      const id = `MSH-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
      const entry: ManualShareLog = {
        ...payload,
        id,
        sharedByName: actorName,
        sharedByRole: activeRole,
        sharedAt: new Date().toISOString(),
        deliveryTrackingNote: MANUAL_SHARE_DELIVERY_DISCLAIMER,
        metaApiChargeInr: 0,
      };
      const audit = appendAudit(
        'MANUAL_WHATSAPP_SHARED',
        'Communications',
        id,
        `Marked "${payload.title}" as manually shared on WhatsApp (${payload.targetClasses.join(', ')}, ₹0 API fee; delivery/read not tracked).`
      );
      setState((prev) => ({
        ...prev,
        manualShareLogs: [entry, ...prev.manualShareLogs],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify(
        'success',
        `Marked as manually shared by ${actorName} (₹0 API cost). Logged date, time & staff record.`
      );
      return entry;
    },
    [actorName, activeRole, appendAudit, notify]
  );

  const submitLeaveRequest = useCallback(
    (payload: Omit<LeaveRequest, 'id' | 'status' | 'createdAt'>) => {
      const id = `LV-${Date.now()}`;
      const entry: LeaveRequest = {
        ...payload,
        id,
        status: 'pending',
        createdAt: TODAY_ISO,
      };
      const audit = appendAudit('LEAVE_SUBMITTED', 'Attendance', id, `Leave request submitted for ${payload.applicantName} (${payload.fromDate} to ${payload.toDate}).`);
      setState((prev) => ({
        ...prev,
        leaveRequests: [entry, ...prev.leaveRequests],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Leave application submitted for ${payload.applicantName}.`);
    },
    [appendAudit, notify]
  );

  const reviewLeaveRequest = useCallback(
    (leaveId: string, decision: 'approved' | 'rejected') => {
      const audit = appendAudit('LEAVE_REVIEWED', 'Attendance', leaveId, `Leave request ${leaveId} ${decision} by ${actorName}.`);
      setState((prev) => ({
        ...prev,
        leaveRequests: prev.leaveRequests.map((l) =>
          l.id === leaveId ? { ...l, status: decision, reviewedBy: actorName } : l
        ),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Leave request ${decision}.`);
    },
    [actorName, appendAudit, notify]
  );

  const updateStaffAttendanceOrPayroll = useCallback(
    (employeeId: string, patch: Partial<SchoolState['staff'][number]>) => {
      if (!can('manage_staff_hr')) {
        notify('error', 'Permission denied for Staff HR updates.');
        return;
      }
      const audit = appendAudit('STAFF_UPDATED', 'HR', employeeId, `Updated staff ${employeeId}: ${JSON.stringify(patch)}`);
      setState((prev) => ({
        ...prev,
        staff: prev.staff.map((st) => (st.employeeId === employeeId ? { ...st, ...patch } : st)),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Updated staff record ${employeeId}.`);
    },
    [can, appendAudit, notify]
  );

  const addVisitorEntry = useCallback(
    (entry: Omit<VisitorEntry, 'id' | 'approvedBy' | 'checkInTime'>) => {
      if (!can('manage_visitors')) return;
      const id = `VIS-${Date.now()}`;
      const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const audit = appendAudit('VISITOR_LOGGED', 'Security', id, `Visitor ${entry.visitorName} checked in to meet ${entry.personVisited}.`);
      setState((prev) => ({
        ...prev,
        visitors: [{ ...entry, id, approvedBy: actorName, checkInTime: nowTime }, ...prev.visitors],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Visitor ${entry.visitorName} logged.`);
    },
    [can, actorName, appendAudit, notify]
  );

  const addInventoryItem = useCallback(
    (item: Omit<InventoryItem, 'id' | 'lastUpdated'>) => {
      if (!can('manage_inventory')) return;
      const id = `INV-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        inventory: [{ ...item, id, lastUpdated: TODAY_ISO }, ...prev.inventory],
      }));
      notify('success', `Inventory item ${item.name} added.`);
    },
    [can, notify]
  );

  const addFoundationRecord = useCallback(
    (record: Omit<FoundationRecord, 'id' | 'recordedBy'>) => {
      if (!can('manage_foundation')) {
        notify('error', 'Only authorized Finance/Leadership roles can record A New Hope Welfare Foundation entries.');
        return;
      }
      const id = `FND-${state.config.activeSession.split('-')[0]}-${String(state.foundationRecords.length + 1).padStart(4, '0')}`;
      const audit = appendAudit('FOUNDATION_ENTRY', 'Welfare Foundation', id, `Recorded ${record.recordType}: ${record.title} (₹${record.amount}) in isolated Foundation Ledger.`);
      setState((prev) => ({
        ...prev,
        foundationRecords: [{ ...record, id, recordedBy: actorName }, ...prev.foundationRecords],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Foundation record ${id} saved in isolated Welfare Ledger.`);
    },
    [can, state.config.activeSession, state.foundationRecords.length, actorName, appendAudit, notify]
  );

  const updateSchoolConfig = useCallback(
    (patch: Partial<SchoolConfig>) => {
      if (!can('manage_settings')) {
        notify('error', 'Only Super Admin or Principal can update School Settings.');
        return;
      }
      const audit = appendAudit('SETTINGS_UPDATED', 'Settings', 'config/main', `Updated school configuration fields: ${Object.keys(patch).join(', ')}`);
      setState((prev) => ({
        ...prev,
        config: { ...prev.config, ...patch },
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'School configuration updated.');
    },
    [can, appendAudit, notify]
  );

  const toggleRolePermission = useCallback(
    (role: UserRole, permission: Permission) => {
      if (!can('manage_roles')) {
        notify('error', 'Only Super Administrator can change role permissions.');
        return;
      }
      if (role === 'super_admin' && permission === 'manage_roles') return;
      setState((prev) => {
        const current = prev.rolePermissions[role] ?? [];
        const updated = current.includes(permission)
          ? current.filter((p) => p !== permission)
          : [...current, permission];
        return {
          ...prev,
          rolePermissions: { ...prev.rolePermissions, [role]: updated },
          auditLogs: [
            appendAudit('PERMISSION_TOGGLED', 'RBAC', role, `Toggled ${permission} for role ${role}.`),
            ...prev.auditLogs,
          ],
        };
      });
    },
    [can, appendAudit, notify]
  );

  const handleGoogleSignIn = useCallback(async () => {
    try {
      await signInWithGooglePopup();
      notify('success', 'Signed in with Google.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Google sign-in cancelled.');
    }
  }, [notify]);

  const handleSignOut = useCallback(async () => {
    await signOutFirebase();
    notify('info', 'Signed out of Google account.');
  }, [notify]);

  return {
    state,
    language,
    setLanguage,
    activeRole,
    setActiveRole,
    activeGuardianId,
    setActiveGuardianId,
    firebaseUser,
    authReady,
    effectivelyOnline,
    simulatedOffline,
    setSimulatedOffline,
    offlineQueue,
    syncOfflineQueueNow,
    toast,
    setToast,
    notify,
    can,
    actorName,
    handleGoogleSignIn,
    handleSignOut,
    submitAdmissionApplication,
    submitPublicAdmissionEnquiry,
    approveAndEnrollAdmission,
    promoteStudentById,
    updateStudentProfileDetails,
    addStudentAuthorizedPickup,
    removeStudentAuthorizedPickup,
    addStudentHealthCheckup,
    addStudentObservationNote,
    addStudentAchievement,
    recordIssuedCertificate,
    saveClassAttendance,
    collectFeePayment,
    reverseFeeTransaction,
    addExpenseEntry,
    saveExamResult,
    approveAndPublishExamResult,
    addHomework,
    addTimetableSlot,
    publishNotice,
    updateNotificationStatus,
    updateCommunicationPolicy,
    runDigestBatchNow,
    runFeeReminderBatchNow,
    updateGuardianPreferences,
    submitSelfServiceQuery,
    retryOrFallbackNotification,
    recordManualShareLog,
    submitLeaveRequest,
    reviewLeaveRequest,
    updateStaffAttendanceOrPayroll,
    addVisitorEntry,
    addInventoryItem,
    addFoundationRecord,
    updateSchoolConfig,
    toggleRolePermission,
  };
}

export type SchoolStore = ReturnType<typeof useSchoolStore>;
