// Generates walk.json for block 01 (walkthrough v2, research/walkthrough-v2/spec.md §7).
// Edit this file, then run:  node lessons/b01-foundations/build_walk.mjs
// and check with:            node lessons/b01-foundations/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Sizes used by the overlap check live in verify_walk.mjs (sizeOf).

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// ---------- element helpers ----------
const E = (type) => (id, text, x, y, o = {}) => ({ id, type, text, x, y, ...o });
const code = E("code"), chip = E("chip"), box = E("box"), slot = E("slot"),
  label = E("label"), text = E("text"), char = E("char");
const H = { hidden: true };
const st = (...groups) => ({ kind: "elements", items: groups.flat(Infinity) });
const R = (txt, moves, hinglish) => {
  const r = { text: txt };
  if (hinglish) r.hinglish = hinglish;
  if (moves && moves.length) r.moves = moves;
  return r;
};
const appear = (...ids) => ({ do: "appear", ids });
const hide = (...ids) => ({ do: "hide", ids });
const dim = (...ids) => ({ do: "dim", ids });
const mark = (...ids) => ({ do: "mark", ids });
const unmark = (...ids) => ({ do: "unmark", ids });
const group = (ids, into) => ({ do: "group", ids, into });
const fly = (id, to) => ({ do: "fly", id, to });
const trace = (...path) => ({ do: "trace", path });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// Six phase boxes along the top. Labels "1".."6" until the names are taught.
const PX = (i) => 95 + 162 * i;
const phaseNames = ["Lexical", "Syntax", "Semantic", "Int. code", "Optimizer", "Code gen"];
const phases = (named = false, look = -1, y = 60) =>
  range(0, 5).map((i) =>
    box("p" + (i + 1), named ? phaseNames[i] : String(i + 1), PX(i), y, {
      w: 150,
      ...(i === look ? { tone: "look" } : {}),
    }));

// Character tape for the instructor's line.
const LINE = "newval = oldval + 12";
const PITCH = 44;
const cx = (i, n = LINE.length) => 500 - ((n - 1) * PITCH) / 2 + i * PITCH;
const tape = (y) =>
  Array.from(LINE).map((c, i) =>
    char("ch" + i, c === " " ? "·" : c, cx(i), y, c === " " ? { tone: "muted" } : {}));
const LEX = [
  { id: "w0", text: "newval", chars: range(0, 5) },
  { id: "w1", text: "=", chars: [7] },
  { id: "w2", text: "oldval", chars: range(9, 14) },
  { id: "w3", text: "+", chars: [16] },
  { id: "w4", text: "12", chars: [18, 19] },
];
const SPACES = ["ch6", "ch8", "ch15", "ch17"];
const SLOTX = [200, 350, 500, 650, 800];
const lexChips = (y) =>
  LEX.map((l) => chip(l.id, l.text, (cx(l.chars[0]) + cx(l.chars[l.chars.length - 1])) / 2, y, H));
const slots = (y) => SLOTX.map((x, i) => slot("s" + i, "", x, y, { w: 140 }));
const groupMoves = (which) => which.map((k) => group(LEX[k].chars.map((c) => "ch" + c), LEX[k].id));

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage, reveals, ...extra });

// ===== c01 · A translator in steps =====
C("c01", "What a compiler is",
  "Define a compiler: a program that translates a source program into an equivalent target program and reports errors.",
  [
    S("c01-why", "why", "The chip cannot run this line as written",
      st(label("you-lbl", "you write", 500, 95, { tone: "muted" }),
        code("src", LINE, 500, 150),
        label("q", "?", 500, 280, { tone: "look", hidden: true }),
        label("bin-lbl", "the processor runs", 500, 365, { tone: "muted", hidden: true }),
        code("bin", "10110001 00001100", 500, 420, H)),
      [
        R("You write a line like `newval = oldval + 12`. It means: take the value stored in `oldval`, add 12, and store the answer in `newval`. You can read it easily.", [mark("src")]),
        R("But the processor, the chip that runs every program on your laptop, cannot run it as written. It only understands very simple instructions, made of 0s and 1s.", [appear("bin-lbl", "bin")]),
        R("So something must translate your line into those instructions. ++It must not change what the line means++, or your program would do the wrong thing.", [appear("q"), arrow("src", "bin")]),
      ], { legacyStep: 2, source: "Lecture 01 p. 10" }),
    S("c01-picture", "picture", "Picture a translation office",
      st(chip("page", "letter", 95, 170, H),
        range(1, 6).map((i) => box("d" + i, "Desk " + i, PX(i - 1), 300, { w: 150, hidden: true }))),
      [
        R("Imagine an office that translates a long Hindi letter into Japanese. One person doing everything at once would make many mistakes.", [appear("page")]),
        R("So the office puts six desks in a row. Each desk does one small job, then passes the page to the next desk.", [appear("d1", "d2", "d3", "d4", "d5", "d6"), trace("d1", "d2", "d3", "d4", "d5", "d6")]),
        R("Small jobs are easier to do and easier to check. ++If something goes wrong, you know exactly which desk to look at.++", [], "Ek desk, ek kaam."),
      ], { legacyStep: 3, source: "Analogy from the block 01 blueprint §5" }),
    S("c01-build", "build", "Our line goes through six desks",
      st(code("src", LINE, 500, 110),
        label("cname", "translator", 500, 205, H),
        range(0, 5).map((i) => box("b" + (i + 1), String(i + 1), PX(i), 300, { w: 150 })),
        label("tgt-lbl", "machine instructions", 500, 535, { tone: "muted", hidden: true }),
        code("tgt", "MOVE oldval, R1 …", 500, 470, H)),
      [
        R("The translator works the same way. Your line enters at desk 1.", [mark("b1"), arrow("src", "b1")]),
        R("Each desk changes the line into a new form, a little closer to machine instructions, and hands it on.", [unmark("b1"), trace("b1", "b2", "b3", "b4", "b5", "b6")]),
        R("After desk 6, out come instructions the processor can run. They do exactly what your line said. If a desk finds a mistake, it reports an error message instead.", [appear("tgt", "tgt-lbl"), arrow("b6", "tgt")]),
      ], { legacyStep: 3, source: "Lecture 01 pp. 10, 14" }),
    S("c01-name", "name", "Name it: compiler, phase",
      st(code("src", LINE, 500, 110),
        label("src-lbl", "source program", 500, 160, { tone: "look", hidden: true }),
        label("cname", "compiler", 500, 215, H),
        range(0, 5).map((i) => box("b" + (i + 1), String(i + 1), PX(i), 300, { w: 150 })),
        code("tgt", "MOVE oldval, R1 …", 500, 470),
        label("tgt-lbl", "target program", 500, 535, { tone: "look", hidden: true })),
      [
        R("This translator is called a **compiler**. It takes a program in one form and produces an equivalent program in another form.", [appear("cname")]),
        R("What you wrote is the **source program**. What comes out is the **target program**. Equivalent means it does exactly the same thing.", [appear("src-lbl", "tgt-lbl")]),
        R("Each desk is a **phase**. A compiler has six phases, and any phase can report an error.", [trace("b1", "b2", "b3", "b4", "b5", "b6")]),
      ], { legacyStep: 3, source: "Lecture 01 p. 10 (definition), p. 14 (six phases)" }),
    S("c01-exam", "exam", "Exam line: define a compiler",
      st(code("def1", "source program → compiler → target program", 500, 220),
        label("def2", "+ error messages", 500, 300),
        label("def3", "six phases, not one jump", 500, 400, { tone: "trap", hidden: true })),
      [
        R("[[Define a compiler: it translates a source program into an equivalent target program and reports errors.]] Write the word equivalent. Examiners look for it."),
        R("Add one more line: it works in phases. Your teacher marks this belief as wrong: a compiler 'reads the program and immediately produces machine code'.", [appear("def3")]),
      ], { legacyStep: 8, source: "Lecture 01 pp. 10, 12" }),
  ]);

// ===== c02 · Six phases on one line =====
const treeStage = (look) => st(phases(false, look),
  chip("n-root", "assignment", 500, 170, H),
  slot("t0", "", 250, 300, { w: 140 }), slot("t1", "", 420, 300, { w: 140 }),
  chip("n-expr", "expr", 650, 300, H),
  slot("t2", "", 500, 430, { w: 140 }), slot("t3", "", 650, 430, { w: 140 }), slot("t4", "", 800, 430, { w: 140 }),
  LEX.map((l, i) => chip(l.id, l.text, SLOTX[i], 540)));
// x positions of parts of LINE drawn as one code element centred at 500 (18 units per char)
const partX = (from, to, n = LINE.length) => 500 - (n * 18) / 2 + 9 + 18 * ((from + to) / 2);
C("c02", "Six phases on one line",
  "Explain the phases of a compiler with newval = oldval + 12: six boxes in order, and the line's form after each.",
  [
    S("c02-why", "why", "What does each desk do?",
      st(phases(false), code("src", LINE, 500, 250),
        label("half1", "work out the meaning", PX(1), 140, { tone: "reason", hidden: true }),
        label("half2", "build the instructions", PX(4), 140, { tone: "reason", hidden: true })),
      [
        R("We know the line passes six desks. But what does each desk actually do to it? Let us follow `newval = oldval + 12` one desk at a time.", [mark("src")]),
        R("Here is the big picture first. Desks 1 to 3 work out what your line means. Desks 4 to 6 build the machine instructions. Keep that split in mind.", [appear("half1", "half2")]),
      ], { legacyStep: 4, source: "Lecture 01 p. 14" }),
    S("c02-build1", "build", "Desk 1 groups characters into words",
      st(phases(false, 0), label("chars-lbl", "20 characters", 500, 170, { tone: "muted" }), tape(230), lexChips(230), slots(400),
        label("words-lbl", "five words", 500, 470, H)),
      [
        R("Desk 1 sees your line as 20 separate characters, counting spaces. To it, `n`, `e`, `w` are just letters, with no meaning.", [mark("p1")]),
        R("It reads left to right. Letters keep joining until a character that cannot be part of a name, here a space. So `n e w v a l` slide together into one word.", [group(LEX[0].chars.map((c) => "ch" + c), "w0"), hide("ch6")]),
        R("The rest group the same way: `=`, `oldval`, `+`, `12`. ++The spaces only separated words++, so they are thrown away.", [...groupMoves([1, 2, 3, 4]), hide("ch8", "ch15", "ch17")]),
        R("Out comes a row of five words. Desk 2 never has to look at single characters again.", [...LEX.map((l, i) => fly(l.id, "s" + i)), appear("words-lbl")]),
      ], { legacyStep: 4, source: "Lecture 01 p. 16" }),
    S("c02-build2", "build", "Desk 2 grows a tree",
      treeStage(1),
      [
        R("A flat row hides which words belong together. Desk 2 asks: what kind of line is this? It is an assignment: a value goes into a name.", [mark("p2"), appear("n-root")]),
        R("The name being filled, `newval`, and the `=` hang from the top as its first two branches.", [fly("w0", "t0"), fly("w1", "t1"), arrow("n-root", "w0"), arrow("n-root", "w1")]),
        R("The right side is something to work out. It gets its own branch, `expr`, short for expression.", [appear("n-expr"), arrow("n-root", "n-expr")]),
        R("`oldval`, `+` and `12` hang under `expr`. ++Now the tree shows that `+` joins `oldval` and `12`.++ A flat row could not show that.", [fly("w2", "t2"), fly("w3", "t3"), fly("w4", "t4"), arrow("n-expr", "w2"), arrow("n-expr", "w3"), arrow("n-expr", "w4"), mark("n-expr")]),
      ], { legacyStep: 5, source: "Lecture 01 p. 19 (her tree for this line)" }),
    S("c02-build3", "build", "Desk 3 checks the meaning",
      st(phases(false, 2), code("src", LINE, 500, 200),
        label("k-new", "number", partX(0, 5), 265, H), label("k-old", "number", partX(9, 14), 265, H), label("k-12", "number", partX(18, 19), 265, H),
        code("verdict", "number = number  ✓", 500, 390, { tone: "reason", hidden: true })),
      [
        R("A line can be well built and still make no sense. Desk 3 looks up what kind of value each name holds.", [mark("p3")]),
        R("Here `newval` and `oldval` hold numbers, and `12` is a number. A number plus a number gives a number.", [appear("k-new", "k-old", "k-12")]),
        R("Both sides of `=` are the same kind, so the line passes. ++If `newval` were meant to hold text, desk 3 would reject the line++, even though desk 2 was happy.", [appear("verdict")]),
      ], { legacyStep: 5, source: "Lecture 01 p. 20" }),
    S("c02-build4", "build", "Desks 4 to 6 build the instructions",
      st(phases(false, 3),
        label("l4", "desk 4", 120, 197, H), code("c4a", "temp1 = oldval + 12", 560, 170, H), code("c4b", "newval = temp1", 560, 225, H),
        label("l5", "desk 5", 120, 315, H), code("c5", "newval = oldval + 12", 560, 315, H),
        label("l6", "desk 6", 120, 460, H), code("c6a", "MOVE oldval, R1", 560, 405, H), code("c6b", "ADD  #12, R1", 560, 460, H), code("c6c", "MOVE R1, newval", 560, 515, H)),
      [
        R("Desk 4 rewrites the checked tree as short steps, each with at most one operation. `temp1` is a temporary box for the middle result.", [mark("p4"), appear("l4", "c4a", "c4b")]),
        R("Desk 5 tidies the steps without changing the result. `temp1` is only passed along, so it is removed: two steps become one.", [unmark("p4"), mark("p5"), dim("c4a", "c4b"), appear("l5", "c5")]),
        R("Desk 6 writes machine instructions, shown here in readable words instead of 0s and 1s. `R1` is a small storage box inside the processor, and `#12` means the number 12 itself. Load `oldval`, add 12, store into `newval`.", [unmark("p5"), mark("p6"), dim("c5"), appear("l6", "c6a", "c6b", "c6c")]),
      ], { legacyStep: 6, source: "Lecture 01 p. 25 (recap); the 2 → 1 optimizer step is a new example (her slide p. 23 shows 3 → 2)" }),
    S("c02-name1", "name", "Name it: desks 1 to 3",
      st(phases(false), code("tree", "assignment(newval, =, expr(oldval + 12))", 500, 300, H),
        label("tree-lbl", "your teacher's one-line form", 500, 360, { tone: "muted", hidden: true })),
      [
        R("Desk 1 is the **lexical analyzer**, often called the lexer. Desk 2 is the **syntax analyzer**, also called the parser.", [set("p1", "Lexical"), set("p2", "Syntax")]),
        R("The tree it builds is the **parse tree**. It shows how the words group into the parts of a line.", [appear("tree", "tree-lbl")]),
        R("Desk 3 is the **semantic analyzer**. Semantic means 'about meaning'. Its main job, matching the kinds of values, is called **type checking**.", [set("p3", "Semantic")]),
      ], { legacyStep: 5, source: "Lecture 01 pp. 16, 19, 20, 25" }),
    S("c02-name2", "name", "Name it: desks 4 to 6",
      st(phases(false).map((b, i) => (i < 3 ? { ...b, text: phaseNames[i] } : b)),
        code("c4a", "temp1 = oldval + 12", 500, 250), code("c4b", "newval = temp1", 500, 310),
        label("tac-lbl", "≤ 1 operator, ≤ 3 names per line", 500, 375, { tone: "reason", hidden: true })),
      [
        R("Desk 4 is the **intermediate code generator**. Its short steps are called **three-address code**: at most one operator and at most three names or values per line.", [set("p4", "Int. code"), appear("tac-lbl")]),
        R("Desk 5 is the **code optimizer**. It makes the code faster or smaller without changing what it computes.", [set("p5", "Optimizer")]),
        R("Desk 6 is the **code generator**. It writes instructions for one particular kind of processor.", [set("p6", "Code gen")], "Ek line, chhe desk."),
      ], { legacyStep: 6, source: "Lecture 01 pp. 22–24" }),
    S("c02-watch", "watchout", "Watch out: no jump straight to machine code",
      st(code("src", LINE, 500, 130), label("jump", "one big jump  ✗", 500, 230, { tone: "trap" }),
        phases(true, -1, 340).map((b) => ({ ...b, hidden: true })),
        label("forms", "words → tree → checked tree → three-address code → instructions", 500, 440, { tone: "reason", hidden: true })),
      [
        R("A common wrong belief: a compiler reads the whole program and immediately produces machine code. !!That skips every in-between form.!!", [mark("jump")]),
        R("In fact the line passes through several forms: words, a tree, a checked tree, three-address code, then instructions. ++Each form is simpler than the last, so each phase can be tested on its own.++", [hide("jump"), appear("p1", "p2", "p3", "p4", "p5", "p6", "forms")]),
      ], { legacyStep: 8, source: "Lecture 01 p. 12 (misconception check)" }),
    S("c02-check", "check", "Check: who first sees the grouping?",
      st(phases(true), code("row", "newval  =  oldval  +  12", 500, 250), code("tree", "assignment(newval, =, expr(oldval + 12))", 500, 380)),
      [R("Look back at the line's journey. One phase is the first to show which words belong together.")],
      {
        legacyStep: 4,
        check: {
          prompt: "Which phase is the first to show that `+` joins `oldval` and `12`?",
          options: ["Lexical analyzer", "Syntax analyzer", "Semantic analyzer"],
          answer: 1,
          why: "The syntax analyzer builds the parse tree. In the tree, `oldval`, `+` and `12` hang under one `expr` branch, so the grouping is visible for the first time. The lexical analyzer only makes a flat row of words: it shows order, not grouping. The semantic analyzer checks kinds of values on a tree that already exists.",
          wrong: {
            "0": "The lexer's output is the flat row `newval = oldval + 12`, five words side by side. Nothing in a flat row says which words group together.",
            "2": "The semantic analyzer works on a tree that the syntax analyzer already built. It checks meaning; it does not create the grouping.",
          },
        },
      }),
    S("c02-exam", "exam", "Exam line: the phases question",
      st(
        [["Lexical", "newval | = | oldval | + | 12"], ["Syntax", "assignment(newval, =, expr(oldval + 12))"], ["Semantic", "type(newval) = type(oldval + 12)"],
          ["Int. code", "temp1 = oldval + 12 ; newval = temp1"], ["Optimizer", "newval = oldval + 12"], ["Code gen", "MOVE oldval,R1; ADD #12,R1; MOVE R1,newval"]]
          .flatMap(([n, o], i) => [label("rl" + i, n, 90, 110 + i * 80, i > 2 ? H : {}), code("ro" + i, o, 600, 110 + i * 80, i > 2 ? H : {})])),
      [
        R("[[Explain the phases of a compiler with `newval = oldval + 12`.]] This is the likely long question. Draw six boxes in order, then write the line's form after each box."),
        R("Six rows like these earn the marks. In the next part you add two helpers to the drawing.", [appear("rl3", "ro3", "rl4", "ro4", "rl5", "ro5")]),
      ], { legacyStep: 8, source: "Lecture 01 p. 25 (her recap table)" }),
  ]);

// ===== c03 · Two halves and two helpers =====
const namedPhases = (y = 150) => phases(true, -1, y);
C("c03", "Front end, back end and two helpers",
  "Connect the symbol table and error handler to all six phases; label phases 1–3 front end (analysis) and 4–6 back end (synthesis).",
  [
    S("c03-why", "why", "Two things every desk needs",
      st(namedPhases(150), code("nv", "newval", 500, 330)),
      [
        R("Desk 1 meets the name `newval`. Desk 3 later needs to know what kind of value `newval` holds. Desk 6 needs to know where it is stored. Where do they write such facts down?", [mark("p1", "p3", "p6")]),
        R("Also, any desk might find a mistake. Someone must report it clearly and keep the work going, so one mistake does not stop everything.", [unmark("p1", "p3", "p6")]),
      ], { legacyStep: 7, source: "Lecture 01 p. 14" }),
    S("c03-picture", "picture", "Picture a notice board and an inspector",
      st(namedPhases(150), box("nb", "notice board", 300, 360, { w: 260, hidden: true }), box("insp", "inspector", 700, 360, { w: 260, hidden: true })),
      [
        R("In our office, a notice board hangs on the wall. Any desk can pin up a fact about a name, and any desk can read it.", [appear("nb")]),
        R("An inspector walks along the row. When a desk finds a fault, the inspector writes a clear note and lets the work keep moving.", [appear("insp")]),
      ], { legacyStep: 7, source: "Analogy from the block 01 notes" }),
    S("c03-build", "build", "Split the desks, add the helpers",
      st(namedPhases(150),
        label("half1", "understand your line", PX(1), 75, { tone: "reason", hidden: true }),
        label("half2", "build the instructions", PX(4), 75, { tone: "reason", hidden: true }),
        box("stb", "names: newval, oldval", 500, 330, { w: 420, hidden: true }),
        box("ehb", "mistakes reported here", 500, 460, { w: 420, hidden: true })),
      [
        R("Look at the six desks again. Desks 1 to 3 only work out what your line means. ==They produce no instructions yet.==", [appear("half1"), mark("p1", "p2", "p3")]),
        R("Desks 4 to 6 use that understanding to build the instructions. So the row splits into two halves.", [unmark("p1", "p2", "p3"), appear("half2")]),
        R("Below sits a shared list of names, holding `newval` and `oldval` with their kinds. Every desk can read it or add to it.", [appear("stb"), arrow("p1", "stb"), arrow("p3", "stb"), arrow("p6", "stb")]),
        R("Next to it sits the reporter of mistakes. Every desk sends its problems there.", [appear("ehb")]),
      ], { legacyStep: 7, source: "Lecture 01 pp. 13–14" }),
    S("c03-name", "name", "Name it: front end, back end, two helpers",
      st(namedPhases(150),
        label("half1", "understand your line", PX(1), 75, { tone: "reason" }),
        label("half2", "build the instructions", PX(4), 75, { tone: "reason" }),
        box("stb", "names: newval, oldval", 500, 330, { w: 420 }),
        box("ehb", "mistakes reported here", 500, 460, { w: 420 })),
      [
        R("Desks 1 to 3 form the **front end**, also called analysis: they take the line apart to understand it. Desks 4 to 6 form the **back end**, also called synthesis: they put the target together.", [set("half1", "front end · analysis"), set("half2", "back end · synthesis")], "Yaad rakho: teen samajhne wale, teen banane wale."),
        R("The shared list of names is the **symbol table**. It stores each name with facts such as its kind.", [set("stb", "symbol table")]),
        R("The reporter of mistakes is the **error handler**. It reports each error and recovers, so compiling can continue.", [set("ehb", "error handler")]),
      ], { legacyStep: 7, source: "Lecture 01 pp. 13–14" }),
    S("c03-check", "check", "Check: which half?",
      st(namedPhases(150), label("half1", "front end · analysis", PX(1), 75), label("half2", "back end · synthesis", PX(4), 75),
        box("stb", "symbol table", 300, 380, { w: 260 }), box("ehb", "error handler", 700, 380, { w: 260 })),
      [R("One question about the two halves. Think about which desks only understand and which ones build.")],
      {
        legacyStep: 8,
        check: {
          prompt: "Where does the code optimizer belong?",
          options: ["Front end (analysis)", "Back end (synthesis)", "It is a helper, like the symbol table"],
          answer: 1,
          why: "The code optimizer is phase 5. It works on the three-address code that phase 4 built, so it belongs to the building half: the back end, or synthesis. The front end is only phases 1 to 3, which work out meaning. The two helpers are the symbol table and the error handler; the optimizer is a phase, not a helper.",
          wrong: {
            "0": "The front end is phases 1 to 3: lexical, syntax and semantic. The optimizer is phase 5 and works on code that is already being built.",
            "2": "There are exactly two helpers: the symbol table and the error handler. The optimizer is one of the six phases.",
          },
        },
      }),
    S("c03-exam", "exam", "Exam line: the full diagram",
      st(namedPhases(150), label("half1", "front end · analysis", PX(1), 75), label("half2", "back end · synthesis", PX(4), 75),
        box("stb", "symbol table", 300, 400, { w: 260 }), box("ehb", "error handler", 700, 400, { w: 260 })),
      [
        R("[[In the phases diagram, connect the symbol table and the error handler to all six phases.]] Students often lose marks by leaving them out.", [...range(1, 6).flatMap((i) => [arrow("p" + i, "stb"), arrow("p" + i, "ehb")])]),
        R("Also label the halves: phases 1 to 3 are the front end (analysis), phases 4 to 6 the back end (synthesis). !!The optimizer is never in the front end.!!"),
      ], { legacyStep: 8, source: "Lecture 01 p. 14" }),
  ]);

// ===== c04 · Token, lexeme, attribute =====
const PAIRX = [150, 330, 510, 670, 850];
C("c04", "Token and lexeme: what the lexer hands on",
  "List the tokens of a line as a Lexeme | Token | Attribute table, one row per lexeme, with whitespace dropped.",
  [
    S("c04-why", "why", "Why cut the line into words first?",
      st(code("run", "thequickbrownfox", 500, 200), code("spaced", "the quick brown fox", 500, 330, { tone: "look", hidden: true })),
      [
        R("Try reading `thequickbrownfox`. It is slow, because your eyes must first find where each word ends.", [mark("run")]),
        R("Now read `the quick brown fox`. Easy. Your brain splits the words first, and only then thinks about grammar.", [unmark("run"), appear("spaced")]),
        R("The lexer does that splitting for the parser. ++If the parser also had to handle single characters, spaces and comments, it could not do its own job well.++"),
      ], { legacyStep: 2, source: "Notebook §1.1; Lecture 01 p. 17" }),
    S("c04-build1", "build", "Each word gets a kind",
      st(tape(170), lexChips(170), slots(330),
        ["id", "assign", "id", "add", "num"].map((t, i) => label("tk" + i, t, SLOTX[i], 400, { tone: "look", hidden: true }))),
      [
        R("You saw desk 1 group these characters. Now we zoom in on the lexer, which reads them one at a time, from left to right.", [mark("ch0")]),
        R("Letters join until a character that cannot continue a name. The space stops the run, so `newval` becomes one word.", [unmark("ch0"), group(LEX[0].chars.map((c) => "ch" + c), "w0"), hide("ch6")]),
        R("The rest group the same way, and each finished word drops into the output row. The spaces vanish.", [...groupMoves([1, 2, 3, 4]), hide("ch8", "ch15", "ch17"), ...LEX.map((l, i) => fly(l.id, "s" + i))]),
        R("Under each word, the lexer writes its kind: `id` for a name, `assign` for `=`, `add` for `+`, and `num` for a number.", [appear("tk0", "tk1", "tk2", "tk3", "tk4")]),
      ], { legacyStep: 12, source: "Lecture 01 pp. 16, 25 (token names id, assign, add, num)" }),
    S("c04-build2", "build", "Names go into the symbol table",
      st(LEX.map((l, i) => chip(l.id, l.text, PAIRX[i], 120)),
        ["id", "assign", "id", "add", "num"].map((t, i) => label("tk" + i, t, PAIRX[i], 190, { tone: "look" })),
        label("st-h", "symbol table", 500, 290, { tone: "muted" }),
        label("st1", "1 · newval", 500, 340, H), label("st2", "2 · oldval", 500, 390, H),
        ["⟨id, 1⟩", "⟨assign⟩", "⟨id, 2⟩", "⟨add⟩", "⟨num, 12⟩"].map((t, i) => chip("pr" + i, t, PAIRX[i], 500, H))),
      [
        R("When the lexer meets the name `newval`, it writes it into the symbol table as entry 1. `oldval` becomes entry 2.", [appear("st1", "st2")]),
        R("The kind `id` alone does not say which name. So the lexer attaches the entry number, written as a pair in angle brackets: `newval` is sent as `⟨id, 1⟩`, and `oldval` as `⟨id, 2⟩`.", [appear("pr0", "pr2"), arrow("st1", "pr0"), arrow("st2", "pr2")]),
        R("`12` is sent with its value, `⟨num, 12⟩`. `=` and `+` need nothing extra, because their kind already says everything.", [appear("pr1", "pr3", "pr4")]),
      ], { legacyStep: 16, source: "Lecture 03 p. 19 (⟨id, attr⟩, ⟨num, val⟩)" }),
    S("c04-name", "name", "Name it: token, lexeme, attribute",
      st(label("h-tok", "token", 170, 190, H), code("v-tok", "id", 420, 190, H), label("e-tok", "the kind", 760, 190, { tone: "muted", hidden: true }),
        label("h-lex", "lexeme", 170, 300, H), code("v-lex", "newval", 420, 300, H), label("e-lex", "the actual text", 760, 300, { tone: "muted", hidden: true }),
        label("h-att", "attribute", 170, 410, H), code("v-att", "1", 420, 410, H), label("e-att", "the extra fact", 760, 410, { tone: "muted", hidden: true })),
      [
        R("Each word's kind is called a **token**. `id`, `assign`, `add` and `num` are tokens. The parser receives tokens, not characters.", [appear("h-tok", "v-tok", "e-tok")]),
        R("The actual text that was matched is the **lexeme**. `newval` and `oldval` are two different lexemes with the same token, `id`.", [appear("h-lex", "v-lex", "e-lex")]),
        R("The extra fact sent along is the **attribute**: the symbol-table entry for a name, the value for a number. Spaces, tabs and new lines are **whitespace**; the lexer drops them.", [appear("h-att", "v-att", "e-att")]),
      ], { legacyStep: 15, source: "Lecture 03 p. 19" }),
    S("c04-watch", "watchout", "Watch out: the lexer does not check order",
      st(code("scr", "= newval 12 + oldval", 500, 170),
        [["=", 0, 0], ["newval", 2, 7], ["12", 9, 10], ["+", 12, 12], ["oldval", 14, 19]].map(([, a, b], i) =>
          label("ok" + i, "✓", partX(a, b, 20), 235, { tone: "reason", hidden: true })),
        label("trap", "order is the parser's job", 500, 360, { tone: "trap", hidden: true })),
      [
        R("Feed the lexer this scrambled line: `= newval 12 + oldval`. Every piece is a good token, so the lexer hands on five tokens without complaint.", [appear("ok0", "ok1", "ok2", "ok3", "ok4")]),
        R("!!The lexer never checks whether tokens come in a sensible order.!! That is the parser's job, one phase later.", [appear("trap")], "Lexer shabd banata hai, vyakaran nahi dekhta."),
      ], { legacyStep: 13, source: "Lecture 01 p. 17" }),
    S("c04-check", "check", "Check: token or lexeme?",
      st(code("src", LINE, 500, 250)),
      [R("Use the three words you just learned. Ask yourself: which is the actual text, and which is the kind?")],
      {
        legacyStep: 15,
        check: {
          prompt: "In `newval = oldval + 12`, which statement is correct?",
          options: ["`newval` is the token and `id` is its lexeme", "`id` is the token and `newval` is its lexeme", "`newval` and `oldval` are the same lexeme"],
          answer: 1,
          why: "A token is the kind of word; a lexeme is the actual text. The lexer matched the text `newval`, so `newval` is the lexeme, and its kind is `id`, so `id` is the token. `newval` and `oldval` are different texts, so they are different lexemes, even though both have the token `id`.",
          wrong: {
            "0": "This swaps the two words. The token is the kind (`id`); the lexeme is the text you can see in the line (`newval`).",
            "2": "They share a token, `id`, but their texts differ, so they are two different lexemes with two symbol-table entries.",
          },
        },
      }),
    S("c04-exam", "exam", "Exam line: the token table",
      st(label("th0", "lexeme", 230, 100, { tone: "muted" }), label("th1", "token", 500, 100, { tone: "muted" }), label("th2", "attribute", 780, 100, { tone: "muted" }),
        [["newval", "id", "entry 1"], ["=", "assign", "—"], ["oldval", "id", "entry 2"], ["+", "add", "—"], ["12", "num", "12"]]
          .flatMap((row, r) => row.map((c, k) => code("tr" + r + k, c, [230, 500, 780][k], 170 + r * 75, r > 1 ? H : {})))),
      [
        R("[[List the tokens of a line as a table: lexeme, token, attribute.]] One row per lexeme, in order. Whitespace gets no row."),
        R("You can also write the stream: `⟨id,1⟩ ⟨assign⟩ ⟨id,2⟩ ⟨add⟩ ⟨num,12⟩`. A token name plus its attribute pins down exactly one lexeme. Use this stream as row 1 of the phases answer. Token names vary: your teacher also writes `assgop` for `assign`.", [appear(...range(2, 4).flatMap((r) => [0, 1, 2].map((k) => "tr" + r + k)))]),
      ], { legacyStep: 16, source: "Lecture 03 p. 19; Lecture 01 p. 25 writes assign, Lecture 03 writes assgop" }),
  ]);

// ===== c05 · Pattern and tie-breaks =====
C("c05", "Pattern, keyword, identifier, longest match",
  "For a token table, take the longest lexeme at each point and check keywords before identifiers.",
  [
    S("c05-why", "why", "How does the lexer decide?",
      st(code("a", "count1", 300, 220), code("b", "1count", 700, 220), label("qa", "a name?", 300, 290, { tone: "muted" }), label("qb", "a name?", 700, 290, { tone: "muted" })),
      [
        R("The lexer turned `newval` into an `id`. But how did it decide? It needs a written rule for every token, fixed in advance."),
        R("Is `count1` a name? Is `1count`? Without a clear rule the lexer cannot decide, and two compilers might give different answers.", [mark("a", "b")]),
      ], { legacyStep: 35, source: "Lecture 01 p. 16" }),
    S("c05-build", "build", "Write a rule for each token",
      st(chip("k-id", "id", 120, 140), text("r-id", "a letter, then any letters or digits", 560, 140, H),
        chip("k-num", "num", 120, 230), text("r-num", "one or more digits", 560, 230, H),
        chip("k-asg", "assign", 120, 320), text("r-asg", "the character =", 560, 320, H),
        code("t1", "count1", 300, 450, H), label("v1", "fits id ✓", 300, 515, { tone: "reason", hidden: true }),
        code("t2", "1count", 700, 450, H), label("v2", "not an id ✗", 700, 515, { tone: "trap", hidden: true })),
      [
        R("Write each rule in plain words. For `id`: a letter, then any number of letters or digits.", [appear("r-id")]),
        R("For `num`: one or more digits. For `assign`: the single character `=`. Every token gets a rule like this.", [appear("r-num", "r-asg")]),
        R("Test `count1`: it starts with a letter, then letters and a digit. It fits `id`. `1count` starts with a digit, ++so it can never be an `id`++.", [appear("t1", "v1", "t2", "v2")]),
      ], { legacyStep: 39, source: "Lecture 03 pp. 17, 19" }),
    S("c05-build2", "build", "Two tie-breaks: special words, longest run",
      st(code("w-if", "if", 200, 150), label("v-if", "→ token if", 420, 150, { tone: "reason", hidden: true }),
        code("w-iffy", "iffy", 200, 270), label("v-iffy", "→ id", 420, 270, { tone: "reason", hidden: true }),
        code("w-le", "a <= b", 200, 410), label("v-le", "<= is one token", 470, 410, { tone: "reason", hidden: true }), label("v-no", "not < then =  ✗", 470, 470, { tone: "trap", hidden: true })),
      [
        R("`if` fits two rules: the `id` rule and the special rule for `if`. ++When two rules match the very same text, the special-word rule wins++, so `if` becomes the token `if`.", [mark("w-if"), appear("v-if")]),
        R("Now `iffy`. The lexer keeps reading while the word can still grow. `iffy` is longer than `if`, so the whole thing is one `id`.", [unmark("w-if"), mark("w-iffy"), appear("v-iffy")]),
        R("Same idea for `<=`. After `<` the lexer peeks at the next character. It is `=`, so it takes `<=` as one token, never `<` then `=`.", [unmark("w-iffy"), mark("w-le"), appear("v-le", "v-no")]),
      ], { legacyStep: 36, source: "Lecture 01 p. 18; Lecture 03 pp. 20, 22" }),
    S("c05-name", "name", "Name it: pattern, keyword, identifier, longest match",
      st(chip("k-id", "id", 120, 140), text("r-id", "letter ( letter | digit )*", 520, 140, { tone: "look" }),
        label("fam", "keywords · identifiers · literals · operators · punctuation", 500, 300, H),
        code("ex", "if   x   12   +   ;", 500, 380, H)),
      [
        R("The rule for a token is its **pattern**. A lexeme is accepted when it matches the pattern. Soon you will write patterns in a precise notation, like the one shown."),
        R("Reserved special words like `if` and `while` are **keywords**; you can never use them as names. A name like `newval` is an **identifier**, and its token is `id`. Tokens come in five families: keywords, identifiers, literals (fixed values like `12`), operators, and punctuation like `;`.", [appear("fam", "ex")]),
        R("Taking the longest possible lexeme is the **longest match** rule.", [], "Lamba wala jeetega."),
      ], { legacyStep: 35, source: "Lecture 03 pp. 19–22; Lecture 01 p. 16 (five token families)" }),
    S("c05-try", "try", "Try it: tokenise your own line",
      st(label("your", "your turn", 500, 300, { tone: "muted" })),
      [R("Type any line and watch it split into lexemes and tokens. Try `iffy <= 10`, then `if x1 <= 10`. Notice where each lexeme ends, and which word becomes a keyword.")],
      { legacyStep: 38, widget: { kind: "tokenizer", start: LINE } }),
    S("c05-check", "check", "Check: where do the lexemes end?",
      st(code("q", "ifx <= 9", 500, 250)),
      [R("Apply both tie-breaks you just met: special words first, and the longest match.")],
      {
        legacyStep: 37,
        check: {
          prompt: "How does the lexer split `ifx <= 9` into lexemes?",
          options: ["`if` `x` `<` `=` `9`", "`ifx` `<=` `9`", "`if` `x` `<=` `9`"],
          answer: 1,
          why: "Longest match decides where each lexeme ends. The lexer keeps reading letters while the word can grow, so `ifx` is one lexeme. It is not exactly `if`, so it is an identifier, not the keyword. After `<` the lexer peeks, sees `=`, and takes `<=` as one token. Then `9` is a number. Three lexemes: `ifx`, `<=`, `9`.",
          wrong: {
            "0": "This stops too early twice. The lexer does not stop after `if` while letters continue, and it does not split `<=` into two tokens.",
            "2": "The keyword rule only wins when the whole lexeme is exactly `if`. Here the letters continue, so the longer lexeme `ifx` is taken.",
          },
        },
      }),
    S("c05-exam", "exam", "Exam line: the two lexer rules",
      st(code("e1", "if   → keyword", 500, 170), code("e2", "iffy → id", 500, 250), code("e3", "<=   → ⟨relop, LE⟩", 500, 330)),
      [
        R("[[Token table rule: take the longest lexeme at each point, and check keywords before identifiers.]] Your teacher's examples: `if` is a keyword, `iffy` is an identifier."),
        R("Comparison operators such as `<` and `<=` share one token, `relop`, and the attribute says which one: `<=` is sent as `⟨relop, LE⟩`. The six attributes are LT, LE, EQ, NE, GT, GE: less than, less or equal, equal, not equal, greater than, greater or equal."),
      ], { legacyStep: 38, source: "Lecture 03 pp. 20, 22" }),
  ]);

// ===== c06 · Which phase catches the error =====
const ERR = [["e1", "new@val = 12"], ["e2", "x = 1 y = 2"], ["e3", "int x; x = \"hi\";"]];
const HX = [560, 730, 890];
C("c06", "Which phase catches the error?",
  "For 'which phase detects this error', name the phase and give one reason: bad character → lexical, bad order → syntax, type mismatch → semantic.",
  [
    S("c06-why", "why", "Three broken lines. Who complains first?",
      st(ERR.map(([id, t], i) => code(id, t, 500, 200 + i * 100, H))),
      [
        R("Mistakes happen, and each phase can only see certain kinds of problem. Here are three broken lines.", [appear("e1", "e2", "e3")]),
        R("Which phase will complain about each one? ++The first phase that can see the problem is the one that reports it.++ So we need to know what each phase can see."),
      ], { legacyStep: 9, source: "Lecture 01 pp. 18–20" }),
    S("c06-picture", "picture", "Picture airport security",
      st(box("a1", "ticket", 250, 300, { w: 200 }), box("a2", "bag", 500, 300, { w: 200 }), box("a3", "passport", 750, 300, { w: 200 })),
      [
        R("At an airport you pass three checks in order: ticket, then bag, then passport. The first desk that finds a problem stops you.", [trace("a1", "a2", "a3")]),
        R("Errors work the same way. Ask three questions in order. Are the characters okay? Is the order okay? Is the meaning okay?", [set("a1", "characters?"), set("a2", "order?"), set("a3", "meaning?")], "Pehla jo roke, wahi jawab."),
      ], { legacyStep: 10, source: "Analogy from research/walkthrough-v2/explanation.md §3B" }),
    S("c06-build", "build", "Check each line in order",
      st(label("h1", "characters?", HX[0], 90, { tone: "muted" }), label("h2", "order?", HX[1], 90, { tone: "muted" }), label("h3", "meaning?", HX[2], 90, { tone: "muted" }),
        ERR.map(([id, t], i) => code(id, t, 230, 180 + i * 120)),
        [["c11", 0, 0, "✗", "trap"], ["c21", 1, 0, "✓", "reason"], ["c22", 1, 1, "✗", "trap"], ["c31", 2, 0, "✓", "reason"], ["c32", 2, 1, "✓", "reason"], ["c33", 2, 2, "✗", "trap"]]
          .map(([id, r, k, t, tone]) => label(id, t, HX[k], 180 + r * 120, { tone, hidden: true }))),
      [
        R("Row 1, `new@val = 12`. The lexer looks for a token rule that starts with `@`. ==No pattern matches `@`==, so the very first check fails.", [mark("e1"), appear("c11")]),
        R("Row 2, `x = 1 y = 2`. Every piece is a good token. But in C each statement ends with `;`, and here `1` runs straight into `y`. The order check fails.", [unmark("e1"), mark("e2"), appear("c21", "c22")]),
        R("Row 3, your teacher's example: `x` holds whole numbers, then gets the text `\"hi\"`. Tokens and order are fine. ++But text cannot go into a number box++, so the meaning check fails.", [unmark("e2"), mark("e3"), appear("c31", "c32", "c33")]),
      ], { legacyStep: 10, source: "Lecture 01 p. 20 (int x; x = \"hi\"); rows 1–2 are new examples" }),
    S("c06-name", "name", "Name it: lexical, syntax, semantic error",
      st(label("h1", "characters?", HX[0], 90, { tone: "look" }), label("h2", "order?", HX[1], 90, { tone: "look" }), label("h3", "meaning?", HX[2], 90, { tone: "look" }),
        ERR.map(([id, t], i) => code(id, t, 230, 180 + i * 120)),
        [["c11", 0, 0, "✗", "trap"], ["c22", 1, 1, "✗", "trap"], ["c33", 2, 2, "✗", "trap"]].map(([id, r, k, t, tone]) => label(id, t, HX[k], 180 + r * 120, { tone }))),
      [
        R("A character that fits no pattern is a **lexical error**, caught by the lexer.", [set("h1", "lexical")]),
        R("Good tokens in a bad order make a **syntax error**, caught by the parser. A missing `;` or bracket is the classic case.", [set("h2", "syntax")]),
        R("A well-formed line that makes no sense has a **semantic error**, caught by the semantic analyzer. A type mismatch is the classic case.", [set("h3", "semantic")]),
      ], { legacyStep: 11, source: "Lecture 01 pp. 18–20" }),
    S("c06-check", "check", "Check: who rejects it?",
      st(code("q", "n = n + a;", 500, 220), label("qn", "n: a number    a: a list of 5 numbers", 500, 300, { tone: "muted" })),
      [R("Ask the three questions in order: characters, then order, then meaning.")],
      {
        legacyStep: 10,
        check: {
          prompt: "`n` holds a number and `a` holds a list of five numbers. Which phase rejects `n = n + a;`?",
          options: ["Lexical analyzer", "Syntax analyzer", "Semantic analyzer"],
          answer: 2,
          why: "Go in order. Characters: `n`, `=`, `+`, `a` and `;` all fit token patterns, so the lexer is happy. Order: name = name + name; is a correct shape, so the parser is happy. Meaning: you cannot add a whole list to a single number. That is a type mismatch, so the semantic analyzer rejects the line.",
          wrong: {
            "0": "Every character here fits a token pattern: names, `=`, `+` and `;`. A lexical error needs a character like `@` that fits no pattern.",
            "1": "The shape name = name + name; is perfectly grammatical, so the parser accepts it. The problem is what the names hold, which is meaning.",
          },
        },
      }),
    S("c06-exam", "exam", "Exam line: name the phase, give the reason",
      st(code("x1", "new@val → lexical", 500, 180), code("x2", "missing ; → syntax", 500, 270), code("x3", "type mismatch → semantic", 500, 360)),
      [
        R("[[Which phase detects the error? Name the phase and add one reason.]] For example: with `int x`, the line `x = \"hi\"` is a semantic error, because the types do not match."),
        R("!!A missing `;` is not a lexical error.!! Every character is fine; only the order is broken, so it is a syntax error."),
      ], { legacyStep: 11, source: "Lecture 01 p. 20" }),
  ]);

// ===== c07 · Alphabet, string, language =====
const c7items = (named) => [
  label("lab-bag", named ? "alphabet Σ" : "the bag", 200, 85, { tone: "muted" }),
  code("bag", "{ 0, 1 }", 200, 140),
  ["0", "1", "1", "0"].map((c, i) => char("r" + i, c, 400 + i * 50, 280, named ? {} : H)),
  label("lab-row", named ? "string" : "one row", 475, 215, { tone: "muted", ...(named ? {} : H) }),
  label("len", named ? "|0110| = 4" : "4 tiles", 475, 345, named ? {} : H),
  slot("empty", named ? "ε" : "", 780, 280, { w: 120, ...(named ? {} : H) }),
  label("len0", named ? "|ε| = 0" : "0 tiles", 780, 345, named ? {} : H),
  code("coll", "{ 0, 01, 0110 }", 500, 470, named ? {} : H),
  label("lab-coll", named ? "language" : "a set of rows", 500, 530, { tone: "muted", ...(named ? {} : H) }),
];
C("c07", "Alphabet, string and language",
  "Differentiate ε, ∅ and {ε}: ε is a string of length 0; ∅ is a language with no strings; {ε} is a language with exactly one string.",
  [
    S("c07-why", "why", "Saying exactly which words are allowed",
      st(text("rule", "a letter, then letters or digits", 500, 200), label("q1", "is _ a letter?", 330, 300, { tone: "look", hidden: true }), label("q2", "is an empty word allowed?", 680, 300, { tone: "look", hidden: true })),
      [
        R("Our patterns are written in everyday words, like 'a letter, then letters or digits'. Everyday words can be vague. Is `_` a letter? Is a word with nothing in it allowed?", [appear("q1", "q2")]),
        R("To write patterns precisely, we first need three exact ideas: the symbols we may use, a row of those symbols, and a collection of rows."),
      ], { legacyStep: 17, source: "Lecture 02 p. 3" }),
    S("c07-picture", "picture", "Picture Scrabble tiles",
      st(code("bagp", "{ A, B, C, … }", 200, 160), code("rowp", "C A T", 500, 160), code("dict", "{ CAT, ACT, TAB }", 800, 160),
        label("lb1", "tile bag", 200, 230, { tone: "muted" }), label("lb2", "a row", 500, 230, { tone: "muted" }), label("lb3", "a dictionary", 800, 230, { tone: "muted" })),
      [
        R("Think of Scrabble. There is a fixed bag of tile types. You lay tiles in a row to make a word. A dictionary is a chosen collection of rows.", [trace("bagp", "rowp", "dict")]),
        R("An empty row is still a row, just with no tiles. An empty dictionary has no rows at all. ++Keep those two apart++; they matter in a moment."),
      ], { legacyStep: 17, source: "Analogy from the block 01 notes" }),
    S("c07-build", "build", "Tiles, rows and sets with 0 and 1",
      st(c7items(false)),
      [
        R("Take just two tile types, `0` and `1`. That is our whole bag.", [mark("bag")]),
        R("Lay four tiles: `0 1 1 0`. That is one row. Its length is 4, the number of tiles in it.", [unmark("bag"), appear("r0", "r1", "r2", "r3", "lab-row", "len")]),
        R("A row with no tiles at all is still a row. Its length is 0.", [appear("empty", "len0")]),
        R("Now collect some rows in a set, written in curly brackets: `{ 0, 01, 0110 }`. Order inside does not matter. Any set of rows counts, even an empty one.", [appear("coll", "lab-coll")]),
      ], { legacyStep: 18, source: "Lecture 02 p. 3; Lecture 03 p. 3" }),
    S("c07-name", "name", "Name it: alphabet, string, language",
      st(c7items(false).flat().map((e) => ({ ...e, hidden: undefined }))),
      [
        R("The fixed, non-empty bag of symbols is the **alphabet**, written Σ. Here Σ = {0, 1}. A row of symbols from Σ is a **string**, and |0110| = 4 is its length.", [set("lab-bag", "alphabet Σ"), set("lab-row", "string"), set("len", "|0110| = 4")]),
        R("The row with no symbols is the **empty string**, written ε, with length 0. ε is a string, not a symbol, so ε is never in Σ.", [set("empty", "ε"), set("len0", "|ε| = 0")]),
        R("Any set of strings is a **language**. The set with no strings at all is the **empty language**, written ∅.", [set("lab-coll", "language")]),
      ], { legacyStep: 17, source: "Lecture 02 p. 3 (ε can never be part of Σ)" }),
    S("c07-watch", "watchout", "Watch out: ∅ is not {ε}",
      st(label("l-a", "∅", 300, 170, { tone: "look" }), code("box-a", "{   }", 300, 260), label("n-a", "0 strings", 300, 340, { tone: "reason", hidden: true }),
        label("l-b", "{ε}", 700, 170, { tone: "look" }), code("box-b", "{ ε }", 700, 260), label("n-b", "1 string", 700, 340, { tone: "reason", hidden: true })),
      [
        R("Here are two languages. On the left, ∅ holds no strings at all. On the right, {ε} holds one string: the empty string."),
        R("!!They look alike, but they are different.!! Count the strings inside: ∅ has 0, {ε} has 1. Counting always settles it.", [appear("n-a", "n-b")], "Khaali dabba ≠ khaali parchi wala dabba."),
      ], { legacyStep: 21, source: "Lecture 02 p. 3" }),
    S("c07-check", "check", "Check: ε, ∅ and Σ",
      st(code("sig", "Σ = { 0, 1 }", 500, 250)),
      [R("Remember what kind of thing ε is, and count before you choose.")],
      {
        legacyStep: 21,
        check: {
          prompt: "Which statement is correct?",
          options: ["ε is a symbol of Σ = {0, 1}, like 0 and 1", "∅ and {ε} both contain zero strings, so they are equal", "|ε| = 0, and {ε} contains one string"],
          answer: 2,
          why: "ε is the empty string: a string with no symbols, so its length |ε| is 0. The language {ε} has exactly one member, the string ε, so it contains one string. ∅ contains zero strings, which is why ∅ and {ε} are different. And ε is a string, never a symbol, so it is never in Σ.",
          wrong: {
            "0": "Σ holds symbols only. ε is a string of length 0, not a symbol, so ε is never in Σ.",
            "1": "Count again: ∅ has 0 strings, but {ε} has 1 string, the empty string.",
          },
        },
      }),
    S("c07-exam", "exam", "Exam line: ε vs ∅ vs {ε}",
      st(code("x1", "ε   : a string, length 0", 500, 180), code("x2", "∅   : a language, 0 strings", 500, 270), code("x3", "{ε} : a language, 1 string", 500, 360)),
      [
        R("[[Differentiate ε, ∅ and {ε}.]] Write three short lines: ε is a string of length 0. ∅ is a language with no strings. {ε} is a language with exactly one string, ε."),
        R("Add one more fact: Σ is a finite, non-empty set of symbols, and ε is never in Σ."),
      ], { legacyStep: 22, source: "Lecture 02 p. 3" }),
  ]);

// ===== c08 · Union, concatenation, star =====
const GX = [420, 560], GY = [250, 320, 390, 460], L1 = ["a", "b", "c", "d"], L2 = ["1", "2"];
C("c08", "Union, concatenation and star",
  "Compute L₁L₂ and L₁ ∪ L₂ for small sets, and remember that L* always contains ε.",
  [
    S("c08-why", "why", "Describing an endless set in a few symbols",
      st(code("ids", "{ x, y, x1, total, newval, … }", 500, 220), label("endless", "never ends", 500, 290, { tone: "look", hidden: true })),
      [
        R("The set of all identifiers never ends. We cannot list it. We need a short formula that describes the whole set.", [appear("endless")]),
        R("The idea: start from single symbols, then combine them with three simple operations. Each operation builds a bigger language out of smaller ones."),
      ], { legacyStep: 23, source: "Lecture 02 p. 5 ('finite notation, infinite language')" }),
    S("c08-picture", "picture", "Picture a tea stall",
      st(code("o1", "tea | coffee", 500, 160), code("o2", "tea biscuit", 500, 280, H), code("o3", "tea tea tea …", 500, 400, H)),
      [
        R("At a tea stall you can order tea or coffee: you pick one. Or tea then a biscuit: one after the other, in that order.", [appear("o2")]),
        R("Or as many cups of tea as you like, one after another, even none at all.", [appear("o3")], "Ya yeh, ya woh. Pehle yeh, phir woh. Jitne chaho."),
      ], { legacyStep: 23, source: "Analogy from the block 01 notes" }),
    S("c08-build1", "build", "Pick one: a|b",
      st(code("rx", "a|b", 250, 150), code("res", "{ a, b }", 700, 150, H),
        code("l1", "L₁ = { a, b, c, d }", 250, 320), code("l2", "L₂ = { 1, 2 }", 250, 400), code("res2", "{ a, b, c, d, 1, 2 }", 720, 360, H)),
      [
        R("Write `a|b`. The bar means 'pick one side'. So `a|b` describes exactly two strings, `a` and `b`.", [appear("res"), arrow("rx", "res")]),
        R("It works on whole languages too. Take your teacher's two languages (L for language), L₁ = {a, b, c, d} and L₂ = {1, 2}. Picking from either side gives {a, b, c, d, 1, 2}: everything in either, 6 strings.", [appear("res2"), arrow("l1", "res2"), arrow("l2", "res2")]),
      ], { legacyStep: 23, source: "Lecture 02 pp. 6, 9" }),
    S("c08-build2", "build", "One after the other: L₁L₂",
      st(label("hl1", "L₁", 280, 170, { tone: "muted" }), L2.map((s, j) => chip("h" + j, s, GX[j], 170)),
        L1.map((s, i) => chip("v" + i, s, 280, GY[i])),
        L1.flatMap((a, i) => L2.map((b, j) => chip("g" + i + j, a + b, GX[j], GY[i], H)))),
      [
        R("Writing two things side by side means 'this, then that'. So `ab` describes one string: `a` followed by `b`."),
        R("On languages, glue every string of L₁ to every string of L₂. Start with `a`: that gives `a1` and `a2`.", [mark("v0"), appear("g00", "g01")]),
        R("Then `b`, `c` and `d` the same way: 4 strings times 2 strings gives 8. This set is written L₁L₂. ++Order matters: `a1` is in, but `1a` is not.++", [unmark("v0"), appear("g10", "g11", "g20", "g21", "g30", "g31")]),
      ], { legacyStep: 24, source: "Lecture 02 p. 9" }),
    S("c08-build3", "build", "As many as you like: a*",
      st(code("ra", "a*", 180, 160), ["ε", "a", "aa", "aaa", "…"].map((s, i) => chip("sa" + i, s, [340, 430, 530, 650, 760][i], 160, H)),
        code("rb", "(0|1)*", 180, 360, H), ["ε", "0", "1", "01", "110", "…"].map((s, i) => chip("sb" + i, s, [340, 430, 520, 610, 715, 820][i], 360, H))),
      [
        R("Writing `*` after something means 'repeat it zero or more times'. So `a*` describes ε, `a`, `aa`, `aaa`, and so on forever.", [appear("sa0", "sa1", "sa2", "sa3", "sa4"), trace("sa0", "sa1", "sa2", "sa3")]),
        R("==Zero repeats is allowed==, so ε is always in the result. ++That is how a short formula describes an endless set.++", [mark("sa0")]),
        R("Combine them: `(0|1)*` means 'pick 0 or 1, as many times as you like'. That is every string of 0s and 1s, including ε.", [unmark("sa0"), appear("rb", "sb0", "sb1", "sb2", "sb3", "sb4", "sb5")]),
      ], { legacyStep: 25, source: "Lecture 02 pp. 6–7" }),
    S("c08-name", "name", "Name it: regular expression, union, concatenation, star",
      st(code("f1", "r|s", 250, 170), label("n1", "pick one side", 650, 170, { tone: "muted" }),
        code("f2", "rs", 250, 280), label("n2", "this, then that", 650, 280, { tone: "muted" }),
        code("f3", "r*", 250, 390), label("n3", "zero or more repeats", 650, 390, { tone: "muted" })),
      [
        R("A formula like `(0|1)*` is a **regular expression**, or regex. In a few symbols it names a language, often an endless one."),
        R("`|` is **union**: strings from either side. Side by side is **concatenation**: one string, then the other. `*` is the **Kleene star**: zero or more repeats, so its result always includes ε.", [set("n1", "union"), set("n2", "concatenation"), set("n3", "Kleene star")]),
        R("On whole languages we write L₁ ∪ L₂ for the union, L₁L₂ for the concatenation, and L* for zero or more copies of L."),
      ], { legacyStep: 23, source: "Lecture 02 p. 6 (the six defining rules)" }),
    S("c08-check", "check", "Check: count a concatenation",
      st(code("l1", "L₁ = { x, y }", 500, 200), code("l2", "L₂ = { 0, 1, 2 }", 500, 290)),
      [R("Use concatenation exactly as you built it on the grid.")],
      {
        legacyStep: 24,
        check: {
          prompt: "How many strings are in L₁L₂?",
          options: ["5", "6", "9"],
          answer: 1,
          why: "Concatenation glues each string of L₁ to each string of L₂: x0, x1, x2, y0, y1, y2. That is 2 × 3 = 6 strings. The answer 5 is the size of the union {x, y, 0, 1, 2}, which only collects everything in either set.",
          wrong: {
            "0": "5 is the union L₁ ∪ L₂ = {x, y, 0, 1, 2}. Concatenation glues pairs, one string from each side.",
            "2": "9 would need 3 strings in L₁. L₁ has 2 strings, so there are 2 × 3 pairs.",
          },
        },
      }),
    S("c08-exam", "exam", "Exam line: operations on languages",
      st(code("x1", "L₁L₂ : 4 × 2 = 8 strings", 500, 180), code("x2", "L₁ ∪ L₂ : 6 strings", 500, 270), code("x3", "ε ∈ L₁*  always", 500, 360)),
      [
        R("[[Short questions ask you to compute L₁L₂, L₁ ∪ L₂ or L₁*.]] For your teacher's L₁ = {a, b, c, d} and L₂ = {1, 2}: L₁L₂ has 8 strings and L₁ ∪ L₂ has 6."),
        R("!!Concatenation keeps order: `ab` is not `ba`.!! And L₁* always contains ε, because zero repeats are allowed."),
      ], { legacyStep: 26, source: "Lecture 02 p. 9; Lecture 03 p. 26 (rs ≠ sr)" }),
  ]);

// ===== c09 · Precedence =====
const absL = ["a", "b", "a", "b"];
C("c09", "Precedence: who the star grabs",
  "Precedence is star, then concatenation, then union: bracket it back, so ab*|c = (a(b*))|c.",
  [
    S("c09-why", "why", "What does ab* mean?",
      st(code("rx", "ab*", 500, 200), code("m1", "2 + 3 × 4 = 14", 500, 380, H)),
      [
        R("Look at `ab*`. You could read it two ways. Does the star repeat only the `b`, or the pair `ab`?", [mark("rx")]),
        R("In arithmetic, `2 + 3 × 4` is 14, not 20, because × is done before +. A regex needs a rule like that too, or `ab*` would be unclear.", [unmark("rx"), appear("m1")]),
      ], { legacyStep: 27, source: "Lecture 02 p. 7" }),
    S("c09-build", "build", "Who the star grabs",
      st(char("x-a", "a", 440, 140), char("x-b", "b", 500, 140), char("x-s", "*", 560, 140),
        code("res1", "{ a, ab, abb, … }", 500, 215, H),
        ["(", "a", "b", ")", "*"].map((c, i) => char("y" + i, c, 410 + i * 45, 320, H)),
        code("res2", "{ ε, ab, abab, … }", 500, 395, H),
        code("res3", "ab|c  =  (ab)|c", 500, 510, H)),
      [
        R("Rule one: the star grabs only the one thing just before it. In `ab*`, that is the `b`.", [mark("x-b"), arrow("x-s", "x-b")]),
        R("So `ab*` means one `a`, then any number of `b`s: `a`, `ab`, `abb`, and so on.", [appear("res1")]),
        R("To repeat the pair, put brackets around it: `(ab)*`. Now the star grabs the whole bracket: ε, `ab`, `abab`, and so on.", [unmark("x-b"), appear("y0", "y1", "y2", "y3", "y4", "res2"), arrow("y4", "y3")]),
        R("Rule two: side-by-side joining comes before `|`. So `ab|c` means `(ab)|c`: either `ab` or `c`.", [appear("res3")]),
      ], { legacyStep: 27, source: "Lecture 02 p. 7" }),
    S("c09-name", "name", "Name it: precedence",
      st(label("lad1", "1 · star (strongest)", 240, 200, H), label("lad2", "2 · concatenation", 240, 280, H), label("lad3", "3 · union (weakest)", 240, 360, H),
        code("p0", "ab*|c", 720, 200, H), code("p1", "a(b*)|c", 720, 280, H), code("p2", "(a(b*))|c", 720, 360, H)),
      [
        R("The rule for what grabs first is called **precedence**. Star is strongest, then concatenation, then union is weakest.", [appear("lad1", "lad2", "lad3")]),
        R("To read `ab*|c`, add brackets in that order. Star first: `a(b*)|c`. Concatenation next: `(a(b*))|c`. Union last.", [appear("p0", "p1", "p2"), trace("p0", "p1", "p2")]),
        R("So `ab*|c` describes `c`, `a`, `ab`, `abb`, and so on. ++When unsure, put the brackets back in.++", [], "Star sabse pehle pakadta hai."),
      ], { legacyStep: 27, source: "Lecture 02 p. 7 (ab*|c means (a(b)*)|(c))" }),
    S("c09-watch", "watchout", "Watch out: ab* vs (ab)* on abab",
      st(code("rl", "ab*", 270, 110), absL.map((c, i) => char("L" + i, c, 180 + i * 60, 230)), label("vl", "?", 270, 330),
        code("rr", "(ab)*", 730, 110), absL.map((c, i) => char("R" + i, c, 640 + i * 60, 230)), label("vr", "?", 730, 330)),
      [
        R("Test the string `abab` on both. Left, `ab*` wants one `a`, then only `b`s. `a` fits, `b` fits, then a second `a` arrives. !!Nothing in `ab*` allows it.!!", [trace("L0", "L1"), mark("L2"), set("vl", "no match ✗")]),
        R("Right, `(ab)*` repeats the pair. `ab` is one copy, and `ab` is a second copy. ++The whole string is used up++, so it matches.", [trace("R0", "R1", "R2", "R3"), set("vr", "match ✓")]),
      ], { legacyStep: 28, source: "research/walkthrough-v2/explanation.md §3D" }),
    S("c09-check", "check", "Check: read a|b*",
      st(code("rx", "a|b*", 500, 250)),
      [R("Use precedence: star first, then concatenation, then union.")],
      {
        legacyStep: 29,
        check: {
          prompt: "Which string matches `a|b*`?",
          options: ["`ab`", "`bbb`", "`ba`"],
          answer: 1,
          why: "Star binds first, so `a|b*` means `a | (b*)`: either `a` on its own, or any number of `b`s. `bbb` is three `b`s, so it matches the right side. `ab` and `ba` mix both sides, but union lets you pick only one side. `(a|b)*` would accept all three.",
          wrong: {
            "0": "`ab` needs an `a` and then a `b`. Union picks one side only: either `a`, or some `b`s, never both.",
            "2": "`ba` mixes the two sides of the union. Only `(a|b)*` lets you mix `a`s and `b`s.",
          },
        },
      }),
    S("c09-exam", "exam", "Exam line: bracket it back",
      st(code("x1", "ab*|c  =  (a(b*))|c", 500, 160), code("x2", "a(a|b)*  : starts with a", 500, 280), code("x3", "(a|b)*a  : ends with a", 500, 370)),
      [
        R("[[MCQs test precedence: star, then concatenation, then union.]] Bracket the regex back before you answer: `ab*|c` is `(a(b*))|c`. !!`ab*` is not `(ab)*`.!!"),
        R("Your teacher's two favourite examples: `a(a|b)*` is every string that starts with `a`, and `(a|b)*a` is every string that ends with `a`. Neither contains ε."),
      ], { legacyStep: 30, source: "Lecture 02 pp. 7, 10" }),
  ]);

// ===== c10 · Plus, ?, character classes =====
C("c10", "Plus, question mark and character classes",
  "The only difference between L* and L⁺ is ε: L* always contains it, L⁺ only if L does.",
  [
    S("c10-why", "why", "Some formulas get long",
      st(code("long", "0|1|2|3|4|5|6|7|8|9", 500, 200), code("twice", "digit digit*", 500, 330, H)),
      [
        R("Any one digit is `0|1|2|3|4|5|6|7|8|9`. That is long to write every time you need a digit.", [mark("long")]),
        R("Write `digit` for 'any one digit'. Then 'one or more digits' needs it twice, `digit digit*`: once for the first, then a star for the rest. Writers wanted shorter ways to say these common things.", [unmark("long"), appear("twice")]),
      ], { legacyStep: 31, source: "Lecture 03 p. 15" }),
    S("c10-build", "build", "Three shortcuts",
      st(code("a1", "0|1|…|9", 280, 170, H), code("b1", "[0-9]", 760, 170, H),
        code("a2", "digit digit*", 280, 290, H), code("b2", "digit⁺", 760, 290, H),
        code("a3", "x|ε", 280, 410, H), code("b3", "x?", 760, 410, H)),
      [
        R("Square brackets list choices. `[0-9]` means any one digit, and `[a-z]` any one lowercase letter. It is a short union.", [appear("a1", "b1"), arrow("a1", "b1")]),
        R("A raised `+` means one or more: `digit⁺` is `digit digit*`. ++Unlike the star, it does not allow zero.++", [appear("a2", "b2"), arrow("a2", "b2")]),
        R("A `?` means optional, take it or leave it: `x?` is `x|ε`.", [appear("a3", "b3"), arrow("a3", "b3")]),
        R("None of these adds new power. Each one expands back into union, concatenation and star."),
      ], { legacyStep: 31, source: "Lecture 03 p. 15" }),
    S("c10-name", "name", "Name it: character class, positive closure, optional",
      st(code("b1", "[0-9]", 300, 170), label("n1", "character class", 650, 170, H),
        code("b2", "r⁺", 300, 290), label("n2", "positive closure", 650, 290, H),
        code("b3", "r?", 300, 410), label("n3", "optional operator", 650, 410, H)),
      [
        R("`[0-9]` is a **character class**: a short union of single symbols. `[^abc]` means any symbol except `a`, `b` or `c`.", [appear("n1")]),
        R("r⁺ is the **positive closure**: one or more copies of r. r? uses the **optional operator**: r, or nothing.", [appear("n2", "n3")], "Plus matlab kam se kam ek."),
        R("Compare L*, zero or more copies of L, with L⁺, one or more copies. L* always contains ε. L⁺ contains ε only if L itself does, because one copy of ε is still ε. Your teacher calls this the most common slip."),
      ], { legacyStep: 31, source: "Lecture 03 p. 15; Lecture 02 p. 9 ('the most common slip')" }),
    S("c10-watch", "watchout", "Watch out: two meanings of +",
      st(code("u", "(a+b)*abb", 280, 220), label("ul", "+ between: union", 280, 300, { tone: "reason", hidden: true }),
        code("p", "a⁺", 720, 220), label("pl", "raised +: one or more", 720, 300, { tone: "reason", hidden: true })),
      [
        R("Your teacher sometimes writes union with `+`, as in `(a+b)*abb`. ==A `+` between two things means union==, the same as `|`.", [appear("ul")]),
        R("A raised `+` after something, like `a⁺`, means one or more. !!Look at where the `+` sits before you decide.!! In Lex, the tool that turns regexes into a lexer, `a+` means one or more.", [appear("pl")]),
      ], { legacyStep: 32, source: "Lecture 02 p. 10 (| = +)" }),
    S("c10-check", "check", "Check: which closure has ε?",
      st(code("L", "L = { a }", 500, 250)),
      [R("Think about whether zero copies are allowed, and what zero copies give you.")],
      {
        legacyStep: 25,
        check: {
          prompt: "L = {a}. Which language contains ε?",
          options: ["L⁺", "L*", "Both L⁺ and L*"],
          answer: 1,
          why: "L* allows zero copies, and zero copies give ε, so ε is in L*. L⁺ needs at least one copy of `a`, so its shortest string is `a`. L⁺ would contain ε only if L itself contained ε, and {a} does not.",
          wrong: {
            "0": "L⁺ means one or more copies of `a`, so its shortest string is `a`, not ε.",
            "2": "Only L* allows zero copies. L⁺ gets ε only when L already contains ε.",
          },
        },
      }),
    S("c10-exam", "exam", "Exam line: L* vs L⁺",
      st(code("x1", "r⁺ = r r*", 500, 180), code("x2", "r? = r | ε", 500, 270), code("x3", "[0-9] = 0 | 1 | … | 9", 500, 360)),
      [
        R("[[MCQ favourite: the only difference between L* and L⁺ is ε.]] Also know the expansions: r⁺ = r r* and r? = r | ε."),
        R("Shorthand adds no power. Anything written with it can be rewritten with union, concatenation and star alone. !!Do not write `digit*` where at least one digit is needed.!!"),
      ], { legacyStep: 34, source: "Lecture 02 p. 9; Lecture 03 p. 15" }),
  ]);

// ===== c11 · Regular definitions and the identifier =====
const ID_TESTS = [["x", true], ["newval", true], ["x1", true], ["1x", false]];
const defLines = (hidden) => [
  code("d1", "letter → [A-Za-z]", 500, 150, hidden ? H : {}),
  code("d2", "digit  → [0-9]", 500, 240, hidden ? H : {}),
  code("d3", "id     → letter ( letter | digit )*", 500, 330, hidden ? H : {}),
];
C("c11", "Regular definitions and the identifier",
  "Write regular definitions smallest-first: letter, digit, then id → letter ( letter | digit )*.",
  [
    S("c11-why", "why", "One giant regex is hard to read",
      st(code("big", "(A|…|Z|a|…|z)((A|…|Z|a|…|z)|(0|…|9))*", 500, 220)),
      [
        R("Here is the identifier pattern written as one regex. It works, but it is hard to read and easy to get wrong.", [mark("big")]),
        R("Notice that the same chunk, 'any letter', appears twice. It would be easier to give each chunk a name once, and then reuse the name."),
      ], { legacyStep: 33, source: "Lecture 03 p. 17 ('without the names, the same thing reads…')" }),
    S("c11-picture", "picture", "Picture your phone contacts",
      st(code("c1", "Mom → 98xxxxxx10", 500, 200), code("c2", "call Mom", 500, 320, H)),
      [
        R("You save a number once under a name like 'Mom'. After that you just tap 'Mom' instead of typing ten digits.", [appear("c2")]),
        R("You can use a name only after saving it. And you cannot save Mom's number as just 'Mom': the name would point back at itself, with no real digits anywhere.", [], "Pehle naam save karo, phir use karo."),
      ], { legacyStep: 33, source: "Analogy from the block 01 notes" }),
    S("c11-build", "build", "Name the chunks, then build id",
      st(defLines(true), ID_TESTS.map(([s], i) => code("t" + i, s, [230, 410, 590, 770][i], 450, H)),
        ID_TESTS.map(([, ok], i) => label("v" + i, ok ? "✓" : "✗", [230, 410, 590, 770][i], 515, { tone: ok ? "reason" : "trap", hidden: true }))),
      [
        R("First name the small chunks. Read the arrow → as 'is defined as'. `letter` is any letter, `[A-Za-z]`: a capital from A to Z or a small letter from a to z. `digit` is any digit, `[0-9]`.", [appear("d1", "d2")]),
        R("Now build the identifier from those names: a letter first, then any mix of letters and digits.", [appear("d3")]),
        R("Test it. `x`, `newval` and `x1` all start with a letter, so they match. ++`1x` starts with a digit++, so it fails.", [appear("t0", "t1", "t2", "t3", "v0", "v1", "v2", "v3")]),
      ], { legacyStep: 39, source: "Lecture 03 p. 17" }),
    S("c11-name", "name", "Name it: regular definition",
      st(code("g1", "d₁ → r₁", 280, 170), code("g2", "d₂ → r₂", 280, 250), code("g3", "⋮", 280, 320), code("g4", "dₙ → rₙ", 280, 390),
        label("note", "rᵢ uses only Σ and d₁ … dᵢ₋₁", 700, 280, { tone: "reason", hidden: true })),
      [
        R("A list of named regexes like this is a **regular definition**. Each line has the form name → regex, and every name is different."),
        R("++Each regex may use only symbols and names from earlier lines.++ So `id` may use `letter` and `digit`, because they come first.", [appear("note")]),
      ], { legacyStep: 33, source: "Lecture 03 p. 16" }),
    S("c11-watch", "watchout", "Watch out: no name may use itself",
      st(code("bad", "paren → ( paren ) | ε", 500, 220, { tone: "trap" }), label("why", "needs something stronger than a regex", 500, 320, { tone: "muted", hidden: true })),
      [
        R("Try to describe balanced brackets like `(())` with `paren → ( paren ) | ε`. It says: a real bracket pair around a smaller balanced string, or nothing. The name `paren` appears on its own right side.", [mark("bad")]),
        R("!!That is not allowed in a regular definition.!! A name may only look back at earlier lines. Needing a name inside itself means the job needs something stronger than a regex.", [appear("why")]),
      ], { legacyStep: 33, source: "Lecture 03 p. 16 ('no definition may refer to itself')" }),
    S("c11-try", "try", "Try it: the identifier regex",
      st(label("your", "your turn", 500, 300, { tone: "muted" })),
      [R("This box uses Lex notation: `[A-Za-z][A-Za-z0-9]*`. Edit the pattern and watch each test light up. Try adding `_` inside both brackets so that `new_val` matches.")],
      { legacyStep: 39, widget: { kind: "regex", pattern: "[A-Za-z][A-Za-z0-9]*", tests: ["x", "newval", "x1", "1x", "new_val", "if"] } }),
    S("c11-check", "check", "Check: which lexeme fails id?",
      st(code("d3", "id → letter ( letter | digit )*", 500, 250)),
      [R("Use the definition exactly as written, one character at a time.")],
      {
        legacyStep: 39,
        check: {
          prompt: "Which lexeme does `id → letter ( letter | digit )*` reject?",
          options: ["`a1b2`", "`total`", "`9lives`"],
          answer: 2,
          why: "The definition demands a letter first. `9lives` starts with the digit `9`, so it fails at the very first character. `a1b2` starts with the letter `a` and then mixes letters and digits, which the star allows. `total` is all letters.",
          wrong: {
            "0": "`a1b2` starts with a letter. After that, `( letter | digit )*` allows any mix of letters and digits.",
            "1": "`total` is a letter followed by more letters, so it matches.",
          },
        },
      }),
    S("c11-exam", "exam", "Exam line: regular definitions for id",
      st(code("e1", "letter → A | B | … | Z | a | b | … | z", 500, 170), code("e2", "digit  → 0 | 1 | … | 9", 500, 260), code("e3", "id     → letter ( letter | digit )*", 500, 350)),
      [
        R("[[Write regular definitions for identifiers.]] Define the small names first, then build: letter, then digit, then id → letter ( letter | digit )*."),
        R("Every name must be defined above the line that uses it. !!Never let a name use itself.!! Then test one match, such as `x1`, and one near miss, such as `1x`."),
      ], { legacyStep: 34, source: "Lecture 03 pp. 16–17" }),
  ]);

// ===== c12 · The unsigned number =====
C("c12", "Building the unsigned number",
  "Mid-Sem Set A Q2: num in Lex is [0-9]+(\\.[0-9]+)?; as regular definitions, digit → [0-9], digits → digit⁺, opt-fraction → ( . digits )?, num → digits opt-fraction.",
  [
    S("c12-why", "why", "The mid-sem question",
      st(text("q1", "TEST ITEM 1: Regular Expression for 'num'", 500, 110), text("q2", "positive numbers, including integers", 500, 170), text("q3", "and optional decimal fractions", 500, 220),
        ["12", "3.14"].map((s, i) => code("in" + i, s, [250, 400][i], 360, H)), [".5", "12."].map((s, i) => code("out" + i, s, [620, 770][i], 360, H)),
        label("lin", "must match", 325, 430, { tone: "reason", hidden: true }), label("lout", "must not match", 695, 430, { tone: "trap", hidden: true })),
      [
        R("Your mid-sem paper asked for exactly this: a regex for `num`, positive numbers, whole or with an optional decimal part."),
        R("So `12` and `3.14` must match. But `.5` and `12.` must not, ++because a decimal point needs digits on both sides here++. We build the answer piece by piece.", [appear("in0", "in1", "out0", "out1", "lin", "lout")]),
      ], { legacyStep: 1, source: "CD MidSem 2026 Written Set A, Q2 TEST ITEM 1; Lecture 03 p. 21" }),
    S("c12-build1", "build", "Piece 1: the digits",
      st(code("n1", "digit  → [0-9]", 500, 130, H), code("n2", "digits → digit⁺", 500, 210, H),
        [["12", true], ["0", true], ["3.14", false]].map(([s], i) => code("t" + i, s, [250, 500, 750][i], 380, H)),
        [["12", true], ["0", true], ["3.14", false]].map(([, ok], i) => label("v" + i, ok ? "✓" : "✗", [250, 500, 750][i], 445, { tone: ok ? "reason" : "trap", hidden: true }))),
      [
        R("Start with one digit: `digit → [0-9]`. A number needs at least one of them.", [appear("n1")]),
        R("One or more digits is `digits → digit⁺`. ==We use ⁺, not *==, because `digit*` would also allow no digits at all, the empty string.", [appear("n2")]),
        R("So far `digits` matches `12` and `0`, but not `3.14`: the dot is not a digit.", [appear("t0", "t1", "t2", "v0", "v1", "v2")]),
      ], { legacyStep: 40, source: "Lecture 03 p. 17" }),
    S("c12-build2", "build", "Piece 2: the optional fraction",
      st(code("n1", "digit  → [0-9]", 500, 130), code("n2", "digits → digit⁺", 500, 210),
        code("n3", "opt-fraction → ( . digits )", 500, 290, H), code("n4", "num → digits opt-fraction", 500, 370, H),
        chip("p1", "3", 420, 480, H), chip("p2", ".14", 560, 480, H),
        label("pl1", "digits", 420, 545, { tone: "reason", hidden: true }), label("pl2", "opt-fraction", 580, 545, { tone: "reason", hidden: true })),
      [
        R("A fraction is a dot followed by digits. The two parts belong together, so we put them in one bracket.", [appear("n3")]),
        R("The whole fraction may be left out, so put `?` after the bracket and call it `opt-fraction`. ++The `?` covers the whole bracket: take all of it, or none of it.++", [set("n3", "opt-fraction → ( . digits )?"), mark("n3")]),
        R("Join the pieces: `num → digits opt-fraction`. Now `3.14` matches: `3` is the digits, and `.14` is the fraction.", [unmark("n3"), appear("n4", "p1", "p2", "pl1", "pl2")]),
      ], { legacyStep: 40, source: "Lecture 03 p. 17" }),
    S("c12-name", "name", "Name it: unsigned number, escaped dot",
      st(code("n2", "digits → digit⁺", 500, 110), code("n3", "opt-fraction → ( . digits )?", 500, 180),
        code("n5", "opt-exponent → ( E (+|-)? digits )?", 500, 250, H),
        label("lexl", "Lex form", 500, 380, { tone: "muted", hidden: true }), code("lex", "[0-9]+(\\.[0-9]+)?", 500, 440, H)),
      [
        R("A number with no sign in front is an **unsigned number**. Your teacher's full version also allows an exponent: `6E4` means 6 × 10⁴, that is 60000. `opt-exponent → ( E (+|-)? digits )?`, where `(+|-)?` is an optional sign.", [appear("n5")]),
        R("In Lex code you write the mid-sem answer on one line: `[0-9]+(\\.[0-9]+)?`. The backslash makes an **escaped dot**: in Lex a bare `.` means any character, so `\\.` means a real dot.", [appear("lexl", "lex"), mark("lex")]),
      ], { legacyStep: 42, source: "Lecture 03 p. 17; Lex notation from Mid-Sem Set A Q2" }),
    S("c12-watch", "watchout", "Watch out: near misses",
      st(code("m1", "12.", 200, 160), label("w1", "dot, then no digits ✗", 600, 160, { tone: "trap", hidden: true }),
        code("m2", ".5", 200, 280), label("w2", "no digits before the dot ✗", 600, 280, { tone: "trap", hidden: true }),
        code("m3", "[0-9]*(\\.[0-9]+)?", 200, 420), label("w3", "matches the empty string ✗", 640, 420, { tone: "trap", hidden: true })),
      [
        R("`12.`: the digits part takes `12`, then the dot opens the fraction. ==The fraction needs digits after the dot==, and none come. So no match.", [mark("m1"), appear("w1")]),
        R("`.5`: the very first piece, `digits`, needs a digit. A dot is not a digit, so it fails at once.", [unmark("m1"), appear("w2")], "Poora lo ya chhodo."),
        R("!!A common slip is writing `[0-9]*`.!! Then even the empty string, with no digits at all, counts as a number.", [appear("w3")]),
      ], { legacyStep: 41, source: "Lecture 03 p. 21 (.5 and 12. rejected)" }),
    S("c12-try", "try", "Try it: the num regex",
      st(label("your", "your turn", 500, 300, { tone: "muted" })),
      [R("Edit the pattern and watch the tests. Then add the exponent part, `(E[+-]?[0-9]+)?`, at the end. Watch `6E4` turn green while `1E` stays red.")],
      { legacyStep: 41, widget: { kind: "regex", pattern: "[0-9]+(\\.[0-9]+)?", tests: ["12", "3.14", "0", ".5", "12.", "1E", "6E4"] } }),
    S("c12-check", "check", "Check: which lexeme is a num?",
      st(code("n4", "num → digits ( . digits )?", 500, 250)),
      [R("Use `num → digits opt-fraction`, where the fraction is a dot and digits, or nothing.")],
      {
        legacyStep: 41,
        check: {
          prompt: "Which lexeme matches `num`?",
          options: ["`7.`", "`0.25`", "`.25`"],
          answer: 1,
          why: "`0.25` has digits (`0`), then a dot, then digits (`25`), so every piece is complete. `7.` opens the fraction with a dot but has no digits after it. `.25` has no digits before the dot, and the first `digits` piece is required.",
          wrong: {
            "0": "After the dot the fraction needs at least one digit. `7.` stops right after the dot.",
            "2": "`num` must begin with `digits`, at least one digit. `.25` begins with a dot.",
          },
        },
      }),
    S("c12-exam", "exam", "Exam line: num, as the mid-sem asked",
      st(code("lex", "[0-9]+(\\.[0-9]+)?", 500, 140),
        code("e1", "digit → [0-9]", 500, 250), code("e2", "digits → digit⁺", 500, 320), code("e3", "opt-fraction → ( . digits )?", 500, 390), code("e4", "num → digits opt-fraction", 500, 460)),
      [
        R("[[Regex for num, positive numbers with an optional decimal fraction: `[0-9]+(\\.[0-9]+)?`.]] That one line answered the mid-sem item."),
        R("For the regular-definition version, write the four lines smallest-first. Then test a match, `3.14`, and a near miss, `12.`, beside your answer."),
      ], { legacyStep: 42, source: "CD MidSem 2026 Written Set A, Q2; Lecture 03 p. 17" }),
  ]);

// ===== c13 · What regex cannot do =====
C("c13", "What regex cannot do",
  "Type 3 regular ↔ finite automaton ↔ lexer; Type 2 context-free ↔ pushdown automaton ↔ parser; aⁿbⁿ and balanced brackets are not regular.",
  [
    S("c13-why", "why", "Can a regex check balanced brackets?",
      st(code("b1", "((()))", 300, 200), label("v1", "balanced ✓", 300, 270, { tone: "reason" }), code("b2", "(()", 700, 200), label("v2", "not balanced ✗", 700, 270, { tone: "trap" }),
        code("ab", "aaabbb", 500, 420, H)),
      [
        R("Code is full of brackets that must balance: every `(` needs its own `)`. `((()))` is balanced, and `(()` is not."),
        R("Could a regex describe every balanced bracket string? Or every string with some `a`s followed by the same number of `b`s, like `aaabbb`? That second set is written aⁿbⁿ: n `a`s, then n `b`s.", [appear("ab")]),
      ], { legacyStep: 45, source: "Lecture 03 p. 27" }),
    S("c13-picture", "picture", "Picture a metro turnstile",
      st(box("ts", "turnstile: locked / open", 500, 250, { w: 360 }), label("nc", "no counter", 500, 340, { tone: "trap" })),
      [
        R("A metro turnstile knows only its current position: locked or open. It cannot count how many people passed today.", [mark("ts")]),
        R("A regex is checked by a machine like that: a fixed set of positions and no counter. But to check `aaabbb` you must remember how many `a`s you saw, and that number has no limit.", [], "Turnstile ginti nahi kar sakta."),
      ], { legacyStep: 45, source: "Analogy from the block 01 notes" }),
    S("c13-build", "build", "Try a*b* on equal counts",
      st(code("rx", "a*b*", 500, 120), code("s1", "aaabbb", 300, 260), label("r1", "?", 300, 330), code("s2", "aab", 700, 260), label("r2", "?", 700, 330),
        label("stack", "a stack: push for each (, pop for each )", 500, 470, { tone: "reason", hidden: true })),
      [
        R("Try the regex `a*b*`. It matches `aaabbb`, good. But it also matches `aab`, with two `a`s and one `b`. !!It cannot insist that the counts are equal.!!", [set("r1", "match ✓"), set("r2", "match, but wrong ✗")]),
        R("Any fixed regex runs out, because it can remember only a fixed amount. The parser handles brackets instead, with a stack. A stack is a pile: you push (put an item on top) and pop (take the top item off), as often as needed.", [appear("stack")]),
      ], { legacyStep: 45, source: "Lecture 03 p. 27" }),
    S("c13-name", "name", "Name it: the machines and the hierarchy",
      st(text("t3", "Type 3 · regular · finite automaton · lexer", 500, 140, H),
        text("t2", "Type 2 · context-free · pushdown automaton · parser", 500, 240, H),
        text("t1", "Type 1 · context-sensitive · linear-bounded automaton", 500, 340, H),
        text("t0", "Type 0 · recursively enumerable · Turing machine", 500, 440, H)),
      [
        R("The machine with fixed positions and no counter is a **finite automaton**. The languages that regexes describe are the **regular languages**, exactly the ones finite automata can check.", [appear("t3")]),
        R("Add a stack and you get a **pushdown automaton**. It handles balanced brackets and aⁿbⁿ. Its languages are called context-free, and parsers use them.", [appear("t2")]),
        R("Four levels, each containing the one above it, form the **Chomsky hierarchy**. The two lower levels need even stronger machines. For this exam, match each type to its machine.", [appear("t1", "t0")]),
      ], { legacyStep: 47, source: "Lecture 03 pp. 6–7" }),
    S("c13-exam", "exam", "Exam line: type, machine, phase",
      st(code("x1", "regular ↔ finite automaton ↔ lexer", 500, 180), code("x2", "context-free ↔ pushdown automaton ↔ parser", 500, 270), code("x3", "aⁿbⁿ, ((())) : not regular", 500, 360)),
      [
        R("[[MCQ: regular languages ↔ finite automata ↔ lexical analysis; context-free ↔ pushdown automata ↔ syntax analysis.]] Learn the pairs as one chain."),
        R("Two more facts: aⁿbⁿ and balanced brackets are not regular, because they need counting. Regular languages stay regular under union, concatenation, star, intersection (strings in both) and complement (strings not in it)."),
      ], { legacyStep: 48, source: "Lecture 03 pp. 6–7, 25, 27" }),
  ]);

// ===== c14 · Recap =====
C("c14", "Recap and the exam card",
  "Tokens table, regular definitions for id and num, and phase-for-error with a reason.",
  [
    S("c14-recap1", "recap", "Recap: from line to instructions",
      st(namedPhases(150), label("half1", "front end · analysis", PX(1), 75), label("half2", "back end · synthesis", PX(4), 75),
        box("stb", "symbol table", 300, 330, { w: 260 }), box("ehb", "error handler", 700, 330, { w: 260 }),
        code("err", "@ → lexical · ; → syntax · types → semantic", 500, 470)),
      [R("A compiler translates a source program into an equivalent target program in six phases. The front end understands: the lexer makes tokens (row 1 of the phases answer), the parser builds the parse tree, the semantic analyzer checks types. The back end builds three-address code, optimizes it and generates machine code. The symbol table and error handler serve every phase. A bad character is a lexical error, bad order a syntax error, and a type mismatch a semantic error.")],
      { legacyStep: 50 }),
    S("c14-recap2", "recap", "Recap: tokens and regex",
      st(code("r1", "token = kind · lexeme = text · attribute = extra fact", 500, 120),
        code("r2", "ε: 1 empty string · ∅: 0 strings · {ε}: 1 string", 500, 220),
        code("r3", "a|b pick · ab then · a* repeat (ε in)", 500, 320),
        code("r4", "* before concatenation before |", 500, 420),
        code("r5", "r⁺ one or more · r? optional", 500, 520)),
      [R("A token is the kind, a lexeme is the text, an attribute is the extra fact. Patterns are regular expressions over an alphabet Σ. ε is the empty string; ∅ has no strings; {ε} has one. Union picks, concatenation joins in order, the star repeats zero or more times. Star grabs first, then concatenation, then union. r⁺ means one or more and r? means optional. Regular definitions name the chunks, using only earlier names.")],
      { legacyStep: 50 }),
    S("c14-exam", "exam", "Exam card: the block question, solved",
      st(code("a", "⟨id,1⟩ ⟨assign⟩ ⟨id,2⟩ ⟨add⟩ ⟨num,12⟩", 500, 120),
        code("b1", "id → letter ( letter | digit )*", 500, 230, H),
        code("b2", "num → digits ( . digits )? ( E (+|-)? digits )?", 500, 300, H),
        code("c", "new@val: lexical · missing ; : syntax", 500, 410, H), code("c2", "number + list: semantic", 500, 480, H)),
      [
        R("[[(a) Tokens of `newval = oldval + 12`: five tokens, with whitespace dropped.]]"),
        R("[[(b) Regular definitions: letter and digit first, then id and num.]] Num uses digits, an optional fraction and an optional exponent.", [appear("b1", "b2")]),
        R("[[(c) Name the phase for each error, with one reason.]] Bad character: lexical. Missing `;`: syntax. Adding a list to a number: semantic.", [appear("c", "c2")]),
      ], { legacyStep: 49, source: "Block 01 blueprint §1 hook question" }),
  ]);

// ---------- glossary ----------
const glossary = {
  "compiler": "A program that translates a source program into an equivalent target program, and reports errors.",
  "source program": "The program you wrote, the compiler's input.",
  "target program": "The program the compiler produces, usually machine instructions. It must do exactly what the source program does.",
  "phase": "One step of the compiler that changes the program into a new form. There are six.",
  "lexical analyzer": "Phase 1, also called the lexer. It groups characters into tokens and drops whitespace.",
  "syntax analyzer": "Phase 2, also called the parser. It builds the parse tree from the tokens.",
  "parse tree": "A tree showing how the tokens of a line group into its parts, such as an assignment with an expression on the right.",
  "semantic analyzer": "Phase 3. It checks that the line makes sense, mainly by type checking.",
  "type checking": "Checking that the kinds of values match, for example that a number is not given text.",
  "intermediate code generator": "Phase 4. It turns the checked tree into three-address code.",
  "three-address code": "Short steps with at most one operator and at most three names each, like temp1 = oldval + 12.",
  "code optimizer": "Phase 5. It makes the code faster or smaller without changing what it computes.",
  "code generator": "Phase 6. It writes machine instructions for one kind of processor.",
  "front end": "Phases 1–3 (analysis): they work out what the program means.",
  "back end": "Phases 4–6 (synthesis): they build the target program.",
  "symbol table": "A shared list of names with facts about each, such as its type. Every phase can read and write it.",
  "error handler": "The helper every phase reports errors to. It reports and recovers so compiling can go on.",
  "token": "The kind of a word, such as id, num or assign. The parser receives tokens.",
  "lexeme": "The actual text that matched a token's pattern, such as newval.",
  "attribute": "Extra information sent with a token, such as a symbol-table entry for an id or the value for a num.",
  "whitespace": "Spaces, tabs and new lines. The lexer matches them and throws them away.",
  "pattern": "The rule describing which lexemes belong to a token, usually written as a regular expression.",
  "keyword": "A reserved word such as if or while. It cannot be used as a name.",
  "identifier": "A name chosen by the programmer, such as newval. Its token is id.",
  "longest match": "The lexer rule: always take the longest lexeme possible, so iffy is one id and <= is one token.",
  "lexical error": "A character that fits no token pattern, such as @. Caught by the lexer.",
  "syntax error": "Good tokens in a bad order, such as a missing ;. Caught by the parser.",
  "semantic error": "A well-formed line that makes no sense, such as a type mismatch. Caught by the semantic analyzer.",
  "alphabet": "A finite, non-empty set of symbols, written Σ. Example: Σ = {0, 1}.",
  "string": "A finite row of symbols from the alphabet, such as 0110. Its length is the number of symbols.",
  "empty string": "The string with no symbols, written ε. Its length is 0, and it is never in Σ.",
  "language": "Any set of strings over an alphabet.",
  "empty language": "The language with no strings at all, written ∅. Not the same as {ε}, which has one string.",
  "regular expression": "A short formula (regex) that names a language using symbols, union, concatenation and star.",
  "union": "r|s: strings from either side. Also written r+s in some notes.",
  "concatenation": "rs: a string from r followed by a string from s. Order matters.",
  "Kleene star": "r*: zero or more copies of r. Always includes ε.",
  "precedence": "Which operator binds first: star, then concatenation, then union.",
  "character class": "Shorthand for a union of single symbols, such as [0-9] or [a-z].",
  "positive closure": "r⁺: one or more copies of r, the same as r r*.",
  "optional operator": "r?: r or nothing, the same as r | ε.",
  "regular definition": "A list of named regexes, name → regex, where each regex may use only earlier names.",
  "unsigned number": "A number with no sign in front, such as 12, 3.14 or 6E4.",
  "escaped dot": "\\. in Lex: a real dot character. A bare . means any character.",
  "finite automaton": "A machine with a fixed set of states and no counter. It recognises exactly the regular languages.",
  "regular language": "A language that some regular expression describes (Type 3).",
  "pushdown automaton": "A finite automaton plus a stack. It recognises context-free languages, which parsers use (Type 2).",
  "Chomsky hierarchy": "Four nested levels of languages: Type 3 regular, Type 2 context-free, Type 1 context-sensitive, Type 0 recursively enumerable.",
};

const walk = { version: 2, title: "Compiler and regex foundations", glossary, concepts };
writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 2) + "\n");
const n = concepts.reduce((a, c) => a + c.scenes.length, 0);
console.log(`walk.json: ${concepts.length} concepts, ${n} scenes`);
