# Block 05 blueprint: Predictive parsing (LL(1))

Built from scratch for topic id `b05`. Nothing in `lessons/04-predictive` was reused
or consulted. The method follows `docs/curriculum-design.md`, and the board and
caption rules follow `research/ux-council/unified-spec.md` §5 and §8. Examples
marked "(new example)" in `lesson.js` and the film are not the instructor's.
Every other grammar, table and trace is copied from her slides.

**Syllabus topics** (`sources/syllabus.md`, the two groups after "Toy language
grammar — full consolidation"):

- Recursive descent: non-terminal to procedure mapping
- Token consumption and backtracking
- Direct and indirect left recursion
- Left recursion elimination algorithm
- Left factoring
- FIRST set and FOLLOW set
- ε-production impact on FIRST and FOLLOW
- LL(1) grammar conditions
- Parsing table construction from FIRST and FOLLOW
- Table conflict detection
- Operator precedence encoding in grammar
- Left associativity vs. right associativity rules
- Dangling-else: ambiguity source, resolution strategies
- Predictive parser: driver loop, error recovery

## The six questions

1. **What will the exam ask?**
   - No supplied paper has asked for an LL(1) table yet. `research/teacher-style.md` §7
     ranks "LL(1) work" fourth among likely end-semester types. The reason is that
     L10–L11 teach it with full tables, traces and two panic-mode traces, but no paper
     has used it. This is inference, not evidence of weight.
   - Related past evidence:
     - **Re-Mid Set B Q1** (10 marks) restates a dangling-else grammar "using left
       factoring" and gives its FOLLOW sets.
     - **Contest 1 Q1** (5 marks) is the left-recursive `S → XY, X → XX | a, Y → YY | b`.
   - Expected formats (notes `05-predictive.md`, "How it is asked"):
     - a 5–10 mark chain: remove left recursion, left factor, FIRST/FOLLOW, table,
       "is it LL(1)? justify", then a trace;
     - 1-mark MCQs on definitions (LL(1) meaning, conditions, panic vs phrase level);
     - 2–5 mark short answers (dangling else, recovery).
   - **Hook question** (exam-shaped, built only from her L10 objects, 10 marks):
     for `E → E+T | T, T → T*F | F, F → (E) | id`:
     - (i) remove left recursion (2);
     - (ii) FIRST and FOLLOW of every non-terminal (3);
     - (iii) the LL(1) table (2);
     - (iv) is it LL(1)? justify from the table (1);
     - (v) parse `id+id*id` showing stack, input, output (2).

     It appears in step 1 and film chapter 1, and is solved in steps 47–49 and
     film chapter 13. Her L10 p. 14 trace is `id+id`, which is taught in chapter 11.
     The `*` rows of `id+id*id` are the transfer part.
2. **What must the learner be able to do?** See the objectives table below. Each
   syllabus topic has one recognise, one produce and one explain objective.
3. **In what order do the ideas build?**
   - **Recap from Block 04, under a minute (step 2):**
     - terminals, non-terminals, productions and the start symbol;
     - a leftmost derivation;
     - a stack written `$…` with its top on the right.
   - **Order of the lesson:**
     1. top-down parsing and recursive descent (procedures);
     2. backtracking and why it is avoided;
     3. left recursion: why it loops and how to remove it;
     4. left factoring;
     5. FIRST;
     6. FOLLOW and the effect of ε;
     7. building the table;
     8. LL(1) conditions, conflicts and the dangling else;
     9. precedence and associativity in the grammar;
     10. the driver loop and trace;
     11. error recovery;
     12. the hook, solved;
     13. recap.

     FIRST and FOLLOW come only after the grammar is "made ready", which is her
     L10 p. 3 order. Recursive descent's ε-choice (L10 p. 7) previews FOLLOW.
   - **Anchor:** her expression grammar, from L10 pp. 13–21. Every chapter from
     left recursion to the trace uses it:
     - left recursion turns `E → E+T` into `E → TE′`;
     - its FIRST/FOLLOW, table and `id+id` trace;
     - precedence comes from its levels.
   - **Side examples**, where the anchor cannot show a topic:
     - `A → aBb | bAB` and `A → aA | bB | ε` (L10 pp. 5–7) for procedures;
     - `S → aBc, B → bc | b` on `abc` (L10 p. 2) for backtracking;
     - `S → Aa | b, A → Sc | d` (Notebook §2.10) for indirect recursion;
     - the if-statement and `A → ad | a | ab | abc | b` (Notebook §2.11) for factoring;
     - `S → AB, A → aA | ε, B → bB | c` (new example) and the Notebook §2.13 chain for ε;
     - the dangling else `S → iCtSE | a, E → eS | ε, C → b` (L10 p. 24, L11 pp. 2–3);
     - `S → Ac | d, A → d | ε` (new example) and `S → Aa, A → a | ε` (Notebook §2.14)
       for conflict types;
     - `S → AbS | e | ε, A → a | cAd` on `aab` and `ceadb` (L11 pp. 6–7) for recovery;
     - `id+*id` (new example) for an empty-cell error.
4. **Where do students go wrong?** See the misconceptions table. Each one is a
   predict, a wrong option with feedback, or both.
5. **What picture explains each idea?** See the analogies and visuals table.
6. **How do we know it worked?**
   - 18 checks: MCQ, select-all and typed, with at least one per syllabus topic.
   - 21 walkthrough predicts, 11 of them typed: FIRST/FOLLOW sets, table cells, the
     stack after a move, the E′ and A″ rules.
   - 15 film pause-and-predict beats.
   - Paper: a fresh 10-mark declaration grammar (new example) in the hook's layout,
     with a marked model answer.

## Objectives (R = recognise, P = produce, E = explain)

| # | Syllabus topic | R | P | E |
|---|---|---|---|---|
| T1 | Recursive descent: non-terminal → procedure | Top-down = root first, leftmost derivation | Write `proc A` with `case of the current token` | Why the ε-branch is chosen on FOLLOW(A) |
| T2 | Token consumption and backtracking | "match" moves the input; backtracking rewinds it | Trace `abc` on `S → aBc, B → bc \| b` (two tries) | Why backtracking is avoided (exponential, not used); predictive = one lookahead, no backtracking |
| T3 | Direct and indirect left recursion | Spot `A → Aα` and `A ⇒⁺ Aα` | Find the cycle `S ⇒ Aa ⇒ Sca` | Why `E()` calls itself forever without reading a token |
| T4 | Left recursion elimination | Formula shape `A → βA′, A′ → αA′ \| ε` | Rewrite E and T; the indirect step table | Why A′ must end with `\| ε` |
| T5 | Left factoring | Shared prefix ⇒ one token cannot choose | Two-step factoring of `A → ad \| a \| ab \| abc \| b` | "Delay the decision until after the common part" |
| T6 | FIRST and FOLLOW | ε only in FIRST, `$` only in FOLLOW | All five FIRST/FOLLOW sets of the anchor | Read the three FOLLOW rules off a production |
| T7 | ε-production impact | Nullable symbols pass FIRST and FOLLOW through | FIRST(S) for `S → AB`; FOLLOW(T) needs FOLLOW(E) | Why `A → ε` is placed by FOLLOW, not FIRST |
| T8 | LL(1) grammar conditions | LL(1) = left-to-right, leftmost, 1 lookahead | Apply the 3 conditions to a rule pair | Left-recursive / not factored / ambiguous ⇒ never LL(1); necessary ≠ sufficient |
| T9 | Table construction | Rows = NTs, columns = terminals + `$`; blank = error | Fill the anchor table | Placement rule for each kind of production |
| T10 | Table conflict detection | FIRST/FIRST vs FIRST/FOLLOW | Name the cell (M[E, e], M[S, d]) | "Not LL(1) because M[A, a] holds two rules" |
| T11 | Operator precedence encoding | Lower precedence nearer the start symbol | Which operator is deeper in the tree of `id+id*id` | One non-terminal per level |
| T12 | Left vs right associativity | Left recursion ⇒ left-assoc; right recursion ⇒ right-assoc | 8−3−2 = 3; 2^3^2 = 512 | Equal-precedence relations `·>` both ways (left) / `<·` both ways (right) (L12 p. 8) |
| T13 | Dangling else | M[E, e] holds `E → eS` and `E → ε` | Compute FOLLOW(E) = {$, e} | The three resolutions; "else goes to the nearest if" |
| T14 | Driver loop and error recovery | Four actions; two kinds of error | Trace `id+id` and `id+id*id` in stack · input · output | Panic mode = skip to FOLLOW(A) and pop A, or "missing X, inserted"; phrase level = a routine per blank cell |

## Coverage matrix (every cell filled)

| Topic | Film chapter (number, title) | Walkthrough steps | Predicts (step) | Checks |
|---|---|---|---|---|
| T1 Recursive descent | 2 "Top-down parsing and recursive descent" | 3, 4, 5 | 4 | C1, C2 |
| T2 Consumption, backtracking | 3 "Backtracking, and why we avoid it" | 6, 7, 8 | 6 | C3 |
| T3 Direct/indirect left recursion | 4 "Left recursion" | 9, 12, 13 | 9, 12 | C4, C5 |
| T4 Elimination algorithm | 4 | 10, 11, 12, 13 | 11 | C4 |
| T5 Left factoring | 5 "Left factoring" | 14, 15, 16 | 14, 15 | C6 |
| T6 FIRST and FOLLOW | 6 "FIRST sets" and 7 "FOLLOW sets and ε" | 17–25 | 18, 21, 22, 23 | C7, C8 |
| T7 ε-impact | 6 and 7 | 17, 19, 22, 23, 24, 27 | 19, 22, 23 | C7, C8, C9 |
| T8 LL(1) conditions | 9 "When a grammar is not LL(1)" | 30, 32, 34 | 32 | C11, C18 |
| T9 Table construction | 8 "Building the LL(1) table" | 26, 27, 28, 29 | 27 | C9, C10 |
| T10 Conflict detection | 9 | 31, 32, 34, 48 | 31, 32 | C12 |
| T11 Precedence encoding | 10 "Precedence and associativity" | 35, 37 | 35 | C13 |
| T12 Associativity | 10 | 36, 37 | (film predict; wrong options of C14) | C14 |
| T13 Dangling else | 9 | 31, 33, 34 | 31 | C15 |
| T14 Driver loop, recovery | 11 "The driver loop and trace" and 12 "Error recovery" | 38–46, 49 | 39, 40, 44, 49 | C16, C17 |
| Hook (exam chain) | 1 "By the end" and 13 "The full question, in her layout" | 1, 47, 48, 49 | 49 | paper |
| Recap from Block 04 | 1 | 2 | 2 | C1 |

Film chapters map to walkthrough steps as follows:

| Chapter | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 (recap) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Step | 1 | 3 | 6 | 9 | 14 | 17 | 21 | 26 | 30 | 35 | 38 | 43 | 47 | 50 |

Each teaching chapter ends with an exam-card step, both in the film and in the
walkthrough. The exam-card steps are 5, 8, 13, 16, 20, 25, 29, 34, 37, 42 and 46.
Step 50 is the recap card.

## Misconceptions → where they are fixed

| Misconception | Predict / wrong option | Check |
|---|---|---|
| Top-down builds a rightmost derivation / starts at the leaves | step 3 board | C1 |
| The stack top is on the left (`$E′T` has E′ on top) | step 2 | C16 |
| A procedure "calls" a terminal | step 4 wrong option | C2 |
| The ε-branch is chosen "when nothing else fits" | step 4 | C9 |
| After B → bc fails, the parser gives up | step 6 | C3 |
| Backtracking is efficient / used in practice | step 7 board, film chapter 3 | C3 |
| `E → E+T` consumes `+` before recursing | step 9 | C4 |
| Writing `A → A′β` or forgetting `\| ε` in A′ | step 11 (typed wrong reasons), step 13 card | C4 |
| Indirect recursion is invisible because no rule starts with its own LHS | step 12 | C5 |
| Factoring only one letter, leaving `A′ → b \| bc` | step 15 | C6 |
| FIRST(T) includes ε or `*` | step 18 (typed wrong reasons) | C7 |
| Stopping FIRST at a nullable symbol | step 19 | C7 |
| `$` in FIRST, ε in FOLLOW | steps 21, 22, 23 typed wrong reasons; step 25 card | C8 |
| FOLLOW(T) = {+} only (forgetting E′ ⇒ ε) | step 22 | C8 |
| Placing `E′ → ε` under FIRST / under an ε column | step 27 | C9, C10 |
| Left recursion removed + factored ⇒ LL(1) | step 32 more, step 48 board | C11 |
| Saying "not LL(1)" without naming the cell | step 31, step 34 card | C12 |
| Precedence comes from the order rules are written | step 35 | C13 |
| Right recursion and left recursion give the same grouping | step 36 board, film chapter 10 predict | C14 |
| Dangling else is fixed by left factoring | step 33 | C15 |
| Pushing the right side in reading order | step 39, step 49 | C16 |
| An expansion consumes input | step 40 | C16 |
| Panic mode deletes the stack / stops at the first error | step 44 | C17 |
| Missing terminal → skip input | step 45 board, step 46 card | C17 |

## Analogies and visuals

| Big idea | Analogy (in `more` or the film) | Visual: what moves, what is highlighted, what stays |
|---|---|---|
| Top-down | Planning a trip from the city down to the street | The tree grows from S downward; the leftmost non-terminal glows |
| Recursive descent | One clerk per form type who calls other clerks | `proc A` lines with the current token outlined |
| Backtracking | Taking a wrong turn and driving back to the junction | Input pointer moves forward, then jumps back (rose) |
| Left recursion | A shopkeeper who says "ask me again first" | The call `E() → E() → E()…` stack grows while the input pointer stays still |
| Left factoring | Two bus routes sharing the first stops: choose at the fork | Common prefix boxed, the tails moved into A′ |
| FIRST | Which words can start this kind of sentence | Sets fill bottom-up F → T → E; ε passes through in teal |
| FOLLOW | Which words can come right after this word | The symbol after B is boxed (evidence), then copied into FOLLOW(B) |
| Table | Railway enquiry chart: row = train, column = ticket shown | Row and column headers glow; the rule is copied into the cell |
| Conflict | A chart cell listing two platforms | The cell turns rose with two rules |
| Precedence | Floors of a building: + ground floor, * first floor | Tree for `id+id*id` with `*` deeper |
| Driver | Tick off a to-do list from the top of a pile | Stack (top right), input cursor, M[X, a] cell copied to the output column |
| Panic mode | Losing your place reading aloud: skip to the next full stop | Input cells struck out until a FOLLOW token; A popped |

## Verification

1. **Grammar engine.** Every grammar was run through `assets/grammar-engine.js` in
   Node with `G.analyse` and `G.ll1Trace`:
   - FIRST, FOLLOW, table cells and conflicts;
   - full traces of `id+id`, `id+id*id`, `abba` and `int id , id ;`;
   - the error stops for `id+*id`, `aab` and `ceadb`.
2. **Independent Python script.** A separate script recomputed all sets and tables
   by fixed point. It adds a driver with the Lecture 11 panic-mode rules: skip to
   FOLLOW(A) and pop A, or pop a mismatched terminal and report "missing, inserted".
   It reproduces L11 pp. 6–7 exactly for `aab` and `ceadb`, and it also checked
   `cb` (check C17).
3. **Backtracking.** A small backtracking recursive-descent routine was run on `abc`
   with `S → aBc, B → bc | b`. It fails with `bc`, then succeeds with `b`.
4. **Results, which agree across both tools and with her slides:**
   - **Expression grammar:** FIRST(E, T, F) = {(, id}, FIRST(E′) = {+, ε},
     FIRST(T′) = {*, ε}; FOLLOW(E, E′) = {$, )}, FOLLOW(T, T′) = {+, $, )},
     FOLLOW(F) = {+, *, $, )}. The table has no conflicts. The `id+id` trace has
     13 rows and the `id+id*id` trace has 17 rows.
   - **Dangling else:** FOLLOW(S) = FOLLOW(E) = {$, e}, FOLLOW(C) = {t}, and the
     only conflict is M[E, e].
   - **Other conflicts:** `S → Ac | d, A → d | ε` gives M[S, d].
     `S → Aa, A → a | ε` gives M[A, a]. The unfactored if gives M[S, i].
     The original left-recursive grammar conflicts in M[E, (], M[E, id], M[T, (]
     and M[T, id].
   - **ε examples:** `S → AB…` gives FIRST(S) = {a, b, c}. `X → YZw` gives
     FIRST(X) = {y, z, w} and FOLLOW(Y) = {z, w}. The chain example matches
     Notebook §2.13.
   - **Paper grammar:** FIRST(D) = FIRST(T) = {int, float}, FIRST(L) = {id},
     FIRST(L′) = {,, ε}. FOLLOW(D) = {$}, FOLLOW(T) = {id},
     FOLLOW(L) = FOLLOW(L′) = {;}. It is LL(1), and the trace has 11 rows.
5. **Two layout notes:**
   - Her L10 trace leaves the output blank on match rows. Her L11 recovery traces
     write "match a". The lesson writes "match a" in both, as the clearer form.
     The model answers say that either is accepted.
   - Primes are written E′ on screen. Typed answers accept `'`, `′` and `’`,
     `->` or `→`, and `eps` or `ε`.
