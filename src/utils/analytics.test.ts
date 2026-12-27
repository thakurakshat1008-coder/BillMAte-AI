import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveDateBounds,
  isIsoInBounds,
  summarizeByHsnSac,
  generateCalculatedInsights,
  findPotentialDuplicateExpense,
  validateStockAdjustment,
} from './analytics';
import type { Expense, Invoice, Product } from '../types/models';

const sampleInvoice = (overrides: Partial<Invoice> = {}): Invoice => ({
  id: 'inv-1',
  businessId: 'biz-1',
  ownerId: 'u-1',
  invoiceNumber: 'BM-0001',
  customerName: 'Apex Traders',
  issueDate: '2026-04-15',
  dueDate: '2026-04-30',
  status: 'sent',
  taxMode: 'intra',
  items: [
    {
      id: 'i1',
      hsnSac: '998314',
      description: 'Software Consulting',
      quantity: 2,
      unitPricePaise: 100000,
      discountPercent: 0,
      taxRatePercent: 18,
      lineSubtotalPaise: 200000,
      lineDiscountPaise: 0,
      lineTaxablePaise: 200000,
      lineTaxPaise: 36000,
      lineTotalPaise: 236000,
    },
  ],
  subtotalPaise: 200000,
  discountPaise: 0,
  taxablePaise: 200000,
  cgstPaise: 18000,
  sgstPaise: 18000,
  igstPaise: 0,
  totalTaxPaise: 36000,
  grandTotalPaise: 236000,
  amountPaidPaise: 0,
  balanceDuePaise: 236000,
  ...overrides,
});

test('resolveDateBounds handles Indian Financial Year Apr–Mar boundaries', () => {
  const march = resolveDateBounds('this_fy', '', '', '2026-03-15');
  assert.equal(march.startIso, '2025-04-01');
  assert.equal(march.endIso, '2026-03-31');
  assert.equal(march.label, 'FY 2025-26');

  const april = resolveDateBounds('this_fy', '', '', '2026-04-01');
  assert.equal(april.startIso, '2026-04-01');
  assert.equal(april.endIso, '2027-03-31');
  assert.equal(april.label, 'FY 2026-27');

  const lastMonthJan = resolveDateBounds('last_month', '', '', '2026-01-12');
  assert.equal(lastMonthJan.startIso, '2025-12-01');
  assert.equal(lastMonthJan.endIso, '2025-12-31');
});

test('isIsoInBounds respects start/end limits inclusively', () => {
  const bounds = { startIso: '2026-04-01', endIso: '2026-04-30', label: 'April' };
  assert.equal(isIsoInBounds('2026-04-01', bounds), true);
  assert.equal(isIsoInBounds('2026-04-30', bounds), true);
  assert.equal(isIsoInBounds('2026-03-31', bounds), false);
  assert.equal(isIsoInBounds('2026-05-01', bounds), false);
  assert.equal(isIsoInBounds('2026-01-01', { startIso: '', endIso: '', label: 'All' }), true);
});

test('summarizeByHsnSac groups active invoices by HSN/SAC and tax rate', () => {
  const rows = summarizeByHsnSac([
    sampleInvoice({ id: '1' }),
    sampleInvoice({
      id: '2',
      items: [
        {
          id: 'i2',
          hsnSac: '998314',
          description: 'Maintenance',
          quantity: 1,
          unitPricePaise: 50000,
          discountPercent: 0,
          taxRatePercent: 18,
          lineSubtotalPaise: 50000,
          lineDiscountPaise: 0,
          lineTaxablePaise: 50000,
          lineTaxPaise: 9000,
          lineTotalPaise: 59000,
        },
        {
          id: 'i3',
          description: 'Misc Charge',
          quantity: 1,
          unitPricePaise: 10000,
          discountPercent: 0,
          taxRatePercent: 5,
          lineSubtotalPaise: 10000,
          lineDiscountPaise: 0,
          lineTaxablePaise: 10000,
          lineTaxPaise: 500,
          lineTotalPaise: 10500,
        },
      ],
    }),
    sampleInvoice({ id: '3', status: 'cancelled' }),
    sampleInvoice({ id: '4', status: 'draft' }),
  ]);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].hsnSac, '998314');
  assert.equal(rows[0].quantity, 3);
  assert.equal(rows[0].taxablePaise, 250000);
  assert.equal(rows[1].hsnSac, 'UNSPECIFIED');
  assert.equal(rows[1].taxRatePercent, 5);
});

test('generateCalculatedInsights surfaces receivables, GST, margin, and low stock', () => {
  const inv = sampleInvoice({ status: 'overdue', dueDate: '2026-04-01' });
  const exp: Expense = {
    id: 'e1',
    businessId: 'biz-1',
    ownerId: 'u-1',
    title: 'Cloud Hosting',
    category: 'Software & SaaS',
    vendor: 'HostCo',
    amountPaise: 50000,
    taxPaise: 9000,
    date: '2026-04-10',
  };
  const prod: Product = {
    id: 'p1',
    businessId: 'biz-1',
    ownerId: 'u-1',
    name: 'POS Paper Roll',
    sellingPricePaise: 10000,
    taxRatePercent: 12,
    unit: 'pack',
    trackInventory: true,
    stockQuantity: 2,
    lowStockThreshold: 5,
    active: true,
  };

  const insights = generateCalculatedInsights({
    invoices: [inv],
    payments: [],
    expenses: [exp],
    products: [prod],
    currency: 'INR',
    todayIso: '2026-04-20',
  });

  const ids = new Set(insights.map((i) => i.id));
  assert.ok(ids.has('top-debtor'));
  assert.ok(ids.has('best-product'));
  assert.ok(ids.has('gst-net'));
  assert.ok(ids.has('margin-signal'));
  assert.ok(ids.has('low-stock'));
});

test('findPotentialDuplicateExpense matches invoice reference or vendor+date+amount', () => {
  const existing: Expense[] = [
    {
      id: 'e1',
      businessId: 'biz-1',
      ownerId: 'u-1',
      title: 'Office Supplies',
      category: 'Office & Rent',
      vendor: 'Metro Mart',
      amountPaise: 100000,
      taxPaise: 18000,
      date: '2026-04-12',
      reference: 'INV-900',
    },
  ];

  assert.equal(
    findPotentialDuplicateExpense(
      { vendorName: 'metro mart', invoiceNumber: 'inv-900', totalAmountPaise: 118000, invoiceDate: '2026-04-20' },
      existing
    )?.id,
    'e1'
  );
  assert.equal(
    findPotentialDuplicateExpense(
      { vendorName: 'Metro Mart', invoiceNumber: 'DIFF-1', totalAmountPaise: 118050, invoiceDate: '2026-04-12' },
      existing
    )?.id,
    'e1'
  );
  assert.equal(
    findPotentialDuplicateExpense(
      { vendorName: 'Other Vendor', invoiceNumber: 'INV-901', totalAmountPaise: 50000, invoiceDate: '2026-04-12' },
      existing
    ),
    null
  );
});

test('validateStockAdjustment prevents negative stock unless explicitly allowed', () => {
  const blocked = validateStockAdjustment(2, -3, false);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.nextQty, 2);
  assert.ok(blocked.error);

  const allowed = validateStockAdjustment(2, -3, true);
  assert.equal(allowed.ok, true);
  assert.equal(allowed.nextQty, -1);

  const positive = validateStockAdjustment(2, 5, false);
  assert.equal(positive.ok, true);
  assert.equal(positive.nextQty, 7);
});
