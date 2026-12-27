import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, Loader2, ArrowLeft } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getInvoiceById,
  listCustomers,
  listInvoices,
  listProducts,
  saveInvoice,
} from '../services/storageService';
import type { Customer, InvoiceStatus, InvoiceTemplateId, Product, TaxMode } from '../types/models';
import {
  calculateBalanceAndStatus,
  calculateInvoiceTotals,
  formatInvoiceNumber,
  fromPaise,
  resolveTaxMode,
  toPaise,
  type LineItemDraft,
} from '../utils/invoiceMath';
import { addDaysIso, formatMoney, getTodayIso, INDIAN_STATES } from '../utils/formatters';
import { generateDocId, isValidGstin } from '../utils/validation';

function makeEmptyLine(): LineItemDraft {
  return {
    id: generateDocId('ln'),
    description: '',
    hsnSac: '',
    quantity: 1,
    unitPricePaise: 0,
    discountPercent: 0,
    taxRatePercent: 18,
  };
}

export function InvoiceEditorPage() {
  const { id } = useParams();
  const isEdit = Boolean(id && id !== 'new');
  const navigate = useNavigate();
  const { business, subscription, usage, refreshWorkspace } = useAuth();
  const { showToast } = useToast();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [existingNumbers, setExistingNumbers] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [issueDate, setIssueDate] = useState(getTodayIso());
  const [dueDate, setDueDate] = useState(addDaysIso(14));
  const [status, setStatus] = useState<InvoiceStatus>('sent');
  const [taxMode, setTaxMode] = useState<TaxMode>('intra');
  const [amountPaidPaise, setAmountPaidPaise] = useState(0);

  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerState, setCustomerState] = useState('Maharashtra');
  const [customerGstin, setCustomerGstin] = useState('');

  const [lines, setLines] = useState<LineItemDraft[]>([makeEmptyLine()]);
  const [templateId, setTemplateId] = useState<InvoiceTemplateId>('modern');
  const [shippingCharges, setShippingCharges] = useState('0');
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [notes, setNotes] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [bankDetails, setBankDetails] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<'none' | 'weekly' | 'monthly' | 'quarterly' | 'yearly'>('none');
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      if (!business) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [custs, prods, invs] = await Promise.all([
          listCustomers(business.id, business.ownerId),
          listProducts(business.id, business.ownerId),
          listInvoices(business.id, business.ownerId),
        ]);
        setCustomers(custs);
        setProducts(prods);
        setExistingNumbers(
          invs.filter((i) => i.id !== id).map((i) => i.invoiceNumber.trim().toUpperCase())
        );

        if (isEdit && id) {
          const existing = await getInvoiceById(id);
          if (existing) {
            setInvoiceNumber(existing.invoiceNumber);
            setIssueDate(existing.issueDate);
            setDueDate(existing.dueDate);
            setStatus(existing.status);
            setTaxMode(existing.taxMode);
            setAmountPaidPaise(existing.amountPaidPaise);
            setCustomerId(existing.customerId || '');
            setCustomerName(existing.customerName);
            setCustomerEmail(existing.customerEmail || '');
            setCustomerPhone(existing.customerPhone || '');
            setCustomerAddress(existing.customerAddress || '');
            setCustomerState(existing.customerState || business.state || 'Maharashtra');
            setCustomerGstin(existing.customerGstin || '');
            setLines(
              existing.items.map((it) => ({
                id: it.id || generateDocId('ln'),
                productId: it.productId,
                description: it.description,
                hsnSac: it.hsnSac || '',
                quantity: it.quantity,
                unitPricePaise: it.unitPricePaise,
                discountPercent: it.discountPercent,
                taxRatePercent: it.taxRatePercent,
              }))
            );
            setTemplateId(existing.templateId || business.invoiceTemplate || 'modern');
            setShippingCharges(String(fromPaise(existing.shippingChargesPaise || 0)));
            setAdditionalCharges(String(fromPaise(existing.additionalChargesPaise || 0)));
            setNotes(existing.notes || '');
            setPaymentTerms(existing.paymentTerms || '');
            setBankDetails(existing.bankDetails || '');
            setRecurring(Boolean(existing.recurring));
            setRecurringFrequency(existing.recurringFrequency || 'none');
          }
        } else {
          setInvoiceNumber(formatInvoiceNumber(business.invoicePrefix, business.nextInvoiceSeq));
          setTemplateId(business.invoiceTemplate || 'modern');
          setPaymentTerms(business.paymentTerms || 'Payment due within 14 days of invoice date.');
          setBankDetails(
            [
              business.bankName ? `Bank: ${business.bankName}` : '',
              business.accountNumber ? `A/C: ${business.accountNumber}` : '',
              business.ifscCode ? `IFSC: ${business.ifscCode}` : '',
              business.upiId ? `UPI: ${business.upiId}` : '',
            ]
              .filter(Boolean)
              .join('\n')
          );
          setCustomerState(business.state || 'Maharashtra');
        }
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [business, id, isEdit]);

  const shippingChargesPaise = Math.max(0, toPaise(shippingCharges));
  const additionalChargesPaise = Math.max(0, toPaise(additionalCharges));
  const totals = useMemo(
    () =>
      calculateInvoiceTotals(lines, taxMode, {
        shippingChargesPaise,
        additionalChargesPaise,
      }),
    [lines, taxMode, shippingChargesPaise, additionalChargesPaise]
  );
  const isLocked = isEdit && (status === 'cancelled' || status === 'paid');
  const currency = business?.currency || 'INR';

  const handleSelectCustomer = (cid: string) => {
    setCustomerId(cid);
    const c = customers.find((item) => item.id === cid);
    if (!c) return;
    setCustomerName(c.name);
    setCustomerEmail(c.email);
    setCustomerPhone(c.phone);
    setCustomerAddress(c.billingAddress || '');
    const st = c.state || business?.state || 'Maharashtra';
    setCustomerState(st);
    setCustomerGstin(c.gstin || '');
    setTaxMode(resolveTaxMode(business?.state, st));
  };

  const handlePickProduct = (lineId: string, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    setLines((prev) =>
      prev.map((l) =>
        l.id === lineId
          ? {
              ...l,
              productId: prod.id,
              description: prod.name,
              hsnSac: prod.hsnSac || '',
              unitPricePaise: prod.sellingPricePaise,
              taxRatePercent: prod.taxRatePercent,
            }
          : l
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent, saveAs: InvoiceStatus) => {
    e.preventDefault();
    if (!business) return;
    setError('');

    const cleanNum = invoiceNumber.trim();
    if (!cleanNum) {
      setError('Invoice number is required.');
      return;
    }
    if (existingNumbers.includes(cleanNum.toUpperCase())) {
      setError(`Invoice number "${cleanNum}" already exists. Choose a unique number.`);
      return;
    }
    // Free open-access mode: allow unlimited invoices across all workspaces
    void subscription;
    void usage;
    if (!customerName.trim()) {
      setError('Customer name is required.');
      return;
    }
    if (customerGstin.trim() && !isValidGstin(customerGstin)) {
      setError('Customer GSTIN format appears invalid.');
      return;
    }
    const validLines = lines.filter((l) => l.description.trim());
    if (validLines.length === 0) {
      setError('Add at least one line item with a description.');
      return;
    }

    if (isLocked) {
      setError('Paid or cancelled invoices are locked to preserve accounting integrity.');
      return;
    }

    const computed = calculateInvoiceTotals(validLines, taxMode, {
      shippingChargesPaise,
      additionalChargesPaise,
    });
    const bal = calculateBalanceAndStatus(computed.grandTotalPaise, amountPaidPaise, dueDate, saveAs);

    setSaving(true);
    try {
      const savedId = await saveInvoice(
        {
          id: isEdit ? id : undefined,
          businessId: business.id,
          ownerId: business.ownerId,
          invoiceNumber: cleanNum,
          customerId,
          customerName: customerName.trim(),
          customerEmail,
          customerPhone,
          customerAddress,
          customerState,
          customerGstin: customerGstin.trim().toUpperCase(),
          issueDate,
          dueDate,
          status: bal.status,
          taxMode,
          items: computed.items,
          subtotalPaise: computed.subtotalPaise,
          discountPaise: computed.discountPaise,
          taxablePaise: computed.taxablePaise,
          cgstPaise: computed.cgstPaise,
          sgstPaise: computed.sgstPaise,
          igstPaise: computed.igstPaise,
          totalTaxPaise: computed.totalTaxPaise,
          shippingChargesPaise: computed.shippingChargesPaise,
          additionalChargesPaise: computed.additionalChargesPaise,
          grandTotalPaise: computed.grandTotalPaise,
          amountPaidPaise,
          balanceDuePaise: bal.balanceDuePaise,
          templateId,
          notes,
          paymentTerms,
          bankDetails,
          recurring,
          recurringFrequency: recurring ? recurringFrequency : 'none',
        },
        !isEdit ? { businessId: business.id, nextSeq: business.nextInvoiceSeq + 1 } : undefined
      );
      await refreshWorkspace();
      showToast(isEdit ? 'Invoice updated' : 'Invoice created', `${cleanNum} saved cleanly.`, 'success');
      navigate(`/app/invoices/${savedId}`);
    } catch {
      setError('Could not save invoice. Check your inputs and try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!business) {
    return (
      <AppShell title="New Invoice">
        <p className="text-sm text-[#718096]">Please complete onboarding before creating invoices.</p>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={isEdit ? `Edit ${invoiceNumber}` : 'Create Invoice'}
      subtitle="Decimal-safe integer-paise GST calculations"
      actions={
        <button
          type="button"
          onClick={() => navigate('/app/invoices')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-[#172437] dark:text-slate-200"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
      }
    >
      {loading ? (
        <div className="py-12 text-center text-sm text-[#718096]">Loading editor...</div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e, status)} className="space-y-6">
          {isLocked && (
            <div role="alert" className="rounded-lg border border-[#E8A23B]/40 bg-[#FEF6E8] dark:bg-[#E8A23B]/10 px-4 py-3 text-xs text-[#7D4F09] dark:text-[#F4C46A]">
              This invoice is <strong>{status}</strong> and locked to protect accounting integrity. Create a new invoice or record a refund on the Payments page instead.
            </div>
          )}
          {error && (
            <div role="alert" className="rounded-lg border border-[#E45858]/40 bg-[#E45858]/10 px-4 py-3 text-sm text-[#C53030] dark:text-[#FCA5A5]">
              {error}
            </div>
          )}

          {/* Metadata & Customer */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4">
              <h2 className="text-sm font-bold text-[#14243A] dark:text-white">Invoice Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inv-no" className="block text-xs font-semibold mb-1">Invoice Number</label>
                  <input
                    id="inv-no"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="inv-taxmode" className="block text-xs font-semibold mb-1">Tax Mode</label>
                  <select
                    id="inv-taxmode"
                    value={taxMode}
                    onChange={(e) => setTaxMode(e.target.value as TaxMode)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                  >
                    <option value="intra">Intra-state (CGST + SGST)</option>
                    <option value="inter">Inter-state (IGST)</option>
                    <option value="none">No GST / Exempt</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="inv-issue" className="block text-xs font-semibold mb-1">Issue Date</label>
                  <input
                    id="inv-issue"
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="inv-due" className="block text-xs font-semibold mb-1">Due Date</label>
                  <input
                    id="inv-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={recurring}
                    onChange={(e) => {
                      setRecurring(e.target.checked);
                      if (e.target.checked && recurringFrequency === 'none') setRecurringFrequency('monthly');
                    }}
                  />
                  Mark as recurring invoice
                </label>
                {recurring && (
                  <select
                    value={recurringFrequency}
                    onChange={(e) => setRecurringFrequency(e.target.value as typeof recurringFrequency)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1 text-xs"
                  >
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                )}
              </div>
              <div>
                <label htmlFor="inv-template" className="block text-xs font-semibold mb-1">PDF Template</label>
                <select
                  id="inv-template"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value as InvoiceTemplateId)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                >
                  <option value="modern">Modern</option>
                  <option value="minimal">Minimal</option>
                  <option value="corporate">Corporate</option>
                  <option value="gst_detailed">GST Detailed (HSN/SAC)</option>
                  <option value="freelancer">Freelancer</option>
                </select>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#14243A] dark:text-white">Bill To</h2>
                {customers.length > 0 && (
                  <select
                    value={customerId}
                    onChange={(e) => handleSelectCustomer(e.target.value)}
                    aria-label="Pick saved customer"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1.5 text-xs max-w-[200px]"
                  >
                    <option value="">Select saved customer...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer or company name *"
                  aria-label="Customer name"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm sm:col-span-2"
                />
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email address"
                  aria-label="Customer email"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                />
                <input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone number"
                  aria-label="Customer phone"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                />
                <select
                  value={customerState}
                  onChange={(e) => {
                    setCustomerState(e.target.value);
                    setTaxMode(resolveTaxMode(business.state, e.target.value));
                  }}
                  aria-label="Customer state"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <input
                  value={customerGstin}
                  onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                  placeholder="GSTIN (optional)"
                  maxLength={15}
                  aria-label="Customer GSTIN"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm font-mono uppercase"
                />
                <input
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Billing address"
                  aria-label="Customer billing address"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm sm:col-span-2"
                />
              </div>
            </section>
          </div>

          {/* Line Items */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-[#14243A] dark:text-white">Line Items</h2>
              <button
                type="button"
                onClick={() => setLines((prev) => [...prev, makeEmptyLine()])}
                disabled={lines.length >= 50}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[780px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-[#718096]">
                    <th className="py-2 pr-2 font-semibold w-[28%]">Item / Description</th>
                    <th className="py-2 px-2 font-semibold w-[11%]">HSN / SAC</th>
                    <th className="py-2 px-2 font-semibold w-[9%] text-right">Qty</th>
                    <th className="py-2 px-2 font-semibold w-[14%] text-right">Unit Price</th>
                    <th className="py-2 px-2 font-semibold w-[9%] text-right">Disc %</th>
                    <th className="py-2 px-2 font-semibold w-[9%] text-right">GST %</th>
                    <th className="py-2 px-2 font-semibold w-[15%] text-right">Total</th>
                    <th className="py-2 pl-2 w-[5%]" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {lines.map((line, idx) => {
                    const calc = totals.items[idx];
                    return (
                      <tr key={line.id}>
                        <td className="py-2.5 pr-2 space-y-1.5">
                          {products.length > 0 && (
                            <select
                              value={line.productId || ''}
                              onChange={(e) => handlePickProduct(line.id, e.target.value)}
                              aria-label={`Select catalog item for row ${idx + 1}`}
                              className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-2 py-1 text-xs"
                            >
                              <option value="">Custom item or pick from catalog...</option>
                              {products.filter((p) => p.active).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({formatMoney(p.sellingPricePaise, currency)})
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            value={line.description}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, description: e.target.value } : l))
                              )
                            }
                            placeholder="Description of product or service"
                            aria-label={`Description row ${idx + 1}`}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-1.5 text-sm"
                          />
                        </td>
                        <td className="py-2.5 px-2 align-top">
                          <input
                            value={line.hsnSac || ''}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, hsnSac: e.target.value.toUpperCase() } : l))
                              )
                            }
                            placeholder="998314"
                            aria-label={`HSN or SAC code row ${idx + 1}`}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2 py-1.5 text-xs font-mono uppercase"
                          />
                        </td>
                        <td className="py-2.5 px-2 align-top">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={line.quantity}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, quantity: Number.isFinite(n) ? n : 0 } : l))
                              );
                            }}
                            aria-label={`Quantity row ${idx + 1}`}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2 py-1.5 text-sm text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-2 align-top">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={fromPaise(line.unitPricePaise)}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, unitPricePaise: toPaise(e.target.value) } : l))
                              )
                            }
                            aria-label={`Unit price row ${idx + 1}`}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2 py-1.5 text-sm text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-2 align-top">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.1"
                            value={line.discountPercent}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, discountPercent: Number(e.target.value) } : l))
                              )
                            }
                            aria-label={`Discount percent row ${idx + 1}`}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2 py-1.5 text-sm text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-2 align-top">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.1"
                            disabled={taxMode === 'none'}
                            value={taxMode === 'none' ? 0 : line.taxRatePercent}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, taxRatePercent: Number(e.target.value) } : l))
                              )
                            }
                            aria-label={`GST percent row ${idx + 1}`}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2 py-1.5 text-sm text-right font-mono tabular-nums disabled:opacity-50"
                          />
                        </td>
                        <td className="py-2.5 px-2 align-top text-right font-mono tabular-nums font-semibold pt-4">
                          {formatMoney(calc?.lineTotalPaise || 0, currency)}
                        </td>
                        <td className="py-2.5 pl-2 align-top pt-3.5">
                          <button
                            type="button"
                            disabled={lines.length === 1}
                            onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                            aria-label={`Remove row ${idx + 1}`}
                            className="p-1 text-[#718096] hover:text-[#E45858] disabled:opacity-30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Summary & Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4">
              <div>
                <label htmlFor="inv-notes" className="block text-xs font-semibold mb-1">Notes</label>
                <textarea
                  id="inv-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Thank you for your business."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="inv-terms" className="block text-xs font-semibold mb-1">Payment Terms</label>
                <input
                  id="inv-terms"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="inv-bank" className="block text-xs font-semibold mb-1">Bank / UPI Details</label>
                <textarea
                  id="inv-bank"
                  rows={3}
                  value={bankDetails}
                  onChange={(e) => setBankDetails(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-xs font-mono"
                />
              </div>
            </section>

            <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#718096]">Subtotal</span>
                <span className="font-mono tabular-nums">{formatMoney(totals.subtotalPaise, currency)}</span>
              </div>
              {totals.discountPaise > 0 && (
                <div className="flex justify-between text-[#12A878]">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">-{formatMoney(totals.discountPaise, currency)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#718096]">Taxable value</span>
                <span className="font-mono tabular-nums">{formatMoney(totals.taxablePaise, currency)}</span>
              </div>
              {taxMode === 'intra' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#718096]">CGST</span>
                    <span className="font-mono tabular-nums">{formatMoney(totals.cgstPaise, currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#718096]">SGST</span>
                    <span className="font-mono tabular-nums">{formatMoney(totals.sgstPaise, currency)}</span>
                  </div>
                </>
              )}
              {taxMode === 'inter' && (
                <div className="flex justify-between">
                  <span className="text-[#718096]">IGST</span>
                  <span className="font-mono tabular-nums">{formatMoney(totals.igstPaise, currency)}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="inv-shipping" className="text-[#718096]">Shipping Charges</label>
                <input
                  id="inv-shipping"
                  type="number"
                  min="0"
                  step="0.01"
                  value={shippingCharges}
                  onChange={(e) => setShippingCharges(e.target.value)}
                  className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1 text-right text-xs font-mono tabular-nums"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="inv-additional" className="text-[#718096]">Additional Charges</label>
                <input
                  id="inv-additional"
                  type="number"
                  min="0"
                  step="0.01"
                  value={additionalCharges}
                  onChange={(e) => setAdditionalCharges(e.target.value)}
                  className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1 text-right text-xs font-mono tabular-nums"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between text-base font-bold text-[#14243A] dark:text-white">
                <span>Grand Total</span>
                <span className="font-mono tabular-nums">{formatMoney(totals.grandTotalPaise, currency)}</span>
              </div>

              <div className="pt-4 flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={saving || isLocked}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isEdit ? 'Save changes' : 'Save & Mark Sent'}
                </button>
                <button
                  type="button"
                  disabled={saving || isLocked}
                  onClick={(e) => void handleSubmit(e, 'draft')}
                  className="w-full py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-[#172437] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                >
                  Save as Draft
                </button>
              </div>
            </section>
          </div>
        </form>
      )}
    </AppShell>
  );
}
