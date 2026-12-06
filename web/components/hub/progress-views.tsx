"use client";

import Link from "next/link";

import { href } from "@/components/shell/routes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { PRIORITY_LABEL, pct, type BlockStats, type TopicRow, type TopicStatus } from "./analytics";
import type { HubBlock, HubSubject } from "./types";

export const STATUS_FILL: Record<TopicStatus, string> = {
  ok: "bg-chart-1",
  weak: "bg-chart-4",
  read: "bg-chart-2",
  none: "bg-border",
};
const STATUS_TEXT: Record<TopicStatus, string> = { ok: "70%+", weak: "below 70%", read: "read", none: "not started" };

export function Legend({ className }: { className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground", className)} aria-label="Legend">
      {(["none", "read", "weak", "ok"] as const).map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2 rounded-full", STATUS_FILL[s])} />
          {STATUS_TEXT[s]}
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------ readiness

/** "Topics at 70%+" with one length bar per block, segmented by topic status. */
export function Readiness({ subject, topics }: { subject: HubSubject; topics: TopicRow[] }) {
  const ok = topics.filter((t) => t.status === "ok").length;
  const max = Math.max(...subject.blocks.map((b) => b.topics.length), 1);
  return (
    <section aria-labelledby="readiness-title" className="h-full rounded-xl border bg-card p-5 shadow-xs dark:shadow-none">
      <h2 id="readiness-title" className="text-sm font-semibold">Readiness</h2>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="text-3xl font-semibold tracking-tight tabular-nums" data-testid="ready-count">{ok}</span>
        <span className="text-sm text-muted-foreground tabular-nums">of {topics.length} topics at 70%+</span>
      </p>
      <ul className="mt-5 space-y-2">
        {subject.blocks.map((b) => {
          const rows = topics.filter((t) => t.block === b);
          const n = (s: TopicStatus) => rows.filter((t) => t.status === s).length;
          const counts = { ok: n("ok"), weak: n("weak"), read: n("read"), none: n("none") };
          const label = `${b.id} ${b.title}: ${counts.ok} at 70%+, ${counts.weak} below 70%, ${counts.read} read, ${counts.none} not started`;
          return (
            <li key={b.id}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href={href.notes(subject.id, b.slug)}
                    aria-label={label}
                    className="group grid grid-cols-[1.5rem_minmax(0,1fr)_2.75rem] items-center gap-2 rounded-sm text-xs"
                  >
                    <span className="font-mono text-muted-foreground tabular-nums group-hover:text-foreground">{b.id}</span>
                    <span className="block h-2" style={{ width: `${(100 * rows.length) / max}%` }}>
                      <span className="flex h-full overflow-hidden rounded-full bg-border/70">
                        {(["ok", "weak", "read"] as const).map((s) =>
                          counts[s] ? (
                            <span key={s} className={cn("h-full transition-[width] duration-300 ease-out", STATUS_FILL[s])} style={{ width: `${(100 * counts[s]) / rows.length}%` }} />
                          ) : null)}
                      </span>
                    </span>
                    <span className="text-right text-muted-foreground tabular-nums">{counts.ok}/{rows.length}</span>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="left">{label}</TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ul>
      <Legend className="mt-5" />
    </section>
  );
}

// ------------------------------------------------------------------ weak topics

export function WeakTopics({ subject, weak }: { subject: HubSubject; weak: TopicRow[] }) {
  return (
    <section aria-labelledby="weak-title" className="flex h-full flex-col rounded-xl border bg-card p-5 shadow-xs dark:shadow-none">
      <div className="flex items-center justify-between gap-3">
        <h2 id="weak-title" className="text-sm font-semibold">Weak topics</h2>
        {weak.length > 0 && (
          <Button asChild variant="outline" size="sm">
            <Link href={href.practice(subject.id, "weak")}>Practice weak topics</Link>
          </Button>
        )}
      </div>
      {weak.length ? (
        <ul className="mt-3 mb-5 divide-y" data-testid="weak-list">
          {weak.map((t) => (
            <li key={`${t.block.id}|${t.topic}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-2.5">
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <Link href={href.notes(subject.id, t.block.slug, t.slug)} className="truncate text-sm font-medium underline-offset-4 hover:underline">
                    {t.topic}
                  </Link>
                  {t.confidentWrong > 0 && (
                    <span className="shrink-0 rounded-sm bg-trap-mark px-1.5 py-px text-[11px] font-medium text-trap">sure but wrong</span>
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">{t.block.id} · {t.block.title} · {t.right}/{t.tried} first try</p>
              </div>
              <span className="text-sm font-medium text-muted-foreground tabular-nums">{Math.round(100 * (t.acc ?? 0))}%</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 mb-5 max-w-[52ch] text-sm text-muted-foreground">
          None yet. Topics show up here once you score below 70% on them, with &ldquo;sure but wrong&rdquo; answers first.
        </p>
      )}
      <p className="mt-auto border-t pt-4 text-xs leading-relaxed text-muted-foreground">
        A topic leaves this list once its first-try score reaches 70%. &ldquo;Sure but wrong&rdquo; means you marked an
        answer as sure and missed it: the most useful mistake to find before the exam.
      </p>
    </section>
  );
}

// ------------------------------------------------------------------ blocks

function HeatStrip({ topics }: { topics: TopicRow[] }) {
  return (
    <div className="flex flex-wrap gap-[3px]" role="list" aria-label={`${topics.length} topics`}>
      {topics.map((t) => (
        <Tooltip key={t.topic}>
          <TooltipTrigger asChild>
            <span
              role="listitem"
              tabIndex={-1}
              aria-label={`${t.topic}: ${STATUS_TEXT[t.status]}${t.tried ? `, ${t.right}/${t.tried} first try` : ""}`}
              className={cn("size-[11px] rounded-[3px] transition-colors duration-300", STATUS_FILL[t.status])}
            />
          </TooltipTrigger>
          <TooltipContent>
            {t.topic}
            <span className="text-background/70"> · {STATUS_TEXT[t.status]}{t.tried ? ` · ${t.right}/${t.tried}` : ""}</span>
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

export function BlockRow({ subject, block, stats }: { subject: HubSubject; block: HubBlock; stats: BlockStats }) {
  const s = subject.id;
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)_15.5rem_14rem] items-center gap-x-5 px-5 py-4 xl:grid-cols-[2rem_minmax(0,1fr)_18rem_15rem]" data-testid={`block-${block.id}`}>
      <span className="font-mono text-sm text-muted-foreground tabular-nums">{block.id}</span>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate font-medium">{block.title}</h3>
          <Badge variant="outline" className="shrink-0 rounded-sm px-1.5 text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
            {PRIORITY_LABEL[block.priority]}
          </Badge>
        </div>
        <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground" title={block.evidence}>{block.evidence}</p>
      </div>
      <div className="min-w-0 space-y-1.5">
        <HeatStrip topics={stats.topics} />
        <p className="text-xs text-muted-foreground tabular-nums">
          {stats.read ? "Notes read" : "Notes not read"} · {stats.tried}/{stats.total} tried{stats.tried ? ` · ${pct(stats.right, stats.tried)}%` : ""}
        </p>
      </div>
      <div className="flex items-center justify-end gap-1">
        {block.hasNotes ? (
          <Button asChild variant="ghost" size="sm"><Link href={href.notes(s, block.slug)}>Notes</Link></Button>
        ) : (
          <span className="px-2.5 text-xs text-muted-foreground">Notes coming</span>
        )}
        {stats.total > 0 && (
          <Button asChild variant="ghost" size="sm"><Link href={href.practice(s, `block-${block.id}`)}>Practice</Link></Button>
        )}
        {block.lesson && (
          <Button asChild variant="ghost" size="sm">
            <Link href={href.learn(s, block.slug)} title={block.lesson.title}>
              Lesson<span aria-hidden className={cn("text-reason", !stats.lessonDone && "invisible")}>✓</span>{stats.lessonDone && <span className="sr-only">, done</span>}
            </Link>
          </Button>
        )}
      </div>
    </li>
  );
}
