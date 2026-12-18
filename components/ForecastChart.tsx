"use client";

import { useId, useRef, useState } from "react";
import type { Analysis } from "@/lib/analytics";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { fmtVal, niceTicks, Tip, useWidth } from "./charts";

/** History (solid, soft area), learned forecast (dashed) with its ~80% range (band), unusual values (red dots). */
export function ForecastChart({ a, lang, height = 320 }: { a: Analysis; lang: Locale; height?: number }) {
  const uid = useId().replace(/:/g, "");
  const [box, W] = useWidth(760);
  const H = height;
  const pad = { l: 50, r: 62, t: 26, b: 28 };
  const hist = a.points;
  const fc = a.model.forecast;
  const n = hist.length + fc.length;
  const vals = [...hist.map((p) => p.value), ...fc.flatMap((f) => [f.lo, f.hi])];
  const ticks = niceTicks(Math.min(...vals), Math.max(...vals));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const compactAxis = Math.max(Math.abs(lo), Math.abs(hi)) >= 10000;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, n - 1);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const dates = [...hist.map((p) => p.date), ...a.futureDates];
  const label = (d: string) => (a.freq === "annual" ? d.slice(0, 4) : d.slice(0, 7));

  const k0 = hist.length - 1;
  const line = hist.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join("");
  const area = `${line}L${x(k0)} ${y(lo)}L${x(0)} ${y(lo)}Z`;
  const fLine = `M${x(k0)} ${y(hist[k0].value)}` + fc.map((f, j) => `L${x(k0 + j + 1).toFixed(1)} ${y(f.value).toFixed(1)}`).join("");
  const band =
    `M${x(k0)} ${y(hist[k0].value)}` +
    fc.map((f, j) => `L${x(k0 + j + 1).toFixed(1)} ${y(f.hi).toFixed(1)}`).join("") +
    [...fc].reverse().map((f, j) => `L${x(k0 + fc.length - j).toFixed(1)} ${y(f.lo).toFixed(1)}`).join("") +
    "Z";
  const every = Math.ceil(n / 7);
  const val = (i: number) => (i < hist.length ? hist[i].value : fc[i - hist.length].value);
  const end = fc[fc.length - 1];
  const A = (ar: string, en: string) => (lang === "ar" ? ar : en);

  return (
    <div ref={box} dir="ltr" className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={A("رسم السلسلة مع التوقع", "Series with forecast")}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          setHover(Math.max(0, Math.min(n - 1, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1)))));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`${uid}-h`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.18} />
            <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <rect x={x(k0)} y={pad.t - 18} width={W - pad.r - x(k0)} height={H - pad.t - pad.b + 18} rx={8} fill="var(--bg)" />
        <text x={(x(k0) + W - pad.r) / 2} y={pad.t - 5} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--muted)">
          {A("توقع", "Forecast")}
        </text>
        {ticks.map((t, k) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={k === 0 ? "var(--line-strong)" : "var(--grid)"} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--faint)" className="num">
              {fmtVal(t, lang, compactAxis)}
            </text>
          </g>
        ))}
        {dates.map((d, i) =>
          i % every === 0 ? (
            <text key={d + i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : "middle"} fontSize={11} fill="var(--faint)">
              {label(d)}
            </text>
          ) : null,
        )}
        <path d={area} fill={`url(#${uid}-h)`} />
        <path d={band} fill="var(--series-2)" opacity="0.18" />
        <path d={line} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" className="draw-line" pathLength={1} />
        <path d={fLine} fill="none" stroke="var(--series-2)" strokeWidth={2} strokeDasharray="6 4" strokeLinecap="round" />
        <circle cx={x(k0)} cy={y(hist[k0].value)} r={4} fill="var(--series-1)" stroke="var(--card)" strokeWidth={2} />
        <circle cx={x(n - 1)} cy={y(end.value)} r={4} fill="var(--series-2)" stroke="var(--card)" strokeWidth={2} />
        <text x={x(n - 1) + 9} y={y(end.value) + 4} fontSize={11.5} fontWeight={700} fill="var(--ink)" className="num">
          {fmtVal(end.value, lang)}
        </text>
        {a.outliers.map((o) => (
          <circle key={o.index} cx={x(o.index)} cy={y(hist[o.index].value)} r={4.5} fill="var(--critical)" stroke="var(--card)" strokeWidth={2} />
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--line-strong)" />
            <circle cx={x(hover)} cy={y(val(hover))} r={5} fill={hover < hist.length ? "var(--series-1)" : "var(--series-2)"} stroke="var(--card)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hover !== null && (
        <Tip xPct={(x(hover) / W) * 100} lang={lang}>
          <div className="mb-1 font-semibold text-ink">{label(dates[hover])}</div>
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-muted">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: hover < hist.length ? "var(--series-1)" : "var(--series-2)" }} />
              {hover < hist.length ? A("الفعلي", "Actual") : A("التوقع", "Forecast")}
            </span>
            <span className="num font-semibold text-ink">{num(val(hover), lang, 2)}</span>
          </div>
          {hover >= hist.length && (
            <div className="mt-1 text-muted">
              {A("المدى المرجّح", "Likely range")}: <span className="num">{num(fc[hover - hist.length].lo, lang, 2)} – {num(fc[hover - hist.length].hi, lang, 2)}</span>
            </div>
          )}
          {a.outliers.some((o) => o.index === hover) && <div className="mt-1 font-semibold text-[var(--critical-ink)]">{A("قيمة شاذة", "Unusual value")}</div>}
        </Tip>
      )}
    </div>
  );
}
