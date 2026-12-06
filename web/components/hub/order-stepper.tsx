"use client";

import "@/styles/notes.css";

import { Check } from "lucide-react";
import Link from "next/link";

import { href } from "@/components/shell/routes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { practised, studied } from "./analytics";
import { useHashReveal } from "./reader-parts";
import type { HubSubject } from "./types";
import { useHub } from "./use-hub";

/** Best order (hub.js renderOrder) as a vertical stepper. The "Next up" step holds the page's one filled button. */
export function OrderStepper({ subject }: { subject: HubSubject }) {
  const { hydrated, hub, legacy } = useHub(subject.id);
  useHashReveal();
  const s = subject.id;
  const byId = new Map(subject.blocks.map((b) => [b.id, b]));
  const order = subject.recommendedOrder.filter((o) => byId.has(o.block));
  const state = order.map((o) => {
    const b = byId.get(o.block)!;
    const st = studied(b, hub, legacy);
    const pr = practised(subject, b, hub);
    return { studied: st, practised: pr, done: st && pr };
  });
  const firstOpen = hydrated ? state.findIndex((x) => !x.done) : -1;
  const doneCount = state.filter((x) => x.done).length;

  return (
    <div className="mx-auto w-full max-w-[52rem] pb-24">
      <header className="mb-10">
        <p className="mb-2 text-xs font-semibold tracking-[.07em] text-muted-foreground uppercase">Learn</p>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.02em]">Best order for marks</h1>
          <span className={cn("text-sm text-muted-foreground tabular-nums", !hydrated && "invisible")} data-testid="order-count">
            {doneCount} of {order.length} done
          </span>
        </div>
        <p className="mt-3 max-w-[62ch] text-[15px] leading-relaxed text-muted-foreground">
          Start at 1 with no background. Each block only needs the blocks listed under it, and each film opens with a
          one-minute recap of them. Do the film or walkthrough, then the block&rsquo;s practice, before moving on.
        </p>
      </header>

      <ol className="relative">
        {order.map((o, i) => {
          const b = byId.get(o.block)!;
          const { done, studied: st, practised: pr } = state[i]!;
          const isNext = i === firstOpen;
          const isDone = hydrated && done;
          const last = i === order.length - 1;
          return (
            <li
              key={o.block}
              id={`order-${o.block}`}
              className="relative grid scroll-mt-6 grid-cols-[2.25rem_minmax(0,1fr)_auto] gap-x-5 pb-9"
              data-state={isNext ? "next" : isDone ? "done" : "open"}
            >
              {!last && <span aria-hidden className="absolute top-10 bottom-1 left-[1.0625rem] w-px bg-border" />}
              <span
                aria-hidden
                className={cn(
                  "relative z-10 grid size-9 place-items-center rounded-full border text-sm font-medium tabular-nums",
                  isDone ? "border-primary bg-primary text-primary-foreground"
                    : isNext ? "border-focus-border bg-focus-bg text-focus"
                    : "border-border bg-card text-muted-foreground",
                )}
              >
                {isDone ? <Check className="size-4" /> : i + 1}
              </span>
              <div className="min-w-0 pt-1">
                <p className="text-xs text-muted-foreground tabular-nums">
                  {isNext && <span className="mr-1.5 font-semibold tracking-[.06em] text-focus uppercase">Next up</span>}
                  Block {b.id} · film {o.film}
                  {b.lesson && <> · walkthrough about {b.lesson.walkMinutes} min</>}
                  {hydrated && st && " · studied ✓"}
                  {hydrated && pr && " · practised ✓"}
                </p>
                <h2 className={cn("mt-1 text-lg font-semibold tracking-tight", isDone && "text-muted-foreground")}>{b.title}</h2>
                <p className="mt-1 max-w-[60ch] text-[15px] leading-relaxed">{o.why}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {o.needs.length ? (
                    <>
                      Needs{" "}
                      {o.needs.map((n, k) => {
                        const step = order.findIndex((x) => x.block === n);
                        return (
                          <span key={n}>
                            {k > 0 && ", "}
                            <a href={`#order-${n}`} className="underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-current">
                              step {step + 1} · {byId.get(n)?.title ?? n}
                            </a>
                          </span>
                        );
                      })}
                    </>
                  ) : "Needs nothing: start here"}
                </p>
              </div>
              <div className="flex w-[8.5rem] flex-col items-stretch gap-1 pt-1">
                {b.lesson && (
                  <Button asChild variant={isNext ? "default" : "outline"} size={isNext ? "lg" : "sm"} className={isNext ? "h-9 px-4" : ""}>
                    <Link href={`${href.learn(s, b.slug)}?stage=watch`}>Film + lesson</Link>
                  </Button>
                )}
                <Button asChild variant="ghost" size="sm" className="text-muted-foreground"><Link href={href.notes(s, b.slug)}>Notes</Link></Button>
                <Button asChild variant="ghost" size="sm" className="text-muted-foreground"><Link href={href.practice(s, `block-${b.id}`)}>Practice</Link></Button>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
