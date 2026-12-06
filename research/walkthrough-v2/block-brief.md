# Brief for writing one block's walkthrough v2

The learner tried block 01 and liked it: "nice, I like it, the explanations
and animations feel pretty good." They want every block built to the same
standard or better, with real brainstorming before writing and the simplest
possible explanations. Quality comes before speed.

## Binding inputs

- `research/walkthrough-v2/spec.md` is the binding decision spec: the
  concept-unit order, text rules, motion, and the `walk.json` schema.
- `lessons/b01-foundations/build_walk.mjs`, `verify_walk.mjs` and `walk.json`
  are the reference implementation. Copy their helpers and structure:
  - `(x, y)` is the element centre in a 1000×600 box;
  - element sizes follow the `sizeOf` formula;
  - a `fly` onto a slot fills that slot.
- `research/walkthrough-v2/b01-beginner-review.md` lists the mistakes the cold
  reviewer caught in block 01. Avoid them from the start:
  - notation with no plain reading;
  - facts that first appear in an exam line;
  - a picture that contradicts the text;
  - ambiguous verbs ("read" where "run" was meant).
- The engine already renders these stage and widget kinds:
  - **stages:** `elements` (free layout), `automaton` (SVG, with an optional
    input tape), `table` (cells `<head>:<col>`), `tree`;
  - **widgets:** `tokenizer`, `regex`, `dfa`, `grammar` (FIRST/FOLLOW and LL(1)
    panels).

  Named data goes in `walk.data` or a sibling `walk-data.json` as `machines`,
  `tables`, `trees` and `grammars`. Read `web/lib/walk/schema.ts` and
  `web/lib/walk/types.ts` for the exact shapes, and
  `web/lib/walk/fixture.walk.json` for an example of every kind.
- The instructor's conventions, from `research/teacher-style.md`:
  - the stack top is on the RIGHT for LL(1), LR and PDA;
  - sN / rN / acc entries;
  - traces as Stack | Input | Output;
  - her own example grammars and wording wherever the course has them.
  Course evidence comes from `sources/README.md` (lectures, contests,
  mid-sems) and `research/first-five.md`.

## Process for your block (all phases are required)

### Phase A: brainstorm and plan

Write `lessons/<folder>/walk-plan.md` before any JSON. It should cover:

1. **What the exam asks** on this block: the questions, marks and expected
   working, quoted from `sources/` with file and page.
2. **The beginner's starting point:** what they know from earlier blocks and
   what they don't.
3. **The concept list** (8–14) in teaching order, with the prerequisite of
   each.
4. **For each concept:**
   - the one-sentence core idea in plain words;
   - the best everyday analogy (consider 2–3 and pick one);
   - the tiny example to build, and its animation plan: what appears, groups,
     flies, traces or is marked, reveal by reveal;
   - the classic misconceptions and traps;
   - the check question, which must be answerable from what was shown.
5. **Where a "try it" widget earns its place.**
6. **How the block ends:** the learner can do the block's exam question
   end to end on paper. Build up to it with a fully worked example, then one
   with a blank, then the learner doing it with support (the faded worked
   example).

Think hard here. A weak plan cannot be rescued by good JSON.

### Phase B: write it

Write `lessons/<folder>/build_walk.mjs`, which generates `walk.json`, plus any
`walk-data.json`.

- Follow the spec order: Why → (Picture it) → Build → Name it → (Watch out) →
  (Try it) → (Check) → Exam line.
- Build scenes carry the teaching: several reveals, each with stage moves, so
  the result is constructed in front of the learner.
- Text: 40–90 words per scene, Class 7–8 English, warm and direct.
  - Use a Hinglish "Yaad rakho" cue about once per concept.
  - Keep highlight marks to five or fewer per scene, and never highlight the
    answer.
  - Every term goes in `glossary` and is named in its Name-it scene before it
    is used anywhere else.
- Give every scene a `legacyStep`, mapping it to the old `lesson.js` step it
  replaces.
- Make the stages beautiful and legible: code and symbols large, no overlaps,
  and labels short. Use the automaton, table and tree stages where they fit.
  - Animate tables cell by cell (`set` + `mark`).
  - Animate traces row by row.
  - Animate parse trees node by node.

### Phase C: verify

Write `lessons/<folder>/verify_walk.mjs`, modelled on block 01's. It must check:

- **Schema and layout:** unique ids, every move points at a real id, and
  nothing overlaps or leaves the stage after any reveal.
- **Every fact, recomputed:**
  - parsing blocks use `assets/grammar-engine.js` for FIRST/FOLLOW, the LL(1)
    table, LR(0) items and states, SLR/CLR/LALR tables and traces;
  - automata, PDA and TM blocks use small simulators;
  - TAC, runtime and optimization blocks use small interpreters or checkers.
  - The engine's LR state numbering can differ from the instructor's. Map it
    explicitly.
- **Text lint:**
  - no term before its Name-it scene;
  - word budgets;
  - five or fewer marks per scene;
  - no Check before Build and Name-it;
  - Checks plus Try-its at most 22% of scenes;
  - no highlight containing a check answer.
- Run `cd web && npm run check`. It validates every `walk.json` with the real
  zod schema. It is read-only, so it is safe to run while others work.

Fix until everything passes.

### Phase D: cold self-review

Re-read only `walk.json`, as a beginner who has seen nothing else. Fix every
gap. Put a short list of what you fixed in `walk-plan.md`.

## Rules

- Edit only your own `lessons/<folder>/` files. Do not edit `web/`, other
  blocks, `lesson.js`, or the notes.
- Do not run `npm run build` in `web/`. Other writers share that folder, and
  the lead rebuilds and checks rendering centrally.
- If the engine truly cannot show something you need, design it with an
  `elements` stage, which can show almost anything. Report the missing
  feature to the lead rather than editing `web/`.
- Commit only your folder's files on the current branch. End the message with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. If a commit races
  with another writer's, retry it.
- In your final report give:
  - the concept list;
  - scene counts by kind;
  - the verify output;
  - two sample scenes as plain text;
  - any engine feature you wished for.
