import { Link } from 'react-router-dom';
import { Check, ArrowRight, Sparkles, CreditCard, Database } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { ScrollWordReveal, RevealBlock, Tilt3DCard } from '../components/MotionEffects';
import { Ambient3DBackdrop } from '../components/Ambient3DBackdrop';
import { DEFAULT_PLAN_CONFIGS } from '../utils/formatters';

const GUARANTEES = [
  {
    icon: Sparkles,
    title: '₹0 Forever',
    desc: 'Every invoicing, AI scanning, CRM, and reporting tool stays open to every team.',
  },
  {
    icon: CreditCard,
    title: 'No Credit Card',
    desc: 'Start immediately with Google or email — zero trial clocks or surprise paywalls.',
  },
  {
    icon: Database,
    title: 'Full Data Portability',
    desc: 'Export invoices, ledgers, and backups as PDF, CSV, or JSON whenever you want.',
  },
];

export function PricingPage() {
  const freePlan = DEFAULT_PLAN_CONFIGS[0];

  return (
    <PublicLayout>
      <section className="relative overflow-hidden bg-subtle-grid hero-ambient-glow border-b border-slate-200/70 dark:border-slate-800/80">
        <Ambient3DBackdrop variant="light" />
        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="max-w-2xl mx-auto text-center mb-12 sm:mb-14">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-3">
              Open Access Pricing
            </p>
            <ScrollWordReveal
              as="h1"
              immediate
              text="BillMate AI is completely free for every business"
              highlightWords={['free']}
              className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#14243A] dark:text-white mb-5"
            />
            <p className="text-sm sm:text-lg text-[#475569] dark:text-slate-300 leading-relaxed">
              No credit card required. No hidden invoice caps. Create unlimited GST invoices, scan supplier bills with AI, track payments, and invite your team — at ₹0.
            </p>
          </div>

          <RevealBlock direction="zoom">
            <Tilt3DCard
              maxTilt={3}
              className="rounded-2xl border-2 border-[#12A878] bg-white/95 dark:bg-[#111A2B]/95 backdrop-blur-sm p-6 sm:p-10 shadow-xl"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#12A878]">
                    All-Access Launch Plan
                  </span>
                  <h2 className="text-2xl font-extrabold text-[#14243A] dark:text-white">
                    {freePlan.name}
                  </h2>
                  <div className="flex items-baseline gap-2">
                    <span className="font-[JetBrains_Mono] text-5xl sm:text-6xl font-bold tracking-[-0.04em] tabular-nums text-[#14243A] dark:text-white">
                      ₹0
                    </span>
                    <span className="text-sm text-[#718096] dark:text-slate-400">/ month · forever open access</span>
                  </div>
                  <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                    Every core invoicing, CRM, reporting, and AI scanning capability is unlocked out of the box.
                  </p>
                  <Link
                    to="/signup"
                    className="btn-sheen inline-flex items-center justify-center gap-2 w-full sm:w-auto px-7 py-3 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    Start Free — No Card Needed
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="lg:col-span-7 lg:border-l lg:border-slate-200 dark:lg:border-slate-800 lg:pl-8">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#718096] dark:text-slate-400 mb-4">
                    Everything included at ₹0
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm text-[#172437] dark:text-slate-200">
                    {[
                      'Unlimited GST-ready invoices',
                      'Unlimited branded PDF downloads',
                      'Unlimited AI Invoice Scanner runs',
                      'Full customer CRM & credit ledger',
                      'Product & SKU catalog with GST rates',
                      'Partial & manual payment tracking',
                      'Razorpay HMAC verification ready',
                      'Pre-due & overdue reminder templates',
                      'Revenue, cash flow & GST reports',
                      'One-click CSV & JSON data exports',
                      'Up to 25 team members & roles',
                      'Light & dark mode + ⌘K navigation',
                    ].map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#12A878] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Tilt3DCard>
          </RevealBlock>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
            {GUARANTEES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <RevealBlock key={item.title} delayMs={idx * 65} direction="up" className="h-full">
                  <Tilt3DCard
                    maxTilt={4}
                    className="h-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#111A2B]/90 p-5 shadow-sm card-lift"
                  >
                    <div className="h-9 w-9 rounded-lg bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#12A878] flex items-center justify-center mb-3">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-bold text-[#14243A] dark:text-white mb-1">{item.title}</h3>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">{item.desc}</p>
                  </Tilt3DCard>
                </RevealBlock>
              );
            })}
          </div>

          <RevealBlock delayMs={100} direction="up">
            <div className="mt-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto shadow-sm">
              <table className="w-full text-sm text-left min-w-[460px]">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                  <tr>
                    <th className="px-5 sm:px-6 py-3.5 font-semibold text-[#14243A] dark:text-white">Allowance</th>
                    <th className="px-5 sm:px-6 py-3.5 font-semibold text-[#14243A] dark:text-white text-right">BillMate AI Free</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[#475569] dark:text-slate-300">
                  <tr>
                    <td className="px-5 sm:px-6 py-3.5 font-medium text-[#172437] dark:text-slate-200">Invoices per month</td>
                    <td className="px-5 sm:px-6 py-3.5 text-right font-[JetBrains_Mono] font-semibold text-[#0E8E65] dark:text-[#34D399]">Unlimited*</td>
                  </tr>
                  <tr>
                    <td className="px-5 sm:px-6 py-3.5 font-medium text-[#172437] dark:text-slate-200">AI invoice scans / month</td>
                    <td className="px-5 sm:px-6 py-3.5 text-right font-[JetBrains_Mono] font-semibold text-[#0E8E65] dark:text-[#34D399]">Unlimited*</td>
                  </tr>
                  <tr>
                    <td className="px-5 sm:px-6 py-3.5 font-medium text-[#172437] dark:text-slate-200">Team members per workspace</td>
                    <td className="px-5 sm:px-6 py-3.5 text-right font-[JetBrains_Mono] font-semibold tabular-nums">Up to 25</td>
                  </tr>
                  <tr>
                    <td className="px-5 sm:px-6 py-3.5 font-medium text-[#172437] dark:text-slate-200">Data export (JSON, CSV, PDF)</td>
                    <td className="px-5 sm:px-6 py-3.5 text-right font-semibold text-[#0E8E65] dark:text-[#34D399]">Included</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </RevealBlock>
          <p className="mt-4 text-xs text-[#718096] dark:text-slate-400 text-center">
            *Subject to fair-use policy. Optional external providers (Razorpay, Resend, WhatsApp Cloud API) use your own credentials when connected.
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
