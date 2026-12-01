"use client";

import { useMemo, useRef, useState } from "react";
import type { ChartSpec } from "@/lib/reports/types";

const SLOT = ["", "var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)"];
const fmt = (v: number, lang: "ar" | "en") =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: Math.abs(v) < 20 ? 2 : 0 }).format(v);

function niceTicks(min: number, max: number, n = 4) {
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

function Legend({ spec }: { spec: ChartSpec }) {
  if (spec.series.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {spec.series.map((s) => (
        <span key={s.name} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-[3px] w-4 rounded" style={{ background: SLOT[s.slot] }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

function DataTable({ spec, lang }: { spec: ChartSpec; lang: "ar" | "en" }) {
  return (
    <div className="max-h-72 overflow-auto rounded-lg border border-line">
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
                <td key={s.name}>{fmt(s.values[i], lang)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Chart({ spec, lang, height = 240, compact = false }: { spec: ChartSpec; lang: "ar" | "en"; height?: number; compact?: boolean }) {
  const [table, setTable] = useState(false);
  return (
    <figure className="space-y-2">
      {!compact && (
        <figcaption className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold">{spec.title}</div>
          <div className="flex items-center gap-3">
            <Legend spec={spec} />
            <button className="btn btn-ghost btn-sm no-print text-muted" onClick={() => setTable((t) => !t)}>
              {table ? (lang === "ar" ? "رسم" : "Chart") : lang === "ar" ? "جدول" : "Table"}
            </button>
          </div>
        </figcaption>
      )}
      {table ? <DataTable spec={spec} lang={lang} /> : spec.kind === "bar" ? <Bars spec={spec} lang={lang} height={height} /> : <Lines spec={spec} lang={lang} height={height} compact={compact} />}
    </figure>
  );
}

function Lines({ spec, lang, height, compact }: { spec: ChartSpec; lang: "ar" | "en"; height: number; compact: boolean }) {
  const W = 640;
  const H = height;
  const pad = compact ? { l: 4, r: 4, t: 6, b: 4 } : { l: 44, r: 16, t: 12, b: 26 };
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const all = spec.series.flatMap((s) => s.values).concat(spec.refLine ? [spec.refLine.value] : []);
  const ticks = useMemo(() => niceTicks(Math.min(...all), Math.max(...all)), [all.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const y0 = ticks[0];
  const y1 = ticks[ticks.length - 1];
  const n = spec.labels.length;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, n - 1);
  const y = (v: number) => pad.t + (1 - (v - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  const step = Math.ceil(n / 6);

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  return (
    <div dir="ltr" className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none" onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={spec.title}>
        {!compact &&
          ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
              <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--muted)" className="num">
                {fmt(t, lang)}
              </text>
            </g>
          ))}
        {!compact &&
          spec.labels.map((l, i) =>
            i % step === 0 || i === n - 1 ? (
              <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--muted)">
                {l}
              </text>
            ) : null,
          )}
        {spec.refLine && (
          <g>
            <line x1={pad.l} x2={W - pad.r} y1={y(spec.refLine.value)} y2={y(spec.refLine.value)} stroke="var(--ink)" strokeDasharray="5 4" strokeWidth={1.2} opacity={0.55} />
            {!compact && (
              <text x={pad.l + 4} y={y(spec.refLine.value) - 5} fontSize={11} fill="var(--ink)" opacity={0.75}>
                {spec.refLine.label}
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
          />
        ))}
        {spec.series.map((s) => (
          <circle key={s.name + "end"} cx={x(n - 1)} cy={y(s.values[n - 1])} r={3.5} fill={SLOT[s.slot]} stroke="#fff" strokeWidth={2} />
        ))}
        {hover !== null && !compact && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--muted)" strokeWidth={1} opacity={0.5} />
            {spec.series.map((s) => (
              <circle key={s.name} cx={x(hover)} cy={y(s.values[hover])} r={4.5} fill={SLOT[s.slot]} stroke="#fff" strokeWidth={2} />
            ))}
          </g>
        )}
      </svg>
      {hover !== null && !compact && (
        <div
          className="pointer-events-none absolute top-1 z-10 min-w-36 rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-md"
          style={{ left: `${Math.min(70, Math.max(2, (x(hover) / W) * 100 - 10))}%` }}
          dir={lang === "ar" ? "rtl" : "ltr"}
        >
          <div className="mb-1 font-semibold">{spec.labels[hover]}</div>
          {spec.series.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: SLOT[s.slot] }} />
                {s.name}
              </span>
              <span className="num font-semibold">
                {fmt(s.values[hover], lang)} {spec.unit !== "%" && spec.unit !== "$" ? "" : spec.unit}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Bars({ spec, lang, height }: { spec: ChartSpec; lang: "ar" | "en"; height: number }) {
  const W = 640;
  const H = height;
  const pad = { l: 52, r: 12, t: 12, b: 28 };
  const [hover, setHover] = useState<{ i: number; s: number } | null>(null);
  const n = spec.labels.length;
  const totals = spec.labels.map((_, i) => (spec.stacked ? spec.series.reduce((a, s) => a + s.values[i], 0) : Math.max(...spec.series.map((s) => s.values[i]))));
  const ticks = niceTicks(0, Math.max(...totals));
  const y1 = ticks[ticks.length - 1];
  const band = (W - pad.l - pad.r) / n;
  const y = (v: number) => pad.t + (1 - v / y1) * (H - pad.t - pad.b);
  const groupW = band * 0.62;
  const barW = spec.stacked ? groupW : (groupW - 2 * (spec.series.length - 1)) / spec.series.length;

  return (
    <div dir="ltr" className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={spec.title} onPointerLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--muted)" className="num">
              {fmt(t, lang)}
            </text>
          </g>
        ))}
        {spec.labels.map((l, i) => {
          const gx = pad.l + i * band + (band - groupW) / 2;
          let acc = 0;
          return (
            <g key={l}>
              {spec.series.map((s, k) => {
                const v = s.values[i];
                const bx = spec.stacked ? gx : gx + k * (barW + 2);
                const top = spec.stacked ? y(acc + v) : y(v);
                const bottom = spec.stacked ? y(acc) : y(0);
                acc += v;
                const h = Math.max(0, bottom - top - (spec.stacked && k > 0 ? 2 : 0));
                const isTop = !spec.stacked || k === spec.series.length - 1;
                const r = isTop ? Math.min(4, barW / 2, h) : 0;
                const path = `M${bx},${bottom}V${top + r}${r ? `Q${bx},${top} ${bx + r},${top}` : ""}H${bx + barW - r}${r ? `Q${bx + barW},${top} ${bx + barW},${top + r}` : ""}V${bottom}Z`;
                return (
                  <path
                    key={s.name}
                    d={path}
                    fill={SLOT[s.slot]}
                    opacity={hover && hover.i !== i ? 0.55 : 1}
                    onPointerEnter={() => setHover({ i, s: k })}
                  />
                );
              })}
              <rect x={pad.l + i * band} y={pad.t} width={band} height={H - pad.t - pad.b} fill="transparent" onPointerEnter={() => setHover({ i, s: -1 })} />
              <text x={gx + groupW / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--muted)">
                {l}
              </text>
            </g>
          );
        })}
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute top-1 z-10 min-w-36 rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-md"
          style={{ left: `${Math.min(68, Math.max(2, ((pad.l + hover.i * band) / W) * 100 - 6))}%` }}
          dir={lang === "ar" ? "rtl" : "ltr"}
        >
          <div className="mb-1 font-semibold">{spec.labels[hover.i]}</div>
          {spec.series.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="inline-block h-2 w-2 rounded-sm" style={{ background: SLOT[s.slot] }} />
                {s.name}
              </span>
              <span className="num font-semibold">{fmt(s.values[hover.i], lang)}</span>
            </div>
          ))}
          {spec.stacked && (
            <div className="mt-1 flex justify-between border-t border-line pt-1">
              <span className="text-muted">{lang === "ar" ? "الإجمالي" : "Total"}</span>
              <span className="num font-semibold">{fmt(totals[hover.i], lang)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Tiny trend line for KPI tiles. */
export function Sparkline({ values, refValue, slot = 1 }: { values: number[]; refValue?: number; slot?: number }) {
  const W = 120;
  const H = 34;
  const all = refValue !== undefined ? [...values, refValue] : values;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const x = (i: number) => 2 + (i * (W - 4)) / (values.length - 1);
  const y = (v: number) => 3 + (1 - (v - lo) / (hi - lo || 1)) * (H - 6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden style={{ direction: "ltr" }}>
      {refValue !== undefined && <line x1={0} x2={W} y1={y(refValue)} y2={y(refValue)} stroke="var(--ink)" strokeDasharray="3 3" opacity={0.35} />}
      <path d={values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("")} fill="none" stroke={SLOT[slot]} strokeWidth={2} strokeLinecap="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={2.8} fill={SLOT[slot]} />
    </svg>
  );
}
