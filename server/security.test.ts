import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  verifyRazorpayOrderPaymentSignature,
  verifyRazorpaySignature,
  validateExtractedInvoiceTotals,
  SlidingWindowRateLimiter,
  validateScanPayload,
  BoundedIdempotencySet,
  validateCopilotPayload,
  isAllowedOrigin,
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

test('BoundedIdempotencySet evicts oldest entry once capacity is reached', () => {
  const set = new BoundedIdempotencySet(2);
  set.add('evt_1', 1);
  set.add('evt_2', 2);
  assert.equal(set.has('evt_1'), true);
  set.add('evt_3', 3);
  assert.equal(set.has('evt_1'), false);
  assert.equal(set.has('evt_2'), true);
  assert.equal(set.has('evt_3'), true);
});

test('validateCopilotPayload validates question length and context shape', () => {
  assert.equal(validateCopilotPayload('What is my net GST?', { revenue: 1000 }), null);
  assert.ok(validateCopilotPayload('?', { revenue: 1000 }) !== null);
  assert.ok(validateCopilotPayload('a'.repeat(1300), { revenue: 1000 }) !== null);
  assert.ok(validateCopilotPayload('Valid question', null) !== null);
  assert.ok(validateCopilotPayload('Valid question', ['not-object']) !== null);
});

test('isAllowedOrigin permits trusted hosts and blocks arbitrary origins', () => {
  assert.equal(isAllowedOrigin(undefined, 'billmateai.vercel.app'), true);
  assert.equal(isAllowedOrigin('https://billmateai.vercel.app', 'billmateai.vercel.app'), true);
  assert.equal(isAllowedOrigin('http://localhost:3000', 'localhost:3000'), true);
  assert.equal(isAllowedOrigin('https://evil.example.com', 'billmateai.vercel.app'), false);
  assert.equal(isAllowedOrigin('javascript:alert(1)', 'billmateai.vercel.app'), false);
});
