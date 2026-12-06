# Block 05 walkthrough: cold beginner and correctness review

Date: 2026-12-07. The reviewer first read only spec §2–§4 and `walk.json`, as a student
who knows block 04 (grammars, derivations, left recursion, left factoring) but has never
seen FIRST, FOLLOW or LL(1) and has not watched the film. Every reveal, stage element,
check and exam line was read in order, and the stage was rendered mentally move by move.
After that the reviewer read `research/walkthrough-v2/b01-beginner-review.md` and
`research/teacher-style.md`, and compared the panic-mode traces with
`sources/lectures/Lecture 11 - Lec16.pptx.pdf` pp. 5–7 and the recursive-descent slides
with `sources/lectures/Lecture 10 - Lecture 15.pptx.pdf` pp. 5–7. Fixes were made in
`build_walk.mjs` only. `walk.json` was regenerated, `verify_walk.mjs` passes and
`web` `npm run check` reports ok.

## Verdict

The block is strong. Each concept runs why → build → name → (watch out) → check → exam,
and no term is used before its Name-it scene: the build scenes label the sets `start(E)`
and `after(E)` until FIRST and FOLLOW are named. The FIRST rules (c04, c05) and the
FOLLOW rules (c06, c07) are each built on the expression grammar and then stated as
numbered rules, including the ε cases: leave ε behind, step past a nullable symbol, add ε
only if every symbol is nullable, never put ε in FOLLOW, and copy FOLLOW(A) when β is
nullable. Every table cell gets its reason on screen (`why1`/`why2`: FIRST or FOLLOW set
→ cell). The trace convention matches the instructor: `$` at the left, top on the right,
start `$S` / `w$`, columns Stack | Input | Output, the stack shown before each action,
right sides pushed reversed, and the input moving only on a match. The verifier also
checks the `id+id`, `aab` and `ceadb` traces against her slides line by line.

The problems were one stage that would cost marks, two places where a step was asserted
without its reason, one unexplained symbol, and a practice trace that gave away the
column where trace marks are earned.

## Hand re-derivation (independent of the engine)

- **FIRST/FOLLOW, expression grammar.** FIRST(F) = FIRST(T) = FIRST(E) = {(, id};
  FIRST(E′) = {+, ε}; FIRST(T′) = {*, ε}. FOLLOW(E) = {$, )} (start; `F → (E)`);
  FOLLOW(E′) = FOLLOW(E); FOLLOW(T) = {+} ∪ FOLLOW(E) because E′ is nullable;
  FOLLOW(T′) = FOLLOW(T); FOLLOW(F) = {*} ∪ FOLLOW(T). All match c04–c07.
- **Other sets.** `S → AB` example: FIRST(S) = {a, b, c}. c05-check `X → YZw`: {y, z, w}.
  Re-Mid FOLLOW(M) = {e, $}. If-grammar FOLLOW(S) = FOLLOW(E) = {$, e}. c09-check: FIRST(Ac)
  = {d, c}, FOLLOW(A) = {c}, conflict at M[S, d]. Notebook §2.16: FOLLOW(S) = {$, ,, )},
  FOLLOW(L) = FOLLOW(L′) = {)}. All match.
- **Five cells.** M[E′, )] = E′ → ε (FOLLOW(E′)); M[T′, +] = T′ → ε (FOLLOW(T′));
  M[F, (] = F → (E); M[E, e] in the if-grammar = {E → eS, E → ε}; M[L, a] = L → SL′
  (FIRST(SL′) = {(, a}). Expression table: 2 + 3 + 2 + 4 + 2 = 13 filled cells. All match.
- **Five trace rows.** `id+id` row 7: `$E′T+ | +id$ | match +`. Row 11: `$E′T′ | $ | T′ → ε`.
  `id+id*id` row 12: `$E′T′F* | *id$ | match *`. `(a,a)` row 7: `$)L′S, | ,a)$ | match ,`.
  `ceadb` row 4: `$SbdA | eadb$ | Error: skip e, a; pop A`. All match.

No factual error was found in sets, cells or rows.

## Findings by scene

Status: **fixed** = changed in the generator. **left** = kept, with the reason.

### C1 Top-down parsing
- c01-build2 opened with "Her harder example" before any "her" had been introduced.
  **Fixed**: "Your teacher's harder example".

### C2 Recursive descent
- c02-build R4 added the line `else: return (A → ε)` to the procedure for
  `A → aBb | bAB`, and c02-name and c02-exam kept it visible. That grammar has no ε rule;
  her slide p. 6 has no such case. A learner copying the exam-scene procedure would write
  a wrong answer to "write the procedure for `A → aBb | bAB`". **Fixed**: the line now
  reads `other token: return (only if A → ε)` and appears only in c02-build beside the
  `A → aA | bB | ε` sentence. c02-name and c02-exam show her p. 6 procedure without it.

### C3 Make the grammar ready
- c03-why R3 said "both rules of E can begin with `id`" without saying why `E + T`
  starts with `id`. **Fixed**: "(through `F → id`)".

### C4–C5 FIRST
- The rules are applicable alone, including ε pass-through, and the checks test exactly
  them. No change.
- FIRST of a non-terminal as the union over its rules is shown, not stated as a rule.
  **Left**: the build does it rule by rule and c04-exam says "rules starting with tokens
  first, then the copies".

### C6–C7 FOLLOW
- c07-build: a beginner applying rule 3 to `E′ → +TE′` would ask whether E′ copies
  FOLLOW(E′) into itself. **Fixed** in R5: "copies FOLLOW(E′) into itself, which adds
  nothing".
- c07-check (Re-Mid FOLLOW(M)) needs FOLLOW(S) = {$}, which a beginner can only get by
  iterating over the whole Re-Mid grammar. **Fixed**: the prompt now says the paper gives
  FOLLOW(S) = {$}, as Re-Mid Set B did.
- The member order varies (`{+, $, )}` in c07-build, `{+, ), $}` in c07-name). **Left**:
  sets have no order, and c07-name matches her slide.

### C8 The table
- c08-name R2 used `ε ∈ FIRST(α)`. The `∈` symbol is never read aloud anywhere.
  **Fixed**: "If α can produce ε (ε is in FIRST(α))".
- Each cell's reason is clear on stage and in text. No other change.

### C9 Conflicts
- c09-build R1 said "S is followed by E, which starts with `e` and can vanish. So
  FOLLOW(S) = FOLLOW(E) = {$, e}." It never said how FOLLOW(E) gets its members: E is at
  the end of `S → iCtSE` (rule 3). The "can vanish" clause adds nothing here. **Fixed**:
  "add `e` (rule 2). E ends that rule, so FOLLOW(E) gets FOLLOW(S) (rule 3)." The stage
  note now matches.

### C10–C11 Driver loop and traces
- The convention matches the teacher, and verify compares the traces with her slides. No
  change.

### C12 Errors
- c12-build2: the first trace rows expand `S → AbS` on `a` without a reason, and the
  panic grammar's table is never shown. **Fixed**: R1 now gives "(FIRST(AbS) = {a, c})".
- c12-build3 skips both `e` and `a` before stopping at `d`, although M[A, a] = A → a is not
  empty. The textbook (Dragon) version skips only while the cell is blank. Her slide
  (L11 p. 7) skips to the FOLLOW token, and the walkthrough copies her slide exactly.
  **Left**, as the instructor's convention; worth knowing if a learner asks.

### C13 One full question
- c13-build5 ("Your turn: trace (a,a)") showed the stack and input of every row before the
  learner wrote it, so only the Output column was practised. c11-exam says trace marks
  come from the stack column. **Fixed**: rows 4–12 now show `?` in all three columns and
  fill in at each check. The text asks for "all three columns: stack, input and output".
  c13-build2 (the guided `id+id*id` rows) still shows the stack, because the live stack
  view there would give it away anyway. It is labelled as a guided step.
- Left factoring is never practised in this block's chain, but a fresh part (i) may need it.
  **Fixed (partly)**: c13-name now says "In part (i), also left factor any shared start."
  A worked factoring example belongs in Practice or block 04. **Left**.

## Could a learner do a fresh LL(1) question end to end?

Mostly yes. c13-build3 to c13-build5 walk a fresh grammar (Notebook §2.16) through every
part with the answers hidden until each check, and the trace is now hidden in all
columns. Remaining gaps:
1. No worked example combines left factoring with LL(1), for example
   `S → iEtS | iEtSeS | a`.
2. No example of FIRST needing a second pass (mutually dependent non-terminals). FOLLOW
   states "repeat until nothing changes", but FIRST does not. This is rare in her papers.
3. Indirect left recursion is not covered (not in her lectures).
4. The Practice stage should supply a second blank-page grammar. The walkthrough points
   there in c13-exam.

## Verify output after the fixes

```
walk.json: 14 concepts, 92 scenes, 26 glossary terms
scenes by kind: why 13, build 27, name 15, check 10, exam 14, watchout 6, picture 3, try 2, recap 2
checks + try-its: 12/92 = 13.0%
words per explanation scene: min 40, max 90, mean 62
(a) schema + layout: 92 scenes simulated reveal by reveal
(b) facts recomputed: 833 (133 set/cell claims parsed from the text)
(c) text lint: 92 scenes, 26 terms checked for use before naming
WARN  6 long sentences (26–32 words): c03-name, c03-exam, c09-watch, c10-why, c13-build4, c13-name
OK: all checks pass
```

`cd web && npm run check`: ok (its one warning is about `lessons/b04-cfg`).
