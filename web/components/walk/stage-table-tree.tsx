"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { cellId, colId, fitTable, groupId, layoutTree, REASON_ID, TABLE_BOX } from "@/lib/walk/model";
import type { StageState } from "@/lib/walk/stage-state";
import type { Table, Tone, TreeNode } from "@/lib/walk/types";
import { cn } from "@/lib/utils";

import { RichText } from "./rich-text";
import { MarkRing, fadeTransition } from "./stage-motion";

function useCellLook(state: StageState) {
  return (id: string) => {
    const s = state.items[id];
    return {
      opacity: s?.hidden ? 0 : s?.dim ? 0.4 : 1,
      mark: Boolean(s?.mark),
      lit: state.trace.lit === id,
      visited: state.trace.visited.includes(id),
      text: s?.text,
      tone: s?.tone,
    };
  };
}

/** Cell colours for a `tone` move (the 200 ms colour transition comes from the cell). */
const CELL_TONE: Record<Tone, string> = {
  ink: "text-foreground",
  look: "bg-focus-mark text-focus",
  reason: "bg-reason-mark text-reason",
  trap: "bg-trap-mark text-trap",
  exam: "bg-exam-mark text-exam",
  muted: "text-muted-foreground",
};

function Swap({ text, instant, style }: { text: string; instant: boolean; style?: CSSProperties }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={text} className="inline-block" style={style} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fadeTransition(instant)}>
        {text || " "}
      </motion.span>
    </AnimatePresence>
  );
}

function Cell({ id, as: As, look, instant, className, children, pad, colSpan }: {
  id: string;
  as: "td" | "th";
  look: ReturnType<ReturnType<typeof useCellLook>>;
  instant: boolean;
  className?: string;
  children: ReactNode;
  /** Fit mode: padding in box px (classic uses px-5 py-3). */
  pad?: { x: number; y: number };
  colSpan?: number;
}) {
  const M = As === "td" ? motion.td : motion.th;
  const style: CSSProperties = {
    ...(instant ? { transition: "none" } : {}),
    ...(pad ? { padding: `${pad.y}px ${pad.x}px` } : {}),
  };
  return (
    <M
      data-cell={id}
      data-lit={look.lit || undefined}
      data-mark={look.mark || undefined}
      data-tone={look.tone}
      colSpan={colSpan}
      initial={false}
      animate={{ opacity: look.opacity }}
      transition={fadeTransition(instant)}
      className={cn(
        "relative border-b border-border transition-colors duration-200",
        !pad && "px-5 py-3",
        look.visited && !look.lit && "text-reason",
        look.lit && "bg-focus-mark text-focus",
        className,
        look.tone && CELL_TONE[look.tone],
      )}
      style={Object.keys(style).length ? style : undefined}
    >
      {children}
      <MarkRing on={look.mark} instant={instant} radius={6} inset={-3} />
    </M>
  );
}

/** The reason line under a table (`stage.reason`, id `reason`). */
function ReasonLine({ text, look, instant }: { text: string; look: ReturnType<ReturnType<typeof useCellLook>>; instant: boolean }) {
  return (
    <motion.p
      data-cell={REASON_ID}
      data-reason=""
      data-tone={look.tone}
      initial={false}
      animate={{ opacity: look.opacity }}
      transition={fadeTransition(instant)}
      className={cn(
        "relative mt-4 max-w-[940px] rounded-md px-3 py-1 text-center font-sans text-[22px] leading-snug font-medium text-muted-foreground transition-colors duration-200",
        look.tone && CELL_TONE[look.tone],
      )}
      style={instant ? { transition: "none" } : undefined}
    >
      <RichText text={look.text ?? text} />
      <MarkRing on={look.mark} instant={instant} radius={6} inset={2} />
    </motion.p>
  );
}

/**
 * A table stage: mono cells, row rules, an ACTION/GOTO split rule (visual-design §3).
 * Small tables keep the original roomy look; bigger ones (a 5×6 LL(1) table, a 12-state
 * SLR table) shrink the font to fit, never below 18, then wrap long cells at spaces
 * (fitTable in model.ts). If even that overflows, the whole table scales down: never clipped.
 */
export function TableStage({ table, state, instant, reason }: { table: Table; state: StageState; instant: boolean; reason?: string }) {
  const look = useCellLook(state);
  const fit = useMemo(() => fitTable(table, { reason: reason !== undefined }), [table, reason]);
  const frame = useRef<HTMLDivElement>(null);
  const [shrink, setShrink] = useState(1);

  // Safety net: measure the drawn table and scale it down if the estimate was short.
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el || fit.mode === "classic") { setShrink(1); return; }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    setShrink(Math.min(1, TABLE_BOX.w / Math.max(1, w), TABLE_BOX.h / Math.max(1, h)));
  }, [fit, table, state, reason]);

  // Heavier rules where ACTION meets GOTO: `split`, and every group boundary.
  const rules = new Set<number>();
  if (table.split !== undefined) rules.add(table.split);
  let at = 0;
  for (const g of table.groups ?? []) { if (at > 0) rules.add(at); at += g.span; }
  const split = (i: number) => rules.has(i) && "border-l-2 border-l-border";

  const classic = fit.mode === "classic";
  const pad = classic ? undefined : { x: fit.padX, y: fit.padY };
  const capOf = (i: number) => (classic ? null : fit.caps[i] ?? null);
  const textStyle = (i: number | null): CSSProperties | undefined => {
    if (classic) return undefined;
    const cap = i === null ? null : capOf(i);
    return cap ? { whiteSpace: "pre-line", maxWidth: `${cap}ch`, lineHeight: `${fit.lineH}px` } : { whiteSpace: "pre", lineHeight: `${fit.lineH}px` };
  };

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center p-6">
      <div
        ref={frame}
        className="flex flex-col items-center"
        style={shrink < 1 ? { transform: `scale(${shrink})` } : undefined}
        data-table-fit={classic ? "classic" : `${fit.font}${fit.caps.some((c) => c !== null) ? "-wrap" : ""}${shrink < 1 ? "-scaled" : ""}`}
      >
        <table
          className={cn("border-collapse font-mono font-medium tabular-nums", classic && "text-[32px]")}
          style={classic ? undefined : { fontSize: fit.font, lineHeight: `${fit.lineH}px` }}
          data-table=""
        >
          <thead>
            {table.groups && (
              <tr data-groups="">
                <th className="border-b border-border" style={pad ? { padding: `${pad.y}px ${pad.x}px` } : undefined} />
                {table.groups.map((g, gi) => {
                  const gid = groupId(g.label);
                  const first = table.groups!.slice(0, gi).reduce((n, x) => n + x.span, 0);
                  return (
                    <Cell key={gid} id={gid} as="th" look={look(gid)} instant={instant} pad={pad} colSpan={g.span}
                      className={cn("text-center font-sans text-[0.8em] font-semibold tracking-[.08em] text-muted-foreground uppercase", split(first))}>
                      <Swap text={look(gid).text ?? g.label} instant={instant} />
                    </Cell>
                  );
                })}
              </tr>
            )}
            <tr>
              <th
                className={cn("border-b-2 border-border text-left font-sans font-semibold text-muted-foreground", classic ? "px-5 py-2 text-[22px]" : "text-[0.75em]")}
                style={pad ? { padding: `${pad.y}px ${pad.x}px` } : undefined}
              >
                {table.corner ?? ""}
              </th>
              {table.cols.map((c, i) => (
                <Cell key={c} id={colId(c)} as="th" look={look(colId(c))} instant={instant} pad={pad}
                  className={cn("border-b-2 text-center font-semibold text-muted-foreground", split(i))}>
                  <Swap text={look(colId(c)).text ?? c} instant={instant} style={textStyle(null)} />
                </Cell>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r.head}>
                <Cell id={r.head} as="th" look={look(r.head)} instant={instant} pad={pad} className="text-left font-semibold whitespace-nowrap">
                  <Swap text={look(r.head).text ?? r.head} instant={instant} style={textStyle(null)} />
                </Cell>
                {table.cols.map((c, i) => {
                  const id = cellId(r.head, c);
                  const l = look(id);
                  return (
                    <Cell key={c} id={id} as="td" look={l} instant={instant} pad={pad}
                      className={cn(classic && "min-w-[120px]", "text-center", split(i))}>
                      <Swap text={l.text ?? r.cells[i] ?? ""} instant={instant} style={textStyle(i)} />
                    </Cell>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {reason !== undefined && <ReasonLine text={reason} look={look(REASON_ID)} instant={instant} />}
      </div>
    </div>
  );
}

/** Tree node colours for a `tone` move: [circle, label]. */
const TREE_TONE: Record<Tone, [string, string]> = {
  ink: ["", ""],
  look: ["fill-focus-mark stroke-focus", "fill-focus"],
  reason: ["fill-reason-mark stroke-reason", "fill-reason"],
  trap: ["fill-trap-mark stroke-trap", "fill-trap"],
  exam: ["fill-exam-mark stroke-exam", "fill-exam"],
  muted: ["stroke-muted-foreground", "fill-muted-foreground"],
};

/** A tree stage: SVG, tidy layout, nodes grow in with `appear`. */
export function TreeStage({ tree, state, instant }: { tree: TreeNode; state: StageState; instant: boolean }) {
  const reduced = useReducedMotion();
  const nodes = layoutTree(tree);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const look = useCellLook(state);
  const RN = 34;
  return (
    <svg viewBox="0 0 1000 600" className="h-full w-full overflow-visible" role="img" aria-label="Tree">
      {nodes.map((n) => {
        if (!n.parent) return null;
        const p = byId.get(n.parent)!;
        const dx = n.x - p.x;
        const dy = n.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        return (
          <motion.line key={`e-${n.id}`} x1={p.x + (dx / len) * RN} y1={p.y + (dy / len) * RN} x2={n.x - (dx / len) * RN} y2={n.y - (dy / len) * RN}
            className="stroke-muted-foreground/80" strokeWidth={3}
            initial={false} animate={{ opacity: Math.min(look(n.id).opacity, look(p.id).opacity) }} transition={fadeTransition(instant)} />
        );
      })}
      {nodes.map((n) => {
        const l = look(n.id);
        return (
          <motion.g key={n.id} data-node={n.id} data-lit={l.lit || undefined} initial={false} animate={{ opacity: l.opacity }} transition={fadeTransition(instant)}>
            <circle cx={n.x} cy={n.y} r={RN} strokeWidth={3}
              data-tone={l.tone}
              style={instant ? undefined : { transition: "fill 200ms ease-out, stroke 200ms ease-out" }}
              className={cn("fill-card stroke-foreground/80", l.tone && TREE_TONE[l.tone][0], l.visited && !l.lit && "stroke-reason fill-reason-mark", l.lit && "fill-focus-mark stroke-focus")} />
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central"
              style={instant ? undefined : { transition: "fill 200ms ease-out" }}
              className={cn("fill-foreground font-mono text-[30px] font-semibold", l.tone && TREE_TONE[l.tone][1], l.lit && "fill-focus", l.visited && !l.lit && "fill-reason")}>
              {l.text ?? n.label}
            </text>
            {l.mark && (
              <motion.circle cx={n.x} cy={n.y} r={RN + 9} fill="none" className="stroke-focus" strokeWidth={3.5} data-ring=""
                strokeDasharray={reduced ? "8 6" : undefined}
                initial={instant || reduced ? false : { pathLength: 0 }} animate={reduced ? undefined : { pathLength: 1 }}
                transition={{ duration: instant ? 0 : 0.35 }} />
            )}
          </motion.g>
        );
      })}
    </svg>
  );
}
