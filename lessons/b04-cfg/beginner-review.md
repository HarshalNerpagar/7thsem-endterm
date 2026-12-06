# Block 04 walkthrough: cold beginner and correctness review

Date: 2026-12-07. The reviewer first read only spec §2–§4 and `walk.json`, as a
student who knows blocks 01–02 (tokens, regex, DFA/NFA) but has never seen a
grammar, a derivation or a PDA. Each stage was played reveal by reveal from
a text dump of every element and move. Then the reviewer read the b01 and b05
reviews and `research/teacher-style.md`. Fixes were made in `build_walk.mjs`
only. `walk.json` was regenerated, `verify_walk.mjs` passes, and
`web: npm run check` passes.

## Verdict

The arc is sound and matches the exam. A learner who finishes it can do these
three things on paper:

- prove Contest 1 Q1 ambiguous (witness `aaab`, two LMDs, two trees, conclusion);
- write the E/T/F precedence grammar and the `pow` rule;
- build and trace the one-state PDA for Contest 1 Q3.

The c13 point that `()()` and `(())` are not in L(Q3), so a bracket counter is
wrong, is the most valuable mark-saver in the block. Most problems were
smaller:

- a trace notation that is hard to read;
- check hints that gave the answer away;
- a CNF example identical to its check;
- no end-to-end CNF conversion;
- no LMD pair for the classic `id + id * id` question;
- some loose wording.

## Independent re-derivations (by hand, then compared with the file)

All of the following match the file.

- **Two derivations of `aab`** (Q1 grammar):
  - LMD: S ⇒ XY ⇒ XXY ⇒ aXY ⇒ aaY ⇒ aab.
  - RMD: S ⇒ XY ⇒ Xb ⇒ XXb ⇒ Xab ⇒ aab.
  - Both give one tree.
- **Two LMDs of `aaab`**:
  - S ⇒ XY ⇒ XXY ⇒ XXXY ⇒ aXXY ⇒ aaXY ⇒ aaaY ⇒ aaab gives (aa)a.
  - S ⇒ XY ⇒ XXY ⇒ aXY ⇒ aXXY ⇒ aaXY ⇒ aaaY ⇒ aaab gives a(aa).
  - The two derivations split right after `XXY`.
- **Two trees for `id + id * id`**:
  - Tree A has E → E + E at the root, with E → E * E under its right E. It gives 2 + (3 × 4) = 14.
  - Tree B has E → E * E at the root, with E → E + E under its left E. It gives (2 + 3) × 4 = 20.
  - LMD A: E ⇒ E+E ⇒ id+E ⇒ id+E*E ⇒ id+id*E ⇒ id+id*id.
  - LMD B: E ⇒ E*E ⇒ E+E*E ⇒ id+E*E ⇒ id+id*E ⇒ id+id*id.
  - These two LMDs are now shown in c06-name.
- **CNF of `S → (S)S | ()`**: there is no ε, unit or useless part.
  - A → (, B → ), so S → ASBS | AB.
  - Binarizing gives S → AX, X → SY, Y → BS.
  - Check: AX ⇒ ASY ⇒ ASBS. ✓
- **CNF of Lecture 08 exercise 1** (`S → aX | bX`, `X → a | b | Λ`):
  - Job 1 gives S → aX | bX | a | b and X → a | b.
  - Job 4 gives S → CX | DX | a | b, C → a, D → b.
  - Both grammars give L = {a, b, aa, ab, ba, bb}. This is now shown in c11-exam.
- **Unit removal** (Example 1): S → a | b | bb. ✓
- **Indirect left recursion**:
  - Substituting gives A → Aac | bc | d.
  - Removing it gives A → bcA′ | dA′ and A′ → acA′ | ε. ✓
- **PDA trace of `(())()`, top at right**:
  - S
  - S)S( (expand 1)
  - S)S (match `(`)
  - S))( (expand 2)
  - S)) (match `(`)
  - S) (match `)`)
  - S (match `)`)
  - )( (expand 2)
  - ) (match `(`)
  - ε (match `)`)
  - All rows match.
- **PDA trace of `abab`** for S → SS | aSb | ab:
  - (q, abab, S) ⊢ (q, abab, SS) ⊢ (q, abab, Sba) ⊢ (q, bab, Sb)
  - ⊢ (q, ab, S) ⊢ (q, ab, ba) ⊢ (q, b, b) ⊢ (q, ε, ε). ✓
- **aⁿbⁿ PDA on `aabb`**: (q0, aabb, Z0) ⊢ (q0, abb, Z0a) ⊢ (q0, bb, Z0aa) ⊢ (q1, b, Z0a) ⊢ (q1, ε, Z0) ⊢ (q2, ε, Z0). ✓
- **Values and counts**:
  - 2 ^ (3 ^ 2) = 512 ✓
  - (8 − 3) − 2 = 3 ✓
  - The M/O grammar gives `i i u e u` one tree ✓
  - The fresh grammar has two LMDs of `ababab` ✓
  - The fresh PDA has 5 moves ✓

## Findings and status

Status: **fixed** = changed in the generator. **left** = kept, with the reason.

### Top problems

1. **The c13 trace was very hard to read.** The tuple's own round brackets
   ran into the bracket input and stack. For example, `(q, (())(), S)S()` ends in
   the stack's `(` followed by the tuple's `)`. A beginner cannot tell where
   the stack ends, which risks copying it wrong in the 4-mark answer.
   **Fixed**:
   - `pdaTrace` takes a `br` option, and c13 writes snapshots as
     `[q, (())(), S)S(]`.
   - c13-build4 R1 explains why.
   - The exam line and c13-exam now say `[q, ε, ε]`.
   - The verifier parses both forms unchanged.
2. **Check hints gave away answers.**
   - c07-check said "use it twice". Only one option uses the production twice.
   - c08-check said "the rightmost `^` deepest, deeper is done first", which is the full solution.
   - c09-check restated the exact rule that decides it.
   - c10-check said "or stops", which picks the ε option.

   **Fixed**: the hints now point to the method without the answer.
3. **The CNF check copied its watch-out.** c11-watch showed `A → aB` is not
   CNF, and the very next check asked which of `S → AB`, `A → aB`, `B → b` is not
   CNF. **Fixed**: the watch-out now uses `X → bY`. The check still tests the
   same rule on a fresh production. The verifier's c11-check fact, which is
   about `A → aB`, still matches the check.
4. **No end-to-end CNF conversion.** Exercise 1 stopped after job 1, Example 1
   stopped after jobs 2–3, and Q3 covered only jobs 4–5. Lecture 08's
   "Convert into CNF" needs one grammar taken all the way through. **Fixed**:
   c11-exam now asks the learner to finish exercise 1 on paper first, then
   reveals the full CNF. The scene also had an unsupported marks claim,
   "Expect 4–5 marks". **Fixed**: the claim was removed, because no paper
   gives CNF marks.
5. **The classic question "two LMDs of id + id * id" was not shown.** The
   walkthrough only drew the two trees. **Fixed**: c06-name R2 now shows LMD A
   and LMD B, which split at the first step.

### Other fixes

- c07-build4: "differ at row 3" was ambiguous: is `S` row 0 or row 1?
  **Fixed**: the text and the stage labels now say the derivations agree up to
  `XXY` and then split.
- c07-build2: the text said "X → XX on the first X" when only one X exists.
  **Fixed**.
- c08 exam line and c08-name: "lowest level nearest the start symbol" could
  be read as the deepest level. **Fixed**: they now say "lowest-precedence
  operator nearest the start symbol".
- c08-build2: the chained arrows in `T → F → id` are not valid notation.
  **Fixed**: the scene now says "Its lower `T` becomes `F`, then `id`".
- c10-build3: the grammar used `stmt` on the left and `S` on the right, so it
  looked like two different symbols. **Fixed**: it uses `S` throughout and
  says that `S` is any statement.
- c09-build3: `relop` and the ε in `list → stmt list | ε` were unexplained.
  **Fixed**: one line each.
- c03-exam: "write L(G) in set form" did not show the form. **Fixed**: the
  scene now gives `{ aⁿb²ⁿ | n ≥ 1 }`.
- c12: the scenes called states "positions", because the lint forbids "state"
  before its Name-it scene. The learner already knows DFA states, and "Block
  01 showed …" was the wrong block. **Fixed**:
  - c12-why points to block 02's DFA.
  - c12-build2 says "like a DFA".
  - c12-name1 says "as in a DFA".
- c12-build1: the scene said "as in your teacher's traces", but her written
  traces are LL/LR, not PDA. **Fixed**: it now says "parsing traces".

### Pacing: 110 → 107 scenes

These scenes were cut, because each repeated a neighbour without teaching a
new exam skill:

- c06-watch duplicated c05-check and c07-watch: "LMD + RMD is not proof" and
  "two strings prove nothing".
- c10-picture (the helpline) restated c10-why.
- c11-picture (two children or one gift) added only the "five jobs" line,
  which moved to c11-why. Its Hinglish cue moved to c11-name.

These were left:

- c05-build2 (the RMD grows the same tree): the verifier pins it, and it is
  the build that c05-check tests.
- c12-build1 and c12-build3: the pile picture, then the written trace. The
  repeat is deliberate: first the intuition, then the notation.
- c13-build4/5: one trace split across two screens, for stage space.

A further merge could fold c04-why into c04-build1, but the gain is small.

### Left as is

- **The instructor's PDA format.** Her own L09 PDA material is Cohen
  flowcharts (START/READ/PUSH/POP/ACCEPT). It has no written stack trace.
  Her LL/LR traces put the top at the right. The walkthrough uses the
  Notebook's ID rows with her top-at-right convention, and c12-watch and
  c13-watch tell the learner to state the convention. That follows
  teacher-style §8 ("either is defensible; state the convention"). The Cohen
  flowchart form is not taught. Consider adding one sentence in practice or
  notes if exam evidence shows she expects it.
- **Two push conventions.** Move labels write the push top-first (`aZ0`),
  but the trace puts the top at the right (`Z0a`). This is inherent to the
  notation, and c12-build2, c12-watch and c13-build3 each explain it. Left.
- **c14-exam and c12 traces** keep round brackets, because their inputs
  contain no brackets.
- **c12-check hint**: "replaces the top `a` by `aa`" is close to the answer.
  It was kept because the check tests the writing direction, not the move.
- **c14-check** counts the moves (5) before the exam card asks for them. The
  two scenes test different skills, counting and writing, so it was kept.
- **c09-build3** is still dense: three grammars in one scene, with while only
  named. It stays because syllabus line 49 lists statement grammars. A full
  while/if/assign grammar belongs in practice.
- **Sentence-length warnings**: 10 remain. Most quote the paper verbatim.
