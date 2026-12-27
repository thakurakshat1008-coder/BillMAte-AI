import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Check } from 'lucide-react';
import {
  SCROLL_STAGE_COPY,
  evaluateCopyItemState,
  evaluateSceneMetrics,
} from '../../utils/bubbleChoreography';
import { BubbleScene, type BubbleSceneHandle } from './BubbleScene';
import { InvoiceGlassCard } from './InvoiceGlassCard';
import { ScrollTextOverlay } from './ScrollTextOverlay';
import { ScrollProgressIndicator } from './ScrollProgressIndicator';
import { BrandLogo } from '../BrandLogo';

gsap.registerPlugin(ScrollTrigger);

export function BillMateScrollExperience({
  onJumpToStudio,
}: {
  onJumpToStudio: () => void;
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BubbleSceneHandle | null>(null);
  const invoiceCardRef = useRef<HTMLDivElement | null>(null);
  const paymentConfirmRef = useRef<HTMLDivElement | null>(null);
  const orbitChipsRef = useRef<HTMLDivElement | null>(null);
  const copyRefs = useRef<Array<HTMLDivElement | null>>([]);
  const barRef = useRef<HTMLDivElement | null>(null);
  const cueRef = useRef<HTMLDivElement | null>(null);
  const pctRef = useRef<HTMLSpanElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const triggerEl = sectionRef.current;
    const pinEl = stageRef.current;
    if (!triggerEl || !pinEl) return;

    const proxy = { p: 0 };

    const applyProgress = (rawP: number) => {
      const p = Math.max(0, Math.min(1, rawP));
      pinEl.setAttribute('data-scroll-progress', p.toFixed(3));

      // 1. Update 3D Three.js glass bubble scene deterministically
      sceneRef.current?.setProgress(p);

      // 2. Update central translucent invoice card & payment seal
      const metrics = evaluateSceneMetrics(p);
      if (invoiceCardRef.current) {
        const tiltX = (1 - metrics.invoiceProgress) * 7 + (p - 0.62) * -6;
        const floatY = (1 - metrics.invoiceProgress) * 28;
        invoiceCardRef.current.style.opacity = metrics.invoiceOpacity.toFixed(3);
        invoiceCardRef.current.style.transform = `translate3d(0, ${floatY.toFixed(1)}px, 0) scale(${metrics.invoiceScale.toFixed(3)}) perspective(1000px) rotateX(${tiltX.toFixed(2)}deg)`;
      }
      if (paymentConfirmRef.current) {
        const c = metrics.paymentConfirmProgress;
        paymentConfirmRef.current.style.opacity = c.toFixed(3);
        paymentConfirmRef.current.style.transform = `translate3d(0, ${((1 - c) * 10).toFixed(1)}px, 0) scale(${(0.94 + c * 0.06).toFixed(3)})`;
      }
      if (orbitChipsRef.current) {
        const o = metrics.orbitProgress;
        const floatOffset = Math.sin((p - 0.56) * Math.PI * 5) * 6;
        orbitChipsRef.current.style.opacity = o.toFixed(3);
        orbitChipsRef.current.style.transform = `translate3d(0, ${floatOffset.toFixed(1)}px, 0) scale(${(0.92 + o * 0.08).toFixed(3)})`;
      }

      // 3. Update scroll-synchronized typography overlays
      for (let i = 0; i < SCROLL_STAGE_COPY.length; i++) {
        const el = copyRefs.current[i];
        if (!el) continue;
        const st = evaluateCopyItemState(SCROLL_STAGE_COPY[i], p);
        el.style.opacity = st.opacity.toFixed(3);
        el.style.transform = `translate3d(0, ${st.translateY.toFixed(1)}px, 0)`;
        el.style.filter = st.blurPx > 0.2 ? `blur(${st.blurPx.toFixed(1)}px)` : 'none';
      }

      // 4. Update slim progress bar & scroll cue
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
      }
      if (pctRef.current) {
        pctRef.current.textContent = `${Math.round(p * 100)}%`;
      }
      if (cueRef.current) {
        const cueOpacity = Math.max(0, 1 - p * 12);
        cueRef.current.style.opacity = cueOpacity.toFixed(3);
        cueRef.current.style.transform = `translate3d(0, ${((1 - cueOpacity) * 10).toFixed(1)}px, 0)`;
      }
    };

    // Apply initial 0% frame immediately
    applyProgress(0);

    const getHeaderOffset = () => {
      const header = document.querySelector('header');
      return header ? Math.round(header.getBoundingClientRect().height) : 64;
    };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: triggerEl,
          pin: pinEl,
          pinType: 'fixed',
          start: () => `top ${getHeaderOffset()}px`,
          end: () => (window.innerWidth < 768 ? '+=240%' : '+=320%'),
          scrub: 0.25,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onRefresh: (self) => applyProgress(self.progress),
        },
      });

      tl.to(proxy, {
        p: 1,
        duration: 1,
        ease: 'none',
        onUpdate: () => applyProgress(proxy.p),
      });
    }, sectionRef);

    // Ensure accurate pin coordinates after lazy mount and webfont paint
    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    const tId = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 350);
    document.fonts?.ready.then(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(tId);
      ctx.revert();
    };
  }, [reducedMotion]);

  if (reducedMotion) {
    return (
      <section
        aria-label="BillMate AI overview"
        className="relative overflow-hidden border-b border-slate-800 bg-[#071426] text-[#F8FAFC] py-20 sm:py-28"
        style={{
          background:
            'radial-gradient(640px circle at 20% 20%, rgba(59,130,246,0.22), transparent 60%), radial-gradient(600px circle at 80% 75%, rgba(139,92,246,0.18), transparent 60%), linear-gradient(180deg, #071426 0%, #10243A 100%)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#67E8F9] mb-3">
              BillMate AI · Intelligent Finance
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-[-0.03em] leading-[1.06] mb-5">
              Managing Money Should Feel Effortless.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-xl mb-8 leading-relaxed">
              Every invoice, GST calculation, customer balance, and payment confirmation in one intelligent platform — free with your own real data.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onJumpToStudio}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold transition-colors"
              >
                Open Live Studio
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/signup"
                className="inline-flex items-center px-6 py-3 rounded-lg border border-white/25 bg-white/10 text-white text-sm font-semibold hover:bg-white/15 transition-colors"
              >
                Start Free Cloud Account
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#67E8F9]/30 bg-[#10243A]/90 p-6 shadow-2xl">
              <div className="flex items-start justify-between border-b border-white/10 pb-4 mb-4">
                <div>
                  <BrandLogo size={24} inverted />
                  <p className="mt-2 font-[JetBrains_Mono] text-xs text-[#67E8F9]">INV-2026-001</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#12A878]/20 border border-[#12A878]/50 px-2.5 py-1 text-[10px] font-bold text-[#6EE7B7]">
                  <Check className="w-3 h-3" /> PAID
                </span>
              </div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-slate-400">Customer</span>
                <span className="font-semibold">Demo Business</span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-white/10">
                <span className="text-xs text-slate-400">Total (Illustrative sample)</span>
                <span className="font-[JetBrains_Mono] text-2xl font-extrabold">₹24,500</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="BillMate AI interactive 3D scroll story"
      className="relative bg-[#071426] text-[#F8FAFC]"
    >
      <div
        ref={stageRef}
        data-scroll-progress="0.000"
        className="relative w-full h-[calc(100svh-65px)] min-h-[540px] max-h-[1020px] overflow-hidden"
        style={{
          background:
            'radial-gradient(900px circle at 50% 42%, rgba(59, 130, 246, 0.16), transparent 62%), radial-gradient(640px circle at 82% 20%, rgba(139, 92, 246, 0.14), transparent 55%), linear-gradient(180deg, #071426 0%, #0A1B31 58%, #10243A 100%)',
        }}
      >
        {/* Full-bleed 3D WebGL glass bubble canvas */}
        <BubbleScene ref={sceneRef} />

        {/* Subtle bottom-edge vignette ensuring typography legibility & seamless transition */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-36 z-10"
          style={{
            background: 'linear-gradient(180deg, transparent 0%, rgba(7, 20, 38, 0.82) 100%)',
          }}
        />

        {/* Quick non-intrusive action button (desktop/tablet; mobile sits in bottom rail) */}
        <div className="pointer-events-auto hidden sm:flex absolute top-5 right-6 z-40 items-center gap-2">
          <button
            type="button"
            onClick={onJumpToStudio}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/20 bg-[#0A1D33]/85 hover:bg-[#12A878] hover:border-[#12A878] text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap"
          >
            Skip to Studio
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scroll-synchronized typography stages */}
        <ScrollTextOverlay itemRefs={copyRefs} />

        {/* Emerging translucent glass BillMate AI invoice + payment confirmation */}
        <InvoiceGlassCard
          ref={invoiceCardRef}
          paymentConfirmRef={paymentConfirmRef}
          orbitChipsRef={orbitChipsRef}
        />

        {/* Minimal scroll cue & slim bottom scrub progress bar */}
        <ScrollProgressIndicator
          barRef={barRef}
          cueRef={cueRef}
          pctRef={pctRef}
          onJumpToStudio={onJumpToStudio}
        />
      </div>
    </section>
  );
}
