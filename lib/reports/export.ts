import { sourceById } from "../data/sources";
import type { Block, Report } from "./types";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function blockMd(b: Block): string {
  switch (b.type) {
    case "p":
      return b.text;
    case "callout":
      return `> ${b.text}`;
    case "bullets":
      return b.items.map((x) => `- ${x}`).join("\n");
    case "table":
      return [
        b.caption ? `*${b.caption}*\n` : "",
        `| ${b.head.join(" | ")} |`,
        `| ${b.head.map(() => "---").join(" | ")} |`,
        ...b.rows.map((r) => `| ${r.join(" | ")} |`),
      ].join("\n");
    case "chart":
      return [
        `*${b.chart.title} (${b.chart.unit})*\n`,
        `| | ${b.chart.series.map((s) => s.name).join(" | ")} |`,
        `| --- | ${b.chart.series.map(() => "---").join(" | ")} |`,
        ...b.chart.labels.map((l, i) => `| ${l} | ${b.chart.series.map((s) => s.values[i].toFixed(2)).join(" | ")} |`),
      ].join("\n");
  }
}

export function reportToMarkdown(r: Report) {
  const L = r.lang;
  const out: string[] = [`# ${r.title}`, `_${r.subtitle}_`, ""];
  for (const s of r.sections) {
    out.push(`## ${s.title}`, "");
    for (const b of s.blocks) out.push(blockMd(b), "");
    for (const n of s.notes) out.push(`> 📝 ${L === "ar" ? "ملاحظة" : "Note"}: ${n.text}`, "");
    if (s.cites.length)
      out.push(
        `${L === "ar" ? "المصادر" : "Sources"}: ${s.cites
          .map((c) => `${sourceById(c.source)?.title[L] ?? c.source}${c.page ? ` (${L === "ar" ? "ص" : "p."}${c.page})` : ""}`)
          .join("؛ ")}`,
        "",
      );
  }
  return out.join("\n");
}

function blockHtml(b: Block): string {
  switch (b.type) {
    case "p":
      return `<p>${esc(b.text)}</p>`;
    case "callout":
      return `<p style="background:#f3f6f8;border-inline-start:4px solid #0e4d5c;padding:8px 12px">${esc(b.text)}</p>`;
    case "bullets":
      return `<ul>${b.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    case "table":
      return `${b.caption ? `<p><i>${esc(b.caption)}</i></p>` : ""}<table border="1" cellpadding="6" style="border-collapse:collapse;width:100%"><tr>${b.head
        .map((h) => `<th style="background:#eef2f5">${esc(h)}</th>`)
        .join("")}</tr>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
    case "chart":
      return `<p><i>${esc(b.chart.title)} (${esc(b.chart.unit)})</i></p><table border="1" cellpadding="4" style="border-collapse:collapse"><tr><th></th>${b.chart.series
        .map((s) => `<th>${esc(s.name)}</th>`)
        .join("")}</tr>${b.chart.labels
        .map((l, i) => `<tr><td>${esc(l)}</td>${b.chart.series.map((s) => `<td>${s.values[i].toFixed(2)}</td>`).join("")}</tr>`)
        .join("")}</table>`;
  }
}

export function reportToWordHtml(r: Report) {
  const dir = r.lang === "ar" ? "rtl" : "ltr";
  const body = r.sections
    .map(
      (s) =>
        `<h2>${esc(s.title)}</h2>${s.blocks.map(blockHtml).join("")}${s.notes
          .map((n) => `<p style="background:#fff7d6;padding:6px 10px">📝 ${esc(n.text)}</p>`)
          .join("")}${
          s.cites.length
            ? `<p style="color:#666;font-size:10pt">${r.lang === "ar" ? "المصادر" : "Sources"}: ${s.cites
                .map((c) => esc(`${sourceById(c.source)?.title[r.lang] ?? c.source}${c.page ? ` (${r.lang === "ar" ? "ص" : "p."}${c.page})` : ""}`))
                .join(" ؛ ")}</p>`
            : ""
        }`,
    )
    .join("");
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(
    r.title,
  )}</title><style>body{font-family:'Simplified Arabic','Arial';direction:${dir};font-size:13pt;line-height:1.7}h1{color:#0e4d5c}h2{color:#0e4d5c;border-bottom:1px solid #ccc}</style></head><body dir="${dir}"><h1>${esc(
    r.title,
  )}</h1><p><i>${esc(r.subtitle)}</i></p>${body}</body></html>`;
}

export function download(name: string, content: string, type: string) {
  const blob = new Blob(["﻿" + content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
