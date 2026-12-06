// Pure helpers over the walk model: flat scene order, the ids each stage exposes to
// moves, automaton edge grouping and tree layout. No imports beyond types, so this
// runs in Next, the check script and `node --test`.

import type { Concept, Machine, ScenePos, Stage, Table, TreeNode, Walk, WalkData } from "./types.ts";

export const BOX_W = 1000;
export const BOX_H = 600;

/** Every scene in reading order. */
export function flatScenes(concepts: readonly Concept[]): ScenePos[] {
  const out: ScenePos[] = [];
  concepts.forEach((c, ci) => c.scenes.forEach((_, si) => out.push({ concept: ci, scene: si, flat: out.length })));
  return out;
}

// ---------------------------------------------------------------- automaton

export interface EdgeGroup {
  /** `from->to` */
  id: string;
  from: string;
  to: string;
  symbols: string[];
}

export const edgeId = (from: string, to: string) => `${from}->${to}`;

/** Edges grouped by (from, to): one drawn arrow per pair, labelled "a, b". */
export function groupEdges(machine: Machine): EdgeGroup[] {
  const groups = new Map<string, EdgeGroup>();
  for (const [from, sym, to] of machine.edges) {
    const id = edgeId(from, to);
    const g = groups.get(id) ?? { id, from, to, symbols: [] };
    if (!g.symbols.includes(sym)) g.symbols.push(sym);
    groups.set(id, g);
  }
  return [...groups.values()];
}

/** State centres: stage layout, then the machine's own layout, then an even row. */
export function machineLayout(machine: Machine, override?: Record<string, [number, number]>): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  const n = machine.states.length;
  machine.states.forEach((s, i) => {
    const fallback: [number, number] = [n === 1 ? BOX_W / 2 : 140 + (i * (BOX_W - 280)) / (n - 1), BOX_H * 0.45];
    out[s] = override?.[s] ?? machine.layout?.[s] ?? fallback;
  });
  return out;
}

// ---------------------------------------------------------------- table

export const cellId = (head: string, col: string) => `${head}:${col}`;
export const colId = (col: string) => `col:${col}`;

export function tableIds(table: Table): string[] {
  const ids: string[] = [];
  for (const c of table.cols) ids.push(colId(c));
  for (const r of table.rows) {
    ids.push(r.head);
    for (const c of table.cols) ids.push(cellId(r.head, c));
  }
  return ids;
}

// ---------------------------------------------------------------- tree

export interface PlacedNode {
  id: string;
  label: string;
  x: number;
  y: number;
  parent: string | null;
  depth: number;
}

/** Simple tidy layout: leaves spread evenly, parents centred over their children. */
export function layoutTree(root: TreeNode): PlacedNode[] {
  const nodes: PlacedNode[] = [];
  let leaves = 0;
  let depthMax = 0;
  const visit = (node: TreeNode, path: string, parent: string | null, depth: number): number => {
    const id = node.id ?? path;
    depthMax = Math.max(depthMax, depth);
    const kids = node.children ?? [];
    let x: number;
    const index = nodes.length;
    nodes.push({ id, label: node.label, x: 0, y: depth, parent, depth });
    if (!kids.length) x = leaves++;
    else {
      const xs = kids.map((k, i) => visit(k, `${path}.${i}`, id, depth + 1));
      x = (xs[0]! + xs[xs.length - 1]!) / 2;
    }
    nodes[index]!.x = x;
    return x;
  };
  visit(root, "n", null, 0);
  const span = Math.max(1, leaves - 1);
  const marginX = 90;
  const top = 70;
  const rowH = depthMax ? Math.min(130, (BOX_H - 2 * top) / depthMax) : 0;
  for (const n of nodes) {
    n.x = leaves === 1 ? BOX_W / 2 : marginX + (n.x / span) * (BOX_W - 2 * marginX);
    n.y = top + n.depth * rowH;
  }
  return nodes;
}

// ---------------------------------------------------------------- ids a move may name

export interface ResolvedStage {
  stage: Stage;
  machine?: Machine;
  table?: Table;
  tree?: TreeNode;
}

export function resolveStage(stage: Stage, data: WalkData | undefined): ResolvedStage {
  switch (stage.kind) {
    case "automaton": return { stage, machine: data?.machines?.[stage.ref] };
    case "table": return { stage, table: data?.tables?.[stage.ref] };
    case "tree": return { stage, tree: data?.trees?.[stage.ref] };
    default: return { stage };
  }
}

/** The ids a move on this stage may name. Empty when the ref is missing. */
export function stageIds(stage: Stage, data: WalkData | undefined): Set<string> {
  const r = resolveStage(stage, data);
  switch (stage.kind) {
    case "elements": return new Set(stage.items.map((i) => i.id));
    case "automaton": {
      if (!r.machine) return new Set();
      const ids = new Set(r.machine.states);
      for (const g of groupEdges(r.machine)) ids.add(g.id);
      if (stage.input !== undefined) [...stage.input].forEach((_, i) => ids.add(`tape:${i}`));
      return ids;
    }
    case "table": return new Set(r.table ? tableIds(r.table) : []);
    case "tree": return new Set(r.tree ? layoutTree(r.tree).map((n) => n.id) : []);
  }
}

/** Merge walk.json's inline data with a sibling walk-data.json (inline wins on a name clash). */
export function mergeData(inline: WalkData | undefined, side: WalkData | undefined): WalkData | undefined {
  if (!inline && !side) return undefined;
  return {
    machines: { ...side?.machines, ...inline?.machines },
    tables: { ...side?.tables, ...inline?.tables },
    trees: { ...side?.trees, ...inline?.trees },
    grammars: { ...side?.grammars, ...inline?.grammars },
  };
}

/** Terms in `**bold**` at their first use: term (lower-case) -> flat scene index. */
export function firstUses(walk: Walk): Map<string, number> {
  const seen = new Map<string, number>();
  flatScenes(walk.concepts).forEach((pos) => {
    const scene = walk.concepts[pos.concept]!.scenes[pos.scene]!;
    for (const r of scene.reveals) {
      for (const m of r.text.matchAll(/\*\*(.+?)\*\*/g)) {
        const key = m[1]!.toLowerCase();
        if (!seen.has(key)) seen.set(key, pos.flat);
      }
    }
  });
  return seen;
}

/** Glossary lookup for a bolded word: exact, then case-insensitive, then a simple plural. */
export function glossaryKey(glossary: Record<string, string>, term: string): string | null {
  if (Object.hasOwn(glossary, term)) return term;
  const lower = term.toLowerCase();
  const keys = Object.keys(glossary);
  const exact = keys.find((k) => k.toLowerCase() === lower);
  if (exact) return exact;
  const singular = lower.replace(/(es|s)$/, "");
  return keys.find((k) => k.toLowerCase() === singular || k.toLowerCase() === lower.replace(/s$/, "")) ?? null;
}

// ---------------------------------------------------------------- element sizes

/**
 * Box size of an element (x, y is its CENTRE). Matches the block 01 writer's
 * verify_walk.mjs sizeOf(), which checks layouts for overlap with these numbers:
 * char 40×52 · chip max(56, 18/char + 28)×52 · code 18/char + 16 ×48 · box 12/char + 40 ×64 ·
 * slot 120×52 · text 12/char ×34 · label 10.5/char ×28; `w` overrides the width.
 */
export function elSize(type: string, text: string, w?: number): { w: number; h: number } {
  const n = Array.from(text).length;
  switch (type) {
    case "char": return { w: w ?? 40, h: 52 };
    case "chip": return { w: w ?? Math.max(56, n * 18 + 28), h: 52 };
    case "code": return { w: w ?? n * 18 + 16, h: 48 };
    case "box": return { w: w ?? n * 12 + 40, h: 64 };
    case "slot": return { w: w ?? 120, h: 52 };
    case "text": return { w: w ?? n * 12, h: 34 };
    case "label": return { w: w ?? n * 10.5, h: 28 };
    default: return { w: w ?? 0, h: 0 };
  }
}
