"use client";

import { motion, useReducedMotion, type Transition } from "motion/react";

// Shared motion grammar for the v2 stage (spec §6, visuals.md §4).

export const EASE_OUT: [number, number, number, number] = [0.2, 0.8, 0.2, 1];
export const EASE_MOVE: [number, number, number, number] = [0.4, 0, 0.2, 1];

export const moveTransition = (instant: boolean): Transition => (instant ? { duration: 0 } : { duration: 0.55, ease: EASE_MOVE });
export const fadeTransition = (instant: boolean): Transition => (instant ? { duration: 0 } : { duration: 0.22, ease: EASE_OUT });

/**
 * mark: an amber ring draws on (350 ms), then one soft pulse (400 ms). With reduced
 * motion the ring is a static dashed outline. Sits inside a positioned parent.
 */
export function MarkRing({ on, instant, radius = 10, inset = 7 }: { on: boolean; instant: boolean; radius?: number; inset?: number }) {
  const reduced = useReducedMotion();
  if (!on) return null;
  const still = instant || reduced;
  return (
    <motion.svg
      aria-hidden="true"
      className="pointer-events-none absolute overflow-visible"
      style={{ inset: -inset, width: `calc(100% + ${2 * inset}px)`, height: `calc(100% + ${2 * inset}px)` }}
      initial={still ? false : { scale: 1 }}
      animate={still ? { scale: 1 } : { scale: [1, 1, 1.05, 1] }}
      transition={still ? { duration: 0 } : { duration: 0.75, times: [0, 0.47, 0.73, 1], ease: "easeInOut" }}
      data-ring=""
    >
      <motion.rect
        x={1.5}
        y={1.5}
        style={{ width: "calc(100% - 3px)", height: "calc(100% - 3px)" }}
        rx={radius}
        fill="none"
        className="stroke-focus"
        strokeWidth={3}
        strokeDasharray={reduced ? "7 5" : undefined}
        initial={still ? false : { pathLength: 0 }}
        animate={reduced ? undefined : { pathLength: 1 }}
        transition={still ? { duration: 0 } : { duration: 0.35, ease: "easeOut" }}
      />
    </motion.svg>
  );
}
