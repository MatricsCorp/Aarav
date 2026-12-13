import { Printer, X } from 'lucide-react';
import { formatINR } from '../core/schoolEngine';
import type { ExamResult, FeeTransaction, SchoolConfig, SchoolNotice, StaffMember, Student } from '../types/school';

export type PrintablePayload =
  | { type: 'fee_receipt'; tx: FeeTransaction; student: Student }
  | { type: 'report_card'; result: ExamResult; student: Student }
  | { type: 'student_id'; student: Student }
  | {
      type: 'student_dossier';
      student: Student;
      attendanceSummary: {
        percentage: number;
        totalDays: number;
        presentEquivalent: number;
        atRisk: boolean;
        reasonEn: string;
      };
      feeSummary?: {
        grossAnnualFee: number;
        concessionAmount: number;
        netAnnualFee: number;
        totalPaid: number;
        outstandingBalance: number;
      };
      examResults: ExamResult[];
      transportRouteName?: string;
    }
  | { type: 'certificate'; certKind: 'Bonafide Certificate' | 'Transfer Certificate' | 'Character Certificate'; student: Student }
  | { type: 'salary_slip'; staff: StaffMember }
  | { type: 'notice'; notice: SchoolNotice };

interface Props {
  doc: PrintablePayload | null;
  config: SchoolConfig;
  onClose: () => void;
}

export function PrintableDocumentModal({ doc, config, onClose }: Props) {
  if (!doc) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable School Document"
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full overflow-hidden print-only-sheet">
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <span className="text-sm font-semibold text-slate-900">Print / PDF Preview</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-6 text-slate-900">
          {/* Official School Header */}
          <div className="text-center border-b border-slate-300 pb-4 space-y-1">
            <p className="text-xs font-medium text-slate-500">{config.foundationName}</p>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              {config.schoolName} / {config.schoolNameHi}
            </h2>
            <p className="text-xs text-slate-600">
              {config.location} · Session {config.activeSession} · {config.phone}
            </p>
          </div>

          {doc.type === 'fee_receipt' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold">Fee Payment Receipt / शुल्क रसीद</h3>
                  <p className="text-xs text-slate-500">Official School Copy & Guardian Copy</p>
                </div>
                <div className="text-right font-mono-tabular text-sm">
                  <p className="font-semibold">{doc.tx.receiptNumber}</p>
                  <p className="text-xs text-slate-600">Date: {doc.tx.date}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm border-y border-slate-200 py-4">
                <div>
                  <span className="text-slate-500">Student Name / छात्र: </span>
                  <span className="font-semibold">{doc.student.fullName}</span>
                </div>
                <div>
                  <span className="text-slate-500">Permanent ID: </span>
                  <span className="font-mono-tabular font-semibold">{doc.student.studentId}</span>
                </div>
                <div>
                  <span className="text-slate-500">Class / कक्षा: </span>
                  <span className="font-medium">{doc.student.className}-{doc.student.section}</span>
                </div>
                <div>
                  <span className="text-slate-500">Guardian / अभिभावक: </span>
                  <span className="font-medium">{doc.student.primaryGuardianName}</span>
                </div>
              </div>

              <table className="w-full text-sm border border-slate-200">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold">Fee Head / विवरण</th>
                    <th className="text-left px-4 py-2 font-semibold">Mode / माध्यम</th>
                    <th className="text-right px-4 py-2 font-semibold">Amount / राशि</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-3">{doc.tx.feeHead}</td>
                    <td className="px-4 py-3 uppercase text-xs font-mono-tabular">
                      {doc.tx.paymentMode} {doc.tx.referenceNo ? `· Ref: ${doc.tx.referenceNo}` : ''}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold">{formatINR(doc.tx.amount)}</td>
                  </tr>
                </tbody>
              </table>

              <div className="flex justify-between items-end pt-8 text-xs text-slate-600">
                <div>
                  <p>Received by: {doc.tx.receivedBy}</p>
                  <p>Note: Computer-generated immutable school ledger receipt.</p>
                </div>
                <div className="text-right">
                  <p className="border-t border-slate-400 pt-1 px-6 font-medium text-slate-800">Authorized Signatory</p>
                </div>
              </div>
            </div>
          )}

          {doc.type === 'report_card' && (
            <div className="space-y-5">
              <div className="text-center">
                <h3 className="text-base font-bold">Progress Report Card / प्रगति पत्रक</h3>
                <p className="text-xs text-slate-600">{doc.result.examName}</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm border border-slate-200 rounded-lg p-4">
                <div><span className="text-slate-500">Name: </span><strong>{doc.student.fullName}</strong></div>
                <div><span className="text-slate-500">Student ID: </span><strong className="font-mono-tabular">{doc.student.studentId}</strong></div>
                <div><span className="text-slate-500">Class: </span><strong>{doc.student.className}-{doc.student.section} (Roll {doc.student.rollNumber})</strong></div>
                <div><span className="text-slate-500">Father: </span>{doc.student.fatherName}</div>
                <div><span className="text-slate-500">Mother: </span>{doc.student.motherName}</div>
                <div><span className="text-slate-500">Attendance: </span><strong className="font-mono-tabular">{doc.result.attendancePercent}%</strong></div>
              </div>

              <table className="w-full text-sm border border-slate-200">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold">Subject / विषय</th>
                    <th className="text-right px-4 py-2 font-semibold">Max / पूर्णांक</th>
                    <th className="text-right px-4 py-2 font-semibold">Pass / उत्तीर्णांक</th>
                    <th className="text-right px-4 py-2 font-semibold">Obtained / प्राप्तांक</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {doc.result.marks.map((m) => (
                    <tr key={m.subject}>
                      <td className="px-4 py-2">{m.subject}</td>
                      <td className="px-4 py-2 text-right font-mono-tabular">{m.maxMarks}</td>
                      <td className="px-4 py-2 text-right font-mono-tabular">{m.passingMarks}</td>
                      <td className="px-4 py-2 text-right font-mono-tabular font-semibold">{m.obtainedMarks}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-300 font-semibold">
                  <tr>
                    <td className="px-4 py-2">Total / कुल</td>
                    <td className="px-4 py-2 text-right font-mono-tabular">{doc.result.totalMax}</td>
                    <td className="px-4 py-2 text-right">—</td>
                    <td className="px-4 py-2 text-right font-mono-tabular">{doc.result.totalObtained} ({doc.result.percentage}%)</td>
                  </tr>
                </tfoot>
              </table>

              <div className="flex flex-wrap justify-between gap-4 text-sm border border-slate-200 rounded-lg p-4">
                <div><span className="text-slate-500">Overall Grade: </span><strong className="font-mono-tabular">{doc.result.grade}</strong></div>
                <div><span className="text-slate-500">Result / परिणाम: </span><strong>{doc.result.passed ? 'PASSED / उत्तीर्ण' : 'NEEDS IMPROVEMENT / सुधार आवश्यक'}</strong></div>
                <div className="w-full text-xs text-slate-700"><span className="text-slate-500">Teacher Remark: </span>{doc.result.teacherRemark}</div>
              </div>

              <div className="grid grid-cols-3 gap-6 pt-10 text-center text-xs text-slate-600">
                <div className="border-t border-slate-400 pt-1">Class Teacher / कक्षा शिक्षक</div>
                <div className="border-t border-slate-400 pt-1">Parent / अभिभावक</div>
                <div className="border-t border-slate-400 pt-1">Principal ({config.principalName})</div>
              </div>
            </div>
          )}

          {doc.type === 'student_id' && (
            <div className="max-w-sm mx-auto border-2 border-[#1557C0] rounded-xl overflow-hidden">
              <div className="bg-[#1557C0] text-white px-5 py-3 text-center">
                <p className="text-xs opacity-90">{config.schoolNameHi}</p>
                <p className="text-sm font-bold">{config.schoolName}</p>
                <p className="text-[11px] opacity-85">Student Identity Card · Session {config.activeSession}</p>
              </div>
              <div className="p-5 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name</span>
                  <span className="font-bold">{doc.student.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Permanent ID</span>
                  <span className="font-mono-tabular font-semibold">{doc.student.studentId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Class & Roll</span>
                  <span>{doc.student.className}-{doc.student.section} · Roll {doc.student.rollNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date of Birth</span>
                  <span className="font-mono-tabular">{doc.student.dob}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Guardian</span>
                  <span>{doc.student.primaryGuardianName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Emergency Phone</span>
                  <span className="font-mono-tabular">{doc.student.emergencyContact}</span>
                </div>
                <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">{doc.student.address}</p>
              </div>
            </div>
          )}

          {doc.type === 'student_dossier' && (
            <div className="space-y-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-950">
                    Student 360° Complete Personal Dossier / छात्र संपूर्ण विवरण
                  </h3>
                  <p className="text-slate-500">
                    Permanent Student ID: <span className="font-mono-tabular font-semibold text-slate-800">{doc.student.studentId}</span> · Adm No: <span className="font-mono-tabular">{doc.student.admissionNo}</span>
                    {doc.student.penId ? ` · ${doc.student.penId}` : ''}
                  </p>
                </div>
                <div className="text-right font-mono-tabular text-slate-600">
                  <p>Generated: {new Date().toISOString().slice(0, 10)}</p>
                  <p>Session: {doc.student.session}</p>
                </div>
              </div>

              {/* 1. Core Identity & Family */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border border-slate-200 rounded-lg p-4">
                <div><span className="text-slate-500">Student Name: </span><strong>{doc.student.fullName}</strong>{doc.student.fullNameHi ? ` (${doc.student.fullNameHi})` : ''}</div>
                <div><span className="text-slate-500">Class & Roll: </span><strong>{doc.student.className}-{doc.student.section} (Roll {doc.student.rollNumber})</strong></div>
                <div><span className="text-slate-500">DOB & Gender: </span><span className="font-mono-tabular">{doc.student.dob}</span> · {doc.student.gender}</div>
                <div><span className="text-slate-500">Father: </span>{doc.student.fatherName}</div>
                <div><span className="text-slate-500">Mother: </span>{doc.student.motherName}</div>
                <div><span className="text-slate-500">Blood Group: </span><strong>{doc.student.bloodGroup || 'Not Recorded'}</strong></div>
                <div><span className="text-slate-500">Primary Phone: </span><span className="font-mono-tabular">{doc.student.primaryPhone}</span></div>
                <div><span className="text-slate-500">Emergency: </span><span className="font-mono-tabular">{doc.student.emergencyContact}</span></div>
                <div><span className="text-slate-500">Transport: </span>{doc.transportRouteName || 'Self / Parent Drop'}</div>
                <div className="col-span-2 sm:col-span-3"><span className="text-slate-500">Address: </span>{doc.student.address}</div>
              </div>

              {/* 2. Attendance & Fee Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-lg p-3.5 space-y-1">
                  <p className="font-bold text-slate-900">Attendance Summary / उपस्थिति</p>
                  <p className="font-mono-tabular text-sm font-bold text-slate-950">
                    {doc.attendanceSummary.percentage}% ({doc.attendanceSummary.presentEquivalent}/{doc.attendanceSummary.totalDays} days)
                  </p>
                  <p className={doc.attendanceSummary.atRisk ? 'text-red-700 font-medium' : 'text-slate-600'}>
                    {doc.attendanceSummary.reasonEn}
                  </p>
                </div>

                {doc.feeSummary && (
                  <div className="border border-slate-200 rounded-lg p-3.5 space-y-1">
                    <p className="font-bold text-slate-900">Fee & Concession Standing / शुल्क विवरण</p>
                    <p className="font-mono-tabular">
                      Net Annual: <strong>{formatINR(doc.feeSummary.netAnnualFee)}</strong> · Paid:{' '}
                      <strong>{formatINR(doc.feeSummary.totalPaid)}</strong> · Due:{' '}
                      <strong>{formatINR(doc.feeSummary.outstandingBalance)}</strong>
                    </p>
                    {doc.student.scholarshipTag && (
                      <p className="text-[#1557C0] font-medium">
                        {doc.student.scholarshipTag} ({doc.student.concessionPercent}%)
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Health, Authorized Pickups & Documents */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-lg p-3.5 space-y-1">
                  <p className="font-bold text-slate-900">Health & Special Care</p>
                  <p>Allergies: {doc.student.healthProfile?.allergies || 'None reported'}</p>
                  <p>Conditions: {doc.student.healthProfile?.medicalConditions || 'None'}</p>
                  <p>Clinic: {doc.student.healthProfile?.preferredDoctorOrClinic || 'Nagarda PHC'}</p>
                </div>

                <div className="border border-slate-200 rounded-lg p-3.5 space-y-1">
                  <p className="font-bold text-slate-900">Authorized Pickup Persons</p>
                  {(doc.student.authorizedPickups ?? []).length > 0 ? (
                    (doc.student.authorizedPickups ?? []).map((p) => (
                      <p key={p.id}>{p.name} ({p.relationship}) — <span className="font-mono-tabular">{p.phone}</span></p>
                    ))
                  ) : (
                    <p>{doc.student.primaryGuardianName} ({doc.student.relationship}) — <span className="font-mono-tabular">{doc.student.primaryPhone}</span></p>
                  )}
                </div>
              </div>

              {/* 4. Academics & Documents */}
              {doc.examResults.length > 0 && (
                <div className="border border-slate-200 rounded-lg p-3.5 space-y-1">
                  <p className="font-bold text-slate-900">Exam Performance Summary</p>
                  {doc.examResults.map((r) => (
                    <p key={r.id}>
                      {r.examName}: <strong className="font-mono-tabular">{r.percentage}% (Grade {r.grade})</strong> — {r.passed ? 'Passed' : 'Needs Improvement'}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap justify-between items-end pt-8 border-t border-slate-200 text-slate-600">
                <div>
                  <p>
                    Documents Verified: Birth Cert ({doc.student.documents.birthCertificate ? 'Yes' : 'Pending'}), Prev Records ({doc.student.documents.previousRecords ? 'Yes' : 'Pending'}), TC ({doc.student.documents.transferCertificate ? 'Yes' : 'Pending'}), Photos ({doc.student.documents.photographs ? 'Yes' : 'Pending'})
                  </p>
                  <p className="mt-1">Aadhaar is strictly optional and not required for enrollment.</p>
                </div>
                <div className="text-right pt-4 sm:pt-0">
                  <p className="border-t border-slate-400 pt-1 px-6 font-semibold text-slate-800">Principal / Office Seal</p>
                </div>
              </div>
            </div>
          )}

          {doc.type === 'certificate' && (
            <div className="space-y-6 py-4">
              <h3 className="text-lg font-bold text-center underline underline-offset-4">{doc.certKind}</h3>
              <p className="text-sm leading-7 text-slate-800">
                This is to certify that <strong>{doc.student.fullName}</strong> (Permanent Student ID:{' '}
                <span className="font-mono-tabular font-semibold">{doc.student.studentId}</span>, Admission No.:{' '}
                <span className="font-mono-tabular">{doc.student.admissionNo}</span>), son/daughter of{' '}
                <strong>{doc.student.fatherName}</strong> and <strong>{doc.student.motherName}</strong>, residing at{' '}
                {doc.student.address}, is/was a bonafide student of <strong>{config.schoolName}</strong> in{' '}
                <strong>{doc.student.className} (Section {doc.student.section})</strong> during academic session{' '}
                <strong>{doc.student.session}</strong>. As per school admission register, his/her date of birth is{' '}
                <span className="font-mono-tabular">{doc.student.dob}</span> and conduct has been satisfactory.
              </p>
              <div className="flex justify-between pt-12 text-xs text-slate-700">
                <div>Date: {new Date().toISOString().slice(0, 10)}<br />Place: Nagarda, Chhattisgarh</div>
                <div className="text-right">
                  <p className="border-t border-slate-400 pt-1 px-6 font-semibold">Principal Signature & School Seal</p>
                  <p className="text-slate-500 mt-1">{config.principalName}</p>
                </div>
              </div>
            </div>
          )}

          {doc.type === 'salary_slip' && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-center">Monthly Salary Slip / वेतन पर्ची</h3>
              <div className="grid grid-cols-2 gap-3 text-sm border border-slate-200 rounded-lg p-4">
                <div><span className="text-slate-500">Employee: </span><strong>{doc.staff.fullName}</strong></div>
                <div><span className="text-slate-500">Employee ID: </span><span className="font-mono-tabular font-semibold">{doc.staff.employeeId}</span></div>
                <div><span className="text-slate-500">Designation: </span>{doc.staff.designation}</div>
                <div><span className="text-slate-500">Department: </span>{doc.staff.department}</div>
              </div>
              <table className="w-full text-sm border border-slate-200">
                <tbody className="divide-y divide-slate-200">
                  <tr><td className="px-4 py-2">Basic Pay</td><td className="px-4 py-2 text-right font-mono-tabular">{formatINR(doc.staff.monthlyBasicSalary)}</td></tr>
                  <tr><td className="px-4 py-2">Allowances</td><td className="px-4 py-2 text-right font-mono-tabular">{formatINR(doc.staff.monthlyAllowances)}</td></tr>
                  <tr><td className="px-4 py-2">Deductions</td><td className="px-4 py-2 text-right font-mono-tabular">-{formatINR(doc.staff.monthlyDeductions)}</td></tr>
                  <tr className="bg-slate-50 font-bold">
                    <td className="px-4 py-2">Net Payable Salary</td>
                    <td className="px-4 py-2 text-right font-mono-tabular">
                      {formatINR(doc.staff.monthlyBasicSalary + doc.staff.monthlyAllowances - doc.staff.monthlyDeductions)}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="text-xs text-slate-500 pt-6">Approved Status: {doc.staff.payrollStatus.toUpperCase()} · Human-authorized school payroll record.</p>
            </div>
          )}

          {doc.type === 'notice' && (
            <div className="space-y-5">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Circular Ref: {doc.notice.id}</span>
                <span>Date: {doc.notice.publishedAt}</span>
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-bold">{doc.notice.titleEn}</h3>
                <p className="text-sm leading-relaxed text-slate-800">{doc.notice.bodyEn}</p>
              </div>
              {(doc.notice.titleHi || doc.notice.bodyHi) && (
                <div className="space-y-2 border-t border-slate-200 pt-4">
                  <h4 className="text-lg font-bold">{doc.notice.titleHi}</h4>
                  <p className="text-sm leading-relaxed text-slate-800">{doc.notice.bodyHi}</p>
                </div>
              )}
              <div className="pt-8 text-right text-xs text-slate-700">
                <p className="font-semibold">Issued by: {doc.notice.createdBy}</p>
                <p>{config.schoolName}, {config.location}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
