# BillMate AI

AI-powered GST-compliant invoicing, expense tracking, payments, and business finance workspace built for Indian businesses (INR-first, multi-currency ready).

## Key Features

- **Scroll-synced 3D Landing & Studio**: Interactive Three.js + GSAP glass-bubble assembly/disassembly experience and standalone `/studio` view.
- **Dashboard & Financial Insights**: Real-time revenue, collections, receivables, expenses, net profit estimate, GST output vs. input credit estimate, Indian FY (`Apr–Mar`) date filters, and deterministic calculated business insights.
- **GST-Compliant Invoicing**: Exact integer-paise math, intra-state (`CGST + SGST`) and inter-state (`IGST`) splits, HSN/SAC line codes, shipping & additional charges, 5 PDF templates (`modern`, `minimal`, `corporate`, `gst_detailed`, `freelancer`), UPI QR codes, credit notes/cancellation reasons, and guarded status transitions.
- **CRM & Inventory**: Customers with shipping address, category, credit limits, CSV import/export, and PDF Account Statement; products/services with HSN/SAC, purchase price, and stock adjustment guards against negative inventory.
- **Payments & Refund Integrity**: Manual payment ledger, Razorpay order creation, HMAC signature verification, and automatic invoice recalculation on refunds.
- **Expenses & AI Bill Scanner**: Expense approval workflow, recurring flag, vendor GSTIN, monthly stacked chart, CSV/PDF export, drag-and-drop AI bill scanner with duplicate bill detection, CGST/SGST/IGST fields, and editable line items (never auto-saved).
- **BillMate AI Copilot**: Multi-turn business finance Q&A grounded strictly in your workspace snapshot (requires `GEMINI_API_KEY` on the server; shows an honest unconfigured notice otherwise).
- **Reports & GST Workspace**: Revenue & Cash Flow, Profit & Loss Estimate, Customer-wise, Product Sales, Tax & GST (with net GST payable and cancelled invoices/credit notes), and HSN/SAC summaries.
- **Appearance & Multi-Business**: Light, Dark, and System theme modes, Comfortable/Compact table density, multi-business switcher, and live Notification Center.

## Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, jsPDF, Lucide React, Three.js, GSAP.
- **Backend (`server.ts`)**: Express server handling AI Bill Scanner (`/api/ai/scan-invoice`), AI Copilot (`/api/ai/copilot`), Razorpay order/verify/refund/webhook routes, and email/WhatsApp dispatch hooks.
- **Database & Auth**: Dual-mode adapter supporting external **Supabase** (`src/lib/supabase.ts` + `src/services/supabaseStorage.ts`) when configured, with automatic fallback to local browser storage (`localAuthService.ts` + `storageService.ts`) when Supabase environment variables are absent.

## Local Setup

```bash
npm install
cp .env.example .env
npm run dev
```

The dev server starts on `http://localhost:3000`.

### Environment Variables

See `.env.example` for all supported variables:

| Variable | Side | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Client | External Supabase project URL (optional; falls back to local storage if unset) |
| `VITE_SUPABASE_ANON_KEY` | Client | External Supabase anon/public key |
| `GEMINI_API_KEY` | Server | Enables AI Bill Scanner and AI Copilot |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Server | Enables online Razorpay orders and refunds |
| `RAZORPAY_WEBHOOK_SECRET` | Server | Verifies incoming Razorpay webhook HMAC signatures |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL` | Server | Optional transactional email dispatch |
| `WHATSAPP_ACCESS_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` | Server | Optional WhatsApp Business dispatch |

### Supabase Schema & Migration

Run the following SQL files in your Supabase SQL Editor:
1. Fresh setup: `supabase/schema.sql`
2. Existing workspace upgrade: `supabase/migrations/20261226_saas_upgrade.sql` (idempotent)

## Testing & Verification

```bash
# Type-check / lint
npm run lint

# Unit tests (accounting math, analytics, security helpers)
npx --yes tsx --test server/security.test.ts src/utils/*.test.ts

# Production build
npm run build
```

## Security Highlights

- Exact integer-paise arithmetic prevents floating-point drift.
- HMAC-SHA256 timing-safe verification for Razorpay payments and webhooks.
- Bounded FIFO idempotency sets (`BoundedIdempotencySet`) prevent unbounded memory growth.
- Per-window rate limiting and strict payload/MIME validation on AI and payment routes.
- Origin/CORS checks and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- Server-only secrets; no API key inputs are exposed in the UI.
- AI outputs and scanned invoices always require human review before saving.

## Deployment

- **Frontend (Vercel)**: `vercel.json` includes SPA rewrites and security headers. Note that Express `/api/*` routes in `server.ts` require a Node.js host (`npm run build && npm start`) or migrating those handlers to Vercel Serverless Functions.
- **Full-Stack Node Host**: Set the environment variables above, run `npm run build`, and start with `npm start`.
