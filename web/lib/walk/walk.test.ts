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
import { fitTable, flatScenes, layoutTree, stackWidth, TABLE_BOX, wrapLines } from "./model.ts";
import { compileRegex, RegexError, testInput } from "./regex.ts";
import { stackTop, tokenizeInput } from "./trace.ts";
import { parseWalk, WalkError } from "./schema.ts";
import { initialState, revealFrames, stateAt } from "./stage-state.ts";
import type { AnalysisOk, GrammarEngine } from "../grammar-engine.d.ts";
import type { Move, Walk } from "./types.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtureRaw = JSON.parse(fs.readFileSync(path.join(here, "fixture.walk.json"), "utf8")) as unknown;

test("the fixture is valid and covers every scene kind, move, stage and widget", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const scenes = walk.concepts.flatMap((c) => c.scenes);
  const kinds = new Set(scenes.map((s) => s.kind));
  for (const k of ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"]) assert.ok(kinds.has(k as never), `scene kind ${k}`);
  const moves = new Set(scenes.flatMap((s) => s.reveals.flatMap((r) => (r.moves ?? []).map((m) => m.do))));
  for (const m of ["appear", "dim", "undim", "mark", "unmark", "hide", "group", "fly", "trace", "active", "arrow", "set", "copy", "tone", "push", "pop"]) assert.ok(moves.has(m as Move["do"]), `move ${m}`);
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

test("active sets the NFA's current set on automaton stages only, and [] clears it", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const exam = walk.concepts.flatMap((c) => c.scenes).find((s) => s.id === "fa-exam")!;
  assert.deepEqual(initialState(exam.stage, walk.data).trace.active, []);
  assert.deepEqual(stateAt(exam, 1, walk.data).trace.active, ["q0", "q1"]);
  assert.deepEqual(stateAt(exam, 2, walk.data).trace.active, []);
  // timed frames end where stateAt ends
  const frames = revealFrames(stateAt(exam, 0, walk.data), exam.reveals[1]!.moves, exam.stage, walk.data, false);
  assert.deepEqual(frames.at(-1)!.state, stateAt(exam, 1, walk.data));

  const withMove = (move: unknown, sceneId: string) => {
    const bad = structuredClone(fixtureRaw) as Walk;
    const scene = bad.concepts.flatMap((c) => c.scenes).find((s) => s.id === sceneId)!;
    scene.reveals[0]!.moves = [move as Move];
    return bad;
  };
  const problems = (raw: unknown) => {
    try { parseWalk(raw, "bad"); return []; } catch (error) { assert.ok(error instanceof WalkError); return error.problems; }
  };
  assert.ok(problems(withMove({ do: "active", ids: ["q9"] }, "fa-exam")).some((p) => p.includes(`"q9" is not a state of machine "abb"`)));
  assert.ok(problems(withMove({ do: "active", ids: ["q0->q1"] }, "fa-exam")).some((p) => p.includes("is not a state")), "edges are not states");
  assert.ok(problems(withMove({ do: "active", ids: ["q0", "q0"] }, "fa-exam")).some((p) => p.includes("listed twice")));
  assert.ok(problems(withMove({ do: "active", ids: ["c0"] }, "tok-build")).some((p) => p.includes("active works on an automaton stage only")));
  assert.deepEqual(problems(withMove({ do: "active", ids: [] }, "fa-exam")), []);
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

// ---------------------------------------------------------------- engine 2 features

const sceneOf = (walk: Walk, id: string) => walk.concepts.flatMap((c) => c.scenes).find((s) => s.id === id)!;

test("every walk.json in lessons/ still validates", () => {
  const lessons = path.join(here, "..", "..", "..", "lessons");
  for (const dir of fs.readdirSync(lessons)) {
    const file = path.join(lessons, dir, "walk.json");
    if (!fs.existsSync(file)) continue;
    const side = path.join(lessons, dir, "walk-data.json");
    parseWalk(JSON.parse(fs.readFileSync(file, "utf8")), dir, fs.existsSync(side) ? JSON.parse(fs.readFileSync(side, "utf8")) : undefined);
  }
});

test("table fit: small tables stay classic; LL(1) 5×6 and SLR 12×9 fit without scaling", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const t = walk.data!.tables!;
  assert.deepEqual(fitTable(t["delta"]!), { mode: "classic" });
  const ll = fitTable(t["ll1"]!, { reason: true });
  assert.equal(ll.mode, "fit");
  if (ll.mode === "fit") {
    assert.ok(ll.font >= TABLE_BOX.minFont && ll.font < 32, `LL(1) font ${ll.font}`);
    assert.equal(ll.overflow, false);
    assert.ok(ll.width <= TABLE_BOX.w);
  }
  const slr = fitTable(t["slr"]!, { reason: true });
  assert.equal(slr.mode, "fit");
  if (slr.mode === "fit") {
    assert.equal(slr.overflow, false, `SLR ${slr.width}×${slr.height} at ${slr.font}`);
    assert.ok(slr.height <= TABLE_BOX.h - TABLE_BOX.reasonH);
    assert.ok(slr.font >= TABLE_BOX.minFont);
  }
  const wrap = fitTable(t["wrap"]!, { reason: true });
  assert.ok(wrap.mode === "fit" && wrap.font === TABLE_BOX.minFont && wrap.caps.some((c) => c !== null) && !wrap.overflow, JSON.stringify(wrap));
  assert.equal(wrapLines("E′ → + T E′", 6), 2);
  assert.equal(wrapLines("a\nb", null), 2);
});

test("schema: group spans must cover the columns; table stage ids include groups and reason", () => {
  const bad = structuredClone(fixtureRaw) as Walk;
  bad.data!.tables!["slr"]!.groups = [{ label: "ACTION", span: 6 }, { label: "GOTO", span: 2 }];
  assert.throws(() => parseWalk(bad, "bad"), /group spans add up to 8 for 9 columns/);
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const s = stateAt(sceneOf(walk, "e2-ll1"), -1, walk.data);
  assert.equal(s.items["F:("]!.dim, true, "stage.dimmed");
  assert.ok(s.items["reason"]);
  const after = stateAt(sceneOf(walk, "e2-ll1"), 1, walk.data);
  assert.equal(after.items["T′:*"]!.tone, "trap");
  assert.match(after.items["reason"]!.text!, /conflict/);
});

test("copy leaves the original and lands the duplicate; tone and dimmed", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const scene = sceneOf(walk, "e2-elements");
  const s0 = stateAt(scene, -1, walk.data);
  assert.equal(s0.items["faded"]!.dim, true, "dimmed: true starts at 40%");
  const s1 = stateAt(scene, 0, walk.data);
  assert.deepEqual([s1.items["plus-copy"]!.x, s1.items["plus-copy"]!.y], [500, 160]);
  assert.equal(s1.items["plus-copy"]!.copyOf, "src-plus");
  assert.equal(s1.items["src-plus"]!.x, undefined, "the original stays put");
  assert.equal(s1.items["slot-a"]!.hidden, true);
  const s2 = stateAt(scene, 1, walk.data);
  assert.deepEqual([s2.items["plus-2"]!.x, s2.items["plus-2"]!.y], [800, 270]);
  assert.equal(s2.items["plus-copy"]!.tone, "trap");
  // the copy starts on the source, then flies (two frames)
  const frames = revealFrames(s0, scene.reveals[0]!.moves, scene.stage, walk.data, false);
  assert.deepEqual([frames[0]!.state.items["plus-copy"]!.x, frames[0]!.state.items["plus-copy"]!.y], [200, 160]);
});

test("stack: push slides chips on the right, pop takes them off the top", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const scene = sceneOf(walk, "e2-elements");
  const s0 = stateAt(scene, -1, walk.data);
  assert.deepEqual(s0.items["stk"]!.chips, ["stk:0", "stk:1"]);
  assert.equal(s0.items["stk:1"]!.text, "E");
  const s2 = stateAt(scene, 2, walk.data);
  assert.deepEqual(s2.items["stk"]!.chips!.map((c) => s2.items[c]!.text), ["$", "E′", "T"]);
  assert.deepEqual(s2.items["stk"]!.chips, ["stk:0", "stk:2", "stk-T"]);
  assert.equal(s2.items["stk-T"]!.tone, "look");
  const s3 = stateAt(scene, 3, walk.data);
  assert.deepEqual(s3.items["stk"]!.chips, ["stk:0"]);
  assert.equal(s3.items["stk:0"]!.mark, true);
  for (const reduced of [false, true]) {
    const f = revealFrames(s2, scene.reveals[3]!.moves, scene.stage, walk.data, reduced);
    assert.deepEqual(f.at(-1)!.state, s3);
  }
  assert.ok(stackWidth(["$", "E′", "T"]) < 520);
  // push/pop must name a stack element; moves may name ids that copy/push create
  const bad = structuredClone(fixtureRaw) as Walk;
  sceneOf(bad, "e2-elements").reveals[2]!.moves!.push({ do: "pop", stack: "src-plus" });
  assert.throws(() => parseWalk(bad, "bad"), /"src-plus" is not a stack element/);
  const bad2 = structuredClone(fixtureRaw) as Walk;
  sceneOf(bad2, "e2-ll1").reveals[0]!.moves!.push({ do: "copy", id: "E:id", to: "E:(", as: "x" });
  assert.throws(() => parseWalk(bad2, "bad2"), /copy works on an elements stage only/);
});

test("grammar trace widget: fields validate; input tokenising", () => {
  const { walk } = parseWalk(fixtureRaw, "fixture");
  const w = sceneOf(walk, "e2-try-slr").widget!;
  assert.ok(w.kind === "grammar" && w.tab === "trace" && w.parser === "slr");
  const bad = structuredClone(fixtureRaw) as Record<string, unknown>;
  const scene = sceneOf(bad as unknown as Walk, "e2-try-slr");
  (scene.widget as { parser: string }).parser = "lr0";
  assert.throws(() => parseWalk(bad, "bad"), /parser/);
  const terms = ["+", "*", "(", ")", "id"];
  assert.deepEqual(tokenizeInput("id*id+id", terms), ["id", "*", "id", "+", "id"]);
  assert.deepEqual(tokenizeInput("id + ( id ) $", terms), ["id", "+", "(", "id", ")"]);
  assert.deepEqual(tokenizeInput("id#", terms), ["id", "#"]);
  assert.deepEqual(tokenizeInput("  ", terms), []);
  assert.equal(stackTop("$ E' T"), "T");
  assert.equal(stackTop("0 id 5"), "5");
});

test("grammar engine traces match the instructor's tables (stack top on the right)", () => {
  const box = { window: {} as { GrammarEngine?: GrammarEngine } };
  new Function("window", fs.readFileSync(path.join(here, "..", "..", "..", "assets", "grammar-engine.js"), "utf8"))(box.window);
  const E = box.window.GrammarEngine!;
  const ll = E.analyse("E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id") as AnalysisOk;
  assert.equal(ll.errors.length, 0);
  const rows = E.ll1Trace(ll.g, ll.ll, "id + id * id");
  assert.equal(rows[0]!.stack, "$ E");
  assert.equal(rows[1]!.stack, "$ E' T", "after E → T E′ the top (right) is T");
  assert.equal(rows.at(-1)!.kind, "acc");
  const lr = E.analyse("E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id") as AnalysisOk;
  assert.equal(lr.errors.length, 0);
  assert.equal(lr.lr0.states.length, 12);
  const t = E.lrTrace(lr.g, lr.lr0, lr.slr, tokenizeInput("id*id+id", lr.g.terminals).join(" "));
  assert.equal(t[0]!.action, "shift id, go to 5");
  assert.equal(t.at(-1)!.kind, "acc");
});
