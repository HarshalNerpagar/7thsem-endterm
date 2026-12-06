// Ranking for the ⌘K palette (research/ux-v2/learning-ux.md §2). Our own scorer over
// the prebuilt index rather than cmdk's filter (`shouldFilter={false}`):
//   exact title +100, title prefix +60, every token whole-word in title +40,
//   keyword match +35, body match +10; then × kind weight, × 1.5 for the current
//   subject, +15 for a weak topic; ties by Best order block position.
// Token AND match, prefix on the last token, no fuzzy matching.

import { normalize, tokenize } from "./normalize.ts";
import type { SearchDoc, SearchKind } from "./types.ts";

export type Scope = "all" | "actions" | "quiz" | "paper";

export interface Query {
  raw: string;
  norm: string;
  tokens: string[];
  scope: Scope;
}

/** `>` restricts to actions, `?` to practice questions, `#` to past papers. */
export function parseQuery(raw: string): Query {
  const trimmed = raw.trimStart();
  const scope: Scope = trimmed.startsWith(">") ? "actions" : trimmed.startsWith("?") ? "quiz" : trimmed.startsWith("#") ? "paper" : "all";
  const text = scope === "all" ? trimmed : trimmed.slice(1);
  const norm = normalize(text);
  return { raw, norm, tokens: norm ? norm.split(" ") : [], scope };
}

export interface Fields {
  titleN: string;
  titleT: string[];
  kwT: string[];
  bodyT: string[];
}

export function prepareFields(title: string, keywords: string[] = [], body = ""): Fields {
  const titleN = normalize(title);
  return {
    titleN,
    titleT: titleN ? titleN.split(" ") : [],
    kwT: keywords.flatMap((k) => tokenize(k)),
    bodyT: [...new Set(tokenize(body))],
  };
}

function has(list: string[], token: string, prefix: boolean): boolean {
  for (const x of list) if (x === token || (prefix && x.startsWith(token))) return true;
  return false;
}

/** Text score before weights; 0 when some token does not match anywhere. */
export function textScore(f: Fields, q: Query): number {
  const n = q.tokens.length;
  if (!n) return 0;
  let titleHits = 0;
  let kw = false;
  let body = false;
  for (let i = 0; i < n; i++) {
    const t = q.tokens[i]!;
    const prefix = i === n - 1;
    const inTitle = has(f.titleT, t, prefix);
    const inKw = !inTitle && has(f.kwT, t, prefix);
    const inBody = !inTitle && !inKw && has(f.bodyT, t, prefix);
    if (!inTitle && !inKw && !inBody) return 0;
    if (inTitle) titleHits++;
    if (inKw) kw = true;
    if (inBody) body = true;
  }
  let score = 0;
  if (f.titleN === q.norm) score += 100;
  else if (f.titleN.startsWith(q.norm)) score += 60;
  score += titleHits === n ? 40 : (20 * titleHits) / n;
  if (kw) score += 35;
  if (body) score += 10;
  // Several tokens next to each other in the title ("ε-closure", "subset construction").
  if (n > 1 && (` ${f.titleN}`).includes(` ${q.norm}`)) score += 30;
  return score;
}

/** True when every query token is in the title (the last as a prefix): a "strong" hit. */
export function titleCovers(f: Fields, q: Query): boolean {
  const n = q.tokens.length;
  return n > 0 && q.tokens.every((t, i) => has(f.titleT, t, i === n - 1));
}

export const KIND_WEIGHT: Record<SearchKind, number> = { topic: 1.3, heading: 1.2, paper: 1.1, step: 1.0, quiz: 0.9 };

export interface PreparedDoc extends Fields {
  doc: SearchDoc;
  /** Position of the doc's block in Best order (lower first). */
  order: number;
}

export function prepareDoc(doc: SearchDoc, order: number): PreparedDoc {
  return {
    doc, order,
    ...prepareFields(doc.title, doc.keywords, `${doc.snippet} ${doc.text ?? ""} ${doc.path.join(" ")}`),
  };
}

export interface RankContext {
  currentSubject: string | null;
  /** Lower-cased weak topic names for the boost. */
  weak: Set<string>;
}

export interface Hit {
  doc: SearchDoc;
  score: number;
  order: number;
  /** Every token matched in the title. */
  strong: boolean;
  /** The whole query appears as a phrase in the title. The palette selects the first such row. */
  phrase: boolean;
}

/** The normalised query appears as a contiguous phrase in the title. */
export function titlePhrase(f: Fields, q: Query): boolean {
  return q.tokens.length > 0 && (` ${f.titleN}`).includes(` ${q.norm}`);
}

export function scoreDoc(p: PreparedDoc, q: Query, ctx: RankContext): number {
  const base = textScore(p, q);
  if (!base) return 0;
  let score = base * KIND_WEIGHT[p.doc.kind];
  if (ctx.currentSubject && p.doc.subject === ctx.currentSubject) score *= 1.5;
  const topic = (p.doc.topic ?? (p.doc.kind === "topic" ? p.doc.title : "")).toLowerCase();
  if (topic && ctx.weak.has(topic)) score += 15;
  return score;
}

export const compareHits = (a: Hit, b: Hit) =>
  b.score - a.score || a.order - b.order || a.doc.title.length - b.doc.title.length;

export const GROUP_LIMIT = 6;

/** Ranked hits per kind, at most `limit` each. */
export function search(docs: PreparedDoc[], q: Query, ctx: RankContext, limit = GROUP_LIMIT): Record<SearchKind, Hit[]> {
  const out: Record<SearchKind, Hit[]> = { topic: [], heading: [], step: [], quiz: [], paper: [] };
  if (!q.tokens.length || q.scope === "actions") return out;
  for (const p of docs) {
    if (q.scope === "quiz" && p.doc.kind !== "quiz") continue;
    if (q.scope === "paper" && p.doc.kind !== "paper") continue;
    const score = scoreDoc(p, q, ctx);
    if (score > 0) out[p.doc.kind].push({ doc: p.doc, score, order: p.order, strong: titleCovers(p, q), phrase: titlePhrase(p, q) });
  }
  for (const kind of Object.keys(out) as SearchKind[]) out[kind] = out[kind].sort(compareHits).slice(0, limit);
  return out;
}

// ------------------------------------------------------------------ highlighting

export interface Segment { text: string; mark: boolean }

/** Split `text` into marked/unmarked runs: a word is marked when it starts with a query token. */
export function highlight(text: string, tokens: string[]): Segment[] {
  if (!tokens.length || !text) return [{ text, mark: false }];
  const parts = text.split(/([\p{L}\p{N}]+)/u);
  const out: Segment[] = [];
  for (const part of parts) {
    if (!part) continue;
    const n = /[\p{L}\p{N}]/u.test(part) ? normalize(part) : "";
    const mark = Boolean(n) && n.split(" ").some((w) => tokens.some((t) => w.startsWith(t)));
    const last = out.at(-1);
    if (last && last.mark === mark) last.text += part;
    else out.push({ text: part, mark });
  }
  return out;
}

/** The snippet to show: the stored one, or a window of `text` around the first body match. */
export function snippetFor(doc: SearchDoc, tokens: string[]): string {
  if (!tokens.length || !doc.text) return doc.snippet;
  const marked = (t: string) => highlight(t, tokens).some((s) => s.mark);
  if (marked(doc.snippet) || (doc.snippet && marked(doc.title))) return doc.snippet;
  const segs = highlight(doc.text, tokens);
  let pos = 0;
  for (const s of segs) { if (s.mark) break; pos += s.text.length; }
  if (pos >= doc.text.length) return doc.snippet;
  const start = Math.max(0, doc.text.lastIndexOf(" ", Math.max(0, pos - 40)) + 1);
  const slice = doc.text.slice(start, start + 140);
  return `${start > 0 ? "…" : ""}${slice}${start + 140 < doc.text.length ? "…" : ""}`;
}

// ------------------------------------------------------------------ "did you mean"

function trigrams(s: string): Set<string> {
  const t = `  ${s} `;
  const out = new Set<string>();
  for (let i = 0; i < t.length - 2; i++) out.add(t.slice(i, i + 3));
  return out;
}

/** Closest title by trigram overlap (Dice coefficient), or null below `min`. */
export function closest<T>(query: string, items: T[], title: (item: T) => string, min = 0.2): T | null {
  const q = trigrams(normalize(query));
  let best: T | null = null;
  let bestScore = min;
  for (const item of items) {
    const words = normalize(title(item)).split(" ");
    // Compare against the whole title and against each word, keep the better.
    const candidates = [words.join(" "), ...words];
    for (const c of candidates) {
      const t = trigrams(c);
      let common = 0;
      for (const g of q) if (t.has(g)) common++;
      const score = (2 * common) / (q.size + t.size);
      if (score > bestScore) { bestScore = score; best = item; }
    }
  }
  return best;
}
