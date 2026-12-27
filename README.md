<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/logo-dark.svg" />
    <img src="./public/logo.svg" alt="BillMate AI logo" width="320" />
  </picture>
</p>

<h3 align="center">Invoices. Payments. Business under control.</h3>

<p align="center">
  GST-ready invoicing, customer ledger, UPI QR payments, AI bill scanning, and financial reports — ready to connect to your own Supabase PostgreSQL database.
</p>

---

## Brand Assets

| Asset | File | Usage |
| --- | --- | --- |
| Full logo (light mode) | `public/logo.svg` | README, docs, light headers |
| Full logo (dark mode) | `public/logo-dark.svg` | README dark mode, dark headers |
| Standalone icon mark | `public/logo-mark.svg` | GitHub avatar, app icon, social |
| Browser favicon | `public/favicon.svg` | Website tab icon |

## Supabase Setup

1. Create a Supabase project and open **SQL Editor → New Query**.
2. Paste and run `supabase/schema.sql` to create all tables and Row Level Security policies.
3. Add your environment variables (copy from `.env.example`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Run locally:
   ```bash
   npm install
   npm run dev
   ```
