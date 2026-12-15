'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

/* ---------------- Ikon (SVG inline, tanpa library tambahan) ---------------- */
type IconProps = { className?: string };
const base = (d: ReactNode, cls = 'h-5 w-5') =>
  function Icon({ className }: IconProps) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className ?? cls}>
        {d}
      </svg>
    );
  };

export const IconBucket = base(<><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6l1.6 12.2C5.8 19.8 8.6 21 12 21s6.2-1.2 6.4-2.8L20 6" /></>);
export const IconFolder = base(<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.4l2 2h8.6A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z" />);
export const IconUpload = base(<><path d="M12 16V4" /><path d="M7 9l5-5 5 5" /><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16" /></>);
export const IconSearch = base(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>);
export const IconTrash = base(<><path d="M4 7h16" /><path d="M9 7V4.5h6V7" /><path d="M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7" /></>, 'h-4 w-4');
export const IconPlus = base(<><path d="M12 5v14" /><path d="M5 12h14" /></>, 'h-4 w-4');
export const IconDownload = base(<><path d="M12 4v12" /><path d="M7 11l5 5 5-5" /><path d="M5 20h14" /></>, 'h-4 w-4');
export const IconExternal = base(<><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" /></>, 'h-4 w-4');
export const IconGlobe = base(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18" /></>, 'h-3.5 w-3.5');
export const IconRefresh = base(<><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 5v6h-6" /></>, 'h-4 w-4');

/** Ikon berdasarkan jenis file. */
export function FileBadge({ name }: { name: string }) {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, [string, string]> = {
    pdf: ['PDF', 'bg-red-50 text-red-600 ring-red-100'],
    docx: ['DOC', 'bg-blue-50 text-blue-600 ring-blue-100'],
    xlsx: ['XLS', 'bg-emerald-50 text-emerald-600 ring-emerald-100'],
    jpg: ['JPG', 'bg-amber-50 text-amber-600 ring-amber-100'],
    jpeg: ['JPG', 'bg-amber-50 text-amber-600 ring-amber-100'],
  };
  const [label, cls] = map[ext] ?? ['FILE', 'bg-slate-50 text-slate-600 ring-slate-100'];
  return (
    <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold ring-1 ${cls}`}>
      {label}
    </span>
  );
}

/* ---------------- Modal ---------------- */
export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={onClose}>
      <div className="card w-full max-w-md p-6 shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <h2 className="mb-4 text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Toast / notifikasi ---------------- */
type Toast = { id: number; type: 'success' | 'error'; text: string };
const ToastCtx = createContext<(type: Toast['type'], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((type: Toast['type'], text: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, type, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 right-5 z-[60] flex w-80 flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            className={`rounded-lg px-4 py-3 text-sm shadow-lg ring-1 ${
              t.type === 'success' ? 'bg-emerald-600 text-white ring-emerald-700' : 'bg-red-600 text-white ring-red-700'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Menyorot kata kunci pada teks hasil pencarian. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return <>{text}</>;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return (
    <>
      {text.split(re).map((part, i) =>
        terms.includes(part.toLowerCase()) ? <mark key={i}>{part}</mark> : <span key={i}>{part}</span>,
      )}
    </>
  );
}

export function Spinner() {
  return <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />;
}
