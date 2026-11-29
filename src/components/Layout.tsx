import { useEffect, useState, type ReactNode } from 'react';
import type { RoutePath, ShiftSession, UserRole, UserSession } from '../types';
import { RefreshCw, LogOut, Menu, X, Download, WifiOff, CheckCircle2 } from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { useSyncStatus } from '../hooks/useSyncStatus';

interface LayoutProps {
  currentPath: RoutePath;
  onNavigate: (path: RoutePath) => void;
  user: UserSession;
  shift: ShiftSession | null;
  syncedAt: string | null;
  onSyncCache: () => void;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  path: RoutePath;
  label: string;
  icon: string;
  shortcut?: string;
  shortLabel?: string;
  roles: UserRole[];
}> = [
    { path: '/dashboard', label: 'Dashboard', shortLabel: 'Home', icon: 'dashboard', roles: ['Admin', 'Reception', 'Lab', 'Pharmacy'] },
    { path: '/billing', label: 'Test Billing', shortLabel: 'Billing', icon: 'receipt_long', shortcut: 'F1', roles: ['Admin', 'Reception'] },
    { path: '/doctors', label: 'Doctor Serials', shortLabel: 'Doctors', icon: 'stethoscope', shortcut: 'F2', roles: ['Admin', 'Reception'] },
    { path: '/lab', label: 'Lab Reports', shortLabel: 'Lab', icon: 'biotech', shortcut: 'F3', roles: ['Admin', 'Lab'] },
    { path: '/commissions', label: 'Commissions', shortLabel: 'PC Cut', icon: 'percent', roles: ['Admin'] },
    { path: '/pharmacy', label: 'Pharmacy POS', shortLabel: 'POS', icon: 'local_pharmacy', shortcut: 'F4', roles: ['Admin', 'Pharmacy'] },
    { path: '/accounts', label: 'Cash Handover', shortLabel: 'Accounts', icon: 'account_balance_wallet', shortcut: 'F5', roles: ['Admin', 'Reception', 'Pharmacy'] },
  ];

export function Layout({
  currentPath,
  onNavigate,
  user,
  shift,
  syncedAt,
  onSyncCache,
  onLogout,
  children,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { canInstall, promptInstall } = usePwaInstall();
  const { status: syncStatus, pendingCount, syncNow } = useSyncStatus();

  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const canAccess = (path: RoutePath) => {
    const item = NAV_ITEMS.find((n) => n.path === path);
    return item ? item.roles.includes(user.role) : false;
  };

  // Global keyboard shortcuts F1..F5 with RBAC enforcement
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'F1' && canAccess('/billing')) {
        e.preventDefault();
        onNavigate('/billing');
      } else if (e.key === 'F2' && canAccess('/doctors')) {
        e.preventDefault();
        onNavigate('/doctors');
      } else if (e.key === 'F3' && canAccess('/lab')) {
        e.preventDefault();
        onNavigate('/lab');
      } else if (e.key === 'F4' && canAccess('/pharmacy')) {
        e.preventDefault();
        onNavigate('/pharmacy');
      } else if (e.key === 'F5' && canAccess('/accounts')) {
        e.preventDefault();
        onNavigate('/accounts');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onNavigate, user.role]);

  const handleNavClick = (path: RoutePath) => {
    onNavigate(path);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row text-[#0F172A]">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Desktop Fixed + Mobile Slide-over Drawer) */}
      <aside
        className={`fixed top-0 bottom-0 left-0 w-64 bg-white border-r border-[#E2E8F0] z-50 flex flex-col py-5 transition-transform duration-200 ease-in-out no-print ${mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        <div className="px-5 mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7C3AED] text-white flex items-center justify-center font-bold text-lg shadow-sm">
              M
            </div>
            <div>
              <div className="text-base text-[#0F172A] leading-tight font-bold tracking-tight">Mehedi IT Solution</div>
              <div className="inline-flex items-center mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F5F3FF] text-[#7C3AED] border border-[#EDE9FE]">
                MediDesk HDMS
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const active = currentPath === item.path;
            return (
              <button
                key={item.path}
                onClick={() => handleNavClick(item.path)}
                className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-sm transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-purple-500/20 ${active
                    ? 'bg-[#7C3AED] text-white font-semibold shadow-xs'
                    : 'text-[#475569] hover:bg-[#F5F3FF] hover:text-[#7C3AED]'
                  }`}
              >
                <span className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {item.shortcut && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                  >
                    {item.shortcut}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-4 pt-3 border-t border-[#E2E8F0] space-y-2.5">
          <div className="bg-[#F5F3FF] rounded-lg p-3 border border-[#EDE9FE]">
            <div className="flex items-center justify-between text-xs text-[#475569]">
              <span className="font-medium text-[#0F172A]">Zero-Read Cache</span>
              <button
                onClick={onSyncCache}
                title="Refresh local catalog cache"
                className="text-[#7C3AED] hover:text-[#6D28D9] hover:underline inline-flex items-center gap-1 font-semibold"
              >
                <RefreshCw className="w-3 h-3" />
                Sync
              </button>
            </div>
            <div className="text-[11px] text-[#475569] font-medium mt-0.5 truncate">
              {syncedAt ? `Synced ${new Date(syncedAt).toLocaleTimeString()}` : 'Not synced'}
            </div>
          </div>

          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 hover:bg-slate-50 font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          >
            <LogOut className="w-4 h-4" />
            Switch Shift / Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-64 flex-1 flex flex-col min-w-0 w-full min-h-screen">
        {/* Topbar */}
        <header className="sticky top-0 h-16 bg-white border-b border-[#E2E8F0] z-30 flex items-center justify-between px-4 sm:px-6 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              aria-label="Open sidebar menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F5F3FF] text-[#7C3AED] border border-[#EDE9FE] shrink-0">
              MediDesk HDMS
            </span>
            {shift && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {shift.shift_name} Shift
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {canInstall && (
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5F3FF] border border-[#EDE9FE] text-[#7C3AED] hover:bg-[#EDE9FE] text-xs font-semibold transition-colors"
                title="Install MediDesk HDMS as an offline app"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void syncNow()}
              title="Click to sync pending offline changes now"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                syncStatus === 'offline'
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : syncStatus === 'syncing'
                  ? 'bg-[#F5F3FF] border-[#EDE9FE] text-[#7C3AED]'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              {syncStatus === 'offline' ? (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Offline Mode ({pendingCount} Pending)</span>
                  <span className="md:hidden">{pendingCount}</span>
                </>
              ) : syncStatus === 'syncing' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden md:inline">Syncing...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">
                    Online &amp; Synced{pendingCount > 0 ? ` (${pendingCount})` : ''}
                  </span>
                </>
              )}
            </button>

            <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#475569] mr-2">
              <span>Shortcuts:</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">F1</kbd>
              <span>Bill</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">F2</kbd>
              <span>Serial</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">F3</kbd>
              <span>Lab</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">F4</kbd>
              <span>POS</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200">F5</kbd>
              <span>Cash</span>
            </div>

            <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-[#E2E8F0]">
              <div className="text-right hidden sm:block">
                <div className="text-sm font-semibold text-[#0F172A] leading-tight">{user.full_name}</div>
                <div className="text-xs text-[#7C3AED] font-medium">{user.role}</div>
              </div>
              <div
                title={`${user.full_name} (${user.role})`}
                className="w-8 h-8 rounded-full bg-[#7C3AED] text-white flex items-center justify-center text-sm font-semibold shadow-xs"
              >
                {user.full_name.charAt(0)}
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 pb-20 lg:pb-6 min-w-0">{children}</main>

        {/* Footer */}
        <footer className="px-4 sm:px-6 py-3.5 border-t border-[#E2E8F0] bg-white text-center text-xs text-[#475569] no-print pb-16 lg:pb-3.5">
          Powered by Mehedi IT Solution (mehediit.com) | Hotline: 01788326333
        </footer>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E2E8F0] lg:hidden flex items-center justify-around py-1.5 px-1 shadow-floating no-print">
        {visibleNavItems.filter((item) => item.path !== '/commissions').map((item) => {
          const active = currentPath === item.path;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate(item.path)}
              className={`flex flex-col items-center justify-center flex-1 py-1 rounded-lg transition-colors duration-150 ${active ? 'text-[#7C3AED] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
            >
              <span className="material-symbols-outlined text-[20px] leading-none mb-0.5">{item.icon}</span>
              <span className="text-[10px] leading-tight">{item.shortLabel || item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
