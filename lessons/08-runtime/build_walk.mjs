// Generates walk.json for block 09, runtime and code generation (walkthrough v2, research/walkthrough-v2/spec.md §7).
// Edit this file, then run:  node lessons/08-runtime/build_walk.mjs
// and check with:            node lessons/08-runtime/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Sizes used by the overlap check live in verify_walk.mjs (sizeOf), the same formula as web/lib/walk/model.ts.
// Every value shown (frames, return values, parameter traces, instructions, liveness, colours, bytecode
// stacks) is recomputed by verify_walk.mjs with small interpreters. The plan is walk-plan.md.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// ---------- element helpers ----------
const E = (type) => (id, text, x, y, o = {}) => ({ id, type, text, x, y, ...o });
const code = E("code"), chip = E("chip"), box = E("box"), slot = E("slot"),
  label = E("label"), text = E("text"), char = E("char"), stackEl = E("stack");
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
const fly = (id, to) => ({ do: "fly", id, to });
const trace = (...path) => ({ do: "trace", path: path.flat() });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const copy = (id, to, as) => ({ do: "copy", id, to, as });
const tone = (ids, t) => ({ do: "tone", ids: [ids].flat(), tone: t });
const push = (stack, t, id) => (id ? { do: "push", stack, text: t, id } : { do: "push", stack, text: t });
const pop = (stack, count = 1) => (count === 1 ? { do: "pop", stack } : { do: "pop", stack, count });
const hid = (el) => ({ ...el, hidden: true });

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage, reveals, ...extra });
const L22 = "Lecture 22 (Run-Time Environments Part 2)";
const L26 = "Lecture 26 (Code Generation Back End)";
const C2A = "Contest 2 Set A";
const C2B = "Contest 2 Set B";

// =====================================================================
// C1 · Four areas of memory
// =====================================================================
const TAC_F = ["1: x = 10", "2: a = 1", "3: b = 2", "4: c = 3", "5: s = a + b", "6: t = s * c", "7: r = t + x", "8: return r"];
// memory map column: area boxes at x 230, content slots at x 500, the program on the right
const MAP = { call: 100, free: 230, pool: 380, glob: 465, code: 550 };
const c1Program = (o = {}) => [
  text("c1-p1", "int count = 0;", 850, 180, { w: 220 }),
  text("c1-p2", "int main() {", 850, 236, { w: 220 }),
  text("c1-p3", "  int k = 5;", 850, 292, { w: 220 }),
  text("c1-p4", "  int *p = malloc(8);", 850, 348, { w: 260 }),
  text("c1-p5", "}", 850, 404, { w: 220 }),
].map((e) => ({ ...e, ...o }));
// After the Name-it scene the boxes carry the exam names (named = true).
const c1Areas = (shown, named = false) => [
  box("c1-a-call", named ? "run-time stack" : "one block per call", 230, MAP.call, { w: 300, ...(shown.call ? {} : H) }),
  label("c1-down", "grows down ↓", 230, 165, shown.grow ? {} : H),
  text("c1-free", "free space", 230, MAP.free, { tone: "muted", ...(shown.grow ? {} : H) }),
  label("c1-up", "grows up ↑", 230, 305, shown.grow ? {} : H),
  box("c1-a-pool", named ? "heap" : "blocks made on request", 230, MAP.pool, { w: 300, ...(shown.pool ? {} : H) }),
  box("c1-a-glob", named ? "static area" : "globals", 230, MAP.glob, { w: 300, ...(shown.glob ? {} : H) }),
  box("c1-a-code", named ? "code area" : "program's instructions", 230, MAP.code, { w: 300, ...(shown.code ? {} : H) }),
];
const c1Chips = (placed) => [
  placed.code ? chip("c1-main", "main()", 500, MAP.code) : null,
  placed.glob ? chip("c1-count", "count", 500, MAP.glob) : null,
  placed.call ? chip("c1-k", "k = 5", 500, MAP.call) : null,
  placed.pool ? chip("c1-blk", "8 bytes", 500, MAP.pool) : null,
];
const allShown = { call: 1, grow: 1, pool: 1, glob: 1, code: 1 };

C("c01", "Four areas of memory",
  "Draw code at the bottom, then the static area, the heap growing up, free space, and the stack growing down.",
  [
    S("c01-why", "why", "Where does every value sit while the program runs?",
      st(TAC_F.slice(0, 5).map((l, i) => code(`c1w-t${i}`, l, 200, 90 + i * 60, { w: 240 })),
        box("c1w-mem", "one block of memory", 690, 250, { w: 300, hidden: true }),
        text("c1w-q", "x?  a?  s?  where?", 690, 340, { tone: "look", hidden: true })),
      [
        R("In block 07 a function became three-address code: tiny lines like `x = 10` and `s = a + b`. That code says what to compute. It does not say where `x`, `a` and `s` are kept while the program runs.", [mark("c1w-t0", "c1w-t4")]),
        R("When a program starts, the operating system hands it one block of memory. ==Every value must sit somewhere in that block==, and the compiler has to plan where. This block of lessons is that plan.", [unmark("c1w-t0", "c1w-t4"), appear("c1w-mem", "c1w-q")]),
      ], { legacyStep: 1, source: "Notes 09 Big picture; Notebook §5.9" }),

    S("c01-picture", "picture", "Picture a restaurant kitchen",
      st(box("c1k-book", "recipe book", 250, 150, { w: 240 }),
        box("c1k-shelf", "fixed pantry shelf", 250, 300, { w: 240, hidden: true }),
        box("c1k-store", "storeroom", 750, 300, { w: 240, hidden: true }),
        box("c1k-tray", "pile of order trays", 750, 150, { w: 260, hidden: true }),
        label("c1k-l1", "never changes size", 250, 380, { hidden: true }),
        label("c1k-l2", "any size, any order", 750, 380, { hidden: true }),
        label("c1k-l3", "new tray on top, removed when served", 750, 75, { hidden: true })),
      [
        R("Think of a restaurant kitchen. The recipe book holds the instructions. The pantry shelf holds the few things that are always there. Neither ever changes size.", [appear("c1k-shelf", "c1k-l1")]),
        R("The storeroom hands out containers of any size, whenever a cook asks, and they come back in any order.", [appear("c1k-store", "c1k-l2")]),
        R("Each new order gets a tray, put on top of a pile. When the dish is served, ++its tray comes off the top++. Memory is split the same four ways.", [appear("c1k-tray", "c1k-l3")], "Kitchen yaad rakho: book, shelf, storeroom, trays."),
      ], { legacyStep: 2, source: "Analogy from the block 09 notes" }),

    S("c01-build1", "build", "Build the map from the bottom: instructions, then globals",
      st(c1Program(), c1Areas({}),
        slot("c1-s-code", "", 500, MAP.code, H), slot("c1-s-glob", "", 500, MAP.glob, H),
        chip("c1-main", "main()", 640, 236, H), chip("c1-count", "count", 640, 180, H)),
      [
        R("Here is a small C program. Start at the bottom of memory. The compiled instructions of the program go in the lowest area. ++Their size is known before the program runs++, and they never change.", [appear("c1-a-code"), appear("c1-main"), fly("c1-main", "c1-s-code"), mark("c1-p2")]),
        R("Just above them sit the globals, like `count`. A global exists for the whole run, so it gets one fixed place, also decided before the run starts.", [unmark("c1-p2"), mark("c1-p1"), appear("c1-a-glob", "c1-count"), fly("c1-count", "c1-s-glob")]),
      ], { legacyStep: 2, source: "Notes 09 Memory layout; Notebook §5.9 \"Typical memory layout\"" }),

    S("c01-build2", "build", "Then the per-call blocks and the request pool",
      st(c1Program(), c1Areas({ code: 1, glob: 1 }), c1Chips({ code: 1, glob: 1 }),
        slot("c1-s-call", "", 500, MAP.call, H), slot("c1-s-pool", "", 500, MAP.pool, H),
        chip("c1-k", "k = 5", 640, 292, H), chip("c1-blk", "8 bytes", 640, 348, H)),
      [
        R("Now `main` starts running. Its local `k` is needed only while this call of main runs. It goes in a block made for this one call, at the top of memory.", [mark("c1-p3"), appear("c1-a-call", "c1-k"), fly("c1-k", "c1-s-call")]),
        R("`malloc(8)` asks for 8 bytes while the program runs. They come from a pool just above the globals, where blocks are made and given back in any order.", [unmark("c1-p3"), mark("c1-p4"), appear("c1-a-pool", "c1-blk"), fly("c1-blk", "c1-s-pool")]),
        R("The per-call area grows downward and the pool grows upward. ==The free space between them== serves whichever one needs it next.", [unmark("c1-p4"), appear("c1-down", "c1-up", "c1-free"), mark("c1-free")]),
      ], { legacyStep: 3, source: "Notes 09 Memory layout (placement example is a new example)" }),

    S("c01-name", "name", "Name it: code area, static area, heap, run-time stack",
      st(c1Program({ tone: "muted" }), c1Areas(allShown), c1Chips(allShown)),
      [
        R("The lowest area is the **code area** (also called the text segment). The globals sit in the **static area**: static means the place is fixed before the program runs.", [set("c1-a-code", "code area"), set("c1-a-glob", "static area")]),
        R("The pool for blocks made on request is the **heap**. The per-call area is the **run-time stack**. It is a stack, like the one you used for parsing: a new block goes on top, and only the top block can come off.", [set("c1-a-pool", "heap"), set("c1-a-call", "run-time stack")],
          "Code neeche, globals uske upar, heap upar badhta hai, stack neeche aata hai."),
      ], { legacyStep: 2, source: "Notes 09 Memory layout table; Lecture 22 p. 6 (three strategies)" }),

    S("c01-watch", "watchout", "Watch out: which way each area grows",
      st(c1Areas(allShown, true), c1Chips(allShown),
        label("c1x-hi", "high addresses", 820, 100),
        label("c1x-lo", "low addresses", 820, 550),
        text("c1x-t1", "stack: toward low addresses", 760, 240, { tone: "trap", hidden: true }),
        text("c1x-t2", "heap: toward high addresses", 760, 330, { tone: "trap", hidden: true })),
      [
        R("The stack starts at the high addresses and !!grows down!!, toward lower addresses. The heap starts above the static area and grows up. Learners often swap the two.", [appear("c1x-t1", "c1x-t2"), mark("c1-down", "c1-up")]),
        R("Second trap: a global such as `count` is never on the stack. It sits in the static area for the whole run, ++because it must outlive every call++.", [unmark("c1-down", "c1-up"), mark("c1-count")]),
      ], { legacyStep: 2, source: "Notes 09 Traps (stack and heap growth)" }),

    S("c01-check", "check", "Check: where does the global sit?",
      st(c1Program(), c1Areas(allShown, true)),
      [R("Look at the program on the right and the four areas.")],
      {
        legacyStep: 3,
        check: {
          prompt: "Where does the global variable `count` sit while the program runs?",
          options: ["The code area", "The static area", "The heap", "The run-time stack"],
          answer: 1,
          why: "A global exists for the whole run and its place is fixed before the run starts, so it goes in the static area. The code area holds instructions only. The heap holds blocks asked for with `malloc`. The stack holds one block per running call, which disappears when the call ends.",
          wrong: {
            0: "The code area holds the compiled instructions, not variables.",
            2: "The heap holds blocks made on request with `malloc`. `count` is declared, not requested.",
            3: "A stack block vanishes when its call ends, but a global must last for the whole run.",
          },
        },
      }),

    S("c01-exam", "exam", "Exam line: draw the four areas",
      st(c1Areas(allShown, true), c1Chips(allShown),
        text("c1e-t", "Set B Q8: which area owns what?", 760, 300, { w: 380, tone: "exam" })),
      [
        R("[[Draw code, then static, then the heap growing up, free space, and the stack growing down.]] Label one example in each: an instruction, a global, a `malloc` block, a local.", [mark("c1-a-code", "c1-a-glob", "c1-a-pool", "c1-a-call")]),
        R("Contest 2 Set B Q8 offered the whole program code, heap metadata and the global data section as wrong answers for what sits in a stack block. Knowing which area owns what removes all three.", [unmark("c1-a-code", "c1-a-glob", "c1-a-pool", "c1-a-call")]),
      ], { legacyStep: 7, source: `${C2B} Q8 (p. 3); notes 09 Exam tip` }),
  ]);

// =====================================================================
// C2 · The activation record
// =====================================================================
// main's block on top (wide), sq's seven parts below in Lecture 22's order, sq's code on the right.
const FY = [140, 206, 272, 338, 404, 470, 536]; // seven part rows
const SQ_CODE = ["int sq(int n) {", "  t1 = n * n", "  m = t1 + 1", "  return m", "}"];
const c2Code = (o = {}) => [
  text("c2-main", "main:  y = sq(4)", 850, 60, { w: 240, ...o }),
  ...SQ_CODE.map((l, i) => text(`c2-c${i}`, l, 850, 150 + i * 44, { w: 220, ...o })),
];
// plain words in the build; the name-it scene sets the exam names
const PLAIN = ["result: ?", "passed in: n = 4", "who called me: main", "outer link: none", "go back to + saved values", "local: m = ?", "scratch: t1 = ?"];
const EXAM = ["return value", "actual parameters", "control link", "access link", "saved machine status", "local data", "temporaries"];
const c2Parts = (texts, shown = [0, 1, 2, 3, 4, 5, 6], o = {}) =>
  texts.map((t, i) => box(`c2-f${i}`, t, 340, FY[i], { w: 330, ...(shown.includes(i) ? {} : H), ...(o[i] || {}) }));
const c2MainBox = (t = "main's block · y = ?") => box("c2-mainbox", t, 380, 60, { w: 400 });

C("c02", "The activation record: one block per call",
  "An activation record holds return value, actual parameters, control link, access link, saved machine status, local data and temporaries.",
  [
    S("c02-why", "why", "A call needs a private place of its own",
      st(c2Code(),
        text("c2w-1", "where does the 4 go?", 330, 200, { tone: "look", hidden: true }),
        text("c2w-2", "where do m and t1 sit?", 330, 290, { tone: "look", hidden: true }),
        text("c2w-3", "how do we get back to main?", 330, 380, { tone: "look", hidden: true })),
      [
        R("`main` runs `y = sq(4)`. For a short while, `sq` takes over. It needs the 4 that main handed it, and room for its own `m` and `t1`.", [mark("c2-main"), appear("c2w-1", "c2w-2")]),
        R("When `sq` finishes, the program must continue in main, right after the call, with main's values untouched. ++So each call needs its own private block++ holding everything that one call uses, plus a note of the way back.", [unmark("c2-main"), appear("c2w-3")]),
      ], { legacyStep: 8, source: `${L22} p. 2` }),

    S("c02-picture", "picture", "Picture one tray per order",
      st(box("c2k-tray", "tray for order 12", 500, 110, { w: 320 }),
        box("c2k-slip", "slip: serve table 4", 500, 220, { w: 320, hidden: true }),
        box("c2k-ing", "ingredients sent in", 500, 300, { w: 320, hidden: true }),
        box("c2k-work", "chopping board, scraps", 500, 380, { w: 320, hidden: true }),
        label("c2k-l", "thrown away when the dish leaves", 500, 470, { hidden: true })),
      [
        R("Back in the kitchen, every order gets its own tray. On it is a slip that says which table to serve, so the waiter knows where to go back to.", [appear("c2k-slip")]),
        R("The tray also carries the ingredients sent in for this order, and a chopping board with scraps for the cook's work in progress.", [appear("c2k-ing", "c2k-work")]),
        R("When the dish leaves, ++the whole tray is cleared at once++. A call's block works exactly like this tray.", [appear("c2k-l")], "Ek order, ek tray. Ek call, ek block."),
      ], { legacyStep: 8, source: "Analogy adapted from the block 09 notes (hotel card)" }),

    S("c02-build1", "build", "Build sq's block, part by part",
      st(c2MainBox(), c2Code(), label("c2-sqlbl", "sq's block", 120, 140, { hidden: true }), c2Parts(PLAIN, [])),
      [
        R("main reaches `y = sq(4)`, and a new block appears under main's. First comes an empty slot for sq's answer, then the value passed in: `n = 4`.", [mark("c2-main"), appear("c2-sqlbl", "c2-f0", "c2-f1")]),
        R("Next, a note of who made the call. ==It points back to main's block.==", [unmark("c2-main"), appear("c2-f2")]),
        R("Next, a link to the block of any code surrounding sq's. C has none, so it stays empty.", [appear("c2-f3"), dim("c2-f3")]),
        R("Then the way back: where in main to continue. The processor has a few super-fast storage boxes that sq will reuse, so ++their old contents are saved here too++.", [appear("c2-f4"), mark("c2-f4")]),
      ], { legacyStep: 8, source: `${L22} p. 3 (field order); sq is a new example` }),

    S("c02-build2", "build", "sq runs inside its block, then the block goes",
      st(c2MainBox(), c2Code(), label("c2-sqlbl", "sq's block", 120, 140), c2Parts(PLAIN, [0, 1, 2, 3, 4], { 3: { dimmed: true } }),
        chip("c2-rv", "17", 640, 140, H)),
      [
        R("sq's own variable `m` and its scratch value `t1` get the last two parts of the block.", [appear("c2-f5", "c2-f6")]),
        R("`t1 = n * n` uses the 4 passed in: t1 becomes 16. Then `m = t1 + 1` makes m 17.", [trace("c2-c1"), set("c2-f6", "scratch: t1 = 16"), trace("c2-c2"), set("c2-f5", "local: m = 17")]),
        R("`return m` puts 17 in the result slot. ==The 17 copies up to main==, which stores it in y.", [set("c2-f0", "result: 17"), appear("c2-rv"), copy("c2-rv", [640, 60], "c2-rvup"), set("c2-mainbox", "main's block · y = 17")]),
        R("sq is finished, so its whole block is removed at once, like the cleared tray. main carries on from the saved place.", [hide("c2-f0", "c2-f1", "c2-f2", "c2-f3", "c2-f4", "c2-f5", "c2-f6", "c2-sqlbl", "c2-rv")]),
      ], { legacyStep: 9, source: `${L22} pp. 2–3; return sequence p. 11` }),

    S("c02-name1", "name", "Name it: activation record, caller, callee, register",
      st(c2MainBox(), c2Code({ tone: "muted" }), label("c2-sqlbl", "sq's block", 120, 140), c2Parts(PLAIN)),
      [
        R("The block made for one call is an **activation record**, also called a stack frame or just a frame. It is made when the call starts and removed when the call ends.", [mark("c2-sqlbl")]),
        R("The function that makes the call is the **caller**: here main. The function being called is the **callee**: here sq.", [unmark("c2-sqlbl"), mark("c2-mainbox")]),
        R("The processor's few super-fast storage boxes are its **registers**: R1, R2 and so on. ++Every function shares them++, so a callee saves their old contents.", [unmark("c2-mainbox"), mark("c2-f4")], "Har call ka apna frame. Register sab share karte hain."),
      ], { legacyStep: 8, source: `${L22} p. 2: "contiguous block of storage called activation record"` }),

    S("c02-name2", "name", "Name it: the seven fields, in her order",
      st(c2MainBox(), label("c2-sqlbl", "sq's frame", 120, 140), c2Parts(PLAIN),
        label("c2-n4", "inside: return address + registers", 740, 404, { hidden: true })),
      [
        R("Your teacher lists the seven fields top to bottom. The first holds the result: the return value. The second holds the **actual parameters**, the values the caller passed in.", [set("c2-f0", EXAM[0]), set("c2-f1", EXAM[1])]),
        R("The **control link** points to the caller's frame. The **access link** points to the frame holding variables of the surrounding code, when there is one.", [set("c2-f2", EXAM[2]), set("c2-f3", EXAM[3])]),
        R("The **saved machine status** holds the **return address**, where to continue in the caller, plus the saved registers. Then come local data and temporaries.", [set("c2-f4", EXAM[4]), appear("c2-n4"), set("c2-f5", EXAM[5]), set("c2-f6", EXAM[6])]),
      ], { legacyStep: 9, source: `${L22} p. 3 (the seven fields)` }),

    S("c02-watch", "watchout", "Watch out: what is not in a frame",
      st(c2Parts(EXAM, [0, 1, 2, 3, 4, 5, 6]),
        text("c2x-1", "the program's code → code area", 790, 220, { w: 380, tone: "trap", hidden: true }),
        text("c2x-2", "heap block headers → heap", 790, 300, { w: 380, tone: "trap", hidden: true }),
        text("c2x-3", "globals → static area", 790, 380, { w: 380, tone: "trap", hidden: true })),
      [
        R("A frame holds only what one call needs. Contest 2 listed three things that are !!not in a frame!!. The program's code belongs in the code area.", [appear("c2x-1")]),
        R("The little headers the heap keeps for each block, its \"allocator metadata\", belong in the heap. The global data belongs in the static area. ++Only the seven fields are in the frame.++", [appear("c2x-2", "c2x-3")]),
      ], { legacyStep: 10, source: `${C2B} Q8 options (p. 3)` }),

    S("c02-check", "check", "Check: Contest 2 Set B Q8",
      st(c2Parts(EXAM, [0, 1, 2, 3, 4, 5, 6])),
      [R("This is the printed question, word for word.")],
      {
        legacyStep: 10,
        check: {
          prompt: "Which is most likely stored in a function's stack frame?",
          options: ["Return address", "Entire executable code", "Heap allocator metadata", "Global data section"],
          answer: 0,
          why: "The return address is part of the saved machine status in the callee's frame: it tells the program where to continue in the caller. The code sits in the code area, heap metadata in the heap, and globals in the static area. A frame holds only what one call needs.",
          wrong: {
            1: "The code is in the code area. A frame only remembers where in the code to go back to.",
            2: "Heap metadata describes heap blocks, so it sits in the heap itself.",
            3: "Globals exist for the whole run, so they sit in the static area, not in a frame.",
          },
        },
      }),

    S("c02-exam", "exam", "Exam line: the fields, and the way back to alpha",
      st(c2Parts(EXAM, [0, 1, 2, 3, 4, 5, 6]),
        text("c2e-t", "Set B Q9: back to alpha?", 760, 300, { tone: "exam" })),
      [
        R("[[Write the seven fields in her order: return value, actual parameters, control link, access link, saved machine status, local data, temporaries.]]", [mark("c2-f4")]),
        R("Contest 2 Set B Q9 asked which structure makes sure execution returns to alpha after beta. The answer is the stack frame: beta's frame holds the return address. One mark each for Q8 and Q9.", []),
      ], { legacyStep: 10, source: `${C2B} Q8, Q9 (p. 3)` }),
  ]);

// =====================================================================
// C3 · Recursion: frames pile up and come off
// =====================================================================
const Q_PROG = ["q(a):", "  if a = 1 then return 1", "  else return a + q(a − 1)", "", "main calls p; p calls q(3)"];
const qProg = (o = {}) => Q_PROG.map((l, i) => (l ? text(`c3-p${i}`, l, 220, 90 + i * 50, { w: 330, ...o }) : null));
const QY = { main: 70, p: 150, q3: 230, q2: 310, q1: 390 };
const QF = [["main", "main"], ["p", "p"], ["q3", "q(3) · a = 3"], ["q2", "q(2) · a = 2"], ["q1", "q(1) · a = 1"]];
const qFrames = (shown) => QF.map(([k, t]) => box(`c3-f-${k}`, t, 640, QY[k], { w: 300, ...(shown.includes(k) ? {} : H) }));
const qSlots = () => Object.entries(QY).map(([k, y]) => slot(`c3-sp-${k}`, "", 870, y, { w: 120, hidden: true }));

C("c03", "Recursion: frames pile up and come off",
  "Active frames = calls started and not yet returned, main included; draw them with their parameter values.",
  [
    S("c03-why", "why", "One fixed place cannot hold every call's a",
      st(qProg(),
        label("c3w-l", "one fixed place for a, chosen before the run", 680, 150),
        box("c3w-a", "a = ?", 680, 230, { w: 200 }),
        text("c3w-1", "q(3) writes 3", 680, 320, { hidden: true }),
        text("c3w-2", "q(2) writes 2 over it", 680, 370, { hidden: true }),
        text("c3w-3", "q(3) has lost its a", 680, 450, { tone: "trap", hidden: true })),
      [
        R("Here is your teacher's function `q`. It calls itself: q(3) needs q(2), which needs q(1). Suppose the compiler gave `a` one fixed place, chosen before the run, like a global.", [mark("c3-p2")]),
        R("q(3) stores 3 there. Then it calls q(2), which stores 2 in the very same place.", [unmark("c3-p2"), set("c3w-a", "a = 3"), appear("c3w-1"), set("c3w-a", "a = 2"), appear("c3w-2")]),
        R("When q(2) is done, q(3) wants to compute `a + q(2)`, but its 3 is gone. !!One fixed place breaks a function that calls itself.!!", [appear("c3w-3"), mark("c3w-a")]),
      ], { legacyStep: 4, source: `${L22} p. 7 (static allocation: recursive procedures cannot be implemented)` }),

    S("c03-build1", "build", "Calls push frames, newest at the bottom",
      st(qProg(), qFrames([]), qSlots(), label("c3-new", "◀ newest", 870, QY.main, H),
        text("c3-cnt", "frames now: 0", 640, 480, { w: 220 })),
      [
        R("Now every call gets its own frame, drawn newest at the bottom, as your teacher does. First comes main's.", [appear("c3-f-main", "c3-new"), set("c3-cnt", "frames now: 1")]),
        R("main calls p, so p's frame goes under main's.", [appear("c3-f-p"), fly("c3-new", "c3-sp-p"), set("c3-cnt", "frames now: 2")]),
        R("p calls q(3). Its frame holds ==its own a = 3==. Since 3 is not 1, q(3) must call q(2) first.", [appear("c3-f-q3"), fly("c3-new", "c3-sp-q3"), set("c3-cnt", "frames now: 3"), trace("c3-p2")]),
        R("q(2) gets a fresh frame with a = 2. q(3)'s 3 is safe, ++because it is a different place++.", [appear("c3-f-q2"), fly("c3-new", "c3-sp-q2"), set("c3-cnt", "frames now: 4")]),
        R("q(2) calls q(1), with a = 1: the stopping case, which answers without another call.", [appear("c3-f-q1"), fly("c3-new", "c3-sp-q1"), set("c3-cnt", "frames now: 5"), trace("c3-p1")]),
        R("At this deepest moment, five frames exist at once.", [mark("c3-cnt")]),
      ], { legacyStep: 12, source: `${L22} p. 5 (her drawing: main, p, q(3), q(2), q(1))` }),

    S("c03-build2", "build", "Returns pop frames, and values flow back up",
      st(qProg(), qFrames(["main", "p", "q3", "q2", "q1"]),
        chip("c3-r1", "1", 840, QY.q1, H),
        text("c3-s2", "2 + 1 = 3", 940, QY.q2, { w: 110, hidden: true }),
        text("c3-s3", "3 + 3 = 6", 940, QY.q3, { w: 110, hidden: true }),
        text("c3-cnt", "frames now: 5", 640, 480, { w: 220 })),
      [
        R("q(1) hits the stopping case and returns 1.", [appear("c3-r1"), mark("c3-r1")]),
        R("Its frame comes off the stack. ==The 1 travels up to q(2)==, which can now compute `a + q(1)` = 2 + 1 = 3.", [unmark("c3-r1"), copy("c3-r1", [840, QY.q2], "c3-r2"), hide("c3-f-q1", "c3-r1"), appear("c3-s2"), set("c3-cnt", "frames now: 4")]),
        R("q(2) returns 3 and its frame comes off. q(3) computes 3 + 3 = 6, using its own a, which was safe all along.", [set("c3-r2", "3"), copy("c3-r2", [840, QY.q3], "c3-r3"), hide("c3-f-q2", "c3-r2", "c3-s2"), appear("c3-s3"), set("c3-r3", "6"), set("c3-cnt", "frames now: 3")]),
        R("q(3) returns 6 to p, and its frame comes off.", [copy("c3-r3", [840, QY.p], "c3-r4"), hide("c3-f-q3", "c3-r3", "c3-s3"), set("c3-cnt", "frames now: 2")]),
        R("Then p finishes, and finally main. ++Last in, first out: the newest frame always leaves first.++", [hide("c3-f-p", "c3-r4"), set("c3-cnt", "frames now: 1"), hide("c3-f-main"), set("c3-cnt", "frames now: 0")], "Jo last aaya, wahi pehle jaata hai."),
      ], { legacyStep: 15, source: `${L22} p. 5; return sequence p. 11` }),

    S("c03-name", "name", "Name it: static allocation, stack allocation, SP, active frame",
      st(qFrames(["main", "p", "q3", "q2", "q1"]), label("c3-new", "◀ newest", 840, QY.q1),
        text("c3n-1", "fixed place, chosen before the run", 220, 200, { w: 410, tone: "muted" }),
        text("c3n-2", "fresh frame per call", 220, 320, { w: 410, tone: "muted" })),
      [
        R("Giving every name one fixed place before the run is **static allocation**. Its limits, from your teacher: sizes must be known in advance, nothing can be created while running, and recursion is impossible.", [mark("c3n-1")]),
        R("Pushing a fresh frame on each call and popping it on return is **stack allocation**. A register called **SP**, the stack pointer, always points at the newest frame.", [unmark("c3n-1"), mark("c3n-2"), set("c3-new", "◀ SP"), mark("c3-new")]),
        R("A frame whose call has started but not yet returned is an **active frame**. Here five are active.", [unmark("c3n-2", "c3-new")]),
      ], { legacyStep: 13, source: `${L22} pp. 7–8` }),

    S("c03-watch", "watchout", "Watch out: main has a frame too",
      st(box("c3x-m", "main", 300, 120, { w: 200 }), box("c3x-a", "A", 300, 200, { w: 200 }),
        box("c3x-b", "B", 300, 280, { w: 200 }), box("c3x-c", "C", 300, 360, { w: 200 }),
        text("c3x-no", "counted A, B, C → 3", 700, 200, { tone: "trap", hidden: true }),
        text("c3x-ok", "main, A, B, C → 4", 700, 300, { tone: "reason", hidden: true })),
      [
        R("Contest 2 Set B asked: main calls A, A calls B, B calls C, and nothing has returned. How many active frames? The common slip is to count only the functions you were told about, and write 3.", [appear("c3x-no"), mark("c3x-a", "c3x-b", "c3x-c")]),
        R("But !!main is a call too!!, and it has not returned. Every started, unfinished call has a frame, main included: 4.", [unmark("c3x-a", "c3x-b", "c3x-c"), appear("c3x-ok"), mark("c3x-m")]),
      ], { legacyStep: 14, source: `${C2B} Section B Q1 (p. 4)` }),

    S("c03-check", "check", "Check: frames for factorial",
      st(text("c3c-1", "int f(int n) {", 500, 180, { w: 400 }),
        text("c3c-2", "  if (n <= 1) return 1;", 500, 230, { w: 400 }),
        text("c3c-3", "  return n * f(n − 1);", 500, 280, { w: 400 }),
        text("c3c-4", "}", 500, 330, { w: 400 }),
        text("c3c-5", "main calls f(4)", 500, 410, { w: 400, tone: "muted" })),
      [R("A fresh example: the factorial function, called from main.")],
      {
        legacyStep: 14,
        check: {
          prompt: "main calls f(4). How many active frames are on the stack at the deepest point?",
          options: ["4", "5", "6", "24"],
          answer: 1,
          why: "f(4) calls f(3), which calls f(2), which calls f(1), the stopping case. At that moment main, f(4), f(3), f(2) and f(1) have all started and none has returned: 5 frames. 24 is the value f(4) finally returns, not a count of frames.",
          wrong: {
            0: "That counts f(4) to f(1) but forgets main, which has not returned either.",
            2: "f(1) stops without calling f(0), so there is no sixth frame.",
            3: "24 is what f(4) returns (4 × 3 × 2 × 1), not how many frames exist.",
          },
        },
      }),

    S("c03-exam", "exam", "Exam line: count and draw the frames",
      st(qFrames(["main", "p", "q3", "q2", "q1"]),
        text("c3e-t", "Set B Section B Q1: 2.5 marks", 220, 300, { w: 360, tone: "exam" })),
      [
        R("[[List the calls in order, draw one frame per unfinished call with its parameter value, and count main.]]", [mark("c3-f-main")]),
        R("Contest 2 Set B gave 2.5 marks for one blank: main → A → B → C gives 4. On returns, fill in each return value from the newest frame upward, as q(1) = 1, q(2) = 3, q(3) = 6.", [unmark("c3-f-main")]),
      ], { legacyStep: 16, source: `${C2B} Section B Q1 (p. 4); ${L22} p. 5` }),
  ]);

// =====================================================================
// C4 · Making a call
// =====================================================================
const CS_Y = [150, 216, 282, 348, 414, 480];
// Same top-to-bottom order as the seven fields of c02 (no access link: beta has no outer code here).
const CS_PLAIN = ["result: ?", "parameter: 7", "control link → alpha", "return address", "saved registers", "locals"];
const csParts = (shown) => CS_PLAIN.map((t, i) => box(`c4-b${i}`, t, 330, CS_Y[i], { w: 300, ...(shown.includes(i) ? {} : H) }));
const CS_STEPS = ["1 put the argument in", "2 store return address + link", "3 move the stack top", "4 jump to beta", "5 save registers", "6 set up locals"];
const csSteps = (shown) => CS_STEPS.map((t, i) => text(`c4-s${i}`, t, 800, 150 + i * 50, { w: 360, ...(shown.includes(i) ? {} : H) }));
const csTop = () => [slot("c4-t-a", "", 570, 70, { w: 100, hidden: true }), slot("c4-t-b", "", 570, 480, { w: 100, hidden: true })];

C("c04", "Making a call: the calling and return sequences",
  "Caller: argument, return address and link, move the top, jump. Callee: save registers, set up locals. Return reverses it.",
  [
    S("c04-why", "why", "Someone has to fill in the new frame",
      st(box("c4w-a", "alpha's frame", 330, 120, { w: 300 }), box("c4w-b", "beta's frame: empty", 330, 260, { w: 300, hidden: true }),
        text("c4w-q1", "who writes the 7?", 760, 220, { tone: "look", hidden: true }),
        text("c4w-q2", "who writes the return address?", 760, 290, { tone: "look", hidden: true }),
        text("c4w-q3", "who clears it at the end?", 760, 360, { tone: "look", hidden: true })),
      [
        R("Contest 2 used two functions, alpha and beta. alpha runs `beta(7)`. A frame for beta must appear, but a frame is just memory: it cannot fill itself in.", [appear("c4w-b")]),
        R("Some code must write the 7, the return address and the link, and later clear it all away. ++The compiler adds this code to every call++, split between alpha and beta.", [appear("c4w-q1", "c4w-q2", "c4w-q3")]),
      ], { legacyStep: 17, source: `${L22} p. 9 (creation of an activation record)` }),

    S("c04-build1", "build", "alpha starts the call, beta finishes the setup",
      st(box("c4-alpha", "alpha's frame", 330, 70, { w: 300 }), csParts([]), csTop(),
        label("c4-top", "◀ SP", 570, 70),
        text("c4-who", "alpha does:", 800, 90, { w: 200, tone: "look" }), csSteps([])),
      [
        R("Step 1: alpha, the caller, writes the argument 7 into beta's new frame, below an empty result slot.", [appear("c4-b0", "c4-b1", "c4-s0")]),
        R("Step 2: alpha writes the old stack top, which is the control link to alpha's frame, then the return address. Same order as the seven fields; beta needs no access link.", [appear("c4-b2", "c4-b3", "c4-s1")]),
        R("Steps 3 and 4: alpha moves SP, the stack pointer, past beta's frame and jumps to beta's code.", [appear("c4-s2"), fly("c4-top", "c4-t-b"), appear("c4-s3")]),
        R("Steps 5 and 6: ==now beta, the callee, takes over==. It saves the registers it will reuse and sets up its locals.", [set("c4-who", "beta does:"), tone("c4-who", "reason"), appear("c4-b4", "c4-b5", "c4-s4", "c4-s5")]),
      ], { legacyStep: 17, source: `${L22} p. 10 (sample calling sequence)` }),

    S("c04-build2", "build", "beta finishes, and control goes back to alpha",
      st(box("c4-alpha", "alpha's frame", 330, 70, { w: 300 }), csParts([0, 1, 2, 3, 4, 5]), csTop(),
        label("c4-top", "◀ SP", 570, 480),
        text("c4-who", "beta does:", 800, 90, { w: 200, tone: "reason" }),
        text("c4-r0", "1 write the result", 800, 150, { w: 380, hidden: true }),
        text("c4-r1", "2 restore stack top + registers", 800, 200, { w: 380, hidden: true }),
        text("c4-r2", "3 jump to the return address", 800, 250, { w: 380, hidden: true })),
      [
        R("beta finishes with the value 49. Return step 1: beta writes 49 into the result slot, ==right next to alpha's frame==, where alpha can find it.", [appear("c4-r0"), set("c4-b0", "result: 49"), mark("c4-b0")]),
        R("Step 2: using the saved status, beta puts SP back where alpha had it and restores the registers it saved.", [unmark("c4-b0"), appear("c4-r1"), fly("c4-top", "c4-t-a")]),
        R("Step 3: beta jumps to the return address, so alpha continues right after the call. beta's frame is gone, and alpha picks up the 49.", [appear("c4-r2"), mark("c4-b3"), hide("c4-b1", "c4-b2", "c4-b3", "c4-b4", "c4-b5")]),
      ], { legacyStep: 18, source: `${L22} p. 11 (sample return sequence); 49 is a new example value` }),

    S("c04-build3", "build", "Who saves a shared register?",
      st(box("c4g-a", "alpha's frame", 250, 120, { w: 240 }), box("c4g-b", "beta's frame", 250, 330, { w: 240 }),
        box("c4g-r1", "R1 = 50", 720, 225, { w: 200 }),
        label("c4g-l", "alpha needs this 50 later", 720, 160),
        text("c4g-t1", "rule 1: alpha saves it before the call", 500, 450, { w: 520, hidden: true }),
        text("c4g-t2", "rule 2: beta saves it on entry, restores on exit", 500, 510, { w: 600, hidden: true })),
      [
        R("alpha keeps a total, 50, in register R1 and needs it after the call. beta wants R1 too. Someone must save the 50 in memory first.", [mark("c4g-r1")]),
        R("Rule 1: alpha saves the 50 in its own frame before the call. beta may then overwrite R1. Afterwards alpha loads the 50 back.", [unmark("c4g-r1"), appear("c4g-t1"), copy("c4g-r1", [480, 120], "c4g-sa"), set("c4g-r1", "R1 = 9"), set("c4g-r1", "R1 = 50")]),
        R("Rule 2: beta saves R1 in its frame on entry, uses it, and ++puts the 50 back before returning++.", [hide("c4g-sa"), appear("c4g-t2"), copy("c4g-r1", [480, 330], "c4g-sb"), set("c4g-r1", "R1 = 9"), set("c4g-r1", "R1 = 50"), hide("c4g-sb")]),
        R("Real processors use both: some registers follow rule 1, the rest rule 2.", []),
      ], { legacyStep: 19, source: "Notes 09 Caller-saved vs callee-saved (standard explanation; Lecture 22 p. 10 says the callee saves registers)" }),

    S("c04-build4", "build", "Two links: who called me, and where my outer variables are",
      st(box("c4a-main", "main", 480, 70, { w: 200 }), box("c4a-p", "p · v = 8", 480, 170),
        box("c4a-q3", "q(3) · a = 3", 480, 300), box("c4a-q2", "q(2) · a = 2", 480, 430),
        label("c4a-cl3", "control link", 170, 300, { hidden: true }), label("c4a-cl2", "control link", 170, 430, { hidden: true }),
        label("c4a-al3", "access link", 860, 300, { hidden: true }), label("c4a-al2", "access link", 860, 430, { hidden: true }),
        text("c4a-note", "q is written inside p, and reads p's v", 480, 540, { w: 460, tone: "muted" })),
      [
        R("Take your teacher's q again, written inside p, and suppose p has a variable `v = 8` that q reads. Here p called q(3), and q(3) called q(2).", [mark("c4a-note")]),
        R("Each control link points to the caller's frame: q(2)'s to q(3), q(3)'s to p. These links trace the way back.", [unmark("c4a-note"), appear("c4a-cl3", "c4a-cl2"), arrow("c4a-cl3", "c4a-p"), arrow("c4a-cl2", "c4a-q3")]),
        R("To read `v`, q(3) follows its access link to p's frame, ++because q's code is written inside p++.", [appear("c4a-al3"), arrow("c4a-al3", "c4a-p")]),
        R("q(2) was called by q(3), but its code is still written inside p. So ==q(2)'s access link skips q(3)== and points straight to p.", [appear("c4a-al2"), arrow("c4a-al2", "c4a-p"), mark("c4a-p")]),
      ], { legacyStep: 9, source: `${L22} p. 3 (access link: nonlocal data); nesting of p. 4 and p. 5 (v is added for the example)` }),

    S("c04-name", "name", "Name it: calling sequence, return sequence, caller-saved, callee-saved",
      st(csSteps([0, 1, 2, 3, 4, 5]), box("c4n-1", "rule 1", 250, 230, { w: 260 }), box("c4n-2", "rule 2", 250, 330, { w: 260 }),
        text("c4n-r", "return: result, restore, jump back", 780, 470, { w: 420 })),
      [
        R("The six steps that set up a frame are the **calling sequence**. The three steps that undo it are the **return sequence**. Your teacher splits the calling sequence: steps 1–4 by the caller, 5–6 by the callee.", [mark("c4n-r")]),
        R("Registers under rule 1 are **caller-saved**: the caller saves them if it needs them later. Registers under rule 2 are **callee-saved**: the callee must restore them.", [unmark("c4n-r"), set("c4n-1", "caller-saved"), set("c4n-2", "callee-saved")], "Caller-saved: pehle khud bachao. Callee-saved: jo use kare, wapas rakhe."),
      ], { legacyStep: 17, source: `${L22} pp. 10–11; notes 09 caller/callee-saved table` }),

    S("c04-check", "check", "Check: where does q(2)'s access link point?",
      st(box("c4a-main", "main", 480, 70, { w: 200 }), box("c4a-p", "p · v = 8", 480, 170),
        box("c4a-q3", "q(3) · a = 3", 480, 300), box("c4a-q2", "q(2) · a = 2", 480, 430),
        text("c4a-note", "q is written inside p, and reads p's v", 480, 540, { w: 460, tone: "muted" })),
      [R("Same frames as before: q is written inside p, and q(3) called q(2).")],
      {
        legacyStep: 18,
        check: {
          prompt: "q(3) called q(2). Where does q(2)'s access link point?",
          options: ["To q(3)'s frame", "To p's frame", "To main's frame", "Nowhere: q(2) has no outer variables"],
          answer: 1,
          why: "The access link follows where the code is written, not who called. q's code sits inside p, so every q frame reaches p's variables, such as v, through p's frame. The control link is the one that follows the caller: q(2)'s control link points to q(3).",
          wrong: {
            0: "That is q(2)'s control link, which follows the caller. The access link follows where q's code is written.",
            2: "q's code is written inside p, not directly inside main, so p's frame is the one it needs.",
            3: "q reads p's v, so it needs a way to reach p's frame.",
          },
        },
      }),

    S("c04-exam", "exam", "Exam line: who does which step",
      st(csSteps([0, 1, 2, 3, 4, 5]), text("c4e-t", "Set B Q9: the frame brings control back", 300, 300, { w: 480, tone: "exam" })),
      [
        R("[[Caller: put the arguments in, store the return address and the old stack top, move the top, jump. Callee: save registers, set up locals.]] The return sequence writes the result, restores, and jumps back.", [mark("c4-s1")]),
        R("MCQs ask which step stores the return address (step 2, by the caller), or which structure brings control back to alpha (beta's frame, through that saved address).", [unmark("c4-s1")]),
      ], { legacyStep: 21, source: `${L22} pp. 10–11; ${C2B} Q9` }),
  ]);

// =====================================================================
// C5 · By value and by reference
// =====================================================================
const swapFrames = (main = { a: "a = 1", b: "b = 2" }) => [
  label("c5-ml", "main's frame", 130, 110), label("c5-sl", "swap's frame", 130, 330),
  label("c5-ad1", "address 100", 360, 52), label("c5-ad2", "address 104", 560, 52),
  box("c5-a", main.a, 360, 110, { w: 150 }), box("c5-b", main.b, 560, 110, { w: 150 }),
];
const SWAP_VAL = ["void swap(int x, int y) {", "  temp = x;  x = y;  y = temp;", "}", "main: a = 1; b = 2; swap(a, b);"];
const SWAP_REF = ["void swap(int *x, int *y) {", "  temp = *x;  *x = *y;  *y = temp;", "}", "main: a = 1; b = 2; swap(&a, &b);"];
const swapCode = (lines, o = {}) => lines.map((l, i) => text(`c5-c${i}`, l, 560, 440 + i * 40, { w: 440, ...o }));

C("c05", "Passing a parameter: by value and by reference",
  "Call-by-value passes the r-value (a copy); call-by-reference passes the l-value (the address), so writes reach the caller at once.",
  [
    S("c05-why", "why", "Does swap really swap?",
      st(swapCode(SWAP_VAL), box("c5w-a", "a = 1", 360, 160, { w: 150 }), box("c5w-b", "b = 2", 560, 160, { w: 150 }),
        text("c5w-q", "after swap(a, b): a = ?  b = ?", 460, 270, { tone: "look", hidden: true })),
      [
        R("A classic function: `swap` should exchange two numbers. main sets a = 1 and b = 2 and calls it.", [mark("c5-c1")]),
        R("Will main see a = 2 and b = 1 afterwards? ++It depends on what the call hands to swap++: the two numbers themselves, or the places where a and b are kept.", [unmark("c5-c1"), appear("c5w-q")]),
      ], { legacyStep: 22, source: `${L22} pp. 15–18` }),

    S("c05-picture", "picture", "Picture a photocopy versus a shared link",
      st(box("c5k-orig", "your notes", 250, 150, { w: 240 }),
        box("c5k-copy", "photocopy", 250, 330, { w: 240, hidden: true }),
        box("c5k-link", "shared doc link", 750, 330, { w: 240, hidden: true }),
        box("c5k-doc", "the one shared doc", 750, 150, { w: 240, hidden: true }),
        label("c5k-l1", "scribbles stay on the copy", 250, 410, { hidden: true }),
        label("c5k-l2", "edits change the real doc", 750, 410, { hidden: true })),
      [
        R("Give a friend a photocopy of your notes. They can scribble all over it, and ++your own notes stay clean++.", [appear("c5k-copy", "c5k-l1"), arrow("c5k-orig", "c5k-copy")]),
        R("Now send them a link to a shared document instead. Every edit they make changes the one real document, and you see it at once.", [appear("c5k-doc", "c5k-link", "c5k-l2"), arrow("c5k-link", "c5k-doc")], "Photocopy do toh original safe. Link do toh sab badal sakta hai."),
      ], { legacyStep: 22, source: "Analogy for this walkthrough" }),

    S("c05-build1", "build", "Hand over copies: swap changes only its own boxes",
      st(swapFrames(), swapCode(SWAP_VAL)),
      [
        R("Version one hands over copies. The values 1 and 2 are copied down into swap's own boxes, x and y.", [copy("c5-a", [360, 330], "c5-vx"), set("c5-vx", "x = 1"), copy("c5-b", [560, 330], "c5-vy"), set("c5-vy", "y = 2")]),
        R("`temp = x` copies 1 into temp, inside swap's frame.", [trace("c5-c1"), copy("c5-vx", [760, 330], "c5-vt"), set("c5-vt", "temp = 1")]),
        R("`x = y` makes x 2. `y = temp` makes y 1. Inside swap, the two copies really are swapped.", [set("c5-vx", "x = 2"), set("c5-vy", "y = 1"), mark("c5-vx", "c5-vy")]),
        R("swap returns and its frame is removed. ==main's a and b were never touched==: still 1 and 2.", [unmark("c5-vx", "c5-vy"), hide("c5-vx", "c5-vy", "c5-vt"), mark("c5-a", "c5-b")]),
      ], { legacyStep: 22, source: "swap with int parameters (new example; Lecture 22 p. 18 has the pointer version)" }),

    S("c05-build2", "build", "Hand over addresses: swap changes main's boxes",
      st(swapFrames(), swapCode(SWAP_REF),
        box("c5-rx", "x = 100", 360, 330, { w: 150, hidden: true }), box("c5-ry", "y = 104", 560, 330, { w: 150, hidden: true })),
      [
        R("Version two, your teacher's code, hands over addresses. `&a` means \"the address of a\": 100. So x holds 100 and y holds 104. ==Each points at main's box.==", [appear("c5-rx", "c5-ry"), arrow("c5-rx", "c5-a"), arrow("c5-ry", "c5-b")]),
        R("`*x` means \"the box that x points at\". `temp = *x` follows x to a and copies its 1 into temp.", [trace("c5-c1"), copy("c5-a", [760, 330], "c5-rt"), set("c5-rt", "temp = 1")]),
        R("`*x = *y` writes b's 2 into a's own box. `*y = temp` writes 1 into b's box.", [set("c5-a", "a = 2"), mark("c5-a"), set("c5-b", "b = 1"), mark("c5-b")]),
        R("swap returns (its frame shown faded). main now has a = 2 and b = 1: ++the writes went through the addresses into main's boxes++.", [unmark("c5-a", "c5-b"), dim("c5-rx", "c5-ry", "c5-rt", "c5-sl")]),
      ], { legacyStep: 22, source: `${L22} p. 18 (call-by-reference swap)` }),

    S("c05-name1", "name", "Name it: formal parameter, call-by-value, call-by-reference",
      st(swapCode(SWAP_REF, { tone: "muted" }), box("c5n-1", "copies", 250, 200, { w: 260 }), box("c5n-2", "addresses", 750, 200, { w: 260 })),
      [
        R("In `swap(int *x, int *y)`, the names x and y are the **formal parameters**. The things main writes in the call, `&a` and `&b`, are the actual parameters you met in the frame.", [mark("c5-c0")]),
        R("Handing over copies is **call-by-value**. Handing over addresses is **call-by-reference**. C always copies, so it imitates call-by-reference by copying an address.", [unmark("c5-c0"), set("c5n-1", "call-by-value"), set("c5n-2", "call-by-reference")]),
      ], { legacyStep: 22, source: `${L22} pp. 15–18` }),

    S("c05-name2", "name", "Name it: l-value, r-value, environment",
      st(chip("c5e-n", "a", 160, 280), box("c5e-l", "100", 500, 280, { w: 160 }), box("c5e-r", "2", 840, 280, { w: 160 }),
        label("c5e-ln", "the place", 500, 360), label("c5e-rn", "the value there", 840, 360)),
      [
        R("Every variable has two sides. Its address is its **l-value**: think \"location\", or the left side of `a = 2`. The number stored there is its **r-value**: the value on the right side.", [set("c5e-ln", "l-value"), set("c5e-rn", "r-value")]),
        R("The map from a name to its location is the **environment**: a → 100. A second map, location to value, is called the state: 100 → 2. By value passes the r-value; by reference passes the l-value.", [arrow("c5e-n", "c5e-l", "environment"), arrow("c5e-l", "c5e-r", "state")], "Naam → jagah → value."),
      ], { legacyStep: 20, source: `${L22} p. 16; ${C2B} Q3` }),

    S("c05-watch", "watchout", "Watch out: an expression has no address",
      st(code("c5x-c", "swap(&(a + 1), &b)", 500, 150),
        text("c5x-1", "a + 1 is a value, not a variable", 500, 260, { tone: "trap", hidden: true }),
        text("c5x-2", "it lives only in a temporary", 500, 320, { hidden: true }),
        text("c5x-3", "the write goes to the temporary, then is lost", 500, 380, { hidden: true })),
      [
        R("Call-by-reference needs something with a place. A variable has an address, but !!`a + 1` is just a value!!.", [mark("c5x-c"), appear("c5x-1")]),
        R("Your teacher's slide: with an expression, the location of a temporary holding the result is passed. swap writes into that temporary, which is thrown away. ++Only variables make sense as reference parameters.++", [unmark("c5x-c"), appear("c5x-2", "c5x-3")]),
      ], { legacyStep: 22, source: `${L22} p. 18 ("Actual parameter must have an address")` }),

    S("c05-check", "check", "Check: Contest 2 Set B Q3",
      st(chip("c5e-n", "a", 160, 280), box("c5e-l", "100", 500, 280, { w: 160 }), box("c5e-r", "2", 840, 280, { w: 160 })),
      [R("This is the printed question, word for word.")],
      {
        legacyStep: 20,
        check: {
          prompt: "In run-time environments, what does the environment map to storage locations (l-values)?",
          options: ["R-values", "Variable names", "Machine registers", "Return addresses"],
          answer: 1,
          why: "The environment takes a variable's name and gives its location: a → 100. The state then takes that location and gives the value stored there: 100 → 2. So names go to l-values, and l-values go to r-values.",
          wrong: {
            0: "R-values come out of the second map, the state. The environment's inputs are names.",
            2: "Registers are processor storage. The environment maps names, not registers.",
            3: "A return address is saved in a frame. It has nothing to do with the environment map.",
          },
        },
      }),

    S("c05-exam", "exam", "Exam line: value never changes the caller",
      st(box("c5f-1", "call-by-value: a = 1, b = 2", 500, 220, { w: 420 }), box("c5f-2", "call-by-reference: a = 2, b = 1", 500, 320, { w: 420 })),
      [
        R("[[For each formal parameter, write \"copy\" or \"address of …\". A copy never changes the caller; an address changes the caller's variable at once.]]", [mark("c5f-1", "c5f-2")]),
        R("MCQs ask what each method passes (the r-value or the l-value), and the environment question asks what maps names to locations. The next concept turns this into a trace table for the 2.5-mark puzzles.", [unmark("c5f-1", "c5f-2")]),
      ], { legacyStep: 27, source: `${L22} pp. 16–18; ${C2B} Q3` }),
  ]);

// =====================================================================
// C6 · Tracing the Contest 2 parameter puzzles
// =====================================================================
const GX = [240, 520, 660, 800];
const grid = (p, heads, rows, filled = {}) => {
  const els = heads.map((h, ci) => label(`${p}-h${ci}`, h, GX[ci], 240, { w: ci ? 120 : 280 }));
  rows.forEach((r, ri) => {
    els.push(text(`${p}-r${ri}`, r, GX[0], 290 + ri * 50, { w: 280 }));
    for (let ci = 1; ci < heads.length; ci++) els.push(text(`${p}-${ri}-${ci}`, filled[`${ri}:${ci}`] ?? "", GX[ci], 290 + ri * 50, { w: 120 }));
  });
  return els;
};
const rowSet = (p, ri, vals) => vals.map((v, i) => set(`${p}-${ri}-${i + 1}`, v));
const REV_ROWS = ["start", "*x = *x + y", "y = y * 2", "*x = *x - y"];
const ADJ_ROWS = ["start", "*x = *x * 3", "*y = *x - *y"];

C("c06", "Tracing the Contest 2 parameter puzzles",
  "One column per real variable and per copy; run line by line; a write through *x changes the real variable at once.",
  [
    S("c06-why", "why", "2.5 marks for one blank",
      st(text("c6w-1", "void revise(int *x, int y)", 500, 120, { w: 460 }),
        text("c6w-2", "{ *x = *x + y;  y = y * 2;  *x = *x - y; }", 500, 170, { w: 520 }),
        text("c6w-3", "int n = 9, m = 4;  revise(&n, m);", 500, 220, { w: 460 }),
        text("c6w-4", "Your Answer: n = ____ ; m = ____", 500, 320, { w: 460, tone: "look", hidden: true })),
      [
        R("Contest 2 printed short functions like this and asked only for the final values. There is no credit for working, so one slip loses all 2.5 marks.", [appear("c6w-4")]),
        R("Doing it in your head is risky: some lines change main's variables, and some change only a copy. ++A small table, written line by line, makes the blank safe.++", [mark("c6w-2")]),
      ], { legacyStep: 23, source: `${C2A} Section B Q3 (p. 5)` }),

    S("c06-build1", "build", "Worked: revise(&n, m)",
      st(text("c6-c1", "void revise(int *x, int y) { *x = *x + y;  y = y * 2;  *x = *x - y; }", 500, 60, { w: 860 }),
        text("c6-c2", "int n = 9, m = 4;  revise(&n, m);", 500, 105, { w: 460 }),
        text("c6-l1", "x = address of n", 330, 170, { w: 300, tone: "reason", hidden: true }),
        text("c6-l2", "y = copy of m", 700, 170, { w: 300, tone: "reason", hidden: true }),
        grid("c6a", ["line", "n (= *x)", "y", "m"], REV_ROWS)),
      [
        R("First label the formals. `&n` passes n's address, so x points at n: ==a write to `*x` changes n itself==. `m` is passed plainly, so y is a copy. Start: n = 9, y = 4, m = 4.", [appear("c6-l1", "c6-l2"), rowSet("c6a", 0, ["9", "4", "4"])]),
        R("`*x = *x + y`: n becomes 9 + 4 = 13.", [rowSet("c6a", 1, ["13", "4", "4"]), mark("c6a-1-1")]),
        R("`y = y * 2`: only the copy doubles, to 8. m stays 4.", [unmark("c6a-1-1"), rowSet("c6a", 2, ["13", "8", "4"]), mark("c6a-2-2")]),
        R("`*x = *x - y`: n becomes 13 − 8 = 5, using the doubled copy.", [unmark("c6a-2-2"), rowSet("c6a", 3, ["5", "8", "4"]), mark("c6a-3-1")]),
        R("Read the last row for the real variables: n = 5, m = 4.", [mark("c6a-3-3")]),
      ], { legacyStep: 23, source: `${C2A} Section B Q3 (p. 5)` }),

    S("c06-build2", "build", "Your turn, with support: adjust(&p, &q)",
      st(text("c6-c1", "void adjust(int *x, int *y) { *x = *x * 3;  *y = *x - *y; }", 500, 60, { w: 760 }),
        text("c6-c2", "int p = 4, q = 5;  adjust(&p, &q);", 500, 105, { w: 460 }),
        text("c6-l1", "x = address of p", 330, 170, { w: 300, tone: "reason", hidden: true }),
        text("c6-l2", "y = address of q", 700, 170, { w: 300, tone: "reason", hidden: true }),
        grid("c6b", ["line", "p (= *x)", "q (= *y)"], ADJ_ROWS)),
      [
        R("Contest 2 Set B. Both parameters get addresses, so both lines write into main's variables. Start: p = 4, q = 5.", [appear("c6-l1", "c6-l2"), rowSet("c6b", 0, ["4", "5"])]),
        R("`*x = *x * 3`: p becomes 4 × 3 = 12.", [rowSet("c6b", 1, ["12", "5"]), mark("c6b-1-1")]),
        R("Your turn: work out the last row on paper before you continue. Which value of p does `*y = *x - *y` read?", [unmark("c6b-1-1"), rowSet("c6b", 2, ["?", "?"]), mark("c6b-2-2")]),
        R("p does not change on this line, so it stays 12. q becomes 12 − 5 = 7, ++using the new p, because x points at the real p++. Answer: p = 12, q = 7.", [unmark("c6b-2-2"), rowSet("c6b", 2, ["12", "7"]), mark("c6b-2-1", "c6b-2-2")]),
      ], { legacyStep: 24, source: `${C2B} Section B Q3 (p. 5)` }),

    S("c06-name", "name", "Name it: the trace recipe",
      st(box("c6n-1", "1 label each formal: copy or address", 500, 170, { w: 520 }),
        box("c6n-2", "2 one column per real variable and copy", 500, 270, { w: 520 }),
        box("c6n-3", "3 one row per line, update at once", 500, 370, { w: 520 })),
      [
        R("In exam words: a formal declared `int *x` and called with `&n` is passed by reference, through n's l-value. A formal declared `int y` and called with `m` is passed by value, as m's r-value.", [mark("c6n-1")]),
        R("Then make the table: ==one column per real variable, plus one per copy==. Run the body one line at a time and write the full row after every line.", [unmark("c6n-1"), mark("c6n-2", "c6n-3")], "Har line ke baad poori row likho."),
      ], { legacyStep: 27, source: "Notes 09 Exam recipe B" }),

    S("c06-watch", "watchout", "Watch out: the stale value",
      st(text("c6x-c", "*y = *x - *y   after p became 12", 500, 150, { w: 460 }),
        box("c6x-no", "4 − 5 = −1", 300, 280, { w: 240, tone: "trap", hidden: true }),
        box("c6x-ok", "12 − 5 = 7", 700, 280, { w: 240, tone: "reason", hidden: true }),
        label("c6x-l1", "used the old p", 300, 350, { hidden: true }), label("c6x-l2", "used the new p", 700, 350, { hidden: true })),
      [
        R("The most common slip in `adjust`: reading p from the original call, 4, instead of from the row above. That gives !!q = −1!!.", [appear("c6x-no", "c6x-l1")]),
        R("Line 1 already changed the real p to 12, and `*x` reads the real p. So q = 12 − 5 = 7. ++This is why you write the full row after every line.++", [appear("c6x-ok", "c6x-l2")]),
      ], { legacyStep: 24, source: "Notes 09 Traps (old value after a reference write)" }),

    S("c06-check", "check", "Check: a fresh puzzle",
      st(text("c6c-1", "void g(int *a, int b) { b = b + *a;  *a = b * 2; }", 500, 200, { w: 640 }),
        text("c6c-2", "int u = 3, v = 5;  g(&u, v);", 500, 260, { w: 460 })),
      [R("Same kind of puzzle as Contest 2. Use the table on paper.")],
      {
        legacyStep: 27,
        check: {
          prompt: "After `g(&u, v)` finishes, what are u and v?",
          options: ["u = 16, v = 5", "u = 16, v = 8", "u = 8, v = 5", "u = 3, v = 16"],
          answer: 0,
          why: "a holds u's address; b is a copy of v. Start u = 3, b = 5, v = 5. `b = b + *a` makes the copy 5 + 3 = 8, and v stays 5. `*a = b * 2` writes 16 into the real u. So u = 16, v = 5.",
          wrong: {
            1: "b is only a copy of v. The copy became 8, but v itself never changed.",
            2: "8 is the copy b after line 1. Line 2 then writes b × 2 = 16 into u.",
            3: "u changes through `*a`, and v cannot change at all, because it was passed as a copy.",
          },
        },
      }),

    S("c06-exam", "exam", "Exam line: the table is your safety net",
      st(grid("c6e", ["line", "n (= *x)", "y", "m"], REV_ROWS, { "0:1": "9", "0:2": "4", "0:3": "4", "1:1": "13", "1:2": "4", "1:3": "4", "2:1": "13", "2:2": "8", "2:3": "4", "3:1": "5", "3:2": "8", "3:3": "4" })),
      [
        R("[[Label each formal, keep one column per variable and copy, write a full row after every line, then read the real variables from the last row.]]", [mark("c6e-3-1", "c6e-3-3")]),
        R("Both Contest 2 sets had one of these at 2.5 marks: n = 5, m = 4 in Set A, and p = 12, q = 7 in Set B. The working stays on your rough sheet; only the blank is marked.", [unmark("c6e-3-1", "c6e-3-3")]),
      ], { legacyStep: 27, source: `${C2A} and ${C2B} Section B Q3` }),
  ]);

// =====================================================================
// C7 · Copy-restore and call-by-name
// =====================================================================
const UNSAFE = ["program copyout;  var a : integer;", "procedure unsafe(var x : integer);", "  begin x := 2; a := 0 end;", "begin a := 1; unsafe(a); writeln(a) end."];
const AVALS = ["7", "3", "9", "1", "4", "8", "2", "6", "5", "7"];
const aCells = (vals = AVALS) => vals.flatMap((v, i) => [char(`c7-A${i}`, v, 230 + i * 60, 220), label(`c7-i${i}`, String(i), 230 + i * 60, 270, { w: 30 })]);

C("c07", "Copy-restore and call-by-name",
  "Copy-restore copies in, then copies the formal's final value back at return; call-by-name substitutes the argument's text.",
  [
    S("c07-why", "why", "Two more ways your teacher lists",
      st(box("c7w-1", "hand over a copy", 300, 180, { w: 300 }), box("c7w-2", "hand over the address", 300, 270, { w: 300 }),
        box("c7w-3", "copy in, copy back out", 700, 180, { w: 300, hidden: true }), box("c7w-4", "paste the text in", 700, 270, { w: 300, hidden: true }),
        label("c7w-l", "four methods in Lecture 22", 500, 90)),
      [
        R("Your teacher's slide lists four ways to tie a call's arguments to a function's formal parameters. You have seen two: call-by-value and call-by-reference.", [mark("c7w-1", "c7w-2")]),
        R("The other two behave differently in tricky cases: one copies the value back out at the end, and one pastes the argument's text into the body. ++MCQs like to test exactly those tricky cases.++", [unmark("c7w-1", "c7w-2"), appear("c7w-3", "c7w-4")]),
      ], { legacyStep: 25, source: `${L22} p. 15 (four methods)` }),

    S("c07-build1", "build", "Copy in, copy back out: her unsafe example",
      st(UNSAFE.map((l, i) => text(`c7-u${i}`, l, 640, 70 + i * 44, { w: 480 })),
        label("c7-gl", "global", 120, 300), box("c7-a", "a = ?", 300, 300, { w: 150 }),
        label("c7-fl", "unsafe's frame", 120, 460), text("c7-out", "writeln prints 2", 700, 460, { w: 260, tone: "reason", hidden: true })),
      [
        R("Here the global a is set to 1 and passed to `unsafe`. (The slide writes `var x`; here, read it as this new method.) The call first copies a's value into x, just like call-by-value.", [set("c7-a", "a = 1"), trace("c7-u3"), copy("c7-a", [300, 460], "c7-x"), set("c7-x", "x = 1")]),
        R("`x := 2` changes only the copy.", [trace("c7-u2"), set("c7-x", "x = 2")]),
        R("`a := 0` changes the global a directly, since unsafe can see it.", [set("c7-a", "a = 0"), mark("c7-a")]),
        R("At return, ==x's final value is copied back into a==, overwriting the 0. So `writeln(a)` prints 2.", [unmark("c7-a"), copy("c7-x", [300, 300], "c7-back"), set("c7-a", "a = 2"), hide("c7-back", "c7-x"), appear("c7-out")]),
      ], { legacyStep: 25, source: `${L22} p. 19 (copy restore; "The output of writeln(a) is 2")` }),

    S("c07-build2", "build", "Paste the text in: her Init(j, A[j]) example",
      st(text("c7-n1", "Init(x, y): for k = 0 to 9 { y = 0; x++; }", 500, 70, { w: 560 }),
        text("c7-n2", "main: j = 0; Init(j, A[j]);", 500, 115, { w: 400 }),
        aCells(), label("c7-al", "A", 170, 220, { w: 30 }),
        box("c7-j", "j = 0", 500, 360, { w: 150 }),
        text("c7-sub1", "y = 0  runs as  A[j] = 0", 500, 450, { w: 340, tone: "reason", hidden: true }),
        text("c7-sub2", "x++  runs as  j++", 500, 500, { w: 340, tone: "reason", hidden: true })),
      [
        R("This method does not pass a value or an address. It pastes the argument's text in place of the formal: every `y` in the body becomes `A[j]`, and every `x` becomes `j`.", [appear("c7-sub1", "c7-sub2")]),
        R("First pass, k = 0: `A[j] = 0` with j = 0 clears A[0]. Then `j++` makes j 1.", [set("c7-A0", "0"), mark("c7-A0"), set("c7-j", "j = 1")]),
        R("Second pass: `A[j]` now means A[1], ++because the text is worked out again at every use++. A[1] becomes 0, and j becomes 2.", [unmark("c7-A0"), set("c7-A1", "0"), mark("c7-A1"), set("c7-j", "j = 2")]),
        R("The remaining passes clear A[2] to A[9]. The loop wipes the whole array, and j ends at 10.", [unmark("c7-A1"), trace(["c7-A2", "c7-A3", "c7-A4", "c7-A5", "c7-A6", "c7-A7", "c7-A8", "c7-A9"]), ...[2, 3, 4, 5, 6, 7, 8, 9].map((i) => set(`c7-A${i}`, "0")), set("c7-j", "j = 10")]),
      ], { legacyStep: 26, source: `${L22} p. 20 (call-by-name; array values are new example values)` }),

    S("c07-name", "name", "Name it: copy-restore, call-by-name",
      st(box("c7w-3", "copy in, copy back out", 300, 220, { w: 320 }), box("c7w-4", "paste the text in", 700, 220, { w: 320 }),
        label("c7n-1", "a = 2 in unsafe", 300, 300), label("c7n-2", "clears A[0] … A[9]", 700, 300)),
      [
        R("Copying in and copying back out at return is **copy-restore**, also called copy-in copy-out or value-result. It is a mix of value and reference: the caller's variable changes, but only at the end.", [set("c7w-3", "copy-restore")]),
        R("Pasting the argument's text in place of the formal is **call-by-name**, used by the language Algol. ++The text is worked out again at every use++, so `A[j]` meant a new element each time j changed.", [set("c7w-4", "call-by-name")], "Copy-restore: end mein wapas copy. Call-by-name: text hi chipka do."),
      ], { legacyStep: 25, source: `${L22} pp. 19–20` }),

    S("c07-watch", "watchout", "Watch out: one program, four different answers",
      st(text("c7f-0", "global a = 1", 500, 70, { w: 300 }),
        text("c7f-1", "void f(x) { x = x + 1;  a = a * 10; }", 500, 115, { w: 520 }),
        text("c7f-2", "main: f(a); print a", 500, 160, { w: 300 }),
        box("c7f-v", "value: prints 10", 290, 280, { w: 340, hidden: true }), box("c7f-r", "reference: prints 20", 710, 280, { w: 340, hidden: true }),
        box("c7f-c", "copy-restore: prints 2", 290, 390, { w: 340, hidden: true }), box("c7f-n", "name: prints 20", 710, 390, { w: 340, hidden: true })),
      [
        R("The slip is to trace it once and !!reuse that answer for every method!!. By value, x is a copy: x becomes 2, then a becomes 10. By reference, x is a itself: a becomes 2, then 2 × 10 = 20.", [appear("c7f-v", "c7f-r")]),
        R("Copy-restore runs like value, so a becomes 10, but at return x's 2 is copied back: it prints 2. By name, `x` is replaced by the text `a`, so it runs like reference: 20. Name differs from reference ++only when the argument has a changing part++, like `A[j]`.", [appear("c7f-c", "c7f-n"), mark("c7f-c")]),
      ], { legacyStep: 26, source: "New example (fresh code for all four methods); rules from Lecture 22 pp. 16–20" }),

    S("c07-check", "check", "Check: the same unsafe, by reference",
      st(UNSAFE.map((l, i) => text(`c7-u${i}`, l, 500, 150 + i * 50, { w: 480 }))),
      [R("Same program, but now suppose `x` is passed by reference.")],
      {
        legacyStep: 25,
        check: {
          prompt: "If `unsafe(a)` used call-by-reference instead of copy-restore, what would `writeln(a)` print?",
          options: ["2", "0", "1", "It depends on the order of the copy-back"],
          answer: 1,
          why: "By reference, x holds a's address, so `x := 2` writes 2 straight into a. Then `a := 0` overwrites it with 0. Nothing is copied back at return, so a stays 0. Copy-restore printed 2 only because its copy-back ran last.",
          wrong: {
            0: "2 is the copy-restore answer, where x's value is copied back last. By reference there is no copy-back.",
            2: "a starts at 1, but both lines of unsafe change it.",
            3: "Call-by-reference has no copy-back step at all; writes happen at once, in program order.",
          },
        },
      }),

    S("c07-exam", "exam", "Exam line: what each method passes",
      st(box("c7e-1", "value: a copy", 300, 180, { w: 380 }), box("c7e-2", "reference: the address", 700, 180, { w: 380 }),
        box("c7e-3", "copy-restore: copy, then back", 300, 290, { w: 380 }), box("c7e-4", "name: the text", 700, 290, { w: 380 })),
      [
        R("[[Know all four in one line each: value passes a copy, reference passes the address, copy-restore copies back at return, call-by-name substitutes the text.]]", [mark("c7e-3", "c7e-4")]),
        R("No paper has asked these two yet, but they are on your teacher's slides. Expect a one-mark MCQ, or her `unsafe` program with the question \"what is printed?\".", [unmark("c7e-3", "c7e-4")]),
      ], { legacyStep: 27, source: `${L22} pp. 15–20` }),
  ]);

// =====================================================================
// C8 · The heap and dangling references
// =====================================================================
const DANGLE = ["int *dangle() {", "  int i = 2;", "  return &i;", "}", "main: p = dangle();"];
const HEAP0 = [["used 100", 0], ["free 100", 1], ["used 60", 0], ["free 120", 1], ["used 40", 0], ["free 80", 1]];
const HX = (i) => 90 + i * 160;
const heapRow = (o = {}) => HEAP0.map(([t], i) => box(`c8-h${i}`, t, HX(i), 300, { w: 150, ...(o[i] || {}) }));

C("c08", "The heap and dangling references",
  "Returning a pointer to a local leaves a dangling reference; use the heap (or a value) for data that must outlive the call.",
  [
    S("c08-why", "why", "Some data must outlive the call that made it",
      st(box("c8w-f", "a function's frame", 300, 200, { w: 300 }), text("c8w-1", "makes a list node", 300, 280),
        text("c8w-2", "frame removed at return", 300, 360, { tone: "trap", hidden: true }),
        text("c8w-3", "but the caller still needs the node", 700, 360, { tone: "look", hidden: true })),
      [
        R("A frame disappears when its call returns. That is perfect for scratch values, but not for everything.", [mark("c8w-f"), appear("c8w-2")]),
        R("Suppose a function builds a list node for the caller to keep using. If the node sits in the function's frame, ++it vanishes at the return++ while the caller still holds on to it. Let us see what goes wrong, and the fix.", [unmark("c8w-f"), appear("c8w-3")]),
      ], { legacyStep: 28, source: `${L22} pp. 13–14` }),

    S("c08-build1", "build", "Her dangle(): a pointer into a removed frame",
      st(DANGLE.map((l, i) => text(`c8-d${i}`, l, 800, 90 + i * 50, { w: 260 })),
        label("c8-ml", "main's frame", 130, 100), box("c8-p", "p = ?", 380, 100, { w: 260 }),
        label("c8-dl", "dangle's frame", 130, 330, { hidden: true }), box("c8-i", "i = 2", 380, 330, { w: 150, hidden: true }),
        text("c8-gone", "freed", 380, 330, { tone: "trap", hidden: true }),
        box("c8-z", "other's z = 99", 380, 330, { w: 220, hidden: true })),
      [
        R("main calls `dangle`. Its frame holds the local `i = 2`.", [appear("c8-dl", "c8-i"), mark("c8-d1")]),
        R("`return &i` hands back i's address, and main stores it in p. ==p now points into dangle's frame.==", [unmark("c8-d1"), set("c8-p", "p = address of i"), arrow("c8-p", "c8-i")]),
        R("dangle returns, so its frame is removed. p still holds the old address, but !!nothing valid lives there any more!!.", [hide("c8-i", "c8-dl"), appear("c8-gone")]),
        R("The next call may reuse that memory. If another function's frame puts `z = 99` there, reading through p gives 99, not 2.", [hide("c8-gone"), appear("c8-z"), mark("c8-z")]),
      ], { legacyStep: 28, source: `${L22} p. 13 (dangling reference)` }),

    S("c08-build2", "build", "The fix: put the 2 in the heap",
      st(text("c8-f1", "int *make() { int *i = malloc(4); *i = 2; return i; }", 500, 40, { w: 700 }),
        label("c8-ml", "main's frame", 130, 120), box("c8-p", "p = ?", 380, 120, { w: 280 }),
        label("c8-dl", "make's frame", 130, 230, { hidden: true }), box("c8-mi", "i = address of block", 700, 230, { w: 280, hidden: true }),
        label("c8-hl", "heap", 130, 470), box("c8-blk", "block: 2", 380, 470, { w: 180, hidden: true })),
      [
        R("Rewrite the function so `malloc(4)` asks the heap for a block, and the 2 goes into that block. The frame keeps only the block's address.", [appear("c8-dl", "c8-mi", "c8-blk")]),
        R("`return i` copies that address into main's p. ==p points into the heap, not into the frame.==", [set("c8-p", "p = address of block"), arrow("c8-p", "c8-blk")]),
        R("make returns and its frame is removed. The heap block is untouched, ++because heap blocks do not belong to any call++. p is still safe. The other fix is simpler still: return the value 2 itself.", [hide("c8-dl", "c8-mi"), mark("c8-blk")]),
      ], { legacyStep: 28, source: `${C2B} Section C row B, response 4; malloc version is a new example` }),

    S("c08-build3", "build", "Inside the heap: holes, and what fits",
      st(heapRow(), label("c8-pp", "p →", HX(0), 230), label("c8-qq", "q →", HX(4), 230),
        text("c8-fl", "free holes: 100 → 120 → 80", 500, 120, { w: 360, tone: "reason", hidden: true }),
        label("c8-left", "10 bytes left over", HX(1), 370, { hidden: true }),
        text("c8-fail", "malloc(200) fails: 210 free, no hole ≥ 200", 500, 450, { w: 520, tone: "trap", hidden: true }),
        text("c8-gc", "nothing points here: reclaimed", HX(2) + 60, 520, { w: 380, tone: "muted", hidden: true })),
      [
        R("A heap: blocks in use, with free holes between them. Pointers p and q point at two used blocks. The heap keeps a list of the holes.", [appear("c8-fl"), mark("c8-h1", "c8-h3", "c8-h5")]),
        R("`malloc(90)` takes the first hole that fits, the 100, and leaves 10 free.", [unmark("c8-h1", "c8-h3", "c8-h5"), set("c8-h1", "used 90"), appear("c8-left")]),
        R("Now `malloc(200)`. The holes are 10, 120 and 80: 210 bytes free in total, but !!no single hole is 200 long!!, so it fails.", [trace("c8-h1", "c8-h3", "c8-h5"), appear("c8-fail")]),
        R("No pointer reaches the block of 60 any more, so the program can never use it again. Java and Python free such blocks automatically.", [tone("c8-h2", "muted"), set("c8-h2", "free 60"), appear("c8-gc")]),
      ], { legacyStep: 5, source: "Notes 09 Heap organisation (standard explanation; hole sizes are a new example)" }),

    S("c08-name1", "name", "Name it: heap allocation, dangling reference",
      st(box("c8n-h", "blocks from the heap", 300, 220, { w: 320 }), box("c8n-d", "pointer into a removed frame", 700, 220, { w: 360 }),
        label("c8n-1", "most flexible, most inefficient", 300, 300, { hidden: true })),
      [
        R("Handing out and taking back blocks at run time, from the heap, is **heap allocation**. Your teacher: it is the most flexible strategy, since blocks need not come and go last-in-first-out, and the most inefficient, since it needs real memory management.", [set("c8n-h", "heap allocation"), appear("c8n-1")]),
        R("A pointer that still holds the address of storage that has been freed, like p after dangle returned, is a **dangling reference**.", [set("c8n-d", "dangling reference")], "Frame gaya, pointer reh gaya: dangling."),
      ], { legacyStep: 6, source: `${L22} pp. 13–14` }),

    S("c08-name2", "name", "Name it: free list, first fit, fragmentation, garbage collector",
      st(heapRow({ 1: { text: "used 90" }, 2: { text: "free 60", tone: "muted" } })),
      [
        R("The heap's list of free holes is the **free list**. Taking the first hole that is big enough is **first fit**.", [mark("c8-h3", "c8-h5")]),
        R("Free memory broken into small scattered holes, so a big request fails even though the total is enough, is **fragmentation**. Software that finds blocks nothing points to and frees them is a **garbage collector**.", [unmark("c8-h3", "c8-h5"), mark("c8-h2")]),
      ], { legacyStep: 5, source: "Notes 09 Heap organisation" }),

    S("c08-watch", "watchout", "Watch out: a runaway recursion is not a dangling reference",
      st(box("c8x-1", "no base case: frames pile up forever", 500, 200, { w: 460, tone: "trap" }),
        box("c8x-2", "return &local: pointer into a removed frame", 500, 320, { w: 540, tone: "reason", hidden: true })),
      [
        R("Contest 2 Set A offered \"calling a recursive procedure without a base case\" as a cause of a dangling reference. That bug is different: !!frames pile up until the stack runs out of room!!.", [mark("c8x-1")]),
        R("A dangling reference needs a pointer to storage that was freed. The textbook case is ++returning the address of a local++, whose frame is removed on return.", [unmark("c8x-1"), appear("c8x-2")]),
      ], { legacyStep: 29, source: `${C2A} Q10 options (p. 4)` }),

    S("c08-check", "check", "Check: Contest 2 Set B, Section C row B",
      st(text("c8c-1", "A returning function leaves a pointer", 500, 220, { w: 480 }),
        text("c8c-2", "to its expired local variable.", 500, 270, { w: 480 })),
      [R("Match the observed problem with the best engineering response.")],
      {
        legacyStep: 29,
        check: {
          prompt: "Best response to \"a returning function leaves a pointer to its expired local variable\"?",
          options: [
            "Avoid returning a pointer to automatic storage; return a value or use long-lived storage",
            "Record unresolved jump sites and patch their target labels later",
            "Build a DAG, reusing identical nodes instead of making new ones",
            "Promote the integer to floating point before the mixed operation",
          ],
          answer: 0,
          why: "The local lives in the function's frame, which is removed at return, so the pointer dangles. Either hand back the value itself, or keep the data somewhere that outlives the call: the heap, or the static area. The other three responses fix different problems from other blocks.",
          wrong: {
            1: "That fixes jump targets that are not yet known while generating code.",
            2: "That removes repeated subexpressions in intermediate code. It has nothing to do with frames.",
            3: "That is type widening for mixed int and float arithmetic.",
          },
        },
      }),

    S("c08-exam", "exam", "Exam line: the cause and the fix",
      st(box("c8e-1", "cause: pointer into a removed frame", 500, 200, { w: 460 }), box("c8e-2", "fix: return the value, or use the heap", 500, 300, { w: 480 })),
      [
        R("[[A dangling reference is caused by returning a pointer to a local whose activation record is removed at exit; fix it by returning a value or using heap or static storage.]]", [mark("c8e-1")]),
        R("Contest 2 Set A Q10 asked the cause (one mark), and Set B's match-the-column asked the fix (one mark). Heap allocation may come as \"most flexible, most inefficient\".", [unmark("c8e-1")]),
      ], { legacyStep: 29, source: `${C2A} Q10; ${C2B} Section C row B; ${L22} p. 14` }),
  ]);

// =====================================================================
// C9 · Machine instructions: format and addressing modes
// =====================================================================
const bitRow = (p, bits, names, y, shown = true) => {
  let x = 106;
  const els = [];
  bits.forEach((b, i) => {
    const w = b * 24;
    els.push(box(`${p}-b${i}`, String(b), x + w / 2, y, { w, ...(shown ? {} : H) }));
    els.push(label(`${p}-n${i}`, names[i], x + w / 2, y + 48, { w: Math.max(w, 60), ...(shown ? {} : H) }));
    x += w + 4;
  });
  return els;
};
const MODES = [["ADDI R1, R1, 5", "5"], ["ADD R1, R2, R3", "R2"], ["LD R1, y", "y"], ["LD R1, -4(fp)", "-4(fp)"]];

C("c09", "Machine instructions: format and addressing modes",
  "An instruction is an opcode plus operand fields; each operand is immediate, in a register, or in memory (direct or base + offset).",
  [
    S("c09-why", "why", "The processor does not run TAC",
      st(code("c9w-t", "s = a + b", 250, 200), code("c9w-m", "ADD R1, R2, R3", 700, 200, { hidden: true }),
        text("c9w-b", "00000000010000110000100000100000", 700, 300, { w: 420, tone: "muted", hidden: true })),
      [
        R("Three-address code is still the compiler's own notation. The processor runs machine instructions, and each one is really a row of 0s and 1s.", [appear("c9w-m", "c9w-b"), arrow("c9w-t", "c9w-m")]),
        R("Before we translate TAC, we need to read one instruction: ++what its parts mean and where it finds its inputs++. The course writes instructions in a readable MIPS-like style.", [mark("c9w-m")]),
      ], { legacyStep: 30, source: `${L26} §1` }),

    S("c09-build1", "build", "Split an instruction into fields",
      st(code("c9-ins", "ADD R1, R2, R3", 500, 60),
        chip("c9-f0", "ADD", 230, 150, H), chip("c9-f1", "R1", 420, 150, H), chip("c9-f2", "R2", 580, 150, H), chip("c9-f3", "R3", 740, 150, H),
        label("c9-l0", "what to do", 230, 200, H), label("c9-l1", "result goes here", 420, 200, H), label("c9-l2", "input 1", 580, 200, H), label("c9-l3", "input 2", 740, 200, H),
        bitRow("c9r", [6, 5, 5, 5, 5, 6], ["what", "in 1", "in 2", "out", "shift", "kind"], 300, false),
        bitRow("c9i", [6, 5, 5, 16], ["what", "reg", "reg", "constant"], 430, false)),
      [
        R("`ADD R1, R2, R3` means R1 = R2 + R3. Its parts: what to do, where the result goes, then the two inputs.", [appear("c9-f0", "c9-f1", "c9-f2", "c9-f3", "c9-l0", "c9-l1", "c9-l2", "c9-l3")]),
        R("Inside, it is 32 bits cut into fields of 6, 5, 5, 5, 5 and 6 bits. Your teacher calls this layout R. Inside, the result field comes third.", [appear("c9r-b0", "c9r-n0", "c9r-b1", "c9r-n1", "c9r-b2", "c9r-n2", "c9r-b3", "c9r-n3", "c9r-b4", "c9r-n4", "c9r-b5", "c9r-n5")]),
        R("`ADDI R1, R1, 5` carries the number 5, so layout I has a 16-bit field for it. Layout J holds a jump target.", [appear("c9i-b0", "c9i-n0", "c9i-b1", "c9i-n1", "c9i-b2", "c9i-n2", "c9i-b3", "c9i-n3")]),
        R("A 5-bit field names at most 2⁵ = 32 registers. ++A 16-bit constant only reaches −32768 to 32767.++", [mark("c9r-b1", "c9i-b3")]),
      ], { legacyStep: 31, source: `${L26} §1 (formats R, I, J)` }),

    S("c09-build2", "build", "Where does each input sit?",
      st(MODES.map(([ins], i) => code(`c9-m${i}`, ins, 220, 100 + i * 100, { w: 290 })),
        chip("c9-o0", "5", 460, 100, H), chip("c9-o1", "R2", 460, 200, H), chip("c9-o2", "y", 460, 300, H), chip("c9-o3", "-4(fp)", 460, 400, H),
        label("c9-cpu", "processor", 720, 80), box("c9-R2", "R2 = 6", 720, 150, { w: 160 }),
        label("c9-mem", "memory", 720, 280), box("c9-y", "y = 7  (global)", 720, 340, { w: 260 }),
        box("c9-fp", "4 bytes below fp: a local", 720, 430, { w: 330 }),
        text("c9-in", "inside the instruction", 720, 520, { w: 300, tone: "reason", hidden: true })),
      [
        R("In `ADDI R1, R1, 5`, the 5 sits inside the instruction itself. Nothing needs to be fetched.", [appear("c9-o0", "c9-in"), mark("c9-o0")]),
        R("In `ADD R1, R2, R3`, each input is in a register, inside the processor: just as fast.", [unmark("c9-o0"), appear("c9-o1"), arrow("c9-o1", "c9-R2")]),
        R("`LD` means load: copy from memory into a register. In `LD R1, y`, the global y has one fixed address, written in the instruction.", [appear("c9-o2"), arrow("c9-o2", "c9-y")]),
        R("In `LD R1, -4(fp)`, fp is a register holding the current frame's address, and ==-4(fp) means 4 bytes below it==: a local. Memory is slower than registers.", [appear("c9-o3"), arrow("c9-o3", "c9-fp")]),
      ], { legacyStep: 32, source: `${L26} §2 (addressing modes)` }),

    S("c09-name1", "name", "Name it: opcode, operand, instruction format",
      st(code("c9-ins", "ADD R1, R2, R3", 500, 60),
        chip("c9-f0", "ADD", 230, 150), chip("c9-f1", "R1", 420, 150), chip("c9-f2", "R2", 580, 150), chip("c9-f3", "R3", 740, 150),
        label("c9-l0", "what to do", 230, 200), label("c9-l1", "result goes here", 420, 200), label("c9-l2", "input 1", 580, 200), label("c9-l3", "input 2", 740, 200),
        bitRow("c9r", [6, 5, 5, 5, 5, 6], ["what", "in 1", "in 2", "out", "shift", "kind"], 300)),
      [
        R("The field that says what to do is the **opcode**: ADD, LD, BEQ and so on. The fields that say what to do it to are the **operands**.", [set("c9-l0", "opcode"), set("c9-l1", "operand"), set("c9-l2", "operand"), set("c9-l3", "operand")]),
        R("How the 32 bits are cut is the **instruction format**: R for register arithmetic, I for a constant, a load, a store or a test-and-jump, J for a plain jump. ++The opcode decides how many operand fields follow.++", [mark("c9r-b0")], "Opcode = kya karna hai. Operand = kis par."),
      ], { legacyStep: 30, source: `${L26} §1` }),

    S("c09-name2", "name", "Name it: addressing modes",
      st(MODES.map(([ins], i) => code(`c9-m${i}`, ins, 220, 100 + i * 100, { w: 290 })),
        text("c9n-0", "constant inside", 650, 100, { w: 380 }), text("c9n-1", "in a register", 650, 200, { w: 380 }),
        text("c9n-2", "memory, fixed address", 650, 300, { w: 380 }), text("c9n-3", "memory, register + number", 650, 400, { w: 380 })),
      [
        R("Where an operand sits is its **addressing mode**. A constant inside the instruction is **immediate** mode. An operand in a register is register mode. Both are fast.", [set("c9n-0", "immediate"), set("c9n-1", "register")]),
        R("An operand in memory is memory mode, which is slower. A fixed address, as for a global, is direct. A register plus a number, as in -4(fp), is base + offset, used for locals.", [set("c9n-2", "memory: direct"), set("c9n-3", "memory: base + offset")]),
      ], { legacyStep: 32, source: `${L26} §2 table` }),

    S("c09-watch", "watchout", "Watch out: on RISC, only LD and ST touch memory",
      st(code("c9x-1", "add eax, [z]", 300, 200), label("c9x-l1", "x86: allowed", 300, 260),
        code("c9x-2", "ADD R1, R1, z", 700, 200, { tone: "trap" }), label("c9x-l2", "MIPS: not allowed", 700, 260),
        text("c9x-3", "LD R2, z  then  ADD R1, R1, R2", 700, 360, { w: 400, tone: "reason", hidden: true })),
      [
        R("On x86, an add can read one input straight from memory. On a RISC machine like MIPS, !!arithmetic takes only registers and constants!!.", [mark("c9x-2")]),
        R("So a memory value must first be loaded with `LD`, and a result goes back to memory with `ST`, store. ++This is why simple translations are full of loads and stores.++", [unmark("c9x-2"), appear("c9x-3")]),
      ], { legacyStep: 33, source: `${L26} §2 (RISC vs x86)` }),

    S("c09-check", "check", "Check: name the addressing mode",
      st(code("c9c", "LD R4, -8(fp)", 500, 250)),
      [R("One operand from a load instruction.")],
      {
        legacyStep: 34,
        check: {
          prompt: "What is the addressing mode of `-8(fp)` in `LD R4, -8(fp)`?",
          options: ["Immediate", "Register", "Memory, direct", "Memory, base + offset"],
          answer: 3,
          why: "-8(fp) means the memory word 8 bytes below the address held in the register fp. It is computed from a register plus a number, so it is base + offset. That is how a local in the current frame is reached.",
          wrong: {
            0: "Immediate means the value itself is in the instruction, like the 5 in ADDI. Here -8 only helps find an address.",
            1: "fp is a register, but the operand is the memory word near fp, not fp itself.",
            2: "Direct mode writes a fixed address, like a global y. Here the address depends on fp.",
          },
        },
      }),

    S("c09-exam", "exam", "Exam line: label every operand",
      st(MODES.map(([ins], i) => code(`c9-m${i}`, ins, 220, 100 + i * 100, { w: 290 })),
        text("c9e-0", "immediate", 650, 100, { w: 380 }), text("c9e-1", "register", 650, 200, { w: 380 }),
        text("c9e-2", "memory: direct", 650, 300, { w: 380 }), text("c9e-3", "memory: base + offset", 650, 400, { w: 380 })),
      [
        R("[[Name the mode of each operand and say which ones need a memory access: only the memory modes.]] Expect the 2⁵ = 32 registers fact too.", [mark("c9e-2", "c9e-3")]),
        R("Taught after Contest 2, so no past question yet. Likely as MCQs on mode names, or as the first part of a TAC-to-assembly question.", [unmark("c9e-2", "c9e-3")]),
      ], { legacyStep: 34, source: `${L26} §§1–2; notes 09 practice Q6` }),
  ]);

// =====================================================================
// C10 · TAC to assembly
// =====================================================================
const NAIVE = [
  ["1: x = 10", "LI R1, 10 · ST x, R1"], ["2: a = 1", "LI R1, 1 · ST a, R1"], ["3: b = 2", "LI R1, 2 · ST b, R1"], ["4: c = 3", "LI R1, 3 · ST c, R1"],
  ["5: s = a + b", "LD R1, a · LD R2, b · ADD R1, R1, R2 · ST s, R1"], ["6: t = s * c", "LD R1, s · LD R2, c · MUL R1, R1, R2 · ST t, R1"],
  ["7: r = t + x", "LD R1, t · LD R2, x · ADD R1, R1, R2 · ST r, R1"], ["8: return r", "LD R1, r"],
];
const LOOP = [["L1: if i >= n goto L2", "L1: BGE R1, R2, L2"], ["s = s + i", "ADD R3, R3, R1"], ["i = i + 1", "ADDI R1, R1, 1"], ["goto L1", "J L1"], ["L2:", "L2:"]];

C("c10", "TAC to assembly",
  "Map each TAC line: load operands, operate (ADDI for constants), store; branches keep labels, invert the loop test and jump back.",
  [
    S("c10-why", "why", "Each TAC line becomes a few instructions",
      st(code("c10w-t", "x = y + z", 200, 250),
        code("c10w-1", "LD R1, y", 680, 130, { hidden: true }), code("c10w-2", "LD R2, z", 680, 200, { hidden: true }),
        code("c10w-3", "ADD R1, R1, R2", 680, 270, { hidden: true }), code("c10w-4", "ST x, R1", 680, 340, { hidden: true })),
      [
        R("A TAC line works on named variables. But on a RISC machine, arithmetic takes only registers, and variables sit in memory.", [mark("c10w-t")]),
        R("So one TAC line turns into several instructions: ++bring the inputs into registers, do the operation, put the result back++. Let us watch that happen.", [unmark("c10w-t"), appear("c10w-1", "c10w-2", "c10w-3", "c10w-4")]),
      ], { legacyStep: 35, source: `${L26} §3` }),

    S("c10-build1", "build", "x = y + z, instruction by instruction",
      st(code("c10-t", "x = y + z", 500, 50),
        label("c10-ml", "memory", 180, 130), label("c10-my", "y", 110, 200), box("c10-y", "4", 200, 200, { w: 100 }),
        label("c10-mz", "z", 110, 280), box("c10-z", "6", 200, 280, { w: 100 }),
        label("c10-mx", "x", 110, 360), box("c10-x", "?", 200, 360, { w: 100 }),
        label("c10-rl", "registers", 840, 130), label("c10-l1", "R1", 760, 200), slot("c10-r1", "", 860, 200, { w: 120 }),
        label("c10-l2", "R2", 760, 280), slot("c10-r2", "", 860, 280, { w: 120 }),
        code("c10-i0", "LD R1, y", 500, 170, { w: 270, hidden: true }), code("c10-i1", "LD R2, z", 500, 240, { w: 270, hidden: true }),
        code("c10-i2", "ADD R1, R1, R2", 500, 310, { w: 270, hidden: true }), code("c10-i3", "ST x, R1", 500, 380, { w: 270, hidden: true }),
        text("c10-cnt", "4 instructions, 3 touch memory", 500, 500, { w: 400, tone: "reason", hidden: true })),
      [
        R("Say y = 4 and z = 6 in memory. `LD R1, y` copies y's 4 into register R1.", [appear("c10-i0"), copy("c10-y", "c10-r1", "c10-v1")]),
        R("`LD R2, z` copies z's 6 into R2.", [appear("c10-i1"), copy("c10-z", "c10-r2", "c10-v2")]),
        R("`ADD R1, R1, R2` adds the two registers and puts 10 in R1. The destination is written first.", [appear("c10-i2"), set("c10-v1", "10"), mark("c10-v1")]),
        R("`ST x, R1` stores R1's 10 into x in memory. `ST` names x first, ++though the value flows from R1 into x++.", [unmark("c10-v1"), appear("c10-i3"), copy("c10-v1", [200, 360], "c10-back"), set("c10-x", "10"), hide("c10-back")]),
        R("Four instructions, and three of them touch memory: two loads and a store.", [appear("c10-cnt")]),
      ], { legacyStep: 35, source: `${L26} §3 naive mapping table (values 4 and 6 are new)` }),

    S("c10-build2", "build", "Her f(), with every variable in memory",
      st(NAIVE.map(([t], i) => code(`c10-f${i}`, t, 170, 50 + i * 56, { w: 260 })),
        NAIVE.map(([, a], i) => text(`c10-g${i}`, a, 670, 50 + i * 56, { w: 600, hidden: true })),
        text("c10-cn", "instructions: 0", 300, 530, { w: 260 }), text("c10-cm", "memory accesses: 0", 700, 530, { w: 280 })),
      [
        R("Lecture 26's function `f` in TAC. Lines 1–4 store a constant: `LI` loads a number into a register, then `ST` stores it. Two instructions each.", [appear("c10-g0", "c10-g1", "c10-g2", "c10-g3"), set("c10-cn", "instructions: 8"), set("c10-cm", "memory accesses: 4")]),
        R("Line 5 needs the full pattern: load a, load b, add, store s. Four instructions, three of them memory accesses.", [appear("c10-g4"), mark("c10-g4"), set("c10-cn", "instructions: 12"), set("c10-cm", "memory accesses: 7")]),
        R("Lines 6 and 7 repeat the pattern. Line 6 ==loads s straight back== right after line 5 stored it.", [unmark("c10-g4"), appear("c10-g5", "c10-g6"), set("c10-cn", "instructions: 20"), set("c10-cm", "memory accesses: 13")]),
        R("Line 8 loads r so the answer leaves in R1. Total: 21 instructions, and 14 of them go to memory, which is slow.", [appear("c10-g7"), set("c10-cn", "instructions: 21"), set("c10-cm", "memory accesses: 14"), mark("c10-cn", "c10-cm")]),
      ], { legacyStep: 36, source: `${L26} running example and §3; notes 09 Example 5` }),

    S("c10-build3", "build", "Branches: her while loop",
      st(text("c10-src", "while (i < n) { s = s + i; i = i + 1; }", 500, 50, { w: 520 }),
        label("c10-hl", "TAC", 260, 110), label("c10-hr", "MIPS-like · i in R1, n in R2, s in R3", 740, 110),
        LOOP.map(([t], i) => code(`c10-lt${i}`, t, 260, 170 + i * 70, { w: 440 })),
        LOOP.map(([, a], i) => code(`c10-la${i}`, a, 740, 170 + i * 70, { w: 400, hidden: true }))),
      [
        R("The loop runs while i < n, so the TAC from block 07 tests the opposite, `i >= n`, to leave. `BGE` means branch if greater or equal: jump to L2 only when R1 ≥ R2.", [appear("c10-la0"), mark("c10-lt0")]),
        R("`s = s + i` is one `ADD`, because s and i already sit in registers here: no loads, no stores.", [unmark("c10-lt0"), appear("c10-la1")]),
        R("`i = i + 1` adds a constant, so it uses `ADDI` with the 1 inside the instruction.", [appear("c10-la2")]),
        R("`goto L1` becomes the plain jump `J L1`, and the label L2 stays a label. ++Labels in TAC stay labels in assembly.++", [appear("c10-la3", "c10-la4")]),
      ], { legacyStep: 37, source: `${L26} §4 (example: a while loop)` }),

    S("c10-name", "name", "Name it: naive mapping, instruction cost",
      st(text("c10n-1", "every variable in memory: 21 instructions, 14 memory", 500, 220, { w: 640 }),
        text("c10n-2", "values kept in registers: far fewer", 500, 300, { w: 640, hidden: true })),
      [
        R("Translating each TAC line on its own, with every variable kept in memory, is the **naive mapping**. It is simple and always correct, but slow.", [mark("c10n-1")]),
        R("We judge code by its **instruction cost**: count the instructions, and especially the memory accesses, since memory is far slower than registers. The next two concepts keep values in registers ++to cut that cost++.", [unmark("c10n-1"), appear("c10n-2")], "Kam instructions, kam memory trips."),
      ], { legacyStep: 36, source: `${L26} §3 ("Better mapping")` }),

    S("c10-watch", "watchout", "Watch out: two slips in assembly answers",
      st(code("c10x-1", "ST x, R1", 300, 180), label("c10x-l1", "R1 goes into x", 300, 240),
        code("c10x-2", "L1: BLT R1, R2, L2", 700, 180, { w: 380, tone: "trap", hidden: true }),
        code("c10x-3", "L1: BGE R1, R2, L2", 700, 300, { w: 380, tone: "reason", hidden: true })),
      [
        R("First: in `ST x, R1` the memory place comes first, but the value moves from R1 into x. Do not read it as \"x into R1\".", [mark("c10x-1")]),
        R("Second: copying the source test `i < n` into the branch !!jumps out of the loop exactly when it should stay!!. The test at the top must be inverted: `BGE`.", [unmark("c10x-1"), appear("c10x-2", "c10x-3")]),
      ], { legacyStep: 38, source: `${L26} §4; notes 09 Traps` }),

    S("c10-check", "check", "Check: translate one test",
      st(code("c10c", "if i > n goto L2", 500, 230), label("c10c-l", "i in R1, n in R2", 500, 300)),
      [R("Translate one TAC test into a MIPS-like branch.")],
      {
        legacyStep: 38,
        check: {
          prompt: "With i in R1 and n in R2, which instruction translates `if i > n goto L2`?",
          options: ["BGT R1, R2, L2", "BLE R1, R2, L2", "BLT R1, R2, L2", "BGT R2, R1, L2"],
          answer: 0,
          why: "The TAC already says when to jump: when i > n. Greater-than is BGT, and the registers go in the same order as the TAC, R1 for i and then R2 for n. Inverting the test is only for turning a source `while` into TAC, and this line is already TAC.",
          wrong: {
            1: "BLE jumps when i <= n, the opposite of this TAC line.",
            2: "BLT jumps when i < n, which is not the test here.",
            3: "BGT R2, R1 jumps when n > i: the registers are in the wrong order.",
          },
        },
      }),

    S("c10-exam", "exam", "Exam line: map TAC line by line",
      st(LOOP.map(([t], i) => code(`c10-lt${i}`, t, 260, 170 + i * 70, { w: 440 })),
        LOOP.map(([, a], i) => code(`c10-la${i}`, a, 740, 170 + i * 70, { w: 400 }))),
      [
        R("[[Arithmetic: load the operands, operate (ADDI for a constant), store the result. Branches: keep labels, goto becomes J, and a relational test becomes B-relop.]]", [mark("c10-la0")]),
        R("Not asked yet; taught after Contest 2. Expect \"translate this TAC to assembly\" with stated registers. Show one line of assembly per TAC line, in her LD, op, ST order.", [unmark("c10-la0")]),
      ], { legacyStep: 38, source: `${L26} §§3–4; notes 09 recipe C` }),
  ]);

// =====================================================================
// C11 · Liveness and the interference graph
// =====================================================================
// (live-out, live-in) of f(), computed bottom-up; verify_walk.mjs recomputes them.
const LIVE = [["{x}", "{ }"], ["{a, x}", "{x}"], ["{a, b, x}", "{a, x}"], ["{a, b, c, x}", "{a, b, x}"], ["{c, s, x}", "{a, b, c, x}"], ["{t, x}", "{c, s, x}"], ["{r}", "{t, x}"], ["{ }", "{r}"]];
const LY = (i) => 110 + i * 56;
const liveGrid = (filled, heads = ["needed after", "needed before"]) => [
  label("c11-h0", "line", 200, 55), label("c11-h1", heads[0], 560, 55, { w: 200 }), label("c11-h2", heads[1], 820, 55, { w: 200 }),
  ...TAC_F.map((t, i) => code(`c11-t${i}`, t, 200, LY(i), { w: 260 })),
  ...LIVE.flatMap(([o, n], i) => [
    text(`c11-o${i}`, filled.includes(i) ? o : "", 560, LY(i), { w: 200 }),
    text(`c11-n${i}`, filled.includes(i) ? n : "", 820, LY(i), { w: 200 }),
  ]),
];
const fillLive = (i) => [set(`c11-o${i}`, LIVE[i][0]), set(`c11-n${i}`, LIVE[i][1])];
// edges at each definition
const EDGES = [[], ["a–x"], ["b–a", "b–x"], ["c–a", "c–b", "c–x"], ["s–c", "s–x"], ["t–x"], []];
const ADJ = [["x", "a, b, c, s, t", 5], ["a", "b, c, x", 3], ["b", "a, c, x", 3], ["c", "a, b, s, x", 4], ["s", "c, x", 2], ["t", "x", 1], ["r", "none", 0]];
const EY = (i) => 90 + i * 64;
const edgeStage = (shownEdges = [], adjShown = false) => [
  ...TAC_F.slice(0, 7).map((t, i) => code(`c11-e${i}`, `${t.split(": ")[1]}`, 100, EY(i), { w: 180 })),
  ...LIVE.slice(0, 7).map(([o], i) => text(`c11-eo${i}`, `after ${o}`, 310, EY(i), { w: 220 })),
  ...EDGES.flatMap((es, i) => es.map((e, j) => chip(`c11-ed${i}${j}`, e, 480 + j * 92, EY(i), { w: 86, ...(shownEdges.includes(i) ? {} : H) }))),
  ...ADJ.map(([v, n, d], i) => text(`c11-adj${i}`, adjShown ? `${v} : ${n}  (${d})` : `${v} :`, 850, EY(i), { w: 264 })),
];

C("c11", "Liveness and the interference graph",
  "Liveness bottom-up: live-in = (live-out − def) ∪ uses; at each definition, join it to every other live-out variable.",
  [
    S("c11-why", "why", "Registers are few: which values can share one?",
      st(text("c11w-1", "21 instructions, 14 go to memory", 500, 160, { w: 460, tone: "trap" }),
        box("c11w-r1", "R1", 350, 300, { w: 120 }), box("c11w-r2", "R2", 500, 300, { w: 120 }), box("c11w-r3", "R3", 650, 300, { w: 120 }),
        text("c11w-2", "7 variables, 3 registers", 500, 400, { w: 400, hidden: true })),
      [
        R("The naive code for `f` made 14 slow memory trips. Keeping values in registers would remove most of them. But a processor has only a handful of registers.", [mark("c11w-1")]),
        R("`f` has seven variables. If we only have three registers, some variables must share. ++Two values can share one register only if they are never needed at the same moment.++ So first we find when each value is needed.", [unmark("c11w-1"), appear("c11w-2")]),
      ], { legacyStep: 39, source: `${L26} §5` }),

    S("c11-picture", "picture", "Picture books on a small desk",
      st(box("c11k-desk", "small desk: room for 3 books", 500, 140, { w: 400 }),
        text("c11k-1", "maths book: from Monday to its last use, Wednesday", 500, 260, { w: 600, hidden: true }),
        text("c11k-2", "after Wednesday, its spot is free", 500, 330, { w: 600, tone: "reason", hidden: true })),
      [
        R("Your desk has room for three books. You keep a book on it from the day you get it until the last day you will open it.", [appear("c11k-1")]),
        R("After that last use, the book can go back on the shelf, and ++its spot is free for another book++. Two books can share a spot if their time on the desk never overlaps.", [appear("c11k-2")], "Aakhri use ke baad jagah khaali."),
      ], { legacyStep: 39, source: "Analogy from the block 09 notes" }),

    S("c11-build1", "build", "Work upward: which values are still needed?",
      st(liveGrid([])),
      [
        R("We go from the bottom up. After `return r`, nothing is needed. Before it, r is needed, ==because this line reads r==.", fillLive(7)),
        R("Line 7, `r = t + x`. After it, {r} is needed. Before it: remove r, since this line makes r fresh, then add what it reads, t and x. That gives {t, x}.", fillLive(6)),
        R("Line 6, `t = s * c`: start from {t, x}, remove t, add s and c: {c, s, x}.", fillLive(5)),
        R("Line 5, `s = a + b`: remove s, add a and b: {a, b, c, x}.", fillLive(4)),
      ], { legacyStep: 40, source: `${L26} §5; notes 09 Example 7 step 1` }),

    S("c11-build2", "build", "Finish the table at the top",
      st(liveGrid([4, 5, 6, 7])),
      [
        R("Line 4, `c = 3`, reads nothing, so just remove c: {a, b, x}. Line 3, `b = 2`, removes b: {a, x}.", [fillLive(3), fillLive(2)]),
        R("Line 2 removes a, leaving {x}, and line 1 removes x, leaving nothing. ++Each row's \"after\" is the \"before\" of the row below it++: check that on the finished table before you go on.", [fillLive(1), fillLive(0)]),
      ], { legacyStep: 40, source: `${L26} §5; notes 09 Example 7 step 1` }),

    S("c11-build3", "build", "Join values that are needed together",
      st(edgeStage()),
      [
        R("Now the clashes. At each line that sets a value, join it to every other value still needed after that line. Line 1 sets x, and only x is needed after it: no join. Line 2 sets a with x still needed: join a–x.", [mark("c11-eo1"), appear("c11-ed10")]),
        R("Line 3 sets b while a and x are still needed: b–a and b–x.", [unmark("c11-eo1"), appear("c11-ed20", "c11-ed21")]),
        R("Line 4 sets c while a, b and x are needed: three joins. ==Right after line 4, four values are needed at once.==", [appear("c11-ed30", "c11-ed31", "c11-ed32"), mark("c11-eo3")]),
      ], { legacyStep: 41, source: `${L26} §6 (9 edges); notes 09 Example 7 step 2` }),

    S("c11-build4", "build", "The last joins, and each value's partners",
      st(edgeStage([0, 1, 2, 3])),
      [
        R("Line 5 sets s. After it only c and x are needed, since line 5 was the last use of a and b. So s–c and s–x.", [appear("c11-ed40", "c11-ed41"), mark("c11-eo4")]),
        R("Line 6 adds t–x, and line 7 adds nothing: 9 joins in all.", [unmark("c11-eo4"), appear("c11-ed50")]),
        R("Now list each value's partners and count them, in the table on the right. ++x is joined to five values++; r is joined to none.", ADJ.map(([v, n, d], i) => set(`c11-adj${i}`, `${v} : ${n}  (${d})`))),
      ], { legacyStep: 41, source: `${L26} §6 (9 edges); notes 09 Example 7 step 2` }),

    S("c11-name", "name", "Name it: live, live range, live-out, interference graph, degree",
      st(liveGrid([0, 1, 2, 3, 4, 5, 6, 7])),
      [
        R("A value that may still be read later is **live**. From where it is set to its last use is its **live range**: x lives over lines 1–7, a over 2–5.", [mark("c11-n7")]),
        R("\"Needed after\" is **live-out**; \"needed before\" is live-in. The rule: live-in = (live-out − what the line sets) ∪ what it reads, worked bottom-up.", [unmark("c11-n7"), set("c11-h1", "live-out"), set("c11-h2", "live-in")]),
        R("Values as dots, with a line for each clash, form the **interference graph**. A value's number of partners is its **degree**: x has degree 5.", [], "Live-out se live-in: def hatao, use jodo."),
      ], { legacyStep: 42, source: `${L26} §§5–6` }),

    S("c11-watch", "watchout", "Watch out: s is not joined to a or b",
      st(code("c11x-c", "5: s = a + b", 500, 120),
        text("c11x-1", "live-in {a, b, c, x}: s–a, s–b ✗", 500, 240, { w: 480, tone: "trap", hidden: true }),
        text("c11x-2", "live-out {c, s, x}: s–c, s–x ✓", 500, 320, { w: 480, tone: "reason", hidden: true })),
      [
        R("A common slip: joining s to a and b because they appear on the same line. That uses the !!live-in!! of line 5.", [appear("c11x-1")]),
        R("The rule uses live-out. Line 5 is the last use of a and b, so after it they are dead, and ++s can even reuse a's register++. Your teacher's slide stresses exactly this.", [appear("c11x-2")]),
      ], { legacyStep: 41, source: `${L26} §6 ("s is not joined to a or b")` }),

    S("c11-check", "check", "Check: live-out of one line",
      st(["1: p = 5", "2: q = p + 1", "3: r = p * 2", "4: s = q + r", "5: u = s - p", "6: return u"].map((l, i) => code(`c11c-${i}`, l, 500, 90 + i * 70, { w: 280 }))),
      [R("A fresh block. Work bottom-up on paper.")],
      {
        legacyStep: 43,
        check: {
          prompt: "Which values are live-out of line 3, `r = p * 2`?",
          options: ["{p, q}", "{p, q, r}", "{q, r}", "{p, r, s}"],
          answer: 1,
          why: "Bottom-up: line 6 needs u. Line 5 makes u and reads s and p, so before it {s, p}. Line 4 makes s and reads q and r, so before it {p, q, r}. That set is the live-out of line 3. p is still needed by line 5, which is easy to forget.",
          wrong: {
            0: "That is the live-in of line 3. r is set on line 3 and read on line 4, so it is live after line 3.",
            2: "p is read again on line 5 (`u = s - p`), so it is still live after line 3.",
            3: "s is only set on line 4, so it cannot be needed before line 4 runs.",
          },
        },
      }),

    S("c11-exam", "exam", "Exam line: table, edges, adjacency list",
      st(edgeStage([0, 1, 2, 3, 4, 5, 6], true)),
      [
        R("[[Show the liveness table bottom-up, the edges added at each definition, and the adjacency list with degrees.]] Your teacher marks the working, not just the final graph.", [mark("c11-adj0")]),
        R("Taught after Contest 2. A likely puzzle: \"how many edges in the interference graph?\" For `f` the answer is 9, with x, a, b and c all joined to each other.", [unmark("c11-adj0")]),
      ], { legacyStep: 43, source: `${L26} §6; notes 09 recipe D` }),
  ]);

// =====================================================================
// C12 · Colouring, spilling and the final code
// =====================================================================
const adjRows = (o = {}) => ADJ.map(([v, n, d], i) => text(`c12-adj${i}`, `${v} : ${n}  (${d})`, 780, 90 + i * 60, { w: 300, ...(o[i] || {}) }));
const SPILL_TAC = ["1: x1 = 10", "1a: ST -4(fp), x1", "2: a = 1", "3: b = 2", "4: c = 3", "5: s = a + b", "6: t = s * c", "7a: x2 = LD -4(fp)", "7: r = t + x2", "8: return r"];
const COLOURS = [["x1", "R1"], ["a", "R1"], ["b", "R2"], ["c", "R3"], ["s", "R1"], ["t", "R1"], ["x2", "R2"], ["r", "R1"]];
const FINAL = [
  ["LI R1, 10", { R1: "R1: x = 10" }], ["ST -4(fp), R1", { M: "-4(fp): x = 10" }],
  ["LI R1, 1", { R1: "R1: a = 1" }], ["LI R2, 2", { R2: "R2: b = 2" }], ["LI R3, 3", { R3: "R3: c = 3" }],
  ["ADD R1, R1, R2", { R1: "R1: s = 3" }], ["MUL R1, R1, R3", { R1: "R1: t = 9" }],
  ["LD R2, -4(fp)", { R2: "R2: x = 10" }], ["ADD R1, R1, R2", { R1: "R1: r = 19" }],
];
const emit = (idx) => idx.flatMap((i) => [appear(`c12-i${i}`), ...Object.entries(FINAL[i][1]).map(([k, v]) => set(`c12-${k}`, v))]);

C("c12", "Colouring, spilling and the final code",
  "Colour the interference graph with k registers; if it cannot be done, spill the cheapest, most helpful value and recolour.",
  [
    S("c12-why", "why", "Give each value a register, without clashes",
      st(adjRows(), box("c12w-r1", "R1", 200, 200, { w: 120 }), box("c12w-r2", "R2", 340, 200, { w: 120 }), box("c12w-r3", "R3", 480, 200, { w: 120 }),
        text("c12w-t", "joined values need different registers", 340, 320, { w: 460, hidden: true })),
      [
        R("Say the machine gives us three registers for `f`: R1, R2 and R3. Every value needs one while it is live.", [mark("c12w-r1", "c12w-r2", "c12w-r3")]),
        R("The table on the right lists the clashes. ++Two joined values are needed at the same moment, so they must get different registers.++ Values that are not joined may share. Can three registers be enough?", [unmark("c12w-r1", "c12w-r2", "c12w-r3"), appear("c12w-t")]),
      ], { legacyStep: 44, source: `${L26} §7` }),

    S("c12-build1", "build", "Three is not enough: find the stuck point",
      st(adjRows(), text("c12-four", "after line 4: x, a, b, c all live", 280, 120, { w: 520, tone: "look", hidden: true }),
        text("c12-need", "4 values joined to each other → 4 registers", 280, 180, { w: 520, hidden: true }),
        text("c12-rule", "remove any value with fewer than 3 partners", 280, 300, { w: 520, hidden: true }),
        text("c12-stuck", "x, a, b, c: 3 partners each → stuck", 280, 420, { w: 520, tone: "trap", hidden: true })),
      [
        R("After line 4, x, a, b and c are all live and all joined. ==Four values that all clash need four registers==, so three is not enough.", [appear("c12-four", "c12-need"), mark("c12-adj0", "c12-adj1", "c12-adj2", "c12-adj3")]),
        R("A quick test: a value with under 3 partners can always get a register later, so set it aside.", [unmark("c12-adj0", "c12-adj1", "c12-adj2", "c12-adj3"), appear("c12-rule")]),
        R("r has 0 partners, t has 1 and s has 2: set each aside. x drops to 3 partners, and so does c.", [dim("c12-adj6"), dim("c12-adj5"), set("c12-adj0", "x : a, b, c, s  (4)"), dim("c12-adj4"), set("c12-adj0", "x : a, b, c  (3)"), set("c12-adj3", "c : a, b, x  (3)")]),
        R("Now x, a, b and c each have 3 partners. ++The test is stuck: one value must leave the registers.++", [appear("c12-stuck")]),
      ], { legacyStep: 44, source: `${L26} §7; notes 09 Example 7 steps 3–4` }),

    S("c12-build2", "build", "Keep x in memory",
      st(SPILL_TAC.map((l, i) => code(`c12-s${i}`, l, 300, 40 + i * 54, { w: 340, ...([1, 7].includes(i) ? H : {}), ...(l.startsWith("1:") ? { text: "1: x = 10" } : l.startsWith("7:") ? { text: "7: r = t + x" } : {}) })),
        text("c12-why2", "x: lines 1 to 7, 5 partners", 760, 150, { w: 340, tone: "reason", hidden: true })),
      [
        R("Which value should leave? x, a, b and c are each set once and read once. But x lives longest, lines 1 to 7, and has the most partners, 5. ==Moving x out frees the most.==", [appear("c12-why2"), mark("c12-s0", "c12-s8")]),
        R("So x stays in memory: store it right after line 1, and load it back just before line 7. Its two short pieces, x1 and x2, each live for one line only.", [unmark("c12-s0", "c12-s8"), set("c12-s0", "1: x1 = 10"), appear("c12-s1", "c12-s7"), set("c12-s8", "7: r = t + x2")]),
      ], { legacyStep: 45, source: `${L26} §8; notes 09 Example 7 steps 5–6 (new example work on her fragment)` }),

    S("c12-build3", "build", "Hand out registers, lowest free first",
      st(SPILL_TAC.map((l, i) => code(`c12-s${i}`, l, 200, 40 + i * 54, { w: 340 })),
        COLOURS.map(([v], i) => text(`c12-c${i}`, `${v} →`, 760, 80 + i * 56, { w: 200 }))),
      [
        R("Now hand out registers in program order, always the lowest free one. x1 gets R1. a can reuse R1, since x1 is already dead. b clashes with a: R2. c clashes with a and b: R3.", COLOURS.slice(0, 4).map(([v, r], i) => set(`c12-c${i}`, `${v} → ${r}`))),
        R("s clashes only with c, and a died at line 5, so s reuses R1. t gets R1, x2 gets R2, r gets R1. ++Every joined pair now has different registers.++", COLOURS.slice(4).map(([v, r], i) => set(`c12-c${i + 4}`, `${v} → ${r}`))),
      ], { legacyStep: 46, source: `${L26} §8; notes 09 Example 7 step 7` }),

    S("c12-build4", "build", "Emit the final code, watching each register",
      st(FINAL.map(([ins], i) => code(`c12-i${i}`, ins, 220, 60 + i * 56, { w: 300, hidden: true })),
        label("c12-pl", "what each register holds", 760, 90),
        box("c12-R1", "R1: empty", 760, 150, { w: 260 }), box("c12-R2", "R2: empty", 760, 230, { w: 260 }), box("c12-R3", "R3: empty", 760, 310, { w: 260 }),
        label("c12-ml", "memory", 760, 390), box("c12-M", "-4(fp): empty", 760, 450, { w: 260 }),
        text("c12-cost", "9 instructions, 2 touch memory", 760, 540, { w: 380, tone: "reason", hidden: true })),
      [
        R("`LI R1, 10` puts x in R1. `ST -4(fp), R1` stores it in the frame, freeing R1.", emit([0, 1])),
        R("a, b and c go into R1, R2 and R3.", emit([2, 3, 4])),
        R("`ADD R1, R1, R2` makes s = 3 in R1, replacing a, which is no longer needed.", emit([5])),
        R("`MUL R1, R1, R3` makes t = 9 in R1.", emit([6])),
        R("`LD R2, -4(fp)` brings x back into R2, since b is dead.", emit([7])),
        R("`ADD R1, R1, R2` gives r = 9 + 10 = 19. ==Nine instructions, and only two touch memory==, against 21 and 14 before.", [...emit([8]), appear("c12-cost")]),
      ], { legacyStep: 47, source: `${L26} §§7–8; notes 09 Example 7 step 8` }),

    S("c12-name", "name", "Name it: graph colouring, k-colourable, spill",
      st(adjRows(), box("c12n-c", "one register per value", 260, 200, { w: 300 }), box("c12n-s", "kept in memory", 260, 320, { w: 300 })),
      [
        R("Handing out registers so that no two joined values share one is **graph colouring**: think of each register as a colour. A graph that can be coloured with k colours is **k-colourable**.", [set("c12n-c", "registers = colours"), mark("c12n-c")]),
        R("Deciding k-colourability is NP-complete for k ≥ 3: no fast exact method is known. ++So compilers use the set-aside trick you saw, a heuristic.++ Keeping a value in memory instead of a register is a **spill**.", [unmark("c12n-c"), set("c12n-s", "spill")], "Register = colour. Colour kam pade toh spill."),
      ], { legacyStep: 44, source: `${L26} §§7–8` }),

    S("c12-watch", "watchout", "Watch out: look for the crowded moment first",
      st(text("c12x-1", "\"3 registers are enough\"", 500, 160, { w: 400, tone: "trap" }),
        text("c12x-2", "after line 4: x, a, b, c live together", 500, 260, { w: 460, hidden: true }),
        text("c12x-3", "so at least 4", 500, 330, { w: 400, tone: "reason", hidden: true })),
      [
        R("Do not claim a number of registers is enough just because most values have few partners. !!One crowded moment decides it.!!", [mark("c12x-1")]),
        R("Find the line where the most values are live at once. If m values are live together, they all clash with each other, so ++you need at least m registers++. For `f`, m = 4.", [unmark("c12x-1"), appear("c12x-2", "c12x-3")]),
      ], { legacyStep: 44, source: "Notes 09 Traps (4-clique check)" }),

    S("c12-check", "check", "Check: the fewest registers",
      st(["1: p = 5", "2: q = p + 1", "3: r = p * 2", "4: s = q + r", "5: u = s - p", "6: return u"].map((l, i) => code(`c12c-${i}`, l, 500, 90 + i * 70, { w: 280 }))),
      [R("The same fresh block as the last check.")],
      {
        legacyStep: 48,
        check: {
          prompt: "What is the smallest number of registers this block needs, with no spill?",
          options: ["2", "3", "4", "6"],
          answer: 1,
          why: "After line 3, p, q and r are all live, so they clash in a triangle and need 3 registers. No moment has 4 live values, and 3 is enough: p R1, q R2, r R3, then s R2 and u R1. Six would be one register per variable, far more than needed.",
          wrong: {
            0: "After line 3, p, q and r are live together, and three values that clash need three registers.",
            2: "No line has four values live at once. The largest set is {p, q, r}.",
            3: "Values whose lives do not overlap can share a register, so far fewer than six are needed.",
          },
        },
      }),

    S("c12-exam", "exam", "Exam line: from liveness to registers",
      st(COLOURS.map(([v, r], i) => text(`c12-c${i}`, `${v} → ${r}`, 760, 80 + i * 56, { w: 200 })),
        text("c12e-1", "liveness → edges → degrees", 300, 200, { w: 420 }), text("c12e-2", "set aside → spill → recolour", 300, 270, { w: 420 }),
        text("c12e-3", "check every joined pair", 300, 340, { w: 420 })),
      [
        R("[[Liveness table, edges and degrees; the most values live at once; set aside values with fewer than k partners; if stuck, spill and say why; recolour; check every edge.]]", [mark("c12e-3")]),
        R("Likely MCQs: k-colourability is NP-complete for k ≥ 3, so compilers use heuristics. Likely written: \"colour with 3 registers and say what to spill\" on a block like `f`.", [unmark("c12e-3")]),
      ], { legacyStep: 48, source: `${L26} §§7–8; notes 09 recipe D` }),
  ]);

// =====================================================================
// C13 · Bytecode for a stack machine
// =====================================================================
const SLOTS = [["x", "10"], ["a", "1"], ["b", "2"], ["c", "3"], ["s", "?"], ["t", "?"], ["r", "?"]];
const slotRow = () => SLOTS.flatMap(([v, n], i) => [
  label(`c13-sl${i}`, `slot ${i}`, 110 + i * 130, 60, { w: 80 }),
  box(`c13-v${i}`, `${v} = ${n}`, 110 + i * 130, 110, { w: 110 }),
]);
const LOOP_BC = ["0  LOAD i", "1  LOAD n", "2  LT", "3  JZ __", "4  LOAD s", "5  LOAD i", "6  ADD", "7  STORE s", "8  LOAD i", "9  PUSH 1", "10  ADD", "11  STORE i", "12  JMP 0", "13  (L2)"];

C("c13", "Bytecode for a stack machine",
  "Bytecode: push operands, apply the operator, STORE the result; JZ for if-false; backpatch forward jumps.",
  [
    S("c13-why", "why", "A target with no register limit",
      st(code("c13w-t", "s = a + b", 200, 250),
        box("c13w-a", "real processor: few registers", 680, 180, { w: 380 }),
        box("c13w-b", "pretend machine: a stack", 680, 320, { w: 380, hidden: true })),
      [
        R("Handing out registers was a lot of work, and the result only runs on one kind of processor.", [mark("c13w-a")]),
        R("Lecture 26's other target is a pretend machine, written as a program, that keeps all its working values on a stack. ++No registers to share, no colouring++, and the same code runs anywhere the pretend machine runs.", [unmark("c13w-a"), appear("c13w-b"), arrow("c13w-t", "c13w-b")]),
      ], { legacyStep: 49, source: `${L26} §9` }),

    S("c13-picture", "picture", "Picture a calculator that uses a stack",
      st(box("c13k-1", "type 3, press ENTER", 500, 150, { w: 320 }), box("c13k-2", "type 4", 500, 240, { w: 320, hidden: true }),
        box("c13k-3", "press +  →  7", 500, 330, { w: 320, hidden: true })),
      [
        R("Some calculators work without an equals key. You type 3 and press ENTER, and the 3 waits.", []),
        R("Then you type 4. Now two numbers wait, one on top of the other.", [appear("c13k-2")]),
        R("Pressing + takes the two waiting numbers, adds them, and leaves the answer 7 waiting. ++The operator always uses the numbers on top.++", [appear("c13k-3")], "Number pehle, operator baad mein."),
      ], { legacyStep: 49, source: "Analogy from the block 09 notes (RPN calculator)" }),

    S("c13-build1", "build", "3 + 4 on a stack",
      st(code("c13-p0", "PUSH 3", 180, 160, { w: 220 }), code("c13-p1", "PUSH 4", 180, 230, { w: 220 }), code("c13-p2", "ADD", 180, 300, { w: 220 }),
        label("c13-sk", "stack · top on the right", 620, 230), stackEl("c13-st", "", 620, 300, { w: 400 })),
      [
        R("`PUSH 3` puts 3 on the stack. The top is on the right, as in your parsing blocks.", [trace("c13-p0"), push("c13-st", "3")]),
        R("`PUSH 4` puts 4 on top of it.", [trace("c13-p1"), push("c13-st", "4")]),
        R("`ADD` takes the top two values off, adds them, and pushes the sum. ==The instruction names no inputs at all==: they are simply the top two values. 7 is left.", [trace("c13-p2"), pop("c13-st", 2), push("c13-st", "7")]),
      ], { legacyStep: 49, source: `${L26} §9 ("PUSH 3; PUSH 4; ADD leaves 7")` }),

    S("c13-build2", "build", "Her f() as stack code",
      st(slotRow(), code("c13-ln", "s = a + b   →   LOAD 1  LOAD 2  ADD  STORE 4", 500, 220, { w: 860 }),
        label("c13-sk", "stack", 160, 330), stackEl("c13-st", "", 520, 330, { w: 420 }),
        text("c13-ret", "RET returns 19", 500, 460, { w: 260, tone: "reason", hidden: true })),
      [
        R("Each variable gets a numbered slot: x is 0, a is 1, b is 2. Lines 1–4 filled them (`PUSH 10 STORE 0`, …). For `s = a + b`, `LOAD 1` and `LOAD 2` push a's 1 and b's 2.", [mark("c13-v1", "c13-v2"), push("c13-st", "1"), push("c13-st", "2")]),
        R("`ADD` leaves 3. `STORE 4` moves the 3 into slot 4, which is s.", [unmark("c13-v1", "c13-v2"), pop("c13-st", 2), push("c13-st", "3"), pop("c13-st"), set("c13-v4", "s = 3")]),
        R("`t = s * c` works the same way: 9 in slot 5.", [set("c13-ln", "t = s * c   →   LOAD 4  LOAD 3  MUL  STORE 5"), push("c13-st", "3"), push("c13-st", "3"), pop("c13-st", 2), push("c13-st", "9"), pop("c13-st"), set("c13-v5", "t = 9")]),
        R("`r = t + x` puts 19 in slot 6, and `return r` becomes `LOAD 6 RET`, handing back 19. ++Partial results wait on the stack, nameless.++", [set("c13-ln", "r = t + x   →   LOAD 5  LOAD 0  ADD  STORE 6"), push("c13-st", "9"), push("c13-st", "10"), pop("c13-st", 2), push("c13-st", "19"), pop("c13-st"), set("c13-v6", "r = 19"), appear("c13-ret")]),
      ], { legacyStep: 51, source: `${L26} §11 mapping rules; notes 09 Example 9 (slots are new example work)` }),

    S("c13-build3", "build", "Loops: jump to an address you do not know yet",
      st(LOOP_BC.map((l, i) => text(`c13-b${i}`, l, 200, 40 + i * 38, { w: 200, hidden: true })),
        text("c13-pl", "jumps to fix later: none", 680, 120, { w: 340, tone: "muted" }),
        text("c13-n1", "LT pushes 1 if i < n, else 0", 680, 200, { w: 340, hidden: true }),
        text("c13-n2", "JZ jumps if the top is 0", 680, 250, { w: 340, hidden: true }),
        text("c13-n3", "L2 is at 13: fill the hole", 680, 330, { w: 340, tone: "reason", hidden: true })),
      [
        R("The while loop, with numbered addresses. We now write names, like `LOAD i`, not slot numbers. The test pushes i and n; `LT` leaves 1 if i < n, else 0.", [appear("c13-b0", "c13-b1", "c13-b2", "c13-n1")]),
        R("`JZ` jumps when the top is 0, leaving the loop. But L2 is not written yet, so ==its address is unknown==. Leave a hole and note \"fix address 3\".", [appear("c13-b3", "c13-n2"), set("c13-pl", "jumps to fix later: 3"), mark("c13-b3")]),
        R("The body fills 4–11. `JMP 0` jumps back to the test, a known address.", [unmark("c13-b3"), appear("c13-b4", "c13-b5", "c13-b6", "c13-b7", "c13-b8", "c13-b9", "c13-b10", "c13-b11", "c13-b12")]),
        R("L2 arrives at address 13. Go back and fill the hole: `JZ 13`. ++Nothing else moves.++", [appear("c13-b13", "c13-n3"), set("c13-b3", "3  JZ 13"), set("c13-pl", "jumps to fix later: none"), mark("c13-b3")]),
      ], { legacyStep: 52, source: `${L26} §11 (labels to addresses); notes 09 Example 9 loop (new example)` }),

    S("c13-name", "name", "Name it: bytecode, virtual machine, operand stack, backpatching",
      st(box("c13n-1", "pretend machine", 280, 160, { w: 300 }), box("c13n-2", "its instructions", 280, 260, { w: 300 }),
        box("c13n-3", "the working stack", 280, 360, { w: 300 }), box("c13n-4", "fill the hole later", 280, 460, { w: 300 }),
        label("c13n-p", "parts: code array, PC, operand stack, local slots, constant pool", 600, 560, { w: 680, hidden: true })),
      [
        R("The pretend machine is a **virtual machine**, or VM, like Java's JVM. Its instructions are **bytecode**. The same bytecode runs on any computer that has the VM.", [set("c13n-1", "virtual machine"), set("c13n-2", "bytecode")]),
        R("Where values wait is the **operand stack**. Leaving a hole in a jump and filling it once the address is known is **backpatching**.", [set("c13n-3", "operand stack"), set("c13n-4", "backpatching")]),
        R("The VM also keeps a program counter, PC, holding the next instruction's number. The trade-off: ++no registers to hand out, but slower than real machine code++.", [appear("c13n-p"), mark("c13n-p")], "VM = nakli machine, stack pe chalti hai."),
      ], { legacyStep: 50, source: `${L26} §§9–11` }),

    S("c13-watch", "watchout", "Watch out: no GE, and the order for SUB",
      st(code("c13x-1", "GE", 250, 160, { tone: "trap" }), label("c13x-l1", "not in her set", 250, 220),
        code("c13x-2", "LT  then  JZ", 250, 320, { tone: "reason" }),
        code("c13x-3", "LOAD b  LOAD c  SUB", 700, 160, { tone: "reason", hidden: true }), label("c13x-l3", "b − c: b goes first", 700, 220, { hidden: true })),
      [
        R("Her instruction set has `LT, LE, EQ, NE`, but !!no `GE`!!. To leave a loop when i >= n, test i < n with `LT` and jump with `JZ` when it is false.", [mark("c13x-1")]),
        R("For subtraction, ++push the left operand first++. `SUB` takes the top value away from the one beneath it, so `b - c` is `LOAD b LOAD c SUB`.", [unmark("c13x-1"), appear("c13x-3", "c13x-l3")]),
      ], { legacyStep: 50, source: `${L26} §10 instruction set; notes 09 Traps` }),

    S("c13-check", "check", "Check: the stack after SUB",
      st(code("c13c-1", "y = a * (b - c)", 500, 150), label("c13c-2", "a = 2, b = 9, c = 4", 500, 210),
        code("c13c-3", "LOAD a  LOAD b  LOAD c  SUB  MUL  STORE y", 500, 300, { w: 760 })),
      [R("Run the bytecode in your head, writing the stack after each step.")],
      {
        legacyStep: 53,
        check: {
          prompt: "What is on the stack right after `SUB` runs? (Bottom first, top on the right.)",
          options: ["[2 5]", "[2 9 4]", "[10]", "[5 2]"],
          answer: 0,
          why: "LOAD a, LOAD b, LOAD c give [2 9 4]. SUB takes 4 and 9 off and pushes 9 − 4 = 5, so the stack is [2 5]. Then MUL leaves [10], and STORE y takes it into y.",
          wrong: {
            1: "That is the stack before SUB. SUB replaces the top two values with their difference.",
            2: "10 appears only after MUL, one step later.",
            3: "SUB pushes its result on top, and the 2 stays at the bottom.",
          },
        },
      }),

    S("c13-exam", "exam", "Exam line: bytecode with the stack column",
      st(text("c13e-1", "x = y + z  →  LOAD y  LOAD z  ADD  STORE x", 500, 160, { w: 640 }),
        text("c13e-2", "ifFalse x goto L  →  LOAD x  JZ L", 500, 230, { w: 640 }),
        text("c13e-3", "return x  →  LOAD x  RET", 500, 300, { w: 640 })),
      [
        R("[[Give each variable a slot, write push-operands, operator, STORE for each line, number the instructions, backpatch forward jumps, and show the stack after each instruction.]]", [mark("c13e-1")]),
        R("Not asked yet. Her mapping table is the likely source: TAC on the left, bytecode on the right. An MCQ may ask what a VM keeps (code array, PC, operand stack, slots).", [unmark("c13e-1")]),
      ], { legacyStep: 53, source: `${L26} §11; notes 09 recipe E` }),
  ]);

// =====================================================================
// C14 · Recap and exam cards
// =====================================================================
C("c14", "Recap and exam cards",
  "Runtime: areas, frames, links, parameter traces, dangling references. Code generation: TAC to assembly, liveness to colouring, bytecode.",
  [
    S("c14-recap1", "recap", "Recap: where values sit",
      st(box("c14-a1", "code · static · heap ↑ · stack ↓", 500, 90, { w: 560 }),
        box("c14-a2", "frame: 7 fields, return address inside", 500, 190, { w: 560 }),
        box("c14-a3", "active frames: unfinished calls + main", 500, 290, { w: 560 }),
        box("c14-a4", "control link: caller · access link: outer code", 500, 390, { w: 600 }),
        box("c14-a5", "caller: steps 1–4 · callee: steps 5–6", 500, 490, { w: 560 })),
      [
        R("Memory has four areas: code and static at the bottom, the heap growing up, and the run-time stack growing down. Every call gets an activation record with seven fields; the return address sits in its saved machine status.", [mark("c14-a1", "c14-a2")]),
        R("Count active frames by counting unfinished calls, main included. The control link follows the caller; the access link follows where the code is written. The calling sequence is split between caller and callee.", [unmark("c14-a1", "c14-a2"), mark("c14-a3", "c14-a4")]),
      ], { legacyStep: 54 }),

    S("c14-recap2", "recap", "Recap: parameters and the heap",
      st(box("c14-b1", "value: copy · reference: address", 500, 110, { w: 520 }),
        box("c14-b2", "copy-restore: back at return · name: text", 500, 210, { w: 520 }),
        box("c14-b3", "trace table: full row after every line", 500, 310, { w: 520 }),
        box("c14-b4", "dangling: pointer into a removed frame", 500, 410, { w: 520 })),
      [
        R("Call-by-value passes the r-value, so the caller never changes. Call-by-reference passes the l-value, so writes reach the caller at once. Copy-restore copies back at return; call-by-name pastes the text.", [mark("c14-b1")]),
        R("For a puzzle, label each formal, make one column per variable and copy, and write a full row after every line. A dangling reference points into a removed frame; the fix is a value, or the heap.", [unmark("c14-b1"), mark("c14-b3", "c14-b4")]),
      ], { legacyStep: 54 }),

    S("c14-recap3", "recap", "Recap: from TAC to machine code",
      st(box("c14-c1", "naive: load, operate, store · 21 / 14", 500, 90, { w: 560 }),
        box("c14-c2", "branches: invert the loop test, J back", 500, 190, { w: 560 }),
        box("c14-c3", "liveness bottom-up · join at each definition", 500, 290, { w: 560 }),
        box("c14-c4", "colour with k · stuck → spill · 9 / 2", 500, 390, { w: 560 }),
        box("c14-c5", "bytecode: push, operate, STORE · backpatch", 500, 490, { w: 560 })),
      [
        R("Naive mapping loads, operates and stores for every TAC line: 21 instructions for `f`, 14 touching memory. Branches keep labels, invert the loop test and jump back.", [mark("c14-c1", "c14-c2")]),
        R("Registers: liveness bottom-up, join each definition to its live-out, colour with k registers, spill if stuck: 9 instructions, 2 in memory. Bytecode pushes, operates and stores, and backpatches forward jumps.", [unmark("c14-c1", "c14-c2"), mark("c14-c3", "c14-c4", "c14-c5")]),
      ], { legacyStep: 54 }),

    S("c14-exam1", "exam", "Exam card: runtime questions",
      st(text("c14-e1", "A  frames: list calls, draw, count main", 500, 160, { w: 600 }),
        text("c14-e2", "B  parameters: copy or address, table, row per line", 500, 230, { w: 620 }),
        text("c14-e3", "MCQ: return address, environment, dangling", 500, 300, { w: 600 })),
      [
        R("[[Frames: list the calls, draw one frame per unfinished call with its values, count main. Parameters: label each formal, build the table, read the last row.]]", [mark("c14-e1", "c14-e2")]),
        R("Contest 2 asked runtime as one-mark MCQs (return address in the frame, the environment maps names, dangling references) and 2.5-mark blanks (count frames, trace parameters). Expect the same kinds on the end-sem.", [unmark("c14-e1", "c14-e2"), mark("c14-e3")]),
      ], { legacyStep: 54, source: `${C2A}, ${C2B}` }),

    S("c14-exam2", "exam", "Exam card: code generation questions",
      st(text("c14-f1", "C  TAC → assembly: LD, op, ST · B-relop · J", 500, 160, { w: 600 }),
        text("c14-f2", "D  liveness → edges → colour → spill → check", 500, 230, { w: 600 }),
        text("c14-f3", "E  bytecode: slots, push-op-STORE, stack column", 500, 300, { w: 600 })),
      [
        R("[[TAC to assembly line by line; register allocation with the liveness table, edges, degrees, colours and the spill reason; bytecode with slots and the stack after each instruction.]]", [mark("c14-f1", "c14-f2", "c14-f3")]),
        R("Code generation was taught after Contest 2, so its end-sem weight is unknown. Her running example `f` is the safest one to revise: you have now seen it in all three forms.", [unmark("c14-f1", "c14-f2", "c14-f3")]),
      ], { legacyStep: 54, source: `${L26}; notes 09 Exam recipe` }),
  ]);

// =====================================================================
// GLOSSARY
// =====================================================================
const glossary = {
  "code area": "The lowest area of a running program's memory: the compiled instructions. Also called the text segment.",
  "static area": "The memory area for globals and static variables: each has one fixed place, chosen before the program runs.",
  "heap": "The memory area for blocks asked for while the program runs (malloc, new), handed out and given back in any order. It grows up.",
  "run-time stack": "The memory area holding one frame per running call. A new frame goes on top; only the top one can come off. It grows down.",
  "activation record": "The block of storage made for one call of a function: return value, parameters, links, saved status, locals, temporaries. Also called a stack frame.",
  "caller": "The function that makes a call (main, in y = sq(4)).",
  "callee": "The function being called (sq, in y = sq(4)).",
  "register": "One of the processor's few, very fast storage boxes (R1, R2, …). Shared by every function.",
  "actual parameter": "A value or variable written in the call itself, such as 4 in sq(4) or &a in swap(&a, &b).",
  "control link": "The field of a frame that points to the caller's frame.",
  "access link": "The field of a frame that points to the frame holding the variables of the code it is written inside.",
  "saved machine status": "The frame field with the processor's state before the call: the return address and the saved registers.",
  "return address": "The place in the caller to continue from when the callee finishes. Saved in the callee's frame.",
  "static allocation": "Giving every name one fixed place before the run. No recursion, no run-time data, sizes known in advance.",
  "stack allocation": "Pushing a fresh frame for each call and popping it at return, so every call gets its own locals.",
  "SP": "The stack pointer: a register that points at the newest frame on the run-time stack.",
  "active frame": "The frame of a call that has started and not yet returned. main counts.",
  "calling sequence": "The code that sets up a callee's frame: caller puts arguments, return address and old top, moves the top, jumps; callee saves registers and sets up locals.",
  "return sequence": "The code that ends a call: write the return value, restore the stack top and registers, jump to the return address.",
  "caller-saved": "A register the caller must save before a call if it needs the value afterwards; the callee may overwrite it.",
  "callee-saved": "A register the callee must restore before returning if it used it.",
  "formal parameter": "A parameter name in the function's definition, such as x and y in swap(int *x, int *y).",
  "call-by-value": "Passing a copy of the value (the r-value). The caller's variable never changes.",
  "call-by-reference": "Passing the address (the l-value). Writes through it change the caller's variable at once.",
  "l-value": "A variable's location (address). The left side of an assignment needs one.",
  "r-value": "The value stored at a location.",
  "environment": "The map from a variable's name to its location (l-value). The state then maps the location to its value.",
  "copy-restore": "Pass a copy in; at return, copy the formal's final value back into the actual. Also copy-in copy-out or value-result.",
  "call-by-name": "Substitute the argument's text for the formal in the body; it is worked out again at every use (Algol).",
  "heap allocation": "Allocating and freeing storage at run time from the heap: the most flexible strategy and the most inefficient.",
  "dangling reference": "A pointer that still holds the address of storage that has been freed, such as a local of a function that has returned.",
  "free list": "The heap's list of free holes.",
  "first fit": "Give a request the first free hole that is big enough.",
  "fragmentation": "Free memory broken into small scattered holes, so a big request fails although the total free space is enough.",
  "garbage collector": "Runtime software that finds heap blocks nothing points to and frees them automatically (Java, Python).",
  "opcode": "The field of an instruction that says which operation to do: ADD, LD, BEQ, …",
  "operand": "A field of an instruction that says what to operate on: a register, a constant, a memory address or a jump target.",
  "instruction format": "How an instruction's bits are cut into fields. MIPS-like: R (6,5,5,5,5,6), I (6,5,5,16), J (6,26).",
  "addressing mode": "Where an operand is found: immediate (in the instruction), register, or memory (direct, base + offset).",
  "immediate": "Addressing mode where the operand is a constant inside the instruction, like the 5 in ADDI R1, R1, 5.",
  "naive mapping": "Translating each TAC line on its own, with every variable in memory: load operands, operate, store.",
  "instruction cost": "How expensive code is: the number of instructions, and especially the memory accesses.",
  "live": "A value is live at a point if it may still be read later, before it is overwritten.",
  "live range": "From where a value is set to its last use.",
  "live-out": "The values live just after a line. Live-in is those live just before: live-in = (live-out − def) ∪ uses.",
  "interference graph": "One node per value, and an edge between two values live at the same time, so they cannot share a register.",
  "degree": "The number of edges at a node of the interference graph.",
  "graph colouring": "Giving each node a colour (register) so that no two joined nodes share one.",
  "k-colourable": "Can be coloured with k colours. Deciding it is NP-complete for k ≥ 3, so compilers use heuristics.",
  "spill": "Keeping a value in memory instead of a register: store after it is set, load before each use.",
  "bytecode": "Instructions for a virtual machine rather than a real processor; portable.",
  "virtual machine": "A program that acts like a processor (JVM, CPython). Parts: code array, PC, operand stack, local slots, constant pool.",
  "operand stack": "The VM's stack where operands wait; each instruction pops its inputs and pushes its result.",
  "backpatching": "Emitting a jump with a hole for an unknown target, and filling it in once the target's address is known.",
};

const walk = {
  version: 2,
  title: "Runtime and code generation",
  glossary,
  concepts,
};

writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 1) + "\n");
const nScenes = concepts.reduce((n, c) => n + c.scenes.length, 0);
console.log(`walk.json: ${concepts.length} concepts, ${nScenes} scenes, ${Object.keys(glossary).length} glossary terms`);
