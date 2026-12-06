# Block 05 walkthrough v2: plan

Written before any JSON, per `research/walkthrough-v2/block-brief.md` Phase A.
The binding rules are in `research/walkthrough-v2/spec.md`. Every set, table
cell and trace row below was computed with `assets/grammar-engine.js` (see
`verify_walk.mjs`, which recomputes them from `walk.json`).

## 1. What the exam asks

- **No supplied paper has asked for an LL(1) table directly.** Checked across
  all five forms (`subjects/compiler-design/notes/past-papers.md`, summary
  table). This is the honest starting point.
- **Re-Mid Set B Q1, 10 marks** (`sources/assessments/CD MidSem 2026 Written Set B_2023.pdf`, pp. 1–2)
  prints the left-factored matched/open if-grammar
  `S → M | O, M → iMeM | u, O → iT, T → MeO | S` and **gives the FOLLOW sets**
  `FOLLOW(S) = {$}, FOLLOW(M) = {e, $}, FOLLOW(O) = {$}, FOLLOW(T) = {$}`, then
  asks for an SLR table. The engine reproduces those four FOLLOW sets. The same
  grammar is **not LL(1)**: M[S, i], M[T, i] and M[T, u] each hold two rules.
  So this block's FOLLOW skill is already being used on a paper, and the grammar
  is a ready-made "left factored is not enough" example.
- **Contest 1 Q1, 5 marks** (`sources/assessments/CD Contest 1 Subjective_2023.pdf`, p. 1):
  `S → XY, X → XX | a, Y → YY | b`, left recursive, so never LL(1).
- **What the lectures drill, so what the end-sem most likely asks**
  (`research/teacher-style.md` §7 ranks "LL(1) work" fourth):
  - Lecture 10 pp. 13–21: the expression grammar
    `E → TE′, E′ → +TE′ | ε, T → FT′, T′ → *FT′ | ε, F → (E) | id`,
    with FIRST (p. 17), FOLLOW (p. 19), the table algorithm (p. 20), the table
    (p. 13) and the trace of `id+id` in columns **stack | input | output** (p. 14).
  - Lecture 10 pp. 11–12: `S → aBa, B → bB | ε` traced on `abba`.
  - Lecture 10 pp. 22–24: LL(1) definition, the three conditions, the dangling-else
    conflict at M[E, e].
  - Lecture 11 pp. 4–8: the two error cases, panic mode with FOLLOW as the
    synchronizing set (`aab`: "missing b, inserted"; `ceadb`: skip to `d`, pop A),
    phrase-level recovery.
- **Expected working** (notes `05-predictive.md`, "How it is asked"): the 5–10
  mark chain (i) remove left recursion, (ii) FIRST and FOLLOW of every
  non-terminal, (iii) the table, (iv) "is it LL(1)? justify from the table" by
  naming a cell, (v) a trace with the stack top on the right. Her justification
  style on both mid-sems is "from the table, justify …".

## 2. The beginner's starting point

- **Knows (block 04):** grammars, terminals and non-terminals, the start symbol,
  leftmost derivations, parse trees, left recursion and its removal formula,
  left factoring, precedence levels E/T/F. **Knows (block 01):** tokens, ε as the
  empty string, sets in curly brackets, a stack as a pile with push and pop.
- **Does not know:** why a parser has to *choose*, what it costs to guess,
  that one peeked token can make the choice, FIRST, FOLLOW, the table, the
  driver loop, conflicts, recovery.
- **Likely weak spots:** ε (a "nothing" that still matters), sets built by
  copying other sets, reversed pushing, top-on-the-right notation.
- Block-04 words are re-named in concept 1 and concept 3 (recap Name-it scenes),
  so the walk's "no term before its Name-it" rule holds and the hover glossary
  covers them.

## 3. Concepts, in teaching order

| # | Concept | Prerequisite |
|---|---|---|
| 1 | Top-down parsing and the cost of guessing | block 04 derivations |
| 2 | Predict with one token: recursive descent | 1 |
| 3 | Make the grammar ready (recap of left recursion, factoring) | 2, block 04 |
| 4 | FIRST: which tokens can start it | 2, 3 |
| 5 | ε lets FIRST pass through (nullable) | 4 |
| 6 | FOLLOW: what can come right after (rules 1 and 2) | 4, 5 |
| 7 | FOLLOW rule 3: copy from the left side | 6 |
| 8 | The LL(1) parsing table, cell by cell | 4–7 |
| 9 | Conflicts and the LL(1) condition (dangling else) | 8 |
| 10 | The driver loop: stack, input, table (trace of `abba`) | 8 |
| 11 | Her trace of `id+id`, row by row | 10 |
| 12 | Errors: empty cells and panic mode | 10, 6 |
| 13 | One full question, start to finish (worked → blank → your turn) | all |
| 14 | Recap and exam card | all |

## 4. Each concept

### 1. Top-down parsing and the cost of guessing
- **Core idea:** the parser starts at S and keeps replacing the leftmost
  placeholder until the leaves spell the input; every time a placeholder has two
  rules it must choose.
- **Analogies considered:** a road trip planned city → street; a family tree
  drawn from the ancestor down; a junction where a wrong turn means driving back.
  **Picked:** no separate picture scene; the backtracking build *is* the wrong
  turn, and saying so in the text is enough.
- **Example and animation:** `S → aBa, B → bB | ε` on `a b b a` (L10 pp. 11–12).
  Tree grows node by node with arrows; the leftmost placeholder is ringed; the
  derivation line under it updates with each step. Then L10 p. 2:
  `S → aBc, B → bc | b` on `abc`: try 1 eats `b c`, a rose "no c left", the
  input un-dims (pointer goes back), try 2 succeeds.
- **Traps:** top-down grows from the leaves; backtracking is cheap.
- **Check:** what the parser did after try 1 failed (it moved back and tried
  `B → b`).

### 2. Predict with one token: recursive descent
- **Core idea:** if the rules of a placeholder begin with different tokens,
  peeking at the next token picks the rule. No guess, no going back.
- **Analogy considered:** railway enquiry clerk; a receptionist sending you to
  a desk by the form you hold. Kept for concept 8 (the chart).
- **Example and animation:** her `proc A` for `A → aBb | bAB` (L10 p. 6), line
  by line; then the ε-case of `A → aA | bB | ε` (L10 p. 7) as a teaser for
  FOLLOW ("a token that can come right after A").
- **Traps:** a procedure "calls" a terminal; ε is "when nothing else fits".

### 3. Make the grammar ready
- **Core idea:** `E → E + T` makes proc E call itself before reading anything,
  and both E-rules start with the same tokens. Rewrite first.
- **Example and animation:** the call chain `E() → E() → E()` grows while the
  input pointer stays on `id`; then the rewrite to `E → TE′, E′ → +TE′ | ε`,
  `T → FT′, T′ → *FT′ | ε` line by line, with the old lines dimmed.
- **Watch out:** writing `A → A′β`, or forgetting `| ε`.

### 4. FIRST
- **Core idea:** for each placeholder, list the tokens its strings can begin with.
- **Analogies:** first words of a question (who/what/why); a shop sign;
  the first letter of a dictionary section. **Picked:** first words of a question.
- **Animation:** rules on the left, one set row beside each rule (labelled
  `start(F)` until Name-it renames it `FIRST(F)`). Chips fly **out of the rule
  text** into the set: `(` and `id` from F; `*` and ε from T′; `+` and ε from E′.
  Then FIRST(T) and FIRST(E) chips fly from the F row and T row (copying), with
  the reason "F never vanishes, so stop".
- **Traps:** putting ε in FIRST(T); adding `*` to FIRST(T).
- **Check:** FIRST(X) for `X → yX | z` (no ε when no rule is ε).

### 5. ε lets FIRST pass through
- **Core idea:** if the front symbol can vanish, look at the next one too; ε
  joins only if everything can vanish.
- **Example:** `S → AB, A → aA | ε, B → bB | c` (new example, engine-checked).
  Chips: a from FIRST(A) (ε left behind), then b, c from FIRST(B).
- **Traps:** stopping at a nullable symbol; copying ε along.
- **Check:** `X → YZw, Y → y | ε, Z → z | ε` gives {y, z, w}.

### 6. FOLLOW, rules 1 and 2
- **Core idea:** the ε-rule is used when the next token is one that can come
  right after the placeholder; list those tokens.
- **Analogies:** words that can follow "the" (noun or adjective, never a verb);
  people allowed to stand behind you in a queue. **Picked:** words after "the".
- **Animation:** `$` drops into FOLLOW(E); `)` flies out of `F → (E)`; `+` flies
  from FIRST(E′) into FOLLOW(T) with a teal "never ε"; `*` into FOLLOW(F).
  Rows labelled `after(E)` until Name-it.
- **Traps:** ε in FOLLOW; `$` in FIRST.

### 7. FOLLOW rule 3
- **Core idea:** when B is the last thing in `A → αB`, or everything after B can
  vanish, whatever follows A follows B.
- **Animation:** copies fly down: FOLLOW(E) → E′; FOLLOW(E) → T (because E′
  vanishes); FOLLOW(T) → T′; FOLLOW(T) → F. The sets end as her p. 19.
- **Watch out:** FOLLOW(T) = {+} only.
- **Try it:** the grammar widget on the expression grammar (add `| num` to F).
- **Check:** FOLLOW(M) for the Re-Mid Set B grammar ({e, $}, as printed on the paper).

### 8. The table
- **Core idea:** answer every "this placeholder, this lookahead → which rule?"
  in advance, in a chart.
- **Analogy:** railway enquiry chart (row = train, column = ticket shown).
- **Animation:** tiny 2 × 3 grid first (`S → aBa`, `B → bB`, `B → ε` under
  FOLLOW(B) = {a}), then her 5 × 6 table in two scenes. Each reveal: the row
  head and column heads ring, the cell is `set`, and a reason line underneath
  shows the FIRST or FOLLOW set that justified it.
- **Traps:** an ε column; placing an ε-rule by FIRST.
- **Check:** where `T′ → ε` goes.

### 9. Conflicts and the LL(1) condition
- **Core idea:** a cell with two rules means the parser cannot decide; then the
  grammar is not LL(1).
- **Animation:** her if-grammar grid; FOLLOW(E) = {$, e} computed; `E → eS`
  fills M[E, e]; `E → ε` arrives at the same cell, which turns rose.
- **Watch out:** the Re-Mid B grammar is left factored, yet M[S, i] holds two rules.
- **Try it:** the LL(1) widget on the if-grammar (remove `| ε` to see the clash go).
- **Check:** `S → Ac | d, A → d | ε` → conflict at M[S, d].

### 10. The driver loop
- **Core idea:** a stack holds what is still to be matched; each step either
  expands the top using the table or matches a token.
- **Animation:** live stack chips (top on the right) and input chips (consumed
  dim, lookahead ringed) move together; each trace row appears as its step runs;
  a lookup line shows `M[B, b] = B → bB`.
- **Traps:** pushing in reading order; an expansion moving the input.
- **Check:** stack after expanding `T → FT′` on `$E′T` is `$E′T′F`.

### 11. Her `id+id` trace
- 13 rows in three build scenes, with the same live stack and input.
- **Check:** next output on `$E′T′` with input `+id$` (`T′ → ε`).

### 12. Errors
- **Core idea:** an empty cell, or a terminal on top that does not match, is a
  syntax error; panic mode skips input to a FOLLOW token, or pretends a missing
  terminal was inserted.
- **Animation:** `id + * id` stops at the empty M[T, *]; `aab` "missing b,
  inserted"; `ceadb` strikes `e`, `a` until `d ∈ FOLLOW(A)`, then pops A.
- **Analogy:** losing your place reading aloud: skip to the next full stop.

### 13. One full question
- Worked: the hook question on the expression grammar, parts (i)–(iv) as a
  one-page answer.
- With a blank: part (v), the `*` rows of `id+id*id` (rows 11–14), each one a
  "write it first" reveal.
- Your turn with support: `S → (L) | a, L → L , S | S` (Notebook §2.16): each
  reveal asks for one part on paper, then shows it.
- **Check:** which cell holds `L′ → ε` (M[L′, )]).

## 5. Where a try-it widget earns its place

- After FOLLOW (concept 7): the `ff` panel, so the learner can change F and
  see which FIRST and FOLLOW sets move.
- After conflicts (concept 9): the `ll1` panel on the if-grammar, where the rose
  cell is the whole point.
- No widget for traces: the engine widget has no trace tab. The stage trace
  plays that role.

## 6. How the block ends

Concept 13 builds the full exam answer in three levels of support (worked,
blank, faded), and concept 14 gives the recap and the exam card. The learner
should then do the practice paper question from a blank page.

## Phase D: cold self-review (fixes)

I re-read `walk.json` alone, as a beginner who had seen nothing else, scene by
scene with the stage texts beside each reveal. Fixed in `build_walk.mjs`:

- **Greek letters with no plain reading.** c03-name now says what α and β are
  ("the part that repeats", "how A can start"); c04-name says α is any string
  of grammar symbols; c05-name reads Y₁Y₂…Yₖ as "a string of symbols"; c06-name
  reads `A → αBβ` as "α before B and β after it".
- **Notation before its introduction.** The reason labels in c08-build2 wrote
  `M[E, id]` before c08-name named the table. c08-build1 now introduces the
  cell name in plain words ("We call that cell M[S, a]").
- **A symbol that looks like another.** In her recovery grammar
  `S → AbS | e | ε`, `e` sits next to ε. c12-build now says `e` is a plain token.
- **Jargon in the hover glossary.** "sentential form" removed from the FOLLOW
  set entry; the start-symbol entry no longer mentions FOLLOW before it is taught.
- **A picture that did not match the text.** The lookup line in every live trace
  (`M[T′, +] = T′ → ε`) was set but never made visible; it now appears on the
  first row, and the verifier checks its text after every trace scene.
- **Wrong examples read as facts.** The wrong sets in c05-watch are now inside
  rose trap marks and trap-toned stage elements, so neither a learner nor the
  verifier's claim scanner can take them for the answer.
- **Word budget and pacing.** Seven build scenes were over 90 words; each was
  trimmed by cutting repeated phrasing, not explanation. Two thin scenes
  (c11-build2, c11-exam) gained a sentence that names a pattern ("each `id`
  costs three rows").

Left as is, with reasons:

- Concept 3 recaps left recursion and factoring briefly (block 04 owns them);
  its Name-it scene re-names both so the glossary and lint stay consistent.
- The panic-mode error row is written "Error: skip e, a; pop A", a shortened
  form of her L11 p. 7 wording, so it fits the trace column.
- Match rows say "match a" (her L11 form); c10-exam tells the learner that her
  L10 slide leaves them blank and both are accepted.
