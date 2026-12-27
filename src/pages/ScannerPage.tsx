import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanLine, Upload, Camera, Loader2, AlertTriangle, CheckCircle2, Download, Plus, Trash2, Copy } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { incrementUsageCounter, listExpenses, saveExpense } from '../services/storageService';
import type { Expense, ScannedInvoiceResult } from '../types/models';
import { toPaise } from '../utils/invoiceMath';
import { exportRowsToCsv, formatDateShort, formatMoney, getTodayIso } from '../utils/formatters';
import { findPotentialDuplicateExpense } from '../utils/analytics';

export function ScannerPage() {
  const { business, usage, refreshWorkspace } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [existingExpenses, setExistingExpenses] = useState<Expense[]>([]);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScannedInvoiceResult | null>(null);

  useEffect(() => {
    if (!business) return;
    void listExpenses(business.id, business.ownerId).then(setExistingExpenses);
  }, [business]);

  const duplicateMatch = useMemo(() => {
    if (!result) return null;
    return findPotentialDuplicateExpense(
      {
        vendorName: result.vendorName || '',
        invoiceNumber: result.invoiceNumber || '',
        totalAmountPaise: toPaise(result.totalAmount || 0),
        invoiceDate: result.invoiceDate || '',
      },
      existingExpenses
    );
  }, [result, existingExpenses]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setResult(null);

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setError('Unsupported file type. Upload a JPG, PNG, WebP image, or PDF invoice.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('File exceeds 8 MB limit. Please compress or upload a smaller file.');
      return;
    }

    setFileName(file.name);
    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl('');
    }

    setScanning(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const out = String(reader.result || '');
          const comma = out.indexOf(',');
          resolve(comma >= 0 ? out.slice(comma + 1) : out);
        };
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/ai/scan-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mimeType: file.type, base64Data }),
      });

      const data = (await res.json()) as ScannedInvoiceResult & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not scan this invoice.');
        return;
      }

      setResult(data);
      if (business) {
        await incrementUsageCounter(business.id, business.ownerId, 'aiScansUsed');
        await refreshWorkspace();
      }
      showToast('Extraction ready', 'Review and edit the fields before saving.', 'info');
    } catch {
      setError('Unable to reach the server-side invoice scanner. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  const updateItem = (idx: number, patch: Partial<ScannedInvoiceResult['items'][number]>) => {
    if (!result) return;
    const next = result.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    setResult({ ...result, items: next });
  };

  const removeItem = (idx: number) => {
    if (!result) return;
    setResult({ ...result, items: result.items.filter((_, i) => i !== idx) });
  };

  const addItem = () => {
    if (!result) return;
    setResult({
      ...result,
      items: [
        ...result.items,
        { description: '', hsnSac: '', quantity: 1, unitPrice: 0, discountPercent: 0, taxRatePercent: 18, amount: 0 },
      ],
    });
  };

  const handleExportJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scanned_${(result.invoiceNumber || 'bill').replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    if (!result) return;
    exportRowsToCsv(
      `scanned_${(result.invoiceNumber || 'bill').replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`,
      ['Vendor', 'Vendor GSTIN', 'Invoice #', 'Date', 'Description', 'HSN/SAC', 'Qty', 'Rate', 'Disc %', 'Tax %', 'Amount'],
      result.items.map((it) => [
        result.vendorName,
        result.vendorGstin,
        result.invoiceNumber,
        result.invoiceDate,
        it.description,
        it.hsnSac || '',
        it.quantity,
        it.unitPrice,
        it.discountPercent || 0,
        it.taxRatePercent,
        it.amount,
      ])
    );
  };

  const handleConfirmSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business || !result) return;
    setSaving(true);
    try {
      await saveExpense({
        businessId: business.id,
        ownerId: business.ownerId,
        title: `Bill ${result.invoiceNumber || fileName}`.slice(0, 160),
        category: 'Scanned Vendor Bill',
        vendor: result.vendorName || 'Unknown Vendor',
        vendorGstin: (result.vendorGstin || '').trim().toUpperCase(),
        amountPaise: toPaise(result.subtotal || result.totalAmount),
        taxPaise: toPaise(result.taxAmount || 0),
        date: result.invoiceDate || getTodayIso(),
        paymentMethod: 'bank_transfer',
        reference: result.invoiceNumber || '',
        approvalStatus: 'approved',
        notes: [
          result.notes || `Extracted from ${fileName}`,
          result.paymentDetails ? `Payment info: ${result.paymentDetails}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      });
      showToast('Expense saved', 'Reviewed bill recorded to your Expenses ledger.', 'success');
      navigate('/app/expenses');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="AI Bill Scanner"
      subtitle="Extract vendor bills into an editable review form — never auto-saved"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-[#14243A] dark:text-white">
            <ScanLine className="w-5 h-5 text-[#12A878]" />
            <h2 className="text-base font-bold">Upload Bill or Invoice</h2>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              dragging
                ? 'border-[#12A878] bg-[#12A878]/10'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1220]/50'
            }`}
          >
            <Upload className="w-6 h-6 text-[#12A878] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#14243A] dark:text-white">
              Drag & drop an invoice here
            </p>
            <p className="text-xs text-[#718096] mt-1">
              JPG, PNG, WebP, or PDF up to 8 MB
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs font-semibold cursor-pointer hover:bg-[#1D3250] dark:hover:bg-[#0E8E65]">
              <Upload className="w-4 h-4" />
              Upload File
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => void handleFile(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
            <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              <Camera className="w-4 h-4" />
              Scan with Camera
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleFile(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
          </div>

          {fileName && (
            <p className="text-xs text-[#475569] dark:text-slate-400 truncate">
              Selected: <span className="font-mono">{fileName}</span>
            </p>
          )}

          {scanning && (
            <div className="flex items-center gap-2.5 text-sm text-[#12A878] py-4">
              <Loader2 className="w-4 h-4 animate-spin" />
              Extracting fields with AI vision...
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-[#E45858]/40 bg-[#E45858]/10 p-3 text-xs text-[#C53030] dark:text-[#FCA5A5]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {previewUrl && (
            <img src={previewUrl} alt="Uploaded invoice preview" className="w-full max-h-80 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
          )}

          <p className="text-xs text-[#718096] pt-2 border-t border-slate-100 dark:border-slate-800 font-mono tabular-nums">
            AI scans used this month: {usage?.aiScansUsed ?? 0} · Always reviewed before saving
          </p>
        </section>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-[#14243A] dark:text-white">Editable Review Form</h2>
            <div className="flex items-center gap-2">
              {result && (
                <>
                  <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button type="button" onClick={handleExportJson} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                    <Copy className="w-3.5 h-3.5" />
                    JSON
                  </button>
                  <span className={`text-xs font-semibold capitalize ${result.confidence === 'high' ? 'text-[#12A878]' : result.confidence === 'medium' ? 'text-[#C27803]' : 'text-[#E45858]'}`}>
                    Confidence: {result.confidence}
                  </span>
                </>
              )}
            </div>
          </div>

          {!result ? (
            <p className="text-sm text-[#718096] py-12 text-center">
              Upload a bill on the left to extract vendor name, GSTIN, invoice number, HSN/SAC line items, CGST/SGST/IGST breakdown, and grand total for review.
            </p>
          ) : (
            <form onSubmit={handleConfirmSaveExpense} className="space-y-4">
              {duplicateMatch && (
                <div role="alert" className="rounded-lg border border-[#E45858]/40 bg-[#FDF2F2] dark:bg-[#E45858]/10 p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Possible duplicate bill detected
                  </p>
                  <p className="mt-0.5">
                    Matches existing expense <strong>{duplicateMatch.title}</strong> ({duplicateMatch.vendor},{' '}
                    {formatDateShort(duplicateMatch.date)},{' '}
                    {formatMoney(duplicateMatch.amountPaise + duplicateMatch.taxPaise, business?.currency || 'INR')}).
                  </p>
                </div>
              )}

              {result.uncertainFields && result.uncertainFields.length > 0 && (
                <div className="rounded-lg border border-amber-300/60 bg-amber-50 dark:bg-amber-900/15 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-semibold mb-1">Fields requiring extra verification:</p>
                  <p>{result.uncertainFields.join(', ')}</p>
                </div>
              )}

              {result.validation.hasMismatch || result.validation.warnings.length > 0 ? (
                <div role="alert" className="rounded-lg border border-[#E8A23B]/50 bg-[#E8A23B]/10 p-3 text-xs space-y-1 text-[#172437] dark:text-slate-100">
                  <p className="font-semibold flex items-center gap-1.5 text-[#C27803]">
                    <AlertTriangle className="w-4 h-4" />
                    Please verify extracted totals
                  </p>
                  {result.validation.warnings.map((w) => (
                    <p key={w}>{w}</p>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#12A878] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Line items align with the extracted total.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Vendor Name</label>
                  <input value={result.vendorName} onChange={(e) => setResult({ ...result, vendorName: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Vendor GSTIN</label>
                  <input value={result.vendorGstin} onChange={(e) => setResult({ ...result, vendorGstin: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono uppercase" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Invoice Number</label>
                  <input value={result.invoiceNumber} onChange={(e) => setResult({ ...result, invoiceNumber: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Invoice Date</label>
                  <input type="date" value={result.invoiceDate} onChange={(e) => setResult({ ...result, invoiceDate: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Subtotal ({result.currency || 'INR'})</label>
                  <input type="number" step="0.01" value={result.subtotal} onChange={(e) => setResult({ ...result, subtotal: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Total Tax ({result.currency || 'INR'})</label>
                  <input type="number" step="0.01" value={result.taxAmount} onChange={(e) => setResult({ ...result, taxAmount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
                </div>
                <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#718096] mb-1">CGST</label>
                    <input type="number" step="0.01" value={result.cgstAmount ?? 0} onChange={(e) => setResult({ ...result, cgstAmount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1.5 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#718096] mb-1">SGST</label>
                    <input type="number" step="0.01" value={result.sgstAmount ?? 0} onChange={(e) => setResult({ ...result, sgstAmount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1.5 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#718096] mb-1">IGST</label>
                    <input type="number" step="0.01" value={result.igstAmount ?? 0} onChange={(e) => setResult({ ...result, igstAmount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1.5 text-xs font-mono" />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Grand Total ({result.currency || 'INR'})</label>
                  <input type="number" step="0.01" value={result.totalAmount} onChange={(e) => setResult({ ...result, totalAmount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono font-bold" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold">Extracted Line Items</h3>
                  <button type="button" onClick={addItem} className="inline-flex items-center gap-1 text-xs font-semibold text-[#12A878] hover:underline">
                    <Plus className="w-3.5 h-3.5" />
                    Add Row
                  </button>
                </div>
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-xs min-w-[640px]">
                    <thead className="bg-slate-50 dark:bg-slate-900/50 text-[#718096]">
                      <tr>
                        <th className="px-2 py-2 text-left">Description</th>
                        <th className="px-2 py-2 text-left w-20">HSN/SAC</th>
                        <th className="px-2 py-2 text-right w-14">Qty</th>
                        <th className="px-2 py-2 text-right w-20">Rate</th>
                        <th className="px-2 py-2 text-right w-14">Disc%</th>
                        <th className="px-2 py-2 text-right w-14">Tax%</th>
                        <th className="px-2 py-2 text-right w-20">Amount</th>
                        <th className="px-2 py-2 w-8" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.items.map((it, idx) => (
                        <tr key={idx}>
                          <td className="px-1.5 py-1.5">
                            <input value={it.description} onChange={(e) => updateItem(idx, { description: e.target.value })} className="w-full rounded border border-slate-200 dark:border-slate-700 bg-transparent px-1.5 py-1 text-xs" />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input value={it.hsnSac || ''} onChange={(e) => updateItem(idx, { hsnSac: e.target.value.toUpperCase() })} className="w-full rounded border border-slate-200 dark:border-slate-700 bg-transparent px-1.5 py-1 text-xs font-mono uppercase" />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input type="number" step="any" value={it.quantity} onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })} className="w-full text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent px-1.5 py-1 text-xs font-mono" />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input type="number" step="0.01" value={it.unitPrice} onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) })} className="w-full text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent px-1.5 py-1 text-xs font-mono" />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input type="number" step="0.1" value={it.discountPercent ?? 0} onChange={(e) => updateItem(idx, { discountPercent: Number(e.target.value) })} className="w-full text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent px-1.5 py-1 text-xs font-mono" />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input type="number" step="0.1" value={it.taxRatePercent} onChange={(e) => updateItem(idx, { taxRatePercent: Number(e.target.value) })} className="w-full text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent px-1.5 py-1 text-xs font-mono" />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input type="number" step="0.01" value={it.amount} onChange={(e) => updateItem(idx, { amount: Number(e.target.value) })} className="w-full text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent px-1.5 py-1 text-xs font-mono font-semibold" />
                          </td>
                          <td className="px-1.5 py-1.5 text-center">
                            <button type="button" onClick={() => removeItem(idx)} aria-label="Remove extracted line item" className="text-[#E45858] hover:opacity-80">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setResult(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                  Discard
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-[#12A878] text-white text-xs font-semibold hover:bg-[#0E8E65] disabled:opacity-60">
                  {saving ? 'Saving...' : 'Confirm & Save as Expense'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </AppShell>
  );
}
