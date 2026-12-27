import React, { useEffect, useState } from 'react';
import { Plus, Receipt, Trash2, Edit } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ConfirmDialog, EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { deleteExpense, listExpenses, saveExpense } from '../services/storageService';
import type { Expense } from '../types/models';
import { formatDateShort, formatMoney, getTodayIso } from '../utils/formatters';
import { fromPaise, toPaise } from '../utils/invoiceMath';

const CATEGORIES = ['Office & Rent', 'Software & SaaS', 'Inventory & Stock', 'Travel & Fuel', 'Marketing', 'Utilities', 'Salaries', 'Scanned Vendor Bill', 'Other'];

export function ExpensesPage() {
  const { business } = useAuth();
  const { showToast } = useToast();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [tax, setTax] = useState('0');
  const [date, setDate] = useState(getTodayIso());
  const [reference, setReference] = useState('');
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

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory(CATEGORIES[0]);
    setVendor('');
    setAmount('');
    setTax('0');
    setDate(getTodayIso());
    setReference('');
    setNotes('');
    setShowForm(true);
  };

  const openEdit = (ex: Expense) => {
    setEditing(ex);
    setTitle(ex.title);
    setCategory(ex.category);
    setVendor(ex.vendor);
    setAmount(String(fromPaise(ex.amountPaise)));
    setTax(String(fromPaise(ex.taxPaise)));
    setDate(ex.date);
    setReference(ex.reference || '');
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
      amountPaise: toPaise(amount),
      taxPaise: toPaise(tax),
      date,
      reference,
      notes,
    });
    showToast(editing ? 'Expense updated' : 'Expense added', title.trim(), 'success');
    setShowForm(false);
    await load();
  };

  const currency = business?.currency || 'INR';
  const totalOutflow = expenses.reduce((s, e) => s + e.amountPaise + e.taxPaise, 0);

  return (
    <AppShell
      title="Expenses"
      subtitle={`Total recorded: ${formatMoney(totalOutflow, currency)}`}
      actions={
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs sm:text-sm font-semibold">
          <Plus className="w-4 h-4" />
          Add Expense
        </button>
      }
    >
      {loading ? (
        <TableSkeleton rows={5} />
      ) : expenses.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-6 h-6" />}
          title="No expenses recorded"
          description="Log vendor bills and operating costs manually, or use the AI Invoice Scanner to capture supplier invoices."
          actionLabel="Add Expense"
          onAction={openCreate}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[680px]">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
              <tr>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Expense</th>
                <th className="px-4 py-3 font-semibold">Vendor</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold text-right">Tax</th>
                <th className="px-4 py-3 font-semibold text-right">Total</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {expenses.map((ex) => (
                <tr key={ex.id}>
                  <td className="px-5 py-3 text-xs text-[#718096]">{formatDateShort(ex.date)}</td>
                  <td className="px-4 py-3 font-medium text-[#172437] dark:text-white">{ex.title}</td>
                  <td className="px-4 py-3 text-xs text-[#475569] dark:text-slate-400">{ex.vendor}</td>
                  <td className="px-4 py-3 text-xs text-[#718096]">{ex.category}</td>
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
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSave} className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-6 space-y-3.5">
            <h2 className="text-lg font-bold text-[#14243A] dark:text-white">{editing ? 'Edit Expense' : 'Add Expense'}</h2>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Expense title *" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Vendor name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input required type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
              <input type="number" step="0.01" min="0" value={tax} onChange={(e) => setTax(e.target.value)} placeholder="GST / Tax" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Bill / Ref #" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
            </div>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Notes" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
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
