// Walkthrough v2: schema, stage frames, markup and the widget engines.
// Run with `npm test` (node --test with type stripping).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { accepts, runDfa } from "./fa.ts";
import { lex, tokenText } from "./lexer.ts";
import { parseInline } from "./markup.ts";
import { flatScenes, layoutTree } from "./model.ts";
import { compileRegex, RegexError, testInput } from "./regex.ts";
import { parseWalk, WalkError } from "./schema.ts";
import { initialState, revealFrames, stateAt } from "./stage-state.ts";
import type { Move, Walk } from "./types.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtureRaw = JSON.parse(fs.readFileSync(path.join(here, "fixture.walk.json"), "utf8")) as unknown;

test("the fixture is valid and covers every scene kind, move, stage and widget", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const scenes = walk.concepts.flatMap((c) => c.scenes);
  const kinds = new Set(scenes.map((s) => s.kind));
  for (const k of ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"]) assert.ok(kinds.has(k as never), `scene kind ${k}`);
  const moves = new Set(scenes.flatMap((s) => s.reveals.flatMap((r) => (r.moves ?? []).map((m) => m.do))));
  for (const m of ["appear", "dim", "undim", "mark", "unmark", "hide", "group", "fly", "trace", "arrow", "set"]) assert.ok(moves.has(m as Move["do"]), `move ${m}`);
  const stages = new Set(scenes.map((s) => s.stage.kind));
  for (const k of ["elements", "automaton", "table", "tree"]) assert.ok(stages.has(k as never), `stage ${k}`);
  const widgets = new Set(scenes.flatMap((s) => (s.widget ? [s.widget.kind] : [])));
  for (const k of ["tokenizer", "regex", "dfa", "grammar"]) assert.ok(widgets.has(k as never), `widget ${k}`);
  assert.equal(flatScenes(walk.concepts).length, scenes.length);
});

test("the real block 01 walk.json validates when present", (t) => {
  const file = path.join(here, "..", "..", "..", "lessons", "b01-foundations", "walk.json");
  if (!fs.existsSync(file)) { t.skip("lessons/b01-foundations/walk.json not written yet"); return; }
  const side = path.join(path.dirname(file), "walk-data.json");
  const sideData = fs.existsSync(side) ? JSON.parse(fs.readFileSync(side, "utf8")) : undefined;
  parseWalk(JSON.parse(fs.readFileSync(file, "utf8")), "lessons/b01-foundations", sideData);
});

test("schema errors name the place and every problem", () => {
  const bad = structuredClone(fixtureRaw) as Walk;
  bad.concepts[0]!.scenes[0]!.reveals[0]!.moves = [{ do: "mark", ids: ["nope"] }];
  bad.concepts[0]!.scenes[1]!.id = "tok-why";
  try {
    parseWalk(bad, "bad");
    assert.fail("should throw");
  } catch (error) {
    assert.ok(error instanceof WalkError);
    assert.ok(error.problems.some((p) => p.includes(`"nope" is not on this scene's stage`)), error.message);
    assert.ok(error.problems.some((p) => p.includes(`duplicate scene id "tok-why"`)), error.message);
  }
  const shape = structuredClone(fixtureRaw) as Record<string, unknown>;
  (shape.concepts as { scenes: { reveals: unknown[] }[] }[])[0]!.scenes[0]!.reveals = [];
  assert.throws(() => parseWalk(shape, "shape"), /concepts\[0\]\(tokens\)\.scenes\[0\]\(tok-why\)\.reveals/);
});

test("stage frames: group folds characters into the chip; fly lands on the slot", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const build = walk.concepts[0]!.scenes.find((s) => s.id === "tok-build")!;
  const s2 = stateAt(build, 2, walk.data);
  assert.equal(s2.items["c0"]!.hidden, true);
  assert.equal(s2.items["chip-newval"]!.hidden, false);
  const s3 = stateAt(build, 3, walk.data);
  const slot = (build.stage as { items: { id: string; x: number; y: number }[] }).items.find((e) => e.id === "slot-1")!;
  assert.deepEqual([s3.items["chip-newval"]!.x, s3.items["chip-newval"]!.y], [slot.x, slot.y]);
  assert.equal(s3.items["slot-1"]!.hidden, true, "a filled slot hides its outline");
  assert.equal(s3.items["chip-newval"]!.text, "⟨id, 1⟩");
  const s5 = stateAt(build, 5, walk.data);
  assert.equal(s5.arrows.length, 1);
  assert.equal(s5.items["c6"]!.dim, false);
  // The timed frames end where stateAt ends, with and without reduced motion.
  const before = stateAt(build, 3, walk.data);
  for (const reduced of [false, true]) {
    const frames = revealFrames(before, build.reveals[4]!.moves, build.stage, walk.data, reduced);
    assert.deepEqual(frames.at(-1)!.state, stateAt(build, 4, walk.data));
  }
});

test("automaton trace lights the edge, then moves the state and reads the tape", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const why = walk.concepts[1]!.scenes[0]!;
  const start = initialState(why.stage, walk.data);
  assert.equal(start.trace.current, "q0");
  const frames = revealFrames(start, why.reveals[0]!.moves, why.stage, walk.data, false);
  assert.equal(frames[0]!.state.trace.current, "q0");
  const lit = frames.find((f) => f.state.trace.lit === "q0->q1");
  assert.ok(lit, "edge q0->q1 lights");
  assert.equal(lit.state.trace.pointer, "tape:0");
  const end = frames.at(-1)!.state;
  assert.equal(end.trace.current, "q0");
  assert.equal(end.trace.read, 2);
  assert.equal(stateAt(why, 1, walk.data).trace.read, 3);
  const reduced = revealFrames(start, why.reveals[0]!.moves, why.stage, walk.data, true);
  assert.ok(reduced.every((f) => f.ms === 140));
});

test("markup: marks, code inside marks, unclosed markers", () => {
  assert.deepEqual(parseInline("a **lexeme** b"), [
    { t: "text", text: "a " }, { t: "mark", kind: "term", children: [{ t: "text", text: "lexeme" }], raw: "lexeme" }, { t: "text", text: " b" },
  ]);
  const nodes = parseInline("==the `**x**` cell== and [[exam]] and `a|b`");
  assert.equal(nodes[0]!.t, "mark");
  assert.deepEqual((nodes[0] as { children: unknown[] }).children[1], { t: "code", text: "**x**" });
  assert.deepEqual(nodes.at(-1), { t: "code", text: "a|b" });
  assert.deepEqual(parseInline("2 ** 3"), [{ t: "text", text: "2 ** 3" }]);
  assert.equal(parseInline("!!trap!! ++why++").filter((n) => n.t === "mark").length, 2);
});

test("lexer: the block 01 lines (as lessons/b01-foundations/verify.py)", () => {
  const toks = (s: string) => lex(s).lexemes.filter((l) => l.kind !== "ws").map(tokenText);
  assert.deepEqual(toks("newval = oldval + 12"), ["⟨id, 1⟩", "⟨assign, –⟩", "⟨id, 2⟩", "⟨add, –⟩", "⟨num, 12⟩"]);
  assert.deepEqual(toks("if x1 <= 3.5 then y"), ["⟨if, –⟩", "⟨id, 1⟩", "⟨relop, LE⟩", "⟨num, 3.5⟩", "⟨then, –⟩", "⟨id, 2⟩"]);
  assert.deepEqual(toks("iffy"), ["⟨id, 1⟩"]);
  assert.deepEqual(toks("a<=b"), ["⟨id, 1⟩", "⟨relop, LE⟩", "⟨id, 2⟩"]);
  assert.deepEqual(toks("x = 2.5E1;"), ["⟨id, 1⟩", "⟨assign, –⟩", "⟨num, 2.5E1⟩", "⟨semi, –⟩"]);
  assert.deepEqual(toks("12."), ["⟨num, 12⟩", "⟨error, –⟩"]);
  assert.deepEqual(toks("1E"), ["⟨num, 1⟩", "⟨id, 1⟩"]);
  assert.deepEqual(toks("(a - b) * c / 4"), ["⟨lparen, –⟩", "⟨id, 1⟩", "⟨sub, –⟩", "⟨id, 2⟩", "⟨rparen, –⟩", "⟨mul, –⟩", "⟨id, 3⟩", "⟨div, –⟩", "⟨num, 4⟩"]);
  const bad = lex("new@val = oldval + 12");
  assert.deepEqual(bad.errors.map((e) => [e.text, e.start]), [["@", 3]]);
  assert.deepEqual(bad.symbols, ["new", "val", "oldval"]);
});

test("regex: anchored, course syntax, classes, ε and errors", () => {
  const num = compileRegex("[0-9]+(\\.[0-9]+)?");
  assert.deepEqual(["12", "3.14", "0", ".5", "12.", "", "1E"].map((s) => num.test(s)), [true, true, true, false, false, false, false]);
  const star = compileRegex("[0-9]*(\\.[0-9]+)?");
  assert.equal(star.test(testInput("ε")), true);
  const r = compileRegex("ab*|c");
  assert.deepEqual(["a", "abbb", "c", "abab", "ac", ""].map((s) => r.test(s)), [true, true, true, false, false, false]);
  assert.equal(compileRegex("(ab)*").test("abab"), true);
  assert.equal(compileRegex("a | b").test("b"), true);
  assert.equal(compileRegex("(a|ε)b").test("b"), true);
  assert.equal(compileRegex("[a-zA-Z]([a-zA-Z]|[0-9])*").test("x1"), true);
  assert.equal(compileRegex("[a-zA-Z]([a-zA-Z]|[0-9])*").test("1x"), false);
  assert.equal(compileRegex("(a*)*b").test("a".repeat(40)), false);
  for (const badPattern of ["(ab", "ab)", "*a", "[0-9", "[9-0]", "a\\"]) assert.throws(() => compileRegex(badPattern), RegexError, badPattern);
});

test("dfa stepping: ends in abb", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const m = walk.data!.machines!["abb"]!;
  assert.deepEqual(runDfa(m, "aabb").map((s) => s.state), ["q0", "q1", "q1", "q2", "q3"]);
  assert.equal(accepts(m, "aabb"), true);
  assert.equal(accepts(m, "abba"), false);
  const stuck = runDfa(m, "abx");
  assert.equal(stuck.at(-1)!.state, null);
  assert.equal(stuck.at(-1)!.stuckOn, "x");
});

test("tree layout keeps parents over children", () => {
  const nodes = layoutTree({ label: "|", children: [{ label: "a" }, { label: "b" }] });
  assert.equal(nodes[0]!.x, (nodes[1]!.x + nodes[2]!.x) / 2);
  assert.ok(nodes[1]!.y > nodes[0]!.y);
});
