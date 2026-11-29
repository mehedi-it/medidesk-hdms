import { localDb, type SyncQueueRow } from '../db/localDb';

export type SyncStatus = 'synced' | 'offline' | 'syncing';

export async function enqueueSync(
  table: string,
  recordId: string,
  op: 'upsert' | 'delete',
  payload: unknown
): Promise<void> {
  const now = new Date().toISOString();
  const row: SyncQueueRow = {
    id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    table,
    op,
    recordId,
    payload: JSON.stringify(payload),
    clientUpdatedAt: now,
    status: 'pending',
  };
  await localDb.sync_queue.put(row);
}

export async function getPendingSyncCount(): Promise<number> {
  return localDb.sync_queue.where('status').equals('pending').count();
}

export async function runSyncNow(): Promise<{ synced: number; error?: string }> {
  if (!navigator.onLine) {
    return { synced: 0, error: 'Offline' };
  }

  const pending = await localDb.sync_queue.where('status').equals('pending').toArray();
  if (pending.length === 0) {
    return { synced: 0 };
  }

  // Deduplicate queued updates to the same table:recordId before flushing
  const latestMap = new Map<string, SyncQueueRow>();
  for (const item of pending) {
    latestMap.set(`${item.table}:${item.recordId}`, item);
  }
  const deduplicated = Array.from(latestMap.values());

  try {
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: deduplicated }),
    });

    if (!res.ok) {
      throw new Error(`Sync HTTP ${res.status}`);
    }

    const now = new Date().toISOString();
    await localDb.sync_queue.bulkPut(
      pending.map((item) => ({
        ...item,
        status: 'synced' as const,
        syncedAt: now,
      }))
    );

    // Prune resolved sync_queue rows older than 24 hours
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const staleIds = await localDb.sync_queue
      .filter((item) => item.status === 'synced' && Boolean(item.syncedAt && item.syncedAt < cutoff))
      .primaryKeys();
    if (staleIds.length > 0) {
      await localDb.sync_queue.bulkDelete(staleIds);
    }

    return { synced: deduplicated.length };
  } catch (err) {
    return {
      synced: 0,
      error: err instanceof Error ? err.message : 'Sync failed',
    };
  }
}

export async function exportFullBackupJson(): Promise<string> {
  const [
    users,
    patients,
    doctors,
    doctor_serials,
    referrers_pc,
    tests_catalog,
    invoices,
    invoice_items,
    lab_samples_reports,
    commission_ledger,
    pharmacy_medicines,
    pharmacy_batches,
    pharmacy_sales,
    pharmacy_sale_items,
    cash_ledger,
    system_settings,
  ] = await Promise.all([
    localDb.users.toArray(),
    localDb.patients.toArray(),
    localDb.doctors.toArray(),
    localDb.doctor_serials.toArray(),
    localDb.referrers_pc.toArray(),
    localDb.tests_catalog.toArray(),
    localDb.invoices.toArray(),
    localDb.invoice_items.toArray(),
    localDb.lab_samples_reports.toArray(),
    localDb.commission_ledger.toArray(),
    localDb.pharmacy_medicines.toArray(),
    localDb.pharmacy_batches.toArray(),
    localDb.pharmacy_sales.toArray(),
    localDb.pharmacy_sale_items.toArray(),
    localDb.cash_ledger.toArray(),
    localDb.system_settings.toArray(),
  ]);

  return JSON.stringify(
    {
      app: 'MediDesk HDMS by Mehedi IT Solution',
      exportedAt: new Date().toISOString(),
      version: 1,
      data: {
        users,
        patients,
        doctors,
        doctor_serials,
        referrers_pc,
        tests_catalog,
        invoices,
        invoice_items,
        lab_samples_reports,
        commission_ledger,
        pharmacy_medicines,
        pharmacy_batches,
        pharmacy_sales,
        pharmacy_sale_items,
        cash_ledger,
        system_settings,
      },
    },
    null,
    2
  );
}

export async function restoreFullBackupJson(jsonText: string): Promise<number> {
  const parsed = JSON.parse(jsonText) as { data?: Record<string, unknown[]> };
  const data = parsed.data;
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid MediDesk HDMS backup file format');
  }

  let restoredCount = 0;
  await localDb.transaction(
    'rw',
    [
      localDb.users,
      localDb.patients,
      localDb.doctors,
      localDb.doctor_serials,
      localDb.referrers_pc,
      localDb.tests_catalog,
      localDb.invoices,
      localDb.invoice_items,
      localDb.lab_samples_reports,
      localDb.commission_ledger,
      localDb.pharmacy_medicines,
      localDb.pharmacy_batches,
      localDb.pharmacy_sales,
      localDb.pharmacy_sale_items,
      localDb.cash_ledger,
      localDb.system_settings,
    ],
    async () => {
      const pairs: Array<[keyof typeof localDb, string]> = [
        ['users', 'users'],
        ['patients', 'patients'],
        ['doctors', 'doctors'],
        ['doctor_serials', 'doctor_serials'],
        ['referrers_pc', 'referrers_pc'],
        ['tests_catalog', 'tests_catalog'],
        ['invoices', 'invoices'],
        ['invoice_items', 'invoice_items'],
        ['lab_samples_reports', 'lab_samples_reports'],
        ['commission_ledger', 'commission_ledger'],
        ['pharmacy_medicines', 'pharmacy_medicines'],
        ['pharmacy_batches', 'pharmacy_batches'],
        ['pharmacy_sales', 'pharmacy_sales'],
        ['pharmacy_sale_items', 'pharmacy_sale_items'],
        ['cash_ledger', 'cash_ledger'],
        ['system_settings', 'system_settings'],
      ];
      for (const [tableKey, prop] of pairs) {
        const rows = data[prop];
        if (Array.isArray(rows) && rows.length > 0) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (localDb[tableKey] as any).bulkPut(rows);
          restoredCount += rows.length;
        }
      }
    }
  );
  return restoredCount;
}
