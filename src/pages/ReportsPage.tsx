import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileText } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { listExpenses, listInvoices, listPayments } from '../services/storageService';
import type { Expense, Invoice, PaymentRecord } from '../types/models';
import { exportRowsToCsv, formatMoney, formatPlainAmount } from '../utils/formatters';
import { downloadReportPdf } from '../utils/pdfGenerator';

export function ReportsPage() {
  const { business } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'revenue';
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

  const activeInvoices = useMemo(() => invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft'), [invoices]);

  const monthlySummary = useMemo(() => {
    const map = new Map<string, { month: string; revenuePaise: number; taxPaise: number; collectedPaise: number; expensePaise: number }>();
    for (const i of activeInvoices) {
      const m = (i.issueDate || '').slice(0, 7);
      const cur = map.get(m) || { month: m, revenuePaise: 0, taxPaise: 0, collectedPaise: 0, expensePaise: 0 };
      cur.revenuePaise += i.grandTotalPaise;
      cur.taxPaise += i.totalTaxPaise;
      map.set(m, cur);
    }
    for (const p of payments) {
      if (p.status === 'refunded' || p.status === 'failed') continue;
      const m = (p.paymentDate || '').slice(0, 7);
      const cur = map.get(m) || { month: m, revenuePaise: 0, taxPaise: 0, collectedPaise: 0, expensePaise: 0 };
      cur.collectedPaise += p.amountPaise;
      map.set(m, cur);
    }
    for (const e of expenses) {
      const m = (e.date || '').slice(0, 7);
      const cur = map.get(m) || { month: m, revenuePaise: 0, taxPaise: 0, collectedPaise: 0, expensePaise: 0 };
      cur.expensePaise += e.amountPaise + e.taxPaise;
      map.set(m, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [activeInvoices, payments, expenses]);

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

  const gstTotals = useMemo(() => {
    return activeInvoices.reduce(
      (acc, i) => ({
        taxable: acc.taxable + i.taxablePaise,
        cgst: acc.cgst + i.cgstPaise,
        sgst: acc.sgst + i.sgstPaise,
        igst: acc.igst + i.igstPaise,
        totalTax: acc.totalTax + i.totalTaxPaise,
      }),
      { taxable: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 }
    );
  }, [activeInvoices]);

  const inputTaxCreditPaise = expenses.reduce((s, e) => s + e.taxPaise, 0);
  const currency = business?.currency || 'INR';

  const handleExportCsv = () => {
    if (tab === 'customers') {
      exportRowsToCsv('billmate_customer_revenue.csv', ['Customer', 'Invoices', 'Billed', 'Paid', 'Outstanding'], customerSummary.map((c) => [c.name, c.count, formatPlainAmount(c.billed), formatPlainAmount(c.paid), formatPlainAmount(c.outstanding)]));
    } else if (tab === 'products') {
      exportRowsToCsv('billmate_product_sales.csv', ['Item', 'Quantity', 'Revenue'], productSummary.map((p) => [p.name, p.qty, formatPlainAmount(p.revenue)]));
    } else if (tab === 'gst') {
      exportRowsToCsv('billmate_gst_summary.csv', ['Invoice', 'Date', 'Customer', 'GSTIN', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'], activeInvoices.map((i) => [i.invoiceNumber, i.issueDate, i.customerName, i.customerGstin || '', formatPlainAmount(i.taxablePaise), formatPlainAmount(i.cgstPaise), formatPlainAmount(i.sgstPaise), formatPlainAmount(i.igstPaise), formatPlainAmount(i.grandTotalPaise)]));
    } else {
      exportRowsToCsv('billmate_monthly_summary.csv', ['Month', 'Invoiced', 'Collected', 'Expenses', 'Net Cash Flow'], monthlySummary.map((m) => [m.month, formatPlainAmount(m.revenuePaise), formatPlainAmount(m.collectedPaise), formatPlainAmount(m.expensePaise), formatPlainAmount(m.collectedPaise - m.expensePaise)]));
    }
  };

  const handleExportPdf = () => {
    downloadReportPdf(
      `BillMate AI — ${tab.toUpperCase()} Report`,
      `${business?.name || ''} · Exported ${new Date().toLocaleDateString('en-IN')}`,
      tab === 'gst'
        ? ['Invoice', 'Customer', 'Taxable', 'CGST', 'SGST', 'IGST']
        : ['Month', 'Invoiced', 'Collected', 'Expenses', 'Net Cash Flow'],
      tab === 'gst'
        ? activeInvoices.map((i) => [i.invoiceNumber, i.customerName, formatPlainAmount(i.taxablePaise), formatPlainAmount(i.cgstPaise), formatPlainAmount(i.sgstPaise), formatPlainAmount(i.igstPaise)])
        : monthlySummary.map((m) => [m.month, formatPlainAmount(m.revenuePaise), formatPlainAmount(m.collectedPaise), formatPlainAmount(m.expensePaise), formatPlainAmount(m.collectedPaise - m.expensePaise)]),
      `billmate_${tab}_report.pdf`
    );
  };

  return (
    <AppShell
      title={tab === 'gst' ? 'Tax & GST Summary' : 'Reports & Analytics'}
      subtitle="Transparent accounting summaries derived from your workspace records"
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
      <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 mb-6">
        {[
          { id: 'revenue', label: 'Revenue & Cash Flow' },
          { id: 'customers', label: 'Customer-wise' },
          { id: 'products', label: 'Product Sales' },
          { id: 'gst', label: 'Tax & GST' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setParams({ tab: t.id })}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === t.id ? 'bg-white dark:bg-[#111A2B] text-[#14243A] dark:text-white shadow-sm' : 'text-[#475569] dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-[#718096]">Loading reports...</p>
      ) : tab === 'gst' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              { label: 'Taxable Sales', val: formatMoney(gstTotals.taxable, currency) },
              { label: 'Output CGST', val: formatMoney(gstTotals.cgst, currency) },
              { label: 'Output SGST', val: formatMoney(gstTotals.sgst, currency) },
              { label: 'Output IGST', val: formatMoney(gstTotals.igst, currency) },
              { label: 'Expense Tax Paid', val: formatMoney(inputTaxCreditPaise, currency) },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4">
                <p className="text-xs text-[#718096]">{k.label}</p>
                <p className="text-lg font-mono font-bold tabular-nums mt-1">{k.val}</p>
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
                  <th className="px-4 py-3">Customer / GSTIN</th>
                  <th className="px-4 py-3 text-right">Taxable</th>
                  <th className="px-4 py-3 text-right">CGST</th>
                  <th className="px-4 py-3 text-right">SGST</th>
                  <th className="px-4 py-3 text-right">IGST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs tabular-nums">
                {activeInvoices.map((i) => (
                  <tr key={i.id}>
                    <td className="px-4 py-2.5">{i.invoiceNumber}</td>
                    <td className="px-4 py-2.5 font-sans">{i.customerName}{i.customerGstin ? ` · ${i.customerGstin}` : ''}</td>
                    <td className="px-4 py-2.5 text-right">{formatMoney(i.taxablePaise, currency)}</td>
                    <td className="px-4 py-2.5 text-right">{formatMoney(i.cgstPaise, currency)}</td>
                    <td className="px-4 py-2.5 text-right">{formatMoney(i.sgstPaise, currency)}</td>
                    <td className="px-4 py-2.5 text-right">{formatMoney(i.igstPaise, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
