"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";

import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/content/types";
import { predictStatus, type PredictRecordLike, type PredictStatus } from "@/lib/lesson/logic";
import { lessonHref, plainClick } from "@/lib/lesson/urls";
import { cn } from "@/lib/utils";

import type { PracticeLinks } from "./practice-stage";

const STATUS_LABEL: Record<PredictStatus, string> = {
  first: "First try", helped: "After help", shown: "Shown", open: "Not answered",
};

/** The last board that carries the exam card: its exam and trap callouts, as HTML. */
function examCard(lesson: Lesson): string {
  for (let i = lesson.steps.length - 1; i >= 0; i--) {
    const board = lesson.steps[i]!.board;
    if (!board.includes("callout--exam")) continue;
    const doc = new DOMParser().parseFromString(`<div>${board}</div>`, "text/html");
    const exam = doc.querySelector(".callout--exam");
    if (!exam) continue;
    const parts = [exam, ...Array.from(doc.querySelectorAll(".callout--trap"))]
      .filter((el, index, all) => all.indexOf(el) === index && !all.some((other) => other !== el && other.contains(el)));
    parts.forEach((el) => el.querySelectorAll(".is-hidden").forEach((item) => item.classList.remove("is-hidden")));
    return `<div class="cd-side">${parts.map((el) => `<div>${el.outerHTML}</div>`).join("")}</div>`;
  }
  return "";
}

/** End-of-lesson summary (learning-ux §5): predict counts, missed predicts, the exam card, next actions. */
export function LessonSummary({
  lesson, base, predicts, links, navigate,
}: {
  lesson: Lesson;
  base: string;
  predicts: Record<number, PredictRecordLike>;
  links: PracticeLinks;
  navigate: (href: string) => void;
}) {
  const rows = lesson.steps
    .map((step, index) => ({ step, n: index + 1 }))
    .filter(({ step }) => step.predict)
    .map(({ step, n }) => ({ n, title: step.title, status: predictStatus(predicts[n]) }));
  const count = (s: PredictStatus) => rows.filter((r) => r.status === s).length;
  const missed = rows.filter((r) => r.status !== "first");
  const card = useMemo(() => examCard(lesson), [lesson]);
  const practiceHref = lessonHref(base, { stage: "practice" });
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  const go = (href: string) => (event: React.MouseEvent) => { if (plainClick(event)) { event.preventDefault(); navigate(href); } };

  return (
    <section className="mx-auto w-full max-w-[60rem] space-y-6" aria-labelledby="summary-title" data-testid="summary">
      <header className="space-y-1">
        <p className="text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">Walkthrough complete</p>
        <h1 id="summary-title" ref={title} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">{lesson.title}</h1>
        <p className="text-muted-foreground tabular-nums" data-testid="summary-counts">
          {rows.length} predicts · {count("first")} first try · {count("helped")} after help · {count("shown")} shown
          {count("open") > 0 && ` · ${count("open")} not answered`}
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild className="h-11 px-5">
          <a href={practiceHref} onClick={go(practiceHref)} data-testid="summary-practice">Practice this block<ArrowRight aria-hidden="true" /></a>
        </Button>
        {links.notes && <Button asChild variant="outline" className="h-11 px-4"><Link href={links.notes}>Read the notes</Link></Button>}
        {links.blockPractice && <Button asChild variant="ghost" className="h-11 px-4"><Link href={links.blockPractice}>Block question bank</Link></Button>}
        {links.next && (
          <Button asChild variant="ghost" className="h-11 px-4 text-muted-foreground">
            <Link href={links.next.href}>Next in Best order: {links.next.title}</Link>
          </Button>
        )}
      </div>

      <section aria-labelledby="missed-title" className="space-y-2">
        <h2 id="missed-title" className="text-lg font-semibold">
          {missed.length ? "Predicts to look at again" : "Every predict right on the first try"}
        </h2>
        {missed.length > 0 && (
          <ol className="divide-y rounded-lg border bg-card" data-testid="missed">
            {missed.map((row) => {
              const href = lessonHref(base, { stage: "walk", step: row.n });
              return (
                <li key={row.n}>
                  <a href={href} onClick={go(href)} className="flex items-baseline gap-3 px-4 py-2.5 transition-colors duration-120 hover:bg-accent">
                    <span className="w-8 shrink-0 font-mono text-sm text-muted-foreground tabular-nums">{row.n}</span>
                    <span className="min-w-0 flex-1">{row.title}</span>
                    <span className={cn("shrink-0 text-xs font-medium",
                      row.status === "helped" ? "text-focus" : "text-muted-foreground")}>{STATUS_LABEL[row.status]}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {card && (
        <section aria-labelledby="exam-title" className="space-y-2">
          <h2 id="exam-title" className="text-lg font-semibold">The exam card</h2>
          <div className="lesson-board" data-testid="exam-card">
            <div className="course-diagram lesson-exam-card" dangerouslySetInnerHTML={{ __html: card }} />
          </div>
        </section>
      )}
    </section>
  );
}
