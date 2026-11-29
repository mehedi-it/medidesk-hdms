import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../lib/cache';
import { PrintModal } from '../components/PrintModal';
import { OfflineBackupCard } from '../components/OfflineBackupCard';
import { CheckCircle2, Printer, Search } from 'lucide-react';

interface AccountsSummary {
  shift: {
    id: number;
    shift_name: string;
    shift_date: string;
    opening_cash: number;
    status: string;
    user_name: string;
  } | null;
  breakdown: {
    openingCash: number;
    newBills: number;
    dueCollections: number;
    doctorFees: number;
    pharmacySales: number;
    doctorPayouts: number;
    pcCommissions: number;
    refunds: number;
    pettyExpenses: number;
    totalCashIn: number;
    totalCashOut: number;
    netHandover: number;
  };
  ledger: Array<{
    id: number;
    direction: 'Cash_In' | 'Cash_Out';
    category: string;
    reference_id: string;
    amount: number;
    payment_method: string;
    description: string;
    staff_name: string;
    created_at: string;
  }>;
  dueInvoices: Array<{
    id: number;
    invoice_no: string;
    barcode: string;
    patient_name: string;
    mobile_no: string;
    net_payable: number;
    paid_amount: number;
    due_amount: number;
  }>;
}

export function AccountsPage() {
  const [tab, setTab] = useState<'handover' | 'due'>('handover');
  const [data, setData] = useState<AccountsSummary | null>(null);
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseAmt, setExpenseAmt] = useState('');
  const [closingCash, setClosingCash] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scannedInvoice, setScannedInvoice] = useState<AccountsSummary['dueInvoices'][number] | null>(null);
  const [showHandoverPrint, setShowHandoverPrint] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadSummary = () => {
    apiFetch<AccountsSummary>('/api/accounts/summary')
      .then((res) => {
        setData(res);
        setClosingCash(String(res.breakdown.netHandover));
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadSummary();
  }, []);

  const handleAddExpense = async () => {
    if (!expenseDesc.trim() || !expenseAmt) return;
    await apiFetch('/api/accounts/expense', {
      method: 'POST',
      body: JSON.stringify({
        shift_id: data?.shift?.id,
        description: expenseDesc,
        amount: Number(expenseAmt),
      }),
    });
    setExpenseDesc('');
    setExpenseAmt('');
    setMsg('Petty expense recorded.');
    loadSummary();
  };

  const handleHandover = async () => {
    if (!data?.shift) return;
    const res = await apiFetch<{ variance: number }>('/api/accounts/handover', {
      method: 'POST',
      body: JSON.stringify({
        shift_id: data.shift.id,
        closing_cash: Number(closingCash || data.breakdown.netHandover),
        expected_cash: data.breakdown.netHandover,
        handover_notes: handoverNotes,
      }),
    });
    setMsg(`Shift handed over! Variance: ${formatBDT(res.variance)}`);
    loadSummary();
  };

  const handleBarcodeLookup = async () => {
    if (!barcodeInput.trim()) return;
    try {
      const res = await apiFetch<{ invoice: AccountsSummary['dueInvoices'][number] }>(
        `/api/invoices/by-barcode/${encodeURIComponent(barcodeInput.trim())}`
      );
      setScannedInvoice(res.invoice);
    } catch {
      setMsg('Invoice barcode not found.');
    }
  };

  const handleCollectDue = async (invoiceId: number, amount: number) => {
    await apiFetch(`/api/invoices/${invoiceId}/collect-due`, {
      method: 'POST',
      body: JSON.stringify({ amount, payment_method: 'Cash', shift_id: data?.shift?.id }),
    });
    setScannedInvoice(null);
    setBarcodeInput('');
    setMsg(`Collected due ${formatBDT(amount)} cleanly.`);
    loadSummary();
  };

  if (!data) {
    return (
      <div className="space-y-5">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 text-sm text-[#475569]">
          {typeof navigator !== 'undefined' && !navigator.onLine
            ? 'Offline mode: shift summary from server is unavailable, but local IndexedDB backup & restore remain active.'
            : 'Loading shift accounts...'}
        </div>
        <OfflineBackupCard />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200 rounded-lg p-1">
          <button
            onClick={() => setTab('handover')}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'handover' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Shift Cash Handover Summary
          </button>
          <button
            onClick={() => setTab('due')}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'due' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Due Barcode Scanner &amp; Collection ({data.dueInvoices.length})
          </button>
        </div>

        {msg && (
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-label-sm font-medium border border-emerald-200">
            {msg}
          </span>
        )}
      </div>

      {tab === 'handover' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Cash In vs Cash Out Breakdown */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3 text-body-sm">
              <h2 className="text-headline-md">
                Shift Reconciliation ({data.shift?.shift_name} · {data.shift?.shift_date})
              </h2>
              <div className="space-y-1.5 pt-2">
                <div className="flex justify-between">
                  <span className="text-slate-600">Opening Cash</span>
                  <span className="font-medium">{formatBDT(data.breakdown.openingCash)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>+ Diagnostic New Bills</span>
                  <span>{formatBDT(data.breakdown.newBills)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>+ Due Collections</span>
                  <span>{formatBDT(data.breakdown.dueCollections)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>+ Doctor Chamber Fees</span>
                  <span>{formatBDT(data.breakdown.doctorFees)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>+ Pharmacy POS Sales</span>
                  <span>{formatBDT(data.breakdown.pharmacySales)}</span>
                </div>
                <div className="flex justify-between text-red-600 pt-1 border-t border-slate-100">
                  <span>- Doctor Payouts</span>
                  <span>{formatBDT(data.breakdown.doctorPayouts)}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>- PC / Referrer Commissions</span>
                  <span>{formatBDT(data.breakdown.pcCommissions)}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>- Petty Expenses &amp; Refunds</span>
                  <span>{formatBDT(data.breakdown.pettyExpenses + data.breakdown.refunds)}</span>
                </div>
                <div className="flex justify-between text-body-lg font-bold pt-2 border-t border-slate-200">
                  <span>Net Shift Cash Handover</span>
                  <span className="text-primary">{formatBDT(data.breakdown.netHandover)}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value={closingCash}
                    onChange={(e) => setClosingCash(e.target.value)}
                    placeholder="Actual Cash Count"
                    className="px-3 py-1.5 rounded border border-slate-200"
                  />
                  <input
                    type="text"
                    value={handoverNotes}
                    onChange={(e) => setHandoverNotes(e.target.value)}
                    placeholder="Handover notes..."
                    className="px-3 py-1.5 rounded border border-slate-200"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleHandover}
                    className="flex-1 py-2 rounded-md bg-primary text-white font-semibold hover:bg-primary-dark transition-colors shadow-xs"
                  >
                    Submit Shift Cash Handover
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHandoverPrint(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white text-body-sm font-medium hover:bg-slate-50"
                  >
                    <Printer className="w-4 h-4" />
                    Print Slip
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3">
              <h3 className="text-headline-md">Record Petty Expense</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={expenseDesc}
                  onChange={(e) => setExpenseDesc(e.target.value)}
                  placeholder="Particulars (e.g. Tea/Snacks, Stationery)"
                  className="flex-1 px-3 py-1.5 rounded border border-slate-200 text-body-sm"
                />
                <input
                  type="number"
                  value={expenseAmt}
                  onChange={(e) => setExpenseAmt(e.target.value)}
                  placeholder="৳"
                  className="w-24 px-3 py-1.5 rounded border border-slate-200 text-body-sm"
                />
                <button
                  type="button"
                  onClick={handleAddExpense}
                  className="px-3.5 py-1.5 rounded bg-slate-800 text-white text-body-sm font-medium"
                >
                  Save
                </button>
              </div>
            </div>
          </div>

          {/* Right: Transaction Audit Ledger */}
          <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-5">
            <h2 className="text-headline-md mb-3">Transaction Audit Ledger</h2>
            <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-slate-200 text-label-md text-slate-500">
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Particulars</th>
                    <th className="py-2 pr-3">Method</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-body-sm">
                  {data.ledger.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-label-sm font-medium ${
                            row.direction === 'Cash_In'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {row.category.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium">{row.description}</div>
                        <div className="text-label-sm text-slate-500">{row.created_at}</div>
                      </td>
                      <td className="py-2.5 pr-3">{row.payment_method}</td>
                      <td
                        className={`py-2.5 text-right font-semibold ${
                          row.direction === 'Cash_In' ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {row.direction === 'Cash_In' ? '+' : '-'}
                        {formatBDT(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Tab B: Due Barcode Scanner & Collection */
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleBarcodeLookup()}
                placeholder="Scan Invoice Barcode or INV-... to collect due"
                className="w-full pl-9 pr-3 py-2 rounded-md border border-slate-200 text-body-sm"
              />
            </div>
            <button
              type="button"
              onClick={handleBarcodeLookup}
              className="px-4 py-2 rounded-md bg-primary text-white text-body-sm font-semibold hover:bg-primary-dark transition-colors shadow-xs"
            >
              Lookup Barcode
            </button>
          </div>

          {scannedInvoice && (
            <div className="p-4 rounded-xl bg-primary-light border border-primary-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-on-surface">
                  {scannedInvoice.patient_name} — {scannedInvoice.invoice_no}
                </div>
                <div className="text-body-sm text-slate-600">
                  Net: {formatBDT(scannedInvoice.net_payable)} · Paid: {formatBDT(scannedInvoice.paid_amount)} ·{' '}
                  <strong className="text-red-600">Due: {formatBDT(scannedInvoice.due_amount)}</strong>
                </div>
              </div>
              {scannedInvoice.due_amount > 0 && (
                <button
                  onClick={() => handleCollectDue(scannedInvoice.id, scannedInvoice.due_amount)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-emerald-600 text-white text-body-sm font-semibold hover:bg-emerald-700 transition-colors shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Collect Full Due ({formatBDT(scannedInvoice.due_amount)})
                </button>
              )}
            </div>
          )}

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-label-md text-slate-500">
                <th className="py-2 pr-3">Invoice / Barcode</th>
                <th className="py-2 pr-3">Patient</th>
                <th className="py-2 pr-3 text-right">Net</th>
                <th className="py-2 pr-3 text-right">Due</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-body-sm">
              {data.dueInvoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-mono text-xs">{inv.invoice_no}</div>
                    <div className="text-label-sm text-slate-500">{inv.barcode}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="font-medium">{inv.patient_name}</div>
                    <div className="text-label-sm text-slate-500">{inv.mobile_no}</div>
                  </td>
                  <td className="py-2.5 pr-3 text-right">{formatBDT(inv.net_payable)}</td>
                  <td className="py-2.5 pr-3 text-right font-bold text-red-600">{formatBDT(inv.due_amount)}</td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() => handleCollectDue(inv.id, inv.due_amount)}
                      className="px-3 py-1 rounded bg-primary text-white text-label-sm font-semibold hover:bg-primary-dark transition-colors shadow-xs"
                    >
                      Collect Due
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Printable Shift Closing Handover Slip */}
      <PrintModal
        open={showHandoverPrint}
        title="Shift Closing Cash Handover Slip"
        onClose={() => setShowHandoverPrint(false)}
        widthClass="max-w-lg"
        paperClass="print-a5"
      >
        <div className="space-y-4 text-sm">
          <div className="text-center border-b-2 border-slate-800 pb-3">
            <div className="font-bold text-base text-primary-dark">MEDIDESK HDMS — CASH RECONCILIATION</div>
            <div className="font-semibold text-sm mt-0.5">SHIFT CLOSING CASH HANDOVER SLIP</div>
            <div className="text-xs text-slate-600">
              {data.shift?.shift_name} Shift · Date: {data.shift?.shift_date} · Staff: {data.shift?.user_name} · mehediit.com
            </div>
          </div>

          <div className="space-y-1.5 text-xs border border-slate-200 rounded-lg p-3">
            <div className="flex justify-between">
              <span>Opening Cash Float:</span>
              <span className="font-medium">{formatBDT(data.breakdown.openingCash)}</span>
            </div>
            <div className="flex justify-between">
              <span>+ Diagnostic New Bills:</span>
              <span>{formatBDT(data.breakdown.newBills)}</span>
            </div>
            <div className="flex justify-between">
              <span>+ Due Collections:</span>
              <span>{formatBDT(data.breakdown.dueCollections)}</span>
            </div>
            <div className="flex justify-between">
              <span>+ Doctor Chamber Fees:</span>
              <span>{formatBDT(data.breakdown.doctorFees)}</span>
            </div>
            <div className="flex justify-between">
              <span>+ Pharmacy POS Sales:</span>
              <span>{formatBDT(data.breakdown.pharmacySales)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1">
              <span>- Doctor Payouts:</span>
              <span>-{formatBDT(data.breakdown.doctorPayouts)}</span>
            </div>
            <div className="flex justify-between">
              <span>- PC / Referrer Commissions:</span>
              <span>-{formatBDT(data.breakdown.pcCommissions)}</span>
            </div>
            <div className="flex justify-between">
              <span>- Petty Expenses &amp; Refunds:</span>
              <span>-{formatBDT(data.breakdown.pettyExpenses + data.breakdown.refunds)}</span>
            </div>
            <div className="flex justify-between font-bold text-sm border-t border-slate-300 pt-2">
              <span>Expected Net Cash Handover:</span>
              <span>{formatBDT(data.breakdown.netHandover)}</span>
            </div>
            <div className="flex justify-between">
              <span>Actual Cash Counted:</span>
              <span className="font-semibold">{formatBDT(Number(closingCash || data.breakdown.netHandover))}</span>
            </div>
            <div className="flex justify-between">
              <span>Variance:</span>
              <span>
                {formatBDT(Number(closingCash || data.breakdown.netHandover) - data.breakdown.netHandover)}
              </span>
            </div>
            {handoverNotes && (
              <div className="pt-1 text-slate-600">
                <strong>Notes:</strong> {handoverNotes}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-8 pt-10 text-xs text-center">
            <div className="border-t border-slate-400 pt-1.5">
              <div className="font-semibold">Receptionist / Cashier Signature</div>
            </div>
            <div className="border-t border-slate-400 pt-1.5">
              <div className="font-semibold">Manager / Admin Signature</div>
            </div>
          </div>
        </div>
      </PrintModal>
      <OfflineBackupCard />
    </div>
  );
}

