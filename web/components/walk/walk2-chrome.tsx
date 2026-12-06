"use client";

import { useEffect, useRef } from "react";

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { predictStatus, type PredictStatus } from "@/lib/lesson/logic";
import type { PredictRecord } from "@/lib/progress/keys";
import { firstUses, flatScenes, glossaryKey } from "@/lib/walk/model";
import type { SceneKind, Walk } from "@/lib/walk/types";
import { cn } from "@/lib/utils";

export const KIND_LABEL: Record<SceneKind, string> = {
  why: "Why", picture: "Picture it", build: "Build", name: "Name it", watchout: "Watch out",
  try: "Try it", check: "Check", recap: "Recap", exam: "Exam line",
};

const DOT: Record<PredictStatus, string> = {
  first: "bg-reason border-reason",
  helped: "bg-focus border-focus",
  shown: "bg-muted-foreground/60 border-muted-foreground/60",
  open: "bg-transparent border-muted-foreground/70",
};
const DOT_LABEL: Record<PredictStatus, string> = {
  first: "right first try", helped: "right after another try", shown: "answer shown", open: "not answered",
};

// ---------------------------------------------------------------- concept ticks

/** One tick per concept; the current one fills by scene and is named beside the ticks. */
export function ConceptTicks({ walk, flat, onJump }: { walk: Walk; flat: number; onJump: (flat: number) => void }) {
  const scenes = flatScenes(walk.concepts);
  const pos = scenes[flat]!;
  const current = walk.concepts[pos.concept]!;
  return (
    <div className="flex min-w-0 items-center gap-4" data-testid="walk2-ticks">
      <p className="min-w-0 shrink-0 truncate text-sm text-muted-foreground tabular-nums" data-testid="walk2-where">
        <span>Concept {pos.concept + 1} of {walk.concepts.length}</span>
        <span className="font-semibold text-foreground"> · {current.title}</span>
      </p>
      <ol className="flex h-4 min-w-0 flex-1 items-center gap-1" aria-label="Concepts">
        {walk.concepts.map((c, ci) => {
          const first = scenes.find((p) => p.concept === ci)!.flat;
          const done = ci < pos.concept;
          const here = ci === pos.concept;
          const fill = here ? ((pos.scene + 1) / c.scenes.length) * 100 : done ? 100 : 0;
          return (
            <li key={c.id} className="flex h-full min-w-0 flex-1">
              <button
                type="button"
                onClick={() => onJump(first)}
                aria-current={here ? "step" : undefined}
                aria-label={`Concept ${ci + 1}: ${c.title}${done ? ", done" : ""}`}
                title={`${ci + 1}. ${c.title}`}
                className="group flex h-full w-full items-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className={cn("relative block w-full overflow-hidden rounded-full bg-border transition-[height] duration-200", here ? "h-2.5" : "h-1.5 group-hover:bg-muted-foreground/50")}>
                  <span className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ease-out", here ? "bg-foreground" : "bg-muted-foreground/70")} style={{ width: `${fill}%` }} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------- steps sheet

export function Walk2StepsSheet({
  open, onOpenChange, walk, flat, checks, onJump,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  walk: Walk;
  flat: number;
  checks: Record<string, PredictRecord>;
  onJump: (flat: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const el = list.current?.querySelector<HTMLElement>('[aria-current="step"]');
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [open]);
  const scenes = flatScenes(walk.concepts);
  const total = scenes.length;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[24rem] gap-0 sm:max-w-[24rem]" data-testid="walk2-steps">
        <SheetHeader className="border-b">
          <SheetTitle>Steps</SheetTitle>
          <SheetDescription>{walk.concepts.length} concepts · {total} screens</SheetDescription>
        </SheetHeader>
        <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {walk.concepts.map((c, ci) => (
            <section key={c.id} className="mt-4">
              <h3 className="mx-2 mb-1 text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">
                {ci + 1}. {c.title}
              </h3>
              <ol className="text-sm">
                {c.scenes.map((s, si) => {
                  const f = scenes.find((p) => p.concept === ci && p.scene === si)!.flat;
                  const status = s.kind === "check" ? predictStatus(checks[s.id]) : null;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        aria-current={f === flat ? "step" : undefined}
                        onClick={() => { onOpenChange(false); onJump(f); }}
                        className="grid min-h-10 w-full grid-cols-[5.5rem_minmax(0,1fr)_auto] items-baseline gap-2 rounded-md px-2 py-2 text-left leading-snug transition-colors duration-120 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-[current=step]:bg-accent aria-[current=step]:font-semibold"
                      >
                        <span className={cn("text-xs font-medium text-muted-foreground", s.kind === "exam" && "text-exam", s.kind === "watchout" && "text-trap")}>{KIND_LABEL[s.kind]}</span>
                        <span>{s.title}</span>
                        {status && <span aria-label={DOT_LABEL[status]} className={cn("size-2 rounded-full border", DOT[status])} />}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------- glossary sheet

/** Terms taught so far: glossary entries whose first **bold** use is at or before this screen. */
export function taughtTerms(walk: Walk, flat: number): { term: string; def: string; at: number }[] {
  const out = new Map<string, { term: string; def: string; at: number }>();
  for (const [bold, at] of firstUses(walk)) {
    if (at > flat) continue;
    const key = glossaryKey(walk.glossary, bold);
    if (key && !out.has(key)) out.set(key, { term: key, def: walk.glossary[key]!, at });
  }
  return [...out.values()].sort((a, b) => a.at - b.at);
}

export function GlossarySheet({ open, onOpenChange, walk, flat }: { open: boolean; onOpenChange: (open: boolean) => void; walk: Walk; flat: number }) {
  const terms = taughtTerms(walk, flat);
  const total = Object.keys(walk.glossary).length;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[26rem] gap-0 sm:max-w-[26rem]" data-testid="walk2-glossary">
        <SheetHeader className="border-b">
          <SheetTitle>Terms so far</SheetTitle>
          <SheetDescription>{terms.length} of {total} terms in this block</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {terms.length === 0 ? (
            <p className="text-muted-foreground">No terms yet. Each new term is added here when the walkthrough names it.</p>
          ) : (
            <dl className="space-y-4">
              {terms.map((t) => (
                <div key={t.term}>
                  <dt className="font-semibold">{t.term}</dt>
                  <dd className="mt-0.5 leading-relaxed text-muted-foreground">{t.def}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
