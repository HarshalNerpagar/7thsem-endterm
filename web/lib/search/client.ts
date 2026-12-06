"use client";

// Lazy loader for the ⌘K index. Nothing is fetched until the palette first opens;
// each subject's JSON is fetched once and kept for the session.

import { prepareDoc, type PreparedDoc } from "./rank.ts";
import type { SearchIndexFile, SearchManifest } from "./types.ts";

export interface LoadedIndex {
  file: SearchIndexFile;
  docs: PreparedDoc[];
}

const BASE = "/search";
const cache = new Map<string, Promise<LoadedIndex>>();
let manifest: Promise<SearchManifest> | null = null;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "force-cache" });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return (await res.json()) as T;
}

export function loadManifest(): Promise<SearchManifest> {
  manifest ??= getJson<SearchManifest>(`${BASE}/manifest.json`).catch((error: unknown) => {
    manifest = null;
    throw error;
  });
  return manifest;
}

export function loadIndex(subject: string): Promise<LoadedIndex> {
  let pending = cache.get(subject);
  if (!pending) {
    pending = getJson<SearchIndexFile>(`${BASE}/${encodeURIComponent(subject)}.json`).then((file) => {
      const order = new Map(file.order.map((b, i) => [b, i]));
      const docs = file.docs.map((d) =>
        prepareDoc({ ...d, id: d.href, subject: file.subject, keywords: d.keywords ?? [] }, order.get(d.block) ?? file.order.length),
      );
      return { file, docs };
    });
    pending.catch(() => cache.delete(subject));
    cache.set(subject, pending);
  }
  return pending;
}

/** The current subject first, then every other subject in the manifest. */
export async function loadAll(current: string | null): Promise<LoadedIndex[]> {
  const m = await loadManifest();
  const ids = m.subjects.map((s) => s.id).sort((a, b) => Number(b === current) - Number(a === current));
  return Promise.all(ids.map(loadIndex));
}
