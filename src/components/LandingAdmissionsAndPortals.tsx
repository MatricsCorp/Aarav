import { useState } from 'react';
import { ArrowRight, ArrowUpRight, CheckCircle2, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { validateIndianWhatsappPhone } from '../core/manualShareEngine';
import type { SchoolStore } from '../state/useSchoolStore';
import type { AdmissionApplication } from '../types/school';
import type { NavSection } from './DashboardView';

interface Props {
  store: SchoolStore;
  isHi: boolean;
  onEnterWorkspace: (section?: NavSection) => void;
}

export function LandingAdmissionsAndPortals({ store, isHi, onEnterWorkspace }: Props) {
  const { state, language, submitPublicAdmissionEnquiry } = store;

  const [studentName, setStudentName] = useState('');
  const [applyingClass, setApplyingClass] = useState('Class 1');
  const [guardianName, setGuardianName] = useState('');
  const [phone, setPhone] = useState('');
  const [villageAddress, setVillageAddress] = useState('');
  const [whatsappAvailable, setWhatsappAvailable] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedApp, setSubmittedApp] = useState<AdmissionApplication | null>(null);

  const handleEnquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!studentName.trim() || !guardianName.trim()) {
      setFormError(
        isHi
          ? 'कृपया छात्र और अभिभावक दोनों का पूरा नाम दर्ज करें।'
          : 'Please enter both the student name and parent/guardian name.'
      );
      return;
    }

    const phoneCheck = validateIndianWhatsappPhone(phone);
    if (!phoneCheck.valid) {
      setFormError(
        isHi
          ? 'कृपया 10 अंकों का सही भारतीय मोबाइल नंबर दर्ज करें (6–9 से शुरू)।'
          : 'Please enter a valid 10-digit Indian mobile number starting with 6–9.'
      );
      return;
    }

    const created = submitPublicAdmissionEnquiry({
      studentName,
      applyingClass,
      fatherName: guardianName,
      primaryPhone: phoneCheck.localTenDigits || phone,
      address: villageAddress,
      whatsappAvailable,
      preferredLanguage: language,
    });

    setSubmittedApp(created);
    setStudentName('');
    setGuardianName('');
    setPhone('');
    setVillageAddress('');
  };

  return (
    <section id="admissions" className="relative py-16 lg:py-20 bg-gradient-to-b from-[#F4F9FD] to-[#EBF5FB]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
          <p className="text-xs font-bold tracking-wide text-[#F25C38]">
            {isHi
              ? `प्रवेश सत्र ${state.config.activeSession} · सरल एवं पारदर्शी प्रक्रिया`
              : `Admissions ${state.config.activeSession} · Simple & Transparent Process`}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1A2E4C]">
            {isHi ? 'ऑनलाइन प्रवेश पूछताछ एवं डिजिटल पोर्टल' : 'Start Your Admission Enquiry'}
          </h2>
          <p className="text-sm sm:text-base text-[#526B84] leading-relaxed">
            {isHi
              ? 'अपना आवेदन सीधे विद्यालय के प्रवेश रजिस्टर में दर्ज करें या अपनी भूमिका के अनुसार डिजिटल स्कूल पोर्टल खोलें।'
              : 'Submit your enquiry straight into our Nagarda Admissions Register, or jump directly into the Parent, Teacher, or School Admin portal.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 Cols: Live Admission Enquiry Form */}
          <div className="lg:col-span-7 bg-white rounded-[28px] border border-[#DFECF6] shadow-[0_14px_40px_-18px_rgba(26,46,76,0.14)] p-6 sm:p-8">
            {submittedApp ? (
              <div className="space-y-5 py-2" data-testid="enquiry-confirmation">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-emerald-700">
                      {isHi ? 'प्रवेश पूछताछ सफलतापूर्वक दर्ज हुई' : 'Admission Enquiry Recorded'}
                    </p>
                    <h3 className="font-display text-2xl font-extrabold text-[#1A2E4C]">
                      {submittedApp.studentName} — {submittedApp.applyingClass}
                    </h3>
                    <p className="text-sm text-[#486581]">
                      {isHi ? 'आवेदन क्रमांक:' : 'Application Reference:'}{' '}
                      <strong className="font-mono-tabular text-[#1A2E4C]">{submittedApp.applicationNo}</strong>
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#486581] leading-relaxed">
                  {isHi
                    ? 'यह पूछताछ विद्यालय के लाइव प्रवेश रजिस्टर में सुरक्षित कर दी गई है। हमारा नगरदा कार्यालय शीघ्र ही संपर्क करेगा।'
                    : 'Your enquiry is saved directly inside our live Admissions Register. Our Nagarda campus office will reach out shortly for document verification.'}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('students')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#215568] hover:bg-[#194454] rounded-full transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    <span>{isHi ? 'प्रवेश रजिस्टर में देखें' : 'View in Admissions Register'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedApp(null)}
                    className="px-4 py-2.5 text-sm font-semibold text-[#1A2E4C] bg-[#EEF6FC] hover:bg-[#DCEAF7] rounded-full transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    {isHi ? 'नया आवेदन भरें' : 'Submit Another Enquiry'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEnquirySubmit} noValidate className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-extrabold text-[#1A2E4C]">
                      {isHi ? 'प्रवेश पूछताछ फ़ॉर्म' : 'Admission Enquiry Form'}
                    </h3>
                    <p className="text-xs text-[#526B84] mt-0.5">
                      {isHi ? 'तारांकित (*) जानकारी अनिवार्य है · आधार अनिवार्य नहीं' : 'Fields marked * are required · Aadhaar is never mandatory'}
                    </p>
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="px-4 py-3 text-xs font-semibold text-red-900 bg-red-50 border border-red-200 rounded-2xl"
                  >
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="enq-student-name" className="block text-xs font-bold text-[#1A2E4C] mb-1.5">
                      {isHi ? 'छात्र / छात्रा का पूरा नाम *' : 'Student Full Name *'}
                    </label>
                    <input
                      id="enq-student-name"
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder={isHi ? 'उदा. रोहन साहू' : 'e.g. Rohan Sahu'}
                      className="w-full px-4 py-2.5 text-sm bg-[#F6FAFD] border border-[#D4E4F2] rounded-xl text-[#1A2E4C] focus:bg-white focus:outline-none focus:border-[#215568]"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="enq-class" className="block text-xs font-bold text-[#1A2E4C] mb-1.5">
                      {isHi ? 'प्रवेश हेतु कक्षा *' : 'Applying for Class *'}
                    </label>
                    <select
                      id="enq-class"
                      value={applyingClass}
                      onChange={(e) => setApplyingClass(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm bg-[#F6FAFD] border border-[#D4E4F2] rounded-xl text-[#1A2E4C] focus:bg-white focus:outline-none focus:border-[#215568]"
                    >
                      {state.config.classes.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="enq-guardian-name" className="block text-xs font-bold text-[#1A2E4C] mb-1.5">
                      {isHi ? 'पिता / माता / अभिभावक का नाम *' : 'Parent / Guardian Name *'}
                    </label>
                    <input
                      id="enq-guardian-name"
                      type="text"
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder={isHi ? 'उदा. महेश कुमार साहू' : 'e.g. Mahesh Kumar Sahu'}
                      className="w-full px-4 py-2.5 text-sm bg-[#F6FAFD] border border-[#D4E4F2] rounded-xl text-[#1A2E4C] focus:bg-white focus:outline-none focus:border-[#215568]"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="enq-phone" className="block text-xs font-bold text-[#1A2E4C] mb-1.5">
                      {isHi ? '10 अंकों का मोबाइल नंबर *' : '10-Digit Mobile Number *'}
                    </label>
                    <input
                      id="enq-phone"
                      type="tel"
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9826100999"
                      className="w-full px-4 py-2.5 text-sm bg-[#F6FAFD] border border-[#D4E4F2] rounded-xl font-mono-tabular text-[#1A2E4C] focus:bg-white focus:outline-none focus:border-[#215568]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="enq-address" className="block text-xs font-bold text-[#1A2E4C] mb-1.5">
                    {isHi ? 'ग्राम / वार्ड एवं पता' : 'Village / Ward & Address'}
                  </label>
                  <input
                    id="enq-address"
                    type="text"
                    value={villageAddress}
                    onChange={(e) => setVillageAddress(e.target.value)}
                    placeholder={isHi ? 'वार्ड 2, नगरदा, छत्तीसगढ़' : 'Ward 2, Nagarda, Chhattisgarh'}
                    className="w-full px-4 py-2.5 text-sm bg-[#F6FAFD] border border-[#D4E4F2] rounded-xl text-[#1A2E4C] focus:bg-white focus:outline-none focus:border-[#215568]"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs text-[#486581]">
                  <input
                    type="checkbox"
                    checked={whatsappAvailable}
                    onChange={(e) => setWhatsappAvailable(e.target.checked)}
                    className="w-4 h-4 accent-[#F25C38] rounded"
                  />
                  <span>
                    {isHi
                      ? 'इस नंबर पर व्हाट्सऐप उपलब्ध है (नहीं होने पर कार्यालय SMS या कॉल से संपर्क करेगा)'
                      : 'WhatsApp is available on this number (otherwise our office contacts you via SMS or call)'}
                  </span>
                </label>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-bold text-white bg-gradient-to-r from-[#FF784E] to-[#F25C38] hover:from-[#F76A3F] hover:to-[#E24E2A] rounded-full shadow-[0_10px_24px_rgba(242,92,56,0.28)] transition-all whitespace-nowrap shrink-0 min-h-[46px]"
                >
                  <span>{isHi ? 'प्रवेश पूछताछ जमा करें' : 'Submit Admission Enquiry'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>

          {/* Right 5 Cols: Direct Digital School OS Workspaces */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-[24px] border border-[#DFECF6] p-6 space-y-4 shadow-[0_12px_32px_-16px_rgba(26,46,76,0.1)]">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#215568]">
                  {isHi ? 'एकीकृत डिजिटल स्कूल पोर्टल' : 'Connected Digital School OS'}
                </p>
                <h3 className="font-display text-xl font-extrabold text-[#1A2E4C]">
                  {isHi ? 'सीधे अपने पोर्टल में प्रवेश करें' : 'Choose Your School Workspace'}
                </h3>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('parent_portal')}
                  className="w-full text-left p-4 rounded-2xl bg-[#F4F9FD] hover:bg-[#E7F3FB] border border-[#DFECF6] transition-colors flex items-start justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#DDF2F5] text-[#1A6475] flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[#1A2E4C]">
                        {isHi ? 'अभिभावक एवं छात्र पोर्टल' : 'Parent & Guardian Portal'}
                      </p>
                      <p className="text-xs text-[#526B84] mt-0.5 leading-relaxed">
                        {isHi
                          ? 'दैनिक उपस्थिति, गृहकार्य, डिजिटल फ़ीस रसीद और रिपोर्ट कार्ड।'
                          : 'Daily attendance, homework diary, sequential fee receipts & report cards.'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#215568] shrink-0 mt-1 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onEnterWorkspace('attendance')}
                  className="w-full text-left p-4 rounded-2xl bg-[#FFFBF2] hover:bg-[#FCECD7]/70 border border-[#F5E4C8] transition-colors flex items-start justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#FCECD7] text-[#B45309] flex items-center justify-center shrink-0">
                      <GraduationCap className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[#1A2E4C]">
                        {isHi ? 'शिक्षक एवं कक्षा डेस्क' : 'Teacher & Class Desk'}
                      </p>
                      <p className="text-xs text-[#526B84] mt-0.5 leading-relaxed">
                        {isHi
                          ? 'ऑफ़लाइन-सक्षम उपस्थिति रजिस्टर, समय-सारणी और ₹0 व्हाट्सऐप शेयर।'
                          : 'Offline-ready 2-minute attendance, timetable & zero-cost WhatsApp sharing.'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#B45309] shrink-0 mt-1 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onEnterWorkspace('dashboard')}
                  className="w-full text-left p-4 rounded-2xl bg-[#FBF4F8] hover:bg-[#F5E4EE] border border-[#EED9E5] transition-colors flex items-start justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#F5E1EC] text-[#9D2E66] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[#1A2E4C]">
                        {isHi ? 'प्रधानाचार्य एवं प्रशासन OS' : 'Principal & School Admin OS'}
                      </p>
                      <p className="text-xs text-[#526B84] mt-0.5 leading-relaxed">
                        {isHi
                          ? 'छात्र 360° प्रोफ़ाइल, फ़ीस बहीखाता, परीक्षा अनुमोदन व छात्रवृत्ति।'
                          : 'Student 360° dossiers, immutable fee ledger, exam approval & welfare.'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#9D2E66] shrink-0 mt-1 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
