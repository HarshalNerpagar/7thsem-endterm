import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { blockReaderDoc, chapterOptions } from "@/components/hub/data";
import { NotesReader } from "@/components/hub/notes-reader";
import { getBlock, getBlockLesson, getSubject, getSubjects, loadNote } from "@/lib/content";

export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects().flatMap((s) => s.blocks.map((b) => ({ subject: s.id, block: b.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[subject]/notes/[block]">): Promise<Metadata> {
  const { subject, block } = await params;
  return { title: loadNote(subject, block)?.title ?? block };
}

// Notes reader (hub.js renderNotes): 68ch prose, contents rail with scroll-spy, chapter switcher.
export default async function NotesPage({ params }: PageProps<"/[subject]/notes/[block]">) {
  const { subject: id, block: slug } = await params;
  const subject = getSubject(id);
  const block = getBlock(id, slug);
  const doc = blockReaderDoc(id, slug);
  if (!block || !doc) notFound();
  const i = subject.blocks.indexOf(block);
  const neighbour = (n: number) => {
    const b = subject.blocks[n];
    return b && loadNote(id, b.slug) ? { slug: b.slug, title: b.title } : undefined;
  };
  return (
    <NotesReader
      subject={id}
      doc={doc}
      block={{ id: block.id, slug: block.slug, title: block.title, evidence: block.evidence, hasLesson: Boolean(getBlockLesson(id, slug)) }}
      prev={neighbour(i - 1)}
      next={neighbour(i + 1)}
      chapters={chapterOptions(id)}
      current={slug}
    />
  );
}
