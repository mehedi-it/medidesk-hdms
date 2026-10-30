import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../lib/cache';
import type { BootstrapCache } from '../types';
import { PrintModal } from '../components/PrintModal';
import { CheckCircle2, Lock } from 'lucide-react';

interface ReferrerSummary {
  id: number;
  name: string;
  type: 'Doctor' | 'PC_Agent';
  mobile_no: string;
  organization: string;
  pathology_commission_pct: number;
  imaging_commission_pct: number;
  total_bills: number;
  total_gross: number;
  total_commission_earned: number;
  total_discount_deducted: number;
  paid_amount: number;
  unlocked_pending: number;
  locked_pending: number;
}

interface LedgerRow {
  id: number;
  referrer_name: string;
  referrer_type: string;
  invoice_no: string;
  patient_name: string;
  category: string;
  gross_amount: number;
  commission_pct: number;
  commission_amount: number;
  discount_deduction: number;
  net_commission: number;
  due_amount: number;
  payout_status: 'Pending' | 'Paid';
  voucher_no: string | null;
}

interface PayoutVoucher {
  voucher_no: string;
  referrer_name: string;
  referrer_type: string;
  entries_count: number;
  total_payout: number;
  paid_at: string;
}

export function CommissionsPage({ cache }: { cache: BootstrapCache }) {
  const [tab, setTab] = useState<'overview' | 'ledger'>('overview');
  const [referrers, setReferrers] = useState<ReferrerSummary[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [voucher, setVoucher] = useState<PayoutVoucher | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => {
    apiFetch<{ referrers: ReferrerSummary[] }>('/api/commissions/summary')
      .then((res) => setReferrers(res.referrers))
      .catch(() => {});
    apiFetch<{ ledger: LedgerRow[] }>('/api/commissions/ledger')
      .then((res) => setLedger(res.ledger))
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePayout = async (referrerId: number) => {
    setError(null);
    try {
      const res = await apiFetch<{ voucher: PayoutVoucher }>('/api/commissions/payout', {
        method: 'POST',
        body: JSON.stringify({ referrer_id: referrerId, shift_id: cache.activeShift?.id }),
      });
      setVoucher(res.voucher);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payout failed');
    }
  };

  const totalEarned = referrers.reduce((s, r) => s + r.total_commission_earned, 0);
  const totalUnlocked = referrers.reduce((s, r) => s + r.unlocked_pending, 0);
  const totalPaid = referrers.reduce((s, r) => s + r.paid_amount, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="text-label-md text-slate-500">Total Commission Earned</div>
          <div className="text-headline-xl text-on-surface mt-1">{formatBDT(totalEarned)}</div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="text-label-md text-slate-500">Unlocked Payable Now</div>
          <div className="text-headline-xl text-primary mt-1">{formatBDT(totalUnlocked)}</div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="text-label-md text-slate-500">Total Disbursed</div>
          <div className="text-headline-xl text-emerald-600 mt-1">{formatBDT(totalPaid)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200 rounded-lg p-1">
          <button
            onClick={() => setTab('overview')}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'overview' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Commission Overview &amp; Category Matrix
          </button>
          <button
            onClick={() => setTab('ledger')}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'ledger' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Detailed Commission Ledger
          </button>
        </div>

        {error && <span className="text-body-sm text-red-600 font-medium">{error}</span>}
      </div>

      {tab === 'overview' ? (
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-label-md text-slate-500">
                <th className="py-2 pr-3">Referrer / PC Name</th>
                <th className="py-2 pr-3">Category Commission %</th>
                <th className="py-2 pr-3 text-right">Bills</th>
                <th className="py-2 pr-3 text-right">Discount Deducted</th>
                <th className="py-2 pr-3 text-right">Locked (Due&gt;0)</th>
                <th className="py-2 pr-3 text-right">Unlocked Payable</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-body-sm">
              {referrers.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-on-surface">{r.name}</div>
                    <div className="text-label-sm text-slate-500">
                      {r.type === 'PC_Agent' ? 'PC Agent' : 'Referring Doctor'} · {r.organization}
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="px-2 py-0.5 rounded bg-primary-light text-primary text-label-sm font-medium mr-1">
                      Path {r.pathology_commission_pct}%
                    </span>
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-700 text-label-sm font-medium">
                      Img {r.imaging_commission_pct}%
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-right">{r.total_bills}</td>
                  <td className="py-3 pr-3 text-right text-amber-700">-{formatBDT(r.total_discount_deducted)}</td>
                  <td className="py-3 pr-3 text-right text-slate-500">{formatBDT(r.locked_pending)}</td>
                  <td className="py-3 pr-3 text-right font-bold text-primary">{formatBDT(r.unlocked_pending)}</td>
                  <td className="py-3 text-right">
                    <button
                      disabled={r.unlocked_pending <= 0}
                      onClick={() => handlePayout(r.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-white text-label-sm font-semibold hover:bg-primary-dark transition-colors disabled:opacity-40 shadow-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Disburse Voucher
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-label-md text-slate-500">
                <th className="py-2 pr-3">Invoice</th>
                <th className="py-2 pr-3">Referrer / PC</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3 text-right">Gross</th>
                <th className="py-2 pr-3 text-right">Deduction</th>
                <th className="py-2 pr-3 text-right">Net Comm.</th>
                <th className="py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-body-sm">
              {ledger.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-mono text-xs">{row.invoice_no}</div>
                    <div className="text-label-sm text-slate-500">{row.patient_name}</div>
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{row.referrer_name}</td>
                  <td className="py-2.5 pr-3">
                    {row.category} ({row.commission_pct}%)
                  </td>
                  <td className="py-2.5 pr-3 text-right">{formatBDT(row.gross_amount)}</td>
                  <td className="py-2.5 pr-3 text-right text-amber-700">-{formatBDT(row.discount_deduction)}</td>
                  <td className="py-2.5 pr-3 text-right font-semibold">{formatBDT(row.net_commission)}</td>
                  <td className="py-2.5 text-right">
                    {row.payout_status === 'Paid' ? (
                      <span className="px-2 py-0.5 rounded-full text-label-sm bg-emerald-50 text-emerald-700">
                        Paid ({row.voucher_no})
                      </span>
                    ) : row.due_amount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-sm bg-red-50 text-red-700">
                        <Lock className="w-3 h-3" />
                        Locked (Due {formatBDT(row.due_amount)})
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-label-sm bg-primary-light text-primary border border-primary-border font-medium">
                        Unlocked
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PrintModal
        open={Boolean(voucher)}
        title="Commission Payout Voucher"
        onClose={() => setVoucher(null)}
        widthClass="max-w-lg"
        paperClass="print-a5"
      >
        {voucher && (
          <div className="space-y-4 text-sm">
            <div className="text-center border-b-2 border-slate-800 pb-3">
              <div className="font-bold text-base text-primary-dark">MEDIDESK HDMS — COMMISSION PAYOUT VOUCHER</div>
              <div className="font-semibold text-sm mt-0.5">REFERRAL / PC COMMISSION SETTLEMENT</div>
              <div className="text-xs font-mono text-slate-500 mt-0.5">
                {voucher.voucher_no} · Paid: {voucher.paid_at} · mehediit.com
              </div>
            </div>
            <div className="space-y-2 border border-slate-200 rounded-lg p-3">
              <div className="flex justify-between">
                <span>Payee Name:</span>
                <strong>
                  {voucher.referrer_name} ({voucher.referrer_type})
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Invoices Settled:</span>
                <span>{voucher.entries_count}</span>
              </div>
              <div className="flex justify-between font-bold text-base border-t border-slate-300 pt-2">
                <span>Net Cash Disbursed:</span>
                <span>{formatBDT(voucher.total_payout)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-8 pt-10 text-xs text-center">
              <div className="border-t border-slate-400 pt-1.5">
                <div className="font-semibold">Cashier / Accounts Signature</div>
              </div>
              <div className="border-t border-slate-400 pt-1.5">
                <div className="font-semibold">Referrer / PC Receiver Signature</div>
              </div>
            </div>
          </div>
        )}
      </PrintModal>
    </div>
  );
}

