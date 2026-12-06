# Walkthrough v2: interactivity

Council member: interactivity. How can learner input drive the walkthrough for a
written paper? Brilliant claims are from its own pages unless marked.

## 1. What makes Brilliant work, and what transfers

**Mechanics read in sources**

- **Question before procedure.** Brilliant "often asks a question before
  presenting a procedure"; the learner moves, tests, estimates or chooses.
  Case's "Place Your Bets": give the answer "only after they've wrestled with
  the question".
- **One idea per section, simplest useful case first**, with a planned
  "difficulty ramp" and "aha moment" (Brilliant blog, 2025).
- **Feedback while reasoning is fresh**, so the learner revises rather than
  being marked wrong. A third-party review says wrong-answer explanations are
  often interactive. Learners are told to read explanations even when right.
- **Scaffold fades.** In practice "scaffolding, visual aids, and tutoring
  support fall away"; a skill check closes each concept and earlier-idea misses
  schedule review.
- **Hints (Khan Academy).** "Try to answer it first before asking for a hint";
  all hints together form a worked example; rationales follow submission.
- **Step-checked constructions (JFLAP).** In NFA→DFA the learner drags from a
  group, picks a symbol and types the target set; a wrong set is "gently
  chastised" and nothing is added. State Expander and Complete are optional help.

**What does not transfer to a written exam**

- **Wordless "fall in the pit" feedback.** Marks need a written reason, so every
  correct move also shows its one-line justification in exam wording.
- **Manipulatives that never reach notation.** Each widget ends on what goes on
  paper: table layout, set braces, `⟨id,1⟩`, stack top on the **right**
  ([teacher-style.md](../teacher-style.md)).
- **20+ problems per concept, open sandboxes, streaks, XP.** With the exam days
  away: one ramped example, one fresh transfer item, and only mark-predicting
  stats.

## 2. Widget catalogue

Answers are computed: grammar widgets call `GrammarEngine.analyse()`,
`ll1Trace()`, `lrTrace()` (typed in `web/lib/grammar-engine.d.ts`); automata
widgets use a small new `runFA(machine, input)`. All keep the v1 `point()`
contract: a wrong answer pulses the deciding item and shows its authored (or
computed) reason.

| # | Widget | Learner does | Right / wrong feedback | Blocks |
|---|---|---|---|---|
| 1 | **TokenTap** | Taps where the next lexeme ends in a source line, then picks its token class. | Right: a `⟨id,1⟩` chip drops into the token stream and the symbol table grows. Wrong (e.g. stops at `new` in `newval`): highlights the longer match and says "longest match wins". | 01, 03 |
| 2 | **PhaseSort** | Drags phase cards into order, or drops an error card (`int x; x="hi"`) onto the phase that catches it. | A wrong slot shows what that phase can see: "the lexer sees only characters; `x="hi"` is valid tokens". | 01, 07, 09 |
| 3 | **StringSort** | Sorts 6–8 strings into *in L* and *not in L* for a regex or a description. | Each misplaced string shows its failing position, e.g. "ends in `a`; tail must be `abb`". | 01, 02, 04 |
| 4 | **RegexBench** | Builds a regex from chips (`a b | * + ? ( ) [0-9] \.`) or types it. The test strings turn green or red live. | Done when all *should* strings match and no *should-not* string does. Wrong: shows the first string that disagrees and why. | 01, 02, 03 |
| 5 | **MachineStepper** | DFA/NFA/PDA. Clicks the state the marker will reach *before* it moves. The NFA has a set of active states and the PDA has a stack shown top-right. | Right: marker moves and the read count updates. Wrong: the arrow labelled with that symbol pulses. Acceptance is asked only after the last symbol. | 02, 03, 04 |
| 6 | **SetBuilder** | Drags chips into a set box for ε-closure, FIRST, FOLLOW or `move(T,a)`. | Per chip: a wrong extra is flagged with a reason ("ε in FOLLOW? never"). A missing chip shows a count and then a hint naming the production that adds it. | 02, 05 |
| 7 | **TableFill** | Fills one blank cell in a mostly given table: subset-construction row, LL(1) `M[A,a]`, or SLR/CLR ACTION entry. | A wrong answer shows the computing rule: "a ∈ FIRST(+TE′) so `E′→+TE′`", or "reduce on FOLLOW(E) only". The engine also reports conflicts, so "two entries" can be the correct answer. | 02, 05, 06 |
| 8 | **TraceStepper** | Parse-trace rows (Stack, Input, Action). Picks the next action before the row appears: shift, reduce by *p*, apply *p*, accept, error. | Right: the row animates in. Wrong: the table cell the parser would consult is highlighted. | 04, 05, 06, 09 |
| 9 | **HandlePick** | Drags across a span of a sentential form to mark the handle. | A wrong span gets a reason: "not a right-hand side", or "`E+T` is an RHS but reducing it leaves no viable prefix". The answer comes from `lrTrace` reduce rows. | 04, 06 |
| 10 | **DerivationBuilder** | Picks the nonterminal to expand and the production, and the parse tree grows. In ambiguity mode, builds a second tree for the same string. | A wrong pick in leftmost mode says "expand the leftmost nonterminal". Two distinct trees show the "ambiguous" verdict. | 04, 05, 07 |
| 11 | **ItemDrawer** | Starts from the kernel of an LR(0)/LR(1) state, adds closure items from a production tray, then drags the dot-shift to make GOTO. | Missing item: "dot is before `T`, so add every `T→·…`". The engine's `lr0`/`lr1` collections give state numbers in textbook order. | 06 |
| 12 | **TACWriter** | Types one TAC line at a time for an expression, or rewrites TAC for an optimization. | Lines are parsed and checked by renaming temporaries and running both versions on sample values. Wrong: "two operators on one line", or "value differs when b=2". | 07, 09, 10 |
| 13 | **TMTape** | Chooses (write, move, next state) for the head from the rule table, or predicts the tape after *k* steps. | The head, tape cell and state are each marked right or wrong. Halt and reject are explicit. | 08 |
| 14 | **PaperCheck** | Writes the full answer on paper with a timer, then ticks a rubric of 4–6 lines the examiner would look for. | No auto-grade. Unticked lines link back to the beats that taught them. | all |

**React notes**

- **Shared shell.** Every widget is rendered by
  `<Beat kind="…" spec={…} onResult={…}/>`. Widgets are pure functions of
  `spec` plus local state. They report `{correct, parts, hintLevel}` to the
  shell, which owns retries, Show me, confidence and storage.
- **Drag and drop.** Use `@dnd-kit` for drag. Every drag must also work as
  tap-to-select then tap-to-place, for the keyboard and when a trackpad drag
  is awkward.
- **Diagrams.** One data-driven SVG `Graph` (states with x/y, edges) serves
  DFA, NFA, PDA and LR automata.
- **Text answers.** Reuse the v1 `canonical()` from
  `assets/course-topic.js` for typed sets, so `{b, a}` equals `{a,b}`.
- **Tests.** A Vitest suite runs every spec through the engine and fails if
  an authored `answer` disagrees with the computed one (like v1 `verify.py`).

## 3. Block 01 as an interactive sequence (15 beats, ~18 min)

The anchor is the instructor's `newval = oldval + 12` (Lecture 01 p. 16). The
hook is Mid-Sem Set A Q2, `num`.

1. **Hook (show).** The exam line "regex for positive numbers with optional
   decimal fraction". Solved at beat 15.
2. *TokenTap*: where does the first word of `newval = oldval + 12` end?
   Stopping after `new` gives the longest-match reason.
3. *TokenTap* on the rest builds `⟨id,1⟩ ⟨=⟩ ⟨id,2⟩ ⟨+⟩ ⟨num,12⟩`; spaces
   vanish (whitespace is stripped).
4. *PhaseSort*: order the six phases; front/back end, symbol table and error
   handler slide in (show).
5. *PhaseSort* error mode: `x = 3 $ 4`, `x = + ;`, `int x; x = "hi"` onto
   lexical, syntax, semantic. **Sure/unsure.**
6. *TokenTap* on `if count <= 10`: label pattern, token, lexeme, attribute.
   Exam card after.
7. Show Σ = {a, b}; *StringSort*: which are strings over Σ (`ε`, `ab`, `abc`,
   `ba`)?
8. Predict (v1): how many strings in ∅ and in {ε}? The "most common slip".
9. *StringSort* rounds for `a|b`, `ab`, `a*` (ε included in the star round).
10. *StringSort* for `ab*|c` (`abab`? `c`?), then `(a(b*))|c` animates.
    **Sure/unsure.**
11. Predict: is ε in L₁⁺ for L₁ = {a,b,c,d} (Lecture 02 p. 9)?
12. *RegexBench*: rewrite `(0|1|…|9)` as `[0-9]`; tests stay green.
13. *RegexBench* `id`: tests `x`, `x1`, `newval`, `1x`, `_`; near miss
    `[a-z]+[0-9]*` fails `a1b`.
14. *RegexBench* `num`: `12`, `3.14` in; `.5`, `12.`, `1E` out (Lecture 03
    pp. 20–23). `[0-9]*` is shown to accept ε.
15. *PaperCheck*: write `digit`, `digits`, `num` and `[0-9]+(\.[0-9]+)?`.
    Rubric: names defined before use, `+` not `*`, `?` for the fraction, dot
    escaped.

Stretch: a *PhaseSort* variant sorting `aⁿbⁿ`, `id` and balanced brackets
into regular or not regular.

## 4. Rules

- **Act vs show.** Act when the move is one written in the exam (token, set
  member, cell, trace row, regex) or when a common wrong answer is worth
  catching. Show definitions, structure revealed after a verdict, and facts the
  learner cannot yet derive. Never ask a pure guess: the deciding evidence must
  be on screen.
- **Rate.** One decision per 40–60 s. At most two show-only beats in a row and
  four acts before a short show names the idea. 12–16 beats, 15–20 min per
  block.
- **Hints and retries.** (1) A wrong try shows that answer's reason and pulses
  the evidence. (2) The second wrong try unlocks *Hint*, naming the rule
  ("FOLLOW gets FIRST of what comes after"). (3) *Show me* is always there; it
  plays the step, then asks for one redo with the solution hidden. Multi-part
  widgets mark only wrong parts, so retries never re-ask correct work.
- **Confidence.** "Sure / Unsure" on checkpoint beats only (about one per
  chapter), after choosing and before Check. Store the existing hub type
  `"sure" | "guess"`; sure-but-wrong feeds "Fix a confident mistake"
  (`assets/hub.js`).
- **Fading.** First use of a widget in a block highlights the evidence; later
  uses do not. The last beat is *PaperCheck* or a fresh item with no hints,
  keeping unaided, assisted and skipped results apart.
- **Recording.** Keep the v1 key
  `compiler-design:<topic>:walk-step:predict:<n>` and extend
  `PredictRecord` compatibly:

  ```ts
  interface PredictRecord {
    first: boolean;             // all parts right on the first Check
    tries?: number;             // Check presses
    skipped?: boolean;          // used Show me
    hints?: number;             // 0–2 hint levels opened
    conf?: "sure" | "guess" | null;
    redo?: boolean;             // solved the hidden redo after Show me
    kind?: string;              // widget kind, for analytics
    tags?: string[];            // concept tags for weak topics
  }
  ```

  Readers that know only `{first}` keep working. *PaperCheck* writes the
  existing `check:<n>` record with the ticked rubric lines as `answer`.

## 5. Data schema

A beat is plain JSON in the lesson file. Authors give inputs and optional
reasons; the widget computes the answer, and an authored `answer` is only a
cross-check.

```json
{
  "title": "Build num",
  "say": "Positive numbers, optional fraction. <b>.5</b> must fail.",
  "tags": ["regex", "regular-definitions"],
  "checkpoint": true,
  "beat": {
    "kind": "regexBench",
    "tray": ["[0-9]", "+", "*", "?", "(", ")", "\\."],
    "accept": ["12", "3.14", "0"],
    "reject": [".5", "12.", "1E", ""],
    "answer": "[0-9]+(\\.[0-9]+)?",
    "wrong": { "[0-9]*": "Star allows zero digits, so the empty string passes." },
    "hint": "Use + where at least one digit is required.",
    "explain": "One or more digits, then optionally a dot followed by one or more digits."
  }
}
```

Grammar and machine beats name the input and the target; the engine does the rest:

```json
{ "kind": "tableFill", "grammar": "E -> T E'\nE' -> + T E' | ε\nT -> id",
  "table": "ll1", "ask": [["E'", "+"], ["E'", "$"]], "given": "rest" }
{ "kind": "traceStepper", "grammar": "@expr", "parser": "slr",
  "input": "id + id * id", "askFrom": 3, "askEvery": 1 }
{ "kind": "machineStepper", "machine": "@b02/ends-abb", "input": "abba",
  "askState": true, "askVerdict": true }
```

Field rules:

- **`kind`** selects the widget.
- **`@name`** refers to a shared fixture (proposed
  `subjects/compiler-design/fixtures.json`) so state numbering matches across
  walkthrough, film and practice.
- **`wrong`** maps canonical answers or option indexes to short reasons that
  end with the evidence to look at.
- **`say`** is the only prose field. It may use the v1 highlight classes.
- **No functions in lesson data.** New logic means a new `kind`.

## Sources read

- Brilliant, [How Brilliant teaches math](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/)
- Brilliant blog, [Hand-crafted, machine-made](https://blog.brilliant.org/hand-crafted-machine-made/) (Jan 2025)
- Brilliant help, [Is Brilliant good for remediation](https://brilliant.org/help/why-brilliant/is-brilliant-good-for-remediation)
- ScreensDesign, [App showcase: Brilliant](https://screensdesign.com/showcase/brilliant-learn-by-doing) (third-party; reports interactive wrong-answer explanations)
- Khan Academy blog, [How should people practice on Khan Academy?](https://blog.khanacademy.org/?p=963)
- Bret Victor, [Explorable Explanations](https://worrydream.com/ExplorableExplanations/)
- Nicky Case, [How I make an explorable explanation](https://blog.ncase.me/how-i-make-an-explorable-explanation/) and [4 more design patterns](https://blog.ncase.me/explorable-explanations-4-more-design-patterns/)
- JFLAP docs, [NFA to DFA conversion pane](https://research.cs.vt.edu/AVresearch/openalgoviz/JFLAP/trunk/DOCS/gui.deterministic.ConversionPane.html)
- Noam, [FSM simulator](http://ivanzuzak.info/noam/webapps/fsm_simulator/) (next symbol highlighted; current states coloured)
- Repo: `assets/grammar-engine.js`, `assets/course-topic.js` (predict, typed, `point()`),
  `research/learning-tools.md`, `lessons/b01-foundations/lesson.js`,
  `lessons/b02-automata/lesson.js`, `web/lib/progress/keys.ts`, `assets/hub.js`.

The OpenDSA NFA→DFA page did not render its instructions when fetched, so it
is not cited for behaviour.
