import type { ReactNode } from 'react';
import { Printer, X } from 'lucide-react';

interface PrintModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  widthClass?: string;
  paperClass?: 'print-80mm' | 'print-a5' | 'print-a4';
  hideFooterBrand?: boolean;
  children: ReactNode;
}

export function PrintModal({
  open,
  title,
  onClose,
  widthClass = 'max-w-2xl',
  paperClass = 'print-a4',
  hideFooterBrand = false,
  children,
}: PrintModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div
        className={`bg-white rounded-xl border border-purple-100 shadow-floating w-full ${widthClass} max-h-[96dvh] flex flex-col my-auto`}
      >
        <div className="flex items-center justify-between px-3 sm:px-5 py-3 border-b border-slate-200 no-print shrink-0">
          <h3 className="text-body-md sm:text-headline-md text-on-surface font-semibold truncate mr-2">{title}</h3>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-white text-body-sm font-semibold hover:bg-primary-dark transition-colors shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden xs:inline">Print Document</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Close print preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div id="hdms-print-area" className={`p-3 sm:p-6 overflow-y-auto bg-white flex-1 ${paperClass}`}>
          {children}
          {!hideFooterBrand && (
            <div className="mt-5 pt-2 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-500 font-medium">
              MediDesk HDMS — Designed &amp; Developed by Mehedi IT Solution (mehediit.com)
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
