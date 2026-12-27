import { ShieldCheck, Calculator, Download } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { OwnWorkspaceStudio } from '../components/OwnWorkspaceStudio';
import { ScrollWordReveal, RevealBlock, Tilt3DCard } from '../components/MotionEffects';
import { Ambient3DBackdrop } from '../components/Ambient3DBackdrop';

const STUDIO_PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Browser Private · Local First',
    desc: 'Build freely before signing in; nothing leaves your device until you export or sync.',
  },
  {
    icon: Calculator,
    title: 'Exact Paise GST Math',
    desc: 'Automatic CGST, SGST, and IGST splits with deterministic rounding on every line item.',
  },
  {
    icon: Download,
    title: 'Instant Print & Export',
    desc: 'Download print-ready PDF invoices, CSV ledgers, or JSON backups in one click.',
  },
];

export function StudioPage() {
  return (
    <PublicLayout>
      <section className="relative overflow-hidden bg-subtle-grid hero-ambient-glow py-10 sm:py-14">
        <Ambient3DBackdrop variant="light" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-7 sm:mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#12A878] mb-2">
              Interactive Studio
            </p>
            <ScrollWordReveal
              as="h1"
              immediate
              text="Build your own company and bills live"
              highlightWords={['own', 'live']}
              className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-[-0.03em] leading-[1.1] text-[#14243A] dark:text-white mb-3"
            />
            <p className="text-sm sm:text-base text-[#475569] dark:text-slate-300 leading-relaxed max-w-2xl">
              Enter your company idea, issue GST-ready bills, log expenses, watch your live dashboard calculate every metric, and print PDF invoices directly in your browser.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-7 sm:mb-9">
            {STUDIO_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <RevealBlock key={pillar.title} delayMs={idx * 65} direction="up">
                  <Tilt3DCard
                    maxTilt={4}
                    className="h-full rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-[#111A2B]/85 backdrop-blur-sm p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-9 w-9 rounded-lg bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#12A878] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-bold text-[#14243A] dark:text-white leading-snug">
                          {pillar.title}
                        </h2>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed mt-0.5">
                          {pillar.desc}
                        </p>
                      </div>
                    </div>
                  </Tilt3DCard>
                </RevealBlock>
              );
            })}
          </div>

          <RevealBlock direction="zoom" delayMs={120}>
            <OwnWorkspaceStudio initialTab="dashboard" />
          </RevealBlock>
        </div>
      </section>
    </PublicLayout>
  );
}
