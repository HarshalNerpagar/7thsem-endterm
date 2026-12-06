import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { LessonPlayer, LessonPlayerFallback } from "@/components/lesson/lesson-player";
import { href } from "@/components/shell/routes";
import { getSubjects, lessonForBlock, loadLesson, loadLessons } from "@/lib/content";

// Every lesson.js by its legacy topic id (`lexer`, `automata-basics`, `b03`, ...), including
// the older lessons that are not a block's primary lesson. The v1 lesson topics all use
// the compiler-design progress keys, so they live under the subject that owns those keys.
// Owner: P4.

const LEGACY_SUBJECT_KEY = "compiler-design:progress:v1";

function ownsLegacyLessons(subjectId: string): boolean {
  return getSubjects().some((s) => s.id === subjectId && s.legacyProgressKey === LEGACY_SUBJECT_KEY);
}

export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects()
    .filter((s) => s.legacyProgressKey === LEGACY_SUBJECT_KEY)
    .flatMap((s) => loadLessons().map((l) => ({ subject: s.id, topic: l.topic })));
}

export async function generateMetadata({ params }: PageProps<"/[subject]/learn/topic/[topic]">): Promise<Metadata> {
  const { topic } = await params;
  return { title: loadLesson(topic)?.title ?? topic };
}

export default async function TopicLessonPage({ params }: PageProps<"/[subject]/learn/topic/[topic]">) {
  const { subject: subjectId, topic } = await params;
  const lesson = loadLesson(topic);
  if (!lesson || !ownsLegacyLessons(subjectId)) notFound();
  const subject = getSubjects().find((s) => s.id === subjectId)!;
  // Link back to the block whose lessons include this topic, when there is one.
  const block = subject.blocks.find((b) => b.lessons.some((l) => l.topic === topic))
    ?? subject.blocks.find((b) => lessonForBlock(b)?.topic === topic);
  const links = block
    ? { notes: href.notes(subjectId, block.slug), blockPractice: href.practice(subjectId, `block-${block.id}`), next: null }
    : { notes: null, blockPractice: null, next: null };
  return (
    <Suspense fallback={<LessonPlayerFallback title={lesson.title} />}>
      <LessonPlayer lesson={lesson} base={`/${subjectId}/learn/topic/${topic}/`} links={links} />
    </Suspense>
  );
}
