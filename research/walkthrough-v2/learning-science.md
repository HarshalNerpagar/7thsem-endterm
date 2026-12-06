# Walkthrough v2: learning science

Council member: learning science. Written 2026-12-07. This file builds on
[../ux-council/learning-science.md](../ux-council/learning-science.md), which
covers signalling, the highlight budget, typed answers, three-pass fading and
the exam card. It asks one question: *how does interactivity produce
learning*, and what follows for a zero-knowledge learner with 1–2 days left.
Status: reviewer proposal, untested with the learner.

## Evidence table

The "Read" tag shows how much of each source I checked: **F** = full text or
the relevant section, **A** = abstract, **S** = a secondary summary. Strength
is my judgement for our case: a novice, procedural material, an exam in days.

| Claim | Source (read) | Strength |
| --- | --- | --- |
| Active learning: exams +0.47 SD; failure 21.8% vs 33.8% (OR 1.95); 225 studies | Freeman et al. 2014, *PNAS* (A) | Strong |
| Interactive > Constructive > Active > Passive. "Constructive" means producing something beyond the material (a prediction, a justification). Copying or highlighting is only Active. The gain is about 8–10% per mode | Chi & Wylie 2014, *Educ. Psychologist* 49 (F) | Moderate; its boundary conditions are disputed |
| Doing activities predicts quiz and exam scores 2.4–3.6× more strongly than reading (correlational) | Carvalho, McLaughlin & Koedinger 2017, *CogSci* (F); Koedinger et al. 2015 "doer effect" (S) | Moderate |
| Animation vs static: d = 0.37; representational animation 0.40; procedural-motor knowledge 1.06 (wide CI) | Höffler & Leutner 2007, *Learning & Instruction* (A) | Moderate |
| Median effects: coherence 0.86 · signalling 0.70 (best when cues are sparse, learners are novices and material is complex) · spatial contiguity 0.82 · temporal contiguity 1.31 · learner-paced segments 0.67 · pre-training 0.78 · redundancy 0.10 (vanishes with learner pacing and short text) | Mayer 2023, APA Div. 2 chapter reporting Mayer 2021 (F) | Strong |
| Guidance that helps novices loses its value or hurts as expertise grows. Novices gain most from guided worked examples. Minimal guidance fails novices | Kalyuga 2007, *Educ. Psych. Rev.* 19 (F); Kirschner, Sweller & Clark 2006 (A) | Strong |
| Fade the worked steps until the learner solves alone; remove the last step first | Renkl & Atkinson 2003, *Educ. Psychologist* 38 (A); Renkl et al. 2002 (S) | Moderate–strong |
| A failed pre-attempt improves later recall of those very items, beyond just seeing the question. Generating beats reading (d ≈ 0.40) | Richland, Kornell & Kao 2009, *JEP: Applied* (A); Bertsch et al. 2007, *Mem. & Cog.* (A) | Strong |
| Problem solving before instruction: g = 0.36 [0.20, 0.51]; strongest when the productive-failure design is followed faithfully | Sinha & Kapur 2021, *Rev. Educ. Res.* (A) | Moderate; costs time we lack |
| Feedback overall d = 0.48; high-information feedback 0.99; reward or punishment 0.24 | Wisniewski, Zierer & Hattie 2020, *Front. Psychol.* (F) | Strong |
| Feedback should be elaborated (what, how, why), small, specific, and given only after an attempt. Low achievers gain from being shown the correct response more than from "try again". Grades alone give no gain | Shute 2008, *Rev. Educ. Res.* 78 (F, guideline tables) | Strong |
| Self-explanation prompts g = .55 (64 reports). Multiple-choice prompts gave only .24 (k = 2, ns). Novices may need strong cues first | Bisra et al. 2018, *Educ. Psych. Rev.* 30 (F) | Strong overall; the format finding is weak |
| Explaining each step by choosing its rule from a glossary, with feedback, improved learning | Aleven & Koedinger 2002, *Cognitive Science* (S) | Moderate |
| Visualization engagement: No viewing ≈ Viewing < Responding < Changing < Constructing. Active users consistently beat passive viewers | Naps et al. 2002 ITiCSE WG, via Rößling & Häussge 2004 (F); Hundhausen et al. 2002 (S) | Moderate; later tests mixed |
| JFLAP (14 universities): students *reported* easier, more engaging learning; no learning measure. PhET: minimal but non-zero guidance worked best | Rodger et al. 2009, *SIGCSE* (A); Adams, Paulson & Wieman, PERC (S) | Weak |
| Brilliant: one quasi-experiment (n = 60) found 87.4 vs 79.6. The "6× more effective" claim has no source. Duolingo's headline study was commissioned by Duolingo | de la Puente & Perez 2023, *MTRJ* (F); Vesselinov & Grego 2012 (S) | Weak / marketing |
| Practice testing has high utility; highlighting and rereading have low utility | Dunlosky et al. 2013, *PSPI* (S) | Strong |
| Interleaving g = 0.42, larger for similar, confusable categories | Brunmair & Richter 2019, *Psych. Bull.* (A) | Moderate |
| Sleep over the prior week or month related to grades; the night before did not | Okano et al. 2019, *npj Sci. Learn.* (S) | Moderate (correlational) |

**What this adds up to.** Interactivity teaches only when it makes the learner
*produce* something they could not copy from the screen: a prediction, a cell
or a reason (ICAP, the doer effect, Naps). Pressing Next through a beautiful
animation is still Viewing. For a novice, that production must come after a
worked example (Kalyuga, Kirschner). Motion should show a change that matters,
at the learner's pace (Höffler & Leutner, Mayer).

## 12 design rules

1. **Worked move first, then the learner's twin move.** Do not open with
   discovery. Productive failure needs time and some prior knowledge
   (Kirschner; Kalyuga; Sinha & Kapur).
2. **Ask for a prediction before the reveal on every second beat.** Nothing on
   the board, in the title or in the options may give the answer away. A
   wrong guess still helps (Richland; Shute's "feedback after an attempt").
   explanation.md §1 found leaks in steps 9 and 41.
3. **Fade within each concept: full, then the last step blank, then all
   blank.** Fade backward, so the step blanked first is the cell or verdict
   the exam marks (Renkl & Atkinson).
4. **Answers are typed in the exam's notation** (`r2`, `{ +, ), $ }`).
   Generation beats recognition (Bertsch). Keep multiple choice for
   definitions and for the first reason prompt.
5. **Ask for the reason in two stages.** At the first meeting, use
   choose-the-reason with 3 options in the instructor's wording (Aleven &
   Koedinger's glossary). At the second, use a one-blank completion:
   "because `)` ∈ ____". Bisra found weak-cue prompts beat MC prompts, with
   novices needing strong cues first.
6. **Feedback names the symbol and the rule, pulses it on the board, and
   allows one retry.** On the second miss, show the worked answer and mark the
   item *assisted*. Never loop "try again". Use no points or praise, since
   reward feedback (d 0.24) is far weaker than information (0.99) (Shute;
   Wisniewski).
7. **Animate only the change, at the learner's pace, and keep the end state.**
   One motion per beat (a chip forms, a dot advances, a cell fills). Space
   advances, replay is always available, and the static result stays while
   the learner reads (segmenting; temporal contiguity; Höffler & Leutner).
8. **Put the words on the thing.** The caption sits beside the moving part,
   with the same amber chip in the text and on the board (spatial contiguity,
   strongest for novices). Short on-screen text is safe because the
   walkthrough is learner-paced, which removes the redundancy penalty.
9. **Teach the parts before the procedure.** Name "item", "dot at end",
   FOLLOW and "row = state" before the SLR table, and the start arrow, double
   ring and an edge before a DFA trace (pre-training 0.78; LEARNING-METHOD's
   "parts before the full diagram").
10. **Every interaction must change what the learner thinks, not just the
    screen.** Allow Responding (predict the next step) and Changing (edit the
    input and re-run the trace). Drop "tap to reveal" and trial-and-error drag
    puzzles, which are Active and not Constructive (Chi & Wylie).
11. **End each concept with mixed retrieval, not a recap.** Ask one item from
    this concept and one from a confusable neighbour (`ab*` vs `(ab)*`; SLR vs
    LR(0) reduce) (Brunmair & Richter; Dunlosky).
12. **Record and route by item.** Record unaided, assisted and skipped
    separately. Show the two weakest items with step links at session end,
    and open the next session with them as a cold retrieval set. With 1–2
    days left, this replaces spacing.

## What to avoid

- **Seductive details:** mascots, story frames, fun facts, decorative motion.
  These work against coherence (0.86), most of all when the extras are
  interesting. An analogy stays only if it *is* the explanation.
- **Animation for its own sake:** page or panel transitions, motion on
  unchanged state, auto-play longer than one beat, or removing the end state.
- **Too much interaction for a novice:** open sandboxes or puzzles before the
  worked example, or more than one input per beat (Kirschner). Even PhET's
  best interviews kept some guidance. Unlock "Changing" widgets after one
  worked trace.
- **Gamification:** streaks, XP, badges, leaderboards. Reward feedback is the
  weakest kind, and Shute warns against normative comparison and against bare
  grades.
- **Believing the marketing:** "6× more effective" has no source. The real
  effects (Freeman, ICAP, the doer effect) are smaller and conditional.
- **Unchecked free-text "explain why" boxes:** they get skipped and give no
  feedback. Use rule 5.
- **Trading sleep for coverage:** late at night, offer the 30-minute
  retrieval sheet rather than a new block (Okano).

## Recommended beat sequence for one concept (about 5–7 minutes)

(0) hook and committed prediction → (1) pre-train the parts → (2) worked move,
animated and learner-paced → (3) twin move, typed → (4) choose-the-reason →
(5) faded variant, last step blank → (6) mixed retrieval → (7) exam line and
item record.

### Block 01: the regex star

0. "Does `ab*` match `abab`?" The learner commits Yes or No before any rule
   appears.
1. Show the tiles `a`, `b`, `*`, with one line: "`*` = zero or more copies".
2. The star reaches back and grabs only `b` (amber), and the list `a, ab, abb`
   appears. Brackets turn it into `(ab)*`, which grabs both, giving
   `ε, ab, abab`. The end state stays on screen.
3. The learner types the shortest non-ε string in `(ab)*`. If they type
   `a`: "`a` alone breaks the pair. The star repeats `ab` as one unit." The
   group pulses.
4. "Why does `ab*` reject `abab`?" (a) after the b's nothing else may follow ✓
   (b) `*` applies to `ab` (c) strings must end in `a`.
5. Trace `abb` against `ab*` with `a ✓ b ✓` given. The learner fills the last
   tile and the verdict.
6. "Which matches `aab`: `a*b` or `(ab)*`?"
7. Exam line: "Bracket it back: `ab*` = `a(b*)`." Record the item.

### Block 06: one SLR cell

Use the expression grammar. I2 = { `E → T·`, `T → T·*F` } and FOLLOW(E) =
{ +, ), $ }, so ACTION[2,*] = s7 and the cells under +, ) and $ are r2. This
matches the grammar engine and authoring.md.

0. Row I2 is shown with `s7` filled. "Where does the reduce by `E → T` go?"
   The learner clicks columns before any rule appears.
1. Pre-train: "dot at end = finished item", "row = state", "FOLLOW(E) = what
   may follow an E". A FOLLOW chip sits in the rail.
2. Worked on I5 (`F → id·`): the dot turns teal, the FOLLOW(F) chip slides
   across the header, and `r6` drops into each matching cell, one per
   keypress.
3. Back to I2: the learner types `r2` into cells. If they put it under `*`:
   "`*` ∉ FOLLOW(E), and I2 already shifts on `*` (s7). SLR reduces only under
   FOLLOW." The header and the chip pulse.
4. "Why r2 under `)`?" (a) `)` ∈ FOLLOW(E) ✓ (b) `)` follows T in I2
   (c) every terminal gets it (that is LR(0)). Next time, ask "because `)` ∈
   ____".
5. Faded: I9 (`E → E+T·`, `T → T·*F`) with `s7` given. The learner fills the
   r1 cells and writes the "no cell has two entries" verdict, which is what the
   mid-sem marks.
6. "In LR(0), where would r2 go in I2?" In every terminal column, which
   clashes with s7 under `*`.
7. Exam line: "Reduce `A → α·` under FOLLOW(A) only; state the no-double-entry
   verdict." Record each cell as unaided, assisted or skipped.

## Open questions

- Rule 5 departs from the brief's "choose-the-reason, not free text" at the
  second encounter, but Bisra's format finding rests on only k = 2 studies.
  If authoring time is short, keep MC everywhere.
- None of these effects was measured on cramming novices in automata or
  parsing. Learner feedback on the first rebuilt concept should set the pacing.
