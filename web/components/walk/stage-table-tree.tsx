"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import { cellId, colId, layoutTree } from "@/lib/walk/model";
import type { StageState } from "@/lib/walk/stage-state";
import type { Table, TreeNode } from "@/lib/walk/types";
import { cn } from "@/lib/utils";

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
    };
  };
}

function Swap({ text, instant }: { text: string; instant: boolean }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={text} className="inline-block" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fadeTransition(instant)}>
        {text || " "}
      </motion.span>
    </AnimatePresence>
  );
}

function Cell({ id, as: As, look, instant, className, children }: {
  id: string;
  as: "td" | "th";
  look: ReturnType<ReturnType<typeof useCellLook>>;
  instant: boolean;
  className?: string;
  children: ReactNode;
}) {
  const M = As === "td" ? motion.td : motion.th;
  return (
    <M
      data-cell={id}
      data-lit={look.lit || undefined}
      data-mark={look.mark || undefined}
      initial={false}
      animate={{ opacity: look.opacity }}
      transition={fadeTransition(instant)}
      className={cn(
        "relative border-b border-border px-5 py-3 transition-colors duration-200",
        look.visited && !look.lit && "text-reason",
        look.lit && "bg-focus-mark text-focus",
        className,
      )}
      style={instant ? { transition: "none" } : undefined}
    >
      {children}
      <MarkRing on={look.mark} instant={instant} radius={6} inset={-3} />
    </M>
  );
}

/** A table stage: mono cells, row rules, an ACTION/GOTO split rule (visual-design §3). */
export function TableStage({ table, state, instant }: { table: Table; state: StageState; instant: boolean }) {
  const look = useCellLook(state);
  const split = (i: number) => table.split !== undefined && i === table.split && "border-l-2 border-l-border";
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <table className="border-collapse font-mono text-[32px] font-medium tabular-nums" data-table="">
        <thead>
          <tr>
            <th className="border-b-2 border-border px-5 py-2 text-left font-sans text-[22px] font-semibold text-muted-foreground">{table.corner ?? ""}</th>
            {table.cols.map((c, i) => (
              <Cell key={c} id={colId(c)} as="th" look={look(colId(c))} instant={instant}
                className={cn("border-b-2 text-center font-semibold text-muted-foreground", split(i))}>
                <Swap text={look(colId(c)).text ?? c} instant={instant} />
              </Cell>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r) => (
            <tr key={r.head}>
              <Cell id={r.head} as="th" look={look(r.head)} instant={instant} className="text-left font-semibold">
                <Swap text={look(r.head).text ?? r.head} instant={instant} />
              </Cell>
              {table.cols.map((c, i) => {
                const id = cellId(r.head, c);
                const l = look(id);
                return (
                  <Cell key={c} id={id} as="td" look={l} instant={instant} className={cn("min-w-[120px] text-center", split(i))}>
                    <Swap text={l.text ?? r.cells[i] ?? ""} instant={instant} />
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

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
              className={cn("fill-card stroke-foreground/80", l.visited && !l.lit && "stroke-reason fill-reason-mark", l.lit && "fill-focus-mark stroke-focus")} />
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central"
              className={cn("fill-foreground font-mono text-[30px] font-semibold", l.lit && "fill-focus", l.visited && !l.lit && "fill-reason")}>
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
