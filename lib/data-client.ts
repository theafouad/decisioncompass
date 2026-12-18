"use client";

/** Client helpers for the dataset API: admin token, shared dataset list store, streamed upload. */
import { useSyncExternalStore } from "react";
import type { CatalogItem, Dataset, DatasetMeta } from "./datasets/types";

const TOKEN_KEY = "dc.adminToken";
const token = () => (typeof window === "undefined" ? "" : (localStorage.getItem(TOKEN_KEY) ?? ""));

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function call<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (token()) headers.set("x-admin-token", token());
  const res = await fetch(path, { ...init, headers, cache: "no-store" });
  if (res.status === 401 && retry) {
    const t = window.prompt(document.documentElement.lang === "en" ? "Admin token" : "رمز المسؤول");
    if (t) {
      localStorage.setItem(TOKEN_KEY, t.trim());
      return call<T>(path, init, false);
    }
  }
  const body = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) throw new ApiError(body.message ?? `HTTP ${res.status}`, res.status);
  return body;
}

type State = { items: DatasetMeta[]; loaded: boolean; catalog: CatalogItem[]; serverFolder: boolean };
let state: State = { items: [], loaded: false, catalog: [], serverFolder: false };
const ls = new Set<() => void>();
const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  ls.forEach((l) => l());
};
let poll: ReturnType<typeof setInterval> | null = null;

export async function reloadDatasets() {
  const [{ datasets }, cat] = await Promise.all([
    call<{ datasets: DatasetMeta[] }>("/api/datasets"),
    state.catalog.length ? Promise.resolve(null) : call<{ catalog: CatalogItem[]; serverFolder: boolean }>("/api/datasets/catalog"),
  ]);
  emit({ items: datasets, loaded: true, ...(cat ? { catalog: cat.catalog, serverFolder: cat.serverFolder } : {}) });
}

function subscribe(l: () => void) {
  ls.add(l);
  if (!poll) {
    void reloadDatasets().catch(() => emit({ loaded: true }));
    poll = setInterval(() => void reloadDatasets().catch(() => {}), 30_000); // picks up background auto-imports
  }
  return () => {
    ls.delete(l);
    if (!ls.size && poll) {
      clearInterval(poll);
      poll = null;
    }
  };
}
const EMPTY: State = { items: [], loaded: false, catalog: [], serverFolder: false };
export const useDatasets = () => useSyncExternalStore(subscribe, () => state, () => EMPTY);

export async function importJson(body: Record<string, unknown>) {
  const r = await call<{ dataset: DatasetMeta }>("/api/datasets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  await reloadDatasets();
  return r.dataset;
}
export async function refreshOne(id: string) {
  await call(`/api/datasets/${id}/refresh`, { method: "POST" });
  await reloadDatasets();
}
export async function removeOne(id: string) {
  await call(`/api/datasets/${id}`, { method: "DELETE" });
  await reloadDatasets();
}

const detail = new Map<string, Promise<Dataset>>();
export function loadDataset(id: string, fresh = false) {
  if (fresh || !detail.has(id)) detail.set(id, call<{ dataset: Dataset }>(`/api/datasets/${id}`).then((r) => r.dataset));
  return detail.get(id)!;
}

/** Streams the raw file as the request body, reporting progress (0–1). */
export function uploadFile(file: File, onProgress: (p: number) => void, retry = true): Promise<DatasetMeta> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/datasets/upload?file=${encodeURIComponent(file.name)}`);
    if (token()) xhr.setRequestHeader("x-admin-token", token());
    xhr.setRequestHeader("content-type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let body: { dataset?: DatasetMeta; message?: string } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 401 && retry) {
        const t = window.prompt(document.documentElement.lang === "en" ? "Admin token" : "رمز المسؤول");
        if (t) {
          localStorage.setItem(TOKEN_KEY, t.trim());
          return uploadFile(file, onProgress, false).then(resolve, reject);
        }
      }
      if (xhr.status >= 200 && xhr.status < 300 && body.dataset) {
        void reloadDatasets();
        resolve(body.dataset);
      } else reject(new ApiError(body.message ?? `HTTP ${xhr.status}`, xhr.status));
    };
    xhr.onerror = () => reject(new ApiError("Network error", 0));
    xhr.send(file);
  });
}
