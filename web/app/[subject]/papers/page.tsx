import type { Metadata } from "next";

import { chapterOptions, papersReaderDoc } from "@/components/hub/data";
import { NotesReader } from "@/components/hub/notes-reader";
import { getSubject, getSubjects, loadPapers } from "@/lib/content";

export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects().map((s) => ({ subject: s.id }));
}

export const metadata: Metadata = { title: "Past papers" };

// Solved past papers: the past-papers note in the reader (hub.js renders it with renderNotes).
// Each question links the notes of the blocks it draws on.
export default async function PapersPage({ params }: PageProps<"/[subject]/papers">) {
  const { subject: id } = await params;
  const subject = getSubject(id);
  const doc = papersReaderDoc(id);
  if (!doc || !subject.pastPapers) {
    return (
      <div className="mx-auto max-w-[44rem] py-16">
        <h1 className="text-2xl font-semibold tracking-tight">No past papers yet</h1>
        <p className="mt-2 text-muted-foreground">Add a past-papers note for {subject.title} and set <code className="font-mono text-sm">pastPapers</code> in its subject.js.</p>
      </div>
    );
  }
  const papers = loadPapers(id);
  const intro = (
    <ul className="mb-12 divide-y rounded-lg border bg-card" aria-label="Assessments">
      {papers.map((p) => (
        <li key={p.id}>
          <a href={`#${p.id}`} className="flex items-baseline gap-4 px-4 py-3 text-sm transition-colors duration-100 hover:bg-accent/50">
            <span className="min-w-0 flex-1 truncate font-medium">{p.title.replace(/\s*\(.*\)\s*$/, "")}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {p.questions.length} question{p.questions.length === 1 ? "" : "s"}
              {p.marks !== null && ` · ${p.marks} marks`}
              {p.minutes !== null && ` · ${p.minutes} min`}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
  return <NotesReader subject={id} doc={doc} block={null} chapters={chapterOptions(id)} current={subject.pastPapers} intro={intro} />;
}
