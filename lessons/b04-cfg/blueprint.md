# Block 04 blueprint: CFG, ambiguity and PDA

Built from scratch for topic id `b04`. The old `lessons/03-cfg` files were not
read or reused. The method follows `docs/curriculum-design.md` and the board
rules in `research/ux-council/unified-spec.md` §§5 and 8. Examples marked
"(new example)" in `lesson.js` were not written by the instructor.

## Syllabus scope

`sources/syllabus.md` lines 35–48 (the CFG and PDA blocks), plus the two
grammar transformations the coordinator asked for from lines 51–55:

- CFG definition: non-terminals, terminals, productions
- Start symbol and language of a grammar
- Leftmost and rightmost derivation
- Parse tree construction
- Ambiguity: multiple parse trees
- Ambiguity sources in grammar design (precedence, associativity, dangling else)
- Chomsky Normal Form (with the simplification steps it needs: Λ, unit, useless)
- Toy language grammar sketch
- PDA model: states, stack alphabet, transitions
- PDA acceptance by final state and by empty stack
- CFG–PDA equivalence
- Grammar for assignment statements, arithmetic expressions, Boolean expressions, control-flow statements
- Toy language grammar: full consolidation
- Direct and indirect left recursion, the elimination algorithm, left factoring (lines 53–55)

## The six questions

1. **What will the exam ask?**
   - **Hook:** Contest 1 Q1 (5 marks): "Prove that the following grammar is
     ambiguous: S → XY, X → XX | a, Y → YY | b". Contest 1 Q3 (4 marks):
     "Construct a Pushdown Automaton (PDA) that accepts the language generated
     by the given context-free grammar (CFG). S → (S) S | ()". Both are copied
     exactly from `sources/assessments/CD Contest 1 Subjective_2023.pdf`.
     Together they were 9 of the 15 contest marks.
   - Lecture 08 (`Lecture_12.png`) drills CNF conversion ("Q. Convert into CNF"
     with three examples and a Λ-removal exercise list). Lecture 09 (`PDA.png`)
     drills flowchart PDAs and gives HOMEWORK (aⁿbᵐaᵐbⁿ, aⁿb²ⁿ).
   - Lecture 11 p. 3 gives the dangling-else matched/unmatched rewrite, which
     is the Re-Mid B Q1 grammar. Lecture 13 p. 43 pairs the ambiguous
     `E → E+E | E*E | (E) | id` with its E/T/F version. The Lex & Yacc guide
     p. 12 links ambiguity to shift-reduce and reduce-reduce conflicts.
   - Likely end-sem formats (inference): ambiguity proof (5); CFG → PDA with a
     trace (4–5); CNF conversion (4–5); LMD, RMD and a tree (2–3); write an
     unambiguous expression or if-else grammar (3–5); MCQs on acceptance modes,
     NPDA vs DPDA, CNF shape, LL ↔ LMD. Final weights are unknown.
2. **What must the learner already know?** Block 01: alphabet, string, ε,
   "a regex cannot count". Block 02: an automaton reads one symbol per move,
   an NFA may choose, a configuration is a snapshot. Step 2 recaps these in
   under a minute with a predict on aⁿbⁿ.
3. **What does mastery look like?** On a blank page the learner can name
   (V, T, P, S); write an LMD and an RMD; draw the tree; prove ambiguity with a
   witness, two LMDs, two trees and a conclusion; rewrite for precedence and
   associativity; remove left recursion and left factor; convert to CNF in
   the right order; write the one-state PDA for a grammar; and trace it with
   IDs, stack top on the right, ending in the stated acceptance condition.
4. **In what order do the ideas build?** Rules → derivation → tree →
   ambiguity (Q1) → fixing ambiguity → left recursion and factoring (which the
   fixed grammar needs for top-down parsing) → CNF (finishing on the Q3
   grammar) → real statement grammars → the PDA → acceptance → CFG → PDA (Q3).
   **Anchors:** the Contest 1 Q1 grammar carries chapters 2–5; the expression
   grammar carries chapters 6–7 and 9; the Contest 1 Q3 grammar closes CNF
   (chapter 8) and the PDA (chapter 12). The instructor's aⁿbⁿ PDA
   (Lecture 09 ex. 3, also Notebook Fig. 2.4) carries chapters 10–11.
5. **Where do students go wrong?** See the misconception table.
6. **How do we know it worked?** 18 checks, every objective covered,
   recognise / produce / explain measured separately, 24 in-step predicts
   (10 typed), and one blank-page paper question in the Contest 1 format
   (fresh grammar, 9 marks: ambiguity 5 + PDA 4) with a marked model answer.

## Stack convention

`research/teacher-style.md` §4 and §8: her own LL(1) and LR traces put the
stack top on the **right** (`$E′T`). Her PDA material (Lecture 09) is Cohen
flowcharts with no written stack string. So every ID in this lesson is
written `(state, unread input, stack)` with the top on the right, and the
column heading says so. A transition label still writes the replacement in
production order (`ε, S / (S)S` puts `(` on top), so on the right-top stack it
appears reversed (`S)S(`), exactly as `E → TE′` appears as `$E′T` in her LL(1)
trace. The Notebook §2.7 writes the top on the left; that variant appears once,
in step 43, as a trap callout.

## Objectives (R = recognise, P = produce, E = explain)

| # | Topic | R | P | E |
|---|---|---|---|---|
| T1 | CFG parts (V, T, P, S) | Spot V and T in a grammar | Write the 4-tuple, count productions | Why "context-free": one non-terminal on the left |
| T2 | Start symbol, L(G) | Pick a string in L(G) | Generate the next string; write a CFG for aⁿbⁿ | Sentential form vs sentence |
| T3 | LMD / RMD | Tell an LMD from an RMD | Write both for a string | LL builds an LMD, LR a reversed RMD |
| T4 | Parse trees | Read a yield | Draw the tree from a derivation | Why LMD + RMD of one tree is not ambiguity |
| T5 | Ambiguity proof | Choose a valid witness | Two LMDs + two trees for `aaab` | One witness with two trees is a full proof |
| T6 | Removing ambiguity | Pick the grammar with correct precedence | Rewrite E/T/F; evaluate 8−3−2; matched/unmatched | Deeper = tighter; left recursion = left-assoc |
| T7 | Left recursion, left factoring | Spot direct vs indirect | Apply A → βA′, A′ → αA′ \| ε; factor a prefix | Why a top-down parser loops; why one lookahead cannot choose |
| T8 | Simplification, CNF | Spot a non-CNF rule | Λ → unit → useless → isolate → binarize | Why the order matters |
| T9 | Statement and toy grammars | Rank `\|\|` vs `&&` | Sketch assignment, if, while, program grammars | Terminals are the lexer's tokens |
| T10 | PDA model and ID trace | Read `a, X / γ` | Trace IDs with ⊢, top on the right | Why the stack lets it count |
| T11 | Acceptance modes | Final state vs empty stack | Change the last move to empty the stack | Equal power; NPDA > DPDA |
| T12 | CFG–PDA equivalence, CFG → PDA | Count the transitions | Build and trace the Q3 PDA | Why a bracket counter is wrong for Q3 |

## Misconceptions → where they are fixed

| Misconception | Predict step | Check |
|---|---|---|
| A DFA (or regex) can match any nesting depth | 2 | 16 |
| Counting lines, not productions (each `\|` is a new production) | 4 (typed) | 1 |
| L(G) contains forms that still have non-terminals | 5 | 2 |
| Replacing any non-terminal still counts as leftmost | 7 (typed) | 3 |
| Mixing up LMD and RMD order | 9 | 4 |
| An LMD and an RMD of one string prove ambiguity | 12 | 6 |
| Witness `aab` (only one tree) | 15 | 5 |
| Two trees for two different strings, or an LMD + RMD, as the proof | 19 | 6 |
| Precedence upside down (tighter = nearer S) | 22 | 7 |
| Left-associativity needs right recursion | 23 (typed) | 8 |
| Dangling else attaches to the outer `if` | 25 | 9 |
| Writing A′ → αA′ without the ε | 28 (typed) | 10 |
| Left factoring by a shorter prefix than the longest | 30 | 11 |
| A → aB counts as CNF; isolating lone terminals | 32 | 12 |
| Deleting Λ without adding the copies; units before Λ | 33 (typed) | 13 |
| `&&` lower than `\|\|` | 39 | 14 |
| Stack written top-left without saying so; α pushed in the wrong order | 44 (typed), 50 (typed) | 15, 17 |
| Final-state mode needs an empty stack too | 46 | 16 |
| Q3 is a plain bracket counter (`()()` accepted) | 48 | 18 |
| Wrong expansion choice at a nondeterministic step | 51 | 17 |

## Analogies (in captions or `more`)

- Grammar: a recipe book; a derivation is cooking one dish; terminals are the ingredients that end on the plate.
- Non-terminals: blanks on a form.
- Ambiguity: "I saw the man with the telescope"; two trees = two meanings.
- Precedence: deeper in the tree = done first, like inner brackets.
- Left recursion: a shopkeeper who says "ask me again first".
- Left factoring: two bus routes sharing the first stops; choose at the fork.
- CNF: every family has exactly two children or one leaf.
- PDA: a reader with a stack of plates; only the top plate can be seen or taken.

## Coverage matrix

| Topic | Objectives | Film chapter | Walkthrough steps | Checks |
|---|---|---|---|---|
| T1 CFG parts | R/P/E T1 | 2 Grammar = replacement rules | 3–6 | 1 |
| T2 Start symbol, L(G) | R/P/E T2 | 2 | 3, 5, 6 | 2 |
| T3 LMD / RMD | R/P/E T3 | 3 Leftmost and rightmost | 7–10 | 3, 4 |
| T4 Parse trees | R/P/E T4 | 4 Parse trees | 11–13 | 4, 6 |
| T5 Ambiguity proof (Q1) | R/P/E T5 | 5 Ambiguity: Contest 1 Q1 | 14–19, 20 | 5, 6 + paper (a) |
| T6 Removing ambiguity | R/P/E T6 | 6 Removing ambiguity | 21–26 | 7, 8, 9 |
| T7 Left recursion, factoring | R/P/E T7 | 7 Left recursion and left factoring | 27–31 | 10, 11 |
| T8 Simplification, CNF | R/P/E T8 | 8 Simplify, then CNF | 32–37 | 12, 13 |
| T9 Statement / toy grammars | R/P/E T9 | 9 Grammars for real statements | 38–41 | 14 |
| T10 PDA model, ID trace | R/P/E T10 | 10 PDA: NFA plus a stack | 42–45 | 15 |
| T11 Acceptance modes | R/P/E T11 | 11 Final state vs empty stack | 46–47 | 16 |
| T12 CFG–PDA, Q3 | R/P/E T12 | 12 CFG → PDA: Contest 1 Q3 | 48–53 | 17, 18 + paper (b) |
| Whole answer (transfer) | P/E across T5, T12 | 13 What to write | 54 | paper question |

(Step numbers are 1-based, as the player shows them.)

## Verification record

Throwaway script `verify_b04.py` in the session scratchpad (not kept), 62
assertions, all passing:

- **Contest Q1 grammar.** L(G) = a⁺b⁺ (every string to length 8). Tree counts:
  `ab`, `aab`, `abb`, `aabb` have 1; `aaab` and `abbb` have exactly 2.
  LMD of `aab`: S ⇒ XY ⇒ XXY ⇒ aXY ⇒ aaY ⇒ aab. RMD: S ⇒ XY ⇒ Xb ⇒ XXb ⇒ Xab ⇒ aab.
  The two LMDs of `aaab` (enumerated, exactly two):
  S ⇒ XY ⇒ XXY ⇒ XXXY ⇒ aXXY ⇒ aaXY ⇒ aaaY ⇒ aaab and
  S ⇒ XY ⇒ XXY ⇒ aXY ⇒ aXXY ⇒ aaXY ⇒ aaaY ⇒ aaab.
  The fix X → aX | a, Y → bY | b has the same language and one tree per string.
- **Expressions.** `id+id*id`: 2 trees in E → E+E | E*E | (E) | id, 1 in E/T/F;
  same language to 7 tokens. 2+3×4: 14 vs 20. `id-id-id`: 2 trees in
  E → E−E | id, 1 in E → E−T | T; 8−3−2 = 3 (left) vs 7. P → F^P | F gives
  one tree; 2^3^2 = 512.
- **Dangling else.** `if c then if c then o else o` (i c t i c t o e o): 2 trees;
  matched/unmatched (Lecture 11 p. 3): 1 tree, same language, unambiguous on
  every string to length 13.
- **Left recursion / factoring.** E/T/F vs E → TE′ … same language to 7 tokens.
  Indirect S → Aa | b, A → Sc | d ⇒ A → bcA′ | dA′, A′ → acA′ | ε, same
  language to length 9. If-else left factoring and the Notebook two-step
  `A → ad | a | ab | abc | b` factoring: languages equal.
- **CNF.** L08 exercise 1 (Λ removal) and its CNF; L08 Example 1 (unit
  removal) → S → a | b | BB, B → b, L = {a, b, bb}; useless example → L = {a};
  Contest Q3 CNF S → AX | AB, X → SY, Y → BS, A → (, B → ) equal to the
  original on all strings to length 12; L08 Example 2 to length 9; every result
  passes a CNF shape test.
- **PDA.** aⁿbⁿ (final state and empty-stack versions) simulated on every
  string over {a, b} to length 8; `aabb` IDs exactly as filmed. Contest Q3
  one-state PDA simulated on every bracket string to length 10: it accepts
  exactly L(G) (`()`, `(())()`, … but not `()()` or `(())`); the `(())()` trace,
  top on the right, matches the film row for row and ends (q, ε, ε).
- **Paper (new example).** S → SS | aSb | ab: `abab` 1 tree, `ababab` exactly
  2 LMDs; the one-state PDA accepts exactly L(G) to length 8; the `abab` trace
  is as printed in the model answer.

## Film

Scene `B04Film` in `film.py`, Heart (`af_heart`) narration, 13 chapters.
Timestamps are in `lesson.js` `chapters`. On-screen captions carry every
point, so the film works with the sound off.

Rendered length 13:56 (835.6 s), 1920×1080 at 30 fps, audio loudnorm
I=-14 / TP=-1.5 / LRA=7, fast-start, chapters embedded.

| Time | Chapter | Walkthrough step |
|---|---|---|
| 0:00 | By the end: Contest 1 Q1 and Q3 | 1 |
| 0:47 | A grammar is a set of replacement rules | 3 |
| 2:16 | Leftmost and rightmost derivations | 7 |
| 3:16 | Parse trees | 11 |
| 4:02 | Ambiguity: Contest 1 Q1 | 14 |
| 5:48 | Removing ambiguity | 21 |
| 7:17 | Left recursion and left factoring | 27 |
| 8:20 | Simplify, then Chomsky Normal Form | 32 |
| 9:31 | Grammars for real statements | 38 |
| 10:02 | PDA: an NFA plus a stack | 42 |
| 11:20 | Final state vs empty stack | 46 |
| 12:02 | CFG → PDA: Contest 1 Q3 | 48 |
| 13:27 | What to write in the exam | 54 |
