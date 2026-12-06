"use client";

// Walkthrough progress for one block, read from the same keys the lesson player writes:
// v2 `compiler-design:<topic>:walk2` ({ concept, scene, reveal }), classic
// `compiler-design:<topic>:walk-step`, and the legacy `completed` flag (both players set
// it on the last screen). Call only after useHydrated() is true (reads localStorage).

import { href } from "@/components/shell/routes";
import { minutesLeft } from "@/lib/content/walk-time";
import { walk2Key, walkStepKey, type LegacyProgress } from "@/lib/progress/keys";
import { read } from "@/lib/progress/storage";

import type { WalkthroughBlock } from "./types";

/** `compiler-design:<topic>:walk2` as stored (validated field by field). */
interface Walk2PositionLike { concept?: unknown; scene?: unknown; reveal?: unknown }

export type WalkState = "none" | "started" | "done";

export interface WalkProgress {
  state: WalkState;
  /** "Concept 3 of 14", "Step 5 of 22", "Done", or "" when not started. */
  label: string;
  /** Title of the current concept (v2 only). */
  detail: string | null;
  /** 0..1 */
  fraction: number;
  /** Minutes left (rounded to 5) while started; null otherwise. */
  left: number | null;
  action: "Start" | "Resume" | "Review";
  href: string;
}

function walkHref(subject: string, slug: string, extra = ""): string {
  return `${href.learn(subject, slug)}?stage=walk${extra}`;
}

export function walkProgress(subject: string, block: WalkthroughBlock, legacy: LegacyProgress): WalkProgress | null {
  const walk = block.walk;
  if (!walk) return null;
  const done = Boolean(legacy.completed[walk.topic]);

  if (walk.kind === "new") {
    const total = walk.concepts.reduce((n, c) => n + c.scenes.length, 0) || 1;
    const saved = read<Walk2PositionLike>(walk2Key(walk.topic));
    let concept = -1;
    let flat = 0;
    if (saved && typeof saved === "object" && typeof saved.scene === "string") {
      let before = 0;
      for (const [i, c] of walk.concepts.entries()) {
        const at = c.scenes.indexOf(saved.scene);
        if (at >= 0) { concept = i; flat = before + at + 1; break; }
        before += c.scenes.length;
      }
      if (concept < 0 && typeof saved.concept === "string") {
        concept = walk.concepts.findIndex((c) => c.id === saved.concept);
        flat = walk.concepts.slice(0, Math.max(concept, 0)).reduce((n, c) => n + c.scenes.length, 0) + 1;
      }
    }
    const n = walk.concepts.length;
    if (done) {
      return {
        state: "done", label: `Done · ${n} concepts`, detail: null, fraction: 1, left: null, action: "Review",
        href: walkHref(subject, block.slug, walk.concepts[0]?.scenes[0] ? `&scene=${encodeURIComponent(walk.concepts[0].scenes[0])}` : ""),
      };
    }
    if (concept >= 0) {
      return {
        state: "started", label: `Concept ${concept + 1} of ${n}`, detail: walk.concepts[concept]!.title,
        fraction: Math.min(1, flat / total), left: minutesLeft(walk.parts, flat - 1), action: "Resume", href: walkHref(subject, block.slug),
      };
    }
    return { state: "none", label: "", detail: null, fraction: 0, left: null, action: "Start", href: walkHref(subject, block.slug) };
  }

  if (done) return { state: "done", label: "Done", detail: null, fraction: 1, left: null, action: "Review", href: walkHref(subject, block.slug, "&step=1") };
  const step = Number(read(walkStepKey(walk.topic)));
  if (Number.isInteger(step) && step >= 1 && step <= walk.steps) {
    return {
      state: "started", label: `Step ${step} of ${walk.steps}`, detail: null, fraction: step / walk.steps,
      left: minutesLeft(walk.parts, step - 1), action: "Resume", href: walkHref(subject, block.slug),
    };
  }
  return { state: "none", label: "", detail: null, fraction: 0, left: null, action: "Start", href: walkHref(subject, block.slug) };
}
