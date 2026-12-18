"use client";

import { useRef, useState } from "react";
import type { Analysis } from "@/lib/analytics";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";

/** History (solid), learned forecast (dashed) with its ~80% range (band), unusual values (red dots). */
export function ForecastChart({ a, lang, height = 300 }: { a: Analysis; lang: Locale; height?: number }) {
  const W = 760;
  const H = height;
  const pad = { l: 52, r: 16, t: 14, b: 28 };
  const hist = a.points;
  const fc = a.model.forecast;
  const n = hist.length + fc.length;
  const vals = [...hist.map((p) => p.value), ...fc.flatMap((f) => [f.lo, f.hi])];
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const span = hi - lo;
  lo -= span * 0.05;
  hi += span * 0.05;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, n - 1);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const dates = [...hist.map((p) => p.date), ...a.futureDates];

  const line = hist.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join("");
  const k0 = hist.length - 1;
  const fLine = `M${x(k0)} ${y(hist[k0].value)}` + fc.map((f, j) => `L${x(k0 + j + 1).toFixed(1)} ${y(f.value).toFixed(1)}`).join("");
  const band =
    `M${x(k0)} ${y(hist[k0].value)}` +
    fc.map((f, j) => `L${x(k0 + j + 1).toFixed(1)} ${y(f.hi).toFixed(1)}`).join("") +
    [...fc].reverse().map((f, j) => `L${x(k0 + fc.length - j).toFixed(1)} ${y(f.lo).toFixed(1)}`).join("") +
    "Z";
  const ticks = Array.from({ length: 5 }, (_, k) => lo + ((hi - lo) * k) / 4);
  const step = (hi - lo) / 4;
  const tickDp = step >= 5 ? 0 : step >= 0.5 ? 1 : step >= 0.05 ? 2 : 3;
  const every = Math.ceil(n / 7);
  const val = (i: number) => (i < hist.length ? hist[i].value : fc[i - hist.length].value);

  return (
    <div dir="ltr" className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={lang === "ar" ? "رسم السلسلة مع التوقع" : "Series with forecast"}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          setHover(Math.max(0, Math.min(n - 1, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1)))));
        }}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--muted)">
              {num(t, lang, tickDp)}
            </text>
          </g>
        ))}
        {dates.map((d, i) =>
          i % every === 0 ? (
            <text key={d + i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--muted)">
              {a.freq === "annual" ? d.slice(0, 4) : d.slice(0, 7)}
            </text>
          ) : null,
        )}
        <rect x={x(k0)} y={pad.t} width={W - pad.r - x(k0)} height={H - pad.t - pad.b} fill="var(--brand-soft)" opacity="0.45" />
        <path d={band} fill="var(--series-2)" opacity="0.16" />
        <path d={line} fill="none" stroke="var(--series-1)" strokeWidth={2} className="draw-line" pathLength={1} />
        <path d={fLine} fill="none" stroke="var(--series-2)" strokeWidth={2.2} strokeDasharray="6 5" />
        {a.outliers.map((o) => (
          <circle key={o.index} cx={x(o.index)} cy={y(hist[o.index].value)} r={4.5} fill="var(--critical)" stroke="#fff" strokeWidth={1.5} />
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--line-strong)" />
            <circle cx={x(hover)} cy={y(val(hover))} r={4} fill={hover < hist.length ? "var(--series-1)" : "var(--series-2)"} />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-2 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs shadow" style={{ left: `${Math.min(80, (x(hover) / W) * 100)}%` }}>
          <div className="text-muted">{dates[hover]}</div>
          <div className="num font-semibold">
            {num(val(hover), lang, 2)} {hover >= hist.length && <span className="font-normal text-muted">({lang === "ar" ? "توقع" : "forecast"})</span>}
          </div>
        </div>
      )}
    </div>
  );
}
