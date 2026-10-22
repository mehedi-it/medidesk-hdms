import { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api';
import { formatAgeFromDob, formatBDT } from '../lib/cache';
import { PrintModal } from '../components/PrintModal';
import { BarcodeSvg, QrCodeSvg } from '../components/BarcodeSvg';
import { Lock, Printer, Search } from 'lucide-react';

interface LabSample {
  id: number;
  invoice_id: number;
  invoice_no: string;
  patient_id: string;
  patient_name: string;
  mobile_no: string;
  gender: string;
  dob: string;
  test_id: number;
  short_code: string;
  test_name: string;
  category: 'Pathology' | 'Imaging';
  department: string;
  sample_type: string;
  sample_barcode: string;
  status: 'Billed' | 'Sample_Collected' | 'Result_Entered' | 'Verified' | 'Delivered';
  result_json: string | null;
  narrative_html: string | null;
  preprinted_pad_mode: number;
  pad_top_margin_mm: number;
  due_amount: number;
}

interface ParamRow {
  name: string;
  value: string;
  unit: string;
  ref: string;
  flag: 'Normal' | 'High' | 'Low';
}

const STEPS: LabSample['status'][] = [
  'Billed',
  'Sample_Collected',
  'Result_Entered',
  'Verified',
  'Delivered',
];

const DEFAULT_PARAMS_BY_CODE: Record<string, ParamRow[]> = {
  CBC: [
    { name: 'Hemoglobin (Hb)', value: '13.5', unit: 'g/dL', ref: '13.0 - 17.0', flag: 'Normal' },
    { name: 'RBC Count', value: '4.8', unit: 'mil/cumm', ref: '4.5 - 5.5', flag: 'Normal' },
    { name: 'PCV / Hematocrit', value: '42', unit: '%', ref: '40 - 50', flag: 'Normal' },
    { name: 'MCV', value: '87.5', unit: 'fL', ref: '80 - 100', flag: 'Normal' },
    { name: 'MCH', value: '28.1', unit: 'pg', ref: '27 - 33', flag: 'Normal' },
    { name: 'MCHC', value: '32.1', unit: 'g/dL', ref: '32 - 36', flag: 'Normal' },
    { name: 'Total WBC Count', value: '7500', unit: '/cumm', ref: '4000 - 11000', flag: 'Normal' },
    { name: 'Neutrophils', value: '60', unit: '%', ref: '40 - 75', flag: 'Normal' },
    { name: 'Lymphocytes', value: '30', unit: '%', ref: '20 - 45', flag: 'Normal' },
    { name: 'Monocytes', value: '5', unit: '%', ref: '2 - 10', flag: 'Normal' },
    { name: 'Eosinophils', value: '4', unit: '%', ref: '1 - 6', flag: 'Normal' },
    { name: 'Basophils', value: '1', unit: '%', ref: '0 - 1', flag: 'Normal' },
    { name: 'Platelet Count', value: '250000', unit: '/cumm', ref: '150000 - 450000', flag: 'Normal' },
    { name: 'ESR (Westergren)', value: '12', unit: 'mm/1st hr', ref: '0 - 15', flag: 'Normal' },
  ],
  LIPID: [
    { name: 'Total Cholesterol', value: '185', unit: 'mg/dL', ref: '< 200', flag: 'Normal' },
    { name: 'Triglycerides (TG)', value: '140', unit: 'mg/dL', ref: '< 150', flag: 'Normal' },
    { name: 'HDL Cholesterol', value: '45', unit: 'mg/dL', ref: '> 40', flag: 'Normal' },
    { name: 'LDL Cholesterol (Friedewald)', value: '112', unit: 'mg/dL', ref: '< 100', flag: 'High' },
    { name: 'VLDL Cholesterol', value: '28', unit: 'mg/dL', ref: '< 30', flag: 'Normal' },
  ],
  LFT: [
    { name: 'Total Bilirubin', value: '0.9', unit: 'mg/dL', ref: '0.2 - 1.2', flag: 'Normal' },
    { name: 'Direct Bilirubin', value: '0.2', unit: 'mg/dL', ref: '0.0 - 0.3', flag: 'Normal' },
    { name: 'SGPT / ALT', value: '32', unit: 'U/L', ref: '10 - 40', flag: 'Normal' },
    { name: 'SGOT / AST', value: '28', unit: 'U/L', ref: '10 - 38', flag: 'Normal' },
    { name: 'Alkaline Phosphatase (ALP)', value: '85', unit: 'U/L', ref: '44 - 147', flag: 'Normal' },
    { name: 'Total Protein', value: '7.2', unit: 'g/dL', ref: '6.0 - 8.3', flag: 'Normal' },
    { name: 'Serum Albumin', value: '4.2', unit: 'g/dL', ref: '3.5 - 5.0', flag: 'Normal' },
    { name: 'Serum Globulin', value: '3.0', unit: 'g/dL', ref: '2.0 - 3.5', flag: 'Normal' },
    { name: 'A:G Ratio', value: '1.4', unit: 'ratio', ref: '1.2 - 2.2', flag: 'Normal' },
  ],
};

const USG_MACROS = {
  normal:
    '<h4>ULTRASONOGRAPHY REPORT</h4><p><strong>Liver:</strong> Normal in size and echotexture. No focal lesion seen.</p><p><strong>Gallbladder:</strong> Well-distended, wall thickness normal, no calculus.</p><p><strong>Kidneys:</strong> Both kidneys are normal in size, shape and cortical thickness.</p><p><strong>Impression:</strong> Normal study.</p>',
  fattyLiver:
    '<h4>ULTRASONOGRAPHY REPORT</h4><p><strong>Liver:</strong> Mildly enlarged with diffusely increased parenchymal echogenicity suggestive of Grade-I Fatty Liver.</p><p><strong>Gallbladder:</strong> Normal wall thickness, no calculus.</p><p><strong>Impression:</strong> Grade-I Fatty infiltration of liver.</p>',
};

export function LabPage() {
  const [tab, setTab] = useState<'queue' | 'entry'>('queue');
  const [samples, setSamples] = useState<LabSample[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [selectedSample, setSelectedSample] = useState<LabSample | null>(null);
  const [params, setParams] = useState<ParamRow[]>([]);
  const [narrativeHtml, setNarrativeHtml] = useState('');
  const [padMode, setPadMode] = useState(false);
  const [padMarginMm, setPadMarginMm] = useState(38);
  const [printPadMode, setPrintPadMode] = useState(false);
  const [printTopMm, setPrintTopMm] = useState(38);
  const [printBottomMm, setPrintBottomMm] = useState(25);
  const [printReport, setPrintReport] = useState<LabSample | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSamples = () => {
    apiFetch<{ samples: LabSample[] }>('/api/lab/samples')
      .then((res) => setSamples(res.samples))
      .catch(() => {});
  };

  useEffect(() => {
    loadSamples();
  }, []);

  const filteredSamples = useMemo(() => {
    return samples.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        s.sample_barcode.toLowerCase().includes(q) ||
        s.invoice_no.toLowerCase().includes(q) ||
        s.patient_name.toLowerCase().includes(q) ||
        s.short_code.toLowerCase().includes(q)
      );
    });
  }, [samples, statusFilter, query]);

  const openEditor = (s: LabSample) => {
    setSelectedSample(s);
    setPadMode(Boolean(s.preprinted_pad_mode));
    setPadMarginMm(s.pad_top_margin_mm || 35);

    const ageYears = s.dob ? Math.max(0, Math.floor((Date.now() - new Date(s.dob).getTime()) / (365.25 * 86400000))) : 30;
    const isFemale = (s.gender || '').toLowerCase() === 'female';
    const isChild = ageYears < 12;

    if (s.category === 'Imaging') {
      setNarrativeHtml(s.narrative_html || USG_MACROS.normal);
      setParams([]);
    } else {
      try {
        const parsed = s.result_json ? JSON.parse(s.result_json) : null;
        if (parsed?.parameters) {
          setParams(parsed.parameters);
        } else {
          const defaultList = (DEFAULT_PARAMS_BY_CODE[s.short_code] || [
            { name: s.test_name, value: '', unit: 'mg/dL', ref: 'Normal', flag: 'Normal' },
          ]).map((p) => {
            let ref = p.ref;
            if (s.short_code === 'CBC') {
              if (p.name.includes('Hemoglobin')) ref = isChild ? '11.0 - 14.0' : isFemale ? '12.0 - 15.0' : '13.0 - 17.0';
              else if (p.name.includes('ESR')) ref = isFemale ? '0 - 20' : '0 - 15';
              else if (p.name.includes('Total WBC')) ref = isChild ? '5000 - 13000' : '4000 - 11000';
            } else if (s.short_code === 'LIPID') {
              if (p.name.includes('HDL')) ref = isFemale ? '> 50' : '> 40';
            }
            return { ...p, ref };
          });
          setParams(defaultList);
        }
      } catch {
        setParams([]);
      }
      setNarrativeHtml('');
    }
    setTab('entry');
  };

  const handleStatusChange = async (s: LabSample, nextStatus: LabSample['status']) => {
    setError(null);
    try {
      await apiFetch(`/api/lab/samples/${s.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      loadSamples();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update blocked');
    }
  };

  const handleSaveResult = async (verify: boolean) => {
    if (!selectedSample) return;
    setError(null);
    try {
      await apiFetch(`/api/lab/samples/${selectedSample.id}/result`, {
        method: 'PUT',
        body: JSON.stringify({
          result_json: selectedSample.category === 'Pathology' ? JSON.stringify({ parameters: params }) : null,
          narrative_html: selectedSample.category === 'Imaging' ? narrativeHtml : null,
          preprinted_pad_mode: padMode,
          pad_top_margin_mm: padMarginMm,
          status: verify ? 'Verified' : 'Result_Entered',
        }),
      });
      loadSamples();
      setTab('queue');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save result');
    }
  };

  const handleClearDueAndUnlock = async (s: LabSample) => {
    setError(null);
    try {
      await apiFetch(`/api/invoices/${s.invoice_id}/collect-due`, {
        method: 'POST',
        body: JSON.stringify({ amount: s.due_amount, payment_method: 'Cash' }),
      });
      loadSamples();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear due');
    }
  };

  // Auto-calculate Clinical Formulas (LIPID, CBC, LFT)
  const updateParamValue = (idx: number, val: string) => {
    setParams((prev) => {
      const next = prev.map((p, i) => (i === idx ? { ...p, value: val } : p));

      // LIPID Profile: Friedewald LDL & VLDL
      if (selectedSample?.short_code === 'LIPID') {
        const tc = Number(next[0]?.value || 0);
        const tg = Number(next[1]?.value || 0);
        const hdl = Number(next[2]?.value || 0);
        if (tc > 0 && tg > 0 && hdl > 0) {
          const ldl = Math.round(tc - hdl - tg / 5);
          const vldl = Math.round(tg / 5);
          if (next[3]) next[3] = { ...next[3], value: String(ldl), flag: ldl >= 100 ? 'High' : 'Normal' };
          if (next[4]) next[4] = { ...next[4], value: String(vldl), flag: vldl > 30 ? 'High' : 'Normal' };
        }
      }

      // CBC: MCV, MCH, MCHC
      if (selectedSample?.short_code === 'CBC') {
        const hb = Number(next[0]?.value || 0);
        const rbc = Number(next[1]?.value || 0);
        const pcv = Number(next[2]?.value || 0);
        if (rbc > 0 && pcv > 0 && next[3]) {
          const mcv = ((pcv * 10) / rbc).toFixed(1);
          const mcvNum = Number(mcv);
          next[3] = { ...next[3], value: mcv, flag: mcvNum < 80 ? 'Low' : mcvNum > 100 ? 'High' : 'Normal' };
        }
        if (hb > 0 && rbc > 0 && next[4]) {
          const mch = ((hb * 10) / rbc).toFixed(1);
          const mchNum = Number(mch);
          next[4] = { ...next[4], value: mch, flag: mchNum < 27 ? 'Low' : mchNum > 33 ? 'High' : 'Normal' };
        }
        if (hb > 0 && pcv > 0 && next[5]) {
          const mchc = ((hb * 100) / pcv).toFixed(1);
          const mchcNum = Number(mchc);
          next[5] = { ...next[5], value: mchc, flag: mchcNum < 32 ? 'Low' : mchcNum > 36 ? 'High' : 'Normal' };
        }
      }

      // LFT: Globulin & A:G Ratio
      if (selectedSample?.short_code === 'LFT') {
        const tp = Number(next[5]?.value || 0);
        const alb = Number(next[6]?.value || 0);
        if (tp > 0 && alb > 0) {
          const glob = Number((tp - alb).toFixed(2));
          if (next[7]) next[7] = { ...next[7], value: String(glob), flag: glob < 2.0 ? 'Low' : glob > 3.5 ? 'High' : 'Normal' };
          if (glob > 0 && next[8]) {
            const ag = Number((alb / glob).toFixed(2));
            next[8] = { ...next[8], value: String(ag), flag: ag < 1.2 ? 'Low' : ag > 2.2 ? 'High' : 'Normal' };
          }
        }
      }

      return next;
    });
  };

  const cbcDiffSum = useMemo(() => {
    if (selectedSample?.short_code !== 'CBC') return null;
    const neu = Number(params[7]?.value || 0);
    const lym = Number(params[8]?.value || 0);
    const mon = Number(params[9]?.value || 0);
    const eos = Number(params[10]?.value || 0);
    const bas = Number(params[11]?.value || 0);
    return neu + lym + mon + eos + bas;
  }, [selectedSample, params]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200 rounded-lg p-1">
          <button
            onClick={() => setTab('queue')}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium ${
              tab === 'queue' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sample Queue &amp; Barcode Status
          </button>
          <button
            onClick={() => setTab('entry')}
            disabled={!selectedSample}
            className={`px-4 py-1.5 rounded-md text-body-sm font-medium disabled:opacity-40 ${
              tab === 'entry' ? 'bg-primary text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Parameter Result Entry &amp; Macros
          </button>
        </div>

        {error && (
          <div className="px-3 py-1.5 rounded-md bg-red-50 border border-red-200 text-body-sm text-red-700 font-medium">
            {error}
          </div>
        )}
      </div>

      {tab === 'queue' ? (
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...STEPS] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-full text-label-sm font-medium border ${
                    statusFilter === st
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Scan sample barcode or invoice..."
                className="w-full pl-9 pr-3 py-1.5 rounded-md border border-slate-200 text-body-sm"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-label-md text-slate-500">
                  <th className="py-2 pr-3">Sample Barcode</th>
                  <th className="py-2 pr-3">Patient</th>
                  <th className="py-2 pr-3">Test</th>
                  <th className="py-2 pr-3">Workflow Stepper</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-body-sm">
                {filteredSamples.map((s) => {
                  const hasDue = s.due_amount > 0;
                  return (
                    <tr key={s.id}>
                      <td className="py-3 pr-3">
                        <div className="font-mono font-semibold text-primary">{s.sample_barcode}</div>
                        <div className="text-label-sm text-slate-500">{s.invoice_no}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium">{s.patient_name}</div>
                        <div className="text-label-sm text-slate-500">
                          {formatAgeFromDob(s.dob)} · {s.gender}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium">
                          {s.short_code} — {s.test_name}
                        </div>
                        <div className="text-label-sm text-slate-500">{s.sample_type}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-1">
                          {STEPS.map((st, idx) => {
                            const reached = STEPS.indexOf(s.status) >= idx;
                            return (
                              <span
                                key={st}
                                className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                                  reached ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-400'
                                }`}
                              >
                                {st.split('_')[0]}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 text-right space-x-1.5">
                        {s.status === 'Billed' && (
                          <button
                            onClick={() => handleStatusChange(s, 'Sample_Collected')}
                            className="px-2.5 py-1 rounded bg-primary-light text-primary border border-primary-border text-label-sm font-medium"
                          >
                            Collect Sample
                          </button>
                        )}
                        <button
                          onClick={() => openEditor(s)}
                          className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 text-label-sm font-medium hover:bg-slate-200"
                        >
                          Enter / Edit
                        </button>
                        {hasDue ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled
                              title={`Hard Lock: Invoice due ${formatBDT(s.due_amount)}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-slate-400 text-label-sm font-medium cursor-not-allowed"
                            >
                              <Lock className="w-3 h-3" />
                              Print
                            </button>
                            <button
                              type="button"
                              onClick={() => handleClearDueAndUnlock(s)}
                              className="px-2.5 py-1 rounded bg-red-50 text-red-700 text-label-sm font-semibold border border-red-200 hover:bg-red-100"
                            >
                              Clear Due to Unlock Print ({formatBDT(s.due_amount)})
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setPrintPadMode(Boolean(s.preprinted_pad_mode));
                              setPrintTopMm(s.pad_top_margin_mm || 38);
                              setPrintBottomMm(25);
                              setPrintReport(s);
                              if (s.status === 'Verified') handleStatusChange(s, 'Delivered');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-white text-label-sm font-semibold hover:bg-primary-dark shadow-xs"
                          >
                            <Printer className="w-3 h-3" />
                            Print
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        selectedSample && (
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-headline-md">
                  {selectedSample.patient_name} — {selectedSample.short_code} ({selectedSample.test_name})
                </h2>
                <p className="text-label-sm text-slate-500">
                  Barcode: {selectedSample.sample_barcode} · Age/Sex: {formatAgeFromDob(selectedSample.dob)} /{' '}
                  {selectedSample.gender}
                </p>
              </div>

              {/* Pre-Printed Letterhead Pad Margin Mode Toggle */}
              <div className="flex items-center gap-3 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                <label className="flex items-center gap-2 text-body-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={padMode}
                    onChange={(e) => setPadMode(e.target.checked)}
                    className="rounded text-primary focus:ring-primary"
                  />
                  Pre-Printed Pad Margin Mode
                </label>
                {padMode && (
                  <div className="flex items-center gap-1.5 text-label-sm">
                    <span>Top:</span>
                    <input
                      type="number"
                      value={padMarginMm}
                      onChange={(e) => setPadMarginMm(Number(e.target.value))}
                      className="w-16 px-2 py-0.5 border border-slate-200 rounded bg-white"
                    />
                    <span>mm</span>
                  </div>
                )}
              </div>
            </div>

            {cbcDiffSum !== null && (
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-body-sm font-medium text-slate-700">WBC Differential Auto-Sum:</span>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-semibold border ${
                    cbcDiffSum === 100
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {cbcDiffSum}% {cbcDiffSum === 100 ? '✓ Balanced (100%)' : '⚠ Must equal 100%'}
                </span>
              </div>
            )}

            {selectedSample.category === 'Pathology' ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-label-md text-slate-500">
                    <th className="py-2 pr-3">Parameter Name</th>
                    <th className="py-2 pr-3">Result Input</th>
                    <th className="py-2 pr-3">Unit</th>
                    <th className="py-2 pr-3">Reference Range (Age/Sex)</th>
                    <th className="py-2">Flag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-body-sm">
                  {params.map((p, idx) => (
                    <tr key={p.name}>
                      <td className="py-2.5 pr-3 font-medium">{p.name}</td>
                      <td className="py-2.5 pr-3">
                        <input
                          type="text"
                          value={p.value}
                          onChange={(e) => updateParamValue(idx, e.target.value)}
                          className="w-32 px-2.5 py-1 rounded border border-slate-200 font-semibold"
                        />
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">{p.unit}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{p.ref}</td>
                      <td className="py-2.5">
                        <select
                          value={p.flag}
                          onChange={(e) =>
                            setParams((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, flag: e.target.value as ParamRow['flag'] } : row
                              )
                            )
                          }
                          className={`px-2 py-1 rounded text-label-sm font-medium border ${
                            p.flag === 'Normal'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          <option value="Normal">Normal</option>
                          <option value="High">High</option>
                          <option value="Low">Low</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-label-md text-slate-600">Insert Macro:</span>
                  <button
                    type="button"
                    onClick={() => setNarrativeHtml(USG_MACROS.normal)}
                    className="px-3 py-1 rounded bg-emerald-50 text-emerald-700 text-label-sm font-medium border border-emerald-200"
                  >
                    Normal Whole Abdomen
                  </button>
                  <button
                    type="button"
                    onClick={() => setNarrativeHtml(USG_MACROS.fattyLiver)}
                    className="px-3 py-1 rounded bg-amber-50 text-amber-700 text-label-sm font-medium border border-amber-200"
                  >
                    Grade-I Fatty Liver
                  </button>
                </div>
                <textarea
                  rows={10}
                  value={narrativeHtml}
                  onChange={(e) => setNarrativeHtml(e.target.value)}
                  className="w-full p-3 rounded-lg border border-slate-200 font-mono text-xs"
                />
              </div>
            )}

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => handleSaveResult(false)}
                className="px-4 py-2 rounded-md border border-slate-200 text-body-sm font-medium hover:bg-slate-50"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => handleSaveResult(true)}
                className="px-4 py-2 rounded-md bg-primary text-white text-body-sm font-semibold hover:bg-primary-dark shadow-xs"
              >
                Verify &amp; Approve Report
              </button>
            </div>
          </div>
        )
      )}

      {/* Printable Lab Report Modal (Mode A: Pre-Printed Pad vs Mode B: Full Branded PDF) */}
      <PrintModal
        open={Boolean(printReport)}
        title={`Lab Report — ${printReport?.sample_barcode || ''}`}
        onClose={() => setPrintReport(null)}
        paperClass="print-a4"
        hideFooterBrand={printPadMode}
      >
        {printReport && (
          <div>
            {/* Print Mode Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 p-2.5 rounded-lg bg-slate-50 border border-slate-200 no-print">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPrintPadMode(false)}
                  className={`px-3 py-1 rounded text-label-sm font-medium ${
                    !printPadMode ? 'bg-primary text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  Mode B: Full Branded PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintPadMode(true)}
                  className={`px-3 py-1 rounded text-label-sm font-medium ${
                    printPadMode ? 'bg-primary text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  Mode A: Pre-Printed Pad
                </button>
              </div>
              {printPadMode && (
                <div className="flex items-center gap-3 text-label-sm">
                  <label className="flex items-center gap-1">
                    Top (mm):
                    <input
                      type="number"
                      value={printTopMm}
                      onChange={(e) => setPrintTopMm(Number(e.target.value))}
                      className="w-14 px-1.5 py-0.5 border border-slate-200 rounded bg-white"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    Bottom (mm):
                    <input
                      type="number"
                      value={printBottomMm}
                      onChange={(e) => setPrintBottomMm(Number(e.target.value))}
                      className="w-14 px-1.5 py-0.5 border border-slate-200 rounded bg-white"
                    />
                  </label>
                </div>
              )}
            </div>

            <div
              style={{
                paddingTop: printPadMode ? `${printTopMm}mm` : '0mm',
                paddingBottom: printPadMode ? `${printBottomMm}mm` : '0mm',
              }}
            >
              {!printPadMode && (
                <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3 mb-4">
                  <div>
                    <div className="font-bold text-lg text-primary-dark">MEDIDESK HDMS — CLINICAL LABORATORY</div>
                    <div className="text-xs text-slate-600">
                      Department of {printReport.department} · Mirpur-10, Dhaka · mehediit.com
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <BarcodeSvg value={printReport.sample_barcode} height={28} />
                    <QrCodeSvg value={`https://medidesk.mehediit.com/verify/${printReport.sample_barcode}`} size={48} />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs border border-slate-300 p-2.5 rounded mb-4">
                <div>
                  <strong>Patient:</strong> {printReport.patient_name} ({printReport.patient_id})
                </div>
                <div>
                  <strong>Sample ID:</strong> {printReport.sample_barcode}
                </div>
                <div>
                  <strong>Age / Gender:</strong> {formatAgeFromDob(printReport.dob)} / {printReport.gender}
                </div>
                <div>
                  <strong>Invoice:</strong> {printReport.invoice_no}
                </div>
              </div>

              {printReport.category === 'Imaging' ? (
                <div
                  className="text-sm space-y-2"
                  dangerouslySetInnerHTML={{ __html: printReport.narrative_html || '<p>No findings entered.</p>' }}
                />
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-y border-slate-400">
                      <th className="py-1.5 text-left">Test Parameter</th>
                      <th className="py-1.5 text-left">Result</th>
                      <th className="py-1.5 text-left">Unit</th>
                      <th className="py-1.5 text-left">Reference Range</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      (printReport.result_json
                        ? JSON.parse(printReport.result_json).parameters
                        : []) as ParamRow[]
                    ).map((p) => (
                      <tr key={p.name} className="border-b border-slate-200">
                        <td className="py-1.5 font-medium">{p.name}</td>
                        <td className={`py-1.5 font-bold ${p.flag !== 'Normal' ? 'text-red-600' : ''}`}>
                          {p.value} {p.flag !== 'Normal' ? `(${p.flag})` : ''}
                        </td>
                        <td className="py-1.5">{p.unit}</td>
                        <td className="py-1.5">{p.ref}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {!printPadMode && (
                <div className="grid grid-cols-2 gap-10 pt-12 mt-6 text-xs text-center">
                  <div className="border-t border-slate-400 pt-1.5">
                    <div className="font-semibold">Md. Kamrul Islam (B.Sc in MLT)</div>
                    <div className="text-slate-500">Medical Technologist (Lab)</div>
                  </div>
                  <div className="border-t border-slate-400 pt-1.5">
                    <div className="font-semibold">
                      {printReport.category === 'Imaging'
                        ? 'Dr. Farhana Rahman, MBBS, MD (Radiology)'
                        : 'Prof. Dr. A. K. M. Hasan, MBBS, FCPS (Pathology)'}
                    </div>
                    <div className="text-slate-500">
                      Consultant {printReport.category === 'Imaging' ? 'Radiologist' : 'Pathologist'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </PrintModal>
    </div>
  );
}

