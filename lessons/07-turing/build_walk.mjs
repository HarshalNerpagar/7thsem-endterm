// Generates walk.json for block 08, Turing machines and decidability (walkthrough v2,
// research/walkthrough-v2/spec.md §7). Edit this file, then run:
//   node lessons/07-turing/build_walk.mjs
// and check with:
//   node lessons/07-turing/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Sizes used by the overlap check live in verify_walk.mjs (sizeOf), the same formula as web/lib/walk/model.ts.
// The plan, and the course evidence behind every example, is walk-plan.md.
//
// Notation is the instructor's (Lewis–Papadimitriou, Lecture 20): M = (K, Σ, δ, s, H), ▷ left end,
// ⊔ blank, δ(q, σ) = (p, b) where b is a symbol to WRITE or an arrow ← / → to MOVE, never both.
// Every TM trace on the stage is produced by the small simulator below and re-checked by
// verify_walk.mjs with its own simulator.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// ---------- element helpers (as in lessons/b01-foundations/build_walk.mjs) ----------
const E = (type) => (id, text, x, y, o = {}) => ({ id, type, text, x, y, ...o });
const code = E("code"), chip = E("chip"), box = E("box"), slot = E("slot"),
  label = E("label"), text = E("text"), char = E("char");
const stack = E("stack");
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
const mark = (...ids) => ({ do: "mark", ids: ids.flat() });
const unmark = (...ids) => ({ do: "unmark", ids: ids.flat() });
const group = (ids, into) => ({ do: "group", ids, into });
const fly = (id, to) => ({ do: "fly", id, to });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const tone = (ids, t) => ({ do: "tone", ids: [ids].flat(), tone: t });
const push = (stackId, t) => ({ do: "push", stack: stackId, text: t });
const pop = (stackId, count = 1) => ({ do: "pop", stack: stackId, count });

// =====================================================================
// Turing machines in the instructor's write-or-move notation
// =====================================================================
// rows: [state, symbols[], next, action]  (action = a symbol to write, or "←" / "→")
// Pairs with no row go to n, writing the same symbol (reject), as the plan says.
const machine = (name, start, halts, rows, opts = {}) => ({ name, start, halts, rows, ...opts });
const ruleText = ([q, syms, p, b]) => `δ(${q}, ${syms.join("/")}) = (${p}, ${b})`;
const plainRuleText = ([q, syms, p, b]) => `${q} sees ${syms.join("/")}: (${p}, ${b})`;

const ERASE = machine("erase", "q0", ["h"], [
  ["q0", ["a"], "q1", "⊔"], ["q0", ["⊔"], "h", "⊔"], ["q0", ["▷"], "q0", "→"],
  ["q1", ["a"], "q0", "a"], ["q1", ["⊔"], "q0", "→"], ["q1", ["▷"], "q1", "→"],
]);
const SWAP = machine("swap", "q0", ["h"], [
  ["q0", ["a"], "q1", "b"], ["q0", ["b"], "q1", "a"], ["q0", ["⊔"], "h", "⊔"],
  ["q0", ["▷"], "q0", "→"], ["q1", ["a", "b", "⊔"], "q0", "→"], ["q1", ["▷"], "q1", "→"],
]);
const LOOP = machine("loop", "q0", ["h"], [
  ["q0", ["a"], "q0", "←"], ["q0", ["⊔"], "h", "⊔"], ["q0", ["▷"], "q0", "→"],
]);
// aⁿbⁿ (new example, walk-plan.md C5): X marks a matched a, Y a matched b.
const ANBN = machine("anbn", "q0", ["y", "n"], [
  ["q0", ["▷"], "q0", "→"], ["q0", ["a"], "q1", "X"], ["q0", ["Y"], "q5", "→"], ["q0", ["⊔"], "y", "⊔"],
  ["q1", ["X"], "q2", "→"], ["q2", ["a", "Y"], "q2", "→"],
  ["q2", ["b"], "q3", "Y"], ["q3", ["Y"], "q4", "←"], ["q4", ["a", "Y"], "q4", "←"],
  ["q4", ["X"], "q0", "→"], ["q5", ["Y"], "q5", "→"], ["q5", ["⊔"], "y", "⊔"],
]);

/** Run M on ▷w with the head on cell `head` (0 = ▷). Returns configurations and the row used per step. */
function run(M, w, head = 0, max = 60) {
  const tape = ["▷", ...w];
  while (tape.length <= head) tape.push("⊔");
  let q = M.start, h = head;
  const cfgs = [{ q, tape: [...tape], h, row: null }];
  for (let k = 0; k < max && !M.halts.includes(q); k++) {
    const s = tape[h] ?? "⊔";
    let row = M.rows.findIndex(([rq, syms]) => rq === q && syms.includes(s));
    const [p, b] = row >= 0 ? [M.rows[row][2], M.rows[row][3]] : ["n", s];
    if (b === "→") h++;
    else if (b === "←") h = Math.max(0, h - 1);
    else tape[h] = b;
    while (tape.length <= h) tape.push("⊔");
    q = p;
    cfgs.push({ q, tape: [...tape], h, row: row >= 0 ? row : "other" });
  }
  return cfgs;
}
/** Her configuration, the scanned cell in brackets: (q1, ▷bb[a]bba). Trailing blanks dropped. */
function cfgText(c) {
  const t = [...c.tape];
  while (t.length - 1 > c.h && t[t.length - 1] === "⊔") t.pop();
  return `(${c.q}, ${t.slice(0, c.h).join("")}[${t[c.h]}]${t.slice(c.h + 1).join("")})`;
}
const symTone = (s) => (/[XYZ]/.test(s) ? "reason" : s === "⊔" || s === "▷" ? "muted" : "ink");

// ---------- TM stage layout ----------
// Two columns of δ rows at the top, the tape in the middle, the written line at the bottom.
function tmLayout(nRows, { cells, compact = false, x0 = 300, pitch = 66 } = {}) {
  const per = Math.ceil(nRows / 2);
  const rowPitch = compact ? 50 : 57;
  const rowY0 = compact ? 36 : 55;
  const rowsBottom = rowY0 + rowPitch * (per - 1) + 24;
  const tapeY = rowsBottom + (compact ? 85 : 87);
  return {
    per,
    row: (i) => [i < per ? 260 : 740, rowY0 + rowPitch * (i % per)],
    noteY: rowsBottom + 22,
    tapeY,
    cellX: (k) => x0 + pitch * k,
    cells,
    headY: tapeY + 58,
    stateX: 150,
    cfgY: tapeY + 128,
  };
}

/**
 * Elements for a TM trace scene, drawn at configuration `c`.
 * ids: rows `<p>r<i>`, cells `t<k>`, head slots `hs<k>`, head `hd`, state `st`, step `stp`, line `cf`.
 */
function tmItems(M, L, c, o = {}) {
  const { p = M.name.slice(0, 2), plain = false, rowsHidden = false, showCfg = true, step = 0, note, cfgHidden = false, cellsHidden = [] } = o;
  const items = [];
  M.rows.forEach((r, i) => {
    const [x, y] = L.row(i);
    items.push(code(`${p}r${i}`, plain ? plainRuleText(r) : ruleText(r), x, y, { w: 430, ...(rowsHidden ? H : {}) }));
  });
  if (note) items.push(label(`${p}note`, note, 500, L.noteY, { w: 360, ...(rowsHidden ? H : {}) }));
  items.push(label("st-l", "state", L.stateX, L.tapeY - 44, { w: 60 }));
  items.push(chip("st", c.q, L.stateX, L.tapeY, { w: 72, tone: "look" }));
  items.push(label("stp", `step ${step}`, L.stateX, L.headY, { w: 90 }));
  for (let k = 0; k < L.cells; k++) {
    const s = c.tape[k] ?? "⊔";
    const tn = symTone(s);
    items.push(chip(`t${k}`, s, L.cellX(k), L.tapeY, { w: 56, ...(tn !== "ink" ? { tone: tn } : {}), ...(cellsHidden.includes(k) ? H : {}) }));
    items.push(slot(`hs${k}`, "", L.cellX(k), L.headY, { w: 40, hidden: true }));
  }
  items.push(label("ell", "…", L.cellX(L.cells) - 8, L.tapeY, { w: 30 }));
  items.push(text("hd", "▲", L.cellX(c.h), L.headY, { w: 40, tone: "look" }));
  if (showCfg) {
    items.push(label("cf-l", "on paper", 225, L.cfgY, { w: 100 }));
    items.push(code("cf", cfgText(c), 500, L.cfgY, { w: 340, ...(cfgHidden ? H : {}) }));
  }
  return items;
}

/**
 * Moves that play steps (from, to] of a run: light the row used, write or slide, change the state.
 * `state.prev` remembers the lit row across the reveals of one scene.
 */
function tmSteps(M, cfgs, from, to, state, o = {}) {
  const { p = M.name.slice(0, 2), showCfg = true } = o;
  const moves = [];
  for (let i = from + 1; i <= to; i++) {
    const a = cfgs[i - 1], b = cfgs[i];
    const rowId = b.row === "other" ? `${p}note` : `${p}r${b.row}`;
    if (state.prev !== rowId) {
      if (state.prev) moves.push(unmark(state.prev));
      moves.push(mark(rowId));
      state.prev = rowId;
    }
    if (b.h !== a.h) moves.push(fly("hd", `hs${b.h}`));
    const sNew = b.tape[a.h], sOld = a.tape[a.h] ?? "⊔";
    if (b.h === a.h && sNew !== sOld) {
      moves.push(set(`t${a.h}`, sNew));
      if (symTone(sNew) !== symTone(sOld)) moves.push(tone(`t${a.h}`, symTone(sNew)));
    }
    if (b.q !== a.q) moves.push(set("st", b.q));
    moves.push(set("stp", `step ${i}`));
  }
  if (showCfg) moves.push(set("cf", cfgText(cfgs[to])));
  return moves;
}
const cellsFor = (cfgs) => Math.max(...cfgs.map((c) => Math.max(c.tape.length, c.h + 1)));

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage, reveals, ...extra });
const L20 = "Lecture 20 (Lec27_Turing_Machines.pdf)";
const L20N = "Lecture 20 handwritten notes (L_TuringMachines.png)";
const L23 = "Lecture 23 (Undecidability_Part1.pdf)";
const L24 = "Lecture 24 (Limits of Compiler Optimization_Part1.pdf, Linked notes.png)";
const L25 = "Lecture 25 (Undecidability and Limits of Compiler Optimization_Part2.pdf)";
const C2A = "Contest 2 Set A (sources/assessments/_TOC & CD_ Contest 2 _ Set A _ 2023 Batch.pdf)";
const C2B = "Contest 2 Set B (sources/assessments/TOC & CD_ Contest 2 _ Set B _ 2023 Batch.pdf)";

// =====================================================================
// C1 · Why a stronger machine
// =====================================================================
const ABC = ["a", "a", "b", "b", "c", "c"];
C("c01", "Why a stronger machine",
  "DFA: only its state. PDA: one stack. TM: a tape it can read, write and revisit, so it checks aⁿbⁿcⁿ.",
  [
    S("c01-why", "why", "A stack cannot also count the c's",
      st(label("in-l", "input", 170, 80, { w: 60 }),
        ABC.map((s, i) => chip(`i${i}`, s, 290 + 72 * i, 80)),
        label("pda-l", "stack · top on the right", 330, 190, { w: 260 }),
        stack("pda", "$", 330, 250, { w: 420 }),
        text("w-trap", "the c's arrive: only $ is left", 330, 360, { w: 420, tone: "trap", hidden: true }),
        text("w-why", "checking the b's used up the count", 330, 430, { w: 420, tone: "reason", hidden: true })),
      [
        R("Remember the PDA from block 04. It checks aⁿbⁿ with its stack: push each a, pop one a for each b. Let it try `aabbcc`.", [push("pda", "a"), dim("i0"), push("pda", "a"), dim("i1")]),
        R("The two b's pop both a's. The b's matched, but the stack is now down to `$`.", [pop("pda"), dim("i2"), pop("pda"), dim("i3")]),
        R("Then the c's arrive. !!Nothing is left on the stack to compare them with.!!", [mark("i4", "i5"), appear("w-trap")]),
        R("++The stack forgets the count while it checks.++ We need a machine that keeps its notes and can come back to them.", [unmark("i4", "i5"), appear("w-why")]),
      ], { legacyStep: 1, source: `${L20} p. 2 (the DFA, PDA, TM ladder)` }),

    S("c01-picture", "picture", "Picture: a pile of plates or a notebook",
      st(box("p-dfa", "DFA: remembers one page number", 500, 140, { w: 460 }),
        box("p-pda", "PDA: a pile of plates, top one only", 500, 260, { w: 460, hidden: true }),
        box("p-new", "new: a notebook, pencil and eraser", 500, 380, { w: 460, tone: "reason", hidden: true })),
      [
        R("Think of memory as what each machine may carry. A DFA remembers only which page it is on.", [mark("p-dfa")]),
        R("A PDA carries a pile of plates. It can see and take only the top plate.", [unmark("p-dfa"), appear("p-pda")]),
        R("The new machine gets a notebook, a pencil and an eraser. ++It can read any page, write notes, rub them out and turn back.++", [appear("p-new")], "Notebook mein likho, mitao, wapas padho."),
      ], { legacyStep: 1, source: "Analogy from the block 08 notes" }),

    S("c01-build", "build", "Cross off one a, one b and one c per round",
      st(ABC.map((s, i) => chip(`c${i}`, s, 290 + 84 * i, 230)),
        ABC.map((s, i) => slot(`ps${i}`, "", 290 + 84 * i, 300, { w: 40, hidden: true })),
        text("ptr", "▲", 290, 300, { w: 40, tone: "look", hidden: true }),
        text("yes", "every cell crossed off: yes", 500, 420, { w: 380, tone: "reason", hidden: true })),
      [
        R("New idea: put `aabbcc` in a row of cells and let the machine write on them. A pointer ▲ shows the cell it looks at.", [appear("ptr")]),
        R("Round 1: the first a becomes X. Walk right: the first b becomes Y, the first c becomes Z.",
          [set("c0", "X"), tone("c0", "reason"), fly("ptr", "ps2"), set("c2", "Y"), tone("c2", "reason"), fly("ptr", "ps4"), set("c4", "Z"), tone("c4", "reason")]),
        R("Walk back left. ++The crossed-off cells remember what is done.++ Round 2 crosses off the next a, b and c.",
          [fly("ptr", "ps1"), set("c1", "X"), tone("c1", "reason"), fly("ptr", "ps3"), set("c3", "Y"), tone("c3", "reason"), fly("ptr", "ps5"), set("c5", "Z"), tone("c5", "reason")]),
        R("Round 3 finds everything crossed off: equal counts, so yes. A leftover letter would mean no.", [appear("yes")], "Har round mein ek a, ek b, ek c kaato."),
      ], { legacyStep: 1, source: `${L20N}: the {aⁿbⁿcⁿ : n ≥ 0} marking machine (she writes d for every mark)` }),

    S("c01-name", "name", "Name it: the Turing machine",
      st(text("l-h1", "machine", 200, 120, { w: 120, tone: "muted" }), text("l-h2", "memory", 460, 120, { w: 260, tone: "muted" }), text("l-h3", "can check", 790, 120, { w: 300, tone: "muted" }),
        text("l-d1", "DFA", 200, 200, { w: 120 }), text("l-d2", "only its state", 460, 200, { w: 260 }), text("l-d3", "ends in ab", 790, 200, { w: 300 }),
        text("l-p1", "PDA", 200, 280, { w: 120 }), text("l-p2", "one stack", 460, 280, { w: 260 }), text("l-p3", "aⁿbⁿ", 790, 280, { w: 300 }),
        text("l-t1", "TM", 200, 360, { w: 120, tone: "look", hidden: true }), text("l-t2", "cells it rewrites", 460, 360, { w: 260, hidden: true }), text("l-t3", "aⁿbⁿcⁿ, any program", 790, 360, { w: 300, hidden: true })),
      [
        R("A machine that reads and writes an endless row of cells, moving left or right as it likes, is a **Turing machine**, or TM. Alan Turing described it in 1936 to pin down what computing means.", [appear("l-t1", "l-t2", "l-t3")]),
        R("Each machine on this ladder adds memory to the one before. ++The TM can check aⁿbⁿcⁿ, and anything a program can check.++", [mark("l-t3")]),
      ], { legacyStep: 1, source: `${L20} p. 2` }),

    S("c01-exam", "exam", "Exam line: the machine ladder",
      st(code("e1", "DFA: its state only", 500, 180, { w: 480 }), code("e2", "PDA: one stack", 500, 260, { w: 480 }), code("e3", "TM: cells it can rewrite", 500, 340, { w: 480 })),
      [
        R("[[A 1-mark question may ask which machine can check aⁿbⁿcⁿ, or what memory each machine has.]] Answer with one line per machine, as on the stage."),
        R("The slide's own words: the DFA \"cannot count\" aⁿbⁿ, the PDA \"cannot check\" aⁿbⁿcⁿ, and the TM is \"the strongest model we know\"."),
      ], { legacyStep: 2, source: `${L20} p. 2` }),
  ]);

// =====================================================================
// C2 · Tape, head, state register
// =====================================================================
const T4 = ["▷", "a", "b", "a", "⊔", "⊔", "⊔"];
const tx = (k) => 290 + 72 * k;
const partsStage = (o = {}) => st(
  T4.map((s, k) => chip(`t${k}`, s, tx(k), 250, { w: 56, ...(symTone(s) !== "ink" ? { tone: symTone(s) } : {}), ...(o.hideCells?.includes(k) ? H : {}) })),
  label("ell", "…", tx(7) - 8, 250, { w: 30, ...(o.hideCells?.includes(4) ? H : {}) }),
  text("hd", "▲", tx(1), 312, { w: 40, tone: "look", ...(o.hideHead ? H : {}) }),
  label("st-l", "state", 130, 206, { w: 60, ...(o.hideState ? H : {}) }),
  chip("st", "q0", 130, 250, { w: 72, tone: "look", ...(o.hideState ? H : {}) }),
  o.extra || [],
);
C("c02", "Tape, head and state register",
  "Tape stores every symbol; the head reads, writes or moves one cell; the state register holds only the current state.",
  [
    S("c02-why", "why", "The plan needs three things",
      st(box("n1", "somewhere to write", 190, 260, { w: 260 }), box("n2", "a pointer to one cell", 500, 260, { w: 280, hidden: true }), box("n3", "a note of the step", 810, 260, { w: 260, hidden: true })),
      [
        R("The cross-off plan from the last part needs three things. First, cells to write on: the input itself, plus spare room for notes.", [mark("n1")]),
        R("Second, a pointer, because the machine works on one cell at a time. Third, a short note of which step of the plan it is on, such as \"walking right to find a b\". ++Each part has a name.++", [unmark("n1"), appear("n2", "n3")]),
      ], { legacyStep: 3, source: `${L20} p. 3` }),

    S("c02-build", "build", "Build the machine part by part",
      partsStage({ hideCells: [0, 1, 2, 3, 4, 5, 6], hideHead: true, hideState: true }),
      [
        R("Start with a row of cells, one symbol each. The input `aba` goes at the left.", [appear("t1", "t2", "t3")]),
        R("Every cell after the input is empty, drawn as ⊔. ++The row never ends on the right++, so there is always more room.", [appear("t4", "t5", "t6", "ell")]),
        R("The first cell holds an end sign, ▷. It marks the left edge, so the machine never falls off.", [appear("t0"), mark("t0")]),
        R("A pointer ▲ sits under one cell, here the first a. The machine sees only that cell.", [unmark("t0"), appear("hd")]),
        R("A small box shows the current step of the plan: q0. ==It holds one name only.==", [appear("st-l", "st"), mark("st")]),
      ], { legacyStep: 4, source: `${L20} pp. 3–4` }),

    S("c02-name1", "name", "Name it: tape, head, state register",
      partsStage({ extra: [label("n-tape", "tape", tx(3), 180, { w: 60, hidden: true }), label("n-head", "head", tx(1) + 70, 312, { w: 60, hidden: true }), label("n-reg", "state register", 130, 330, { w: 150, hidden: true })] }),
      [
        R("The row of cells is the **tape**. The input, the scratch work and the answer all live on it.", [appear("n-tape")]),
        R("The pointer is the **head**. In one step it can read its cell, write on it, or move one cell left or right.", [appear("n-head"), mark("hd")]),
        R("The small box is the **state register**. A machine has only a few states, ++so the tape does the real remembering.++", [unmark("hd"), appear("n-reg")], "Tape = notebook, head = pencil, state = sticky note."),
      ], { legacyStep: 3, source: `${L20} p. 3` }),

    S("c02-name2", "name", "Name it: the left-end marker and the blank",
      partsStage({ extra: [label("n-le", "left end", tx(0), 180, { w: 90, hidden: true }), label("n-bl", "blanks", tx(5), 180, { w: 80, hidden: true })] }),
      [
        R("▷ is the **left-end marker**. If the head is on ▷ and is told to move left, it stays where it is. Her formal rules go further: on ▷ the only move is right.", [appear("n-le"), mark("t0")]),
        R("⊔ is a **blank**, an empty cell. At the start, the input sits just after ▷ and every other cell is blank.", [unmark("t0"), appear("n-bl"), mark("t4", "t5", "t6")]),
        R("A DFA can only read its input. ++A TM can also overwrite it++, so the tape is both the input and the scratch paper."),
      ], { legacyStep: 4, source: `${L20} p. 4` }),

    S("c02-watch", "watchout", "Watch out: the state register stores no symbols",
      st(label("wl", "state register", 260, 120, { w: 160 }), chip("w-st", "q3", 260, 200, { w: 72, tone: "look" }),
        text("w-st-t", "one state name", 260, 280, { w: 200, tone: "trap" }),
        label("wr", "tape", 700, 120, { w: 60 }),
        ["▷", "a", "b", "b", "a", "⊔"].map((s, k) => chip(`w${k}`, s, 540 + 64 * k, 200, { w: 56, ...(symTone(s) !== "ink" ? { tone: symTone(s) } : {}) })),
        text("w-tp-t", "every symbol", 700, 280, { w: 200, tone: "reason" })),
      [
        R("!!It is tempting to think the state register keeps what the machine has read.!! It holds a single state name, like q3, and nothing else.", [mark("w-st")]),
        R("Every symbol, whether input or written by the machine, sits on the tape. The head only points at one of them. ++Only the tape stores symbols.++", [unmark("w-st")]),
      ], { legacyStep: 6, source: `${C2A} Q2` }),

    S("c02-check", "check", "Check: where are the symbols?",
      partsStage(),
      [R("Here is the machine you just built. Answer the contest question.")],
      {
        legacyStep: 6,
        check: {
          prompt: "Which component stores symbols in a Turing machine?",
          options: ["Tape", "State register", "Transition table only", "Input grammar"],
          answer: 0,
          why: "The tape holds every symbol: the input, the scratch marks and the answer. The state register holds one state name such as q0, and the head only points at one cell. The rules are separate from the symbols, and a TM has no grammar.",
          wrong: {
            "1": "The state register holds a single state name, like q0. It never holds the input or the marks.",
            "2": "The rules say what to do, but the symbols themselves sit in the cells of the tape.",
            "3": "Grammars belong to parsers. A TM works on symbols written in cells.",
          },
        },
      }),

    S("c02-exam", "exam", "Exam line: the three parts",
      partsStage({ extra: [label("n-tape", "tape: all symbols", tx(3), 180, { w: 200 }), label("n-reg", "state: one name", 130, 330, { w: 160 })] }),
      [
        R("[[Contest 2 Set A Q2 (1 mark): \"Which component stores symbols in a Turing machine?\" The answer is A, the tape.]]"),
        R("For a short answer, name three parts with one line each: tape, head and state register. Then mention ▷ at the left end and ⊔ for blank cells."),
      ], { legacyStep: 6, source: `${C2A} Q2; ${L20} pp. 3–4` }),
  ]);

// =====================================================================
// C3 · The rule book δ and the formal definition
// =====================================================================
const eraseRun = run(ERASE, "aaa", 0);
const eraseL = tmLayout(6, { cells: cellsFor(eraseRun) });
const erS = () => { const state = { prev: null }; return (a, b) => tmSteps(ERASE, eraseRun, a, b, state, { p: "er", showCfg: false }); };
const er1 = erS(), er2 = erS();
const eraseStage = (o = {}) => st(tmItems(ERASE, eraseL, o.at ?? eraseRun[0], { p: "er", plain: o.plain, showCfg: false, step: o.step ?? 0 }), o.extra || []);
C("c03", "The rule book: write OR move",
  "δ(q, σ) = (p, b): b a symbol means write it, b = ← or → means move. M = (K, Σ, δ, s, H); on ▷ only →, never write ▷.",
  [
    S("c03-why", "why", "Who tells the head what to do?",
      st(chip("w-st", "q0", 300, 200, { w: 72, tone: "look" }), chip("w-c", "a", 500, 200, { w: 56 }), text("w-hd", "▲", 500, 262, { w: 40, tone: "look" }),
        text("w-q", "write? move? which state next?", 500, 360, { w: 420, tone: "look" })),
      [
        R("The head can read, write and move, and the register holds a state. But something must decide what happens next.", [mark("w-c")]),
        R("Like a recipe card that says \"if the milk boils, lower the flame\", the machine needs rules of the form: ++in this state, seeing this symbol, do this.++", [unmark("w-c"), mark("w-q")]),
      ], { legacyStep: 7, source: `${L20} p. 5` }),

    S("c03-build1", "build", "Run the instructor's first machine: erase every a",
      eraseStage({ plain: true }),
      [
        R("Here are her six rules. \"q0 sees a\" means: in state q0, with the head on an a. Then (q1, ⊔) means: go to state q1 and ==write ⊔ in this cell==. An arrow, as in (q0, →), means move one cell."),
        R("The head starts on ▷ in state q0. The row \"q0 sees ▷\" says (q0, →): stay in q0 and move right.", er1(0, 1)),
        R("Now q0 sees a: (q1, ⊔). The a becomes ⊔ and the state becomes q1. ++The head did not move.++", er1(1, 2)),
        R("q1 sees ⊔: (q0, →). The head moves right and the state is q0 again.", er1(2, 3)),
      ], { legacyStep: 7, source: `${L20} pp. 5–6 (Example 1)` }),

    S("c03-build2", "build", "Two rules take turns until the end",
      eraseStage({ plain: true, at: eraseRun[3], step: 3 }),
      [
        R("So every a costs two steps: erase it, then step right. The same two rules erase the second a.", er2(3, 5)),
        R("And the third a.", er2(5, 7)),
        R("Now q0 sees ⊔, the empty cell after the input: (h, ⊔). State h has no rules of its own, ++so the machine stops++. Every a is gone, in 8 steps.", er2(7, 8)),
        R("The rows \"q1 sees a\" and \"q1 sees ▷\" were never used. They are there so that q0 and q1 have a rule for every symbol."),
      ], { legacyStep: 7, source: `${L20} p. 6` }),

    S("c03-name1", "name", "Name it: the transition function δ and the halting state",
      eraseStage({ plain: true, at: eraseRun[8], step: 8 }),
      [
        R("The rule book is the **transition function**, written δ (delta). δ(q, σ) = (p, b) reads: in state q, scanning symbol σ (sigma), go to state p and do b.", ERASE.rows.map((r, i) => set(`err${i}`, ruleText(r)))),
        R("If b is a symbol, write it and stay. ==If b is ← or →, move one cell and leave the tape alone.==", [mark("err0", "err4")]),
        R("A state with no rules, like h, is a **halting state**. Reaching one ends the run.", [unmark("err0", "err4"), mark("st")], "Ek step mein ya likho, ya chalo. Dono nahi."),
      ], { legacyStep: 8, source: `${L20} p. 5` }),

    S("c03-name2", "name", "Name it: the formal definition M = (K, Σ, δ, s, H)",
      st(code("def", "M = (K, Σ, δ, s, H)", 500, 70, { w: 400, hidden: true }),
        text("dK", "K = {q0, q1, h}: the states", 500, 160, { w: 560, hidden: true }),
        text("dS", "Σ = {a, ⊔, ▷}: the tape symbols", 500, 220, { w: 560, hidden: true }),
        text("dD", "δ: the rule table you just ran", 500, 280, { w: 560, hidden: true }),
        text("ds", "s = q0: the start state", 500, 340, { w: 560, hidden: true }),
        text("dH", "H = {h}: the halting states", 500, 400, { w: 560, hidden: true }),
        text("dC", "on ▷ the action must be →  ·  never write ▷", 500, 500, { w: 620, tone: "reason", hidden: true })),
      [
        R("Her formal definition writes a machine as a **quintuple**, a list of five parts: M = (K, Σ, δ, s, H). Here they are for the erase machine.", [appear("def")]),
        R("K is the set of states. Σ is the set of tape symbols, so it includes ⊔ and ▷. (In a DFA, Σ held only input symbols.) δ is the rule table.", [appear("dK", "dS", "dD")]),
        R("s is the start state. H is the set of halting states.", [appear("ds", "dH")]),
        R("Two extra conditions: ++on ▷ the only action allowed is →++, and no rule may write ▷. So ▷ always stays put.", [appear("dC")]),
      ], { legacyStep: 5, source: `${L20N} (M = (K, Σ, δ, s, H), conditions (a) and (b)); ${L20} p. 5` }),

    S("c03-watch", "watchout", "Watch out: write OR move, never both",
      st(label("wl", "other books", 260, 120, { w: 140 }), code("w1", "δ(q0, a) = (q1, X, R)", 260, 200, { w: 420, tone: "trap" }),
        text("w1t", "write and move together", 260, 270, { w: 300, tone: "trap" }),
        label("wr", "her notation", 740, 120, { w: 140 }), code("w2", "δ(q0, a) = (q1, X)", 740, 200, { w: 420 }), code("w3", "δ(q1, X) = (q2, →)", 740, 270, { w: 420, hidden: true }),
        text("w2t", "two rows, two steps", 740, 340, { w: 300, tone: "reason", hidden: true })),
      [
        R("Some textbooks write rules like (q1, X, R): write X and move right in the same step. !!Do not copy that form into her paper.!!", [mark("w1")]),
        R("In the instructor's notation that is two steps and two rows: one writes X, the next moves. ++One step writes or moves, never both++, so count her steps that way in every trace.", [unmark("w1"), appear("w3", "w2t")]),
      ], { legacyStep: 8, source: `${L20} p. 5; research/teacher-style.md (Lewis–Papadimitriou notation)` }),

    S("c03-check", "check", "Check: one rule",
      st(code("k", "δ(q1, ⊔) = (q0, →)", 500, 200, { w: 420 })),
      [R("Read this one rule with the write-or-move idea in mind.")],
      {
        legacyStep: 8,
        check: {
          prompt: "In state q1 the head scans ⊔. The rule is δ(q1, ⊔) = (q0, →). What happens in this one step?",
          options: ["The head moves one cell right, the tape is unchanged, and the state becomes q0", "The cell becomes → and the head stays where it is, in state q0", "The cell is erased to ⊔ and then the head moves one cell right"],
          answer: 0,
          why: "The second part of the pair is an arrow, so this step is a move: the head shifts one cell right and the tape stays as it was. The first part, q0, is the new state. A symbol in that place would mean write, and then the head would stay.",
          wrong: {
            "1": "→ is not a tape symbol. An arrow always means move.",
            "2": "That is a write and a move together, which one step never does in her notation.",
          },
        },
      }),

    S("c03-exam", "exam", "Exam line: define a TM",
      st(code("e1", "M = (K, Σ, δ, s, H)", 500, 150, { w: 400 }),
        code("e2", "δ: (K − H) × Σ → K × (Σ ∪ {←, →})", 500, 250, { w: 640 }),
        text("e3", "on ▷ only →  ·  never write ▷", 500, 350, { w: 420 })),
      [
        R("[[A definition question wants the quintuple with each part in words, the type of δ, and the two ▷ conditions.]]"),
        R("Read the type of δ aloud. It takes a state that is not halting and a symbol. It gives a new state plus a symbol to write or an arrow to move. Here the first → means \"gives\"; the ← and → in braces are the two moves."),
      ], { legacyStep: 9, source: `${L20N}` }),
  ]);

// =====================================================================
// C4 · Trace the swap machine; configurations
// =====================================================================
const swapRun = run(SWAP, "aabbba", 1);
const swapL = tmLayout(6, { cells: cellsFor(swapRun) });
const swapStage = (at, step, o = {}) => st(tmItems(SWAP, swapL, swapRun[at], { p: "sw", step, showCfg: o.showCfg ?? true }), o.extra || []);
const swMk = () => { const state = { prev: null }; return (a, b) => tmSteps(SWAP, swapRun, a, b, state, { p: "sw" }); };
const sw1 = swMk(), sw2 = swMk(), sw3 = swMk();
C("c04", "Trace the swap machine: configurations",
  "A configuration = state + whole tape + head position, written (q, ▷…x…) with the scanned symbol underlined; C₁ ⊢M C₂ is one step.",
  [
    S("c04-why", "why", "Write one moment in one line",
      st(chip("w-st", "q1", 200, 200, { w: 72, tone: "look" }),
        ["▷", "b", "b", "a", "b", "b", "a"].map((s, k) => chip(`w${k}`, s, 330 + 66 * k, 200, { w: 56, ...(symTone(s) !== "ink" ? { tone: symTone(s) } : {}) })),
        text("w-hd", "▲", 330 + 66 * 3, 262, { w: 40, tone: "look" }),
        code("w-line", "(q1, ▷bb[a]bba)", 500, 380, { w: 320, hidden: true })),
      [
        R("In the exam you cannot draw a sliding head. You need one short line of text that holds a whole moment of the run, so that anyone could carry on from it.", [mark("w-hd")]),
        R("This picture becomes one line: the state, a comma, then the tape with ++the cell under the head in brackets++.", [unmark("w-hd"), appear("w-line")]),
      ], { legacyStep: 10, source: `${L20} p. 7` }),

    S("c04-build1", "build", "Swap a's and b's: steps 1 to 4",
      swapStage(0, 0),
      [
        R("Her second machine swaps a's and b's. q0 swaps the scanned symbol, q1 steps right. `a/b/⊔` is short for three rows, one per symbol. The head starts on the first a, as on her slide. ==The bottom line writes the moment.==", [mark("cf")]),
        R("Step 1: q0 scans a, so δ(q0, a) = (q1, b) applies. The a becomes b, the head stays, the state is q1.", [unmark("cf"), sw1(0, 1)]),
        R("Step 2: δ(q1, b) = (q0, →). The head moves onto the second a; the tape is unchanged.", sw1(1, 2)),
        R("Steps 3 and 4 repeat the pair onto the first b.", sw1(2, 4)),
      ], { legacyStep: 14, source: `${L20} pp. 9–10 (Example 2); ${L20N} Exercise 4.1.1` }),

    S("c04-build2", "build", "Steps 5 to 8: the slide's one-step example",
      swapStage(4, 4),
      [
        R("Step 5: q0 scans b, so δ(q0, b) = (q1, a) writes a. ++This is the step on slide 8: one rule turns the line before into the line after.++", sw2(4, 5)),
        R("Step 6: δ(q1, a) = (q0, →). Move right.", sw2(5, 6)),
        R("Steps 7 and 8 do the same to the next b: write a, then move.", sw2(6, 8)),
        R("See the pattern: ==the brackets move only on a move step==, and the letters change only on a write step.", [mark("cf")]),
      ], { legacyStep: 18, source: `${L20} p. 8 (C₁ ⊢M C₂) and p. 10` }),

    S("c04-build3", "build", "Steps 9 to 13: to the end of the input",
      swapStage(8, 8),
      [
        R("Steps 9 and 10: the last b becomes a, then move.", sw3(8, 10)),
        R("Steps 11 and 12: the final a becomes b, then the head moves onto ⊔, the blank after the input.", sw3(10, 12)),
        R("Step 13: δ(q0, ⊔) = (h, ⊔). Writing ⊔ on ⊔ changes nothing, and h is a halting state, so the run stops.", sw3(12, 13)),
        R("++`aabbba` became `bbaaab` in 13 steps.++ Each cell took two steps: one swap and one move.", [mark("cf")], "Har cell: pehle swap, phir aage."),
      ], { legacyStep: 20, source: `${L20} p. 10` }),

    S("c04-name1", "name", "Name it: configuration",
      swapStage(5, 5),
      [
        R("Each written line is a **configuration**: a snapshot of the state, everything on the tape, and where the head is.", [mark("cf")]),
        R("It is the machine's pause button. ++With those three things you could stop the run and resume it exactly.++", [unmark("cf"), mark("st", "hd")]),
        R("On paper the instructor underlines the scanned symbol instead: she writes (q1, ▷bbabba) and underlines the a after bb. Slide 7 also shows the first ⊔ at the end. Here brackets do the underline's job.", [unmark("st", "hd"), mark("cf")]),
      ], { legacyStep: 10, source: `${L20} p. 7` }),

    S("c04-name2", "name", "Name it: yields ⊢M, and a computation",
      st(code("y1", cfgText(swapRun[4]), 500, 120, { w: 340 }), code("y2", cfgText(swapRun[5]), 500, 260, { w: 340 }),
        text("y-op", "⊢M", 500, 190, { w: 60, tone: "look", hidden: true }), label("y-r", "by δ(q0, b) = (q1, a)", 780, 190, { w: 240, hidden: true }),
        code("y3", `${cfgText(swapRun[0])}  ⊢M*  ${cfgText(swapRun[13])}`, 500, 420, { w: 720, hidden: true })),
      [
        R("When one step turns a configuration into the next, it **yields** the next: write ⊢M between them. So the step-4 line yields the step-5 line, by one rule.", [appear("y-op", "y-r")]),
        R("⊢M* means \"yields in zero or more steps\". The whole chain, from start to halt, is a **computation**.", [appear("y3")]),
        R("A start configuration has the start state and the input on the tape. The head sits where the question puts it: on ▷ or on the first input symbol. The ▷ row makes both work. A halting configuration has a halting state: no step follows."),
      ], { legacyStep: 11, source: `${L20} p. 8` }),

    S("c04-watch", "watchout", "Watch out: the head position is part of the snapshot",
      st(code("wa", "(q1, ▷bbabba)", 500, 110, { w: 320, tone: "trap" }), text("wa-t", "which cell is scanned? not a configuration", 500, 175, { w: 520, tone: "trap" }),
        code("wb", "(q1, ▷bb[a]bba)", 300, 300, { w: 320, hidden: true }), code("wc", "(q1, ▷bbab[b]a)", 700, 300, { w: 320, hidden: true }),
        text("wd", "two different snapshots", 500, 380, { w: 320, tone: "reason", hidden: true })),
      [
        R("!!A line with the state and tape but no marked cell is incomplete.!! Many students drop the underline in a long trace.", [mark("wa")]),
        R("The same state and the same tape with the head on different cells are ++two different configurations++: the next step reads a different symbol. Mark the scanned cell on every line.", [unmark("wa"), appear("wb", "wc", "wd")]),
      ], { legacyStep: 12, source: `${C2B} Q6` }),

    S("c04-check", "check", "Check: what a configuration holds",
      swapStage(5, 5),
      [R("Look at the stage and answer the contest question.")],
      {
        legacyStep: 12,
        check: {
          prompt: "What constitutes a single \"configuration\" of a Turing machine during computation?",
          options: ["The set of all possible states and the tape alphabet", "The compiled source code of the machine's transition function", "The current state, the current tape contents, and the current head position", "The memory addresses of the accept and reject states"],
          answer: 2,
          why: "A configuration is a snapshot of one moment: the state now, everything on the tape now, and which cell the head scans. Those three let you resume the run. The other options describe the whole machine or computer memory, not one moment of a run.",
          wrong: {
            "0": "K and Σ belong to the machine itself, and they never change during a run. A snapshot records the current state only.",
            "1": "The rule table is fixed. A configuration records what changes: state, tape, head.",
            "3": "A TM has no memory addresses. Its whole moment is state, tape and head.",
          },
        },
      }),

    S("c04-exam", "exam", "Exam line: the full trace",
      st(swapRun.map((c, i) => code(`ex${i}`, (i ? "⊢M " : "   ") + cfgText(c), i < 7 ? 255 : 745, 60 + 62 * (i % 7), { w: 410 })),
        code("ex-sum", `${cfgText(swapRun[0])} ⊢M* ${cfgText(swapRun[13])}`, 500, 520, { w: 660, tone: "reason" })),
      [
        R("[[A trace question: write the start configuration, then one ⊢M line per step with the rule used, and end with the ⊢M* summary.]] Here are all 14 lines for this run."),
        R("On paper, write the rule used at the right of each line, such as δ(q0, a) = (q1, b), and underline the scanned symbol instead of using brackets."),
      ], { legacyStep: 21, source: `${L20} pp. 8–10; ${L20N} Exercise 4.1.1` }),
  ]);

// =====================================================================
// C5 · Design a TM for aⁿbⁿ
// =====================================================================
const abL = (cfgs) => tmLayout(ANBN.rows.length, { cells: cellsFor(cfgs), compact: true });
const AB_NOTE = "any other pair: go to n";
const abItems = (cfgs, at, o = {}) => tmItems(ANBN, abL(cfgs), cfgs[at], { p: "ab", note: AB_NOTE, step: at, ...o });
const abS = (cfgs, state) => (a, b) => tmSteps(ANBN, cfgs, a, b, state, { p: "ab" });
const runAABB = run(ANBN, "aabb", 0);
const PLAN = ["▷", "a", "a", "b", "b", "⊔"];
const px = (k) => 300 + 80 * k;
C("c05", "Design a TM for aⁿbⁿ",
  "Idea: mark the leftmost a as X, the first b as Y, return, repeat; when a round starts on Y, check that only Y's remain, then ⊔ → accept.",
  [
    S("c05-why", "why", "No stack this time",
      st(code("w-l", "a a a b b b", 500, 160, { w: 300 }),
        text("w-pda", "PDA: push a's, pop one per b", 500, 250, { w: 460 }),
        text("w-tm", "TM: no stack, only the tape", 500, 320, { w: 460, tone: "look", hidden: true }),
        text("w-q", "how can it check equal counts?", 500, 410, { w: 460, tone: "reason", hidden: true })),
      [
        R("In block 04 a PDA checked aⁿbⁿ, the strings of some a's followed by the same number of b's. It pushed the a's and popped one for each b."),
        R("A TM has no stack. ==It has only its tape.== So it must keep count by writing on the input itself, as in the aⁿbⁿcⁿ rounds. Let us design that machine properly, rule by rule.", [appear("w-tm", "w-q")]),
      ], { legacyStep: 25, source: `${L20} p. 11 ("aabb on the aⁿbⁿ machine: ACCEPT; aab: REJECT")` }),

    S("c05-picture", "picture", "Picture: dance partners leave in pairs",
      st(box("d1", "one from the a-group", 260, 220, { w: 280 }), box("d2", "one from the b-group", 740, 220, { w: 280 }),
        box("d3", "they leave together", 500, 360, { w: 280, tone: "reason", hidden: true }),
        text("d4", "someone left alone: unequal", 500, 470, { w: 400, tone: "trap", hidden: true })),
      [
        R("Picture a dance floor with an a-group and a b-group. Each round, one person from each group pairs up and leaves together.", [appear("d3"), arrow("d1", "d3"), arrow("d2", "d3")]),
        R("If the floor empties exactly, the groups were equal. ++If anyone is left alone, they were not.++ Our machine pairs each a with one b the same way.", [appear("d4")], "Ek a, ek b: jodi banao."),
      ], { legacyStep: 25, source: "Analogy for this block" }),

    S("c05-build1", "build", "The plan on the tape",
      st(PLAN.map((s, k) => chip(`t${k}`, s, px(k), 230, { w: 56, ...(symTone(s) !== "ink" ? { tone: symTone(s) } : {}) })),
        PLAN.map((_, k) => slot(`hs${k}`, "", px(k), 292, { w: 40, hidden: true })),
        text("hd", "▲", px(0), 292, { w: 40, tone: "look" }),
        text("yes", "the next cell is ⊔: every a had a partner", 500, 420, { w: 520, tone: "reason", hidden: true })),
      [
        R("Plan for `aabb`: pair each a with one b and cross both off. A matched a becomes X; a matched b becomes Y.", [mark("t1", "t3")]),
        R("Round 1: the leftmost a becomes X. Run right to the first b and make it Y.", [unmark("t1", "t3"), fly("hd", "hs1"), set("t1", "X"), tone("t1", "reason"), fly("hd", "hs3"), set("t3", "Y"), tone("t3", "reason")]),
        R("Run back left to the X, step right. Round 2: the next a becomes X, the next b Y.", [fly("hd", "hs1"), fly("hd", "hs2"), set("t2", "X"), tone("t2", "reason"), fly("hd", "hs4"), set("t4", "Y"), tone("t4", "reason")]),
        R("Round 3 starts on a Y: no a is left. Run right over the Y's. ==The next cell is ⊔==, so say yes. A leftover a or b would mean no.", [fly("hd", "hs3"), fly("hd", "hs5"), appear("yes")]),
      ], { legacyStep: 25, source: `${L20N}: the aⁿbⁿcⁿ marking machine, cut down to two letters (new example)` }),

    (() => {
      const state = { prev: null };
      const s = abS(runAABB, state);
      return S("c05-build2", "build", "Rules for one round: q0, q1, q2",
        st(abItems(runAABB, 0, { rowsHidden: true })),
        [
          R("Now each part of the plan becomes rules. q0 starts a round. It steps off ▷, and on an a it writes X and goes to q1.", [appear("abr0", "abr1"), s(0, 2)]),
          R("q1 only steps right, into q2. ++Writing and moving need two rows++, because one step does only one of them.", [appear("abr4"), s(2, 3)]),
          R("q2 runs right over a's and Y's, hunting for the first b. On that b it writes Y and goes to q3. ==If it reaches ⊔ instead, this a has no partner.==", [appear("abr5", "abr6"), s(3, 5)]),
        ], { legacyStep: 25, source: "New example in her (K, Σ, δ, s, H) style; block 08 notes, worked examples" });
    })(),

    (() => {
      const state = { prev: null };
      const s = abS(runAABB, state);
      const SHOWN = ["abr0", "abr1", "abr4", "abr5", "abr6"];
      return S("c05-build3", "build", "Rules to return and to finish: q3, q4, q5",
        st(abItems(runAABB, 5, { rowsHidden: true }).map((e) => (SHOWN.includes(e.id) ? (({ hidden, ...rest }) => rest)(e) : e))),
        [
          R("q3 steps left, into q4.", [appear("abr7"), s(5, 6)]),
          R("q4 runs left over a's and Y's to the X, then steps right into q0.", [appear("abr8", "abr9"), s(6, 8)]),
          R("Jump to round 3. q0 scans a Y: every a is crossed off. δ(q0, Y) = (q5, →) moves right into q5.",
            [appear("abr2"), set("t2", "X"), tone("t2", "reason"), set("t4", "Y"), tone("t4", "reason"), fly("hd", "hs3"), set("stp", "step 15"), s(15, 16)]),
          R("q5 runs right over Y's, and on ⊔ goes to y, the yes state. On empty input q0 sees ⊔ at once: also yes.", [appear("abr10", "abr11", "abr3"), s(16, 18)]),
          R("Any pair with no row, such as q5 on b, goes to n, the no state. ++This note stands for every missing row.++", [appear("abnote"), mark("abnote")]),
        ], { legacyStep: 25, source: "New example; checked over every string up to length 10 by verify_walk.mjs" });
    })(),

    S("c05-name", "name", "Name it: marker symbols",
      st(abItems(runAABB, 18)),
      [
        R("X and Y are **marker symbols**: extra symbols the machine writes to remember work already done. They belong to Σ, which is now {a, b, X, Y, ⊔, ▷}.", [mark("t1", "t3")]),
        R("y and n are halting states: y means yes, n means no. Her handwritten machines halt in y. Her slides write q_accept and q_reject instead.", [unmark("t1", "t3"), mark("st")]),
        R("Read the table as the plan: mark, find, mark, return, and finally check.", [unmark("st")], "X matlab: is a ka partner mil gaya."),
      ], { legacyStep: 25, source: `${L20N} (y for accept); ${L20} p. 11 (q_accept, q_reject)` }),

    (() => {
      const r = run(ANBN, "abb", 0);
      const L = abL(r);
      const state = { prev: null };
      return S("c05-watch", "watchout", "Watch out: a round that starts on Y is not the end",
        st(tmItems(ANBN, L, r[6], { p: "ab", note: AB_NOTE, step: 6 }),
          text("w-trap", "yes here? then abb is accepted ✗", 740, L.headY, { w: 440, tone: "trap", hidden: true })),
        [
          R("On `abb`, after round 1 the machine is in q0 scanning Y. !!It is tempting to say yes right away, since no a is left.!!", [appear("w-trap"), mark("hd")]),
          R("But a b is still waiting. That is why q5 exists: it runs over the Y's, finds the b, has no row for it, and goes to n. ++Check the whole rest before saying yes.++", [unmark("hd"), hide("w-trap"), tmSteps(ANBN, r, 6, 8, state, { p: "ab" })]),
        ], { legacyStep: 25, source: "New example" });
    })(),

    S("c05-check", "check", "Check: q2 meets the blank",
      st(abItems(run(ANBN, "aab", 0), 11)),
      [R("This is round 2 on `aab`. q2 has run right and now scans ⊔.")],
      {
        legacyStep: 25,
        check: {
          prompt: "q2 was hunting for a b to pair with the X it just wrote, and it reached ⊔. What does that mean?",
          options: ["This a has no b partner, so the machine goes to n", "Every pair is matched, so the machine goes to y", "It should move left and start round 3"],
          answer: 0,
          why: "q2 runs right only while it is looking for a partner b. Reaching ⊔ means the input ran out first, so there are more a's than b's. The table has no row for q2 on ⊔, and a missing row sends the machine to n.",
          wrong: {
            "1": "Saying yes is q5's job, after a round starts on a Y. Here the latest X still has no partner.",
            "2": "Only q3 and q4 move left, after a Y has been written. No Y was written in this round.",
          },
        },
      }),

    S("c05-exam", "exam", "Exam line: describe, tabulate, trace",
      st(text("e1", "1. the idea in one line", 500, 160, { w: 420 }), text("e2", "2. the δ table, one row per rule", 500, 230, { w: 420 }), text("e3", "3. a trace on one yes and one no string", 500, 300, { w: 500 })),
      [
        R("[[No past paper asked for a TM design, but if one does, write the idea in one line, then the table, then a trace.]]"),
        R("The idea line: \"mark the leftmost a as X and the first b as Y, return, repeat; when a round starts on Y, check that only Y's remain.\""),
        R("Her handwritten notes draw machines as chains such as R → dR instead of tables. The block 08 notes explain how to read that diagram form."),
      ], { legacyStep: 26, source: "Block 08 notes: How it is asked; Lecture 20 handwritten notes (machine diagrams)" }),
  ]);

// =====================================================================
// C6 · Run the aⁿbⁿ machine
// =====================================================================
const runAB = run(ANBN, "ab", 0);
const runAAB = run(ANBN, "aab", 0);
C("c06", "Run the aⁿbⁿ machine: accept and reject",
  "Trace on a yes string and a no string; ab and aabb halt in y, aab halts in n; this machine halts on every input.",
  [
    S("c06-why", "why", "Test the design on a yes and a no",
      st(chip("y1", "ab", 330, 220), text("y1t", "should say yes", 330, 290, { w: 200, tone: "reason" }),
        chip("n1", "aab", 670, 220), text("n1t", "should say no", 670, 290, { w: 200, tone: "trap" })),
      [
        R("A design is only an idea until you run it. ++Trust a machine after it says yes to a string in the language and no to one outside.++"),
        R("We run `ab` fully, step by step. Then `aabb` a round at a time, and then `aab`, where you predict the last step yourself.", [mark("y1", "n1")]),
      ], { legacyStep: 24, source: `${L20} p. 11` }),

    (() => {
      const state = { prev: null };
      const s = abS(runAB, state);
      return S("c06-build1", "build", "Run ab, every step",
        st(abItems(runAB, 0)),
        [
          R("Start: q0 on ▷. δ(q0, ▷) = (q0, →) steps onto the a.", s(0, 1)),
          R("δ(q0, a) writes X. Then δ(q1, X) steps right. q2 now scans b.", s(1, 3)),
          R("δ(q2, b) = (q3, Y): the b becomes Y. ++One pair is crossed off.++", s(3, 4)),
          R("q3 steps left onto the X, and δ(q4, X) steps right. q0 scans Y: a new round starts on a Y.", s(4, 6)),
          R("δ(q0, Y) = (q5, →): no a is left, so check the rest.", s(6, 7)),
          R("q5 scans ⊔: δ(q5, ⊔) = (y, ⊔). The run halts in y. `ab` is accepted, in 8 steps.", s(7, 8)),
        ], { legacyStep: 25, source: "New example; every configuration checked by verify_walk.mjs" });
    })(),

    (() => {
      const state = { prev: null };
      const s = abS(runAABB, state);
      return S("c06-build2", "build", "Run aabb, a round at a time",
        st(abItems(runAABB, 0)),
        [
          R("Steps 1 and 2: off ▷, then the first a becomes X.", s(0, 2)),
          R("Steps 3 to 5: run right past the a and write Y on the first b.", s(2, 5)),
          R("Steps 6 to 8: back left to the X, step right: round 2.", s(5, 8)),
          R("Steps 9 to 12: write X, run past the Y, write Y on the last b.", s(8, 12)),
          R("Steps 13 to 15: back left to the X, step right. ==q0 scans a Y.==", s(12, 15)),
          R("Steps 16 to 18: q5 runs over the Y to ⊔ and halts in y. `aabb` is accepted.", s(15, 18)),
        ], { legacyStep: 25, source: "New example; matches the plan on the tape in concept 5" });
    })(),

    (() => {
      const state = { prev: null };
      const s = abS(runAAB, state);
      return S("c06-build3", "build", "Run aab, and predict the last step",
        st(abItems(runAAB, 0)),
        [
          R("Steps 1 to 5: off ▷, mark X, run right past the a, and the only b becomes Y.", s(0, 5)),
          R("Steps 6 to 8: back left to the X, step right: round 2.", s(5, 8)),
          R("Steps 9 to 11: mark X, step right, run past the Y. ==q2 now scans ⊔.== Before you continue, look for a row for q2 on ⊔.", s(8, 11)),
          R("There is none, so the note applies: go to n. ++The second a never found a partner++, so `aab` is rejected, in 12 steps.", s(11, 12), "Partner nahi mila, toh n."),
        ], { legacyStep: 25, source: `${L20} p. 11 ("aab on the same machine: REJECT")` });
    })(),

    S("c06-name", "name", "Name it: accepting and rejecting states",
      st(code("a1", cfgText(runAB.at(-1)), 300, 200, { w: 300 }), text("a1t", "ab accepted", 300, 270, { w: 200, tone: "reason" }),
        code("r1", cfgText(runAAB.at(-1)), 700, 200, { w: 300 }), text("r1t", "aab rejected", 700, 270, { w: 200, tone: "trap" }),
        text("all", "every input: the run halts in y or n", 500, 420, { w: 480, hidden: true })),
      [
        R("y is the **accepting state**. A run that halts in y accepts its input.", [mark("a1")]),
        R("n is the **rejecting state**. A run that halts in n rejects its input. Both are halting states.", [unmark("a1"), mark("r1")]),
        R("Each round of our machine crosses off a pair or ends the run, so ++on every input it halts in y or in n++.", [unmark("r1"), appear("all")]),
      ], { legacyStep: 24, source: `${L20} p. 11 (q_accept, q_reject); ${L20N} (y)` }),

    S("c06-check", "check", "Check: finish the run on abb",
      st(tmItems(ANBN, abL(run(ANBN, "abb", 0)), run(ANBN, "abb", 0)[6], { p: "ab", note: AB_NOTE, step: 6 })),
      [R("Your turn. On `abb` the machine has reached this configuration. Use the table to finish the run.")],
      {
        legacyStep: 26,
        check: {
          prompt: "Starting from (q0, ▷X[Y]b), which configuration ends the run?",
          options: ["(n, ▷XY[b])", "(y, ▷XYb[⊔])", "(q5, ▷XYb[⊔])"],
          answer: 0,
          why: "δ(q0, Y) = (q5, →) moves onto the b, giving (q5, ▷XY[b]). There is no row for q5 on b, so the note applies: go to n and leave the b. The run ends in (n, ▷XY[b]), so abb is rejected.",
          wrong: {
            "1": "q5 never moves past a b. It has a row for Y and ⊔ only, so on b it goes to n.",
            "2": "q5 stops at the b; it cannot reach the ⊔. And q5 is not a halting state.",
          },
        },
      }),

    S("c06-exam", "exam", "Exam line: trace, then a verdict",
      st(runAB.map((c, i) => code(`ex${i}`, (i ? "⊢M " : "   ") + cfgText(c), 320, 40 + 52 * i, { w: 340 })),
        text("ex-v", "halts in y: accepted", 780, 456, { w: 280, tone: "reason" })),
      [
        R("[[After the last configuration, write one verdict line: \"halts in y, so M accepts w\" or \"halts in n, so M rejects w\".]]"),
        R("Here is the run on `ab` in the exam layout. Write the rule used at the right of each line, and mark the scanned symbol on every line."),
      ], { legacyStep: 26, source: `${L20} pp. 8–11` }),
  ]);

// =====================================================================
// C7 · Halt or loop
// =====================================================================
const loopRun = run(LOOP, "aaaa", 1, 6);
const loopHalt = run(LOOP, "aaaa", 5);
const loopL = tmLayout(3, { cells: 6 });
const lpItems = (cfgs, at, step) => tmItems(LOOP, loopL, cfgs[at], { p: "lp", step });
C("c07", "Halt or loop: three outcomes and L(M)",
  "A run accepts, rejects or loops; looping is not rejecting; L(M) holds only the accepted strings.",
  [
    S("c07-why", "why", "Must every run stop?",
      st(text("o1", "halts in y: yes", 500, 160, { w: 300, tone: "reason" }), text("o2", "halts in n: no", 500, 240, { w: 300, tone: "trap" }),
        text("o3", "never stops: ?", 500, 320, { w: 300, tone: "look", hidden: true })),
      [
        R("So far every run stopped in a halting state, with a yes or a no. Nothing in the definition promises that."),
        R("A machine's rules could keep sending it back and forth without ever reaching a halting state. ++Then there is no answer at all.++ The instructor's third example does exactly this.", [appear("o3")]),
      ], { legacyStep: 22, source: `${L20} p. 11` }),

    S("c07-picture", "picture", "Picture: a phone stuck on loading",
      st(box("ph", "loading…", 500, 240, { w: 260 }), text("ph-t", "done in a second, or never?", 500, 340, { w: 400, tone: "look" })),
      [
        R("Think of a phone stuck on \"loading…\". It might finish in one more second. It might never finish.", [mark("ph")]),
        R("Watching it longer does not tell you which. ++It has not said yes, and it has not said no.++", [unmark("ph")], "Loading chal raha hai: jawab abhi nahi."),
      ], { legacyStep: 22, source: "Analogy from the block 08 notes" }),

    (() => {
      const state = { prev: null };
      const s = (a, b) => tmSteps(LOOP, loopRun, a, b, state, { p: "lp" });
      return S("c07-build1", "build", "Her Example 3: bounce forever",
        st(lpItems(loopRun, 0, 0)),
        [
          R("Her Example 3 has three rows. On an a, move left. On ▷, move right. On ⊔, halt in h. The head starts on the first a of `aaaa`."),
          R("δ(q0, a) = (q0, ←): the head moves left onto ▷.", s(0, 1)),
          R("δ(q0, ▷) = (q0, →): it must move right, back onto the first a.", s(1, 2)),
          R("The same two rows again: left to ▷, right to a.", s(2, 4)),
          R("==Every two steps the configuration is exactly the same as before.== The head never reaches a ⊔, so h is never reached. ++The run goes on forever.++", [mark("cf")]),
        ], { legacyStep: 23, source: `${L20} p. 12 (Example 3)` });
    })(),

    (() => {
      const state = { prev: null };
      return S("c07-build2", "build", "Same machine, head on a blank",
        st(lpItems(loopHalt, 0, 0)),
        [
          R("Same machine and same tape, but now the head starts on the ⊔ after the a's.", [mark("hd")]),
          R("δ(q0, ⊔) = (h, ⊔): it halts at once, in one step. ++So whether a machine stops can depend on its input.++ Remember this: it returns in concept 11.", [unmark("hd"), tmSteps(LOOP, loopHalt, 0, 1, state, { p: "lp" })]),
        ], { legacyStep: 23, source: `${L20} p. 12 ("Same machine, two inputs")` });
    })(),

    S("c07-name", "name", "Name it: halt, loop, L(M)",
      st(text("n1", "accept: halts in y", 500, 140, { w: 340, tone: "reason" }), text("n2", "reject: halts in n", 500, 210, { w: 340, tone: "trap" }),
        text("n3", "loop: never halts", 500, 280, { w: 340, tone: "look", hidden: true }),
        code("n4", "L(M) = { w : M accepts w }", 500, 400, { w: 520, hidden: true })),
      [
        R("A run that reaches a halting state halts. A run that never reaches one **loops**; her notes write M(w) = ↗. So every run has exactly three possible outcomes: accept, reject or loop.", [appear("n3"), mark("n3")]),
        R("**L(M)**, the language of M, is the set of strings M accepts. ++Rejected strings and looped strings are both outside L(M).++", [unmark("n3"), appear("n4")]),
      ], { legacyStep: 24, source: `${L23} p. 1; ${L20} p. 11` }),

    S("c07-watch", "watchout", "Watch out: looping is not rejecting",
      st(label("wl", "reject", 270, 140, { w: 80 }), text("wl1", "halts in n", 270, 210, { w: 220 }), text("wl2", "a clear no", 270, 280, { w: 220, tone: "reason" }),
        label("wr", "loop", 730, 140, { w: 80 }), text("wr1", "never halts", 730, 210, { w: 220 }), text("wr2", "no answer, not even no", 730, 280, { w: 280, tone: "trap" })),
      [
        R("!!It is easy to say a machine that loops on w \"rejected\" it.!! It did not. A reject is a halt in n, a clear no.", [mark("wl1")]),
        R("A loop never gives any answer. Both kinds of string are outside L(M), but ++only the reject is an answer++. In a theory answer write \"rejects or loops\".", [unmark("wl1"), mark("wr2")]),
      ], { legacyStep: 24, source: `${L23} p. 1` }),

    S("c07-check", "check", "Check: a string the machine loops on",
      st(text("k1", "M runs forever on w", 500, 220, { w: 340, tone: "look" })),
      [R("Use the three outcomes and the meaning of L(M).")],
      {
        legacyStep: 24,
        check: {
          prompt: "M runs forever on the input w. Which statement is true?",
          options: ["w is not in L(M), and M did not reject w", "w is not in L(M), because M rejected w", "w is in L(M), because M never said no"],
          answer: 0,
          why: "L(M) holds only the strings M accepts, so w is outside it. But rejecting means halting in a rejecting state, and a run that goes on forever never halts. So M neither accepted nor rejected w: it looped.",
          wrong: {
            "1": "Rejecting needs a halt in n. A run that never ends never halts.",
            "2": "Only accepted strings are in L(M). Not saying no is not the same as saying yes.",
          },
        },
      }),

    S("c07-exam", "exam", "Exam line: accept, reject or loop",
      st(text("e1", "accept · reject · loop", 500, 200, { w: 360 }), text("e2", "loop ≠ reject", 500, 290, { w: 260, tone: "trap" })),
      [
        R("[[A short answer on TM outcomes: name the three, say that accept and reject both halt, and that a loop never gives an answer.]]"),
        R("In a trace that never ends, write the repeating configurations once and add \"loops forever\". Never write \"rejects\" for it."),
      ], { legacyStep: 26, source: `${L20} pp. 11–12; ${L23} p. 1` }),
  ]);

// =====================================================================
// C8 · The machine ladder: Chomsky hierarchy, variants, Church–Turing
// =====================================================================
const LADDER = [
  ["regular", "DFA", "ends in ab"],
  ["context-free", "PDA", "aⁿbⁿ"],
  ["context-sensitive", "TM kept inside its input", "aⁿbⁿcⁿ"],
  ["unrestricted", "TM", "anything a TM accepts"],
];
const ladY = (i) => 470 - 100 * i;
const ladderEls = (hidden = true) => LADDER.flatMap(([lang, mach, ex], i) => [
  text(`lt${i}`, "", 90, ladY(i), { w: 110, tone: "exam" }),
  text(`ll${i}`, lang, 270, ladY(i), { w: 220, ...(hidden ? H : {}) }),
  text(`lm${i}`, mach, 540, ladY(i), { w: 300, ...(hidden ? H : {}) }),
  text(`le${i}`, ex, 830, ladY(i), { w: 260, tone: "muted", ...(hidden ? H : {}) }),
]);
const ladHead = [text("lh1", "languages", 270, 60, { w: 220, tone: "muted" }), text("lh2", "machine", 540, 60, { w: 300, tone: "muted" }), text("lh3", "example", 830, 60, { w: 260, tone: "muted" })];
C("c08", "The machine ladder: Chomsky hierarchy, variants, Church–Turing",
  "Type 3 regular (DFA) ⊂ type 2 context-free (PDA) ⊂ type 1 context-sensitive (LBA) ⊂ type 0 (TM). Multi-tape and nondeterministic TMs: same power. Church–Turing: TM = algorithm.",
  [
    S("c08-why", "why", "Is the TM the top of the ladder?",
      st(text("w1", "DFA  →  PDA  →  TM  →  ?", 500, 220, { w: 480 }), text("w2", "more tapes? choices?", 500, 320, { w: 400, tone: "look", hidden: true })),
      [
        R("Each machine so far added memory and could check more. A natural question: can we keep climbing?", [mark("w1")]),
        R("What if a TM gets several tapes, or may choose between moves? ++Would that check languages no plain TM can?++ First, the ladder so far.", [unmark("w1"), appear("w2")]),
      ], { legacyStep: 27, source: `${L20} p. 2` }),

    S("c08-build1", "build", "The ladder, rung by rung",
      st(ladHead, ladderEls()),
      [
        R("Bottom rung: regular languages, checked by a DFA, such as strings ending in ab.", [appear("ll0", "lm0", "le0")]),
        R("Next: context-free languages, checked by a PDA, such as aⁿbⁿ.", [appear("ll1", "lm1", "le1")]),
        R("Next: context-sensitive languages, such as aⁿbⁿcⁿ. A TM checks them using only the cells its input already fills.", [appear("ll2", "lm2", "le2")]),
        R("Top: a full TM with its endless tape. ++Each rung contains every rung below it.++", [appear("ll3", "lm3", "le3"), mark("lm3")]),
      ], { legacyStep: 27, source: "Block 01 notes (Lecture 03 pp. 6–7, the four language levels); " + `${L20} p. 2` }),

    S("c08-build2", "build", "Two tapes fit on one",
      st(label("t1l", "tape 1", 120, 110, { w: 80 }), ["a", "b", "b", "⊔"].map((s, k) => chip(`a${k}`, s, 230 + 66 * k, 110, { w: 56, ...(s === "⊔" ? { tone: "muted" } : {}) })),
        label("t2l", "tape 2", 120, 190, { w: 80 }), ["1", "0", "⊔", "⊔"].map((s, k) => chip(`b${k}`, s, 230 + 66 * k, 190, { w: 56, ...(s === "⊔" ? { tone: "muted" } : {}) })),
        label("onel", "one tape", 120, 340, { w: 100, hidden: true }), ["a 1", "b 0", "b ⊔", "⊔ ⊔"].map((s, k) => chip(`p${k}`, s, 260 + 110 * k, 340, { w: 96, hidden: true })),
        text("slow", "same answers, about t² steps instead of t", 500, 460, { w: 520, tone: "reason", hidden: true })),
      [
        R("Give a TM two tapes, each with its own head. In Lecture 21 she copies a number onto \"tape 2\" this way. It is handy, but is it stronger?", [mark("a0", "b0")]),
        R("Pack both tapes onto one: ==cell k of the single tape holds cell k of each tape==, as a pair. Marks on the pairs record where each head is.", [unmark("a0", "b0"), appear("onel", "p0", "p1", "p2", "p3")]),
        R("To make one two-tape step, the single head walks across the pairs and updates both. ++It is slower, but it gets exactly the same answers.++", [appear("slow")]),
      ], { legacyStep: 27, source: `${L24} (linked notes: the t² simulation); Lecture 21 handwritten notes (tape 2)` }),

    S("c08-name1", "name", "Name it: the Chomsky hierarchy",
      st(ladHead, ladderEls(false)),
      [
        R("This ladder is the **Chomsky hierarchy**. Its rungs are numbered from the top: type 0 is the full TM, type 3 is regular.", [set("lt3", "type 0"), set("lt2", "type 1"), set("lt1", "type 2"), set("lt0", "type 3")]),
        R("A TM that may use only the cells its input fills is a **linear bounded automaton**, or LBA. It is the machine for type 1.", [set("lm2", "LBA"), mark("lm2")]),
        R("In compilers, the lexer works on type 3 and the parser on type 2.", [unmark("lm2")]),
      ], { legacyStep: 27, source: "Block 01 notes, Chomsky hierarchy (Type 3 FA, Type 2 PDA, Type 1 LBA, Type 0 TM)" }),

    S("c08-name2", "name", "Name it: TM variants",
      st(code("v1", "multi-tape TM", 300, 180, { w: 320, hidden: true }), text("v1t", "one tape: about t² steps", 285, 250, { w: 340, hidden: true }),
        code("v2", "nondeterministic TM", 720, 180, { w: 380, hidden: true }), text("v2t", "one tape: up to 2^O(t) steps", 735, 250, { w: 360, hidden: true }),
        text("v3", "faster or shorter to write, never more powerful", 500, 400, { w: 600, tone: "reason", hidden: true })),
      [
        R("A TM with several tapes is a **multi-tape TM**. A plain one-tape TM can imitate t of its steps in about t × t steps.", [appear("v1", "v1t"), mark("v1")]),
        R("A **nondeterministic TM** may have several possible next moves, and accepts if some choice accepts. A plain TM tries the choices one by one: up to 2^O(t) steps, exponentially more, but still finite.", [unmark("v1"), appear("v2", "v2t"), mark("v2")]),
        R("Both are faster or easier to design. ++Neither can do anything a plain TM cannot.++", [unmark("v2"), appear("v3")]),
      ], { legacyStep: 27, source: `${L24} (O(t²) and 2^O(t))` }),

    S("c08-name3", "name", "Name it: the Church–Turing thesis",
      st(box("ct", "anything an algorithm can compute, some TM can compute", 500, 220, { w: 700 }),
        text("ct2", "a thesis: \"algorithm\" has no formal definition", 500, 340, { w: 560, tone: "reason", hidden: true })),
      [
        R("The **Church–Turing thesis** says: anything that can be computed by an algorithm can be computed by a Turing machine. In plain words, if clear step-by-step instructions can solve it, some TM can.", [mark("ct")]),
        R("It is called a thesis, not a theorem, because ++\"algorithm\" is an everyday idea with no formal definition++, so it cannot be proved. Nobody has found a counterexample.", [unmark("ct"), appear("ct2")], "Algorithm hai toh TM bhi hai."),
      ], { legacyStep: 28, source: `${L20} p. 13` }),

    S("c08-watch", "watchout", "Watch out: more tapes is not more power",
      st(text("wa", "multi-tape TM: more powerful ✗", 500, 180, { w: 440, tone: "trap" }), text("wb", "multi-tape TM: same power, more speed ✓", 500, 270, { w: 520, tone: "reason", hidden: true })),
      [
        R("!!Extra tapes or extra choices feel like extra power.!! In an MCQ that instinct picks the wrong option.", [mark("wa")]),
        R("They change how fast or how neatly a machine works, never what it can compute. ++Same power, only faster or neater.++ A plain TM can always imitate them, just more slowly.", [unmark("wa"), appear("wb")]),
      ], { legacyStep: 29, source: `${C2A} Section C, item D` }),

    S("c08-check", "check", "Check: the multi-tape match",
      st(code("k", "D. Multi-tape Turing Machine (TM)", 500, 200, { w: 620 })),
      [R("This is one item of the Contest 2 match-the-column question.")],
      {
        legacyStep: 29,
        check: {
          prompt: "Match: \"Multi-tape Turing Machine (TM)\" goes with which property?",
          options: ["Same computability as standard TM", "Halts on every input", "May loop on a non-member", "Asks whether computation terminates"],
          answer: 0,
          why: "A single-tape TM can simulate a multi-tape TM by packing the tapes into one, only more slowly (about t² steps for t). So the two compute exactly the same things. The other properties describe other items of the same question.",
          wrong: {
            "1": "\"Halts on every input\" describes a machine that always gives an answer. A multi-tape TM can still run forever.",
            "2": "Looping can happen with any kind of TM. The question is about power, and multi-tape adds none.",
            "3": "That property belongs to a question about programs. You will meet it later in this block.",
          },
        },
      }),

    S("c08-exam", "exam", "Exam line: two match items",
      st(text("e1", "Church–Turing thesis → effective computation can be modeled by TM", 500, 200, { w: 800 }), text("e2", "Multi-tape TM → same computability as standard TM", 500, 290, { w: 640 })),
      [
        R("[[Contest 2 Set A, Section C matched these two items: the Church–Turing thesis with \"effective computation can be modeled by TM\", and the multi-tape TM with \"same computability as standard TM\".]]"),
        R("For the ladder, give one line per type with its machine: type 3 DFA, type 2 PDA, type 1 LBA, type 0 TM."),
      ], { legacyStep: 29, source: `${C2A} Section C` }),
  ]);

// =====================================================================
// C9 · Decidable vs recognizable
// =====================================================================
const IN3 = [["w1", "in L"], ["w2", "not in L"], ["w3", "not in L"]];
const ANS_A = ["accept", "reject", "reject"];
const ANS_B = ["accept", "reject", "still running…"];
const abStage = (shownA, shownB, extra = []) => st(
  label("hA", "machine A", 560, 90, { w: 120 }), label("hB", "machine B", 820, 90, { w: 120 }),
  IN3.flatMap(([w, m], i) => [code(`in${i}`, w, 150, 170 + 90 * i, { w: 80 }), text(`im${i}`, m, 300, 170 + 90 * i, { w: 130, tone: "muted" }),
    text(`A${i}`, ANS_A[i], 560, 170 + 90 * i, { w: 200, tone: i ? "trap" : "reason", ...(shownA ? {} : H) }),
    text(`B${i}`, ANS_B[i], 820, 170 + 90 * i, { w: 200, tone: i === 0 ? "reason" : i === 1 ? "trap" : "look", ...(shownB ? {} : H) })]),
  extra,
);
const RINGS = [
  ["always halts with yes or no", "aⁿbⁿ (our machine)"],
  ["yes to members; may run forever on others", "\"does M halt on w?\""],
  ["no machine says yes to exactly the members", "\"M does not accept its own code\""],
];
const ringEls = (hidden = true) => RINGS.flatMap(([d, ex], i) => [
  text(`rd${i}`, d, 330, 150 + 130 * i, { w: 520, ...(hidden ? H : {}) }),
  text(`rx${i}`, ex, 330, 195 + 130 * i, { w: 520, tone: "muted", ...(hidden ? H : {}) }),
  text(`rn${i}`, "", 800, 170 + 130 * i, { w: 340, tone: "exam" }),
]);
C("c09", "Decidable vs recognizable",
  "Decidable (recursive): a TM halts on every input. Recognizable (RE): a TM accepts members, may loop on non-members. Undecidable = not recursive.",
  [
    S("c09-why", "why", "Two machines, same language, different promises",
      st(text("w1", "L(A) = L(B) = L", 500, 200, { w: 300 }), text("w2", "but on a non-member…", 500, 290, { w: 300, tone: "look", hidden: true })),
      [
        R("Two machines can accept exactly the same strings, so both have the same language L. They can still behave differently on strings outside L.", [mark("w1")]),
        R("One might always stop with a no. The other might sometimes run forever. ++For a user waiting for an answer, that difference is everything.++", [unmark("w1"), appear("w2")]),
      ], { legacyStep: 30, source: `${L20} p. 14` }),

    S("c09-picture", "picture", "Picture: two shopkeepers",
      st(box("s1", "\"yes, in stock\" or \"no, sorry\"", 300, 220, { w: 400 }), box("s2", "\"yes!\" … or searching the godown forever", 680, 340, { w: 520, hidden: true })),
      [
        R("Ask two shopkeepers for an item. The first always checks the shelf and answers: \"yes, in stock\" or \"no, sorry\".", [mark("s1")]),
        R("The second shouts \"yes!\" quickly when the item is there. When it is not, he may keep searching the godown forever. ++You never hear a no for sure.++", [unmark("s1"), appear("s2")], "Pehla dukaandaar hamesha jawab deta hai."),
      ], { legacyStep: 30, source: "Analogy from the block 08 notes" }),

    S("c09-build1", "build", "Feed both machines three strings",
      abStage(false, false),
      [
        R("Machines A and B both accept exactly the strings of L. Feed each three inputs: w1 is in L; w2 and w3 are not.", [mark("im0")]),
        R("A answers every time: accept, reject, reject.", [unmark("im0"), appear("A0", "A1", "A2")]),
        R("B accepts w1 and rejects w2, but on w3 it runs forever. ==It has not said no, and it never will.==", [appear("B0", "B1", "B2"), mark("B2")]),
        R("Both have language L, because both accept exactly the members. ++Only A promises an answer for every input.++", [unmark("B2")]),
      ], { legacyStep: 30, source: `${L20} p. 14; ${L23} p. 1` }),

    S("c09-build2", "build", "Three groups of languages",
      st(ringEls()),
      [
        R("Sort languages by the best machine they have. Group 1: some TM always halts, saying yes or no. Our aⁿbⁿ machine is one.", [appear("rd0", "rx0")]),
        R("Group 2: some TM says yes to every member, but every such TM runs forever on some non-member. \"Does M halt on w?\" is the famous example, coming in concept 11.", [appear("rd1", "rx1")]),
        R("Group 3: no TM says yes to exactly the members. Concept 11 explains its example. ++Group 1 sits inside group 2++, since a machine that always answers also says yes to members.", [appear("rd2", "rx2")]),
      ], { legacyStep: 31, source: `${L23} p. 1 (the instructor's three key terms)` }),

    S("c09-name1", "name", "Name it: decider and decidable",
      abStage(true, true),
      [
        R("A TM that halts on every input, like machine A, is a **decider**. It always ends with an answer.", [mark("A0", "A1", "A2")]),
        R("A language with a decider is **decidable**. The older name is **recursive**: the instructor uses both. aⁿbⁿ is decidable, because our machine halts on every input.", [unmark("A0", "A1", "A2")]),
      ], { legacyStep: 30, source: `${L20} p. 14 ("Decider … Also known as Recursive")` }),

    S("c09-name2", "name", "Name it: recognizer, recognizable, undecidable",
      st(ringEls(false)),
      [
        R("A TM that accepts every member and may reject or run forever on the others, like B, is a **recognizer**. A language with a recognizer is **recognizable**.", [set("rn1", "recognizable"), set("rn0", "decidable")]),
        R("The older name is **recursively enumerable**, or RE. Group 3 is called non-RE: \"not even a yes-detector exists\".", [set("rn1", "RE, not recursive"), set("rn0", "recursive"), set("rn2", "non-RE")]),
        R("A language that is not decidable is **undecidable**. ++That covers groups 2 and 3 together.++", [mark("rn1", "rn2")]),
      ], { legacyStep: 31, source: `${L20} p. 14; ${L23} p. 1` }),

    S("c09-watch", "watchout", "Watch out: undecidable is two groups",
      st(text("wa", "undecidable = no TM at all ✗", 500, 180, { w: 440, tone: "trap" }), text("wb", "undecidable = RE-not-recursive + non-RE ✓", 500, 270, { w: 560, tone: "reason", hidden: true }),
        text("wc", "every decider is a recognizer", 500, 380, { w: 400, hidden: true })),
      [
        R("!!Students often read undecidable as \"no TM at all\".!! That describes only group 3, the languages with no recognizer.", [mark("wa")]),
        R("An undecidable language can still have a recognizer, as in group 2. And ++every decider is also a recognizer++, so decidable sits inside recognizable.", [unmark("wa"), appear("wb", "wc")]),
      ], { legacyStep: 32, source: `${L23} p. 1; ${L20} p. 14` }),

    S("c09-check", "check", "Check: what recognizable means",
      abStage(true, true),
      [R("Look at machines A and B again, then answer the contest question.")],
      {
        legacyStep: 32,
        check: {
          prompt: "A language is recognizable if a Turing machine:",
          options: ["Halts on every input", "Accepts members but may loop on non-members", "Rejects every non-member immediately", "Uses multiple tapes"],
          answer: 1,
          why: "A recognizer only has to accept every member. On a non-member it may reject or run forever, like machine B on w3. Halting on every input is the stronger promise of a decider, and the number of tapes changes nothing about what can be recognized.",
          wrong: {
            "0": "That is a decider, which makes the language decidable. A recognizer is allowed to run forever on non-members.",
            "2": "A recognizer does not have to reject non-members at all, let alone at once.",
            "3": "Extra tapes add speed, not power, so they say nothing about recognizable.",
          },
        },
      }),

    S("c09-exam", "exam", "Exam line: the chain of classes",
      st(code("e1", "Regular ⊂ CF ⊂ Decidable ⊂ Recognizable ⊂ All", 500, 200, { w: 820 }),
        text("e2", "Recognizable → may loop on a non-member", 500, 300, { w: 520 }), text("e3", "Decidable → halts on every input", 500, 360, { w: 520 })),
      [
        R("[[Contest 2 Set A matched \"Recognizable language\" with \"may loop on a non-member\" and \"Decidable language\" with \"halts on every input\".]]"),
        R("For a short answer, define both in one line each, with an example: aⁿbⁿ is decidable. Slide 2 gives the chain on the stage, where CF means context-free."),
      ], { legacyStep: 32, source: `${C2A} Section C; ${C2B} Q5; ${L20} p. 2` }),
  ]);

// =====================================================================
// C10 · Complements
// =====================================================================
C("c10", "Complements: swap, or run two machines side by side",
  "L decidable ⇒ L̄ decidable (swap accept and reject). L and L̄ both recognizable ⇒ L decidable (run side by side). Recognizable is not closed under complement.",
  [
    S("c10-why", "why", "From yes-questions to no-questions",
      st(code("q1", "is w in L?", 300, 220, { w: 260 }), code("q2", "is w NOT in L?", 700, 220, { w: 300, hidden: true })),
      [
        R("Suppose a machine answers \"is w in L?\". Now someone asks the opposite question: \"is w outside L?\"", [mark("q1")]),
        R("The opposite language holds every string that L leaves out. ++Can a machine for L be turned into one for the opposite?++ The answer depends on which kind of machine you have.", [unmark("q1"), appear("q2")]),
      ], { legacyStep: 33, source: `${L20} p. 15` }),

    S("c10-picture", "picture", "Picture: two security guards",
      st(box("g1", "guard 1: shouts if the guest IS on the list", 500, 180, { w: 560 }), box("g2", "guard 2: shouts if the guest is NOT on the list", 500, 300, { w: 620, hidden: true }),
        text("g3", "one of them always shouts", 500, 420, { w: 360, tone: "reason", hidden: true })),
      [
        R("At a party door, guard 1 shouts when a guest is on the list, and otherwise stays silent.", [mark("g1")]),
        R("Guard 2 shouts when a guest is not on the list. Stand both at the door and wait. ++One of them is sure to shout++, so you always get an answer.", [unmark("g1"), appear("g2", "g3")], "Do guard: koi ek toh bolega."),
      ], { legacyStep: 34, source: "Analogy from the block 08 notes" }),

    S("c10-build1", "build", "Swap the two halting states",
      st(box("M", "decider for L", 220, 240, { w: 240 }), text("acc", "accept: w in L", 640, 160, { w: 300, tone: "reason" }), text("rej", "reject: w not in L", 640, 320, { w: 300, tone: "trap" }),
        text("lp", "runs forever → still runs forever", 640, 470, { w: 420, tone: "trap", hidden: true })),
      [
        R("Take a decider for L. Every run ends in accept or reject, never both, never neither.", [mark("acc", "rej")]),
        R("Swap its two halting states: what led to accept now leads to reject, and the other way round. ==Every answer flips==, so the new machine decides the opposite language.", [unmark("acc", "rej"), set("acc", "accept: w not in L"), set("rej", "reject: w in L"), set("M", "swapped machine")]),
        R("Try the same with a recognizer. !!A run that went on forever still goes on forever after the swap!!, so some strings get no answer. The trick works only for deciders.", [appear("lp")]),
      ], { legacyStep: 33, source: `${L20} p. 15` }),

    S("c10-build2", "build", "Run two recognizers side by side",
      st(label("h1", "M₁: yes-detector for L", 330, 90, { w: 260 }), label("h2", "M₂: yes-detector for the rest", 720, 90, { w: 320 }),
        [1, 2, 3].flatMap((k) => [label(`sn${k}`, `step ${k}`, 110, 100 + 80 * k, { w: 80 }),
          text(`m1-${k}`, "running", 330, 100 + 80 * k, { w: 200, tone: "muted", hidden: true }),
          text(`m2-${k}`, k === 3 ? "accepts!" : "running", 720, 100 + 80 * k, { w: 200, tone: k === 3 ? "look" : "muted", hidden: true })]),
        text("out", "so w is not in L: reject", 500, 470, { w: 420, tone: "reason", hidden: true })),
      [
        R("Now suppose L has a recognizer M₁, and the opposite language has a recognizer M₂. Feed both the same w and give them turns: one step of M₁, then one step of M₂.", [appear("m1-1", "m2-1")]),
        R("Neither has answered yet. Keep alternating, so a machine that runs forever cannot block the other.", [appear("m1-2", "m2-2")]),
        R("Here M₂ accepts at step 3, so w is outside L: the combined machine rejects. ++w is either in L or not, so one of them must accept++, and the combined machine always halts.", [appear("m1-3", "m2-3"), mark("m2-3"), appear("out")]),
      ], { legacyStep: 34, source: `${L20} p. 16` }),

    S("c10-name", "name", "Name it: the complement",
      st(code("n1", "L̄ = every string not in L", 500, 140, { w: 520, hidden: true }),
        text("n2", "L decidable  ⇒  L̄ decidable", 500, 250, { w: 460, hidden: true }),
        text("n3", "L decidable  ⇔  L and L̄ both recognizable", 500, 330, { w: 620, tone: "reason", hidden: true })),
      [
        R("The opposite language is the **complement** of L, written L̄ (L with a bar): every string that is not in L.", [appear("n1")]),
        R("The swap gives the first fact: decidable languages are closed under complement.", [appear("n2")]),
        R("The side-by-side run gives the theorem on the stage. The other direction is easy: a decider for L is already a recognizer for L, and swapped, one for L̄.", [appear("n3")]),
      ], { legacyStep: 35, source: `${L20} pp. 15–16` }),

    S("c10-check", "check", "Check: both are recognizable",
      st(text("k1", "L recognizable, L̄ recognizable", 500, 220, { w: 460 })),
      [R("Think of the two machines running side by side.")],
      {
        legacyStep: 36,
        check: {
          prompt: "If a language L is Turing-recognizable, and its exact complement is also Turing-recognizable, what can definitively be concluded?",
          options: ["L is Turing-decidable", "L must be a finite regular language", "L is undecidable", "The languages violate Kleene's theorem"],
          answer: 0,
          why: "Run the two recognizers side by side, one step each. Every string is in L or in L̄, so one of them accepts after finitely many steps, and the combined machine then accepts or rejects. It halts on every input, so it is a decider and L is decidable.",
          wrong: {
            "1": "Nothing forces L to be finite or regular. aⁿbⁿ is decidable and neither.",
            "2": "It is the opposite: the side-by-side machine always halts, so L is decidable.",
            "3": "Kleene's theorem is about regular expressions and finite automata. It has nothing to say here.",
          },
        },
      }),

    S("c10-exam", "exam", "Exam line: complement facts",
      st(text("e1", "Set B Q7: L decidable → L̄ also decidable (swap)", 500, 170, { w: 620 }), text("e2", "Set B Q10: L, L̄ recognizable → L decidable", 500, 240, { w: 620 }),
        text("e3", "L recognizable, not decidable → L̄ not recognizable", 500, 340, { w: 640, tone: "trap" })),
      [
        R("[[Contest 2 Set B asked both facts: Q7 (L decidable, so its complement is also decidable) and Q10 (both recognizable, so L is decidable).]]"),
        R("One more follows. If L is recognizable but not decidable, then L̄ cannot be recognizable: otherwise the side-by-side run would make L decidable."),
      ], { legacyStep: 36, source: `${C2B} Q7, Q10` }),
  ]);

// =====================================================================
// C11 · The halting problem and the diagonal argument
// =====================================================================
const GRID = [
  [1, 0, 1, 0],
  [0, 0, 1, 1],
  [1, 1, 1, 0],
  [0, 1, 0, 0],
];
const gx = (j) => 380 + 110 * j, gy = (i) => 140 + 70 * i;
const sym = (v) => (v ? "✓" : "✗");
const DIAG_ROW = GRID.map((r, i) => 1 - r[i]);
C("c11", "The halting problem and the diagonal argument",
  "HALT = {(M, w) : M halts on w} is undecidable but RE. Proof: a decider H gives D, which does the opposite on its own code; both cases contradict.",
  [
    S("c11-why", "why", "Can one program check every program?",
      st(box("chk", "checker", 500, 200, { w: 200 }), code("inP", "program P, input x", 200, 200, { w: 340 }), text("outQ", "will P ever stop on x?", 500, 320, { w: 340, tone: "look" })),
      [
        R("Back in concept 7, whether a machine stops depended on its input. A compiler writer would love a checker that takes any program P and input x and says whether P ever stops on x. ++A program is just text++, so it can be fed to another program, or even to itself.", [arrow("inP", "chk")]),
        R("++Can such a checker always answer correctly, for every program?++ The surprising answer is no, and the reason fits in one picture.", [mark("outQ")]),
      ], { legacyStep: 37, source: `${L23} p. 1; ${L25} p. 4` }),

    S("c11-picture", "picture", "Picture: the impossible handshake rule",
      st(box("p1", "shake hands with everyone who doesn't shake their own hand", 500, 200, { w: 720 }),
        text("p2", "does this person shake their own hand?", 500, 320, { w: 480, tone: "look", hidden: true })),
      [
        R("The instructor's party rule: one guest shakes hands with exactly the people who do not shake their own hand.", [mark("p1")]),
        R("Does that guest shake their own hand? If yes, the rule says they must not. If no, the rule says they must. ++No such guest can exist.++", [unmark("p1"), appear("p2")], "Khud se ulta: possible hi nahi."),
      ], { legacyStep: 40, source: `${L23} p. 2 (the party analogy)` }),

    S("c11-build1", "build", "The diagonal: disagree with every machine",
      st(GRID.flatMap((r, i) => [code(`gm${i}`, `M${i + 1}`, 230, gy(i), { w: 80 }), ...r.map((v, j) => text(`g${i}${j}`, sym(v), gx(j), gy(i), { w: 60 }))]),
        [0, 1, 2, 3].map((j) => code(`gw${j}`, `w${j + 1}`, gx(j), 70, { w: 80 })),
        code("gD", "D", 230, gy(4) + 20, { w: 80, tone: "look", hidden: true }),
        [0, 1, 2, 3].map((j) => text(`gd${j}`, "", gx(j), gy(4) + 20, { w: 60, tone: "look" }))),
      [
        R("List every TM down the side: M1, M2, M3, … Each has a code string wᵢ: its rule table spelled out in 0s and 1s. Cell (i, j) is ✓ if Mᵢ accepts wⱼ, ✗ if it rejects or loops."),
        R("Look along the diagonal: each machine run on its own code.", [mark("g00", "g11", "g22", "g33")]),
        R("Build a new row D by flipping every diagonal cell. ✓ becomes ✗, and ✗ becomes ✓.", [unmark("g00", "g11", "g22", "g33"), appear("gD"), ...DIAG_ROW.map((v, j) => set(`gd${j}`, sym(v)))]),
        R("D disagrees with every Mᵢ at wᵢ. ==So D is nowhere in the list.== But the list holds every TM, so ++no TM accepts exactly D's row.++", [mark("gd0", "g00")]),
      ], { legacyStep: 40, source: `${L23} p. 2 (Ld is not RE)` }),

    S("c11-build2", "build", "Fool any halting checker",
      st(box("H", "H(M, w): always says halts or loops", 500, 80, { w: 480 }),
        box("D", "D(M): ask H about M on M's own code, then do the opposite", 500, 190, { w: 760, hidden: true }),
        code("DD", "run D on its own code", 500, 300, { w: 420, hidden: true }),
        text("c1", "H says D halts  →  D loops forever  ✗", 500, 400, { w: 520, tone: "trap", hidden: true }),
        text("c2", "H says D loops  →  D halts  ✗", 500, 470, { w: 520, tone: "trap", hidden: true })),
      [
        R("Suppose a checker H exists. It always halts and says whether M halts on w.", [mark("H")]),
        R("Build D. Given a machine M, D asks H about M run on M's own code. If H says \"halts\", D loops forever on purpose; if H says \"loops\", D halts.", [unmark("H"), appear("D")]),
        R("Now run D on its own code.", [appear("DD")]),
        R("If H says D halts, D loops. If H says D loops, D halts. ==H is wrong either way==, so ++H cannot exist.++", [appear("c1", "c2")]),
      ], { legacyStep: 38, source: "Block 08 notes, halting proof in exam form; " + `${L23} p. 2 (H₂, "hello, world")` }),

    S("c11-name", "name", "Name it: the halting problem, Ld and Lu",
      st(code("n1", "HALT = { (M, w) : M halts on w }", 500, 130, { w: 600, hidden: true }),
        code("n2", "Ld = { wᵢ : Mᵢ does not accept wᵢ }", 500, 250, { w: 640, hidden: true }),
        code("n3", "Lu = { (M, w) : M accepts w }", 500, 370, { w: 560, hidden: true }),
        text("n4", "HALT, Lu: RE, not recursive  ·  Ld: non-RE", 500, 480, { w: 560, tone: "reason", hidden: true })),
      [
        R("Deciding whether a machine M halts on input w is the **halting problem**, as a set HALT. It is undecidable.", [appear("n1")]),
        R("The codes that D's row marks ✓ form the **diagonal language** Ld. It is non-RE. The **universal language** Lu, the pairs where M accepts w, is undecidable too.", [appear("n2", "n3")]),
        R("Yet HALT and Lu are RE: ++simulate M on w, and accept when it halts++ (or accepts). Only the no-answers are missing.", [appear("n4")]),
      ], { legacyStep: 37, source: `${L23} pp. 1–2` }),

    S("c11-check", "check", "Check: the Contest 2 match",
      st(text("ca", "A. Recognizable language", 225, 110, { w: 330 }), text("cb", "B. Church–Turing thesis", 225, 180, { w: 330 }), text("cc", "C. Halting Problem", 225, 250, { w: 330 }),
        text("cd", "D. Multi-tape TM", 225, 320, { w: 330 }), text("ce", "E. Decidable language", 225, 390, { w: 330 }),
        text("c1", "1. Halts on every input", 740, 110, { w: 420 }), text("c2", "2. May loop on a non-member", 740, 180, { w: 420 }), text("c3", "3. Same computability as standard TM", 740, 250, { w: 440 }),
        text("c4", "4. Asks whether computation terminates", 740, 320, { w: 460 }), text("c5", "5. Effective computation can be modeled by TM", 710, 390, { w: 560 })),
      [R("You now know all five items. This is Contest 2 Set A, Section C, worth 5 marks. Match each item on the left with one property.")],
      {
        legacyStep: 41,
        check: {
          prompt: "Which matching is correct?",
          options: ["A–2, B–5, C–4, D–3, E–1", "A–1, B–5, C–4, D–3, E–2", "A–2, B–3, C–4, D–5, E–1"],
          answer: 0,
          why: "A recognizer may loop on a non-member (A–2). The Church–Turing thesis says effective computation can be modeled by a TM (B–5). The halting problem asks whether a computation terminates (C–4). A multi-tape TM has the same computability (D–3). A decider halts on every input (E–1).",
          wrong: {
            "1": "This swaps A and E. Halting on every input is the decidable side; recognizable allows looping.",
            "2": "This swaps B and D. Extra tapes give the same computability; the thesis is about modeling computation.",
          },
        },
      }),
    S("c11-exam", "exam", "Exam line: state it, then prove it",
      st(text("e1", "1. suppose H decides HALT", 500, 120, { w: 520 }), text("e2", "2. D(M): opposite of H(M, own code)", 500, 190, { w: 520 }),
        text("e3", "3. run D on its own code", 500, 260, { w: 520 }), text("e4", "4. halts ⇒ loops, loops ⇒ halts", 500, 330, { w: 520 }),
        text("e5", "5. contradiction: no H; HALT undecidable", 500, 400, { w: 520 })),
      [
        R("[[Set B Q2: \"The Halting Problem asks whether a program eventually halts on a given input\" (A). Set A matched it with \"asks whether computation terminates\".]]"),
        R("For a long answer, state HALT as a set, then write the five lines on the stage. Add that HALT is RE, by simulation."),
      ], { legacyStep: 41, source: `${C2B} Q2; ${C2A} Section C; block 08 notes` }),
  ]);

// =====================================================================
// C12 · Reductions
// =====================================================================
C("c12", "Reductions: known-hard ≤ new",
  "P₁ ≤ P₂: an always-halting converter keeps yes as yes and no as no. P₁ undecidable ⇒ P₂ undecidable. Reduce FROM the known-hard problem.",
  [
    S("c12-why", "why", "A new impossible problem without a new diagonal",
      st(code("k", "HALT: impossible", 260, 220, { w: 340 }), code("n", "new question X", 740, 220, { w: 300 }), text("q", "impossible too?", 740, 300, { w: 260, tone: "look" })),
      [
        R("The diagonal argument was clever, but we do not want a new trick for every new question. ++Better: lean on a problem already known to be impossible.++", [mark("k")]),
        R("If any solver for the new question X could be used to answer HALT, then X must be impossible as well.", [unmark("k"), mark("n")]),
      ], { legacyStep: 42, source: `${L25} p. 1` }),

    S("c12-picture", "picture", "Picture: the map app",
      st(box("p1", "find my way in a new city", 220, 220, { w: 340 }), box("p2", "type the address into a map app", 750, 220, { w: 420 }),
        text("p3", "converting solves nothing by itself", 500, 360, { w: 420, tone: "reason", hidden: true })),
      [
        R("The instructor's picture: you must find your way in a new city. You turn it into \"type the address into a map app\".", [arrow("p1", "p2")]),
        R("If the app works, your problem is solved. ++The conversion itself solves nothing; it just passes the work on.++", [appear("p3")], "Problem badlo, kaam app karega."),
      ], { legacyStep: 42, source: `${L25} p. 1 (the instructor's analogy)` }),

    S("c12-build1", "build", "Convert, then ask",
      st(code("x", "x: a P₁ question", 160, 200, { w: 304 }), box("cv", "converter (always halts)", 483, 200, { w: 316, hidden: true }),
        code("fx", "f(x): a P₂ question", 821, 200, { w: 352, hidden: true }), box("sv", "solver for P₂", 820, 340, { w: 220, hidden: true }),
        text("yn", "same yes/no as x", 500, 340, { w: 260, tone: "reason", hidden: true })),
      [
        R("Start with a question x of problem P₁.", [mark("x")]),
        R("A converter rewrites x into a question f(x) of problem P₂. ==The converter must always halt.==", [unmark("x"), appear("cv", "fx"), arrow("x", "cv"), arrow("cv", "fx")]),
        R("It must also keep the answer: x is a yes ⇔ f(x) is a yes. Then any solver for P₂ answers x too: convert, then ask.", [appear("sv", "yn"), arrow("fx", "sv")]),
      ], { legacyStep: 42, source: `${L25} p. 1` }),

    S("c12-build2", "build", "Which way the arrow points",
      st(text("ok", "known-hard P₁  →  new P₂", 500, 160, { w: 440, tone: "reason", hidden: true }), text("okt", "a solver for P₂ would solve P₁: P₂ is hard ✓", 500, 220, { w: 560, hidden: true }),
        text("bad", "new P₂  →  known-hard P₁", 500, 340, { w: 440, tone: "trap", hidden: true }), text("badt", "a hard problem can solve an easy one: proves nothing ✗", 500, 400, { w: 680, hidden: true })),
      [
        R("Convert from the known-impossible problem to the new one. If the new one had a solver, convert-then-ask would solve the impossible one. ++So the new one is impossible.++", [appear("ok", "okt")]),
        R("Reversed, it proves nothing. Turning an easy problem into a hard one is always possible. !!Hard problems can answer easy ones.!!", [appear("bad", "badt")], "Purana mushkil → naya. Ulta karoge toh kuch prove nahi hota."),
      ], { legacyStep: 43, source: `${L25} p. 1; ${L23} p. 3` }),

    S("c12-build3", "build", "Worked: from Lu to HALT",
      st(code("in", "(M, w)", 140, 110, { w: 140 }), box("Mp", "M′: run M; accept → halt; reject → loop forever", 570, 110, { w: 620, hidden: true }),
        text("r1", "M accepts w  →  M′ halts on w", 500, 250, { w: 480, tone: "reason", hidden: true }),
        text("r2", "M rejects w  →  M′ loops on w", 500, 320, { w: 480, hidden: true }),
        text("r3", "M loops on w  →  M′ loops on w", 500, 390, { w: 480, hidden: true }),
        text("r4", "(M, w) in Lu  ⇔  (M′, w) in HALT", 500, 490, { w: 520, tone: "look", hidden: true })),
      [
        R("Known hard: Lu, \"does M accept w?\". New: HALT, already proved, so this practises the method. Given (M, w), the converter builds M′, which runs M and turns a reject into a deliberate endless run.", [appear("Mp"), arrow("in", "Mp")]),
        R("Building M′ is only text editing, so the converter always halts. Check the cases: an accept becomes a halt, a reject becomes a loop, and a loop stays a loop.", [appear("r1", "r2", "r3")]),
        R("So M accepts w exactly when M′ halts on w. ++A HALT decider would decide Lu++, which is impossible.", [appear("r4")]),
      ], { legacyStep: 45, source: "Block 08 notes, worked reduction 1 (new write-up of the Lecture 23/25 method)" }),

    S("c12-name", "name", "Name it: reduction",
      st(code("n1", "P₁ ≤ P₂", 500, 160, { w: 220, hidden: true }), text("n2", "P₁ is no harder than P₂", 500, 240, { w: 360, hidden: true }),
        text("n3", "P₁ undecidable  ⇒  P₂ undecidable", 500, 340, { w: 500, tone: "reason", hidden: true }),
        text("n4", "P₁ non-RE  ⇒  P₂ non-RE", 500, 410, { w: 400, hidden: true })),
      [
        R("Convert-then-ask is a **reduction**. We write P₁ ≤ P₂ and read it \"P₁ reduces to P₂\": P₁ is no harder than P₂.", [appear("n1", "n2")]),
        R("Her two theorems: if P₁ ≤ P₂ and P₁ is undecidable, P₂ is undecidable. If P₁ is non-RE, P₂ is non-RE.", [appear("n3", "n4")]),
        R("Which known problem to start from: reduce from Ld to show non-RE, and from Lu or HALT to show undecidable."),
      ], { legacyStep: 42, source: `${L25} p. 1; ${L23} p. 3` }),

    S("c12-watch", "watchout", "Watch out: the backwards reduction",
      st(code("wa", "X ≤ HALT", 300, 220, { w: 220, tone: "trap" }), text("wat", "proves nothing about X", 300, 290, { w: 300, tone: "trap" }),
        code("wb", "HALT ≤ X", 700, 220, { w: 220, hidden: true }), text("wbt", "X is undecidable", 700, 290, { w: 300, tone: "reason", hidden: true })),
      [
        R("!!The most common slip is writing the reduction backwards.!! X ≤ HALT only says X is no harder than HALT, and that is true of almost everything.", [mark("wa")]),
        R("To prove X undecidable, put the known problem first: HALT ≤ X. ++The known-hard problem goes inside the new one.++", [unmark("wa"), appear("wb", "wbt")]),
      ], { legacyStep: 43, source: `${L25} p. 1` }),

    S("c12-check", "check", "Check: pick the right direction",
      st(code("k", "X: a new question about programs", 500, 220, { w: 600 })),
      [R("You want to prove that X is undecidable.")],
      {
        legacyStep: 46,
        check: {
          prompt: "Which reduction proves that X is undecidable?",
          options: ["HALT ≤ X: convert every HALT question into an X question with the same answer", "X ≤ HALT: convert every X question into a HALT question with the same answer", "Either one works, since ≤ goes both ways"],
          answer: 0,
          why: "With HALT ≤ X, a solver for X would also solve HALT by convert-then-ask. HALT has no solver, so X has none either. X ≤ HALT only shows X is no harder than HALT, which says nothing about whether X itself can be solved.",
          wrong: {
            "1": "This only bounds X from above by HALT. Easy problems reduce to hard ones all the time.",
            "2": "≤ has a direction. P₁ ≤ P₂ means P₁ is no harder than P₂, not the other way round.",
          },
        },
      }),

    S("c12-exam", "exam", "Exam line: the reduction template",
      st(text("e1", "1. known: P₁ undecidable (Lu or HALT)", 500, 100, { w: 560 }), text("e2", "2. suppose D₂ decides P₂", 500, 165, { w: 560 }),
        text("e3", "3. converter x ↦ f(x), always halts", 500, 230, { w: 560 }), text("e4", "4. x yes ⇔ f(x) yes, both directions", 500, 295, { w: 560 }),
        text("e5", "5. convert, then run D₂: decides P₁, contradiction", 500, 360, { w: 620 }), text("e6", "6. so P₂ is undecidable: P₁ ≤ P₂", 500, 425, { w: 560 })),
      [
        R("[[A reduction proof fits six short lines: the known problem, the assumption, the converter, the answer kept both ways, the contradiction and the conclusion.]]"),
        R("Marks sit in the converter that always halts and in checking the answer in both directions."),
      ], { legacyStep: 46, source: "Block 08 notes, reduction template" }),
  ]);

// =====================================================================
// C13 · Rice's theorem and compiler limits
// =====================================================================
const BIN_TEXT = ["has more than 10 states?", "has a rule that moves left?"];
const BIN_BEH = ["accepts the string 101?", "accepts nothing at all?", "is line 50 ever reached?"];
C("c13", "Rice's theorem and what compilers cannot know",
  "Rice: every nontrivial property of the language a TM accepts is undecidable. Syntactic questions are not covered. Compilers analyse and optimize conservatively.",
  [
    S("c13-why", "why", "Questions a compiler would love to ask",
      st(text("q1", "is this line ever reached?", 500, 150, { w: 400 }), text("q2", "can this pointer be null?", 500, 220, { w: 400 }), text("q3", "is the faster version the same program?", 500, 290, { w: 480 }),
        text("q4", "all of them ask what the program DOES", 500, 400, { w: 520, tone: "look", hidden: true })),
      [
        R("A compiler's analyser and optimizer would love exact answers to questions like these. A perfect answer would delete dead code, catch every crash and make the best program.", [mark("q1")]),
        R("Each is about what the program does when it runs, not about how its text looks. ++Questions of that kind turn out to be impossible in general.++", [unmark("q1"), appear("q4")]),
      ], { legacyStep: 50, source: `${L25} pp. 3–4` }),

    S("c13-picture", "picture", "Picture: the cover versus the story",
      st(box("b1", "the cover: pages, font, title", 270, 220, { w: 400 }), box("b2", "what the story finally means", 720, 220, { w: 380, hidden: true })),
      [
        R("You can judge a book by its cover: count its pages, read its title, check the font. Those are quick and sure.", [mark("b1")]),
        R("But no single reader can say, for every possible book, what its story finally means. ++Looks are easy; meaning is hard.++ Questions about machines split the same way.", [unmark("b1"), appear("b2")], "Cover dekhna aasaan, kahani samajhna mushkil."),
      ], { legacyStep: 47, source: "Analogy from the block 08 notes" }),

    S("c13-build1", "build", "Sort the questions into two bins",
      st(label("hl", "about the text of M", 270, 90, { w: 220 }), label("hr", "about what M does", 730, 90, { w: 220 }),
        BIN_TEXT.map((q, i) => text(`bt${i}`, q, 270, 170 + 70 * i, { w: 360, hidden: true })),
        BIN_BEH.map((q, i) => text(`bb${i}`, q, 730, 170 + 70 * i, { w: 360, hidden: true })),
        text("vl", "count states, scan rules: decidable", 270, 440, { w: 430, tone: "reason", hidden: true }),
        text("vr", "no single algorithm for all M", 740, 440, { w: 380, tone: "trap", hidden: true })),
      [
        R("Left bin: questions about how M is written. Count the states, scan the rules. ++A program can always answer these.++", [appear("bt0", "bt1", "vl")]),
        R("Right bin: questions about what M accepts or does when run. Does it accept 101? Does it accept nothing? Is a line ever reached?", [appear("bb0", "bb1", "bb2")]),
        R("Each right-bin question is yes for some machines and no for others. ==For questions like that, no algorithm works for every machine.==", [appear("vr")]),
      ], { legacyStep: 48, source: `${L25} pp. 2–3` }),

    S("c13-build2", "build", "Line 50 hides the halting problem",
      st(code("p1", "P(x);", 360, 150, { w: 340 }), code("p2", "line50: print(\"done\");", 460, 220, { w: 540 }),
        text("t1", "line 50 runs  ⇔  P halts on x", 500, 330, { w: 460, tone: "look", hidden: true }),
        text("t2", "a perfect reachability checker would decide HALT", 500, 410, { w: 620, tone: "trap", hidden: true })),
      [
        R("Take any program P and input x, and write this two-line program: call P on x, then print on line 50.", [mark("p2")]),
        R("Line 50 runs exactly when P halts on x.", [unmark("p2"), appear("t1")]),
        R("So a checker that always knew whether line 50 is reached would answer HALT, which is impossible. ++Perfect dead-code detection cannot exist.++", [appear("t2")]),
      ], { legacyStep: 50, source: `${L25} p. 4` }),

    S("c13-name1", "name", "Name it: Rice's theorem",
      st(box("rt", "every nontrivial property of the language a TM accepts is undecidable", 500, 150, { w: 900, hidden: true }),
        text("s1", "semantic: about L(M), what M accepts", 500, 270, { w: 520, hidden: true }),
        text("s2", "nontrivial: true for some machines, false for others", 500, 340, { w: 640, hidden: true })),
      [
        R("**Rice's theorem**: every **nontrivial** property of the language a TM accepts is undecidable. Nontrivial means true for the languages of some machines and false for others.", [appear("rt", "s2")]),
        R("A **semantic property** is about L(M), what the machine accepts. Questions about the text, like the state count, are syntactic, and Rice says nothing about them.", [appear("s1")]),
        R("++Both conditions must hold.++ The theorem is proved with reductions like those in the last concept.", [mark("rt")]),
      ], { legacyStep: 47, source: `${L25} pp. 2–3` }),

    S("c13-name2", "name", "Name it: conservative and intractable",
      st(text("c1", "definitely safe  ·  definitely buggy  ·  don't know", 500, 140, { w: 640 }),
        text("c2", "false alarms, never a missed error", 500, 220, { w: 480, tone: "reason", hidden: true }),
        text("l1", "undecidable: no exact answer exists (Rice)", 500, 330, { w: 560, hidden: true }),
        text("l2", "intractable: exact answer exists, far too slow", 500, 390, { w: 560, hidden: true }),
        text("l3", "missing information: the run-time input is unknown", 500, 450, { w: 620, hidden: true })),
      [
        R("So real analysers give three answers: definitely safe, definitely buggy, or don't know. A **conservative** analyser treats don't-know as unsafe: false alarms, but never a missed error.", [appear("c2")]),
        R("Optimizers likewise change code only when the change is proved safe. They are sound (never a wrong \"safe\") but incomplete (they miss some safe changes).", [mark("c2")]),
        R("Her three layers of limits: undecidable, **intractable** (solvable but far too slow, like register allocation: fitting values into the few CPU registers), and missing run-time information.", [unmark("c2"), appear("l1", "l2", "l3")]),
      ], { legacyStep: 51, source: `${L25} pp. 4–6` }),

    S("c13-watch", "watchout", "Watch out: syntactic questions and slow problems",
      st(text("wa", "\"does M have 5 states?\" undecidable by Rice ✗", 500, 160, { w: 620, tone: "trap" }), text("wa2", "syntactic: count them ✓", 500, 220, { w: 400, tone: "reason", hidden: true }),
        text("wb", "register allocation is undecidable ✗", 500, 340, { w: 520, tone: "trap", hidden: true }), text("wb2", "intractable: slow but solvable ✓", 500, 400, { w: 440, tone: "reason", hidden: true })),
      [
        R("!!Rice does not cover questions about the text of M.!! \"Does M have 5 states?\" is answered by counting.", [mark("wa"), appear("wa2")]),
        R("And do not mix up undecidable with intractable. Register allocation has an exact answer, just too slow to find. ++Halting has no algorithm at all.++", [unmark("wa"), appear("wb", "wb2")]),
      ], { legacyStep: 52, source: `${L25} pp. 3, 5` }),

    S("c13-check", "check", "Check: does Rice apply?",
      st(text("k1", "(i) Is L(M) finite?", 500, 200, { w: 360 }), text("k2", "(ii) Does M have more than 10 states?", 500, 270, { w: 480 })),
      [R("Apply the two conditions of the theorem to each question.")],
      {
        legacyStep: 49,
        check: {
          prompt: "Rice's theorem shows which of these questions undecidable?",
          options: ["Only (i)", "Only (ii)", "Both (i) and (ii)", "Neither"],
          answer: 0,
          why: "(i) asks about L(M), the language M accepts, and some machines accept finite languages while others do not, so it is semantic and nontrivial: undecidable by Rice. (ii) asks about how M is written; counting the states always answers it, so Rice does not apply.",
          wrong: {
            "1": "(ii) is about the text of M, so Rice says nothing about it, and counting decides it.",
            "2": "(ii) is decidable by counting. Rice covers only questions about the language.",
            "3": "(i) is about the language and is true for some machines only, so Rice applies.",
          },
        },
      }),

    S("c13-exam", "exam", "Exam line: Rice and the compiler",
      st(text("e1", "1. semantic? (about L(M) or behaviour)", 500, 150, { w: 520 }), text("e2", "2. nontrivial? (some yes, some no)", 500, 220, { w: 520 }),
        text("e3", "3. both yes → undecidable by Rice", 500, 290, { w: 520 }), text("e4", "compilers: conservative, sound but incomplete", 500, 400, { w: 560, tone: "reason" })),
      [
        R("[[State Rice's theorem, apply the semantic and nontrivial checks to each property, then link it to compilers: dead code, null checks and optimization must be conservative.]]"),
        R("A compiler keeps code unless it is proved dead. It misses some optimizations but never breaks a correct program."),
      ], { legacyStep: 53, source: `${L25} pp. 2–6` }),
  ]);

// =====================================================================
// C14 · Recap and the exam card
// =====================================================================
C("c14", "Recap and the exam card",
  "Trace a TM line by line in her notation; define decidable vs recognizable; know the complement facts, the halting proof, reduction direction and Rice.",
  [
    S("c14-recap1", "recap", "Recap: the machine",
      st(code("r1", "tape · head · state register", 500, 110, { w: 560 }), code("r2", "δ(q, σ) = (p, b): write OR move", 500, 200, { w: 620 }),
        code("r3", "(q, ▷…[x]…)  ⊢M  next configuration", 500, 290, { w: 680 }), code("r4", "accept · reject · loop", 500, 380, { w: 460 })),
      [R("A Turing machine has a tape that stores every symbol, a head that scans one cell, and a state register. Each δ row writes a symbol or moves one cell, never both. A configuration records the state, the tape and the head position, and ⊢M joins one to the next. A run accepts, rejects or loops, and L(M) holds only the accepted strings.")],
      { legacyStep: 54 }),
    S("c14-recap2", "recap", "Recap: the limits",
      st(code("r1", "decidable ⊂ recognizable ⊂ all", 500, 110, { w: 600 }), code("r2", "L, L̄ recognizable ⇔ L decidable", 500, 200, { w: 620 }),
        code("r3", "HALT: RE, not recursive", 500, 290, { w: 460 }), code("r4", "known-hard ≤ new · Rice", 500, 380, { w: 460 })),
      [R("A decider halts on every input; a recognizer may run forever on non-members. Swapping a decider's answers decides the complement, and two recognizers run side by side make a decider. The diagonal argument kills any halting checker. Reductions carry impossibility from a known problem to a new one, and Rice covers every nontrivial question about what a machine accepts.")],
      { legacyStep: 54 }),
    S("c14-exam", "exam", "Exam card: a TM trace and the definitions",
      st(text("e1", "1. start: (s, ▷w), scanned symbol underlined", 500, 80, { w: 640 }), text("e2", "2. find δ(state, scanned symbol)", 500, 150, { w: 640, hidden: true }),
        text("e3", "3. symbol: write it, head stays · arrow: move", 500, 220, { w: 640, hidden: true }),
        text("e4", "4. one ⊢M line per step, rule on the right", 500, 290, { w: 640, hidden: true }),
        text("e5", "5. stop at a halting state: accept / reject", 500, 360, { w: 640, hidden: true }),
        text("e6", "6. repeating with no end: loops forever", 500, 430, { w: 640, hidden: true })),
      [
        R("[[Contest 2 gave this block 5 to 6 of 25 marks, all definitions. A longer trace question is possible: start with (s, ▷w).]]", [appear("e2")]),
        R("Each line: look up the row for the state and the scanned symbol. A symbol means write and stay; an arrow means move and leave the tape alone.", [appear("e3", "e4")]),
        R("End at a halting state with a verdict line, or write \"loops forever\" when configurations repeat. Then the definitions: decidable, recognizable, the complement facts, HALT, reduction direction, Rice.", [appear("e5", "e6")], "Har line: state, poora tape, underline."),
      ], { legacyStep: 55, source: `${C2A}; ${C2B}; block 08 notes, Exam recipe` }),
  ]);

// ---------- glossary ----------
const glossary = {
  "Turing machine": "A machine with an endless tape it can read, write and move along in both directions, one cell at a time. Written TM.",
  "tape": "The endless row of cells of a TM. It holds the input, the scratch work and the answer: every symbol the machine has.",
  "head": "The part of a TM that scans one cell. In one step it reads that cell and then writes on it or moves one cell left or right.",
  "state register": "Holds the TM's current state, one name such as q0. It stores no tape symbols.",
  "left-end marker": "The symbol ▷ in the first cell. On ▷ the head may only move right, and ▷ is never written.",
  "blank": "The symbol ⊔ for an empty cell. Every cell after the input starts blank.",
  "transition function": "The rule table δ. δ(q, σ) = (p, b): in state q scanning σ, go to state p and do b, where b is a symbol to write or ← / → to move.",
  "halting state": "A state with no rules out of it, such as h, y or n. Reaching one ends the run.",
  "quintuple": "The five-part definition M = (K, Σ, δ, s, H): states, tape symbols, rule table, start state, halting states.",
  "configuration": "A snapshot of one moment of a run: the current state, the whole tape and the head position, written (q1, ▷bb[a]bba).",
  "yields": "C₁ ⊢M C₂: configuration C₁ becomes C₂ in one step. ⊢M* means in zero or more steps.",
  "computation": "The chain of configurations C₀ ⊢M C₁ ⊢M … from the start configuration to a halting configuration.",
  "marker symbol": "An extra tape symbol, such as X or Y, that a TM writes to remember work already done.",
  "accepting state": "The halting state y (q_accept). A run that halts there accepts its input.",
  "rejecting state": "The halting state n (q_reject). A run that halts there rejects its input.",
  "loop": "A run loops when it never reaches a halting state. It gives no answer, not even no.",
  "L(M)": "The language of M: the set of strings M accepts. Rejected and looped strings are not in it.",
  "Chomsky hierarchy": "The four language levels: type 3 regular (DFA), type 2 context-free (PDA), type 1 context-sensitive (LBA), type 0 (TM).",
  "linear bounded automaton": "An LBA: a TM that may use only the cells its input fills. It recognizes the context-sensitive (type 1) languages.",
  "multi-tape TM": "A TM with several tapes, each with its own head. A one-tape TM simulates it in about t² steps, so it has the same power.",
  "nondeterministic TM": "A TM that may have several possible next moves and accepts if some choice accepts. Same power as a plain TM, but up to 2^O(t) times slower to simulate.",
  "Church–Turing thesis": "Anything an algorithm can compute, some Turing machine can compute. A thesis, not a theorem, because \"algorithm\" is informal.",
  "decider": "A TM that halts on every input, accepting members and rejecting the rest.",
  "decidable": "A language that has a decider. Also called recursive.",
  "recursive": "The older name for decidable: some TM halts on every input with the right answer.",
  "recognizer": "A TM that accepts every member of its language; on a non-member it may reject or loop.",
  "recognizable": "A language that has a recognizer. Also called recursively enumerable (RE).",
  "recursively enumerable": "RE: the older name for recognizable. Non-RE means no TM accepts exactly the language.",
  "undecidable": "Not decidable (not recursive). Covers RE-but-not-recursive languages such as HALT and non-RE ones such as Ld.",
  "complement": "L̄, every string that is not in L.",
  "halting problem": "Given a TM M and an input w, decide whether M halts on w. HALT = {(M, w) : M halts on w}: RE but undecidable.",
  "diagonal language": "Ld = {wᵢ : Mᵢ does not accept its own code wᵢ}. The flipped diagonal; no TM accepts it (non-RE).",
  "universal language": "Lu = {(M, w) : M accepts w}, accepted by the universal TM. RE but not recursive.",
  "reduction": "P₁ ≤ P₂: an always-halting converter turns each P₁ question into a P₂ question with the same yes/no answer.",
  "Rice's theorem": "Every nontrivial property of the language a TM accepts is undecidable.",
  "semantic property": "A property of L(M), what the machine accepts or does, not of how it is written. Opposite: syntactic.",
  "nontrivial": "True for some machines' languages and false for others.",
  "conservative": "Erring on the safe side when unsure: false alarms but never a missed error; sound but incomplete.",
  "intractable": "Has an exact algorithm, but one far too slow to use, like register allocation. Different from undecidable.",
};

const walk = {
  version: 2,
  title: "Turing machines and decidability",
  glossary,
  concepts,
};
writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 2) + "\n");
const n = concepts.reduce((a, c) => a + c.scenes.length, 0);
console.log(`wrote walk.json: ${concepts.length} concepts, ${n} scenes`);

