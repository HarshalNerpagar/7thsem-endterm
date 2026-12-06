# Block 06 walkthrough v2 plan: bottom-up parsing (SLR, CLR, LALR)

Folder `lessons/05-bottom-up/` (topic `bottomup`). This block has no
`blueprint.md`, so this plan also does the blueprint's job: what the exam
asks, where the learner starts, the concept order, and how every concept is
built on the stage. Phase D's cold-review fixes are listed at the end.

Sources used: `subjects/compiler-design/notes/06-bottom-up.md`,
`research/teacher-style.md`, the old `lesson.js` (55 steps), the two
mid-sem papers in `sources/assessments/`, Lecture 13
(`sources/lectures/Lecture 13 - Lecture19.pdf`) and Lecture 11
(`sources/lectures/Lecture 11 - Lec16.pptx.pdf`, pp. 9–14 on handles).

## 1. What the exam asks

Both written mid-sems gave **10 of their 15 marks** to one LR table.

| Paper | What is printed | What is asked | Marks |
| --- | --- | --- | --- |
| Mid-Sem Set A Q1 (`sources/assessments/CD MidSem 2026 Written Set A.docx.pdf`, pp. 1–3) | "(1) S → 0 T (2) S → E 2 (3) S → F 1 (4) T → E 1 (5) T → F 2 (6) E → A (7) F → A (8) A → ε"; "The LR(1) automaton for this grammar given below" (States 0–13); a blank table whose GOTO part is filled | "Using the LR(1) automaton, construct the (canonical) LR(1) parsing table for the grammar (number the productions as given). GOTO values are already filled. From the table, justify that the given grammar is (canonical) LR(1)." | 10 |
| Re-Mid Set B Q1 (`sources/assessments/CD MidSem 2026 Written Set B_2023.pdf`, pp. 1–3) | the matched/open if-else grammar, "(1) S → M (2) S → O (3) M → i M e M (4) M → u (5) O → i T (6) T → M e O (7) T → S"; "FOLLOW(S) = {$} FOLLOW(M) = {e,$} FOLLOW(O) = {$} FOLLOW(T) = {$}"; "The LR(0) automaton for this grammar" (I0–I11); GOTO filled | "derive the SLR(1) (simple LR(1)) parsing table. Number the productions as given. GOTO values are already filled. Justify from the parsing table whether the grammar in question is SLR(1)." | 10 |

Expected working, from the notes and `research/teacher-style.md` §4–§6:

- the ACTION cells `sN` (shift, go to state N), `rN` (reduce by rule N),
  `acc`, and blanks for errors;
- a one-sentence justification: every cell holds at most one entry, so there
  is no shift-reduce or reduce-reduce conflict, naming the one interesting
  state (Re-Mid B I6; Mid-Sem A States 6 and 9);
- possibly a Stack | Input | Action trace, stack top on the RIGHT (Lecture 13
  p. 17 and p. 20 work `( )` and `id*id+id`; p. 30 leaves `ccdcd` as an
  exercise);
- possibly building the item sets yourself, which the L13 exercises do. The
  end-sem format is unknown, so the walkthrough teaches the construction too.

The instructor's own objects: the expression grammar
`E → E+T | T, T → T*F | F, F → (E) | id` and the trace of `id*id+id`
(L13 pp. 18–20), `S → (S)S | ε` (L13 pp. 15–17), `S → L = R | R` (L13
p. 22), `S → CC, C → cC | d` with CLR 10 states and LALR merges 36/47/89
(L13 pp. 30–37), and `S → aAd | bBd | aBe | bAe` (L13 p. 39). Her wording:
"Leaves to Root, Instead of Root to Leaves" (L11 p. 9), "states contain
productions with dots … Such productions are called items" (L13 p. 3),
"[A → XY•Z] indicates that the parser has seen a string derived from XY"
(L13 p. 8), "Every SLR(1) grammar is unambiguous, but there are many
unambiguous grammars that are not SLR(1)" (L13 p. 22), LALR "Will not
introduce shift-reduce conflicts, because shifts do not use lookaheads – May
introduce reduce-reduce conflicts" (L13 p. 38).

## 2. The beginner's starting point

Knows, from blocks 04–05:

- grammar rules, terminals and non-terminals;
- derivations, including leftmost and rightmost;
- the parse tree;
- the LL(1) parser's stack, with `$` at the bottom and the top on the right;
- FIRST and FOLLOW sets, and that `$` ends the input.

Has met that LL(1) cannot use left-recursive rules such as `E → E + T`.

Does not know: shift, reduce, handle; items and the dot; closure; GOTO;
states as item sets; any LR table; lookaheads; cores. Has never filled an
LR table and cannot tell `s3` (a state) from `r3` (a rule).

## 3. Concepts in teaching order

| # | Concept | Needs |
| --- | --- | --- |
| C1 | Build the tree from the leaves: shift, reduce, handle | parse tree, rightmost derivation, stack (b04–05) |
| C2 | Items: the dot as "you are here" | C1 (a rule's right side is glued once it is all seen) |
| C3 | Closure: every rule you might be starting | C2 |
| C4 | GOTO: move the dot over one symbol | C3 |
| C5 | The canonical LR(0) collection for the expression grammar | C4 |
| C6 | The SLR table: shift, GOTO, accept, reduce under FOLLOW | C5, FOLLOW (b05) |
| C7 | Running the table: the SLR trace of `id * id + id` | C6, C1 |
| C8 | Conflicts, and `L = R` where SLR fails | C6 |
| C9 | Exam pattern 1: Re-Mid B SLR table (one blank) | C6, C8 |
| C10 | LR(1) items: a lookahead on every item | C8, FIRST (b05) |
| C11 | The CLR table: reduce only under the item's lookahead | C10 |
| C12 | Exam pattern 2: Mid-Sem A CLR table (learner does it with support) | C11 |
| C13 | LALR: merge states with the same core | C11, C12 |
| C14 | Recap and the exam card | all |

The faded worked example runs twice:

- **SLR:** the expression table fully worked (C6) → Re-Mid B with every row
  worked except row 6, which is the Check (C9).
- **CLR:** `S → CC` fully worked (C11) → Mid-Sem A, where each step starts
  with "your turn: write row N" and the hint, and the next reveal shows the
  answer (C12).

The Recap's exam card is the recipe for any LR table question.

Left out on purpose:

- the Yacc/Bison file, PLY and the build commands (old steps 50–54). The
  lead's scope for this block does not list them, and block 03 teaches the
  Lex/Yacc files;
- ambiguous-grammar precedence tables (old step 48), a low-probability topic
  per `teacher-style.md` §7.

These stay in the notes and the old lesson.

## 4. Each concept

Engine state numbers match the instructor's for the expression grammar, `S → (S)S | ε`,
`S → CC` (CLR and LALR), `L = R` (LR(0)) and Re-Mid B. **Mid-Sem A differs**:
the engine discovers states in another order. The verifier maps the paper's
states to the engine's by comparing item sets:

| Paper | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Engine | 6 | 7 | 8 | 9 | 12 | 13 | 5 | 4 | 3 | 11 | 10 |

### C1 Build the tree from the leaves

- **Core idea:** start from the tokens and keep replacing a group that
  matches a rule's right side by the rule's left side, until only the start
  symbol is left.
- **Analogies considered:**
  - Lego from the manual, backwards: pick up a brick, snap when the bricks
    in hand match a part;
  - a family tree built from the grandchildren upward;
  - a jigsaw puzzle.

  **Chosen:** Lego, because it has both moves: pick up a brick (shift) and
  snap a group together (reduce).
- **Example:** the instructor's expression grammar, numbered (1)–(6), on
  `id + id`.
  - **Why:** LL(1) had to rewrite `E → E + T`. Starting from the leaves needs
    no rewrite.
  - **Build 1 (tree stage):** the three leaves are visible. Nodes appear
    bottom-up: F over the first id, then T, then E; F and T over the second
    id; then the root E over E + T.
  - **Builds 2–3 (elements):** the stack on the left (top on the right), the
    input on the right ending in `$`.
    - Each "push" flies an input chip onto the stack.
    - Each "glue" slides the matching chips together into the left side's
      chip.
    - The rule used is shown beside the stack.
    - Nine moves, then stop.
- **Name it:**
  - bottom-up parsing, shift, reduce;
  - handle, accept, LR parser (L for left-to-right, R for a rightmost
    derivation in reverse; the reductions read upward are
    `E ⇒ E + T ⇒ E + F ⇒ E + id ⇒ T + id ⇒ F + id ⇒ id + id`).
- **Watch out:** a right side on top is not always the handle. With `E + T`
  on the stack, the T matches `E → T`, but reducing it gives `E + E`, which no
  rule can finish. The handle is the whole `E + T`.
- **Check:** the stack is `E + id` and the input is `$`. What is the next
  move? (Reduce F → id.)
- **Exam line:** a Stack | Input | Action table, top on the right; the
  reductions are a rightmost derivation in reverse.

### C2 Items: the dot

- **Core idea:** a dot inside a rule marks how much of it is already on the
  stack.
- **Analogies:** a bookmark; a metro map's "you are here" dot; a progress
  bar. **Chosen:** the metro map, which has a route with stations passed and
  stations to come.
- **Build:** `E → E + T` with the dot flying slot to slot (•E + T,
  E • + T, E + • T, E + T •), one reveal each, saying what has been seen.
  The last one says "the whole right side is on the stack: glue it now".
  Then `F → id` gives two dot positions, and `E′ → E` is added on top.
- **Name it:** item (LR(0) item), complete item, augmented grammar
  (`E′ → E`, whose complete item means "the whole input is one E").
- **Watch out:** an ε-rule `A → ε` has exactly one item, `A → •`, and it is
  already complete. This is the trap behind Mid-Sem A's r8 in State 0.
- **Check:** how many items does `T → T * F` give? (4.)

### C3 Closure

- **Core idea:** if the dot is just before a non-terminal B, you might be at
  the very start of any B rule, so add `B → •γ` for every B rule. Repeat
  until nothing new appears.
- **Analogies:**
  - "make tea": you are also at the start of boiling water, and so at the
    start of filling the kettle;
  - opening a folder and its sub-folders.

  **Chosen:** tea, because the plans nest just like E, T, F.
- **Build:** I0 of the expression grammar, item by item.
  - Show `E′ → •E` and mark the symbol after the dot.
  - Add the E rules, then (from `E → •T`) the T rules, then the F rules.
  - The last pass adds nothing: `•(` and `•id` are terminals, and the E
    rules are already in.
  - A reason label beside each new group says which dot caused it.
- **Name it:** closure, kernel item, state (a closed item set, named I0, I1,
  …).
- **Watch out:**
  - a dot before a terminal adds nothing;
  - each rule is added once, even when two items ask for it (`E → •E + T`
    asks for E again).
- **Check:** what does closure add to `{T → T * • F}`? (The two F items.)

### C4 GOTO

- **Core idea:** after reading symbol X, take every item with the dot just
  before X, move the dot past X, then take the closure.
- **Analogy:** the "you are here" pin moves one station along every route
  whose next station is X. The analogy from C2 is reused, so this concept
  has no separate Picture scene.
- **Build 1:** GOTO(I0, E): mark the two items with `•E`, and the dots slide.
  The result is I1 (closure adds nothing).
- **Build 2:** GOTO(I1, +) is `E → E + • T`. Closure adds the T and F rules,
  giving I6.
- **Build 3:** GOTO(I6, F) is `{T → F•}`, which is exactly I3. Draw an arrow
  to the old state; do not make a new one.
- **Name it:** GOTO(I, X).
- **Watch out:** compare the whole set before numbering a new state.
  GOTO(I4, T) = `{E → T•, T → T•*F}` = I2.
- **Check:** GOTO(I2, *) when `I2 = {E → T•, T → T • * F}`.

### C5 The canonical LR(0) collection

- **Core idea:** repeat GOTO from every state on every symbol after a dot. A
  new set gets the next number, and a known set just gets an arrow. Stop
  when nothing new appears.
- **Analogies:**
  - mapping a building door by door;
  - discovering a metro network.

  **Chosen:** the building. Every room gets a number the first time you
  enter it.
- **Build (automaton stage, layout found by a no-overlap search):**
  - I0 alone;
  - I0's five arrows to I1–I5;
  - I1 + → I6 and I2 * → I7;
  - I4: E → I8, plus its back arrows (T → I2, F → I3, ( → I4, id → I5);
  - I6: T → I9 and I7: F → I10, plus their back arrows;
  - I8: ) → I11 and + → I6, and I9: * → I7.

  That gives 12 states and 22 arrows.
- **Name it:** canonical LR(0) collection, LR(0) automaton. The item lists
  of all 12 states appear as a text list.
- **Watch out:** arrows also come from closure items. I4's T arrow comes from
  `E → •T`.
- **Check:** from I6, where does the arrow on F go? (I3.)
- **Exam line:** both mid-sems printed the automaton, so learn to read it;
  the L13 exercises ask you to build it.

### C6 The SLR table

- **Core idea:** one row per state.
  - ACTION columns hold terminals and `$`; GOTO columns hold non-terminals.
  - A terminal arrow i → j on a gives `sj`; a non-terminal arrow gives j in
    GOTO.
  - `E′ → E•` gives `acc` under `$`.
  - A complete item `A → α•` gives `rN` under every token in FOLLOW(A).
- **Analogy:** a timetable, where you find your row and column and read the
  instruction. It is concrete enough, so there is no Picture scene.
- **Build (12-row text grid):**
  - Pass 1, shifts: row 0, then rows 1–2, rows 4/6/7, then rows 8–9.
  - Passes 2–3: the GOTO numbers, then acc.
  - Pass 4, reduces, with the FOLLOW sets on stage:
    - rows 3, 5, 10 and 11;
    - row 2 (r2 under `+ ) $`, but s7 stays alone under `*`);
    - row 9.
- **Name it:** LR parsing table, ACTION, SLR(1). sN, rN and acc are named
  inside it.
- **Watch out:** `s` + state number, `r` + rule number. r2 means rule (2)
  E → T, not state 2. GOTO cells are plain numbers.
- **Try it:** the grammar widget's FIRST/FOLLOW tab on the expression
  grammar, to see the FOLLOW sets used.
- **Check:** ACTION[9, )] given I9's items and FOLLOW(E). (r1; the trap
  option r9 mixes in the state number.)

### C7 Running the table: the SLR trace

- **Core idea:** read ACTION[top state, next token].
  - **Shift:** push the token and the new state.
  - **Reduce:** pop the right side (its symbols and their states), then push
    the left side and GOTO[exposed state, left side]. The input stays.
- **Build (three scenes, one row per reveal, 14 rows from `lrTrace`):**
  - stack chips with grey state chips, top on the right;
  - input chips;
  - a lookup line `ACTION[s, a] = …`;
  - the written rows appearing underneath;
  - matching ids across scenes, so the stack carries over.
- **Name it:** configuration, with the instructor's interleaved layout
  `0 T 2 * 7`.
- **Watch out:** an ε-reduce pops nothing. In `( )` with the paren grammar,
  ACTION[2, )] = r2 (S → ε) pushes S and GOTO[2, S] = 3 and does not move
  the input.
- **Check:** the next stack after r3 on `0 T 2 * 7 F 10` (answer: `0 T 2`).

### C8 Conflicts and `L = R`

- **Core idea:** a cell that would get two entries means the parser cannot
  decide, so the grammar is not SLR(1).
- **Build 1:** `S → L = R | R`.
  - I2 = `{S → L • = R, R → L •}`; the arrow on `=` gives s6.
  - R → L• is rule (5), and FOLLOW(R) = { =, $ } because
    `S ⇒ L = R ⇒ * R = R`.
  - So [2, =] gets s6 and r5: a shift-reduce conflict.
- **Build 2:** Mid-Sem A's grammar under SLR. The LR(0) state
  `{E → A•, F → A•}` with FOLLOW(E) = FOLLOW(F) = {1, 2} puts r6 and r7 in
  both columns: a reduce-reduce conflict. This prepares for C12.
- **Name it:** conflict, shift-reduce conflict, reduce-reduce conflict.
- **Watch out:**
  - an s and an r in one row but different columns is fine (expression row
    2);
  - a conflict does not mean the grammar is ambiguous. `L = R` is
    unambiguous (L13 p. 22).
- **Try it:** FIRST/FOLLOW tab on `L = R`, to find `=` in FOLLOW(R).
- **Check:** `{T → T • * F, E → T •}` with FOLLOW(E) = { +, ), $ }: is there
  a conflict? (No.)

### C9 Exam pattern 1: Re-Mid B (one blank)

- **Why:** what the paper printed, and the 10 marks.
- **Build 1:** the given grammar and FOLLOW sets, with the automaton on the
  automaton stage. The loop on I4 is marked.
- **Build 2 (text grid):**
  - shifts: rows 0, 4 (loop) and 9 get s4 and s5;
  - row 6 is left blank on purpose;
  - acc in row 1.
- **Build 3:** reduces under FOLLOW in rows 2, 3, 5, 7, 8, 10 and 11, one
  reason line each.
- **Name it:** dangling else. The grammar's matched/open split removes it,
  which is why `e` can never follow a complete S.
- **Check (the blank):** row 6 for `I6 = {M → i M • e M, T → M • e O, S → M •}`.
- **Exam line:** the finished table and the justification naming I6.

### C10 LR(1) items

- **Core idea:** each item carries a token, its lookahead, and a complete
  item reduces only when the next token is that lookahead.
  - The lookahead of a new item is FIRST of what follows the non-terminal
    in its parent item, followed by the parent's lookahead.
  - GOTO copies lookaheads unchanged.
- **Analogies:**
  - a parcel label ("deliver only to …");
  - a ticket valid for one stop;
  - a luggage tag.

  **Chosen:** the parcel label: reduce only if the next token matches it.
- **Build 1:** I0 of `S → CC`.
  - `[S′ → •S, $]` gives `[S → •CC, $]`.
  - After the first C comes `C $`, and FIRST(C $) = {c, d}, so the items are
    `[C → •cC, c/d]` and `[C → •d, c/d]`.
- **Build 2:** I2 gets lookahead $ only. I3 and I6 have the same items with
  different lookaheads, so they are two states. The collection has 10 states
  where LR(0) has 7, shown on the automaton stage.
- **Name it:** LR(1) item, lookahead.
- **Watch out:** the lookahead is not FOLLOW. FOLLOW(C) = {c, d, $}, but
  `[C → d•, $]` in I7 reduces on $ only.
- **Check:** Mid-Sem A State 0, `[S → • E 2, $]`. Which lookahead do E's
  items get? (2.)

### C11 The CLR table

- **Core idea:** the same passes as SLR, but `[A → α•, a]` puts rN only
  under a.
- **Build 1 (10-row text grid, `S → CC`):**
  - shifts and GOTO quickly;
  - then the reduces: r3 in row 4 under c, d; r3 in row 7 under $ only;
    r1 in row 5; r2 in rows 8 and 9.
- **Build 2:** `L = R` again in CLR. I2 is
  `{[S → L • = R, $], [R → L •, $]}`, so s6 goes under `=` and r5 under `$`
  only: the conflict is gone (14 states).
- **Name it:** canonical LR(1) (CLR(1)) table.
- **Watch out:** in a CLR question you never need FOLLOW. The lookahead
  printed after the comma is the column, and `c/d` means two columns.
- **Check:** where does r2 go for I9 = `[C → cC•, $]`? ($ only.)

### C12 Exam pattern 2: Mid-Sem A (the learner does it with support)

- **Why:** what the paper gave, and the "justify canonical LR(1)" ending.
- **Build scenes (support pattern):**
  - each reveal pair is "your turn: row N, look at …" followed by the
    answer and its reason;
  - rows 0 and 2: the ε item `A → •, 1/2` is complete, so r8 goes under 1
    and 2, plus s2 in row 0;
  - rows 3, 4 and 5;
  - States 6 and 9: the same two items with the lookaheads swapped;
  - the rest and acc.
- **Name it:** core (States 6 and 9 share one). This sets up C13.
- **Watch out:** State 9 is State 6 flipped, so do not copy row 6 into row
  9.
- **Check:** ACTION[9, 1]. (r7.)
- **Exam line:** the full table and the justification sentence.

### C13 LALR

- **Core idea:** LALR merges CLR states with the same core and takes the
  union of their lookaheads. It has the size of the LR(0) machine and a
  lookahead-based reduce. Yacc and Bison build LALR(1).
- **Analogies:**
  - merging duplicate phone contacts and keeping both notes;
  - merging twin folders.

  **Chosen:** contacts.
- **Build 1:** the pairs I3/I6, I4/I7 and I8/I9 slide together into I36,
  I47 and I89, with unioned lookaheads.
- **Build 2:** the LALR table on the table stage (7 rows). s3/s6 → s36,
  s4/s7 → s47, GOTO 8/9 → 89. Row 47 gets r3 under c, d and $.
- **Name it:** LALR(1).
- **Watch out:** merging never adds a shift-reduce conflict but can add a
  reduce-reduce one. Merging Mid-Sem A's States 6 and 9 puts r6 and r7 under
  both 1 and 2, so that grammar is LR(1) but not LALR(1).
- **Check:** ACTION[47, $]. (r3.)
- **Exam line:** the power order LR(0) < SLR < LALR < CLR.

### C14 Recap and the exam card

There are three screens:

- **Recap 1:** shift and reduce; items, closure and GOTO; the collection.
- **Recap 2:** the three table rules and the two conflicts.
- **Exam card:** the recipe for any LR table question, worth 10 marks.

## 5. Where a "try it" widget earns its place

The engine's widgets are the tokenizer, regex, dfa and grammar (FIRST/FOLLOW,
LL(1)) widgets. None of them shows LR items or tables. The grammar widget's
FIRST/FOLLOW tab earns its place twice:

- **C6:** see the FOLLOW sets that the SLR reduces use;
- **C8:** find why `=` sits in FOLLOW(R) and edit the grammar to see it go.

**Wished for:** an LR tab on the grammar widget, built on the engine's
`lr0` / `slr` / `lr1` / `clr` / `lalr` / `lrTrace`. With it, the learner
could type a grammar and watch the items, the automaton, the table and a
trace.

## 6. How the block ends

After C9 and C12, the learner has:

- seen a full SLR table built pass by pass (C6);
- filled the one blank row of the real Re-Mid B paper (C9);
- seen a full CLR table built (C11);
- done the real Mid-Sem A paper row by row with a hint before each answer
  (C12).

The C14 exam card is the recipe to use on a fresh paper:

1. Number the rules.
2. Terminal arrows give sN, and `S′ → S•` gives acc.
3. Complete items give rN: under FOLLOW for SLR, under the item's own
   lookahead for CLR and LALR.
4. Check every cell for two entries.
5. Write the one-sentence justification naming the interesting state.

## 7. Phase D: cold self-review fixes

A cold read of `walk.json` only (all 108 scenes' reveal text, checks and stage
text), done after `verify_walk.mjs` passed. Each finding and its fix:

1. Stack chips vanished between scenes. In c01-build3 and c07-build2/3 the
   E/T/state chips that were already on the stack started hidden, so the
   stack read `+ id` instead of `E + id`. `srElements` now clears `hidden`
   for every element on the stack or still in the input. The verifier now
   checks the visible stack after every reveal against `GE.lrTrace`.
2. c04-name showed "GOTO(I0, E) = I1" on the stage before the term was
   bolded. The three examples now appear with the bold reveal.
3. Too many words in ten build scenes (up to 114). Trimmed to 90 or fewer
   without dropping a step: c01-build2, c02-build, c03-build, c05-build2,
   c06-build1, c08-build1, c10-build1, c10-name, c13-build1, c14-exam.
4. c11-name said "canonical LR(1)" before bolding CLR(1); c13-picture said
   "LALR" before its Name-it scene. Reworded both.
5. c09-build2 said I4 and I9 "hold the same two kinds of item", which is
   vague. Now: they also have dots before `i` and `u`.
6. c12-build4's side panel was labelled "States 7, 8, 10, 11" but showed
   only three items. Label fixed.
7. Block C4 had no Hinglish cue. Added one to c04-build3 ("Purana set mila?
   Naya number nahi, sirf arrow.").
8. Several labels were wider than their boxes (c05-name set lines, Re-Mid
   panel, FOLLOW lines, exam card). Widened, moved or shortened; the
   Re-Mid FOLLOW sets now sit under the rule list.

Left as is, on purpose: 16 sentences of 26 to 37 words remain, mostly the
exam lines, where the instructor's full justification sentence is the point.
