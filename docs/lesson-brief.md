# Brief: film + interactive walkthrough + practice for one syllabus block

Use this to build a complete lesson for a block that has none. The learner
asked: after the film and walkthrough, they must understand the block well
enough to answer **any** MCQ or written question on it. They start from zero
and the exam is days away.

## Read first

- [LEARNING-METHOD.md](../LEARNING-METHOD.md): the accepted Watch → Walk
  through → Practise method and learner feedback.
- [research/manim.md](../research/manim.md) and [docs/rendering.md](rendering.md):
  the ManimGL techniques and packaging steps.
- [research/teacher-style.md](../research/teacher-style.md): her notation,
  layouts and question patterns. Her traces put the stack top on the right.
- The block's verified notes chapter `subjects/compiler-design/notes/NN-*.md`.
  Its worked answers and syllabus topic list are the content source. Its
  `## How it is asked` section and `subjects/compiler-design/notes/past-papers.md`
  show the question formats.
- Templates: `lessons/04-predictive/lesson.js` (lesson data) and
  `lessons/04-predictive/predictive_film.py` (film, Heart narration, timeline).

## Teaching rules

1. **Zero knowledge.** Open with a 30–60 second recap of exactly what this
   block needs from earlier blocks (e.g. grammar, stack, FOLLOW). Use a
   familiar example first, the idea in plain words second, and the exam
   name or notation last. Use one everyday analogy per big idea.
2. **Cover every syllabus topic of the block.** Build one through-line
   worked problem, the instructor's own if there is one, for the main
   procedure. Then give each remaining topic its own short beat: plain
   meaning, a tiny example, and the one fact an MCQ would test.
3. **Show the evidence before the result.** Highlight the item, symbol, row
   or line that decides a move before the move happens. Keep the old and new
   state visible around each change.
4. **Match her written layout.** Table headings, `sN`/`rN`/`acc`, TAC syntax,
   configuration notation: whatever her answer sheet would show.
5. **Predict before reveal.** In the film, pause with the answer hidden. In
   the walkthrough, put a `predict` on about every third step and mark the
   withheld answer on the board with `is-hidden`.

## Deliverables (all under `lessons/<folder>/`)

### `lesson.js`: `window.courseLesson = { title, intro, sources, chapters, steps, checks, paper }`

- `steps`: 30–45 steps covering every syllabus topic of the block. Each step
  has `{ title, board, caption, predict?, more?, keep? }`. `board` is HTML
  (tables, tiles, `<code>`). Follow the board rules below.
- `predict` (about one step in three). Ask about the *next* move or the
  deciding fact, not trivia. The player disables Next until the learner
  answers or picks "Show me", and records first try, retried or skipped.
  - Options: `{ prompt, options: [...], correct: index, explain, wrong: { index: 'reason' } }`.
    Give a `wrong` reason for **every** wrong option, naming the exact cell or
    symbol. A wrong pick shows that reason and pulses the deciding board item.
  - Typed, when the exam asks the learner to write the entry (`s4`, `r2`, a
    FOLLOW set, a TAC line): `{ prompt, answer: 's4' | ['r2', 'reduce 2'], explain, hint?, wrong?: { 'r3': 'reason' } }`.
    Matching ignores case (set `ignoreCase: false` to keep it), spaces, and the
    spacing around `{ } ,`. A set such as `{c, d, $}` also matches in any order.
    Set `whitespace: 'tokens'` when spaces separate tokens that matter.
- `more` (optional): extra analogy or detail. It renders as a closed "Why?"
  disclosure under the caption.
- `keep` (optional): HTML for a small strip above the board, such as the
  numbered grammar, FOLLOW sets or the input string. It carries forward to
  later steps until a step sets `keep: ''`.

#### Board and caption rules (UX council spec, research/ux-council/unified-spec.md §5 and §8)

Colour always means one of these states. Use no other colours and no inline
`style=`.

| Class | Use it for | Looks like |
|---|---|---|
| `is-focus` (`active` still works) | the one thing this move changes; exactly one per step | amber fill and outline |
| `is-evidence` | the fact that decides the move | teal dashed outline |
| `is-new` | added by this move | teal fill that fades once |
| `is-done` | used, kept for context | dimmed |
| `is-clash` | conflict, error or dead path | rose outline and ✕ |
| `is-hidden` | what the predict asks about | `?` until answered, then revealed |

- Point a wrong option at its deciding item with `data-why="i"` (the option
  index; several allowed, e.g. `data-why="0 2"`). Without it the player
  pulses `.is-evidence`, then the focus item.
- Containers: `cd-state` for an LR state box, `cd-side` for side-by-side
  parts, `cd-split` on the cells that start the GOTO part (the 3px
  ACTION|GOTO rule), and `<div class="callout callout--exam">` or
  `callout--trap` with a `<p class="callout-label">Exam tip</p>` label for
  an exam card or a trap.
- Keep the board two boxes deep: board > card. Never put a card in a card.
- Caption: at most two sentences and 35 words, with no `<br>`. Sentence 1
  names the evidence; sentence 2 states the move and its result. Wrap the
  caption words for the focus or evidence item in the same class
  (`<span class="is-evidence">FOLLOW(C)</span>`); they render as a matching
  underline. `<strong>` is plain bold, not a colour.
- Stack top on the right, as the instructor writes it.
- Boards must work on both the dark and the light board. Use the
  `var(--graph-ink)`, `var(--graph-muted)`, `var(--graph-line)`,
  `var(--graph-fill)`, `var(--focus)`, `var(--ok)` and `var(--trap)` tokens in
  SVG `fill`/`stroke`. A lesson that hard-codes hex colours stays on the dark
  board in light mode.
- `checks`: 12–16 practice questions, at least one per syllabus topic. Mix
  MCQ in the Contest 2 style, short typed answers, and "explain" choices.
  Each has `skill`, `step` (the walkthrough step to review), `prompt`, and
  either `options` + `correct` (index, or array of indices for "select all")
  or a typed `correct` (string or array of accepted strings), plus `feedback`
  naming the exact deciding fact.
- `paper`: one fresh blank-page written question in the mid-sem/contest format,
  with a marked model solution (show the mark split).
- `chapters`: `{ title, time, step }` from the film's rendered timeline.
- `sources`: instructor files with page or slide numbers.

Validate: `node -e "global.window={}; require('./lessons/<folder>/lesson.js'); const l=window.courseLesson; console.log(l.steps.length, l.checks.length)"`
and check that every `predict.correct` and `check.step` index is in range,
that every predict has either `options` or `answer`, and that every wrong
option has a `wrong` reason.

### `film.py`: ManimGL scene `<Name>Film`, narrated by Heart (`af_heart`)

- Copy the narration machinery (Kokoro synthesis, timeline JSON, beat waits)
  from `lessons/04-predictive/predictive_film.py`. Keep its palette and fonts.
- Length: let the content decide. Expect roughly 9–15 minutes to cover the
  whole block. Use one chapter per major topic group.
- Text on screen is the primary explanation. The film must make sense with
  sound off. Use short captions with softly highlighted terms. Never let text
  overlap or run off the frame. Check sampled frames.
- Render with the project toolchain: `.venv/bin/manimgl` (ManimGL 1.7.2,
  pinned) and Heart from `$HOME/.local/share/compiler-study-tts`. If either
  is missing, finish `lesson.js` and the scene source, then report back
  instead of installing anything.
- Packaging (docs/rendering.md "Check and package"): produce
  `video/lesson.mp4` (H.264 + AAC, fast-start, loudness-normalised narration,
  chapter metadata) and `video/lesson.jpg` (poster). Decode end to end with
  `ffmpeg -v error -xerror`. Inspect frames at several chapters (extract
  PNGs into the scratchpad and look at them) for overlap and legibility.
  Render drafts into `render-output/` (gitignored).

## Do not

- Edit shared files (`assets/`, `lessons/course-topic.html`, `study.html`,
  `index.html`, `subjects/`). The coordinator wires the topic in.
- Install packages or change the toolchain.
- Invent instructor claims. Mark new examples "(new example)".
