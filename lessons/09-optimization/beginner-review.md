# Block 10 walkthrough: cold beginner and correctness review

Date: 2026-12-07. The reviewer first read only spec §2–§4 and `walk.json`. The
stance was a student who knows TAC and basic blocks from blocks 07 and 09, but
has never studied optimization, complexity or compiler testing, and has not
seen the film. Every stage was played reveal by reveal from a text dump of each
element and move.

Then the reviewer read the b01 and b04 reviews, the syllabus, the block 10
notes and Contest 2 Sets A and B. Fixes were made in `build_walk.mjs` only, and
`walk.json` was regenerated. `verify_walk.mjs` passes, and so does
`web: npm run check`.

## Verdict

The arc is sound and close to exam-ready. The block runs from optimization
through leaders and blocks, the one-line rewrites, propagation, dead code,
data flow, the DAG, loops, peephole, phase ordering, P/NP, the limits and
testing. Each procedure is built on a small listing, and every rewrite is
checked against a hand run. That hand-run habit is the best mark-saver in the
block.

After the fixes, a learner who finishes the walkthrough can do the following
on paper:

- apply folding, simplification, strength reduction, propagation and DCE to
  fresh TAC, pass by pass (c04, c05 and c10 build a full chain and check one);
- build a basic-block DAG and count its nodes, which is the Contest 2 puzzle;
- compute a liveness table bottom-up;
- find leaders and blocks; this was explained but never practised before the
  fix (see 1);
- write short theory answers on P, NP, NP-hard and NP-complete, the three
  limits, phase ordering and the four kinds of testing.

## Independent re-derivations (by hand, then compared with the file)

All of the following match the file.

- **Leaders of LOOP** (c02, c08):
  - rule 1 gives (1);
  - the targets are (3) (`goto L1`) and (10) (the `if`);
  - the lines after a jump are (4) and (10).
  - So the leaders are {1, 3, 4, 10}. The blocks are B1 (1)–(2), B2 (3),
    B3 (4)–(9) and B4 (10). The edges are B1→B2, B2→B3, B2→B4 and B3→B2. ✓
- **New c02-check listing**:
  - rule 1 gives (1);
  - the targets are (2) (L1) and (5) (L2);
  - the lines after a jump are (3) and (5).
  - So the leaders are {1, 2, 3, 5}. Also run through the verifier's rule
    logic. ✓
- **DAG of Lecture 19's `a = b * -c + b * -c`** (c07):
  - the leaves are b and c;
  - `minus c` is shared by t1 and t3;
  - `b * t1` is shared by t2 and t4;
  - `+` gives t5 and a.
  - That makes 5 nodes against 9 in the tree. The rewritten code is
    t1 = minus c; t2 = b * t1; t5 = t2 + t2; a = t5. ✓
  - Contest 2 counts: Set A (a+b)*(a+b)−(a+b) gives 2 + 3 = 5, and Set B
    (p−q)*(p−q)+(p−q)/r gives 3 + 4 = 7. The c07-check (a+b)*(a+b) gives 4
    (tree 7). ✓
- **Liveness** (c06-build1), bottom-up:
  - after (6): {}
  - before (6): {c}
  - before (5): {a, b}
  - before (4): {b}
  - before (3): {a, b}
  - before (2): {a}
  - before (1): {x, y}
  - d is not live after (3), so (3) is useless. ✓
  - c06-check: live before (2) is {p}. ✓
- **Loop-invariant motion** (c08):
  - Inside (3)–(9), y and z are never assigned, x is assigned once, and
    nothing in the loop reads x before (4). So `x = y + z` is invariant and
    moves before L1.
  - It is also safe when the loop runs zero times, because x is not read
    after the loop.
  - `t1 = 4 * i` is not invariant. Its induction form is t1 = 0 before the
    loop and `t1 = t1 + 4` after `i = i + 1`, which keeps t1 = 4i at the top
    of every trip. ✓
- **Other values**:
  - the Notebook chain returns 5;
  - EX2 gives `return 96`;
  - the c10-check block gives p = 3, q = 5, r = 15, s = 0, so the `if` dies
    and the block returns 60;
  - the c09-check peephole leaves ST, SLL and ADD, so 3 remain;
  - Notebook Q3 leaves 3 lines, or 2 if L1 is deleted;
  - −7/4 = −1 and −7 >> 2 = −2;
  - 2¹⁰ = 1,024, 2³⁰ ≈ 1.07 × 10⁹, 2⁶⁰ ≈ 1.2 × 10¹⁸ and 2¹⁰⁰ ≈ 1.3 × 10³⁰;
  - the HAMPATH route s a b c t uses only real edges.

  All ✓.

## Findings and status

Status: **fixed** = changed in the generator. **left** = kept, with the reason.

### Top problems

1. **Leaders and blocks were never practised.** c02 explained the three rules
   on LOOP and stopped at its exam line. A leader question is one of the
   commonest blank-page tasks, and the exam line itself warns about the "line
   before a goto" trap. **Fixed:** there is a new `c02-check` on a fresh
   six-line listing. Its options cover:
   - the right set;
   - a set that forgets rule 3;
   - a set that picks the line before a goto (the Notebook's trap);
   - a set that adds an ordinary line.

   Each wrong option has its own reason. Checks are now 13 of 102 scenes
   (12.7%).
2. **"Strength reduction via peephole" (a syllabus line) was not taught.** The
   peephole table showed a `times 2ⁿ` row (`MUL R1, R1, #8 → SLL R1, R1, 3`)
   from the first reveal, with no text. `SLL` was never explained, but the
   c09-check's explanation relies on `SLL R2, R1, 2`. **Fixed:** the row is now
   hidden at first. A new reveal in c09-name says "Strength reduction works
   here too: a multiply by 8 becomes `SLL`, shift left, by 3 places", and marks
   the row. The other reveals were tightened to stay within 90 words.
3. **c13-build2 called back to "the join from earlier".** The walkthrough never
   uses the word "join", so a beginner cannot find the example. **Fixed:** the
   text and stage label now say "line (4) of concept 6's two-path block".
4. **`<<` was used before it was explained.** c03-build2 rewrote
   `a = n << 3` one scene before c03-name said what `<<` means. **Fixed:** the
   text now adds "where `<<` means shift left" at that point.
5. **A label explained a rule before that rule was taught.** In c02-build1,
   line (10)'s stage label read "rule 2 and rule 3" at reveal 2, before rule 3
   was introduced. **Fixed:** it reads "rule 2: target of (3)" first and
   changes to "rule 2 and rule 3" with the rule 3 reveal.
6. **c09-build2 said "Two instructions now do the work of seven".** Three lines
   were still on the stage, because `L1: goto L2` stays unless nothing else
   jumps to it. **Fixed:** the text says "Three lines are left of the seven",
   and the label says "7 lines → 3 (2 if nothing else jumps to L1)". This
   matches the notes' answer.

### Smaller fixes

- **c03-why: "do the sum once" for a multiply.** Changed to "work out the
  answer once". **fixed**
- **c03-check hint "how many doublings make 16?".** This was the key step of
  the answer. It is now "Use what you just saw about shifting left and
  doubling." **fixed**
- **NP-hard was described as "as hard as all of NP".** The stage box and the
  classes table said this. Both now say "at least as hard", matching the
  Name-it definition and the notes. **fixed**
- **c12-build1 said "every NP problem converts into them".** The phrase did
  not say how or how fast. It now says "can be converted into them quickly, by
  a block 08 reduction". **fixed**
- **c11-name gave few examples of P.** It now adds lexing and LR parsing to
  sorting and PATH. Notes Practice Q3(a) asks for exactly this
  classification. **fixed**
- **c02-why: "It adds up a value n times" was vague.** It now says "It goes
  round n times". **fixed**

### Left as is

- **The Check answers are mostly option 0.** The player shuffles options
  (`check-card.tsx`, v1 optionOrder), so the position gives nothing away.
- **Scope beyond the syllabus.** CSE, DAG, loop-invariant motion, induction
  variables and reaching definitions are not on the block 10 syllabus list.
  They come from the Notebook §5.11, and the DAG count is a Contest 2 puzzle.
  They are worth keeping. They are taught at the right depth for 1–2.5-mark
  items.
- **Big-O notation and "every CFL is in P" are not taught.** The notes list
  them as instructor definitions, but no assessment asks for them. P is taught
  as "grows like n, n², n³", which is enough for the predicted MCQs.
- **`x ^ 2 → x * x` and `x / 4 → x >> 2` (unsigned) as peephole patterns.**
  The second appears as a watch-out in c03, which is enough.
- **The loop-motion safety condition is stated only as "operands do not
  change inside the loop".** The textbook adds two more conditions: the block
  must dominate the exits, or the target must not be live after the loop.
  Neither the instructor's sources nor the Notebook ask for them, and the
  example is safe either way (see the re-derivation).
- **The c10-build2 "Your turn: say it, then Continue" predicts inside a
  Build.** They test only the step just shown, with the answer in the next
  reveal. This is in the spirit of "explain first, ask after".
- **−7 >> 2 = −2.** Strictly, in C, right-shifting a negative number is
  implementation-defined. Arithmetic shift is the common case. The verifier
  pins this exact sentence, and the trap it teaches (do not use a shift for
  signed division) is right.
- **Five long-sentence warnings remain, all in `[[exam]]` lines.** These read
  as single exam answers, so they were not split.

## Verify output after the fixes

```
walk.json: 14 concepts, 102 scenes, 43 glossary terms
scenes by kind: why 13, picture 8, build 29, name 14, watchout 9, check 13, exam 14, recap 2
checks + try-its: 13/102 = 12.7%
words per explanation scene: min 42, max 90, mean 64
(a) schema + layout: 102 scenes simulated reveal by reveal
(b) facts recomputed: 151 (21 listings run before/after on 40 inputs each)
(c) text lint: 102 scenes, 43 terms checked for use before naming
WARN  c03-exam: long sentence (32 words)
WARN  c07-exam: long sentence (38 words)
WARN  c09-exam: long sentence (26 words)
WARN  c13-exam: long sentence (26 words)
WARN  c14-exam: long sentence (28 words)
OK: all checks pass
```

`cd web && npm run check`: `check: ok`. The optimization walk has 14
concepts, 102 scenes and 13 checks, with no warnings.
