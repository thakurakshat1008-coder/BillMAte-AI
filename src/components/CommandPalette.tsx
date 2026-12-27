import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  FileText,
  Plus,
  ScanLine,
  Users,
  Package,
  CreditCard,
  Receipt,
  BellRing,
  BarChart3,
  Settings,
  UserPlus,
  Plug,
  Crown,
  Shield,
  Sun,
  Moon,
  ArrowRight,
  CornerDownLeft,
  Sparkles,
  Percent,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

interface CommandItem {
  id: string;
  label: string;
  group: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isAdmin } = useAuth();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items = useMemo<CommandItem[]>(() => {
    const go = (to: string) => () => {
      navigate(to);
      onClose();
    };
    const base: CommandItem[] = [
      { id: 'new-inv', label: 'Create New Invoice', group: 'Quick Actions', keywords: 'add bill gst create', icon: Plus, action: go('/app/invoices/new') },
      { id: 'copilot', label: 'BillMate AI Copilot', group: 'Quick Actions', keywords: 'ai assistant chat insights ask', icon: Sparkles, action: go('/app/copilot') },
      { id: 'scan', label: 'Scan Supplier Bill (AI)', group: 'Quick Actions', keywords: 'ocr camera pdf upload', icon: ScanLine, action: go('/app/scanner') },
      { id: 'theme', label: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Mode`, group: 'Quick Actions', keywords: 'theme appearance color', icon: resolvedTheme === 'dark' ? Sun : Moon, action: () => { toggleTheme(); onClose(); } },
      { id: 'dash', label: 'Dashboard', group: 'Navigate', keywords: 'home kpi overview cash flow', icon: LayoutDashboard, action: go('/app/dashboard') },
      { id: 'inv', label: 'Invoices', group: 'Navigate', keywords: 'bills sales recurring', icon: FileText, action: go('/app/invoices') },
      { id: 'cust', label: 'Customers', group: 'Navigate', keywords: 'crm clients ledger balance', icon: Users, action: go('/app/customers') },
      { id: 'prod', label: 'Products & Services', group: 'Navigate', keywords: 'catalog sku items price hsn stock', icon: Package, action: go('/app/products') },
      { id: 'pay', label: 'Payments', group: 'Navigate', keywords: 'receipts upi razorpay bank refund', icon: CreditCard, action: go('/app/payments') },
      { id: 'exp', label: 'Expenses', group: 'Navigate', keywords: 'costs spending vendor itc', icon: Receipt, action: go('/app/expenses') },
      { id: 'gst', label: 'GST & Tax Workspace', group: 'Navigate', keywords: 'gstr hsn sac cgst sgst igst tax', icon: Percent, action: go('/app/reports?tab=gst') },
      { id: 'rem', label: 'Reminders', group: 'Navigate', keywords: 'email whatsapp overdue follow up', icon: BellRing, action: go('/app/reminders') },
      { id: 'rep', label: 'Reports & Analytics', group: 'Navigate', keywords: 'analytics export csv pdf profit loss', icon: BarChart3, action: go('/app/reports') },
      { id: 'team', label: 'Team Members', group: 'Workspace', keywords: 'roles invite staff', icon: UserPlus, action: go('/app/team') },
      { id: 'int', label: 'Integrations', group: 'Workspace', keywords: 'api resend whatsapp razorpay', icon: Plug, action: go('/app/integrations') },
      { id: 'sub', label: 'Plan & Usage', group: 'Workspace', keywords: 'free billing limits', icon: Crown, action: go('/app/subscription') },
      { id: 'set', label: 'Settings', group: 'Workspace', keywords: 'profile logo bank upi export appearance', icon: Settings, action: go('/app/settings') },
    ];
    if (isAdmin) {
      base.push({ id: 'admin', label: 'Platform Admin Console', group: 'Workspace', keywords: 'operations tickets audit', icon: Shield, action: go('/admin') });
    }
    return base;
  }, [navigate, onClose, resolvedTheme, toggleTheme, isAdmin]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        i.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (filtered.length ? (idx + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) => (filtered.length ? (idx - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-950/55 backdrop-blur-[2px] no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] shadow-2xl overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <Search className="w-4 h-4 text-[#718096] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or run an action..."
            className="flex-1 bg-transparent text-sm text-[#14243A] dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-[JetBrains_Mono] text-[#718096]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#718096]">No matching commands for “{query}”.</p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.action}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left text-sm transition-colors ${
                    selected
                      ? 'bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#14243A] dark:text-white'
                      : 'text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        selected ? 'text-[#12A878]' : 'text-[#718096] dark:text-slate-400'
                      }`}
                    />
                    <span className="font-medium truncate">{item.label}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-[#718096] dark:text-slate-500">{item.group}</span>
                    {selected ? (
                      <CornerDownLeft className="w-3.5 h-3.5 text-[#12A878]" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5 opacity-0" />
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1220]/70 flex items-center justify-between text-[11px] text-[#718096]">
          <span>Use ↑↓ to navigate, Enter to open</span>
          <span className="font-[JetBrains_Mono]">BillMate AI</span>
        </div>
      </div>
    </div>
  );
}
