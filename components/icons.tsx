/**
 * Micro-animated icons. Each icon animates on hover of its nearest `.group` (or itself),
 * and some animate on their own (`busy`). Motion is switched off for reduced-motion users in CSS.
 */
type Name =
  | "overview" | "reports" | "interest" | "oil" | "markets" | "library" | "ask" | "alerts"
  | "upload" | "link" | "database" | "refresh" | "trash" | "spark" | "arrow" | "compass" | "server" | "chart" | "check";

const P: Record<Name, { d: string; anim: string }> = {
  overview: { d: "M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z", anim: "ai-pop" },
  reports: { d: "M6 2h9l5 5v15H6V2Zm8 1.5V8h4.5M9 12h8M9 16h8M9 8h3", anim: "ai-tilt" },
  interest: { d: "M3 17l6-6 4 4 8-8M15 7h6v6", anim: "ai-draw" },
  oil: { d: "M12 2s6 7 6 12a6 6 0 0 1-12 0c0-5 6-12 6-12Z", anim: "ai-drip" },
  markets: { d: "M4 19V9M10 19V5M16 19v-8M22 19H2", anim: "ai-bars" },
  library: { d: "M4 4h6v16H4V4Zm10 0h6v16h-6V4ZM10 6h4M10 18h4", anim: "ai-tilt" },
  ask: { d: "M4 5h16v11H8l-4 4V5Zm5 5h.01M12 10h.01M15 10h.01", anim: "ai-pop" },
  alerts: { d: "M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0", anim: "ai-ring" },
  upload: { d: "M12 16V4m0 0-5 5m5-5 5 5M4 17v3h16v-3", anim: "ai-lift" },
  link: { d: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1", anim: "ai-tilt" },
  database: { d: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3", anim: "ai-pop" },
  refresh: { d: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7", anim: "ai-spin" },
  trash: { d: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3", anim: "ai-shake" },
  spark: { d: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm7 12 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z", anim: "ai-twinkle" },
  arrow: { d: "M5 12h14m-6-6 6 6-6 6", anim: "ai-nudge" },
  compass: { d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5-5 2 2-5 5-2Z", anim: "ai-wiggle" },
  server: { d: "M4 4h16v6H4V4Zm0 10h16v6H4v-6Zm3-7h.01M7 17h.01", anim: "ai-pop" },
  chart: { d: "M3 3v18h18M7 15l4-4 3 3 6-6", anim: "ai-draw" },
  check: { d: "M5 12.5 10 17 19 7", anim: "ai-draw" },
};

export function Icon({ name, size = 18, busy = false, className = "" }: { name: Name; size?: number; busy?: boolean; className?: string }) {
  const p = P[name];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`ai ${p.anim} ${busy ? "ai-busy" : ""} ${className}`}
    >
      <path d={p.d} pathLength={1} />
    </svg>
  );
}

export type IconName = Name;
