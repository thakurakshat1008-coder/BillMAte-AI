import { Link } from 'react-router-dom';
import {
  FileText,
  ScanLine,
  Users,
  CreditCard,
  Bell,
  FileBarChart2,
  BarChart3,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import { RevealBlock, ScrollWordReveal, Tilt3DCard } from '../MotionEffects';
import type { StudioTab } from '../OwnWorkspaceStudio';

const TRANSITION_FEATURES: Array<{
  title: string;
  sub: string;
  icon: typeof FileText;
  accent: string;
  tab?: StudioTab;
  to?: string;
}> = [
  { title: 'Smart Invoice Creation', sub: 'GST-ready bills & print PDF', icon: FileText, accent: '#3B82F6', tab: 'bills' },
  { title: 'AI Invoice Scanner', sub: 'Extract vendor bills securely', icon: ScanLine, accent: '#67E8F9', to: '/signup' },
  { title: 'Customer Management', sub: 'Client ledger & due tracking', icon: Users, accent: '#12A878', tab: 'customers' },
  { title: 'Payment Tracking', sub: 'UPI QR & partial receipts', icon: CreditCard, accent: '#8B5CF6', tab: 'payments' },
  { title: 'Automated Reminders', sub: 'Follow-up email & WhatsApp', icon: Bell, accent: '#3B82F6', tab: 'recurring' },
  { title: 'GST Reports', sub: 'Slab summaries & GSTR-1 CSV', icon: FileBarChart2, accent: '#67E8F9', tab: 'reports' },
  { title: 'Business Analytics', sub: 'Cash flow, goals & insights', icon: BarChart3, accent: '#12A878', tab: 'dashboard' },
  { title: 'Razorpay Verification', sub: 'Signed webhook & HMAC checks', icon: ShieldCheck, accent: '#8B5CF6', to: '/features' },
];

/**
 * Seamlessly transitions from the dispersed 3D glass bubbles into the real BillMate AI capabilities.
 */
export function FeatureTransition({
  onOpenStudioTab,
}: {
  onOpenStudioTab: (tab: StudioTab) => void;
}) {
  return (
    <section
      id="ecosystem"
      className="relative overflow-hidden border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0B1220] py-16 sm:py-20"
    >
      {/* Soft top seam connecting the dark 3D bubble dispersal into the main site */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-16"
        style={{
          background:
            'linear-gradient(180deg, rgba(7, 20, 38, 0.14) 0%, transparent 100%)',
        }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#12A878] mb-2">
            From Scattered Work To One System
          </p>
          <ScrollWordReveal
            as="h2"
            text="Every bubble powers a real BillMate AI tool"
            highlightWords={['real', 'tool']}
            className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-[-0.03em] leading-[1.12] text-[#14243A] dark:text-white"
          />
          <p className="mt-2.5 text-sm sm:text-base text-[#475569] dark:text-slate-400">
            Jump directly into any live workspace module below — built around your own real business data.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TRANSITION_FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            const inner = (
              <Tilt3DCard
                maxTilt={4}
                className="h-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F7F9FC] dark:bg-[#111A2B] p-5 card-lift hover-glow-emerald transition-all group flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  {/* Glass sphere icon orb mirroring the disassembled 3D bubbles */}
                  <div
                    className="h-11 w-11 rounded-full flex items-center justify-center border border-white/60 dark:border-white/15 shadow-[inset_0_2px_6px_rgba(255,255,255,0.45),0_8px_20px_-8px_rgba(15,23,42,0.28)] shrink-0 transition-transform duration-300 group-hover:scale-110"
                    style={{
                      background: `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.92), ${feat.accent}2A 65%, ${feat.accent}12 100%)`,
                    }}
                  >
                    <Icon className="w-5 h-5" style={{ color: feat.accent }} />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#718096] group-hover:text-[#12A878] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#14243A] dark:text-white group-hover:text-[#12A878] transition-colors">
                    {feat.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#718096] dark:text-slate-400 leading-relaxed">
                    {feat.sub}
                  </p>
                </div>
              </Tilt3DCard>
            );

            return (
              <RevealBlock key={feat.title} delayMs={idx * 45} className="h-full">
                {feat.tab ? (
                  <button
                    type="button"
                    onClick={() => onOpenStudioTab(feat.tab!)}
                    className="w-full h-full text-left"
                  >
                    {inner}
                  </button>
                ) : (
                  <Link to={feat.to || '/features'} className="block h-full">
                    {inner}
                  </Link>
                )}
              </RevealBlock>
            );
          })}
        </div>
      </div>
    </section>
  );
}
