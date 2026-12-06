// Verifies lessons/08-runtime/walk.json (walkthrough v2, block 09: runtime and code generation).
//   node lessons/08-runtime/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7 (plus the engine's copy / tone / push / pop / stack
//     extensions), ids, move references, layout overlap after every reveal (copies included), stack widths,
//     and arrow segments that must not cross unrelated elements;
// (b) recomputes every fact with small interpreters: the recursive q(3) and factorial f(4) call stacks,
//     control and access links, parameter passing (value, reference, copy-restore, name), a first-fit heap,
//     the naive TAC → MIPS-like mapping and a machine simulator, liveness, interference, Chaitin simplify,
//     spilling and colouring, the final register-panel states, and a stack VM with backpatching;
// (c) lints the text rules of spec §3–§4.
// Exit code 1 if any error. Warnings do not fail.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const walk = JSON.parse(readFileSync(join(here, "walk.json"), "utf8"));

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const counts = { a: 0, b: 0, c: 0, arrows: 0 };

const scenes = walk.concepts.flatMap((c) => c.scenes.map((s) => ({ ...s, concept: c })));
const sceneById = Object.fromEntries(scenes.map((s) => [s.id, s]));
const LEGACY_MAX = 54; // steps in the old lessons/08-runtime/lesson.js

// =====================================================================
// (a) SCHEMA AND LAYOUT
// =====================================================================
const KINDS = ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"];
const EL_TYPES = ["text", "code", "chip", "box", "slot", "label", "char", "stack"];
const TONES = ["ink", "look", "reason", "trap", "exam", "muted"];
const MOVES = ["appear", "dim", "undim", "mark", "unmark", "hide", "group", "fly", "trace", "arrow", "set", "copy", "tone", "push", "pop"];

if (walk.version !== 2) err("walk", "version must be 2");
if (typeof walk.title !== "string" || !walk.title) err("walk", "title missing");
for (const [k, v] of Object.entries(walk.glossary || {})) if (typeof v !== "string" || !v) err("glossary", `"${k}" has no definition`);
if (walk.data) err("walk", "this block uses no data refs");

const seen = new Set();
const uniq = (id, where) => { if (seen.has(id)) err(where, `duplicate id "${id}"`); seen.add(id); };
for (const c of walk.concepts) {
  uniq(c.id, "concept");
  for (const f of ["id", "title", "examLine"]) if (typeof c[f] !== "string" || !c[f]) err(c.id, `concept.${f} missing`);
  for (const s of c.scenes) uniq(s.id, "scene");
}
if (walk.concepts.length < 8 || walk.concepts.length > 14) err("walk", `${walk.concepts.length} concepts; spec allows 8–14`);

function sizeOf(el, txt = el.text) {
  const n = Array.from(txt ?? "").length;
  switch (el.type) {
    case "char": return [el.w ?? 40, 52, 0];
    case "chip": return [el.w ?? Math.max(56, n * 18 + 28), 52, n * 18 + 16];
    case "code": return [el.w ?? n * 18 + 16, 48, n * 18];
    case "box": return [el.w ?? n * 12 + 40, 64, n * 12 + 24];
    case "slot": return [el.w ?? 120, 52, n * 18 + 16];
    case "text": return [el.w ?? n * 12, 34, n * 12];
    case "label": return [el.w ?? n * 10.5, 28, n * 10.5];
    case "stack": return [el.w ?? 360, 64, 0];
    default: return [0, 0, 0];
  }
}
const rect = (el) => { const [w, h] = sizeOf(el); return { x0: el.x - w / 2, x1: el.x + w / 2, y0: el.y - h / 2, y1: el.y + h / 2 }; };
const GAP = 2;
const overlaps = (a, b) => !(a.x1 + GAP <= b.x0 || b.x1 + GAP <= a.x0 || a.y1 + GAP <= b.y0 || b.y1 + GAP <= a.y0);
// stack chips (web/lib/walk/model.ts STACK)
const STACK = { chipH: 44, gap: 6, pad: 14, perChar: 15.6, minW: 44, extra: 22 };
const chipW = (t) => Math.max(STACK.minW, Array.from(t).length * STACK.perChar + STACK.extra);
const stackWidth = (texts) => STACK.pad + texts.reduce((n, t, i) => n + chipW(t) + (i ? STACK.gap : 0), 0) + STACK.pad;
// arrow anchors: a copy of web/components/walk/stage-elements.tsx anchor()
function anchorSeg(A, B) {
  const [aw, ah] = sizeOf(A), [bw, bh] = sizeOf(B);
  const a = { x: A.x - aw / 2, y: A.y - ah / 2 }, b = { x: B.x - bw / 2, y: B.y - bh / 2 };
  const ac = { x: A.x, y: A.y }, bc = { x: B.x, y: B.y };
  const vertical = Math.abs(bc.y - ac.y) >= (ah + bh) / 2 + 16;
  if (vertical) {
    const down = bc.y > ac.y;
    return { x1: ac.x, y1: down ? a.y + ah + 6 : a.y - 6, x2: bc.x, y2: down ? b.y - 10 : b.y + bh + 10 };
  }
  const right = bc.x > ac.x;
  return { x1: right ? a.x + aw + 6 : a.x - 6, y1: ac.y, x2: right ? b.x - 10 : b.x + bw + 10, y2: bc.y };
}

const revealStates = {}; // sceneId -> [Map after reveal 0, ...]
const finalStates = {};
const stackHistory = {}; // sceneId -> { stackId: [[texts after reveal 0], ...] }
for (const s of scenes) {
  const w = s.id;
  if (!KINDS.includes(s.kind)) err(w, `bad kind ${s.kind}`);
  if (typeof s.title !== "string" || !s.title) err(w, "title missing");
  if (!Array.isArray(s.reveals) || s.reveals.length < 1 || s.reveals.length > 6) err(w, `reveals must be 1–6 (has ${s.reveals?.length})`);
  if ((s.kind === "check") !== !!s.check) err(w, "check field must be present exactly when kind is check");
  if (s.widget) err(w, "this block has no widgets");
  if (s.legacyStep !== undefined && !(Number.isInteger(s.legacyStep) && s.legacyStep >= 1 && s.legacyStep <= LEGACY_MAX)) err(w, `legacyStep must be an old step 1–${LEGACY_MAX}`);
  if (s.legacyStep === undefined) warn(w, "no legacyStep");
  if (s.check) {
    const k = s.check;
    if (!k.prompt || !k.why) err(w, "check needs prompt and why");
    if (!k.options || !(Number.isInteger(k.answer) && k.answer >= 0 && k.answer < k.options.length)) err(w, "check answer index out of range");
    for (const key of Object.keys(k.wrong || {})) if (!(Number(key) >= 0 && Number(key) < k.options.length) || Number(key) === k.answer) err(w, `wrong["${key}"] is not a wrong option`);
    if (k.options && Object.keys(k.wrong || {}).length !== k.options.length - 1) warn(w, "not every wrong option has a reason");
  }
  const stage = s.stage;
  if (!stage || stage.kind !== "elements") { err(w, "this block uses elements stages only"); continue; }
  const els = new Map();
  const stacks = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!/^[A-Za-z0-9_.:-]+$/.test(el.id)) err(w, `element id ${el.id} has characters the schema rejects`);
    if (!EL_TYPES.includes(el.type)) err(w, `${el.id}: bad type ${el.type}`);
    if (el.tone && !TONES.includes(el.tone)) err(w, `${el.id}: bad tone ${el.tone}`);
    if (typeof el.text !== "string") err(w, `${el.id}: text must be a string`);
    if (typeof el.x !== "number" || typeof el.y !== "number" || el.x < 0 || el.x > 1000 || el.y < 0 || el.y > 600) err(w, `${el.id}: x, y must be inside the box`);
    els.set(el.id, { ...el, visible: !el.hidden });
    if (el.type === "stack") stacks.set(el.id, el.text.split(/\s+/).filter(Boolean));
  }
  const filled = new Set();
  const arrows = [];
  const need = (id, ctx) => { if (!els.has(id)) err(w, `${ctx} references missing element "${id}"`); return els.get(id); };
  const checkState = (lbl) => {
    const vis = [...els.values()].filter((e) => e.visible && !(e.type === "slot" && filled.has(e.id)));
    for (const e of vis) {
      const r = rect(e);
      if (r.x0 < 0 || r.x1 > 1000 || r.y0 < 0 || r.y1 > 600) err(w, `${lbl}: ${e.id} leaves the 1000x600 stage (${r.x0.toFixed(0)},${r.y0.toFixed(0)})–(${r.x1.toFixed(0)},${r.y1.toFixed(0)})`);
      const [wd, , nd] = sizeOf(e);
      if (nd > wd) err(w, `${lbl}: text of ${e.id} ("${e.text}") is wider than its w=${wd}`);
    }
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) if (overlaps(rect(vis[i]), rect(vis[j]))) err(w, `${lbl}: ${vis[i].id} overlaps ${vis[j].id}`);
    for (const [sid, chips] of stacks) { const e = els.get(sid); if (stackWidth(chips) > sizeOf(e)[0]) err(w, `${lbl}: stack ${sid} needs ${stackWidth(chips).toFixed(0)} px, w=${sizeOf(e)[0]}`); }
    // arrows: the drawn segment must not run through any other visible element
    for (const a of arrows) {
      const A = els.get(a.from), B = els.get(a.to);
      const g = anchorSeg(A, B);
      for (const e of vis) {
        if (e.id === a.from || e.id === a.to) continue;
        const r = rect(e);
        for (let t = 0.04; t <= 0.96; t += 0.02) {
          const x = g.x1 + (g.x2 - g.x1) * t, y = g.y1 + (g.y2 - g.y1) * t;
          if (x > r.x0 + 1 && x < r.x1 - 1 && y > r.y0 + 1 && y < r.y1 - 1) { err(w, `${lbl}: arrow ${a.from}→${a.to} crosses ${e.id}`); break; }
        }
      }
      if (Math.hypot(g.x2 - g.x1, g.y2 - g.y1) < 24) err(w, `${lbl}: arrow ${a.from}→${a.to} is too short to see`);
    }
  };
  const snap = () => new Map([...els].map(([k, v]) => [k, { ...v }]));
  const stackSnap = () => Object.fromEntries([...stacks].map(([k, v]) => [k, [...v]]));
  checkState("start");
  revealStates[w] = [];
  stackHistory[w] = [];
  (s.reveals || []).forEach((rv, ri) => {
    if (typeof rv.text !== "string" || !rv.text) err(w, `reveal ${ri + 1} has no text`);
    for (const m of rv.moves || []) {
      const ctx = `reveal ${ri + 1} ${m.do}`;
      if (!MOVES.includes(m.do)) { err(w, `${ctx}: unknown move`); continue; }
      if (["appear", "dim", "undim", "mark", "unmark", "hide"].includes(m.do)) {
        for (const id of m.ids || []) { const e = need(id, ctx); if (e) { if (m.do === "appear") e.visible = true; if (m.do === "hide") e.visible = false; } }
      } else if (m.do === "tone") {
        if (!TONES.includes(m.tone)) err(w, `${ctx}: bad tone`);
        for (const id of m.ids) { const e = need(id, ctx); if (e) e.tone = m.tone; }
      } else if (m.do === "fly") {
        const e = need(m.id, ctx), t = need(m.to, ctx);
        if (t && t.type !== "slot") err(w, `${ctx}: target ${m.to} is not a slot`);
        if (e && t) { e.x = t.x; e.y = t.y; e.visible = true; filled.add(t.id); }
      } else if (m.do === "copy") {
        const src = need(m.id, ctx);
        if (els.has(m.as)) err(w, `${ctx}: copy id ${m.as} already exists`);
        let to;
        if (Array.isArray(m.to)) to = { x: m.to[0], y: m.to[1] };
        else { const t = need(m.to, ctx); if (t) { to = { x: t.x, y: t.y }; if (t.type === "slot") filled.add(t.id); } }
        if (src && to) els.set(m.as, { ...src, id: m.as, x: to.x, y: to.y, visible: true, hidden: false, copyOf: m.id });
      } else if (m.do === "push") {
        if (!stacks.has(m.stack)) err(w, `${ctx}: ${m.stack} is not a stack`);
        else stacks.get(m.stack).push(m.text);
      } else if (m.do === "pop") {
        if (!stacks.has(m.stack)) err(w, `${ctx}: ${m.stack} is not a stack`);
        else { const st = stacks.get(m.stack); const n = m.count ?? 1; if (n > st.length) err(w, `${ctx}: pops ${n} from a stack of ${st.length}`); st.splice(-n); }
      } else if (m.do === "trace") {
        for (const id of m.path) { const e = need(id, ctx); if (e && !e.visible) err(w, `${ctx}: traces hidden ${id}`); }
      } else if (m.do === "arrow") {
        const a = need(m.from, ctx), b = need(m.to, ctx);
        if (a && b && (!a.visible || !b.visible)) err(w, `${ctx}: arrow ${m.from}→${m.to} touches a hidden element`);
        if (a && b) { arrows.push({ from: m.from, to: m.to }); counts.arrows++; }
      } else if (m.do === "set") {
        const e = need(m.id, ctx);
        if (e) e.text = m.text;
      } else if (m.do === "group") err(w, `${ctx}: group is not used by this block`);
    }
    checkState(`after reveal ${ri + 1}`);
    revealStates[w].push(snap());
    stackHistory[w].push(stackSnap());
  });
  finalStates[w] = els;
}
counts.a = scenes.length;

// =====================================================================
// (b) FACTS, recomputed
// =====================================================================
const fact = (where, ok, msg) => { counts.b++; if (!ok) err(where, `FACT: ${msg}`); };
const allText = (s) => {
  const parts = [s.title, ...(s.reveals || []).flatMap((r) => [r.text, r.hinglish || ""])];
  parts.push(...s.stage.items.map((e) => e.text));
  for (const r of s.reveals || []) for (const m of r.moves || []) { if (m.do === "set" || m.do === "push") parts.push(m.text); if (m.do === "arrow" && m.label) parts.push(m.label); }
  if (s.check) parts.push(s.check.prompt, ...(s.check.options || []), s.check.why, ...Object.values(s.check.wrong || {}));
  return parts.join("\n");
};
const shows = (sid, str) => fact(sid, allText(sceneById[sid]).includes(str), `scene does not show "${str}"`);
const textAt = (sid, ri, id) => revealStates[sid]?.[ri]?.get(id)?.text;
const finalText = (sid, id) => finalStates[sid]?.get(id)?.text;
const visibleAt = (sid, ri, id) => revealStates[sid]?.[ri]?.get(id)?.visible;
const answerOf = (sid) => { const k = sceneById[sid].check; return k.options[k.answer].replace(/`/g, ""); };
const setStr = (xs) => (xs.length ? `{${xs.join(", ")}}` : "{ }");

// ---------- C1 placement: which area each declaration goes to ----------
{
  const place = { "int count = 0;": "static area", "int k = 5;": "run-time stack", "malloc(8)": "heap", "main()": "code area" };
  const areaOf = { "c1-main": "c1-a-code", "c1-count": "c1-a-glob", "c1-k": "c1-a-call", "c1-blk": "c1-a-pool" };
  const nm = finalStates["c01-name"];
  for (const [chipId, areaId] of Object.entries(areaOf)) fact("c01-name", nm.get(chipId).y === nm.get(areaId).y, `${chipId} sits beside ${areaId}`);
  fact("c01-name", nm.get("c1-a-glob").text === place["int count = 0;"] && nm.get("c1-a-call").text === place["int k = 5;"] && nm.get("c1-a-pool").text === place["malloc(8)"] && nm.get("c1-a-code").text === place["main()"], "area names match the placements");
  fact("c01-name", nm.get("c1-a-call").y < nm.get("c1-a-pool").y && nm.get("c1-a-pool").y < nm.get("c1-a-glob").y && nm.get("c1-a-glob").y < nm.get("c1-a-code").y, "stack at the top (high addresses), then heap, static, code");
  fact("c01-check", answerOf("c01-check") === "The static area", "count is a global → static area");
}

// ---------- C2 sq(4): its frame ----------
{
  const n = 4, t1 = n * n, m = t1 + 1;
  const b2 = finalStates["c02-build2"];
  fact("c02-build2", textAt("c02-build2", 1, "c2-f6") === `scratch: t1 = ${t1}` && textAt("c02-build2", 1, "c2-f5") === `local: m = ${m}`, `t1 = ${t1}, m = ${m}`);
  fact("c02-build2", textAt("c02-build2", 2, "c2-f0") === `result: ${m}` && b2.get("c2-mainbox").text === `main's block · y = ${m}` && b2.get("c2-rvup")?.text === String(m), "17 returned into y");
  fact("c02-build2", [0, 1, 2, 3, 4, 5, 6].every((i) => !b2.get(`c2-f${i}`).visible), "sq's whole frame is removed at the end");
  const EXAM = ["return value", "actual parameters", "control link", "access link", "saved machine status", "local data", "temporaries"];
  fact("c02-name2", EXAM.every((f, i) => finalText("c02-name2", `c2-f${i}`) === f), "the seven fields in Lecture 22 p. 3 order");
  fact("c02-name2", EXAM.every((f, i) => finalText("c02-watch", `c2-f${i}`) === f), "watch-out shows the same seven");
  fact("c02-check", answerOf("c02-check") === "Return address", "Set B Q8 answer A");
}

// ---------- C3 recursion: an interpreter with an explicit call stack ----------
function runCalls(fn, entry) {
  const stack = [], events = [];
  let deepest = 0;
  const call = (name, label, body) => {
    stack.push(label); deepest = Math.max(deepest, stack.length); events.push({ kind: "push", label, depth: stack.length });
    const v = body();
    stack.pop(); events.push({ kind: "pop", label, value: v, depth: stack.length });
    return v;
  };
  const value = entry(call, fn);
  return { events, deepest, value };
}
{
  const q = (call, a) => call("q", `q(${a})`, () => (a === 1 ? 1 : a + q(call, a - 1)));
  const run = runCalls(null, (call) => call("main", "main", () => call("p", "p", () => q(call, 3))));
  const pushes = run.events.filter((e) => e.kind === "push");
  fact("c03-build1", JSON.stringify(pushes.map((e) => e.label)) === JSON.stringify(["main", "p", "q(3)", "q(2)", "q(1)"]), "push order main, p, q(3), q(2), q(1)");
  const frameIds = ["c3-f-main", "c3-f-p", "c3-f-q3", "c3-f-q2", "c3-f-q1"];
  pushes.forEach((e, i) => {
    fact("c03-build1", visibleAt("c03-build1", i, frameIds[i]) && (i === 4 || !visibleAt("c03-build1", i, frameIds[i + 1])), `reveal ${i + 1} pushes ${e.label}`);
    fact("c03-build1", textAt("c03-build1", i, "c3-cnt") === `frames now: ${e.depth}`, `counter ${e.depth} after pushing ${e.label}`);
    const t = textAt("c03-build1", i, frameIds[i]);
    const a = e.label.match(/q\((\d)\)/)?.[1];
    fact("c03-build1", a ? t === `${e.label} · a = ${a}` : t === e.label, `frame text for ${e.label}`);
  });
  fact("c03-build1", run.deepest === 5 && textAt("c03-build1", 5, "c3-cnt") === "frames now: 5", "5 frames at the deepest point");
  const pops = run.events.filter((e) => e.kind === "pop");
  // reveal r (0-based) of build2 shows the state after these pops
  const vals = Object.fromEntries(pops.map((e) => [e.label, e.value]));
  fact("c03-build2", vals["q(1)"] === 1 && vals["q(2)"] === 3 && vals["q(3)"] === 6, "q(1) = 1, q(2) = 3, q(3) = 6");
  shows("c03-build2", `2 + ${vals["q(1)"]} = ${vals["q(2)"]}`);
  shows("c03-build2", `3 + ${vals["q(2)"]} = ${vals["q(3)"]}`);
  const b2 = (ri, id) => textAt("c03-build2", ri, id);
  fact("c03-build2", b2(0, "c3-r1") === "1" && b2(1, "c3-r2") === "1" && b2(2, "c3-r3") === "6" && b2(3, "c3-r4") === "6", "the value travelling up is 1, then 3, then 6");
  fact("c03-build2", JSON.stringify([1, 2, 3, 4].map((ri) => b2(ri, "c3-cnt"))) === JSON.stringify(["frames now: 4", "frames now: 3", "frames now: 2", "frames now: 0"]), "frame counter during the unwind");
  fact("c03-build2", !visibleAt("c03-build2", 1, "c3-f-q1") && !visibleAt("c03-build2", 2, "c3-f-q2") && !visibleAt("c03-build2", 3, "c3-f-q3") && !visibleAt("c03-build2", 4, "c3-f-main"), "frames leave newest first");
  // the copies land in the caller's row
  const y = (id) => finalStates["c03-build2"].get(id).y;
  fact("c03-build2", y("c3-r2") === y("c3-f-q2") && y("c3-r3") === y("c3-f-q3") && y("c3-r4") === y("c3-f-p"), "each return value lands beside its caller's frame");
  // factorial check and the contest count
  const f = (call, n) => call("f", `f(${n})`, () => (n <= 1 ? 1 : n * f(call, n - 1)));
  const fr = runCalls(null, (call) => call("main", "main", () => f(call, 4)));
  fact("c03-check", String(fr.deepest) === answerOf("c03-check") && fr.value === 24, `factorial: ${fr.deepest} frames, value ${fr.value}`);
  const abc = runCalls(null, (call) => call("main", "main", () => call("A", "A", () => call("B", "B", () => call("C", "C", () => 0)))));
  fact("c03-watch", abc.deepest === 4, "main → A → B → C gives 4 active frames");
  shows("c03-watch", `main, A, B, C → ${abc.deepest}`);
}

// ---------- C4 links: static nesting model ----------
{
  const parent = { main: null, p: "main", q: "p" }; // q is written inside p
  const frames = [];
  const callF = (fn, label) => {
    const caller = frames.at(-1) ?? null;
    let access = null;
    if (parent[fn]) for (let i = frames.length - 1; i >= 0; i--) if (frames[i].fn === parent[fn]) { access = frames[i].label; break; }
    frames.push({ fn, label, control: caller?.label ?? null, access });
  };
  callF("main", "main"); callF("p", "p"); callF("q", "q(3)"); callF("q", "q(2)");
  const by = Object.fromEntries(frames.map((f) => [f.label, f]));
  const ID = { main: "c4a-main", p: "c4a-p", "q(3)": "c4a-q3", "q(2)": "c4a-q2" };
  const LBL = { "c4a-cl3": ["q(3)", "control"], "c4a-cl2": ["q(2)", "control"], "c4a-al3": ["q(3)", "access"], "c4a-al2": ["q(2)", "access"] };
  const arrowsDrawn = sceneById["c04-build4"].reveals.flatMap((r) => (r.moves || []).filter((m) => m.do === "arrow"));
  for (const m of arrowsDrawn) {
    const [fr, kind] = LBL[m.from];
    fact("c04-build4", m.to === ID[by[fr][kind]], `${fr}'s ${kind} link → ${by[fr][kind]}`);
    const lblEl = sceneById["c04-build4"].stage.items.find((e) => e.id === m.from);
    const frEl = sceneById["c04-build4"].stage.items.find((e) => e.id === ID[fr]);
    fact("c04-build4", lblEl.y === frEl.y, `${m.from} sits in ${fr}'s row`);
  }
  fact("c04-build4", arrowsDrawn.length === 4, "four links drawn");
  fact("c04-check", by["q(2)"].access === "p" && by["q(2)"].control === "q(3)" && answerOf("c04-check") === "To p's frame", "q(2): access link → p, control link → q(3)");
  // calling sequence: steps 1–4 by alpha, 5–6 by beta
  shows("c04-build1", "alpha, the caller");
  shows("c04-build1", "beta, the callee");
  fact("c04-build1", textAt("c04-build1", 3, "c4-who") === "beta does:" && textAt("c04-build1", 2, "c4-who") === "alpha does:", "caller does steps 1–4, callee 5–6");
}

// ---------- C5–C7 parameter passing: a memory with addresses ----------
function memory() {
  let next = 100; const cells = {};
  return {
    alloc(v) { const a = next; next += 4; cells[a] = v; return a; },
    get: (a) => cells[a], put: (a, v) => { cells[a] = v; },
  };
}
{
  // swap by value
  const M = memory(); const a = M.alloc(1), b = M.alloc(2);
  const x = M.alloc(M.get(a)), y = M.alloc(M.get(b)); const temp = M.alloc(M.get(x));
  M.put(x, M.get(y)); M.put(y, M.get(temp));
  fact("c05-build1", M.get(a) === 1 && M.get(b) === 2 && M.get(x) === 2 && M.get(y) === 1 && M.get(temp) === 1, "by value: copies swap, a and b stay 1, 2");
  const s1 = (ri, id) => textAt("c05-build1", ri, id);
  fact("c05-build1", s1(0, "c5-vx") === "x = 1" && s1(0, "c5-vy") === "y = 2" && s1(1, "c5-vt") === "temp = 1" && s1(2, "c5-vx") === "x = 2" && s1(2, "c5-vy") === "y = 1", "by value: stage values");
  fact("c05-build1", finalText("c05-build1", "c5-a") === "a = 1" && finalText("c05-build1", "c5-b") === "b = 2", "by value: main unchanged");
  // swap by reference (Lecture 22 p. 18)
  const R = memory(); const ra = R.alloc(1), rb = R.alloc(2);
  const px = R.alloc(ra), py = R.alloc(rb); const rt = R.alloc(R.get(R.get(px)));
  R.put(R.get(px), R.get(R.get(py))); R.put(R.get(py), R.get(rt));
  fact("c05-build2", R.get(ra) === 2 && R.get(rb) === 1, "by reference: a = 2, b = 1");
  fact("c05-build2", finalText("c05-build2", "c5-rx") === `x = ${ra}` && finalText("c05-build2", "c5-ry") === `y = ${rb}` && finalText("c05-build2", "c5-ad1") === `address ${ra}` && finalText("c05-build2", "c5-ad2") === `address ${rb}`, "addresses 100 and 104");
  fact("c05-build2", finalText("c05-build2", "c5-a") === "a = 2" && finalText("c05-build2", "c5-b") === "b = 1" && finalText("c05-build2", "c5-rt") === "temp = 1", "by reference: stage values");
  fact("c05-name2", finalText("c05-name2", "c5e-l") === String(ra) && finalText("c05-name2", "c5e-r") === String(R.get(ra)), "environment a → 100, state 100 → 2");
  fact("c05-check", answerOf("c05-check") === "Variable names", "Set B Q3 answer B");
}
{
  // revise(&n, m): Contest 2 Set A
  const M = memory(); const n = M.alloc(9), m = M.alloc(4);
  const x = n; let y = M.get(m); const rows = [[M.get(n), y, M.get(m)]];
  M.put(x, M.get(x) + y); rows.push([M.get(n), y, M.get(m)]);
  y = y * 2; rows.push([M.get(n), y, M.get(m)]);
  M.put(x, M.get(x) - y); rows.push([M.get(n), y, M.get(m)]);
  rows.forEach((r, ri) => r.forEach((v, ci) => fact("c06-build1", finalText("c06-build1", `c6a-${ri}-${ci + 1}`) === String(v), `revise row ${ri} col ${ci + 1} = ${v}`)));
  fact("c06-build1", M.get(n) === 5 && M.get(m) === 4, "revise: n = 5, m = 4");
  shows("c06-build1", "n = 5, m = 4");
  rows.forEach((r, ri) => r.forEach((v, ci) => fact("c06-exam", finalText("c06-exam", `c6e-${ri}-${ci + 1}`) === String(v), `exam table row ${ri}`)));
  // adjust(&p, &q): Contest 2 Set B
  const A = memory(); const p = A.alloc(4), q = A.alloc(5);
  const arows = [[A.get(p), A.get(q)]];
  A.put(p, A.get(p) * 3); arows.push([A.get(p), A.get(q)]);
  A.put(q, A.get(p) - A.get(q)); arows.push([A.get(p), A.get(q)]);
  arows.forEach((r, ri) => r.forEach((v, ci) => fact("c06-build2", finalText("c06-build2", `c6b-${ri}-${ci + 1}`) === String(v), `adjust row ${ri} col ${ci + 1} = ${v}`)));
  fact("c06-build2", textAt("c06-build2", 2, "c6b-2-1") === "?" && textAt("c06-build2", 2, "c6b-2-2") === "?", "the learner's row is blank before the reveal");
  fact("c06-build2", A.get(p) === 12 && A.get(q) === 7, "adjust: p = 12, q = 7");
  shows("c06-build2", "p = 12, q = 7");
  shows("c06-watch", `4 − 5 = ${4 - 5}`.replace("-", "−"));
  shows("c06-watch", `12 − 5 = ${12 - 5}`);
  // g(&u, v): the check
  const G = memory(); const u = G.alloc(3), v = G.alloc(5);
  let gb = G.get(v); gb = gb + G.get(u); G.put(u, gb * 2);
  fact("c06-check", answerOf("c06-check") === `u = ${G.get(u)}, v = ${G.get(v)}`, `g: u = ${G.get(u)}, v = ${G.get(v)}`);
}
{
  // copy-restore unsafe (Lecture 22 p. 19)
  const run = (mode) => {
    const M = memory(); const a = M.alloc(0);
    M.put(a, 1);
    const x = mode === "reference" ? a : M.alloc(M.get(a));
    M.put(x, 2); M.put(a, 0);
    if (mode === "copy-restore") M.put(a, M.get(x));
    return M.get(a);
  };
  fact("c07-build1", run("copy-restore") === 2 && finalText("c07-build1", "c7-a") === "a = 2" && finalText("c07-build1", "c7-out") === "writeln prints 2", "copy-restore prints 2");
  fact("c07-build1", textAt("c07-build1", 2, "c7-a") === "a = 0" && textAt("c07-build1", 1, "c7-x") === "x = 2", "a = 0 before the copy-back, x = 2");
  fact("c07-check", String(run("reference")) === answerOf("c07-check"), "by reference prints 0");
  // call-by-name Init(j, A[j]) with thunks (Lecture 22 p. 20)
  const env = { j: 0, A: ["7", "3", "9", "1", "4", "8", "2", "6", "5", "7"].map(Number) };
  const xThunk = { get: () => env.j, set: (v) => { env.j = v; } };
  const yThunk = { get: () => env.A[env.j], set: (v) => { env.A[env.j] = v; } };
  const after = [];
  for (let k = 0; k < 10; k++) { yThunk.set(0); xThunk.set(xThunk.get() + 1); after.push({ j: env.j, A: [...env.A] }); }
  const startVals = sceneById["c07-build2"].stage.items.filter((e) => /^c7-A\d$/.test(e.id)).map((e) => Number(e.text));
  fact("c07-build2", JSON.stringify(startVals) === JSON.stringify([7, 3, 9, 1, 4, 8, 2, 6, 5, 7]), "array starts as the interpreter's");
  const cellsAt = (ri) => Array.from({ length: 10 }, (_, i) => Number(textAt("c07-build2", ri, `c7-A${i}`)));
  fact("c07-build2", JSON.stringify(cellsAt(1)) === JSON.stringify(after[0].A) && textAt("c07-build2", 1, "c7-j") === `j = ${after[0].j}`, "after pass 1");
  fact("c07-build2", JSON.stringify(cellsAt(2)) === JSON.stringify(after[1].A) && textAt("c07-build2", 2, "c7-j") === `j = ${after[1].j}`, "after pass 2");
  fact("c07-build2", JSON.stringify(cellsAt(3)) === JSON.stringify(after[9].A) && textAt("c07-build2", 3, "c7-j") === `j = ${after[9].j}` && env.j === 10 && env.A.every((v) => v === 0), "after all passes: A cleared, j = 10");
}

// ---------- C8 heap: first fit ----------
{
  let blocks = [[100, true], [100, false], [60, true], [120, false], [40, true], [80, false]]; // [size, used]
  const freeHoles = () => blocks.filter(([, u]) => !u).map(([s]) => s);
  fact("c08-build3", freeHoles().join(" → ") === "100 → 120 → 80", "free list 100 → 120 → 80");
  shows("c08-build3", `free holes: ${freeHoles().join(" → ")}`);
  const malloc = (n) => {
    const i = blocks.findIndex(([s, u]) => !u && s >= n);
    if (i < 0) return -1;
    const [s] = blocks[i];
    blocks.splice(i, 1, [n, true], ...(s > n ? [[s - n, false]] : []));
    return i;
  };
  const i1 = malloc(90);
  fact("c08-build3", i1 === 1 && blocks[2][0] === 10 && !blocks[2][1], "malloc(90) takes the 100 hole, 10 left");
  fact("c08-build3", textAt("c08-build3", 1, "c8-h1") === "used 90" && visibleAt("c08-build3", 1, "c8-left"), "stage shows used 90 and 10 left");
  const total = freeHoles().reduce((a, b) => a + b, 0);
  const i2 = malloc(200);
  fact("c08-build3", i2 === -1 && total === 210 && Math.max(...freeHoles()) === 120, "malloc(200) fails with 210 free");
  shows("c08-build3", `${total} free, no hole ≥ 200`);
  shows("c08-build3", `The holes are ${freeHoles().join(", ").replace(/, (\d+)$/, " and $1")}`);
  fact("c08-check", answerOf("c08-check").startsWith("Avoid returning a pointer to automatic storage"), "Section C row B → response 4");
}

// ---------- C9 instruction formats ----------
{
  const bitsOf = (p) => sceneById["c09-build1"].stage.items.filter((e) => e.id.startsWith(`${p}-b`)).map((e) => Number(e.text));
  fact("c09-build1", JSON.stringify(bitsOf("c9r")) === "[6,5,5,5,5,6]" && bitsOf("c9r").reduce((a, b) => a + b) === 32, "R format 6,5,5,5,5,6 = 32");
  fact("c09-build1", JSON.stringify(bitsOf("c9i")) === "[6,5,5,16]" && bitsOf("c9i").reduce((a, b) => a + b) === 32, "I format 6,5,5,16 = 32");
  shows("c09-build1", `2⁵ = ${2 ** 5}`);
  shows("c09-build1", `−${2 ** 15} to ${2 ** 15 - 1}`);
  // box widths proportional to bits
  for (const p of ["c9r", "c9i"]) for (const e of sceneById["c09-build1"].stage.items.filter((x) => x.id.startsWith(`${p}-b`))) fact("c09-build1", e.w === Number(e.text) * 24, `${e.id} width ∝ bits`);
  fact("c09-check", answerOf("c09-check") === "Memory, base + offset", "-8(fp) is base + offset");
}

// ---------- C10 naive mapping and a MIPS-like simulator ----------
const TAC = ["x = 10", "a = 1", "b = 2", "c = 3", "s = a + b", "t = s * c", "r = t + x", "return r"];
function naive(line) {
  let m;
  if ((m = line.match(/^(\w+) = (\d+)$/))) return [`LI R1, ${m[2]}`, `ST ${m[1]}, R1`];
  if ((m = line.match(/^(\w+) = (\w+) ([+*]) (\w+)$/))) return [`LD R1, ${m[2]}`, `LD R2, ${m[4]}`, `${m[3] === "+" ? "ADD" : "MUL"} R1, R1, R2`, `ST ${m[1]}, R1`];
  if ((m = line.match(/^return (\w+)$/))) return [`LD R1, ${m[1]}`];
  throw new Error(line);
}
function runMips(code, mem = {}, reg = {}) {
  const trace = [];
  for (const ins of code) {
    const [op, rest] = [ins.split(" ")[0], ins.slice(ins.indexOf(" ") + 1)];
    const a = rest.split(",").map((t) => t.trim());
    const val = (o) => (/^R\d$/.test(o) ? reg[o] : Number(o));
    if (op === "LI") reg[a[0]] = Number(a[1]);
    else if (op === "LD") reg[a[0]] = mem[a[1]];
    else if (op === "ST") mem[a[0]] = reg[a[1]];
    else if (op === "ADD") reg[a[0]] = val(a[1]) + val(a[2]);
    else if (op === "ADDI") reg[a[0]] = val(a[1]) + Number(a[2]);
    else if (op === "MUL") reg[a[0]] = val(a[1]) * val(a[2]);
    else throw new Error(ins);
    trace.push({ ins, reg: { ...reg }, mem: { ...mem } });
  }
  return { mem, reg, trace };
}
const isMem = (ins) => /^(LD|ST) /.test(ins);
{
  // x = y + z with y = 4, z = 6
  const code = naive("x = y + z");
  const shown = [0, 1, 2, 3].map((i) => finalText("c10-build1", `c10-i${i}`));
  fact("c10-build1", JSON.stringify(shown) === JSON.stringify(code), `x = y + z → ${code.join("; ")}`);
  const run = runMips(code, { y: 4, z: 6 });
  fact("c10-build1", textAt("c10-build1", 0, "c10-v1") === String(run.trace[0].reg.R1) && textAt("c10-build1", 1, "c10-v2") === String(run.trace[1].reg.R2) && textAt("c10-build1", 2, "c10-v1") === String(run.trace[2].reg.R1) && finalText("c10-build1", "c10-x") === String(run.mem.x), "register and memory values after each instruction");
  fact("c10-build1", finalText("c10-build1", "c10-cnt") === `${code.length} instructions, ${code.filter(isMem).length} touch memory`, "4 instructions, 3 memory");
  // f() naive
  const all = TAC.map(naive);
  all.forEach((ins, i) => fact("c10-build2", finalText("c10-build2", `c10-g${i}`) === ins.join(" · "), `line ${i + 1} → ${ins.join(" · ")}`));
  const cum = (k) => all.slice(0, k).flat();
  const after = [4, 5, 7, 8];
  after.forEach((k, ri) => {
    fact("c10-build2", textAt("c10-build2", ri, "c10-cn") === `instructions: ${cum(k).length}` && textAt("c10-build2", ri, "c10-cm") === `memory accesses: ${cum(k).filter(isMem).length}`, `counters after line ${k}`);
  });
  const flat = all.flat();
  const sim = runMips(flat);
  fact("c10-build2", flat.length === 21 && flat.filter(isMem).length === 14 && sim.reg.R1 === 19, "21 instructions, 14 memory, returns 19");
  // while loop: TAC vs MIPS-like with i in R1, n in R2, s in R3
  const REL = { "<": "BLT", "<=": "BLE", ">": "BGT", ">=": "BGE", "==": "BEQ", "!=": "BNE" };
  const REG = { i: "R1", n: "R2", s: "R3" };
  const tl = ["L1: if i >= n goto L2", "s = s + i", "i = i + 1", "goto L1", "L2:"];
  const tr = (l) => {
    let m;
    if ((m = l.match(/^(\w+): if (\w+) (\S+) (\w+) goto (\w+)$/))) return `${m[1]}: ${REL[m[3]]} ${REG[m[2]]}, ${REG[m[4]]}, ${m[5]}`;
    if ((m = l.match(/^(\w+) = (\w+) \+ (\d+)$/))) return `ADDI ${REG[m[1]]}, ${REG[m[2]]}, ${m[3]}`;
    if ((m = l.match(/^(\w+) = (\w+) \+ (\w+)$/))) return `ADD ${REG[m[1]]}, ${REG[m[2]]}, ${REG[m[3]]}`;
    if ((m = l.match(/^goto (\w+)$/))) return `J ${m[1]}`;
    return l;
  };
  tl.forEach((l, i) => {
    fact("c10-build3", finalText("c10-build3", `c10-lt${i}`) === l && finalText("c10-build3", `c10-la${i}`) === tr(l), `${l} → ${tr(l)}`);
  });
  // simulate both for i = 0, n = 3, s = 0
  const runLoop = (n) => { let i = 0, s = 0; for (;;) { if (i >= n) break; s = s + i; i = i + 1; } return { i, s }; };
  const runAsm = (n) => {
    const R = { R1: 0, R2: n, R3: 0 }; let pc = 0, guard = 0;
    const prog = tl.map(tr);
    while (pc < prog.length && guard++ < 1000) {
      const ins = prog[pc].replace(/^\w+: ?/, "");
      if (!ins) { pc++; continue; }
      const [op, ...ops] = ins.split(/[ ,]+/);
      if (op === "BGE") { pc = R[ops[0]] >= R[ops[1]] ? prog.findIndex((p) => p.startsWith(`${ops[2]}:`)) : pc + 1; continue; }
      if (op === "J") { pc = prog.findIndex((p) => p.startsWith(`${ops[0]}:`)); continue; }
      if (op === "ADD") R[ops[0]] = R[ops[1]] + R[ops[2]];
      if (op === "ADDI") R[ops[0]] = R[ops[1]] + Number(ops[2]);
      pc++;
    }
    return { i: R.R1, s: R.R3 };
  };
  for (const n of [0, 1, 3, 5]) fact("c10-build3", JSON.stringify(runLoop(n)) === JSON.stringify(runAsm(n)), `loop and assembly agree for n = ${n}`);
  fact("c10-check", answerOf("c10-check") === `${REL[">"]} R1, R2, L2`, "if i > n goto L2 → BGT R1, R2, L2");
  shows("c10-name", "21 instructions, 14 memory");
}

// ---------- C11–C12 liveness, interference, colouring ----------
const parseTac = (l) => {
  let m;
  if ((m = l.match(/^(\w+) = (\w+) [-+*] (\w+)$/))) return { def: m[1], uses: [m[2], m[3]].filter((v) => /^[a-z]\w*$/.test(v)) };
  if ((m = l.match(/^(\w+) = LD .+$/))) return { def: m[1], uses: [] };
  if ((m = l.match(/^(\w+) = (\w+)$/))) return { def: m[1], uses: /^[a-z]/.test(m[2]) ? [m[2]] : [] };
  if ((m = l.match(/^ST .+, (\w+)$/))) return { def: null, uses: [m[1]] };
  if ((m = l.match(/^return (\w+)$/))) return { def: null, uses: [m[1]] };
  throw new Error(l);
};
const sortV = (xs) => [...xs].sort((a, b) => a.localeCompare(b)); // the stage writes every set in alphabetical order
function liveness(lines) {
  const st = lines.map(parseTac);
  const out = Array(st.length), inn = Array(st.length);
  let live = new Set();
  for (let i = st.length - 1; i >= 0; i--) {
    out[i] = new Set(live);
    const n = new Set(live); if (st[i].def) n.delete(st[i].def); for (const u of st[i].uses) n.add(u);
    inn[i] = n; live = n;
  }
  return { st, out, inn };
}
function interference(lines) {
  const { st, out } = liveness(lines);
  const edges = [];
  const adj = {};
  const add = (a, b) => { const k = [a, b].sort().join("-"); if (!edges.some((e) => e.k === k)) edges.push({ k, a, b }); (adj[a] ??= new Set()).add(b); (adj[b] ??= new Set()).add(a); };
  st.forEach((s, i) => { if (s.def) { adj[s.def] ??= new Set(); for (const v of sortV(out[i])) if (v !== s.def) add(s.def, v); } });
  return { edges, adj, perLine: st.map((s, i) => (s.def ? sortV(out[i]).filter((v) => v !== s.def).map((v) => `${s.def}–${v}`) : [])) };
}
function chromatic(adj) {
  const vs = Object.keys(adj);
  for (let k = 1; k <= vs.length; k++) {
    const col = {};
    const ok = (i) => { if (i === vs.length) return true; for (let c = 0; c < k; c++) { if ([...adj[vs[i]]].every((n) => col[n] !== c)) { col[vs[i]] = c; if (ok(i + 1)) return true; delete col[vs[i]]; } } return false; };
    if (ok(0)) return k;
  }
  return vs.length;
}
const maxLive = (lines) => Math.max(...liveness(lines).out.map((s) => s.size));
{
  const { out, inn } = liveness(TAC);
  TAC.forEach((_, i) => {
    fact("c11-name", finalText("c11-name", `c11-o${i}`) === setStr(sortV(out[i])) && finalText("c11-name", `c11-n${i}`) === setStr(sortV(inn[i])), `line ${i + 1}: live-out ${setStr(sortV(out[i]))}, live-in ${setStr(sortV(inn[i]))}`);
  });
  // build1 and build2 fill bottom-up, one or two rows per reveal
  for (const [sid, start, filledAt] of [["c11-build1", [], [[7], [6], [5], [4]]], ["c11-build2", [4, 5, 6, 7], [[3, 2], [1, 0]]]]) {
    let shownSoFar = [...start];
    for (let i = 0; i < 8; i++) {
      const el = sceneById[sid].stage.items.find((e) => e.id === `c11-o${i}`);
      fact(sid, el.text === (start.includes(i) ? setStr(sortV(out[i])) : ""), `${sid} starts with row ${i + 1} ${start.includes(i) ? "filled" : "blank"}`);
    }
    filledAt.forEach((rows, ri) => {
      shownSoFar = [...shownSoFar, ...rows];
      for (let i = 0; i < 8; i++) {
        const want = shownSoFar.includes(i) ? setStr(sortV(out[i])) : "";
        fact(sid, textAt(sid, ri, `c11-o${i}`) === want, `reveal ${ri + 1}, row ${i + 1} live-out`);
        fact(sid, textAt(sid, ri, `c11-n${i}`) === (shownSoFar.includes(i) ? setStr(sortV(inn[i])) : ""), `reveal ${ri + 1}, row ${i + 1} live-in`);
      }
    });
  }
  const g = interference(TAC);
  fact("c11-build4", g.edges.length === 9, `9 edges (got ${g.edges.length})`);
  const chipsOf = (i) => sceneById["c11-build3"].stage.items.filter((e) => e.id.startsWith(`c11-ed${i}`)).map((e) => e.text);
  for (let i = 0; i < 7; i++) fact("c11-build3", JSON.stringify(chipsOf(i)) === JSON.stringify(g.perLine[i]), `edges at line ${i + 1}: ${g.perLine[i].join(", ") || "none"}`);
  for (let i = 0; i < 7; i++) fact("c11-build3", sceneById["c11-build3"].stage.items.find((e) => e.id === `c11-eo${i}`).text === `after ${setStr(sortV(out[i]))}`, `after-set line ${i + 1}`);
  const adjText = (v) => `${v} : ${g.adj[v]?.size ? sortV(g.adj[v]).join(", ") : "none"}  (${g.adj[v]?.size ?? 0})`;
  ["x", "a", "b", "c", "s", "t", "r"].forEach((v, i) => {
    fact("c11-build4", finalText("c11-build4", `c11-adj${i}`) === adjText(v), `adjacency ${adjText(v)}`);
    fact("c11-exam", finalText("c11-exam", `c11-adj${i}`) === adjText(v), `exam adjacency ${v}`);
    fact("c12-why", finalText("c12-why", `c12-adj${i}`) === adjText(v), `c12 adjacency ${v}`);
  });
  fact("c11-build3", maxLive(TAC) === 4 && sortV(out[3]).join(",") === "a,b,c,x", "after line 4: x, a, b, c live together");
  fact("c11-watch", !g.adj.s.has("a") && !g.adj.s.has("b"), "s is not joined to a or b");
  // Q4 block (the checks)
  const Q4 = ["p = 5", "q = p + 1", "r = p * 2", "s = q + r", "u = s - p", "return u"];
  const q4 = liveness(Q4);
  fact("c11-check", setStr(sortV(q4.out[2])) === answerOf("c11-check"), `Q4 live-out of line 3 = ${setStr(sortV(q4.out[2]))}`);
  const q4g = interference(Q4);
  fact("c12-check", String(chromatic(q4g.adj)) === answerOf("c12-check") && maxLive(Q4) === 3, `Q4 needs ${chromatic(q4g.adj)} registers`);

  // Chaitin simplify, k = 3
  const k = 3;
  const work = Object.fromEntries(Object.entries(g.adj).map(([v, s]) => [v, new Set(s)]));
  const removed = [];
  for (;;) {
    const cand = sortV(Object.keys(work)).filter((v) => work[v].size < k).sort((a, b) => work[a].size - work[b].size);
    if (!cand.length) break;
    const v = cand[0]; removed.push({ v, deg: work[v].size });
    for (const n of work[v]) work[n].delete(v);
    delete work[v];
  }
  fact("c12-build1", JSON.stringify(removed.map((r) => `${r.v}${r.deg}`)) === JSON.stringify(["r0", "t1", "s2"]), `simplify removes r (0), t (1), s (2): ${JSON.stringify(removed)}`);
  const stuck = sortV(Object.keys(work));
  fact("c12-build1", stuck.join(",") === "a,b,c,x" && stuck.every((v) => work[v].size === 3), "stuck with x, a, b, c at degree 3");
  fact("c12-build1", textAt("c12-build1", 2, "c12-adj0") === `x : ${sortV(work.x).join(", ")}  (${work.x.size})` && textAt("c12-build1", 2, "c12-adj3") === `c : ${sortV(work.c).join(", ")}  (${work.c.size})`, "degrees after simplify shown");
  shows("c12-build1", "x : a, b, c, s  (4)");
  fact("c12-build1", chromatic(g.adj) === 4, "f() needs 4 registers before the spill");
  // spill choice: among the stuck nodes, longest range and highest degree
  const range = (v) => { const idx = TAC.map((l, i) => (l.includes(v) ? i + 1 : 0)).filter(Boolean); return [Math.min(...idx), Math.max(...idx)]; };
  const best = stuck.slice().sort((a, b) => (g.adj[b].size - g.adj[a].size) || ((range(b)[1] - range(b)[0]) - (range(a)[1] - range(a)[0])))[0];
  fact("c12-build2", best === "x" && g.adj.x.size === 5 && range("x").join("–") === "1–7", "spill x: degree 5, range 1–7");
  shows("c12-build2", "lines 1 to 7");
  // the rewrite
  const SP = ["x1 = 10", "ST -4(fp), x1", "a = 1", "b = 2", "c = 3", "s = a + b", "t = s * c", "x2 = LD -4(fp)", "r = t + x2", "return r"];
  const shownSp = sceneById["c12-build2"].stage.items.filter((e) => /^c12-s\d$/.test(e.id)).map((e) => finalText("c12-build2", e.id).replace(/^\w+: /, ""));
  fact("c12-build2", JSON.stringify(shownSp) === JSON.stringify(SP), "rewritten TAC with ST after line 1 and a reload before line 7");
  const sg = interference(SP);
  fact("c12-build2", chromatic(sg.adj) === 3 && maxLive(SP) === 3, "after the spill: 3 registers suffice");
  const COL = Object.fromEntries(sceneById["c12-build3"].stage.items.filter((e) => e.id.startsWith("c12-c")).map((e) => finalText("c12-build3", e.id).split(" → ")));
  fact("c12-build3", Object.keys(COL).length === 8 && sg.edges.every((e) => COL[e.a] && COL[e.b] && COL[e.a] !== COL[e.b]), `colouring valid on every edge: ${JSON.stringify(COL)}`);
  fact("c12-build3", new Set(Object.values(COL)).size === 3, "uses exactly R1–R3");
  // greedy colouring in program order reproduces the table
  const greedy = {};
  for (const v of ["x1", "a", "b", "c", "s", "t", "x2", "r"]) { const used = new Set([...(sg.adj[v] ?? [])].map((n) => greedy[n]).filter(Boolean)); greedy[v] = ["R1", "R2", "R3"].find((r) => !used.has(r)); }
  fact("c12-build3", JSON.stringify(greedy) === JSON.stringify(COL), "the table is the lowest-free-register choice in order");
  // final code from the colouring, then simulated with the register panel
  const R = (v) => COL[v];
  const gen = [`LI ${R("x1")}, 10`, `ST -4(fp), ${R("x1")}`, `LI ${R("a")}, 1`, `LI ${R("b")}, 2`, `LI ${R("c")}, 3`, `ADD ${R("s")}, ${R("a")}, ${R("b")}`, `MUL ${R("t")}, ${R("s")}, ${R("c")}`, `LD ${R("x2")}, -4(fp)`, `ADD ${R("r")}, ${R("t")}, ${R("x2")}`];
  const shownFinal = gen.map((_, i) => finalText("c12-build4", `c12-i${i}`));
  fact("c12-build4", JSON.stringify(shownFinal) === JSON.stringify(gen), `final code: ${gen.join("; ")}`);
  const fin = runMips(gen);
  fact("c12-build4", fin.reg.R1 === 19 && gen.length === 9 && gen.filter(isMem).length === 2, "returns 19 in 9 instructions, 2 in memory");
  shows("c12-build4", `r = 9 + 10 = ${fin.reg.R1}`);
  // register panel after each reveal == simulated machine, labelled with the value's name
  const groups = [[0, 1], [2, 3, 4], [5], [6], [7], [8]];
  const holder = {}; // register -> variable name
  const NAME = ["x", null, "a", "b", "c", "s", "t", "x", "r"]; // value written by each instruction (spill store writes memory)
  let k2 = 0;
  groups.forEach((gr, ri) => {
    for (const i of gr) { if (NAME[i]) holder[gen[i].split(" ")[1].replace(",", "")] = NAME[i]; k2 = i; }
    const st = fin.trace[k2];
    for (const r of ["R1", "R2", "R3"]) {
      const want = holder[r] ? `${r}: ${holder[r]} = ${st.reg[r]}` : `${r}: empty`;
      fact("c12-build4", textAt("c12-build4", ri, `c12-${r}`) === want, `reveal ${ri + 1}: ${want}`);
    }
    const wantM = st.mem["-4(fp)"] !== undefined ? `-4(fp): x = ${st.mem["-4(fp)"]}` : "-4(fp): empty";
    fact("c12-build4", textAt("c12-build4", ri, "c12-M") === wantM, `reveal ${ri + 1}: ${wantM}`);
  });
  fact("c12-build4", finalText("c12-build4", "c12-cost") === `${gen.length} instructions, ${gen.filter(isMem).length} touch memory`, "cost line");
  for (const [v, r] of Object.entries(COL)) fact("c12-exam", allText(sceneById["c12-exam"]).includes(`${v} → ${r}`), `exam shows ${v} → ${r}`);
}

// ---------- C13 stack VM ----------
function vm(code, locals = {}) {
  const stack = [], trace = []; let pc = 0, guard = 0, ret;
  while (pc < code.length && guard++ < 10000) {
    const [op, arg] = code[pc].split(/\s+/);
    pc++;
    if (op === "PUSH") stack.push(Number(arg));
    else if (op === "LOAD") stack.push(locals[arg]);
    else if (op === "STORE") locals[arg] = stack.pop();
    else if (["ADD", "SUB", "MUL", "LT"].includes(op)) { const b = stack.pop(), a = stack.pop(); stack.push(op === "ADD" ? a + b : op === "SUB" ? a - b : op === "MUL" ? a * b : a < b ? 1 : 0); }
    else if (op === "JZ") { if (stack.pop() === 0) pc = Number(arg); }
    else if (op === "JMP") pc = Number(arg);
    else if (op === "RET") { ret = stack.pop(); break; }
    else if (op === "(L2)") { /* label */ }
    else throw new Error(code[pc - 1]);
    trace.push([...stack]);
  }
  return { stack, trace, locals, ret };
}
{
  // 3 + 4
  const t = vm(["PUSH 3", "PUSH 4", "ADD"]).trace;
  const hist = stackHistory["c13-build1"].map((h) => h["c13-st"].join(" "));
  fact("c13-build1", JSON.stringify(hist) === JSON.stringify(t.map((s) => s.join(" "))), `3 + 4 stack: ${JSON.stringify(t)}`);
  // f() lines 5–8 with slots
  const SLOT = { x: 0, a: 1, b: 2, c: 3, s: 4, t: 5, r: 6 };
  const toBc = (line) => {
    let m;
    if ((m = line.match(/^(\w+) = (\w+) ([+*]) (\w+)$/))) return [`LOAD ${SLOT[m[2]]}`, `LOAD ${SLOT[m[4]]}`, m[3] === "+" ? "ADD" : "MUL", `STORE ${SLOT[m[1]]}`];
    if ((m = line.match(/^return (\w+)$/))) return [`LOAD ${SLOT[m[1]]}`, "RET"];
    return null;
  };
  const shownLines = [0, 2, 3].map((ri) => textAt("c13-build2", ri, "c13-ln"));
  ["s = a + b", "t = s * c", "r = t + x"].forEach((l, i) => fact("c13-build2", shownLines[i] === `${l}   →   ${toBc(l).join("  ")}`, `${l} → ${toBc(l).join(" ")}`));
  const locals = { 0: 10, 1: 1, 2: 2, 3: 3 };
  const codeF = ["s = a + b", "t = s * c", "r = t + x", "return r"].flatMap(toBc);
  const run = vm(codeF, locals);
  fact("c13-build2", run.ret === 19 && run.locals[4] === 3 && run.locals[5] === 9 && run.locals[6] === 19, "slots s = 3, t = 9, r = 19, returns 19");
  // the stage's stack moves replay the VM exactly (stack after each instruction appears in order)
  const pushes = sceneById["c13-build2"].reveals.flatMap((r) => (r.moves || []).filter((m) => m.do === "push" || m.do === "pop"));
  const replay = []; const sk = [];
  for (const m of pushes) { if (m.do === "push") sk.push(Number(m.text)); else sk.splice(-(m.count ?? 1)); replay.push(sk.join(" ")); }
  const vmStates = run.trace.slice(0, 12).map((s) => s.join(" "));
  // ADD is shown as pop 2 + push 1, so compare the subsequence of states after each push/STORE
  const shownAfter = []; let i = 0;
  for (const m of pushes) { i++; if (m.do === "push" || (m.do === "pop" && (m.count ?? 1) === 1)) shownAfter.push(replay[i - 1]); }
  fact("c13-build2", JSON.stringify(shownAfter) === JSON.stringify(vmStates), `stack states match the VM: ${JSON.stringify(vmStates)}`);
  fact("c13-build2", finalText("c13-build2", "c13-v4") === "s = 3" && finalText("c13-build2", "c13-v5") === "t = 9" && finalText("c13-build2", "c13-v6") === "r = 19", "slots on the stage");
  // loop with backpatching
  const emitLoop = () => {
    const out = []; const holes = [];
    const em = (s) => { out.push(s); return out.length - 1; };
    em("LOAD i"); em("LOAD n"); em("LT"); holes.push(em("JZ __"));
    em("LOAD s"); em("LOAD i"); em("ADD"); em("STORE s");
    em("LOAD i"); em("PUSH 1"); em("ADD"); em("STORE i");
    em("JMP 0");
    const L2 = out.length; em("(L2)");
    for (const h of holes) out[h] = `JZ ${L2}`;
    return { out, holes, L2 };
  };
  const lp = emitLoop();
  const shownLoop = Array.from({ length: 14 }, (_, k) => finalText("c13-build3", `c13-b${k}`).replace(/^\d+\s+/, ""));
  fact("c13-build3", JSON.stringify(shownLoop) === JSON.stringify(lp.out), `loop bytecode ${JSON.stringify(lp.out)}`);
  fact("c13-build3", lp.holes.join() === "3" && lp.L2 === 13 && textAt("c13-build3", 1, "c13-b3") === "3  JZ __", "hole at 3, patched to 13");
  for (const n of [0, 1, 3]) {
    const r = vm(lp.out, { i: 0, n, s: 0 });
    let i2 = 0, s2 = 0; while (i2 < n) { s2 += i2; i2++; }
    fact("c13-build3", r.locals.s === s2 && r.locals.i === i2, `bytecode loop for n = ${n}: s = ${s2}, i = ${i2}`);
  }
  // check: y = a * (b - c)
  const ck = vm(["LOAD a", "LOAD b", "LOAD c", "SUB", "MUL", "STORE y"], { a: 2, b: 9, c: 4 });
  fact("c13-check", `[${ck.trace[3].join(" ")}]` === answerOf("c13-check") && ck.locals.y === 10, "after SUB: [2 5]; y = 10");
}

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "code area": /\bcode area\b/i,
  "static area": /\bstatic area\b/i,
  "heap": /\bheaps?\b/i,
  "run-time stack": /\brun-time stack\b/i,
  "activation record": /\bactivation records?\b|\bstack frames?\b|\bframes?\b/i,
  "caller": /\bcallers?\b/i,
  "callee": /\bcallees?\b/i,
  "register": /\bregisters?\b/i,
  "actual parameter": /\bactual parameters?\b/i,
  "control link": /\bcontrol links?\b/i,
  "access link": /\baccess links?\b/i,
  "saved machine status": /\bsaved machine status\b/i,
  "return address": /\breturn address(?:es)?\b/i,
  "static allocation": /\bstatic allocation\b/i,
  "stack allocation": /\bstack allocation\b/i,
  "SP": /\bSP\b/,
  "active frame": /\bactive (?:stack )?frames?\b/i,
  "calling sequence": /\bcalling sequences?\b/i,
  "return sequence": /\breturn sequences?\b/i,
  "caller-saved": /\bcaller-saved\b/i,
  "callee-saved": /\bcallee-saved\b/i,
  "formal parameter": /\bformal parameters?\b|\bformals?\b/i,
  "call-by-value": /\bcall-by-value\b|\bby value\b/i,
  "call-by-reference": /\bcall-by-reference\b|\bby reference\b/i,
  "l-value": /\bl-values?\b/i,
  "r-value": /\br-values?\b/i,
  "environment": /\benvironments?\b/i,
  "copy-restore": /\bcopy-restore\b/i,
  "call-by-name": /\bcall-by-name\b|\bby name\b/i,
  "heap allocation": /\bheap allocation\b/i,
  "dangling reference": /\bdangling\b/i,
  "free list": /\bfree list\b/i,
  "first fit": /\bfirst fit\b/i,
  "fragmentation": /\bfragmentation\b/i,
  "garbage collector": /\bgarbage collect/i,
  "opcode": /\bopcodes?\b/i,
  "operand": /\boperands?\b/i,
  "instruction format": /\binstruction formats?\b/i,
  "addressing mode": /\baddressing modes?\b/i,
  "immediate": /\bimmediate\b/i,
  "naive mapping": /\bnaive\b/i,
  "instruction cost": /\bcost\b/i,
  "live": /\blive\b/i,
  "live range": /\blive ranges?\b/i,
  "live-out": /\blive-(?:out|in)\b/i,
  "interference graph": /\binterference\b/i,
  "degree": /\bdegrees?\b/i,
  "graph colouring": /\bcolou?r(?:s|ing|ed)?\b/i,
  "k-colourable": /\bk-colou?rab(?:le|ility)\b/i,
  "spill": /\bspill/i,
  "bytecode": /\bbytecode\b/i,
  "virtual machine": /\bvirtual machines?\b|\bVM\b/,
  "operand stack": /\boperand stack\b/i,
  "backpatching": /\bbackpatch/i,
};
for (const k of Object.keys(walk.glossary)) if (!TERMS[k]) err("glossary", `no lint pattern for "${k}"`);
for (const k of Object.keys(TERMS)) if (!walk.glossary[k]) err("glossary", `term "${k}" missing from glossary`);

const MARK_RE = /\*\*(.+?)\*\*|==(.+?)==|\+\+(.+?)\+\+|!!(.+?)!!|\[\[(.+?)\]\]/g;
const noCode = (t) => t.replace(/`[^`]*`/g, "`c`"); // code spans are literal (web/lib/walk/markup.ts)
const plain = (t) => t.replace(/\*\*|==|\+\+|!!|\[\[|\]\]|`/g, "");
const words = (t) => plain(t).split(/\s+/).filter((x) => /[\p{L}\p{N}ε∅Σ]/u.test(x)).length;

const namedAt = {};
const order = Object.fromEntries(scenes.map((s, i) => [s.id, i]));
scenes.forEach((s) => {
  (s.reveals || []).forEach((r, ri) => {
    for (const m of r.text.matchAll(/\*\*(.+?)\*\*/g)) {
      const bt = m[1].toLowerCase();
      const term = Object.keys(TERMS).find((k) => [k, k + "s", k + "es"].map((x) => x.toLowerCase()).includes(bt))
        ?? Object.keys(TERMS).find((k) => new RegExp("^(?:" + TERMS[k].source + ")$", TERMS[k].flags).test(m[1]));
      if (!term) { err(s.id, `bold "${m[1]}" is not a glossary term (bold is for new terms only)`); continue; }
      if (s.kind !== "name") err(s.id, `term "${term}" is bolded outside a Name-it scene`);
      if (namedAt[term]) err(s.id, `term "${term}" bolded again (first at ${namedAt[term].scene})`);
      else namedAt[term] = { scene: s.id, reveal: ri, index: m.index };
    }
  });
});
for (const term of Object.keys(TERMS)) if (!namedAt[term]) err("glossary", `term "${term}" is never named (bolded) in a Name-it scene`);

// No term before its Name-it scene (titles of Name-it scenes announce their terms and are exempt).
const sceneTextNoNameTitle = (s) => (s.kind === "name" ? allText({ ...s, title: "" }) : allText(s));
for (const s of scenes) {
  for (const [term, re] of Object.entries(TERMS)) {
    const at = namedAt[term];
    if (!at) continue;
    const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
    if (order[s.id] < order[at.scene]) {
      // a longer term that contains this one (e.g. "heap allocation" ⊃ "heap") is checked on its own
      const hit = sceneTextNoNameTitle(s).match(g);
      if (hit) err(s.id, `uses "${hit[0]}" (term "${term}") before its Name-it scene ${at.scene}`);
    } else if (s.id === at.scene) {
      s.reveals.forEach((r, ri) => {
        const body = [r.text, r.hinglish || ""].join("\n");
        const boldSpans = [...body.matchAll(/\*\*(.+?)\*\*/g)].map((b) => [b.index, b.index + b[0].length]);
        for (const m of body.matchAll(g)) {
          if (boldSpans.some(([a, z]) => m.index >= a && m.index < z)) continue;
          if (ri < at.reveal || (ri === at.reveal && m.index < at.index)) err(s.id, `reveal ${ri + 1} uses "${m[0]}" before bolding "${term}"`);
        }
      });
      for (const e of s.stage.items) if (!e.hidden && g.test(e.text)) { g.lastIndex = 0; err(s.id, `initial stage element ${e.id} shows "${term}" before it is named`); }
    }
  }
}

let interactive = 0;
for (const s of scenes) {
  const txt = (s.reveals || []).map((r) => r.text + " " + (r.hinglish || "")).join(" ");
  const n = words(txt);
  s._words = n;
  if (s.kind === "check" || s.kind === "try") {
    if (n < 6 || n > 60) err(s.id, `${n} words in reveals; check/try scenes allow 6–60`);
    interactive++;
  } else if (n < 40 || n > 90) err(s.id, `${n} words; spec allows 40–90 per scene`);
  if (s.check) {
    const wn = words(s.check.why);
    if (wn < 25 || wn > 90) err(s.id, `check.why has ${wn} words; want 25–90`);
  }
  const markTexts = noCode([...(s.reveals || []).map((r) => r.text), s.check?.prompt || ""].join("\n"));
  const marks = [...markTexts.matchAll(MARK_RE)];
  if (marks.length > 5) err(s.id, `${marks.length} marked spans; max 5`);
  const exam = marks.filter((m) => m[5] !== undefined);
  if (exam.length && s.kind !== "exam") err(s.id, "[[exam]] marks are for exam scenes only");
  if (s.kind === "exam" && !exam.length) err(s.id, "exam scene has no [[exam]] line");
  if (s.check?.options) {
    const ans = plain(s.check.options[s.check.answer]).trim();
    for (const m of marks) {
      const inner = plain(m.slice(1).find((x) => x !== undefined));
      if (inner.includes(ans)) err(s.id, `highlight "${inner}" contains the check answer`);
    }
    for (const e of s.stage.items) if (e.tone === "look" && plain(ans).includes(e.text)) err(s.id, `stage highlights the answer (${e.id})`);
    // the answer must not sit on the check's stage
    if (s.stage.items.some((e) => !e.hidden && e.text.includes(ans) && ans.length > 2)) err(s.id, `the check's stage shows the answer "${ans}"`);
  }
  for (const r of s.reveals || []) {
    for (const sent of plain(r.text).split(/(?<=[.!?])\s+/)) {
      const k = sent.split(/\s+/).filter(Boolean).length;
      if (k > 25) warn(s.id, `long sentence (${k} words): "${sent.slice(0, 60)}…"`);
    }
    for (const tag of ["**", "==", "++", "!!"]) {
      const c = noCode(r.text).split(tag).length - 1;
      if (c % 2) err(s.id, `unbalanced ${tag} in "${r.text.slice(0, 50)}…"`);
    }
  }
  if (/\bPractise\b/.test(allText(s))) err(s.id, 'the UI word is "Practice"');
}
counts.c = scenes.length;

const RANK = { why: 0, picture: 1, build: 2, name: 3, watchout: 4, try: 5, check: 6, exam: 7, recap: 0 };
for (const c of walk.concepts) {
  const kinds = c.scenes.map((s) => s.kind);
  const isRecap = kinds.includes("recap");
  for (let i = 1; i < kinds.length; i++) if (RANK[kinds[i]] < RANK[kinds[i - 1]] && !(isRecap && kinds[i] === "recap")) err(c.id, `scene order ${kinds.join(" → ")} breaks why → picture → build → name → watchout → try → check → exam`);
  const req = isRecap ? ["recap", "exam"] : ["why", "build", "name", "exam"];
  for (const k of req) if (!kinds.includes(k)) err(c.id, `missing compulsory ${k} scene`);
  if (kinds.filter((k) => k === "check").length > 1) err(c.id, "more than one Check");
  if (kinds.at(-1) !== "exam") err(c.id, "a concept ends with its exam line");
  const firstCheck = kinds.indexOf("check");
  if (firstCheck >= 0 && (firstCheck < kinds.indexOf("build") || firstCheck < kinds.indexOf("name"))) err(c.id, "Check before Build/Name-it");
  const hing = c.scenes.flatMap((s) => s.reveals.filter((r) => r.hinglish)).length;
  if (!isRecap && hing === 0) warn(c.id, "no Hinglish cue");
  if (hing > 2) warn(c.id, `${hing} Hinglish cues; aim for about one`);
}
const share = interactive / scenes.length;
if (share > 0.22) err("walk", `checks + try-its are ${(share * 100).toFixed(1)}% of scenes; max 22%`);

// =====================================================================
// REPORT
// =====================================================================
const byKind = {};
for (const s of scenes) byKind[s.kind] = (byKind[s.kind] || 0) + 1;
const wordsAll = scenes.filter((s) => !["check", "try"].includes(s.kind)).map((s) => s._words);
console.log(`walk.json: ${walk.concepts.length} concepts, ${scenes.length} scenes, ${Object.keys(walk.glossary).length} glossary terms`);
console.log("scenes by kind:", Object.entries(byKind).map(([k, v]) => `${k} ${v}`).join(", "));
console.log(`checks + try-its: ${interactive}/${scenes.length} = ${(share * 100).toFixed(1)}%`);
console.log(`words per explanation scene: min ${Math.min(...wordsAll)}, max ${Math.max(...wordsAll)}, mean ${(wordsAll.reduce((a, b) => a + b, 0) / wordsAll.length).toFixed(0)}`);
console.log(`(a) schema + layout: ${counts.a} scenes simulated reveal by reveal; ${counts.arrows} arrows checked for crossings`);
console.log(`(b) facts recomputed: ${counts.b}`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
