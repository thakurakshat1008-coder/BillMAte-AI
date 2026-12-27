import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileText } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { listExpenses, listInvoices, listPayments } from '../services/storageService';
import type { Expense, Invoice, PaymentRecord } from '../types/models';
import { exportRowsToCsv, formatDateShort, formatMoney, formatPlainAmount } from '../utils/formatters';
import { downloadReportPdf } from '../utils/pdfGenerator';
import { isIsoInBounds, resolveDateBounds, summarizeByHsnSac, type DateRangePreset } from '../utils/analytics';

const DATE_PRESETS: Array<{ value: DateRangePreset; label: string }> = [
  { value: 'this_fy', label: 'Current FY (Apr–Mar)' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'last_3_months', label: 'Last 3 Months' },
  { value: 'this_week', label: 'This Week' },
  { value: 'today', label: 'Today' },
  { value: 'all', label: 'All Time' },
  { value: 'custom', label: 'Custom Range' },
];

export function ReportsPage() {
  const { business } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'revenue';
  const [preset, setPreset] = useState<DateRangePreset>('this_fy');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!business) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [i, p, e] = await Promise.all([
          listInvoices(business.id, business.ownerId),
          listPayments(business.id, business.ownerId),
          listExpenses(business.id, business.ownerId),
        ]);
        setInvoices(i);
        setPayments(p);
        setExpenses(e);
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [business]);

  const bounds = useMemo(
    () => resolveDateBounds(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const periodInvoices = useMemo(
    () => invoices.filter((i) => isIsoInBounds(i.issueDate, bounds)),
    [invoices, bounds]
  );
  const periodPayments = useMemo(
    () => payments.filter((p) => isIsoInBounds(p.paymentDate, bounds)),
    [payments, bounds]
  );
  const periodExpenses = useMemo(
    () => expenses.filter((e) => isIsoInBounds(e.date, bounds)),
    [expenses, bounds]
  );

  const activeInvoices = useMemo(
    () => periodInvoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft'),
    [periodInvoices]
  );
  const cancelledInvoices = useMemo(
    () => periodInvoices.filter((i) => i.status === 'cancelled'),
    [periodInvoices]
  );

  const monthlySummary = useMemo(() => {
    const map = new Map<string, { month: string; revenuePaise: number; taxPaise: number; collectedPaise: number; expensePaise: number }>();
    for (const i of activeInvoices) {
      const m = (i.issueDate || '').slice(0, 7);
      const cur = map.get(m) || { month: m, revenuePaise: 0, taxPaise: 0, collectedPaise: 0, expensePaise: 0 };
      cur.revenuePaise += i.grandTotalPaise;
      cur.taxPaise += i.totalTaxPaise;
      map.set(m, cur);
    }
    for (const p of periodPayments) {
      if (p.status === 'refunded' || p.status === 'failed') continue;
      const m = (p.paymentDate || '').slice(0, 7);
      const cur = map.get(m) || { month: m, revenuePaise: 0, taxPaise: 0, collectedPaise: 0, expensePaise: 0 };
      cur.collectedPaise += p.amountPaise;
      map.set(m, cur);
    }
    for (const e of periodExpenses) {
      const m = (e.date || '').slice(0, 7);
      const cur = map.get(m) || { month: m, revenuePaise: 0, taxPaise: 0, collectedPaise: 0, expensePaise: 0 };
      cur.expensePaise += e.amountPaise + e.taxPaise;
      map.set(m, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [activeInvoices, periodPayments, periodExpenses]);

  const customerSummary = useMemo(() => {
    const map = new Map<string, { name: string; billed: number; paid: number; outstanding: number; count: number }>();
    for (const i of activeInvoices) {
      const cur = map.get(i.customerName) || { name: i.customerName, billed: 0, paid: 0, outstanding: 0, count: 0 };
      cur.billed += i.grandTotalPaise;
      cur.paid += i.amountPaidPaise;
      cur.outstanding += i.balanceDuePaise;
      cur.count += 1;
      map.set(i.customerName, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.billed - a.billed);
  }, [activeInvoices]);

  const productSummary = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const i of activeInvoices) {
      for (const it of i.items) {
        const cur = map.get(it.description) || { name: it.description, qty: 0, revenue: 0 };
        cur.qty += it.quantity;
        cur.revenue += it.lineTotalPaise;
        map.set(it.description, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [activeInvoices]);

  const hsnSummary = useMemo(() => summarizeByHsnSac(activeInvoices), [activeInvoices]);

  const gstTotals = useMemo(
    () =>
      activeInvoices.reduce(
        (acc, i) => ({
          taxable: acc.taxable + i.taxablePaise,
          cgst: acc.cgst + i.cgstPaise,
          sgst: acc.sgst + i.sgstPaise,
          igst: acc.igst + i.igstPaise,
          totalTax: acc.totalTax + i.totalTaxPaise,
        }),
        { taxable: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 }
      ),
    [activeInvoices]
  );

  const inputTaxCreditPaise = periodExpenses.reduce((s, e) => s + e.taxPaise, 0);
  const netGstPayablePaise = gstTotals.totalTax - inputTaxCreditPaise;

  const pnl = useMemo(() => {
    const grossSales = activeInvoices.reduce((s, i) => s + i.taxablePaise, 0);
    const totalBilledWithTax = activeInvoices.reduce((s, i) => s + i.grandTotalPaise, 0);
    const shippingAdditional = activeInvoices.reduce(
      (s, i) => s + (i.shippingChargesPaise || 0) + (i.additionalChargesPaise || 0),
      0
    );
    const totalCollected = periodPayments
      .filter((p) => p.status === 'recorded' || p.status === 'verified')
      .reduce((s, p) => s + p.amountPaise, 0);
    const totalRefunded = periodPayments
      .filter((p) => p.status === 'refunded')
      .reduce((s, p) => s + p.amountPaise, 0);
    const baseExpenses = periodExpenses.reduce((s, e) => s + e.amountPaise, 0);
    const totalExpenses = periodExpenses.reduce((s, e) => s + e.amountPaise + e.taxPaise, 0);
    const estProfitExTax = grossSales + shippingAdditional - baseExpenses;
    const estMarginPct =
      grossSales + shippingAdditional > 0
        ? Math.round((estProfitExTax / (grossSales + shippingAdditional)) * 1000) / 10
        : 0;
    const expenseByCategory = new Map<string, number>();
    for (const e of periodExpenses) {
      expenseByCategory.set(e.category, (expenseByCategory.get(e.category) || 0) + e.amountPaise);
    }
    return {
      grossSales,
      totalBilledWithTax,
      shippingAdditional,
      totalCollected,
      totalRefunded,
      baseExpenses,
      totalExpenses,
      estProfitExTax,
      estMarginPct,
      categories: Array.from(expenseByCategory.entries())
        .map(([category, amountPaise]) => ({ category, amountPaise }))
        .sort((a, b) => b.amountPaise - a.amountPaise),
    };
  }, [activeInvoices, periodPayments, periodExpenses]);

  const currency = business?.currency || 'INR';

  const handleExportCsv = () => {
    if (tab === 'customers') {
      exportRowsToCsv(
        'billmate_customer_revenue.csv',
        ['Customer', 'Invoices', 'Billed', 'Paid', 'Outstanding'],
        customerSummary.map((c) => [c.name, c.count, formatPlainAmount(c.billed), formatPlainAmount(c.paid), formatPlainAmount(c.outstanding)])
      );
    } else if (tab === 'products') {
      exportRowsToCsv(
        'billmate_product_sales.csv',
        ['Item', 'Quantity', 'Revenue'],
        productSummary.map((p) => [p.name, p.qty, formatPlainAmount(p.revenue)])
      );
    } else if (tab === 'hsn') {
      exportRowsToCsv(
        'billmate_hsn_sac_summary.csv',
        ['HSN/SAC', 'Tax Rate %', 'Quantity', 'Taxable Value', 'GST Amount', 'Total Value'],
        hsnSummary.map((h) => [h.hsnSac, h.taxRatePercent, h.quantity, formatPlainAmount(h.taxablePaise), formatPlainAmount(h.taxPaise), formatPlainAmount(h.totalPaise)])
      );
    } else if (tab === 'pnl') {
      exportRowsToCsv(
        'billmate_pnl_estimate.csv',
        ['Metric', 'Amount'],
        [
          ['Period', bounds.label],
          ['Taxable Revenue (Ex-GST)', formatPlainAmount(pnl.grossSales)],
          ['Shipping & Additional Charges', formatPlainAmount(pnl.shippingAdditional)],
          ['Total Billed (Incl. GST)', formatPlainAmount(pnl.totalBilledWithTax)],
          ['Operating Expenses (Ex-GST)', formatPlainAmount(pnl.baseExpenses)],
          ['Estimated Operating Profit (Ex-GST)', formatPlainAmount(pnl.estProfitExTax)],
          ['Collected Cash (Net of Refunds)', formatPlainAmount(pnl.totalCollected)],
          ['Refunded Payments', formatPlainAmount(pnl.totalRefunded)],
        ]
      );
    } else if (tab === 'gst') {
      exportRowsToCsv(
        'billmate_gst_summary.csv',
        ['Invoice', 'Date', 'Customer', 'GSTIN', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'],
        activeInvoices.map((i) => [
          i.invoiceNumber,
          i.issueDate,
          i.customerName,
          i.customerGstin || '',
          formatPlainAmount(i.taxablePaise),
          formatPlainAmount(i.cgstPaise),
          formatPlainAmount(i.sgstPaise),
          formatPlainAmount(i.igstPaise),
          formatPlainAmount(i.grandTotalPaise),
        ])
      );
    } else {
      exportRowsToCsv(
        'billmate_monthly_summary.csv',
        ['Month', 'Invoiced', 'Collected', 'Expenses', 'Net Cash Flow'],
        monthlySummary.map((m) => [
          m.month,
          formatPlainAmount(m.revenuePaise),
          formatPlainAmount(m.collectedPaise),
          formatPlainAmount(m.expensePaise),
          formatPlainAmount(m.collectedPaise - m.expensePaise),
        ])
      );
    }
  };

  const handleExportPdf = () => {
    const subtitle = `${business?.name || ''} · ${bounds.label} · Exported ${new Date().toLocaleDateString('en-IN')}`;
    if (tab === 'hsn') {
      downloadReportPdf(
        'BillMate AI — HSN / SAC Summary',
        subtitle,
        ['HSN/SAC', 'Tax %', 'Qty', 'Taxable', 'GST', 'Total'],
        hsnSummary.map((h) => [h.hsnSac, `${h.taxRatePercent}%`, h.quantity, formatPlainAmount(h.taxablePaise), formatPlainAmount(h.taxPaise), formatPlainAmount(h.totalPaise)]),
        'billmate_hsn_sac_report.pdf'
      );
      return;
    }
    if (tab === 'pnl') {
      downloadReportPdf(
        'BillMate AI — Profit & Loss Estimate',
        subtitle,
        ['Line Item', 'Amount'],
        [
          ['Taxable Revenue (Ex-GST)', formatPlainAmount(pnl.grossSales)],
          ['Shipping & Additional Charges', formatPlainAmount(pnl.shippingAdditional)],
          ['Operating Expenses (Ex-GST)', formatPlainAmount(pnl.baseExpenses)],
          ['Estimated Operating Profit (Ex-GST)', formatPlainAmount(pnl.estProfitExTax)],
          ['Output GST Collected', formatPlainAmount(gstTotals.totalTax)],
          ['Input GST Credit (Expenses)', formatPlainAmount(inputTaxCreditPaise)],
          ['Net GST Payable Estimate', formatPlainAmount(netGstPayablePaise)],
        ],
        'billmate_pnl_report.pdf'
      );
      return;
    }
    downloadReportPdf(
      `BillMate AI — ${tab.toUpperCase()} Report`,
      subtitle,
      tab === 'gst'
        ? ['Invoice', 'Customer', 'Taxable', 'CGST', 'SGST', 'IGST']
        : ['Month', 'Invoiced', 'Collected', 'Expenses', 'Net Cash Flow'],
      tab === 'gst'
        ? activeInvoices.map((i) => [
            i.invoiceNumber,
            i.customerName,
            formatPlainAmount(i.taxablePaise),
            formatPlainAmount(i.cgstPaise),
            formatPlainAmount(i.sgstPaise),
            formatPlainAmount(i.igstPaise),
          ])
        : monthlySummary.map((m) => [
            m.month,
            formatPlainAmount(m.revenuePaise),
            formatPlainAmount(m.collectedPaise),
            formatPlainAmount(m.expensePaise),
            formatPlainAmount(m.collectedPaise - m.expensePaise),
          ]),
      `billmate_${tab}_report.pdf`
    );
  };

  return (
    <AppShell
      title={tab === 'gst' ? 'Tax & GST Summary' : 'Reports & Analytics'}
      subtitle={`${bounds.label} · Transparent accounting summaries derived from your workspace records`}
      actions={
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button type="button" onClick={handleExportPdf} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs font-semibold">
            <FileText className="w-3.5 h-3.5" />
            PDF
          </button>
        </div>
      }
    >
      {/* Tabs + Indian FY date-range controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-6">
        <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
          {[
            { id: 'revenue', label: 'Revenue & Cash Flow' },
            { id: 'pnl', label: 'Profit & Loss' },
            { id: 'customers', label: 'Customer-wise' },
            { id: 'products', label: 'Product Sales' },
            { id: 'gst', label: 'Tax & GST' },
            { id: 'hsn', label: 'HSN / SAC' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setParams({ tab: t.id })}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                tab === t.id ? 'bg-white dark:bg-[#111A2B] text-[#14243A] dark:text-white shadow-sm' : 'text-[#475569] dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as DateRangePreset)}
            aria-label="Report period"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-3 py-1.5 text-xs font-semibold"
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
          {preset === 'custom' && (
            <>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} aria-label="Start date" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-2.5 py-1.5 text-xs" />
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} aria-label="End date" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] px-2.5 py-1.5 text-xs" />
            </>
          )}
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[#718096]">Loading reports...</p>
      ) : tab === 'gst' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {[
              { label: 'Taxable Sales', val: formatMoney(gstTotals.taxable, currency), cls: '' },
              { label: 'Output CGST', val: formatMoney(gstTotals.cgst, currency), cls: '' },
              { label: 'Output SGST', val: formatMoney(gstTotals.sgst, currency), cls: '' },
              { label: 'Output IGST', val: formatMoney(gstTotals.igst, currency), cls: '' },
              { label: 'Expense ITC Est.', val: formatMoney(inputTaxCreditPaise, currency), cls: 'text-[#12A878]' },
              {
                label: netGstPayablePaise >= 0 ? 'Net GST Payable' : 'Net ITC Credit',
                val: formatMoney(Math.abs(netGstPayablePaise), currency),
                cls: netGstPayablePaise >= 0 ? 'text-[#C27803]' : 'text-[#12A878]',
              },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
                <p className="text-xs text-[#718096]">{k.label}</p>
                <p className={`text-base font-mono font-bold tabular-nums mt-1 ${k.cls}`}>{k.val}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-[#718096]">
            Note: This summary is provided for bookkeeping reference only and does not represent statutory GST filing. Always verify figures with your accountant before submitting returns.
          </p>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[700px]">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Customer / GSTIN</th>
                  <th className="px-4 py-3 text-right">Taxable</th>
                  <th className="px-4 py-3 text-right">CGST</th>
                  <th className="px-4 py-3 text-right">SGST</th>
                  <th className="px-4 py-3 text-right">IGST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs tabular-nums">
                {activeInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center font-sans text-[#718096]">No taxable invoices in this period.</td>
                  </tr>
                ) : (
                  activeInvoices.map((i) => (
                    <tr key={i.id}>
                      <td className="px-4 py-2.5">{i.invoiceNumber}</td>
                      <td className="px-4 py-2.5 font-sans text-[#718096]">{formatDateShort(i.issueDate)}</td>
                      <td className="px-4 py-2.5 font-sans">{i.customerName}{i.customerGstin ? ` · ${i.customerGstin}` : ''}</td>
                      <td className="px-4 py-2.5 text-right">{formatMoney(i.taxablePaise, currency)}</td>
                      <td className="px-4 py-2.5 text-right">{formatMoney(i.cgstPaise, currency)}</td>
                      <td className="px-4 py-2.5 text-right">{formatMoney(i.sgstPaise, currency)}</td>
                      <td className="px-4 py-2.5 text-right">{formatMoney(i.igstPaise, currency)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {cancelledInvoices.length > 0 && (
            <div className="rounded-xl border border-[#E45858]/30 bg-white dark:bg-[#111A2B] overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-[#14243A] dark:text-white">Cancelled Invoices & Credit Notes ({cancelledInvoices.length})</h3>
              </div>
              <table className="w-full text-xs text-left min-w-[600px]">
                <thead className="bg-slate-50 dark:bg-slate-900/40 text-[#718096]">
                  <tr>
                    <th className="px-4 py-2.5">Invoice #</th>
                    <th className="px-4 py-2.5">Credit Note #</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5">Reason</th>
                    <th className="px-4 py-2.5 text-right">Original Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {cancelledInvoices.map((ci) => (
                    <tr key={ci.id}>
                      <td className="px-4 py-2.5 font-mono">{ci.invoiceNumber}</td>
                      <td className="px-4 py-2.5 font-mono text-[#E45858]">{ci.creditNoteNumber || '—'}</td>
                      <td className="px-4 py-2.5">{ci.customerName}</td>
                      <td className="px-4 py-2.5 text-[#718096]">{ci.cancelReason || '—'}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatMoney(ci.grandTotalPaise, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === 'hsn' ? (
        <div className="space-y-4">
          <p className="text-xs text-[#718096]">
            Grouped by HSN/SAC code and GST slab from active invoices in {bounds.label}. Items without a code appear under <span className="font-mono">UNSPECIFIED</span>.
          </p>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[600px]">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
                <tr>
                  <th className="px-5 py-3">HSN / SAC Code</th>
                  <th className="px-4 py-3 text-right">GST Rate</th>
                  <th className="px-4 py-3 text-right">Total Qty</th>
                  <th className="px-4 py-3 text-right">Taxable Value</th>
                  <th className="px-4 py-3 text-right">GST Amount</th>
                  <th className="px-5 py-3 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs tabular-nums">
                {hsnSummary.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-6 text-center font-sans text-[#718096]">No billed line items in this period.</td>
                  </tr>
                ) : (
                  hsnSummary.map((h) => (
                    <tr key={`${h.hsnSac}_${h.taxRatePercent}`}>
                      <td className="px-5 py-3 font-semibold">{h.hsnSac}</td>
                      <td className="px-4 py-3 text-right">{h.taxRatePercent}%</td>
                      <td className="px-4 py-3 text-right">{h.quantity}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(h.taxablePaise, currency)}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(h.taxPaise, currency)}</td>
                      <td className="px-5 py-3 text-right font-semibold">{formatMoney(h.totalPaise, currency)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'pnl' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
              <p className="text-xs text-[#718096]">Taxable Revenue (Ex-GST)</p>
              <p className="text-lg font-mono font-bold tabular-nums mt-1">{formatMoney(pnl.grossSales + pnl.shippingAdditional, currency)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
              <p className="text-xs text-[#718096]">Operating Expenses (Ex-GST)</p>
              <p className="text-lg font-mono font-bold tabular-nums mt-1 text-[#C27803]">{formatMoney(pnl.baseExpenses, currency)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
              <p className="text-xs text-[#718096]">Est. Operating Profit</p>
              <p className={`text-lg font-mono font-bold tabular-nums mt-1 ${pnl.estProfitExTax >= 0 ? 'text-[#12A878]' : 'text-[#E45858]'}`}>
                {formatMoney(pnl.estProfitExTax, currency)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
              <p className="text-xs text-[#718096]">Estimated Margin</p>
              <p className="text-lg font-mono font-bold tabular-nums mt-1">{pnl.estMarginPct}%</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-2.5 text-sm">
              <h3 className="text-sm font-bold text-[#14243A] dark:text-white mb-2">Income & Cash Summary</h3>
              <div className="flex justify-between">
                <span className="text-[#718096]">Taxable Sales</span>
                <span className="font-mono tabular-nums">{formatMoney(pnl.grossSales, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#718096]">Shipping & Additional Charges</span>
                <span className="font-mono tabular-nums">{formatMoney(pnl.shippingAdditional, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#718096]">Output GST Billed</span>
                <span className="font-mono tabular-nums">{formatMoney(gstTotals.totalTax, currency)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800 font-semibold">
                <span>Total Billed (Incl. GST)</span>
                <span className="font-mono tabular-nums">{formatMoney(pnl.totalBilledWithTax, currency)}</span>
              </div>
              <div className="flex justify-between text-[#12A878]">
                <span>Net Cash Collected</span>
                <span className="font-mono tabular-nums">{formatMoney(pnl.totalCollected, currency)}</span>
              </div>
              <div className="flex justify-between text-[#E45858]">
                <span>Refunds Logged</span>
                <span className="font-mono tabular-nums">{formatMoney(pnl.totalRefunded, currency)}</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5">
              <h3 className="text-sm font-bold text-[#14243A] dark:text-white mb-3">Expenses by Category (Ex-GST)</h3>
              {pnl.categories.length === 0 ? (
                <p className="text-xs text-[#718096]">No expenses recorded in this period.</p>
              ) : (
                <div className="space-y-2.5 text-sm">
                  {pnl.categories.map((c) => {
                    const pct = pnl.baseExpenses > 0 ? Math.round((c.amountPaise / pnl.baseExpenses) * 100) : 0;
                    return (
                      <div key={c.category}>
                        <div className="flex justify-between text-xs mb-1">
                          <span>{c.category}</span>
                          <span className="font-mono tabular-nums">{formatMoney(c.amountPaise, currency)} ({pct}%)</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-[#14243A] dark:bg-[#12A878]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <p className="text-xs text-[#718096]">
            Estimate note: Figures exclude depreciation, opening/closing inventory valuation, and income tax provisions.
          </p>
        </div>
      ) : tab === 'customers' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[600px]">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-4 py-3 text-right">Invoices</th>
                <th className="px-4 py-3 text-right">Billed</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-5 py-3 text-right">Outstanding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {customerSummary.map((c) => (
                <tr key={c.name}>
                  <td className="px-5 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{c.count}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatMoney(c.billed, currency)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#12A878]">{formatMoney(c.paid, currency)}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-[#C27803]">{formatMoney(c.outstanding, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'products' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[500px]">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
              <tr>
                <th className="px-5 py-3">Item / Service</th>
                <th className="px-4 py-3 text-right">Units Sold</th>
                <th className="px-5 py-3 text-right">Total Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {productSummary.map((p) => (
                <tr key={p.name}>
                  <td className="px-5 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{p.qty}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold">{formatMoney(p.revenue, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySummary.map((m) => ({ month: m.month, Invoiced: m.revenuePaise / 100, Collected: m.collectedPaise / 100, Expenses: m.expensePaise / 100 }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#718096' }} />
                <YAxis tick={{ fontSize: 11, fill: '#718096' }} width={56} />
                <Tooltip />
                <Bar dataKey="Invoiced" fill="#14243A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Collected" fill="#12A878" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expenses" fill="#E8A23B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[600px]">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs text-[#718096]">
                <tr>
                  <th className="px-5 py-3">Month</th>
                  <th className="px-4 py-3 text-right">Invoiced</th>
                  <th className="px-4 py-3 text-right">Collected</th>
                  <th className="px-4 py-3 text-right">Expenses</th>
                  <th className="px-5 py-3 text-right">Net Cash Flow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs tabular-nums">
                {monthlySummary.map((m) => (
                  <tr key={m.month}>
                    <td className="px-5 py-3">{m.month}</td>
                    <td className="px-4 py-3 text-right">{formatMoney(m.revenuePaise, currency)}</td>
                    <td className="px-4 py-3 text-right text-[#12A878]">{formatMoney(m.collectedPaise, currency)}</td>
                    <td className="px-4 py-3 text-right text-[#C27803]">{formatMoney(m.expensePaise, currency)}</td>
                    <td className="px-5 py-3 text-right font-semibold">{formatMoney(m.collectedPaise - m.expensePaise, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
