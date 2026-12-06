"use client";

import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { Check, Lesson } from "@/lib/content/types";
import {
  isAssisted, isEmptyAnswer, optionOrder, score, summarizeChecks, validNumber, type Answer, type AttemptLike,
} from "@/lib/lesson/logic";
import { lessonHref, plainClick } from "@/lib/lesson/urls";
import { useProgress, type CheckAttempt } from "@/lib/progress";
import { cn } from "@/lib/utils";

export interface PracticeLinks {
  /** "Next in Best order" target, if any. */
  next?: { href: string; title: string } | null;
  /** The hub's practice set for this block. */
  blockPractice?: string | null;
  notes?: string | null;
}

interface Props {
  lesson: Lesson;
  base: string;
  q: number | null;
  report: boolean;
  attempts: Record<number, CheckAttempt>;
  links: PracticeLinks;
  navigate: (href: string) => void;
}

const optionRow =
  "flex cursor-pointer items-baseline gap-3 rounded-lg border px-3 py-2.5 transition-colors duration-120 hover:bg-accent data-checked:border-foreground data-checked:bg-accent";

const navLink = (navigate: (href: string) => void, href: string) => (event: React.MouseEvent) => {
  if (plainClick(event)) { event.preventDefault(); navigate(href); }
};

/** v1 publish(): record { earned, checked, possible } in compiler-design:progress:v1. */
function publish(lesson: Lesson, attempts: Record<number, AttemptLike | undefined>) {
  const items = summarizeChecks(lesson.checks, attempts);
  const earned = items.filter((item) => item.correct).length;
  const checked = items.filter((item) => item.checked).length;
  useProgress.getState().recordScore(lesson.topic, earned, checked, items.length);
  return { items, earned, checked };
}

export function PracticeStage(props: Props) {
  const { lesson } = props;
  if (!lesson.checks.length) {
    return (
      <section className="mx-auto w-full max-w-[44rem] space-y-3 py-6">
        <h1 className="text-2xl font-semibold tracking-tight">No practice questions</h1>
        <p className="text-muted-foreground">This lesson has no practice set. Walk through it, then try the block&apos;s questions.</p>
      </section>
    );
  }
  if (props.report) return <PracticeReport {...props} />;
  const number = validNumber(props.q, lesson.checks.length);
  return <PracticeQuestion key={number} {...props} number={number} />;
}

// ---------------------------------------------------------------- one question (v1 showPractice)

function PracticeQuestion({ lesson, base, attempts, navigate, number }: Props & { number: number }) {
  const total = lesson.checks.length;
  const check = lesson.checks[number - 1] as Check;
  const last = number === total;
  const multiple = Array.isArray(check.correct);
  const order = useMemo(() => (check.options ? optionOrder(check.options, `${lesson.topic}:q:${number}`) : []), [check.options, lesson.topic, number]);

  // The attempt is mutated and re-stored like v1 (answer, draft, assisted, sawHint).
  const initial = attempts[number] ?? {};
  const attemptRef = useRef<CheckAttempt>({ ...initial });
  const restored = initial.draft ?? initial.answer;
  const [selected, setSelected] = useState<number[]>(() =>
    check.options ? (Array.isArray(restored) ? restored : [restored]).filter((v): v is number => typeof v === "number") : []);
  const [text, setText] = useState(() => (!check.options && typeof restored === "string" ? restored : ""));
  const [feedback, setFeedback] = useState<{ correct: boolean } | { message: string } | null>(() =>
    initial.answer !== undefined && JSON.stringify(restored) === JSON.stringify(initial.answer)
      ? { correct: score(check, initial.answer) } : null);
  const [hintOpen, setHintOpen] = useState(false);
  const firstInput = useRef<HTMLElement>(null);
  const setCheck = useProgress((s) => s.setCheck);

  const readAnswer = (sel = selected, value = text): Answer =>
    check.options ? (multiple ? [...sel].sort((a, b) => order.indexOf(a) - order.indexOf(b)) : sel[0]) : value.trim();

  function saveDraft(answer: Answer) {
    const attempt = attemptRef.current;
    attempt.draft = answer as CheckAttempt["draft"];
    setFeedback(null);
    setCheck(lesson.topic, number, { ...attempt });
  }

  function toggle(index: number, checked: boolean) {
    const next = multiple ? (checked ? [...selected, index] : selected.filter((i) => i !== index)) : [index];
    setSelected(next);
    saveDraft(readAnswer(next));
  }

  function submit(toReport: boolean) {
    const answer = readAnswer();
    if (isEmptyAnswer(answer)) {
      setFeedback({ message: "Enter an answer before checking." });
      firstInput.current?.focus();
      return;
    }
    const attempt = attemptRef.current;
    attempt.assisted = isAssisted(attempt, answer, hintOpen);
    attempt.answer = answer as CheckAttempt["answer"];
    delete attempt.draft;
    setCheck(lesson.topic, number, { ...attempt });
    setFeedback({ correct: score(check, answer) });
    publish(lesson, { ...attempts, [number]: attempt });
    if (toReport) navigate(lessonHref(base, { stage: "practice", report: true }));
  }

  const reviewHref = lessonHref(base, { stage: "walk", step: check.step, q: number });
  const resultsHref = lessonHref(base, { stage: "practice", report: true });

  return (
    <section className="mx-auto w-full max-w-[44rem] space-y-5" aria-labelledby="question-title" data-testid="practice-question">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground tabular-nums">Question {number} of {total}</p>
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${(number / total) * 100}%` }} />
        </div>
        <h1 id="question-title" className="pt-2 text-2xl font-semibold tracking-tight">{check.skill}</h1>
      </header>

      <form
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          submit(submitter?.value === "report");
        }}
        className="space-y-4"
      >
        <fieldset className="rounded-lg border bg-card p-4">
          <legend className="sr-only">Question {number}</legend>
          <div className="lesson-rich mb-3 text-[1.06rem] leading-relaxed font-medium" dangerouslySetInnerHTML={{ __html: check.prompt }} />
          {check.options ? (
            multiple ? (
              <div className="space-y-2" role="group" aria-label="Choose every answer that applies">
                {order.map((index, position) => (
                  <label key={index} className={optionRow} data-checked={selected.includes(index) || undefined}>
                    <Checkbox
                      ref={position === 0 ? (firstInput as React.Ref<HTMLButtonElement>) : undefined}
                      value={String(index)}
                      data-option={index}
                      checked={selected.includes(index)}
                      onCheckedChange={(checked) => toggle(index, checked === true)}
                      className="translate-y-0.5"
                    />
                    <span className="lesson-rich" dangerouslySetInnerHTML={{ __html: check.options![index]! }} />
                  </label>
                ))}
              </div>
            ) : (
              <RadioGroup
                className="gap-2"
                aria-label="Choose one answer"
                value={selected[0] === undefined ? "" : String(selected[0])}
                onValueChange={(value) => toggle(Number(value), true)}
              >
                {order.map((index, position) => (
                  <label key={index} className={optionRow} data-checked={selected.includes(index) || undefined}>
                    <RadioGroupItem
                      ref={position === 0 ? (firstInput as React.Ref<HTMLButtonElement>) : undefined}
                      value={String(index)}
                      data-option={index}
                      className="translate-y-0.5"
                    />
                    <span className="lesson-rich" dangerouslySetInnerHTML={{ __html: check.options![index]! }} />
                  </label>
                ))}
              </RadioGroup>
            )
          ) : (
            <label className="grid max-w-[35rem] gap-1.5 text-sm text-muted-foreground">
              Your answer
              <input
                ref={firstInput as React.Ref<HTMLInputElement>}
                name="answer"
                type="text"
                spellCheck={false}
                maxLength={200}
                value={text}
                onChange={(event) => { setText(event.target.value); saveDraft(event.target.value.trim()); }}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 font-mono text-base font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
          )}
        </fieldset>

        {check.help && (
          <Collapsible
            open={hintOpen}
            onOpenChange={(open) => {
              setHintOpen(open);
              if (open) {
                attemptRef.current.sawHint = true;
                setCheck(lesson.topic, number, { ...attemptRef.current });
              }
            }}
            className="rounded-lg border px-4 py-2"
          >
            <CollapsibleTrigger className="group/hint flex w-full items-center gap-1 rounded-sm text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="hint">
              <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-120 group-data-[state=open]/hint:rotate-90 motion-reduce:transition-none" />
              Show a hint
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="lesson-rich mt-2 text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: check.help }} />
            </CollapsibleContent>
          </Collapsible>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" className="h-11 px-5" data-testid="check-answer">Check answer</Button>
          {last && <Button type="submit" value="report" variant="outline" className="h-11 px-4">Check and see results</Button>}
        </div>

        <div role="status" data-testid="practice-feedback">
          {feedback && "message" in feedback && <p className="text-sm text-muted-foreground">{feedback.message}</p>}
          {feedback && "correct" in feedback && (
            <div
              data-grade={feedback.correct ? "correct" : "review"}
              className={cn("rounded-r-lg border-l-[3px] bg-card px-3 py-2 leading-relaxed",
                feedback.correct ? "border-l-reason-border" : "border-l-trap-border")}
            >
              <strong className={feedback.correct ? "text-reason" : "text-trap"}>{feedback.correct ? "Correct." : "Review this move."}</strong>{" "}
              <span className="lesson-rich" dangerouslySetInnerHTML={{ __html: check.feedback }} />
            </div>
          )}
        </div>
      </form>

      <nav aria-label="Practice questions" className="flex flex-wrap items-center gap-x-1 gap-y-2 border-t pt-4 text-sm">
        {number > 1 && (
          <Button asChild variant="ghost" size="lg">
            <a href={lessonHref(base, { stage: "practice", q: number - 1 })} onClick={navLink(navigate, lessonHref(base, { stage: "practice", q: number - 1 }))}>
              <ArrowLeft aria-hidden="true" />Previous
            </a>
          </Button>
        )}
        <Button asChild variant="ghost" size="lg"><a href={reviewHref} onClick={navLink(navigate, reviewHref)}>Review step {check.step}</a></Button>
        <Button asChild variant="ghost" size="lg"><a href={resultsHref} onClick={navLink(navigate, resultsHref)}>See results</a></Button>
        {!last && (
          <Button asChild variant="outline" size="lg" className="ml-auto">
            <a href={lessonHref(base, { stage: "practice", q: number + 1 })} onClick={navLink(navigate, lessonHref(base, { stage: "practice", q: number + 1 }))} data-testid="next-question">
              Next question<ArrowRight aria-hidden="true" />
            </a>
          </Button>
        )}
      </nav>
    </section>
  );
}

// ---------------------------------------------------------------- results (v1 report) and paper practice

function PracticeReport({ lesson, base, attempts, links, navigate }: Props) {
  const { items, earned, checked } = useMemo(() => {
    const list = summarizeChecks(lesson.checks, attempts);
    return { items: list, earned: list.filter((i) => i.correct).length, checked: list.filter((i) => i.checked).length };
  }, [lesson.checks, attempts]);
  useEffect(() => { publish(lesson, attempts); }, [lesson, attempts]);
  const unaided = items.filter((item) => item.correct && !item.attempt.assisted).length;
  const weaknesses = items.filter((item) => item.checked && !item.correct);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);

  return (
    <section className="mx-auto w-full max-w-[68rem] space-y-6" aria-labelledby="results-title" data-testid="practice-report">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="results-title" ref={title} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">Practice results</h1>
        {links.next && (
          <Button asChild variant="outline" className="h-11 px-4">
            <Link href={links.next.href}>Next in Best order: {links.next.title}<ArrowRight aria-hidden="true" /></Link>
          </Button>
        )}
      </header>

      <div className="rounded-lg border bg-card p-4" data-testid="score">
        <p className="text-3xl font-semibold tracking-tight tabular-nums">{checked ? earned : "—"} / {items.length} <span className="text-base font-normal text-muted-foreground">points</span></p>
        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
          {checked} of {items.length} checked · {unaided} correct unaided · {earned - unaided} correct after help
        </p>
        {weaknesses.length > 0 && (
          <p className="mt-2 text-sm">
            <span className="font-semibold">Review next:</span>{" "}
            {weaknesses.slice(0, 3).map((item, i) => {
              const href = lessonHref(base, { stage: "walk", step: item.check.step, q: items.indexOf(item) + 1 });
              return (
                <span key={href}>{i > 0 && " · "}<a className="underline underline-offset-2" href={href} onClick={navLink(navigate, href)}>{item.check.skill}</a></span>
              );
            })}
          </p>
        )}
      </div>

      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-2">
        {items.map(({ check, checked: done, correct, attempt }, index) => {
          const grade = done ? (correct ? "correct" : "review") : "unchecked";
          const review = lessonHref(base, { stage: "walk", step: check.step, q: index + 1 });
          const retry = lessonHref(base, { stage: "practice", q: index + 1 });
          return (
            <li key={index} data-grade={grade} className={cn("flex flex-col gap-1 rounded-lg border bg-card p-3 text-sm",
              grade === "correct" && "border-t-[3px] border-t-reason-border", grade === "review" && "border-t-[3px] border-t-trap-border")}>
              <h2 className="text-base font-semibold">{check.skill}</h2>
              <p className="font-semibold tabular-nums">
                {done ? (correct ? "1 / 1" : "0 / 1") : "Unchecked"}
                {done && correct && attempt.assisted && <span className="font-normal text-muted-foreground"> · after help</span>}
              </p>
              {attempt.draft !== undefined && JSON.stringify(attempt.draft) !== JSON.stringify(attempt.answer) && (
                <p className="text-muted-foreground">Draft waiting to be checked</p>
              )}
              {done && !correct && <div className="lesson-rich text-muted-foreground" dangerouslySetInnerHTML={{ __html: check.feedback }} />}
              <p className="mt-auto flex gap-3 pt-1">
                <a className="underline underline-offset-2" href={review} onClick={navLink(navigate, review)}>Review step {check.step}</a>
                <a className="underline underline-offset-2" href={retry} onClick={navLink(navigate, retry)}>{done ? "Retry" : "Try question"}</a>
              </p>
            </li>
          );
        })}
      </ul>

      {lesson.paper && <PaperPractice paper={lesson.paper} />}

      <div className="flex flex-wrap gap-2 border-t pt-4">
        {links.blockPractice && <Button asChild variant="outline" className="h-11 px-4"><Link href={links.blockPractice}>Practice this block&apos;s questions</Link></Button>}
        {links.notes && <Button asChild variant="ghost" className="h-11 px-4"><Link href={links.notes}>Read the notes</Link></Button>}
      </div>
    </section>
  );
}

/** The exam-style paper question. The model answer opens only after an attempt. */
function PaperPractice({ paper }: { paper: { prompt: string; solution: string } }) {
  const [draft, setDraft] = useState("");
  const [onPaper, setOnPaper] = useState(false);
  const [shown, setShown] = useState(false);
  const attempted = draft.trim().length >= 3 || onPaper;
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4" aria-labelledby="paper-title" data-testid="paper">
      <h2 id="paper-title" className="text-xs font-semibold tracking-[.06em] text-exam uppercase">Paper practice</h2>
      <div className="lesson-rich leading-relaxed" dangerouslySetInnerHTML={{ __html: paper.prompt }} />
      {!shown ? (
        <>
          <label className="block space-y-1.5 text-sm text-muted-foreground">
            <span>Write your answer here, or on paper</span>
            <Textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={6} className="font-mono text-sm text-foreground" data-testid="paper-draft" />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={onPaper} onCheckedChange={setOnPaper} data-testid="paper-switch" />
              I wrote it on paper
            </label>
            <Button type="button" variant="outline" className="ml-auto h-10" disabled={!attempted} onClick={() => setShown(true)} data-testid="paper-reveal">
              Check the model answer
            </Button>
          </div>
          {!attempted && <p className="text-xs text-muted-foreground">Attempt it first: the model answer opens after you write something.</p>}
        </>
      ) : (
        <div className="space-y-3">
          {draft.trim() && (
            <div>
              <p className="mb-1 text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">Your attempt</p>
              <pre className="rounded-lg border bg-muted p-3 font-mono text-sm whitespace-pre-wrap">{draft}</pre>
            </div>
          )}
          <div className="border-l-[3px] border-l-exam-border pl-3">
            <p className="mb-1 text-xs font-semibold tracking-[.06em] text-exam uppercase">Model answer</p>
            <div className="lesson-rich leading-relaxed" data-testid="paper-solution" dangerouslySetInnerHTML={{ __html: paper.solution }} />
          </div>
        </div>
      )}
    </section>
  );
}
