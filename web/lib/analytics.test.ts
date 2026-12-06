// Compares lib/analytics.ts with the v1 code it ports. The functions are cut out of
// assets/hub.js itself and run in a vm with the same subject, quiz bank, progress
// fixtures and a seeded Math.random. Also covers the review ladder.
// Run: node --test lib/analytics.test.ts   (Node 22.18+, from web/)

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import vm from "node:vm";

import {
  blockStats, inputCorrect, missedFirst, nextStep, pickQuestions, readiness, summarizeResults, topicScope, topicStats, weakTopics,
  type AnalyticsHub, type AnalyticsLegacy, type SessionResult,
} from "./analytics.ts";
import { loadNotes, loadQuestions, loadSubjects, repoRoot } from "./content/load.ts";
import type { Question, Subject } from "./content/types.ts";
import { applyReview, dueAt, dueIds, nextDue, cleanReview, SITTING_GAP_MS } from "./progress/review.ts";

// ------------------------------------------------------------------ hub.js extraction

const HUB = fs.readFileSync(path.join(repoRoot(), "assets", "hub.js"), "utf8");

/** Source of `function name(...) {...}` or `const name = ...;` from hub.js, by bracket matching. */
function cut(name: string): string {
  const fn = HUB.indexOf(`function ${name}(`);
  const cst = HUB.search(new RegExp(`const ${name} = `));
  const start = fn >= 0 ? fn : cst;
  assert.ok(start >= 0, `hub.js has no ${name}`);
  let depth = 0;
  let seenBody = false;
  let quote: string | null = null;
  for (let i = start; i < HUB.length; i++) {
    const c = HUB[i]!;
    if (quote) {
      if (c === "\\") { i++; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") { quote = c; continue; }
    if (c === "/" && HUB[i + 1] === "/") { i = HUB.indexOf("\n", i); continue; }
    if ("({[".includes(c)) { depth++; if (c === "{") seenBody = true; }
    if (")}]".includes(c)) depth--;
    if (depth === 0) {
      if (fn === start && seenBody && c === "}") return HUB.slice(start, i + 1);
      if (fn !== start && c === ";") return HUB.slice(start, i + 1);
    }
  }
  throw new Error(`unterminated ${name}`);
}

const PORTED = ["slugify", "pct", "shuffle", "questions", "topicStats", "blockStats", "PRIORITY_ORDER", "nextStep", "pickQuestions", "norm", "inputCorrect"];

interface HubSandbox {
  topicStats: (s: Subject) => HubRow[];
  blockStats: (s: Subject, b: Subject["blocks"][number], rows: HubRow[]) => Record<string, unknown> & { topics: HubRow[] };
  nextStep: (s: Subject, rows: HubRow[]) => Record<string, unknown> & { block?: { id: string } };
  pickQuestions: (s: Subject, scope: string) => Question[];
  inputCorrect: (q: Question, v: string) => boolean;
  __set: (st: AnalyticsHub, lg: AnalyticsLegacy, seed: number) => void;
}
type HubRow = { block: { id: string }; topic: string } & Record<string, unknown>;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hubSandbox(bank: Question[], notes: Record<string, Record<string, true>>): HubSandbox {
  const box: Record<string, unknown> = { window: { QUIZ_BANK: bank }, NOTES: notes, mulberry32 };
  vm.createContext(box);
  vm.runInContext(`
    let __st, __lg;
    const state = () => __st;
    const legacy = () => __lg;
    ${PORTED.map(cut).join("\n")}
    this.topicStats = topicStats; this.blockStats = blockStats; this.nextStep = nextStep;
    this.pickQuestions = pickQuestions; this.inputCorrect = inputCorrect;
    this.__set = (st, lg, seed) => { __st = st; __lg = lg; Math.random = mulberry32(seed); };
  `, box, { filename: "hub.js (extracted)" });
  return box as unknown as HubSandbox;
}

// ------------------------------------------------------------------ fixtures

function fixture(subject: Subject, bank: Question[], seed: number, density: number): { st: AnalyticsHub; lg: AnalyticsLegacy } {
  const r = mulberry32(seed * 7919 + 1);
  const answers: AnalyticsHub["answers"] = {};
  for (const q of bank) {
    if (r() > density) continue;
    const first = r() < 0.6;
    const c = r();
    answers[q.id] = { first, conf: c < 0.45 ? "sure" : c < 0.85 ? "guess" : null };
  }
  const read: Record<string, number> = {};
  for (const b of subject.blocks) if (r() < density) read[b.slug] = 1_700_000_000_000;
  const completed: Record<string, boolean> = {};
  for (const b of subject.blocks) for (const l of b.lessons) if (l.legacy && r() < density / 2) completed[l.legacy] = r() < 0.8;
  return { st: { read, answers }, lg: { completed } };
}

/** Values made in the vm have foreign prototypes, which deepStrictEqual rejects: normalise both sides. */
const plain = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
/** Rows without the block object (compared by id). */
const flat = (rows: { block: { id: string } }[]) => plain(rows.map(({ block, ...rest }) => ({ block: block.id, ...rest })));

const subjects = loadSubjects();
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const DENSITIES = [0, 0.15, 0.5, 0.9, 1];

for (const subject of subjects) {
  const bank = loadQuestions(subject.id);
  const noteSlugs = new Set(loadNotes(subject.id).map((n) => n.slug));
  const hub = hubSandbox(bank, { [subject.id]: Object.fromEntries([...noteSlugs].map((s) => [s, true as const])) });
  const scopes = [
    "mixed", "weak",
    ...subject.blocks.map((b) => `block-${b.id}`),
    ...new Set(bank.map((q) => topicScope(q.block, q.topic))),
  ];

  describe(`analytics matches hub.js: ${subject.id} (${bank.length} questions)`, () => {
    it("has a quiz bank to compare", () => assert.ok(bank.length > 0));

    for (const density of DENSITIES) {
      it(`topicStats, blockStats, weak list and readiness (density ${density})`, () => {
        for (const seed of SEEDS) {
          const { st, lg } = fixture(subject, bank, seed, density);
          hub.__set(st, lg, seed);
          const theirs = hub.topicStats(subject);
          const ours = topicStats(subject, bank, st, lg);
          assert.deepEqual(flat(ours), flat(theirs), `topicStats seed ${seed}`);
          for (const b of subject.blocks) {
            const t = hub.blockStats(subject, b, theirs);
            const o = blockStats(subject, b, ours, bank, st, lg, noteSlugs.has(b.slug));
            assert.deepEqual(plain({ ...o, topics: flat(o.topics) }), plain({ ...t, topics: flat(t.topics) }), `blockStats ${b.id} seed ${seed}`);
          }
          // hub.js renderDashboard's inline weak list and summary counts
          const theirWeak = theirs.filter((t) => t.status === "weak" || t.confidentWrong)
            .sort((a, b) => ((b.confidentWrong as number) - (a.confidentWrong as number)) || ((a.acc as number) - (b.acc as number)));
          assert.deepEqual(flat(weakTopics(ours)), flat(theirWeak));
          const r = readiness(ours);
          assert.equal(r.covered, theirs.filter((t) => t.read || t.tried).length);
          assert.equal(r.practised, theirs.filter((t) => t.tried).length);
          assert.equal(r.mastered, theirs.filter((t) => t.status === "ok").length);
        }
      });

      it(`nextStep (density ${density})`, () => {
        for (const seed of SEEDS) {
          const { st, lg } = fixture(subject, bank, seed, density);
          hub.__set(st, lg, seed);
          const t = hub.nextStep(subject, hub.topicStats(subject));
          const o = nextStep(subject, topicStats(subject, bank, st, lg), bank, st, lg, (s) => noteSlugs.has(s));
          assert.deepEqual(plain({ ...o, block: o.block?.id }), plain({ ...t, block: t.block?.id }), `seed ${seed}`);
        }
      });

      it(`pickQuestions for every scope with the same random source (density ${density})`, () => {
        for (const seed of SEEDS.slice(0, 15)) {
          const { st, lg } = fixture(subject, bank, seed, density);
          for (const scope of scopes) {
            hub.__set(st, lg, seed);
            const theirs = plain(hub.pickQuestions(subject, scope).map((q) => q.id));
            const ours = pickQuestions(subject, scope, bank, st, lg, mulberry32(seed)).map((q) => q.id);
            assert.deepEqual(ours, theirs, `${scope} seed ${seed}`);
          }
        }
      });
    }

    it("inputCorrect agrees on every typed question (accepted, spaced, reordered, wrong)", () => {
      for (const q of bank) {
        if (q.type !== "input") continue;
        const tries = [...q.accept, ...q.accept.map((a) => ` ${a.toUpperCase()} `), ...q.accept.map((a) => a.split(",").reverse().join(", ")), "", "zz", `${q.accept[0]}x`];
        for (const v of tries) assert.equal(inputCorrect(q, v), hub.inputCorrect(q, v), `${q.id} "${v}"`);
      }
    });
  });
}

// ------------------------------------------------------------------ results

describe("summarizeResults and missedFirst", () => {
  const q = (id: string, topic: string) => ({ id, block: "06", topic });
  const results: SessionResult[] = [
    { q: q("a", "SLR"), first: true, conf: "sure" },
    { q: q("b", "SLR"), first: false, conf: "guess" },
    { q: q("c", "LR(0)"), first: false, conf: "sure" },
    { q: q("d", "LR(0)"), first: false, conf: null, revealed: true },
    { q: q("e", "CLR"), first: true, conf: "guess" },
  ];
  it("counts like hub.js renderResults", () => {
    const s = summarizeResults(results);
    assert.equal(s.right, 2);
    assert.equal(s.wrong, 3);
    assert.equal(s.sureWrong, 1);
    assert.equal(s.percent, 40);
    assert.deepEqual(s.rows.map((r) => [r.q.topic, r.right, r.n]), [["LR(0)", 0, 2], ["SLR", 1, 2], ["CLR", 1, 1]]);
  });
  it("lists sure-but-wrong first", () => {
    assert.deepEqual(missedFirst(results).map((r) => r.q.id), ["c", "b", "d"]);
  });
});

// ------------------------------------------------------------------ review ladder

describe("review ladder", () => {
  const t0 = new Date(2026, 11, 6, 15, 0).getTime();
  it("a miss enters at rung 0, due in 10 minutes", () => {
    const s = applyReview({}, "q1", false, t0);
    assert.deepEqual(s, { q1: { rung: 0, due: t0 + 600_000 } });
    assert.deepEqual(dueIds(s, t0 + 599_999), []);
    assert.deepEqual(dueIds(s, t0 + 600_000), ["q1"]);
    assert.equal(nextDue(s, t0), t0 + 600_000);
  });
  it("a right answer before it is due changes nothing; when due it climbs, then graduates", () => {
    let s = applyReview({}, "q1", false, t0);
    assert.equal(applyReview(s, "q1", true, t0 + 60_000), s);
    const t1 = t0 + 700_000;
    s = applyReview(s, "q1", true, t1);
    assert.deepEqual(s.q1, { rung: 1, due: t1 + SITTING_GAP_MS });
    const t2 = t1 + SITTING_GAP_MS;
    s = applyReview(s, "q1", true, t2);
    assert.equal(s.q1!.rung, 2);
    assert.equal(s.q1!.due, new Date(2026, 11, 7, 4, 0).getTime());
    s = applyReview(s, "q1", true, s.q1!.due);
    assert.deepEqual(s, {});
  });
  it("a miss on any rung drops back to rung 0", () => {
    const s = applyReview({ q1: { rung: 2, due: t0 } }, "q1", false, t0);
    assert.deepEqual(s.q1, { rung: 0, due: t0 + 600_000 });
  });
  it("next day is the next 04:00, at least 8 hours away", () => {
    assert.equal(dueAt(2, new Date(2026, 11, 6, 23, 0).getTime()), new Date(2026, 11, 7, 7, 0).getTime());
    assert.equal(dueAt(2, new Date(2026, 11, 7, 1, 0).getTime()), new Date(2026, 11, 7, 9, 0).getTime());
    assert.equal(dueAt(2, new Date(2026, 11, 6, 9, 0).getTime()), new Date(2026, 11, 7, 4, 0).getTime());
  });
  it("cleanReview drops malformed entries", () => {
    assert.deepEqual(cleanReview({ a: { rung: 1, due: 5 }, b: { rung: 9, due: 5 }, c: null, d: { rung: 0 } }), { a: { rung: 1, due: 5 } });
    assert.deepEqual(cleanReview("x"), {});
  });
});
