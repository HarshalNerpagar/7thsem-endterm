// Walkthrough v2 progress (spec §7): the position in `compiler-design:<topic>:walk2`
// and each check in `…:walk2-check:<sceneId>` with the predict record shape.
// Client-only (localStorage through lib/progress/storage).

import { walk2CheckKey, walk2Key, type PredictRecord } from "../progress/keys";
import { read, store } from "../progress/storage";
import { flatScenes } from "./model";
import type { Walk, Walk2Position } from "./types";

export interface FlatPos { flat: number; reveal: number }

export function readPosition(topic: string): Walk2Position | null {
  const v = read<Walk2Position>(walk2Key(topic));
  return v && typeof v === "object" && typeof v.scene === "string" && typeof v.concept === "string" && Number.isInteger(v.reveal) ? v : null;
}

export function storePosition(topic: string, walk: Walk, pos: FlatPos): void {
  const p = flatScenes(walk.concepts)[pos.flat];
  if (!p) return;
  const concept = walk.concepts[p.concept]!;
  store(walk2Key(topic), { concept: concept.id, scene: concept.scenes[p.scene]!.id, reveal: pos.reveal } satisfies Walk2Position);
}

/** A stored position mapped onto the current walk (by scene id), or null when it no longer exists. */
export function resolvePosition(walk: Walk, saved: Walk2Position | null): FlatPos | null {
  if (!saved) return null;
  const flat = flatScenes(walk.concepts).find((p) => walk.concepts[p.concept]!.scenes[p.scene]!.id === saved.scene);
  if (!flat) return null;
  const scene = walk.concepts[flat.concept]!.scenes[flat.scene]!;
  return { flat: flat.flat, reveal: Math.max(0, Math.min(saved.reveal, scene.reveals.length - 1)) };
}

/** `?step=N` links (old walkthrough steps): the scene that replaces step N, or the nearest before it. */
export function sceneForLegacyStep(walk: Walk, step: number): number | null {
  let best: { flat: number; legacy: number } | null = null;
  for (const p of flatScenes(walk.concepts)) {
    const legacy = walk.concepts[p.concept]!.scenes[p.scene]!.legacyStep;
    if (legacy === undefined || legacy > step) continue;
    if (!best || legacy > best.legacy) best = { flat: p.flat, legacy };
  }
  return best?.flat ?? null;
}

export function readChecks(topic: string, walk: Walk): Record<string, PredictRecord> {
  const out: Record<string, PredictRecord> = {};
  for (const c of walk.concepts) for (const s of c.scenes) {
    if (s.kind !== "check") continue;
    const r = read<PredictRecord>(walk2CheckKey(topic, s.id));
    if (r && typeof r === "object") out[s.id] = r;
  }
  return out;
}

export function storeCheck(topic: string, sceneId: string, record: PredictRecord): void {
  store(walk2CheckKey(topic, sceneId), record);
}
