/**
 * Unified workspace storage service for BillMate AI.
 * Automatically uses your connected Supabase PostgreSQL database when
 * VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured; otherwise
 * falls back cleanly to browser localStorage with zero Google Cloud dependency.
 */
import { isSupabaseConfigured } from '../lib/supabase';
import {
  sbAdminFetchOverview,
  sbAdminSavePlanConfig,
  sbAdminUpdateTicketStatus,
  sbCancelOrDowngradeSubscription,
  sbCreateOrSaveBusinessDraft,
  sbCreateSupportTicket,
  sbDeleteCustomer,
  sbDeleteDraftInvoice,
  sbDeleteExpense,
  sbDeleteProduct,
  sbDeleteReminder,
  sbDeleteUserProfile,
  sbEnsureUserProfile,
  sbGetBusiness,
  sbGetInvoiceById,
  sbGetSubscription,
  sbGetUsageRecord,
  sbGetUserProfile,
  sbIncrementUsageCounter,
  sbInviteBusinessMember,
  sbListAuditLogs,
  sbListBusinessMembers,
  sbListCustomers,
  sbListExpenses,
  sbListInvoices,
  sbListNotificationLogs,
  sbListPayments,
  sbListPlanConfigs,
  sbListProducts,
  sbListReminders,
  sbListSupportTickets,
  sbListUserBusinesses,
  sbRecordManualPayment,
  sbRemoveBusinessMember,
  sbSaveCustomer,
  sbSaveExpense,
  sbSaveInvoice,
  sbSaveProduct,
  sbSaveReminder,
  sbUpdateBusinessSettings,
  sbUpdateInvoiceStatus,
  sbUpdatePaymentStatus,
  sbUpdateUserProfile,
  sbWriteAuditLog,
  sbWriteNotificationLog,
} from './supabaseStorage';
import type {
  AuditLog,
  Business,
  BusinessMember,
  Customer,
  Expense,
  Invoice,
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

const DB_PREFIX = 'billmate_db_v1_';

type CollectionName =
  | 'users'
  | 'businesses'
  | 'businessMembers'
  | 'subscriptions'
  | 'usageRecords'
  | 'customers'
  | 'products'
  | 'invoices'
  | 'payments'
  | 'expenses'
  | 'reminders'
  | 'notificationLogs'
  | 'supportTickets'
  | 'auditLogs'
  | 'planConfigs';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function nowIso(): string {
  return new Date().toISOString();
}

function readCollection<T>(name: CollectionName): Record<string, T> {
  try {
    const raw = localStorage.getItem(`${DB_PREFIX}${name}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function writeCollection<T>(name: CollectionName, data: Record<string, T>): void {
  localStorage.setItem(`${DB_PREFIX}${name}`, JSON.stringify(data));
}

function getDocRecord<T>(name: CollectionName, id: string): T | null {
  const col = readCollection<T>(name);
  return Object.prototype.hasOwnProperty.call(col, id) ? col[id] : null;
}

function setDocRecord<T>(name: CollectionName, id: string, value: T): void {
  const col = readCollection<T>(name);
  col[id] = value;
  writeCollection(name, col);
}

function patchDocRecord<T extends Record<string, unknown>>(
  name: CollectionName,
  id: string,
  patch: Record<string, unknown>
): void {
  const col = readCollection<T>(name);
  const existing = col[id];
  if (!existing) return;
  col[id] = { ...existing, ...stripUndefined(patch) } as T;
  writeCollection(name, col);
}

function deleteDocRecord(name: CollectionName, id: string): void {
  const col = readCollection<Record<string, unknown>>(name);
  if (Object.prototype.hasOwnProperty.call(col, id)) {
    delete col[id];
    writeCollection(name, col);
  }
}

function listCollection<T>(name: CollectionName): Array<T & { id?: string }> {
  const col = readCollection<T>(name);
  return Object.entries(col).map(([id, value]) => ({
    ...(value as T),
    id: (value as { id?: string }).id || id,
  }));
}

// ---- Users ----
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  if (isSupabaseConfigured) return sbGetUserProfile(uid);
  return getDocRecord<UserProfile>('users', uid);
}

export async function deleteUserProfile(uid: string): Promise<void> {
  if (isSupabaseConfigured) return sbDeleteUserProfile(uid);
  deleteDocRecord('users', uid);
}

export async function ensureUserProfile(input: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
}): Promise<UserProfile> {
  if (isSupabaseConfigured) return sbEnsureUserProfile(input);
  const existing = await getUserProfile(input.uid);
  if (existing) return existing;

  const ts = nowIso();
  const profile: UserProfile = {
    uid: input.uid,
    email: input.email.slice(0, 200),
    displayName: (input.displayName || input.email.split('@')[0] || 'User').slice(0, 120),
    photoURL: input.photoURL ? input.photoURL.slice(0, 600) : undefined,
    onboardingStep: 1,
    onboardingCompleted: false,
    theme: 'light',
    createdAt: ts,
    updatedAt: ts,
  };

  setDocRecord('users', input.uid, stripUndefined(profile as unknown as Record<string, unknown>));
  return profile;
}

export async function updateUserProfile(uid: string, patch: Partial<UserProfile>): Promise<void> {
  if (isSupabaseConfigured) return sbUpdateUserProfile(uid, patch);
  patchDocRecord('users', uid, {
    displayName: patch.displayName?.slice(0, 120),
    photoURL: patch.photoURL?.slice(0, 600),
    defaultBusinessId: patch.defaultBusinessId,
    onboardingStep: patch.onboardingStep,
    onboardingCompleted: patch.onboardingCompleted,
    theme: patch.theme,
    updatedAt: nowIso(),
  });
}

// ---- Businesses & Onboarding ----
export async function getBusiness(businessId: string): Promise<Business | null> {
  if (isSupabaseConfigured) return sbGetBusiness(businessId);
  return getDocRecord<Business>('businesses', businessId);
}

export async function listUserBusinesses(uid: string): Promise<Business[]> {
  if (isSupabaseConfigured) return sbListUserBusinesses(uid);
  return listCollection<Business>('businesses')
    .filter((b) => b.ownerId === uid)
    .slice(0, 20);
}

export async function createOrSaveBusinessDraft(
  uid: string,
  userEmail: string,
  userDisplayName: string,
  data: Partial<Business> & { id?: string }
): Promise<Business> {
  if (isSupabaseConfigured) {
    return sbCreateOrSaveBusinessDraft(uid, userEmail, userDisplayName, data);
  }
  const businessId = data.id || generateDocId('biz');
  const existing = data.id ? await getBusiness(data.id) : null;
  const ts = nowIso();

  if (!existing) {
    const payload: Business = {
      id: businessId,
      ownerId: uid,
      name: (data.name || 'My Business').trim().slice(0, 160),
      ownerName: (data.ownerName || userDisplayName || '').trim().slice(0, 120),
      email: (data.email || userEmail || '').trim().slice(0, 200),
      phone: (data.phone || '').trim().slice(0, 32),
      businessType: (data.businessType || 'Freelancer / Independent Consultant').slice(0, 80),
      businessIdea: (data.businessIdea || '').trim().slice(0, 500),
      gstin: data.gstin ? data.gstin.trim().toUpperCase().slice(0, 15) : '',
      address: (data.address || '').trim().slice(0, 500),
      state: (data.state || '').trim().slice(0, 80),
      currency: data.currency || 'INR',
      logoDataUrl: data.logoDataUrl || '',
      invoicePrefix: (data.invoicePrefix || 'BM').trim().slice(0, 20),
      nextInvoiceSeq: data.nextInvoiceSeq || 1,
      invoiceColor: data.invoiceColor || '#14243A',
      invoiceTemplate: data.invoiceTemplate || 'modern',
      allowNegativeStock: Boolean(data.allowNegativeStock),
      invoiceFooter: data.invoiceFooter || 'Thank you for your business.',
      bankName: (data.bankName || '').slice(0, 120),
      accountNumber: (data.accountNumber || '').slice(0, 60),
      ifscCode: (data.ifscCode || '').slice(0, 20),
      upiId: (data.upiId || '').slice(0, 100),
      paymentTerms: (data.paymentTerms || 'Payment due within 14 days of invoice date.').slice(0, 500),
      onboardingStep: data.onboardingStep || 1,
      onboardingCompleted: Boolean(data.onboardingCompleted),
      createdAt: ts,
      updatedAt: ts,
    };

    setDocRecord('businesses', businessId, payload);

    const memberId = `${businessId}_${uid}`;
    setDocRecord<BusinessMember>('businessMembers', memberId, {
      id: memberId,
      businessId,
      userId: uid,
      email: userEmail.slice(0, 200),
      displayName: (userDisplayName || userEmail.split('@')[0] || 'Owner').slice(0, 120),
      role: 'owner',
      status: 'active',
      createdAt: ts,
      updatedAt: ts,
    });

    setDocRecord<SubscriptionRecord>('subscriptions', businessId, {
      businessId,
      ownerId: uid,
      planId: 'free',
      billingCycle: 'monthly',
      status: 'active',
      priceInr: 0,
      invoiceLimit: -1,
      aiScanLimit: -1,
      renewalDate: '',
      createdAt: ts,
      updatedAt: ts,
    });

    await updateUserProfile(uid, {
      defaultBusinessId: businessId,
      onboardingStep: data.onboardingStep || 1,
      onboardingCompleted: Boolean(data.onboardingCompleted),
    });

    return payload;
  }

  const patch = stripUndefined({
    name: data.name !== undefined ? data.name.trim().slice(0, 160) : undefined,
    ownerName: data.ownerName !== undefined ? data.ownerName.trim().slice(0, 120) : undefined,
    email: data.email !== undefined ? data.email.trim().slice(0, 200) : undefined,
    phone: data.phone !== undefined ? data.phone.trim().slice(0, 32) : undefined,
    businessType: data.businessType !== undefined ? data.businessType.slice(0, 80) : undefined,
    businessIdea: data.businessIdea !== undefined ? data.businessIdea.trim().slice(0, 500) : undefined,
    gstin: data.gstin !== undefined ? data.gstin.trim().toUpperCase().slice(0, 15) : undefined,
    address: data.address !== undefined ? data.address.trim().slice(0, 500) : undefined,
    state: data.state !== undefined ? data.state.trim().slice(0, 80) : undefined,
    currency: data.currency,
    logoDataUrl: data.logoDataUrl !== undefined ? data.logoDataUrl : undefined,
    invoicePrefix: data.invoicePrefix !== undefined ? data.invoicePrefix.trim().slice(0, 20) : undefined,
    nextInvoiceSeq: data.nextInvoiceSeq,
    invoiceColor: data.invoiceColor,
    invoiceTemplate: data.invoiceTemplate,
    allowNegativeStock: data.allowNegativeStock,
    invoiceFooter: data.invoiceFooter?.slice(0, 300),
    bankName: data.bankName?.slice(0, 120),
    accountNumber: data.accountNumber?.slice(0, 60),
    ifscCode: data.ifscCode?.slice(0, 20),
    upiId: data.upiId?.slice(0, 100),
    paymentTerms: data.paymentTerms?.slice(0, 500),
    onboardingStep: data.onboardingStep,
    onboardingCompleted: data.onboardingCompleted,
    updatedAt: ts,
  });

  patchDocRecord('businesses', businessId, patch);
  if (data.onboardingStep !== undefined || data.onboardingCompleted !== undefined) {
    await updateUserProfile(uid, {
      defaultBusinessId: businessId,
      onboardingStep: data.onboardingStep ?? existing.onboardingStep,
      onboardingCompleted: data.onboardingCompleted ?? existing.onboardingCompleted,
    });
  }
  return { ...existing, ...patch } as Business;
}

export async function updateBusinessSettings(businessId: string, patch: Partial<Business>): Promise<void> {
  if (isSupabaseConfigured) return sbUpdateBusinessSettings(businessId, patch);
  patchDocRecord('businesses', businessId, {
    name: patch.name?.trim().slice(0, 160),
    ownerName: patch.ownerName?.trim().slice(0, 120),
    email: patch.email?.trim().slice(0, 200),
    phone: patch.phone?.trim().slice(0, 32),
    businessType: patch.businessType?.slice(0, 80),
    businessIdea: patch.businessIdea?.trim().slice(0, 500),
    gstin: patch.gstin?.trim().toUpperCase().slice(0, 15),
    address: patch.address?.trim().slice(0, 500),
    state: patch.state?.trim().slice(0, 80),
    currency: patch.currency,
    logoDataUrl: patch.logoDataUrl,
    invoicePrefix: patch.invoicePrefix?.trim().slice(0, 20),
    nextInvoiceSeq: patch.nextInvoiceSeq,
    invoiceColor: patch.invoiceColor?.slice(0, 20),
    invoiceTemplate: patch.invoiceTemplate,
    allowNegativeStock: patch.allowNegativeStock,
    invoiceFooter: patch.invoiceFooter?.slice(0, 300),
    bankName: patch.bankName?.slice(0, 120),
    accountNumber: patch.accountNumber?.slice(0, 60),
    ifscCode: patch.ifscCode?.slice(0, 20),
    upiId: patch.upiId?.slice(0, 100),
    paymentTerms: patch.paymentTerms?.slice(0, 500),
    updatedAt: nowIso(),
  });
}

// ---- Audit Logs ----
export async function writeAuditLog(
  businessId: string,
  actorUid: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
): Promise<void> {
  if (isSupabaseConfigured) return sbWriteAuditLog(businessId, actorUid, action, entityType, entityId, summary);
  const id = generateDocId('aud');
  setDocRecord<AuditLog>('auditLogs', id, {
    id,
    businessId,
    actorUid,
    action: action.slice(0, 80),
    entityType: entityType.slice(0, 60),
    entityId: entityId.slice(0, 128),
    summary: summary.slice(0, 300),
    createdAt: nowIso(),
  });
}

// ---- Customers ----
export async function listCustomers(businessId: string, ownerId: string): Promise<Customer[]> {
  if (isSupabaseConfigured) return sbListCustomers(businessId, ownerId);
  return listCollection<Customer>('customers')
    .filter((c) => c.businessId === businessId && c.ownerId === ownerId)
    .slice(0, 200);
}

export async function saveCustomer(
  customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  if (isSupabaseConfigured) return sbSaveCustomer(customer);
  const id = customer.id || generateDocId('cust');
  const ts = nowIso();
  if (!customer.id) {
    setDocRecord(
      'customers',
      id,
      stripUndefined({
        id,
        businessId: customer.businessId,
        ownerId: customer.ownerId,
        name: customer.name.trim().slice(0, 160),
        companyName: (customer.companyName || '').trim().slice(0, 160),
        email: customer.email.trim().slice(0, 200),
        phone: customer.phone.trim().slice(0, 32),
        billingAddress: (customer.billingAddress || '').trim().slice(0, 500),
        shippingAddress: (customer.shippingAddress || '').trim().slice(0, 500),
        state: (customer.state || '').trim().slice(0, 80),
        gstin: (customer.gstin || '').trim().toUpperCase().slice(0, 15),
        category: (customer.category || '').trim().slice(0, 80),
        creditLimitPaise: customer.creditLimitPaise !== undefined ? Math.max(0, Math.round(customer.creditLimitPaise)) : 0,
        notes: (customer.notes || '').trim().slice(0, 1000),
        createdAt: ts,
        updatedAt: ts,
      })
    );
    void writeAuditLog(customer.businessId, customer.ownerId, 'create', 'customer', id, `Added customer ${customer.name}`);
  } else {
    patchDocRecord('customers', id, {
      name: customer.name.trim().slice(0, 160),
      companyName: (customer.companyName || '').trim().slice(0, 160),
      email: customer.email.trim().slice(0, 200),
      phone: customer.phone.trim().slice(0, 32),
      billingAddress: (customer.billingAddress || '').trim().slice(0, 500),
      shippingAddress: (customer.shippingAddress || '').trim().slice(0, 500),
      state: (customer.state || '').trim().slice(0, 80),
      gstin: (customer.gstin || '').trim().toUpperCase().slice(0, 15),
      category: (customer.category || '').trim().slice(0, 80),
      creditLimitPaise: customer.creditLimitPaise !== undefined ? Math.max(0, Math.round(customer.creditLimitPaise)) : undefined,
      notes: (customer.notes || '').trim().slice(0, 1000),
      updatedAt: ts,
    });
    void writeAuditLog(customer.businessId, customer.ownerId, 'update', 'customer', id, `Updated customer ${customer.name}`);
  }
  return id;
}

export async function deleteCustomer(customerId: string): Promise<void> {
  if (isSupabaseConfigured) return sbDeleteCustomer(customerId);
  deleteDocRecord('customers', customerId);
}

// ---- Products ----
export async function listProducts(businessId: string, ownerId: string): Promise<Product[]> {
  if (isSupabaseConfigured) return sbListProducts(businessId, ownerId);
  return listCollection<Product>('products')
    .filter((p) => p.businessId === businessId && p.ownerId === ownerId)
    .slice(0, 200);
}

export async function saveProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  if (isSupabaseConfigured) return sbSaveProduct(product);
  const id = product.id || generateDocId('prod');
  const ts = nowIso();
  if (!product.id) {
    setDocRecord(
      'products',
      id,
      stripUndefined({
        id,
        businessId: product.businessId,
        ownerId: product.ownerId,
        name: product.name.trim().slice(0, 160),
        description: (product.description || '').trim().slice(0, 500),
        sku: (product.sku || '').trim().slice(0, 64),
        hsnSac: (product.hsnSac || '').trim().slice(0, 20),
        itemType: product.itemType === 'service' ? 'service' : 'product',
        category: (product.category || '').trim().slice(0, 80),
        purchasePricePaise: Math.max(0, Math.round(product.purchasePricePaise || 0)),
        sellingPricePaise: Math.max(0, Math.round(product.sellingPricePaise)),
        taxRatePercent: Math.max(0, Math.min(100, Number(product.taxRatePercent))),
        unit: (product.unit || 'pcs').trim().slice(0, 30),
        trackInventory: Boolean(product.trackInventory),
        stockQuantity: Number.isFinite(product.stockQuantity) ? Number(product.stockQuantity) : 0,
        lowStockThreshold: Number.isFinite(product.lowStockThreshold) ? Math.max(0, Number(product.lowStockThreshold)) : 5,
        active: Boolean(product.active),
        createdAt: ts,
        updatedAt: ts,
      })
    );
  } else {
    patchDocRecord('products', id, {
      name: product.name.trim().slice(0, 160),
      description: (product.description || '').trim().slice(0, 500),
      sku: (product.sku || '').trim().slice(0, 64),
      hsnSac: (product.hsnSac || '').trim().slice(0, 20),
      itemType: product.itemType === 'service' ? 'service' : 'product',
      category: (product.category || '').trim().slice(0, 80),
      purchasePricePaise: product.purchasePricePaise !== undefined ? Math.max(0, Math.round(product.purchasePricePaise)) : undefined,
      sellingPricePaise: Math.max(0, Math.round(product.sellingPricePaise)),
      taxRatePercent: Math.max(0, Math.min(100, Number(product.taxRatePercent))),
      unit: (product.unit || 'pcs').trim().slice(0, 30),
      trackInventory: product.trackInventory !== undefined ? Boolean(product.trackInventory) : undefined,
      stockQuantity: product.stockQuantity !== undefined && Number.isFinite(product.stockQuantity) ? Number(product.stockQuantity) : undefined,
      lowStockThreshold: product.lowStockThreshold !== undefined && Number.isFinite(product.lowStockThreshold) ? Math.max(0, Number(product.lowStockThreshold)) : undefined,
      active: Boolean(product.active),
      updatedAt: ts,
    });
  }
  return id;
}

export async function deleteProduct(productId: string): Promise<void> {
  if (isSupabaseConfigured) return sbDeleteProduct(productId);
  deleteDocRecord('products', productId);
}

// ---- Invoices ----
export async function listInvoices(businessId: string, ownerId: string): Promise<Invoice[]> {
  if (isSupabaseConfigured) return sbListInvoices(businessId, ownerId);
  return listCollection<Invoice>('invoices')
    .filter((i) => i.businessId === businessId && i.ownerId === ownerId)
    .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''))
    .slice(0, 300);
}

export async function getInvoiceById(invoiceId: string): Promise<Invoice | null> {
  if (isSupabaseConfigured) return sbGetInvoiceById(invoiceId);
  const rec = getDocRecord<Invoice>('invoices', invoiceId);
  return rec ? { ...rec, id: invoiceId } : null;
}

export async function saveInvoice(
  invoice: Omit<Invoice, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  incrementBusinessSeq?: { businessId: string; nextSeq: number }
): Promise<string> {
  if (isSupabaseConfigured) return sbSaveInvoice(invoice, incrementBusinessSeq);
  const id = invoice.id || generateDocId('inv');
  const ts = nowIso();
  const baseData = stripUndefined({
    invoiceNumber: invoice.invoiceNumber.trim().slice(0, 64),
    customerId: invoice.customerId || '',
    customerName: invoice.customerName.trim().slice(0, 160),
    customerEmail: (invoice.customerEmail || '').trim().slice(0, 200),
    customerPhone: (invoice.customerPhone || '').trim().slice(0, 32),
    customerAddress: (invoice.customerAddress || '').trim().slice(0, 500),
    customerState: (invoice.customerState || '').trim().slice(0, 80),
    customerGstin: (invoice.customerGstin || '').trim().toUpperCase().slice(0, 15),
    issueDate: invoice.issueDate.slice(0, 32),
    dueDate: invoice.dueDate.slice(0, 32),
    status: invoice.status,
    taxMode: invoice.taxMode,
    items: invoice.items.slice(0, 50).map((it) => stripUndefined({ ...it })),
    subtotalPaise: Math.round(invoice.subtotalPaise),
    discountPaise: Math.round(invoice.discountPaise),
    taxablePaise: Math.round(invoice.taxablePaise),
    cgstPaise: Math.round(invoice.cgstPaise),
    sgstPaise: Math.round(invoice.sgstPaise),
    igstPaise: Math.round(invoice.igstPaise),
    totalTaxPaise: Math.round(invoice.totalTaxPaise),
    shippingChargesPaise: Math.max(0, Math.round(invoice.shippingChargesPaise || 0)),
    additionalChargesPaise: Math.max(0, Math.round(invoice.additionalChargesPaise || 0)),
    grandTotalPaise: Math.round(invoice.grandTotalPaise),
    amountPaidPaise: Math.round(invoice.amountPaidPaise),
    balanceDuePaise: Math.round(invoice.balanceDuePaise),
    templateId: invoice.templateId || 'modern',
    cancelReason: invoice.cancelReason ? invoice.cancelReason.slice(0, 300) : undefined,
    creditNoteNumber: invoice.creditNoteNumber ? invoice.creditNoteNumber.slice(0, 64) : undefined,
    notes: (invoice.notes || '').slice(0, 1000),
    paymentTerms: (invoice.paymentTerms || '').slice(0, 500),
    bankDetails: (invoice.bankDetails || '').slice(0, 500),
    recurring: Boolean(invoice.recurring),
    recurringFrequency: invoice.recurringFrequency || 'none',
  });

  if (!invoice.id) {
    setDocRecord('invoices', id, {
      ...baseData,
      id,
      businessId: invoice.businessId,
      ownerId: invoice.ownerId,
      createdAt: ts,
      updatedAt: ts,
    });
    if (incrementBusinessSeq) {
      patchDocRecord('businesses', incrementBusinessSeq.businessId, {
        nextInvoiceSeq: incrementBusinessSeq.nextSeq,
        updatedAt: ts,
      });
    }
    await incrementUsageCounter(invoice.businessId, invoice.ownerId, 'invoicesCreated');
    void writeAuditLog(
      invoice.businessId,
      invoice.ownerId,
      'create',
      'invoice',
      id,
      `Created invoice ${invoice.invoiceNumber}`
    );
  } else {
    patchDocRecord('invoices', id, {
      ...baseData,
      updatedAt: ts,
    });
    void writeAuditLog(
      invoice.businessId,
      invoice.ownerId,
      'update',
      'invoice',
      id,
      `Updated invoice ${invoice.invoiceNumber}`
    );
  }
  return id;
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: Invoice['status'],
  amountPaidPaise: number,
  balanceDuePaise: number,
  meta?: { cancelReason?: string; creditNoteNumber?: string }
): Promise<void> {
  if (isSupabaseConfigured) {
    return sbUpdateInvoiceStatus(invoiceId, status, amountPaidPaise, balanceDuePaise, meta);
  }
  patchDocRecord('invoices', invoiceId, {
    status,
    amountPaidPaise: Math.round(amountPaidPaise),
    balanceDuePaise: Math.round(balanceDuePaise),
    cancelReason: meta?.cancelReason?.slice(0, 300),
    creditNoteNumber: meta?.creditNoteNumber?.slice(0, 64),
    updatedAt: nowIso(),
  });
}

export async function deleteDraftInvoice(invoiceId: string): Promise<void> {
  if (isSupabaseConfigured) return sbDeleteDraftInvoice(invoiceId);
  deleteDocRecord('invoices', invoiceId);
}

// ---- Payments ----
export async function listPayments(businessId: string, ownerId: string): Promise<PaymentRecord[]> {
  if (isSupabaseConfigured) return sbListPayments(businessId, ownerId);
  return listCollection<PaymentRecord>('payments')
    .filter((p) => p.businessId === businessId && p.ownerId === ownerId)
    .sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''))
    .slice(0, 300);
}

export async function recordManualPayment(
  payment: Omit<PaymentRecord, 'id' | 'source' | 'status' | 'createdAt' | 'updatedAt'>,
  updatedInvoice: { amountPaidPaise: number; balanceDuePaise: number; status: Invoice['status'] }
): Promise<string> {
  if (isSupabaseConfigured) return sbRecordManualPayment(payment, updatedInvoice);
  const id = generateDocId('pay');
  const ts = nowIso();
  setDocRecord(
    'payments',
    id,
    stripUndefined({
      id,
      businessId: payment.businessId,
      ownerId: payment.ownerId,
      invoiceId: payment.invoiceId,
      invoiceNumber: payment.invoiceNumber.slice(0, 64),
      customerId: payment.customerId || '',
      customerName: payment.customerName.slice(0, 160),
      amountPaise: Math.round(payment.amountPaise),
      method: payment.method,
      reference: (payment.reference || '').slice(0, 128),
      paymentDate: payment.paymentDate.slice(0, 32),
      notes: (payment.notes || '').slice(0, 500),
      status: 'recorded',
      source: 'manual',
      createdAt: ts,
      updatedAt: ts,
    })
  );
  patchDocRecord('invoices', payment.invoiceId, {
    amountPaidPaise: Math.round(updatedInvoice.amountPaidPaise),
    balanceDuePaise: Math.round(updatedInvoice.balanceDuePaise),
    status: updatedInvoice.status,
    updatedAt: ts,
  });
  void writeAuditLog(
    payment.businessId,
    payment.ownerId,
    'record_payment',
    'payment',
    id,
    `Recorded manual payment on ${payment.invoiceNumber}`
  );
  return id;
}

export async function updatePaymentStatus(paymentId: string, status: PaymentRecord['status']): Promise<void> {
  if (isSupabaseConfigured) return sbUpdatePaymentStatus(paymentId, status);
  patchDocRecord('payments', paymentId, { status, updatedAt: nowIso() });
}

// ---- Expenses ----
export async function listExpenses(businessId: string, ownerId: string): Promise<Expense[]> {
  if (isSupabaseConfigured) return sbListExpenses(businessId, ownerId);
  return listCollection<Expense>('expenses')
    .filter((e) => e.businessId === businessId && e.ownerId === ownerId)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 250);
}

export async function saveExpense(
  expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  if (isSupabaseConfigured) return sbSaveExpense(expense);
  const id = expense.id || generateDocId('exp');
  const ts = nowIso();
  if (!expense.id) {
    setDocRecord(
      'expenses',
      id,
      stripUndefined({
        id,
        businessId: expense.businessId,
        ownerId: expense.ownerId,
        title: expense.title.trim().slice(0, 160),
        category: expense.category.trim().slice(0, 80),
        vendor: expense.vendor.trim().slice(0, 160),
        vendorGstin: (expense.vendorGstin || '').trim().toUpperCase().slice(0, 15),
        amountPaise: Math.max(0, Math.round(expense.amountPaise)),
        taxPaise: Math.max(0, Math.round(expense.taxPaise)),
        date: expense.date.slice(0, 32),
        paymentMethod: (expense.paymentMethod || '').slice(0, 40),
        reference: (expense.reference || '').slice(0, 120),
        recurring: Boolean(expense.recurring),
        approvalStatus: expense.approvalStatus || 'approved',
        notes: (expense.notes || '').slice(0, 1000),
        createdAt: ts,
        updatedAt: ts,
      })
    );
  } else {
    patchDocRecord('expenses', id, {
      title: expense.title.trim().slice(0, 160),
      category: expense.category.trim().slice(0, 80),
      vendor: expense.vendor.trim().slice(0, 160),
      vendorGstin: expense.vendorGstin !== undefined ? expense.vendorGstin.trim().toUpperCase().slice(0, 15) : undefined,
      amountPaise: Math.max(0, Math.round(expense.amountPaise)),
      taxPaise: Math.max(0, Math.round(expense.taxPaise)),
      date: expense.date.slice(0, 32),
      paymentMethod: (expense.paymentMethod || '').slice(0, 40),
      reference: (expense.reference || '').slice(0, 120),
      recurring: expense.recurring !== undefined ? Boolean(expense.recurring) : undefined,
      approvalStatus: expense.approvalStatus || 'approved',
      notes: (expense.notes || '').slice(0, 1000),
      updatedAt: ts,
    });
  }
  return id;
}

export async function deleteExpense(expenseId: string): Promise<void> {
  if (isSupabaseConfigured) return sbDeleteExpense(expenseId);
  deleteDocRecord('expenses', expenseId);
}

// ---- Reminders & Notification Logs ----
export async function listReminders(businessId: string, ownerId: string): Promise<ReminderRecord[]> {
  if (isSupabaseConfigured) return sbListReminders(businessId, ownerId);
  return listCollection<ReminderRecord>('reminders')
    .filter((r) => r.businessId === businessId && r.ownerId === ownerId)
    .slice(0, 150);
}

export async function saveReminder(
  reminder: Omit<ReminderRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  if (isSupabaseConfigured) return sbSaveReminder(reminder);
  const id = reminder.id || generateDocId('rem');
  const ts = nowIso();
  if (!reminder.id) {
    setDocRecord(
      'reminders',
      id,
      stripUndefined({
        id,
        businessId: reminder.businessId,
        ownerId: reminder.ownerId,
        invoiceId: reminder.invoiceId,
        invoiceNumber: reminder.invoiceNumber.slice(0, 64),
        customerId: reminder.customerId || '',
        customerName: reminder.customerName.slice(0, 160),
        amountPaise: Math.round(reminder.amountPaise),
        dueDate: (reminder.dueDate || '').slice(0, 32),
        channel: reminder.channel,
        templateType: reminder.templateType,
        message: reminder.message.slice(0, 1000),
        scheduledDate: reminder.scheduledDate.slice(0, 32),
        status: reminder.status,
        createdAt: ts,
        updatedAt: ts,
      })
    );
  } else {
    patchDocRecord('reminders', id, {
      status: reminder.status,
      scheduledDate: reminder.scheduledDate.slice(0, 32),
      message: reminder.message.slice(0, 1000),
      channel: reminder.channel,
      updatedAt: ts,
    });
  }
  return id;
}

export async function deleteReminder(reminderId: string): Promise<void> {
  if (isSupabaseConfigured) return sbDeleteReminder(reminderId);
  deleteDocRecord('reminders', reminderId);
}

export async function listNotificationLogs(businessId: string, ownerId: string): Promise<NotificationLog[]> {
  if (isSupabaseConfigured) return sbListNotificationLogs(businessId, ownerId);
  return listCollection<NotificationLog>('notificationLogs')
    .filter((n) => n.businessId === businessId && n.ownerId === ownerId)
    .slice(0, 100);
}

export async function writeNotificationLog(
  log: Omit<NotificationLog, 'id' | 'createdAt'>
): Promise<void> {
  if (isSupabaseConfigured) return sbWriteNotificationLog(log);
  const id = generateDocId('nlog');
  setDocRecord<NotificationLog>('notificationLogs', id, {
    id,
    businessId: log.businessId,
    ownerId: log.ownerId,
    channel: log.channel,
    recipient: log.recipient.slice(0, 200),
    subject: log.subject.slice(0, 200),
    status: log.status,
    detail: (log.detail || '').slice(0, 500),
    createdAt: nowIso(),
  });
}

// ---- Subscriptions & Usage ----
export async function getSubscription(businessId: string): Promise<SubscriptionRecord | null> {
  if (isSupabaseConfigured) return sbGetSubscription(businessId);
  return getDocRecord<SubscriptionRecord>('subscriptions', businessId);
}

export async function cancelOrDowngradeSubscription(businessId: string, action: 'free' | 'cancel'): Promise<void> {
  if (isSupabaseConfigured) return sbCancelOrDowngradeSubscription(businessId, action);
  patchDocRecord('subscriptions', businessId, {
    planId: 'free',
    priceInr: 0,
    invoiceLimit: -1,
    aiScanLimit: -1,
    status: action === 'cancel' ? 'cancelled' : 'active',
    updatedAt: nowIso(),
  });
}

export async function getUsageRecord(businessId: string, ownerId: string, monthKey = getMonthKey()): Promise<UsageRecord> {
  if (isSupabaseConfigured) return sbGetUsageRecord(businessId, ownerId, monthKey);
  const id = `${businessId}_${monthKey}`;
  const existing = getDocRecord<UsageRecord>('usageRecords', id);
  if (existing) return { ...existing, id };
  return { id, businessId, ownerId, monthKey, invoicesCreated: 0, aiScansUsed: 0 };
}

export async function incrementUsageCounter(
  businessId: string,
  ownerId: string,
  field: 'invoicesCreated' | 'aiScansUsed'
): Promise<void> {
  if (isSupabaseConfigured) return sbIncrementUsageCounter(businessId, ownerId, field);
  const monthKey = getMonthKey();
  const id = `${businessId}_${monthKey}`;
  const existing = await getUsageRecord(businessId, ownerId, monthKey);
  setDocRecord('usageRecords', id, {
    id,
    businessId,
    ownerId,
    monthKey,
    invoicesCreated: existing.invoicesCreated + (field === 'invoicesCreated' ? 1 : 0),
    aiScansUsed: existing.aiScansUsed + (field === 'aiScansUsed' ? 1 : 0),
    updatedAt: nowIso(),
  });
}

// ---- Team Members ----
export async function listBusinessMembers(businessId: string, ownerId: string): Promise<BusinessMember[]> {
  if (isSupabaseConfigured) return sbListBusinessMembers(businessId);
  const all = listCollection<BusinessMember>('businessMembers');
  const byBiz = all.filter((m) => m.businessId === businessId);
  if (byBiz.length > 0) return byBiz.slice(0, 50);
  return all.filter((m) => m.userId === ownerId && m.businessId === businessId).slice(0, 20);
}

export async function inviteBusinessMember(
  businessId: string,
  email: string,
  displayName: string,
  role: 'admin' | 'staff'
): Promise<string> {
  if (isSupabaseConfigured) return sbInviteBusinessMember(businessId, email, displayName, role);
  const placeholderUid = generateDocId('invuser');
  const id = `${businessId}_${placeholderUid}`;
  const ts = nowIso();
  setDocRecord<BusinessMember>('businessMembers', id, {
    id,
    businessId,
    userId: placeholderUid,
    email: email.trim().slice(0, 200),
    displayName: displayName.trim().slice(0, 120),
    role,
    status: 'invited',
    createdAt: ts,
    updatedAt: ts,
  });
  return id;
}

export async function removeBusinessMember(memberId: string): Promise<void> {
  if (isSupabaseConfigured) return sbRemoveBusinessMember(memberId);
  deleteDocRecord('businessMembers', memberId);
}

// ---- Support Tickets & Audit Logs ----
export async function listSupportTickets(businessId: string, ownerId: string): Promise<SupportTicket[]> {
  if (isSupabaseConfigured) return sbListSupportTickets(businessId, ownerId);
  return listCollection<SupportTicket>('supportTickets')
    .filter((t) => t.businessId === businessId && t.ownerId === ownerId)
    .slice(0, 50);
}

export async function createSupportTicket(
  ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  if (isSupabaseConfigured) return sbCreateSupportTicket(ticket);
  const id = generateDocId('tkt');
  const ts = nowIso();
  setDocRecord<SupportTicket>('supportTickets', id, {
    id,
    businessId: ticket.businessId,
    ownerId: ticket.ownerId,
    userEmail: ticket.userEmail.slice(0, 200),
    subject: ticket.subject.trim().slice(0, 200),
    message: ticket.message.trim().slice(0, 2000),
    status: 'open',
    createdAt: ts,
    updatedAt: ts,
  });
  return id;
}

export async function listAuditLogs(businessId: string): Promise<AuditLog[]> {
  if (isSupabaseConfigured) return sbListAuditLogs(businessId);
  return listCollection<AuditLog>('auditLogs')
    .filter((a) => a.businessId === businessId)
    .slice(0, 100);
}

// ---- Public Plan Configs ----
export async function listPlanConfigs(): Promise<PlanConfig[]> {
  if (isSupabaseConfigured) return sbListPlanConfigs();
  return listCollection<PlanConfig>('planConfigs').slice(0, 10);
}

// ---- Admin Overview ----
export async function adminFetchOverview() {
  if (isSupabaseConfigured) return sbAdminFetchOverview();
  return {
    users: listCollection<UserProfile>('users').slice(0, 100),
    businesses: listCollection<Business>('businesses').slice(0, 100),
    invoices: listCollection<Invoice>('invoices').slice(0, 200),
    subscriptions: listCollection<SubscriptionRecord>('subscriptions').slice(0, 100),
    tickets: listCollection<SupportTicket>('supportTickets').slice(0, 100),
    auditLogs: listCollection<AuditLog>('auditLogs').slice(0, 100),
  };
}

export async function adminSavePlanConfig(plan: Omit<PlanConfig, 'features'>): Promise<void> {
  if (isSupabaseConfigured) return sbAdminSavePlanConfig(plan);
  setDocRecord('planConfigs', plan.planId, {
    planId: plan.planId,
    name: plan.name.slice(0, 60),
    tagline: (plan.tagline || '').slice(0, 120),
    monthlyPriceInr: Math.max(0, Math.round(plan.monthlyPriceInr)),
    annualPriceInr: Math.max(0, Math.round(plan.annualPriceInr)),
    invoiceLimit: Math.round(plan.invoiceLimit),
    aiScanLimit: Math.round(plan.aiScanLimit),
    teamLimit: Math.round(plan.teamLimit),
    updatedAt: nowIso(),
  });
}

export async function adminUpdateTicketStatus(
  ticket: SupportTicket,
  status: SupportTicket['status']
): Promise<void> {
  if (isSupabaseConfigured) return sbAdminUpdateTicketStatus(ticket, status);
  patchDocRecord('supportTickets', ticket.id, {
    status,
    updatedAt: nowIso(),
  });
}

// ---- Export all workspace data ----
export async function exportWorkspaceDataJson(businessId: string, ownerId: string) {
  const [business, customers, products, invoices, payments, expenses, reminders] = await Promise.all([
    getBusiness(businessId),
    listCustomers(businessId, ownerId),
    listProducts(businessId, ownerId),
    listInvoices(businessId, ownerId),
    listPayments(businessId, ownerId),
    listExpenses(businessId, ownerId),
    listReminders(businessId, ownerId),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    business,
    customers,
    products,
    invoices,
    payments,
    expenses,
    reminders,
  };
}
