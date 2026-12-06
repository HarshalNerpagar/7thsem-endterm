// Generates walk.json for block 10, optimization, complexity and testing
// (walkthrough v2, research/walkthrough-v2/spec.md §7). The plan is walk-plan.md.
// Edit this file, then run:  node lessons/09-optimization/build_walk.mjs
// and check with:            node lessons/09-optimization/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Sizes follow web/lib/walk/model.ts elSize (code = 18 per character + 16, 48 tall).
//
// TAC listings: one `code` element per line, id `<prefix><n>`, text "(n) line". The verifier
// reads the visible rows at the start and at the end of a scene (sorted by y, then x), runs
// both with a small TAC interpreter, and requires the same result. A value that "flies" into a
// line is a `copy` of a hidden one-word element sitting on the source line's value.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// ---------- element helpers ----------
const E = (type) => (id, text, x, y, o = {}) => ({ id, type, text, x, y, ...o });
const code = E("code"), chip = E("chip"), box = E("box"), slot = E("slot"),
  label = E("label"), text = E("text");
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
const group = (ids, into) => ({ do: "group", ids: ids.flat(), into });
const fly = (id, to) => ({ do: "fly", id, to });
const trace = (...path) => ({ do: "trace", path: path.flat() });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const tone = (t, ...ids) => ({ do: "tone", ids: ids.flat(), tone: t });
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ---------- TAC listing ----------
// A listing keeps the current text of each row, so a value can fly onto the exact characters
// of an operand. Text is centred in its box: character k of an n-character text sits at
// x - 9n + 18k + 9.
class Listing {
  constructor(p, { x = 240, w = 420 } = {}) {
    this.p = p; this.x = x; this.w = w;
    this.els = []; this.extra = []; this.cur = {}; this.pos = {}; this.k = 0;
  }
  id(key) { return this.p + key; }
  ids(...keys) { return keys.flat().map((k) => this.p + k); }
  row(key, line, y, o = {}) {
    const n = o.num ?? key;
    const t = `(${n}) ${line}`;
    const x = o.x ?? this.x;
    this.els.push(code(this.p + key, t, x, y, { w: o.w ?? this.w, ...(o.hidden ? H : {}), ...(o.tone ? { tone: o.tone } : {}) }));
    this.cur[key] = t; this.pos[key] = [x, y];
    return this;
  }
  rows(lines, y0, pitch, o = {}) {
    lines.forEach((l, i) => this.row(String(i + 1), l, y0 + i * pitch, o));
    return this;
  }
  // centre x of `sub` in row `key`: searched after " = " (or after the "(n) " prefix)
  spanX(key, sub, occ = 0) {
    const T = this.cur[key];
    const eq = T.indexOf(" = ");
    let i = (eq >= 0 ? eq + 3 : T.indexOf(") ") + 2) - 1;
    for (let j = 0; j <= occ; j++) {
      i = T.indexOf(sub, i + 1);
      if (i < 0) throw new Error(`"${sub}" not found in "${T}"`);
    }
    return this.pos[key][0] - Array.from(T).length * 9 + 18 * i + 9 * Array.from(sub).length;
  }
  set(key, line) {
    const n = this.cur[key].match(/^\((.+?)\) /)[1];
    this.cur[key] = `(${n}) ${line}`;
    return set(this.p + key, this.cur[key]);
  }
  // the value `val` (right side of row `from`) flies onto `sub` in row `to`; row `to` then reads `line`
  carry(from, val, to, sub, line, occ = 0) {
    const src = `${this.p}v${this.k}`, as = `${this.p}c${this.k++}`;
    this.extra.push(code(src, val, this.spanX(from, val), this.pos[from][1], H));
    const at = [this.spanX(to, sub, occ), this.pos[to][1]];
    return [{ do: "copy", id: src, to: at, as }, this.set(to, line), hide(as)];
  }
  all() { return [...this.els, ...this.extra]; }
}

// A side column of short notes, one per row, set and shown as the passes run.
const notes = (p, keys, ys, x = 730, w = 300) => keys.map((k, i) => label(`${p}${k}`, "", x, ys[i], { w, tone: "reason", hidden: true }));
const note = (p, k, t) => [set(`${p}${k}`, t), appear(`${p}${k}`)];

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
// `stage` may be a function: it is called after the reveals, so listing carries can add their hidden sources.
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage: typeof stage === "function" ? stage() : stage, reveals, ...extra });

// ===================================================================== C1
const C1 = [];
{
  C1.push(S("c01-why", "why", "Correct, but doing extra work",
    st(label("src-lbl", "a C function (Compiler Notebook §5.11)", 260, 60, { tone: "muted" }),
      code("f1", "int f(int x) {", 260, 120, { w: 420 }),
      code("f2", "  a = 3 * 4;", 260, 175, { w: 420 }),
      code("f3", "  b = x * 8;", 260, 230, { w: 420 }),
      code("f4", "  unused = x * 100;", 260, 285, { w: 420 }),
      code("f5", "  return a + b; }", 260, 340, { w: 420 }),
      label("o0", "gcc -O0: 15 instructions", 740, 150, { tone: "trap", hidden: true }),
      label("o2", "gcc -O2: 2 instructions", 740, 290, { tone: "reason", hidden: true }),
      code("o2a", "lea eax, 12[0+rdi*8]", 740, 350, H),
      code("o2b", "ret", 740, 410, H)),
    [
      R("Here is a small C function from the Compiler Notebook. It works. But look closely: `3 * 4` gives the same answer on every call, and `unused` is never read by anything.", [mark("f2", "f4")]),
      R("The Notebook compiled it with gcc twice. With the setting `-O0`, gcc translates line by line: 15 machine instructions, including the useless multiply by 100.", [unmark("f2", "f4"), appear("o0")]),
      R("With `-O2`, gcc tidies the code first: just 2 instructions. ++Same answer for every x, far less work.++ This block is about that tidying step, and its limits.", [appear("o2", "o2a", "o2b")]),
    ], { legacyStep: 1, source: "The Compiler Notebook §5.11, “What a real compiler does”" }));

  C1.push(S("c01-picture", "picture", "Picture an essay editor",
    st(chip("e1", "two plus three", 260, 170), chip("e2", "five", 700, 170, H),
      chip("e3", "the same point, said twice", 260, 330), chip("e4", "said once", 700, 330, H),
      label("e5", "meaning must stay the same", 480, 470, { tone: "reason", hidden: true })),
    [
      R("Think of an editor improving your essay. She replaces 'two plus three' with 'five'. She cuts a point you made twice. The essay gets shorter and easier to read.", [appear("e2"), arrow("e1", "e2"), appear("e4"), arrow("e3", "e4")]),
      R("But one rule never changes: ++the essay must still say exactly what you meant++. If she changes your meaning, she has not improved the essay. She has broken it.", [appear("e5")], "Chhota karo, par matlab mat badlo."),
    ], { legacyStep: 2, source: "Analogy from subjects/compiler-design/notes/10-optimization.md, Big picture" }));

  const A = new Listing("ca", { x: 200, w: 300 }).rows(["a = 5", "b = a * 2", "return b"], 150, 70);
  C1.push(S("c01-build", "build", "Check every rewrite with a hand run",
    st(label("ca-h", "original", 200, 80, { tone: "muted" }), A.all(),
      chip("ca-res", "returns 10", 200, 400, H),
      label("cg-h", "rewrite 1", 540, 80, { tone: "muted", hidden: true }),
      code("cg3", "(3) return 10", 540, 150, { w: 260, hidden: true }), chip("cg-res", "10 ✓", 540, 400, { hidden: true, tone: "reason" }),
      label("cb-h", "rewrite 2", 840, 80, { tone: "muted", hidden: true }),
      code("cb3", "(3) return 5", 840, 150, { w: 260, hidden: true }), chip("cb-res", "5 ✗", 840, 400, { hidden: true, tone: "trap" })),
    [
      R("Take this three-line block. Run it by hand first: a is 5, b is 5 × 2 = 10, so it returns 10. Write that number down. Every rewrite must give it again.", [trace(A.ids("1", "2", "3")), appear("ca-res")]),
      R("A shorter version is just `return 10`. Run it: 10. ++Same answer, two fewer lines++, so this rewrite is allowed.", [appear("cg-h", "cg3"), appear("cg-res")]),
      R("Now a careless rewrite: `return 5`. Run it: 5. It is even shorter, but !!the answer changed!!. That is a bug, not an improvement.", [appear("cb-h", "cb3"), appear("cb-res")]),
    ], { legacyStep: 3, source: "New example in the style of The Compiler Notebook §5.11" }));

  C1.push(S("c01-name", "name", "Name it: optimization",
    st(box("pp1", "TAC", 90, 300, { w: 130 }), box("pp2", "tidy the TAC", 270, 300, { w: 190 }),
      box("pp3", "code gen", 470, 300, { w: 160 }), box("pp4", "tidy machine code", 690, 300, { w: 230 }),
      box("pp5", "assembler", 900, 300, { w: 150 }),
      label("pp-a", "same rewrites help on any processor", 270, 400, { tone: "reason", hidden: true, w: 380 }),
      label("pp-b", "met near the end of this block", 690, 200, { tone: "muted", hidden: true })),
    [
      R("Rewriting code so it runs faster or uses less space, while computing exactly the same result, is called **optimization**. The part of the compiler that does it is the optimizer.", [arrow("pp1", "pp2"), arrow("pp2", "pp3"), arrow("pp3", "pp4"), arrow("pp4", "pp5")]),
      R("Most of it works on three-address code, before any processor is chosen. That is **machine-independent optimization**: the same rewrites help on any processor.", [mark("pp2"), appear("pp-a")]),
      R("Later, after code generation, a second tidy-up works on the real machine instructions. You will meet it near the end of this block.", [unmark("pp2"), mark("pp4"), appear("pp-b")]),
    ], { legacyStep: 1, source: "Lecture 25 p. 6 (the pipeline); Notebook §5.11 (“faster code with the same meaning”)" }));

  const W = new Listing("cw", { x: 220, w: 300 }).rows(["x = 3", "print x", "return x"], 160, 70);
  C1.push(S("c01-watch", "watchout", "Watch out: faster is not enough",
    st(label("cw-h", "original: prints 3, returns 3", 220, 80, { tone: "muted" }), W.all(),
      label("cw2-h", "rewrite: returns 3, prints nothing", 720, 80, { tone: "muted", hidden: true }),
      code("cwb1", "(3) return 3", 720, 160, { w: 260, hidden: true }),
      chip("cw-x", "print is gone ✗", 720, 300, { tone: "trap", hidden: true })),
    [
      R("A rewrite may not change anything the program shows the world. That means the value it returns, and also everything it prints.", [mark(W.id("2"))]),
      R("This block prints 3, then returns 3. A rewrite to just `return 3` returns the same value. But !!the print is gone!!, so the user sees nothing. That is a bug.", [appear("cw2-h", "cwb1"), appear("cw-x")]),
      R("++The result is everything someone outside can see: printed output and returned value.++ A rewrite is safe only when all of it stays the same.", []),
    ], { legacyStep: 2, source: "New example; rule from Notebook §5.11 (“an optimisation that changes behaviour is simply a bug”)" }));

  const K = new Listing("ck", { x: 300, w: 300 }).rows(["x = 2 + 3", "return x"], 220, 80);
  C1.push(S("c01-check", "check", "Check: which rewrite is allowed?",
    st(label("ck-h", "original", 300, 140, { tone: "muted" }), K.all()),
    [R("Run the original by hand first. Then run each choice and compare.")],
    {
      legacyStep: 4,
      check: {
        prompt: "Which rewrite of this block is allowed?",
        options: ["`return 5`", "`return 23`", "`x = 5` with the return line deleted", "`return x` with line (1) deleted"],
        answer: 0,
        why: "Hand-run the original: x = 2 + 3 = 5, and it returns 5. `return 5` also returns 5, so it is allowed. `return 23` glues the digits together. Deleting the return line changes what the block gives back. Deleting line (1) leaves x with no value, so the return gives the wrong answer.",
        wrong: { 1: "Run it: it returns 23, but the original returns 2 + 3 = 5.", 2: "Without the return line the block gives nothing back, but the original returns 5.", 3: "With line (1) gone, x was never set, so `return x` cannot give 5." },
      },
    }));

  C1.push(S("c01-exam", "exam", "Exam line: what optimization means",
    st(code("d1", "same result, faster or smaller", 500, 200),
      label("d2", "a behaviour change is a bug", 500, 290, { tone: "trap", hidden: true }),
      label("d3", "TAC → tidy → code gen → tidy machine code → assembler", 500, 380, { hidden: true, w: 560 })),
    [
      R("[[Define optimization: rewriting code so it runs faster or uses less space while computing exactly the same result.]] Write the words 'same result'. The marks rest on them."),
      R("Add one more line: a change that alters the output is a bug, not an optimization. If asked where it happens, draw the pipeline with both tidy-up stages.", [appear("d2", "d3")]),
    ], { legacyStep: 4, source: "Notebook §5.11; Lecture 25 p. 6" }));
}
C("c01", "Same result, less work",
  "Define optimization: faster or smaller code that computes exactly the same result; a behaviour change is a bug.", C1);

// ===================================================================== C2 (recap of block 07)
const LOOP = ["i = 0", "s = 0", "L1: if i >= n goto L2", "x = y + z", "t1 = 4 * i", "t2 = x + t1", "s = s + t2", "i = i + 1", "goto L1", "L2: return s"];
const C2 = [];
{
  const ly = (i) => 48 + i * 56; // row y for LOOP line i (0-based)
  const L0 = new Listing("la", { x: 250, w: 470 }).rows(LOOP, 48, 56);
  C2.push(S("c02-why", "why", "Jumps break the code into runs",
    st(L0.all(),
      label("la-j3", "may jump to (10)", 620, ly(2), { tone: "look", hidden: true }),
      label("la-j9", "jumps back to (3)", 620, ly(8), { tone: "look", hidden: true })),
    [
      R("Here is a short program in three-address code. It goes round n times; i counts the trips. To tidy it safely, the compiler must know which lines always run together.", []),
      R("Lines (3) and (9) are jumps. Line (9) always jumps back to (3), and line (3) may jump down to (10). So the lines do not simply run top to bottom.", [tone("look", L0.ids("3", "9")), appear("la-j3", "la-j9")]),
      R("So the first step is to cut the code into straight runs. ++Inside a run, if the first line runs, every line after it runs, in order.++", [tone("ink", L0.ids("3", "9"))]),
    ], { legacyStep: 1, source: "LOOP is a new example; block 07 (Lecture 23 pp. 1–4) taught the method" }));

  const L1 = new Listing("lb", { x: 250, w: 470 }).rows(LOOP, 48, 56);
  C2.push(S("c02-build1", "build", "Find the first line of each run",
    st(L1.all(),
      label("lb-r1", "rule 1: the first line", 640, ly(0), { tone: "reason", hidden: true }),
      label("lb-r3", "rule 2: target of (9)", 640, ly(2), { tone: "reason", hidden: true }),
      label("lb-r4", "rule 3: right after (3)", 640, ly(3), { tone: "reason", hidden: true }),
      label("lb-r10", "rule 2: target of (3)", 640, ly(9), { tone: "reason", hidden: true })),
    [
      R("Block 07 gave three rules for where a run starts. Rule 1: the very first line, (1), always starts a run.", [tone("look", L1.id("1")), appear("lb-r1")]),
      R("Rule 2: every line a jump can land on. `goto L1` lands on (3), and the `if` in (3) can land on (10).", [tone("look", L1.ids("3", "10")), appear("lb-r3", "lb-r10")]),
      R("Rule 3: the line right after a jump. (4) comes right after the `if`, and (10) right after the `goto`. So runs start at (1), (3), (4) and (10).", [tone("look", L1.id("4")), appear("lb-r4"), set("lb-r10", "rule 2 and rule 3")]),
    ], { legacyStep: 1, source: "Lecture 23 p. 1 (the three rules)" }));

  const L2 = new Listing("lc", { x: 250, w: 470 }).rows(LOOP, 48, 56);
  const leadTone = (L) => L.els.forEach((e) => { if (["1", "3", "4", "10"].includes(e.id.slice(L.p.length))) e.tone = "look"; });
  leadTone(L2);
  C2.push(S("c02-build2", "build", "Cut the runs and draw the arrows",
    st(L2.all(),
      box("B1", "B1: (1)–(2)", 800, 70, H), box("B2", "B2: (3)", 800, 200, H),
      box("B3", "B3: (4)–(9)", 720, 350, H), box("B4", "B4: (10)", 920, 350, H),
      label("Bback", "goto L1", 600, 262, { hidden: true })),
    [
      R("Each run goes from one starting line down to just before the next. B1 is (1)–(2), B2 is (3) alone, B3 is (4)–(9), and B4 is (10).", [appear("B1", "B2", "B3", "B4")]),
      R("Now draw an arrow wherever control can pass. B1 falls into B2. From B2, the test either falls into B3 or jumps to B4.", [arrow("B1", "B2"), arrow("B2", "B3"), arrow("B2", "B4")]),
      R("B3 ends with `goto L1`, so an arrow goes back up to B2. ++That back arrow means B2 and B3 can repeat many times.++", [appear("Bback"), arrow("B3", "Bback"), arrow("Bback", "B2")]),
    ], { legacyStep: 1, source: "Lecture 23 pp. 2–3 (blocks and edges)" }));

  const flowStage = () => st(
    box("B1", "B1: (1)–(2)", 800, 70), box("B2", "B2: (3)", 800, 200),
    box("B3", "B3: (4)–(9)", 720, 350), box("B4", "B4: (10)", 920, 350),
    label("Bback", "goto L1", 600, 262),
    label("n1", "", 300, 150, { w: 460, hidden: true }), label("n2", "", 300, 250, { w: 460, hidden: true }),
    label("n3", "", 300, 450, { w: 460, hidden: true }), label("n4", "", 300, 520, { w: 460, hidden: true }));
  C2.push(S("c02-name1", "name", "Name it: leader, basic block, flow graph, loop",
    flowStage(),
    [
      R("A recap from block 07. A line where a run starts is a **leader**. A run from a leader down to just before the next leader is a **basic block**.", [arrow("B1", "B2"), arrow("B2", "B3"), arrow("B2", "B4"), arrow("B3", "Bback"), arrow("Bback", "B2"), set("n1", "leader: where a run starts"), appear("n1")]),
      R("The picture of blocks joined by arrows is the **flow graph**.", [set("n2", "flow graph: blocks + arrows"), appear("n2")]),
      R("A set of blocks that control can go round again and again, like B2 and B3, is a **loop**.", [mark("B2", "B3"), set("n3", "loop: B2 → B3 → B2"), appear("n3")]),
    ], { legacyStep: 1, source: "Lecture 23 pp. 1–4" }));

  C2.push(S("c02-name2", "name", "Name it: local and global",
    flowStage(),
    [
      R("A rewrite that looks inside one basic block only is a **local optimization**. Inside a block, nothing can jump in halfway, so every line runs in order.", [arrow("B1", "B2"), arrow("B2", "B3"), arrow("B2", "B4"), arrow("B3", "Bback"), arrow("Bback", "B2"), mark("B3"), set("n1", "local: inside one block"), appear("n1")]),
      R("A rewrite that follows the arrows between blocks is a **global optimization**. ++It must think about every path that can reach a line.++", [unmark("B3"), mark("B2", "B4"), set("n2", "global: across the arrows"), appear("n2")], "Local = ek block, global = poora graph."),
    ], { legacyStep: 1, source: "Notebook §5.11; block 07 notes (flow graph)" }));

  const KL = new Listing("kl", { x: 330, w: 470 }).rows(["x = 0", "L1: if x > 5 goto L2", "x = x + 1", "goto L1", "L2: y = x * 2", "return y"], 110, 70);
  C2.push(S("c02-check", "check", "Check: find the leaders",
    st(KL.all()),
    [R("A fresh listing. Test every line against the three rules, then list the leaders.")],
    {
      legacyStep: 1,
      check: {
        prompt: "Which lines of this listing are leaders?",
        options: ["(1), (2), (3) and (5)", "(1), (2) and (5)", "(1), (4) and (5)", "(1), (3), (5) and (6)"],
        answer: 0,
        why: "Rule 1: (1) is the first line. Rule 2: `goto L1` lands on (2), and the `if` can land on (5). Rule 3: (3) comes right after the `if`, and (5) right after the `goto`. So the leaders are (1), (2), (3) and (5), and the blocks are (1), (2), (3)–(4) and (5)–(6).",
        wrong: {
          1: "Rule 3 is missing: (3) comes right after the `if`, which is a jump, so (3) starts a run too.",
          2: "(4) is the `goto` itself, so it ends a run. And (2) is where `goto L1` lands, so it is a leader.",
          3: "(6) comes after an ordinary line, so it is not a leader. And (2) is where `goto L1` lands.",
        },
      },
    }));

  C2.push(S("c02-exam", "exam", "Exam line: leaders",
    st(code("x1", "1. the first line", 500, 170), code("x2", "2. every jump target", 500, 250), code("x3", "3. the line right after a jump", 500, 330),
      label("x4", "not a leader: the line just before a goto", 500, 420, { tone: "trap", hidden: true })),
    [
      R("[[Leaders: the first line, every jump target, and every line right after a jump. A block runs from a leader down to just before the next one.]]"),
      R("The Notebook's practice asks which line is NOT a leader. The trap answer is the line just before a goto: it ends a block, it does not start one.", [appear("x4")]),
    ], { legacyStep: 1, source: "Notebook §5.14 Question 2; Lecture 23 p. 1" }));
}
C("c02", "Where the optimizer looks",
  "Leaders are the first line, jump targets and lines after jumps; local optimization stays inside one basic block, global follows the flow graph.", C2);

// ===================================================================== C3
const C3 = [];
{
  C3.push(S("c03-why", "why", "Some work can be done before the program runs",
    st(code("w1", "(1) x = 3 * 4", 500, 200, { w: 300 }),
      label("w2", "every run: multiply 3 by 4 again", 500, 290, { tone: "trap", hidden: true }),
      label("w3", "compiler: work it out once, now", 500, 360, { tone: "reason", hidden: true })),
    [
      R("Look at `x = 3 * 4`. Every time the program runs, the processor multiplies 3 by 4 again. The answer is always 12.", [mark("w1"), appear("w2")]),
      R("But the compiler can see both numbers while it translates. ++So it can work out the answer once, while compiling, and write the answer into the code.++ The program never multiplies at all.", [appear("w3")]),
    ], { legacyStep: 5, source: "Notebook §5.11 (x = 3 * 4 → x = 12)" }));

  C3.push(S("c03-picture", "picture", "Picture a price written on the box",
    st(chip("s1", "3 packets × ₹4", 300, 250), chip("s2", "₹12", 700, 250, H),
      label("s3", "worked out once, used by every customer", 500, 360, { tone: "reason", hidden: true })),
    [
      R("A shop sells a bundle of 3 packets at ₹4 each. The shopkeeper could multiply 3 × 4 for every customer who buys one.", []),
      R("Instead she works it out once and writes ₹12 on the bundle. Every customer pays the same, and nobody multiplies at the counter.", [appear("s2"), arrow("s1", "s2"), appear("s3")], "Ek baar hisaab, har baar fayda."),
    ], { legacyStep: 5, source: "New analogy" }));

  const F = new Listing("fa", { x: 230, w: 330 }).rows(["x = 3 * 4", "y = n + 0", "z = y * 1", "w = z - z", "r = x + w", "return r"], 90, 70);
  const fN = notes("fn", ["1", "2", "3", "4"], [90, 160, 230, 300], 700, 320);
  C3.push(S("c03-build1", "build", "Do the sum now; drop the do-nothing parts",
    st(F.all(), fN),
    [
      R("`3 * 4` has only numbers in it. Do the multiply now: line (1) becomes `x = 12`.", [tone("look", F.id("1")), note("fn", "1", "3 × 4 = 12, worked out now"), F.set("1", "x = 12")]),
      R("Adding 0 changes nothing, so `y = n + 0` becomes `y = n`. Multiplying by 1 changes nothing, so `z = y * 1` becomes `z = y`.", [tone("ink", F.id("1")), tone("look", F.ids("2", "3")), note("fn", "2", "+ 0 does nothing"), F.set("2", "y = n"), note("fn", "3", "× 1 does nothing"), F.set("3", "z = y")]),
      R("Anything minus itself is 0. So `w = z - z` becomes `w = 0`. ++Each rewrite gives the same value for every possible n.++", [tone("ink", F.ids("2", "3")), tone("look", F.id("4")), note("fn", "4", "z − z is always 0"), F.set("4", "w = 0")]),
    ], { legacyStep: 5, source: "Notebook §5.11 table (folding; x + 0, x * 1, x − x)" }));

  const G = new Listing("ga", { x: 230, w: 330 }).rows(["a = n * 8", "b = n * 2", "c = a + b", "return c"], 120, 80);
  C3.push(S("c03-build2", "build", "Swap a costly operation for a cheap one",
    st(G.all(),
      chip("gd0", "5", 560, 420, H), chip("gd1", "10", 680, 420, H), chip("gd2", "20", 800, 420, H), chip("gd3", "40", 920, 420, H),
      label("gd-l", "shift left 1 place = double", 740, 340, { tone: "reason", hidden: true })),
    [
      R("Multiplying is one of the slower jobs for a processor. Shifting the binary digits of a number one place left is fast, and it doubles the number.", [appear("gd-l", "gd0")]),
      R("Shift 3 places and you double three times: 5 → 10 → 20 → 40, which is 5 × 8. So `a = n * 8` becomes `a = n << 3`, where `<<` means shift left.", [appear("gd1"), arrow("gd0", "gd1"), appear("gd2"), arrow("gd1", "gd2"), appear("gd3"), arrow("gd2", "gd3"), tone("look", G.id("1")), G.set("1", "a = n << 3")]),
      R("Times 2 can also become an addition: `b = n * 2` becomes `b = n + n`. ++Both lines give the same value as before, by a cheaper route.++", [tone("ink", G.id("1")), tone("look", G.id("2")), G.set("2", "b = n + n")]),
    ], { legacyStep: 25, source: "Notebook §5.11 (x * 8 → x << 3, x * 2 → x + x); Lecture 26 p. 3 (multiply by 2ⁿ = shift left by n)" }));

  C3.push(S("c03-name", "name", "Name it: folding, simplification, strength reduction",
    st(code("m1", "x = 3 * 4  →  x = 12", 500, 170), code("m2", "y = n + 0  →  y = n", 500, 270), code("m3", "a = n * 8  →  a = n << 3", 500, 370),
      label("m1l", "", 500, 222, { w: 420, hidden: true, tone: "reason" }), label("m2l", "", 500, 322, { w: 420, hidden: true, tone: "reason" }), label("m3l", "", 500, 422, { w: 420, hidden: true, tone: "reason" })),
    [
      R("Doing arithmetic on known numbers while compiling is **constant folding**. Removing operations that change nothing, like `+ 0`, `* 1` and subtracting a value from itself, is **algebraic simplification**.", [set("m1l", "constant folding"), appear("m1l"), set("m2l", "algebraic simplification"), appear("m2l")]),
      R("Replacing an expensive operation with a cheaper one that gives the same value is **strength reduction**. `<<` means shift left: `n << 3` is n × 2³ = n × 8.", [set("m3l", "strength reduction"), appear("m3l")]),
    ], { legacyStep: 29, source: "Notebook §5.11; glossary (“Strength reduction”)" }));

  C3.push(S("c03-watch", "watchout", "Watch out: two rewrites that change the answer",
    st(code("t1", "x = 1 / 0", 260, 170), label("t1l", "leave it: the error belongs to run time", 260, 230, { tone: "trap", hidden: true }),
      code("t2", "-7 / 4 = -1", 260, 360), code("t3", "-7 >> 2 = -2", 700, 360, H),
      label("t3l", "only safe when the value cannot be negative", 500, 450, { tone: "reason", hidden: true })),
    [
      R("Never fold `1 / 0`. Dividing by zero is an error, and !!the error must happen when the program runs!!, exactly as written. Leave that line alone.", [mark("t1"), appear("t1l")]),
      R("Dividing by 4 looks like shifting right by 2, and for 0 or more it is. But in C, −7 / 4 is −1, while −7 >> 2 is −2. So ++this swap is safe only when the number cannot be negative++.", [unmark("t1"), appear("t3"), appear("t3l")]),
    ], { legacyStep: 29, source: "Notes, Traps (1/0; x / 4 → x >> 2 needs unsigned or non-negative x)" }));

  C3.push(S("c03-check", "check", "Check: a cheaper multiply",
    st(code("k1", "a = x * 16", 500, 250)),
    [R("Use what you just saw about shifting left and doubling.")],
    {
      legacyStep: 29,
      check: {
        prompt: "Strength reduction rewrites `a = x * 16` as which line?",
        options: ["`a = x << 4`", "`a = x << 16`", "`a = x >> 4`", "`a = x + 16`"],
        answer: 0,
        why: "16 = 2 × 2 × 2 × 2 = 2⁴, so multiplying by 16 is four doublings: shift left by 4. `x << 16` doubles sixteen times, which is x × 65536. `x >> 4` shifts right, so it divides. `x + 16` adds 16 instead of multiplying.",
        wrong: { 1: "That doubles 16 times: x × 65536, not x × 16.", 2: "A right shift divides by 16; it does not multiply.", 3: "Adding 16 is not multiplying by 16; try x = 2." },
      },
    }));

  C3.push(S("c03-exam", "exam", "Exam line: name each rewrite",
    st(code("e1", "3 * 4 → 12", 250, 200), code("e2", "x + 0 → x", 500, 200), code("e3", "x * 8 → x << 3", 790, 200),
      label("e1l", "constant folding", 250, 260), label("e2l", "algebraic simplification", 500, 260), label("e3l", "strength reduction", 790, 260)),
    [
      R("[[Name the rewrite beside each change: 3 * 4 → 12 is constant folding, x + 0 → x is algebraic simplification, x * 8 → x << 3 is strength reduction.]] A one-mark question may give one line and ask its name."),
      R("Folding needs every operand to be a known number. Strength reduction keeps exactly the same value but reaches it with a cheaper operation."),
    ], { legacyStep: 29, source: "Notes, How it is asked (predicted MCQ)" }));
}
C("c03", "One line at a time",
  "Constant folding computes known arithmetic while compiling, algebraic simplification drops +0 and *1, and strength reduction swaps x*8 for x<<3.", C3);

// ===================================================================== C4
const CHAIN = ["a = 5", "b = a * 2", "c = b + 0", "d = c * 1", "e = d - a", "return e"];
const CY = (i) => 80 + i * 72;
const C4 = [];
{
  C4.push(S("c04-why", "why", "A name hides a known value",
    st(code("pw1", "(1) a = 5", 500, 200, { w: 300 }), code("pw2", "(2) b = a * 2", 500, 280, { w: 300 }),
      label("pw3", "a is a name, not a number", 500, 350, { tone: "trap", hidden: true })),
    [
      R("Folding needs numbers on both sides. In `b = a * 2`, the left side of the multiply is the name `a`, so folding cannot touch it.", [mark("pw2"), appear("pw3")]),
      R("But look one line up: `a = 5`, and nothing changes a in between. ++So at line (2), a surely holds 5.++ The compiler can use that fact.", [unmark("pw2"), mark("pw1")]),
    ], { legacyStep: 6, source: "Notebook §5.11 (a = 5; b = a * 2)" }));

  C4.push(S("c04-picture", "picture", "Picture a friend's locker number",
    st(chip("pl1", "my locker is 42", 280, 220), chip("pl2", "meet at the locker I told you", 600, 330), chip("pl3", "meet at locker 42", 600, 450, H)),
    [
      R("Your friend says: 'My locker is 42.' Later: 'Meet me at the locker I told you about.'", [arrow("pl1", "pl2")]),
      R("You don't remember the whole sentence. You just think 'locker 42'. ++Same meaning, with the number written in place of the reference.++", [appear("pl3"), arrow("pl2", "pl3")], "Naam ki jagah seedha value."),
    ], { legacyStep: 6, source: "New analogy (notes: “the number I just mentioned”)" }));

  const P = new Listing("pa", { x: 240, w: 330 }).rows(["a = 5", "b = a * 2", "return b"], 160, 90);
  const pN = notes("pn", ["2"], [250], 700, 300);
  const pr = [
    R("Line (1) puts 5 into a. No line between (1) and (2) changes a, so the 5 can travel down to where a is read.", [tone("look", P.id("1"))]),
    R("Write 5 where `a` was. Line (2) now reads `b = 5 * 2`.", [P.carry("1", "5", "2", "a", "b = 5 * 2")]),
    R("Now both sides of the multiply are numbers, so fold it: `b = 10`. ++One rewrite made the next one possible.++", [tone("ink", P.id("1")), tone("look", P.id("2")), note("pn", "2", "fold: 5 × 2 = 10"), P.set("2", "b = 10")]),
  ];
  C4.push(S("c04-build1", "build", "Carry the value, then fold", st(P.all(), pN), pr,
    { legacyStep: 6, source: "Notebook §5.11 (constant propagation row)" }));

  const Q = new Listing("qa", { x: 230, w: 330 }).rows(CHAIN, 80, 72);
  // qn0 sits below the listing (the hand-run result); qn2, qn3 beside rows 3 and 4
  const qN = [label("qn0", "", 500, 540, { w: 520, tone: "reason", hidden: true }), ...notes("qn", ["2", "3"], [CY(2), CY(3)], 700, 320)];
  const qr = [
    R("Here is a longer block from the Compiler Notebook. Hand-run it first: a = 5, b = 10, c = 10, d = 10, e = 10 − 5 = 5. It returns 5. Every rewrite must keep that.", [trace(Q.ids("1", "2", "3", "4", "5", "6")), note("qn", "0", "hand run: returns 5")]),
    R("Pass 1. Carry `a = 5` into the two lines that read a: line (2) and line (5).", [tone("look", Q.id("1")), Q.carry("1", "5", "2", "a", "b = 5 * 2"), Q.carry("1", "5", "5", "a", "e = d - 5")]),
    R("Fold line (2): `5 * 2` is 10. Drop the do-nothing parts: `c = b + 0` becomes `c = b`, and `d = c * 1` becomes `d = c`.", [tone("ink", Q.id("1")), Q.set("2", "b = 10"), note("qn", "2", "+ 0 dropped"), Q.set("3", "c = b"), note("qn", "3", "× 1 dropped"), Q.set("4", "d = c")]),
  ];
  C4.push(S("c04-build2", "build", "The Notebook's chain, pass 1", st(Q.all(), qN), qr,
    { legacyStep: 7, source: "Notebook §5.11, worked example on one basic block, steps 0–1" }));

  const Q2 = new Listing("qb", { x: 230, w: 330 }).rows(["a = 5", "b = 10", "c = b", "d = c", "e = d - 5", "return e"], 80, 72);
  const q2N = notes("qm", ["0"], [540], 500, 520);
  const q2r = [
    R("Pass 2. Now `b = 10`, so carry 10 into line (3): `c = 10`. Then c holds 10, so carry it into line (4): `d = 10`.", [Q2.carry("2", "10", "3", "b", "c = 10"), Q2.carry("3", "10", "4", "c", "d = 10")]),
    R("Carry d into line (5): `e = 10 - 5`. Fold it: `e = 5`.", [Q2.carry("4", "10", "5", "d", "e = 10 - 5"), Q2.set("5", "e = 5")]),
    R("Finally carry e into the return: `return 5`. Try one more pass: nothing changes. ++The block returns 5, the same as the hand run.++", [Q2.carry("5", "5", "6", "e", "return 5"), note("qm", "0", "returns 5, same as the hand run ✓")]),
  ];
  C4.push(S("c04-build3", "build", "Pass 2: keep carrying until nothing changes", st(Q2.all(), q2N), q2r,
    { legacyStep: 10, source: "Notebook §5.11, worked example, step 2" }));

  C4.push(S("c04-name", "name", "Name it: constant and copy propagation",
    st(code("n1", "a = 5 ; b = a * 2  →  b = 5 * 2", 500, 200), code("n2", "c = b ; d = c  →  d = b", 500, 320),
      label("n1l", "", 500, 255, { w: 420, hidden: true, tone: "reason" }), label("n2l", "", 500, 375, { w: 420, hidden: true, tone: "reason" })),
    [
      R("Replacing a name by the number it surely holds is **constant propagation**. That is what carried the 5 and the 10 down the chain.", [set("n1l", "constant propagation"), appear("n1l")]),
      R("When a line is a plain copy like `c = b`, using b wherever c is read is **copy propagation**. ++Propagate, fold, and repeat until a whole pass changes nothing.++", [set("n2l", "copy propagation"), appear("n2l")]),
    ], { legacyStep: 11, source: "Notebook §5.11 table (constant and copy propagation)" }));

  const V = new Listing("va", { x: 230, w: 330 }).rows(["a = 5", "a = a + 1", "b = a * 2", "return b"], 120, 80);
  C4.push(S("c04-watch", "watchout", "Watch out: a value that changes on the way",
    st(V.all(),
      code("vbad", "(3) b = 5 * 2", 720, 280, { w: 300, tone: "trap", hidden: true }), label("vbadl", "returns 10 ✗", 720, 340, { tone: "trap", hidden: true }),
      code("vok", "(2) a = 6", 720, 440, { w: 300, tone: "reason", hidden: true }), label("vokl", "then b = 6 * 2 = 12 ✓", 720, 500, { tone: "reason", hidden: true })),
    [
      R("Here `a = 5`, but line (2) changes a before line (3) reads it.", [tone("look", V.id("2"))]),
      R("Carrying the 5 into line (3) would give `b = 5 * 2`, so the block returns 10. !!The real answer is 12!!, because a is 6 by then.", [appear("vbad", "vbadl")]),
      R("++A value may travel only if nothing changes that name on the way.++ Here you may carry the 5 into line (2) itself and fold it: `a = 6`. Then carry the 6.", [appear("vok", "vokl")]),
    ], { legacyStep: 11, source: "Notes, Traps (propagating past a reassignment)" }));

  C4.push(S("c04-check", "check", "Check: propagate and fold",
    st(code("k1", "(1) x = 7", 500, 170, { w: 300 }), code("k2", "(2) y = x", 500, 250, { w: 300 }), code("k3", "(3) z = y + 1", 500, 330, { w: 300 })),
    [R("Carry each value down one line at a time, then fold.")],
    {
      legacyStep: 12,
      check: {
        prompt: "After propagating and folding, what does line (3) become?",
        options: ["`z = 8`", "`z = y + 1`", "`z = 7 + 1 + 1`", "`z = 71`"],
        answer: 0,
        why: "Line (2) is a copy, so y holds what x holds: 7. Carry 7 into line (3) to get `z = 7 + 1`, then fold to `z = 8`. Nothing changes x or y on the way, so the carry is safe.",
        wrong: { 1: "That is the line before any rewrite. y surely holds 7, so it can be carried in.", 2: "Only one + 1 is in line (3). Carrying y gives 7 + 1.", 3: "7 + 1 is addition, not gluing digits: 8." },
      },
    }));

  C4.push(S("c04-exam", "exam", "Exam line: show each pass",
    st(code("x1", "pass | change", 500, 160),
      code("x2", "1 propagate | b = 5 * 2", 500, 240), code("x3", "2 fold | b = 10", 500, 320), code("x4", "... | until no change", 500, 400)),
    [
      R("[[Show each pass on its own line: propagate a known value, fold, and repeat until a pass changes nothing. Name the step beside each change.]] A table with Pass and Change columns makes the marks easy to give."),
      R("Then check the final code against a hand run of the original block."),
    ], { legacyStep: 12, source: "Notes, Exam recipe A" }));
}
C("c04", "Pass values along",
  "Constant propagation writes a known value in place of a name; copy propagation does it for plain copies; repeat with folding until nothing changes.", C4);

// ===================================================================== C5
const C5 = [];
{
  const D = new Listing("da", { x: 260, w: 330 }).rows(["a = 5", "b = 10", "c = 10", "d = 10", "e = 5", "return 5"], 80, 72);
  C5.push(S("c05-why", "why", "Lines that still run, for nothing",
    st(D.all(), label("dq", "who reads a, b, c, d or e now?", 720, 300, { tone: "look", hidden: true })),
    [
      R("After the passes, the chain returns 5 directly. Yet lines (1) to (5) still run every time, filling a, b, c, d and e.", [mark(D.id("6"))]),
      R("Which line reads any of those names now? None of them. ++A value nobody reads is wasted work.++ And some code can never run at all. Both kinds can go.", [unmark(D.id("6")), appear("dq")]),
    ], { legacyStep: 13, source: "Notebook §5.11, worked example, step 3" }));

  const D1 = new Listing("db", { x: 260, w: 330 }).rows(["a = 5", "b = 10", "c = 10", "d = 10", "e = 5", "return 5"], 80, 72);
  C5.push(S("c05-build1", "build", "Delete values nobody reads",
    st(D1.all(), label("dbn", "", 720, 300, { tone: "reason", hidden: true, w: 300 })),
    [
      R("Work from the bottom up. `return 5` reads no name at all, so nothing below line (5) needs e.", [tone("look", D1.id("6"))]),
      R("So e, set in line (5), is never read. Delete line (5). Now nothing left reads d either, so delete line (4).", [tone("trap", D1.id("5")), hide(D1.id("5")), tone("trap", D1.id("4")), hide(D1.id("4"))]),
      R("The same goes for c, b and a: delete lines (3), (2) and (1). One line is left, `return 5`. ++Same result, one line instead of six.++", [tone("trap", D1.ids("3", "2", "1")), hide(D1.ids("3", "2", "1")), set("dbn", "6 lines → 1, still returns 5"), appear("dbn")]),
    ], { legacyStep: 16, source: "Notebook §5.11, worked example, step 3" }));

  const U = new Listing("ua", { x: 240, w: 380 }).rows(["x = n + 1", "if 0 goto L1", "goto L2", "x = 1", "L2: print x", "return x", "L1: print 0", "return 0"], 60, 66);
  C5.push(S("c05-build2", "build", "Delete lines that can never run",
    st(U.all(), label("un", "", 720, 300, { tone: "reason", hidden: true, w: 300 })),
    [
      R("Line (2) tests the number 0, and 0 means false. It never jumps, so delete it: control simply goes on to line (3).", [tone("trap", U.id("2")), hide(U.id("2"))]),
      R("Line (3) always jumps to L2. Line (4) has no label, so no jump can land on it, and nothing falls into it. It can never run: delete it.", [tone("look", U.id("3")), tone("trap", U.id("4")), hide(U.id("4"))]),
      R("L1 was reached only from line (2), which is gone. Now nothing jumps to L1, so lines (7) and (8) can never run either. ++Delete them; the output is unchanged.++", [tone("ink", U.id("3")), tone("trap", U.ids("7", "8")), hide(U.ids("7", "8")), set("un", "prints n + 1, returns n + 1"), appear("un")]),
    ], { legacyStep: 14, source: "Notebook §5.11 (unreachable code after goto); notes, Dead code" }));

  C5.push(S("c05-name", "name", "Name it: dead code and its two kinds",
    st(box("k0", "can be removed, result unchanged", 500, 110, { w: 420, hidden: true }),
      box("k1", "never runs", 280, 260, { w: 260, hidden: true }), box("k2", "runs, value never read", 720, 260, { w: 300, hidden: true }),
      code("k1e", "x = 1 after goto", 280, 350, H), code("k2e", "e = 5", 720, 350, H)),
    [
      R("Code that can be removed without changing the result is **dead code**. It comes in two kinds.", [appear("k0")]),
      R("Code that can never run, like lines (4), (7) and (8), is **unreachable code**. A line that runs but whose value is never read, like `e = 5`, is a **useless assignment**.", [appear("k1", "k1e", "k2", "k2e"), arrow("k0", "k1"), arrow("k0", "k2")]),
      R("Removing both kinds is **dead-code elimination**, DCE for short. ++Repeat it: each deletion can make another line useless.++", [mark("k2")], "Kabhi chalta nahi, ya chal ke bhi bekaar."),
    ], { legacyStep: 13, source: "Notebook §5.11 (dead-code elimination row); notes, Dead code" }));

  C5.push(S("c05-watch", "watchout", "Watch out: some unused lines must stay",
    st(code("s1", "t = f(x)", 260, 180), label("s1l", "keep: f may print or change memory", 260, 240, { tone: "trap", hidden: true }),
      code("s2", "goto L6", 720, 160), code("s3", "L5: x = 1", 720, 230), label("s3l", "keep, unless no jump lands on L5", 720, 290, { tone: "reason", hidden: true })),
    [
      R("Before deleting a line whose value is unused, ask: does it do anything else? `t = f(x)` calls a function. !!The function may print or change memory!!, so the call stays even if t is never read.", [mark("s1"), appear("s1l")]),
      R("And a line with a label, like `L5: x = 1` right after a goto, may still be a jump target. ++Delete it only when no jump anywhere lands on L5.++", [unmark("s1"), mark("s3"), appear("s3l")]),
    ], { legacyStep: 17, source: "Notes, Traps (side effects; labelled lines)" }));

  C5.push(S("c05-check", "check", "Check: which line never runs?",
    st(code("k1", "(1) goto L3", 500, 150, { w: 300 }), code("k2", "(2) y = 2", 500, 230, { w: 300 }), code("k3", "(3) L3: z = 4", 500, 310, { w: 300 }), code("k4", "(4) return z", 500, 390, { w: 300 })),
    [R("Follow control from line (1). Which line can no path reach?")],
    {
      legacyStep: 15,
      check: {
        prompt: "Which line is unreachable code?",
        options: ["(2) `y = 2`", "(3) `L3: z = 4`", "(1) `goto L3`", "(4) `return z`"],
        answer: 0,
        why: "Line (1) always jumps to L3, so control goes straight to line (3), then (4). Line (2) has no label, so no jump lands on it, and the line before it never falls through. It can never run. Line (3) is the jump's target, so it does run.",
        wrong: { 1: "L3 is where the goto lands, so line (3) runs every time.", 2: "Line (1) is the first line; it always runs.", 3: "Line (4) runs right after line (3)." },
      },
    }));

  C5.push(S("c05-exam", "exam", "Exam line: two kinds of dead code",
    st(code("x1", "unreachable: never runs", 500, 200), code("x2", "useless: runs, never read", 500, 290),
      label("x3", "remove only what you can prove is dead", 500, 380, { tone: "trap" })),
    [
      R("[[Unreachable code never runs; a useless assignment runs but its value is never read. Remove only code you can prove is dead.]] Name the kind beside each deleted line."),
      R("A line with a function call or a print stays, and so does a labelled line that some jump still targets."),
    ], { legacyStep: 18, source: "Notes, Exam recipe A steps 5–6" }));
}
C("c05", "Delete what never matters",
  "Unreachable code never runs; a useless assignment runs but is never read; dead-code elimination removes both, repeating until nothing changes.", C5);

// ===================================================================== C6
const LIVE = ["a = x + y", "b = a * 2", "d = a + 1", "a = 9", "c = b + a", "return c"];
const LIVE_SETS = ["{x, y}", "{a}", "{a, b}", "{b}", "{a, b}", "{c}"]; // live before each line
const C6 = [];
{
  C6.push(S("c06-why", "why", "Two questions behind every carry and delete",
    st(box("q1", "Will this value be read later?", 500, 200, { w: 460 }), label("q1l", "needed for deleting", 500, 260, { tone: "muted" }),
      box("q2", "Which assignments can arrive here?", 500, 360, { w: 460 }), label("q2l", "needed for carrying", 500, 420, { tone: "muted" })),
    [
      R("DCE asked, for each line: will anyone read this value later? Propagation asked: which assignments to this name can arrive at this line?", [mark("q1", "q2")]),
      R("In a short block you can answer by eye. In a long program with jumps, the compiler needs a method. ++It pushes facts through the code, line by line, until they stop changing.++", [unmark("q1", "q2")]),
    ], { legacyStep: 16, source: "Notes, Dead code and propagation safety; block 09 liveness" }));

  C6.push(S("c06-picture", "picture", "Picture a relay baton",
    st(chip("r1", "runner 1", 200, 250), chip("r2", "runner 2", 500, 250), chip("r3", "finish", 800, 250),
      label("rl", "keep the baton only while someone ahead waits for it", 500, 360, { tone: "reason", hidden: true, w: 560 })),
    [
      R("In a relay race, a runner carries the baton only while someone ahead is still waiting for it.", [arrow("r1", "r2"), arrow("r2", "r3")]),
      R("Once nobody ahead needs it, carrying it is pointless. Values are the same: ++a value matters only while some later line will read it.++", [appear("rl")], "Koi aage intezaar kar raha hai? Tabhi rakho."),
    ], { legacyStep: 16, source: "New analogy" }));

  const Lv = new Listing("lv", { x: 220, w: 300 }).rows(LIVE, 80, 70);
  const lvSet = LIVE_SETS.map((s, i) => code(`lvs${i + 1}`, s, 560, 80 + i * 70, { w: 160, tone: "reason", hidden: true }));
  C6.push(S("c06-build1", "build", "Work bottom-up: who still needs each value?",
    st(Lv.all(), label("lvh", "needed just before", 560, 30, { tone: "muted" }), lvSet,
      code("lvend", "after (6): { }", 560, 520, { w: 260, tone: "reason" }),
      label("lvr", "before = after − set + read", 830, 300, { w: 300, hidden: true })),
    [
      R("Start at the bottom: after the return, nothing is needed. `return c` reads c, so before line (6), `{c}` is needed.", [mark("lvend"), appear("lvs6")]),
      R("Going up, one rule: take what is needed after the line, remove the name it sets, add the names it reads. Line (5): `{c}` − c + a, b = `{a, b}`. Line (4) sets a, reads nothing: `{b}`.", [unmark("lvend"), appear("lvr"), appear("lvs5"), appear("lvs4")]),
      R("Line (3) sets d, but d is not in `{b}`: !!nobody reads it!!, so line (3) is useless. Above it: `{a, b}`, then `{a}`, then `{x, y}`. ++Deleting line (3) keeps the result.++", [tone("trap", Lv.id("3")), appear("lvs3", "lvs2", "lvs1"), hide(Lv.id("3"))]),
    ], { legacyStep: 16, source: "New example; method from block 09 (Lecture 26 p. 5, live-in = (live-out − def) ∪ use)" }));

  const Rd = new Listing("rd", { x: 240, w: 380 }).rows(["a = 1", "if c goto L1", "a = 2", "L1: b = a + 1", "return b"], 100, 85);
  C6.push(S("c06-build2", "build", "Work top-down: which assignments arrive?",
    st(Rd.all(),
      label("rdp1", "c not 0: jump, a is 1", 720, 185, { tone: "reason", hidden: true }),
      label("rdp2", "c is 0: fall through, a is 2", 720, 270, { tone: "reason", hidden: true }),
      code("rdbad", "(4) L1: b = 1 + 1", 720, 440, { w: 330, tone: "trap", hidden: true }),
      label("rdbadl", "c = 0: returns 2, should be 3 ✗", 720, 500, { tone: "trap", hidden: true })),
    [
      R("Now the other question, worked from the top down. At line (4), which assignments to a can arrive?", [tone("look", Rd.id("4"))]),
      R("If c is not 0, line (2) jumps straight to L1, carrying `a = 1` from line (1). If c is 0, control falls through line (3), carrying `a = 2`.", [trace(Rd.ids("1", "2", "4")), appear("rdp1"), trace(Rd.ids("3", "4")), appear("rdp2")]),
      R("Two assignments arrive, with different values. So !!a is not one known number at line (4)!!. Writing `b = 1 + 1` there would return 2 when c is 0, instead of 3.", [appear("rdbad", "rdbadl")]),
    ], { legacyStep: 11, source: "Old lesson step 11 (two paths bring a = 1 and a = 2); notes, Traps" }));

  C6.push(S("c06-name", "name", "Name it: data-flow analysis",
    st(code("dn1", "live: needed later", 280, 220, { w: 380, hidden: true }), label("dn1l", "worked bottom-up", 280, 280, { tone: "reason", hidden: true }),
      code("dn2", "reaching: can arrive", 720, 220, { w: 380, hidden: true }), label("dn2l", "worked top-down", 720, 280, { tone: "reason", hidden: true })),
    [
      R("Pushing facts through the flow graph to learn something about every line is **data-flow analysis**.", []),
      R("A name is a **live variable** at a point if its current value may still be read later. These facts flow backward, from the return upward.", [appear("dn1", "dn1l")]),
      R("An assignment is a **reaching definition** at a line if some path brings it there without the name being set again. These flow forward. ++Carry a value only when every definition that reaches gives the same number.++", [appear("dn2", "dn2l")]),
    ], { legacyStep: 17, source: "Block 09 notes (live ranges); Notebook §5.11 (CSE safety); notes, Traps" }));

  C6.push(S("c06-check", "check", "Check: a live set",
    st(code("k1", "(1) p = q + 1", 500, 180, { w: 300 }), code("k2", "(2) q = 5", 500, 260, { w: 300 }), code("k3", "(3) return p", 500, 340, { w: 300 })),
    [R("Start below the return and work up with the rule.")],
    {
      legacyStep: 16,
      check: {
        prompt: "Which names are live just before line (2)?",
        options: ["`{p}`", "`{p, q}`", "`{q}`", "`{ }`"],
        answer: 0,
        why: "After the return nothing is needed. Line (3) reads p: before (3), {p}. Line (2) sets q and reads nothing: {p} − q = {p}. So only p is live before line (2). The new q = 5 is never read, and the old q was read only by line (1), which is above.",
        wrong: { 1: "Line (2) sets q, so q is removed. Nothing below reads the old q.", 2: "p is read by the return, so p must be live.", 3: "The return still reads p." },
      },
    }));

  C6.push(S("c06-exam", "exam", "Exam line: the liveness table",
    st(code("x1", "live before = (live after − defined) ∪ used", 500, 220),
      label("x2", "not live after an assignment → useless assignment", 500, 300, { tone: "reason" })),
    [
      R("[[Liveness table: go bottom-up with live before = (live after − defined) ∪ used. An assignment whose name is not live after it is useless.]] ∪ means 'put together'."),
      R("Reaching definitions go top-down: carry a value into a line only when one value reaches it on every path. Block 09 used the same table for live ranges."),
    ], { legacyStep: 18, source: "Block 09 notes, Exam recipe (liveness bottom-up)" }));
}
C("c06", "How the optimizer knows",
  "Data-flow analysis: liveness runs bottom-up to find useless assignments; reaching definitions run top-down and allow a carry only when one value arrives.", C6);

// ===================================================================== C7
const TREE_TAC = ["t1 = minus c", "t2 = b * t1", "t3 = minus c", "t4 = b * t3", "t5 = t2 + t4", "a = t5"];
const C7 = [];
{
  // tree layout (right half)
  const treeEls = (hiddenAll) => {
    const h = hiddenAll ? H : {};
    return [
      chip("nplus", "+", 700, 70, h), label("lplus", "t5, a", 770, 70, { ...h, w: 60 }),
      chip("ntm1", "*", 560, 190, h), label("ltm1", "t2", 490, 190, { ...h, w: 63 }),
      chip("ntm2", "*", 840, 190, h), label("ltm2", "t4", 900, 190, { ...h, w: 30 }),
      chip("nb1", "b", 470, 310, h), chip("nmi1", "minus", 620, 310, h), label("lmi1", "t1", 620, 362, { ...h, w: 63 }),
      chip("nb2", "b", 760, 310, h), chip("nmi2", "minus", 900, 310, h), label("lmi2", "t3", 900, 362, { ...h, w: 30 }),
      chip("nc1", "c", 620, 440, h), chip("nc2", "c", 900, 440, h),
    ];
  };
  const treeArrows = [arrow("nplus", "ntm1"), arrow("nplus", "ntm2"), arrow("ntm1", "nb1"), arrow("ntm1", "nmi1"), arrow("nmi1", "nc1"),
    arrow("ntm2", "nb2"), arrow("ntm2", "nmi2"), arrow("nmi2", "nc2")];

  const T0 = new Listing("ta", { x: 190, w: 330 }).rows(TREE_TAC, 140, 66);
  C7.push(S("c07-why", "why", "The same work, done twice",
    st(code("src", "a = b * -c + b * -c", 190, 60, { w: 360 }), T0.all()),
    [
      R("This is Lecture 19's line, with its three-address code written straight from the parse tree. It works out `minus c` twice, and `b * minus c` twice.", [tone("look", T0.ids("1", "3"))]),
      R("Between the two times, nothing changes b or c. ++So the second answer must equal the first.++ Working it out again is wasted work.", [tone("ink", T0.ids("1", "3")), tone("look", T0.ids("2", "4"))]),
    ], { legacyStep: 12, source: "Lecture 19 p. 7 (a = b * -c + b * -c, tree vs DAG)" }));

  C7.push(S("c07-picture", "picture", "Picture a repeated question",
    st(chip("pq1", "friend 1: 17 × 23 ?", 260, 200), chip("pq2", "you: 391", 700, 200), chip("pq3", "friend 2: 17 × 23 ?", 260, 330), chip("pq4", "you: 391 (again)", 700, 330, H)),
    [
      R("A friend asks you 17 × 23. You work it out: 391.", [arrow("pq1", "pq2")]),
      R("A second friend asks the very same sum. You don't multiply again; you repeat the answer you already have. ++Same question, same values, same answer.++", [appear("pq4"), arrow("pq3", "pq4")], "Ek baar socho, do baar bolo."),
    ], { legacyStep: 12, source: "New analogy" }));

  const T1 = new Listing("tb", { x: 190, w: 330 }).rows(TREE_TAC, 140, 66);
  C7.push(S("c07-build1", "build", "Draw each line as a node",
    st(T1.all(), treeEls(true)),
    [
      R("Draw the work as a picture. Line (1) makes a `minus` node with leaf c below it. Line (2) makes a `*` node over b and that `minus`.", [tone("look", T1.ids("1", "2")), appear("nc1", "nmi1", "lmi1"), arrow("nmi1", "nc1"), appear("nb1", "ntm1", "ltm1"), arrow("ntm1", "nb1"), arrow("ntm1", "nmi1")]),
      R("Lines (3) and (4) do exactly the same again, so they add a second `minus` and a second `*` on the right.", [tone("ink", T1.ids("1", "2")), tone("look", T1.ids("3", "4")), appear("nc2", "nmi2", "lmi2"), arrow("nmi2", "nc2"), appear("nb2", "ntm2", "ltm2"), arrow("ntm2", "nb2"), arrow("ntm2", "nmi2")]),
      R("Line (5) adds the `+` on top, joining t2 and t4. Line (6) just gives that answer the name a. ++The picture has two identical halves: 9 nodes.++", [tone("ink", T1.ids("3", "4")), tone("look", T1.ids("5", "6")), appear("nplus", "lplus"), arrow("nplus", "ntm1"), arrow("nplus", "ntm2")]),
    ], { legacyStep: 12, source: "Lecture 19 p. 7 (syntax tree, 5 temporaries)" }));

  C7.push(S("c07-build2", "build", "Merge what is the same",
    st(T1.all().map((e) => ({ ...e, id: e.id.replace(/^tb/, "tc") })), treeEls(false)),
    [
      R("Leaves first: the two c leaves are the same variable, so merge them. Same for the two b leaves.", [treeArrows, group(["nc2"], "nc1"), group(["nb2"], "nb1")]),
      R("Now the right `minus` has the same operator and child as the left one. Merge it: one node is both t1 and t3.", [group(["nmi2"], "nmi1"), hide("lmi2"), set("lmi1", "t1, t3")]),
      R("So the right `*` now matches the left: same operator, children b and t1. Merge it too: t2 and t4. ++One merge opened the next.++", [group(["ntm2"], "ntm1"), hide("ltm2"), set("ltm1", "t2, t4")], "Ek merge, agla merge."),
      R("Both arrows from `+` now point at one `*` node. The picture has 5 nodes instead of 9.", [mark("ntm1")]),
    ], { legacyStep: 12, source: "Lecture 19 pp. 5, 7 (mknode reuses an existing node; DAG)" }));

  const T3 = new Listing("td", { x: 250, w: 360 }).rows(TREE_TAC, 120, 70);
  C7.push(S("c07-build3", "build", "Rewrite the code from the merged picture",
    () => st(T3.all(), label("tdn", "4 lines, as on Lecture 19's slide", 720, 520, { tone: "reason", hidden: true, w: 360 })),
    [
      R("t3 is the same node as t1, so line (3) becomes the copy `t3 = t1`. Likewise line (4) becomes `t4 = t2`.", [tone("look", T3.ids("3", "4")), T3.set("3", "t3 = t1"), T3.set("4", "t4 = t2")]),
      R("Copy propagation carries t2 into line (5): `t5 = t2 + t2`.", [tone("ink", T3.ids("3")), T3.carry("4", "t2", "5", "t4", "t5 = t2 + t2")]),
      R("Now nobody reads t3 or t4, so lines (3) and (4) are useless assignments: delete them. ++Four lines remain, computing the same a.++", [tone("trap", T3.ids("3", "4")), hide(T3.ids("3", "4")), appear("tdn")]),
    ], { legacyStep: 12, source: "Lecture 19 p. 7 (DAG version: t1, t2, t5)" }));

  C7.push(S("c07-name", "name", "Name it: common subexpression elimination, DAG",
    st(chip("gplus", "+", 500, 90), label("gpl", "t5, a", 570, 90, { w: 60 }), chip("gtm", "*", 500, 210), label("gtml", "t2, t4", 420, 210, { w: 70 }),
      chip("gb", "b", 410, 330), chip("gmi", "minus", 590, 330), label("gmil", "t1, t3", 590, 382, { w: 70 }), chip("gc", "c", 590, 470)),
    [
      R("An operation worked out again on the same, unchanged values is a **common subexpression**. Finding it and reusing the first result is **common subexpression elimination**, CSE for short.", [arrow("gplus", "gtm"), arrow("gtm", "gb"), arrow("gtm", "gmi"), arrow("gmi", "gc")]),
      R("The merged picture is the **DAG**, a directed acyclic graph, from block 07. ++Build it line by line, reusing any node that already exists, and every common subexpression shows up as a shared node.++", [mark("gtm", "gmi")]),
    ], { legacyStep: 12, source: "Notebook §5.11 (CSE; “Building a DAG for the basic block finds common sub-expressions”)" }));

  const Cw = new Listing("cx", { x: 240, w: 330 }).rows(["t1 = 4 * i", "i = i + 1", "t3 = 4 * i", "return t3"], 140, 80);
  C7.push(S("c07-watch", "watchout", "Watch out: same text, different value",
    st(Cw.all(), code("cxbad", "(3) t3 = t1", 720, 300, { w: 260, tone: "trap", hidden: true }), label("cxbadl", "wrong: t1 used the old i", 720, 360, { tone: "trap", hidden: true })),
    [
      R("`4 * i` appears twice here, but line (2) changes i in between.", [tone("look", Cw.ids("1", "3")), mark(Cw.id("2"))]),
      R("So the second `4 * i` uses the new i. !!It is not the same value!!, and `t3 = t1` would be wrong.", [appear("cxbad", "cxbadl")]),
      R("In the DAG, line (2) makes a fresh node for the new i. Line (3) points at that fresh node, so nothing is shared. ++Same text is not enough; the values must be the same.++", [unmark(Cw.id("2"))]),
    ], { legacyStep: 12, source: "Notebook §5.11 (“CSE is safe only if i was not changed between the two computations of 4 * i”)" }));

  C7.push(S("c07-check", "check", "Check: count DAG nodes",
    st(code("k1", "(a + b) * (a + b)", 500, 250)),
    [R("Build the DAG: leaves once, each operation once.")],
    {
      legacyStep: 12,
      check: {
        prompt: "How many nodes does the DAG of `(a + b) * (a + b)` have?",
        options: ["4", "5", "6", "7"],
        answer: 0,
        why: "Leaves a and b, once each: 2 nodes. `a + b` is built once and reused: 1 node. The `*` has both children pointing at that one `+`: 1 node. Total 2 + 1 + 1 = 4. The plain tree would have 7, because it repeats a, b and +.",
        wrong: { 1: "Count again: a, b, one shared +, one *.", 2: "The second a + b is not a new node; it reuses the first.", 3: "7 is the plain tree. The DAG shares the repeated a + b." },
      },
    }));

  C7.push(S("c07-exam", "exam", "Exam line: the DAG puzzle",
    st(code("x1", "(a + b) * (a + b) - (a + b)", 500, 180), label("x1l", "Contest 2 Set A: 5 nodes", 500, 235, { tone: "exam" }),
      code("x2", "(p - q) * (p - q) + (p - q) / r", 500, 340), label("x2l", "Contest 2 Set B: 7 nodes", 500, 395, { tone: "exam" })),
    [
      R("[[Contest 2 asked for the DAG node count of (a + b) * (a + b) - (a + b) and of (p - q) * (p - q) + (p - q) / r, 2.5 marks each.]] Count unique leaves, then each distinct operation once: 2 + 3 = 5, and 3 + 4 = 7."),
    ], { legacyStep: 12, source: "Contest 2 Set A Section B Q4; Set B Section B Q2 (past-papers.md)" }));
}
C("c07", "Repeated work: CSE and the DAG",
  "A common subexpression is the same operation on unchanged values; the basic block's DAG shares it, and CSE reuses the first result.", C7);

// ===================================================================== C8
// layout: (1) and (2) share the top row; 11 row positions, 52 apart
const C8 = [];
const LYP = (k) => 30 + k * 52;
{
  const loopRows = (L, layout) => {
    for (const [key, line, k, o] of layout) L.row(key, line, LYP(k), o || {});
    return L;
  };
  // build1: before motion
  const M1 = loopRows(new Listing("ma", { x: 290, w: 470 }), [
    ["1", "i = 0", 0, { x: 140, w: 190 }], ["2", "s = 0", 0, { x: 400, w: 190 }],
    ["3", "L1: if i >= n goto L2", 2], ["4", "x = y + z", 3], ["5", "t1 = 4 * i", 4], ["6", "t2 = x + t1", 5],
    ["7", "s = s + t2", 6], ["8", "i = i + 1", 7], ["9", "goto L1", 8], ["10", "L2: return s", 9],
  ]);
  const loopLbl = (p) => [label(`${p}lp1`, "loop: (3) to (9)", 690, LYP(2), { tone: "muted" }), label(`${p}lp2`, "runs once per trip", 690, LYP(5), { tone: "muted" })];

  C8.push(S("c08-why", "why", "Code inside a loop runs again and again",
    st(M1.all().map((e) => ({ ...e, id: e.id.replace(/^ma/, "mw") })), loopLbl("mw")),
    [
      R("Here is our loop from the flow graph again. Lines (3) to (9) run once per trip. With n = 1000, each of those lines runs a thousand times.", []),
      R("So any saving inside the loop is multiplied by the number of trips. ++One line saved inside the loop is worth a thousand lines saved outside it.++ Programs spend most of their time in loops.", [], "Loop ke andar ka har kaam n baar hota hai."),
    ], { legacyStep: 29, source: "Notebook §5.11, Loop optimisations (“a small saving inside a loop is multiplied many times”)" }));

  C8.push(S("c08-picture", "picture", "Picture tea for ten guests",
    st(chip("tk", "boil water", 250, 200), range(1, 5).map((i) => chip(`tc${i}`, `cup ${i}`, 430 + (i - 1) * 120, 330)),
      label("tl", "boil once, before pouring the cups", 600, 440, { tone: "reason", hidden: true })),
    [
      R("You are making tea for guests. You boil the water once, then pour every cup. Boiling a fresh kettle for each cup gives the same tea, five times slower.", [range(1, 5).map((i) => arrow("tk", `tc${i}`))]),
      R("++Work that gives the same result every time belongs before the repeating part.++ The cups still change, so the pouring stays inside.", [appear("tl")]),
    ], { legacyStep: 29, source: "New analogy" }));

  const preSlot = slot("mapre", "", 290, LYP(1), { w: 470, hidden: true });
  C8.push(S("c08-build1", "build", "Move the unchanging line out",
    st(M1.all(), loopLbl("ma"), preSlot, label("mapl", "before the loop", 690, LYP(1), { tone: "reason", hidden: true })),
    [
      R("Look at line (4), `x = y + z`. Does any line in the loop change y or z? Check (3) to (9): no. And no other line in the loop sets x.", [tone("look", M1.id("4"))]),
      R("So x gets the same value on every trip. Working it out once, before the loop starts, gives the same result.", [appear("mapre", "mapl")]),
      R("Slide line (4) up, out of the loop. ++Now it runs once instead of n times.++", [fly(M1.id("4"), "mapre"), tone("ink", M1.id("4"))], "Jo har baar same hai, use loop ke bahar rakho."),
    ], { legacyStep: 29, source: "Notebook §5.11 (code motion: x = y + z before the loop, as long as y and z are not changed inside it)" }));

  // build2: after motion
  const M2 = loopRows(new Listing("mb", { x: 290, w: 470 }), [
    ["1", "i = 0", 0, { x: 140, w: 190 }], ["2", "s = 0", 0, { x: 400, w: 190 }],
    ["4", "x = y + z", 1], ["n1", "t1 = 0", 2, { num: "new", hidden: true }],
    ["3", "L1: if i >= n goto L2", 3], ["5", "t1 = 4 * i", 4], ["6", "t2 = x + t1", 5],
    ["7", "s = s + t2", 6], ["8", "i = i + 1", 7], ["n2", "t1 = t1 + 4", 8, { num: "new", hidden: true }],
    ["9", "goto L1", 9], ["10", "L2: return s", 10],
  ]);
  C8.push(S("c08-build2", "build", "Step a value along instead of multiplying",
    st(M2.all(),
      label("mbi", "i:   0   1   2   3", 810, LYP(4) - 20, { w: 300, hidden: true }), label("mbt", "t1:  0   4   8  12", 810, LYP(4) + 20, { w: 300, hidden: true, tone: "reason" })),
    [
      R("Line (5), `t1 = 4 * i`, cannot move out: i changes on every trip. But watch its values. i goes 0, 1, 2, 3, so t1 goes 0, 4, 8, 12.", [tone("look", M2.id("5")), appear("mbi", "mbt")]),
      R("t1 simply grows by 4 each trip. So start it with `t1 = 0` before the loop, and add 4 right after i grows by 1.", [appear(M2.id("n1")), appear(M2.id("n2")), tone("reason", M2.ids("n1", "n2"))]),
      R("Now line (5) is not needed: delete it. ++An addition replaces a multiplication on every trip++, and the loop still adds up exactly the same s.", [tone("trap", M2.id("5")), hide(M2.id("5"))]),
    ], { legacyStep: 29, source: "Notebook §5.11 (induction variables: t = 4 * i becomes t = t + 4); §5.14 Question 5" }));

  C8.push(S("c08-name", "name", "Name it: code motion, induction variable",
    st(code("nm1", "x = y + z  →  before the loop", 500, 200), code("nm2", "t1 = 4 * i  →  t1 = t1 + 4", 500, 330),
      label("nm1l", "", 500, 255, { w: 420, hidden: true, tone: "reason" }), label("nm2l", "", 500, 385, { w: 460, hidden: true, tone: "reason" })),
    [
      R("Moving a line whose value is the same on every trip to before the loop is **loop-invariant code motion**.", [set("nm1l", "loop-invariant code motion"), appear("nm1l")]),
      R("A name that changes by the same fixed step on every trip, like i (+1) or t1 (+4), is an **induction variable**. ++Replacing `4 * i` by adding 4 is strength reduction on an induction variable.++", [set("nm2l", "strength reduction on an induction variable"), appear("nm2l")]),
    ], { legacyStep: 29, source: "Notebook §5.11, Loop optimisations; glossary" }));

  C8.push(S("c08-watch", "watchout", "Watch out: unchanging or stepping?",
    st(code("wv1", "x = y + z", 260, 200, { w: 300 }), label("wv1l", "operands never change: move it out", 260, 260, { tone: "reason" }),
      code("wv2", "t1 = 4 * i", 740, 200, { w: 300 }), label("wv2l", "i changes every trip: cannot move", 740, 260, { tone: "trap", hidden: true })),
    [
      R("Learners often try to move `t1 = 4 * i` out too. !!It changes on every trip!!, because i does. Moved out, it would keep only its first value, 0.", [mark("wv2"), appear("wv2l")]),
      R("So ask one question per line: ++do its operands change inside the loop?++ No: move it out. Yes, by a fixed step each trip: make it an induction variable.", [unmark("wv2")]),
    ], { legacyStep: 29, source: "Notebook §5.11 (y and z unchanged inside the loop)" }));

  C8.push(S("c08-check", "check", "Check: the Notebook's question",
    st(code("k1", "t = i * 4", 300, 250, { w: 260 }), code("k2", "t = t + 4", 700, 250, { w: 260 })),
    [R("This is the Compiler Notebook's own practice question.")],
    {
      legacyStep: 29,
      check: {
        prompt: "Replacing `t = i * 4` inside a loop by `t = t + 4` is called…",
        options: ["constant folding", "strength reduction on an induction variable", "dead-code elimination", "copy propagation"],
        answer: 1,
        why: "A multiplication is replaced by a cheaper addition, which is strength reduction. It works because i goes up by a fixed step each trip, so t goes up by 4: i and t are induction variables. Nothing here is a known number (folding), deleted (dead code) or a plain copy (copy propagation).",
        wrong: { 0: "Folding needs every operand known while compiling. i changes as the loop runs.", 2: "No line is deleted for being unused; a multiply is swapped for an add.", 3: "`t = t + 4` is not a plain copy of another name." },
      },
    }));

  C8.push(S("c08-exam", "exam", "Exam line: loop rewrites",
    st(code("x1", "operands unchanged in the loop → move before it", 500, 220), code("x2", "steps by a fixed amount → add, don't multiply", 500, 320)),
    [
      R("[[Code motion: move a line out of the loop when none of its operands change inside the loop. Induction variable: replace t = 4 * i by t = t + 4 when i steps by 1.]] Notebook §5.14 Q5 asks the name."),
      R("Either way, the loop's final result must stay exactly the same."),
    ], { legacyStep: 29, source: "Notebook §5.11, §5.14 Question 5" }));
}
C("c08", "Loops: move it out, step it along",
  "Loop-invariant code motion moves a line whose operands never change out of the loop; an induction variable replaces t = 4*i by t = t + 4.", C8);

// ===================================================================== C9
const PEEP = ["LD  R0, a", "ADD R0, R0, #0", "ST  a, R0", "LD  R0, a", "goto L1", "MUL R1, R1, #2", "L1: goto L2"];
const C9 = [];
{
  C9.push(S("c09-why", "why", "The machine code repeats itself too",
    st(code("mw1", "ST  a, R0", 330, 200, { w: 300 }), label("mw1l", "end of one TAC line: store R0 into a", 760, 200, { w: 390 }),
      code("mw2", "LD  R0, a", 330, 280, { w: 300 }), label("mw2l", "start of the next: load a into R0", 760, 280, { w: 390 }),
      label("mw3", "R0 already holds a", 330, 360, { tone: "reason", hidden: true })),
    [
      R("Block 09's code generator turns each TAC line into machine instructions on its own. `LD` loads a value from memory into a register; `ST` stores a register into memory.", []),
      R("Where two TAC lines meet, work often repeats. Here one line ends by storing R0 into a, and the next begins by loading a back into R0. ++R0 still holds that value++, so the load is wasted.", [mark("mw2"), appear("mw3")]),
    ], { legacyStep: 23, source: "Notebook §5.11 peephole table (redundant load after store)" }));

  C9.push(S("c09-picture", "picture", "Picture a magnifying glass",
    st(range(1, 6).map((i) => text(`pg${i}`, `line ${i} of a long essay`, 360, 90 + (i - 1) * 70, { w: 300 })),
      label("pgw", "the glass shows 3 lines", 760, 230, { tone: "look", hidden: true })),
    [
      R("Proofread a long essay with a magnifying glass that shows only three lines. You fix any silly repeat you see in those lines.", [appear("pgw"), trace("pg1", "pg2", "pg3")]),
      R("Then you slide the glass down one line and look again. ++When a whole pass down the page finds nothing, you stop.++", [trace("pg2", "pg3", "pg4", "pg5", "pg6")], "Chhoti khidki, chhote sudhaar."),
    ], { legacyStep: 23, source: "Analogy from the notes (magnifying glass)" }));

  const Pp = new Listing("pa", { x: 260, w: 380 }).rows(PEEP, 70, 70);
  const pw = (t) => label("paw", t, 720, 300, { tone: "look", hidden: true, w: 320 });
  C9.push(S("c09-build1", "build", "Slide the window: three fixes",
    st(Pp.all(), pw("")),
    [
      R("This listing is the Compiler Notebook's exercise. Put the window on the first lines. Line (2) adds 0 to R0, which changes nothing. Delete it.", [trace(Pp.ids("1", "2", "3")), tone("trap", Pp.id("2")), hide(Pp.id("2"))]),
      R("That deletion made (1) and (3) neighbours. (1) loads a into R0, and (3) stores R0 straight back into a. ++Memory already holds that value++, so delete the store.", [tone("look", Pp.ids("1", "3")), set("paw", "load, then store back: drop ST"), appear("paw"), tone("trap", Pp.id("3")), hide(Pp.id("3"))]),
      R("Slide on. Line (4) loads a into R0 again, but R0 still holds a from line (1). Delete line (4) as well.", [tone("ink", Pp.id("1")), tone("trap", Pp.id("4")), set("paw", "R0 already holds a: drop LD"), hide(Pp.id("4"))]),
    ], { legacyStep: 28, source: "Notebook §5.14 Written question 3" }));

  const Pq = new Listing("pb", { x: 260, w: 380 });
  Pq.row("1", PEEP[0], 120).row("5", PEEP[4], 200).row("6", PEEP[5], 280).row("7", PEEP[6], 360);
  C9.push(S("c09-build2", "build", "Unreachable code and a jump to a jump",
    st(Pq.all(), label("pbn", "7 lines → 3 (2 if nothing else jumps to L1)", 500, 500, { tone: "reason", hidden: true, w: 520 })),
    [
      R("Line (5) always jumps to L1. Line (6) has no label, so nothing can reach it. It is unreachable: delete it.", [tone("look", Pq.id("5")), tone("trap", Pq.id("6")), hide(Pq.id("6"))]),
      R("Line (5) jumps to L1, and L1 only says `goto L2`. Jump straight there instead: line (5) becomes `goto L2`.", [mark(Pq.id("7")), Pq.set("5", "goto L2")]),
      R("Three lines are left of the seven. `LD R0, a` stays only if R0 is read later. ++`L1: goto L2` can go too, if nothing else jumps to L1.++", [unmark(Pq.id("7")), tone("ink", Pq.id("5")), appear("pbn")]),
    ], { legacyStep: 28, source: "Notebook §5.14 Written question 3 (answer)" }));

  C9.push(S("c09-name", "name", "Name it: peephole optimization",
    { kind: "table", ref: "peep", hidden: ["load after store:before", "load after store:after", "do-nothing op:before", "do-nothing op:after", "jump to next:before", "jump to next:after", "idiom:before", "idiom:after", "times 2ⁿ:before", "times 2ⁿ:after"] },
    [
      R("Sliding a small window over the machine code and replacing wasteful patterns is **peephole optimization**. It runs after code generation, just before the assembler.", []),
      R("Deleting a load or store already in place, a do-nothing instruction, or a jump to the very next line is **redundant instruction elimination**.", [appear("load after store:before", "load after store:after", "do-nothing op:before", "do-nothing op:after", "jump to next:before", "jump to next:after")]),
      R("Strength reduction works here too: a multiply by 8 becomes `SLL`, shift left, by 3 places.", [appear("times 2ⁿ:before", "times 2ⁿ:after"), mark("times 2ⁿ:after")]),
      R("One special instruction for a common pattern, like `INC x` for `x = x + 1`, is a **machine idiom**. ++Repeat the passes: one change often opens another.++", [unmark("times 2ⁿ:after"), appear("idiom:before", "idiom:after")]),
    ], { legacyStep: 24, source: "Notebook §5.11 peephole table; notes, Peephole" }));

  C9.push(S("c09-watch", "watchout", "Watch out: never across a label",
    st(code("wl1", "(1) ST  a, R0", 330, 220, { w: 320 }), code("wl2", "(2) L4: LD R0, a", 330, 300, { w: 320 }),
      label("wl3", "another path may jump to L4", 760, 300, { tone: "trap", hidden: true })),
    [
      R("Here line (2) has a label. Some other part of the program may jump to L4, !!arriving with a different value in R0!!.", [mark("wl2"), appear("wl3")]),
      R("So the load is needed for that path. ++A window must stay inside one basic block: it never crosses a label.++", [unmark("wl2")], "Label dikha? Khidki wahin ruk jaati hai."),
    ], { legacyStep: 30, source: "Old lesson step 30; notes, Traps (never across a label)" }));

  C9.push(S("c09-check", "check", "Check: count what remains",
    st(code("k1", "(1) ST  a, R1", 400, 110, { w: 400 }), code("k2", "(2) LD  R1, a", 400, 190, { w: 400 }), code("k3", "(3) MUL R2, R1, #4", 400, 270, { w: 400 }),
      code("k4", "(4) goto L2", 400, 350, { w: 400 }), code("k5", "(5) L2: ADD R3, R2, R1", 400, 430, { w: 400 })),
    [R("Slide the window from the top. Count the instructions left at the end.")],
    {
      legacyStep: 31,
      check: {
        prompt: "After peephole optimization, how many instructions remain? Type a number.",
        answer: "3",
        why: "Line (2) loads a right after line (1) stored R1 into a, so R1 already holds a: delete it. Line (3) multiplies by 4 = 2², so it becomes `SLL R2, R1, 2`, still one instruction. Line (4) jumps to the very next line: delete it. ST, SLL and the ADD remain: 3 instructions.",
      },
    }));

  C9.push(S("c09-exam", "exam", "Exam line: the peephole answer",
    st(code("x1", "window | pattern | action", 500, 200), code("x2", "final listing + how many remain", 500, 290)),
    [
      R("[[Peephole answer: a Window | Pattern | Action table, then the final listing and how many instructions remain.]] The Notebook's written question 3 is exactly this. Check the patterns in order: redundant load or store, do-nothing operation, unreachable after a jump, jump to a jump, jump to the next line, cheaper operation."),
    ], { legacyStep: 31, source: "Notebook §5.14 Written question 3; notes, Exam recipe B" }));
}
C("c09", "Peephole: tidy through a small window",
  "Peephole optimization slides a 2–3 instruction window over machine code, deleting redundant loads and stores, unreachable code and jumps to jumps.", C9);

// ===================================================================== C10
const EX2 = ["n = 4", "m = n * 2", "k = m + n", "debug = 0", "if debug goto L1", "t = k * 8", "return t", "L1: print k", "return 0"];
const C10 = [];
{
  C10.push(S("c10-why", "why", "Which pass goes first?",
    st(code("dbg1", "int debug = 0;", 500, 90), code("dbg2", "if (debug) log(\"x\");", 500, 160),
      label("o1h", "DCE first", 260, 260, { tone: "muted" }), label("o1", "sees a name, proves nothing, deletes nothing", 260, 320, { tone: "trap", hidden: true, w: 470 }),
      label("o2h", "propagation first", 740, 260, { tone: "muted" }), code("o2", "if (0) log(\"x\");", 740, 320, H),
      label("o2b", "then DCE deletes the call", 740, 390, { tone: "reason", hidden: true })),
    [
      R("Lecture 25 gives this example. If DCE runs first, it sees a test on the name `debug`. It cannot prove the test is false, so it deletes nothing.", [appear("o1")]),
      R("If propagation runs first, the test becomes `if (0)`. Now DCE can prove `log` never runs, and deletes it. ++The same passes, in another order, did more.++", [appear("o2", "o2b")]),
    ], { legacyStep: 19, source: "Lecture 25 p. 6 (phase ordering, Example 1)" }));

  const X = new Listing("xa", { x: 230, w: 400 }).rows(EX2, 50, 62);
  const xlog = (k, t) => [set(`xl${k}`, t), appear(`xl${k}`)];
  const xLog = range(0, 3).map((k) => label(`xl${k}`, "", 740, 200 + k * 50, { w: 300, hidden: true }));
  C10.push(S("c10-build1", "build", "A whole block: the first passes",
    () => st(X.all(), label("xlh", "pass | change", 740, 150, { tone: "muted" }), xLog),
    [
      R("Hand-run first: n = 4, m = 8, k = 12, debug = 0 so no jump, t = 96. It returns 96. Pass 1 propagates: carry n into lines (2) and (3), and debug into line (5).", [X.carry("1", "4", "2", "n", "m = 4 * 2"), X.carry("1", "4", "3", "n", "k = m + 4"), X.carry("4", "0", "5", "debug", "if 0 goto L1"), xlog(0, "1 propagate n, debug")]),
      R("Pass 2 folds: `4 * 2` gives `m = 8`. Pass 3 propagates m into line (3): `k = 8 + 4`.", [X.set("2", "m = 8"), xlog(1, "2 fold m = 8"), X.carry("2", "8", "3", "m", "k = 8 + 4"), xlog(2, "3 propagate m")]),
    ], { legacyStep: 7, source: "Notes, Worked example 2 (new example), passes 1–3" }));

  const X2 = new Listing("xb", { x: 230, w: 400 }).rows(["n = 4", "m = 8", "k = 8 + 4", "debug = 0", "if 0 goto L1", "t = k * 8", "return t", "L1: print k", "return 0"], 50, 62);
  const x2Log = range(0, 2).map((k) => label(`xm${k}`, "", 740, 200 + k * 50, { w: 300, hidden: true }));
  const xmlog = (k, t) => [set(`xm${k}`, t), appear(`xm${k}`)];
  C10.push(S("c10-build2", "build", "Your turn: finish the passes",
    () => st(X2.all(), label("xmh", "pass | change", 740, 150, { tone: "muted" }), x2Log),
    [
      R("Your turn now. Fold line (3), `k = 8 + 4`. What does it become? Say it, then Continue.", [tone("look", X2.id("3"))]),
      R("`k = 12`. Next, propagate k into lines (6) and (8), then fold line (6). What is t? Say it, then Continue.", [X2.set("3", "k = 12"), xmlog(0, "4 fold k = 12"), tone("ink", X2.id("3")), X2.carry("3", "12", "6", "k", "t = 12 * 8"), X2.carry("3", "12", "8", "k", "L1: print 12"), tone("look", X2.id("6"))]),
      R("`12 * 8` is 96, so `t = 96`. Carry it into line (7): `return 96`. One more pass changes nothing. ++The return now matches the hand run.++", [X2.set("6", "t = 96"), xmlog(1, "5–6 propagate k, fold t = 96"), tone("ink", X2.id("6")), X2.carry("6", "96", "7", "t", "return 96"), xmlog(2, "7 propagate t")]),
    ], { legacyStep: 10, source: "Notes, Worked example 2, passes 4–7" }));

  const X3 = new Listing("xc", { x: 230, w: 400 }).rows(["n = 4", "m = 8", "k = 12", "debug = 0", "if 0 goto L1", "t = 96", "return 96", "L1: print 12", "return 0"], 50, 62);
  C10.push(S("c10-build3", "build", "Clean up: dead code last",
    st(X3.all(), label("xcn", "", 740, 300, { tone: "reason", hidden: true, w: 300 })),
    [
      R("Now DCE. Line (5) tests 0, so it never jumps: delete it. Nothing else jumps to L1, so lines (8) and (9) can never run: delete them too.", [tone("trap", X3.ids("5", "8", "9")), hide(X3.ids("5", "8", "9"))]),
      R("Bottom-up: `return 96` reads nothing. So n, m, k, debug and t are never read: delete lines (1) to (4) and (6). ++One line, `return 96`, matches the hand run.++", [tone("trap", X3.ids("6", "4", "3", "2", "1")), hide(X3.ids("6", "4", "3", "2", "1")), set("xcn", "9 lines → 1: return 96"), appear("xcn")], "Pehle propagate aur fold, DCE sabse aakhir mein."),
    ], { legacyStep: 16, source: "Notes, Worked example 2, passes 8–9" }));

  C10.push(S("c10-name", "name", "Name it: phase ordering, fixed point",
    st(chip("cy1", "propagate", 230, 220), chip("cy2", "fold", 500, 220), chip("cy3", "repeat?", 760, 220), chip("cy4", "DCE", 760, 380, H),
      label("cyl", "repeat until a whole round changes nothing", 500, 480, { tone: "reason", hidden: true, w: 450 })),
    [
      R("The order the passes run in changes what each one can do. This is the **phase ordering** problem. Nobody knows the best order in general: there are far too many orders to try.", [arrow("cy1", "cy2"), arrow("cy2", "cy3")]),
      R("So compilers use a tuned order, and repeat the passes until a whole round changes nothing: a **fixed point**. They also cap the number of rounds.", [appear("cy4", "cyl"), arrow("cy3", "cy4")]),
    ], { legacyStep: 21, source: "Lecture 25 p. 6 (practical answers to phase ordering)" }));

  C10.push(S("c10-check", "check", "Check: optimize a block yourself",
    st(range(0, 6).map((i) => code(`kq${i}`, `(${i + 1}) ${["p = 3", "q = p + 2", "r = q * p", "s = r - 15", "if s goto L", "u = r * 4", "return u"][i]}`, 270, 60 + i * 64, { w: 360 })),
      code("kq7", "(8) L: return 0", 270, 60 + 7 * 64, { w: 360 }), label("kqn", "L is reached only from line (5)", 720, 300, { tone: "muted" })),
    [R("Propagate and fold until nothing changes, then delete dead code. One line is left.")],
    {
      legacyStep: 12,
      check: {
        prompt: "What number does the single remaining line return? Type it.",
        answer: "60",
        why: "Propagate p = 3 and fold: q = 5, then r = 15, then s = 0. So line (5) is `if 0 goto L`: it never jumps, so delete it, and L becomes unreachable. Propagate r = 15 and fold: u = 60, then `return 60`. Finally p, q, r, s and u are never read, so delete their lines. Only `return 60` remains.",
      },
    }));

  C10.push(S("c10-exam", "exam", "Exam line: the whole-block puzzle",
    st(code("x1", "1. copy the block with numbers", 500, 120), code("x2", "2. propagate ⇄ fold until no change", 500, 200),
      code("x3", "3. delete unreachable, then useless", 500, 280), code("x4", "4. name each pass; check the hand run", 500, 360)),
    [
      R("[[A likely 2.5-mark puzzle: after folding, propagation and dead-code elimination, what does this block return, or how many lines remain?]] For a written answer, give the four steps on the left and name each pass."),
      R("Repeat propagate and fold first. DCE goes last, because it finds the most after the others have run."),
    ], { legacyStep: 22, source: "Notes, How it is asked (predicted puzzles); Lecture 25 p. 6" }));
}
C("c10", "Order matters: optimize a whole block",
  "Phase ordering: propagate before DCE (Lecture 25's debug example); repeat propagate and fold to a fixed point, then delete unreachable and useless code.", C10);

// ===================================================================== C11
const C11 = [];
{
  const growHidden = ["10", "20", "30", "60", "100"].flatMap((r) => [`${r}:n²`, `${r}:2ⁿ`]);
  C11.push(S("c11-why", "why", "How fast does the work grow?",
    { kind: "table", ref: "growth", hidden: growHidden },
    [
      R("Some perfect tidying jobs mean trying every choice. If each of n values can sit in a register or in memory, there are 2ⁿ ways: 2 multiplied by itself n times. At n = 10 that is 1,024.", [appear("10:n²", "10:2ⁿ")]),
      R("Compare work that grows like n². At 20 and 30, n² is still a few hundred, but 2ⁿ passes a million, then a billion.", [appear("20:n²", "20:2ⁿ", "30:n²", "30:2ⁿ"), mark("30:2ⁿ")]),
      R("At 100, 2ⁿ is about 10³⁰ steps: far longer than the age of the universe, even on a fast computer. ++n² stays small; 2ⁿ explodes.++", [unmark("30:2ⁿ"), appear("60:n²", "60:2ⁿ", "100:n²", "100:2ⁿ"), mark("100:2ⁿ")]),
    ], { legacyStep: 32, source: "Notebook §5.12 growth table; Lecture 24 p. 1 (n = 100)" }));

  C11.push(S("c11-picture", "picture", "Picture a Sudoku",
    st(box("sd1", "solve a blank grid", 280, 220, { w: 300 }), label("sd1l", "hours of trying", 280, 290, { tone: "trap", hidden: true }),
      box("sd2", "check a filled grid", 720, 220, { w: 300 }), label("sd2l", "one minute", 720, 290, { tone: "reason", hidden: true })),
    [
      R("Think of a Sudoku. Solving a hard one from a blank grid can take hours of trying numbers and rubbing them out.", [appear("sd1l")]),
      R("But if a friend hands you a filled grid, checking it takes a minute: each row, column and box has 1 to 9 once. ++Checking an answer can be far easier than finding one.++", [appear("sd2l")], "Hal karna mushkil, jaanchna aasaan."),
    ], { legacyStep: 34, source: "Lecture 24 p. 1; Notebook §5.12 (Sudoku)" }));

  C11.push(S("c11-build2", "build", "Find a route, or check a route",
    st(chip("gs", "s", 100, 300), chip("ga", "a", 300, 150), chip("gb", "b", 500, 300), chip("gc", "c", 700, 150), chip("gt", "t", 900, 300),
      label("gcl", "given route:", 330, 500, { tone: "muted", hidden: true }), code("gcert", "s a b c t", 560, 500, H)),
    [
      R("Here is a map of one-way roads. Find a route from s to t that visits every place exactly once. You may have to try many orders.", [arrow("gs", "ga"), arrow("gs", "gb"), arrow("ga", "gb"), arrow("ga", "gc"), arrow("gb", "gc"), arrow("gc", "gt"), arrow("gb", "gt")]),
      R("Now someone hands you a route: s, a, b, c, t. Check it: each road exists, and every place appears once. ++One quick pass along the route, and you are done.++", [appear("gcl", "gcert"), trace("gs", "ga", "gb", "gc", "gt")]),
      R("Finding needed search; checking needed one pass. Lecture 24 calls this problem HAMPATH. Asking only for some route from s to t, called PATH, is easy even to solve.", []),
    ], { legacyStep: 34, source: "Lecture 24 Linked notes (PATH, HAMPATH, verifiers); new graph" }));

  C11.push(S("c11-name", "name", "Name it: P, NP, certificate",
    st(box("cP", "P: solve fast", 300, 220, { w: 260, hidden: true }), box("cNP", "NP: check fast", 700, 220, { w: 260, hidden: true }),
      label("cPe", "sorting, PATH", 300, 290, { hidden: true }), label("cNPe", "Sudoku, HAMPATH", 700, 290, { hidden: true }),
      code("cSub", "P ⊆ NP", 500, 420, H)),
    [
      R("Work that grows like n, n² or n³ is **polynomial time**. Problems a computer can solve in polynomial time form the class **P**. Sorting, PATH, lexing and LR parsing are all in P.", [appear("cP", "cPe")]),
      R("Problems where a proposed answer can be checked in polynomial time form the class **NP**. The proposed answer, like the route or the filled grid, is a **certificate**.", [appear("cNP", "cNPe")]),
      R("Every problem in P is also in NP: if you can solve it fast, you can check it fast. We write P ⊆ NP: P sits inside NP.", [appear("cSub")]),
    ], { legacyStep: 33, source: "Lecture 24 Linked notes (P = ∪ TIME(nᵏ), verifier, certificate); Lecture 24 p. 2" }));

  C11.push(S("c11-watch", "watchout", "Watch out: what NP stands for",
    st(code("nw1", "NP ≠ not polynomial", 500, 200, { tone: "trap" }), code("nw2", "NP = nondeterministic polynomial", 500, 290),
      label("nw3", "P = NP? still unproved", 500, 380, { tone: "reason", hidden: true })),
    [
      R("!!NP does not stand for 'not polynomial'.!! It stands for nondeterministic polynomial: a machine that could guess the certificate, then check it in polynomial time.", [mark("nw1")]),
      R("And nobody has proved that P and NP are different. Most experts believe they are, ++but whether P = NP is still an open question.++", [unmark("nw1"), appear("nw3")]),
    ], { legacyStep: 36, source: "Lecture 24 Linked notes (NP = nondeterministic poly-time TM); Lecture 24 p. 2" }));

  C11.push(S("c11-check", "check", "Check: which class?",
    st(box("k1", "a filled Sudoku is checked in one pass", 500, 250, { w: 480 })),
    [R("Think about what a quick check of a proposed answer shows.")],
    {
      legacyStep: 37,
      check: {
        prompt: "A filled Sudoku can be checked quickly. That shows Sudoku is in which class?",
        options: ["NP", "P, and not NP", "neither P nor NP", "outside NP"],
        answer: 0,
        why: "NP is the class of problems whose proposed answers can be checked in polynomial time. The filled grid is the certificate, and checking it is one quick pass, so Sudoku is in NP. A fast check says nothing about solving fast, so it does not show Sudoku is in P. And anything in P is in NP anyway.",
        wrong: { 1: "Every problem in P is also in NP, so 'P, and not NP' is impossible.", 2: "A quick check is exactly what puts a problem in NP.", 3: "A polynomial-time check puts it inside NP." },
      },
    }));

  C11.push(S("c11-exam", "exam", "Exam line: define P and NP",
    st(code("x1", "P: solvable in polynomial time", 500, 200), code("x2", "NP: certificate checkable in polynomial time", 500, 290), code("x3", "P ⊆ NP", 500, 380)),
    [
      R("[[P: solvable in polynomial time (PATH, sorting). NP: a proposed answer, the certificate, can be checked in polynomial time (HAMPATH, Sudoku). P ⊆ NP.]] Give one example per class."),
      R("Remember: NP means a fast check, not 'not polynomial', and whether P = NP is still open."),
    ], { legacyStep: 38, source: "Lecture 24 pp. 1–2 and Linked notes" }));
}
C("c11", "P and NP: fast to solve, fast to check",
  "P is solvable in polynomial time; NP has polynomial-time checkable certificates; P ⊆ NP, and P = NP is open.", C11);

// ===================================================================== C12
const C12 = [];
{
  C12.push(S("c12-why", "why", "Perfect register choice is a colouring problem",
    st(chip("rw1", "choose registers", 260, 220), chip("rw2", "colour a graph", 700, 220),
      label("rw3", "fewest colours: a famous hard problem", 500, 330, { tone: "trap", hidden: true, w: 420 })),
    [
      R("In block 09, choosing registers became colouring a graph: values in use at the same time get different colours. Finding the fewest colours is a famous hard problem.", [arrow("rw1", "rw2"), appear("rw3")]),
      R("A function can have hundreds of values, and trying every colouring would take longer than anyone can wait. ++So how hard is it, exactly, and what does a compiler do about it?++", []),
    ], { legacyStep: 39, source: "Lecture 25 p. 5; Notebook §5.10–§5.12" }));

  C12.push(S("c12-build1", "build", "The hardest problems in NP, and beyond",
    st(box("hb1", "inside NP", 300, 120, { w: 260 }), box("hb2", "at least as hard as all of NP", 690, 120, { w: 400 }),
      chip("hs1", "graph colouring", 470, 260, H), chip("hs2", "SAT", 470, 350, H),
      chip("hs3", "halting problem", 800, 470, H), label("hs3l", "not even solvable", 800, 530, { tone: "trap", hidden: true })),
    [
      R("Some NP problems are special: every NP problem can be converted into them quickly, by a block 08 reduction. Solve one of these fast, and you could solve all of NP fast.", []),
      R("Graph colouring is like that, and so is SAT: can some true/false choice make a given formula true? Both are in NP, because a proposed answer is easy to check.", [appear("hs1", "hs2"), arrow("hb1", "hs1"), arrow("hb2", "hs1")]),
      R("Some problems are at least that hard but are not in NP at all. The halting problem from block 08 has no algorithm at all.", [appear("hs3", "hs3l"), arrow("hb2", "hs3")]),
    ], { legacyStep: 35, source: "Lecture 24 p. 1 (class table) and p. 2 (key relationships)" }));

  C12.push(S("c12-build2", "build", "When exact is too slow: rules of thumb",
    st(label("tk0", "hard in their perfect form (Lecture 25):", 300, 70, { tone: "muted", w: 420 }),
      text("tk1", "register allocation", 300, 130, { w: 420 }), text("tk2", "instruction scheduling", 300, 180, { w: 420 }),
      text("tk3", "instruction selection on DAGs", 300, 230, { w: 420 }), text("tk4", "shortest equivalent code", 300, 280, { w: 420 }),
      chip("sc1", "suitcase: biggest first", 760, 200, H), label("sc2", "quick, usually decent", 760, 270, { tone: "reason", hidden: true }),
      label("sc3", "no guarantee of the tightest fit", 760, 320, { tone: "trap", hidden: true })),
    [
      R("Four compiler jobs are this hard in their perfect form: register allocation, instruction scheduling, instruction selection on DAGs, and finding the shortest equivalent code.", [mark("tk1")]),
      R("So compilers settle for good, fast answers. Pack a suitcase by putting the biggest things in first: quick and usually decent, ++but never guaranteed to be the tightest fit.++ Block 09's colouring by removing small-degree nodes works the same way.", [unmark("tk1"), appear("sc1", "sc2", "sc3")]),
    ], { legacyStep: 40, source: "Lecture 25 p. 5 (NP-hard compiler tasks; suitcase)" }));

  C12.push(S("c12-build3", "build", "Three walls no optimizer can climb",
    st(box("w1", "1. no algorithm at all", 500, 120, { w: 460, hidden: true }), label("w1e", "“is line 50 ever reached?” (Rice)", 500, 180, { hidden: true }),
      box("w2", "2. an algorithm, far too slow", 500, 270, { w: 460, hidden: true }), label("w2e", "perfect register allocation", 500, 330, { hidden: true }),
      box("w3", "3. no run-time information", 500, 420, { w: 460, hidden: true }), label("w3e", "the input is unknown while compiling", 500, 480, { hidden: true })),
    [
      R("Lecture 25 lists three limits. First: some exact questions have no algorithm at all. 'Is line 50 ever reached?' cannot be decided for every program, by Rice's theorem from block 08.", [appear("w1", "w1e")]),
      R("Second: some questions have an algorithm, but it is far too slow on real programs, like perfect register allocation.", [appear("w2", "w2e")]),
      R("Third: the compiler sees only the program, never the input it will get or the machine's state at run time. ++So no compiler can ever be perfect.++", [appear("w3", "w3e")]),
    ], { legacyStep: 41, source: "Lecture 25 p. 6 (three layers of limits) and p. 3 (Rice for programs)" }));

  C12.push(S("c12-name", "name", "Name it: NP-hard, heuristic, sound but incomplete",
    st(box("hn1", "NP-complete: SAT, colouring", 300, 150, { w: 380, hidden: true }), box("hn2", "NP-hard only: halting", 720, 150, { w: 320, hidden: true }),
      box("hn3", "heuristic: biggest first", 300, 330, { w: 380, hidden: true }), box("hn4", "never unsafe, misses some", 720, 330, { w: 340, hidden: true })),
    [
      R("A problem at least as hard as every problem in NP is **NP-hard**. One that is NP-hard and also in NP is **NP-complete**, like SAT and graph colouring.", [appear("hn1", "hn2")]),
      R("A problem whose algorithm is far too slow on big inputs is **intractable**. A fast rule of thumb with no guarantee of the best answer is a **heuristic**.", [appear("hn3")]),
      R("Because of the three limits, compilers are **sound but incomplete**: they never make an unsafe change, but they miss some safe ones.", [appear("hn4")], "Galat kabhi nahi, par har mauka bhi nahi."),
    ], { legacyStep: 42, source: "Lecture 24 p. 1; Lecture 25 pp. 5–6" }));

  C12.push(S("c12-watch", "watchout", "Watch out: NP-hard is not 'in NP and hard'",
    st(code("hw1", "NP-complete = NP ∩ NP-hard", 500, 200), label("hw2", "halting: NP-hard, not in NP", 500, 290, { tone: "trap", hidden: true }),
      label("hw3", "one fast NP-complete algorithm ⇒ P = NP", 500, 370, { tone: "reason", hidden: true, w: 420 })),
    [
      R("!!NP-hard does not mean 'in NP and hard'.!! An NP-hard problem need not be in NP at all: the halting problem is NP-hard and undecidable.", [appear("hw2")]),
      R("NP-complete is the overlap: in NP, and NP-hard. ∩ means 'in both'. ++If any NP-complete problem got a fast algorithm, every NP problem would too, so P = NP.++", [mark("hw1"), appear("hw3")]),
    ], { legacyStep: 36, source: "Lecture 24 p. 2 (key relationships)" }));

  C12.push(S("c12-check", "check", "Check: the Notebook's question",
    st(box("k1", "Why can't a compiler remove ALL dead code?", 500, 250, { w: 560 })),
    [R("This is the Compiler Notebook's practice question. Think of the three limits.")],
    {
      legacyStep: 41,
      check: {
        prompt: "Why can no compiler remove all dead code perfectly?",
        options: ["the grammar has no rule for dead code", "the lexer deletes it before the optimizer runs", "there are too few registers to track it", "whether a line is ever reached is undecidable"],
        answer: 3,
        why: "Whether a line ever runs depends on what the program does at run time. By Rice's theorem, no algorithm answers that for every program. So compilers remove only the code they can prove is dead, and miss some: sound but incomplete. Grammar, the lexer and registers have nothing to do with it.",
        wrong: { 0: "Dead code is grammatical; the parser accepts it. The problem is knowing whether it runs.", 1: "The lexer only groups characters into tokens; it never decides what runs.", 2: "Registers matter for code generation, not for deciding whether a line is reachable." },
      },
    }));

  C12.push(S("c12-exam", "exam", "Exam line: classes and limits",
    { kind: "table", ref: "classes" },
    [
      R("[[Three limits: undecidable (Rice), intractable (NP-hard), and missing run-time information. So compilers are sound but incomplete and use heuristics.]] For the class question, write this table with one example per row."),
      R("NP-complete means in NP and NP-hard. The halting problem is NP-hard but not in NP."),
    ], { legacyStep: 43, source: "Lecture 24 p. 1 table; Lecture 25 p. 6" }));
}
C("c12", "NP-hard, heuristics and the limits",
  "NP-complete = NP ∩ NP-hard; register allocation is NP-hard, so compilers use heuristics; undecidable, intractable and missing information make them sound but incomplete.", C12);

// ===================================================================== C13
const C13 = [];
{
  C13.push(S("c13-why", "why", "If proofs are impossible, how do we trust a compiler?",
    st(chip("tw1", "no proof for every program", 280, 220), chip("tw2", "test, test, test", 720, 220, H),
      label("tw3", "a compiler bug breaks every program it builds", 500, 330, { tone: "trap", w: 480 })),
    [
      R("We cannot prove every optimization correct for every program: the limits forbid it. Yet one compiler bug can quietly break every program the compiler builds.", []),
      R("Lecture 25's answer: ++testing stands in for proof.++ Test each part alone, keep every old bug as a test, compare two builds, and throw random programs at the compiler.", [appear("tw2"), arrow("tw1", "tw2")]),
    ], { legacyStep: 44, source: "Lecture 25 p. 7 (link back to the limits)" }));

  C13.push(S("c13-build1", "build", "Test each phase through its own input",
    { kind: "table", ref: "unit", hidden: ["Parser:feed it", "Parser:expect", "IR gen:feed it", "IR gen:expect", "Optimizer:feed it", "Optimizer:expect"] },
    [
      R("Each phase talks to the next through a clear structure: tokens, a tree, TAC. So you can test one phase alone. Feed the lexer a small line and check its tokens.", [mark("Lexer:expect")]),
      R("The parser gets tokens and must accept or reject them, with the right tree shape. The IR generator must give the right TAC.", [unmark("Lexer:expect"), appear("Parser:feed it", "Parser:expect", "IR gen:feed it", "IR gen:expect")]),
      R("The optimizer gets TAC and must give the expected TAC back. ++Its output must also give the same result when run.++", [appear("Optimizer:feed it", "Optimizer:expect"), mark("Optimizer:expect")]),
    ], { legacyStep: 44, source: "Lecture 25 p. 6 (clear interfaces); per-phase table is a new summary (notes)" }));

  C13.push(S("c13-build2", "build", "Run both versions and compare",
    st(box("db1", "same program", 140, 200, { w: 210 }),
      box("db2", "-O0: no tidying", 470, 130, { w: 260 }), chip("db2r", "96", 720, 130, H),
      box("db3", "-O2: full tidying", 470, 270, { w: 260 }), chip("db3r", "96 ✓", 720, 270, { hidden: true, tone: "reason" }),
      label("db4", "concept 6's two paths, with c = 0:", 330, 400, { tone: "muted", hidden: true, w: 360 }),
      chip("db5", "plain: 3", 600, 400, H), chip("db6", "buggy: 2 ✗", 820, 400, { hidden: true, tone: "trap" }),
      label("db7", "Csmith writes random programs; C-Reduce shrinks a failing one", 500, 520, { hidden: true, w: 650 })),
    [
      R("Compile one program twice: with `-O0`, no tidying, and with `-O2`, full tidying. Run both. Our nine-line block gives 96 both times.", [arrow("db1", "db2"), arrow("db1", "db3"), appear("db2r", "db3r")]),
      R("Now imagine a broken optimizer that carries `a = 1` into line (4) of concept 6's two-path block. With c = 0, the plain build returns 3, but the tidied one returns 2. !!They differ, so an optimization has a bug.!!", [appear("db4", "db5", "db6")]),
      R("Csmith writes thousands of random, valid C programs to compare this way. When one fails, C-Reduce shrinks it to the smallest program that still fails.", [appear("db7")]),
    ], { legacyStep: 46, source: "Lecture 25 p. 7 (differential testing, Csmith, C-Reduce)" }));

  C13.push(S("c13-build3", "build", "Keep every old bug as a test",
    st(chip("rb1", "bug 1 test", 150, 200), chip("rb2", "bug 2 test", 380, 200), chip("rb3", "bug 3 test", 610, 200), chip("rb4", "new bug test", 850, 200, H),
      label("rb5", "run them all after every change", 500, 300, { tone: "reason", hidden: true }),
      label("rb6", "testing shows bugs exist, never that none remain", 500, 420, { tone: "trap", hidden: true, w: 510 })),
    [
      R("When a bug is fixed, its small failing program joins a permanent collection of tests. The whole collection runs after every change to the compiler.", [appear("rb4"), appear("rb5")]),
      R("If an old bug ever comes back, its test fails at once. Speed is tracked the same way: compile time, code size and the run time of benchmark programs.", [mark("rb1", "rb2", "rb3")]),
      R("++Testing can show that bugs exist, never that none remain.++ So the aim is wide coverage and quick detection.", [unmark("rb1", "rb2", "rb3"), appear("rb6")], "Test bug dikhata hai, bug ki gair-maujoodgi nahi."),
    ], { legacyStep: 45, source: "Lecture 25 p. 7 (regression testing)" }));

  C13.push(S("c13-name", "name", "Name it: four kinds of testing",
    st(box("tn1", "one phase alone", 280, 160, { w: 300 }), box("tn2", "a past bug, kept", 720, 160, { w: 300 }),
      box("tn3", "two builds compared", 280, 360, { w: 300 }), box("tn4", "random inputs", 720, 360, { w: 300 })),
    [
      R("Testing one phase alone through its input and output is a **unit test**. A permanent test for a past bug is a **regression test**: a regression is something that used to work and broke.", [mark("tn1", "tn2")]),
      R("Comparing the outputs of two builds, like `-O0` and `-O2`, is **differential testing**. Feeding random or changed inputs to find crashes, hangs or wrong results is **fuzzing**.", [unmark("tn1", "tn2"), mark("tn3", "tn4")]),
    ], { legacyStep: 47, source: "Lecture 25 p. 7" }));

  C13.push(S("c13-check", "check", "Check: which test?",
    st(box("k1", "an old bug, fixed last month, is back", 500, 250, { w: 480 })),
    [R("Match the symptom to the kind of test that was built for it.")],
    {
      legacyStep: 45,
      check: {
        prompt: "A bug fixed last month comes back after today's change. Which kind of test catches it at once?",
        options: ["a regression test", "differential testing", "fuzzing", "a unit test of the lexer"],
        answer: 0,
        why: "When the bug was fixed, its failing program was kept as a permanent test that runs after every change. That is a regression test, and it fails as soon as the old bug returns. Differential testing and fuzzing might find it again by luck; a lexer unit test checks tokens only.",
        wrong: { 1: "Differential testing compares two builds; it may or may not hit this program.", 2: "Random inputs may find it, but only by luck.", 3: "A lexer test checks tokens; this bug can be anywhere." },
      },
    }));

  C13.push(S("c13-exam", "exam", "Exam line: match the symptom",
    st(code("x1", "output changed at -O2 → differential testing", 500, 180), code("x2", "old bug came back → regression test", 500, 260),
      code("x3", "crash on odd input → fuzzing", 500, 340), code("x4", "check one phase → unit test", 500, 420)),
    [
      R("[[Match each symptom to its technique: optimizer changed the output → differential testing; old bug came back → regression test; crash on random input → fuzzing.]] Name Csmith or C-Reduce where they fit."),
      R("One unit test checks one phase alone. And remember: testing shows bugs exist, never that none remain."),
    ], { legacyStep: 47, source: "Notes, How it is asked (predicted match-the-column)" }));
}
C("c13", "Testing the compiler",
  "Testing stands in for proof: unit tests per phase, regression tests for past bugs, differential testing of -O0 vs -O2, and fuzzing with random programs.", C13);

// ===================================================================== C14 recap
const C14 = [];
{
  C14.push(S("c14-recap1", "recap", "Recap: the rewrites",
    { kind: "table", ref: "rewrites" },
    [
      R("Every rewrite in this block keeps the result the same. Folding, simplification and strength reduction look at one line. Propagation and CSE carry knowledge between lines."),
      R("Dead-code elimination deletes what never runs or is never read. The loop rewrites move or cheapen work inside loops. Peephole tidies the machine code last.", [], "Sab ka ek hi niyam: result same."),
    ], { legacyStep: 48, source: "Notebook §5.11; this walkthrough" }));

  C14.push(S("c14-recap2", "recap", "Recap: limits and testing",
    st(box("l1", "undecidable · intractable · no run-time info", 500, 110, { w: 600 }),
      label("l2", "→ sound but incomplete, heuristics, a tuned order of passes", 500, 190, { w: 630, tone: "reason" }),
      box("l3", "P ⊆ NP · NP-complete = NP ∩ NP-hard", 500, 300, { w: 600 }),
      box("l4", "unit · regression · differential · fuzzing", 500, 430, { w: 600 }),
      label("l5", "testing stands in for proof", 500, 510, { tone: "reason" })),
    [
      R("No optimizer can be perfect: some questions are undecidable, some are intractable, and the input is unknown while compiling. So compilers stay safe, use heuristics and repeat passes in a tuned order."),
      R("P problems are solved fast, NP problems are checked fast, and NP-complete problems are the hardest inside NP. Since proof is impossible, compilers are tested four ways."),
    ], { legacyStep: 48, source: "Lecture 24; Lecture 25 pp. 5–7" }));

  C14.push(S("c14-exam", "exam", "Exam card: optimize a block",
    st(code("c1", "1. number the lines; hand-run the original", 500, 90), code("c2", "2. propagate ⇄ fold, until nothing changes", 500, 170),
      code("c3", "3. CSE and simplify where they apply", 500, 250), code("c4", "4. delete unreachable, then useless lines", 500, 330),
      code("c5", "5. name each pass; check the hand run", 500, 410), label("c6", "peephole: window | pattern | action, then count", 500, 490, { tone: "muted", w: 520 })),
    [
      R("[[Optimize a block: hand-run it, propagate and fold until nothing changes, apply CSE and simplification, delete unreachable then useless code, name each pass, and check the hand run.]]"),
      R("For peephole, slide the window, name each pattern, and count what remains. For theory, give the three limits and one example per complexity class."),
    ], { legacyStep: 48, source: "Notebook Exam kit (“Fold → propagate → CSE → simplify → remove dead code; repeat”); notes, Exam recipe" }));
}
C("c14", "Recap and the exam card",
  "Optimize a block: propagate ⇄ fold to a fixed point, CSE, delete dead code, name each pass and check the hand run; know the three limits and the testing kinds.", C14);

// ---------- data: tables ----------
const big = (n) => (2n ** BigInt(n)).toLocaleString("en-US");
const data = {
  tables: {
    growth: {
      corner: "n",
      cols: ["n²", "2ⁿ"],
      rows: [
        { head: "10", cells: ["100", big(10)] },
        { head: "20", cells: ["400", big(20)] },
        { head: "30", cells: ["900", big(30)] },
        { head: "60", cells: ["3,600", "≈ 1.2 × 10¹⁸"] },
        { head: "100", cells: ["10,000", "≈ 1.3 × 10³⁰"] },
      ],
    },
    peep: {
      corner: "pattern",
      cols: ["before", "after"],
      rows: [
        { head: "load after store", cells: ["ST a, R0 ; LD R0, a", "ST a, R0"] },
        { head: "do-nothing op", cells: ["ADD R0, R0, #0", "(deleted)"] },
        { head: "unreachable", cells: ["goto L2 ; x = 1", "goto L2"] },
        { head: "jump to a jump", cells: ["goto L1 … L1: goto L2", "goto L2 …"] },
        { head: "jump to next", cells: ["goto L5 ; L5: …", "L5: …"] },
        { head: "idiom", cells: ["x = x + 1", "INC x"] },
        { head: "times 2ⁿ", cells: ["MUL R1, R1, #8", "SLL R1, R1, 3"] },
      ],
    },
    classes: {
      corner: "class",
      cols: ["meaning", "example"],
      rows: [
        { head: "P", cells: ["solved in polynomial time", "sorting, PATH"] },
        { head: "NP", cells: ["certificate checked in polynomial time", "Sudoku, HAMPATH"] },
        { head: "NP-complete", cells: ["in NP and NP-hard", "SAT, graph colouring"] },
        { head: "NP-hard", cells: ["at least as hard as all of NP", "halting problem"] },
      ],
    },
    unit: {
      corner: "phase",
      cols: ["feed it", "expect"],
      rows: [
        { head: "Lexer", cells: ["x = a + 12;", "<id,x> <=> <id,a> <+> <num,12> <;>"] },
        { head: "Parser", cells: ["a token stream", "accept or reject; tree shape"] },
        { head: "IR gen", cells: ["x = a + b * c", "t1 = b * c ; t2 = a + t1 ; x = t2"] },
        { head: "Optimizer", cells: ["TAC before", "expected TAC; same result when run"] },
      ],
    },
    rewrites: {
      corner: "rewrite",
      cols: ["before", "after"],
      rows: [
        { head: "constant folding", cells: ["x = 3 * 4", "x = 12"] },
        { head: "algebraic simplification", cells: ["y = n + 0", "y = n"] },
        { head: "strength reduction", cells: ["a = n * 8", "a = n << 3"] },
        { head: "constant propagation", cells: ["a = 5 ; b = a * 2", "b = 5 * 2"] },
        { head: "copy propagation", cells: ["t4 = t2 ; t5 = t2 + t4", "t5 = t2 + t2"] },
        { head: "CSE (DAG)", cells: ["t3 = minus c", "t3 = t1"] },
        { head: "dead-code elimination", cells: ["e = 5 (never read)", "(deleted)"] },
        { head: "code motion", cells: ["x = y + z in the loop", "before the loop"] },
        { head: "induction variable", cells: ["t1 = 4 * i", "t1 = t1 + 4"] },
        { head: "peephole", cells: ["ST a, R0 ; LD R0, a", "ST a, R0"] },
      ],
    },
  },
};

// ---------- glossary ----------
const glossary = {
  "optimization": "Rewriting code so it runs faster or uses less space while computing exactly the same result.",
  "machine-independent optimization": "Optimization on three-address code, before a processor is chosen; it helps on any machine.",
  "leader": "The first line of a basic block: the first line, any jump target, or the line right after a jump.",
  "basic block": "A run of lines from a leader down to just before the next leader; control enters only at the top.",
  "flow graph": "Basic blocks drawn as boxes, with an arrow wherever control can pass from one to the next.",
  "loop": "A set of blocks control can go round again and again, through a back arrow.",
  "local optimization": "A rewrite that looks inside one basic block only.",
  "global optimization": "A rewrite that follows the arrows between basic blocks in the flow graph.",
  "constant folding": "Doing arithmetic on known numbers while compiling: x = 3 * 4 becomes x = 12.",
  "algebraic simplification": "Removing operations that change nothing: x + 0 → x, x * 1 → x, x − x → 0.",
  "strength reduction": "Replacing an expensive operation by a cheaper one with the same value: x * 8 → x << 3.",
  "constant propagation": "Replacing a name by the number it surely holds at that line: a = 5; b = a * 2 → b = 5 * 2.",
  "copy propagation": "After a copy x = y, using y wherever x is read.",
  "dead code": "Code that can be removed without changing the result: unreachable code or useless assignments.",
  "unreachable code": "Code that can never run, such as an unlabelled line after an unconditional goto.",
  "useless assignment": "An assignment that runs but whose value is never read afterwards.",
  "dead-code elimination": "DCE: removing unreachable code and useless assignments, repeated until nothing changes.",
  "data-flow analysis": "Pushing facts through the flow graph, line by line, until they settle, to learn something about every line.",
  "live variable": "A name whose current value may still be read later. Worked bottom-up: live before = (live after − defined) ∪ used.",
  "reaching definition": "An assignment that some path brings to a line without the name being set again. Worked top-down.",
  "common subexpression": "An operation worked out again on the same, unchanged values.",
  "common subexpression elimination": "CSE: reusing the first result of a common subexpression instead of computing it again.",
  "DAG": "Directed acyclic graph: the syntax tree with identical nodes shared; it shows common subexpressions.",
  "loop-invariant code motion": "Moving a line whose value is the same on every trip to before the loop.",
  "induction variable": "A name that changes by the same fixed step on every trip of a loop, like i = i + 1.",
  "peephole optimization": "Sliding a small window of 2–3 instructions over machine code and replacing wasteful patterns.",
  "redundant instruction elimination": "Deleting a load, store or operation whose effect is already in place.",
  "machine idiom": "One special machine instruction for a common pattern, such as INC x for x = x + 1.",
  "phase ordering": "The problem that the order of optimization passes changes what each pass can do.",
  "fixed point": "The state where a whole round of passes changes nothing, so the passes can stop.",
  "polynomial time": "Work that grows like n, n² or n³ with the input size n.",
  "P": "Problems a computer can solve in polynomial time, such as sorting and PATH.",
  "NP": "Problems where a proposed answer (a certificate) can be checked in polynomial time, such as Sudoku and HAMPATH.",
  "certificate": "A proposed answer that a quick check can verify, like a filled Sudoku grid or a route.",
  "NP-hard": "At least as hard as every problem in NP; need not be in NP (the halting problem is NP-hard).",
  "NP-complete": "NP-hard and also in NP: SAT, graph colouring.",
  "intractable": "Solvable in principle, but the algorithm is far too slow on big inputs.",
  "heuristic": "A fast rule of thumb that usually gives a good answer, with no guarantee of the best.",
  "sound but incomplete": "Never makes an unsafe change, but misses some safe ones.",
  "unit test": "A test of one phase alone, through its own input and output.",
  "regression test": "A permanent test for a past bug, run after every change; a regression is something that used to work and broke.",
  "differential testing": "Running two builds of the same program, such as -O0 and -O2, and comparing their outputs.",
  "fuzzing": "Feeding random or changed inputs to a program to find crashes, hangs or wrong results.",
};

const walk = { version: 2, title: "Optimization, complexity and testing", glossary, concepts, data };
writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 2) + "\n");
const n = concepts.reduce((a, c) => a + c.scenes.length, 0);
console.log(`walk.json: ${concepts.length} concepts, ${n} scenes`);
