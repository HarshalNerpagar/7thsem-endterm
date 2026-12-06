# Block 02 walkthrough v2: plan

Written before any JSON, per `research/walkthrough-v2/block-brief.md` Phase A.
The binding rules are in `research/walkthrough-v2/spec.md`. Every run, closure,
subset row, partition pass and language claim below is recomputed from
`walk.json` by `verify_walk.mjs`, which uses small simulators and checks
language equality by brute force over every string up to length 6.

## 1. What the exam asks

- **Contest 1 Q2, 6 of 15 marks** (`sources/assessments/CD Contest 1 Subjective_2023.pdf`,
  p. 1 for the wording, p. 2 for the diagram): "Construct an equivalent DFA for
  the provided non-deterministic machine, describe the language L recognized by
  it, and write the corresponding regular expression."
  - The printed machine: q1 –ε→ q2, q1 –ε→ q3, q2 –a→ q3, q3 –ε→ q2,
    q2 –ε→ q4, q3 –a→ q4. Start q1, accepting q4, alphabet {a}.
  - It was the biggest question on that 25-minute paper.
  - Expected working, from her handout (`sources/references/NFA_to_DFA.pdf`,
    pp. 1–3) and Lecture 04 pp. 12–16:
    1. the NFA table with an ε-closure column;
    2. the start state = ε-closure(start);
    3. the DFA table `States | a | b`, rows named by digits (`0124`), start
       marked → or –, accepting rows marked +, ∅ for an empty move;
    4. the diagram;
    5. L in words;
    6. the regex.
  - The answer: closures q1 = {q1,q2,q3,q4}, q2 = {q2,q4}, q3 = {q2,q3,q4},
    q4 = {q4}. DFA –+1234 –a→ +234, 234 loops on a. L = every string of a's,
    **including ε**, so the regex is `a*`, not `a⁺`.
- **What Lecture 04 drills** (`sources/lectures/Lecture 04 - Notes.pdf`), so
  what the end-sem most likely asks:
  - pp. 4–10 Thompson's construction, ending with `(a|b)*abb` as states 0–10;
  - p. 12 the four subset-construction steps; pp. 13–16 the worked ε-NFA
    (01, 0124, 0134; L = at least one b);
  - pp. 19–21 minimization by partition;
  - pp. 23–25 the combined scanner with maximal munch and retract.
- **Short answers and MCQs** (blueprint): a missing arrow means a dead state,
  what ε means, regex = NFA = DFA in power, up to 2ⁿ DFA states.
- DFA and NFA definitions and tracing come from *The Compiler Notebook*
  §§1.7–1.10 (the lecture slides start at Thompson). Final weights are unknown.

## 2. The beginner's starting point

- **Knows (block 01):** alphabet, string, the empty string ε, language as a
  set of strings, regex with `|`, concatenation and `*`, the teacher's `+` for
  union, `(a|b)*abb`, sets in curly brackets, and "a finite automaton is the
  machine for regular languages" as a single sentence.
- **Does not know:** what a state or a transition is, how to run a machine, what
  "accept" means, any NFA idea, ε as an *arrow*, closure, subsets, Thompson,
  minimization, scanners.
- **Learner history (AGENTS.md):** the earlier DFA/NFA film and walkthrough were
  hard at first view. The fix that worked: **one decision on a tiny example**
  first. One digit read, then one branch waiting for the same digit, then one
  free ε move, each in its own beat, before any instructor example. The active
  state is a **teal fill** and the transition a **gold pulse**; the accepting
  double ring must never look like the active state.
- Likely weak spots: deciding acceptance in the middle of a string; thinking a
  loop reads nothing; thinking an ε arrow uses a symbol; forgetting a state is in
  its own closure; forgetting to close again after a move; ε in the language.

## 3. Concepts, in teaching order

| # | Concept | Prerequisite |
|---|---|---|
| 1 | A machine that reads one symbol at a time (state, transition, start, accepting, DFA, table) | block 01 strings |
| 2 | Running a DFA: marker and pointer move together; decide only at the end | 1 |
| 3 | Designing a DFA: each state remembers one fact ("ends in 1" vs "contains a 1"; dead state) | 2 |
| 4 | From a DFA to words to a regex (the abb machine; check ε) | 3, block 01 regex |
| 5 | NFA: choices, missing arrows, all branches at once (current set) | 2 |
| 6 | ε arrows and ε-closure | 5 |
| 7 | Move, then close: running an NFA with ε (Lecture 04 p. 13 machine) | 6 |
| 8 | Same power, and Thompson's construction (regex → NFA) | 5, 6, block 01 |
| 9 | Subset construction, row by row (worked example, Lecture 04 pp. 13–16) | 7 |
| 10 | Minimization: merge twin states | 3, 9 |
| 11 | From a DFA to a hand-written scanner (maximal munch, retract) | 2 |
| 12 | A second conversion, with blanks (ends in ab) | 9, 4 |
| 13 | Contest 1 Q2, on your own with support | 12 |
| 14 | Recap and the exam card | all |

Concept 8 merges "regex, NFA and DFA have the same power" with Thompson's
construction, so the block stays at 14 concepts. The equivalence chain is its
Why and Picture; Thompson is its Build.

## 4. Each concept

Colour conventions on the automaton stage: **teal fill = the one state the DFA
is in now**; **gold pulse on an arrow = the arrow being followed**; the tape
cell being read lights amber; **amber ring = a live branch of an NFA**. NFA
scenes have no tape and no teal fill, so the two pictures never mix. The double
ring (accepting) is a static outline and never changes colour.

### 1. A machine that reads one symbol at a time
- **Core idea:** a machine sits in one circle, reads one symbol, follows the one
  arrow with that symbol, and lands in the next circle.
- **Analogies considered:** metro turnstile (locked/unlocked); board game
  square and dice; rooms and labelled doors. **Picked:** rooms and labelled
  doors. You stand in one room; each symbol you read is a door label; you walk
  through that door. It shows "exactly one room at a time" and "doors are
  labelled", and grows naturally into "a room remembers something".
- **Tiny example:** binary strings, the machine "ends in 1" (Notebook Fig. 1.2
  with a→1, b→0, as in the pilot).
  - Build 1 (one decision): one circle q0 with a start arrow; one arrow labelled
    1 to q1; tape `1`. Reveal 1: the circle and the tape. Reveal 2: the arrow
    appears. Reveal 3: trace: the 1 lights amber, the arrow pulses gold, q1 fills
    teal, "read 1/1". Nothing else on screen.
  - Build 2: the full machine. Arrows appear one by one: q0 –0→ q0 (a loop),
    q1 –1→ q1, q1 –0→ q0. The rule "every circle has exactly one arrow for each
    symbol" is shown by marking q0's two arrows, then q1's two.
- **Name it:** state, transition, start state, accepting state (double ring),
  DFA, transition table (her → / + marks). The 5-tuple is shown as a footnote line
  in the exam scene only, with each letter read aloud.
- **Traps:** a loop is a real arrow; the double ring is not "where you are".
- **Check:** "q1 reads 0. Where does the machine go?" (q0), answerable from
  the table.

### 2. Running a DFA
- **Core idea:** move the marker one arrow per symbol, in order, and judge only
  after the last symbol.
- **Analogy:** a cricket over: you cannot call the result after ball 3; only
  the scoreboard after ball 6 counts. (Considered: a train ticket checked only
  at the last station; a recipe. Cricket is short and familiar.)
- **Tiny example:** `0110` on "ends in 1": q0 → q0 → q1 → q1 → q0. It passes
  through the double ring but ends outside it: **reject**. Then `101`: q1 →
  q0 → q1: **accept**. Each symbol is its own reveal; the trace move lights the
  tape cell, pulses the arrow, then fills the next state teal.
- **Name it:** run (the verb we use; "trace" in her papers), accept, reject,
  language of a machine, written as the table `Step | state | read | next`.
- **Watch out:** `0110` near miss beside `0111`: same first three moves.
- **Try it:** `dfa` widget on "ends in 1", starting with `0110`.
- **Check:** is `1100` accepted? (no: it ends in q0).

### 3. Designing a DFA: each state remembers one fact
- **Core idea:** decide what the machine must remember; give one state per
  memory; then draw one arrow per symbol from every state.
- **Analogy:** a scorer who keeps only one fact on a sticky note ("has anyone hit
  a six yet?"), not the whole match.
- **Tiny example:** "contains a 1": q0 = "no 1 yet", q1 = "seen a 1". Once in
  q1 you stay. Run `10` on both machines side by side in two scenes: "ends in
  1" rejects, "contains a 1" accepts (the AutomataLab distinguishing string).
- **Then:** "starts with 1" needs a third room for "already failed": the dead
  state, which loops on every symbol.
- **Name it:** dead state; a complete DFA has every arrow.
- **Traps:** leaving out an arrow; making the dead state accepting.
- **Try it:** `dfa` widget on "starts with 1".
- **Check:** which string separates "ends in 1" from "contains a 1"? (`10`).

### 4. From a DFA to words to a regex
- **Core idea:** write what each state remembers; the accepting states' memory
  is the language; then translate the words into a regex and test it, ε first.
- **Example:** the abb machine q0–q3 (Notebook §1.12, the minimized
  `(a|b)*abb` machine): q0 "no progress", q1 "just read a", q2 "just read
  ab", q3 "just read abb". Run `aabb` (accept) as a quick tape trace; label
  each state's memory with reveals.
- **Name it:** nothing new to name except reusing block 01 words; the Name-it
  scene names **state meaning** as a method. (No new glossary term is needed
  beyond "language of a machine" from concept 2; the scene names the
  three-step method.)
- **Watch out:** "contains abb" vs "ends in abb": `abba` contains abb but ends
  in q1. And ε: the start state is not accepting, so ε ∉ L.
- **Try it:** `regex` widget with `(a|b)*abb` and tests `abb, aabb, abba, ε,
  babb`.
- **Exam line:** Contest 1 Q2's second and third parts are exactly this.

### 5. NFA: choices, missing arrows, all branches at once
- **Core idea:** an NFA may have two arrows for the same symbol, or none; we
  follow every possibility together and accept if any branch ends on a double
  ring.
- **Analogy considered:** maze with clones; a WhatsApp group where you forward
  to everyone; parallel universes. **Picked:** clones in a maze (blueprint
  analogy). A fork makes a clone; a clone with no door vanishes.
- **Tiny beat (learner history):** p0 with two arrows on 1 (stay, or go to p1).
  One branch is "waiting for the same digit". Read `1`: p0 keeps a ring, p1 gains
  a ring: the set spreads. Read `0`: p1 has no 0 arrow, its ring vanishes: the
  set shrinks.
- **Build 2:** the same run written as a table `step | read | current set`,
  row by row: {p0}, {p0,p1}, {p0}, {p0,p1}.
- **Name it:** NFA, current set; DFA vs NFA table.
- **Watch out:** one accepting clone is enough; a dying clone does not reject
  the whole string.
- **Check:** current set after `11` (answer {p0, p1}).

### 6. ε arrows and ε-closure
- **Core idea:** an ε arrow is a free move: a branch may cross it without
  reading anything. The closure of a state is everywhere you can reach by free
  moves alone, including staying put.
- **Analogy:** a free teleporter pad: step on it and you may appear on the other
  side, no ticket used.
- **Tiny beat:** r0 –ε→ r1 –ε→ r2 –a→ r3. Ring r0; the ε arrow pulses, ring r1
  appears with "read 0" in the text; then r2. Then reading `a` moves only r2.
- **Build 2:** closure table filled cell by cell: r0 {r0,r1,r2}, r1 {r1,r2},
  r2 {r2}, r3 {r3}.
- **Name it:** ε-move, ε-closure (her slide word ECLOSE).
- **Watch out:** the state itself is always in its closure; ε arrows chain.
- **Check:** typed ε-closure(r1) = `{r1, r2}`.

### 7. Move, then close
- **Core idea:** to read one symbol in an ε-NFA: follow only that symbol's
  arrows (move), then add every free move (close).
- **Example:** Lecture 04 p. 13 NFA, input `ab`: start {q0,q1}; after a: move
  {q0} → close {q0,q1}; after b: move {q0,q2,q4} → close {q0,q1,q2,q4};
  contains q4: accept. Rings spread and shrink on the drawing in move and close
  beats; then the written table `read | move | ε-closure` fills row by row.
- **Name it:** move(T, a).
- **Watch out:** forgetting the second close; taking closure before the move and
  calling it the move.
- **Check:** after `a` alone is the string accepted? ({q0,q1}: no).

### 8. Same power, and Thompson's construction
- **Core idea:** regex, NFA and DFA describe exactly the same languages; we
  write with a regex, build an NFA from it with small snap-together pieces, and
  convert to a DFA to run.
- **Picture:** LEGO bricks: each piece has one start stud and one end hole.
- **Builds on a, b:** base piece N(a) (0 –a→ 1); union a|b (new 4 and 5, four ε
  arrows); star (a|b)* (new 6 and 7, skip and repeat); then append `abb` by
  merging ends (7 –a→ 8 –b→ 9 –b→ 10). States appear in creation order on the
  automaton stage; each piece is its own machine so its double ring is right.
- **Name it:** equivalent (same language), Thompson's construction, fragment.
- **Watch out:** concatenation merges states and adds no ε; star needs both the
  skip (zero times) and the repeat arrow.
- **Check:** how many states does Thompson give for `(a|b)*abb`? (11).

### 9. Subset construction, row by row
- **Core idea:** each DFA state is the set of NFA states the clones could be on;
  discover sets one at a time until nothing new appears.
- **Analogy:** a group photo: the DFA takes one photo of the whole team of
  clones after each symbol; each different photo is one DFA state.
- **Example:** Lecture 04 pp. 13–16, the same NFA as concept 7.
  - Build 1: the NFA table's ε-closure column, cell by cell.
  - Build 2: the DFA table, row by row. Start 01 = ε-closure(q0); 01 –b→ 0124
    is new, so its row appears; 0124 –a→ 0134 is new; 0134 adds nothing. Each
    new set appears as a new row head the moment it is found.
  - Build 3: the DFA drawing, each state appearing in the same order as its row,
    with its arrows.
- **Name it:** subset construction; her naming by digits; + on every set that
  holds an NFA accepting state; ∅ dead state.
- **Then:** L = at least one b; regex `(a|b)*b(a|b)*`.
- **Try it:** `dfa` widget on the result.
- **Check:** which rows get +? (0124 and 0134).

### 10. Minimization
- **Core idea:** two states that give the same answer for every rest-of-input are
  twins and can be merged; find them by splitting groups.
- **Analogy:** two clerks who always send you to the same desk.
- **Example:** the 5-state subset DFA of the Thompson NFA for `(a|b)*abb`
  (Lecture 04 p. 17 exercise, notes example 5), table given. Chips A–E fly into
  group rows: {E} vs {A,B,C,D}; D splits (b → E); B splits (b → D); A and C stay.
  Result: 4 states, exactly the abb machine of concept 4.
- **Name it:** minimization, equivalent states.
- **Watch out:** split by target *group*, not target state; never merge an
  accepting with a non-accepting state.
- **Check:** in pass 1, which state splits off? (D).

### 11. From a DFA to a scanner
- **Core idea:** one combined machine with a shared START reads a program; it
  keeps the longest token and gives back the extra character it peeked at.
- **Analogy:** eating the biggest bite that fits; spitting back the crumb that
  isn't part of it.
- **Example:** `count>=10` → ID GE NUM, character by character, with the state
  label changing and token chips appearing.
- **Name it:** scanner, maximal munch, retract.
- **Check:** tokens of `count>1` (ID GT NUM).

### 12. A second conversion, with blanks
- NFA (notes Q2, new example): q0 –a,b→ q0, q0 –a→ q1, q1 –ε→ q2, q2 –b→ q3,
  start q0, accept q3. The learner is told to try each cell on paper first;
  the closure column and the first rows are revealed, the last row is a blank.
- DFA: 0 –a→ 012, 0 –b→ 0; 012 –a→ 012, 012 –b→ 03; 03 –a→ 012, 03 –b→ 0.
  L = ends in ab; regex `(a|b)*ab`.
- **Check:** the blank cell, 012 on b (03).

### 13. Contest 1 Q2 on your own
- The printed NFA on the automaton stage. Each build reveal first asks the
  learner to work the next piece on paper, then shows it: closures (table),
  start 1234 (+, because q4 is free), row 1234 –a→ 234, row 234 –a→ 234, the
  drawing, L in words, regex `a*`, ε check.
- **Try it:** `regex` widget with `a*` vs `a+` on ε, a, aa.
- **Check:** why is the regex `a*` and not `a⁺`?

### 14. Recap and exam card
- Three recap screens (DFA/NFA; conversions; exam layout) and an exam scene
  with the answer layout for the 6-mark question.

## 5. Where a "try it" widget earns its place

- Concept 2: `dfa` on "ends in 1" — run your own strings; the verdict appears
  only after the last symbol.
- Concept 3: `dfa` on "starts with 1" with the dead state.
- Concept 4: `regex` on `(a|b)*abb`, testing near misses.
- Concept 9: `dfa` on the converted DFA (at least one b).
- Concept 13: `regex` on `a*` vs `a+` to see ε decide it.

Five try-its and about eleven checks keep the interactive share under 22%.

## 6. How the block ends

1. **Fully worked:** concept 9 converts the Lecture 04 NFA end to end: closure
   column, DFA rows, drawing, L, regex.
2. **With blanks:** concept 12 repeats every step on a new NFA; the learner is
   asked to try each cell first, and the last cell is the check.
3. **With support:** concept 13 is the real Contest 1 Q2. Every reveal starts
   with "work this on paper first" and then shows the answer in her layout.
4. The recap's exam card gives the three-part layout and the four traps.

## 7. Engine notes

- The automaton stage shows one teal state at a time. NFA sets are shown with
  amber rings (`mark`) on several states, and arrows that fire are marked
  gold. A multi-state "current set" fill would be a nicer fit: reported to the
  lead as a wish.
- The automaton tape only moves with a `trace`, which also moves the teal
  state, so NFA scenes have no tape: the symbol being read is in the text.
- The automaton and table can't share one stage, so the subset table fills in
  one scene and the drawing grows in the next, in the same order.

## 8. Changes made while building

- Concept 4's Name-it scene names **state meaning** (a glossary term), so the
  method has a word the later concepts reuse.
- Concept 12's check asks for the regex of the new DFA (the "blank"), with the
  wrong options each refuted by a counterexample string the verifier runs
  (`aba`, `bab`, `a`). The finished table, L and regex appear in its exam scene.
- Concept 2 names **accept**, **reject** and **language of a machine**, so the
  builds before it say "yes" and "no".
- Machine layouts were moved until the geometry check passed: the abb machine
  is an L shape (q3 under q2) so its two back arrows do not cross labels; the
  Thompson machine puts 6 and 7 on a bottom row so the skip arrow runs straight
  under the union, and the abb tail climbs the right edge.

## 9. Cold self-review (Phase D)

Re-read `walk.json` alone, as a beginner who has seen nothing else (plain-text
dump of every title, reveal, stage label and check). Fixed:

- c01-why: "lexer" appeared without a reminder; now "the lexer, the compiler's
  first phase".
- c01-build2: the machine was never said to mean "ends in 1" before c02-why
  asked "does it end in 1?". R4 now says so.
- c02-name: the bold "language of the machine" did not match the glossary key
  in the real checker; reworded to "the **language of a machine**".
- c04-build2: "abbb ends with no part of abb" was unclear; now "after abbb, no
  new abb has begun".
- c10-why: the reason line said "B adds 1, 8", which hides state 5; now it
  states only what is needed (A's set, and that only E holds 10).
- c13-try: the learner was told to compare `a*` with `a+` without being told
  to edit the pattern; now "change it to `a+` and watch ε".
- c03-exam: the identifier DFA from the old lesson (step 12, count2 / 2count)
  had no home; one sentence now ties "letter first, then letters or digits;
  a digit first goes to the dead state" to the design method.
- c05-build1 ran over the word budget; the Hinglish cue moved to c05-watch,
  where "one winner is enough" is the point.

Left as is:

- The 4-digit state names (`0124`, `0134`, `1234`) sit close to the inner
  accepting ring at the engine's fixed 28 px state font. They are her names, so
  they stay; a smaller font for long state names is listed as an engine wish.
- c10-build3's pass-3 labels name groups by members (`AC`) where passes 1–2 use
  g-numbers; the text says which group is which at each step.
