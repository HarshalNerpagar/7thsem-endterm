"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { optionOrder, typedMatches, type PredictRecordLike } from "@/lib/lesson/logic";
import type { PredictRecord } from "@/lib/progress/keys";
import type { Check } from "@/lib/walk/types";
import { cn } from "@/lib/utils";

import { RichText } from "./rich-text";

export interface CheckHandle {
  chooseAt: (position: number) => boolean;
  focus: () => void;
}

/**
 * One check question (spec §3 scene 7). After any attempt the full `why` shows; a
 * wrong option shows its own reason too and is struck out, and the learner may try
 * again. Every attempt writes the predict record `{ first, tries, skipped }`.
 * Options are shuffled with the v1 optionOrder so the answer position gives nothing away.
 */
export function CheckCard({
  check, seed, saved, onRecord, ref,
}: {
  check: Check;
  seed: string;
  saved: PredictRecordLike | null;
  onRecord: (record: PredictRecord) => void;
  ref?: Ref<CheckHandle>;
}) {
  const options = check.options;
  const order = useMemo(() => (options ? optionOrder(options, seed) : []), [options, seed]);
  const [tries, setTries] = useState(0);
  const [wrong, setWrong] = useState<(number | string)[]>([]);
  const [solved, setSolved] = useState<"correct" | "shown" | null>(null);
  const [value, setValue] = useState("");
  const [lastWrong, setLastWrong] = useState<number | string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  // After an attempt, bring the explanation into view (it may sit below the fold).
  useEffect(() => {
    if (tries || solved) feedback.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [tries, solved]);
  const input = useRef<HTMLInputElement>(null);

  const before = saved && solved === null && tries === 0;
  const done = solved !== null || Boolean(before && (saved?.first || saved?.skipped || (saved?.tries ?? 0) > 0));
  const attempted = tries > 0 || solved !== null || Boolean(saved);
  const typedAnswer = typeof check.answer === "string" ? check.answer : null;
  const accepted = typedAnswer !== null ? [typedAnswer] : [];

  function record(next: { correct: boolean; count: number; skipped: boolean }) {
    onRecord({ first: next.correct && next.count === 1, tries: next.count, skipped: next.skipped });
  }

  function choose(index: number) {
    if (done || !options || wrong.includes(index)) return;
    const count = tries + 1;
    setTries(count);
    if (index === check.answer) {
      setSolved("correct");
      setLastWrong(null);
      record({ correct: true, count, skipped: false });
      return;
    }
    setWrong((w) => [...w, index]);
    setLastWrong(index);
    record({ correct: false, count, skipped: false });
  }

  function submitTyped() {
    if (done || typedAnswer === null) return;
    if (!value.trim()) { input.current?.focus(); return; }
    const count = tries + 1;
    setTries(count);
    if (typedMatches({}, value, accepted)) {
      setSolved("correct");
      setLastWrong(null);
      record({ correct: true, count, skipped: false });
      return;
    }
    setLastWrong(value);
    setWrong((w) => [...w, value]);
    record({ correct: false, count, skipped: false });
    input.current?.select();
  }

  function show() {
    setSolved("shown");
    if (typedAnswer !== null) setValue(typedAnswer);
    record({ correct: false, count: tries, skipped: true });
  }

  useImperativeHandle(ref, () => ({
    chooseAt(position) {
      const index = order[position];
      if (done || index === undefined || wrong.includes(index)) return false;
      choose(index);
      return true;
    },
    focus() {
      box.current?.querySelector<HTMLElement>("input:not(:disabled), button[data-i]:not(:disabled)")?.focus({ preventScroll: true });
    },
  }));

  const wrongReason = lastWrong === null ? null
    : typeof lastWrong === "number" ? check.wrong?.[String(lastWrong)] ?? null
    : Object.entries(check.wrong ?? {}).find(([given]) => typedMatches({}, lastWrong, given))?.[1] ?? null;

  const lead = solved === "correct" ? (tries <= 1 ? "Right." : "Now you have it.")
    : solved === "shown" ? "Here is the answer."
    : before && done ? (saved?.skipped ? "Shown before." : "Answered before.")
    : lastWrong !== null ? "Not this one." : "";

  return (
    <div ref={box} className="rounded-xl border bg-card px-5 py-4" data-testid="walk2-check" data-done={done || undefined} data-attempted={attempted || undefined}>
      <p className="mb-2 text-[13px] font-semibold tracking-[.06em] text-muted-foreground uppercase">Check</p>
      <p id="walk2-check-prompt" className="mb-4 leading-[1.5]"><RichText text={check.prompt} /></p>

      {options ? (
        <div className="flex flex-col gap-2" role="group" aria-labelledby="walk2-check-prompt">
          {order.map((index, position) => {
            const right = done && index === check.answer;
            const struck = wrong.includes(index);
            return (
              <button
                key={index}
                type="button"
                data-i={index}
                data-grade={right ? "correct" : struck ? "review" : undefined}
                disabled={done || struck}
                onClick={() => choose(index)}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 rounded-lg border bg-background px-3 py-2 text-left transition-colors duration-120 ease-out",
                  "hover:enabled:border-foreground/60 disabled:cursor-default focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  done && !right && "opacity-60",
                  "data-[grade=correct]:border-reason data-[grade=correct]:bg-reason-mark data-[grade=correct]:text-foreground data-[grade=correct]:opacity-100 data-[grade=correct]:ring-1 data-[grade=correct]:ring-reason",
                  "data-[grade=review]:border-trap-border data-[grade=review]:bg-trap-mark data-[grade=review]:text-trap data-[grade=review]:line-through",
                )}
              >
                {position < 4 && (
                  <span aria-hidden="true" className="inline-grid size-7 shrink-0 place-items-center rounded-sm border font-mono text-[15px] text-muted-foreground">{position + 1}</span>
                )}
                <span className="min-w-0"><RichText text={options[index] ?? ""} /></span>
              </button>
            );
          })}
        </div>
      ) : (
        <form className="flex flex-wrap gap-2" autoComplete="off" onSubmit={(e) => { e.preventDefault(); submitTyped(); }}>
          <label className="sr-only" htmlFor="walk2-check-input">Your answer</label>
          <Input ref={input} id="walk2-check-input" value={value} disabled={done} onChange={(e) => setValue(e.target.value)}
            spellCheck={false} autoCapitalize="off" aria-describedby="walk2-check-prompt"
            data-grade={done ? "correct" : undefined}
            className="h-12 w-full max-w-[16rem] font-mono text-[1em]! font-semibold data-[grade=correct]:border-reason-border data-[grade=correct]:bg-reason-mark data-[grade=correct]:opacity-100"
            data-testid="walk2-check-input" />
          <Button type="submit" variant="outline" className="h-12 px-4" disabled={done}>Check</Button>
        </form>
      )}

      {(attempted || done) && (
        <div ref={feedback} className="mt-4 space-y-3 text-[0.92em] leading-[1.55]" role="status" data-testid="walk2-check-feedback">
          {lead && <p className="font-semibold">{lead}{(solved === "shown" || (before && done)) && typedAnswer !== null && <> Answer: <code className="rounded-[4px] bg-muted px-1.5 font-mono">{typedAnswer}</code></>}</p>}
          {wrongReason && !done && (
            <p className="border-l-[3px] border-l-trap-border pl-3" data-testid="walk2-check-wrong"><RichText text={wrongReason} /></p>
          )}
          <p className="border-l-[3px] border-l-reason-border pl-3" data-testid="walk2-check-why">
            <span className="mr-1.5 text-[13px] font-semibold tracking-[.06em] text-reason uppercase">Why</span>
            <RichText text={check.why} />
          </p>
          {!done && <p className="text-muted-foreground">Try another answer, or continue.</p>}
        </div>
      )}
      {!done && (
        <button type="button" onClick={show} className="mt-3 text-[15px] text-muted-foreground underline underline-offset-[.2em] hover:text-foreground" data-testid="walk2-check-show">
          Show the answer
        </button>
      )}
    </div>
  );
}
