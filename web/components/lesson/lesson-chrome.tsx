"use client";

import { ChevronRight, Expand, Keyboard, ListOrdered, Shrink } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Lesson } from "@/lib/content/types";
import { predictStatus, type PredictRecordLike, type PredictStatus } from "@/lib/lesson/logic";
import { lessonHref, plainClick, type Stage } from "@/lib/lesson/urls";
import { cn } from "@/lib/utils";

const STAGES: { id: Stage; label: string; key: string }[] = [
  { id: "watch", label: "Watch", key: "W" },
  { id: "walk", label: "Walk through", key: "W" },
  { id: "practice", label: "Practice", key: "P" },
];

/** Predict tick colours: teal first try, amber after help, grey shown, outline not answered. */
const TICK: Record<PredictStatus, string> = {
  first: "bg-reason border-reason",
  helped: "bg-focus border-focus",
  shown: "bg-muted-foreground/60 border-muted-foreground/60",
  open: "bg-transparent border-muted-foreground/70",
};
const TICK_LABEL: Record<PredictStatus, string> = {
  first: "predict right first try", helped: "predict right after help", shown: "predict shown", open: "predict not answered",
};

// ---------------------------------------------------------------- header

export function StageHeader({
  base, stage, stageHrefs, chapterTitle, step, total, onSteps, onHelp, fullscreen, onFullscreen, navigate, extra, walkLength,
}: {
  base: string;
  stage: Stage;
  stageHrefs: Record<Stage, string>;
  chapterTitle: string | null;
  step: number | null;
  total: number;
  onSteps: () => void;
  onHelp: () => void;
  fullscreen: boolean | null;
  onFullscreen: () => void;
  navigate: (href: string) => void;
  /** Extra header actions (the v2 walkthrough's Glossary button). */
  extra?: ReactNode;
  /** Expected walkthrough length ("about 45 min · 14 concepts"), shown on the Walk through stage. */
  walkLength?: string | null;
}) {
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2" data-base={base}>
      <nav aria-label="Lesson stages" className="inline-flex rounded-lg bg-muted p-0.5" data-testid="stages">
        {STAGES.map((s) => (
          <a
            key={s.id}
            href={stageHrefs[s.id]}
            aria-current={stage === s.id ? "page" : undefined}
            onClick={(event) => { if (plainClick(event)) { event.preventDefault(); navigate(stageHrefs[s.id]); } }}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors duration-120 ease-out hover:text-foreground",
              "aria-[current=page]:bg-background aria-[current=page]:text-foreground aria-[current=page]:shadow-xs dark:aria-[current=page]:shadow-none dark:aria-[current=page]:ring-1 dark:aria-[current=page]:ring-border",
            )}
          >
            {s.label}
          </a>
        ))}
      </nav>
      {step !== null && (
        <p className="min-w-0 truncate text-sm text-muted-foreground tabular-nums" data-testid="where">
          {chapterTitle && <span>{chapterTitle} · </span>}
          <span aria-label={`Step ${step} of ${total}`}>{step}/{total}</span>
          {walkLength && <span> · {walkLength}</span>}
        </p>
      )}
      {step === null && stage === "walk" && walkLength && (
        <p className="min-w-0 truncate text-sm text-muted-foreground tabular-nums" data-testid="walk-length">{walkLength}</p>
      )}
      <div className="ml-auto flex items-center gap-1">
        {extra}
        {stage === "walk" && (
          <Button variant="outline" size="lg" onClick={onSteps} data-testid="open-steps" aria-keyshortcuts="s">
            <ListOrdered aria-hidden="true" />Steps
          </Button>
        )}
        <Button variant="ghost" size="icon-lg" onClick={onHelp} aria-label="Keyboard shortcuts" aria-keyshortcuts="?" title="Keyboard shortcuts (?)">
          <Keyboard aria-hidden="true" />
        </Button>
        {fullscreen !== null && (
          <Button variant="ghost" size="icon-lg" onClick={onFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} aria-keyshortcuts="f" title="Full screen (F)">
            {fullscreen ? <Shrink aria-hidden="true" /> : <Expand aria-hidden="true" />}
          </Button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- step ticks

/** A thin row of ticks, one per step. Predict ticks are coloured by their record; it doubles as a scrubber. */
export function StepTicks({
  lesson, base, step, retryQ, predicts, navigate,
}: {
  lesson: Lesson;
  base: string;
  step: number | null;
  retryQ: number | null;
  predicts: Record<number, PredictRecordLike>;
  navigate: (href: string) => void;
}) {
  return (
    <ol className="flex h-4 w-full items-center gap-[3px]" aria-label="Steps" data-testid="ticks">
      {lesson.steps.map((s, index) => {
        const n = index + 1;
        const status = s.predict ? predictStatus(predicts[n]) : null;
        const href = lessonHref(base, { stage: "walk", step: n, q: retryQ });
        const current = n === step;
        return (
          <li key={n} className="flex h-full min-w-0 flex-1">
            <a
              href={href}
              onClick={(event) => { if (plainClick(event)) { event.preventDefault(); navigate(href); } }}
              aria-current={current ? "step" : undefined}
              aria-label={`Step ${n}: ${s.title}${status ? `, ${TICK_LABEL[status]}` : ""}`}
              title={`${n}. ${s.title}`}
              data-status={status ?? undefined}
              className="group flex h-full w-full items-center"
            >
              <span
                className={cn(
                  "block w-full rounded-full transition-[height,background-color] duration-300 ease-out",
                  status ? cn("h-2 border", TICK[status]) : "h-1 bg-border group-hover:bg-muted-foreground/50",
                  current && "h-3.5! bg-foreground! border-foreground!",
                )}
              />
            </a>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------- steps sheet

export function StepsSheet({
  open, onOpenChange, lesson, base, step, retryQ, predicts, navigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lesson: Lesson;
  base: string;
  step: number | null;
  retryQ: number | null;
  predicts: Record<number, PredictRecordLike>;
  navigate: (href: string) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const current = list.current?.querySelector<HTMLElement>('[aria-current="step"]');
      current?.scrollIntoView({ block: "center" });
      current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[22rem] gap-0 sm:max-w-[22rem]" data-testid="steps-sheet">
        <SheetHeader className="border-b">
          <SheetTitle>Steps</SheetTitle>
          <SheetDescription>{lesson.title} · {lesson.steps.length} steps</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          <ol ref={list} className="text-sm">
            {lesson.steps.map((s, index) => {
              const n = index + 1;
              const heads = lesson.chapters.filter((c) => c.step === n);
              const status = s.predict ? predictStatus(predicts[n]) : null;
              const href = lessonHref(base, { stage: "walk", step: n, q: retryQ });
              return (
                <li key={n}>
                  {heads.map((c) => (
                    <p key={c.title} className="mx-2 mt-4 mb-1 text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">{c.title}</p>
                  ))}
                  <a
                    href={href}
                    aria-current={n === step ? "step" : undefined}
                    onClick={(event) => {
                      if (!plainClick(event)) return;
                      event.preventDefault();
                      onOpenChange(false);
                      navigate(href);
                    }}
                    className="grid min-h-10 grid-cols-[1.75rem_minmax(0,1fr)_auto] items-baseline gap-1 rounded-md px-2 py-2 leading-snug transition-colors duration-120 hover:bg-accent aria-[current=step]:bg-accent aria-[current=step]:font-semibold"
                  >
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">{n}</span>
                    <span>{s.title}</span>
                    {status && <span aria-label={TICK_LABEL[status]} className={cn("size-2 rounded-full border", TICK[status])} />}
                  </a>
                </li>
              );
            })}
          </ol>
          {lesson.sources.length > 0 && (
            <Collapsible className="mx-2 mt-5 border-t pt-3 text-sm text-muted-foreground">
              <CollapsibleTrigger className="group/src flex items-center gap-1 rounded-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-120 group-data-[state=open]/src:rotate-90 motion-reduce:transition-none" />
                Instructor sources
              </CollapsibleTrigger>
              <CollapsibleContent>
              <ul className="mt-2 space-y-2">
                {lesson.sources.map((source) => (
                  <li key={source.name}><strong className="font-semibold text-foreground">{source.name}</strong> · {source.detail}</li>
                ))}
              </ul>
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------- keyboard help

const KEYS: { group: string; keys: [string[], string][] }[] = [
  { group: "Anywhere", keys: [
    [["W"], "Switch between Watch and Walk through"],
    [["P"], "Practice"],
    [["?"], "This list"],
    [["Esc"], "Close a panel"],
  ] },
  { group: "Walk through", keys: [
    [["←", "→"], "Previous and next step"],
    [["1", "2", "3", "4"], "Choose a predict option"],
    [["S"], "Steps outline"],
    [["F"], "Full screen"],
  ] },
  { group: "Watch (film)", keys: [
    [["Space", "K"], "Play or pause"],
    [["J", "L"], "Back or forward 5 seconds"],
    [["←", "→"], "Back or forward 5 seconds"],
    [["↑", "↓"], "Volume up or down"],
    [["<", ">"], "Slower or faster"],
    [["M"], "Mute"],
    [["F"], "Full screen"],
  ] },
];

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Keys are ignored while you type in an answer box.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {KEYS.map(({ group, keys }) => (
            <section key={group}>
              <h3 className="mb-1.5 text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">{group}</h3>
              <dl className="grid grid-cols-[7rem_1fr] items-center gap-x-4 gap-y-2">
                {keys.map(([list, what]) => (
                  <div key={what} className="contents">
                    <dt className="flex gap-1">{list.map((k) => <Kbd key={k}>{k}</Kbd>)}</dt>
                    <dd className="text-sm">{what}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
