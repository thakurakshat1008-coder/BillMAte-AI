/**
 * Pure, deterministic business analytics, Indian FY date filters, GST HSN/SAC
 * summaries, calculated business insights, duplicate bill detection, and
 * stock adjustment guards for BillMate AI.
 */
import type { Expense, Invoice, PaymentRecord, Product } from '../types/models';
import { formatCompactNumber, getTodayIso } from './formatters';

export type DateRangePreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'this_fy'
  | 'all'
  | 'custom';

export interface DateBounds {
  startIso: string;
  endIso: string;
  label: string;
}

export function resolveDateBounds(
  preset: DateRangePreset,
  customStart = '',
  customEnd = '',
  todayIso: string = getTodayIso()
): DateBounds {
  const [yStr, mStr] = todayIso.split('-');
  const year = Number(yStr);
  const month = Number(mStr); // 1-12
  const pad = (n: number) => String(n).padStart(2, '0');
  const lastDayOf = (y: number, m1: number) => new Date(Date.UTC(y, m1, 0)).getUTCDate();

  switch (preset) {
    case 'today':
      return { startIso: todayIso, endIso: todayIso, label: 'Today' };
    case 'this_week': {
      const dt = new Date(`${todayIso}T00:00:00Z`);
      const dow = dt.getUTCDay(); // 0=Sun
      const diffToMon = dow === 0 ? 6 : dow - 1;
      dt.setUTCDate(dt.getUTCDate() - diffToMon);
      return { startIso: dt.toISOString().slice(0, 10), endIso: todayIso, label: 'This week' };
    }
    case 'this_month':
      return {
        startIso: `${year}-${pad(month)}-01`,
        endIso: `${year}-${pad(month)}-${pad(lastDayOf(year, month))}`,
        label: 'This month',
      };
    case 'last_month': {
      const prevYear = month === 1 ? year - 1 : year;
      const prevMonth = month === 1 ? 12 : month - 1;
      return {
        startIso: `${prevYear}-${pad(prevMonth)}-01`,
        endIso: `${prevYear}-${pad(prevMonth)}-${pad(lastDayOf(prevYear, prevMonth))}`,
        label: 'Last month',
      };
    }
    case 'last_3_months': {
      const dt = new Date(`${todayIso}T00:00:00Z`);
      dt.setUTCDate(dt.getUTCDate() - 89);
      return { startIso: dt.toISOString().slice(0, 10), endIso: todayIso, label: 'Last 3 months' };
    }
    case 'this_fy': {
      // Indian Financial Year: April 1 to March 31
      const fyStartYear = month >= 4 ? year : year - 1;
      return {
        startIso: `${fyStartYear}-04-01`,
        endIso: `${fyStartYear + 1}-03-31`,
        label: `FY ${fyStartYear}-${String(fyStartYear + 1).slice(2)}`,
      };
    }
    case 'custom':
      return {
        startIso: customStart || '',
        endIso: customEnd || todayIso,
        label: customStart || customEnd ? `${customStart || 'Start'} → ${customEnd || todayIso}` : 'Custom range',
      };
    case 'all':
    default:
      return { startIso: '', endIso: '', label: 'All time' };
  }
}

export function isIsoInBounds(isoDate: string | undefined, bounds: DateBounds): boolean {
  if (!isoDate) return !bounds.startIso && !bounds.endIso;
  const d = isoDate.slice(0, 10);
  if (bounds.startIso && d < bounds.startIso) return false;
  if (bounds.endIso && d > bounds.endIso) return false;
  return true;
}

export interface HsnSummaryRow {
  hsnSac: string;
  quantity: number;
  taxablePaise: number;
  taxPaise: number;
  totalPaise: number;
  taxRatePercent: number;
}

export function summarizeByHsnSac(invoices: Invoice[]): HsnSummaryRow[] {
  const map = new Map<string, HsnSummaryRow>();
  for (const inv of invoices) {
    if (inv.status === 'cancelled' || inv.status === 'draft') continue;
    for (const item of inv.items) {
      const code = (item.hsnSac || '').trim().toUpperCase() || 'UNSPECIFIED';
      const rate = inv.taxMode === 'none' ? 0 : Number(item.taxRatePercent || 0);
      const key = `${code}__${rate}`;
      const existing = map.get(key) || {
        hsnSac: code,
        quantity: 0,
        taxablePaise: 0,
        taxPaise: 0,
        totalPaise: 0,
        taxRatePercent: rate,
      };
      existing.quantity += Number(item.quantity || 0);
      existing.taxablePaise += Math.round(item.lineTaxablePaise || 0);
      existing.taxPaise += Math.round(item.lineTaxPaise || 0);
      existing.totalPaise += Math.round(item.lineTotalPaise || 0);
      map.set(key, existing);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.taxablePaise - a.taxablePaise);
}

export interface CalculatedInsight {
  id: string;
  category: 'receivables' | 'revenue' | 'expense' | 'gst' | 'upcoming' | 'inventory' | 'product';
  severity: 'info' | 'warning' | 'positive';
  title: string;
  detail: string;
  metric?: string;
}

export function generateCalculatedInsights(input: {
  invoices: Invoice[];
  payments: PaymentRecord[];
  expenses: Expense[];
  products?: Product[];
  currency?: 'INR' | 'USD' | 'EUR' | 'GBP';
  todayIso?: string;
}): CalculatedInsight[] {
  const currency = input.currency || 'INR';
  const today = input.todayIso || getTodayIso();
  const insights: CalculatedInsight[] = [];

  const activeInvoices = input.invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft');

  // 1. Highest outstanding customer balance
  const custDue = new Map<string, { name: string; duePaise: number; overdueCount: number }>();
  for (const inv of activeInvoices) {
    if (inv.balanceDuePaise <= 0) continue;
    const key = (inv.customerName || 'Unnamed').trim().toLowerCase();
    const cur = custDue.get(key) || { name: inv.customerName || 'Unnamed', duePaise: 0, overdueCount: 0 };
    cur.duePaise += inv.balanceDuePaise;
    if (inv.status === 'overdue' || inv.dueDate < today) cur.overdueCount += 1;
    custDue.set(key, cur);
  }
  const topDebtor = Array.from(custDue.values()).sort((a, b) => b.duePaise - a.duePaise)[0];
  if (topDebtor) {
    insights.push({
      id: 'top-debtor',
      category: 'receivables',
      severity: topDebtor.overdueCount > 0 ? 'warning' : 'info',
      title: `Highest outstanding: ${topDebtor.name}`,
      detail:
        topDebtor.overdueCount > 0
          ? `${topDebtor.overdueCount} overdue invoice(s) need follow-up to unlock cash flow.`
          : 'Balance is open across active invoices within due terms.',
      metric: formatCompactNumber(topDebtor.duePaise, currency),
    });
  }

  // 2. Upcoming due dates in next 7 days
  const next7Dt = new Date(`${today}T00:00:00Z`);
  next7Dt.setUTCDate(next7Dt.getUTCDate() + 7);
  const next7Iso = next7Dt.toISOString().slice(0, 10);
  const dueSoon = activeInvoices.filter(
    (i) => i.balanceDuePaise > 0 && i.dueDate >= today && i.dueDate <= next7Iso
  );
  if (dueSoon.length > 0) {
    const dueSoonTotal = dueSoon.reduce((s, i) => s + i.balanceDuePaise, 0);
    insights.push({
      id: 'due-soon',
      category: 'upcoming',
      severity: 'info',
      title: `${dueSoon.length} invoice(s) due in the next 7 days`,
      detail: 'Send a gentle reminder 2–3 days ahead to improve on-time collection.',
      metric: formatCompactNumber(dueSoonTotal, currency),
    });
  }

  // 3. Best-selling item / service
  const itemSales = new Map<string, { name: string; totalPaise: number; qty: number }>();
  for (const inv of activeInvoices) {
    for (const item of inv.items) {
      const k = item.description.trim().toLowerCase();
      if (!k) continue;
      const cur = itemSales.get(k) || { name: item.description.trim(), totalPaise: 0, qty: 0 };
      cur.totalPaise += item.lineTotalPaise;
      cur.qty += item.quantity;
      itemSales.set(k, cur);
    }
  }
  const bestItem = Array.from(itemSales.values()).sort((a, b) => b.totalPaise - a.totalPaise)[0];
  if (bestItem) {
    insights.push({
      id: 'best-product',
      category: 'product',
      severity: 'positive',
      title: `Top revenue item: ${bestItem.name}`,
      detail: `Generated across ${bestItem.qty} billed unit(s) in active invoices.`,
      metric: formatCompactNumber(bestItem.totalPaise, currency),
    });
  }

  // 4. GST output vs input tax credit estimate
  const outputGst = activeInvoices.reduce((s, i) => s + (i.totalTaxPaise || 0), 0);
  const inputGst = input.expenses.reduce((s, e) => s + (e.taxPaise || 0), 0);
  if (outputGst > 0 || inputGst > 0) {
    const netGst = outputGst - inputGst;
    insights.push({
      id: 'gst-net',
      category: 'gst',
      severity: netGst > 0 ? 'info' : 'positive',
      title: netGst >= 0 ? 'Estimated net GST payable' : 'Estimated net GST credit carried forward',
      detail: `Output tax ${formatCompactNumber(outputGst, currency)} minus expense GST ${formatCompactNumber(inputGst, currency)} (internal estimate only).`,
      metric: formatCompactNumber(Math.abs(netGst), currency),
    });
  }

  // 5. Revenue vs Expense margin signal
  const totalRevenue = activeInvoices.reduce((s, i) => s + i.grandTotalPaise, 0);
  const totalExpenses = input.expenses.reduce((s, e) => s + e.amountPaise + e.taxPaise, 0);
  if (totalRevenue > 0 && totalExpenses > 0) {
    const profit = totalRevenue - totalExpenses;
    const margin = Math.round((profit / totalRevenue) * 100);
    insights.push({
      id: 'margin-signal',
      category: profit >= 0 ? 'revenue' : 'expense',
      severity: profit >= 0 ? 'positive' : 'warning',
      title: profit >= 0 ? `Operating estimate: ${margin}% margin` : 'Expenses exceed billed revenue',
      detail: `Billed revenue ${formatCompactNumber(totalRevenue, currency)} vs total logged expenses ${formatCompactNumber(totalExpenses, currency)}.`,
      metric: formatCompactNumber(profit, currency),
    });
  }

  // 6. Low stock alerts
  const lowStock = (input.products || []).filter(
    (p) =>
      p.active &&
      p.trackInventory &&
      typeof p.stockQuantity === 'number' &&
      p.stockQuantity <= (p.lowStockThreshold ?? 5)
  );
  if (lowStock.length > 0) {
    insights.push({
      id: 'low-stock',
      category: 'inventory',
      severity: 'warning',
      title: `${lowStock.length} catalog item(s) running low on stock`,
      detail: lowStock
        .slice(0, 3)
        .map((p) => `${p.name} (${p.stockQuantity} left)`)
        .join(', '),
      metric: `${lowStock.length} item(s)`,
    });
  }

  return insights;
}

export function findPotentialDuplicateExpense(
  candidate: { vendorName: string; invoiceNumber: string; totalAmountPaise: number; invoiceDate: string },
  existingExpenses: Expense[]
): Expense | null {
  const normVendor = candidate.vendorName.trim().toLowerCase();
  const normRef = candidate.invoiceNumber.trim().toLowerCase();
  for (const exp of existingExpenses) {
    const expVendor = (exp.vendor || '').trim().toLowerCase();
    const expRef = (exp.reference || '').trim().toLowerCase();
    if (normRef && expRef && normRef === expRef && (!normVendor || !expVendor || normVendor === expVendor)) {
      return exp;
    }
    const expTotal = exp.amountPaise + exp.taxPaise;
    if (
      normVendor &&
      expVendor === normVendor &&
      candidate.invoiceDate &&
      exp.date === candidate.invoiceDate &&
      Math.abs(expTotal - candidate.totalAmountPaise) <= 100
    ) {
      return exp;
    }
  }
  return null;
}

export function validateStockAdjustment(
  currentQty: number,
  delta: number,
  allowNegativeStock = false
): { ok: boolean; nextQty: number; error?: string } {
  const safeCurrent = Number.isFinite(currentQty) ? currentQty : 0;
  const safeDelta = Number.isFinite(delta) ? delta : 0;
  const nextQty = safeCurrent + safeDelta;
  if (!allowNegativeStock && nextQty < 0) {
    return {
      ok: false,
      nextQty: safeCurrent,
      error: `Cannot reduce stock below zero (available: ${safeCurrent}). Enable negative stock in Business Settings if required.`,
    };
  }
  return { ok: true, nextQty };
}
