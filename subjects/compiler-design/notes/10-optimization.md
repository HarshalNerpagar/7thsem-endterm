# 10 · Optimization, complexity and testing

> Sources: Lecture 24 (Limits of Compiler Optimization Part 1: P, NP, NP-complete, NP-hard diagram; handwritten linked notes of 19/11/26 on P, PATH, HAMPATH, verifiers), Lecture 25 (Undecidability and Limits of Compiler Optimization Part 2: limits of optimization, NP-hard compiler tasks, heuristics, three layers of limits, phase ordering, pipeline, testing and fuzzing), Lecture 26 p. 3 (shift for multiply by 2ⁿ), The Compiler Notebook §5.11 (optimisation table, worked folding/propagation/DCE chain, peephole table), §5.12 (P vs NP), §5.14 Written Q3 (peephole exercise). The peephole, folding and propagation lessons (Lectures 27–28) had no uploaded notes, so those parts follow the Notebook and are marked "(new example)" where invented.
> Exam weight evidence: Contest 2 Sets A and B (Nov 2026) contain **no** question from this block; these lectures came after or around the contest. No past paper evidence exists, so the formats in "How it is asked" are predictions from lecture emphasis. End-semester weights are unknown.

## Big picture

After the compiler has correct code, it tries to make it **faster or smaller without changing what it computes**. An "optimisation" that changes behaviour is simply a bug [Notebook §5.11]. Machine-independent optimisations (constant folding, propagation, dead-code removal) run on the IR; **peephole** optimisation runs on the final instructions [Lecture 25 p. 6, pipeline]. The second half of the block asks: **how good can an optimiser ever be?** Some questions are undecidable (Rice), some are NP-hard (register allocation), and the compiler cannot see run-time input. So compilers use safe rules, heuristics, a chosen phase order, and heavy testing.

> **Analogy:** Editing an essay. Constant folding = replacing "two plus three" with "five". Propagation = replacing "the number I just mentioned" with the number itself. Dead code = deleting a paragraph nobody will ever read. Peephole = proofreading three lines at a time for silly repeats. An editor can never prove the essay is the best possible, so they follow good habits and get someone to check.

## Concepts

### Peephole window and pattern matching

**Plain meaning.** Look at only a few consecutive instructions at a time (a small "window", the peephole), compare them with a list of known wasteful patterns, and replace any match with something shorter or faster. Then slide the window forward and repeat [Notebook §5.11, "Peephole optimisation"].

```text
 code:    I1  I2  I3  I4  I5  I6 ...
 window: [I1  I2  I3]
             [I2  I3  I4]
                 [I3  I4  I5]   ... slide, match, replace, repeat until nothing changes
```

Pattern table [Notebook §5.11]:

| Pattern | Before | After |
|---|---|---|
| Redundant load after store | `ST a, R0` / `LD R0, a` | `ST a, R0` |
| Unreachable code | `goto L2` / `x = 1` (no label) | `goto L2` |
| Jump to a jump | `goto L1` … `L1: goto L2` | `goto L2` … `L1: goto L2` |
| Algebraic | `x = x + 0` | (deleted) |
| Machine idiom | `x = x + 1` | `INC x` |

Peephole runs **after code generation**, just before the assembler [Lecture 25 p. 6]. One change can create a new match, so passes repeat until nothing changes.

> **Analogy:** Reading a long document through a magnifying glass that shows three lines at a time, fixing typos as you slide it down.

### Redundant instruction elimination

**Plain meaning.** Delete an instruction whose effect is already in place.

- `ST a, R0` then `LD R0, a`: R0 already holds a → delete the load.
- `LD R0, a` then `ST a, R0`: storing back the value just loaded changes nothing → delete the store.
- `x = x + 0`, `x = x * 1`, `ADD R0, R0, #0` → delete.
- Jump to the very next instruction (`goto L` immediately followed by `L:`) → delete the jump.

Safety condition: the two instructions must be in the **same basic block** (no label between them), otherwise another path may jump in between with a different value.

### Strength reduction via peephole

**Plain meaning.** Replace an expensive operation with a cheaper one that gives the same result [Notebook §5.11].

| Before | After | Why cheaper |
|---|---|---|
| `x * 2` | `x + x` or `x << 1` | add/shift is cheaper than multiply |
| `x * 8` | `x << 3` (MIPS `SLL R1, R1, 3`) | multiply by 2ⁿ = shift left by n [Lecture 26 p. 3] |
| `x / 4` (unsigned) | `x >> 2` | divide by 2ⁿ = shift right by n |
| `x ^ 2` (power) | `x * x` | multiply cheaper than a power call |
| `x = x + 1` | `INC x` | machine idiom |

In loops (induction variables): `t = 4 * i` with i stepping by 1 becomes `t = t + 4` each trip [Notebook §5.11, §5.14 Q5].

> **Yaad rakho:** Mehenga operation hatao, sasta lagao, answer same rehna chahiye.

### Dead code — unreachable code elimination

**Plain meaning.** Code that **can never run** is removed.

- After an unconditional jump or `return`, an instruction with **no label** cannot be reached: `goto L2; x = 1` → delete `x = 1` [Notebook §5.11].
- A branch on a known-false constant: `if (0) log("x")` → the body can never run [Lecture 25 p. 6].
- On a flow graph: a basic block with no path from the entry block is unreachable.

Limit: "Is this line ever reached?" is **undecidable** in general [Lecture 25 p. 3], so compilers remove only code they can **prove** is dead [Notebook §5.14 Q4].

### Dead code — useless assignment elimination

**Plain meaning.** An assignment whose result is **never read afterwards** (the variable is dead after it) does nothing useful, so delete it: `x = y + 1 // x never used` → remove [Notebook §5.11].

Test: look at liveness. If the assigned variable is **not live after** the statement and the right side has no side effect (no function call, no I/O), the statement is useless. Deleting one useless assignment can make the assignments that fed it useless too, so repeat.

### Constant folding — compile-time expression evaluation

**Plain meaning.** If every operand of an expression is a known constant, compute the answer while compiling and put the answer in the code: `x = 3 * 4` → `x = 12` [Notebook §5.11].

Care: fold only when the result is the same as at run time: watch integer overflow, division by zero (do not fold `1/0`; leave it to run time), and floating-point rounding.

### Constant propagation — value substitution across statements

**Plain meaning.** If a variable is known to hold a constant, replace later uses of the variable with that constant: `a = 5; b = a * 2` → `a = 5; b = 5 * 2` (then folding gives `b = 10`) [Notebook §5.11].

Safety: the use must see **only** that definition: no reassignment of a in between, and on every path into the use a has the same constant. Related: **copy propagation**: after `x = y`, use y instead of x (`z = x + 1` → `z = y + 1`).

### Interaction between folding and propagation

**Plain meaning.** Each one creates work for the other, and both create dead code. Propagation turns a variable into a constant → folding can now compute the expression → the new result is a constant that can be propagated further → the original assignments become useless → dead-code elimination removes them [Notebook §5.11 worked example].

```text
propagate → fold → propagate → fold → ... → dead-code elimination → repeat until nothing changes
```

The Notebook's summary recipe: **Fold → propagate → CSE → simplify → remove dead code; repeat** [Notebook, Exam kit].

This is a concrete case of **phase ordering**: running DCE before propagation finds nothing, running it after removes a lot [Lecture 25 p. 6].

### P class & NP class

**Plain meaning.**
- **P** = problems a computer can **solve** quickly. "Quickly" = number of steps grows like a polynomial (n, n², n³) in the input size n.
- **NP** = problems where a proposed answer can be **checked** quickly, even if finding it seems hard [Lecture 24 p. 1].

> **Analogy:** Sudoku. Checking a filled grid is quick; solving a blank one can take far longer [Lecture 24 p. 1; Notebook §5.12].

Instructor's formal definitions [Lecture 24 linked notes]:
- f(n) = O(g(n)): g(n) is an asymptotic **upper bound** for f(n).
- **P** is the class of languages decidable in polynomial time on a deterministic single-tape TM: **P = ∪ₖ TIME(nᵏ)**. Examples: **PATH** (is there a directed path from s to t in G?) ∈ P; **every CFL is in P**.
- A **verifier** for language A is an algorithm V with A = { w | V accepts ⟨w, c⟩ for some string c }. The extra string **c** is the **certificate** (proof of membership).
- **NP** is the class of languages that have **polynomial-time verifiers**. Equivalently (theorem): a language is in NP iff it is decided by some **nondeterministic polynomial-time TM**.
- Example: **HAMPATH** (does G have a Hamiltonian path from s to t, visiting every node once?) has polynomial verifiability: given a path, check it quickly.
- Supporting theorems: every t(n)-time multitape TM has an equivalent O(t²(n))-time single-tape TM; every t(n)-time nondeterministic single-tape TM has an equivalent 2^O(t(n))-time deterministic single-tape TM.

Compiler examples in P: lexing, LR parsing, liveness analysis [Lecture 24 p. 1].

Growth: at n = 100, n² = 10,000 steps but 2ⁿ ≈ 10³⁰ steps [Lecture 24 p. 1].

| n | n² | 2ⁿ |
|---|---|---|
| 10 | 100 | 1,024 |
| 20 | 400 | 1,048,576 |
| 30 | 900 | 1,073,741,824 |

[Notebook §5.12]

### NP-hardness and optimization intractability

**Plain meaning.** **NP-hard** = at least as hard as every problem in NP. **NP-complete** = NP-hard **and** inside NP: the hardest problems whose answers can still be checked quickly [Lecture 24 p. 1].

| Class | Meaning | In NP? | Examples |
|---|---|---|---|
| P | can be solved quickly | yes | sorting, shortest path |
| NP | answer can be checked quickly | yes, by definition | Sudoku |
| NP-complete | in NP and NP-hard | yes | SAT, graph colouring |
| NP-hard | at least as hard as every NP problem | not necessarily | halting problem |

[Lecture 24 p. 1]

Diagram (assuming P ≠ NP):

```text
        NP                          NP-hard
 +--------------------------+
 |  +------+     +----------+------------+
 |  |  P   |     | NP-      |            |
 |  | sort |     | complete | NP-hard    |
 |  +------+     | SAT,     | only:      |
 |               | graph    | halting    |
 |               | colouring| problem    |
 +---------------+----------+            |
                 +-----------------------+
 NP-complete = the overlap of NP and NP-hard
```

Key relationships [Lecture 24 p. 2]: **P ⊆ NP**; **NP-complete = NP ∩ NP-hard**; NP-hard extends beyond NP (some cannot even be checked quickly; some, like halting, are undecidable); if **any** NP-complete problem gets a fast algorithm, **all** of NP does, so P = NP; P = NP is unsolved and most experts believe P ≠ NP. If P = NP, then P, NP and NP-complete merge.

**Intractable** = an algorithm exists but its running time explodes as the input grows; example: optimal register allocation [Lecture 24 p. 1].

Where compilers hit NP-hard problems [Lecture 25 p. 5]:

| Compiler task | Why it is hard |
|---|---|
| Register allocation | equivalent to graph colouring |
| Optimal instruction scheduling | many orderings, with dependency and resource limits |
| Optimal instruction selection on general DAGs | many ways to cover the DAG with machine instructions |
| Smallest or fastest equivalent code (superoptimization) | search over all possible instruction sequences |

### Heuristics as practical substitutes

**Plain meaning.** A **heuristic** is a fast rule of thumb that usually gives a good answer, with **no guarantee** of the best one [Lecture 25 p. 5].

> **Analogy:** Packing a suitcase by putting the biggest items in first. Fast and usually decent, though not always the tightest fit [Lecture 25 p. 5].

Compiler heuristics: Chaitin-style graph colouring for registers (block 09), list scheduling for instructions, greedy instruction selection, a fixed order of passes, time limits on what is worth trying [Lecture 25 p. 4]. Heuristics run in polynomial time and give good, not always perfect, answers [Notebook §5.12].

### Fundamental limits of compiler optimization

**Plain meaning.** There will never be a perfect optimiser. Three layers of limits [Lecture 25 p. 6]:

1. **Undecidable**: exact answers about behaviour do not exist (Rice's theorem). "Is this line ever reached?", "Does this variable always hold the same constant?" [Lecture 25 p. 3]. Even finding the smallest equivalent program is undecidable [Lecture 25 p. 4].
2. **Intractable**: exact answers exist but are too slow (NP-hard), e.g. optimal register allocation.
3. **Missing information**: the compiler sees only the program, not the input or the machine's run-time state.

Consequences: no compiler is perfect; there is always a program a smarter compiler could improve. Compilers are **sound but incomplete**: they never apply an unsafe transformation, but they miss some safe ones. Optimisations trade off compile time, code size, run time and debuggability [Lecture 25 p. 6]. Optimisers are **conservative**: change code only when it can be proved safe; skip when the proof is not available [Lecture 25 p. 4]. What compilers do: act only when a change is provably safe, use fast heuristics for hard problems, use tests, not proofs, to gain confidence [Lecture 24 p. 1].

> **Yaad rakho:** Compiler kabhi galat nahi karega (sound), par har mauka pakdega bhi nahi (incomplete).

### Phase ordering and pipeline integration

**Plain meaning.** The output of one optimisation changes what others can do, so **the order of passes matters** [Lecture 25 p. 6].

Instructor's example:

```text
int debug = 0;
if (debug) log("x");
```

- **DCE first:** sees nothing to remove, because `debug` is a variable.
- **Propagation first:** `if (0) log("x")` → then DCE removes it.

Practical answers: use a fixed, tuned order (found by experience and benchmarking); repeat passes until nothing changes (a **fixed point**) with a limit on repeats. The best order is not known in general: the number of possible orderings is enormous.

Pipeline [Lecture 25 p. 6]:

```text
Source → Lexer → Parser → Semantic analysis → Intermediate code (IR)
→ Machine-independent optimization (flow graph, propagation, DCE ...)
→ Code generation (instruction selection, scheduling, register allocation)
→ Peephole → Assembler / Linker → Executable
```

Phases talk through well-defined data structures: tokens, AST, IR, flow graph, symbol table. A clear interface for each phase lets you test and replace phases separately.

### Compiler testing strategy — per-phase unit tests

**Plain meaning.** Test each phase on its own, by feeding it a small input in its own data structure and checking its output, because each phase has a clear interface [Lecture 25 p. 6]. (The per-phase table below is a new summary built on that point.)

| Phase | Test input | Check |
|---|---|---|
| Lexer | `x = a + 12;` | token list `<id,x> <=> <id,a> <+> <num,12> <;>`; bad character gives an error, not a crash |
| Parser | valid and invalid token streams | accept/reject, correct AST shape (precedence, associativity) |
| Semantic analysis | `int x = "hi";` | type error reported at the right line |
| IR generation | `x = a + b * c` | TAC `t1 = b * c; t2 = a + t1; x = t2` |
| Optimiser | before/after IR | expected rewrite **and** same output when run (differential) |
| Code generator | small programs | assembled program prints the expected result |

Also **testing stands in for proof**: we cannot prove every optimisation correct for all programs [Lecture 25 p. 7].

### Regression testing and fuzzing basics

**Regression** = something that used to work now breaks after a change. **Regression testing**: keep every past bug as a permanent test and run the whole suite on every change; also track performance regressions (compile time, code size, run time of benchmarks) [Lecture 25 p. 7].

**Differential testing** (very useful for optimisers): compile the same program at `-O0` and `-O2`, run both, compare outputs. If they differ, an optimisation has a bug.

**Fuzzing** = automatically feed random or mutated inputs to find crashes, hangs or wrong results.
- **Front-end fuzzing:** random bytes or shuffled tokens; the compiler should print an error, not crash.
- **Program-generating fuzzing:** tools like **Csmith** produce random but valid C programs; compile at different optimisation levels and compare outputs; a mismatch means a compiler bug.
- **Test-case reduction:** shrink a large failing program to the smallest one that still fails (**C-Reduce**).
- **Sanitizers** (address, undefined behaviour) catch hidden bugs while fuzzing.

Testing can show that bugs exist, never that none remain, so the aim is wide coverage and quick detection [Lecture 25 p. 7].

> **Analogy:** Regression test = a checklist of every pothole you ever fixed, re-driven after each road repair. Fuzzing = letting a toddler bang on the keyboard to see what crashes.

## Worked examples

### Example 1 — Folding + propagation + dead code on one block [Notebook §5.11]

| Step | Code | What happened |
|---|---|---|
| 0 | `a = 5; b = a * 2; c = b + 0; d = c * 1; e = d - a; return e` | original |
| 1 | `a = 5; b = 10; c = b; d = c; e = d - 5; return e` | propagate a; fold 5 * 2; simplify `+ 0` and `* 1` |
| 2 | `a = 5; b = 10; c = 10; d = 10; e = 5; return 5` | copy and constant propagation, then fold 10 − 5 |
| 3 | `return 5` | dead-code elimination: a, b, c, d, e never used any more |

### Example 2 — Phase-ordering chain with unreachable code (new example)

```text
(1) n = 4
(2) m = n * 2
(3) k = m + n
(4) debug = 0
(5) if debug goto L1
(6) t = k * 8
(7) return t
(8) L1: print k
(9) return 0
```

(L1 is reached only from line 5.)

| Pass | Change | Code afterwards (changed lines) |
|---|---|---|
| 1. Constant propagation | n → 4 in (2), (3); debug → 0 in (5) | `m = 4 * 2`, `k = m + 4`, `if 0 goto L1` |
| 2. Constant folding | 4 * 2 = 8 | `m = 8` |
| 3. Propagation | m → 8 | `k = 8 + 4` |
| 4. Folding | 8 + 4 = 12 | `k = 12` |
| 5. Propagation | k → 12 | `t = 12 * 8` (and `print 12` in L1) |
| 6. Folding | 12 * 8 = 96 | `t = 96` |
| 7. Propagation | t → 96 | `return 96` |
| 8. Unreachable code | `if 0 goto L1` never jumps → delete it; nothing else reaches L1 → delete (8)–(9) | |
| 9. Useless assignments | n, m, k, debug, t are not live after their definitions → delete (1)–(4), (6) | |

Final:

```text
return 96
```

Check by running the original by hand: n = 4, m = 8, k = 12, debug = 0 so no jump, t = 96, return 96 ✓.

Order lesson: if DCE had run first, it would remove nothing (every variable is used and the branch depends on a variable). Folding and propagation feed each other, and only at the end does DCE become effective [Lecture 25 p. 6]. If k were **not** a constant, `t = k * 8` would still be improved by strength reduction to `t = k << 3`.

### Example 3 — Peephole exercise [Notebook §5.14 Written Q3]

```text
LD  R0, a
ADD R0, R0, #0
ST  a, R0
LD  R0, a
goto L1
MUL R1, R1, #2
L1: goto L2
```

| Window | Pattern | Action |
|---|---|---|
| `ADD R0, R0, #0` | algebraic identity (adds 0) | delete |
| `LD R0, a` / `ST a, R0` | store back the value just loaded | delete the ST |
| second `LD R0, a` | redundant load, R0 already holds a | delete |
| `goto L1` / `MUL R1, R1, #2` | MUL has no label, follows unconditional goto → unreachable | delete |
| `goto L1` where `L1: goto L2` | jump to a jump | change to `goto L2` |

Result:

```text
LD R0, a        ; only if R0 is used later
goto L2
L1: goto L2     ; delete too if nothing else jumps to L1
```

Note how one deletion opens another: after `ADD … #0` goes, `LD` and `ST` become adjacent and match a new pattern.

### Example 4 — Peephole with strength reduction (new example)

```text
1  LD   R1, x
2  MUL  R2, R1, 8
3  ST   y, R2
4  LD   R2, y
5  ADDI R3, R2, 0
6  J    L5
7  L5: ST z, R3
```

| Window | Pattern | After |
|---|---|---|
| 2 | multiply by 8 = 2³ | `SLL R2, R1, 3` |
| 3–4 | load right after store of same value | delete 4 |
| 5 | `ADDI R3, R2, 0` is a copy; if R3 is used only at 7, use R2 there | delete 5, line 7 becomes `ST z, R2` |
| 6–7 | jump to the very next instruction | delete 6 |

```text
LD  R1, x
SLL R2, R1, 3
ST  y, R2
L5: ST z, R2
```

Seven instructions became four; the multiply became a shift.

### Example 5 — Classify problems by complexity class [Lecture 24 pp. 1–2]

| Problem | Class | Reason |
|---|---|---|
| Sorting | P | solvable in polynomial time |
| PATH in a directed graph | P | linked notes: PATH ∈ P |
| Membership in a CFL | P | every CFL is in P |
| Liveness analysis | P | Lecture 24 compiler example |
| Sudoku / HAMPATH | NP | certificate (filled grid / path) checked quickly |
| SAT, graph k-colouring (k ≥ 3) | NP-complete | in NP and NP-hard |
| Optimal register allocation | NP-hard | equivalent to graph colouring |
| Halting problem | NP-hard, not in NP | undecidable |

## How it is asked

- **Past papers:** Contest 2 Sets A and B contain no question on peephole, folding, propagation, dead code, P/NP, heuristics, phase ordering or testing. Contest 2 Set A Section C did ask "Halting Problem → asks whether computation terminates", which links to the undecidability layer of limits.
- **Predicted MCQs (1 mark)**, in the Contest 2 style: "Replacing `x * 8` with `x << 3` is …" (strength reduction); "Which pair is NP-complete?" (SAT, graph colouring); "P ⊆ NP" true/false; "Why can no compiler remove all dead code?" (reachability is undecidable) [Notebook §5.14 Q4]; "Compiling at -O0 and -O2 and comparing outputs is …" (differential testing); "Compilers are sound but …" (incomplete).
- **Predicted puzzles (2.5 marks, answer in a blank):** "After constant folding, propagation and dead-code elimination, what does this function return / how many instructions remain?"; "Apply peephole optimisation to these 6 instructions; how many remain?"
- **Predicted match-the-column (1 mark per row):** problem → best response, e.g. "optimiser changed output" → differential testing; "old bug came back" → regression test; "graph colouring too slow" → heuristic; "DCE misses `if (debug)`" → run propagation first.
- **Predicted short written answer:** apply the optimisation chain step by step and name each optimisation; explain the three layers of limits; define P, NP, NP-complete, NP-hard with an example each.

## Exam recipe

**A. Optimise a block (folding/propagation/DCE)**
1. Copy the block with line numbers.
2. Propagate: replace each variable known to be a constant (single reaching def, no reassignment) with the constant.
3. Fold: compute every all-constant expression; simplify x+0, x*1, x−x.
4. Repeat 2–3 until no change. Name the optimisation beside each change.
5. Remove unreachable code (`if 0`, code after unconditional jump with no label).
6. Remove useless assignments (variable not live afterwards, no side effects). Repeat.
7. Check the final result against a hand run of the original.

**B. Peephole**
1. Slide a 2–3 instruction window from the top.
2. Check, in order: redundant load/store, algebraic identity, unreachable after jump, jump-to-jump, jump to next, strength reduction (×2ⁿ → shift), machine idiom.
3. Replace, then restart near the change; stop when a full pass changes nothing.
4. Never merge across a label.

**C. Classify a problem**
1. Fast to solve? → P.
2. Answer checkable fast with a certificate? → NP.
3. Known NP-complete (SAT, colouring, HAMPATH) or reduces from one, and in NP? → NP-complete.
4. As hard as NP but not checkable / undecidable? → NP-hard only.

**D. "Why can't the compiler be perfect?"**
Write the three layers: undecidable (Rice), intractable (NP-hard), missing run-time information; then: so compilers are sound but incomplete, use heuristics, fixed phase order, and testing.

## Traps

- Calling NP "not polynomial". Fix: NP = **nondeterministic** polynomial = quickly **checkable**; P ⊆ NP.
- Saying all NP-hard problems are in NP. Fix: NP-complete = NP ∩ NP-hard; halting is NP-hard but undecidable.
- Saying "P ≠ NP is proved". Fix: it is open; most believe P ≠ NP.
- Propagating a constant past a reassignment or into a join where another path gives a different value. Fix: only when one constant definition reaches the use.
- Deleting an assignment whose right side has a side effect (a call, I/O). Fix: only side-effect-free useless assignments are dead.
- Deleting a "dead" instruction that has a label. Fix: a label means something may jump there; it is reachable.
- Running peephole across a label. Fix: windows must stay inside one basic block.
- Folding `1/0` or overflowing values. Fix: leave run-time errors to run time.
- Confusing unreachable code (never runs) with useless assignment (runs, but result unused).
- Writing that testing proves the compiler correct. Fix: testing shows bugs exist, never that none remain.
- Forgetting that strength-reducing `x / 4` to `x >> 2` is exact only for unsigned or non-negative x.

## Practice

**Q1.** Optimise fully, naming each step: `p = 3; q = p + 2; r = q * p; s = r - 15; if s goto L; u = r * 4; return u; L: return 0` (L reached only from the `if`).

<details><summary>Answer</summary>

| Step | Code |
|---|---|
| propagate p, fold | `q = 5` |
| propagate q, p, fold | `r = 15` |
| propagate r, fold | `s = 0` |
| propagate s | `if 0 goto L` → never jumps → delete; L block unreachable → delete |
| propagate r, fold | `u = 60` → `return 60` |
| useless assignments | delete p, q, r, s, u |

Final: `return 60`.

</details>

**Q2.** Apply peephole optimisation and say how many instructions remain:

```text
ST  a, R1
LD  R1, a
MUL R2, R1, 4
J   L2
L2: ADD R3, R2, R1
```

<details><summary>Answer</summary>

Delete `LD R1, a` (redundant after the store). `MUL R2, R1, 4` → `SLL R2, R1, 2` (strength reduction). `J L2` jumps to the next instruction → delete.

```text
ST  a, R1
SLL R2, R1, 2
L2: ADD R3, R2, R1
```

**3 instructions** remain.

</details>

**Q3.** Classify: (a) checking whether a token stream parses under an LR grammar; (b) 3-colouring an interference graph; (c) deciding whether line 50 of any program is reachable; (d) verifying a proposed Hamiltonian path.

<details><summary>Answer</summary>

(a) P (LR parsing is polynomial; every CFL is in P). (b) NP-complete (k-colourability, k ≥ 3). (c) undecidable (Rice's theorem), hence NP-hard but not in NP. (d) P: checking a certificate is polynomial; that is exactly why HAMPATH is in NP.

</details>

**Q4.** Explain with the instructor's example why the order "constant propagation before dead-code elimination" matters.

<details><summary>Answer</summary>

`int debug = 0; if (debug) log("x");` — DCE first sees a branch on a variable and removes nothing. Propagation first rewrites it to `if (0) log("x")`; then DCE removes the unreachable call. So the output of one pass changes what the next can do; compilers use a tuned fixed order or repeat passes to a fixed point.

</details>

**Q5.** An optimiser bug makes some programs print different results at -O2. Name two testing techniques that would catch it and one tool for each.

<details><summary>Answer</summary>

Differential testing: compile at -O0 and -O2, run both, compare outputs. Program-generating fuzzing: Csmith generates random valid C programs, compiled at different levels and compared; C-Reduce shrinks the failing program. After fixing, add the reduced program to the regression suite.

</details>

## One-day revision

**Optimisation = same meaning, faster or smaller.** Behaviour change = bug.

**Peephole:** slide a small window over final code; match patterns; replace; repeat. Patterns: redundant load after store, redundant store after load, `x+0`/`x*1`, unreachable after jump, jump-to-jump, jump to next, strength reduction, machine idiom (`x=x+1` → `INC x`). Runs after code generation, before assembly.

**Strength reduction:** `x*8` → `x<<3` (`SLL R1,R1,3`), `x*2` → `x+x`, `x/4` → `x>>2` (unsigned), loop `t=4*i` → `t=t+4`.

**Dead code:** unreachable (never runs: after `goto`/`return` with no label, `if (0)`) vs useless assignment (runs but result never read: variable not live after it). Only provably dead code is removed; reachability is undecidable.

**Folding:** `3*4` → `12` at compile time. **Propagation:** `a=5; b=a*2` → `b=5*2`. **Copy propagation:** after `x=y`, use y. **Interaction:** propagate → fold → propagate … → DCE; repeat. Mini: `a=5; b=a*2; c=b+0; d=c*1; e=d-a; return e` → `return 5`.

**P/NP:** P = ∪ₖ TIME(nᵏ), solvable fast (sorting, PATH, CFLs, lexing, LR parsing, liveness). NP = polynomial-time verifier with certificate c (Sudoku, HAMPATH) = decided by nondeterministic poly-time TM. NP-complete = NP ∩ NP-hard (SAT, graph colouring). NP-hard may lie outside NP (halting). P ⊆ NP; P = NP open; any NP-complete in P ⇒ P = NP.

**NP-hard compiler tasks:** register allocation (graph colouring), optimal instruction scheduling, optimal instruction selection on DAGs, superoptimisation.

**Heuristic:** fast rule of thumb, usually good, no guarantee (biggest items first in suitcase; Chaitin colouring).

**Limits:** undecidable (Rice), intractable (NP-hard), missing run-time info ⇒ compilers are sound but incomplete, conservative, trade compile time/size/speed/debuggability.

**Phase ordering:** `int debug = 0; if (debug) log("x");` — DCE first removes nothing; propagation first enables removal. Use fixed tuned order or iterate to a fixed point.

**Pipeline:** Lexer → Parser → Semantic → IR → machine-independent opt → code gen (selection, scheduling, reg alloc) → peephole → assembler/linker.

**Testing:** per-phase unit tests through each phase's interface; regression suite of every past bug (plus performance); differential testing (-O0 vs -O2); fuzzing (front-end random bytes; Csmith valid programs); C-Reduce; sanitizers. Testing shows bugs, never their absence.

- **Exam:** Optimise a block: propagate, fold, repeat, then remove unreachable code and useless assignments; name each optimisation and check against the original.
- **Exam:** Predicted 2.5-mark puzzles: after folding, propagation and DCE, what does the function return, or how many instructions remain?
- **Trap:** Never delete an assignment with a side effect (a call, I/O), or a "dead" instruction that has a label.
- **Trap:** Propagate a constant only when one constant definition reaches the use, never past a reassignment or a conflicting join.

## Two-hour revision

- Peephole = small sliding window + pattern replace (redundant LD/ST, x+0, unreachable after goto, jump-to-jump, ×2ⁿ → shift).
- Unreachable code never runs; useless assignment runs but is never read.
- Folding computes constants at compile time; propagation substitutes known constants; they feed each other, then DCE cleans up.
- P = solvable fast; NP = checkable fast (certificate); NP-complete = NP ∩ NP-hard (SAT, colouring); NP-hard may be undecidable (halting); P ⊆ NP; P = NP open.
- Register allocation, scheduling, instruction selection, superoptimisation are NP-hard → heuristics.
- Three limits: undecidable, intractable, missing information → sound but incomplete.
- Phase order matters (`debug` example) → fixed order or fixed point.
- Testing: unit per phase, regression, differential, fuzzing (Csmith), reduction (C-Reduce).
- **Exam:** Name the optimisation beside each change, repeat propagate and fold until nothing changes, and check against a hand run of the original.
- **Trap:** Running peephole across a label: windows must stay inside one basic block.
- **Trap:** `x / 4` → `x >> 2` is exact only for unsigned or non-negative x.

## Thirty-minute revision

- Peephole: look at 2–3 instructions, replace a wasteful pattern, repeat.
- `x*8` → `x<<3` is strength reduction.
- Unreachable = never runs; useless = result never used.
- Fold (3*4 → 12), propagate (a=5 ⇒ use 5), repeat, then delete dead code.
- P ⊆ NP; NP = quick to check; NP-complete = SAT, graph colouring; halting = NP-hard, undecidable.
- Perfect optimiser impossible: undecidable + NP-hard + no run-time info → heuristics, sound but incomplete.
- Propagation before DCE (`if (debug)`).
- Regression = keep old bugs as tests; differential = -O0 vs -O2; fuzzing = random inputs.
- **Exam:** Peephole answer: check redundant load/store, identities, unreachable after jump, jump-to-jump, strength reduction; stop when a full pass changes nothing.
- **Trap:** Testing shows bugs exist, never that none remain; don't write that testing proves the compiler correct.
