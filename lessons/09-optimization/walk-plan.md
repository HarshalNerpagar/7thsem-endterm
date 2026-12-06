# Block 10 walkthrough v2 plan: optimization, complexity and testing

Folder `lessons/09-optimization/` (topic `optimization`). This block has no
`blueprint.md`, so this plan does the blueprint's job too: what the exam
asks, where the learner starts, the concept order, and how each concept is
built on the stage. The Phase D cold-review fixes are listed at the end.

Sources used:

- `subjects/compiler-design/notes/10-optimization.md` (the block notes);
- the old `lesson.js` (48 steps, mapped through `legacyStep`);
- `sources/syllabus.md` lines 142–157;
- Lecture 24 (`sources/lectures/Lecture 24 - Limits of Compiler Optimization_Part1.pdf`
  and `Lecture 24 - Linked notes.png`);
- Lecture 25 (`sources/lectures/Lecture 25 - Undecidability and Limits of Compiler Optimization_Part2.pdf`);
- Lecture 23 (`Lecture 23 - Basic block and Flow Graphs.pdf`) and Lecture 19
  (`Lecture 19 - Lec25_ Intermediate Code Generation_Part1.pdf`, p. 7 DAG);
- The Compiler Notebook §5.11–§5.14 (`sources/references/The Compiler Notebook.html`);
- Contest 2 Sets A and B (`sources/assessments/`), via
  `subjects/compiler-design/notes/past-papers.md`;
- block 07 and block 09 notes, to avoid repeating basic blocks, the DAG and
  liveness in full.

## 1. What the exam asks

There is **no past question on optimization itself**. Contest 2 Sets A and B
(Nov 2026) came before Lectures 24–28. What the papers do show:

| Paper | Question | Marks | Link to this block |
| --- | --- | --- | --- |
| Contest 2 Set A, Section B Q4 | "x = (a + b) * (a + b) - (a + b). When constructing a DAG using mknode and mkleaf (where identical existing nodes are reused rather than duplicated), how many total nodes …?" Answer 5. | 2.5 | The DAG is the tool for common subexpression elimination (C7). |
| Contest 2 Set B, Section B Q2 | Same, for "(p - q) * (p - q) + (p - q) / r". Answer 7. | 2.5 | C7 |
| Contest 2 Set B, Section C, row C | "Identical subexpressions in an AST are re-evaluated redundantly …" → "Construct a DAG by checking for existing identical nodes". | 1 | C7 |
| Contest 2 Set A, Section A Q2 | "The Halting Problem asks whether: A. A program eventually halts on a given input …" | 1 | The undecidable layer of limits (C12). |
| Notebook §5.14 Q4 | "Why can no compiler remove all dead code perfectly?" → reachability is undecidable. | MCQ | C12 Check |
| Notebook §5.14 Q5 | "Replacing t = i * 4 inside a loop by t = t + 4 is called…" → strength reduction (on an induction variable). | MCQ | C8 Check |
| Notebook §5.14 Written Q3 | "Apply peephole optimisation" to the seven-line LD/ADD/ST/LD/goto/MUL/goto listing. | written | C9 build |

The instructor's formats are 1-mark MCQs, 2.5-mark one-blank puzzles, 1-mark
match-the-column rows and short written answers (`research/teacher-style.md`
§7 item 9 names "constant folding/propagation/DCE and the phase-ordering
example (L25 p. 6)" as likely). So the predicted questions, from the notes'
"How it is asked", are:

- **2.5-mark puzzle:** "After constant folding, propagation and dead-code
  elimination, what does this block return / how many lines remain?"
- **2.5-mark puzzle:** "Apply peephole optimization; how many instructions
  remain?"
- **MCQ:** `x * 8` → `x << 3` is strength reduction; P ⊆ NP; NP-complete
  examples; why no compiler removes all dead code; -O0 vs -O2 is
  differential testing; compilers are sound but incomplete.
- **Written:** optimize a block naming each step; three layers of limits;
  define P, NP, NP-complete, NP-hard with one example each.

Expected working: copy the block with line numbers, then a Pass | Change table
naming the optimization beside each change, then the final code, checked
against a hand run of the original (Notebook Exam kit E.1: "Write every
step").

## 2. The beginner's starting point

Knows, from blocks 07 and 09:

- three-address code (TAC): one operator per line, temporaries t1, t2 …;
- labels and jumps (`if i >= n goto L2`, `goto L1`), the inverted loop test;
- leaders, basic blocks and the flow graph (block 07, Lecture 23);
- the DAG of an expression and the node-count puzzle (block 07);
- liveness, bottom-up, `live-in = (live-out − def) ∪ use` (block 09);
- register allocation as graph colouring, and spilling (block 09);
- the halting problem and Rice's theorem (block 08).

Does not know:

- what "optimize" promises, or that a behaviour change is a bug;
- the names of any optimization;
- how to run one pass after another until nothing changes;
- peephole patterns on machine code;
- P, NP, NP-hard, heuristics;
- how compilers are tested.

## 3. Concepts in teaching order

| # | Concept | Needs |
| --- | --- | --- |
| C1 | Same result, less work: what optimization promises | TAC (b07) |
| C2 | Where the optimizer looks: blocks, flow graph, local vs global (recap) | leaders, blocks (b07) |
| C3 | One line at a time: constant folding, algebraic simplification, strength reduction | C1 |
| C4 | Pass values along: constant and copy propagation, the fold ⇄ propagate chain | C3 |
| C5 | Delete what never matters: unreachable code and useless assignments | C4 |
| C6 | How the optimizer knows: liveness and reaching definitions (data-flow) | C4, C5, C2 |
| C7 | Repeated work: common subexpressions and the DAG | C4 (copy propagation), C5, DAG (b07) |
| C8 | Loops: code motion and induction variables | C2 (loop), C3 (strength reduction) |
| C9 | Peephole optimization on machine code | C3, C5 |
| C10 | Phase ordering, and optimizing a whole block (the exam workout) | C3–C5 |
| C11 | P and NP: fast to solve, fast to check | none |
| C12 | NP-hard, heuristics, and the three limits | C11, Rice (b08), colouring (b09) |
| C13 | Testing the compiler | C1, C12 |
| C14 | Recap and the exam card | all |

What block 07 already taught (leaders, blocks, flow graph, DAG node counts)
is recapped in C2 and at the start of C7, each in one scene, then used.
Liveness from block 09 is recapped in C6 and extended with reaching
definitions.

### Running examples

- **LOOP** (new example), used in C2 and C8:
  `(1) i = 0 (2) s = 0 (3) L1: if i >= n goto L2 (4) x = y + z
  (5) t1 = 4 * i (6) t2 = x + t1 (7) s = s + t2 (8) i = i + 1 (9) goto L1
  (10) L2: return s`. Leaders 1, 3, 4, 10; blocks B1 = 1–2, B2 = 3,
  B3 = 4–9, B4 = 10; loop {B2, B3}.
- **CHAIN** (Notebook §5.11 worked example), C4–C5:
  `a = 5; b = a * 2; c = b + 0; d = c * 1; e = d - a; return e` → `return 5`.
- **DAG** (Lecture 19 p. 7), C7: `a = b * -c + b * -c`, tree TAC with five
  temporaries → DAG TAC `t1 = minus c; t2 = b * t1; t5 = t2 + t2; a = t5`.
- **PEEP** (Notebook §5.14 Written Q3), C9.
- **DEBUG** (Lecture 25 p. 6), C10: `int debug = 0; if (debug) log("x");`.
- **EX2** (notes Example 2, new example), C10:
  `n = 4 … return 96`.
- **Q1** (notes Practice Q1), C10 Check: `p = 3 … return 60`.

## 4. Each concept

### C1 Same result, less work

- **Core idea:** an optimizer rewrites code so it runs faster or takes less
  space, and the rewritten code must compute exactly the same result.
- **Analogies considered:** editing an essay (shorter, same meaning); a
  shortcut on a walk (same destination); a recipe with fewer steps.
  **Chosen:** the essay editor. It covers deleting, replacing and
  "don't change the meaning", and the notes use it.
- **Why:** the Notebook's real gcc output: `f(x)` with `a = 3 * 4`,
  `b = x * 8`, an unused `x * 100`. -O0 gives 15 instructions, -O2 gives 2.
- **Build:** a three-line block `a = 5; b = a * 2; return b`, run by hand
  (10). Rewrite as `return 10`, run it (10 ✓). A wrong rewrite,
  `return 5`, gives 5 ✗: a bug.
- **Name it:** optimization; machine-independent optimization (works on
  TAC); the pipeline position, before code generation. Peephole is named in
  C9; here it is shown only as "a final tidy on the machine code".
- **Watch out:** "faster" is not enough. A change that alters a printed or
  returned value is a bug.
- **Check:** which rewrite of `x = 2 + 3; return x` is allowed?
  (`return 5`.)
- **Exam line:** the definition with the word "same result", and the
  pipeline with both optimization stages.

### C2 Where the optimizer looks (recap)

- **Core idea:** a jump can land in the middle of the code, so the optimizer
  first cuts the code into straight runs. Inside a run, every line runs
  whenever the first one does.
- **Analogy:** a bus route split at every stop where other buses join or
  leave. Kept short, because this is a recap.
- **Build 1:** the LOOP listing. The three leader rules mark rows 1, 3
  (target of the goto), 10 (target of the if), 4 (after the if) and 10
  again (after the goto).
- **Build 2:** blocks B1–B4 appear on the right with arrows B1→B2, B2→B3,
  B2→B4, B3→B2. The B3→B2 arrow closes a loop.
- **Name it:** leader, basic block, flow graph (recap); local optimization
  (inside one block); global optimization (across the flow graph); loop.
- **Exam line:** the three leader rules (Notebook §5.14 Q2 asks which is
  not a leader).

### C3 One line at a time

- **Core idea:** some lines can be made cheaper by looking at that line
  alone.
- **Analogy:** a shopkeeper who keeps the total of a fixed bundle written on
  the box instead of adding it up for every customer. Considered also: a
  calculator done in advance; a times table you remember.
- **Build 1:** `x = 3 * 4` → `x = 12`; `y = x + 0` → `y = x`;
  `z = y * 1` → `z = y`; `w = z - z` → `w = 0`.
- **Build 2:** `a = x * 8` → `a = x << 3`, with the doubling shown
  5 → 10 → 20 → 40; `b = x * 2` → `b = x + x`.
- **Name it:** constant folding, algebraic simplification, strength
  reduction.
- **Watch out:** never fold `1 / 0`; `x / 4` → `x >> 2` only when x cannot
  be negative (−7 / 4 = −1 in C, but −7 >> 2 = −2).
- **Check:** `x * 16` becomes? (`x << 4`.)

### C4 Pass values along

- **Core idea:** if a name surely holds a known value at a line, write the
  value there instead of the name. Then folding can finish the job.
- **Analogy:** "the number I just told you" replaced by the number itself.
- **Build 1:** `a = 5; b = a * 2`: the 5 flies from line 1 into the `a` of
  line 2, then `5 * 2` folds to 10.
- **Build 2–3:** the Notebook chain. Pass 1 propagates a into lines 2 and 5,
  folds line 2, simplifies `+ 0` and `* 1`. Pass 2 propagates b, c, d, folds
  `10 - 5`, and the return becomes `return 5`.
- **Name it:** constant propagation, copy propagation.
- **Watch out:** a reassignment in between (`a = 5; a = a + 1; b = a * 2`):
  the 5 does not reach line 3.
- **Check:** `x = 7; y = x; z = y + 1` → what is z's line after propagating
  and folding? (`z = 8`.)

### C5 Dead code

- **Core idea:** two kinds of line can go: a line that can never run, and a
  line whose result nobody ever reads.
- **Analogy:** an essay paragraph after "The End" (never read), and a
  sentence that sets up a fact nobody uses.
- **Build 1:** the chain after C4: from the bottom up, `return 5` reads
  nothing, so e, d, c, b and a are never read. Each fades out in rose.
- **Build 2:** `goto L2` then an unlabelled `x = 1` (never runs);
  `if 0 goto L1` never jumps, so it goes, and then nothing reaches L1.
- **Name it:** dead code, unreachable code, useless assignment, dead-code
  elimination (DCE).
- **Watch out:** a line with a side effect (`print`, a call) stays even if
  its value is unused; a labelled line may be a jump target.
- **Check:** which of four lines is unreachable?

### C6 Liveness and reaching definitions

- **Core idea:** two facts drive C4 and C5. "Will this value still be
  read?" (liveness, worked bottom-up) and "which assignments can arrive
  here?" (reaching definitions, worked top-down).
- **Analogy:** a relay race: is anyone still waiting for this baton?
- **Build 1:** six-line block, live sets filled bottom-up with
  `live before = (live after − defined) ∪ used`. Line 3 `d = a + 1` has d
  not live after it, so it is useless.
- **Build 2:** the join: `a = 1; if c goto L1; a = 2; L1: b = a + 1`.
  Two paths bring two assignments of a, so `a` at L1 is not a constant.
  Propagating `a = 1` would return 2 instead of 3 when c is 0.
- **Name it:** data-flow analysis, live variable, reaching definition.
- **Check:** for `p = q + 1; q = 5; return p`, the live set before line 2.
  (`{p}`.)

### C7 Common subexpressions and the DAG

- **Core idea:** if the same operation on the same values was already
  computed, reuse the first answer.
- **Analogy:** two friends ask you the same sum; you say the answer again
  rather than recalculating.
- **Build 1:** Lecture 19's tree TAC for `a = b * -c + b * -c` (6 lines).
  Each line adds its node to a tree, so the duplicates show.
- **Build 2:** merging: leaf c into c, leaf b into b, then the second
  `minus c` into the first (labels "t1, t3"), then the second `b * t1`
  into the first ("t2, t4"). One merge opens the next.
- **Build 3:** rewrite: `t3 = t1`, `t4 = t2`, copy propagation gives
  `t5 = t2 + t2`, then t3 and t4 are dead. Four lines, as on the slide.
- **Name it:** common subexpression, common subexpression elimination
  (CSE), DAG (recap).
- **Watch out:** `t1 = 4 * i; i = i + 1; t3 = 4 * i` is not common.
- **Check:** node count of `(a + b) * (a + b)`. (4.)
- **Exam line:** the Contest 2 DAG-count puzzles.

### C8 Loops

- **Core idea:** a line in a loop runs once per trip, so moving work out of
  the loop, or making it cheaper, saves the most.
- **Analogy:** making tea for ten guests: you boil the kettle once, not once
  per cup. Considered also: counting stairs step by step instead of from
  the bottom each time (used for the induction variable).
- **Build 1:** LOOP. `x = y + z`: neither y nor z changes in rows 3–9, so the
  row slides up into a slot before L1.
- **Build 2:** `t1 = 4 * i`: i goes 0, 1, 2 so t1 goes 0, 4, 8. A new
  `t1 = 0` appears before the loop, `t1 = t1 + 4` appears after
  `i = i + 1`, and row 5 fades out.
- **Name it:** loop-invariant code motion, induction variable.
- **Watch out:** `t1 = 4 * i` is not invariant; it cannot move out.
- **Check:** Notebook §5.14 Q5.

### C9 Peephole

- **Core idea:** after code generation, slide a window of two or three
  instructions down the machine code and replace wasteful patterns.
- **Analogy:** a magnifying glass showing three lines at a time while you
  proofread.
- **Build 1–2:** the Notebook Q3 listing, window by window: delete
  `ADD R0, R0, #0`; then `LD`/`ST` are neighbours, so delete the `ST`;
  delete the second `LD`; delete the unlabelled `MUL` after `goto`; retarget
  `goto L1` to `goto L2`.
- **Name it:** peephole optimization, redundant instruction elimination,
  machine idiom.
- **Watch out:** never across a label.
- **Check:** notes Practice Q2: how many instructions remain? (3.)

### C10 Phase ordering and the whole block

- **Core idea:** each pass makes work for the others, so the order matters,
  and you repeat until nothing changes.
- **Why:** Lecture 25 p. 6, `int debug = 0; if (debug) log("x");`.
- **Build 1 (worked):** EX2, propagate n and debug, fold m.
- **Build 2 (faded):** "your turn" for k, t and the return, each revealed
  after a pause.
- **Build 3:** delete the unreachable branch and the useless assignments,
  leaving `return 96`.
- **Name it:** phase ordering, fixed point.
- **Check:** notes Practice Q1, typed answer `60` (the learner does it).

### C11 P and NP

- **Core idea:** P = solvable quickly; NP = a proposed answer can be checked
  quickly.
- **Analogies:** Sudoku (chosen, used by Lecture 24 and the Notebook);
  a lock: trying combinations vs checking one.
- **Build 1:** growth table on the table stage, row by row: n = 10, 20, 30,
  60 with n² and 2ⁿ.
- **Build 2:** a five-node graph. Finding a route that visits every node
  means trying orders; checking the given route s a b c t takes one pass.
- **Name it:** polynomial time, P, NP, certificate.
- **Watch out:** NP does not mean "not polynomial"; P ⊆ NP.
- **Check:** Sudoku belongs to which class by its quick check? (NP.)

### C12 NP-hard, heuristics, limits

- **Core idea:** some perfect-optimization jobs are NP-hard, and some exact
  questions are undecidable, so compilers use safe rules and rules of thumb.
- **Build 1:** the class table on the table stage (P, NP, NP-complete,
  NP-hard with examples).
- **Build 2:** the compiler tasks that are NP-hard; the suitcase heuristic.
- **Build 3:** three layers of limits: undecidable, intractable, missing
  run-time information.
- **Name it:** NP-hard, NP-complete, heuristic, sound but incomplete.
- **Watch out:** NP-hard is not always inside NP (halting).
- **Check:** Notebook §5.14 Q4.

### C13 Testing

- **Core idea:** proofs for every program are impossible, so compilers are
  tested hard: each phase alone, every old bug, two builds compared, random
  programs.
- **Build 1:** per-phase unit tests (lexer, parser, IR, optimizer).
- **Build 2:** differential testing: EX2 compiled two ways, 96 and 96 ✓;
  a buggy optimizer gives 2 against 3 on the C6 join, ✗.
- **Build 3:** regression suite and fuzzing (Csmith, C-Reduce).
- **Name it:** unit test, regression test, differential testing, fuzzing.
- **Check:** "an old bug came back after a change" → regression test.

### C14 Recap and exam card

Three screens: the optimization table, limits and testing, the exam recipe.

## 5. Where a "try it" widget earns its place

None of the engine's widgets (tokenizer, regex, dfa, grammar) shows TAC. So
this block has no Try-it scenes. **Wished for:** a TAC widget where the
learner types a block, presses "propagate", "fold" or "delete dead", and
sees the lines change, with a run button that compares the before and
after results on random inputs (the verifier's interpreter does this
already).

## 6. How the block ends

- **Fully worked:** C4–C5 take the Notebook chain to `return 5`, every pass
  named.
- **With blanks:** C10 builds EX2: the first passes are shown, then the
  learner predicts k, t and the return before each reveal.
- **Learner does it:** the C10 Check is Practice Q1, typed, with the full
  pass table in the feedback.
- Peephole gets the same arc: worked Notebook Q3 (C9 build), then a count
  question (C9 Check).
- The C14 exam card is the recipe: number the lines, propagate ⇄ fold until
  nothing changes, delete unreachable then useless lines, name each pass,
  check against a hand run.

## 7. Verification plan

`verify_walk.mjs` has a small TAC interpreter (assignments, `+ - * / << >>`,
`minus`, labels, `if … goto`, `goto`, `print`, `return`) and a tiny
register-machine simulator for the peephole listings. For every listing
scene it reads the row texts shown on the stage at the start and at the end
of the scene, runs both on several inputs, and requires the same result and
printed output. It also recomputes the leaders and blocks of LOOP, the DAG
merges and node counts, the liveness sets, the reaching definitions at L1,
the growth table, and every Check answer. The text lint follows block 01.

## 8. Phase D: cold self-review fixes

Cold read of `walk.json` alone, as a beginner who skipped the film. Verifier
findings and reading findings, all fixed in `build_walk.mjs`:

1. Ten stage labels and boxes were narrower than their text (c01-name,
   c06-picture, c06-build1, c07-build3, c08-name, c09-why, c10-why, c10-name,
   c12-check, c13-why/build2/build3, c14-recap2). Widened them, or shortened
   the liveness rule label to `before = after − set + read`.
2. c08-picture: cup 5 ran off the right edge. Moved the row of cups left.
   c08-build1: the empty "before the loop" slot overlapped rows (1)–(3).
   Row pitch changed from 50 to 52 with the top at 82.
3. c13-build3: the "new bug test" chip overlapped bug 3. Spread the chips.
4. c06-name showed "live: needed later" before **live variable** was named.
   Both definition boxes now appear with their own reveal.
5. Eleven exam scenes were under 40 words. Each gained one useful line,
   not filler: what folding needs, check against the hand run, which unused
   lines must stay, the direction of reaching definitions, the loop result
   unchanged, DCE last, NP is not "not polynomial", NP-complete vs NP-hard,
   and that testing never proves the absence of bugs.
6. Four scenes were over 90 words (c02-why, c06-build1, c07-build2,
   c11-build2). Trimmed wording; no step removed.
7. C11 went why → build → picture. The growth table (2ⁿ vs n²) became the
   Why scene itself, so the order is why → picture → build. 102 → 101 scenes.
8. c12-build1 used "SAT" with no meaning. Added "can some true/false choice
   make a given formula true?"
9. Checked every cross-block reference against the other walkthroughs:
   graph colouring, LD/ST and live ranges are in `08-runtime` (block 09);
   Rice and halting are in `07-turing` (block 08); leaders and the DAG are
   in block 07.
10. Kept as warnings only: five exam lines over 25 words. They are the exam
    model answers students copy, so they stay whole.

