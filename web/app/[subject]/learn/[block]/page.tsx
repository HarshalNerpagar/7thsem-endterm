import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { LessonPlayer, LessonPlayerFallback } from "@/components/lesson/lesson-player";
import { href } from "@/components/shell/routes";
import { getBlock, getBlockLesson, getSubject, getSubjects } from "@/lib/content";
import { nextBlockInOrder } from "@/lib/lesson/order";

export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects().flatMap((s) => s.blocks.filter((b) => getBlockLesson(s.id, b.slug)).map((b) => ({ subject: s.id, block: b.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[subject]/learn/[block]">): Promise<Metadata> {
  const { subject, block } = await params;
  return { title: getBlockLesson(subject, block)?.title ?? block };
}

// Lesson player (?stage=watch|walk|practice&step=N&q=N, read client-side in Suspense). Owner: P4.
export default async function LearnPage({ params }: PageProps<"/[subject]/learn/[block]">) {
  const { subject: subjectId, block: slug } = await params;
  const subject = getSubject(subjectId);
  const block = getBlock(subjectId, slug);
  const lesson = getBlockLesson(subjectId, slug);
  if (!block || !lesson) notFound();
  const next = nextBlockInOrder(subject, block);
  const links = {
    notes: href.notes(subjectId, block.slug),
    blockPractice: href.practice(subjectId, `block-${block.id}`),
    next: next && getBlockLesson(subjectId, next.slug) ? { href: href.learn(subjectId, next.slug), title: `${next.id} ${next.title}` } : null,
  };
  return (
    <Suspense fallback={<LessonPlayerFallback title={lesson.title} />}>
      <LessonPlayer lesson={lesson} base={href.learn(subjectId, block.slug)} links={links} />
    </Suspense>
  );
}
