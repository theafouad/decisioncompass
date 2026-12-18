/**
 * Safe fetching of remote data for import.
 *  - Accepts http(s) plus cloud shorthands: s3://bucket/key, gs://bucket/object, and share links from
 *    Google Sheets, Google Drive, Dropbox, OneDrive and GitHub, rewritten to direct-download URLs.
 *  - Blocks private, loopback and link-local addresses (SSRF), re-checking every redirect hop,
 *    unless ALLOW_PRIVATE_IMPORTS=1 (for on-premise data servers on the internal network).
 */
import { lookup } from "dns/promises";
import net from "net";

export function normaliseUrl(input: string): string {
  const s = input.trim();
  let m = s.match(/^s3:\/\/([^/]+)\/(.+)$/i);
  if (m) return `https://${m[1]}.s3.amazonaws.com/${m[2]}`;
  m = s.match(/^gs:\/\/([^/]+)\/(.+)$/i);
  if (m) return `https://storage.googleapis.com/${m[1]}/${m[2]}`;
  m = s.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)(?:\/[^#?]*)?(?:[?#].*?gid=(\d+))?/);
  if (m) return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${m[2] ? `&gid=${m[2]}` : ""}`;
  m = s.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (m) return `https://drive.google.com/uc?export=download&id=${m[1]}`;
  if (/^https:\/\/(www\.)?dropbox\.com\//.test(s)) return s.replace(/([?&])dl=0/, "$1dl=1").replace(/^(?!.*[?&]dl=1).*/, (u) => u + (u.includes("?") ? "&" : "?") + "dl=1");
  m = s.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/(.+)$/);
  if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}`;
  if (/^https:\/\/1drv\.ms\//.test(s) || /onedrive\.live\.com/.test(s)) return s.includes("download=1") ? s : s + (s.includes("?") ? "&" : "?") + "download=1";
  return s;
}

export function isPrivate(ip: string) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivate(v.slice(7));
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}

async function assertPublic(url: URL) {
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only http(s) addresses can be imported");
  if (process.env.ALLOW_PRIVATE_IMPORTS === "1") return;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host)
    ? [{ address: host }]
    : await lookup(host, { all: true }).catch(() => {
        throw new Error(`Could not find the server "${host}". Check the link and the server's internet access.`);
      });
  if (!addrs.length || addrs.some((a) => isPrivate(a.address))) throw new Error("This address points to a private network. Set ALLOW_PRIVATE_IMPORTS=1 to allow on-premise sources.");
}

export type Fetched = { body: ReadableStream<Uint8Array>; contentType: string; finalUrl: string; length: number | null };

export async function fetchForImport(input: string, timeoutMs = 120_000): Promise<Fetched> {
  let url = new URL(normaliseUrl(input));
  const signal = AbortSignal.timeout(timeoutMs);
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { redirect: "manual", signal, cache: "no-store", headers: { "user-agent": "DecisionCompass/1.0 (data import)", accept: "text/csv,application/json,text/plain,*/*" } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`The source answered HTTP ${res.status}`);
    const len = Number(res.headers.get("content-length"));
    return { body: res.body, contentType: res.headers.get("content-type") ?? "", finalUrl: url.toString(), length: Number.isFinite(len) && len > 0 ? len : null };
  }
  throw new Error("Too many redirects");
}
