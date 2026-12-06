"use client";

import { AnimatePresence, motion } from "motion/react";
import { elSize, STACK, stackChipW, stackOffsets } from "@/lib/walk/model";
import type { El, Tone } from "@/lib/walk/types";
import type { StageState } from "@/lib/walk/stage-state";
import { cn } from "@/lib/utils";

import { MarkRing, moveTransition, fadeTransition } from "./stage-motion";

// (x, y) is the element's centre and its box size comes from elSize() (the block 01
// writer checks overlaps with the same numbers). Fonts are set so text fits those
// boxes: mono at 30 box-px is 18 px per character, Inter at 22 is about 12.

const TYPE_CLASS: Record<El["type"], string> = {
  char: "justify-center rounded-md border border-border bg-muted/70 font-mono text-[32px] font-semibold",
  chip: "justify-center rounded-lg border border-border bg-muted font-mono text-[30px] font-semibold",
  code: "justify-center rounded-lg border border-border bg-muted/60 font-mono text-[30px] font-medium",
  text: "justify-center text-[22px] leading-none font-medium",
  label: "justify-center text-[19px] leading-none font-medium text-muted-foreground",
  box: "justify-center rounded-xl border-2 border-border px-2 text-center text-[21px] leading-tight",
  slot: "justify-center rounded-lg border-2 border-dashed border-border/90 font-mono text-[30px] text-muted-foreground",
  stack: "justify-start",
};

const TONE_CLASS: Record<Tone, Record<"filled" | "plain", string>> = {
  ink: { filled: "", plain: "text-foreground" },
  look: { filled: "border-focus-border bg-focus-mark text-focus", plain: "text-focus" },
  reason: { filled: "border-reason-border bg-reason-mark text-reason", plain: "text-reason" },
  trap: { filled: "border-trap-border bg-trap-mark text-trap", plain: "text-trap" },
  exam: { filled: "border-exam-border bg-exam-mark text-exam", plain: "text-exam" },
  muted: { filled: "text-muted-foreground", plain: "text-muted-foreground" },
};

const filled = (t: El["type"]) => t === "char" || t === "chip" || t === "code" || t === "box" || t === "slot";

const COLOR_TRANSITION = "background-color 200ms ease-out, color 200ms ease-out, border-color 200ms ease-out";

/** A `stack` element: a floor on the left, chips left to right, top on the right. */
function StackTray({ el, state, instant }: { el: El; state: StageState; instant: boolean }) {
  const chips = state.items[el.id]?.chips ?? [];
  const texts = chips.map((id) => state.items[id]?.text ?? "");
  const offsets = stackOffsets(texts);
  const placed = chips.map((id, i) => ({ id, text: texts[i]!, w: stackChipW(texts[i]!), at: offsets[i]! }));
  return (
    <>
      {/* the floor: bottom rule and a left wall; the right end stays open */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-[4px] left-0 w-[3px] rounded-full bg-muted-foreground/70" />
      <span aria-hidden="true" className="pointer-events-none absolute right-0 bottom-0 left-0 h-[3px] rounded-full bg-muted-foreground/70" />
      <AnimatePresence initial={false}>
        {placed.map((c) => {
          const s = state.items[c.id];
          const tone = s?.tone ?? "ink";
          return (
            <motion.span
              key={c.id}
              data-chip={c.id}
              data-mark={s?.mark || undefined}
              className={cn(
                "absolute top-[8px] inline-flex items-center justify-center rounded-lg border border-border bg-muted font-mono text-[26px] font-semibold whitespace-nowrap",
                TONE_CLASS[tone].filled,
                state.trace.lit === c.id && "border-focus-border bg-focus-mark text-focus",
              )}
              style={{ width: c.w, height: STACK.chipH, left: 0, transition: instant ? "none" : COLOR_TRANSITION }}
              initial={{ opacity: 0, x: c.at + 40 }}
              animate={{ opacity: s?.dim ? 0.4 : 1, x: c.at }}
              exit={{ opacity: 0, x: c.at + 40, transition: { duration: instant ? 0 : 0.28, ease: [0.4, 0, 1, 1] } }}
              transition={{ x: moveTransition(instant), opacity: fadeTransition(instant) }}
            >
              {c.text}
              <MarkRing on={Boolean(s?.mark)} instant={instant} radius={10} inset={5} />
            </motion.span>
          );
        })}
      </AnimatePresence>
    </>
  );
}

interface Size { w: number; h: number }

function anchor(a: { x: number; y: number }, s: Size, b: { x: number; y: number }, t: Size) {
  const ac = { x: a.x + s.w / 2, y: a.y + s.h / 2 };
  const bc = { x: b.x + t.w / 2, y: b.y + t.h / 2 };
  // Boxes in different rows connect bottom-to-top (tree edges); boxes in one row connect side to side.
  const vertical = Math.abs(bc.y - ac.y) >= (s.h + t.h) / 2 + 16;
  if (vertical) {
    const down = bc.y > ac.y;
    return {
      x1: ac.x, y1: down ? a.y + s.h + 6 : a.y - 6,
      x2: bc.x, y2: down ? b.y - 10 : b.y + t.h + 10,
    };
  }
  const right = bc.x > ac.x;
  return { x1: right ? a.x + s.w + 6 : a.x - 6, y1: ac.y, x2: right ? b.x - 10 : b.x + t.w + 10, y2: bc.y };
}

export function ElementsStage({
  items, state, instant,
}: { items: El[]; state: StageState; instant: boolean }) {
  // Elements made by `copy`: the source element again, under the new id.
  const source = new Map(items.map((el) => [el.id, el]));
  const copies: El[] = [];
  for (const [id, s] of Object.entries(state.items)) {
    if (!s.copyOf || source.has(id)) continue;
    const from = source.get(s.copyOf) ?? copies.find((c) => c.id === s.copyOf);
    if (from) copies.push({ ...from, id, hidden: false, dimmed: false });
  }
  const all = copies.length ? [...items, ...copies] : items;
  const sizeOf = (el: El): Size => {
    const text = state.items[el.id]?.text ?? el.text;
    return elSize(el.type, text, el.w);
  };
  const sizes: Record<string, Size> = Object.fromEntries(all.map((el) => [el.id, sizeOf(el)]));

  /** Top-left corner from the (possibly moved) centre. */
  const at = (el: El) => {
    const { w, h } = sizes[el.id]!;
    return { x: (state.items[el.id]?.x ?? el.x) - w / 2, y: (state.items[el.id]?.y ?? el.y) - h / 2 };
  };
  const byId = new Map(all.map((el) => [el.id, el]));
  const pointer = state.trace.pointer ? byId.get(state.trace.pointer) : undefined;

  return (
    <>
      <AnimatePresence initial={false}>
        {all.map((el) => {
          const s = state.items[el.id];
          const hidden = s?.hidden ?? false;
          const dim = s?.dim ?? false;
          const lit = state.trace.lit === el.id;
          const visited = state.trace.visited.includes(el.id);
          const { x, y } = at(el);
          const tone = s?.tone ?? el.tone ?? (el.type === "label" ? "muted" : "ink");
          const isStack = el.type === "stack";
          const text = s?.text ?? el.text;
          const isSpace = el.type === "char" && text === " ";
          return (
            <motion.div
              key={el.id}
              data-el={el.id}
              data-hidden={hidden || undefined}
              data-mark={s?.mark || undefined}
              data-lit={lit || undefined}
              data-copy-of={s?.copyOf}
              data-tone={s?.tone}
              className={cn(
                "absolute top-0 left-0 inline-flex items-center whitespace-nowrap",
                TYPE_CLASS[el.type],
                TONE_CLASS[tone][filled(el.type) ? "filled" : "plain"],
                visited && !lit && "border-reason-border text-reason",
                lit && "border-focus-border bg-focus-mark text-focus",
                hidden && "pointer-events-none",
              )}
              style={{ width: sizes[el.id]!.w, height: sizes[el.id]!.h, transition: instant ? "none" : COLOR_TRANSITION }}
              initial={{ opacity: 0, x, y: y + 8 }}
              animate={{ opacity: hidden ? 0 : dim ? 0.4 : 1, x, y: hidden ? y + 8 : y }}
              exit={{ opacity: 0, transition: { duration: instant ? 0 : 0.18 } }}
              transition={{ x: moveTransition(instant), y: moveTransition(instant), opacity: fadeTransition(instant) }}
            >
              {isStack ? <StackTray el={el} state={state} instant={instant} /> : (
              <AnimatePresence mode="popLayout" initial={false}>
                {/* shrink-0 + justify-center: a glyph wider than its elSize box (✓, ε, ⇒) overflows
                    evenly on both sides, so it stays centred on (x, y) and is never clipped. */}
                <motion.span
                  key={text}
                  className={cn("shrink-0 text-center", isSpace && "text-muted-foreground/70")}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={fadeTransition(instant)}
                >
                  {isSpace ? "·" : text}
                </motion.span>
              </AnimatePresence>
              )}
              {!isStack && <MarkRing on={Boolean(s?.mark)} instant={instant} radius={el.type === "box" ? 14 : 10} />}
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* trace pointer: a caret under the element being read */}
      {pointer && sizes[pointer.id] && (
        <motion.div
          aria-hidden="true"
          className="absolute top-0 left-0 size-0 border-x-[11px] border-b-[14px] border-x-transparent border-b-focus"
          initial={false}
          animate={{ x: at(pointer).x + sizes[pointer.id]!.w / 2 - 11, y: at(pointer).y + sizes[pointer.id]!.h + 10 }}
          transition={{ duration: instant ? 0 : 0.3, ease: [0.4, 0, 0.2, 1] }}
        />
      )}

      {/* arrows drawn by the `arrow` move */}
      <svg className="pointer-events-none absolute inset-0 overflow-visible" width={1000} height={600} viewBox="0 0 1000 600" aria-hidden="true">
        <defs>
          <marker id="walk-el-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="fill-foreground/80" />
          </marker>
        </defs>
        <AnimatePresence initial={false}>
          {state.arrows.map((a) => {
            const A = byId.get(a.from);
            const B = byId.get(a.to);
            if (!A || !B || !sizes[A.id] || !sizes[B.id]) return null;
            const p = anchor(at(A), sizes[A.id]!, at(B), sizes[B.id]!);
            const mx = (p.x1 + p.x2) / 2;
            const my = (p.y1 + p.y2) / 2;
            return (
              <motion.g key={a.key} data-arrow={a.key} exit={{ opacity: 0 }}>
                <motion.path
                  d={`M${p.x1} ${p.y1} L${p.x2} ${p.y2}`}
                  className="stroke-foreground/80"
                  strokeWidth={3}
                  fill="none"
                  markerEnd="url(#walk-el-head)"
                  initial={{ pathLength: instant ? 1 : 0, opacity: 1 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: instant ? 0 : 0.35, ease: "easeOut" }}
                />
                {a.label && (
                  <motion.text
                    x={mx + 10}
                    y={my - 10}
                    className="fill-muted-foreground font-sans text-[22px] font-medium"
                    initial={{ opacity: instant ? 1 : 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: instant ? 0 : 0.35, duration: instant ? 0 : 0.2 }}
                  >
                    {a.label}
                  </motion.text>
                )}
              </motion.g>
            );
          })}
        </AnimatePresence>
      </svg>
    </>
  );
}
