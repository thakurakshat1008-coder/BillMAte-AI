import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  ScanLine,
  Users,
  QrCode,
  Repeat,
  BarChart3,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { ScrollWordReveal, RevealBlock, Tilt3DCard } from '../components/MotionEffects';
import { Ambient3DBackdrop } from '../components/Ambient3DBackdrop';
import { InteractiveGstDemo } from '../components/InteractiveGstDemo';
import { OwnWorkspaceStudio } from '../components/OwnWorkspaceStudio';

const CAPABILITY_CARDS = [
  {
    icon: FileText,
    title: 'Smart GST Invoicing',
    desc: 'Create sequential tax invoices with automatic HSN/SAC rates, CGST/SGST/IGST splits, and branded PDF downloads.',
    to: '/app/invoices/new',
    cta: 'Open Invoice Builder',
  },
  {
    icon: ScanLine,
    title: 'AI Bill Scanner',
    desc: 'Upload supplier bills as photos or PDFs and review structured line items extracted straight into editable drafts.',
    to: '/app/scanner',
    cta: 'Try AI Scanner',
  },
  {
    icon: Users,
    title: 'Customer Ledger & Aging',
    desc: 'Track GSTINs, credit balances, overdue buckets, and payment timelines across every client account.',
    to: '/app/customers',
    cta: 'View Customers',
  },
  {
    icon: QrCode,
    title: 'Payments & UPI QR',
    desc: 'Record partial or full settlements, generate instant UPI links, and support Razorpay HMAC verification.',
    to: '/app/payments',
    cta: 'Manage Payments',
  },
  {
    icon: Repeat,
    title: 'Reminders & Schedules',
    desc: 'Automate pre-due and overdue payment follow-ups with ready email and WhatsApp reminder templates.',
    to: '/app/reminders',
    cta: 'Open Reminders',
  },
  {
    icon: BarChart3,
    title: 'GSTR-1 & P&L Reports',
    desc: 'Monitor cash flow, tax liabilities, revenue trends, and net margin with one-click CSV and JSON exports.',
    to: '/app/reports',
    cta: 'Explore Reports',
  },
];

export function FeaturesPage() {
  return (
    <PublicLayout>
      <section className="relative overflow-hidden bg-subtle-grid hero-ambient-glow border-b border-slate-200/70 dark:border-slate-800/80">
        <Ambient3DBackdrop variant="light" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="max-w-3xl mb-10">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-3">
              Platform Capabilities
            </p>
            <ScrollWordReveal
              as="h1"
              immediate
              text="See BillMate AI working with your own company and bills"
              highlightWords={['own', 'bills']}
              className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#14243A] dark:text-white mb-4"
            />
            <p className="text-sm sm:text-lg text-[#475569] dark:text-slate-300 leading-relaxed max-w-2xl">
              Test every core workflow live: configure your company idea, issue GST bills, log expenses, explore the analytics dashboard, and print invoices.
            </p>
          </div>

          <RevealBlock direction="zoom">
            <OwnWorkspaceStudio initialTab="dashboard" />
          </RevealBlock>
        </div>
      </section>

      {/* Interactive 3D Capability Showcase Grid */}
      <section className="relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/80 bg-[#F7F9FC] dark:bg-[#0B1220]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-2">
              Connected modules
            </p>
            <ScrollWordReveal
              as="h2"
              text="Every tool a growing business needs in one workspace"
              highlightWords={['one', 'workspace']}
              className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-[-0.03em] text-[#14243A] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {CAPABILITY_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <RevealBlock key={card.title} delayMs={idx * 60} direction="up" className="h-full">
                  <Tilt3DCard
                    maxTilt={5}
                    className="group h-full flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 shadow-sm card-lift"
                  >
                    <div>
                      <div className="h-11 w-11 rounded-xl bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#12A878] flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-105">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <h3 className="text-base font-bold text-[#14243A] dark:text-white mb-2">
                        {card.title}
                      </h3>
                      <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                    <Link
                      to={card.to}
                      className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#12A878] hover:text-[#0E8E65] dark:hover:text-[#34D399] transition-colors"
                    >
                      <span>{card.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </Tilt3DCard>
                </RevealBlock>
              );
            })}
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-2">Interactive calculator</p>
          <ScrollWordReveal
            as="h2"
            text="Exact paise-level GST math right in your browser"
            className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#14243A] dark:text-white"
          />
        </div>
        <RevealBlock direction="up">
          <InteractiveGstDemo />
        </RevealBlock>
        <div className="mt-12 sm:mt-14 text-center">
          <Link
            to="/signup"
            className="btn-sheen inline-flex items-center justify-center gap-2 w-full sm:w-auto px-7 py-3 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] shadow-sm transition-all active:scale-[0.98]"
          >
            Create your free cloud workspace
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
