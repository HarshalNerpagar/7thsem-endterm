// Server-only helpers for progress. Import from "@/lib/progress/server" in Server
// Components, then pass the result to client components that call the selectors.
import "server-only";

import { getBlockLesson, loadNotes, loadQuestions, loadSubject } from "../content/index.ts";
import { buildCatalog, type ProgressCatalog } from "./catalog.ts";

const cache = new Map<string, ProgressCatalog>();

/** The ProgressCatalog for one subject (memoised for the build). */
export function getProgressCatalog(subjectId: string): ProgressCatalog {
  let catalog = cache.get(subjectId);
  if (!catalog) {
    const subject = loadSubject(subjectId);
    catalog = buildCatalog(subject, loadQuestions(subjectId), {
      noteSlugs: loadNotes(subjectId).map((n) => n.slug),
      lessonBlocks: subject.blocks.filter((b) => getBlockLesson(subjectId, b.slug)).map((b) => b.slug),
    });
    cache.set(subjectId, catalog);
  }
  return catalog;
}
