# Walkthrough v2: decision spec

Status: accepted direction from the user (2026-12-07). Supersedes the council's
"predict on every second beat" rule. The five council files in this folder are
evidence. This file is what builders follow.

## 1. The problem, in the learner's words and in numbers

> "In the walkthrough you have to properly explain the topics, not ask the
> questions on it. It's okay if you ask some questions, but before that you have
> to give the proper explanation." Assume the learner never watched the film.

What I measured in block 01 (`lessons/b01-foundations/lesson.js`):

- Each step has one caption sentence, about 20 words on average and 29 at most.
- Terms are used before they are taught. "token" appears at step 1 and is
  explained at step 12. "parse tree" first appears at step 4 and is never
  explained. "lexeme" first appears at step 15.
- Step 4 asks which phase understands `+` while that phase is still a "?".
- 18 of the 50 steps are questions. The walkthrough reads like a quiz over
  lecture notes.
- The visuals have their own problems:
  - On the board, the code being taught is set at 12–13 px.
  - The caption sits about 450 px below the action.
  - Nothing animates.
  - The best explanations (the analogies) are hidden behind "Why?".

## 2. What the walkthrough is for

The three stages have separate jobs:

| Stage | Job |
|---|---|
| **Watch** | The film: the story at a fixed pace. |
| **Walk through** | **The textbook you can touch.** It explains every idea from zero, at the learner's pace, with the example built in front of them. |
| **Practise** | Questions and marks. |

So the walkthrough is mostly explanation. Questions are allowed only to check
something the walkthrough has just explained. The walkthrough never introduces
a concept by asking about it.

## 3. The unit: a concept, taught in a fixed order

A block is 8–14 **concepts**, such as "token, lexeme, pattern" or "the star
operator". Each concept is a short run of **scenes** (screens), always in this
order. The first column marks which scenes are required.

| | Scene | Purpose | Notes |
|---|---|---|---|
| 1 | **Why** | The problem this idea solves, in one short paragraph and one picture. | Compulsory. |
| 2 | **Picture it** | An everyday analogy. | Optional when the idea is already concrete. |
| 3 | **Build** | The tiny example is built in front of the learner, one animated move per Continue, with the text beside each move saying what happened and why. | Compulsory. This is the heart of the concept. |
| 4 | **Name it** | Now the exam word, the notation and the textbook definition, linked back to the parts just built. | Compulsory. |
| 5 | **Watch out** | The common confusion or trap: a near miss shown next to the right answer. | Optional. |
| 6 | **Try it** | The learner plays with a live widget on their own input, for example typing a line and watching it tokenise. Not graded. | Optional; use it where the topic has a machine. |
| 7 | **Check** | ONE question on exactly what was taught. The feedback explains the answer again; it does not just mark it. | At most one per concept. |
| 8 | **Exam line** | One sentence on how this shows up in the paper. | Compulsory. |

Rules that follow from the order:

- **No term before its Name-it scene.** If an earlier scene needs a word,
  describe the thing in plain English instead.
- **A Check never arrives before its Build and Name-it scenes.**
  Check and Try-it scenes together make up about 20% of scenes at most.
- **The "why" is always on screen.** Nothing important hides behind a toggle.
  Citations go in a small footnote line.
- **Hinglish:** one short cue per concept where it helps ("Yaad rakho: …").
- **Recaps:** each block ends with a one-screen recap and its exam card, split
  into three screens if long. A "terms so far" glossary is always one click
  away, and each term in text shows its definition on hover.

## 4. Text

- Explanation paragraphs of 40–90 words per scene, at a Class 7–8 reading
  level. Short sentences, with "you" and "we".
- Body text is 21 px at 1440 wide and 23 px at 1920.
- Whatever the scene teaches (code, a symbol, a table cell) is never smaller
  than the body text.
- Highlighting uses the approved four meanings, at most five marked spans per
  scene:
  - **bold ink**: a new term, at its first use only;
  - **amber**: the one thing to look at now, marked the same way in the text
    and on the stage;
  - **teal**: the reason;
  - **rose**: a trap;
  - **blue**: the exam line only.
  Never highlight whole sentences, and never highlight the answer to a Check.

## 5. Screen

- At 1440: the stage on the left at about 60% width, always dark. The text
  column on the right is about 40%, around 460 px. At 1920, about 1260 and
  560 px.
- Text sits beside the action it explains.
- Short labels are drawn on the stage, next to their element.
- **Continue** reveals the next paragraph in the same text column, so the
  previous one stays above and dims. The stage animates the matching move. A
  scene ends when its last paragraph is shown, and then Continue moves to the
  next scene.
- Back steps back one reveal. R replays the scene's animation.
- At the top: progress as concept ticks, with the current concept named.
- The Steps sheet lists the concepts and the scenes inside each one.

## 6. Motion

Use Motion (`motion/react`). Elements keep stable ids across reveals and
scenes, so they move between positions rather than being cut and redrawn. The
moves:

| Move | What it does |
|---|---|
| **appear** | Fade and rise 8 px over 220 ms. |
| **group** | Characters slide together into a chip. |
| **fly** | A chip travels from the source line to a target row, 600 ms. |
| **trace** | A pointer moves along the input while a state or cell lights up (0.45 / 0.45 / 0.2 s). |
| **mark** | An amber ring draws on, then a single soft pulse. |
| **arrow** | An arrow draws on. |
| **compare** | Two versions slide apart side by side. |
| **dim** | Elements not in focus fall to 40% opacity. |

Each reveal plays in 0.3–2.5 s. Pressing Continue during an animation finishes
it at once. With reduced motion, use fades only, and trace steps become colour
changes 140 ms apart. Nothing loops.

## 7. Data: `lessons/<folder>/walk.json`

The file sits beside `lesson.js`, which stays unchanged. Old walkthroughs
render as before; a block switches to v2 when it has a `walk.json`.

```ts
type Walk = {
  version: 2;
  title: string;
  glossary: Record<string, string>;          // term -> plain definition
  concepts: Concept[];
};
type Concept = { id: string; title: string; examLine: string; scenes: Scene[] };
type Scene = {
  id: string;
  kind: "why"|"picture"|"build"|"name"|"watchout"|"try"|"check"|"recap"|"exam";
  title: string;
  stage: Stage;                // what is drawn
  reveals: Reveal[];           // 1–6; each Continue shows one
  check?: Check;               // kind === "check"
  widget?: Widget;             // kind === "try"
  source?: string;             // footnote citation
  legacyStep?: number;         // old step it replaces (progress mapping)
};
type Reveal = {
  text: string;                // markdown-lite: **term**, ==look==, ++reason++, !!trap!!, [[exam]], `code`
  hinglish?: string;
  moves?: Move[];              // what the stage does on this reveal
};
type Move =
  | { do: "appear"|"dim"|"undim"|"mark"|"unmark"|"hide"; ids: string[] }
  | { do: "group"; ids: string[]; into: string }
  | { do: "fly"; id: string; to: string }        // to = slot id
  | { do: "trace"; path: string[] }              // ids lit in order
  | { do: "arrow"; from: string; to: string; label?: string }
  | { do: "set"; id: string; text: string };     // change a cell/label
type Stage =
  | { kind: "elements"; items: El[] }            // free layout, coordinates in a 1000x600 box
  | { kind: "automaton"; ref: string; layout?: Record<string,[number,number]> }
  | { kind: "table"; ref: string }
  | { kind: "tree"; ref: string };
type El = { id: string; type: "text"|"code"|"chip"|"box"|"slot"|"label"|"char";
            text: string; x: number; y: number; w?: number; tone?: "ink"|"look"|"reason"|"trap"|"exam"|"muted";
            hidden?: boolean };
type Check = { prompt: string; options?: string[]; answer: number|string;
               why: string;                       // full explanation shown after any attempt
               wrong?: Record<string,string> };   // per-option reason
type Widget =
  | { kind: "tokenizer"; start: string }          // type a line, see lexemes -> tokens
  | { kind: "regex"; pattern: string; tests: string[] } // edit pattern, strings light match/no match
  | { kind: "dfa"; ref: string; start: string }   // step a machine on your own string
  | { kind: "grammar"; ref: string; tab: string };// grammar-engine views
```

How progress is stored:

- The walkthrough position goes in `compiler-design:<topic>:walk2`, as
  `{concept, scene, reveal}`.
- Check results go in the existing predict record shape `{first, tries,
  skipped}`, under `…:walk2-check:<sceneId>`.
- Finishing the last scene marks the lesson complete, in the same legacy
  `completed` flag the hub reads.

## 8. Correctness

- Every computed answer must match its computation: tokens, regex matches,
  automaton runs, sets and tables. A `verify` script recomputes them, using
  the grammar engine and small simulators.
- A lint checks the text rules:
  - no term before its Name-it scene;
  - no Check before its Build;
  - word budgets;
  - at most five marks per scene.
- A separate **beginner review** pass reads the walkthrough cold, as someone who
  never saw the film, and flags every place where they would be lost.
- Instructor notation always: the stack top on the right, and sN / rN / acc.

## 9. Plan

1. **Engine:** the v2 walk renderer, motion, the four widgets and the
   glossary, plus the loader for `walk.json`. **Block 01 content:** written at
   the same time against this schema. Then the verify and lint passes, then
   the beginner review.
2. The learner tries block 01 and gives feedback. Only then roll out, in
   recommended order: 04 → 05 → 06 → 03 → 02 → 07 → 09 → 10 → 08.
