import { useState } from 'react';
import { CheckCircle2, ClipboardCheck, Printer } from 'lucide-react';
import type { SchoolStore } from '../state/useSchoolStore';
import type { PrintablePayload } from './PrintableDocumentModal';

interface Props {
  store: SchoolStore;
  onPrint: (doc: PrintablePayload) => void;
}

export function ExamsDocumentsView({ store, onPrint }: Props) {
  const { state, can, saveExamResult, approveAndPublishExamResult } = store;

  const [selectedStudentId, setSelectedStudentId] = useState(state.students[3]?.studentId ?? state.students[0]?.studentId ?? '');
  const [examName, setExamName] = useState('Unit Test 2 — 2026-27');
  const [hindi, setHindi] = useState('78');
  const [english, setEnglish] = useState('72');
  const [maths, setMaths] = useState('84');
  const [evs, setEvs] = useState('80');
  const [remark, setRemark] = useState('Consistent effort and attentive participation.');

  const handleEnterMarks = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;
    saveExamResult({
      studentId: selectedStudentId,
      examName: examName.trim() || 'Term Examination',
      marks: [
        { subject: 'Hindi', maxMarks: 100, passingMarks: 33, obtainedMarks: Math.min(100, Math.max(0, Number(hindi) || 0)) },
        { subject: 'English', maxMarks: 100, passingMarks: 33, obtainedMarks: Math.min(100, Math.max(0, Number(english) || 0)) },
        { subject: 'Mathematics', maxMarks: 100, passingMarks: 33, obtainedMarks: Math.min(100, Math.max(0, Number(maths) || 0)) },
        { subject: 'Environmental Studies', maxMarks: 100, passingMarks: 33, obtainedMarks: Math.min(100, Math.max(0, Number(evs) || 0)) },
      ],
      teacherRemark: remark.trim() || 'Good progress.',
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Marks Entry Form */}
        <form onSubmit={handleEnterMarks} className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <ClipboardCheck className="w-4 h-4 text-[#1557C0]" />
            <h3 className="text-base font-semibold text-slate-900">Enter Subject Marks</h3>
          </div>
          <p className="text-xs text-slate-500">
            Percentages and grades calculate automatically using the school&apos;s configurable grading rules. Publication requires Principal approval.
          </p>

          <div>
            <label htmlFor="exam-student" className="block text-xs font-medium text-slate-700 mb-1">Student</label>
            <select
              id="exam-student"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {state.students.map((s) => (
                <option key={s.studentId} value={s.studentId}>
                  {s.fullName} ({s.className}-{s.section})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exam-name" className="block text-xs font-medium text-slate-700 mb-1">Examination Name</label>
            <input
              id="exam-name"
              type="text"
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mk-hi" className="block text-xs font-medium text-slate-700 mb-1">Hindi (/100)</label>
              <input id="mk-hi" type="number" min={0} max={100} value={hindi} onChange={(e) => setHindi(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
            </div>
            <div>
              <label htmlFor="mk-en" className="block text-xs font-medium text-slate-700 mb-1">English (/100)</label>
              <input id="mk-en" type="number" min={0} max={100} value={english} onChange={(e) => setEnglish(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
            </div>
            <div>
              <label htmlFor="mk-ma" className="block text-xs font-medium text-slate-700 mb-1">Mathematics (/100)</label>
              <input id="mk-ma" type="number" min={0} max={100} value={maths} onChange={(e) => setMaths(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
            </div>
            <div>
              <label htmlFor="mk-ev" className="block text-xs font-medium text-slate-700 mb-1">EVS / Science (/100)</label>
              <input id="mk-ev" type="number" min={0} max={100} value={evs} onChange={(e) => setEvs(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" />
            </div>
          </div>

          <div>
            <label htmlFor="exam-remark" className="block text-xs font-medium text-slate-700 mb-1">Teacher Remark</label>
            <input id="exam-remark" type="text" value={remark} onChange={(e) => setRemark(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>

          <button
            type="submit"
            disabled={!can('enter_marks')}
            className="w-full py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50 transition-colors"
          >
            Submit Marks for Principal Approval
          </button>

          <div className="pt-3 border-t border-slate-200 text-xs text-slate-500">
            <p className="font-semibold text-slate-700 mb-1">Active School Grading Scale (Configurable)</p>
            <p>
              {state.config.gradingRules.map((g) => `${g.grade} ≥${g.minPercentage}%`).join(' · ')}
            </p>
          </div>
        </form>

        {/* Results Register & Principal Approval Queue */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">Examination Results &amp; Bilingual Report Cards</h3>
            <p className="text-xs text-slate-500">Guardians can only view results once Principal approves &amp; publishes them.</p>
          </div>

          <div className="divide-y divide-slate-100">
            {state.examResults.map((res) => {
              const student = state.students.find((s) => s.studentId === res.studentId);
              return (
                <div key={res.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {student?.fullName ?? res.studentId} · {res.className}-{res.section}
                    </p>
                    <p className="text-xs text-slate-600">
                      {res.examName} · Total <span className="font-mono-tabular font-semibold">{res.totalObtained}/{res.totalMax}</span> ({res.percentage}%) · Grade <strong>{res.grade}</strong>
                    </p>
                    <p className="text-xs text-slate-500">
                      Status: <strong className={res.status === 'published' ? 'text-emerald-700' : 'text-amber-700'}>{res.status.toUpperCase()}</strong>
                      {res.approvedBy ? ` · Approved by ${res.approvedBy}` : ' · Pending Principal Approval'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {res.status !== 'published' && can('approve_results') && (
                      <button
                        type="button"
                        onClick={() => approveAndPublishExamResult(res.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Publish
                      </button>
                    )}
                    {student && (
                      <button
                        type="button"
                        onClick={() => onPrint({ type: 'report_card', result: res, student })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg"
                      >
                        <Printer className="w-3.5 h-3.5" /> Bilingual Report Card
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
