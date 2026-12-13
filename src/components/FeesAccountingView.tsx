import { useState } from 'react';
import { CreditCard, Download, Printer, RotateCcw, Share2 } from 'lucide-react';
import {
  formatFeeReceiptShareMessage,
  formatFeeReminderShareMessage,
  validateIndianWhatsappPhone,
} from '../core/manualShareEngine';
import { calculateStudentFeeSummary, formatINR } from '../core/schoolEngine';
import { TODAY_ISO } from '../data/seedData';
import type { SchoolStore } from '../state/useSchoolStore';
import type { FeeTransaction } from '../types/school';
import { type ManualShareDraft, ManualWhatsAppShareModal } from './ManualWhatsAppShareModal';
import type { PrintablePayload } from './PrintableDocumentModal';

interface Props {
  store: SchoolStore;
  onPrint: (doc: PrintablePayload) => void;
}

export function FeesAccountingView({ store, onPrint }: Props) {
  const { state, language, can, collectFeePayment, reverseFeeTransaction, addExpenseEntry } = store;
  const [tab, setTab] = useState<'collection' | 'expenses' | 'structures'>('collection');

  // Fee Collection Form
  const [selectedStudentId, setSelectedStudentId] = useState(state.students[0]?.studentId ?? '');
  const [amount, setAmount] = useState('1500');
  const [paymentMode, setPaymentMode] = useState<FeeTransaction['paymentMode']>('cash');
  const [referenceNo, setReferenceNo] = useState('');
  const [feeHead, setFeeHead] = useState('Quarterly Tuition Fee');
  const [reversalTarget, setReversalTarget] = useState<string | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [shareDraft, setShareDraft] = useState<ManualShareDraft | null>(null);

  // Expense Form
  const [expCategory, setExpCategory] = useState('Utilities & Maintenance');
  const [expVendor, setExpVendor] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expMode, setExpMode] = useState<'cash' | 'upi' | 'bank_transfer' | 'petty_cash'>('cash');

  const selectedStudent = state.students.find((s) => s.studentId === selectedStudentId);
  const selectedFeeSummary = selectedStudent
    ? calculateStudentFeeSummary(selectedStudent, state.feeStructures, state.feeTransactions)
    : null;

  const totalCollected = state.feeTransactions.reduce((sum, tx) => sum + tx.amount, 0);
  const totalExpenses = state.expenses.reduce((sum, e) => sum + e.amount, 0);

  const handleCollect = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!selectedStudentId || !Number.isFinite(numeric) || numeric <= 0) return;
    const tx = collectFeePayment({
      studentId: selectedStudentId,
      amount: numeric,
      paymentMode,
      referenceNo,
      feeHead,
    });
    if (tx && selectedStudent) {
      setReferenceNo('');
    }
  };

  const handleConfirmReversal = (receiptNo: string) => {
    reverseFeeTransaction(receiptNo, reversalReason || 'Authorized office correction');
    setReversalTarget(null);
    setReversalReason('');
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(expAmount);
    if (!expVendor.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    addExpenseEntry({
      date: TODAY_ISO,
      category: expCategory,
      vendor: expVendor.trim(),
      description: expDesc.trim() || expCategory,
      amount: Math.round(numeric),
      paymentMode: expMode,
    });
    setExpVendor('');
    setExpDesc('');
    setExpAmount('');
  };

  const exportFeeLedgerCsv = () => {
    const header = 'ReceiptNo,Date,StudentID,EntryType,FeeHead,Mode,Reference,AmountINR,ReceivedBy\n';
    const rows = state.feeTransactions
      .map((t) =>
        [t.receiptNumber, t.date, t.studentId, t.entryType, `"${t.feeHead}"`, t.paymentMode, t.referenceNo ?? '', t.amount, `"${t.receivedBy}"`].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ANPS_Fee_Ledger_${TODAY_ISO}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('collection')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'collection' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'hi' ? 'फ़ीस संग्रह व रसीद' : 'Fee Collection & Ledger'}
          </button>
          <button
            type="button"
            onClick={() => setTab('expenses')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'expenses' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'hi' ? 'व्यय एवं कैशबुक' : 'Expenses & Cashbook'}
          </button>
          <button
            type="button"
            onClick={() => setTab('structures')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'structures' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'hi' ? 'कक्षा फ़ीस संरचना' : 'Fee Structures'}
          </button>
        </div>

        <button
          type="button"
          onClick={exportFeeLedgerCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
        >
          <Download className="w-3.5 h-3.5" /> Export Fee Ledger CSV
        </button>
      </div>

      {/* Accounting Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Net School Fee Receipts</p>
          <p className="text-xl font-bold text-emerald-700 font-mono-tabular">{formatINR(totalCollected)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Recorded School Expenses</p>
          <p className="text-xl font-bold text-red-700 font-mono-tabular">{formatINR(totalExpenses)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">School Cashbook Net Balance</p>
          <p className="text-xl font-bold text-slate-900 font-mono-tabular">{formatINR(totalCollected - totalExpenses)}</p>
          <p className="text-[11px] text-slate-500">Strictly separated from Welfare Foundation funds</p>
        </div>
      </div>

      {tab === 'collection' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Collect Fee Form */}
          <form onSubmit={handleCollect} className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <CreditCard className="w-4 h-4 text-[#1557C0]" />
              <h3 className="text-base font-semibold text-slate-900">Record Fee Payment</h3>
            </div>

            <div>
              <label htmlFor="fee-student" className="block text-xs font-medium text-slate-700 mb-1">Select Student</label>
              <select
                id="fee-student"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {state.students.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.fullName} ({s.className}-{s.section}) — {s.studentId}
                  </option>
                ))}
              </select>
            </div>

            {selectedFeeSummary && selectedStudent && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-600">Annual Fee (After {selectedStudent.concessionPercent}% Concession):</span>
                  <span className="font-mono-tabular font-semibold">{formatINR(selectedFeeSummary.netPayable)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Total Paid So Far:</span>
                  <span className="font-mono-tabular text-emerald-700 font-semibold">{formatINR(selectedFeeSummary.totalPaid)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1">
                  <span className="font-semibold text-slate-800">Outstanding Balance:</span>
                  <span className="font-mono-tabular text-amber-700 font-bold">{formatINR(selectedFeeSummary.outstandingBalance)}</span>
                </div>
                {selectedFeeSummary.outstandingBalance > 0 && (
                  <div className="pt-1.5 border-t border-slate-200 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        const validWa =
                          selectedStudent.whatsappAvailable &&
                          validateIndianWhatsappPhone(selectedStudent.primaryPhone).valid;
                        setShareDraft({
                          category: 'fee_reminder',
                          title: `Fee Reminder — ${selectedStudent.fullName}`,
                          subtitle: `Manual WhatsApp reminder to ${selectedStudent.primaryGuardianName} (₹0 API fee)`,
                          targetClasses: [selectedStudent.className],
                          targetScope: 'individual_parent',
                          recipientSummary: `${selectedStudent.primaryGuardianName} (${selectedStudent.primaryPhone})`,
                          recipientPhone: validWa ? selectedStudent.primaryPhone : undefined,
                          recipientCountEstimate: 1,
                          whatsappAvailableCount: validWa ? 1 : 0,
                          missingOrInvalidCount: validWa ? 0 : 1,
                          sourceEntityId: `REM-${selectedStudent.studentId}`,
                          messageEn: formatFeeReminderShareMessage(
                            selectedStudent,
                            selectedFeeSummary.outstandingBalance,
                            state.config,
                            'en'
                          ),
                          messageHi: formatFeeReminderShareMessage(
                            selectedStudent,
                            selectedFeeSummary.outstandingBalance,
                            state.config,
                            'hi'
                          ),
                          defaultLanguage: selectedStudent.preferredLanguage,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"
                    >
                      <Share2 className="w-3 h-3" /> Share Fee Reminder via WhatsApp (₹0)
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fee-amount" className="block text-xs font-medium text-slate-700 mb-1">Amount (INR) *</label>
                <input
                  id="fee-amount"
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular"
                  required
                />
              </div>
              <div>
                <label htmlFor="fee-mode" className="block text-xs font-medium text-slate-700 mb-1">Payment Mode</label>
                <select
                  id="fee-mode"
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as FeeTransaction['paymentMode'])}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="cash">Cash (Counter)</option>
                  <option value="upi">UPI Transfer</option>
                  <option value="bank_transfer">Bank NEFT / IMPS</option>
                  <option value="online">Online Gateway</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="fee-head" className="block text-xs font-medium text-slate-700 mb-1">Fee Head</label>
              <input
                id="fee-head"
                type="text"
                value={feeHead}
                onChange={(e) => setFeeHead(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>

            {paymentMode !== 'cash' && (
              <div>
                <label htmlFor="fee-ref" className="block text-xs font-medium text-slate-700 mb-1">UPI / Bank Transaction Reference</label>
                <input
                  id="fee-ref"
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="e.g. UPI9988123456"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={!can('collect_fees')}
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50 transition-colors"
            >
              Generate Immutable Fee Receipt
            </button>
          </form>

          {/* Immutable Receipts Ledger */}
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Immutable Fee Receipt Ledger</h3>
              <p className="text-xs text-slate-500">Confirmed receipts are never edited or deleted. Corrections append a traceable Reversal entry.</p>
            </div>
            <div className="divide-y divide-slate-100">
              {state.feeTransactions.map((tx) => {
                const student = state.students.find((s) => s.studentId === tx.studentId);
                const alreadyReversed = state.feeTransactions.some((t) => t.reversedReceiptNumber === tx.receiptNumber);
                return (
                  <div key={tx.id} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          <span className="font-mono-tabular">{tx.receiptNumber}</span> · {student?.fullName ?? tx.studentId}
                        </p>
                        <p className="text-xs text-slate-500">
                          {tx.date} · {tx.feeHead} · {tx.paymentMode.toUpperCase()}
                          {tx.referenceNo ? ` · Ref ${tx.referenceNo}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm font-bold font-mono-tabular ${tx.amount < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                          {formatINR(tx.amount)}
                        </span>
                        {student && tx.entryType === 'payment' && (
                          <button
                            type="button"
                            onClick={() => onPrint({ type: 'fee_receipt', tx, student })}
                            aria-label={`Print receipt ${tx.receiptNumber}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                          >
                            <Printer className="w-3.5 h-3.5" /> Receipt
                          </button>
                        )}
                        {student && tx.entryType === 'payment' && (
                          <button
                            type="button"
                            onClick={() => {
                              const validWa =
                                student.whatsappAvailable &&
                                validateIndianWhatsappPhone(student.primaryPhone).valid;
                              const portalLink = `${window.location.origin}/?portal_doc=fee_receipt&ref=${encodeURIComponent(tx.receiptNumber)}&g=${encodeURIComponent(student.guardianId)}`;
                              setShareDraft({
                                category: 'payment_receipt',
                                title: `Payment Receipt ${tx.receiptNumber}`,
                                subtitle: `Generate PDF & manually share to ${student.primaryGuardianName} (₹0 API fee)`,
                                targetClasses: [student.className],
                                targetScope: 'individual_parent',
                                recipientSummary: `${student.primaryGuardianName} (${student.primaryPhone})`,
                                recipientPhone: validWa ? student.primaryPhone : undefined,
                                recipientCountEstimate: 1,
                                whatsappAvailableCount: validWa ? 1 : 0,
                                missingOrInvalidCount: validWa ? 0 : 1,
                                sourceEntityId: tx.receiptNumber,
                                messageEn: formatFeeReceiptShareMessage(tx, student, portalLink, state.config, 'en'),
                                messageHi: formatFeeReceiptShareMessage(tx, student, portalLink, state.config, 'hi'),
                                defaultLanguage: student.preferredLanguage,
                                onPrintPdf: () => onPrint({ type: 'fee_receipt', tx, student }),
                                printButtonLabel: 'Print / Save Receipt PDF',
                              });
                            }}
                            aria-label={`Share receipt ${tx.receiptNumber} via WhatsApp`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"
                          >
                            <Share2 className="w-3.5 h-3.5" /> Share WhatsApp
                          </button>
                        )}
                        {tx.entryType === 'payment' && !alreadyReversed && can('reverse_fees') && (
                          <button
                            type="button"
                            onClick={() => setReversalTarget(tx.receiptNumber)}
                            aria-label={`Reverse receipt ${tx.receiptNumber}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-md"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Reverse
                          </button>
                        )}
                      </div>
                    </div>

                    {reversalTarget === tx.receiptNumber && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                        <input
                          type="text"
                          value={reversalReason}
                          onChange={(e) => setReversalReason(e.target.value)}
                          placeholder="Reason for reversal (required for audit trail)..."
                          className="flex-1 px-3 py-1.5 text-xs bg-white border border-red-200 rounded-md"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleConfirmReversal(tx.receiptNumber)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800"
                          >
                            Confirm Reversal
                          </button>
                          <button
                            type="button"
                            onClick={() => setReversalTarget(null)}
                            className="px-3 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-md"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleAddExpense} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-900 border-b border-slate-200 pb-3">Record Payment Voucher / Expense</h3>
            <input type="text" aria-label="Expense category" value={expCategory} onChange={(e) => setExpCategory(e.target.value)} placeholder="Category" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <input type="text" aria-label="Vendor name" value={expVendor} onChange={(e) => setExpVendor(e.target.value)} placeholder="Vendor / Payee Name *" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
            <input type="text" aria-label="Expense description" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Description" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min={1} aria-label="Expense amount" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Amount ₹ *" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" required />
              <select aria-label="Expense mode" value={expMode} onChange={(e) => setExpMode(e.target.value as typeof expMode)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="petty_cash">Petty Cash</option>
              </select>
            </div>
            <button type="submit" disabled={!can('manage_expenses')} className="w-full py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50">
              Save Expense Voucher
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">School Expense Register</h3>
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">Voucher &amp; Date</th>
                  <th className="px-4 py-3">Vendor &amp; Category</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-4 py-3 font-mono-tabular text-xs">{ex.voucherNo}<br /><span className="text-slate-500">{ex.date}</span></td>
                    <td className="px-4 py-3"><p className="font-medium text-slate-900">{ex.vendor}</p><p className="text-xs text-slate-500">{ex.category} · {ex.description}</p></td>
                    <td className="px-4 py-3 uppercase text-xs font-mono-tabular text-slate-600">{ex.paymentMode}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-red-700">{formatINR(ex.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'structures' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">Class-wise Annual Fee Structures (Session {state.config.activeSession})</h3>
            <p className="text-xs text-slate-500">Confirm final approved slabs with school management in School Settings.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3 text-right">Admission Fee</th>
                  <th className="px-4 py-3 text-right">Annual Tuition</th>
                  <th className="px-4 py-3 text-right">Exam Fee</th>
                  <th className="px-4 py-3 text-right">Optional Transport</th>
                  <th className="px-4 py-3">Installment Plan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.feeStructures.map((fs) => (
                  <tr key={fs.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{fs.className}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular">{formatINR(fs.admissionFee)}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular">{formatINR(fs.tuitionAnnual)}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular">{formatINR(fs.examFee)}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular">{formatINR(fs.transportAnnual)}</td>
                    <td className="px-4 py-3 capitalize text-slate-600">{fs.installmentPlan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <ManualWhatsAppShareModal draft={shareDraft} store={store} onClose={() => setShareDraft(null)} />
    </div>
  );
}
