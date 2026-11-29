import { useCallback, useEffect, useState } from 'react';
import { getPendingSyncCount, runSyncNow, type SyncStatus } from '../lib/syncEngine';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>(() =>
    typeof navigator !== 'undefined' && navigator.onLine ? 'synced' : 'offline'
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  const refreshPending = useCallback(async () => {
    const cnt = await getPendingSyncCount();
    setPendingCount(cnt);
    return cnt;
  }, []);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine) {
      setStatus('offline');
      await refreshPending();
      return { synced: 0, error: 'Offline' };
    }
    setStatus('syncing');
    const res = await runSyncNow();
    const remaining = await refreshPending();
    if (res.error) {
      setStatus('offline');
    } else {
      setStatus(remaining > 0 ? 'offline' : 'synced');
      if (res.synced > 0) {
        setLastSyncAt(new Date().toISOString());
      }
    }
    return res;
  }, [refreshPending]);

  useEffect(() => {
    void refreshPending();

    const onOnline = () => {
      void getPendingSyncCount().then((cnt) => {
        setPendingCount(cnt);
        if (cnt > 0) {
          void syncNow();
        } else {
          setStatus('synced');
        }
      });
    };

    const onOffline = () => {
      setStatus('offline');
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    // Poll local IndexedDB pending count every 2s (0 network calls)
    const countTimer = window.setInterval(() => {
      void refreshPending();
      if (!navigator.onLine) {
        setStatus('offline');
      }
    }, 2000);

    // Batched 5-minute sync only when online & sync_queue is non-empty
    const syncTimer = window.setInterval(() => {
      if (navigator.onLine) {
        void getPendingSyncCount().then((cnt) => {
          if (cnt > 0) void syncNow();
        });
      }
    }, FIVE_MINUTES_MS);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.clearInterval(countTimer);
      window.clearInterval(syncTimer);
    };
  }, [refreshPending, syncNow]);

  return {
    status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : status,
    pendingCount,
    lastSyncAt,
    syncNow,
  };
}
