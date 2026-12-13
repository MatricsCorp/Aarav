# Database Audit & Schema Documentation

## Authoritative Data Store
- **Engine**: Firebase Firestore Enterprise Edition (`firebase-blueprint.json` + hardened `firestore.rules`).
- **Offline Continuity**: Client-side structured offline draft queue (`localStorage` synced with deterministic document keys when online).

## Core Collections & Relational Integrity
| Collection | Document Key Strategy | Key Relationships | Mutability Policy |
| :--- | :--- | :--- | :--- |
| `/config/{configId}` | `main` | Institutional settings & unverified flags | Leadership update only; no delete |
| `/users/{userId}` | Firebase Auth `uid` | `role`, `assignedClasses`, `linkedStudentIds` | Super Admin manages roles; self updates language/name only |
| `/students/{studentId}` | `ANPS-YYYY-NNNN` | Permanent identity, `guardianUid`, lifecycle history | Leadership creates/promotes; Guardian updates comm prefs only |
| `/attendance/{recordId}` | `{studentId}_{YYYY-MM-DD}` | References `/students/{studentId}` | Deterministic key blocks duplicates; corrections require Leadership |
| `/fee_transactions/{txId}` | `RCP-YYYY-NNNN` | References `/students/{studentId}` | **Strictly Immutable** (no update/delete; reversals create new entry) |
| `/exam_results/{resultId}` | `{examId}_{studentId}` | References `/students/{studentId}` | Terminal lock once `published`; Guardians see `published` only |
| `/notices/{noticeId}` | Auto/deterministic ID | `audience`, `targetClass` | Leadership creates/updates; Super Admin deletes |
| `/notifications/{jobId}` | Deterministic `idempotencyKey` | Prevents duplicate parent alerts | Employee queues & tracks delivery state |
| `/foundation_records/{id}` | `FND-YYYY-NNNN` | Isolated A New Hope Welfare Foundation ledger | Finance/Leadership create; **Immutable** |
| `/audit_logs/{logId}` | `AUD-timestamp-rand` | `actorUid`, `action`, `module`, `entityId` | **Append-only** (no update/delete for any role) |

## Backup & Recovery Procedure
1. **Daily Operational Export**: Super Admin / Accountant exports complete school JSON & CSV registers directly from **Reports & Exports** and stores encrypted copies on school office drive.
2. **Firestore Backups**: Enable scheduled Firestore exports to a GCS bucket in Google Cloud Console for point-in-time recovery.
3. **Migration Discipline**: Schema updates must first update `firebase-blueprint.json`, pass `npx eslint firestore.rules` and `firestore.rules.test.ts`, and deploy via `DeployRules`.
