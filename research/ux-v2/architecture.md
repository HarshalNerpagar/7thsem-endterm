# Study hub v2: technical architecture

Status: plan only (2026-12-06). Nothing is scaffolded or installed yet. The
current static site (`index.html`, `lessons/course-topic.html`,
`grammar-lab.html`) stays the primary study surface until v2 reaches parity.
With the exam on about 12-08/09, v2 will not be ready before the exam. Build
it alongside the current site and switch only after the parity checks in §8
pass.

## Verified versions and sources

Checked on 2026-12-06 with `npm view`. Local toolchain: Node 22.18.0, npm 10.9.3.

| Package | Version |
|---|---|
| next / eslint-config-next | 16.5.0 |
| react | 19.3.1 |
| tailwindcss | 4.3.5 (docs show v4.3) |
| shadcn (CLI) | 4.24.1 |
| zustand | 5.1.0 |
| minisearch | 7.2.0 |

Sources read:
- nextjs.org/docs/app/guides/static-exports (updated 2026-12-02). Server
  Components run at build time. Dynamic routes need `generateStaticParams()`
  and cannot use `dynamicParams: true`. Rewrites, redirects, headers, Server
  Actions and default image optimization are unsupported, and
  `cacheComponents` must be off. Client code reaches `localStorage` only in
  effects. Route handlers need `dynamic = 'force-static'`.
- tailwindcss.com Next.js guide: `tailwindcss @tailwindcss/postcss postcss`,
  a `postcss.config.mjs` and `@import "tailwindcss";`.
- ui.shadcn.com/docs/installation/next: `npx shadcn@latest init`, then
  `add <c>`. Init needs the `@/*` alias.
- vercel.com/docs/limits (updated 2026-09-16). CLI source uploads are capped
  at 100 MB (Hobby) and 1 GB (Pro), with at most 15,000 files. Output files
  have no cap. Builds time out at 45 minutes.
- vercel.com/docs/project-configuration/vercel-json and
  render.com/docs/static-sites. The Render page does not document
  `render.yaml` fields, so §7's Render fields are unverified.

## 1. Folder layout

```
web/                          the v2 app (own package.json, node_modules)
  app/
    layout.tsx                shell, theme script, fonts, search palette
    page.tsx                  subject picker + legacy-hash redirect shim
    [subject]/page.tsx        dashboard
    [subject]/notes/[slug]/page.tsx
    [subject]/revise/[tier]/page.tsx     full | day | hours | minutes
    [subject]/papers/page.tsx
    [subject]/order/page.tsx
    [subject]/practice/[scope]/page.tsx  mixed | weak | block-NN
    lessons/[topic]/page.tsx             watch
    lessons/[topic]/walk/page.tsx        ?step=N read client-side
    lessons/[topic]/practice/page.tsx    ?q=N, ?report=1
    grammar-lab/page.tsx                 ?tab=ll1|lr0|...
    search-index.json/route.ts           force-static
  components/ui/              shadcn (generated)
  components/{hub,quiz,lesson,lab,shell}/
  lib/content/                build-time loaders (server-only)
  lib/progress/               storage adapter + stores (client)
  lib/legacy-topics.ts        topic -> lessons/<folder> map
  scripts/sync-media.mjs, scripts/check-content.mjs
  public/media/, public/legacy/   generated at build and gitignored
  styles/notes.css, styles/board.css   ported from assets/hub.css, course-topic.css
```

Content stays where it is. Loaders read it from `../subjects` and `../lessons`.
Set `turbopack.root` and `outputFileTracingRoot` to the repo root (`..`) so the
build can resolve files outside `web/`.

## 2. Content pipeline

All loaders live in `lib/content/*.ts`, import `server-only`, and run during
`next build`. They make no format changes.

**Evaluating JS manifests.** One helper, `evalScripts(files, sandbox)`, reads
each file and runs it with `vm.runInContext` in a context built as
`{ window: sandbox }` and `sandbox.window = sandbox`:
- `registry.js` sets `window.SUBJECT_IDS`.
- `subject.js` calls the stub `window.registerSubject`.
- `quiz/*.js` push to `window.QUIZ_BANK`. Seed it with `[]`.
- `lessons/<folder>/lesson.js` sets `window.courseLesson`. Use one fresh
  context per lesson.
- Notes: reuse the generated `notes/*.js` through the stub
  `window.registerNotes(subject, slug, data)`.

Reusing the generated HTML is the recommended path. It gives exact parity
with `build_notes.py`'s `decorate()`, which covers callouts, cite spans, the
Traps and Exam recipe wrappers, tier `li` marks and the Sources disclosure.
A remark/rehype re-implementation would duplicate about 150 lines of
regex-on-HTML logic and drift from it. The `.js` files are committed, and
Vercel's build image may lack Python's `markdown` package. Add a local script,
`npm run notes` (`python3 ../tools/build_notes.py`). `check-content.mjs` fails
the build when an `.md` file is newer than its `.js`.

**Results are cached in module scope.** Validate them with hand-written type
guards; zod is optional.

```ts
type Priority = 'top' | 'high' | 'core';
interface LessonLink { title: string; label: string; href: string; legacy?: string; topic?: string }
interface Block { id: string; slug: string; title: string; priority: Priority; evidence: string;
  lessons: LessonLink[]; topics: string[] }
interface Subject { id: string; title: string; long: string; mark: string; goal: string; motto: string;
  quizPrefix: string; pastPapers?: string; legacyProgressKey?: string;
  recommendedOrder: { block: string; film: string; why: string; needs: string[] }[]; blocks: Block[] }
interface TocEntry { id: string; title: string; children: { id: string; title: string }[] }
interface Note { subject: string; slug: string; title: string; html: string; sections: TocEntry[];
  revision: Partial<Record<'day' | 'hours' | 'minutes', string>> }
type Skill = 'recognize' | 'produce' | 'explain';
interface QuestionBase { id: string; block: string; topic: string; skill: Skill; prompt: string; why: string; source: string }
type Question = QuestionBase & ({ type: 'mcq'; options: string[]; answer: number; wrong?: Record<number, string> }
  | { type: 'input'; accept: string[]; set?: boolean });
type Predict = { prompt: string; explain: string; wrong?: Record<string, string>; hint?: string } &
  ({ options: string[]; correct: number } | { answer: string | string[]; ignoreCase?: boolean; whitespace?: 'tokens' | 'exact' });
interface Step { title: string; board: string; caption: string; predict?: Predict; more?: string; keep?: string }
interface Check { skill: string; step: number; prompt: string; feedback: string; options?: string[];
  correct: number | number[] | string | string[]; ignoreCase?: boolean; whitespace?: 'tokens' | 'exact'; hint?: string }
interface Lesson { topic: string; folder: string; title: string; intro: string;
  sources: { name: string; detail: string }[]; chapters: { title: string; time: number; step: number }[];
  steps: Step[]; checks: Check[]; paper?: { prompt: string; solution: string };
  video?: { src: string; poster: string } }   // only if video/lesson.mp4 exists
```

**Topic-to-folder map.** The `topic` → folder mapping (`b01` → `b01-foundations`,
etc.) lives only in `assets/course-topic.js`. Copy it into
`lib/legacy-topics.ts`. `check-content.mjs` asserts that every
`?topic=` href in `subject.js` resolves to a folder with a `lesson.js` file.
Links to the old bespoke lessons (`lessons/00-foundations/*.html`,
`01-automata/*.html`) point to `/legacy/...` (see §3).

**Link rewriting.** HTML in notes and boards contains old URLs. A loader
rewrites them:
- `course-topic.html?topic=X&stage=walkthrough&step=N` → `/lessons/X/walk?step=N`
- `index.html#/s/notes/slug/anchor` → `/s/notes/slug#anchor`
- `grammar-lab.html?tab=` → `/grammar-lab?tab=`
- Links into `../../../sources/` are removed and reported. Those files are
  not deployed.

**Routes.**

```ts
// app/[subject]/notes/[slug]/page.tsx
export const dynamicParams = false;
export async function generateStaticParams() {
  return (await getSubjects()).flatMap(s => s.blocks.map(b => ({ subject: s.id, slug: b.slug })));
}
// app/[subject]/revise/[tier]: subjects × ['full','day','hours','minutes']
// app/[subject]/practice/[scope]: subjects × ['mixed','weak', ...blocks.map(b => `block-${b.id}`)]
// app/lessons/[topic]/{,walk,practice}: Object.keys(LEGACY_TOPICS).filter(hasLessonJs)
```

Note anchors stay `#fragment`. Use the hub's JS `slugify` for topic links,
and assert in `check-content` that each topic slug exists as an `id` in its
note's HTML. Read search params (`step`, `q`, `stage`, `tab`) only inside
client components wrapped in `<Suspense>`. Count: about 10 note pages, 4
revise pages, 12 practice scopes and 19 topics × 3 stages, about 90 HTML
pages.

## 3. Media

There are 324 MB of MP4 files across 15 `lessons/*/video/` folders. The
largest file is 27 MB.

**Copy, don't symlink.** `scripts/sync-media.mjs` runs in `predev` and
`prebuild`. It copies `lessons/<folder>/video/{lesson,basics}.{mp4,jpg}` to
`web/public/media/<folder>/`, skipping files with the same size and mtime.
Locally it uses `fs.linkSync`, with a copy fallback, to save disk. A
symlinked `public/` depends on how `next build` copies links, breaks on
Windows checkouts, and is unverified on Vercel. A copy is predictable, and
`out/` stays a self-contained folder.

The same script copies the legacy pages to `public/legacy/`. These are
`lessons/00-foundations/`, `lessons/01-automata/` (their audio and video) and
the `assets/` they need, with relative paths preserved. They keep working
unchanged, and because v2 shares their origin they also share their
localStorage.

**Vercel.**
- Use Git-connected deploys. The CLI's 100 MB Hobby source cap would reject
  a CLI upload of a repo that contains the videos.
- Output files have no stated size cap, so the roughly 330 MB in `out/` is
  allowed. Whether `vercel deploy --prebuilt` counts against the upload cap
  is unverified, so avoid it.
- Each full watch-through serves about 300 MB. Watch the Hobby bandwidth
  allotment on the usage page.
- If media ever outgrows this, move it to Vercel Blob or R2 and set
  `NEXT_PUBLIC_MEDIA_BASE`. All media URLs pass through one `mediaUrl()`
  helper so the move is a one-line change.

**Excluding `sources/`.** No loader reads `sources/`, and `sync-media` never
copies from it. Add a repo-root `.vercelignore` listing `sources/`,
`render-output/` and `research/**/*.mp4`.

The post-build check fails when either is true:
- any file under `out/` has a path containing `sources/`;
- any file under `out/` has the same hash as a file in `sources/`.

Range requests: `serve` and the Vercel CDN both support seeking.

## 4. State

**Storage adapter.** `lib/progress/storage.ts` ports `read`/`store` from
course-topic.js exactly: try localStorage first, fall back to
sessionStorage, and use JSON for everything except `study:theme`, which is a
raw string. The keys and shapes stay the same, so existing progress carries
over **only on the same origin**. The old site on `file://` or a different
port has a separate localStorage. Add an export/import of all matching keys
to Settings, and a tiny `export-progress.html` for the old site (one new
file).

| Key | Shape |
|---|---|
| `study-hub:<subject>:v1` | `{ read: {[slug]: ts}, answers: {[qid]: {first, conf, tries, at}}, examDate }` |
| `compiler-design:progress:v1` | `{ scores: {[topic]: {earned, checked, possible, at}}, completed: {[topic]: bool} }` |
| `compiler-design:<topic>:walk-step` | step number |
| `compiler-design:<topic>:walk-step:predict:<n>` | `{ first, tries, skipped }` |
| `compiler-design:<topic>:check:<n>` | `{ answer, draft?, assisted?, sawHint? }` |
| `compiler-design:<topic>:film-time` | seconds (string) |
| `compiler-design:marks-scenario:v1` | `{ total, prepared, other }` (study.html) |
| `grammar-lab:v1` | `{ g, input }` |
| `study:theme` | `system` \| `light` \| `dark` (raw) |

**Stores.** Use zustand 5 with three slices: `hub(subject)`,
`legacyProgress` and `lesson(topic)`. Do not use zustand's `persist`
middleware. It writes one blob under one key, and these keys are many and
heterogeneous. Each action writes its own key through the adapter, and a
`storage` event listener syncs other tabs.

**Hydration safety.** Pages prerender with empty progress. Stores start with
`hydrated: false` and load in a root `useEffect`. Components read progress
through `useHydrated()` and show skeleton or neutral states until it
resolves, which keeps the server and client markup identical.

**Theme.** Use next-themes with `storageKey="study:theme"`,
`attribute={['class','data-theme']}` and `defaultTheme="system"`. It stores
the same raw values. Its pre-paint script replaces the inline one, and
`<html suppressHydrationWarning>` is set.

## 5. Search index

`app/search-index.json/route.ts` (force-static) builds a MiniSearch index at
build time from the same loaders.

**Documents (about 1,330).**
- Note sections: about 360. Split at `h2`/`h3`, each with its plain text.
- Quiz questions: 166, using prompt and why.
- Walkthrough steps: about 793, using title and caption.
- Syllabus topics: about 130.

**Fields.**
- Indexed: `title` (boost 3), `topic` (2) and `text`.
- Stored: `kind`, `title`, `href`, `subject`, `block` and `excerpt` (160 chars).
- Options: `prefix` and `fuzzy: 0.2`, with ε/→ kept as tokens. The
  tokenizer keeps `LL(1)`, `FIRST` and `ε`.

**Size.** The corpus is about 620 KB of text (notes 435 KB, steps 146 KB,
quiz 38 KB). Expect a serialized index of roughly 250–400 KB, or about
80–120 KB gzipped. The palette fetches it lazily on first open (⌘K) and
loads it with `MiniSearch.loadJSON`. FlexSearch is smaller, but its export
and import API is clumsier; MiniSearch's single JSON file is simpler.

## 6. Porting the lesson player and grammar lab

**Grammar lab.** Keep `assets/grammar-engine.js` as is. It is a DOM-free IIFE
that sets `window.GrammarEngine`. In the client lab component, call
`await import('../../assets/grammar-engine.js')` inside `useEffect`, then
read `window.GrammarEngine`. Type it with `lib/grammar-engine.d.ts`
(`parse`, `analyse`, `lrTrace`, `ll1Trace`, `EPS`, `END`). Port the UI in
`grammar-lab.html` (presets, tabs, steppers and tables, about 200 lines) to
React and shadcn Tabs and Table, with `grammar-lab:v1` persistence.

**Lesson player.** Port it to React rather than wrapping the 635-line
DOM script. Keep these behaviours exact:
- `optionOrder` (FNV and xorshift seeded by `${topic}:p:${n}` or `:q:${n}`)
  and `score()` normalisation. Copy them verbatim into
  `lib/lesson/logic.ts` and unit-test them against every predict and check in
  all 19 lesson.js files.
- Boards and `keep` strips: render with `dangerouslySetInnerHTML` inside a
  `.lesson-board` root. Wrong-option pulses (`data-why`, `.is-evidence`) run
  in an effect on the board ref.
- Board CSS is ported verbatim into `styles/board.css`, including the
  `board-fixed-dark` detection for hard-coded hex SVGs.
- Keyboard: ← and → move between steps, 1–4 pick an option, S, F and Esc.
  Also port the step outline grouped by chapters, the predict gate on Next,
  check drafts, the assisted flag, `studyProgress.record` and the report.
- Video: a `<video>` element with chapter buttons, `?chapter=` and the
  film-time resume, ported from topic-video.js.

**Risks.**
1. A different origin loses existing progress. Ship export/import first.
2. Tailwind preflight resets tables, lists and `details`, which board HTML
   relies on. Scope the ported CSS and test every board in both themes.
3. Drift in shuffle or scoring silently invalidates stored answers. The
   unit tests guard this.
4. Turbopack may refuse files outside `web/`. Fallback: content stays
   `fs`+`vm` at build, and `sync-media` copies the engine to
   `public/legacy/assets/` for a `<Script>` tag.
5. `useSearchParams` without Suspense fails the static build.
6. Absolute `/_next` paths mean `out/index.html` does not open on
   `file://`. Use `npx serve out`. This is a regression from today's site.
7. A 330 MB `out/` slows deploys. Incremental copying keeps local builds fast.

## 7. Tooling and config

**shadcn.** Install once, in package 1, so nobody runs `add` concurrently:
`button card tabs table badge progress dialog command sheet scroll-area
separator tooltip toggle-group radio-group checkbox input label accordion
collapsible dropdown-menu sonner skeleton breadcrumb`.

**next.config.ts.**

```ts
const config: NextConfig = { output: 'export', trailingSlash: true, images: { unoptimized: true },
  outputFileTracingRoot: path.join(__dirname, '..'), turbopack: { root: path.join(__dirname, '..') } };
```

`trailingSlash: true` emits `foo/index.html`, which works on any static host
and with `serve` without rewrites.

**TypeScript.** `strict`, `noUncheckedIndexedAccess`, the `@/*` alias and
`@content/*` → `../*`, plus `allowJs: false`. Types for the evaluated
content come from the guards.

**ESLint.** Use a flat `eslint.config.mjs` with `eslint-config-next`
(core-web-vitals and typescript) and run the `eslint .` CLI. Next 16 dropped
`next lint`; confirm this at install time.

**Scripts.**

```json
"notes": "python3 ../tools/build_notes.py",
"predev": "node scripts/sync-media.mjs",
"dev": "next dev",
"prebuild": "node scripts/sync-media.mjs && node scripts/check-content.mjs",
"build": "next build",            // emits out/ (export is part of build)
"postbuild": "node scripts/check-content.mjs --out",
"serve": "npx serve out",
"lint": "eslint .", "typecheck": "tsc --noEmit", "test": "vitest run"
```

**web/vercel.json.** In the Vercel project, set Root Directory to `web` and
keep "Include files outside the root directory" on. Verify that setting in
the project's dashboard.

```json
{ "$schema": "https://openapi.vercel.sh/vercel.json", "framework": "nextjs",
  "buildCommand": "npm run build", "outputDirectory": "out",
  "headers": [{ "source": "/media/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=86400" }] }] }
```

**Render (unverified field names).** Use a static site with root dir `web`,
build command `npm ci && npm run build` and publish dir `out`. In
`render.yaml`: `runtime: static`, `rootDir: web` and `staticPublishPath: ./out`.

## 8. Work breakdown

**Day 0 contract (coordinator, about 2 h).** Commit `lib/content/types.ts`,
`lib/progress/keys.ts` (the key builders above) and stub loader signatures.
All packages code against these.

| # | Package | Owns | Acceptance checks | Effort |
|---|---|---|---|---|
| P1 | Scaffold and pipeline | `web/` config files, `package.json`, `components/ui/**`, `app/globals.css`, `lib/content/**`, `scripts/**`, `app/search-index.json/`, `vercel.json`, `.vercelignore` | `npm run build` emits `out/`. Loader counts match: 10 blocks, 166 questions, 19 lessons, 11 notes. `check-content` passes. No `sources/` content in `out/`. Media present. Index under 150 KB gzipped. | 1–1.5 d |
| P2 | Hub pages | `app/page.tsx`, `app/[subject]/{page,notes,revise,papers,order}/**`, `components/hub/**`, `styles/notes.css` | Every block's notes render with callouts identical to the old hub (screenshot diff at 1440 and 1920 px, both themes). TOC anchors and topic deep links scroll. The old `#/…` hash URLs redirect. | 1.5 d |
| P3 | Progress and practice | `lib/progress/**`, `app/[subject]/practice/**`, `components/quiz/**`, `lib/analytics.ts` (port of topicStats, blockStats and next step) | With a localStorage fixture copied from the old site, the dashboard numbers, weak topics and "sure but wrong" match. Answering writes the same JSON shape. No hydration warnings. Export and import round-trip. | 1–1.5 d |
| P4 | Lesson player | `app/lessons/**`, `components/lesson/**`, `lib/lesson/**`, `styles/board.css` | All 19 topics × 3 stages render. Unit tests pass for `optionOrder` and `score` on every predict and check. Old walk-step, predict and check keys resume. Keyboard parity holds. Video chapters and resume work. Boards are legible in both themes. | 2–2.5 d |
| P5 | Shell, search and lab | `app/layout.tsx`, `components/shell/**` (header, subject tabs, theme, ⌘K palette), `app/grammar-lab/**`, `components/lab/**`, `lib/grammar-engine.d.ts` | The lab reproduces the expression-grammar results (12 LR(0) states, SLR table), `S → CC` LALR merges 36/47/89 and the `L = R` SLR conflict. The theme stays in sync with old pages. Search finds "closure", "FOLLOW" and "ε-NFA". `/legacy/` pages load. | 1–1.5 d |

P2–P5 import shadcn components but never run `shadcn add`. A missing
component is a request to P1. Only P5 edits `layout.tsx`, and only P1 edits
`globals.css`.

**Effort.** Builder time is about 7–8.5 days, plus 0.5 day for a joint
parity pass: run the build, `npx serve out`, compare against the old site
with the same localStorage, and test a Vercel preview deploy. Wall-clock
time with 5 builders is about 2.5–3 days.
