export function Logo({ size = 22 }: { size?: number }): React.JSX.Element {
  const id = `logo-g-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--accent-2)" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="9" fill={`url(#${id})`} />
      <rect
        x="7"
        y="9"
        width="18"
        height="14"
        rx="3.5"
        fill="none"
        stroke="#fff"
        strokeOpacity=".45"
        strokeWidth="1.6"
      />
      <rect x="11" y="12.5" width="10" height="7" rx="2" fill="#fff" />
    </svg>
  );
}
