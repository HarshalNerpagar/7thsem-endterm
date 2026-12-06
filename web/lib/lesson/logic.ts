// Pure lesson-player logic. The four functions in the first section are copied
// VERBATIM from assets/course-topic.js (only type annotations added), because the
// shuffled option order and the scoring decide which stored answers count as right.
// lib/lesson/logic.test.ts compares them with the v1 source on every predict and
// check in every lessons/*/lesson.js. Do not "tidy" them.
//
// No imports: this file runs under `node --test` (type stripping) as well as in Next.

// ---------------------------------------------------------------- types (structural)

export interface PredictLike {
  options?: string[];
  answer?: string | string[];
  ignoreCase?: boolean;
  whitespace?: "tokens" | "exact";
  wrong?: Record<string, string>;
}

export interface CheckLike {
  options?: string[];
  correct: number | number[] | string | string[];
  ignoreCase?: boolean;
  whitespace?: "tokens" | "exact";
}

export type Answer = number | number[] | string | undefined;

// ---------------------------------------------------------------- verbatim from v1

// Show options in a stable shuffled order so the answer's position gives nothing away.
// "All / None / Both / Neither of …" options stay last. Values keep the original index.
export function optionOrder(options: readonly unknown[], seed: string): number[] {
  const index = options.map((_, i) => i);
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = h || 1;
  const rand = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  const pinned = index.filter(i => /^\s*(all|none|both|neither)\b/i.test(String(options[i]).replace(/<[^>]+>/g, '')));
  const free = index.filter(i => !pinned.includes(i));
  for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [free[i], free[j]] = [free[j]!, free[i]!]; }
  return free.concat(pinned);
}

// Typed answers: case, spaces and spacing around { } , are ignored; {a, b} matches {b,a}.
export function canonical(text: unknown, p: PredictLike): string {
  let value = String(text).trim();
  if (p.ignoreCase !== false) value = value.toLowerCase();
  value = value.replace(/\s*([{},])\s*/g, '$1');
  const set = value.match(/^\{(.*)\}$/);
  if (set && !/[{}]/.test(set[1]!)) value = `{${[...new Set(set[1]!.split(','))].filter(Boolean).sort().join(',')}}`;
  return value;
}

export function typedMatches(p: PredictLike, given: unknown, accepted: string | string[]): boolean {
  const list = Array.isArray(accepted) ? accepted : [accepted];
  return score({ correct: list.map(answer => canonical(answer, p)), whitespace: p.whitespace, ignoreCase: p.ignoreCase !== false },
    canonical(given, p));
}

export function score(check: CheckLike, value: Answer): boolean {
  if (check.options) {
    const expected = Array.isArray(check.correct) ? check.correct : [check.correct];
    const given = Array.isArray(value) ? value : [value];
    return given.length === expected.length && expected.every(index => (given as unknown[]).includes(index));
  }
  const normalize = (text: unknown) => {
    const trimmed = String(text).trim();
    const spaced = check.whitespace === 'exact' ? trimmed
      : check.whitespace === 'tokens' ? trimmed.replace(/\s+/g, ' ') : trimmed.replace(/\s+/g, '');
    return check.ignoreCase ? spaced.toLowerCase() : spaced;
  };
  const possible = Array.isArray(check.correct) ? check.correct : [check.correct];
  return possible.some(answer => normalize(answer) === normalize(value));
}

// ---------------------------------------------------------------- v1 helpers

/** v1 `validNumber`: an integer in 1..limit, else 1. */
export function validNumber(value: unknown, limit: number): number {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= limit ? number : 1;
}

/** Like validNumber, but null when the value is missing or out of range. */
export function stepOrNull(value: unknown, limit: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= limit ? number : null;
}

/** keep: carried forward from the latest step that sets it; '' clears it (v1 renderStep). */
export function keepFor(steps: readonly { keep?: string | null }[], number: number): string {
  for (let index = number - 1; index >= 0; index--) {
    const keep = steps[index]?.keep;
    if (keep !== undefined && keep !== null) return keep || "";
  }
  return "";
}

/** The chapter a step belongs to: the last chapter whose step <= number (v1 renderStep). */
export function chapterIndexFor(chapters: readonly { step: number }[], number: number): number {
  let found = -1;
  chapters.forEach((item, i) => {
    if (item.step <= number && (found < 0 || item.step >= chapters[found]!.step)) found = i;
  });
  return found;
}

/**
 * Film ↔ walkthrough sync only where a chapter has a real time. A lesson whose chapter
 * times are all 0 has no timings (the v1 bottom-up case), so none of its chapters count.
 * Otherwise 0 is a real time for the first chapter (the start of the film).
 */
export function chapterHasRealTime(chapters: readonly { time: number }[], index: number): boolean {
  const chapter = chapters[index];
  if (!chapter || !Number.isFinite(chapter.time) || chapter.time < 0) return false;
  if (chapter.time > 0) return true;
  return index === 0 && chapters.some((c) => c.time > 0);
}

/** The chapter playing at `seconds` (the last one whose time <= seconds), or -1. */
export function chapterAtTime(chapters: readonly { time: number }[], seconds: number): number {
  let found = -1;
  chapters.forEach((c, i) => { if (c.time <= seconds + 0.25) found = i; });
  return found;
}

/**
 * v1 setupWalk: boards that hard-code dark-board colours (some SVGs) must stay dark.
 * Hex values inside var(--x, #fallback) do not count. v2 keeps every board dark, but the
 * flag is still exposed (data-fixed-dark) so a future light board can respect it.
 */
export function hasFixedDarkBoard(boards: readonly string[]): boolean {
  let joined = boards.join("");
  for (let previous = ""; previous !== joined;) { previous = joined; joined = joined.replace(/var\([^()]*\)/g, ""); }
  return /(?:fill|stroke)="#|style="[^"]*#[0-9a-f]{3}/i.test(joined);
}

export function timestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// ---------------------------------------------------------------- predict records

export interface PredictRecordLike { first?: boolean; tries?: number; skipped?: boolean }

export type PredictStatus = "first" | "helped" | "shown" | "open";

/** first try / after help / shown / not answered. An older `{ first }` record still counts as answered. */
export function predictStatus(record: PredictRecordLike | null | undefined): PredictStatus {
  if (!record || typeof record !== "object") return "open";
  if (record.skipped) return "shown";
  if (record.first) return "first";
  return "helped";
}

// ---------------------------------------------------------------- practice summary (v1 summary())

export interface AttemptLike { answer?: Answer; draft?: Answer; assisted?: boolean; sawHint?: boolean }

export interface CheckResult<C> {
  check: C;
  attempt: AttemptLike;
  checked: boolean;
  correct: boolean;
}

export function summarizeChecks<C extends CheckLike>(checks: readonly C[], attempts: Record<number, AttemptLike | undefined>): CheckResult<C>[] {
  return checks.map((check, index) => {
    const attempt = attempts[index + 1] || {};
    const checked = attempt.answer !== undefined;
    return { check, attempt, checked, correct: checked && score(check, attempt.answer) };
  });
}

/** v1 submit handler: was this answer helped (hint seen, or a changed re-check)? */
export function isAssisted(attempt: AttemptLike, answer: Answer, hintOpen: boolean): boolean {
  return Boolean(hintOpen || attempt.sawHint ||
    (attempt.answer !== undefined && (attempt.assisted || JSON.stringify(attempt.answer) !== JSON.stringify(answer))));
}

export function isEmptyAnswer(answer: Answer): boolean {
  return answer === undefined || answer === "" || (Array.isArray(answer) && !answer.length);
}
