import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, ArrowRight } from 'lucide-react';
import { calculateInvoiceTotals, toPaise } from '../utils/invoiceMath';
import { formatMoney } from '../utils/formatters';
import { Tilt3DCard } from './MotionEffects';
import type { TaxMode } from '../types/models';

const GST_SLABS = [0, 5, 12, 18, 28];

/**
 * Interactive GST invoice calculator powered by BillMate AI's exact integer-paise math engine.
 */
export function InteractiveGstDemo() {
  const [unitPrice, setUnitPrice] = useState('');
  const [qty, setQty] = useState('1');
  const [discountPct, setDiscountPct] = useState('');
  const [taxRate, setTaxRate] = useState(18);
  const [taxMode, setTaxMode] = useState<TaxMode>('intra');

  const totals = useMemo(() => {
    const parsedPrice = toPaise(unitPrice);
    const parsedQty = Math.max(0, Number(qty) || 0);
    const parsedDisc = Math.max(0, Math.min(100, Number(discountPct) || 0));
    return calculateInvoiceTotals(
      [
        {
          id: 'calc',
          description: 'Calculation',
          quantity: parsedQty,
          unitPricePaise: parsedPrice,
          discountPercent: parsedDisc,
          taxRatePercent: taxRate,
        },
      ],
      taxMode
    );
  }, [unitPrice, qty, discountPct, taxRate, taxMode]);

  return (
    <Tilt3DCard
      maxTilt={4}
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] shadow-lg overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Controls */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#12A878]">
              <Calculator className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#14243A] dark:text-white">
                Try the live GST math engine
              </h3>
              <p className="text-xs text-[#718096] dark:text-slate-400">
                Runs on the exact integer-paise calculator used inside your invoices.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Unit price (₹)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-sm font-[JetBrains_Mono] tabular-nums text-[#14243A] dark:text-white focus:bg-white dark:focus:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#12A878]/25 focus:border-[#12A878]"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Quantity
              </span>
              <input
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-sm font-[JetBrains_Mono] tabular-nums text-[#14243A] dark:text-white focus:bg-white dark:focus:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#12A878]/25 focus:border-[#12A878]"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Discount (%)
              </span>
              <input
                type="number"
                min="0"
                max="100"
                placeholder="0"
                value={discountPct}
                onChange={(e) => setDiscountPct(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-sm font-[JetBrains_Mono] tabular-nums text-[#14243A] dark:text-white focus:bg-white dark:focus:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#12A878]/25 focus:border-[#12A878]"
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                GST slab
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] p-1 gap-1">
                {GST_SLABS.map((slab) => (
                  <button
                    key={slab}
                    type="button"
                    onClick={() => setTaxRate(slab)}
                    className={`px-2.5 py-1 rounded-md text-xs font-[JetBrains_Mono] font-semibold transition-colors ${
                      taxRate === slab
                        ? 'bg-[#14243A] dark:bg-[#12A878] text-white'
                        : 'text-[#475569] dark:text-slate-400 hover:text-[#14243A] dark:hover:text-white'
                    }`}
                  >
                    {slab}%
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Supply type
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] p-1 gap-1">
                {(
                  [
                    ['intra', 'CGST + SGST'],
                    ['inter', 'IGST'],
                    ['none', 'No tax'],
                  ] as Array<[TaxMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTaxMode(mode)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      taxMode === mode
                        ? 'bg-[#14243A] dark:bg-[#12A878] text-white'
                        : 'text-[#475569] dark:text-slate-400 hover:text-[#14243A] dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live Output */}
        <div className="lg:col-span-5 bg-[#14243A] dark:bg-[#0B1220] border-t lg:border-t-0 lg:border-l border-slate-800 p-6 sm:p-8 flex flex-col justify-between text-white">
          <div className="space-y-3 text-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Live breakdown
            </p>
            <div className="flex justify-between text-slate-300">
              <span>Subtotal</span>
              <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(totals.subtotalPaise, 'INR')}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Discount</span>
              <span className="font-[JetBrains_Mono] tabular-nums">−{formatMoney(totals.discountPaise, 'INR')}</span>
            </div>
            <div className="flex justify-between text-slate-200 pt-2 border-t border-white/10">
              <span>Taxable value</span>
              <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(totals.taxablePaise, 'INR')}</span>
            </div>
            {taxMode === 'intra' && (
              <>
                <div className="flex justify-between text-slate-300">
                  <span>CGST ({taxRate / 2}%)</span>
                  <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(totals.cgstPaise, 'INR')}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>SGST ({taxRate / 2}%)</span>
                  <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(totals.sgstPaise, 'INR')}</span>
                </div>
              </>
            )}
            {taxMode === 'inter' && (
              <div className="flex justify-between text-slate-300">
                <span>IGST ({taxRate}%)</span>
                <span className="font-[JetBrains_Mono] tabular-nums">{formatMoney(totals.igstPaise, 'INR')}</span>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-white/15">
            <div className="flex items-baseline justify-between gap-2 mb-4">
              <span className="text-xs font-medium text-slate-300">Grand total</span>
              <span className="text-2xl sm:text-3xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums text-[#34D399]">
                {formatMoney(totals.grandTotalPaise, 'INR')}
              </span>
            </div>
            <Link
              to="/signup"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold transition-colors"
            >
              Generate this invoice free
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </Tilt3DCard>
  );
}
