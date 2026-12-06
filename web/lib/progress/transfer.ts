"use client";

// Export/import of every progress key (v1 and v2 share them). Values are copied
// as raw strings so nothing is re-encoded. Use this to move progress between
// origins (file:// or another port has its own localStorage).

import { isProgressKey } from "./keys";
import { listKeys } from "./storage";
import { useProgress } from "./store";

export interface ProgressExport {
  app: "study-hub";
  version: 1;
  exportedAt: string;
  origin: string;
  data: Record<string, string>;
}

export function exportProgress(): ProgressExport {
  const data: Record<string, string> = {};
  for (const key of listKeys(isProgressKey)) {
    let raw: string | null = null;
    try { raw = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key); } catch { /* ignore */ }
    if (raw !== null) data[key] = raw;
  }
  return { app: "study-hub", version: 1, exportedAt: new Date().toISOString(), origin: window.location.origin, data };
}

/** Trigger a JSON download of exportProgress(). */
export function downloadProgress(filename = `study-progress-${new Date().toISOString().slice(0, 10)}.json`): void {
  const blob = new Blob([JSON.stringify(exportProgress(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

export interface ImportResult { written: number; skipped: string[] }

/**
 * Write the keys from an export. Unknown keys are skipped. With `replace`, progress
 * keys absent from the file are removed first. The store re-hydrates afterwards.
 */
export function importProgress(input: string | ProgressExport, { replace = false } = {}): ImportResult {
  const parsed = (typeof input === "string" ? JSON.parse(input) : input) as Partial<ProgressExport>;
  if (parsed?.app !== "study-hub" || parsed.version !== 1 || typeof parsed.data !== "object" || !parsed.data) {
    throw new Error("Not a study-hub progress export (version 1).");
  }
  if (replace) {
    for (const key of listKeys(isProgressKey)) {
      try { window.localStorage.removeItem(key); window.sessionStorage.removeItem(key); } catch { /* ignore */ }
    }
  }
  let written = 0;
  const skipped: string[] = [];
  for (const [key, raw] of Object.entries(parsed.data)) {
    if (!isProgressKey(key) || typeof raw !== "string") { skipped.push(key); continue; }
    try { window.localStorage.setItem(key, raw); written++; } catch { skipped.push(key); }
  }
  useProgress.getState().reloadKey(null);
  return { written, skipped };
}
