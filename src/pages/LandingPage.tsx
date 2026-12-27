import { Suspense, lazy, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ShieldCheck,
  CheckCircle2,
  Building2,
  FilePlus2,
  Calculator,
  QrCode,
  FileSpreadsheet,
  Package,
  Users,
  ArrowUpDown,
  CreditCard,
  Repeat,
  BarChart3,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { ScrollWordReveal, RevealBlock, Tilt3DCard } from '../components/MotionEffects';
import { InteractiveGstDemo } from '../components/InteractiveGstDemo';
import { OwnWorkspaceStudio, useStudioState, type StudioTab } from '../components/OwnWorkspaceStudio';
import { computeStudioAnalytics } from '../utils/studioStorage';
import { formatCompactNumber, formatMoney } from '../utils/formatters';
import { FeatureTransition } from '../components/scroll3d/FeatureTransition';
import freelancerImg from '../assets/images/usecase_freelancer_desk_1797785463133.jpg';
import retailImg from '../assets/images/usecase_retail_counter_1797785464395.jpg';
import aboutImg from '../assets/images/billmate_about_studio_1797785462540.jpg';

const BillMateScrollExperience = lazy(() =>
  import('../components/scroll3d/BillMateScrollExperience').then((m) => ({
    default: m.BillMateScrollExperience,
  }))
);

const STEPS = [
  {
    num: '01',
    title: 'Define your own company idea',
    body: 'Enter your brand name, what your business does, GSTIN (optional), state, currency, and UPI ID — with zero pre-filled mock records.',
  },
  {
    num: '02',
    title: 'Write your own GST bills',
    body: 'Add real customer names, line items, discounts, and CGST, SGST, or IGST rates using exact integer-paise arithmetic.',
  },
  {
    num: '03',
    title: 'Track everything on your dashboard',
    body: 'Watch billed revenue, collected cash, expenses, overdue aging, customer rankings, and print-ready PDF invoices update live.',
  },
];

const FAQS = [
  {
    q: 'Why does BillMate AI start empty with no demo data?',
    a: 'We want every number you see to be real. Enter your own company idea and create your first bill right inside the live studio — or sign in to manage your private workspace with no Google Cloud project attached.',
  },
  {
    q: 'Is BillMate AI really free?',
    a: 'Yes. Unlimited GST invoices, branded PDF exports, AI Invoice Scanner, customer ledger, financial reports, and up to 25 team members are unlocked at ₹0 with no credit card required.',
  },
  {
    q: 'Where is data stored?',
    a: 'All Google Cloud database links have been removed. Once you connect your Supabase project, data lives inside your own Supabase PostgreSQL database protected by Row Level Security; before connecting, records stay privately in your browser storage (localStorage).',
  },
  {
    q: 'Does BillMate AI handle Indian GST calculations accurately?',
    a: 'Yes. All invoices compute line discounts, taxable value, CGST/SGST for intra-state supply, or IGST for inter-state supply using integer-paise math. Verify applicable tax rates with your chartered accountant prior to filing.',
  },
  {
    q: 'Can I print invoices and export my bills?',
    a: 'Yes. You can print or save any bill as a PDF directly from the Invoice Print tab, export CSV spreadsheets, or download a JSON backup anytime.',
  },
];

export function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [studioRequest, setStudioRequest] = useState<{ tab: StudioTab; nonce: number } | null>(null);
  const { state: studioState } = useStudioState();
  const liveStats = useMemo(
    () => computeStudioAnalytics(studioState.bills, studioState.expenses),
    [studioState.bills, studioState.expenses]
  );
  const currency = studioState.company?.currency || 'INR';

  const jumpToStudio = (tab: StudioTab) => {
    setStudioRequest({ tab, nonce: Date.now() });
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <PublicLayout>
      {/* CINEMATIC SCROLL-SYNCED 3D GLASS BUBBLE EXPERIENCE */}
      <Suspense
        fallback={
          <div className="w-full h-[100svh] min-h-[560px] bg-[#071426] flex items-center justify-center">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#67E8F9]/80">
              Loading 3D Experience…
            </span>
          </div>
        }
      >
        <BillMateScrollExperience onJumpToStudio={() => jumpToStudio('company')} />
      </Suspense>

      {/* TRANSITION: DISPERSED BUBBLES -> REAL BILLMATE AI TOOLS */}
      <FeatureTransition onOpenStudioTab={jumpToStudio} />

      {/* EXISTING LIVE WORKSPACE HERO (crossing grid lines preserved) */}
      <section className="relative overflow-hidden bg-subtle-grid hero-ambient-glow border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
            <div className="lg:col-span-6">
              <ScrollWordReveal
                as="h1"
                immediate
                staggerMs={50}
                text="Build Your Company. Issue Real Bills. Own Your Cash Flow."
                highlightWords={['Real', 'Bills.']}
                highlightClassName="text-[#12A878]"
                className="text-[clamp(2.2rem,3.6vw,3.35rem)] font-extrabold leading-[1.07] tracking-[-0.03em] text-[#14243A] dark:text-white mb-5"
              />

              <p className="text-base sm:text-lg text-[#475569] dark:text-slate-300 leading-relaxed max-w-xl mb-8">
                No fake numbers, no placeholder customers, no walls of text. Start with your own company idea, generate GST-ready bills yourself, and manage everything from one live dashboard — completely free.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => jumpToStudio('company')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] shadow-md shadow-[#14243A]/15 dark:shadow-[#12A878]/20 transition-all active:scale-[0.98] whitespace-nowrap"
                >
                  Create Your Company & Bills
                  <ArrowRight className="w-4 h-4" />
                </button>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-[#111A2B] text-[#14243A] dark:text-slate-100 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Start Cloud Workspace
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#718096] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#12A878]" />
                  Starts empty at ₹0
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#12A878]" />
                  Unlimited bills free
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#12A878]" />
                  No credit card required
                </span>
              </div>
            </div>

            {/* Live Hero Snapshot (mirrors user's REAL entered company & bills — zero fake data!) */}
            <div className="lg:col-span-6 relative">
              <div className="word-3d-stage">
                <Tilt3DCard maxTilt={4} className="rounded-2xl">
                  <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 shadow-[0_24px_60px_-20px_rgba(20,36,58,0.22)] dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]">
                    <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-5 gap-4">
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wider font-semibold text-[#12A878]">
                          Live Workspace Snapshot
                        </p>
                        <h2 className="text-lg font-extrabold text-[#14243A] dark:text-white truncate mt-0.5">
                          {studioState.company?.name || 'Your Company'}
                        </h2>
                        <p className="text-xs text-[#718096] dark:text-slate-400 truncate">
                          {studioState.company?.businessIdea || 'Enter your business idea to personalize invoices'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => jumpToStudio('dashboard')}
                        className="text-xs font-semibold text-[#12A878] hover:underline shrink-0 whitespace-nowrap"
                      >
                        Open Studio →
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-4 mb-6">
                      <div>
                        <p className="text-xs text-[#718096] dark:text-slate-400 mb-1">Billed</p>
                        <p className="text-lg sm:text-xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums text-[#14243A] dark:text-white">
                          {formatCompactNumber(liveStats.totalBilledPaise, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[#718096] dark:text-slate-400 mb-1">Collected</p>
                        <p className="text-lg sm:text-xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums text-[#12A878]">
                          {formatCompactNumber(liveStats.collectedPaise, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[#718096] dark:text-slate-400 mb-1">Pending</p>
                        <p className="text-lg sm:text-xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums text-[#C27803] dark:text-[#FBBF24]">
                          {formatCompactNumber(liveStats.outstandingPaise, currency)}
                        </p>
                      </div>
                    </div>

                    {studioState.bills.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F7F9FC] dark:bg-[#0B1220] p-5 space-y-3">
                        <p className="text-xs font-semibold text-[#14243A] dark:text-white">
                          Ready for your real data
                        </p>
                        <p className="text-xs text-[#718096] dark:text-slate-400 leading-relaxed">
                          Add your company profile and write your first GST bill below. Your real totals, charts, and invoice rows will appear right here immediately.
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => jumpToStudio('company')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs font-semibold whitespace-nowrap"
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            Set company idea
                          </button>
                          <button
                            type="button"
                            onClick={() => jumpToStudio('bills')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-[#14243A] dark:text-slate-100 text-xs font-semibold whitespace-nowrap"
                          >
                            <FilePlus2 className="w-3.5 h-3.5 text-[#12A878]" />
                            Write first bill
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {studioState.bills.slice(0, 4).map((b) => (
                          <div key={b.id} className="flex items-center justify-between py-2.5 gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-[JetBrains_Mono] text-[#718096] dark:text-slate-400 shrink-0">
                                {b.invoiceNumber}
                              </span>
                              <span className="font-semibold text-[#172437] dark:text-slate-200 truncate">
                                {b.customerName}
                              </span>
                            </div>
                            <span className="font-[JetBrains_Mono] tabular-nums font-semibold text-[#14243A] dark:text-white shrink-0">
                              {formatMoney(b.totals.grandTotalPaise, currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-4 gap-2 mb-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-center">
                      {[
                        { label: 'Bills', value: studioState.bills.length, tab: 'bills' as StudioTab },
                        { label: 'Quotes', value: studioState.quotes.length, tab: 'quotes' as StudioTab },
                        { label: 'Catalog', value: studioState.products.length, tab: 'catalog' as StudioTab },
                        { label: 'Clients', value: studioState.customers.length, tab: 'customers' as StudioTab },
                      ].map((m) => (
                        <button
                          key={m.label}
                          type="button"
                          onClick={() => jumpToStudio(m.tab)}
                          className="rounded-lg bg-[#F7F9FC] dark:bg-[#0B1220] px-2 py-2 hover:ring-1 hover:ring-[#12A878]/50 transition-all"
                        >
                          <p className="font-[JetBrains_Mono] text-sm font-bold tabular-nums text-[#14243A] dark:text-white">
                            {m.value}
                          </p>
                          <p className="text-[10px] font-medium text-[#718096]">{m.label}</p>
                        </button>
                      ))}
                    </div>

                    <div className="mt-2 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-[#718096] dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#12A878]" />
                        Exact integer-paise GST math
                      </span>
                      <a href="#calculator" className="inline-flex items-center gap-1 font-semibold text-[#14243A] dark:text-slate-200 hover:text-[#12A878]">
                        <Calculator className="w-3 h-3" />
                        GST Calculator
                      </a>
                    </div>
                  </div>
                </Tilt3DCard>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE TOOL LAUNCH STRIP (Zero prose walls — click straight into live tools) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: FileSpreadsheet, label: 'Quotes → Bill', sub: '1-click convert', tab: 'quotes' as StudioTab },
            { icon: QrCode, label: 'UPI QR Invoices', sub: 'Scannable NPCI', tab: 'preview' as StudioTab },
            { icon: CreditCard, label: 'Payment Ledger', sub: 'Partial receipts', tab: 'payments' as StudioTab },
            { icon: Repeat, label: 'Recurring Bills', sub: 'Retainer cycles', tab: 'recurring' as StudioTab },
            { icon: BarChart3, label: 'GSTR-1 Reports', sub: 'P&L & tax slabs', tab: 'reports' as StudioTab },
            { icon: Package, label: 'Product Catalog', sub: 'SKU & GST presets', tab: 'catalog' as StudioTab },
            { icon: Users, label: 'Customer Ledger', sub: 'Live due tracking', tab: 'customers' as StudioTab },
            { icon: ArrowUpDown, label: 'JSON Import/Out', sub: 'Full data control', tab: 'company' as StudioTab },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.label}
                type="button"
                onClick={() => jumpToStudio(tool.tab)}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-4 hover:border-[#12A878] card-lift transition-all group"
              >
                <Icon className="w-4 h-4 text-[#12A878] mb-2" />
                <p className="text-xs font-bold text-[#14243A] dark:text-white group-hover:text-[#12A878] transition-colors">
                  {tool.label}
                </p>
                <p className="text-[11px] text-[#718096] mt-0.5">{tool.sub}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* LIVE INTERACTIVE STUDIO (SHOW CAPABILITIES DIRECTLY — NO PROSE WALL) */}
      <section id="studio" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="max-w-4xl mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-2">
            Live Workspace · Build It Yourself
          </p>
          <ScrollWordReveal
            as="h2"
            text="Build your company, bills & dashboard live"
            highlightWords={['company,', 'live']}
            className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.12] text-[#14243A] dark:text-white mb-2.5"
          />
          <p className="text-sm sm:text-base text-[#475569] dark:text-slate-400">
            Create your company profile, write real bills with GST, log expenses, view your live analytics dashboard, and print invoices immediately — zero signup needed to try.
          </p>
        </div>
        <RevealBlock>
          <OwnWorkspaceStudio requestedTabSignal={studioRequest} />
        </RevealBlock>
      </section>

      {/* INTERACTIVE GST CALCULATOR */}
      <section id="calculator" className="border-y border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-[#0E1626]/60 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-10">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-2.5">
              Interactive Tool
            </p>
            <ScrollWordReveal
              as="h2"
              text="Test live CGST, SGST, and IGST math"
              highlightWords={['live']}
              className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.12] text-[#14243A] dark:text-white"
            />
          </div>
          <RevealBlock>
            <InteractiveGstDemo />
          </RevealBlock>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-2.5">
            How it works
          </p>
          <ScrollWordReveal
            as="h2"
            text="From your idea to printed invoice in three steps"
            highlightWords={['three', 'steps']}
            className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.12] text-[#14243A] dark:text-white"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((s, i) => (
            <RevealBlock key={s.num} delayMs={i * 90}>
              <div className="h-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-7 card-lift">
                <span className="font-[JetBrains_Mono] text-3xl font-bold text-[#12A878]/35 dark:text-[#12A878]/50 block mb-4">
                  {s.num}
                </span>
                <h3 className="text-lg font-bold text-[#14243A] dark:text-white mb-2">
                  {s.title}
                </h3>
                <p className="text-sm text-[#475569] dark:text-slate-400 leading-relaxed">
                  {s.body}
                </p>
              </div>
            </RevealBlock>
          ))}
        </div>
      </section>

      {/* SOLUTIONS */}
      <section id="solutions" className="border-t border-slate-200/80 dark:border-slate-800 py-16 sm:py-20 bg-white/50 dark:bg-[#0E1626]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-2.5">
              Built For
            </p>
            <ScrollWordReveal
              as="h2"
              text="Ready for how Indian businesses actually get paid"
              highlightWords={['Indian', 'paid']}
              className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.12] text-[#14243A] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <RevealBlock>
              <Tilt3DCard maxTilt={3} className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] shadow-sm h-full">
                <article className="h-full flex flex-col">
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-900">
                    <img
                      src={freelancerImg}
                      referrerPolicy="no-referrer"
                      alt="Independent consultant desk with laptop and billing ledger"
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-6 sm:p-7 flex-1">
                    <p className="text-xs font-semibold text-[#12A878] mb-2">
                      Freelancers · Consultants · Agencies
                    </p>
                    <h3 className="text-xl font-bold text-[#14243A] dark:text-white mb-2.5">
                      Retainers and project billing without spreadsheet chaos
                    </h3>
                    <p className="text-sm text-[#475569] dark:text-slate-400 leading-relaxed">
                      Define your own brand, duplicate recurring invoices, monitor overdue milestones, and print clean PDFs for clients.
                    </p>
                  </div>
                </article>
              </Tilt3DCard>
            </RevealBlock>

            <RevealBlock delayMs={100}>
              <Tilt3DCard maxTilt={3} className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] shadow-sm h-full">
                <article className="h-full flex flex-col">
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-900">
                    <img
                      src={retailImg}
                      referrerPolicy="no-referrer"
                      alt="Modern retail shop and wholesale counter with billing stand"
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-6 sm:p-7 flex-1">
                    <p className="text-xs font-semibold text-[#12A878] mb-2">
                      Retailers · Wholesalers · Distributors
                    </p>
                    <h3 className="text-xl font-bold text-[#14243A] dark:text-white mb-2.5">
                      Fast catalog billing and clear customer credit balances
                    </h3>
                    <p className="text-sm text-[#475569] dark:text-slate-400 leading-relaxed">
                      Maintain SKUs, GST rates, and units in one catalog. Record part-payments as buyers settle dues over time and know which accounts are overdue.
                    </p>
                  </div>
                </article>
              </Tilt3DCard>
            </RevealBlock>
          </div>
        </div>
      </section>

      {/* FREE FOREVER PRICING */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="max-w-2xl mx-auto text-center mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-2.5">
            Free Open Access
          </p>
          <ScrollWordReveal
            as="h2"
            text="Every feature unlocked. Zero subscription fees."
            highlightWords={['Zero', 'fees.']}
            className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.12] text-[#14243A] dark:text-white mb-3"
          />
          <p className="text-sm sm:text-base text-[#475569] dark:text-slate-400">
            Start running your billing, GST tracking, AI scanning, and customer ledger at ₹0.
          </p>
        </div>

        <RevealBlock>
          <Tilt3DCard
            maxTilt={2.5}
            className="max-w-4xl mx-auto rounded-2xl border-2 border-[#12A878] bg-white dark:bg-[#111A2B] p-8 sm:p-10 shadow-xl"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#12A878] mb-2">
                  BillMate AI Free Forever
                </p>
                <div className="flex items-baseline gap-2 mb-3">
                  <span className="font-[JetBrains_Mono] text-5xl font-bold tracking-[-0.04em] tabular-nums text-[#14243A] dark:text-white">
                    ₹0
                  </span>
                  <span className="text-sm text-[#718096] dark:text-slate-400">/ month</span>
                </div>
                <p className="text-xs text-[#718096] dark:text-slate-400 mb-6 leading-relaxed">
                  No trial clock. No credit card wall. Built to help Indian SMBs move off manual spreadsheets.
                </p>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold transition-colors"
                >
                  Create Free Account
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <ul className="md:col-span-7 md:border-l md:border-slate-200 dark:md:border-slate-800 md:pl-8 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#172437] dark:text-slate-200">
                {[
                  'Unlimited GST invoices',
                  'Unlimited AI bill scans',
                  'Branded PDF exports',
                  'Customer CRM & ledger',
                  'Product & SKU catalog',
                  'Manual & verified payments',
                  'CSV & JSON workspace exports',
                  'Up to 25 team members',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#12A878] shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Tilt3DCard>
        </RevealBlock>
      </section>

      {/* ABOUT */}
      <section id="about" className="border-t border-slate-200/80 dark:border-slate-800 bg-white/50 dark:bg-[#0E1626]/50 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <RevealBlock className="lg:col-span-6">
            <Tilt3DCard maxTilt={3} className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-md">
              <img
                src={aboutImg}
                referrerPolicy="no-referrer"
                alt="Small business owner managing invoices inside a bright studio workspace"
                className="w-full h-auto object-cover"
              />
            </Tilt3DCard>
          </RevealBlock>
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878]">
              About BillMate AI
            </p>
            <ScrollWordReveal
              as="h2"
              text="Practical financial software built around your real data"
              highlightWords={['real', 'data']}
              className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.12] text-[#14243A] dark:text-white"
            />
            <p className="text-base text-[#475569] dark:text-slate-300 leading-relaxed">
              Small business owners spend too many evenings reconciling PDF invoices, bank transfers, and follow-up messages across disconnected apps. BillMate AI brings invoicing, customer ledgers, AI bill scanning, and payment verification into one focused workspace.
            </p>
            <p className="text-sm text-[#718096] dark:text-slate-400 leading-relaxed">
              Built with private workspace isolation, decimal-safe integer-paise math, optional server-side AI extraction, and cryptographic Razorpay payment verification — ready to host on your own cloud.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <ScrollWordReveal
          as="h2"
          text="Frequently asked questions"
          className="text-3xl font-extrabold tracking-[-0.03em] text-[#14243A] dark:text-white text-center mb-10"
        />
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-hidden">
          {FAQS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(expanded ? -1 : idx)}
                  aria-expanded={expanded}
                  className="w-full flex items-center justify-between gap-4 px-6 py-4.5 text-left text-sm font-semibold text-[#14243A] dark:text-white hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#718096] shrink-0 transition-transform duration-200 ${
                      expanded ? 'rotate-180 text-[#12A878]' : ''
                    }`}
                  />
                </button>
                {expanded && (
                  <p className="px-6 pb-5 text-sm text-[#475569] dark:text-slate-400 leading-relaxed animate-page-in">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 sm:pb-24">
        <RevealBlock>
          <div className="rounded-3xl bg-[#14243A] dark:bg-[#111A2B] border border-slate-800 px-6 py-14 sm:px-14 sm:py-16 text-center relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#12A878]/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#12A878]/10 blur-3xl"
            />
            <div className="relative z-10 max-w-2xl mx-auto">
              <ScrollWordReveal
                as="h2"
                text="Bring every invoice and payment under one roof"
                highlightWords={['invoice', 'payment']}
                highlightClassName="text-[#34D399]"
                className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-white mb-4"
              />
              <p className="text-base text-slate-300 mb-8 leading-relaxed">
                Create your free cloud workspace to sync your company across devices, invite your team, and scan supplier bills with AI.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold shadow-lg shadow-[#12A878]/25 transition-all active:scale-[0.98]"
                >
                  Start Free Cloud Workspace
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/studio"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg border border-white/25 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
                >
                  Open Browser Studio
                </Link>
              </div>
            </div>
          </div>
        </RevealBlock>
      </section>
    </PublicLayout>
  );
}
