"use client";

// Read-only progress selectors for the dashboard, sidebar, notes and lesson player.
// Every hook takes a SubjectRef: either the ProgressCatalog object (built on the server
// with getProgressCatalog() from "@/lib/progress/server" and passed as a prop) or the
// subject id, once some component on the page has registered that catalog through
// <ProgressCatalogProvider> or by passing the object to any of these hooks.
//
// Before hydration (and during prerender) every hook returns empty numbers with
// `hydrated: false`, so server and first client render match.

import { useEffect, useMemo, useState } from "react";

import { href } from "@/components/shell/routes";

import {
  blockStats, nextStep, readiness, subjectQuestions, topicStats, weakTopics,
  type BlockStats, type NextStep, type StepLinks, type TopicRow,
} from "../analytics";
import type { CatalogBlock, CatalogQuestion, ProgressCatalog } from "./catalog";
import { emptyHub, emptyLegacy, type HubState, type LegacyProgress, type ReviewEntry, type ReviewState } from "./keys";
import { dueIds, nextDue } from "./review";
import { useProgress } from "./store";

export type SubjectRef = ProgressCatalog | string;
export type CatalogTopicRow = TopicRow<CatalogBlock>;

const EMPTY_HUB: HubState = emptyHub();
const EMPTY_LEGACY: LegacyProgress = emptyLegacy();
const EMPTY_REVIEW: ReviewState = {};

/** Registers a catalog so id-based selector calls on this page resolve. Renders nothing. */
export function ProgressCatalogProvider({ catalog, children }: { catalog: ProgressCatalog; children?: React.ReactNode }) {
  useEffect(() => { useProgress.getState().registerCatalog(catalog); }, [catalog]);
  return children ?? null;
}

/** The catalog for a SubjectRef, or null when an id has not been registered yet. */
export function useCatalog(ref: SubjectRef): ProgressCatalog | null {
  const isObject = typeof ref !== "string";
  useEffect(() => { if (isObject) useProgress.getState().registerCatalog(ref); }, [isObject, ref]);
  const registered = useProgress((s) => (typeof ref === "string" ? s.catalogs[ref] : undefined));
  return isObject ? ref : registered ?? null;
}

/** Raw progress inputs for one subject (empty until hydrated). */
function useInputs(ref: SubjectRef) {
  const catalog = useCatalog(ref);
  const id = typeof ref === "string" ? ref : ref.id;
  const hydrated = useProgress((s) => s.hydrated);
  const hub = useProgress((s) => s.hubs[id]) ?? EMPTY_HUB;
  const legacyAll = useProgress((s) => s.legacy);
  const review = useProgress((s) => s.reviews[id]) ?? EMPTY_REVIEW;
  // hub.js `legacy(subject)` reads the subject's own legacyProgressKey; only Compiler Design has one.
  const legacy = catalog?.legacyProgressKey ? legacyAll : EMPTY_LEGACY;
  return { catalog, hydrated, hub: hydrated ? hub : EMPTY_HUB, legacy: hydrated ? legacy : EMPTY_LEGACY, review: hydrated ? review : EMPTY_REVIEW };
}

/** Re-renders every `intervalMs` (default 30 s) and returns Date.now(); 0 before mount. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, intervalMs);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [intervalMs]);
  return now;
}

/** Every (block, topic) row from hub.js `topicStats`: totals, tries, accuracy and status ok | weak | read | none. */
export function useTopicStats(ref: SubjectRef): { hydrated: boolean; topics: CatalogTopicRow[] } {
  const { catalog, hydrated, hub, legacy } = useInputs(ref);
  const topics = useMemo(() => (catalog ? topicStats(catalog, catalog.questions, hub, legacy) : []), [catalog, hub, legacy]);
  return { hydrated, topics };
}

export interface BlockProgress extends BlockStats<CatalogBlock> {
  hydrated: boolean;
  /** Topic counts in this block, by status (hub.js heat strip). */
  counts: { topics: number; read: number; practised: number; mastered: number; weak: number };
  /** Block-level status, the sidebar dot: tried ? (>=70% first try ? ok : weak) : read ? read : none. */
  status: "ok" | "weak" | "read" | "none";
}

/**
 * One block's readiness: topic counts read / practised / mastered (70%+) / weak, plus hub.js
 * `blockStats` (questions total / tried / right first time, notes read, lessons done).
 * `block` is the block id ("06") or slug ("06-bottom-up").
 */
export function useBlockStats(ref: SubjectRef, block: string): BlockProgress | null {
  const { catalog, hydrated, hub, legacy } = useInputs(ref);
  return useMemo(() => {
    const b = catalog?.blocks.find((x) => x.id === block || x.slug === block);
    if (!catalog || !b) return null;
    const rows = topicStats(catalog, catalog.questions, hub, legacy);
    const stats = blockStats(catalog, b, rows, catalog.questions, hub, legacy, b.hasNotes);
    const studied = stats.read || b.lessons.some((l) => Boolean(l.legacy && legacy.completed[l.legacy]));
    const status = stats.tried ? (stats.right / stats.tried >= 0.7 ? "ok" : "weak") : studied ? "read" : "none";
    return {
      ...stats,
      hydrated,
      counts: {
        topics: stats.topics.length,
        read: stats.topics.filter((t) => t.read).length,
        practised: stats.topics.filter((t) => t.tried).length,
        mastered: stats.topics.filter((t) => t.status === "ok").length,
        weak: stats.topics.filter((t) => t.status === "weak").length,
      },
      status,
    };
  }, [catalog, block, hub, legacy, hydrated]);
}

/**
 * Weak topics, ordered as the v1 dashboard: "sure but wrong" count first, then lowest
 * accuracy. A topic is listed when it is below 70% or has any confident mistake.
 */
export function useWeakTopics(ref: SubjectRef): { hydrated: boolean; topics: CatalogTopicRow[] } {
  const { hydrated, topics } = useTopicStats(ref);
  return { hydrated, topics: useMemo(() => weakTopics(topics), [topics]) };
}

export interface ReviewItem extends ReviewEntry {
  question: CatalogQuestion;
  /** Last answer was wrong while marked "sure". */
  sureWrong: boolean;
}

export interface ReviewDue {
  hydrated: boolean;
  /** Items due now: "sure but wrong" first, then earliest due. */
  due: ReviewItem[];
  /** Items on the ladder that are not due yet. */
  waiting: number;
  /** Next due time (ms) among the waiting items, or null. */
  nextDue: number | null;
  /** The clock used (ms), refreshed every 30 s. */
  now: number;
}

/** The review ladder: what is due now and when the next item comes due. Updates every 30 s. */
export function useReviewDue(ref: SubjectRef): ReviewDue {
  const { catalog, hydrated, hub, review } = useInputs(ref);
  const now = useNow();
  return useMemo(() => {
    if (!catalog || !now) return { hydrated: false, due: [], waiting: 0, nextDue: null, now };
    const byId = new Map(subjectQuestions(catalog, catalog.questions).map((q) => [q.id, q]));
    const known: ReviewState = {};
    for (const [id, e] of Object.entries(review)) if (byId.has(id)) known[id] = e;
    const due = dueIds(known, now).map((id) => {
      const a = hub.answers[id];
      return { ...known[id]!, question: byId.get(id)!, sureWrong: Boolean(a && !a.first && a.conf === "sure") };
    }).sort((a, b) => Number(b.sureWrong) - Number(a.sureWrong) || a.due - b.due);
    return { hydrated, due, waiting: Object.keys(known).length - due.length, nextDue: nextDue(known, now), now };
  }, [catalog, hydrated, hub, review, now]);
}

export interface SubjectReadiness {
  hydrated: boolean;
  /** Topics listed in subject.js. */
  total: number;
  /** Topics at 70%+ first-try accuracy: the headline "Topics at 70%+: 14/96". */
  mastered: number;
  /** Topics read or practised. */
  covered: number;
  /** Topics with at least one answer. */
  practised: number;
  /** mastered / total, 0..1 */
  ratio: number;
}

/** Subject readiness, hub.js summary line: topics at 70%+ out of all topics, plus covered and practised. */
export function useSubjectReadiness(ref: SubjectRef): SubjectReadiness {
  const { hydrated, topics } = useTopicStats(ref);
  return useMemo(() => {
    const r = readiness(topics);
    return { hydrated, ...r, ratio: r.total ? r.mastered / r.total : 0 };
  }, [hydrated, topics]);
}

/** v2 routes for nextStep. */
export const V2_LINKS: StepLinks = {
  notes: (s, slug, anchor) => href.notes(s, slug, anchor),
  practice: (s, scope) => href.practice(s, scope),
  papers: (s) => href.papers(s),
};

/** hub.js "Do this now" (nextStep) with v2 links; null until the catalog is known. */
export function useNextStep(ref: SubjectRef, links: StepLinks = V2_LINKS): (NextStep<CatalogBlock> & { hydrated: boolean }) | null {
  const { catalog, hydrated, hub, legacy } = useInputs(ref);
  return useMemo(() => {
    if (!catalog) return null;
    const rows = topicStats(catalog, catalog.questions, hub, legacy);
    const has = new Set(catalog.blocks.filter((b) => b.hasNotes).map((b) => b.slug));
    return { ...nextStep(catalog, rows, catalog.questions, hub, legacy, (slug) => has.has(slug), links), hydrated };
  }, [catalog, hub, legacy, links, hydrated]);
}
