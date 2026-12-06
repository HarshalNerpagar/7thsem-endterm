"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { href } from "@/components/shell/routes";
import { parseWalkRecent, setItem, useStoredValue, WALK_RECENT_KEY } from "@/components/shell/shell-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { emptyLegacy } from "@/lib/progress/keys";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { cn } from "@/lib/utils";

import { walkProgress, type WalkProgress } from "./progress";
import type { WalkthroughBlock, WalkthroughSubject } from "./types";

const SORT_KEY = "study:walkthroughs-sort:v1";
type Sort = "syllabus" | "best";
const EMPTY_LEGACY = emptyLegacy();
const TOGGLE_ITEM = "px-3 text-muted-foreground data-[state=on]:border-ring data-[state=on]:bg-accent data-[state=on]:text-foreground";

function sizeLine(block: WalkthroughBlock): string {
  const w = block.walk;
  if (!w) return "";
  const size = w.kind === "new"
    ? `${w.concepts.length} concepts · ${w.parts.length} scenes`
    : `${w.steps} steps`;
  return `about ${w.minutes} min · ${size}`;
}

function ProgressLine({ progress, hydrated }: { progress: WalkProgress | null; hydrated: boolean }) {
  const p = hydrated ? progress : null;
  const started = p && p.state !== "none";
  return (
    <div className={cn("mt-4 space-y-1.5", !started && "invisible")} aria-hidden={!started} data-testid="walk-progress">
      <div className="flex items-baseline justify-between gap-3 text-[13px] tabular-nums">
        <span className={cn("font-medium", p?.state === "done" ? "text-reason" : "text-foreground")}>
          {p?.state === "done" && <Check className="mr-1 inline size-3.5 -translate-y-px" aria-hidden />}
          {p?.label || "Not started"}
        </span>
        {p?.left !== null && p?.left !== undefined && <span className="text-muted-foreground">about {p.left} min left</span>}
      </div>
      <Progress
        value={Math.round((p?.fraction ?? 0) * 100)}
        aria-label="Walkthrough progress"
        className={cn("h-1", p?.state === "done" && "[&>[data-slot=progress-indicator]]:bg-chart-1")}
      />
    </div>
  );
}

function WalkCard({ subject, block, step, progress, hydrated }: {
  subject: string; block: WalkthroughBlock; step: number | null; progress: WalkProgress | null; hydrated: boolean;
}) {
  const w = block.walk;
  const to = progress?.href ?? `${href.learn(subject, block.slug)}?stage=walk`;
  const action = hydrated && progress ? progress.action : "Start";
  return (
    <li
      className="flex flex-col rounded-xl border bg-card px-5 py-4 transition-colors hover:border-ring/60"
      data-testid="walk-card" data-block={block.id} data-state={hydrated ? progress?.state ?? "missing" : "pending"}
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
        <span className="font-mono">{block.id}</span>
        {step !== null && <span>· Best order {step}</span>}
        {w?.kind === "new" && (
          <Badge variant="outline" className="ml-auto rounded-sm px-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase" data-testid="walk-new">
            New
          </Badge>
        )}
      </div>
      <h2 className="mt-1 text-[17px] leading-snug font-semibold tracking-tight">{block.title}</h2>
      <p className="mt-1 text-[13px] text-muted-foreground tabular-nums" data-testid="walk-size">
        {w ? <>{w.kind === "new" ? "Walkthrough" : "Classic walkthrough"} · {sizeLine(block)}</> : "No walkthrough yet"}
      </p>
      <div className="mt-auto flex items-end gap-4">
        <div className="min-w-0 flex-1"><ProgressLine progress={progress} hydrated={hydrated} /></div>
        {w && (
          <Button asChild variant="outline" size="sm" className={cn("shrink-0", !hydrated && "invisible")}>
            <Link href={to} aria-label={`${action} walkthrough ${block.id} ${block.title}`} data-testid="walk-action">{action}</Link>
          </Button>
        )}
      </div>
    </li>
  );
}

function ContinueCard({ block, progress }: { block: WalkthroughBlock; progress: WalkProgress }) {
  return (
    <section
      className="mb-8 rounded-xl border border-l-[3px] border-focus-border border-l-focus-border bg-focus-bg px-6 py-5"
      aria-labelledby="walk-continue-title" data-testid="walk-continue" data-block={block.id}
    >
      <p className="text-xs font-semibold tracking-[.07em] text-focus uppercase">Continue where you left off</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="min-w-0 flex-1">
          <h2 id="walk-continue-title" className="text-xl font-semibold tracking-tight">
            <span className="mr-2 font-mono text-base text-muted-foreground">{block.id}</span>{block.title}
          </h2>
          <p className="mt-1 text-[15px] text-muted-foreground tabular-nums">
            {progress.label}
            {progress.detail && <>: <span className="text-foreground">{progress.detail}</span></>}
            {progress.left !== null && <> · about {progress.left} min left</>}
          </p>
          <Progress value={Math.round(progress.fraction * 100)} aria-label="Walkthrough progress" className="mt-3 h-1 max-w-md bg-background" />
        </div>
        <Button asChild size="lg" className="h-10 px-5">
          <Link href={progress.href} data-testid="walk-continue-action">
            {progress.action} <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  );
}

/** Every block's walkthrough, one action per card; the last one opened leads the page. */
export function WalkthroughsPage({ subject }: { subject: WalkthroughSubject }) {
  const hydrated = useHydrated();
  const legacyStore = useProgress((s) => s.legacy);
  const legacy = hydrated ? legacyStore : EMPTY_LEGACY;
  const sort: Sort = useStoredValue(SORT_KEY) === "best" ? "best" : "syllabus";
  const recentRaw = useStoredValue(WALK_RECENT_KEY);

  const progress = useMemo(() => {
    const out = new Map<string, WalkProgress | null>();
    for (const b of subject.blocks) out.set(b.id, hydrated ? walkProgress(subject.id, b, legacy) : null);
    return out;
  }, [subject, hydrated, legacy]);

  const bestStep = useMemo(() => new Map(subject.order.map((id, i) => [id, i + 1])), [subject.order]);
  const blocks = useMemo(() => {
    if (sort === "syllabus") return subject.blocks;
    const byId = new Map(subject.blocks.map((b) => [b.id, b]));
    return subject.order.map((id) => byId.get(id)!).filter(Boolean);
  }, [sort, subject]);

  // The last walkthrough opened, else the first one started but unfinished in Best order.
  const continueBlock = useMemo(() => {
    if (!hydrated) return null;
    const recent = parseWalkRecent(recentRaw, subject.id);
    const bySlug = recent ? subject.blocks.find((b) => b.slug === recent.block && b.walk) : undefined;
    if (bySlug && progress.get(bySlug.id)?.state !== "none") return bySlug;
    for (const id of subject.order) {
      const b = subject.blocks.find((x) => x.id === id);
      if (b && progress.get(b.id)?.state === "started") return b;
    }
    return null;
  }, [hydrated, recentRaw, subject, progress]);

  const withWalk = subject.blocks.filter((b) => b.walk);
  const done = hydrated ? withWalk.filter((b) => progress.get(b.id)?.state === "done").length : 0;
  const total = withWalk.reduce((n, b) => n + (b.walk?.minutes ?? 0), 0);

  return (
    <div className="mx-auto w-full max-w-[64rem] pb-24">
      <header className="mb-8">
        <p className="mb-2 text-xs font-semibold tracking-[.07em] text-muted-foreground uppercase">Learn</p>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.02em]">Walkthroughs</h1>
          <span className={cn("text-sm text-muted-foreground tabular-nums", !hydrated && "invisible")} data-testid="walk-count">
            {done} of {withWalk.length} done
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <p className="max-w-[60ch] text-[15px] leading-relaxed text-muted-foreground">
            The textbook you can touch: each block explained step by step with an animated board. Open any block;
            it picks up where you stopped. All {withWalk.length} take about {Math.round(total / 60 * 2) / 2} hours.
          </p>
          <ToggleGroup
            type="single" variant="outline" size="sm" value={sort}
            onValueChange={(v) => { if (v) setItem(SORT_KEY, v); }}
            aria-label="Sort blocks" data-testid="walk-sort"
          >
            <ToggleGroupItem value="syllabus" className={TOGGLE_ITEM}>Syllabus</ToggleGroupItem>
            <ToggleGroupItem value="best" className={TOGGLE_ITEM}>Best order</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </header>

      {continueBlock && progress.get(continueBlock.id) && (
        <ContinueCard block={continueBlock} progress={progress.get(continueBlock.id)!} />
      )}

      <ul className="grid gap-3 md:grid-cols-2" data-testid="walk-list" data-sort={sort}>
        {blocks.map((b) => (
          <WalkCard key={b.id} subject={subject.id} block={b} step={sort === "best" ? bestStep.get(b.id) ?? null : null} progress={progress.get(b.id) ?? null} hydrated={hydrated} />
        ))}
      </ul>
    </div>
  );
}
