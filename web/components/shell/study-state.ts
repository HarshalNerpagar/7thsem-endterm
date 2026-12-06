"use client";

// Progress-derived suggestions shared by the sidebar and the palette:
// where to continue, the next block in Best order and weak topics.
// Call only after useHydrated() is true (they read localStorage).

import { read } from "@/lib/progress/storage";
import { walkStepKey, type HubState, type LegacyProgress } from "@/lib/progress/keys";

import { href } from "./routes";
import type { NavSubject } from "./shell-data";

type Block = NavSubject["blocks"][number];

export interface LessonTarget {
  block: Block;
  step: number;
  steps: number;
  href: string;
}

function savedStep(topic: string, steps: number): number | null {
  const n = Number(read(walkStepKey(topic)));
  return Number.isInteger(n) && n >= 1 && n <= steps ? n : null;
}

/** The first block in Best order with a saved, unfinished walkthrough step. */
export function continueLesson(subject: NavSubject, legacy: LegacyProgress): LessonTarget | null {
  for (const id of subject.order) {
    const block = subject.blocks.find((b) => b.id === id);
    const lesson = subject.lessons[id];
    if (!block || !lesson || legacy.completed[lesson.topic]) continue;
    const step = savedStep(lesson.topic, lesson.steps);
    if (step && step < lesson.steps) {
      return { block, step, steps: lesson.steps, href: `${href.learn(subject.id, block.slug)}?stage=walk&step=${step}` };
    }
  }
  return null;
}

/** The first block in Best order that is not read, completed or started. */
export function nextInOrder(subject: NavSubject, hub: HubState | undefined, legacy: LegacyProgress): Block | null {
  for (const id of subject.order) {
    const block = subject.blocks.find((b) => b.id === id);
    if (!block) continue;
    const lesson = subject.lessons[id];
    const started = lesson ? savedStep(lesson.topic, lesson.steps) !== null || legacy.completed[lesson.topic] : false;
    if (!hub?.read[block.slug] && !started) return block;
  }
  return null;
}

export interface WeakTopic {
  topic: string;
  block: string;
  tried: number;
  firstTry: number;
  sureWrong: number;
}

/** Topics answered below 70% first try, "sure but wrong" first (hub.js rule). */
export function weakTopics(hub: HubState | undefined, questions: Map<string, { topic: string; block: string }>): WeakTopic[] {
  if (!hub) return [];
  const by = new Map<string, WeakTopic>();
  for (const [qid, answer] of Object.entries(hub.answers)) {
    const q = questions.get(qid);
    if (!q) continue;
    const t = by.get(q.topic) ?? { topic: q.topic, block: q.block, tried: 0, firstTry: 0, sureWrong: 0 };
    t.tried++;
    if (answer.first) t.firstTry++;
    else if (answer.conf === "sure") t.sureWrong++;
    by.set(q.topic, t);
  }
  return [...by.values()]
    .filter((t) => t.sureWrong > 0 || t.firstTry / t.tried < 0.7)
    .sort((a, b) => b.sureWrong - a.sureWrong || a.firstTry / a.tried - b.firstTry / b.tried);
}
