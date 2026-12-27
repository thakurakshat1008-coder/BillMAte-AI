import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Users, Edit, Trash2, X, Download, Upload, FileText } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ConfirmDialog, EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { deleteCustomer, listCustomers, listInvoices, listPayments, saveCustomer } from '../services/storageService';
import type { Customer, Invoice, PaymentRecord } from '../types/models';
import { formatDateShort, formatMoney, INDIAN_STATES } from '../utils/formatters';
import { fromPaise, toPaise } from '../utils/invoiceMath';
import { downloadCustomerStatementPdf } from '../utils/pdfGenerator';
import { isValidEmail, isValidGstin } from '../utils/validation';

export function CustomersPage() {
  const { business } = useAuth();
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [category, setCategory] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [state, setState] = useState('Maharashtra');
  const [gstin, setGstin] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const load = async () => {
    if (!business) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [cust, inv, pay] = await Promise.all([
        listCustomers(business.id, business.ownerId),
        listInvoices(business.id, business.ownerId),
        listPayments(business.id, business.ownerId),
      ]);
      setCustomers(cust);
      setInvoices(inv);
      setPayments(pay);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [business]);

  const statsMap = useMemo(() => {
    const map = new Map<string, { billed: number; paid: number; outstanding: number; lastDate: string; count: number }>();
    for (const inv of invoices) {
      if (inv.status === 'cancelled' || inv.status === 'draft') continue;
      const key = inv.customerId || inv.customerName;
      const cur = map.get(key) || { billed: 0, paid: 0, outstanding: 0, lastDate: '', count: 0 };
      cur.billed += inv.grandTotalPaise;
      cur.paid += inv.amountPaidPaise;
      cur.outstanding += inv.balanceDuePaise;
      cur.count += 1;
      if (inv.issueDate > cur.lastDate) cur.lastDate = inv.issueDate;
      map.set(key, cur);
    }
    return map;
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCompanyName('');
    setEmail('');
    setPhone('');
    setBillingAddress('');
    setShippingAddress('');
    setCategory('');
    setCreditLimit('');
    setState(business?.state || 'Maharashtra');
    setGstin('');
    setNotes('');
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setCompanyName(c.companyName || '');
    setEmail(c.email);
    setPhone(c.phone);
    setBillingAddress(c.billingAddress || '');
    setShippingAddress(c.shippingAddress || '');
    setCategory(c.category || '');
    setCreditLimit(c.creditLimitPaise ? String(fromPaise(c.creditLimitPaise)) : '');
    setState(c.state || business?.state || 'Maharashtra');
    setGstin(c.gstin || '');
    setNotes(c.notes || '');
    setFormError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    if (!name.trim()) {
      setFormError('Customer name is required.');
      return;
    }
    if (email.trim() && !isValidEmail(email)) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (gstin.trim() && !isValidGstin(gstin)) {
      setFormError('GSTIN should be 15 alphanumeric characters.');
      return;
    }
    setSaving(true);
    try {
      await saveCustomer({
        id: editing?.id,
        businessId: business.id,
        ownerId: business.ownerId,
        name: name.trim(),
        companyName,
        email: email.trim(),
        phone: phone.trim(),
        billingAddress,
        shippingAddress,
        category: category.trim(),
        creditLimitPaise: creditLimit ? Math.max(0, toPaise(creditLimit)) : 0,
        state,
        gstin: gstin.trim().toUpperCase(),
        notes,
      });
      showToast(editing ? 'Customer updated' : 'Customer added', name.trim(), 'success');
      setShowForm(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteCustomer(deleteTarget.id);
    showToast('Customer removed', `${deleteTarget.name} was deleted.`, 'success');
    setDeleteTarget(null);
    if (selected?.id === deleteTarget.id) setSelected(null);
    await load();
  };

  const currency = business?.currency || 'INR';

  const handleExportCsv = () => {
    const esc = (v: string | number | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Name', 'Company', 'Email', 'Phone', 'State', 'GSTIN', 'Category', 'CreditLimit', 'BillingAddress'];
    const rows = customers.map((c) => [
      c.name,
      c.companyName || '',
      c.email,
      c.phone,
      c.state || '',
      c.gstin || '',
      c.category || '',
      c.creditLimitPaise ? (c.creditLimitPaise / 100).toFixed(2) : '0',
      c.billingAddress || '',
    ]);
    const csv = [headers, ...rows].map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `billmate-customers.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !business) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      showToast('Import failed', 'CSV needs a header row and at least one customer row.', 'error');
      return;
    }
    let imported = 0;
    for (let i = 1; i < Math.min(lines.length, 101); i++) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (!cols[0]) continue;
      await saveCustomer({
        businessId: business.id,
        ownerId: business.ownerId,
        name: cols[0],
        companyName: cols[1] || '',
        email: cols[2] || '',
        phone: cols[3] || '',
        state: cols[4] || business.state || 'Maharashtra',
        gstin: cols[5] || '',
        category: cols[6] || '',
        creditLimitPaise: cols[7] ? Math.max(0, toPaise(cols[7])) : 0,
        billingAddress: cols[8] || '',
      });
      imported += 1;
    }
    showToast('Customers imported', `Added ${imported} customer(s) from CSV.`, 'success');
    await load();
  };

  return (
    <AppShell
      title="Customers"
      subtitle={`${customers.length} contacts in your CRM`}
      actions={
        <div className="flex items-center gap-2">
          {customers.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
          )}
          <label className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import CSV
            <input type="file" accept=".csv,text/csv" onChange={(e) => void handleImportCsv(e)} className="sr-only" />
          </label>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs sm:text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Customer
          </button>
        </div>
      }
    >
      <div className="mb-5 relative max-w-md">
        <Search className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, company, email, phone..."
          aria-label="Search customers"
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] pl-9 pr-3.5 py-2 text-sm"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No customers yet"
          description="Add your clients and buyers to track billing addresses, GSTINs, invoice histories, and outstanding balances."
          actionLabel="Add Customer"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`${selected ? 'lg:col-span-7' : 'lg:col-span-12'} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto`}>
            <table className="w-full text-sm text-left min-w-[600px]">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold text-right">Billed</th>
                  <th className="px-4 py-3 font-semibold text-right">Outstanding</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((c) => {
                  const st = statsMap.get(c.id) || statsMap.get(c.name) || { billed: 0, paid: 0, outstanding: 0, lastDate: '', count: 0 };
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelected(c)}
                      className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${selected?.id === c.id ? 'bg-[#E7F8F1]/50 dark:bg-[#12A878]/10' : ''}`}
                    >
                      <td className="px-5 py-3">
                        <p className="font-semibold text-[#172437] dark:text-white">{c.name}</p>
                        {c.companyName && <p className="text-xs text-[#718096]">{c.companyName}</p>}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#475569] dark:text-slate-400">
                        <p>{c.email || '—'}</p>
                        <p>{c.phone || ''}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatMoney(st.billed, currency)}</td>
                      <td className={`px-4 py-3 text-right font-mono tabular-nums font-semibold ${st.outstanding > 0 ? 'text-[#C27803]' : 'text-[#12A878]'}`}>
                        {formatMoney(st.outstanding, currency)}
                      </td>
                      <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => openEdit(c)} aria-label={`Edit ${c.name}`} className="p-1.5 rounded text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800">
                            <Edit className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(c)} aria-label={`Delete ${c.name}`} className="p-1.5 rounded text-[#E45858] hover:bg-[#E45858]/10">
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

          {selected && (() => {
            const st = statsMap.get(selected.id) || statsMap.get(selected.name) || { billed: 0, paid: 0, outstanding: 0, lastDate: '', count: 0 };
            const custInvoices = invoices.filter((i) => i.customerId === selected.id || i.customerName === selected.name);
            return (
              <aside className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#14243A] dark:text-white">{selected.name}</h2>
                    <p className="text-xs text-[#718096]">{selected.companyName || selected.state}</p>
                  </div>
                  <button type="button" onClick={() => setSelected(null)} aria-label="Close profile" className="p-1 text-[#718096]">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-3 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
                  <div>
                    <p className="text-[#718096]">Total Billed</p>
                    <p className="font-mono font-bold mt-0.5">{formatMoney(st.billed, currency)}</p>
                  </div>
                  <div>
                    <p className="text-[#718096]">Paid</p>
                    <p className="font-mono font-bold text-[#12A878] mt-0.5">{formatMoney(st.paid, currency)}</p>
                  </div>
                  <div>
                    <p className="text-[#718096]">Balance</p>
                    <p className="font-mono font-bold text-[#C27803] mt-0.5">{formatMoney(st.outstanding, currency)}</p>
                  </div>
                </div>
                <div className="text-xs space-y-1.5 text-[#475569] dark:text-slate-400">
                  <p><span className="font-semibold text-[#172437] dark:text-slate-200">Email:</span> {selected.email || '—'}</p>
                  <p><span className="font-semibold text-[#172437] dark:text-slate-200">Phone:</span> {selected.phone || '—'}</p>
                  <p><span className="font-semibold text-[#172437] dark:text-slate-200">GSTIN:</span> {selected.gstin || 'Unregistered'}</p>
                  {selected.category && <p><span className="font-semibold text-[#172437] dark:text-slate-200">Category:</span> {selected.category}</p>}
                  {(selected.creditLimitPaise || 0) > 0 && (
                    <p><span className="font-semibold text-[#172437] dark:text-slate-200">Credit Limit:</span> {formatMoney(selected.creditLimitPaise || 0, currency)}</p>
                  )}
                  <p><span className="font-semibold text-[#172437] dark:text-slate-200">Billing Address:</span> {selected.billingAddress || '—'}</p>
                  {selected.shippingAddress && <p><span className="font-semibold text-[#172437] dark:text-slate-200">Shipping Address:</span> {selected.shippingAddress}</p>}
                  <p><span className="font-semibold text-[#172437] dark:text-slate-200">Last Transaction:</span> {formatDateShort(st.lastDate)}</p>
                  {selected.notes && <p><span className="font-semibold text-[#172437] dark:text-slate-200">Notes:</span> {selected.notes}</p>}
                </div>
                {business && (
                  <button
                    type="button"
                    onClick={() => downloadCustomerStatementPdf(selected, business, invoices, payments)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#12A878]" />
                    Download Account Statement PDF
                  </button>
                )}
                <div>
                  <h3 className="text-xs font-bold text-[#14243A] dark:text-white mb-2">Invoice History ({custInvoices.length})</h3>
                  {custInvoices.length === 0 ? (
                    <p className="text-xs text-[#718096]">No invoices linked to this customer yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {custInvoices.slice(0, 6).map((inv) => (
                        <div key={inv.id} className="py-2 flex justify-between">
                          <span className="font-mono">{inv.invoiceNumber} · {formatDateShort(inv.issueDate)}</span>
                          <span className="font-mono font-semibold">{formatMoney(inv.grandTotalPaise, currency)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </aside>
            );
          })()}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSave} className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A] dark:text-white">{editing ? 'Edit Customer' : 'Add Customer'}</h2>
            {formError && <p role="alert" className="text-xs text-[#E45858]">{formError}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contact name *" aria-label="Contact name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company name" aria-label="Company name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number" aria-label="Phone number" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <select value={state} onChange={(e) => setState(e.target.value)} aria-label="State" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm">
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} placeholder="GSTIN (optional)" aria-label="GSTIN" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono uppercase" />
              <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category (e.g. Wholesale, VIP)" aria-label="Category" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <input type="number" min="0" step="0.01" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} placeholder={`Credit limit (${currency})`} aria-label="Credit limit" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
              <textarea value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} rows={2} placeholder="Billing address" aria-label="Billing address" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm sm:col-span-2" />
              <textarea value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} rows={2} placeholder="Shipping address (optional)" aria-label="Shipping address" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm sm:col-span-2" />
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Internal notes" aria-label="Notes" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm sm:col-span-2" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs font-semibold disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Customer'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete customer?"
        description={`Remove ${deleteTarget?.name} from your CRM? Existing invoices remain intact.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
