"use client";

import type { Report } from "./types";

const KEY = "compass.reports.v1";

export function loadReports(): Report[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Report[];
  } catch {
    return [];
  }
}

export function saveReport(r: Report) {
  try {
    const all = loadReports().filter((x) => x.id !== r.id);
    all.unshift({ ...r, updatedAt: new Date().toISOString() });
    localStorage.setItem(KEY, JSON.stringify(all.slice(0, 50)));
  } catch {
    /* storage unavailable — keep in memory */
  }
}

export function getReport(id: string) {
  return loadReports().find((r) => r.id === id) ?? null;
}

export function deleteReport(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadReports().filter((r) => r.id !== id)));
  } catch {
    /* ignore */
  }
}
