// Generates walk.json for block 07, AST, types and intermediate code (walkthrough v2,
// research/walkthrough-v2/spec.md §7).
// Edit this file, then run:  node lessons/06-ast-tac/build_walk.mjs
// and check with:            node lessons/06-ast-tac/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Sizes used by the overlap check live in verify_walk.mjs (sizeOf), the same formula as
// web/lib/walk/model.ts. The plan is walk-plan.md. Every computed fact on the stage (tree
// values, types, TAC lines, tables, DAG counts, addresses, loop results, leaders) is
// recomputed independently by verify_walk.mjs.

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
const trace = (...path) => ({ do: "trace", path: path.flat() });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const copy = (id, to, as) => ({ do: "copy", id, to, as });
const tone = (ids, t) => ({ do: "tone", ids: [ids].flat(), tone: t });

// ---------- trees ----------
// A tree is a list of [id, text, x, y, parentId|null]. Nodes are chips; edges are drawn by arrow moves.
const treeEls = (nodes, o = {}) => nodes.map(([id, t, x, y]) => chip(id, t, x, y, { ...(o[id] || {}), ...(o.all || {}) }));
const edgesOf = (nodes) => nodes.filter((n) => n[4]).map(([id, , , , p]) => [p, id]);
const edgeMoves = (nodes, only) => edgesOf(nodes).filter(([p, c]) => !only || only.includes(c)).map(([p, c]) => arrow(p, c));
const ids = (nodes) => nodes.map((n) => n[0]);

// ---------- TAC listings ----------
const tacEls = (prefix, lines, x, y0, pitch, o = {}) =>
  lines.map((l, i) => code(`${prefix}${i + 1}`, l, x, y0 + i * pitch, { w: o.w ?? 330, ...(o.hidden ? H : {}) }));

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage, reveals, ...extra });
const L14 = "Lecture 14 (Lecture 14 - Lecture 21.pdf)";
const L15 = "Lecture 15 (Lecture 15 - Lecture22.pdf)";
const L18 = "Lecture 18 (Lec24_Type Checking)";
const L19 = "Lecture 19 (Lec25_ Intermediate Code Generation_Part1.pdf)";
const L23 = "Lecture 23 (Basic block and Flow Graphs.pdf)";
const L26 = "Lecture 26 (Code Generation Back End.pdf)";
const C2A = "Contest 2 Set A (2023 batch)";
const C2B = "Contest 2 Set B (2023 batch)";

// =====================================================================
// C1 · Parse tree vs AST
// =====================================================================
// Parse tree of a + b * c with E → E + T | T, T → T * F | F, F → ( E ) | id (13 nodes).
const PT = [
  ["pE0", "E", 230, 70, null],
  ["pE1", "E", 70, 180, "pE0"], ["pPl", "+", 170, 180, "pE0"], ["pT1", "T", 390, 180, "pE0"],
  ["pT2", "T", 70, 290, "pE1"], ["pT3", "T", 290, 290, "pT1"], ["pSt", "*", 390, 290, "pT1"], ["pF3", "F", 490, 290, "pT1"],
  ["pF2", "F", 70, 400, "pT2"], ["pF4", "F", 290, 400, "pT3"], ["pc", "c", 490, 400, "pF3"],
  ["pa", "a", 70, 510, "pF2"], ["pb", "b", 290, 510, "pF4"],
];
const RULES = ["E → E + T | T", "T → T * F | F", "F → ( E ) | id"];
const ruleEls = (x, y0, pitch = 60, o = {}) => RULES.map((r, i) => code(`gr${i}`, r, x, y0 + i * pitch, { w: 270, ...o }));
const AST_SLOTS = [["sPl", 790, 180], ["sA", 680, 290], ["sSt", 900, 290], ["sB", 840, 400], ["sC", 950, 400]];

C("c01", "Parse tree vs AST: drop the scaffolding",
  "An AST keeps operators as inside nodes and operands as leaves; delimiters and chain productions are dropped.",
  [
    S("c01-why", "why", "The parser leaves a big tree behind",
      st(box("w-parser", "parser: the line is correct", 230, 130, { w: 330 }),
        box("w-next1", "next: check the types", 230, 290, { w: 330, hidden: true }),
        box("w-next2", "next: write simple code", 230, 400, { w: 330, hidden: true }),
        treeEls(PT, { all: { hidden: true } }).map((e) => ({ ...e, x: e.x + 470, y: e.y })),
      ),
      [
        R("Block 06 ended with a parser that says yes: the line `a + b * c` follows the grammar. While it works, the parser builds a parse tree, with one node for every rule it used.",
          [appear(ids(PT).map((i) => i)), PT.filter((n) => n[4]).map(([id, , , , p]) => arrow(p, id))]),
        R("The next jobs, checking types and writing simple code, only care about what the line means: add a to the product of b and c. ++Thirteen nodes is a lot for that meaning.++",
          [appear("w-next1", "w-next2")]),
      ], { legacyStep: 1, source: `${L15} p. 2` }),

    S("c01-picture", "picture", "Picture a house with its scaffolding",
      st(box("pic-a", "house + scaffolding", 250, 250, { w: 280 }),
        box("pic-b", "the house", 750, 250, { w: 200, tone: "reason", hidden: true }),
        label("pic-l1", "poles and planks: needed to build", 250, 340, { w: 330 }),
        label("pic-l2", "only what you live in", 750, 340, { w: 260, hidden: true })),
      [
        R("Builders put up scaffolding to build a house: poles, planks and ladders. You cannot build the house without it.", [mark("pic-a")]),
        R("But nobody lives in the scaffolding. When the house is done, it comes down. ++It helped build the house, but it is not part of the house.++ The parse tree has scaffolding too.",
          [unmark("pic-a"), appear("pic-b", "pic-l2"), arrow("pic-a", "pic-b")], "Scaffolding hatao, ghar rakho."),
      ], { legacyStep: 5, source: "Analogy from the block 07 notes" }),

    S("c01-build1", "build", "Grow the parse tree of a + b * c",
      st(treeEls(PT, { pE0: {}, all: {} }).map((e) => (e.id === "pE0" ? e : { ...e, hidden: true })),
        ruleEls(820, 90)),
      [
        R("The grammar from block 04 and the line `a + b * c`. E starts at the top, and `E → E + T` gives it three children.",
          [mark("gr0"), appear("pE1", "pPl", "pT1"), edgeMoves(PT, ["pE1", "pPl", "pT1"])]),
        R("Under the right T, `T → T * F` gives three more. ++The `*` sits lower than the `+`: lower means worked out first.++",
          [unmark("gr0"), mark("gr1"), appear("pT3", "pSt", "pF3"), edgeMoves(PT, ["pT3", "pSt", "pF3"])]),
        R("The left E becomes T, then F, then the name `a`: `E → T`, `T → F`, `F → id`.",
          [unmark("gr1"), appear("pT2", "pF2", "pa"), edgeMoves(PT, ["pT2", "pF2", "pa"])]),
        R("The same happens over `b`, and `F → id` puts `c` under the last F. The finished tree has 13 nodes: one per rule used, one per token.",
          [appear("pF4", "pb", "pc"), edgeMoves(PT, ["pF4", "pb", "pc"])]),
      ], { legacyStep: 5, source: `${L15} pp. 2–3; the grammar of block 04` }),

    S("c01-build2", "build", "Build the meaning tree beside it",
      st(treeEls(PT),
        AST_SLOTS.map(([id, x, y]) => slot(id, "", x, y, { w: 56, hidden: true })),
        label("lb-pt", "parse tree · 13 nodes", 280, 572, { w: 220 }),
        label("lb-ast", "new tree · 5 nodes", 820, 572, { w: 200, hidden: true })),
      [
        R("Keep the parse tree on the left. Over `a` sit E, T and F. ==Each of them only passes `a` up==; none adds meaning.",
          [edgeMoves(PT), tone(["pE1", "pT2", "pF2"], "trap"), mark("pE1", "pT2", "pF2")]),
        R("So the new tree on the right keeps only `a` itself. The T and F over `b`, and the F over `c`, pass things up in the same way.",
          [unmark("pE1", "pT2", "pF2"), dim("pE1", "pT2", "pF2"), copy("pa", "sA", "aA"), tone(["pT3", "pF4", "pF3"], "trap"), dim("pT3", "pF4", "pF3")]),
        R("Now the operators. The `+` was the middle child of the top E, so it becomes the root. The `*` goes under it on the right, with `b` and `c` below. ++Operators inside, names at the leaves.++",
          [copy("pPl", "sPl", "aPl"), copy("pSt", "sSt", "aSt"), copy("pb", "sB", "aB"), copy("pc", "sC", "aC"),
            arrow("aPl", "aA"), arrow("aPl", "aSt"), arrow("aSt", "aB"), arrow("aSt", "aC"), appear("lb-ast")]),
      ], { legacyStep: 7, source: `${L15} p. 5 ("E → T → F → a: 4 nodes, 3 of them chain steps")` }),

    S("c01-build3", "build", "Brackets: the instructor's (a + b) * c",
      st(chip("qE0", "E", 270, 60), chip("qT0", "T", 270, 160),
        chip("qT1", "T", 150, 260), chip("qSt", "*", 270, 260), chip("qF2", "F", 390, 260),
        chip("qF1", "F", 150, 360), chip("qc", "c", 390, 360),
        chip("qLp", "(", 40, 460), box("qIn", "E: a + b", 150, 460, { w: 136 }), chip("qRp", ")", 260, 460),
        chip("rSt", "*", 760, 160, H), chip("rPl", "+", 660, 270, H), chip("rc", "c", 860, 270, H),
        chip("ra", "a", 600, 380, H), chip("rb", "b", 720, 380, H),
        label("q-cnt", "opened up: 18 nodes", 220, 560, { w: 210, hidden: true }),
        label("r-cnt", "new tree: 5 nodes", 730, 560, { w: 190, hidden: true })),
      [
        R("Now the instructor's `(a + b) * c`. The rule `F → ( E )` puts both brackets in the parse tree as leaves. The box stands for the `a + b` part.",
          [arrow("qE0", "qT0"), arrow("qT0", "qT1"), arrow("qT0", "qSt"), arrow("qT0", "qF2"), arrow("qT1", "qF1"), arrow("qF2", "qc"),
            arrow("qF1", "qLp"), arrow("qF1", "qIn"), arrow("qF1", "qRp"), mark("qLp", "qRp")]),
        R("Opened up, this parse tree has 18 nodes. The new tree has 5: `*` at the root, `+` below it on the left, `c` on the right.",
          [unmark("qLp", "qRp"), appear("rSt", "rPl", "rc", "ra", "rb"), arrow("rSt", "rPl"), arrow("rSt", "rc"), arrow("rPl", "ra"), arrow("rPl", "rb"), appear("q-cnt", "r-cnt")]),
        R("The brackets are gone from the new tree, ++but their effect stays: `+` sits lower than `*`, so it is worked out first.++ The shape of the tree now does the brackets' job.",
          [tone(["qLp", "qRp"], "trap"), dim("qLp", "qRp"), mark("rPl")]),
      ], { legacyStep: 6, source: `${L15} p. 3 (parse tree 18 nodes, AST 5 nodes)` }),

    S("c01-name", "name", "Name it: AST, syntax noise, chain production, delimiter",
      st(code("n-ch1", "E → T", 230, 150, { w: 160 }), code("n-ch2", "T → F", 230, 220, { w: 160 }),
        chip("n-d1", "(", 640, 185), chip("n-d2", ")", 710, 185), chip("n-d3", ";", 780, 185), chip("n-d4", "{ }", 860, 185),
        text("n-ast", "operators inside · operands at the leaves", 500, 380, { w: 520, hidden: true })),
      [
        R("The small tree is the **abstract syntax tree (AST)**: operators inside, operands (the values they work on) at the leaves. Every later phase works on it.", [appear("n-ast")]),
        R("What we removed is **syntax noise**: parts that exist only because of how the text was written. A rule whose right side is a single non-terminal, like `E → T`, is a **chain production**.", [mark("n-ch1", "n-ch2")]),
        R("Tokens that only help the parser find the structure, like `( )`, `;` and `{ }`, are **delimiters**. The AST's shape shows that structure, so they are dropped.",
          [unmark("n-ch1", "n-ch2"), mark("n-d1", "n-d2", "n-d3", "n-d4")], "Parse tree = kaise likha, AST = kya matlab."),
      ], { legacyStep: 8, source: `${L15} pp. 2, 4–5` }),

    S("c01-watch", "watchout", "Watch out: F → ( E ) is not a chain production",
      st(code("wc-ok", "E → T", 260, 160, { w: 200 }), text("wc-ok-t", "one non-terminal: a chain", 260, 240, { w: 300, tone: "reason" }),
        code("wc-no", "F → ( E )", 740, 160, { w: 200 }), text("wc-no-t", "three symbols: not a chain", 740, 240, { w: 300, tone: "trap", hidden: true }),
        text("wc-why", "the brackets are delimiters instead", 740, 310, { w: 400, hidden: true })),
      [
        R("A chain production has exactly one symbol on its right side, and that symbol is a non-terminal. `E → T` fits.", [mark("wc-ok")]),
        R("!!`F → ( E )` has three symbols on the right!!, so it is not a chain production, even though it also passes E's meaning up. Its brackets are dropped because they are delimiters. Either way, ++brackets never become AST nodes.++",
          [unmark("wc-ok"), appear("wc-no-t", "wc-why")]),
      ], { legacyStep: 7, source: "Block 07 notes, traps" }),

    S("c01-check", "check", "Check: count the AST nodes",
      st(code("ck-line", "x * (y + z)", 500, 200, { w: 260 }), text("ck-h", "same grammar as before", 500, 290, { w: 280, tone: "muted" })),
      [R("Picture the parse tree and the AST of this line. Count only the AST.")],
      {
        legacyStep: 10,
        check: {
          prompt: "How many nodes does the AST of `x * (y + z)` have?",
          options: ["5", "7", "13"],
          answer: 0,
          why: "The AST keeps operators and operands only. There are two operators, `*` and `+`, and three operands, x, y and z: 2 + 3 = 5. The brackets only made `+` sit below `*`; they never become nodes. Chain steps like E → T → F are dropped too.",
          wrong: {
            "1": "7 counts the two brackets as nodes. Brackets are delimiters: the tree's shape replaces them.",
            "2": "13 is closer to the parse tree, which keeps every rule. The AST keeps only operators and operands.",
          },
        },
      }),

    S("c01-exam", "exam", "Exam line: parse tree vs AST",
      st(text("ex1", "parse tree: every rule and token", 500, 160, { w: 420 }), text("ex2", "AST: operators inside, operands at leaves", 500, 230, { w: 500 }),
        text("ex3", "(a + b) * c → 18 nodes vs 5 nodes", 500, 320, { w: 420, tone: "muted" })),
      [
        R("[[Asked to compare: draw both trees, write both node counts, and name what was removed: the delimiters and the chain productions.]]"),
        R("For a theory question, use the instructor's line: the AST is a contraction of the parse tree, where most of the nodes for non-terminals are simply gone. AST nodes are operators plus operands, never brackets."),
      ], { legacyStep: 10, source: `${L15} pp. 2–5` }),
  ]);

// =====================================================================
// C2 · Attributes flow up: the SDD and the annotated parse tree
// =====================================================================
// Parse tree of 5 + 3 * 4 n (Lecture 14 p. 10) with L → E n, E → E + T | T, T → T * F | F, F → digit.
const VT = [
  ["vL", "L", 515, 40, null],
  ["vEa", "E", 270, 140, "vL"], ["vn", "n", 760, 140, "vL"],
  ["vEb", "E", 70, 240, "vEa"], ["vPl", "+", 210, 240, "vEa"], ["vTa", "T", 470, 240, "vEa"],
  ["vTb", "T", 70, 340, "vEb"], ["vTc", "T", 340, 340, "vTa"], ["vSt", "*", 470, 340, "vTa"], ["vFc", "F", 600, 340, "vTa"],
  ["vFb", "F", 70, 440, "vTb"], ["vFd", "F", 340, 440, "vTc"], ["v4", "4", 600, 440, "vFc"],
  ["v5", "5", 70, 540, "vFb"], ["v3", "3", 340, 540, "vFd"],
];
const VNT = ["vEa", "vEb", "vTa", "vTb", "vTc", "vFc", "vFb", "vFd"];
const vpos = Object.fromEntries(VT.map(([id, , x, y]) => [id, [x, y]]));
const vSlot = (id, o = {}) => slot(`s-${id}`, "", vpos[id][0] + 66, vpos[id][1], { w: 64, ...o });
const vVal = (id, t) => chip(`v-${id}`, t, vpos[id][0] + 66, vpos[id][1], { w: 64, tone: "reason" });
const FX = (t, o = {}) => text("fx", t, 780, 520, { w: 430, ...o });

C("c02", "Attributes flow up: the annotated parse tree",
  "An SDD attaches attributes to grammar symbols and a semantic rule to each production; synthesized attributes are computed bottom-up.",
  [
    S("c02-why", "why", "A tree that can also compute",
      st(code("w2-line", "5 + 3 * 4", 500, 150, { w: 220 }),
        text("w2-q1", "what is its value?", 500, 250, { w: 300, hidden: true }),
        text("w2-q2", "what is the type of a + b?", 500, 310, { w: 340, hidden: true }),
        text("w2-q3", "which code computes it?", 500, 370, { w: 320, hidden: true })),
      [
        R("A tree shows the shape of a line, but a compiler also has to work things out about each part: its value, its type, the code that computes it.", [appear("w2-q1", "w2-q2", "w2-q3")]),
        R("We need two things. A place on each node to keep a piece of information, and a small formula for each grammar rule saying how to fill it in. ++Then the tree can compute, part by part.++", [mark("w2-line")]),
      ], { legacyStep: 8, source: `${L14} p. 2` }),

    S("c02-picture", "picture", "Picture a family expense sheet",
      st(box("pe-k1", "Riya: 300", 200, 420, { w: 170 }), box("pe-k2", "Aman: 500", 420, 420, { w: 170 }),
        box("pe-k3", "Mom: 900", 640, 420, { w: 170 }), box("pe-k4", "Dad: 1200", 860, 420, { w: 190 }),
        box("pe-kids", "kids: 800", 310, 250, { w: 170, hidden: true }), box("pe-par", "parents: 2100", 750, 250, { w: 220, hidden: true }),
        box("pe-all", "family: 2900", 530, 90, { w: 220, tone: "reason", hidden: true })),
      [
        R("Each person in a family writes down what they spent this month. Those numbers sit at the bottom of the sheet."),
        R("Each group adds up the numbers just below it: the kids' total, the parents' total.", [appear("pe-kids", "pe-par"), arrow("pe-k1", "pe-kids"), arrow("pe-k2", "pe-kids"), arrow("pe-k3", "pe-par"), arrow("pe-k4", "pe-par")]),
        R("The family total adds the two group totals. ++Every total is worked out only from the totals just below it.++ Our tree will compute in exactly this way.",
          [appear("pe-all"), arrow("pe-kids", "pe-all"), arrow("pe-par", "pe-all")], "Neeche ke total se upar ka total."),
      ], { legacyStep: 16, source: "Analogy for this block" }),

    S("c02-build1", "build", "Values start at the leaves and climb",
      st(treeEls(VT), VNT.map((id) => vSlot(id)), FX(" ")),
      [
        R("The parse tree of `5 + 3 * 4`. On top, `L → E n`: an expression, then `n`, the newline token. Each dashed box waits for a value.",
          [edgeMoves(VT)]),
        R("Bottom left: the scanner gave `5` its number. `F → digit` copies it into F's box. Write `F.val` for F's value.",
          [copy("v5", "s-vFb", "v-vFb"), tone("v-vFb", "reason"), set("fx", "F.val = digit.lexval = 5")]),
        R("`T → F` says T's value is F's value, so 5 climbs again; `E → T` does the same.",
          [copy("v-vFb", "s-vTb", "v-vTb"), copy("v-vTb", "s-vEb", "v-vEb"), set("fx", "T.val = F.val ·  E.val = T.val")]),
        R("The 3 climbs into its F and T; the 4 into its F. ++A node gets its value only after the nodes below it.++",
          [copy("v3", "s-vFd", "v-vFd"), tone("v-vFd", "reason"), copy("v-vFd", "s-vTc", "v-vTc"), copy("v4", "s-vFc", "v-vFc"), tone("v-vFc", "reason"), set("fx", "F.val = 3 · T.val = 3 · F.val = 4")]),
      ], { legacyStep: 16, source: `${L14} pp. 9–10 (the val SDD; the annotated tree of 5+3*4)` }),

    S("c02-build2", "build", "Combine at the operators",
      st(treeEls(VT), vSlot("vTa"), vSlot("vEa"),
        ["vEb", "vTb", "vFb", "vTc", "vFd", "vFc"].map((id) => vVal(id, { vEb: "5", vTb: "5", vFb: "5", vTc: "3", vFd: "3", vFc: "4" }[id])),
        FX(" "), text("prt", "prints 17", 650, 40, { w: 130, tone: "reason", hidden: true })),
      [
        R("Now the T over `3 * 4`. Its rule is `T → T₁ * F`, where T₁ names the lower T; the formula multiplies the two values.",
          [edgeMoves(VT), mark("vTa")]),
        R("The 3 and the 4 fly into T's box and become 12.",
          [unmark("vTa"), copy("v-vTc", "s-vTa", "v-vTa"), copy("v-vFc", "s-vTa", "x-vTa"), hide("x-vTa"), set("v-vTa", "12"), set("fx", "T.val = T₁.val * F.val = 3 * 4 = 12")]),
        R("The top E has the rule `E → E₁ + T`. Its formula adds the values below it: 5 and 12 fly up and become 17.",
          [copy("v-vEb", "s-vEa", "v-vEa"), copy("v-vTa", "s-vEa", "x-vEa"), hide("x-vEa"), set("v-vEa", "17"), set("fx", "E.val = E₁.val + T.val = 5 + 12 = 17")]),
        R("Last, `L → E n` prints E's value: 17. ++Every number came from the numbers just below it++, and the tree worked out `3 * 4` before the `+`.",
          [appear("prt"), mark("v-vEa"), set("fx", "print(E.val) → 17")]),
      ], { legacyStep: 16, source: `${L14} p. 10` }),

    S("c02-name1", "name", "Name it: attribute, semantic rule, SDD",
      st(label("sd-h1", "production", 200, 40, { w: 120 }), label("sd-h2", "semantic rule", 650, 40, { w: 140, hidden: true }),
        [["L → E n", "print(E.val)"], ["E → E₁ + T", "E.val = E₁.val + T.val"], ["E → T", "E.val = T.val"], ["T → T₁ * F", "T.val = T₁.val * F.val"],
          ["T → F", "T.val = F.val"], ["F → ( E )", "F.val = E.val"], ["F → digit", "F.val = digit.lexval"]]
          .flatMap(([p, r], i) => [code(`sd-p${i}`, p, 200, 100 + i * 66, { w: 230 }), code(`sd-r${i}`, r, 650, 100 + i * 66, { w: 420 })])),
      [
        R("A piece of information attached to a grammar symbol, like `val` on E, T and F, is an **attribute**. Each rule's formula for working one out is a **semantic rule**.", [appear("sd-h2"), mark("sd-r1", "sd-r3")]),
        R("A grammar with a semantic rule for each production is a **syntax-directed definition (SDD)**. This table is the instructor's SDD for a small calculator. The token digit's own number is `digit.lexval`, given by the scanner.",
          [unmark("sd-r1", "sd-r3"), mark("sd-r6")]),
        R("A semantic rule may also do a job, like `print`. `F → ( E )` passes the bracketed part's value straight up.", [unmark("sd-r6"), mark("sd-r0", "sd-r5")]),
      ], { legacyStep: 8, source: `${L14} pp. 3–4, 9` }),

    S("c02-name2", "name", "Name it: synthesized, annotated, S-attributed, post-order",
      st(chip("sy-p", "T", 470, 140), chip("sy-pv", "12", 540, 140, { w: 64, tone: "reason" }),
        chip("sy-c1", "T", 330, 330), chip("sy-c1v", "3", 400, 330, { w: 64, tone: "reason" }),
        chip("sy-op", "*", 500, 330), chip("sy-c2", "F", 630, 330), chip("sy-c2v", "4", 700, 330, { w: 64, tone: "reason" }),
        text("sy-po", "order: children left to right, then the parent", 500, 470, { w: 540, hidden: true })),
      [
        R("An attribute worked out only from the node's children, like `val`, is a **synthesized attribute**: its value climbs up the tree.",
          [arrow("sy-p", "sy-c1"), arrow("sy-p", "sy-op"), arrow("sy-p", "sy-c2"), mark("sy-pv")]),
        R("A parse tree with every attribute value written beside its node is an **annotated parse tree**. Writing the values in is called annotating, or decorating, the tree.", [unmark("sy-pv")]),
        R("An SDD that uses only synthesized attributes is **S-attributed**. It can always be worked out bottom-up, in **post-order**: visit the children from left to right, then the node itself.",
          [appear("sy-po")], "S = synthesized, sab neeche se upar."),
      ], { legacyStep: 16, source: `${L14} pp. 5–6, 11` }),

    S("c02-watch", "watchout", "Watch out: follow the tree, not the text",
      st(label("wl2", "left to right along the text", 260, 120, { w: 300, tone: "trap" }), label("wr2", "up the tree", 740, 120, { w: 160, tone: "reason" }),
        code("wl2-1", "5 + 3 = 8", 260, 220, { w: 240 }), code("wl2-2", "8 * 4 = 32", 260, 300, { w: 240, hidden: true }),
        code("wr2-1", "3 * 4 = 12", 740, 220, { w: 240 }), code("wr2-2", "5 + 12 = 17", 740, 300, { w: 240, hidden: true }),
        text("wl2-x", "wrong", 260, 390, { w: 120, tone: "trap", hidden: true }), text("wr2-ok", "what L prints", 740, 390, { w: 200, tone: "reason", hidden: true })),
      [
        R("!!Working along the text from left to right gives 32!!: 5 + 3 first, then times 4.", [appear("wl2-2", "wl2-x")]),
        R("The annotated tree gives 17, because the `*` node sits lower and is filled first. ++The order of evaluation comes from the tree++, and the tree already holds the grammar's precedence. Always fill a node after its children.",
          [appear("wr2-2", "wr2-ok"), mark("wr2-1")]),
      ], { legacyStep: 16, source: `${L14} p. 10` }),

    S("c02-try", "try", "Try it: where a bottom-up parser runs the rules",
      st(code("try-g", "E → E + T | T,  T → T * F | F", 500, 300, { w: 560 })),
      [R("Step the SLR parser from block 06 on `id * id + id`. Each reduce row glues children into their parent. That is the moment the parent's synthesized attribute can be computed, children always first.")],
      { legacyStep: 16, widget: { kind: "grammar", ref: "expr", tab: "trace", parser: "slr", input: "id * id + id" } }),

    S("c02-check", "check", "Check: the top value",
      st(code("ck2", "2 * 3 + 4", 500, 220, { w: 220 }), text("ck2-h", "same SDD: + adds, * multiplies", 500, 310, { w: 380, tone: "muted" })),
      [R("Annotate the parse tree of this line in your head, bottom-up.")],
      {
        legacyStep: 16,
        check: {
          prompt: "In the annotated parse tree of `2 * 3 + 4`, what is the top E.val?",
          options: ["10", "14", "24"],
          answer: 0,
          why: "The `*` node sits lower, so it is filled first: T.val = 2 * 3 = 6. Then the top E adds: E.val = 6 + 4 = 10. Each value comes only from the values of the children, so the tree's shape decides the order.",
          wrong: {
            "1": "14 is 2 * (3 + 4). The grammar puts `*` lower than `+`, so 2 * 3 is computed first.",
            "2": "24 multiplies everything. The rule for `E → E₁ + T` adds E₁.val and T.val.",
          },
        },
      }),

    S("c02-exam", "exam", "Exam line: annotated parse tree",
      st(text("ex2-1", "E.val = 17", 500, 160, { w: 200, tone: "reason" }), text("ex2-2", "E.val = 5 · T.val = 12", 500, 230, { w: 320, tone: "reason" }),
        text("ex2-3", "… down to digit.lexval = 5, 3, 4", 500, 300, { w: 420, tone: "muted" })),
      [
        R("[[Asked for an annotated parse tree: draw the parse tree, then write `X.val = …` beside every non-terminal, working bottom-up from the leaves.]]"),
        R("For an MCQ, remember: a synthesized attribute uses only the children, so an S-attributed SDD is worked out in post-order. This is also why type checking walks the tree in post-order."),
      ], { legacyStep: 16, source: `${L14} pp. 10–11; ${C2A} Q5` }),
  ]);

// =====================================================================
// C3 · Inherited attributes, L-attributed SDDs, translation schemes
// =====================================================================
// real id1 , id2 , id3 (Lecture 14 pp. 12–13): D → T L, T → real, L → L1 , id | id.
const DT = [
  ["dD", "D", 355, 60, null],
  ["dT", "T", 150, 170, "dD"], ["dL", "L", 560, 170, "dD"],
  ["dkw", "real", 150, 280, "dT"], ["dL1", "L", 400, 280, "dL"], ["dc1", ",", 580, 280, "dL"], ["di3", "id3", 700, 280, "dL"],
  ["dL2", "L", 300, 390, "dL1"], ["dc2", ",", 470, 390, "dL1"], ["di2", "id2", 560, 390, "dL1"],
  ["di1", "id1", 300, 500, "dL2"],
];
const dpos = Object.fromEntries(DT.map(([id, , x, y]) => [id, [x, y]]));
const dSlot = (id) => slot(`s-${id}`, "", dpos[id][0] + 90, dpos[id][1], { w: 100 });

C("c03", "Inherited attributes and translation schemes",
  "An inherited attribute comes from the parent or the left siblings; an SDT places the action that computes it just before that symbol.",
  [
    S("c03-why", "why", "Some facts come from the side",
      st(chip("w3-kw", "real", 200, 160), chip("w3-i1", "id1", 420, 400), chip("w3-i2", "id2", 600, 400), chip("w3-i3", "id3", 780, 400),
        text("w3-t", "each name needs the type", 600, 500, { w: 320, hidden: true })),
      [
        R("In C and Java you can declare three names at once: `real id1, id2, id3`. The type word sits at the far left, before every name.", [mark("w3-kw")]),
        R("But each name needs that type in the symbol table. ++The information has to travel from the type word to the names++, not from the names upward. Values that only climb up cannot do this.",
          [unmark("w3-kw"), arrow("w3-kw", "w3-i1"), arrow("w3-kw", "w3-i2"), arrow("w3-kw", "w3-i3"), appear("w3-t")]),
      ], { legacyStep: 8, source: `${L14} p. 12` }),

    S("c03-picture", "picture", "Picture a message passed down a school bus",
      st(box("pb-1", "front seat", 160, 260, { w: 160 }), box("pb-2", "row 2", 400, 260, { w: 120 }),
        box("pb-3", "row 3", 600, 260, { w: 120 }), box("pb-4", "row 4", 800, 260, { w: 120 }),
        label("pb-l", "\"we are going to the zoo\"", 160, 350, { w: 250 })),
      [
        R("On a school bus, only the front seat hears the teacher say where the trip is going.", [mark("pb-1")]),
        R("The front seat tells row 2, row 2 tells row 3, and so on to the back. ++Each row gets the news from the row before it++, not from the rows behind it.",
          [unmark("pb-1"), arrow("pb-1", "pb-2"), arrow("pb-2", "pb-3"), arrow("pb-3", "pb-4")], "Aage wale se peeche wale tak."),
      ], { legacyStep: 8, source: "Analogy for this block" }),

    S("c03-build", "build", "The type goes up, across, then down",
      st(treeEls(DT), ["dT", "dL", "dL1", "dL2"].map(dSlot),
        label("sym-h", "symbol table", 880, 350, { w: 130 }),
        text("sym3", "id3 : real", 880, 400, { w: 120, hidden: true }), text("sym2", "id2 : real", 880, 440, { w: 120, hidden: true }), text("sym1", "id1 : real", 880, 480, { w: 120, hidden: true }),
        text("fx3", " ", 330, 570, { w: 560 })),
      [
        R("The tree of `real id1 , id2 , id3`, from `D → T L`, `T → real`, `L → L₁ , id | id`. T takes its type from the keyword.",
          [edgeMoves(DT), copy("dkw", "s-dT", "v-dT"), tone("v-dT", "reason"), set("fx3", "T.type = real")]),
        R("`D → T L` sends T's type sideways into L's box: `L.in = T.type`, the type L takes in.",
          [copy("v-dT", "s-dL", "v-dL"), set("fx3", "L.in = T.type")]),
        R("`L → L₁ , id` does two jobs: it records id3 as real in the symbol table, and passes the type down: `L₁.in = L.in`.",
          [copy("v-dL", "s-dL1", "v-dL1"), appear("sym3"), set("fx3", "addtype(id3, L.in) · L₁.in = L.in")]),
        R("One level lower the same rule records id2, and `L → id` records id1. ++The type climbed up, moved across, then travelled down++ to every name.",
          [copy("v-dL1", "s-dL2", "v-dL2"), appear("sym2"), appear("sym1"), set("fx3", "addtype(id2, …) · addtype(id1, …)")]),
      ], { legacyStep: 8, source: `${L14} pp. 12–13 (SDD with L.in; the tree of real id1, id2, id3)` }),

    S("c03-name", "name", "Name it: inherited, dependency graph, L-attributed, SDT",
      st(chip("dg1", "T.type", 140, 150), chip("dg2", "L.in", 380, 150), chip("dg3", "L₁.in", 600, 150), chip("dg4", "L₂.in", 820, 150),
        code("sdt", "D → T { L.in = T.type } L", 500, 400, { w: 520, hidden: true })),
      [
        R("A value that comes from the parent or siblings, like `L.in`, is an **inherited attribute**. `T.type` climbs: synthesized.", [mark("dg2")]),
        R("An arrow from each value to every value worked out from it gives a **dependency graph**. Any order that follows its arrows works.",
          [unmark("dg2"), arrow("dg1", "dg2"), arrow("dg2", "dg3"), arrow("dg3", "dg4")]),
        R("An SDD is **L-attributed** if every inherited value uses only the parent and the siblings to its left. Every S-attributed SDD qualifies: nothing inherited to check."),
        R("A **translation scheme (SDT)** writes each action in braces inside the production, where it must run.", [appear("sdt")], "L = left se aata hai."),
      ], { legacyStep: 8, source: `${L14} pp. 3, 6, 12, 14–18; ${C2A} Q6` }),

    S("c03-watch", "watchout", "Watch out: where the action goes",
      st(code("wa-ok", "D → T { L.in = T.type } L", 500, 160, { w: 520, tone: "reason" }),
        code("wa-no", "D → T L { L.in = T.type }", 500, 300, { w: 520, tone: "trap", hidden: true }),
        text("wa-no-t", "too late: L is already finished", 500, 380, { w: 380, tone: "trap", hidden: true })),
      [
        R("An action that computes an inherited attribute of a symbol must sit just before that symbol. Then L already knows its type when the parser starts on it.", [mark("wa-ok")]),
        R("!!Placed after L, the action runs too late!!: the names under L were already processed without a type. An action that computes the head's synthesized attribute goes at the end instead.",
          [unmark("wa-ok"), appear("wa-no", "wa-no-t")]),
      ], { legacyStep: 8, source: `${C2A} Q8; block 07 notes on past papers` }),

    S("c03-check", "check", "Check: place the action",
      st(code("ck3", "D → T L", 500, 200, { w: 200 }), text("ck3-h", "action: { L.in = T.type }", 500, 290, { w: 320, tone: "muted" })),
      [R("Decide where the action goes in this production of a translation scheme.")],
      {
        legacyStep: 8,
        check: {
          prompt: "In a translation scheme, where must `{ L.in = T.type }` go in `D → T L`?",
          options: ["Between T and L", "At the very end, after L", "Before T"],
          answer: 0,
          why: "The action computes an inherited attribute of L, so it must run before the parser starts on L. It also uses T.type, so T must be finished first. Both facts put it between T and L: `D → T { L.in = T.type } L`.",
          wrong: {
            "1": "After L is too late: the names under L would already be processed without their type.",
            "2": "Before T is too early: T.type is not known until T is finished.",
          },
        },
      }),

    S("c03-exam", "exam", "Exam line: S-attributed and L-attributed",
      st(text("ex3-1", "S-attributed: only synthesized", 500, 160, { w: 400 }), text("ex3-2", "L-attributed: inherited from parent and left only", 500, 230, { w: 560 }),
        text("ex3-3", "every S-attributed SDD is L-attributed", 500, 320, { w: 460, tone: "reason" })),
      [
        R("[[Contest 2 asked why every S-attributed SDD is also L-attributed: it uses only synthesized attributes, so the L-attributed limits on inherited ones are met automatically.]]"),
        R("It also asked where SDT actions go: an inherited attribute of a symbol is computed in an action just before that symbol, using nothing to the right of the action."),
      ], { legacyStep: 8, source: `${C2A} Q6, Q8` }),
  ]);

// =====================================================================
// C4 · Types, type expressions and equivalence
// =====================================================================
C("c04", "Types, type expressions and equivalence",
  "Types are checked statically where possible; type expressions are built from basic types with constructors; two types match by name or by structure.",
  [
    S("c04-why", "why", "Some correct-looking lines are nonsense",
      st(code("w4-a", "x = true + 5", 300, 180, { w: 300 }), code("w4-b", "n = 7(3)", 300, 270, { w: 300 }),
        text("w4-t1", "adds a yes/no to a number", 720, 180, { w: 320, tone: "trap", hidden: true }),
        text("w4-t2", "calls a number like a function", 720, 270, { w: 360, tone: "trap", hidden: true }),
        text("w4-g", "the grammar accepts both", 500, 400, { w: 300, tone: "muted" })),
      [
        R("Both lines follow the grammar, so the parser says yes. But one adds a true/false value to a number, and the other calls the number 7 as if it were a function.", [appear("w4-t1", "w4-t2")]),
        R("Every value has a kind: whole number, real number, character, true or false. ++The compiler needs rules saying which kinds fit together++, and it should catch a misfit before the program ever runs.", [mark("w4-a", "w4-b")]),
      ], { legacyStep: 11, source: `${L18} p. 2` }),

    S("c04-picture", "picture", "Picture a plug and a socket",
      st(box("pp-1", "check the plug fits, then switch on", 260, 220, { w: 420, tone: "reason" }),
        box("pp-2", "switch on, find out when the fuse blows", 740, 220, { w: 420, tone: "trap", hidden: true }),
        label("pp-l1", "before", 260, 310, { w: 80 }), label("pp-l2", "while running", 740, 310, { w: 140, hidden: true })),
      [
        R("You can check that a plug fits its socket before switching anything on. Mistakes found this way cost nothing.", [mark("pp-1")]),
        R("Or you can switch on and find out when the fuse blows. ++Some faults can only be found that way++, but most are better caught early. A compiler checks kinds of values in both ways.",
          [unmark("pp-1"), appear("pp-2", "pp-l2")], "Pehle check karo, phir switch on."),
      ], { legacyStep: 11, source: "Analogy from the block 07 notes" }),

    S("c04-build1", "build", "Before running, or while running?",
      st(code("b4-d", "int x[100];", 250, 90, { w: 300 }), code("b4-u", "x[i] = 0;", 250, 160, { w: 300 }), code("b4-e", "x = x + true;", 250, 340, { w: 300 }),
        text("b4-t1", "is i between 0 and 99? only known at run time", 500, 235, { w: 560, tone: "look", hidden: true }),
        text("b4-t2", "an array plus true: wrong, seen in the text", 500, 415, { w: 560, tone: "reason", hidden: true })),
      [
        R("Take `int x[100]`, an array of 100 whole numbers, places 0 to 99. The line `x[i] = 0` is fine only if `i` is in that range. Often `i` comes from input, so ==the compiler cannot know it yet==.",
          [appear("b4-t1")]),
        R("But `x = x + true` is wrong whatever the input is. The compiler can reject it just by reading the program. ++Checks that need no input are done before running; the rest must wait for the run.++",
          [appear("b4-t2")]),
      ], { legacyStep: 11, source: `${L18} p. 2 (int x[100]; … x[i])` }),

    S("c04-build2", "build", "Write a kind of value as a small expression",
      st(chip("b5-int", "int", 150, 120), chip("b5-real", "real", 290, 120), chip("b5-char", "char", 440, 120), chip("b5-bool", "boolean", 640, 120),
        chip("b5-rng", "0..99", 200, 260), chip("b5-i2", "int", 340, 260), chip("b5-arr", "array(0..99, int)", 300, 360, { hidden: true }),
        chip("b5-i3", "int", 620, 260), chip("b5-ptr", "pointer(int)", 660, 360, { hidden: true }),
        chip("b5-i4", "int", 560, 470), chip("b5-x", "×", 640, 470), chip("b5-i5", "int", 720, 470), text("b5-pl", "a pair of ints", 880, 470, { w: 170, hidden: true })),
      [
        R("Start with the basic kinds: `int`, `real`, `char` and `boolean`. Everything else is built from them, like a sum is built from numbers.", [mark("b5-int", "b5-real", "b5-char", "b5-bool")]),
        R("Join the range 0..99 with `int` and you get `array(0..99, int)`: our array of 100 ints.", [unmark("b5-int", "b5-real", "b5-char", "b5-bool"), group(["b5-rng", "b5-i2"], "b5-arr")]),
        R("Wrap `int` and you get `pointer(int)`: it tells where an int is stored. Put two types side by side with `×` and you get a pair: `int × int`.",
          [group(["b5-i3"], "b5-ptr"), appear("b5-pl"), mark("b5-x")]),
      ], { legacyStep: 13, source: `${L18} pp. 3–4` }),

    S("c04-build3", "build", "The kind of a function",
      st(code("b6-f", "int f(double x, char y)", 500, 90, { w: 460 }),
        chip("b6-d", "double", 300, 230, { hidden: true }), chip("b6-x", "×", 420, 230, { hidden: true }), chip("b6-c", "char", 520, 230, { hidden: true }),
        chip("b6-ar", "→", 640, 230, { hidden: true }), chip("b6-r", "int", 740, 230, { hidden: true }),
        label("b6-l1", "what goes in", 410, 310, { w: 140, hidden: true }), label("b6-l2", "what comes out", 740, 310, { w: 160, hidden: true }),
        code("b6-all", "double × char → int", 500, 430, { w: 380, tone: "reason", hidden: true })),
      [
        R("A function takes values in and gives a value back. Look at `int f(double x, char y)`: it takes a double and a char.", [appear("b6-d", "b6-x", "b6-c", "b6-l1")]),
        R("It gives back an int. Write what goes in on the left, an arrow, then what comes out.", [appear("b6-ar", "b6-r", "b6-l2")]),
        R("So f's kind is `double × char → int`, read as \"takes a double and a char, gives an int\". ++The names x and y do not matter, only their kinds.++", [appear("b6-all")]),
      ], { legacyStep: 13, source: `${L18} p. 8` }),

    S("c04-build4", "build", "When are two kinds the same?",
      st(code("b7-v", "type vector = array [1..10] of real", 500, 70, { w: 640 }), code("b7-w", "type weight = array [1..10] of real", 500, 135, { w: 640 }),
        code("b7-xy", "var x, y : vector;", 340, 215, { w: 340 }), code("b7-z", "var z : weight;", 720, 215, { w: 300 }),
        label("b7-h1", "compare the names", 260, 310, { w: 200 }), label("b7-h2", "compare the build", 740, 310, { w: 200, hidden: true }),
        text("b7-n1", "x and y: same (vector)", 260, 370, { w: 280, hidden: true }), text("b7-n2", "x and z: different", 260, 420, { w: 280, tone: "trap", hidden: true }),
        text("b7-s1", "x, y and z: all array(1..10, real)", 740, 370, { w: 400, hidden: true }), text("b7-s2", "all the same", 740, 420, { w: 200, tone: "reason", hidden: true })),
      [
        R("The instructor's example gives two names, vector and weight, to the very same build: an array of 10 reals. Then x and y are vectors and z is a weight.", [mark("b7-v", "b7-w")]),
        R("If two kinds match only when their names match, x and y are the same, ==but x and z are different==: vector is not weight.", [unmark("b7-v", "b7-w"), appear("b7-n1", "b7-n2")]),
        R("If two kinds match when they are built the same way, all three are the same: each is `array(1..10, real)`. ++The answer depends on which rule the language uses.++", [appear("b7-h2", "b7-s1", "b7-s2")]),
      ], { legacyStep: 14, source: `${L18} p. 10 (vector and weight)` }),

    S("c04-name1", "name", "Name it: static and dynamic checks, type system, type checker",
      st(box("n4-s", "before running", 280, 160, { w: 220 }), box("n4-d", "while running", 720, 160, { w: 220 }),
        box("n4-sys", "the rule book", 280, 380, { w: 220 }), box("n4-chk", "the referee", 720, 380, { w: 220 })),
      [
        R("A kind of value is called a type. A check done by the compiler before running is a **static check**. A check done while the program runs is a **dynamic check**. Type checking is mainly static.",
          [mark("n4-s", "n4-d")]),
        R("The rules that give a type to every part of a program form a **type system**. The part of the compiler that applies them is the **type checker**.",
          [unmark("n4-s", "n4-d"), mark("n4-sys", "n4-chk")]),
        R("Exam phrases: a sound type system needs no run-time type checks. A strongly typed language runs every program it accepts without type errors."),
      ], { legacyStep: 12, source: `${L18} p. 2` }),

    S("c04-name2", "name", "Name it: type expression, constructor, two kinds of equivalence",
      st(code("n5-1", "array(0..99, int)", 260, 120, { w: 340 }), code("n5-2", "pointer(int)", 260, 190, { w: 340 }), code("n5-3", "int × int", 260, 260, { w: 340 }),
        code("n5-4", "double × char → int", 260, 330, { w: 340 }), text("n5-rec", "record: a × with named fields", 740, 225, { w: 360 }),
        text("n5-eq", "vector vs weight: different by name, same by structure", 500, 470, { w: 640, hidden: true })),
      [
        R("A type written this way is a **type expression**. An operator that builds a bigger type from smaller ones (array, ×, pointer, →) is a **type constructor**. A record is a × with named parts.",
          [mark("n5-1", "n5-2", "n5-3", "n5-4")]),
        R("Two types are the same under **name equivalence** only if they have the same name. Under **structural equivalence** they are the same if they are built the same way.",
          [unmark("n5-1", "n5-2", "n5-3", "n5-4"), appear("n5-eq")], "Naam same ya banawat same?"),
        R("A type that refers to itself, like a list cell linking to another cell, cannot be compared by structure: the comparison never ends."),
      ], { legacyStep: 13, source: `${L18} pp. 3–4, 9–12` }),

    S("c04-watch", "watchout", "Watch out: what counts as a type constructor",
      st(label("w5-l", "constructors: they build types", 260, 100, { w: 320, tone: "reason" }), label("w5-r", "not types at all", 740, 100, { w: 200, tone: "trap" }),
        ["array", "×", "record", "pointer", "→"].map((t, i) => chip(`w5-c${i}`, t, 260, 170 + i * 66)),
        ["assignment", "comparison", "branch"].map((t, i) => chip(`w5-n${i}`, t, 740, 170 + i * 66, { hidden: true }))),
      [
        R("The five constructors from the lecture each take types and build a new type: array, ×, record, pointer and → for functions.", [mark("w5-c0")]),
        R("!!Assignment, comparison and branch are actions a program does!!, not types. A contest MCQ offered them next to array. ++Ask: does it take types and give back a type?++",
          [unmark("w5-c0"), appear("w5-n0", "w5-n1", "w5-n2")]),
      ], { legacyStep: 15, source: `${C2A} Q1` }),

    S("c04-check", "check", "Check: vector and weight",
      st(code("ck4-v", "type vector = array [1..10] of real", 500, 120, { w: 640 }), code("ck4-w", "type weight = array [1..10] of real", 500, 190, { w: 640 }),
        code("ck4-d", "var x : vector;  var z : weight;", 500, 290, { w: 600 })),
      [R("Use the rule that compares names, not builds.")],
      {
        legacyStep: 14,
        check: {
          prompt: "Under name equivalence, do `x` and `z` have the same type?",
          options: ["No", "Yes", "Only if the arrays are the same size"],
          answer: 0,
          why: "Name equivalence compares only the type names. x has type vector and z has type weight, so they differ, even though both names stand for array(1..10, real). Under structural equivalence the answer would be yes, because the two are built the same way.",
          wrong: {
            "1": "That is the structural answer. Name equivalence looks only at the names, and vector is not weight.",
            "2": "Name equivalence never looks inside the types, so the size does not matter.",
          },
        },
      }),

    S("c04-exam", "exam", "Exam line: type theory MCQs",
      st(text("ex4-1", "statically typed: checked mainly before running", 500, 150, { w: 560 }), text("ex4-2", "array is a type constructor", 500, 220, { w: 360 }),
        text("ex4-3", "same fields, same order: equivalent by structure", 500, 290, { w: 560 })),
      [
        R("[[Contest 2 asked three of these: a statically typed language checks types mainly before execution; array is a type constructor; two records with the same field types in the same order are equivalent under structural equivalence.]]"),
        R("Learn the vector and weight pair as the example for both kinds of equivalence, and `double × char → int` for a function type."),
      ], { legacyStep: 15, source: `${C2A} Q1, Q4, Q7; ${L18} pp. 8, 10` }),
  ]);

// =====================================================================
// C5 · Type checking bottom-up, with widening
// =====================================================================
const TA = [
  ["yEq", "=", 507, 70, null],
  ["yX", "x", 330, 190, "yEq"], ["ySt", "*", 685, 190, "yEq"],
  ["yPl", "+", 570, 310, "ySt"], ["yC", "c", 800, 310, "ySt"],
  ["yA", "a", 480, 430, "yPl"], ["yB", "b", 660, 430, "yPl"],
];
const ypos = Object.fromEntries(TA.map(([id, , x, y]) => [id, [x, y]]));
const yType = (id, t, o = {}) => chip(`t-${id}`, t, ypos[id][0] + 90, ypos[id][1], { tone: "reason", w: 100, hidden: true, ...o });

C("c05", "Type checking bottom-up, with widening",
  "The type of an expression is a synthesized attribute: check in post-order, widen int to real in mixed arithmetic, and give type_error on a misfit.",
  [
    S("c05-why", "why", "Check every part, smallest first",
      st(code("w6-s", "x = (a + b) * c", 500, 150, { w: 320 }), code("w6-d1", "a, b : int", 330, 260, { w: 220 }), code("w6-d2", "c, x : real", 670, 260, { w: 240 }),
        text("w6-q", "is this statement well typed?", 500, 380, { w: 360, hidden: true })),
      [
        R("Here is a statement and the types of its names. a and b hold whole numbers; c and x hold real numbers. Is the statement correct?", [appear("w6-q")]),
        R("To know the type of `(a + b) * c`, the type checker first needs the type of `a + b`, and for that the types of a and b. ++So it must work from the leaves of the AST upward++, like the values in C2.", [mark("w6-s")]),
      ], { legacyStep: 16, source: `${L18} pp. 5–7` }),

    S("c05-build1", "build", "Types climb the AST",
      st(treeEls(TA), yType("yX", "real"), yType("yA", "int", { w: 82 }), yType("yB", "int", { w: 82 }), yType("yC", "real"),
        yType("yPl", "int", { w: 82 }), yType("ySt", "real"), yType("yEq", "void"),
        code("d5-1", "a, b : int", 130, 330, { w: 220 }), code("d5-2", "c, x : real", 130, 400, { w: 230 }),
        text("wid", "int turned into real", 470, 250, { w: 240, tone: "reason", hidden: true }), text("fx5", " ", 500, 560, { w: 600 })),
      [
        R("Leaves first: each name looks up its type in the symbol table. a and b are int; c and x are real.",
          [edgeMoves(TA), mark("d5-1", "d5-2"), appear("t-yA", "t-yB", "t-yC", "t-yX"), set("fx5", "lookup: a int · b int · c real · x real")]),
        R("The `+` node has two int children. The lecture's rule for `+` says int and int give int.",
          [unmark("d5-1", "d5-2"), appear("t-yPl"), set("fx5", "int + int → int")]),
        R("The `*` has int on the left and real on the right. The same rule, used for `*`, gives real, and ==the int value is first turned into a real==.",
          [appear("t-ySt", "wid"), set("fx5", "int * real → real (int changed to real)")]),
        R("At the `=`, x is real and the right side is real: they match. ++A correct statement gets the type void: \"no value, no problem\".++",
          [appear("t-yEq"), set("fx5", "real = real → void")]),
      ], { legacyStep: 17, source: `${L18} pp. 6–7 (the + rule; the assignment rule)` }),

    S("c05-build2", "build", "A statement that fails",
      st(chip("zEq", "=", 500, 90), chip("zI", "i", 350, 220), chip("zPl", "+", 650, 220), chip("zX", "x", 560, 350), chip("zOne", "1", 740, 350),
        chip("u-zI", "int", 440, 220, { w: 82, tone: "reason", hidden: true }), chip("u-zX", "real", 470, 350, { w: 100, tone: "reason", hidden: true }),
        chip("u-zOne", "int", 830, 350, { w: 82, tone: "reason", hidden: true }), chip("u-zPl", "real", 750, 220, { w: 100, tone: "reason", hidden: true }),
        chip("u-zEq", "error", 610, 90, { w: 120, tone: "trap", hidden: true }), code("d6", "i : int ·  x : real", 230, 500, { w: 380 })),
      [
        R("Now `i = x + 1`, with i an int and x a real. The leaves: x is real, the constant 1 is int, and i is int.",
          [arrow("zEq", "zI"), arrow("zEq", "zPl"), arrow("zPl", "zX"), arrow("zPl", "zOne"), appear("u-zX", "u-zOne", "u-zI")]),
        R("The `+` mixes real and int, so it gives real, just like before.", [appear("u-zPl")]),
        R("At the `=`, a real value would go into an int box. !!The lecture's rule needs both types equal!!, and turning a real into an int could lose the fraction. So the checker reports an error here.",
          [appear("u-zEq"), mark("u-zI", "u-zPl")]),
      ], { legacyStep: 17, source: `${L18} p. 7; block 07 notes Example 3` }),

    S("c05-name", "name", "Name it: coercion, widening, type_error",
      st(chip("n6-i", "int", 220, 160, { w: 82 }), chip("n6-r", "real", 420, 160, { w: 100, tone: "reason" }), code("n6-c", "t = inttofloat i", 740, 160, { w: 330, hidden: true }),
        text("n6-safe", "int → real: safe, nothing lost", 300, 300, { w: 380, tone: "reason" }), text("n6-bad", "real → int: the fraction is lost", 300, 370, { w: 380, tone: "trap" }),
        chip("n6-e", "type_error", 760, 330, { tone: "trap", hidden: true })),
      [
        R("A conversion the compiler makes on its own, without the programmer asking, is a **coercion**. Changing a value to a type that can hold every value of the old one, like int to real, is **widening**.",
          [arrow("n6-i", "n6-r"), mark("n6-safe")]),
        R("The checker records the widening so that code generation later adds a conversion step such as `inttofloat`.", [unmark("n6-safe"), appear("n6-c")]),
        R("When no rule fits, the node's type is **type_error**, and the error passes up to every node above. A correct statement gets void instead.", [appear("n6-e")], "Chhota type bade mein: chalega. Bada chhote mein: error."),
      ], { legacyStep: 17, source: `${L18} pp. 3, 6–7; Notebook §4.11` }),

    S("c05-watch", "watchout", "Watch out: mixed is not wrong",
      st(code("w7-1", "int + real", 280, 180, { w: 220 }), text("w7-1t", "real (widen the int)", 280, 260, { w: 280, tone: "reason" }),
        code("w7-2", "int_var = real", 720, 180, { w: 260 }), text("w7-2t", "type_error (narrows)", 720, 260, { w: 280, tone: "trap", hidden: true }),
        code("w7-3", "true and i", 500, 400, { w: 220, hidden: true }), text("w7-3t", "type_error: and needs two booleans", 500, 470, { w: 420, tone: "trap", hidden: true })),
      [
        R("Mixing int and real in arithmetic is not an error: the int is widened and the result is real.", [mark("w7-1")]),
        R("!!Putting a real into an int variable is the error!! under the lecture's rule, because it narrows. The same goes for `and` with a number: `and` needs two booleans, so `true and i` is type_error when i is an int.",
          [unmark("w7-1"), appear("w7-2t", "w7-3", "w7-3t")]),
      ], { legacyStep: 18, source: `${L18} pp. 6–7` }),

    S("c05-check", "check", "Check: the type of a + c",
      st(code("ck5", "a + c", 500, 200, { w: 160 }), text("ck5-d", "a : int ·  c : real", 500, 290, { w: 260, tone: "muted" })),
      [R("Apply the lecture's rule for `+` to these two leaves.")],
      {
        legacyStep: 19,
        check: {
          prompt: "What is the type of `a + c` when `a : int` and `c : real`?",
          options: ["real", "int", "type_error"],
          answer: 0,
          why: "The lecture's rule for `+` gives real whenever one side is real and the other is int or real. The int value of a is widened to real first, so nothing is lost and the sum is real. Only an int on both sides gives int.",
          wrong: {
            "1": "int would drop c's fraction. Mixed int and real arithmetic gives real.",
            "2": "Mixing int and real is allowed: the int is widened. type_error is for misfits like a boolean plus a number.",
          },
        },
      }),

    S("c05-exam", "exam", "Exam line: the type of an expression",
      st(text("ex5-h", "sub-expression | rule | type", 500, 130, { w: 400, tone: "muted" }), text("ex5-1", "a + b | int + int | int", 500, 200, { w: 360 }),
        text("ex5-2", "(a + b) * c | int * real, widen | real", 500, 260, { w: 480 }), text("ex5-3", "x = … | real = real | void", 500, 320, { w: 360 })),
      [
        R("[[Asked for the type of an expression: write one row per AST node, bottom-up, as sub-expression, rule used, type. Say \"int widened to real\" where it happens.]]"),
        R("For the MCQ on why post-order suits type checking: the type is synthesized, so the child types must be ready before the parent is checked."),
      ], { legacyStep: 19, source: `${C2A} Q5; ${L18} pp. 5–7` }),
  ]);

// =====================================================================
// C6 · Three-address code
// =====================================================================
const tacRow = (prefix, tokens, x0, y, o = {}) => {
  let x = x0;
  return tokens.map((t, k) => {
    const w = Math.max(56, Array.from(t).length * 18 + 28);
    const el = chip(`${prefix}-${k}`, t, x + w / 2, y, { w, ...(o.hidden ? H : {}) });
    x += w + 8;
    return el;
  });
};
const rowIds = (prefix, n) => Array.from({ length: n }, (_, k) => `${prefix}-${k}`);

C("c06", "Three-address code: one operator a line",
  "TAC has at most one operator on the right of each instruction, x = y op z; its addresses are names, constants or compiler temporaries.",
  [
    S("c06-why", "why", "A machine does one small step at a time",
      st(code("w8-e", "x + y * 2", 500, 140, { w: 220 }), text("w8-1", "a tree: good for checking", 280, 280, { w: 300 }),
        text("w8-2", "a machine: one small step at a time", 700, 280, { w: 420, hidden: true }), text("w8-3", "so: a list of tiny steps", 500, 400, { w: 300, tone: "reason", hidden: true })),
      [
        R("The checked AST is good for checking, but a processor does not run trees. It runs one small step at a time: take two values, do one operation, keep the result.", [appear("w8-2")]),
        R("So the compiler flattens the tree into a list of tiny steps, written in a simple language that is close to machine instructions but works on any machine. ++Each step does just one operation.++", [appear("w8-3")]),
      ], { legacyStep: 20, source: `${L19} p. 2` }),

    S("c06-picture", "picture", "Picture an assembly line",
      st(box("pa-1", "worker 1: one job", 170, 250, { w: 200 }), box("pa-2", "worker 2: one job", 500, 250, { w: 200 }), box("pa-3", "worker 3: one job", 830, 250, { w: 200 }),
        label("pa-p", "half-finished part", 335, 330, { w: 180, hidden: true }), label("pa-p2", "half-finished part", 665, 330, { w: 180, hidden: true })),
      [
        R("In a car factory, each worker on the line does exactly one small job.", [mark("pa-1", "pa-2", "pa-3")]),
        R("The half-finished car is passed from worker to worker, each adding one part. ++One job per worker, and the half-finished part travels on.++ The list of steps works the same way: one operation per line.",
          [unmark("pa-1", "pa-2", "pa-3"), appear("pa-p", "pa-p2"), arrow("pa-1", "pa-2"), arrow("pa-2", "pa-3")], "Ek line, ek kaam."),
      ], { legacyStep: 20, source: "Analogy from the block 07 notes (Notebook §5.2)" }),

    S("c06-build1", "build", "x + y * 2 as two tiny steps",
      st(chip("e8-pl", "+", 200, 120), chip("e8-x", "x", 120, 250), chip("e8-st", "*", 290, 250), chip("e8-y", "y", 230, 380), chip("e8-2", "2", 350, 380),
        chip("e8-t1", "t1", 360, 250, { w: 64, tone: "reason", hidden: true }), chip("e8-t2", "t2", 270, 120, { w: 64, tone: "reason", hidden: true }),
        tacRow("e8a", ["t1", "=", "y", "*", "2"], 560, 200, H), tacRow("e8b", ["t2", "=", "x", "+", "t1"], 560, 300, H)),
      [
        R("Here is the AST of the instructor's `x + y * 2`. The `*` sits lower, so it is done first.",
          [arrow("e8-pl", "e8-x"), arrow("e8-pl", "e8-st"), arrow("e8-st", "e8-y"), arrow("e8-st", "e8-2")]),
        R("Step 1 does only the `*`. Its result needs somewhere to live, so the compiler makes up a new name for it, t1: `t1 = y * 2`.",
          [appear(rowIds("e8a", 5)), appear("e8-t1")]),
        R("Step 2 does the `+`, using t1 where the `*` was: `t2 = x + t1`. ++Each line has one operator, and t1 carries the half-finished value from line 1 to line 2.++",
          [appear(rowIds("e8b", 5)), appear("e8-t2"), mark("e8a-0", "e8b-4")]),
      ], { legacyStep: 20, source: `${L19} p. 6 (Example 1)` }),

    S("c06-build2", "build", "Three places in every line",
      st(tacRow("e9", ["t1", "=", "y", "*", "2"], 300, 200),
        label("e9-r", "result", 332, 120, { w: 80, hidden: true }), label("e9-o1", "operand", 524, 120, { w: 90, hidden: true }), label("e9-o2", "operand", 652, 120, { w: 90, hidden: true }),
        text("e9-k0", "made up by the compiler", 332, 300, { w: 270, tone: "reason", hidden: true }),
        text("e9-k1", "a name from the program", 524, 360, { w: 270, hidden: true }), text("e9-k2", "a number written in it", 652, 420, { w: 270, hidden: true })),
      [
        R("Look at the places in `t1 = y * 2`. There is one place for the result and two places for the values the operator works on, its operands. That is at most three places per line.",
          [appear("e9-r", "e9-o1", "e9-o2")]),
        R("What can fill a place? `y` is a name from the source program. `2` is a number written in the program.", [appear("e9-k1", "e9-k2"), mark("e9-2", "e9-4")]),
        R("`t1` is neither: ++the compiler made it up to hold a half-finished result.++ Those are the only three kinds of thing that can fill a place.", [unmark("e9-2", "e9-4"), appear("e9-k0"), mark("e9-0")]),
      ], { legacyStep: 21, source: `${L19} pp. 6, 9` }),

    S("c06-name1", "name", "Name it: TAC, address, temporary, newtemp",
      st(code("n8-f", "x = y op z", 500, 110, { w: 260 }),
        text("n8-a", "address: a name, a constant or a temporary", 500, 220, { w: 520, hidden: true }),
        code("n8-nt", "newtemp() → t1, t2, t3, …", 500, 330, { w: 460, hidden: true })),
      [
        R("Steps with at most one operator on the right, `x = y op z`, are **three-address code (TAC)**: machine independent, but close to machine instructions.", [mark("n8-f")]),
        R("Each place in an instruction is an **address**. An address is a name, a constant, or a **temporary**: a name the compiler makes up for a half-finished result.", [unmark("n8-f"), appear("n8-a")]),
        R("A helper called **newtemp** hands out a fresh temporary each time it is called: t1, then t2, then t3. It never reuses one.", [appear("n8-nt")], "Har naye operator ko naya t."),
      ], { legacyStep: 21, source: `${L19} pp. 2, 6, 9; Notebook §5.3` }),

    S("c06-name2", "name", "The instruction forms",
      st(code("f1", "x = y op z", 250, 80, { w: 380 }), code("f2", "x = op y   (t = minus c)", 250, 150, { w: 380 }), code("f3", "x = y   (a copy)", 250, 220, { w: 380 }),
        code("f4", "x = y[i]   x[i] = y", 230, 290, { w: 380 }), code("f5", "x = &y  x = *y  *x = y", 230, 360, { w: 380 }),
        code("f6", "goto L", 730, 80, { w: 380 }), code("f7", "if x goto L", 730, 150, { w: 380 }), code("f8", "if x relop y goto L", 730, 220, { w: 380 }),
        code("f9", "param x;  call p, n", 730, 290, { w: 380 })),
      [
        R("Lecture 19 lists the TAC forms. On the left: two operands and one operator; one operator and one operand, like `minus c`; a plain copy with no operator; array access; and addresses and pointers.", [mark("f1", "f2", "f3")]),
        R("On the right are the forms for choosing what runs next. `goto L` means carry on from the line marked L; the `if` forms do that only when a test is true. `param` and `call` call a procedure. C11 explains these in full.",
          [unmark("f1", "f2", "f3"), mark("f6", "f7", "f8")]),
      ], { legacyStep: 22, source: `${L19} p. 10` }),

    S("c06-watch", "watchout", "Watch out: one operator per line",
      st(code("w9-no", "x = a + b * c", 260, 180, { w: 280, tone: "trap" }), text("w9-no-t", "two operators: not TAC", 260, 260, { w: 280, tone: "trap" }),
        code("w9-ok1", "t1 = b * c", 740, 150, { w: 240, hidden: true }), code("w9-ok2", "t2 = a + t1", 740, 220, { w: 240, hidden: true }), code("w9-ok3", "x = t2", 740, 290, { w: 240, hidden: true })),
      [
        R("!!`x = a + b * c` has two operators!!, so it is not one TAC instruction, however natural it looks.", [mark("w9-no")]),
        R("Split it so each line has one operator, with a temporary carrying each half-finished value. ++Count the operators: that is how many lines do real work.++ The final copy `x = t2` adds a line but no operator.",
          [unmark("w9-no"), appear("w9-ok1", "w9-ok2", "w9-ok3")]),
      ], { legacyStep: 25, source: "Block 07 notes, traps" }),

    S("c06-check", "check", "Check: which operand is a constant?",
      st(code("ck6", "t3 = t1 * 8", 500, 220, { w: 240 })),
      [R("Name the kind of each address in this instruction.")],
      {
        legacyStep: 21,
        check: {
          prompt: "In `t3 = t1 * 8`, which address is a constant?",
          options: ["8", "t1", "t3"],
          answer: 0,
          why: "A constant is a number written in the program, so 8 is the constant. t1 and t3 are temporaries: names the compiler made up to hold half-finished results. A source name like x or y would be the third kind of address.",
          wrong: {
            "1": "t1 is a temporary: the compiler made it up to hold an earlier result.",
            "2": "t3 is the result place, and it is a temporary too.",
          },
        },
      }),

    S("c06-exam", "exam", "Exam line: TAC operands",
      st(text("ex6-1", "name · constant · temporary", 500, 180, { w: 360 }), text("ex6-2", "at most one operator per line", 500, 260, { w: 380 })),
      [
        R("[[Contest 2 asked which may appear as a TAC operand: a constant, a variable name or a temporary. The answer is all of these.]]"),
        R("For a definition, say: TAC is a sequence of instructions, each with at most one operator on the right and at most three addresses, written `x = y op z`."),
      ], { legacyStep: 22, source: `${C2B} Q1; ${L19} pp. 6, 9` }),
  ]);

// =====================================================================
// C7 · TAC for expressions and assignments
// =====================================================================
const GT = [
  ["gEq", "=", 300, 70, null],
  ["gX", "x", 160, 190, "gEq"], ["gPl", "+", 440, 190, "gEq"],
  ["gA", "a", 360, 310, "gPl"], ["gSt", "*", 520, 310, "gPl"],
  ["gB", "b", 460, 430, "gSt"], ["gC", "c", 580, 430, "gSt"],
];
const g1 = (o) => tacRow("g1", ["t1", "=", "b", "*", "c"], 660, 200, o);
const g2 = (o) => tacRow("g2", ["t2", "=", "a", "+", "t1"], 660, 290, o);
const g3 = (o) => tacRow("g3", ["x", "=", "t2"], 660, 380, o);
const gTag1 = (o = {}) => chip("tg-t1", "t1", 590, 310, { w: 64, tone: "reason", ...o });
const gTag2 = (o = {}) => chip("tg-t2", "t2", 510, 190, { w: 64, tone: "reason", ...o });

// x = (a + b) * c with a, b : int and c, x : real (the C5 statement).
const KT = [
  ["kEq", "=", 250, 70, null],
  ["kX", "x", 120, 190, "kEq"], ["kSt", "*", 380, 190, "kEq"],
  ["kPl", "+", 300, 310, "kSt"], ["kC", "c", 460, 310, "kSt"],
  ["kA", "a", 240, 430, "kPl"], ["kB", "b", 360, 430, "kPl"],
];
const K_TAC = ["t1 = a + b", "t2 = inttofloat t1", "t3 = t2 * c", "x = t3"];

C("c07", "TAC for expressions and assignments",
  "Walk the AST in post-order; each operator gets a newtemp and one gen line; the assignment copies the last temporary.",
  [
    S("c07-why", "why", "Lines from a tree, without guessing",
      st(code("w10-e", "x = a + b * c", 500, 150, { w: 300 }), text("w10-q", "which line comes first? which temporary goes where?", 500, 260, { w: 600, hidden: true }),
        text("w10-a", "a fixed walk of the AST answers both", 500, 340, { w: 460, tone: "reason", hidden: true })),
      [
        R("In C6 we split `x + y * 2` by eye. A compiler needs a method that works every time, for any expression, with no guessing about which line comes first.", [appear("w10-q")]),
        R("The method is a walk over the AST in a fixed order, writing one line at each operator. ++The tree's shape already holds the precedence and the brackets++, so the walk gets the order right by itself.", [appear("w10-a")]),
      ], { legacyStep: 23, source: `${L19} pp. 6–8; Notebook §5.3` }),

    S("c07-build1", "build", "Walk the tree: the first line",
      st(treeEls(GT), gTag1(H), g1(H)),
      [
        R("This is the AST of `x = a + b * c` from C1, with an `=` at the top. The compiler walks it in post-order: it finishes a node only after finishing all of the node's children, left to right.",
          [edgeMoves(GT)]),
        R("The walk visits x, a, b and c first. ++A name needs no code: it already holds its value.++ The first operator finished is `*`. newtemp gives t1, and the line `t1 = b * c` is written.",
          [trace("gX", "gA", "gB", "gC", "gSt"), appear(rowIds("g1", 5)), appear("tg-t1")]),
      ], { legacyStep: 23, source: `${C2A} Q9; Notebook §5.3` }),

    S("c07-build2", "build", "Walk on: the + and the =",
      st(treeEls(GT), gTag1(), gTag2(H), g1(), g2(H), g3(H)),
      [
        R("Next the walk finishes `+`. Its right child's value now lives in t1, so t1 fills that place: `t2 = a + t1`. ==Watch t1 light up where it is made and where it is used.==",
          [edgeMoves(GT), trace("gPl"), appear(rowIds("g2", 5)), appear("tg-t2"), mark("g1-0", "g2-4", "tg-t1")]),
        R("Last the `=`: copy t2 into x with `x = t2`. A copy has no operator, so it needs no new temporary.",
          [unmark("g1-0", "g2-4", "tg-t1"), trace("gEq"), appear(rowIds("g3", 3)), mark("g2-0", "g3-2")]),
        R("Three lines and two temporaries, one for each operator. The `*` came first because it sat lower in the tree.", [unmark("g2-0", "g3-2")], "Pehle bachche, phir parent: post-order."),
      ], { legacyStep: 25, source: `${C2A} Q9` }),

    S("c07-build3", "build", "With a recorded widening",
      st(treeEls(KT), tacEls("k", K_TAC, 730, 150, 90, { w: 380, hidden: true }),
        text("k-note", "the checker recorded: int → real here", 280, 545, { w: 450, tone: "reason", hidden: true })),
      [
        R("Back to C5's statement `x = (a + b) * c`, where a and b are int and c is real. The walk finishes `+` first: `t1 = a + b`.",
          [edgeMoves(KT), trace("kX", "kA", "kB", "kPl"), appear("k1")]),
        R("At the `*`, the type checker recorded that the int side must become real. ==That conversion gets its own line and its own temporary==: `t2 = inttofloat t1`.",
          [appear("k-note", "k2"), mark("k2")]),
        R("Now both sides are real: `t3 = t2 * c`, then `x = t3`. ++Four lines, three temporaries++: two operators plus one conversion.",
          [unmark("k2"), trace("kC", "kSt", "kEq"), appear("k3", "k4")]),
      ], { legacyStep: 24, source: "Old lesson step 24; Notebook §4.11 (inttofloat)" }),

    S("c07-name", "name", "Name it: E.addr and gen",
      st(code("n10-r1", "E → E₁ + E₂", 200, 90, { w: 250 }), text("n10-a1", "E.addr = newtemp()", 650, 70, { w: 400, hidden: true }), text("n10-a1b", "gen(E.addr = E₁.addr + E₂.addr)", 650, 112, { w: 400, hidden: true }),
        code("n10-r2", "E → ( E₁ )", 200, 200, { w: 250 }), text("n10-a2", "E.addr = E₁.addr   (no line)", 650, 200, { w: 400, hidden: true }),
        code("n10-r3", "E → id", 200, 290, { w: 250 }), text("n10-a3", "E.addr = id.name   (no line)", 650, 290, { w: 400, hidden: true }),
        code("n10-r4", "S → id = E", 200, 380, { w: 250 }), text("n10-a4", "gen(id.name = E.addr)", 650, 380, { w: 400, hidden: true }),
        text("n10-cnt", "temporaries from a tree = number of operators", 500, 480, { w: 560, tone: "reason", hidden: true })),
      [
        R("Each node keeps the name that holds its value in an attribute, **E.addr**. For a name it is the name itself; for an operator it is a fresh temporary from newtemp. A helper `gen` writes one instruction.",
          [appear("n10-a1", "n10-a1b", "n10-a2", "n10-a3", "n10-a4"), mark("n10-a1", "n10-a1b")]),
        R("Brackets just pass `E₁.addr` up and write nothing. The assignment writes the final copy. This is a synthesized SDD, so it runs in post-order, exactly the walk we watched.", [unmark("n10-a1", "n10-a1b"), mark("n10-a2", "n10-a4")]),
        R("Counting rule: from a tree, one temporary per operator. Copies and brackets make none.", [unmark("n10-a2", "n10-a4"), appear("n10-cnt")]),
      ], { legacyStep: 23, source: "Notebook §5.3 (same output as Lecture 19 pp. 6–8)" }),

    S("c07-watch", "watchout", "Watch out: the order is not the text order",
      st(label("w11-l", "option A: left to right", 260, 90, { w: 240, tone: "trap" }), label("w11-r", "option B: walk the tree", 740, 90, { w: 240, tone: "reason" }),
        tacEls("wa", ["t1 = a + b", "x = t1 * c"], 260, 170, 70, { w: 260 }), tacEls("wb", ["t1 = b * c", "t2 = a + t1", "x = t2"], 740, 170, 70, { w: 260 }),
        text("wa-r", "a=2, b=3, c=4 → x = 20", 260, 410, { w: 300, tone: "trap", hidden: true }), text("wb-r", "a=2, b=3, c=4 → x = 14", 740, 410, { w: 300, tone: "reason", hidden: true }),
        text("w11-s", "2 + 3 * 4 = 14", 500, 500, { w: 200, hidden: true })),
      [
        R("Contest 2 offered option A, which reads the line left to right. !!It computes `(a + b) * c`!!, not `a + b * c`.", [mark("wa1")]),
        R("Run both on a = 2, b = 3, c = 4. Option A gives 20; option B gives 14, and `2 + 3 * 4` is 14. ++Precedence decides the order, and the tree already holds it.++",
          [unmark("wa1"), appear("wa-r", "wb-r", "w11-s")]),
      ], { legacyStep: 25, source: `${C2A} Q9` }),

    S("c07-check", "check", "Check: count the temporaries",
      st(code("ck7", "(a + b) * (c - d) / e", 500, 200, { w: 420 }), text("ck7-h", "one temporary per binary operation", 500, 290, { w: 420, tone: "muted" })),
      [R("This is the Contest 2 puzzle, worth 2.5 marks. Picture the lines first.")],
      {
        legacyStep: 25,
        check: {
          prompt: "How many temporaries are needed for `(a + b) * (c - d) / e`?",
          options: ["4", "5", "3"],
          answer: 0,
          why: "There are four operators: +, −, * and /. Walking the tree gives one line and one temporary each: t1 = a + b, t2 = c − d, t3 = t1 * t2, t4 = t3 / e. Brackets only shape the tree and make no temporary.",
          wrong: {
            "1": "5 counts something extra, like the brackets or a final copy. Brackets and copies make no temporary.",
            "2": "3 misses one operator. Count +, −, * and /: four operators, four temporaries.",
          },
        },
      }),

    S("c07-exam", "exam", "Exam line: TAC for an expression",
      st(text("ex7-1", "1. brackets by precedence", 500, 120, { w: 360 }), text("ex7-2", "2. post-order: one temporary per operator", 500, 190, { w: 500 }),
        text("ex7-3", "3. last line: copy into the variable", 500, 260, { w: 440 })),
      [
        R("[[Asked for TAC: put in the brackets that precedence implies, walk in post-order giving each operator a new temporary, and finish with the copy into the variable. Number your lines.]]"),
        R("For `x = a + b * c` the answer is `t1 = b * c`, `t2 = a + t1`, `x = t2`. For a temporaries puzzle, count the operators."),
      ], { legacyStep: 27, source: `${C2A} Q9, B1` }),
  ]);

// =====================================================================
// C8 · Quadruples, triples, indirect triples
// =====================================================================
const Q_TAC = ["t1 = minus c", "t2 = b * t1", "t3 = minus c", "t4 = b * t3", "t5 = t2 + t4", "a = t5"];
const QUADS = [["minus", "c", "", "t1"], ["*", "b", "t1", "t2"], ["minus", "c", "", "t3"], ["*", "b", "t3", "t4"], ["+", "t2", "t4", "t5"], ["=", "t5", "", "a"]];
const TRIPLES = [["minus", "c", ""], ["*", "b", "(0)"], ["minus", "c", ""], ["*", "b", "(2)"], ["+", "(1)", "(3)"], ["=", "a", "(4)"]];
const QY = (i) => 130 + i * 66;
const qList = (o = {}) => Q_TAC.map((l, i) => code(`q${i}`, l, 170, QY(i), { w: 260, ...(o.hidden ? H : {}) }));
// Grid cells `${p}-${row}-${col}`; heads `${p}-h${col}`; row numbers `${p}-n${row}`.
function grid(p, heads, xs, filled = null, o = {}) {
  const els = heads.map((h, c) => label(`${p}-h${c}`, h, xs[c], 66, { w: 80 }));
  Q_TAC.forEach((_, r) => {
    els.push(text(`${p}-n${r}`, `(${r})`, o.numX ?? 370, QY(r), { w: 50, tone: "muted" }));
    heads.forEach((_, c) => els.push(text(`${p}-${r}-${c}`, filled ? filled[r][c] : "", xs[c], QY(r), { w: 80 })));
  });
  return els;
}
const fillRows = (p, data, rows) => rows.flatMap((r) => data[r].map((v, c) => set(`${p}-${r}-${c}`, v)));
const QX = [480, 590, 700, 820];
const IND = [35, 36, 37, 38, 39, 40];

C("c08", "Quadruples, triples and indirect triples",
  "Quadruples store op, arg1, arg2, result; triples drop the result and refer to rows by position; indirect triples add a list of pointers that sets the order.",
  [
    S("c08-why", "why", "Storing the lines inside the compiler",
      st(code("w12-1", "t2 = b * t1", 500, 140, { w: 260 }), text("w12-q", "the compiler keeps each line as a record with fields", 500, 250, { w: 600, hidden: true }),
        text("w12-q2", "how many fields, and how do lines refer to each other?", 500, 320, { w: 620, tone: "look", hidden: true })),
      [
        R("We write TAC as text, but inside the compiler each instruction is stored as a small record: the operator in one field, the operands in others.", [appear("w12-q")]),
        R("There are three ways to lay out those records. They differ in one question: ++how does a later line point at the result of an earlier line?++", [appear("w12-q2")]),
      ], { legacyStep: 28, source: `${L19} p. 11` }),

    S("c08-picture", "picture", "Picture lockers and a playlist",
      st(box("pl-1", "locker t1: your bag", 250, 160, { w: 280 }), box("pl-2", "\"the parcel from row 3\"", 750, 160, { w: 300, hidden: true }),
        box("pl-3", "playlist: song 5, song 2, song 7", 500, 380, { w: 400, tone: "reason", hidden: true })),
      [
        R("You can find a bag by its locker name, t1. Or a shop can say \"the parcel from row 3\" with no name at all.", [appear("pl-2")]),
        R("A music playlist does not copy the songs. It only lists which song plays next. ++Reorder the playlist and the songs themselves never move.++", [appear("pl-3")], "Gaane wahi, sirf list badlo."),
      ], { legacyStep: 29, source: "Analogy for this block" }),

    S("c08-build1", "build", "The lecture's line in TAC",
      st(code("q-src", "a = b * -c + b * -c", 650, 130, { w: 400 }), qList({ hidden: true }),
        text("q-n1", "minus: the minus with one operand", 650, 250, { w: 420, hidden: true }),
        text("q-n2", "the same work again for the second b * -c", 650, 330, { w: 480, hidden: true }),
        text("q-n3", "five temporaries, then the copy", 650, 410, { w: 380, tone: "reason", hidden: true })),
      [
        R("The instructor's example is `a = b * -c + b * -c`. Walking its tree, the first `-c` gives `t1 = minus c`, and the first product gives `t2 = b * t1`.", [appear("q0", "q1", "q-n1")]),
        R("The second `b * -c` repeats the same work with new temporaries: `t3 = minus c`, `t4 = b * t3`.", [appear("q2", "q3", "q-n2")]),
        R("Then `t5 = t2 + t4` adds the two products, and `a = t5` copies the result. ++Six lines: we now store them three ways.++", [appear("q4", "q5", "q-n3")]),
      ], { legacyStep: 28, source: `${L19} p. 7` }),

    S("c08-build2", "build", "Four fields: every line names its result",
      st(qList(), grid("qd", ["op", "arg1", "arg2", "result"], QX)),
      [
        R("Give each line four fields: the operator, two operands and the result. Row (0) is `minus c` into t1. The one-operand minus leaves arg2 empty.",
          [mark("q0"), fillRows("qd", QUADS, [0])]),
        R("Rows (1) to (3) follow the same pattern: `*` of b and t1 into t2, then the second minus and product.",
          [unmark("q0"), mark("q1", "q2", "q3"), fillRows("qd", QUADS, [1, 2, 3])]),
        R("Row (4) adds t2 and t4 into t5, and the copy puts t5 into a. ++Later rows find earlier results by their temporary's name.++",
          [unmark("q1", "q2", "q3"), mark("q4", "q5"), fillRows("qd", QUADS, [4, 5])]),
      ], { legacyStep: 28, source: `${L19} p. 12` }),

    S("c08-build3", "build", "Three fields: point at a row number",
      st(qList(), grid("tr", ["op", "arg1", "arg2"], QX.slice(0, 3))),
      [
        R("Now drop the result field. Row (0) is still `minus c`, but nothing names its result.", [fillRows("tr", TRIPLES, [0]), mark("q0")]),
        R("Row (1) needs the result of row (0), so arg2 holds `(0)`: \"the result of row 0\". ==No temporary names are stored at all.==",
          [unmark("q0"), fillRows("tr", TRIPLES, [1, 2, 3]), mark("tr-1-2")]),
        R("Row (4) adds the results of rows (1) and (3). Row (5) is the copy: ==a goes in arg1 and `(4)` in arg2==, because there is no result field to hold a. ++Every reference to a result is a row position.++",
          [unmark("tr-1-2"), fillRows("tr", TRIPLES, [4, 5]), mark("tr-4-1", "tr-4-2")]),
      ], { legacyStep: 29, source: `${L19} p. 13` }),

    S("c08-build4", "build", "A list that says the order",
      st(IND.map((n, i) => text(`in${i}`, `${n} → (${i})`, 170, QY(i), { w: 150 })),
        grid("it", ["op", "arg1", "arg2"], QX.slice(0, 3), TRIPLES),
        text("in-note", "the six rows did not change", 640, 560, { w: 340, tone: "reason", hidden: true })),
      [
        R("Keep the rows exactly as they are, and add a separate numbered list of pointers. The lecture happens to start it at 35: 35 points at row (0), 36 at row (1), and so on. ==The list, not the rows, says what runs first.==",
          [mark("in0", "in1", "in2", "in3", "in4", "in5")]),
        R("An optimiser wants the second `b * -c` to run first. It only rewrites the list: 35 → (2), 36 → (3), 37 → (0), 38 → (1).",
          [unmark("in0", "in1", "in2", "in3", "in4", "in5"), set("in0", "35 → (2)"), set("in1", "36 → (3)"), set("in2", "37 → (0)"), set("in3", "38 → (1)")]),
        R("Every `(1)` and `(3)` inside the rows still points at the right row. ++Nothing inside the rows was renumbered.++", [appear("in-note")]),
      ], { legacyStep: 29, source: `${L19} p. 14` }),

    S("c08-name", "name", "Name it: quadruple, triple, indirect triple",
      st(box("n12-q", "op · arg1 · arg2 · result", 500, 120, { w: 380 }), box("n12-t", "op · arg1 · arg2", 500, 260, { w: 300 }),
        box("n12-i", "pointer list + rows", 500, 400, { w: 300 })),
      [
        R("A record with the four fields op, arg1, arg2 and result is a **quadruple**. A `goto` stores its target line in the result field.", [mark("n12-q")]),
        R("A record with only op, arg1 and arg2, where results are referred to by row position, is a **triple**.", [unmark("n12-q"), mark("n12-t")]),
        R("Triples plus a separate list of pointers giving the order are **indirect triples**. An optimiser can reorder the list without renumbering any triple.",
          [unmark("n12-t"), mark("n12-i")], "Quad: 4 khaane. Triple: 3 khaane. Indirect: list alag."),
      ], { legacyStep: 29, source: `${L19} pp. 11–14` }),

    S("c08-watch", "watchout", "Watch out: (2) is a row, not a number",
      st(code("w13-a", "*   b   (2)", 300, 200, { w: 260 }), text("w13-a-t", "b times the result of row 2", 300, 280, { w: 340, tone: "reason" }),
        code("w13-b", "*   b   2", 720, 200, { w: 240, tone: "trap", hidden: true }), text("w13-b-t", "b times the number 2", 720, 280, { w: 280, tone: "trap", hidden: true })),
      [
        R("In a triple, `(2)` in brackets means the result computed by row 2.", [mark("w13-a")]),
        R("!!A plain `2` without brackets is the constant two!!, a different operand. Copy the brackets exactly, or the meaning changes. ++Moving a row also breaks every `(n)` that points at it++, which is why indirect triples exist.",
          [unmark("w13-a"), appear("w13-b", "w13-b-t")]),
      ], { legacyStep: 29, source: `${L19} p. 13; ${C2B} match E` }),

    S("c08-check", "check", "Check: three fields",
      st(text("ck8", "op · arg1 · arg2, results by position", 500, 220, { w: 460 })),
      [R("This is Contest 2 Set A Q3. Match the description to a layout.")],
      {
        legacyStep: 29,
        check: {
          prompt: "Which TAC layout uses only three fields (op, arg1, arg2) and refers to earlier results by instruction position?",
          options: ["Triples", "Quadruples", "Indirect triples"],
          answer: 0,
          why: "Triples have exactly op, arg1 and arg2, and an operand like (0) means the result of row 0. Quadruples add a fourth field, result, which names a temporary. Indirect triples keep the triples but add a separate pointer list for the order.",
          wrong: {
            "1": "Quadruples have four fields; the extra result field names a temporary.",
            "2": "Indirect triples add a separate list of pointers. The question describes the plain triples.",
          },
        },
      }),

    S("c08-exam", "exam", "Exam line: the three layouts",
      st(text("ex8-1", "quadruple: 4 fields, results by name", 500, 150, { w: 460 }), text("ex8-2", "triple: 3 fields, results by position", 500, 220, { w: 460 }),
        text("ex8-3", "indirect triples: reorder the pointer list", 500, 290, { w: 500 })),
      [
        R("[[Contest 2: three fields with positions is triples; when moving TAC lines breaks references to line numbers, use indirect triples.]]"),
        R("For a fresh expression, write the TAC first and number it from (0). Quadruples copy each line into op, arg1, arg2 and result. Triples drop result and write `(k)` wherever row k's temporary was used; the copy `a = t5` becomes `= a (4)`. Indirect triples add the pointer list."),
      ], { legacyStep: 32, source: `${C2A} Q3; ${C2B} match E; ${L19} pp. 12–14` }),
  ]);

// =====================================================================
// C9 · DAG: build a common subexpression once
// =====================================================================
const DGT = [
  ["xPl", "+", 260, 70, null],
  ["xS1", "*", 140, 190, "xPl"], ["xS2", "*", 380, 190, "xPl"],
  ["xB1", "b", 80, 310, "xS1"], ["xM1", "-", 200, 310, "xS1"], ["xB2", "b", 320, 310, "xS2"], ["xM2", "-", 440, 310, "xS2"],
  ["xC1", "c", 200, 430, "xM1"], ["xC2", "c", 440, 430, "xM2"],
];
const DAG_SLOTS = [["sxPl", 760, 70], ["sxS", 760, 190], ["sxB", 680, 310], ["sxM", 840, 310], ["sxC", 840, 430]];
const DAG_TAC = ["t1 = minus c", "t2 = b * t1", "t5 = t2 + t2", "a = t5"];

C("c09", "DAG: build a common subexpression once",
  "A DAG shares identical subtrees (mknode and mkleaf reuse an existing node), so a common subexpression is computed once; DAG nodes = unique leaves + unique operators.",
  [
    S("c09-why", "why", "The same work, done twice",
      st(tacEls("wd", Q_TAC, 300, 110, 66, { w: 260 }), text("wd-n", "lines 3 and 4 redo lines 1 and 2", 740, 240, { w: 380, tone: "trap", hidden: true })),
      [
        R("Look again at the six lines for `a = b * -c + b * -c`. Lines 3 and 4 work out `minus c` and `b * …` a second time.", [mark("wd3", "wd4"), appear("wd-n")]),
        R("The answer is the same both times, so the second copy is wasted work. ++If the tree itself knew the two parts were identical++, the code could compute them once and use the result twice.", [unmark("wd3", "wd4"), mark("wd1", "wd2")]),
      ], { legacyStep: 30, source: `${L19} p. 7` }),

    S("c09-picture", "picture", "Picture one photo in two albums",
      st(box("ph-1", "album: school", 220, 200, { w: 200 }), box("ph-2", "album: family", 780, 200, { w: 200 }),
        box("ph-p", "one photo", 500, 400, { w: 180, tone: "reason" })),
      [
        R("On a phone, one photo can sit in two albums at once. It is not copied: both albums point at the same photo.",
          [arrow("ph-1", "ph-p"), arrow("ph-2", "ph-p")]),
        R("Edit the photo once and both albums show the change. ++One thing, two places that point at it.++ A tree can share a repeated part in the same way.", [mark("ph-p")], "Ek photo, do album."),
      ], { legacyStep: 30, source: "Analogy for this block" }),

    S("c09-build1", "build", "Share the repeated part",
      st(treeEls(DGT), DAG_SLOTS.map(([id, x, y]) => slot(id, "", x, y, { w: 56, hidden: true })),
        label("dg-l1", "tree: 9 nodes", 260, 540, { w: 150 }), label("dg-l2", "shared: 5 nodes", 760, 540, { w: 170, hidden: true })),
      [
        R("Here is the tree of `b * -c + b * -c`. The two `*` subtrees are identical: b times minus c.",
          [edgeMoves(DGT), mark("xS1", "xS2")]),
        R("Build that part only once, on the right: one c, one minus, one b, one `*`.",
          [unmark("xS1", "xS2"), copy("xC1", "sxC", "yC"), copy("xM1", "sxM", "yM"), copy("xB1", "sxB", "yB"), copy("xS1", "sxS", "yS"),
            arrow("yM", "yC"), arrow("yS", "yB"), arrow("yS", "yM"), dim("xS2", "xB2", "xM2", "xC2")]),
        R("The `+` needs that product as both its left and its right operand. ++Both of its arrows point at the same node.++ The second copy is never built.",
          [copy("xPl", "sxPl", "yPl"), arrow("yPl", "yS", "left and right"), appear("dg-l2")]),
      ], { legacyStep: 30, source: `${L19} pp. 4, 7` }),

    S("c09-build2", "build", "Fewer lines from the shared version",
      st(label("dc-l", "from the tree", 230, 70, { w: 160 }), tacEls("dt", Q_TAC, 230, 130, 66, { w: 260 }),
        label("dc-r", "from the shared version", 730, 70, { w: 240 }), tacEls("dd", DAG_TAC, 730, 130, 66, { w: 260, hidden: true })),
      [
        R("From the tree we got six lines and five temporaries.", [mark("dt3", "dt4")]),
        R("From the shared version, `minus c` and `b * t1` are written once: `t1 = minus c`, `t2 = b * t1`. The `+` uses t2 twice: `t5 = t2 + t2`. Then `a = t5`.",
          [unmark("dt3", "dt4"), tone(["dt3", "dt4"], "trap"), dim("dt3", "dt4"), appear("dd1", "dd2", "dd3", "dd4"), mark("dd3")]),
        R("The lecture keeps the name t5 from the tree version, so the shared version uses t1, t2 and t5. ++Three temporaries instead of five, and the same value of a.++", [unmark("dd3")]),
      ], { legacyStep: 30, source: `${L19} p. 7` }),

    S("c09-build3", "build", "Count the nodes: the contest puzzle",
      st(code("dp-e", "(a + b) * (a + b) - (a + b)", 500, 50, { w: 520 }),
        chip("dpM", "-", 640, 140, H), chip("dpS", "*", 480, 260, H), chip("dpP", "+", 640, 380, H), chip("dpA", "a", 560, 510, H), chip("dpB", "b", 720, 510, H),
        ["1  a  (leaf)", "2  b  (leaf)", "3  + (1, 2)", "4  * (3, 3)", "5  - (4, 3)"].map((t, i) => text(`dl${i}`, t, 190, 160 + i * 60, { w: 200, hidden: true }))),
      [
        R("Contest 2 asked how many nodes the shared version of `(a + b) * (a + b) - (a + b)` has. Make each node once, from the leaves. Node 1 is a and node 2 is b.",
          [appear("dpA", "dpB", "dl0", "dl1")]),
        R("Node 3 is `+` of nodes 1 and 2. All three copies of `a + b` reuse this one node.", [appear("dpP", "dl2"), arrow("dpP", "dpA"), arrow("dpP", "dpB"), mark("dpP")]),
        R("Node 4 is `*` with node 3 on both sides. Node 5 is `-` of node 4 and node 3 again.",
          [unmark("dpP"), appear("dpS", "dl3"), arrow("dpS", "dpP", "both"), appear("dpM", "dl4"), arrow("dpM", "dpS"), arrow("dpM", "dpP")]),
        R("++Five nodes in all.++ The plain tree would have 11.", [mark("dl4")], "Jo ban chuka, dobara mat banao."),
      ], { legacyStep: 31, source: `${C2A} B4` }),

    S("c09-name", "name", "Name it: DAG, common subexpression, mknode",
      st(code("n13-1", "mknode(op, left, right)", 500, 140, { w: 460 }), code("n13-2", "mkleaf(id, entry)", 500, 220, { w: 460 }),
        text("n13-3", "first look for an identical node; reuse it if found", 500, 330, { w: 600, tone: "reason", hidden: true })),
      [
        R("A tree whose identical parts are shared is a **DAG**, a directed acyclic graph: arrows only point downward and never loop back.", []),
        R("A part that appears more than once, like `b * -c`, is a **common subexpression**. The DAG computes it once.", []),
        R("The lecture builds trees with `mknode` and `mkleaf`. If they always make a new node, you get a tree. If they first look for an identical node and return it, you get a DAG.",
          [mark("n13-1", "n13-2"), appear("n13-3")]),
      ], { legacyStep: 30, source: `${L19} pp. 4–5` }),

    S("c09-watch", "watchout", "Watch out: count each node once",
      st(text("w14-1", "plain tree: 11 nodes", 280, 160, { w: 260, tone: "trap" }), text("w14-1b", "a + b counted three times", 280, 220, { w: 300, tone: "trap" }),
        text("w14-2", "DAG: 5 nodes", 720, 160, { w: 200, tone: "reason", hidden: true }), text("w14-2b", "2 leaves + 3 operators", 720, 220, { w: 280, tone: "reason", hidden: true })),
      [
        R("!!Counting every `a + b` you see gives the plain tree's 11 nodes!!, not the DAG's.", [mark("w14-1")]),
        R("In a DAG, each leaf name appears once and each different operation appears once. ++DAG nodes = unique leaves + unique operator nodes.++ Here: a and b, then +, * and −, so 5.", [unmark("w14-1"), appear("w14-2", "w14-2b")]),
      ], { legacyStep: 31, source: `${C2A} B4; block 07 notes Example 7` }),

    S("c09-check", "check", "Check: the Set B puzzle",
      st(code("ck9", "(p - q) * (p - q) + (p - q) / r", 500, 200, { w: 600 }), text("ck9-h", "count each shared node once", 500, 290, { w: 400, tone: "muted" })),
      [R("Build the node list from the leaves, reusing every node you already have.")],
      {
        legacyStep: 31,
        check: {
          prompt: "How many nodes does the DAG of `(p - q) * (p - q) + (p - q) / r` have?",
          options: ["7", "13", "6"],
          answer: 0,
          why: "Leaves p, q and r are three nodes. `p - q` is built once and shared: one node. Then `*` of it with itself, `/` of it with r, and the `+` on top: three more. 3 + 1 + 3 = 7. The plain tree would have 13.",
          wrong: {
            "1": "13 is the plain tree, with `p - q` built three times. The DAG builds it once.",
            "2": "6 forgets a node. Count the leaves p, q, r, the shared −, then *, / and +.",
          },
        },
      }),

    S("c09-exam", "exam", "Exam line: DAG puzzles",
      st(text("ex9-1", "list nodes from the leaves: 1 a, 2 b, 3 + (1, 2), …", 500, 160, { w: 620 }), text("ex9-2", "C: re-evaluated subexpressions → build a DAG", 500, 240, { w: 560 })),
      [
        R("[[A DAG puzzle wants one number, but write the node list too, so the count can be checked: unique leaves first, then each operator once.]]"),
        R("In the match-the-column question, identical subexpressions evaluated again and again are fixed by building a DAG that checks for an existing node before making a new one."),
      ], { legacyStep: 32, source: `${C2A} B4; ${C2B} B2, match C` }),
  ]);

// =====================================================================
// C10 · Array addresses
// =====================================================================
const AX = (i) => 130 + (i - 1) * 148;
C("c10", "Array addresses",
  "Address of A[i] = base + (i − low) × width; row-major B[i][j] = base + (i × ncols + j) × width when indexed from 0.",
  [
    S("c10-why", "why", "Where does A[6] live?",
      st(code("w15-a", "x = A[6]", 500, 160, { w: 200 }), code("w15-t", "x = A[t]", 500, 260, { w: 200, hidden: true }),
        text("w15-q", "t must be a number of bytes from the start of A", 500, 360, { w: 560, tone: "look", hidden: true })),
      [
        R("A program writes `A[6]`, but memory has no idea what an array is. Memory is one long row of numbered bytes.", [mark("w15-a")]),
        R("The TAC form `x = A[t]` from C6 needs `t` to say how many bytes from the start of A the element sits. ++So the compiler must turn an index into a distance in memory.++", [unmark("w15-a"), appear("w15-t", "w15-q")]),
      ], { legacyStep: 33, source: "Notebook §5.4; Lecture 19 p. 10 (x = y[i])" }),

    S("c10-picture", "picture", "Picture houses on a street",
      st([1, 2, 3, 4].map((i) => box(`hs${i}`, `house ${i}`, 160 + (i - 1) * 220, 250, { w: 160 })),
        [1, 2, 3, 4].map((i) => label(`hl${i}`, `${1000 + (i - 1) * 4} m`, 160 + (i - 1) * 220, 330, { w: 90 }))),
      [
        R("On a new street, every plot is 4 metres wide and house 1 starts at the 1000 m mark.", [mark("hs1")]),
        R("To find house 4, count the houses before it, 3, and walk 3 × 4 = 12 metres from the start: 1012 m. ++Start, plus houses before, times plot size.++",
          [unmark("hs1"), mark("hs4")], "Pehle kitne ghar, utne plot aage."),
      ], { legacyStep: 33, source: "Analogy for this block" }),

    S("c10-build1", "build", "A one-row array: A[6]",
      st([1, 2, 3, 4, 5, 6].map((i) => chip(`ac${i}`, `A[${i}]`, AX(i), 200, { w: 100 })),
        [1, 2, 3, 4, 5, 6].map((i) => label(`aa${i}`, String(1000 + (i - 1) * 4), AX(i), 270, { w: 60, hidden: i > 1 })),
        text("a-cnt", "5 elements before A[6]", 400, 360, { w: 280, tone: "look", hidden: true }),
        code("a-f", "1000 + (6 − 1) × 4 = 1020", 500, 460, { w: 470, hidden: true })),
      [
        R("Contest 2 Set A: array A starts at address 1000, its first index is 1, and each element takes 4 bytes. A[1] sits at 1000.", [mark("ac1")]),
        R("Each element after it is 4 bytes further on: 1004, 1008, and so on.", [unmark("ac1"), appear("aa2", "aa3", "aa4", "aa5", "aa6")]),
        R("Before A[6] come five elements, A[1] to A[5]: that is 6 − 1. ==Five elements of 4 bytes are 20 bytes==, so A[6] is at 1000 + 20.",
          [tone(["ac1", "ac2", "ac3", "ac4", "ac5"], "look"), appear("a-cnt")]),
        R("Written out: 1000 + (6 − 1) × 4 = 1020. ++Start, plus how many come before, times the size of one.++", [appear("a-f"), mark("ac6", "aa6")]),
      ], { legacyStep: 33, source: `${C2A} B2` }),

    S("c10-build2", "build", "A grid stored row after row: B[2][3]",
      st([0, 1, 2].map((r) => label(`br${r}`, `row ${r}`, 70, 120 + r * 80, { w: 70 })),
        [0, 1, 2].flatMap((r) => [0, 1, 2, 3, 4].map((c) => chip(`bc${r}${c}`, `[${r}][${c}]`, 220 + c * 150, 120 + r * 80, { w: 136 }))),
        text("b-cnt", " ", 500, 380, { w: 520, tone: "look" }),
        code("b-f", "2000 + (2 × 5 + 3) × 4 = 2052", 500, 470, { w: 560, hidden: true })),
      [
        R("Set B: B has 3 rows and 5 columns, indexed from 0. Memory stores row 0 first, then row 1, then row 2. It starts at 2000 and each element takes 4 bytes.", [mark("bc23")]),
        R("Before B[2][3] come all of rows 0 and 1: two full rows of 5, so 10 elements.",
          [unmark("bc23"), tone([0, 1].flatMap((r) => [0, 1, 2, 3, 4].map((c) => `bc${r}${c}`)), "look"), set("b-cnt", "2 rows × 5 = 10 before row 2")]),
        R("In row 2, three more come before it: [2][0], [2][1], [2][2]. That makes 13.",
          [tone(["bc20", "bc21", "bc22"], "look"), set("b-cnt", "10 + 3 = 13 elements before B[2][3]")]),
        R("13 elements of 4 bytes: 2000 + (2 × 5 + 3) × 4 = 2052. ++Whole rows first, then the columns in the last row.++", [appear("b-f"), mark("bc23")]),
      ], { legacyStep: 33, source: `${C2B} B4` }),

    S("c10-name", "name", "Name it: base address, width, row-major order",
      st(code("n15-1", "A[i] is at base + (i − low) × width", 500, 150, { w: 680 }),
        code("n15-2", "B[i][j] is at base + (i × ncols + j) × width", 500, 280, { w: 820, hidden: true }),
        text("n15-3", "indexed from 0, stored row after row", 500, 360, { w: 440, tone: "muted", hidden: true })),
      [
        R("The address of the first element is the **base address**. The number of bytes one element takes is its **width**. For a one-dimensional (1-D) array whose first index is low, the address of A[i] is base + (i − low) × width.", [mark("n15-1")]),
        R("Storing a grid one whole row after another is **row-major order**. With ncols columns and indexes from 0, B[i][j] is at base + (i × ncols + j) × width.",
          [unmark("n15-1"), appear("n15-2", "n15-3")], "Row-major: poori line pehle."),
      ], { legacyStep: 34, source: "Notebook §5.4; block 07 notes on past papers" }),

    S("c10-watch", "watchout", "Watch out: subtract low",
      st(code("w16-ok", "1000 + (6 − 1) × 4 = 1020", 500, 160, { w: 470, tone: "reason" }),
        code("w16-no", "1000 + 6 × 4 = 1024", 500, 280, { w: 380, tone: "trap", hidden: true }),
        text("w16-t", "that would be A[7]", 500, 360, { w: 240, tone: "trap", hidden: true })),
      [
        R("The index counts from low, so the number of elements before A[i] is i − low, not i.", [mark("w16-ok")]),
        R("!!Forgetting to subtract low gives 1024!!, which is the address of A[7]. When the array starts at index 0, low is 0 and the formula is just base + i × width. ++Always count the elements before it.++",
          [unmark("w16-ok"), appear("w16-no", "w16-t")]),
      ], { legacyStep: 34, source: `${C2A} B2` }),

    S("c10-check", "check", "Check: a fresh address",
      st(code("ck10", "base 500 · low 1 · width 2", 500, 200, { w: 480 }), text("ck10-h", "find A[10]", 500, 290, { w: 200, tone: "muted" })),
      [R("Count the elements before A[10] first, then turn them into bytes.")],
      {
        legacyStep: 34,
        check: {
          prompt: "Array A has base address 500, first index 1, width 2 bytes. What is the address of A[10]?",
          options: ["518", "520", "510"],
          answer: 0,
          why: "Nine elements come before A[10]: A[1] to A[9], which is 10 − 1. Nine elements of 2 bytes are 18 bytes, so the address is 500 + (10 − 1) × 2 = 518.",
          wrong: {
            "1": "520 uses 10 × 2 and forgets to subtract low. That is the address of A[11].",
            "2": "510 adds the index instead of the bytes. Multiply the elements before it by the width.",
          },
        },
      }),

    S("c10-exam", "exam", "Exam line: address puzzles",
      st(text("ex10-1", "1-D: base + (i − low) × width", 500, 160, { w: 420 }), text("ex10-2", "2-D row-major: base + (i × ncols + j) × width", 500, 230, { w: 560 })),
      [
        R("[[Both Contest 2 sets had an address puzzle for 2.5 marks: write the formula with the numbers in it, then the answer, like 1000 + (6 − 1) × 4 = 1020.]]"),
        R("For a two-dimensional array, check that it is stored row-major, as in Set B's 2000 + (2 × 5 + 3) × 4 = 2052. If its indexes start at 1, subtract 1 from i and from j first."),
      ], { legacyStep: 34, source: `${C2A} B2; ${C2B} B4` }),
  ]);

// =====================================================================
// C11 · if, if-else and while: labels and jumps
// =====================================================================
const srcEls = (p, lines, x, y0, pitch, w = 330) => lines.map((l, i) => code(`${p}${i + 1}`, l, x, y0 + i * pitch, { w }));
const IF_TAC = ["if a >= b goto L1", "t1 = x + 1", "x = t1", "L1:"];
const IE_TAC = ["if a >= b goto L1", "t1 = b - a", "m = t1", "goto L2", "L1: t2 = a - b", "m = t2", "L2:"];
const WH_TAC = ["L1: if i >= n goto L2", "s = s + i", "i = i + 1", "goto L1", "L2:"];

C("c11", "if, if-else and while: labels and jumps",
  "TAC has only labels and jumps: test the inverted condition to skip code, use goto to skip the else part or to go back to the loop test.",
  [
    S("c11-why", "why", "A straight list that can skip and repeat",
      st(code("w17-if", "if (a < b) x = x + 1;", 300, 160, { w: 420 }), code("w17-wh", "while (i < n) s = s + i;", 300, 250, { w: 440 }),
        text("w17-1", "skip the body sometimes", 760, 160, { w: 280, hidden: true }), text("w17-2", "repeat the body", 760, 250, { w: 220, hidden: true }),
        text("w17-3", "TAC has no if and no while", 500, 380, { w: 340, tone: "trap", hidden: true })),
      [
        R("Real programs choose and repeat. An `if` runs its body only sometimes. A `while` runs its body again and again.", [appear("w17-1", "w17-2")]),
        R("TAC has no `if` and no `while`: it is a numbered list run from top to bottom. ++It needs a way to say \"carry on from that other line instead\".++ The `goto` forms from C6 do exactly that.", [appear("w17-3")]),
      ], { legacyStep: 41, source: `${L19} p. 10; ${L26} p. 4` }),

    S("c11-picture", "picture", "Picture a board game",
      st(box("bg-1", "square 12: go to square 30", 300, 200, { w: 340 }), box("bg-2", "square 30", 760, 200, { w: 180 }),
        box("bg-3", "if you rolled a six: go to square 40", 500, 400, { w: 460, tone: "reason", hidden: true })),
      [
        R("In a board game, you usually move forward square by square. Some squares say \"go to square 30\".", [arrow("bg-1", "bg-2")]),
        R("Some go further: \"if you rolled a six, go to square 40\". ++A numbered path, plus a few squares that send you elsewhere++, is all TAC needs to choose and repeat.", [appear("bg-3")], "Seedha chalo, kabhi kabhi chhalaang."),
      ], { legacyStep: 41, source: "Analogy for this block" }),

    S("c11-build1", "build", "if: test the opposite and skip",
      st(srcEls("is", ["if (a < b)", "    x = x + 1;"], 210, 160, 70), tacEls("if", IF_TAC, 690, 160, 70, { w: 400, hidden: true }),
        text("if-n", "a >= b is the opposite of a < b", 690, 470, { w: 400, tone: "reason", hidden: true })),
      [
        R("Take `if (a < b) x = x + 1;`. The body must run only when a < b. TAC can only say: when a test holds, carry on from another line.", [mark("is1")]),
        R("So test the opposite. When a >= b, skip the body: `if a >= b goto L1`. The name L1 marks the line just after the body.",
          [unmark("is1"), appear("if1", "if4", "if-n"), mark("if1", "if4")]),
        R("Otherwise control falls through into the body: `t1 = x + 1`, `x = t1`. ++Test the opposite, and skip the body when it holds.++",
          [unmark("if1", "if4"), appear("if2", "if3")]),
      ], { legacyStep: 41, source: "Block 07 notes Example 9 (new example, instructor's inverted style)" }),

    S("c11-build2", "build", "if-else: skip the else part too",
      st(srcEls("es", ["if (a < b)", "    m = b - a;", "else", "    m = a - b;"], 210, 110, 64), tacEls("ie", IE_TAC, 690, 90, 64, { w: 400, hidden: true }),
        text("ie-v", "a = 1 · b = 5", 210, 420, { w: 200 }), text("ie-m", "m = ?", 210, 480, { w: 200, tone: "reason" })),
      [
        R("For if-else, the opposite test sends control to L1, where the else part starts. When a < b, the then part runs instead: `t1 = b - a`, `m = t1`.",
          [appear("ie1", "ie2", "ie3", "ie5", "ie6"), mark("ie1", "ie5")]),
        R("After the then part, ==`goto L2` skips over the else part==. L2 marks the line where both paths meet again.",
          [unmark("ie1", "ie5"), appear("ie4", "ie7"), mark("ie4", "ie7")]),
        R("Run it with a = 1, b = 5. The test 1 >= 5 is false, so control falls into the then part: t1 = 4, m = 4. Then `goto L2` skips the else part. ++m = 4, and the else part never ran.++",
          [unmark("ie4", "ie7"), trace("ie1", "ie2", "ie3", "ie4", "ie7"), set("ie-m", "m = 4")]),
      ], { legacyStep: 42, source: "Block 07 notes Example 9 (trace a = 1, b = 5 → m = 4)" }),

    S("c11-build3", "build", "while: test at the top, go back at the bottom",
      st(srcEls("ws", ["while (i < n) {", "    s = s + i;", "    i = i + 1;", "}"], 210, 110, 64), tacEls("wl", WH_TAC, 690, 110, 70, { w: 420, hidden: true }),
        text("wl-v", "n = 3", 210, 420, { w: 120 }), text("wl-s", "i = 0 · s = 0", 210, 480, { w: 200, tone: "reason" })),
      [
        R("For `while (i < n)`, L1 marks the test at the top. The opposite test, `i >= n`, leaves for L2. The body ends with `goto L1`, back to the test.",
          [appear("wl1", "wl2", "wl3", "wl4", "wl5"), mark("wl1", "wl4")]),
        R("Run it with n = 3 from i = 0, s = 0. The test 0 >= 3 fails, so the body runs and `goto L1` goes back.",
          [unmark("wl1", "wl4"), trace("wl1", "wl2", "wl3", "wl4"), set("wl-s", "i = 1 · s = 0")]),
        R("Two more rounds: s becomes 1, then 3, and i reaches 3.", [trace("wl1", "wl2", "wl3", "wl4", "wl1", "wl2", "wl3", "wl4"), set("wl-s", "i = 3 · s = 3")]),
        R("Now 3 >= 3 holds, so control goes to L2 and stops repeating. ++s = 0 + 1 + 2 = 3.++", [trace("wl1", "wl5"), mark("wl-s")], "Upar test, neeche wapas."),
      ], { legacyStep: 43, source: `${L26} p. 4` }),

    S("c11-name", "name", "Name it: label, jump, conditional jump, inverted condition",
      st(code("n17-l", "L1:", 200, 140, { w: 120 }), code("n17-g", "goto L1", 500, 140, { w: 200 }), code("n17-c", "if a >= b goto L1", 500, 260, { w: 380 }),
        text("n17-i", "a < b  ↔  a >= b      i <= 10  ↔  i > 10      == ↔ !=", 500, 400, { w: 640, hidden: true })),
      [
        R("A name that marks a line, like L1, is a **label**. `goto L1` is a **jump**: control carries on from the label's line instead of the next line.", [mark("n17-l", "n17-g")]),
        R("`if a >= b goto L1` jumps only when its test holds: a **conditional jump**. Otherwise control falls through to the next line.", [unmark("n17-l", "n17-g"), mark("n17-c")]),
        R("The opposite test we used is the **inverted condition**: `<` becomes `>=`, `<=` becomes `>`, `==` becomes `!=`. The jump leaves when the source condition is false.",
          [unmark("n17-c"), appear("n17-i")]),
      ], { legacyStep: 43, source: `${L19} p. 10; ${L26} p. 4` }),

    S("c11-watch", "watchout", "Watch out: the missing goto",
      st(tacEls("mg", ["if a >= b goto L1", "t1 = b - a", "m = t1", "L1: t2 = a - b", "m = t2"], 300, 120, 64, { w: 360 }),
        text("mg-r", "a = 1, b = 5 → m = -4", 760, 250, { w: 300, tone: "trap", hidden: true }), text("mg-ok", "should be m = 4", 760, 310, { w: 220, tone: "reason", hidden: true })),
      [
        R("Here is if-else with the `goto L2` left out. When a < b, the then part runs and sets m.", [mark("mg2", "mg3")]),
        R("!!Then control falls straight through into the else part!!, which overwrites m. With a = 1, b = 5 you get m = −4 instead of 4. ++The then part must end with a jump over the else part.++",
          [unmark("mg2", "mg3"), trace("mg1", "mg2", "mg3", "mg4", "mg5"), appear("mg-r", "mg-ok")]),
      ], { legacyStep: 42, source: "Block 07 notes, control-flow patterns" }),

    S("c11-check", "check", "Check: the first line of a while",
      st(code("ck11", "while (k <= 9) { … }", 500, 200, { w: 420 })),
      [R("Write the loop test the instructor's way, with L1 at the top and L2 after the body.")],
      {
        legacyStep: 43,
        check: {
          prompt: "Which line starts the TAC for `while (k <= 9) { … }`?",
          options: ["L1: if k > 9 goto L2", "L1: if k <= 9 goto L2", "L1: if k < 9 goto L2"],
          answer: 0,
          why: "The top test must leave the loop when the source condition is false. The opposite of `k <= 9` is `k > 9`, so `L1: if k > 9 goto L2`. When k <= 9 holds, control falls through into the body.",
          wrong: {
            "1": "This leaves the loop when k <= 9 holds, the exact moment the body should run. Invert the test.",
            "2": "The opposite of `<=` is `>`, not `<`. With `<`, k = 9 would wrongly leave the loop.",
          },
        },
      }),

    S("c11-exam", "exam", "Exam line: TAC for if and while",
      st(code("ex11-1", "L1: if not C goto L2", 500, 150, { w: 420 }), code("ex11-2", "    body", 500, 220, { w: 420 }), code("ex11-3", "    goto L1", 500, 290, { w: 420 }), code("ex11-4", "L2:", 500, 360, { w: 420 })),
      [
        R("[[Asked for TAC of an if or a while: write labels at the left, test the inverted condition, then the body, then `goto` back (while) or over the else part (if-else).]]"),
        R("Check your answer by running it on small numbers, as we did: the instructor's while loop with n = 3 must give s = 3."),
      ], { legacyStep: 46, source: `${L26} p. 4` }),
  ]);

// =====================================================================
// C12 · for, do-while, &&, break and continue
// =====================================================================
const FOR_TAC = ["i = 1", "L1: if i > 10 goto L2", "s = s + i", "i = i + 1", "goto L1", "L2:"];
const DO_TAC = ["L1: s = s + i", "i = i + 1", "if i <= n goto L1"];
const AND_TAC = ["if a >= b goto L1", "if c >= d goto L1", "x = 1", "goto L2", "L1: x = 0", "L2:"];
const BC_TAC = ["i = 1", "L1: if i > 10 goto L3", "if i == 3 goto L2", "if i == 8 goto L3", "s = s + i", "L2: i = i + 1", "goto L1", "L3:"];

C("c12", "for, do-while, &&, break and continue",
  "for = init, test, body, step, goto; do-while tests at the bottom without inverting; && jumps to the false exit at once; break goes to the exit, continue to the step (for) or the test.",
  [
    S("c12-why", "why", "One pattern, a few changes",
      st(chip("w18-1", "for", 160, 200), chip("w18-2", "do-while", 360, 200), chip("w18-3", "&&", 560, 200), chip("w18-4", "break", 720, 200), chip("w18-5", "continue", 880, 200),
        text("w18-t", "all built from labels and jumps", 500, 360, { w: 400, tone: "reason", hidden: true })),
      [
        R("C11 gave the while pattern: a label on the test, an inverted test that leaves, the body, and a jump back.", [mark("w18-1", "w18-2")]),
        R("The for loop, the do-while loop, the `&&` test and the keywords that leave a loop early are all small changes to that pattern. ++Learn the while pattern well and the rest follow.++", [unmark("w18-1", "w18-2"), appear("w18-t")]),
      ], { legacyStep: 44, source: "Block 07 notes, control-flow patterns" }),

    S("c12-build1", "build", "for: init, test, body, step",
      st(code("fs1", "for (i=1; i<=10; i=i+1)", 255, 130, { w: 470 }), code("fs2", "    s = s + i;", 255, 200, { w: 470 }),
        tacEls("fl", FOR_TAC, 760, 110, 68, { w: 400, hidden: true }), text("fl-r", "run from s = 0: s = 55", 250, 420, { w: 280, tone: "reason", hidden: true })),
      [
        R("A for loop has three parts in its brackets. The first, `i = 1`, runs once, before the test, so it goes above the label.", [appear("fl1"), mark("fs1")]),
        R("Then the while pattern: L1 marks the test, and the inverted test `i > 10` leaves for L2. The body follows.", [unmark("fs1"), appear("fl2", "fl3")]),
        R("The step `i = i + 1` comes after the body, then `goto L1`. Running it from s = 0 adds 1 to 10: ++s = 55.++", [appear("fl4", "fl5", "fl6", "fl-r"), mark("fl4")]),
      ], { legacyStep: 44, source: "Block 07 notes Example 10 (new example)" }),

    S("c12-build2", "build", "do-while: body first, test at the bottom",
      st(srcEls("ds", ["do {", "    s = s + i;", "    i = i + 1;", "} while (i <= n);"], 230, 110, 64, 360), tacEls("dw", DO_TAC, 740, 140, 80, { w: 360, hidden: true }),
        text("dw-v", "i = 9 · n = 5 · s = 0", 230, 430, { w: 260 }), text("dw-s", " ", 230, 490, { w: 300, tone: "reason" })),
      [
        R("A do-while runs its body before any test. So L1 marks the first line of the body.", [appear("dw1", "dw2")]),
        R("The test sits at the bottom and goes back to L1 when the condition is true: `if i <= n goto L1`. ==This is the one pattern whose test is not inverted.==", [appear("dw3"), mark("dw3")]),
        R("Run it with i = 9 and n = 5. The body runs, s becomes 9, i becomes 10, and only then is 10 <= 5 tested. ++A do-while body always runs at least once.++",
          [unmark("dw3"), trace("dw1", "dw2", "dw3"), set("dw-s", "s = 9 · i = 10")]),
      ], { legacyStep: 45, source: "Block 07 notes Example 10 (new example)" }),

    S("c12-build3", "build", "&&: leave as soon as one test fails",
      st(srcEls("as", ["if (a < b && c < d)", "    x = 1;", "else x = 0;"], 230, 130, 70, 380), tacEls("al", AND_TAC, 740, 100, 66, { w: 380, hidden: true }),
        text("al-v", "a = 5 · b = 2", 230, 420, { w: 200 }), text("al-x", "x = ?", 230, 480, { w: 260, tone: "reason" })),
      [
        R("For `a < b && c < d`, each part gets its own inverted test. If a < b is false, the whole condition is already false, so go straight to L1, the else part.", [appear("al1", "al2"), mark("al1")]),
        R("If both tests pass, control falls through to `x = 1` and then skips the else part.", [unmark("al1"), appear("al3", "al4", "al5", "al6")]),
        R("Run it with a = 5, b = 2. The first line's test, 5 >= 2, holds, so control goes straight to L1: x = 0. ++The test `c < d` is never even looked at.++",
          [trace("al1", "al5", "al6"), set("al-x", "x = 0, c < d skipped"), mark("al2")]),
      ], { legacyStep: 47, source: `${C2B} Q4; block 07 notes Q5` }),

    S("c12-build4", "build", "Leaving early: two gotos",
      st(["for (i=1; i<=10; i=i+1) {", "  if (i==3) continue;", "  if (i==8) break;", "  s = s + i;", "}"]
        .map((l, i) => code(`bs${i + 1}`, l, 255, 110 + i * 64, { w: 470 })),
        tacEls("bc", BC_TAC, 730, 80, 62, { w: 400, hidden: true }), text("bc-r", " ", 230, 470, { w: 400, tone: "reason" })),
      [
        R("Three labels: L1 for the test, L2 for the step, L3 for the exit. Without the two `if` lines, this is the for pattern.",
          [appear("bc1", "bc2", "bc5", "bc6", "bc7", "bc8"), mark("bc2", "bc6", "bc8")]),
        R("`continue` means \"skip to the next round\". In a for loop the next round must start with the step, so it becomes `if i == 3 goto L2`.",
          [unmark("bc2", "bc6", "bc8"), appear("bc3"), mark("bc3", "bc6")]),
        R("`break` means \"leave the loop now\", so it becomes `if i == 8 goto L3`, the exit.", [unmark("bc3", "bc6"), appear("bc4"), mark("bc4", "bc8")]),
        R("Run it from s = 0: it adds 1, 2, 4, 5, 6 and 7, skipping 3 and stopping at 8. ++s = 25.++", [unmark("bc4", "bc8"), set("bc-r", "s = 1 + 2 + 4 + 5 + 6 + 7 = 25")]),
      ], { legacyStep: 49, source: "Block 07 notes Example 11 (new example)" }),

    S("c12-name", "name", "Name it: short-circuit, break, continue, backpatching",
      st(code("n18-a", "A && B", 200, 120, { w: 200 }), text("n18-a2", "A false → skip B", 200, 190, { w: 220, tone: "reason" }),
        code("n18-b", "break → goto exit", 650, 120, { w: 420 }), code("n18-c", "continue → goto step (for)", 650, 200, { w: 480 }),
        code("n18-p", "if i == 8 goto ___", 500, 400, { w: 400, hidden: true })),
      [
        R("Skipping the rest of an `&&` test as soon as one part is false is **short-circuit evaluation**. For `||`, a true first part skips the rest.", [mark("n18-a")]),
        R("**break** leaves the loop: a jump to the exit. **continue** starts the next round: a jump to the step in a for loop, or the test in a while or do-while.", [unmark("n18-a"), mark("n18-b", "n18-c")]),
        R("When writing a break's jump, the exit label may not exist yet. The compiler leaves the target blank and fills it in later: **backpatching**.",
          [unmark("n18-b", "n18-c"), appear("n18-p"), set("n18-p", "if i == 8 goto L3")], "Abhi khaali, baad mein bharo."),
      ], { legacyStep: 50, source: `${C2B} Q4, match A; block 07 notes` }),

    S("c12-watch", "watchout", "Watch out: continue in a for loop",
      st(code("w19-ok", "if i == 3 goto L2", 280, 180, { w: 360, tone: "reason" }), text("w19-ok-t", "goes to the step: i becomes 4", 280, 260, { w: 360, tone: "reason" }),
        code("w19-no", "if i == 3 goto L1", 720, 180, { w: 360, tone: "trap", hidden: true }), text("w19-no-t", "skips the step: i stays 3 forever", 720, 260, { w: 400, tone: "trap", hidden: true })),
      [
        R("In a for loop, continue must go to the step, L2, so that i moves on to 4.", [mark("w19-ok")]),
        R("!!Sending it to the test L1 skips `i = i + 1`!!: i stays 3, the test holds again, and the loop never ends. ++In a while or do-while there is no separate step++, so continue goes to the test there.",
          [unmark("w19-ok"), appear("w19-no", "w19-no-t")]),
      ], { legacyStep: 48, source: "Block 07 notes, traps" }),

    S("c12-check", "check", "Check: short-circuit &&",
      st(code("ck12", "if (A && B) …", 500, 200, { w: 300 }), text("ck12-h", "A is false", 500, 290, { w: 160, tone: "muted" })),
      [R("This is Contest 2 Set B Q4. Think about what the first test already decides.")],
      {
        legacyStep: 47,
        check: {
          prompt: "With short-circuit evaluation of `A && B`, what happens as soon as A is false?",
          options: ["Control jumps to the false exit, and B is never evaluated", "B is evaluated into a temporary, then discarded", "The program stops with an error"],
          answer: 0,
          why: "If A is false, `A && B` is false whatever B is. So the TAC for A's test jumps straight to the false exit label, and the code for B is skipped entirely. That is what short-circuit means.",
          wrong: {
            "1": "Evaluating B would waste work and could even cause an error. Short-circuit skips B completely.",
            "2": "A false condition is normal: control simply goes to the false exit, such as the else part.",
          },
        },
      }),

    S("c12-exam", "exam", "Exam line: loops, short-circuit, backpatching",
      st(text("ex12-1", "for: init · L1 test · body · L2 step · goto L1 · L3", 500, 140, { w: 620 }), text("ex12-2", "do-while: L1 body · if C goto L1", 500, 210, { w: 420 }),
        text("ex12-3", "break → exit · continue → step (for) or test", 500, 280, { w: 560 })),
      [
        R("[[Contest 2 asked what happens when A is false in `A && B` (jump to the false exit, skip B) and matched an unknown jump target with backpatching.]]"),
        R("For a written loop question, make the labels first: test, step for a for loop, and exit. Then place each break and continue on the right label."),
      ], { legacyStep: 51, source: `${C2B} Q4, match A` }),
  ]);

// =====================================================================
// C13 · Basic blocks, leaders and the flow graph
// =====================================================================
const BB = ["i = 1", "j = 1", "t1 = 10 * i", "t2 = t1 + j", "t3 = 8 * t2", "t4 = t3 - 88", "a[t4] = 0.0", "j = j + 1", "if j <= 10 goto (3)",
  "i = i + 1", "if i <= 10 goto (2)", "i = 1", "t5 = i - 1", "t6 = 88 * t5", "a[t6] = 1.0", "i = i + 1", "if i <= 10 goto (13)"];
const bbPos = (k) => (k <= 9 ? [180, 50 + (k - 1) * 60] : [620, 50 + (k - 10) * 60]);
const bbEls = () => BB.map((l, i) => { const [x, y] = bbPos(i + 1); return text(`bb${i + 1}`, `${i + 1})  ${l}`, x, y, { w: 290 }); });
const BLOCKS = [["B1", 1], ["B2", 2], ["B3", 3], ["B4", 10], ["B5", 12], ["B6", 13]];
const blockChips = (hidden) => BLOCKS.map(([b, k]) => { const [x, y] = bbPos(k); return chip(`blk${b}`, b, x + (k <= 9 ? 195 : 210), y, { w: 64, tone: "reason", ...(hidden ? H : {}) }); });
const lead = (...ks) => ks.map((k) => `bb${k}`);
const fg = {
  states: ["B1", "B2", "B3", "B4", "B5", "B6", "exit"], start: "B1", accept: [],
  edges: [["B1", "next", "B2"], ["B2", "next", "B3"], ["B3", "jump", "B3"], ["B3", "next", "B4"], ["B4", "jump", "B2"], ["B4", "next", "B5"],
    ["B5", "next", "B6"], ["B6", "jump", "B6"], ["B6", "next", "exit"]],
  layout: { B1: [130, 470], B2: [330, 470], B3: [330, 260], B4: [560, 260], B5: [560, 470], B6: [790, 470], exit: [950, 400] },
};
const CK_IE = ["if a >= b goto (5)", "t1 = b - a", "m = t1", "goto (7)", "t2 = a - b", "m = t2", "y = m"];

C("c13", "Basic blocks, leaders and the flow graph",
  "Leaders: the first instruction, every jump target, every instruction right after a jump; a block runs from a leader to just before the next; edges for jumps and fall-through.",
  [
    S("c13-why", "why", "Cut the list into straight runs",
      st(text("w20-1", "a jump in the middle of a run breaks it", 500, 200, { w: 480 }), text("w20-2", "the optimiser wants runs with no way in or out", 500, 280, { w: 540, hidden: true }),
        text("w20-3", "except at the top and the bottom", 500, 340, { w: 400, tone: "reason", hidden: true })),
      [
        R("The optimiser in block 10 improves code one stretch at a time. It needs stretches where it knows exactly how control arrives and leaves.", [mark("w20-1")]),
        R("Jumps make that hard: a goto can land in the middle of a stretch, and a test can leave from the middle. ++So we cut the TAC into runs that are entered only at the top and left only at the bottom.++", [unmark("w20-1"), appear("w20-2", "w20-3")]),
      ], { legacyStep: 35, source: `${L23} p. 1` }),

    S("c13-picture", "picture", "Picture a road with no junctions",
      st(box("rd-1", "junction", 160, 250, { w: 150 }), box("rd-2", "straight road, no turnings", 500, 250, { w: 320, tone: "reason" }), box("rd-3", "junction", 840, 250, { w: 150 })),
      [
        R("Think of a road between two junctions. Once you turn onto it, there is no turning off until the next junction.", [arrow("rd-1", "rd-2"), arrow("rd-2", "rd-3")]),
        R("Junctions are where stretches begin and end. ++In TAC, the junctions are the jumps and the lines they land on.++", [mark("rd-1", "rd-3")], "Jahan jump, wahan naya hissa."),
      ], { legacyStep: 35, source: "Analogy from the block 07 notes (Notebook §5.5)" }),

    S("c13-build1", "build", "The instructor's listing and its jumps",
      st(bbEls(), text("bb-note", " ", 790, 545, { w: 400, tone: "look" })),
      [
        R("This is the instructor's 17-line listing. It fills a 10 by 10 grid with zeros, then puts ones on the diagonal. Three lines can send control elsewhere: 9, 11 and 17. Here `goto (3)` means go to line 3.",
          [mark("bb9", "bb11", "bb17"), set("bb-note", "jumps: lines 9, 11, 17")]),
        R("Each names the line it goes to. Line 9 goes back to line 3, line 11 to line 2, and line 17 to line 13. ++Those lines can be reached from somewhere other than the line above them.++",
          [unmark("bb9", "bb11", "bb17"), mark("bb3", "bb2", "bb13"), set("bb-note", "they land on lines 3, 2, 13")]),
      ], { legacyStep: 35, source: `${L23} pp. 1–2` }),

    S("c13-build2", "build", "Three rules find where each run starts",
      st(bbEls(), text("bb-note", " ", 790, 545, { w: 400, tone: "look" })),
      [
        R("Rule 1: the first line of the program starts a run. That is line 1.", [tone("bb1", "look"), set("bb-note", "rule 1: line 1")]),
        R("Rule 2: every line that some jump lands on starts a run: lines 3, 2 and 13.", [tone(lead(3, 2, 13), "look"), set("bb-note", "rule 2: lines 3, 2, 13")]),
        R("Rule 3: every line right after a jump starts a run, because the jump may have gone elsewhere. After 9 comes 10, after 11 comes 12. Nothing comes after 17, the last line.",
          [tone(lead(10, 12), "look"), set("bb-note", "rule 3: lines 10, 12")]),
        R("Sorted: 1, 2, 3, 10, 12, 13. ++Six starting lines, so six runs.++", [mark(lead(1, 2, 3, 10, 12, 13)), set("bb-note", "starts: 1, 2, 3, 10, 12, 13")]),
      ], { legacyStep: 36, source: `${L23} p. 1` }),

    S("c13-build3", "build", "Cut the listing into runs",
      st(bbEls().map((e) => ([1, 2, 3, 10, 12, 13].includes(Number(e.id.slice(2))) ? { ...e, tone: "look" } : e)), blockChips(true),
        text("bb-note", " ", 790, 545, { w: 400, tone: "reason" })),
      [
        R("Each run starts at one starting line and stops just before the next one. B1 is line 1 alone, and B2 is line 2 alone.",
          [appear("blkB1", "blkB2"), set("bb-note", "B1 = 1 · B2 = 2")]),
        R("B3 runs from line 3 to line 9: the inner work and its test.", [appear("blkB3"), mark(lead(3, 9)), set("bb-note", "B3 = 3 to 9")]),
        R("B4 is lines 10 and 11, B5 is line 12, and B6 runs from 13 to the end, line 17. ++Every line belongs to exactly one run.++",
          [unmark(lead(3, 9)), appear("blkB4", "blkB5", "blkB6"), set("bb-note", "B4 = 10–11 · B5 = 12 · B6 = 13–17")]),
      ], { legacyStep: 37, source: `${L23} pp. 1–2` }),

    S("c13-build4", "build", "Connect the runs",
      { kind: "automaton", ref: "flow", hidden: ["B2", "B3", "B4", "B5", "B6", "exit", "B1->B2", "B2->B3", "B3->B3", "B3->B4", "B4->B2", "B4->B5", "B5->B6", "B6->B6", "B6->exit"] },
      [
        R("Draw each run as a circle; the start arrow marks where the program enters. B1 falls through to B2, and B2 to B3: there is no jump between them.",
          [appear("B2", "B3", "B1->B2", "B2->B3")]),
        R("B3 ends with `if j <= 10 goto (3)`: one arrow back to its own start, one to B4 when the test fails. B4 jumps back to B2 or falls through.",
          [appear("B4", "B3->B3", "B3->B4", "B4->B2")]),
        R("Then B4 to B5, B5 to B6, B6 back to itself, and B6 to the exit. ++An arrow for every jump, and one for every fall-through.++",
          [appear("B5", "B6", "exit", "B4->B5", "B5->B6", "B6->B6", "B6->exit")]),
      ], { legacyStep: 38, source: `${L23} pp. 2–3` }),

    S("c13-name", "name", "Name it: basic block, leader, flow graph",
      st(text("n20-1", "starts: 1, 2, 3, 10, 12, 13", 500, 140, { w: 360 }), text("n20-2", "runs: B1 … B6", 500, 210, { w: 200 }),
        text("n20-3", "{B3}, {B6}, {B2, B3, B4}: a way back to the entry", 500, 330, { w: 660, hidden: true })),
      [
        R("A longest run of TAC entered only at its top and left only at its bottom is a **basic block**. Its first line, found by the three rules, is its **leader**.", [mark("n20-1")]),
        R("Blocks joined by arrows form a **flow graph**. The lecture adds ENTRY and EXIT nodes, and rewrites jumps to block names, like `goto B3`.", [unmark("n20-1"), mark("n20-2")]),
        R("Blocks with one entry and a way back to it form a loop: {B3}, {B6}, {B2, B3, B4}. B2 alone is not one.", [unmark("n20-2"), appear("n20-3")], "Pehla, jahan jump aaye, aur jump ke baad wala."),
      ], { legacyStep: 39, source: `${L23} pp. 1–4` }),

    S("c13-watch", "watchout", "Watch out: two easy misses",
      st(code("w21-1", "if j <= 10 goto (3)", 280, 150, { w: 400 }), text("w21-1t", "the next line is a leader too", 280, 230, { w: 360, tone: "reason" }),
        code("w21-2", "goto L2", 720, 150, { w: 200 }), text("w21-2t", "no arrow to the next block", 720, 230, { w: 320, tone: "trap", hidden: true })),
      [
        R("A conditional jump ends its block too. The line after it is a leader by rule 3, even though control often falls through to it.", [mark("w21-1")]),
        R("!!A block that ends with a plain `goto` has no fall-through arrow!!: control never reaches the next line from it. ++Only conditional jumps get both arrows.++",
          [unmark("w21-1"), appear("w21-2t"), mark("w21-2")]),
      ], { legacyStep: 39, source: "Block 07 notes, traps" }),

    S("c13-check", "check", "Check: leaders of an if-else",
      st(CK_IE.map((l, i) => text(`ck13-${i + 1}`, `${i + 1})  ${l}`, 500, 90 + i * 60, { w: 330 }))),
      [R("Apply the three rules to this if-else listing.")],
      {
        legacyStep: 40,
        check: {
          prompt: "Which lines are the leaders of this listing?",
          options: ["1, 2, 5, 7", "1, 5, 7", "1, 2, 4, 5"],
          answer: 0,
          why: "Rule 1 gives line 1. The jumps on lines 1 and 4 land on lines 5 and 7, so rule 2 gives 5 and 7. Rule 3 adds the line after each jump: 2 after line 1, and 5 after line 4. Sorted: 1, 2, 5, 7.",
          wrong: {
            "1": "This misses rule 3: line 2 comes right after the conditional jump on line 1, so it is a leader.",
            "2": "Line 4 is a jump, not a target, and line 7 is the target of `goto (7)`. Rule 2 makes 7 a leader.",
          },
        },
      }),

    S("c13-exam", "exam", "Exam line: leaders, blocks, flow graph",
      st(text("ex13-1", "leaders, with the rule beside each", 500, 140, { w: 440 }), text("ex13-2", "a block table: B1 = 1, B2 = 2, B3 = 3–9, …", 500, 210, { w: 540 }),
        text("ex13-3", "the flow graph with ENTRY, EXIT and the loops", 500, 280, { w: 560 })),
      [
        R("[[The likely long question gives a TAC listing: list the leaders with the rule used for each, write the block table, and draw the flow graph with ENTRY and EXIT.]]"),
        R("Then rewrite each `goto (n)` as `goto Bk`, and name the loops, such as {B2, B3, B4} with entry B2."),
      ], { legacyStep: 40, source: `${L23} pp. 1–4; block 07 notes` }),
  ]);

// =====================================================================
// C14 · Recap and the exam card
// =====================================================================
C("c14", "Recap and the exam card",
  "AST, attributes, types, TAC with its tables and DAG, addresses, jumps and basic blocks: one recipe each.",
  [
    S("c14-recap1", "recap", "Recap: trees and attributes",
      st(code("rc1", "parse tree → AST", 500, 110, { w: 380 }), code("rc2", "attributes · semantic rules · SDD", 500, 200, { w: 600 }),
        code("rc3", "synthesized ↑   inherited ← ↓", 500, 290, { w: 560 }), code("rc4", "types: int, array(I, T), D → R", 500, 380, { w: 560 })),
      [R("The AST drops syntax noise: delimiters and chain productions. An SDD gives each production a semantic rule for its attributes. Synthesized attributes climb from the children, in post-order; inherited ones come from the parent or a sibling (only a left sibling in an L-attributed SDD). Types are written as type expressions and checked bottom-up, with int widened to real in mixed arithmetic and type_error on a misfit.")],
      { legacyStep: 51 }),
    S("c14-recap2", "recap", "Recap: from tree to TAC and blocks",
      st(code("rd1", "t1 = b * c   (one operator)", 500, 90, { w: 560 }), code("rd2", "quadruple · triple · indirect", 500, 170, { w: 560 }),
        code("rd3", "DAG: share, count once", 500, 250, { w: 560 }), code("rd4", "base + (i − low) × width", 500, 330, { w: 560 }),
        code("rd5", "if not C goto L · goto L1", 500, 410, { w: 560 }), code("rd6", "leaders → blocks → flow graph", 500, 490, { w: 560 })),
      [R("A post-order walk gives each operator a newtemp and one TAC line. The lines are stored as quadruples, triples or indirect triples. A DAG builds each common subexpression once. An array element sits at base plus elements before times width. Control flow becomes labels and jumps with inverted tests, and leaders cut the TAC into basic blocks for the flow graph.")],
      { legacyStep: 51 }),
    S("c14-exam", "exam", "Exam card: block 07",
      st(text("e1", "TAC: precedence, post-order, newtemp, final copy", 500, 70, { w: 600 }),
        text("e2", "temporaries = operators · DAG nodes = unique leaves + unique operators", 500, 140, { w: 720, hidden: true }),
        text("e3", "address: base + (elements before) × width", 500, 210, { w: 560, hidden: true }),
        text("e4", "loops: labels, inverted test, body, goto back", 500, 280, { w: 600, hidden: true }),
        text("e5", "leaders: first · targets · after jumps", 500, 350, { w: 520, hidden: true }),
        text("e6", "MCQs: triples, static, post-order, array, structural", 500, 420, { w: 640, hidden: true })),
      [
        R("[[Contest 2 drew many of its questions from this block. For TAC: precedence, post-order, a newtemp per operator, then the copy.]]", [appear("e2")]),
        R("For the 2.5-mark puzzles, write the working: the TAC lines, the DAG node list, or the address formula with numbers in it.", [appear("e3")]),
        R("For a long question: loop TAC with labels and inverted tests, then leaders with rules, a block table and the flow graph. Revise the MCQ facts on the card's bottom line.",
          [appear("e4", "e5", "e6")], "Har answer mein working likho."),
      ], { legacyStep: 51, source: `${C2A}; ${C2B}; block 07 notes` }),
  ]);

// ---------- glossary ----------
const glossary = {
  "abstract syntax tree (AST)": "A tree that keeps only the meaning of the code: operators are inside nodes and operands are leaves. Every phase after the parser works on it.",
  "syntax noise": "Parts of the parse tree that exist only because of how the text was written: delimiters and chain productions.",
  "chain production": "A rule whose right side is a single non-terminal and nothing else, like E → T. It adds no meaning.",
  "delimiter": "A token whose only job is to help the parser find structure, like ( ), ;, { } or a comma. Dropped from the AST.",
  "attribute": "A piece of information attached to a grammar symbol, like E.val or T.type.",
  "semantic rule": "The formula attached to a production that says how to compute an attribute, like E.val = E₁.val + T.val.",
  "syntax-directed definition (SDD)": "A grammar with a set of semantic rules attached to each production.",
  "synthesized attribute": "An attribute computed only from the attributes of the node's children (and the node itself). Its value climbs up the tree.",
  "annotated parse tree": "A parse tree with the value of every attribute written beside its node.",
  "S-attributed": "An SDD that uses only synthesized attributes. It can be evaluated bottom-up, in post-order.",
  "post-order": "Visiting a tree's nodes so that every node comes after all of its children, left to right.",
  "inherited attribute": "An attribute computed from the node's parent and siblings, like L.in = T.type.",
  "dependency graph": "Arrows from each attribute to every attribute computed from it. Any order that follows the arrows is a correct evaluation order.",
  "L-attributed": "An SDD whose inherited attributes use only the parent and the siblings to the left. Every S-attributed SDD is L-attributed.",
  "translation scheme (SDT)": "A grammar with actions in braces placed inside productions, at the point where they run.",
  "static check": "A check done by the compiler before the program runs, such as type checking.",
  "dynamic check": "A check done while the program runs, such as an array index bound when the index comes from input.",
  "type system": "The collection of rules that assign a type expression to every part of a program.",
  "type checker": "The part of the compiler that applies the type system's rules.",
  "type expression": "A way of writing a type, built from basic types like int with type constructors, like array(0..99, int).",
  "type constructor": "An operator that builds a type from other types: array, × (product), record, pointer and → (function).",
  "name equivalence": "Two types are the same only if they have the same name.",
  "structural equivalence": "Two types are the same if they are built the same way: same basic type, or the same constructor on equivalent parts.",
  "coercion": "A type conversion the compiler inserts on its own, without the programmer asking.",
  "widening": "Converting a value to a type that can hold every value of the old one, like int to real. Safe: nothing is lost.",
  "type_error": "The type given to an expression or statement when no typing rule fits. It passes up to every node above.",
  "three-address code (TAC)": "An intermediate code where each instruction has at most one operator on the right and at most three addresses: x = y op z.",
  "address": "One place in a TAC instruction: a source name, a constant, or a compiler temporary.",
  "temporary": "A name the compiler makes up, like t1, to hold a half-finished result.",
  "newtemp": "A helper that returns a fresh temporary each time it is called: t1, t2, t3, … It never reuses one.",
  "E.addr": "The attribute holding the name (a source name or a temporary) where E's value is kept during TAC generation.",
  "quadruple": "A TAC record with four fields: op, arg1, arg2 and result.",
  "triple": "A TAC record with three fields, op, arg1 and arg2; a result is referred to by its row position, like (0).",
  "indirect triple": "Triples plus a separate list of pointers giving the execution order, so instructions can be reordered without renumbering.",
  "DAG": "Directed acyclic graph: a syntax tree whose identical subtrees are shared, so each common subexpression is built once.",
  "common subexpression": "A part of an expression that appears more than once with the same value, like b * -c in a = b * -c + b * -c.",
  "base address": "The address of the first element of an array.",
  "width": "The number of bytes one array element takes.",
  "row-major order": "Storing a two-dimensional array one whole row after another.",
  "label": "A name that marks a TAC line, like L1, so that a jump can go there.",
  "jump": "An instruction like goto L1 that makes control carry on from the label's line instead of the next line.",
  "conditional jump": "A jump that happens only when its test holds, like if a >= b goto L1. Otherwise control falls through.",
  "inverted condition": "The opposite test: < becomes >=, <= becomes >, == becomes !=. Used to skip code when the source condition is false.",
  "short-circuit evaluation": "Stopping a && or || test as soon as its result is known: for A && B, a false A skips B.",
  "break": "Leave the loop now: a jump to the loop's exit label.",
  "continue": "Start the next round: a jump to the step (for loop) or to the test (while, do-while).",
  "backpatching": "Writing a jump with its target left blank and filling the target in later, once the label is known.",
  "basic block": "A longest run of TAC instructions that control enters only at the top and leaves only at the bottom.",
  "leader": "The first instruction of a basic block: the first instruction, any jump target, or any instruction right after a jump.",
  "flow graph": "A graph whose nodes are basic blocks, with an edge for each jump and each fall-through.",
};

// ---------- data ----------
const data = {
  machines: { flow: fg },
  grammars: { expr: "E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id" },
};

// ---------- fit widths: a given w never cuts text (the verifier checks overlaps afterwards) ----------
const NEED = { text: (n) => n * 12, label: (n) => n * 10.5, box: (n) => n * 12 + 24, code: (n) => n * 18, chip: (n) => n * 18 + 16 };
for (const c of concepts) for (const sc of c.scenes) {
  if (sc.stage.kind !== "elements") continue;
  const texts = {};
  for (const el of sc.stage.items) texts[el.id] = [el.text];
  for (const r of sc.reveals) for (const m of r.moves || []) if (m.do === "set" && texts[m.id]) texts[m.id].push(m.text);
  for (const el of sc.stage.items) {
    if (el.w === undefined || !NEED[el.type]) continue;
    const need = Math.max(...texts[el.id].map((t) => NEED[el.type](Array.from(t).length)));
    if (el.w < need) el.w = Math.ceil(need + 6);
  }
}

const walk = { version: 2, title: "AST, types and intermediate code", glossary, concepts, data };
writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 2) + "\n");
const n = concepts.reduce((a, c) => a + c.scenes.length, 0);
console.log(`walk.json: ${concepts.length} concepts, ${n} scenes`);
