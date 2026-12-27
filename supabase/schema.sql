-- =============================================================================
-- BillMate AI — Supabase PostgreSQL Schema & Row Level Security (RLS) Policies
-- Run this script once inside your Supabase project: SQL Editor -> New Query.
-- Every business table is isolated to the authenticated owner (auth.uid()).
-- =============================================================================

-- 1. User Profiles
create table if not exists public.user_profiles (
  uid text primary key,
  email text not null,
  display_name text not null default '',
  photo_url text,
  default_business_id text,
  onboarding_step integer not null default 1,
  onboarding_completed boolean not null default false,
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Businesses
create table if not exists public.businesses (
  id text primary key,
  owner_id text not null,
  name text not null default 'My Business',
  owner_name text not null default '',
  email text not null default '',
  phone text not null default '',
  business_type text not null default 'Freelancer / Independent Consultant',
  business_idea text not null default '',
  gstin text not null default '',
  address text not null default '',
  state text not null default '',
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'EUR', 'GBP')),
  logo_data_url text not null default '',
  invoice_prefix text not null default 'BM',
  next_invoice_seq integer not null default 1,
  invoice_color text not null default '#14243A',
  invoice_template text not null default 'modern' check (invoice_template in ('minimal', 'modern', 'corporate', 'gst_detailed', 'freelancer')),
  allow_negative_stock boolean not null default false,
  invoice_footer text not null default 'Thank you for your business.',
  bank_name text not null default '',
  account_number text not null default '',
  ifsc_code text not null default '',
  upi_id text not null default '',
  payment_terms text not null default 'Payment due within 14 days of invoice date.',
  onboarding_step integer not null default 1,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_businesses_owner on public.businesses(owner_id);

-- 3. Business Members
create table if not exists public.business_members (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  user_id text not null,
  email text not null,
  display_name text not null default '',
  role text not null default 'staff' check (role in ('owner', 'admin', 'staff')),
  status text not null default 'invited' check (status in ('active', 'invited')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_members_business on public.business_members(business_id);
create index if not exists idx_members_user on public.business_members(user_id);

-- 4. Subscriptions
create table if not exists public.subscriptions (
  business_id text primary key references public.businesses(id) on delete cascade,
  owner_id text not null,
  plan_id text not null default 'free' check (plan_id in ('free', 'starter', 'pro', 'business')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'annual')),
  status text not null default 'active' check (status in ('active', 'cancelled', 'past_due')),
  price_inr integer not null default 0,
  invoice_limit integer not null default -1,
  ai_scan_limit integer not null default -1,
  renewal_date text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_subscriptions_owner on public.subscriptions(owner_id);

-- 5. Usage Records
create table if not exists public.usage_records (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  owner_id text not null,
  month_key text not null,
  invoices_created integer not null default 0,
  ai_scans_used integer not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists idx_usage_owner on public.usage_records(owner_id);

-- 6. Customers
create table if not exists public.customers (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  owner_id text not null,
  name text not null,
  company_name text not null default '',
  email text not null default '',
  phone text not null default '',
  billing_address text not null default '',
  shipping_address text not null default '',
  state text not null default '',
  gstin text not null default '',
  category text not null default '',
  credit_limit_paise bigint not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_customers_biz_owner on public.customers(business_id, owner_id);

-- 7. Products
create table if not exists public.products (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  owner_id text not null,
  name text not null,
  description text not null default '',
  sku text not null default '',
  hsn_sac text not null default '',
  item_type text not null default 'product' check (item_type in ('product', 'service')),
  category text not null default '',
  purchase_price_paise bigint not null default 0,
  selling_price_paise bigint not null default 0,
  tax_rate_percent numeric(6,2) not null default 0,
  unit text not null default 'pcs',
  track_inventory boolean not null default false,
  stock_quantity numeric(14,3) not null default 0,
  low_stock_threshold numeric(14,3) not null default 5,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_products_biz_owner on public.products(business_id, owner_id);

-- 8. Invoices
create table if not exists public.invoices (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  owner_id text not null,
  invoice_number text not null,
  customer_id text not null default '',
  customer_name text not null,
  customer_email text not null default '',
  customer_phone text not null default '',
  customer_address text not null default '',
  customer_state text not null default '',
  customer_gstin text not null default '',
  issue_date text not null,
  due_date text not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled')),
  tax_mode text not null default 'intra' check (tax_mode in ('intra', 'inter', 'none')),
  items jsonb not null default '[]'::jsonb,
  subtotal_paise bigint not null default 0,
  discount_paise bigint not null default 0,
  taxable_paise bigint not null default 0,
  cgst_paise bigint not null default 0,
  sgst_paise bigint not null default 0,
  igst_paise bigint not null default 0,
  total_tax_paise bigint not null default 0,
  shipping_charges_paise bigint not null default 0,
  additional_charges_paise bigint not null default 0,
  grand_total_paise bigint not null default 0,
  amount_paid_paise bigint not null default 0,
  balance_due_paise bigint not null default 0,
  template_id text not null default 'modern' check (template_id in ('minimal', 'modern', 'corporate', 'gst_detailed', 'freelancer')),
  cancel_reason text not null default '',
  credit_note_number text not null default '',
  notes text not null default '',
  payment_terms text not null default '',
  bank_details text not null default '',
  recurring boolean not null default false,
  recurring_frequency text not null default 'none' check (recurring_frequency in ('none', 'weekly', 'monthly', 'quarterly', 'yearly')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_invoices_biz_owner on public.invoices(business_id, owner_id);
create index if not exists idx_invoices_issue_date on public.invoices(issue_date desc);
create unique index if not exists idx_invoices_biz_number_unique on public.invoices(business_id, upper(invoice_number));

-- 9. Payments
create table if not exists public.payments (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  owner_id text not null,
  invoice_id text not null references public.invoices(id) on delete cascade,
  invoice_number text not null,
  customer_id text not null default '',
  customer_name text not null,
  amount_paise bigint not null default 0,
  method text not null default 'upi' check (method in ('bank_transfer', 'upi', 'cash', 'card', 'cheque', 'razorpay')),
  reference text not null default '',
  payment_date text not null,
  notes text not null default '',
  status text not null default 'recorded' check (status in ('recorded', 'verified', 'refunded', 'failed')),
  source text not null default 'manual' check (source in ('manual', 'razorpay_verified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_payments_biz_owner on public.payments(business_id, owner_id);

-- 10. Expenses
create table if not exists public.expenses (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  owner_id text not null,
  title text not null,
  category text not null default '',
  vendor text not null default '',
  vendor_gstin text not null default '',
  amount_paise bigint not null default 0,
  tax_paise bigint not null default 0,
  date text not null,
  payment_method text not null default '',
  reference text not null default '',
  recurring boolean not null default false,
  approval_status text not null default 'approved' check (approval_status in ('approved', 'pending', 'rejected')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_expenses_biz_owner on public.expenses(business_id, owner_id);

-- 11. Reminders
create table if not exists public.reminders (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  owner_id text not null,
  invoice_id text not null,
  invoice_number text not null,
  customer_id text not null default '',
  customer_name text not null,
  amount_paise bigint not null default 0,
  due_date text not null default '',
  channel text not null default 'email' check (channel in ('email', 'whatsapp')),
  template_type text not null default 'before_due' check (template_type in ('before_due', 'after_due')),
  message text not null default '',
  scheduled_date text not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'not_sent_unconfigured', 'sent', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_reminders_biz_owner on public.reminders(business_id, owner_id);

-- 12. Notification Logs
create table if not exists public.notification_logs (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  owner_id text not null,
  channel text not null check (channel in ('email', 'whatsapp', 'system')),
  recipient text not null,
  subject text not null,
  status text not null check (status in ('sent', 'not_configured', 'failed')),
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_notification_logs_biz_owner on public.notification_logs(business_id, owner_id);

-- 13. Support Tickets
create table if not exists public.support_tickets (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  owner_id text not null,
  user_email text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_tickets_biz_owner on public.support_tickets(business_id, owner_id);

-- 14. Audit Logs
create table if not exists public.audit_logs (
  id text primary key,
  business_id text not null references public.businesses(id) on delete cascade,
  actor_uid text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_business on public.audit_logs(business_id);

-- 15. Public Plan Configs
create table if not exists public.plan_configs (
  plan_id text primary key check (plan_id in ('free', 'starter', 'pro', 'business')),
  name text not null,
  tagline text not null default '',
  monthly_price_inr integer not null default 0,
  annual_price_inr integer not null default 0,
  invoice_limit integer not null default -1,
  ai_scan_limit integer not null default -1,
  team_limit integer not null default 25,
  features jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- =============================================================================
-- Enable Row Level Security (RLS) on every table
-- =============================================================================
alter table public.user_profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.usage_records enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.reminders enable row level security;
alter table public.notification_logs enable row level security;
alter table public.support_tickets enable row level security;
alter table public.audit_logs enable row level security;
alter table public.plan_configs enable row level security;

-- user_profiles: own row only
drop policy if exists "users_own_profile" on public.user_profiles;
create policy "users_own_profile" on public.user_profiles
  for all using (uid = auth.uid()::text) with check (uid = auth.uid()::text);

-- businesses: owner only
drop policy if exists "owners_manage_businesses" on public.businesses;
create policy "owners_manage_businesses" on public.businesses
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

-- business_members: business owner or the member themselves (read)
drop policy if exists "members_select_own_or_owner" on public.business_members;
create policy "members_select_own_or_owner" on public.business_members
  for select using (
    user_id = auth.uid()::text
    or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()::text)
  );
drop policy if exists "owners_manage_members" on public.business_members;
create policy "owners_manage_members" on public.business_members
  for insert with check (
    exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()::text)
  );
drop policy if exists "owners_update_members" on public.business_members;
create policy "owners_update_members" on public.business_members
  for update using (
    exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()::text)
  ) with check (
    exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()::text)
  );
drop policy if exists "owners_delete_members" on public.business_members;
create policy "owners_delete_members" on public.business_members
  for delete using (
    exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()::text)
  );

-- Owner-scoped workspace tables
drop policy if exists "owner_subscriptions" on public.subscriptions;
create policy "owner_subscriptions" on public.subscriptions
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

drop policy if exists "owner_usage_records" on public.usage_records;
create policy "owner_usage_records" on public.usage_records
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

drop policy if exists "owner_customers" on public.customers;
create policy "owner_customers" on public.customers
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

drop policy if exists "owner_products" on public.products;
create policy "owner_products" on public.products
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

drop policy if exists "owner_invoices" on public.invoices;
create policy "owner_invoices" on public.invoices
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

drop policy if exists "owner_payments" on public.payments;
create policy "owner_payments" on public.payments
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

drop policy if exists "owner_expenses" on public.expenses;
create policy "owner_expenses" on public.expenses
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

drop policy if exists "owner_reminders" on public.reminders;
create policy "owner_reminders" on public.reminders
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

drop policy if exists "owner_notification_logs" on public.notification_logs;
create policy "owner_notification_logs" on public.notification_logs
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

drop policy if exists "owner_support_tickets" on public.support_tickets;
create policy "owner_support_tickets" on public.support_tickets
  for all using (owner_id = auth.uid()::text) with check (owner_id = auth.uid()::text);

-- audit_logs: business owner read, actor insert
drop policy if exists "owners_read_audit_logs" on public.audit_logs;
create policy "owners_read_audit_logs" on public.audit_logs
  for select using (
    exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()::text)
  );
drop policy if exists "actors_insert_audit_logs" on public.audit_logs;
create policy "actors_insert_audit_logs" on public.audit_logs
  for insert with check (
    actor_uid = auth.uid()::text
    and exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()::text)
  );

-- plan_configs: public read-only
drop policy if exists "public_read_plan_configs" on public.plan_configs;
create policy "public_read_plan_configs" on public.plan_configs
  for select using (true);
