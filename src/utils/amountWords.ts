import type { CurrencyCode } from '../types/models';

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function threeDigitsToWords(n: number): string {
  if (n === 0) return '';
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h && rem) return `${ONES[h]} Hundred ${twoDigitsToWords(rem)}`;
  if (h) return `${ONES[h]} Hundred`;
  return twoDigitsToWords(rem);
}

function numberToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  let rem = num % 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;

  if (crore > 0) parts.push(`${numberToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (rem > 0) parts.push(threeDigitsToWords(rem));

  return parts.join(' ').trim();
}

function numberToInternationalWords(num: number): string {
  if (num === 0) return 'Zero';
  const scales = ['', 'Thousand', 'Million', 'Billion'];
  const parts: string[] = [];
  let rem = num;
  let scaleIdx = 0;

  while (rem > 0 && scaleIdx < scales.length) {
    const chunk = rem % 1000;
    if (chunk > 0) {
      const label = scales[scaleIdx];
      parts.unshift(label ? `${threeDigitsToWords(chunk)} ${label}` : threeDigitsToWords(chunk));
    }
    rem = Math.floor(rem / 1000);
    scaleIdx += 1;
  }
  return parts.join(' ').trim();
}

const CURRENCY_LABELS: Record<CurrencyCode, { major: string; majorPlural: string; minor: string; minorPlural: string }> = {
  INR: { major: 'Rupee', majorPlural: 'Rupees', minor: 'Paisa', minorPlural: 'Paise' },
  USD: { major: 'Dollar', majorPlural: 'Dollars', minor: 'Cent', minorPlural: 'Cents' },
  EUR: { major: 'Euro', majorPlural: 'Euros', minor: 'Cent', minorPlural: 'Cents' },
  GBP: { major: 'Pound', majorPlural: 'Pounds', minor: 'Penny', minorPlural: 'Pence' },
};

/**
 * Converts integer paise/cents into properly worded legal invoice amount text.
 * Uses Indian numbering system (Crore / Lakh / Thousand) for INR.
 */
export function amountToWords(paise: number, currency: CurrencyCode = 'INR'): string {
  const safePaise = Math.max(0, Math.round(Number.isFinite(paise) ? paise : 0));
  const whole = Math.floor(safePaise / 100);
  const frac = safePaise % 100;
  const labels = CURRENCY_LABELS[currency] || CURRENCY_LABELS.INR;
  const wordFn = currency === 'INR' ? numberToIndianWords : numberToInternationalWords;

  const wholeWords = wordFn(whole);
  const majorLabel = whole === 1 ? labels.major : labels.majorPlural;

  if (frac > 0) {
    const fracWords = twoDigitsToWords(frac);
    const minorLabel = frac === 1 ? labels.minor : labels.minorPlural;
    return `${wholeWords} ${majorLabel} and ${fracWords} ${minorLabel} Only`;
  }
  return `${wholeWords} ${majorLabel} Only`;
}

/**
 * Builds a standard NPCI UPI deep-link URI suitable for QR codes.
 * Returns empty string if upiId is missing or invalid.
 */
export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amountPaise: number;
  note?: string;
}): string {
  const pa = params.upiId.trim();
  if (!pa || !pa.includes('@')) return '';
  const pn = (params.payeeName || 'BillMate Payee').trim().slice(0, 60);
  const safePaise = Math.max(0, Math.round(params.amountPaise));
  const query = new URLSearchParams();
  query.set('pa', pa);
  query.set('pn', pn);
  if (safePaise > 0) {
    query.set('am', (safePaise / 100).toFixed(2));
  }
  query.set('cu', 'INR');
  if (params.note?.trim()) {
    query.set('tn', params.note.trim().slice(0, 50));
  }
  return `upi://pay?${query.toString()}`;
}

/**
 * Builds an honest, copyable payment follow-up message (no fake delivery claim).
 */
export function buildBillShareText(params: {
  companyName: string;
  invoiceNumber: string;
  customerName: string;
  totalFormatted: string;
  balanceFormatted: string;
  dueDate: string;
  upiId?: string;
  isQuote?: boolean;
}): string {
  const sender = params.companyName.trim() || 'Our Business';
  const greeting = params.customerName.trim() ? `Hello ${params.customerName.trim()},` : 'Hello,';
  if (params.isQuote) {
    return `${greeting}\n\nPlease find quote ${params.invoiceNumber} from ${sender} for ${params.totalFormatted}. Valid until ${params.dueDate || 'further notice'}.\n\nReply to confirm and we will issue the tax invoice right away.`;
  }
  const lines = [
    greeting,
    '',
    `Here are the details for invoice ${params.invoiceNumber} from ${sender}:`,
    `Total Amount: ${params.totalFormatted}`,
    `Balance Due: ${params.balanceFormatted}`,
  ];
  if (params.dueDate) lines.push(`Due Date: ${params.dueDate}`);
  if (params.upiId?.trim()) lines.push(`UPI ID: ${params.upiId.trim()}`);
  lines.push('', 'Thank you for your business.');
  return lines.join('\n');
}
