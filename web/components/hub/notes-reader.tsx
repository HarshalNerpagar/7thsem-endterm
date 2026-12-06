"use client";

import "@/styles/notes.css";

import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useEffect, useRef } from "react";
import { toast } from "sonner";

import { href } from "@/components/shell/routes";
import { Button } from "@/components/ui/button";
import { useProgress } from "@/lib/progress/store";

import { ChapterSwitcher, PageRail, Segmented, revealAnchor, useHashReveal, useScrollSpy } from "./reader-parts";
import type { ChapterOption, ReaderDoc } from "./types";
import { useHub } from "./use-hub";

interface BlockInfo { id: string; slug: string; title: string; evidence: string; hasLesson: boolean }
interface Neighbour { slug: string; title: string }

// Last heading in view per chapter, for "Jump back". Not part of v1's progress export.
const posKey = (subject: string) => `study-hub:${subject}:notes-pos`;
function readPositions(subject: string): Record<string, string> {
  try { return JSON.parse(window.localStorage.getItem(posKey(subject)) ?? "{}") ?? {}; } catch { return {}; }
}
function savePosition(subject: string, slug: string, id: string | null) {
  try {
    const all = readPositions(subject);
    if (id) all[slug] = id; else delete all[slug];
    window.localStorage.setItem(posKey(subject), JSON.stringify(all));
  } catch { /* ignore */ }
}

/** The notes HTML never changes after the build, so it renders once. */
const Prose = memo(function Prose({ html, innerRef }: { html: string; innerRef: React.RefObject<HTMLDivElement | null> }) {
  return <div ref={innerRef} className="notes-prose" data-testid="prose" dangerouslySetInnerHTML={{ __html: html }} />;
});

export function NotesReader({
  subject, doc, block, prev, next, chapters, current, intro,
}: {
  subject: string;
  doc: ReaderDoc;
  block: BlockInfo | null;
  prev?: Neighbour;
  next?: Neighbour;
  chapters: ChapterOption[];
  current: string;
  /** Rendered between the title and the prose (the papers overview). */
  intro?: React.ReactNode;
}) {
  const router = useRouter();
  const prose = useRef<HTMLDivElement>(null);
  const active = useScrollSpy(prose);
  const { hydrated, hub } = useHub(subject);
  const markRead = useProgress((s) => s.markRead);
  const isRead = Boolean(block && hub.read[block.slug]);
  useHashReveal();

  // Resume: remember the heading in view; on a plain open, offer to jump back to it.
  useEffect(() => {
    if (active) savePosition(subject, doc.slug, active);
  }, [subject, doc.slug, active]);
  useEffect(() => {
    if (window.location.hash) return;
    const saved = readPositions(subject)[doc.slug];
    const first = doc.sections[0]?.id;
    if (!saved || saved === first || !document.getElementById(saved)) return;
    const title = doc.sections.flatMap((s) => [s, ...s.children]).find((h) => h.id === saved)?.title ?? "where you left off";
    const id = toast("Continue where you left off?", {
      description: title,
      duration: 8000,
      action: { label: "Jump back", onClick: () => { history.replaceState(null, "", `#${saved}`); revealAnchor(saved); } },
    });
    return () => { toast.dismiss(id); };
  }, [subject, doc.slug, doc.sections]);

  const toggleRead = () => {
    if (!block) return;
    markRead(subject, block.slug, !isRead);
    toast(isRead ? "Marked as not read" : "Marked as read");
  };
  const readAndContinue = () => {
    if (!block) return;
    markRead(subject, block.slug, true);
    router.push(next ? href.notes(subject, next.slug) : href.subject(subject));
  };

  const hasRecipe = doc.sections.some((s) => s.id === "exam-recipe");

  return (
    <div className="mx-auto grid w-full max-w-[64rem] grid-cols-[minmax(0,44rem)_13rem] justify-center gap-x-14 pb-24 xl:grid-cols-[minmax(0,44rem)_14rem]">
      <article className="min-w-0">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-3">
          <ChapterSwitcher options={chapters} value={current} />
          {block && (
            <Segmented
              label="Depth"
              items={[
                { label: "Full", href: href.notes(subject, block.slug), active: true },
                { label: "1-day", href: `${href.revise(subject, "day")}#${block.slug}` },
                { label: "2-hour", href: `${href.revise(subject, "hours")}#${block.slug}` },
                { label: "30-min", href: `${href.revise(subject, "minutes")}#${block.slug}` },
              ]}
            />
          )}
        </div>
        <header className="mb-10">
          <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-balance">{doc.title}</h1>
          {block?.evidence && (
            <p className="mt-3 max-w-[60ch] text-[15px] text-muted-foreground">
              <span className="font-medium text-foreground">Asked before:</span> {block.evidence}
            </p>
          )}
        </header>

        {intro}
        <Prose html={doc.html} innerRef={prose} />

        {block && (
          <nav aria-label="Chapters" className="mt-16 flex items-center justify-between gap-3 border-t pt-6 np-noprint">
            {prev ? (
              <Button asChild variant="ghost" className="h-10 max-w-[45%] px-3">
                <Link href={href.notes(subject, prev.slug)}><span aria-hidden>←</span><span className="truncate">{prev.title}</span></Link>
              </Button>
            ) : <span />}
            {hydrated && (!isRead ? (
              <Button className="h-10 px-4" onClick={readAndContinue} data-testid="read-next">
                Mark read{next ? " and continue" : ""}
              </Button>
            ) : next ? (
              <Button asChild className="h-10 max-w-[55%] px-4">
                <Link href={href.notes(subject, next.slug)}><span className="truncate">{next.title}</span><span aria-hidden>→</span></Link>
              </Button>
            ) : (
              <Button asChild className="h-10 px-4"><Link href={href.subject(subject)}>Back to Today</Link></Button>
            ))}
          </nav>
        )}
      </article>

      <aside className="min-w-0">
        <PageRail
          sections={doc.sections}
          active={active}
          lead={hasRecipe ? (
            <a href="#exam-recipe" className="mb-3 block rounded-sm text-[13px] font-medium text-exam hover:underline underline-offset-4">
              Exam recipe <span aria-hidden>↓</span>
            </a>
          ) : undefined}
        >
          {block ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={toggleRead}
                aria-pressed={isRead}
                disabled={!hydrated}
                data-testid="mark-read"
              >
                {isRead ? <><Check aria-hidden className="text-reason" />Read</> : "Mark chapter read"}
              </Button>
              <p><Link href={href.practice(subject, `block-${block.id}`)} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Practice this block →</Link></p>
              {block.hasLesson && (
                <p><Link href={href.learn(subject, block.slug)} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Open the lesson →</Link></p>
              )}
            </>
          ) : (
            <p><Link href={href.practice(subject, "mixed")} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Mixed practice →</Link></p>
          )}
        </PageRail>
      </aside>
    </div>
  );
}
