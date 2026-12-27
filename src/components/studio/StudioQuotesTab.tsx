import React, { useMemo, useState } from 'react';
import { Plus, Trash2, FileSpreadsheet, ArrowRight, CheckCircle2, Copy } from 'lucide-react';
import type { CurrencyCode, TaxMode } from '../../types/models';
import {
  computeStudioBillTotals,
  convertQuoteToBill,
  createEmptyBillItem,
  type StudioBillItem,
  type StudioQuote,
  type StudioState,
} from '../../utils/studioStorage';
import { toPaise } from '../../utils/invoiceMath';
import { buildBillShareText } from '../../utils/amountWords';
import { formatDateShort, formatMoney, getTodayIso, INDIAN_STATES } from '../../utils/formatters';
import { StatusDotLabel } from '../DesignSystem';

const GST_SLABS = [0, 5, 12, 18, 28];
const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1220] px-3 py-2 text-sm text-[#172437] dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#12A878]/25 focus:border-[#12A878] transition-colors';

export function StudioQuotesTab({
  state,
  currency,
  onUpdate,
  onNotify,
  onConverted,
}: {
  state: StudioState;
  currency: CurrencyCode;
  onUpdate: (next: StudioState) => void;
  onNotify: (msg: string) => void;
  onConverted: (billId: string) => void;
}) {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [customerState, setCustomerState] = useState(state.company?.state || 'Maharashtra');
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().slice(0, 10);
  });
  const [taxMode, setTaxMode] = useState<TaxMode>('intra');
  const [items, setItems] = useState<StudioBillItem[]>([createEmptyBillItem()]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const previewCalc = useMemo(
    () => computeStudioBillTotals(items, taxMode, 0, 'draft'),
    [items, taxMode]
  );

  const handleSaveQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setError('Enter a customer name for the quote.');
      return;
    }
    const valid = items.some((i) => i.description.trim() && toPaise(i.unitPrice) > 0 && Number(i.quantity) > 0);
    if (!valid) {
      setError('Add at least one item with description, quantity, and price.');
      return;
    }
    const quoteNumber = `QT-${String(state.quotes.length + 1).padStart(4, '0')}`;
    const record: StudioQuote = {
      id: `qt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      quoteNumber,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerGstin: customerGstin.trim().toUpperCase(),
      customerState,
      issueDate: getTodayIso(),
      validUntil,
      status: 'sent',
      taxMode,
      items: items.map((i) => ({ ...i })),
      notes: notes.trim(),
      totals: previewCalc.totals,
      createdAt: new Date().toISOString(),
    };
    onUpdate({ ...state, quotes: [record, ...state.quotes] });
    setCustomerName('');
    setCustomerEmail('');
    setCustomerGstin('');
    setItems([createEmptyBillItem()]);
    setNotes('');
    setError('');
    onNotify(`Quote ${quoteNumber} created.`);
  };

  const handleConvert = (quote: StudioQuote) => {
    const prefix = (state.company?.invoicePrefix || 'INV').toUpperCase().trim() || 'INV';
    const nextNum = `${prefix}-${String(state.bills.length + 1).padStart(4, '0')}`;
    const bill = convertQuoteToBill(quote, nextNum);
    const updatedQuotes = state.quotes.map((q) =>
      q.id === quote.id ? { ...q, status: 'converted' as const, convertedBillId: bill.id } : q
    );
    onUpdate({
      ...state,
      bills: [bill, ...state.bills],
      quotes: updatedQuotes,
    });
    onNotify(`Converted to ${nextNum}.`);
    onConverted(bill.id);
  };

  const handleCopyQuote = async (quote: StudioQuote) => {
    const text = buildBillShareText({
      companyName: state.company?.name || 'Our Business',
      invoiceNumber: quote.quoteNumber,
      customerName: quote.customerName,
      totalFormatted: formatMoney(quote.totals.grandTotalPaise, currency),
      balanceFormatted: formatMoney(quote.totals.grandTotalPaise, currency),
      dueDate: formatDateShort(quote.validUntil),
      isQuote: true,
    });
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Quote message copied.');
    } catch {
      onNotify('Copy failed.');
    }
  };

  return (
    <div className="space-y-6 animate-page-in">
      <form
        onSubmit={handleSaveQuote}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#14243A] dark:text-white flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#12A878]" />
              Create Quote / Estimate
            </h3>
            <p className="text-xs text-[#718096] dark:text-slate-400">
              Send an estimate first, then convert it into a real GST bill in one click.
            </p>
          </div>
          <span className="font-[JetBrains_Mono] text-sm font-bold text-[#14243A] dark:text-white">
            Total: {formatMoney(previewCalc.totals.grandTotalPaise, currency)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Customer *</label>
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Client name" className={inputCls} />
            {state.customers.length > 0 && (
              <select
                aria-label="Quick pick customer"
                defaultValue=""
                onChange={(e) => {
                  const found = state.customers.find((c) => c.id === e.target.value);
                  if (found) {
                    setCustomerName(found.name);
                    setCustomerEmail(found.email);
                    setCustomerGstin(found.gstin);
                    setCustomerState(found.state);
                  }
                }}
                className="mt-1.5 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-[11px] text-[#718096]"
              >
                <option value="">Pick from saved customers...</option>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            )}
          </div>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Email</span>
            <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="Optional" className={inputCls} />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Valid until</span>
            <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={inputCls} />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">GST Mode</span>
            <select value={taxMode} onChange={(e) => setTaxMode(e.target.value as TaxMode)} className={inputCls}>
              <option value="intra">Intra-state (CGST+SGST)</option>
              <option value="inter">Inter-state (IGST)</option>
              <option value="none">No GST</option>
            </select>
          </label>
        </div>

        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-12 sm:col-span-5">
                <input
                  value={item.description}
                  onChange={(e) =>
                    setItems(items.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))
                  }
                  placeholder="Scope / item description"
                  className={inputCls}
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={item.quantity}
                  onChange={(e) =>
                    setItems(items.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))
                  }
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
                  onChange={(e) =>
                    setItems(items.map((x, i) => (i === idx ? { ...x, unitPrice: e.target.value } : x)))
                  }
                  placeholder="Rate"
                  className={`${inputCls} font-[JetBrains_Mono]`}
                />
              </div>
              <div className="col-span-3 sm:col-span-2">
                <select
                  value={item.taxRatePercent}
                  onChange={(e) =>
                    setItems(items.map((x, i) => (i === idx ? { ...x, taxRatePercent: Number(e.target.value) } : x)))
                  }
                  className={inputCls}
                >
                  {GST_SLABS.map((s) => (
                    <option key={s} value={s}>{s}%</option>
                  ))}
                </select>
              </div>
              <div className="col-span-1 text-right">
                {items.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove quote line"
                    onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    className="p-1.5 text-[#718096] hover:text-[#E45858]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setItems([...items, createEmptyBillItem()])}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#14243A] dark:text-slate-200"
            >
              <Plus className="w-3.5 h-3.5" />
              Add row
            </button>
            {state.products.length > 0 && (
              <select
                aria-label="Insert catalog product into quote"
                defaultValue=""
                onChange={(e) => {
                  const p = state.products.find((prod) => prod.id === e.target.value);
                  if (p) {
                    setItems([
                      ...items.filter((i) => i.description.trim() || toPaise(i.unitPrice) > 0),
                      {
                        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                        description: p.name,
                        quantity: 1,
                        unitPrice: p.unitPrice,
                        discountPercent: 0,
                        taxRatePercent: p.taxRatePercent,
                      },
                    ]);
                    e.target.value = '';
                  }
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-2.5 py-1.5 text-xs text-[#475569] dark:text-slate-300"
              >
                <option value="">Insert from Catalog...</option>
                {state.products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({formatMoney(toPaise(p.unitPrice), currency)})</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Customer State</span>
            <select value={customerState} onChange={(e) => setCustomerState(e.target.value)} className={inputCls}>
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Terms / Notes</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery timeline, validity notes..." className={inputCls} />
          </label>
        </div>

        {error && <p className="text-xs font-medium text-[#E45858]">{error}</p>}
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Save Quote
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <h4 className="text-sm font-bold text-[#14243A] dark:text-white">
            Saved Quotes ({state.quotes.length})
          </h4>
        </div>
        {state.quotes.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#718096]">
            No quotes yet. Create an estimate above and convert it into a bill whenever the client approves.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.quotes.map((q) => (
              <div key={q.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-[JetBrains_Mono] text-xs font-bold text-[#718096]">{q.quoteNumber}</span>
                    <span className="text-sm font-bold text-[#14243A] dark:text-white truncate">{q.customerName}</span>
                    <StatusDotLabel
                      label={q.status === 'converted' ? 'Converted' : 'Open'}
                      tone={q.status === 'converted' ? 'emerald' : 'blue'}
                    />
                  </div>
                  <p className="text-xs text-[#718096] mt-0.5">Valid until {formatDateShort(q.validUntil)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="font-[JetBrains_Mono] text-sm font-bold tabular-nums text-[#14243A] dark:text-white mr-1">
                    {formatMoney(q.totals.grandTotalPaise, currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyQuote(q)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-[#475569] dark:text-slate-300"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                  {q.status === 'converted' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#12A878]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Billed
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleConvert(q)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-[11px] font-semibold hover:opacity-90 whitespace-nowrap"
                    >
                      Convert to Bill
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete ${q.quoteNumber}`}
                    onClick={() => {
                      onUpdate({ ...state, quotes: state.quotes.filter((x) => x.id !== q.id) });
                      onNotify('Quote removed.');
                    }}
                    className="p-1.5 text-[#718096] hover:text-[#E45858]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
