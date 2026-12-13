# System Architecture — Aarav National Public School OS

## High-Level Topology
```
[Browser / Rural Android Phone / Office Desktop]
  ├── React 19 SPA (Hindi + English i18n, Mobile-first, Offline Sync Queue)
  ├── Pure Domain Logic Engine (src/core/schoolEngine.ts — unit-tested via node:test)
  ├── Firebase Auth (Google Sign-In) + Firestore Enterprise SDK (direct hardened rules)
  └── Express Full-Stack Server (server.ts, Port 3000)
        ├── Static/Vite SPA Delivery
        ├── POST /api/ai/assistant  -> @google/genai (gemini-4-hydrogen, read-only scoped)
        ├── POST /api/integrations/dispatch -> Provider-independent WhatsApp/SMS adapter (Test Mode + Live Ready)
        └── GET  /api/health -> Runtime status check
```

## Key Architectural Principles
1. **Single Authoritative Student Identity**: Each admitted student receives one permanent `studentId` (`ANPS-YYYY-NNNN`) carried across academic sessions and promotions.
2. **Offline-Resilient Rural Operations**: Attendance records and drafts can be saved locally when connectivity drops and synced with deterministic keys (`studentId_date`) to prevent duplicates.
3. **Immutable Financial & Audit Ledger**: Fee payments and audit logs are strictly append-only. Financial corrections create reversal/adjustment entries referencing the original receipt number.
4. **Guardian-First Accessibility**: Guardians are classified across three tiers (App/Smartphone, WhatsApp/Basic Phone, Non-Digital/SMS-Call-Print) so zero families are excluded by internet access or literacy.
5. **Strict Foundation Separation**: A New Hope Welfare Foundation donations, scholarships, and material distributions maintain a dedicated ledger separate from School Fee & Operating Accounts.
