import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  LayoutDashboard,
  Building2,
  FilePlus2,
  FileSpreadsheet,
  Package,
  Users,
  Receipt,
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  TrendingUp,
  Clock,
  Wallet,
  Eye,
  Pencil,
  Copy,
  Search,
  Check,
  CloudUpload,
  Upload,
  Download,
  Target,
  Palette,
  CreditCard,
  Repeat,
  BarChart3,
  Command,
  Lightbulb,
} from 'lucide-react';
import {
  clearStudioState,
  computeStudioAnalytics,
  computeStudioBillTotals,
  createEmptyBillItem,
  createEmptyCompany,
  EMPTY_STUDIO_STATE,
  exportStudioCsv,
  exportStudioGstCsv,
  exportStudioJson,
  INVOICE_ACCENT_PALETTE,
  loadStudioState,
  parseStudioBackupJson,
  saveStudioState,
  STUDIO_CHANGE_EVENT,
  type InvoiceTemplate,
  type StudioBill,
  type StudioBillItem,
  type StudioCompany,
  type StudioCustomer,
  type StudioPayment,
  type StudioProduct,
  type StudioState,
} from '../utils/studioStorage';
import { toPaise } from '../utils/invoiceMath';
import { buildBillShareText } from '../utils/amountWords';
import { formatCompactNumber, formatDateShort, formatMoney, getTodayIso, INDIAN_STATES } from '../utils/formatters';
import { MetricCard, SectionCard, StatusDotLabel } from './DesignSystem';
import { StudioInvoicePreview } from './studio/StudioInvoicePreview';
import { StudioCatalogTab, StudioCustomersTab, StudioExpensesTab } from './studio/StudioCatalogCustomers';
import { StudioQuotesTab } from './studio/StudioQuotesTab';
import { StudioPaymentsTab, StudioRecurringTab } from './studio/StudioPaymentsRecurringTab';
import { StudioReportsTab } from './studio/StudioReportsTab';
import { StudioQuickSearch, type QuickSearchAction } from './studio/StudioQuickSearch';
import type { CurrencyCode, InvoiceStatus, TaxMode } from '../types/models';

export type StudioTab =
  | 'dashboard'
  | 'company'
  | 'bills'
  | 'quotes'
  | 'recurring'
  | 'payments'
  | 'catalog'
  | 'customers'
  | 'expenses'
  | 'reports'
  | 'preview';

const BUSINESS_TYPE_SUGGESTIONS = [
  'Freelancer',
  'Design / Dev Agency',
  'Retail Shop',
  'Wholesaler / Distributor',
  'Consultant',
  'SaaS Startup',
];

const GST_SLABS = [0, 5, 12, 18, 28];

function toneForStatus(status: Exclude<InvoiceStatus, 'cancelled'>): 'neutral' | 'emerald' | 'blue' | 'amber' | 'danger' {
  if (status === 'paid') return 'emerald';
  if (status === 'sent') return 'blue';
  if (status === 'partially_paid') return 'amber';
  if (status === 'overdue') return 'danger';
  return 'neutral';
}

function labelForStatus(status: Exclude<InvoiceStatus, 'cancelled'>): string {
  if (status === 'partially_paid') return 'Partial';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

/**
 * Shared hook so LandingPage hero & Studio stay synced in real time.
 */
export function useStudioState() {
  const [state, setState] = useState<StudioState>(() => loadStudioState());

  useEffect(() => {
    const sync = () => setState(loadStudioState());
    window.addEventListener(STUDIO_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STUDIO_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const update = (next: StudioState) => {
    saveStudioState(next);
    setState(next);
  };

  const reset = () => {
    clearStudioState();
    setState(EMPTY_STUDIO_STATE);
  };

  return { state, update, reset };
}

export function OwnWorkspaceStudio({
  initialTab = 'dashboard',
  requestedTabSignal,
}: {
  initialTab?: StudioTab;
  requestedTabSignal?: { tab: StudioTab; nonce: number } | null;
}) {
  const { state, update, reset } = useStudioState();
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [billSubTab, setBillSubTab] = useState<'create' | 'list'>('create');
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<string>('');
  const [quickOpen, setQuickOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Company form state
  const [companyForm, setCompanyForm] = useState<StudioCompany>(() => state.company || createEmptyCompany());
  const [goalDraft, setGoalDraft] = useState<string>(() =>
    state.company?.monthlyGoalPaise ? String(Math.round(state.company.monthlyGoalPaise / 100)) : ''
  );
  const [editingGoal, setEditingGoal] = useState(false);

  // Bill editor state
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [billCustomerName, setBillCustomerName] = useState('');
  const [billCustomerEmail, setBillCustomerEmail] = useState('');
  const [billCustomerGstin, setBillCustomerGstin] = useState('');
  const [billCustomerState, setBillCustomerState] = useState(state.company?.state || 'Maharashtra');
  const [billNumber, setBillNumber] = useState('');
  const [billIssueDate, setBillIssueDate] = useState(getTodayIso());
  const [billDueDate, setBillDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [billStatus, setBillStatus] = useState<Exclude<InvoiceStatus, 'cancelled'>>('sent');
  const [billAmountPaid, setBillAmountPaid] = useState('');
  const [billTaxMode, setBillTaxMode] = useState<TaxMode>('intra');
  const [billItems, setBillItems] = useState<StudioBillItem[]>([createEmptyBillItem()]);
  const [billNotes, setBillNotes] = useState('');
  const [billPaymentTerms, setBillPaymentTerms] = useState('Payment due within 14 days.');
  const [billError, setBillError] = useState('');

  // Filter & preview state
  const [billSearch, setBillSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Exclude<InvoiceStatus, 'cancelled'>>('all');
  const [previewBillId, setPreviewBillId] = useState<string | null>(null);

  useEffect(() => {
    if (requestedTabSignal) {
      setTab(requestedTabSignal.tab);
      if (requestedTabSignal.tab === 'bills') setBillSubTab('create');
    }
  }, [requestedTabSignal]);

  useEffect(() => {
    if (state.company) {
      setCompanyForm({ ...createEmptyCompany(), ...state.company });
      setGoalDraft(state.company.monthlyGoalPaise ? String(Math.round(state.company.monthlyGoalPaise / 100)) : '');
    }
  }, [state.company]);

  useEffect(() => {
    if (!editingBillId) {
      const prefix = (state.company?.invoicePrefix || 'INV').toUpperCase().trim() || 'INV';
      const nextNum = `${prefix}-${String(state.bills.length + 1).padStart(4, '0')}`;
      setBillNumber(nextNum);
    }
  }, [state.bills.length, state.company?.invoicePrefix, editingBillId]);

  useEffect(() => {
    if (!previewBillId && state.bills.length > 0) {
      setPreviewBillId(state.bills[0].id);
    } else if (previewBillId && !state.bills.some((b) => b.id === previewBillId)) {
      setPreviewBillId(state.bills[0]?.id || null);
    }
  }, [state.bills, previewBillId]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3200);
  };

  const currency: CurrencyCode = state.company?.currency || companyForm.currency || 'INR';
  const accent = state.company?.invoiceColor || '#14243A';
  const monthlyGoalPaise = state.company?.monthlyGoalPaise || 0;

  const analytics = useMemo(() => computeStudioAnalytics(state.bills, state.expenses), [state.bills, state.expenses]);

  const draftBillCalc = useMemo(
    () => computeStudioBillTotals(billItems, billTaxMode, toPaise(billAmountPaid), billStatus),
    [billItems, billTaxMode, billAmountPaid, billStatus]
  );

  const filteredBills = useMemo(() => {
    const q = billSearch.trim().toLowerCase();
    return state.bills.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return b.customerName.toLowerCase().includes(q) || b.invoiceNumber.toLowerCase().includes(q);
    });
  }, [state.bills, billSearch, statusFilter]);

  const activePreviewBill = useMemo(
    () => state.bills.find((b) => b.id === previewBillId) || state.bills[0] || null,
    [state.bills, previewBillId]
  );

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyForm.name.trim()) {
      showNotice('Enter your company name first.');
      return;
    }
    const goalPaise = toPaise(goalDraft);
    const cleaned: StudioCompany = {
      ...createEmptyCompany(),
      ...companyForm,
      name: companyForm.name.trim(),
      businessIdea: companyForm.businessIdea.trim(),
      businessType: companyForm.businessType.trim() || 'Independent Business',
      invoicePrefix:
        (companyForm.invoicePrefix || 'INV').trim().toUpperCase().replace(/[^A-Z0-9-/]/g, '').slice(0, 12) || 'INV',
      gstin: companyForm.gstin.trim().toUpperCase(),
      monthlyGoalPaise: goalPaise > 0 ? goalPaise : 0,
    };
    update({ ...state, company: cleaned });
    showNotice('Company profile & theme saved.');
  };

  const handleSaveQuickGoal = () => {
    const nextGoalPaise = Math.max(0, toPaise(goalDraft));
    const base = state.company || createEmptyCompany();
    update({
      ...state,
      company: {
        ...base,
        monthlyGoalPaise: nextGoalPaise,
      },
    });
    setEditingGoal(false);
    showNotice(nextGoalPaise > 0 ? 'Monthly goal updated.' : 'Monthly goal cleared.');
  };

  const handleUpdateTemplate = (template: InvoiceTemplate) => {
    const base = state.company || createEmptyCompany();
    update({ ...state, company: { ...base, invoiceTemplate: template } });
    showNotice(`Switched to ${template} template.`);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseStudioBackupJson(text);
      if (!parsed) {
        showNotice('Invalid workspace JSON backup.');
        return;
      }
      update(parsed);
      if (parsed.company) setCompanyForm({ ...createEmptyCompany(), ...parsed.company });
      showNotice(`Imported ${parsed.bills.length} bill(s) & ${parsed.customers.length} customer(s).`);
    } catch {
      showNotice('Could not read backup file.');
    } finally {
      e.target.value = '';
    }
  };

  const resetBillForm = () => {
    setEditingBillId(null);
    setBillCustomerName('');
    setBillCustomerEmail('');
    setBillCustomerGstin('');
    setBillCustomerState(state.company?.state || 'Maharashtra');
    setBillIssueDate(getTodayIso());
    const d = new Date();
    d.setDate(d.getDate() + 14);
    setBillDueDate(d.toISOString().slice(0, 10));
    setBillStatus('sent');
    setBillAmountPaid('');
    setBillTaxMode('intra');
    setBillItems([createEmptyBillItem()]);
    setBillNotes('');
    setBillPaymentTerms('Payment due within 14 days.');
    setBillError('');
  };

  const handleSaveBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billCustomerName.trim()) {
      setBillError('Enter a customer or client name.');
      return;
    }
    const hasPositiveItem = billItems.some(
      (item) => item.description.trim() && toPaise(item.unitPrice) > 0 && Number(item.quantity) > 0
    );
    if (!hasPositiveItem) {
      setBillError('Add at least one line item with a description, quantity, and unit price.');
      return;
    }

    const { totals, balanceDuePaise, resolvedStatus } = computeStudioBillTotals(
      billItems,
      billTaxMode,
      toPaise(billAmountPaid),
      billStatus
    );
    const amountPaidPaise = Math.max(0, totals.grandTotalPaise - balanceDuePaise);

    const record: StudioBill = {
      id: editingBillId || `bill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      invoiceNumber: billNumber.trim() || `INV-${String(state.bills.length + 1).padStart(4, '0')}`,
      customerName: billCustomerName.trim(),
      customerEmail: billCustomerEmail.trim(),
      customerGstin: billCustomerGstin.trim().toUpperCase(),
      customerState: billCustomerState,
      issueDate: billIssueDate,
      dueDate: billDueDate,
      status: resolvedStatus,
      taxMode: billTaxMode,
      amountPaidPaise,
      items: billItems.map((i) => ({ ...i })),
      notes: billNotes.trim(),
      paymentTerms: billPaymentTerms.trim(),
      totals,
      balanceDuePaise,
      createdAt: new Date().toISOString(),
    };

    const nextBills = editingBillId
      ? state.bills.map((b) => (b.id === editingBillId ? record : b))
      : [record, ...state.bills];

    update({ ...state, bills: nextBills });
    setPreviewBillId(record.id);
    resetBillForm();
    setBillSubTab('list');
    showNotice(editingBillId ? 'Bill updated.' : 'Bill added to your live dashboard.');
  };

  const handleEditBill = (bill: StudioBill) => {
    setEditingBillId(bill.id);
    setBillCustomerName(bill.customerName);
    setBillCustomerEmail(bill.customerEmail);
    setBillCustomerGstin(bill.customerGstin);
    setBillCustomerState(bill.customerState);
    setBillNumber(bill.invoiceNumber);
    setBillIssueDate(bill.issueDate);
    setBillDueDate(bill.dueDate);
    setBillStatus(bill.status);
    setBillAmountPaid(bill.amountPaidPaise > 0 ? (bill.amountPaidPaise / 100).toFixed(2) : '');
    setBillTaxMode(bill.taxMode);
    setBillItems(bill.items.map((i) => ({ ...i })));
    setBillNotes(bill.notes);
    setBillPaymentTerms(bill.paymentTerms);
    setBillError('');
    setTab('bills');
    setBillSubTab('create');
  };

  const handleDuplicateBill = (bill: StudioBill) => {
    const prefix = (state.company?.invoicePrefix || 'INV').toUpperCase().trim() || 'INV';
    const nextNum = `${prefix}-${String(state.bills.length + 1).padStart(4, '0')}`;
    const copy: StudioBill = {
      ...bill,
      id: `bill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      invoiceNumber: nextNum,
      issueDate: getTodayIso(),
      status: 'draft',
      amountPaidPaise: 0,
      balanceDuePaise: bill.totals.grandTotalPaise,
      items: bill.items.map((i) => ({ ...i, id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}` })),
      createdAt: new Date().toISOString(),
    };
    update({ ...state, bills: [copy, ...state.bills] });
    showNotice(`Duplicated as ${nextNum}.`);
  };

  const handleCopyReminder = async (bill: StudioBill) => {
    const text = buildBillShareText({
      companyName: state.company?.name || 'Our Business',
      invoiceNumber: bill.invoiceNumber,
      customerName: bill.customerName,
      totalFormatted: formatMoney(bill.totals.grandTotalPaise, currency),
      balanceFormatted: formatMoney(bill.balanceDuePaise, currency),
      dueDate: formatDateShort(bill.dueDate),
      upiId: state.company?.upiId,
    });
    try {
      await navigator.clipboard.writeText(text);
      showNotice('Follow-up message copied.');
    } catch {
      showNotice('Copy failed.');
    }
  };

  const handleInsertProductIntoBill = (p: StudioProduct) => {
    const newItem: StudioBillItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      description: p.name,
      quantity: 1,
      unitPrice: p.unitPrice,
      discountPercent: 0,
      taxRatePercent: p.taxRatePercent,
    };
    setBillItems((prev) => [...prev.filter((x) => x.description.trim() || toPaise(x.unitPrice) > 0), newItem]);
    setTab('bills');
    setBillSubTab('create');
    showNotice(`Inserted "${p.name}" into bill.`);
  };

  const handleStartBillForCustomer = (c: StudioCustomer) => {
    resetBillForm();
    setBillCustomerName(c.name);
    setBillCustomerEmail(c.email);
    setBillCustomerGstin(c.gstin);
    setBillCustomerState(c.state);
    setTab('bills');
    setBillSubTab('create');
  };

  const hasData = state.bills.length > 0 || state.expenses.length > 0;
  const currentMonthPrefix = getTodayIso().slice(0, 7);
  const currentMonthCollectedPaise = state.bills
    .filter((b) => b.status !== 'draft' && (b.issueDate || '').startsWith(currentMonthPrefix))
    .reduce((sum, b) => sum + Math.max(0, b.totals.grandTotalPaise - b.balanceDuePaise), 0);
  const goalPct =
    monthlyGoalPaise > 0 ? Math.min(100, Math.round((currentMonthCollectedPaise / monthlyGoalPaise) * 100)) : 0;

  const inputCls =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1220] px-3 py-2 text-sm text-[#172437] dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#12A878]/25 focus:border-[#12A878] transition-colors';

  const navItems: Array<{
    id: StudioTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'company', label: 'Company Idea', icon: Building2 },
    { id: 'bills', label: 'Bills', icon: FilePlus2, count: state.bills.length },
    { id: 'quotes', label: 'Quotes', icon: FileSpreadsheet, count: state.quotes.length },
    { id: 'recurring', label: 'Recurring', icon: Repeat, count: state.recurring.length },
    { id: 'payments', label: 'Payments', icon: CreditCard, count: state.payments.length },
    { id: 'catalog', label: 'Catalog', icon: Package, count: state.products.length },
    { id: 'customers', label: 'Customers', icon: Users, count: state.customers.length },
    { id: 'expenses', label: 'Expenses', icon: Receipt, count: state.expenses.length },
    { id: 'reports', label: 'GST Reports', icon: BarChart3 },
    { id: 'preview', label: 'Invoice Print', icon: FileText },
  ];

  const quickActions: QuickSearchAction[] = [
    { id: 'act-new-bill', label: 'Create new GST bill', group: 'Quick Action', run: () => { setTab('bills'); setBillSubTab('create'); } },
    { id: 'act-new-quote', label: 'Create new quote / estimate', group: 'Quick Action', run: () => setTab('quotes') },
    { id: 'act-log-pay', label: 'Record installment payment', group: 'Quick Action', run: () => setTab('payments') },
    { id: 'act-recurring', label: 'Manage recurring schedules', group: 'Quick Action', run: () => setTab('recurring') },
    { id: 'act-reports', label: 'Open GST & Profit/Loss reports', group: 'Quick Action', run: () => setTab('reports') },
    { id: 'act-export-gst', label: 'Export GSTR-1 summary CSV', group: 'Export', run: () => { exportStudioGstCsv(state.bills, state.company?.name || 'billmate'); showNotice('GSTR-1 CSV exported.'); } },
    { id: 'act-backup', label: 'Download full JSON backup', group: 'Export', run: () => { exportStudioJson(state); showNotice('JSON backup exported.'); } },
    ...state.bills.slice(0, 10).map((b) => ({
      id: `bill-${b.id}`,
      label: `${b.invoiceNumber} · ${b.customerName}`,
      group: 'Bill',
      hint: `${formatMoney(b.totals.grandTotalPaise, currency)} · ${labelForStatus(b.status)}`,
      run: () => { setPreviewBillId(b.id); setTab('preview'); },
    })),
    ...state.recurring.slice(0, 8).map((r) => ({
      id: `rec-${r.id}`,
      label: `${r.title} · ${r.customerName}`,
      group: 'Recurring',
      hint: `${r.frequency} · Next ${r.nextDueDate}`,
      run: () => setTab('recurring'),
    })),
    ...state.customers.slice(0, 8).map((c) => ({
      id: `cust-${c.id}`,
      label: c.name,
      group: 'Customer',
      hint: c.email || c.phone || c.state,
      run: () => setTab('customers'),
    })),
    ...state.quotes.slice(0, 6).map((q) => ({
      id: `quote-${q.id}`,
      label: `${q.quoteNumber} · ${q.customerName}`,
      group: 'Quote',
      hint: formatMoney(q.totals.grandTotalPaise, currency),
      run: () => setTab('quotes'),
    })),
    ...state.products.slice(0, 6).map((p) => ({
      id: `cat-${p.id}`,
      label: p.name,
      group: 'Catalog',
      hint: `${p.sku || 'Item'} · ${p.taxRatePercent}% GST`,
      run: () => setTab('catalog'),
    })),
    ...navItems.map((n) => ({ id: `nav-${n.id}`, label: `Go to ${n.label}`, group: 'Navigation', hint: typeof n.count === 'number' && n.count > 0 ? `${n.count} item(s)` : undefined, run: () => setTab(n.id) })),
  ];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-[0_24px_64px_-28px_rgba(20,36,58,0.24)] dark:shadow-[0_24px_64px_-28px_rgba(0,0,0,0.75)] overflow-hidden">
      {/* Hidden JSON Backup Input */}
      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => void handleImportJson(e)}
      />

      {/* Top Workspace Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0B1220]/90 px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="h-9 w-9 rounded-lg text-white flex items-center justify-center text-xs font-extrabold shrink-0 shadow-sm"
            style={{ backgroundColor: accent }}
          >
            {(state.company?.name || 'BM').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#14243A] dark:text-white truncate">
              {state.company?.name || 'Your Own Business Workspace'}
            </p>
            <p className="text-xs text-[#718096] dark:text-slate-400 truncate">
              {state.company?.businessIdea || 'Saved privately in your browser · Zero demo data'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E8E65] dark:text-[#34D399] mr-1">
              <Check className="w-3.5 h-3.5" />
              {notice}
            </span>
          )}
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-medium text-[#475569] dark:text-slate-300 hover:border-[#12A878] transition-colors whitespace-nowrap"
          >
            <Command className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="font-[JetBrains_Mono] text-[10px] opacity-65">⌘K</kbd>
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-medium text-[#475569] dark:text-slate-300 hover:border-[#12A878] transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import
          </button>
          <button
            type="button"
            onClick={() => {
              exportStudioJson(state);
              showNotice('JSON backup exported.');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-medium text-[#475569] dark:text-slate-300 hover:border-[#12A878] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Backup
          </button>
          {(state.company || hasData || state.customers.length > 0 || state.products.length > 0 || state.quotes.length > 0) &&
            (confirmReset ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setCompanyForm(createEmptyCompany());
                    setGoalDraft('');
                    resetBillForm();
                    setConfirmReset(false);
                    showNotice('Workspace cleared.');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#E45858] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-medium text-[#475569] dark:text-slate-300 hover:text-[#E45858] hover:border-[#E45858]/40 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            ))}
          <Link
            to="/signup"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            Save to Free Cloud
          </Link>
        </div>
      </div>

      {/* Mobile Horizontal Nav */}
      <div className="lg:hidden border-b border-slate-200 dark:border-slate-800 px-3 overflow-x-auto no-print">
        <div className="flex items-center gap-1 min-w-max py-2" role="tablist" aria-label="Workspace studio views">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#14243A] dark:bg-[#12A878] text-white'
                    : 'text-[#475569] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {item.label}
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="font-[JetBrains_Mono] text-[10px] opacity-80">({item.count})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Left-Rail SaaS Layout */}
      <div className="flex flex-col lg:flex-row min-h-[600px]">
        <aside className="hidden lg:flex lg:flex-col lg:w-[216px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] p-3 justify-between no-print">
          <nav className="space-y-1" aria-label="Studio sidebar navigation">
            <p className="px-3 pt-1 pb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#718096] dark:text-slate-500">
              Workspace
            </p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#14243A] dark:bg-[#12A878] text-white shadow-sm'
                      : 'text-[#475569] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-[#14243A] dark:hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span
                      className={`font-[JetBrains_Mono] text-[10px] px-1.5 py-0.5 rounded ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F7F9FC] dark:bg-[#111A2B] p-3.5 space-y-2">
            <p className="text-[11px] font-bold text-[#14243A] dark:text-white">Quick Create</p>
            <button
              type="button"
              onClick={() => {
                setTab('bills');
                setBillSubTab('create');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New GST Bill
            </button>
            <button
              type="button"
              onClick={() => setTab('quotes')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#172437] dark:text-slate-200 text-[11px] font-semibold"
            >
              New Quote
            </button>
          </div>
        </aside>

        {/* Main Studio Viewport */}
        <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-7 bg-[#F7F9FC] dark:bg-[#0B1220]">
          {/* ======================== TAB 1: DASHBOARD ======================== */}
          {tab === 'dashboard' && (
            <div className="space-y-6 animate-page-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-[#14243A] dark:text-white tracking-[-0.02em]">
                    {state.company?.name ? `${state.company.name} — Dashboard` : 'Live Business Dashboard'}
                  </h3>
                  <p className="text-xs text-[#718096] dark:text-slate-400">
                    Every figure below computes live from the records you create.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('quotes')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold text-[#172437] dark:text-slate-200 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#12A878]" />
                    New Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('bills');
                      setBillSubTab('create');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create Bill
                  </button>
                </div>
              </div>

              {/* 5-Card KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
                <MetricCard
                  label="Total Billed"
                  value={formatCompactNumber(analytics.totalBilledPaise, currency)}
                  sublabel={`${analytics.paidCount + analytics.unpaidCount} active bill(s)`}
                  icon={<TrendingUp className="w-4 h-4" />}
                />
                <MetricCard
                  label="Collected"
                  value={formatCompactNumber(analytics.collectedPaise, currency)}
                  sublabel={`${analytics.collectionRate}% collection rate`}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                  tone="emerald"
                />
                <MetricCard
                  label="Outstanding"
                  value={formatCompactNumber(analytics.outstandingPaise, currency)}
                  sublabel={`${analytics.unpaidCount} pending bill(s)`}
                  icon={<Clock className="w-4 h-4" />}
                  tone="amber"
                />
                <MetricCard
                  label="Expenses"
                  value={formatCompactNumber(analytics.totalExpensesPaise, currency)}
                  sublabel={`${state.expenses.length} logged expense(s)`}
                  icon={<Receipt className="w-4 h-4" />}
                />
                <MetricCard
                  label="Net Cash Flow"
                  value={formatCompactNumber(analytics.netCashFlowPaise, currency)}
                  sublabel="After expenses"
                  icon={<Wallet className="w-4 h-4" />}
                  tone={analytics.netCashFlowPaise >= 0 ? 'emerald' : 'danger'}
                />
              </div>

              {/* Monthly Revenue Goal Tracker (inline editable) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2.5">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-[#12A878]" />
                    <h4 className="text-sm font-bold text-[#14243A] dark:text-white">Monthly Collection Goal</h4>
                    <span className="text-xs text-[#718096]">({currentMonthPrefix})</span>
                  </div>
                  {editingGoal ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={goalDraft}
                        onChange={(e) => setGoalDraft(e.target.value)}
                        placeholder={`Target in ${currency}`}
                        className="w-36 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1 text-xs font-[JetBrains_Mono]"
                      />
                      <button
                        type="button"
                        onClick={handleSaveQuickGoal}
                        className="px-2.5 py-1 rounded-lg bg-[#12A878] text-white text-xs font-semibold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingGoal(false)}
                        className="px-2 py-1 text-xs text-[#718096]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingGoal(true)}
                      className="text-xs font-semibold text-[#12A878] hover:underline whitespace-nowrap"
                    >
                      {monthlyGoalPaise > 0
                        ? `Edit target (${formatCompactNumber(monthlyGoalPaise, currency)})`
                        : 'Set monthly target →'}
                    </button>
                  )}
                </div>

                {monthlyGoalPaise > 0 ? (
                  <>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#14243A] to-[#12A878] transition-all duration-500"
                        style={{ width: `${goalPct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-[#718096]">
                      <span>
                        Collected this month:{' '}
                        <strong className="font-[JetBrains_Mono] text-[#14243A] dark:text-white">
                          {formatMoney(currentMonthCollectedPaise, currency)}
                        </strong>
                      </span>
                      <span className="font-[JetBrains_Mono] font-bold text-[#12A878]">{goalPct}% of goal</span>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#718096]">
                    Set your own monthly revenue target to track real cash collected this month.
                  </p>
                )}
              </div>

              {/* Deterministic Real-Data Insights Strip */}
              {hasData && (() => {
                const insights: string[] = [];
                const activeCount = analytics.paidCount + analytics.unpaidCount;
                if (activeCount > 0) {
                  insights.push(`Avg bill: ${formatCompactNumber(Math.round(analytics.totalBilledPaise / activeCount), currency)}`);
                }
                if (analytics.overdueCount > 0) {
                  insights.push(`${analytics.overdueCount} overdue bill(s) totaling ${formatCompactNumber(analytics.overduePaise, currency)}`);
                }
                if (analytics.totalBilledPaise > 0 && analytics.totalExpensesPaise > 0) {
                  const ratio = Math.round((analytics.totalExpensesPaise / analytics.totalBilledPaise) * 100);
                  insights.push(`Expense ratio: ${ratio}% of billed revenue`);
                }
                if (analytics.topCustomers.length > 0 && analytics.totalBilledPaise > 0) {
                  const share = Math.round((analytics.topCustomers[0].totalPaise / analytics.totalBilledPaise) * 100);
                  insights.push(`Top client (${analytics.topCustomers[0].name}): ${share}% share`);
                }
                if (insights.length === 0) return null;
                return (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#14243A] dark:text-white shrink-0">
                      <Lightbulb className="w-3.5 h-3.5 text-[#12A878]" />
                      Live Insights
                    </span>
                    {insights.map((line) => (
                      <span key={line} className="text-[#475569] dark:text-slate-300">
                        {line}
                      </span>
                    ))}
                  </div>
                );
              })()}

              {!hasData ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-8 sm:p-10">
                  <div className="max-w-2xl mx-auto text-center">
                    <h4 className="text-xl font-bold text-[#14243A] dark:text-white mb-2">
                      Zero demo data — start with your real business
                    </h4>
                    <p className="text-sm text-[#475569] dark:text-slate-400 leading-relaxed mb-7">
                      Everything starts honestly at ₹0. Set your company idea, add products or clients, write a quote or bill, and watch live analytics, UPI QR invoices, and GST summaries update immediately.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left">
                      {[
                        { step: 'Step 1', label: 'Company Idea', desc: 'Brand, UPI ID & theme', tab: 'company' as StudioTab },
                        { step: 'Step 2', label: 'Add Catalog', desc: 'Reusable items & GST', tab: 'catalog' as StudioTab },
                        { step: 'Step 3', label: 'Write Quote', desc: 'Convert to bill later', tab: 'quotes' as StudioTab },
                        { step: 'Step 4', label: 'Create Bill', desc: 'Live GST & UPI QR', tab: 'bills' as StudioTab },
                      ].map((item) => (
                        <button
                          key={item.step}
                          type="button"
                          onClick={() => {
                            setTab(item.tab);
                            if (item.tab === 'bills') setBillSubTab('create');
                          }}
                          className="text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F7F9FC] dark:bg-[#0B1220] p-4 hover:border-[#12A878] transition-colors group"
                        >
                          <p className="text-[11px] font-semibold text-[#12A878] mb-1">{item.step}</p>
                          <p className="text-sm font-bold text-[#14243A] dark:text-white flex items-center justify-between gap-1">
                            <span>{item.label}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#718096] group-hover:text-[#12A878]" />
                          </p>
                          <p className="text-xs text-[#718096] mt-0.5">{item.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <SectionCard
                      title="Monthly Cash Flow"
                      description="Billed revenue, collected cash, and expenses"
                      padded
                      className="lg:col-span-8"
                    >
                      {analytics.monthlySeries.length === 0 ? (
                        <p className="h-60 flex items-center justify-center text-xs text-[#718096]">
                          Move a bill out of draft or log an expense to plot monthly trends.
                        </p>
                      ) : (
                        <div className="h-60">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={analytics.monthlySeries}>
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,128,150,0.18)" vertical={false} />
                              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} axisLine={false} tickLine={false} />
                              <YAxis tick={{ fontSize: 11, fill: '#718096' }} width={52} axisLine={false} tickLine={false} />
                              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                              <Bar dataKey="billed" name="Billed" fill="#14243A" radius={[6, 6, 0, 0]} maxBarSize={48} />
                              <Bar dataKey="collected" name="Collected" fill="#12A878" radius={[6, 6, 0, 0]} maxBarSize={48} />
                              <Bar dataKey="expenses" name="Expenses" fill="#E8A23B" radius={[6, 6, 0, 0]} maxBarSize={48} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </SectionCard>

                    <SectionCard title="Invoice Status" description="Distribution of your bills" padded className="lg:col-span-4">
                      {analytics.statusBreakdown.length === 0 ? (
                        <p className="h-60 flex items-center justify-center text-xs text-[#718096]">Add a bill to see breakdown.</p>
                      ) : (
                        <div className="flex flex-col items-center">
                          <div className="h-44 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={analytics.statusBreakdown}
                                  dataKey="value"
                                  nameKey="name"
                                  innerRadius={46}
                                  outerRadius={68}
                                  paddingAngle={analytics.statusBreakdown.length > 1 ? 3 : 0}
                                  isAnimationActive={false}
                                >
                                  {analytics.statusBreakdown.map((entry) => (
                                    <Cell key={entry.name} fill={entry.color} />
                                  ))}
                                </Pie>
                                <Tooltip />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                          <div className="w-full grid grid-cols-2 gap-2 pt-1 text-xs">
                            {analytics.statusBreakdown.map((entry) => (
                              <div key={entry.name} className="flex items-center justify-between gap-2">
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
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <SectionCard title="Collection Health & GST" padded className="lg:col-span-5">
                      <div className="flex items-baseline justify-between mb-2">
                        <span className="text-3xl font-bold font-[JetBrains_Mono] tabular-nums text-[#14243A] dark:text-white">
                          {analytics.collectionRate}%
                        </span>
                        <span className="text-xs text-[#718096]">
                          {analytics.paidCount} paid · {analytics.unpaidCount} open · {analytics.draftCount} draft
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#14243A] to-[#12A878]"
                          style={{ width: `${analytics.collectionRate}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#718096]">CGST</span>
                          <span className="font-[JetBrains_Mono] font-semibold">{formatMoney(analytics.cgstPaise, currency)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#718096]">SGST</span>
                          <span className="font-[JetBrains_Mono] font-semibold">{formatMoney(analytics.sgstPaise, currency)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#718096]">IGST</span>
                          <span className="font-[JetBrains_Mono] font-semibold">{formatMoney(analytics.igstPaise, currency)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="font-semibold text-[#14243A] dark:text-white">Total GST</span>
                          <span className="font-[JetBrains_Mono] font-bold text-[#12A878]">{formatMoney(analytics.totalTaxPaise, currency)}</span>
                        </div>
                      </div>
                    </SectionCard>

                    <SectionCard title="Top Customers" padded className="lg:col-span-4">
                      {analytics.topCustomers.length === 0 ? (
                        <p className="text-xs text-[#718096] py-6 text-center">No billed customers yet.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {analytics.topCustomers.map((c) => {
                            const maxTotal = analytics.topCustomers[0].totalPaise || 1;
                            const pct = Math.max(5, Math.round((c.totalPaise / maxTotal) * 100));
                            return (
                              <div key={c.name} className="space-y-1 text-xs">
                                <div className="flex justify-between gap-2">
                                  <span className="font-semibold truncate text-[#172437] dark:text-slate-200">{c.name}</span>
                                  <span className="font-[JetBrains_Mono] font-semibold shrink-0">{formatCompactNumber(c.totalPaise, currency)}</span>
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

                    <SectionCard title="Overdue Aging" padded className="lg:col-span-3">
                      <div className="space-y-2.5 text-xs">
                        {[
                          { label: '1–15 days', value: analytics.bucket1to15, color: 'bg-[#E8A23B]' },
                          { label: '16–30 days', value: analytics.bucket16to30, color: 'bg-orange-500' },
                          { label: '30+ days', value: analytics.bucket30Plus, color: 'bg-[#E45858]' },
                        ].map((b) => {
                          const pct = analytics.overduePaise > 0 ? Math.round((b.value / analytics.overduePaise) * 100) : 0;
                          return (
                            <div key={b.label} className="space-y-1">
                              <div className="flex justify-between">
                                <span className="text-[#718096]">{b.label}</span>
                                <span className="font-[JetBrains_Mono] font-semibold">{formatCompactNumber(b.value, currency)}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div className={`h-full rounded-full ${b.color}`} style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </SectionCard>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ======================== TAB 2: COMPANY IDEA ======================== */}
          {tab === 'company' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-page-in">
              <form
                onSubmit={handleSaveCompany}
                className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 space-y-5"
              >
                <div>
                  <h3 className="text-lg font-bold text-[#14243A] dark:text-white">Define your company idea & brand</h3>
                  <p className="text-xs text-[#718096] dark:text-slate-400 mt-0.5">
                    Personalize your GST invoices, accent color, UPI payment QR, and monthly revenue goal.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Company name *</span>
                    <input
                      required
                      value={companyForm.name}
                      onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                      placeholder="Enter your company or brand name"
                      className={inputCls}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">
                      Your company idea / what you sell
                    </span>
                    <textarea
                      rows={2}
                      value={companyForm.businessIdea}
                      onChange={(e) => setCompanyForm({ ...companyForm, businessIdea: e.target.value })}
                      placeholder="Describe your business concept or tagline..."
                      className={inputCls}
                    />
                  </label>

                  <div className="sm:col-span-2">
                    <label className="block">
                      <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Business type</span>
                      <input
                        value={companyForm.businessType}
                        onChange={(e) => setCompanyForm({ ...companyForm, businessType: e.target.value })}
                        placeholder="Type any industry or pick below"
                        className={inputCls}
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {BUSINESS_TYPE_SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setCompanyForm({ ...companyForm, businessType: s })}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                            companyForm.businessType === s
                              ? 'bg-[#14243A] dark:bg-[#12A878] text-white border-transparent'
                              : 'border-slate-200 dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:border-[#12A878]'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Owner name</span>
                    <input value={companyForm.ownerName} onChange={(e) => setCompanyForm({ ...companyForm, ownerName: e.target.value })} placeholder="Your name" className={inputCls} />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Invoice prefix</span>
                    <input value={companyForm.invoicePrefix} onChange={(e) => setCompanyForm({ ...companyForm, invoicePrefix: e.target.value.toUpperCase() })} maxLength={12} placeholder="INV" className={`${inputCls} font-[JetBrains_Mono] uppercase`} />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Email</span>
                    <input type="email" value={companyForm.email} onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })} placeholder="billing@company.com" className={inputCls} />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Phone</span>
                    <input value={companyForm.phone} onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })} placeholder="+91 ..." className={inputCls} />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">GSTIN (optional)</span>
                    <input value={companyForm.gstin} onChange={(e) => setCompanyForm({ ...companyForm, gstin: e.target.value.toUpperCase() })} maxLength={15} placeholder="15-character GSTIN" className={`${inputCls} font-[JetBrains_Mono] uppercase`} />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">State</span>
                    <select value={companyForm.state} onChange={(e) => setCompanyForm({ ...companyForm, state: e.target.value })} className={inputCls}>
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Currency</span>
                    <select value={companyForm.currency} onChange={(e) => setCompanyForm({ ...companyForm, currency: e.target.value as CurrencyCode })} className={inputCls}>
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">UPI ID (enables live QR)</span>
                    <input value={companyForm.upiId} onChange={(e) => setCompanyForm({ ...companyForm, upiId: e.target.value })} placeholder="name@upi" className={`${inputCls} font-[JetBrains_Mono]`} />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Monthly revenue goal ({companyForm.currency})</span>
                    <input type="number" min="0" step="100" value={goalDraft} onChange={(e) => setGoalDraft(e.target.value)} placeholder="Optional monthly collection target" className={`${inputCls} font-[JetBrains_Mono]`} />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Bank details / payment instructions</span>
                    <textarea rows={2} value={companyForm.bankDetails} onChange={(e) => setCompanyForm({ ...companyForm, bankDetails: e.target.value })} placeholder="Bank name, account number, IFSC..." className={inputCls} />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-300">Business address</span>
                    <input value={companyForm.address} onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })} placeholder="Street, city, PIN code" className={inputCls} />
                  </label>

                  {/* Invoice Theme Swatches */}
                  <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <p className="text-xs font-bold text-[#14243A] dark:text-white flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-[#12A878]" />
                      Invoice Brand Color & Template
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {INVOICE_ACCENT_PALETTE.map((swatch) => {
                        const selected = (companyForm.invoiceColor || '#14243A') === swatch.hex;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() => setCompanyForm({ ...companyForm, invoiceColor: swatch.hex })}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                              selected ? 'border-[#14243A] dark:border-white ring-2 ring-[#12A878]/30' : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: swatch.hex }} />
                            {swatch.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="inline-flex items-center p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220]">
                      {(['classic', 'modern', 'minimal'] as InvoiceTemplate[]).map((tpl) => (
                        <button
                          key={tpl}
                          type="button"
                          onClick={() => setCompanyForm({ ...companyForm, invoiceTemplate: tpl })}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize ${
                            (companyForm.invoiceTemplate || 'classic') === tpl
                              ? 'bg-[#14243A] dark:bg-[#12A878] text-white'
                              : 'text-[#475569] dark:text-slate-400'
                          }`}
                        >
                          {tpl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:opacity-90"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Save Company Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('bills');
                      setBillSubTab('create');
                    }}
                    className="text-xs font-semibold text-[#12A878] hover:underline"
                  >
                    Create first bill →
                  </button>
                </div>
              </form>

              {/* Live Letterhead Preview */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white overflow-hidden shadow-sm">
                  <div className="h-2.5 w-full" style={{ backgroundColor: companyForm.invoiceColor || '#14243A' }} />
                  <div className="p-6 text-[#172437]">
                    <p className="text-[10px] uppercase tracking-widest font-semibold text-[#718096] mb-3">
                      Live Letterhead Preview ({companyForm.invoiceTemplate || 'classic'})
                    </p>
                    <h4 className="text-xl font-extrabold" style={{ color: companyForm.invoiceColor || '#14243A' }}>
                      {companyForm.name || 'Your Company Name'}
                    </h4>
                    <p className="text-xs text-[#475569] mt-1">
                      {companyForm.businessIdea || 'Your business idea or tagline appears here.'}
                    </p>
                    <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-[#718096] space-y-1">
                      <p>{companyForm.businessType || 'Business Type'} · {companyForm.state}</p>
                      {companyForm.gstin && <p className="font-[JetBrains_Mono] text-[#14243A]">GSTIN: {companyForm.gstin}</p>}
                      {companyForm.upiId && <p className="font-[JetBrains_Mono] text-[#12A878]">UPI QR active: {companyForm.upiId}</p>}
                      {companyForm.email && <p>{companyForm.email}</p>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ======================== TAB 3: BILLS ======================== */}
          {tab === 'bills' && (
            <div className="space-y-5 animate-page-in">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B]">
                  <button
                    type="button"
                    onClick={() => setBillSubTab('create')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                      billSubTab === 'create' ? 'bg-[#14243A] dark:bg-[#12A878] text-white' : 'text-[#475569] dark:text-slate-400'
                    }`}
                  >
                    {editingBillId ? 'Edit Bill' : 'New Bill'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillSubTab('list')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                      billSubTab === 'list' ? 'bg-[#14243A] dark:bg-[#12A878] text-white' : 'text-[#475569] dark:text-slate-400'
                    }`}
                  >
                    Saved Bills ({state.bills.length})
                  </button>
                </div>

                {state.bills.length > 0 && (
                  <button
                    type="button"
                    onClick={() => exportStudioCsv(state.bills, state.company?.name || 'billmate')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                )}
              </div>

              {billSubTab === 'create' && (
                <form onSubmit={handleSaveBill} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 sm:p-6 space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Customer name *</label>
                        <input value={billCustomerName} onChange={(e) => setBillCustomerName(e.target.value)} placeholder="Who are you billing?" className={inputCls} />
                        {state.customers.length > 0 && (
                          <select
                            aria-label="Pick saved customer"
                            defaultValue=""
                            onChange={(e) => {
                              const found = state.customers.find((c) => c.id === e.target.value);
                              if (found) {
                                setBillCustomerName(found.name);
                                setBillCustomerEmail(found.email);
                                setBillCustomerGstin(found.gstin);
                                setBillCustomerState(found.state);
                              }
                            }}
                            className="mt-1.5 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-[11px] text-[#718096]"
                          >
                            <option value="">Quick-pick saved customer...</option>
                            {state.customers.map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        )}
                      </div>
                      <label className="block">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Bill number</span>
                        <input value={billNumber} onChange={(e) => setBillNumber(e.target.value)} className={`${inputCls} font-[JetBrains_Mono]`} />
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Customer email</span>
                        <input type="email" value={billCustomerEmail} onChange={(e) => setBillCustomerEmail(e.target.value)} placeholder="Optional" className={inputCls} />
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Customer GSTIN</span>
                        <input value={billCustomerGstin} onChange={(e) => setBillCustomerGstin(e.target.value.toUpperCase())} maxLength={15} placeholder="Optional" className={`${inputCls} font-[JetBrains_Mono] uppercase`} />
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Issue date</span>
                        <input type="date" value={billIssueDate} onChange={(e) => setBillIssueDate(e.target.value)} className={inputCls} />
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Due date</span>
                        <input type="date" value={billDueDate} onChange={(e) => setBillDueDate(e.target.value)} className={inputCls} />
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Place of supply</span>
                        <select value={billCustomerState} onChange={(e) => setBillCustomerState(e.target.value)} className={inputCls}>
                          {INDIAN_STATES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">GST mode</span>
                        <select value={billTaxMode} onChange={(e) => setBillTaxMode(e.target.value as TaxMode)} className={inputCls}>
                          <option value="intra">Intra-state (CGST + SGST)</option>
                          <option value="inter">Inter-state (IGST)</option>
                          <option value="none">No GST</option>
                        </select>
                      </label>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#14243A] dark:text-white">Line Items</p>
                        {state.products.length > 0 && (
                          <select
                            aria-label="Insert product from catalog"
                            defaultValue=""
                            onChange={(e) => {
                              const p = state.products.find((prod) => prod.id === e.target.value);
                              if (p) {
                                handleInsertProductIntoBill(p);
                                e.target.value = '';
                              }
                            }}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1 text-xs text-[#475569] dark:text-slate-300"
                          >
                            <option value="">Insert from Catalog...</option>
                            {state.products.map((p) => (
                              <option key={p.id} value={p.id}>{p.name} ({formatMoney(toPaise(p.unitPrice), currency)})</option>
                            ))}
                          </select>
                        )}
                      </div>

                      {billItems.map((item, idx) => (
                        <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                          <div className="col-span-12 sm:col-span-4">
                            <input
                              value={item.description}
                              onChange={(e) => setBillItems(billItems.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))}
                              placeholder="Item description"
                              className={inputCls}
                            />
                          </div>
                          <div className="col-span-4 sm:col-span-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.quantity}
                              onChange={(e) => setBillItems(billItems.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))}
                              placeholder="Qty"
                              className={`${inputCls} font-[JetBrains_Mono]`}
                            />
                          </div>
                          <div className="col-span-4 sm:col-span-2">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(e) => setBillItems(billItems.map((x, i) => (i === idx ? { ...x, unitPrice: e.target.value } : x)))}
                              placeholder="Rate"
                              className={`${inputCls} font-[JetBrains_Mono]`}
                            />
                          </div>
                          <div className="col-span-4 sm:col-span-1">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={item.discountPercent}
                              onChange={(e) => setBillItems(billItems.map((x, i) => (i === idx ? { ...x, discountPercent: Number(e.target.value) } : x)))}
                              placeholder="%"
                              title="Discount %"
                              className={`${inputCls} font-[JetBrains_Mono] px-2`}
                            />
                          </div>
                          <div className="col-span-10 sm:col-span-2">
                            <select
                              value={item.taxRatePercent}
                              onChange={(e) => setBillItems(billItems.map((x, i) => (i === idx ? { ...x, taxRatePercent: Number(e.target.value) } : x)))}
                              className={inputCls}
                            >
                              {GST_SLABS.map((s) => (
                                <option key={s} value={s}>{s}%</option>
                              ))}
                            </select>
                          </div>
                          <div className="col-span-2 sm:col-span-1 text-right">
                            {billItems.length > 1 && (
                              <button
                                type="button"
                                aria-label="Remove bill row"
                                onClick={() => setBillItems(billItems.filter((_, i) => i !== idx))}
                                className="p-1.5 text-[#718096] hover:text-[#E45858]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => setBillItems([...billItems, createEmptyBillItem()])}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#14243A] dark:text-slate-200"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add row
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <label className="block">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Status</span>
                        <select value={billStatus} onChange={(e) => setBillStatus(e.target.value as Exclude<InvoiceStatus, 'cancelled'>)} className={inputCls}>
                          <option value="sent">Sent / Unpaid</option>
                          <option value="paid">Paid</option>
                          <option value="partially_paid">Partially Paid</option>
                          <option value="overdue">Overdue</option>
                          <option value="draft">Draft</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Amount paid ({currency})</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          disabled={billStatus === 'paid' || billStatus === 'draft'}
                          value={billAmountPaid}
                          onChange={(e) => setBillAmountPaid(e.target.value)}
                          placeholder="0.00"
                          className={`${inputCls} font-[JetBrains_Mono] disabled:opacity-50`}
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Notes</span>
                        <input value={billNotes} onChange={(e) => setBillNotes(e.target.value)} placeholder="Optional message shown on printed bill" className={inputCls} />
                      </label>
                    </div>

                    {billError && <p className="text-xs font-semibold text-[#E45858]">{billError}</p>}
                  </div>

                  {/* Live Totals Card */}
                  <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 h-fit space-y-4">
                    <h4 className="text-sm font-bold text-[#14243A] dark:text-white">Live Bill Summary</h4>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between"><span className="text-[#718096]">Subtotal</span><span className="font-[JetBrains_Mono]">{formatMoney(draftBillCalc.totals.subtotalPaise, currency)}</span></div>
                      <div className="flex justify-between"><span className="text-[#718096]">Discount</span><span className="font-[JetBrains_Mono] text-[#12A878]">-{formatMoney(draftBillCalc.totals.discountPaise, currency)}</span></div>
                      {billTaxMode === 'intra' && (
                        <>
                          <div className="flex justify-between"><span className="text-[#718096]">CGST</span><span className="font-[JetBrains_Mono]">{formatMoney(draftBillCalc.totals.cgstPaise, currency)}</span></div>
                          <div className="flex justify-between"><span className="text-[#718096]">SGST</span><span className="font-[JetBrains_Mono]">{formatMoney(draftBillCalc.totals.sgstPaise, currency)}</span></div>
                        </>
                      )}
                      {billTaxMode === 'inter' && (
                        <div className="flex justify-between"><span className="text-[#718096]">IGST</span><span className="font-[JetBrains_Mono]">{formatMoney(draftBillCalc.totals.igstPaise, currency)}</span></div>
                      )}
                      <div className="flex justify-between text-base font-extrabold text-[#14243A] dark:text-white pt-3 border-t border-slate-100 dark:border-slate-800">
                        <span>Grand Total</span>
                        <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(draftBillCalc.totals.grandTotalPaise, currency)}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[#718096]">Balance Due</span>
                        <span className="font-[JetBrains_Mono] font-bold text-[#C27803]">{formatMoney(draftBillCalc.balanceDuePaise, currency)}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold transition-colors"
                    >
                      {editingBillId ? 'Update Bill' : 'Save Bill to Dashboard'}
                    </button>
                    {editingBillId && (
                      <button
                        type="button"
                        onClick={resetBillForm}
                        className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        Cancel edit
                      </button>
                    )}
                  </div>
                </form>
              )}

              {billSubTab === 'list' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden">
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 justify-between">
                    <div className="relative flex-1 max-w-xs">
                      <Search className="w-3.5 h-3.5 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={billSearch}
                        onChange={(e) => setBillSearch(e.target.value)}
                        placeholder="Search bill # or customer..."
                        className={`${inputCls} pl-8 py-1.5 text-xs`}
                      />
                    </div>
                    <select
                      aria-label="Filter bills by status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as 'all' | Exclude<InvoiceStatus, 'cancelled'>)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="all">All statuses</option>
                      <option value="paid">Paid</option>
                      <option value="sent">Sent</option>
                      <option value="partially_paid">Partial</option>
                      <option value="overdue">Overdue</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>

                  {filteredBills.length === 0 ? (
                    <div className="p-10 text-center text-xs text-[#718096]">
                      No bills found. Create your first bill to see it here.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 dark:border-slate-800 text-[#718096]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">Bill #</th>
                            <th className="py-3 px-4 font-semibold">Customer</th>
                            <th className="py-3 px-4 font-semibold">Due</th>
                            <th className="py-3 px-4 font-semibold text-right">Total</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                            <th className="py-3 px-4 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {filteredBills.map((b) => (
                            <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-3 px-4 font-[JetBrains_Mono] text-[#718096]">{b.invoiceNumber}</td>
                              <td className="py-3 px-4 font-semibold text-[#172437] dark:text-white">{b.customerName}</td>
                              <td className="py-3 px-4 text-[#718096]">{formatDateShort(b.dueDate)}</td>
                              <td className="py-3 px-4 text-right font-[JetBrains_Mono] font-bold tabular-nums">{formatMoney(b.totals.grandTotalPaise, currency)}</td>
                              <td className="py-3 px-4"><StatusDotLabel label={labelForStatus(b.status)} tone={toneForStatus(b.status)} /></td>
                              <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                                {b.status !== 'paid' && (
                                  <button
                                    type="button"
                                    title="Mark paid and log receipt"
                                    onClick={() => {
                                      const duePaise = b.balanceDuePaise;
                                      const receipt: StudioPayment = {
                                        id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                        billId: b.id,
                                        invoiceNumber: b.invoiceNumber,
                                        customerName: b.customerName,
                                        amountPaise: duePaise,
                                        method: 'upi',
                                        reference: 'Quick mark-paid',
                                        date: getTodayIso(),
                                        notes: '',
                                        createdAt: new Date().toISOString(),
                                      };
                                      update({
                                        ...state,
                                        bills: state.bills.map((x) =>
                                          x.id === b.id ? { ...x, status: 'paid', amountPaidPaise: x.totals.grandTotalPaise, balanceDuePaise: 0 } : x
                                        ),
                                        payments: duePaise > 0 ? [receipt, ...state.payments] : state.payments,
                                      });
                                      showNotice('Marked paid & logged in Payments.');
                                    }}
                                    className="px-2 py-1 rounded text-[11px] font-semibold text-[#12A878] hover:bg-[#E7F8F1] dark:hover:bg-[#12A878]/10"
                                  >
                                    Paid
                                  </button>
                                )}
                                <button type="button" title="Copy reminder message" onClick={() => void handleCopyReminder(b)} className="p-1 text-[#718096] hover:text-[#12A878]">
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button type="button" title="Duplicate bill" onClick={() => handleDuplicateBill(b)} className="px-1.5 py-1 text-[11px] font-semibold text-[#475569] dark:text-slate-300 hover:text-[#12A878]">
                                  Dup
                                </button>
                                <button type="button" title="Preview / Print" onClick={() => { setPreviewBillId(b.id); setTab('preview'); }} className="p-1 text-[#718096] hover:text-[#14243A] dark:hover:text-white">
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button type="button" title="Edit" onClick={() => handleEditBill(b)} className="p-1 text-[#718096] hover:text-[#14243A] dark:hover:text-white">
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete"
                                  onClick={() => {
                                    update({ ...state, bills: state.bills.filter((x) => x.id !== b.id) });
                                    showNotice('Bill removed.');
                                  }}
                                  className="p-1 text-[#718096] hover:text-[#E45858]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ======================== TAB 4: QUOTES ======================== */}
          {tab === 'quotes' && (
            <StudioQuotesTab
              state={state}
              currency={currency}
              onUpdate={update}
              onNotify={showNotice}
              onConverted={(billId) => {
                setPreviewBillId(billId);
                setTab('preview');
              }}
            />
          )}

          {/* ======================== TAB 5: CATALOG ======================== */}
          {tab === 'catalog' && (
            <StudioCatalogTab
              state={state}
              currency={currency}
              onUpdate={update}
              onNotify={showNotice}
              onUseInBill={handleInsertProductIntoBill}
            />
          )}

          {/* ======================== TAB 6: CUSTOMERS ======================== */}
          {tab === 'customers' && (
            <StudioCustomersTab
              state={state}
              bills={state.bills}
              currency={currency}
              onUpdate={update}
              onNotify={showNotice}
              onBillCustomer={handleStartBillForCustomer}
            />
          )}

          {/* ======================== TAB 7: EXPENSES ======================== */}
          {tab === 'expenses' && (
            <StudioExpensesTab
              state={state}
              currency={currency}
              onUpdate={update}
              onNotify={showNotice}
            />
          )}

          {/* ======================== TAB: RECURRING BILLS ======================== */}
          {tab === 'recurring' && (
            <StudioRecurringTab
              state={state}
              currency={currency}
              onUpdate={update}
              onNotify={showNotice}
              onGenerated={(billId) => {
                setPreviewBillId(billId);
                setTab('preview');
              }}
            />
          )}

          {/* ======================== TAB: PAYMENTS LEDGER ======================== */}
          {tab === 'payments' && (
            <StudioPaymentsTab
              state={state}
              currency={currency}
              onUpdate={update}
              onNotify={showNotice}
            />
          )}

          {/* ======================== TAB: GST & P&L REPORTS ======================== */}
          {tab === 'reports' && (
            <StudioReportsTab
              state={state}
              currency={currency}
              onNotify={showNotice}
            />
          )}

          {/* ======================== TAB 8: INVOICE PRINT ======================== */}
          {tab === 'preview' && (
            <StudioInvoicePreview
              state={state}
              bills={state.bills}
              company={state.company}
              currency={currency}
              activeBill={activePreviewBill}
              onSelectBill={(id) => setPreviewBillId(id)}
              onUpdateTemplate={handleUpdateTemplate}
              onNotify={showNotice}
            />
          )}
        </div>
      </div>

      <StudioQuickSearch
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        actions={quickActions}
      />
    </div>
  );
}
