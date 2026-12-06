// Generates walk.json for block 04 (walkthrough v2, research/walkthrough-v2/spec.md §7).
// Edit this file, then run:  node lessons/b04-cfg/build_walk.mjs
// and check with:            node lessons/b04-cfg/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Sizes used by the overlap check live in verify_walk.mjs (sizeOf), the same as block 01.
//
// Id conventions that verify_walk.mjs reads back to recompute facts:
//   D<tag>r<row>c<i>   one symbol of a derivation row (char)      D<tag>u<row>  the rule used for that row
//   T<tag>_r<path>     a parse-tree node (chip); edges are `arrow` moves from parent to child
//   I<tag><row>        one written PDA snapshot (code)            I<tag>m<row>  the move used
//   P<tag>t<i>         one input symbol on a PDA tape (char)       K<tag>p<pos>_<sym>  a stack cell
//   Q<tag>             the PDA's current state (box)

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// ---------- element helpers (as block 01) ----------
const E = (type) => (id, text, x, y, o = {}) => ({ id, type, text, x, y, ...o });
const code = E("code"), chip = E("chip"), box = E("box"), slot = E("slot"),
  label = E("label"), text = E("text"), char = E("char");
const H = { hidden: true };
const hid = (h, o = {}) => (h ? { ...o, hidden: true } : o);
const st = (...groups) => ({ kind: "elements", items: groups.flat(Infinity).filter(Boolean) });
const R = (txt, moves, hinglish) => {
  const r = { text: txt };
  if (hinglish) r.hinglish = hinglish;
  if (moves && moves.flat(Infinity).length) r.moves = moves.flat(Infinity);
  return r;
};
const appear = (...ids) => ({ do: "appear", ids: ids.flat() });
const hide = (...ids) => ({ do: "hide", ids: ids.flat() });
const dim = (...ids) => ({ do: "dim", ids: ids.flat() });
const undim = (...ids) => ({ do: "undim", ids: ids.flat() });
const mark = (...ids) => ({ do: "mark", ids: ids.flat() });
const unmark = (...ids) => ({ do: "unmark", ids: ids.flat() });
const fly = (id, to) => ({ do: "fly", id, to });
const trace = (...path) => ({ do: "trace", path: path.flat() });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ---------- derivations: rows of symbols drawn as char tiles ----------
const isNT = (s) => /^[A-Z]/.test(s);
const sym = (s) => s.split(" ");
// The index in `prev` of the non-terminal replaced to get `cur` (first fit for lm, last for rm).
function replaced(prev, cur, mode) {
  const fits = [];
  for (let i = 0; i < prev.length; i++) {
    if (!isNT(prev[i])) continue;
    const tail = prev.length - i - 1;
    const same = prev.slice(0, i).every((s, k) => cur[k] === s) &&
      prev.slice(i + 1).every((s, k) => cur[cur.length - tail + k] === s) && cur.length - tail >= i;
    if (same) fits.push(i);
  }
  if (!fits.length) throw new Error(`no single replacement turns ${prev.join("")} into ${cur.join("")}`);
  return mode === "rm" ? fits[fits.length - 1] : fits[0];
}
function deriv(tag, rowsText, o) {
  const rows = rowsText.map(sym);
  const { x0, y0, dy, pitch = 44, ruleX, rules = [], show = 1, mode = "lm", w, marks = [] } = o;
  const els = [];
  rows.forEach((row, r) => {
    const h = r >= show;
    const y = y0 + r * dy;
    if (r > 0) els.push(label(`D${tag}a${r}`, "⇒", x0 - 42, y, hid(h)));
    row.forEach((s, i) => els.push(char(`D${tag}r${r}c${i}`, s, x0 + i * pitch, y, hid(h, w ? { w } : {}))));
    if (r > 0 && rules[r]) els.push(label(`D${tag}u${r}`, rules[r], ruleX, y, hid(h)));
  });
  const rowIds = (r) => [r > 0 ? `D${tag}a${r}` : null, ...rows[r].map((_, i) => `D${tag}r${r}c${i}`), r > 0 && rules[r] ? `D${tag}u${r}` : null].filter(Boolean);
  let marked = null;
  // Moves for step r: ring the replaced non-terminal in row r-1, then show row r.
  const step = (r) => {
    const id = `D${tag}r${r - 1}c${marks[r] ?? replaced(rows[r - 1], rows[r], mode)}`;
    const mv = [];
    if (marked) mv.push(unmark(marked));
    mv.push(mark(id), appear(...rowIds(r)));
    marked = id;
    return mv;
  };
  const clear = () => { const m = marked ? [unmark(marked)] : []; marked = null; return m; };
  const ringNext = (r) => { // ring the non-terminal that row r will replace next
    const id = `D${tag}r${r}c${replaced(rows[r], rows[r + 1], mode)}`;
    const mv = [];
    if (marked) mv.push(unmark(marked));
    mv.push(mark(id));
    marked = id;
    return mv;
  };
  return { els, step, clear, ringNext, rowIds, id: (r, i) => `D${tag}r${r}c${i}` };
}

// ---------- parse trees: chips joined by arrow moves ----------
// spec: ["S", ["X", "a"], ["Y", "b"]]; a plain string is a leaf.
function tree(tag, spec, o) {
  const { x0, x1, y0, dy, show = "root", tones = {} } = o;
  const nodes = [];
  let leaves = 0;
  const visit = (n, path, depth, parent) => {
    const isLeaf = typeof n === "string";
    const lab = isLeaf ? n : n[0];
    const id = `T${tag}_r${path}`;
    const node = { id, lab, depth, parent, kids: [] };
    nodes.push(node);
    if (isLeaf) node.leaf = leaves++;
    else node.kids = n.slice(1).map((c, i) => visit(c, path + i, depth + 1, id));
    return node;
  };
  const root = visit(spec, "", 0, null);
  const span = Math.max(1, leaves - 1);
  const place = (n) => {
    if (n.leaf !== undefined) n.x = leaves === 1 ? (x0 + x1) / 2 : x0 + (n.leaf * (x1 - x0)) / span;
    else { n.kids.forEach(place); n.x = (n.kids[0].x + n.kids[n.kids.length - 1].x) / 2; }
    n.y = y0 + n.depth * dy;
  };
  place(root);
  const els = nodes.map((n) => chip(n.id, n.lab, Math.round(n.x), Math.round(n.y),
    hid(show === "none" || (show === "root" && n !== root), tones[n.id.slice(`T${tag}_r`.length)] ? { tone: tones[n.id.slice(`T${tag}_r`.length)] } : {})));
  const byPath = (p) => `T${tag}_r${p}`;
  const kidsOf = (p) => nodes.find((n) => n.id === byPath(p)).kids.map((k) => k.id);
  const grow = (...paths) => paths.flatMap((p) => [appear(...kidsOf(p)), ...kidsOf(p).map((k) => arrow(byPath(p), k))]);
  const growAll = () => nodes.filter((n) => n.kids.length).flatMap((n) => [appear(...n.kids.map((k) => k.id)), ...n.kids.map((k) => arrow(n.id, k.id))]);
  const edgesAll = () => nodes.filter((n) => n.kids.length).flatMap((n) => n.kids.map((k) => arrow(n.id, k.id)));
  const leafIds = nodes.filter((n) => n.leaf !== undefined).sort((a, b) => a.leaf - b.leaf).map((n) => n.id);
  return { els, grow, growAll, edgesAll, leafIds, id: byPath };
}

// ---------- PDA traces: snapshot rows + live tape and stack ----------
const symCode = (s) => ({ "(": "L", ")": "R", Z0: "Z" }[s] ?? s);
const splitStack = (s) => (s === "ε" ? [] : s.match(/Z0|./g));
// rows: [{ q, inp, stack, mv }] where inp is the unread input ("" = ε), stack is top-right ("" = ε).
function pdaTrace(tag, input, rows, o) {
  const { idX, rowY0, rowDy, mvX, tapeX0, tapeY, stackX0, stackY, pitch = 46, stateXY, show = 1, consumedBefore = 0, stateWord = "position", br = ["(", ")"] } = o;
  const els = [];
  rows.forEach((r, i) => {
    const h = i >= show;
    const y = rowY0 + i * rowDy;
    if (i > 0) els.push(label(`I${tag}t${i}`, "⊢", idX - 190, y, hid(h)));
    els.push(code(`I${tag}${i}`, `${br[0]}${r.q}, ${r.inp || "ε"}, ${r.stack || "ε"}${br[1]}`, idX, y, hid(h)));
    if (r.mv) els.push(label(`I${tag}m${i}`, r.mv, mvX, y, hid(h)));
  });
  [...input].forEach((c, i) => els.push(char(`P${tag}t${i}`, c, tapeX0 + i * 44, tapeY, i < consumedBefore ? { tone: "muted" } : {})));
  // one cell element per (position, symbol) the trace ever needs
  const cells = new Map();
  rows.forEach((r) => splitStack(r.stack || "ε").forEach((s, p) => cells.set(`K${tag}p${p}_${symCode(s)}`, { s, p })));
  const first = splitStack(rows[show - 1].stack || "ε").map((s, p) => `K${tag}p${p}_${symCode(s)}`);
  for (const [id, { s, p }] of cells) els.push(char(id, s, stackX0 + p * pitch, stackY, hid(!first.includes(id), s === "Z0" ? { w: 44 } : {})));
  if (stateXY) els.push(box(`Q${tag}`, rows[show - 1].q, stateXY[0], stateXY[1], { w: 110 }));
  let read = consumedBefore + (input.length - consumedBefore - (rows[show - 1].inp.length));
  let markedRow = null;
  const step = (i) => {
    const prev = rows[i - 1], cur = rows[i];
    const mv = [];
    if (markedRow) mv.push(unmark(markedRow));
    mv.push(appear(...[`I${tag}t${i}`, `I${tag}${i}`, cur.mv ? `I${tag}m${i}` : null].filter(Boolean)));
    if (prev.inp.length > cur.inp.length) { mv.push(trace(`P${tag}t${read}`)); read++; }
    const before = splitStack(prev.stack || "ε").map((s, p) => `K${tag}p${p}_${symCode(s)}`);
    const after = splitStack(cur.stack || "ε").map((s, p) => `K${tag}p${p}_${symCode(s)}`);
    const gone = before.filter((id) => !after.includes(id));
    const added = after.filter((id) => !before.includes(id));
    if (gone.length) mv.push(hide(...gone));
    if (added.length) mv.push(appear(...added));
    if (stateXY && prev.q !== cur.q) mv.push(set(`Q${tag}`, cur.q));
    mv.push(mark(`I${tag}${i}`));
    markedRow = `I${tag}${i}`;
    return mv;
  };
  const start = () => { markedRow = `I${tag}0`; return [mark(markedRow)]; };
  return { els, step, start, stateWord };
}

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage, reveals, ...extra });

const Q1 = ["S → XY", "X → XX | a", "Y → YY | b"];
const q1Lines = (x, y0, dy = 62, tone) => Q1.map((l, i) => code("g" + i, l, x, y0 + i * dy, tone ? { tone } : {}));

// ===== c01 · Rules that rewrite =====
const c01rows = ["S", "a S b", "a a S b b", "a a a b b b"];
C("c01", "Why regex is not enough: rules that rewrite",
  "Balanced brackets and aⁿbⁿ need a grammar (context-free), not a regular expression: a regex cannot count without limit.",
  [
    S("c01-why", "why", "Brackets that must match",
      st(code("b1", "(())", 280, 130), label("v1", "balanced", 280, 190, { tone: "reason" }),
        code("b2", "(()", 720, 130), label("v2", "not balanced", 720, 190, { tone: "trap" }),
        label("map", "write a for ( and b for )", 500, 280, H),
        chip("w1", "ab", 260, 370, H), chip("w2", "aabb", 480, 370, H), chip("w3", "aaabbb", 740, 370, H),
        label("anbn", "aⁿbⁿ: n a's, then n b's", 500, 450, H)),
      [
        R("Code is full of things inside things: brackets inside brackets, an `if` inside an `if`. Every `(` needs its own `)`. So `(())` is balanced, and `(()` is not.", [mark("b1")]),
        R("Write `a` for `(` and `b` for `)`. Then a run of n `a`s followed by n `b`s has the same shape: `ab`, `aabb`, `aaabbb`. This set is written aⁿbⁿ.", [unmark("b1"), appear("map", "w1", "w2", "w3", "anbn")]),
        R("Block 01 showed that no regex can check this for every n, ++because a regex cannot count without limit++. The parser needs a new tool."),
      ], { legacyStep: 2, source: "Lecture 03 p. 27 (block 01 recap)" }),
    S("c01-picture", "picture", "Picture a set of nesting dolls",
      st(code("p1", "doll = shell, smaller doll, shell", 500, 170, H),
        label("or", "or", 500, 250, H),
        code("p2", "doll = the tiny doll", 500, 330, H),
        label("self", "'doll' appears inside its own description", 500, 430, { tone: "reason", hidden: true })),
      [
        R("Open a Russian nesting doll and you find a smaller doll inside. Open that one, and there is another. At the end sits one tiny doll that does not open.", [appear("p1")]),
        R("One short description covers every set, of any size: a doll is a shell around a smaller doll, or it is the tiny doll.", [appear("or", "p2")]),
        R("The description uses the word doll inside itself. ++That self-reference builds nesting of any depth.++", [appear("self")], "Doll ke andar doll, jitni chaho."),
      ], { legacyStep: 3, source: "Analogy chosen in walk-plan.md (c01)" }),
    (() => {
      const d = deriv("1", c01rows, { x0: 360, y0: 150, dy: 85, pitch: 46, ruleX: 730, rules: [null, "S → aSb", "S → aSb", "S → ab"] });
      return S("c01-build", "build", "One rule builds aⁿbⁿ",
        st(code("rule", "S → aSb | ab", 500, 60), d.els,
          label("n1", "1 a, 1 b", 880, 235, H), label("n2", "2 a, 2 b", 880, 320, H), label("n3", "3 a, 3 b", 880, 405, H)),
        [
          R("Here is a rewriting rule: `S → aSb | ab`. Read the arrow as 'can be replaced by' and the bar as 'or'. Start from one `S`.", [mark("rule")]),
          R("Replace the `S` by `aSb`. One `a` and one `b` now wrap the `S`, like the shell of a doll.", [unmark("rule"), d.step(1)]),
          R("The new `S` can be replaced again. Another shell: `aaSbb`.", [d.step(2)]),
          R("Now take the other choice, `ab`, the tiny doll. No `S` is left: `aaabbb`.", [d.step(3)]),
          R("++Each replacement adds one `a` and one `b` together++, so the counts always match, however deep we go.", [d.clear(), appear("n1", "n2", "n3")]),
        ], { legacyStep: 3, source: "Lecture 08 'Revisiting: CFG examples' (outside-in pattern)" });
    })(),
    S("c01-name", "name", "Name it: grammar",
      st(code("rule", "S → aSb | ab", 500, 150),
        label("l1", "left side", 401, 215, H), label("l2", "choice 1", 491, 265, H), label("l3", "choice 2", 590, 215, H),
        label("gr", "a set of rules like this one", 500, 400, { tone: "reason", hidden: true })),
      [
        R("A set of rewriting rules like this is a **grammar**. Your teacher's Lex and Yacc guide puts it simply: rules that say how small pieces combine into bigger ones.", [appear("gr")]),
        R("Each rule has one symbol on the left of the arrow and what it may become on the right. The bar `|` lists more choices for the same left side.", [appear("l1", "l2", "l3")]),
        R("The parser, phase 2 of the compiler, uses a grammar to check the nesting that a regex cannot."),
      ], { legacyStep: 3, source: "Lex & Yacc guide p. 11 ('A grammar is a set of rules…')" }),
    S("c01-try", "try", "Try it: chase aⁿbⁿ with a regex",
      st(code("rx", "a*b*", 500, 250)),
      [R("`a*b*` also matches `aab`. Edit the pattern so only equal counts match. Each patch that removes one bad string fails on a longer one.")],
      { legacyStep: 2, widget: { kind: "regex", pattern: "a*b*", tests: ["ab", "aabb", "aaabbb", "aab", "abbb", "ba"] } }),
    S("c01-exam", "exam", "Exam line: which tool can nest?",
      st(code("x1", "aⁿbⁿ, ((())) : need a grammar", 500, 200), code("x2", "S → aSb | ab", 500, 320)),
      [
        R("[[MCQs ask which tool can describe balanced brackets or aⁿbⁿ: a grammar can, a regex cannot.]] The reason to write is that a regex cannot count without limit."),
        R("The two-symbol answer for aⁿbⁿ with n ≥ 1 is the rule you just built, `S → aSb | ab`. Every use of `S → aSb` adds one matching pair."),
      ], { legacyStep: 6, source: "Lecture 03 p. 27; Lecture 08" }),
  ]);

// ===== c02 · The four parts =====
const gl = (i, y, txt) => sym(txt).map((s, k) => char(`q${i}c${k}`, s, 150 + k * 46, y, s === "→" || s === "|" ? { tone: "muted" } : {}));
const prods = ["S → XY", "X → XX", "X → a", "Y → YY", "Y → b"];
C("c02", "The four parts of a grammar",
  "A CFG is G = (V, T, P, S): non-terminals, terminals, productions (one non-terminal on each left side) and the start symbol.",
  [
    S("c02-why", "why", "A grammar from your contest paper",
      st(label("q", "Contest 1 · Q1 · 5 marks", 500, 90, { tone: "exam" }), q1Lines(500, 200)),
      [
        R("This grammar is from Contest 1, Question 1, worth 5 marks: `S → XY`, `X → XX | a`, `Y → YY | b`. By the end of this block you will answer that question in full.", [mark("g0", "g1", "g2")]),
        R("First you must be able to read it. Which letters still get replaced? Which ones are final? How many rules are there? Let us sort the symbols.", [unmark("g0", "g1", "g2")]),
      ], { legacyStep: 1, source: "sources/assessments/CD Contest 1 Subjective_2023.pdf p. 1, Q1" }),
    S("c02-picture", "picture", "Picture a form with blanks",
      st(code("form", "Name: ____   Roll no: ____", 500, 200),
        label("f1", "printed words stay", 330, 290, { tone: "reason", hidden: true }),
        label("f2", "blanks get filled", 680, 290, { tone: "look", hidden: true })),
      [
        R("Think of an exam form: 'Name: ____'. The printed words stay exactly as they are. Each blank must be filled in before the form is finished.", [appear("f1", "f2")]),
        R("A grammar has the same two kinds of symbols. Some are blanks, waiting to be replaced. Others are printed ink that stays in the final string.", [], "Blank bharo, ink waisi hi rehti hai."),
      ], { legacyStep: 4, source: "Analogy from the block 04 blueprint" }),
    S("c02-build", "build", "Sort the symbols, count the rules",
      st(gl(0, 150, "S → X Y"), gl(1, 260, "X → X X | a"), gl(2, 370, "Y → Y Y | b"),
        prods.map((p, i) => code("p" + i, p, 760, 90 + i * 85, H)),
        prods.map((_, i) => label("pn" + i, String(i + 1), 655, 90 + i * 85, H)),
        label("start", "start here", 150, 85, { tone: "look", hidden: true })),
      [
        R("Look left of each arrow: `S`, `X`, `Y`. Each one has a rule, so each is a blank that gets replaced.", [mark("q0c0", "q1c0", "q2c0")]),
        R("Now `a` and `b`. They never appear left of an arrow. Nothing replaces them, so they stay to the end, like printed ink.", [unmark("q0c0", "q1c0", "q2c0"), mark("q1c5", "q2c5")]),
        R("The bar means 'or', so `X → XX | a` is really two rules. Split every line at its bars: ==three lines become five rules==.", [unmark("q1c5", "q2c5"), appear("p0", "pn0", "p1", "pn1", "p2", "pn2", "p3", "pn3", "p4", "pn4")]),
        R("Every rewriting starts from one chosen blank. Here it is `S`, the left side of the first line.", [mark("q0c0"), appear("start")]),
      ], { legacyStep: 4, source: "Contest 1 Q1 grammar" }),
    S("c02-name", "name", "Name it: the four parts",
      { kind: "table", ref: "parts", hidden: ["V:meaning", "V:Q1", "T:meaning", "T:Q1", "P:meaning", "P:Q1", "S:meaning", "S:Q1"] },
      [
        R("A blank that gets replaced is a **non-terminal**, usually a capital. Final ink is a **terminal**. In a compiler, terminals are the lexer's tokens, like `id` and `+`.", [appear("V:meaning", "V:Q1", "T:meaning", "T:Q1")]),
        R("Each single rule `A → α` is a **production**; α (alpha) is any row of symbols. The blank where every rewriting begins is the **start symbol**.", [appear("P:meaning", "P:Q1", "S:meaning", "S:Q1")]),
        R("Together they make G = (V, T, P, S). Every left side is one non-terminal, replaced wherever it stands, so this is a **context-free grammar** (CFG)."),
      ], { legacyStep: 4, source: "Notebook §2.2; Lex & Yacc guide p. 11 ('Terminals (like id) are tokens from lex')" }),
    S("c02-watch", "watchout", "Watch out: lines are not productions",
      st(code("one", "X → XX | a", 260, 220), label("onel", "1 line", 260, 290, { tone: "trap" }),
        code("two1", "X → XX", 720, 190), code("two2", "X → a", 720, 260), label("twol", "2 productions", 720, 330, { tone: "reason" })),
      [
        R("!!Counting lines instead of productions!! is the common slip. `X → XX | a` is one line on paper but two productions."),
        R("So the contest grammar has 3 lines and 5 productions. When a question says 'number the productions', number each choice separately, as your teacher does in Re-Mid B: (1) S → M, (2) S → O, and so on."),
      ], { legacyStep: 4, source: "sources/assessments/CD MidSem 2026 Written Set B_2023.pdf p. 1 (numbered productions)" }),
    S("c02-check", "check", "Check: count the productions",
      st(code("g1", "A → aAb | B", 500, 200), code("g2", "B → bB | c", 500, 290)),
      [R("Split every line at its bars, as you did with the contest grammar.")],
      {
        legacyStep: 4,
        check: {
          prompt: "How many productions does this grammar have?",
          options: ["2", "4", "5"],
          answer: 1,
          why: "Split each line at its bars. A → aAb and A → B are two productions, and B → bB and B → c are two more. Two lines, four productions. 2 counts the lines; 5 counts one choice twice.",
          wrong: {
            "0": "2 counts lines. Each bar | starts another production with the same left side.",
            "2": "There are two choices for A and two for B: four in all.",
          },
        },
      }),
    S("c02-exam", "exam", "Exam line: write the 4-tuple",
      st(code("x1", "V = { S, X, Y }    T = { a, b }", 500, 170), code("x2", "P: S → XY, X → XX, X → a, Y → YY, Y → b", 500, 270), code("x3", "start symbol: S", 500, 370)),
      [
        R("[[Define a CFG: G = (V, T, P, S), where each production A → α has one non-terminal on the left.]] For Contest 1 Q1: V = {S, X, Y}, T = {a, b}, five productions, start symbol S."),
        R("Write V and T as sets in curly brackets, and list every production on its own line."),
      ], { legacyStep: 6, source: "Notebook §2.2" }),
  ]);

// ===== c03 · Derivation and language =====
C("c03", "Derivations and the language of a grammar",
  "L(G) = { w ∈ T* | S ⇒* w }: every terminal-only string reachable from S. For aⁿbⁿ write S → aSb | ab.",
  [
    S("c03-why", "why", "Which strings can it make?",
      st(q1Lines(500, 90, 55),
        chip("s1", "ab", 300, 360), label("a1", "?", 300, 425), chip("s2", "ba", 500, 360), label("a2", "?", 500, 425), chip("s3", "aabbb", 720, 360), label("a3", "?", 720, 425)),
      [
        R("A grammar is a recipe for strings. But which strings does `S → XY`, `X → XX | a`, `Y → YY | b` actually make? Can it make `ab`? `ba`? `aabbb`?", [mark("s1", "s2", "s3")]),
        R("To find out, we start from `S` and replace one blank at a time, writing down every step, until no blank is left.", [unmark("s1", "s2", "s3")]),
      ], { legacyStep: 5, source: "Contest 1 Q1 grammar" }),
    (() => {
      const d = deriv("3", ["S", "X Y", "a Y", "a b"], { x0: 430, y0: 170, dy: 90, ruleX: 640, rules: [null, "S → XY", "X → a", "Y → b"], mode: "any" });
      return S("c03-build1", "build", "Make ab, one step at a time",
        st(code("gram", "S → XY   X → XX | a   Y → YY | b", 500, 60), d.els),
        [
          R("Start with `S`. The only rule for `S` is `S → XY`, so `S` becomes `XY`.", [d.step(1)]),
          R("Two blanks wait now. Replace `X` with its short choice, `a`: `XY` becomes `aY`.", [d.step(2)]),
          R("Replace `Y` by `b`. Only final symbols are left, so we have made `ab`. Each ⇒ means exactly one replacement.", [d.step(3), d.clear()]),
        ], { legacyStep: 7, source: "Contest 1 Q1 grammar" });
    })(),
    (() => {
      const dx = deriv("3x", ["X", "X X", "a X", "a a"], { x0: 160, y0: 100, dy: 80, ruleX: 330, rules: [null, "X → XX", "X → a", "X → a"], mode: "lm" });
      const dy_ = deriv("3y", ["Y", "Y Y", "b Y", "b b"], { x0: 620, y0: 100, dy: 80, ruleX: 790, rules: [null, "Y → YY", "Y → b", "Y → b"], mode: "lm" });
      return S("c03-build2", "build", "X makes a's, Y makes b's",
        st(dx.els, dy_.els, label("ex", "S → XY: a's first, then b's", 500, 440, { tone: "reason", hidden: true }),
          chip("e1", "ab", 250, 520, H), chip("e2", "aab", 420, 520, H), chip("e3", "abbb", 600, 520, H), chip("e4", "aabbb", 790, 520, H)),
        [
          R("Look at `X` on its own. `X → XX` doubles it, and `X → a` turns each copy into `a`. So `X` makes `a`, `aa`, `aaa`: one or more `a`s, never a `b`.", [dx.step(1), dx.step(2), dx.step(3), dx.clear()]),
          R("`Y` does the same with `b`.", [dy_.step(1), dy_.step(2), dy_.step(3), dy_.clear()]),
          R("`S → XY` puts the `X` part first. So every finished string is some `a`s followed by some `b`s. ++A `b` can never come before an `a`.++", [appear("ex", "e1", "e2", "e3", "e4")], "Pehle a, phir b."),
        ], { legacyStep: 5, source: "Contest 1 Q1 grammar; tree counts and L(G) recomputed by verify_walk.mjs" });
    })(),
    S("c03-name", "name", "Name it: derivation, sentence, language",
      st(code("ch", "S ⇒ XY ⇒ aY ⇒ ab", 500, 120),
        label("sf", "sentential forms", 430, 190, H), label("se", "sentence", 650, 190, H),
        code("lg", "L(G) = { ab, aab, abb, … } = a⁺b⁺", 500, 360, H)),
      [
        R("A chain of replacements from the start symbol is a **derivation**. ⇒ means 'derives in one step', and ⇒* means 'in zero or more steps'.", [mark("ch")]),
        R("Every row of a derivation is a **sentential form**; it may still hold non-terminals, like `XY`. A row with terminals only, like `ab`, is a **sentence**.", [unmark("ch"), appear("sf", "se")]),
        R("The set of all sentences is the **language of the grammar**, written L(G). Here L(G) = a⁺b⁺: at least one `a`, then at least one `b`.", [appear("lg")]),
      ], { legacyStep: 5, source: "Notebook §2.3; Lex & Yacc guide p. 11 ('this is called a derivation')" }),
    S("c03-watch", "watchout", "Watch out: unfinished strings do not count",
      st(code("w1", "aXY", 280, 200), label("w1l", "still has blanks", 280, 270, { tone: "trap" }),
        code("w2", "ba", 720, 200), label("w2l", "b before a: impossible", 720, 270, { tone: "trap" })),
      [
        R("`aXY` appears in a derivation, but !!it is not in L(G)!!: it still has non-terminals. Only finished, terminal-only strings count.", [mark("w1")]),
        R("And `ba` is not in L(G), even though it uses the right letters. No production can put a `b` before an `a`.", [unmark("w1"), mark("w2")]),
      ], { legacyStep: 5 }),
    S("c03-check", "check", "Check: what is in L(G)?",
      st(q1Lines(500, 200, 70)),
      [R("Use what you built: what `X` makes, what `Y` makes, and their order.")],
      {
        legacyStep: 5,
        check: {
          prompt: "Which string is in L(G) for this grammar?",
          options: ["`aabbb`", "`ba`", "`aXb`"],
          answer: 0,
          why: "X makes one or more a's, Y makes one or more b's, and S → XY puts them in that order. `aabbb` is two a's then three b's. `ba` has a b first, and `aXb` still contains the non-terminal X, so it is a sentential form, not a sentence.",
          wrong: {
            "1": "S → XY puts X's a's first. No production can put a b before an a.",
            "2": "`aXb` still holds the non-terminal X. L(G) has terminal-only strings.",
          },
        },
      }),
    S("c03-exam", "exam", "Exam line: write a CFG for a language",
      st(code("x1", "aⁿbⁿ   (n ≥ 1) :  S → aSb | ab", 500, 200), code("x2", "aⁿb²ⁿ  (n ≥ 1) :  S → aSbb | abb", 500, 300)),
      [
        R("[[Write a CFG for aⁿbⁿ (n ≥ 1): S → aSb | ab.]] Build from the outside in: one production wraps a matching pair around S, one production ends it."),
        R("Your teacher's Lecture 09 homework, aⁿb²ⁿ, works the same way: each `a` brings two `b`s, so `S → aSbb | abb`. Then write L(G) = { aⁿb²ⁿ | n ≥ 1 }."),
      ], { legacyStep: 6, source: "Lecture 08 'Revisiting: CFG examples'; Lecture 09 HOMEWORK" }),
  ]);

// ===== c04 · Leftmost and rightmost =====
const lmdAab = ["S", "X Y", "X X Y", "a X Y", "a a Y", "a a b"];
const rmdAab = ["S", "X Y", "X b", "X X b", "X a b", "a a b"];
const aabRulesL = [null, "S → XY", "X → XX", "X → a", "X → a", "Y → b"];
const aabRulesR = [null, "S → XY", "Y → b", "X → XX", "X → a", "X → a"];
C("c04", "Leftmost and rightmost derivations",
  "LMD: always replace the leftmost non-terminal; RMD: always the rightmost. Top-down parsing finds an LMD; bottom-up builds an RMD in reverse.",
  [
    S("c04-why", "why", "Which blank first?",
      st(char("x1", "X", 440, 220), char("x2", "X", 500, 220), char("y", "Y", 560, 220),
        label("l1", "first from the left", 360, 310, { tone: "look", hidden: true }), label("l2", "last", 600, 310, { tone: "look", hidden: true })),
      [
        R("In `XXY` three non-terminals wait. So far we picked them in any order. But exam questions ask for a derivation in a fixed order, and parsers work in a fixed order too."),
        R("There are two natural habits: always replace the first blank from the left, or always the last one.", [mark("x1", "y"), appear("l1", "l2")]),
      ], { legacyStep: 7 }),
    (() => {
      const d = deriv("4l", lmdAab, { x0: 380, y0: 85, dy: 85, ruleX: 640, rules: aabRulesL, mode: "lm" });
      return S("c04-build1", "build", "Always the first blank: aab",
        st(label("tg", "target: aab", 860, 60, { tone: "muted" }), d.els),
        [
          R("Target: `aab`. Start with `S ⇒ XY`. The first blank from the left is `X`.", [d.step(1), d.ringNext(1)]),
          R("We need two `a`s, so `X → XX`: `XY ⇒ XXY`. Now the first blank is the first `X`.", [d.step(2), d.ringNext(2)]),
          R("`X → a` on that first `X` gives `aXY`. The first blank is now the second `X`.", [d.step(3), d.ringNext(3)]),
          R("`X → a` again gives `aaY`, then `Y → b` gives `aab`. ++Every row changed only the leftmost blank.++", [d.step(4), d.step(5), d.clear()]),
        ], { legacyStep: 8, source: "Contest 1 Q1 grammar" });
    })(),
    (() => {
      const d = deriv("4r", rmdAab, { x0: 380, y0: 85, dy: 85, ruleX: 640, rules: aabRulesR, mode: "rm" });
      return S("c04-build2", "build", "Always the last blank: aab",
        st(label("tg", "target: aab", 860, 60, { tone: "muted" }), d.els),
        [
          R("Same target, `aab`, the other habit. After `S ⇒ XY`, the last blank is `Y`.", [d.step(1), d.ringNext(1)]),
          R("So `Y → b` comes first: `XY ⇒ Xb`. Only `X` is left.", [d.step(2), d.ringNext(2)]),
          R("`X → XX` gives `XXb`. The last blank is now the second `X`, and `X → a` gives `Xab`.", [d.step(3), d.step(4)]),
          R("Finally the first `X`: `aab`. Same string, same five rules, ++a different order++.", [d.step(5), d.clear()]),
        ], { legacyStep: 9, source: "Contest 1 Q1 grammar" });
    })(),
    S("c04-name", "name", "Name it: leftmost and rightmost derivations",
      st(code("lm", "S ⇒ XY ⇒ XXY ⇒ aXY ⇒ aaY ⇒ aab", 500, 180), label("lml", "⇒lm", 500, 235, H),
        code("rm", "S ⇒ XY ⇒ Xb ⇒ XXb ⇒ Xab ⇒ aab", 500, 340), label("rml", "⇒rm", 500, 395, H)),
      [
        R("Always replacing the leftmost non-terminal gives a **leftmost derivation** (LMD), written ⇒lm. Always the rightmost gives a **rightmost derivation** (RMD), written ⇒rm.", [appear("lml", "rml")]),
        R("Parsers that build the tree from the top, in block 05, follow the LMD. Parsers that build from the bottom, in block 06, follow the RMD backwards.", [], "Left matlab pehla blank, right matlab aakhri."),
      ], { legacyStep: 10, source: "Lecture 10 p. 1 ('It tries to find the left-most derivation')" }),
    S("c04-watch", "watchout", "Watch out: one blank per step",
      st(code("bad", "XXY ⇒ aaY", 260, 220), label("badl", "two blanks at once", 260, 290, { tone: "trap" }),
        code("good", "XXY ⇒ aXY ⇒ aaY", 700, 220), label("goodl", "one per step", 700, 290, { tone: "reason" })),
      [
        R("!!Replacing two blanks in one step is wrong!!. `XXY ⇒ aaY` skips a row. Each ⇒ replaces exactly one non-terminal.", [mark("bad")]),
        R("Do not switch habits halfway either. Write the production used beside every row and underline the replaced symbol, so the examiner can see your order.", [unmark("bad")]),
      ], { legacyStep: 7 }),
    S("c04-check", "check", "Check: the next leftmost row",
      st(code("g", "S → AB    A → aA | a    B → b", 500, 170), code("q", "S ⇒ AB ⇒ ?", 500, 300)),
      [R("The target is `aab`. Replace only the leftmost non-terminal each time.")],
      {
        legacyStep: 7,
        check: {
          prompt: "Leftmost derivation of `aab`: what comes after `S ⇒ AB`?",
          options: ["`aAB`", "`Ab`", "`aab`"],
          answer: 0,
          why: "In AB the leftmost non-terminal is A. The target needs two a's, so A → aA gives aAB. `Ab` replaced B, which is the rightmost choice, and `aab` replaced two non-terminals in one step.",
          wrong: {
            "1": "`Ab` replaces B, the rightmost non-terminal. A leftmost step replaces A first.",
            "2": "`aab` replaces both A and B at once. One ⇒ replaces exactly one non-terminal.",
          },
        },
      }),
    S("c04-exam", "exam", "Exam line: LMD and RMD",
      st(code("x1", "number the rows · one ⇒ per rule · name the rule", 500, 220), code("x2", "LL ↔ LMD     LR ↔ RMD in reverse", 500, 330)),
      [
        R("[[For a string w, give a leftmost and a rightmost derivation (2–3 marks).]] Number the rows, write the production used, and end on exactly w."),
        R("Lecture 10 says top-down parsing tries to find the leftmost derivation. An MCQ may pair top-down parsers with the LMD and bottom-up parsers with the RMD in reverse."),
      ], { legacyStep: 10, source: "Lecture 10 p. 1" }),
  ]);

// ===== c05 · Parse trees =====
const aabSpec = ["S", ["X", ["X", "a"], ["X", "a"]], ["Y", "b"]];
C("c05", "Parse trees",
  "A parse tree has the start symbol at the root, each node's children in production order, and its leaves spell the string (the yield).",
  [
    S("c05-why", "why", "A derivation is a long list",
      st(code("lm", "S ⇒ XY ⇒ XXY ⇒ aXY ⇒ aaY ⇒ aab", 500, 200), code("rm", "S ⇒ XY ⇒ Xb ⇒ XXb ⇒ Xab ⇒ aab", 500, 300),
        label("same", "same 5 productions", 500, 400, { tone: "reason", hidden: true })),
      [
        R("The two derivations of `aab` look different, yet they used the same five productions. A list of rows hides what really matters: which part of the string came from which blank.", [appear("same")]),
        R("We want a picture that shows that structure and forgets the order."),
      ], { legacyStep: 11 }),
    S("c05-picture", "picture", "Picture a family tree",
      st(chip("f0", "Dadi", 500, 110), chip("f1", "Papa", 330, 260), chip("f2", "Chacha", 680, 260),
        chip("f3", "me", 250, 410), chip("f4", "sis", 410, 410), chip("f5", "Riya", 680, 410)),
      [
        R("A family tree puts the oldest person at the top. Below each person hang their children, the eldest on the left.", [arrow("f0", "f1"), arrow("f0", "f2"), arrow("f1", "f3"), arrow("f1", "f4"), arrow("f2", "f5")]),
        R("Read the bottom row from left to right and you get the youngest generation in order. A grammar's picture works the same way: each blank 'has children', the symbols that replaced it.", [trace("f3", "f4", "f5")], "Bachche left se right, order mein."),
      ], { legacyStep: 11 }),
    (() => {
      const d = deriv("5l", lmdAab, { x0: 110, y0: 70, dy: 90, ruleX: 330, rules: aabRulesL, mode: "lm" });
      const t = tree("5l", aabSpec, { x0: 600, x1: 900, y0: 90, dy: 115 });
      return S("c05-build1", "build", "Grow the tree with the LMD",
        st(d.els, t.els),
        [
          R("Start with `S` at the top. Step 1 used `S → XY`, so `S` gets two children, `X` and `Y`, in order.", [d.step(1), t.grow("")]),
          R("Step 2 used `X → XX` on the first `X`. That `X` grows two `X` children.", [d.step(2), t.grow("0")]),
          R("Steps 3 and 4 give each new `X` one child, `a`.", [d.step(3), t.grow("00"), d.step(4), t.grow("01")]),
          R("Step 5, `Y → b`: `Y` gets the child `b`. ++Each ringed blank in the list is the node that grows.++", [d.step(5), t.grow("1"), d.clear()]),
          R("Read the bottom ends from left to right: `a`, `a`, `b`. They spell `aab`, the string we derived.", [trace(t.leafIds)]),
        ], { legacyStep: 11, source: "Contest 1 Q1 grammar" });
    })(),
    (() => {
      const d = deriv("5r", rmdAab, { x0: 110, y0: 70, dy: 90, ruleX: 330, rules: aabRulesR, mode: "rm" });
      const t = tree("5r", aabSpec, { x0: 600, x1: 900, y0: 90, dy: 115 });
      return S("c05-build2", "build", "The same tree from the RMD",
        st(d.els, t.els),
        [
          R("Now grow the picture in RMD order. Step 1 is again `S → XY`.", [d.step(1), t.grow("")]),
          R("Step 2 replaces `Y` first, so the right side grows first: `Y` gets `b`.", [d.step(2), t.grow("1")]),
          R("Then `X → XX`, and the two new `X`s each get an `a`, the right one first.", [d.step(3), t.grow("0"), d.step(4), t.grow("01"), d.step(5), t.grow("00"), d.clear()]),
          R("Compare with the last scene. ++The finished picture is exactly the same.++ Only the order of growing changed, and the picture does not record order."),
        ], { legacyStep: 12, source: "Contest 1 Q1 grammar" });
    })(),
    (() => {
      const t = tree("5n", aabSpec, { x0: 360, x1: 700, y0: 90, dy: 115, show: "all" });
      return S("c05-name", "name", "Name it: parse tree, root, leaf, yield",
        st(t.els, label("rootl", "root", 690, 90, { tone: "look", hidden: true }),
          label("leafl", "leaves", 840, 320, { tone: "look", hidden: true }),
          code("yl", "yield = aab", 530, 540, H)),
        [
          R("This picture is a **parse tree**. The node at the top, always the start symbol, is the **root**.", [t.edgesAll(), appear("rootl")]),
          R("Each inner node is a non-terminal, and its children are the right side of the production used, in order. A node with no children is a **leaf**: a terminal, or ε.", [appear("leafl")]),
          R("Reading the leaves from left to right gives the **yield**. The yield must be the derived string.", [trace(t.leafIds), appear("yl")]),
        ], { legacyStep: 13, source: "Notebook §2.4" });
    })(),
    S("c05-check", "check", "Check: one string, how many trees?",
      st(code("lm", "LMD: S ⇒ XY ⇒ XXY ⇒ aXY ⇒ aaY ⇒ aab", 500, 200), code("rm", "RMD: S ⇒ XY ⇒ Xb ⇒ XXb ⇒ Xab ⇒ aab", 500, 300)),
      [R("Think about what a parse tree records, and what it forgets.")],
      {
        legacyStep: 12,
        check: {
          prompt: "These two derivations of `aab` each build a parse tree. How many different trees is that?",
          options: ["1", "2", "It depends on the order"],
          answer: 0,
          why: "Both derivations use the same productions at the same nodes: S → XY at the root, X → XX under the left X, X → a twice and Y → b. A tree records which production grew each node, not when, so both give the one tree you grew twice.",
          wrong: {
            "1": "The rows differ, but the nodes and their children are identical. A tree forgets the order of growing.",
            "2": "Order is exactly what a parse tree forgets. The structure is the same.",
          },
        },
      }),
    S("c05-exam", "exam", "Exam line: draw the tree",
      st(code("x1", "root = start symbol · children in order", 500, 200), code("x2", "under it: yield = w", 500, 300)),
      [
        R("[[Draw the parse tree for w (1–2 marks, often with the LMD and RMD).]] The root is the start symbol, children go left to right, and leaves are terminals."),
        R("Under the tree, write 'yield = w' and check it letter by letter. An LMD and an RMD of the same string usually give one tree."),
      ], { legacyStep: 13 }),
  ]);

// ===== c06 · Ambiguity =====
const treeA = ["E", ["E", "id"], "+", ["E", ["E", "id"], "*", ["E", "id"]]];
const treeB = ["E", ["E", ["E", "id"], "+", ["E", "id"]], "*", ["E", "id"]];
C("c06", "Ambiguity: one string, two trees",
  "A grammar is ambiguous if some string has two distinct parse trees (equivalently, two distinct leftmost derivations).",
  [
    S("c06-why", "why", "One string, two meanings",
      st(code("g", "E → E + E | E * E | id", 500, 90),
        code("s", "id + id * id", 500, 220), code("v", "2 + 3 × 4", 500, 310, H),
        label("v1", "add first: 20", 330, 400, { tone: "trap", hidden: true }), label("v2", "multiply first: 14", 680, 400, { tone: "reason", hidden: true })),
      [
        R("Here is a grammar for sums and products from Lecture 13: `E → E + E | E * E | id`. `id` stands for any number or name.", [mark("g")]),
        R("Take `id + id * id` with the numbers 2, 3 and 4. Should the computer add first or multiply first? One way gives 20, the other 14.", [unmark("g"), appear("v", "v1", "v2")]),
        R("The parse tree decides the order of work. If this grammar allows two trees, the compiler would have to guess."),
      ], { legacyStep: 14, source: "Lecture 13 p. 43" }),
    S("c06-picture", "picture", "Picture the telescope",
      st(text("t", "I saw the man with the telescope.", 500, 180, { w: 420 }),
        label("m1", "I looked through it", 300, 300, H), label("m2", "the man was holding it", 700, 300, H)),
      [
        R("'I saw the man with the telescope.' Who has the telescope? Maybe I looked through it. Maybe the man was holding it.", [appear("m1", "m2")]),
        R("The words are identical, but they group in two ways, so there are two meanings. In English we guess from context. ++A compiler cannot guess++, so its grammar must allow only one grouping.", [], "Ek line, do matlab: compiler ke liye mana hai."),
      ], { legacyStep: 14, source: "Analogy from the block 04 notes" }),
    (() => {
      const a = tree("6a", treeA, { x0: 70, x1: 430, y0: 80, dy: 105 });
      const b = tree("6b", treeB, { x0: 570, x1: 930, y0: 80, dy: 105 });
      return S("c06-build", "build", "Two trees for id + id * id",
        st(a.els, b.els, label("la", "tree A", 250, 30, { tone: "muted" }), label("lb", "tree B", 750, 30, { tone: "muted" }),
          code("va", "2 + (3 × 4) = 14", 250, 530, H), code("vb", "(2 + 3) × 4 = 20", 750, 530, H)),
        [
          R("Tree A starts with `E → E + E`, so the `+` sits at the top.", [a.grow("")]),
          R("Its right `E` uses `E → E * E`, and every remaining `E` becomes `id`. The leaves spell `id + id * id`.", [a.grow("2", "0", "20", "22")]),
          R("Tree B starts with `E → E * E` instead, so the `*` sits at the top.", [b.grow("")]),
          R("Its left `E` uses `E → E + E`. The leaves spell the same `id + id * id`.", [b.grow("0", "00", "02", "2")]),
          R("Work from the bottom up, lowest node first. Tree A multiplies first and gets 14. Tree B adds first and gets 20.", [appear("va", "vb")]),
        ], { legacyStep: 14, source: "Lecture 13 p. 43; tree counts recomputed by verify_walk.mjs" });
    })(),
    S("c06-name", "name", "Name it: ambiguous grammar",
      st(code("g", "E → E + E | E * E | id", 500, 70), label("tag", "ambiguous: id + id * id has 2 trees", 500, 135, { tone: "trap", hidden: true }),
        code("lA", "A: E ⇒ E+E ⇒ id+E ⇒ id+E*E ⇒ id+id*E ⇒ id+id*id", 500, 215, H),
        code("lB", "B: E ⇒ E*E ⇒ E+E*E ⇒ id+E*E ⇒ id+id*E ⇒ id+id*id", 500, 285, H),
        code("g2", "E → E + T | T, T → T * F | F, F → ( E ) | id", 500, 400, H), label("tag2", "unambiguous (next concept)", 500, 465, { tone: "reason", hidden: true })),
      [
        R("A grammar is an **ambiguous grammar** when some one string has two or more different parse trees. `E → E + E | E * E | id` is ambiguous, because `id + id * id` has trees A and B.", [appear("tag")]),
        R("Two different trees always give two different leftmost derivations. The LMDs of trees A and B split at the first step. So show either: two trees, or two LMDs.", [appear("lA", "lB")]),
        R("A grammar in which every string has exactly one tree is called unambiguous. Lecture 13 gives one for these sums.", [appear("g2", "tag2")]),
      ], { legacyStep: 15, source: "Notebook §2.5; Lecture 13 p. 43" }),
    // c06-watch was cut in the beginner review: c05-check and c07-watch already make both points.
    S("c06-exam", "exam", "Exam line: the definition",
      st(code("x1", "ambiguous ⇔ one w ∈ L(G) with 2 parse trees", 500, 220), code("x2", "Yacc: shift-reduce / reduce-reduce conflicts", 500, 330)),
      [
        R("[[Define: a grammar is ambiguous if some string in L(G) has two distinct parse trees, or equivalently two distinct leftmost derivations.]]"),
        R("Your teacher's Lex and Yacc guide adds that in Yacc an ambiguous grammar shows up as shift-reduce or reduce-reduce conflicts. Those words return in block 06."),
      ], { legacyStep: 20, source: "Lex & Yacc guide p. 12" }),
  ]);

// ===== c07 · Proving ambiguity: Contest 1 Q1 =====
const t1Spec = ["S", ["X", ["X", ["X", "a"], ["X", "a"]], ["X", "a"]], ["Y", "b"]];
const t2Spec = ["S", ["X", ["X", "a"], ["X", ["X", "a"], ["X", "a"]]], ["Y", "b"]];
const lmd1 = ["S", "X Y", "X X Y", "X X X Y", "a X X Y", "a a X Y", "a a a Y", "a a a b"];
const lmd2 = ["S", "X Y", "X X Y", "a X Y", "a X X Y", "a a X Y", "a a a Y", "a a a b"];
const lmd1Rules = [null, "S → XY", "X → XX", "X → XX", "X → a", "X → a", "X → a", "Y → b"];
const lmd2Rules = [null, "S → XY", "X → XX", "X → a", "X → XX", "X → a", "X → a", "Y → b"];
C("c07", "Proving ambiguity: Contest 1 Q1",
  "Contest 1 Q1 (5 marks): witness aaab, two leftmost derivations, two parse trees, and the line 'two distinct parse trees, so G is ambiguous'.",
  [
    S("c07-why", "why", "Contest 1 Q1, 5 marks",
      st(label("q", "Contest 1 · Q1 · 5 marks", 500, 80, { tone: "exam" }),
        text("qt", "Prove that the following grammar is ambiguous:", 500, 150, { w: 560 }), q1Lines(500, 240)),
      [
        R("Here is the question again: 'Prove that the following grammar is ambiguous: S → XY, X → XX | a, Y → YY | b.' It was worth 5 of the 15 contest marks."),
        R("You know what to find: one string with two different parse trees. The hard part is choosing that string, so let us hunt for it.", [mark("g1", "g2")]),
      ], { legacyStep: 1, source: "sources/assessments/CD Contest 1 Subjective_2023.pdf p. 1, Q1" }),
    S("c07-build1", "build", "Hunt for the right string",
      st(code("w1", "ab", 180, 130), label("w1l", "no doubling: 1 tree", 470, 130, H),
        code("w2", "aab", 180, 260), chip("g2a", "(aa)", 410, 260, H), label("w2l", "1 way: 1 tree", 640, 260, H),
        code("w3", "aaab", 180, 400), chip("g3a", "(aa)a", 410, 400, H), chip("g3b", "a(aa)", 620, 400, H), label("w3l", "2 trees", 820, 400, { tone: "look", hidden: true })),
      [
        R("Where can a choice hide? Only in `X → XX` and `Y → YY`, the doubling productions. `ab` uses no doubling: one tree.", [appear("w1l")]),
        R("In `aab`, `X → XX` is used once and each `X` becomes `a`. Two `X`s side by side pair up in only one way: still one tree.", [appear("g2a", "w2l")]),
        R("In `aaab`, three `X`s are needed. Now they can pair up two ways: ==(aa)a or a(aa)==. That choice gives two trees.", [appear("g3a", "g3b", "w3l"), mark("w3")], "Teen X, do tareeke."),
        R("So `aaab` is our string. By the same idea `abbb` would work too, using `Y → YY`."),
      ], { legacyStep: 15, source: "Tree counts for ab, aab, aaab, abbb recomputed by verify_walk.mjs" }),
    (() => {
      const d = deriv("7a", lmd1, { x0: 110, y0: 45, dy: 72, ruleX: 330, rules: lmd1Rules, mode: "lm" });
      const t = tree("7a", t1Spec, { x0: 600, x1: 920, y0: 70, dy: 112 });
      return S("c07-build2", "build", "Leftmost derivation 1 and tree 1",
        st(d.els, t.els),
        [
          R("Write the leftmost derivation and grow its tree together. `S ⇒ XY`, then `X → XX` on that `X`: `XXY`.", [d.step(1), t.grow(""), d.step(2), t.grow("0")]),
          R("Here is the choice: the first `X` doubles again, `X → XX`, giving `XXXY`. The left side of the tree now holds three `X`s.", [d.step(3), t.grow("00")]),
          R("Now each `X` becomes `a`, always the leftmost first: `aXXY`, `aaXY`, `aaaY`.", [d.step(4), t.grow("000"), d.step(5), t.grow("001"), d.step(6), t.grow("01")]),
          R("`Y → b` gives `aaab`. In tree 1 ++the first two `a`s hang under one `X`++: the grouping (aa)a.", [d.step(7), t.grow("1"), d.clear(), mark(t.id("00"))]),
        ], { legacyStep: 16, source: "Contest 1 Q1; both LMDs enumerated by verify_walk.mjs" });
    })(),
    (() => {
      const d = deriv("7b", lmd2, { x0: 110, y0: 45, dy: 72, ruleX: 330, rules: lmd2Rules, mode: "lm" });
      const t = tree("7b", t2Spec, { x0: 600, x1: 920, y0: 70, dy: 112 });
      return S("c07-build3", "build", "Leftmost derivation 2 and tree 2",
        st(d.els, t.els),
        [
          R("Start the same way: `S ⇒ XY ⇒ XXY`.", [d.step(1), t.grow(""), d.step(2), t.grow("0")]),
          R("Now the other choice. The first `X` becomes `a` at once: `aXY`. The leftmost blank is now the second `X`.", [d.step(3), t.grow("00")]),
          R("That `X` doubles: `X → XX` gives `aXXY`. In tree 2 ++the right `X` holds the extra pair++.", [d.step(4), t.grow("01")]),
          R("Finish leftmost: `aaXY`, `aaaY`, then `Y → b` gives `aaab` again, grouped as a(aa).", [d.step(5), t.grow("010"), d.step(6), t.grow("011"), d.step(7), t.grow("1"), d.clear(), mark(t.id("01"))]),
        ], { legacyStep: 17, source: "Contest 1 Q1" });
    })(),
    (() => {
      const a = tree("7c", t1Spec, { x0: 80, x1: 420, y0: 70, dy: 100, show: "all" });
      const b = tree("7d", t2Spec, { x0: 580, x1: 920, y0: 70, dy: 100, show: "all" });
      return S("c07-build4", "build", "Same string, different trees",
        st(a.els, b.els, label("r1", "LMD 1 after XXY: XXXY", 250, 560, H), label("r2", "LMD 2 after XXY: aXY", 750, 560, H)),
        [
          R("Here are both trees. Read the leaves of each from left to right: `a a a b` and `a a a b`. ++The same string.++", [a.edgesAll(), b.edgesAll(), trace(a.leafIds), trace(b.leafIds)]),
          R("Now look higher up. In tree 1 ==the left `X` child splits==. In tree 2 the right one does. So the trees are different.", [mark(a.id("00"), b.id("01"))]),
          R("The two derivations agree up to `XXY`, then split: `XXXY` in LMD 1 and `aXY` in LMD 2. Both are leftmost all the way, and both end in `aaab`.", [appear("r1", "r2")]),
        ], { legacyStep: 18, source: "Contest 1 Q1" });
    })(),
    S("c07-name", "name", "Name it: witness, and the four-part proof",
      st(box("k1", "1 · the string", 500, 110, { w: 420 }), box("k2", "2 · LMD 1 + tree 1", 500, 210, { w: 420, hidden: true }),
        box("k3", "3 · LMD 2 + tree 2", 500, 310, { w: 420, hidden: true }), box("k4", "4 · one-line conclusion", 500, 410, { w: 420, hidden: true })),
      [
        R("The string that shows two trees is called a **witness**. One witness is enough: if a single string has two trees, the grammar is ambiguous.", [mark("k1")]),
        R("A full proof has four parts: the witness, the first LMD with its tree, the second LMD with its tree, and a conclusion.", [unmark("k1"), appear("k2", "k3", "k4")]),
        R("The conclusion line: 'Since `aaab` has two distinct parse trees, G is ambiguous.'", [mark("k4")], "Ek gawah kaafi hai."),
      ], { legacyStep: 19, source: "Notebook §2.5 (proof layout)" }),
    S("c07-watch", "watchout", "Watch out: three proofs that fail",
      st(box("f1", "witness aab: only 1 tree", 500, 140, { w: 520, tone: "trap" }),
        box("f2", "LMD + RMD of one string", 500, 260, { w: 520, tone: "trap" }),
        box("f3", "two trees, two different strings", 500, 380, { w: 520, tone: "trap" })),
      [
        R("!!A witness with one tree!!, like `aab`, proves nothing. Check that the doubling production is used at least twice.", [mark("f1")]),
        R("An LMD and an RMD of one string can share one tree. Two trees for two different strings prove nothing. ++Both trees must spell the same string.++", [unmark("f1"), mark("f2", "f3")]),
      ], { legacyStep: 15 }),
    S("c07-check", "check", "Check: choose the witness",
      st(code("g", "E → E − E | id", 500, 250)),
      [R("Hunt for the witness the way you did for `aaab`.")],
      {
        legacyStep: 15,
        check: {
          prompt: "Which string is a witness that `E → E − E | id` is ambiguous?",
          options: ["`id − id`", "`id − id − id`", "`id`"],
          answer: 1,
          why: "`id − id − id` needs E → E − E twice, so the three ids can group as (id − id) − id or as id − (id − id): two trees. `id − id` uses the production once, so it has one tree, and `id` uses no choice at all.",
          wrong: {
            "0": "`id − id` uses E → E − E only once. Two E's pair up in one way: one tree.",
            "2": "`id` uses E → id alone. There is no choice, so there is one tree.",
          },
        },
      }),
    S("c07-exam", "exam", "Exam line: the 5-mark answer",
      st(code("a1", "1  w = aaab ∈ L(G)                (1)", 500, 120), code("a2", "2  LMD 1 + tree 1: (aa)a           (1.5)", 500, 210),
        code("a3", "3  LMD 2 + tree 2: a(aa)           (1.5)", 500, 300), code("a4", "4  two trees ⇒ G is ambiguous       (1)", 500, 390)),
      [
        R("[[Contest 1 Q1: a witness, two leftmost derivations, two trees, one conclusion line.]] The mark split shown is a practice estimate, not her official scheme."),
        R("For an extra line: L(G) = a⁺b⁺, and `X → aX | a`, `Y → bY | b` make the same strings with one tree each. The next concept shows why that works."),
      ], { legacyStep: 20, source: "Contest 1 Q1; the fix is checked by verify_walk.mjs" }),
  ]);

// ===== c08 · Precedence and associativity =====
const etfSpec = { id: "e", label: "E", children: [
  { id: "e0", label: "E", children: [{ id: "e00", label: "T", children: [{ id: "e000", label: "F", children: [{ id: "e0000", label: "id" }] }] }] },
  { id: "e1", label: "+" },
  { id: "e2", label: "T", children: [
    { id: "e20", label: "T", children: [{ id: "e200", label: "F", children: [{ id: "e2000", label: "id" }] }] },
    { id: "e21", label: "*" },
    { id: "e22", label: "F", children: [{ id: "e220", label: "id" }] },
  ] },
] };
const etfIds = []; (function walk(n) { etfIds.push(n.id); (n.children || []).forEach(walk); })(etfSpec);
const subSpec = ["E", ["E", ["E", ["T", "8"]], "−", ["T", "3"]], "−", ["T", "2"]];
C("c08", "Removing ambiguity: precedence and associativity",
  "One non-terminal per precedence level (lowest precedence nearest the start symbol); left recursion for left-associative operators, right recursion for ^.",
  [
    S("c08-why", "why", "Fix the grammar, not the guess",
      st(code("g", "E → E + E | E * E | id", 500, 140), label("v1", "20 ✗", 380, 230, { tone: "trap" }), label("v2", "14 ✓", 620, 230, { tone: "reason" }),
        code("want", "want: only the tree that gives 14", 500, 370, H)),
      [
        R("`E → E + E | E * E | id` gave two trees for `id + id * id`: 20 or 14. In maths, × is done before +, so only 14 is right."),
        R("We could tell the parser to guess well. Your teacher's way is cleaner: rewrite the grammar so that ++only the right tree can be built++.", [appear("want")]),
      ], { legacyStep: 21, source: "Lecture 13 p. 43" }),
    S("c08-picture", "picture", "Picture brackets: inside first",
      st(code("b", "2 + (3 × 4)", 500, 200), label("in", "inside first", 590, 270, { tone: "reason", hidden: true }),
        label("deep", "lower in the tree = done first", 500, 400, { tone: "reason", hidden: true })),
      [
        R("In `2 + (3 × 4)` you work out the bracket first, because it sits inside. In a parse tree, a lower node is like an inner bracket: it is worked out before the nodes above it.", [appear("in")]),
        R("So to make × happen first, × must always sit lower in the tree than +. Deeper means done first.", [appear("deep")], "Neeche wala pehle."),
      ], { legacyStep: 21 }),
    S("c08-build1", "build", "One level per operator",
      st(code("l1", "E → E + T | T", 330, 160, H), label("n1", "level 1: +", 760, 160, H),
        code("l2", "T → T * F | F", 330, 280, H), label("n2", "level 2: *", 760, 280, H),
        code("l3", "F → ( E ) | id", 330, 400, H), label("n3", "level 3: id, ( )", 760, 400, H)),
      [
        R("Give each operator its own non-terminal. The top level, `E`, makes the `+` signs: `E → E + T | T`.", [appear("l1", "n1")]),
        R("`+` joins pieces called `T`, and `T` makes the `*` signs: `T → T * F | F`. So a `*` can only appear inside a `T`, below a `+`.", [appear("l2", "n2")]),
        R("`F` is the smallest piece: an `id`, or a whole `E` inside brackets, `F → ( E ) | id`. This is Lecture 13's unambiguous version.", [appear("l3", "n3")]),
      ], { legacyStep: 21, source: "Lecture 13 p. 43" }),
    S("c08-build2", "build", "The only tree for id + id * id",
      { kind: "tree", ref: "etf", hidden: etfIds.filter((x) => x !== "e") },
      [
        R("Start at `E`. The only production that makes a `+` is `E → E + T`, so the root gets three children.", [appear("e0", "e1", "e2")]),
        R("The left `E` holds just the first `id`: `E → T`, `T → F`, `F → id`. A chain of single steps is fine.", [appear("e00"), appear("e000"), appear("e0000")]),
        R("The right `T` must make `id * id`: `T → T * F`. Its lower `T` becomes `F`, then `id`, and its `F` becomes `id`.", [appear("e20", "e21", "e22"), appear("e200", "e220"), appear("e2000")]),
        R("The `*` sits ++below the `+`++, so 3 × 4 is worked out first: 2 + 12 = 14. No other tree is possible.", [mark("e21")]),
      ], { legacyStep: 22, source: "Lecture 13 pp. 18–20, 43; tree counts recomputed by verify_walk.mjs" }),
    (() => {
      const t = tree("8s", subSpec, { x0: 330, x1: 830, y0: 70, dy: 105 });
      return S("c08-build3", "build", "Which way does 8 − 3 − 2 lean?",
        st(code("g", "E → E − T | T", 150, 70), code("g2", "T → num", 150, 140), t.els,
          code("v", "(8 − 3) − 2 = 3", 150, 330, H), label("bad", "not 8 − (3 − 2) = 7", 150, 400, { tone: "trap", hidden: true })),
        [
          R("The levels settle + against ×. But `8 − 3 − 2` repeats one operator. Maths says left to right: (8 − 3) − 2 = 3, not 8 − (3 − 2) = 7."),
          R("Use `E → E − T | T`. The extra `E` sits left of the `−`, so each new `−` is added on the left side: the tree grows down the left.", [t.grow("", "0", "00", "000", "02", "2")]),
          R("The first `−`, 8 − 3, is deepest, so it is done first. ++The tree gives (8 − 3) − 2 = 3.++", [mark(t.id("01")), appear("v", "bad")]),
        ], { legacyStep: 23, source: "Notebook §2.5 (associativity)" });
    })(),
    S("c08-name", "name", "Name it: precedence, associativity, recursion",
      st(code("a", "E → E − T", 300, 200), label("al", "left end: leans left", 300, 270, H),
        code("b", "P → F ^ P", 700, 200), label("bl", "right end: leans right", 700, 270, H)),
      [
        R("Which operator is done first is its **precedence**. Higher precedence goes deeper: one non-terminal per level, with the lowest-precedence operator nearest the start symbol."),
        R("Which side goes first when one operator repeats is its **associativity**. `−` is left-associative: (8 − 3) − 2."),
        R("`E → E − T`, with its own name at the left end, has **left recursion** and gives left-associativity. `P → F ^ P` has **right recursion** and suits `^`, which is right-associative.", [appear("al", "bl")]),
      ], { legacyStep: 24, source: "Notebook §2.5; Mid-Sem Set A Q2 (pow)" }),
    S("c08-watch", "watchout", "Watch out: precedence upside down",
      st(code("bad", "E → E * T | T,  T → T + F | F", 500, 180), label("badl", "+ deeper: 20 ✗", 500, 250, { tone: "trap" }),
        code("good", "E → E + T | T,  T → T * F | F", 500, 380), label("goodl", "* deeper: 14 ✓", 500, 450, { tone: "reason" })),
      [
        R("!!Putting `*` nearest the start symbol is upside down!!. Then `+` sits deeper, so `+` is done first and `2 + 3 × 4` gives 20.", [mark("bad")]),
        R("Check with a quick tree: the operator done first must sit lowest. And never use right recursion for `−`, or you get 8 − (3 − 2) = 7.", [unmark("bad")]),
      ], { legacyStep: 22 }),
    S("c08-check", "check", "Check: a right-recursive power",
      st(code("g", "P → F ^ P | F     F → num", 500, 200), code("s", "2 ^ 3 ^ 2", 500, 310)),
      [R("Sketch the tree on paper first. Which `^` ends up deepest?")],
      {
        legacyStep: 24,
        check: {
          prompt: "With this grammar, what is `2 ^ 3 ^ 2`?",
          options: ["64", "512", "36"],
          answer: 1,
          why: "P → F ^ P puts the repeat on the right, so the rightmost ^ is deepest and done first: 2 ^ (3 ^ 2) = 2 ^ 9 = 512. 64 is (2 ^ 3) ^ 2, the left grouping that this grammar cannot build.",
          wrong: {
            "0": "64 is (2 ^ 3) ^ 2. That grouping needs left recursion; here P repeats on the right.",
            "2": "36 would be (2 × 3) ^ 2. There is no × here; group the ^ signs from the right.",
          },
        },
      }),
    S("c08-exam", "exam", "Exam line: the pow rules",
      st(code("x1", "expr : expr '+' term | term", 500, 130), code("x2", "term : term '*' pow | pow", 500, 210),
        code("x3", "pow  : factor '^' pow | factor", 500, 290, { tone: "exam" }), code("x4", "X → aX | a     Y → bY | b", 500, 410)),
      [
        R("[[Mid-Sem Set A Q2 gave `expr` and `term` and asked for the `pow` rules: `pow : factor '^' pow | factor`.]] One level per operator, right recursion for `^`."),
        R("The same idea fixes Contest 1 Q1: `X → aX | a` and `Y → bY | b` grow one way only, so every string has one tree."),
      ], { legacyStep: 26, source: "sources/assessments/CD MidSem 2026 Written Set A.docx.pdf pp. 4–5, Test Item 3" }),
  ]);

// ===== c09 · Dangling else and real statements =====
const dA = ["S", "i", ["S", "i", ["S", "u"], "e", ["S", "u"]]];
const dB = ["S", "i", ["S", "i", ["S", "u"]], "e", ["S", "u"]];
const moSpec = ["S", ["O", "i", ["S", ["M", "i", ["M", "u"], "e", ["M", "u"]]]]];
C("c09", "Dangling else and grammars for statements",
  "The dangling else: each else goes to the nearest unmatched if; the matched / unmatched (open) split makes the grammar unambiguous.",
  [
    S("c09-why", "why", "Which if owns the else?",
      st(code("g", "S → if E then S | if E then S else S | other", 500, 110),
        code("s", "if E1 then if E2 then S1 else S2", 500, 250),
        label("q1", "inner if?", 600, 330, { tone: "look", hidden: true }), label("q2", "outer if?", 330, 330, { tone: "look", hidden: true })),
      [
        R("Statement grammars often contain `S → if E then S | if E then S else S | other`, where `S` is any statement. Now read the line `if E1 then if E2 then S1 else S2`."),
        R("There are two ifs but only one else. Does the else belong to the inner if, testing E2, or to the outer if, testing E1? The program behaves differently in each case.", [appear("q1", "q2")]),
      ], { legacyStep: 25, source: "Lecture 11 p. 3" }),
    S("c09-picture", "picture", "Picture a group-chat reply",
      st(chip("m1", "Movie tonight?", 330, 150), chip("m2", "Pizza after?", 330, 250), chip("r", "yes", 700, 360),
        label("rl", "answers the latest question", 700, 430, { tone: "reason", hidden: true })),
      [
        R("In a group chat, Riya asks 'Movie tonight?' and then 'Pizza after?'. You reply 'yes'. Most people read it as an answer to the latest question.", [arrow("r", "m2")]),
        R("Programming languages make that habit a rule: ++an else goes to the nearest if that has no else yet++.", [appear("rl")], "Else sabse paas wale if ka."),
      ], { legacyStep: 25 }),
    (() => {
      const a = tree("9a", dA, { x0: 70, x1: 430, y0: 150, dy: 105 });
      const b = tree("9b", dB, { x0: 570, x1: 930, y0: 150, dy: 105 });
      return S("c09-build1", "build", "Two trees for one if-else",
        st(code("g", "S → i S | i S e S | u", 500, 50), a.els, b.els,
          label("la", "tree A: inner if takes else", 250, 100, H), label("lb", "tree B: outer if takes else", 750, 100, H)),
        [
          R("Use your teacher's short names from Re-Mid B: `i` for 'if E then', `e` for else, `u` for any other statement. The grammar is `S → i S | i S e S | u`. Our line becomes `i i u e u`."),
          R("Tree A: the outer if uses `S → i S`; the inner if takes the else.", [appear("la"), a.grow("", "1", "11", "13")]),
          R("Tree B: the outer if takes the else; the inner if has none.", [appear("lb"), b.grow("", "1", "11", "3")]),
          R("Same leaves, two trees, so this grammar is ambiguous. ++Tree A is the one languages want.++", [trace(a.leafIds)]),
        ], { legacyStep: 25, source: "Re-Mid B Q1 short names; tree counts recomputed by verify_walk.mjs" });
    })(),
    (() => {
      const t = tree("9m", moSpec, { x0: 520, x1: 940, y0: 50, dy: 100 });
      return S("c09-build2", "build", "The matched / unmatched fix",
        st(code("g1", "S → M | O", 210, 160), code("g2", "M → i M e M | u", 210, 240, H), code("g3", "O → i S | i M e O", 210, 320, H), t.els),
        [
          R("Lecture 11's fix: two kinds of statement. In `M` every if has its else; in `O` an if still waits."),
          R("The productions are `M → i M e M | u` and `O → i S | i M e O`. ++Between `i` and its `e`, only `M` may stand.++", [appear("g2", "g3")]),
          R("Grow `i i u e u`. The outer if waits: `S → O`, `O → i S`. The inner `i u e u` uses `M → i M e M`.", [t.grow("", "0", "01", "010", "0101", "0103")]),
          R("So the else goes to the inner if, and this is the only tree.", [mark(t.id("010"))]),
        ], { legacyStep: 25, source: "Lecture 11 p. 3; Re-Mid B Q1 (statement → matched | open)" });
    })(),
    S("c09-build3", "build", "Grammars for whole statements",
      st(code("a", "assign → id = expr ;", 500, 70, H),
        code("b1", "bexpr → bexpr || bterm | bterm", 500, 170, H),
        code("b2", "bterm → bterm && bfactor | bfactor", 500, 240, H),
        code("b3", "bfactor → ! bfactor | ( bexpr ) | expr relop expr", 500, 310, H),
        code("s1", "stmt → M | O   (if, while, assign, { list })", 500, 410, H),
        code("p", "program → list     list → stmt list | ε", 500, 500, H)),
      [
        R("Exam grammars for whole statements reuse the same two tricks. An assignment is `assign → id = expr ;`, with `expr` in precedence levels. Its terminals are the lexer's tokens.", [appear("a")]),
        R("Conditions get their own levels: `||` at the top, `&&` one level deeper, `!` deeper still. So `&&` is done before `||`, just as `*` is before `+`. `relop` is the lexer's token for `<`, `<=`, `==` and the rest.", [appear("b1", "b2", "b3")]),
        R("Statements reuse the M / O split; while and assignment are more kinds of statement. A program is `list → stmt list | ε`: the ε lets the list stop, so an empty program is allowed.", [appear("s1", "p")]),
      ], { legacyStep: 39, source: "Lex & Yacc guide p. 18 (MiniLang grammar)" }),
    S("c09-name", "name", "Name it: dangling else, matched, unmatched",
      st(code("m", "i u e u", 300, 220), label("ml", "every if has its else", 300, 290, H),
        code("o", "i u", 700, 220), label("ol", "an if still waits", 700, 290, H)),
      [
        R("The if-else problem is called the **dangling else**: an else that could hang from two different ifs."),
        R("A **matched statement** has an else for every if inside it. An **unmatched statement** still has at least one if without an else; Re-Mid B calls it 'open'.", [appear("ml", "ol")]),
        R("The rule to remember: each else goes to the nearest unmatched if."),
      ], { legacyStep: 25, source: "Lecture 11 p. 3" }),
    S("c09-check", "check", "Check: who owns the else?",
      st(code("g1", "S → M | O", 500, 140), code("g2", "M → i M e M | u", 500, 210), code("g3", "O → i S | i M e O", 500, 280), code("s", "i i u e u", 500, 400)),
      [R("Try giving the else to each if in turn, and test each try against the grammar.")],
      {
        legacyStep: 25,
        check: {
          prompt: "In this grammar, which if owns the else in `i i u e u`?",
          options: ["The inner if", "The outer if", "Both: it is still ambiguous"],
          answer: 0,
          why: "If the outer if owned the else, the part before e would be `i u`, an if with no else. That is unmatched, and only M may stand before e. So the inner `i u e u` is matched, the outer if stays open, and the grammar allows exactly one tree.",
          wrong: {
            "1": "Then `i u` would stand before e. It is unmatched, which this grammar forbids there.",
            "2": "The rewrite has exactly one tree for this line; that is the point of the split.",
          },
        },
      }),
    S("c09-exam", "exam", "Exam line: the Re-Mid B grammar",
      st(code("x1", "statement → matched | open", 500, 160), code("x2", "matched → if cond matched else matched | unconditional", 500, 250),
        code("x3", "open → if cond matched else open | if cond statement", 500, 340)),
      [
        R("[[Re-Mid Set B Q1 begins: 'Consider the unambiguous if-else grammar. statement → matched | open …'.]] Its table is block 06; here, know why it is unambiguous."),
        R("A likely question: write a grammar for assignment, if-else and while statements with arithmetic and Boolean expressions. Use precedence levels plus the matched / open split."),
      ], { legacyStep: 41, source: "sources/assessments/CD MidSem 2026 Written Set B_2023.pdf p. 1, Q1" }),
  ]);

// ===== c10 · Left recursion and left factoring =====
C("c10", "Left recursion and left factoring",
  "A → Aα | β becomes A → βA′, A′ → αA′ | ε; A → αβ₁ | αβ₂ becomes A → αA′, A′ → β₁ | β₂. Eliminate left recursion, then left factor.",
  [
    S("c10-why", "why", "A parser that never starts reading",
      st(code("c0", "void E() {", 330, 150), code("c1", "  E();", 330, 220, { tone: "trap" }), code("c2", "  match('+');", 330, 290), code("c3", "  T();", 330, 360), code("c4", "}", 330, 430),
        label("lp", "calls itself before reading", 760, 220, { tone: "trap", hidden: true })),
      [
        R("In block 05 you will build a parser from the top. Each non-terminal becomes a function that follows its production from left to right."),
        R("For `E → E + T`, the function for `E` starts by calling `E`, which calls `E` again, and again. ++It never reads a single token.++ The program runs until it crashes.", [appear("lp"), mark("c1")]),
      ], { legacyStep: 27, source: "Notebook §2.10" }),
    // c10-picture (helpline) was cut in the beginner review: it repeated c10-why without adding a skill.
    S("c10-build1", "build", "What E → E + T | T really makes",
      st(code("g", "E → E + T | T", 200, 70),
        code("r1", "T", 500, 150, H), code("r2", "T + T", 500, 220, H), code("r3", "T + T + T", 500, 290, H),
        code("n1", "E  → T E′", 500, 410, H), code("n2", "E′ → + T E′ | ε", 500, 480, H)),
      [
        R("Unfold `E → E + T | T`. Using `T` at once gives `T`. One `E + T` first gives `T + T`. Two give `T + T + T`.", [appear("r1", "r2", "r3")]),
        R("So `E` makes ++one `T`, then any number of `+ T`++. We can build that from left to right instead."),
        R("First the `T`: `E → T E′`. Then a new non-terminal `E′`, read 'E prime', adds `+ T` again and again, or stops with ε: `E′ → + T E′ | ε`.", [appear("n1", "n2")]),
      ], { legacyStep: 28, source: "Notebook §2.10 (worked expression example)" }),
    (() => {
      const d = deriv("10", ["E", "T E′", "T + T E′", "T + T"], { x0: 380, y0: 170, dy: 100, ruleX: 700, rules: [null, "E → T E′", "E′ → + T E′", "E′ → ε"], mode: "lm", w: 44, pitch: 50, marks: [null, 0, 1, 3] });
      return S("c10-build2", "build", "Make T + T with the new rules",
        st(code("g", "E → T E′    E′ → + T E′ | ε", 500, 60), d.els),
        [
          R("Start: `E ⇒ T E′`. The `T` comes first, so nothing calls `E` before reading.", [d.step(1)]),
          R("`E′ → + T E′` adds one `+ T`: `T + T E′`.", [d.step(2)]),
          R("`E′ → ε` stops: `T + T`. ++The same strings as before, and no production starts with its own name.++", [d.step(3), d.clear()]),
        ], { legacyStep: 28, source: "Notebook §2.10; languages compared by verify_walk.mjs" });
    })(),
    S("c10-build3", "build", "Two productions that start the same way",
      st(code("g", "S → if E then S else S | if E then S", 500, 100),
        code("f1", "S → if E then S S′", 500, 300, H), code("f2", "S′ → else S | ε", 500, 380, H),
        label("pre", "shared start: if E then S", 500, 180, { tone: "look", hidden: true })),
      [
        R("A second trap for a top-down parser: `S → if E then S else S | if E then S`, where `S` is any statement. Seeing the word `if`, which choice should it take? Both start the same way."),
        R("The shared start is `if E then S`. Write it once and decide later: `S → if E then S S′`.", [appear("pre", "f1")]),
        R("`S′` makes the different endings: `S′ → else S | ε`. Now the parser reads the shared part first, then chooses by whether `else` comes next.", [appear("f2")], "Common hissa pehle, faisla baad mein."),
      ], { legacyStep: 30, source: "Notebook §2.11; Re-Mid B Q1 ('Using left factoring, we restate these rules')" }),
    S("c10-name", "name", "Name it: left recursion kinds, left factoring",
      st(code("f1", "A → A α | β   ⇒   A → β A′,  A′ → α A′ | ε", 500, 200, H),
        code("f2", "A → α β₁ | α β₂   ⇒   A → α A′,  A′ → β₁ | β₂", 500, 380, H)),
      [
        R("`A → A α` has **direct left recursion**: A starts with itself in one step. Here α and β are any rows of symbols, and β does not start with A."),
        R("The fix: `A → A α | β` becomes `A → β A′` and `A′ → α A′ | ε`. When A returns to itself only after several steps, it is **indirect left recursion**.", [appear("f1")]),
        R("Pulling out a shared start, `A → α β₁ | α β₂` into `A → α A′`, `A′ → β₁ | β₂`, is **left factoring**.", [appear("f2")]),
      ], { legacyStep: 29, source: "Notebook §§2.10–2.11" }),
    S("c10-watch", "watchout", "Watch out: hidden recursion, missing ε",
      st(code("g", "S → Aa | b     A → Sc | d", 500, 90), code("loop", "S ⇒ Aa ⇒ Sca", 500, 170),
        code("s1", "A → Aac | bc | d", 500, 290, H), code("s2", "A → bcA′ | dA′    A′ → acA′ | ε", 500, 380, H)),
      [
        R("In `S → Aa | b`, `A → Sc | d`, no production starts with its own name, yet `S ⇒ Aa ⇒ Sca` comes back to `S`. Put S's choices into `A → Sc`: `A → Aac | bc | d`.", [mark("loop"), appear("s1")]),
        R("Now the recursion is direct, so `A → bcA′ | dA′` and `A′ → acA′ | ε`. And !!never drop the ε!!: without it, `A′` can never stop.", [unmark("loop"), appear("s2")]),
      ], { legacyStep: 29, source: "Notebook §2.10 (indirect example); languages compared by verify_walk.mjs" }),
    S("c10-check", "check", "Check: write the A′ production",
      st(code("g", "A → Ab | c", 500, 200), code("n", "A → cA′", 500, 300)),
      [R("Name α and β first, then use the formula from the Name-it scene.")],
      {
        legacyStep: 28,
        check: {
          prompt: "Which A′ production completes the removal?",
          options: ["`A′ → bA′ | ε`", "`A′ → bA′`", "`A′ → A′b | ε`"],
          answer: 0,
          why: "Here α = b and β = c, so A makes c followed by any number of b's. A → cA′ gives the c, and A′ → bA′ | ε adds b's or stops. Without ε, A′ never stops; A′ → A′b puts the recursion back on the left.",
          wrong: {
            "1": "Without ε, A′ can never stop, so no string would ever be finished.",
            "2": "A′ → A′b starts with A′ again: still left recursion.",
          },
        },
      }),
    S("c10-exam", "exam", "Exam line: recursion out, then factor",
      st(code("x1", "eliminate left recursion  →  left factor", 500, 200), code("x2", "O → i T     T → M e O | S", 500, 320)),
      [
        R("[[Lecture 10: eliminate left recursion, then left factor, to get a grammar for a predictive parser.]] Name α and β, then apply the formula."),
        R("Its page 25 adds that a left-recursive grammar can never be used by block 05's predictive parser. Re-Mid B Q1 shows her own left factoring: `O → i T`, `T → M e O | S`."),
      ], { legacyStep: 31, source: "Lecture 10 pp. 3, 25; Re-Mid B Q1" }),
  ]);

// ===== c11 · Chomsky Normal Form =====
C("c11", "Chomsky Normal Form",
  "CNF: every production is A → BC or A → a. Order: remove ε-productions, unit productions, useless symbols, then isolate terminals and binarize.",
  [
    S("c11-why", "why", "One small shape for every rule",
      st(code("ok1", "S → XY", 300, 160, { tone: "reason" }), code("ok2", "X → a", 700, 160, { tone: "reason" }),
        code("no1", "S → (S)S", 300, 340), code("no2", "X → Λ", 700, 340), label("nol", "must be rewritten", 500, 420, { tone: "trap", hidden: true })),
      [
        R("Some methods work best when every production has the same tiny shape. Lecture 08 drills this conversion with three worked examples."),
        R("The target: every production makes exactly two non-terminals, like `S → XY`, or exactly one terminal, like `X → a`. Nothing else is allowed.", [mark("ok1", "ok2")]),
        R("So productions like `S → (S)S` or `X → Λ` must be rewritten without changing the language. Λ is your teacher's handwritten ε. Getting there takes five tidy-up jobs, always in the same order.", [unmark("ok1", "ok2"), appear("nol")]),
      ], { legacyStep: 32, source: "Lecture 08 (Lecture_12.png), 'Q. Convert into …'" }),
    // c11-picture was cut in the beginner review; its "five jobs" line moved into c11-why.
    S("c11-build1", "build", "Job 1: remove the empty production",
      st(code("b1", "S → aX | bX", 260, 160), code("b2", "X → a | b | Λ", 260, 240, { tone: "look" }),
        code("a1", "S → aX | bX | a | b", 700, 160, H), code("a2", "X → a | b", 700, 240, H),
        label("c1", "aX → a,  bX → b", 480, 360, { tone: "reason", hidden: true })),
      [
        R("Lecture 08 exercise 1: `S → aX | bX` and `X → a | b | Λ`. Because `X → Λ`, the `X` can vanish."),
        R("So every production containing `X` gets a copy with that `X` left out: `aX` gives `a`, and `bX` gives `b`.", [appear("c1")]),
        R("Now delete `X → Λ`. ++The language is unchanged++: `S → aX | bX | a | b` and `X → a | b`.", [appear("a1", "a2")]),
      ], { legacyStep: 33, source: "Lecture 08 Λ-removal exercise 1; languages compared by verify_walk.mjs" }),
    S("c11-build2", "build", "Jobs 2 and 3: renaming and dead symbols",
      st(code("g1", "S → A | bb", 230, 130), code("g2", "A → B | b", 230, 210), code("g3", "B → S | a", 230, 290),
        code("ch", "S → A → B", 700, 130, H), code("res", "S → a | b | bb", 700, 290, H),
        label("dead", "A, B unreachable: delete", 700, 380, { tone: "trap", hidden: true })),
      [
        R("Lecture 08 Example 1: `S → A | bb`, `A → B | b`, `B → S | a`. A production like `S → A` only renames; it makes nothing new.", [mark("g1")]),
        R("Follow the chain: `S` reaches `A` and `B` by renaming. So `S` collects their real right sides: `S → a | b | bb`.", [unmark("g1"), appear("ch", "res")]),
        R("Now nothing reaches `A` or `B` from `S`. They are dead weight, so delete them. Symbols that can never finish into terminals are deleted too.", [appear("dead"), dim("g2", "g3")]),
      ], { legacyStep: 34, source: "Lecture 08 Example 1; languages compared by verify_walk.mjs" }),
    S("c11-build3", "build", "Jobs 4 and 5: the contest grammar",
      st(code("g", "S → (S)S | ()", 230, 90), code("iso", "A → (     B → )", 700, 90, H),
        code("s1", "S → ASBS | AB", 500, 230, H),
        code("s2", "S → AX | AB", 300, 380, H), code("s3", "X → SY", 560, 380, H), code("s4", "Y → BS", 780, 380, H)),
      [
        R("Take Contest 1 Q3's grammar, `S → (S)S | ()`. Job 4: in any right side of two or more symbols, give each terminal its own production: `A → (` and `B → )`.", [appear("iso")]),
        R("Swap them in: `S → ASBS | AB`. `AB` is already two non-terminals.", [appear("s1")]),
        R("Job 5: `ASBS` has four symbols. Cut it into pairs with new names: `S → AX`, `X → SY`, `Y → BS`. Every production is now two non-terminals or one terminal.", [dim("s1"), appear("s2", "s3", "s4")]),
      ], { legacyStep: 36, source: "Contest 1 Q3 grammar; CNF and language checked by verify_walk.mjs" }),
    S("c11-name", "name", "Name it: CNF and its five jobs",
      st(code("shape", "A → BC   or   A → a", 500, 110),
        ["1 remove ε-productions", "2 remove unit productions", "3 remove useless symbols", "4 isolate terminals", "5 binarize"].map((t, i) =>
          label("j" + i, t, 500, 220 + i * 65, H))),
      [
        R("The target shape is **Chomsky Normal Form** (CNF): every production is `A → BC` or `A → a`.", [], "Do non-terminal, ya ek terminal."),
        R("An **ε-production** is `A → ε`, written `A → Λ` in Lecture 08. A **unit production** only renames, like `A → B`. A **useless symbol** cannot be reached from S, or never finishes into terminals."),
        R("The order: remove ε-productions, then unit productions, then useless symbols, then isolate terminals, then binarize (cut into pairs).", [appear("j0", "j1", "j2", "j3", "j4")]),
      ], { legacyStep: 37, source: "Lecture 08; Notebook §2.6" }),
    S("c11-watch", "watchout", "Watch out: two shape slips",
      st(code("bad", "X → bY", 280, 200), label("badl", "terminal + non-terminal ✗", 280, 270, { tone: "trap" }),
        code("ok", "A → a", 720, 200), label("okl", "already CNF: leave it", 720, 270, { tone: "reason" })),
      [
        R("!!`X → bY` is not CNF!!: it mixes a terminal with a non-terminal. Isolate the `b` first.", [mark("bad")]),
        R("But `A → a` is already fine, so do not give a lone terminal a new production. And keep the order: removing ε-productions can create new unit productions.", [unmark("bad")]),
      ], { legacyStep: 32 }),
    S("c11-check", "check", "Check: spot the rule that breaks CNF",
      st(code("r", "S → AB     A → aB     B → b", 500, 250)),
      [R("Each production must be two non-terminals, or one terminal.")],
      {
        legacyStep: 32,
        check: {
          prompt: "Which production is NOT in Chomsky Normal Form?",
          options: ["`S → AB`", "`A → aB`", "`B → b`"],
          answer: 1,
          why: "CNF allows exactly two non-terminals (A → BC) or exactly one terminal (A → a). A → aB mixes the terminal a with the non-terminal B, so it must be fixed by isolating a. S → AB and B → b already have the allowed shapes.",
          wrong: {
            "0": "S → AB is two non-terminals: an allowed shape.",
            "2": "B → b is one terminal: an allowed shape.",
          },
        },
      }),
    S("c11-exam", "exam", "Exam line: convert into CNF",
      st(code("x1", "S → AX | AB   X → SY   Y → BS   A → (   B → )", 500, 120),
        label("pen", "finish exercise 1 on paper first", 500, 260, { tone: "look", hidden: true }),
        code("e1", "after job 1:  S → aX | bX | a | b    X → a | b", 500, 330, H),
        code("e2", "CNF:  S → CX | DX | a | b   X → a | b   C → a   D → b", 500, 430, H)),
      [
        R("[[Lecture 08: 'Q. Convert into CNF'. Show one block of working per job, in order.]]"),
        R("Finish by checking each production against `A → BC` or `A → a`, as in the Q3 answer on the board."),
        R("Now finish Lecture 08 exercise 1 on paper: run jobs 2 to 5 on job 1's result, then continue.", [appear("pen", "e1")]),
        R("No unit productions, no useless symbols. Job 4 adds `C → a` and `D → b`, so `S → CX | DX | a | b`; the lone `a` and `b` stay. Job 5 has nothing to cut.", [hide("pen"), appear("e2")]),
      ], { legacyStep: 37, source: "Lecture 08; exercise 1 finished by hand in the beginner review" }),
  ]);

// ===== c12 · The pushdown automaton =====
const anbnRows = [
  { q: "q0", inp: "aabb", stack: "Z0" },
  { q: "q0", inp: "abb", stack: "Z0a", mv: "a, Z0 / aZ0" },
  { q: "q0", inp: "bb", stack: "Z0aa", mv: "a, a / aa" },
  { q: "q1", inp: "b", stack: "Z0a", mv: "b, a / ε" },
  { q: "q1", inp: "", stack: "Z0", mv: "b, a / ε" },
  { q: "q2", inp: "", stack: "Z0", mv: "ε, Z0 / Z0" },
];
C("c12", "The pushdown automaton",
  "A PDA is (Q, Σ, Γ, δ, q0, Z0, F): states plus one stack; a move reads a symbol or ε, pops the top and pushes a string. It accepts by final state or by empty stack.",
  [
    S("c12-why", "why", "A machine that can count",
      st(code("s", "aaabbb", 500, 200), label("need", "remember: 3 a's", 500, 280, { tone: "look", hidden: true }),
        label("lim", "no fixed limit on n", 500, 360, { tone: "reason", hidden: true })),
      [
        R("A grammar describes aⁿbⁿ. But the parser also needs a machine that reads a string from left to right and answers yes or no."),
        R("A DFA from block 02 has a fixed number of circles, so, like a regex, it cannot count without limit. To check `aaabbb` it must remember how many `a`s it saw, so it needs a memory that can grow.", [appear("need", "lim")]),
      ], { legacyStep: 42, source: "Lecture 03 p. 27 (block 01)" }),
    S("c12-picture", "picture", "Picture a pile of plates",
      st(chip("pl0", "plate", 500, 420), chip("pl1", "plate", 500, 350), chip("pl2", "plate", 500, 280, H),
        label("top", "only the top plate", 720, 280, { tone: "look", hidden: true })),
      [
        R("In a canteen, clean plates sit in a pile. You may put a plate on top, or take the top plate off. You cannot pull one from the middle.", [appear("pl2", "top")]),
        R("To count `a`s, add a plate for each `a`. For each `b`, take one away. If the plates and the `b`s run out together, the counts matched.", [hide("pl2")], "Har a pe plate rakho, har b pe uthao."),
      ], { legacyStep: 42, source: "Analogy from the block 04 blueprint" }),
    (() => {
      const p = pdaTrace("12", "aabb", anbnRows.slice(0, 5), { idX: 260, rowY0: 1000, rowDy: 0, mvX: 0, tapeX0: 434, tapeY: 140, stackX0: 380, stackY: 340, show: 1 });
      // only the tape and the pile here: drop the snapshot rows (they come in build3)
      const els = p.els.filter((e) => !/^I12/.test(e.id));
      return S("c12-build1", "build", "Plates for aabb",
        st(label("in", "input", 330, 140, { tone: "muted" }), els,
          label("bot", "bottom", 380, 410, { tone: "muted" }), label("tp", "top →", 620, 410, { tone: "muted" }),
          label("res", "Z0 on top, input done: yes", 500, 520, { tone: "reason", hidden: true })),
        [
          R("Here is the input `aabb` and a pile. A special mark, `Z0`, sits at the bottom so we can tell when the pile is empty.", [mark("K12p0_Z")]),
          R("Read `a`: put an `a` on the pile. Read the next `a`: put another. ++The top of the pile is on the right++, as in your teacher's parsing traces.", [unmark("K12p0_Z"), trace("P12t0"), appear("K12p1_a"), trace("P12t1"), appear("K12p2_a")]),
          R("Each `b` takes one `a` off the top.", [trace("P12t2"), hide("K12p2_a"), trace("P12t3"), hide("K12p1_a")]),
          R("The input is finished and `Z0` is on top again: the counts matched, yes. With `aab`, an `a` would be left over: no.", [mark("K12p0_Z"), appear("res")]),
        ], { legacyStep: 43, source: "Lecture 09 (aⁿbⁿ machine); simulated by verify_walk.mjs" });
    })(),
    S("c12-build2", "build", "Positions and moves",
      st(box("q0", "q0", 200, 250, { w: 110 }), box("q1", "q1", 500, 250, { w: 110 }), box("q2", "q2", 800, 250, { w: 110 }),
        label("loop0a", "a, Z0 / aZ0", 200, 130, H), label("loop0b", "a, a / aa", 200, 165, H), label("loop1", "b, a / ε", 500, 160, H),
        label("yes", "means yes", 800, 320, { tone: "reason", hidden: true }),
        code("key", "read, pop / push", 500, 450, H)),
      [
        R("Like a DFA, the machine has positions `q0`, `q1`, `q2`, and starts in `q0`.", [mark("q0")]),
        R("Each move is written `read, pop / push`. `a, Z0 / aZ0` means read `a`, take `Z0` off, put back `aZ0`. The push is written ==top first==, so `a` lands on top.", [unmark("q0"), appear("key", "loop0a")]),
        R("In `q0`, `a, a / aa` adds an `a`. The first `b` moves to `q1` with `b, a / ε`: pop an `a`, push nothing.", [appear("loop0b"), arrow("q0", "q1", "b, a / ε")]),
        R("`q1` pops one `a` per `b`. When `Z0` shows again, `ε, Z0 / Z0` moves to `q2` without reading. `q2` means yes.", [appear("loop1", "yes"), arrow("q1", "q2", "ε, Z0 / Z0")]),
      ], { legacyStep: 43, source: "Notebook §2.7 (δ-notation for the Lecture 09 machine)" }),
    (() => {
      const p = pdaTrace("12t", "aabb", anbnRows, { idX: 260, rowY0: 70, rowDy: 78, mvX: 520, tapeX0: 738, tapeY: 220, stackX0: 724, stackY: 380, stateXY: [800, 80] });
      return S("c12-build3", "build", "The written trace of aabb",
        st(p.els, label("stl", "position", 800, 30, { tone: "muted" }), label("tl", "input", 800, 165, { tone: "muted" }), label("kl", "pile, top →", 800, 440, { tone: "muted" })),
        [
          R("Each row is a snapshot: (position, unread input, pile). Start: `(q0, aabb, Z0)`. Read `a` and push.", [p.start(), p.step(1)]),
          R("Read the second `a`: the pile is `Z0aa`.", [p.step(2)]),
          R("Read `b`: move to `q1` and pop one `a`.", [p.step(3)]),
          R("Read the last `b` and pop again. Nothing is left to read: ε.", [p.step(4)]),
          R("`Z0` is on top, so `ε, Z0 / Z0` moves to `q2` without reading. ++Input finished, in `q2`: yes.++", [p.step(5)]),
        ], { legacyStep: 44, source: "Lecture 09; Notebook §2.7; every row simulated by verify_walk.mjs" });
    })(),
    S("c12-name1", "name", "Name it: state, stack, PDA",
      { kind: "automaton", ref: "anbn" },
      [
        R("Each position is a **state**, as in a DFA. `q0` is the start state, and `q2`, drawn with a double ring, is an accepting state. The pile is a **stack**: push puts a symbol on top, pop takes the top off.", [mark("q0", "q2")]),
        R("A machine that reads its input with states and one stack is a **pushdown automaton** (PDA). `Z0` is the **bottom marker**.", [unmark("q0", "q2"), trace("q0", "q1", "q2")]),
        R("Formally P = (Q, Σ, Γ, δ, q0, Z0, F): states, input symbols, stack symbols, moves, start state, bottom marker, accepting states."),
      ], { legacyStep: 42, source: "Notebook §2.7; Lecture 09 ('Γ = stack alphabet, Σ = tape alphabet')" }),
    S("c12-name2", "name", "Name it: snapshots and two ways to say yes",
      st(code("id", "(q0, abb, Z0a)  ⊢  (q0, bb, Z0aa)", 500, 120),
        code("fs", "final state:  (q2, ε, Z0)", 500, 280, H), code("es", "empty stack:  (q1, ε, ε)", 500, 380, H),
        label("esl", "last move ε, Z0 / ε", 500, 440, { tone: "muted", hidden: true })),
      [
        R("Each row `(state, unread input, stack)` is an **instantaneous description**, or ID. The sign ⊢ means 'moves in one step to'.", [mark("id")]),
        R("Our machine said yes in state `q2`: **acceptance by final state**. The input must be finished, but the stack may still hold `Z0`.", [unmark("id"), appear("fs")]),
        R("Another machine pops `Z0` with `ε, Z0 / ε` and says yes when the stack is empty: **acceptance by empty stack**. Both kinds accept the same languages.", [appear("es", "esl")]),
      ], { legacyStep: 46, source: "Notebook §2.7" }),
    S("c12-watch", "watchout", "Watch out: which end is the top?",
      st(code("mv", "move:  a, Z0 / aZ0", 500, 120),
        code("ours", "our trace:  Z0a", 300, 260), label("oursl", "top at right", 300, 320, { tone: "reason" }),
        code("nb", "Notebook:  aZ0", 700, 260), label("nbl", "top at left", 700, 320, { tone: "muted" }),
        label("fs", "final state: Z0 may stay", 500, 450, { tone: "trap", hidden: true })),
      [
        R("The move `a, Z0 / aZ0` writes the push ==top first==. Our trace puts the top on the right, so the stack reads `Z0a`. The Notebook puts the top on the left: `aZ0`.", [mark("ours")]),
        R("!!Always head your trace column 'stack, top at right'.!! Also, a final-state machine does not need an empty stack; only the empty-stack kind does.", [unmark("ours"), appear("fs")]),
      ], { legacyStep: 43, source: "research/teacher-style.md §8 (her traces put the top on the right)" }),
    S("c12-check", "check", "Check: one push",
      st(code("id", "(q0, abb, Z0a)", 500, 200), code("mv", "a, a / aa", 500, 300)),
      [R("The move replaces the top `a` by `aa`. Write the top on the right.")],
      {
        legacyStep: 44,
        check: {
          prompt: "The machine reads `a` with `a, a / aa`. What is the new stack, top at the right?",
          options: ["`Z0aa`", "`aaZ0`", "`Z0a`"],
          answer: 0,
          why: "The move pops the top a and pushes aa, so one a more than before. Z0a becomes Z0aa with the top on the right. aaZ0 is the same stack written top-left, the Notebook's way, and Z0a forgets the push.",
          wrong: {
            "1": "That is the top-left way of writing it. Here the top is on the right.",
            "2": "The a is pushed, not ignored: the pile grows by one.",
          },
        },
      }),
    S("c12-exam", "exam", "Exam line: PDA for aⁿbⁿ",
      st(code("x1", "moves + acceptance mode + one ID per row", 500, 180), code("x2", "final state ≡ empty stack (same power)", 500, 280), code("x3", "finite automaton ⊂ PDA ⊂ Turing machine", 500, 380)),
      [
        R("[[Design a PDA for aⁿbⁿ and trace `aabb`: write the moves, the acceptance mode, then one ID per row.]]"),
        R("For MCQs: final state and empty stack accept the same languages, and a PDA can check everything a finite automaton can, plus nesting like aⁿbⁿ."),
      ], { legacyStep: 47, source: "Notebook §2.7; Lecture 20 p. 2 (the DFA ⊂ PDA ⊂ TM ladder)" }),
  ]);

// ===== c13 · CFG → PDA: Contest 1 Q3 =====
const q3Rows = [
  { q: "q", inp: "(())()", stack: "S" },
  { q: "q", inp: "(())()", stack: "S)S(", mv: "1 expand" },
  { q: "q", inp: "())()", stack: "S)S", mv: "3 match (" },
  { q: "q", inp: "())()", stack: "S))(", mv: "2 expand" },
  { q: "q", inp: "))()", stack: "S))", mv: "3 match (" },
  { q: "q", inp: ")()", stack: "S)", mv: "4 match )" },
  { q: "q", inp: "()", stack: "S", mv: "4 match )" },
  { q: "q", inp: "()", stack: ")(", mv: "2 expand" },
  { q: "q", inp: ")", stack: ")", mv: "3 match (" },
  { q: "q", inp: "", stack: "", mv: "4 match )" },
];
const q3Opts = { br: ["[", "]"], idX: 250, rowDy: 90, mvX: 520, tapeX0: 710, tapeY: 160, stackX0: 724, stackY: 360 };
C("c13", "CFG → PDA: Contest 1 Q3",
  "Contest 1 Q3 (4 marks): one state q, start stack S, ε, A / α for each production, a, a / ε for each terminal, accept by empty stack, and a trace to [q, ε, ε].",
  [
    S("c13-why", "why", "Contest 1 Q3, 4 marks",
      st(label("q", "Contest 1 · Q3 · 4 marks", 500, 80, { tone: "exam" }),
        text("qt", "Construct a PDA that accepts the language generated by the given CFG.", 500, 170, { w: 840 }),
        code("g", "S → (S)S | ()", 500, 260), label("bad", "shortcut: push on (, pop on )", 500, 380, { tone: "trap", hidden: true })),
      [
        R("Contest 1 Q3, 4 marks: 'Construct a Pushdown Automaton (PDA) that accepts the language generated by the given context-free grammar (CFG). S → (S) S | ()'."),
        R("A tempting shortcut is a bracket counter: push on `(`, pop on `)`. ++Before building anything, check which strings this grammar really makes.++", [appear("bad")]),
      ], { legacyStep: 48, source: "sources/assessments/CD Contest 1 Subjective_2023.pdf p. 1, Q3" }),
    S("c13-build1", "build", "Read the language first",
      st(code("g", "S → (S)S | ()", 500, 60),
        code("w1", "()", 200, 180, H), label("w1l", "S → ()", 200, 240, { tone: "reason", hidden: true }),
        code("w2", "(())()", 450, 180, H), label("w2l", "(S)S, both S → ()", 450, 240, { tone: "reason", hidden: true }),
        code("w3", "()()", 200, 380, H), label("w3l", "inner S empty: no", 200, 440, { tone: "trap", hidden: true }),
        code("w4", "(())", 450, 380, H), label("w4l", "last S empty: no", 450, 440, { tone: "trap", hidden: true }),
        label("cnt", "a bracket counter says yes to both", 780, 410, { tone: "trap", hidden: true })),
      [
        R("`S → ()` makes `()`. `S → (S)S` with both inner `S`s as `()` makes `(())()`.", [appear("w1", "w1l", "w2", "w2l")]),
        R("There is no production `S → ε`, so an `S` is never empty. `()()` would need the inner `S` to be empty, so it is not in the language.", [appear("w3", "w3l")]),
        R("`(())` would need the last `S` to be empty, so it is not in the language either. !!A bracket counter accepts both!!, so it is the wrong answer.", [appear("w4", "w4l", "cnt")]),
      ], { legacyStep: 48, source: "Language checked by verify_walk.mjs on every bracket string up to length 10" }),
    S("c13-build2", "build", "One move per production, one per terminal",
      st(box("q", "q", 200, 250, { w: 110 }), label("sk", "stack starts as S", 200, 330, { tone: "muted", hidden: true }),
        code("m1", "1   ε, S / (S)S", 620, 110, H), code("m2", "2   ε, S / ()", 620, 200, H),
        code("m3", "3   (, ( / ε", 620, 310, H), code("m4", "4   ), ) / ε", 620, 400, H),
        label("acc", "yes: input done and stack empty", 620, 500, { tone: "reason", hidden: true })),
      [
        R("Use one state, `q`, and start the stack with just `S`. The stack will hold what we still expect to read.", [mark("q"), appear("sk")]),
        R("For each production, add a move that swaps `S` for its right side without reading: `ε, S / (S)S` and `ε, S / ()`.", [unmark("q"), appear("m1", "m2")]),
        R("For each terminal, add a move that reads it when the same symbol is on top, and pops it: `(, ( / ε` and `), ) / ε`.", [appear("m3", "m4")]),
        R("Say yes when the input is finished and the stack is empty. Four moves, one state.", [appear("acc")]),
      ], { legacyStep: 49, source: "Notebook §2.7 (one-state construction)" }),
    S("c13-build3", "build", "Push order: ( must land on top",
      st(label("al", "right side of S → (S)S", 500, 60, { tone: "muted" }),
        ["(", "S", ")", "S"].map((c, i) => char("al" + i, c, 434 + i * 44, 130)),
        char("k0", "S", 404, 380), slot("sl0", "", 404, 380, { w: 44, hidden: true }), slot("sl1", "", 454, 380, { w: 44 }), slot("sl2", "", 504, 380, { w: 44 }), slot("sl3", "", 554, 380, { w: 44 }),
        label("bot", "bottom", 404, 450, { tone: "muted" }), label("tp", "top →", 610, 450, { tone: "muted" }),
        label("res", "stack: S)S(", 800, 380, { tone: "reason", hidden: true })),
      [
        R("Expand `S` with `S → (S)S`. Pop the `S`. Now `(S)S` must go on with `(` on top, because `(` is what we expect to read next.", [mark("al0"), hide("k0")]),
        R("The top is on the right, so push from the far end of `(S)S`: first the last `S`, then `)`.", [unmark("al0"), fly("al3", "sl0"), fly("al2", "sl1")]),
        R("Then the middle `S`, and finally `(` on top. The stack now reads `S)S(`: the production's right side, mirrored.", [fly("al1", "sl2"), fly("al0", "sl3"), appear("res")]),
        R("Read it from the top, right to left, and it spells `( S ) S` again. ++Mirrored on paper, correct order from the top.++", [trace("al0", "al1", "al2", "al3")], "Ulta likho, top se seedha padho."),
      ], { legacyStep: 50, source: "research/teacher-style.md §8 (E → TE′ appears as $E′T)" }),
    (() => {
      const p = pdaTrace("13a", "(())()", q3Rows.slice(0, 5), { ...q3Opts, rowY0: 90 });
      return S("c13-build4", "build", "Trace (())(): the first half",
        st(p.els, label("tl", "input", 820, 100, { tone: "muted" }), label("kl", "stack, top →", 800, 430, { tone: "muted" })),
        [
          R("Trace `(())()`. The input is made of round brackets, so write each snapshot in square brackets: `[q, (())(), S]`. Start: state `q`, all input unread, stack `S`.", [p.start()]),
          R("Move 1 expands `S` to `(S)S`, mirrored as `S)S(`. Nothing is read.", [p.step(1)]),
          R("Top `(`, input `(`: move 3 matches them, and both disappear.", [p.step(2)]),
          R("Top `S`, and the input starts `()`. This `S` must make just one pair, so choose ==move 2==: `S → ()`.", [p.step(3)]),
          R("Match `(` again. The stack is now `S))`.", [p.step(4)]),
        ], { legacyStep: 51, source: "Contest 1 Q3; every row simulated by verify_walk.mjs" });
    })(),
    (() => {
      const p = pdaTrace("13b", "(())()", q3Rows.slice(4), { ...q3Opts, rowY0: 90, consumedBefore: 2 });
      return S("c13-build5", "build", "Trace (())(): the second half",
        st(p.els, label("tl", "input", 820, 100, { tone: "muted" }), label("kl", "stack, top →", 800, 430, { tone: "muted" })),
        [
          R("Top `)`, input `)`: match. Again `)` and `)`: match. The stack is back to `S`.", [p.start(), p.step(1), p.step(2)]),
          R("The input left is `()`. Expand `S` with move 2: `)(`.", [p.step(3)]),
          R("Match `(`, then match `)`.", [p.step(4), p.step(5)]),
          R("Input finished, stack empty: `[q, ε, ε]`. ++Accept.++ Every row followed one of the four moves."),
        ], { legacyStep: 52, source: "Contest 1 Q3; every row simulated by verify_walk.mjs" });
    })(),
    S("c13-name", "name", "Name it: expand, match, CFG–PDA equivalence",
      st(code("e", "ε, A / α", 300, 160), label("el", "for each production", 300, 220, H),
        code("m", "a, a / ε", 700, 160), label("ml", "for each terminal", 700, 220, H),
        code("eq", "CFG  ⇔  PDA", 500, 400, H)),
      [
        R("A move `ε, A / α` that swaps a non-terminal for a production's right side is an **expand move**. A move `a, a / ε` that reads a terminal and pops the same one is a **match move**.", [appear("el", "ml")]),
        R("The expansions follow a leftmost derivation: the input read so far, followed by the stack read from the top, is always a row of the LMD."),
        R("Lecture 09: 'Every CFG has an equivalent PUSHDOWN AUTOMATA'. The reverse also holds. This two-way fact is **CFG–PDA equivalence**.", [appear("eq")]),
      ], { legacyStep: 49, source: "Lecture 09 (PDA.png, top note); Notebook §2.7" }),
    S("c13-watch", "watchout", "Watch out: two ways to lose the marks",
      st(box("w1", "bracket counter: accepts ()()", 500, 180, { w: 560, tone: "trap" }),
        box("w2", "pushes (S)S on a top-right stack", 500, 330, { w: 560, tone: "trap" })),
      [
        R("!!The bracket counter!! accepts `()()` and `(())`, which this grammar cannot make. Build from the grammar, not from how the strings look.", [mark("w1")]),
        R("Second, the push order. With the top on the right, `S → (S)S` must leave `S)S(` on the stack. Writing `(S)S` there is right only for a top-left trace, so say which one you use.", [unmark("w1"), mark("w2")]),
      ], { legacyStep: 53 }),
    S("c13-check", "check", "Check: one expand move",
      st(code("g", "S → aSb | ab", 500, 170), code("s", "stack: S    (top at right)", 500, 290)),
      [R("Pop `S`, then push the right side so its first symbol lands on top.")],
      {
        legacyStep: 50,
        check: {
          prompt: "After expanding `S → aSb`, what is the stack, top at the right?",
          options: ["`aSb`", "`bSa`", "`Sab`"],
          answer: 1,
          why: "The first symbol of aSb, the a, must be on top, because it is read next. With the top on the right, push b first, then S, then a: the stack reads bSa. Read from the top it spells a S b. aSb would be correct only for a top-left trace.",
          wrong: {
            "0": "Written top-right, aSb would put b on top. The a must be on top, so mirror it.",
            "2": "Sab is not the mirror of aSb. Push the right side from its last symbol to its first.",
          },
        },
      }),
    S("c13-exam", "exam", "Exam line: the 4-mark answer",
      { kind: "automaton", ref: "q3" },
      [
        R("[[Contest 1 Q3: write P = ({q}, {(, )}, {S, (, )}, δ, q, S, ∅), the four moves, a one-state diagram, and one trace to [q, ε, ε].]]"),
        R("State 'accept by empty stack'. A practice split of 1 mark each: tuple and acceptance, expand moves, match moves, trace.", [mark("q")]),
      ], { legacyStep: 53, source: "Contest 1 Q3; Notebook §2.7; Cohen ch. 18" }),
  ]);

// ===== c14 · Recap and exam card =====
C("c14", "Recap and the exam card",
  "Prove ambiguity (witness, two LMDs, two trees, conclusion) and build the one-state PDA (expand and match moves, empty stack, trace).",
  [
    S("c14-recap1", "recap", "Recap: grammars, derivations, trees",
      st(code("r1", "G = (V, T, P, S)    L(G) = { w | S ⇒* w }", 500, 140), code("r2", "LMD: leftmost first · RMD: rightmost first", 500, 260), code("r3", "tree: root S, children in order, yield = w", 500, 380)),
      [R("A grammar has non-terminals, terminals, productions and a start symbol. A derivation replaces one non-terminal per step; its language is every terminal-only string it can reach. A leftmost derivation always replaces the first non-terminal, a rightmost one the last. A parse tree records which production grew each node and forgets the order, so the LMD and RMD of one string usually give one tree.")],
      { legacyStep: 54 }),
    S("c14-recap2", "recap", "Recap: ambiguity and the fixes",
      st(code("r1", "ambiguous: one string, two trees", 500, 120), code("r2", "precedence: deeper = done first", 500, 220), code("r3", "A → Aα | β  ⇒  A → βA′, A′ → αA′ | ε", 500, 320), code("r4", "CNF: A → BC or A → a", 500, 420)),
      [R("A grammar is ambiguous when one string has two parse trees; prove it with a witness, two LMDs, two trees and a conclusion. Fix it with one non-terminal per precedence level, left recursion for left-associative operators, right recursion for ^, and the matched / unmatched split for else. Before top-down parsing, remove left recursion and left factor. For CNF, remove ε, unit and useless parts, then isolate and binarize.")],
      { legacyStep: 54 }),
    S("c14-recap3", "recap", "Recap: the PDA",
      st(code("r1", "PDA = states + one stack", 500, 140), code("r2", "move: read, pop / push", 500, 240), code("r3", "CFG → PDA: ε, A / α  and  a, a / ε", 500, 340), code("r4", "accept: final state or empty stack", 500, 440)),
      [R("A pushdown automaton reads input with states and one stack. A move reads a symbol or ε, pops the top and pushes a string written top first. A trace is one instantaneous description per row, with the stack top on the right. From any grammar, build one state with an expand move per production and a match move per terminal, start with S, and accept by empty stack.")],
      { legacyStep: 54 }),
    S("c14-build", "build", "A fresh grammar, half worked",
      st(code("g", "S → SS | aSb | ab", 500, 60),
        code("w", "w = ababab", 500, 150, H),
        code("l1", "LMD 1: S ⇒ SS ⇒ SSS ⇒ abSS ⇒ ababS ⇒ ababab", 500, 250, H), label("l1g", "(abab)(ab)", 500, 305, { tone: "muted", hidden: true }),
        code("l2", "LMD 2: S ⇒ SS ⇒ abS ⇒ abSS ⇒ ababS ⇒ ababab", 500, 400, H), label("l2g", "(ab)(abab)", 500, 455, { tone: "muted", hidden: true }),
        label("pen", "write LMD 2 on paper first", 500, 400, { tone: "look", hidden: true })),
      [
        R("A practice question in the Contest 1 layout, on a new grammar: `S → SS | aSb | ab`. Part (a): prove it ambiguous. Which production can group two ways? `S → SS`, just like `X → XX`."),
        R("The witness uses `S → SS` twice, so three `ab` blocks: `ababab`. LMD 1 splits the first `S` again, grouping (abab)(ab).", [appear("w", "l1", "l1g")]),
        R("Now write LMD 2 on paper before you continue. Hint: end the first `S` at once with `ab`.", [appear("pen")]),
        R("LMD 2 groups (ab)(abab). One string, two trees, so the grammar is ambiguous.", [hide("pen"), appear("l2", "l2g")]),
      ], { legacyStep: 54, source: "Block 04 blueprint paper question (new example); trees counted by verify_walk.mjs" }),
    S("c14-check", "check", "Check: count the PDA moves",
      st(code("g", "S → SS | aSb | ab", 500, 250)),
      [R("One expand move per production, one match move per terminal.")],
      {
        legacyStep: 53,
        check: {
          prompt: "How many moves does the one-state PDA for this grammar need?",
          options: ["4", "5", "6"],
          answer: 1,
          why: "Split the line into productions: S → SS, S → aSb and S → ab, so three expand moves. The terminals are a and b, so two match moves. That makes five moves in one state, starting with S on the stack and accepting by empty stack.",
          wrong: {
            "0": "Count the productions again: the line has three choices, so three expand moves, plus two match moves.",
            "2": "There are only two terminals, a and b, so only two match moves.",
          },
        },
      }),
    S("c14-exam", "exam", "Exam card: write it, then reveal",
      st(code("m", "ε,S/SS  ε,S/aSb  ε,S/ab  a,a/ε  b,b/ε", 500, 90, H),
        code("t1", "(q, abab, S) ⊢ (q, abab, SS) ⊢ (q, abab, Sba)", 500, 220, H),
        code("t2", "⊢ (q, bab, Sb) ⊢ (q, ab, S) ⊢ (q, ab, ba)", 500, 300, H),
        code("t3", "⊢ (q, b, b) ⊢ (q, ε, ε)   accept", 500, 380, H)),
      [
        R("[[Part (b): construct a PDA for `S → SS | aSb | ab` and trace `abab`.]] Write the tuple and the moves on paper first, then continue."),
        R("Moves: `ε, S / SS`, `ε, S / aSb`, `ε, S / ab`, `a, a / ε`, `b, b / ε`. Start stack `S`, accept by empty stack.", [appear("m")]),
        R("Trace `abab` with the top on the right: expand twice, match `a` and `b`, expand again, match `a` and `b`, ending at `(q, ε, ε)`.", [appear("t1", "t2", "t3")]),
      ], { legacyStep: 54, source: "Block 04 blueprint paper question; the trace is simulated by verify_walk.mjs" }),
  ]);

// ---------- named data ----------
const data = {
  tables: {
    parts: {
      corner: "",
      cols: ["meaning", "Q1"],
      rows: [
        { head: "V", cells: ["non-terminals", "{ S, X, Y }"] },
        { head: "T", cells: ["terminals", "{ a, b }"] },
        { head: "P", cells: ["productions", "5"] },
        { head: "S", cells: ["start symbol", "S"] },
      ],
    },
  },
  machines: {
    anbn: {
      states: ["q0", "q1", "q2"], start: "q0", accept: ["q2"],
      edges: [["q0", "a,Z0/aZ0 · a,a/aa", "q0"], ["q0", "b,a/ε", "q1"], ["q1", "b,a/ε", "q1"], ["q1", "ε,Z0/Z0", "q2"]],
      layout: { q0: [190, 380], q1: [500, 380], q2: [810, 380] },
    },
    q3: {
      states: ["q"], start: "q", accept: [],
      edges: [["q", "ε,S/(S)S · ε,S/() · (,(/ε · ),)/ε", "q"]],
      layout: { q: [500, 400] },
    },
  },
  trees: { etf: etfSpec },
};

// ---------- glossary ----------
const glossary = {
  "grammar": "A set of rewriting rules that says how small pieces combine into bigger ones, such as S → aSb | ab.",
  "non-terminal": "A symbol that still gets replaced, usually a capital letter such as S, X or E. The set is V (or N).",
  "terminal": "A final symbol that stays in the string, such as a, b, id or +. In a compiler, terminals are the lexer's tokens. The set is T (or Σ).",
  "production": "One rule A → α: the non-terminal A may be replaced by the row of symbols α. Each | starts another production.",
  "start symbol": "The non-terminal every derivation begins with, usually S, the left side of the first production.",
  "context-free grammar": "A grammar G = (V, T, P, S) where every production has exactly one non-terminal on the left (CFG).",
  "derivation": "A chain of one-replacement steps from the start symbol, written S ⇒ … ⇒ w.",
  "sentential form": "Any row of a derivation; it may still contain non-terminals, like XXY.",
  "sentence": "A sentential form with terminals only, like aab.",
  "language of the grammar": "L(G): the set of all sentences, { w ∈ T* | S ⇒* w }.",
  "leftmost derivation": "A derivation that always replaces the leftmost non-terminal (LMD, ⇒lm). Top-down parsers find it.",
  "rightmost derivation": "A derivation that always replaces the rightmost non-terminal (RMD, ⇒rm). Bottom-up parsers build it in reverse.",
  "parse tree": "A picture of a derivation: root = start symbol, each node's children = the right side of its production, in order.",
  "root": "The top node of a parse tree: the start symbol.",
  "leaf": "A node with no children: a terminal, or ε.",
  "yield": "The leaves of a parse tree read from left to right: the derived string.",
  "ambiguous grammar": "A grammar in which some string has two or more different parse trees (equivalently, two leftmost derivations).",
  "witness": "One string with two different parse trees. One witness proves a grammar ambiguous.",
  "precedence": "Which operator is done first. In a grammar: one non-terminal per level, higher precedence deeper.",
  "associativity": "Which side goes first when one operator repeats: (8 − 3) − 2 is left-associative, 2 ^ (3 ^ 2) right-associative.",
  "left recursion": "A production whose right side starts with its own left side, like E → E − T. It makes an operator left-associative.",
  "right recursion": "A production whose right side ends with its own left side, like P → F ^ P. It makes an operator right-associative.",
  "dangling else": "The ambiguity in if-then / if-then-else: one else could belong to two ifs.",
  "matched statement": "A statement in which every if has its else (M, 'matched').",
  "unmatched statement": "A statement with at least one if still lacking an else (O, 'open' in Re-Mid B).",
  "direct left recursion": "A → Aα in one step. Fix: A → βA′, A′ → αA′ | ε.",
  "indirect left recursion": "A returns to A only after several steps, like S → Aa, A → Sc. Substitute, then remove the direct recursion.",
  "left factoring": "Pulling out a shared start: A → αβ₁ | αβ₂ becomes A → αA′, A′ → β₁ | β₂.",
  "Chomsky Normal Form": "CNF: every production is A → BC (two non-terminals) or A → a (one terminal).",
  "ε-production": "A production A → ε (written A → Λ in Lecture 08).",
  "unit production": "A production that only renames, A → B.",
  "useless symbol": "A non-terminal that cannot be reached from S, or can never finish into terminals.",
  "state": "One of a machine's fixed positions, such as q0. The start state begins; accepting states mean yes.",
  "stack": "A pile touched only at its top: push puts a symbol on top, pop takes the top off.",
  "pushdown automaton": "A machine with states and one stack, P = (Q, Σ, Γ, δ, q0, Z0, F) (PDA). It recognises the context-free languages.",
  "bottom marker": "Z0, the symbol at the bottom of the stack, so the machine can see when the stack is otherwise empty.",
  "instantaneous description": "A snapshot (state, unread input, stack) of a PDA, written ID; ⊢ means one move.",
  "acceptance by final state": "The PDA says yes when the input is finished and it is in an accepting state; the stack may hold anything.",
  "acceptance by empty stack": "The PDA says yes when the input is finished and the stack is empty.",
  "expand move": "ε, A / α: pop the non-terminal A and push the right side α of one of its productions.",
  "match move": "a, a / ε: read terminal a while a is on top, and pop it.",
  "CFG–PDA equivalence": "Every CFG has an equivalent PDA, and every PDA an equivalent CFG: a language is context-free exactly when some PDA accepts it.",
};

const walk = { version: 2, title: "CFG, ambiguity and PDA", glossary, concepts, data };
writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 2) + "\n");
const n = concepts.reduce((a, c) => a + c.scenes.length, 0);
console.log(`walk.json: ${concepts.length} concepts, ${n} scenes`);
