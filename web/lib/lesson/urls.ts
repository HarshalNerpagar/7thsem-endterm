// Lesson player URLs: /[subject]/learn/[block]/?stage=watch|walk|practice&step=N&q=N
// Extra parameters: chapter=N (Watch: seek to film chapter N), report=1 (Practice:
// results), end=1 (Walk through: the end-of-lesson summary). `q` on a walkthrough URL
// is the practice question the learner came from (v1's retry), so links keep it.

export type Stage = "watch" | "walk" | "practice";

export interface LessonQuery {
  stage?: Stage;
  step?: number | null;
  q?: number | null;
  chapter?: number | null;
  report?: boolean;
  end?: boolean;
}

/** v1 used stage=walkthrough; both spellings open the walkthrough. */
export function parseStage(value: string | null): Stage {
  if (value === "walk" || value === "walkthrough") return "walk";
  if (value === "practice" || value === "practice") return "practice";
  return "watch";
}

export function lessonHref(base: string, query: LessonQuery = {}): string {
  const params = new URLSearchParams();
  if (query.stage && query.stage !== "watch") params.set("stage", query.stage);
  if (query.step) params.set("step", String(query.step));
  if (query.q) params.set("q", String(query.q));
  if (query.chapter) params.set("chapter", String(query.chapter));
  if (query.report) params.set("report", "1");
  if (query.end) params.set("end", "1");
  const search = params.toString();
  return search ? `${base}?${search}` : base;
}

/** True for a plain left click (no modifier), so links still open in a new tab. */
export function plainClick(event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/** v1 onKey: ignore keys with a modifier, while composing, or with focus in a field or a dialog. */
export function ignoreKey(event: KeyboardEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return true;
  const target = event.target as Element | null;
  if (!target || typeof target.closest !== "function") return false;
  return Boolean(target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="dialog"]'));
}
