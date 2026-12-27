import { forwardRef } from 'react';
import { Check, IndianRupee, ShieldCheck, QrCode } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';

/**
 * Translucent glassmorphic BillMate AI invoice showcase card emerging inside the 3D bubble core.
 * Note: uses solid/rgba translucent surfaces without backdrop-filter over WebGL to avoid software stalls.
 */
export const InvoiceGlassCard = forwardRef<
  HTMLDivElement,
  {
    paymentConfirmRef: React.RefObject<HTMLDivElement | null>;
    orbitChipsRef: React.RefObject<HTMLDivElement | null>;
  }
>(function InvoiceGlassCard({ paymentConfirmRef, orbitChipsRef }, ref) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[160px] sm:top-[175px] bottom-[54px] z-20 flex items-center justify-center px-4">
      <div
        ref={ref}
        aria-label="Illustrative BillMate AI sample invoice preview"
        className="relative w-[min(88vw,360px)] sm:w-[392px] will-change-transform"
        style={{ opacity: 0, transform: 'translate3d(0, 24px, 0) scale(0.76) perspective(1000px) rotateX(6deg)' }}
      >
        {/* Upright orbiting currency & status tokens placed cleanly outside the card perimeter */}
        <div
          ref={orbitChipsRef}
          className="pointer-events-none absolute inset-0 z-30 will-change-transform"
          style={{ opacity: 0 }}
        >
          <div className="absolute -top-5 -left-2 sm:-left-16 rounded-full border border-[#67E8F9]/55 bg-[#0A1F38]/95 px-3 py-1.5 shadow-[0_10px_28px_rgba(103,232,249,0.22)] flex items-center gap-1.5">
            <IndianRupee className="w-3.5 h-3.5 text-[#67E8F9]" />
            <span className="font-[JetBrains_Mono] text-[11px] font-bold text-[#F8FAFC]">INR</span>
          </div>
          <div className="hidden sm:flex absolute top-1/2 -right-24 -translate-y-1/2 rounded-full border border-[#3B82F6]/55 bg-[#0A1F38]/95 px-3 py-1.5 shadow-[0_10px_28px_rgba(59,130,246,0.25)] items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5 text-[#67E8F9]" />
            <span className="font-[JetBrains_Mono] text-[11px] font-bold text-[#F8FAFC]">UPI QR</span>
          </div>
          <div className="absolute -bottom-5 right-3 sm:-left-14 sm:right-auto rounded-full border border-[#8B5CF6]/55 bg-[#0A1F38]/95 px-3 py-1.5 shadow-[0_10px_28px_rgba(139,92,246,0.25)] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C4B5FD]" />
            <span className="font-[JetBrains_Mono] text-[11px] font-bold text-[#F8FAFC]">GST Ready</span>
          </div>
        </div>

      {/* Main layered glass invoice surface */}
      <div
        className="relative rounded-2xl border border-[#67E8F9]/35 p-5 sm:p-6 shadow-[0_30px_80px_-15px_rgba(3,10,22,0.85),inset_0_1px_0_rgba(248,250,252,0.22)]"
        style={{
          background:
            'linear-gradient(155deg, rgba(16, 36, 58, 0.90) 0%, rgba(7, 20, 38, 0.94) 100%)',
        }}
      >
        {/* Top subtle cyan specular sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 h-px"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(103, 232, 249, 0.85) 50%, transparent 100%)',
          }}
        />

        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4 mb-4">
          <div>
            <BrandLogo size={24} inverted />
            <p className="mt-2 font-[JetBrains_Mono] text-[11px] text-[#67E8F9] tracking-wide">
              INV-2026-001
            </p>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#12A878]/50 bg-[#12A878]/20 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#6EE7B7]">
              <Check className="w-3 h-3" strokeWidth={3} />
              PAID
            </span>
            <p className="mt-1.5 text-[10px] text-slate-400">Illustrative sample</p>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Customer</span>
            <span className="font-semibold text-[#F8FAFC]">Demo Business</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Tax Breakdown</span>
            <span className="font-[JetBrains_Mono] text-slate-200">CGST + SGST (18%)</span>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 mt-2 flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-slate-400">Total Amount</p>
              <p className="mt-0.5 font-[JetBrains_Mono] text-2xl font-extrabold tracking-tight text-[#F8FAFC] tabular-nums">
                ₹24,500
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-[#67E8F9] font-medium">Integer-paise</p>
              <p className="text-[10px] text-slate-400">Verified math</p>
            </div>
          </div>
        </div>

        {/* Glowing Payment Confirmation Seal */}
        <div
          ref={paymentConfirmRef}
          className="mt-4 rounded-xl border border-[#12A878]/55 bg-[#12A878]/18 px-3.5 py-2.5 flex items-center justify-between gap-3 will-change-transform"
          style={{ opacity: 0, transform: 'translateY(10px) scale(0.95)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="h-7 w-7 rounded-full bg-[#12A878] text-white flex items-center justify-center shadow-[0_0_20px_rgba(18,168,120,0.55)] shrink-0">
              <Check className="w-4 h-4" strokeWidth={3} />
            </span>
            <div>
              <p className="text-xs font-bold text-[#F8FAFC]">Payment Confirmed</p>
              <p className="text-[10px] text-[#A7F3D0]">Balance updated to ₹0.00</p>
            </div>
          </div>
          <span className="font-[JetBrains_Mono] text-[10px] font-bold text-[#6EE7B7]">SETTLED</span>
        </div>
      </div>
      </div>
    </div>
  );
});
