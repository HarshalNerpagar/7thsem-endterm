# Block 02 blueprint: DFA and NFA

Rebuilt from scratch for topic id `b02`. The old `lessons/01-automata` files were
not reused. The method follows `docs/curriculum-design.md` and the UX rules in
`research/ux-council/unified-spec.md`. Examples marked "(new example)" in
`lesson.js` were not written by the instructor.

## The six questions

1. **What will the exam ask?**
   - The anchor is Contest 1 Q2 (6 marks, `sources/` Contest 1 PDF). It gives an ε-NFA and asks for an equivalent DFA, the language and a regular expression.
   - Lecture 04 sets the depth of the predicted long answers: Thompson's construction for `(a|b)*abb`, subset construction in her `States | a | b` layout, and minimization by partition.
   - The syllabus also covers a hand-written scanner (lines 11–19).
   - Short answers and MCQs test whether a DFA is complete (dead state), what ε means, the equal power of regex, NFA and DFA, and the 2ⁿ state bound.
   - Final weights are unknown.
2. **What must the learner already know?** The alphabet, strings, ε and a regex such as `(a|b)*abb` (Block 01). Step 2 recaps these with a predict.
3. **What does mastery look like?** On a blank page the learner can:
   - trace any DFA or NFA with the read count and the current set;
   - build a Thompson NFA with the instructor's numbering;
   - fill the subset table with ECLOSE and move;
   - minimize by groups;
   - state L and a regex with ε handled correctly;
   - trace a scanner with maximal munch and retract.

   Each produce objective is measured by a typed predict or check. The paper question measures the whole answer end to end.
4. **What order makes each step earn the next?**
   - Tiny DFA → abb DFA trace → NFA for the same language → NFA set trace → equivalence → Thompson → subset → minimize → scanner → Contest Q2.
   - The abb language runs through the whole lesson, so the minimized subset DFA turns out to be the DFA the learner traced in chapter 3.
5. **Which wrong ideas must be fixed?** See the misconception table below.
6. **How do we know it worked?**
   - 18 checks, with recognise, produce and explain measured separately.
   - Typed predicts.
   - One blank-page paper question (8 marks, fresh NFA) with a marked model answer.

## Order and anchor changes from the curriculum seed

| Change | Reason |
|---|---|
| One decision on a tiny "ends in a" DFA before any full machine | AGENTS.md says the learner found the rebuilt DFA/NFA film hard at first, so the lesson starts with one arrow and one read. |
| The abb progress DFA (q0–q3) is traced early, then re-derived by minimization | The learner meets the result before the procedure. Getting back the same machine is evidence that the procedure works. |
| A separate 4-state NFA (p0–p3) for the same language | NFA freedom (choice, missing arrow) is seen without ε clutter. ε is introduced on its own tiny r0–r2 example. |
| Letters A–E name the Thompson subsets | State 10 makes her digit names (e.g. 0124) ambiguous. Step 40's `more` and the film both show her digit-naming convention, and the Contest Q2 answer uses it (1234, 234). |
| Contest 1 Q2 opens the film and is solved last, in her layout | This gives the learner a visible target and shows the exact answer format she expects. |

## Objectives (R = recognise, P = produce, E = explain)

| # | Syllabus topic | R | P | E |
|---|---|---|---|---|
| T1 | DFA: states, transitions, start, accept, δ table, dead state | Spot a complete DFA or a missing arrow | Write the δ table with → and + | Why a missing arrow means a dead state |
| T2 | Tracing a DFA / acceptance | Accept or reject from the last state | Trace a string to its final state | Why passing through an accepting state is not enough |
| T3 | Language of a DFA | Match a DFA to its L | Write L from the state meanings | Read state meanings back into L |
| T4 | NFA and ε-moves | Spot what an NFA allows that a DFA does not | Write ECLOSE(s) | Why ε reads no symbol and why the closure includes s |
| T5 | Tracing an NFA (sets) | Accept if any state is accepting | Write the set after each symbol, closing again after each move | Why one accepting clone is enough |
| T6 | Equivalence of regex, NFA and DFA | Equal power, 2ⁿ bound | Name the conversion for each arrow | Why an NFA adds no power |
| T7 | Thompson's construction | Pick a fragment shape | Build the (a\|b)*abb NFA and count its states | Why concatenation merges and why star needs a skip edge |
| T8 | Subset construction | Pick the start set and the accepting rows | Fill the `States \| a \| b` table | Why the start is ECLOSE(start) |
| T9 | Minimization and scanner | Pick the first split, the twins and a token stream | Partition passes and the minimum DFA; a token list | Why to split by group, and maximal munch and retract |

## Misconceptions → where they are fixed

| Misconception | Predict step | Check |
|---|---|---|
| A DFA may leave out arrows | 5 | 1 |
| A loop reads no symbol | 10 (typed) | 3 |
| Passing through an accepting state means accept | 11 | 3, 4 |
| An ε arrow uses up a symbol | 17 | 6 |
| ECLOSE leaves out the state itself | 18 (typed) | 7 |
| An NFA trace is one path, not a set | 20 | 8 |
| Forgetting to close again after a move | 22 (typed), 36 (typed) | 13 |
| An NFA is more powerful than a DFA | 24 | 9 |
| Concatenation adds an ε edge or new states | 28 | 10 |
| Star without the skip edge (no ε) | 29 (film predict) | 11 |
| DFA start state is just {start} | 34 (typed) | 12 |
| Only the set containing the start is accepting, or the + is missed | 39 | 14 |
| Splitting by target state instead of target group | 43 (typed) | 15, 16 |
| A scanner consumes the lookahead, or takes the shortest match | 48 | 17 |
| Forgetting ε in L (writing a⁺ for a*) | 53 | 18 |

## Analogies (kept in captions or `more`)

- State as a room holding the memory of what has been read.
- Each NFA fork makes clones; a clone with no arrow vanishes.
- An ε arrow is a free teleporter.
- Thompson fragments snap together like Lego.
- Twin states are two rooms that behave the same.
- Maximal munch means taking the longest bite.

## Coverage matrix

| Topic | Objectives | Film chapter | Walkthrough steps | Checks |
|---|---|---|---|---|
| T1 DFA parts | R/P/E T1 | 2 One state, one symbol, one arrow | 4–8 | 1, 2 |
| T2 DFA trace | R/P/E T2 | 3 Trace a DFA to the last symbol | 9–12, 14 | 3, 4 |
| T3 Language of a DFA | R/P/E T3 | 3 (state meanings), 11 (Contest L) | 13, 53 | 2, 4, 18 |
| T4 NFA and ε | R/P/E T4 | 4 NFA: choices and free ε moves | 15–19 | 5, 6, 7 |
| T5 NFA set trace | R/P/E T5 | 5 Trace an NFA with a set of states | 20–23 | 8 |
| T6 Equivalence | R/P/E T6 | 6 Regex = NFA = DFA in power | 24–25 | 9 |
| T7 Thompson | R/P/E T7 | 7 Thompson: regex → NFA | 26–32 | 10, 11 |
| T8 Subset construction | R/P/E T8 | 8 Subset construction, 11 Contest Q2 | 33–41, 51–52 | 12, 13, 14 |
| T9 Minimization and scanner | R/P/E T9 | 9 Minimize, 10 Scanner | 42–50 | 15, 16, 17 |
| Whole answer (transfer) | P/E across T3, T8 | 11 Contest 1 Q2, 12 recap | 51–55 | 18 + paper question |

## Verification record

Throwaway script: `automata.py` in the session scratchpad (not kept).

- **Thompson (a|b)*abb:**
  - 11 states (0–10), start 6, accept 10.
  - ECLOSE(6) = {0,2,4,6,7}.
  - Subset rows:
    - A={0,2,4,6,7}: a→B, b→C.
    - B={0,1,2,4,5,7,8}: a→B, b→D.
    - C={0,2,3,4,5,7}: a→B, b→C.
    - D={0,2,3,4,5,7,9}: a→B, b→E.
    - +E={0,2,3,4,5,7,10}: a→B, b→C.
- **Minimization:**
  - Passes: {A,B,C,D}{E} → {A,B,C}{D}{E} → {A,C}{B}{D}{E}, then stable.
  - The result is isomorphic to the progress DFA q0–q3.
  - All five machines agree on every string up to length 10.
- **Traces:**
  - aabb ends on q3 (accept); abba ends on q1 (reject); abbab ends on q2.
  - The NFA sets for aabb are {p0}, {p0,p1}, {p0,p1}, {p0,p2}, {p0,p3}.
- **Contest 1 Q2:**
  - ECLOSE: q1={q1,q2,q3,q4}, q2={q2,q4}, q3={q2,q3,q4}, q4={q4}.
  - DFA: −+1234 a→234, +234 a→234.
  - L = a* (it includes ε), so the regex is a* and not a⁺.
- **Lecture 04 p.13:** start {q0,q1}, with rows 01, 0124 and 0134.
- **Paper NFA (new example):**
  - DFA: −12, +1234, +124.
  - Regex (a+b)*(a+ab), checked to length 8.
  - Already minimal, since 1234 and 124 split on b.
- **Scanner:**
  - `count>=10` → ID GE NUM.
  - `count>1` → ID GT NUM.

## Film

- Length 15.6 min, with 12 chapters (timestamps are in `lesson.js` `chapters`).
- Heart (af_heart) narration.
- On-screen captions carry every point, so the film works with the sound off.
- Frames were checked chapter by chapter on a low-quality draft before the final 1080p30 render.
