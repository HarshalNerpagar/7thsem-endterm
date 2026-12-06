"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/content/types";
import { predictStatus, type PredictStatus } from "@/lib/lesson/logic";
import { lessonHref, plainClick } from "@/lib/lesson/urls";
import type { PredictRecord } from "@/lib/progress/keys";
import { readChecks } from "@/lib/walk/progress";
import type { Walk } from "@/lib/walk/types";
import { cn } from "@/lib/utils";

import type { PracticeLinks } from "@/components/lesson/practice-stage";

import { RichText } from "./rich-text";

const STATUS_LABEL: Record<PredictStatus, string> = {
  first: "Right first try", helped: "After another try", shown: "Answer shown", open: "Not answered",
};

/** End of the v2 walkthrough: concepts covered, checks to look at again (linked), next actions. */
export function Walk2Summary({
  lesson, base, links, navigate,
}: {
  lesson: Lesson & { walk: Walk };
  base: string;
  links: PracticeLinks;
  navigate: (href: string) => void;
}) {
  const walk = lesson.walk;
  const [checks] = useState<Record<string, PredictRecord>>(() => readChecks(lesson.topic, walk));
  const rows = walk.concepts.flatMap((c) => c.scenes.filter((s) => s.kind === "check").map((s) => ({
    scene: s, concept: c, status: predictStatus(checks[s.id]),
  })));
  const missed = rows.filter((r) => r.status !== "first");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  const go = (href: string) => (event: React.MouseEvent) => { if (plainClick(event)) { event.preventDefault(); navigate(href); } };
  const practiceHref = lessonHref(base, { stage: "practice" });
  const count = (s: PredictStatus) => rows.filter((r) => r.status === s).length;

  return (
    <section className="mx-auto w-full max-w-[60rem] space-y-7" aria-labelledby="summary-title" data-testid="walk2-summary">
      <header className="space-y-1">
        <p className="text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">Walkthrough complete</p>
        <h1 id="summary-title" ref={title} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">{walk.title}</h1>
        <p className="text-muted-foreground tabular-nums" data-testid="walk2-summary-counts">
          {walk.concepts.length} concepts · {rows.length} checks · {count("first")} right first try
          {count("helped") > 0 && ` · ${count("helped")} after another try`}
          {count("shown") > 0 && ` · ${count("shown")} shown`}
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
          {missed.length ? "Checks to look at again" : rows.length ? "Every check right on the first try" : "No checks in this walkthrough"}
        </h2>
        {missed.length > 0 && (
          <ol className="divide-y rounded-lg border bg-card" data-testid="walk2-missed">
            {missed.map((r) => {
              const href = `${lessonHref(base, { stage: "walk" })}&scene=${encodeURIComponent(r.scene.id)}`;
              return (
                <li key={r.scene.id}>
                  <a href={href} onClick={go(href)} className="flex items-baseline gap-3 px-4 py-2.5 transition-colors duration-120 hover:bg-accent">
                    <span className="min-w-0 flex-1">
                      <span className="text-muted-foreground">{r.concept.title} · </span>{r.scene.title}
                    </span>
                    <span className={cn("shrink-0 text-xs font-medium", r.status === "helped" ? "text-focus" : "text-muted-foreground")}>{STATUS_LABEL[r.status]}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section aria-labelledby="covered-title" className="space-y-2">
        <h2 id="covered-title" className="text-lg font-semibold">What you covered</h2>
        <ol className="divide-y rounded-lg border bg-card" data-testid="walk2-covered">
          {walk.concepts.map((c, i) => {
            const href = `${lessonHref(base, { stage: "walk" })}&scene=${encodeURIComponent(c.scenes[0]!.id)}&reveal=0`;
            return (
              <li key={c.id} className="flex items-start gap-3 px-4 py-3">
                <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-reason" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <a href={href} onClick={go(href)} className="font-medium hover:underline">{i + 1}. {c.title}</a>
                  <p className="text-sm text-muted-foreground"><RichText text={c.examLine} /></p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </section>
  );
}
