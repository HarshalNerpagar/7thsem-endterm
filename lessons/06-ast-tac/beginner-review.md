# Block 07 walkthrough: cold beginner and correctness review

Date: 2026-12-07. The reviewer first read spec §2–§4 and a text dump of
`walk.json` (every reveal, move, check and stage label), as a student who
knows grammars, parse trees and LR parsing but has never seen an SDD, a type
checker or TAC. Each stage was played reveal by reveal. Then the reviewer read
the b01 and b04 reviews, the syllabus (lines 87–103), both Contest 2 papers,
and Lecture 19 pp. 7, 12–14 and Lecture 23. Fixes were made in
`build_walk.mjs` only. `walk.json` was regenerated, `verify_walk.mjs` passes,
and `web: npm run check` passes.

## Verdict

The block is accurate and well ordered. Every Contest 2 answer in it matches
the paper, and every worked table matches the lecture. The arc covers every
syllabus line for this block: parse tree vs AST, syntax noise, static and
dynamic checks, type expressions and constructors, the two kinds of
equivalence, widening, typing rules, TAC forms and operands, temporaries, TAC
for expressions, leaders and blocks, and IR for if, if-else, while, for and
do-while. A learner who finishes it can:

- annotate a parse tree bottom-up (c02, `5 + 3 * 4` → 17);
- write TAC for an expression and count temporaries (c07);
- translate if, if-else, while, for, do-while, `&&`, break and continue with
  labels, each checked by a run on small numbers (c11–c12);
- find leaders with the three rules, cut blocks and draw the flow graph (c13).

The largest gap was producing **quadruples and triples for a fresh
expression**. The walk showed only the lecture's table and never said how the
copy `a = t5` becomes a triple. The exam line also told the learner that arg2
is empty for the copy, which is false for triples. Both are fixed.

## Independent re-derivations (by hand, then compared with the file)

All of the following match the file and the sources.

- **TAC for `a = b * -c + b * -c`**: t1 = minus c; t2 = b * t1;
  t3 = minus c; t4 = b * t3; t5 = t2 + t4; a = t5 (Lecture 19 p. 7).
- **Quadruples** (op, arg1, arg2, result): (0) minus c – t1; (1) * b t1 t2;
  (2) minus c – t3; (3) * b t3 t4; (4) + t2 t4 t5; (5) = t5 – a. This matches
  Lecture 19 p. 12.
- **Triples** (op, arg1, arg2): (0) minus c; (1) * b (0); (2) minus c;
  (3) * b (2); (4) + (1) (3); (5) = a (4). This matches p. 13. In the copy
  row, arg2 is **not** empty.
- **Indirect triples**: 35–40 → (0)–(5), same six rows (p. 14).
- **DAG code**: t1 = minus c; t2 = b * t1; t5 = t2 + t2; a = t5 (p. 7, the
  lecture keeps the name t5).
- **DAG, Set A B4** `(a+b)*(a+b)-(a+b)`: leaves a, b; one `+`; `*`(3,3);
  `-`(4,3) = **5**. The plain tree has 5 operators and 6 leaves, so 11.
- **DAG, Set B B2** `(p-q)*(p-q)+(p-q)/r`: leaves p, q, r; one `-`; `*`, `/`,
  `+` = **7**. The plain tree has 6 operators and 7 leaves, so 13.
- **Set A B2**: 1000 + (6 − 1) × 4 = **1020**.
- **Set B B4**: 2000 + (2 × 5 + 3) × 4 = 2000 + 52 = **2052**.
- **Set A B1**: four binary operators, so **4** temporaries.
- **Lecture 23 leaders**: jumps at 9, 11, 17 → targets 3, 2, 13 (rule 2);
  after-jump lines 10, 12 (rule 3; 17 is last); with line 1: **1, 2, 3, 10,
  12, 13**. The blocks are B1 = 1, B2 = 2, B3 = 3–9, B4 = 10–11, B5 = 12 and
  B6 = 13–17. The loops are {B3}, {B6} and {B2, B3, B4}. All of these match
  the lecture text.
- **Other checks**: `2 * 3 + 4` → 10; AST of `x * (y + z)` → 5 nodes;
  A[10] at base 500, low 1, width 2 → 518; if-else trace a = 1, b = 5 → m = 4
  (−4 without the goto); while with n = 3 → s = 3; for 1..10 → 55; the
  break/continue loop → 1 + 2 + 4 + 5 + 6 + 7 = 25; the if-else leaders
  → 1, 2, 5, 7.
- **Contest 2 MCQs used**: Set A Q1 (Array), Q3 (Triples), Q4 (before
  execution), Q5 (child types first), Q6 (vacuously L-attributed), Q7
  (Equivalent), Q8 (inherited action before the symbol), Q9 (option B). Set B
  Q1 (all of these) and Q4 (jump to false exit), and match items A, C and E.
  All of them agree with the file.

## Problems found and fixed

Lost or misled (could cost marks):

1. **c08-exam said arg2 is empty "for minus and for the copy".** This is true
   for quadruples only. The triple for the copy is `= a (4)`. The scene now
   gives a recipe for a fresh expression: write the TAC and number it from
   (0); quadruples copy each line into four fields; triples drop the result
   field and write `(k)` wherever row k's temporary was used, so the copy
   becomes `= a (4)`; indirect triples add the pointer list.
2. **c08-build3 never explained why `a` sits in arg1 of row (5).** A beginner
   reads arg1 as an operand. The scene now says that in the copy, a goes in
   arg1 and `(4)` in arg2, because there is no result field to hold a. The
   explanation is marked amber.
3. **c10-name wrote `A[i] = base + …`.** That reads as "the value of A[i]
   equals". The stage now says `A[i] is at base + (i − low) × width`, and the
   same for B[i][j]. The text now says "one-dimensional (1-D)", the paper's
   word, instead of "one-row".
4. **c10-exam covered only 0-indexed 2-D arrays.** It now adds: if the
   indexes start at 1, subtract 1 from i and from j first.
5. **c09-check hint "operators + unique leaf operands"** (the paper's own
   phrase) invites counting all six operators, which gives 9, a number that
   is not among the options. The hint is now "count each shared node once".
   The exam card's "unique leaves + operators" now says "unique operators".
6. **c13-build1 used `goto (3)` straight after c08 taught that `(2)` means
   "the result of row 2".** The scene now adds: "Here `goto (3)` means go to
   line 3."
7. **c11-build2 said "lines 2 to 4 run and line 4 goes to L2"**, but the stage
   has no line numbers. The trace now names the steps: the then part runs
   (t1 = 4, m = 4), then `goto L2` skips the else part.
8. **c14-recap1 said inherited attributes come "from the parent or a left
   sibling".** That conflates "inherited" with "L-attributed". It now says
   "the parent or a sibling (only a left sibling in an L-attributed SDD)", as
   c03-name does.

Smaller fixes:

9. c02-build1: the root `L` and the rule `L → E n` appeared with no
   explanation until the SDD table two scenes later. The first reveal now
   says what L is.
10. c03-build: the declaration grammar was never shown before its rules were
    used. The first reveal now lists `D → T L`, `T → real`,
    `L → L₁ , id | id`.
11. c05-build1: "The rule gives real" at the `*` referred to the rule for `+`.
    It now says "The same rule, used for `*`".
12. c04-name1: "sound" and "strongly typed" were dropped in without context.
    They are now framed as exam phrases with a plain meaning. They are not
    bolded, because they are not glossary terms.
13. c08-build4: the numbers 35–40 looked meaningful. The scene now says the
    lecture happens to start the list at 35.
14. c13-build2: "Line 17 is the last line" is now "Nothing comes after 17, the
    last line", so the rule 3 reasoning is explicit.

## Left as is (with reasons)

- **c03-check repeats c03-watch.** The watch-out shows
  `D → T { L.in = T.type } L`, then the check asks where that exact action
  goes. It is a recall check, not a transfer check. Every other placement
  question either changes the rule or becomes ambiguous ("anywhere before Z"),
  so the check stays. Practice should ask a fresh placement.
- **There is no fresh-expression exercise for quadruples or triples inside
  the walkthrough.** The spec puts production work in the Practice stage. The
  new c08-exam recipe gives the blank-page procedure. Practice should include
  one fresh expression with a unary minus and a final copy.
- **c05-check (`a + c`) is close to c05-build1's `*` step.** It checks
  exactly what was just taught, as the spec asks.
- **The Set B match D widening item** is not quoted in c05-exam. The c05 scenes
  already teach "promote the int before the mixed operation". Adding the item
  would push the scene past 90 words.
- **Long-sentence warnings in the exam lines** (26–32 words) are verify
  warnings, not errors. They are list-like exam instructions.

## Verify output

```
walk.json: 14 concepts, 119 scenes, 50 glossary terms
scenes by kind: why 13, picture 10, build 37, name 16, watchout 13, check 13, exam 14, try 1, recap 2
checks + try-its: 14/119 = 11.8%
(a) schema + layout: 119 scenes simulated reveal by reveal; 1 automaton layout checked
(b) facts recomputed: 230
(c) text lint: 119 scenes, 50 terms checked for use before naming
OK: all checks pass
```

`cd web && npm run check` → `check: ok`.
