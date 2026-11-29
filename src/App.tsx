import { useCallback, useEffect, useRef, useState } from 'react';
import { Layout } from './components/Layout';
import { hydrateDexieFromBootstrap, initializeLocalDatabase } from './db/localDb';
import { rebuildSearchIndexes } from './db/searchIndex';
import { apiFetch } from './lib/api';
import {
  clearStoredSession,
  getBootstrapCache,
  getStoredSession,
  setBootstrapCache,
  setStoredSession,
} from './lib/cache';
import { AccountsPage } from './pages/AccountsPage';
import { BillingPage } from './pages/BillingPage';
import { CommissionsPage } from './pages/CommissionsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { LabPage } from './pages/LabPage';
import { LoginPage } from './pages/LoginPage';
import { PharmacyPage } from './pages/PharmacyPage';
import type { BootstrapCache, RoutePath, ShiftSession, UserRole, UserSession } from './types';

const VALID_PATHS: RoutePath[] = [
  '/',
  '/login',
  '/dashboard',
  '/billing',
  '/doctors',
  '/lab',
  '/commissions',
  '/pharmacy',
  '/accounts',
];

const ROLE_ALLOWED_ROUTES: Record<UserRole, RoutePath[]> = {
  Admin: ['/dashboard', '/billing', '/doctors', '/lab', '/commissions', '/pharmacy', '/accounts'],
  Reception: ['/dashboard', '/billing', '/doctors', '/accounts'],
  Lab: ['/dashboard', '/lab'],
  Pharmacy: ['/dashboard', '/pharmacy', '/accounts'],
};

function getInitialPath(): RoutePath {
  const p = window.location.pathname as RoutePath;
  return VALID_PATHS.includes(p) ? p : '/';
}

export default function App() {
  const [session, setSession] = useState<{ user: UserSession; shift: ShiftSession } | null>(() =>
    getStoredSession<{ user: UserSession; shift: ShiftSession }>()
  );
  const [cache, setCache] = useState<BootstrapCache | null>(() => getBootstrapCache());
  const [currentPath, setCurrentPath] = useState<RoutePath>(getInitialPath);
  const isSyncingRef = useRef(false);

  useEffect(() => {
    void initializeLocalDatabase().then(() => rebuildSearchIndexes());
  }, []);

  // Strict 1-minute Cloudflare cache sync + version-aware cache purge
  const syncCatalogCache = useCallback(
    async (force = false): Promise<BootstrapCache | null> => {
      if (isSyncingRef.current) return cache;
      isSyncingRef.current = true;
      try {
        let needsFetch = force || !cache;
        let vParam = '';

        if (!needsFetch) {
          try {
            const ver = await apiFetch<{ catalog_version: string; server_time: string }>(
              '/api/auth/version'
            );
            if (ver.catalog_version && ver.catalog_version !== cache?.catalog_version) {
              needsFetch = true;
              vParam = `?v=${encodeURIComponent(ver.catalog_version)}`;
            }
          } catch {
            // Version check fallback
          }
        }

        if (needsFetch) {
          const fresh = await apiFetch<BootstrapCache>(`/api/auth/bootstrap${vParam}`);
          setBootstrapCache(fresh);
          setCache(fresh);
          await hydrateDexieFromBootstrap(fresh);
          await rebuildSearchIndexes();
          return fresh;
        }
        return cache;
      } catch (err) {
        console.warn('Catalog cache sync failed:', err);
        return cache;
      } finally {
        isSyncingRef.current = false;
      }
    },
    [cache]
  );

  // Background 60-second polling interval
  useEffect(() => {
    if (!session) return;

    if (!cache) {
      syncCatalogCache(true);
    }

    const intervalId = window.setInterval(() => {
      syncCatalogCache(false);
    }, 60_000);

    return () => window.clearInterval(intervalId);
  }, [session, cache, syncCatalogCache]);

  // Instant refresh on window focus / tab switch
  useEffect(() => {
    if (!session) return;

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        syncCatalogCache(false);
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [session, syncCatalogCache]);

  useEffect(() => {
    const onPopState = () => setCurrentPath(getInitialPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: RoutePath) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
  }, []);

  // Route-level auth & RBAC guard: unauthenticated users always land on /
  useEffect(() => {
    if (!session) {
      if (window.location.pathname !== '/') {
        window.history.replaceState({}, '', '/');
      }
      if (currentPath !== '/') {
        setCurrentPath('/');
      }
      return;
    }

    if (currentPath === '/' || currentPath === '/login') {
      navigate('/dashboard');
      return;
    }

    const allowed = ROLE_ALLOWED_ROUTES[session.user.role];
    if (allowed && !allowed.includes(currentPath)) {
      navigate('/dashboard');
    }
  }, [session, currentPath, navigate]);

  const handleLoginSuccess = async (user: UserSession, shift: ShiftSession) => {
    const nextSession = { user, shift };
    setStoredSession(nextSession);
    setSession(nextSession);
    await syncCatalogCache(true);
    navigate('/dashboard');
  };

  const handleLogout = () => {
    clearStoredSession();
    setSession(null);
    navigate('/');
  };

  if (!session || currentPath === '/' || currentPath === '/login') {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  const activeCache: BootstrapCache = cache || {
    syncedAt: new Date().toISOString(),
    tests_catalog: [],
    doctors: [],
    referrers_pc: [],
    pharmacy_medicines: [],
    pharmacy_batches: [],
    activeShift: session.shift,
  };

  return (
    <Layout
      currentPath={currentPath}
      onNavigate={navigate}
      user={session.user}
      shift={activeCache.activeShift || session.shift}
      syncedAt={cache?.syncedAt || null}
      onSyncCache={() => syncCatalogCache(true)}
      onLogout={handleLogout}
    >
      {currentPath === '/dashboard' && <DashboardPage onNavigate={navigate} />}
      {currentPath === '/billing' && (
        <BillingPage
          cache={activeCache}
          onPreCheckoutSync={() => syncCatalogCache(true)}
        />
      )}
      {currentPath === '/doctors' && <DoctorsPage cache={activeCache} />}
      {currentPath === '/lab' && <LabPage />}
      {currentPath === '/commissions' && <CommissionsPage cache={activeCache} />}
      {currentPath === '/pharmacy' && (
        <PharmacyPage
          cache={activeCache}
          onRefreshCache={() => syncCatalogCache(true)}
          onPreCheckoutSync={() => syncCatalogCache(true)}
        />
      )}
      {currentPath === '/accounts' && <AccountsPage />}
    </Layout>
  );
}
