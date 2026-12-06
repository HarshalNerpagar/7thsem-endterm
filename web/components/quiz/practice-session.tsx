"use client";

// A practice set: picks the questions once progress has loaded (hub.js
// pickQuestions, or the due review items), runs them one at a time, writes each
// answer in v1's shape plus the review ladder, then shows the summary.

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { href } from "@/components/shell/routes";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { pickQuestions, type SessionResult } from "@/lib/analytics";
import type { Question } from "@/lib/content/types";
import type { ProgressCatalog } from "@/lib/progress/catalog";
import { emptyHub, emptyLegacy } from "@/lib/progress/keys";
import { dueIds, dueLabel } from "@/lib/progress/review";
import { useReviewDue } from "@/lib/progress/selectors";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { slugify } from "@/lib/slugify";

import { QuestionCard } from "./question-card";
import { ResultsSummary } from "./results-summary";

interface Session {
  qs: Question[];
  i: number;
  results: SessionResult<Question>[];
  phase: "question" | "results";
  partial: boolean;
  /** bumps on restart so every QuestionCard remounts */
  run: number;
}

const REVIEW_CAP = 20;

function pickSet(catalog: ProgressCatalog, scope: string, pool: Question[]): Question[] {
  const st = useProgress.getState();
  const hub = st.hubs[catalog.id] ?? emptyHub();
  const legacy = catalog.legacyProgressKey ? st.legacy : emptyLegacy();
  if (scope !== "review") return pickQuestions(catalog, scope, pool, hub, legacy);
  const byId = new Map(pool.map((q) => [q.id, q]));
  const sureWrong = (id: string) => { const a = hub.answers[id]; return a && !a.first && a.conf === "sure" ? 0 : 1; };
  return dueIds(st.reviews[catalog.id] ?? {}, Date.now())
    .filter((id) => byId.has(id))
    .map((id, n) => ({ id, n }))
    .sort((a, b) => sureWrong(a.id) - sureWrong(b.id) || a.n - b.n)
    .slice(0, REVIEW_CAP)
    .map(({ id }) => byId.get(id)!);
}

export function PracticeSession({ catalog, scope, title, pool }: { catalog: ProgressCatalog; scope: string; title: string; pool: Question[] }) {
  const hydrated = useHydrated();
  const [session, setSession] = useState<Session | null>(null);
  const answers = useProgress((s) => s.hubs[catalog.id]?.answers);
  const finishQuestion = useProgress((s) => s.finishQuestion);

  const start = (run: number) => {
    setSession({ qs: pickSet(catalog, scope, pool), i: 0, results: [], phase: "question", partial: false, run });
  };

  // Weak and review sets depend on stored progress, so pick once it has loaded
  // (state derived during render; React re-renders before painting).
  if (hydrated && session === null) start(0);

  const current = session?.phase === "question" ? session.qs[session.i] : undefined;
  useEffect(() => { window.scrollTo({ top: 0 }); }, [current?.id, session?.phase]);

  const onFinish = useCallback((r: SessionResult<Question>) => {
    finishQuestion(catalog.id, r.q.id, { first: r.first, conf: r.conf, tries: r.tries ?? 0 });
    setSession((s) => (s ? { ...s, results: [...s.results, r] } : s));
  }, [catalog.id, finishQuestion]);

  const onNext = useCallback(() => {
    setSession((s) => {
      if (!s) return s;
      return s.i + 1 < s.qs.length ? { ...s, i: s.i + 1 } : { ...s, phase: "results" };
    });
  }, []);

  const endEarly = () => setSession((s) => (s ? { ...s, phase: "results", partial: true } : s));

  if (!hydrated || !session) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading practice">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-1 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (session.qs.length === 0) return <EmptySet catalog={catalog} scope={scope} />;

  if (session.phase === "results") {
    return (
      <ResultsSummary
        subject={catalog.id}
        scope={scope}
        results={session.results}
        blocks={catalog.blocks}
        partial={session.partial}
        onAgain={() => start(session.run + 1)}
      />
    );
  }

  const q = current!;
  const block = catalog.blocks.find((b) => b.id === q.block);
  const answered = session.results.length > session.i;
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">Practice › {title}</p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums" data-testid="q-count">
              Question {session.i + 1} of {session.qs.length}
            </h1>
          </div>
          {session.results.length > 0 ? (
            <Button variant="ghost" onClick={endEarly}>End set</Button>
          ) : (
            <Button variant="ghost" asChild><Link href={href.subject(catalog.id)}>Stop</Link></Button>
          )}
        </div>
        <Progress value={(100 * (session.i + (answered ? 1 : 0))) / session.qs.length} aria-label="Set progress" />
      </div>
      <QuestionCard
        key={`${session.run}-${session.i}-${q.id}`}
        q={q}
        blockTitle={block ? `${block.id} ${block.title}` : ""}
        prior={answered ? undefined : answers?.[q.id]}
        links={{
          notes: block ? href.notes(catalog.id, block.slug, slugify(q.topic)) : href.subject(catalog.id),
          lesson: block?.hasLesson ? href.learn(catalog.id, block.slug) : null,
        }}
        isLast={session.i + 1 === session.qs.length}
        onFinish={onFinish}
        onNext={onNext}
      />
    </div>
  );
}

function EmptySet({ catalog, scope }: { catalog: ProgressCatalog; scope: string }) {
  const review = useReviewDue(catalog);
  const copy = scope === "review"
    ? {
      title: "Nothing is due for review",
      body: review.waiting
        ? `${review.waiting} question${review.waiting === 1 ? " is" : "s are"} on the ladder. The next one comes back ${review.nextDue ? dueLabel(review.nextDue, review.now) : "soon"}.`
        : "Questions you miss, or get right only on a retry, come back here after 10 minutes, then next sitting, then the next day.",
    }
    : scope === "weak"
      ? { title: "No weak topics yet", body: "Topics appear here once you score below 70% on them, or miss a question you marked “sure”." }
      : { title: "No questions here yet", body: "This practice set has not been written yet." };
  return (
    <div className="space-y-4 py-6" data-testid="empty">
      <h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="max-w-prose text-muted-foreground">{copy.body}</p>
      <div className="flex flex-wrap gap-2 pt-2">
        <Button size="lg" asChild><Link href={href.practice(catalog.id, "mixed")}>Mixed practice</Link></Button>
        <Button size="lg" variant="ghost" asChild><Link href={href.subject(catalog.id)}>Back to Today</Link></Button>
      </div>
    </div>
  );
}
