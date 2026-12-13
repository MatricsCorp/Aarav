# Missing Features & External Activation Register

## 1. Features Requiring External School Credentials / Activation
The application implements complete interfaces, configuration panels, and safe Test Modes for the following integrations; live external delivery activates once the school provisions provider credentials:

| Integration | Purpose | Recommended Provider | Est. Recurring Cost | Failure Fallback |
| :--- | :--- | :--- | :--- | :--- |
| WhatsApp Business Cloud API | Hindi/English absence alerts, fee receipts, notices | Meta Cloud API / Gupshup / Interakt | Pay-per-conversation (approx. ₹0.15–₹0.80/msg) | Automatic downgrade to SMS or Staff Call Follow-up Queue |
| SMS Gateway (DLT-registered) | Non-smartphone guardian alerts | MSG91 / Fast2SMS / Textlocal (India DLT) | Approx. ₹0.18–₹0.25/SMS | Printable Notice + Telephone Call Task |
| UPI / Online Payment Gateway | Remote parent fee payments | Razorpay / Cashfree / School Static UPI QR | 0% UPI / ~2% cards | Counter Cash/UPI recording with server-verified reference |
| External Cloud Backup Export | Off-site periodic archive | Scheduled JSON/CSV export + Firestore PITR | Included in Firestore / local drive | Manual one-click JSON/CSV backup download |

## 2. Features Intentionally Marked "Not Currently Necessary"
- **Biometric / Facial Recognition Attendance**: Excluded by default to protect children's biometric privacy and avoid rural hardware/power maintenance costs.
- **Live GPS Bus Tracking**: Excluded from core flow until the school confirms dedicated bus operations and approves SIM/tracker recurring costs.
- **Automated AI Decisions on Marks/Admissions**: Explicitly prohibited; AI assists with summaries, drafting, and read-only analytics only.
