// Server-only entry for pages and layouts. Loaders run during `next build`
// (Server Components) and their results are cached in module scope.
import "server-only";

export * from "./load.ts";
export type * from "./types.ts";

import { lessonForBlock, loadSubject, loadSubjects } from "./load.ts";

export const getSubjects = loadSubjects;

/** Throws during the build for an unknown id; routes only receive ids from generateStaticParams. */
export function getSubject(id: string) {
  return loadSubject(id);
}

export function getBlock(subjectId: string, blockSlugOrId: string) {
  const subject = loadSubject(subjectId);
  return subject.blocks.find((b) => b.slug === blockSlugOrId || b.id === blockSlugOrId);
}

export function getBlockLesson(subjectId: string, blockSlugOrId: string) {
  const block = getBlock(subjectId, blockSlugOrId);
  return block ? lessonForBlock(block) : undefined;
}
