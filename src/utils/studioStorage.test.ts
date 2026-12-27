import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  advanceRecurringDate,
  computeStudioBillTotals,
  computeStudioReports,
  generateBillFromRecurring,
  parseStudioBackupJson,
  type StudioRecurringTemplate,
} from './studioStorage';

test('advanceRecurringDate increments weekly, monthly, quarterly, and yearly cleanly', () => {
  assert.equal(advanceRecurringDate('2026-01-15', 'weekly'), '2026-01-22');
  assert.equal(advanceRecurringDate('2026-01-15', 'monthly'), '2026-02-15');
  assert.equal(advanceRecurringDate('2026-01-15', 'quarterly'), '2026-04-15');
  assert.equal(advanceRecurringDate('2026-01-15', 'yearly'), '2027-01-15');
});

test('generateBillFromRecurring produces exact GST totals and unpaid balance', () => {
  const tpl: StudioRecurringTemplate = {
    id: 'rec_1',
    title: 'Monthly Retainer',
    customerName: 'Acme Corp',
    customerEmail: 'ap@acme.test',
    customerGstin: '',
    customerState: 'Maharashtra',
    frequency: 'monthly',
    nextDueDate: '2026-12-01',
    taxMode: 'intra',
    items: [
      { id: 'i1', description: 'Design Retainer', quantity: 1, unitPrice: '10000', discountPercent: 0, taxRatePercent: 18 },
    ],
    notes: '',
    active: true,
    generatedCount: 0,
    createdAt: '2026-12-01T00:00:00Z',
  };
  const bill = generateBillFromRecurring(tpl, 'INV-0005');
  assert.equal(bill.invoiceNumber, 'INV-0005');
  assert.equal(bill.totals.grandTotalPaise, 1180000);
  assert.equal(bill.balanceDuePaise, 1180000);
  assert.equal(bill.totals.cgstPaise, 90000);
  assert.equal(bill.totals.sgstPaise, 90000);
  assert.equal(bill.dueDate, '2026-12-15');
});

test('computeStudioReports aggregates GST slabs, P&L, and monthly ledger accurately', () => {
  const b1Calc = computeStudioBillTotals(
    [{ id: '1', description: 'A', quantity: 1, unitPrice: '1000', discountPercent: 0, taxRatePercent: 18 }],
    'intra',
    118000,
    'paid'
  );
  const b2Calc = computeStudioBillTotals(
    [{ id: '2', description: 'B', quantity: 1, unitPrice: '2000', discountPercent: 0, taxRatePercent: 5 }],
    'inter',
    0,
    'sent'
  );

  const report = computeStudioReports(
    [
      {
        id: 'bill1',
        invoiceNumber: 'INV-1',
        customerName: 'C1',
        customerEmail: '',
        customerGstin: '',
        customerState: 'Maharashtra',
        issueDate: '2026-12-10',
        dueDate: '2026-12-20',
        status: b1Calc.resolvedStatus,
        taxMode: 'intra',
        amountPaidPaise: 118000,
        items: [],
        notes: '',
        paymentTerms: '',
        totals: b1Calc.totals,
        balanceDuePaise: b1Calc.balanceDuePaise,
        createdAt: '',
      },
      {
        id: 'bill2',
        invoiceNumber: 'INV-2',
        customerName: 'C2',
        customerEmail: '',
        customerGstin: '',
        customerState: 'Karnataka',
        issueDate: '2026-12-12',
        dueDate: '2026-12-25',
        status: b2Calc.resolvedStatus,
        taxMode: 'inter',
        amountPaidPaise: 0,
        items: [],
        notes: '',
        paymentTerms: '',
        totals: b2Calc.totals,
        balanceDuePaise: b2Calc.balanceDuePaise,
        createdAt: '',
      },
    ],
    [{ id: 'e1', title: 'Rent', category: 'Rent', vendor: 'Landlord', amountPaise: 30000, date: '2026-12-05' }],
    [{ id: 'p1', billId: 'bill1', invoiceNumber: 'INV-1', customerName: 'C1', amountPaise: 118000, method: 'upi', reference: 'UTR1', date: '2026-12-11', notes: '', createdAt: '' }]
  );

  assert.equal(report.taxableSalesPaise, 300000);
  assert.equal(report.outputGstPaise, 28000);
  assert.equal(report.collectedPaise, 118000);
  assert.equal(report.outstandingPaise, 210000);
  assert.equal(report.netProfitPaise, 88000);
  assert.equal(report.slabBreakdown.length, 2);
  assert.equal(report.slabBreakdown[0].ratePercent, 5);
  assert.equal(report.slabBreakdown[0].igstPaise, 10000);
  assert.equal(report.slabBreakdown[1].ratePercent, 18);
  assert.equal(report.slabBreakdown[1].cgstPaise, 9000);
  assert.equal(report.slabBreakdown[1].sgstPaise, 9000);
  assert.equal(report.paymentsByMethod[0].method, 'upi');
});

test('parseStudioBackupJson keeps older backups backward compatible', () => {
  const parsed = parseStudioBackupJson(JSON.stringify({ company: { name: 'Legacy Co' }, bills: [] }));
  assert.ok(parsed);
  assert.deepEqual(parsed.payments, []);
  assert.deepEqual(parsed.recurring, []);
  assert.deepEqual(parsed.quotes, []);
  assert.deepEqual(parsed.customers, []);
  assert.deepEqual(parsed.products, []);
});
