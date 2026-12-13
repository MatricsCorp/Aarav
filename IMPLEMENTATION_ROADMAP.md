# Implementation Roadmap — Aarav National Public School OS

## Phase 1: Foundation, Governance & Security (Completed)
- Firebase Firestore + Auth provisioning & hardened Eight-Pillar `firestore.rules`
- 11-role RBAC permission matrix & append-only Audit Log
- Bilingual English/Hindi (`en`/`hi`) localization framework
- Configurable School Settings with explicit "Unverified — Confirm" governance markers

## Phase 2: Core Student & Academic Lifecycle (Completed)
- Student Information System (permanent Student ID, promotion history, guardian communication profile)
- Assisted Offline + Online Admission workflow (enquiry -> application -> checklist -> enrollment)
- Academics: Sessions, Classes/Sections, Subjects, Timetable with conflict check, Homework & Physical/Digital Diary
- Offline-resilient Daily Attendance with deterministic duplicate prevention & absent alert queueing

## Phase 3: Financial Integrity, Examinations & Printable Documents (Completed)
- Class Fee Structures, Concessions/Scholarships, Cash/UPI/Bank Collection
- Immutable Receipt Ledger + Audited Reversal/Adjustment entries + Cashbook & Expense Register
- Configurable Examination Grading Rules, Marks Entry, Principal Approval Gate & Bilingual Report Cards
- Standardized Printable Documents (Fee Receipt, Report Card, Student ID Card, Bonafide/Transfer Certificate, Salary Slip)

## Phase 4: Rural Parent Experience, Automation, Welfare & AI (Completed)
- Mobile-first Parent Portal (multi-child switcher, zero-app-install web access, leave applications)
- Provider-independent Parent Communication Queue (WhatsApp, SMS, Call Follow-up, Print fallback + retry states)
- Event-driven Automation Engine with idempotency keys and manual override
- Staff HR & Payroll, Notices, Visitors, Inventory, Toggleable Library & Transport
- Isolated **A New Hope Welfare Foundation** Welfare Ledger
- Bilingual Hindi/English Gemini AI School Assistant (`/api/ai/assistant`, confirmation-gated)

## Phase 5: Live School Rollout & Future Enhancements
1. Confirm school institutional parameters in Settings (classes, fees, grading scale, holidays, signatories).
2. Activate Indian DLT-registered SMS & WhatsApp Business Cloud API credentials in Secrets.
3. Train Class Teachers on 2-minute mobile attendance workflow and Office Staff on assisted admissions/receipts.
4. Enable automated cloud GCS backups and periodic RBAC access reviews.
