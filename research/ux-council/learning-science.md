# UX council: learning science and exam effectiveness

Lens: which interface features raise end-semester marks for a near-zero
learner with two days left (pass first above 40%, stretch goal 60–70%), and
which are decoration. This is a reviewer's proposal. Nothing here has been
tested with the learner.

## Evidence from the checkout (measured 2026-12-06)

- **The notes are long.** The ten chapters hold about 74,000 words, and
  `06-bottom-up.md` alone has 11,335. At beginner reading speed that is more
  than 8 hours of reading, before any practice.
- **Bold has stopped working as a signal.** Chapter 06 has 274 bold spans,
  and other chapters have 117–212. When everything is bold, nothing stands
  out. This matches the user's "walls of text without highlighting".
- **The exam recipe comes too late.** Each chapter's `## Exam recipe` comes
  after Concepts and every Worked example, around line 754 of 960 in
  chapter 06. The first full screen is the Sources/evidence block, which
  helps authors and not learners (screenshot 3).
- **Walkthrough predicts test recognition.** Bottom-up has 45 steps and 17
  predicts, all multiple choice, plus 16 MCQ practice checks. The exam asks
  for production: fill ACTION cells with a justification (10/15 marks in
  both mid-sems), complete Lex blanks and predict output (5), and do one-line
  numericals (2.5 each) (`research/teacher-style.md` §6). The step-45 recipe
  card is the right artifact, but it appears only at the end.
- **The instructor marks judgment on a given scaffold.** She supplies the
  automaton and GOTO columns, and the marks go to the ACTION cells plus "no
  cell has two entries". She also plants a trap (`!!!!!`, right recursion
  for `^`).

## 0. Where to look first (top criterion)

This section follows the user's added requirement. At every moment the
learner should know where to look and what to ignore. The evidence is
signalling, extraneous cognitive load (Sweller) and split attention
(Chandler & Sweller). Each screen gets **one first fixation**. Everything
else is quieter: lower contrast, smaller, or collapsed.

| Screen | The eye hits first | Second | Ignore (dim or collapse) |
| --- | --- | --- | --- |
| Notes reader | The **current concept's one-sentence exam definition or rule**, in a tinted box at the top of each `###` section | The worked artifact (table or trace), with its one active cell highlighted | Sources, evidence, the chapter list, Mark-read and Print buttons, and the analogy, which can be expanded |
| Walkthrough step | The **single highlighted change on the board** (the cell, item or symbol that just moved), with the caption right beside it | The predict prompt below the board | Step outline, progress bar and nav chrome (all smaller and low contrast). The previous step's state stays visible but greyed |
| Dashboard | The **"Do this now" card**: block, reason, minutes, one button | Weak topics, with "sure but wrong" listed first | Meters, heat strip, legend, motto, tier grid |

Rules that follow from this:

- **Keep one accent colour per screen for "look here".** Use it for the
  active board element in the walkthrough, the definition box in the notes
  and the primary button on the dashboard. Do not use the same accent for
  links, badges or decoration.
- **Put the caption next to its target** to avoid split attention. On wide
  screens the walkthrough caption sits beside the board, and an arrow or
  matching tint ties a caption term to the highlighted symbol. The
  learner's eye should never have to search for what "this cell" means.
- **Mark the change.** On each step only the delta gets the accent. Earlier
  entries stay in neutral ink. When everything stays highlighted, the
  learner loses track of what is new.
- **Use an "ignore" tier.** Meta information (sources, evidence, lecture
  pages, keyboard hints) is styled in about 60% contrast and a small size,
  so that it can be found but never competes.

## 1. Highlighting

These follow the signalling principle (Mayer; van Gog 2014). Signalling helps
only when the cues are sparse and mean something. Over-highlighting gives
the same result as no highlighting (Fowler & Barker 1974; Dunlosky et al.
2013 rate learner highlighting as low utility).

- **Use three meanings and no others.** (a) *Exam term*: a term that will be
  defined or written in the answer, marked on its first use only. (b)
  *Rule/recipe*: a boxed block. (c) *Trap*: a warning colour. Keep ordinary
  `**bold**` visually quiet, at the same weight as body text with a slight
  tint, so these three stand out.
- **Set a budget.** Mark at most about 1 exam-term highlight per paragraph
  and at most 3 per concept card. The build script should warn when a
  chapter goes over its budget.
- **Keep the recipe visible.** The block's "Exam recipe" (the numbered steps
  plus the one-line verdict sentence) should stay pinned in the right-hand
  rail on wide screens, or collapse to a single "Recipe" tab, while the
  learner reads Concepts and Worked examples. The learner then always sees
  where an explanation leads. This also uses the wide-screen space the user
  says is wasted.
- **Highlight inside worked artifacts.** In tables and traces, highlight the
  one cell or row the current sentence talks about. The walkthrough already
  does this with the `!` prefix. Prose cannot do it, so the notes should
  borrow it.

## 2. Notes: add some retrieval, but keep most of it reading

Retrieval practice (Roediger & Karpicke 2006) has the strongest evidence of
any study technique. But a beginner who knows nothing has nothing to
retrieve. Expertise reversal and worked-example research (Kalyuga; Sweller)
say to give novices worked material first.

- **Keep Concepts and Worked examples as reading.** Do not hide the
  definitions on a first read.
- **Add one retrieval moment per `###` concept, at its end.** This is a
  single "Say it, then check" line. A blurred one-sentence exam definition
  is revealed on click, and the learner gets one tap: "I had it / I didn't".
  This feeds the existing weak-topic tracker. It costs about 10 seconds per
  concept and stays out of the way of the reading.
- **The revision tiers (1-day, 2-hour, 30-minute) should be retrieval by
  default.** Each definition or recipe step starts hidden with a prompt
  ("Write the 5 SLR fill steps"), and there is a "show all" toggle. A second
  pass on these sheets is exactly when retrieval pays off.
- **Move Sources/evidence into a collapsed footer** (coherence principle).
  Replace it with one line: "Asked before: Mid-Sem A Q1, Re-Mid B Q1 · 10
  marks each".

## 3. Walkthrough (the user's most important surface)

- **Predicts.** One predict every 2–3 steps is about right (segmenting plus
  the testing effect). The current 17 in 45 steps is fine. The change that
  matters is the *kind* of predict. Convert about half of them on procedural
  steps into **produce-the-cell** inputs. The learner types `s4`, `r2`,
  `{ ), $ }` or a TAC line, the way the paper is answered. MCQs are fine for
  definitions, since Contest 2 MCQs are definitions.
- **Feedback.** Name the exact cell, item or symbol, give the reason in one
  sentence, then allow a retry. The existing `wrong[i]` map already does
  this, so keep it. After two misses, show the answer with the board
  highlighted and record "assisted" (LEARNING-METHOD: assisted is not the
  same as unaided).
- **Fading** (Renkl & Atkinson 2003). For each exam procedure, run the same
  grammar in three passes. Pass 1 is fully worked. In pass 2 the learner
  fills the last cell of each row. In pass 3 the learner fills every ACTION
  cell while the GOTO column and automaton are given, exactly as on the
  mid-sem paper. Re-Mid B Q1 is the natural pass 3.
- **Self-explanation** (Chi 1994). After the learner completes a table, show
  one forced-choice "why" before the next step: "Why r2 under `)` and
  not under `(`?" Use three options taken from the instructor's justification
  wording.
- **Chapter-end exam card.** This must match the written answer. Include:
  (1) the question exactly as she prints it; (2) the recipe in at most 6
  numbered steps; (3) the answer layout skeleton (headers `STATE | ACTION … |
  GOTO …` and the numbered productions); (4) the verdict sentence to copy:
  "No cell has two entries, so the grammar is SLR(1)"; (5) the top 3 traps
  for losing marks; (6) a link to a fresh blank-page variant ("same
  procedure, fresh numbers"). Also show the card as step 1, as a preview, so
  the learner knows the goal (advance organiser).

## 4. Dashboard

- **On open, show one thing:** a "Do this now" card. It names the next
  highest-value block not yet passed and gives a time estimate. One button
  opens that block's walkthrough. A secondary link opens the 30-minute sheet
  when there is under a day left. Order blocks by evidence from
  teacher-style §7: 06 LR tables, then 07–09 objective items, 03 Lex output,
  05 LL(1), and 02 subset construction.
- **Keep:** the countdown (one line), the weak topics with "sure but wrong"
  listed first (this feeds metacognition), and the compact block list with
  marks evidence.
- **Cut or demote:** the hero motto, the three progress meters (they show
  activity, not readiness), the per-topic heat strip, the legend, and the
  tier grid above the fold. Move the tiers behind a "Revise" menu.

## 5. Looks nice, do not build in 2 days

- New Manim films or narration for the remaining blocks. They take a long
  time to render, and the walkthrough already carries the same steps.
- Spaced-repetition scheduling. Two days is too short for spacing to matter.
  A single "weak set" replay is enough.
- Streaks, badges, XP or confetti. These are extrinsic, and they reward
  activity rather than correct answers.
- Animated page transitions, parallax, decorative illustrations, theme
  pickers.
- A full free-text auto-grader for proofs or justifications. Offer a model
  answer with self-marking against a checklist instead.
- Multi-subject polish (Add-subject flow, subject theming).
- Mind maps or concept graphs of the whole syllabus.
- Rewriting all 74k words. Fix the emphasis rules and the recipe placement
  in the template, and rebuild.

## Ranked decisions

0. Give every screen one first fixation with a single accent colour: in
   the walkthrough, only the changed element on the board, with its caption
   beside it; in the notes, the definition or rule box; on the dashboard,
   the "Do this now" card. Demote meta information to a dim "ignore" tier.
1. Convert procedural walkthrough predicts into typed cell or line answers
   in the instructor's notation, keeping the one-line targeted feedback and
   recording assisted retries.
2. Add a chapter-end exam card (question, recipe, layout skeleton, verdict
   sentence, 3 traps, a fresh variant), and preview it at step 1.
3. Pin each block's Exam recipe in the notes reader's side rail. Move
   Sources into a collapsed footer.
4. Use three highlight meanings only (exam term, rule box, trap), with a
   per-paragraph budget. Make ordinary bold visually quiet.
5. Fade within one grammar across three passes: worked, then last cell
   blank, then all ACTION blank with GOTO given.
6. On the dashboard, open on one "Do this now" card ordered by exam evidence.
   Cut the meters, heat strip and motto from the first screen.
7. Make the revision tiers hide-then-reveal by default, and add one "Say it,
   then check" line per concept in the full notes.
8. Add one forced-choice "why" self-explanation after each completed table
   or trace, worded like her justification.
