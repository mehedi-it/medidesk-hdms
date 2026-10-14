import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../lib/cache';
import type { RoutePath } from '../types';

interface DashboardData {
  kpis: {
    diagnosticCollection: number;
    diagnosticDue: number;
    invoiceCount: number;
    doctorSerialCount: number;
    doctorCheckedIn: number;
    pharmacySales: number;
    pharmacySaleCount: number;
    pendingLabReports: number;
    awaitingSample: number;
  };
  activeQueue: Array<{
    id: number;
    serial_no: string;
    visit_type: string;
    queue_status: string;
    fee_amount: number;
    patient_name: string;
    patient_id: string;
    doctor_name: string;
    room_no: string;
  }>;
  expiryAlerts: Array<{
    id: number;
    batch_no: string;
    expiry_date: string;
    qty_available: number;
    brand_name: string;
    strength: string;
  }>;
  lowStockAlerts: Array<{
    id: number;
    brand_name: string;
    strength: string;
    reorder_level: number;
    total_stock: number;
  }>;
  recentInvoices: Array<{
    id: number;
    invoice_no: string;
    net_payable: number;
    paid_amount: number;
    due_amount: number;
    payment_method: string;
    patient_name: string;
  }>;
}

export function DashboardPage({ onNavigate }: { onNavigate: (path: RoutePath) => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<DashboardData>('/api/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="text-body-md text-slate-500 p-4">Loading dashboard metrics...</div>;
  }

  return (
    <div className="space-y-6">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-purple-100/80 p-5 rounded-2xl shadow-subtle flex items-center justify-between">
          <div>
            <div className="text-label-md text-slate-500 uppercase tracking-wider font-medium">Diagnostic Collection</div>
            <div className="text-headline-xl text-on-surface mt-1 font-bold">{formatBDT(data.kpis.diagnosticCollection)}</div>
            <div className="text-body-sm text-emerald-600 font-medium mt-1">
              {data.kpis.invoiceCount} bills · Due {formatBDT(data.kpis.diagnosticDue)}
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-primary-light text-primary flex items-center justify-center">
            <span className="material-symbols-outlined">payments</span>
          </div>
        </div>

        <div className="bg-white border border-purple-100/80 p-5 rounded-2xl shadow-subtle flex items-center justify-between">
          <div>
            <div className="text-label-md text-slate-500 uppercase tracking-wider font-medium">Doctor Serial Count</div>
            <div className="text-headline-xl text-on-surface mt-1 font-bold">{data.kpis.doctorSerialCount}</div>
            <div className="text-body-sm text-primary font-medium mt-1">
              {data.kpis.doctorCheckedIn} checked-in / completed
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-primary-dark flex items-center justify-center">
            <span className="material-symbols-outlined">group</span>
          </div>
        </div>

        <div className="bg-white border border-purple-100/80 p-5 rounded-2xl shadow-subtle flex items-center justify-between">
          <div>
            <div className="text-label-md text-slate-500 uppercase tracking-wider font-medium">Pharmacy Sales</div>
            <div className="text-headline-xl text-on-surface mt-1 font-bold">{formatBDT(data.kpis.pharmacySales)}</div>
            <div className="text-body-sm text-emerald-600 font-medium mt-1">
              {data.kpis.pharmacySaleCount} POS receipts
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <span className="material-symbols-outlined">local_pharmacy</span>
          </div>
        </div>

        <div className="bg-white border border-purple-100/80 p-5 rounded-2xl shadow-subtle flex items-center justify-between">
          <div>
            <div className="text-label-md text-slate-500 uppercase tracking-wider font-medium">Pending Lab Reports</div>
            <div className="text-headline-xl text-on-surface mt-1 font-bold">{data.kpis.pendingLabReports}</div>
            <div className="text-body-sm text-amber-600 font-medium mt-1">
              {data.kpis.awaitingSample} awaiting sample
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <span className="material-symbols-outlined">biotech</span>
          </div>
        </div>
      </div>

      {/* 2-Column Spacious Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Quick Actions + Pharmacy Alerts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-purple-100/80 p-5 rounded-2xl shadow-subtle">
            <h2 className="text-headline-md text-on-surface mb-4 font-bold">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => onNavigate('/billing')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-surface-container-low hover:bg-primary-light border border-transparent hover:border-primary-border transition-all"
              >
                <div className="w-11 h-11 rounded-full bg-primary text-white flex items-center justify-center mb-2 shadow-xs">
                  <span className="material-symbols-outlined">receipt_long</span>
                </div>
                <span className="text-body-sm font-medium">New Test Bill (F1)</span>
              </button>

              <button
                onClick={() => onNavigate('/doctors')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-surface-container-low hover:bg-purple-50 border border-transparent hover:border-purple-200 transition-all"
              >
                <div className="w-11 h-11 rounded-full bg-primary-dark text-white flex items-center justify-center mb-2 shadow-xs">
                  <span className="material-symbols-outlined">calendar_add_on</span>
                </div>
                <span className="text-body-sm font-medium">Book Serial (F2)</span>
              </button>

              <button
                onClick={() => onNavigate('/accounts')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-surface-container-low hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition-all"
              >
                <div className="w-11 h-11 rounded-full bg-tertiary-container text-white flex items-center justify-center mb-2 shadow-xs">
                  <span className="material-symbols-outlined">account_balance_wallet</span>
                </div>
                <span className="text-body-sm font-medium">Collect Due (F5)</span>
              </button>

              <button
                onClick={() => onNavigate('/lab')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-surface-container-low hover:bg-primary-light border border-transparent hover:border-primary-border transition-all"
              >
                <div className="w-11 h-11 rounded-full bg-primary text-white flex items-center justify-center mb-2 shadow-xs">
                  <span className="material-symbols-outlined">print</span>
                </div>
                <span className="text-body-sm font-medium">Lab Reports (F3)</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-purple-100/80 p-5 rounded-2xl shadow-subtle">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-headline-md text-on-surface font-bold">Pharmacy Alerts (60-Day Expiry)</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-label-sm font-semibold border border-amber-200">
                {data.expiryAlerts.length} Expiring
              </span>
            </div>
            <div className="space-y-2">
              {data.expiryAlerts.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50/60 border border-amber-100 text-body-sm"
                >
                  <div>
                    <div className="font-medium text-on-surface">
                      {item.brand_name} <span className="text-slate-500">{item.strength}</span>
                    </div>
                    <div className="text-label-sm text-slate-500">
                      Batch {item.batch_no} · Exp: {item.expiry_date}
                    </div>
                  </div>
                  <span className="font-semibold text-amber-700">{item.qty_available} pcs</span>
                </div>
              ))}
              {data.expiryAlerts.length === 0 && (
                <p className="text-body-sm text-slate-500">No batches expiring within 60 days.</p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Visiting Doctors Live Queue & Recent Invoices */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-purple-100/80 p-5 rounded-2xl shadow-subtle">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-headline-md text-on-surface font-bold">Visiting Doctors Live Queue</h2>
              <button
                onClick={() => onNavigate('/doctors')}
                className="text-body-sm text-primary font-semibold hover:underline"
              >
                Manage All Serials →
              </button>
            </div>
            <div className="overflow-x-auto -mx-2 px-2 sm:mx-0 sm:px-0">
              <table className="w-full text-left border-collapse min-w-[500px]">
                <thead>
                  <tr className="border-b border-slate-200 text-label-md text-slate-500">
                    <th className="py-2 pr-3">Serial</th>
                    <th className="py-2 pr-3">Patient</th>
                    <th className="py-2 pr-3">Doctor &amp; Room</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-body-sm">
                  {data.activeQueue.map((q) => (
                    <tr key={q.id}>
                      <td className="py-2.5 pr-3 font-semibold text-primary">{q.serial_no}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-on-surface">{q.patient_name}</div>
                        <div className="text-label-sm text-slate-500">{q.patient_id}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div>{q.doctor_name}</div>
                        <div className="text-label-sm text-slate-500">{q.room_no}</div>
                      </td>
                      <td className="py-2.5 pr-3">{q.visit_type}</td>
                      <td className="py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-label-sm font-medium ${
                            q.queue_status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : q.queue_status === 'Checked_In'
                                ? 'bg-primary-light text-primary border border-primary-border'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {q.queue_status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {data.activeQueue.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-slate-400">
                        No patient serials currently in the chamber queue.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-purple-100/80 p-5 rounded-2xl shadow-subtle">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-headline-md text-on-surface font-bold">Recent Diagnostic Bills</h2>
              <button
                onClick={() => onNavigate('/billing')}
                className="text-body-sm text-primary font-semibold hover:underline"
              >
                Open Billing →
              </button>
            </div>
            <div className="overflow-x-auto -mx-2 px-2 sm:mx-0 sm:px-0">
              <table className="w-full text-left border-collapse min-w-[500px]">
                <thead>
                  <tr className="border-b border-slate-200 text-label-md text-slate-500">
                    <th className="py-2 pr-3">Invoice</th>
                    <th className="py-2 pr-3">Patient</th>
                    <th className="py-2 pr-3">Method</th>
                    <th className="py-2 pr-3 text-right">Net</th>
                    <th className="py-2 text-right">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-body-sm">
                  {data.recentInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs">{inv.invoice_no}</td>
                      <td className="py-2.5 pr-3 font-medium">{inv.patient_name}</td>
                      <td className="py-2.5 pr-3">{inv.payment_method}</td>
                      <td className="py-2.5 pr-3 text-right font-medium">{formatBDT(inv.net_payable)}</td>
                      <td className="py-2.5 text-right">
                        {inv.due_amount > 0 ? (
                          <span className="text-red-600 font-semibold">{formatBDT(inv.due_amount)}</span>
                        ) : (
                          <span className="text-emerald-600 font-medium">Paid</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {data.recentInvoices.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-slate-400">
                        No recent invoices yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
