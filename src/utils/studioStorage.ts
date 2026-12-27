import type { CurrencyCode, InvoiceStatus, TaxMode } from '../types/models';
import { calculateInvoiceTotals, toPaise, type InvoiceTotals } from './invoiceMath';

export const STUDIO_STORAGE_KEY = 'billmate_own_studio_v1';
export const STUDIO_CHANGE_EVENT = 'billmate-studio-updated';

export type InvoiceTemplate = 'classic' | 'modern' | 'minimal';

export const INVOICE_ACCENT_PALETTE = [
  { id: 'navy', label: 'Navy', hex: '#14243A' },
  { id: 'emerald', label: 'Emerald', hex: '#12A878' },
  { id: 'slate', label: 'Slate', hex: '#334155' },
  { id: 'indigo', label: 'Indigo', hex: '#3730A3' },
  { id: 'burgundy', label: 'Burgundy', hex: '#881337' },
] as const;

export interface StudioCompany {
  name: string;
  businessIdea: string;
  businessType: string;
  ownerName: string;
  email: string;
  phone: string;
  gstin: string;
  address: string;
  state: string;
  currency: CurrencyCode;
  invoicePrefix: string;
  upiId: string;
  bankDetails: string;
  invoiceColor?: string;
  invoiceTemplate?: InvoiceTemplate;
  monthlyGoalPaise?: number;
}

export interface StudioCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  gstin: string;
  state: string;
  address: string;
  notes: string;
  createdAt: string;
}

export interface StudioProduct {
  id: string;
  name: string;
  sku: string;
  unit: string;
  unitPrice: string;
  taxRatePercent: number;
  description: string;
  createdAt: string;
}

export interface StudioBillItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: string; // Decimal string as entered by user
  discountPercent: number;
  taxRatePercent: number;
}

export interface StudioBill {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  customerGstin: string;
  customerState: string;
  issueDate: string;
  dueDate: string;
  status: Exclude<InvoiceStatus, 'cancelled'>;
  taxMode: TaxMode;
  amountPaidPaise: number;
  items: StudioBillItem[];
  notes: string;
  paymentTerms: string;
  totals: InvoiceTotals;
  balanceDuePaise: number;
  createdAt: string;
}

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'converted';

export interface StudioQuote {
  id: string;
  quoteNumber: string;
  customerName: string;
  customerEmail: string;
  customerGstin: string;
  customerState: string;
  issueDate: string;
  validUntil: string;
  status: QuoteStatus;
  taxMode: TaxMode;
  items: StudioBillItem[];
  notes: string;
  totals: InvoiceTotals;
  convertedBillId?: string;
  createdAt: string;
}

export interface StudioExpense {
  id: string;
  title: string;
  category: string;
  vendor: string;
  amountPaise: number;
  date: string;
}

export type RecurringFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface StudioPayment {
  id: string;
  billId: string;
  invoiceNumber: string;
  customerName: string;
  amountPaise: number;
  method: 'upi' | 'bank_transfer' | 'cash' | 'card' | 'cheque';
  reference: string;
  date: string;
  notes: string;
  createdAt: string;
}

export interface StudioRecurringTemplate {
  id: string;
  title: string;
  customerName: string;
  customerEmail: string;
  customerGstin: string;
  customerState: string;
  frequency: RecurringFrequency;
  nextDueDate: string;
  taxMode: TaxMode;
  items: StudioBillItem[];
  notes: string;
  active: boolean;
  lastGeneratedAt?: string;
  generatedCount: number;
  createdAt: string;
}

export interface StudioState {
  company: StudioCompany | null;
  bills: StudioBill[];
  expenses: StudioExpense[];
  customers: StudioCustomer[];
  products: StudioProduct[];
  quotes: StudioQuote[];
  payments: StudioPayment[];
  recurring: StudioRecurringTemplate[];
}

export const EMPTY_STUDIO_STATE: StudioState = {
  company: null,
  bills: [],
  expenses: [],
  customers: [],
  products: [],
  quotes: [],
  payments: [],
  recurring: [],
};

export function createEmptyCompany(): StudioCompany {
  return {
    name: '',
    businessIdea: '',
    businessType: '',
    ownerName: '',
    email: '',
    phone: '',
    gstin: '',
    address: '',
    state: 'Maharashtra',
    currency: 'INR',
    invoicePrefix: 'INV',
    upiId: '',
    bankDetails: '',
    invoiceColor: '#14243A',
    invoiceTemplate: 'classic',
    monthlyGoalPaise: 0,
  };
}

export function createEmptyBillItem(): StudioBillItem {
  return {
    id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    description: '',
    quantity: 1,
    unitPrice: '',
    discountPercent: 0,
    taxRatePercent: 18,
  };
}

export function computeStudioBillTotals(
  items: StudioBillItem[],
  taxMode: TaxMode,
  amountPaidPaise: number,
  status: Exclude<InvoiceStatus, 'cancelled'>
): { totals: InvoiceTotals; balanceDuePaise: number; resolvedStatus: Exclude<InvoiceStatus, 'cancelled'> } {
  const totals = calculateInvoiceTotals(
    items.map((item) => ({
      id: item.id,
      description: item.description.trim() || 'Item',
      quantity: Math.max(0, Number(item.quantity) || 0),
      unitPricePaise: toPaise(item.unitPrice),
      discountPercent: Math.min(100, Math.max(0, Number(item.discountPercent) || 0)),
      taxRatePercent: Math.min(100, Math.max(0, Number(item.taxRatePercent) || 0)),
    })),
    taxMode
  );

  const safePaid =
    status === 'paid'
      ? totals.grandTotalPaise
      : status === 'draft'
      ? 0
      : Math.min(totals.grandTotalPaise, Math.max(0, Math.round(amountPaidPaise)));
  const balanceDuePaise = Math.max(0, totals.grandTotalPaise - safePaid);
  let resolvedStatus: Exclude<InvoiceStatus, 'cancelled'> = status;
  if (totals.grandTotalPaise > 0 && balanceDuePaise === 0) {
    resolvedStatus = 'paid';
  } else if (safePaid > 0 && balanceDuePaise > 0 && status !== 'overdue') {
    resolvedStatus = 'partially_paid';
  }
  return { totals, balanceDuePaise, resolvedStatus };
}

function normalizeStudioState(raw: unknown): StudioState | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<StudioState>;
  const company =
    parsed.company && typeof parsed.company === 'object' && typeof (parsed.company as StudioCompany).name === 'string'
      ? {
          ...createEmptyCompany(),
          ...(parsed.company as StudioCompany),
        }
      : null;

  return {
    company,
    bills: Array.isArray(parsed.bills) ? parsed.bills : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    customers: Array.isArray(parsed.customers) ? parsed.customers : [],
    products: Array.isArray(parsed.products) ? parsed.products : [],
    quotes: Array.isArray(parsed.quotes) ? parsed.quotes : [],
    payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    recurring: Array.isArray(parsed.recurring) ? parsed.recurring : [],
  };
}

export function parseStudioBackupJson(raw: string): StudioState | null {
  try {
    const parsed = JSON.parse(raw);
    return normalizeStudioState(parsed);
  } catch {
    return null;
  }
}

export function loadStudioState(): StudioState {
  if (typeof window === 'undefined') return EMPTY_STUDIO_STATE;
  try {
    const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
    if (!raw) return EMPTY_STUDIO_STATE;
    return normalizeStudioState(JSON.parse(raw)) || EMPTY_STUDIO_STATE;
  } catch {
    return EMPTY_STUDIO_STATE;
  }
}

export function saveStudioState(state: StudioState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(STUDIO_CHANGE_EVENT, { detail: state }));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function clearStudioState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STUDIO_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(STUDIO_CHANGE_EVENT, { detail: EMPTY_STUDIO_STATE }));
  } catch {
    // Ignore storage errors
  }
}

export function convertQuoteToBill(quote: StudioQuote, invoiceNumber: string): StudioBill {
  const issueDate = new Date().toISOString().slice(0, 10);
  const due = new Date();
  due.setDate(due.getDate() + 14);
  const dueDate = due.toISOString().slice(0, 10);
  const { totals, balanceDuePaise } = computeStudioBillTotals(quote.items, quote.taxMode, 0, 'sent');
  return {
    id: `bill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    invoiceNumber,
    customerName: quote.customerName,
    customerEmail: quote.customerEmail,
    customerGstin: quote.customerGstin,
    customerState: quote.customerState,
    issueDate,
    dueDate,
    status: 'sent',
    taxMode: quote.taxMode,
    amountPaidPaise: 0,
    items: quote.items.map((item) => ({ ...item, id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}` })),
    notes: quote.notes,
    paymentTerms: 'Payment due within 14 days.',
    totals,
    balanceDuePaise,
    createdAt: new Date().toISOString(),
  };
}

export interface StudioAnalytics {
  totalBilledPaise: number;
  collectedPaise: number;
  outstandingPaise: number;
  overduePaise: number;
  totalExpensesPaise: number;
  netCashFlowPaise: number;
  collectionRate: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  paidCount: number;
  unpaidCount: number;
  draftCount: number;
  overdueCount: number;
  bucket1to15: number;
  bucket16to30: number;
  bucket30Plus: number;
  monthlySeries: Array<{ label: string; billed: number; collected: number; expenses: number }>;
  statusBreakdown: Array<{ name: string; value: number; color: string }>;
  topCustomers: Array<{ name: string; totalPaise: number; paidPaise: number; count: number }>;
}

export function computeStudioAnalytics(
  bills: StudioBill[],
  expenses: StudioExpense[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): StudioAnalytics {
  const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();

  let totalBilledPaise = 0;
  let collectedPaise = 0;
  let outstandingPaise = 0;
  let overduePaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let totalTaxPaise = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  let draftCount = 0;
  let overdueCount = 0;
  let bucket1to15 = 0;
  let bucket16to30 = 0;
  let bucket30Plus = 0;

  const statusCounts = {
    paid: 0,
    sent: 0,
    partially_paid: 0,
    overdue: 0,
    draft: 0,
  };

  const monthMap = new Map<string, { label: string; billed: number; collected: number; expenses: number }>();
  const customerMap = new Map<string, { name: string; totalPaise: number; paidPaise: number; count: number }>();

  for (const bill of bills) {
    const monthKey = (bill.issueDate || todayIso).slice(0, 7);
    const mEntry = monthMap.get(monthKey) || { label: monthKey, billed: 0, collected: 0, expenses: 0 };

    const isPastDue =
      bill.status !== 'draft' &&
      bill.balanceDuePaise > 0 &&
      (bill.status === 'overdue' || (bill.dueDate && bill.dueDate < todayIso));

    if (bill.status === 'draft') {
      draftCount += 1;
      statusCounts.draft += 1;
    } else {
      totalBilledPaise += bill.totals.grandTotalPaise;
      const paid = Math.max(0, bill.totals.grandTotalPaise - bill.balanceDuePaise);
      collectedPaise += paid;
      outstandingPaise += bill.balanceDuePaise;
      cgstPaise += bill.totals.cgstPaise;
      sgstPaise += bill.totals.sgstPaise;
      igstPaise += bill.totals.igstPaise;
      totalTaxPaise += bill.totals.totalTaxPaise;

      mEntry.billed += Math.round(bill.totals.grandTotalPaise) / 100;
      mEntry.collected += Math.round(paid) / 100;
      monthMap.set(monthKey, mEntry);

      const custKey = bill.customerName.trim().toLowerCase() || 'unnamed';
      const custEntry = customerMap.get(custKey) || {
        name: bill.customerName.trim() || 'Unnamed customer',
        totalPaise: 0,
        paidPaise: 0,
        count: 0,
      };
      custEntry.totalPaise += bill.totals.grandTotalPaise;
      custEntry.paidPaise += paid;
      custEntry.count += 1;
      customerMap.set(custKey, custEntry);

      if (bill.balanceDuePaise === 0 && bill.totals.grandTotalPaise >= 0) {
        paidCount += 1;
        statusCounts.paid += 1;
      } else if (isPastDue) {
        unpaidCount += 1;
        overdueCount += 1;
        overduePaise += bill.balanceDuePaise;
        statusCounts.overdue += 1;

        const dueMs = new Date(`${bill.dueDate || todayIso}T00:00:00Z`).getTime();
        const days = Math.max(1, Math.floor((todayMs - dueMs) / 86400000));
        if (days <= 15) bucket1to15 += bill.balanceDuePaise;
        else if (days <= 30) bucket16to30 += bill.balanceDuePaise;
        else bucket30Plus += bill.balanceDuePaise;
      } else if (paid > 0) {
        unpaidCount += 1;
        statusCounts.partially_paid += 1;
      } else {
        unpaidCount += 1;
        statusCounts.sent += 1;
      }
    }
  }

  let totalExpensesPaise = 0;
  for (const exp of expenses) {
    totalExpensesPaise += exp.amountPaise;
    const monthKey = (exp.date || todayIso).slice(0, 7);
    const mEntry = monthMap.get(monthKey) || { label: monthKey, billed: 0, collected: 0, expenses: 0 };
    mEntry.expenses += Math.round(exp.amountPaise) / 100;
    monthMap.set(monthKey, mEntry);
  }

  const netCashFlowPaise = collectedPaise - totalExpensesPaise;
  const collectionRate =
    totalBilledPaise > 0 ? Math.min(100, Math.round((collectedPaise / totalBilledPaise) * 100)) : 0;

  const monthlySeries = Array.from(monthMap.values())
    .sort((a, b) => a.label.localeCompare(b.label))
    .slice(-12);

  const statusBreakdown = [
    { name: 'Paid', value: statusCounts.paid, color: '#12A878' },
    { name: 'Sent', value: statusCounts.sent, color: '#2563EB' },
    { name: 'Partial', value: statusCounts.partially_paid, color: '#E8A23B' },
    { name: 'Overdue', value: statusCounts.overdue, color: '#E45858' },
    { name: 'Draft', value: statusCounts.draft, color: '#94A3B8' },
  ].filter((entry) => entry.value > 0);

  const topCustomers = Array.from(customerMap.values())
    .sort((a, b) => b.totalPaise - a.totalPaise)
    .slice(0, 5);

  return {
    totalBilledPaise,
    collectedPaise,
    outstandingPaise,
    overduePaise,
    totalExpensesPaise,
    netCashFlowPaise,
    collectionRate,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalTaxPaise,
    paidCount,
    unpaidCount,
    draftCount,
    overdueCount,
    bucket1to15,
    bucket16to30,
    bucket30Plus,
    monthlySeries,
    statusBreakdown,
    topCustomers,
  };
}

export function exportStudioCsv(bills: StudioBill[], companyName: string): void {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const headers = [
    'Invoice #',
    'Customer',
    'Issue Date',
    'Due Date',
    'Status',
    'Tax Mode',
    'Subtotal',
    'Discount',
    'Taxable',
    'CGST',
    'SGST',
    'IGST',
    'Grand Total',
    'Balance Due',
  ];
  const rows = bills.map((b) => [
    b.invoiceNumber,
    b.customerName,
    b.issueDate,
    b.dueDate,
    b.status,
    b.taxMode,
    (b.totals.subtotalPaise / 100).toFixed(2),
    (b.totals.discountPaise / 100).toFixed(2),
    (b.totals.taxablePaise / 100).toFixed(2),
    (b.totals.cgstPaise / 100).toFixed(2),
    (b.totals.sgstPaise / 100).toFixed(2),
    (b.totals.igstPaise / 100).toFixed(2),
    (b.totals.grandTotalPaise / 100).toFixed(2),
    (b.balanceDuePaise / 100).toFixed(2),
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (companyName || 'billmate-studio').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `${safeName}-bills.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportStudioJson(state: StudioState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (state.company?.name || 'billmate-studio').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `${safeName}-workspace.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Advances an ISO date string (YYYY-MM-DD) safely by one recurring interval.
 */
export function advanceRecurringDate(iso: string, frequency: RecurringFrequency): string {
  const base = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00Z`) : new Date();
  if (frequency === 'weekly') {
    base.setUTCDate(base.getUTCDate() + 7);
  } else if (frequency === 'monthly') {
    base.setUTCMonth(base.getUTCMonth() + 1);
  } else if (frequency === 'quarterly') {
    base.setUTCMonth(base.getUTCMonth() + 3);
  } else {
    base.setUTCFullYear(base.getUTCFullYear() + 1);
  }
  return base.toISOString().slice(0, 10);
}

/**
 * Generates a real GST bill from a saved recurring template.
 */
export function generateBillFromRecurring(
  template: StudioRecurringTemplate,
  invoiceNumber: string
): StudioBill {
  const issueDate = template.nextDueDate || new Date().toISOString().slice(0, 10);
  const due = new Date(`${issueDate}T00:00:00Z`);
  due.setUTCDate(due.getUTCDate() + 14);
  const dueDate = due.toISOString().slice(0, 10);
  const { totals, balanceDuePaise } = computeStudioBillTotals(template.items, template.taxMode, 0, 'sent');
  return {
    id: `bill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    invoiceNumber,
    customerName: template.customerName,
    customerEmail: template.customerEmail,
    customerGstin: template.customerGstin,
    customerState: template.customerState,
    issueDate,
    dueDate,
    status: 'sent',
    taxMode: template.taxMode,
    amountPaidPaise: 0,
    items: template.items.map((item) => ({
      ...item,
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    })),
    notes: template.notes || `Recurring: ${template.title}`,
    paymentTerms: 'Payment due within 14 days.',
    totals,
    balanceDuePaise,
    createdAt: new Date().toISOString(),
  };
}

export interface StudioGstSlabRow {
  ratePercent: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  itemCount: number;
}

export interface StudioReports {
  invoicedRevenuePaise: number;
  taxableSalesPaise: number;
  outputGstPaise: number;
  collectedPaise: number;
  outstandingPaise: number;
  totalExpensesPaise: number;
  netProfitPaise: number; // collected - expenses
  accrualProfitPaise: number; // taxableSales - expenses
  profitMarginPercent: number;
  slabBreakdown: StudioGstSlabRow[];
  monthlyLedger: Array<{
    month: string;
    invoicedPaise: number;
    collectedPaise: number;
    gstPaise: number;
    expensesPaise: number;
    netPaise: number;
  }>;
  paymentsByMethod: Array<{ method: string; amountPaise: number; count: number }>;
}

export function computeStudioReports(
  bills: StudioBill[],
  expenses: StudioExpense[],
  payments: StudioPayment[]
): StudioReports {
  let invoicedRevenuePaise = 0;
  let taxableSalesPaise = 0;
  let outputGstPaise = 0;
  let collectedPaise = 0;
  let outstandingPaise = 0;

  const slabMap = new Map<number, StudioGstSlabRow>();
  const monthMap = new Map<
    string,
    { month: string; invoicedPaise: number; collectedPaise: number; gstPaise: number; expensesPaise: number; netPaise: number }
  >();

  const ensureMonth = (month: string) => {
    const existing = monthMap.get(month);
    if (existing) return existing;
    const row = { month, invoicedPaise: 0, collectedPaise: 0, gstPaise: 0, expensesPaise: 0, netPaise: 0 };
    monthMap.set(month, row);
    return row;
  };

  for (const bill of bills) {
    if (bill.status === 'draft') continue;
    invoicedRevenuePaise += bill.totals.grandTotalPaise;
    taxableSalesPaise += bill.totals.taxablePaise;
    outputGstPaise += bill.totals.totalTaxPaise;
    const paid = Math.max(0, bill.totals.grandTotalPaise - bill.balanceDuePaise);
    collectedPaise += paid;
    outstandingPaise += bill.balanceDuePaise;

    const m = ensureMonth((bill.issueDate || new Date().toISOString().slice(0, 10)).slice(0, 7));
    m.invoicedPaise += bill.totals.grandTotalPaise;
    m.collectedPaise += paid;
    m.gstPaise += bill.totals.totalTaxPaise;

    for (const item of bill.totals.items) {
      const rate = bill.taxMode === 'none' ? 0 : item.taxRatePercent;
      const cur = slabMap.get(rate) || {
        ratePercent: rate,
        taxablePaise: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalTaxPaise: 0,
        itemCount: 0,
      };
      cur.taxablePaise += item.lineTaxablePaise;
      cur.totalTaxPaise += item.lineTaxPaise;
      cur.itemCount += 1;
      if (bill.taxMode === 'intra') {
        const sgst = Math.floor(item.lineTaxPaise / 2);
        cur.sgstPaise += sgst;
        cur.cgstPaise += item.lineTaxPaise - sgst;
      } else if (bill.taxMode === 'inter') {
        cur.igstPaise += item.lineTaxPaise;
      }
      slabMap.set(rate, cur);
    }
  }

  let totalExpensesPaise = 0;
  for (const exp of expenses) {
    totalExpensesPaise += exp.amountPaise;
    const m = ensureMonth((exp.date || new Date().toISOString().slice(0, 7)).slice(0, 7));
    m.expensesPaise += exp.amountPaise;
  }

  const monthlyLedger = Array.from(monthMap.values())
    .map((row) => ({ ...row, netPaise: row.collectedPaise - row.expensesPaise }))
    .sort((a, b) => b.month.localeCompare(a.month));

  const slabBreakdown = Array.from(slabMap.values()).sort((a, b) => a.ratePercent - b.ratePercent);

  const methodMap = new Map<string, { method: string; amountPaise: number; count: number }>();
  for (const p of payments) {
    const key = p.method;
    const cur = methodMap.get(key) || { method: key, amountPaise: 0, count: 0 };
    cur.amountPaise += p.amountPaise;
    cur.count += 1;
    methodMap.set(key, cur);
  }
  const paymentsByMethod = Array.from(methodMap.values()).sort((a, b) => b.amountPaise - a.amountPaise);

  const netProfitPaise = collectedPaise - totalExpensesPaise;
  const accrualProfitPaise = taxableSalesPaise - totalExpensesPaise;
  const profitMarginPercent =
    collectedPaise > 0 ? Math.round((netProfitPaise / collectedPaise) * 100) : 0;

  return {
    invoicedRevenuePaise,
    taxableSalesPaise,
    outputGstPaise,
    collectedPaise,
    outstandingPaise,
    totalExpensesPaise,
    netProfitPaise,
    accrualProfitPaise,
    profitMarginPercent,
    slabBreakdown,
    monthlyLedger,
    paymentsByMethod,
  };
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportStudioGstCsv(bills: StudioBill[], companyName: string): void {
  const safeName = (companyName || 'billmate-studio').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const rows: Array<Array<string | number>> = [];
  for (const b of bills) {
    if (b.status === 'draft') continue;
    rows.push([
      b.invoiceNumber,
      b.issueDate,
      b.customerName,
      b.customerGstin || 'URD',
      b.customerState,
      b.taxMode === 'intra' ? 'Intra (CGST+SGST)' : b.taxMode === 'inter' ? 'Inter (IGST)' : 'Exempt',
      (b.totals.taxablePaise / 100).toFixed(2),
      (b.totals.cgstPaise / 100).toFixed(2),
      (b.totals.sgstPaise / 100).toFixed(2),
      (b.totals.igstPaise / 100).toFixed(2),
      (b.totals.totalTaxPaise / 100).toFixed(2),
      (b.totals.grandTotalPaise / 100).toFixed(2),
    ]);
  }
  downloadCsv(
    `${safeName}-gstr1-summary.csv`,
    ['Invoice #', 'Date', 'Customer', 'Customer GSTIN', 'Place of Supply', 'Supply Type', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Tax', 'Invoice Value'],
    rows
  );
}

export function exportStudioPaymentsCsv(payments: StudioPayment[], companyName: string): void {
  const safeName = (companyName || 'billmate-studio').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  downloadCsv(
    `${safeName}-payments.csv`,
    ['Date', 'Invoice #', 'Customer', 'Method', 'Reference', 'Amount', 'Notes'],
    payments.map((p) => [
      p.date,
      p.invoiceNumber,
      p.customerName,
      p.method.replace(/_/g, ' ').toUpperCase(),
      p.reference,
      (p.amountPaise / 100).toFixed(2),
      p.notes,
    ])
  );
}

export function exportCustomerLedgerCsv(
  customers: StudioCustomer[],
  bills: StudioBill[],
  companyName: string
): void {
  const safeName = (companyName || 'billmate-studio').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const map = new Map<string, { name: string; gstin: string; state: string; billed: number; paid: number; count: number }>();
  for (const c of customers) {
    map.set(c.name.trim().toLowerCase(), { name: c.name, gstin: c.gstin, state: c.state, billed: 0, paid: 0, count: 0 });
  }
  for (const b of bills) {
    if (b.status === 'draft') continue;
    const k = b.customerName.trim().toLowerCase();
    const cur = map.get(k) || { name: b.customerName, gstin: b.customerGstin, state: b.customerState, billed: 0, paid: 0, count: 0 };
    cur.billed += b.totals.grandTotalPaise;
    cur.paid += Math.max(0, b.totals.grandTotalPaise - b.balanceDuePaise);
    cur.count += 1;
    map.set(k, cur);
  }
  downloadCsv(
    `${safeName}-customer-ledger.csv`,
    ['Customer', 'GSTIN', 'State', 'Bills', 'Total Billed', 'Total Paid', 'Balance Due'],
    Array.from(map.values()).map((r) => [
      r.name,
      r.gstin || '',
      r.state,
      r.count,
      (r.billed / 100).toFixed(2),
      (r.paid / 100).toFixed(2),
      (Math.max(0, r.billed - r.paid) / 100).toFixed(2),
    ])
  );
}
