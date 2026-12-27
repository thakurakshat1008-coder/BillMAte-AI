import crypto from 'node:crypto';

export function verifyRazorpaySignature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  if (!payload || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
  const sigBuf = Buffer.from(signature.trim(), 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function verifyRazorpayOrderPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  if (!orderId || !paymentId || !signature || !secret) return false;
  return verifyRazorpaySignature(`${orderId}|${paymentId}`, signature, secret);
}

export interface InvoiceValidationResult {
  calculatedSubtotal: number;
  calculatedTotal: number;
  hasMismatch: boolean;
  mismatchDelta: number;
  warnings: string[];
}

export function validateExtractedInvoiceTotals(
  items: Array<{ quantity: number; unitPrice: number; taxRatePercent: number; amount: number }>,
  statedSubtotal: number,
  statedTax: number,
  statedTotal: number
): InvoiceValidationResult {
  const warnings: string[] = [];
  let calculatedSubtotal = 0;

  for (const item of items) {
    const qty = Number.isFinite(item.quantity) ? item.quantity : 0;
    const price = Number.isFinite(item.unitPrice) ? item.unitPrice : 0;
    const lineAmt = Number.isFinite(item.amount) && item.amount > 0 ? item.amount : qty * price;
    calculatedSubtotal += lineAmt;
  }

  calculatedSubtotal = Math.round(calculatedSubtotal * 100) / 100;
  const tax = Number.isFinite(statedTax) ? Math.max(0, statedTax) : 0;
  const calculatedTotal = Math.round((calculatedSubtotal + tax) * 100) / 100;
  const normalizedStated = Number.isFinite(statedTotal) ? Math.round(statedTotal * 100) / 100 : 0;
  const mismatchDelta = Math.round((normalizedStated - calculatedTotal) * 100) / 100;
  const hasMismatch = normalizedStated > 0 && Math.abs(mismatchDelta) > 1.0;

  if (statedSubtotal > 0 && Math.abs(calculatedSubtotal - statedSubtotal) > 1.0) {
    warnings.push(
      `Extracted line items sum to ₹${calculatedSubtotal.toFixed(2)}, while the invoice subtotal reads ₹${statedSubtotal.toFixed(2)}.`
    );
  }
  if (hasMismatch) {
    warnings.push(
      `Calculated total (₹${calculatedTotal.toFixed(2)}) differs from invoice grand total (₹${normalizedStated.toFixed(2)}) by ₹${Math.abs(mismatchDelta).toFixed(2)}.`
    );
  }

  return {
    calculatedSubtotal,
    calculatedTotal,
    hasMismatch,
    mismatchDelta,
    warnings,
  };
}

export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();
  private maxRequests: number;
  private windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  allow(key: string, now: number = Date.now()): boolean {
    const windowStart = now - this.windowMs;
    const existing = (this.hits.get(key) || []).filter((ts) => ts > windowStart);
    if (existing.length >= this.maxRequests) {
      this.hits.set(key, existing);
      return false;
    }
    existing.push(now);
    this.hits.set(key, existing);
    return true;
  }
}

export const ALLOWED_SCAN_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export function validateScanPayload(mimeType: string, base64Data: string): string | null {
  if (!ALLOWED_SCAN_MIME_TYPES.has(mimeType)) {
    return 'Unsupported file type. Upload a JPG, PNG, WebP image, or PDF invoice.';
  }
  if (!base64Data || typeof base64Data !== 'string') {
    return 'File content is missing or empty.';
  }
  // Approximate decoded bytes <= 8 MB
  const approxBytes = Math.floor((base64Data.length * 3) / 4);
  if (approxBytes > 8 * 1024 * 1024) {
    return 'File is too large. Please upload a file under 8 MB.';
  }
  return null;
}

export class BoundedIdempotencySet {
  private entries = new Map<string, number>();
  private maxSize: number;

  constructor(maxSize = 5000) {
    this.maxSize = maxSize;
  }

  has(key: string): boolean {
    return this.entries.has(key);
  }

  add(key: string, now: number = Date.now()): void {
    if (this.entries.has(key)) return;
    if (this.entries.size >= this.maxSize) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) this.entries.delete(oldestKey);
    }
    this.entries.set(key, now);
  }
}

export function validateCopilotPayload(question: unknown, context: unknown): string | null {
  if (typeof question !== 'string' || question.trim().length < 2) {
    return 'Please enter a clear question about your business.';
  }
  if (question.trim().length > 1200) {
    return 'Question is too long. Keep it under 1,200 characters.';
  }
  if (!context || typeof context !== 'object' || Array.isArray(context)) {
    return 'Workspace financial context is required.';
  }
  const serialized = JSON.stringify(context);
  if (serialized.length > 60_000) {
    return 'Workspace context payload exceeds maximum allowed size.';
  }
  return null;
}

export function isAllowedOrigin(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (!origin) return true; // same-origin or non-browser request
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (hostHeader && parsed.host === hostHeader) return true;
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (host.endsWith('.run.app') || host.endsWith('.vercel.app')) return true;
    return false;
  } catch {
    return false;
  }
}

