import React, { useEffect, useRef, useState } from 'react';

function useInView(threshold = 0.15) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Respect reduced motion immediately
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        }
      },
      { threshold, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, visible };
}

/**
 * Scroll-triggered word-by-word 3D appearing animation.
 * Each word rises smoothly along Z/Y axes with subtle rotateX perspective settle.
 */
export function ScrollWordReveal({
  text,
  as = 'h2',
  className = '',
  highlightWords = [],
  highlightClassName = 'text-[#12A878]',
  staggerMs = 45,
  immediate = false,
  delayMs = 0,
}: {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  className?: string;
  highlightWords?: string[];
  highlightClassName?: string;
  staggerMs?: number;
  immediate?: boolean;
  delayMs?: number;
}) {
  const { ref, visible: observedVisible } = useInView(0.12);
  const [mountedVisible, setMountedVisible] = useState(false);

  useEffect(() => {
    if (!immediate) return;
    const t = window.setTimeout(() => setMountedVisible(true), 40 + delayMs);
    return () => window.clearTimeout(t);
  }, [immediate, delayMs]);

  const isVisible = immediate ? mountedVisible : observedVisible;
  const words = text.split(' ');
  const highlightSet = new Set(highlightWords.map((w) => w.toLowerCase().replace(/[.,!?]/g, '')));
  const Tag = as;

  return (
    <div ref={ref} className="word-3d-stage">
      <Tag className={className} aria-label={text}>
        {words.map((word, idx) => {
          const clean = word.toLowerCase().replace(/[.,!?]/g, '');
          const isHighlight = highlightSet.has(clean);
          return (
            <span key={`${word}-${idx}`} className="inline-block mr-[0.26em] last:mr-0" aria-hidden="true">
              <span
                className={`word-3d-token ${isVisible ? 'is-visible' : ''} ${
                  isHighlight ? highlightClassName : ''
                }`}
                style={{
                  transitionDelay: `${(immediate ? 0 : delayMs) + idx * staggerMs}ms`,
                }}
              >
                {word}
              </span>
            </span>
          );
        })}
      </Tag>
    </div>
  );
}

/**
 * Scroll-triggered 3D section/card entrance block.
 */
export function RevealBlock({
  children,
  className = '',
  delayMs = 0,
  direction = 'up',
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  direction?: 'up' | 'left' | 'right' | 'zoom';
}) {
  const { ref, visible } = useInView(0.08);
  const fullHeight = className.includes('h-full') ? 'h-full' : '';
  return (
    <div ref={ref} className={`word-3d-stage min-w-0 ${className}`}>
      <div
        data-direction={direction}
        className={`reveal-3d-block min-w-0 ${fullHeight} ${visible ? 'is-visible' : ''}`}
        style={{ transitionDelay: `${delayMs}ms` }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Interactive mouse-tracking 3D perspective card with subtle specular light sheen.
 * Automatically disables pointer-tilt on touch devices and prefers-reduced-motion.
 */
export function Tilt3DCard({
  children,
  className = '',
  maxTilt = 6,
  glare = true,
}: {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  glare?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState('perspective(1200px) rotateX(0deg) rotateY(0deg)');
  const [glarePos, setGlarePos] = useState({ x: 50, y: 50, active: false });

  const canHoverTilt = () => {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    return Boolean(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches);
  };

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHoverTilt()) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * maxTilt * 2;
    const rotX = (0.5 - py) * maxTilt * 2;
    setTransform(`perspective(1200px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translate3d(0, -2px, 0)`);
    setGlarePos({ x: px * 100, y: py * 100, active: true });
  };

  const handleLeave = () => {
    setTransform('perspective(1200px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)');
    setGlarePos((prev) => ({ ...prev, active: false }));
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform,
        transformStyle: 'preserve-3d',
        transition: glarePos.active
          ? 'transform 0.12s ease-out'
          : 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`relative min-w-0 will-change-transform ${className}`}
    >
      {children}
      {glare && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          style={{
            opacity: glarePos.active ? 1 : 0,
            background: `radial-gradient(420px circle at ${glarePos.x}% ${glarePos.y}%, rgba(18, 168, 120, 0.12), transparent 56%)`,
          }}
        />
      )}
    </div>
  );
}

/**
 * Razor-thin scroll progress bar locked to the top edge of public pages.
 */
export function ScrollProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  return (
    <div className="fixed top-0 left-0 right-0 z-50 h-[2.5px] pointer-events-none bg-transparent">
      <div
        className="h-full bg-gradient-to-r from-[#14243A] via-[#12A878] to-[#34D399] transition-[width] duration-75"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
