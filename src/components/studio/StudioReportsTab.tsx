import { useMemo } from 'react';
import { Download, Printer, BarChart3, TrendingUp, Percent, Receipt, Wallet } from 'lucide-react';
import type { CurrencyCode } from '../../types/models';
import {
  computeStudioReports,
  exportCustomerLedgerCsv,
  exportStudioGstCsv,
  exportStudioPaymentsCsv,
  type StudioState,
} from '../../utils/studioStorage';
import { formatCompactNumber, formatMoney } from '../../utils/formatters';
import { MetricCard, SectionCard } from '../DesignSystem';

export function StudioReportsTab({
  state,
  currency,
  onNotify,
}: {
  state: StudioState;
  currency: CurrencyCode;
  onNotify: (msg: string) => void;
}) {
  const report = useMemo(
    () => computeStudioReports(state.bills, state.expenses, state.payments),
    [state.bills, state.expenses, state.payments]
  );

  const companyName = state.company?.name || 'billmate';
  const hasAnyActivity = state.bills.some((b) => b.status !== 'draft') || state.expenses.length > 0;

  return (
    <div className="space-y-6 animate-page-in">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-extrabold text-[#14243A] dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#12A878] shrink-0" />
            GST & Profit/Loss Reports
          </h3>
          <p className="text-xs text-[#718096]">
            Live tax slab breakdown, monthly ledger, and filing-ready CSV exports from your real data.
          </p>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            disabled={!hasAnyActivity}
            onClick={() => {
              exportStudioGstCsv(state.bills, companyName);
              onNotify('GSTR-1 summary CSV exported.');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] hover:border-[#12A878] text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#12A878]" />
            GSTR-1 CSV
          </button>
          <button
            type="button"
            disabled={state.customers.length === 0 && state.bills.length === 0}
            onClick={() => {
              exportCustomerLedgerCsv(state.customers, state.bills, companyName);
              onNotify('Customer ledger CSV exported.');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] hover:border-[#12A878] text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Client Ledger
          </button>
          <button
            type="button"
            disabled={state.payments.length === 0}
            onClick={() => {
              exportStudioPaymentsCsv(state.payments, companyName);
              onNotify('Payments CSV exported.');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] hover:border-[#12A878] text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Payments CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap transition-opacity"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* P&L KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricCard
          label="Taxable Sales"
          value={formatCompactNumber(report.taxableSalesPaise, currency)}
          sublabel="Before output GST"
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <MetricCard
          label="Output GST"
          value={formatCompactNumber(report.outputGstPaise, currency)}
          sublabel="CGST + SGST + IGST"
          icon={<Percent className="w-4 h-4" />}
          tone="amber"
        />
        <MetricCard
          label="Total Expenses"
          value={formatCompactNumber(report.totalExpensesPaise, currency)}
          sublabel={`${state.expenses.length} expense entry(s)`}
          icon={<Receipt className="w-4 h-4" />}
        />
        <MetricCard
          label="Net Operating Cash"
          value={formatCompactNumber(report.netProfitPaise, currency)}
          sublabel={`Margin: ${report.profitMarginPercent}%`}
          icon={<Wallet className="w-4 h-4" />}
          tone={report.netProfitPaise >= 0 ? 'emerald' : 'danger'}
        />
      </div>

      {!hasAnyActivity ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-10 text-center">
          <p className="text-sm font-bold text-[#14243A] dark:text-white">No report data yet</p>
          <p className="text-xs text-[#718096] mt-1">
            Issue your first active bill or log an expense to unlock GST slab summaries and monthly P&amp;L statements.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* GST Slab Breakdown */}
          <SectionCard
            title="GST Tax Slab Summary"
            description="Grouped by tax rate across active bills"
            className="lg:col-span-7"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-[#718096]">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">GST Slab</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Taxable</th>
                    <th className="py-2.5 px-3 font-semibold text-right">CGST</th>
                    <th className="py-2.5 px-3 font-semibold text-right">SGST</th>
                    <th className="py-2.5 px-3 font-semibold text-right">IGST</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Total Tax</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-[JetBrains_Mono] tabular-nums">
                  {report.slabBreakdown.map((row) => (
                    <tr key={row.ratePercent}>
                      <td className="py-2.5 px-4 font-bold text-[#14243A] dark:text-white">{row.ratePercent}%</td>
                      <td className="py-2.5 px-3 text-right">{formatMoney(row.taxablePaise, currency)}</td>
                      <td className="py-2.5 px-3 text-right">{formatMoney(row.cgstPaise, currency)}</td>
                      <td className="py-2.5 px-3 text-right">{formatMoney(row.sgstPaise, currency)}</td>
                      <td className="py-2.5 px-3 text-right">{formatMoney(row.igstPaise, currency)}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-[#12A878]">{formatMoney(row.totalTaxPaise, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* Profit & Loss Statement */}
          <SectionCard title="Profit & Loss Snapshot" description="Cash basis vs accrual view" padded className="lg:col-span-5">
            <div className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[#718096]">Gross Invoiced (incl. GST)</span>
                <span className="font-[JetBrains_Mono] font-semibold">{formatMoney(report.invoicedRevenuePaise, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#718096]">Cash Collected</span>
                <span className="font-[JetBrains_Mono] font-semibold text-[#12A878]">{formatMoney(report.collectedPaise, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#718096]">Pending Receivables</span>
                <span className="font-[JetBrains_Mono] font-semibold text-[#C27803]">{formatMoney(report.outstandingPaise, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#718096]">Less: Operating Expenses</span>
                <span className="font-[JetBrains_Mono] font-semibold text-[#E45858]">-{formatMoney(report.totalExpensesPaise, currency)}</span>
              </div>
              <div className="flex justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-sm font-extrabold text-[#14243A] dark:text-white">
                <span>Net Cash Profit</span>
                <span className={`font-[JetBrains_Mono] ${report.netProfitPaise >= 0 ? 'text-[#12A878]' : 'text-[#E45858]'}`}>
                  {formatMoney(report.netProfitPaise, currency)}
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-[#718096]">
                <span>Accrual Profit (Taxable − Exp)</span>
                <span className="font-[JetBrains_Mono]">{formatMoney(report.accrualProfitPaise, currency)}</span>
              </div>
            </div>
          </SectionCard>

          {/* Monthly Financial Ledger */}
          <SectionCard title="Monthly Summary Ledger" className="lg:col-span-12">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-[#718096]">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Month</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Invoiced</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Collected</th>
                    <th className="py-2.5 px-4 font-semibold text-right">GST</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Expenses</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Net Cash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-[JetBrains_Mono] tabular-nums">
                  {report.monthlyLedger.map((row) => (
                    <tr key={row.month}>
                      <td className="py-2.5 px-4 font-bold text-[#14243A] dark:text-white">{row.month}</td>
                      <td className="py-2.5 px-4 text-right">{formatMoney(row.invoicedPaise, currency)}</td>
                      <td className="py-2.5 px-4 text-right text-[#12A878]">{formatMoney(row.collectedPaise, currency)}</td>
                      <td className="py-2.5 px-4 text-right">{formatMoney(row.gstPaise, currency)}</td>
                      <td className="py-2.5 px-4 text-right text-[#E45858]">{formatMoney(row.expensesPaise, currency)}</td>
                      <td className={`py-2.5 px-4 text-right font-bold ${row.netPaise >= 0 ? 'text-[#12A878]' : 'text-[#E45858]'}`}>
                        {formatMoney(row.netPaise, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      <p className="text-[11px] text-[#718096] text-center">
        Verify final GST slabs and filings with your chartered accountant prior to submitting returns.
      </p>
    </div>
  );
}
