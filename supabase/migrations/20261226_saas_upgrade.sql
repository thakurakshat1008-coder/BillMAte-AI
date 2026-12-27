-- =============================================================================
-- BillMate AI — Migration 20261226: Complete SaaS Upgrade (Idempotent)
-- Safe to run multiple times on existing Supabase databases.
-- =============================================================================

-- Businesses: template selection & inventory negative-stock flag
alter table public.businesses add column if not exists invoice_template text not null default 'modern';
alter table public.businesses add column if not exists allow_negative_stock boolean not null default false;

-- Customers: shipping address, CRM category & credit limit (integer paise)
alter table public.customers add column if not exists shipping_address text not null default '';
alter table public.customers add column if not exists category text not null default '';
alter table public.customers add column if not exists credit_limit_paise bigint not null default 0;

-- Products & Services: HSN/SAC, item type, purchase price & stock tracking
alter table public.products add column if not exists hsn_sac text not null default '';
alter table public.products add column if not exists item_type text not null default 'product';
alter table public.products add column if not exists purchase_price_paise bigint not null default 0;
alter table public.products add column if not exists track_inventory boolean not null default false;
alter table public.products add column if not exists stock_quantity numeric(14,3) not null default 0;
alter table public.products add column if not exists low_stock_threshold numeric(14,3) not null default 5;

-- Invoices: template choice, shipping/additional charges & cancellation/credit note audit
alter table public.invoices add column if not exists template_id text not null default 'modern';
alter table public.invoices add column if not exists shipping_charges_paise bigint not null default 0;
alter table public.invoices add column if not exists additional_charges_paise bigint not null default 0;
alter table public.invoices add column if not exists cancel_reason text not null default '';
alter table public.invoices add column if not exists credit_note_number text not null default '';

-- Prevent duplicate invoice numbers per business (case-insensitive)
create unique index if not exists idx_invoices_biz_number_unique
  on public.invoices(business_id, upper(invoice_number));

-- Expenses: vendor GSTIN, recurring flag & approval status
alter table public.expenses add column if not exists vendor_gstin text not null default '';
alter table public.expenses add column if not exists recurring boolean not null default false;
alter table public.expenses add column if not exists approval_status text not null default 'approved';

-- User profiles: allow 'system' theme preference
alter table public.user_profiles drop constraint if exists user_profiles_theme_check;
alter table public.user_profiles add constraint user_profiles_theme_check
  check (theme in ('light', 'dark', 'system'));

-- Hardened append-only audit log policy (verify caller owns target business)
drop policy if exists "actors_insert_audit_logs" on public.audit_logs;
create policy "actors_insert_audit_logs" on public.audit_logs
  for insert with check (
    actor_uid = auth.uid()::text
    and exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()::text)
  );
