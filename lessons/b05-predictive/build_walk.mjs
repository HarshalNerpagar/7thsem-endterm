// Generates walk.json for block 05, Predictive parsing (walkthrough v2, research/walkthrough-v2/spec.md §7).
// Edit this file, then run:  node lessons/b05-predictive/build_walk.mjs
// and check with:            node lessons/b05-predictive/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Sizes used by the overlap check live in verify_walk.mjs (sizeOf), copied from block 01.
//
// Every FIRST/FOLLOW set, table cell and trace row is computed here with
// assets/grammar-engine.js, and recomputed independently in verify_walk.mjs.
// Id conventions that verify_walk.mjs relies on:
//   set rows   n.<kind>.<g>.<A> (label), s.<kind>.<g>.<A>.<k> (slot),
//              c.<kind>.<g>.<A>.<k> (chip that flies into slot k), p.<kind>.<g>.<A>.<k> (prefilled chip)
//   tables     m.<g>.<A>.<col> (cell), h.<g>.<col> (column head), v.<g>.<A> (row head)
//   traces     r.<t>.<i>.st|in|out (row i, 1-based), sk<k> (live stack), in<k> (live input)
// <kind> is first|follow; <A> and <col> use symId() below.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");

// ---------- grammar engine ----------
globalThis.window = globalThis;
// eslint-disable-next-line no-eval
(0, eval)(readFileSync(join(root, "assets/grammar-engine.js"), "utf8"));
const GE = globalThis.GrammarEngine;
export const GRAMMARS = {
  tiny: "S -> a B a\nB -> b B | ε",
  expr: "E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id",
  sab: "S -> A B\nA -> a A | ε\nB -> b B | c",
  dangle: "S -> i C t S E | a\nE -> e S | ε\nC -> b",
  remid: "S -> M | O\nM -> i M e M | u\nO -> i T\nT -> M e O | S",
  conf: "S -> A c | d\nA -> d | ε",
  paren: "S -> ( L ) | a\nL -> S L'\nL' -> , S L' | ε",
  panic: "S -> A b S | e | ε\nA -> a | c A d",
};
const AN = Object.fromEntries(Object.entries(GRAMMARS).map(([k, v]) => [k, GE.analyse(v)]));

const pr = (s) => s.replace(/'/g, "′");
const rhsStr = (rhs) => (rhs.length ? rhs.map(pr).join("") : "ε");
const ruleC = (p) => `${pr(p.lhs)}→${rhsStr(p.rhs)}`; // compact, for table cells
const ruleS = (p) => `${pr(p.lhs)} → ${rhsStr(p.rhs)}`; // spaced, for text
const SYM = { "+": "plus", "*": "star", "(": "lp", ")": "rp", $: "end", ",": "comma", ε: "eps" };
const symId = (s) => SYM[s] ?? s.replace(/'/g, "p");
const setOf = (g, kind, A) => [...AN[g].ff[kind][A]];
const cellText = (g, A, c) => (AN[g].ll.table[A][c] || []).map((i) => ruleC(AN[g].g.prods[i])).join(", ");

// ---------- element helpers (as block 01) ----------
const E = (type) => (id, text, x, y, o = {}) => ({ id, type, text, x, y, ...o });
const code = E("code"), chip = E("chip"), box = E("box"), slot = E("slot"), label = E("label"), text = E("text");
const H = { hidden: true };
const st = (...groups) => ({ kind: "elements", items: groups.flat(Infinity).filter(Boolean) });
const R = (txt, moves, hinglish) => {
  const r = { text: txt };
  if (hinglish) r.hinglish = hinglish;
  const m = (moves || []).flat(Infinity).filter(Boolean);
  if (m.length) r.moves = m;
  return r;
};
const appear = (...ids) => ({ do: "appear", ids: ids.flat() });
const hide = (...ids) => ({ do: "hide", ids: ids.flat() });
const dim = (...ids) => ({ do: "dim", ids: ids.flat() });
const undim = (...ids) => ({ do: "undim", ids: ids.flat() });
const mark = (...ids) => ({ do: "mark", ids: ids.flat() });
const unmark = (...ids) => ({ do: "unmark", ids: ids.flat() });
const fly = (id, to) => ({ do: "fly", id, to });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const trace = (...path) => ({ do: "trace", path: path.flat() });
const n = (s) => Array.from(s).length;
const codeW = (s) => n(s) * 18 + 16;
// left-aligned code / text
const codeL = (id, s, left, y, o = {}) => code(id, s, left + codeW(s) / 2, y, o);
const textL = (id, s, left, y, o = {}) => text(id, s, left + (n(s) * 12) / 2, y, o);
// centre x of a symbol inside a left-aligned code element
const symX = (s, sym, left, nth = 0) => {
  const chars = Array.from(s);
  let idx = -1;
  for (let i = 0, k = 0; i < chars.length; i++) {
    if (chars.slice(i, i + n(sym)).join("") === sym) { if (k++ === nth) { idx = i; break; } }
  }
  if (idx < 0) throw new Error(`symbol ${sym} not in ${s}`);
  return left + 8 + 18 * idx + 9 * n(sym);
};

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage, reveals, ...extra });

// ---------- set rows (FIRST / FOLLOW) ----------
const RULE_L = 24;
const NAME_L = 290, EQ_X = 520, SLOT0 = 580, SDX = 72;
const slotX = (k) => SLOT0 + SDX * k;
// One row: label, "= {", one slot per member (or a prefilled chip), "}".
function setRow(kind, g, A, y, lbl, prefill = []) {
  const size = setOf(g, kind, A).length;
  const base = `${kind}.${g}.${symId(A)}`;
  const items = [codeL(`n.${base}`, lbl, NAME_L, y), text(`eq.${base}`, "= {", EQ_X, y)];
  for (let k = 0; k < size; k++) {
    if (prefill[k] !== undefined) items.push(chip(`p.${base}.${k}`, prefill[k], slotX(k), y, { w: 60 }));
    else items.push(slot(`s.${base}.${k}`, "", slotX(k), y, { w: 64 }));
  }
  items.push(text(`z.${base}`, "}", slotX(size - 1) + 46, y));
  return items;
}
// A chip that appears at (sx, sy) and flies into slot k of a row.
function flyer() {
  const items = [];
  const go = (kind, g, A, k, t, sx, sy) => {
    const base = `${kind}.${g}.${symId(A)}.${k}`;
    items.push(chip(`c.${base}`, t, sx, sy, { w: 60, hidden: true }));
    return [appear(`c.${base}`), fly(`c.${base}`, `s.${base}`)];
  };
  return { items, go };
}
const EXPR_RULES = [["E", "E → TE′"], ["E'", "E′ → +TE′ | ε"], ["T", "T → FT′"], ["T'", "T′ → *FT′ | ε"], ["F", "F → (E) | id"]];
const EY = { E: 70, "E'": 150, T: 230, "T'": 310, F: 390 };
const exprRules = (look) => EXPR_RULES.map(([A, s]) => codeL(`g.${symId(A)}`, s, RULE_L, EY[A], A === look ? { tone: "look" } : {}));
const ruleOf = (A) => EXPR_RULES.find((r) => r[0] === A)[1];
const fromRule = (A, sym, nth = 0) => [symX(ruleOf(A), sym, RULE_L, nth), EY[A]];

// ---------- table grids ----------
function grid(g, rowsNT, cols, o, fill = {}) {
  const items = [];
  cols.forEach((c, j) => items.push(code(`h.${g}.${symId(c)}`, c, o.x0 + o.dx * j, o.hy)));
  rowsNT.forEach((A, i) => {
    const y = o.y0 + o.dy * i;
    items.push(code(`v.${g}.${symId(A)}`, pr(A), o.hx, y));
    cols.forEach((c, j) => items.push(box(`m.${g}.${symId(A)}.${symId(c)}`, fill[A]?.[c] ?? "", o.x0 + o.dx * j, y, { w: o.cw })));
  });
  return items;
}
const cid = (g, A, c) => `m.${g}.${symId(A)}.${symId(c)}`;
// A cell fills: its text is set, then it lights amber (with the pointer caret) and settles teal.
const fillCell = (g, A, c) => [set(cid(g, A, c), cellText(g, A, c)), trace(cid(g, A, c))];
const fullFill = (g, rowsNT, cols) => Object.fromEntries(rowsNT.map((A) => [A, Object.fromEntries(cols.map((c) => [c, cellText(g, A, c)]))]));
const EXPR_COLS = ["id", "+", "*", "(", ")", "$"];
const EXPR_NT = ["E", "E'", "T", "T'", "F"];
const EXPR_GRID = { hx: 70, x0: 200, dx: 136, cw: 128, hy: 45, y0: 120, dy: 72 };

// ---------- traces ----------
const TRACES = {
  abba: ["tiny", "a b b a"],
  idid: ["expr", "id + id"],
  idid2: ["expr", "id + id * id"],
  bad: ["expr", "id + * id"],
  paren: ["paren", "( a , a )"],
  aab: ["panic", "a a b", true],
  ceadb: ["panic", "c e a d b", true],
};
// Panic-mode driver, Lecture 11 p. 5: empty cell → skip input to FOLLOW(A), pop A;
// terminal mismatch → pop it, "missing X, inserted".
function panicRows(an, input) {
  const { g, ll, ff } = an;
  const toks = [...input.split(/\s+/).filter(Boolean), "$"];
  const stack = ["$", g.start];
  let pos = 0;
  const rows = [];
  for (let step = 0; step < 100; step++) {
    const X = stack.at(-1), a = toks[pos];
    const row = { stack: [...stack], input: toks.slice(pos) };
    if (X === "$" && a === "$") { rows.push({ ...row, out: "accept", kind: "acc" }); return rows; }
    if (!g.isNT(X)) {
      if (X === a) { rows.push({ ...row, out: `match ${a}`, kind: "match" }); stack.pop(); pos++; continue; }
      rows.push({ ...row, out: `Error: missing ${X}, inserted`, kind: "error" }); stack.pop(); continue;
    }
    const cell = ll.table[X][a];
    if (!cell) {
      const skipped = [];
      while (toks[pos] !== "$" && !ff.follow[X].has(toks[pos])) skipped.push(toks[pos++]);
      rows.push({ ...row, out: `Error: skip ${skipped.join(", ")}; pop ${pr(X)}`, kind: "error", X, a });
      stack.pop();
      continue;
    }
    const p = g.prods[cell[0]];
    rows.push({ ...row, out: ruleS(p), kind: "apply", X, a });
    stack.pop();
    for (let i = p.rhs.length - 1; i >= 0; i--) stack.push(p.rhs[i]);
  }
  return rows;
}
function traceRows(name) {
  const [g, input, panic] = TRACES[name];
  const an = AN[g];
  if (panic) return panicRows(an, input);
  return GE.ll1Trace(an.g, an.ll, input).map((r) => {
    const stack = r.stack.split(" ");
    const inp = r.input.split(" ");
    let out = r.action, kind = r.kind;
    if (r.action.startsWith("apply ")) {
      const p = an.g.prods[an.ll.table[r.cell[0]][r.cell[1]][0]];
      out = ruleS(p); kind = "apply";
    } else if (r.action.startsWith("match")) kind = "match";
    else if (r.action === "accept") kind = "acc";
    else if (r.action.startsWith("error: M[")) out = `Error: M[${pr(r.action.slice(9).split(",")[0])}, ${inp[0]}] is empty`;
    return { stack, input: inp, out, kind, X: stack.at(-1), a: inp[0] };
  });
}
const stackStr = (st) => "$" + st.slice(1).map(pr).join("");
const inputStr = (inp) => inp.join("");
const lookup = (row) =>
  row.kind === "apply" ? `M[${pr(row.X)}, ${row.a}] = ${row.out}`
  : row.kind === "match" ? `top ${row.a} = lookahead ${row.a}: match`
  : row.kind === "acc" ? "top $ and lookahead $: accept"
  : row.out;

const SKX = (k) => 60 + 66 * k, SKY = 100;
const INX = (k) => 560 + 68 * k;
const LIVE_COLS = { st: 80, in: 330, out: 580, hy: 232, y0: 275, dy: 40 };
// Live view: stack chips (top on the right), input chips, and the lookup line.
function liveView(name, rowIdx) {
  const rows = traceRows(name);
  const r = rows[rowIdx - 1];
  const toks = rows[0].input;
  const consumed = toks.length - r.input.length;
  const items = [label("sk-lbl", "stack (top on the right)", 196, 40)];
  for (let k = 0; k < 6; k++) items.push(chip("sk" + k, r.stack[k] ? pr(r.stack[k]) : "", SKX(k), SKY, { w: 60, ...(r.stack[k] ? {} : H) }));
  items.push(label("in-lbl", "input", (INX(0) + INX(toks.length - 1)) / 2, 40));
  toks.forEach((t, k) => items.push(chip("in" + k, t, INX(k), SKY, { w: 60, ...(k < consumed ? { tone: "muted" } : {}) })));
  items.push(code("look", "", 500, 172, { w: 680, hidden: true }));
  return items;
}
// Moves that turn the live view from row i's configuration into row i+1's.
function liveStep(name, i) {
  const rows = traceRows(name);
  const a = rows[i - 1], b = rows[i];
  const moves = [set("look", lookup(a)), appear("look")];
  if (!b) return moves;
  const toks = rows[0].input;
  for (let k = 0; k < 6; k++) {
    const x = a.stack[k], y = b.stack[k];
    if (y !== undefined && y !== x) { moves.push(set("sk" + k, pr(y))); if (x === undefined) moves.push(appear("sk" + k)); }
    if (y === undefined && x !== undefined) moves.push(hide("sk" + k));
  }
  const ca = toks.length - a.input.length, cb = toks.length - b.input.length;
  for (let k = ca; k < cb; k++) moves.push(unmark("in" + k), dim("in" + k));
  if (cb !== ca && cb < toks.length) moves.push(mark("in" + cb));
  return moves;
}
const lookMark = (name, i) => {
  const rows = traceRows(name);
  return mark("in" + (rows[0].input.length - rows[i - 1].input.length));
};
// Rows window. rows from..to are hidden (revealed one per Continue); `prev` earlier rows are shown muted.
function rowEls(name, from, to, prev, cols, blanks = []) {
  const rows = traceRows(name);
  const items = [
    label(`hd-st`, "Stack", cols.st + 30, cols.hy), label(`hd-in`, "Input", cols.in + 30, cols.hy), label(`hd-out`, "Output", cols.out + 36, cols.hy),
  ];
  const first = Math.max(1, from - prev);
  for (let i = first; i <= to; i++) {
    const r = rows[i - 1];
    const y = cols.y0 + cols.dy * (i - first);
    const o = i < from ? { tone: "muted" } : H;
    const out = blanks.includes(i) ? "?" : r.out;
    const w = n(r.out) * 12; // wide enough for the real output, even while it shows "?"
    items.push(textL(`r.${name}.${i}.st`, stackStr(r.stack), cols.st, y, o), textL(`r.${name}.${i}.in`, inputStr(r.input), cols.in, y, o),
      text(`r.${name}.${i}.out`, out, cols.out + w / 2, y, { ...o, w }));
  }
  return items;
}
const rowIds = (name, i) => [`r.${name}.${i}.st`, `r.${name}.${i}.in`, `r.${name}.${i}.out`];
// A whole live trace scene: one reveal per row, with the text for each row.
function traceStage(name, from, to, prev) {
  return st(liveView(name, from), rowEls(name, from, to, prev, LIVE_COLS));
}
const traceReveal = (name, i, txt, first, hinglish) => R(txt, [appear(rowIds(name, i)), first ? lookMark(name, i) : null, liveStep(name, i)], hinglish);

// ======================================================================
// C1 · Top-down parsing and the cost of guessing
// ======================================================================
const TINY1 = "S → aBa", TINY2 = "B → bB | ε";
const treeEls = () => [
  codeL("g1", TINY1, 24, 50), codeL("g2", TINY2, 24, 115),
  label("form-lbl", "string so far", 130, 250), code("form", "S", 130, 300, { w: 140 }),
  chip("t-S", "S", 620, 50),
  chip("t-a1", "a", 440, 150, H), chip("t-B1", "B", 620, 150, H), chip("t-a2", "a", 880, 150, H),
  chip("t-b1", "b", 560, 250, H), chip("t-B2", "B", 700, 250, H),
  chip("t-b2", "b", 650, 350, H), chip("t-B3", "B", 790, 350, H),
  chip("t-e", "ε", 790, 450, H),
  label("in-lbl", "input", 330, 545),
  chip("i0", "a", 440, 545), chip("i1", "b", 560, 545), chip("i2", "b", 650, 545), chip("i3", "a", 880, 545),
];
C("c01", "Top-down parsing and the cost of guessing",
  "Top-down parsing starts at the start symbol and builds a leftmost derivation; backtracking (undo a choice, move the input back) works but is slow, so it is avoided.",
  [
    S("c01-why", "why", "The parser has to choose a rule",
      st(codeL("g1", TINY1, 60, 150), codeL("g2", TINY2, 60, 230),
        label("in-lbl", "tokens from the lexer", 690, 110), chip("i0", "a", 600, 170), chip("i1", "b", 660, 170), chip("i2", "b", 720, 170), chip("i3", "a", 780, 170),
        label("q", "can the rules make exactly this row?", 500, 360, { tone: "look", hidden: true }),
        label("choice", "B has two rules: which one?", 300, 470, { tone: "trap", hidden: true })),
      [
        R("In block 04 you used grammar rules to make strings. A parser works the other way round. The lexer hands it a row of tokens, like `a b b a`. The parser must show that the rules can make exactly that row.", [appear("q")]),
        R("It starts from S and replaces one placeholder at a time. When a placeholder has two rules, like B here, it ==must choose one==. Choosing well, without guessing, is what this whole block is about.", [appear("choice"), mark("g2")]),
      ], { legacyStep: 1, source: "Lecture 10 pp. 1, 11" }),
    S("c01-build", "build", "Grow the tree from S downward",
      st(treeEls()),
      [
        R("Start at the top. S has one rule, `S → aBa`, so S grows three branches. The first `a` agrees with the first token.",
          [appear("t-a1", "t-B1", "t-a2"), arrow("t-S", "t-a1"), arrow("t-S", "t-B1"), arrow("t-S", "t-a2"), set("form", "aBa"), dim("i0")]),
        R("Now expand ==the leftmost placeholder==, B. The next token is `b`, so pick `B → bB`.",
          [mark("t-B1"), appear("t-b1", "t-B2"), arrow("t-B1", "t-b1"), arrow("t-B1", "t-B2"), set("form", "abBa"), dim("i1")]),
        R("The new B is now leftmost. The next token is `b` again, so pick `B → bB` once more.",
          [unmark("t-B1"), mark("t-B2"), appear("t-b2", "t-B3"), arrow("t-B2", "t-b2"), arrow("t-B2", "t-B3"), set("form", "abbBa"), dim("i2")]),
        R("Now the next token is the final `a`, and `bB` cannot start with `a`. So B takes its empty rule and ++vanishes++. The leaves read `a b b a`.",
          [unmark("t-B2"), appear("t-e"), arrow("t-B3", "t-e"), set("form", "abba"), dim("i3")]),
      ], { legacyStep: 3, source: "Lecture 10 pp. 1, 11–12 (S → aBa, B → bB | ε on abba)" }),
    S("c01-build2", "build", "A wrong guess costs time",
      st(codeL("r1", "S → aBc", 24, 50), codeL("r2", "B → bc | b", 24, 110),
        label("in-lbl", "input", 560, 60), chip("i0", "a", 640, 60), chip("i1", "b", 720, 60), chip("i2", "c", 800, 60),
        label("try1", "try 1", 250, 160, H), chip("x-S", "S", 250, 215, H), chip("x-a", "a", 130, 310, H), chip("x-B", "B", 250, 310, H), chip("x-c", "c", 370, 310, H),
        chip("x-b2", "b", 190, 410, H), chip("x-c2", "c", 310, 410, H), label("fail", "✗ S finds no c left", 250, 490, { tone: "trap", hidden: true }),
        label("try2", "try 2", 720, 160, H), chip("y-S", "S", 720, 215, H), chip("y-a", "a", 600, 310, H), chip("y-B", "B", 720, 310, H), chip("y-c", "c", 840, 310, H),
        chip("y-b", "b", 720, 410, H), label("ok", "✓ success", 720, 490, { tone: "reason", hidden: true })),
      [
        R("Your teacher's harder example: `S → aBc`, where B is `bc` or `b`, on input `a b c`. After `a`, B must choose. Say it tries `bc` first, eating `b` and `c`.",
          [appear("try1", "x-S", "x-a", "x-B", "x-c", "x-b2", "x-c2"), arrow("x-S", "x-a"), arrow("x-S", "x-B"), arrow("x-S", "x-c"), arrow("x-B", "x-b2"), arrow("x-B", "x-c2"), dim("i0", "i1", "i2")]),
        R("But S still needs its final `c`, and the input is used up. !!Dead end.!! The parser must undo B's choice and move its pointer back to `b`.",
          [appear("fail"), mark("x-c"), undim("i1", "i2")], "Galat mod liya? Wapas jao, phir try karo."),
        R("Try 2: `B → b`. It eats `b`, and S matches the `c`. Success, after wasted work. In big grammars these retries pile up.",
          [dim("try1", "x-S", "x-a", "x-B", "x-c", "x-b2", "x-c2", "fail"), appear("try2", "y-S", "y-a", "y-B", "y-c", "y-b", "ok"), arrow("y-S", "y-a"), arrow("y-S", "y-B"), arrow("y-S", "y-c"), arrow("y-B", "y-b"), dim("i1", "i2")]),
      ], { legacyStep: 6, source: "Lecture 10 p. 2 (S → aBc, B → bc | b on abc)" }),
    S("c01-name1", "name", "Name it: terminal, non-terminal, start symbol",
      st(code("g1", TINY1, 500, 170), code("g2", TINY2, 500, 250),
        label("lt", "a, b: terminals", 250, 390, { tone: "look", hidden: true }), label("ln", "S, B: non-terminals", 750, 390, { tone: "look", hidden: true }),
        label("ls", "S: start symbol", 500, 470, { tone: "look", hidden: true })),
      [
        R("Quick names from block 04. Real tokens, like `a` and `b`, are **terminals**. Placeholders, like S and B, are **non-terminals**. Every non-terminal must be replaced before the end.", [appear("lt", "ln")]),
        R("S, where every tree begins, is the **start symbol**. A line like `B → bB | ε` lists two rules for B, separated by the bar `|`. ε is the empty rule: B becomes nothing.", [appear("ls")]),
      ], { legacyStep: 2, source: "Lecture 10 p. 1; block 04" }),
    S("c01-name2", "name", "Name it: leftmost derivation, top-down parsing, backtracking",
      st(code("der", "S ⇒ aBa ⇒ abBa ⇒ abbBa ⇒ abba", 500, 160, H),
        box("td", "root first, then down to the leaves", 500, 290, { w: 520, hidden: true }),
        box("bt", "undo, move input back, retry", 500, 420, { w: 520, tone: "trap", hidden: true })),
      [
        R("Replacing the leftmost non-terminal at every step gives a **leftmost derivation**: S ⇒ aBa ⇒ abBa ⇒ abbBa ⇒ abba.", [appear("der")]),
        R("Building the tree this way, from the start symbol down to the leaves, is **top-down parsing**.", [appear("td")]),
        R("Undoing a wrong choice and moving the input pointer back is **backtracking**. Your teacher's slide says it is not efficient, so real parsers avoid it.", [appear("bt")]),
      ], { legacyStep: 7, source: "Lecture 10 pp. 1–2" }),
    S("c01-check", "check", "Check: after the dead end",
      st(codeL("r1", "S → aBc", 300, 200), codeL("r2", "B → bc | b", 300, 280), code("inp", "input: a b c", 500, 400)),
      [R("Look again at the two trees for input `a b c` before you answer.")],
      {
        legacyStep: 6,
        check: {
          prompt: "In the `abc` example, what did the parser do when try 1 hit the dead end?",
          options: ["It reported a syntax error and stopped at once.", "It moved its input pointer back to `b` and tried `B → b`.", "It skipped the missing `c` and accepted the input."],
          answer: 1,
          why: "Try 1 let B take `bc`, so S found no `c` left. That was not yet an error, because B still had an untried rule. The parser undid B's choice, moved the pointer back to `b` and tried `B → b`. Then S matched `c`. This undo-and-retry is backtracking.",
          wrong: {
            0: "B still had an untried rule, `B → b`. Giving up would reject an input the grammar can make.",
            2: "A parser never skips a token the rule needs. It retried B's other rule instead.",
          },
        },
      }),
    S("c01-exam", "exam", "Exam line: top-down and backtracking",
      st(code("e1", "top-down: start symbol → leaves", 500, 200), code("e2", "leftmost derivation", 500, 290), code("e3", "backtracking: slow, avoided", 500, 380, { tone: "trap" })),
      [
        R("[[MCQ: top-down parsing starts from the start symbol and builds a leftmost derivation.]] A distractor may say it starts from the leaves. That is bottom-up parsing, block 06."),
        R("[[2 marks: why is backtracking avoided?]] It rewinds the input and retries rules, which wastes time. Next we build a parser that never needs it."),
      ], { legacyStep: 8, source: "Lecture 10 pp. 1–3" }),
  ]);

// ======================================================================
// C2 · Predict with one token: recursive descent
// ======================================================================
const procLines = (hidden6 = true) => [
  codeL("l1", "proc A {", 80, 90), codeL("l2", "case next token of", 130, 160),
  codeL("l3", "'a': match a; call B; match b", 180, 230), codeL("l4", "'b': match b; call A; call B", 180, 300),
  codeL("l6", "other token: return   (only if A → ε)", 180, 370, hidden6 ? { tone: "reason", hidden: true } : { tone: "reason" }),
  codeL("l5", "}", 80, 440),
];
C("c02", "Predict with one token: recursive descent",
  "Recursive descent: one procedure per non-terminal; a predictive parser picks the rule from one lookahead token, with no backtracking.",
  [
    S("c02-why", "why", "Can the parser check before it chooses?",
      st(code("g", "A → aBb | bAB", 500, 120),
        chip("ka", "a", 300, 300, H), chip("kb", "b", 700, 300, H),
        box("r1", "rule 1: aBb", 300, 440, { w: 240, hidden: true }), box("r2", "rule 2: bAB", 700, 440, { w: 240, hidden: true })),
      [
        R("Backtracking was slow because the parser guessed first and checked later. Can it check first? Look at `A → aBb | bAB`. Rule 1 begins with `a`. Rule 2 begins with `b`.", [mark("g")]),
        R("So the parser can ==peek at the next token== before choosing. If it is `a`, only rule 1 can work. If it is `b`, only rule 2 can. No guess, so nothing to undo.",
          [appear("ka", "kb", "r1", "r2"), arrow("ka", "r1"), arrow("kb", "r2")]),
      ], { legacyStep: 4, source: "Lecture 10 pp. 5–6" }),
    S("c02-build", "build", "One procedure per non-terminal",
      st(procLines().map((e) => (["l1", "l2", "l3", "l4", "l5"].includes(e.id) ? { ...e, hidden: true } : e)),
        label("note", "terminal → match · non-terminal → call", 500, 540, { tone: "reason", hidden: true })),
      [
        R("Turn the grammar into small procedures, ==one for each non-terminal==. Procedure A starts by looking at the next token.", [appear("l1", "l2", "l5")]),
        R("Case `a`: walk along `aBb`. A terminal means match: check the token, then move on. A non-terminal means call its procedure.", [appear("l3", "note")]),
        R("Case `b`: match `b`, call A, call B. Each case is one rule's right side, read in order.", [appear("l4")]),
        R("Her next slide has an empty rule: `A → aA | bB | ε`. Then one more case matches nothing and returns. Use it when the next token ++can come right after A++.", [appear("l6")]),
      ], { legacyStep: 4, source: "Lecture 10 pp. 5–7" }),
    S("c02-name", "name", "Name it: lookahead, recursive descent, predictive parser",
      st(procLines(), label("rule", "(non-terminal, lookahead) → one rule", 500, 540, { tone: "look", hidden: true })),
      [
        R("The next token, which the parser peeks at but does not use up, is the **lookahead**.", [mark("l2")]),
        R("Writing the parser as one procedure per non-terminal is **recursive descent**. When the lookahead always decides the rule, so it never backtracks, the parser is a **predictive parser**."),
        R("Later we swap the procedures for a stack and a chart. The decision stays the same: a non-terminal plus a lookahead gives one rule.", [appear("rule")], "Ek token aage dekho, phir rule chuno."),
      ], { legacyStep: 5, source: "Lecture 10 pp. 5–8; Notebook §2.12" }),
    S("c02-exam", "exam", "Exam line: write the procedure",
      st(procLines()),
      [
        R("[[Short answer: write the recursive-descent procedure for `A → aBb | bAB`.]] One `proc A`, one case per rule, chosen by the current token."),
        R("Terminals are matched, non-terminals are called. Her slide's wording is safe to copy: 'match the current token with a, and move to the next token'."),
      ], { legacyStep: 5, source: "Lecture 10 pp. 5–6" }),
  ]);

// ======================================================================
// C3 · Make the grammar ready
// ======================================================================
C("c03", "Make the grammar ready",
  "Eliminate left recursion with A → βA′, A′ → αA′ | ε; left factor shared prefixes. The expression grammar becomes E → TE′, E′ → +TE′ | ε, T → FT′, T′ → *FT′ | ε, F → (E) | id.",
  [
    S("c03-why", "why", "Why E → E + T loops forever",
      st(code("g", "E → E + T | T", 500, 60),
        codeL("e0", "proc E: call E …", 150, 160, H), codeL("e1", "proc E: call E …", 220, 230, H), codeL("e2", "proc E: call E …", 290, 300, H),
        label("dots", "… forever", 520, 370, { tone: "trap", hidden: true }),
        label("in-lbl", "input", 640, 470), chip("i0", "id", 720, 470), chip("i1", "+", 790, 470), chip("i2", "id", 860, 470),
        label("ptr", "▲ pointer never moves", 760, 540, { tone: "trap", hidden: true })),
      [
        R("Now your teacher's expression grammar: `E → E + T | T`, `T → T * F | F`, `F → (E) | id`. Write proc E for rule 1. Its very first step is `call E`.", [appear("e0"), mark("i0")]),
        R("That call starts proc E again, whose first step is `call E` again, and so on. !!No token is ever matched!!, so the input pointer never moves. The parser loops forever.", [appear("e1", "e2", "dots", "ptr")]),
        R("Rule 2 does not rescue us either. Both rules of E can begin with `id` (through `F → id`), so peeking at one token cannot choose between them."),
      ], { legacyStep: 9, source: "Lecture 10 p. 13; block 04" }),
    S("c03-build", "build", "Rewrite E and T",
      st(label("bl", "before", 160, 30), label("al", "after", 700, 30),
        codeL("o1", "E → E + T | T", 30, 110), codeL("o2", "T → T * F | F", 30, 270), codeL("o3", "F → ( E ) | id", 30, 430),
        codeL("n1", "E → TE′", 560, 80, H), codeL("n2", "E′ → +TE′ | ε", 560, 150, H),
        codeL("n3", "T → FT′", 560, 240, H), codeL("n4", "T′ → *FT′ | ε", 560, 310, H), codeL("n5", "F → (E) | id", 560, 430, H),
        label("ready", "ready for a predictive parser", 700, 530, { tone: "reason", hidden: true })),
      [
        R("`E → E + T | T` really makes one T, then any number of `+ T`. Say that directly: E is a T followed by a tail, E′.", [mark("o1"), appear("n1")]),
        R("The tail either adds one more `+T` and repeats, or stops. So `E′ → +TE′ | ε`. ++The ε is how the repeating ends.++", [appear("n2")]),
        R("T has the same shape with `* F`: `T → FT′` and `T′ → *FT′ | ε`. F stays as it is.", [unmark("o1"), dim("o1"), mark("o2"), appear("n3", "n4", "n5")]),
        R("No two rules of one non-terminal begin the same way now, so nothing needs pulling out. This is our grammar from here on.", [unmark("o2"), dim("o2", "o3"), appear("ready")]),
      ], { legacyStep: 11, source: "Lecture 10 p. 13" }),
    S("c03-name", "name", "Name it: left recursion, left factoring",
      st(code("f1", "A → Aα | β", 500, 120), code("f2", "A → βA′    A′ → αA′ | ε", 500, 200),
        code("f3", "A → αβ₁ | αβ₂", 500, 340, H), code("f4", "A → αA′    A′ → β₁ | β₂", 500, 420, H)),
      [
        R("A rule whose right side starts with its own left side, like `E → E + T`, is **left recursion**. In `A → Aα | β`, α is the part that repeats and β is how A can start. The fix: `A → βA′` with `A′ → αA′ | ε`.", [mark("f2")]),
        R("Pulling a shared start α out of two rules is **left factoring**: `A → αβ₁ | αβ₂` becomes `A → αA′` with `A′ → β₁ | β₂`. You met both in block 04.",
          [unmark("f2"), appear("f3", "f4")], "Pehle grammar ready karo, phir sets banao."),
      ], { legacyStep: 13, source: "Lecture 10 pp. 3, 13; Notebook §§2.10–2.11" }),
    S("c03-watch", "watchout", "Watch out: two slips in the rewrite",
      st(label("wl", "wrong", 270, 120, { tone: "trap" }), label("rl", "right", 730, 120, { tone: "reason" }),
        code("w1", "E → E′T", 270, 210, { tone: "trap" }), code("r1", "E → TE′", 730, 210),
        code("w2", "E′ → +TE′", 270, 350, { tone: "trap", hidden: true }), code("r2", "E′ → +TE′ | ε", 730, 350, H)),
      [
        R("Slip 1: !!writing the new non-terminal first!!, as `E → E′T`. E′ starts with `+`, so E would have to begin with a plus sign. β goes first: `E → TE′`.", [mark("w1")]),
        R("Slip 2: !!forgetting `| ε`!! in the tail rule. Then E′ can never stop, and no finite input fits. Always end the tail rule with `| ε`.", [unmark("w1"), appear("w2", "r2"), mark("w2")]),
      ], { legacyStep: 13, source: "Notebook §2.10" }),
    S("c03-exam", "exam", "Exam line: part (i)",
      st(EXPR_RULES.map(([A, s], i) => code("x" + i, s, 500, 90 + 90 * i))),
      [
        R("[[(i) Eliminate left recursion: E → TE′, E′ → +TE′ | ε, T → FT′, T′ → *FT′ | ε, F → (E) | id.]] Write each rule on its own line."),
        R("The levels still encode precedence, as in block 04: `+` lives in E near the top, `*` one level deeper in T, so `*` is done first."),
      ], { legacyStep: 13, source: "Lecture 10 p. 13; Notebook §2.5" }),
  ]);

// ======================================================================
// C4 · FIRST: which tokens can start it
// ======================================================================
const firstRows = (labelFn, prefill = {}) => EXPR_RULES.map(([A]) => setRow("first", "expr", A, EY[A], labelFn(A), prefill[A] || []));
const startLbl = (A) => `start(${pr(A)})`;
const firstLbl = (A) => `FIRST(${pr(A)})`;
const ROW_FIRST_DONE = { F: ["(", "id"], "T'": ["*", "ε"], "E'": ["+", "ε"] };
const c04b1 = flyer();
const c04b1m = {
  F: [c04b1.go("first", "expr", "F", 0, "(", ...fromRule("F", "(")), c04b1.go("first", "expr", "F", 1, "id", ...fromRule("F", "id"))],
  Tp: [c04b1.go("first", "expr", "T'", 0, "*", ...fromRule("T'", "*")), c04b1.go("first", "expr", "T'", 1, "ε", ...fromRule("T'", "ε"))],
  Ep: [c04b1.go("first", "expr", "E'", 0, "+", ...fromRule("E'", "+")), c04b1.go("first", "expr", "E'", 1, "ε", ...fromRule("E'", "ε"))],
};
const c04b2 = flyer();
const c04b2T = [0, 1].map((k) => c04b2.go("first", "expr", "T", k, ["(", "id"][k], slotX(k), EY.F));
const c04b2E = [0, 1].map((k) => c04b2.go("first", "expr", "E", k, ["(", "id"][k], slotX(k), EY.T));
C("c04", "FIRST: which tokens can start it",
  "FIRST(α) = the terminals that can begin a string derived from α, plus ε if α can derive ε. FIRST(E) = FIRST(T) = FIRST(F) = {(, id}, FIRST(E′) = {+, ε}, FIRST(T′) = {*, ε}.",
  [
    S("c04-why", "why", "What can a non-terminal start with?",
      st(codeL("g2", TINY2, 60, 120), codeL("g3", "E → TE′", 60, 330),
        label("q1", "starts with b: easy", 560, 120, { tone: "reason", hidden: true }), label("q2", "starts with T: which tokens?", 600, 330, { tone: "look", hidden: true })),
      [
        R("In proc B for `B → bB | ε`, the parser chose `bB` when the next token was `b`. That was easy: `bB` visibly starts with `b`.", [appear("q1")]),
        R("But in the expression grammar, `E → TE′` starts with T, not a token. Which tokens can a T start with? We need, for every non-terminal, ==a list of the tokens its strings can begin with==.", [appear("q2"), mark("g3")]),
      ], { legacyStep: 17, source: "Lecture 10 pp. 15–17" }),
    S("c04-picture", "picture", "Picture the first word of a question",
      st(["who", "what", "where", "why", "how"].map((w, i) => chip("w" + i, w, 180 + 160 * i, 220, H)),
        code("ex", "where is the station", 500, 400, H), label("isq", "a question, from word one", 500, 480, { tone: "reason", hidden: true })),
      [
        R("Many English questions begin with one of a few words: who, what, where, why, how. If a sentence starts with 'where', you already know a question is coming.", [appear("w0", "w1", "w2", "w3", "w4"), appear("ex", "isq")]),
        R("We want the same kind of list for each non-terminal: the first tokens it can produce. Then one look at the next token tells the parser which rule is coming.", [mark("w2")], "Pehla shabd dekho, pehchaan lo."),
      ], { legacyStep: 17, source: "Analogy from the block 05 notes" }),
    S("c04-build", "build", "Rules that start with a token",
      st(exprRules(), firstRows(startLbl), c04b1.items),
      [
        R("Put each non-terminal's list beside its rules. Start with rules that ==begin with a token==. `F → (E) | id`: one rule starts with `(`, the other with `id`. Both go into F's list.", [mark("g.F"), c04b1m.F]),
        R("`T′ → *FT′ | ε`: the first rule starts with `*`. The second is ε, so T′ can produce nothing at all. We record that by writing ε in its list too.", [unmark("g.F"), mark("g.Tp"), c04b1m.Tp]),
        R("`E′ → +TE′ | ε` works the same way: `+`, and ε for the empty rule.", [unmark("g.Tp"), mark("g.Ep"), c04b1m.Ep]),
      ], { legacyStep: 18, source: "Lecture 10 pp. 16–17" }),
    S("c04-build2", "build", "Copy through the front symbol",
      st(exprRules(), firstRows(startLbl, ROW_FIRST_DONE), c04b2.items,
        label("stop", "F has no ε rule: stop at F", 400, 480, { tone: "reason", hidden: true })),
      [
        R("`T → FT′` starts with F. Whatever F can start with, T can start with. So copy F's list: `(` and `id`.", [mark("g.T"), c04b2T]),
        R("Do we also need T′'s list? Only if F could vanish and let T′ come first. F has no ε rule, so ++F always produces at least one token++. Stop at F.", [appear("stop")]),
        R("`E → TE′` is the same: copy T's list, and stop, because T cannot vanish either. Now all five lists are done.", [unmark("g.T"), mark("g.E"), c04b2E]),
      ], { legacyStep: 18, source: "Lecture 10 p. 17" }),
    S("c04-name", "name", "Name it: FIRST set",
      st(exprRules(), firstRows(startLbl, { ...ROW_FIRST_DONE, T: ["(", "id"], E: ["(", "id"] })),
      [
        R("Each list is a **FIRST set**. Here α means any string of grammar symbols, such as a right side. FIRST(α) holds the terminals that can begin a string made from α. If α can produce ε, ε joins too.",
          EXPR_RULES.map(([A]) => set(`n.first.expr.${symId(A)}`, firstLbl(A)))),
        R("For a terminal, FIRST is just itself: FIRST(id) = {id}. Your teacher's results: FIRST(E) = FIRST(T) = FIRST(F) = {(, id}, FIRST(E′) = {+, ε} and FIRST(T′) = {*, ε}."),
      ], { legacyStep: 20, source: "Lecture 10 pp. 15–17" }),
    S("c04-check", "check", "Check: a FIRST set",
      st(code("g", "X → yX | z", 500, 250)),
      [R("One non-terminal with two rules. Look at how each rule begins.")],
      {
        legacyStep: 18,
        check: {
          prompt: "What is FIRST(X) for `X → yX | z`?",
          options: ["{y, z}", "{y}", "{y, z, ε}"],
          answer: 0,
          why: "Rule 1 begins with the token `y`, and rule 2 begins with `z`, so both are in FIRST(X). ε would join only if X had a rule that can produce nothing. Neither rule can: each produces at least one token. So FIRST(X) = {y, z}.",
          wrong: {
            1: "`z` begins rule 2, so it belongs too. Every rule adds its own first token.",
            2: "ε needs a rule that can produce nothing. Both rules here produce at least one token.",
          },
        },
      }),
    S("c04-exam", "exam", "Exam line: part (ii), FIRST",
      st(code("x1", "FIRST(E) = FIRST(T) = FIRST(F) = { (, id }", 500, 180), code("x2", "FIRST(E′) = { +, ε }", 500, 280), code("x3", "FIRST(T′) = { *, ε }", 500, 380)),
      [
        R("[[(ii) FIRST of every non-terminal: one set per line, with ε written where it belongs.]] Work bottom-up: rules starting with tokens first, then the copies."),
        R("Also write FIRST of each right side, like FIRST(+TE′) = {+}. You will need them to fill the table."),
      ], { legacyStep: 20, source: "Lecture 10 p. 17" }),
  ]);

// ======================================================================
// C5 · ε lets FIRST pass through
// ======================================================================
const SAB_RULES = [["S", "S → AB"], ["A", "A → aA | ε"], ["B", "B → bB | c"]];
const SY = { S: 130, A: 250, B: 370 };
const sabRules = () => SAB_RULES.map(([A, s]) => codeL(`g.${A}`, s, RULE_L, SY[A]));
const sabFrom = (A, sym) => [symX(SAB_RULES.find((r) => r[0] === A)[1], sym, RULE_L), SY[A]];
const sabRows = (lbl, prefill = {}) => SAB_RULES.map(([A]) => setRow("first", "sab", A, SY[A], lbl(A), prefill[A] || []));
const c05b = flyer();
const c05AB = [
  c05b.go("first", "sab", "A", 0, "a", ...sabFrom("A", "a")), c05b.go("first", "sab", "A", 1, "ε", ...sabFrom("A", "ε")),
  c05b.go("first", "sab", "B", 0, "b", ...sabFrom("B", "b")), c05b.go("first", "sab", "B", 1, "c", ...sabFrom("B", "c")),
];
const c05S1 = c05b.go("first", "sab", "S", 0, "a", slotX(0), SY.A);
const c05S2 = [c05b.go("first", "sab", "S", 1, "b", slotX(0), SY.B), c05b.go("first", "sab", "S", 2, "c", slotX(1), SY.B)];
C("c05", "ε lets FIRST pass through",
  "In FIRST(Y₁Y₂…), move on to Y₂ only if Y₁ is nullable; add ε only if every symbol is nullable.",
  [
    S("c05-why", "why", "What if the front symbol can vanish?",
      st(sabRules(), label("q", "A can vanish: then what comes first?", 560, 250, { tone: "look", hidden: true })),
      [
        R("For FIRST(T) we stopped at F, because F cannot vanish. But what if the front symbol can vanish? Look at `S → AB`, where A has an ε rule.", [mark("g.S")]),
        R("If A produces nothing, the string made from S starts with ==whatever B starts with==. So FIRST(S) needs more than FIRST(A).", [appear("q")]),
      ], { legacyStep: 19, source: "New example (block 05 blueprint), engine-checked" }),
    S("c05-build", "build", "Pass through A into B",
      st(sabRules(), sabRows(firstLbl), c05b.items, label("noeps", "no ε: B never vanishes", 690, 480, { tone: "reason", hidden: true })),
      [
        R("First the easy rows. FIRST(A) = {a, ε}, from `aA` and the ε rule. FIRST(B) = {b, c}, from `bB` and `c`.", [c05AB]),
        R("Now `S → AB`. Take FIRST(A), but ==leave its ε behind==: just `a`.", [mark("g.S"), c05S1]),
        R("A can vanish, so step past it to B. Add FIRST(B): `b` and `c`.", [c05S2]),
        R("Does S get ε? Only if every symbol in `AB` can vanish. B cannot, so ++no ε for S++. FIRST(S) = {a, b, c}.", [appear("noeps")]),
      ], { legacyStep: 19, source: "New example (block 05 blueprint), engine-checked" }),
    S("c05-name", "name", "Name it: nullable",
      st(code("r", "FIRST(Y₁Y₂…Yₖ)", 500, 120),
        textL("s1", "1. add FIRST(Y₁) without ε", 220, 230, H), textL("s2", "2. Y₁ nullable? add FIRST(Y₂) without ε, and so on", 220, 300, H),
        textL("s3", "3. add ε only if every Yᵢ is nullable", 220, 370, H), code("eg", "FIRST(TE′) = { (, id }", 500, 480, H)),
      [
        R("A non-terminal that can produce ε, like A, E′ or T′, is **nullable**.", [mark("r")]),
        R("For a string of symbols Y₁Y₂…Yₖ: add FIRST(Y₁) without ε. If Y₁ is nullable, add FIRST(Y₂) without ε, and so on. Add ε only if every Yᵢ is nullable.", [appear("s1", "s2", "s3")]),
        R("The same rule gives FIRST of any string, such as a right side: FIRST(TE′) = {(, id}, because T is not nullable.", [unmark("r"), appear("eg")]),
      ], { legacyStep: 24, source: "Lecture 10 p. 16" }),
    S("c05-watch", "watchout", "Watch out: two FIRST slips",
      st(label("wl", "wrong", 270, 150, { tone: "trap" }), label("rl", "right", 730, 150, { tone: "reason" }),
        code("w1", "FIRST(S) = {a, ε}", 270, 250, { tone: "trap" }), code("r1", "FIRST(S) = {a, b, c}", 730, 250),
        code("w2", "FIRST(S) = {a, b, c, ε}", 270, 400, { tone: "trap", hidden: true })),
      [
        R("Slip 1: stopping at a nullable symbol, as in !!FIRST(S) = {a, ε}!!. That forgets that A can vanish and let B's tokens come first.", [mark("w1")]),
        R("Slip 2: copying ε along, as in !!FIRST(S) = {a, b, c, ε}!!. ε gets into FIRST(S) only when A and B can both vanish. B cannot, so FIRST(S) has no ε.", [unmark("w1"), appear("w2"), mark("w2")], "ε mila? Aage dekho. Sab gayab ho sakein, tabhi ε."),
      ], { legacyStep: 19, source: "Notebook §2.13" }),
    S("c05-check", "check", "Check: pass through two symbols",
      st(code("g1", "X → YZw", 500, 170), code("g2", "Y → y | ε", 500, 260), code("g3", "Z → z | ε", 500, 350)),
      [R("Step through `YZw` one symbol at a time, asking whether each can vanish.")],
      {
        legacyStep: 19,
        check: {
          prompt: "What is FIRST(X)?",
          options: ["{y, z, w}", "{y, ε}", "{y, z, w, ε}"],
          answer: 0,
          why: "Y gives `y`, and Y can vanish, so look at Z: add `z`. Z can vanish too, so look at `w`, a token: add `w` and stop. ε would need every symbol to vanish, but `w` is a token and never vanishes. So FIRST(X) = {y, z, w}.",
          wrong: {
            1: "Y is nullable, so you must step past it to Z, and past Z to `w`.",
            2: "`w` is a token and can never vanish, so ε cannot reach FIRST(X).",
          },
        },
      }),
    S("c05-exam", "exam", "Exam line: show the pass-through",
      st(code("x1", "A nullable ⇒ add FIRST(B)", 500, 220), code("x2", "B not nullable ⇒ stop, no ε", 500, 320)),
      [
        R("[[When a grammar has ε rules, show each pass-through step in FIRST.]] Writing 'A is nullable, so add FIRST(B)' earns the method marks."),
        R("Her Notebook chain example, §2.13, has three nullable symbols in a row. Use the same rule, one symbol at a time."),
      ], { legacyStep: 24, source: "Notebook §2.13" }),
  ]);

// ======================================================================
// C6 · FOLLOW: what can come right after (rules 1 and 2)
// ======================================================================
const afterLbl = (A) => `after(${pr(A)})`;
const followLbl = (A) => `FOLLOW(${pr(A)})`;
const followRows = (lbl, prefill = {}) => EXPR_RULES.map(([A]) => setRow("follow", "expr", A, EY[A], lbl(A), prefill[A] || []));
const c06b = flyer();
const c06m = {
  end: c06b.go("follow", "expr", "E", 0, "$", 500, 500),
  rp: c06b.go("follow", "expr", "E", 1, ")", ...fromRule("F", ")")),
  plus: c06b.go("follow", "expr", "T", 0, "+", ...fromRule("E'", "+")),
  star: c06b.go("follow", "expr", "F", 0, "*", ...fromRule("T'", "*")),
};
const RULE12 = { E: ["$", ")"], T: ["+"], F: ["*"] };
C("c06", "FOLLOW: what can come right after",
  "FOLLOW(A) = the terminals that can appear immediately after A. Rule 1: $ ∈ FOLLOW(start). Rule 2: for A → αBβ, add FIRST(β) − ε to FOLLOW(B).",
  [
    S("c06-why", "why", "When is it safe to vanish?",
      st(code("g1", TINY1, 260, 120), code("g2", TINY2, 260, 200),
        label("stk", "B is next", 700, 110), chip("nB", "B", 700, 170, { tone: "look" }),
        label("la", "next token", 860, 110), chip("na", "a", 860, 170),
        label("no", "FIRST(bB) = {b}: no a", 500, 330, { tone: "trap", hidden: true }),
        label("yes", "in S → aBa, B is followed by a", 500, 420, { tone: "reason", hidden: true })),
      [
        R("Back to `a b b a`. After both `b`s, B was next and the next token was `a`. FIRST(bB) = {b} has no `a`, so `bB` could not be the right choice.", [appear("no")]),
        R("So B took ε and vanished. That only works if `a` can ==come right after B==. In `S → aBa` it can: B is followed by `a`. The ε choice needs a list of such tokens.", [appear("yes")]),
      ], { legacyStep: 21, source: "Lecture 10 pp. 7, 11–12" }),
    S("c06-picture", "picture", "Picture the word after 'the'",
      st(chip("the", "the", 220, 250), chip("w1", "cat", 480, 170, H), chip("w2", "big", 480, 250, H), chip("w3", "run", 480, 330, H),
        label("ok", "can follow 'the'", 720, 210, { tone: "reason", hidden: true }), label("bad", "never after 'the'", 720, 330, { tone: "trap", hidden: true })),
      [
        R("In English, after 'the' you may see 'cat' or 'big', but never 'run'. If you meet 'the' followed by 'run', something is wrong.", [appear("w1", "w2", "w3", "ok", "bad")]),
        R("We want the same list for each non-terminal: the tokens that can come straight after it. For an ε rule, that list says when vanishing is safe.", [mark("w1", "w2")], "'the' ke baad kya aa sakta hai?"),
      ], { legacyStep: 21, source: "Analogy from the block 05 notes" }),
    S("c06-build", "build", "Look right of each non-terminal",
      st(exprRules(), followRows(afterLbl), c06b.items),
      [
        R("Every input ends with a special symbol, `$`, and E is where everything starts. So `$` can follow E.", [mark("n.follow.expr.E"), c06m.end]),
        R("Scan the right sides for E. In `F → (E)`, E is followed by `)`.", [unmark("n.follow.expr.E"), mark("g.F"), c06m.rp]),
        R("In `E → TE′`, T is followed by E′, so whatever E′ starts with can come after T. FIRST(E′) = {+, ε}: add `+`, but ++never ε++, which is not a token.", [unmark("g.F"), mark("g.E"), c06m.plus]),
        R("In `T → FT′`, F is followed by T′: add `*` from FIRST(T′).", [unmark("g.E"), mark("g.T"), c06m.star]),
        R("E′ and T′ stay empty: they only sit at the ends of rules. The next idea fills them.", [unmark("g.T"), mark("n.follow.expr.Ep", "n.follow.expr.Tp")]),
      ], { legacyStep: 21, source: "Lecture 10 pp. 18–19" }),
    S("c06-name", "name", "Name it: FOLLOW set, end marker",
      st(exprRules(), followRows(afterLbl, RULE12)),
      [
        R("Each list is a **FOLLOW set**. FOLLOW(A) holds the terminals that can appear immediately after A in some string the grammar makes.",
          EXPR_RULES.map(([A]) => set(`n.follow.expr.${symId(A)}`, followLbl(A)))),
        R("`$` is the **end marker**. Rule 1: put `$` in FOLLOW of the start symbol. Rule 2: for `A → αBβ`, with α before B and β after it, add FIRST(β) without ε to FOLLOW(B).", [], "ε kabhi FOLLOW mein nahi; $ kabhi FIRST mein nahi."),
      ], { legacyStep: 21, source: "Lecture 10 pp. 15, 18" }),
    S("c06-exam", "exam", "Exam line: say where each member came from",
      st(code("x1", "$ : E is the start symbol", 500, 180), code("x2", ") : F → (E)", 500, 270), code("x3", "+ : FIRST(E′) in E → TE′", 500, 360)),
      [
        R("[[FOLLOW: start with `$` in FOLLOW(start symbol), then look right of each non-terminal in every rule.]]"),
        R("Write where each member came from, like '`)` from F → (E)'. A marker can then give method marks even if one set ends up wrong."),
      ], { legacyStep: 25, source: "Lecture 10 p. 18" }),
  ]);

// ======================================================================
// C7 · FOLLOW rule 3
// ======================================================================
const c07b = flyer();
const FE = ["$", ")"];
const c07m = {
  Ep: FE.map((t, k) => c07b.go("follow", "expr", "E'", k, t, slotX(k), EY.E)),
  T: FE.map((t, k) => c07b.go("follow", "expr", "T", k + 1, t, slotX(k), EY.E)),
  Tp: ["+", ...FE].map((t, k) => c07b.go("follow", "expr", "T'", k, t, slotX(k), EY.T)),
  F: ["+", ...FE].map((t, k) => c07b.go("follow", "expr", "F", k + 1, t, slotX(k), EY.T)),
};
const remidRules = (x0 = 500, y0 = 150, dy = 80) => ["S → M | O", "M → iMeM | u", "O → iT", "T → MeO | S"].map((s, i) => code("rm" + i, s, x0, y0 + dy * i));
C("c07", "FOLLOW rule 3: copy from the left side",
  "Rule 3: for A → αB, or A → αBβ with β nullable, add FOLLOW(A) to FOLLOW(B). FOLLOW(E) = FOLLOW(E′) = {$, )}; FOLLOW(T) = FOLLOW(T′) = {+, ), $}; FOLLOW(F) = {+, *, ), $}.",
  [
    S("c07-why", "why", "What comes after E′?",
      st(code("g", "E → TE′", 500, 120), chip("t1", "T", 380, 280), chip("t2", "E′", 460, 280), chip("after", "$ or )", 640, 280, { w: 150, tone: "look", hidden: true }),
        label("bk", "everything that follows E", 520, 360, { tone: "reason", hidden: true }), label("van", "E′ can vanish", 460, 470, { tone: "reason", hidden: true })),
      [
        R("In `E → TE′`, nothing comes after E′ inside the rule. But E′ is the last part of E. So whatever comes after E must also come ==right after E′==.", [appear("after", "bk"), mark("t2")]),
        R("T is similar. After T comes E′, but E′ can vanish. When it does, T is the last part of E, and what follows E follows T too.", [unmark("t2"), appear("van"), mark("t1")]),
      ], { legacyStep: 22, source: "Lecture 10 pp. 18–19" }),
    S("c07-build", "build", "Copy FOLLOW sets down",
      st(exprRules(), followRows(followLbl, RULE12), c07b.items),
      [
        R("E′ ends `E → TE′`. Copy FOLLOW(E) = {$, )} into FOLLOW(E′).", [mark("g.E"), c07m.Ep]),
        R("T is followed by E′, which is nullable. So T also gets FOLLOW(E): FOLLOW(T) = {+, $, )}.", [c07m.T]),
        R("T′ ends `T → FT′`. Copy FOLLOW(T) into FOLLOW(T′): {+, $, )}.", [unmark("g.E"), mark("g.T"), c07m.Tp]),
        R("F is followed by T′, which is nullable. Add FOLLOW(T): FOLLOW(F) = {*, +, $, )}.", [c07m.F]),
        R("Run through every rule once more. `E′ → +TE′` copies FOLLOW(E′) into itself, which adds nothing. Nothing new appears, so the sets are finished. ++Repeat until nothing changes++ is part of the method.", [unmark("g.T")]),
      ], { legacyStep: 22, source: "Lecture 10 p. 19" }),
    S("c07-name", "name", "Name it: FOLLOW rule 3",
      st(code("r3", "A → αB   or   A → αBβ, β nullable", 500, 140), code("r3b", "FOLLOW(A) ⊆ FOLLOW(B)", 500, 230, { tone: "reason" }),
        textL("res1", "FOLLOW(E) = FOLLOW(E′) = { $, ) }", 260, 350, H), textL("res2", "FOLLOW(T) = FOLLOW(T′) = { +, ), $ }", 260, 410, H),
        textL("res3", "FOLLOW(F) = { +, *, ), $ }", 260, 470, H)),
      [
        R("Rule 3: for `A → αB`, or `A → αBβ` where β is nullable, add all of FOLLOW(A) to FOLLOW(B)."),
        R("Apply rules 1 to 3 again and again until no set changes. Your teacher's results match ours: FOLLOW(E) = FOLLOW(E′) = {$, )}, FOLLOW(T) = FOLLOW(T′) = {+, ), $} and FOLLOW(F) = {+, *, ), $}.", [appear("res1", "res2", "res3")]),
      ], { legacyStep: 23, source: "Lecture 10 pp. 18–19" }),
    S("c07-watch", "watchout", "Watch out: FOLLOW(T) is not just {+}",
      st(code("w", "FOLLOW(T) = { + }", 270, 220, { tone: "trap" }), code("r", "FOLLOW(T) = { +, ), $ }", 730, 220, { tone: "reason" }),
        code("q", "after FIRST(β): can β vanish?", 500, 400, H)),
      [
        R("The most common slip: !!FOLLOW(T) = {+}!!, stopping after rule 2. You took FIRST(E′) but forgot to ask whether E′ can vanish.", [mark("w")]),
        R("It can, so `$` and `)` from FOLLOW(E) reach T. After every FIRST(β), ask ++can β vanish?++ If yes, rule 3 applies too.", [unmark("w"), appear("q")], "β gayab ho sakta hai? Toh FOLLOW(A) bhi lo."),
      ], { legacyStep: 22, source: "Notebook §2.13" }),
    S("c07-try", "try", "Try it: FIRST and FOLLOW of any grammar",
      st([]),
      [R("This panel runs the same three rules on any grammar. Change the F rule to `F -> ( E ) | id | num`. Which FIRST sets gain `num`? Does any FOLLOW set change?")],
      { legacyStep: 23, widget: { kind: "grammar", ref: "expr", tab: "ff" } }),
    S("c07-check", "check", "Check: a FOLLOW set from the Re-Mid paper",
      st(remidRules()),
      [R("Find every place M appears on a right side, and look at what comes after it.")],
      {
        legacyStep: 25,
        source: "CD MidSem 2026 Written Set B, Q1",
        check: {
          prompt: "Re-Mid Set B printed this grammar, with FOLLOW(S) = {$}. What is FOLLOW(M)?",
          options: ["{e, $}", "{e}", "{e, $, u}"],
          answer: 0,
          why: "In `M → iMeM` and `T → MeO`, M is followed by `e`, so `e` joins (rule 2). M is also the last symbol of `S → M`, so FOLLOW(S) = {$} joins (rule 3). So FOLLOW(M) = {e, $}, exactly what the paper printed.",
          wrong: {
            1: "M is also the last symbol of `S → M`, so FOLLOW(S) = {$} joins by rule 3.",
            2: "`u` can start M. That puts it in FIRST(M), not FOLLOW(M).",
          },
        },
      }),
    S("c07-exam", "exam", "Exam line: the Re-Mid FOLLOW sets",
      st(code("x1", "FOLLOW(S) = {$}    FOLLOW(M) = {e, $}", 500, 220), code("x2", "FOLLOW(O) = {$}    FOLLOW(T) = {$}", 500, 320)),
      [
        R("[[Re-Mid Set B Q1 printed FOLLOW(S) = {$}, FOLLOW(M) = {e, $}, FOLLOW(O) = {$}, FOLLOW(T) = {$}.]] With rules 1 to 3 you can now compute those yourself."),
        R("A future paper may ask you to compute them instead of giving them. Show the rule used for each member."),
      ], { legacyStep: 25, source: "CD MidSem 2026 Written Set B, Q1 p. 1" }),
  ]);

// ======================================================================
// C8 · The LL(1) parsing table, cell by cell
// ======================================================================
const TINY_COLS = ["a", "b", "$"], TINY_NT = ["S", "B"];
const TINY_GRID = { hx: 260, x0: 400, dx: 190, cw: 170, hy: 120, y0: 200, dy: 90 };
const tinyGrid = (fill) => grid("tiny", TINY_NT, TINY_COLS, TINY_GRID, fill);
const reason = (y = 500, y2 = 565) => [code("why1", "", 500, y, { w: 860, hidden: true }), label("why2", "", 500, y2, { hidden: true, w: 700 })];
const say = (a, b) => [set("why1", a), set("why2", b), appear("why1", "why2")];
const headMarks = (g, A, cols) => [mark(`v.${g}.${symId(A)}`, ...cols.map((c) => `h.${g}.${symId(c)}`))];
const headUnmarks = (g, A, cols) => [unmark(`v.${g}.${symId(A)}`, ...cols.map((c) => `h.${g}.${symId(c)}`))];
const exprGrid = (fill) => grid("expr", EXPR_NT, EXPR_COLS, EXPR_GRID, fill);
const EXPR_EEP = fullFill("expr", ["E", "E'"], EXPR_COLS);
C("c08", "The LL(1) parsing table, cell by cell",
  "LL(1) table: rows = non-terminals, columns = terminals and $. A → α goes under FIRST(α); if ε ∈ FIRST(α), also under FOLLOW(A). Blank cells are error entries.",
  [
    S("c08-why", "why", "Answer every question in advance",
      st(tinyGrid(), label("q", "this non-terminal, this lookahead → which rule?", 500, 400, { tone: "look", hidden: true })),
      [
        R("The parser asks the same question at every step: this non-terminal is next, this is the lookahead, which rule? We can answer every such question before parsing starts, and write the answers in a chart.", [appear("q")]),
        R("One row per non-terminal. One column per terminal, plus `$`. Each cell will hold ==at most one rule==, or stay empty.", [mark("v.tiny.S", "v.tiny.B")]),
      ], { legacyStep: 26, source: "Lecture 10 p. 9" }),
    S("c08-picture", "picture", "Picture a railway enquiry chart",
      st(box("chart", "train 12951 + sleeper ticket → platform 3", 500, 230, { w: 640 }),
        label("row", "row = train", 300, 360, { tone: "reason", hidden: true }), label("col", "column = ticket", 500, 360, { tone: "reason", hidden: true }), label("cell", "cell = platform", 700, 360, { tone: "reason", hidden: true })),
      [
        R("At a railway enquiry counter, a chart on the wall says: for this train and this ticket, go to platform 3. The clerk never guesses or tries a platform first.", [mark("chart")]),
        R("Our chart works the same way. Row = the non-terminal on top, column = the token shown next, cell = the rule to use.", [appear("row", "col", "cell")], "Chart dekho, platform pakdo."),
      ], { legacyStep: 26, source: "Analogy from the block 05 notes" }),
    S("c08-build1", "build", "Fill the tiny table",
      st(codeL("g1", TINY1, 24, 40), codeL("g2", TINY2, 24, 100), tinyGrid(), reason(420, 490)),
      [
        R("`S → aBa`: FIRST(aBa) = {a}. So the rule goes in row S, column `a`. We call that cell M[S, a].", [headMarks("tiny", "S", ["a"]), fillCell("tiny", "S", "a"), say("FIRST(aBa) = { a }", "→ row S, column a")]),
        R("`B → bB`: FIRST(bB) = {b}. Row B, column `b`.", [headUnmarks("tiny", "S", ["a"]), headMarks("tiny", "B", ["b"]), fillCell("tiny", "B", "b"), say("FIRST(bB) = { b }", "→ row B, column b")]),
        R("`B → ε` starts with nothing, so FIRST cannot place it. It is used when B should vanish, so ++place it under FOLLOW(B) = {a}++: row B, column `a`.", [headUnmarks("tiny", "B", ["b"]), headMarks("tiny", "B", ["a"]), fillCell("tiny", "B", "a"), say("FOLLOW(B) = { a }", "→ row B, column a")]),
        R("The three other cells stay empty. An empty cell is a situation that never happens with correct input.", [headUnmarks("tiny", "B", ["a"]), dim(cid("tiny", "S", "b"), cid("tiny", "S", "$"), cid("tiny", "B", "$"))]),
      ], { legacyStep: 27, source: "Lecture 10 pp. 11, 20" }),
    S("c08-build2", "build", "Her table: rows E and E′",
      st(exprGrid(), reason()),
      [
        R("Now her table: rows E, E′, T, T′, F, and columns `id + * ( ) $` in her order. `E → TE′`: FIRST(TE′) = {(, id}, so two cells, row E under `id` and under `(`.",
          [headMarks("expr", "E", ["id", "("]), fillCell("expr", "E", "id"), fillCell("expr", "E", "("), say("FIRST(TE′) = { (, id }", "→ M[E, id] and M[E, (]")]),
        R("`E′ → +TE′`: FIRST(+TE′) = {+}. Row E′, column `+`.",
          [headUnmarks("expr", "E", ["id", "("]), headMarks("expr", "E'", ["+"]), fillCell("expr", "E'", "+"), say("FIRST(+TE′) = { + }", "→ M[E′, +]")]),
        R("`E′ → ε` goes by FOLLOW(E′) = {$, )}: row E′ under `)` and under `$`.",
          [headUnmarks("expr", "E'", ["+"]), headMarks("expr", "E'", [")", "$"]), fillCell("expr", "E'", ")"), fillCell("expr", "E'", "$"), say("ε rule: FOLLOW(E′) = { $, ) }", "→ M[E′, )] and M[E′, $]")]),
      ], { legacyStep: 28, source: "Lecture 10 pp. 13, 20" }),
    S("c08-build3", "build", "Her table: rows T, T′ and F",
      st(exprGrid(EXPR_EEP), reason()),
      [
        R("`T → FT′`: FIRST(FT′) = {(, id}. Row T under `id` and `(`.",
          [headMarks("expr", "T", ["id", "("]), fillCell("expr", "T", "id"), fillCell("expr", "T", "("), say("FIRST(FT′) = { (, id }", "→ M[T, id] and M[T, (]")]),
        R("`T′ → *FT′` goes under `*`. `T′ → ε` goes by FOLLOW(T′) = {+, ), $}: three cells.",
          [headUnmarks("expr", "T", ["id", "("]), headMarks("expr", "T'", ["*", "+", ")", "$"]), fillCell("expr", "T'", "*"), fillCell("expr", "T'", "+"), fillCell("expr", "T'", ")"), fillCell("expr", "T'", "$"), say("FIRST(*FT′) = { * }   ε rule: FOLLOW(T′)", "→ M[T′, *] · M[T′, +], M[T′, )], M[T′, $]")]),
        R("`F → (E)` goes under `(`, and `F → id` under `id`.",
          [headUnmarks("expr", "T'", ["*", "+", ")", "$"]), headMarks("expr", "F", ["(", "id"]), fillCell("expr", "F", "("), fillCell("expr", "F", "id"), say("FIRST((E)) = { ( }   FIRST(id) = { id }", "→ M[F, (] and M[F, id]")]),
        R("Every cell now holds at most one rule. The thirteen filled cells match her table on Lecture 10, page 13. The rest stay empty.", [headUnmarks("expr", "F", ["(", "id"])]),
      ], { legacyStep: 28, source: "Lecture 10 pp. 13, 20–21" }),
    S("c08-name", "name", "Name it: LL(1) parsing table, error entry",
      st(exprGrid(fullFill("expr", EXPR_NT, EXPR_COLS)), code("mm", "M[A, a]", 500, 510, H)),
      [
        R("This chart is the **LL(1) parsing table**, written M[A, a]: row A, column a.", [appear("mm")]),
        R("Algorithm: for each rule A → α, put it in M[A, a] for every terminal a in FIRST(α). If α can produce ε (ε is in FIRST(α)), also put it under every symbol of FOLLOW(A), `$` included."),
        R("Every empty cell is an **error entry**.", [mark(cid("expr", "E", "+"), cid("expr", "F", ")"))]),
      ], { legacyStep: 29, source: "Lecture 10 pp. 9, 20" }),
    S("c08-watch", "watchout", "Watch out: no ε column",
      st(label("wl", "wrong", 270, 130, { tone: "trap" }), label("rl", "right", 730, 130, { tone: "reason" }),
        code("w1", "column ε: E′ → ε", 270, 230, { tone: "trap" }), code("r1", "columns ) and $: E′ → ε", 730, 230),
        code("w2", "placed by FIRST(ε)", 270, 380, { tone: "trap", hidden: true }), code("r2", "placed by FOLLOW(E′)", 730, 380, H)),
      [
        R("!!There is no ε column.!! ε is not a token, so the parser never sees it as a lookahead. An ε rule goes under FOLLOW of its left side.", [mark("w1")]),
        R("And !!never place `E′ → ε` by FIRST!!: FIRST(ε) = {ε} gives no column at all. Only FOLLOW(E′) = {$, )} does.", [unmark("w1"), appear("w2", "r2")]),
      ], { legacyStep: 27, source: "Lecture 10 p. 20" }),
    S("c08-check", "check", "Check: place an ε rule",
      st(code("g", "T′ → *FT′ | ε", 500, 180), code("f", "FOLLOW(T′) = { +, ), $ }", 500, 300)),
      [R("Use the placement rule for a rule whose right side is ε.")],
      {
        legacyStep: 27,
        check: {
          prompt: "Where does `T′ → ε` go in her table?",
          options: ["M[T′, +], M[T′, )] and M[T′, $]", "M[T′, *] only", "In an ε column of row T′"],
          answer: 0,
          why: "T′ → ε can only produce ε, so FIRST gives it no column. The algorithm says: use FOLLOW(T′) = {+, ), $}. So the rule sits in three cells: M[T′, +], M[T′, )] and M[T′, $]. M[T′, *] holds T′ → *FT′, and there is no ε column.",
          wrong: {
            1: "M[T′, *] belongs to T′ → *FT′. The ε rule goes under FOLLOW(T′).",
            2: "There is no ε column: ε is never a lookahead token.",
          },
        },
      }),
    S("c08-exam", "exam", "Exam line: part (iii)",
      st(textL("t1", "rule → FIRST(right side) → cells", 200, 200), textL("t2", "E′ → ε → FOLLOW(E′) = {$, )} → M[E′, )], M[E′, $]", 200, 280), textL("t3", "empty cells = error entries", 200, 360)),
      [
        R("[[(iii) Construct the LL(1) parsing table: rows for non-terminals, columns for terminals and `$`, one rule per filled cell.]]"),
        R("A small placement list beside it, rule → FIRST → cells, shows your reasons. Leave the error entries blank, and check that each rule appears under every column it should."),
      ], { legacyStep: 29, source: "Lecture 10 pp. 13, 20–21" }),
  ]);

// ======================================================================
// C9 · Conflicts and the LL(1) condition
// ======================================================================
const DCOLS = ["a", "b", "e", "i", "t", "$"], DNT = ["S", "E", "C"];
const DGRID = { hx: 50, x0: 160, dx: 150, cw: 144, hy: 45, y0: 120, dy: 80 };
const dGrid = (fill) => grid("dangle", DNT, DCOLS, DGRID, fill);
const DRULES = ["S → iCtSE | a", "E → eS | ε", "C → b"];
C("c09", "Conflicts and the LL(1) condition",
  "A grammar is LL(1) when no table cell holds two rules. Dangling else: M[E, e] holds E → eS and E → ε (FIRST/FOLLOW conflict). Left factoring and removing left recursion are necessary, not sufficient.",
  [
    S("c09-why", "why", "What if a cell gets two rules?",
      st(DRULES.map((s, i) => code("d" + i, s, 500, 170 + 90 * i)),
        label("key", "i = if · t = then · e = else · C = condition", 500, 480, { hidden: true })),
      [
        R("So far no cell got two rules. What if one does? Then for that non-terminal and that lookahead, the parser ==has two choices== and must guess again."),
        R("Your teacher's if-statement grammar: `S → iCtSE | a`, `E → eS | ε`, `C → b`. Read `i` as if, `t` as then, `e` as else, and C as a condition. E is the optional else part.", [appear("key")]),
      ], { legacyStep: 30, source: "Lecture 10 p. 24; Lecture 11 p. 2" }),
    S("c09-build", "build", "Fill her if-grammar table",
      st(dGrid(), reason(400, 470), label("rules", "S → iCtSE | a    E → eS | ε    C → b", 500, 545)),
      [
        R("FOLLOW first. S is the start symbol: `$`. In `S → iCtSE`, S is followed by E, starting with `e`: add `e` (rule 2). E ends that rule, so FOLLOW(E) gets FOLLOW(S) (rule 3). Both are {$, e}.", [say("FOLLOW(S) = FOLLOW(E) = { $, e }", "e: FIRST(E) · E ends S → iCtSE")]),
        R("`E → eS`: FIRST(eS) = {e}. Row E, column `e`.", [headMarks("dangle", "E", ["e"]), set(cid("dangle", "E", "e"), "E→eS"), trace(cid("dangle", "E", "e")), say("FIRST(eS) = { e }", "→ M[E, e]")]),
        R("`E → ε` goes by FOLLOW(E) = {$, e}. Column `$` is free. But column `e` already holds `E → eS`! !!Two rules in one cell.!!",
          [headUnmarks("dangle", "E", ["e"]), headMarks("dangle", "E", ["$"]), fillCell("dangle", "E", "$"), fillCell("dangle", "E", "e"), mark(cid("dangle", "E", "e")), say("ε rule: FOLLOW(E) = { $, e }", "→ M[E, $] and M[E, e]: crowded!")]),
        R("The rest is calm: `S → iCtSE` under `i`, `S → a` under `a`, `C → b` under `b`. Only M[E, e] holds two rules.",
          [headUnmarks("dangle", "E", ["$"]), fillCell("dangle", "S", "i"), fillCell("dangle", "S", "a"), fillCell("dangle", "C", "b")]),
      ], { legacyStep: 31, source: "Lecture 10 p. 24; Lecture 11 p. 2" }),
    S("c09-name", "name", "Name it: conflict, LL(1) grammar, dangling else",
      st(dGrid(fullFill("dangle", DNT, DCOLS)), code("ll", "LL(1): Left to right · Leftmost · 1 lookahead", 500, 420, H)),
      [
        R("A cell with two rules is a **conflict**. A grammar whose table has none is an **LL(1) grammar**: input read Left to right, a Leftmost derivation, 1 token of lookahead.", [mark(cid("dangle", "E", "e")), appear("ll")]),
        R("M[E, e] mixes FIRST(eS) with FOLLOW(E): a **FIRST/FOLLOW conflict**. Two rules that start with the same token give a **FIRST/FIRST conflict**."),
        R("This if-grammar is the **dangling else**: one else, and two ifs it could belong to. Real parsers choose `E → eS`, so else joins the nearest if."),
      ], { legacyStep: 32, source: "Lecture 10 pp. 22, 24; Lecture 11 pp. 2–3; Notebook §2.14" }),
    S("c09-name2", "name", "Name it: her three conditions",
      st(code("pair", "two rules  A → α | β", 500, 90),
        textL("k1", "1. FIRST(α) and FIRST(β) share no terminal", 150, 200, H),
        textL("k2", "2. at most one of α, β can produce ε", 150, 280, H),
        textL("k3", "3. if β ⇒ ε, FIRST(α) shares no terminal with FOLLOW(A)", 150, 360, H),
        label("brk", "M[E, e] breaks condition 3", 500, 460, { tone: "trap", hidden: true })),
      [
        R("Her slide also states the test as conditions on any two rules of one non-terminal, A → α | β.", [mark("pair")]),
        R("Condition 1: FIRST(α) and FIRST(β) share no terminal. Condition 2: at most one of α and β can produce ε.", [unmark("pair"), appear("k1", "k2")]),
        R("Condition 3: if β can produce ε, FIRST(α) shares no terminal with FOLLOW(A). The dangling else breaks this one: `e` is in FIRST(eS) and in FOLLOW(E).", [appear("k3", "brk")]),
      ], { legacyStep: 32, source: "Lecture 10 p. 23" }),
    S("c09-watch", "watchout", "Watch out: left factored is not enough",
      st(remidRules(250, 150, 90), code("clash", "M[S, i]: S → M and S → O", 720, 290, { tone: "trap", hidden: true }),
        label("fi", "FIRST(M) and FIRST(O) both hold i", 720, 370, { hidden: true })),
      [
        R("!!Left factored does not mean LL(1).!! Re-Mid Set B's grammar was already left factored: `S → M | O`, `M → iMeM | u`, `O → iT`, `T → MeO | S`.", [mark("rm0")]),
        R("Yet FIRST(M) and FIRST(O) both contain `i`, so M[S, i] holds `S → M` and `S → O`. Removing left recursion and factoring are needed, but ++only the table decides++.", [appear("clash", "fi")], "Table banao, tabhi faisla karo."),
      ], { legacyStep: 32, source: "CD MidSem 2026 Written Set B, Q1 (engine: M[S, i], M[T, i], M[T, u] conflict)" }),
    S("c09-try", "try", "Try it: make a conflict appear and disappear",
      st([]),
      [R("Her if-grammar is loaded, and M[E, e] shows red. Delete `| ε` from E's rule: the conflict disappears, but now every if needs an else. Then try `S -> A a` with `A -> a | ε`.")],
      { legacyStep: 33, widget: { kind: "grammar", ref: "dangle", tab: "ll1" } }),
    S("c09-check", "check", "Check: find the conflict",
      st(code("g1", "S → Ac | d", 500, 220), code("g2", "A → d | ε", 500, 310)),
      [R("Work out FIRST of each right side and FOLLOW(A), then place the rules.")],
      {
        legacyStep: 34,
        check: {
          prompt: "Which cell of this grammar's table holds two rules?",
          options: ["M[S, d]", "M[A, d]", "M[A, c]"],
          answer: 0,
          why: "FIRST(Ac): A can start with `d`, or vanish and leave `c`, so it is {d, c}. FIRST(d) = {d}. Both S rules land in M[S, d], a FIRST/FIRST conflict. Row A is fine: `A → d` goes under `d`, and `A → ε` under FOLLOW(A) = {c}.",
          wrong: {
            1: "`A → ε` goes under FOLLOW(A) = {c}, not `d`, so M[A, d] has one rule.",
            2: "Only `A → ε` lands in M[A, c]. `A → d` goes under `d`.",
          },
        },
      }),
    S("c09-exam", "exam", "Exam line: part (iv), justify from the table",
      st(code("x1", "M[E, e] = { E → eS, E → ε }  ⇒  not LL(1)", 500, 220, { tone: "trap" }), code("x2", "no cell holds two rules  ⇒  LL(1)", 500, 330, { tone: "reason" })),
      [
        R("[[(iv) Is it LL(1)? Justify from the table by naming the cell.]] 'M[E, e] holds E → eS and E → ε, so not LL(1).' Or: 'no cell holds two rules, so it is LL(1).'"),
        R("Left-recursive, unfactored or ambiguous grammars are never LL(1). But fixing the first two does not guarantee it."),
      ], { legacyStep: 34, source: "Lecture 10 pp. 22–25" }),
  ]);

// ======================================================================
// C10 · The driver loop
// ======================================================================
const ab = traceRows("abba");
C("c10", "The driver loop: stack, input, table",
  "Driver loop: X = top, a = lookahead. X = a = $: accept. X = a: match (pop, advance). X non-terminal: replace X by M[X, a]'s right side, reversed, and output the rule. Otherwise error.",
  [
    S("c10-why", "why", "A stack instead of procedures",
      st(box("bin", "input:  a b b a $", 500, 70, { w: 360 }), box("bst", "stack:  $ S", 180, 300, { w: 240 }), box("btab", "table M", 500, 300, { w: 200 }), box("bout", "output", 820, 300, { w: 200 }),
        label("q", "what is still waiting to be matched", 200, 380, { tone: "reason", hidden: true })),
      [
        R("Recursive procedures remember what is left to do through their calls. A table-driven parser keeps that memory in a ==stack==: the symbols still waiting to be matched, in order.", [mark("bst"), appear("q")]),
        R("It reads the input left to right with a pointer, asks the table one question per step, and writes each rule it uses in an output column.", [unmark("bst"), arrow("bin", "btab"), arrow("bst", "btab"), arrow("btab", "bout")]),
      ], { legacyStep: 38, source: "Lecture 10 pp. 8–9" }),
    S("c10-build", "build", "The four moves",
      st(liveView("abba", 1),
        textL("a1", "1 · expand: non-terminal on top → use M[top, lookahead]", 120, 290, H),
        textL("a2", "2 · match: terminal on top = lookahead → pop, move on", 120, 360, H),
        textL("a3", "3 · accept: top is $ and lookahead is $", 120, 430, H),
        textL("a4", "4 · error: anything else", 120, 500, { tone: "trap", hidden: true })),
      [
        R("Start: the stack holds `$S`. Your teacher writes `$`, the bottom, on the left, so ++the top is on the right++: S.", [mark("sk1", "in0")]),
        R("Move 1, expand: a non-terminal on top? Look up M[top, lookahead]. Pop the top and push the rule's right side ==reversed==, so its first symbol lands on top.", [unmark("sk1"), appear("a1")]),
        R("Move 2, match: a terminal on top that equals the lookahead? Pop it and move the input pointer on.", [appear("a2")]),
        R("Move 3: both are `$`, so accept. Move 4: anything else, like an empty cell, is an error.", [appear("a3", "a4")]),
      ], { legacyStep: 38, source: "Lecture 10 pp. 9–10" }),
    S("c10-build2", "build", "Trace abba: rows 1 to 4",
      traceStage("abba", 1, 4, 0),
      [
        traceReveal("abba", 1, "Top S, lookahead `a`: M[S, a] = `S → aBa`. Pop S and push `aBa` reversed, so the first `a` is on top. Output the rule.", true),
        traceReveal("abba", 2, "Top `a` equals the lookahead `a`: match. Pop it, and the pointer moves to `b`."),
        traceReveal("abba", 3, "Top B, lookahead `b`: M[B, b] = `B → bB`. Pop B, push `B` and then `b`, so `b` is on top."),
        traceReveal("abba", 4, "Match `b`. The pointer moves to the second `b`."),
      ], { legacyStep: 39, source: "Lecture 10 pp. 11–12" }),
    S("c10-build3", "build", "Trace abba: rows 5 to 9",
      traceStage("abba", 5, 9, 2),
      [
        traceReveal("abba", 5, "Top B, lookahead `b` again: `B → bB` again.", true),
        traceReveal("abba", 6, "Match `b`. Now the lookahead is the last `a`."),
        traceReveal("abba", 7, "Top B, lookahead `a`: M[B, a] = `B → ε`. Pop B and push nothing. ++The input does not move.++"),
        traceReveal("abba", 8, "Match `a`. Only `$` is left, on the stack and in the input."),
        traceReveal("abba", 9, "Top `$`, lookahead `$`: accept. Read down, the outputs are the rules of the leftmost derivation."),
      ], { legacyStep: 40, source: "Lecture 10 pp. 11–12" }),
    S("c10-name", "name", "Name it: driver loop",
      st(code("loop", "top + lookahead → expand · match · accept · error", 500, 200),
        label("hd", "Stack | Input | Output", 500, 330, { tone: "look" }), code("same", "same loop, any grammar: only M changes", 500, 450, H)),
      [
        R("This repeated cycle, look at the top and the lookahead, then expand, match, accept or report an error, is the **driver loop**.", [mark("loop")]),
        R("It is the same program for every grammar; only the table changes. Her trace columns are Stack, Input and Output, in that order.", [unmark("loop"), appear("same")]),
      ], { legacyStep: 38, source: "Lecture 10 pp. 9–10, 14" }),
    S("c10-watch", "watchout", "Watch out: two trace slips",
      st(code("start", "$E  with  E → TE′", 500, 90), label("wl", "wrong", 270, 180, { tone: "trap" }), label("rl", "right", 730, 180, { tone: "reason" }),
        code("w1", "$TE′", 270, 260, { tone: "trap" }), code("r1", "$E′T", 730, 260),
        code("w2", "B → ε row: input a$ → $", 270, 420, { tone: "trap", hidden: true }), code("r2", "B → ε row: input stays a$", 730, 420, H)),
      [
        R("Slip 1: !!pushing in reading order!!. Expanding `$E` with `E → TE′` gives `$E′T`, with T on top, because T must be matched first. `$TE′` is wrong.", [mark("w1")]),
        R("Slip 2: !!moving the input on an expansion!!. Only a match moves the pointer. On the `B → ε` row, the input stayed `a$`.", [unmark("w1"), appear("w2", "r2"), mark("w2")], "Ulta push karo; input sirf match pe aage badhta hai."),
      ], { legacyStep: 39, source: "Lecture 10 pp. 10, 14" }),
    S("c10-check", "check", "Check: the stack after an expansion",
      st(code("s", "stack $E′T    lookahead id", 500, 220), code("m", "M[T, id] = T → FT′", 500, 320)),
      [R("Pop the top, then push the right side reversed.")],
      {
        legacyStep: 39,
        check: {
          prompt: "What is the stack after this move?",
          options: ["$E′T′F", "$E′FT′", "$FT′E′"],
          answer: 0,
          why: "The top is T, on the right. Pop it, leaving `$E′`. Push `FT′` reversed: first T′, then F. So the stack is `$E′T′F`, with F on top, ready to be expanded first. `$E′FT′` pushed in reading order, and `$FT′E′` put the new symbols under the old ones.",
          wrong: {
            1: "That pushes in reading order, so T′ would be on top. F must be on top, because it is matched first.",
            2: "New symbols go on top, at the right end, not under E′.",
          },
        },
      }),
    S("c10-exam", "exam", "Exam line: part (v), the trace layout",
      st(label("h1", "Stack", 220, 200), label("h2", "Input", 500, 200), label("h3", "Output", 780, 200),
        code("x1", "$S", 220, 270), code("x2", "w$", 500, 270), code("x3", "S → …", 780, 270), code("x4", "$", 220, 370), code("x5", "$", 500, 370), code("x6", "accept", 780, 370)),
      [
        R("[[(v) Parse the string: three columns, Stack | Input | Output. Start with `$S` and `w$`; the stack top is on the right.]]"),
        R("On match rows her Lecture 10 slide leaves Output blank, while Lecture 11 writes 'match a'. Either is accepted; we write 'match'."),
      ], { legacyStep: 40, source: "Lecture 10 p. 14; Lecture 11 pp. 6–7" }),
  ]);
void ab;

// ======================================================================
// C11 · Her trace of id+id
// ======================================================================
C("c11", "Her trace of id + id",
  "Lecture 10 p. 14: id+id takes 13 rows; each row is an expansion (output the rule, push reversed) or a match (pop, advance).",
  [
    S("c11-why", "why", "Thirteen rows, two kinds of move",
      st(code("inp", "input: id + id $", 500, 90),
        ["M[E, id] = E → TE′", "M[T, id] = T → FT′", "M[F, id] = F → id", "M[T′, +] = T′ → ε", "M[E′, +] = E′ → +TE′", "M[T′, $] = T′ → ε", "M[E′, $] = E′ → ε"]
          .map((s, i) => textL("cell" + i, s, i < 4 ? 90 : 560, 220 + 70 * (i % 4), H))),
      [
        R("Now her own trace, Lecture 10 page 14: the expression grammar on `id + id`. It takes thirteen rows, and every row is one of the moves you know."),
        R("The table answers each expansion. Seven cells do all the work here: three for the first `id`, two at the `+`, and two at the final `$`.", [appear("cell0", "cell1", "cell2", "cell3", "cell4", "cell5", "cell6")]),
      ], { legacyStep: 41, source: "Lecture 10 pp. 13–14" }),
    S("c11-build1", "build", "Rows 1 to 4: down to the first id",
      traceStage("idid", 1, 4, 0),
      [
        traceReveal("idid", 1, "Top E, lookahead `id`: M[E, id] = `E → TE′`. Pop E and push `TE′` reversed. T is on top.", true),
        traceReveal("idid", 2, "Top T, lookahead `id`: `T → FT′`. Now F is on top."),
        traceReveal("idid", 3, "Top F: M[F, id] = `F → id`. Push `id`."),
        traceReveal("idid", 4, "Top `id` equals the lookahead: match. The pointer moves to `+`."),
      ], { legacyStep: 41, source: "Lecture 10 p. 14" }),
    S("c11-build2", "build", "Rows 5 to 9: across the plus",
      traceStage("idid", 5, 9, 3),
      [
        traceReveal("idid", 5, "Top T′, lookahead `+`: M[T′, +] = `T′ → ε`. T′ vanishes, and the input stays.", true),
        traceReveal("idid", 6, "Top E′, lookahead `+`: `E′ → +TE′`. Pushed reversed, `+` lands on top."),
        traceReveal("idid", 7, "Match `+`."),
        traceReveal("idid", 8, "Top T, lookahead `id`: `T → FT′` again."),
        traceReveal("idid", 9, "Top F, lookahead `id`: `F → id`, exactly as for the first `id`. Notice the pattern: each `id` costs three rows, T, F, then the match."),
      ], { legacyStep: 41, source: "Lecture 10 p. 14" }),
    S("c11-build3", "build", "Rows 10 to 13: to accept",
      traceStage("idid", 10, 13, 4),
      [
        traceReveal("idid", 10, "Match `id`. Only `$` is left in the input.", true),
        traceReveal("idid", 11, "Top T′, lookahead `$`: M[T′, $] = `T′ → ε`."),
        traceReveal("idid", 12, "Top E′, lookahead `$`: `E′ → ε`."),
        traceReveal("idid", 13, "`$` on both sides: accept. Thirteen rows, exactly as on her slide.", false, "Har row: ya expand, ya match."),
      ], { legacyStep: 42, source: "Lecture 10 p. 14" }),
    S("c11-name", "name", "Name it: what the output column proves",
      st(code("d1", "E ⇒ TE′ ⇒ FT′E′ ⇒ idT′E′ ⇒ idE′", 500, 200), code("d2", "⇒ id+TE′ ⇒ id+FT′E′ ⇒ id+idT′E′ ⇒ … ⇒ id+id", 500, 290, H)),
      [
        R("Read the output column from top to bottom. The rules come in exactly the order a leftmost derivation uses them: E ⇒ TE′ ⇒ FT′E′ ⇒ idT′E′ ⇒ idE′, and so on.", [mark("d1")]),
        R("So a finished trace is a proof that the input fits the grammar. It also builds the parse tree from the top, one expansion per output rule.", [appear("d2")]),
      ], { legacyStep: 42, source: "Lecture 10 p. 9" }),
    S("c11-check", "check", "Check: the next output",
      st(code("s", "stack $E′T′    input +id$", 500, 250)),
      [R("The top is a non-terminal. Which cell does the parser look up?")],
      {
        legacyStep: 42,
        check: {
          prompt: "What does the parser output next?",
          options: ["T′ → ε", "match +", "T′ → *FT′"],
          answer: 0,
          why: "The top is T′, a non-terminal, so the parser looks up M[T′, +]. FOLLOW(T′) contains `+`, so that cell holds T′ → ε. T′ vanishes and the input stays at `+`. A match needs a terminal on top, and T′ → *FT′ sits under `*`, not `+`.",
          wrong: {
            1: "A match needs a terminal on top. The top here is T′, so the parser expands it first.",
            2: "T′ → *FT′ sits under `*`. With `+` as the lookahead, the cell is M[T′, +].",
          },
        },
      }),
    S("c11-exam", "exam", "Exam line: where trace marks are lost",
      st(code("x1", "expand: push reversed", 500, 220), code("x2", "match: pop + move input", 500, 320), code("x3", "$ | $ | accept", 500, 420)),
      [
        R("[[Trace marks come from the stack column: every expansion pushed reversed, every match popping one symbol.]]"),
        R("The input column shrinks only on match rows. Finish with `$ | $ | accept`. Then read your outputs down: they should form a leftmost derivation."),
      ], { legacyStep: 42, source: "Lecture 10 p. 14" }),
  ]);

// ======================================================================
// C12 · Errors: empty cells and panic mode
// ======================================================================
const P_COLS = { st: 60, in: 260, out: 460, hy: 190, y0: 235, dy: 36 };
const pRows = (name, from, to, prev, extra = {}) => rowEls(name, from, to, prev, { ...P_COLS, ...extra });
const bad = traceRows("bad");
C("c12", "Errors: empty cells and panic mode",
  "Errors: empty M[A, a], or a terminal on top that does not match. Panic mode: skip input to a token in FOLLOW(A) and pop A, or pop a missing terminal ('missing X, inserted'). Phrase level: a routine per empty cell.",
  [
    S("c12-why", "why", "Feed the parser a broken line",
      st(code("inp", "input: id + * id", 500, 60), rowEls("bad", 1, bad.length, 0, { st: 80, in: 330, out: 560, hy: 120, y0: 160, dy: 54 }).map((e) => (/^r\.bad\.[1-7]\./.test(e.id) ? { ...e, hidden: false, tone: "muted" } : e))),
      [
        R("Feed the parser a broken line: `id + * id`. The first seven rows are exactly like `id + id`, up to matching `+`."),
        R("Now the top is T and the lookahead is `*`. M[T, *] is empty: no rule for T can start with `*`. !!Syntax error, found at exactly this token.!!", [appear(rowIds("bad", bad.length)), mark(`r.bad.${bad.length}.out`)]),
      ], { legacyStep: 43, source: "New example (block 05 blueprint), engine trace" }),
    S("c12-build", "build", "Two ways to fail",
      st(box("k1", "1 · non-terminal on top, empty cell", 250, 120, { w: 460 }), box("k2", "2 · terminal on top ≠ lookahead", 750, 120, { w: 460, hidden: true }),
        code("e1", "T on top, lookahead *: M[T, *] empty", 500, 230, { tone: "trap" }),
        code("g", "S → AbS | e | ε    A → a | cAd", 500, 330, H), code("e2", "input aab: b on top, lookahead a", 500, 420, { tone: "trap", hidden: true }),
        label("go", "better: report it, recover, carry on", 500, 520, { tone: "reason", hidden: true })),
      [
        R("Her slide lists two error cases. Case 1, just seen: a non-terminal on top, and its cell for the lookahead is an error entry.", [mark("k1")]),
        R("Case 2: a terminal is on top, but the lookahead is a different token. Her grammar `S → AbS | e | ε`, `A → a | cAd` shows it. Here `e` is a plain token. On `aab`, `b` ends up on top while the lookahead is `a`.", [unmark("k1"), appear("k2", "g", "e2"), mark("k2")]),
        R("Stopping at the first error is unhelpful. A programmer wants every mistake in one run, so the parser should recover.", [unmark("k2"), appear("go")]),
      ], { legacyStep: 43, source: "Lecture 11 pp. 4, 6" }),
    S("c12-build2", "build", "Missing terminal: pretend it was typed",
      st(code("g", "S → AbS | e | ε    A → a | cAd    input aab", 500, 70, { w: 900 }), code("f", "FOLLOW(S) = {$}   FOLLOW(A) = {b, d}", 500, 130), pRows("aab", 1, 10, 0)),
      [
        R("Recovery for case 2: pop the unmatched terminal and report it as missing. Watch `aab`. After `S → AbS` (FIRST(AbS) = {a, c}), `A → a` and `match a`, `b` is on top but the lookahead is `a`.", [appear(rowIds("aab", 1), rowIds("aab", 2), rowIds("aab", 3))]),
        R("Error: !!missing b, inserted!!. The parser pops `b`, as if the programmer had typed it, and carries on.", [appear(rowIds("aab", 4)), mark("r.aab.4.out")]),
        R("The rest parses normally: `S → AbS` again, the second `a` and the real `b` match, S vanishes, and the parser accepts. One error, reported, and the parse finished.",
          [unmark("r.aab.4.out"), appear(...[5, 6, 7, 8, 9, 10].flatMap((i) => rowIds("aab", i)))]),
      ], { legacyStep: 44, source: "Lecture 11 pp. 5–6" }),
    S("c12-build3", "build", "Empty cell: skip to a safe token",
      st(code("g", "same grammar    input ceadb", 500, 70), code("f", "FOLLOW(A) = {b, d}", 500, 130), pRows("ceadb", 1, 8, 0)),
      [
        R("Recovery for case 1 uses FOLLOW. On `ceadb`, after `A → cAd` and `match c`, A is on top with lookahead `e`. M[A, e] is empty.", [appear(rowIds("ceadb", 1), rowIds("ceadb", 2), rowIds("ceadb", 3))]),
        R("FOLLOW(A) = {b, d}. The parser ++skips input until a token in FOLLOW(A)++: `e` and `a` are thrown away, and it stops at `d`. Then it pops A, as if A were finished.", [appear(rowIds("ceadb", 4)), mark("r.ceadb.4.out", "f")]),
        R("Now `d` and `b` match, S vanishes, and the parser accepts. One error reported, and the rest still checked.",
          [unmark("r.ceadb.4.out", "f"), appear(...[5, 6, 7, 8].flatMap((i) => rowIds("ceadb", i)))], "Padhte waqt jagah kho gayi? Agle full stop pe jao."),
      ], { legacyStep: 44, source: "Lecture 11 pp. 5, 7" }),
    S("c12-name", "name", "Name it: panic mode, synchronizing set, phrase-level recovery",
      st(box("pm", "skip to FOLLOW(A), pop A · or · missing X, inserted", 500, 140, { w: 700 }),
        box("sy", "FOLLOW(A): A's empty cells marked synch", 500, 290, { w: 700, hidden: true }),
        box("ph", "one error routine per empty cell", 500, 440, { w: 700, hidden: true })),
      [
        R("Skipping input until a safe token, or inserting a missing terminal, is **panic mode** recovery.", [mark("pm")]),
        R("The safe tokens for A, here FOLLOW(A), form its **synchronizing set**. Her slide marks A's empty cells 'synch'.", [unmark("pm"), appear("sy")]),
        R("The other method, **phrase-level recovery**, gives every empty cell its own error routine that can insert, delete or change tokens. Messages are better, but every blank cell needs a routine, and a careless one can loop forever.", [appear("ph")]),
      ], { legacyStep: 45, source: "Lecture 11 pp. 5, 8" }),
    S("c12-check", "check", "Check: panic mode on an empty cell",
      st(code("c1", "A on top · lookahead x · M[A, x] empty", 500, 170), code("c2", "FOLLOW(A) = {b, d}", 500, 260), code("c3", "input left: x a b $", 500, 350)),
      [R("Decide which error case this is first, then apply panic mode.")],
      {
        legacyStep: 45,
        check: {
          prompt: "What does a panic-mode parser do here?",
          options: ["Skips `x` and `a`, stops at `b`, then pops A.", "Pops `b` and reports 'missing b, inserted'.", "Empties the whole stack and stops parsing."],
          answer: 0,
          why: "A non-terminal is on top with an empty cell, so this is case 1. Panic mode skips input until a token in FOLLOW(A) = {b, d}: `x` and `a` go, and `b` stops the skipping. Then A is popped, as if finished, and parsing continues. 'Missing, inserted' is only for a terminal on top.",
          wrong: {
            1: "'Missing, inserted' is for a terminal on top. Here a non-terminal, A, is on top.",
            2: "Panic mode recovers and continues. It never throws the stack away.",
          },
        },
      }),
    S("c12-exam", "exam", "Exam line: recovery in words and in a trace",
      st(code("x1", "panic: skip to FOLLOW(A), pop A", 500, 200), code("x2", "Error: missing b, inserted", 500, 300), code("x3", "phrase level: routine per cell", 500, 400)),
      [
        R("[[Short answer: panic mode versus phrase level. Panic: skip to FOLLOW(A) and pop A, or 'missing X, inserted'. Phrase level: one routine per empty cell.]]"),
        R("In a trace, write the error row in her words, for example 'Error: missing b, inserted'."),
      ], { legacyStep: 46, source: "Lecture 11 pp. 5–8" }),
  ]);

// ======================================================================
// C13 · One full question, start to finish
// ======================================================================
const t2 = traceRows("idid2");
const PNT = ["S", "L", "L'"];
const PCOLS = ["(", ")", "a", ",", "$"];
const PGRID = { hx: 70, x0: 220, dx: 160, cw: 150, hy: 115, y0: 195, dy: 80 };
const blankStage = () => {
  const items = st(liveView("idid2", 11), rowEls("idid2", 11, 14, 3, LIVE_COLS, [11, 12, 13, 14])).items;
  return { kind: "elements", items };
};
const PT = { st: 80, in: 330, out: 580, hy: 60, y0: 110, dy: 40 };
const pr2 = traceRows("paren");
const parenTraceStage = () => {
  const items = rowEls("paren", 1, 12, 0, PT, [4, 5, 6, 7, 8, 9, 10, 11, 12]);
  // rows 1–3 start visible; 4–12 start hidden with "?" in all three columns, so the learner writes the stack too
  return st(items.map((e) => (/^r\.paren\.[1-3]\./.test(e.id) ? { ...e, hidden: false }
    : /^r\.paren\.\d+\.(st|in)$/.test(e.id) ? { ...e, text: "?" } : e)));
};
const fillParen = (rows) => rows.flatMap((i) => [
  set(`r.paren.${i}.st`, stackStr(pr2[i - 1].stack)), set(`r.paren.${i}.in`, inputStr(pr2[i - 1].input)), set(`r.paren.${i}.out`, pr2[i - 1].out)]);
C("c13", "One full question, start to finish",
  "Full LL(1) question: (i) remove left recursion, (ii) FIRST and FOLLOW, (iii) table, (iv) LL(1)? justify by naming a cell, (v) trace with stack top on the right.",
  [
    S("c13-why", "why", "The whole chain in one question",
      st(code("g", "E → E+T | T    T → T*F | F    F → (E) | id", 500, 70, { w: 900 }),
        ["(i) remove left recursion", "(ii) FIRST and FOLLOW of every non-terminal", "(iii) the parsing table", "(iv) is it LL(1)? justify", "(v) parse id+id*id"].map((s, i) => textL("q" + i, s, 180, 170 + 75 * i, H))),
      [
        R("Here is the full chain your teacher's lectures drill. No past paper has asked it yet, so treat it as the likely shape of a long question, not a promise."),
        R("Grammar: `E → E+T | T`, `T → T*F | F`, `F → (E) | id`. Five parts: rules, sets, table, verdict, trace. You have done each part already.", [appear("q0", "q1", "q2", "q3", "q4")]),
      ], { legacyStep: 47, source: "Block 05 blueprint hook question, built from Lecture 10 pp. 13–21" }),
    S("c13-build1", "build", "Parts (i) to (iv) on one page",
      st(textL("a1", "(i)   E → TE′   E′ → +TE′ | ε   T → FT′   T′ → *FT′ | ε   F → (E) | id", 40, 110, H),
        textL("a2", "(ii)  FIRST: E, T, F = {(, id}   E′ = {+, ε}   T′ = {*, ε}", 40, 200, H),
        textL("a3", "      FOLLOW: E, E′ = {$, )}   T, T′ = {+, ), $}   F = {+, *, ), $}", 40, 260, H),
        textL("a4", "(iii) the table: 13 filled cells, built in concept 8", 40, 350, H),
        textL("a5", "(iv)  no cell holds two rules, so the grammar is LL(1)", 40, 440, { tone: "reason", hidden: true })),
      [
        R("Part (i): the rewrite from concept 3, one rule per line.", [appear("a1")]),
        R("Part (ii): one table of FIRST and FOLLOW, five rows. Write the ε in FIRST(E′) and FIRST(T′), and `$` in every FOLLOW set here.", [appear("a2", "a3")]),
        R("Part (iii): the thirteen-cell table, with a placement list beside it showing which FIRST or FOLLOW set put each rule there.", [appear("a4")]),
        R("Part (iv): one sentence naming the evidence. ++No cell holds two rules++, so the grammar is LL(1).", [appear("a5")]),
      ], { legacyStep: 48, source: "Lecture 10 pp. 13, 17, 19" }),
    S("c13-build2", "build", "Part (v): the new rows, with blanks",
      blankStage(),
      [
        R("Rows 1 to 10 of `id+id*id` run just like `id+id`. After row 10 the stack is `$E′T′` and the input is `*id$`. ==Write row 11 on paper== before you continue.",
          [appear(rowIds("idid2", 11)), lookMark("idid2", 11)]),
        R("Row 11: M[T′, *] = `T′ → *FT′`. Pushed reversed, `*` is on top. Now write row 12.", [set("r.idid2.11.out", t2[10].out), liveStep("idid2", 11), appear(rowIds("idid2", 12))]),
        R("Row 12: match `*`. Now write row 13.", [set("r.idid2.12.out", t2[11].out), liveStep("idid2", 12), appear(rowIds("idid2", 13))]),
        R("Row 13: `F → id`. Then row 14?", [set("r.idid2.13.out", t2[12].out), liveStep("idid2", 13), appear(rowIds("idid2", 14))]),
        R("Row 14: match `id`. Rows 15 to 17 are `T′ → ε`, `E′ → ε` and accept, as before: seventeen rows in all.", [set("r.idid2.14.out", t2[13].out), liveStep("idid2", 14)]),
      ], { legacyStep: 49, source: "Notebook §2.14 (id+id*id), engine trace" }),
    S("c13-build3", "build", "Your turn: rules and sets",
      st(code("g", "S → (L) | a    L → L , S | S", 500, 60, { w: 700 }),
        code("p1", "L → SL′    L′ → ,SL′ | ε", 500, 170, H),
        textL("p2", "FIRST(S) = FIRST(L) = {(, a}    FIRST(L′) = {,, ε}", 100, 280, H),
        textL("p3", "FOLLOW(S) = {$, ,, )}    FOLLOW(L) = FOLLOW(L′) = {)}", 100, 360, H),
        label("why3", "$: start · , : FIRST(L′) · ) : L′ can vanish, so FOLLOW(L)", 500, 440, { tone: "reason", hidden: true })),
      [
        R("Your turn, with support: `S → (L) | a`, `L → L , S | S`, from the Notebook §2.16. Part (i): ==remove the left recursion from L== on paper, then continue."),
        R("Check yours: `L → SL′` and `L′ → ,SL′ | ε`. Now part (ii): write FIRST of S, L and L′.", [appear("p1")]),
        R("Check: FIRST(S) = FIRST(L) = {(, a}, and FIRST(L′) = {,, ε}. Now write the FOLLOW sets, the harder part.", [appear("p2")]),
        R("Check: FOLLOW(S) = {$, ,, )}. `$` because S starts, the comma from FIRST(L′), and `)` because L′ can vanish. FOLLOW(L) = FOLLOW(L′) = {)}.", [appear("p3", "why3")]),
      ], { legacyStep: 49, source: "Notebook §2.16, written question 1 (engine-checked)" }),
    S("c13-build4", "build", "Your turn: table and verdict",
      st(code("g", "S → (L) | a    L → SL′    L′ → ,SL′ | ε", 500, 40, { w: 820 }), grid("paren", PNT, PCOLS, PGRID),
        label("verdict", "no cell holds two rules ⇒ LL(1)", 500, 470, { tone: "reason", hidden: true })),
      [
        R("Part (iii): fill this table on paper yourself, using the FIRST and FOLLOW sets you just checked. Then continue."),
        R("Check: `S → (L)` under `(`, `S → a` under `a`, `L → SL′` under `(` and `a`, `L′ → ,SL′` under the comma, and `L′ → ε` under FOLLOW(L′) = {)}.",
          [PNT.flatMap((A) => PCOLS.filter((c) => cellText("paren", A, c)).map((c) => set(cid("paren", A, c), cellText("paren", A, c)))), mark(cid("paren", "L'", ")"))]),
        R("Part (iv): ++no cell holds two rules++, so this grammar is LL(1). Part (v) is the trace of `(a,a)`, next.", [unmark(cid("paren", "L'", ")")), appear("verdict")]),
      ], { legacyStep: 49, source: "Notebook §2.16 (engine-checked)" }),
    S("c13-build5", "build", "Your turn: trace (a,a)",
      parenTraceStage(),
      [
        R("Part (v): the first three rows are done for you. ==Write rows 4 to 6== on paper, all three columns: stack, input and output. Then continue.", [appear(...[4, 5, 6].flatMap((i) => rowIds("paren", i)))]),
        R("Check rows 4 to 6: `S → a` on stack `$)L′S`, match `a`, then `L′ → ,SL′` on the comma. Now write rows 7 to 9.", [fillParen([4, 5, 6]), appear(...[7, 8, 9].flatMap((i) => rowIds("paren", i)))]),
        R("Check: match the comma, `S → a`, match `a`. Now rows 10 to 12.", [fillParen([7, 8, 9]), appear(...[10, 11, 12].flatMap((i) => rowIds("paren", i)))]),
        R("Check: `L′ → ε` on `)`, match `)`, accept. Twelve rows. If yours match, you can do the whole chain from a blank page.", [fillParen([10, 11, 12])], "Khud likho, phir milao."),
      ], { legacyStep: 49, source: "Notebook §2.16 (engine trace)" }),
    S("c13-name", "name", "Name it: the answer layout",
      st(["(i) new rules", "(ii) FIRST / FOLLOW table", "(iii) LL(1) parsing table", "(iv) verdict naming a cell", "(v) Stack | Input | Output"].map((s, i) => box("b" + i, s, 500, 70 + 110 * i, { w: 520 }))),
      [
        R("Lay out the answer in her order: (i) the new rules, (ii) a FIRST and FOLLOW table, (iii) the LL(1) parsing table, (iv) a one-line verdict, (v) the trace. In part (i), also left factor any shared start."),
        R("Label every part. A marker looking for 'justify from the table' wants the cell named, like M[E, e], or the words 'no cell holds two rules'.", [mark("b3")]),
      ], { legacyStep: 48, source: "Re-Mid Set B Q1 and Mid-Sem Set A Q1 ('justify from the table')" }),
    S("c13-check", "check", "Check: a fresh input",
      st(code("g", "S → (L) | a    L → SL′    L′ → ,SL′ | ε", 500, 160, { w: 820 }), code("s", "parse (a): stack $)L′   input )$", 500, 300)),
      [R("This is a new input, `(a)`. Look at what is on top before you decide.")],
      {
        legacyStep: 49,
        check: {
          prompt: "After `match a`, the stack is `$)L′` and the input is `)$`. What is the next output?",
          options: ["L′ → ε", "match )", "Error: M[L′, )] is empty"],
          answer: 0,
          why: "The top is L′, not `)`, so this is an expansion, not a match. M[L′, )] holds L′ → ε, because `)` is in FOLLOW(L′). L′ vanishes, the stack becomes `$)`, and the next row matches `)`.",
          wrong: {
            1: "The top is L′, a non-terminal, so the parser must expand it before `)` can be matched.",
            2: "M[L′, )] is not empty: `)` is in FOLLOW(L′), so it holds L′ → ε.",
          },
        },
      }),
    S("c13-exam", "exam", "Exam line: practice the chain",
      st(code("x", "rules → sets → table → verdict → trace", 500, 250)),
      [
        R("[[A full LL(1) question chains five parts: rules, sets, table, verdict, trace.]] Each part uses the one before, so an early slip costs marks later."),
        R("Do one fresh grammar in the Practice stage from a blank page, and check each part before moving to the next."),
      ], { legacyStep: 49, source: "Block 05 blueprint §1" }),
  ]);

// ======================================================================
// C14 · Recap and exam card
// ======================================================================
C("c14", "Recap and the exam card",
  "FIRST, FOLLOW, the table, the LL(1) verdict, the trace with the stack top on the right, and panic-mode recovery.",
  [
    S("c14-recap1", "recap", "Recap: from guessing to sets",
      st(code("r1", "top-down: guess → backtrack (slow)", 500, 90), code("r2", "predict: one lookahead picks the rule", 500, 190),
        code("r3", "ready: no left recursion, factored", 500, 290), code("r4", "FIRST: what it starts with (ε if nullable)", 500, 390, { w: 820 }), code("r5", "FOLLOW: what comes right after ($ at start)", 500, 490, { w: 820 })),
      [R("A top-down parser grows the tree from the start symbol. Guessing a rule and backtracking works but is slow. A predictive parser lets one lookahead token pick the rule, after left recursion is removed and the grammar is left factored. FIRST lists the tokens a symbol can start with, with ε if it is nullable. FOLLOW lists the tokens that can come right after it, with `$` for the start symbol.")],
      { legacyStep: 50 }),
    S("c14-recap2", "recap", "Recap: table, trace, errors",
      st(code("r1", "A → α under FIRST(α); ε rules under FOLLOW(A)", 500, 90, { w: 900 }), code("r2", "two rules in a cell = conflict = not LL(1)", 500, 190, { w: 900 }),
        code("r3", "$S, top on the right, push reversed", 500, 290), code("r4", "only a match moves the input", 500, 390), code("r5", "panic: skip to FOLLOW(A) · missing X, inserted", 500, 490, { w: 900 })),
      [R("Each rule A → α goes under FIRST(α), and ε rules go under FOLLOW(A). A cell with two rules is a conflict, and then the grammar is not LL(1). The trace starts with `$S`, keeps the top on the right, pushes right sides reversed, and moves the input only on a match. On an error, panic mode skips to FOLLOW(A), or reports a missing terminal as inserted.")],
      { legacyStep: 50 }),
    S("c14-exam", "exam", "Exam card: the full LL(1) question",
      st(textL("a", "(i)  E → TE′, E′ → +TE′ | ε, T → FT′, T′ → *FT′ | ε, F → (E) | id", 40, 100),
        textL("b", "(ii) FOLLOW(E) = {$, )}  FOLLOW(T) = {+, ), $}  FOLLOW(F) = {+, *, ), $}", 40, 200, H),
        textL("c", "(iii) 13 cells   (iv) no cell holds two rules ⇒ LL(1)", 40, 300, H),
        textL("d", "(v) id+id*id: 17 rows, $ | $ | accept", 40, 400, H)),
      [
        R("[[(i) Remove left recursion with A → βA′, A′ → αA′ | ε.]]"),
        R("[[(ii) FIRST and FOLLOW of every non-terminal.]] Then (iii) the table and (iv) the verdict, naming a cell.", [appear("b", "c")]),
        R("[[(v) The trace: Stack | Input | Output, top on the right, ending in accept.]]", [appear("d")]),
      ], { legacyStep: 50, source: "Block 05 blueprint §1 hook question" }),
  ]);

// ---------- glossary ----------
const glossary = {
  "terminal": "A real token in a grammar, such as a, b, id or +. Terminals are never replaced.",
  "non-terminal": "A placeholder in a grammar, such as S, E or T′, that must be replaced using one of its rules.",
  "start symbol": "The non-terminal where every derivation, and every parse tree, begins.",
  "leftmost derivation": "A derivation that always replaces the leftmost non-terminal next. Top-down parsers build one.",
  "top-down parsing": "Building the parse tree from the start symbol down to the leaves, expanding the leftmost non-terminal each time.",
  "backtracking": "Undoing a wrong rule choice, moving the input pointer back, and trying the next rule. Correct but slow.",
  "lookahead": "The next input token, which the parser looks at, without using it up, to choose a rule.",
  "recursive descent": "A parser written as one procedure per non-terminal; terminals are matched and non-terminals are called.",
  "predictive parser": "A top-down parser that picks every rule from the lookahead alone, so it never backtracks.",
  "left recursion": "A rule like A → Aα whose right side starts with its own left side. It makes a top-down parser loop forever.",
  "left factoring": "Rewriting A → αβ₁ | αβ₂ as A → αA′, A′ → β₁ | β₂, so the choice waits until after the shared start.",
  "FIRST set": "FIRST(α): the terminals that can begin a string derived from α, plus ε if α can derive ε.",
  "nullable": "Able to derive ε, the empty string. E′ and T′ are nullable; F is not.",
  "FOLLOW set": "FOLLOW(A): the terminals that can appear immediately after A in some string the grammar can make. Never contains ε.",
  "end marker": "The symbol $ that marks the end of the input. It is in FOLLOW of the start symbol.",
  "LL(1) parsing table": "The chart M[A, a]: row A, column a, holding the rule to use when A is on top and a is the lookahead.",
  "error entry": "An empty cell of the LL(1) parsing table. Reaching one means a syntax error.",
  "conflict": "A table cell that holds two rules, so the parser cannot decide. Then the grammar is not LL(1).",
  "LL(1) grammar": "A grammar whose LL(1) parsing table has no conflicts: Left-to-right input, Leftmost derivation, 1 lookahead token.",
  "FIRST/FIRST conflict": "Two rules of one non-terminal that can start with the same terminal land in the same cell.",
  "FIRST/FOLLOW conflict": "A terminal in FIRST of one rule is also in FOLLOW of the left side, where an ε rule goes.",
  "dangling else": "In if-then-if-then-else, the else could belong to either if. The grammar is ambiguous; M[E, e] gets two rules.",
  "driver loop": "The table-driven parser's cycle: look at the stack top and the lookahead, then expand, match, accept or report an error.",
  "panic mode": "Error recovery that skips input until a token in FOLLOW(A) and pops A, or pops a missing terminal ('missing, inserted').",
  "synchronizing set": "The tokens where panic mode stops skipping. For non-terminal A it is FOLLOW(A); A's empty cells are marked synch.",
  "phrase-level recovery": "Error recovery where every empty table cell points to its own routine that can insert, delete or change tokens.",
};

const walk = { version: 2, title: "Predictive parsing (LL(1))", glossary, concepts, data: { grammars: { expr: GRAMMARS.expr, dangle: GRAMMARS.dangle } } };
writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 2) + "\n");
const total = concepts.reduce((a, c) => a + c.scenes.length, 0);
console.log(`walk.json: ${concepts.length} concepts, ${total} scenes`);
