// The stage as data: the state of every id after a scene's reveals, and the timed
// frames that animate one reveal. Rendering is a pure function of StageState, so
// Back, resume and "Continue during playback" just render the end state at once,
// while playing a reveal steps through its frames (spec §6).

import { edgeId, groupEdges, layoutTree, REASON_ID, resolveStage, stackStart, tableIds } from "./model.ts";
import type { Move, Scene, Stage, Tone, WalkData } from "./types.ts";

export interface ItemState {
  hidden: boolean;
  dim: boolean;
  mark: boolean;
  /** Replaced text (`set`). */
  text?: string;
  /** Moved position (`fly`, `group`), in box units. */
  x?: number;
  y?: number;
  /** Set while the element is folded into a chip (`group`). */
  into?: string;
  /** Tone set by a `tone` move (overrides the element's own). */
  tone?: Tone;
  /** A `copy` move made this element from that one (it renders as a duplicate). */
  copyOf?: string;
  /** `stack` elements: chip ids, bottom first (top = last). Each chip's text is its own item's `text`. */
  chips?: string[];
  /** `stack` elements: chips made so far (names default push ids). */
  seq?: number;
  /** A chip: the stack it sits on. */
  chipOf?: string;
}

export interface ArrowState {
  key: string;
  from: string;
  to: string;
  label?: string;
}

export interface TraceState {
  /** Teal: the active state (automaton) — or the last visited element. */
  current: string | null;
  /** Teal too: the NFA's current set (`active` move). Shown alongside `current`. */
  active: string[];
  /** Amber: the input cell / edge / element lit in this beat. */
  lit: string | null;
  /** Elements already passed by the pointer. */
  visited: string[];
  /** Pointer position: element id (elements) or symbols read (automaton tape). */
  pointer: string | null;
  read: number;
}

export interface StageState {
  items: Record<string, ItemState>;
  arrows: ArrowState[];
  trace: TraceState;
}

export interface Frame {
  state: StageState;
  /** How long this frame plays before the next one (ms). */
  ms: number;
}

const blank = (): ItemState => ({ hidden: false, dim: false, mark: false });

/** Positions of elements, for group/fly targets. */
function positions(stage: Stage): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  if (stage.kind === "elements") for (const el of stage.items) out[el.id] = { x: el.x, y: el.y };
  return out;
}

export function initialState(stage: Stage, data: WalkData | undefined): StageState {
  const items: Record<string, ItemState> = {};
  const r = resolveStage(stage, data);
  if (stage.kind === "elements") {
    for (const el of stage.items) {
      items[el.id] = { ...blank(), hidden: Boolean(el.hidden), ...(el.dimmed ? { dim: true } : {}) };
      if (el.type === "stack") {
        const chips = stackStart(el);
        items[el.id] = { ...items[el.id]!, chips: chips.map((c) => c.id), seq: chips.length };
        for (const c of chips) items[c.id] = { ...blank(), text: c.text, chipOf: el.id };
      }
    }
  } else {
    let ids: string[] = [];
    if (stage.kind === "automaton" && r.machine) {
      ids = [...r.machine.states, ...groupEdges(r.machine).map((g) => g.id)];
      if (stage.input !== undefined) [...stage.input].forEach((_, i) => ids.push(`tape:${i}`));
    } else if (stage.kind === "table" && r.table) {
      ids = tableIds(r.table);
      if (stage.reason !== undefined) ids.push(REASON_ID);
    }
    else if (stage.kind === "tree" && r.tree) ids = layoutTree(r.tree).map((n) => n.id);
    const hidden = new Set(stage.hidden ?? []);
    const dimmed = new Set(stage.dimmed ?? []);
    for (const id of ids) items[id] = { ...blank(), hidden: hidden.has(id), ...(dimmed.has(id) ? { dim: true } : {}) };
  }
  const start = stage.kind === "automaton" && r.machine ? r.machine.start : null;
  return {
    items,
    arrows: [],
    trace: { current: start && stage.kind === "automaton" && stage.input !== undefined ? start : null, active: [], lit: null, visited: [], pointer: null, read: 0 },
  };
}

function clone(s: StageState): StageState {
  const items: Record<string, ItemState> = {};
  for (const [k, v] of Object.entries(s.items)) items[k] = v.chips ? { ...v, chips: [...v.chips] } : { ...v };
  return { items, arrows: [...s.arrows], trace: { ...s.trace, active: [...s.trace.active], visited: [...s.trace.visited] } };
}

function edit(s: StageState, ids: readonly string[], patch: Partial<ItemState>): StageState {
  const next = clone(s);
  for (const id of ids) next.items[id] = { ...(next.items[id] ?? blank()), ...patch };
  return next;
}

/** Frames for one move, starting from `s`. Reduced motion shortens trace beats to 140 ms. */
export function moveFrames(s: StageState, move: Move, stage: Stage, data: WalkData | undefined, reduced: boolean): Frame[] {
  const pos = positions(stage);
  switch (move.do) {
    case "appear": {
      const frames: Frame[] = [];
      let cur = s;
      move.ids.forEach((id, i) => {
        cur = edit(cur, [id], { hidden: false, dim: false, into: undefined });
        frames.push({ state: cur, ms: i === move.ids.length - 1 ? 220 : 90 });
      });
      return frames;
    }
    case "hide": return [{ state: edit(s, move.ids, { hidden: true }), ms: 180 }];
    case "dim": return [{ state: edit(s, move.ids, { dim: true }), ms: 220 }];
    case "undim": return [{ state: edit(s, move.ids, { dim: false }), ms: 220 }];
    case "mark": return [{ state: edit(s, move.ids, { mark: true }), ms: 750 }];
    case "unmark": return [{ state: edit(s, move.ids, { mark: false }), ms: 150 }];
    case "set": return [{ state: edit(s, [move.id], { text: move.text }), ms: 250 }];
    case "fly": {
      const to = pos[move.to];
      if (!to) return [];
      // The slot counts as filled: its outline fades as the element lands.
      const landed = edit(s, [move.id], { x: to.x, y: to.y, hidden: false });
      const isSlot = stage.kind === "elements" && stage.items.some((el) => el.id === move.to && el.type === "slot");
      return [{ state: isSlot ? edit(landed, [move.to], { hidden: true }) : landed, ms: 600 }];
    }
    case "group": {
      const target = s.items[move.into]?.x !== undefined
        ? { x: s.items[move.into]!.x!, y: s.items[move.into]!.y! }
        : pos[move.into];
      if (!target) return [];
      let slide = clone(s);
      move.ids.forEach((id, i) => {
        slide = edit(slide, [id], { x: target.x + i * 6, y: target.y, into: move.into });
      });
      const done = edit(edit(slide, move.ids, { hidden: true }), [move.into], { hidden: false, dim: false });
      return [{ state: slide, ms: 420 }, { state: done, ms: 240 }];
    }
    case "arrow": {
      const next = clone(s);
      const key = `${move.from}=>${move.to}`;
      next.arrows = [...next.arrows.filter((a) => a.key !== key), { key, from: move.from, to: move.to, label: move.label }];
      return [{ state: next, ms: 550 }];
    }
    case "active": {
      const next = clone(s);
      next.trace.active = [...new Set(move.ids)];
      return [{ state: next, ms: 300 }];
    }
    case "trace": return traceFrames(s, move.path, stage, data, reduced);
    case "tone": return [{ state: edit(s, move.ids, { tone: move.tone }), ms: 200 }];
    case "copy": {
      const src = s.items[move.id];
      const from = src?.x !== undefined ? { x: src.x, y: src.y! } : pos[move.id];
      const to = Array.isArray(move.to)
        ? { x: move.to[0], y: move.to[1] }
        : s.items[move.to]?.x !== undefined ? { x: s.items[move.to]!.x!, y: s.items[move.to]!.y! } : pos[move.to];
      if (!from || !to) return [];
      const base: ItemState = { ...blank(), copyOf: move.id, ...(src?.text !== undefined ? { text: src.text } : {}), ...(src?.tone ? { tone: src.tone } : {}) };
      const born = edit(s, [move.as], { ...base, x: from.x, y: from.y });
      const landed = edit(born, [move.as], { x: to.x, y: to.y });
      const isSlot = typeof move.to === "string" && stage.kind === "elements" && stage.items.some((el) => el.id === move.to && el.type === "slot");
      return [{ state: born, ms: 80 }, { state: isSlot ? edit(landed, [move.to as string], { hidden: true }) : landed, ms: 600 }];
    }
    case "push": {
      const st = s.items[move.stack];
      if (!st?.chips) return [];
      const seq = st.seq ?? st.chips.length;
      const id = move.id ?? `${move.stack}:${seq}`;
      const next = clone(s);
      next.items[move.stack] = { ...st, chips: [...st.chips.filter((c) => c !== id), id], seq: seq + 1 };
      next.items[id] = { ...blank(), text: move.text, chipOf: move.stack };
      return [{ state: next, ms: 380 }];
    }
    case "pop": {
      const st = s.items[move.stack];
      if (!st?.chips) return [];
      const n = Math.min(move.count ?? 1, st.chips.length);
      if (!n) return [];
      const next = clone(s);
      const gone = st.chips.slice(st.chips.length - n);
      next.items[move.stack] = { ...st, chips: st.chips.slice(0, st.chips.length - n) };
      for (const id of gone) next.items[id] = { ...next.items[id]!, hidden: true };
      return [{ state: next, ms: 340 }];
    }
  }
}

function traceFrames(s: StageState, path: readonly string[], stage: Stage, data: WalkData | undefined, reduced: boolean): Frame[] {
  const beat = reduced ? [140, 140, 140] : [450, 450, 200];
  const frames: Frame[] = [];
  let cur = clone(s);
  const push = (mutate: (t: StageState) => void, ms: number) => {
    const next = clone(cur);
    mutate(next);
    frames.push({ state: next, ms });
    cur = next;
  };
  if (stage.kind === "automaton") {
    const machine = resolveStage(stage, data).machine;
    const states = new Set(machine?.states ?? []);
    const edges = new Map((machine ? groupEdges(machine) : []).map((g) => [g.id, g]));
    path.forEach((idOrEdge, i) => {
      const edge = edges.get(idOrEdge);
      const target = edge ? edge.to : states.has(idOrEdge) ? idOrEdge : null;
      if (target === null) return;
      const from = edge ? edge.from : cur.trace.current;
      if (i === 0 && !edge && (from === null || from === target)) {
        // The path starts at a state: light it without reading.
        push((t) => { t.trace.current = target; t.trace.lit = null; }, beat[2]!);
        return;
      }
      const lit = edge ? edge.id : from ? edgeId(from, target) : null;
      const tape = stage.input !== undefined ? `tape:${cur.trace.read}` : null;
      push((t) => { t.trace.lit = lit; t.trace.pointer = tape; }, beat[0]!);
      push((t) => {
        t.trace.current = target;
        if (stage.input !== undefined) t.trace.read = Math.min([...stage.input].length, t.trace.read + 1);
      }, beat[1]!);
      push((t) => { t.trace.lit = null; t.trace.pointer = null; }, beat[2]!);
    });
  } else {
    path.forEach((id, i) => {
      push((t) => { t.trace.pointer = id; t.trace.lit = id; }, beat[0]!);
      push((t) => { t.trace.current = id; if (!t.trace.visited.includes(id)) t.trace.visited.push(id); }, beat[1]!);
      // calm; the pointer leaves after the last element
      push((t) => { t.trace.lit = null; if (i === path.length - 1) t.trace.pointer = null; }, beat[2]!);
    });
  }
  return frames;
}

/** Frames for one reveal. A long reveal is compressed towards the spec's 2.5 s ceiling. */
export function revealFrames(s: StageState, moves: readonly Move[] | undefined, stage: Stage, data: WalkData | undefined, reduced: boolean): Frame[] {
  const frames: Frame[] = [];
  let cur = s;
  for (const m of moves ?? []) {
    const f = moveFrames(cur, m, stage, data, reduced);
    if (f.length) { frames.push(...f); cur = f[f.length - 1]!.state; }
  }
  const total = frames.reduce((n, f) => n + f.ms, 0);
  if (!reduced && total > 2500) {
    const factor = Math.max(0.45, 2500 / total);
    for (const f of frames) f.ms = Math.max(120, Math.round(f.ms * factor));
  }
  return frames;
}

/** The state after reveals 0..upTo of a scene (upTo = -1 gives the initial stage). */
export function stateAt(scene: Scene, upTo: number, data: WalkData | undefined): StageState {
  let s = initialState(scene.stage, data);
  for (let r = 0; r <= upTo && r < scene.reveals.length; r++) {
    const f = revealFrames(s, scene.reveals[r]!.moves, scene.stage, data, true);
    if (f.length) s = f[f.length - 1]!.state;
  }
  return s;
}
