import React, { useMemo, useState } from 'react';
import {
  CreditCard,
  Repeat,
  Plus,
  Trash2,
  Download,
  Play,
  Pause,
  Zap,
} from 'lucide-react';
import type { CurrencyCode, TaxMode } from '../../types/models';
import {
  advanceRecurringDate,
  computeStudioBillTotals,
  createEmptyBillItem,
  exportStudioPaymentsCsv,
  generateBillFromRecurring,
  type RecurringFrequency,
  type StudioBillItem,
  type StudioPayment,
  type StudioRecurringTemplate,
  type StudioState,
} from '../../utils/studioStorage';
import { toPaise } from '../../utils/invoiceMath';
import { formatDateShort, formatMoney, getTodayIso, INDIAN_STATES } from '../../utils/formatters';
import { StatusDotLabel } from '../DesignSystem';

const GST_SLABS = [0, 5, 12, 18, 28];
const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1220] px-3 py-2 text-sm text-[#172437] dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#12A878]/25 focus:border-[#12A878] transition-colors';

/* ======================== PAYMENTS LEDGER TAB ======================== */
export function StudioPaymentsTab({
  state,
  currency,
  onUpdate,
  onNotify,
}: {
  state: StudioState;
  currency: CurrencyCode;
  onUpdate: (next: StudioState) => void;
  onNotify: (msg: string) => void;
}) {
  const [billId, setBillId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<StudioPayment['method']>('upi');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const unpaidBills = useMemo(
    () => state.bills.filter((b) => b.status !== 'draft' && b.balanceDuePaise > 0),
    [state.bills]
  );

  const selectedBill = unpaidBills.find((b) => b.id === billId) || null;

  const byMethod = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of state.payments) {
      map.set(p.method, (map.get(p.method) || 0) + p.amountPaise);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [state.payments]);

  const totalLoggedPaise = state.payments.reduce((s, p) => s + p.amountPaise, 0);

  const handleLogPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBill) {
      setError('Select an unpaid bill first.');
      return;
    }
    const amtPaise = toPaise(amount);
    if (amtPaise <= 0 || amtPaise > selectedBill.balanceDuePaise) {
      setError(`Enter between 0.01 and ${formatMoney(selectedBill.balanceDuePaise, currency)}.`);
      return;
    }

    const payment: StudioPayment = {
      id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      billId: selectedBill.id,
      invoiceNumber: selectedBill.invoiceNumber,
      customerName: selectedBill.customerName,
      amountPaise: amtPaise,
      method,
      reference: reference.trim(),
      date,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    const nextBills = state.bills.map((b) => {
      if (b.id !== selectedBill.id) return b;
      const newPaid = Math.min(b.totals.grandTotalPaise, b.amountPaidPaise + amtPaise);
      const newBal = Math.max(0, b.totals.grandTotalPaise - newPaid);
      return {
        ...b,
        amountPaidPaise: newPaid,
        balanceDuePaise: newBal,
        status: newBal === 0 ? ('paid' as const) : ('partially_paid' as const),
      };
    });

    onUpdate({
      ...state,
      bills: nextBills,
      payments: [payment, ...state.payments],
    });
    setBillId('');
    setAmount('');
    setReference('');
    setNotes('');
    setError('');
    onNotify(`Logged ${formatMoney(amtPaise, currency)} payment.`);
  };

  const handleDeletePayment = (payment: StudioPayment) => {
    const nextBills = state.bills.map((b) => {
      if (b.id !== payment.billId) return b;
      const newPaid = Math.max(0, b.amountPaidPaise - payment.amountPaise);
      const newBal = Math.max(0, b.totals.grandTotalPaise - newPaid);
      const todayIso = getTodayIso();
      const nextStatus =
        newBal === 0
          ? ('paid' as const)
          : newPaid > 0
          ? ('partially_paid' as const)
          : b.dueDate && b.dueDate < todayIso
          ? ('overdue' as const)
          : ('sent' as const);
      return { ...b, amountPaidPaise: newPaid, balanceDuePaise: newBal, status: nextStatus };
    });
    onUpdate({
      ...state,
      bills: nextBills,
      payments: state.payments.filter((p) => p.id !== payment.id),
    });
    onNotify('Payment reversed and bill balance updated.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-page-in">
      <div className="lg:col-span-5 space-y-5">
        <form
          onSubmit={handleLogPayment}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4"
        >
          <div>
            <h3 className="text-base font-bold text-[#14243A] dark:text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#12A878]" />
              Record Installment / Payment
            </h3>
            <p className="text-xs text-[#718096] mt-0.5">
              Log partial or full payments against any open bill.
            </p>
          </div>

          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Open bill *</span>
            <select
              value={billId}
              onChange={(e) => {
                const nextId = e.target.value;
                setBillId(nextId);
                const found = unpaidBills.find((b) => b.id === nextId);
                setAmount(found ? (found.balanceDuePaise / 100).toFixed(2) : '');
              }}
              className={inputCls}
            >
              <option value="">
                {unpaidBills.length === 0 ? 'No unpaid bills available' : 'Choose an open bill...'}
              </option>
              {unpaidBills.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.invoiceNumber} · {b.customerName} (Due {formatMoney(b.balanceDuePaise, currency)})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Amount ({currency}) *</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className={`${inputCls} font-[JetBrains_Mono]`}
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Method</span>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as StudioPayment['method'])}
                className={inputCls}
              >
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="cheque">Cheque</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Date</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">UTR / Ref</span>
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Optional ID"
                className={`${inputCls} font-[JetBrains_Mono]`}
              />
            </label>
          </div>

          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Notes</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Installment details" className={inputCls} />
          </label>

          {error && <p className="text-xs font-medium text-[#E45858]">{error}</p>}
          <button
            type="submit"
            disabled={unpaidBills.length === 0}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Save Payment Entry
          </button>
        </form>

        {byMethod.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-3">
            <div className="flex justify-between text-xs">
              <span className="font-bold text-[#14243A] dark:text-white">Collections by Method</span>
              <span className="font-[JetBrains_Mono] font-bold text-[#12A878]">{formatMoney(totalLoggedPaise, currency)}</span>
            </div>
            {byMethod.map(([m, amt]) => {
              const pct = totalLoggedPaise > 0 ? Math.max(5, Math.round((amt / totalLoggedPaise) * 100)) : 0;
              return (
                <div key={m} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="capitalize text-[#475569] dark:text-slate-300">{m.replace(/_/g, ' ')}</span>
                    <span className="font-[JetBrains_Mono] font-semibold">{formatMoney(amt, currency)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-[#12A878]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#14243A] dark:text-white">
            Payment Ledger ({state.payments.length})
          </h4>
          {state.payments.length > 0 && (
            <button
              type="button"
              onClick={() => exportStudioPaymentsCsv(state.payments, state.company?.name || 'billmate')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          )}
        </div>
        {state.payments.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#718096]">
            No installment payments recorded yet. Use the form on the left to log partial or full receipts against your open bills.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.payments.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#172437] dark:text-white truncate">
                    {p.customerName}{' '}
                    <span className="font-[JetBrains_Mono] text-xs font-normal text-[#718096]">· {p.invoiceNumber}</span>
                  </p>
                  <p className="text-xs text-[#718096]">
                    <span className="uppercase">{p.method.replace(/_/g, ' ')}</span> · {formatDateShort(p.date)}
                    {p.reference ? ` · Ref: ${p.reference}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-[JetBrains_Mono] text-sm font-bold tabular-nums text-[#12A878]">
                    +{formatMoney(p.amountPaise, currency)}
                  </span>
                  <button
                    type="button"
                    title="Reverse payment"
                    onClick={() => handleDeletePayment(p)}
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

/* ======================== RECURRING BILLS TAB ======================== */
export function StudioRecurringTab({
  state,
  currency,
  onUpdate,
  onNotify,
  onGenerated,
}: {
  state: StudioState;
  currency: CurrencyCode;
  onUpdate: (next: StudioState) => void;
  onNotify: (msg: string) => void;
  onGenerated: (billId: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerState, setCustomerState] = useState(state.company?.state || 'Maharashtra');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [nextDueDate, setNextDueDate] = useState(getTodayIso());
  const [taxMode, setTaxMode] = useState<TaxMode>('intra');
  const [items, setItems] = useState<StudioBillItem[]>([createEmptyBillItem()]);
  const [error, setError] = useState('');

  const previewCalc = useMemo(
    () => computeStudioBillTotals(items, taxMode, 0, 'sent'),
    [items, taxMode]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !customerName.trim()) {
      setError('Enter a schedule name and customer.');
      return;
    }
    const valid = items.some((i) => i.description.trim() && toPaise(i.unitPrice) > 0 && Number(i.quantity) > 0);
    if (!valid) {
      setError('Add at least one item with description, quantity, and price.');
      return;
    }
    const tpl: StudioRecurringTemplate = {
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerGstin: '',
      customerState,
      frequency,
      nextDueDate,
      taxMode,
      items: items.map((i) => ({ ...i })),
      notes: '',
      active: true,
      generatedCount: 0,
      createdAt: new Date().toISOString(),
    };
    onUpdate({ ...state, recurring: [tpl, ...state.recurring] });
    setTitle('');
    setCustomerName('');
    setCustomerEmail('');
    setItems([createEmptyBillItem()]);
    setError('');
    onNotify('Recurring billing schedule saved.');
  };

  const handleGenerateNow = (tpl: StudioRecurringTemplate) => {
    const prefix = (state.company?.invoicePrefix || 'INV').toUpperCase().trim() || 'INV';
    const nextNum = `${prefix}-${String(state.bills.length + 1).padStart(4, '0')}`;
    const bill = generateBillFromRecurring(tpl, nextNum);
    const nextDate = advanceRecurringDate(tpl.nextDueDate, tpl.frequency);
    const updatedRecurring = state.recurring.map((r) =>
      r.id === tpl.id
        ? {
            ...r,
            nextDueDate: nextDate,
            lastGeneratedAt: new Date().toISOString(),
            generatedCount: r.generatedCount + 1,
          }
        : r
    );
    onUpdate({
      ...state,
      bills: [bill, ...state.bills],
      recurring: updatedRecurring,
    });
    onNotify(`Issued ${nextNum}. Next cycle: ${nextDate}.`);
    onGenerated(bill.id);
  };

  return (
    <div className="space-y-6 animate-page-in">
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#14243A] dark:text-white flex items-center gap-2">
              <Repeat className="w-4 h-4 text-[#12A878]" />
              New Recurring Schedule
            </h3>
            <p className="text-xs text-[#718096]">
              Save retainers, rent, or subscriptions and generate numbered GST bills in one click each cycle.
            </p>
          </div>
          <span className="font-[JetBrains_Mono] text-sm font-bold text-[#14243A] dark:text-white">
            Cycle Total: {formatMoney(previewCalc.totals.grandTotalPaise, currency)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Plan / Title *</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Monthly Retainer" className={inputCls} />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Customer *</span>
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Client name" className={inputCls} />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Frequency</span>
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as RecurringFrequency)} className={inputCls}>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Next issue date</span>
            <input type="date" value={nextDueDate} onChange={(e) => setNextDueDate(e.target.value)} className={inputCls} />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Place of supply</span>
            <select value={customerState} onChange={(e) => setCustomerState(e.target.value)} className={inputCls}>
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">GST Mode</span>
            <select value={taxMode} onChange={(e) => setTaxMode(e.target.value as TaxMode)} className={inputCls}>
              <option value="intra">Intra-state (CGST + SGST)</option>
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
                  onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))}
                  placeholder="Recurring service / item"
                  className={inputCls}
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={item.quantity}
                  onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))}
                  className={`${inputCls} font-[JetBrains_Mono]`}
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={item.unitPrice}
                  onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, unitPrice: e.target.value } : x)))}
                  placeholder="Rate"
                  className={`${inputCls} font-[JetBrains_Mono]`}
                />
              </div>
              <div className="col-span-3 sm:col-span-2">
                <select
                  value={item.taxRatePercent}
                  onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, taxRatePercent: Number(e.target.value) } : x)))}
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
                    aria-label="Remove recurring row"
                    onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    className="p-1.5 text-[#718096] hover:text-[#E45858]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {error && <p className="text-xs font-medium text-[#E45858]">{error}</p>}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setItems([...items, createEmptyBillItem()])}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add row
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold"
          >
            Save Schedule
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <h4 className="text-sm font-bold text-[#14243A] dark:text-white">
            Saved Schedules ({state.recurring.length})
          </h4>
        </div>
        {state.recurring.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#718096]">
            No recurring billing plans yet. Add a retainer or subscription above to generate invoices in one click.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.recurring.map((r) => {
              const calc = computeStudioBillTotals(r.items, r.taxMode, 0, 'sent');
              return (
                <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#14243A] dark:text-white">{r.title}</span>
                      <StatusDotLabel label={r.active ? 'Active' : 'Paused'} tone={r.active ? 'emerald' : 'neutral'} />
                    </div>
                    <p className="text-xs text-[#718096] mt-0.5 capitalize">
                      {r.customerName} · {r.frequency} · Next: {formatDateShort(r.nextDueDate)} · {r.generatedCount} issued
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="font-[JetBrains_Mono] text-sm font-bold tabular-nums text-[#14243A] dark:text-white mr-1">
                      {formatMoney(calc.totals.grandTotalPaise, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleGenerateNow(r)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-[11px] font-semibold hover:opacity-90 whitespace-nowrap"
                    >
                      <Zap className="w-3 h-3" />
                      Generate Bill
                    </button>
                    <button
                      type="button"
                      title={r.active ? 'Pause schedule' : 'Resume schedule'}
                      onClick={() =>
                        onUpdate({
                          ...state,
                          recurring: state.recurring.map((x) => (x.id === r.id ? { ...x, active: !x.active } : x)),
                        })
                      }
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[#475569] dark:text-slate-300"
                    >
                      {r.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${r.title}`}
                      onClick={() => {
                        onUpdate({ ...state, recurring: state.recurring.filter((x) => x.id !== r.id) });
                        onNotify('Schedule removed.');
                      }}
                      className="p-1.5 text-[#718096] hover:text-[#E45858]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
