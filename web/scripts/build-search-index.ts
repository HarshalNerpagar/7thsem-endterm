// Writes the ⌘K search index: public/search/<subject>.json and manifest.json.
// Run with `npm run search` (Node type stripping). Runs before `next build`.
// See lib/search/build.ts for what is indexed and research/ux-v2/learning-ux.md §2.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

import { loadSubjectIds } from "../lib/content/load.ts";
import { buildSubjectIndex } from "../lib/search/build.ts";
import type { SearchManifest } from "../lib/search/types.ts";

const outDir = path.join(import.meta.dirname, "..", "public", "search");
fs.mkdirSync(outDir, { recursive: true });

const manifest: SearchManifest = { version: 1, subjects: [] };
for (const id of loadSubjectIds()) {
  const index = buildSubjectIndex(id);
  const json = JSON.stringify(index);
  fs.writeFileSync(path.join(outDir, `${id}.json`), json);
  const bytes = Buffer.byteLength(json);
  const gz = zlib.gzipSync(json).length;
  manifest.subjects.push({ id, title: index.title, short: index.short, docs: index.docs.length, bytes });
  const counts = index.docs.reduce<Record<string, number>>((m, d) => ((m[d.kind] = (m[d.kind] ?? 0) + 1), m), {});
  console.log(`search: ${id} ${index.docs.length} entries (${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(", ")}), ${(bytes / 1024).toFixed(0)} KB raw, ${(gz / 1024).toFixed(0)} KB gzip`);
}
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest));
