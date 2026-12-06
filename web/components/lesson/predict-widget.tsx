"use client";

import { useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Predict } from "@/lib/content/types";
import { optionOrder, predictStatus, typedMatches, type PredictRecordLike } from "@/lib/lesson/logic";
import { cn } from "@/lib/utils";

export type FinishKind = "correct" | "skip";

export interface PredictHandle {
  /** Keys 1–4: choose the option shown in that position. */
  chooseAt: (position: number) => boolean;
  /** Next was pressed while the predict is open: bring the learner to it. */
  nudge: () => void;
}

interface Feedback { grade: "review" | "correct"; html: string }

/**
 * Port of v1 renderPredict/choose/checkTyped/finish. Option predicts show the options in
 * optionOrder(options, `${topic}:p:${n}`); typed predicts score with typedMatches().
 * A wrong answer disables that option, shows its reason and pulses the board evidence.
 * Remount with key={step}.
 */
export function PredictWidget({
  predict: p, seed, saved, onFinish, onPoint, ref,
}: {
  predict: Predict;
  seed: string;
  /** The stored record when the step opened, if any (shown as answered before). */
  saved: PredictRecordLike | null;
  onFinish: (kind: FinishKind, tries: number) => void;
  onPoint: (why: string | null) => void;
  ref?: Ref<PredictHandle>;
}) {
  const typed = p.answer !== undefined && p.answer !== null;
  const accepted = typed ? (Array.isArray(p.answer) ? p.answer : [p.answer as string]) : [];
  const order = useMemo(() => (p.options ? optionOrder(p.options, seed) : []), [p.options, seed]);

  const savedKind = saved ? (saved.skipped ? "saved-skip" : "saved") : null;
  const [tries, setTries] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [outcome, setOutcome] = useState<FinishKind | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [value, setValue] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const done = outcome !== null || savedKind !== null;
  const kind = outcome ?? savedKind;

  function finish(next: FinishKind, count: number) {
    setOutcome(next);
    setFeedback(null);
    if (typed && next !== "correct") setValue(accepted[0] ?? "");
    onFinish(next, count);
  }

  function choose(index: number) {
    if (done || !p.options || wrong.includes(index)) return;
    const count = tries + 1;
    setTries(count);
    if (index === p.correct) { finish("correct", count); return; }
    setWrong((list) => [...list, index]);
    setFeedback({ grade: "review", html: `<strong>Not this one.</strong> ${p.wrong?.[index] || "Look again at the marked part of the board."} Try another option.` });
    onPoint(String(index));
    // Focus the next option still available (v1).
    requestAnimationFrame(() => {
      box.current?.querySelector<HTMLButtonElement>("button[data-i]:not(:disabled)")?.focus({ preventScroll: true });
    });
  }

  function checkTyped() {
    if (done) return;
    if (!value.trim()) {
      setFeedback({ grade: "review", html: "Type an answer first, or choose Show me." });
      input.current?.focus();
      return;
    }
    const count = tries + 1;
    setTries(count);
    if (typedMatches(p, value, p.answer as string | string[])) { finish("correct", count); return; }
    const reason = Object.entries(p.wrong || {}).find(([given]) => typedMatches(p, value, given))?.[1];
    setFeedback({ grade: "review", html: `<strong>Not yet.</strong> ${reason || p.hint || "Check the marked part of the board."} Try again.` });
    onPoint(null);
    input.current?.select();
  }

  useImperativeHandle(ref, () => ({
    chooseAt(position) {
      if (done || !p.options) return false;
      const index = order[position];
      if (index === undefined || wrong.includes(index)) return false;
      choose(index);
      return true;
    },
    nudge() {
      box.current?.scrollIntoView({ block: "nearest" });
      box.current?.querySelector<HTMLElement>("input:not(:disabled), button[data-i]:not(:disabled)")?.focus({ preventScroll: true });
    },
  }));

  const lead = kind === "correct" ? (tries <= 1 ? "Yes." : "Now you have it.")
    : kind === "skip" ? "Here is the answer."
    : kind === "saved" ? "Answered before."
    : kind === "saved-skip" ? "Shown before." : "";
  const doneHtml = done
    ? `<strong>${lead}</strong> ${typed && kind !== "correct" ? `Answer: <code>${accepted[0]}</code>. ` : ""}${p.explain || ""}`
    : "";
  const shownFeedback: Feedback | null = done ? { grade: "correct", html: doneHtml } : feedback;
  const status = saved ? predictStatus(saved) : null;

  return (
    <div
      ref={box}
      className="w-full max-w-[72rem] rounded-lg border border-l-[3px] border-l-reason-border bg-card px-4 py-3"
      data-testid="predict"
      data-kind={typed ? "typed" : "options"}
      data-done={done || undefined}
      data-status={status ?? undefined}
    >
      <p className="mb-1 text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">Predict before you move on</p>
      <div id="predict-prompt" className="mb-3 text-[1.06rem] leading-normal" dangerouslySetInnerHTML={{ __html: p.prompt }} />
      {typed ? (
        <form
          className="flex flex-wrap items-stretch gap-2"
          autoComplete="off"
          onSubmit={(event) => { event.preventDefault(); checkTyped(); }}
        >
          <label className="sr-only" htmlFor="predict-input">Your answer</label>
          <Input
            ref={input}
            id="predict-input"
            type="text"
            spellCheck={false}
            autoCapitalize="off"
            maxLength={200}
            aria-describedby="predict-prompt"
            value={value}
            disabled={done}
            onChange={(event) => setValue(event.target.value)}
            data-grade={done ? "correct" : undefined}
            className="h-11 w-full max-w-[22rem] font-mono text-[1.05rem] font-semibold data-[grade=correct]:border-reason-border data-[grade=correct]:bg-reason-mark data-[grade=correct]:opacity-100"
          />
          <Button type="submit" variant="outline" className="h-11 px-4" disabled={done}>Check</Button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="predict-prompt">
          {order.map((index, position) => {
            const grade = done && index === p.correct ? "correct" : wrong.includes(index) ? "review" : undefined;
            return (
              <button
                key={index}
                type="button"
                data-i={index}
                data-grade={grade}
                disabled={done || wrong.includes(index)}
                onClick={() => choose(index)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-lg border bg-background px-3 py-2 text-left transition-colors duration-120 ease-out",
                  "hover:enabled:border-foreground/60 disabled:cursor-default",
                  done && !grade && "opacity-60",
                  "data-[grade=correct]:border-reason-border data-[grade=correct]:bg-reason-mark",
                  "data-[grade=review]:border-trap-border data-[grade=review]:bg-trap-mark data-[grade=review]:text-trap data-[grade=review]:line-through",
                )}
              >
                {position < 4 && (
                  <span aria-hidden="true" className="inline-grid size-[1.6em] min-w-[1.6em] place-items-center rounded-sm border font-mono text-sm text-muted-foreground">
                    {position + 1}
                  </span>
                )}
                <span className="lesson-option" dangerouslySetInnerHTML={{ __html: p.options?.[index] ?? "" }} />
              </button>
            );
          })}
        </div>
      )}
      <div
        role="status"
        data-grade={shownFeedback?.grade}
        data-testid="predict-feedback"
        className={cn(
          "mt-3 border-l-[3px] pl-3 leading-relaxed empty:hidden",
          shownFeedback?.grade === "review" ? "border-l-trap-border" : "border-l-reason-border",
        )}
        dangerouslySetInnerHTML={{ __html: shownFeedback?.html ?? "" }}
      />
      {!done && (
        <button
          type="button"
          className="mt-2 inline-block min-h-8 py-1 text-sm text-muted-foreground underline underline-offset-[.2em] hover:text-foreground"
          onClick={() => finish("skip", tries)}
          data-testid="predict-show"
        >
          Show me
        </button>
      )}
    </div>
  );
}
