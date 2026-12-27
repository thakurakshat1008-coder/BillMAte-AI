import React, { useEffect, useState } from 'react';
import { CreditCard, Plus, RotateCcw, AlertCircle } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  listInvoices,
  listPayments,
  recordManualPayment,
  updateInvoiceStatus,
  updatePaymentStatus,
} from '../services/storageService';
import type { Invoice, PaymentMethod, PaymentRecord } from '../types/models';
import { formatDateShort, formatMoney, getTodayIso } from '../utils/formatters';
import {
  calculateBalanceAndStatus,
  fromPaise,
  recalculateInvoiceFromPayments,
  toPaise,
} from '../utils/invoiceMath';

export function PaymentsPage() {
  const { business } = useAuth();
  const { showToast } = useToast();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [razorpayStatus, setRazorpayStatus] = useState<{ configured: boolean; mode: string } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [invoiceId, setInvoiceId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentRecord['status']>('all');

  const load = async () => {
    if (!business) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [pay, inv] = await Promise.all([
        listPayments(business.id, business.ownerId),
        listInvoices(business.id, business.ownerId),
      ]);
      setPayments(pay);
      setInvoices(inv);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    void fetch('/api/payments/razorpay/config')
      .then((r) => r.json())
      .then((d: { configured: boolean; mode: string }) => setRazorpayStatus(d))
      .catch(() => setRazorpayStatus(null));
  }, [business]);

  const unpaidInvoices = invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'paid' && i.balanceDuePaise > 0);

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv) {
      showToast('Select an invoice', 'Choose an unpaid invoice to link this payment.', 'error');
      return;
    }
    const amtPaise = toPaise(amount);
    if (amtPaise <= 0 || amtPaise > inv.balanceDuePaise) {
      showToast('Invalid amount', 'Payment must be greater than zero and at most the balance due.', 'error');
      return;
    }
    setSaving(true);
    try {
      const newPaid = inv.amountPaidPaise + amtPaise;
      const calc = calculateBalanceAndStatus(inv.grandTotalPaise, newPaid, inv.dueDate, inv.status);
      await recordManualPayment(
        {
          businessId: business.id,
          ownerId: business.ownerId,
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          customerId: inv.customerId,
          customerName: inv.customerName,
          amountPaise: amtPaise,
          method,
          reference,
          paymentDate: date,
          notes,
        },
        { amountPaidPaise: newPaid, balanceDuePaise: calc.balanceDuePaise, status: calc.status }
      );
      showToast('Payment logged', `${formatMoney(amtPaise, business.currency)} recorded manually.`, 'success');
      setShowModal(false);
      setReference('');
      setNotes('');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleMarkRefunded = async (p: PaymentRecord) => {
    await updatePaymentStatus(p.id, 'refunded');
    const parentInv = invoices.find((i) => i.id === p.invoiceId);
    if (parentInv) {
      const updatedPayments = payments.map((rec) =>
        rec.id === p.id ? { ...rec, status: 'refunded' as const } : rec
      );
      const recalculated = recalculateInvoiceFromPayments(
        parentInv.grandTotalPaise,
        updatedPayments.filter((rec) => rec.invoiceId === parentInv.id),
        parentInv.dueDate,
        parentInv.status,
        getTodayIso()
      );
      await updateInvoiceStatus(
        parentInv.id,
        recalculated.status,
        recalculated.amountPaidPaise,
        recalculated.balanceDuePaise
      );
      showToast(
        'Refund recorded & invoice updated',
        `${parentInv.invoiceNumber} balance restored to ${formatMoney(recalculated.balanceDuePaise, currency)}.`,
        'info'
      );
    } else {
      showToast('Refund status updated', `Payment ${p.reference || p.id} marked refunded.`, 'info');
    }
    await load();
  };

  const currency = business?.currency || 'INR';
  const totalCollectedPaise = payments
    .filter((p) => p.status !== 'refunded' && p.status !== 'failed')
    .reduce((s, p) => s + p.amountPaise, 0);
  const totalRefundedPaise = payments
    .filter((p) => p.status === 'refunded')
    .reduce((s, p) => s + p.amountPaise, 0);
  const verifiedOnlineCount = payments.filter((p) => p.source === 'razorpay_verified' && p.status !== 'refunded').length;

  const filteredPayments = payments.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.invoiceNumber.toLowerCase().includes(q) ||
      p.customerName.toLowerCase().includes(q) ||
      (p.reference || '').toLowerCase().includes(q) ||
      p.method.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell
      title="Payments"
      subtitle="Manual records and server-verified Razorpay transactions"
      actions={
        <button
          type="button"
          onClick={() => {
            if (unpaidInvoices[0]) {
              setInvoiceId(unpaidInvoices[0].id);
              setAmount(String(fromPaise(unpaidInvoices[0].balanceDuePaise)));
            }
            setShowModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs sm:text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          Record Payment
        </button>
      }
    >
      {razorpayStatus && !razorpayStatus.configured && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#E8A23B]/40 bg-[#E8A23B]/10 px-4 py-3 text-xs text-[#172437] dark:text-slate-200">
          <AlertCircle className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Online Razorpay checkout is currently <strong>not configured</strong> (server mode: {razorpayStatus.mode}). Add <span className="font-mono">RAZORPAY_KEY_ID</span>, <span className="font-mono">RAZORPAY_KEY_SECRET</span>, and <span className="font-mono">RAZORPAY_WEBHOOK_SECRET</span> in <strong>Settings &gt; Secrets</strong> to accept verified online payments. Invoices are never marked paid from the browser alone.
          </p>
        </div>
      )}

      {payments.length > 0 && (
        <div className="mb-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
              <p className="text-xs font-medium text-[#718096]">Net Collected</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#12A878] mt-1">
                {formatMoney(totalCollectedPaise, currency)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
              <p className="text-xs font-medium text-[#718096]">Refunded Total</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#E45858] mt-1">
                {formatMoney(totalRefundedPaise, currency)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
              <p className="text-xs font-medium text-[#718096]">Verified Online Payments</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#14243A] dark:text-white mt-1">
                {verifiedOnlineCount}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by invoice #, customer, method, or UTR..."
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-3.5 py-2 text-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PaymentRecord['status'])}
              aria-label="Filter payments by status"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-3 py-2 text-sm"
            >
              <option value="all">All statuses</option>
              <option value="recorded">Recorded</option>
              <option value="verified">Verified</option>
              <option value="refunded">Refunded</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="w-6 h-6" />}
          title="No payments recorded yet"
          description="Record manual UPI, cash, card, cheque, or bank transfer payments against your invoices."
          actionLabel="Record First Payment"
          onAction={() => setShowModal(true)}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[740px]">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
              <tr>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Invoice</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Method / Source</th>
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Amount</th>
                <th className="px-5 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPayments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-3 text-xs text-[#718096]">{formatDateShort(p.paymentDate)}</td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold">{p.invoiceNumber}</td>
                  <td className="px-4 py-3">{p.customerName}</td>
                  <td className="px-4 py-3 text-xs capitalize">
                    {p.method.replace('_', ' ')} · {p.source === 'razorpay_verified' ? 'Verified' : 'Manual'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#718096]">{p.reference || '—'}</td>
                  <td className={`px-4 py-3 text-xs font-semibold capitalize ${p.status === 'refunded' ? 'text-[#E45858]' : 'text-[#12A878]'}`}>
                    {p.status}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                    {formatMoney(p.amountPaise, currency)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {p.status !== 'refunded' && (
                      <button
                        type="button"
                        onClick={() => void handleMarkRefunded(p)}
                        title="Mark refunded"
                        className="inline-flex items-center gap-1 text-xs text-[#718096] hover:text-[#E45858]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Refund
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveManual} className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A] dark:text-white">Record Manual Payment</h2>
            {unpaidInvoices.length === 0 ? (
              <p className="text-xs text-[#718096]">You have no open invoices with an outstanding balance.</p>
            ) : (
              <>
                <div>
                  <label htmlFor="pm-inv" className="block text-xs font-semibold mb-1">Invoice</label>
                  <select
                    id="pm-inv"
                    value={invoiceId}
                    onChange={(e) => {
                      setInvoiceId(e.target.value);
                      const inv = unpaidInvoices.find((i) => i.id === e.target.value);
                      if (inv) setAmount(String(fromPaise(inv.balanceDuePaise)));
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                  >
                    <option value="">Select invoice...</option>
                    {unpaidInvoices.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.invoiceNumber} — {i.customerName} (Due {formatMoney(i.balanceDuePaise, currency)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="pm-amt" className="block text-xs font-semibold mb-1">Amount</label>
                    <input id="pm-amt" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label htmlFor="pm-date" className="block text-xs font-semibold mb-1">Date</label>
                    <input id="pm-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
                  </div>
                </div>
                <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} aria-label="Payment method" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm">
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="cheque">Cheque</option>
                </select>
                <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transaction reference / UTR" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">Close</button>
              {unpaidInvoices.length > 0 && (
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-[#12A878] text-white text-xs font-semibold">
                  {saving ? 'Saving...' : 'Save Payment'}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
