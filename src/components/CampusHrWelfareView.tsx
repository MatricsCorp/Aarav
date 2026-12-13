import { useState } from 'react';
import { BookMarked, Bus, HeartHandshake, Package, Printer, ShieldCheck, Users } from 'lucide-react';
import { formatINR } from '../core/schoolEngine';
import { TODAY_ISO } from '../data/seedData';
import type { SchoolStore } from '../state/useSchoolStore';
import type { FoundationRecord, InventoryItem } from '../types/school';
import type { PrintablePayload } from './PrintableDocumentModal';

interface Props {
  store: SchoolStore;
  onPrint: (doc: PrintablePayload) => void;
}

export function CampusHrWelfareView({ store, onPrint }: Props) {
  const { state, can, updateStaffAttendanceOrPayroll, addVisitorEntry, addInventoryItem, addFoundationRecord } = store;
  const [tab, setTab] = useState<'hr' | 'welfare' | 'campus'>('hr');

  // Visitor form
  const [visName, setVisName] = useState('');
  const [visPhone, setVisPhone] = useState('');
  const [visPurpose, setVisPurpose] = useState('');
  const [visPerson, setVisPerson] = useState('Principal / Office');

  // Inventory form
  const [invName, setInvName] = useState('');
  const [invCategory, setInvCategory] = useState<InventoryItem['category']>('stationery');
  const [invQty, setInvQty] = useState('10');
  const [invSupplier, setInvSupplier] = useState('');

  // Foundation record form (Strict separation from School Tuition Accounts)
  const [fndType, setFndType] = useState<FoundationRecord['recordType']>('scholarship');
  const [fndTitle, setFndTitle] = useState('');
  const [fndBeneficiary, setFndBeneficiary] = useState('');
  const [fndAmount, setFndAmount] = useState('');

  const foundationIn = state.foundationRecords.filter((r) => r.recordType === 'donation').reduce((s, r) => s + r.amount, 0);
  const foundationOut = state.foundationRecords.filter((r) => r.recordType !== 'donation').reduce((s, r) => s + r.amount, 0);

  const handleLogVisitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visName.trim() || !visPurpose.trim()) return;
    addVisitorEntry({ visitorName: visName.trim(), phone: visPhone.trim() || 'N/A', purpose: visPurpose.trim(), personVisited: visPerson });
    setVisName('');
    setVisPhone('');
    setVisPurpose('');
  };

  const handleAddInventory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName.trim()) return;
    addInventoryItem({
      name: invName.trim(),
      category: invCategory,
      quantity: Number(invQty) || 1,
      reorderLevel: 5,
      unit: 'units',
      supplier: invSupplier.trim() || 'Local Vendor',
      department: 'General Store',
    });
    setInvName('');
    setInvSupplier('');
  };

  const handleAddFoundation = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(fndAmount);
    if (!fndTitle.trim() || !Number.isFinite(numeric) || numeric < 0) return;
    addFoundationRecord({
      date: TODAY_ISO,
      recordType: fndType,
      title: fndTitle.trim(),
      beneficiarySummary: fndBeneficiary.trim() || 'Verified welfare beneficiary',
      amount: Math.round(numeric),
    });
    setFndTitle('');
    setFndBeneficiary('');
    setFndAmount('');
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('hr')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'hr' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Staff HR &amp; Payroll ({state.staff.length})
        </button>
        {state.config.enableFoundationModule && (
          <button
            type="button"
            onClick={() => setTab('welfare')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'welfare' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            A New Hope Welfare Foundation
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('campus')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'campus' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Visitors, Inventory, Library &amp; Transport
        </button>
      </div>

      {tab === 'hr' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1557C0]" /> Staff Directory, Attendance &amp; Payroll
              </h3>
              <p className="text-xs text-slate-500">Salary approval and payout remain human-authorized operations.</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Role &amp; Classes</th>
                  <th className="px-4 py-3">Today Attendance</th>
                  <th className="px-4 py-3 text-right">Net Monthly Salary</th>
                  <th className="px-4 py-3 text-right">Payroll &amp; Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.staff.map((st) => {
                  const netSalary = st.monthlyBasicSalary + st.monthlyAllowances - st.monthlyDeductions;
                  return (
                    <tr key={st.employeeId}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{st.fullName}</p>
                        <p className="text-xs text-slate-500 font-mono-tabular">{st.employeeId} · {st.qualification} · {st.phone}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <p className="font-medium">{st.designation}</p>
                        <p className="text-slate-500">{st.assignedClasses.join(', ') || st.department}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {(['present', 'absent', 'leave'] as const).map((status) => (
                            <button
                              key={status}
                              type="button"
                              disabled={!can('manage_staff_hr')}
                              onClick={() => updateStaffAttendanceOrPayroll(st.employeeId, { todayAttendance: status })}
                              className={`px-2 py-1 text-xs rounded border capitalize ${
                                st.todayAttendance === status
                                  ? 'bg-[#1557C0] text-white border-[#1557C0]'
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular font-semibold">{formatINR(netSalary)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {st.payrollStatus !== 'paid' && can('manage_staff_hr') && (
                            <button
                              type="button"
                              onClick={() =>
                                updateStaffAttendanceOrPayroll(st.employeeId, {
                                  payrollStatus: st.payrollStatus === 'pending' ? 'approved' : 'paid',
                                })
                              }
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
                            >
                              {st.payrollStatus === 'pending' ? 'Approve' : 'Mark Paid'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onPrint({ type: 'salary_slip', staff: st })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                          >
                            <Printer className="w-3.5 h-3.5" /> Slip
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'welfare' && (
        <div className="space-y-6">
          <div className="bg-sky-50/60 border border-sky-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <HeartHandshake className="w-5 h-5 text-[#1557C0]" /> A New Hope Welfare Foundation — Isolated Ledger
              </h3>
              <p className="text-xs text-slate-600">
                Strict financial and access separation from Aarav National Public School Tuition &amp; Operating Accounts. Only designated beneficiaries are recorded.
              </p>
            </div>
            <div className="flex gap-6 text-right font-mono-tabular">
              <div><p className="text-[11px] text-slate-500">Donations In</p><p className="text-sm font-bold text-emerald-700">{formatINR(foundationIn)}</p></div>
              <div><p className="text-[11px] text-slate-500">Aid Disbursed</p><p className="text-sm font-bold text-slate-800">{formatINR(foundationOut)}</p></div>
              <div><p className="text-[11px] text-slate-500">Welfare Balance</p><p className="text-sm font-bold text-[#1557C0]">{formatINR(foundationIn - foundationOut)}</p></div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <form onSubmit={handleAddFoundation} className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-2">Record Foundation Entry</h4>
              <select aria-label="Foundation entry type" value={fndType} onChange={(e) => setFndType(e.target.value as FoundationRecord['recordType'])} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                <option value="scholarship">Student Scholarship / Sponsorship</option>
                <option value="material_aid">Books / Uniforms / Material Aid</option>
                <option value="donation">Donor Contribution Received</option>
                <option value="welfare_event">Rural Welfare Activity</option>
              </select>
              <input type="text" aria-label="Welfare entry title" value={fndTitle} onChange={(e) => setFndTitle(e.target.value)} placeholder="Title (e.g. Winter Sweater Distribution)" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
              <input type="text" aria-label="Beneficiary summary" value={fndBeneficiary} onChange={(e) => setFndBeneficiary(e.target.value)} placeholder="Beneficiary / Donor Summary (minimal PII)" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input type="number" min={0} aria-label="Welfare amount" value={fndAmount} onChange={(e) => setFndAmount(e.target.value)} placeholder="Amount in INR *" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-tabular" required />
              <button type="submit" disabled={!can('manage_foundation')} className="w-full py-2.5 text-sm font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50">
                Save to Isolated Foundation Ledger
              </button>
            </form>

            <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              <div className="px-5 py-4"><h4 className="text-sm font-semibold text-slate-900">Welfare Utilization &amp; Sponsorship Log</h4></div>
              {state.foundationRecords.map((rec) => (
                <div key={rec.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-xs text-slate-500 font-mono-tabular">{rec.id} · {rec.date} · {rec.recordType.replace('_', ' ').toUpperCase()}</p>
                    <p className="text-sm font-semibold text-slate-900">{rec.title}</p>
                    <p className="text-xs text-slate-600">{rec.beneficiarySummary}{rec.itemsDistributed ? ` · ${rec.itemsDistributed}` : ''}</p>
                  </div>
                  <span className={`text-sm font-bold font-mono-tabular whitespace-nowrap ${rec.recordType === 'donation' ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {rec.recordType === 'donation' ? '+' : '-'}{formatINR(rec.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'campus' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Visitors & Child Pickup Security */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1557C0]" /> Visitor &amp; Campus Security Log
            </h3>
            <form onSubmit={handleLogVisitor} className="grid grid-cols-2 gap-2">
              <input type="text" aria-label="Visitor name" value={visName} onChange={(e) => setVisName(e.target.value)} placeholder="Visitor Name *" className="px-3 py-2 text-xs border border-slate-200 rounded-lg" required />
              <input type="tel" aria-label="Visitor phone" value={visPhone} onChange={(e) => setVisPhone(e.target.value)} placeholder="Phone" className="px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular" />
              <input type="text" aria-label="Visit purpose" value={visPurpose} onChange={(e) => setVisPurpose(e.target.value)} placeholder="Purpose *" className="px-3 py-2 text-xs border border-slate-200 rounded-lg" required />
              <input type="text" aria-label="Person visited" value={visPerson} onChange={(e) => setVisPerson(e.target.value)} placeholder="Person Visited" className="px-3 py-2 text-xs border border-slate-200 rounded-lg" />
              <button type="submit" disabled={!can('manage_visitors')} className="col-span-2 py-2 text-xs font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50">
                Log Campus Visitor Entry
              </button>
            </form>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
              {state.visitors.map((v) => (
                <div key={v.id} className="p-3 flex justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{v.visitorName} ({v.phone})</p>
                    <p className="text-slate-600">{v.purpose} · Meeting {v.personVisited}</p>
                  </div>
                  <span className="font-mono-tabular text-slate-500">{v.checkInTime}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Inventory & Assets */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-[#1557C0]" /> Inventory &amp; Asset Register
            </h3>
            <form onSubmit={handleAddInventory} className="grid grid-cols-2 gap-2">
              <input type="text" aria-label="Inventory item name" value={invName} onChange={(e) => setInvName(e.target.value)} placeholder="Item Name *" className="px-3 py-2 text-xs border border-slate-200 rounded-lg" required />
              <select aria-label="Inventory category" value={invCategory} onChange={(e) => setInvCategory(e.target.value as InventoryItem['category'])} className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white">
                <option value="stationery">Stationery</option>
                <option value="books">Books / Diaries</option>
                <option value="uniforms">Uniforms</option>
                <option value="furniture">Furniture</option>
                <option value="computers">Computers</option>
              </select>
              <input type="number" min={0} aria-label="Quantity" value={invQty} onChange={(e) => setInvQty(e.target.value)} placeholder="Qty" className="px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular" />
              <input type="text" aria-label="Supplier" value={invSupplier} onChange={(e) => setInvSupplier(e.target.value)} placeholder="Supplier" className="px-3 py-2 text-xs border border-slate-200 rounded-lg" />
              <button type="submit" disabled={!can('manage_inventory')} className="col-span-2 py-2 text-xs font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E] disabled:opacity-50">
                Add Stock / Asset
              </button>
            </form>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
              {state.inventory.map((it) => (
                <div key={it.id} className="p-3 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-900">{it.name}</p>
                    <p className="text-slate-500 capitalize">{it.category} · {it.supplier}</p>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <p className={it.quantity <= it.reorderLevel ? 'font-bold text-red-700' : 'font-semibold text-slate-900'}>
                      {it.quantity} {it.unit}
                    </p>
                    {it.quantity <= it.reorderLevel && <p className="text-[11px] text-red-700">Reorder Alert</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Optional Library Module */}
          {state.config.enableLibraryModule && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-[#1557C0]" /> Library Book Catalogue (Optional Module)
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
                {state.libraryBooks.map((b) => (
                  <div key={b.id} className="p-3 flex justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{b.title}</p>
                      <p className="text-slate-500 font-mono-tabular">ISBN {b.isbn} · {b.category}</p>
                    </div>
                    <div className="text-right font-mono-tabular">
                      <p className="font-semibold">{b.availableCopies}/{b.totalCopies} avail</p>
                      {b.issuedToStudentId && <p className="text-slate-500">Issued: {b.issuedToStudentId}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Optional Transport Module */}
          {state.config.enableTransportModule && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Bus className="w-4 h-4 text-[#1557C0]" /> School Transport Routes (Optional Module)
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
                {state.transportRoutes.map((rt) => (
                  <div key={rt.id} className="p-3 space-y-1">
                    <div className="flex justify-between">
                      <p className="font-semibold text-slate-900">{rt.routeName}</p>
                      <span className="font-mono-tabular font-semibold">{formatINR(rt.monthlyFee)}/mo</span>
                    </div>
                    <p className="text-slate-600">Vehicle: {rt.vehicleNo} · Driver: {rt.driverName} ({rt.driverPhone})</p>
                    <p className="text-slate-500">Stops: {rt.stops.join(' → ')} · Insurance valid till {rt.insuranceExpiry}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
