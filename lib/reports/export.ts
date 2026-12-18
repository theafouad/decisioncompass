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

const NAVY = "#0b2346";
const GOLD = "#c49a3a";
const GOLD_INK = "#8a6417";

function blockHtml(b: Block, label?: string): string {
  const cap = (t: string) => `<p class="cap">${label ? `<span style="color:${GOLD_INK}">${esc(label)}</span> — ` : ""}${esc(t)}</p>`;
  switch (b.type) {
    case "p":
      return `<p>${esc(b.text)}</p>`;
    case "callout":
      return `<table class="callout" width="100%" cellpadding="10"><tr><td>${esc(b.text)}</td></tr></table>`;
    case "bullets":
      return `<ul>${b.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    case "table":
      return `${cap(b.caption ?? "")}<table class="data" width="100%" cellpadding="6"><tr>${b.head
        .map((h) => `<th>${esc(h)}</th>`)
        .join("")}</tr>${b.rows.map((r) => `<tr>${r.map((c, j) => `<td${j === 0 ? ' class="first"' : ""}>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
    case "chart":
      return `${cap(`${b.chart.title}${b.chart.unit ? ` (${b.chart.unit})` : ""}`)}<table class="data" cellpadding="5"><tr><th></th>${b.chart.series
        .map((s) => `<th>${esc(s.name)}</th>`)
        .join("")}</tr>${b.chart.labels
        .map((l, i) => `<tr><td class="first">${esc(l)}</td>${b.chart.series.map((s) => `<td>${s.values[i].toFixed(2)}</td>`).join("")}</tr>`)
        .join("")}</table>`;
  }
}

/** Word export laid out like the on-screen document: masthead, metadata, numbered sections, references. */
export function reportToWordHtml(r: Report) {
  const ar = r.lang === "ar";
  const dir = ar ? "rtl" : "ltr";
  const A = (a: string, e: string) => (ar ? a : e);
  const date = new Intl.DateTimeFormat(ar ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(r.updatedAt));

  const refs: { source: string; pages: string[] }[] = [];
  for (const s of r.sections)
    for (const c of s.cites) {
      if (!c) continue;
      let x = refs.find((y) => y.source === c.source);
      if (!x) refs.push((x = { source: c.source, pages: [] }));
      if (c.page && !x.pages.includes(String(c.page))) x.pages.push(String(c.page));
    }
  const refNo = (src: string) => refs.findIndex((x) => x.source === src) + 1;

  let n = 0;
  let fig = 0;
  let tab = 0;
  const body = r.sections
    .map((s) => {
      const summary = s.key === "summary";
      const blocks = s.blocks
        .map((b) => blockHtml(b, b.type === "chart" ? `${A("شكل", "Figure")} ${++fig}` : b.type === "table" ? `${A("جدول", "Table")} ${++tab}` : undefined))
        .join("");
      const notes = s.notes.map((x) => `<p class="note"><b>${A("ملاحظة المراجع", "Reviewer note")}:</b> ${esc(x.text)}</p>`).join("");
      const uniq = s.cites.filter((c, i, a) => c && a.findIndex((y) => y && y.source === c.source && y.page === c.page) === i);
      const src = uniq.length
        ? `<p class="src">${A("المصدر", "Source")}: ${uniq
            .map((c) => esc(`[${refNo(c.source)}] ${sourceById(c.source)?.title[r.lang] ?? c.source}${c.page ? ` · ${A("ص", "p.")}${c.page}` : ""}`))
            .join(" ؛ ")}</p>`
        : "";
      if (summary)
        return `<table class="exec" width="100%" cellpadding="14"><tr><td><h3>${esc(s.title)}</h3>${blocks}</td></tr></table>${notes}${src}`;
      return `<h2><span style="color:${GOLD}">${String(++n).padStart(2, "0")}</span>&nbsp;&nbsp;${esc(s.title)}</h2>${blocks}${notes}${src}`;
    })
    .join("");

  const refList = refs.length
    ? `<h2>${A("المراجع", "References")}</h2><ol>${refs
        .map((x) => {
          const s = sourceById(x.source);
          return `<li>${esc(s?.title[r.lang] ?? x.source)}${s ? ` — ${esc(s.publisher[r.lang])}` : ""}${x.pages.length ? ` · ${A("ص", "pp.")} ${x.pages.join("، ")}` : ""}${
            s?.url ? ` <span style="color:#56637a">(${esc(s.url)})</span>` : ""
          }</li>`;
        })
        .join("")}</ol>`
    : "";

  const css = `
    @page{size:A4;margin:2cm 1.8cm}
    body{font-family:'Simplified Arabic','Sakkal Majalla','Calibri',Arial;direction:${dir};font-size:13pt;line-height:1.8;color:#1c2a40}
    .mast{background:${NAVY};color:#fff;border-bottom:3pt solid ${GOLD}}
    .mast td{color:#fff}
    .eyebrow{color:${GOLD_INK};font-weight:bold;font-size:10pt;margin:18pt 0 4pt}
    h1{color:${NAVY};font-size:22pt;margin:0 0 6pt;line-height:1.4}
    .sub{color:#56637a;margin:0 0 12pt}
    .meta{border:1px solid #e3e8f0;border-collapse:collapse;margin-bottom:16pt}
    .meta td{border:1px solid #e3e8f0;background:#fafbfd;font-size:10pt;padding:6pt 8pt}
    .meta .k{color:#8792a6;display:block}
    h2{color:${NAVY};font-size:15pt;margin:22pt 0 8pt;padding-top:8pt;border-top:1px solid #e3e8f0}
    h3{color:${NAVY};font-size:13pt;margin:0 0 6pt}
    .exec{background:#f4f7fc;border:1px solid #dde5f1;border-${ar ? "right" : "left"}:4pt solid ${GOLD};margin:6pt 0 10pt}
    .callout td{background:#f4f7fc;border-${ar ? "right" : "left"}:3pt solid #17407a;font-size:12pt}
    .cap{font-weight:bold;color:${NAVY};font-size:11pt;margin:14pt 0 4pt}
    table.data{border-collapse:collapse;font-size:11pt;margin-bottom:8pt}
    table.data th{color:${NAVY};background:#f6f8fc;border-top:2pt solid ${NAVY};border-bottom:1pt solid ${NAVY};text-align:${ar ? "right" : "left"}}
    table.data td{border-bottom:1px solid #e3e8f0}
    table.data td.first{font-weight:bold}
    .note{background:#f8f0dc;border-${ar ? "right" : "left"}:3pt solid ${GOLD};padding:6pt 10pt;font-size:11.5pt}
    .src{color:#8792a6;font-size:9.5pt;border-top:1px dashed #e3e8f0;padding-top:4pt}
    .foot{color:#8792a6;font-size:9pt;border-top:1px solid #e3e8f0;margin-top:24pt;padding-top:6pt}
    li{margin-bottom:3pt}`;

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(r.title)}</title><style>${css}</style></head><body dir="${dir}">
<table class="mast" width="100%" cellpadding="12"><tr><td><b style="font-size:14pt">${A("وزارة المالية", "Ministry of Finance")}</b><br><span style="font-size:10pt">${A(
    "جمهورية مصر العربية",
    "Arab Republic of Egypt",
  )}</span></td><td align="${ar ? "left" : "right"}"><b style="color:#dcb55a;font-size:10.5pt">${A("بوصلة القرار", "Decision Compass")}</b><br><span style="font-size:9pt">REF DC-${esc(
    r.id.slice(-6).toUpperCase(),
  )}</span></td></tr></table>
<p class="eyebrow">${r.template === "custom" ? A("إحاطة مخصصة", "Custom brief") : A("تقرير تحليلي", "Analytical report")}</p>
<h1>${esc(r.title)}</h1><p class="sub">${esc(r.subtitle)}</p>
<table class="meta" width="100%"><tr><td><span class="k">${A("تاريخ الإصدار", "Issued")}</span>${esc(date)}</td><td><span class="k">${A("الحالة", "Status")}</span>${A(
    "مسودة للمراجعة",
    "Draft for review",
  )}</td><td><span class="k">${A("الأقسام", "Sections")}</span>${r.sections.length}</td><td><span class="k">${A("المراجع", "References")}</span>${refs.length}</td></tr></table>
${body}${refList}
<p class="foot">${A(
    "أُعدت هذه المسودة آلياً بواسطة بوصلة القرار من وثائق الوزارة وبيانات الأسواق المذكورة في المراجع، وتخضع للمراجعة قبل الاعتماد.",
    "Auto-drafted by Decision Compass from the ministry documents and market data listed in the references; subject to review before adoption.",
  )}</p></body></html>`;
}

export function download(name: string, content: string, type: string) {
  const blob = new Blob(["﻿" + content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[\\/:*?"<>|]+/g, " ").trim();
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
