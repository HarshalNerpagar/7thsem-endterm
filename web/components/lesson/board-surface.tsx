"use client";

import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";

import { cn } from "@/lib/utils";

export type Reveal = "none" | "fresh" | "saved";

export interface BoardHandle {
  /** Pulse the deciding board item: [data-why~="why"], else .is-evidence, else the focus item (v1 point()). */
  point: (why: string | null) => void;
}

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The dark board: the optional keep strip and the step's board HTML. The HTML is set
 * imperatively (not through React), so class changes made here — revealing .is-hidden
 * items, the .is-pointed pulse — survive re-renders. Element ids match v1
 * (#walk-board, #walk-keep) because one lesson's inline <style> targets #walk-board.
 */
export function BoardSurface({
  stepKey, board, keep, reveal, fixedDark, className, ref,
}: {
  /** Changes on every step, so the same HTML on two steps still re-renders and animates. */
  stepKey: number;
  board: string;
  keep: string;
  reveal: Reveal;
  fixedDark: boolean;
  className?: string;
  ref?: Ref<BoardHandle>;
}) {
  const diagram = useRef<HTMLDivElement>(null);
  const keepStrip = useRef<HTMLDivElement>(null);
  const shown = useRef<{ stepKey: number; board: string; keep: string } | null>(null);
  const revealed = useRef<Reveal>("none");

  const items = (selector: string): HTMLElement[] => [diagram.current, keepStrip.current]
    .flatMap((root) => (root ? Array.from(root.querySelectorAll<HTMLElement>(`:is(${selector})`)) : []));

  useLayoutEffect(() => {
    const root = diagram.current;
    if (!root) return;
    const last = shown.current;
    const changed = !last || last.stepKey !== stepKey || last.board !== board || last.keep !== keep;
    if (changed) {
      root.innerHTML = board;
      if (keepStrip.current) keepStrip.current.innerHTML = keep;
      root.scrollTop = 0;
      root.scrollLeft = 0;
      shown.current = { stepKey, board, keep };
      revealed.current = "none";
      if (last && !reduceMotion()) {
        root.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }],
          { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" });
        const focus = root.querySelector<HTMLElement>(".is-focus, .active, [data-focus]");
        focus?.animate([{ opacity: 0.45, translate: "0 7px" }, { opacity: 1, translate: "0 0" }],
          { duration: 450, easing: "ease-out" });
      }
    }
    if (reveal !== "none" && revealed.current === "none") {
      // v1 finish(): clear the pulse, show withheld items, mark them new only on a fresh answer.
      items(".is-pointed").forEach((item) => item.classList.remove("is-pointed"));
      items(".is-hidden").forEach((item) => {
        item.classList.remove("is-hidden");
        if (reveal === "fresh") item.classList.add("is-new");
      });
      revealed.current = reveal;
    }
  });

  useImperativeHandle(ref, () => ({
    point(why) {
      items(".is-pointed").forEach((item) => item.classList.remove("is-pointed"));
      let targets = why === null ? [] : items(`[data-why~="${CSS.escape(why)}"]`);
      if (!targets.length) targets = items(".is-evidence");
      if (!targets.length) targets = items(".is-focus, .active");
      targets.forEach((item) => { void item.offsetWidth; item.classList.add("is-pointed"); });
      targets[0]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    },
  }));

  return (
    <div className={cn("lesson-board", className)} data-fixed-dark={fixedDark || undefined} data-testid="lesson-board">
      <div ref={keepStrip} id="walk-keep" className="cd-keep" hidden={!keep} />
      <div ref={diagram} id="walk-board" className="course-diagram" data-testid="board-diagram" />
    </div>
  );
}
