export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type UserRole = 'owner' | 'admin' | 'staff';
export type InvoiceStatus = 'draft' | 'sent' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';
export type TaxMode = 'intra' | 'inter' | 'none';
export type PaymentMethod = 'bank_transfer' | 'upi' | 'cash' | 'card' | 'cheque' | 'razorpay';
export type PaymentStatus = 'recorded' | 'verified' | 'refunded' | 'failed';
export type PaymentSource = 'manual' | 'razorpay_verified';
export type PlanId = 'free' | 'starter' | 'pro' | 'business';
export type BillingCycle = 'monthly' | 'annual';
export type ReminderChannel = 'email' | 'whatsapp';
export type ReminderTemplateType = 'before_due' | 'after_due';
export type ReminderStatus = 'scheduled' | 'not_sent_unconfigured' | 'sent' | 'cancelled';

export type InvoiceTemplateId = 'minimal' | 'modern' | 'corporate' | 'gst_detailed' | 'freelancer';
export type ExpenseApprovalStatus = 'approved' | 'pending' | 'rejected';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  defaultBusinessId?: string;
  onboardingStep: number;
  onboardingCompleted: boolean;
  theme: 'light' | 'dark' | 'system';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Business {
  id: string;
  ownerId: string;
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  businessType: string;
  businessIdea?: string;
  gstin?: string;
  address?: string;
  state?: string;
  currency: CurrencyCode;
  logoDataUrl?: string;
  invoicePrefix: string;
  nextInvoiceSeq: number;
  invoiceColor?: string;
  invoiceFooter?: string;
  invoiceTemplate?: InvoiceTemplateId;
  allowNegativeStock?: boolean;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  upiId?: string;
  paymentTerms?: string;
  onboardingStep: number;
  onboardingCompleted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessMember {
  id: string;
  businessId: string;
  userId: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: 'active' | 'invited';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  businessId: string;
  ownerId: string;
  name: string;
  companyName?: string;
  email: string;
  phone: string;
  billingAddress?: string;
  shippingAddress?: string;
  state?: string;
  gstin?: string;
  category?: string;
  creditLimitPaise?: number;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  businessId: string;
  ownerId: string;
  name: string;
  description?: string;
  sku?: string;
  hsnSac?: string;
  itemType?: 'product' | 'service';
  category?: string;
  sellingPricePaise: number;
  purchasePricePaise?: number;
  taxRatePercent: number;
  unit: string;
  trackInventory?: boolean;
  stockQuantity?: number;
  lowStockThreshold?: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvoiceLineItem {
  id: string;
  productId?: string;
  hsnSac?: string;
  description: string;
  quantity: number;
  unitPricePaise: number;
  discountPercent: number;
  taxRatePercent: number;
  lineSubtotalPaise: number;
  lineDiscountPaise: number;
  lineTaxablePaise: number;
  lineTaxPaise: number;
  lineTotalPaise: number;
}

export interface Invoice {
  id: string;
  businessId: string;
  ownerId: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  customerState?: string;
  customerGstin?: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  taxMode: TaxMode;
  templateId?: InvoiceTemplateId;
  items: InvoiceLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  shippingChargesPaise?: number;
  additionalChargesPaise?: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  amountPaidPaise: number;
  balanceDuePaise: number;
  cancelReason?: string;
  creditNoteNumber?: string;
  notes?: string;
  paymentTerms?: string;
  bankDetails?: string;
  recurring?: boolean;
  recurringFrequency?: 'none' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  businessId: string;
  ownerId: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  amountPaise: number;
  method: PaymentMethod;
  reference?: string;
  paymentDate: string;
  notes?: string;
  status: PaymentStatus;
  source: PaymentSource;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Expense {
  id: string;
  businessId: string;
  ownerId: string;
  title: string;
  category: string;
  vendor: string;
  vendorGstin?: string;
  amountPaise: number;
  taxPaise: number;
  date: string;
  paymentMethod?: string;
  reference?: string;
  recurring?: boolean;
  approvalStatus?: ExpenseApprovalStatus;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionRecord {
  businessId: string;
  ownerId: string;
  planId: PlanId;
  billingCycle: BillingCycle;
  status: 'active' | 'cancelled' | 'past_due';
  priceInr: number;
  invoiceLimit: number;
  aiScanLimit: number;
  renewalDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReminderRecord {
  id: string;
  businessId: string;
  ownerId: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  amountPaise: number;
  dueDate?: string;
  channel: ReminderChannel;
  templateType: ReminderTemplateType;
  message: string;
  scheduledDate: string;
  status: ReminderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationLog {
  id: string;
  businessId: string;
  ownerId: string;
  channel: 'email' | 'whatsapp' | 'system';
  recipient: string;
  subject: string;
  status: 'sent' | 'not_configured' | 'failed';
  detail?: string;
  createdAt?: unknown;
}

export interface UsageRecord {
  id: string;
  businessId: string;
  ownerId: string;
  monthKey: string;
  invoicesCreated: number;
  aiScansUsed: number;
  updatedAt?: unknown;
}

export interface SupportTicket {
  id: string;
  businessId: string;
  ownerId: string;
  userEmail: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  businessId: string;
  actorUid: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: unknown;
}

export interface PlanConfig {
  planId: PlanId;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  annualPriceInr: number;
  invoiceLimit: number; // -1 = unlimited subject to fair-use
  aiScanLimit: number;
  teamLimit: number;
  features: string[];
}

export interface ScannedInvoiceResult {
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
  confidence: 'high' | 'medium' | 'low';
  uncertainFields?: string[];
  notes: string;
  validation: {
    calculatedSubtotal: number;
    calculatedTotal: number;
    hasMismatch: boolean;
    mismatchDelta: number;
    warnings: string[];
  };
}
