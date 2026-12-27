import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  BoundedIdempotencySet,
  SlidingWindowRateLimiter,
  isAllowedOrigin,
  validateCopilotPayload,
  validateExtractedInvoiceTotals,
  validateScanPayload,
  verifyRazorpayOrderPaymentSignature,
  verifyRazorpaySignature,
} from './server/security.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Rate limiters for sensitive routes
const scanLimiter = new SlidingWindowRateLimiter(12, 60_000);
const copilotLimiter = new SlidingWindowRateLimiter(20, 60_000);
const paymentLimiter = new SlidingWindowRateLimiter(20, 60_000);
const reminderLimiter = new SlidingWindowRateLimiter(20, 60_000);

// Bounded idempotency store (prevents unbounded heap growth; persist in DB when scaling horizontally)
const processedPaymentIds = new BoundedIdempotencySet(5000);
const processedWebhookEvents = new BoundedIdempotencySet(5000);
const ALLOWED_CURRENCIES = new Set(['INR', 'USD', 'EUR', 'GBP']);

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
  const mode = process.env.RAZORPAY_MODE?.trim().toLowerCase() === 'live' ? 'live' : 'test';
  return {
    keyId,
    keySecret,
    webhookSecret,
    mode,
    configured: Boolean(keyId && keySecret),
    webhookConfigured: Boolean(webhookSecret),
  };
}

function getEmailConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim() || '';
  const fromEmail = process.env.REMINDER_FROM_EMAIL?.trim() || '';
  return { configured: Boolean(apiKey && fromEmail), apiKey, fromEmail };
}

function getWhatsAppConfig() {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || '';
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '';
  return { configured: Boolean(accessToken && phoneNumberId), accessToken, phoneNumberId };
}

function clientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

// Security headers & API origin guard (preserve iframe embedding compatibility in AI Studio)
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');

  if (req.path.startsWith('/api/') && req.path !== '/api/payments/razorpay/webhook') {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    if (!isAllowedOrigin(origin, req.headers.host)) {
      res.status(403).json({ error: 'Cross-origin request rejected.', code: 'ORIGIN_FORBIDDEN' });
      return;
    }
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});

// Razorpay webhook needs raw body for HMAC verification
app.post(
  '/api/payments/razorpay/webhook',
  express.raw({ type: 'application/json', limit: '2mb' }),
  (req: Request, res: Response) => {
    const rzp = getRazorpayConfig();
    if (!rzp.webhookConfigured) {
      res.status(503).json({
        error: 'Razorpay webhook secret is not configured.',
        code: 'INTEGRATION_NOT_CONFIGURED',
      });
      return;
    }

    const signature = String(req.headers['x-razorpay-signature'] || '');
    const eventId = String(req.headers['x-razorpay-event-id'] || '');
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';

    if (!verifyRazorpaySignature(rawBody, signature, rzp.webhookSecret)) {
      res.status(400).json({ error: 'Invalid webhook signature.', code: 'INVALID_SIGNATURE' });
      return;
    }

    if (eventId && processedWebhookEvents.has(eventId)) {
      res.status(200).json({ status: 'already_processed', eventId });
      return;
    }

    try {
      const event = JSON.parse(rawBody) as { event?: string };
      if (eventId) processedWebhookEvents.add(eventId);
      res.status(200).json({
        status: 'verified',
        event: event.event || 'unknown',
        mode: rzp.mode,
      });
    } catch {
      res.status(400).json({ error: 'Malformed webhook JSON payload.' });
    }
  }
);

// Standard JSON parser for regular API routes
app.use('/api/ai/scan-invoice', express.json({ limit: '12mb' }));
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'billmate-ai' });
});

// Honest integration status (never leaks secret values)
app.get('/api/integrations/status', (_req: Request, res: Response) => {
  const ai = getAiClient();
  const rzp = getRazorpayConfig();
  const email = getEmailConfig();
  const whatsapp = getWhatsAppConfig();

  res.json({
    gemini: {
      configured: Boolean(ai),
      label: ai ? 'Connected' : 'API key missing',
    },
    razorpay: {
      configured: rzp.configured,
      webhookConfigured: rzp.webhookConfigured,
      mode: rzp.mode,
      keyIdPreview: rzp.keyId ? `${rzp.keyId.slice(0, 8)}...` : null,
    },
    email: {
      configured: email.configured,
      provider: 'Resend',
    },
    whatsapp: {
      configured: whatsapp.configured,
      provider: 'WhatsApp Business Cloud API',
    },
  });
});

// ---- Gemini AI Invoice Scanner ----
app.post('/api/ai/scan-invoice', async (req: Request, res: Response) => {
  if (!scanLimiter.allow(clientIp(req))) {
    res.status(429).json({
      error: 'Too many scan requests. Please wait a minute and try again.',
      code: 'RATE_LIMITED',
    });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'AI Invoice Scanner is not configured. Check GEMINI_API_KEY in Settings > Secrets.',
      code: 'AI_NOT_CONFIGURED',
    });
    return;
  }

  const body = req.body as { mimeType?: string; base64Data?: string };
  const mimeType = String(body.mimeType || '').trim();
  const base64Data = String(body.base64Data || '').trim();

  const validationError = validateScanPayload(mimeType, base64Data);
  if (validationError) {
    res.status(400).json({ error: validationError, code: 'INVALID_FILE' });
    return;
  }

  try {
    const contentBlock =
      mimeType === 'application/pdf'
        ? { type: 'document' as const, mime_type: mimeType, data: base64Data }
        : { type: 'image' as const, mime_type: mimeType, data: base64Data };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are an accurate accounting extraction engine for Indian GST bills and invoices. Extract vendor, invoice metadata, line items, taxes, and grand total strictly from the visible document. Never fabricate unreadable numbers; set missing numeric fields to 0 and set confidence to "low" if the bill is blurry or incomplete.',
      input: [
        contentBlock,
        {
          type: 'text',
          text: 'Extract this invoice into the requested JSON schema. Return numeric values in standard currency units (e.g., 1250.50).',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            vendorName: { type: 'string' },
            vendorGstin: { type: 'string' },
            customerName: { type: 'string' },
            invoiceNumber: { type: 'string' },
            invoiceDate: { type: 'string', description: 'YYYY-MM-DD if visible' },
            dueDate: { type: 'string', description: 'YYYY-MM-DD if visible' },
            currency: { type: 'string' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  description: { type: 'string' },
                  hsnSac: { type: 'string' },
                  quantity: { type: 'number' },
                  unitPrice: { type: 'number' },
                  discountPercent: { type: 'number' },
                  taxRatePercent: { type: 'number' },
                  amount: { type: 'number' },
                },
                required: ['description', 'quantity', 'unitPrice', 'taxRatePercent', 'amount'],
              },
            },
            subtotal: { type: 'number' },
            cgstAmount: { type: 'number' },
            sgstAmount: { type: 'number' },
            igstAmount: { type: 'number' },
            taxAmount: { type: 'number' },
            totalAmount: { type: 'number' },
            paymentDetails: { type: 'string' },
            uncertainFields: { type: 'array', items: { type: 'string' } },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            notes: { type: 'string' },
          },
          required: [
            'vendorName',
            'vendorGstin',
            'invoiceNumber',
            'invoiceDate',
            'dueDate',
            'currency',
            'items',
            'subtotal',
            'taxAmount',
            'totalAmount',
            'confidence',
            'notes',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(422).json({
        error: 'Could not extract structured details from this file. Please try a clearer image or PDF.',
        code: 'EMPTY_EXTRACTION',
      });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      vendorName: string;
      vendorGstin: string;
      customerName?: string;
      invoiceNumber: string;
      invoiceDate: string;
      dueDate: string;
      currency: string;
      items: Array<{
        description: string;
        hsnSac?: string;
        quantity: number;
        unitPrice: number;
        discountPercent?: number;
        taxRatePercent: number;
        amount: number;
      }>;
      subtotal: number;
      cgstAmount?: number;
      sgstAmount?: number;
      igstAmount?: number;
      taxAmount: number;
      totalAmount: number;
      paymentDetails?: string;
      uncertainFields?: string[];
      confidence: 'high' | 'medium' | 'low';
      notes: string;
    };

    const validation = validateExtractedInvoiceTotals(
      Array.isArray(parsed.items) ? parsed.items : [],
      Number(parsed.subtotal || 0),
      Number(parsed.taxAmount || 0),
      Number(parsed.totalAmount || 0)
    );

    res.json({
      ...parsed,
      validation,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Extraction failed';
    if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
      res.status(502).json({
        error: 'Gemini API key error. Please check your key in Settings > Secrets.',
        code: 'API_KEY_ERROR',
      });
      return;
    }
    res.status(502).json({
      error: 'Unable to scan this document right now. Please try again with a clearer image or PDF.',
      code: 'SCAN_FAILED',
    });
  }
});

// ---- BillMate AI Business Copilot (strictly grounded in caller's workspace summary) ----
app.post('/api/ai/copilot', async (req: Request, res: Response) => {
  if (!copilotLimiter.allow(clientIp(req))) {
    res.status(429).json({
      error: 'Too many Copilot requests. Please wait a minute and try again.',
      code: 'RATE_LIMITED',
    });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'BillMate AI Copilot is not configured yet. Configure GEMINI_API_KEY on the server to enable AI chat answers.',
      code: 'AI_NOT_CONFIGURED',
    });
    return;
  }

  const body = req.body as {
    question?: unknown;
    context?: unknown;
    history?: Array<{ role?: string; text?: string }>;
  };

  const validationError = validateCopilotPayload(body.question, body.context);
  if (validationError) {
    res.status(400).json({ error: validationError, code: 'INVALID_REQUEST' });
    return;
  }

  const question = String(body.question).trim();
  const safeHistory = Array.isArray(body.history)
    ? body.history
        .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string')
        .slice(-6)
        .map((h) => `${h.role === 'user' ? 'User' : 'Copilot'}: ${h.text!.slice(0, 800)}`)
        .join('\n')
    : '';

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are BillMate AI Copilot, a concise Indian GST & business finance analyst. Answer strictly using the provided BUSINESS_CONTEXT JSON. Never fabricate numbers, customers, invoices, or tax filings not present in BUSINESS_CONTEXT. Format figures in the business currency (usually INR). Distinguish clearly between verified workspace metrics and general recommendations, and note when data is missing. If asked for something outside finance/invoicing/business data, politely redirect. Never give formal legal/audit certification advice—remind users to verify GST filings with their CA when relevant.',
      input: [
        {
          type: 'text',
          text: [
            `BUSINESS_CONTEXT:\n${JSON.stringify(body.context)}`,
            safeHistory ? `RECENT_CONVERSATION:\n${safeHistory}` : '',
            `QUESTION:\n${question}`,
          ]
            .filter(Boolean)
            .join('\n\n'),
        },
      ],
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({
        error: 'No answer was returned. Please rephrase your question and try again.',
        code: 'EMPTY_RESPONSE',
      });
      return;
    }

    res.json({ answer });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Copilot request failed';
    if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
      res.status(502).json({
        error: 'Gemini API key error. Verify GEMINI_API_KEY configuration on the server.',
        code: 'API_KEY_ERROR',
      });
      return;
    }
    res.status(502).json({
      error: 'Unable to reach AI Copilot right now. Please try again in a moment.',
      code: 'COPILOT_FAILED',
    });
  }
});

// ---- Razorpay Endpoints (real server verification, zero fake success) ----
app.get('/api/payments/razorpay/config', (_req: Request, res: Response) => {
  const rzp = getRazorpayConfig();
  res.json({
    configured: rzp.configured,
    mode: rzp.mode,
    keyId: rzp.configured ? rzp.keyId : null,
  });
});

app.post('/api/payments/razorpay/create-order', async (req: Request, res: Response) => {
  if (!paymentLimiter.allow(clientIp(req))) {
    res.status(429).json({ error: 'Too many payment requests.', code: 'RATE_LIMITED' });
    return;
  }

  const rzp = getRazorpayConfig();
  if (!rzp.configured) {
    res.status(503).json({
      error:
        'Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets to enable online checkout.',
      code: 'INTEGRATION_NOT_CONFIGURED',
    });
    return;
  }

  const body = req.body as {
    amountPaise?: number;
    currency?: string;
    receipt?: string;
    invoiceId?: string;
  };
  const amountPaise = Math.round(Number(body.amountPaise || 0));
  const currency = String(body.currency || 'INR').toUpperCase();
  const receipt = String(body.receipt || `rcpt_${Date.now()}`).slice(0, 40);

  if (!ALLOWED_CURRENCIES.has(currency)) {
    res.status(400).json({ error: 'Unsupported currency. Allowed: INR, USD, EUR, GBP.' });
    return;
  }

  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    res.status(400).json({ error: 'Minimum payable amount is ₹1.00 (100 paise).' });
    return;
  }

  try {
    const authHeader = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency,
        receipt,
        notes: { invoiceId: String(body.invoiceId || '').slice(0, 64), mode: rzp.mode },
      }),
    });

    const data = (await response.json()) as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
    if (!response.ok || !data.id) {
      res.status(response.status >= 400 ? response.status : 502).json({
        error: data.error?.description || 'Failed to create Razorpay order.',
        code: 'RAZORPAY_ORDER_FAILED',
      });
      return;
    }

    res.json({
      orderId: data.id,
      amount: data.amount,
      currency: data.currency,
      keyId: rzp.keyId,
      mode: rzp.mode,
    });
  } catch {
    res.status(502).json({ error: 'Unable to reach Razorpay servers.', code: 'GATEWAY_ERROR' });
  }
});

app.post('/api/payments/razorpay/verify', (req: Request, res: Response) => {
  if (!paymentLimiter.allow(clientIp(req))) {
    res.status(429).json({ error: 'Too many verification requests.', code: 'RATE_LIMITED' });
    return;
  }

  const rzp = getRazorpayConfig();
  if (!rzp.configured) {
    res.status(503).json({
      error: 'Razorpay credentials are not configured on the server.',
      code: 'INTEGRATION_NOT_CONFIGURED',
    });
    return;
  }

  const body = req.body as {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  };
  const orderId = String(body.razorpay_order_id || '');
  const paymentId = String(body.razorpay_payment_id || '');
  const signature = String(body.razorpay_signature || '');

  if (!orderId || !paymentId || !signature) {
    res.status(400).json({ error: 'Missing required Razorpay verification fields.' });
    return;
  }

  if (processedPaymentIds.has(paymentId)) {
    res.json({ verified: true, duplicate: true, paymentId, orderId });
    return;
  }

  const valid = verifyRazorpayOrderPaymentSignature(orderId, paymentId, signature, rzp.keySecret);
  if (!valid) {
    res.status(400).json({
      verified: false,
      error: 'Payment signature verification failed. Invoice was not marked paid.',
      code: 'INVALID_SIGNATURE',
    });
    return;
  }

  processedPaymentIds.add(paymentId);
  res.json({
    verified: true,
    duplicate: false,
    paymentId,
    orderId,
    mode: rzp.mode,
  });
});

app.post('/api/payments/razorpay/refund', async (req: Request, res: Response) => {
  if (!paymentLimiter.allow(clientIp(req))) {
    res.status(429).json({ error: 'Too many refund requests.', code: 'RATE_LIMITED' });
    return;
  }

  const rzp = getRazorpayConfig();
  if (!rzp.configured) {
    res.status(503).json({
      error: 'Razorpay is not configured on the server. Record manual refunds locally or configure Razorpay credentials.',
      code: 'INTEGRATION_NOT_CONFIGURED',
    });
    return;
  }

  const body = req.body as { paymentId?: string; amountPaise?: number; notes?: string };
  const paymentId = String(body.paymentId || '').trim();
  const amountPaise = body.amountPaise !== undefined ? Math.round(Number(body.amountPaise)) : undefined;

  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId)) {
    res.status(400).json({ error: 'A valid Razorpay payment ID is required.' });
    return;
  }
  if (amountPaise !== undefined && (!Number.isFinite(amountPaise) || amountPaise < 100)) {
    res.status(400).json({ error: 'Refund amount must be at least 100 paise.' });
    return;
  }

  try {
    const authHeader = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...(amountPaise !== undefined ? { amount: amountPaise } : {}),
        notes: { reason: String(body.notes || 'Refund requested via BillMate AI').slice(0, 200) },
      }),
    });
    const data = (await response.json()) as { id?: string; amount?: number; status?: string; error?: { description?: string } };
    if (!response.ok || !data.id) {
      res.status(response.status >= 400 ? response.status : 502).json({
        error: data.error?.description || 'Failed to initiate Razorpay refund.',
        code: 'RAZORPAY_REFUND_FAILED',
      });
      return;
    }
    res.json({ refundId: data.id, amount: data.amount, status: data.status, mode: rzp.mode });
  } catch {
    res.status(502).json({ error: 'Unable to reach Razorpay servers.', code: 'GATEWAY_ERROR' });
  }
});

// ---- Reminders Delivery (honest unconfigured status) ----
app.get('/api/reminders/status', (_req: Request, res: Response) => {
  const email = getEmailConfig();
  const whatsapp = getWhatsAppConfig();
  res.json({
    emailConfigured: email.configured,
    whatsappConfigured: whatsapp.configured,
  });
});

app.post('/api/reminders/send', async (req: Request, res: Response) => {
  if (!reminderLimiter.allow(clientIp(req))) {
    res.status(429).json({ error: 'Too many reminder requests.', code: 'RATE_LIMITED' });
    return;
  }

  const body = req.body as {
    channel?: 'email' | 'whatsapp';
    recipient?: string;
    subject?: string;
    message?: string;
  };
  const channel = body.channel;
  const recipient = String(body.recipient || '').trim();
  const subject = String(body.subject || 'Payment reminder from BillMate AI').trim().slice(0, 180);
  const message = String(body.message || '').trim().slice(0, 1000);

  if (!channel || !['email', 'whatsapp'].includes(channel) || !recipient || !message) {
    res.status(400).json({ error: 'Channel, recipient, and message are required.' });
    return;
  }

  if (channel === 'email') {
    const emailCfg = getEmailConfig();
    if (!emailCfg.configured) {
      res.status(503).json({
        sent: false,
        code: 'INTEGRATION_NOT_CONFIGURED',
        error: 'Email provider is not connected. Add RESEND_API_KEY and REMINDER_FROM_EMAIL in Settings > Secrets.',
      });
      return;
    }
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${emailCfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailCfg.fromEmail,
          to: [recipient],
          subject,
          text: message,
        }),
      });
      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as { message?: string };
        res.status(502).json({
          sent: false,
          error: errData.message || 'Email delivery failed.',
        });
        return;
      }
      res.json({ sent: true, channel: 'email' });
      return;
    } catch {
      res.status(502).json({ sent: false, error: 'Unable to reach email provider.' });
      return;
    }
  }

  const waCfg = getWhatsAppConfig();
  if (!waCfg.configured) {
    res.status(503).json({
      sent: false,
      code: 'INTEGRATION_NOT_CONFIGURED',
      error: 'WhatsApp Business API is not connected. Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in Settings > Secrets.',
    });
    return;
  }

  try {
    const cleanPhone = recipient.replace(/[^\d]/g, '');
    const response = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(waCfg.phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waCfg.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleanPhone,
          type: 'text',
          text: { body: message },
        }),
      }
    );
    if (!response.ok) {
      res.status(502).json({ sent: false, error: 'WhatsApp API rejected the message.' });
      return;
    }
    res.json({ sent: true, channel: 'whatsapp' });
  } catch {
    res.status(502).json({ sent: false, error: 'Unable to reach WhatsApp Business API.' });
  }
});

// ---- Vite Dev Middleware / Production Static Serve ----
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BillMate AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BillMate AI server:', err);
  process.exit(1);
});
