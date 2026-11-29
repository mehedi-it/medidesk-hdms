import { useState, type ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import { exportFullBackupJson, restoreFullBackupJson } from '../lib/syncEngine';

export function OfflineBackupCard() {
  const [status, setStatus] = useState<string | null>(null);

  const handleDownload = async () => {
    const json = await exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medidesk-hdms-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus('Full JSON backup downloaded.');
  };

  const handleRestore = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = await restoreFullBackupJson(text);
      setStatus(`Restored ${count} local records from backup.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Failed to restore backup');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
      <div>
        <h2 className="text-base font-bold text-[#0F172A]">Offline Backup &amp; Restore</h2>
        <p className="text-sm text-[#475569] mt-0.5">
          Export all local IndexedDB tables to JSON or restore from a saved backup file.
        </p>
        {status && <p className="text-xs font-medium text-[#7C3AED] mt-1.5">{status}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => void handleDownload()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-medium transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>Download Full JSON Backup</span>
        </button>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer transition-colors">
          <Upload className="w-4 h-4" />
          <span>Restore Backup</span>
          <input type="file" accept=".json,application/json" onChange={handleRestore} className="hidden" />
        </label>
      </div>
    </section>
  );
}
