import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  Copy,
  Check,
  Mail,
  MessageCircle,
  Download,
  FileText,
  Smartphone,
} from 'lucide-react';
import type { CurrencyCode } from '../../types/models';
import {
  exportStudioCsv,
  exportStudioJson,
  type InvoiceTemplate,
  type StudioBill,
  type StudioCompany,
  type StudioState,
} from '../../utils/studioStorage';
import { amountToWords, buildBillShareText, buildUpiPaymentUri } from '../../utils/amountWords';
import { formatDateShort, formatMoney } from '../../utils/formatters';

interface Props {
  state: StudioState;
  bills: StudioBill[];
  company: StudioCompany | null;
  currency: CurrencyCode;
  activeBill: StudioBill | null;
  onSelectBill: (id: string) => void;
  onUpdateTemplate: (template: InvoiceTemplate) => void;
  onNotify: (msg: string) => void;
}

export function StudioInvoicePreview({
  state,
  bills,
  company,
  currency,
  activeBill,
  onSelectBill,
  onUpdateTemplate,
  onNotify,
}: Props) {
  const [copiedMsg, setCopiedMsg] = useState(false);
  const accent = company?.invoiceColor || '#14243A';
  const template: InvoiceTemplate = company?.invoiceTemplate || 'classic';

  const upiUri = useMemo(() => {
    if (!activeBill || !company?.upiId || currency !== 'INR' || activeBill.balanceDuePaise <= 0) {
      return '';
    }
    return buildUpiPaymentUri({
      upiId: company.upiId,
      payeeName: company.name || 'BillMate Merchant',
      amountPaise: activeBill.balanceDuePaise,
      note: activeBill.invoiceNumber,
    });
  }, [activeBill, company, currency]);

  const shareMessage = useMemo(() => {
    if (!activeBill) return '';
    return buildBillShareText({
      companyName: company?.name || 'Your Business',
      invoiceNumber: activeBill.invoiceNumber,
      customerName: activeBill.customerName,
      totalFormatted: formatMoney(activeBill.totals.grandTotalPaise, currency),
      balanceFormatted: formatMoney(activeBill.balanceDuePaise, currency),
      dueDate: formatDateShort(activeBill.dueDate),
      upiId: company?.upiId,
    });
  }, [activeBill, company, currency]);

  const handleCopyMessage = async () => {
    if (!shareMessage) return;
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopiedMsg(true);
      onNotify('Payment message copied.');
      window.setTimeout(() => setCopiedMsg(false), 2200);
    } catch {
      onNotify('Copy failed — select and copy manually.');
    }
  };

  if (!activeBill) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-12 text-center animate-page-in">
        <FileText className="w-8 h-8 mx-auto text-[#718096] mb-3" />
        <p className="text-base font-bold text-[#14243A] dark:text-white">No bill to preview yet</p>
        <p className="text-xs text-[#718096] dark:text-slate-400 mt-1 max-w-sm mx-auto">
          Create your first bill or convert a quote to generate a printable invoice with scannable UPI QR and amount in words.
        </p>
      </div>
    );
  }

  const mailtoHref = activeBill.customerEmail
    ? `mailto:${encodeURIComponent(activeBill.customerEmail)}?subject=${encodeURIComponent(
        `Invoice ${activeBill.invoiceNumber} from ${company?.name || 'Our Business'}`
      )}&body=${encodeURIComponent(shareMessage)}`
    : `mailto:?subject=${encodeURIComponent(
        `Invoice ${activeBill.invoiceNumber} from ${company?.name || 'Our Business'}`
      )}&body=${encodeURIComponent(shareMessage)}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  return (
    <div className="space-y-5 animate-page-in">
      {/* Control Strip */}
      <div className="space-y-2.5 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Choose bill to preview"
              value={activeBill.id}
              onChange={(e) => onSelectBill(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-3 py-2 text-xs font-semibold text-[#172437] dark:text-white"
            >
              {bills.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.invoiceNumber} · {b.customerName}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B]">
              {(['classic', 'modern', 'minimal'] as InvoiceTemplate[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onUpdateTemplate(t)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                    template === t
                      ? 'bg-[#14243A] dark:bg-[#12A878] text-white'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#14243A] dark:hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-90 shadow-sm"
            style={{ backgroundColor: accent }}
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyMessage()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold text-[#172437] dark:text-slate-200 hover:border-[#12A878] whitespace-nowrap"
          >
            {copiedMsg ? <Check className="w-3.5 h-3.5 text-[#12A878]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedMsg ? 'Copied' : 'Copy Message'}
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold text-[#0E8E65] dark:text-[#34D399] hover:border-[#12A878] whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </a>
          <a
            href={mailtoHref}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold text-[#172437] dark:text-slate-200 hover:border-[#12A878] whitespace-nowrap"
          >
            <Mail className="w-3.5 h-3.5" />
            Email
          </a>
          <button
            type="button"
            onClick={() => exportStudioCsv(bills, company?.name || 'billmate')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold text-[#172437] dark:text-slate-200 hover:border-[#12A878] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => exportStudioJson(state)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-semibold text-[#172437] dark:text-slate-200 hover:border-[#12A878] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* Printable Invoice Sheet */}
      <article className="print-surface max-w-4xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white text-[#172437] overflow-hidden shadow-md">
        {template === 'modern' ? (
          <div className="px-6 sm:px-10 py-8 text-white" style={{ backgroundColor: accent }}>
            <div className="flex flex-col sm:flex-row justify-between gap-6">
              <div>
                <h3 className="text-2xl font-extrabold tracking-tight">{company?.name || 'Your Company'}</h3>
                {company?.businessIdea && <p className="text-xs text-white/80 mt-1">{company.businessIdea}</p>}
                <p className="text-xs text-white/75 mt-3 whitespace-pre-line leading-relaxed">
                  {[company?.address, company?.state, company?.gstin ? `GSTIN: ${company.gstin}` : '', company?.email, company?.phone]
                    .filter(Boolean)
                    .join('\n')}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs uppercase tracking-[0.2em] text-white/75 font-semibold">Tax Invoice</p>
                <p className="font-[JetBrains_Mono] text-xl font-bold mt-1">{activeBill.invoiceNumber}</p>
                <p className="text-xs text-white/80 mt-2">Issued: {formatDateShort(activeBill.issueDate)}</p>
                <p className="text-xs text-white/80">Due: {formatDateShort(activeBill.dueDate)}</p>
              </div>
            </div>
          </div>
        ) : template === 'classic' ? (
          <div className="h-2.5 w-full" style={{ backgroundColor: accent }} />
        ) : null}

        <div className="p-6 sm:p-10">
          {template !== 'modern' && (
            <div
              className={`flex flex-col sm:flex-row justify-between gap-6 pb-6 mb-6 ${
                template === 'minimal' ? 'border-b border-slate-200' : 'border-b-2 border-slate-100'
              }`}
            >
              <div>
                <h3 className="text-2xl font-extrabold tracking-tight text-[#14243A]">{company?.name || 'Your Company'}</h3>
                {company?.businessIdea && <p className="text-xs text-[#718096] mt-0.5">{company.businessIdea}</p>}
                <p className="text-xs text-[#475569] mt-2 whitespace-pre-line leading-relaxed">
                  {[company?.address, company?.state, company?.gstin ? `GSTIN: ${company.gstin}` : '', company?.email, company?.phone]
                    .filter(Boolean)
                    .join('\n')}
                </p>
              </div>
              <div className="sm:text-right">
                <p
                  className="text-xl font-extrabold tracking-tight uppercase"
                  style={{ color: template === 'minimal' ? '#172437' : accent }}
                >
                  Tax Invoice
                </p>
                <p className="font-[JetBrains_Mono] text-sm font-bold text-[#14243A] mt-1">{activeBill.invoiceNumber}</p>
                <p className="text-xs text-[#718096] mt-2">Issued: {formatDateShort(activeBill.issueDate)}</p>
                <p className="text-xs text-[#718096]">Due: {formatDateShort(activeBill.dueDate)}</p>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row justify-between gap-4 mb-7">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#718096] mb-1">Bill To</p>
              <p className="text-base font-bold text-[#14243A]">{activeBill.customerName}</p>
              <p className="text-xs text-[#475569] whitespace-pre-line mt-0.5">
                {[activeBill.customerState, activeBill.customerGstin ? `GSTIN: ${activeBill.customerGstin}` : '', activeBill.customerEmail]
                  .filter(Boolean)
                  .join('\n')}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#718096] mb-1">Status</p>
              <p className="text-sm font-bold capitalize text-[#14243A]">{activeBill.status.replace('_', ' ')}</p>
              <p className="text-xs text-[#718096] mt-1">
                Tax Mode:{' '}
                {activeBill.taxMode === 'intra'
                  ? 'Intra-state (CGST + SGST)'
                  : activeBill.taxMode === 'inter'
                  ? 'Inter-state (IGST)'
                  : 'No GST'}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto mb-7">
            <table className="w-full text-sm text-left">
              <thead
                className={`text-xs ${template === 'minimal' ? 'text-[#14243A] border-y border-slate-300 bg-slate-50' : 'text-white'}`}
                style={template === 'minimal' ? undefined : { backgroundColor: accent }}
              >
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Description</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Qty</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Rate</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Disc</th>
                  <th className="py-2.5 px-3 font-semibold text-right">GST</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeBill.totals.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-3 font-medium text-[#172437]">{item.description}</td>
                    <td className="py-3 px-3 text-right font-[JetBrains_Mono] tabular-nums">{item.quantity}</td>
                    <td className="py-3 px-3 text-right font-[JetBrains_Mono] tabular-nums">{formatMoney(item.unitPricePaise, currency)}</td>
                    <td className="py-3 px-3 text-right font-[JetBrains_Mono] tabular-nums">{item.discountPercent ? `${item.discountPercent}%` : '—'}</td>
                    <td className="py-3 px-3 text-right font-[JetBrains_Mono] tabular-nums">{activeBill.taxMode === 'none' ? '0%' : `${item.taxRatePercent}%`}</td>
                    <td className="py-3 px-3 text-right font-[JetBrains_Mono] font-semibold tabular-nums">{formatMoney(item.lineTotalPaise, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-7 space-y-4">
              {/* Amount in Words */}
              <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-4 py-3">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-[#718096] mb-0.5">
                  Amount in Words
                </p>
                <p className="text-xs font-semibold text-[#14243A]">
                  {amountToWords(activeBill.totals.grandTotalPaise, currency)}
                </p>
              </div>

              {/* Scannable UPI QR Code */}
              {upiUri && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-slate-200 p-4 bg-white">
                  <div className="p-2 rounded-lg border border-slate-200 bg-white w-fit shrink-0">
                    <QRCodeSVG value={upiUri} size={96} level="M" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#14243A] inline-flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-[#12A878]" />
                      Scan to Pay via UPI
                    </p>
                    <p className="text-[11px] font-[JetBrains_Mono] text-[#475569]">{company?.upiId}</p>
                    <p className="text-[11px] text-[#718096]">
                      Pre-filled for <span className="font-[JetBrains_Mono] font-semibold text-[#14243A]">{formatMoney(activeBill.balanceDuePaise, currency)}</span> ({activeBill.invoiceNumber}).
                    </p>
                  </div>
                </div>
              )}

              {(company?.bankDetails || activeBill.notes || activeBill.paymentTerms) && (
                <div className="text-xs text-[#475569] space-y-2.5">
                  {company?.bankDetails && (
                    <div>
                      <p className="font-semibold text-[#14243A] mb-0.5">Bank Details</p>
                      <p className="font-[JetBrains_Mono] whitespace-pre-line">{company.bankDetails}</p>
                    </div>
                  )}
                  {(activeBill.notes || activeBill.paymentTerms) && (
                    <div>
                      <p className="font-semibold text-[#14243A] mb-0.5">Notes & Terms</p>
                      <p className="whitespace-pre-line">{[activeBill.notes, activeBill.paymentTerms].filter(Boolean).join('\n')}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="md:col-span-5 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#718096]">Subtotal</span>
                <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(activeBill.totals.subtotalPaise, currency)}</span>
              </div>
              {activeBill.totals.discountPaise > 0 && (
                <div className="flex justify-between text-[#12A878]">
                  <span>Discount</span>
                  <span className="font-[JetBrains_Mono] tabular-nums">-{formatMoney(activeBill.totals.discountPaise, currency)}</span>
                </div>
              )}
              {activeBill.taxMode === 'intra' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#718096]">CGST</span>
                    <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(activeBill.totals.cgstPaise, currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#718096]">SGST</span>
                    <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(activeBill.totals.sgstPaise, currency)}</span>
                  </div>
                </>
              )}
              {activeBill.taxMode === 'inter' && (
                <div className="flex justify-between">
                  <span className="text-[#718096]">IGST</span>
                  <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(activeBill.totals.igstPaise, currency)}</span>
                </div>
              )}
              <div
                className="flex justify-between font-extrabold text-base pt-2.5 border-t border-slate-200"
                style={{ color: accent }}
              >
                <span>Grand Total</span>
                <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(activeBill.totals.grandTotalPaise, currency)}</span>
              </div>
              <div className="flex justify-between text-[#12A878]">
                <span>Amount Paid</span>
                <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(activeBill.amountPaidPaise, currency)}</span>
              </div>
              <div className="flex justify-between font-bold text-[#14243A] pt-1">
                <span>Balance Due</span>
                <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(activeBill.balanceDuePaise, currency)}</span>
              </div>
            </div>
          </div>

          <p className="mt-10 pt-4 border-t border-slate-100 text-center text-xs text-[#718096]">
            {company?.name ? `Generated for ${company.name} · ` : ''}Thank you for your business.
          </p>
        </div>
      </article>
    </div>
  );
}
