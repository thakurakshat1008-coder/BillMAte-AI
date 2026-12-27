import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Plus,
  ScanLine,
  Users,
  FileText,
  ArrowRight,
  AlertCircle,
  TrendingUp,
  Clock,
  CheckCircle2,
  Receipt,
  Wallet,
  Download,
  Target,
  Sparkles,
  Percent,
} from 'lucide-react';
import { toPaise } from '../utils/invoiceMath';
import {
  generateCalculatedInsights,
  isIsoInBounds,
  resolveDateBounds,
  type DateRangePreset,
} from '../utils/analytics';
import { AppShell } from '../components/AppShell';
import { MetricCard, SectionCard, StatusDotLabel } from '../components/DesignSystem';
import { EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import {
  listCustomers,
  listExpenses,
  listInvoices,
  listPayments,
  listProducts,
  listReminders,
} from '../services/storageService';
import type { Customer, Expense, Invoice, PaymentRecord, Product, ReminderRecord } from '../types/models';
import {
  formatCompactNumber,
  formatDateShort,
  formatMoney,
  getTodayIso,
  INVOICE_STATUS_META,
} from '../utils/formatters';

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function statusTone(status: Invoice['status']): 'neutral' | 'emerald' | 'blue' | 'amber' | 'danger' {
  if (status === 'paid') return 'emerald';
  if (status === 'sent') return 'blue';
  if (status === 'partially_paid') return 'amber';
  if (status === 'overdue') return 'danger';
  return 'neutral';
}

export function DashboardPage() {
  const { business, user } = useAuth();
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [reminders, setReminders] = useState<ReminderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [range, setRange] = useState<DateRangePreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [goalPaise, setGoalPaise] = useState(0);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState('');

  useEffect(() => {
    if (!business?.id) return;
    try {
      const saved = Number(window.localStorage.getItem(`billmate_goal_${business.id}`) || '0');
      if (Number.isFinite(saved) && saved > 0) {
        setGoalPaise(saved);
        setGoalInput(String(Math.round(saved / 100)));
      } else {
        setGoalPaise(0);
        setGoalInput('');
      }
    } catch {
      // Ignore storage access errors
    }
  }, [business?.id]);

  const handleSaveGoal = () => {
    if (!business?.id) return;
    const next = Math.max(0, toPaise(goalInput));
    setGoalPaise(next);
    setEditingGoal(false);
    try {
      window.localStorage.setItem(`billmate_goal_${business.id}`, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handleExportCsv = () => {
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const headers = ['Invoice #', 'Customer', 'Issue Date', 'Due Date', 'Status', 'Total', 'Balance Due'];
    const rows = filteredInvoices.map((inv) => [
      inv.invoiceNumber,
      inv.customerName,
      inv.issueDate,
      inv.dueDate,
      inv.status,
      (inv.grandTotalPaise / 100).toFixed(2),
      (inv.balanceDuePaise / 100).toFixed(2),
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(business?.name || 'billmate').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-invoices.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    let active = true;
    async function load() {
      if (!business || !user) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [inv, pay, exp, rem, cust, prod] = await Promise.all([
          listInvoices(business.id, business.ownerId),
          listPayments(business.id, business.ownerId),
          listExpenses(business.id, business.ownerId),
          listReminders(business.id, business.ownerId),
          listCustomers(business.id, business.ownerId),
          listProducts(business.id, business.ownerId),
        ]);
        if (!active) return;
        setInvoices(inv);
        setPayments(pay);
        setExpenses(exp);
        setReminders(rem);
        setCustomers(cust);
        setProducts(prod);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [business, user]);

  const dateBounds = useMemo(
    () => resolveDateBounds(range, customStart, customEnd),
    [range, customStart, customEnd]
  );

  const filteredInvoices = useMemo(
    () => invoices.filter((i) => isIsoInBounds(i.issueDate, dateBounds)),
    [invoices, dateBounds]
  );
  const filteredPayments = useMemo(
    () => payments.filter((p) => isIsoInBounds(p.paymentDate, dateBounds)),
    [payments, dateBounds]
  );
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => isIsoInBounds(e.date, dateBounds)),
    [expenses, dateBounds]
  );

  const metrics = useMemo(() => {
    const today = getTodayIso();
    const todayMs = new Date(`${today}T00:00:00Z`).getTime();

    let totalRevenuePaise = 0;
    let totalOutstandingPaise = 0;
    let overduePaise = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let bucket1to15 = 0;
    let bucket16to30 = 0;
    let bucket30Plus = 0;

    for (const inv of filteredInvoices) {
      if (inv.status === 'cancelled') continue;
      if (inv.status !== 'draft') {
        totalRevenuePaise += inv.grandTotalPaise;
        totalOutstandingPaise += inv.balanceDuePaise;
      }
      if (inv.status === 'paid') {
        paidCount += 1;
      } else if (inv.status !== 'draft') {
        unpaidCount += 1;
      }
      if (
        inv.balanceDuePaise > 0 &&
        (inv.status === 'overdue' || (inv.status !== 'draft' && inv.dueDate < today))
      ) {
        overduePaise += inv.balanceDuePaise;
        const dueMs = new Date(`${inv.dueDate || today}T00:00:00Z`).getTime();
        const days = Math.max(1, Math.floor((todayMs - dueMs) / 86400000));
        if (days <= 15) bucket1to15 += inv.balanceDuePaise;
        else if (days <= 30) bucket16to30 += inv.balanceDuePaise;
        else bucket30Plus += inv.balanceDuePaise;
      }
    }

    const totalExpensesPaise = filteredExpenses.reduce((s, e) => s + e.amountPaise + e.taxPaise, 0);
    const inputGstCreditPaise = filteredExpenses.reduce((s, e) => s + (e.taxPaise || 0), 0);
    const totalCollectedPaise = filteredPayments
      .filter((p) => p.status !== 'refunded' && p.status !== 'failed')
      .reduce((s, p) => s + p.amountPaise, 0);
    const netCashFlowPaise = totalCollectedPaise - totalExpensesPaise;
    const netProfitEstimatePaise = totalRevenuePaise - totalExpensesPaise;
    const collectionRate =
      totalRevenuePaise > 0 ? Math.min(100, Math.round((totalCollectedPaise / totalRevenuePaise) * 100)) : 0;

    let cgstPaise = 0;
    let sgstPaise = 0;
    let igstPaise = 0;
    let totalTaxPaise = 0;
    const statusMap = { paid: 0, sent: 0, partially_paid: 0, overdue: 0, draft: 0 };
    const customerMap = new Map<string, { name: string; totalPaise: number; count: number }>();

    for (const inv of filteredInvoices) {
      if (inv.status === 'cancelled') continue;
      if (inv.status === 'draft') {
        statusMap.draft += 1;
        continue;
      }
      cgstPaise += inv.cgstPaise || 0;
      sgstPaise += inv.sgstPaise || 0;
      igstPaise += inv.igstPaise || 0;
      totalTaxPaise += inv.totalTaxPaise || 0;

      if (inv.status === 'paid') statusMap.paid += 1;
      else if (inv.status === 'partially_paid') statusMap.partially_paid += 1;
      else if (inv.status === 'overdue' || (inv.balanceDuePaise > 0 && inv.dueDate < today)) statusMap.overdue += 1;
      else statusMap.sent += 1;

      const key = (inv.customerName || 'unnamed').trim().toLowerCase();
      const entry = customerMap.get(key) || { name: inv.customerName || 'Unnamed', totalPaise: 0, count: 0 };
      entry.totalPaise += inv.grandTotalPaise;
      entry.count += 1;
      customerMap.set(key, entry);
    }

    const statusBreakdown = [
      { name: 'Paid', value: statusMap.paid, color: '#12A878' },
      { name: 'Sent', value: statusMap.sent, color: '#2563EB' },
      { name: 'Partial', value: statusMap.partially_paid, color: '#E8A23B' },
      { name: 'Overdue', value: statusMap.overdue, color: '#E45858' },
      { name: 'Draft', value: statusMap.draft, color: '#94A3B8' },
    ].filter((s) => s.value > 0);

    const topCustomers = Array.from(customerMap.values())
      .sort((a, b) => b.totalPaise - a.totalPaise)
      .slice(0, 5);

    const methodMap = new Map<string, number>();
    for (const p of filteredPayments) {
      if (p.status === 'refunded' || p.status === 'failed') continue;
      methodMap.set(p.method, (methodMap.get(p.method) || 0) + p.amountPaise);
    }
    const paymentMethods = Array.from(methodMap.entries())
      .map(([method, amountPaise]) => ({ method: method.replace(/_/g, ' '), amountPaise }))
      .sort((a, b) => b.amountPaise - a.amountPaise);

    return {
      totalRevenuePaise,
      totalOutstandingPaise,
      overduePaise,
      paidCount,
      unpaidCount,
      totalExpensesPaise,
      inputGstCreditPaise,
      totalCollectedPaise,
      netCashFlowPaise,
      netProfitEstimatePaise,
      collectionRate,
      bucket1to15,
      bucket16to30,
      bucket30Plus,
      cgstPaise,
      sgstPaise,
      igstPaise,
      totalTaxPaise,
      statusBreakdown,
      topCustomers,
      paymentMethods,
    };
  }, [filteredInvoices, filteredExpenses, filteredPayments]);

  const chartData = useMemo(() => {
    const buckets = new Map<string, { label: string; invoiced: number; collected: number; expenses: number }>();
    const keyFor = (iso: string) => (period === 'yearly' ? iso.slice(0, 4) : iso.slice(0, 7));

    for (const inv of filteredInvoices) {
      if (inv.status === 'cancelled' || inv.status === 'draft') continue;
      const k = keyFor(inv.issueDate || getTodayIso());
      const cur = buckets.get(k) || { label: k, invoiced: 0, collected: 0, expenses: 0 };
      cur.invoiced += Math.round(inv.grandTotalPaise) / 100;
      buckets.set(k, cur);
    }
    for (const pay of filteredPayments) {
      if (pay.status === 'refunded' || pay.status === 'failed') continue;
      const k = keyFor(pay.paymentDate || getTodayIso());
      const cur = buckets.get(k) || { label: k, invoiced: 0, collected: 0, expenses: 0 };
      cur.collected += Math.round(pay.amountPaise) / 100;
      buckets.set(k, cur);
    }
    for (const exp of filteredExpenses) {
      const k = keyFor(exp.date || getTodayIso());
      const cur = buckets.get(k) || { label: k, invoiced: 0, collected: 0, expenses: 0 };
      cur.expenses += Math.round(exp.amountPaise + exp.taxPaise) / 100;
      buckets.set(k, cur);
    }

    return Array.from(buckets.values()).sort((a, b) => a.label.localeCompare(b.label)).slice(-12);
  }, [filteredInvoices, filteredPayments, filteredExpenses, period]);

  const insights = useMemo(
    () =>
      generateCalculatedInsights({
        invoices: filteredInvoices,
        payments: filteredPayments,
        expenses: filteredExpenses,
        products,
        currency: business?.currency || 'INR',
      }),
    [filteredInvoices, filteredPayments, filteredExpenses, products, business?.currency]
  );

  const overdueList = useMemo(() => {
    const today = getTodayIso();
    return invoices
      .filter(
        (i) =>
          i.status !== 'cancelled' &&
          i.status !== 'draft' &&
          i.balanceDuePaise > 0 &&
          (i.status === 'overdue' || i.dueDate < today)
      )
      .slice(0, 5);
  }, [invoices]);

  const currency = business?.currency || 'INR';
  const firstName = (business?.ownerName || user?.displayName || '').split(' ')[0];

  if (!business && !loading) {
    return (
      <AppShell title="Dashboard" subtitle="Finish setting up your workspace to start invoicing">
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="Complete your business profile"
          description="Set up your business name, GSTIN, state, and INR currency preferences so invoices calculate taxes correctly."
          actionLabel="Start Onboarding"
          onAction={() => navigate('/onboarding')}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Dashboard"
      subtitle={
        business
          ? `${getGreeting()}${firstName ? `, ${firstName}` : ''} · ${business.name}${
              business.businessIdea ? ` — ${business.businessIdea}` : ` (${business.currency})`
            }`
          : undefined
      }
    >
      {/* Onboarding incomplete banner */}
      {business && !business.onboardingCompleted && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E8A23B]/40 bg-[#E8A23B]/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5 text-[#172437] dark:text-slate-100">
            <AlertCircle className="w-4 h-4 text-[#C27803] shrink-0" aria-hidden="true" />
            <span>Your business profile setup is at step {business.onboardingStep} of 9.</span>
          </div>
          <Link
            to="/onboarding"
            className="font-semibold text-[#14243A] dark:text-[#34D399] hover:underline whitespace-nowrap"
          >
            Resume onboarding →
          </Link>
        </div>
      )}

      {/* Controls & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as DateRangePreset)}
            aria-label="Select dashboard date range"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-3 py-2 text-xs font-semibold text-[#14243A] dark:text-white"
          >
            <option value="all">All time</option>
            <option value="today">Today</option>
            <option value="this_week">This week</option>
            <option value="this_month">This month</option>
            <option value="last_month">Last month</option>
            <option value="last_3_months">Last 3 months</option>
            <option value="this_fy">This Indian FY (Apr–Mar)</option>
            <option value="custom">Custom range</option>
          </select>
          {range === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                aria-label="Custom start date"
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-2.5 py-1.5 text-xs"
              />
              <span className="text-xs text-[#718096]">→</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                aria-label="Custom end date"
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-2.5 py-1.5 text-xs"
              />
            </div>
          )}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A2B]">
            {(['monthly', 'yearly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap capitalize ${
                  period === p
                    ? 'bg-[#14243A] dark:bg-[#12A878] text-white shadow-sm'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#14243A] dark:hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filteredInvoices.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold text-[#172437] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          <Link
            to="/app/scanner"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold text-[#172437] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ScanLine className="w-3.5 h-3.5 text-[#12A878]" />
            Scan Bill
          </Link>
          <Link
            to="/app/customers"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold text-[#172437] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-[#12A878]" />
            Add Customer
          </Link>
          <Link
            to="/app/invoices/new"
            className="btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-xs font-semibold text-white shadow-sm transition-all active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Invoice
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <MetricCard
          label="Total Billed Revenue"
          value={formatCompactNumber(metrics.totalRevenuePaise, currency)}
          sublabel={`${metrics.paidCount + metrics.unpaidCount} sent invoice(s)`}
          icon={<TrendingUp className="w-4 h-4" />}
          loading={loading}
        />
        <MetricCard
          label="Collected Cash"
          value={formatCompactNumber(metrics.totalCollectedPaise, currency)}
          sublabel={`${metrics.collectionRate}% collection rate`}
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="emerald"
          loading={loading}
        />
        <MetricCard
          label="Outstanding Balance"
          value={formatCompactNumber(metrics.totalOutstandingPaise, currency)}
          sublabel={`${metrics.unpaidCount} unpaid invoice(s)`}
          icon={<Clock className="w-4 h-4" />}
          tone="amber"
          loading={loading}
        />
        <MetricCard
          label="Net Profit Estimate"
          value={formatCompactNumber(metrics.netProfitEstimatePaise, currency)}
          sublabel={`Expenses: ${formatCompactNumber(metrics.totalExpensesPaise, currency)}`}
          icon={<Wallet className="w-4 h-4" />}
          tone={metrics.netProfitEstimatePaise >= 0 ? 'emerald' : 'danger'}
          loading={loading}
        />
      </div>

      {/* Secondary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-[#718096]">GST Output Tax</p>
            <p className="text-sm font-bold font-mono tabular-nums text-[#14243A] dark:text-white mt-0.5">
              {formatCompactNumber(metrics.totalTaxPaise, currency)}
            </p>
          </div>
          <Percent className="w-4 h-4 text-[#12A878]" />
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-[#718096]">GST Input Credit (Est.)</p>
            <p className="text-sm font-bold font-mono tabular-nums text-[#12A878] mt-0.5">
              {formatCompactNumber(metrics.inputGstCreditPaise, currency)}
            </p>
          </div>
          <Receipt className="w-4 h-4 text-[#12A878]" />
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-[#718096]">Total Customers</p>
            <p className="text-sm font-bold font-mono tabular-nums text-[#14243A] dark:text-white mt-0.5">
              {customers.length}
            </p>
          </div>
          <Users className="w-4 h-4 text-[#718096]" />
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-[#718096]">Total Invoices</p>
            <p className="text-sm font-bold font-mono tabular-nums text-[#14243A] dark:text-white mt-0.5">
              {filteredInvoices.length}
            </p>
          </div>
          <FileText className="w-4 h-4 text-[#718096]" />
        </div>
      </div>

      {/* Deterministic Calculated Insights Strip */}
      {insights.length > 0 && (
        <div className="mb-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#12A878]" />
              <h2 className="text-sm font-bold text-[#14243A] dark:text-white">Calculated Business Insights</h2>
              <span className="text-[11px] text-[#718096]">(Live workspace math)</span>
            </div>
            <Link to="/app/copilot" className="text-xs font-semibold text-[#12A878] hover:underline whitespace-nowrap">
              Open AI Copilot →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {insights.slice(0, 3).map((ins) => (
              <div
                key={ins.id}
                className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1220]/70 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-[#14243A] dark:text-white">{ins.title}</p>
                  {ins.metric && (
                    <span className="text-xs font-mono font-bold text-[#12A878] shrink-0">{ins.metric}</span>
                  )}
                </div>
                <p className="text-[11px] text-[#718096] mt-1">{ins.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Monthly Collection Goal */}
      {(() => {
        const monthPrefix = getTodayIso().slice(0, 7);
        const monthCollected = payments
          .filter((p) => p.status !== 'refunded' && p.status !== 'failed' && (p.paymentDate || '').startsWith(monthPrefix))
          .reduce((s, p) => s + p.amountPaise, 0);
        const pct = goalPaise > 0 ? Math.min(100, Math.round((monthCollected / goalPaise) * 100)) : 0;
        return (
          <div className="mb-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#12A878]" />
                <h2 className="text-sm font-bold text-[#14243A] dark:text-white">Monthly Collection Goal</h2>
                <span className="text-xs text-[#718096]">({monthPrefix})</span>
              </div>
              {editingGoal ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={goalInput}
                    onChange={(e) => setGoalInput(e.target.value)}
                    placeholder={`Target (${currency})`}
                    className="w-32 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1 text-xs font-mono"
                  />
                  <button type="button" onClick={handleSaveGoal} className="px-2.5 py-1 rounded-lg bg-[#12A878] text-white text-xs font-semibold">
                    Save
                  </button>
                  <button type="button" onClick={() => setEditingGoal(false)} className="px-2 py-1 text-xs text-[#718096]">
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingGoal(true)}
                  className="text-xs font-semibold text-[#12A878] hover:underline whitespace-nowrap"
                >
                  {goalPaise > 0 ? `Edit target (${formatCompactNumber(goalPaise, currency)})` : 'Set monthly target →'}
                </button>
              )}
            </div>
            {goalPaise > 0 ? (
              <>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="animate-bar-grow h-full rounded-full bg-gradient-to-r from-[#14243A] to-[#12A878] transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-[#718096]">
                  <span>
                    Collected this month:{' '}
                    <strong className="font-[JetBrains_Mono] text-[#14243A] dark:text-white">{formatMoney(monthCollected, currency)}</strong>
                  </span>
                  <span className="font-[JetBrains_Mono] font-bold text-[#12A878]">{pct}%</span>
                </div>
              </>
            ) : (
              <p className="text-xs text-[#718096]">
                Set your monthly collection target to measure real cash received against your plan.
              </p>
            )}
          </div>
        );
      })()}

      {/* Secondary Insights Row: Collection Health & Overdue Aging */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-6">
        <SectionCard
          title="Collection Health"
          description="Share of invoiced revenue collected in the selected period"
          padded
          className="lg:col-span-5"
        >
          <div className="flex items-baseline justify-between mb-2.5">
            <span className="text-3xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums text-[#14243A] dark:text-white">
              {loading ? '—' : `${metrics.collectionRate}%`}
            </span>
            <span className="text-xs font-medium text-[#718096] dark:text-slate-400">
              {metrics.paidCount} paid · {metrics.unpaidCount} pending
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="animate-bar-grow h-full rounded-full bg-gradient-to-r from-[#14243A] to-[#12A878] transition-all duration-700"
              style={{ width: `${metrics.collectionRate}%` }}
            />
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-[#718096] dark:text-slate-400">
            <span>Expenses logged</span>
            <span className="font-[JetBrains_Mono] font-semibold tabular-nums text-[#172437] dark:text-slate-200 flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-[#718096]" />
              {formatMoney(metrics.totalExpensesPaise, currency)}
            </span>
          </div>
        </SectionCard>

        <SectionCard
          title="Overdue Aging Breakdown"
          description="Pending dues grouped by days past due date"
          padded
          className="lg:col-span-7"
          action={
            <span className="font-[JetBrains_Mono] text-xs font-bold text-[#E45858] tabular-nums">
              {formatMoney(metrics.overduePaise, currency)}
            </span>
          }
        >
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: '1–15 days', value: metrics.bucket1to15, color: 'bg-[#E8A23B]' },
              { label: '16–30 days', value: metrics.bucket16to30, color: 'bg-orange-500' },
              { label: '30+ days', value: metrics.bucket30Plus, color: 'bg-[#E45858]' },
            ].map((b) => {
              const pct =
                metrics.overduePaise > 0
                  ? Math.round((b.value / metrics.overduePaise) * 100)
                  : 0;
              return (
                <div key={b.label} className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[#718096] dark:text-slate-400">{b.label}</p>
                  <p className="text-sm sm:text-base font-bold font-[JetBrains_Mono] tabular-nums text-[#14243A] dark:text-white truncate">
                    {formatCompactNumber(b.value, currency)}
                  </p>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${b.color} transition-all duration-700`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <SectionCard
          title={`Revenue vs Expenses (${period})`}
          description="Billed revenue compared with logged expenses"
          padded
        >
          {chartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-[#718096] dark:text-slate-400">
              Create your first sent invoice or expense to view trends.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,128,150,0.18)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#718096' }} width={56} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(18,168,120,0.06)' }}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="invoiced" name="Invoiced" fill="#14243A" radius={[6, 6, 0, 0]} animationDuration={650} />
                  <Bar dataKey="expenses" name="Expenses" fill="#E45858" radius={[6, 6, 0, 0]} animationDuration={650} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title={`Payment Collections (${period})`}
          description="Actual cash received by period"
          padded
        >
          {chartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-[#718096] dark:text-slate-400">
              Record payments to track cash collection trends.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="emeraldArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#12A878" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#12A878" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,128,150,0.18)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#718096' }} width={56} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="collected"
                    name="Collected"
                    stroke="#12A878"
                    fill="url(#emeraldArea)"
                    strokeWidth={2.5}
                    animationDuration={700}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Clean Zero-Demo-Data Getting Started Guide */}
      {!loading && invoices.length === 0 && expenses.length === 0 && (
        <div className="mb-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#14243A] dark:text-white">
                Start your workspace with your own real data
              </h2>
              <p className="text-xs text-[#718096] dark:text-slate-400">
                Everything starts honestly at ₹0 — complete these steps to populate your live charts and reports.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Create first invoice', desc: 'Bill a real customer with GST', to: '/app/invoices/new' },
              { label: 'Add a customer', desc: 'Save GSTIN, email & address', to: '/app/customers' },
              { label: 'Scan supplier bill', desc: 'Extract expenses via AI', to: '/app/scanner' },
              { label: 'Update company profile', desc: 'Set logo, UPI ID & terms', to: '/app/settings' },
            ].map((item, i) => (
              <Link
                key={item.label}
                to={item.to}
                className="card-lift hover-glow-emerald rounded-xl border border-slate-200 dark:border-slate-700/80 bg-[#F7F9FC] dark:bg-[#0B1220] p-4 transition-all group"
              >
                <p className="text-[11px] font-semibold text-[#12A878] mb-1">Step {i + 1}</p>
                <p className="text-sm font-bold text-[#14243A] dark:text-white flex items-center justify-between gap-2">
                  <span>{item.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#718096] group-hover:text-[#12A878] transition-colors" />
                </p>
                <p className="text-xs text-[#718096] dark:text-slate-400 mt-0.5">{item.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Executive Breakdown Row: Status Donut, GST Summary, Top Customers & Payment Methods */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SectionCard title="Invoice Status" description="Distribution by state" padded>
          {metrics.statusBreakdown.length === 0 ? (
            <p className="py-8 text-xs text-[#718096] text-center">No invoices yet.</p>
          ) : (
            <div className="flex flex-col items-center">
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.statusBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={40}
                      outerRadius={60}
                      paddingAngle={metrics.statusBreakdown.length > 1 ? 3 : 0}
                      animationDuration={650}
                    >
                      {metrics.statusBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full grid grid-cols-2 gap-1.5 text-xs pt-1">
                {metrics.statusBreakdown.map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[#475569] dark:text-slate-300">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                      {entry.name}
                    </span>
                    <span className="font-[JetBrains_Mono] font-semibold tabular-nums text-[#14243A] dark:text-white">
                      {entry.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard title="GST Tax Summary" description="Selected period taxes" padded>
          <div className="space-y-3 text-xs pt-1">
            {[
              { label: 'CGST', value: metrics.cgstPaise },
              { label: 'SGST', value: metrics.sgstPaise },
              { label: 'IGST', value: metrics.igstPaise },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between">
                <span className="text-[#718096] dark:text-slate-400">{row.label}</span>
                <span className="font-[JetBrains_Mono] font-semibold tabular-nums text-[#14243A] dark:text-white">
                  {formatMoney(row.value, currency)}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="font-semibold text-[#14243A] dark:text-white">Total GST</span>
              <span className="font-[JetBrains_Mono] font-bold tabular-nums text-[#12A878]">
                {formatMoney(metrics.totalTaxPaise, currency)}
              </span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Top Customers" description="By billed invoice value" padded>
          {metrics.topCustomers.length === 0 ? (
            <p className="py-8 text-xs text-[#718096] text-center">No customer invoices yet.</p>
          ) : (
            <div className="space-y-2.5">
              {metrics.topCustomers.map((c) => {
                const maxVal = metrics.topCustomers[0].totalPaise || 1;
                const pct = Math.max(5, Math.round((c.totalPaise / maxVal) * 100));
                return (
                  <div key={c.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#172437] dark:text-slate-200 truncate">{c.name}</span>
                      <span className="font-[JetBrains_Mono] font-semibold tabular-nums text-[#14243A] dark:text-white shrink-0">
                        {formatCompactNumber(c.totalPaise, currency)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-[#12A878]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Payment Methods" description="Recorded cash inflows" padded>
          {metrics.paymentMethods.length === 0 ? (
            <p className="py-8 text-xs text-[#718096] text-center">No payments recorded yet.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {metrics.paymentMethods.map((m) => {
                const maxVal = metrics.paymentMethods[0].amountPaise || 1;
                const pct = Math.max(5, Math.round((m.amountPaise / maxVal) * 100));
                return (
                  <div key={m.method} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="capitalize font-medium text-[#172437] dark:text-slate-200">{m.method}</span>
                      <span className="font-[JetBrains_Mono] font-semibold tabular-nums text-[#14243A] dark:text-white">
                        {formatCompactNumber(m.amountPaise, currency)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-[#14243A] dark:bg-[#34D399]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Lists */}
      {loading ? (
        <TableSkeleton rows={4} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard
            title="Recent Invoices"
            action={
              <Link
                to="/app/invoices"
                className="text-xs font-semibold text-[#12A878] inline-flex items-center gap-1 hover:underline"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            }
          >
            {invoices.length === 0 ? (
              <p className="px-5 py-10 text-xs text-[#718096] dark:text-slate-400 text-center">
                No invoices yet. Create your first invoice to see live metrics.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {invoices.slice(0, 5).map((inv) => {
                  const meta = INVOICE_STATUS_META[inv.status];
                  return (
                    <Link
                      key={inv.id}
                      to={`/app/invoices/${inv.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#172437] dark:text-white truncate">
                          {inv.customerName}
                        </p>
                        <p className="text-xs text-[#718096] dark:text-slate-400 font-mono">
                          {inv.invoiceNumber} · {formatDateShort(inv.issueDate)}
                        </p>
                      </div>
                      <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                        <p className="text-sm font-mono font-semibold tabular-nums text-[#14243A] dark:text-white">
                          {formatMoney(inv.grandTotalPaise, currency)}
                        </p>
                        <StatusDotLabel label={meta.label} tone={statusTone(inv.status)} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Recent Payments"
            action={
              <Link
                to="/app/payments"
                className="text-xs font-semibold text-[#12A878] inline-flex items-center gap-1 hover:underline"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            }
          >
            {payments.length === 0 ? (
              <p className="px-5 py-10 text-xs text-[#718096] dark:text-slate-400 text-center">
                No payments recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {payments.slice(0, 5).map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#172437] dark:text-white truncate">
                        {p.customerName}
                      </p>
                      <p className="text-xs text-[#718096] dark:text-slate-400">
                        {p.invoiceNumber} · {p.method.replace('_', ' ')} · {formatDateShort(p.paymentDate)}
                      </p>
                    </div>
                    <p className="text-sm font-mono font-semibold tabular-nums text-[#12A878] shrink-0">
                      +{formatMoney(p.amountPaise, currency)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Overdue Invoices">
            {overdueList.length === 0 ? (
              <p className="px-5 py-10 text-xs text-[#718096] dark:text-slate-400 text-center">
                No overdue invoices. Everything is on schedule.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {overdueList.map((inv) => (
                  <Link
                    key={inv.id}
                    to={`/app/invoices/${inv.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#172437] dark:text-white truncate">
                        {inv.customerName}
                      </p>
                      <p className="text-xs text-[#E45858]">
                        {inv.invoiceNumber} · Due {formatDateShort(inv.dueDate)}
                      </p>
                    </div>
                    <p className="text-sm font-mono font-semibold tabular-nums text-[#E45858] shrink-0">
                      {formatMoney(inv.balanceDuePaise, currency)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Upcoming Reminders"
            action={
              <Link
                to="/app/reminders"
                className="text-xs font-semibold text-[#12A878] inline-flex items-center gap-1 hover:underline"
              >
                Manage <ArrowRight className="w-3 h-3" />
              </Link>
            }
          >
            {reminders.length === 0 ? (
              <p className="px-5 py-10 text-xs text-[#718096] dark:text-slate-400 text-center">
                No payment reminders scheduled yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {reminders.slice(0, 5).map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#172437] dark:text-white truncate">
                        {r.customerName}
                      </p>
                      <p className="text-xs text-[#718096] dark:text-slate-400">
                        {r.invoiceNumber} · {r.channel} · {formatDateShort(r.scheduledDate)}
                      </p>
                    </div>
                    <StatusDotLabel
                      label={r.status.replace(/_/g, ' ')}
                      tone={r.status === 'sent' ? 'emerald' : 'neutral'}
                    />
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}
    </AppShell>
  );
}
