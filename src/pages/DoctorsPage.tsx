import { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../lib/cache';
import type { BootstrapCache, Doctor, Patient } from '../types';
import { PrintModal } from '../components/PrintModal';
import { BarcodeSvg } from '../components/BarcodeSvg';
import { CalendarCheck, CheckCircle2, Printer } from 'lucide-react';

interface SerialRow {
  id: number;
  doctor_id: number;
  patient_id: string;
  serial_date: string;
  serial_no: string;
  visit_type: 'New' | 'Followup' | 'Report';
  fee_amount: number;
  center_cut_amount: number;
  doctor_payable_amount: number;
  payment_status: string;
  queue_status: string;
  settlement_status: string;
  patient_name: string;
  mobile_no: string;
  doctor_name: string;
  specialty: string;
  room_no: string;
}

interface SettlementVoucher {
  voucher_no: string;
  doctor_name: string;
  room_no: string;
  patient_count: number;
  total_collected: number;
  center_cut: number;
  net_doctor_payout: number;
  settled_at: string;
}

export function DoctorsPage({ cache }: { cache: BootstrapCache }) {
  const [tab, setTab] = useState<'schedule' | 'settlement'>('schedule');
  const [specialtyFilter, setSpecialtyFilter] = useState('All');
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(cache.doctors[0] || null);
  const [serials, setSerials] = useState<SerialRow[]>([]);
  const [patientMobile, setPatientMobile] = useState('01711223344');
  const [matchedPatients, setMatchedPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [visitType, setVisitType] = useState<'New' | 'Followup' | 'Report'>('New');
  const [tokenPrint, setTokenPrint] = useState<SerialRow | null>(null);
  const [voucherPrint, setVoucherPrint] = useState<SettlementVoucher | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSerials = () => {
    apiFetch<{ serials: SerialRow[] }>('/api/doctors/serials')
      .then((res) => setSerials(res.serials))
      .catch(() => {});
  };

  useEffect(() => {
    loadSerials();
  }, []);

  useEffect(() => {
    if (patientMobile.trim().length < 4) return;
    apiFetch<{ patients: Patient[] }>(`/api/patients?mobile=${encodeURIComponent(patientMobile.trim())}`)
      .then((res) => {
        setMatchedPatients(res.patients);
        if (res.patients[0]) setSelectedPatientId(res.patients[0].patient_id);
      })
      .catch(() => {});
  }, [patientMobile]);

  const specialties = useMemo(
    () => ['All', ...Array.from(new Set(cache.doctors.map((d) => d.specialty)))],
    [cache.doctors]
  );

  const filteredDoctors = useMemo(
    () =>
      specialtyFilter === 'All'
        ? cache.doctors
        : cache.doctors.filter((d) => d.specialty === specialtyFilter),
    [cache.doctors, specialtyFilter]
  );

  const handleBookSerial = async () => {
    if (!selectedDoctor || !selectedPatientId) {
      setError('Select a doctor and patient first.');
      return;
    }
    setError(null);
    try {
      const res = await apiFetch<{ serial: SerialRow }>('/api/doctors/serials', {
        method: 'POST',
        body: JSON.stringify({
          doctor_id: selectedDoctor.id,
          patient_id: selectedPatientId,
          visit_type: visitType,
          shift_id: cache.activeShift?.id,
        }),
      });
      setSerials((prev) => [res.serial, ...prev]);
      setTokenPrint(res.serial);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to book serial');
    }
  };

  const handleQueueStatus = async (id: number, queue_status: string) => {
    await apiFetch(`/api/doctors/serials/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ queue_status }),
    });
    loadSerials();
  };

  const handleSettleDoctor = async (doctorId: number) => {
    setError(null);
    try {
      const res = await apiFetch<{ voucher: SettlementVoucher }>(`/api/doctors/${doctorId}/settle`, {
        method: 'POST',
        body: JSON.stringify({ shift_id: cache.activeShift?.id }),
      });
      setVoucherPrint(res.voucher);
      loadSerials();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Settlement failed');
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200 rounded-lg p-1">
          <button
            onClick={() => setTab('schedule')}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'schedule' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Schedule &amp; Serial Booking
          </button>
          <button
            onClick={() => setTab('settlement')}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'settlement' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily Fee Settlement &amp; Payout
          </button>
        </div>

        {error && <span className="text-body-sm text-red-600 font-medium">{error}</span>}
      </div>

      {tab === 'schedule' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Doctors List & Specialty Pills */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {specialties.map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSpecialtyFilter(sp)}
                  className={`px-3 py-1 rounded-full text-label-sm font-medium border ${
                    specialtyFilter === sp
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {filteredDoctors.map((doc) => {
                const active = selectedDoctor?.id === doc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedDoctor(doc)}
                    className={`w-full text-left p-4 rounded-xl border transition-all ${
                      active
                        ? 'bg-primary-light/70 border-primary shadow-xs ring-1 ring-primary'
                        : 'bg-white border-slate-200/80 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-semibold text-on-surface">{doc.full_name}</div>
                        <div className="text-label-sm text-primary font-medium">
                          {doc.specialty} · {doc.room_no}
                        </div>
                        <div className="text-label-sm text-slate-500 mt-1">
                          {doc.visiting_days} · {doc.visiting_time}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-body-sm font-semibold text-on-surface">
                          New {formatBDT(doc.fee_new)}
                        </div>
                        <div className="text-label-sm text-slate-500">
                          Follow {formatBDT(doc.fee_followup)}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Book Serial Token + Live Serial Queue */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-headline-md">
                  Book Serial Token {selectedDoctor ? `— ${selectedDoctor.full_name}` : ''}
                </h2>
                {selectedDoctor && (
                  <span className="text-label-sm px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                    {selectedDoctor.room_no}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-label-md text-slate-600 mb-1">Patient Mobile</label>
                  <input
                    type="text"
                    value={patientMobile}
                    onChange={(e) => setPatientMobile(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-200 text-body-sm"
                  />
                </div>
                <div>
                  <label className="block text-label-md text-slate-600 mb-1">Family Member</label>
                  <select
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-200 text-body-sm bg-white"
                  >
                    {matchedPatients.map((p) => (
                      <option key={p.patient_id} value={p.patient_id}>
                        {p.full_name} ({p.relation_tag})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-label-md text-slate-600 mb-1">Visit Type</label>
                  <select
                    value={visitType}
                    onChange={(e) => setVisitType(e.target.value as 'New' | 'Followup' | 'Report')}
                    className="w-full px-3 py-2 rounded-md border border-slate-200 text-body-sm bg-white"
                  >
                    <option value="New">New Visit ({formatBDT(selectedDoctor?.fee_new || 0)})</option>
                    <option value="Followup">Follow-up ({formatBDT(selectedDoctor?.fee_followup || 0)})</option>
                    <option value="Report">Report Show ({formatBDT(selectedDoctor?.fee_report || 0)})</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleBookSerial}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-white font-semibold text-body-sm hover:bg-primary-dark transition-colors shadow-xs"
              >
                <CalendarCheck className="w-4 h-4" />
                Issue Serial Token &amp; Print
              </button>
            </div>

            <div className="bg-white border border-purple-100/80 rounded-xl p-5 shadow-subtle">
              <h2 className="text-headline-md mb-3 font-bold">Live Serial Queue</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[500px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-label-md text-slate-500">
                      <th className="py-2 pr-3">Serial</th>
                      <th className="py-2 pr-3">Patient</th>
                      <th className="py-2 pr-3">Doctor</th>
                      <th className="py-2 pr-3">Fee</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-body-sm">
                    {serials.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-3 font-bold text-primary">{s.serial_no}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium">{s.patient_name}</div>
                          <div className="text-label-sm text-slate-500">{s.mobile_no}</div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div>{s.doctor_name}</div>
                          <div className="text-label-sm text-slate-500">
                            {s.visit_type} · {s.room_no}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-medium">{formatBDT(s.fee_amount)}</td>
                        <td className="py-2.5 pr-3">
                          <span className="px-2 py-0.5 rounded-full text-label-sm bg-slate-100 text-slate-700">
                            {s.queue_status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 text-right space-x-1.5">
                          {s.queue_status === 'Waiting' && (
                            <button
                              onClick={() => handleQueueStatus(s.id, 'Checked_In')}
                              className="px-2 py-1 rounded bg-primary-light text-primary border border-primary-border text-label-sm font-medium"
                            >
                              Check In
                            </button>
                          )}
                          {s.queue_status !== 'Completed' && (
                            <button
                              onClick={() => handleQueueStatus(s.id, 'Completed')}
                              className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 text-label-sm font-medium"
                            >
                              Done
                            </button>
                          )}
                          <button
                            onClick={() => setTokenPrint(s)}
                            className="p-1 text-slate-500 hover:text-primary"
                            title="Print Token"
                          >
                            <Printer className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Tab B: Daily Fee Settlement & Payout */
        <div className="bg-white border border-purple-100/80 rounded-xl p-5 shadow-subtle">
          <h2 className="text-headline-md mb-4 font-bold">End-of-Day Doctor Cash Settlement</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[500px]">
              <thead>
                <tr className="border-b border-slate-200 text-label-md text-slate-500">
                  <th className="py-2 pr-3">Doctor</th>
                  <th className="py-2 pr-3 text-right">Unsettled Visits</th>
                  <th className="py-2 pr-3 text-right">Total Collected</th>
                  <th className="py-2 pr-3 text-right">Center Cut</th>
                  <th className="py-2 pr-3 text-right">Net Doctor Payable</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-body-sm">
                {cache.doctors.map((doc) => {
                  const rows = serials.filter(
                    (s) => s.doctor_id === doc.id && s.settlement_status === 'Unsettled' && s.payment_status === 'Paid'
                  );
                  const totalCollected = rows.reduce((s, r) => s + r.fee_amount, 0);
                  const centerCut = rows.reduce((s, r) => s + r.center_cut_amount, 0);
                  const netPayable = rows.reduce((s, r) => s + r.doctor_payable_amount, 0);
                  return (
                    <tr key={doc.id}>
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-on-surface">{doc.full_name}</div>
                        <div className="text-label-sm text-slate-500">
                          {doc.specialty} · {doc.room_no}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-medium">{rows.length}</td>
                      <td className="py-3 pr-3 text-right">{formatBDT(totalCollected)}</td>
                      <td className="py-3 pr-3 text-right text-slate-600">{formatBDT(centerCut)}</td>
                      <td className="py-3 pr-3 text-right font-bold text-primary">{formatBDT(netPayable)}</td>
                      <td className="py-3 text-right">
                        <button
                          disabled={rows.length === 0}
                          onClick={() => handleSettleDoctor(doc.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-white text-label-sm font-semibold hover:bg-primary-dark transition-colors disabled:opacity-40 shadow-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Settle &amp; Print Voucher
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 80mm Thermal Serial Token Print */}
      <PrintModal
        open={Boolean(tokenPrint)}
        title="80mm Doctor Serial Token"
        onClose={() => setTokenPrint(null)}
        widthClass="max-w-xs"
        paperClass="print-80mm"
      >
        {tokenPrint && (() => {
          const serialIdx = Math.max(1, Number(tokenPrint.serial_no.replace('#', '')) || 1);
          const approxMins = (serialIdx - 1) * 10;
          const docMeta = cache.doctors.find((d) => d.id === tokenPrint.doctor_id);
          return (
            <div className="text-center space-y-2 text-xs">
              <div className="font-bold text-sm text-primary-dark">MEDIDESK HDMS</div>
              <div className="text-[11px] text-slate-600 font-medium">Doctor Chamber Consultation Token · mehediit.com</div>
              <div className="border-y border-dashed border-slate-400 py-2">
                <div className="text-3xl font-black tracking-tight">Serial {tokenPrint.serial_no}</div>
                <div className="text-xs uppercase font-semibold mt-0.5">{tokenPrint.visit_type} Visit</div>
              </div>
              <div className="text-left space-y-1">
                <div>
                  <strong>Doctor:</strong> {tokenPrint.doctor_name}
                </div>
                <div>
                  <strong>Room No:</strong> {tokenPrint.room_no}
                </div>
                <div>
                  <strong>Approx Time:</strong> {docMeta?.visiting_time?.split('-')[0]?.trim() || '05:00 PM'} (+
                  {approxMins}m)
                </div>
                <div>
                  <strong>Patient:</strong> {tokenPrint.patient_name} ({tokenPrint.patient_id})
                </div>
                <div>
                  <strong>Date:</strong> {tokenPrint.serial_date} · <strong>Fee:</strong>{' '}
                  {formatBDT(tokenPrint.fee_amount)}
                </div>
              </div>
              <div className="pt-2 flex justify-center">
                <BarcodeSvg value={`SER-${tokenPrint.id}-${tokenPrint.serial_no.replace('#', '')}`} height={30} />
              </div>
            </div>
          );
        })()}
      </PrintModal>

      {/* A4/A5 End-of-Day Doctor Fee Settlement Sign-off Sheet */}
      <PrintModal
        open={Boolean(voucherPrint)}
        title="End-of-Day Doctor Fee Settlement Sign-off Sheet"
        onClose={() => setVoucherPrint(null)}
        widthClass="max-w-xl"
        paperClass="print-a5"
      >
        {voucherPrint && (
          <div className="space-y-4 text-sm">
            <div className="text-center border-b-2 border-slate-800 pb-3">
              <div className="font-bold text-base text-primary-dark">MEDIDESK HDMS — DIAGNOSTIC &amp; CONSULTATION</div>
              <div className="font-semibold text-sm mt-0.5">END-OF-DAY DOCTOR FEE SETTLEMENT SIGN-OFF</div>
              <div className="text-xs text-slate-500 font-mono mt-0.5">
                Voucher: {voucherPrint.voucher_no} · Date: {new Date(voucherPrint.settled_at).toLocaleDateString()}
              </div>
            </div>
            <div className="space-y-2 border border-slate-200 rounded-lg p-3">
              <div className="flex justify-between">
                <span>Consultant Doctor:</span>
                <strong>
                  {voucherPrint.doctor_name} ({voucherPrint.room_no})
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Total Patients Seen (Settled):</span>
                <span className="font-semibold">{voucherPrint.patient_count}</span>
              </div>
              <div className="flex justify-between">
                <span>Gross Chamber Fee Collected:</span>
                <span>{formatBDT(voucherPrint.total_collected)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Diagnostic Center Share Deducted:</span>
                <span>-{formatBDT(voucherPrint.center_cut)}</span>
              </div>
              <div className="flex justify-between font-bold text-base border-t border-slate-300 pt-2">
                <span>Net Cash Paid to Consultant:</span>
                <span>{formatBDT(voucherPrint.net_doctor_payout)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-8 pt-10 text-xs text-center">
              <div className="border-t border-slate-400 pt-1.5">
                <div className="font-semibold">Receptionist / Cashier Signature</div>
              </div>
              <div className="border-t border-slate-400 pt-1.5">
                <div className="font-semibold">Consultant Doctor Signature</div>
              </div>
            </div>
          </div>
        )}
      </PrintModal>
    </div>
  );
}

