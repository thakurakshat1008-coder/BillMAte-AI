import { ShieldCheck, Scale } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { Ambient3DBackdrop } from '../components/Ambient3DBackdrop';
import { ScrollWordReveal, RevealBlock } from '../components/MotionEffects';

interface LegalSection {
  title: string;
  body: string;
}

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: '1. Data we store',
    body: 'When connected to your Supabase project, BillMate AI stores your profile, business workspace details, customer records, product catalog, invoices, payments, expenses, reminders, and support requests in your own Supabase PostgreSQL database protected by Row Level Security. Until Supabase keys are configured, records remain privately in your browser storage (localStorage).',
  },
  {
    title: '2. AI Invoice Scanner processing',
    body: 'When you upload an invoice image or PDF to the AI Invoice Scanner, the file is transmitted securely to our server and forwarded to the configured Gemini model with server-side storage disabled (`store: false`). Extracted values are always shown in an editable form and are not saved until you confirm.',
  },
  {
    title: '3. Payments & credentials',
    body: 'Online payment secrets and webhook keys are stored exclusively in server-side environment variables on your own host. Card or UPI credentials are never stored in browser workspace records.',
  },
  {
    title: '4. Export & account deletion',
    body: 'You may export your workspace data as JSON or delete your account record from Settings > Security at any time.',
  },
];

const TERMS_SECTIONS: LegalSection[] = [
  {
    title: '1. Accounting & GST responsibility',
    body: 'BillMate AI provides invoicing, expense tracking, and tax calculation helpers for Indian businesses. It does not constitute statutory GST filing, tax advice, or chartered accounting services. Users must review tax rates and reports independently before filing.',
  },
  {
    title: '2. AI extraction review',
    body: 'Automated extractions from uploaded documents may contain errors on low-contrast or handwritten bills. You are responsible for reviewing all extracted figures before creating financial records.',
  },
  {
    title: '3. Subscriptions & pricing',
    body: 'Listed INR subscription rates represent proposed commercial pricing and may change with advance notice. Unlimited plan allowances are subject to reasonable fair-use limits. Applicable taxes apply at checkout.',
  },
  {
    title: '4. Acceptable use',
    body: 'You agree not to upload unlawful files, attempt cross-tenant access, or abuse API endpoints. Platform administrators reserve the right to suspend abusive workspaces.',
  },
];

function LegalDocumentLayout({
  eyebrow,
  title,
  effectiveDate,
  icon: Icon,
  sections,
}: {
  eyebrow: string;
  title: string;
  effectiveDate: string;
  icon: typeof ShieldCheck;
  sections: LegalSection[];
}) {
  return (
    <PublicLayout>
      <section className="relative overflow-hidden bg-subtle-grid hero-ambient-glow border-b border-slate-200/70 dark:border-slate-800/80">
        <Ambient3DBackdrop variant="light" />
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#12A878] mb-4">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-2">
            {eyebrow}
          </p>
          <ScrollWordReveal
            as="h1"
            immediate
            text={title}
            className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#14243A] dark:text-white mb-2"
          />
          <p className="text-xs sm:text-sm text-[#718096] dark:text-slate-400">
            Effective date: {effectiveDate}
          </p>
        </div>
      </section>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-4 sm:space-y-5">
        {sections.map((section, idx) => (
          <RevealBlock key={section.title} delayMs={idx * 65} direction="up">
            <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#111A2B]/90 backdrop-blur-sm p-5 sm:p-7 shadow-sm card-lift">
              <h2 className="text-base sm:text-lg font-bold text-[#14243A] dark:text-white mb-2">
                {section.title}
              </h2>
              <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                {section.body}
              </p>
            </section>
          </RevealBlock>
        ))}
      </article>
    </PublicLayout>
  );
}

export function PrivacyPage() {
  return (
    <LegalDocumentLayout
      eyebrow="Trust & Security"
      title="Privacy Policy"
      effectiveDate="December 20, 2026"
      icon={ShieldCheck}
      sections={PRIVACY_SECTIONS}
    />
  );
}

export function TermsPage() {
  return (
    <LegalDocumentLayout
      eyebrow="Legal Terms"
      title="Terms of Service"
      effectiveDate="December 20, 2026"
      icon={Scale}
      sections={TERMS_SECTIONS}
    />
  );
}
