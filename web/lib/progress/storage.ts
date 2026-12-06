// Port of read/store from assets/course-topic.js: read sessionStorage then
// localStorage; write localStorage and fall back to sessionStorage. Values are
// JSON, except `study:theme` (raw string, see next-themes) and film-time, which
// v1 writes as String(seconds) — that is still valid JSON for a number.
// Client-only: every function is a no-op on the server.

const hasWindow = () => typeof window !== "undefined";

export function read<T = unknown>(key: string): T | null {
  if (!hasWindow()) return null;
  for (const area of ["sessionStorage", "localStorage"] as const) {
    try {
      const raw = window[area].getItem(key);
      if (raw === null) continue;
      const value = JSON.parse(raw) as T | null;
      if (value !== null) return value;
    } catch {
      /* unavailable storage or bad JSON: try the next area */
    }
  }
  return null;
}

export function store(key: string, value: unknown): boolean {
  if (!hasWindow()) return false;
  const encoded = JSON.stringify(value);
  try {
    window.localStorage.setItem(key, encoded);
    try { window.sessionStorage.removeItem(key); } catch { /* ignore */ }
  } catch {
    try { window.sessionStorage.setItem(key, encoded); } catch { return false; }
  }
  return true;
}

export function remove(key: string): void {
  if (!hasWindow()) return;
  try { window.localStorage.removeItem(key); } catch { /* ignore */ }
  try { window.sessionStorage.removeItem(key); } catch { /* ignore */ }
}

/** Raw string access, for `study:theme` and film-time. */
export function readRaw(key: string): string | null {
  if (!hasWindow()) return null;
  try { return window.localStorage.getItem(key); } catch { return null; }
}

export function storeRaw(key: string, value: string): boolean {
  if (!hasWindow()) return false;
  try { window.localStorage.setItem(key, value); return true; } catch { return false; }
}

/** All keys in localStorage (and sessionStorage fallbacks) matching a predicate. */
export function listKeys(match: (key: string) => boolean): string[] {
  if (!hasWindow()) return [];
  const keys = new Set<string>();
  for (const area of ["localStorage", "sessionStorage"] as const) {
    try {
      const s = window[area];
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k !== null && match(k)) keys.add(k);
      }
    } catch { /* ignore */ }
  }
  return [...keys].sort();
}
