# Security Specification — Aarav National Public School Operating System

## 1. Core Data Invariants
1. **Default Deny**: Every unmatched Firestore path is denied (`allow read, write: if false;`).
2. **Verified Identity**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **No Self-Privilege Escalation**: Users cannot assign themselves `super_admin`, `principal`, `accountant`, or `teacher` roles in `/users/{userId}`.
4. **Guardian PII Isolation**: Guardians can ONLY read `/students/{studentId}`, `/attendance/{recordId}`, `/fee_transactions/{txId}`, and `/exam_results/{resultId}` where `resource.data.guardianUid == request.auth.uid` (and for exam results, only when `status == 'published'`).
5. **Financial Immutability**: `/fee_transactions/{transactionId}` forbids `update` and `delete` for all roles; corrections must be new `reversal` or `adjustment` documents.
6. **Audit Immutability**: `/audit_logs/{logId}` is append-only (`update` and `delete` strictly denied for all users including Super Admin).
7. **Foundation Isolation**: `/foundation_records/{recordId}` is strictly isolated from regular school staff/teachers/guardians and accessible only to authorized administrators/accountants.
8. **Terminal State Locking**: Published `/exam_results/{resultId}` cannot be altered by teachers; only Super Admin or Principal can amend.
9. **Path & Size Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (max 128 chars) and every string/array field enforces strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Student Scrape**: `GET /students/ANPS-2026-0001` with `auth: null`.
2. **Email Spoof Attack**: `WRITE /config/main` with `email: "upendra.matrix@gmail.com"` and `email_verified: false`.
3. **Self-Role Escalation**: Non-admin `CREATE /users/{uid}` with `role: "super_admin"`.
4. **Cross-Guardian PII Read**: Guardian A reading Guardian B's child in `/students/ANPS-2026-0002` (`guardianUid != auth.uid`).
5. **Blanket Student List Scrape**: Guardian running unbounded `LIST /students` without `where('guardianUid', '==', uid)`.
6. **Shadow Field Injection**: Admin creating `/students/ANPS-2026-0099` with an extra undeclared ghost key `isSuperAdmin: true`.
7. **Financial Receipt Tampering**: Accountant attempting `UPDATE /fee_transactions/RCP-2026-0001` to reduce `amount`.
8. **Financial Receipt Deletion**: Super Admin attempting `DELETE /fee_transactions/RCP-2026-0001`.
9. **Audit Log Erasure**: Super Admin attempting `DELETE /audit_logs/LOG-001`.
10. **Unpublished Marks Leak**: Guardian reading `/exam_results/EX-001` while `status == "draft"`.
11. **Terminal Exam Tampering**: Teacher attempting `UPDATE /exam_results/EX-001` after `status == "published"`.
12. **Resource Poisoning / ID Injection**: Staff creating `/notices/invalid$$id!!` or injecting a 50KB `titleEn` string.
