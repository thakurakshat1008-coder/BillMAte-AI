import React, { useEffect, useMemo, useState } from 'react';
import { Search, ArrowRight, X } from 'lucide-react';

export interface QuickSearchAction {
  id: string;
  label: string;
  group: string;
  hint?: string;
  run: () => void;
}

export function StudioQuickSearch({
  open,
  onClose,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  actions: QuickSearchAction[];
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        (a.hint || '').toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 backdrop-blur-[2px] p-4 pt-20 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Studio Command Search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] shadow-2xl overflow-hidden animate-page-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <Search className="w-4 h-4 text-[#718096] shrink-0" />
          <input
            autoFocus
            aria-label="Quick search input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bills, clients, schedules, or jump to a view..."
            className="flex-1 bg-transparent text-sm text-[#14243A] dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="p-1 text-[#718096] hover:text-[#14243A] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#718096]">No matching actions found.</p>
          ) : (
            filtered.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  a.run();
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#14243A] dark:text-white truncate">{a.label}</p>
                  <p className="text-[11px] text-[#718096] truncate">
                    {a.group}
                    {a.hint ? ` · ${a.hint}` : ''}
                  </p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#718096] shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
