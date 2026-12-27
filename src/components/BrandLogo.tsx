import { useId } from 'react';

export function BrandLogo({
  size = 32,
  wordmark = true,
  inverted = false,
  className = '',
}: {
  size?: number;
  wordmark?: boolean;
  inverted?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const bgId = `bm-bg-${uid}`;
  const glowId = `bm-glow-${uid}`;
  const lowerId = `bm-lower-${uid}`;
  const rimId = `bm-rim-${uid}`;

  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 group ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 rounded-[26%] shadow-sm transition-transform duration-300 group-hover:scale-[1.04]"
      >
        <defs>
          <linearGradient id={bgId} x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={inverted ? '#FFFFFF' : '#1A3250'} />
            <stop offset="55%" stopColor={inverted ? '#F1F5F9' : '#0F2036'} />
            <stop offset="100%" stopColor={inverted ? '#E2F4EE' : '#081322'} />
          </linearGradient>
          <linearGradient id={glowId} x1="10" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#67E8F9" stopOpacity={inverted ? '0.2' : '0.32'} />
            <stop offset="60%" stopColor="#12A878" stopOpacity={inverted ? '0.1' : '0.14'} />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={lowerId} x1="14" y1="36" x2="37" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={inverted ? '#0E9F6E' : '#0EA571'} />
            <stop offset="55%" stopColor={inverted ? '#12A878' : '#22C593'} />
            <stop offset="100%" stopColor={inverted ? '#06B6D4' : '#67E8F9'} />
          </linearGradient>
          <linearGradient id={rimId} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={inverted ? '0.6' : '0.26'} />
            <stop offset="45%" stopColor="#67E8F9" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#12A878" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        <rect x="1" y="1" width="46" height="46" rx="13" fill={`url(#${bgId})`} />
        <rect x="1" y="1" width="46" height="46" rx="13" fill={`url(#${glowId})`} />
        <rect x="1.75" y="1.75" width="44.5" height="44.5" rx="12.25" stroke={`url(#${rimId})`} strokeWidth="1.2" />

        {/* Upper B ribbon — crisp folded ledger sheet */}
        <path
          d="M15.6 11H26.4C31 11 34.4 13.7 34.4 17.7C34.4 20.5 32.6 22.6 29.7 23.6H19.4V19.2H25.7C27.4 19.2 28.4 18.5 28.4 17.4C28.4 16.3 27.4 15.6 25.7 15.6H19.4V34.2H14V12.6C14 11.7163 14.7163 11 15.6 11Z"
          fill={inverted ? '#14243A' : '#FFFFFF'}
        />

        {/* Lower B loop — verified emerald-to-cyan surge */}
        <path
          d="M19.4 23H27.3C32.7 23 36.4 25.8 36.4 30C36.4 34.1 32.5 37 26.6 37H15.8C14.8059 37 14 36.1941 14 35.2V32.1H26.6C29.1 32.1 30.6 31.1 30.6 29.8C30.6 28.5 29.1 27.6 26.6 27.6H19.4V23Z"
          fill={`url(#${lowerId})`}
        />

        {/* Subtle crease separating the two ribbons */}
        <path
          d="M19.4 23H28.8L25.4 27.6H19.4V23Z"
          fill="#0B192B"
          fillOpacity={inverted ? '0.1' : '0.22'}
        />

        {/* AI precision spark */}
        <path
          d="M36.5 8.5L37.45 10.95L39.9 11.9L37.45 12.85L36.5 15.3L35.55 12.85L33.1 11.9L35.55 10.95L36.5 8.5Z"
          fill={inverted ? '#0EA5E9' : '#67E8F9'}
        />
      </svg>

      {wordmark && (
        <span
          className={`font-[Manrope] text-lg font-extrabold tracking-[-0.03em] leading-none ${
            inverted ? 'text-white' : 'text-[#14243A] dark:text-white'
          }`}
        >
          BILLMATE<span className={inverted ? 'text-[#34D399] font-bold' : 'text-[#12A878] font-bold'}> AI</span>
        </span>
      )}
    </span>
  );
}
