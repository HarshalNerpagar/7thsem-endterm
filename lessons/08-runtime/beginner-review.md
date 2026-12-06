# Block 09 walkthrough: cold beginner and correctness review

Date: 2026-12-07. The reviewer first read only spec §2–§4 and `walk.json`, as a
student who knows TAC (block 07) and basic C, but has never studied run-time
environments or code generation. Each stage was played reveal by reveal from
a text dump of every element and move. Then the reviewer read the b01 and b04
reviews and checked the file against:

- `sources/syllabus.md`, lines 123–140;
- Lecture 22 (Run-Time Environments Part 2) and Lecture 26 (Code Generation Back End);
- Contest 2 Sets A and B;
- `subjects/compiler-design/notes/09-runtime-codegen.md`.

Fixes were made in `build_walk.mjs` only. `walk.json` was regenerated,
`verify_walk.mjs` passes, and `web: npm run check` passes.

## Verdict

The arc is sound and stays close to the instructor. Every concept runs why →
build → name → check → exam. No term is used before its Name-it scene, and every
check tests what was just built. A learner who finishes it can:

- write the seven activation-record fields in her order;
- draw and count frames for a recursive call (q(3) → q(2) → q(1), main counted);
- trace value/reference puzzles with a row-per-line table (revise, adjust, a fresh one);
- run liveness → interference edges → degrees → a stuck 3-colouring → spill → recolour → final code.

The main problems were a frame drawing that broke the field order just taught,
and no transfer practice for copy-restore and call-by-name on fresh code.
The rest were small gaps a beginner would notice.

## Independent re-derivations (by hand, then compared with the file)

All of the following match the file.

- **revise(&n, m)** with n = 9, m = 4 (Contest 2 Set A §B Q3):
  - `*x = *x + y` gives n = 13.
  - `y = y * 2` changes only the copy: y = 8, m = 4.
  - `*x = *x - y` gives n = 13 − 8 = 5.
  - Answer: **n = 5, m = 4**.
- **adjust(&p, &q)** with p = 4, q = 5 (Contest 2 Set B §B Q3):
  - p = 12.
  - q = 12 − 5 = 7, using the new p.
  - Answer: **p = 12, q = 7**. The stale-value slip gives −1, as c06-watch shows.
- **Fresh g(&u, v)**, u = 3, v = 5: b = 8, then u = 16; v stays 5. ✓
- **Call-by-name Init(j, A[j])** (Lecture 22 p. 20):
  - Each pass runs `A[j] = 0; j++`, with `A[j]` worked out again every time.
  - So A[0] … A[9] are all cleared, and j ends at 10. ✓
- **Copy-restore `unsafe`**: x = 1 → 2, a = 0, then the copy-back gives a = 2, so it prints 2 (slide p. 19). By reference it prints 0. ✓
- **Activation-record order** (Lecture 22 p. 3): return value, actual parameters, control link,
  access link, saved machine status, local data, temporaries. ✓ (c02-name2, c02-exam)
- **Calling sequence**: four caller bullets, then two callee bullets (p. 10), so the walkthrough's
  "steps 1–4 caller, 5–6 callee" is faithful. ✓
- **Recursion** (p. 5): main, p, q(3), q(2), q(1) gives 5 frames, and the returns are 1, 3, 6.
  Factorial f(4) from main gives 5 frames. ✓
- **Liveness for `f`**, live-out bottom-up:
  - line 8 {}, line 7 {r}, line 6 {t, x}, line 5 {c, s, x}
  - line 4 {a, b, c, x}, line 3 {a, b, x}, line 2 {a, x}, line 1 {x} ✓
- **Interference edges** (join each definition to its live-out):
  - a–x, b–a, b–x, c–a, c–b, c–x, s–c, s–x, t–x: **9 edges**, matching Lecture 26 §6.
  - Degrees: x 5, c 4, a 3, b 3, s 2, t 1, r 0. ✓
- **k = 3 colouring**:
  - {a, b, c, x} is a 4-clique, so it is not 3-colourable.
  - Simplify removes r, t and s, then gets stuck at four nodes of degree 3.
  - Spill x (longest range 1–7, highest degree 5).
  - Recolour with the lowest free register: x1 R1, a R1, b R2, c R3, s R1, t R1, x2 R2, r R1.
  - Every edge differs, including the new one, t–x2.
  - Final code: 9 instructions, 2 memory accesses, r = 19. ✓
- **Fresh liveness check**: the live-out of line 3 is {p, q, r}. The triangle needs 3 registers,
  and the colouring p R1, q R2, r R3, s R2, u R1 is valid. ✓
- **Naive counts** for `f`: 21 instructions, 14 memory accesses. Bytecode leaves 3, 9 and 19.
  The loop backpatches `JZ 13`. `[2 5]` after SUB. ✓
- **Marks**: Contest 2 §A is 1 × 10 (Q3, Q8, Q9, Set A Q10), and §B is 4 × 2.5 (frames and
  parameter traces). Set B §C row B → response 4. ✓

## Findings and status

Status: **fixed** = changed in the generator. **left** = kept, with the reason.

### Top problems

1. **c04-build1 drew beta's frame in a different order from the one just taught.**
   It put the return address *above* the control link, two scenes after
   c02-name2 taught "control link, access link, saved machine status (with the
   return address inside)". A learner copying the picture could write the fields
   out of order and lose the fields mark. **Fixed**:
   - The parts now run result, parameter, control link, return address, saved registers, locals.
   - Step 2 says the parts follow the seven-field order and that beta needs no access link.
   - The return-sequence highlight now marks the return-address box.
2. **No fresh-code practice for copy-restore and call-by-name.** Both appeared
   only in the teacher's own examples. The one check reused `unsafe`. A
   learner could not tell that one program gives different outputs under the
   four methods, or that call-by-name equals reference for a plain variable.
   **Fixed**: a new **c07-watch** scene, "one program, four different answers",
   uses `f(x) { x = x + 1; a = a * 10; }` with a = 1. The results are value 10,
   reference 20, copy-restore 2 and name 20, each traced by hand above.
   It ends with the rule that name differs from reference only when the argument
   has a changing part, like `A[j]`. It is a new example and is marked so in its source line.
3. **c01 stages went back to plain labels after Name-it.** In watch, check and exam the boxes
   read "globals", "blocks made on request" and so on. This hid the new names. It also made
   the c01 check trivial: the question asks where the *global* goes, and a box was labelled
   "globals". **Fixed**: `c1Areas(shown, named)`. After c01-name, the boxes read code area,
   static area, heap and run-time stack, so the check now tests the global → static mapping.

### Smaller fixes

- c07-build1: the slide declares `var x`, which is reference syntax in Pascal. A learner who
  knows this would be confused. **Fixed** with a short note to read it as copy-restore here.
- c09-build1: the written form puts the result register first, but the R-format bit fields
  put it third ("in 1, in 2, out"). **Fixed**: one sentence says so. R1 is tighter.
- c13-build2: slots 0–3 were already filled with no explanation. **Fixed**: "Lines 1–4 filled
  them (`PUSH 10 STORE 0`, …)".
- c13-build3 switched from slot numbers (`LOAD 1`) to names (`LOAD i`) without a word.
  **Fixed**: "We now write names, like `LOAD i`, not slot numbers."
- c08-build3: the "p →" and "q →" labels were never explained, and "lost its last pointer"
  had no visible cause. **Fixed**: R1 says that p and q point at two used blocks. R4 says that
  no pointer reaches the 60 block.
- Word budgets were re-trimmed after these additions (c04-build1, c08-build3, c09-build1,
  c13-build2, c13-build3), and all are ≤ 90 words.

### Left, with reasons

- **The interference graph is never drawn as dots and lines.** It is shown as edge chips and an
  adjacency list with degrees. Lecture 26 itself gives the edges in words, and the notes give
  the adjacency list, so this matches the instructor's form. The engine's `arrow` move draws
  arrowheads, which would wrongly suggest direction. c11-name says what the drawing is. If an
  undirected-edge move is added to the engine, add a drawn graph to c11-build4.
- c12-build2 mixes assembly into TAC (`1a: ST -4(fp), x1`, `7a: x2 = LD -4(fp)`). This is the
  notes' own Example 7 form and is clear in context.
- c04's step numbers (1–6) are the walkthrough's numbering of her six bullets, not printed
  numbers. The order is hers, so "step 2 stores the return address" is safe.
- The caller-saved / callee-saved scene (c04-build3) goes beyond Lecture 22, which only says
  that the callee saves registers. The syllabus line 130 names caller-saved vs callee-saved,
  so it stays.
- Long-sentence warnings in exam lines (11) are unchanged. They are exam answers meant to be
  copied as one line.
- Check hints: none of the 13 checks has a hint that gives the answer away. c06-build2's "your
  turn" asks which p is read and does not give the value. Its next reveal gives the answer.

## Verify output (final)

```
words per explanation scene: min 46, max 90, mean 69
(a) schema + layout: 113 scenes simulated reveal by reveal; 17 arrows checked for crossings
(b) facts recomputed: 377
(c) text lint: 113 scenes, 54 terms checked for use before naming
WARN  … 11 long-sentence warnings in exam lines …
OK: all checks pass
```

`cd web && npm run check`: `check: ok` (runtime: 14 concepts, 113 scenes, 13 checks).
