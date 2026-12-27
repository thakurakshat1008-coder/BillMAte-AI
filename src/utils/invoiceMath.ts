import type { InvoiceLineItem, InvoiceStatus, TaxMode } from '../types/models';

export interface LineItemDraft {
  id: string;
  productId?: string;
  hsnSac?: string;
  description: string;
  quantity: number;
  unitPricePaise: number;
  discountPercent: number;
  taxRatePercent: number;
}

export interface InvoiceChargesOptions {
  shippingChargesPaise?: number;
  additionalChargesPaise?: number;
}

export interface InvoiceTotals {
  items: InvoiceLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  shippingChargesPaise: number;
  additionalChargesPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
}

/**
 * Convert a decimal currency string/number (e.g. "1299.50") to integer paise
 * without binary floating-point drift.
 */
export function toPaise(amount: string | number): number {
  if (typeof amount === 'number') {
    if (!Number.isFinite(amount)) return 0;
    return Math.round((amount + Number.EPSILON) * 100);
  }
  const cleaned = amount.replace(/[₹,\s]/g, '').trim();
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return 0;
  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const [wholePart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '000').slice(0, 3);
  const basePaise = Number(wholePart) * 100 + Number(paddedFrac.slice(0, 2));
  const roundUp = Number(paddedFrac[2]) >= 5 ? 1 : 0;
  const result = basePaise + roundUp;
  return negative ? -result : result;
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

/**
 * Calculate a single line item using integer paise arithmetic.
 * Quantity supports fractional units (e.g., 1.5 hours) using basis-point scaling.
 */
export function calculateLineItem(draft: LineItemDraft, taxMode: TaxMode): InvoiceLineItem {
  const safeQty = Math.max(0, Number.isFinite(draft.quantity) ? draft.quantity : 0);
  const qtyMilli = Math.round(safeQty * 1000);
  const unitPaise = Math.max(0, Math.round(Number.isFinite(draft.unitPricePaise) ? draft.unitPricePaise : 0));
  const discountPct = Math.min(100, Math.max(0, Number.isFinite(draft.discountPercent) ? draft.discountPercent : 0));
  const taxPct = taxMode === 'none' ? 0 : Math.min(100, Math.max(0, Number.isFinite(draft.taxRatePercent) ? draft.taxRatePercent : 0));

  const lineSubtotalPaise = Math.round((unitPaise * qtyMilli) / 1000);
  const discountBps = Math.round(discountPct * 100);
  const lineDiscountPaise = Math.round((lineSubtotalPaise * discountBps) / 10000);
  const lineTaxablePaise = Math.max(0, lineSubtotalPaise - lineDiscountPaise);
  const taxBps = Math.round(taxPct * 100);
  const lineTaxPaise = Math.round((lineTaxablePaise * taxBps) / 10000);
  const lineTotalPaise = lineTaxablePaise + lineTaxPaise;

  return {
    id: draft.id,
    productId: draft.productId,
    hsnSac: draft.hsnSac ? draft.hsnSac.trim().toUpperCase().slice(0, 16) : undefined,
    description: draft.description,
    quantity: qtyMilli / 1000,
    unitPricePaise: unitPaise,
    discountPercent: discountBps / 100,
    taxRatePercent: taxBps / 100,
    lineSubtotalPaise,
    lineDiscountPaise,
    lineTaxablePaise,
    lineTaxPaise,
    lineTotalPaise,
  };
}

/**
 * Calculate invoice totals with deterministic paise math.
 * Splits tax evenly between CGST and SGST for intra-state supply (assigning any
 * odd 1-paisa remainder to CGST so CGST + SGST === totalTaxPaise strictly).
 */
export function calculateInvoiceTotals(
  drafts: LineItemDraft[],
  taxMode: TaxMode,
  charges?: InvoiceChargesOptions
): InvoiceTotals {
  const items = drafts.map((d) => calculateLineItem(d, taxMode));
  const subtotalPaise = items.reduce((sum, i) => sum + i.lineSubtotalPaise, 0);
  const discountPaise = items.reduce((sum, i) => sum + i.lineDiscountPaise, 0);
  const taxablePaise = items.reduce((sum, i) => sum + i.lineTaxablePaise, 0);
  const totalTaxPaise = items.reduce((sum, i) => sum + i.lineTaxPaise, 0);
  const shippingChargesPaise = Math.max(0, Math.round(Number(charges?.shippingChargesPaise || 0) || 0));
  const additionalChargesPaise = Math.max(0, Math.round(Number(charges?.additionalChargesPaise || 0) || 0));

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (taxMode === 'intra') {
    sgstPaise = Math.floor(totalTaxPaise / 2);
    cgstPaise = totalTaxPaise - sgstPaise;
  } else if (taxMode === 'inter') {
    igstPaise = totalTaxPaise;
  }

  const grandTotalPaise = taxablePaise + totalTaxPaise + shippingChargesPaise + additionalChargesPaise;

  return {
    items,
    subtotalPaise,
    discountPaise,
    taxablePaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    shippingChargesPaise,
    additionalChargesPaise,
    totalTaxPaise,
    grandTotalPaise,
  };
}

const ALLOWED_STATUS_TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  draft: ['draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled'],
  sent: ['sent', 'partially_paid', 'paid', 'overdue', 'cancelled'],
  partially_paid: ['partially_paid', 'paid', 'overdue', 'cancelled'],
  overdue: ['overdue', 'partially_paid', 'paid', 'cancelled'],
  paid: ['paid', 'partially_paid', 'sent', 'overdue'], // only via verified refund recalculation
  cancelled: ['cancelled'], // terminal state — never silently reopen
};

export function canTransitionInvoiceStatus(from: InvoiceStatus, to: InvoiceStatus): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function recalculateInvoiceFromPayments(
  grandTotalPaise: number,
  payments: Array<{ amountPaise: number; status: 'recorded' | 'verified' | 'refunded' | 'failed' }>,
  dueDate: string,
  currentStatus: InvoiceStatus,
  todayIso: string = new Date().toISOString().slice(0, 10)
): { amountPaidPaise: number; balanceDuePaise: number; status: InvoiceStatus } {
  const amountPaidPaise = payments
    .filter((p) => p.status === 'recorded' || p.status === 'verified')
    .reduce((sum, p) => sum + Math.max(0, Math.round(p.amountPaise || 0)), 0);

  const safeBaseStatus: InvoiceStatus =
    currentStatus === 'paid' && amountPaidPaise < grandTotalPaise
      ? amountPaidPaise > 0
        ? 'partially_paid'
        : dueDate && dueDate < todayIso
          ? 'overdue'
          : 'sent'
      : currentStatus;

  const { balanceDuePaise, status } = calculateBalanceAndStatus(
    grandTotalPaise,
    amountPaidPaise,
    dueDate,
    safeBaseStatus,
    todayIso
  );

  return { amountPaidPaise, balanceDuePaise, status };
}

export function resolveTaxMode(businessState?: string, customerState?: string): TaxMode {
  const b = (businessState || '').trim().toLowerCase();
  const c = (customerState || '').trim().toLowerCase();
  if (!b || !c) return 'intra';
  return b === c ? 'intra' : 'inter';
}

export function calculateBalanceAndStatus(
  grandTotalPaise: number,
  amountPaidPaise: number,
  dueDate: string,
  currentStatus: InvoiceStatus,
  todayIso: string = new Date().toISOString().slice(0, 10)
): { balanceDuePaise: number; status: InvoiceStatus } {
  const safeTotal = Math.max(0, Math.round(grandTotalPaise));
  const safePaid = Math.max(0, Math.round(amountPaidPaise));
  const balanceDuePaise = Math.max(0, safeTotal - safePaid);

  if (currentStatus === 'cancelled') {
    return { balanceDuePaise, status: 'cancelled' };
  }
  if (safeTotal > 0 && safePaid >= safeTotal) {
    return { balanceDuePaise: 0, status: 'paid' };
  }
  if (safePaid > 0 && safePaid < safeTotal) {
    if (dueDate && dueDate < todayIso) {
      return { balanceDuePaise, status: 'overdue' };
    }
    return { balanceDuePaise, status: 'partially_paid' };
  }
  if (currentStatus === 'draft') {
    return { balanceDuePaise, status: 'draft' };
  }
  if (dueDate && dueDate < todayIso) {
    return { balanceDuePaise, status: 'overdue' };
  }
  return { balanceDuePaise, status: 'sent' };
}

export function formatInvoiceNumber(prefix: string, sequence: number): string {
  const cleanPrefix = (prefix || 'INV').trim().replace(/[^A-Za-z0-9\-/]/g, '').toUpperCase();
  const padded = String(Math.max(1, Math.floor(sequence))).padStart(4, '0');
  return `${cleanPrefix}-${padded}`;
}

export function renderReminderMessage(
  templateType: 'before_due' | 'after_due',
  vars: { customerName: string; invoiceNumber: string; amountFormatted: string; dueDate: string }
): string {
  if (templateType === 'before_due') {
    return `Hello ${vars.customerName}, your invoice ${vars.invoiceNumber} for ₹${vars.amountFormatted} is due on ${vars.dueDate}. Please arrange payment. Thank you.`;
  }
  return `Hello ${vars.customerName}, invoice ${vars.invoiceNumber} is overdue. Outstanding amount: ₹${vars.amountFormatted}. Please let us know if you need assistance.`;
}
