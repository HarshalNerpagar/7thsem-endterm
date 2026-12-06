# Block 09 walkthrough v2 plan: runtime and code generation

Folder `lessons/08-runtime/` (topic `runtime`). This block has no
`blueprint.md`, so this plan also does the blueprint's job: what the exam
asks, where the learner starts, the concept order, and how every concept is
built on the stage. The Phase D cold-review fixes are listed at the end.

Sources used: `subjects/compiler-design/notes/09-runtime-codegen.md`, the old
`lesson.js` (54 steps), `subjects/compiler-design/subject.js` (block 09
topics), Lecture 22 (`sources/lectures/Lecture 22 - Run-Time Environments_Part2.pdf`,
20 pp.), Lecture 26 (`sources/lectures/Lecture 26 - Code Generation Back End.pdf`),
both Contest 2 forms in `sources/assessments/`, and `research/teacher-style.md`.

## 1. What the exam asks

Runtime storage is the only part of this block that has been examined. Code
generation was taught on 30 Nov, after Contest 2, so it has no past question.

| Paper | Printed question | Answer | Marks |
| --- | --- | --- | --- |
| Contest 2 Set A Q10 (`_TOC & CD_ Contest 2 _ Set A _ 2023 Batch.pdf`, p. 4) | "What causes a dangling reference during run-time storage management?" | B: "Returning a pointer or reference to a local variable whose activation record is de-allocated upon procedure exit" | 1 |
| Contest 2 Set A Section B Q3 (p. 5) | `void revise(int *x, int y) { *x = *x + y; y = y * 2; *x = *x - y; }`, `int n = 9, m = 4; revise(&n, m);` "final values of n and m" | n = 5, m = 4 | 2.5 |
| Contest 2 Set B Q3 (`TOC & CD_ Contest 2 _ Set B _ 2023 Batch.pdf`, p. 2) | "what does the environment map to storage locations (l-values)?" | B: variable names | 1 |
| Contest 2 Set B Q8 (p. 3) | "Which is most likely stored in a function's stack frame?" | A: return address | 1 |
| Contest 2 Set B Q9 (p. 3) | "If a function alpha calls function beta, which memory structure is strictly utilized to ensure the execution successfully returns to alpha after beta completes?" | C: stack frame | 1 |
| Contest 2 Set B Section B Q1 (p. 4) | "main() calls A(), A() calls B(), B() calls C(). No function has returned yet. How many active stack frames are present?" | 4 | 2.5 |
| Contest 2 Set B Section B Q3 (p. 5) | `void adjust(int *x, int *y) { *x = *x * 3; *y = *x - *y; }`, `int p = 4, q = 5; adjust(&p, &q);` | p = 12, q = 7 | 2.5 |
| Contest 2 Set B Section C row B (p. 6) | "A returning function leaves a pointer to its expired local variable" | 4: "Avoid returning a pointer to automatic storage; return a value or use appropriately long-lived storage" | 1 |

Expected working: the puzzles are answer-only blanks, so the walkthrough trains
a short written method (a frame drawing; a one-column-per-variable trace
table) that makes the blank safe. For code generation, Lecture 26's running
example `f()` (TAC lines 1–8) is the most likely written question: "translate
this TAC", "compute live ranges, build the interference graph, colour with k
registers, say what to spill", or "write stack bytecode". The notes' "How it
is asked" section predicts these.

The instructor's own objects, used as the main examples:

- the activation-record field list, top to bottom (L22 p. 3);
- the recursive `q(a)` program, `main → p → q(3)` (L22 p. 5), and the nested
  program of L22 p. 4;
- static allocation and its three limits (L22 p. 7); stack allocation with
  SP (p. 8); the calling and return sequences (pp. 10–11);
- the dangling-reference program `dangle()` (p. 13); heap allocation, "most
  flexible … most inefficient" (p. 14);
- `swap` by reference (p. 18), copy-restore `unsafe` (p. 19), call-by-name
  `Init(j, A[j])` (p. 20);
- Lecture 26: R/I/J formats, the addressing-mode table, the naive mapping
  table, the while loop, liveness, the 9-edge interference graph,
  k-colourability (NP-complete for k ≥ 3), spills, the stack VM and its
  instruction set, the TAC → bytecode table.

## 2. The beginner's starting point

Knows, from earlier blocks:

- TAC (block 07): one operator per line, temporaries `t1`, labels and
  `goto`, `if x relop y goto L`;
- a stack as a pile where only the top moves (blocks 04–06);
- basic programming: functions, parameters, local and global variables, a
  little C (`int *x`, `&n`), which we still read aloud every time.

Does not know: where values sit while a program runs; frames, links,
calling sequences; how a parameter is tied to an argument beyond "it gets
the value"; what a register is; machine instructions; liveness; colouring;
bytecode.

## 3. Scope decisions

- **Basic blocks, leaders and flow graphs belong to block 07** (Lecture 23;
  `notes/07-ast-types-tac.md` "Basic block leader identification rules", and
  `subject.js` lists them under block 07). Not taught here.
- **Register descriptors, address descriptors, getReg and the textbook
  instruction-cost model** (Dragon book §8.6) are not in Lecture 26, the
  notes, the syllabus topics or the old lesson. The lecture's code generator is
  naive mapping, then register allocation by graph colouring. To keep the
  idea without a new exam word, the final-code scene (C12) shows a
  **"what each register holds" panel updated after every emitted
  instruction**, which is a register descriptor in all but name, and "cost" is
  taught as the lecture does it: count instructions and memory accesses
  (21 / 14 naive versus 9 / 2 after allocation).
- **Garbage collection** gets one plain sentence and one animated reveal (a
  block nothing points to is reclaimed), as in the notes. It is not on any
  paper or slide beyond that.
- **Scope rules** (static vs dynamic scope) are not in the course. Access
  links are taught at the depth of L22 p. 3: "used to refer to nonlocal data
  held in other activation records", shown on the nested recursive program.
- **Caller-saved vs callee-saved** registers are a syllabus topic, so they get a
  build scene; L22 only says "callee saves all needed register values".
- No Try-it scenes: none of the four widgets (tokenizer, regex, dfa, grammar)
  fits this block, and the lead said not to edit `web/`.

## 4. Concepts in teaching order

| # | Concept | Needs |
| --- | --- | --- |
| C1 | Four areas of memory (memory map) | programs, globals and locals |
| C2 | The activation record: one block per call | C1 |
| C3 | Recursion: frames pile up and come off | C2 |
| C4 | Making a call: calling and return sequences, saved registers, access link | C2, C3 |
| C5 | Passing a parameter: by value and by reference (swap) | C2, C4 |
| C6 | Tracing the Contest 2 parameter puzzles | C5 |
| C7 | Copy-restore and call-by-name | C5 |
| C8 | The heap and dangling references | C1, C3, C5 |
| C9 | Machine instructions: format and addressing modes | C2 (register) |
| C10 | TAC to assembly: naive mapping, branches, cost | C9, block 07 TAC |
| C11 | Liveness and the interference graph | C10 |
| C12 | Colouring, spilling and the final code | C11 |
| C13 | Bytecode for a stack machine | C10, stacks |
| C14 | Recap and the exam cards | all |

The faded worked example runs three times:

- **Frames:** `q(3)` fully worked (C3) → factorial `f(4)` asked as the Check.
- **Parameter traces:** `revise` fully worked (C6 build 1) → `adjust` with the
  second row left for the learner, then revealed (C6 build 2) → a fresh
  `g(&u, v)` as the Check.
- **Register allocation:** `f()` fully worked (C11–C12) → the notes' Q4 block
  (`p, q, r, s, u`) asked in the two Checks (live-out of line 3; minimum
  registers).

## 5. Each concept

### C1 Four areas of memory

- **Core idea:** a running program gets one block of memory cut into four
  areas: the instructions, the globals, a pool for blocks asked for while
  running, and a pile of per-call blocks.
- **Analogies considered:** a house with rooms; a school bag with pockets; the
  notes' restaurant kitchen. **Chosen:** the kitchen (recipe book = code,
  fixed pantry shelf = globals, storeroom = heap, pile of order trays = stack),
  because the tray pile carries straight into C2 and C3.
- **Example (new example):** `int count = 0; int main() { int k = 5; int *p =
  malloc(8); }`.
  - Build 1: the code area appears at the bottom (the compiled instructions
    fly in), the globals area above it (`count` flies in).
  - Build 2: the per-call area at the top with main's block (`k` flies in),
    the request pool above the globals (`malloc(8)`'s block flies in), the
    growth arrows (down / up) and the free space between.
- **Name it:** code (text) area, static area, heap, run-time stack; the stage
  labels are `set` from plain words to these names.
- **Watch out:** the stack grows down toward low addresses and the heap grows
  up; they share the free gap. Globals are never on the stack.
- **Check:** where does the global `count` sit? (static area).
- **Exam line:** draw the four areas with arrows; know which area owns what
  (Set B Q8 distractors).

### C2 The activation record

- **Core idea:** every call gets its own block on the run-time stack holding
  everything that one call needs, including the place to go back to.
- **Analogies:** a hotel check-in card; a sticky note per task; an order tray
  with its slip. **Chosen:** the order tray (continues C1's kitchen).
- **Example (new example):** `int sq(int n) { int m = n * n + 1; return m; }`
  called as `y = sq(4)`. TAC of the body: `t1 = n * n`, `m = t1 + 1`.
  - Build 1: main's block on top; sq's block appears below it, then its parts
    in her order, one reveal each: the value passed in (`n = 4`) with the empty
    result slot; "who called me" with an arrow to main; "where to go back"
    plus the saved register values.
  - Build 2: the locals (`m`), the scratch values (`t1 = 16`, then `m = 17`),
    the result slot is filled with 17 and the value copies up to main's `y`.
- **Name it 1:** activation record (stack frame), caller, callee, register.
- **Name it 2:** return value, actual parameters, control link, access link
  (shown empty: used in C4), saved machine status, return address, local data,
  temporaries, mapped onto the seven boxes in L22 p. 3 order.
- **Watch out:** the three Set B Q8 distractors: the whole executable code
  (code area), heap allocator metadata (heap), the global data section
  (static area).
- **Check:** Set B Q8, verbatim. Answer: return address.
- **Exam line:** the seven fields in her order; Set B Q9 (frame returns
  control to alpha).

### C3 Recursion: frames pile up and come off

- **Core idea:** a function that calls itself gets a fresh frame per call, so
  each call keeps its own copy of its variables.
- **Why scene:** one fixed box for `a` (static allocation) — q(3) writes 3,
  q(2) overwrites it with 2, and q(3) has lost its `a`.
- **Example:** her `q(a) = 1 if a = 1, else a + q(a−1)`, `main → p → q(3)`
  (L22 p. 5).
  - Build 1 (push): main, p, q(3), q(2), q(1) slide in one per reveal, newest
    at the bottom as she draws it; a "newest" marker flies down beside the
    newest frame; at the deepest point the counter reads 5.
  - Build 2 (pop): q(1) returns 1; the 1 copies up into q(2)'s row and q(1)
    disappears; q(2) = 2 + 1 = 3; q(3) = 3 + 3 = 6; then p and main finish.
- **Name it:** static allocation, stack allocation, SP (her register pointing
  at the top record), active frame.
- **Watch out:** forgetting main when counting (Set B Section B Q1 trap).
- **Check:** factorial `f(n) = 1 if n <= 1 else n * f(n−1)`, main calls f(4):
  frames at the deepest point? (5).
- **Exam line:** Set B Section B Q1, 2.5 marks.

### C4 Making a call

- **Core idea:** a fixed routine fills in the new frame when a call starts and
  undoes it when the call ends; the caller does the first half, the callee the
  second.
- **Example:** alpha calls beta(7) (Set B Q9's names).
  - Build 1, calling sequence (L22 p. 10): alpha puts 7 in beta's frame;
    alpha stores the return address and the old stack top (the control link);
    alpha moves the stack-top marker down past beta's frame; alpha jumps; beta
    saves the registers it needs; beta sets up its locals. The "who acts"
    label changes tone between alpha and beta.
  - Build 2, return sequence (p. 11): beta writes its result; restores the
    stack top and the registers; jumps to the return address; beta's frame
    goes.
  - Build 3, who saves registers: two desk rules — "save it yourself before
    you lend the desk" vs "whoever borrows the desk puts it back".
  - Build 4, access link: q is written inside p and calls itself; p has a
    variable `v` (variant of L22 p. 5). Control links: q(2) → q(3) → p.
    Access links: q(2) → p and q(3) → p. Arrows drawn from link labels.
- **Name it:** calling sequence, return sequence, caller-saved, callee-saved.
- **Check:** q(2) was called by q(3); where does q(2)'s access link point? (p).
- **Exam line:** Set B Q9; order of the calling sequence.

### C5 By value and by reference

- **Core idea:** passing by value hands over a copy; passing by reference
  hands over the address, so the callee changes the caller's variable itself.
- **Analogies:** photocopy vs house key; a printed photo vs a shared document
  link. **Chosen:** photocopy vs shared document link (edits through the link
  show up for everyone).
- **Example:** `swap` with `a = 1, b = 2`. By value is the C version with
  `int x, int y` (new example; L22 p. 17's slide is headed call-by-value but
  its Pascal code uses `var`, which is by reference, so we do not quote it).
  By reference is her C code (p. 18).
  - Build 1, by value: the values 1 and 2 copy down into x and y; temp, x, y
    change inside swap's frame; swap's frame goes; a, b still 1, 2.
  - Build 2, by reference: x and y receive addresses 100 and 104 with arrows
    to a and b; `temp = *x` copies a's 1; `*x = *y` changes a itself to 2;
    `*y = temp` changes b to 1; the frame goes; a = 2, b = 1.
- **Name it 1:** formal parameter, call-by-value, call-by-reference.
- **Name it 2:** l-value (location), r-value (value), environment (name →
  location; then location → value, which the textbook calls the state).
- **Watch out:** only something with an address can be passed by reference;
  `swap(&(a+1), &b)` has nothing to point at (L22 p. 18).
- **Check:** Set B Q3, verbatim (variable names).
- **Exam line:** value never changes the caller; reference changes it at once.

### C6 Tracing the Contest 2 parameter puzzles

- **Core idea:** write one column per real variable and per copy, then run the
  body line by line; a write through `*x` changes the real variable.
- **Build 1 (worked):** `revise(&n, m)`: label x "address of n", y "copy of
  m"; rows start 9 4 4, then 13 4 4, 13 8 4, 5 8 4. Answer n = 5, m = 4.
- **Build 2 (faded):** `adjust(&p, &q)`: start 4 5; row 1 gives p = 12; the
  next reveal asks the learner to work out row 2 on paper, and the reveal
  after shows q = 12 − 5 = 7, using the new p.
- **Name it:** the recipe in exam words (label each formal value/reference,
  table, line by line).
- **Watch out:** using the old p (4) in `*y = *x - *y` gives q = −1.
- **Check:** `g(int *a, int b) { b = b + *a; *a = b * 2; }`, `u = 3, v = 5;
  g(&u, v);` (u = 16, v = 5).
- **Exam line:** 2.5-mark blank, answer only, so the table is your safety net.

### C7 Copy-restore and call-by-name

- **Core idea:** copy-restore copies in like by value and copies the final value
  back at return; call-by-name pastes the argument's text into the body.
- **Build 1:** her `unsafe` (L22 p. 19): a = 1; x gets a copy 1; `x := 2`;
  `a := 0` changes the global a; at return x's 2 is copied back, so a = 2.
- **Build 2:** her `Init(j, A[j])` (p. 20): `y = 0` runs as `A[j] = 0` and
  `x++` as `j++`, so the loop clears A[0] … A[9], and j ends at 10.
- **Name it:** copy-restore (copy-in copy-out, value-result), call-by-name.
- **Check:** the same `unsafe` with call-by-reference prints? (0).
- **Exam line:** MCQ on what each method passes.

### C8 The heap and dangling references

- **Core idea:** a frame's storage dies with its call; anything that must
  outlive the call goes in the heap, which hands out blocks in any order.
- **Build 1:** her `dangle()` (p. 13): `i = 2` in dangle's frame; `return &i`
  puts i's address in main's p (arrow); dangle's frame pops, and p's arrow
  points at freed storage.
- **Build 2:** the fix: `malloc` puts the 2 in a heap block; the frame pops and
  the block stays.
- **Build 3:** a free list of holes 100, 120, 80 (new example):
  `malloc(90)` takes the first hole that fits (100, leaving 10);
  `malloc(200)` fails though 210 bytes are free; a block nothing points to is
  reclaimed by a garbage collector.
- **Name it 1:** heap allocation (L22 p. 14), dangling reference.
- **Name it 2:** free list, first fit, fragmentation, garbage collector.
- **Watch out:** Set A Q10 distractor: a recursive call with no base case
  overflows the stack; it is not a dangling reference.
- **Check:** Set B Section C row B (the fix).
- **Exam line:** Set A Q10.

### C9 Machine instructions

- **Core idea:** a machine instruction is a row of bits: one field says what to
  do, the other fields say what to do it to, and each operand sits in the
  instruction, in a register or in memory.
- **Build 1:** `ADD R1, R2, R3` splits into four fields; the R format bar
  6 | 5 | 5 | 5 | 5 | 6 = 32 bits; `ADDI R1, R1, 5` and its 16-bit field; a
  5-bit field names 2⁵ = 32 registers.
- **Build 2:** three operands and where each sits: `5` inside the
  instruction, `R2` in a register, `y` and `-4(fp)` in memory (arrows).
- **Name it 1:** opcode, operand, instruction format (R, I, J).
- **Name it 2:** addressing mode, immediate, register and memory modes, direct
  and base + offset.
- **Watch out:** on RISC only LD and ST touch memory; x86 can `add eax, [z]`.
- **Check:** mode of `-8(fp)` in `LD R4, -8(fp)` (memory, base + offset).

### C10 TAC to assembly

- **Core idea:** each TAC line becomes a few instructions: load the operands
  into registers, operate, store the result.
- **Build 1:** `x = y + z` with y = 4, z = 6: LD, LD, ADD, ST, with a register
  panel and memory cells updating.
- **Build 2:** her `f()` naive: the counter climbs line by line to 21
  instructions, 14 of them memory accesses.
- **Build 3:** her while loop (L26 p. 4): the test is inverted, `BGE`; `ADDI`;
  `J L1`.
- **Name it:** naive mapping, instruction cost (count instructions and memory
  accesses), branch.
- **Watch out:** `ST x, R1` writes into x (destination first); keep the
  inverted test.
- **Check:** `if i > n goto L2` with i in R1, n in R2 → `BGT R1, R2, L2`.

### C11 Liveness and the interference graph

- **Core idea:** a value needs a register only from where it is set to its
  last use; two values needed at the same time cannot share one.
- **Analogy:** a book on your desk, from the day you get it until the last time
  you open it (notes).
- **Build 1:** liveness of `f()` bottom-up, row by row (8 → 1), with the rule
  "remove what the line sets, add what it uses".
- **Build 2:** edges at each line that sets a value: 0, 1, 2, 3, 2, 1, 0 → 9
  edges; the adjacency list and degrees fill in.
- **Name it:** live, live range, live-out / live-in, interference graph,
  degree.
- **Watch out:** s is not joined to a or b (their last use is line 5): use
  live-out, not live-in.
- **Check:** live-out of line 3 in the notes' Q4 block ({p, q, r}).

### C12 Colouring, spilling and the final code

- **Core idea:** registers are colours; joined values need different colours;
  if k colours are not enough, keep one value in memory (spill).
- **Build 1:** x, a, b, c are live together after line 4 → 4 needed; with
  k = 3 simplify removes r, t, s, then is stuck (all degree 3).
- **Build 2:** spill x (longest range 1–7, degree 5); rewrite with
  `ST -4(fp)` after line 1 and a reload before line 7; colour: x1 R1, a R1,
  b R2, c R3, s R1, t R1, x2 R2, r R1.
- **Build 3:** the final 9 instructions emitted, with the register panel and
  the memory cell updated after each one; r = 19.
- **Name it:** graph colouring, k-colourable (NP-complete for k ≥ 3, so
  compilers use a heuristic), spill.
- **Watch out:** say "3 registers are enough" only after looking for the point
  where most values are live together.
- **Check:** minimum registers for the Q4 block (3).

### C13 Bytecode for a stack machine

- **Core idea:** instead of real registers, target a pretend machine that keeps
  every working value on a stack: push the operands, apply the operator,
  store the result.
- **Analogy:** an RPN calculator (notes).
- **Build 1:** `PUSH 3; PUSH 4; ADD` on a `stack` element (top on the right).
- **Build 2:** `f()` lines 5–8 with locals slots 0–6: `LOAD 1 LOAD 2 ADD STORE 4`
  …, the stack and slots updating; returns 19.
- **Build 3:** the while loop at addresses 0–13; `JZ __` emitted with a hole and
  patched to 13 when L2 is reached.
- **Name it:** bytecode, virtual machine (VM), operand stack, backpatching.
- **Watch out:** the set has `LT` but no `GE`; push the left operand first for
  `SUB`.
- **Check:** `y = a * (b - c)` with a = 2, b = 9, c = 4: the stack after `SUB`
  ([2 5]).

### C14 Recap and exam cards

Three recap screens (runtime storage, parameters and heap, code generation)
and two exam cards (runtime recipes A–B; code-generation recipes C–E from the
notes).

## 6. Try-it widgets

None. The four engine widgets do not fit runtime or code generation. A future
"frame stepper" or "liveness table" widget would earn its place here (see the
report).

## 7. How the block ends

The learner can (a) draw the frames for any nested or recursive call and count
them, (b) fill a parameter trace table and read off the blanks, (c) name what
lives in a frame and in each memory area, (d) map TAC to MIPS-like code and
stack bytecode, (e) run liveness → interference → colouring → spill on a
small block. Each was built fully worked first, then with a blank, then as a
Check on a fresh example.

## 8. Verification plan (verify_walk.mjs)

- A small interpreter runs `q(3)` and `f(4)` and records every push, pop and
  return value; the stage text must match.
- An access-link model (static nesting: q inside p) computes control and access
  links for `main → p → q(3) → q(2)`.
- A memory-with-addresses interpreter runs swap by value and by reference,
  `revise`, `adjust`, `g`, copy-restore and call-by-reference `unsafe`, and
  call-by-name `Init` (with thunks); every table cell on the stage is compared.
- A first-fit allocator replays the free-list scene.
- The naive code generator re-derives every instruction for `f()` and the
  `x = y + z` example, counts 21 / 14, and a MIPS-like simulator runs it
  (r = 19). The loop translation is simulated against its TAC (i = 0, n = 3 →
  s = 3).
- Liveness, interference edges, degrees, the largest live set, Chaitin
  simplify with k = 3, the spill rewrite and the colouring are recomputed for
  `f()` and the Q4 block; the final 9 instructions are simulated and every
  register-panel state on the stage is compared.
- A stack-VM simulator runs `3 + 4`, `f()`'s bytecode, the loop (backpatched to
  13) and `y = a * (b - c)`.
- Layout: no overlaps after any reveal (copies included), nothing off the
  stage, and every arrow segment avoids the elements it does not join.
- Text lint as in block 06's verifier.

## 9. Phase D: cold review fixes

Read cold as a beginner who skipped the film, after the verifier first passed.

1. **Liveness was too dense in one scene.** c11-build1 filled all eight rows in 129 words. Split into
   c11-build1 (lines 8 to 5) and c11-build2 (lines 4 to 1, with the "after = before of the row below"
   check). The edge scene likewise split into c11-build3 (lines 1–4) and c11-build4 (lines 5–7 plus
   the partner table).
2. **Spill and colouring were one scene.** c12-build2 chose the spill, rewrote the code and coloured
   in 127 words. Split into c12-build2 (why x, the rewrite), c12-build3 (lowest free register, in
   order) and c12-build4 (final code with the register panel).
3. **Sets now print in alphabetical order** everywhere ({a, b, c, x}, {c, s, x}), so the table, the
   watch-out and the checks agree; the verifier compares sorted sets.
4. **"SP" replaces "stack-top marker" and "stack top"** after c03 names it (c04 label and text), so
   the learner meets one name for one thing.
5. **Undefined "register allocation"** in c13 and the recap became "handing out registers".
6. **`LOAD 1` pushes 1 was ambiguous**, since slot 1 holds the value 1. The text now says what the
   slot holds: "a's 1, b's 2".
7. **"lives" before "live" was named** (c02 watch-out and check wrong-reasons) became "belongs"/"sits",
   so the liveness term first appears in its Name-it scene.
8. **SP and graph-colouring labels** that were visible before naming (c03-name, c12-name, c13-name)
   now appear or change text in the reveal that bolds the term.
9. Word counts trimmed in c02, c03, c04, c08, c09, c10, c12, c13 to the 40–90 range; box widths
   widened where text overflowed its elSize box.
10. "practise" in the last exam card became "revise" (UI wording rule).

