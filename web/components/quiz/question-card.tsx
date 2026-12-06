"use client";

// One practice question, with hub.js's flow: choose (or type), then check while
// marking confidence ("I'm sure" / "unsure"). A wrong choice is struck out with the
// reason written for that option, and the learner retries. "Show answer" ends the
// question. A retry or a revealed answer still counts as wrong (answers[id].first).
// Keys: 1–9 choose, Enter checks as sure, Shift+Enter checks as unsure, Enter again
// goes to the next question.

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { inputCorrect, shuffle, type SessionResult } from "@/lib/analytics";
import type { Question } from "@/lib/content/types";
import type { Confidence, HubAnswer } from "@/lib/progress/keys";
import { cn } from "@/lib/utils";

import { Rich } from "./rich";

export const SKILL_LABEL = { recognize: "Recognise", produce: "Produce", explain: "Explain" } as const;

export interface QuestionLinks {
  notes: string;
  lesson: string | null;
}

interface Props {
  q: Question;
  blockTitle: string;
  prior: HubAnswer | undefined;
  links: QuestionLinks;
  isLast: boolean;
  onFinish: (result: SessionResult<Question>) => void;
  onNext: () => void;
}

type Feedback = { reason: string; sureFirst: boolean } | null;

const DEFAULT_WRONG = "That option does not fit. Look again at what the question gives you.";
const DEFAULT_TYPED = "Not quite. Check the format in the question, then try again, or show the answer.";

export function QuestionCard({ q, blockTitle, prior, links, isLast, onFinish, onNext }: Props) {
  // Option order is shuffled once per question, as in hub.js. This component only
  // renders on the client after progress loads, so the random order cannot mismatch SSR.
  const [order] = useState(() => (q.type === "mcq" ? shuffle(q.options.map((_, k) => k)) : []));
  const [choice, setChoice] = useState<number | null>(null);
  const [struck, setStruck] = useState<number[]>([]);
  const [typed, setTyped] = useState("");
  const [tries, setTries] = useState(0);
  const [firstConf, setFirstConf] = useState<Confidence | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [result, setResult] = useState<SessionResult<Question> | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const done = result !== null;

  const finish = useCallback((first: boolean, revealed: boolean, usedTries: number, conf: Confidence | null) => {
    const r: SessionResult<Question> = { q, first: first && !revealed, conf, tries: usedTries, revealed };
    setResult(r);
    setFeedback(null);
    onFinish(r);
  }, [q, onFinish]);

  const canCheck = !done && (q.type === "mcq" ? choice !== null : typed.trim() !== "");

  const check = useCallback((conf: Confidence) => {
    if (!canCheck) return;
    const n = tries + 1;
    const confFirst = n === 1 ? conf : firstConf;
    setTries(n);
    if (n === 1) setFirstConf(conf);
    const ok = q.type === "mcq" ? choice === q.answer : inputCorrect(q, typed);
    if (ok) { finish(n === 1, false, n, confFirst); return; }
    if (q.type === "mcq" && choice !== null) {
      setStruck((s) => [...s, choice]);
      setFeedback({ reason: q.wrong?.[choice] ?? DEFAULT_WRONG, sureFirst: n === 1 && conf === "sure" });
      setChoice(null);
    } else {
      setFeedback({ reason: DEFAULT_TYPED, sureFirst: n === 1 && conf === "sure" });
      inputRef.current?.select();
    }
  }, [canCheck, tries, firstConf, q, choice, typed, finish]);

  const reveal = () => { if (!done) finish(false, true, tries, firstConf); };

  useEffect(() => { if (done) nextRef.current?.focus(); }, [done]);
  useEffect(() => { if (q.type === "input") inputRef.current?.focus(); }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable=true]");
      if (e.key === "Enter") {
        // A focused link or button acts on Enter itself; an option button means "check".
        if (target?.closest("a, button:not([data-option])") && !typing) return;
        if (done) { e.preventDefault(); onNext(); return; }
        if (canCheck) { e.preventDefault(); check(e.shiftKey ? "guess" : "sure"); }
        return;
      }
      if (typing || done || q.type !== "mcq") return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= order.length) {
        const k = order[n - 1]!;
        if (!struck.includes(k)) { e.preventDefault(); setChoice(k); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, canCheck, check, onNext, order, struck, q.type]);

  const lastReason = feedback;

  return (
    <div className="space-y-6" data-qid={q.id}>
      <p className="text-xs font-medium text-muted-foreground">
        {blockTitle} · {q.topic} · {SKILL_LABEL[q.skill]}
        {prior ? <span> · last time: {prior.first ? "right" : "wrong"}</span> : null}
      </p>

      <Rich html={q.prompt} className="text-lg leading-relaxed text-foreground" id={`prompt-${q.id}`} />

      {q.type === "mcq" ? (
        <div role="group" aria-labelledby={`prompt-${q.id}`} className="grid gap-2">
          {order.map((k, n) => {
            const isStruck = struck.includes(k);
            const isCorrect = done && k === q.answer;
            const selected = choice === k;
            return (
              <button
                key={k}
                type="button"
                data-option={k}
                aria-pressed={selected}
                disabled={done || isStruck}
                onClick={() => setChoice(k)}
                className={cn(
                  "group flex w-full items-start gap-3 rounded-lg border bg-card px-3.5 py-3 text-left text-[0.9375rem] leading-relaxed transition-colors outline-none",
                  "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  selected && "border-foreground ring-1 ring-foreground",
                  isStruck && "border-trap-border bg-trap-mark/60 text-muted-foreground hover:bg-trap-mark/60",
                  isCorrect && "border-reason-border bg-reason-mark text-foreground hover:bg-reason-mark",
                  done && !isCorrect && !isStruck && "opacity-60",
                  "disabled:cursor-default",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-sm border font-mono text-xs tabular-nums text-muted-foreground",
                    selected && "border-foreground bg-foreground text-background",
                    isStruck && "border-trap-border text-trap",
                    isCorrect && "border-reason-border text-reason",
                  )}
                >
                  {isStruck ? <X className="size-3" /> : isCorrect ? <Check className="size-3" /> : n + 1}
                </span>
                <Rich as="span" html={q.options[k]!} className={cn("min-w-0 flex-1", isStruck && "line-through decoration-trap/60")} />
                {isStruck && <span className="sr-only">(wrong)</span>}
                {isCorrect && <span className="sr-only">(correct answer)</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-1.5">
          <label htmlFor={`answer-${q.id}`} className="text-xs font-medium text-muted-foreground">Your answer</label>
          <Input
            ref={inputRef}
            id={`answer-${q.id}`}
            value={typed}
            disabled={done}
            autoComplete="off"
            spellCheck={false}
            placeholder="Type your answer"
            onChange={(e) => setTyped(e.target.value)}
            className="h-11 font-mono text-base"
          />
        </div>
      )}

      {!done && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="lg" disabled={!canCheck} onClick={() => check("sure")} data-testid="check-sure">Check · I&rsquo;m sure</Button>
          <Button size="lg" variant="outline" disabled={!canCheck} onClick={() => check("guess")} data-testid="check-unsure">Check · unsure</Button>
          <Button size="lg" variant="ghost" onClick={reveal} className="text-muted-foreground">Show answer</Button>
        </div>
      )}

      {lastReason && !done && (
        <div role="status" className="rounded-lg border border-l-2 border-trap-border border-l-trap bg-trap-bg px-4 py-3 text-[0.9375rem] leading-relaxed">
          <p className="text-xs font-semibold tracking-wide text-trap uppercase">Not this one</p>
          {lastReason.sureFirst && (
            <p className="mt-1 font-medium">You were sure, so this is the most useful mistake to find now.</p>
          )}
          <Rich html={lastReason.reason} className="mt-1" />
          <p className="mt-2 text-sm text-muted-foreground">Try again. A retry still counts as wrong for your score, so this gap stays visible.</p>
        </div>
      )}

      {result && (
        <div role="status" className={cn(
          "rounded-lg border border-l-2 px-4 py-3 text-[0.9375rem] leading-relaxed",
          result.first ? "border-reason-border border-l-reason bg-reason-bg" : "border-border border-l-foreground bg-card",
        )}>
          <p className={cn("text-sm font-semibold", result.first ? "text-reason" : "text-foreground")}>
            {result.first ? "Right first time" : result.revealed ? "Here is the answer" : "Got there on a retry"}
          </p>
          {q.type === "input" && (
            <p className="mt-1">Answer: <code className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[.9em]">{q.accept[0]}</code></p>
          )}
          <p className="mt-2 text-xs font-semibold tracking-wide text-reason uppercase">Why</p>
          <Rich html={q.why} className="mt-0.5" />
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {q.source && q.source !== "new" && <span>Source: {q.source}</span>}
            <Link href={links.notes} className="text-foreground underline underline-offset-4 hover:text-foreground/80">Read &ldquo;{q.topic}&rdquo; in the notes</Link>
            {links.lesson && <Link href={links.lesson} className="text-foreground underline underline-offset-4 hover:text-foreground/80">Open the lesson</Link>}
          </p>
        </div>
      )}

      {done && (
        <div className="flex items-center gap-3">
          <Button ref={nextRef} size="lg" onClick={onNext} data-testid="next">{isLast ? "See results" : "Next question"}</Button>
          <span className="text-xs text-muted-foreground"><Kbd>Enter</Kbd></span>
        </div>
      )}

      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-4 text-xs text-muted-foreground">
        {q.type === "mcq" && <span><Kbd>1</Kbd>–<Kbd>{order.length}</Kbd> choose</span>}
        <span><Kbd>Enter</Kbd> check, sure</span>
        <span><Kbd>Shift</Kbd> <Kbd>Enter</Kbd> check, unsure</span>
      </p>
    </div>
  );
}
