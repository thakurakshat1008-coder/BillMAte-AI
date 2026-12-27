import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Package, Edit, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ConfirmDialog, EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { deleteProduct, listProducts, saveProduct } from '../services/storageService';
import type { Product } from '../types/models';
import { formatMoney } from '../utils/formatters';
import { fromPaise, toPaise } from '../utils/invoiceMath';

export function ProductsPage() {
  const { business } = useAuth();
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [taxRate, setTaxRate] = useState('18');
  const [unit, setUnit] = useState('pcs');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!business) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setProducts(await listProducts(business.id, business.ownerId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [business]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setSku('');
    setCategory('');
    setPrice('');
    setTaxRate('18');
    setUnit('pcs');
    setActive(true);
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setDescription(p.description || '');
    setSku(p.sku || '');
    setCategory(p.category || '');
    setPrice(String(fromPaise(p.sellingPricePaise)));
    setTaxRate(String(p.taxRatePercent));
    setUnit(p.unit);
    setActive(p.active);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business || !name.trim()) return;
    setSaving(true);
    try {
      await saveProduct({
        id: editing?.id,
        businessId: business.id,
        ownerId: business.ownerId,
        name: name.trim(),
        description,
        sku,
        category,
        sellingPricePaise: toPaise(price),
        taxRatePercent: Number(taxRate) || 0,
        unit: unit || 'pcs',
        active,
      });
      showToast(editing ? 'Item updated' : 'Item added', name.trim(), 'success');
      setShowForm(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteProduct(deleteTarget.id);
    showToast('Item deleted', deleteTarget.name, 'success');
    setDeleteTarget(null);
    await load();
  };

  const currency = business?.currency || 'INR';

  return (
    <AppShell
      title="Products & Services"
      subtitle={`${products.length} catalog items`}
      actions={
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs sm:text-sm font-semibold">
          <Plus className="w-4 h-4" />
          Add Item
        </button>
      }
    >
      <div className="mb-5 relative max-w-md">
        <Search className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, SKU, or category..."
          aria-label="Search catalog"
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] pl-9 pr-3.5 py-2 text-sm"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Package className="w-6 h-6" />}
          title="No products or services yet"
          description="Save your standard offerings with SKUs, prices, and GST percentages to speed up invoice creation."
          actionLabel="Add First Item"
          onAction={openCreate}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[680px]">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
              <tr>
                <th className="px-5 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">SKU</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold text-right">Price</th>
                <th className="px-4 py-3 font-semibold text-right">GST</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-3">
                    <p className="font-semibold text-[#172437] dark:text-white">{p.name}</p>
                    <p className="text-xs text-[#718096]">{p.unit}{p.description ? ` · ${p.description}` : ''}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#718096]">{p.sku || '—'}</td>
                  <td className="px-4 py-3 text-xs text-[#475569] dark:text-slate-400">{p.category || '—'}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatMoney(p.sellingPricePaise, currency)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{p.taxRatePercent}%</td>
                  <td className={`px-4 py-3 text-xs font-semibold ${p.active ? 'text-[#12A878]' : 'text-[#718096]'}`}>
                    {p.active ? 'Active' : 'Inactive'}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => openEdit(p)} aria-label={`Edit ${p.name}`} className="p-1.5 rounded text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800">
                        <Edit className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(p)} aria-label={`Delete ${p.name}`} className="p-1.5 rounded text-[#E45858] hover:bg-[#E45858]/10">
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
          <form onSubmit={handleSave} className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A] dark:text-white">{editing ? 'Edit Item' : 'Add Product or Service'}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Item name *" aria-label="Item name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm sm:col-span-2" />
              <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU / HSN" aria-label="SKU" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
              <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" aria-label="Category" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <input required type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={`Selling price (${currency})`} aria-label="Selling price" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
              <input type="number" step="0.1" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} placeholder="GST %" aria-label="GST rate percent" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
              <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Unit (pcs, hrs, kg)" aria-label="Unit" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              <label className="inline-flex items-center gap-2 text-sm px-1">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                Active in catalog
              </label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Description" aria-label="Description" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm sm:col-span-2" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs font-semibold">
                {saving ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete catalog item?"
        description={`Remove ${deleteTarget?.name} from your catalog?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
