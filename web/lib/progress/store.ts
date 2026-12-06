"use client";

// Progress store (zustand 5). No `persist` middleware: v1 uses many keys with
// different shapes, so each action writes its own key through the storage adapter.
// Pages prerender with empty progress; <ProgressHydrator> loads storage in an effect
// and flips `hydrated`. Read progress only after useHydrated() is true, so server and
// first client render produce identical markup.

import { useEffect } from "react";
import { create } from "zustand";

import {
  LEGACY_PROGRESS_KEY, checkKey, emptyHub, emptyLegacy, filmTimeKey, hubKey, predictKey, reviewKey, walkStepKey,
  type CheckAttempt, type Confidence, type HubAnswer, type HubState, type LegacyProgress, type PredictRecord,
  type ReviewState,
} from "./keys";
import type { ProgressCatalog } from "./catalog";
import { applyReview, cleanReview } from "./review";
import { read, readRaw, remove, store, storeRaw } from "./storage";
import { PROGRESS_TOPICS } from "../legacy-topics";

export interface LessonProgress {
  /** 1-based step, or null when none saved */
  walkStep: number | null;
  predicts: Record<number, PredictRecord>;
  checks: Record<number, CheckAttempt>;
  /** seconds, or null */
  filmTime: number | null;
}

export interface ProgressState {
  hydrated: boolean;
  subjectIds: string[];
  hubs: Record<string, HubState>;
  legacy: LegacyProgress;
  lessons: Record<string, LessonProgress>;
  /** subject -> review ladder (`study-hub:<subject>:review:v1`, v2 only) */
  reviews: Record<string, ReviewState>;
  /** subject -> catalog registered by a page (see ProgressCatalogProvider); not persisted */
  catalogs: Record<string, ProgressCatalog>;

  hydrate: (subjectIds: string[]) => void;
  /** Reload one key after a `storage` event from another tab (or after import). */
  reloadKey: (key: string | null) => void;

  // hub (study-hub:<subject>:v1)
  markRead: (subject: string, slug: string, read?: boolean) => void;
  recordAnswer: (subject: string, questionId: string, answer: Omit<HubAnswer, "at"> & { at?: number }) => void;
  setExamDate: (subject: string, date: string) => void;

  // review ladder (study-hub:<subject>:review:v1)
  /** Move one question on the ladder after it is finished (see review.ts). */
  recordReview: (subject: string, questionId: string, firstTry: boolean, now?: number) => void;
  /**
   * Finish a practice question: writes the v1 answer record (same shape hub.js writes)
   * and moves the question on the review ladder.
   */
  finishQuestion: (subject: string, questionId: string, result: { first: boolean; conf: Confidence | null; tries: number }) => void;
  registerCatalog: (catalog: ProgressCatalog) => void;

  // legacy (compiler-design:progress:v1)
  recordScore: (topic: string, earned: number, checked: number, possible: number) => boolean;
  setCompleted: (topic: string, done: boolean) => boolean;

  // lesson keys (compiler-design:<topic>:*)
  loadLesson: (topic: string, steps: number, checks: number) => LessonProgress;
  setWalkStep: (topic: string, step: number) => void;
  setPredict: (topic: string, step: number, record: PredictRecord) => void;
  setCheck: (topic: string, n: number, attempt: CheckAttempt) => void;
  setFilmTime: (topic: string, seconds: number | null) => void;
}

function readHub(subject: string): HubState {
  const saved = read<Partial<HubState>>(hubKey(subject));
  return { ...emptyHub(), ...(saved && typeof saved === "object" ? saved : {}) };
}

function readReview(subject: string): ReviewState {
  return cleanReview(read(reviewKey(subject)));
}

function readLegacy(): LegacyProgress {
  const saved = read<LegacyProgress>(LEGACY_PROGRESS_KEY);
  return saved?.scores && saved?.completed ? saved : emptyLegacy();
}

function validScore(topic: string, s: { earned: number; checked: number; possible: number; at: number }): boolean {
  if (!(PROGRESS_TOPICS as readonly string[]).includes(topic)) return false;
  const { earned, checked, possible, at } = s;
  return [earned, checked, possible, at].every(Number.isSafeInteger)
    && earned >= 0 && earned <= checked && checked > 0 && checked <= possible && possible <= 300 && at > 0;
}

function readLesson(topic: string, steps: number, checks: number): LessonProgress {
  const step = Number(read(walkStepKey(topic)));
  const predicts: Record<number, PredictRecord> = {};
  for (let n = 1; n <= steps; n++) {
    const p = read<PredictRecord>(predictKey(topic, n));
    if (p && typeof p === "object") predicts[n] = p;
  }
  const attempts: Record<number, CheckAttempt> = {};
  for (let n = 1; n <= checks; n++) {
    const c = read<CheckAttempt>(checkKey(topic, n));
    if (c && typeof c === "object") attempts[n] = c;
  }
  const film = Number(readRaw(filmTimeKey(topic)));
  return {
    walkStep: Number.isInteger(step) && step >= 1 && step <= steps ? step : null,
    predicts,
    checks: attempts,
    filmTime: Number.isFinite(film) && film > 0 ? film : null,
  };
}

const lessonSizes = new Map<string, { steps: number; checks: number }>();

export const useProgress = create<ProgressState>()((set, get) => ({
  hydrated: false,
  subjectIds: [],
  hubs: {},
  legacy: emptyLegacy(),
  lessons: {},
  reviews: {},
  catalogs: {},

  hydrate: (subjectIds) => {
    const hubs: Record<string, HubState> = {};
    const reviews: Record<string, ReviewState> = {};
    for (const id of subjectIds) { hubs[id] = readHub(id); reviews[id] = readReview(id); }
    const lessons: Record<string, LessonProgress> = {};
    for (const [topic, size] of lessonSizes) lessons[topic] = readLesson(topic, size.steps, size.checks);
    set({ hydrated: true, subjectIds, hubs, reviews, legacy: readLegacy(), lessons });
  },

  reloadKey: (key) => {
    const { subjectIds } = get();
    if (key === null) { get().hydrate(subjectIds); return; }
    const hub = /^study-hub:([^:]+):v1$/.exec(key);
    if (hub?.[1]) { set((s) => ({ hubs: { ...s.hubs, [hub[1]!]: readHub(hub[1]!) } })); return; }
    const review = /^study-hub:([^:]+):review:v1$/.exec(key);
    if (review?.[1]) { set((s) => ({ reviews: { ...s.reviews, [review[1]!]: readReview(review[1]!) } })); return; }
    if (key === LEGACY_PROGRESS_KEY) { set({ legacy: readLegacy() }); return; }
    const lesson = /^compiler-design:([^:]+):/.exec(key);
    const size = lesson?.[1] ? lessonSizes.get(lesson[1]) : undefined;
    if (lesson?.[1] && size) {
      const topic = lesson[1];
      set((s) => ({ lessons: { ...s.lessons, [topic]: readLesson(topic, size.steps, size.checks) } }));
    }
  },

  markRead: (subject, slug, isRead = true) => {
    const hub = { ...(get().hubs[subject] ?? readHub(subject)) };
    const readMap = { ...hub.read };
    if (isRead) readMap[slug] = Date.now(); else delete readMap[slug];
    const next = { ...hub, read: readMap };
    store(hubKey(subject), next);
    set((s) => ({ hubs: { ...s.hubs, [subject]: next } }));
  },

  recordAnswer: (subject, questionId, answer) => {
    const hub = get().hubs[subject] ?? readHub(subject);
    const next = { ...hub, answers: { ...hub.answers, [questionId]: { ...answer, at: answer.at ?? Date.now() } } };
    store(hubKey(subject), next);
    set((s) => ({ hubs: { ...s.hubs, [subject]: next } }));
  },

  setExamDate: (subject, date) => {
    const hub = get().hubs[subject] ?? readHub(subject);
    const next = { ...hub, examDate: date };
    store(hubKey(subject), next);
    set((s) => ({ hubs: { ...s.hubs, [subject]: next } }));
  },

  recordReview: (subject, questionId, firstTry, now = Date.now()) => {
    const cur = get().reviews[subject] ?? readReview(subject);
    const next = applyReview(cur, questionId, firstTry, now);
    if (next === cur) return;
    store(reviewKey(subject), next);
    set((s) => ({ reviews: { ...s.reviews, [subject]: next } }));
  },

  finishQuestion: (subject, questionId, { first, conf, tries }) => {
    const now = Date.now();
    get().recordAnswer(subject, questionId, { first, conf, tries, at: now });
    get().recordReview(subject, questionId, first, now);
  },

  registerCatalog: (catalog) => {
    if (get().catalogs[catalog.id] === catalog) return;
    set((s) => ({ catalogs: { ...s.catalogs, [catalog.id]: catalog } }));
  },

  recordScore: (topic, earned, checked, possible) => {
    const score = { earned, checked, possible, at: Date.now() };
    if (!validScore(topic, score)) return false;
    const legacy = get().legacy;
    const next = { ...legacy, scores: { ...legacy.scores, [topic]: score } };
    set({ legacy: next });
    return store(LEGACY_PROGRESS_KEY, next);
  },

  setCompleted: (topic, done) => {
    if (!(PROGRESS_TOPICS as readonly string[]).includes(topic)) return false;
    const legacy = get().legacy;
    const next = { ...legacy, completed: { ...legacy.completed, [topic]: Boolean(done) } };
    set({ legacy: next });
    return store(LEGACY_PROGRESS_KEY, next);
  },

  loadLesson: (topic, steps, checks) => {
    lessonSizes.set(topic, { steps, checks });
    const progress = readLesson(topic, steps, checks);
    set((s) => ({ lessons: { ...s.lessons, [topic]: progress } }));
    return progress;
  },

  setWalkStep: (topic, step) => {
    store(walkStepKey(topic), step);
    set((s) => ({ lessons: { ...s.lessons, [topic]: { ...emptyLesson(), ...s.lessons[topic], walkStep: step } } }));
  },

  setPredict: (topic, step, record) => {
    store(predictKey(topic, step), record);
    set((s) => {
      const cur = { ...emptyLesson(), ...s.lessons[topic] };
      return { lessons: { ...s.lessons, [topic]: { ...cur, predicts: { ...cur.predicts, [step]: record } } } };
    });
  },

  setCheck: (topic, n, attempt) => {
    store(checkKey(topic, n), attempt);
    set((s) => {
      const cur = { ...emptyLesson(), ...s.lessons[topic] };
      return { lessons: { ...s.lessons, [topic]: { ...cur, checks: { ...cur.checks, [n]: attempt } } } };
    });
  },

  setFilmTime: (topic, seconds) => {
    // v1 (topic-video.js) writes String(seconds) and removes the key at the end.
    if (seconds === null) remove(filmTimeKey(topic)); else storeRaw(filmTimeKey(topic), String(seconds));
    set((s) => ({ lessons: { ...s.lessons, [topic]: { ...emptyLesson(), ...s.lessons[topic], filmTime: seconds } } }));
  },
}));

function emptyLesson(): LessonProgress {
  return { walkStep: null, predicts: {}, checks: {}, filmTime: null };
}

/** True once storage has been read on the client. */
export function useHydrated(): boolean {
  return useProgress((s) => s.hydrated);
}

/** Mount once in the root layout. Reads storage after the first paint and syncs other tabs. */
export function ProgressHydrator({ subjectIds }: { subjectIds: string[] }) {
  const key = subjectIds.join(",");
  useEffect(() => {
    useProgress.getState().hydrate(key ? key.split(",") : []);
    const onStorage = (event: StorageEvent) => useProgress.getState().reloadKey(event.key);
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);
  return null;
}
