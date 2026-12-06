# Walkthrough v2: visuals and animation

Status: proposal (visual council member), 2026-12-07, unbuilt. Measured in
headless Chromium at 1440×900 on 18 steps of b01 and b02, with film frames
from both `lesson.mp4` files (screenshots stayed in the session scratchpad).
Tokens, meanings and the general motion table are in
[visual-design.md](../ux-v2/visual-design.md). This file adds only the board.

## 1. Diagnosis of the current board

| Measured (1440×900) | Value | Problem |
|---|---|---|
| Caption (the explanation) | 17.3px, 694px wide, at y≈730–780 | The main teaching text is barely above UI size and sits ~450px below the action |
| Step title | 20px / 700 | Smaller than the board tiles: inverted hierarchy |
| Smallest text on the board | **13px** in 15 of 18 steps | Step 27's subject, `ab*\|c`, is the smallest thing on screen (13px amber chip) |
| DFA SVG (b02 step 9) | ≈460×170px inside a 1238×430 stage, labels ≈14px | Fills ~15% of the stage; the film's same DFA fills ~55% of the width |
| Legend strip (b02 9, 26, 33, 42) | 13px mono across the top | Key facts sit in one line, far from the states they name |
| Animated elements on the board | **0 in all 18 steps** | Each step cuts to a static end state |
| Board theme | Follows the system theme | Spec says always `.dark`, like the film |

**Where the eye goes:** the 40px tiles, the amber outline, the green Next
button, and the caption last, if at all.

**What the film has that the board lacks:**
- Build-up in teaching order (`show()` per cue).
- Tokens fly from source to token row (`TransformFromCopy`, 0.6s, arc).
- Three-beat traces: symbol and arrow light, state and count change, calm
  (0.45 + 0.45 + 0.2s, `b02/film.py:walk`).
- One gold `Indicate` pulse (0.6s) and a predict timer bar.
- Caption about 25px at 900px-high equivalent, 1.5× the walkthrough's.
- Meanings beside the diagram (the q0…q3 list), not in a top strip.

## 2. Layout

The stage gets the space, and the text column sits beside it. That column
stays at a fixed position, so the eye moves only between the stage and the
column, never down the page. Annotations that belong to an element are drawn
**on the stage** next to it with a short leader line. The column carries the
sentence about the step.

```
1440×900 (sidebar hidden, player full-bleed)
┌────────────────────────────────────────────────────────────────────────────┐
│ ← Hub   Watch · Walk · Practise   The lexer cuts characters…   [Steps ⌘S] │ 48
├──────────────────────────────────────────────────┬─────────────────────────┤
│ STAGE (always dark) 920 × ~720                    │ RAIL 440 (card)         │
│                                                   │ STEP 12 OF 50 · label   │
│   n e w v a l · = · o l d v a l · + · 1 2         │ The lexer groups        │
│   └──amber────┘                                   │ characters    (h 28)    │
│         ╲  (chip flies down)                      │                         │
│          [id] [assign] [id] [add] [num]           │ It reads left to right  │
│              "4 spaces: read, then dropped" ←ann. │ and groups n e w v a l  │
│                                                   │ into one id token. 22px │
│                                                   │ ┃WHY (teal, collapsed)  │
│                                                   │ ┌ Predict ────────────┐ │
│                                    [↻ Replay  R]  │ │ 1 … 2 … typed field │ │
│                                                   │ └─────────────────────┘ │
├──────────────────────────────────────────────────┴─────────────────────────┤
│ ▮▮▮▮▮▮▮▮▮▮▮▯▯▯▯▯ chapter ticks (as film)      [Back]   [■ Next  →]        │ 56
└────────────────────────────────────────────────────────────────────────────┘

1920×1080: the stage grows, the rail grows a little, and the type steps up one notch
┌────────────────────────────────────────────────────────────────────────────────────┐
│ header 52                                                                          │
├──────────────────────────────────────────────────────────────┬─────────────────────┤
│ STAGE 1300 × ~900  (diagram scales by viewBox, never past    │ RAIL 540            │
│ 1.6× its 1440 size; extra space becomes margin round it)     │ text max 30ch/line  │
├──────────────────────────────────────────────────────────────┴─────────────────────┤
│ progress + Back / Next 60                                                          │
└────────────────────────────────────────────────────────────────────────────────────┘
```

- **Interaction:** the predict widget is in the rail; clicking a state,
  cell or chip is on the stage (same 1–4 keys). A wrong answer pulses the
  deciding element on the stage.
- **Progress:** film-style chapter ticks in the bottom strip, "12 / 50" and
  the chapter in the header. Next is the only filled button.
- The **keep strip** becomes a legend beside the diagram.

## 3. Type scale (walkthrough only)

| Role | 1440 | 1920 | Face / weight | Notes |
|---|---|---|---|---|
| Step heading (rail) | 28px / 1.2 | 32px | Inter 650, −0.015em | Max 3 lines |
| **Explanation** (rail) | **22px / 1.5** | **24px** | Inter 400; key term in ink 600 with a meaning mark | 26–30ch line. One or two sentences |
| Why / predict text | 18px / 1.5 | 20px | Inter 400 | |
| On-stage annotation | 18px / 1.3 | 20px | Inter 550, `muted-foreground` or meaning colour | Never below 16px |
| Symbol: tape cell, chip, state label | 32px | 40px | JetBrains Mono 600 | Cells at least 56px square |
| Symbol: table cell, set, production | 22px | 24px | JetBrains Mono 500 | Parse tables and subset tables |
| Label (STEP 12 · PREDICT) | 13px caps, +0.06em | 14px | Inter 600 | Chrome only, never content |

**The rule:** the object a step teaches is never smaller than 22px. On step
27, `ab*|c` becomes the largest thing on the stage, at 40px.

## 4. Animation grammar

Each step is a **scene** (elements with stable ids) plus ordered **beats**,
played on Next in the film's `cue()` order. Back and jumps render the end
state at once. Next mid-sequence completes it; a second press advances. R
replays. Animation never blocks input.

| Verb | What happens | Duration | Easing |
|---|---|---|---|
| **build** | Elements enter in teaching order: opacity 0→1 plus an 8px rise, staggered 90ms. A diagram builds nodes first, then edges, then labels | 280ms each | `[.2,.8,.2,1]` (ease-out) |
| **carry** (transform) | A copy of the source group travels to its target slot along a shallow arc (`layoutId`), and the target's label fades in at landing. The source keeps its place and dims to 0.55 | 520ms | `[.4,0,.2,1]` |
| **trace** | ① the input cell and the arrow labelled with its symbol light amber; the arrow is drawn on (`pathLength` 0→1) · ② the teal state fill moves to the next state, and the "read k/n" counter steps · ③ the arrow calms and the cell greys out as used | 300 + 300 + 150ms | ease-in-out, then ease-out |
| **compare** | The stage splits into two lanes: the left lane plays the match and the right lane plays the near miss. The lanes play **sequentially**, never at once. The deciding element in the miss gets the rose outline and an on-stage annotation | per lane as trace | — |
| **pulse** | Two outline pulses (scale 1→1.04) on one element, in amber, or rose for a trap | 2 × 400ms | ease-in-out |
| **draw-on** | Arrows, leader lines and brackets use `pathLength` 0→1. The annotation text fades in after the line lands | 350ms + 200ms | ease-out |
| **morph** (continuity) | An element whose id exists in the old and new step keeps its place. It moves and resizes (`layout`) rather than cutting. New ids build. Removed ids fade out over 180ms *before* the movers start | 360ms | `[.2,.8,.2,1]` |

A step's sequence should take 1.5–4s, about the time it takes to read the
explanation sentence.

**Colour:** amber = look now (one per beat); teal fill = active state (film
convention); rose = deciding element of a near miss; blue only on exam cards.

**Reduced motion** (`MotionConfig reducedMotion="user"` plus the CSS media
query): transforms and layout animations are off, and opacity stays.
- **build** becomes a 150ms fade.
- **carry** becomes the target fading in while the source dims.
- **trace** keeps its three beats, but each is an instant colour change,
  140ms apart, so the order survives.
- **pulse** becomes a static dashed outline.
- **draw-on** shows the line at once.

**Never animates:** rail text, tape characters (only fills change),
count-ups, loops or idle motion, hover scale, whole-stage zoom or pan, page
transitions.

## 5. Tech for React (`web/`)

| Need | Choice | Version (`npm view`, 2026-12-07) | Notes |
|---|---|---|---|
| Animation | **Motion** (`motion/react`) | `motion` 15.0.1, a wrapper over `framer-motion` 15.0.1; peer React ^18 or ^19 | `layout` and `layoutId` give morph and carry. `pathLength` gives draw-on. `useAnimate` sequences the beats. Use `m` + `LazyMotion` (domAnimation features) |
| Diagrams | **SVG with hand coordinates** in the lesson data | — | The films already hold the coordinates for every b01/b02 machine. Hand layout keeps loops and back-edges where the instructor draws them |
| Auto layout (parse trees, generated automata only) | `@dagrejs/dagre`, lazy-loaded | 3.1.4 (1.4MB unpacked) | Load per-step only when a scene has no coordinates. elkjs 0.12.2 is 8.2MB unpacked; keep it for later, in a worker, if dagre's edge routing fails |
| Notation | **None** (Unicode in mono, `<sub>`) | KaTeX 0.19.1 rejected | Nothing in the lessons needs TeX layout. KaTeX would add CSS and font files for ε, →, ∅, which JetBrains Mono already renders |
| GSAP | Not used | 3.15.1 | Motion covers the grammar inside React state. GSAP would add a second timeline model |

**Bundle and performance**
- Motion's docs: `motion` ≈33kb, `m` + `LazyMotion` ≈5kb, `useAnimate` mini 3.3kb.
- Animate only `transform`, `opacity` and SVG stroke; Motion runs layout via
  `transform`, and Comeau flags `height`/`width`/`left` as layout-costly.
- At most about 80 animated nodes per scene; big subset tables animate row by row.
- `layout="position"` on text chips (no stretch); one `LayoutGroup` round
  stage and legend.
- Data change: steps gain `scene` + `beats` beside today's HTML `board`;
  steps without a scene fall back to the static board, so the port is gradual.

## 6. Three example beats

**A. b01 step 12, "The lexer groups characters into tokens" (carry)**

| t (ms) | On screen / motion |
|---|---|
| 0 | The 20-cell tape from step 11 is already there (morph keeps it; 56px cells, 32px mono). The rail heading and sentence crossfade in (220ms) |
| 200 | An amber outline draws round `n e w v a l` (draw-on, 350ms) |
| 600 | A copy of the six cells arcs down 120px and condenses into an `id` chip (carry, 520ms). The source cells dim to 0.55 |
| 1150 | The outline slides to `=` (morph, 300ms), then `assign` is carried (520ms). The same pattern runs for `oldval`→`id`, `+`→`add` and `12`→`num` at 350ms per token (the film's faster `rest()`) |
| 3300 | The four space cells fade to 0.25, and the annotation "4 spaces: recognised, then dropped" draws on with a leader line to them |
| 3800 | Rest state. Replay is available |

**B. b01 steps 27→28, precedence, then `ab*` vs `(ab)*` (morph + compare)**

| t (ms) | On screen / motion |
|---|---|
| 0 | `a b * \| c` builds at 40px mono, centred on the stage. The precedence ladder `1 * · 2 concat · 3 \|` sits at the stage's left, at 22px |
| 400 | Ladder rung 1 pulses amber. A bracket draws under `b*` only (350ms), labelled "star grabs b" |
| 1100 | Rung 2 pulses. A wider bracket draws under `ab*` |
| 1700 | Rung 3 pulses. The outer bracket spans `ab*` and `c`. The rail predict asks for the brackets (the text holds still) |
| step 28, 0 | `ab*` keeps its id and morphs into the left lane. A new `(ab)*` builds into the right lane. The input `a b a b` appears under both lanes |
| +500 | Left lane: a cursor walks `a` ✓, `b` ✓, then `a` gets a rose outline with the annotation "second a: ab* allows one a" (pulse ×2) |
| +2100 | Right lane: the same walk, then all four cells turn teal with "abab = (ab)(ab)" |
| +3200 | Rest state. The predict ("Does ab* match abab?") is enabled |

**C. b02 steps 10→11, trace `aabb`, then the near miss `abba` (trace + compare)**

| t (ms) | On screen / motion |
|---|---|
| 0 | The abb DFA from step 9 morphs to the left 60% of the stage. Its four nodes are 64px, with 32px labels. The q0–q3 meaning list builds at its right (22px mono). The tape `a a b b` builds below with "read 0/4"; q0 is filled teal |
| 300 | Trace symbol 1: `a` and q0→q1 light amber (300ms); the teal fill moves to q1 and the count reads 1/4 (300ms); everything calms (150ms) |
| 1100 | Trace symbol 2: the q1 self-loop is drawn on in amber. The fill stays on q1, and the annotation "loop still reads" draws on. The count reads 2/4 |
| 1900 | The sequence stops: the predict asks "q1, next b → ?". When the learner types `q2` correctly, symbol 3 traces. A wrong answer pulses the q1 –b→ arrow amber twice |
| step 11, 0 | The DFA keeps its id, and the tape morphs to `a b b a` with "read 0/4" |
| +300 | Three fast traces (250ms per phase) reach q3. The double ring takes the teal fill, and a rose annotation draws on beside it: "not finished: 1 symbol left" |
| +1400 | The last `a`: q3 –a→ q1. The final state q1 gets a rose outline, and "after the last symbol: q1 → reject" draws on |

## Sources read

- [Motion layout animations](https://motion.dev/docs/react-layout-animations): `layout`, `layoutId` crossfade, `LayoutGroup`, transform-based, `layout="position"`.
- [Motion accessibility](https://motion.dev/docs/react-accessibility): `reducedMotion="user"` drops transform/layout, keeps opacity; `useReducedMotion`.
- [Motion SVG](https://motion.dev/docs/react-svg-animation): `pathLength`, `pathOffset`, centre-origin SVG transforms.
- [Motion bundle size](https://motion.dev/docs/react-reduce-bundle-size): ≈33kb / ≈5kb / 3.3kb.
- [Josh Comeau, CSS transitions](https://www.joshwcomeau.com/animation/css-transitions/): ease-out to enter, transform/opacity over layout properties, reduced motion off.
- [3Blue1Brown FAQ](https://www.3blue1brown.com/faq) (via a fetch summary): Manim is for individual clips; "Every movement on the screen should be deliberate, with an identifiable purpose."
- [Ciechanowski, Gears](https://ciechanow.ski/gears/): figures follow the sentence that introduces them; slider-driven, play/pause, page-wide pause.
- [Brilliant, how it teaches math](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/): concrete diagrams and manipulable objects, "begins with the simplest useful case".
- [GSAP matchMedia](https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/): reduced-motion guidance (GSAP not adopted).
