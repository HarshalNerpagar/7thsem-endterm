# Block 08 walkthrough: cold beginner and correctness review

Date: 2026-12-07. The reviewer first read only spec §2–§4 and `walk.json`, as a
student who knows blocks 02 and 04 (DFA/NFA, PDA) but has never seen a Turing
machine or decidability and has not watched the film. Each stage was played
reveal by reveal from a text dump of every element and move. The reviewer then
read the b01 and b04 reviews and checked the file against the sources:

- `sources/syllabus.md` lines 106–121;
- Lecture 20 slides and handwritten notes;
- Lecture 23 and Lecture 25;
- Contest 2 Sets A and B;
- `subjects/compiler-design/notes/08-turing-decidability.md`.

Fixes were made in `build_walk.mjs` only. `walk.json` was regenerated,
`verify_walk.mjs` passes, and `web: npm run check` passes.

## Verdict

The arc is sound, and every syllabus line for this block is covered. The
notation follows the instructor exactly: one step writes **or** moves, ▷ marks
the left end, ⊔ is the blank, and the scanned symbol is underlined. A learner
who finishes the walkthrough can:

- **trace a TM in her notation**: δ rows, configurations, ⊢M, and a verdict line
  (c03, c04, c06);
- **define decidable, recognizable and undecidable, each with an example**:
  aⁿbⁿ is decidable, HALT is RE but not recursive, and Ld is non-RE (c09, c11);
- **write the halting proof in five lines**: suppose H, build D, run D on its
  own code, reach a contradiction (c11-build2, c11-exam);
- **write a reduction**: get the direction right, use a converter that always
  halts, and check the answer in both directions. Lu ≤ HALT is worked
  (c12, six-line template).

One real error was found: c04-name2 named the wrong step pair. The rest were
gaps that leave a beginner unsure:

- notation used without a plain reading;
- the idea of feeding a machine its own code;
- the instructor's ↗ and diagram notation;
- one giveaway hint before a check.

## Independent re-derivations (by hand, then compared with the file)

- **Swap machine on ▷aabbba**, head on the first a, as in her slide 10 and
  handwritten Exercise 4.1.1:
  - (q0, ▷[a]abbba)
  - ⊢ (q1, ▷[b]abbba)
  - ⊢ (q0, ▷b[a]bbba)
  - ⊢ (q1, ▷b[b]bbba)
  - ⊢ (q0, ▷bb[b]bba)
  - ⊢ (q1, ▷bb[a]bba)
  - ⊢ (q0, ▷bba[b]ba)

  These six steps match the file. Step 5 is slide 8's C₁ ⊢M C₂. The run halts
  at step 13 in (h, ▷bbaaab[⊔]), and slide 10 has the same 14 rows. ✓
- **aⁿbⁿ machine on aabb**:
  - (q0,[▷]aabb)
  - → (q0,▷[a]abb)
  - X (q1,▷[X]abb)
  - → (q2,▷X[a]bb)
  - → (q2,▷Xa[b]b)
  - Y (q3,▷Xa[Y]b)
  - ← (q4,▷X[a]Yb)
  - ← (q4,▷[X]aYb)
  - → (q0,▷X[a]Yb)
  - X (q1,▷X[X]Yb)
  - → (q2,▷XX[Y]b)
  - → (q2,▷XXY[b])
  - Y (q3,▷XXY[Y])
  - ← (q4,▷XX[Y]Y)
  - ← (q4,▷X[X]YY)
  - → (q0,▷XX[Y]Y)
  - → (q5,▷XXY[Y])
  - → (q5,▷XXYY[⊔])
  - y (y,▷XXYY[⊔])

  That is 18 steps, and it matches the step labels and grouping in c06-build2. ✓
- **Other runs**:
  - ab is accepted in 8 steps. ✓
  - aab is rejected in 12 steps, ending at (n, ▷XXY[⊔]). ✓
  - abb is rejected, ending at (n, ▷XY[b]). ✓
- **Erase machine on ▷aaa**: 8 steps, which matches the 9 rows of slide 6. ✓
- **Loop machine**:
  - Head on the first a: it bounces between ▷ and a forever.
  - Head on the ⊔: it halts in one step.
  - Both cases match slide 12. ✓
- **Contest 2 Set A, Section C key**: A–2, B–5, C–4, D–3, E–1. This matches
  the c11-check answer, and both distractors are real swaps (A↔E, B↔D). ✓
- **Diagonal flip** in c11-build1: ✓✗✓✗ becomes ✗✓✗✓. ✓
- **Instructor examples against her slides**:
  - The erase rows match slide 5, and the swap rows match slide 9. On slide 9
    she writes `a, b, ⊔` where the file writes `a/b/⊔`.
  - The loop rows match slide 12.
  - The quintuple, the type of δ and conditions (a) and (b) match the
    handwritten notes.
  - The party analogy and the map-app analogy are quoted correctly.
- **Contest marks**: Set A has 6 marks on this block (Q2 plus the 5-mark
  match). Set B has 5 (Q2, Q5, Q6, Q7, Q10). So "5 to 6 of 25" is right.

## Findings by scene

Status: **fixed** = changed in the generator. **left** = kept, with the reason.

### Wrong or likely to cost marks
- **c04-name2 R1** said "the step-5 line yields the step-6 line". The stage
  shows (q0, ▷bb[b]bba) ⊢M (q1, ▷bb[a]bba) by δ(q0, b) = (q1, a), which is step
  4 → step 5. **Fixed**.
- **c08-watch R2** gave the exact contest wording, "Same computability as a
  standard TM is the match the contest wanted". The next scene is a check on
  exactly that match, so the check could be answered by copying. **Fixed**:
  the watch-out now says "same power, only faster or neater. A plain TM can
  always imitate them". The learner must still map that to the option.
- **c14-exam R1** called a trace "the likely longer question". No past paper
  has one, and c05-exam already says so. **Fixed**: "A longer trace question is
  possible".

### Beginner would be lost
- **c11-build1 / c11-why**: "Each is written as a code string" assumed the
  learner sees how a machine can be input to another machine. This idea is
  the heart of the diagonal and halting proofs. **Fixed**:
  - c11-why now says "A program is just text, so it can be fed to another
    program, or even to itself".
  - c11-build1 says the code is "its rule table spelled out in 0s and 1s".
- **c11-build1**: ✗ was not defined. A learner could read ✗ as "rejects" and
  lose the loop case that Ld depends on. **Fixed**: "✗ if it rejects or loops".
- **c04-build1**: `δ(q1, a/b/⊔)` was never read aloud. **Fixed**: "`a/b/⊔` is
  short for three rows, one per symbol".
- **c03-exam R2**: in `δ: (K − H) × Σ → K × (Σ ∪ {←, →})` the same arrow means
  "gives" and also "move right". **Fixed**: one sentence separates the two.
  The 33-word sentence was also split.
- **c03-name2**: in block 01 Σ was the input alphabet. Here it includes ⊔, ▷
  and the markers. **Fixed**: "(In a DFA, Σ held only input symbols.)"
- **Start position.** Erase and aⁿbⁿ start on ▷, but swap and loop start on
  the first a, as on her slides. c04-name2 said only "the head where the run
  begins". **Fixed**: the head sits where the question puts it, on ▷ or on the
  first input symbol, and "the ▷ row makes both work".
- **c09-build2**: the group 3 example ("M does not accept its own code") came
  with no pointer forward. **Fixed**: "Concept 11 explains its example".
- **c13-name2**: "sound but incomplete" was not defined. **Fixed**: "sound
  (never a wrong "safe") but incomplete (they miss some safe changes)".
- **c08-name2**: "A plain TM copies t of its steps" used an ambiguous verb.
  The learner had already flagged ambiguous verbs. **Fixed**: "can imitate".

### Misleading or inconsistent
- **c02-name2 vs c03-name2**: the slide says the head "stays" if told to move
  left on ▷, but the formal rules say the only action on ▷ is →. **Fixed**:
  c02-name2 adds "Her formal rules go further: on ▷ the only move is right."
- **c03-build2 vs c05-build3**: c03 says the unused rows exist "so that q0 and
  q1 have a rule for every symbol", but the aⁿbⁿ table leaves rows out.
  **Fixed**: c05-build3 R5 says "This note stands for every missing row".
- **c04-name1**: her slide 7 writes (q1, ▷bbabba⊔), and her notes drop the
  trailing ⊔. **Fixed**: "Slide 7 also shows the first ⊔ at the end." The
  verifier pins the exact string "(q1, ▷bbabba)", so it stays.
- **c13-name1**: "nontrivial: true for some machines" is loose, because the
  property belongs to the language. **Fixed** in the text: "true for the
  languages of some machines". The stage label is short and was left as it is.

### Missing instructor notation
- **↗ for loops.** Def 4.2.4 in her handwritten notes writes M(w) = ↗. A
  learner meeting it in the paper would not know it. **Fixed** in c07-name R1:
  "her notes write M(w) = ↗".
- **Machine-schema diagrams.** The handwritten notes draw machines as chains,
  for example R, L⊔, dR, with arrows labelled by symbols. Examples are the
  aⁿbⁿcⁿ machine, the copy and shift machines and 4.1.7. The walkthrough only
  teaches δ tables. **Partly fixed**: c05-exam R3 now names the diagram form
  and points to the block 08 notes, which explain it. **Left**: a full concept
  would add 6–8 scenes to an already long block. The Lecture 20 slides use
  tables, and no paper has asked for a diagram. Add this as a short optional
  concept if the learner wants it.

### Left as is
- **c06-check repeats c05-watch.** Both finish abb from (q0, ▷X[Y]b), and
  c05-watch shows the final (n, ▷XY[b]) on stage. So the check is recall
  rather than a fresh trace. `verify_walk.mjs` pins both scenes to abb (lines
  245, 387–395), and the brief limited changes to the generator. Recommended
  change: move the check to `aabbb` from (q0, ▷XX[Y]Yb). The answer is
  (n, ▷XXYY[b]), and the distractor (n, ▷XXY[Y]b) catches stopping at the
  first Y. Update the verifier at the same time.
- **c05-check and c06-build3** both ask what happens when q2 meets ⊔ on aab.
  The repeat is short, and it is reinforcement. **Left**.
- **c11-build2 source** cites "Lecture 23 p. 2 (H₂, hello world)". The text
  layer of the Lecture 23 PDF has the party analogy but no H₂. H₂ may be in an
  image, or in the notes' other source. The proof itself is standard and
  correct. **Left**, flagged for a source check.
- **c08-name2**: "2^O(t)" uses big-O notation. A 7th-semester student knows
  it, and the text says "exponentially more". **Left**.
- **c01-build**: the cross-off plan does not check letter order (abcabc).
  It is an intuition scene, and the full δ-table design comes in c05. **Left**.
- The other long-sentence warnings come from the original text. They are
  exam-line quotations. **Left**.

## Verify output (after fixes)

```
walk.json: 14 concepts, 106 scenes, 39 glossary terms
scenes by kind: why 13, picture 8, build 28, name 20, exam 14, watchout 9, check 12, recap 2
checks + try-its: 12/106 = 11.3%
words per explanation scene: min 40, max 90, mean 64
(b) facts recomputed: 2276 (19 TM trace scenes replayed, 84 configurations stepped)
OK: all checks pass
web: npm run check → check: ok
```
