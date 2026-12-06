// `npm run check`: load every subject, note, quiz, lesson and paper the way the
// build does, print counts, and fail on broken references.
// `npm run check -- --out`: also scan out/ for anything that came from sources/.
// Runs with Node's built-in TypeScript type stripping (Node >= 22.18).

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  findStaleNotes, lessonForBlock, loadLessons, loadWalk, loadNotes, loadPapers, loadQuestions, loadSubjects, repoRoot,
} from "../lib/content/load.ts";
import { LEGACY_TOPICS, isLegacyTopic, lessonFile } from "../lib/legacy-topics.ts";
import { slugify } from "../lib/slugify.ts";

const errors: string[] = [];
const warnings: string[] = [];
const root = repoRoot();

function contentChecks(): void {
  // Every ?topic= link resolves to a lesson folder with a lesson file.
  const lessons = loadLessons();
  for (const subject of loadSubjects()) {
    const notes = loadNotes(subject.id);
    const questions = loadQuestions(subject.id);
    const papers = loadPapers(subject.id);
    const topicCount = subject.blocks.reduce((n, b) => n + b.topics.length, 0);

    console.log(`\n${subject.title} (${subject.id})`);
    console.log(`  blocks     ${subject.blocks.length}`);
    console.log(`  topics     ${topicCount}`);
    console.log(`  questions  ${questions.length}`);
    console.log(`  notes      ${notes.length} (${notes.filter((n) => n.slug !== subject.pastPapers).length} chapters + ${subject.pastPapers ? "past papers" : "no papers"})`);
    console.log(`  papers     ${papers.length} assessments, ${papers.reduce((n, p) => n + p.questions.length, 0)} questions`);

    const blockLessons: string[] = [];
    for (const block of subject.blocks) {
      for (const link of block.lessons) {
        if (!link.topic) continue;
        if (!isLegacyTopic(link.topic)) { errors.push(`${subject.id} ${block.id}: ?topic=${link.topic} is not in lib/legacy-topics.ts`); continue; }
        const file = path.join(root, "lessons", lessonFile(link.topic));
        if (!fs.existsSync(file)) errors.push(`${subject.id} ${block.id}: ?topic=${link.topic} -> ${path.relative(root, file)} missing`);
      }
      const note = notes.find((n) => n.slug === block.slug);
      if (!note) { errors.push(`${subject.id} ${block.id}: no notes/${block.slug}.js`); continue; }
      const ids = new Set([...note.html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
      for (const topic of block.topics) {
        if (!ids.has(slugify(topic))) warnings.push(`${block.slug}: topic "${topic}" has no #${slugify(topic)} heading`);
      }
      const qs = questions.filter((q) => q.block === block.id);
      for (const q of qs) if (!block.topics.includes(q.topic)) warnings.push(`${q.id}: topic "${q.topic}" is not a block ${block.id} syllabus topic`);
      const lesson = lessonForBlock(block);
      if (!lesson) errors.push(`${subject.id} ${block.id}: no primary lesson`);
      else blockLessons.push(`    ${block.id} ${lesson.topic.padEnd(13)} ${String(lesson.steps.length).padStart(3)} steps ${String(lesson.checks.length).padStart(3)} checks ${String(lesson.steps.filter((s) => s.predict).length).padStart(3)} predicts${lesson.video ? "  video" : ""}  ${lesson.title}`);
    }
    console.log(`  block lessons ${blockLessons.length} (primary lesson per block, used by /learn/[block])`);
    for (const line of blockLessons) console.log(line);
    for (const q of questions) if (!subject.blocks.some((b) => b.id === q.block)) errors.push(`${q.id}: unknown block ${q.block}`);
    for (const stale of findStaleNotes(subject.id)) errors.push(`stale notes: ${stale.md} is newer than ${stale.js}`);
  }

  // Walkthrough v2: every walk.json was validated by loadLessons(); list them and their lint.
  const walks = lessons.flatMap((l) => {
    const loaded = loadWalk(l.topic, l.folder);
    return loaded ? [{ lesson: l, ...loaded }] : [];
  });
  console.log(`\nWalkthrough v2 files ${walks.length}`);
  for (const w of walks) {
    const scenes = w.walk.concepts.reduce((n, c) => n + c.scenes.length, 0);
    const checks = w.walk.concepts.reduce((n, c) => n + c.scenes.filter((s) => s.kind === "check").length, 0);
    console.log(`    ${w.lesson.topic.padEnd(13)} ${String(w.walk.concepts.length).padStart(3)} concepts ${String(scenes).padStart(3)} scenes ${String(checks).padStart(3)} checks  ${w.file}`);
    for (const warning of w.lint.warnings) warnings.push(`${w.file}: ${warning}`);
  }

  const steps = lessons.reduce((n, l) => n + l.steps.length, 0);
  const checks = lessons.reduce((n, l) => n + l.checks.length, 0);
  console.log(`\nAll lessons ${lessons.length} of ${Object.keys(LEGACY_TOPICS).length} topics: ${steps} steps, ${checks} checks, ${lessons.filter((l) => l.video).length} with video`);
  for (const topic of Object.keys(LEGACY_TOPICS)) {
    if (!lessons.some((l) => l.topic === topic)) warnings.push(`legacy topic ${topic} has no lesson file`);
  }
}

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

const hash = (file: string) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

function outChecks(): void {
  const out = path.join(root, "web", "out");
  if (!fs.existsSync(out)) { errors.push("web/out does not exist; run `npm run build` first"); return; }
  const outFiles = walk(out);
  for (const f of outFiles) {
    if (path.relative(out, f).split(path.sep).includes("sources")) errors.push(`out/ contains a sources path: ${path.relative(out, f)}`);
  }
  const sourceHashes = new Map<string, string>();
  const bySize = new Map<number, string[]>();
  for (const f of walk(path.join(root, "sources"))) {
    const size = fs.statSync(f).size;
    if (size === 0) continue;
    bySize.set(size, [...(bySize.get(size) ?? []), f]);
  }
  for (const f of outFiles) {
    const candidates = bySize.get(fs.statSync(f).size);
    if (!candidates) continue;
    const h = hash(f);
    for (const c of candidates) {
      if (!sourceHashes.has(c)) sourceHashes.set(c, hash(c));
      if (sourceHashes.get(c) === h) errors.push(`out/${path.relative(out, f)} is a copy of ${path.relative(root, c)}`);
    }
  }
  const html = outFiles.filter((f) => f.endsWith(".html")).length;
  const bytes = outFiles.reduce((n, f) => n + fs.statSync(f).size, 0);
  console.log(`\nout/: ${outFiles.length} files, ${html} HTML pages, ${(bytes / 1e6).toFixed(1)} MB; no file from sources/`);
}

try {
  contentChecks();
  if (process.argv.includes("--out")) outChecks();
} catch (error) {
  errors.push(error instanceof Error ? error.message : String(error));
}

if (warnings.length) {
  console.log(`\n${warnings.length} warning(s):`);
  for (const w of warnings) console.log(`  - ${w}`);
}
if (errors.length) {
  console.error(`\n${errors.length} error(s):`);
  for (const e of errors) console.error(`  x ${e}`);
  process.exit(1);
}
console.log("\ncheck: ok");
