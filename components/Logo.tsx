export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="shrink-0">
      <circle cx="20" cy="20" r="18.5" fill="var(--navy-2)" stroke="var(--gold-bright)" strokeWidth="1.6" />
      <circle cx="20" cy="20" r="14" fill="none" stroke="var(--gold-bright)" strokeOpacity=".35" strokeWidth=".8" strokeDasharray="1.2 2.4" />
      <path d="M20 5.5 L24.2 20 L20 34.5 L15.8 20 Z" fill="var(--gold-bright)" />
      <path d="M20 5.5 L24.2 20 L20 20 Z" fill="#fff" />
      <path d="M20 34.5 L15.8 20 L20 20 Z" fill="#a9832f" />
      <circle cx="20" cy="20" r="2.3" fill="var(--navy)" stroke="#fff" strokeWidth=".8" />
    </svg>
  );
}
