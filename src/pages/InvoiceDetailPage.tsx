import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Download, Printer, Share2, Edit, ArrowLeft, CreditCard, Ban, Mail, MessageCircle, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getInvoiceById,
  listPayments,
  recordManualPayment,
  updateInvoiceStatus,
} from '../services/storageService';
import type { Invoice, PaymentMethod, PaymentRecord } from '../types/models';
import { formatDateShort, formatMoney, getTodayIso, INVOICE_STATUS_META } from '../utils/formatters';
import { calculateBalanceAndStatus, canTransitionInvoiceStatus, fromPaise, toPaise } from '../utils/invoiceMath';
import { amountToWords, buildBillShareText, buildUpiPaymentUri } from '../utils/amountWords';
import { downloadInvoicePdf } from '../utils/pdfGenerator';

export function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { business } = useAuth();
  const { showToast } = useToast();

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPayModal, setShowPayModal] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [creditNoteNumber, setCreditNoteNumber] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('upi');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(getTodayIso());
  const [payNotes, setPayNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!id || !business) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [inv, pays] = await Promise.all([
        getInvoiceById(id),
        listPayments(business.id, business.ownerId),
      ]);
      setInvoice(inv);
      setPayments(pays.filter((p) => p.invoiceId === id));
      if (inv) setPayAmount(String(fromPaise(inv.balanceDuePaise)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id, business]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice || !business) return;
    const amtPaise = toPaise(payAmount);
    if (amtPaise <= 0 || amtPaise > invoice.balanceDuePaise) {
      showToast('Invalid amount', 'Enter an amount between ₹0.01 and the balance due.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const newPaid = invoice.amountPaidPaise + amtPaise;
      const calc = calculateBalanceAndStatus(invoice.grandTotalPaise, newPaid, invoice.dueDate, invoice.status);
      await recordManualPayment(
        {
          businessId: business.id,
          ownerId: business.ownerId,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          customerId: invoice.customerId,
          customerName: invoice.customerName,
          amountPaise: amtPaise,
          method: payMethod,
          reference: payRef,
          paymentDate: payDate,
          notes: payNotes,
        },
        {
          amountPaidPaise: newPaid,
          balanceDuePaise: calc.balanceDuePaise,
          status: calc.status,
        }
      );
      showToast('Payment recorded', `Logged ${formatMoney(amtPaise, business.currency)} manually.`, 'success');
      setShowPayModal(false);
      setPayRef('');
      setPayNotes('');
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!invoice) return;
    if (!canTransitionInvoiceStatus(invoice.status, 'cancelled')) {
      showToast('Cannot cancel', 'This invoice cannot be cancelled from its current status.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await updateInvoiceStatus(invoice.id, 'cancelled', invoice.amountPaidPaise, invoice.balanceDuePaise, {
        cancelReason: cancelReason.trim(),
        creditNoteNumber: creditNoteNumber.trim(),
      });
      showToast('Invoice cancelled', `${invoice.invoiceNumber} is now cancelled.`, 'info');
      setShowCancelDialog(false);
      setCancelReason('');
      setCreditNoteNumber('');
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const shareMessage =
    invoice && business
      ? buildBillShareText({
          companyName: business.name,
          invoiceNumber: invoice.invoiceNumber,
          customerName: invoice.customerName,
          totalFormatted: formatMoney(invoice.grandTotalPaise, business.currency),
          balanceFormatted: formatMoney(invoice.balanceDuePaise, business.currency),
          dueDate: formatDateShort(invoice.dueDate),
          upiId: business.upiId,
        })
      : '';

  const handleShare = async () => {
    if (!shareMessage) return;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareMessage);
      showToast('Copied message', 'Invoice follow-up message copied to clipboard.', 'success');
    }
  };

  if (loading) {
    return (
      <AppShell title="Invoice">
        <div className="py-12 text-center text-sm text-[#718096]">Loading invoice...</div>
      </AppShell>
    );
  }

  if (!invoice || !business) {
    return (
      <AppShell title="Invoice not found">
        <Link to="/app/invoices" className="text-sm font-semibold text-[#12A878] hover:underline">
          Return to invoices
        </Link>
      </AppShell>
    );
  }

  const meta = INVOICE_STATUS_META[invoice.status];
  const accent = business.invoiceColor || '#14243A';

  return (
    <AppShell
      title={invoice.invoiceNumber}
      subtitle={`${invoice.customerName} · ${meta.label}`}
      actions={
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => downloadInvoicePdf(invoice, business)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Copy invoice follow-up message"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
          >
            <Share2 className="w-3.5 h-3.5" />
            Copy Msg
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-[#0E8E65] dark:text-[#34D399]"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </a>
          <a
            href={`${invoice?.customerEmail ? `mailto:${encodeURIComponent(invoice.customerEmail)}` : 'mailto:'}?subject=${encodeURIComponent(`Invoice ${invoice?.invoiceNumber || ''} from ${business?.name || ''}`)}&body=${encodeURIComponent(shareMessage)}`}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
          >
            <Mail className="w-3.5 h-3.5" />
            Email
          </a>
        </div>
      }
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 no-print">
        <Link to="/app/invoices" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#718096] hover:text-[#14243A] dark:hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to invoices
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {invoice.status !== 'cancelled' && invoice.status !== 'paid' && (
            <>
              <button
                type="button"
                onClick={() => setShowPayModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#12A878] text-white text-xs font-semibold hover:bg-[#0E8E65]"
              >
                <CreditCard className="w-3.5 h-3.5" />
                Record Payment
              </button>
              <button
                type="button"
                onClick={() => navigate(`/app/invoices/${invoice.id}/edit`)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                <Edit className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setShowCancelDialog(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E45858]/40 text-[#E45858] text-xs font-semibold"
              >
                <Ban className="w-3.5 h-3.5" />
                Cancel Invoice
              </button>
            </>
          )}
        </div>
      </div>

      {/* Printable Invoice Template */}
      <article className="print-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden max-w-4xl mx-auto">
        <div className="h-2 w-full" style={{ backgroundColor: accent }} />
        <div className="p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row justify-between gap-6 border-b border-slate-200 dark:border-slate-800 pb-6 mb-6">
            <div>
              {business.logoDataUrl && (
                <img src={business.logoDataUrl} alt={business.name} className="h-12 object-contain mb-3" />
              )}
              <h2 className="text-xl font-bold text-[#14243A] dark:text-white">{business.name}</h2>
              <p className="text-xs text-[#718096] dark:text-slate-400 mt-1 whitespace-pre-line">
                {[business.address, business.state, business.gstin ? `GSTIN: ${business.gstin}` : '', business.email, business.phone]
                  .filter(Boolean)
                  .join('\n')}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-2xl font-extrabold tracking-tight" style={{ color: accent }}>TAX INVOICE</p>
              <p className="font-mono text-sm font-semibold mt-1 text-[#14243A] dark:text-white">{invoice.invoiceNumber}</p>
              <p className={`text-xs font-semibold mt-1 ${meta.textClass}`}>{meta.label}</p>
              <div className="text-xs text-[#718096] dark:text-slate-400 mt-3 space-y-0.5">
                <p>Issued: {formatDateShort(invoice.issueDate)}</p>
                <p>Due: {formatDateShort(invoice.dueDate)}</p>
              </div>
            </div>
          </div>

          {invoice.status === 'cancelled' && (invoice.cancelReason || invoice.creditNoteNumber) && (
            <div className="mb-6 rounded-lg border border-[#E45858]/40 bg-[#FDF2F2] dark:bg-[#E45858]/10 px-4 py-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
              <strong>Cancelled Invoice</strong>
              {invoice.creditNoteNumber ? ` · Credit Note: ${invoice.creditNoteNumber}` : ''}
              {invoice.cancelReason ? ` · Reason: ${invoice.cancelReason}` : ''}
            </div>
          )}

          <div className="mb-8">
            <p className="text-xs font-semibold text-[#718096] mb-1">Bill To</p>
            <p className="text-base font-bold text-[#14243A] dark:text-white">{invoice.customerName}</p>
            <p className="text-xs text-[#475569] dark:text-slate-400 whitespace-pre-line mt-1">
              {[invoice.customerAddress, invoice.customerState, invoice.customerGstin ? `GSTIN: ${invoice.customerGstin}` : '', [invoice.customerEmail, invoice.customerPhone].filter(Boolean).join(' · ')]
                .filter(Boolean)
                .join('\n')}
            </p>
          </div>

          <div className="overflow-x-auto mb-8">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-white" style={{ backgroundColor: accent }}>
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Description</th>
                  <th className="px-3 py-2.5 font-semibold">HSN/SAC</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Qty</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Rate</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Disc</th>
                  <th className="px-3 py-2.5 font-semibold text-right">GST</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoice.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3.5 py-3 text-[#172437] dark:text-slate-200">{item.description}</td>
                    <td className="px-3 py-3 font-mono text-xs text-[#718096]">{item.hsnSac || '—'}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.quantity}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{formatMoney(item.unitPricePaise, business.currency)}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.discountPercent ? `${item.discountPercent}%` : '—'}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{invoice.taxMode === 'none' ? '0%' : `${item.taxRatePercent}%`}</td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums font-semibold">{formatMoney(item.lineTotalPaise, business.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div className="space-y-4 text-xs text-[#475569] dark:text-slate-400">
              <div className="rounded-lg bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-[#718096] mb-0.5">Amount in Words</p>
                <p className="text-xs font-semibold text-[#14243A] dark:text-slate-100">
                  {amountToWords(invoice.grandTotalPaise, business.currency)}
                </p>
              </div>
              {business.upiId && business.currency === 'INR' && invoice.balanceDuePaise > 0 && (() => {
                const upiUri = buildUpiPaymentUri({
                  upiId: business.upiId,
                  payeeName: business.name,
                  amountPaise: invoice.balanceDuePaise,
                  note: invoice.invoiceNumber,
                });
                return upiUri ? (
                  <div className="flex items-center gap-4 rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 bg-white">
                    <div className="p-1.5 rounded-lg border border-slate-200 bg-white shrink-0">
                      <QRCodeSVG value={upiUri} size={84} level="M" />
                    </div>
                    <div className="space-y-0.5 text-[#172437]">
                      <p className="text-xs font-bold inline-flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-[#12A878]" />
                        Scan to Pay via UPI
                      </p>
                      <p className="font-mono text-[11px] text-[#475569]">{business.upiId}</p>
                      <p className="text-[11px] text-[#718096]">
                        Balance: <strong className="font-mono text-[#14243A]">{formatMoney(invoice.balanceDuePaise, business.currency)}</strong>
                      </p>
                    </div>
                  </div>
                ) : null;
              })()}
              {invoice.bankDetails && (
                <div>
                  <p className="font-semibold text-[#14243A] dark:text-white mb-1">Payment Details</p>
                  <p className="whitespace-pre-line font-mono">{invoice.bankDetails}</p>
                </div>
              )}
              {(invoice.notes || invoice.paymentTerms) && (
                <div>
                  <p className="font-semibold text-[#14243A] dark:text-white mb-1">Notes & Terms</p>
                  <p className="whitespace-pre-line">{[invoice.notes, invoice.paymentTerms].filter(Boolean).join('\n')}</p>
                </div>
              )}
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#718096]">Subtotal</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.subtotalPaise, business.currency)}</span>
              </div>
              {invoice.discountPaise > 0 && (
                <div className="flex justify-between text-[#12A878]">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">-{formatMoney(invoice.discountPaise, business.currency)}</span>
                </div>
              )}
              {invoice.taxMode === 'intra' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#718096]">CGST</span>
                    <span className="font-mono tabular-nums">{formatMoney(invoice.cgstPaise, business.currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#718096]">SGST</span>
                    <span className="font-mono tabular-nums">{formatMoney(invoice.sgstPaise, business.currency)}</span>
                  </div>
                </>
              )}
              {invoice.taxMode === 'inter' && (
                <div className="flex justify-between">
                  <span className="text-[#718096]">IGST</span>
                  <span className="font-mono tabular-nums">{formatMoney(invoice.igstPaise, business.currency)}</span>
                </div>
              )}
              {(invoice.shippingChargesPaise || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#718096]">Shipping Charges</span>
                  <span className="font-mono tabular-nums">{formatMoney(invoice.shippingChargesPaise || 0, business.currency)}</span>
                </div>
              )}
              {(invoice.additionalChargesPaise || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#718096]">Additional Charges</span>
                  <span className="font-mono tabular-nums">{formatMoney(invoice.additionalChargesPaise || 0, business.currency)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between font-bold text-base text-[#14243A] dark:text-white">
                <span>Grand Total</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.grandTotalPaise, business.currency)}</span>
              </div>
              <div className="flex justify-between text-[#12A878]">
                <span>Amount Paid</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.amountPaidPaise, business.currency)}</span>
              </div>
              <div className="flex justify-between font-bold text-[#14243A] dark:text-white">
                <span>Balance Due</span>
                <span className="font-mono tabular-nums">{formatMoney(invoice.balanceDuePaise, business.currency)}</span>
              </div>
            </div>
          </div>

          <p className="mt-10 pt-5 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-[#718096]">
            {business.invoiceFooter || 'Thank you for your business.'}
          </p>
        </div>
      </article>

      {/* Payment History */}
      <section className="max-w-4xl mx-auto mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 no-print">
        <h3 className="text-sm font-bold text-[#14243A] dark:text-white mb-3">Payment History</h3>
        {payments.length === 0 ? (
          <p className="text-xs text-[#718096]">No payments recorded on this invoice yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {payments.map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium capitalize">{p.method.replace('_', ' ')} · {p.source === 'razorpay_verified' ? 'Verified Razorpay' : 'Manual entry'}</p>
                  <p className="text-xs text-[#718096]">{formatDateShort(p.paymentDate)}{p.reference ? ` · Ref: ${p.reference}` : ''}</p>
                </div>
                <p className="font-mono font-semibold tabular-nums text-[#12A878]">{formatMoney(p.amountPaise, business.currency)}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Record Manual Payment Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 no-print" role="dialog" aria-modal="true">
          <form onSubmit={handleRecordPayment} className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A] dark:text-white">Record Manual Payment</h2>
            <p className="text-xs text-[#718096]">
              Balance due: <span className="font-mono font-semibold">{formatMoney(invoice.balanceDuePaise, business.currency)}</span>
            </p>
            <div>
              <label htmlFor="pay-amt" className="block text-xs font-semibold mb-1">Amount ({business.currency})</label>
              <input id="pay-amt" type="number" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pay-method" className="block text-xs font-semibold mb-1">Method</label>
                <select id="pay-method" value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm">
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>
              <div>
                <label htmlFor="pay-date" className="block text-xs font-semibold mb-1">Date</label>
                <input id="pay-date" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label htmlFor="pay-ref" className="block text-xs font-semibold mb-1">UTR / Reference ID</label>
              <input id="pay-ref" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g., UTR123456789" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label htmlFor="pay-notes" className="block text-xs font-semibold mb-1">Notes</label>
              <input id="pay-notes" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowPayModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-[#12A878] text-white text-xs font-semibold disabled:opacity-60">
                {submitting ? 'Saving...' : 'Save Payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showCancelDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 no-print" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A] dark:text-white">Cancel Invoice {invoice.invoiceNumber}?</h2>
            <p className="text-xs text-[#718096]">
              Cancelled invoices remain permanently in your audit log and cannot be edited further.
            </p>
            <div>
              <label htmlFor="cn-no" className="block text-xs font-semibold mb-1">Credit Note # (optional)</label>
              <input
                id="cn-no"
                value={creditNoteNumber}
                onChange={(e) => setCreditNoteNumber(e.target.value)}
                placeholder="e.g. CN-2026-001"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="cn-reason" className="block text-xs font-semibold mb-1">Reason for cancellation (optional)</label>
              <textarea
                id="cn-reason"
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Duplicate entry, order cancelled by customer..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCancelDialog(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">Keep Invoice</button>
              <button type="button" disabled={submitting} onClick={() => void handleCancel()} className="px-4 py-2 rounded-lg bg-[#E45858] text-white text-xs font-semibold disabled:opacity-60">
                {submitting ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
