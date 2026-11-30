import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Search, X } from 'lucide-react';
import { schoolService } from '../../services/schoolService';

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  completed: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  rejected: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  dispatched: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  resolved: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  available: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  shared: 'bg-gray-100 text-gray-600 ring-gray-500/20',
  unavailable: 'bg-gray-100 text-gray-600 ring-gray-500/20',
};

const PRIORITY_STYLES: Record<string, string> = {
  critical: 'bg-rose-600 text-white',
  high: 'bg-orange-100 text-orange-800',
  medium: 'bg-yellow-100 text-yellow-800',
  low: 'bg-gray-100 text-gray-700',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${
        STATUS_STYLES[status] ?? STATUS_STYLES.pending
      }`}
    >
      {status.replace(/[-_]/g, ' ')}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
        PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.low
      }`}
    >
      {priority}
    </span>
  );
}

export function StatTile({
  label,
  value,
  icon: Icon,
  tone = 'indigo',
  hint,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ElementType;
  tone?: 'indigo' | 'amber' | 'emerald' | 'rose' | 'sky';
  hint?: string;
}) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600',
    amber: 'bg-amber-50 text-amber-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
    sky: 'bg-sky-50 text-sky-600',
  };
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <span className={`rounded-lg p-2 ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ElementType;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 px-6 py-12 text-center">
      <Icon className="h-10 w-10 text-gray-300" />
      <h3 className="mt-3 font-semibold text-gray-900">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-gray-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
        {description && <p className="mt-1 text-sm text-gray-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
              <button onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-6 py-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export const inputClass =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:bg-gray-50 disabled:text-gray-500';

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0);

export function timeAgo(date: string | Date) {
  const seconds = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const units: [number, string][] = [
    [60, 'minute'],
    [3600, 'hour'],
    [86400, 'day'],
    [2592000, 'month'],
    [31536000, 'year'],
  ];
  let label = 'minute';
  let size = 60;
  for (const [unitSize, unitLabel] of units) {
    if (seconds >= unitSize) {
      size = unitSize;
      label = unitLabel;
    }
  }
  const value = Math.floor(seconds / size);
  return `${value} ${label}${value === 1 ? '' : 's'} ago`;
}

export interface PickedSchool {
  udise: string;
  name: string;
  district?: string;
  state?: string;
}

const NO_FILTERS = { category: '', state: '', gradeLevels: [], type: '', performanceBand: '', facilities: [] };

/** Search schools by name or UDISE code (for super admins acting on behalf of a school). */
export function SchoolPicker({
  value,
  onChange,
  placeholder = 'Search by school name or UDISE code…',
}: {
  value: PickedSchool | null;
  onChange: (school: PickedSchool | null) => void;
  placeholder?: string;
}) {
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<PickedSchool[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (term.trim().length < 2) {
      setResults([]);
      return;
    }
    let stale = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const { schools } = await schoolService.searchSchools(term.trim(), NO_FILTERS, 1, 8);
        if (!stale) {
          setResults(
            schools
              .filter((s) => s.schoolUDISECode)
              .map((s) => ({ udise: String(s.schoolUDISECode), name: s.name, district: s.district, state: s.state }))
          );
          setOpen(true);
        }
      } finally {
        if (!stale) setLoading(false);
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [term]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!container.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-gray-900">{value.name}</p>
          <p className="text-xs text-gray-600">
            UDISE {value.udise}
            {value.district && ` · ${value.district}, ${value.state}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="ml-3 rounded-full p-1 text-gray-500 hover:bg-white"
          aria-label="Change school"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative" ref={container}>
      <input
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        className={`${inputClass} pr-9`}
        placeholder={placeholder}
      />
      {loading ? (
        <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-gray-400" />
      ) : (
        <Search className="absolute right-3 top-2.5 h-4 w-4 text-gray-400" />
      )}
      {open && term.trim().length >= 2 && !loading && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border bg-white py-1 shadow-lg">
          {results.length === 0 ? (
            <li className="px-3 py-2 text-sm text-gray-500">No schools found</li>
          ) : (
            results.map((school) => (
              <li key={school.udise}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(school);
                    setTerm('');
                    setOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-indigo-50"
                >
                  <p className="truncate text-sm font-medium text-gray-900">{school.name}</p>
                  <p className="text-xs text-gray-500">
                    UDISE {school.udise} · {school.district}, {school.state}
                  </p>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
