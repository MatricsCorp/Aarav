import { useState } from 'react';
import { Award, CheckCircle2, FileText, Printer, Search, UserCheck, UserPlus } from 'lucide-react';
import { calculateAttendancePercentage, calculateStudentFeeSummary, formatINR } from '../core/schoolEngine';
import { detectAttendanceRisk } from '../core/studentProfileEngine';
import type { SchoolStore } from '../state/useSchoolStore';
import type { GuardianChannel, Language, Student } from '../types/school';
import type { PrintablePayload } from './PrintableDocumentModal';
import { StudentProfile360View } from './StudentProfile360View';

interface Props {
  store: SchoolStore;
  globalSearch: string;
  onPrint: (doc: PrintablePayload) => void;
}

export function StudentsAdmissionsView({ store, globalSearch, onPrint }: Props) {
  const { state, language, can, submitAdmissionApplication, approveAndEnrollAdmission, promoteStudentById } = store;
  const [tab, setTab] = useState<'directory' | 'admissions'>('directory');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(state.students[0]?.studentId ?? null);
  const [openProfile360Id, setOpenProfile360Id] = useState<string | null>(null);

  // Assisted Admission Form State
  const [studentName, setStudentName] = useState('');
  const [dob, setDob] = useState('2017-06-15');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other' | 'Not Specified'>('Male');
  const [applyingClass, setApplyingClass] = useState('Class 4');
  const [sectionPreference, setSectionPreference] = useState('A');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [address, setAddress] = useState('Nagarda, Chhattisgarh');
  const [whatsappAvailable, setWhatsappAvailable] = useState(true);
  const [preferredLanguage, setPreferredLanguage] = useState<Language>('hi');
  const [preferredChannel, setPreferredChannel] = useState<GuardianChannel>('whatsapp');
  const [birthCert, setBirthCert] = useState(true);
  const [prevRecords, setPrevRecords] = useState(false);
  const [photos, setPhotos] = useState(true);
  const [formError, setFormError] = useState('');

  // Promotion controls
  const [promoteToClass, setPromoteToClass] = useState('Class 6');
  const [promoteSession, setPromoteSession] = useState('2027-28');

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();
  const filteredStudents = state.students.filter((s) => {
    if (classFilter !== 'ALL' && s.className !== classFilter) return false;
    if (!combinedQuery) return true;
    return (
      s.fullName.toLowerCase().includes(combinedQuery) ||
      s.studentId.toLowerCase().includes(combinedQuery) ||
      s.className.toLowerCase().includes(combinedQuery) ||
      s.primaryGuardianName.toLowerCase().includes(combinedQuery) ||
      s.primaryPhone.includes(combinedQuery)
    );
  });

  const selectedStudent: Student | undefined =
    state.students.find((s) => s.studentId === selectedStudentId) ?? filteredStudents[0];

  const handleAdmissionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (studentName.trim().length < 2) {
      setFormError('Please enter student full name (at least 2 characters).');
      return;
    }
    if (fatherName.trim().length < 2 && motherName.trim().length < 2) {
      setFormError('Please enter Father or Mother/Guardian name.');
      return;
    }
    if (!/^[0-9+\-\s]{8,15}$/.test(primaryPhone.trim())) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setFormError('');
    submitAdmissionApplication({
      entryMode: 'staff_assisted',
      studentName: studentName.trim(),
      dob,
      gender,
      applyingClass,
      sectionPreference,
      fatherName: fatherName.trim() || 'Not Provided',
      motherName: motherName.trim() || 'Not Provided',
      primaryPhone: primaryPhone.trim(),
      address: address.trim() || 'Nagarda, Chhattisgarh',
      whatsappAvailable,
      preferredLanguage,
      preferredChannel,
      documentsChecked: {
        birthCertificate: birthCert,
        previousRecords: prevRecords,
        transferCertificate: false,
        photographs: photos,
      },
      admissionFeePaid: false,
    });
    setStudentName('');
    setFatherName('');
    setMotherName('');
    setPrimaryPhone('');
  };

  const openProfileStudent = openProfile360Id
    ? state.students.find((s) => s.studentId === openProfile360Id)
    : undefined;

  if (openProfileStudent) {
    return (
      <StudentProfile360View
        store={store}
        student={openProfileStudent}
        onBack={() => setOpenProfile360Id(null)}
        onSelectStudent={(id) => {
          setSelectedStudentId(id);
          setOpenProfile360Id(id);
        }}
        onPrint={onPrint}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Segmented Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('directory')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'directory' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'hi' ? `छात्र निर्देशिका (${state.students.length})` : `Student Directory (${state.students.length})`}
          </button>
          <button
            type="button"
            onClick={() => setTab('admissions')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'admissions' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'hi'
              ? `प्रवेश एवं पूछताछ (${state.admissions.filter((a) => a.stage !== 'enrolled').length})`
              : `Admissions Pipeline (${state.admissions.filter((a) => a.stage !== 'enrolled').length})`}
          </button>
        </div>

        <p className="text-xs text-slate-500">
          One Student · One Permanent Identity (<span className="font-mono-tabular">ANPS-YYYY-NNNN</span>) · Aadhaar NOT collected by default
        </p>
      </div>

      {tab === 'directory' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Student List Table */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  aria-label="Filter students by name, ID, or phone"
                  placeholder="Filter by name, ANPS ID, guardian, phone..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1557C0]/30 focus:border-[#1557C0]"
                />
              </div>
              <select
                aria-label="Filter by class"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
              >
                <option value="ALL">All Classes</option>
                {state.config.classes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student & ID</th>
                    <th className="px-4 py-3 font-semibold">Class</th>
                    <th className="px-4 py-3 font-semibold">Guardian & Channel</th>
                    <th className="px-4 py-3 font-semibold text-right">Attendance & Due</th>
                    <th className="px-4 py-3 font-semibold text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No students found matching your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const fee = calculateStudentFeeSummary(s, state.feeStructures, state.feeTransactions);
                      const risk = detectAttendanceRisk(state.attendance, s.studentId);
                      const isSelected = selectedStudent?.studentId === s.studentId;
                      return (
                        <tr
                          key={s.studentId}
                          onClick={() => setSelectedStudentId(s.studentId)}
                          className={`cursor-pointer transition-colors ${isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'}`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{s.fullName}</p>
                            <p className="text-xs text-slate-500 font-mono-tabular">{s.studentId} · Roll {s.rollNumber}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                            {s.className}-{s.section}
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-slate-800">{s.primaryGuardianName}</p>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono-tabular">{s.primaryPhone}</span> · {s.preferredChannel.toUpperCase()} ({s.preferredLanguage.toUpperCase()})
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-tabular">
                            <p className={risk.atRisk ? 'text-red-700 font-semibold text-xs' : 'text-slate-700 text-xs'}>
                              Att: {risk.percentage}%{risk.atRisk ? ' !' : ''}
                            </p>
                            <p className={fee.outstandingBalance > 0 ? 'text-amber-700 font-semibold text-xs' : 'text-emerald-700 font-medium text-xs'}>
                              {formatINR(fee.outstandingBalance)}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedStudentId(s.studentId);
                                setOpenProfile360Id(s.studentId);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-[#1557C0] border border-[#1557C0]/30 hover:bg-sky-50 rounded-lg transition-colors whitespace-nowrap"
                            >
                              {language === 'hi' ? '360° प्रोफ़ाइल' : '360° Profile'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Student 360 Profile & Promotion Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            {selectedStudent ? (
              <>
                <div className="border-b border-slate-200 pb-4 space-y-2">
                  <div>
                    <p className="text-xs font-mono-tabular text-slate-500">
                      {selectedStudent.studentId} · Adm {selectedStudent.admissionNo}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900">{selectedStudent.fullName}</h3>
                    <p className="text-xs text-slate-600">
                      {selectedStudent.className}-{selectedStudent.section} · Session {selectedStudent.session} · Status: {selectedStudent.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenProfile360Id(selectedStudent.studentId)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg transition-colors"
                  >
                    <UserCheck className="w-4 h-4" />
                    {language === 'hi' ? 'संपूर्ण 360° छात्र प्रोफ़ाइल खोलें' : 'Open Full 360° Student Profile'}
                  </button>
                </div>

                {(() => {
                  const att = calculateAttendancePercentage(state.attendance, selectedStudent.studentId);
                  const fee = calculateStudentFeeSummary(selectedStudent, state.feeStructures, state.feeTransactions);
                  return (
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                        <p className="text-slate-500">Attendance</p>
                        <p className="text-base font-bold font-mono-tabular text-slate-900">{att.percentage}%</p>
                        <p className="text-slate-500">{att.presentDays}/{att.totalDays} days</p>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                        <p className="text-slate-500">Fee Due</p>
                        <p className="text-base font-bold font-mono-tabular text-amber-700">{formatINR(fee.outstandingBalance)}</p>
                        <p className="text-slate-500">Paid {formatINR(fee.totalPaid)}</p>
                      </div>
                    </div>
                  );
                })()}

                <div className="space-y-2 text-xs text-slate-700">
                  <p><span className="text-slate-500">Parents: </span>{selectedStudent.fatherName} & {selectedStudent.motherName}</p>
                  <p><span className="text-slate-500">Contact: </span><span className="font-mono-tabular">{selectedStudent.primaryPhone}</span> ({selectedStudent.guardianTier.replace('_', ' ')})</p>
                  <p><span className="text-slate-500">Address: </span>{selectedStudent.address}</p>
                  {selectedStudent.scholarshipTag && (
                    <p className="text-[#1557C0] font-medium">Concession: {selectedStudent.scholarshipTag} ({selectedStudent.concessionPercent}%)</p>
                  )}
                  {selectedStudent.accessibilityNotes && (
                    <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">{selectedStudent.accessibilityNotes}</p>
                  )}
                </div>

                {/* Printable Documents for this Student */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <p className="text-xs font-semibold text-slate-600">Standardized Printable Documents</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onPrint({ type: 'student_id', student: selectedStudent })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" /> Student ID Card
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrint({ type: 'certificate', certKind: 'Bonafide Certificate', student: selectedStudent })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" /> Bonafide
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrint({ type: 'certificate', certKind: 'Transfer Certificate', student: selectedStudent })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors"
                    >
                      <Award className="w-3.5 h-3.5" /> Transfer Cert (TC)
                    </button>
                  </div>
                </div>

                {/* Authorized Class Promotion (Preserving Permanent Student ID) */}
                {can('promote_students') && (
                  <div className="space-y-2 pt-3 border-t border-slate-200">
                    <p className="text-xs font-semibold text-slate-700">Promote to Next Academic Session</p>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label="Target session for promotion"
                        value={promoteSession}
                        onChange={(e) => setPromoteSession(e.target.value)}
                        className="px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="2027-28">2027-28</option>
                        <option value="2028-29">2028-29</option>
                      </select>
                      <select
                        aria-label="Target class for promotion"
                        value={promoteToClass}
                        onChange={(e) => setPromoteToClass(e.target.value)}
                        className="px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {state.config.classes.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => promoteStudentById(selectedStudent.studentId, promoteSession, promoteToClass, selectedStudent.section)}
                      className="w-full py-2 text-xs font-semibold text-[#1557C0] border border-[#1557C0]/30 rounded-lg hover:bg-sky-50 transition-colors"
                    >
                      Promote Keeping ID {selectedStudent.studentId}
                    </button>
                    {selectedStudent.promotionHistory.length > 0 && (
                      <p className="text-[11px] text-slate-500">
                        History: {selectedStudent.promotionHistory.map((h) => `${h.fromClass} → ${h.toClass} (${h.toSession})`).join('; ')}
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-500">Select a student to inspect profile and documents.</p>
            )}
          </div>
        </div>
      ) : (
        /* Assisted Offline + Online Admissions Workflow */
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form onSubmit={handleAdmissionSubmit} className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <UserPlus className="w-4 h-4 text-[#1557C0]" />
              <h3 className="text-base font-semibold text-slate-900">
                {language === 'hi' ? 'स्टाफ़-सहायक नया प्रवेश फ़ॉर्म' : 'Assisted New Admission Form'}
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Staff may complete this form for guardians who do not use smartphones or internet.
            </p>

            {formError && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{formError}</p>}

            <div className="space-y-3">
              <div>
                <label htmlFor="adm-student-name" className="block text-xs font-medium text-slate-700 mb-1">Student Full Name *</label>
                <input
                  id="adm-student-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Rohan Verma"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-dob" className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
                  <input id="adm-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="adm-gender" className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                  <select id="adm-gender" value={gender} onChange={(e) => setGender(e.target.value as typeof gender)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Not Specified">Not Specified</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-class" className="block text-xs font-medium text-slate-700 mb-1">Applying Class *</label>
                  <select id="adm-class" value={applyingClass} onChange={(e) => setApplyingClass(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    {state.config.classes.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="adm-sec" className="block text-xs font-medium text-slate-700 mb-1">Section</label>
                  <select id="adm-sec" value={sectionPreference} onChange={(e) => setSectionPreference(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    {state.config.sections.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-father" className="block text-xs font-medium text-slate-700 mb-1">Father / Guardian Name *</label>
                  <input id="adm-father" type="text" value={fatherName} onChange={(e) => setFatherName(e.target.value)} placeholder="e.g. Mahesh Verma" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
                </div>
                <div>
                  <label htmlFor="adm-mother" className="block text-xs font-medium text-slate-700 mb-1">Mother Name</label>
                  <input id="adm-mother" type="text" value={motherName} onChange={(e) => setMotherName(e.target.value)} placeholder="e.g. Kamala Verma" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-phone" className="block text-xs font-medium text-slate-700 mb-1">Mobile Number *</label>
                  <input id="adm-phone" type="tel" value={primaryPhone} onChange={(e) => setPrimaryPhone(e.target.value)} placeholder="9826100888" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" required />
                </div>
                <div>
                  <label htmlFor="adm-channel" className="block text-xs font-medium text-slate-700 mb-1">Preferred Channel</label>
                  <select id="adm-channel" value={preferredChannel} onChange={(e) => setPreferredChannel(e.target.value as GuardianChannel)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    <option value="whatsapp">WhatsApp (Basic Smartphone)</option>
                    <option value="sms">SMS (Feature Phone)</option>
                    <option value="call">Phone Call + Print (Non-Digital)</option>
                    <option value="app">Parent Portal App</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-lang" className="block text-xs font-medium text-slate-700 mb-1">Guardian Language</label>
                  <select id="adm-lang" value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as Language)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    <option value="hi">हिन्दी (Hindi)</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="adm-addr" className="block text-xs font-medium text-slate-700 mb-1">Village / Ward Address</label>
                  <input id="adm-addr" type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
              </div>

              <div className="pt-2 space-y-1.5 text-xs text-slate-700">
                <p className="font-medium text-slate-700">Document Checklist (Verified at Office)</p>
                <div className="flex flex-wrap gap-4">
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={whatsappAvailable} onChange={(e) => setWhatsappAvailable(e.target.checked)} /> WhatsApp Available</label>
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={birthCert} onChange={(e) => setBirthCert(e.target.checked)} /> Birth Certificate</label>
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={prevRecords} onChange={(e) => setPrevRecords(e.target.checked)} /> Previous School Record</label>
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} /> 2 Photographs</label>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={!can('manage_admissions')}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50 transition-colors"
            >
              Submit Admission Application
            </button>
          </form>

          {/* Applications Register */}
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Admission Register & Approval Queue</h3>
              <p className="text-xs text-slate-500">Approving generates a Permanent Student ID and allocates Class & Roll Number automatically.</p>
            </div>
            <div className="divide-y divide-slate-100">
              {state.admissions.map((app) => (
                <div key={app.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-semibold text-slate-800">{app.applicationNo}</span>
                      <span aria-hidden="true">·</span>
                      <span>{app.applyingClass}-{app.sectionPreference}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{app.stage}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{app.studentName}</p>
                    <p className="text-xs text-slate-600">
                      Guardian: {app.fatherName} · <span className="font-mono-tabular">{app.primaryPhone}</span> · {app.preferredChannel.toUpperCase()} ({app.preferredLanguage.toUpperCase()})
                    </p>
                  </div>
                  <div className="shrink-0">
                    {app.stage === 'enrolled' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 font-mono-tabular">
                        <CheckCircle2 className="w-4 h-4" /> Enrolled: {app.enrolledStudentId}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!can('manage_admissions')}
                        onClick={() => approveAndEnrollAdmission(app.id)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                      >
                        Approve &amp; Enroll Student
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
