import type { CurrencyCode, InvoiceStatus, PlanConfig } from '../types/models';

const CURRENCY_LOCALE: Record<CurrencyCode, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
};

export function formatMoney(paise: number, currency: CurrencyCode = 'INR'): string {
  const value = Math.round(paise) / 100;
  try {
    return new Intl.NumberFormat(CURRENCY_LOCALE[currency] || 'en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `₹${value.toFixed(2)}`;
  }
}

export function formatCompactNumber(paise: number, currency: CurrencyCode = 'INR'): string {
  const value = Math.round(paise) / 100;
  const symbol = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
  if (Math.abs(value) >= 10000000) return `${symbol}${(value / 10000000).toFixed(2)} Cr`;
  if (Math.abs(value) >= 100000) return `${symbol}${(value / 100000).toFixed(2)} L`;
  return formatMoney(paise, currency);
}

export function formatPlainAmount(paise: number): string {
  return (Math.round(paise) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatDateShort(isoDate?: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function getMonthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(days: number, fromIso: string = getTodayIso()): string {
  const date = new Date(`${fromIso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export const INVOICE_STATUS_META: Record<InvoiceStatus, { label: string; textClass: string; dotColor: string }> = {
  draft: { label: 'Draft', textClass: 'text-[#718096] dark:text-[#9AA8BE]', dotColor: '#718096' },
  sent: { label: 'Sent', textClass: 'text-[#2563EB] dark:text-[#60A5FA]', dotColor: '#2563EB' },
  partially_paid: { label: 'Partially paid', textClass: 'text-[#C27803] dark:text-[#FBBF24]', dotColor: '#E8A23B' },
  paid: { label: 'Paid', textClass: 'text-[#0E8E65] dark:text-[#34D399]', dotColor: '#12A878' },
  overdue: { label: 'Overdue', textClass: 'text-[#C53030] dark:text-[#F87171]', dotColor: '#E45858' },
  cancelled: { label: 'Cancelled', textClass: 'text-[#64748B] dark:text-[#94A3B8]', dotColor: '#94A3B8' },
};

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const BUSINESS_TYPES = [
  'Freelancer / Independent Consultant',
  'Digital / Creative Agency',
  'Retail Shop / Storefront',
  'Wholesaler / Distributor',
  'Software / IT Services',
  'Manufacturing / Trading',
  'Healthcare / Clinic',
  'Education / Training',
  'Logistics / Transport',
  'Other Small Business',
];

export const DEFAULT_PLAN_CONFIGS: PlanConfig[] = [
  {
    planId: 'free',
    name: 'Free Forever',
    tagline: 'Everything unlocked for every Indian business',
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    invoiceLimit: -1,
    aiScanLimit: -1,
    teamLimit: 25,
    features: [
      'Unlimited GST-ready invoices & PDF exports',
      'Unlimited AI Invoice Scanner extractions',
      'Full customer CRM, catalog & payment ledger',
      'Automated reminder templates & history',
      'Revenue, cash flow & GST reports (CSV/PDF)',
      'Up to 25 team members with workspace roles',
    ],
  },
  {
    planId: 'starter',
    name: 'Starter',
    tagline: 'Free during open access — full toolkit included',
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    invoiceLimit: -1,
    aiScanLimit: -1,
    teamLimit: 25,
    features: [
      'Unlimited invoices per month',
      'Full customer CRM & ledger',
      'Branded PDF downloads',
      'Manual & verified payment tracking',
      'Standard revenue & GST reports',
    ],
  },
  {
    planId: 'pro',
    name: 'Pro',
    tagline: 'Free during open access — built for active teams',
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    invoiceLimit: -1,
    aiScanLimit: -1,
    teamLimit: 25,
    features: [
      'Unlimited invoices (fair-use policy)',
      'Unlimited AI Invoice Scanner extractions',
      'Automated payment reminder templates',
      'Advanced cash flow & tax reports',
      'Custom invoice brand colors & footer',
    ],
  },
  {
    planId: 'business',
    name: 'Business',
    tagline: 'Free during open access — multi-member ready',
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    invoiceLimit: -1,
    aiScanLimit: -1,
    teamLimit: 50,
    features: [
      'Unlimited invoices (fair-use policy)',
      'Unlimited AI Invoice Scanner extractions',
      'Up to 50 team members with roles',
      'Expanded analytics & CSV exports',
      'Priority support tickets',
    ],
  },
];

export function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
