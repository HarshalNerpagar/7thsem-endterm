// Validation for lessons/<folder>/walk.json (research/walkthrough-v2/spec.md §7).
// Two passes: the zod shape check, then cross-references (unique ids, refs that
// resolve, move targets that exist on the scene's stage, check/widget per kind).
// parseWalk() throws WalkError with every problem listed, so a bad file fails the
// build with a readable message. Shared by the build, the check script and tests.

import { z } from "zod";

import { createdIds, elSize, glossaryKey, mergeData, stackStart, stackWidth, stageIds } from "./model.ts";
import type { Scene, Walk, WalkData } from "./types.ts";

const id = z.string().min(1).regex(/^[A-Za-z0-9_.:-]+$/, "use letters, digits and _ . : - only");
const point = z.tuple([z.number(), z.number()]);

const tone = z.enum(["ink", "look", "reason", "trap", "exam", "muted"]);

const el = z.strictObject({
  id,
  type: z.enum(["text", "code", "chip", "box", "slot", "label", "char", "stack"]),
  text: z.string(),
  x: z.number().min(0).max(1000),
  y: z.number().min(0).max(600),
  w: z.number().positive().max(1000).optional(),
  tone: tone.optional(),
  hidden: z.boolean().optional(),
  dimmed: z.boolean().optional(),
});

const stage = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("elements"), items: z.array(el) }),
  z.strictObject({
    kind: z.literal("automaton"), ref: z.string().min(1), layout: z.record(z.string(), point).optional(),
    input: z.string().optional(), hidden: z.array(z.string()).optional(), dimmed: z.array(z.string()).optional(),
  }),
  z.strictObject({
    kind: z.literal("table"), ref: z.string().min(1), hidden: z.array(z.string()).optional(), dimmed: z.array(z.string()).optional(),
    reason: z.string().optional(),
  }),
  z.strictObject({ kind: z.literal("tree"), ref: z.string().min(1), hidden: z.array(z.string()).optional(), dimmed: z.array(z.string()).optional() }),
]);

const ids = z.array(z.string().min(1)).min(1);
const move = z.discriminatedUnion("do", [
  z.strictObject({ do: z.enum(["appear", "dim", "undim", "mark", "unmark", "hide"]), ids }),
  z.strictObject({ do: z.literal("group"), ids, into: z.string().min(1) }),
  z.strictObject({ do: z.literal("fly"), id: z.string().min(1), to: z.string().min(1) }),
  z.strictObject({ do: z.literal("trace"), path: ids }),
  // automaton: the whole current set of states (NFA), each filled teal; [] clears it
  z.strictObject({ do: z.literal("active"), ids: z.array(z.string().min(1)) }),
  z.strictObject({ do: z.literal("arrow"), from: z.string().min(1), to: z.string().min(1), label: z.string().optional() }),
  z.strictObject({ do: z.literal("set"), id: z.string().min(1), text: z.string() }),
  z.strictObject({ do: z.literal("copy"), id: z.string().min(1), to: z.union([z.string().min(1), point]), as: id }),
  z.strictObject({ do: z.literal("tone"), ids, tone }),
  z.strictObject({ do: z.literal("push"), stack: z.string().min(1), text: z.string().min(1), id: id.optional() }),
  z.strictObject({ do: z.literal("pop"), stack: z.string().min(1), count: z.number().int().min(1).optional() }),
]);

const reveal = z.strictObject({
  text: z.string().min(1),
  hinglish: z.string().min(1).optional(),
  moves: z.array(move).optional(),
});

const check = z.strictObject({
  prompt: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).optional(),
  answer: z.union([z.number().int().min(0), z.string().min(1)]),
  why: z.string().min(1),
  wrong: z.record(z.string(), z.string()).optional(),
});

const widget = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("tokenizer"), start: z.string() }),
  z.strictObject({ kind: z.literal("regex"), pattern: z.string(), tests: z.array(z.string()) }),
  z.strictObject({ kind: z.literal("dfa"), ref: z.string().min(1), start: z.string() }),
  z.strictObject({
    kind: z.literal("grammar"), ref: z.string().min(1), tab: z.string().min(1),
    parser: z.enum(["ll1", "slr", "clr", "lalr"]).optional(), input: z.string().optional(),
  }),
]);

const scene = z.strictObject({
  id,
  kind: z.enum(["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"]),
  title: z.string().min(1),
  stage,
  reveals: z.array(reveal).min(1).max(6),
  check: check.optional(),
  widget: widget.optional(),
  source: z.string().optional(),
  legacyStep: z.number().int().min(1).optional(),
});

const concept = z.strictObject({
  id,
  title: z.string().min(1),
  examLine: z.string().min(1),
  scenes: z.array(scene).min(1),
});

const machine = z.strictObject({
  states: z.array(z.string().min(1)).min(1),
  start: z.string().min(1),
  accept: z.array(z.string()),
  edges: z.array(z.tuple([z.string().min(1), z.string().min(1), z.string().min(1)])),
  layout: z.record(z.string(), point).optional(),
});

const table = z.strictObject({
  cols: z.array(z.string()).min(1),
  rows: z.array(z.strictObject({ head: z.string().min(1), cells: z.array(z.string()) })),
  split: z.number().int().min(0).optional(),
  corner: z.string().optional(),
  groups: z.array(z.strictObject({ label: z.string().min(1), span: z.number().int().min(1) })).min(1).optional(),
});

type TreeIn = { id?: string; label: string; children?: TreeIn[] };
const tree: z.ZodType<TreeIn> = z.lazy(() => z.strictObject({
  id: z.string().min(1).optional(),
  label: z.string(),
  children: z.array(tree).optional(),
}));

export const walkDataSchema = z.strictObject({
  machines: z.record(z.string(), machine).optional(),
  tables: z.record(z.string(), table).optional(),
  trees: z.record(z.string(), tree).optional(),
  grammars: z.record(z.string(), z.string().min(1)).optional(),
});

export const walkSchema = z.strictObject({
  version: z.literal(2),
  title: z.string().min(1),
  glossary: z.record(z.string(), z.string().min(1)),
  concepts: z.array(concept).min(1),
  data: walkDataSchema.optional(),
});

// ---------------------------------------------------------------- errors

export class WalkError extends Error {
  readonly problems: string[];
  constructor(where: string, problems: string[]) {
    super(`${where}: ${problems.length} problem(s) in walk.json\n${problems.map((p) => `  - ${p}`).join("\n")}`);
    this.problems = problems;
  }
}

/** "concepts[2](tokens).scenes[0](tok-why).reveals[1].text" from a zod path and the raw file. */
function describePath(raw: unknown, path: readonly PropertyKey[]): string {
  let out = "";
  let node: unknown = raw;
  for (const key of path) {
    if (typeof key === "number") {
      out += `[${key}]`;
      node = Array.isArray(node) ? node[key] : undefined;
      const nodeId = node && typeof node === "object" && "id" in node ? (node as { id: unknown }).id : undefined;
      if (typeof nodeId === "string") out += `(${nodeId})`;
    } else {
      out += out ? `.${String(key)}` : String(key);
      node = node && typeof node === "object" ? (node as Record<string, unknown>)[key as string] : undefined;
    }
  }
  return out || "(root)";
}

// ---------------------------------------------------------------- cross-references

export interface WalkLint {
  /** Problems that are allowed but worth a look (printed by `npm run check`). */
  warnings: string[];
}

const MARK_RE = /\*\*.+?\*\*|==.+?==|\+\+.+?\+\+|!!.+?!!|\[\[.+?\]\]/g;

function crossCheck(walk: Walk, problems: string[], warnings: string[]): void {
  const data = walk.data;
  const conceptIds = new Set<string>();
  const sceneIds = new Set<string>();
  for (const [ci, c] of walk.concepts.entries()) {
    const cw = `concepts[${ci}](${c.id})`;
    if (conceptIds.has(c.id)) problems.push(`${cw}: duplicate concept id "${c.id}"`);
    conceptIds.add(c.id);
    let built = false;
    let checks = 0;
    for (const [si, s] of c.scenes.entries()) {
      const sw = `${cw}.scenes[${si}](${s.id})`;
      if (sceneIds.has(s.id)) problems.push(`${sw}: duplicate scene id "${s.id}" (scene ids are unique across the walk; progress keys use them)`);
      sceneIds.add(s.id);

      // kind-specific fields
      if (s.kind === "check" && !s.check) problems.push(`${sw}: a "check" scene needs a check`);
      if (s.kind !== "check" && s.check) problems.push(`${sw}: only a "check" scene may have a check`);
      if (s.kind === "try" && !s.widget) problems.push(`${sw}: a "try" scene needs a widget`);
      if (s.kind !== "try" && s.widget) problems.push(`${sw}: only a "try" scene may have a widget`);
      if (s.kind === "build" || s.kind === "name") built = true;
      if (s.kind === "check") {
        checks += 1;
        if (!built) warnings.push(`${sw}: check before the concept's build/name scene (spec §3)`);
      }
      if (s.check) {
        const k = s.check;
        if (typeof k.answer === "number") {
          if (!k.options) problems.push(`${sw}.check: a numeric answer needs options`);
          else if (k.answer >= k.options.length) problems.push(`${sw}.check: answer ${k.answer} is past the last option (${k.options.length} options, 0-based)`);
          if (k.options && k.wrong) {
            for (const key of Object.keys(k.wrong)) {
              const n = Number(key);
              if (!Number.isInteger(n) || n < 0 || n >= k.options.length) problems.push(`${sw}.check.wrong: key "${key}" is not an option index`);
              else if (n === k.answer) problems.push(`${sw}.check.wrong: key "${key}" is the right answer`);
            }
          }
        } else if (k.options) {
          problems.push(`${sw}.check: with options, answer must be the 0-based option index`);
        }
      }
      if (s.widget) {
        const w = s.widget;
        if (w.kind === "dfa" && !data?.machines?.[w.ref]) problems.push(`${sw}.widget: machine "${w.ref}" is not in data.machines`);
        if (w.kind === "grammar") {
          if (!data?.grammars?.[w.ref]) problems.push(`${sw}.widget: grammar "${w.ref}" is not in data.grammars`);
          if (!["ff", "ll1", "trace"].includes(w.tab)) problems.push(`${sw}.widget: grammar tab "${w.tab}" is not supported (use "ff", "ll1" or "trace")`);
          if (w.tab !== "trace" && (w.parser !== undefined || w.input !== undefined)) warnings.push(`${sw}.widget: parser and input are used only by tab "trace"`);
        }
      }

      // the stage and its refs
      const st = s.stage;
      if (st.kind === "automaton" && !data?.machines?.[st.ref]) problems.push(`${sw}.stage: machine "${st.ref}" is not in data.machines`);
      if (st.kind === "table" && !data?.tables?.[st.ref]) problems.push(`${sw}.stage: table "${st.ref}" is not in data.tables`);
      if (st.kind === "tree" && !data?.trees?.[st.ref]) problems.push(`${sw}.stage: tree "${st.ref}" is not in data.trees`);
      const known = stageIds(st, data);
      const stacks = new Set<string>();
      if (st.kind === "elements") {
        const seen = new Set<string>();
        for (const item of st.items) {
          if (seen.has(item.id)) problems.push(`${sw}.stage: duplicate element id "${item.id}"`);
          seen.add(item.id);
          if (item.type === "stack") {
            stacks.add(item.id);
            for (const c of stackStart(item)) if (seen.has(c.id)) problems.push(`${sw}.stage: element id "${c.id}" clashes with a chip of stack "${item.id}"`);
          }
        }
      } else {
        for (const h of st.hidden ?? []) if (known.size && !known.has(h)) problems.push(`${sw}.stage.hidden: "${h}" is not on this stage`);
        for (const h of st.dimmed ?? []) if (known.size && !known.has(h)) problems.push(`${sw}.stage.dimmed: "${h}" is not on this stage`);
      }
      // ids that copy and push moves create count as on the stage
      for (const made of createdIds(s)) {
        if (known.has(made)) problems.push(`${sw}: a copy/push makes "${made}", which is already on this stage`);
        known.add(made);
      }

      // moves name ids on this scene's stage
      const canCheck = known.size > 0;
      let marks = 0;
      for (const [ri, r] of s.reveals.entries()) {
        marks += r.text.match(MARK_RE)?.length ?? 0;
        for (const [mi, m] of (r.moves ?? []).entries()) {
          const mw = `${sw}.reveals[${ri}].moves[${mi}] (${m.do})`;
          const named: string[] =
            m.do === "group" ? [...m.ids, m.into]
            : m.do === "fly" ? [m.id, m.to]
            : m.do === "trace" ? m.path
            : m.do === "arrow" ? [m.from, m.to]
            : m.do === "set" ? [m.id]
            : m.do === "copy" ? [m.id, ...(typeof m.to === "string" ? [m.to] : [])]
            : m.do === "push" || m.do === "pop" ? [m.stack]
            : m.ids;
          if (canCheck) {
            for (const n of named) {
              if (!known.has(n) && !(st.kind === "automaton" && m.do === "arrow")) problems.push(`${mw}: "${n}" is not on this scene's stage`);
            }
          }
          if (st.kind === "automaton" && m.do === "arrow" && canCheck) {
            for (const n of [m.from, m.to]) if (!known.has(n)) problems.push(`${mw}: state "${n}" is not in machine "${st.ref}"`);
          }
          if ((m.do === "group" || m.do === "fly" || m.do === "copy" || m.do === "push" || m.do === "pop") && st.kind !== "elements") problems.push(`${mw}: ${m.do} works on an elements stage only`);
          if (m.do === "active") {
            if (st.kind !== "automaton") problems.push(`${mw}: active works on an automaton stage only`);
            else {
              const states = new Set(data?.machines?.[st.ref]?.states ?? []);
              for (const n of m.ids) if (states.size && !states.has(n)) problems.push(`${mw}: "${n}" is not a state of machine "${st.ref}"`);
              if (new Set(m.ids).size !== m.ids.length) problems.push(`${mw}: a state is listed twice`);
            }
          }
          if (m.do === "tone" && st.kind === "automaton") problems.push(`${mw}: tone works on elements, table and tree stages`);
          if ((m.do === "push" || m.do === "pop") && st.kind === "elements" && !stacks.has(m.stack)) problems.push(`${mw}: "${m.stack}" is not a stack element`);
        }
      }
      if (marks > 5) warnings.push(`${sw}: ${marks} marked spans (spec §4: at most five per scene)`);
      if (st.kind === "elements") checkStacks(s, sw, warnings);
    }
    if (checks > 1) warnings.push(`${cw}: ${checks} check scenes (spec §3: at most one per concept)`);
  }

  for (const [name, m] of Object.entries(data?.machines ?? {})) {
    const states = new Set(m.states);
    if (!states.has(m.start)) problems.push(`data.machines.${name}: start "${m.start}" is not a state`);
    for (const a of m.accept) if (!states.has(a)) problems.push(`data.machines.${name}: accepting "${a}" is not a state`);
    for (const [f, sym, t] of m.edges) {
      if (!states.has(f) || !states.has(t)) problems.push(`data.machines.${name}: edge ${f} -${sym}-> ${t} names an unknown state`);
    }
  }
  for (const [name, t] of Object.entries(data?.tables ?? {})) {
    if (t.groups) {
      const span = t.groups.reduce((n, g) => n + g.span, 0);
      if (span !== t.cols.length) problems.push(`data.tables.${name}: group spans add up to ${span} for ${t.cols.length} columns`);
    }
    for (const r of t.rows) {
      if (r.cells.length !== t.cols.length) problems.push(`data.tables.${name}: row "${r.head}" has ${r.cells.length} cells for ${t.cols.length} columns`);
    }
  }

  for (const term of Object.keys(walk.glossary)) {
    if (!term.trim()) problems.push(`glossary: empty term`);
  }
  // Bold terms without a glossary entry only lose their hover card.
  const missing = new Set<string>();
  for (const c of walk.concepts) for (const s of c.scenes) for (const r of s.reveals) {
    for (const m of r.text.matchAll(/\*\*(.+?)\*\*/g)) if (!glossaryKey(walk.glossary, m[1]!)) missing.add(m[1]!);
  }
  if (missing.size) warnings.push(`glossary: no entry for bold term(s) ${[...missing].map((t) => `"${t}"`).join(", ")}`);
}

/** Warn when a stack's chips outgrow its width at any point in the scene. */
function checkStacks(scene: Scene, where: string, warnings: string[]): void {
  if (scene.stage.kind !== "elements") return;
  const chips = new Map<string, string[]>();
  const widths = new Map<string, number>();
  for (const el of scene.stage.items) if (el.type === "stack") {
    chips.set(el.id, stackStart(el).map((c) => c.text));
    widths.set(el.id, elSize("stack", el.text, el.w).w);
  }
  if (!chips.size) return;
  const over = new Set<string>();
  const test = (sid: string) => { if (stackWidth(chips.get(sid)!) > widths.get(sid)!) over.add(sid); };
  for (const sid of chips.keys()) test(sid);
  for (const r of scene.reveals) for (const m of r.moves ?? []) {
    if (m.do === "push" && chips.has(m.stack)) { chips.get(m.stack)!.push(m.text); test(m.stack); }
    if (m.do === "pop" && chips.has(m.stack)) chips.get(m.stack)!.splice(-(m.count ?? 1));
  }
  for (const sid of over) warnings.push(`${where}: stack "${sid}" grows wider than its w=${widths.get(sid)}; give it a larger w`);
}

/**
 * Validate a parsed walk.json (and the optional sibling walk-data.json). Returns the typed
 * walk with `data` merged in, plus warnings. Throws WalkError listing every problem.
 */
export function parseWalk(raw: unknown, where: string, sideData?: unknown): { walk: Walk; lint: WalkLint } {
  const problems: string[] = [];
  const result = walkSchema.safeParse(raw);
  let side: WalkData | undefined;
  if (sideData !== undefined) {
    const s = walkDataSchema.safeParse(sideData);
    if (s.success) side = s.data as WalkData;
    else for (const issue of s.error.issues) problems.push(`walk-data.json ${describePath(sideData, issue.path)}: ${issue.message}`);
  }
  if (!result.success) {
    for (const issue of result.error.issues) problems.push(`${describePath(raw, issue.path)}: ${issue.message}`);
    throw new WalkError(where, problems);
  }
  const parsed = result.data as Walk;
  const walk: Walk = { ...parsed, data: mergeData(parsed.data, side) };
  const warnings: string[] = [];
  crossCheck(walk, problems, warnings);
  if (problems.length) throw new WalkError(where, problems);
  return { walk, lint: { warnings } };
}
