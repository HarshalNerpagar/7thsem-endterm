// The slice of a subject that progress selectors need on the client: blocks, topics
// and a question index (id -> block, topic, skill). Built on the server with
// getProgressCatalog() from "@/lib/progress/server" and passed to client components
// as a prop (about 15 KB for Compiler Design). Pure: no React, no storage.

import type { Question, Subject } from "../content/types.ts";
import type { AnalyticsBlock, AnalyticsSubject } from "../analytics.ts";

export interface CatalogBlock extends AnalyticsBlock {
  evidence: string;
  /** The notes chapter for this block exists. */
  hasNotes: boolean;
  /** The block has a v2 lesson at /<subject>/learn/<slug>/. */
  hasLesson: boolean;
}

export interface CatalogQuestion {
  id: string;
  block: string;
  topic: string;
  skill: Question["skill"];
}

export interface ProgressCatalog extends AnalyticsSubject<CatalogBlock> {
  id: string;
  title: string;
  quizPrefix: string;
  /** v1 key whose `completed` flags count a block as studied (hub.js `legacy(subject)`). */
  legacyProgressKey?: string;
  recommendedOrder: { block: string }[];
  blocks: CatalogBlock[];
  questions: CatalogQuestion[];
}

export function buildCatalog(
  subject: Subject, questions: Question[], opts: { noteSlugs: Iterable<string>; lessonBlocks?: Iterable<string> },
): ProgressCatalog {
  const notes = new Set(opts.noteSlugs);
  const lessons = new Set(opts.lessonBlocks ?? []);
  return {
    id: subject.id,
    title: subject.title,
    quizPrefix: subject.quizPrefix,
    ...(subject.legacyProgressKey ? { legacyProgressKey: subject.legacyProgressKey } : {}),
    recommendedOrder: subject.recommendedOrder.map((o) => ({ block: o.block })),
    blocks: subject.blocks.map((b) => ({
      id: b.id,
      slug: b.slug,
      title: b.title,
      priority: b.priority,
      evidence: b.evidence,
      topics: b.topics,
      lessons: b.lessons.map((l) => (l.legacy ? { legacy: l.legacy } : {})),
      hasNotes: notes.has(b.slug),
      hasLesson: lessons.has(b.slug),
    })),
    questions: questions.map((q) => ({ id: q.id, block: q.block, topic: q.topic, skill: q.skill })),
  };
}
