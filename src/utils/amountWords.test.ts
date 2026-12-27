import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amountToWords, buildUpiPaymentUri, buildBillShareText } from './amountWords';

test('amountToWords formats INR amounts in Indian numbering system', () => {
  assert.equal(amountToWords(0, 'INR'), 'Zero Rupees Only');
  assert.equal(amountToWords(100, 'INR'), 'One Rupee Only');
  assert.equal(amountToWords(125050, 'INR'), 'One Thousand Two Hundred Fifty Rupees and Fifty Paise Only');
  assert.equal(amountToWords(10000000, 'INR'), 'One Lakh Rupees Only');
  assert.equal(amountToWords(2345678900, 'INR'), 'Two Crore Thirty Four Lakh Fifty Six Thousand Seven Hundred Eighty Nine Rupees Only');
});

test('amountToWords formats USD amounts in international system', () => {
  assert.equal(amountToWords(100000000, 'USD'), 'One Million Dollars Only');
  assert.equal(amountToWords(4201, 'USD'), 'Forty Two Dollars and One Cent Only');
});

test('buildUpiPaymentUri returns valid NPCI URI or empty string when invalid', () => {
  assert.equal(buildUpiPaymentUri({ upiId: '', payeeName: 'Acme', amountPaise: 50000 }), '');
  assert.equal(buildUpiPaymentUri({ upiId: 'not-a-upi', payeeName: 'Acme', amountPaise: 50000 }), '');
  const uri = buildUpiPaymentUri({
    upiId: 'merchant@upi',
    payeeName: 'Studio One',
    amountPaise: 149950,
    note: 'INV-0001',
  });
  assert.ok(uri.startsWith('upi://pay?'));
  assert.ok(uri.includes('pa=merchant%40upi'));
  assert.ok(uri.includes('am=1499.50'));
  assert.ok(uri.includes('cu=INR'));
  assert.ok(uri.includes('tn=INV-0001'));
});

test('buildBillShareText formats honest invoice and quote messages', () => {
  const invMsg = buildBillShareText({
    companyName: 'My Co',
    invoiceNumber: 'INV-0001',
    customerName: 'Asha',
    totalFormatted: '₹1,180.00',
    balanceFormatted: '₹1,180.00',
    dueDate: '2026-12-30',
    upiId: 'myco@upi',
  });
  assert.ok(invMsg.includes('INV-0001'));
  assert.ok(invMsg.includes('myco@upi'));
  const quoteMsg = buildBillShareText({
    companyName: 'My Co',
    invoiceNumber: 'QT-0001',
    customerName: 'Asha',
    totalFormatted: '₹5,000.00',
    balanceFormatted: '₹5,000.00',
    dueDate: '2027-01-10',
    isQuote: true,
  });
  assert.ok(quoteMsg.includes('quote QT-0001'));
});
