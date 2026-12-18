"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ChartSpec } from "@/lib/reports/types";

export const SLOT = ["", "var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)"];

/** Value formatting: full numbers under 10,000, compact above (one style per axis). */
export const fmtVal = (v: number, lang: "ar" | "en", compact = false) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
    maximumFractionDigits: Math.abs(v) < 20 ? 2 : Math.abs(v) < 1000 ? 1 : 0,
    ...(compact ? { notation: "compact" as const } : {}),
  }).format(v);

export function niceTicks(min: number, max: number, n = 4) {
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  const step0 = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n + 0.5) ?? mag * 10;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

/** Draw at the container's real pixel width so text stays the same size in narrow and wide cards. */
export function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const shortUnit = (u: string) => (u === "%" || u === "$" ? u : "");

function Legend({ spec }: { spec: ChartSpec }) {
  if (spec.series.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {spec.series.map((s) => (
        <span key={s.name} className="inline-flex items-center gap-1.5">
          <span className={`inline-block ${spec.kind === "bar" ? "h-2.5 w-2.5 rounded-[3px]" : "h-[3px] w-4 rounded-full"}`} style={{ background: SLOT[s.slot] }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

function DataTable({ spec, lang }: { spec: ChartSpec; lang: "ar" | "en" }) {
  return (
    <div className="max-h-72 overflow-auto rounded-xl border border-line">
      <table className="data num">
        <thead>
          <tr>
            <th />
            {spec.series.map((s) => (
              <th key={s.name}>{s.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {spec.labels.map((l, i) => (
            <tr key={l + i}>
              <td className="text-muted">{l}</td>
              {spec.series.map((s) => (
                <td key={s.name}>{fmtVal(s.values[i], lang)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Floating tooltip that flips sides so it never covers the pointer or leaves the chart. */
export function Tip({ xPct, lang, children }: { xPct: number; lang: "ar" | "en"; children: React.ReactNode }) {
  const right = xPct > 55;
  return (
    <div
      className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-xl border border-line bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur"
      style={right ? { right: `${Math.max(1, 100 - xPct + 2)}%` } : { left: `${Math.max(1, xPct + 2)}%` }}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      {children}
    </div>
  );
}

export function Chart({ spec, lang, height = 240, compact = false, showTitle = true }: { spec: ChartSpec; lang: "ar" | "en"; height?: number; compact?: boolean; showTitle?: boolean }) {
  const [table, setTable] = useState(false);
  return (
    <figure className="space-y-3">
      {!compact && (
        <figcaption className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {showTitle && <div className="text-sm font-semibold">{spec.title}</div>}
            {spec.unit && !shortUnit(spec.unit) && !spec.title.includes(spec.unit) && <div className="text-[11px] text-faint">{spec.unit}</div>}
          </div>
          <div className="flex items-center gap-3">
            <Legend spec={spec} />
            <div className="no-print flex rounded-lg bg-bg p-0.5 text-[11px] font-medium">
              {[false, true].map((t) => (
                <button key={String(t)} onClick={() => setTable(t)} className={`rounded-md px-2 py-0.5 transition ${table === t ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}>
                  {t ? (lang === "ar" ? "جدول" : "Table") : lang === "ar" ? "رسم" : "Chart"}
                </button>
              ))}
            </div>
          </div>
        </figcaption>
      )}
      {table ? <DataTable spec={spec} lang={lang} /> : spec.kind === "bar" ? <Bars spec={spec} lang={lang} height={height} /> : <Lines spec={spec} lang={lang} height={height} compact={compact} />}
    </figure>
  );
}

function Lines({ spec, lang, height, compact }: { spec: ChartSpec; lang: "ar" | "en"; height: number; compact: boolean }) {
  const uid = useId().replace(/:/g, "");
  const [box, W] = useWidth(680);
  const H = height;
  const endLabels = !compact && spec.series.length <= 4;
  const pad = compact ? { l: 4, r: 4, t: 6, b: 4 } : { l: 46, r: endLabels ? 58 : 16, t: 14, b: 28 };
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const key = spec.series.map((s) => s.values.join(",")).join("|") + (spec.refLine?.value ?? "");
  const ticks = useMemo(() => {
    const all = spec.series.flatMap((s) => s.values).concat(spec.refLine ? [spec.refLine.value] : []);
    return niceTicks(Math.min(...all), Math.max(...all));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const y0 = ticks[0];
  const y1 = ticks[ticks.length - 1];
  const compactAxis = Math.max(Math.abs(y0), Math.abs(y1)) >= 10000;
  const n = spec.labels.length;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, n - 1);
  const y = (v: number) => pad.t + (1 - (v - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  const step = Math.ceil(n / 6);
  const wash = spec.series.length <= 2;
  const u = shortUnit(spec.unit);

  // End labels: drop one that would collide with an earlier one (legend + tooltip still carry it).
  const ends: { s: (typeof spec.series)[number]; yy: number }[] = [];
  if (endLabels)
    for (const s of spec.series) {
      const yy = y(s.values[n - 1]);
      if (ends.every((e) => Math.abs(e.yy - yy) >= 13)) ends.push({ s, yy });
    }

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  return (
    <div ref={box} dir="ltr" className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none" onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={spec.title}>
        <defs>
          {spec.series.map((s) => (
            <linearGradient key={s.name} id={`${uid}-g${s.slot}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={SLOT[s.slot]} stopOpacity={0.18} />
              <stop offset="100%" stopColor={SLOT[s.slot]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        {!compact &&
          ticks.map((t, k) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={k === 0 ? "var(--line-strong)" : "var(--grid)"} strokeWidth={1} />
              <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--faint)" className="num">
                {fmtVal(t, lang, compactAxis)}
              </text>
            </g>
          ))}
        {!compact &&
          spec.labels.map((l, i) =>
            i % step === 0 || i === n - 1 ? (
              <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize={11} fill="var(--faint)">
                {l}
              </text>
            ) : null,
          )}
        {wash &&
          spec.series.map((s) => (
            <path
              key={s.name + "w"}
              d={`M${x(0)},${y(y0)}` + s.values.map((v, i) => `L${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("") + `L${x(n - 1)},${y(y0)}Z`}
              fill={`url(#${uid}-g${s.slot})`}
            />
          ))}
        {spec.refLine && (
          <g>
            <line x1={pad.l} x2={W - pad.r} y1={y(spec.refLine.value)} y2={y(spec.refLine.value)} stroke="var(--muted)" strokeDasharray="6 4" strokeWidth={1.5} />
            {!compact && (
              <text x={pad.l + 6} y={y(spec.refLine.value) - 6} fontSize={11} fill="var(--muted)" fontWeight={600}>
                {spec.refLine.label}
                {/[0-9٠-٩]/.test(spec.refLine.label) ? "" : ` · ${fmtVal(spec.refLine.value, lang)}${u}`}
              </text>
            )}
          </g>
        )}
        {spec.series.map((s) => (
          <path
            key={s.name}
            d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("")}
            fill="none"
            stroke={SLOT[s.slot]}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            pathLength={1}
            className="draw-line"
          />
        ))}
        {spec.series.map((s) => (
          <circle key={s.name + "end"} cx={x(n - 1)} cy={y(s.values[n - 1])} r={4} fill={SLOT[s.slot]} stroke="var(--card)" strokeWidth={2} />
        ))}
        {ends.map(({ s, yy }) => (
          <text key={s.name + "lbl"} x={x(n - 1) + 9} y={yy + 4} fontSize={11.5} fontWeight={700} fill="var(--ink)" className="num">
            {fmtVal(s.values[n - 1], lang)}
            {u}
          </text>
        ))}
        {hover !== null && !compact && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--line-strong)" strokeWidth={1} />
            {spec.series.map((s) => (
              <circle key={s.name} cx={x(hover)} cy={y(s.values[hover])} r={5} fill={SLOT[s.slot]} stroke="var(--card)" strokeWidth={2} />
            ))}
          </g>
        )}
      </svg>
      {hover !== null && !compact && (
        <Tip xPct={(x(hover) / W) * 100} lang={lang}>
          <div className="mb-1.5 font-semibold text-ink">{spec.labels[hover]}</div>
          {spec.series.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-4 py-0.5">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: SLOT[s.slot] }} />
                {s.name}
              </span>
              <span className="num font-semibold text-ink">
                {fmtVal(s.values[hover], lang)}
                {u}
              </span>
            </div>
          ))}
          {spec.refLine && (
            <div className="mt-1 flex justify-between gap-4 border-t border-line pt-1 text-muted">
              <span>{spec.refLine.label}</span>
              <span className="num">
                {fmtVal(spec.refLine.value, lang)}
                {u}
              </span>
            </div>
          )}
        </Tip>
      )}
    </div>
  );
}

function Bars({ spec, lang, height }: { spec: ChartSpec; lang: "ar" | "en"; height: number }) {
  const [box, W] = useWidth(680);
  const H = height;
  const pad = { l: 50, r: 12, t: 22, b: 28 };
  const [hover, setHover] = useState<number | null>(null);
  const n = spec.labels.length;
  const k = spec.series.length;
  const totals = spec.labels.map((_, i) => (spec.stacked ? spec.series.reduce((a, s) => a + s.values[i], 0) : Math.max(...spec.series.map((s) => s.values[i]))));
  const ticks = niceTicks(0, Math.max(...totals));
  const y1 = ticks[ticks.length - 1];
  const compactAxis = y1 >= 10000;
  const band = (W - pad.l - pad.r) / n;
  const y = (v: number) => pad.t + (1 - v / y1) * (H - pad.t - pad.b);
  const GAP = 2;
  // Bars are capped at 24px; the rest of the band stays air.
  const barW = spec.stacked ? Math.min(24 * 1.5, band * 0.5) : Math.min(24, (band * 0.7 - GAP * (k - 1)) / k);
  const groupW = spec.stacked ? barW : barW * k + GAP * (k - 1);
  const u = shortUnit(spec.unit);

  return (
    <div ref={box} dir="ltr" className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={spec.title} onPointerLeave={() => setHover(null)}>
        {ticks.map((t, j) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={j === 0 ? "var(--line-strong)" : "var(--grid)"} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--faint)" className="num">
              {fmtVal(t, lang, compactAxis)}
            </text>
          </g>
        ))}
        {spec.labels.map((l, i) => {
          const gx = pad.l + i * band + (band - groupW) / 2;
          let acc = 0;
          const last = i === n - 1;
          return (
            <g key={l}>
              {hover === i && <rect x={pad.l + i * band + 2} y={pad.t - 8} width={band - 4} height={H - pad.t - pad.b + 8} rx={8} fill="var(--bg)" />}
              {spec.series.map((s, j) => {
                const v = s.values[i];
                const bx = spec.stacked ? gx : gx + j * (barW + GAP);
                const top = spec.stacked ? y(acc + v) : y(v);
                const bottom = spec.stacked ? y(acc) - (j > 0 ? GAP : 0) : y(0);
                acc += v;
                const h = Math.max(0, bottom - top);
                const isTop = !spec.stacked || j === k - 1;
                const r = isTop ? Math.min(4, barW / 2, h) : 0;
                const path = `M${bx},${bottom}V${top + r}${r ? `Q${bx},${top} ${bx + r},${top}` : ""}H${bx + barW - r}${r ? `Q${bx + barW},${top} ${bx + barW},${top + r}` : ""}V${bottom}Z`;
                return <path key={s.name} d={path} fill={SLOT[s.slot]} />;
              })}
              {last &&
                (spec.stacked ? (
                  <text x={gx + groupW / 2} y={y(totals[i]) - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--ink)" className="num">
                    {fmtVal(totals[i], lang, compactAxis)}
                  </text>
                ) : (
                  // Bars too narrow for side-by-side numbers: label only the tallest; the tooltip and table carry the rest.
                  spec.series.filter((s) => barW >= 34 || s.values[i] === Math.max(...spec.series.map((q) => q.values[i]))).slice(0, barW >= 34 ? k : 1).map((s) => [s, spec.series.indexOf(s)] as const).map(([s, j]) => (
                    <text key={s.name} x={gx + j * (barW + GAP) + barW / 2} y={y(s.values[i]) - 6} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="var(--ink)" className="num">
                      {fmtVal(s.values[i], lang, compactAxis)}
                    </text>
                  ))
                ))}
              <rect x={pad.l + i * band} y={pad.t} width={band} height={H - pad.t - pad.b} fill="transparent" onPointerEnter={() => setHover(i)} />
              <text x={pad.l + i * band + band / 2} y={H - 8} textAnchor="middle" fontSize={11} fill={hover === i ? "var(--ink)" : "var(--faint)"}>
                {l}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tip xPct={((pad.l + (hover + 0.5) * band) / W) * 100} lang={lang}>
          <div className="mb-1.5 font-semibold text-ink">{spec.labels[hover]}</div>
          {spec.series.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-4 py-0.5">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="inline-block h-2 w-2 rounded-[3px]" style={{ background: SLOT[s.slot] }} />
                {s.name}
              </span>
              <span className="num font-semibold text-ink">
                {fmtVal(s.values[hover], lang)}
                {u}
              </span>
            </div>
          ))}
          {spec.stacked && (
            <div className="mt-1 flex justify-between border-t border-line pt-1">
              <span className="text-muted">{lang === "ar" ? "الإجمالي" : "Total"}</span>
              <span className="num font-semibold text-ink">{fmtVal(totals[hover], lang)}</span>
            </div>
          )}
        </Tip>
      )}
    </div>
  );
}

/** Tiny trend for KPI tiles: soft area, end dot, optional dashed reference (e.g. budget assumption). */
export function Sparkline({ values, refValue, slot = 1, width = 132, height = 40, fluid = false }: { values: number[]; refValue?: number; slot?: number; width?: number; height?: number; fluid?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const W = fluid ? 300 : width;
  const H = fluid ? 64 : height;
  if (values.length < 2) return null;
  const all = refValue !== undefined ? [...values, refValue] : values;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const x = (i: number) => 3 + (i * (W - 8)) / (values.length - 1);
  const y = (v: number) => 4 + (1 - (v - lo) / (hi - lo || 1)) * (H - 8);
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={fluid ? "100%" : W} height={fluid ? undefined : H} aria-hidden style={{ direction: "ltr", display: "block" }}>
      <defs>
        <linearGradient id={`${uid}-s`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={SLOT[slot]} stopOpacity={0.22} />
          <stop offset="100%" stopColor={SLOT[slot]} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line}L${x(values.length - 1)},${H}L${x(0)},${H}Z`} fill={`url(#${uid}-s)`} />
      {refValue !== undefined && <line x1={0} x2={W} y1={y(refValue)} y2={y(refValue)} stroke="var(--muted)" strokeDasharray="3 3" opacity={0.5} />}
      <path d={line} fill="none" stroke={SLOT[slot]} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={3.5} fill={SLOT[slot]} stroke="var(--card)" strokeWidth={2} />
    </svg>
  );
}
