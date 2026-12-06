# UX v2 council: learning UX

Status: learning-UX proposal, 2026-12-06. Not built or tried by the learner.
Keeps every `research/ux-council/unified-spec.md` (v1) decision unless stated,
and the LEARNING-METHOD.md stages and unaided/assisted/skipped split.
Measured: about 360 note headings, ~700 walkthrough steps, 166 quiz questions
and 37 past-paper questions in Compiler Design.

## 1. Information architecture

Routes (App Router, one dynamic segment per subject):

| Route | Replaces |
|---|---|
| `/` | Subject picker. With one subject, or a last-used subject in storage, redirects to it |
| `/[s]` | Dashboard (`#/<id>`) |
| `/[s]/notes/[block]#[topic]` | `#/<id>/notes/<slug>/<anchor>` |
| `/[s]/revise/[tier]` (`full`, `day`, `hours`, `minutes`) | `#/<id>/revise/...` |
| `/[s]/learn/[block]?stage=watch\|walk\|practice&step=N&q=N` | `lessons/course-topic.html?topic=bNN` |
| `/[s]/practice/[scope]` (`mixed`, `weak`, `review`, `block-06`, `topic-06-<slug>`) | `#/<id>/quiz/...` |
| `/[s]/papers#[question]` | `#/<id>/papers` |
| `/[s]/order` | Best order |
| `/[s]/lab` | `grammar-lab.html` (only for subjects that declare a lab) |

Old hash routes and `?step=`/`#step=` links redirect (v1 requirement).

**Sidebar (collapsible, 15rem):** subject switcher (`Select` with days left);
Today, Learn, Notes, Practice, Revise, Papers; then the blocks with a status
dot each, the active block expanded to its topics. This replaces the
dashboard's block table as the main navigation.

**Header (one 48px line):** breadcrumb (Subject › Block › Topic), the search
trigger ("Search ⌘K", full width up to 28rem), theme toggle. Nothing else.

**Removed:** "+ Add subject" (a repo task), motto, legend, the dashboard
tier grid (Revise owns it), "Old lesson" buttons (kept only as "Earlier
version" in the Steps panel) and `study.html` as a destination. Best order
becomes Learn's default view.

## 2. Search: ⌘K command palette

Use shadcn `Command` (built on cmdk). cmdk has no virtualisation and its README
reports good performance only up to about 2,000–3,000 items, so pass
`shouldFilter={false}` and rank ourselves over a prebuilt index, rendering at
most 6 results per group. One palette searches **all subjects by default**,
with the current subject ranked first. NN/g's scoped-search guidance says to
default to the broadest scope, show the scope clearly and offer one-click
widening, because users miss scope selectors.

**Groups, in order:** Actions (Continue lesson, Practise weak topics, Switch
subject, Theme), Topics, Notes, Lesson steps, Practice questions, Past papers.
Row: title, muted one-line snippet with the match marked, chip `CD · 06`.
Empty groups hide.

**Ranking (score, higher first):**
1. Exact or prefix match on title: +100 / +60; whole-word in title +40;
   match in keywords (aliases such as `slr`, `first follow`, `ε`, `epsilon`,
   `lr0`) +35; match in body snippet +10.
2. Kind weight: topic 1.3, note heading 1.2, paper question 1.1, step 1.0,
   quiz 0.9 (a learner typing "SLR" wants the explanation before a question).
3. Current subject ×1.5. Weak topic or "sure but wrong" topic +15, so search
   nudges toward gaps without a separate screen.
4. Ties: block order from `recommendedOrder`.

Normalise: lower-case, strip HTML, fold `→`/`->`, `ε`/`epsilon`, `′`/`'`.
Token AND match, prefix on the last token. No fuzzy matching on day one: it
adds noise for short tokens like `r2`, `s4`.

**Keyboard:** `⌘K`/`Ctrl K` and `/` open; ↑/↓ move (loop on); `Enter` opens;
`⌘Enter` opens in a new tab; `Tab` cycles group headers; `Esc` clears the
query, a second `Esc` closes. Typing `>` restricts to Actions, `?` to practice
questions, `#` to papers (shown as hint text, never required). Opening a note
result scrolls to the heading and flashes it with `--focus-bg` for 1.2s.
Opening a step result goes to `learn/[block]?stage=walk&step=N`. Opening a
quiz result starts a 1-question practice, so search never shows an answer.

**Empty state (no query):** "Continue: <block> step 18/45", the "Do this now"
item, the last 5 opened items, then the subject's weak topics. **No results:**
"Nothing for 'xyz' in any subject" plus two buttons: search the notes text
(full-text fallback over the current chapter) and "Practise <closest topic>".

**Index (built by a Node build script, one JSON per subject,
`public/search/<s>.json`, loaded on first ⌘K and cached):**

```
{ id, kind: 'topic'|'heading'|'step'|'quiz'|'paper', subject, block,
  title, path: ['06 Bottom-up', 'SLR table'], snippet (≤140 chars, plain),
  keywords: [], href, topic (quiz topic string, for weak boosting) }
```

Sources: `subject.js` topics; chapter headings plus first sentence; step
title plus caption; quiz `prompt` (no answers); past-paper headings and marks.
About 1,350 entries for Compiler Design at roughly 250 bytes each, so about
340 KB raw and about 80 KB gzipped per subject. Four subjects stay under
400 KB gzipped, loaded one at a time.

## 3. Motivation and psychology (restrained)

**Progress visualisation.** Show readiness, not activity: one bar per block,
segmented by topic status (not started, read, practised, 70%+), with marks
evidence beside it. NN/g recommends length for quantities and warns against
colour-only, donut and gauge encodings, so colour only reinforces. Borrow Khan Academy's lesson: it counts
"skills to proficient" because its research links proficiency on fewer skills
to outcomes better than "familiar" on many. Our headline is therefore
"Topics at 70%+: 14/96", not minutes studied or pages read.

**"Do this now" card.** Keep v1's logic (`nextStep`: confident mistakes
first, then the next unread block in Best order, then unpractised, then weak,
then a past paper). Add an estimated time ("about 25 min") and one line of
why in exam terms. One filled button. A quiet "Not now, show the next one"
link rotates to the next candidate for this session only.

**Exam countdown.** One line in the card header ("2 days · Tue 9 Dec"); on
exam day the card offers the 30-minute sheet. No red or ticking clock: the
learner already feels the urgency.

**Session goal.** Optional: "This sitting: block 06 walkthrough + 5
questions". Resets per sitting, no penalty.

**Completion.** A calm panel: what you can now do in exam words ("You can
fill an SLR ACTION row and justify it"), unaided / after help / skipped, and
the next block. One 300ms check, off under reduced motion. No confetti.

**"Sure but wrong".** Keep Sure / Guess. A confident error tops the
dashboard and weak list. Feedback names the misconception ("you read the 6
in r6 as a state") and links the note heading and step that fix it, framed
as "the most useful mistake to find now", never as shame.

**Spaced review, simple and offline.** FSRS models retrievability, stability
and difficulty from a review history, which is more than two days of data
can support. Use a fixed ladder instead: a topic missed today reappears in
the "Review" set after 10 minutes (same session), then the next sitting,
then the next day. A first-try correct answer moves it up one rung; a miss
drops it to the first rung. Store `{rung, due}` per topic in localStorage
next to `answers`. Route: `/[s]/practice/review`. Revisit FSRS only if a
subject has weeks of runway.

**Do not add:**
- Streaks. Duolingo's blog says they work through loss aversion, which adds
  guilt without marks; it also concedes a lost streak loses no knowledge.
- Badges, XP, levels, leaderboards. They reward activity or comparison, not
  correct production of exam answers (v1 learning-science §5 agrees).
- Daily push reminders, mascots, sound effects, "you're on fire" copy.
- Percent-read meters on notes. Reading is not readiness.

## 4. Reading experience for notes

- **Highlights:** keep v1's four meanings and quiet `strong`. User marking
  is one action: select → "Mark for revision" (heading id + offset), shown
  as an ink underline (no meaning colour) and collected in a "My marks"
  sheet under Revise.
- **Progressive disclosure:** each `###` opens with its MEANING callout and
  exam form visible; Analogy and Yaad rakho asides stay collapsed by default
  on second visits only (first visit open, since a beginner needs them).
  Sources stay in a closed `details` at the chapter end (v1).
- **Got it / Unsure:** a two-button row at the end of each `###` (this was
  deferred in v1 for plumbing; v2 has a store). "Unsure" adds the topic to
  the review ladder at rung 0 and shows it in weak topics as "unsure, not
  tested". "Got it" counts as read, not as mastered; only practice moves a
  topic to 70%+.
- **Resume:** save the last heading in view per chapter. Dashboard and ⌘K
  offer "Continue reading: 06 · SLR table"; reopening a chapter shows a
  "Jump back" toast rather than auto-scrolling.
- **Focus mode (`.` key or button):** hides sidebar and header, keeps the
  44rem column and the right-rail TOC, dims all `###` sections except the
  one in view to 55% opacity. Esc exits.

## 5. Lesson player

Keep all v1 decisions: single column, one `.is-focus` per step, predict gates
Next with "Show me" always available, `{first, tries, skipped}` storage,
typed answers for exam cells, keys ← → 1–4 s f Esc, stable `step`/`q` links.

Improve in v2:
- **Layout:** the stage switch (Watch · Walk through · Practise) becomes a
  segmented control in the header; board fills the viewport height; the
  caption sits under the board and the action bar is sticky. At ≥1600px the
  Steps outline may dock to the right as a 18rem panel (v1 deferred it as a
  test cost; React makes it one component).
- **Film ↔ walkthrough sync:** each chapter maps to a step range; while
  playing, Steps highlights it and "Walk through from here" opens it. "Watch
  this part" appears only where a chapter has a real time (several are 0).
- **Keyboard:** add `Space` play/pause in Watch, `w`/`p` to switch stages,
  `?` for a shortcut sheet. Ignore keys with modifiers or in inputs (v1).
- **Progress:** a thin step-tick bar under the header; predict ticks fill
  teal (first try), amber (after help) or grey (shown). It doubles as a
  scrubber.
- **End-of-lesson summary:** shown after the last step: predicts answered
  first try / after help / shown, a list of the missed predicts each linking
  to its step, the exam card (recipe, layout, verdict sentence), and buttons
  "Practise this block" and "Next in Best order".

## 6. Onboarding in under 30 seconds

One screen, no tour: subject, exam date (optional), and "Where are you?"
(Starting from zero / I know some / Revising). Zero points the card at step 1
of Best order; Revising opens the 2-hour sheet and weak practice. A new
subject asks the same three inline on first open. "Press ⌘K to find any
topic" shows until the palette is used once.

## 7. MVP for v2.0 (about a day) vs later

**Must ship:**
1. Routes and redirects from old hash and lesson URLs; sidebar with subject
   switcher and block list; one-line header.
2. Dashboard: Do this now card with countdown, block readiness bars, weak
   topics with "sure but wrong" first.
3. Notes reader with v1 callouts and TOC rail, plus resume position.
4. ⌘K palette over the prebuilt per-subject index (topics, headings, steps,
   quiz, papers) with grouping and ranking above.
5. Lesson player port with v1 behaviour, step-tick progress bar and
   end-of-lesson summary linking missed predicts.
6. Practice with confidence marks, review ladder (`/practice/review`).
7. First-run three-question onboarding.

**Later:** Got it / Unsure buttons, user highlights and My marks sheet,
focus mode, film ↔ step sync and docked Steps panel, session goals, `>`/`?`/`#`
palette prefixes, full-text fallback search, FSRS for long-runway subjects.

## Sources read

- NN/g, "Scoped Search": https://www.nngroup.com/articles/scoped-search/
- NN/g, "Dashboards: Making Charts and Graphs Easier to Understand":
  https://www.nngroup.com/articles/dashboards-preattentive/
- cmdk README: https://github.com/dip/cmdk
- FSRS, "ABC of FSRS": https://github.com/open-spaced-repetition/awesome-fsrs/wiki/ABC-of-FSRS
- Khan Academy blog, "skills to proficient": https://blog.khanacademy.org/?p=13201
- Duolingo blog, "How the streak builds habit":
  https://blog.duolingo.com/how-duolingo-streak-builds-habit
