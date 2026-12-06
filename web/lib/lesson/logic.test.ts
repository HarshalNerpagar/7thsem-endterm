// Run: node --test lib/lesson/logic.test.ts   (from web/; Node >= 22.18 strips the types)
// Optional: STUDY_REPO_ROOT=/path/to/checkout to test another checkout's lessons.
//
// Compares the v2 port in logic.ts with the v1 functions read straight from
// assets/course-topic.js, on every predict and check in every lessons/*/lesson.js.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";

import { LEGACY_TOPICS } from "../legacy-topics.ts";
import * as v2 from "./logic.ts";

const repo = process.env.STUDY_REPO_ROOT ? path.resolve(process.env.STUDY_REPO_ROOT) : path.resolve(import.meta.dirname, "..", "..", "..");

// ---------------------------------------------------------------- v1 functions from source

function extractFunction(source: string, name: string): string {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `v1 ${name} not found`);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`unbalanced ${name}`);
}

type V1 = Pick<typeof v2, "optionOrder" | "canonical" | "typedMatches" | "score">;
const v1Source = fs.readFileSync(path.join(repo, "assets", "course-topic.js"), "utf8");
const v1 = vm.runInNewContext(
  ["optionOrder", "canonical", "typedMatches", "score"].map((n) => extractFunction(v1Source, n)).join("\n")
    + "\n({ optionOrder, canonical, typedMatches, score });",
  {},
) as V1;

// ---------------------------------------------------------------- lessons

interface RawLesson {
  steps: { predict?: v2.PredictLike & { correct?: number; prompt: string } }[];
  checks?: (v2.CheckLike & { skill: string })[];
}

const topicByFolder = new Map<string, string>(Object.entries(LEGACY_TOPICS).map(([topic, folder]) => [folder, topic]));
const lessonFiles = fs.readdirSync(path.join(repo, "lessons"))
  .flatMap((dir) => ["lesson.js", "basics-lesson.js"].map((file) => path.join(repo, "lessons", dir, file)))
  .filter((file) => fs.existsSync(file));

function loadLesson(file: string): RawLesson {
  const box: Record<string, unknown> = {};
  box.window = box;
  vm.runInNewContext(fs.readFileSync(file, "utf8"), box, { filename: file });
  return JSON.parse(JSON.stringify(box.courseLesson)) as RawLesson;
}

function topicFor(file: string): string {
  const folder = path.basename(path.dirname(file));
  if (path.basename(file) === "basics-lesson.js") return "automata-basics";
  return topicByFolder.get(folder) ?? folder;
}

// ---------------------------------------------------------------- answer candidates

function textVariants(values: string[]): string[] {
  const out = new Set<string>(["", " ", "x", "0", "{}", "{ }"]);
  for (const v of values) {
    out.add(v); out.add(v.toUpperCase()); out.add(v.toLowerCase());
    out.add(` ${v} `); out.add(v.replace(/\s+/g, "")); out.add(v.replace(/\s+/g, "  "));
    out.add(v.replace(/,/g, " , ")); out.add(v.replace(/\s*([{},])\s*/g, "$1"));
    out.add(v.slice(0, -1)); out.add(`${v}x`);
    const set = /^\{(.*)\}$/.exec(v.trim());
    if (set) out.add(`{${set[1]!.split(",").reverse().join(", ")}}`);
  }
  return [...out];
}

function optionCandidates(count: number, correct: unknown): v2.Answer[] {
  const out: v2.Answer[] = [undefined, [], correct as v2.Answer];
  for (let i = 0; i < count; i++) { out.push(i, [i], String(i)); }
  for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) { out.push([i, j], [j, i]); }
  if (count <= 6) out.push(Array.from({ length: count }, (_, i) => i));
  return out;
}

// ---------------------------------------------------------------- tests

test("found the lesson files", () => {
  assert.ok(lessonFiles.length >= 14, `only ${lessonFiles.length} lesson files under ${repo}/lessons`);
  console.log(`# ${lessonFiles.length} lesson files under ${repo}/lessons`);
});

let predictOrders = 0;
let checkOrders = 0;
let scored = 0;
let typed = 0;

for (const file of lessonFiles) {
  const rel = path.relative(repo, file);
  const topic = topicFor(file);
  const lesson = loadLesson(file);

  test(`${rel}: predict option order and typed matching`, () => {
    lesson.steps.forEach((step, index) => {
      const p = step.predict;
      if (!p) return;
      const n = index + 1;
      if (Array.isArray(p.options)) {
        const seed = `${topic}:p:${n}`;
        const order = v2.optionOrder(p.options, seed);
        assert.deepEqual(order, v1.optionOrder(p.options, seed), `${rel} step ${n} order`);
        assert.deepEqual([...order].sort((a, b) => a - b), p.options.map((_, i) => i), `${rel} step ${n} permutation`);
        predictOrders++;
      }
      if (p.answer !== undefined && p.answer !== null) {
        const accepted = Array.isArray(p.answer) ? p.answer : [p.answer];
        for (const given of textVariants([...accepted, ...Object.keys(p.wrong ?? {})])) {
          assert.equal(v2.canonical(given, p), v1.canonical(given, p), `${rel} step ${n} canonical ${JSON.stringify(given)}`);
          assert.equal(v2.typedMatches(p, given, p.answer), v1.typedMatches(p, given, p.answer),
            `${rel} step ${n} typed ${JSON.stringify(given)}`);
          for (const wrong of Object.keys(p.wrong ?? {})) {
            assert.equal(v2.typedMatches(p, given, wrong), v1.typedMatches(p, given, wrong));
          }
          typed++;
        }
        for (const answer of accepted) assert.ok(v2.typedMatches(p, answer, p.answer), `${rel} step ${n}: own answer ${answer} must match`);
      }
    });
  });

  test(`${rel}: check option order and score()`, () => {
    (lesson.checks ?? []).forEach((check, index) => {
      const n = index + 1;
      if (Array.isArray(check.options)) {
        const seed = `${topic}:q:${n}`;
        assert.deepEqual(v2.optionOrder(check.options, seed), v1.optionOrder(check.options, seed), `${rel} q${n} order`);
        checkOrders++;
        for (const value of optionCandidates(check.options.length, check.correct)) {
          assert.equal(v2.score(check, value), v1.score(check, value), `${rel} q${n} score ${JSON.stringify(value)}`);
          scored++;
        }
      } else {
        const correct = (Array.isArray(check.correct) ? check.correct : [check.correct]).map(String);
        for (const value of textVariants(correct)) {
          assert.equal(v2.score(check, value), v1.score(check, value), `${rel} q${n} score ${JSON.stringify(value)}`);
          scored++;
        }
      }
      assert.ok(v2.score(check, check.correct as v2.Answer) || !Array.isArray(check.correct) || !check.options,
        `${rel} q${n}: the stored correct answer must score`);
    });
  });
}

test("totals", () => {
  console.log(`# compared ${predictOrders} predict orders, ${checkOrders} check orders, ${scored} score() calls, ${typed} typed answers`);
  assert.ok(predictOrders > 100 && checkOrders > 100 && scored > 1000 && typed > 100);
});

// ---------------------------------------------------------------- helpers

test("keepFor carries forward and '' clears", () => {
  const steps = [{}, { keep: "A" }, {}, { keep: "" }, {}, { keep: "B" }];
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => v2.keepFor(steps, n)), ["", "A", "A", "", "", "B"]);
});

test("chapterIndexFor and real chapter times", () => {
  const chapters = [{ step: 1, time: 0 }, { step: 4, time: 30 }, { step: 9, time: 70 }];
  assert.deepEqual([1, 3, 4, 8, 9, 20].map((n) => v2.chapterIndexFor(chapters, n)), [0, 0, 1, 1, 2, 2]);
  assert.ok(v2.chapterHasRealTime(chapters, 0) && v2.chapterHasRealTime(chapters, 2));
  assert.ok(!v2.chapterHasRealTime([{ time: 0 }, { time: 0 }], 0));
  assert.equal(v2.chapterAtTime(chapters, 45), 1);
});

test("predictStatus reads old { first } records", () => {
  assert.equal(v2.predictStatus({ first: true }), "first");
  assert.equal(v2.predictStatus({ first: false }), "helped");
  assert.equal(v2.predictStatus({ first: false, tries: 0, skipped: true }), "shown");
  assert.equal(v2.predictStatus(null), "open");
});

test("hasFixedDarkBoard ignores var() fallbacks", () => {
  assert.ok(!v2.hasFixedDarkBoard(['<text fill="var(--graph-signal, #ffcc92)">']));
  assert.ok(v2.hasFixedDarkBoard(['<circle fill="#122536">']));
});
