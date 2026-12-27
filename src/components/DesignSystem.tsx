import React from 'react';
import { Search } from 'lucide-react';
import { Tilt3DCard } from './MotionEffects';

/**
 * Reusable metric KPI card with crisp tabular typography and optional icon & helper line.
 */
export function MetricCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'default',
  loading = false,
}: {
  label: string;
  value: string;
  sublabel?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'emerald' | 'amber' | 'danger' | 'navy';
  loading?: boolean;
}) {
  const toneClass =
    tone === 'emerald'
      ? 'text-[#0E8E65] dark:text-[#34D399]'
      : tone === 'amber'
      ? 'text-[#C27803] dark:text-[#FBBF24]'
      : tone === 'danger'
      ? 'text-[#E45858] dark:text-[#F87171]'
      : 'text-[#14243A] dark:text-white';

  const iconBg =
    tone === 'emerald'
      ? 'bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#12A878]'
      : tone === 'amber'
      ? 'bg-[#E8A23B]/12 text-[#C27803] dark:text-[#FBBF24]'
      : tone === 'danger'
      ? 'bg-[#E45858]/10 text-[#E45858] dark:text-[#F87171]'
      : 'bg-slate-100 dark:bg-slate-800 text-[#14243A] dark:text-slate-200';

  return (
    <Tilt3DCard
      maxTilt={4}
      className="card-lift rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4 sm:p-5 flex flex-col justify-between gap-2 animate-section-in"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#718096] dark:text-slate-400 truncate">{label}</p>
        {icon && (
          <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg shrink-0 transition-transform duration-300 ${iconBg}`}>
            {icon}
          </span>
        )}
      </div>
      <div>
        <p className={`text-xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums truncate ${toneClass}`}>
          {loading ? '—' : value}
        </p>
        {sublabel && (
          <p className="text-[11px] text-[#718096] dark:text-slate-500 mt-0.5 truncate">{sublabel}</p>
        )}
      </div>
    </Tilt3DCard>
  );
}

/**
 * Reusable section card container with optional header bar & action slot.
 */
export function SectionCard({
  title,
  description,
  action,
  padded = false,
  className = '',
  children,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  padded?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`animate-section-in rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111A2B] shadow-[0_1px_2px_rgba(20,36,58,0.03)] transition-colors ${className}`}
    >
      {(title || action) && (
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-100 dark:border-slate-800/80">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-bold text-[#14243A] dark:text-white tracking-[-0.01em] truncate">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-xs text-[#718096] dark:text-slate-400 mt-0.5 truncate">{description}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={padded ? 'p-5 sm:p-6' : ''}>{children}</div>
    </section>
  );
}

/**
 * Minimal, crisp status indicator with tiny colored dot (avoids heavy pill clutter).
 */
export function StatusDotLabel({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'emerald' | 'blue' | 'amber' | 'danger';
}) {
  const styles = {
    neutral: { dot: 'bg-slate-400', text: 'text-[#64748B] dark:text-slate-400' },
    emerald: { dot: 'bg-[#12A878]', text: 'text-[#0E8E65] dark:text-[#34D399]' },
    blue: { dot: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400' },
    amber: { dot: 'bg-[#E8A23B]', text: 'text-[#C27803] dark:text-[#FBBF24]' },
    danger: { dot: 'bg-[#E45858]', text: 'text-[#C53030] dark:text-[#F87171]' },
  }[tone];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${styles.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

/**
 * Reusable filter/search toolbar with consistent input geometry.
 */
export function FilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  children,
}: {
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-3">
      {onSearchChange !== undefined && (
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchValue || ''}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1220] pl-9 pr-3 py-2 text-sm text-[#172437] dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#12A878]/25 focus:border-[#12A878] transition-colors"
          />
        </div>
      )}
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/**
 * Consistent button primitives.
 */
export function ActionButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'emerald' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const sizes = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm';
  const variants = {
    primary: 'bg-[#14243A] hover:bg-[#1D3250] dark:bg-[#12A878] dark:hover:bg-[#0E8E65] text-white shadow-sm',
    emerald: 'bg-[#12A878] hover:bg-[#0E8E65] text-white shadow-sm',
    secondary:
      'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-[#14243A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800',
    danger: 'bg-[#E45858] hover:bg-[#c94545] text-white',
    ghost: 'text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
  }[variant];

  return (
    <button
      {...props}
      className={`btn-sheen inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all active:scale-[0.98] disabled:opacity-55 disabled:pointer-events-none whitespace-nowrap ${sizes} ${variants} ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Consistent horizontal-scroll table wrapper.
 */
export function DataTableContainer({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden shadow-[0_1px_2px_rgba(20,36,58,0.03)]">
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}
