import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Plus, FileText, Copy, Trash2, Download } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ConfirmDialog, EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { deleteDraftInvoice, listInvoices, saveInvoice } from '../services/storageService';
import type { Invoice, InvoiceStatus } from '../types/models';
import { formatDateShort, formatMoney, INVOICE_STATUS_META } from '../utils/formatters';
import { formatInvoiceNumber } from '../utils/invoiceMath';
import { downloadInvoicePdf } from '../utils/pdfGenerator';

const PAGE_SIZE = 10;

export function InvoicesPage() {
  const { business } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const recurringOnly = searchParams.get('filter') === 'recurring';

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'due_asc'>('date_desc');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    if (!business) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await listInvoices(business.id, business.ownerId);
      setInvoices(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [business]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .filter((inv) => (!recurringOnly ? true : Boolean(inv.recurring)))
      .filter((inv) => (statusFilter === 'all' ? true : inv.status === statusFilter))
      .filter(
        (inv) =>
          !q ||
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === 'date_asc') return (a.issueDate || '').localeCompare(b.issueDate || '');
        if (sortBy === 'amount_desc') return b.grandTotalPaise - a.grandTotalPaise;
        if (sortBy === 'due_asc') return (a.dueDate || '').localeCompare(b.dueDate || '');
        return (b.issueDate || '').localeCompare(a.issueDate || '');
      });
  }, [invoices, search, statusFilter, sortBy, recurringOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleDuplicate = async (inv: Invoice) => {
    if (!business) return;
    const nextNum = formatInvoiceNumber(business.invoicePrefix, business.nextInvoiceSeq);
    const id = await saveInvoice(
      {
        ...inv,
        id: undefined,
        invoiceNumber: nextNum,
        status: 'draft',
        amountPaidPaise: 0,
        balanceDuePaise: inv.grandTotalPaise,
      },
      { businessId: business.id, nextSeq: business.nextInvoiceSeq + 1 }
    );
    showToast('Invoice duplicated', `Created draft ${nextNum}`, 'success');
    navigate(`/app/invoices/${id}`);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDraftInvoice(deleteTarget.id);
      showToast('Draft deleted', `${deleteTarget.invoiceNumber} was removed.`, 'success');
      setDeleteTarget(null);
      await load();
    } finally {
      setDeleting(false);
    }
  };

  const currency = business?.currency || 'INR';

  return (
    <AppShell
      title={recurringOnly ? 'Recurring Invoices' : 'Invoices'}
      subtitle={recurringOnly ? 'Manage repeat billing schedules' : `${filtered.length} invoices matching current filters`}
      actions={
        <Link
          to="/app/invoices/new"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs sm:text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Create Invoice
        </Link>
      }
    >
      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by invoice number or customer..."
            aria-label="Search invoices"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] pl-9 pr-3.5 py-2 text-sm text-[#172437] dark:text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as InvoiceStatus | 'all');
            setPage(1);
          }}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-3 py-2 text-sm text-[#172437] dark:text-white"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="sent">Sent</option>
          <option value="partially_paid">Partially paid</option>
          <option value="paid">Paid</option>
          <option value="overdue">Overdue</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label="Sort invoices"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-3 py-2 text-sm text-[#172437] dark:text-white"
        >
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="amount_desc">Highest amount</option>
          <option value="due_asc">Earliest due date</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : paginated.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title={recurringOnly ? 'No recurring invoices yet' : 'No invoices found'}
          description={
            invoices.length === 0
              ? 'Create your first GST-ready invoice with automatic CGST/SGST or IGST calculation and instant PDF download.'
              : 'Try clearing your search or status filter.'
          }
          actionLabel="Create Invoice"
          onAction={() => navigate('/app/invoices/new')}
        />
      ) : (
        <>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[760px]">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096] dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Issued</th>
                  <th className="px-4 py-3 font-semibold">Due</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold text-right">Balance</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map((inv) => {
                  const meta = INVOICE_STATUS_META[inv.status];
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3 font-mono text-xs font-semibold">
                        <Link to={`/app/invoices/${inv.id}`} className="text-[#14243A] dark:text-white hover:text-[#12A878]">
                          {inv.invoiceNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#172437] dark:text-slate-200">{inv.customerName}</td>
                      <td className="px-4 py-3 text-xs text-[#718096] dark:text-slate-400">{formatDateShort(inv.issueDate)}</td>
                      <td className="px-4 py-3 text-xs text-[#718096] dark:text-slate-400">{formatDateShort(inv.dueDate)}</td>
                      <td className={`px-4 py-3 text-xs font-semibold ${meta.textClass}`}>{meta.label}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#14243A] dark:text-white">
                        {formatMoney(inv.grandTotalPaise, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569] dark:text-slate-300">
                        {formatMoney(inv.balanceDuePaise, currency)}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => business && downloadInvoicePdf(inv, business)}
                            title="Download PDF"
                            aria-label={`Download PDF for ${inv.invoiceNumber}`}
                            className="p-1.5 rounded text-[#718096] hover:text-[#14243A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDuplicate(inv)}
                            title="Duplicate invoice"
                            aria-label={`Duplicate ${inv.invoiceNumber}`}
                            className="p-1.5 rounded text-[#718096] hover:text-[#14243A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          {inv.status === 'draft' && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(inv)}
                              title="Delete draft"
                              aria-label={`Delete draft ${inv.invoiceNumber}`}
                              className="p-1.5 rounded text-[#E45858] hover:bg-[#E45858]/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-[#718096] dark:text-slate-400">
              <span>Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete draft invoice?"
        description={`This will permanently remove draft ${deleteTarget?.invoiceNumber}.`}
        confirmLabel="Delete draft"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
