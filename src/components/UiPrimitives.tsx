import React from 'react';
import { X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-6 shadow-2xl animate-modal-in">
        <div className="flex items-start justify-between gap-4 mb-3">
          <h2 id="confirm-title" className="text-lg font-extrabold font-[Manrope] text-[#14243A] dark:text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-[#718096] dark:text-slate-400 leading-relaxed mb-6">
          {description}
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-[#172437] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 rounded-lg text-sm font-semibold text-white transition-all active:scale-[0.98] disabled:opacity-60 ${
              destructive
                ? 'bg-[#E45858] hover:bg-[#c94545]'
                : 'bg-[#14243A] hover:bg-[#1D3250] dark:bg-[#12A878] dark:hover:bg-[#0E8E65]'
            }`}
          >
            {loading ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="animate-section-in rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-6 py-16 text-center">
      <div className="animate-float-gentle mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#12A878] shadow-inner">
        {icon}
      </div>
      <h3 className="text-base font-extrabold font-[Manrope] text-[#14243A] dark:text-white mb-1.5">
        {title}
      </h3>
      <p className="text-sm text-[#718096] dark:text-slate-400 max-w-md mx-auto mb-6 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] shadow-sm transition-all active:scale-[0.98]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden">
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg skeleton-shimmer" />
              <div className="h-4 w-32 rounded skeleton-shimmer" />
            </div>
            <div className="h-4 w-48 rounded skeleton-shimmer hidden sm:block" />
            <div className="h-4 w-20 rounded skeleton-shimmer" />
            <div className="h-4 w-24 rounded skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FullScreenLoader({ label = 'Loading BillMate AI...' }: { label?: string }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#F7F9FC] dark:bg-[#0B1220]">
      <div className="animate-float-gentle">
        <BrandLogo size={42} />
      </div>
      <div className="h-1 w-36 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full w-full rounded-full skeleton-shimmer" />
      </div>
      <p className="text-sm text-[#718096] dark:text-slate-400">{label}</p>
    </div>
  );
}

export function SurfaceCard({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] ${className}`}
    >
      {children}
    </div>
  );
}

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`rounded-xl skeleton-shimmer ${className}`} aria-hidden="true" />;
}
