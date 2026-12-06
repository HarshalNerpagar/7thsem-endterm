# Practice bank audit: clarity and formatting

Date: 2026-12-07. Scope: all 166 questions in `subjects/compiler-design/quiz/*.js`, read as a
beginner who has just finished the block. Questions attributed to past papers (Contest 1/2, Mid-Sem,
Re-Mid) belong to the past-paper auditor. They were read, verified where practical and reported
here, but not edited.

**Counts:** 117 OK, 38 fixed, 11 renderer-issue (content OK,
display wrong), total 166. Ids, topics, skills, answers and the file format are unchanged. No
answer key was wrong. Only the shown form of three typed answers changed (grading is
case-insensitive and ignores spaces).

## What made questions hard to read

1. **Data dumped inline.** NFA, DFA and TM transition lists were written as one run-on sentence of
   arrows and semicolons. One prompt said "with table" and showed no table (cd-02-06). Grammars were
   chains of inline chips. These are now real `<table>`s and multi-line `<pre>` blocks.
2. **Missing context.** Some questions referred to things that were not shown: "the same block"
   (cd-09-14), "the running example" (cd-09-15), "the MiniLang grammar" (cd-04-16), `{LOWER}{DIGIT}`
   macros (cd-03-15), "her Thompson NFA" (cd-02-09), and SEEN_GT (cd-02-16). Practice order can be
   shuffled, so every prompt now carries its own data.
3. **Undefined notation.** These appeared without explanation: ▷ ⊔ h and `[x]` in TM configurations,
   the PDA snapshot `(state, input, stack)`, the stack-effect notation, F/P in the precedence item,
   digit-named DFA states, and "her" for the instructor.
4. **Renderer ligatures (R1).** These change what code looks like. See below.

## Verification

- Parsing items were checked with `assets/grammar-engine.js` in node: FOLLOW sets (cd-05-06,
  05-07, 05-16), LL(1) conflicts (cd-05-08 all four options, 05-10, 05-14), the SLR trace of
  `id*id+id` (cd-06-02, 06-09, 06-01's rule 6), the `L = R` SLR conflict that CLR removes (cd-06-14),
  and the LL(1) trace of `id+id` (cd-05-15).
- Ambiguity and language items were checked by counting parse trees with a memoised script:
  cd-04-05 (aaab → 2 trees), cd-04-02 and cd-04-14.
- These were re-derived by hand: subset steps (cd-02-06, 02-12), minimization (cd-02-14, 02-15),
  Thompson state count, the TM step count (cd-08-04), leaders and blocks (cd-07-13, 07-14), and
  liveness and interference edges (cd-09-13, 09-14).
- The bank still loads: 166 unique ids, and `npm run check` passes.

## Renderer issues (web/, not edited)

- **R1. Programming ligatures in mono text.** `web/app/globals.css`, the base-layer rule
  `code, kbd, pre, samp, .sym { font-family: var(--font-mono); font-feature-settings: normal; }`.
  JetBrains Mono keeps its contextual ligatures on, so:
  - `>=` shows as `≥` and `<=` as `⩽`;
  - `|-` shows as `⊢`;
  - `<<`, `||`, `&&`, `==` and `..` are joined.
  cd-03-01 asks about scanning `>` then `=` and shows a single `≥` glyph. cd-01-13 showed `(+⊢)`.
  Fix: add `font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0;` to that rule.
  The same font is used in `styles/notes.css` and `styles/board.css`, so notes and lessons have the
  same problem.
- **R2. The revealed typed answer shows the raw `accept[0]`.** In
  `web/components/quiz/question-card.tsx`, `Answer: <code>{q.accept[0]}</code>` shows the
  key exactly as written. Some keys were written in lower case for matching (`s,x,y` in cd-04-01 and
  `())s` in cd-04-13, both past-paper items), so the shown answer has the wrong case. I fixed the
  keys I own. Either keep accept[0] in display form (authoring rule) or add an optional `display`
  field.
- **R3. Typed answers get generic wrong-answer feedback** (`DEFAULT_TYPED` in question-card.tsx).
  Input questions have no per-mistake feedback at all. That is a format limit worth knowing: the
  34 input items give no specific mistake feedback until reveal.
- Checked and fine: `<pre>` keeps newlines (`white-space: pre`) and is mono; `<code>` and `<table>`
  are mono; nothing overflows at 1440 px; `<pre>` inside option buttons renders well.

## Per-question status

### Block 01

| id | status | note |
|---|---|---|
| cd-01-01 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-02 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-03 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-04 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-05 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-06 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-07 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-08 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-09 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-10 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-11 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-12 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-13 | fixed | The mono font drew `(+\|-)` as a turnstile glyph `(+⊢)` (ligature). Spaced it as `( + \| - )` as a workaround. The ligature bug itself is in the renderer, see R1. |
| cd-01-14 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-15 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-01-16 | fixed | Typed regex: also accepts equivalent answers `[ab]*a`, `(b*a)+`, `(b*a)(b*a)*`. Any correct regex not on the list is still marked wrong. That is a limit of typed regex answers. |

### Block 02

| id | status | note |
|---|---|---|
| cd-02-01 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-02-02 | fixed | The DFA was a run-on line of arrows. It is now a state table with start and accepting states marked. "Trace" is now "run the DFA on". |
| cd-02-03 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-02-04 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-02-05 | OK | past paper (other auditor). Format note: the NFA arrows are inline on one line. A state table would read better, like the fixed cd-02-06. |
| cd-02-06 | fixed | The prompt said "with table" but gave a semicolon list. It is now a real table (– = no arrow), and move then ε-closure is spelled out. The answer is shown with spaces. |
| cd-02-07 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-02-08 | fixed | "her concatenation fragment" assumed the reader knew who "her" was. It now names Thompson's construction (Lecture 04) and says what N(st) means. |
| cd-02-09 | fixed | "Her Thompson NFA" relied on a figure that is not shown. The prompt now states the construction rules, so the count of 11 can be derived. Verified: 0–10 = 11 states. |
| cd-02-10 | OK | past paper (other auditor). Same inline-arrow format as cd-02-05. |
| cd-02-11 | OK | past paper (other auditor). |
| cd-02-12 | fixed | Explains the digit naming (0124 = {q0,q1,q2,q4}) and puts the arrows in a table. "her digit style" removed. Answer 0134 re-derived. |
| cd-02-13 | fixed | "her handwritten DFA table" now names the Lecture 04 handout. Option "The start state 0123" had no context; the prompt now says that the handout DFA starts at 0123. |
| cd-02-14 | fixed | Transitions are a table, not a run-on arrow list. The prompt now asks "minimize" first. |
| cd-02-15 | fixed | Column heads now read "on a / on b", with start and accepting states marked in the table. Answer 3 re-derived ({1,2},{3},{4}). |
| cd-02-16 | fixed | SEEN_GT was never defined, and "her combined scanner" was used. The prompt now explains the state. `>=` also suffers from R1. |

### Block 03

| id | status | note |
|---|---|---|
| cd-03-01 | renderer-issue | Content OK. R1: `>=` and `>=z` show as one glyph `≥`, which breaks a question about scanning two characters. High priority. |
| cd-03-02 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-03-03 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-03-04 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-03-05 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-03-06 | renderer-issue | Content OK. R1: `<<` ligature. |
| cd-03-07 | renderer-issue | Content OK. R1 is minor here (`/*`). |
| cd-03-08 | renderer-issue | Content OK (7 tokens incl. EOF). R1: `<<` ligature. |
| cd-03-09 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-03-10 | OK | past paper (other auditor). |
| cd-03-11 | OK | past paper (other auditor). Not self-contained: it asks you to "fill the if condition" but shows none of the Lex code. Please add the code skeleton. |
| cd-03-12 | OK | past paper (other auditor). |
| cd-03-13 | OK | past paper (other auditor). Near-duplicate of cd-06-19. |
| cd-03-14 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-03-15 | fixed | Used `{LOWER}{DIGIT}+` macros that are never shown. The three rules are now in a mono block, in their order. |
| cd-03-16 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |

### Block 04

| id | status | note |
|---|---|---|
| cd-04-01 | OK | past paper (other auditor). Reveal shows the key in lower case ("s,x,y"; see R2). Write accept[0] as `S, X, Y`. |
| cd-04-02 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-04-03 | fixed | The revealed answer showed `e+e*id` (lower case E reads as a different symbol). accept[0] is now `E+E*id`; matching is case-insensitive, so grading is unchanged. |
| cd-04-04 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-04-05 | OK | past paper (other auditor). Verified by counting trees: aaab has 2, ab/aab/aabb have 1. The word "witness" is not plain English. |
| cd-04-06 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-04-07 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-04-08 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-04-09 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-04-10 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-04-11 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-04-12 | fixed | The snapshot notation `(q, (), ε)` was not explained. The prompt now names the three fields and says there is no move. |
| cd-04-13 | OK | past paper (other auditor). Reveal shows `())s` in lower case (R2). Write accept[0] as `())S`. |
| cd-04-14 | OK | past paper (other auditor). Verified: ()() and (()) are not generated, and (())() is. |
| cd-04-15 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-04-16 | fixed | Asked about "the MiniLang grammar" without showing it, and "nearest the start symbol" was hard to read. The four Boolean rules are now shown and the wording is plain. R1: `\|\|` and `&&` ligatures. |

### Block 05

| id | status | note |
|---|---|---|
| cd-05-01 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-05-02 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-05-03 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-05-04 | fixed | Feedback for option 4 ("left-recursive in spirit") was vague. It now names the formula and says why c or a d could not repeat. |
| cd-05-05 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-05-06 | fixed | The grammar was 5 inline chips. It is now a multi-line mono block. FOLLOW(F) = {+,*,),$} verified with grammar-engine. |
| cd-05-07 | fixed | The grammar is now a mono block, and the prompt says that B's rules do not matter. FOLLOW(B) = {g,f,h} verified. |
| cd-05-08 | OK | Verified with grammar-engine: only option 4 has LL(1) conflicts (M[S,a], M[S,b]). |
| cd-05-09 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-05-10 | OK | Verified: the only conflict is M[A,a]. |
| cd-05-11 | OK | past paper (other auditor). Grammar inline. A mono block would help. |
| cd-05-12 | fixed | The grammar is now a mono block, and the question says it is about + and *. |
| cd-05-13 | fixed | F and P were undefined, and the relations were not named. The prompt now states the meaning of right-associative and names `<· =· ·>` and the F/P levels. R1: `>=`-like sequences in feedback. |
| cd-05-14 | fixed | The grammar is now a mono block, with i/t/e/C meanings. Conflict at M[E,e] verified. |
| cd-05-15 | fixed | Needed the LL(1) table, which was not shown. Now shows the grammar and the two cells needed. The row was verified against an ll1Trace of id+id. |
| cd-05-16 | fixed | The grammar is now a mono block, and top-on-right is stated. FOLLOW(A) = {b,d} verified. |

### Block 06

| id | status | note |
|---|---|---|
| cd-06-01 | fixed | The explanation used "rule 6 = F → id" but the prompt never said so. The rule is now given. |
| cd-06-02 | OK | Verified against an lrTrace of id*id+id (0 2 7 10 → 0 2). |
| cd-06-03 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-06-04 | fixed | Plain-text grammar is now a mono block. |
| cd-06-05 | OK | past paper (other auditor). Not self-contained: the Re-Mid B grammar is not shown, and I4 has to be known. Please add the grammar and I4. |
| cd-06-06 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-06-07 | OK | past paper (other auditor). |
| cd-06-08 | OK | past paper (other auditor). |
| cd-06-09 | OK | Verified with lrTrace. |
| cd-06-10 | OK | past paper (other auditor). Only two numbered rules of the Mid-Sem A grammar are shown, and "1/2" (two lookaheads) is never explained. |
| cd-06-11 | OK | past paper (other auditor). Uses `.` for the dot where the rest of the bank uses `•`. |
| cd-06-12 | OK | past paper (other auditor). Same `.` vs `•` mix, and the `1/2` lookahead notation is unexplained. |
| cd-06-13 | OK | past paper (other auditor). |
| cd-06-14 | fixed | The numbered grammar was one run-on line. It is now a mono block, and "two actions in one cell" is stated. The SLR conflict at (2,=) and CLR having none were verified with grammar-engine. |
| cd-06-15 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-06-16 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-06-17 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-06-18 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-06-19 | OK | past paper (other auditor). accept list misses `gcc -o result y.tab.c lex.yy.c`. Near-duplicate of cd-03-13. |

### Block 07

| id | status | note |
|---|---|---|
| cd-07-01 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-07-02 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-07-03 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-07-04 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-07-05 | renderer-issue | Content OK. R1 is minor (`..`). |
| cd-07-06 | OK | Partly past-paper (related Contest 2), left to the other auditor. |
| cd-07-07 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-07-08 | OK | past paper (other auditor). |
| cd-07-09 | OK | Partly past-paper (related Contest 2), left to the other auditor. |
| cd-07-10 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-07-11 | OK | past paper (other auditor). |
| cd-07-12 | OK | past paper (other auditor). |
| cd-07-13 | renderer-issue | Content OK (leaders 1,2,3,10,12,13). R1: `<=` shows as `⩽`. |
| cd-07-14 | renderer-issue | Content OK (5 blocks, re-derived). R1: `>=`, `==` ligatures. |
| cd-07-15 | renderer-issue | Content OK. R1: `<=` shows as `⩽` in the prompt and options. |
| cd-07-16 | renderer-issue | Content OK. R1: `<=` ligature. |

### Block 08

| id | status | note |
|---|---|---|
| cd-08-01 | OK | past paper (other auditor). |
| cd-08-02 | fixed | δ rules were a run-on line, and ▷, ⊔ and h were undefined. They are now a mono block with a symbol key and the rule "one step writes or moves". |
| cd-08-03 | OK | past paper (other auditor). |
| cd-08-04 | fixed | Same as cd-08-02: rules in a mono block, symbol key, "each ⊢ is one step". 6 steps re-derived. |
| cd-08-05 | fixed | "Example 3:" had no context or symbol key. Now has rules in a mono block, symbols defined and the tape shown. |
| cd-08-06 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-08-07 | OK | Partly past-paper (related Contest 2), left to the other auditor. |
| cd-08-08 | OK | Partly past-paper (related Contest 2), left to the other auditor. |
| cd-08-09 | OK | past paper (other auditor). |
| cd-08-10 | OK | past paper (other auditor). |
| cd-08-11 | OK | past paper (other auditor). |
| cd-08-12 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-08-13 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-08-14 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-08-15 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-08-16 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |

### Block 09

| id | status | note |
|---|---|---|
| cd-09-01 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-09-02 | OK | past paper (other auditor). |
| cd-09-03 | OK | past paper (other auditor). |
| cd-09-04 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-09-05 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-09-06 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-09-07 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-09-08 | OK | past paper (other auditor). |
| cd-09-09 | OK | Partly past-paper (related Contest 2), left to the other auditor. |
| cd-09-10 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-09-11 | fixed | Options were 3–4 instructions on one line separated by `;`. Each is now a multi-line mono block, and the prompt says what LD/ST/ADDI do. |
| cd-09-12 | renderer-issue | Content OK. R1: `>=` ligature. |
| cd-09-13 | fixed | Cosmetic only: the revealed answer is now written `s, c, x`. Live set re-derived. |
| cd-09-14 | fixed | Said "for the same block" but the block was on another question; practice order can be shuffled. The block is now inline, with the edge rule. 9 edges re-derived. |
| cd-09-15 | fixed | "In the running example" now shows the block and says why x, a, b, c form a clique. |
| cd-09-16 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-09-17 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-09-18 | fixed | Stack-effect notation `(a b → …)` was never explained. The prompt now defines it with the ADD example. |
| cd-09-19 | fixed | Options are now multi-line mono blocks instead of `;` chains. |

### Block 10

| id | status | note |
|---|---|---|
| cd-10-01 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-02 | fixed | The window was `ST a, R0 / LD R0, a`, with the slash easy to misread as code. It is now a 2-line mono block with a comment on what each instruction does. |
| cd-10-03 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-04 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-05 | fixed | Slash-separated code is now a mono block. |
| cd-10-06 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-07 | renderer-issue | Content OK. R1: `<<` ligature. |
| cd-10-08 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-09 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-10 | fixed | Jargon "reachability-undecidable" rewritten in plain words. |
| cd-10-11 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-12 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-13 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-14 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-15 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
| cd-10-16 | OK | Self-contained, one defensible answer, feedback names the specific mistake. |
