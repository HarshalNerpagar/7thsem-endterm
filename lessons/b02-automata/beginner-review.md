# Block 02 walkthrough: cold beginner and correctness review

Date: 2026-12-07. I first read only spec §2–§4 and `walk.json`, as a student
who knows block 01 (strings, languages, regex) but has never seen an
automaton or the film. I played every stage reveal by reveal from a text dump
of the elements and moves. Then I read the b01, b04 and b06 reviews, Contest 1
Q2 (`sources/assessments/CD Contest 1 Subjective_2023.pdf`, p. 2) and Lecture 04
pp. 10–19 (`sources/lectures/Lecture 04 - Notes.pdf`). I made fixes in
`build_walk.mjs` only, regenerated `walk.json`, and ran both checks:
`verify_walk.mjs` passes, and `web: npm run check` passes.

## Verdict

The arc is sound and close to the paper. It starts with one decision on a
tiny machine (`beat1`: one arrow, one symbol). It uses a teal fill for the
DFA state and a gold pulse for the arrow, and it states the
"decide after the last symbol" rule early and often. A learner who finishes
it can do Contest 1 Q2 alone on paper. The walkthrough covers each part:

- the ε-closure column;
- the DFA start as the closure of the NFA start;
- rows of the form ε-closure(move(T, a));
- + on every set that holds an accepting state;
- the drawing;
- state meanings, L and the regex;
- the ε test that separates `a*` from `a+`.

Every machine, table and Lecture 04 figure I checked matches the source:

- the p. 13 NFA, the p. 16 DFA `01 / 0124 / 0134` and its L;
- the p. 10 Thompson numbering, with start 6, accept 10 and 7 → 8 → 9 → 10 merged;
- the p. 17 exercise and the p. 19 four-step partition method;
- the printed Contest machine.

Most problems were small. Two would cost marks or cause confusion: a wrong
fact in the Contest scene, and a "her four steps" list in an order that
does not match her slide.

## Hand re-derivation (independent of the engine)

**Two ε-closures.**

- Lecture NFA, q0: q0 –ε→ q1, and q1 has no ε arrow, so `{q0, q1}`.
- Contest NFA, q3: q3 –ε→ q2, q2 –ε→ q4, and q4 has none, so `{q2, q3, q4}`.

Both match the file. Also q1 = {q1, q2, q3, q4}, q2 = {q2, q4} and q4 = {q4}.

**Subset table, Lecture 04 NFA** (edges q0 a,b→q0; q0 b→q2; q0 ε→q1; q1 b→q2, q4;
q2 a→q3; q3 ε→q4; q4 a→q3; accepting q3 and q4):

| T | move a | close | move b | close |
|---|---|---|---|---|
| 01 = {q0,q1} (start) | {q0} | 01 | {q0,q2,q4} | 0124 |
| 0124 | {q0,q3} | 0134 | {q0,q2,q4} | 0124 |
| 0134 | {q0,q3} | 0134 | {q0,q2,q4} | 0124 |

So 0124 and 0134 are accepting, and L = strings over {a, b} with at least one b,
`(a|b)*b(a|b)*`. This matches the file and slide p. 16. I also checked the
c12 practice NFA, which gives 0 / 012 / 03 with only 03 accepting and
`(a|b)*ab`. That matches too.

**Minimization of the 5-state (a|b)*abb DFA** (A: B, C; B: B, D; C: B, C; D: B, E; E: B, C):

- Pass 0: {E} | {A, B, C, D}.
- Pass 1: D on b goes to E, in the other group, so D splits off: {E} {A, B, C} {D}.
- Pass 2: B on b goes to D, now alone, so B splits off: {E} {A, C} {B} {D}.
- Pass 3: A and C both give (B, AC). Nothing splits, so we stop.

The result is AC, B, D and E, the same as the 4-state abb machine. This
matches the file.

**Contest 1 Q2.**

- Start = ε-closure(q1) = {q1, q2, q3, q4} = `1234`. It holds q4, so it is
  accepting (– +).
- move(1234, a) = {q3, q4}, and its closure {q2, q3, q4} = `234` (+).
- move(234, a) = {q3, q4}, which gives 234 again. Stop.
- L is every string of a's including ε, and the regex is `a*`.

This matches the file. A further point that the file was missing: the two
DFA states are equivalent (both accept and both go to 234), so the
minimal DFA has a single state looping on a. The question asks only for "an
equivalent DFA", so two states are a full answer.

**Thompson count for `(a|b)*a`:** 4 + 2 (union) + 2 (star) + 1 (concatenation
merges) = 9. This matches the c08 check.

## Findings and changes

### Fixed (in `build_walk.mjs`)

1. **c13-why, wrong fact.** The text said the Contest NFA "has three ε
   arrows". It has four: q1→q2, q1→q3, q3→q2 and q2→q4. A learner who counts
   three will miss one and get a wrong closure. Now "four ε arrows".
2. **c12-name, steps out of her order.** The title said "her four steps,
   the same as Lecture 04 p. 12", but the list was closure / start / rows / +.
   Slide p. 12 has 1 ε-closure(T), 2 move(T, a), 3 start state and 4 build &
   repeat, with "accepting iff it contains an NFA accept state". The stage and
   text now follow her numbering, with the + rule kept as a teal line under
   step 4. c09-name already used her order, so the two scenes now agree.
3. **No paper method for move and closure of a set (c09-build1/2).** The
   walkthrough built the ε-closure column but never said what it is *for*. On
   paper the fast way is to join the closure entries of a set's members and,
   for a move, join the entries in those rows' symbol column. c09-build1 now
   has a fourth reveal that says this, with the reason in teal. c09-build2's
   first row now reads "rows q0, q1 give move {q0}, close {q0, q1}", so the
   learner sees the method used once.
4. **NFA clone rings could look like double rings (c05-build1, c06-build1).**
   Because of the learner's history, this one matters. The NFA branch marker
   is an amber ring drawn *outside* the state circle, so on a single-ring
   state it looks like a double ring. c05-build1 now says, the first time the
   ring appears, "An amber ring outside a circle marks a clone; it is not a
   double ring." c06-build1 says "Three amber rings" instead of "Three rings".
   The real fix is in the renderer. See "Left" below.
5. **c03-check was recall, not a check.** It asked which string is in
   "contains a 1" but not "ends in 1", and the answer `10` had been worked
   twice just before, in c03-why and c03-build2. The options are now
   `110 / 011 / 1 / 000`, so the learner must run each string. verify still
   proves that exactly one option separates the two languages.
6. **c11-check asked for a token name never taught.** The answer "ID GT NUM"
   used `GT`, but the build only ever emitted `GE`. c11-why now names both
   tokens ("`>` (token GT) and `>=` (token GE)"), and so does the stage label.
7. **c13-build3 adds the minimization point** (see the Contest derivation
   above), so a learner fresh from c10 does not think the 2-state answer is
   wrong. The scene was at the 40-word floor anyway.
8. **c06-build2 explained rows out of order.** It showed the r0 row first and
   explained it last. The reveals now go r0 (with the chain r0 → r1 → r2),
   then r1, then r2 and r3.
9. **Loose wording.**
   - c10-build1 said states differ because "one says yes to ε". A beginner
     reads that as the ε arrow. It now says "if the input ended right
     there, one says yes and the other no".
   - c04-name said "the language is everything that can end in an
     accepting state". It now says "L is every string whose run ends in an
     accepting state".

### Checked and fine

- **ε-closure and subset construction depth.** Every Contest step has
  three things: a Build with cells hidden until each reveal, a Name scene,
  and a watch-out for the two mark-losing slips (no closure of the start,
  no closure after the move). c12 and c13 ask for paper work before each
  reveal, and their table cells really are hidden (`col(...)`/`rowIds`),
  so the practice scenes do not give the answers away.
- **Thompson at the right depth.** It has base, union, star (skip and
  repeat) and concatenation by merging, in her numbering. The exam line
  points to the p. 10 picture. No paper in `sources/` asks for a Thompson
  construction directly, so one concept is enough.
- **Minimization.** It uses her p. 19 partition method and the
  "compare groups, not states" watch-out, worked on the 5-state DFA from
  her p. 17 exercise. Its result ties back to the c04 machine. This is a good
  piece of motivation.
- **Hints.** No check's option text or lead-in states the answer. The
  c12-check lead-in repeats the meaning of `03`, which c12-build3 had
  already given. Turning that meaning into a regex is the skill being checked.

### Left, with reasons

- **Pacing: 112 scenes is long for a block that the learner found hard.**
  The concept count (14) and the check-plus-try share (15%) are within spec.
  I left the structure alone because verify names several of these scenes
  (c02-build2, c13-try) and spec §3 makes Name-it compulsory per concept.
  These are the merges or cuts I would make, in order:
  - **c13-name** ("the three-part answer") repeats c13-exam and c14-exam.
    Fold its one useful line ("give each part its own heading") into
    c13-exam.
  - **c13-try** (a* vs a+) tests the same point as c13-check, which comes
    straight after it. Keep the check and cut the try.
  - **c12-name** repeats c09-name in a practice concept. Keep it only as
    the steps card. Its text is now correct.
  - **c09-picture** (group photo) and **c10-picture** (two clerks) are
    fine, but they are the cheapest pictures to cut if time is short. The
    Build scenes carry these ideas well.
  - **c02-build2** (Run 101) could become the first reveal of c02-name.
- **NFA current set rendering (web change, not made).** A DFA has one teal
  "current" state, while NFA clones are amber `mark` rings at r + 10. The
  learner history says never to let the active state look like a double
  ring. The better design is a teal fill on every state in the current
  set, like the single DFA state, with no extra ring. This needs a
  multi-current trace in `web/components/walk/stage-automaton.tsx` and
  `lib/walk/stage-state.ts`, which is out of scope here. The text warning
  added in fix 4 is the interim measure.
- **c01-build2 r3 and c01-name1 mark the accepting state with an amber
  ring.** This puts a third ring on a double ring at the moment the double
  ring is introduced. It matches the spec rule "amber in text = amber on
  stage", so I left it. The renderer change above would remove it too.
- **c03-build3 shows a state named `dead` before c03-name names "dead
  state".** "dead" is plain English and the lint passes, so I left it.
- **Exam-line warnings** (long highlights in c01/c05/c07/c08/c10/c11-exam)
  are style warnings shared by other blocks, not errors.

## Can a learner do Contest 1 Q2 after this?

Yes. c09 teaches the method on her own Lecture 04 example. c12 repeats it
on a fresh NFA with blanks, and c13 works the printed question step by
step, with a pause before each reveal. Each part is written out as a
three-part answer. The two traps the paper is most likely to punish are
named and checked: starting at {q1} instead of its closure, and writing
`a+` because the accepting start state was missed. The transfer test is a
fresh blank-page conversion in the Practice stage.

## Verify output

```
walk.json: 14 concepts, 112 scenes, 25 glossary terms
scenes by kind: why 13, picture 8, build 35, name 14, check 12, exam 14, watchout 8, try 5, recap 3
checks + try-its: 17/112 = 15.2%
words per explanation scene: min 40, max 90, mean 64
(a) schema + layout: 112 scenes simulated reveal by reveal; 18 machines, 12 tables
(b) facts recomputed: 299 (21 set claims parsed from the text; languages checked on every string up to length 6)
(c) text lint: 112 scenes, 25 terms checked for use before naming
WARN  (11 style warnings: long exam highlights/sentences, c11-why and c13-why long sentences)
OK: all checks pass
```

`cd web && npm run check` ends with `check: ok` (b02: 14 concepts, 112 scenes,
12 checks).
