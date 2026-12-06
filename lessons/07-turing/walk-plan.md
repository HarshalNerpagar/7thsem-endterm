# Block 08 walkthrough v2 plan: Turing machines and decidability

Folder `lessons/07-turing/` (topic `turing`). This block has no
`blueprint.md`, so this plan also does the blueprint's job: what the exam
asks, where the learner starts, the concept order, and how each concept is
built on the stage. Phase D's cold-review fixes are listed at the end.

Sources used:

- `subjects/compiler-design/notes/08-turing-decidability.md`;
- the block 08 entry in `subjects/compiler-design/subject.js` (15 syllabus
  topics);
- the old `lesson.js` (55 steps);
- `research/teacher-style.md` §3 and §5;
- Lecture 20 (`sources/lectures/Lecture 20 - Lec27_Turing_Machines.pdf`,
  16 slides, and `Lecture 20 - L_TuringMachines.png`);
- Lecture 21 (`Lecture 21 - L_TuringMachines_Part2.png`);
- Lecture 23 (`Lecture 23 - Undecidability_Part1.pdf`);
- Lecture 24 (`Lecture 24 - Limits of Compiler Optimization_Part1.pdf` and
  `Lecture 24 - Linked notes.png`);
- Lecture 25 (`Lecture 25 - Undecidability and Limits of Compiler
  Optimization_Part2.pdf`);
- Contest 2 Set A and Set B (`sources/assessments/`).

## 1. What the exam asks

Only Contest 2 has examined this block. Both sets ask definition-level
questions.

| Paper | Question as printed | Marks |
| --- | --- | --- |
| Contest 2 Set A, Q2 (p. 1) | "Which component stores symbols in a Turing machine? A. Tape B. State register C. Transition table only D. Input grammar" | 1 |
| Contest 2 Set A, Section C (p. 4) | Match "A. Recognizable language, B. Church-Turing thesis, C. Halting Problem, D. Multi-tape Turing Machine(TM), E. Decidable language" with "1. Halts on every input 2. May loop on a non-member 3. Same computability as standard TM 4. Asks whether computation terminates 5. Effective computation can be modeled by TM" | 5 |
| Contest 2 Set B, Q2 | "The Halting Problem asks whether: A. A program eventually halts on a given input …" | 1 |
| Contest 2 Set B, Q5 | "A language is recognizable if a Turing machine: … B. Accepts members but may loop on non-members …" | 1 |
| Contest 2 Set B, Q6 | "What constitutes a single 'configuration' of a Turing Machine during computation? … C. The current state, the current tape contents, and the current head position" | 1 |
| Contest 2 Set B, Q7 | "If language L is decidable, what can be concluded about its complement? … B. It is also decidable" | 1 |
| Contest 2 Set B, Q10 | "If a language L is Turing-recognizable, and its exact complement is also Turing-recognizable, what can definitively be concluded? A. L is Turing-decidable …" | 1 |

So the block earned 6 of 25 marks in Set A and 5 of 25 in Set B. The answer
key is A; A–2, B–5, C–4, D–3, E–1; A, B, C, B, A.

No past paper asked for a TM construction, a trace or a proof. The lectures
spend four slides on traces (L20 pp. 6–10) and the handwritten notes set
"Exercise 4.1.1: (q0, ▷aabbba) ⊢M …". The likely long answers, which are
unverified, are:

- tracing a δ table as configurations, one per line with the rule used;
- defining recognizable versus decidable, with one example each;
- stating the halting problem and sketching why it is undecidable;
- the direction of a reduction;
- whether Rice's theorem applies, and what that means for a compiler.

The walkthrough builds all of these on top of the MCQ facts.

The instructor's notation is Lewis–Papadimitriou, and the walkthrough uses
it throughout:

- `M = (K, Σ, δ, s, H)`, with ▷ the left end and ⊔ the blank;
- δ(q, σ) = (p, b), where b is either a symbol to write or an arrow ← / →
  to move. One step writes or moves, never both;
- on ▷ the only action is →, and ▷ is never written;
- a configuration is `(q1, ▷bbabba⊔)` with the scanned symbol underlined,
  and ⊢M means "yields in one step";
- her handwritten machines halt in **y** (accept); the slides say q_accept.
  We use y and n.

## 2. The beginner's starting point

From blocks 02 and 04 the learner knows:

- a DFA reads its input once, left to right, and remembers only its state;
- an NFA can branch;
- a PDA adds one stack, top on the right, and checks aⁿbⁿ by pushing and
  popping;
- grammars, and that "accept" means the machine says yes;
- the Chomsky ladder from block 01: regex, CFG, and "something stronger".

They do not know:

- that a machine may write on its input or move backwards;
- the tape, head, ▷ and ⊔;
- δ tables with write-or-move rows;
- configurations and ⊢;
- looping as a third outcome;
- decidable versus recognizable;
- the halting problem, reductions or Rice's theorem.

They have never traced a machine that changes its own input.

## 3. Concepts in teaching order

| # | Concept | Needs |
| --- | --- | --- |
| C1 | Why a stronger machine: aⁿbⁿcⁿ beats a stack | PDA (b04) |
| C2 | The tape, the head and the state register (▷, ⊔) | C1 |
| C3 | The rule book δ, write OR move, and M = (K, Σ, δ, s, H) | C2 |
| C4 | Trace the swap machine, written as configurations and ⊢ | C3 |
| C5 | Design a TM for aⁿbⁿ by marking pairs with X and Y | C3, C4 |
| C6 | Run the aⁿbⁿ machine: accept and reject, faded practice | C5 |
| C7 | Halt or loop: three outcomes and L(M) | C6 |
| C8 | The machine ladder: Chomsky hierarchy, TM variants, Church–Turing | C1, C7 |
| C9 | Decidable vs recognizable (recursive, RE, undecidable, non-RE) | C7, C8 |
| C10 | Complements: swap the answers, run two machines side by side | C9 |
| C11 | The halting problem and the diagonal argument | C9 |
| C12 | Reductions: known-hard ≤ new | C11 |
| C13 | Rice's theorem and what compilers cannot know | C12 |
| C14 | Recap and the exam card | all |

The old lesson's order is kept. Two changes:

- The aⁿbⁿ machine, a single slide in the old lesson, becomes a full design
  concept (C5) and a run concept (C6), with X/Y marking as the lead asked.
- The Chomsky ladder is restated with machines in C8.

## 4. Concept by concept

### C1 Why a stronger machine

- **Core idea:** a stack forgets the count while it checks; a machine that
  can write on its input and go back can cross off one a, one b and one c
  per round.
- **Analogies:**
  - a pile of plates (top only);
  - a notebook with a pencil and an eraser;
  - a to-do list you tick.

  **Chosen:** the notebook (from the notes). It shows three powers at once:
  read any page, write, and go back.
- **Build:**
  - a PDA stack (the `stack` element, top on the right) reads aabbcc. It
    pushes a a, pops on b b, and is down to `$` when the c's arrive: nothing
    is left to count them against;
  - then the TM idea on a row of cells: round 1 turns the first a, b and c
    into X, Y and Z; round 2 does the same again; then everything is
    crossed off, so the answer is yes.
- **Name it:** Turing machine; the ladder DFA → PDA → TM (L20 p. 2).
- **Trap:** "a TM is just a PDA with two stacks". This is not the course's
  framing, so it is skipped.
- **Check:** none (C2 checks the parts).
- **Exam line:** the ladder, one line per machine with its memory.

### C2 Tape, head, state register

- **Core idea:** three parts.
  - The tape holds every symbol: input, scratch work and answer.
  - The head looks at one cell.
  - The state register holds only which step of the plan we are on.
- **Analogy:** notebook = tape, pencil tip = head, a sticky note saying
  "step 3" = state register (from the notes).
- **Build:** the cells ▷ a b a ⊔ ⊔ ⊔ … appear one group at a time; a head
  marker ▲ slides under a cell; a state chip shows q0.
- **Name it:** tape, head, state register; left-end marker ▷, blank ⊔.
  Moving left on ▷ leaves the head where it is. The tape never runs out on
  the right.
- **Watch out:** the state register does not store symbols. It holds one
  name like q3. This is the Set A Q2 distractor.
- **Check:** Set A Q2 as printed.
- **Exam line:** Set A Q2, 1 mark.

### C3 The rule book δ and the formal definition

- **Core idea:** each rule says: in state q, scanning σ, go to state p and
  do b. Here b is a symbol to write or an arrow to move, never both.
- **Analogy:** a recipe card, "if the milk boils, lower the flame". This is
  reused from the stage picture, so there is no separate Picture scene.
- **Build:** her Example 1, erase every a, on ▷aaa. The six rows are on the
  stage. Each reveal lights the row used, flips a cell to ⊔ or slides the
  head, and updates the state chip: 8 steps in 5 reveals, ending in h.
- **Name it:**
  - transition function δ(q, σ) = (p, b), and halting state h;
  - then the quintuple M = (K, Σ, δ, s, H), each part pointed at in the
    erase machine: K = {q0, q1, h}, Σ = {a, ⊔, ▷}, s = q0, H = {h};
  - her two conditions: on ▷ only →, and never write ▷.
- **Watch out:** writing and moving in one step. Other books write
  (q1, X, R), but in her table that takes two rows.
- **Check:** what δ(q1, ⊔) = (q0, →) does.
- **Exam line:** the quintuple, the type of δ, and the two ▷ conditions.

### C4 Trace the swap machine; configurations

- **Core idea:** a trace is a list of snapshots. Each snapshot records the
  state, the whole tape and the head position, and one rule turns each
  snapshot into the next.
- **Analogy:** the pause button on a video game: what must be saved to
  resume exactly. Used inside the Name-it scene.
- **Build:** her Example 2 on ▷aabbba, head on the first a (slide 10;
  handwritten Exercise 4.1.1), in three scenes. Every step lights its δ
  row, flips or slides, updates the state chip, and rewrites the written
  configuration line under the tape:
  - steps 1–4;
  - steps 5–8, with step 5 the slide-8 example C₁ ⊢ C₂;
  - steps 9–13, ending in h.
- **Name it:** configuration (q, ▷…[x]…), where the brackets stand for her
  underline; yields ⊢M; ⊢M*; start and halting configurations;
  computation.
- **Watch out:** dropping the head position. (q1, ▷bbabba) is two
  different snapshots, so it is incomplete.
- **Check:** Set B Q6.
- **Exam line:** the full 13-line answer in her layout, in two columns,
  ending (q0, ▷aabbba) ⊢M* (h, ▷bbaaab⊔).

### C5 Design a TM for aⁿbⁿ

- **Core idea:** pair each a with one b by crossing both off: X for an a,
  Y for a b. If anything is left unpaired, say no.
- **Analogies:**
  - socks: clip one left sock to one right sock;
  - dance partners;
  - ticking two lists.

  **Chosen:** dance partners leaving the floor in pairs. Anyone left alone
  means the numbers were unequal.
- **Build 1:** the plan on the tape, no states yet: aabb → Xabb → XaYb →
  XXYb → XXYY → the next cell is ⊔, so yes.
- **Build 2:** the δ table, state by state, one reveal each:
  - q0: start of a round, and step off ▷;
  - q1: just wrote X, step right;
  - q2: run right over a and Y to the first b, write Y;
  - q3: just wrote Y, step left;
  - q4: run left over a and Y to the X, step right;
  - q5: a round started on Y, so check that only Y's remain, then ⊔ → y.

  Any pair not in the table goes to n.
- **Name it:** marker symbol (X, Y). y and n are her names for the two
  halting states. The rule is "missing row = reject".
- **Watch out:** stopping as soon as a round starts on Y. Without q5,
  `abb` would be accepted. Show (q0, ▷X[Y]b) and the leftover b.
- **Check:** in round 2 on aab, q2 reaches ⊔. What does that mean? (An a
  has no b partner → n.)
- **Exam line:** describe the idea in one line, then the table, then a
  trace. The machine is a new example; L20 p. 11 only names "the aⁿbⁿ
  machine".

### C6 Run the aⁿbⁿ machine

- **Core idea:** trust a design only after a yes run and a no run.
- **Build 1 (fully worked):** `ab`, all 8 steps in 6 reveals.
- **Build 2 (faster):** `aabb` round by round, 18 steps in 6 reveals.
- **Build 3 (with a blank):** `aab`, 12 steps. The text asks the learner to
  find the last row before it is shown; it is n.
- **Name it:** accept means halting in y, reject means halting in n, and a
  decider halts on every input. Decider is named in C9, so here we only say
  "this machine halts on every input".
- **Check (support faded):** from (q0, ▷X[Y]b) on abb, which configuration
  ends the run? (n, ▷XY[b]).
- **Exam line:** trace layout with a verdict line.

### C7 Halt or loop

- **Core idea:** a run can accept, reject, or never stop. Never stopping
  gives no answer at all.
- **Analogy:** a phone stuck on "loading…". You cannot tell whether it will
  finish.
- **Build:** her Example 3 on ▷aaaa, head on the first a. ← to ▷, → back,
  and the same configuration appears again and again. Then the same machine
  with the head on a blank halts at once (L20 p. 12).
- **Name it:** halt, loop, L(M). Rejected and looped strings are both
  outside L(M).
- **Watch out:** looping is not rejecting.
- **Check:** M loops on w. Is w in L(M), and did M reject it?
- **Exam line:** three outcomes; "rejects or loops".

### C8 The machine ladder

- **Core idea:**
  - each machine on the ladder adds memory: regular/DFA, context-free/PDA,
    context-sensitive/LBA, and the TM at the top;
  - adding tapes or choices to a TM makes it faster but no stronger;
  - the Church–Turing thesis says nothing stronger exists.
- **Analogy:** cooking with three pots instead of one (from the notes):
  faster, but no new dishes.
- **Build:**
  - the ladder rows appear bottom-up, each with its machine and a sample
    language: strings ending in ab; aⁿbⁿ; aⁿbⁿcⁿ; anything a program can
    check;
  - a two-tape picture is simulated on one tape: the tracks are written
    side by side, with marks for the heads.
- **Name it:** Chomsky hierarchy (types 3 to 0); multi-tape TM;
  nondeterministic TM (O(t²) and 2^O(t) simulations, from the L24 notes);
  Church–Turing thesis, which is a thesis, not a theorem.
- **Watch out:** "a multi-tape TM is more powerful". It is not: same
  computability (Set A match D–3).
- **Check:** the match item for multi-tape.
- **Exam line:** Set A match B–5 and D–3.

### C9 Decidable vs recognizable

- **Core idea:** some TMs always halt and say yes or no. Others say yes to
  members but may run forever on non-members.
- **Analogy:** two shopkeepers (from the notes). One always answers "in
  stock" or "not in stock". The other shouts yes when the item is there,
  but may search the godown forever when it is not.
- **Build:** a two-column picture with three inputs.
  - Decider column: accept / reject / reject.
  - Recognizer column: accept / reject / "…still running".
  - Then the nested boxes appear: decidable inside recognizable inside all
    languages, with an example each: aⁿbⁿ; HALT (Lu); Ld.
- **Name it:** decider, decidable (= recursive), recognizer, recognizable
  (= recursively enumerable, RE), undecidable (= not recursive), non-RE.
- **Watch out:** undecidable is two groups, RE-but-not-recursive and
  non-RE, not just "no machine".
- **Check:** Set B Q5.
- **Exam line:** Set A match A–2 and E–1, and the L20 p. 2 chain Regular ⊂
  CF ⊂ Decidable ⊂ Recognizable ⊂ All.

### C10 Complements

- **Core idea:**
  - swapping a decider's yes and no answers decides the complement;
  - for a recognizer the swap fails, because loops stay loops;
  - if both L and its complement have recognizers, run them side by side,
    one step each in turn. One of them must say yes, so the pair always
    halts.
- **Analogy:** two security guards at a door (from the notes).
- **Build 1:** M's accept and reject boxes swap places; an extra row
  "loops → still loops" turns rose for the recognizer.
- **Build 2:** M₁ and M₂ step alternately on w; M₂ says yes at step 3, so
  the answer is reject.
- **Name it:** complement L̄; the theorem "L decidable ⇔ L and L̄ both
  recognizable".
- **Check:** Set B Q10.
- **Exam line:** Set B Q7 and Q10; HALT recognizable but undecidable means
  its complement is not RE.

### C11 The halting problem and the diagonal argument

- **Core idea:**
  - no program can look at every program and input and always say
    correctly whether it halts;
  - any claimed checker can be fooled by a program that asks the checker
    about itself and does the opposite.
- **Analogy:** her party rule, "shake hands with everyone who doesn't
  shake their own hand" (L23 p. 2).
- **Build 1, the plain diagonal:** a grid with machines M1–M4 down the side
  and their codes w1–w4 across the top. Each cell says whether Mᵢ accepts
  wⱼ. Light the diagonal, flip it, and the flipped row disagrees with every
  machine on its own column. So no machine has that row, and the row's
  language Ld has no TM.
- **Build 2, the halting version:** suppose H decides HALT. D runs H on
  (M, ⟨M⟩) and does the opposite. Feed D its own code: both rows
  contradict.
- **Name it:** halting problem HALT = {(M, w) : M halts on w}; the
  diagonal language Ld; HALT is RE but not recursive (simulate and accept
  if it halts).
- **Check:** why is HALT still recognizable?
- **Exam line:** Set B Q2 and Set A match C–4; the 6-line proof.

### C12 Reductions

- **Core idea:** convert every question of a known-impossible problem into
  a question of the new problem with the same answer. If the new problem
  were solvable, the old one would be too.
- **Analogy:** her map app (L25 p. 1). Also, for direction: "put the
  known-impossible thing inside the new thing".
- **Build 1:** the pipe: instance x → converter (always halts) → f(x) →
  solver for P₂ → yes/no.
- **Build 2:** the direction. Known-hard ≤ new is valid; the reversed arrow
  is rose with "proves nothing".
- **Build 3:** Lu ≤ HALT. M′ turns accept into halt and reject into loop;
  check both directions.
- **Name it:** reduction P₁ ≤ P₂; theorem (a), undecidable passes forward.
- **Watch out:** the direction backwards.
- **Check:** which reduction proves X undecidable?
- **Exam line:** the 6-line template.

### C13 Rice's theorem and compiler limits

- **Core idea:** any yes/no question about what a program does (its
  language or behaviour), and not about how it is written, is undecidable
  when the answer is yes for some programs and no for others. So compilers
  must play safe.
- **Analogy:** judging a book by its cover (pages, font: easy) versus
  knowing what every story finally means (impossible in general).
- **Build 1:** sort questions into two bins, "about the text" and "about
  the behaviour".
- **Build 2:** the line-50 program, `P(x); line50: print("done");`. Line 50
  is reached ⇔ P halts on x, so a perfect reachability checker would
  decide HALT.
- **Name it:** Rice's theorem; semantic vs syntactic; nontrivial;
  conservative ("sound but incomplete"). The three layers of limits are
  undecidable, intractable and missing information.
- **Watch out:** "does M have 5 states?" is decidable, and register
  allocation is intractable, not undecidable.
- **Check:** does Rice apply to "Is L(M) finite?" and to "more than 10
  states?".
- **Exam line:** state Rice, apply the 3-question check, link to dead code.

### C14 Recap and exam card

- Recap 1 covers the machine: tape, head, state; δ write-or-move;
  configurations; three outcomes.
- Recap 2 covers the limits: decidable ⊂ recognizable; complements;
  halting; reduction; Rice.
- **Check:** the Set A Section C match, typed as 5 digits (25431).
- **Exam card:** the recipe for a trace plus the definition lines.

## 5. Where a "try it" widget earns its place

The engine's widgets are the tokenizer, regex, dfa and grammar widgets. The
`dfa` widget cannot write on a tape or move left, so no widget fits a TM.
This block has **no Try-it scenes**. It uses its check budget on the
Contest 2 question types instead.

**Wished for:** a `tm` widget. It would take a δ table in her write-or-move
notation and let the learner type an input, then step. The head would move,
cells would rewrite, the row used would light, and the configuration line
would be written underneath. The swap and aⁿbⁿ machines could then be
played with on any string.

## 6. How the block ends

The trace skill fades over three stages:

1. **Fully worked:** C3, erase on ▷aaa; C4, swap on ▷aabbba (13 steps,
   every one explained); C6 build 1, ab on the aⁿbⁿ machine.
2. **Less explained:** C6 build 2, aabb round by round. C6 build 3, aab,
   asks the learner to find the last row before it is shown.
3. **The learner does it:** the C6 check, abb from (q0, ▷X[Y]b) to the end.

The C14 exam card gives the recipe for a fresh paper. The definition side
ends with the real Set A match, typed as five digits.

## 7. Verification plan (Phase C)

`verify_walk.mjs` holds its own TM simulator in her notation. For every
trace scene it:

- parses the δ rows drawn on the stage;
- reads the starting configuration from the stage: the state chip, the
  tape cells and the head's x position;
- replays the reveals. After each reveal the visible state, tape and head
  must equal the simulator's configuration after a whole number of steps,
  always moving forward. The written configuration line must equal that
  configuration, and the marked row must be the rule used in the last step.
  Each scene starts where the last one ended.

It also checks:

- each machine's table against the course's printed table (erase, swap,
  loop) or against brute force (aⁿbⁿ: every string over {a, b} up to
  length 10, accepted exactly when it is aⁿbⁿ, and every run halts);
- the aⁿbⁿcⁿ round picture, by a marking simulator;
- the diagonal grid, the complement and side-by-side outcomes, and every
  check answer.

## 8. Phase D: cold self-review fixes

I read walk.json alone (stage text plus reveals, nothing from the plan) as a
beginner who had not seen the film. Fixes made:

1. c02-build called the state box a "register" before c02-name1 names it. Now it
   says "a small box", and name1 says "The small box is the **state register**".
2. c03-build1 used "q0 sees a" without saying what it means. It now says first:
   in state q0, with the head on an a.
3. c03-build2 said the unused rows give "every state and symbol" a rule. That was
   loose, so it now says q0 and q1 have a rule for every symbol.
4. c03-name1 used σ without a name. It now says "σ (sigma)".
5. c04-build1 now says the head starts on the first a "as on her slide", since a
   start off ▷ surprised a cold reader after c03.
6. c04-name2: the start configuration now includes "the input on the tape, and
   the head where the run begins". The old "head at the beginning" clashed with
   the swap run, which starts on cell 1.
7. c05-build3 jumps to round 3. It now names the rule used,
   δ(q0, Y) = (q5, →), so the jump is not a mystery.
8. c07-build2 now points ahead to "concept 11" instead of "the end of the
   block".
9. c08-name2: "t²" and "2^O(t)" were bare notation. They now read "t × t" and
   "exponentially more, but still finite". The multi-tape and NTM names were also
   visible before they were named; they now appear on the bold reveal.
10. c09-build2 had a confusing sentence about "every language with any TM inside
    all languages". It now says why group 1 sits inside group 2.
11. c09-exam glosses "CF" (context-free) on the chain.
12. c11-name: "D's row is Ld" mixed up a row with a set of strings. It now says
    the codes that D's row marks ✓ form Ld.
13. c13-name2 glosses register allocation in eight words.
14. The Contest 2 match check had been placed in c14 (the recap). The engine
    warns about a check before a build or name scene there, so it moved to c11.
    That is the first point where all five items have been taught.
15. Two checks had a right answer much longer than the distractors (c03, the
    old c11). The distractors were lengthened to a similar size.

Verifier fixes made during Phase C, which were not text changes:

- The step count is exact: the verifier steps by the step-label difference
  rather than to the first matching configuration. Example 3 repeats every two
  steps, so a step-4 drawing would otherwise have read as step 2.
- The continuity check (a scene continues the previous one) applies only to
  build scenes. Name, watchout and check pictures taken from the middle of a run
  are checked against the run they come from (the MIDRUN table).
- The HALT term pattern is case-sensitive, so "halts" is not read as "HALT".
