import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { apiFetch } from '../lib/api';
import { filterTestsLocal, formatAgeFromDob, formatBDT } from '../lib/cache';
import type { BootstrapCache, Patient, TestCatalogItem } from '../types';
import { PrintModal } from '../components/PrintModal';
import { BarcodeSvg } from '../components/BarcodeSvg';
import { History, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';

interface BillingPageProps {
  cache: BootstrapCache;
  onPreCheckoutSync?: () => Promise<BootstrapCache | null>;
}

interface CartItem {
  test: TestCatalogItem;
  quantity: number;
}

interface CreatedInvoiceResult {
  invoice: {
    id: number;
    invoice_no: string;
    barcode: string;
    subtotal: number;
    discount_amount: number;
    discount_bearer: string;
    net_payable: number;
    paid_amount: number;
    due_amount: number;
    payment_method: string;
    created_at: string;
  };
  items: Array<{
    test_code: string;
    test_name: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }>;
}

export function BillingPage({ cache, onPreCheckoutSync }: BillingPageProps) {
  // 1-Phone-to-Many Family Lookup
  const [mobileInput, setMobileInput] = useState('01711223344');
  const [familyMatches, setFamilyMatches] = useState<Patient[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  // Add New Family Member modal
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [newPatientForm, setNewPatientForm] = useState({
    full_name: '',
    relation_tag: 'Self',
    gender: 'Male',
    dob: '1990-01-01',
    blood_group: 'O+',
  });

  // Patient History Drawer
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyData, setHistoryData] = useState<{
    invoices: Array<{ invoice_no: string; net_payable: number; due_amount: number; created_at: string }>;
    serials: Array<{ serial_no: string; doctor_name: string; serial_date: string; visit_type: string }>;
    reports: Array<{ sample_barcode: string; short_code: string; status: string }>;
  } | null>(null);

  // Zero-Read <5ms Test Search
  const [testQuery, setTestQuery] = useState('');
  const filteredTests = useMemo(
    () => filterTestsLocal(cache.tests_catalog, testQuery),
    [cache.tests_catalog, testQuery]
  );

  // Invoice Cart & Billing Controls
  const [cart, setCart] = useState<CartItem[]>([]);
  const [referrerId, setReferrerId] = useState<string>('');
  const [discountAmount, setDiscountAmount] = useState<string>('0');
  const [discountBearer, setDiscountBearer] = useState<'Center' | 'Referrer' | 'Split'>('Center');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'bKash' | 'Nagad' | 'Card'>('Cash');
  const [paidInput, setPaidInput] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Print Preview State
  const [printMode, setPrintMode] = useState<'80mm' | 'A5'>('80mm');
  const [createdReceipt, setCreatedReceipt] = useState<CreatedInvoiceResult | null>(null);

  // Lookup patients when mobileInput changes
  useEffect(() => {
    const clean = mobileInput.trim();
    if (clean.length < 4) {
      setFamilyMatches([]);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<{ patients: Patient[] }>(`/api/patients?mobile=${encodeURIComponent(clean)}`)
        .then((res) => {
          setFamilyMatches(res.patients);
          setHighlightIdx(0);
        })
        .catch(() => setFamilyMatches([]));
    }, 150);
    return () => clearTimeout(timer);
  }, [mobileInput]);

  const handleMobileKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const totalOptions = familyMatches.length + 1; // +1 for Add New Family Member
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setDropdownOpen(true);
      setHighlightIdx((prev) => (prev + 1) % totalOptions);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setDropdownOpen(true);
      setHighlightIdx((prev) => (prev - 1 + totalOptions) % totalOptions);
    } else if (e.key === 'Enter' && dropdownOpen) {
      e.preventDefault();
      if (highlightIdx < familyMatches.length) {
        setSelectedPatient(familyMatches[highlightIdx]);
        setDropdownOpen(false);
      } else {
        setDropdownOpen(false);
        setShowAddPatient(true);
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const handleCreateFamilyMember = async () => {
    if (!newPatientForm.full_name.trim() || mobileInput.trim().length < 11) {
      setError('Enter 11-digit mobile number and patient full name.');
      return;
    }
    const res = await apiFetch<{ patient: Patient }>('/api/patients', {
      method: 'POST',
      body: JSON.stringify({
        mobile_no: mobileInput.trim(),
        ...newPatientForm,
      }),
    });
    setSelectedPatient(res.patient);
    setFamilyMatches((prev) => [...prev, res.patient]);
    setShowAddPatient(false);
    setNewPatientForm({ full_name: '', relation_tag: 'Self', gender: 'Male', dob: '1990-01-01', blood_group: 'O+' });
  };

  const openPatientHistory = async () => {
    if (!selectedPatient) return;
    setHistoryOpen(true);
    const res = await apiFetch<typeof historyData>(`/api/patients/${selectedPatient.patient_id}/history`);
    setHistoryData(res);
  };

  const addTestToCart = (test: TestCatalogItem) => {
    setCart((prev) => {
      if (prev.some((i) => i.test.id === test.id)) return prev;
      return [...prev, { test, quantity: 1 }];
    });
  };

  const removeFromCart = (testId: number) => {
    setCart((prev) => prev.filter((i) => i.test.id !== testId));
  };

  const subtotal = cart.reduce((s, i) => s + i.test.price * i.quantity, 0);
  const discount = Math.max(0, Math.min(subtotal, Number(discountAmount || 0)));
  const netPayable = Math.max(0, subtotal - discount);
  const paidAmount = paidInput === '' ? netPayable : Math.max(0, Math.min(netPayable, Number(paidInput)));
  const dueAmount = Math.max(0, netPayable - paidAmount);

  const handleSaveInvoice = async () => {
    if (!selectedPatient) {
      setError('Select or add a patient first.');
      return;
    }
    if (cart.length === 0) {
      setError('Add at least one diagnostic test.');
      return;
    }
    setSubmitting(true);
    setError(null);

    // Pre-sale price revalidation check: ensure test prices match live D1 catalog
    if (onPreCheckoutSync) {
      try {
        const fresh = await onPreCheckoutSync();
        if (fresh && fresh.tests_catalog) {
          let priceChanged = false;
          const updatedCart = cart.map((item) => {
            const freshTest = fresh.tests_catalog.find((t) => t.id === item.test.id);
            if (freshTest && freshTest.price !== item.test.price) {
              priceChanged = true;
              return { ...item, test: freshTest };
            }
            return item;
          });

          if (priceChanged) {
            setCart(updatedCart);
            setError(
              'Notice: Official test fees were updated in the system. Cart line totals have been refreshed with the current D1 rates. Please review the updated total and click Save Invoice again.'
            );
            setSubmitting(false);
            return;
          }
        }
      } catch {
        // Fallback to direct submission if pre-check network hiccups
      }
    }

    try {
      const res = await apiFetch<CreatedInvoiceResult>('/api/invoices', {
        method: 'POST',
        body: JSON.stringify({
          patient_id: selectedPatient.patient_id,
          referrer_id: referrerId ? Number(referrerId) : null,
          discount_amount: discount,
          discount_bearer: discountBearer,
          paid_amount: paidAmount,
          payment_method: paymentMethod,
          shift_id: cache.activeShift?.id,
          items: cart.map((c) => ({ test_id: c.test.id, quantity: c.quantity })),
        }),
      });
      setCreatedReceipt(res);
      setCart([]);
      setDiscountAmount('0');
      setPaidInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create invoice');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Patient Lookup Bar (1-Phone-to-Many) */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-4 relative">
            <label className="block text-label-md text-slate-600 mb-1">
              11-Digit Mobile Lookup (Family Members)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                maxLength={11}
                value={mobileInput}
                onFocus={() => setDropdownOpen(true)}
                onKeyDown={handleMobileKeyDown}
                onChange={(e) => {
                  setMobileInput(e.target.value);
                  setDropdownOpen(true);
                }}
                placeholder="017XXXXXXXX"
                className="w-full pl-9 pr-3 py-2 rounded-md border border-slate-200 text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {dropdownOpen && (
              <div className="absolute left-0 right-0 mt-1 bg-white border border-purple-100 rounded-lg shadow-floating z-30 overflow-hidden">
                {familyMatches.map((p, idx) => (
                  <button
                    key={p.patient_id}
                    type="button"
                    onClick={() => {
                      setSelectedPatient(p);
                      setDropdownOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between text-body-sm border-b border-slate-100 ${
                      highlightIdx === idx ? 'bg-primary-light text-primary font-semibold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <span className="font-mono text-xs text-slate-400 mr-1.5">[{idx + 1}]</span>
                      <span className="font-semibold">{p.full_name}</span>
                      <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700">
                        {p.relation_tag}
                      </span>
                    </div>
                    <span className="text-label-sm text-slate-500">
                      {p.patient_id} · {formatAgeFromDob(p.dob)} · {p.gender}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    setShowAddPatient(true);
                  }}
                  className={`w-full px-3 py-2 text-left flex items-center gap-2 text-body-sm font-medium text-primary ${
                    highlightIdx === familyMatches.length ? 'bg-primary-light' : 'hover:bg-slate-50'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  + Add New Family Member for {mobileInput || 'this number'}
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            {selectedPatient ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-primary-light/70 border border-primary-border rounded-lg px-4 py-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-on-surface">{selectedPatient.full_name}</span>
                    <span className="px-2 py-0.5 rounded-full text-label-sm bg-white border border-primary-border text-primary font-medium">
                      {selectedPatient.relation_tag}
                    </span>
                    <span className="text-label-sm font-mono text-slate-500">{selectedPatient.patient_id}</span>
                  </div>
                  <div className="text-label-sm text-slate-600 mt-0.5">
                    Age: {formatAgeFromDob(selectedPatient.dob)} · {selectedPatient.gender} · Blood:{' '}
                    {selectedPatient.blood_group || 'N/A'} · {selectedPatient.mobile_no}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openPatientHistory}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-primary-border text-label-md text-primary hover:bg-purple-100 transition-colors"
                >
                  <History className="w-3.5 h-3.5" />
                  History
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-body-sm text-slate-500">
                Enter mobile number and press ↑/↓ + Enter to pick a family member.
              </div>
            )}
          </div>

          <div className="lg:col-span-3">
            <label className="block text-label-md text-slate-600 mb-1">Referring Doctor / PC</label>
            <select
              value={referrerId}
              onChange={(e) => setReferrerId(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-slate-200 text-body-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">Self / Walk-in (No Referrer)</option>
              {cache.referrers_pc.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.type === 'PC_Agent' ? 'PC' : 'Dr'})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main 2-Column Single-Window Billing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: <5ms Zero-Read Local Test Catalog */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-headline-md text-on-surface">Diagnostic Tests Catalog</h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={testQuery}
                onChange={(e) => setTestQuery(e.target.value)}
                placeholder="Search CBC, USG-WA, CXR (<5ms)..."
                className="w-full pl-9 pr-3 py-1.5 rounded-md border border-slate-200 text-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-slate-200 text-label-md text-slate-500">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Test Name</th>
                  <th className="py-2 pr-3">Delivery</th>
                  <th className="py-2 pr-3 text-right">Price (BDT)</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-body-sm">
                {filteredTests.map((t) => {
                  const inCart = cart.some((c) => c.test.id === t.id);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-primary">{t.short_code}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-on-surface">{t.test_name}</div>
                        <div className="text-label-sm text-slate-500">
                          {t.category} · {t.department}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{t.delivery_time}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold">{formatBDT(t.price)}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => addTestToCart(t)}
                          disabled={inCart}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-label-sm font-medium ${
                            inCart
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-primary text-white hover:bg-primary-dark'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {inCart ? 'Added' : 'Add'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Invoice Summary, Discount Bearer & Payment */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-headline-md text-on-surface mb-3">Selected Tests ({cart.length})</h2>
            <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto mb-4">
              {cart.map((item) => (
                <div key={item.test.id} className="py-2 flex items-center justify-between text-body-sm">
                  <div>
                    <span className="font-mono font-semibold text-primary mr-2">{item.test.short_code}</span>
                    <span>{item.test.test_name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">{formatBDT(item.test.price)}</span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.test.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {cart.length === 0 && (
                <div className="py-8 text-center text-body-sm text-slate-400">
                  Click "Add" on tests from the left catalog.
                </div>
              )}
            </div>

            {/* Discount & Bearer */}
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200">
              <div>
                <label className="block text-label-md text-slate-600 mb-1">Discount (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-md border border-slate-200 text-body-sm"
                />
              </div>
              <div>
                <label className="block text-label-md text-slate-600 mb-1">Discount Bearer</label>
                <select
                  value={discountBearer}
                  onChange={(e) => setDiscountBearer(e.target.value as 'Center' | 'Referrer' | 'Split')}
                  className="w-full px-3 py-1.5 rounded-md border border-slate-200 text-body-sm bg-white"
                >
                  <option value="Center">Deduct from Center</option>
                  <option value="Referrer">Deduct from Referrer/PC</option>
                  <option value="Split">50/50 Split</option>
                </select>
              </div>
            </div>

            {/* Payment Method & Paid Amount */}
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <label className="block text-label-md text-slate-600 mb-1">Payment Method</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['Cash', 'bKash', 'Nagad', 'Card'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`py-1.5 rounded text-label-sm font-medium border ${
                        paymentMethod === m
                          ? 'bg-primary text-white border-primary shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-label-md text-slate-600 mb-1">Paid Now (৳)</label>
                <input
                  type="number"
                  min={0}
                  max={netPayable}
                  value={paidInput}
                  placeholder={String(netPayable)}
                  onChange={(e) => setPaidInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-slate-200 text-body-md font-semibold"
                />
              </div>
            </div>
          </div>

          <div className="bg-surface-container-low rounded-lg p-4 space-y-1.5 text-body-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-medium">{formatBDT(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Discount ({discountBearer})</span>
              <span className="text-amber-700">-{formatBDT(discount)}</span>
            </div>
            <div className="flex justify-between text-body-lg font-semibold pt-1.5 border-t border-slate-200">
              <span>Net Payable</span>
              <span className="text-primary">{formatBDT(netPayable)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Due Balance</span>
              <span className={dueAmount > 0 ? 'text-red-600 font-semibold' : 'text-emerald-600 font-medium'}>
                {formatBDT(dueAmount)}
              </span>
            </div>

            {error && <div className="text-label-sm text-red-600 pt-1">{error}</div>}

            <button
              type="button"
              onClick={handleSaveInvoice}
              disabled={submitting}
              className="w-full mt-3 py-2.5 rounded-md bg-primary text-white font-semibold hover:bg-primary-dark transition-colors disabled:opacity-50 shadow-xs"
            >
              {submitting ? 'Saving Invoice...' : 'Save & Print Receipt'}
            </button>
          </div>
        </div>
      </div>

      {/* Add Family Member Modal */}
      {showAddPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-headline-md">Add Family Member ({mobileInput})</h3>
              <button onClick={() => setShowAddPatient(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Full Name"
                value={newPatientForm.full_name}
                onChange={(e) => setNewPatientForm({ ...newPatientForm, full_name: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-200 text-body-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newPatientForm.relation_tag}
                  onChange={(e) => setNewPatientForm({ ...newPatientForm, relation_tag: e.target.value })}
                  className="px-3 py-2 rounded-md border border-slate-200 text-body-sm bg-white"
                >
                  {['Self', 'Wife', 'Son', 'Daughter', 'Father', 'Mother', 'Other'].map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <select
                  value={newPatientForm.gender}
                  onChange={(e) => setNewPatientForm({ ...newPatientForm, gender: e.target.value })}
                  className="px-3 py-2 rounded-md border border-slate-200 text-body-sm bg-white"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  value={newPatientForm.dob}
                  onChange={(e) => setNewPatientForm({ ...newPatientForm, dob: e.target.value })}
                  className="px-3 py-2 rounded-md border border-slate-200 text-body-sm"
                />
                <input
                  type="text"
                  placeholder="Blood Group (e.g. B+)"
                  value={newPatientForm.blood_group}
                  onChange={(e) => setNewPatientForm({ ...newPatientForm, blood_group: e.target.value })}
                  className="px-3 py-2 rounded-md border border-slate-200 text-body-sm"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleCreateFamilyMember}
              className="w-full py-2 rounded-md bg-primary text-white font-semibold text-body-sm hover:bg-primary-dark transition-colors shadow-xs"
            >
              Save Family Member
            </button>
          </div>
        </div>
      )}

      {/* Patient History Slide-Over Drawer */}
      {historyOpen && selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end">
          <div className="w-full max-w-md bg-white h-full p-6 overflow-y-auto shadow-floating">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-headline-md">{selectedPatient.full_name}</h3>
                <p className="text-label-sm text-slate-500">
                  {selectedPatient.patient_id} · {selectedPatient.mobile_no}
                </p>
              </div>
              <button onClick={() => setHistoryOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {historyData ? (
              <div className="mt-4 space-y-5 text-body-sm">
                <div>
                  <h4 className="font-semibold text-slate-700 mb-2">Past Invoices ({historyData.invoices.length})</h4>
                  <div className="space-y-1.5">
                    {historyData.invoices.map((i) => (
                      <div key={i.invoice_no} className="p-2.5 rounded bg-slate-50 flex justify-between">
                        <span className="font-mono text-xs">{i.invoice_no}</span>
                        <span>
                          {formatBDT(i.net_payable)}{' '}
                          {i.due_amount > 0 && <span className="text-red-600">(Due {formatBDT(i.due_amount)})</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-700 mb-2">Doctor Visits ({historyData.serials.length})</h4>
                  <div className="space-y-1.5">
                    {historyData.serials.map((s, idx) => (
                      <div key={idx} className="p-2.5 rounded bg-slate-50 flex justify-between">
                        <span>{s.doctor_name}</span>
                        <span className="text-slate-500">
                          {s.serial_no} · {s.serial_date}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-700 mb-2">Lab Reports ({historyData.reports.length})</h4>
                  <div className="space-y-1.5">
                    {historyData.reports.map((r) => (
                      <div key={r.sample_barcode} className="p-2.5 rounded bg-slate-50 flex justify-between">
                        <span>{r.short_code}</span>
                        <span className="text-primary">{r.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-slate-500">Loading patient history...</p>
            )}
          </div>
        </div>
      )}

      {/* Printable 80mm POS Receipt & A5 Barcode Invoice */}
      <PrintModal
        open={Boolean(createdReceipt)}
        title="Diagnostic Invoice Receipt"
        onClose={() => setCreatedReceipt(null)}
        widthClass={printMode === '80mm' ? 'max-w-sm' : 'max-w-2xl'}
        paperClass={printMode === '80mm' ? 'print-80mm' : 'print-a5'}
      >
        {createdReceipt && (
          <div className="relative">
            <div className="flex gap-2 mb-4 no-print">
              <button
                type="button"
                onClick={() => setPrintMode('80mm')}
                className={`px-3 py-1 rounded text-label-sm font-medium ${
                  printMode === '80mm' ? 'bg-primary text-white shadow-xs' : 'bg-slate-100 text-slate-700'
                }`}
              >
                80mm Thermal Roll
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('A5')}
                className={`px-3 py-1 rounded text-label-sm font-medium ${
                  printMode === 'A5' ? 'bg-primary text-white shadow-xs' : 'bg-slate-100 text-slate-700'
                }`}
              >
                A5 Laser Barcode Invoice
              </button>
            </div>

            <div className="flex items-start justify-between border-b border-dashed border-slate-300 pb-3 mb-3">
              <div className={printMode === '80mm' ? 'w-full text-center' : ''}>
                <div className="font-bold text-base text-primary-dark">MEDIDESK HDMS — DIAGNOSTIC CENTER</div>
                <div className="text-xs text-slate-600">Mirpur-10, Dhaka · Hotline: 01711-000000 · mehediit.com</div>
                <div className="text-xs font-mono mt-1">Invoice: {createdReceipt.invoice.invoice_no}</div>
                <div className="mt-2 flex justify-center">
                  <BarcodeSvg value={createdReceipt.invoice.invoice_no} height={34} />
                </div>
              </div>
              {printMode === 'A5' && (
                <div
                  className={`px-4 py-1.5 rounded border-2 font-black text-lg tracking-widest uppercase -rotate-6 ${
                    createdReceipt.invoice.due_amount > 0
                      ? 'border-red-600 text-red-600 bg-red-50/40'
                      : 'border-emerald-700 text-emerald-700 bg-emerald-50/40'
                  }`}
                >
                  {createdReceipt.invoice.due_amount > 0 ? 'DUE' : 'PAID'}
                </div>
              )}
            </div>

            {selectedPatient && (
              <div className="text-xs mb-3 space-y-0.5 border border-slate-200 rounded p-2">
                <div>
                  <strong>Patient:</strong> {selectedPatient.full_name} ({selectedPatient.patient_id})
                </div>
                <div>
                  <strong>Mobile:</strong> {selectedPatient.mobile_no} · <strong>Age/Sex:</strong>{' '}
                  {formatAgeFromDob(selectedPatient.dob)} / {selectedPatient.gender}
                </div>
              </div>
            )}

            <table className="w-full text-xs border-collapse mb-3">
              <thead>
                <tr className="border-y border-slate-300">
                  <th className="py-1 text-left">Test &amp; Room</th>
                  <th className="py-1 text-left">Delivery</th>
                  <th className="py-1 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {createdReceipt.items.map((it) => {
                  const meta = cache.tests_catalog.find((t) => t.short_code === it.test_code);
                  const room =
                    meta?.department === 'Ultrasonography'
                      ? 'USG-202'
                      : meta?.department === 'Radiology'
                        ? 'XRay-104'
                        : meta?.department === 'Cardiology'
                          ? 'ECG-103'
                          : 'Lab-101';
                  return (
                    <tr key={it.test_code} className="border-b border-slate-100">
                      <td className="py-1 pr-2">
                        <div className="font-medium">
                          {it.test_code} — {it.test_name}
                        </div>
                        <div className="text-[10px] text-slate-500">Room: {room}</div>
                      </td>
                      <td className="py-1 pr-2 text-slate-600">{meta?.delivery_time || 'Same Day'}</td>
                      <td className="py-1 text-right font-medium">{formatBDT(it.line_total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="text-xs space-y-1 border-t border-slate-300 pt-2">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatBDT(createdReceipt.invoice.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Discount ({createdReceipt.invoice.discount_bearer}):</span>
                <span>-{formatBDT(createdReceipt.invoice.discount_amount)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm">
                <span>Net Payable:</span>
                <span>{formatBDT(createdReceipt.invoice.net_payable)}</span>
              </div>
              <div className="flex justify-between">
                <span>Paid ({createdReceipt.invoice.payment_method}):</span>
                <span>{formatBDT(createdReceipt.invoice.paid_amount)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Due Balance:</span>
                <span>{formatBDT(createdReceipt.invoice.due_amount)}</span>
              </div>
            </div>

            {printMode === '80mm' && (
              <div className="mt-3 text-center">
                <span
                  className={`inline-block px-5 py-1 border-2 font-black text-sm tracking-widest uppercase ${
                    createdReceipt.invoice.due_amount > 0
                      ? 'border-red-600 text-red-600'
                      : 'border-emerald-700 text-emerald-700'
                  }`}
                >
                  {createdReceipt.invoice.due_amount > 0 ? 'DUE' : 'PAID'}
                </span>
              </div>
            )}
          </div>
        )}
      </PrintModal>
    </div>
  );
}

