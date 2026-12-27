import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Package, Users, Receipt, Search, ArrowRightLeft } from 'lucide-react';
import type { CurrencyCode } from '../../types/models';
import type {
  StudioBill,
  StudioCustomer,
  StudioExpense,
  StudioProduct,
  StudioState,
} from '../../utils/studioStorage';
import { toPaise } from '../../utils/invoiceMath';
import { formatDateShort, formatMoney, getTodayIso, INDIAN_STATES } from '../../utils/formatters';

const GST_SLABS = [0, 5, 12, 18, 28];
const EXPENSE_CATEGORIES = [
  'Software & Tools',
  'Inventory / Supplies',
  'Rent & Utilities',
  'Marketing',
  'Travel',
  'Salaries / Contractors',
  'Other',
];

const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1220] px-3 py-2 text-sm text-[#172437] dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#12A878]/25 focus:border-[#12A878] transition-colors';

/* ======================== CATALOG TAB ======================== */
export function StudioCatalogTab({
  state,
  currency,
  onUpdate,
  onNotify,
  onUseInBill,
}: {
  state: StudioState;
  currency: CurrencyCode;
  onUpdate: (next: StudioState) => void;
  onNotify: (msg: string) => void;
  onUseInBill: (product: StudioProduct) => void;
}) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('unit');
  const [unitPrice, setUnitPrice] = useState('');
  const [taxRate, setTaxRate] = useState(18);
  const [description, setDescription] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.products;
    return state.products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [state.products, search]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || toPaise(unitPrice) <= 0) {
      setError('Enter a product/service name and positive price.');
      return;
    }
    const item: StudioProduct = {
      id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      unit: unit.trim() || 'unit',
      unitPrice: unitPrice.trim(),
      taxRatePercent: taxRate,
      description: description.trim(),
      createdAt: new Date().toISOString(),
    };
    onUpdate({ ...state, products: [item, ...state.products] });
    setName('');
    setSku('');
    setUnitPrice('');
    setDescription('');
    setError('');
    onNotify('Added to product catalog.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-page-in">
      <form
        onSubmit={handleAdd}
        className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4 h-fit"
      >
        <div>
          <h3 className="text-base font-bold text-[#14243A] dark:text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-[#12A878]" />
            Add Product or Service
          </h3>
          <p className="text-xs text-[#718096] dark:text-slate-400 mt-0.5">
            Reuse your items across bills and quotes in one click.
          </p>
        </div>

        <label className="block">
          <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Item name *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Website Audit or Cotton Roll" className={inputCls} />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">SKU / HSN</span>
            <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Optional code" className={`${inputCls} font-[JetBrains_Mono] uppercase`} />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Unit</span>
            <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="hr / pcs / kg" className={inputCls} />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Unit price ({currency}) *</span>
            <input type="number" step="0.01" min="0" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} placeholder="0.00" className={`${inputCls} font-[JetBrains_Mono]`} />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">GST slab</span>
            <select value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} className={inputCls}>
              {GST_SLABS.map((s) => (
                <option key={s} value={s}>{s}% GST</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Short note (optional)</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details shown on invoice" className={inputCls} />
        </label>

        {error && <p className="text-xs font-medium text-[#E45858]">{error}</p>}
        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" />
          Save to Catalog
        </button>
      </form>

      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h4 className="text-sm font-bold text-[#14243A] dark:text-white">
            Catalog Items ({state.products.length})
          </h4>
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items..."
              className={`${inputCls} pl-8 py-1.5 text-xs`}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#718096]">
            {state.products.length === 0
              ? 'No catalog items yet. Add products or services you bill regularly.'
              : 'No matching items found.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#14243A] dark:text-white truncate">{p.name}</p>
                  <p className="text-xs text-[#718096] dark:text-slate-400">
                    {[p.sku, `${p.taxRatePercent}% GST`, `per ${p.unit}`].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-[JetBrains_Mono] text-sm font-bold tabular-nums text-[#14243A] dark:text-white">
                    {formatMoney(toPaise(p.unitPrice), currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUseInBill(p)}
                    title="Insert into new bill"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-[#12A878] hover:border-[#12A878] whitespace-nowrap"
                  >
                    <ArrowRightLeft className="w-3 h-3" />
                    Bill
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${p.name}`}
                    onClick={() => {
                      onUpdate({ ...state, products: state.products.filter((x) => x.id !== p.id) });
                      onNotify('Item removed.');
                    }}
                    className="p-1.5 rounded-lg text-[#718096] hover:text-[#E45858]"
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

/* ======================== CUSTOMERS TAB ======================== */
export function StudioCustomersTab({
  state,
  bills,
  currency,
  onUpdate,
  onNotify,
  onBillCustomer,
}: {
  state: StudioState;
  bills: StudioBill[];
  currency: CurrencyCode;
  onUpdate: (next: StudioState) => void;
  onNotify: (msg: string) => void;
  onBillCustomer: (customer: StudioCustomer) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [cState, setCState] = useState(state.company?.state || 'Maharashtra');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');

  const totalsByName = useMemo(() => {
    const map = new Map<string, { billed: number; paid: number; count: number }>();
    for (const b of bills) {
      if (b.status === 'draft') continue;
      const k = b.customerName.trim().toLowerCase();
      const cur = map.get(k) || { billed: 0, paid: 0, count: 0 };
      cur.billed += b.totals.grandTotalPaise;
      cur.paid += Math.max(0, b.totals.grandTotalPaise - b.balanceDuePaise);
      cur.count += 1;
      map.set(k, cur);
    }
    return map;
  }, [bills]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter a customer or company name.');
      return;
    }
    const record: StudioCustomer = {
      id: `cust_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      gstin: gstin.trim().toUpperCase(),
      state: cState,
      address: address.trim(),
      notes: '',
      createdAt: new Date().toISOString(),
    };
    onUpdate({ ...state, customers: [record, ...state.customers] });
    setName('');
    setEmail('');
    setPhone('');
    setGstin('');
    setAddress('');
    setError('');
    onNotify('Customer saved to directory.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-page-in">
      <form
        onSubmit={handleAdd}
        className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4 h-fit"
      >
        <div>
          <h3 className="text-base font-bold text-[#14243A] dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#12A878]" />
            Add Customer
          </h3>
          <p className="text-xs text-[#718096] dark:text-slate-400 mt-0.5">
            Track client GSTIN, state, and live billed totals automatically.
          </p>
        </div>

        <label className="block">
          <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Customer name *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Client or business name" className={inputCls} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@domain.com" className={inputCls} />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Phone</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." className={inputCls} />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">GSTIN</span>
            <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} placeholder="Optional" className={`${inputCls} font-[JetBrains_Mono] uppercase`} />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">State</span>
            <select value={cState} onChange={(e) => setCState(e.target.value)} className={inputCls}>
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Address (optional)</span>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="City, billing address" className={inputCls} />
        </label>

        {error && <p className="text-xs font-medium text-[#E45858]">{error}</p>}
        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" />
          Save Customer
        </button>
      </form>

      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <h4 className="text-sm font-bold text-[#14243A] dark:text-white">
            Customer Directory ({state.customers.length})
          </h4>
        </div>

        {state.customers.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#718096]">
            No customers saved yet. Add clients here to quick-pick them on bills and quotes.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.customers.map((c) => {
              const agg = totalsByName.get(c.name.trim().toLowerCase()) || { billed: 0, paid: 0, count: 0 };
              const due = Math.max(0, agg.billed - agg.paid);
              return (
                <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#14243A] dark:text-white truncate">{c.name}</p>
                    <p className="text-xs text-[#718096] dark:text-slate-400">
                      {[c.state, c.gstin, c.email || c.phone].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right text-[11px]">
                      <p className="font-[JetBrains_Mono] font-bold tabular-nums text-[#14243A] dark:text-white">
                        {formatMoney(agg.billed, currency)}
                      </p>
                      <p className={due > 0 ? 'text-[#C27803] font-medium' : 'text-[#12A878]'}>
                        {due > 0 ? `${formatMoney(due, currency)} due` : `${agg.count} bill(s)`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onBillCustomer(c)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-[#12A878] hover:border-[#12A878] whitespace-nowrap"
                    >
                      New Bill
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => {
                        onUpdate({ ...state, customers: state.customers.filter((x) => x.id !== c.id) });
                        onNotify('Customer removed.');
                      }}
                      className="p-1.5 rounded-lg text-[#718096] hover:text-[#E45858]"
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

/* ======================== EXPENSES TAB ======================== */
export function StudioExpensesTab({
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
  const [title, setTitle] = useState('');
  const [vendor, setVendor] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [error, setError] = useState('');

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const ex of state.expenses) {
      map.set(ex.category, (map.get(ex.category) || 0) + ex.amountPaise);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [state.expenses]);

  const totalPaise = state.expenses.reduce((s, e) => s + e.amountPaise, 0);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const paise = toPaise(amount);
    if (!title.trim() || paise <= 0) {
      setError('Enter an expense title and positive amount.');
      return;
    }
    const exp: StudioExpense = {
      id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      vendor: vendor.trim() || 'Direct',
      category,
      amountPaise: paise,
      date,
    };
    onUpdate({ ...state, expenses: [exp, ...state.expenses] });
    setTitle('');
    setVendor('');
    setAmount('');
    setError('');
    onNotify('Expense logged.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-page-in">
      <div className="lg:col-span-5 space-y-5">
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4"
        >
          <h3 className="text-base font-bold text-[#14243A] dark:text-white flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#12A878]" />
            Log Business Expense
          </h3>
          <label className="block">
            <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Expense title *</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Office rent or Packaging" className={inputCls} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Vendor</span>
              <input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Supplier name" className={inputCls} />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Amount ({currency}) *</span>
              <input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={`${inputCls} font-[JetBrains_Mono]`} />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold mb-1 text-[#172437] dark:text-slate-300">Date</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </label>
          </div>
          {error && <p className="text-xs font-medium text-[#E45858]">{error}</p>}
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </form>

        {byCategory.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#14243A] dark:text-white">Spend by Category</span>
              <span className="font-[JetBrains_Mono] font-bold tabular-nums text-[#14243A] dark:text-white">
                {formatMoney(totalPaise, currency)}
              </span>
            </div>
            {byCategory.map(([cat, amt]) => {
              const pct = totalPaise > 0 ? Math.max(5, Math.round((amt / totalPaise) * 100)) : 0;
              return (
                <div key={cat} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#475569] dark:text-slate-300">{cat}</span>
                    <span className="font-[JetBrains_Mono] font-semibold tabular-nums">{formatMoney(amt, currency)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-[#E8A23B]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <h4 className="text-sm font-bold text-[#14243A] dark:text-white">
            Logged Expenses ({state.expenses.length})
          </h4>
        </div>
        {state.expenses.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#718096]">
            No expenses logged yet. Add business costs to see real net cash flow on your dashboard.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.expenses.map((ex) => (
              <div key={ex.id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#172437] dark:text-white truncate">{ex.title}</p>
                  <p className="text-xs text-[#718096]">{ex.vendor} · {ex.category} · {formatDateShort(ex.date)}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-[JetBrains_Mono] text-sm font-bold tabular-nums text-[#E45858]">
                    -{formatMoney(ex.amountPaise, currency)}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${ex.title}`}
                    onClick={() => {
                      onUpdate({ ...state, expenses: state.expenses.filter((x) => x.id !== ex.id) });
                      onNotify('Expense removed.');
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
