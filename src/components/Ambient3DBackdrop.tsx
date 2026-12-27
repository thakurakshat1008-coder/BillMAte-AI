/**
 * Lightweight GPU-composited CSS 3D floating geometric accent layer.
 * Uses pure transforms & subtle glass borders (zero extra WebGL context overhead),
 * scales gracefully on mobile viewports, and pauses automatically under prefers-reduced-motion.
 */
export function Ambient3DBackdrop({
  variant = 'light',
}: {
  variant?: 'light' | 'dark';
}) {
  const isDark = variant === 'dark';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      style={{ perspective: '1000px' }}
    >
      {/* Floating translucent sphere — top right */}
      <div
        className="animate-float-gentle absolute -top-12 right-[6%] sm:right-[9%] h-28 w-28 sm:h-44 sm:w-44 rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 32% 30%, rgba(103,232,249,0.28), rgba(59,130,246,0.10) 55%, transparent 75%)'
            : 'radial-gradient(circle at 32% 30%, rgba(18,168,120,0.18), rgba(20,36,58,0.05) 60%, transparent 78%)',
          border: isDark ? '1px solid rgba(103,232,249,0.22)' : '1px solid rgba(18,168,120,0.14)',
        }}
      />

      {/* Tilted 3D orbiting ring — upper right */}
      <div className="hidden sm:block absolute top-14 right-[4%] lg:right-[8%] h-40 w-40 lg:h-52 lg:w-52">
        <div
          className="animate-orbit-slow h-full w-full rounded-full"
          style={{
            border: isDark
              ? '1.5px solid rgba(103,232,249,0.25)'
              : '1.5px solid rgba(18,168,120,0.18)',
            boxShadow: isDark
              ? 'inset 0 0 24px rgba(59,130,246,0.12)'
              : 'inset 0 0 20px rgba(18,168,120,0.05)',
          }}
        />
      </div>

      {/* Floating glass prism — mid left */}
      <div
        className="hidden md:block animate-prism-drift absolute top-[28%] left-[3%] lg:left-[6%] h-14 w-14 lg:h-20 lg:w-20 rounded-2xl"
        style={{
          background: isDark
            ? 'linear-gradient(135deg, rgba(139,92,246,0.20), rgba(103,232,249,0.08))'
            : 'linear-gradient(135deg, rgba(18,168,120,0.12), rgba(20,36,58,0.04))',
          border: isDark ? '1px solid rgba(139,92,246,0.28)' : '1px solid rgba(20,36,58,0.09)',
          boxShadow: isDark
            ? '0 18px 40px -12px rgba(59,130,246,0.22)'
            : '0 14px 32px -16px rgba(20,36,58,0.14)',
        }}
      />

      {/* Secondary soft ambient sphere — lower left */}
      <div
        className="animate-float-gentle absolute -bottom-16 -left-10 sm:left-[8%] h-36 w-36 sm:h-52 sm:w-52 rounded-full"
        style={{
          animationDelay: '1.6s',
          background: isDark
            ? 'radial-gradient(circle at 38% 34%, rgba(139,92,246,0.20), rgba(59,130,246,0.05) 60%, transparent 78%)'
            : 'radial-gradient(circle at 38% 34%, rgba(59,130,246,0.09), rgba(18,168,120,0.06) 58%, transparent 78%)',
        }}
      />
    </div>
  );
}
