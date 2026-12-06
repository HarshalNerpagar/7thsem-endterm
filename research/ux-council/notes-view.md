# Notes view redesign (UX council: notes reader)

Status: proposal, not implemented. Scope: `renderNotes` in `assets/hub.js`, the
`.reader`/`.prose` rules in `assets/hub.css`, and an HTML post-processing pass
in `tools/build_notes.py`. No Markdown chapter needs hand edits.

Problems seen in the screenshot: no teaching appears on the first screen.
A 26-link rail sits beside the text. Analogies, mnemonics and sources all use
one teal box. Definitions, exam tips and traps render as plain paragraphs.

## 0. Attention map (top criterion: where to look, what to ignore)

On any notes screen the eye should land in this order:

1. **The topic heading (`h3`) and its MEANING gist.** This is the bold first
   sentence of the `def` callout and the largest, darkest text in view.
   (`h2` only marks a section boundary and is less frequent.)
2. **Colored callout labels:** EXAM TIP, TRAP, ANALOGY. These are the only
   colored text on the page, so they are visible while scanning.
3. **Body text with bold key terms, tables and trace blocks.** This is the
   reading layer.

**Demoted** (muted color, smaller size, the eye passes over it): citations
(`.cite`), the crumb/chapter switcher, the rail's non-current topics, the
topic-mark buttons until hover/focus, and the progress bar.
**Hidden by default:** sources and exam-weight evidence (end `details`),
practice answers (existing `details`), and the other sections' topics in the rail.
**Removed:** the 10-block list, the Print button, and the duplicated "Mark as read".

Blur test: at 8px blur only the `h3`, the gist and the labels should stand out.

## One-system rules (adopted from the taste kit)

- **Buttons:** one pair only, `.btn` (filled, primary) and `.btn.ghost`.
  Topic marks are `.btn.ghost` at a small size, not a third style.
- **Boxes:** one family. Callouts, `details` and table wrappers share an
  8px radius, a 1px `--line` border (callouts use a 3px left rule instead)
  and 12px 16px padding. **At most two boxes deep.** The build must not put a
  callout inside a `details` that is inside a callout. Inside `details`
  answers, show callouts as label + text only, without a box
  (`details .callout { background:none; padding-left:0; border:0 }`).
- **Radius scale:** 4px (inline `code`, chips), 8px (all boxes) and 999px
  (dots, progress bar). Nothing else. This replaces today's 9/10/11/14px.
- **Links:** one look. Body links use `--read-ink` with a 1px underline at
  `text-underline-offset: 3px` and a 2px underline on hover. Rail links have
  no underline but show the same hover underline.
- **Headings:** one scale, h1 2rem, h2 1.6rem, h3 1.25rem, body 1.125rem
  and small .82rem. Do not use other sizes in the reader.
- **Contrast:** all text is WCAG AA or better. The table in §1 and §2 shows
  every pair at 5.8 : 1 or more.
- **Edges:** the reader grid (column + gap + rail) is centered as one unit,
  so the left and right margins are equal. Breakout elements (`.wide`) extend
  symmetrically.
- **Motion:** no fade-in or reveal on scroll. The only motion is the existing
  1.6s `.flash` on anchor jump. Respect `prefers-reduced-motion`.
- **Focus:** `:focus-visible { outline: 2px solid #8cc8ff (dark) / #1d5d99 (light); outline-offset: 2px; border-radius: 4px }`
  on every link, button, `summary` and `select`.

## 1. Layout and chrome

| Element | Change |
|---|---|
| Sources + exam weight blockquote | Move it to the end of the chapter as `<details class="sources"><summary>Where this comes from</summary>…</details>`. In the build, take the preamble blockquote whose text starts with `Sources:` out of the page flow. |
| Block list (10 chapters) | Remove it from the rail. Turn the crumb into a chapter switcher: `<select class="chapter-pick">` showing "01 · Compiler and regex foundations ▾". Prev/next stays in the pager. |
| Section TOC | Keep it as a narrow **right-hand** rail, `.page-rail`, 14rem wide and sticky. List only the `##` sections. Show the `###` topics only under the section in view. Each topic gets a status dot (§4). Hide the rail below a 1100px window width. |
| Header buttons | Remove Print from the header and keep `@media print`. "Mark as read" moves to the pager, which already has "Mark read and continue". "Practise this block" becomes a small link in the rail. |
| Title | `h1` 2rem / line-height 1.15 / weight 720, with letter-spacing −.02em. The `01 ·` becomes a muted `.chapter-num` label above it. |
| Read progress | A 3px bar fixed under the site header, `.read-progress > i`, with its width set from scroll position. Use the accent fill and no text. |

**Reading column:** `.prose { max-width: 44rem }`, which is about 72 characters at 18px.
Tables, `pre` and callouts may break out to `min(58rem, 100%)` through
`.prose .wide`. The grid becomes `minmax(0,44rem) 14rem` with a 56px gap,
centered.

**Type scale (18px base, Atkinson Hyperlegible Next, already loaded):**
body 1.125rem/1.7; `h2` 1.6rem/1.25 at weight 720, with 3.5rem space above and no
border rule; `h3` 1.25rem/1.3 at weight 700 in `--ink`, not accent; tables
.95rem/1.45; `pre` .95rem/1.5; callout label .78rem uppercase with .06em
tracking and weight 760. Paragraph spacing 0 0 .9em.

**Theme:** keep the system-following themes and tune both for long reading.

| Token | Dark | Light | Contrast |
|---|---|---|---|
| `--read-bg` | `#141f29` | `#fbfaf7` (warm off-white) | — |
| `--read-ink` | `#e6edf5` | `#1c2b36` | 14.1 : 1 / 13.9 : 1 |
| `--read-muted` | `#a9b8c8` | `#56656f` | 8.3 : 1 / 5.8 : 1 |


## 2. Emphasis system: six callout types, derived automatically

Use one component, `<aside class="callout callout--{type}"><p class="callout-label">…</p>…</aside>`,
with a 3px left rule, an 8px radius, 12px 16px padding and a tinted background.
Body text keeps `--read-ink`. Only the label and the rule carry the type color.
No icons.

| Type | Source pattern (count today) | Label | Dark rule/label · bg | Light label · bg |
|---|---|---|---|---|
| `def` | paragraph starting `**Plain meaning.**` (100), `**Exam definition(s).**`, `**Exam name.**`, `**Exam notation.**` | MEANING / EXAM FORM | `#8cc8ff` · `#162636` (label 8.7 : 1, body 13.0 : 1) | `#1d5d99` · `#eef5fc` (6.2 : 1) |
| `tip` | paragraph or blockquote starting `**Exam tip:**` (15) | EXAM TIP | `#ffc970` · `#272317` (10.3 : 1) | `#8a5300` · `#fdf5e4` (5.8 : 1) |
| `trap` | each `<li>` under `## Traps` (10 sections) | TRAP, on the list as a whole | `#ff9b8a` · `#2b1c1e` (8.0 : 1) | `#a8321f` · `#fdeeeb` (5.9 : 1) |
| `analogy` | blockquote starting `**Analogy…**` (61) | ANALOGY | `#c3b2ff` · `#1d1f33` (8.6 : 1) | `#5b43b5` · `#f3f0fd` (6.4 : 1) |
| `yaad` | blockquote starting `**Yaad rakho:**` (20) | YAAD RAKHO | `#7ddcb6` · `#16281f` (9.4 : 1) | `#17694b` · `#eaf6f0` (6.0 : 1) |
| `recipe` | every list directly under `## Exam recipe` | EXAM RECIPE, as numbered steps with a heavier counter | neutral: `--line` rule, `--paper` bg | same |

**Build rule:** add `decorate(html)` to `build_notes.py` after `render()`. It
uses regexes on the generated HTML, as the `<details>` stash already does:
- `<blockquote>\s*<p><strong>(Analogy[^<]*|Yaad rakho|Exam tip):?</strong>` →
  `aside.callout--…`. Drop the bold lead and put its text in `.callout-label`.
  This preserves "Analogy (instructor's)".
- `<p><strong>(Plain meaning|Exam tip|Exam definitions?|Exam name|Exam notation)[.:]</strong>`
  → wrap that one paragraph in the matching callout.
- For each `<h2 id="traps">…` up to the next `<h2`, add `class="trap-list"` to the `<ul>`.
- For each `<h2 id="exam-recipe">…`, add `class="recipe"` to `<ol>`/`<ul>`.
- For each `<h3>` up to the next `<h3>`/`<h2>`, wrap the content in
  `<section class="topic" id="{slug}" data-topic="{title}">`. §3 and §4 rely on this.

**Do not color:** "Tiny example", "Algorithm", "Driver loop", `Q1.` and
other bold lead-ins. Render them as `strong` lead-ins only. If every paragraph
gets a box, no box stands out.

**Convention for future chapters (in AUTHORING.md):** start a paragraph with
`**Plain meaning.**`, `**Exam tip:**` or `> **Analogy:**`/`> **Yaad rakho:**`
exactly. Add an optional `**In one line:**` paragraph at the top of a topic.

## 3. Scannability

- **One line per topic.** Each `section.topic` begins with its `def` callout.
  In that callout, render the **first sentence** at weight 650 (`.gist`) and
  the rest at normal weight. The build can split on the first `. ` that is not
  inside `code` or `[…]`. A paragraph marked `**In one line:**` takes priority.
  The rail shows this gist as each topic link's `title` tooltip.
- **Key terms.** Show `strong` in body text with weight 700 and color
  `#ffffff` (dark) or `#0d1a24` (light). Do not add a background marker or a
  new hue. Callout labels are the only colored text. Six hues total are already
  the limit.
- **Citations.** Wrap `[Lecture 13 p. 7]` in `<span class="cite">`, at .82em
  in muted color with no wrap. Today the citations are as loud as the content.
  This is one regex in the build: `\[(Lecture|Notebook|Contest|Mid-Sem|Re-Mid)[^\]]*\]`.
- **Tables (1,291 table rows).** Use `th` with `--paper` bg, weight 700, and
  `position: sticky; top: 0` inside a scroll wrapper. Use 1px `--line` row
  rules only and no vertical rules. Show the first column at weight 650. Apply
  `font-variant-numeric: tabular-nums`. Add zebra striping at
  `color-mix(in srgb, var(--read-ink) 3%, transparent)`.
- **Code/trace blocks.** Keep them dark in both themes. In dark mode, add a
  1px `#2c3e4f` border so a block does not merge into the page.
- **Progressive disclosure:** keep the existing Practice `<details>` answers.
  Add **no** new collapsing to Concepts or Worked examples. Hidden worked steps get skipped.

## 4. Cheap study affordances

- **Per-topic status.** Put a header row on each `section.topic` with the
  `h3` and two quiet buttons: `Got it` and `Unsure`, using
  `button.topic-mark[aria-pressed]`. Store them in `st.topicMarks[slug + '#' + id] = 'ok' | 'unsure'`.
  "Unsure" topics join the dashboard weak-topics list. The rail dots show
  ● green for ok, ● amber for unsure and ○ for not marked.
- **Practise this topic.** Link to `#/{subject}/quiz/topic-{block}-{slugify(h3)}`.
  `pickQuestions` already supports `topic-` scopes, and the `###` headings use
  the syllabus topic names. Hide the link when the topic has no questions.
- **Keyboard:** `j`/`k` for the next or previous topic, `n`/`p` for the next or
  previous chapter, `u` to mark the current topic unsure, `g` for got it, and
  `?` for a one-line key hint. Ignore keys while focus is in an input.
- **Resume.** Save the last topic in view for each chapter. Reopening the
  chapter scrolls there and shows a 1.6s `.flash`, which already exists.

## What not to add

Do not add icons or emoji in callouts, gradient headers, a highlighter tool,
a notes or annotation layer, animations on scroll, collapsed concept
sections, font-size controls, a reading-time estimate, more than six callout
hues, or a second sidebar on the left.

## Do first (priority order)

1. Move Sources and exam weight into a closed `details.sources` at the chapter
   end. Shrink `h1` to 2rem. Apply the attention map, the one-system tokens
   (radius, focus ring and link look).
2. Remove the 10-block list from the rail. Use the crumb `select` for chapter
   switching. Move the TOC to a 14rem right rail that shows only the current
   section's topics.
3. Add the `decorate()` build pass with `analogy`, `yaad`, `tip` and `def`
   callouts and the `trap-list`, plus the CSS above.
4. Set the reading column to 44rem at 18px/1.7, with tuned dark and light reading tokens.
5. Mute `.cite` citations and restyle tables (sticky header, row rules, zebra).
6. Add `section.topic` wrappers, the `.gist` first sentence and the
   "Practise this topic" link.
7. Add Got it / Unsure marks feeding the weak topics, plus the 3px read-progress bar.
8. Add `j`/`k`/`n`/`p` keyboard navigation and resume-at-last-topic.

Verify each step in a browser window at 1440×900 and at 2560×1440.
Check that "Big picture" starts above the fold and that the callouts can be
told apart at a glance.
