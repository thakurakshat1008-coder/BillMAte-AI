import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanLine, Upload, Camera, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { incrementUsageCounter, saveExpense } from '../services/storageService';
import type { ScannedInvoiceResult } from '../types/models';
import { toPaise } from '../utils/invoiceMath';
import { getTodayIso } from '../utils/formatters';

export function ScannerPage() {
  const { business, subscription, usage, refreshWorkspace } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fileName, setFileName] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScannedInvoiceResult | null>(null);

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
    // Free open-access mode: allow unlimited AI scans across all workspaces
    void subscription;
    void usage;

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
        amountPaise: toPaise(result.subtotal || result.totalAmount),
        taxPaise: toPaise(result.taxAmount || 0),
        date: result.invoiceDate || getTodayIso(),
        paymentMethod: 'bank_transfer',
        reference: result.invoiceNumber || '',
        notes: result.notes || `Extracted from ${fileName}`,
      });
      showToast('Expense saved', 'Reviewed bill recorded to your Expenses ledger.', 'success');
      navigate('/app/expenses');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="AI Invoice Scanner"
      subtitle="Extract vendor bills into an editable review form — never auto-saved"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-[#14243A] dark:text-white">
            <ScanLine className="w-5 h-5 text-[#12A878]" />
            <h2 className="text-base font-bold">Upload Bill or Invoice</h2>
          </div>
          <p className="text-xs text-[#718096] leading-relaxed">
            Accepts JPG, PNG, WebP, or PDF up to 8 MB. Files are processed server-side with validation comparing extracted line items against stated totals.
          </p>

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
              Extracting fields with Gemini AI...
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
            AI scans used this month: {usage?.aiScansUsed ?? 0} · Unlimited (Free access)
          </p>
        </section>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#14243A] dark:text-white">Editable Review Form</h2>
            {result && (
              <span className={`text-xs font-semibold capitalize ${result.confidence === 'high' ? 'text-[#12A878]' : result.confidence === 'medium' ? 'text-[#C27803]' : 'text-[#E45858]'}`}>
                Confidence: {result.confidence}
              </span>
            )}
          </div>

          {!result ? (
            <p className="text-sm text-[#718096] py-12 text-center">
              Upload a bill on the left to extract vendor name, GSTIN, invoice number, line items, taxes, and grand total for review.
            </p>
          ) : (
            <form onSubmit={handleConfirmSaveExpense} className="space-y-4">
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
                  <input value={result.vendorGstin} onChange={(e) => setResult({ ...result, vendorGstin: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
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
                  <label className="block text-xs font-semibold mb-1">Tax Amount ({result.currency || 'INR'})</label>
                  <input type="number" step="0.01" value={result.taxAmount} onChange={(e) => setResult({ ...result, taxAmount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Grand Total ({result.currency || 'INR'})</label>
                  <input type="number" step="0.01" value={result.totalAmount} onChange={(e) => setResult({ ...result, totalAmount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono font-bold" />
                </div>
              </div>

              {result.items.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold mb-2">Extracted Line Items</h3>
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900/50 text-[#718096]">
                        <tr>
                          <th className="px-3 py-2 text-left">Description</th>
                          <th className="px-2 py-2 text-right">Qty</th>
                          <th className="px-2 py-2 text-right">Rate</th>
                          <th className="px-2 py-2 text-right">Tax %</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                        {result.items.map((it, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-sans">{it.description}</td>
                            <td className="px-2 py-2 text-right">{it.quantity}</td>
                            <td className="px-2 py-2 text-right">{it.unitPrice.toFixed(2)}</td>
                            <td className="px-2 py-2 text-right">{it.taxRatePercent}%</td>
                            <td className="px-3 py-2 text-right font-semibold">{it.amount.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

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
