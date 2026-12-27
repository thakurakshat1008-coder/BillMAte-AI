import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Users,
  Package,
  CreditCard,
  Repeat,
  Receipt,
  BarChart3,
  Percent,
  BellRing,
  Bell,
  ScanLine,
  Sparkles,
  UserPlus,
  Plug,
  Crown,
  Building2,
  Settings,
  Shield,
  HelpCircle,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Plus,
  Search,
  ChevronDown,
  Check,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { CommandPalette } from './CommandPalette';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { listInvoices, listProducts, listReminders, updateUserProfile } from '../services/storageService';
import { formatCompactNumber, getTodayIso } from '../utils/formatters';

interface NavGroup {
  heading: string;
  items: Array<{ label: string; to: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Overview',
    items: [
      { label: 'Dashboard', to: '/app/dashboard', icon: LayoutDashboard },
      { label: 'AI Copilot', to: '/app/copilot', icon: Sparkles },
    ],
  },
  {
    heading: 'Sales',
    items: [
      { label: 'Invoices', to: '/app/invoices', icon: FileText },
      { label: 'Customers', to: '/app/customers', icon: Users },
      { label: 'Products & Services', to: '/app/products', icon: Package },
      { label: 'Payments', to: '/app/payments', icon: CreditCard },
      { label: 'Recurring Invoices', to: '/app/invoices?filter=recurring', icon: Repeat },
    ],
  },
  {
    heading: 'Management',
    items: [
      { label: 'AI Bill Scanner', to: '/app/scanner', icon: ScanLine },
      { label: 'Expenses', to: '/app/expenses', icon: Receipt },
      { label: 'GST & Tax', to: '/app/reports?tab=gst', icon: Percent },
      { label: 'Reports', to: '/app/reports', icon: BarChart3 },
      { label: 'Reminders', to: '/app/reminders', icon: BellRing },
    ],
  },
  {
    heading: 'Workspace',
    items: [
      { label: 'Team Management', to: '/app/team', icon: UserPlus },
      { label: 'Integrations', to: '/app/integrations', icon: Plug },
      { label: 'Plan & Usage', to: '/app/subscription', icon: Crown },
    ],
  },
  {
    heading: 'Settings',
    items: [
      { label: 'Business Profile', to: '/app/settings', icon: Building2 },
      { label: 'Invoice Settings', to: '/app/settings?tab=invoice', icon: Settings },
      { label: 'Help & Support', to: '/app/settings?tab=security', icon: HelpCircle },
    ],
  },
];

const QUICK_CREATE_LINKS = [
  { label: 'New GST Invoice', to: '/app/invoices/new', icon: FileText },
  { label: 'Ask AI Copilot', to: '/app/copilot', icon: Sparkles },
  { label: 'Scan Supplier Bill', to: '/app/scanner', icon: ScanLine },
  { label: 'Add Customer', to: '/app/customers', icon: Users },
  { label: 'Add Product', to: '/app/products', icon: Package },
  { label: 'Record Expense', to: '/app/expenses', icon: Receipt },
];

interface AlertItem {
  id: string;
  title: string;
  detail: string;
  to: string;
  tone: 'danger' | 'warning' | 'info';
}

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [bizOpen, setBizOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  const quickRef = useRef<HTMLDivElement | null>(null);
  const bizRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const { business, businesses, subscription, user, isAdmin, logout, setActiveBusiness } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load real workspace alerts for Notification Center
  useEffect(() => {
    if (!business) {
      setAlerts([]);
      return;
    }
    let active = true;
    const today = getTodayIso();
    const soon = new Date(`${today}T00:00:00Z`);
    soon.setUTCDate(soon.getUTCDate() + 7);
    const soonIso = soon.toISOString().slice(0, 10);

    Promise.all([
      listInvoices(business.id, business.ownerId),
      listReminders(business.id, business.ownerId),
      listProducts(business.id, business.ownerId),
    ])
      .then(([invs, rems, prods]) => {
        if (!active) return;
        const next: AlertItem[] = [];
        const overdue = invs.filter(
          (i) => i.status !== 'cancelled' && i.status !== 'draft' && i.balanceDuePaise > 0 && (i.status === 'overdue' || i.dueDate < today)
        );
        if (overdue.length > 0) {
          const sum = overdue.reduce((s, i) => s + i.balanceDuePaise, 0);
          next.push({
            id: 'overdue',
            title: `${overdue.length} overdue invoice(s)`,
            detail: `${formatCompactNumber(sum, business.currency)} pending past due date`,
            to: '/app/invoices?filter=overdue',
            tone: 'danger',
          });
        }
        const dueSoon = invs.filter(
          (i) => i.status !== 'cancelled' && i.status !== 'draft' && i.balanceDuePaise > 0 && i.dueDate >= today && i.dueDate <= soonIso
        );
        if (dueSoon.length > 0) {
          next.push({
            id: 'due-soon',
            title: `${dueSoon.length} invoice(s) due within 7 days`,
            detail: 'Review or schedule gentle payment reminders',
            to: '/app/reminders',
            tone: 'warning',
          });
        }
        const lowStock = prods.filter(
          (p) => p.active && p.trackInventory && typeof p.stockQuantity === 'number' && p.stockQuantity <= (p.lowStockThreshold ?? 5)
        );
        if (lowStock.length > 0) {
          next.push({
            id: 'low-stock',
            title: `${lowStock.length} low-stock item(s)`,
            detail: lowStock.slice(0, 2).map((p) => p.name).join(', '),
            to: '/app/products',
            tone: 'warning',
          });
        }
        const unconfiguredRems = rems.filter((r) => r.status === 'not_sent_unconfigured' || r.status === 'scheduled');
        if (unconfiguredRems.length > 0) {
          next.push({
            id: 'reminders',
            title: `${unconfiguredRems.length} pending reminder(s)`,
            detail: 'Open Reminders to review or send',
            to: '/app/reminders',
            tone: 'info',
          });
        }
        setAlerts(next);
      })
      .catch(() => {
        if (active) setAlerts([]);
      });
    return () => {
      active = false;
    };
  }, [business, location.pathname]);

  // Close popovers on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (quickOpen && quickRef.current && !quickRef.current.contains(target)) setQuickOpen(false);
      if (bizOpen && bizRef.current && !bizRef.current.contains(target)) setBizOpen(false);
      if (notifOpen && notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [quickOpen, bizOpen, notifOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleSwitchBusiness = async (biz: typeof businesses[number]) => {
    setActiveBusiness(biz);
    setBizOpen(false);
    if (user) {
      try {
        await updateUserProfile(user.uid, { defaultBusinessId: biz.id });
      } catch {
        // Non-fatal preference sync error
      }
    }
    navigate('/app/dashboard');
  };

  const userInitials = (user?.displayName || business?.ownerName || user?.email || 'B')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const planLabel = subscription
    ? `${subscription.planId.charAt(0).toUpperCase()}${subscription.planId.slice(1)} · ${subscription.status}`
    : 'Free workspace';

  const renderNav = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 shrink-0">
        <Link to="/app/dashboard" onClick={onNavigate} className="overflow-hidden">
          <BrandLogo size={28} wordmark={!collapsed} />
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-[#718096] hover:text-[#14243A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* Quick Search Trigger inside sidebar */}
      {!collapsed && (
        <div className="px-3 pt-3 pb-1">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B1220] text-xs text-[#718096] hover:border-slate-300 dark:hover:border-slate-700 hover:text-[#14243A] dark:hover:text-white transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5" />
              <span>Quick jump...</span>
            </span>
            <kbd className="font-[JetBrains_Mono] text-[10px] rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 bg-white dark:bg-[#111A2B]">
              ⌘K
            </kbd>
          </button>
        </div>
      )}

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading}>
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#718096]/90 dark:text-slate-500">
                {group.heading}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isExactQueryMatch = item.to.includes('?')
                  ? `${location.pathname}${location.search}` === item.to
                  : location.pathname === item.to && !location.search;
                return (
                  <li key={item.label}>
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      className={`group relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-all whitespace-nowrap ${
                        isExactQueryMatch
                          ? 'bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#0E8E65] dark:text-[#34D399] font-semibold'
                          : 'text-[#475569] dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/70 hover:text-[#14243A] dark:hover:text-white'
                      }`}
                    >
                      {isExactQueryMatch && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[#12A878]"
                        />
                      )}
                      <item.icon
                        className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-105 ${
                          isExactQueryMatch ? 'text-[#12A878]' : 'text-[#718096] dark:text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {isAdmin && (
          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#718096]/90 dark:text-slate-500">
                Platform
              </p>
            )}
            <NavLink
              to="/admin"
              onClick={onNavigate}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                location.pathname.startsWith('/admin')
                  ? 'bg-[#14243A] text-white dark:bg-[#12A878]'
                  : 'text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Admin Console</span>}
            </NavLink>
          </div>
        )}
      </nav>

      {/* Multi-business Switcher & Account Footer */}
      <div className="border-t border-slate-200/80 dark:border-slate-800 p-3 space-y-2.5 shrink-0 bg-slate-50/50 dark:bg-[#0B1220]/40">
        {!collapsed && (
          <div className="relative" ref={bizRef}>
            <button
              type="button"
              onClick={() => setBizOpen((o) => !o)}
              aria-expanded={bizOpen}
              className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors text-left"
            >
              <div className="h-8 w-8 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white flex items-center justify-center text-xs font-bold shrink-0">
                {userInitials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#14243A] dark:text-white truncate">
                  {business?.name || 'Complete Onboarding'}
                </p>
                <p className="text-[11px] text-[#0E8E65] dark:text-[#34D399] font-semibold truncate">
                  {planLabel}
                </p>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-[#718096] shrink-0 transition-transform ${bizOpen ? 'rotate-180' : ''}`} />
            </button>

            {bizOpen && (
              <div className="absolute bottom-full left-0 right-0 mb-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] shadow-xl py-1.5 z-50">
                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                  Workspaces
                </p>
                <div className="max-h-40 overflow-y-auto">
                  {businesses.map((b) => {
                    const active = b.id === business?.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleSwitchBusiness(b)}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <span className="truncate font-medium text-[#14243A] dark:text-white">{b.name}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#12A878] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1 px-1.5">
                  <Link
                    to="/onboarding"
                    onClick={() => {
                      setBizOpen(false);
                      onNavigate?.();
                    }}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-semibold text-[#12A878] hover:bg-[#E7F8F1] dark:hover:bg-[#12A878]/15"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add / setup business</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
        <div className={`flex items-center gap-1.5 ${collapsed ? 'flex-col' : ''}`}>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-medium text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {!collapsed && (resolvedTheme === 'dark' ? 'Light' : 'Dark')}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-medium text-[#475569] dark:text-slate-300 hover:text-[#E45858] hover:border-[#E45858]/40 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            {!collapsed && 'Log out'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F9FC] dark:bg-[#0B1220] text-[#172437] dark:text-[#E8EEF7] overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0F172A] shrink-0 sticky top-0 h-screen transition-[width] duration-200 no-print ${
          collapsed ? 'w-[72px]' : 'w-[258px]'
        }`}
      >
        {renderNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <aside className="animate-drawer-in relative z-10 w-[268px] max-w-[85vw] bg-white dark:bg-[#0F172A] h-full border-r border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close sidebar"
              className="absolute top-3.5 right-3 p-1.5 rounded-lg text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
            {renderNav(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 dark:border-slate-800 bg-white/88 dark:bg-[#0F172A]/88 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[#172437] dark:text-slate-200 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold font-[Manrope] tracking-[-0.02em] text-[#14243A] dark:text-white truncate leading-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-[#718096] dark:text-slate-400 truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open quick command palette"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1220] text-xs font-medium text-[#718096] hover:text-[#14243A] dark:hover:text-white transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="font-[JetBrains_Mono] text-[10px]">⌘K</span>
            </button>

            {/* Notification Center */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Open notifications"
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-[#475569] dark:text-slate-300 hover:text-[#14243A] dark:hover:text-white transition-colors"
              >
                <Bell className="w-4 h-4" />
                {alerts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#E45858]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] shadow-xl p-3 z-50 animate-page-in">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#718096]">Alerts</p>
                    <span className="text-[11px] text-[#718096] tabular-nums">{alerts.length} active</span>
                  </div>
                  {alerts.length === 0 ? (
                    <p className="text-xs text-[#718096] py-6 text-center">You are all caught up. No overdue bills or low-stock alerts.</p>
                  ) : (
                    <div className="space-y-2">
                      {alerts.map((a) => (
                        <Link
                          key={a.id}
                          to={a.to}
                          onClick={() => setNotifOpen(false)}
                          className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                        >
                          {a.tone === 'danger' ? (
                            <AlertTriangle className="w-4 h-4 text-[#E45858] shrink-0 mt-0.5" />
                          ) : a.tone === 'warning' ? (
                            <Clock className="w-4 h-4 text-[#E8A23B] shrink-0 mt-0.5" />
                          ) : (
                            <BellRing className="w-4 h-4 text-[#12A878] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#14243A] dark:text-white">{a.title}</p>
                            <p className="text-[11px] text-[#718096] dark:text-slate-400 truncate">{a.detail}</p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {actions ? (
              actions
            ) : (
              <div className="relative" ref={quickRef}>
                <button
                  type="button"
                  onClick={() => setQuickOpen((o) => !o)}
                  className="btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs sm:text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] shadow-sm transition-all active:scale-[0.98] whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Quick Create</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${quickOpen ? 'rotate-180' : ''}`} />
                </button>
                {quickOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] shadow-xl py-1.5 z-50 animate-page-in">
                    {QUICK_CREATE_LINKS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setQuickOpen(false)}
                          className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-[#172437] dark:text-slate-200 hover:bg-[#E7F8F1] dark:hover:bg-[#12A878]/15 hover:text-[#0E8E65] dark:hover:text-[#34D399] transition-colors"
                        >
                          <Icon className="w-4 h-4 text-[#12A878]" />
                          <span className="font-medium">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main
          key={`${location.pathname}${location.search}`}
          className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto animate-page-in-3d"
        >
          {children}
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
