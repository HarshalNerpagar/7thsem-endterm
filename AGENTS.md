# Compiler Design exam project

Read this file when starting a thread in this project. Update it when the user
changes direction, gives feedback on a lesson, or we confirm a finding that will
matter for later work. Keep confirmed preferences separate from teaching
experiments awaiting feedback.
Read [LEARNING-METHOD.md](LEARNING-METHOD.md) for the accepted Foundations
method, learner preferences, assessment expectations, and the next-thread
handoff.

## Starting in a fresh checkout

- Open `study.html` locally to see the current roadmap and published lessons.
  Follow [CONTRIBUTING.md](CONTRIBUTING.md) for the file map, review checklist,
  and how to start the next syllabus topic.
- Use [Course sources](sources/README.md) to find the syllabus, exact
  lecture, written assessment, and lab file. The course corpus travels with
  the private repository. Cite stable repository-relative paths with the
  printed question, PDF page, or Notebook section in lesson notes.
- Film playback works from the committed media. Set up the optional
  [ManimGL and Heart toolchain](docs/rendering.md) when editing media.

## Learner and exam goals

- Start from zero. Define each term in simple English before relying on it.
  The learner found the initial DFA wording too advanced. Show an example the
  learner can already read, name one new idea in ordinary words, then add its
  exam name or notation.
- Use visual explanations for both theory and problems. Teach directly with
  simple on-screen text and animation that works silently. Give the learner
  time to read and try each step. Short written Hinglish cues are welcome
  where natural.
- The material is for personal study across subjects. Favor comprehension,
  replay, and practice over production conventions for a public video.
- Keep the lessons and roadmap in a standalone browser study area. Use chat
  for questions and feedback so the learner can return to the same lesson
  step. The user asked for strong frontend design and readable typography.
- Target desktop browsers on the learner's MacBook and on large PC displays.
  Check the diagram, text, and controls together at laptop and desktop window
  sizes. Phone layouts are outside the study workflow unless the user asks.
- Animation is the primary teaching surface. Put the main explanation inside
  the scene, beside the action it explains. The learner liked the beginner
  wording in Foundations and asked for motion that shows how each result is
  built. Use short captions and softly highlight important terms and symbols.
  Keep navigation compact and place the full outline behind Steps.
- The learner chose Manim for the lesson films after finding the six-second
  HyperFrames trial visually underwhelming. Use the project's pinned
  3Blue1Brown ManimGL edition. The [DFA motion study](research/dfa-motion/first-digit.mp4)
  tests matching a highlighted input digit to its arrow, then updating the
  current state and read count on arrival. Learner feedback on this revision
  is pending.
- [Manim production notes](research/manim.md) record the parallel council's
  source examples, locally tested ManimGL techniques, and render checks.
  The predictive-parsing study shows how to carry the stack and input clues
  into the table and written trace. Its pacing awaits learner feedback.
- Teach each new topic in three stages. Start with a complete animated video
  narrated by Heart, then give the learner a full-window, self-paced
  walkthrough with text and animation. Put questions in a separate
  interactive practice stage at the end. When a choice is wrong, show the
  specific step or symbol that explains why and let the learner retry.
- The learner found the first 1:39 regex video too much like a tour. Teach
  one exam-relevant problem from scratch. Show what the learner should look
  at and say why each decision follows. Introduce notation as it earns its
  place in the example, then work through a match, a near miss and any
  relevant boundary case. Give the learner time to think before revealing
  a prediction. Let the depth of the example set the running time.
- Practice should end with an assessment and specific links for review.
  Measure recognizing examples, producing an answer and explaining it
  separately where the topic calls for all three. Distinguish skipped
  work and solution-assisted retries from an unaided result. Use a fresh
  blank-page question to check what transfers to exam work.
- Compiler Design preparation is pass-first. The user clarified that their
  only objective for this subject is passing the end-semester exam (above
  40%). Treat 60–70% as the earlier stretch goal. Prioritize a cushion above
  the cutoff, then use any extra time for additional marks.
- Use the syllabus, worked lecture examples, contests, and mid-semester
  questions to set the depth. For a written procedure, train until the learner
  can start from a blank page, solve a fresh question of the same type, and
  show the intermediate work. For theory, practice a plain definition and
  a small example or distinction. Practice short course-style proofs where
  the assessment asks for them. Treat marks in past papers as evidence of
  question format and depth. End-semester topic weights are unverified.
- For substantial recommendations or lesson designs, use parallel council
  perspectives when requested. Preserve the findings that affect the lesson,
  and distinguish a reviewer's suggestion from something verified in a render
  or assessment.

## Current direction

- **Study hub (2026-12-06).** `index.html` is now the entry point: a
  multi-subject dashboard with notes, revision tiers, solved past papers and
  tagged practice. A second contributor joined with the exam 2–3 days away
  (about 2026-12-08 to 12-09). They asked for full-syllabus coverage first;
  a reusable multi-subject structure; progress, coverage and weak-topic
  tracking; and notes at full, 1-day, 2-hour and 30-minute depth. Subject
  content lives in `subjects/<id>/` in the format of
  [subjects/AUTHORING.md](subjects/AUTHORING.md). Edit the `.md` chapters and
  rebuild with `tools/build_notes.py`. Never hand-edit the generated `.js`.
- **Batched rebuild (2026-12-06).** The user asked to render films in
  batches of two, in syllabus order, never all at once. They also asked to
  rebuild blocks 01–05 from scratch instead of patching the friend's lessons
  or adding Part 2 lessons (the Part 2 builds were stopped). Every block now
  starts from a written blueprint per
  [docs/curriculum-design.md](docs/curriculum-design.md). New lessons live
  in `lessons/b0N-*` with topic ids `b01`…; the old folders stay for their
  bookmarks. Batch 1 is blocks 01 and 02. The block 06–10 renders were
  paused (SIGSTOP), not killed, to resume later in order.
- **All ten blocks have a film + walkthrough + practice (2026-12-06).**
  - Rebuilt from blueprints: `b01-foundations`, `b02-automata`, `b03-lexer`,
    `b04-cfg`, `b05-predictive` (topic ids b01–b05; each has `blueprint.md`).
  - Earlier-brief lessons: `05-bottom-up`, `06-ast-tac`, `07-turing`,
    `08-runtime`, `09-optimization`.
  - `subject.js` points every block's "Film + lesson" at these, with the
    friend's lessons kept as "Old lesson".
  - None of these has learner feedback yet. Blocks 06–10 use the old board
    markup, without typed predicts.
- **UX council redesign (2026-12-06)** is built:
  [research/ux-council/unified-spec.md](research/ux-council/unified-spec.md).
  - Four highlight meanings, used everywhere: amber = look here, blue =
    exam, rose = trap, teal = reason.
  - Notes callouts are added automatically by `tools/build_notes.py`.
  - The player has in-page steps, gated predicts, typed answers, and a
    System/Light/Dark toggle stored in `study:theme`.
  - The deferred list is in the spec.
- **Framework decision (2026-12-06).** Stay on plain HTML until every
  study task is finished: lessons, films, walkthroughs and the UX council
  redesign. Then rebuild as Next.js + Tailwind with a static export,
  deployed on Vercel or Render, to support more subjects. Keep the content
  formats (notes `.md`, `lesson.js`, quiz banks, `subject.js`) as the
  source of truth so the migration is a shell rewrite, not a content
  rewrite. Exclude `sources/` (the instructor's files) from any public
  deployment.
  - Update (2026-12-06, evening): every study task was finished, and the
    user asked to start the v2 rebuild now with shadcn/ui, a more modern look,
    ⌘K search and better learning psychology. The council writes to
    `research/ux-v2/` (visual design, learning UX, architecture). The app goes
    in `web/`; the static site stays the working version until v2 reaches
    parity. The old roadmap and the "Old lesson" buttons are hidden from the hub.
- Notes and quizzes for all ten blocks were drafted by a parallel council:
  one investigator per block group, one for past papers and teacher style,
  and one for learnharness. Each verified its procedures with throwaway
  scripts. These are first drafts awaiting learner feedback. Examples marked
  "(new example)" are not from the instructor. Lectures 16, 17, 27 and 28
  had no uploaded notes.
- [research/teacher-style.md](research/teacher-style.md) profiles the
  instructor. In her own traces the stack top is on the **right** for LL(1),
  LR and PDA; the left-top PDA convention in first-five.md comes from the
  Notebook. She supplies the automaton and GOTO columns and marks the ACTION
  entries plus a justification. Lecture 13 covers SLR, CLR and LALR.
- learnharness (AGPL Electron app needing a live LLM) was evaluated and not
  integrated. The hub borrows three of its ideas: concept-tagged weak topics,
  a confidence mark on each answer, and a weak-topics review set.
- The [grammar lab](grammar-lab.html) runs `assets/grammar-engine.js`. It
  reproduces the textbook results for the expression grammar (12 LR(0)
  states, SLR table), `S → CC` (LALR merges 36/47/89) and the `L = R` SLR
  conflict.
- Exam preparation has started. Follow the [pass-first roadmap](README.md#exam-roadmap).
  The lesson roadmap with the narrated films is [study.html](study.html),
  linked from the hub. It is available offline and includes the full roadmap. Keep both roadmap copies aligned.
  [Foundations](lessons/00-foundations/start-here.html) is the first lesson.
  It works from one line of source code through compiler stages, tokens,
  symbols, strings, ε and regex basics. [DFA and NFA](lessons/01-automata/topic.html)
  follows Foundations with tutor films, a move-by-move walkthrough from
  scratch and a scored Contest 1 variation. The [original walkthrough](lessons/01-automata/contest-dfa.html)
  preserves older step bookmarks. The [beginner teaching plan](teaching-plan.html) says how to
  explain each syllabus block and what to ask the learner to try. Keep the
  start button, roadmap order, lesson titles and handoffs consistent.
- The learner liked the combined animation, captions and narration, and
  chose Heart, the US English woman voice in Kokoro (`af_heart`), as the
  tutor voice. [Writing patterns](lessons/00-foundations/topic.html) is the
  first topic with a full video, a self-paced walkthrough (Foundations steps
  11–16), and separate practice. Optional narration in the walkthrough starts
  off. See [local narration research](research/local-narration.md) for the
  tested setup. Assess understanding with a fresh attempt and reasoning
  shown on paper.
- [Teaching-video research](research/teaching-videos.md) records the production
  and assessment choices from the council. The learner approved the tutor-led
  regex video, walkthrough and practice as the foundation for new topics.
  The learner found the rebuilt DFA/NFA film and walkthrough difficult at
  first view. Start with one decision on a tiny example, then bring in the
  full instructor example. The new automata warm-up shows one digit read,
  one branch waiting for the same digit and one free move in separate beats.
- The first-pass study lessons now run through Predictive parsing.
  [First-five evidence](research/first-five.md) records the instructor files,
  paper marks and notation conventions to use. The roadmap separates
  published lesson coverage, the learner's recorded work and conditional
  exam marks. The final paper weights are unknown.
- The narrated DFA pilot established the Manim workflow. The user found the
  animation promising and asked for better visuals, silent motion and text
  as the primary explanation. The [first pilot](lessons/dfa-tracing/dfa-tracing.mp4)
  and its [scene source](lessons/dfa-tracing/dfa_tracing.py) record that trial.
- Before choosing a reusable system, investigate education projects for the
  learning capabilities they add. The user asked for four or five parallel
  discovery agents and clarified the focus: tools comparable to Manim in
  educational leverage, such as live experiments, manipulatives, and
  reasoning feedback. The lesson-player investigation is secondary.
- Five discovery agents covered visual math, live simulations, compiler
  workbenches, explorable explanations, and reasoning feedback. The shortlist,
  upstream evidence, and local verification are in
  [learning-tools.md](research/learning-tools.md). The verified AutomataLab
  engine returns `10` to distinguish “ends in 1” from “contains a 1.”
  Its LL(1) history exposes each stack and input decision. The engine outputs
  can drive silent visual walkthroughs with separately authored tutor text.
  Use these tools when they speed up an exam-relevant explanation or practice
  question. The general authoring system is secondary to exam preparation.
- The pilot uses the original [3b1b/manim](https://github.com/3b1b/manim)
  engine for animated diagrams. The pilot format combines simple English,
  one short Hinglish cue, captions, a guided trace, and a pause-and-predict
  question.
- The council reviewed course fit, engine setup, teaching structure, DFA
  correctness, and pacing. The draft's outline for the active state was
  easy to confuse with the accepting double ring. The revised video uses a
  teal fill for the active state and a gold pulse for the transition. Each
  digit in the practice solution gets its own narrated step. Preserve these
  distinctions in future DFA videos.

## Course sources and confirmed findings

- User-provided [syllabus](sources/syllabus.md).
  The original filename was `TOC & Compiler Design Syllabus 2026(1).md`.
  Lines 12–13 cover states, transitions, acceptance, and DFA tracing for
  token recognition.
- The user-provided `CD_Content-20261204T210222Z-1-001.zip` is unpacked into
  [instructor sources](sources/README.md). The lecture index and both
  lecture images formerly linked from Drive are available locally.
- The pilot adapts The Compiler Notebook §1.7, Figure 1.2, replacing `a` with
  `1` and `b` with `0`. The state marker and input counter should move together.
  A loop consumes a digit even though the state stays the same. For a
  whole-string trace, check acceptance only after all input is read.
- Contest 1 Q2 (6 marks) requires constructing an equivalent DFA, describing
  its language, and writing a regular expression. This pilot teaches the
  prerequisite skill of reading and checking a DFA. Mid-Sem Set A Q2 Part 1
  and the Re-Mid Set B Q2 supply later lexer applications.

## Re-render the original narrated pilot

The scene uses macOS `say` (Tara, English India), FFmpeg, Pango, Cairo, and
Python 3.12. The tested 3b1b/manim revision uses the wgpu renderer. Install
`av` explicitly for this revision's video module import. Run from the
project root with FFmpeg and Homebrew's pkg-config on PATH. The scene logs
the chapter start times. The finished MP4 was remuxed with those chapters,
normalized narration, and fast-start metadata.

```sh
uv venv --python 3.12 /tmp/cd-manim-env
uv pip install --python /tmp/cd-manim-env/bin/python av 'manimgl @ git+https://github.com/3b1b/manim.git@fafa083a4fb274bba9cabde0b6e2f50ba6da0622'
PYTHONDONTWRITEBYTECODE=1 /tmp/cd-manim-env/bin/manimgl lessons/dfa-tracing/dfa_tracing.py DFATracing -w -q --hd --fps 30 --video_dir lessons/dfa-tracing --file_name dfa-tracing
```
- **v2 controls (2026-12-06).** The user asked for custom UI everywhere in v2:
  no native `<select>`, date, range, checkbox or file widgets and no browser
  video controls. Use shadcn/Radix components, or a small custom component,
  styled to `research/ux-v2/visual-design.md`. The lesson film uses a custom
  player with chapter markers, speed, keys and auto-hiding controls.
- **v2 look approved (2026-12-06).** The user opened the v2 build (Today,
  notes, practice, search, lab) and said they like the new UI. Keep the
  "quiet study desk" direction in `research/ux-v2/visual-design.md` for
  further pages and subjects.
- **Walkthrough v2 (2026-12-07).** After the block 01 film, the learner found
  the walkthrough confusing: big headings, small text, no animation, no real
  explanation. They asked for a 3–4 member council and a rebuilt walkthrough:
  explain every concept in the easiest way, animate the board, highlight the
  important text, and add Brilliant-style interactivity driven by learner
  input. The council writes to `research/walkthrough-v2/` (explanation,
  interactivity, visuals, authoring, learning-science). Pilot on block 01 in
  the v2 player, then roll out by marks.
  - Confirmed feedback (2026-12-07): **explain first, ask after.** The
    walkthrough is the textbook you can touch. Assume the learner never saw
    the film, define every term before using it, and only check what was
    just explained (at most one check per concept). Practice is the separate
    question stage. `research/walkthrough-v2/spec.md` is the binding decision
    spec: concept units, the scene order, `walk.json`, motion and text rules.
- **Walkthrough v2 approved (2026-12-07).** The learner tried block 01
  (`lessons/b01-foundations/walk.json`) and liked the explanations and
  animations. They asked for the same for every block, with brainstorming
  before writing, the simplest explanations, the best animation quality,
  and councils where useful, without compromising quality. Avoid ambiguous
  verbs: "read" was confusing where "run" was meant. The UI says "Practice",
  not "Practise".
- **All ten walkthroughs v2 written and reviewed (2026-12-07).** Each block
  has `walk-plan.md`, `build_walk.mjs`, `verify_walk.mjs`, `walk.json` and a
  cold `beginner-review.md` listing what's left. The sidebar has a
  Walkthroughs page with time estimates. Automaton colour rule, applied by
  the engine everywhere: a solid double ring means accepting only, a teal fill
  means current (every live state for an NFA, via the `active` move), and a
  dashed amber ring means "look here". Practice and past-paper audits are
  in `research/practice-audit.md` and `research/papers-audit.md`. Formatting
  rules are in `subjects/AUTHORING.md`. Waiting for learner feedback on
  blocks 02–10.
