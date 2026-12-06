// The spaced-review ladder (research/ux-v2/learning-ux.md §3, "Spaced review").
// A fixed, offline schedule instead of FSRS: two days of data cannot fit a model.
//
//   rung 0  due 10 minutes after the miss       (same sitting)
//   rung 1  due 2 hours later                   (the next sitting)
//   rung 2  due the next study day, 04:00 local (at least 8 hours later)
//
// A wrong answer, a revealed answer or a retry puts the question on rung 0 (it
// also enters the ladder this way). A first-try correct answer to a question that
// is due moves it up one rung; from rung 2 it leaves the ladder. Answering right
// before the item is due changes nothing, so a quick retry cannot promote it.
// Pure functions, no storage: the store writes `study-hub:<subject>:review:v1`.

import type { ReviewEntry, ReviewState } from "./keys.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const REVIEW_LADDER = [
  { label: "in 10 minutes", short: "10 min" },
  { label: "next sitting", short: "next sitting" },
  { label: "next day", short: "next day" },
] as const;

/** Gap that counts as "the next sitting". */
export const SITTING_GAP_MS = 2 * HOUR;
/** A study day starts at 04:00 local, so a late-night session still counts as "today". */
export const DAY_START_HOUR = 4;

/** When an item placed on `rung` at `now` comes due. */
export function dueAt(rung: number, now: number): number {
  if (rung <= 0) return now + 10 * MINUTE;
  if (rung === 1) return now + SITTING_GAP_MS;
  const d = new Date(now - DAY_START_HOUR * HOUR);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 1);
  d.setHours(DAY_START_HOUR);
  return Math.max(d.getTime(), now + 8 * HOUR);
}

export function isEntry(v: unknown): v is ReviewEntry {
  const e = v as ReviewEntry;
  return Boolean(e) && Number.isInteger(e.rung) && e.rung >= 0 && e.rung < REVIEW_LADDER.length
    && Number.isFinite(e.due) && e.due > 0;
}

/** Drop malformed entries from stored data. */
export function cleanReview(raw: unknown): ReviewState {
  const out: ReviewState = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (isEntry(entry)) out[id] = { rung: entry.rung, due: entry.due };
  }
  return out;
}

/**
 * The ladder after one finished question. `firstTry` is true only for a right
 * answer on the first check without revealing (the same rule as `answers[id].first`).
 */
export function applyReview(state: ReviewState, id: string, firstTry: boolean, now: number): ReviewState {
  const cur = state[id];
  if (!firstTry) return { ...state, [id]: { rung: 0, due: dueAt(0, now) } };
  if (!cur || now < cur.due) return state;
  const next = { ...state };
  if (cur.rung + 1 >= REVIEW_LADDER.length) delete next[id];
  else next[id] = { rung: cur.rung + 1, due: dueAt(cur.rung + 1, now) };
  return next;
}

/** Question ids due at `now`, earliest due first. */
export function dueIds(state: ReviewState, now: number): string[] {
  return Object.entries(state).filter(([, e]) => e.due <= now).sort((a, b) => a[1].due - b[1].due).map(([id]) => id);
}

/** The next due time after `now`, or null when nothing is waiting. */
export function nextDue(state: ReviewState, now: number): number | null {
  let best: number | null = null;
  for (const e of Object.values(state)) if (e.due > now && (best === null || e.due < best)) best = e.due;
  return best;
}

/** "in 7 min", "in 2 h", "tomorrow 04:00": a calm, coarse label for a due time. */
export function dueLabel(due: number, now: number): string {
  const ms = due - now;
  if (ms <= 0) return "now";
  if (ms < HOUR) return `in ${Math.max(1, Math.round(ms / MINUTE))} min`;
  if (ms < 12 * HOUR) return `in ${Math.round(ms / HOUR)} h`;
  const d = new Date(due);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (d.toDateString() === tomorrow.toDateString()) return `tomorrow ${time}`;
  return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} ${time}`;
}
