# Study hub v2 (web/)

Next.js 16 + React 19 + TypeScript + Tailwind 4 + shadcn/ui, exported as a static
site. Plans: `research/ux-v2/architecture.md`, `visual-design.md` and `learning-ux.md`.
The current static site (`index.html`, `lessons/course-topic.html`, `grammar-lab.html`)
remains the primary study surface until v2 reaches parity.

Content is **not** copied into `web/`. Loaders read `../subjects` and `../lessons` at
build time, so edit content where it lives (see `subjects/AUTHORING.md`).

## Run

Needs Node 22.18 or newer (the check script uses Node's built-in TypeScript stripping).

```sh
cd web
npm install
npm run dev        # http://localhost:3000 (predev syncs the media first)
npm run check      # load all content, print counts, fail on broken references
npm run build      # sync media, check, next build -> out/, then check out/
npm run serve      # serve out/ at http://localhost:4173 (or: npx serve out)
npm run lint
npm run typecheck
npm run notes      # regenerate subjects/*/notes/*.js (python3 ../tools/build_notes.py)
```

`out/` uses absolute `/_next/...` paths, so open it through a server, not `file://`.

## What the build does

| Step | Script | What it checks or makes |
|---|---|---|
| `prebuild` | `scripts/sync-media.mjs` | Copies `lessons/<folder>/video/*.{mp4,jpg}` to `public/media/<folder>/` (hard links locally, copies on CI/Vercel, unchanged files skipped). `public/media/` is gitignored. |
| `prebuild` | `scripts/check-content.ts` | Loads every subject, quiz, note, lesson and past paper. Fails if a `?topic=` link has no lesson file, a notes `.md` is newer than its `.js`, a check points past the last step, and so on. |
| `build` | `next build` | `output: 'export'`, `trailingSlash: true`, unoptimized images; `turbopack.root` and `outputFileTracingRoot` are the repo root. |
| `postbuild` | `check-content.ts --out` | Fails if any path in `out/` contains `sources/` or any file in `out/` is byte-identical to a file in `sources/`. |

Expected `npm run check` counts for Compiler Design: 10 blocks, 137 topics, 166
questions, 11 notes (10 chapters and past papers), 5 assessments with 37 questions,
10 block lessons (one per block), and 19 lessons in total (803 steps, 278 checks).

## Walkthrough v2

A lesson switches to the v2 walkthrough when `lessons/<folder>/walk.json` exists (an optional
`walk-data.json` beside it may hold named `machines`, `tables`, `trees` and `grammars`).
`npm run check` and the build validate it and fail with every problem listed. To develop
the renderer against the fixture, build with `WALK_FIXTURE=<topic>` (for example
`WALK_FIXTURE=b02 npm run build`); never set it for a real build.

### Features (for walk.json writers)

Everything below is optional and additive; a file written only against spec §7 still renders
the same. `lib/walk/fixture.walk.json` (concept `engine2`) shows each feature; build with
`WALK_FIXTURE=b02` to see it at `/compiler-design/learn/02-automata/?stage=walk`.

**Stages**

| Stage | Fields | Notes |
|---|---|---|
| `elements` | `items: El[]` | 1000×600 box, (x, y) is an element's centre. Types: `text code chip box slot label char stack`. |
| `automaton` | `ref`, `layout?`, `input?`, `hidden?`, `dimmed?` | `input` draws a tape that `trace` reads. |
| `table` | `ref`, `hidden?`, `dimmed?`, `reason?` | Small tables keep the roomy mono-32 look. Bigger ones auto-size: the font steps down to fit (never below 18), then long cells wrap at spaces; a `\n` in a cell forces a line break. Fits a 5×6 LL(1) table (27 px) and a 12-state SLR table with 9 columns (18 px). `reason` is one line under the table (marks allowed), id `reason`, so `set`/`mark`/`tone` work on it. |
| `tree` | `ref`, `hidden?`, `dimmed?` | |

Table data (`data.tables.<name>`): `cols`, `rows: [{head, cells}]` (the row heads are the row
header column), `corner?` (its header), `split?` (ACTION/GOTO rule), and
`groups?: [{label, span}]`, a header row over the column heads, e.g.
`[{"label":"ACTION","span":6},{"label":"GOTO","span":3}]`. The spans must add up to the
column count, and a rule is drawn between groups. Ids: cells `<head>:<col>`, row heads
`<head>`, column heads `col:<col>`, groups `group:<label>`.

**Element fields:** `id type text x y w? tone? hidden?` and `dimmed?: true`, which starts the
element at 40% opacity (`undim` restores it). A `stack` element is a tray of chips, with the
floor on the left and the top on the right (the instructor's notation). `text` holds the
starting chips separated by spaces (`"$ E"`), with ids `<id>:0`, `<id>:1`, and so on.
The default `w` is 360; give it room for the tallest stack (`npm run check` warns when the
chips outgrow it). Single glyphs such as ✓, ε and ⇒ may be a little wider than the size formula; they are
drawn centred on (x, y) and never clipped, and the box (and so the overlap check) is unchanged.

**Moves** (each reveal's `moves`)

| Move | Shape | What it does |
|---|---|---|
| appear, dim, undim, mark, unmark, hide | `{do, ids}` | As spec §6. On an automaton, `mark` on a state draws a dashed amber ring about 10 px outside the circle (one soft pulse in), so it never reads as an accepting double ring; marks on edges and elements are unchanged. |
| group | `{do:"group", ids, into}` | Characters slide into a chip (elements). |
| fly | `{do:"fly", id, to}` | Moves an element to a slot or element position (elements). |
| trace | `{do:"trace", path}` | Lights ids in order; on an automaton, edges and states. |
| **active** | `{do:"active", ids}` | Automaton only. Sets the whole current set of states, as in an NFA run: every listed state gets the same teal fill as the DFA's active state (a 300 ms fade). The set replaces the previous one; `[]` clears it. It sits alongside `trace` (a reveal may hold both) and does not move the tape. Use it instead of `mark` for live NFA branches: a `mark` ring around a single-ring state reads like an accepting double ring. `npm run check` rejects ids that are not states of the machine, repeats, and other stages. |
| arrow | `{do:"arrow", from, to, label?}` | Draws an arrow. |
| set | `{do:"set", id, text}` | Changes a text, cell or the `reason` line. |
| **copy** | `{do:"copy", id, to, as}` | A duplicate of `id` flies to `to` (a slot/element id or an `[x, y]` point) as new element `as`; the original stays. A filled slot hides its outline. Later moves may name `as`. Elements only. |
| **tone** | `{do:"tone", ids, tone}` | Changes tones mid-scene (`ink look reason trap exam muted`) with a 200 ms colour fade, e.g. a cell turning `trap` on a conflict. Elements (also stack chips and copies), table cells, groups, `reason`, and tree nodes. Not automata. |
| **push** | `{do:"push", stack, text, id?}` | A chip slides onto the right (top) end of a `stack` element. The default id is `<stack>:<n>`, where n counts every chip the stack has had. |
| **pop** | `{do:"pop", stack, count?}` | The top `count` chips (default 1) slide off the right. |

**Widgets** (`try` scenes): `tokenizer {start}`, `regex {pattern, tests}`, `dfa {ref, start}`,
and `grammar {ref, tab, parser?, input?}`. Grammar tabs: `"ff"` (FIRST/FOLLOW), `"ll1"`
(the table), and `"trace"`. The trace tab lets the learner type an input (with spaces
between tokens, or none, as in `id*id+id`) and step the parse row by row:
Stack | Input | Action, with the stack top on the right. `parser` is
`"ll1" | "slr" | "clr" | "lalr"` (default `"ll1"`); `input` is the starting string. The
rows come from `ll1Trace` / `lrTrace` in `assets/grammar-engine.js`, and LR traces list the
numbered rules r1…rn.

## Deploy (Vercel)

- Use a **Git-connected** project. Set Root Directory to `web` and keep "Include
  files outside the root directory" on, because the build reads `../subjects`,
  `../lessons` and `../tools`. `web/vercel.json` sets the build command,
  `outputDirectory: out` and a cache header for `/media/*`.
- Do not deploy with the CLI from the repo root. The Hobby plan caps CLI source
  uploads at 100 MB, and the lesson videos alone are about 336 MB. Whether
  `vercel deploy --prebuilt` counts against that cap is unverified, so avoid it.
- `out/` is about 345 MB, mostly video. Watch bandwidth on the usage page. To move
  media to Blob or R2, set `NEXT_PUBLIC_MEDIA_BASE`; every media URL goes through
  `lib/media.ts`.
- `sources/` must never ship. `web/.vercelignore` covers uploads from `web/`. The
  repo root still needs a `.vercelignore` (`sources/`, `render-output/`,
  `research/**/*.mp4`) for uploads from the root. The foundation package was not
  allowed to edit root files, so it did not add one. The postbuild check is the
  hard guard.

## Layout

```
app/
  layout.tsx            root: fonts, ThemeProvider, ProgressHydrator, AppShell, Toaster
  globals.css           tokens from visual-design.md §2 (light + dark + 4 meanings)
  fonts.ts, fonts/      Inter Variable + JetBrains Mono, full files (OFL), next/font/local
  page.tsx              subject picker
  [subject]/page.tsx                    Today (dashboard)
  [subject]/notes/[block]/page.tsx      block = note slug, e.g. 06-bottom-up
  [subject]/learn/[block]/page.tsx      the block's primary lesson (?stage=&step=&q= client-side)
  [subject]/practice/[scope]/page.tsx   mixed | weak | review | block-NN
  [subject]/revise/[tier]/page.tsx      full | day | hours | minutes
  [subject]/papers/page.tsx
  [subject]/order/page.tsx              Best order (Learn's default)
  [subject]/lab/page.tsx                only for subjects linking grammar-lab.html
components/ui/          shadcn (generated; radix-nova style)
components/shell/       sidebar, header, theme toggle, ⌘K stub, route helpers, placeholder
lib/content/            build-time loaders (vm sandbox) and typed models
  types.ts              Subject, Block, Note, Question, Lesson, Step, Check, Paper, ...
  load.ts               plain Node loaders (shared with the check script)
  index.ts              server-only entry for pages: getSubjects, getBlock, getBlockLesson, ...
  shell.ts              serialisable sidebar data
lib/progress/           client progress store (zustand) on the v1 localStorage keys
  keys.ts               every key and shape (see below)
  storage.ts            read/store port of course-topic.js (localStorage, sessionStorage fallback)
  store.ts              useProgress, useHydrated, ProgressHydrator
  transfer.ts           exportProgress, downloadProgress, importProgress
lib/walk/               walkthrough v2 (research/walkthrough-v2/spec.md): types, zod schema, stage frames,
                        lexer / regex / DFA engines for the widgets, fixture.walk.json (dev only)
components/walk/        the v2 walk stage, used when lessons/<folder>/walk.json exists
lib/legacy-topics.ts    topic -> lessons/<folder>, copied from assets/course-topic.js
lib/media.ts            mediaUrl()
scripts/                sync-media.mjs, check-content.ts, serve.mjs
```

### Progress keys (shared with v1; same origin means progress carries over)

| Key | Shape |
|---|---|
| `study-hub:<subject>:v1` | `{ read: {[slug]: ts}, answers: {[qid]: {first, conf, tries, at}}, examDate }` |
| `compiler-design:progress:v1` | `{ scores: {[topic]: {earned, checked, possible, at}}, completed: {[topic]: bool} }` |
| `compiler-design:<topic>:walk-step` | step number |
| `compiler-design:<topic>:walk-step:predict:<n>` | `{ first, tries, skipped }` |
| `compiler-design:<topic>:check:<n>` | `{ answer, draft?, assisted?, sawHint? }` |
| `compiler-design:<topic>:film-time` | seconds as a raw string |
| `compiler-design:<topic>:walk2` | v2 walkthrough position `{ concept, scene, reveal }` (ids, 0-based reveal) |
| `compiler-design:<topic>:walk2-check:<sceneId>` | `{ first, tries, skipped }` |
| `compiler-design:marks-scenario:v1` | `{ total, prepared, other }` |
| `grammar-lab:v1` | `{ g, input }` |
| `study:theme` | `system` \| `light` \| `dark` (raw string; next-themes uses the same key) |

Pages prerender with empty progress. Read progress only when `useHydrated()` is
true, so server and client markup match.

## File ownership for the later packages

P1 (this foundation) owns the config files, `package.json`, `components/ui/**`,
`app/globals.css`, `app/fonts*`, `lib/content/**`, `lib/legacy-topics.ts`,
`lib/media.ts`, `scripts/**`, `vercel.json` and `.vercelignore`. Other packages
import shadcn components but never run `shadcn add`. Ask P1 for a missing one.

| Package | Owns | Replaces |
|---|---|---|
| P2 Hub pages | `app/page.tsx`, `app/[subject]/{page,notes,revise,papers,order}/**`, `components/hub/**`, `styles/notes.css` | the placeholders for Today, notes, revise, papers and order. It also adds the redirect from `/` and the legacy `#/...` hash shim. |
| P3 Progress and practice | `lib/progress/**` (extends it; keep keys and shapes), `app/[subject]/practice/**`, `components/quiz/**`, `lib/analytics.ts` | the practice placeholder. It adds topic scopes and the review ladder. |
| P4 Lesson player | `app/[subject]/learn/**`, `components/lesson/**`, `lib/lesson/**`, `styles/board.css` | the learn placeholder (Watch, Walk through, Practise). |
| P5 Shell, search and lab | `app/layout.tsx`, `components/shell/**`, `app/[subject]/lab/**`, `components/lab/**`, `lib/grammar-engine.d.ts`, the search index | the ⌘K stub and the lab placeholder. |

Only P5 edits `app/layout.tsx`, and only P1 edits `app/globals.css`.
