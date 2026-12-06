// Pure helpers over the walk model: flat scene order, the ids each stage exposes to
// moves, automaton edge grouping and tree layout. No imports beyond types, so this
// runs in Next, the check script and `node --test`.

import type { Concept, El, Machine, Scene, ScenePos, Stage, Table, TreeNode, Walk, WalkData } from "./types.ts";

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

export const groupId = (label: string) => `group:${label}`;
/** The line drawn under a table stage (`reason`). */
export const REASON_ID = "reason";

export function tableIds(table: Table): string[] {
  const ids: string[] = [];
  for (const g of table.groups ?? []) ids.push(groupId(g.label));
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
    case "elements": {
      const ids = new Set(stage.items.map((i) => i.id));
      for (const el of stage.items) if (el.type === "stack") for (const c of stackStart(el)) ids.add(c.id);
      return ids;
    }
    case "automaton": {
      if (!r.machine) return new Set();
      const ids = new Set(r.machine.states);
      for (const g of groupEdges(r.machine)) ids.add(g.id);
      if (stage.input !== undefined) [...stage.input].forEach((_, i) => ids.add(`tape:${i}`));
      return ids;
    }
    case "table": {
      if (!r.table) return new Set();
      const ids = new Set(tableIds(r.table));
      if (stage.reason !== undefined) ids.add(REASON_ID);
      return ids;
    }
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
 * slot 120×52 · text 12/char ×34 · label 10.5/char ×28 · stack 360×64; `w` overrides the width.
 * Single glyphs (✓, ε, ⇒) may draw a little wider than these boxes: the renderer centres
 * them on (x, y) and never clips them, so the overlap check stays the same.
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
    case "stack": return { w: w ?? 360, h: 64 };
    default: return { w: w ?? 0, h: 0 };
  }
}

// ---------------------------------------------------------------- stack

/** Stack chips: mono 26 box-px (15.6 per character), 44 tall, 6 apart, 14 in from the floor. */
export const STACK = { chipH: 44, gap: 6, pad: 14, perChar: 15.6, minW: 44, extra: 22 } as const;

export const stackChipW = (text: string) => Math.max(STACK.minW, Array.from(text).length * STACK.perChar + STACK.extra);

/** The starting chips of a stack element: `text` split on spaces, ids `<id>:0`, `<id>:1`, ... */
export function stackStart(el: Pick<El, "id" | "text">): { id: string; text: string }[] {
  return el.text.split(/\s+/).filter(Boolean).map((text, i) => ({ id: `${el.id}:${i}`, text }));
}

/** Left edge of each chip, in px from the stack's left side. */
export function stackOffsets(texts: readonly string[]): number[] {
  const out: number[] = [];
  let left: number = STACK.pad;
  for (const t of texts) { out.push(left); left += stackChipW(t) + STACK.gap; }
  return out;
}

/** Width the chips need, from the floor to the right end of the top chip. */
export function stackWidth(texts: readonly string[]): number {
  return STACK.pad + texts.reduce((n, t, i) => n + stackChipW(t) + (i ? STACK.gap : 0), 0) + STACK.pad;
}

/**
 * Ids that moves in this scene create: `copy … as`, and `push` chips (explicit `id`, else
 * `<stack>:<n>` where n counts every chip the stack has had, starting chips included).
 */
export function createdIds(scene: Scene): string[] {
  const out: string[] = [];
  const seq = new Map<string, number>();
  if (scene.stage.kind === "elements") for (const el of scene.stage.items) if (el.type === "stack") seq.set(el.id, stackStart(el).length);
  for (const r of scene.reveals) for (const m of r.moves ?? []) {
    if (m.do === "copy") out.push(m.as);
    if (m.do === "push") {
      const n = seq.get(m.stack) ?? 0;
      seq.set(m.stack, n + 1);
      out.push(m.id ?? `${m.stack}:${n}`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- table fit

/**
 * How a table stage is drawn. "classic" is the original look (mono 32, roomy cells), kept
 * whenever it fits, so older walk.json tables render as before. Otherwise "fit": the font
 * steps down (never below 18) until the table fits the box; at 18, long cells wrap at spaces
 * (each column gets a cap in characters). `overflow` means even that was not enough; the
 * renderer then scales the whole table down rather than clip it.
 */
export type TableFit =
  | { mode: "classic" }
  | { mode: "fit"; font: number; padX: number; padY: number; lineH: number; caps: (number | null)[]; overflow: boolean; width: number; height: number };

export const TABLE_BOX = { w: BOX_W - 48, h: BOX_H - 48, reasonH: 62, minFont: 18, maxFont: 32 } as const;

const glyphs = (s: string) => Array.from(s).length;
/** Longest line of a cell, in characters ("\n" breaks a line). */
const longestLine = (s: string) => Math.max(0, ...s.split("\n").map(glyphs));
const longestWord = (s: string) => Math.max(0, ...s.split(/\s+/).map(glyphs));

/** Greedy word wrap of `s` to `cap` characters a line; returns the line count. */
export function wrapLines(s: string, cap: number | null): number {
  let lines = 0;
  for (const para of s.split("\n")) {
    if (cap === null) { lines += 1; continue; }
    let line = 0;
    let count = 1;
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const w = glyphs(word);
      if (line === 0) line = w;
      else if (line + 1 + w <= cap) line += 1 + w;
      else { count += 1; line = w; }
    }
    lines += count;
  }
  return lines;
}

export function fitTable(table: Table, opts: { reason?: boolean } = {}): TableFit {
  const availH = TABLE_BOX.h - (opts.reason ? TABLE_BOX.reasonH : 0);
  const cols = table.cols;
  const columns = cols.map((c, i) => [c, ...table.rows.map((r) => r.cells[i] ?? "")]);
  const headCol = [table.corner ?? "", ...table.rows.map((r) => r.head)];
  const multiline = columns.some((col) => col.some((t) => t.includes("\n")));

  // classic: px 20, py 12, mono 32 (19.2 per char), td min 120, rows about 73 tall.
  if (!table.groups && !multiline) {
    const cw = (t: string) => glyphs(t) * 19.2 + 40;
    const width = Math.max(...headCol.map(cw)) + columns.reduce((n, col) => n + Math.max(120, ...col.map(cw)), 0);
    const height = (table.rows.length + 1) * 73;
    if (width <= TABLE_BOX.w && height <= availH) return { mode: "classic" };
  }

  const measure = (font: number, caps: (number | null)[]) => {
    const ch = font * 0.6;
    const padX = Math.round(font * 0.5);
    const padY = Math.round(font * 0.28);
    const lineH = Math.round(font * 1.3);
    const headW = Math.max(...headCol.map((t) => longestLine(t) * ch)) + 2 * padX;
    let width = headW;
    columns.forEach((col, i) => {
      const cap = caps[i] ?? null;
      const natural = Math.max(...col.map(longestLine));
      width += Math.max(2.2 * font, Math.min(natural, cap ?? natural) * ch + 2 * padX);
    });
    const rowH = (cells: string[]) => Math.max(1, ...cells.map((t, i) => wrapLines(t, caps[i] ?? null))) * lineH + 2 * padY + 1;
    let height = rowH(cols) + 1 + table.rows.reduce((n, r) => n + rowH(r.cells), 0);
    if (table.groups) height += Math.round(font * 0.8 * 1.3) + 2 * padY + 1;
    return { padX, padY, lineH, width, height };
  };

  const none = cols.map(() => null);
  for (let font: number = TABLE_BOX.maxFont - 1; font >= TABLE_BOX.minFont; font--) {
    const m = measure(font, none);
    if (m.width <= TABLE_BOX.w && m.height <= availH) return { mode: "fit", font, caps: none, overflow: false, ...m };
  }
  // At the minimum font, wrap: shrink the widest wrappable column a character at a time.
  const font = TABLE_BOX.minFont;
  const caps: (number | null)[] = columns.map((col) => Math.max(...col.map(longestLine)));
  const floor = columns.map((col) => Math.max(...col.map(longestWord)));
  let m = measure(font, caps);
  while (m.width > TABLE_BOX.w) {
    let pick = -1;
    caps.forEach((c, i) => { if (c !== null && c > floor[i]! && (pick < 0 || c > caps[pick]!)) pick = i; });
    if (pick < 0) break;
    caps[pick] = caps[pick]! - 1;
    m = measure(font, caps);
  }
  const natural = columns.map((col) => Math.max(...col.map(longestLine)));
  const finalCaps = caps.map((c, i) => (c !== null && c < natural[i]! ? c : null));
  return { mode: "fit", font, caps: finalCaps, overflow: m.width > TABLE_BOX.w || m.height > availH, ...m };
}
