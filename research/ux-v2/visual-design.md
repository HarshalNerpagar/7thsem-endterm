# UX v2: visual design

Status: proposal, 2026-12-06, unbuilt. Contrast and font coverage were measured
by script. v1 rules from [unified-spec.md](../ux-council/unified-spec.md) carry
over: four meanings, radii 4/8/12/999, one amber item per step, `strong` in ink,
boards two boxes deep.

## 1. Direction

A quiet study desk. The interface chrome is grey and the text is ink, with
generous margins, so colour appears only where it means something: amber
(look here now), blue (exam), rose (trap) and teal (reason/correct). Every
screen has a single filled button for the next action, and the learner's
progress shows as calm counts and a heat strip. There are no mascots,
streaks or confetti.

| Reference (what I looked at) | What we borrow |
|---|---|
| Linear, ["How we redesigned the Linear UI"](https://linear.app/now/how-we-redesigned-the-linear-ui) | Neutral chrome with limited blue. Fewer variables from a base, an accent and a contrast. Aligned, dense sidebar rows. Inter Display for headings and Inter for text. The aim is to "reduce visual noise". |
| Radix Colors, [scale](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale) and [composition](https://www.radix-ui.com/colors/docs/palette-composition/composing-a-palette) docs, npm `@radix-ui/colors@3.0.0` | Every value below is a Radix step or a darkened step: 2 for callout fills, 3 for marks, 7 for borders and 11 for labels. Grey is `slate`. Amber, blue, ruby and teal are the semantic hues the docs suggest. |
| shadcn/ui [theming](https://ui.shadcn.com/docs/theming) and [sidebar blocks](https://ui.shadcn.com/blocks/sidebar) | The variable names and `@theme inline` mapping. The shell uses **sidebar-08 (inset)**: the sidebar sits on the page background and the content sits on a raised card. sidebar-07 shows how to collapse the sidebar to icons. |
| Readwise Reader appearance settings (FAQ at docs.readwise.io/reader/docs/faqs/appearance, read through a search summary) | A reading view with adjustable line width and spacing. Reader's default line spacing is 1.4. We fix our own values instead of adding a settings panel. |
| Brilliant [homepage](https://brilliant.org/) (text and image labels only) | The lesson is one interactive canvas with a guiding question beside it. This maps to our board plus the predict widget. |

## 2. Tokens (Tailwind v4 + shadcn, `app/globals.css`)

The tokens use hex values so the contrast numbers can be checked. Tailwind
v4 accepts hex in these variables.

```css
@import "tailwindcss";
@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.5rem;                 /* 8px card; sm=4, lg=12, full=999 */
  --background: #f9f9fb;  --foreground: #1c2024;      /* slate-2 / slate-12 */
  --card: #ffffff;        --card-foreground: #1c2024;
  --popover: #ffffff;     --popover-foreground: #1c2024;
  --primary: #1c2024;     --primary-foreground: #fcfcfd;   /* ink button, not a hue */
  --secondary: #f0f0f3;   --secondary-foreground: #1c2024;
  --muted: #f0f0f3;       --muted-foreground: #60646c;     /* slate-3 / slate-11 */
  --accent: #e8e8ec;      --accent-foreground: #1c2024;    /* hover row, slate-4 */
  --destructive: #b81e45;
  --border: #d9d9e0;      --input: #cdced6;  --ring: #8b8d98;
  --sidebar: #f9f9fb; --sidebar-foreground: #1c2024; --sidebar-primary: #1c2024;
  --sidebar-primary-foreground: #fcfcfd; --sidebar-accent: #e8e8ec;
  --sidebar-accent-foreground: #1c2024; --sidebar-border: #d9d9e0; --sidebar-ring: #8b8d98;
  /* meanings: fg (labels, marks), bg (callout fill), mark (inline fill), border */
  --focus: #965800;  --focus-bg: #fefbe9; --focus-mark: #fff7c2; --focus-border: #e2a336;
  --exam: #0b63b3;   --exam-bg: #f4faff;  --exam-mark: #e6f4fe;  --exam-border: #8ec8f6;
  --trap: #b81e45;   --trap-bg: #fff7f8;  --trap-mark: #feeaed;  --trap-border: #efacb8;
  --reason: #00705f; --reason-bg: #f3fbf9; --reason-mark: #e0f8f3; --reason-border: #83cdc1;
  /* charts / heat strip: mastered, read, in progress, weak, not started */
  --chart-1: #0b8a7a; --chart-2: #0588f0; --chart-3: #c27a00; --chart-4: #dc3b5d; --chart-5: #8b8d98;
}
.dark {
  --background: #111113;  --foreground: #edeef0;      /* slate-1 / slate-12 */
  --card: #18191b;        --card-foreground: #edeef0;
  --popover: #18191b;     --popover-foreground: #edeef0;
  --primary: #edeef0;     --primary-foreground: #18191b;
  --secondary: #212225;   --secondary-foreground: #edeef0;
  --muted: #212225;       --muted-foreground: #b0b4ba;
  --accent: #272a2d;      --accent-foreground: #edeef0;
  --destructive: #ff949d;
  --border: #363a3f;      --input: #43484e;  --ring: #696e77;
  --sidebar: #111113; --sidebar-foreground: #edeef0; --sidebar-primary: #edeef0;
  --sidebar-primary-foreground: #18191b; --sidebar-accent: #272a2d;
  --sidebar-accent-foreground: #edeef0; --sidebar-border: #363a3f; --sidebar-ring: #696e77;
  --focus: #ffd27a;  --focus-bg: #1d180f; --focus-mark: #302008; --focus-border: #8f6424;
  --exam: #70b8ff;   --exam-bg: #111927;  --exam-mark: #0d2847;  --exam-border: #205d9e;
  --trap: #ff949d;   --trap-bg: #1e1517;  --trap-mark: #3a141e;  --trap-border: #883447;
  --reason: #7ee0c8; --reason-bg: #111c1b; --reason-mark: #0d2d2a; --reason-border: #1c6961;
  --chart-1: #12a594; --chart-2: #0090ff; --chart-3: #ffc53d; --chart-4: #e54666; --chart-5: #696e77;
}
@theme inline {
  --color-background: var(--background); --color-foreground: var(--foreground);
  --color-card: var(--card); --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover); --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary); --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary); --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted); --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent); --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive); --color-border: var(--border);
  --color-input: var(--input); --color-ring: var(--ring);
  --color-sidebar: var(--sidebar); /* …remaining sidebar-* the same way */
  --color-focus: var(--focus); --color-focus-bg: var(--focus-bg);
  --color-focus-mark: var(--focus-mark); --color-focus-border: var(--focus-border);
  /* …exam, trap, reason the same way → bg-exam-bg, text-trap, border-reason-border */
  --color-chart-1: var(--chart-1); /* …chart-5 */
  --radius-sm: 4px; --radius-md: 8px; --radius-lg: 12px;
  --font-sans: var(--font-inter), var(--font-jetbrains), ui-sans-serif, system-ui;
  --font-mono: var(--font-jetbrains), ui-monospace, monospace;
}
```

The **walkthrough board always wears `.dark`** on its wrapper, which keeps
v1's always-dark board without a second token set. Theme follows the system
(`next-themes`), with a toggle in the sidebar footer.

**Measured contrast (WCAG 2.x, by script):**

| Pair | Light | Dark |
|---|---|---|
| foreground / background, card | 15.6, 16.4 | 16.3, 15.2 |
| muted-foreground / background, muted | 5.7, 5.2 | 9.1, 7.6 |
| primary-foreground / primary (button) | 16.0 | 15.2 |
| focus fg / its bg, mark, card | 5.5, 5.2, 5.7 | 12.4, 11.0, 12.4 |
| exam fg / bg, mark, card | 5.8, 5.4, 6.1 | 8.4, 7.1, 8.4 |
| trap fg / bg, mark, card | 6.0, 5.5, 6.3 | 8.5, 7.7, 8.4 |
| reason fg / bg, mark, card | 5.7, 5.4, 6.0 | 11.1, 9.4, 11.2 |
| body ink on any mark fill | 14.2 or more | 12.7 or more |
| ring / background (non-text, need 3:1) | 3.1 | 3.7 |
| chart-1…5 / card (need 3:1) | 4.3, 3.6, 3.5, 4.4, 3.3 | 5.7, 5.4, 11.2, 4.5, 3.4 |

Two Radix step-11 colours fail AA on their own tints in light mode: amber-11
`#ab6400` (4.25 on amber-3) and blue-11 `#0d74ce` (4.25 on blue-3). Teal-11
`#008573` also fails at 4.34 on teal-2. The light focus, exam and reason
colours above are therefore darkened versions. The `*-border` colours are
decorative, so 3:1 does not apply: every coloured box also carries a text
label. The focus ring uses `--ring` at 2px with a 2px offset, which keeps
v1's "ring is not a meaning" rule.

## 3. Typography

- **Inter Variable** is used for UI and reading, and **JetBrains Mono** for
  code, grammar productions, traces and table cells. Both are free under the
  SIL Open Font License (OFL). Load them with `next/font/local` from the
  full upstream files (`inter-ui` and `jetbrains-mono` on npm), not from
  `next/font/google` subsets. I checked all 45 non-ASCII characters used in
  the subject notes:
  - The Google/Fontsource subsets of both fonts drop `→` (2,583 uses), `∅`
    and `⇒`.
  - Full Inter has `→ ε ⇒ ∅ α β δ Σ ≠`. It lacks `⊢ ∪ ∈ ⊔ ⊂ ⟨ ⟩ ─ │`.
  - Full JetBrains Mono covers those too. It lacks only `ⁿ ᵢ ⟲`, which fall
    back to the system font.
  - The font stack therefore puts JetBrains Mono second, so the missing set
    symbols fall back per glyph.
- **Geist rejected:** Geist 1.9.2 has no Greek, so all 485 `ε` would fall back.
- **Type scale** (rem, 16px root): label .75 (uppercase, +.06em, 600) ·
  small .875 · UI 1 · reading body **1.125 / line height 1.7** · h3 1.25 ·
  h2 1.5 · h1 2 (−.02em, 650). Set `font-feature-settings: "cv11", "ss01"` on
  Inter for a single-storey a and an open digit set. Add `tabular-nums` on
  counts and tables.
- **Reading measure:** 68ch, about 44rem, matching v1. The column stays at
  that width even on 1920px screens. The extra width goes to margins and the
  table of contents (TOC), never to longer lines.
- **Code and `pre`:** mono at .9em, `bg-muted`, 1px border, radius 8, and
  12px/16px padding. Inline code gets a `muted` fill with 4px radius and
  .1em/.35em padding.
- **Notation:** wrap productions and symbols in `<span class="sym">`
  (mono, `tracking-normal`). Draw `→` and `⇒` with .15em space on each side,
  and render ε, ∅ and $ as written, never as images.
  - **FIRST/FOLLOW sets:** `{ a, ε }` in mono.
  - **Subscripts:** `<sub>`, not Unicode subscript characters, where the
    authors can choose.
- **Tables:** row rules only, zebra rows on `muted/50` and a sticky first
  column when the table scrolls. The header is a label-style row. Mono cells
  are used for parse tables. An ACTION/GOTO split gets a 2px `border`
  column rule.

## 4. Layouts

**Shell.** Use the inset sidebar (sidebar-08 pattern) on both screens:
the 15rem sidebar sits on the `background`, and the content is a `card`
surface with 12px radius and an 8px margin. At 1440 the sidebar is
expanded. The learner can collapse it to icons with ⌘B, and the lesson
player auto-collapses it. The top bar inside the card holds the breadcrumb,
a ⌘K search pill and the exam countdown.

```
1440×900                                               1920×1080: same, the extra width becomes margin
┌────────────┬───────────────────────────────────────────────────────────┐
│ ◧ Study    │ Compiler Design › Dashboard        [⌘K Search]   2 days  │
│ ▾ Compiler │ ┌───────────────────────────────────────────────────────┐ │
│   Dashboard│ │ DO THIS NOW · amber label                             │ │
│   Best ord.│ │ DFA and NFA                                    ▓▓▓░░ │ │
│   Notes    │ │ Contest 1 Q2: NFA → DFA, language, regex (6 marks)   │ │
│   Revise   │ │ [■ Open walkthrough]  Read notes     12/137 · 4 prac. │ │
│   Papers   │ └───────────────────────────────────────────────────────┘ │
│   Practice │ ┌ Weak topics (rose dot) ───┐ ┌ Coverage ──────────────┐ │
│   Lab      │ │ SLR conflicts  40% · sure │ │ heat strip per block   │ │
│ + Subject  │ │ FOLLOW sets    55%        │ │ 01 ▓▓▓▓░░░░  02 ▓▓░░…  │ │
│            │ └───────────────────────────┘ └────────────────────────┘ │
│            │ Syllabus blocks                                          │
│            │ 01 Foundations  CORE   ▓▓▓▓░░░░░   Notes Practise ⋯ │
│ ◐ Theme    │ 02 DFA and NFA  HIGH   ▓▓░░░░░░░   Notes Practise ⋯ │
└────────────┴───────────────────────────────────────────────────────────┘
```

**Dashboard.** Content width is max 72rem, laid out as 12 columns.
1. "Do this now" is full width. It has an amber label, no coloured bar and
   one ink button.
2. Weak topics (7 columns) and coverage (5 columns) sit side by side.
3. The block list is a dense table. Each row shows one priority badge, the
   heat strip and two ghost actions; legacy links move into a `⋯`
   DropdownMenu.
4. The revision tiers sit below the block list.
At 1920, the content stays at 72rem and centred.

**Notes reader.** The layout is three columns: chapter list, prose and TOC.

```
┌──────────┬─────────────────────────────────────────────────────────────┐
│ sidebar  │ Notes › 06 Bottom-up ▾            Full · 1-day · 2-h · 30m │
│ (icons   │        ┌────────── 44rem ──────────┐   On this page        │
│  at 1440)│        │ Bottom-up parsing          │   Exam recipe ↓        │
│          │        │ Asked before: Mid-Sem Q3   │   Big picture          │
│          │        │ ┃MEANING (amber label)     │  ▸Closure  ← current   │
│          │        │ ┃plain sentence…           │   GOTO                 │
│          │        │ body 18/1.7 …              │   SLR table            │
│          │        │ ┃EXAM TIP (blue)           │                        │
│          │        │ [Practise this topic]      │   [Mark chapter read]  │
└──────────┴─────────────────────────────────────────────────────────────┘
```

At 1440 the sidebar collapses to icons, so the 44rem prose and a 14rem TOC
fit with 3.5rem gaps. At 1920 the sidebar stays expanded. The depth tabs
(Full, 1-day, 2-hour, 30-minute) are a segmented `Tabs` control.

**Lesson player.** It is full-bleed, with the sidebar hidden and a
single-column board, as in v1.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ← Hub  Watch · Walk through · Practise   Ch 3 Closure   18/45   Steps ⌘ │
│ ┌──────────────────────── board (always dark) ─ max 80rem ───────────┐  │
│ │  I0: S'→·S   S→·CC  [C→·cC] ← amber mark      GOTO(I0,C) ...        │  │
│ │                                                                     │  │
│ └─────────────────────────────────────────────────────────────────────┘  │
│ Step title (h3)                                                          │
│ Caption 1.15rem, max 62ch: the dashed-teal fact, then the move.          │
│ ┌ Predict ─────────────────────────────────┐                             │
│ │ 1 s4   2 r2   3 acc   4 blank   Show me │                             │
│ └──────────────────────────────────────────┘                             │
│ ────────────────────────────────────────── [Back]  [■ Answer to continue]│
└──────────────────────────────────────────────────────────────────────────┘
```

At 1920×1080 the board grows to 80rem and the caption stays 62ch,
left-aligned to the board edge. **Watch** is a 16:9 video at max 72rem,
with a chapter list (ScrollArea) to its right at 1920 and below it at
1440. **Practise** uses the quiz layout.

**Practice and quiz.** The quiz column is max 44rem and centred.

```
         Practice › Block 06            Question 3 of 10       [Stop]
         ━━━━━━━━━━━━░░░░░░░░░░░░░ (Progress, ink)
         SLR · Closure · Produce
         Prompt text 1.125rem …
         ┌ A  option ─────────────────────────────┐  ← selected: ink 2px
         ┌ B  option ─────────────────────────────┐  ← wrong: trap mark + why
         [■ Check · I'm sure]  [Check · guessing]  Show answer
         ┃WHY (teal) explanation · "Review step 14 →"
```

Results: three stat cards (Recognise, Produce, Explain), each split into
unaided / retried / skipped, then review links.

**Best order** is a vertical stepper at max 52rem. Each item shows a
number disc (ink when done, with ✓), the title, a "why" line and a muted
"needs" line, plus the actions at the right. The "Next up" item gets an
amber label and the only filled button on the page. The other items are
plain rows with no card around them.

**Command palette (⌘K).** It is a `CommandDialog` 40rem wide, opening
20vh from the top, with these groups:
- Jump to: Dashboard, Notes and the other screens.
- Chapters, then topics (`###`), searched by fuzzy match.
- Lessons, with "Resume step 18".
- Practise: "Weak topics", "Block 06".
- Actions: toggle theme, mark read.
Each row shows a right-aligned muted hint, such as "Notes · 06".

```
┌ ⌘K ───────────────────────────────────────┐
│ ⌕ closure                                  │
│ TOPICS                                     │
│ ▸ Closure operation        Notes · 06      │
│   Closure in LR(0) items   Lesson · step 9 │
│ PRACTISE                                   │
│   Closure (1 question)     Quiz            │
└────────────────────────────────────────────┘
```

## 5. Components

| Need | shadcn | Notes |
|---|---|---|
| App shell, subject switcher | `Sidebar` (inset, collapsible="icon"), `DropdownMenu` | The subject switcher sits in the SidebarHeader. "+ Add subject" is the last item. |
| Search and jump | `Command` / `CommandDialog` | Opens with ⌘K and `/` |
| Do-this-now, stat cards | `Card` | One elevation only: `card` sits on `background`, with a 1px border and no shadow in dark mode. Light mode uses `shadow-xs`. |
| Depth and stage switch | `Tabs` | |
| Quiz progress, chapter read | `Progress` | Ink fill, not a hue |
| Priority tags (CORE/HIGH) | `Badge` variant `outline` | Neutral. Priority is not one of the four meanings. |
| Sources, "Why?", revision tiers | `Accordion` / `Collapsible` | |
| Steps outline (player) | `Sheet` from the right | |
| Heat strip legend, keyboard hints | `Tooltip`, `Kbd` | |
| Block table | `Table` | |
| Chapter picker | `Select` | |
| Scroll areas (TOC, chapter list) | `ScrollArea` | |
| Toasts ("Saved") | `Sonner` | Muted, bottom right, 2s |
| Exam date | `Popover` + `Calendar` | |

**Custom components:**
- **`Callout` (`meaning | exam | trap | aside`):** a 3px left rule in
  `--*-border`, a `--*-bg` fill and a label in `--*` colour. `aside` uses
  `muted`.
- **`Mark` (`focus | evidence | new | done | clash | hidden`):** carries
  the v1 class names.
- **`WalkthroughBoard`:** a dark-scoped surface for the step's HTML, plus
  the optional `keep` strip.
- **`PredictWidget`:** option buttons numbered 1–4 or a typed answer, gated
  Next, "Show me", and a "why" pulse.
- **`HeatStrip`:** a row of 8px squares per topic, each with a tooltip.
- **`StatLine`:** the muted line of counts.
- **`StageHeader`:** the player's one-line header.
- **`OrderStepper`:** the Best order list.

## 6. Motion

| What | Duration | Easing |
|---|---|---|
| Hover/press colour, borders | 120ms | `ease-out` |
| Sheet, Dialog, Command open | 200ms open, 150ms close | `cubic-bezier(.2,.8,.2,1)` |
| Step change on the board (crossfade plus a 4px rise) | 220ms | `cubic-bezier(.2,.8,.2,1)` |
| `.is-new` fill fading out | 1600ms | `ease-out` (v1) |
| Wrong-answer "why" pulse: 2 outline pulses on the evidence | 2 × 400ms | `ease-in-out` |
| Progress bar and heat-square fill | 300ms | `ease-out` |
| Sidebar collapse | 200ms | `ease-out` |

**Reduced motion:** no transforms, pulses or transitions. `.is-new` becomes
a static 2px `--reason` left border; the pulse becomes a static dashed outline.

**Do not animate:**
- page or route transitions
- scroll-linked effects
- number count-ups
- text while it is being read
- caption typewriter effects
- skeleton shimmer on local data
- confetti or celebration bursts
- anything looping
- hover lift or scale on cards

## 7. What to avoid

- Gradient backgrounds, gradient text and glowing blobs. Everything is a
  flat fill.
- Violet, indigo and purple accents. Also any fifth hue: there are four
  meanings plus neutral.
- Glassmorphism. `backdrop-blur` only on the ⌘K scrim, 4px max.
- Coloured primary buttons. A teal button would read as "correct".
- Coloured left bars on cards. Today's do-this-now bar becomes a label.
- More than one filled button per view, and button walls (today's 3–5
  outline buttons per row).
- Emoji, mascots, streak flames, XP and badges for gamification.
- Drop shadows in dark mode. Radii outside 4/8/12/999.
- Centred body text. Lines longer than 68ch at 1920.
- Light-weight (300) text or muted grey below 4.5:1.
- Fonts from Google subsets: they silently drop `→`, `∅` and `⇒`.
- Decorative icons. Lucide only in the sidebar, Command rows and icon buttons.
