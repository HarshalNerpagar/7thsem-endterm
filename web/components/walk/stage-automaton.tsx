"use client";

import { motion, useReducedMotion } from "motion/react";

import { groupEdges, type EdgeGroup } from "@/lib/walk/model";
import type { ArrowState, ItemState } from "@/lib/walk/stage-state";
import type { Machine } from "@/lib/walk/types";
import { cn } from "@/lib/utils";

import { fadeTransition } from "./stage-motion";

// Automaton as SVG in the 1000×600 box: states (r = 40), accepting double rings,
// labelled arrows, self-loops above the state, a start arrow, curved pairs and
// back edges that bend below the row. Colours: teal fill = current state (every state
// of an NFA's current set gets the same fill), amber = the arrow being read or a mark
// (film convention, AGENTS.md). The double ring means accepting, nothing else, so a
// `mark` on a state is a dashed ring set well apart from the circle.

const R = 40;
/** Radius of a state's dashed "look here" ring: about 10 px of clear gap outside the circle. */
const MARK_R = R + 14;

interface Pt { x: number; y: number }

interface EdgeGeom {
  d: string;
  label: Pt;
  head: { at: Pt; angle: number };
}

function edgeGeometry(g: EdgeGroup, pos: Record<string, [number, number]>, all: EdgeGroup[]): EdgeGeom | null {
  const a = pos[g.from];
  const b = pos[g.to];
  if (!a || !b) return null;
  const A = { x: a[0], y: a[1] };
  const B = { x: b[0], y: b[1] };
  if (g.from === g.to) {
    // self-loop above the state
    const s = { x: A.x - 20, y: A.y - R + 4 };
    const e = { x: A.x + 20, y: A.y - R + 4 };
    const d = `M${s.x} ${s.y} C${A.x - 62} ${A.y - 128}, ${A.x + 62} ${A.y - 128}, ${e.x} ${e.y}`;
    return { d, label: { x: A.x, y: A.y - 118 }, head: { at: e, angle: 115 } };
  }
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len = Math.hypot(dx, dy) || 1;
  // left-of-travel normal in screen coordinates: forward edges bend up, back edges down
  const n = { x: dy / len, y: -dx / len };
  const reverse = all.some((o) => o.from === g.to && o.to === g.from);
  const blocked = Object.entries(pos).some(([id, [x, y]]) => {
    if (id === g.from || id === g.to) return false;
    const t = ((x - A.x) * dx + (y - A.y) * dy) / (len * len);
    if (t <= 0 || t >= 1) return false;
    return Math.hypot(A.x + t * dx - x, A.y + t * dy - y) < R + 22;
  });
  const bend = blocked ? Math.max(70, len * 0.24) : reverse ? 42 : 0;
  const C = { x: (A.x + B.x) / 2 + n.x * bend, y: (A.y + B.y) / 2 + n.y * bend };
  const dirA = bend ? { x: C.x - A.x, y: C.y - A.y } : { x: dx, y: dy };
  const dirB = bend ? { x: B.x - C.x, y: B.y - C.y } : { x: dx, y: dy };
  const la = Math.hypot(dirA.x, dirA.y) || 1;
  const lb = Math.hypot(dirB.x, dirB.y) || 1;
  const s = { x: A.x + (dirA.x / la) * R, y: A.y + (dirA.y / la) * R };
  const e = { x: B.x - (dirB.x / lb) * (R + 2), y: B.y - (dirB.y / lb) * (R + 2) };
  const mid = bend
    ? { x: 0.25 * s.x + 0.5 * C.x + 0.25 * e.x, y: 0.25 * s.y + 0.5 * C.y + 0.25 * e.y }
    : { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 };
  const off = 22;
  const label = { x: mid.x + n.x * off, y: mid.y + n.y * off };
  const angle = (Math.atan2(dirB.y, dirB.x) * 180) / Math.PI;
  const d = bend ? `M${s.x} ${s.y} Q${C.x} ${C.y} ${e.x} ${e.y}` : `M${s.x} ${s.y} L${e.x} ${e.y}`;
  return { d, label, head: { at: e, angle } };
}

function Head({ at, angle, className }: { at: Pt; angle: number; className: string }) {
  return <path d="M0 0 L-16 -8 L-16 8 z" transform={`translate(${at.x} ${at.y}) rotate(${angle})`} className={className} />;
}

export interface TapeView {
  symbols: string[];
  /** Symbols already read. */
  read: number;
  /** Index lit amber in this beat, or null. */
  pointer: number | null;
  /** Index whose symbol had no arrow. */
  stuck?: number | null;
}

export function AutomatonView({
  machine, layout, items = {}, current, active = [], lit, drawn = [], tape, instant, verdict = null, className,
}: {
  machine: Machine;
  layout: Record<string, [number, number]>;
  items?: Record<string, ItemState>;
  current: string | null;
  /** The NFA's current set (`active` move): each state is filled teal like `current`. */
  active?: readonly string[];
  lit: string | null;
  drawn?: ArrowState[];
  tape?: TapeView;
  instant: boolean;
  verdict?: "accept" | "reject" | null;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const groups = groupEdges(machine);
  const opacity = (id: string) => (items[id]?.hidden ? 0 : items[id]?.dim ? 0.4 : 1);
  const drawnEdge = new Set(drawn.map((a) => `${a.from}->${a.to}`));
  const extra = drawn.filter((a) => !groups.some((g) => g.from === a.from && g.to === a.to));
  const start = layout[machine.start];
  const tapeY = 520;
  const cell = 58;
  const tapeX = tape ? 500 - (tape.symbols.length * cell) / 2 : 0;

  return (
    <svg viewBox="0 0 1000 600" className={cn("h-full w-full overflow-visible", className)} role="img" aria-label="State diagram">
      {/* start arrow */}
      {start && (
        <g opacity={opacity(machine.start)}>
          <line x1={start[0] - R - 64} y1={start[1]} x2={start[0] - R - 4} y2={start[1]} className="stroke-muted-foreground" strokeWidth={3} />
          <Head at={{ x: start[0] - R - 2, y: start[1] }} angle={0} className="fill-muted-foreground" />
          <text x={start[0] - R - 70} y={start[1] - 14} className="fill-muted-foreground font-sans text-[20px] font-medium">start</text>
        </g>
      )}

      {/* edges */}
      {groups.map((g) => {
        const geom = edgeGeometry(g, layout, groups);
        if (!geom) return null;
        const isLit = lit === g.id;
        const isMarked = items[g.id]?.mark || drawnEdge.has(g.id);
        const hot = isLit || isMarked;
        return (
          <motion.g
            key={g.id}
            data-edge={g.id}
            data-lit={isLit || undefined}
            initial={false}
            animate={{ opacity: opacity(g.id) }}
            transition={fadeTransition(instant)}
          >
            <path d={geom.d} fill="none" className={cn("stroke-muted-foreground/80 transition-[stroke] duration-200", hot && "stroke-focus")} strokeWidth={hot ? 4.5 : 3} />
            {hot && !instant && !reduced && (
              <motion.path
                key={`${g.id}-draw-${isLit ? "lit" : "mark"}`}
                d={geom.d}
                fill="none"
                className="stroke-focus"
                strokeWidth={4.5}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
              />
            )}
            <Head at={geom.head.at} angle={geom.head.angle} className={cn("fill-muted-foreground transition-[fill] duration-200", hot && "fill-focus")} />
            <g transform={`translate(${geom.label.x} ${geom.label.y})`}>
              <rect x={-g.symbols.join(", ").length * 9 - 8} y={-19} width={g.symbols.join(", ").length * 18 + 16} height={36} rx={6} className="fill-card" />
              <text textAnchor="middle" dominantBaseline="central" className={cn("fill-foreground font-mono text-[28px] font-semibold", hot && "fill-focus")}>
                {g.symbols.join(", ")}
              </text>
            </g>
          </motion.g>
        );
      })}

      {/* arrows drawn by an `arrow` move between states with no edge */}
      {extra.map((a) => {
        const p = layout[a.from];
        const q = layout[a.to];
        if (!p || !q) return null;
        const geom = edgeGeometry({ id: a.key, from: a.from, to: a.to, symbols: [a.label ?? ""] }, layout, groups);
        if (!geom) return null;
        return (
          <g key={a.key} data-arrow={a.key}>
            <motion.path d={geom.d} fill="none" className="stroke-focus" strokeWidth={3.5} strokeDasharray="8 7"
              initial={{ opacity: instant ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ duration: instant ? 0 : 0.35 }} />
            <Head at={geom.head.at} angle={geom.head.angle} className="fill-focus" />
            {a.label && <text x={geom.label.x} y={geom.label.y} textAnchor="middle" dominantBaseline="central" className="fill-focus font-mono text-[26px] font-semibold">{a.label}</text>}
          </g>
        );
      })}

      {/* states */}
      {machine.states.map((s) => {
        const p = layout[s];
        if (!p) return null;
        const isCurrent = current === s || active.includes(s);
        const accepting = machine.accept.includes(s);
        const marked = items[s]?.mark;
        const finalTone = isCurrent && verdict ? (verdict === "accept" ? "reason" : "trap") : null;
        return (
          <motion.g
            key={s}
            data-state={s}
            data-current={isCurrent || undefined}
            initial={false}
            animate={{ opacity: opacity(s) }}
            transition={fadeTransition(instant)}
          >
            <circle cx={p[0]} cy={p[1]} r={R}
              className={cn("fill-card stroke-foreground/85 transition-[fill,stroke] duration-200",
                isCurrent && "fill-reason-mark stroke-reason",
                finalTone === "trap" && "fill-trap-mark stroke-trap")}
              strokeWidth={isCurrent ? 4 : 3}
              style={instant ? { transition: "none" } : undefined}
            />
            {accepting && (
              <circle cx={p[0]} cy={p[1]} r={R - 7} fill="none"
                className={cn("stroke-foreground/85", isCurrent && "stroke-reason", finalTone === "trap" && "stroke-trap")} strokeWidth={2.5} />
            )}
            <text x={p[0]} y={p[1]} textAnchor="middle" dominantBaseline="central"
              className={cn("fill-foreground font-mono text-[28px] font-semibold", isCurrent && "fill-reason", finalTone === "trap" && "fill-trap")}>
              {s}
            </text>
            {marked && (
              // "Look here" on a state: a dashed amber ring with a clear gap from the
              // circle, so it never reads as an accepting double ring. One soft pulse in.
              <motion.circle
                cx={p[0]} cy={p[1]} fill="none" className="stroke-focus" strokeWidth={3.5}
                strokeDasharray="11 9" strokeLinecap="round"
                initial={instant || reduced ? false : { r: MARK_R + 8, opacity: 0 }}
                animate={{ r: MARK_R, opacity: 1 }}
                transition={{ duration: instant || reduced ? 0 : 0.35, ease: "easeOut" }}
                data-ring="dashed"
              />
            )}
          </motion.g>
        );
      })}

      {/* input tape */}
      {tape && (
        <g data-tape="">
          {tape.symbols.map((sym, i) => {
            const used = i < tape.read;
            const isLit = tape.pointer === i;
            const stuck = tape.stuck === i;
            return (
              <g key={i} data-cell={i} data-lit={isLit || undefined}>
                <rect x={tapeX + i * cell} y={tapeY} width={cell - 6} height={cell} rx={7}
                  className={cn("fill-muted stroke-border transition-[fill,stroke] duration-150",
                    used && "fill-card", isLit && "fill-focus-mark stroke-focus", stuck && "fill-trap-mark stroke-trap")}
                  strokeWidth={2} />
                <text x={tapeX + i * cell + (cell - 6) / 2} y={tapeY + cell / 2} textAnchor="middle" dominantBaseline="central"
                  className={cn("fill-foreground font-mono text-[30px] font-semibold", used && !isLit && "fill-muted-foreground", isLit && "fill-focus", stuck && "fill-trap")}>
                  {sym}
                </text>
              </g>
            );
          })}
          <text x={tapeX + tape.symbols.length * cell + 14} y={tapeY + cell / 2} dominantBaseline="central" className="fill-muted-foreground font-sans text-[22px] font-medium tabular-nums">
            read {tape.read}/{tape.symbols.length}
          </text>
        </g>
      )}
    </svg>
  );
}
