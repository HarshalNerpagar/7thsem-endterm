// Verifies lessons/b02-automata/walk.json (walkthrough v2, block 02), modelled on block 01's verifier.
//   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON lessons/b02-automata/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7, ids, move references, element overlap after every
//     reveal, automaton geometry (arrows, labels, states, tape) per stage layout, table fit;
// (b) recomputes every fact with small simulators: DFA runs (every trace move against the tape),
//     NFA current sets (the teal `active` sets after each reveal; no state rings there), ε-closures, move sets, subset construction
//     tables and machines, Thompson's construction, minimization passes, the scanner, every language
//     claim by brute force over all strings up to length 6, every set written in the text, every check;
// (c) lints the text rules of spec §3–§4.
// Exit code 1 if any error. Warnings do not fail.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const walk = JSON.parse(readFileSync(join(here, "walk.json"), "utf8"));
const data = walk.data || {};
const { compileRegex, testInput } = await import(join(root, "web/lib/walk/regex.ts"));
const { fitTable } = await import(join(root, "web/lib/walk/model.ts"));

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const counts = { a: 0, b: 0, c: 0 };

const scenes = walk.concepts.flatMap((c) => c.scenes.map((s) => ({ ...s, concept: c })));
const sceneById = Object.fromEntries(scenes.map((s) => [s.id, s]));
const LEGACY_MAX = 55; // steps in lessons/b02-automata/lesson.js

// =====================================================================
// (a) SCHEMA AND LAYOUT
// =====================================================================
const KINDS = ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"];
const EL_TYPES = ["text", "code", "chip", "box", "slot", "label", "char"];
const TONES = ["ink", "look", "reason", "trap", "exam", "muted"];
const MOVES = ["appear", "dim", "undim", "mark", "unmark", "hide", "group", "fly", "trace", "active", "arrow", "set", "tone"];
const ID_RE = /^[A-Za-z0-9_.:-]+$/;

if (walk.version !== 2) err("walk", "version must be 2");
if (typeof walk.title !== "string" || !walk.title) err("walk", "title missing");
for (const [k, v] of Object.entries(walk.glossary || {})) if (typeof v !== "string" || !v) err("glossary", `"${k}" has no definition`);

const seen = new Set();
const uniq = (id, where) => { if (seen.has(id)) err(where, `duplicate id "${id}"`); seen.add(id); };
for (const c of walk.concepts) {
  uniq(c.id, "concept");
  for (const f of ["id", "title", "examLine"]) if (typeof c[f] !== "string" || !c[f]) err(c.id, `concept.${f} missing`);
  if (!c.scenes?.length) err(c.id, "no scenes");
  for (const s of c.scenes) { uniq(s.id, "scene"); if (!ID_RE.test(s.id)) err(s.id, "scene id has characters the schema rejects"); }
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
    default: return [0, 0, 0];
  }
}
const rect = (el) => { const [w, h] = sizeOf(el); return { x0: el.x - w / 2, x1: el.x + w / 2, y0: el.y - h / 2, y1: el.y + h / 2 }; };
const GAP = 2;
const overlaps = (a, b) => !(a.x1 + GAP <= b.x0 || b.x1 + GAP <= a.x0 || a.y1 + GAP <= b.y0 || b.y1 + GAP <= a.y0);

// ---- automaton geometry: a copy of web/components/walk/stage-automaton.tsx edgeGeometry ----
const RS = 40;
function edgeGroups(m) {
  const map = new Map();
  for (const [f, s, t] of m.edges) { const id = `${f}->${t}`; if (!map.has(id)) map.set(id, { id, from: f, to: t, symbols: [] }); const g = map.get(id); if (!g.symbols.includes(s)) g.symbols.push(s); }
  return [...map.values()];
}
function geometry(m, pos) {
  const groups = edgeGroups(m);
  return groups.map((g) => {
    const A = { x: pos[g.from][0], y: pos[g.from][1] }, B = { x: pos[g.to][0], y: pos[g.to][1] };
    const txt = g.symbols.join(", "); const lw = txt.length * 18 + 16, lh = 36;
    const pts = [];
    if (g.from === g.to) {
      const s = { x: A.x - 20, y: A.y - RS + 4 }, e = { x: A.x + 20, y: A.y - RS + 4 }, c1 = { x: A.x - 62, y: A.y - 128 }, c2 = { x: A.x + 62, y: A.y - 128 };
      for (let i = 0; i <= 20; i++) { const t = i / 20, u = 1 - t; pts.push({ x: u ** 3 * s.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * e.x, y: u ** 3 * s.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * e.y }); }
      return { g, label: { x: A.x, y: A.y - 118 }, lw, lh, pts };
    }
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1, n = { x: dy / len, y: -dx / len };
    const reverse = groups.some((o) => o.from === g.to && o.to === g.from);
    const blocked = Object.entries(pos).some(([id, [x, y]]) => { if (id === g.from || id === g.to) return false; const t = ((x - A.x) * dx + (y - A.y) * dy) / (len * len); if (t <= 0 || t >= 1) return false; return Math.hypot(A.x + t * dx - x, A.y + t * dy - y) < RS + 22; });
    const bend = blocked ? Math.max(70, len * 0.24) : reverse ? 42 : 0;
    const C = { x: (A.x + B.x) / 2 + n.x * bend, y: (A.y + B.y) / 2 + n.y * bend };
    const dA = bend ? { x: C.x - A.x, y: C.y - A.y } : { x: dx, y: dy }, dB = bend ? { x: B.x - C.x, y: B.y - C.y } : { x: dx, y: dy };
    const la = Math.hypot(dA.x, dA.y) || 1, lb = Math.hypot(dB.x, dB.y) || 1;
    const s = { x: A.x + (dA.x / la) * RS, y: A.y + (dA.y / la) * RS }, e = { x: B.x - (dB.x / lb) * (RS + 2), y: B.y - (dB.y / lb) * (RS + 2) };
    const mid = bend ? { x: 0.25 * s.x + 0.5 * C.x + 0.25 * e.x, y: 0.25 * s.y + 0.5 * C.y + 0.25 * e.y } : { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 };
    for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(bend ? { x: (1 - t) ** 2 * s.x + 2 * (1 - t) * t * C.x + t * t * e.x, y: (1 - t) ** 2 * s.y + 2 * (1 - t) * t * C.y + t * t * e.y } : { x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t }); }
    return { g, label: { x: mid.x + n.x * 22, y: mid.y + n.y * 22 }, lw, lh, pts, len: Math.hypot(e.x - s.x, e.y - s.y) };
  });
}
function automatonProblems(m, pos, tapeLen) {
  const G = geometry(m, pos);
  const P = [];
  const ids = Object.keys(pos);
  const floor = tapeLen ? 512 : 600; // the tape is drawn from y = 520
  for (const [id, [x, y]] of Object.entries(pos)) if (x - RS < 0 || x + RS > 1000 || y - RS < 0 || y + RS > floor) P.push(`state ${id} leaves the stage${tapeLen ? " or meets the tape" : ""}`);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (Math.hypot(pos[ids[i]][0] - pos[ids[j]][0], pos[ids[i]][1] - pos[ids[j]][1]) < 2 * RS + 20) P.push(`states ${ids[i]} and ${ids[j]} too close`);
  const stt = pos[m.start];
  if (stt && stt[0] - RS - 70 < 0) P.push("no room for the start arrow");
  if (tapeLen) {
    const tw = tapeLen * 58 + 14 + 110; // cells plus the "read n/m" counter
    if (500 + tw / 2 > 1000) P.push("tape too long");
  }
  for (const a of G) {
    if (a.len !== undefined && a.len < 34) P.push(`arrow ${a.g.id} is only ${a.len.toFixed(0)} px long`);
    if (a.label.x - a.lw / 2 < 0 || a.label.x + a.lw / 2 > 1000 || a.label.y - a.lh / 2 < 0 || a.label.y + a.lh / 2 > floor) P.push(`label ${a.g.id} leaves the stage`);
    if (a.pts.some((p) => p.y > floor)) P.push(`arrow ${a.g.id} runs into the tape`);
    for (const [id, [x, y]] of Object.entries(pos)) {
      const cx = Math.max(a.label.x - a.lw / 2, Math.min(x, a.label.x + a.lw / 2)), cy = Math.max(a.label.y - a.lh / 2, Math.min(y, a.label.y + a.lh / 2));
      if (Math.hypot(cx - x, cy - y) < RS + 2) P.push(`label ${a.g.id} covers state ${id}`);
      if (id !== a.g.from && id !== a.g.to && a.pts.some((p) => Math.hypot(p.x - x, p.y - y) < RS + 4)) P.push(`arrow ${a.g.id} crosses state ${id}`);
    }
    if (stt && a.pts.some((p) => p.x > stt[0] - RS - 70 && p.x < stt[0] - RS && Math.abs(p.y - stt[1]) < 10)) P.push(`arrow ${a.g.id} crosses the start arrow`);
    for (const b of G) {
      if (a === b) continue;
      if (a.g.id < b.g.id && Math.abs(a.label.x - b.label.x) < (a.lw + b.lw) / 2 + 2 && Math.abs(a.label.y - b.label.y) < (a.lh + b.lh) / 2 + 2) P.push(`labels ${a.g.id} and ${b.g.id} overlap`);
      if (b.pts.some((p) => Math.abs(p.x - a.label.x) < a.lw / 2 - 2 && Math.abs(p.y - a.label.y) < a.lh / 2 - 2)) P.push(`label ${a.g.id} sits on arrow ${b.g.id}`);
    }
  }
  return P;
}

// ---- simulators ----
const sortStates = (xs) => [...xs].sort((a, b) => (/^\d+$/.test(a) && /^\d+$/.test(b) ? a - b : a.localeCompare(b, "en", { numeric: true })));
const eclose = (m, set) => {
  const out = new Set(set), stack = [...set];
  while (stack.length) { const s = stack.pop(); for (const [f, sym, t] of m.edges) if (f === s && sym === "ε" && !out.has(t)) { out.add(t); stack.push(t); } }
  return out;
};
const move = (m, set, a) => { const out = new Set(); for (const [f, sym, t] of m.edges) if (set.has(f) && sym === a) out.add(t); return out; };
const nfaSet = (m, str) => { let cur = eclose(m, new Set([m.start])); for (const c of str) cur = eclose(m, move(m, cur, c)); return cur; };
const accepts = (m, str) => [...nfaSet(m, str)].some((s) => m.accept.includes(s));
const isDfa = (m, alpha) => m.states.every((s) => alpha.every((a) => m.edges.filter(([f, sym]) => f === s && sym === a).length === 1)) && !m.edges.some(([, s]) => s === "ε");
const dfaStep = (m, s, a) => m.edges.find(([f, sym]) => f === s && sym === a)?.[2] ?? null;
const dfaRun = (m, str) => { const path = [m.start]; let s = m.start; for (const c of str) { s = dfaStep(m, s, c); path.push(s); if (s === null) break; } return path; };
const strings = (alpha, n = 6) => { const out = [""]; let layer = [""]; for (let k = 1; k <= n; k++) { layer = layer.flatMap((w) => alpha.map((a) => w + a)); out.push(...layer); } return out; };
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const fmt = (set) => `{${sortStates(set).join(", ")}}`;
const fact = (where, ok, msg) => { counts.b++; if (!ok) err(where, `FACT: ${msg}`); };
const M = data.machines || {};
const TB = data.tables || {};
const AB = ["a", "b"], BIN = ["0", "1"];

// Languages: [description, predicate or regex] checked by brute force up to length 6.
const langEq = (where, alpha, f, g, what) => {
  const bad = strings(alpha).find((w) => f(w) !== g(w));
  fact(where, bad === undefined, `${what} differ on "${bad === "" ? "ε" : bad}"`);
};
const rx = (p) => { const r = compileRegex(p); return (w) => r.test(w); };
const acc = (name) => (w) => accepts(M[name], w);

// Simulate every scene, reveal by reveal.
const finalStates = {};
const markStates = {}; // automaton scenes: sceneId -> [Set of marked (ringed) states after reveal 1, 2, ...]
const activeStates = {}; // automaton scenes: sceneId -> [Set of teal `active` states after reveal 1, 2, ...]
const traceEnd = {}; // automaton scenes with a tape: { state, read }
for (const s of scenes) {
  const w = s.id;
  if (!KINDS.includes(s.kind)) err(w, `bad kind ${s.kind}`);
  if (typeof s.title !== "string" || !s.title) err(w, "title missing");
  if (!Array.isArray(s.reveals) || s.reveals.length < 1 || s.reveals.length > 6) err(w, `reveals must be 1–6 (has ${s.reveals?.length})`);
  if ((s.kind === "check") !== !!s.check) err(w, "check field must be present exactly when kind is check");
  if ((s.kind === "try") !== !!s.widget) err(w, "widget field must be present exactly when kind is try");
  if (s.legacyStep !== undefined && !(Number.isInteger(s.legacyStep) && s.legacyStep >= 1 && s.legacyStep <= LEGACY_MAX)) err(w, `legacyStep must be an old step 1–${LEGACY_MAX}`);
  if (s.legacyStep === undefined) warn(w, "no legacyStep");
  if (s.check) {
    const k = s.check;
    if (!k.prompt || !k.why) err(w, "check needs prompt and why");
    if (!k.options) err(w, "this block uses option checks only");
    else {
      if (!(Number.isInteger(k.answer) && k.answer >= 0 && k.answer < k.options.length)) err(w, "check answer index out of range");
      for (const key of Object.keys(k.wrong || {})) if (!(Number(key) >= 0 && Number(key) < k.options.length) || Number(key) === k.answer) err(w, `wrong["${key}"] is not a wrong option`);
      if (Object.keys(k.wrong || {}).length !== k.options.length - 1) err(w, "every wrong option needs its own reason");
    }
  }
  if (s.widget) {
    const g = s.widget;
    if (g.kind === "dfa") { if (!M[g.ref] || typeof g.start !== "string") err(w, `bad dfa widget ${JSON.stringify(g)}`); else if (!isDfa(M[g.ref], [...new Set(M[g.ref].edges.map((e) => e[1]))])) err(w, "dfa widget machine is not a complete DFA"); }
    else if (g.kind === "regex") { try { compileRegex(g.pattern); } catch (e) { err(w, `regex widget pattern: ${e.message}`); } if (!Array.isArray(g.tests)) err(w, "regex tests missing"); }
    else err(w, `widget kind ${g.kind} not used by this block`);
  }
  const stage = s.stage;
  if (!stage) { err(w, "stage missing"); continue; }
  if (stage.kind === "automaton") {
    const m = M[stage.ref];
    if (!m) { err(w, `machine ${stage.ref} missing`); continue; }
    const pos = { ...m.layout, ...(stage.layout || {}) };
    for (const p of automatonProblems(m, pos, stage.input?.length)) err(w, `layout: ${p}`);
    const ids = new Set([...m.states, ...edgeGroups(m).map((g) => g.id)]);
    if (stage.input !== undefined) [...stage.input].forEach((_, i) => ids.add(`tape:${i}`));
    for (const h of stage.hidden || []) if (!ids.has(h)) err(w, `hidden id ${h} is not on the machine`);
    const vis = new Set([...ids].filter((i) => !(stage.hidden || []).includes(i)));
    const marked = new Set();
    let activeSet = new Set();
    activeStates[w] = [];
    let cur = stage.input !== undefined ? m.start : null, read = 0;
    const tape = [...(stage.input ?? "")];
    markStates[w] = [];
    s.reveals.forEach((r, ri) => {
      for (const mv of r.moves || []) {
        const ctx = `reveal ${ri + 1} ${mv.do}`;
        if (!MOVES.includes(mv.do) || ["fly", "group", "set", "tone"].includes(mv.do)) { err(w, `${ctx}: not available on an automaton stage`); continue; }
        const named = mv.do === "trace" ? mv.path : mv.ids || [mv.from, mv.to].filter(Boolean);
        for (const id of named) if (!ids.has(id)) err(w, `${ctx}: ${id} is not on the machine`);
        if (mv.do === "appear") for (const id of mv.ids) vis.add(id);
        if (mv.do === "hide") for (const id of mv.ids) vis.delete(id);
        if (mv.do === "mark") for (const id of mv.ids) { if (!vis.has(id)) err(w, `${ctx}: marks hidden ${id}`); marked.add(id); }
        if (mv.do === "unmark") for (const id of mv.ids) marked.delete(id);
        if (mv.do === "active") {
          for (const id of mv.ids) { if (!m.states.includes(id)) err(w, `${ctx}: ${id} is not a state`); else if (!vis.has(id)) err(w, `${ctx}: hidden state ${id}`); }
          activeSet = new Set(mv.ids);
        }
        if (mv.do === "appear") for (const id of mv.ids) if (id.includes("->")) { const [f, t] = id.split("->"); if (!vis.has(f) || !vis.has(t)) err(w, `${ctx}: arrow ${id} appears before its states`); }
        if (mv.do === "trace") {
          if (stage.input === undefined) { err(w, `${ctx}: traces are only used with a tape in this block`); continue; }
          for (const id of mv.path) {
            if (!id.includes("->")) { err(w, `${ctx}: trace step ${id} must be an arrow`); continue; }
            const [f, t] = id.split("->");
            if (!vis.has(id)) err(w, `${ctx}: traces hidden arrow ${id}`);
            if (f !== cur) err(w, `${ctx}: arrow ${id} does not leave the current state ${cur}`);
            const sym = tape[read];
            fact(w, sym !== undefined && m.edges.some(([a, b, c]) => a === f && b === sym && c === t), `trace step ${read + 1}: ${id} is not the arrow for "${sym}"`);
            cur = t; read++;
          }
        }
      }
      markStates[w].push(new Set([...marked].filter((x) => m.states.includes(x))));
      activeStates[w].push(new Set(activeSet));
    });
    if (stage.input !== undefined) traceEnd[w] = { state: cur, read, input: stage.input, machine: stage.ref };
    continue;
  }
  if (stage.kind === "table") {
    const t = TB[stage.ref];
    if (!t) { err(w, `table ${stage.ref} missing`); continue; }
    const fit = fitTable(t, { reason: stage.reason !== undefined });
    if (fit.mode === "fit" && (fit.overflow || fit.font < 22)) err(w, `table ${stage.ref} only fits at ${fit.font}px${fit.overflow ? " and overflows" : ""}`);
    const ids = new Set(t.cols.map((c) => `col:${c}`));
    for (const r of t.rows) { ids.add(r.head); for (const c of t.cols) ids.add(`${r.head}:${c}`); }
    if (stage.reason !== undefined) ids.add("reason");
    for (const h of stage.hidden || []) if (!ids.has(h)) err(w, `hidden id ${h} is not in the table`);
    const texts = new Map([...ids].map((i) => [i, null]));
    const vis = new Set([...ids].filter((i) => !(stage.hidden || []).includes(i)));
    for (const r of s.reveals) for (const mv of r.moves || []) {
      if (!MOVES.includes(mv.do) || ["fly", "group", "arrow", "trace"].includes(mv.do)) { err(w, `${mv.do} not used on table stages here`); continue; }
      for (const id of mv.ids || [mv.id]) if (!ids.has(id)) err(w, `move ${mv.do} names ${id}, not in the table`);
      if (mv.do === "appear") for (const id of mv.ids) vis.add(id);
      if (mv.do === "mark") for (const id of mv.ids) if (!vis.has(id)) err(w, `marks hidden ${id}`);
      if (mv.do === "active") err(w, "active works on an automaton stage only");
      if (mv.do === "set") texts.set(mv.id, mv.text);
    }
    for (const r of t.rows) for (const c of t.cols) if (!vis.has(`${r.head}:${c}`)) warn(w, `cell ${r.head}:${c} is still hidden at the end`);
    finalStates[w] = { table: t, texts, reason: texts.get("reason") ?? stage.reason };
    continue;
  }
  if (stage.kind !== "elements") { err(w, `stage kind ${stage.kind} not used by this block`); continue; }
  const els = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!ID_RE.test(el.id)) err(w, `element id ${el.id} has characters the schema rejects`);
    if (!EL_TYPES.includes(el.type)) err(w, `${el.id}: bad type ${el.type}`);
    if (el.tone && !TONES.includes(el.tone)) err(w, `${el.id}: bad tone ${el.tone}`);
    if (typeof el.text !== "string") err(w, `${el.id}: text must be a string`);
    els.set(el.id, { ...el, visible: !el.hidden });
  }
  const filled = new Set();
  const need = (id, ctx) => { if (!els.has(id)) err(w, `${ctx} references missing element "${id}"`); return els.get(id); };
  const checkState = (lbl) => {
    const vis = [...els.values()].filter((e) => e.visible && e.text !== "" && !(e.type === "slot" && filled.has(e.id)));
    const visAll = [...els.values()].filter((e) => e.visible && !(e.type === "slot" && filled.has(e.id)));
    for (const e of visAll) {
      const r = rect(e);
      if (r.x0 < 0 || r.x1 > 1000 || r.y0 < 0 || r.y1 > 600) err(w, `${lbl}: ${e.id} leaves the 1000x600 stage`);
      const [wd, , nd] = sizeOf(e);
      if (nd > wd) err(w, `${lbl}: text of ${e.id} ("${e.text}") is wider than its w=${wd}`);
    }
    const solid = visAll.filter((e) => e.type === "slot" || e.text !== "");
    for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) if (overlaps(rect(solid[i]), rect(solid[j]))) err(w, `${lbl}: ${solid[i].id} overlaps ${solid[j].id}`);
    void vis;
  };
  checkState("start");
  s.reveals.forEach((rv, ri) => {
    if (typeof rv.text !== "string" || !rv.text) err(w, `reveal ${ri + 1} has no text`);
    for (const mv of rv.moves || []) {
      const ctx = `reveal ${ri + 1} ${mv.do}`;
      if (!MOVES.includes(mv.do)) { err(w, `${ctx}: unknown move`); continue; }
      if (["appear", "dim", "undim", "mark", "unmark", "hide", "tone"].includes(mv.do)) {
        for (const id of mv.ids || []) { const e = need(id, ctx); if (e) { if (mv.do === "appear") e.visible = true; if (mv.do === "hide") e.visible = false; if (mv.do === "mark" && !e.visible) err(w, `${ctx}: marks hidden ${id}`); } }
      } else if (mv.do === "fly") {
        const e = need(mv.id, ctx), t = need(mv.to, ctx);
        if (t && t.type !== "slot") err(w, `${ctx}: target ${mv.to} is not a slot`);
        if (t && filled.has(t.id)) err(w, `${ctx}: slot ${mv.to} is already filled`);
        if (e && t) { e.x = t.x; e.y = t.y; e.visible = true; filled.add(t.id); }
      } else if (mv.do === "trace") {
        for (const id of mv.path) { const e = need(id, ctx); if (e && !e.visible) err(w, `${ctx}: trace lights hidden ${id}`); }
      } else if (mv.do === "arrow") {
        const a = need(mv.from, ctx), b = need(mv.to, ctx);
        if (a && b && (!a.visible || !b.visible)) err(w, `${ctx}: arrow ${mv.from}→${mv.to} touches a hidden element`);
      } else if (mv.do === "set") { const e = need(mv.id, ctx); if (e) e.text = mv.text; }
      else err(w, `${ctx}: not used on elements stages here`);
    }
    checkState(`after reveal ${ri + 1}`);
  });
  finalStates[w] = els;
}
counts.a = scenes.length;

// =====================================================================
// (b) FACTS
// =====================================================================
const allText = (s) => {
  const parts = [s.title, ...(s.reveals || []).flatMap((r) => [r.text, r.hinglish || ""])];
  if (s.stage?.items) parts.push(...s.stage.items.map((e) => e.text));
  if (s.stage?.reason) parts.push(s.stage.reason);
  for (const r of s.reveals || []) for (const m of r.moves || []) if (m.do === "set") parts.push(m.text);
  if (s.check) parts.push(s.check.prompt, ...(s.check.options || []), s.check.why, ...Object.values(s.check.wrong || {}));
  return parts.join("\n");
};
const shows = (sid, str) => fact(sid, allText(sceneById[sid]).includes(str), `scene does not show "${str}"`);

// --- machines are what they claim to be --------------------------------
for (const n of ["beat1"]) fact("data", M[n].edges.length === 1, "beat1 is one arrow");
for (const n of ["ends1", "contains1", "starts1"]) fact(n, isDfa(M[n], BIN), `${n} is a complete DFA over {0, 1}`);
for (const n of ["abb", "lecdfa", "abbmin", "abdfa"]) fact(n, isDfa(M[n], AB), `${n} is a complete DFA over {a, b}`);
fact("contestdfa", isDfa(M.contestdfa, ["a"]), "contestdfa is a complete DFA over {a}");
for (const n of ["nfa1", "eps", "lec", "abnfa", "contest", "thfull"]) fact(n, !isDfa(M[n], [...new Set(M[n].edges.map((e) => e[1]).filter((x) => x !== "ε"))]), `${n} is a true NFA`);
fact("contest", JSON.stringify(M.contest.edges.map((e) => e.join(" ")).sort()) === JSON.stringify(["q1 ε q2", "q1 ε q3", "q2 a q3", "q3 ε q2", "q2 ε q4", "q3 a q4"].sort()) && M.contest.start === "q1" && sameSet(M.contest.accept, ["q4"]), "contest NFA is the printed Contest 1 Q2 machine");
fact("lec", M.lec.edges.length === 9 && M.lec.start === "q0" && sameSet(M.lec.accept, ["q3", "q4"]), "Lecture 04 p. 13 NFA");

// --- languages, by brute force ------------------------------------------
langEq("ends1", BIN, acc("ends1"), (w) => w.endsWith("1"), "ends1 and 'ends in 1'");
langEq("ends1", BIN, acc("ends1"), rx("(0|1)*1"), "ends1 and (0|1)*1");
langEq("contains1", BIN, acc("contains1"), (w) => w.includes("1"), "contains1 and 'contains a 1'");
langEq("starts1", BIN, acc("starts1"), (w) => w.startsWith("1"), "starts1 and 'starts with 1'");
langEq("nfa1", BIN, acc("nfa1"), acc("ends1"), "nfa1 and ends1");
langEq("abb", AB, acc("abb"), (w) => w.endsWith("abb"), "abb and 'ends in abb'");
langEq("abb", AB, acc("abb"), rx("(a|b)*abb"), "abb and (a|b)*abb");
langEq("abb", AB, acc("abb"), rx("(a+b)*abb".replace(/\+/g, "|")), "abb and her (a+b)*abb");
langEq("thfull", AB, acc("thfull"), acc("abb"), "Thompson NFA and the abb DFA");
langEq("abbmin", AB, acc("abbmin"), acc("abb"), "minimized DFA and the abb DFA");
langEq("eps", AB, acc("eps"), (w) => w === "a", "eps NFA and {a}");
langEq("lec", AB, acc("lec"), (w) => w.includes("b"), "Lecture NFA and 'at least one b'");
langEq("lecdfa", AB, acc("lecdfa"), acc("lec"), "Lecture DFA and NFA");
langEq("lecdfa", AB, acc("lecdfa"), rx("(a|b)*b(a|b)*"), "Lecture DFA and (a|b)*b(a|b)*");
langEq("abnfa", AB, acc("abnfa"), (w) => w.endsWith("ab"), "ab NFA and 'ends in ab'");
langEq("abdfa", AB, acc("abdfa"), acc("abnfa"), "ab DFA and NFA");
langEq("abdfa", AB, acc("abdfa"), rx("(a|b)*ab"), "ab DFA and (a|b)*ab");
langEq("contest", ["a"], acc("contest"), rx("a*"), "Contest NFA and a*");
langEq("contestdfa", ["a"], acc("contestdfa"), acc("contest"), "Contest DFA and NFA");
fact("contest", !rx("a+")("") && rx("a*")(""), "a+ and a* differ exactly on ε");
for (const [sid, re] of [["c04-name", "(a|b)*abb"], ["c09-build4", "(a|b)*b(a|b)*"], ["c12-exam", "(a|b)*ab"], ["c13-build4", "a*"], ["c01-why", "(0|1)*1"]]) shows(sid, re);

// --- state meanings, by brute force -------------------------------------
const endState = (m, w) => dfaRun(m, w).at(-1);
for (const w of strings(AB)) {
  const s = endState(M.abb, w);
  const want = w.endsWith("abb") ? "q3" : w.endsWith("ab") ? "q2" : w.endsWith("a") ? "q1" : "q0";
  if (s !== want) { fact("c04-build2", false, `abb on "${w}" ends in ${s}, meaning says ${want}`); break; }
  const l = endState(M.lecdfa, w);
  if ((l === "01") !== !w.includes("b")) { fact("c09-build4", false, `01 should mean "no b yet" (${w})`); break; }
  const d = endState(M.abdfa, w);
  const wantD = w.endsWith("ab") ? "03" : w.endsWith("a") ? "012" : "0";
  if (d !== wantD) { fact("c12-build3", false, `ab DFA on "${w}" ends in ${d}, meaning says ${wantD}`); break; }
}
counts.b += 3;
for (const w of strings(BIN)) {
  if ((endState(M.contains1, w) === "q1") !== w.includes("1")) { fact("c03-build1", false, `q1 should mean "seen a 1" (${w})`); break; }
  if ((endState(M.starts1, w) === "dead") !== w.startsWith("0")) { fact("c03-build3", false, `dead should mean "started with 0" (${w})`); break; }
}
counts.b += 2;

// --- DFA runs on the tape -----------------------------------------------
const RUNS = { "c01-build1": "q1", "c02-build1": "reject", "c02-build2": "accept", "c03-build2": "accept", "c04-build1": "accept", "c04-watch": "reject" };
for (const [sid, want] of Object.entries(RUNS)) {
  const t = traceEnd[sid];
  if (!t) { fact(sid, false, "no tape run"); continue; }
  fact(sid, t.read === t.input.length, `trace reads ${t.read} of ${t.input.length} symbols`);
  const m = M[t.machine];
  fact(sid, t.state === dfaRun(m, t.input).at(-1), `trace ends in ${t.state}, the DFA ends in ${dfaRun(m, t.input).at(-1)}`);
  if (want === "accept" || want === "reject") fact(sid, (m.accept.includes(t.state) ? "accept" : "reject") === want, `${t.input} should be ${want}ed`);
  else fact(sid, t.state === want, `ends in ${want}`);
}
fact("c02-build1", /answer is !!no!!/.test(allText(sceneById["c02-build1"])), "0110 verdict stated as no");
fact("c02-build2", allText(sceneById["c02-build2"]).includes("answer is yes"), "101 verdict stated as yes");
for (const [sid, str] of [["c02-watch", "0110"], ["c02-watch", "0111"]]) {
  const path = dfaRun(M.ends1, str).join(" ");
  shows(sid, `${str}: ${path}`);
}

// --- NFA current sets (teal `active` fills) after given reveals -----------
const RINGS = [
  // [scene, reveal (1-based), machine, prefix read so far, beat: "closed" or the symbol whose move was just taken]
  ["c05-build1", 2, "nfa1", "", "closed"], ["c05-build1", 3, "nfa1", "1", "closed"], ["c05-build1", 4, "nfa1", "10", "closed"], ["c05-build1", 5, "nfa1", "101", "closed"],
  ["c06-build1", 3, "eps", "", "closed"], ["c06-build1", 4, "eps", "a", "closed"],
  ["c07-build1", 1, "lec", "", "closed"], ["c07-build1", 2, "lec", "", "a"], ["c07-build1", 3, "lec", "a", "closed"], ["c07-build1", 4, "lec", "a", "b"], ["c07-build1", 5, "lec", "ab", "closed"],
];
for (const [sid, r, mn, prefix, beat] of RINGS) {
  const m = M[mn];
  const want = beat === "closed" ? nfaSet(m, prefix) : move(m, nfaSet(m, prefix), beat);
  const got = activeStates[sid]?.[r - 1];
  fact(sid, got && sameSet([...got], [...want]), `teal set after reveal ${r} is ${got ? fmt(got) : "?"}, expected ${fmt(want)}`);
}
fact("c06-build1", sameSet([...activeStates["c06-build1"][1]], ["r0", "r1"]) && [...activeStates["c06-build1"][1]].every((x) => nfaSet(M.eps, "").has(x)), "partial closure teal set");
fact("c09-why", sameSet([...(activeStates["c09-why"]?.[1] ?? [])], [...nfaSet(M.lec, "")]), "c09-why teal set is the start closure");
// No ring (mark) on any state where it could pass for a double ring: the c01 DFA scenes
// and every NFA current-set scene show clones as teal fills only.
for (const [sid, sets] of Object.entries(markStates)) {
  if (!/^c0[1567]-/.test(sid) && sid !== "c09-why") continue;
  sets.forEach((set, i) => fact(sid, set.size === 0, `reveal ${i + 1} rings state(s) ${fmt(set)}: use active (teal) or mark an arrow instead`));
}

// --- tables -----------------------------------------------------------
const listCell = (set) => (set.size ? sortStates(set).join(", ") : "–");
const setCell = (set) => `{${sortStates(set).join(", ")}}`;
const tbl = (name) => TB[name];
const cellOf = (t, head, c) => t.rows.find((r) => r.head === head).cells[t.cols.indexOf(c)];
// transition tables of a DFA
{
  const t = tbl("ends1");
  for (const r of t.rows) { const s = r.head.replace(/^[→+–\s]+/, ""); for (const c of t.cols) fact("ends1 table", cellOf(t, r.head, c) === dfaStep(M.ends1, s, c), `δ(${s}, ${c})`); }
  fact("ends1 table", t.rows[0].head === "→ q0" && t.rows[1].head === "+ q1", "→ and + marks");
}
// run table
{
  const t = tbl("run0110"), path = dfaRun(M.ends1, "0110");
  t.rows.forEach((r, i) => fact("run0110", r.cells.join(" ") === `${path[i]} ${"0110"[i]} ${path[i + 1]}`, `row ${i + 1}`));
}
// NFA current-set table
{
  const t = tbl("nfa101");
  t.rows.forEach((r, i) => { const pre = "101".slice(0, i); fact("nfa101", r.cells[1] === setCell(nfaSet(M.nfa1, pre)) && r.cells[0] === (i ? "101"[i - 1] : "–"), `row ${i}`); });
}
// free-reach table
for (const r of tbl("epsreach").rows) fact("epsreach", r.cells[0] === setCell(eclose(M.eps, new Set([r.head]))), `ε-closure(${r.head})`);
// move / close table
{
  const t = tbl("lecrun");
  fact("lecrun", t.rows[0].cells[1] === setCell(nfaSet(M.lec, "")), "start row");
  ["a", "b"].forEach((c, i) => {
    const prev = nfaSet(M.lec, "ab".slice(0, i));
    const mv = move(M.lec, prev, c);
    fact("lecrun", t.rows[i + 1].head === c && t.rows[i + 1].cells[0] === setCell(mv) && t.rows[i + 1].cells[1] === setCell(eclose(M.lec, mv)), `row ${c}`);
  });
}
// NFA tables with the ε-closure column
for (const [tn, mn] of [["lecnfa", "lec"], ["abnfa", "abnfa"], ["contestnfa", "contest"]]) {
  const t = tbl(tn), m = M[mn];
  for (const r of t.rows) for (const c of t.cols) {
    const want = c === "ε-closure" ? listCell(eclose(m, new Set([r.head]))) : listCell(move(m, new Set([r.head]), c));
    fact(tn, cellOf(t, r.head, c) === want, `${r.head}, ${c}: "${cellOf(t, r.head, c)}" should be "${want}"`);
  }
}

// --- subset construction ------------------------------------------------
const digits = (set) => sortStates([...set].map((s) => s.replace(/^q/, ""))).join("");
function subset(m, alpha, name = digits) {
  const start = eclose(m, new Set([m.start]));
  const order = [start], key = (s) => sortStates(s).join(","), seenK = new Map([[key(start), 0]]);
  const rows = [];
  for (let i = 0; i < order.length; i++) {
    const T = order[i], row = {};
    for (const a of alpha) {
      const U = eclose(m, move(m, T, a));
      if (!seenK.has(key(U))) { seenK.set(key(U), order.length); order.push(U); }
      row[a] = U;
    }
    rows.push(row);
  }
  const names = order.map((s, i) => (typeof name === "function" ? name(s) : name[i]));
  const nameOf = (U) => names[seenK.get(key(U))];
  return {
    names, sets: order,
    rows: rows.map((row, i) => ({ head: names[i], cells: Object.fromEntries(alpha.map((a) => [a, nameOf(row[a])])) })),
    accept: order.map((s, i) => [...s].some((x) => m.accept.includes(x)) ? names[i] : null).filter(Boolean),
    start: names[0],
  };
}
const SUB = { lec: subset(M.lec, AB), abnfa: subset(M.abnfa, AB), contest: subset(M.contest, ["a"]) };
const stripHead = (h) => h.replace(/^[→+–\s]+/, "");
for (const [tn, sn, markScene] of [["lecdfa", "lec", "c09-build2"], ["abdfa", "abnfa", "c12-build2"], ["contestdfa", "contest", "c13-build2"]]) {
  const t = tbl(tn), sub = SUB[sn];
  fact(tn, JSON.stringify(t.rows.map((r) => r.head)) === JSON.stringify(sub.names), `rows ${t.rows.map((r) => r.head)} should be ${sub.names} in discovery order`);
  for (const r of sub.rows) for (const c of t.cols) fact(tn, cellOf(t, r.head, c) === r.cells[c], `${r.head} on ${c}`);
  // the marks set at the end of the build scene
  const texts = finalStates[markScene]?.texts;
  for (const h of sub.names) {
    const shown = texts?.get(h) ?? h;
    const plus = /\+/.test(shown), arrowMark = /[→–]/.test(shown);
    fact(markScene, stripHead(shown) === h && plus === sub.accept.includes(h) && arrowMark === (h === sub.start), `row head "${shown}" marks`);
  }
  // the drawn DFA is the constructed one
  const dm = { lec: M.lecdfa, abnfa: M.abdfa, contest: M.contestdfa }[sn];
  fact(tn, sameSet(dm.states, sub.names) && dm.start === sub.start && sameSet(dm.accept, sub.accept), "drawn DFA states, start, accepting");
  for (const r of sub.rows) for (const c of t.cols) fact(tn, dfaStep(dm, r.head, c) === r.cells[c], `drawn arrow ${r.head} –${c}→`);
}
fact("c09-name", (() => { const tx = finalStates["c09-name"]?.texts; return tx?.get("0124") === "+ 0124" && tx?.get("01") === "→ 01"; })(), "name scene shows the marked heads");
// sets and moves written in the reason lines and the text: "X –a→ move {..} → close {..}"
const machineFor = { c06: "eps", c07: "lec", c09: "lec", c12: "abnfa", c13: "contest" };
let claims = 0;
for (const s of scenes) {
  const mn = machineFor[s.concept.id];
  if (!mn) continue;
  const m = M[mn], sub = SUB[mn];
  // trap-toned stage text shows a deliberate wrong answer
  const txt = allText({ ...s, stage: { ...s.stage, items: (s.stage.items || []).filter((e) => e.tone !== "trap") } });
  for (const mm of txt.matchAll(/(\w+) –(\w)→ move \{([^}]*)\} → close \{([^}]*)\}/g)) {
    claims++;
    const T = sub.sets[sub.names.indexOf(mm[1])];
    if (!T) { fact(s.id, false, `unknown DFA state ${mm[1]}`); continue; }
    const mv = move(m, T, mm[2]);
    fact(s.id, setCell(mv) === `{${mm[3]}}` && setCell(eclose(m, mv)) === `{${mm[4]}}`, `${mm[0]}: move ${setCell(mv)}, close ${setCell(eclose(m, mv))}`);
  }
  for (const mm of txt.matchAll(/ε-closure\((q?\w+)\) = \{([^}]*)\}/g)) {
    claims++;
    if (!m.states.includes(mm[1])) continue;
    fact(s.id, setCell(eclose(m, new Set([mm[1]]))) === `{${mm[2]}}`, `${mm[0]}`);
  }
  for (const mm of txt.matchAll(/move \{([^}]*)\}, close \{([^}]*)\}/g)) {
    claims++;
    const set = new Set(mm[1].split(/,\s*/));
    fact(s.id, setCell(eclose(m, set)) === `{${mm[2]}}`, `close of {${mm[1]}}`);
  }
}
fact("c09-build2", SUB.lec.names.join(" ") === "01 0124 0134", "her names 01, 0124, 0134");
fact("c13-build2", SUB.contest.names.join(" ") === "1234 234" && sameSet(SUB.contest.accept, ["1234", "234"]), "Contest: 1234 and 234, both accepting");
fact("c12-build2", SUB.abnfa.names.join(" ") === "0 012 03" && sameSet(SUB.abnfa.accept, ["03"]), "ab: 0, 012, 03; only 03 accepting");

// --- Thompson's construction (her numbering: base, union, star, then concatenation merges) ---
function thompson(re) {
  let n = 0; const edges = [];
  const sym = (a) => { const i = String(n++), f = String(n++); edges.push([i, a, f]); return { i, f }; };
  const union = (s, t) => { const i = String(n++), f = String(n++); edges.push([i, "ε", s.i], [i, "ε", t.i], [s.f, "ε", f], [t.f, "ε", f]); return { i, f }; };
  const star = (s) => { const i = String(n++), f = String(n++); edges.push([i, "ε", s.i], [s.f, "ε", f], [s.f, "ε", s.i], [i, "ε", f]); return { i, f }; };
  const cat = (s, a) => { const f = String(n++); edges.push([s.f, a, f]); return { i: s.i, f }; }; // merge: the next symbol starts at s.f
  const m = /^\(a\|b\)\*(\w+)$/.exec(re);
  let frag = star(union(sym("a"), sym("b")));
  for (const c of m[1]) frag = cat(frag, c);
  const states = [...new Set(edges.flatMap(([f, , t]) => [f, t]))];
  return { states, start: frag.i, accept: [frag.f], edges };
}
const th = thompson("(a|b)*abb");
const edgeKey = (e) => e.join(" ");
fact("thfull", sameSet(M.thfull.edges.map(edgeKey), th.edges.map(edgeKey)) && M.thfull.start === th.start && sameSet(M.thfull.accept, th.accept) && M.thfull.states.length === 11, "thfull is Thompson's (a|b)*abb with states 0–10, start 6, accept 10");
fact("thstar", M.thstar.edges.every((e) => th.edges.some((x) => edgeKey(x) === edgeKey(e))) && M.thstar.start === "6" && sameSet(M.thstar.accept, ["7"]), "thstar is the (a|b)* fragment");
fact("thunion", M.thunion.edges.every((e) => th.edges.some((x) => edgeKey(x) === edgeKey(e))) && M.thunion.start === "4" && sameSet(M.thunion.accept, ["5"]), "thunion is the a|b fragment");
langEq("thstar", AB, acc("thstar"), rx("(a|b)*"), "thstar and (a|b)*");
langEq("thunion", AB, acc("thunion"), rx("a|b"), "thunion and a|b");
langEq("tha", AB, acc("tha"), (w) => w === "a", "tha and {a}");
const th2 = thompson("(a|b)*a");
fact("c08-check", th2.states.length === 9 && sceneById["c08-check"].check.options[sceneById["c08-check"].check.answer] === "9", `(a|b)*a gives ${th2.states.length} states`);
langEq("c08-check", AB, (w) => accepts(th2, w), rx("(a|b)*a"), "Thompson (a|b)*a");

// --- the A–E table is the subset construction of the Thompson NFA ---------
const abbSub = subset(th, AB, ["A", "B", "C", "D", "E"]);
{
  const t = tbl("abbsub");
  fact("abbsub", JSON.stringify(t.rows.map((r) => stripHead(r.head))) === JSON.stringify(abbSub.names), "rows A–E in discovery order");
  for (const r of abbSub.rows) for (const c of AB) fact("abbsub", cellOf(t, t.rows.find((x) => stripHead(x.head) === r.head).head, c) === r.cells[c], `${r.head} on ${c}`);
  fact("abbsub", sameSet(abbSub.accept, ["E"]) && t.rows[0].head === "→ A" && t.rows[4].head === "+ E", "only E accepting; marks");
  fact("c10-why", setCell(abbSub.sets[0]) === "{0, 2, 4, 6, 7}" && abbSub.sets.filter((x) => x.has("10")).length === 1 && abbSub.sets[4].has("10"), "reason line sets");
}

// --- minimization by partition --------------------------------------------
function minimize(rows, accept) {
  const states = rows.map((r) => r.head);
  let groups = [states.filter((s) => accept.includes(s)), states.filter((s) => !accept.includes(s))];
  const passes = [];
  for (;;) {
    const gOf = (s) => groups.findIndex((g) => g.includes(s));
    const next = [];
    const split = [];
    for (const g of groups) {
      const by = new Map();
      for (const s of g) { const r = rows.find((x) => x.head === s); const k = AB.map((a) => gOf(r.cells[a])).join(","); if (!by.has(k)) by.set(k, []); by.get(k).push(s); }
      const parts = [...by.values()];
      if (parts.length > 1) split.push(...parts.slice(1).flat());
      next.push(...parts);
    }
    passes.push(split);
    if (next.length === groups.length) return { groups, passes };
    groups = next;
  }
}
const mn = minimize(abbSub.rows, abbSub.accept);
fact("c10-build2", JSON.stringify(mn.passes[0]) === JSON.stringify(["D"]), `pass 1 splits ${mn.passes[0]}`);
fact("c10-build3", JSON.stringify(mn.passes[1]) === JSON.stringify(["B"]) && mn.passes[2].length === 0, `pass 2 splits ${mn.passes[1]}, pass 3 splits ${mn.passes[2]}`);
fact("c10-build4", sameSet(mn.groups.map((g) => g.join("")), ["AC", "B", "D", "E"]), `final groups ${mn.groups.map((g) => g.join(""))}`);
{
  const gName = (s) => mn.groups.find((g) => g.includes(s)).join("");
  for (const r of abbSub.rows) for (const a of AB) fact("abbmin", dfaStep(M.abbmin, gName(r.head), a) === gName(r.cells[a]), `merged arrow ${gName(r.head)} –${a}→`);
  fact("abbmin", M.abbmin.start === gName("A") && sameSet(M.abbmin.accept, ["E"]), "start AC, accepting E");
  const iso = { AC: "q0", B: "q1", D: "q2", E: "q3" };
  fact("c10-build4", M.abbmin.edges.every(([f, a, t]) => dfaStep(M.abb, iso[f], a) === iso[t]), "AC, B, D, E play q0, q1, q2, q3");
}
// the pass labels written on the stage
{
  const gIn = (groups) => (s) => groups.find((g) => g.includes(s));
  const lab = (groups, names) => (s) => { const r = abbSub.rows.find((x) => x.head === s); return `${s}: ` + AB.map((a) => `${a}→${names(gIn(groups)(r.cells[a]))}`).join("  "); };
  const p1 = lab([["E"], ["A", "B", "C", "D"]], (g) => (g.includes("E") ? "g1" : "g2"));
  const s2 = sceneById["c10-build2"].reveals.flatMap((r) => r.moves || []).filter((m) => m.do === "set");
  for (const st of s2) fact("c10-build2", st.text === p1(st.id.slice(1)), `"${st.text}" should be "${p1(st.id.slice(1))}"`);
  const p2 = lab([["E"], ["A", "B", "C"], ["D"]], (g) => (g.includes("E") ? "g1" : g.includes("D") ? "g3" : "g2"));
  const p3 = lab([["E"], ["A", "C"], ["D"], ["B"]], (g) => g.join(""));
  const s3 = sceneById["c10-build3"].reveals.map((r) => (r.moves || []).filter((m) => m.do === "set" && m.text));
  for (const st of s3[0]) fact("c10-build3", st.text === p2(st.id.slice(1)), `"${st.text}" should be "${p2(st.id.slice(1))}"`);
  for (const st of s3[2]) fact("c10-build3", st.text === p3(st.id.slice(1)), `"${st.text}" should be "${p3(st.id.slice(1))}"`);
}

// --- scanner (Lecture 04 pp. 24–25) ----------------------------------------
function scan(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/[a-z]/i.test(c)) { let j = i; while (j < src.length && /[a-z0-9]/i.test(src[j])) j++; out.push(`ID(${src.slice(i, j)})`); i = j; }
    else if (/\d/.test(c)) { let j = i; while (j < src.length && /\d/.test(src[j])) j++; out.push(`NUM(${src.slice(i, j)})`); i = j; }
    else if (c === ">") { if (src[i + 1] === "=") { out.push("GE"); i += 2; } else { out.push("GT"); i += 1; } }
    else throw new Error(`no token for ${c}`);
  }
  return out;
}
fact("c11-build1", scan("count>=10").join(" ") === "ID(count) GE NUM(10)", "count>=10 → ID GE NUM");
for (const t of scan("count>=10")) shows("c11-build1", t);
{
  const k = sceneById["c11-check"].check;
  fact("c11-check", scan("count>1").map((t) => t.replace(/\(.*\)/, "")).join(" ") === k.options[k.answer], "count>1 → ID GT NUM");
}

// --- every check, recomputed ------------------------------------------------
const ans = (sid) => { const k = sceneById[sid].check; return k.options[k.answer]; };
fact("c01-check", dfaStep(M.ends1, "q1", "1") === "q1" && ans("c01-check").startsWith("q1"), "δ(q1, 1) = q1");
fact("c02-check", !accepts(M.ends1, "1100") && dfaRun(M.ends1, "1100").at(-1) === "q0" && ans("c02-check").includes("q0"), "1100 rejected, ends in q0");
{
  const k = sceneById["c03-check"].check;
  const dist = k.options.map((o) => testInput(o.startsWith("ε") ? "ε" : o)).map((w) => accepts(M.contains1, w) && !accepts(M.ends1, w));
  fact("c03-check", dist.filter(Boolean).length === 1 && dist[k.answer], "exactly the answer is in contains-a-1 but not ends-in-1");
}
fact("c05-check", setCell(nfaSet(M.nfa1, "11")) === ans("c05-check"), "set after 11");
{
  const m2 = { ...M.eps, edges: [...M.eps.edges, ["r3", "ε", "r0"]] };
  fact("c06-check", setCell(eclose(m2, new Set(["r3"]))) === ans("c06-check"), "closure with the extra arrow");
}
fact("c07-check", !accepts(M.lec, "a") && ans("c07-check").includes(setCell(nfaSet(M.lec, "a"))), "a rejected with {q0, q1}");
fact("c09-check", ans("c09-check") === SUB.lec.accept.join(" and "), "accepting DFA states");
fact("c10-check", ans("c10-check") === mn.passes[0][0], "first split");
{
  const k = sceneById["c12-check"].check;
  k.options.forEach((o, i) => {
    const same = strings(AB).every((w) => rx(o)(w) === accepts(M.abdfa, w));
    fact("c12-check", same === (i === k.answer), `option ${o} ${same ? "matches" : "does not match"}`);
  });
  fact("c12-check", rx("(a|b)*ab(a|b)*")("aba") && endState(M.abdfa, "aba") === "012", "aba counterexample");
  fact("c12-check", accepts(M.abdfa, "bab") && !rx("a(a|b)*b")("bab"), "bab counterexample");
  fact("c12-check", rx("(a|b)*ab*")("a") && !accepts(M.abdfa, "a"), "a counterexample");
}
fact("c13-check", accepts(M.contestdfa, "") && M.contestdfa.accept.includes(M.contestdfa.start), "ε accepted: start is accepting");
fact("c13-try", sceneById["c13-try"].widget.pattern === "a*", "regex widget starts with a*");
fact("c04-try", sceneById["c04-try"].widget.tests.every((t) => rx("(a|b)*abb")(testInput(t)) === accepts(M.abb, testInput(t))), "regex widget tests agree with the machine");
// sizes stated in the text
shows("c08-build4", "11 states");
fact("c08-build4", M.thfull.states.length === 11, "11 states");
shows("c13-exam", "– + 1234 –a→ + 234");
for (const [line, a] of [["→ 0 | 012 | 0", "0"], ["012 | 012 | 03", "012"], ["+ 03 | 012 | 0", "03"]]) {
  shows("c12-exam", line);
  fact("c12-exam", line.endsWith(`${dfaStep(M.abdfa, a, "a")} | ${dfaStep(M.abdfa, a, "b")}`), `summary row ${a}`);
}
fact("c09-name", (2 ** M.lec.states.length) >= SUB.lec.names.length, "2ⁿ bound");

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "state": /\bstates?\b/i,
  "transition": /\btransitions?\b/i,
  "start state": /\bstart states?\b/i,
  "accepting state": /\baccepting states?\b|\bfinal states?\b/i,
  "DFA": /\bDFAs?\b/,
  "transition table": /\btransition tables?\b/i,
  "accept": /\baccept(?:s|ed)?\b/i,
  "reject": /\breject(?:s|ed)?\b/i,
  "language of a machine": /\blanguage of (?:a|the|this|that|each|any) (?:machine|DFA|NFA)\b/i,
  "dead state": /\bdead states?\b|\btrap states?\b/i,
  "state meaning": /\bstate meanings?\b/i,
  "NFA": /\bNFAs?\b/,
  "current set": /\bcurrent sets?\b/i,
  "ε-move": /ε-moves?|ε-transitions?/,
  "ε-closure": /ε-closures?|ECLOSE/,
  "move(T, a)": /\bmove\(/,
  "equivalent": /\bequivalent\b/i,
  "Thompson's construction": /\bThompson/,
  "fragment": /\bfragments?\b/i,
  "subset construction": /\bsubset construction\b/i,
  "minimization": /\bminimi[sz]\w*/i,
  "equivalent states": /\bequivalent states\b/i,
  "scanner": /\bscanners?\b/i,
  "maximal munch": /\bmaximal munch\b/i,
  "retract": /\bretract\w*/i,
};
for (const k of Object.keys(walk.glossary)) if (!TERMS[k]) err("glossary", `no lint pattern for "${k}"`);
for (const k of Object.keys(TERMS)) if (!walk.glossary[k]) err("glossary", `term "${k}" missing from glossary`);

const MARK_RE = /\*\*(.+?)\*\*|==(.+?)==|\+\+(.+?)\+\+|!!(.+?)!!|\[\[(.+?)\]\]/g;
const plain = (t) => t.replace(/\*\*|==|\+\+|!!|\[\[|\]\]|`/g, "");
const words = (t) => plain(t).split(/\s+/).filter((x) => /[\p{L}\p{N}ε∅Σ$]/u.test(x)).length;

const namedAt = {};
const order = Object.fromEntries(scenes.map((s, i) => [s.id, i]));
scenes.forEach((s) => {
  s.reveals.forEach((r, ri) => {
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

// Stage text that a learner reads: elements, table cells and headers, reason lines (machine state names are symbols).
const stageText = (s) => {
  if (s.stage.kind === "table") { const t = TB[s.stage.ref]; return [t.corner, ...t.cols, ...t.rows.flatMap((r) => [r.head, ...r.cells]), s.stage.reason || ""].join("\n"); }
  return "";
};
for (const s of scenes) {
  for (const [term, re] of Object.entries(TERMS)) {
    const at = namedAt[term];
    if (!at) continue;
    const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
    if (order[s.id] < order[at.scene]) {
      const hit = (allText(s) + "\n" + stageText(s)).match(g);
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
      for (const e of s.stage.items || []) if (!e.hidden && g.test(e.text)) { g.lastIndex = 0; err(s.id, `initial stage element ${e.id} shows "${term}" before it is named`); }
    }
  }
}

let interactive = 0;
for (const s of scenes) {
  const txt = s.reveals.map((r) => r.text + " " + (r.hinglish || "")).join(" ");
  const n = words(txt);
  s._words = n;
  if (s.kind === "check" || s.kind === "try") {
    if (n < 8 || n > 60) err(s.id, `${n} words in reveals; check/try scenes allow 8–60`);
    interactive++;
  } else if (n < 40 || n > 90) err(s.id, `${n} words; spec allows 40–90 per scene`);
  if (s.check) {
    const wn = words(s.check.why);
    if (wn < 25 || wn > 90) err(s.id, `check.why has ${wn} words; want 25–90`);
  }
  const markTexts = [...s.reveals.map((r) => r.text), s.check?.prompt || ""].join("\n");
  const marks = [...markTexts.matchAll(MARK_RE)];
  if (marks.length > 5) err(s.id, `${marks.length} marked spans; max 5`);
  const exam = marks.filter((m) => m[5] !== undefined);
  if (exam.length && s.kind !== "exam") err(s.id, "[[exam]] marks are for exam scenes only");
  if (s.kind === "exam" && !exam.length) err(s.id, "exam scene has no [[exam]] line");
  for (const m of marks) if (m[0].length > 140) warn(s.id, `long highlight (${m[0].length} chars)`);
  if (s.check) {
    const ans2 = plain(s.check.options[s.check.answer]).trim();
    for (const m of marks) { const inner = plain(m.slice(1).find((x) => x !== undefined)); if (inner.includes(ans2)) err(s.id, `highlight "${inner}" contains the check answer`); }
    for (const e of s.stage.items || []) if (e.tone === "look" && ans2.includes(e.text)) err(s.id, `stage highlights the answer (${e.id})`);
  }
  for (const r of s.reveals) for (const sent of plain(r.text).split(/(?<=[.!?])\s+/)) {
    const k = sent.split(/\s+/).filter(Boolean).length;
    if (k > 25) warn(s.id, `long sentence (${k} words): "${sent.slice(0, 60)}…"`);
  }
}
counts.c = scenes.length;

const RANK = { why: 0, picture: 1, build: 2, name: 3, watchout: 4, try: 5, check: 6, exam: 7, recap: 0 };
for (const c of walk.concepts) {
  const kinds = c.scenes.map((s) => s.kind);
  const isRecap = kinds.includes("recap");
  for (let i = 1; i < kinds.length; i++) if (RANK[kinds[i]] < RANK[kinds[i - 1]]) err(c.id, `scene order ${kinds.join(" → ")} breaks why → picture → build → name → watchout → try → check → exam`);
  const req = isRecap ? ["recap", "exam"] : ["why", "build", "name", "exam"];
  for (const k of req) if (!kinds.includes(k)) err(c.id, `missing compulsory ${k} scene`);
  if (kinds.filter((k) => k === "check").length > 1) err(c.id, "more than one Check");
  if (kinds.at(-1) !== "exam") err(c.id, "a concept ends with its exam line");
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
console.log(`(a) schema + layout: ${counts.a} scenes simulated reveal by reveal; ${Object.keys(M).length} machines, ${Object.keys(TB).length} tables`);
console.log(`(b) facts recomputed: ${counts.b} (${claims} set claims parsed from the text; languages checked on every string up to length 6)`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
