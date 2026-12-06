"use client";

// End-of-set summary: the score (right first time), the missed items with
// "sure but wrong" first and a note link and lesson link for each, how the set
// split by skill (unaided / retried / shown), the topic table from hub.js, and
// what went onto the review ladder. Calm: counts and links, no celebration.

import Link from "next/link";

import { href } from "@/components/shell/routes";
import { Button } from "@/components/ui/button";
import { missedFirst, outcome, summarizeResults, topicScope, type SessionResult, type SkillOutcome } from "@/lib/analytics";
import type { Question } from "@/lib/content/types";
import type { CatalogBlock } from "@/lib/progress/catalog";
import { dueLabel, nextDue } from "@/lib/progress/review";
import { useNow } from "@/lib/progress/selectors";
import { useProgress } from "@/lib/progress/store";
import { slugify } from "@/lib/slugify";
import { cn } from "@/lib/utils";

import { plainText } from "./rich";
import { SKILL_LABEL } from "./question-card";

interface Props {
  subject: string;
  scope: string;
  results: SessionResult<Question>[];
  blocks: CatalogBlock[];
  /** Set ended early with "End set". */
  partial: boolean;
  onAgain: () => void;
}

const OUTCOMES: { key: SkillOutcome; label: string }[] = [
  { key: "unaided", label: "unaided" },
  { key: "retried", label: "after a retry" },
  { key: "shown", label: "answer shown" },
];

export function ResultsSummary({ subject, scope, results, blocks, partial, onAgain }: Props) {
  const s = summarizeResults(results);
  const missed = missedFirst(results);
  const review = useProgress((st) => st.reviews[subject]);
  const blockOf = (id: string) => blocks.find((b) => b.id === id);
  const skills = (["recognize", "produce", "explain"] as const)
    .map((skill) => {
      const rs = results.filter((r) => r.q.skill === skill);
      return { skill, n: rs.length, by: Object.fromEntries(OUTCOMES.map((o) => [o.key, rs.filter((r) => outcome(r) === o.key).length])) as Record<SkillOutcome, number> };
    })
    .filter((x) => x.n > 0);
  const onLadder = review ? results.filter((r) => review[r.q.id]).length : 0;
  const now = useNow();
  const soonest = review && now ? nextDue(Object.fromEntries(results.flatMap((r) => (review[r.q.id] ? [[r.q.id, review[r.q.id]!]] : []))), now) : null;

  return (
    <div className="space-y-8" data-testid="results">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{partial ? "Set ended early" : "Set complete"}</p>
        <h1 className="text-3xl font-semibold tracking-tight tabular-nums">
          {s.right} of {s.total} right first time
          <span className="ml-3 text-xl font-normal text-muted-foreground">{s.percent}%</span>
        </h1>
        <p className="text-muted-foreground">
          {s.wrong === 0
            ? "Every answer was right on the first check."
            : `${s.wrong} needed a retry or the answer${s.sureWrong ? `, and ${s.sureWrong} of those you marked “sure”. Start with those.` : "."}`}
        </p>
      </header>

      <dl className="grid gap-3 sm:grid-cols-3">
        <Stat value={s.right} label="right first time" />
        <Stat value={s.wrong} label="needed a retry or the answer" />
        <Stat value={s.sureWrong} label="sure but wrong: fix these first" tone={s.sureWrong ? "trap" : undefined} />
      </dl>

      {missed.length > 0 && (
        <section aria-labelledby="missed-title" className="space-y-3">
          <h2 id="missed-title" className="text-lg font-semibold tracking-tight">Review these</h2>
          <ol className="divide-y rounded-lg border bg-card" data-testid="missed">
            {missed.map((r) => {
              const b = blockOf(r.q.block);
              const sure = r.conf === "sure";
              return (
                <li key={r.q.id} className="grid gap-1.5 px-4 py-3" data-sure-wrong={sure || undefined}>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {sure && <span className="rounded-full border border-trap-border bg-trap-mark px-2 py-0.5 font-medium text-trap">sure but wrong</span>}
                    <span>{b ? `${b.id} · ` : ""}{r.q.topic}</span>
                    <span>· {outcome(r) === "shown" ? "answer shown" : "after a retry"}</span>
                  </div>
                  <p className="text-[0.9375rem] leading-relaxed">{plainText(r.q.prompt)}</p>
                  {b && (
                    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <Link className="underline underline-offset-4" href={href.notes(subject, b.slug, slugify(r.q.topic))}>Notes: {r.q.topic}</Link>
                      {b.hasLesson && <Link className="underline underline-offset-4" href={href.learn(subject, b.slug)}>Lesson: {b.title}</Link>}
                      <Link className="text-muted-foreground underline underline-offset-4" href={href.practice(subject, topicScope(b.id, r.q.topic))}>Practice this topic</Link>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          {onLadder > 0 && (
            <p className="text-sm text-muted-foreground">
              {onLadder === 1 ? "This question is" : `These ${onLadder} questions are`} on your review ladder
              {soonest ? <> and come{onLadder === 1 ? "s" : ""} back {dueLabel(soonest, now)}</> : null}. After that: next sitting, then the next day.{" "}
              <Link className="text-foreground underline underline-offset-4" href={href.practice(subject, "review")}>Review set</Link>
            </p>
          )}
        </section>
      )}

      {skills.length > 0 && (
        <section aria-labelledby="skills-title" className="space-y-3">
          <h2 id="skills-title" className="text-lg font-semibold tracking-tight">By skill</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {skills.map(({ skill, n, by }) => (
              <div key={skill} className="rounded-lg border bg-card p-4">
                <p className="text-sm font-semibold">{SKILL_LABEL[skill]} <span className="font-normal text-muted-foreground tabular-nums">· {n}</span></p>
                <dl className="mt-2 space-y-1 text-sm">
                  {OUTCOMES.map((o) => (
                    <div key={o.key} className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">{o.label}</dt>
                      <dd className="tabular-nums">{by[o.key]}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="topics-title" className="space-y-3">
        <h2 id="topics-title" className="text-lg font-semibold tracking-tight">Topics</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 pr-4 font-semibold">Topic</th>
              <th className="py-2 pr-4 font-semibold">First try</th>
              <th className="py-2 font-semibold">Review</th>
            </tr>
          </thead>
          <tbody>
            {s.rows.map((t) => {
              const b = blockOf(t.q.block);
              return (
                <tr key={`${t.q.block}|${t.q.topic}`} className="border-b last:border-0">
                  <td className="py-2 pr-4">{t.q.topic}</td>
                  <td className="py-2 pr-4 tabular-nums">{t.right}/{t.n}</td>
                  <td className="py-2">
                    {t.right < t.n && b
                      ? <Link className="underline underline-offset-4" href={href.notes(subject, b.slug, slugify(t.q.topic))}>Read notes</Link>
                      : <span className="text-muted-foreground">✓</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">
          These checks test recognition and short answers. For written procedures (tables, traces, TAC), also do the past-paper question on paper and compare it with the model answer.
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button size="lg" onClick={onAgain} data-testid="again">{scope === "review" ? "Check the review set again" : "Try this set again"}</Button>
        {s.wrong > 0 && scope !== "weak" && (
          <Button size="lg" variant="outline" asChild><Link href={href.practice(subject, "weak")}>Practice weak topics</Link></Button>
        )}
        <Button size="lg" variant="ghost" asChild><Link href={href.subject(subject)}>Back to Today</Link></Button>
      </div>
    </div>
  );
}

function Stat({ value, label, tone }: { value: number; label: string; tone?: "trap" }) {
  return (
    <div className={cn("rounded-lg border bg-card p-4", tone === "trap" && "border-trap-border bg-trap-bg")}>
      <dt className={cn("text-sm text-muted-foreground", tone === "trap" && "text-trap")}>{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
