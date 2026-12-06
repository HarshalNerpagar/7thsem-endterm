# UX council round 2: unified spec

Status: critic's decision record, 2026-12-06. It merges `notes-view.md`,
`walkthrough.md` and `learning-science.md` and checks them against the code.
It has not been built or tried by the learner. The learner reads in **dark
mode** (screenshot 3), so dark values are the ones to tune and check first.
Light values must still pass AA.

## 1. Conflicts resolved

| # | Conflict | Decision | Reason |
|---|---|---|---|
| 1 | Amber meant EXAM TIP in the notes but "focus" on the board | **Amber means "look here now"** everywhere: the board focus, and the notes MEANING callout (`**Plain meaning.**`) | That callout is the first fixation in both the notes and the learning-science proposals. A colour should not mean one thing in the notes and another in the player. |
| 2 | Six notes hues (blue, amber, rose, violet, green, neutral) against three meanings in the learning-science proposal | **Four meanings:** focus (amber), exam (blue), trap (rose) and reason/correct (teal). Analogy, Yaad rakho and Tiny example are a neutral **aside** with a muted label and no hue. | Signalling works only when cues are sparse. Analogies are helpers to skip on the second pass. |
| 3 | Exam card amber (walkthrough) against tip amber (notes) | Exam tip, exam definition/notation, Exam recipe and the board exam card all use **blue `--exam`** | One meaning: "what the paper asks you to write." |
| 4 | Radii 4/8/999 (notes), 5/8/12 (walkthrough), and 9/10/11/14/15/18 in the code today | **4 / 8 / 12 / 999** (see §2) | One scale. 12 is used only for the outer surface (the board, the dashboard panel). |
| 5 | Focus ring blue (notes) against amber (walkthrough). study.css also uses amber `--signal`. | **Ring uses the ink colour**: 2px solid, offset 2px | A coloured ring would collide with a highlight meaning, and an amber ring sitting on an amber focus cell disappears. |
| 6 | `strong`: brighter white (notes), quiet (learning-science) or an amber highlighter in captions (walkthrough) | `strong` = weight 650 in the **same ink, no colour**, in both notes and captions | Chapter 06 has 210 lines that contain bold, so bold cannot also be a signal. Use `.is-focus`/`.is-evidence` spans to link a caption to the board. |
| 7 | Right rail: section TOC (notes) or pinned Exam recipe (learning-science) | **TOC only.** The rail's first link is "Exam recipe ↓". | A 14rem rail cannot show a 6-step recipe legibly. Pinning it needs extra extraction in the build. |
| 8 | Predict: replace the caption (walkthrough) or keep it | **Keep the caption visible.** Put the predict box under it and disable Next until the learner answers or picks "Show me". | In 05-bottom-up the caption carries the evidence the predict needs. A crude leak check found only one caption (step 36) that gives the answer away. |
| 9 | Give the answer after two misses (learning-science) or show a "Show me" link (walkthrough) | "Show me" is always available. Retries are unlimited. Store `{first, tries, skipped}`. | Simpler, and it still separates unaided, retried and skipped work (AGENTS.md). |
| 10 | Theme: dark-only board, system-following hub | Keep both. The board stays dark. The hub follows the system with tuned dark and AA light tokens. | Least change. Matches the learner's setup. |
| 11 | Widths: 44rem notes plus a 14rem rail, a full-viewport player with a 26rem rail at ≥1600px, a 78rem hub | Notes grid `minmax(0,44rem) 14rem`, gap 3.5rem, centred. The player is **single column at every width**, board max 80rem. The hub stays 78rem. | The 1600px rail is a second layout to test two days before the exam. Deferred. |

## 2. Claims checked against the code

- **Verified.** Next is a full page load (`<a id="next-step" href>`, course-topic.js `showWalk`). Predict never gates Next.
- **Verified.** `pickQuestions` supports `topic-<block>-<slug>` scopes (hub.js ~l.358). Chapter 06's `###` titles match its quiz `topic` strings exactly. The Python and JS `slugify` agree on `&`, `—` and `:`.
- **Verified, with a catch.** `?chapter=N` exists in `topic-video.js` and seeks the film. But every 05-bottom-up chapter has `time: 0`, and `lessons/05-bottom-up/video/` does not exist. A "Watch this part" link would play from 0:00 or fail. **Deferred.**
- **Wrong.** "A page load adds a second replay listener." A page load starts fresh. The real risk runs the other way: `showWalk` binds the replay, full-screen and `fullscreenchange` listeners on every call. **Client-side rendering must bind them once.**
- **Verified.** "Replay move" only re-runs the 450ms enter animation.
- **Verified.** The board is wrapped in `.study-diagram` (lesson.js `board()`). The predict buttons use light fills `#dcf5ea`/`#ffe7d8` on the dark board.
- **Close.** Caption length: 05-bottom-up has a median of 52 words, a maximum of 71 and 21 captions with `<br>`. Blocks 06 and 10 have medians of 39 and 29.
- **Close.** Inline `style=`: 42 literal occurrences across the lesson.js sources. Helpers repeat them at runtime. `.active` appears in every lesson.js. Blocks 04–14 use `predict` on about 1 step in 3.
- **Verified.** Each chapter's preamble is a single `> Sources: … Exam weight evidence: …` blockquote (9 chapters). `subject.js` blocks already carry a one-line `evidence` string.
- **Counts close.** Plain meaning 100, Analogy 61 and Yaad rakho 20 match. "Exam tip 15" is really 14 paragraphs plus 2 blockquotes.
- **Wrong for this layout.** A sticky table header inside `.prose table { display:block; overflow-x:auto }` sticks to the table's own scroll box, not the viewport. Rejected.
- **Verified.** `nextStep()` already orders blocks by priority and puts confident mistakes first. Each block has `lessons[0].href` pointing at its walkthrough.

## 3. Shared tokens (paste verbatim into BOTH `hub.css` and `course-topic.css`)

```css
/* UX tokens v1. Keep identical in hub.css and course-topic.css. */
:root {
  --r-mark: 4px; --r-card: 8px; --r-surface: 12px; --r-pill: 999px;
  --s1: 4px; --s2: 8px; --s3: 12px; --s4: 16px; --s5: 24px; --s6: 32px; --s7: 48px;
  --fs-h1: 2rem; --fs-h2: 1.5rem; --fs-h3: 1.25rem; --fs-body: 1.125rem;
  --fs-ui: 1rem; --fs-small: .875rem; --fs-label: .78rem;
  /* meanings (light) */
  --focus: #8a5300;  --focus-bg: #fdf5e4;   /* look here now */
  --exam: #1d5d99;   --exam-bg: #eef5fc;    /* what the paper asks you to write */
  --trap: #a8321f;   --trap-bg: #fdeeeb;    /* trap, clash, wrong */
  --ok: #104a40;     --ok-bg: #d9f1e9;      /* reason, evidence, correct */
  --ring: var(--ink);
}
@media (prefers-color-scheme: dark) { :root {
  --focus: #ffcc92;  --focus-bg: #262418;
  --exam: #8cc8ff;   --exam-bg: #162636;
  --trap: #efb2bb;   --trap-bg: #2a1c22;
  --ok: #b4f2dc;     --ok-bg: #183144;
} }
/* The board is always dark, so its meanings are fixed. */
.board { --focus: #ffcc92; --focus-bg: #413729; --exam: #8cc8ff; --exam-bg: #162636;
  --trap: #efb2bb; --trap-bg: #3f2934; --ok: #b4f2dc; --ok-bg: #20584f; --ring: var(--graph-ink); }
:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; border-radius: var(--r-mark); }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
```

Measured contrast (dark): focus label 11.7:1 on the page and 7.9:1 on its board
fill; exam 9.7:1; trap 9.7:1 on the page and 7.5:1 on its board fill; teal
12.4:1 on the board; body ink on every tint 13.6:1 or more; `.is-done` at 60%
opacity 6.0:1. Light: 5.8:1 to 6.2:1. Buttons: keep the existing `--button`
fill and the `.btn.ghost` / `.secondary` outline pair. Both are 44px tall
with `--r-card` corners. A filled primary button is a control, not a meaning.

## 4. Attention maps

- **Notes.** (1) The `h3` topic title and its amber MEANING callout. (2) Blue EXAM callouts and the rose TRAP list. (3) Body text, tables and traces. Demoted: citations (`.cite`, .82em, muted), the crumb, rail entries other than the current one, and the "Asked before" line. Hidden: Sources (a closed `details` at the chapter end) and practice answers. Removed: the 10-chapter rail list, Print, and the duplicate "Mark as read".
- **Walkthrough step.** (1) The single `.is-focus` item on the board, the only amber element. (2) `.is-evidence` (teal, dashed) and the caption under the board, which names it. (3) The predict box, or Next, which is the only filled button. Demoted: stage tabs, step count, chapter name and progress, all muted at `--fs-small`. Hidden: Steps outline, sources (moved into the Steps panel) and the `more` text.
- **Dashboard.** (1) The "Do this now" card: title, reason and one filled button. (2) Weak topics, with confident-wrong first. (3) The block list with its heat strip. Demoted: the countdown, shrunk to one line in the card's header. Removed from the first screen: motto, the three meters (they become one muted text line) and the tier grid (moved below the blocks).

## 5. Class vocabulary (shared by notes and boards)

**Inline marks**, for cells, items, symbols and caption spans:

| Class | Meaning | Look |
|---|---|---|
| `.is-focus` (alias **`.active`**, kept forever) | what this move changes; one per step | `--focus` text, `--focus-bg` fill, 2px solid `--focus` outline, `--r-mark` |
| `.is-evidence` | the fact that decides the move | 2px **dashed** `--ok` outline, no fill |
| `.is-new` | added by this move | `--ok-bg` fill fading over 1.6s; under reduced motion, a static 2px `--ok` left border |
| `.is-done` | used, kept for context | opacity .6 |
| `.is-clash` | conflict, error, dead path | 2px `--trap` outline, `--trap-bg` fill, a trailing " ✕" |
| `.is-hidden` | answer withheld until the predict is answered | transparent text over a `?` |

In a caption, `.is-focus` and `.is-evidence` render as a 2px underline in the
matching colour, with no fill.

**Boxes** (one card family: 1px border or 3px left rule, `--r-card`, padding `--s3 --s4`):
`.callout.callout--meaning | --exam | --trap | --aside`, each with a
`<p class="callout-label">` label (`--fs-label`, uppercase, .06em tracking,
weight 760; only the label and the rule are coloured).
`.cd-state` (LR state box), `.cd-side` (side-by-side layout), `.cd-split`
(the 3px ACTION|GOTO column rule), and `.cd-keep` (optional strip that stays
across steps). **Two boxes deep at most:** board > card, or page > callout.
Inside a `details`, a callout loses its box and keeps only its label.

## 6. Work package A: hub (`index.html`, `assets/hub.css`, `assets/hub.js`, `tools/build_notes.py`, regenerated `subjects/*/notes/*.js`)

Ordered changes:
1. Paste the §3 tokens. Move radii to the scale: `.btn` 8, `.card`/`.tier`/`.option` 8, `.hero-grid` 12. Set the heading scale: `.hub-main h1` → `--fs-h1`, h2 → `--fs-h2`. Make `.flash` use `--focus-bg` (today `#ffe9a8` makes dark-mode text unreadable mid-flash).
2. `build_notes.py`: add `decorate(html)` after `render()`. Apply it to the chapter HTML and to the revision tiers.
   - Take the `<blockquote><p>Sources:` preamble out of the flow and append it as `<details class="sources"><summary>Where this comes from</summary>…</details>`.
   - `<p><strong>Plain meaning.</strong>` → `aside.callout--meaning` (label MEANING).
   - `<p><strong>(Exam tip|Exam definitions?|Exam name|Exam notation)[.:]?</strong>`, including the blockquote form → `callout--exam` (labels EXAM TIP / EXAM FORM).
   - `<blockquote><p><strong>(Analogy[^<]*|Yaad rakho)…` → `callout--aside`, keeping the label text (e.g. "Analogy (instructor's)").
   - The `ul` under `h2#traps` gets `class="callout callout--trap"`. The list under `h2#exam-recipe` gets `class="callout callout--exam recipe"`.
   - Outside `<pre>`, `\[(Lecture|Lec\d|Notebook|Contest|Mid-Sem|Re-Mid)[^\]]*\]` → `<span class="cite">`.
   - Never wrap a callout inside a callout.
3. `renderNotes`:
   - Drop the chapter list, Print and the header "Mark as read" toggle.
   - Turn the crumb into `<select class="chapter-pick">` that navigates on change.
   - Under `h1`, add one muted line: `Asked before: ${block.evidence}`.
   - Move the TOC to a right rail: `##` sections, with `###` children shown only for the section the hash points to (or the first). Add "Exam recipe ↓" first.
   - After each `h3` whose slug matches a quiz topic in this block, add a small ghost link "Practise this topic" → `#/<id>/quiz/topic-<block>-<slug>`.
4. CSS for the notes:
   - `.prose` at `--fs-body`/1.7, max 44rem. Grid `minmax(0,44rem) 14rem`, gap 3.5rem, centred. Hide the rail below 1100px.
   - `h2` 1.5rem with 3.5rem above and no border. `h3` 1.25rem in `--ink`, not accent.
   - `strong` at 650 in ink. `.cite` .82em muted with `nowrap`.
   - Tables: row rules only, zebra rows, `tabular-nums`, first column 650.
   - Callout classes per §5. `pre` gets a 1px border in dark mode.
5. Dashboard:
   - Put the `nextStep` card first and full-width.
   - When the block has `lessons[0]`, the primary button opens that walkthrough (`href` + `&stage=walkthrough`) and the notes become a ghost button. Otherwise keep today's target.
   - Move the countdown into the card header.
   - Replace the meters with one muted line ("12/96 topics covered · 4 practised · 1 mastered").
   - Delete the motto. Put weak topics next to the card, then the blocks, then the tiers.

Acceptance checks (Chrome, dark and light, at 1440×900 and 2560×1440):
- "Big picture" heading is above the fold on `#/compiler-design/notes/06-bottom-up`.
- At an 8px blur, only the `h3` and the amber/blue/rose callouts stand out.
- No radius outside 4/8/12/999 (`grep -E 'radius: *(5|7|9|10|11|14|15|18)px' assets/hub.css` returns nothing).
- The topic link on "Closure operation" opens a 1-question quiz.
- Tab shows the ink ring on every control.
- Re-running `python3 tools/build_notes.py` is idempotent, and every chapter still lists its revision tiers.
- The 1-day, 2-hour and 30-minute sheets render their callouts.

Do NOT: hand-edit generated `.js`; edit `.md` chapters; touch `study.css`, `lesson.css` or any `lessons/` file; add icons, emoji, a progress bar, scroll animation, collapsed concept sections, keyboard shortcuts or topic marks.

## 7. Work package B: player (`lessons/course-topic.html`, `assets/course-topic.css`, `assets/course-topic.js`, `docs/lesson-brief.md`)

Ordered changes:
1. Paste the §3 tokens and add the §5 classes, scoped to `.course-diagram` and the caption. Add `.course-diagram .active` as an alias of `.is-focus`. Neutralise `.course-diagram .study-diagram` (no border, padding or background) to keep two boxes deep. Restyle predict buttons with the board outline style. Correct = `--ok` border and `--ok-bg`. Wrong = `--trap` border, `--trap-bg` and a struck-through label.
2. **Client-side steps.**
   - Split `showWalk` into `setupWalk()`, which binds full screen, keys and the outline once, and `renderStep(n)`.
   - Next and Back call `renderStep` and `history.pushState({step}, '', url(...))`. `popstate` re-renders.
   - Keep `?step=`, `#step=` (film chapter links), `q` retry, `roadmap()`, the `walk-step` storage key and the last-step targets (practice / DFA film).
   - Focus `#step-title` on each render without scrolling.
3. **Predict gating.**
   - With an open predict, Next is disabled and reads "Answer to continue". A quiet "Show me" link reveals the answer.
   - Show any `.is-hidden` on the board as `?` until the predict is solved, then add `.is-new`.
   - Wrong answer: show `wrong[i]` and pulse `[data-why~="i"]`, or else `.is-evidence`, twice. Disable that option and allow a retry.
   - Store `{first, tries, skipped}` under the existing key. An old `{first}` record still counts as answered.
4. **Keys:** `→` Next, `←` Back, `1`–`4` choose an option, `s` Steps, `f` full screen, `Esc` closes Steps. Ignore keys with a modifier or with focus in an input or text field. Show one muted hint line on step 1 only.
5. **Layout:**
   - Make the walk section a viewport-height grid. The board takes `1fr` with `overflow:auto`.
   - Merge the header into one line: stage tabs · current chapter name (from `lesson.chapters[].step`) · "18/45" · Steps.
   - Step title at `--fs-h3`. Caption at clamp(1.05rem, 1.2vw, 1.25rem), max 62ch, left-aligned on the board's edges.
   - Make the action bar sticky at the bottom. Remove "Replay move". Keep Full screen as a small header button plus `f`.
   - Move the sources list into the Steps panel.
6. Optional step fields:
   - `more`: renders as a closed `<details><summary>Why?</summary>`.
   - `keep`: HTML for the `.cd-keep` strip above the board. It carries forward until a step sets `keep: ''`.
   - `predict.answer`: a string or array. Renders a text input in place of options and is scored with the existing `score()` (`whitespace`, `ignoreCase`).
7. Update `docs/lesson-brief.md` with §5 and §8.

Acceptance checks (Chrome and Safari, 1280×800 and 1920×1080, reduced motion on and off):
- On 05-bottom-up steps 3, 15–18, 24 and 34, the board, caption and controls fit with no page scroll at 1920×1080.
- Lessons 03–14 render unchanged in meaning: `.active` still shows amber.
- `←`/`→` moves without a page reload, and the browser Back button returns to the previous step.
- The film chapter "Walk through" link (`#step=`) opens the right step.
- Practice "Review step N" returns with `q` intact.
- Opening a step with a saved predict shows it answered and Next enabled.
- Duplicate-listener check: after 10 steps, one click on Full screen toggles once.

Do NOT: edit any `lessons/*/lesson.js`, `study.css`, `lesson.css` or `topic.css` (shared with study.html and lesson 01); add the 1600px rail, `kind` steps, recap screens or segmented bars; change practice scoring or storage keys.

## 8. Authoring rules for lesson builders (send to the 01–02 agents)

> Mark exactly one board item per step with `class="is-focus"` (the thing this move changes; `active` still works). Mark the fact that decides the move with `class="is-evidence"`, used items with `is-done`, conflicts or dead paths with `is-clash`, and anything the predict asks about with `is-hidden` so it shows as `?` until answered. Use no other colours and no inline `style=`: use `cd-state` for a state box, `cd-side` for side-by-side parts, `cd-split` for the ACTION|GOTO rule, and `callout callout--exam` / `callout callout--trap` for an exam card or trap. Keep the board two boxes deep. Write each caption as at most two sentences and 35 words, with no `<br>`: sentence 1 names the evidence, sentence 2 states the move and its result. Wrap the caption words for the focus or evidence item in the same class. Put any extra analogy in the optional `more` field. Add a `predict` about every third step. Give it `prompt`, `options`, `correct`, a one-sentence `explain` and a `wrong` reason for **every** wrong option, naming the exact cell or symbol. Use `predict.answer` (typed) instead of options when the exam asks the learner to write the entry (`s4`, `r2`, a FOLLOW set, a TAC line). Optional: `keep` for the grammar or input that must stay visible across steps. Stack top on the right, as the instructor writes it.

## 9. Rejected or deferred

- **1600px side rail in the player.** A second layout to test; single column works on both screens. Deferred.
- **`kind: intro / exam / recap` and film "Watch this part" links.** Chapter times are all 0 and the 05 video is missing. Deferred.
- **Got it / Unsure topic marks, "Say it, then check" and hide-then-reveal revision tiers.** These need new state and dashboard plumbing. Deferred until after both packages land.
- **Pinned recipe rail and per-paragraph highlight budget warnings.** Deferred. The recipe gets a rail link instead.
- **Fading three-pass procedures and "why" self-explanation steps.** These are content work in lesson.js, not UI. Deferred to block builders if time allows.
- **Gist first-sentence splitting.** It breaks on "p. 5" and "e.g.". Rejected.
- **Read-progress bar, notes keyboard j/k/n/p, resume-at-topic.** Decoration or low value now. Rejected or deferred.
- **Sticky table headers.** They do not work inside the scrolling table box. Rejected.
- **Violet analogy and green Yaad rakho hues.** Too many hues; they become a neutral aside. Rejected.
- **Amber highlighter on caption `strong`.** It collides with the focus meaning. Rejected.
- **A shared `assets/tokens.css`.** The packages would then depend on each other. Duplicate the block now and merge after the exam. Deferred.
- **New films, rewriting the 74k words, spaced repetition, streaks, theme picker.** Learning-science §5 agrees. Rejected.
