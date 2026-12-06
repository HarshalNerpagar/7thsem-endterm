// Expected time to finish a walkthrough, from the lesson data (so it follows edits).
//
// Walkthrough v2 (walk.json), per scene:
//   reveal text words at 130 words a minute (a beginner reading carefully)
//   + 1.5 s of animation per reveal that has moves
//   + 60 s for a check scene, 120 s for a try scene.
// Classic walkthrough (lesson.js steps), per step:
//   caption and board text words at 130 words a minute + 45 s per predict.
// Totals round to the nearest 5 minutes (at least 5).
//
// Type-only imports: this file runs under `node --test` and in Next.

import type { Scene, Walk } from "../walk/types.ts";
import type { Step } from "./types.ts";

export const WORDS_PER_MINUTE = 130;
export const SECONDS_PER_ANIMATED_REVEAL = 1.5;
export const SECONDS_PER_CHECK = 60;
export const SECONDS_PER_TRY = 120;
export const SECONDS_PER_PREDICT = 45;

/** Visible words: HTML tags and markdown-lite marks (** == ++ !! [[ ]] `) removed. */
export function countWords(text: string): number {
  const plain = text
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\*\*|==|\+\+|!!|\[\[|\]\]|`/g, " ");
  return plain.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

const readSeconds = (words: number) => (words / WORDS_PER_MINUTE) * 60;

export function sceneSeconds(scene: Scene): number {
  let s = 0;
  for (const r of scene.reveals) {
    s += readSeconds(countWords(r.text));
    if (r.moves?.length) s += SECONDS_PER_ANIMATED_REVEAL;
  }
  if (scene.kind === "check") s += SECONDS_PER_CHECK;
  if (scene.kind === "try") s += SECONDS_PER_TRY;
  return s;
}

export function stepSeconds(step: Pick<Step, "caption" | "board" | "predict">): number {
  return readSeconds(countWords(step.caption ?? "") + countWords(step.board ?? "")) + (step.predict ? SECONDS_PER_PREDICT : 0);
}

/** Seconds per scene of a v2 walkthrough, in flat (concept, then scene) order. */
export function walkSceneSeconds(walk: Walk): number[] {
  return walk.concepts.flatMap((c) => c.scenes.map(sceneSeconds));
}

/** Nearest 5 minutes. `floor` keeps a total from showing as 0 (pass 0 for "time left"). */
export function roundMinutes(seconds: number, floor = 5): number {
  return Math.max(floor, Math.round(seconds / 300) * 5);
}

export interface WalkTime {
  /** Rounded total minutes. */
  minutes: number;
  /** Unrounded seconds per v2 scene (flat order) or per classic step, for "time left". */
  parts: number[];
}

export function walkTime(walk: Walk): WalkTime {
  const parts = walkSceneSeconds(walk).map((s) => Math.round(s));
  return { minutes: roundMinutes(parts.reduce((a, b) => a + b, 0)), parts };
}

export function classicWalkTime(steps: Pick<Step, "caption" | "board" | "predict">[]): WalkTime {
  const parts = steps.map((s) => Math.round(stepSeconds(s)));
  return { minutes: roundMinutes(parts.reduce((a, b) => a + b, 0)), parts };
}

/** Minutes left from part `from` (0-based, inclusive) to the end, to the nearest 5; 0 when done. */
export function minutesLeft(parts: number[], from: number): number {
  const rest = parts.slice(Math.max(0, from)).reduce((a, b) => a + b, 0);
  return rest <= 0 ? 0 : roundMinutes(rest, 5);
}
