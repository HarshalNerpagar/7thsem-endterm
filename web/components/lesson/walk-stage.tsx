"use client";

import { ArrowLeft, ArrowRight, ChevronRight, Clapperboard } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Kbd } from "@/components/ui/kbd";
import type { Lesson } from "@/lib/content/types";
import { chapterHasRealTime, chapterIndexFor, keepFor, type PredictRecordLike } from "@/lib/lesson/logic";
import { ignoreKey, lessonHref, plainClick } from "@/lib/lesson/urls";
import { cn } from "@/lib/utils";

import { BoardSurface, type BoardHandle, type Reveal } from "./board-surface";
import { PredictWidget, type FinishKind, type PredictHandle } from "./predict-widget";

export interface WalkStageProps {
  lesson: Lesson;
  base: string;
  step: number;
  /** Practice question the learner came from (v1 `q` retry), kept on every link. */
  retryQ: number | null;
  /** The stored predict record for this step, if any. */
  record: PredictRecordLike | undefined;
  fixedDark: boolean;
  navigate: (href: string) => void;
  onPredict: (step: number, record: { first: boolean; tries: number; skipped: boolean }) => void;
}

/** One step of the walkthrough. Remounted per step (key={step}) so predict state resets. */
export function WalkStep({ lesson, base, step, retryQ, record, fixedDark, navigate, onPredict }: WalkStageProps) {
  const total = lesson.steps.length;
  const current = lesson.steps[step - 1]!;
  const p = current.predict;
  const [saved] = useState<PredictRecordLike | null>(() => (p && record && typeof record === "object" ? record : null));
  const [fresh, setFresh] = useState<FinishKind | null>(null);
  const [status, setStatus] = useState("");
  const board = useRef<BoardHandle>(null);
  const predict = useRef<PredictHandle>(null);
  const next = useRef<HTMLAnchorElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  const done = !p || fresh !== null || saved !== null;
  const reveal: Reveal = !p ? "none" : fresh ? "fresh" : saved ? "saved" : "none";
  const last = step === total;
  const keep = keepFor(lesson.steps, step);

  const chapterIndex = chapterIndexFor(lesson.chapters, step);
  const watchPart = lesson.video && chapterIndex >= 0 && chapterHasRealTime(lesson.chapters, chapterIndex)
    ? lessonHref(base, { chapter: chapterIndex + 1, q: retryQ }) : null;

  const stepHref = (n: number) => lessonHref(base, { stage: "walk", step: n, q: retryQ });
  const backHref = step === 1 ? lessonHref(base, { q: retryQ }) : stepHref(step - 1);
  const nextHref = !last ? stepHref(step + 1)
    : retryQ ? lessonHref(base, { stage: "practice", q: retryQ })
    : lessonHref(base, { stage: "walk", step, end: true });
  const nextLabel = !done ? "Answer to continue" : !last ? "Next" : retryQ ? "Return to practice" : "Finish lesson";

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    const top = title.current?.closest("[data-walk]")?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollTo({ top: 0 });
  }, []);

  function finish(kind: FinishKind, tries: number) {
    setFresh(kind);
    setStatus("");
    onPredict(step, { first: kind === "correct" && tries === 1, tries, skipped: kind === "skip" });
    requestAnimationFrame(() => next.current?.focus({ preventScroll: true }));
  }

  function goNext() {
    if (!done) {
      setStatus("Answer the question first, or choose Show me.");
      predict.current?.nudge();
      return;
    }
    navigate(nextHref);
  }

  function goBack() { navigate(backHref); }

  // Keyboard: → Next, ← Back, 1–4 answer (v1 onKey). Stage-level keys live in the player.
  // Layout effects: the listener must swap at commit, before a fast second key press
  // (a passive effect could still run the previous step's handler).
  const keys = useRef({ goNext, goBack });
  useLayoutEffect(() => { keys.current = { goNext, goBack }; });
  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (ignoreKey(event)) return;
      if (event.key === "ArrowRight") { event.preventDefault(); keys.current.goNext(); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); keys.current.goBack(); }
      else if (/^[1-4]$/.test(event.key) && predict.current?.chooseAt(Number(event.key) - 1)) event.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section data-walk={step} aria-labelledby="step-title" className="mx-auto flex w-full max-w-[80rem] flex-1 flex-col gap-4">
      <BoardSurface
        ref={board}
        stepKey={step}
        board={current.board}
        keep={keep}
        reveal={reveal}
        fixedDark={fixedDark}
        className="flex-1"
      />

      <div className="lesson-explain flex flex-col items-start gap-3">
        <h2 id="step-title" ref={title} tabIndex={-1} className="text-xl leading-tight font-semibold tracking-tight outline-none">
          {current.title}
        </h2>
        {current.caption && (
          <div
            className="lesson-caption max-w-[62ch] text-[clamp(1.05rem,1.2vw,1.2rem)] leading-[1.6]"
            data-testid="caption"
            dangerouslySetInnerHTML={{ __html: current.caption }}
          />
        )}
        {current.more && (
          <Collapsible className="max-w-[62ch]">
            <CollapsibleTrigger className="group/why -ml-1 flex items-center gap-1 rounded-sm px-1 text-sm font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" data-testid="why">
              <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-120 group-data-[state=open]/why:rotate-90 motion-reduce:transition-none" />
              Why?
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="lesson-more-body mt-2 leading-relaxed" dangerouslySetInnerHTML={{ __html: current.more }} />
            </CollapsibleContent>
          </Collapsible>
        )}
        {p && (
          <PredictWidget
            ref={predict}
            predict={p}
            seed={`${lesson.topic}:p:${step}`}
            saved={saved}
            onFinish={finish}
            onPoint={(why) => board.current?.point(why)}
          />
        )}
      </div>

      <p className="sr-only" role="status">{status}</p>

      <nav
        aria-label="Walkthrough controls"
        className="sticky bottom-0 z-10 -mx-1 mt-auto flex items-center gap-3 border-t bg-background/95 px-1 py-3"
      >
        <Button asChild variant="outline" className="h-11 px-4">
          <a href={backHref} onClick={(event) => { if (plainClick(event)) { event.preventDefault(); goBack(); } }} data-testid="walk-back">
            <ArrowLeft aria-hidden="true" />Back
          </a>
        </Button>
        <p className={cn("flex-1 text-center text-sm text-muted-foreground", step !== 1 && "invisible")} aria-hidden={step !== 1}>
          <Kbd>←</Kbd> Back · <Kbd>→</Kbd> Next · <Kbd>1</Kbd>–<Kbd>4</Kbd> answer · <Kbd>S</Kbd> Steps · <Kbd>?</Kbd> all keys
        </p>
        {watchPart && (
          <Button asChild variant="ghost" className="h-11 text-muted-foreground">
            <a href={watchPart} onClick={(event) => { if (plainClick(event)) { event.preventDefault(); navigate(watchPart); } }}>
              <Clapperboard aria-hidden="true" />Watch this part
            </a>
          </Button>
        )}
        <Button
          asChild
          className={cn("h-11 min-w-32 px-4", !done && "border-dashed border-border bg-transparent text-muted-foreground hover:bg-transparent")}
          variant={done ? "default" : "outline"}
        >
          <a
            ref={next}
            href={done ? nextHref : undefined}
            role={done ? undefined : "link"}
            tabIndex={0}
            aria-disabled={!done || undefined}
            data-testid="walk-next"
            onClick={(event) => { if (!done || plainClick(event)) { event.preventDefault(); goNext(); } }}
            onKeyDown={(event) => { if (!done && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); goNext(); } }}
          >
            {nextLabel}{done && <ArrowRight aria-hidden="true" />}
          </a>
        </Button>
      </nav>
    </section>
  );
}
