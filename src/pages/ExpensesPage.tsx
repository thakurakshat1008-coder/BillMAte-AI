import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Receipt, Trash2, Edit, Download, FileText, RefreshCw, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { AppShell } from '../components/AppShell';
import { ConfirmDialog, EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { deleteExpense, listExpenses, saveExpense } from '../services/storageService';
import type { Expense, ExpenseApprovalStatus } from '../types/models';
import { exportRowsToCsv, formatDateShort, formatMoney, formatPlainAmount, getTodayIso } from '../utils/formatters';
import { fromPaise, toPaise } from '../utils/invoiceMath';
import { downloadReportPdf } from '../utils/pdfGenerator';

const CATEGORIES = [
  'Office & Rent',
  'Software & SaaS',
  'Inventory & Stock',
  'Travel & Fuel',
  'Marketing',
  'Utilities',
  'Salaries',
  'Scanned Vendor Bill',
  'Other',
];

const PAYMENT_METHODS = [
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'cash', label: 'Cash' },
  { value: 'cheque', label: 'Cheque' },
];

const APPROVAL_META: Record<ExpenseApprovalStatus, { label: string; className: string; icon: React.ReactNode }> = {
  approved: {
    label: 'Approved',
    className: 'text-[#12A878]',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  pending: {
    label: 'Pending',
    className: 'text-[#C27803]',
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  rejected: {
    label: 'Rejected',
    className: 'text-[#E45858]',
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

export function ExpensesPage() {
  const { business } = useAuth();
  const { showToast } = useToast();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ExpenseApprovalStatus>('all');
  const [search, setSearch] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [vendor, setVendor] = useState('');
  const [vendorGstin, setVendorGstin] = useState('');
  const [amount, setAmount] = useState('');
  const [tax, setTax] = useState('0');
  const [date, setDate] = useState(getTodayIso());
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [reference, setReference] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState<ExpenseApprovalStatus>('approved');
  const [notes, setNotes] = useState('');

  const load = async () => {
    if (!business) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setExpenses(await listExpenses(business.id, business.ownerId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [business]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((ex) => {
      if (categoryFilter !== 'all' && ex.category !== categoryFilter) return false;
      const st = ex.approvalStatus || 'approved';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (
        q &&
        !ex.title.toLowerCase().includes(q) &&
        !ex.vendor.toLowerCase().includes(q) &&
        !(ex.vendorGstin || '').toLowerCase().includes(q) &&
        !(ex.reference || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [expenses, categoryFilter, statusFilter, search]);

  const monthlyChartData = useMemo(() => {
    const map = new Map<string, { month: string; base: number; tax: number }>();
    for (const ex of filtered) {
      const m = (ex.date || '').slice(0, 7) || 'Unknown';
      const cur = map.get(m) || { month: m, base: 0, tax: 0 };
      cur.base += ex.amountPaise / 100;
      cur.tax += ex.taxPaise / 100;
      map.set(m, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [filtered]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory(CATEGORIES[0]);
    setVendor('');
    setVendorGstin('');
    setAmount('');
    setTax('0');
    setDate(getTodayIso());
    setPaymentMethod('bank_transfer');
    setReference('');
    setRecurring(false);
    setApprovalStatus('approved');
    setNotes('');
    setShowForm(true);
  };

  const openEdit = (ex: Expense) => {
    setEditing(ex);
    setTitle(ex.title);
    setCategory(ex.category);
    setVendor(ex.vendor);
    setVendorGstin(ex.vendorGstin || '');
    setAmount(String(fromPaise(ex.amountPaise)));
    setTax(String(fromPaise(ex.taxPaise)));
    setDate(ex.date);
    setPaymentMethod(ex.paymentMethod || 'bank_transfer');
    setReference(ex.reference || '');
    setRecurring(Boolean(ex.recurring));
    setApprovalStatus(ex.approvalStatus || 'approved');
    setNotes(ex.notes || '');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business || !title.trim()) return;
    await saveExpense({
      id: editing?.id,
      businessId: business.id,
      ownerId: business.ownerId,
      title: title.trim(),
      category,
      vendor: vendor.trim() || 'General',
      vendorGstin: vendorGstin.trim().toUpperCase(),
      amountPaise: toPaise(amount),
      taxPaise: toPaise(tax),
      date,
      paymentMethod,
      reference: reference.trim(),
      recurring,
      approvalStatus,
      notes: notes.trim(),
    });
    showToast(editing ? 'Expense updated' : 'Expense added', title.trim(), 'success');
    setShowForm(false);
    await load();
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      'billmate_expenses.csv',
      ['Date', 'Title', 'Vendor', 'Vendor GSTIN', 'Category', 'Method', 'Reference', 'Status', 'Recurring', 'Base Amount', 'Tax', 'Total'],
      filtered.map((ex) => [
        ex.date,
        ex.title,
        ex.vendor,
        ex.vendorGstin || '',
        ex.category,
        (ex.paymentMethod || 'bank_transfer').replace('_', ' '),
        ex.reference || '',
        ex.approvalStatus || 'approved',
        ex.recurring ? 'Yes' : 'No',
        formatPlainAmount(ex.amountPaise),
        formatPlainAmount(ex.taxPaise),
        formatPlainAmount(ex.amountPaise + ex.taxPaise),
      ])
    );
  };

  const handleExportPdf = () => {
    downloadReportPdf(
      'BillMate AI — Expenses Ledger',
      `${business?.name || ''} · ${filtered.length} record(s) · Exported ${new Date().toLocaleDateString('en-IN')}`,
      ['Date', 'Title', 'Vendor', 'Category', 'Status', 'Tax', 'Total'],
      filtered.map((ex) => [
        formatDateShort(ex.date),
        ex.title,
        ex.vendor,
        ex.category,
        (ex.approvalStatus || 'approved').toUpperCase(),
        formatPlainAmount(ex.taxPaise),
        formatPlainAmount(ex.amountPaise + ex.taxPaise),
      ]),
      'billmate_expenses_report.pdf'
    );
  };

  const currency = business?.currency || 'INR';
  const totalOutflow = filtered.reduce((s, e) => s + e.amountPaise + e.taxPaise, 0);
  const totalTaxPaid = filtered.reduce((s, e) => s + e.taxPaise, 0);
  const pendingCount = filtered.filter((e) => e.approvalStatus === 'pending').length;
  const recurringCount = filtered.filter((e) => e.recurring).length;

  return (
    <AppShell
      title="Expenses"
      subtitle={`Total recorded: ${formatMoney(totalOutflow, currency)}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs sm:text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      }
    >
      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
          <p className="text-xs text-[#718096]">Total Outflow</p>
          <p className="text-lg font-mono font-bold tabular-nums mt-1 text-[#14243A] dark:text-white">{formatMoney(totalOutflow, currency)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
          <p className="text-xs text-[#718096]">Input GST Credit Est.</p>
          <p className="text-lg font-mono font-bold tabular-nums mt-1 text-[#12A878]">{formatMoney(totalTaxPaid, currency)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
          <p className="text-xs text-[#718096]">Pending Approval</p>
          <p className="text-lg font-mono font-bold tabular-nums mt-1 text-[#C27803]">{pendingCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
          <p className="text-xs text-[#718096]">Recurring Bills</p>
          <p className="text-lg font-mono font-bold tabular-nums mt-1 text-[#14243A] dark:text-white">{recurringCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title, vendor, GSTIN, ref..."
          aria-label="Search expenses"
          className="flex-1 min-w-[200px] max-w-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-3 py-2 text-sm"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-3 py-2 text-sm"
        >
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ExpenseApprovalStatus)}
          aria-label="Filter by approval status"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-3 py-2 text-sm"
        >
          <option value="all">All statuses</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Monthly breakdown bar chart */}
      {!loading && monthlyChartData.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 mb-6">
          <h2 className="text-sm font-bold text-[#14243A] dark:text-white mb-3">Monthly Expense Breakdown</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#718096' }} />
                <YAxis tick={{ fontSize: 11, fill: '#718096' }} width={56} />
                <Tooltip />
                <Bar dataKey="base" name="Base Expense" stackId="a" fill="#14243A" radius={[0, 0, 0, 0]} />
                <Bar dataKey="tax" name="GST / Tax" stackId="a" fill="#12A878" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-6 h-6" />}
          title={expenses.length === 0 ? 'No expenses recorded' : 'No matching expenses'}
          description={
            expenses.length === 0
              ? 'Log vendor bills and operating costs manually, or use the AI Invoice Scanner to capture supplier invoices.'
              : 'Try adjusting your search or category filters.'
          }
          actionLabel={expenses.length === 0 ? 'Add Expense' : undefined}
          onAction={expenses.length === 0 ? openCreate : undefined}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[820px]">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
              <tr>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Expense</th>
                <th className="px-4 py-3 font-semibold">Vendor / GSTIN</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Tax</th>
                <th className="px-4 py-3 font-semibold text-right">Total</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((ex) => {
                const statusKey = ex.approvalStatus || 'approved';
                const statusMeta = APPROVAL_META[statusKey];
                return (
                  <tr key={ex.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="px-5 py-3 text-xs text-[#718096] whitespace-nowrap">{formatDateShort(ex.date)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#172437] dark:text-white inline-flex items-center gap-1.5">
                        {ex.title}
                        {ex.recurring && (
                          <span title="Recurring expense" className="text-[#12A878]">
                            <RefreshCw className="w-3 h-3" />
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#718096] capitalize">
                        {(ex.paymentMethod || 'bank_transfer').replace('_', ' ')}
                        {ex.reference ? ` · Ref: ${ex.reference}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-[#475569] dark:text-slate-300">{ex.vendor}</p>
                      {ex.vendorGstin && <p className="font-mono text-[11px] text-[#718096]">{ex.vendorGstin}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#718096]">{ex.category}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span className={`inline-flex items-center gap-1 ${statusMeta.className}`}>
                        {statusMeta.icon}
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-xs">{formatMoney(ex.taxPaise, currency)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">{formatMoney(ex.amountPaise + ex.taxPaise, currency)}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => openEdit(ex)} aria-label={`Edit ${ex.title}`} className="p-1.5 rounded text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800">
                          <Edit className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(ex)} aria-label={`Delete ${ex.title}`} className="p-1.5 rounded text-[#E45858] hover:bg-[#E45858]/10">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSave} className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-6 space-y-3.5 max-h-[92vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-[#14243A] dark:text-white">{editing ? 'Edit Expense' : 'Add Expense'}</h2>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Expense title *" aria-label="Expense title" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Vendor name" aria-label="Vendor name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <input value={vendorGstin} onChange={(e) => setVendorGstin(e.target.value.toUpperCase())} placeholder="Vendor GSTIN (optional)" aria-label="Vendor GSTIN" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono uppercase" />
              <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Expense category" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} aria-label="Payment method" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm">
                {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
              <input required type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`Base Amount (${currency}) *`} aria-label="Base amount" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
              <input type="number" step="0.01" min="0" value={tax} onChange={(e) => setTax(e.target.value)} placeholder={`GST / Tax (${currency})`} aria-label="Tax amount" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Expense date" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Bill / Ref #" aria-label="Bill reference number" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
              <select value={approvalStatus} onChange={(e) => setApprovalStatus(e.target.value as ExpenseApprovalStatus)} aria-label="Approval status" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm">
                <option value="approved">Approved</option>
                <option value="pending">Pending Review</option>
                <option value="rejected">Rejected</option>
              </select>
              <label className="inline-flex items-center gap-2 text-sm px-1">
                <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} />
                Recurring expense
              </label>
            </div>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Notes" aria-label="Expense notes" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs font-semibold">Save</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete expense?"
        description={`Remove "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteExpense(deleteTarget.id);
            setDeleteTarget(null);
            await load();
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
