/**
 * Supabase PostgreSQL data adapter for BillMate AI.
 * Active whenever VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.
 * Every query relies on Row Level Security defined in supabase/schema.sql.
 */
import { supabase } from '../lib/supabase';
import type {
  AuditLog,
  Business,
  BusinessMember,
  Customer,
  Expense,
  Invoice,
  InvoiceLineItem,
  NotificationLog,
  PaymentRecord,
  PlanConfig,
  Product,
  ReminderRecord,
  SubscriptionRecord,
  SupportTicket,
  UsageRecord,
  UserProfile,
} from '../types/models';
import { generateDocId } from '../utils/validation';
import { getMonthKey } from '../utils/formatters';

function client() {
  if (!supabase) throw new Error('Supabase client is not configured.');
  return supabase;
}

function assertNoError(error: { message: string } | null, context: string): void {
  if (error) throw new Error(`${context}: ${error.message}`);
}

type Row = Record<string, unknown>;

const mapUserProfile = (r: Row): UserProfile => ({
  uid: String(r.uid),
  email: String(r.email || ''),
  displayName: String(r.display_name || ''),
  photoURL: r.photo_url ? String(r.photo_url) : undefined,
  defaultBusinessId: r.default_business_id ? String(r.default_business_id) : undefined,
  onboardingStep: Number(r.onboarding_step || 1),
  onboardingCompleted: Boolean(r.onboarding_completed),
  theme: r.theme === 'dark' || r.theme === 'system' ? r.theme : 'light',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapBusiness = (r: Row): Business => ({
  id: String(r.id),
  ownerId: String(r.owner_id),
  name: String(r.name || ''),
  ownerName: String(r.owner_name || ''),
  email: String(r.email || ''),
  phone: String(r.phone || ''),
  businessType: String(r.business_type || ''),
  businessIdea: String(r.business_idea || ''),
  gstin: String(r.gstin || ''),
  address: String(r.address || ''),
  state: String(r.state || ''),
  currency: (r.currency as Business['currency']) || 'INR',
  logoDataUrl: String(r.logo_data_url || ''),
  invoicePrefix: String(r.invoice_prefix || 'BM'),
  nextInvoiceSeq: Number(r.next_invoice_seq || 1),
  invoiceColor: String(r.invoice_color || '#14243A'),
  invoiceTemplate: (r.invoice_template as Business['invoiceTemplate']) || 'modern',
  allowNegativeStock: Boolean(r.allow_negative_stock),
  invoiceFooter: String(r.invoice_footer || ''),
  bankName: String(r.bank_name || ''),
  accountNumber: String(r.account_number || ''),
  ifscCode: String(r.ifsc_code || ''),
  upiId: String(r.upi_id || ''),
  paymentTerms: String(r.payment_terms || ''),
  onboardingStep: Number(r.onboarding_step || 1),
  onboardingCompleted: Boolean(r.onboarding_completed),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapMember = (r: Row): BusinessMember => ({
  id: String(r.id),
  businessId: String(r.business_id),
  userId: String(r.user_id),
  email: String(r.email || ''),
  displayName: String(r.display_name || ''),
  role: (r.role as BusinessMember['role']) || 'staff',
  status: (r.status as BusinessMember['status']) || 'invited',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapCustomer = (r: Row): Customer => ({
  id: String(r.id),
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  name: String(r.name || ''),
  companyName: String(r.company_name || ''),
  email: String(r.email || ''),
  phone: String(r.phone || ''),
  billingAddress: String(r.billing_address || ''),
  shippingAddress: String(r.shipping_address || ''),
  state: String(r.state || ''),
  gstin: String(r.gstin || ''),
  category: String(r.category || ''),
  creditLimitPaise: Number(r.credit_limit_paise || 0),
  notes: String(r.notes || ''),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapProduct = (r: Row): Product => ({
  id: String(r.id),
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  name: String(r.name || ''),
  description: String(r.description || ''),
  sku: String(r.sku || ''),
  hsnSac: String(r.hsn_sac || ''),
  itemType: r.item_type === 'service' ? 'service' : 'product',
  category: String(r.category || ''),
  purchasePricePaise: Number(r.purchase_price_paise || 0),
  sellingPricePaise: Number(r.selling_price_paise || 0),
  taxRatePercent: Number(r.tax_rate_percent || 0),
  unit: String(r.unit || 'pcs'),
  trackInventory: Boolean(r.track_inventory),
  stockQuantity: Number(r.stock_quantity || 0),
  lowStockThreshold: Number(r.low_stock_threshold ?? 5),
  active: Boolean(r.active),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapInvoice = (r: Row): Invoice => ({
  id: String(r.id),
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  invoiceNumber: String(r.invoice_number || ''),
  customerId: String(r.customer_id || ''),
  customerName: String(r.customer_name || ''),
  customerEmail: String(r.customer_email || ''),
  customerPhone: String(r.customer_phone || ''),
  customerAddress: String(r.customer_address || ''),
  customerState: String(r.customer_state || ''),
  customerGstin: String(r.customer_gstin || ''),
  issueDate: String(r.issue_date || ''),
  dueDate: String(r.due_date || ''),
  status: (r.status as Invoice['status']) || 'draft',
  taxMode: (r.tax_mode as Invoice['taxMode']) || 'intra',
  items: Array.isArray(r.items) ? (r.items as InvoiceLineItem[]) : [],
  subtotalPaise: Number(r.subtotal_paise || 0),
  discountPaise: Number(r.discount_paise || 0),
  taxablePaise: Number(r.taxable_paise || 0),
  cgstPaise: Number(r.cgst_paise || 0),
  sgstPaise: Number(r.sgst_paise || 0),
  igstPaise: Number(r.igst_paise || 0),
  totalTaxPaise: Number(r.total_tax_paise || 0),
  shippingChargesPaise: Number(r.shipping_charges_paise || 0),
  additionalChargesPaise: Number(r.additional_charges_paise || 0),
  grandTotalPaise: Number(r.grand_total_paise || 0),
  amountPaidPaise: Number(r.amount_paid_paise || 0),
  balanceDuePaise: Number(r.balance_due_paise || 0),
  templateId: (r.template_id as Invoice['templateId']) || 'modern',
  cancelReason: r.cancel_reason ? String(r.cancel_reason) : undefined,
  creditNoteNumber: r.credit_note_number ? String(r.credit_note_number) : undefined,
  notes: String(r.notes || ''),
  paymentTerms: String(r.payment_terms || ''),
  bankDetails: String(r.bank_details || ''),
  recurring: Boolean(r.recurring),
  recurringFrequency: (r.recurring_frequency as Invoice['recurringFrequency']) || 'none',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapPayment = (r: Row): PaymentRecord => ({
  id: String(r.id),
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  invoiceId: String(r.invoice_id),
  invoiceNumber: String(r.invoice_number || ''),
  customerId: String(r.customer_id || ''),
  customerName: String(r.customer_name || ''),
  amountPaise: Number(r.amount_paise || 0),
  method: (r.method as PaymentRecord['method']) || 'upi',
  reference: String(r.reference || ''),
  paymentDate: String(r.payment_date || ''),
  notes: String(r.notes || ''),
  status: (r.status as PaymentRecord['status']) || 'recorded',
  source: (r.source as PaymentRecord['source']) || 'manual',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapExpense = (r: Row): Expense => ({
  id: String(r.id),
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  title: String(r.title || ''),
  category: String(r.category || ''),
  vendor: String(r.vendor || ''),
  vendorGstin: String(r.vendor_gstin || ''),
  amountPaise: Number(r.amount_paise || 0),
  taxPaise: Number(r.tax_paise || 0),
  date: String(r.date || ''),
  paymentMethod: String(r.payment_method || ''),
  reference: String(r.reference || ''),
  recurring: Boolean(r.recurring),
  approvalStatus: (r.approval_status as Expense['approvalStatus']) || 'approved',
  notes: String(r.notes || ''),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapReminder = (r: Row): ReminderRecord => ({
  id: String(r.id),
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  invoiceId: String(r.invoice_id),
  invoiceNumber: String(r.invoice_number || ''),
  customerId: String(r.customer_id || ''),
  customerName: String(r.customer_name || ''),
  amountPaise: Number(r.amount_paise || 0),
  dueDate: String(r.due_date || ''),
  channel: (r.channel as ReminderRecord['channel']) || 'email',
  templateType: (r.template_type as ReminderRecord['templateType']) || 'before_due',
  message: String(r.message || ''),
  scheduledDate: String(r.scheduled_date || ''),
  status: (r.status as ReminderRecord['status']) || 'scheduled',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapNotificationLog = (r: Row): NotificationLog => ({
  id: String(r.id),
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  channel: (r.channel as NotificationLog['channel']) || 'system',
  recipient: String(r.recipient || ''),
  subject: String(r.subject || ''),
  status: (r.status as NotificationLog['status']) || 'not_configured',
  detail: String(r.detail || ''),
  createdAt: r.created_at,
});

const mapSubscription = (r: Row): SubscriptionRecord => ({
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  planId: (r.plan_id as SubscriptionRecord['planId']) || 'free',
  billingCycle: (r.billing_cycle as SubscriptionRecord['billingCycle']) || 'monthly',
  status: (r.status as SubscriptionRecord['status']) || 'active',
  priceInr: Number(r.price_inr || 0),
  invoiceLimit: Number(r.invoice_limit ?? -1),
  aiScanLimit: Number(r.ai_scan_limit ?? -1),
  renewalDate: String(r.renewal_date || ''),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapUsage = (r: Row): UsageRecord => ({
  id: String(r.id),
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  monthKey: String(r.month_key || ''),
  invoicesCreated: Number(r.invoices_created || 0),
  aiScansUsed: Number(r.ai_scans_used || 0),
  updatedAt: r.updated_at,
});

const mapTicket = (r: Row): SupportTicket => ({
  id: String(r.id),
  businessId: String(r.business_id),
  ownerId: String(r.owner_id),
  userEmail: String(r.user_email || ''),
  subject: String(r.subject || ''),
  message: String(r.message || ''),
  status: (r.status as SupportTicket['status']) || 'open',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapAudit = (r: Row): AuditLog => ({
  id: String(r.id),
  businessId: String(r.business_id),
  actorUid: String(r.actor_uid || ''),
  action: String(r.action || ''),
  entityType: String(r.entity_type || ''),
  entityId: String(r.entity_id || ''),
  summary: String(r.summary || ''),
  createdAt: r.created_at,
});

const mapPlan = (r: Row): PlanConfig => ({
  planId: r.plan_id as PlanConfig['planId'],
  name: String(r.name || ''),
  tagline: String(r.tagline || ''),
  monthlyPriceInr: Number(r.monthly_price_inr || 0),
  annualPriceInr: Number(r.annual_price_inr || 0),
  invoiceLimit: Number(r.invoice_limit ?? -1),
  aiScanLimit: Number(r.ai_scan_limit ?? -1),
  teamLimit: Number(r.team_limit ?? 25),
  features: Array.isArray(r.features) ? (r.features as string[]) : [],
});

// ---- Users ----
export async function sbGetUserProfile(uid: string): Promise<UserProfile | null> {
  const { data, error } = await client().from('user_profiles').select('*').eq('uid', uid).maybeSingle();
  assertNoError(error, 'Load user profile');
  return data ? mapUserProfile(data as Row) : null;
}

export async function sbDeleteUserProfile(uid: string): Promise<void> {
  const { error } = await client().from('user_profiles').delete().eq('uid', uid);
  assertNoError(error, 'Delete user profile');
}

export async function sbEnsureUserProfile(input: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
}): Promise<UserProfile> {
  const existing = await sbGetUserProfile(input.uid);
  if (existing) return existing;

  const row = {
    uid: input.uid,
    email: input.email.slice(0, 200),
    display_name: (input.displayName || input.email.split('@')[0] || 'User').slice(0, 120),
    photo_url: input.photoURL ? input.photoURL.slice(0, 600) : null,
    onboarding_step: 1,
    onboarding_completed: false,
    theme: 'light',
  };
  const { data, error } = await client().from('user_profiles').insert(row).select('*').single();
  assertNoError(error, 'Create user profile');
  return mapUserProfile(data as Row);
}

export async function sbUpdateUserProfile(uid: string, patch: Partial<UserProfile>): Promise<void> {
  const row: Row = { updated_at: new Date().toISOString() };
  if (patch.displayName !== undefined) row.display_name = patch.displayName.slice(0, 120);
  if (patch.photoURL !== undefined) row.photo_url = patch.photoURL.slice(0, 600);
  if (patch.defaultBusinessId !== undefined) row.default_business_id = patch.defaultBusinessId;
  if (patch.onboardingStep !== undefined) row.onboarding_step = patch.onboardingStep;
  if (patch.onboardingCompleted !== undefined) row.onboarding_completed = patch.onboardingCompleted;
  if (patch.theme !== undefined) row.theme = patch.theme;

  const { error } = await client().from('user_profiles').update(row).eq('uid', uid);
  assertNoError(error, 'Update user profile');
}

// ---- Businesses ----
export async function sbGetBusiness(businessId: string): Promise<Business | null> {
  const { data, error } = await client().from('businesses').select('*').eq('id', businessId).maybeSingle();
  assertNoError(error, 'Load business');
  return data ? mapBusiness(data as Row) : null;
}

export async function sbListUserBusinesses(uid: string): Promise<Business[]> {
  const { data, error } = await client().from('businesses').select('*').eq('owner_id', uid).limit(20);
  assertNoError(error, 'List businesses');
  return (data || []).map((r) => mapBusiness(r as Row));
}

export async function sbCreateOrSaveBusinessDraft(
  uid: string,
  userEmail: string,
  userDisplayName: string,
  data: Partial<Business> & { id?: string }
): Promise<Business> {
  const businessId = data.id || generateDocId('biz');
  const existing = data.id ? await sbGetBusiness(data.id) : null;

  if (!existing) {
    const row = {
      id: businessId,
      owner_id: uid,
      name: (data.name || 'My Business').trim().slice(0, 160),
      owner_name: (data.ownerName || userDisplayName || '').trim().slice(0, 120),
      email: (data.email || userEmail || '').trim().slice(0, 200),
      phone: (data.phone || '').trim().slice(0, 32),
      business_type: (data.businessType || 'Freelancer / Independent Consultant').slice(0, 80),
      business_idea: (data.businessIdea || '').trim().slice(0, 500),
      gstin: data.gstin ? data.gstin.trim().toUpperCase().slice(0, 15) : '',
      address: (data.address || '').trim().slice(0, 500),
      state: (data.state || '').trim().slice(0, 80),
      currency: data.currency || 'INR',
      logo_data_url: data.logoDataUrl || '',
      invoice_prefix: (data.invoicePrefix || 'BM').trim().slice(0, 20),
      next_invoice_seq: data.nextInvoiceSeq || 1,
      invoice_color: data.invoiceColor || '#14243A',
      invoice_template: data.invoiceTemplate || 'modern',
      allow_negative_stock: Boolean(data.allowNegativeStock),
      invoice_footer: data.invoiceFooter || 'Thank you for your business.',
      bank_name: (data.bankName || '').slice(0, 120),
      account_number: (data.accountNumber || '').slice(0, 60),
      ifsc_code: (data.ifscCode || '').slice(0, 20),
      upi_id: (data.upiId || '').slice(0, 100),
      payment_terms: (data.paymentTerms || 'Payment due within 14 days of invoice date.').slice(0, 500),
      onboarding_step: data.onboardingStep || 1,
      onboarding_completed: Boolean(data.onboardingCompleted),
    };
    const { data: inserted, error } = await client().from('businesses').insert(row).select('*').single();
    assertNoError(error, 'Create business');

    const memberId = `${businessId}_${uid}`;
    await client().from('business_members').upsert({
      id: memberId,
      business_id: businessId,
      user_id: uid,
      email: userEmail.slice(0, 200),
      display_name: (userDisplayName || userEmail.split('@')[0] || 'Owner').slice(0, 120),
      role: 'owner',
      status: 'active',
    });

    await client().from('subscriptions').upsert({
      business_id: businessId,
      owner_id: uid,
      plan_id: 'free',
      billing_cycle: 'monthly',
      status: 'active',
      price_inr: 0,
      invoice_limit: -1,
      ai_scan_limit: -1,
      renewal_date: '',
    });

    await sbUpdateUserProfile(uid, {
      defaultBusinessId: businessId,
      onboardingStep: data.onboardingStep || 1,
      onboardingCompleted: Boolean(data.onboardingCompleted),
    });

    return mapBusiness(inserted as Row);
  }

  await sbUpdateBusinessSettings(businessId, data);
  const updatedPatch: Row = { updated_at: new Date().toISOString() };
  if (data.onboardingStep !== undefined) updatedPatch.onboarding_step = data.onboardingStep;
  if (data.onboardingCompleted !== undefined) updatedPatch.onboarding_completed = data.onboardingCompleted;
  if (Object.keys(updatedPatch).length > 1) {
    const { error } = await client().from('businesses').update(updatedPatch).eq('id', businessId);
    assertNoError(error, 'Update business onboarding');
    await sbUpdateUserProfile(uid, {
      defaultBusinessId: businessId,
      onboardingStep: data.onboardingStep ?? existing.onboardingStep,
      onboardingCompleted: data.onboardingCompleted ?? existing.onboardingCompleted,
    });
  }
  return (await sbGetBusiness(businessId)) || existing;
}

export async function sbUpdateBusinessSettings(businessId: string, patch: Partial<Business>): Promise<void> {
  const row: Row = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name.trim().slice(0, 160);
  if (patch.ownerName !== undefined) row.owner_name = patch.ownerName.trim().slice(0, 120);
  if (patch.email !== undefined) row.email = patch.email.trim().slice(0, 200);
  if (patch.phone !== undefined) row.phone = patch.phone.trim().slice(0, 32);
  if (patch.businessType !== undefined) row.business_type = patch.businessType.slice(0, 80);
  if (patch.businessIdea !== undefined) row.business_idea = patch.businessIdea.trim().slice(0, 500);
  if (patch.gstin !== undefined) row.gstin = patch.gstin.trim().toUpperCase().slice(0, 15);
  if (patch.address !== undefined) row.address = patch.address.trim().slice(0, 500);
  if (patch.state !== undefined) row.state = patch.state.trim().slice(0, 80);
  if (patch.currency !== undefined) row.currency = patch.currency;
  if (patch.logoDataUrl !== undefined) row.logo_data_url = patch.logoDataUrl;
  if (patch.invoicePrefix !== undefined) row.invoice_prefix = patch.invoicePrefix.trim().slice(0, 20);
  if (patch.nextInvoiceSeq !== undefined) row.next_invoice_seq = patch.nextInvoiceSeq;
  if (patch.invoiceColor !== undefined) row.invoice_color = patch.invoiceColor.slice(0, 20);
  if (patch.invoiceTemplate !== undefined) row.invoice_template = patch.invoiceTemplate;
  if (patch.allowNegativeStock !== undefined) row.allow_negative_stock = Boolean(patch.allowNegativeStock);
  if (patch.invoiceFooter !== undefined) row.invoice_footer = patch.invoiceFooter.slice(0, 300);
  if (patch.bankName !== undefined) row.bank_name = patch.bankName.slice(0, 120);
  if (patch.accountNumber !== undefined) row.account_number = patch.accountNumber.slice(0, 60);
  if (patch.ifscCode !== undefined) row.ifsc_code = patch.ifscCode.slice(0, 20);
  if (patch.upiId !== undefined) row.upi_id = patch.upiId.slice(0, 100);
  if (patch.paymentTerms !== undefined) row.payment_terms = patch.paymentTerms.slice(0, 500);

  const { error } = await client().from('businesses').update(row).eq('id', businessId);
  assertNoError(error, 'Update business settings');
}

// ---- Audit Logs ----
export async function sbWriteAuditLog(
  businessId: string,
  actorUid: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
): Promise<void> {
  await client().from('audit_logs').insert({
    id: generateDocId('aud'),
    business_id: businessId,
    actor_uid: actorUid,
    action: action.slice(0, 80),
    entity_type: entityType.slice(0, 60),
    entity_id: entityId.slice(0, 128),
    summary: summary.slice(0, 300),
  });
}

// ---- Customers ----
export async function sbListCustomers(businessId: string, ownerId: string): Promise<Customer[]> {
  const { data, error } = await client()
    .from('customers')
    .select('*')
    .eq('business_id', businessId)
    .eq('owner_id', ownerId)
    .limit(200);
  assertNoError(error, 'List customers');
  return (data || []).map((r) => mapCustomer(r as Row));
}

export async function sbSaveCustomer(
  customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = customer.id || generateDocId('cust');
  const row = {
    name: customer.name.trim().slice(0, 160),
    company_name: (customer.companyName || '').trim().slice(0, 160),
    email: customer.email.trim().slice(0, 200),
    phone: customer.phone.trim().slice(0, 32),
    billing_address: (customer.billingAddress || '').trim().slice(0, 500),
    shipping_address: (customer.shippingAddress || '').trim().slice(0, 500),
    state: (customer.state || '').trim().slice(0, 80),
    gstin: (customer.gstin || '').trim().toUpperCase().slice(0, 15),
    category: (customer.category || '').trim().slice(0, 80),
    credit_limit_paise: Math.max(0, Math.round(customer.creditLimitPaise || 0)),
    notes: (customer.notes || '').trim().slice(0, 1000),
    updated_at: new Date().toISOString(),
  };
  if (!customer.id) {
    const { error } = await client().from('customers').insert({
      id,
      business_id: customer.businessId,
      owner_id: customer.ownerId,
      ...row,
    });
    assertNoError(error, 'Create customer');
    void sbWriteAuditLog(customer.businessId, customer.ownerId, 'create', 'customer', id, `Added customer ${customer.name}`);
  } else {
    const { error } = await client().from('customers').update(row).eq('id', id);
    assertNoError(error, 'Update customer');
    void sbWriteAuditLog(customer.businessId, customer.ownerId, 'update', 'customer', id, `Updated customer ${customer.name}`);
  }
  return id;
}

export async function sbDeleteCustomer(customerId: string): Promise<void> {
  const { error } = await client().from('customers').delete().eq('id', customerId);
  assertNoError(error, 'Delete customer');
}

// ---- Products ----
export async function sbListProducts(businessId: string, ownerId: string): Promise<Product[]> {
  const { data, error } = await client()
    .from('products')
    .select('*')
    .eq('business_id', businessId)
    .eq('owner_id', ownerId)
    .limit(200);
  assertNoError(error, 'List products');
  return (data || []).map((r) => mapProduct(r as Row));
}

export async function sbSaveProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = product.id || generateDocId('prod');
  const row = {
    name: product.name.trim().slice(0, 160),
    description: (product.description || '').trim().slice(0, 500),
    sku: (product.sku || '').trim().slice(0, 64),
    hsn_sac: (product.hsnSac || '').trim().slice(0, 20),
    item_type: product.itemType === 'service' ? 'service' : 'product',
    category: (product.category || '').trim().slice(0, 80),
    purchase_price_paise: Math.max(0, Math.round(product.purchasePricePaise || 0)),
    selling_price_paise: Math.max(0, Math.round(product.sellingPricePaise)),
    tax_rate_percent: Math.max(0, Math.min(100, Number(product.taxRatePercent))),
    unit: (product.unit || 'pcs').trim().slice(0, 30),
    track_inventory: Boolean(product.trackInventory),
    stock_quantity: Number.isFinite(product.stockQuantity) ? Number(product.stockQuantity) : 0,
    low_stock_threshold: Number.isFinite(product.lowStockThreshold) ? Math.max(0, Number(product.lowStockThreshold)) : 5,
    active: Boolean(product.active),
    updated_at: new Date().toISOString(),
  };
  if (!product.id) {
    const { error } = await client().from('products').insert({
      id,
      business_id: product.businessId,
      owner_id: product.ownerId,
      ...row,
    });
    assertNoError(error, 'Create product');
  } else {
    const { error } = await client().from('products').update(row).eq('id', id);
    assertNoError(error, 'Update product');
  }
  return id;
}

export async function sbDeleteProduct(productId: string): Promise<void> {
  const { error } = await client().from('products').delete().eq('id', productId);
  assertNoError(error, 'Delete product');
}

// ---- Invoices ----
export async function sbListInvoices(businessId: string, ownerId: string): Promise<Invoice[]> {
  const { data, error } = await client()
    .from('invoices')
    .select('*')
    .eq('business_id', businessId)
    .eq('owner_id', ownerId)
    .order('issue_date', { ascending: false })
    .limit(300);
  assertNoError(error, 'List invoices');
  return (data || []).map((r) => mapInvoice(r as Row));
}

export async function sbGetInvoiceById(invoiceId: string): Promise<Invoice | null> {
  const { data, error } = await client().from('invoices').select('*').eq('id', invoiceId).maybeSingle();
  assertNoError(error, 'Load invoice');
  return data ? mapInvoice(data as Row) : null;
}

export async function sbSaveInvoice(
  invoice: Omit<Invoice, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  incrementBusinessSeq?: { businessId: string; nextSeq: number }
): Promise<string> {
  const id = invoice.id || generateDocId('inv');
  const row = {
    invoice_number: invoice.invoiceNumber.trim().slice(0, 64),
    customer_id: invoice.customerId || '',
    customer_name: invoice.customerName.trim().slice(0, 160),
    customer_email: (invoice.customerEmail || '').trim().slice(0, 200),
    customer_phone: (invoice.customerPhone || '').trim().slice(0, 32),
    customer_address: (invoice.customerAddress || '').trim().slice(0, 500),
    customer_state: (invoice.customerState || '').trim().slice(0, 80),
    customer_gstin: (invoice.customerGstin || '').trim().toUpperCase().slice(0, 15),
    issue_date: invoice.issueDate.slice(0, 32),
    due_date: invoice.dueDate.slice(0, 32),
    status: invoice.status,
    tax_mode: invoice.taxMode,
    items: invoice.items.slice(0, 50),
    subtotal_paise: Math.round(invoice.subtotalPaise),
    discount_paise: Math.round(invoice.discountPaise),
    taxable_paise: Math.round(invoice.taxablePaise),
    cgst_paise: Math.round(invoice.cgstPaise),
    sgst_paise: Math.round(invoice.sgstPaise),
    igst_paise: Math.round(invoice.igstPaise),
    total_tax_paise: Math.round(invoice.totalTaxPaise),
    shipping_charges_paise: Math.max(0, Math.round(invoice.shippingChargesPaise || 0)),
    additional_charges_paise: Math.max(0, Math.round(invoice.additionalChargesPaise || 0)),
    grand_total_paise: Math.round(invoice.grandTotalPaise),
    amount_paid_paise: Math.round(invoice.amountPaidPaise),
    balance_due_paise: Math.round(invoice.balanceDuePaise),
    template_id: invoice.templateId || 'modern',
    cancel_reason: (invoice.cancelReason || '').slice(0, 300),
    credit_note_number: (invoice.creditNoteNumber || '').slice(0, 64),
    notes: (invoice.notes || '').slice(0, 1000),
    payment_terms: (invoice.paymentTerms || '').slice(0, 500),
    bank_details: (invoice.bankDetails || '').slice(0, 500),
    recurring: Boolean(invoice.recurring),
    recurring_frequency: invoice.recurringFrequency || 'none',
    updated_at: new Date().toISOString(),
  };

  if (!invoice.id) {
    const { error } = await client().from('invoices').insert({
      id,
      business_id: invoice.businessId,
      owner_id: invoice.ownerId,
      ...row,
    });
    assertNoError(error, 'Create invoice');
    if (incrementBusinessSeq) {
      await client()
        .from('businesses')
        .update({ next_invoice_seq: incrementBusinessSeq.nextSeq, updated_at: new Date().toISOString() })
        .eq('id', incrementBusinessSeq.businessId);
    }
    await sbIncrementUsageCounter(invoice.businessId, invoice.ownerId, 'invoicesCreated');
    void sbWriteAuditLog(invoice.businessId, invoice.ownerId, 'create', 'invoice', id, `Created invoice ${invoice.invoiceNumber}`);
  } else {
    const { error } = await client().from('invoices').update(row).eq('id', id);
    assertNoError(error, 'Update invoice');
    void sbWriteAuditLog(invoice.businessId, invoice.ownerId, 'update', 'invoice', id, `Updated invoice ${invoice.invoiceNumber}`);
  }
  return id;
}

export async function sbUpdateInvoiceStatus(
  invoiceId: string,
  status: Invoice['status'],
  amountPaidPaise: number,
  balanceDuePaise: number,
  meta?: { cancelReason?: string; creditNoteNumber?: string }
): Promise<void> {
  const row: Row = {
    status,
    amount_paid_paise: Math.round(amountPaidPaise),
    balance_due_paise: Math.round(balanceDuePaise),
    updated_at: new Date().toISOString(),
  };
  if (meta?.cancelReason !== undefined) row.cancel_reason = meta.cancelReason.slice(0, 300);
  if (meta?.creditNoteNumber !== undefined) row.credit_note_number = meta.creditNoteNumber.slice(0, 64);

  const { error } = await client().from('invoices').update(row).eq('id', invoiceId);
  assertNoError(error, 'Update invoice status');
}

export async function sbDeleteDraftInvoice(invoiceId: string): Promise<void> {
  const { error } = await client().from('invoices').delete().eq('id', invoiceId);
  assertNoError(error, 'Delete invoice');
}

// ---- Payments ----
export async function sbListPayments(businessId: string, ownerId: string): Promise<PaymentRecord[]> {
  const { data, error } = await client()
    .from('payments')
    .select('*')
    .eq('business_id', businessId)
    .eq('owner_id', ownerId)
    .order('payment_date', { ascending: false })
    .limit(300);
  assertNoError(error, 'List payments');
  return (data || []).map((r) => mapPayment(r as Row));
}

export async function sbRecordManualPayment(
  payment: Omit<PaymentRecord, 'id' | 'source' | 'status' | 'createdAt' | 'updatedAt'>,
  updatedInvoice: { amountPaidPaise: number; balanceDuePaise: number; status: Invoice['status'] }
): Promise<string> {
  const id = generateDocId('pay');
  const { error } = await client().from('payments').insert({
    id,
    business_id: payment.businessId,
    owner_id: payment.ownerId,
    invoice_id: payment.invoiceId,
    invoice_number: payment.invoiceNumber.slice(0, 64),
    customer_id: payment.customerId || '',
    customer_name: payment.customerName.slice(0, 160),
    amount_paise: Math.round(payment.amountPaise),
    method: payment.method,
    reference: (payment.reference || '').slice(0, 128),
    payment_date: payment.paymentDate.slice(0, 32),
    notes: (payment.notes || '').slice(0, 500),
    status: 'recorded',
    source: 'manual',
  });
  assertNoError(error, 'Record payment');

  await sbUpdateInvoiceStatus(
    payment.invoiceId,
    updatedInvoice.status,
    updatedInvoice.amountPaidPaise,
    updatedInvoice.balanceDuePaise
  );
  void sbWriteAuditLog(
    payment.businessId,
    payment.ownerId,
    'record_payment',
    'payment',
    id,
    `Recorded manual payment on ${payment.invoiceNumber}`
  );
  return id;
}

export async function sbUpdatePaymentStatus(paymentId: string, status: PaymentRecord['status']): Promise<void> {
  const { error } = await client()
    .from('payments')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', paymentId);
  assertNoError(error, 'Update payment status');
}

// ---- Expenses ----
export async function sbListExpenses(businessId: string, ownerId: string): Promise<Expense[]> {
  const { data, error } = await client()
    .from('expenses')
    .select('*')
    .eq('business_id', businessId)
    .eq('owner_id', ownerId)
    .order('date', { ascending: false })
    .limit(250);
  assertNoError(error, 'List expenses');
  return (data || []).map((r) => mapExpense(r as Row));
}

export async function sbSaveExpense(
  expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = expense.id || generateDocId('exp');
  const row = {
    title: expense.title.trim().slice(0, 160),
    category: expense.category.trim().slice(0, 80),
    vendor: expense.vendor.trim().slice(0, 160),
    vendor_gstin: (expense.vendorGstin || '').trim().toUpperCase().slice(0, 15),
    amount_paise: Math.max(0, Math.round(expense.amountPaise)),
    tax_paise: Math.max(0, Math.round(expense.taxPaise)),
    date: expense.date.slice(0, 32),
    payment_method: (expense.paymentMethod || '').slice(0, 40),
    reference: (expense.reference || '').slice(0, 120),
    recurring: Boolean(expense.recurring),
    approval_status: expense.approvalStatus || 'approved',
    notes: (expense.notes || '').slice(0, 1000),
    updated_at: new Date().toISOString(),
  };
  if (!expense.id) {
    const { error } = await client().from('expenses').insert({
      id,
      business_id: expense.businessId,
      owner_id: expense.ownerId,
      ...row,
    });
    assertNoError(error, 'Create expense');
  } else {
    const { error } = await client().from('expenses').update(row).eq('id', id);
    assertNoError(error, 'Update expense');
  }
  return id;
}

export async function sbDeleteExpense(expenseId: string): Promise<void> {
  const { error } = await client().from('expenses').delete().eq('id', expenseId);
  assertNoError(error, 'Delete expense');
}

// ---- Reminders & Notification Logs ----
export async function sbListReminders(businessId: string, ownerId: string): Promise<ReminderRecord[]> {
  const { data, error } = await client()
    .from('reminders')
    .select('*')
    .eq('business_id', businessId)
    .eq('owner_id', ownerId)
    .limit(150);
  assertNoError(error, 'List reminders');
  return (data || []).map((r) => mapReminder(r as Row));
}

export async function sbSaveReminder(
  reminder: Omit<ReminderRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = reminder.id || generateDocId('rem');
  if (!reminder.id) {
    const { error } = await client().from('reminders').insert({
      id,
      business_id: reminder.businessId,
      owner_id: reminder.ownerId,
      invoice_id: reminder.invoiceId,
      invoice_number: reminder.invoiceNumber.slice(0, 64),
      customer_id: reminder.customerId || '',
      customer_name: reminder.customerName.slice(0, 160),
      amount_paise: Math.round(reminder.amountPaise),
      due_date: (reminder.dueDate || '').slice(0, 32),
      channel: reminder.channel,
      template_type: reminder.templateType,
      message: reminder.message.slice(0, 1000),
      scheduled_date: reminder.scheduledDate.slice(0, 32),
      status: reminder.status,
    });
    assertNoError(error, 'Create reminder');
  } else {
    const { error } = await client()
      .from('reminders')
      .update({
        status: reminder.status,
        scheduled_date: reminder.scheduledDate.slice(0, 32),
        message: reminder.message.slice(0, 1000),
        channel: reminder.channel,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    assertNoError(error, 'Update reminder');
  }
  return id;
}

export async function sbDeleteReminder(reminderId: string): Promise<void> {
  const { error } = await client().from('reminders').delete().eq('id', reminderId);
  assertNoError(error, 'Delete reminder');
}

export async function sbListNotificationLogs(businessId: string, ownerId: string): Promise<NotificationLog[]> {
  const { data, error } = await client()
    .from('notification_logs')
    .select('*')
    .eq('business_id', businessId)
    .eq('owner_id', ownerId)
    .limit(100);
  assertNoError(error, 'List notification logs');
  return (data || []).map((r) => mapNotificationLog(r as Row));
}

export async function sbWriteNotificationLog(
  log: Omit<NotificationLog, 'id' | 'createdAt'>
): Promise<void> {
  const { error } = await client().from('notification_logs').insert({
    id: generateDocId('nlog'),
    business_id: log.businessId,
    owner_id: log.ownerId,
    channel: log.channel,
    recipient: log.recipient.slice(0, 200),
    subject: log.subject.slice(0, 200),
    status: log.status,
    detail: (log.detail || '').slice(0, 500),
  });
  assertNoError(error, 'Write notification log');
}

// ---- Subscriptions & Usage ----
export async function sbGetSubscription(businessId: string): Promise<SubscriptionRecord | null> {
  const { data, error } = await client()
    .from('subscriptions')
    .select('*')
    .eq('business_id', businessId)
    .maybeSingle();
  assertNoError(error, 'Load subscription');
  return data ? mapSubscription(data as Row) : null;
}

export async function sbCancelOrDowngradeSubscription(
  businessId: string,
  action: 'free' | 'cancel'
): Promise<void> {
  const { error } = await client()
    .from('subscriptions')
    .update({
      plan_id: 'free',
      price_inr: 0,
      invoice_limit: -1,
      ai_scan_limit: -1,
      status: action === 'cancel' ? 'cancelled' : 'active',
      updated_at: new Date().toISOString(),
    })
    .eq('business_id', businessId);
  assertNoError(error, 'Update subscription');
}

export async function sbGetUsageRecord(
  businessId: string,
  ownerId: string,
  monthKey = getMonthKey()
): Promise<UsageRecord> {
  const id = `${businessId}_${monthKey}`;
  const { data, error } = await client().from('usage_records').select('*').eq('id', id).maybeSingle();
  assertNoError(error, 'Load usage record');
  if (data) return mapUsage(data as Row);
  return { id, businessId, ownerId, monthKey, invoicesCreated: 0, aiScansUsed: 0 };
}

export async function sbIncrementUsageCounter(
  businessId: string,
  ownerId: string,
  field: 'invoicesCreated' | 'aiScansUsed'
): Promise<void> {
  const monthKey = getMonthKey();
  const id = `${businessId}_${monthKey}`;
  const existing = await sbGetUsageRecord(businessId, ownerId, monthKey);
  const { error } = await client().from('usage_records').upsert({
    id,
    business_id: businessId,
    owner_id: ownerId,
    month_key: monthKey,
    invoices_created: existing.invoicesCreated + (field === 'invoicesCreated' ? 1 : 0),
    ai_scans_used: existing.aiScansUsed + (field === 'aiScansUsed' ? 1 : 0),
    updated_at: new Date().toISOString(),
  });
  assertNoError(error, 'Increment usage');
}

// ---- Team Members ----
export async function sbListBusinessMembers(businessId: string): Promise<BusinessMember[]> {
  const { data, error } = await client()
    .from('business_members')
    .select('*')
    .eq('business_id', businessId)
    .limit(50);
  assertNoError(error, 'List business members');
  return (data || []).map((r) => mapMember(r as Row));
}

export async function sbInviteBusinessMember(
  businessId: string,
  email: string,
  displayName: string,
  role: 'admin' | 'staff'
): Promise<string> {
  const placeholderUid = generateDocId('invuser');
  const id = `${businessId}_${placeholderUid}`;
  const { error } = await client().from('business_members').insert({
    id,
    business_id: businessId,
    user_id: placeholderUid,
    email: email.trim().slice(0, 200),
    display_name: displayName.trim().slice(0, 120),
    role,
    status: 'invited',
  });
  assertNoError(error, 'Invite member');
  return id;
}

export async function sbRemoveBusinessMember(memberId: string): Promise<void> {
  const { error } = await client().from('business_members').delete().eq('id', memberId);
  assertNoError(error, 'Remove member');
}

// ---- Support Tickets & Audit Logs ----
export async function sbListSupportTickets(businessId: string, ownerId: string): Promise<SupportTicket[]> {
  const { data, error } = await client()
    .from('support_tickets')
    .select('*')
    .eq('business_id', businessId)
    .eq('owner_id', ownerId)
    .limit(50);
  assertNoError(error, 'List support tickets');
  return (data || []).map((r) => mapTicket(r as Row));
}

export async function sbCreateSupportTicket(
  ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = generateDocId('tkt');
  const { error } = await client().from('support_tickets').insert({
    id,
    business_id: ticket.businessId,
    owner_id: ticket.ownerId,
    user_email: ticket.userEmail.slice(0, 200),
    subject: ticket.subject.trim().slice(0, 200),
    message: ticket.message.trim().slice(0, 2000),
    status: 'open',
  });
  assertNoError(error, 'Create support ticket');
  return id;
}

export async function sbListAuditLogs(businessId: string): Promise<AuditLog[]> {
  const { data, error } = await client()
    .from('audit_logs')
    .select('*')
    .eq('business_id', businessId)
    .limit(100);
  assertNoError(error, 'List audit logs');
  return (data || []).map((r) => mapAudit(r as Row));
}

// ---- Plan Configs ----
export async function sbListPlanConfigs(): Promise<PlanConfig[]> {
  const { data, error } = await client().from('plan_configs').select('*').limit(10);
  if (error) return [];
  return (data || []).map((r) => mapPlan(r as Row));
}

// ---- Admin Overview (scoped by caller RLS unless service/admin role policy is added in Supabase) ----
export async function sbAdminFetchOverview() {
  const [usersRes, bizRes, invRes, subRes, tktRes, logRes] = await Promise.all([
    client().from('user_profiles').select('*').limit(100),
    client().from('businesses').select('*').limit(100),
    client().from('invoices').select('*').limit(200),
    client().from('subscriptions').select('*').limit(100),
    client().from('support_tickets').select('*').limit(100),
    client().from('audit_logs').select('*').limit(100),
  ]);
  return {
    users: (usersRes.data || []).map((r) => mapUserProfile(r as Row)),
    businesses: (bizRes.data || []).map((r) => mapBusiness(r as Row)),
    invoices: (invRes.data || []).map((r) => mapInvoice(r as Row)),
    subscriptions: (subRes.data || []).map((r) => mapSubscription(r as Row)),
    tickets: (tktRes.data || []).map((r) => mapTicket(r as Row)),
    auditLogs: (logRes.data || []).map((r) => mapAudit(r as Row)),
  };
}

export async function sbAdminSavePlanConfig(plan: Omit<PlanConfig, 'features'>): Promise<void> {
  const { error } = await client().from('plan_configs').upsert({
    plan_id: plan.planId,
    name: plan.name.slice(0, 60),
    tagline: (plan.tagline || '').slice(0, 120),
    monthly_price_inr: Math.max(0, Math.round(plan.monthlyPriceInr)),
    annual_price_inr: Math.max(0, Math.round(plan.annualPriceInr)),
    invoice_limit: Math.round(plan.invoiceLimit),
    ai_scan_limit: Math.round(plan.aiScanLimit),
    team_limit: Math.round(plan.teamLimit),
    updated_at: new Date().toISOString(),
  });
  assertNoError(error, 'Save plan config');
}

export async function sbAdminUpdateTicketStatus(
  ticket: SupportTicket,
  status: SupportTicket['status']
): Promise<void> {
  const { error } = await client()
    .from('support_tickets')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', ticket.id);
  assertNoError(error, 'Update ticket status');
}
