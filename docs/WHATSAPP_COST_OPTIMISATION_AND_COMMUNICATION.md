# WhatsApp Cost Optimisation & Multi-Channel Communication System

**Institution:** Aarav National Public School, Nagarda, Chhattisgarh, India  
**Design Target:** ~1,000 enrolled students (~820 primary guardian family accounts)  
**Core Principle:** Never use WhatsApp as the default channel for every school activity. Prefer the mobile-friendly Parent Portal (PWA) and free Browser Push for detailed or routine information, reserve Official WhatsApp Business Platform for selective, actionable, and time-sensitive alerts, and guarantee zero-internet families receive SMS, printed notices, or staff telephone follow-up.

---

## 1. Architecture Overview

The communication subsystem is decoupled into three layers so the school is never locked into a single messaging vendor:

1. **Pure Routing, Batching & Cost Engine (`src/core/notificationEngine.ts`)**
   - Deterministic channel selector (`selectOptimalChannel`) enforcing consent, opt-outs, budget guardrails, and safety overrides.
   - Consolidated batch builders for daily/weekly homework & notice digests (`buildConsolidatedDigestBatch`) and fee reminders with same-amount suppression (`buildConsolidatedFeeReminderBatch`).
   - Official 24-hour parent-initiated self-service query resolver (`resolveParentSelfServiceQuery`) strictly scoped to the verified guardian's children.
   - Real-time monthly expenditure reporting (`buildMonthlyCostReport`) and 1,000-student benchmark calculator (`calculate1000StudentMonthlyBenchmark`).
2. **Server-Side Provider-Independent API (`server.ts`)**
   - `POST /api/integrations/dispatch`: Official channel dispatcher (`whatsapp`, `sms`, `email`, `push`, `in_app`, `call`, `print`). Enforces official WhatsApp Business Platform providers only (`meta_cloud_api`, `bsp_interakt`, `bsp_gupshup`), blocks unofficial automation providers, respects guardian opt-outs, and returns transparent Meta + provider fee breakdowns.
   - `POST /api/portal-links/sign` & `GET /api/portal-links/verify`: Generates and validates HMAC-SHA256 time-limited links to digital receipts, report cards, and circulars inside the Parent Portal instead of attaching PDFs repeatedly on WhatsApp.
   - `GET/POST /api/whatsapp/webhook` & `POST /api/whatsapp/self-service`: Official Meta webhook verification (`hub.verify_token`), `X-Hub-Signature-256` verification, and 24-hour free Customer Service Window handling.
3. **Interactive Admin & Parent Interfaces**
   - **Notices & Alerts (`CommunicationAutomationView.tsx`)**: 5-tab console covering Cost & Budget Report, Queue & Batches (with retry & SMS/Call/Print failover), Optimisation Policy & Rate Card, 24h Self-Service & Consent Registry, and Bilingual Notice Board.
   - **Mobile-First Parent Portal / PWA (`ParentPortalView.tsx`, `PWAInstallButton.tsx`)**: Works directly in any mobile browser without requiring app installation; supports optional Home Screen shortcut, free Browser Push opt-in, In-App Notification Inbox with one-tap digital document viewing, and family consent toggles.

---

## 2. Default Channel Routing Policy

| Event / Activity | Default Channel Priority | Secondary Guardian? | Meta / Channel Cost Strategy |
| :--- | :--- | :--- | :--- |
| **Routine Present Attendance** | **Suppressed (OFF by default)** | No | Saves ~22,000 messages/month for 1,000 students |
| **Absent / Late / Half-Day** | Official WhatsApp Utility (or ₹0 active 24h window) → DLT SMS → Office Call | No (Primary only) | Actionable safety exception; deduplicated per student/date |
| **Homework & Normal Class Notices** | Daily/Weekly Consolidated Digest → **Free Browser Push / Parent Portal** → Email → Printed Diary Slip | No (1 digest per family) | ₹0 WhatsApp cost; siblings consolidated into one family digest |
| **Fee Reminders** | Configurable schedule (Monthly/Biweekly/Quarterly) → Free Push → Official WhatsApp Utility → DLT SMS → Print | No (1 reminder per family) | **Same-Amount Guard** suppresses repeat reminders for unchanged balances within cooldown |
| **Fee Receipts & Published Report Cards** | Short notification + **Secure Portal Link** (Push → WhatsApp Utility → SMS → Printed Receipt) | No | Eliminates repeated PDF media attachments |
| **Parent-Initiated Self-Service (`FEES`, `ATTENDANCE`, `HOMEWORK`, `RESULTS`, `NOTICES`)** | Official WhatsApp **24-Hour Service Window** | Caller (verified primary phone) | **₹0.00 Meta fee**; strictly child-scoped; unpublished draft marks never exposed |
| **Safety / Emergency Alert** | Official WhatsApp → DLT SMS → Immediate Office Call | **Yes (Primary + Secondary)** | **Never suppressed** even when monthly spending cap is reached |

---

## 3. 1,000-Student Monthly Cost Projection (India Official Pricing)

Using editable default India rate-card assumptions (Meta WhatsApp Utility ₹0.115 + BSP fee ₹0.035 = ₹0.15/msg; WhatsApp 24h Service Window = ₹0.00; DLT SMS = ₹0.18; Browser Push & Portal = ₹0.00):

| Model (1,000 Students · ~820 Primary Guardians) | Paid Messages / Month | Estimated Monthly Spend | Cost / Student / Month |
| :--- | :---: | :---: | :---: |
| **Unoptimised** (WhatsApp for present/absent, daily homework, dual parents, repeated fee reminders) | ~55,000 | ~₹8,250.00 | ~₹8.25 |
| **ANPS Optimised Multi-Channel** (Exception-only attendance, free portal/push digests, sibling consolidation, 24h self-service, SMS offline fallback) | ~2,300 (WA + SMS) + ~20,400 free portal/push/24h | **~₹350–₹450** | **~₹0.35–₹0.45** |
| **Projected Reduction** | **>90% fewer paid WhatsApp messages** | **>94% monthly cost savings** | Well within ₹2,500/mo budget ceiling |

*(Actual expenditure is tracked live in the **Cost & Budget Report** tab broken down by Meta charge, provider fee, channel, message category, cost per student, cost per guardian, and delivery failures.)*

---

## 4. Compliance & Policy Safeguards

- **Official Platforms Only**: Only the Official WhatsApp Business Platform (Meta Cloud API or official Meta BSPs) is permitted. Unofficial WhatsApp automation libraries, browser scraping bots, unauthorized bulk senders, and multi-number charge evasion are strictly prohibited and rejected at both UI and API layers.
- **Consent & Opt-Out Enforcement**: Guardians manage channel opt-in/opt-out in the Parent Portal or via school office, and replying `STOP` in WhatsApp immediately opts the guardian out of routine paid WhatsApp alerts (`START` re-enables).
- **Zero-Internet Equity**: Families without smartphones or mobile data remain fully served via DLT SMS, printable circulars/receipts/report cards, and the Office Staff Telephone Follow-up queue.
- **Safety Override**: Monthly spending caps auto-downgrade *only* non-emergency alerts to free/offline channels; safety and emergency communications are never suppressed to save money.

---

## 5. Activating Live Providers (Optional Production Setup)

By default, external WhatsApp, SMS, and Email gateways run in transparent **Test Mode** while In-App Portal, Browser Push, Printing, and Office Call queues work immediately. To activate live delivery, configure the following server-side Secrets (never commit real keys):

- `WHATSAPP_PROVIDER` (`meta_cloud_api`, `bsp_interakt`, or `bsp_gupshup`)
- `WHATSAPP_API_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_APP_SECRET` & `WHATSAPP_VERIFY_TOKEN` (for `GET/POST /api/whatsapp/webhook`)
- `SMS_GATEWAY_API_KEY` & `SMS_SENDER_ID` (Indian DLT-registered header & templates)
- `EMAIL_SMTP_API_KEY`
- `PORTAL_LINK_SECRET` (optional custom HMAC signing key for persistent portal links across restarts)

---

## 6. Hybrid Model: Manual WhatsApp Sharing & Class Share Centre (₹0 API Fee)

To cut WhatsApp API expenditure even further for Aarav National Public School, the application implements a **Hybrid Communication Model** directly inside **Parent Alerts & Notices → Manual Share Centre** as well as contextual one-click **Share via WhatsApp (₹0)** buttons on Homework, Timetables, School Circulars, and Fee Receipts:

- **80–90% Routine School Communication → Manual WhatsApp Sharing + Parent Portal + Print (₹0 Meta API charge):** Homework, classwork digests, holiday notices, exam timetables, general circulars, school event photos, admission campaigns (respecting consent), and PDF payment receipts.
- **10–20% Critical & Time-Sensitive Communication → Official WhatsApp Business Platform API + DLT SMS / Calls:** Emergency alerts (never manual-only), automated absent/late attendance exceptions, and critical scheduled overdue fee reminders.

### How Manual Sharing Works (`src/core/manualShareEngine.ts`)
1. Staff selects one class, multiple classes, or all classes in the **Class Communication Centre** and immediately views:
   - **Parents (Distinct Families)** (deduplicated for siblings)
   - **WhatsApp numbers available** (valid Indian 10-digit mobile + WhatsApp available + opted in)
   - **Missing / invalid / opted-out numbers** (listed explicitly for diary slip, printed circular, SMS, or office telephone follow-up)
2. Staff selects a prepared homework, timetable, circular, fee receipt, or custom bilingual message (`Ready` / `Draft` / `Shared`), edits if needed, and clicks **Copy class message** or **Open WhatsApp sharing** (standard `https://wa.me/` link — never unofficial bots).
3. Normal WhatsApp opens; the staff member manually selects the existing Class Parent Group or individual parent contact and presses **Send**.
4. Staff returns to the app and clicks **Mark as Shared**, logging the staff member, role, target class, date, and time (`ManualShareLog` + immutable `AuditLogEntry`) at **₹0.00 API cost**.

### Honest Limitations & Operational SOP
- **No Auto-Preselection of Bulk Recipients:** Standard WhatsApp share links cannot reliably preselect 40+ individual recipients. For full classes, staff should post once inside an existing Class Parent Group (with admin-only posting and parent privacy safeguards) or use individual 1-click chat links for targeted follow-ups.
- **No Delivery or Read Receipts:** Manual sharing logs only who marked a notice as shared and when; it never falsely claims WhatsApp delivery or read tracking.
- **Official School WhatsApp Account:** Staff should share from a school-managed official WhatsApp Business phone/desktop rather than personal staff numbers.

