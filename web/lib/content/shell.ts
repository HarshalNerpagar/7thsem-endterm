// The small, serialisable slice of content the client shell needs
// (sidebar, breadcrumb, status dots). Built on the server, passed as props.
import "server-only";

import { loadQuestions, loadSubjects } from "./load.ts";
import { slugify } from "../slugify.ts";
import type { Priority } from "./types.ts";

export interface ShellBlock {
  id: string;
  slug: string;
  title: string;
  priority: Priority;
  topics: { title: string; slug: string }[];
  questionIds: string[];
  /** Legacy topic ids whose `completed` flag counts the block as studied (hub.js `walked`). */
  legacy: string[];
}

export interface ShellSubject {
  id: string;
  title: string;
  mark: string;
  hasLab: boolean;
  blocks: ShellBlock[];
}

export function getShellSubjects(): ShellSubject[] {
  return loadSubjects().map((s) => {
    const questions = loadQuestions(s.id);
    return {
      id: s.id,
      title: s.title,
      mark: s.mark,
      hasLab: s.blocks.some((b) => b.lessons.some((l) => l.href.startsWith("grammar-lab.html"))),
      blocks: s.blocks.map((b) => ({
        id: b.id,
        slug: b.slug,
        title: b.title,
        priority: b.priority,
        topics: b.topics.map((t) => ({ title: t, slug: slugify(t) })),
        questionIds: questions.filter((q) => q.block === b.id).map((q) => q.id),
        legacy: b.lessons.flatMap((l) => (l.legacy ? [l.legacy] : [])),
      })),
    };
  });
}
