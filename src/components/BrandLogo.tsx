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
  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="40"
          height="40"
          rx="10"
          fill={inverted ? '#FFFFFF' : '#14243A'}
        />
        <path
          d="M12.5 9.5H22.8L28 14.7V28.5C28 29.6046 27.1046 30.5 26 30.5H12.5C11.3954 30.5 10.5 29.6046 10.5 28.5V11.5C10.5 10.3954 11.3954 9.5 12.5 9.5Z"
          stroke={inverted ? '#14243A' : '#FFFFFF'}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M22.5 9.5V15H28"
          stroke={inverted ? '#14243A' : '#E7F8F1'}
          strokeWidth="1.9"
          strokeLinejoin="round"
          strokeOpacity={inverted ? '0.6' : '0.8'}
        />
        <path
          d="M14.5 15.2H18.5"
          stroke={inverted ? '#14243A' : '#E7F8F1'}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />
        <path
          d="M14.8 23.2L18.2 26.4L25.4 18.8"
          stroke="#12A878"
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {wordmark && (
        <span
          className={`font-[Manrope] text-lg font-extrabold tracking-[-0.03em] leading-none ${
            inverted ? 'text-white' : 'text-[#14243A] dark:text-white'
          }`}
        >
          BILLMATE<span className="text-[#12A878] font-bold"> AI</span>
        </span>
      )}
    </span>
  );
}
