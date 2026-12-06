"use client";

import { AnimatePresence, motion } from "motion/react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { BOX_H, BOX_W, machineLayout, resolveStage } from "@/lib/walk/model";
import type { StageState } from "@/lib/walk/stage-state";
import type { Stage, WalkData } from "@/lib/walk/types";

import { AutomatonView } from "./stage-automaton";
import { ElementsStage } from "./stage-elements";
import { TableStage, TreeStage } from "./stage-table-tree";

/** Scales a 1000×600 box to fit its parent (never past 1.6×), centred. */
export function ScaledBox({ children, testId }: { children: ReactNode; testId?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    const fit = () => {
      const { width, height } = el.getBoundingClientRect();
      setScale(Math.max(0.1, Math.min(width / BOX_W, height / BOX_H, 1.6)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} className="relative min-h-0 w-full flex-1" data-testid={testId}>
      <div
        className="absolute top-1/2 left-1/2"
        style={{ width: BOX_W, height: BOX_H, transform: `translate(-50%, -50%) scale(${scale})`, visibility: scale ? "visible" : "hidden" }}
        data-box=""
        data-scale={scale.toFixed(3)}
      >
        {children}
      </div>
    </div>
  );
}

/** Key that decides when the stage cross-fades: elements stages share one key so ids morph. */
export const stageKey = (stage: Stage) => (stage.kind === "elements" ? "elements" : `${stage.kind}:${stage.ref}`);

export function StageView({ stage, data, state, instant }: { stage: Stage; data: WalkData | undefined; state: StageState; instant: boolean }) {
  const r = resolveStage(stage, data);
  let body: ReactNode = null;
  if (stage.kind === "elements") body = <ElementsStage items={stage.items} state={state} instant={instant} />;
  else if (stage.kind === "automaton" && r.machine) {
    body = (
      <AutomatonView
        machine={r.machine}
        layout={machineLayout(r.machine, stage.layout)}
        items={state.items}
        current={state.trace.current}
        active={state.trace.active}
        lit={state.trace.lit}
        drawn={state.arrows}
        instant={instant}
        tape={stage.input !== undefined ? {
          symbols: [...stage.input],
          read: state.trace.read,
          pointer: state.trace.pointer?.startsWith("tape:") ? Number(state.trace.pointer.slice(5)) : null,
        } : undefined}
      />
    );
  } else if (stage.kind === "table" && r.table) body = <TableStage table={r.table} state={state} instant={instant} reason={stage.reason} />;
  else if (stage.kind === "tree" && r.tree) body = <TreeStage tree={r.tree} state={state} instant={instant} />;

  return (
    <ScaledBox testId="walk2-box">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.div
          key={stageKey(stage)}
          className="absolute inset-0"
          data-stage-kind={stage.kind}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: instant ? 0 : 0.22 }}
        >
          {body}
        </motion.div>
      </AnimatePresence>
    </ScaledBox>
  );
}
