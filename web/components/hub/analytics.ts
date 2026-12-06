// Ports of the dashboard analytics in assets/hub.js (topicStats, blockStats, nextStep),
// as pure functions over the content slice and the v1 progress shapes.

import { href } from "@/components/shell/routes";
import type { HubState, LegacyProgress } from "@/lib/progress/keys";

import type { HubBlock, HubSubject } from "./types";

export type TopicStatus = "none" | "read" | "ok" | "weak";

export interface TopicRow {
  block: HubBlock;
  topic: string;
  slug: string;
  total: number;
  tried: number;
  right: number;
  confidentWrong: number;
  read: boolean;
  acc: number | null;
  status: TopicStatus;
}

export const PRIORITY_LABEL = { top: "Top marks", high: "High", core: "Core" } as const;
const PRIORITY_ORDER = { top: 0, high: 1, core: 2 } as const;

export const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) : 0);

/** hub.js `walked`: any lesson of the block marked completed in the legacy store. */
export function walked(block: HubBlock, legacy: LegacyProgress): boolean {
  return block.legacy.some((t) => legacy.completed?.[t]);
}

/** Notes read, or the block's lesson finished. */
export function studied(block: HubBlock, hub: HubState, legacy: LegacyProgress): boolean {
  return Boolean(hub.read[block.slug]) || walked(block, legacy);
}

export function practised(subject: HubSubject, block: HubBlock, hub: HubState): boolean {
  return subject.questions.some((q) => q.block === block.id && hub.answers[q.id]);
}

export function topicStats(subject: HubSubject, hub: HubState, legacy: LegacyProgress): TopicRow[] {
  const map = new Map<string, TopicRow>();
  for (const b of subject.blocks) {
    for (const t of b.topics) {
      map.set(`${b.id}|${t.title}`, {
        block: b, topic: t.title, slug: t.slug, total: 0, tried: 0, right: 0, confidentWrong: 0,
        read: false, acc: null, status: "none",
      });
    }
  }
  for (const q of subject.questions) {
    const row = map.get(`${q.block}|${q.topic}`);
    if (!row) continue;
    row.total++;
    const a = hub.answers[q.id];
    if (a) {
      row.tried++;
      if (a.first) row.right++;
      else if (a.conf === "sure") row.confidentWrong++;
    }
  }
  for (const row of map.values()) {
    row.read = studied(row.block, hub, legacy);
    row.acc = row.tried ? row.right / row.tried : null;
    row.status = row.tried ? (row.acc! >= 0.7 ? "ok" : "weak") : row.read ? "read" : "none";
  }
  return [...map.values()];
}

export interface BlockStats {
  read: boolean;
  total: number;
  tried: number;
  right: number;
  lessonDone: boolean;
  topics: TopicRow[];
}

export function blockStats(subject: HubSubject, block: HubBlock, hub: HubState, legacy: LegacyProgress, topics: TopicRow[]): BlockStats {
  const qs = subject.questions.filter((q) => q.block === block.id);
  const tried = qs.filter((q) => hub.answers[q.id]);
  const lt = block.lesson?.topic;
  const score = lt ? legacy.scores?.[lt] : undefined;
  return {
    read: Boolean(hub.read[block.slug]),
    total: qs.length,
    tried: tried.length,
    right: tried.filter((q) => hub.answers[q.id]?.first).length,
    lessonDone: Boolean(lt && (legacy.completed?.[lt] || (score && score.checked === score.possible))),
    topics: topics.filter((t) => t.block === block),
  };
}

/** Weak list: below 70% or "sure but wrong", confident mistakes first, then lowest accuracy. */
export function weakTopics(topics: TopicRow[], limit = 8): TopicRow[] {
  return topics
    .filter((t) => t.status === "weak" || t.confidentWrong > 0)
    .sort((a, b) => b.confidentWrong - a.confidentWrong || (a.acc ?? 0) - (b.acc ?? 0))
    .slice(0, limit);
}

// ------------------------------------------------------------------ Do this now

export interface Action { href: string; label: string }

export interface Candidate {
  /** Stable id, so "Not now" can skip it for this session. */
  id: string;
  title: string;
  why: string;
  minutes: number;
  primary: Action;
  secondary?: Action;
}

const round5 = (m: number) => Math.max(5, Math.round(m / 5) * 5);

/** Blocks in Best order (hub.js nextStep), or by priority when a subject has none. */
export function orderedBlocks(subject: HubSubject): HubBlock[] {
  if (subject.recommendedOrder.length) {
    return subject.recommendedOrder
      .map((o) => subject.blocks.find((b) => b.id === o.block))
      .filter((b): b is HubBlock => b !== undefined);
  }
  return [...subject.blocks].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.id.localeCompare(b.id));
}

/**
 * Every "Do this now" candidate in hub.js order. The first one is exactly what hub.js
 * `nextStep` returns (with the walkthrough swap from renderDashboard); the rest are what
 * "Not now" rotates through.
 */
export function candidates(subject: HubSubject, hub: HubState, legacy: LegacyProgress, topics: TopicRow[], daysToExam: number | null): Candidate[] {
  const s = subject.id;
  const out: Candidate[] = [];

  if (daysToExam === 0) {
    out.push({
      id: "exam-day", title: "Exam day: read the 30-minute sheet",
      why: "No new material now. Read the lines that earn marks once, calmly, then go and write.",
      minutes: 30, primary: { href: href.revise(s, "minutes"), label: "Open the 30-minute sheet" },
    });
  }

  const confident = topics.filter((t) => t.confidentWrong > 0).sort((a, b) => b.confidentWrong - a.confidentWrong);
  for (const t of confident.slice(0, 3)) {
    out.push({
      id: `confident:${t.block.id}|${t.topic}`,
      title: `Fix a confident mistake: ${t.topic}`,
      why: "You were sure and still got it wrong. That gap costs marks quietly, so it comes first.",
      minutes: 10,
      primary: { href: href.notes(s, t.block.slug, t.slug), label: "Re-read that topic" },
      secondary: { href: href.practice(s, "weak"), label: "Practice weak topics" },
    });
  }

  for (const b of orderedBlocks(subject)) {
    if (!b.hasNotes) continue;
    if (!hub.read[b.slug] && !walked(b, legacy)) {
      const notes = { href: href.notes(s, b.slug), label: "Read the notes" };
      out.push(b.lesson
        ? {
          id: `read:${b.id}`, title: `Read: ${b.title}`, why: b.evidence,
          minutes: round5(b.lesson.steps * 0.5),
          primary: { href: `${href.learn(s, b.slug)}?stage=walk`, label: "Open the walkthrough" },
          secondary: notes,
        }
        : { id: `read:${b.id}`, title: `Read: ${b.title}`, why: b.evidence, minutes: round5(b.readMinutes), primary: { href: notes.href, label: "Open the notes" } });
      continue;
    }
    const qs = subject.questions.filter((q) => q.block === b.id);
    if (qs.length && !qs.some((q) => hub.answers[q.id])) {
      out.push({
        id: `practice:${b.id}`, title: `Practice: ${b.title}`,
        why: "You have studied it. Check it sticks before moving on.",
        minutes: round5(qs.length),
        primary: { href: href.practice(s, `block-${b.id}`), label: "Start practice" },
      });
    }
  }

  const weak = topics.filter((t) => t.status === "weak");
  if (weak.length) {
    out.push({
      id: "weak", title: "Work through your weak topics",
      why: `${weak.length} topic${weak.length > 1 ? "s are" : " is"} below 70%.`,
      minutes: round5(Math.min(15, weak.length * 2)),
      primary: { href: href.practice(s, "weak"), label: "Practice weak topics" },
    });
  }

  if (subject.hasPapers) {
    out.push({
      id: "paper", title: "Do a timed past paper",
      why: "Everything is read and practised. Write a full answer on paper, the way the exam marks it.",
      minutes: subject.paperMinutes ?? 25,
      primary: { href: href.papers(s), label: "Open past papers" },
    });
  }
  return out;
}

/** "about 25 min" / "about 1 h 10 min" */
export function formatMinutes(m: number): string {
  if (m < 60) return `about ${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `about ${h} h${r ? ` ${r} min` : ""}`;
}
