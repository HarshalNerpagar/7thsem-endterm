# Walkthrough v2: authoring system and feasibility

Status: council proposal, 2026-12-07. Nothing here is built. The exam is about
1–2 days away, and the learner has just started block 01.

## 1. Content model v2

Today a step is `{ title, board, caption, predict?, more?, keep? }`, with `board`
as one HTML string (`web/lib/content/types.ts` `Step`). v2 keeps that shape as
the fallback and adds three things as data: **beats** (an explanation revealed
one line at a time), **cues** (highlight and motion on named scene parts, played
in step with the beats) and **widgets** (interactions whose answers a script can check).

```ts
type Mark = 'focus' | 'evidence' | 'new' | 'done' | 'clash' | 'hidden'; // the v1 meanings
interface WalkFile {
  version: 2; topic: string;                 // 'b01', 'bottomup', ...
  chapters: { id: string; title: string; filmTime?: number }[];
  terms?: { term: string; plain: string; step: string }[];  // where each term is first defined
  steps: WalkStep[];
}
interface WalkStep {
  id: string;                    // stable, e.g. 'slr-fill-i2'; progress keys use it
  chapter: string; title: string;
  legacyStep?: number;           // the old lesson.js step this replaces (1-based)
  topics: string[];              // syllabus topic text, used for coverage
  scene: Scene;                  // what stays on screen for the whole step
  beats: Beat[];                 // 1–4; Space/→ reveals the next one
  interact?: Widget;             // gates Next, like predict does now
  examCard?: { ask: string; recipe: string[]; traps: string[] };
  more?: string; keep?: Scene | '';
}
interface Beat { text: string; cues?: Cue[]; hinglish?: string }
// text inline marks: "{evidence:FOLLOW(E)} decides the reduce"
interface Cue { target: string; mark?: Mark; move?: 'push'|'pop'|'shift'|'traverse'|'write'; value?: string }
type Scene =
  | { kind: 'html'; html: string }                          // old board, unchanged
  | { kind: 'table'; id: string; cols: string[]; rows: { head: string; cells: string[] }[]; split?: number }
  | { kind: 'automaton'; id: string; states: string[]; start: string; accept: string[];
      edges: [from: string, sym: string, to: string][]; layout?: Record<string, [number, number]> }
  | { kind: 'stack-input'; stack: string[]; input: string[]; action?: string }  // stack top on the right
  | { kind: 'tape'; cells: string[]; head: number; state?: string }
  | { kind: 'grammar'; prods: string[] }
  | { kind: 'tree'; root: TreeNode }
  | { kind: 'stack'; parts: Scene[] };                      // side by side, one level only
type Answer = { value: string | string[]; source?: Source };
type Source =
  | { engine: 'grammar'; grammar: string; query: string; stateMap?: Record<number, number> }
  | { engine: 'dfa' | 'nfa' | 'tm' | 'regex' | 'lexer'; machine: string; query: string }
  | { cite: string };                                       // theory: lecture page, reviewed by hand
type Widget =
  | { kind: 'choice'; prompt: string; options: string[]; correct: number; explain: string;
      wrong: Record<number, string>; why?: Record<number, string> }   // why = cue target per option
  | { kind: 'typed'; prompt: string; answer: Answer; explain: string; hint?: string; wrong?: Record<string, string> }
  | { kind: 'fill-cells'; table: string; cells: { at: [row: string, col: string]; answer: Answer }[]; explain: string }
  | { kind: 'next-move'; scene: string; prompt: string; answer: Answer; explain: string }  // click the arrow/cell/token
  | { kind: 'tag-tokens'; text: string; classes: string[]; answer: Answer; explain: string }
  | { kind: 'order'; items: string[]; answer: Answer; explain: string };
```

Cue `target` names a scene part: `cell:I2:*`, `state:q1`, `edge:q0:a:q1`,
`tok:3`, `stack:top`, `prod:3`. These are generated from the scene data, so a
lint can confirm that every target exists. Animation is limited to what
these cues express (mark, push/pop, shift, traverse an edge, write a cell).
There is no timeline editor and no per-step code.

Example step (block 06, the instructor's expression grammar):

```json
{
  "id": "slr-reduce-i2", "chapter": "slr-table", "title": "Where does r2 go in row I2?",
  "legacyStep": 31, "topics": ["SLR(1) ACTION & SLR(1) GOTO table population"],
  "scene": { "kind": "stack", "parts": [
    { "kind": "grammar", "prods": ["E → E + T", "E → T", "T → T * F", "T → F", "F → ( E )", "F → id"] },
    { "kind": "table", "id": "slr", "cols": ["id","+","*","(",")","$","E","T","F"], "split": 6,
      "rows": [{ "head": "I2", "cells": ["","","s7","","","","","",""] }] } ] },
  "beats": [
    { "text": "I2 holds the finished item {focus:E → T·}.", "cues": [{ "target": "prod:2", "mark": "focus" }] },
    { "text": "SLR writes the reduce under every terminal in {evidence:FOLLOW(E)}.",
      "cues": [{ "target": "keep:follow-E", "mark": "evidence" }], "hinglish": "Dot end pe hai, toh reduce." }
  ],
  "interact": { "kind": "fill-cells", "table": "slr", "explain": "FOLLOW(E) = { +, ), $ }, so r2 goes in those three columns.",
    "cells": [
      { "at": ["I2","+"], "answer": { "value": "r2", "source": { "engine": "grammar", "grammar": "expr", "query": "slr.action[2][+]" } } },
      { "at": ["I2",")"], "answer": { "value": "r2", "source": { "engine": "grammar", "grammar": "expr", "query": "slr.action[2][)]" } } },
      { "at": ["I2","$"], "answer": { "value": "r2", "source": { "engine": "grammar", "grammar": "expr", "query": "slr.action[2][$]" } } } ] }
}
```

## 2. Where content lives and how it loads

- `lessons/<folder>/walk.json` sits beside the unchanged `lesson.js`. Use JSON,
  not JS. Python and Node verifiers read it directly, and the v2 loader needs
  no vm sandbox for it. Named grammars and machines go in
  `lessons/<folder>/walk-data.json` (`{ grammars: {expr: "E -> E + T | T ..."}, machines: {...} }`).
- **v2 loader** (P1 owns `lib/content/load.ts`; this is a request, not an
  edit): `getBlockLesson` loads `lesson.js` as now. If `walk.json` exists, the
  loader parses it, validates it with zod and attaches it as `lesson.walk`. The P4
  player renders `walk` when present. Otherwise it calls `fromLegacy(step, i)`,
  which wraps an old step as `{ id: 'legacy-'+(i+1), scene: {kind:'html'}, beats:[{text: caption}], interact: predict }`.
  The result is one renderer, and all 19 old lessons still play.
- **Checks** keep their numeric `step`. The loader maps each one to the v2 step whose
  `legacyStep` covers it, and `check-content` fails on an unmapped check.
- **v1 bridge (needed before the exam):** `tools/walk/to_legacy.mjs` compiles
  `walk.json` into `lessons/<folder>/walk-legacy.js` (`window.courseLesson` shape).
  Beats join into the caption. Cues become `is-*` classes on the final board. `fill-cells` and
  `next-move` become typed predicts, and `tag-tokens` becomes a typed token list.
  The static player gets one new topic id per rebuilt block (e.g. `b01w`) in
  `assets/course-topic.js`'s map, a one-line coordinator edit. The learner can
  use the richer content on the working site even if P4 is not finished.

## 3. Verification

`tools/walk/verify.mjs` runs over every `walk.json` and fails on any mismatch:

- **Computed answers.** Every `Answer` with an engine `source` is recomputed:
  - `grammar` loads `assets/grammar-engine.js` in a vm and queries `ff`, `ll`, `slr`, `clr`, `lalr`, `lrTrace` and `ll1Trace`. `stateMap` maps the engine's state numbers to the instructor's, because hers are the ones on screen.
  - `dfa` and `nfa` use a new simulator of about 80 lines: run, ε-closure, move, subset construction and minimization. It must reproduce the b02 verification record for `(a|b)*abb`.
  - `tm` is a single-tape stepper with a step limit.
  - `regex` and `lexer` are ported from `lessons/b01-foundations/verify.py` (brute-force language comparison, keyword priority, longest match).
  - Answers with only a `cite` source are listed for a human reviewer.
- **Scene consistency.** A `stack-input` sequence must match the engine trace
  row by row. A `table` must match the engine table wherever it is filled.
- **Text lint** (`tools/walk/lint.mjs`):
  - Length: at most 25 words per beat, 4 beats and 60 words per step.
  - Highlights: exactly one `focus` per step, at most 3 marks per beat, and every cue target and inline mark exists in the scene.
  - Wording: a term used before its `terms[].step` is an error, and so is a `wrong` reason missing for any wrong option.
  - Markup: no inline `style`, hex colours or `<br>`.
  - Structure: about one widget per three steps, each chapter ends with an `examCard`, every blueprint topic has a step, and every `(new example)` is flagged.
- The writer never verifies its own block. A separate verifier agent runs the
  tools, then reads every `cite` answer against the source page.

## 4. Production plan

**Order.** `recommendedOrder` is 01 → 04 → 05 → 06 → 03 → 02 → 07 → 09 → 10 → 08.
By marks, block 06 is worth 10 of 15 in both mid-sems, then 04 (5 + 4 in Contest 1),
then 05. Block 06's primary lesson is still the old-brief `05-bottom-up` (71 steps, no blueprint).

**Estimates** (writer agent + independent verifier, per block):

| Block | Existing assets | Writer | Verify + fix | Total |
|---|---|---|---|---|
| 01 `b01-foundations` (50 steps) | blueprint, `verify.py` | 75 min | 30 min | **~2 h** |
| 06 `05-bottom-up` (71) | engine covers all; no blueprint | 2 h (+30 min blueprint-lite) | 45 min | **~3.5 h** |
| 05 `b05-predictive` (65) | blueprint, engine | 1.5 h | 40 min | ~2.5 h |
| 04 `b04-cfg` (68) | blueprint; verifier script not kept | 1.5 h | 60 min (new CFG/PDA checks) | ~2.5–3 h |
| 02, 03 | blueprints, b02 record | 1.5 h | 45 min | ~2.5 h each |
| 07–10 | old-brief lessons, no blueprints | 2 h | 45 min | ~3 h each |

**Parallelism.** Each writer edits only its own `lessons/<folder>/walk*.json`,
so blocks never conflict. The shared files are the schema, the lint, the
verifier and the bridge. Freeze them before the parallel batch starts, and
change them afterwards only through the coordinator. Walkthroughs render
nothing on the Mac, so the films' two-at-a-time limit does not bind. The limit
is review, so cap the run at **3 writers + 3 verifiers** at once.

**Batches** (T = start):

1. **T+0 → T+0:45, Batch 0.** The coordinator copies the types into
   `research/walkthrough-v2/schema.ts` and builds the lint, the verifier (grammar
   engine first, then the regex and lexer port) and the bridge. In parallel, the
   block 01 writer starts and delivers its first chapter by T+0:45 as the
   **style exemplar** for the other writers.
2. **T+0:45 → T+2:30, block 01 finished.** Verify, lint, bridge to `b01w`, and
   view it in a browser at laptop and desktop sizes. Ship it to the learner.
3. **T+0:45 → T+4:30, Batch 1: 06, 05 and 04 in parallel.** Merge and hand over in the
   learner's study order (04 → 05 → 06), because each block builds on the one
   before. If only two can be staffed, drop 04: its current walkthrough is
   recent and blueprint-based.
4. **After the exam:** 02 and 03, then 07–10, then the React widgets in P4
   (`next-move` clicks, animated `stack-input`, `tag-tokens` drag).

**What is realistic.** Before the exam, the rebuilt 01, 06, 05 and possibly 04
reach the learner through the v1 bridge. They get beats, highlights and computed
interactions, delivered as typed and choice predicts. P4 is estimated at 2–2.5
days, so Brilliant-style direct manipulation in React is after the exam. A
learner one day out also cannot use ten new walkthroughs. For 03, 02 and 07–10,
the better use of the time is the two-hour revision notes and the tagged quizzes
that already exist.

## 5. Risks and mitigations

| Risk | Mitigation |
|---|---|
| **New content is wrong** (a wrong table cell is worse than none) | Every computed answer has a `source` that the verifier recomputes, and the build fails on a mismatch. The verifier is a different agent from the writer. Use her state numbering via `stateMap`, her layouts (stack top on the right, `sN`/`rN`/`acc`), and her worked examples. Flag `(new example)`. Learner-visible content ships only after the lint and verifier pass. |
| **Learner loses their place** | Leave `lesson.js` untouched. v2 uses a new key `compiler-design:<topic>:walk2-step` (a step id). On first open, it maps the old `walk-step` number to the v2 step with that `legacyStep`. Predict and check history stays on the old keys, and the old walkthrough stays as "Earlier version". Do not ship v2 of a block mid-session; tell the learner which block changed. |
| **Inconsistency across blocks** | Use one frozen schema, one exemplar chapter (block 01), the same four highlight meanings, and a shared `terms` glossary format. The lint enforces word budgets and highlight counts the same way everywhere. The coordinator reviews the first chapter of each block before the writer continues. |
| **Scope creep** | Fixed vocabulary: 8 scene kinds, 6 widget kinds and 5 cue moves. A new kind needs coordinator approval and goes to the post-exam backlog. No film re-renders, no new animation engine and no edits to `web/` before the exam. Time-box each block. At 1.5× its estimate, ship what passes verification and fall back to legacy steps for the rest. A block may be part v2 and part `html` scenes. |
| **Bridge and React player drift** | Both read the same `walk.json`. Run the P4 unit tests and `to_legacy` on every file in `check-content`. |
