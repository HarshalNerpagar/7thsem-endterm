// localStorage keys and value shapes shared with the current (v1) app.
// Sources: assets/hub.js (study-hub), assets/study-progress.js (legacy progress),
// assets/course-topic.js (walk-step, predict, check), assets/topic-video.js (film-time),
// assets/roadmap-progress.js (marks scenario), grammar-lab.html, and the theme key.
// Same origin + same keys + same shapes = progress carries over. Never rename these.

export const THEME_KEY = "study:theme";
export const THEMES = ["system", "light", "dark"] as const;
export type ThemeMode = (typeof THEMES)[number];

export const LEGACY_PROGRESS_KEY = "compiler-design:progress:v1";
export const MARKS_SCENARIO_KEY = "compiler-design:marks-scenario:v1";
export const GRAMMAR_LAB_KEY = "grammar-lab:v1";

export const hubKey = (subject: string) => `study-hub:${subject}:v1`;
/** v2 only: the spaced-review ladder for one subject (see review.ts). */
export const reviewKey = (subject: string) => `study-hub:${subject}:review:v1`;
export const walkStepKey = (topic: string) => `compiler-design:${topic}:walk-step`;
export const predictKey = (topic: string, step: number) => `${walkStepKey(topic)}:predict:${step}`;
export const checkKey = (topic: string, n: number) => `compiler-design:${topic}:check:${n}`;
export const filmTimeKey = (topic: string) => `compiler-design:${topic}:film-time`;
/** Walkthrough v2 position `{ concept, scene, reveal }` (research/walkthrough-v2/spec.md §7). */
export const walk2Key = (topic: string) => `compiler-design:${topic}:walk2`;
/** Walkthrough v2 check result, in the predict record shape `{ first, tries, skipped }`. */
export const walk2CheckKey = (topic: string, sceneId: string) => `${walk2Key(topic)}-check:${sceneId}`;

/** Every key this app (and v1) owns: used by export/import. */
export function isProgressKey(key: string): boolean {
  return key === THEME_KEY
    || key === LEGACY_PROGRESS_KEY
    || key === MARKS_SCENARIO_KEY
    || key === GRAMMAR_LAB_KEY
    || /^study-hub:[^:]+:v1$/.test(key)
    || /^study-hub:[^:]+:review:v1$/.test(key)
    || /^compiler-design:[^:]+:(walk-step(:predict:\d+)?|check:\d+|film-time|walk2|walk2-check:.+)$/.test(key);
}

// ------------------------------------------------------------------ shapes

export type Confidence = "sure" | "guess";

/** One quiz answer in the hub: first = right on the first try. */
export interface HubAnswer {
  first: boolean;
  conf: Confidence | null;
  tries: number;
  at: number;
}

/** `study-hub:<subject>:v1` */
export interface HubState {
  /** note slug -> timestamp it was marked read */
  read: Record<string, number>;
  /** question id -> answer */
  answers: Record<string, HubAnswer>;
  /** "YYYY-MM-DD" or "" */
  examDate: string;
}

export const emptyHub = (): HubState => ({ read: {}, answers: {}, examDate: "" });

export interface TopicScore {
  earned: number;
  checked: number;
  possible: number;
  at: number;
}

/** `compiler-design:progress:v1` */
export interface LegacyProgress {
  scores: Record<string, TopicScore>;
  completed: Record<string, boolean>;
}

export const emptyLegacy = (): LegacyProgress => ({ scores: {}, completed: {} });

/** `compiler-design:<topic>:walk-step:predict:<n>`. Older records may be just `{ first }`. */
export interface PredictRecord {
  first: boolean;
  tries?: number;
  skipped?: boolean;
}

export type CheckAnswer = number | number[] | string;

/** `compiler-design:<topic>:check:<n>` */
export interface CheckAttempt {
  answer?: CheckAnswer;
  draft?: CheckAnswer;
  assisted?: boolean;
  sawHint?: boolean;
}

/** `compiler-design:marks-scenario:v1` (study.html) */
export interface MarksScenario {
  total: number;
  prepared: number;
  other: number;
}

/** `grammar-lab:v1` */
export interface GrammarLabState {
  g: string;
  input: string;
}

/** One question on the review ladder. `rung` 0..2 (see REVIEW_LADDER in review.ts); `due` is ms since epoch. */
export interface ReviewEntry {
  rung: number;
  due: number;
}

/** `study-hub:<subject>:review:v1` (v2 only): question id -> ladder position. */
export type ReviewState = Record<string, ReviewEntry>;
