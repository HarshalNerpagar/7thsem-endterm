// Build-time content loaders. Plain Node (fs + vm), no Next or React imports, so the
// same code runs inside `next build` (through lib/content/index.ts) and in
// `npm run check` (scripts/check-content.ts, executed by Node's type stripping).
// Imports use explicit .ts extensions for that reason.
//
// Content stays where it is in the repo; nothing here changes its format.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

import { LEGACY_TOPICS, isLegacyTopic, lessonFile, topicFromHref } from "../legacy-topics.ts";
import { mediaUrl } from "../media.ts";
import { classicWalkTime, walkTime } from "./walk-time.ts";
import { parseWalk, type WalkLint } from "../walk/schema.ts";
import type { Walk } from "../walk/types.ts";
import type {
  Block, Lesson, LessonLink, Note, Paper, PaperQuestion, Question, Subject, TocEntry,
} from "./types.ts";

// ---------------------------------------------------------------- paths

let cachedRoot: string | null = null;

/** The repo root: the nearest ancestor of cwd that has subjects/registry.js. */
export function repoRoot(): string {
  if (cachedRoot) return cachedRoot;
  const fromEnv = process.env.STUDY_REPO_ROOT;
  const starts = fromEnv ? [path.resolve(fromEnv)] : [process.cwd()];
  for (const start of starts) {
    let dir = start;
    for (;;) {
      if (fs.existsSync(path.join(dir, "subjects", "registry.js"))) return (cachedRoot = dir);
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  throw new Error(`Could not find subjects/registry.js above ${process.cwd()}`);
}

const fromRoot = (...parts: string[]) => path.join(repoRoot(), ...parts);

// ---------------------------------------------------------------- vm sandbox

type Sandbox = Record<string, unknown> & { window?: Sandbox };

/** Run browser-style content scripts that only touch `window`. */
export function evalScripts(files: string[], sandbox: Sandbox): Sandbox {
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of files) {
    const code = fs.readFileSync(file, "utf8");
    vm.runInContext(code, context, { filename: path.relative(repoRoot(), file), timeout: 5000 });
  }
  return sandbox;
}

/** Values created inside the vm context have foreign prototypes; normalise to plain data. */
const plain = <T>(value: unknown): T => JSON.parse(JSON.stringify(value)) as T;

// ---------------------------------------------------------------- guards

class ContentError extends Error {}

function need(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContentError(message);
}
const isStr = (v: unknown): v is string => typeof v === "string";
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);

// ---------------------------------------------------------------- subjects

const cache = new Map<string, unknown>();
function memo<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

export function loadSubjectIds(): string[] {
  return memo("ids", () => {
    const box = evalScripts([fromRoot("subjects", "registry.js")], {});
    const ids = plain<unknown>(box.SUBJECT_IDS);
    need(isStrArr(ids) && ids.length > 0, "subjects/registry.js must set window.SUBJECT_IDS");
    return ids;
  });
}

function checkBlock(raw: unknown, where: string): Block {
  const b = raw as Block;
  need(isStr(b.id) && /^\d\d$/.test(b.id), `${where}: block id must be two digits`);
  need(isStr(b.slug) && isStr(b.title) && isStr(b.evidence), `${where} ${b.id}: slug/title/evidence`);
  need(["top", "high", "core"].includes(b.priority), `${where} ${b.id}: priority`);
  need(isStrArr(b.topics), `${where} ${b.id}: topics`);
  need(Array.isArray(b.lessons), `${where} ${b.id}: lessons`);
  const lessons: LessonLink[] = b.lessons.map((l, i) => {
    need(isStr(l.title) && isStr(l.label) && isStr(l.href), `${where} ${b.id}: lesson ${i}`);
    const topic = topicFromHref(l.href);
    return topic ? { ...l, topic } : { ...l };
  });
  return { ...b, lessons };
}

export function loadSubject(id: string): Subject {
  return memo(`subject:${id}`, () => {
    const file = fromRoot("subjects", id, "subject.js");
    const found: unknown[] = [];
    evalScripts([file], { registerSubject: (s: unknown) => found.push(s) });
    need(found.length === 1, `${id}/subject.js must call registerSubject once`);
    const s = plain<Subject>(found[0]);
    need(s.id === id, `${id}/subject.js registers id ${s.id}`);
    need(isStr(s.title) && isStr(s.quizPrefix), `${id}: title/quizPrefix`);
    need(Array.isArray(s.blocks) && s.blocks.length > 0, `${id}: blocks`);
    const blocks = s.blocks.map((b) => checkBlock(b, id));
    return { ...s, recommendedOrder: s.recommendedOrder ?? [], blocks };
  });
}

export function loadSubjects(): Subject[] {
  return loadSubjectIds().map(loadSubject);
}

// ---------------------------------------------------------------- quiz

export function loadQuestions(subjectId: string): Question[] {
  return memo(`quiz:${subjectId}`, () => {
    const dir = fromRoot("subjects", subjectId, "quiz");
    if (!fs.existsSync(dir)) return [];
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".js")).sort().map((f) => path.join(dir, f));
    const box = evalScripts(files, { QUIZ_BANK: [] });
    const bank = plain<Question[]>(box.QUIZ_BANK);
    const seen = new Set<string>();
    for (const q of bank) {
      need(isStr(q.id) && !seen.has(q.id), `${subjectId} quiz: duplicate or missing id ${q.id}`);
      seen.add(q.id);
      need(isStr(q.block) && isStr(q.topic) && isStr(q.prompt), `${q.id}: block/topic/prompt`);
      need(["recognize", "produce", "explain"].includes(q.skill), `${q.id}: skill ${q.skill}`);
      if (q.type === "mcq") {
        need(isStrArr(q.options) && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length,
          `${q.id}: mcq options/answer`);
      } else {
        need(q.type === "input" && isStrArr(q.accept) && q.accept.length > 0, `${q.id}: input accept`);
      }
    }
    return bank;
  });
}

// ---------------------------------------------------------------- notes

export interface StaleNote { md: string; js: string }

function gitCommitTime(file: string): number | null {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%ct", "--", file], {
      cwd: repoRoot(), stdio: ["ignore", "pipe", "ignore"],
    }).toString().trim();
    return out ? Number(out) * 1000 : null;
  } catch {
    return null;
  }
}

function gitIsClean(file: string): boolean {
  try {
    return execFileSync("git", ["status", "--porcelain", "--", file], {
      cwd: repoRoot(), stdio: ["ignore", "pipe", "ignore"],
    }).toString().trim() === "";
  } catch {
    return false;
  }
}

/**
 * Notes whose .md is newer than the generated .js (run `npm run notes`).
 * A fresh clone gives every file roughly the same mtime, so a small slack is
 * allowed, and a clean .md whose last commit is not after the .js's passes.
 */
export function findStaleNotes(subjectId: string): StaleNote[] {
  const dir = fromRoot("subjects", subjectId, "notes");
  if (!fs.existsSync(dir)) return [];
  const stale: StaleNote[] = [];
  for (const md of fs.readdirSync(dir).filter((f) => f.endsWith(".md"))) {
    const mdPath = path.join(dir, md);
    const jsPath = mdPath.replace(/\.md$/, ".js");
    const rel = { md: path.relative(repoRoot(), mdPath), js: path.relative(repoRoot(), jsPath) };
    if (!fs.existsSync(jsPath)) { stale.push(rel); continue; }
    const delta = fs.statSync(mdPath).mtimeMs - fs.statSync(jsPath).mtimeMs;
    if (delta <= 2000) continue;
    if (gitIsClean(rel.md) && gitIsClean(rel.js)) {
      const mdTime = gitCommitTime(rel.md);
      const jsTime = gitCommitTime(rel.js);
      if (mdTime !== null && jsTime !== null && mdTime <= jsTime) continue;
    }
    stale.push(rel);
  }
  return stale;
}

export function loadNotes(subjectId: string): Note[] {
  return memo(`notes:${subjectId}`, () => {
    const stale = findStaleNotes(subjectId);
    need(stale.length === 0,
      `Notes out of date (run \`npm run notes\`): ${stale.map((s) => s.md).join(", ")}`);
    const dir = fromRoot("subjects", subjectId, "notes");
    if (!fs.existsSync(dir)) return [];
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".js")).sort().map((f) => path.join(dir, f));
    const notes: Note[] = [];
    evalScripts(files, {
      registerNotes: (subject: string, slug: string, data: unknown) => {
        const d = plain<{ title: string; html: string; sections?: TocEntry[]; revision?: Note["revision"] }>(data);
        need(isStr(d.title) && isStr(d.html), `notes ${slug}: title/html`);
        notes.push({ subject, slug, title: d.title, html: d.html, sections: d.sections ?? [], revision: d.revision ?? {} });
      },
    });
    for (const n of notes) need(n.subject === subjectId, `${n.slug} registers subject ${n.subject}`);
    return notes;
  });
}

export function loadNote(subjectId: string, slug: string): Note | undefined {
  return loadNotes(subjectId).find((n) => n.slug === slug);
}

// ---------------------------------------------------------------- papers

const decode = (s: string) => s
  .replace(/<[^>]+>/g, "")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** Assessments and their questions, parsed from the past-papers note's h2/h3 headings. */
export function loadPapers(subjectId: string): Paper[] {
  return memo(`papers:${subjectId}`, () => {
    const subject = loadSubject(subjectId);
    if (!subject.pastPapers) return [];
    const note = loadNote(subjectId, subject.pastPapers);
    need(note, `${subjectId}: past papers note ${subject.pastPapers} missing`);
    const papers: Paper[] = [];
    const heading = /<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g;
    for (const m of note.html.matchAll(heading)) {
      const [, level, id, inner] = m as unknown as [string, string, string, string];
      const title = decode(inner).trim();
      if (level === "2") {
        const meta = /\((\d+(?:\.\d+)?) marks?(?:,\s*(\d+) min)?\)/.exec(title);
        if (!meta) continue; // "Summary" and other non-assessment sections
        papers.push({ id, title, marks: Number(meta[1]), minutes: meta[2] ? Number(meta[2]) : null, questions: [] });
      } else {
        const paper = papers.at(-1);
        if (!paper) continue;
        const marks = /\((\d+(?:\.\d+)?) marks?\)/.exec(title);
        const blocks = /block (\d\d(?:\s*\(\+\d\d\))?(?:[,/ ]+\d\d)*)/i.exec(title)?.[1]?.match(/\d\d/g) ?? [];
        const q: PaperQuestion = { id, title, marks: marks ? Number(marks[1]) : null, blocks };
        paper.questions.push(q);
      }
    }
    return papers;
  });
}

// ---------------------------------------------------------------- lessons

function checkLesson(l: Lesson, where: string): void {
  need(isStr(l.title) && Array.isArray(l.steps) && Array.isArray(l.checks), `${where}: title/steps/checks`);
  l.steps.forEach((s, i) => {
    need(isStr(s.title) && isStr(s.board) && isStr(s.caption), `${where} step ${i + 1}: title/board/caption`);
    const p = s.predict;
    if (p) {
      need(isStr(p.prompt), `${where} step ${i + 1}: predict prompt`);
      need(Array.isArray(p.options) ? Number.isInteger(p.correct) && p.correct! >= 0 && p.correct! < p.options.length
        : p.answer !== undefined, `${where} step ${i + 1}: predict needs options+correct or answer`);
    }
  });
  l.checks.forEach((c, i) => {
    need(Number.isInteger(c.step) && c.step >= 1 && c.step <= l.steps.length, `${where} check ${i + 1}: step ${c.step} out of range`);
    need(c.correct !== undefined, `${where} check ${i + 1}: correct`);
  });
}

// ---------------------------------------------------------------- walkthrough v2

export interface LoadedWalk { walk: Walk; lint: WalkLint; file: string }

/**
 * lessons/<folder>/walk.json (plus an optional sibling walk-data.json), validated.
 * Throws with every schema problem listed, which fails `npm run check` and the build.
 * For development, WALK_FIXTURE=<topic> attaches web/lib/walk/fixture.walk.json to that
 * lesson instead (never set it for a real build).
 */
export function loadWalk(topic: string, folder: string): LoadedWalk | undefined {
  return memo(`walk:${topic}`, () => {
    const fixture = process.env.WALK_FIXTURE === topic;
    const file = fixture ? fromRoot("web", "lib", "walk", "fixture.walk.json") : fromRoot("lessons", folder, "walk.json");
    if (!fs.existsSync(file)) return undefined;
    const rel = path.relative(repoRoot(), file);
    const readJson = (f: string): unknown => {
      try {
        return JSON.parse(fs.readFileSync(f, "utf8"));
      } catch (error) {
        throw new ContentError(`${path.relative(repoRoot(), f)}: not valid JSON (${error instanceof Error ? error.message : String(error)})`);
      }
    };
    const sideFile = fromRoot("lessons", folder, "walk-data.json");
    const side = !fixture && fs.existsSync(sideFile) ? readJson(sideFile) : undefined;
    const { walk, lint } = parseWalk(readJson(file), rel, side);
    return { walk, lint, file: rel };
  });
}

/** Every lesson in LEGACY_TOPICS whose file exists, keyed by topic id. */
export function loadLessons(): Lesson[] {
  return memo("lessons", () => {
    const lessons: Lesson[] = [];
    for (const topic of Object.keys(LEGACY_TOPICS)) {
      if (!isLegacyTopic(topic)) continue;
      const file = fromRoot("lessons", lessonFile(topic));
      if (!fs.existsSync(file)) continue;
      const box = evalScripts([file], {}); // one fresh context per lesson
      const raw = box.courseLesson;
      need(raw, `lessons/${lessonFile(topic)} must set window.courseLesson`);
      const folder = LEGACY_TOPICS[topic];
      const parsed = plain<Lesson>(raw);
      // The automata warm-up has no practice checks; treat it as an empty set.
      const lesson: Lesson = { ...parsed, checks: parsed.checks ?? [] };
      const where = `lessons/${lessonFile(topic)}`;
      checkLesson(lesson, where);
      const video = fs.existsSync(fromRoot("lessons", folder, "video", "lesson.mp4"))
        ? { src: mediaUrl(`${folder}/lesson.mp4`), poster: mediaUrl(`${folder}/lesson.jpg`) }
        : undefined;
      const walk = loadWalk(topic, folder)?.walk;
      lessons.push({
        ...lesson, topic, folder,
        sources: lesson.sources ?? [], chapters: lesson.chapters ?? [],
        ...(video ? { video } : {}),
        ...(walk ? { walk } : {}),
        walkTime: walk ? walkTime(walk) : classicWalkTime(lesson.steps),
      });
    }
    return lessons;
  });
}

export function loadLesson(topic: string): Lesson | undefined {
  return loadLessons().find((l) => l.topic === topic);
}

/** The block's primary lesson: its first `?topic=` link that has a loaded lesson. */
export function lessonForBlock(block: Block): Lesson | undefined {
  for (const link of block.lessons) {
    if (!link.topic) continue;
    const lesson = loadLesson(link.topic);
    if (lesson) return lesson;
  }
  return undefined;
}

export { ContentError };
