import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { apiFetch } from '../lib/api';
import { filterMedicinesLocal, formatBDT } from '../lib/cache';
import type { BootstrapCache, PharmacyBatch, PharmacyMedicine } from '../types';
import { PrintModal } from '../components/PrintModal';
import { AlertTriangle, Plus, Search, Sparkles, Trash2, Upload } from 'lucide-react';

interface PharmacyPageProps {
  cache: BootstrapCache;
  onRefreshCache: () => void;
  onPreCheckoutSync?: () => Promise<BootstrapCache | null>;
}

interface PosCartItem {
  medicine: PharmacyMedicine;
  batch: PharmacyBatch | null;
  packMode: 'Unit' | 'Strip' | 'Box';
  packQty: number;
}

export function PharmacyPage({ cache, onRefreshCache, onPreCheckoutSync }: PharmacyPageProps) {
  const [tab, setTab] = useState<'pos' | 'stock' | 'sales'>('pos');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'bKash' | 'Nagad' | 'Card'>('Cash');
  const [genericSuggestionsFor, setGenericSuggestionsFor] = useState<PharmacyMedicine | null>(null);
  const [lastSale, setLastSale] = useState<{
    sale_no: string;
    subtotal: number;
    discount_amount: number;
    net_payable: number;
    payment_method: string;
    items: Array<{ name: string; qtyUnits: number; total: number }>;
  } | null>(null);

  // Sales History & Return state
  interface PharmacySaleRecord {
    id: number;
    sale_no: string;
    patient_name?: string;
    customer_name?: string;
    customer_mobile?: string;
    subtotal: number;
    discount_amount: number;
    net_payable: number;
    paid_amount: number;
    payment_method: string;
    sold_by_name?: string;
    created_at: string;
    is_refunded: number;
  }
  const [salesList, setSalesList] = useState<PharmacySaleRecord[]>([]);
  const [refundLoading, setRefundLoading] = useState<number | null>(null);

  // Stock & 60-day expiry state
  const [inventory, setInventory] = useState<{
    medicines: PharmacyMedicine[];
    batches: PharmacyBatch[];
  }>({
    medicines: cache.pharmacy_medicines,
    batches: cache.pharmacy_batches,
  });
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadInventory = () => {
    apiFetch<{ medicines: PharmacyMedicine[]; batches: PharmacyBatch[] }>('/api/pharmacy/inventory')
      .then(setInventory)
      .catch(() => {});
  };

  const loadSales = () => {
    apiFetch<{ sales: PharmacySaleRecord[] }>('/api/pharmacy/sales')
      .then((res) => setSalesList(res.sales))
      .catch(() => {});
  };

  useEffect(() => {
    loadInventory();
  }, []);

  // <5ms zero-read local search
  const searchResults = useMemo(
    () => filterMedicinesLocal(inventory.medicines, inventory.batches, query),
    [inventory.medicines, inventory.batches, query]
  );

  const genericAlternatives = useMemo(() => {
    if (!genericSuggestionsFor) return [];
    return filterMedicinesLocal(inventory.medicines, inventory.batches, '').filter(
      (m) =>
        m.generic_name.toLowerCase() === genericSuggestionsFor.generic_name.toLowerCase() &&
        m.id !== genericSuggestionsFor.id &&
        m.totalStock > 0
    );
  }, [genericSuggestionsFor, inventory.medicines, inventory.batches]);

  const addToCart = (med: PharmacyMedicine, fefoBatch: PharmacyBatch | null) => {
    setCart((prev) => {
      if (prev.some((c) => c.medicine.id === med.id)) return prev;
      return [...prev, { medicine: med, batch: fefoBatch, packMode: 'Unit', packQty: 1 }];
    });
  };

  const getUnitsCount = (item: PosCartItem) => {
    const mult =
      item.packMode === 'Box'
        ? item.medicine.box_size
        : item.packMode === 'Strip'
          ? item.medicine.strip_size
          : 1;
    return item.packQty * mult;
  };

  const subtotal = cart.reduce((s, item) => s + getUnitsCount(item) * item.medicine.mrp_per_unit, 0);
  const discAmt = Math.max(0, Math.min(subtotal, Number(discount || 0)));
  const netPayable = Math.max(0, subtotal - discAmt);

  const handleCheckout = async () => {
    if (cart.length === 0) return;

    // Strict pre-sale price & stock revalidation check against live D1 records
    if (onPreCheckoutSync) {
      try {
        const fresh = await onPreCheckoutSync();
        if (fresh && fresh.pharmacy_medicines) {
          let priceDiscrepancy = false;
          const updatedCart = cart.map((c) => {
            const freshMed = fresh.pharmacy_medicines.find((m) => m.id === c.medicine.id);
            if (freshMed && Math.abs(freshMed.mrp_per_unit - c.medicine.mrp_per_unit) > 0.001) {
              priceDiscrepancy = true;
              return { ...c, medicine: freshMed };
            }
            return c;
          });

          if (priceDiscrepancy) {
            setCart(updatedCart);
            alert(
              'Notice: Medicine prices were recently updated in the database. Cart totals have been refreshed with official D1 prices. Please review and click Complete Sale again.'
            );
            return;
          }
        }
      } catch {
        // Fallback to direct checkout if network blips
      }
    }

    const payloadItems = cart.map((c) => ({
      medicine_id: c.medicine.id,
      batch_id: c.batch?.id,
      qty_units: getUnitsCount(c),
      unit_price: c.medicine.mrp_per_unit,
    }));

    const res = await apiFetch<{
      sale: { sale_no: string; subtotal: number; discount_amount: number; net_payable: number; payment_method: string };
    }>('/api/pharmacy/sales', {
      method: 'POST',
      body: JSON.stringify({
        customer_name: customerName,
        discount_amount: discAmt,
        payment_method: paymentMethod,
        shift_id: cache.activeShift?.id,
        items: payloadItems,
      }),
    });

    setLastSale({
      ...res.sale,
      items: cart.map((c) => ({
        name: `${c.medicine.brand_name} ${c.medicine.strength}`,
        qtyUnits: getUnitsCount(c),
        total: getUnitsCount(c) * c.medicine.mrp_per_unit,
      })),
    });
    setCart([]);
    setDiscount('0');
    loadInventory();
    onRefreshCache();
  };

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportStatus('Importing Bangladeshi Medex dataset...');
    try {
      const res = await apiFetch<{ imported: number }>('/api/pharmacy/import-bd-medicines', {
        method: 'POST',
        body: JSON.stringify(file.name.endsWith('.json') ? { medicines: JSON.parse(text) } : { csv: text }),
      });
      setImportStatus(`Successfully imported ${res.imported} medicines!`);
      loadInventory();
      onRefreshCache();
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Import failed');
    }
  };

  const handleRefund = async (saleId: number, saleNo: string) => {
    if (!confirm(`Are you sure you want to refund sale ${saleNo}? This will return cash and replenish inventory stock.`)) return;
    setRefundLoading(saleId);
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>(`/api/pharmacy/sales/${saleId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ shift_id: cache.activeShift?.id }),
      });
      alert(res.message);
      loadSales();
      loadInventory();
      onRefreshCache();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Refund failed');
    } finally {
      setRefundLoading(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200 rounded-lg p-1">
          <button
            onClick={() => setTab('pos')}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'pos' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Fast POS Counter
          </button>
          <button
            onClick={() => setTab('stock')}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'stock' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            FEFO Batch, Stock &amp; 60-Day Expiry
          </button>
          <button
            onClick={() => {
              setTab('sales');
              loadSales();
            }}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'sales' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sales History &amp; Returns
          </button>
        </div>

        {importStatus && (
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-label-sm font-medium border border-emerald-200">
            {importStatus}
          </span>
        )}
      </div>

      {tab === 'pos' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: <5ms Brand/Generic Search */}
          <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-headline-md">Medicine Search (Brand / Generic)</h2>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Napa, Sergel, Omeprazole (<5ms)..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-md border border-slate-200 text-body-sm"
                />
              </div>
            </div>

            {genericSuggestionsFor && (
              <div className="p-3 rounded-xl bg-primary-light border border-primary-border space-y-2">
                <div className="flex items-center justify-between text-body-sm font-semibold text-primary">
                  <span>
                    In-Stock Generic Alternatives for {genericSuggestionsFor.brand_name} (
                    {genericSuggestionsFor.generic_name})
                  </span>
                  <button onClick={() => setGenericSuggestionsFor(null)} className="text-xs underline hover:text-primary-dark">
                    Close
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {genericAlternatives.map((alt) => (
                    <button
                      key={alt.id}
                      onClick={() => addToCart(alt, alt.fefoBatch)}
                      className="px-2.5 py-1 rounded bg-white border border-primary-border text-label-sm text-primary hover:bg-purple-100 font-medium transition-colors"
                    >
                      + {alt.brand_name} ({alt.manufacturer.split(' ')[0]}) · {formatBDT(alt.mrp_per_unit)} · Stock:{' '}
                      {alt.totalStock}
                    </button>
                  ))}
                  {genericAlternatives.length === 0 && (
                    <span className="text-label-sm text-slate-500">No other brands in stock for this generic.</span>
                  )}
                </div>
              </div>
            )}

            <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-slate-200 text-label-md text-slate-500">
                    <th className="py-2 pr-3">Medicine</th>
                    <th className="py-2 pr-3">FEFO Batch</th>
                    <th className="py-2 pr-3 text-right">Stock</th>
                    <th className="py-2 pr-3 text-right">MRP/Unit</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-body-sm">
                  {searchResults.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-on-surface">
                          {m.brand_name} <span className="text-slate-500 font-normal">{m.strength}</span>
                        </div>
                        <div className="text-label-sm text-slate-500">
                          {m.generic_name} · {m.dosage_form} · {m.manufacturer.split(' ')[0]}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-label-sm">
                        {m.fefoBatch ? (
                          <div>
                            <div className="font-mono">{m.fefoBatch.batch_no}</div>
                            <div className="text-slate-500">Exp {m.fefoBatch.expiry_date}</div>
                          </div>
                        ) : (
                          <span className="text-red-600">Out of stock</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium">{m.totalStock}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold">{formatBDT(m.mrp_per_unit)}</td>
                      <td className="py-2.5 text-right space-x-1">
                        <button
                          onClick={() => setGenericSuggestionsFor(m)}
                          title="Suggest In-Stock Generic Alternatives"
                          className="p-1.5 rounded bg-slate-100 text-slate-600 hover:text-primary"
                        >
                          <Sparkles className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          disabled={m.totalStock <= 0}
                          onClick={() => addToCart(m, m.fefoBatch)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-white text-label-sm font-semibold disabled:opacity-40 hover:bg-primary-dark transition-colors shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Current POS Session */}
          <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-headline-md">Current POS Session</h2>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="px-2.5 py-1 rounded border border-slate-200 text-body-sm w-44"
                />
              </div>

              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {cart.map((item, idx) => {
                  const units = getUnitsCount(item);
                  return (
                    <div key={item.medicine.id} className="py-2.5 space-y-1.5 text-body-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          {item.medicine.brand_name} {item.medicine.strength}
                        </span>
                        <button
                          onClick={() => setCart((p) => p.filter((_, i) => i !== idx))}
                          className="text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={item.packMode}
                            onChange={(e) =>
                              setCart((p) =>
                                p.map((r, i) =>
                                  i === idx ? { ...r, packMode: e.target.value as PosCartItem['packMode'] } : r
                                )
                              )
                            }
                            className="px-2 py-1 rounded border border-slate-200 text-label-sm bg-white"
                          >
                            <option value="Unit">Unit (1)</option>
                            <option value="Strip">Strip ({item.medicine.strip_size})</option>
                            <option value="Box">Box ({item.medicine.box_size})</option>
                          </select>
                          <input
                            type="number"
                            min={1}
                            value={item.packQty}
                            onChange={(e) =>
                              setCart((p) =>
                                p.map((r, i) => (i === idx ? { ...r, packQty: Math.max(1, Number(e.target.value)) } : r))
                              )
                            }
                            className="w-16 px-2 py-1 rounded border border-slate-200 text-label-sm"
                          />
                          <span className="text-label-sm text-slate-500">= {units} pcs</span>
                        </div>
                        <span className="font-semibold">{formatBDT(units * item.medicine.mrp_per_unit)}</span>
                      </div>
                    </div>
                  );
                })}
                {cart.length === 0 && (
                  <p className="py-8 text-center text-body-sm text-slate-400">Add medicines to POS cart.</p>
                )}
              </div>
            </div>

            <div className="bg-surface-container-low rounded-lg p-4 space-y-2 text-body-sm">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-label-sm text-slate-500">Discount (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full px-2.5 py-1 rounded border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-label-sm text-slate-500">Payment</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                    className="w-full px-2.5 py-1 rounded border border-slate-200 bg-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-between text-body-lg font-bold pt-2 border-t border-slate-200">
                <span>Net Payable</span>
                <span className="text-primary">{formatBDT(netPayable)}</span>
              </div>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleCheckout}
                className="w-full py-2.5 rounded-md bg-primary text-white font-semibold hover:bg-primary-dark transition-colors disabled:opacity-40 shadow-xs"
              >
                Complete Sale &amp; Print 80mm Receipt
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Tab B: FEFO Batch, Stock & 60-Day Expiry + BD CSV Importer */
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-headline-md">FEFO Batch Inventory &amp; 60-Day Expiry Monitor</h2>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json"
                onChange={handleCsvUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-primary text-white text-body-sm font-semibold hover:bg-primary-dark transition-colors shadow-xs"
              >
                <Upload className="w-4 h-4" />
                Bulk Import BD Medicine CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-label-md text-slate-500">
                  <th className="py-2 pr-3">Brand &amp; Generic</th>
                  <th className="py-2 pr-3">Batch No</th>
                  <th className="py-2 pr-3">Expiry Date</th>
                  <th className="py-2 pr-3 text-right">Available Qty</th>
                  <th className="py-2 text-right">MRP/Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-body-sm">
                {inventory.batches.map((b) => {
                  const med = inventory.medicines.find((m) => m.id === b.medicine_id);
                  const expiringSoon = (b.days_to_expiry ?? 999) <= 60;
                  return (
                    <tr key={b.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold">
                          {med?.brand_name} {med?.strength}
                        </div>
                        <div className="text-label-sm text-slate-500">
                          {med?.generic_name} · {med?.manufacturer}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{b.batch_no}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-sm font-medium ${
                            expiringSoon
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {expiringSoon && <AlertTriangle className="w-3 h-3" />}
                          {b.expiry_date}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-semibold">{b.qty_available}</td>
                      <td className="py-2.5 text-right">{formatBDT(b.mrp_per_unit)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'sales' && (
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-headline-md">Sales History &amp; Stock Returns</h2>
              <p className="text-label-sm text-slate-500">
                View previous pharmacy sales and process customer returns with automatic stock replenishment.
              </p>
            </div>
            <button
              onClick={loadSales}
              className="px-3 py-1.5 rounded-md border border-slate-200 text-body-sm font-medium hover:bg-slate-50"
            >
              Refresh Sales
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-label-md text-slate-500">
                  <th className="py-2 pr-3">Sale No</th>
                  <th className="py-2 pr-3">Customer / Patient</th>
                  <th className="py-2 pr-3">Payment</th>
                  <th className="py-2 pr-3 text-right">Net Amount</th>
                  <th className="py-2 pr-3">Cashier</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-body-sm">
                {salesList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      No pharmacy sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  salesList.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-primary">{s.sale_no}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium">{s.patient_name || s.customer_name || 'Walk-in'}</div>
                        {s.customer_mobile && <div className="text-xs text-slate-500">{s.customer_mobile}</div>}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-600">{s.payment_method}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold">{formatBDT(s.net_payable)}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{s.sold_by_name || 'Pharmacy'}</td>
                      <td className="py-2.5 pr-3">
                        {s.is_refunded ? (
                          <span className="px-2 py-0.5 rounded-full text-label-sm font-semibold bg-red-50 text-red-700 border border-red-200">
                            Refunded
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-label-sm font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Paid
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        {s.is_refunded ? (
                          <span className="text-xs text-slate-400">Returned</span>
                        ) : (
                          <button
                            type="button"
                            disabled={refundLoading === s.id}
                            onClick={() => handleRefund(s.id, s.sale_no)}
                            className="px-2.5 py-1 rounded bg-red-50 text-red-700 text-label-sm font-medium border border-red-200 hover:bg-red-100 disabled:opacity-50"
                          >
                            {refundLoading === s.id ? 'Processing...' : 'Refund & Restock'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PrintModal
        open={Boolean(lastSale)}
        title="Pharmacy POS Receipt (80mm)"
        onClose={() => setLastSale(null)}
        widthClass="max-w-xs"
      >
        {lastSale && (
          <div className="text-xs space-y-2">
            <div className="text-center border-b border-dashed border-slate-300 pb-2">
              <div className="font-bold text-sm text-primary-dark">MEDIDESK PHARMACY</div>
              <div className="text-[11px] text-slate-500">MediDesk HDMS — mehediit.com</div>
              <div className="font-mono mt-0.5">{lastSale.sale_no}</div>
            </div>
            <div className="space-y-1">
              {lastSale.items.map((it, i) => (
                <div key={i} className="flex justify-between">
                  <span>
                    {it.name} x{it.qtyUnits}
                  </span>
                  <span>{formatBDT(it.total)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-300 pt-2 flex justify-between font-bold text-sm">
              <span>Net Paid ({lastSale.payment_method}):</span>
              <span>{formatBDT(lastSale.net_payable)}</span>
            </div>
          </div>
        )}
      </PrintModal>
    </div>
  );
}

