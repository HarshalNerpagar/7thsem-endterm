# Walkthrough stage: UX council proposal

Question: how should the Walk through stage of `lessons/course-topic.html` teach
a zero-knowledge learner one move at a time? Status: **reviewer proposal, not
yet built or learner-tested.**

## What the current player does (verified by reading the code, 2026-12-06)

- Each Next is a full page load (`<a href>`). No keyboard shortcuts.
- `predict` never gates Next. Nothing in the player hides the answer.
  Bottom-up step 3 hides its answer by writing `?` into the board. Any step
  that draws the result on the board shows the answer during the question.
- The predict buttons use light fills (`#dcf5ea`, `#ffe7d8`) on the dark board.
- Captions in 05-bottom-up average 49 words (max 68). Many have two
  paragraphs joined with `<br>`.
- The only board vocabulary is `.active`. Builders fall back to inline
  `style=` (52 uses across lessons) for state boxes, side-by-side layout and
  LR column splits.
- The step `h1` is up to 2.55rem. Header, stage tabs, progress bar, title,
  board, caption, predict, three buttons and the sources box compete for 800px.

## 0. Attention map (top criterion)

At any moment the learner should know where to look. Each step guides the
eye in this order and demotes everything else.

1. **Focus item on the board.** It is the only amber element on screen and
   the only element that moves on arrival (one 450ms settle, no other
   motion). Highlight one focus item per step.
2. **Evidence.** It has a teal dashed outline and sits near the focus item.
   The caption's first sentence names the same item using the same teal
   class, so the eye goes from the caption back to the board. Evidence
   always comes before the result. When the result is withheld, the board
   shows `?` in its place.
3. **Caption.** It sits directly under the board, or at the top of the rail
   on wide screens, and is the largest text after the board symbols.
   Sentence 1 states the evidence. Sentence 2 states the move and its result.
4. **Predict or Next.** This is the only filled button. When a predict is
   open, Next is disabled, so the next target is unambiguous.

**Demoted:** stage tabs, chapter line, progress and the `keep` strip use muted
ink at ≤ .95rem with no fills. Done rows use `.is-done` (opacity .6). Back is
a text-weight secondary button. **Hidden until asked:** the Steps outline,
sources, `more` (Why?) text, the keyboard hint after step 1, and film links
except on intro steps. Nothing else on the board may be bold or coloured.
Builders do not add decorative colour. Colour always means one of the six
states below.

## 1. Layout

**1280×800 (about 720px of viewport): one column, the board dominates.**

```
[Watch · Walk · Practise]  Ch 7 Fill the SLR(1) table · 18/45 ▮▮▮▯▯   [Steps] 
Step title (1.3rem)                                                       
┌ keep strip: grammar rules · FOLLOW sets (small, muted, one line) ───────┐
│                         BOARD (flex: 1)                                 │
└─────────────────────────────────────────────────────────────────────────┘
Caption, ≤ 2 sentences, ≤ 35 words          | or the predict box here    
[← Back]                          [Film ▸ 2:14]        [Next →] (fixed bar)
```

**≥ 1600px wide: board left, a 26rem rail on the right** holding title,
caption, predict and Next. The eye moves board → rail → board; the board gets
the full height for LR tables and traces.

```css
.walk-shell { display: grid; height: calc(100dvh - 52px); grid-template-rows: auto auto 1fr auto auto; gap: 10px; }
.walk-shell .course-diagram { min-height: 0; overflow: auto; }
@media (min-width: 1600px) {
  .walk-shell { grid-template-columns: minmax(0, 1fr) 26rem; grid-template-rows: auto 1fr auto;
    grid-template-areas: "keep keep" "board rail" "bar bar"; column-gap: 24px; }
}
#step-title { font-size: 1.3rem; line-height: 1.2; letter-spacing: -.01em; margin: 0; }
.course-caption { font-size: clamp(1.05rem, 1.2vw, 1.25rem); line-height: 1.5; max-width: 62ch; }
.step-actions { position: sticky; bottom: 0; padding: 8px 0; }
```

**Persistent "state so far".** New optional field `keep` (HTML) on a step or a
chapter. The player carries the last `keep` forward until a step replaces it
or sets `keep: ''`. Use it for the grammar, numbered rules, FOLLOW sets or the
input string, so they never need to be redrawn on every board.

```css
.cd-keep { font: 500 .95rem/1.4 ui-monospace, monospace; color: var(--graph-muted);
  padding: 6px 12px; border: 1px solid var(--graph-line); border-radius: 8px;
  display: flex; flex-wrap: wrap; gap: 4px 20px; }
```

**Progress.** Replace "Step 18 of 45" and the 7rem bar with one line: chapter
name plus a chapter-segmented bar (one segment per chapter, filled
proportionally). The full list stays behind **Steps**, grouped by chapter.

**Keyboard.** `→`/`Space`/`Enter` = Next, `←` = Back, `1`–`4` pick a predict
option, `S` toggles Steps, `F` full window, `Esc` closes Steps. Ignore keys
when focus is in an input. Show these once as a muted hint on step 1 only.

**Navigation.** Render steps client-side and update the URL with
`history.replaceState` (`?step=N` bookmarks still work). A page load per move
resets scroll and flashes the page. It also adds a second replay listener.

## 2. Board vocabulary (the only classes builders use)

Six states plus four containers. One `.is-focus` per step. Colours sit on
the existing dark board tokens, and each state also carries a shape cue so it
does not rely on colour alone.

| Class | Meaning | Look |
|---|---|---|
| `.is-focus` | what this move changes (keep `.active` as an alias) | amber outline + fill |
| `.is-evidence` | the fact that decides the move | teal dashed outline |
| `.is-new` | added by this move | teal fill that fades out once |
| `.is-done` | already used, keep for context | 60% opacity (≥ 4.5:1 on the board; 45% failed AA) |
| `.is-clash` | conflict, error, stopped path | rose outline + ✕ |
| `.is-hidden` | answer withheld until the predict is solved | `?` placeholder |

```css
.course-diagram :is(.is-focus, .active) { color: #ffcc92; background: #413729;
  outline: 2px solid #ffcc92; outline-offset: 1px; border-radius: 5px; }
.course-diagram .is-evidence { outline: 2px dashed #b4f2dc; outline-offset: 2px;
  background: rgba(180,242,220,.10); border-radius: 5px; }
.course-diagram .is-new { animation: cd-new 1.6s ease-out both; }
@keyframes cd-new { from { background: #20584f; } to { background: transparent; } }
.course-diagram .is-done { opacity: .6; }
.course-diagram .is-clash { outline: 2px solid #efb2bb; background: #3f2934; border-radius: 5px; }
.course-diagram .is-clash::after { content: " ✕"; color: #efb2bb; }
.course-diagram .is-hidden { color: transparent; background: var(--graph-fill); border-radius: 5px; position: relative; }
.course-diagram .is-hidden::before { content: "?"; position: absolute; inset: 0; display: grid;
  place-items: center; color: var(--graph-muted); }
.course-diagram .is-pointed { animation: cd-point .9s ease-in-out 2; }
@keyframes cd-point { 50% { outline-color: #fff; outline-width: 4px; } }
@media (prefers-reduced-motion: reduce) { .course-diagram * { animation: none !important; } }
```

**Caption link.** The same class names work in the caption: `<span
class="is-evidence">FOLLOW(C)</span>` underlines the word in the board's teal.
The words and the board item share a colour. `<strong>` stays as the key
term: `color: var(--graph-ink); font-weight: 700; background:
linear-gradient(transparent 60%, rgba(255,204,146,.25) 0)` (soft highlighter,
not a third colour).

**Containers** (replace the inline styles):

```css
.cd-side { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start; gap: 1rem 2.5rem; }
.cd-state { display: inline-block; text-align: left; padding: 6px 12px; margin: 4px; vertical-align: top;
  border: 1px solid var(--graph-line); border-radius: 8px; background: var(--graph-fill); font-family: ui-monospace, monospace; }
.cd-trace, .cd-table { border-collapse: collapse; font: 500 clamp(.95rem, 1.1vw, 1.15rem)/1.35 ui-monospace, monospace; }
.cd-trace :is(th, td), .cd-table :is(th, td) { padding: 6px 12px; border: 1px solid var(--graph-line); }
.cd-trace td:nth-child(2) { text-align: right; }   /* stack, top on the RIGHT (instructor) */
.cd-trace td:nth-child(3) { text-align: left; }    /* input, lookahead on the left */
.cd-trace tr.is-done td { opacity: .6; }
.cd-table .split { border-left: 3px solid var(--graph-muted); }  /* ACTION | GOTO */
.exam-card { max-width: 52rem; padding: 14px 18px; border: 1px solid #ffcc92; border-radius: 8px; background: #1b2a33; }
.exam-card > header { font: 700 .8rem/1 system-ui; letter-spacing: .06em; text-transform: uppercase; color: #ffcc92; margin-bottom: 8px; }
.trap { padding: 8px 12px; border-left: 3px solid #efb2bb; background: #2a2230; border-radius: 0 8px 8px 0; }
.trap::before { content: "Trap · "; font-weight: 700; color: #efb2bb; }
```

Trace and table columns follow the instructor: `Stack (top right) | Input |
Action` and `STATE | ACTION … | GOTO …` with `sN`, `rN`, `acc` and blank
cells for errors (research/teacher-style.md).

## 3. Predict interaction

1. When a step has `predict`, the caption is replaced by the predict box in
   the same place, and every `.is-hidden` item on the board shows `?`.
2. Next is disabled and reads **Answer to continue**. A quiet link, **Show
   me**, reveals the answer and records `skipped` (AGENTS.md: skipped work
   differs from unaided work).
3. Wrong choice: that button turns rose and is disabled. Feedback shows the
   `wrong[i]` reason, and the board pulses the deciding item
   (`.is-pointed`). The pulse targets `[data-why~="i"]` when the builder
   adds it. Otherwise it targets `.is-evidence`. The other options stay open
   for a retry.
4. Right choice: `.is-hidden` items fade in (`.is-new`), the `explain` text
   appears, the original caption returns below it, and Next gets focus.
   Store `first` (unaided), `retries`, or `skipped` per step.

```css
.course-predict { border: 1px solid var(--graph-line); border-left: 3px solid #b4f2dc; border-radius: 8px; background: var(--graph-fill); }
.course-predict-options button { min-height: 44px; border: 1px solid var(--graph-line); background: #122536; color: var(--graph-ink); }
.course-predict-options button[data-grade="correct"] { border-color: #b4f2dc; background: #20584f; color: #fff; }
.course-predict-options button[data-grade="review"] { border-color: #efb2bb; background: #3f2934; color: #efb2bb; text-decoration: line-through; }
```

## 4. Chapter structure

Add one step field `kind`. Each kind is a normal step with fixed rendering.

- **`kind: 'intro'`** (first step of a chapter): board = chapter title, "By
  the end you can: …" (one line), at most three new terms with plain
  meanings, and a **Watch this part ▸** link to `?topic=…&chapter=N` (an
  existing `topic-video.js` parameter). No predict.
- **`kind: 'exam'`** (last step of a chapter): board = one `.exam-card` with
  the source and marks ("Re-Mid B Q1 · 10 marks"), the exact written lines to
  produce, and one `.trap`. The caption tells the learner what to write.
- **`kind: 'recap'`** (final step): the player builds it. It lists each
  chapter with its one-line "you can" sentence, lists the steps whose
  predict was missed or skipped (as links), and offers **Start practice**.
- Practice `check.step` links land on the step with a **Back to question N**
  chip in the header (this replaces swapping the Next label).

## One-system rules (from the frontend taste kit)

- **One button pair.** Primary is filled (`--signal-control`) and secondary is
  outlined (`--graph-line`). Predict options use the secondary style. Every
  button is 44px high with an 8px radius.
- **One card family** (`.cd-state`, `.exam-card`, `.course-predict`): 1px
  border, 8px radius and 12–18px padding. Cards differ only in border colour.
- **Radius scale:** 5px for inline marks, 8px for cards and buttons, and
  12px for the board. No other values.
- **At most two boxes deep:** board > card. Never nest a card inside a card,
  and drop the extra `.study-diagram` wrapper inside the board.
- **One heading scale:** step title 1.3rem, card header .8rem uppercase,
  body 1.05–1.25rem. No `h2` at 2.12rem on the board.
- **WCAG AA:** all text ≥ 4.5:1 on `#122536`. Every colour state also has a
  shape cue: solid, dashed or ✕.
- **Equal edges:** the keep strip, board, caption and control bar share one
  left and one right edge (the grid column). The caption is not centred
  in a narrower box.
- **Motion:** no fade-in on scroll and no idle motion. Allow only
  arrival settle, `.is-new`, and `.is-pointed`. All three switch off under
  `prefers-reduced-motion`, where `.is-new` becomes a static 2px teal left
  border.
- **Focus ring:** `:focus-visible { outline: 3px solid #ffcc92; outline-offset: 2px; }`
  on every control, including predict options and Steps links.

## 5. Remove or simplify

- **Replay move** button: drop it. Its only action is a 450ms fade. Re-entry
  animation plays on arrival anyway.
- **Full screen** button: replace with `F` and a small icon in the header.
- **Instructor sources** box under the walkthrough: move it to the
  bottom of the Steps panel.
- Captions: two sentences, ≤ 35 words, no `<br>`. Extra analogy goes to an
  optional `more` field rendered as a collapsed `<details>` ("Why?").
- Inline `style=` in lesson.js: replace with `.cd-side`, `.cd-state`,
  `.split`.
- The large step-title `h1` and separate step-tag/progress row: merge into
  the one-line header above.

## Do first (prioritized)

1. Client-side step rendering plus keyboard (`←`, `→`, `Space`, `1`–`4`).
2. Predict gating with `.is-hidden` placeholders, **Show me** skip and
   per-step first/retry/skip storage.
3. Wrong-answer pointer: pulse `[data-why]` or `.is-evidence` on the board.
4. Attention map + one-system rules: ship the six state classes (`.active` aliased to `.is-focus`) and the
   dark-board predict colours.
5. Layout: viewport-height grid, 1.3rem title, sticky control bar, 26rem
   rail at ≥ 1600px.
6. `keep` strip carried across steps.
7. Caption limit (≤ 35 words) and `more` disclosure. Update
   `docs/lesson-brief.md` with the vocabulary and limits.
8. `kind: 'intro' | 'exam' | 'recap'` plus chapter-segmented progress and the
   film-chapter link.

Verify each change at 1280×800 and 1920×1080 in Chrome and WebKit on
05-bottom-up steps 3, 15–18 and 24 (the widest tables), with reduced motion
on and off.
