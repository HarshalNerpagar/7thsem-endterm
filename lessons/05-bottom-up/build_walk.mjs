// Generates walk.json for block 06, bottom-up parsing (walkthrough v2, research/walkthrough-v2/spec.md §7).
// Edit this file, then run:  node lessons/05-bottom-up/build_walk.mjs
// and check with:            node lessons/05-bottom-up/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Sizes used by the overlap check live in verify_walk.mjs (sizeOf), the same formula as web/lib/walk/model.ts.
// Tables, item sets and traces are computed with assets/grammar-engine.js; the plan is walk-plan.md.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));

// ---------- grammar engine ----------
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(join(here, "../../assets/grammar-engine.js"), "utf8"), ctx);
const GE = ctx.window.GrammarEngine;

const EXPR = "E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id";
const PAREN = "S -> ( S ) S | ε";
const CC = "S -> C C\nC -> c C | d";
const LR = "S -> L = R | R\nL -> * R | id\nR -> L";
const REMIDB = "S -> M | O\nM -> i M e M | u\nO -> i T\nT -> M e O | S";
const MIDA = "S -> 0 T | E 2 | F 1\nT -> E 1 | F 2\nE -> A\nF -> A\nA -> ε";
const A = {
  expr: GE.analyse(EXPR), paren: GE.analyse(PAREN), cc: GE.analyse(CC),
  lr: GE.analyse(LR), remidB: GE.analyse(REMIDB), midA: GE.analyse(MIDA),
};

const prime = (s) => s.replace(/'/g, "′");
/** "E → E + • T" for an engine item {p, d, la?}. */
const itemText = (P, it, withLa = false) => {
  const pr = P[it.p];
  const rhs = [...pr.rhs.slice(0, it.d), "•", ...pr.rhs.slice(it.d)].join(" ");
  return `${prime(pr.lhs)} → ${rhs}` + (withLa && it.la ? `, ${it.la}` : "");
};
/** LR(1) items of a state grouped by core: "C → • d, c/d". */
const lr1Lines = (P, items) => {
  const order = [];
  const las = {};
  for (const it of items) {
    const k = `${it.p}.${it.d}`;
    if (!las[k]) { las[k] = []; order.push(it); }
    las[k].push(it.la);
  }
  return order.map((it) => `${itemText(P, it)}, ${las[`${it.p}.${it.d}`].join("/")}`);
};
const cellOf = (tab, s, sym, isNT) => {
  if (isNT) return tab.goto[s][sym] === undefined ? "" : String(tab.goto[s][sym]);
  return (tab.action[s][sym] || []).join(" / ");
};

// ---------- element helpers ----------
const E = (type) => (id, text, x, y, o = {}) => ({ id, type, text, x, y, ...o });
const code = E("code"), chip = E("chip"), box = E("box"), slot = E("slot"),
  label = E("label"), text = E("text"), char = E("char");
const H = { hidden: true };
const st = (...groups) => ({ kind: "elements", items: groups.flat(Infinity).filter(Boolean) });
const R = (txt, moves, hinglish) => {
  const r = { text: txt };
  if (hinglish) r.hinglish = hinglish;
  if (moves && moves.length) r.moves = moves.flat(Infinity).filter(Boolean);
  return r;
};
const appear = (...ids) => ({ do: "appear", ids: ids.flat() });
const hide = (...ids) => ({ do: "hide", ids: ids.flat() });
const dim = (...ids) => ({ do: "dim", ids: ids.flat() });
const undim = (...ids) => ({ do: "undim", ids: ids.flat() });
const mark = (...ids) => ({ do: "mark", ids: ids.flat() });
const unmark = (...ids) => ({ do: "unmark", ids: ids.flat() });
const group = (ids, into) => ({ do: "group", ids, into });
const fly = (id, to) => ({ do: "fly", id, to });
const trace = (...path) => ({ do: "trace", path: path.flat() });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const H_ = (o = {}) => ({ hidden: true, ...o });

// Safe id fragments for grammar symbols.
const SAFE = { "+": "plus", "*": "star", "(": "lp", ")": "rp", "$": "end", "=": "eq", "′": "p" };
const sid = (sym) => SAFE[sym] ?? sym;

// ---------- grammar listing (left column) ----------
const EXPR_RULES = ["E → E + T", "E → T", "T → T * F", "T → F", "F → ( E )", "F → id"];
const rulesList = (prefix, rules, x, y0, pitch = 40, o = {}) =>
  rules.map((r, i) => text(`${prefix}${i + 1}`, `(${i + 1}) ${r}`, x, y0 + i * pitch, { w: 190, ...o }));

// ---------- compact table grid (text cells) ----------
// Cells: `${p}-${row}-${sid(col)}`; heads `${p}-r-${row}`; column heads `${p}-h-${sid(col)}`.
function grid(p, cols, rows, opt) {
  const { x0 = 60, pitchX = 58, y0 = 70, pitchY = 38, cellW = 54, split, groups = ["terminals and $", "non-terminals"], filled = {}, headTone } = opt;
  const cx = (ci) => x0 + pitchX * (ci + 1);
  const ry = (ri) => y0 + pitchY * (ri + 1);
  const els = [];
  const gA = (cx(0) + cx(split - 1)) / 2, gB = (cx(split) + cx(cols.length - 1)) / 2;
  els.push(label(`${p}-ga`, groups[0], gA, y0 - 34, { w: Math.max(groups[0].length * 10.5, 120) }));
  els.push(label(`${p}-gb`, groups[1], gB, y0 - 34, { w: Math.max(groups[1].length * 10.5, 120) }));
  els.push(label(`${p}-corner`, "state", x0, y0, { w: 54 }));
  cols.forEach((c, ci) => els.push(label(`${p}-h-${sid(c)}`, c, cx(ci), y0, { w: cellW })));
  rows.forEach((r, ri) => {
    els.push(text(`${p}-r-${r}`, String(r), x0, ry(ri), { w: 54, ...(headTone ? { tone: headTone } : {}) }));
    cols.forEach((c, ci) => els.push(text(`${p}-${r}-${sid(c)}`, filled[`${r}:${c}`] ?? "", cx(ci), ry(ri), { w: cellW })));
  });
  return els;
}
const cid = (p, r, c) => `${p}-${r}-${sid(c)}`;

/** Engine table → {"row:col": text}, rows mapped by `rowName(engineIndex)`. */
function tableCells(an, tab, cols, rowName = (i) => String(i), onlyGoto = false) {
  const nts = new Set(an.g.nonterminals);
  const out = {};
  tab.action.forEach((_, s) => {
    for (const c of cols) {
      const isNT = nts.has(c);
      if (onlyGoto && !isNT) continue;
      const v = cellOf(tab, s, c, isNT);
      if (v) out[`${rowName(s)}:${c}`] = isNT ? (rowName(Number(v)) ?? v) : v.replace(/s(\d+)/g, (_, n) => "s" + rowName(Number(n)));
    }
  });
  return out;
}

// Track marks inside a scene so each reveal rings only its own new cells.
function filler() {
  let prev = [];
  return (cells, extra = []) => {
    const moves = [];
    if (prev.length) moves.push(unmark(prev));
    for (const [id, t] of cells) moves.push(set(id, t));
    const ids = cells.map(([id]) => id);
    if (ids.length) moves.push(mark(ids));
    prev = ids;
    return [...moves, ...extra];
  };
}

// ---------- shift-reduce animation (stack top on the RIGHT) ----------
// Builds elements and per-move reveal moves from engine trace rows.
// Ids: input token j -> `tk<j>`, nonterminal occurrence n -> `nt<n>`, pushed state n -> `sq<n>`,
// stack slot k -> `sl<k>`. Positions depend only on the stack index, so ids carry across scenes.
function srModel(an, coll, tab, input, opt = {}) {
  const { withStates = true, sx0 = 70, pitch = 70, y = 120, ix0 = 590, ipitch = 70 } = opt;
  const rows = GE.lrTrace(an.g, coll, tab, input);
  const toks = [...input.split(/\s+/), "$"];
  const P = coll.P;
  // simulate
  const stack = [{ id: "sq0", text: "0", kind: "state" }];
  let pos = 0, ntN = 0, sqN = 0;
  const allEls = new Map(); // id -> element (final declared position)
  const posX = (k) => sx0 + pitch * k;
  const visual = () => (withStates ? stack : stack.filter((e) => e.kind !== "state"));
  // declare input chips and the first state
  toks.forEach((t, j) => allEls.set(`tk${j}`, chip(`tk${j}`, t, ix0 + ipitch * j, y, { w: 60 })));
  if (withStates) allEls.set("sq0", chip("sq0", "0", posX(0), y, { w: 60, tone: "muted" }));
  const steps = []; // { row, moves, after: visual stack texts, consumed }
  for (const row of rows) {
    const moves = [];
    if (row.kind === "shift") {
      const t = toks[pos];
      const k = visual().length;
      const slotId = `sl${k}`;
      if (!allEls.has(slotId)) allEls.set(slotId, slot(slotId, "", posX(k), y, { w: 60, hidden: true }));
      moves.push(fly(`tk${pos}`, slotId));
      stack.push({ id: `tk${pos}`, text: t, kind: "sym" });
      const to = Number(row.action.match(/go to (\d+)/)[1]);
      if (withStates) {
        sqN++;
        const s = { id: `sq${sqN}`, text: String(to), kind: "state" };
        allEls.set(s.id, chip(s.id, s.text, posX(k + 1), y, { w: 60, tone: "muted", hidden: true }));
        stack.push(s);
        moves.push(appear(s.id));
      }
      pos++;
    } else if (row.kind === "reduce") {
      const k = Number(row.action.match(/reduce r(\d+)/)[1]);
      const prod = P[k];
      const n = prod.rhs.length * (withStates ? 2 : 1);
      const popped = stack.splice(stack.length - n, n);
      const at = visual().length; // index where the new nonterminal lands
      ntN++;
      const nt = { id: `nt${ntN}`, text: prime(prod.lhs), kind: "sym" };
      allEls.set(nt.id, chip(nt.id, nt.text, posX(at), y, { w: 60, hidden: true }));
      if (popped.length) moves.push(group(popped.map((e) => e.id), nt.id));
      else moves.push(appear(nt.id));
      stack.push(nt);
      if (withStates) {
        const to = Number(row.action.match(/= (\d+)$/)[1]);
        sqN++;
        const s = { id: `sq${sqN}`, text: String(to), kind: "state" };
        allEls.set(s.id, chip(s.id, s.text, posX(at + 1), y, { w: 60, tone: "muted", hidden: true }));
        stack.push(s);
        moves.push(appear(s.id));
      }
      row.rule = k;
      row.prod = prod;
    }
    steps.push({ row, moves, after: visual().map((e) => e.text), present: visual().map((e) => e.id), consumed: pos });
  }
  return { rows, steps, allEls, toks, posX, y };
}

/** Elements for a scene showing steps [from, to) of a model: visible = stack before `from` + remaining input. */
function srElements(model, from, to) {
  const before = from === 0 ? (model.allEls.has("sq0") ? ["sq0"] : []) : model.steps[from - 1].present;
  const consumed = from === 0 ? 0 : model.steps[from - 1].consumed;
  const used = new Set();
  for (let i = from; i < to; i++) {
    for (const m of model.steps[i].moves) {
      if (m.do === "appear") m.ids.forEach((x) => used.add(x));
      if (m.do === "group") { m.ids.forEach((x) => used.add(x)); used.add(m.into); }
      if (m.do === "fly") { used.add(m.id); used.add(m.to); }
    }
  }
  const out = [];
  for (const [id, el] of model.allEls) {
    const isTok = /^tk\d+$/.test(id);
    const onStack = before.indexOf(id);
    if (onStack >= 0) out.push({ ...el, x: model.posX(onStack), y: model.y, hidden: false });
    else if (isTok && Number(id.slice(2)) >= consumed) out.push({ ...el, hidden: false });
    else if (used.has(id)) out.push({ ...el, hidden: true });
  }
  return out.map((e) => { const c = { ...e }; if (!c.hidden) delete c.hidden; return c; });
}

// Trace action in the instructor's words.
const actionWords = (row) => {
  if (row.kind === "shift") return `shift ${row.action.match(/go to (\d+)/)[1]}`;
  if (row.kind === "reduce") return `reduce ${prime(row.prod.lhs)} → ${row.prod.rhs.join(" ") || "ε"}`;
  if (row.kind === "acc") return "accept";
  return row.action;
};
const lookupWords = (row) => {
  const top = row.stack.split(" ").pop();
  const a = row.input.split(" ")[0];
  const cell = row.kind === "shift" ? "s" + row.action.match(/go to (\d+)/)[1] : row.kind === "reduce" ? "r" + row.rule : "acc";
  return `ACTION[${top}, ${a}] = ${cell}`;
};

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage, reveals, ...extra });
const L13 = "Lecture 13 (Lecture 13 - Lecture19.pdf)";

// =====================================================================
// C1 · Build the tree from the leaves
// =====================================================================
const idid = srModel(A.expr, A.expr.lr0, A.expr.slr, "id + id", { withStates: false, sx0: 110, pitch: 80, y: 150, ix0: 640, ipitch: 80 });
const c1Stage = (from, to, extra = []) => st(
  label("stk-lbl", "stack · top on the right →", 230, 80),
  label("in-lbl", "input", 760, 80),
  srElements(idid, from, to),
  code("rule", " ", 500, 290, { w: 420, tone: "reason" }),
  extra,
);
const c1Moves = (i, ruleText) => [...idid.steps[i].moves, set("rule", ruleText)];
C("c01", "Build the tree from the leaves: shift and reduce",
  "Bottom-up parsing shifts tokens and reduces handles; the reduces, read backwards, form a rightmost derivation.",
  [
    S("c01-why", "why", "Start from the tokens, not from E",
      st(label("ll-lbl", "block 05, top-down", 270, 90),
        code("rule1", "E → E + T", 270, 150),
        text("ll-no", "LL(1) needed a rewrite first", 270, 220, { tone: "trap", hidden: true }),
        label("up-lbl", "this block, from the leaves", 730, 90, { hidden: true }),
        chip("w-id1", "id", 640, 420, H), chip("w-plus", "+", 730, 420, H), chip("w-id2", "id", 820, 420, H),
        chip("w-E", "E", 730, 200, { tone: "look", hidden: true })),
      [
        R("In block 05 the LL(1) parser started at the top, at E, and guessed its way down to the tokens. It could not use a rule like `E → E + T`, so the grammar had to be rewritten first.", [mark("rule1"), appear("ll-no")]),
        R("This block turns the job upside down. We start from the tokens at the bottom and work upward until we reach E. ++The instructor's grammar then works exactly as she wrote it.++", [unmark("rule1"), appear("up-lbl", "w-id1", "w-plus", "w-id2"), appear("w-E"), arrow("w-id1", "w-E"), arrow("w-plus", "w-E"), arrow("w-id2", "w-E")]),
      ], { legacyStep: 2, source: "Lecture 11 (Lec16) p. 10: top-down vs bottom-up" }),

    S("c01-picture", "picture", "Picture a Lego model, built from the bricks up",
      st(box("lg-box", "box of bricks", 170, 300, { w: 220 }),
        box("lg-hand", "bricks in your hand", 500, 300, { w: 260, hidden: true }),
        box("lg-part", "one finished part", 830, 300, { w: 240, hidden: true }),
        label("lg-1", "pick up the next brick", 335, 220, { hidden: true }),
        label("lg-2", "they match a part: snap", 665, 380, { hidden: true })),
      [
        R("Think of building a Lego model from its manual. The bricks come out of the box one at a time, in order.", [mark("lg-box")]),
        R("Move one: pick up the next brick and hold it.", [unmark("lg-box"), appear("lg-hand", "lg-1"), arrow("lg-box", "lg-hand")]),
        R("Move two: when the bricks in your hand match a part in the manual, snap them into that part. ++The finished part is then handled as one piece++, and you keep going until the whole model is one piece.", [appear("lg-part", "lg-2"), arrow("lg-hand", "lg-part")], "Ek brick uthao, match ho toh jodo."),
      ], { legacyStep: 2, source: "Analogy from the block 06 notes" }),

    S("c01-build1", "build", "The tree grows from the leaves up",
      st(rulesList("g", EXPR_RULES, 110, 90),
        chip("x1", "id", 360, 530), chip("plus", "+", 590, 530), chip("x2", "id", 820, 530),
        chip("f1", "F", 360, 430, H), chip("t1", "T", 360, 330, H), chip("e1", "E", 360, 230, H),
        chip("f2", "F", 820, 430, H), chip("t2", "T", 820, 330, H),
        chip("root", "E", 590, 90, H)),
      [
        R("Here are the instructor's six numbered rules and the tokens `id + id` at the bottom. Rule (6), `F → id`, lets an F sit above the first id.", [mark("g6"), appear("f1"), arrow("f1", "x1")]),
        R("Rule (4) puts a T above that F. Rule (2) puts an E above the T.", [unmark("g6"), appear("t1"), arrow("t1", "f1"), appear("e1"), arrow("e1", "t1")]),
        R("The `+` waits. Above the second id, rules (6) and (4) give an F, then a T.", [appear("f2"), arrow("f2", "x2"), appear("t2"), arrow("t2", "f2")]),
        R("The top row now reads `E + T`, the right side of rule (1). One E goes above all three. ++The tree grew from the leaves up to the root.++", [mark("g1"), appear("root"), arrow("root", "e1"), arrow("root", "plus"), arrow("root", "t2")]),
      ], { legacyStep: 2, source: `${L13} pp. 18–20 (grammar); Lecture 11 (Lec16) p. 9 "Leaves to Root"` }),

    S("c01-build2", "build", "The same work on a stack",
      c1Stage(0, 5),
      [
        R("A program uses a stack, top on the right, and an input row ending in `$`. First move: push the next token, `id`, onto the stack.", c1Moves(0, "push id")),
        R("The top `id` is the whole right side of `F → id`. Replace it by F. ++The input does not move.++", c1Moves(1, "F → id")),
        R("F is the right side of `T → F`, so F becomes T.", c1Moves(2, "T → F")),
        R("The next token is `+`, and only an E can stand before a `+`. So T becomes E, by `E → T`.", c1Moves(3, "E → T")),
        R("No right side is just `E` here, so push the `+`.", c1Moves(4, "push +")),
      ], { legacyStep: 3, source: `${L13} p. 20 (moves of the parser on id*id+id, shortened to id + id)` }),

    S("c01-build3", "build", "Finish: one E and the end marker",
      c1Stage(5, 10, [text("done", "only E and $ left", 500, 400, { tone: "reason", hidden: true })]),
      [
        R("Push the second `id`.", c1Moves(5, "push id")),
        R("`id` becomes F by `F → id`.", c1Moves(6, "F → id")),
        R("F becomes T by `T → F`. This time T does not become E: the top three symbols, `E + T`, are the right side of rule (1).", c1Moves(7, "T → F")),
        R("Replace all three by one E. The three chips slide together into E.", c1Moves(8, "E → E + T")),
        R("The stack holds only E, the start symbol, and the input holds only `$`. ++The tokens formed a correct sentence++, so the work is done.", [appear("done"), mark(idid.steps[8].present.at(-1))]),
      ], { legacyStep: 4, source: `${L13} p. 20` }),

    S("c01-name1", "name", "Name it: bottom-up parsing, shift, reduce",
      st(box("nm-push", "move 1: push", 300, 220, { w: 240 }), box("nm-glue", "move 2: replace", 700, 220, { w: 240 }),
        text("nm-push-d", "next token onto the stack", 300, 310, { w: 320 }), text("nm-glue-d", "right side on top → left side", 700, 310, { w: 360 }),
        label("nm-all", "two moves, from the tokens up to the start symbol", 500, 440, { hidden: true })),
      [
        R("Building the parse tree from the tokens up to the start symbol is called **bottom-up parsing**.", [appear("nm-all")]),
        R("Pushing the next token onto the stack is a **shift**. Replacing a right side on top of the stack by its rule's left side is a **reduce**.", [set("nm-push", "shift"), set("nm-glue", "reduce")]),
        R("Every move is one of the two, so this style is also called shift-reduce parsing. A reduce never reads input; only a shift does.", [mark("nm-push", "nm-glue")], "Shift = token utha ke stack pe rakho. Reduce = upar ka right side hata ke left side rakh do."),
      ], { legacyStep: 3, source: "Lecture 11 (Lec16) pp. 11–12" }),

    S("c01-name2", "name", "Name it: handle, accept, LR parser",
      st(chip("h-E", "E", 300, 140), chip("h-plus", "+", 380, 140), chip("h-T", "T", 460, 140),
        label("h-lbl", "the group we replace", 380, 210, { hidden: true }),
        text("d1", "E ⇒ E + T ⇒ E + F ⇒ E + id", 500, 340, { hidden: true }),
        text("d2", "⇒ T + id ⇒ F + id ⇒ id + id", 500, 390, { hidden: true }),
        label("d-lbl", "our reduces, read from last to first", 500, 450, { hidden: true })),
      [
        R("The group on top that the next reduce replaces, like `E + T` at the end, is the **handle**: a right side whose reduce is a correct step towards the start symbol.", [mark("h-E", "h-plus", "h-T"), appear("h-lbl")]),
        R("Stopping with only the start symbol on the stack and `$` in the input is called **accept**: the tokens form a correct sentence.", [unmark("h-E", "h-plus", "h-T")]),
        R("Read our reduces from the last back to the first: they form a rightmost derivation of `id + id`. A parser that scans Left to right and builds a Rightmost derivation in reverse is an **LR parser**.", [appear("d1", "d2", "d-lbl")]),
      ], { legacyStep: 4, source: "Lecture 11 (Lec16) pp. 12–14 (handles, reverse rightmost derivation)" }),

    S("c01-watch", "watchout", "Watch out: a match on top is not always the handle",
      st(label("wl", "reduce only the T", 270, 90, { tone: "trap" }), label("wr", "reduce all three", 730, 90, { tone: "reason" }),
        chip("wl-E", "E", 190, 180), chip("wl-p", "+", 270, 180), chip("wl-T", "T", 350, 180),
        chip("wl-E2", "E", 350, 300, { tone: "trap", hidden: true }), text("wl-x", "E + E: no rule fits ✗", 270, 400, { tone: "trap", hidden: true }),
        chip("wr-E", "E", 650, 180), chip("wr-p", "+", 730, 180), chip("wr-T", "T", 810, 180),
        chip("wr-E2", "E", 730, 300, { tone: "reason", hidden: true }), text("wr-ok", "E: accept ✓", 730, 400, { tone: "reason", hidden: true })),
      [
        R("With `E + T` on the stack, the top T alone also matches `E → T`. !!Reducing just that T leaves `E + E`!!, and no rule has `E + E` on its right side. The parser is stuck.", [mark("wl-T"), appear("wl-E2", "wl-x")]),
        R("The handle is the whole `E + T`. ++A match is the handle only when its reduce leads on to the start symbol.++ Choosing well is the hard part. The rest of this block builds a table that makes the choice for us.", [mark("wr-E", "wr-p", "wr-T"), appear("wr-E2", "wr-ok")]),
      ], { legacyStep: 4, source: "Lecture 11 (Lec16) p. 13" }),

    S("c01-check", "check", "Check: the next move",
      st(label("ck-sl", "stack · top on the right", 250, 120), chip("ck-E", "E", 170, 190), chip("ck-p", "+", 250, 190), chip("ck-id", "id", 330, 190),
        label("ck-il", "input", 750, 120), chip("ck-end", "$", 750, 190),
        rulesList("ckg", EXPR_RULES, 500, 330, 40, { w: 190 }).slice(0, 6).map((e, i) => ({ ...e, x: i < 3 ? 330 : 670, y: 330 + (i % 3) * 50 }))),
      [R("Halfway through a parse of `id + id`, the stack and input look like this. Decide the next move.")],
      {
        legacyStep: 5,
        check: {
          prompt: "The stack is `E + id` (top on the right) and the input is `$`. What is the next move?",
          options: ["Reduce by `F → id`", "Reduce by `E → E + T`", "Shift `$`"],
          answer: 0,
          why: "The top of the stack is `id`, the whole right side of rule (6) `F → id`, and that reduce leads on: F becomes T, and then `E + T` becomes E. Rule (1) needs a T on top, not `id`. And `$` is never shifted: it only marks the end of the input.",
          wrong: {
            "1": "Rule (1) needs `E + T` on top. The top is still `id`, so it must first become F and then T.",
            "2": "`$` is the end marker. A parser never pushes it; when only `$` is left, it can only reduce or stop.",
          },
        },
      }),

    S("c01-exam", "exam", "Exam line: a shift-reduce trace",
      st(text("ex-h1", "Stack", 200, 120, { tone: "muted" }), text("ex-h2", "Input", 480, 120, { tone: "muted" }), text("ex-h3", "Action", 780, 120, { tone: "muted" }),
        ...[["id", "+ id $", "shift"], ["F", "+ id $", "reduce F → id"], ["...", "...", "..."], ["E", "$", "accept"]]
          .flatMap(([a, b, c], i) => [text(`exr${i}a`, a, 200, 180 + 60 * i, { w: 200 }), text(`exr${i}b`, b, 480, 180 + 60 * i, { w: 200 }), text(`exr${i}c`, c, 780, 180 + 60 * i, { w: 260 })])),
      [
        R("[[A shift-reduce question asks for a Stack | Input | Action table: the stack top on the right, one row per move, ending in accept.]]"),
        R("A theory question may ask what bottom-up means. Say: it starts from the leaves, reduces handles, and its reduces form a rightmost derivation in reverse."),
      ], { legacyStep: 5, source: "Lecture 11 (Lec16) pp. 10–14; research/teacher-style.md §4" }),
  ]);

// =====================================================================
// C2 · Items: the dot
// =====================================================================
const DOTX = [380, 500, 620, 740];
C("c02", "Items: the dot says how much is seen",
  "An LR(0) item is a rule with a dot; augment the grammar with S′ → S first.",
  [
    S("c02-why", "why", "Remember how far each rule has got",
      st(code("wr", "E → E + T", 500, 160), chip("wq", "?", 500, 280, { tone: "look" }),
        text("ws1", "E on the stack: one third done", 500, 380, { hidden: true }),
        text("ws2", "E + on the stack: two thirds done", 500, 440, { hidden: true })),
      [
        R("In the last part we spotted the right side `E + T` by eye. A program cannot look at the whole stack every time. It needs to remember, at each moment, how far it has got inside each rule.", [mark("wr")]),
        R("With only E pushed, rule (1) is one third done. With `E +` pushed, it is two thirds done. We need a small mark that records this.", [appear("ws1", "ws2")]),
      ], { legacyStep: 9, source: `${L13} p. 3` }),

    S("c02-picture", "picture", "Picture a 'you are here' dot on a metro map",
      st(chip("m-a", "E", 300, 260), chip("m-b", "+", 500, 260), chip("m-c", "T", 700, 260),
        char("m-dot", "•", 400, 260, { tone: "look" }),
        label("m-l", "stations passed", 300, 350, { tone: "reason" }), label("m-r", "stations still to come", 610, 350, { tone: "muted" })),
      [
        R("A metro map at a station shows a red dot: you are here. Stations to the left of the dot are behind you. Stations to the right are still ahead.", [mark("m-dot")]),
        R("Think of a rule's right side as a route. ++One dot inside it tells you how much of the route is done++, without looking back at the whole journey.", [], "Dot = aap yahan ho."),
      ], { legacyStep: 9, source: "Analogy for this block" }),

    S("c02-build", "build", "Slide the dot through E → E + T",
      st(chip("lhs", "E", 160, 220), label("arr", "→", 240, 220, { w: 30 }),
        chip("r1", "E", 440, 220), chip("r2", "+", 560, 220), chip("r3", "T", 680, 220),
        DOTX.map((x, i) => slot("ds" + i, "", x, 220, { w: 40, hidden: true })),
        char("dot", "•", DOTX[0], 220, { tone: "look" }),
        code("wf", "E → • E + T", 500, 340, { w: 260 }),
        text("seen", "seen: nothing yet", 500, 420, { w: 360 }),
        code("fi1", "F → • id", 380, 520, H), code("fi2", "F → id •", 620, 520, H)),
      [
        R("Put a dot before the right side: `E → • E + T`. Nothing of this rule is on the stack yet."),
        R("Once an E is on the stack, the dot moves past it: `E → E • + T`. ==Left of the dot is seen==; right of it is still hoped for.", [fly("dot", "ds1"), set("wf", "E → E • + T"), set("seen", "seen: E")]),
        R("After the `+` arrives: `E → E + • T`.", [fly("dot", "ds2"), set("wf", "E → E + • T"), set("seen", "seen: E +")]),
        R("After the T: `E → E + T •`. ++The whole right side is on the stack, so this rule can be reduced now.++", [fly("dot", "ds3"), set("wf", "E → E + T •"), set("seen", "seen: E + T, all of it"), mark("wf")]),
        R("Three symbols give four dot places. `F → id` has two: `F → • id` and `F → id •`.", [unmark("wf"), appear("fi1", "fi2")]),
      ], { legacyStep: 9, source: `${L13} p. 8 ("A → XYZ generates 4 LR(0) items")` }),

    S("c02-name", "name", "Name it: item, complete item, augmented grammar",
      st(code("n-it", "E → E • + T", 300, 130), label("n-it-l", "one dot position", 300, 190, { hidden: true }),
        code("n-c", "E → E + T •", 700, 130), label("n-c-l", "dot at the end", 700, 190, { hidden: true }),
        code("n-aug", "E′ → E", 500, 320, { tone: "look", hidden: true }),
        code("n-aug2", "E′ → E •", 500, 420, { hidden: true }), label("n-aug-l", "the whole input became one E", 500, 480, { hidden: true })),
      [
        R("A rule with a dot in it is an **item**, also called an LR(0) item. `E → E • + T` is one item.", [appear("n-it-l")]),
        R("An item with the dot at the very end, like `E → E + T •`, is a **complete item**. It means: reduce by this rule.", [appear("n-c-l")]),
        R("We add one new rule on top, `E′ → E`, read 'E-prime goes to E'. The grammar with this extra rule is the **augmented grammar**. Its complete item `E′ → E •` means the whole input became one E, so the parser can accept.", [appear("n-aug", "n-aug2", "n-aug-l")]),
      ], { legacyStep: 9, source: `${L13} pp. 8–9` }),

    S("c02-watch", "watchout", "Watch out: an empty rule has one item, already complete",
      st(code("eps", "A → ε", 300, 220), code("eps-it", "A → •", 700, 220, { hidden: true }),
        label("eps-l", "dot already at the end", 700, 290, { tone: "trap", hidden: true }),
        text("eps-mid", "Mid-Sem A, rule (8): A → ε", 500, 430, { tone: "muted", hidden: true })),
      [
        R("!!A rule with an empty right side is a trap.!! For `A → ε` there is nothing to step over, so there is exactly one item: `A → •`.", [appear("eps-it"), arrow("eps", "eps-it")]),
        R("The dot already sits at the end, so `A → •` is a complete item from the start. ++It can be reduced without pushing anything.++ Mid-Sem A's rule (8), `A → ε`, works exactly like this.", [appear("eps-l", "eps-mid"), mark("eps-it")]),
      ], { legacyStep: 9, source: "Mid-Sem Set A p. 1, rule (8)" }),

    S("c02-check", "check", "Check: count the items",
      st(code("ck-r", "T → T * F", 500, 260)),
      [R("Each item is one place for the dot inside the right side.")],
      {
        legacyStep: 9,
        check: {
          prompt: "How many LR(0) items does the rule `T → T * F` give?",
          options: ["3", "4", "5"],
          answer: 1,
          why: "The right side `T * F` has three symbols, so the dot has four places: before T, after T, after `*`, and at the end. That gives `T → • T * F`, `T → T • * F`, `T → T * • F` and `T → T * F •`. Three symbols always give four items.",
          wrong: {
            "0": "Three is the number of symbols. The dot can also sit before the first one, so there is one more place.",
            "2": "There are only four gaps around three symbols: before, between (twice) and after.",
          },
        },
      }),

    S("c02-exam", "exam", "Exam line: items and the augmented grammar",
      st(code("x1", "S′ → S", 500, 200), code("x2", "A → X Y Z : 4 items", 500, 300), code("x3", "A → ε : 1 item, A → •", 500, 400)),
      [
        R("[[Before building any LR table, augment the grammar with S′ → S and write items as A → α•β.]] Number the original rules (1), (2), … exactly as the paper prints them."),
        R("An MCQ may ask how many items a rule gives: one more than the length of its right side, and exactly one for an ε-rule."),
      ], { legacyStep: 16, source: `${L13} pp. 8–9; both mid-sem papers ("number the productions as given")` }),
  ]);

// =====================================================================
// C3 · Closure
// =====================================================================
const I0 = A.expr.lr0.states[0].items.map((it) => itemText(A.expr.lr0.P, it));
// I0 order from the engine: E′→•E, E→•E+T, E→•T, T→•T*F, T→•F, F→•(E), F→•id
const I0Y = [70, 160, 220, 310, 370, 460, 520];
const i0Items = (ids = [0, 1, 2, 3, 4, 5, 6], o = {}) => ids.map((k) => code("i0-" + k, I0[k], 300, I0Y[k], { w: 260, ...(o[k] || {}) }));
C("c03", "Closure: every rule you might be starting",
  "closure(I): for every item A → α•Bβ, add B → •γ for every B-rule; repeat until nothing new.",
  [
    S("c03-why", "why", "Hoping for E means hoping for its parts",
      st(code("k", "E′ → • E", 500, 140), chip("tok", "id", 500, 300), label("tok-l", "the first token", 500, 360),
        text("q", "No E rule starts with id directly", 500, 460, { tone: "trap", hidden: true })),
      [
        R("Parsing begins with the item `E′ → • E`: we hope to see a whole E. But the first token is `id`, and no E rule starts with `id` directly.", [mark("k"), appear("q")]),
        R("An E is made of a T, and a T is made of an F, and an F can be `id`. So while hoping for E, we must also be ready to start an E rule, a T rule or an F rule.", [unmark("k"), mark("tok")]),
      ], { legacyStep: 10, source: `${L13} p. 11` }),

    S("c03-picture", "picture", "Picture: making tea",
      st(box("tea1", "make tea", 200, 300, { w: 200 }), box("tea2", "boil water", 500, 300, { w: 200, hidden: true }), box("tea3", "fill the kettle", 800, 300, { w: 220, hidden: true })),
      [
        R("Your plan is 'make tea'. To make tea you must first boil water, so you are also at the start of 'boil water'.", [appear("tea2"), arrow("tea1", "tea2")]),
        R("Boiling water starts with filling the kettle, so you are at the start of that too. ++Every plan pulls in the plans it begins with++, until you reach something you can just do.", [appear("tea3"), arrow("tea2", "tea3")], "Ek plan ke andar dusra plan."),
      ], { legacyStep: 10, source: "Analogy from the block 06 notes" }),

    S("c03-build", "build", "Grow the first set, item by item",
      st(i0Items([0, 1, 2, 3, 4, 5, 6], { 1: H, 2: H, 3: H, 4: H, 5: H, 6: H }),
        label("why1", "dot before E: add the E rules", 720, 190, { hidden: true }),
        label("why2", "dot before T: add the T rules", 720, 340, { hidden: true }),
        label("why3", "dot before F: add the F rules", 720, 490, { hidden: true })),
      [
        R("Start with one item, `E′ → • E`. Look at ==the symbol right after the dot==: it is E, a non-terminal.", [mark("i0-0")]),
        R("Hoping for an E means we may be starting any E rule. So add `E → • E + T` and `E → • T`, dot at the start.", [unmark("i0-0"), appear("i0-1", "i0-2", "why1")]),
        R("`E → • T` has the dot before T, so add both T rules.", [mark("i0-2"), appear("i0-3", "i0-4", "why2")]),
        R("`T → • F` has the dot before F. Add both F rules.", [unmark("i0-2"), mark("i0-4"), appear("i0-5", "i0-6", "why3")]),
        R("Dots before `(` and `id` stand before terminals, which add nothing. ++Nothing new, so we stop++ with seven items.", [unmark("i0-4"), mark("i0-5", "i0-6")]),
      ], { legacyStep: 10, source: `${L13} p. 19 (I0 of the expression grammar)` }),

    S("c03-name", "name", "Name it: closure, kernel item, state",
      st(i0Items(), label("nm-I0", "I0", 300, 20, { hidden: true, tone: "look" }),
        label("nm-k", "kernel", 560, 70, { hidden: true }), label("nm-c", "added by the dot rule", 640, 340, { hidden: true })),
      [
        R("For a dot before a non-terminal B, add every B rule, dot at the start. Repeating this until nothing is new is taking the **closure**.", [mark("i0-1", "i0-2", "i0-3", "i0-4", "i0-5", "i0-6"), appear("nm-c")]),
        R("The item we began with, `E′ → • E`, is a **kernel item**. So is every item whose dot is not at the start. The six added ones are closure items.", [unmark("i0-1", "i0-2", "i0-3", "i0-4", "i0-5", "i0-6"), appear("nm-k")]),
        R("A finished closure is one **state** of the parser. States are numbered I0, I1, I2 and so on. This one is I0, where parsing begins.", [appear("nm-I0")], "Closure = jab tak naya item na mile, add karte raho."),
      ], { legacyStep: 11, source: `${L13} pp. 10–11` }),

    S("c03-watch", "watchout", "Watch out: terminals add nothing, and nothing twice",
      st(code("w1", "F → • ( E )", 270, 180), text("w1t", "dot before ( : adds nothing", 270, 260, { tone: "trap", hidden: true }),
        code("w2", "E → • E + T", 730, 180), text("w2t", "asks for E again: already in", 730, 260, { tone: "trap", hidden: true })),
      [
        R("!!Only a non-terminal after the dot adds rules.!! In `F → • ( E )` the dot stands before the terminal `(`, so it adds nothing, even though E appears later in the rule.", [mark("w1"), appear("w1t")]),
        R("`E → • E + T` asks for the E rules again. They are already in the set, so we do not add them twice. ++A set never holds the same item twice.++", [unmark("w1"), mark("w2"), appear("w2t")]),
      ], { legacyStep: 11, source: `${L13} p. 11 (closure algorithm)` }),

    S("c03-check", "check", "Check: one closure",
      st(code("ck", "T → T * • F", 500, 220)),
      [R("Take the closure of the set that holds just this one item.")],
      {
        legacyStep: 11,
        check: {
          prompt: "What does the closure add to the set { `T → T * • F` }?",
          options: ["`F → • ( E )` and `F → • id`", "`T → • T * F` and `T → • F`", "Nothing, because the dot is not at the start"],
          answer: 0,
          why: "Look only at the symbol right after the dot: it is F, a non-terminal. So both F rules join with the dot at the start: `F → • ( E )` and `F → • id`. Both new dots stand before terminals, so the closure stops there. Where the dot sits inside the original item does not matter.",
          wrong: {
            "1": "The T rules would join only if the dot stood before a T. Here it stands before F.",
            "2": "Closure looks at the symbol after the dot, wherever the dot is. Here that symbol is F, so the F rules join.",
          },
        },
      }),

    S("c03-exam", "exam", "Exam line: write I0 with its closure",
      st(code("x", "I0 = closure({ E′ → • E })", 500, 200), text("x2", "seven items for the expression grammar", 500, 300)),
      [
        R("[[If the paper asks you to build the item sets, start with I0 = closure({ S′ → • S }) and write every closure item under it.]]"),
        R("In 25 minutes the mid-sems printed the sets for you, but the lecture exercises ask you to build them, so practise writing I0 from a blank page."),
      ], { legacyStep: 16, source: `${L13} pp. 11, 19, 30` }),
  ]);

// =====================================================================
// C4 · GOTO
// =====================================================================
const st6 = A.expr.lr0.states[6].items.map((it) => itemText(A.expr.lr0.P, it));
const st1 = A.expr.lr0.states[1].items.map((it) => itemText(A.expr.lr0.P, it));
const GY = [90, 150, 210, 270, 330, 390, 450];
C("c04", "GOTO: move the dot over one symbol",
  "GOTO(I, X) = closure of every item of I with the dot moved past X.",
  [
    S("c04-why", "why", "Where do we stand after reading a symbol?",
      st(box("w0", "I0", 250, 280, { w: 120 }), box("w1", "?", 750, 280, { w: 120, tone: "look" }), label("wl", "after an E is on the stack", 500, 220)),
      [
        R("I0 is where we stand before anything is on the stack. Suppose an E has just been put on the stack. Which items describe where we stand now?", [mark("w0")]),
        R("We need one rule that takes us from a set of items to the next set, after one symbol. ++Applied again and again, it will give every state of the parser.++", [arrow("w0", "w1")]),
      ], { legacyStep: 12, source: `${L13} p. 12` }),

    S("c04-build1", "build", "From I0 on E",
      st(I0.map((t, k) => code("g0-" + k, t, 250, GY[k], { w: 260 })),
        label("g0-l", "I0", 250, 40, { tone: "muted" }),
        slot("gs0", "", 730, 210, { w: 260, hidden: true }), slot("gs1", "", 730, 270, { w: 260, hidden: true }),
        code("gh0", I0[0], 250, GY[0], { w: 260, hidden: true }), code("gh1", I0[1], 250, GY[1], { w: 260, hidden: true }),
        label("g1-l", "after E: I1", 730, 150, { hidden: true }),
        text("g1-c", "closure adds nothing", 730, 340, { tone: "reason", hidden: true })),
      [
        R("Pick the symbol E. In I0, find every item with the dot just before E: ==`E′ → • E` and `E → • E + T`==.", [mark("g0-0", "g0-1")]),
        R("Copy those two and move each dot past the E: `E′ → E •` and `E → E • + T`.", [unmark("g0-0", "g0-1"), appear("gh0", "gh1"), fly("gh0", "gs0"), fly("gh1", "gs1"), set("gh0", st1[0]), set("gh1", st1[1]), appear("g1-l")]),
        R("Now take the closure. One dot is at the end and the other stands before the terminal `+`, so nothing is added. This new set is I1.", [appear("g1-c")]),
      ], { legacyStep: 12, source: `${L13} p. 19 (I1 = goto(I0, E))` }),

    S("c04-build2", "build", "From I1 on +, with a closure",
      st(st1.map((t, k) => code("h1-" + k, t, 250, 150 + 60 * k, { w: 260 })), label("h1-l", "I1", 250, 90, { tone: "muted" }),
        st6.map((t, k) => code("h6-" + k, t, 730, GY[k] + 40, { w: 260, hidden: true })),
        label("h6-l", "after +", 730, 70, { hidden: true }), label("h6-n", "new set: I6", 730, 450, { tone: "look", hidden: true })),
      [
        R("From I1, read `+`. Only `E → E • + T` has the dot before `+`. Move it: `E → E + • T`.", [mark("h1-1"), appear("h6-l", "h6-0")]),
        R("Now the dot stands before T, so the closure adds the two T rules. `T → • F` then brings in the two F rules.", [unmark("h1-1"), appear("h6-1", "h6-2"), appear("h6-3", "h6-4")]),
        R("Five items, a set we have not met before, so it gets the next free number. I0's other four arrows, on T, F, `(` and `id`, are numbered first as I2 to I5, so ++this one is I6++.", [appear("h6-n")]),
      ], { legacyStep: 12, source: `${L13} p. 19 (I6 = goto(I1, +))` }),

    S("c04-build3", "build", "Same set means an arrow back",
      st(st6.map((t, k) => code("j6-" + k, t, 250, GY[k] + 40, { w: 260 })), label("j6-l", "I6", 250, 70, { tone: "muted" }),
        code("j3", "T → F •", 730, 250, { hidden: true }), label("j3-l", "after F", 730, 190, { hidden: true }),
        box("j-old", "I3, found from I0", 730, 380, { w: 260, tone: "reason", hidden: true })),
      [
        R("From I6, read F. Only `T → • F` has the dot before F, and moving it gives `T → F •`.", [mark("j6-2"), appear("j3-l", "j3")]),
        R("The closure adds nothing. ++But I0 on F gives this very set `{ T → F • }`, already numbered I3.++ So no new number: we draw an arrow from I6 to the old I3.", [unmark("j6-2"), appear("j-old"), arrow("j3", "j-old")], "Purana set mila? Naya number nahi, sirf arrow."),
      ], { legacyStep: 13, source: `${L13} p. 19 (back arrows)` }),

    S("c04-name", "name", "Name it: GOTO",
      st(code("n1", "GOTO(I0, E) = I1", 500, 150, { hidden: true }), code("n2", "GOTO(I1, +) = I6", 500, 230, { hidden: true }), code("n3", "GOTO(I6, F) = I3", 500, 310, { hidden: true }),
        code("n4", "GOTO(I, X) = closure({ A → α X • β })", 500, 430, { hidden: true }), label("n4l", "for every A → α • X β in I", 500, 490, { hidden: true })),
      [
        R("Moving the dot past one symbol X and then taking the closure is called **GOTO**. We write our three moves as GOTO(I0, E) = I1, GOTO(I1, +) = I6 and GOTO(I6, F) = I3.", [appear("n1", "n2", "n3")]),
        R("In symbols, GOTO(I, X) is the closure of every `A → α X • β` whose `A → α • X β` is in I. Read α as 'whatever comes before' and β as 'whatever comes after'.", [appear("n4", "n4l")]),
        R("If no item in I has the dot before X, GOTO(I, X) is empty: there is no arrow on X from that state."),
      ], { legacyStep: 12, source: `${L13} p. 12 (definition)` }),

    S("c04-watch", "watchout", "Watch out: compare the whole set",
      st(code("v1", "E → T •", 300, 200), code("v2", "T → T • * F", 300, 260), label("vl", "GOTO(I4, T)", 300, 140),
        box("v-I2", "the same two items as I2", 720, 230, { w: 320, tone: "reason", hidden: true }),
        text("v-x", "a new I12 would be wrong", 720, 340, { tone: "trap", hidden: true })),
      [
        R("I4, reached from I0 on `(`, holds `F → ( • E )` plus its closure. The closure includes `E → • T` and `T → • T * F`. On T, those give `E → T •` and `T → T • * F`.", [mark("v1", "v2")]),
        R("!!Before giving a new number, compare the whole set with every state you have.!! These two items are exactly I2, so the arrow from I4 on T goes back to I2.", [unmark("v1", "v2"), appear("v-I2", "v-x")]),
      ], { legacyStep: 13, source: `${L13} p. 19` }),

    S("c04-check", "check", "Check: one GOTO",
      st(label("c-l", "I2", 500, 160), code("c1", "E → T •", 500, 220), code("c2", "T → T • * F", 500, 280)),
      [R("I2 holds these two items. Read `*` from I2.")],
      {
        legacyStep: 12,
        check: {
          prompt: "What is GOTO(I2, *)?",
          options: ["{ `T → T * • F`, `F → • ( E )`, `F → • id` }", "{ `T → T * • F` }", "{ `E → T •`, `T → T * • F` }"],
          answer: 0,
          why: "Only `T → T • * F` has the dot before `*`. Moving it gives `T → T * • F`. Now the dot stands before F, so the closure adds `F → • ( E )` and `F → • id`. `E → T •` stays behind, because its dot is not before `*`. This set is I7.",
          wrong: {
            "1": "That is only the moved item. GOTO always takes the closure next, and the dot now stands before F.",
            "2": "`E → T •` has no `*` after its dot, so it does not move along.",
          },
        },
      }),

    S("c04-exam", "exam", "Exam line: GOTO",
      st(code("x", "goto(I, X) = closure({ A → αX•β | A → α•Xβ ∈ I })", 500, 260)),
      [
        R("[[Write GOTO in the lecture's form: goto(I, X) = closure({ A → αX•β | A → α•Xβ ∈ I }).]] Each GOTO you compute becomes one arrow in the automaton."),
        R("When building sets by hand, write the moved items first, then their closure, then check whether the whole set already exists."),
      ], { legacyStep: 16, source: `${L13} p. 12` }),
  ]);

// =====================================================================
// C5 · The canonical LR(0) collection (automaton stage)
// =====================================================================
const EXPR_LAYOUT = { I0: [130, 300], I1: [280, 60], I2: [280, 240], I3: [240, 540], I4: [340, 400], I5: [720, 100], I6: [440, 520], I7: [820, 380], I8: [720, 560], I9: [640, 240], I10: [940, 80], I11: [920, 540] };
const lr0Machine = (coll, layout, name = (i) => "I" + i) => ({
  states: coll.states.map((_, i) => name(i)),
  start: name(0),
  accept: [],
  edges: coll.edges.map((e) => [name(e.from), prime(e.symbol), name(e.to)]),
  layout,
});
const exprM = lr0Machine(A.expr.lr0, EXPR_LAYOUT);
const eid = (a, b) => `I${a}->I${b}`;
const edgesFrom = (coll, s, name = (i) => "I" + i) => [...new Set(coll.edges.filter((e) => e.from === s).map((e) => `${name(e.from)}->${name(e.to)}`))];
const allHidden = (m) => [...m.states.filter((s) => s !== m.start), ...new Set(m.edges.map(([f, , t]) => `${f}->${t}`))];
const ex = (s) => edgesFrom(A.expr.lr0, s);
C("c05", "The canonical LR(0) collection",
  "Repeat GOTO from every state on every symbol after a dot; a new set gets the next number, an old set just gets an arrow.",
  [
    S("c05-why", "why", "Every state, every arrow",
      st(box("w0", "I0", 200, 280, { w: 110 }), box("w1", "I1", 420, 180, { w: 110 }), box("w6", "I6", 640, 180, { w: 110 }), box("w3", "I3", 640, 380, { w: 110 }),
        text("wq", "… until nothing new", 860, 280, { w: 230, tone: "muted", hidden: true })),
      [
        R("We have three GOTO steps so far: I0 to I1 on E, I1 to I6 on `+`, and I6 back to I3 on F. Each one is an arrow between two sets.", [arrow("w0", "w1"), arrow("w1", "w6"), arrow("w6", "w3")]),
        R("Do GOTO from every set on every symbol that stands after a dot, until no new set appears. ++The result is the complete map the parser follows++, and it is exactly what the mid-sem papers print for you.", [appear("wq")]),
      ], { legacyStep: 14, source: `${L13} pp. 10, 12` }),

    S("c05-picture", "picture", "Picture: mapping a building door by door",
      st(box("p1", "room 0", 200, 300, { w: 160 }), box("p2", "new room → room 1", 560, 200, { w: 300, hidden: true }), box("p3", "known room → just a line", 560, 400, { w: 340, hidden: true })),
      [
        R("Imagine mapping an unknown building. From each room you try every door.", [mark("p1")]),
        R("A door that opens into a room you have never seen gives that room the next number. A door into a room you already know gets only a line on the map. ++You stop when every door of every room is tried.++", [unmark("p1"), appear("p2", "p3"), arrow("p1", "p2"), arrow("p1", "p3")], "Har darwaza kholo, naya kamra = naya number."),
      ], { legacyStep: 14, source: "Analogy for this block" }),

    S("c05-build1", "build", "I0 opens five doors",
      { kind: "automaton", ref: "expr-lr0", hidden: allHidden(exprM) },
      [
        R("Start with I0 alone. Its items have dots before E, T, F, `(` and `id`: five different symbols, so five arrows.", [mark("I0")]),
        R("Each arrow leads to a new set, numbered in that order: E to I1, T to I2, F to I3, `(` to I4 and `id` to I5.", [unmark("I0"), appear("I1", "I2", "I3", "I4", "I5"), appear(ex(0))]),
        R("I1 has a dot before `+`, giving the new I6. I2 has a dot before `*`, giving the new I7. I3 and I5 are complete items only: no doors.", [appear("I6", "I7"), appear(ex(1), ex(2))]),
      ], { legacyStep: 14, source: `${L13} p. 19` }),

    S("c05-build2", "build", "Old rooms get only an arrow",
      { kind: "automaton", ref: "expr-lr0", hidden: ["I8", "I9", "I10", "I11", ...ex(4), ...ex(6), ...ex(7), ...ex(8), ...ex(9)] },
      [
        R("I4 on E gives the new I8. ==Its other arrows reach old sets==: T to I2, F to I3, `(` back to I4 itself, and `id` to I5.", [appear("I8"), appear(ex(4)), mark("I4")]),
        R("I6 on T gives the new I9, and I7 on F gives the new I10. Their `(` and `id` arrows reach I4 and I5; I6 on F reaches I3.", [unmark("I4"), appear("I9", "I10"), appear(ex(6), ex(7))]),
        R("I8 on `)` gives the new I11; I8 on `+` returns to I6, I9 on `*` to I7.", [appear("I11"), appear(ex(8), ex(9))]),
        R("++Twelve states, I0 to I11, and 22 arrows.++ Reading T, `*`, F walks I0 → I2 → I7 → I10.", [trace("I0", eid(0, 2), eid(2, 7), eid(7, 10))]),
      ], { legacyStep: 14, source: `${L13} p. 19 (the expression grammar's automaton)` }),

    S("c05-name", "name", "Name it: canonical LR(0) collection, LR(0) automaton",
      st(A.expr.lr0.states.map((s, i) => label("set" + i, `I${i}: ` + s.items.map((it) => itemText(A.expr.lr0.P, it)).join(", "), 500, 34 + i * 44, { w: 960, tone: "ink" }))),
      [
        R("The full list of sets, I0 to I11, is the **canonical LR(0) collection**. Here are all twelve, each written as one line."),
        R("Drawn as circles with labelled arrows, the same collection is the **LR(0) automaton**. Both mid-sems printed such an automaton and asked you to fill the table from it.", [mark("set2")]),
        R("Read a line like a state's ID card: I2 holds `E → T •` and `T → T • * F`. A complete item means reduce; a dot before a symbol means an arrow on that symbol.", [], "Collection = saare states ki list."),
      ], { legacyStep: 14, source: `${L13} p. 19` }),

    S("c05-watch", "watchout", "Watch out: closure items have arrows too",
      st(label("wl", "I4", 300, 70, { tone: "muted" }),
        A.expr.lr0.states[4].items.map((it, k) => code("w4-" + k, itemText(A.expr.lr0.P, it), 300, 120 + 62 * k, { w: 260 })),
        text("wt", "T arrow comes from E → • T", 740, 250, { tone: "trap", hidden: true }),
        text("wt2", "not only from the first item", 740, 300, { tone: "trap", hidden: true })),
      [
        R("!!It is easy to look only at the first item of a set.!! I4 starts with `F → ( • E )`, which gives only the E arrow.", [mark("w4-0")]),
        R("But the closure items need arrows too. `E → • T` and `T → • T * F` give the T arrow, `T → • F` gives F, and the two F items give `(` and `id`. ++Check every item for the symbol after its dot.++", [unmark("w4-0"), mark("w4-2", "w4-3"), appear("wt", "wt2")]),
      ], { legacyStep: 14, source: `${L13} p. 19` }),

    S("c05-check", "check", "Check: read the map",
      st(label("l6", "I6", 300, 70, { tone: "muted" }), st6.map((t, k) => code("q6-" + k, t, 300, 130 + 62 * k, { w: 260 })),
        label("l3", "I3", 720, 200, { tone: "muted" }), code("q3", "T → F •", 720, 260)),
      [R("Here are I6 and I3 again. Follow the arrow on F out of I6.")],
      {
        legacyStep: 13,
        check: {
          prompt: "From I6, where does the arrow on F go?",
          options: ["To I3", "To I10", "To a new state I12"],
          answer: 0,
          why: "In I6 only `T → • F` has the dot before F. Moving it gives `T → F •`, and the closure adds nothing. That set is exactly I3, found earlier from I0, so the arrow goes to I3. I10 holds `T → T * F •`, which is a different item.",
          wrong: {
            "1": "I10 is `{ T → T * F • }`. The F arrow from I6 gives `T → F •`, a different item.",
            "2": "A new number is only for a set never seen before. `{ T → F • }` is already I3.",
          },
        },
      }),

    S("c05-exam", "exam", "Exam line: read or draw the automaton",
      st(text("x1", "Mid-Sem A: LR(1) automaton printed", 500, 220), text("x2", "Re-Mid B: LR(0) automaton printed", 500, 290), text("x3", "Lecture exercises: build it yourself", 500, 360)),
      [
        R("[[Both mid-sems printed the automaton; you must read every arrow and every complete item from it.]] If the end-sem asks you to draw it, number states in the order you find them."),
        R("Draw each state as a box of items, labelled I0, I1 and so on, with one labelled arrow per GOTO. Keep the arrows back to old states too: the table needs them."),
      ], { legacyStep: 16, source: "Mid-Sem Set A p. 2; Re-Mid Set B p. 2; " + L13 + " pp. 30, 37" }),
  ]);


// =====================================================================
// C6 · The SLR table (12-row grid)
// =====================================================================
const XCOLS = ["id", "+", "*", "(", ")", "$", "E", "T", "F"];
const XROWS = range(0, 11);
const XCELLS = tableCells(A.expr, A.expr.slr, XCOLS);
const xg = (filled, o = {}) => grid("x", XCOLS, XROWS, { split: 6, filled, ...o });
const pickCells = (all, pred) => Object.fromEntries(Object.entries(all).filter(([k, v]) => pred(Number(k.split(":")[0]), k.split(":")[1], v)));
const toSets = (p, cells) => Object.entries(cells).map(([k, v]) => [cid(p, ...k.split(":")), v]);
const isShift = (v) => /^s/.test(v), isRed = (v) => /^r/.test(v), isNum = (v) => /^\d+$/.test(v);
const X_SHIFTS = pickCells(XCELLS, (r, c, v) => isShift(v));
const X_GOTO = pickCells(XCELLS, (r, c, v) => isNum(v));
const X_ACC = pickCells(XCELLS, (r, c, v) => v === "acc");
const X_RED = pickCells(XCELLS, (r, c, v) => isRed(v));
const rowsOf = (cells, rows) => pickCells(cells, (r) => rows.includes(r));
const FOLLOW = (an, nt) => `FOLLOW(${nt}) = { ${[...an.ff.follow[nt]].sort((a, b) => "+*()id=$".indexOf(a) - "+*()id=$".indexOf(b)).join(", ")} }`;
const PX_ = 820; // right panel centre
C("c06", "The SLR table: one lookup per move",
  "SLR(1) table: terminal arrows give sN, non-terminal arrows give GOTO numbers, S′ → S• gives acc, A → α• gives rN under FOLLOW(A).",
  [
    S("c06-why", "why", "The parser needs one fast lookup",
      st(box("q1", "top of the stack: state 2", 290, 220, { w: 340 }), box("q2", "next token: +", 700, 220, { w: 240 }),
        box("q3", "push, or replace by which rule?", 500, 380, { w: 400, tone: "look", hidden: true })),
      [
        R("The map of states says where each symbol leads. But while parsing, the program has only two facts: the state on top of the stack and the next token.", [mark("q1", "q2")]),
        R("From those two facts alone it must decide: shift, or reduce by which rule? ++So we turn the map into a table with one cell for every pair.++ Each cell holds the answer.", [unmark("q1", "q2"), appear("q3"), arrow("q1", "q3"), arrow("q2", "q3")]),
      ], { legacyStep: 17, source: `${L13} p. 13` }),

    S("c06-build1", "build", "Pass 1: terminal arrows give shifts",
      st(xg({}), text("pn1", "arrow I0 → I5 on id", PX_, 200, { w: 300, hidden: true }), text("pn2", "row 0, column id: s5", PX_, 260, { w: 330, tone: "look", hidden: true })),
      (() => {
        const f = filler();
        return [
          R("One row per state; one column per terminal, plus `$`, then per non-terminal. ==Rule one: an arrow on a terminal gives a shift.== I0 goes to I5 on `id`, so row 0, column `id` gets `s5`: shift, go to state 5.", [appear("pn1", "pn2"), f(toSets("x", { "0:id": "s5" }))]),
          R("I0 on `(` gives `s4`. I1 on `+` gives `s6`, and I2 on `*` gives `s7`.", [hide("pn1", "pn2"), f(toSets("x", { "0:(": "s4", "1:+": "s6", "2:*": "s7" }))]),
          R("I4, I6 and I7 all hold `F → • ( E )` and `F → • id`. So each of those rows gets `s4` under `(` and `s5` under `id`.", [f(toSets("x", rowsOf(X_SHIFTS, [4, 6, 7])))]),
          R("Last: I8 gives `s6` under `+` and `s11` under `)`. I9 gives `s7` under `*`.", [f(toSets("x", rowsOf(X_SHIFTS, [8, 9])))]),
        ];
      })(), { legacyStep: 18, source: `${L13} p. 13 rule 2(a), p. 20` }),

    S("c06-build2", "build", "Pass 2 and 3: GOTO numbers and acc",
      st(xg(X_SHIFTS)),
      (() => {
        const f = filler();
        return [
          R("Arrows on non-terminals go in the right-hand columns as plain numbers, with no letter. From I0: E to 1, T to 2, F to 3.", [f(toSets("x", rowsOf(X_GOTO, [0])))]),
          R("From I4: E to 8, T to 2, F to 3. From I6: T to 9, F to 3. From I7: F to 10.", [f(toSets("x", rowsOf(X_GOTO, [4, 6, 7])))]),
          R("I1 holds `E′ → E •`, the finished augmented rule. ++The whole input has become one E++, so put `acc` in row 1 under `$`.", [f(toSets("x", X_ACC))]),
        ];
      })(), { legacyStep: 20, source: `${L13} p. 13 rules 2(c) and 3` }),

    S("c06-build3", "build", "Pass 4: complete items reduce under FOLLOW",
      st(xg({ ...X_SHIFTS, ...X_GOTO, ...X_ACC }),
        text("fe", FOLLOW(A.expr, "E"), PX_, 160, { w: 330 }), text("ft", FOLLOW(A.expr, "T"), PX_, 210, { w: 330 }), text("ff", FOLLOW(A.expr, "F"), PX_, 260, { w: 330 }),
        code("pi", "I3: T → F •", PX_, 360, { w: 330 })),
      (() => {
        const f = filler();
        return [
          R("Last, complete items. I3 holds `T → F •`, rule (4). Write `r4` under ==every token in FOLLOW(T)==: `+`, `*`, `)` and `$`. ++Making T only helps if the next token can follow a T.++", [mark("ft"), f(toSets("x", rowsOf(X_RED, [3])))]),
          R("In the same way, I5 `F → id •` gives `r6`, I10 gives `r3`, and I11 gives `r5`, each under FOLLOW of its left side.", [unmark("ft"), set("pi", "I5: F → id •"), f(toSets("x", rowsOf(X_RED, [5, 10, 11])))]),
          R("I2 holds `E → T •`, rule (2). FOLLOW(E) is `+`, `)` and `$`, so `r2` goes there. ++`*` is not in FOLLOW(E), so `s7` stays alone under `*`.++", [mark("fe"), set("pi", "I2: E → T •"), f(toSets("x", rowsOf(X_RED, [2])))]),
          R("I9 holds `E → E + T •`, rule (1): `r1` under `+`, `)` and `$`. Empty cells stay blank.", [set("pi", "I9: E → E + T •"), f(toSets("x", rowsOf(X_RED, [9])))]),
        ];
      })(), { legacyStep: 19, source: `${L13} p. 13 rule 2(b), p. 20` }),

    S("c06-name", "name", "Name it: LR parsing table, ACTION, SLR(1)",
      st(xg(XCELLS), text("k1", "sN: shift, go to state N", PX_, 200, { w: 330, hidden: true }), text("k2", "rN: reduce by rule (N)", PX_, 250, { w: 330, hidden: true }),
        text("k3", "acc: accept", PX_, 300, { w: 330, hidden: true }), text("k4", "blank: syntax error", PX_, 350, { w: 330, hidden: true })),
      [
        R("This grid is an **LR parsing table**. The terminal columns form its **ACTION** part. The non-terminal columns form its GOTO part: the GOTO arrows on non-terminals.", [set("x-ga", "ACTION"), set("x-gb", "GOTO")]),
        R("In ACTION, `sN` means shift and go to state N. `rN` means reduce by rule number N. `acc` means accept, and a blank cell means a syntax error.", [appear("k1", "k2", "k3", "k4")]),
        R("Placing the reduces under FOLLOW sets is the **SLR(1)** method: Simple LR, where the 1 means it peeks at one next token.", [], "s ke baad state, r ke baad rule number."),
      ], { legacyStep: 17, source: `${L13} pp. 13, 20` }),

    S("c06-watch", "watchout", "Watch out: s counts states, r counts rules",
      st(code("w-s", "s2 = shift, then go to state 2", 500, 160), code("w-r", "r2 = reduce by rule (2) E → T", 500, 260, { hidden: true }),
        code("w-x", "r2 = go to state 2", 500, 380, { tone: "trap", hidden: true }), code("w-g", "GOTO cell: just 2", 500, 490, { hidden: true })),
      [
        R("The same digit means two different things. In `s2` the 2 is a state number: go to state 2.", [mark("w-s")]),
        R("In `r2` the 2 is a rule number: reduce by rule (2), `E → T`. !!Reading `r2` as 'go to state 2' wrecks the whole trace.!!", [unmark("w-s"), appear("w-r", "w-x")]),
        R("GOTO cells hold a bare state number with no letter. ++Number the rules exactly as the paper prints them++, because every `rN` points at that list.", [appear("w-g")]),
      ], { legacyStep: 21, source: "Block 06 notes, exam tip on sN and rN" }),

    S("c06-try", "try", "Try it: the FOLLOW sets behind the reduces",
      st(code("t1", "E → E + T | T", 500, 200), code("t2", "T → T * F | F", 500, 270), code("t3", "F → ( E ) | id", 500, 340)),
      [R("Open the FIRST and FOLLOW view of the expression grammar. Find FOLLOW(T) and check that it matches the four `r4` cells in row 3.")],
      { legacyStep: 19, widget: { kind: "grammar", ref: "expr", tab: "ff" } }),

    S("c06-check", "check", "Check: one cell of row 9",
      st(label("l9", "I9", 300, 150, { tone: "muted" }), code("c9a", "E → E + T •", 300, 210), code("c9b", "T → T • * F", 300, 270),
        text("cf", FOLLOW(A.expr, "E"), 720, 240, { w: 330 }), text("crule", "rule (1): E → E + T", 720, 300, { w: 330 })),
      [R("Here are I9's two items and FOLLOW(E). Fill one cell.")],
      {
        legacyStep: 21,
        check: {
          prompt: "What goes in ACTION[9, `)`]?",
          options: ["r1", "s7", "r9"],
          answer: 0,
          why: "`E → E + T •` is complete and is rule (1), so `r1` goes under every token in FOLLOW(E), and `)` is one of them. `s7` belongs under `*` only, because that is the only arrow out of I9. `r9` mixes in the state number: an r is always followed by a rule number.",
          wrong: {
            "1": "`s7` comes from the arrow on `*`, so it goes under `*`, not under `)`.",
            "2": "9 is the state, not the rule. The complete item is rule (1), so the entry is r1.",
          },
        },
      }),

    S("c06-exam", "exam", "Exam line: four passes",
      st(text("e1", "1. shifts from terminal arrows", 500, 160), text("e2", "2. GOTO numbers from non-terminal arrows", 500, 220), text("e3", "3. acc where S′ → S • sits, under $", 500, 280), text("e4", "4. rN under FOLLOW of the rule's left side", 500, 340)),
      [
        R("[[An SLR table question: fill the rows in four passes, then check that no cell holds two entries.]] Re-Mid Set B Q1 gave 10 marks for this."),
        R("Write every cell as the lecture does: `s5`, `r6`, `acc`, a bare number in GOTO, and leave errors blank."),
      ], { legacyStep: 21, source: `${L13} pp. 13, 20; Re-Mid Set B p. 2` }),
  ]);

// =====================================================================
// C7 · The SLR trace of id * id + id
// =====================================================================
const run = srModel(A.expr, A.expr.lr0, A.expr.slr, "id * id + id", { withStates: true, sx0: 60, pitch: 68, y: 110, ix0: 600, ipitch: 66 });
const TRY = (i) => 320 + 44 * i;
const traceRowEls = (from, to) => range(from, to - 1).flatMap((k, i) => {
  const row = run.steps[k].row;
  return [
    text(`tr${k}s`, row.stack, 210, TRY(i), { w: 330, hidden: true }),
    text(`tr${k}i`, row.input, 520, TRY(i), { w: 220, hidden: true }),
    text(`tr${k}a`, actionWords(row), 800, TRY(i), { w: 330, hidden: true }),
  ];
});
const c7Stage = (from, to) => st(
  label("stk-lbl", "stack · top on the right →", 230, 50), label("in-lbl", "input", 760, 50),
  srElements(run, from, to),
  code("look", " ", 500, 205, { w: 460, tone: "look" }),
  label("th-s", "Stack", 210, 275), label("th-i", "Input", 520, 275), label("th-a", "Action", 800, 275),
  traceRowEls(from, to),
);
const c7Move = (k, txt, hing) => R(txt, [...run.steps[k].moves, set("look", lookupWords(run.steps[k].row)), appear(`tr${k}s`, `tr${k}i`, `tr${k}a`)], hing);
C("c07", "Run the table: the SLR trace",
  "Trace: read ACTION[top state, next token]; shift pushes token and state; reduce pops the right side, then pushes the left side and GOTO[uncovered state, left side].",
  [
    S("c07-why", "why", "Let the table drive the parser",
      st(code("w1", "id * id + id", 500, 180), text("w2", "the instructor's own example", 500, 250, { tone: "muted" }),
        text("w3", "one lookup per row, until acc", 500, 360, { tone: "reason", hidden: true })),
      [
        R("Now the table can do the choosing that we did by eye in the first part. We run it on `id * id + id`, the string the instructor traces in her lecture.", [mark("w1")]),
        R("The stack now holds state numbers between the symbols, starting with state 0. ++Each row is one lookup: ACTION of the top state and the next token.++ We stop at `acc`.", [appear("w3")]),
      ], { legacyStep: 22, source: `${L13} p. 20` }),

    S("c07-build1", "build", "Rows 1 to 5",
      c7Stage(0, 5),
      [
        c7Move(0, "Top state 0, next token `id`: ACTION[0, id] = `s5`. Push `id`, then state 5."),
        c7Move(1, "ACTION[5, *] = `r6`, rule `F → id`. Pop `id` and its 5, uncovering state 0. Push F and GOTO[0, F] = 3. The input does not move."),
        c7Move(2, "ACTION[3, *] = `r4`, rule `T → F`. Pop `F 3`, push T and GOTO[0, T] = 2."),
        c7Move(3, "ACTION[2, *] = `s7`. ++Row 2 shifts on `*`++, so T is not turned into E yet."),
        c7Move(4, "ACTION[7, id] = `s5`. Push `id 5`."),
      ], { legacyStep: 22, source: `${L13} p. 20 rows (1)–(5)` }),

    S("c07-build2", "build", "Rows 6 to 10",
      c7Stage(5, 10),
      [
        c7Move(5, "ACTION[5, +] = `r6`. Pop `id 5`, uncovering state 7. GOTO[7, F] = 10."),
        c7Move(6, "ACTION[10, +] = `r3`, rule `T → T * F`. ==Three symbols, so six entries come off==, back to state 0. GOTO[0, T] = 2."),
        c7Move(7, "Now `+` is next, and ACTION[2, +] = `r2`: T becomes E. GOTO[0, E] = 1."),
        c7Move(8, "ACTION[1, +] = `s6`. Push `+ 6`."),
        c7Move(9, "ACTION[6, id] = `s5`. Push `id 5`."),
      ], { legacyStep: 25, source: `${L13} p. 20 rows (6)–(10)` }),

    S("c07-build3", "build", "Rows 11 to 14: accept",
      c7Stage(10, 14),
      [
        c7Move(10, "ACTION[5, $] = `r6`. F replaces `id`, and GOTO[6, F] = 3."),
        c7Move(11, "ACTION[3, $] = `r4`. T replaces F, and GOTO[6, T] = 9."),
        c7Move(12, "ACTION[9, $] = `r1`, rule `E → E + T`. Pop six entries back to state 0, then push E and GOTO[0, E] = 1."),
        R("ACTION[1, $] = `acc`. ++The stack is `0 E 1` and only `$` is left++, so the parser accepts. These 14 rows match the lecture's trace row for row.", [set("look", lookupWords(run.steps[13].row)), appear("tr13s", "tr13i", "tr13a"), mark(run.steps[13].present.slice(1))], "Har row = ek lookup."),
      ], { legacyStep: 26, source: `${L13} p. 20 rows (11)–(14)` }),

    S("c07-name", "name", "Name it: configuration",
      st(code("cf", "( 0 T 2 * 7 ,  id + id $ )", 500, 180), label("cf-l1", "stack, top on the right", 330, 250, { hidden: true }), label("cf-l2", "input not yet read", 720, 250, { hidden: true }),
        text("lay1", "one column:  0 T 2 * 7", 500, 380, { w: 420, hidden: true }), text("lay2", "two columns:  0 2 7  |  T *", 500, 440, { w: 420, hidden: true })),
      [
        R("The stack together with the input not yet read is a **configuration**. Each row of a trace is one configuration plus the move made from it.", [appear("cf-l1", "cf-l2")]),
        R("The instructor writes the stack in two ways. One column mixes states and symbols, `0 T 2 * 7`, so a reduce pops two entries per symbol.", [appear("lay1")]),
        R("Her other layout keeps only states in the stack column, `0 2 7`, and the symbols `T *` in their own column. ++Then a reduce pops one state per symbol.++ Both are correct; keep one layout per answer.", [appear("lay2")]),
      ], { legacyStep: 7, source: `${L13} pp. 5, 17, 20` }),

    S("c07-watch", "watchout", "Watch out: an ε-rule pops nothing",
      st(text("pg", "S → ( S ) S | ε    rule (2): S → ε", 500, 70, { w: 480, tone: "muted" }),
        chip("p0", "0", 120, 170, { w: 60, tone: "muted" }), chip("p1", "(", 190, 170, { w: 60 }), chip("p2", "2", 260, 170, { w: 60, tone: "muted" }),
        chip("pS", "S", 330, 170, { w: 60, hidden: true }), chip("p3", "3", 400, 170, { w: 60, tone: "muted", hidden: true }),
        chip("pin1", ")", 700, 170, { w: 60 }), chip("pin2", "$", 770, 170, { w: 60 }),
        code("pl", "ACTION[2, )] = r2", 500, 300, { w: 420, tone: "look" }),
        text("pw", "popped: nothing · input: unchanged", 500, 400, { w: 460, tone: "reason", hidden: true })),
      [
        R("Take the instructor's grammar `S → ( S ) S | ε` on the input `( )`. After shifting `(`, the stack is `0 ( 2` and the next token is `)`. ACTION[2, )] = `r2`, which is `S → ε`.", [mark("pl")]),
        R("!!Its right side is empty, so nothing is popped.!! State 2 stays on top, and we push S with GOTO[2, S] = 3. ++The input does not move.++", [unmark("pl"), appear("pS", "p3", "pw")]),
      ], { legacyStep: 23, source: `${L13} p. 17 (trace of ( ), step 2)` }),

    S("c07-check", "check", "Check: the stack after a reduce",
      st(label("cl", "stack · top on the right", 300, 120), code("cs", "0 T 2 * 7 F 10", 300, 180), label("ci", "input", 750, 120), code("cin", "+ id $", 750, 180),
        text("cr", "ACTION[10, +] = r3 : T → T * F", 500, 300, { w: 420 }), text("cg", "GOTO[0, T] = 2", 500, 360, { w: 420 })),
      [R("This is row 7 of the trace. Work out the stack after the move.")],
      {
        legacyStep: 25,
        check: {
          prompt: "After the reduce by `T → T * F`, what is the stack?",
          options: ["`0 T 2`", "`0 T 2 * 7 T 2`", "`0 E 1`"],
          answer: 0,
          why: "`T → T * F` has three symbols on its right side, so `T 2 * 7 F 10` comes off: three symbols and their three states. That uncovers state 0. Then push T and GOTO[0, T] = 2, giving `0 T 2`. The input `+ id $` does not move.",
          wrong: {
            "1": "That pops only F and its state. A reduce removes the whole right side: T, `*` and F, each with its state.",
            "2": "The rule used is `T → T * F`, so a T is pushed, not an E. T becomes E only on the next row.",
          },
        },
      }),

    S("c07-exam", "exam", "Exam line: a trace from the table",
      st(text("e1", "Stack | Input | Action", 500, 200, { w: 420 }), text("e2", "0 | id * id + id $ | shift 5", 500, 270, { w: 420 }), text("e3", "…  until  0 E 1 | $ | accept", 500, 340, { w: 420 })),
      [
        R("[[A trace question gives the table and one string: write Stack | Input | Action rows, stack top on the right, until accept or a blank cell.]]"),
        R("For each reduce, show the GOTO you used, as in GOTO[0, T] = 2. The lecture leaves `ccdcd` as a trace exercise for the next table."),
      ], { legacyStep: 27, source: `${L13} pp. 17, 20, 30` }),
  ]);

// =====================================================================
// C8 · Conflicts, and L = R
// =====================================================================
const LR_RULES = ["S → L = R", "S → R", "L → * R", "L → id", "R → L"];
const lrI2 = A.lr.lr0.states[2].items.map((it) => itemText(A.lr.lr0.P, it));
const mA_lr0 = A.midA.lr0;
const mA_AA = mA_lr0.states.findIndex((s) => s.items.length === 2 && s.items.every((it) => mA_lr0.P[it.p].rhs.join(" ") === "A"));
const mAItems = mA_lr0.states[mA_AA].items.map((it) => itemText(mA_lr0.P, it));
C("c08", "Conflicts, and where SLR fails",
  "A cell with two entries is a conflict: shift-reduce (sN and rM) or reduce-reduce (rM and rN); then the grammar is not SLR(1).",
  [
    S("c08-why", "why", "What if a cell needs two answers?",
      st(code("w1", "s6", 420, 240, { w: 100 }), code("w2", "r5", 580, 240, { w: 100 }), label("wl", "one cell, two instructions", 500, 320, { tone: "trap" })),
      [
        R("So far every cell got at most one entry. But the passes never promised that. Two different passes could write into the same cell.", [mark("w1", "w2")]),
        R("Then the parser, looking at that cell, has two instructions and no way to choose. ++A table is only usable if every cell holds at most one entry.++ Let us meet a grammar where this goes wrong.", [unmark("w1", "w2")]),
      ], { legacyStep: 33, source: `${L13} p. 21` }),

    S("c08-build1", "build", "L = R: shift and reduce in one cell",
      st(rulesList("lg", LR_RULES, 130, 100, 50, { w: 200 }),
        label("i2l", "I2", 500, 90, { tone: "muted" }), code("i2a", lrI2[0], 500, 150, { w: 250 }), code("i2b", lrI2[1], 500, 210, { w: 250 }),
        text("fr1", "S ⇒ L = R ⇒ * R = R", 500, 330, { w: 330, hidden: true }), text("fr2", FOLLOW(A.lr, "R"), 500, 390, { w: 330, hidden: true }),
        label("cl", "cell [2, =]", 830, 160), code("cell", " ", 830, 230, { w: 220 })),
      [
        R("The instructor's grammar for assignments like `*p = q`: L is a place to store into, R a value. I2, reached on L, holds two items.", [mark("i2a", "i2b")]),
        R("`S → L • = R` has the dot before `=`, and I2 goes to I6 on `=`. So cell [2, =] gets `s6`.", [unmark("i2a", "i2b"), set("cell", "s6")]),
        R("`R → L •` is complete, rule (5), so it reduces under FOLLOW(R). `S ⇒ L = R ⇒ * R = R` puts ==an R right before `=`==, so `=` is in FOLLOW(R).", [appear("fr1", "fr2"), mark("lg5")]),
        R("So [2, =] must also hold `r5`. !!Two entries in one cell!!: push the `=`, or turn L into R? The table cannot say.", [unmark("lg5"), set("cell", "s6 / r5"), mark("cell")]),
      ], { legacyStep: 33, source: `${L13} p. 22` }),

    S("c08-build2", "build", "Two reduces in one cell",
      st(text("mg", "Mid-Sem A:  (6) E → A    (7) F → A", 500, 80, { w: 480 }),
        label("ml", "one state of its item sets", 500, 150, { tone: "muted" }), code("ma", mAItems[0], 380, 210, { w: 200 }), code("mb", mAItems[1], 620, 210, { w: 200 }),
        text("mf1", FOLLOW(A.midA, "E"), 300, 320, { w: 280, hidden: true }), text("mf2", FOLLOW(A.midA, "F"), 700, 320, { w: 280, hidden: true }),
        label("c1l", "cell under 1", 380, 420), code("c1", " ", 380, 480, { w: 200 }), label("c2l", "cell under 2", 620, 420), code("c2", " ", 620, 480, { w: 200 })),
      [
        R("Mid-Sem A's grammar has two rules with the same right side: `E → A` and `F → A`. One of its sets holds both, complete: `E → A •` and `F → A •`.", [mark("ma", "mb")]),
        R("The plain FOLLOW method reduces `E → A`, rule (6), under FOLLOW(E), and `F → A`, rule (7), under FOLLOW(F). Both sets are { 1, 2 }.", [unmark("ma", "mb"), appear("mf1", "mf2")]),
        R("So the cell under 1 holds `r6` and `r7`, and so does the cell under 2. !!Two different reduces in one cell.!! That is why the paper did not ask for this table.", [set("c1", "r6 / r7"), set("c2", "r6 / r7"), mark("c1", "c2")]),
      ], { legacyStep: 47, source: "Mid-Sem Set A p. 1 grammar; block 06 notes, Example 6" }),

    S("c08-name", "name", "Name it: conflict, shift-reduce, reduce-reduce",
      st(code("n1", "s6 / r5", 300, 220, { w: 220 }), code("n2", "r6 / r7", 700, 220, { w: 220 }),
        label("n1l", "push or reduce?", 300, 290, { hidden: true }), label("n2l", "which rule?", 700, 290, { hidden: true }),
        text("n3", "a conflict anywhere: not SLR(1)", 500, 420, { w: 420, tone: "trap", hidden: true })),
      [
        R("A cell that would hold two entries is a **conflict**. The parser cannot decide."),
        R("A shift and a reduce together, like `s6 / r5`, is a **shift-reduce conflict**. Two different reduces, like `r6 / r7`, is a **reduce-reduce conflict**.", [appear("n1l", "n2l")]),
        R("If the SLR table of a grammar has any conflict, the grammar is not SLR(1). If no cell has two entries, it is SLR(1). That single test is the justification the papers ask for.", [appear("n3")], "Ek cell, do entries = conflict."),
      ], { legacyStep: 46, source: `${L13} pp. 21–22` }),

    S("c08-watch", "watchout", "Watch out: what is not a conflict",
      st(text("o1", "row 2:  s7 under *,  r2 under + ) $", 500, 160, { w: 480 }), text("o1v", "different cells: no conflict ✓", 500, 220, { w: 480, tone: "reason", hidden: true }),
        text("o2", "L = R grammar: not SLR(1)", 500, 340, { w: 480 }), text("o2v", "but not ambiguous either", 500, 400, { w: 480, tone: "trap", hidden: true })),
      [
        R("A shift and a reduce in the same row are fine when they sit in different columns. Row 2 of the expression table shifts on `*` and reduces on `+`, `)` and `$`. ++A conflict needs two entries in one cell.++", [appear("o1v")]),
        R("!!A conflict does not prove the grammar is ambiguous.!! The `L = R` grammar gives each string one parse tree. The lecture puts it this way: every SLR(1) grammar is unambiguous, but many unambiguous grammars are not SLR(1).", [appear("o2v")]),
      ], { legacyStep: 46, source: `${L13} p. 22` }),

    S("c08-try", "try", "Try it: why = is in FOLLOW(R)",
      st(LR_RULES.map((r, i) => code("tr" + i, `(${i + 1}) ${r}`, 500, 140 + 70 * i, { w: 300 }))),
      [R("Open the FIRST and FOLLOW view of the `L = R` grammar. Find `=` in FOLLOW(R), then delete the rule `S → R` and watch it change.")],
      { legacyStep: 33, widget: { kind: "grammar", ref: "lr", tab: "ff" } }),

    S("c08-check", "check", "Check: conflict or not?",
      st(label("cl", "one state", 300, 150, { tone: "muted" }), code("ca", "E → T •", 300, 210), code("cb", "T → T • * F", 300, 270),
        text("cf", FOLLOW(A.expr, "E"), 720, 240, { w: 330 })),
      [R("A state holds these two items. FOLLOW(E) is shown on the right.")],
      {
        legacyStep: 46,
        check: {
          prompt: "Does this state cause a conflict in the SLR table?",
          options: ["No: `*` is not in FOLLOW(E), so the entries land in different cells", "Yes, a shift-reduce conflict under `*`", "Yes, a reduce-reduce conflict"],
          answer: 0,
          why: "The shift comes from `T → T • * F` and lands under `*`. The reduce for `E → T •` lands under FOLLOW(E) = { +, ), $ }. `*` is not in that set, so no cell gets two entries. This is row 2 of the expression table. A reduce-reduce conflict would need two complete items.",
          wrong: {
            "1": "A shift-reduce conflict under `*` would need `*` in FOLLOW(E). It is not there, so r2 never lands under `*`.",
            "2": "Only one item here is complete, so there is only one reduce. A reduce-reduce conflict needs two.",
          },
        },
      }),

    S("c08-exam", "exam", "Exam line: the justification",
      st(text("j1", "Every ACTION cell holds at most one entry,", 500, 220, { w: 560 }), text("j2", "so there is no shift-reduce or reduce-reduce conflict:", 500, 280, { w: 660 }), text("j3", "the grammar is SLR(1).", 500, 340, { w: 560 })),
      [
        R("[[Justify from the table: every ACTION cell holds at most one entry, so there is no shift-reduce or reduce-reduce conflict, and the grammar is SLR(1).]]"),
        R("Name the state where a shift and a reduce share a row, and say why they do not collide: the reduce set does not contain the shifted token."),
      ], { legacyStep: 49, source: "Both mid-sem papers: 'justify from the table'; research/teacher-style.md §5" }),
  ]);

// =====================================================================
// C9 · Exam pattern 1: Re-Mid Set B (SLR), one blank
// =====================================================================
const BCOLS = ["i", "e", "u", "$", "S", "M", "O", "T"];
const BROWS = range(0, 11);
const BCELLS = tableCells(A.remidB, A.remidB.slr, BCOLS);
const B_GOTO = pickCells(BCELLS, (r, c, v) => isNum(v));
const B_SHIFT = pickCells(BCELLS, (r, c, v) => isShift(v));
const B_ACC = pickCells(BCELLS, (r, c, v) => v === "acc");
const B_RED = pickCells(BCELLS, (r, c, v) => isRed(v));
const B_RULES = ["S → M", "S → O", "M → i M e M", "M → u", "O → i T", "T → M e O", "T → S"];
const bPanel = () => [
  ...B_RULES.map((r, i) => text("br" + (i + 1), `(${i + 1}) ${r}`, 770, 80 + 40 * i, { w: 300 })),
  ...["S", "M", "O", "T"].map((nt, i) => text("bf" + nt, FOLLOW(A.remidB, nt), 770, 380 + 40 * i, { w: 300 })),
];
const bg = (filled, o = {}) => grid("b", BCOLS, BROWS, { split: 4, filled, x0: 40, pitchX: 56, groups: ["ACTION", "GOTO (given)"], ...o });
const REMIDB_LAYOUT = { I0: [130, 300], I1: [520, 60], I2: [440, 540], I3: [240, 560], I4: [440, 280], I5: [320, 80], I6: [620, 380], I7: [940, 560], I8: [620, 560], I9: [720, 180], I10: [840, 340], I11: [920, 100] };
const remidBM = lr0Machine(A.remidB.lr0, REMIDB_LAYOUT);
const B_ROW6 = rowsOf(BCELLS, [6]);
C("c09", "Exam pattern 1: Re-Mid B, an SLR table",
  "Re-Mid Set B Q1 (10 marks): from the printed LR(0) automaton and FOLLOW sets, fill ACTION and justify SLR(1).",
  [
    S("c09-why", "why", "What the Re-Mid paper gave you",
      st(text("g1", "printed: the grammar, numbered (1) to (7)", 500, 120, { w: 560 }), text("g2", "printed: FOLLOW of S, M, O, T", 500, 180, { w: 560 }),
        text("g3", "printed: the LR(0) automaton, I0 to I11", 500, 240, { w: 560 }), text("g4", "printed: the GOTO columns", 500, 300, { w: 560 }),
        text("g5", "you write: ACTION + one-line justification", 500, 400, { w: 560, tone: "look", hidden: true })),
      [
        R("Re-Mid Set B, Q1, 10 marks out of 15, in a 25-minute paper. It printed the grammar, the FOLLOW sets, the whole LR(0) automaton and even the GOTO columns.", [mark("g3")]),
        R("Only the ACTION part and the justification were left for you. That is exactly the four passes you just learned. ++We now do the real paper, with one row left for you.++", [unmark("g3"), appear("g5")]),
      ], { legacyStep: 28, source: "Re-Mid Set B pp. 1–3" }),

    S("c09-build1", "build", "Read the printed automaton",
      { kind: "automaton", ref: "remidB-lr0" },
      [
        R("The paper's short names: S is a statement, M a matched statement, O an open one, `i` means 'if (condition)', `e` is else, and `u` is any other statement.", [mark("I0")]),
        R("==I4 has an arrow to itself on `i`==: an if inside an if lands in the same state. That loop still gives a shift, `s4`, in row 4.", [unmark("I0"), mark("I4")]),
        R("I6 is the one state with both a complete item, `S → M •`, and an item with the dot before a terminal, `e`. ++That row is where the marks hide.++", [unmark("I4"), mark("I6")], "I6 pe dhyaan do."),
      ], { legacyStep: 29, source: "Re-Mid Set B p. 2 (the printed automaton)" }),

    S("c09-build2", "build", "Shifts and acc",
      st(bg(B_GOTO), bPanel()),
      (() => {
        const f = filler();
        return [
          R("The GOTO columns are printed, so start with shifts. I0 goes to I4 on `i` and to I5 on `u`: `s4` and `s5` in row 0.", [f(toSets("b", rowsOf(B_SHIFT, [0])))]),
          R("I4 and I9 also have dots before `i` and `u`, so they also get `s4` under `i` and `s5` under `u`. For I4, the `s4` is its own loop.", [f(toSets("b", rowsOf(B_SHIFT, [4, 9])))]),
          R("I1 holds `S′ → S •`: `acc` under `$`. Row 6's shift on `e` is left for you to do in the check.", [f(toSets("b", B_ACC))]),
        ];
      })(), { legacyStep: 29, source: "Re-Mid Set B p. 2" }),

    S("c09-build3", "build", "Reduces under the printed FOLLOW sets",
      st(bg({ ...B_GOTO, ...pickCells(B_SHIFT, (r) => r !== 6), ...B_ACC }), bPanel()),
      (() => {
        const f = filler();
        return [
          R("I2 holds `S → M •`, rule (1), and I3 holds `S → O •`, rule (2). FOLLOW(S) = { $ }, so `r1` and `r2` go under `$`.", [mark("bfS"), f(toSets("b", rowsOf(B_RED, [2, 3])))]),
          R("I5 holds `M → u •`, rule (4). ==FOLLOW(M) = { e, $ }==, so `r4` goes under both `e` and `$`.", [unmark("bfS"), mark("bfM"), f(toSets("b", rowsOf(B_RED, [5])))]),
          R("I7 `O → i T •` gives `r5`, I8 `T → S •` gives `r7`, and I11 `T → M e O •` gives `r6`. FOLLOW(O) and FOLLOW(T) are both { $ }.", [unmark("bfM"), f(toSets("b", rowsOf(B_RED, [7, 8, 11])))]),
          R("I10 holds `M → i M e M •`, rule (3): `r3` under `e` and `$`. Every row is done except row 6.", [f(toSets("b", rowsOf(B_RED, [10])))]),
        ];
      })(), { legacyStep: 30, source: "Re-Mid Set B p. 2; block 06 notes Example 3" }),

    S("c09-name", "name", "Name it: dangling else",
      st(code("de", "if c1 if c2 s1 else s2", 500, 140),
        text("de1", "else with the inner if", 300, 260, { w: 300, tone: "reason", hidden: true }), text("de2", "else with the outer if", 700, 260, { w: 300, tone: "trap", hidden: true }),
        text("de3", "matched M: every if has its else", 500, 400, { w: 480, hidden: true }), text("de4", "so e can follow an M, never a whole S", 500, 450, { w: 480, hidden: true })),
      [
        R("In `if c1 if c2 s1 else s2`, which if owns the else? With a careless grammar, both readings parse. This puzzle is the **dangling else**.", [appear("de1", "de2")]),
        R("The Re-Mid grammar removes it. A matched statement M has an else for every if; an open one, O, does not. ++An else can only come right after a matched M.++", [appear("de3", "de4")]),
        R("That is why FOLLOW(S) = { $ } has no `e` in it. Keep this in mind for the one row left blank."),
      ], { legacyStep: 31, source: "Re-Mid Set B p. 1 (the unambiguous if-else grammar); Lecture 10 p. 24" }),

    S("c09-check", "check", "Check: the blank row 6",
      st(label("l6", "I6", 300, 120, { tone: "muted" }),
        A.remidB.lr0.states[6].items.map((it, k) => code("q6-" + k, itemText(A.remidB.lr0.P, it), 300, 180 + 60 * k, { w: 260 })),
        text("qa", "arrow on e: I6 → I9", 740, 180, { w: 300 }), text("qf", FOLLOW(A.remidB, "S"), 740, 240, { w: 300 }), text("qr", "rule (1): S → M", 740, 300, { w: 300 })),
      [R("This is the row the Re-Mid answer turns on. Fill row 6 from these facts.")],
      {
        legacyStep: 31,
        check: {
          prompt: "What goes in row 6 of the ACTION part?",
          options: ["`s9` under e, and `r1` under $", "`s9` under e, and `r1` under both e and $", "`r1` under e and $, and nothing else"],
          answer: 0,
          why: "Two items have the dot before `e`, and I6 goes to I9 on `e`, so `s9` sits under `e`. `S → M •` is complete and is rule (1), so `r1` goes under FOLLOW(S) = { $ } only. Shift and reduce are in different cells, so there is no conflict.",
          wrong: {
            "1": "`e` is not in FOLLOW(S) = { $ }, so r1 never goes under e. Putting it there would invent a conflict.",
            "2": "The arrow on `e` from I6 to I9 is a shift, and every terminal arrow must appear as sN.",
          },
        },
      }),

    S("c09-exam", "exam", "Exam line: the Re-Mid answer",
      st(bg(BCELLS), text("j1", "Every ACTION cell holds", 800, 380, { w: 330 }), text("j2", "one entry at most; I6 has", 800, 420, { w: 330 }), text("j3", "s9 under e, r1 under $.", 800, 460, { w: 330 }), text("j4", "No conflict: SLR(1).", 800, 500, { w: 330, tone: "reason" })),
      [
        R("[[Re-Mid Set B Q1 answer: this ACTION part, plus: every cell has at most one entry; I6 shifts on e and reduces S → M only on FOLLOW(S) = { $ }; so the grammar is SLR(1).]]", [mark(cid("b", 6, "e"), cid("b", 6, "$"))]),
        R(`Count your entries before you finish: ${Object.keys(B_SHIFT).length} shifts, ${Object.keys(B_RED).length} reduces and one acc for this paper. A missing loop shift in row 4 is an easy slip.`),
      ], { legacyStep: 32, source: "Re-Mid Set B pp. 2–3; block 06 notes Example 3" }),
  ]);

// =====================================================================
// C10 · LR(1) items: a label on every item
// =====================================================================
const ccP = A.cc.lr1.P;
const ccI = (k) => lr1Lines(ccP, A.cc.lr1.states[k].items);
const CC_RULES = ["S → C C", "C → c C", "C → d"];
const CC_LAYOUT = { I0: [130, 300], I1: [580, 440], I2: [340, 180], I3: [500, 280], I4: [320, 440], I5: [780, 60], I6: [800, 240], I7: [600, 100], I8: [800, 560], I9: [940, 400] };
const ccM = lr0Machine(A.cc.lr1, CC_LAYOUT);
C("c10", "LR(1) items: a lookahead on every item",
  "LR(1) item [A → α•β, a]: for [A → α•Bβ, a], each B → •γ gets every b in FIRST(βa); GOTO copies lookaheads unchanged.",
  [
    S("c10-why", "why", "FOLLOW is too generous",
      st(code("w1", "R → L •", 300, 180), text("w2", "FOLLOW(R) = { =, $ }", 300, 260, { w: 300 }),
        text("w3", "in I2 we are at the start of a statement", 720, 180, { w: 480, hidden: true }), text("w4", "here, R → L would make all of S", 720, 260, { w: 480, hidden: true }),
        text("w5", "only $ can follow here", 720, 340, { w: 480, tone: "reason", hidden: true })),
      [
        R("In `L = R`, the reduce `R → L` was placed under all of FOLLOW(R), including `=`. FOLLOW collects every token that can follow R anywhere in any sentence.", [mark("w2")]),
        R("But I2 is reached at the very start of a statement. If L becomes R there, that R is the whole statement, by `S → R`. ++Right there, only `$` can follow++, never `=`. We need to know what can follow at this exact spot.", [unmark("w2"), appear("w3", "w4", "w5")]),
      ], { legacyStep: 35, source: `${L13} pp. 22–24` }),

    S("c10-picture", "picture", "Picture: a label on every parcel",
      st(box("p1", "parcel: R → L •", 300, 260, { w: 280 }), label("p2", "deliver only if the next token is $", 300, 340, { tone: "reason", hidden: true }),
        box("p3", "next token: =", 740, 260, { w: 240 }), text("p4", "keep it, do not reduce", 740, 340, { w: 300, tone: "trap", hidden: true })),
      [
        R("Picture every item as a parcel with a delivery label. The label names the one token that must come next before the parcel can be delivered.", [appear("p2")]),
        R("A finished parcel is delivered, that is reduced, only when the next token matches its label. ++If the next token is something else, the parcel waits.++", [appear("p4")], "Label match ho, tabhi reduce."),
      ], { legacyStep: 35, source: "Analogy for this block" }),

    S("c10-build1", "build", "I0 of S → C C, with labels",
      st(rulesList("cr", CC_RULES, 130, 120, 50, { w: 160 }),
        ccI(0).map((t, k) => code("ci" + k, t, 500, 120 + 90 * k, { w: 300, ...(k ? { hidden: true } : {}) })),
        text("cw1", "after S: nothing, then $", 820, 210, { w: 300, hidden: true }),
        text("cw2", "after the first C: C $", 820, 300, { w: 300, hidden: true }),
        text("cw3", "FIRST(C $) = { c, d }", 820, 360, { w: 300, tone: "reason", hidden: true })),
      [
        R("Grammar `S → C C`, `C → c C | d`. Each item now carries a label token after a comma. Start with `S′ → • S, $`.", [mark("ci0")]),
        R("Only the label `$` follows S, so the S rule joins labelled `$`.", [unmark("ci0"), appear("ci1", "cw1")]),
        R("Now the dot is before the first C, followed by C and then `$`. ==Which tokens can start `C $`?== FIRST(C) = { c, d }, so both C rules join, labelled c and d.", [appear("cw2", "cw3"), appear("ci2", "ci3")]),
        R("`C → • d, c/d` is short for two items, labelled c and d. The new dots stand before terminals: I0 is done.", [mark("ci3")]),
      ], { legacyStep: 36, source: `${L13} pp. 26, 31` }),

    S("c10-build2", "build", "Same items, different labels: two states",
      st(label("l2", "I2 = from I0 on C", 230, 80, { tone: "muted" }), ccI(2).map((t, k) => code("c2-" + k, t, 230, 140 + 60 * k, { w: 300, ...(k ? { hidden: true } : {}) })),
        label("l3", "I3 = from I0 on c", 720, 80, { tone: "muted", hidden: true }), ccI(3).map((t, k) => code("c3-" + k, t, 720, 140 + 60 * k, { w: 330, hidden: true })),
        label("l6", "I6 = from I2 on c", 720, 340, { tone: "muted", hidden: true }), ccI(6).map((t, k) => code("c6-" + k, t, 720, 400 + 60 * k, { w: 330, hidden: true }))),
      [
        R("GOTO moves the dot exactly as before and copies each label unchanged. From I0 on C we get `S → C • C, $`.", [mark("c2-0")]),
        R("The dot is before the second C, and after it there is nothing but the label `$`. So these C items get label `$` only.", [unmark("c2-0"), appear("c2-1", "c2-2")]),
        R("Compare two states. I0 on c gives I3, labelled c/d. I2 on c gives the same items, labelled `$`. ++Different labels make a different state++, so that one is I6.", [appear("l3", "c3-0", "c3-1", "c3-2"), appear("l6", "c6-0", "c6-1", "c6-2")]),
      ], { legacyStep: 37, source: `${L13} pp. 27, 31` }),

    S("c10-build3", "build", "Ten states instead of seven",
      { kind: "automaton", ref: "cc-lr1" },
      [
        R(`With labels the collection for \`S → C C\` has ${A.cc.lr1.states.length} states, numbered in the order they are found. Without labels the same grammar has only ${A.cc.lr0.states.length}.`),
        R("Look for twins: I3 and I6, I4 and I7, I8 and I9. ==Each pair holds the same items with different labels.== Remember these pairs for the last part of the block.", [mark("I3", "I6")]),
      ], { legacyStep: 37, source: `${L13} p. 31 (10 states)` }),

    S("c10-name", "name", "Name it: LR(1) item, lookahead",
      st(code("n1", "[ A → α • B β ,  a ]", 500, 150), label("n1l", "a = the label", 640, 210, { hidden: true }),
        code("n2", "B → • γ  gets every b in FIRST(β a)", 500, 330, { hidden: true }),
        code("n3", "[ A → α • ,  a ]: reduce only if next is a", 500, 450, { hidden: true })),
      [
        R("An item with a label is an **LR(1) item**, written `[A → α • β, a]`. The label a is its **lookahead**: the token that must come next for this item to reduce.", [appear("n1l")]),
        R("The rule we used: if `[A → α • B β, a]` is in a set, each new `B → • γ` gets every token in FIRST(β a). If β can vanish, a passes down.", [appear("n2")]),
        R("`[A → α •, a]` reduces only when the next token is a.", [appear("n3")], "Lookahead = FIRST of jo B ke baad hai, phir purana lookahead."),
      ], { legacyStep: 36, source: `${L13} pp. 25–26` }),

    S("c10-watch", "watchout", "Watch out: a lookahead is not FOLLOW",
      st(text("f1", FOLLOW(A.cc, "C"), 500, 150, { w: 400 }), code("f2", ccI(7)[0], 300, 280, { w: 260 }), text("f3", "reduces under $ only", 300, 350, { w: 300, tone: "reason", hidden: true }),
        code("f4", ccI(4)[0], 700, 280, { w: 260 }), text("f5", "reduces under c and d only", 700, 350, { w: 320, tone: "reason", hidden: true })),
      [
        R("!!Do not copy FOLLOW into the lookahead.!! FOLLOW(C) is { c, d, $ }, the tokens that can follow C anywhere.", [mark("f1")]),
        R("But I7's item `C → d •, $` comes from the second C, so only `$` can follow it, while I4's `C → d •, c/d` comes from the first C. ++Each lookahead belongs to its own spot.++", [unmark("f1"), appear("f3", "f5")]),
      ], { legacyStep: 37, source: `${L13} p. 31` }),

    S("c10-check", "check", "Check: one lookahead",
      st(text("cg", "Mid-Sem A, State 0", 500, 120, { w: 300, tone: "muted" }), code("ck", "S → • E 2, $", 500, 200), text("cr", "rule (6): E → A", 500, 300, { w: 300 })),
      [R("This item is in State 0 of Mid-Sem A. The dot is before E, so E's rule joins.")],
      {
        legacyStep: 36,
        check: {
          prompt: "Which lookahead does the new item `E → • A` get?",
          options: ["2", "$", "1 and 2"],
          answer: 0,
          why: "The dot is before E, and after E in the item comes `2`, then the old lookahead `$`. FIRST(2 $) is { 2 }, because 2 is a terminal. So the new item is `E → • A, 2`. The `$` would pass down only if nothing stood between E and the end of the item.",
          wrong: {
            "1": "`$` passes down only when nothing follows E in the item. Here the terminal 2 follows it.",
            "2": "1 and 2 together are FOLLOW(E) over the whole grammar. The lookahead looks only at this item: E is followed by 2.",
          },
        },
      }),

    S("c10-exam", "exam", "Exam line: LR(1) items",
      st(code("x1", "[ S′ → • S , $ ]", 500, 200), code("x2", "C → • d, c/d  =  two items", 500, 300)),
      [
        R("[[An LR(1) item is [A → α•β, a]; start from [S′ → •S, $], and give each closure item every token in FIRST(βa).]] Write several lookaheads with a slash, as in c/d."),
        R("Mid-Sem A printed lookaheads like `1/2` in every state box. You read them; you do not recompute them."),
      ], { legacyStep: 38, source: `${L13} pp. 25–28; Mid-Sem Set A p. 2` }),
  ]);

// =====================================================================
// C11 · The CLR table
// =====================================================================
const CCOLS = ["c", "d", "$", "S", "C"];
const CROWS = range(0, 9);
const CCELLS = tableCells(A.cc, A.cc.clr, CCOLS);
const cg = (filled) => grid("c", CCOLS, CROWS, { split: 3, filled, x0: 80, pitchX: 82, cellW: 62, y0: 70, pitchY: 44, groups: ["ACTION", "GOTO"] });
const C_SG = pickCells(CCELLS, (r, c, v) => isShift(v) || isNum(v) || v === "acc");
const lrLR1I2 = lr1Lines(A.lr.lr1.P, A.lr.lr1.states[2].items);
C("c11", "The CLR table: reduce only under the lookahead",
  "CLR(1): shifts and GOTO as in SLR; [A → α•, a] puts rN under a only; no conflict means the grammar is LR(1).",
  [
    S("c11-why", "why", "One change to the table rules",
      st(text("o1", "shifts: from terminal arrows", 500, 150, { w: 500 }), text("o2", "GOTO: from non-terminal arrows", 500, 210, { w: 500 }), text("o3", "acc: S′ → S •, under $", 500, 270, { w: 500 }),
        text("o4", "reduce: under FOLLOW of the left side", 500, 370, { w: 560, tone: "trap" }), text("o5", "reduce: under the item's own lookahead", 500, 440, { w: 560, tone: "reason", hidden: true })),
      [
        R("We now have LR(1) items with lookaheads. The table is built with the same passes as before: shifts, GOTO numbers and `acc` do not change at all.", [mark("o1", "o2", "o3")]),
        R("Only the reduce pass changes. ++Instead of FOLLOW of the left side, a complete item reduces only under its own lookahead.++ That is the whole difference.", [unmark("o1", "o2", "o3"), dim("o4"), appear("o5")]),
      ], { legacyStep: 39, source: `${L13} p. 29` }),

    S("c11-build1", "build", "The table for S → C C",
      st(cg({}), code("pi", " ", 780, 250, { w: 380 }), rulesList("cr", CC_RULES, 780, 420, 44, { w: 200 })),
      (() => {
        const f = filler();
        return [
          R("Shifts, GOTO numbers and `acc` come from the arrows of the 10-state automaton, exactly as in the SLR table.", [f(toSets("c", C_SG))]),
          R("I5 holds `S → C C •, $`, rule (1): `r1` under `$`.", [set("pi", ccI(5)[0]), f(toSets("c", rowsOf(pickCells(CCELLS, (r, c, v) => isRed(v)), [5])))]),
          R("I4 holds `C → d •, c/d`, rule (3). ==Its lookaheads are c and d==, so `r3` goes under c and d, and not under `$`.", [set("pi", ccI(4)[0]), f(toSets("c", rowsOf(pickCells(CCELLS, (r, c, v) => isRed(v)), [4])))]),
          R("I7 holds the same rule with lookahead `$`: `C → d •, $`. So its `r3` goes under `$` only.", [set("pi", ccI(7)[0]), f(toSets("c", rowsOf(pickCells(CCELLS, (r, c, v) => isRed(v)), [7])))]),
          R("Rule (2) the same way: I8, labelled c/d, gets `r2` under c and d. I9, labelled `$`, gets `r2` under `$`.", [set("pi", ccI(8)[0]), f(toSets("c", rowsOf(pickCells(CCELLS, (r, c, v) => isRed(v)), [8, 9])))]),
        ];
      })(), { legacyStep: 39, source: `${L13} p. 32` }),

    S("c11-build2", "build", "L = R again: the conflict is gone",
      st(label("l2", "I2 with lookaheads", 300, 120, { tone: "muted" }), code("a", lrLR1I2[0], 300, 190, { w: 300 }), code("b", lrLR1I2[1], 300, 260, { w: 300 }),
        label("ceq", "cell [2, =]", 700, 120), code("veq", " ", 700, 190, { w: 160 }), label("cend", "cell [2, $]", 700, 260), code("vend", " ", 700, 330, { w: 160 }),
        text("n", `${A.lr.lr1.states.length} states instead of ${A.lr.lr0.states.length}`, 500, 470, { w: 400, tone: "muted", hidden: true })),
      [
        R("Back to `L = R`, now with lookaheads. I2 holds `S → L • = R, $` and `R → L •, $`.", [mark("a", "b")]),
        R("The shift is unchanged: `s6` under `=`. The complete item has lookahead `$` only, so `r5` goes under `$`. ++The cell under `=` keeps one entry: the conflict is gone.++", [unmark("a", "b"), set("veq", "s6"), set("vend", "r5"), mark("veq")]),
        R(`The price is size: this grammar needs ${A.lr.lr1.states.length} states with lookaheads, against ${A.lr.lr0.states.length} without.`, [appear("n")]),
      ], { legacyStep: 33, source: `${L13} pp. 24, 33` }),

    S("c11-name", "name", "Name it: CLR(1)",
      st(cg(CCELLS), text("nn1", "built from LR(1) items", 780, 250, { w: 300, hidden: true }), text("nn2", "rN only under lookaheads", 780, 300, { w: 300, hidden: true }), text("nn3", "no conflict: an LR(1) grammar", 780, 380, { w: 360, tone: "reason", hidden: true })),
      [
        R("The table built from LR(1) items, with each reduce only under its item's own lookahead, is the **CLR(1)** table, short for canonical LR(1).", [appear("nn1", "nn2")]),
        R("If a CLR table has no conflict, the grammar is called an LR(1) grammar. Mid-Sem A asked you to justify exactly that.", [appear("nn3")]),
        R("CLR is the strongest of the table methods in this block, and also the biggest.", [], "CLR = har item ka apna lookahead."),
      ], { legacyStep: 39, source: `${L13} pp. 2, 29` }),

    S("c11-watch", "watchout", "Watch out: no FOLLOW in a CLR question",
      st(code("w1", "C → d •, c/d", 300, 200), text("w1v", "r3 under c and under d", 300, 270, { w: 300, tone: "reason", hidden: true }),
        code("w2", "C → d •, $", 700, 200), text("w2v", "FOLLOW(C) here: wrong", 700, 270, { w: 300, tone: "trap", hidden: true })),
      [
        R("In a CLR question you never need FOLLOW. The lookahead printed after the comma is the column. `c/d` means two columns, c and d.", [mark("w1"), appear("w1v")]),
        R("!!Putting `r3` under all of FOLLOW(C) in row 7 turns the CLR table back into SLR!! and loses marks. ++Read each item's own lookahead.++", [unmark("w1"), mark("w2"), appear("w2v")]),
      ], { legacyStep: 41, source: "Block 06 notes, CLR exam tip" }),

    S("c11-check", "check", "Check: a CLR reduce on a new grammar",
      st(label("l5", "I5 of L = R, with lookaheads", 500, 160, { tone: "muted" }), code("i5", lr1Lines(A.lr.lr1.P, A.lr.lr1.states[5].items)[0], 500, 230, { w: 300 }), text("r4", "rule (4): L → id", 500, 330, { w: 300 })),
      [R("This state belongs to the `L = R` grammar. Place its reduce.")],
      {
        legacyStep: 41,
        check: {
          prompt: "In the CLR table, where does I5 put `r4`?",
          options: ["Under `=` and under `$`", "Under `$` only", "Under every terminal: `=`, `*`, `id` and `$`"],
          answer: 0,
          why: "The item is complete, so it reduces by rule (4) under its own lookaheads. `=/$` means two lookaheads, so `r4` goes under `=` and under `$`. In CLR there is no FOLLOW to look up and no reduce under any other token.",
          wrong: {
            "1": "The slash lists two lookaheads, `=` and `$`. Each one gets the reduce.",
            "2": "A reduce goes only under its lookaheads. `*` and `id` are not among them, so those cells stay blank.",
          },
        },
      }),

    S("c11-exam", "exam", "Exam line: the CLR table",
      st(text("x1", "same passes as SLR", 500, 200, { w: 400 }), text("x2", "reduce under the item's lookahead only", 500, 270, { w: 480 }), text("x3", "no conflict: canonical LR(1)", 500, 340, { w: 400 })),
      [
        R("[[A CLR table question: shifts and GOTO from the arrows, rN only under each complete item's lookahead, then justify that the grammar is canonical LR(1).]]"),
        R("The lecture builds this table for `S → C C` in 10 states and leaves the trace of `ccdcd` as an exercise."),
      ], { legacyStep: 41, source: `${L13} pp. 29–32` }),
  ]);

// =====================================================================
// C12 · Exam pattern 2: Mid-Sem Set A (CLR), with support
// =====================================================================
// The paper's States 0–13 as printed (block 06 notes, Example 6). The engine numbers them differently.
const PAPER_A = [
  ["S′ → • S, $", "S → • 0 T, $", "S → • E 2, $", "S → • F 1, $", "E → • A, 2", "F → • A, 1", "A → •, 1/2"],
  ["S′ → S •, $"],
  ["S → 0 • T, $", "T → • E 1, $", "T → • F 2, $", "E → • A, 1", "F → • A, 2", "A → •, 1/2"],
  ["S → 0 T •, $"], ["T → E • 1, $"], ["T → F • 2, $"], ["E → A •, 1", "F → A •, 2"],
  ["T → E 1 •, $"], ["T → F 2 •, $"], ["E → A •, 2", "F → A •, 1"],
  ["S → F • 1, $"], ["S → E • 2, $"], ["S → F 1 •, $"], ["S → E 2 •, $"],
];
const normSet = (lines) => lines.map((l) => l.replace(/, (.+)$/, (_, la) => ", " + la.split("/").sort().join("/"))).sort().join(" | ");
const E2P = {}; // engine state -> paper state
A.midA.lr1.states.forEach((s, e) => {
  const key = normSet(lr1Lines(A.midA.lr1.P, s.items));
  const p = PAPER_A.findIndex((lines) => normSet(lines) === key);
  if (p < 0) throw new Error(`Mid-Sem A: engine state ${e} matches no printed state`);
  E2P[e] = p;
});
const MCOLS = ["0", "1", "2", "$", "S", "T", "E", "F", "A"];
const MROWS = range(0, 13);
const MCELLS = tableCells(A.midA, A.midA.clr, MCOLS, (e) => String(E2P[e]));
const M_GOTO = pickCells(MCELLS, (r, c, v) => isNum(v));
const mg = (filled) => grid("m", MCOLS, MROWS, { split: 4, filled, x0: 40, pitchX: 54, cellW: 50, y0: 62, pitchY: 36, groups: ["ACTION", "GOTO (given)"] });
const mPanel = () => [label("pl", " ", 800, 120, { w: 340, tone: "muted" }), code("pa", " ", 800, 180, { w: 360 }), code("pb", " ", 800, 240, { w: 360 }), code("pc", " ", 800, 300, { w: 360 }),
  text("py", "your turn: write the row first", 800, 400, { w: 360, tone: "look", hidden: true })];
const panel = (title, lines) => [set("pl", title), ...["pa", "pb", "pc"].map((id, i) => set(id, lines[i] ?? " "))];
const mRows = (rows) => toSets("m", rowsOf(pickCells(MCELLS, (r, c, v) => !isNum(v)), rows));
C("c12", "Exam pattern 2: Mid-Sem A, a CLR table",
  "Mid-Sem Set A Q1 (10 marks): from the printed LR(1) automaton, fill ACTION with each reduce under its own lookahead, and justify canonical LR(1).",
  [
    S("c12-why", "why", "What the Mid-Sem paper gave you",
      st(text("g1", "printed: rules (1) to (8), with (8) A → ε", 500, 120, { w: 560 }), text("g2", "printed: the LR(1) automaton, States 0 to 13", 500, 180, { w: 560 }),
        text("g3", "printed: the GOTO columns", 500, 240, { w: 560 }), text("g5", "you write: ACTION + 'justify canonical LR(1)'", 500, 350, { w: 600, tone: "look", hidden: true })),
      [
        R("Mid-Sem Set A, Q1, 10 marks. It printed eight rules, ending with `A → ε`, the LR(1) automaton with States 0 to 13, and the GOTO columns.", [mark("g2")]),
        R("!!Here the tokens are the digits 0, 1 and 2!!, so column 1 means the token 1, never state 1. You fill the ACTION part and justify that the grammar is canonical LR(1). ++This time you do each row first++, and the next step shows the answer.", [unmark("g2"), appear("g5")]),
      ], { legacyStep: 40, source: "Mid-Sem Set A pp. 1–3" }),

    S("c12-build1", "build", "Rows 0 to 2: the ε item",
      st(mg(M_GOTO), mPanel()),
      (() => {
        const f = filler();
        return [
          R("Your turn first. State 0 has an arrow on the terminal 0 to State 2, and the item `A → •, 1/2`. Write row 0 on paper, then continue.", [appear("py"), panel("State 0", ["S → • 0 T, $", "A → •, 1/2"])]),
          R("Row 0: `s2` under 0. ++`A → •` is complete from the start++ and is rule (8), so `r8` goes under its lookaheads 1 and 2.", [hide("py"), f(mRows([0]))]),
          R("Row 1 holds `S′ → S •, $`: `acc` under `$`. Now State 2: it has no arrows on terminals, but it also holds `A → •, 1/2`. Write row 2.", [appear("py"), panel("States 1 and 2", ["S′ → S •, $", "S → 0 • T, $", "A → •, 1/2"]), f(mRows([1]))]),
          R("Row 2: `r8` under 1 and under 2, and nothing else.", [hide("py"), f(mRows([2]))]),
        ];
      })(), { legacyStep: 40, source: "Mid-Sem Set A p. 2 (States 0–2)" }),

    S("c12-build2", "build", "Rows 3 to 5",
      st(mg({ ...M_GOTO, ...rowsOf(MCELLS, [0, 1, 2]) }), mPanel()),
      (() => {
        const f = filler();
        return [
          R("Your turn: three small states. State 3 holds `S → 0 T •, $`. State 4 holds `T → E • 1, $` and goes to State 7 on 1. State 5 holds `T → F • 2, $` and goes to State 8 on 2. Write rows 3, 4 and 5.", [appear("py"), panel("States 3, 4, 5", PAPER_A[3].concat(PAPER_A[4], PAPER_A[5]))]),
          R("Row 3: rule (1) is complete, so `r1` under `$`. Row 4: `s7` under 1. Row 5: `s8` under 2.", [hide("py"), f(mRows([3, 4, 5]))]),
        ];
      })(), { legacyStep: 40, source: "Mid-Sem Set A p. 2 (States 3–5)" }),

    S("c12-build3", "build", "States 6 and 9: the rows that carry the marks",
      st(mg({ ...M_GOTO, ...rowsOf(MCELLS, [0, 1, 2, 3, 4, 5]) }), mPanel()),
      (() => {
        const f = filler();
        return [
          R("Your turn. State 6 holds two complete items: `E → A •, 1`, rule (6), and `F → A •, 2`, rule (7). Write row 6.", [appear("py"), panel("State 6", PAPER_A[6])]),
          R("Row 6: `r6` under 1 and `r7` under 2. ++Different lookaheads put the two reduces in different cells.++", [hide("py"), f(mRows([6]))]),
          R("State 9 holds the same two items with ==the lookaheads swapped==: `E → A •, 2` and `F → A •, 1`. Write row 9.", [appear("py"), panel("State 9", PAPER_A[9])]),
          R("Row 9: `r6` under 2 and `r7` under 1, the mirror of row 6.", [hide("py"), f(mRows([9]))]),
        ];
      })(), { legacyStep: 40, source: "Mid-Sem Set A p. 2 (States 6 and 9)" }),

    S("c12-build4", "build", "The remaining rows",
      st(mg({ ...M_GOTO, ...rowsOf(MCELLS, [0, 1, 2, 3, 4, 5, 6, 9]) }), mPanel()),
      (() => {
        const f = filler();
        return [
          R("Your turn: States 7 and 8 are complete with lookahead `$`. States 10 and 11 shift on 1 and 2. States 12 and 13 are complete. Write the six rows.", [appear("py"), panel("States 7, 8, 10", [PAPER_A[7][0], PAPER_A[8][0], PAPER_A[10][0]])]),
          R("Row 7: `r4` under `$`. Row 8: `r5` under `$`.", [hide("py"), f(mRows([7, 8]))]),
          R("Row 10 holds `S → F • 1, $`, going to State 12 on 1: `s12`. Row 11 holds `S → E • 2, $`, going to State 13 on 2: `s13`.", [panel("States 10 and 11", [PAPER_A[10][0], PAPER_A[11][0]]), f(mRows([10, 11]))]),
          R("Row 12 holds `S → F 1 •, $`, rule (3): `r3` under `$`. Row 13 holds `S → E 2 •, $`, rule (2): `r2` under `$`. The table is complete.", [panel("States 12 and 13", [PAPER_A[12][0], PAPER_A[13][0]]), f(mRows([12, 13]))]),
        ];
      })(), { legacyStep: 41, source: "Mid-Sem Set A p. 2" }),

    S("c12-name", "name", "Name it: core",
      st(label("l6", "State 6", 300, 120, { tone: "muted" }), code("s6a", PAPER_A[6][0], 300, 180, { w: 260 }), code("s6b", PAPER_A[6][1], 300, 240, { w: 260 }),
        label("l9", "State 9", 700, 120, { tone: "muted" }), code("s9a", PAPER_A[9][0], 700, 180, { w: 260 }), code("s9b", PAPER_A[9][1], 700, 240, { w: 260 }),
        code("core", "{ E → A • ,  F → A • }", 500, 400, { tone: "look", hidden: true })),
      [
        R("Erase the lookaheads from States 6 and 9. What is left is the same in both.", [set("s6a", "E → A •"), set("s6b", "F → A •"), set("s9a", "E → A •"), set("s9b", "F → A •")]),
        R("The items of a state with the lookaheads erased are its **core**. States 6 and 9 share the core `{ E → A •, F → A • }`.", [appear("core")]),
        R("Two states with one core differ only in their lookaheads. Hold on to this idea: the last table method merges such states.", [], "Core = lookahead hata do, jo bache."),
      ], { legacyStep: 42, source: `${L13} p. 34` }),

    S("c12-watch", "watchout", "Watch out: rows 6 and 9 are mirrors",
      st(text("w6", "row 6:  r6 under 1,  r7 under 2", 500, 180, { w: 480 }), text("w9", "row 9:  r7 under 1,  r6 under 2", 500, 250, { w: 480, hidden: true }),
        text("wx", "copying row 6 into row 9: 2 wrong cells", 500, 360, { w: 520, tone: "trap", hidden: true }),
        text("we", "rows 0 and 2: r8 from A → •, 1/2", 500, 460, { w: 480, tone: "reason", hidden: true })),
      [
        R("!!The easiest slip is to copy row 6 into row 9.!! The items look alike, but their lookaheads are swapped, so the reduces swap columns.", [appear("w9", "wx")]),
        R("The other slip is to forget `r8` in rows 0 and 2. ++An ε item is complete from the start++, even in a state that also shifts.", [appear("we")]),
      ], { legacyStep: 40, source: "Block 06 notes, Example 6" }),

    S("c12-check", "check", "Check: one cell of State 9",
      st(label("l9", "State 9", 500, 160, { tone: "muted" }), code("q1", PAPER_A[9][0], 500, 220, { w: 260 }), code("q2", PAPER_A[9][1], 500, 280, { w: 260 }),
        text("q3", "(6) E → A    (7) F → A", 500, 380, { w: 320 })),
      [R("Here is State 9 of the Mid-Sem automaton again. Fill one cell.")],
      {
        legacyStep: 41,
        check: {
          prompt: "What is ACTION[9, 1]?",
          options: ["r7", "r6", "r6 / r7"],
          answer: 0,
          why: "In State 9 the item with lookahead 1 is `F → A •, 1`, and `F → A` is rule (7). So ACTION[9, 1] = r7. The item `E → A •, 2` reduces by rule (6) under 2 only. Each cell gets exactly one reduce, so there is no conflict.",
          wrong: {
            "1": "r6 under 1 is row 6. In State 9 the lookaheads are swapped: E → A • has lookahead 2.",
            "2": "Each item reduces only under its own lookahead, and only F → A • has lookahead 1 here. One entry, no conflict.",
          },
        },
      }),

    S("c12-exam", "exam", "Exam line: the Mid-Sem answer",
      st(mg(MCELLS), text("j1", "At most one entry per cell.", 800, 400, { w: 360 }), text("j2", "States 6 and 9: two reduces,", 800, 440, { w: 360 }), text("j3", "in different columns.", 800, 480, { w: 360 }), text("j4", "So: canonical LR(1).", 800, 520, { w: 360, tone: "reason" })),
      [
        R("[[Mid-Sem Set A Q1 answer: this ACTION part, plus: each cell holds at most one action; States 6 and 9 reduce r6 and r7 under different lookaheads; so the grammar is canonical LR(1).]]", [mark(cid("m", 6, "1"), cid("m", 6, "2"), cid("m", 9, "1"), cid("m", 9, "2"))]),
        R("Check before you hand in: `r8` in rows 0 and 2, `acc` in row 1, and every reduce under the lookahead printed in its state box."),
      ], { legacyStep: 41, source: "Mid-Sem Set A pp. 2–3; block 06 notes Example 6" }),
  ]);

// =====================================================================
// C13 · LALR: merge states with the same core
// =====================================================================
const lalr = A.cc.lalrC;
const lalrName = (i) => lalr.states[i].name;
const LCOLS = ["c", "d", "$", "S", "C"];
const lalrTable = {
  cols: LCOLS,
  split: 3,
  corner: "state",
  rows: lalr.states.map((s, i) => ({ head: lalrName(i), cells: LCOLS.map((c) => {
    const nt = A.cc.g.nonterminals.includes(c);
    const v = cellOf(A.cc.lalr, i, c, nt);
    if (!v) return "";
    return nt ? lalrName(Number(v)) : v.replace(/s(\d+)/, (_, n) => "s" + lalrName(Number(n)));
  }) })),
};
const lalrIds = (pred) => lalrTable.rows.flatMap((r) => LCOLS.map((c, ci) => [r.head, c, r.cells[ci]])).filter(([h, c, v]) => v && pred(h, c, v)).map(([h, c]) => `${h}:${c}`);
const PAIRS = [[3, 6], [4, 7], [8, 9]];
const kernelLine = (k) => ccI(k)[0];
const mergedLine = (a, b) => {
  const la = new Set([...kernelLine(a).split(", ").pop().split("/"), ...kernelLine(b).split(", ").pop().split("/")]);
  return `I${a}${b}: ${kernelLine(a).replace(/, [^,]+$/, "")}, ${[...la].join("/")}`;
};
C("c13", "LALR: merge states with the same core",
  "LALR(1): merge CLR states with the same core, union their lookaheads, fill the table as for CLR; merging can add reduce-reduce conflicts, never shift-reduce.",
  [
    S("c13-why", "why", "CLR tables grow big",
      st(text("n1", `S → C C:  LR(0) ${A.cc.lr0.states.length} states,  CLR ${A.cc.lr1.states.length} states`, 500, 200, { w: 620 }),
        text("n2", "a real language: hundreds of states become thousands", 500, 280, { w: 640, hidden: true }),
        text("n3", "twins: I3/I6, I4/I7, I8/I9", 500, 380, { w: 460, tone: "look", hidden: true })),
      [
        R(`Lookaheads cost space. For \`S → C C\`, CLR needs ${A.cc.lr1.states.length} states where LR(0) needs ${A.cc.lr0.states.length}. For a real programming language, the gap grows to thousands of extra rows.`, [appear("n2")]),
        R("Much of the growth is twins: states with the same core that differ only in their lookaheads. ++What if we kept one copy of each twin, and kept the lookaheads too?++", [appear("n3")]),
      ], { legacyStep: 42, source: `${L13} pp. 2, 34` }),

    S("c13-picture", "picture", "Picture: merging duplicate contacts",
      st(box("c1", "Riya: 'school friend'", 260, 220, { w: 300 }), box("c2", "Riya: 'lives in Pune'", 260, 330, { w: 300 }),
        box("c3", "Riya: school friend, lives in Pune", 710, 275, { w: 440, tone: "reason", hidden: true })),
      [
        R("Your phone has the same person saved twice, with a different note on each card.", [mark("c1", "c2")]),
        R("Merging keeps one card and joins both notes. ++Nothing is lost, and the list is shorter.++ The last table method does this to twin states: one state, both sets of lookaheads joined.", [unmark("c1", "c2"), group(["c1", "c2"], "c3")], "Do contact, ek card."),
      ], { legacyStep: 42, source: "Analogy for this block" }),

    S("c13-build1", "build", "Merge the three pairs of twins",
      st(PAIRS.flatMap(([a, b], i) => [
        code(`k${a}`, `I${a}: ${kernelLine(a)}`, 250, 120 + 160 * i, { w: 380 }),
        code(`k${b}`, `I${b}: ${kernelLine(b)}`, 250, 176 + 160 * i, { w: 380 }),
        code(`m${a}${b}`, mergedLine(a, b), 740, 148 + 160 * i, { w: 420, tone: "reason", hidden: true }),
      ])),
      [
        R("Line up the twins. I3 and I6 hold the same items with different lookaheads; so do I4 and I7, and I8 and I9.", [mark("k3", "k6")]),
        R("Merge each pair into one state and join their lookaheads. I3 and I6 become I36, with lookaheads c, d and `$`.", [unmark("k3", "k6"), group(["k3", "k6"], "m36")]),
        R("I4 and I7 become I47: `C → d •, c/d/$`. I8 and I9 become I89: `C → c C •, c/d/$`.", [group(["k4", "k7"], "m47"), group(["k8", "k9"], "m89")]),
        R(`++${A.cc.lr1.states.length} states shrink to ${lalr.states.length}++, the same count as the LR(0) collection. The merged names join the old numbers, as in the lecture.`),
      ], { legacyStep: 42, source: `${L13} p. 35` }),

    S("c13-build2", "build", "The merged table",
      { kind: "table", ref: "cc-lalr", hidden: lalrIds(() => true) },
      [
        R("Shifts and GOTO use the merged names: every `s3` or `s6` becomes `s36`, every `s4` or `s7` becomes `s47`, and GOTO 8 or 9 becomes 89.", [appear(lalrIds((h, c, v) => /^s|^\d/.test(v)))]),
        R("Row 1 gets `acc` and row 5 gets `r1` under `$`, as before.", [appear(lalrIds((h, c, v) => v === "acc" || (h === "5" && /^r/.test(v))))]),
        R("Row 47 holds `C → d •, c/d/$`. ==Its reduce `r3` goes under all three lookaheads==: c, d and `$`.", [appear(lalrIds((h, c, v) => h === "47" && /^r/.test(v))), mark(lalrIds((h, c, v) => h === "47" && /^r/.test(v)))]),
        R("Row 89 holds `C → c C •, c/d/$`, so `r2` goes under c, d and `$`. ++No cell holds two entries++, so `S → C C` passes this test.", [appear(lalrIds((h, c, v) => h === "89" && /^r/.test(v)))]),
      ], { legacyStep: 43, source: `${L13} p. 37` }),

    S("c13-name", "name", "Name it: LALR(1)",
      st(code("n1", "CLR states with one core → one state", 500, 180), code("n2", "lookaheads joined", 500, 260),
        text("n3", "Yacc and Bison build these tables", 500, 380, { w: 460, hidden: true })),
      [
        R("Merging CLR states that share a core, and joining their lookaheads, gives the **LALR(1)** table. LALR stands for LookAhead LR.", [mark("n1")]),
        R("Its table has the size of the LR(0) machine, yet it reduces under lookaheads, not under FOLLOW. ++That balance is why Yacc and Bison build LALR(1) tables.++", [unmark("n1"), appear("n3")], "LALR = CLR ke twins ko jodo."),
      ], { legacyStep: 42, source: `${L13} pp. 2, 34–36` }),

    // Scope addition from the beginner review: the syllabus lists Yacc/Bison file structure,
    // precedence declarations and PLY, and Mid-Sem A Q2 asked for a Yacc rule, yyparse() and gcc.
    S("c13-yacc", "name", "Name it: Yacc, Bison and PLY build the table for you",
      st(label("yf", "calc.y", 300, 40, { tone: "muted" }),
        code("y1", "%token NUM", 300, 100, { w: 380 }),
        code("y2", "%left '+'", 300, 150, { w: 380 }), code("y3", "%left '*'", 300, 200, { w: 380 }),
        code("y4", "%%", 300, 260, { w: 380 }),
        code("y5", "e : e '+' e | e '*' e | NUM", 270, 320, { w: 500 }),
        code("y6", "%%", 300, 380, { w: 380 }),
        code("y7", "int main() { yyparse(); }", 270, 440, { w: 500 }),
        text("yb1", "yacc -d calc.y  →  y.tab.c", 770, 200, { w: 400, hidden: true }),
        text("yb2", "gcc lex.yy.c y.tab.c", 770, 270, { w: 400, hidden: true }),
        text("yb3", "PLY: the same idea in Python", 770, 380, { w: 400, tone: "muted", hidden: true })),
      [
        R("Nobody fills a 300-state table by hand. Yacc, and its newer GNU version Bison, read your grammar rules from a file and build the LALR(1) table and the parser code. PLY does the same in Python.", [mark("y5")]),
        R("The `.y` file has three parts split by `%%`: declarations, then rules, then your own C code, where `main` calls `yyparse()`. `yacc -d calc.y` makes `y.tab.c`; gcc compiles it with the Lex scanner.", [unmark("y5"), mark("y7"), appear("yb1", "yb2", "yb3")]),
      ], { legacyStep: 50, source: "Lecture 14 (Lecture 14 - Lecture 21.pdf) pp. 20–23; Lec22_Lex_and_Yacc pp. 5, 12–17; lab expr1.y; Mid-Sem Set A Q2" }),

    S("c13-watch", "watchout", "Watch out: merging can add a reduce-reduce conflict",
      st(code("w6", PAPER_A[6].join("   "), 260, 160, { w: 420 }), code("w9", PAPER_A[9].join("   "), 260, 240, { w: 420 }),
        code("w69", "E → A •, 1/2    F → A •, 1/2", 700, 200, { w: 520, tone: "trap", hidden: true }),
        text("wc", "under 1: r6 / r7   ·   under 2: r6 / r7", 600, 330, { w: 520, tone: "trap", hidden: true }),
        text("ws", "shifts never clash: they ignore lookaheads", 500, 450, { w: 520, tone: "reason", hidden: true })),
      [
        R("States 6 and 9 of Mid-Sem A share one core. !!Merging them joins the lookaheads into 1/2 for both items.!!", [mark("w6", "w9"), group(["w6", "w9"], "w69")]),
        R("Now both reduces sit under 1 and both under 2: a reduce-reduce conflict. So that grammar is LR(1) but not LALR(1). That is why the paper asked for CLR.", [appear("wc")]),
        R("++Merging never creates a new shift-reduce conflict++, because shifts do not use lookaheads. If no conflict appears, the grammar is LALR(1).", [appear("ws")]),
      ], { legacyStep: 44, source: `${L13} pp. 38–39; block 06 notes Example 6` }),

    S("c13-prec", "watchout", "Watch out: Yacc accepts an ambiguous grammar and settles its conflicts",
      st(code("pg", "e : e '+' e | e '*' e | NUM", 270, 110, { w: 500 }),
        text("pc", "stack e + e, next *: shift or reduce?", 270, 200, { w: 480, tone: "trap" }),
        code("pd1", "%left '+'", 300, 300, { w: 300, hidden: true }), code("pd2", "%left '*'", 300, 360, { w: 300, hidden: true }),
        text("pl", "lower line binds tighter", 760, 330, { w: 380, tone: "reason", hidden: true }),
        text("pn1", "no declaration: shift wins", 760, 450, { w: 380, tone: "muted", hidden: true }),
        text("pn2", "reduce-reduce: first rule wins", 760, 510, { w: 380, tone: "muted", hidden: true })),
      [
        R("A grammar like `e : e '+' e | e '*' e` is !!ambiguous!!, so its table has shift-reduce conflicts. With `e + e` on the stack and `*` next, should Yacc reduce or shift?", [mark("pc")]),
        R("`%left '+'` then `%left '*'` decide it: ++a lower line binds tighter, so `*` wins and Yacc shifts++. On a tie, `%left` reduces and `%right` shifts. With no declaration Yacc shifts; in a reduce-reduce conflict it uses the rule written first.", [unmark("pc"), appear("pd1", "pd2", "pl", "pn1", "pn2")]),
      ], { legacyStep: 48, source: "Lecture 14 (Lecture 14 - Lecture 21.pdf) pp. 22–23; Lec22_Lex_and_Yacc p. 12; " + L13 + " pp. 43–47" }),

    S("c13-check", "check", "Check: a merged reduce",
      st(label("l47", "I47", 500, 180, { tone: "muted" }), code("k", "C → d •, c/d/$", 500, 240), text("r", "rule (3): C → d", 500, 330, { w: 300 })),
      [R("Here is the merged state I47 of `S → C C`. Fill one cell.")],
      {
        legacyStep: 43,
        check: {
          prompt: "In the LALR table, what is ACTION[47, `$`]?",
          options: ["r3", "Blank (an error)", "s47"],
          answer: 0,
          why: "I47 joins I4's lookaheads c and d with I7's `$`. The complete item `C → d •` is rule (3), so `r3` goes under c, d and `$`. In the CLR table only row 7 had `r3` under `$`; after the merge, the one row carries all three.",
          wrong: {
            "1": "Before merging, row 4 was blank under `$`. The merge brings in I7's lookahead `$`, so the cell gets r3.",
            "2": "No arrow leaves I47, so it never shifts. A complete item gives a reduce.",
          },
        },
      }),

    S("c13-exam", "exam", "Exam line: which method is strongest?",
      st(code("o", "LR(0)  <  SLR(1)  <  LALR(1)  <  CLR(1)", 500, 220),
        text("o2", "LALR: SLR's size, almost CLR's power", 500, 320, { w: 480 })),
      [
        R("[[LALR from CLR: group states by core, merge them with joined lookaheads (I36, I47, I89), refill the table, and check for new reduce-reduce conflicts.]]"),
        R("For an MCQ, the power order is LR(0) (which reduces under every token), then SLR(1), then LALR(1), then CLR(1). Yacc and Bison use LALR(1)."),
        R("Mid-Sem A Q2 asked for a Yacc rule, the `yyparse()` call and the gcc build command. Know the three parts of a `.y` file, and that `%left` reduces on a tie while `%right` shifts."),
      ], { legacyStep: 45, source: `${L13} pp. 2, 35–38` }),
  ]);

// =====================================================================
// C14 · Recap and the exam card
// =====================================================================
C("c14", "Recap and the exam card",
  "Fill any LR table: rules numbered, sN from terminal arrows, GOTO given, acc, rN under FOLLOW (SLR) or the lookahead (CLR/LALR), then justify.",
  [
    S("c14-recap1", "recap", "Recap: from tokens to states",
      st(code("r1", "shift · reduce · handle · accept", 500, 120), code("r2", "A → α • β  (item)", 500, 220), code("r3", "closure · GOTO(I, X)", 500, 320), code("r4", "I0 … I11  (LR(0) collection)", 500, 420)),
      [R("Bottom-up parsing builds the tree from the leaves. It shifts tokens onto a stack, top on the right, and reduces each handle to its rule's left side until it can accept. An item marks progress with a dot. Closure adds every rule the dot might be starting. GOTO moves the dot past one symbol. Repeating GOTO from every state gives the canonical LR(0) collection, which the papers print as the automaton.")],
      { legacyStep: 55 }),
    S("c14-recap2", "recap", "Recap: three tables, two conflicts",
      st(code("t1", "SLR(1): rN under FOLLOW(A)", 500, 120), code("t2", "CLR(1): rN under the item's lookahead", 500, 210), code("t3", "LALR(1): merge cores, join lookaheads", 500, 300),
        code("t4", "sN / rM in one cell: shift-reduce", 500, 410), code("t5", "rM / rN in one cell: reduce-reduce", 500, 490)),
      [R("Every LR table gets shifts from terminal arrows, GOTO numbers from non-terminal arrows, and acc under `$`. Only the reduces differ: SLR uses FOLLOW of the left side, CLR uses each item's own lookahead, and LALR merges CLR states with one core. Two entries in one cell is a conflict. Merging can add reduce-reduce conflicts but never shift-reduce.")],
      { legacyStep: 55 }),
    S("c14-exam", "exam", "Exam card: any LR table question",
      st(text("e1", "1. Number the rules exactly as printed.", 500, 80, { w: 640 }), text("e2", "2. Terminal arrow i → j on a: sj in row i, column a.", 500, 150, { w: 640, hidden: true }),
        text("e3", "3. S′ → S • : acc under $.  GOTO: read the arrows.", 500, 220, { w: 700, hidden: true }),
        text("e4", "4. Complete item: rN under FOLLOW (SLR) or lookahead.", 500, 290, { w: 700, hidden: true }),
        text("e5", "5. Check every cell for two entries.", 500, 360, { w: 640, hidden: true }),
        text("e6", "6. Justify in one line, naming the risky state.", 500, 430, { w: 640, hidden: true })),
      [
        R("[[Any LR table question, 10 marks in both mid-sems: number the rules, then shifts from terminal arrows.]]", [appear("e2")]),
        R("Then `acc` and the GOTO numbers, which the papers print. Then reduces: under FOLLOW for SLR, under the printed lookahead for CLR and LALR. ε items are complete from the start.", [appear("e3", "e4")]),
        R("Scan every cell for two entries, then justify: at most one entry per cell, so no conflict. Name the risky state: I6 in Re-Mid B, States 6 and 9 in Mid-Sem A.", [appear("e5", "e6")], "Table bharo, phir ek line ka justification."),
      ], { legacyStep: 55, source: "Both mid-sem papers; block 06 notes" }),
  ]);

// ---------- glossary ----------
const glossary = {
  "bottom-up parsing": "Building the parse tree from the tokens (the leaves) up to the start symbol, by shifting and reducing.",
  "shift": "Push the next input token onto the stack (and, in an LR parser, the new state). Only a shift reads input.",
  "reduce": "Replace a rule's right side on top of the stack by its left side. The input does not move.",
  "handle": "The right side on top of the stack whose reduce is a correct step towards the start symbol.",
  "accept": "Stop with success: only the start symbol is on the stack and only $ is left. Written acc.",
  "LR parser": "A bottom-up parser that scans Left to right and builds a Rightmost derivation in reverse.",
  "item": "A grammar rule with a dot in its right side, like E → E • + T. Left of the dot is seen, right of it is hoped for.",
  "complete item": "An item with the dot at the end, like E → E + T •. It means: reduce by this rule.",
  "augmented grammar": "The grammar with one extra rule S′ → S on top. Its complete item S′ → S • means accept.",
  "closure": "Adding B → •γ for every B rule whenever a dot stands before B, repeated until nothing new appears.",
  "kernel item": "The start item S′ → •S, or any item whose dot is not at the start. Closure items have the dot at the start.",
  "state": "One closed set of items, numbered I0, I1, …. The parser's stack holds state numbers.",
  "GOTO": "GOTO(I, X): move the dot past X in every item of I that has the dot before X, then take the closure. In the table, the non-terminal columns.",
  "canonical LR(0) collection": "All the item sets you get from I0 by repeating GOTO on every symbol until nothing new appears.",
  "LR(0) automaton": "The canonical LR(0) collection drawn as states with labelled arrows. The papers print it.",
  "LR parsing table": "The table that drives an LR parser: one row per state, ACTION columns for terminals and $, GOTO columns for non-terminals.",
  "ACTION": "The terminal columns of an LR table: sN (shift, go to state N), rN (reduce by rule N), acc, or blank (error).",
  "SLR(1)": "Simple LR: an LR(0) collection with each reduce placed under FOLLOW of the rule's left side. A grammar is SLR(1) if this table has no conflict.",
  "configuration": "The stack together with the input not yet read; one row of a trace.",
  "conflict": "A table cell that would need two entries, so the parser cannot decide.",
  "shift-reduce conflict": "One cell needs both a shift and a reduce, like s6 / r5 in the L = R grammar.",
  "reduce-reduce conflict": "One cell needs two different reduces, like r6 / r7.",
  "dangling else": "The ambiguity of if c1 if c2 s1 else s2: which if owns the else. The matched/open grammar removes it.",
  "LR(1) item": "An item with one lookahead token, written [A → α•β, a].",
  "lookahead": "The token after the comma in an LR(1) item: a complete item reduces only when the next token is its lookahead.",
  "CLR(1)": "Canonical LR(1): the table built from LR(1) items, each reduce only under its item's own lookahead. No conflict means the grammar is LR(1).",
  "core": "The items of an LR(1) state with the lookaheads erased.",
  "LALR(1)": "LookAhead LR: CLR states with the same core merged, lookaheads joined. Same size as LR(0); used by Yacc and Bison.",
};

// ---------- data ----------
const data = {
  machines: { "expr-lr0": exprM, "remidB-lr0": remidBM, "cc-lr1": ccM },
  tables: { "cc-lalr": lalrTable },
  grammars: { expr: EXPR, lr: LR },
};

const walk = { version: 2, title: "Bottom-up parsing: SLR, CLR and LALR", glossary, concepts, data };
writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 2) + "\n");
const n = concepts.reduce((a, c) => a + c.scenes.length, 0);
console.log(`walk.json: ${concepts.length} concepts, ${n} scenes`);
