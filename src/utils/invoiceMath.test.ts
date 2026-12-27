import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toPaise,
  calculateLineItem,
  calculateInvoiceTotals,
  resolveTaxMode,
  calculateBalanceAndStatus,
  canTransitionInvoiceStatus,
  recalculateInvoiceFromPayments,
  formatInvoiceNumber,
  renderReminderMessage,
} from './invoiceMath';

test('toPaise avoids binary floating point drift', () => {
  assert.equal(toPaise('19.99'), 1999);
  assert.equal(toPaise('1,299.50'), 129950);
  assert.equal(toPaise('₹5,000'), 500000);
  assert.equal(toPaise(0.1 + 0.2), 30);
});

test('calculateLineItem handles discount and GST cleanly', () => {
  const item = calculateLineItem(
    {
      id: 'l1',
      hsnSac: ' 998314 ',
      description: 'Web Design Retainer',
      quantity: 2,
      unitPricePaise: 1000000, // ₹10,000
      discountPercent: 10,
      taxRatePercent: 18,
    },
    'intra'
  );
  assert.equal(item.hsnSac, '998314');
  assert.equal(item.lineSubtotalPaise, 2000000);
  assert.equal(item.lineDiscountPaise, 200000);
  assert.equal(item.lineTaxablePaise, 1800000);
  assert.equal(item.lineTaxPaise, 324000);
  assert.equal(item.lineTotalPaise, 2124000);
});

test('calculateInvoiceTotals splits odd tax paisa deterministically for CGST+SGST', () => {
  const totals = calculateInvoiceTotals(
    [
      {
        id: 'l1',
        description: 'Sample item',
        quantity: 1,
        unitPricePaise: 1005, // ₹10.05
        discountPercent: 0,
        taxRatePercent: 5, // 50.25 -> 50 paise, or let's pick odd: 101 * 5% = 5.05 -> 5 paise
      },
    ],
    'intra'
  );
  assert.equal(totals.cgstPaise + totals.sgstPaise, totals.totalTaxPaise);
  assert.equal(totals.igstPaise, 0);

  const oddTotals = calculateInvoiceTotals(
    [
      {
        id: 'l2',
        description: 'Odd tax item',
        quantity: 1,
        unitPricePaise: 101,
        discountPercent: 0,
        taxRatePercent: 5,
      },
    ],
    'intra'
  );
  assert.equal(oddTotals.totalTaxPaise, 5);
  assert.equal(oddTotals.cgstPaise, 3);
  assert.equal(oddTotals.sgstPaise, 2);
});

test('calculateInvoiceTotals uses IGST for inter-state supply and includes extra charges', () => {
  const totals = calculateInvoiceTotals(
    [
      {
        id: 'l1',
        description: 'Consulting',
        quantity: 1,
        unitPricePaise: 500000,
        discountPercent: 0,
        taxRatePercent: 18,
      },
    ],
    'inter',
    { shippingChargesPaise: 25000, additionalChargesPaise: 5000 }
  );
  assert.equal(totals.igstPaise, 90000);
  assert.equal(totals.cgstPaise, 0);
  assert.equal(totals.sgstPaise, 0);
  assert.equal(totals.shippingChargesPaise, 25000);
  assert.equal(totals.additionalChargesPaise, 5000);
  assert.equal(totals.grandTotalPaise, 620000);
});

test('resolveTaxMode matches state names case-insensitively', () => {
  assert.equal(resolveTaxMode('Maharashtra', 'maharashtra '), 'intra');
  assert.equal(resolveTaxMode('Maharashtra', 'Karnataka'), 'inter');
});

test('calculateBalanceAndStatus transitions correctly', () => {
  assert.deepEqual(
    calculateBalanceAndStatus(100000, 100000, '2026-12-01', 'sent', '2026-12-20'),
    { balanceDuePaise: 0, status: 'paid' }
  );
  assert.deepEqual(
    calculateBalanceAndStatus(100000, 40000, '2026-12-30', 'sent', '2026-12-20'),
    { balanceDuePaise: 60000, status: 'partially_paid' }
  );
  assert.deepEqual(
    calculateBalanceAndStatus(100000, 0, '2026-12-01', 'sent', '2026-12-20'),
    { balanceDuePaise: 100000, status: 'overdue' }
  );
  assert.deepEqual(
    calculateBalanceAndStatus(100000, 0, '2026-12-01', 'draft', '2026-12-20'),
    { balanceDuePaise: 100000, status: 'draft' }
  );
  assert.deepEqual(
    calculateBalanceAndStatus(100000, 0, '2026-12-01', 'cancelled', '2026-12-20'),
    { balanceDuePaise: 100000, status: 'cancelled' }
  );
});

test('canTransitionInvoiceStatus protects cancelled terminal state', () => {
  assert.equal(canTransitionInvoiceStatus('cancelled', 'sent'), false);
  assert.equal(canTransitionInvoiceStatus('cancelled', 'paid'), false);
  assert.equal(canTransitionInvoiceStatus('draft', 'sent'), true);
  assert.equal(canTransitionInvoiceStatus('paid', 'cancelled'), false);
  assert.equal(canTransitionInvoiceStatus('paid', 'partially_paid'), true);
});

test('recalculateInvoiceFromPayments rolls back paid status accurately on refund', () => {
  const afterPartialRefund = recalculateInvoiceFromPayments(
    100000,
    [
      { amountPaise: 60000, status: 'recorded' },
      { amountPaise: 40000, status: 'refunded' },
    ],
    '2026-12-30',
    'paid',
    '2026-12-20'
  );
  assert.deepEqual(afterPartialRefund, {
    amountPaidPaise: 60000,
    balanceDuePaise: 40000,
    status: 'partially_paid',
  });

  const afterFullRefundPastDue = recalculateInvoiceFromPayments(
    100000,
    [{ amountPaise: 100000, status: 'refunded' }],
    '2026-12-01',
    'paid',
    '2026-12-20'
  );
  assert.deepEqual(afterFullRefundPastDue, {
    amountPaidPaise: 0,
    balanceDuePaise: 100000,
    status: 'overdue',
  });
});

test('formatInvoiceNumber and renderReminderMessage match expected templates', () => {
  assert.equal(formatInvoiceNumber('bm/26', 7), 'BM/26-0007');
  const before = renderReminderMessage('before_due', {
    customerName: 'Aarav Mehta',
    invoiceNumber: 'BM-0007',
    amountFormatted: '12,500.00',
    dueDate: '30 Dec 2026',
  });
  assert.equal(
    before,
    'Hello Aarav Mehta, your invoice BM-0007 for ₹12,500.00 is due on 30 Dec 2026. Please arrange payment. Thank you.'
  );
});
