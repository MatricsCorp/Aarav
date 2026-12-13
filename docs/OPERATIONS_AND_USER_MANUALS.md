# Operational Manuals, Training Guides & School Onboarding Checklist
**Aarav National Public School, Nagarda, Chhattisgarh · Associated with A New Hope Welfare Foundation**

---

## 1. Administrator Manual (Principal / School Admin / Accountant)
1. **First-Time Configuration**: Open **School Settings**, review every item marked *Requires Confirmation*, verify active classes, academic session dates, fee heads, grading scale, and signatories, then click **Mark Verified & Save**.
2. **Managing Roles**: Assign each staff member one of the 11 roles (Principal, Admin, Accountant, Teacher, Class Teacher, Office Staff, Librarian, Transport Manager, etc.). Never share Super Admin logins.
3. **Assisted Admissions**: In **Admissions**, staff can fill enquiries and applications on behalf of guardians who visit the office. Verify documents using the checklist, click **Approve & Enroll**, and print the **Admission Confirmation & Student ID Card**.
4. **Fee Collection & Financial Discipline**: Collect fees via Cash, UPI, or Bank Transfer in **Fees & Accounts**. Always enter UPI/Bank transaction references. Print or share the bilingual receipt. If an error occurs, use **Record Reversal / Adjustment**—confirmed receipts are never deleted.
5. **Exam Publication Gate**: Teachers enter marks in **Examinations** (`Draft`/`Submitted`). Only the **Principal / Admin** can click **Approve & Publish**, unlocking bilingual Report Cards and guardian notifications.
6. **Foundation Separation**: Record **A New Hope Welfare Foundation** donations, sponsored students, and uniform/book distributions exclusively in the **Welfare Foundation** module—never mix with School Tuition Cashbook.

---

## 2. Teacher Manual (Daily 2-Minute Workflow)
1. **Switch to हिन्दी (Hindi)** anytime using the language button at the top right.
2. **Daily Attendance**: Open **Attendance**, select your assigned Class & Section, tap `P` (Present), `A` (Absent), `L` (Leave), or `Late` for each student, and press **Save Attendance**.
   - *No Internet?* Attendance saves safely on your phone and syncs automatically when signal returns.
   - Marking a student **Absent** automatically queues a guardian alert via WhatsApp, SMS, or Office Call Follow-up based on the family's preference.
3. **Homework & Physical/Digital Diary**: In **Academics**, add daily homework and classwork remarks. Click **Print Diary Slip** if families rely on physical school notebooks.
4. **Exam Marks**: Enter subject marks in **Examinations**; percentages and grades calculate automatically using the school's grading scale.

---

## 3. अभिभावक उपयोग मार्गदर्शिका (Parent Usage Guide — Hindi)
**प्रिय अभिभावक,**
आरव नेशनल पब्लिक स्कूल, नगरदा में आपके बच्चे की पढ़ाई और जानकारी अब बिना किसी कठिन ऐप के उपलब्ध है:
- **यदि आपके पास स्मार्टफ़ोन और इंटरनेट है**: स्कूल द्वारा दिए गए लिंक से **अभिभावक पोर्टल (Parent Portal)** खोलें। पहली ही स्क्रीन पर आपको अपने बच्चे का नाम, कक्षा, आज की उपस्थिति, बकाया फीस, होमवर्क, आगामी परीक्षा और स्कूल सूचनाएं साफ़ दिखेंगी। यहीं से आप छुट्टी का आवेदन भी भेज सकते हैं।
- **यदि आप केवल व्हाट्सएप (WhatsApp) चलाते हैं**: स्कूल से अनुपस्थिति, फीस रसीद, और ज़रूरी सूचना के सरल हिंदी संदेश सीधे व्हाट्सएप पर आएंगे।
- **यदि आपके पास इंटरनेट नहीं है**: चिंता की कोई बात नहीं है। आपको SMS, फ़ोन कॉल, प्रिंटेड फीस रसीद, प्रिंटेड रिपोर्ट कार्ड और बच्चे की फिजिकल डायरी से पूरी जानकारी मिलती रहेगी। आप स्कूल कार्यालय में आकर स्टाफ़ की मदद से सभी कार्य करवा सकते हैं।

---

## 4. Parent Usage Guide (English)
- **No App Installation Needed**: Open the Parent Portal link in any mobile browser to view your child's attendance, pending fees, receipts, homework, exam results, and school circulars. Families with multiple children can switch between children at the top of the screen.
- **WhatsApp & SMS Alerts**: Receive automatic absence alerts, fee payment receipts, and holiday notices in Hindi or English according to your chosen preference.
- **Offline / Non-Digital Support**: Every receipt, notice, and report card is printable at the school office, and office staff assist with admissions, fee payments, and leave requests without requiring internet access.

---

## 5. Deployment & Backup Instructions
- **Build & Start**: Run `npm run build` followed by `npm start` (`node server.ts` on Port 3000).
- **Environment Secrets**: Set `GEMINI_API_KEY` in Settings > Secrets. Add `WHATSAPP_API_TOKEN`, `SMS_GATEWAY_API_KEY`, and `UPI_MERCHANT_VPA` when activating live external messaging.
- **Backup Routine**: Download weekly JSON/CSV exports from **Reports & Exports** and store copies offline in the school office + enable Firestore scheduled backups in Google Cloud Console.

---

## 6. School Onboarding Checklist
- [ ] Verify School Name, Address, Affiliation/Trust details, and Active Session in **Settings**
- [ ] Confirm active class list (Nursery through Class 8+) and sections
- [ ] Configure class-wise monthly/quarterly/annual fee structures & concessions
- [ ] Confirm grading scale and pass marks per class level
- [ ] Register Principal, Accountant, Office Staff, and Class Teacher accounts & roles
- [ ] Import or enter initial student roster with guardian phone numbers & preferred channel (WhatsApp / SMS / Call / Print)
- [ ] Test printing a sample Fee Receipt, Report Card, Student ID Card, and Hindi Notice on the school printer
- [ ] Optional: Activate DLT SMS / WhatsApp Business API credentials and run a live test message
