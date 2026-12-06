// Pure scoring functions ported from assets/hub.js (the v1 study hub), so v2's
// dashboard numbers, weak topics, "sure but wrong" flags and question picks match
// v1 for the same localStorage. Ported line for line; the only changes are that
// hub.js's globals (state(), legacy(), questions(), NOTES, Math.random, the hash
// links) are passed in as arguments. lib/analytics.test.ts runs hub.js's own code
// against these functions over every quiz bank.
//
// No React, no storage, no Next imports: safe on the server, the client and in
// `node --test`. Relative imports carry `.ts` for Node's type stripping.

import { slugify } from "./slugify.ts";

// ------------------------------------------------------------------ inputs
// Structural types, so both lib/content's Subject and the client ProgressCatalog fit.

export interface AnalyticsLesson { legacy?: string }
export interface AnalyticsBlock {
  id: string;
  slug: string;
  title: string;
  priority: "top" | "high" | "core";
  evidence?: string;
  topics: string[];
  lessons: AnalyticsLesson[];
}
export interface AnalyticsSubject<B extends AnalyticsBlock = AnalyticsBlock> {
  id: string;
  quizPrefix: string;
  blocks: B[];
  recommendedOrder?: { block: string }[];
}
export interface AnalyticsQuestion { id: string; block: string; topic: string }
export interface AnalyticsAnswer { first: boolean; conf: "sure" | "guess" | null }
export interface AnalyticsHub { read: Record<string, number>; answers: Record<string, AnalyticsAnswer | undefined> }
export interface AnalyticsLegacy { completed?: Record<string, boolean> }

export type TopicStatus = "ok" | "weak" | "read" | "none";

export interface TopicRow<B extends AnalyticsBlock = AnalyticsBlock> {
  block: B;
  topic: string;
  /** questions on this topic */
  total: number;
  /** questions answered at least once */
  tried: number;
  /** answered right on the first try (latest attempt) */
  right: number;
  /** wrong while marked "sure" */
  confidentWrong: number;
  /** block notes read, or one of its lessons completed */
  read: boolean;
  /** right / tried, or null when untried */
  acc: number | null;
  status: TopicStatus;
}

// ------------------------------------------------------------------ helpers

/** hub.js `pct`. */
export const pct = (n: number, d: number): number => (d ? Math.round((100 * n) / d) : 0);

/** hub.js `shuffle` with an injectable random source. Shuffles in place. */
export function shuffle<T>(a: T[], random: () => number = Math.random): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** hub.js `questions`: the bank entries of this subject (id prefix). */
export function subjectQuestions<Q extends AnalyticsQuestion>(subject: AnalyticsSubject, bank: readonly Q[]): Q[] {
  return bank.filter((q) => q.id.startsWith(subject.quizPrefix + "-"));
}

/** `topic-<block>-<slug>`: the practice scope for one topic (hub.js notes links). */
export function topicScope(blockId: string, topic: string): string {
  return `topic-${blockId}-${slugify(topic)}`;
}

// ------------------------------------------------------------------ analytics

/** hub.js `topicStats`: one row per (block, topic) listed in subject.js. */
export function topicStats<B extends AnalyticsBlock>(
  subject: AnalyticsSubject<B>, bank: readonly AnalyticsQuestion[], st: AnalyticsHub, lg: AnalyticsLegacy,
): TopicRow<B>[] {
  const qs = subjectQuestions(subject, bank);
  const map = new Map<string, TopicRow<B>>();
  for (const b of subject.blocks) {
    for (const t of b.topics) {
      map.set(b.id + "|" + t, { block: b, topic: t, total: 0, tried: 0, right: 0, confidentWrong: 0, read: false, acc: null, status: "none" });
    }
  }
  for (const q of qs) {
    const k = q.block + "|" + q.topic;
    const row = map.get(k);
    if (!row) continue;
    row.total++;
    const a = st.answers[q.id];
    if (a) { row.tried++; if (a.first) row.right++; else if (a.conf === "sure") row.confidentWrong++; }
  }
  for (const row of map.values()) {
    row.read = Boolean(st.read[row.block.slug]) || row.block.lessons.some((l) => Boolean(l.legacy && lg.completed?.[l.legacy]));
    row.acc = row.tried ? row.right / row.tried : null;
    row.status = row.tried ? (row.acc! >= 0.7 ? "ok" : "weak") : row.read ? "read" : "none";
  }
  return [...map.values()];
}

export interface BlockStats<B extends AnalyticsBlock = AnalyticsBlock> {
  read: boolean;
  total: number;
  tried: number;
  right: number;
  hasNotes: boolean;
  lessonsDone: number;
  topics: TopicRow<B>[];
}

/** hub.js `blockStats`. `hasNotes` replaces the NOTES lookup. */
export function blockStats<B extends AnalyticsBlock>(
  subject: AnalyticsSubject<B>, block: B, topics: TopicRow<B>[], bank: readonly AnalyticsQuestion[],
  st: AnalyticsHub, lg: AnalyticsLegacy, hasNotes: boolean,
): BlockStats<B> {
  const qs = subjectQuestions(subject, bank).filter((q) => q.block === block.id);
  const tried = qs.filter((q) => st.answers[q.id]);
  const right = tried.filter((q) => st.answers[q.id]!.first);
  const lessonsDone = block.lessons.filter((l) => l.legacy && lg.completed?.[l.legacy]).length;
  return {
    read: Boolean(st.read[block.slug]), total: qs.length, tried: tried.length, right: right.length,
    hasNotes, lessonsDone,
    topics: topics.filter((t) => t.block === block),
  };
}

/** hub.js dashboard list: weak or "sure but wrong" topics, confident mistakes first, then lowest accuracy. */
export function weakTopics<B extends AnalyticsBlock>(rows: TopicRow<B>[]): TopicRow<B>[] {
  return rows.filter((t) => t.status === "weak" || t.confidentWrong)
    .sort((a, b) => (b.confidentWrong - a.confidentWrong) || ((a.acc as number) - (b.acc as number)));
}

/** hub.js dashboard summary line: covered / practised / mastered (70%+) topic counts. */
export function readiness(rows: TopicRow[]): { total: number; covered: number; practised: number; mastered: number } {
  return {
    total: rows.length,
    covered: rows.filter((t) => t.read || t.tried).length,
    practised: rows.filter((t) => t.tried).length,
    mastered: rows.filter((t) => t.status === "ok").length,
  };
}

// ------------------------------------------------------------------ next step

export const PRIORITY_ORDER = { top: 0, high: 1, core: 2 } as const;

/** Link builders for nextStep. The default reproduces hub.js's `#/...` hashes. */
export interface StepLinks {
  notes: (subject: string, blockSlug: string, anchor?: string) => string;
  practice: (subject: string, scope: string) => string;
  papers: (subject: string) => string;
}

export const HASH_LINKS: StepLinks = {
  notes: (s, slug, anchor) => `#/${s}/notes/${slug}${anchor ? "/" + anchor : ""}`,
  practice: (s, scope) => `#/${s}/quiz/${scope}`,
  papers: (s) => `#/${s}/papers`,
};

export interface NextStep<B extends AnalyticsBlock = AnalyticsBlock> {
  kind?: "read";
  block?: B;
  title: string;
  why: string;
  href: string;
  cta: string;
  also?: string;
}

/**
 * hub.js `nextStep` ("Do this now"): confident mistakes first, then the next unread
 * block in Best order, then the next unpractised block, then weak topics, then a paper.
 * One deviation: lib/content normalises a missing recommendedOrder to [], so an empty
 * order falls back to priority order (hub.js tested only for presence).
 */
export function nextStep<B extends AnalyticsBlock>(
  subject: AnalyticsSubject<B>, topics: TopicRow<B>[], bank: readonly AnalyticsQuestion[], st: AnalyticsHub,
  lg: AnalyticsLegacy, hasNotes: (slug: string) => boolean, links: StepLinks = HASH_LINKS,
): NextStep<B> {
  const ordered = subject.recommendedOrder?.length
    ? subject.recommendedOrder.map((o) => subject.blocks.find((b) => b.id === o.block)).filter((b): b is B => Boolean(b))
    : [...subject.blocks].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.id.localeCompare(b.id));
  const confident = topics.filter((t) => t.confidentWrong).sort((a, b) => b.confidentWrong - a.confidentWrong)[0];
  if (confident) {
    return {
      title: `Fix a confident mistake: ${confident.topic}`,
      why: "You were sure and still got it wrong. That gap costs marks quietly, so it comes first.",
      href: links.notes(subject.id, confident.block.slug, slugify(confident.topic)),
      cta: "Re-read that topic",
      also: links.practice(subject.id, "weak"),
    };
  }
  const walked = (b: B) => b.lessons.some((l) => Boolean(l.legacy && lg.completed?.[l.legacy]));
  for (const b of ordered) {
    if (!hasNotes(b.slug)) continue;
    if (!st.read[b.slug] && !walked(b)) {
      return { kind: "read", block: b, title: `Read: ${b.title}`, why: b.evidence ?? "", href: links.notes(subject.id, b.slug), cta: "Open the notes" };
    }
    const qs = subjectQuestions(subject, bank).filter((q) => q.block === b.id);
    if (qs.length && !qs.some((q) => st.answers[q.id])) {
      return { title: `Practice: ${b.title}`, why: "You have studied it. Check it sticks before moving on.", href: links.practice(subject.id, `block-${b.id}`), cta: "Start practice" };
    }
  }
  const weak = topics.filter((t) => t.status === "weak");
  if (weak.length) {
    return { title: "Work through your weak topics", why: `${weak.length} topic${weak.length > 1 ? "s are" : " is"} below 70%.`, href: links.practice(subject.id, "weak"), cta: "Practice weak topics" };
  }
  return { title: "Do a timed past paper", why: "Everything is read and practised. Write a full answer on paper, the way the exam marks it.", href: links.papers(subject.id), cta: "Open past papers" };
}

// ------------------------------------------------------------------ question picking

/**
 * hub.js `pickQuestions`: block-NN, topic-NN-<slug>, weak (up to 15, "sure but wrong"
 * first), anything else = mixed (up to 2 per block, unseen first, at most 20).
 * `random` replaces Math.random so a seeded source reproduces hub.js exactly.
 */
export function pickQuestions<Q extends AnalyticsQuestion, B extends AnalyticsBlock>(
  subject: AnalyticsSubject<B>, scope: string, bank: readonly Q[], st: AnalyticsHub, lg: AnalyticsLegacy,
  random: () => number = Math.random,
): Q[] {
  const all = subjectQuestions(subject, bank);
  if (scope.startsWith("block-")) return all.filter((q) => q.block === scope.slice(6));
  if (scope.startsWith("topic-")) {
    const [, block, ...rest] = scope.split("-");
    const slug = rest.join("-");
    return all.filter((q) => q.block === block && slugify(q.topic) === slug);
  }
  if (scope === "weak") {
    const stats = topicStats(subject, bank, st, lg);
    const weak = new Set(stats.filter((t) => t.status === "weak" || t.confidentWrong).map((t) => t.block.id + "|" + t.topic));
    const qs = all.filter((q) => weak.has(q.block + "|" + q.topic) || (st.answers[q.id] && !st.answers[q.id]!.first));
    const rank = (q: Q) => { const a = st.answers[q.id]; return !a ? 1 : !a.first && a.conf === "sure" ? 0 : !a.first ? 1 : 2; };
    return shuffle(qs, random).sort((a, b) => rank(a) - rank(b)).slice(0, 15);
  }
  const byBlock: Record<string, Q[]> = {};
  for (const q of shuffle([...all], random)) (byBlock[q.block] ||= []).push(q);
  const out: Q[] = [];
  for (const list of Object.values(byBlock)) {
    list.sort((a, b) => Number(Boolean(st.answers[a.id])) - Number(Boolean(st.answers[b.id])));
    out.push(...list.slice(0, 2));
  }
  return shuffle(out, random).slice(0, 20);
}

// ------------------------------------------------------------------ answers

/** hub.js `norm`: lower-case, no whitespace. */
export const norm = (v: unknown): string => String(v).toLowerCase().replace(/\s+/g, "");

/** hub.js `inputCorrect`: exact after norm, or as an unordered comma list when `set`. */
export function inputCorrect(q: { accept: string[]; set?: boolean }, value: string): boolean {
  const v = norm(value);
  return q.accept.some((a) => q.set
    ? norm(a).split(",").filter(Boolean).sort().join(",") === v.split(",").filter(Boolean).sort().join(",")
    : norm(a) === v);
}

// ------------------------------------------------------------------ results

export interface SessionResult<Q extends AnalyticsQuestion = AnalyticsQuestion> {
  q: Q;
  /** right on the first check, without revealing */
  first: boolean;
  conf: "sure" | "guess" | null;
  /** v2: checks used before finishing (0 when revealed straight away) */
  tries?: number;
  /** v2: finished through "Show answer" */
  revealed?: boolean;
}

export interface ResultTopic<Q extends AnalyticsQuestion = AnalyticsQuestion> { q: Q; n: number; right: number }

/** hub.js `renderResults` numbers: right first time, "sure but wrong", topics weakest first. */
export function summarizeResults<Q extends AnalyticsQuestion>(results: SessionResult<Q>[]) {
  const right = results.filter((r) => r.first).length;
  const sureWrong = results.filter((r) => !r.first && r.conf === "sure").length;
  const topics = new Map<string, ResultTopic<Q>>();
  for (const r of results) {
    const k = r.q.block + "|" + r.q.topic;
    const t = topics.get(k) || { q: r.q, n: 0, right: 0 };
    t.n++; if (r.first) t.right++; topics.set(k, t);
  }
  const rows = [...topics.values()].sort((a, b) => a.right / a.n - b.right / b.n);
  return { right, total: results.length, wrong: results.length - right, sureWrong, percent: pct(right, results.length), rows };
}

/** v2: missed items for the end-of-set summary, "sure but wrong" first, then set order. */
export function missedFirst<Q extends AnalyticsQuestion>(results: SessionResult<Q>[]): SessionResult<Q>[] {
  const rank = (r: SessionResult<Q>) => (r.conf === "sure" ? 0 : 1);
  return results.filter((r) => !r.first).map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map(({ r }) => r);
}

export type SkillOutcome = "unaided" | "retried" | "shown";

/** v2 (visual-design.md results): unaided = right first try; retried = got there later; shown = revealed. */
export function outcome(r: SessionResult): SkillOutcome {
  return r.first ? "unaided" : r.revealed ? "shown" : "retried";
}
