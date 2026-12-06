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
