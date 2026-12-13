# Security Audit & DPDP Compliance Summary

## Key Safeguards Enforced
1. **Children's Data Protection (India DPDP Act Principles)**:
   - Zero public endpoints expose student names, photographs, phone numbers, attendance, or marks.
   - Sensitive identifiers such as Aadhaar are NOT collected or stored by default.
   - Guardian data access is strictly scoped to linked children (`guardianUid == request.auth.uid`) in both UI queries and backend Firestore Security Rules.
2. **Backend-Enforced RBAC & Identity Integrity**:
   - All Firestore reads/writes verify `request.auth != null && request.auth.token.email_verified == true`.
   - Role elevation by non-admins is blocked at the database rule level; self-created accounts default strictly to `guardian`.
   - ESLint security rule checks (`@firebase/eslint-plugin-security-rules`) and `firestore.rules.test.ts` pass with zero findings.
3. **Financial & Audit Immutability**:
   - `/fee_transactions`, `/foundation_records`, and `/audit_logs` disallow `update` and `delete` for every role.
   - Reversals and adjustments append traceable contra-entries referencing the original receipt number.
4. **Server-Side Secret Isolation**:
   - `GEMINI_API_KEY` and external messaging credentials exist solely in server-side `process.env` and are never shipped to the client bundle.
   - The AI School Assistant validates incoming request payloads, enforces read-only summaries, and cannot mutate marks, attendance, or financial records directly.
5. **Data Retention & Deletion Policy**:
   - Academic and financial ledgers are retained for statutory compliance; student lifecycle uses status transitions (`transferred`, `withdrawn`, `graduated`) rather than destructive deletion so historical transcripts and receipts remain verifiable.
