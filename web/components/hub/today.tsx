"use client";

import Link from "next/link";
import { useEffect, useMemo, useSyncExternalStore } from "react";

import { href, type ReviseTier } from "@/components/shell/routes";
import { Button } from "@/components/ui/button";
import { daysLeft } from "@/lib/days";
import { cn } from "@/lib/utils";

import {
  blockStats, candidates, formatMinutes, topicStats, weakTopics, type Candidate, type TopicRow,
} from "./analytics";
import { ExamCountdown } from "./exam-date";
import { LAST_SUBJECT_KEY } from "./keys";
import { BlockRow, Legend, Readiness, WeakTopics } from "./progress-views";
import type { HubSubject } from "./types";
import { useHub } from "./use-hub";

// "Not now" skips a candidate for this sitting only: sessionStorage, read through an
// external store so the first client render matches the prerendered one.
const skipKey = (s: string) => `study-hub:${s}:not-now`;
const listeners = new Set<() => void>();
const skipStore = {
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  get(s: string): string { try { return window.sessionStorage.getItem(skipKey(s)) ?? "[]"; } catch { return "[]"; } },
  set(s: string, ids: string[]) {
    try { window.sessionStorage.setItem(skipKey(s), JSON.stringify(ids)); } catch { /* ignore */ }
    listeners.forEach((fn) => fn());
  },
};

function useSkipped(subject: string): string[] {
  const raw = useSyncExternalStore(skipStore.subscribe, () => skipStore.get(subject), () => "[]");
  return useMemo(() => { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; } }, [raw]);
}

function DoNow({ subject, list, topics, ready, examDate }: {
  subject: HubSubject; list: Candidate[]; topics: TopicRow[]; ready: boolean; examDate: string;
}) {
  const skipped = useSkipped(subject.id);
  const open = list.filter((c) => !skipped.includes(c.id));
  const step = open[0] ?? list[0];
  const covered = topics.filter((t) => t.read || t.tried).length;
  const practisedN = topics.filter((t) => t.tried).length;
  const mastered = topics.filter((t) => t.status === "ok").length;

  const notNow = () => {
    if (!step) return;
    skipStore.set(subject.id, open.length > 1 ? [...skipped, step.id] : []);
  };

  return (
    <section aria-labelledby="do-now-title" className="rounded-xl border bg-card px-7 py-6 shadow-xs dark:shadow-none" data-testid="do-now">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold tracking-[.06em] text-focus uppercase">Do this now</span>
        <ExamCountdown subject={subject.id} date={examDate} ready={ready} />
      </div>
      <div className={cn("transition-opacity duration-150", ready ? "opacity-100" : "opacity-0")} aria-busy={!ready}>
        <h1 id="do-now-title" className="mt-3 text-2xl font-semibold tracking-tight text-balance">{step?.title ?? "Everything is done"}</h1>
        {step && <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-muted-foreground">{step.why}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {step && (
            <Button asChild className="h-10 px-4 text-sm">
              <Link href={step.primary.href} data-testid="do-now-primary">{step.primary.label}</Link>
            </Button>
          )}
          {step?.secondary && (
            <Button asChild variant="ghost" className="h-10 px-3 text-sm">
              <Link href={step.secondary.href}>{step.secondary.label}</Link>
            </Button>
          )}
          {step && <span className="ml-1 text-sm text-muted-foreground tabular-nums">{formatMinutes(step.minutes)}</span>}
          {list.length > 1 && (
            <button
              type="button"
              onClick={notNow}
              className="ml-auto rounded-sm text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              {open.length > 1 ? "Not now, show the next one" : "Back to the first suggestion"}
            </button>
          )}
        </div>
      </div>
      <p className="mt-6 border-t pt-4 text-sm text-muted-foreground tabular-nums" data-testid="summary-line">
        {ready ? (
          <>{covered}/{topics.length} topics covered · {practisedN} practised · {mastered} at 70%+</>
        ) : <span className="invisible">0/0 topics covered</span>}
      </p>
    </section>
  );
}

const TIERS: { path: (s: string) => string; time: string; what: string }[] = [
  { path: (s) => href.order(s), time: "Best order", what: "The order that earns the most marks" },
  ...([
    ["full", "Full", "Every chapter, concept and worked example"],
    ["day", "1 day", "Every definition and recipe, with a mini example"],
    ["hours", "2 hours", "What earns the most marks, plus top traps"],
    ["minutes", "30 min", "The lines to read in the exam-hall queue"],
  ] as [ReviseTier, string, string][]).map(([t, time, what]) => ({ path: (s: string) => href.revise(s, t), time, what })),
  { path: (s) => href.papers(s), time: "Papers", what: "Every past question, solved her way" },
];

export function Today({ subject }: { subject: HubSubject }) {
  const { hydrated, hub, legacy } = useHub(subject.id);
  const days = hydrated ? daysLeft(hub.examDate) : null;
  const topics = useMemo(() => topicStats(subject, hub, legacy), [subject, hub, legacy]);
  const list = useMemo(() => candidates(subject, hub, legacy, topics, days), [subject, hub, legacy, topics, days]);
  const weak = useMemo(() => weakTopics(topics), [topics]);

  useEffect(() => {
    try { window.localStorage.setItem(LAST_SUBJECT_KEY, subject.id); } catch { /* ignore */ }
  }, [subject.id]);

  return (
    <div className="mx-auto w-full max-w-[72rem] space-y-10 pb-16">
      <DoNow subject={subject} list={list} topics={topics} ready={hydrated} examDate={hub.examDate} />

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-7"><WeakTopics subject={subject} weak={weak} /></div>
        <div className="col-span-12 lg:col-span-5"><Readiness subject={subject} topics={topics} /></div>
      </div>

      <section aria-labelledby="blocks-title">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="blocks-title" className="text-lg font-semibold tracking-tight">Syllabus blocks</h2>
          <Legend />
        </div>
        <ol className="divide-y rounded-xl border bg-card shadow-xs dark:shadow-none">
          {subject.blocks.map((b) => (
            <BlockRow key={b.id} subject={subject} block={b} stats={blockStats(subject, b, hub, legacy, topics)} />
          ))}
        </ol>
      </section>

      <section aria-labelledby="time-title">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="time-title" className="text-lg font-semibold tracking-tight">Revise by time left</h2>
          <span className="text-sm text-muted-foreground">Each sheet is cut from the same chapters.</span>
        </div>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {TIERS.map((t) => (
            <li key={t.time}>
              <Link
                href={t.path(subject.id)}
                className="flex h-full flex-col gap-1 rounded-lg border bg-card p-4 transition-colors duration-100 hover:border-ring hover:bg-accent/40"
              >
                <span className="font-semibold tracking-tight">{t.time}</span>
                <span className="text-sm leading-snug text-muted-foreground">{t.what}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
