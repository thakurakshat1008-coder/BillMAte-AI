import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  verifyRazorpayOrderPaymentSignature,
  verifyRazorpaySignature,
  validateExtractedInvoiceTotals,
  SlidingWindowRateLimiter,
  validateScanPayload,
} from './security';

test('verifyRazorpayOrderPaymentSignature verifies valid HMAC and rejects tampering', () => {
  const secret = 'test_webhook_secret_key';
  const orderId = 'order_ABC123';
  const paymentId = 'pay_XYZ789';
  const validSig = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

  assert.equal(verifyRazorpayOrderPaymentSignature(orderId, paymentId, validSig, secret), true);
  assert.equal(verifyRazorpayOrderPaymentSignature(orderId, 'pay_TAMPER', validSig, secret), false);
  assert.equal(verifyRazorpaySignature('payload', 'deadbeef', secret), false);
});

test('validateExtractedInvoiceTotals flags mismatches accurately', () => {
  const ok = validateExtractedInvoiceTotals(
    [{ quantity: 2, unitPrice: 500, taxRatePercent: 18, amount: 1000 }],
    1000,
    180,
    1180
  );
  assert.equal(ok.hasMismatch, false);
  assert.equal(ok.warnings.length, 0);

  const bad = validateExtractedInvoiceTotals(
    [{ quantity: 2, unitPrice: 500, taxRatePercent: 18, amount: 1000 }],
    1000,
    180,
    1300
  );
  assert.equal(bad.hasMismatch, true);
  assert.equal(bad.mismatchDelta, 120);
  assert.ok(bad.warnings.length >= 1);
});

test('SlidingWindowRateLimiter enforces per-window request limit', () => {
  const limiter = new SlidingWindowRateLimiter(2, 1000);
  assert.equal(limiter.allow('ip1', 100), true);
  assert.equal(limiter.allow('ip1', 200), true);
  assert.equal(limiter.allow('ip1', 300), false);
  assert.equal(limiter.allow('ip1', 1200), true);
});

test('validateScanPayload blocks unsupported MIME types', () => {
  assert.equal(validateScanPayload('image/png', 'aGVsbG8='), null);
  assert.ok(validateScanPayload('text/html', 'aGVsbG8=') !== null);
});
