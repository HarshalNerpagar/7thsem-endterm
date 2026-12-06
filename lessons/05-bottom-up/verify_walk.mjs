// Verifies lessons/05-bottom-up/walk.json (walkthrough v2, block 06).
//   node lessons/05-bottom-up/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7, ids, move references, layout overlap after every
//     reveal, automaton label/arrow geometry, table-stage size;
// (b) recomputes every fact with assets/grammar-engine.js (items, closure, GOTO, collections, FOLLOW,
//     SLR/CLR/LALR tables, traces, conflicts) and compares the engine with the instructor's printed
//     answers; Mid-Sem A's state numbers are mapped from the engine's by item sets;
// (c) lints the text rules of spec §3–§4.
// Exit code 1 if any error. Warnings do not fail.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const walk = JSON.parse(readFileSync(join(here, "walk.json"), "utf8"));
const data = walk.data || {};

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const counts = { a: 0, b: 0, c: 0 };

const scenes = walk.concepts.flatMap((c) => c.scenes.map((s) => ({ ...s, concept: c })));
const sceneById = Object.fromEntries(scenes.map((s) => [s.id, s]));
const LEGACY_MAX = 55; // steps in the old lessons/05-bottom-up/lesson.js

// =====================================================================
// (a) SCHEMA AND LAYOUT
// =====================================================================
const KINDS = ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"];
const EL_TYPES = ["text", "code", "chip", "box", "slot", "label", "char"];
const TONES = ["ink", "look", "reason", "trap", "exam", "muted"];
const MOVES = ["appear", "dim", "undim", "mark", "unmark", "hide", "group", "fly", "trace", "arrow", "set"];

if (walk.version !== 2) err("walk", "version must be 2");
if (typeof walk.title !== "string" || !walk.title) err("walk", "title missing");
if (!walk.glossary || typeof walk.glossary !== "object") err("walk", "glossary missing");
for (const [k, v] of Object.entries(walk.glossary || {})) if (typeof v !== "string" || !v) err("glossary", `"${k}" has no definition`);

const seen = new Set();
const uniq = (id, where) => { if (seen.has(id)) err(where, `duplicate id "${id}"`); seen.add(id); };
for (const c of walk.concepts) {
  uniq(c.id, "concept");
  for (const f of ["id", "title", "examLine"]) if (typeof c[f] !== "string" || !c[f]) err(c.id, `concept.${f} missing`);
  if (!Array.isArray(c.scenes) || !c.scenes.length) err(c.id, "no scenes");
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
    return { g, label: { x: mid.x + n.x * 22, y: mid.y + n.y * 22 }, lw, lh, pts };
  });
}
function automatonProblems(m, pos) {
  const G = geometry(m, pos);
  const P = [];
  const ids = Object.keys(pos);
  for (const [id, [x, y]] of Object.entries(pos)) if (x - RS < 0 || x + RS > 1000 || y - RS < 0 || y + RS > 600) P.push(`state ${id} leaves the stage`);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (Math.hypot(pos[ids[i]][0] - pos[ids[j]][0], pos[ids[i]][1] - pos[ids[j]][1]) < 2 * RS + 20) P.push(`states ${ids[i]} and ${ids[j]} too close`);
  const st = pos[m.start];
  if (st && st[0] - RS - 70 < 0) P.push("no room for the start arrow");
  for (const a of G) {
    if (a.label.x - a.lw / 2 < 0 || a.label.x + a.lw / 2 > 1000 || a.label.y - a.lh / 2 < 0 || a.label.y + a.lh / 2 > 600) P.push(`label ${a.g.id} leaves the stage`);
    for (const [id, [x, y]] of Object.entries(pos)) {
      const cx = Math.max(a.label.x - a.lw / 2, Math.min(x, a.label.x + a.lw / 2)), cy = Math.max(a.label.y - a.lh / 2, Math.min(y, a.label.y + a.lh / 2));
      if (Math.hypot(cx - x, cy - y) < RS + 2) P.push(`label ${a.g.id} covers state ${id}`);
      if (id !== a.g.from && id !== a.g.to && a.pts.some((p) => Math.hypot(p.x - x, p.y - y) < RS + 4)) P.push(`arrow ${a.g.id} crosses state ${id}`);
    }
    for (const b of G) {
      if (a === b) continue;
      if (a.g.id < b.g.id && Math.abs(a.label.x - b.label.x) < (a.lw + b.lw) / 2 + 2 && Math.abs(a.label.y - b.label.y) < (a.lh + b.lh) / 2 + 2) P.push(`labels ${a.g.id} and ${b.g.id} overlap`);
      if (b.pts.some((p) => Math.abs(p.x - a.label.x) < a.lw / 2 - 2 && Math.abs(p.y - a.label.y) < a.lh / 2 - 2)) P.push(`label ${a.g.id} sits on arrow ${b.g.id}`);
    }
  }
  return P;
}

// Simulate every scene, reveal by reveal.
const revealStates = {}; // sceneId -> [Map after reveal 0, ...]
const finalStates = {};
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
    if (k.options) {
      if (!(Number.isInteger(k.answer) && k.answer >= 0 && k.answer < k.options.length)) err(w, "check answer index out of range");
      for (const key of Object.keys(k.wrong || {})) if (!(Number(key) >= 0 && Number(key) < k.options.length) || Number(key) === k.answer) err(w, `wrong["${key}"] is not a wrong option`);
    } else if (typeof k.answer !== "string") err(w, "typed check needs a string answer");
  }
  if (s.widget) {
    const g = s.widget;
    if (g.kind !== "grammar" || !data.grammars?.[g.ref] || !["ff", "ll1"].includes(g.tab)) err(w, `bad widget ${JSON.stringify(g)}`);
  }
  const stage = s.stage;
  if (!stage) { err(w, "stage missing"); continue; }
  if (stage.kind === "automaton") {
    const m = data.machines?.[stage.ref];
    if (!m) { err(w, `machine ${stage.ref} missing`); continue; }
    const ids = new Set([...m.states, ...edgeGroups(m).map((g) => g.id)]);
    for (const h of stage.hidden || []) if (!ids.has(h)) err(w, `hidden id ${h} is not on the machine`);
    for (const r of s.reveals) for (const mv of r.moves || []) {
      const named = mv.do === "trace" ? mv.path : mv.ids || [mv.id, mv.from, mv.to].filter(Boolean);
      for (const id of named) if (!ids.has(id)) err(w, `move ${mv.do} names ${id}, not on the machine`);
    }
    continue;
  }
  if (stage.kind === "table") {
    const t = data.tables?.[stage.ref];
    if (!t) { err(w, `table ${stage.ref} missing`); continue; }
    // TableStage: 32 px mono rows ≈ 73 px, cells ≥ 120 px; the box is 1000 × 600.
    if ((t.rows.length + 1) * 73 > 600) err(w, `table ${stage.ref} has ${t.rows.length} rows; at most 7 fit the table stage`);
    if ((t.cols.length + 1) * 130 > 1000) err(w, `table ${stage.ref} has ${t.cols.length} columns; at most 6 fit`);
    const ids = new Set(t.cols.map((c) => `col:${c}`));
    for (const r of t.rows) { ids.add(r.head); for (const c of t.cols) ids.add(`${r.head}:${c}`); }
    for (const h of stage.hidden || []) if (!ids.has(h)) err(w, `hidden id ${h} is not in the table`);
    for (const r of s.reveals) for (const mv of r.moves || []) for (const id of mv.ids || [mv.id].filter(Boolean)) if (!ids.has(id)) err(w, `move names ${id}, not in the table`);
    continue;
  }
  if (stage.kind !== "elements") { err(w, `stage kind ${stage.kind} not used by this block`); continue; }
  const els = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!/^[A-Za-z0-9_.:-]+$/.test(el.id)) err(w, `element id ${el.id} has characters the schema rejects`);
    if (!EL_TYPES.includes(el.type)) err(w, `${el.id}: bad type ${el.type}`);
    if (el.tone && !TONES.includes(el.tone)) err(w, `${el.id}: bad tone ${el.tone}`);
    if (typeof el.text !== "string") err(w, `${el.id}: text must be a string`);
    if (typeof el.x !== "number" || typeof el.y !== "number") err(w, `${el.id}: x, y must be numbers`);
    els.set(el.id, { ...el, visible: !el.hidden });
  }
  const filled = new Set();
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
  };
  const snap = () => new Map([...els].map(([k, v]) => [k, { ...v }]));
  checkState("start");
  revealStates[w] = [];
  (s.reveals || []).forEach((rv, ri) => {
    if (typeof rv.text !== "string" || !rv.text) err(w, `reveal ${ri + 1} has no text`);
    for (const m of rv.moves || []) {
      const ctx = `reveal ${ri + 1} ${m.do}`;
      if (!MOVES.includes(m.do)) { err(w, `${ctx}: unknown move`); continue; }
      if (["appear", "dim", "undim", "mark", "unmark", "hide"].includes(m.do)) {
        for (const id of m.ids || []) { const e = need(id, ctx); if (e) { if (m.do === "appear") e.visible = true; if (m.do === "hide") e.visible = false; } }
      } else if (m.do === "group") {
        const into = need(m.into, ctx);
        for (const id of m.ids) { const e = need(id, ctx); if (e) e.visible = false; }
        if (into) into.visible = true;
      } else if (m.do === "fly") {
        const e = need(m.id, ctx), t = need(m.to, ctx);
        if (t && t.type !== "slot") err(w, `${ctx}: target ${m.to} is not a slot`);
        if (e && t) { e.x = t.x; e.y = t.y; e.visible = true; filled.add(t.id); }
      } else if (m.do === "trace") {
        for (const id of m.path) need(id, ctx);
      } else if (m.do === "arrow") {
        const a = need(m.from, ctx), b = need(m.to, ctx);
        if (a && b && (!a.visible || !b.visible)) err(w, `${ctx}: arrow ${m.from}→${m.to} touches a hidden element`);
      } else if (m.do === "set") {
        const e = need(m.id, ctx);
        if (e) e.text = m.text;
      }
    }
    checkState(`after reveal ${ri + 1}`);
    revealStates[w].push(snap());
  });
  finalStates[w] = els;
}
// Automaton layouts: arrows, labels and states must not collide.
for (const [name, m] of Object.entries(data.machines || {})) {
  for (const p of automatonProblems(m, m.layout)) err(`machine ${name}`, p);
}
counts.a = scenes.length;

// =====================================================================
// (b) FACTS, recomputed with the grammar engine
// =====================================================================
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(join(here, "../../assets/grammar-engine.js"), "utf8"), ctx);
const GE = ctx.window.GrammarEngine;
const an = {
  expr: GE.analyse("E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id"),
  paren: GE.analyse("S -> ( S ) S | ε"),
  cc: GE.analyse("S -> C C\nC -> c C | d"),
  lr: GE.analyse("S -> L = R | R\nL -> * R | id\nR -> L"),
  remidB: GE.analyse("S -> M | O\nM -> i M e M | u\nO -> i T\nT -> M e O | S"),
  midA: GE.analyse("S -> 0 T | E 2 | F 1\nT -> E 1 | F 2\nE -> A\nF -> A\nA -> ε"),
};
const fact = (where, ok, msg) => { counts.b++; if (!ok) err(where, `FACT: ${msg}`); };
const prime = (x) => x.replace(/'/g, "′");
const itemText = (P, it) => { const pr = P[it.p]; return `${prime(pr.lhs)} → ${[...pr.rhs.slice(0, it.d), "•", ...pr.rhs.slice(it.d)].join(" ")}`; };
const lr1Lines = (P, items) => {
  const las = new Map();
  for (const it of items) { const k = itemText(P, it); if (!las.has(k)) las.set(k, []); las.get(k).push(it.la); }
  return [...las].map(([k, l]) => `${k}, ${l.join("/")}`);
};
const norm = (lines) => lines.map((l) => l.replace(/, (.+)$/, (_, la) => ", " + la.split("/").sort().join("/"))).sort().join(" | ");
const allText = (s) => {
  const parts = [s.title, ...(s.reveals || []).flatMap((r) => [r.text, r.hinglish || ""])];
  if (s.stage?.items) parts.push(...s.stage.items.map((e) => e.text));
  for (const r of s.reveals || []) for (const m of r.moves || []) if (m.do === "set") parts.push(m.text);
  if (s.check) parts.push(s.check.prompt, ...(s.check.options || []), s.check.why, ...Object.values(s.check.wrong || {}));
  return parts.join("\n");
};
const shows = (sid, str) => fact(sid, allText(sceneById[sid]).includes(str), `scene does not show "${str}"`);
const finalText = (sid, id) => finalStates[sid]?.get(id)?.text;
const optText = (s) => s.check.options[s.check.answer].replace(/`/g, "");
const followStr = (a, nt) => `FOLLOW(${nt}) = { ${[...a.ff.follow[nt]].sort((x, y) => "+*()id=$".indexOf(x) - "+*()id=$".indexOf(y)).join(", ")} }`;

// --- engine tables in a {row:{col:text}} form, with optional state renaming ---
function engineTable(a, tab, cols, name = (i) => String(i)) {
  const out = {};
  const nts = new Set(a.g.nonterminals);
  tab.action.forEach((_, s) => {
    const row = (out[name(s)] = {});
    for (const c of cols) {
      if (nts.has(c)) row[c] = tab.goto[s][c] === undefined ? "" : name(tab.goto[s][c]);
      else row[c] = (tab.action[s][c] || []).map((v) => v.replace(/^s(\d+)$/, (_, n) => "s" + name(Number(n)))).join(" / ");
    }
  });
  return out;
}
// --- the instructor's printed answers (Lecture 13 pp. 20, 32, 37; Re-Mid B; Mid-Sem A), from the block notes ---
const parseRef = (cols, rows) => Object.fromEntries(rows.map((r) => { const [h, ...cells] = r.split("|").map((x) => x.trim()); return [h, Object.fromEntries(cols.map((c, i) => [c, cells[i] ?? ""]))]; }));
const REF = {
  expr: parseRef(["id", "+", "*", "(", ")", "$", "E", "T", "F"], [
    "0|s5|||s4|||1|2|3", "1||s6||||acc|||", "2||r2|s7||r2|r2|||", "3||r4|r4||r4|r4|||", "4|s5|||s4|||8|2|3", "5||r6|r6||r6|r6|||",
    "6|s5|||s4||||9|3", "7|s5|||s4|||||10", "8||s6|||s11||||", "9||r1|s7||r1|r1|||", "10||r3|r3||r3|r3|||", "11||r5|r5||r5|r5|||"]),
  remidB: parseRef(["i", "e", "u", "$", "S", "M", "O", "T"], [
    "0|s4||s5||1|2|3|", "1||||acc||||", "2||||r1||||", "3||||r2||||", "4|s4||s5||8|6|3|7", "5||r4||r4||||",
    "6||s9||r1||||", "7||||r5||||", "8||||r7||||", "9|s4||s5|||10|11|", "10||r3||r3||||", "11||||r6||||"]),
  cc: parseRef(["c", "d", "$", "S", "C"], ["0|s3|s4||1|2", "1|||acc||", "2|s6|s7|||5", "3|s3|s4|||8", "4|r3|r3|||", "5|||r1||", "6|s6|s7|||9", "7|||r3||", "8|r2|r2|||", "9|||r2||"]),
  lalr: parseRef(["c", "d", "$", "S", "C"], ["0|s36|s47||1|2", "1|||acc||", "2|s36|s47|||5", "36|s36|s47|||89", "47|r3|r3|r3||", "5|||r1||", "89|r2|r2|r2||"]),
  midA: parseRef(["0", "1", "2", "$", "S", "T", "E", "F", "A"], [
    "0|s2|r8|r8||1||11|10|9", "1||||acc|||||", "2||r8|r8|||3|4|5|6", "3||||r1|||||", "4||s7|||||||", "5|||s8||||||", "6||r6|r7||||||",
    "7||||r4|||||", "8||||r5|||||", "9||r7|r6||||||", "10||s12|||||||", "11|||s13||||||", "12||||r3|||||", "13||||r2|||||"]),
};
const sameTable = (a, b) => JSON.stringify(Object.keys(a).sort()) === JSON.stringify(Object.keys(b).sort()) && Object.keys(a).every((r) => Object.keys(b[r]).every((c) => (a[r][c] ?? "") === (b[r][c] ?? "")));

// Mid-Sem A: map engine states to the paper's by comparing item sets.
const PAPER_A = [
  ["S′ → • S, $", "S → • 0 T, $", "S → • E 2, $", "S → • F 1, $", "E → • A, 2", "F → • A, 1", "A → •, 1/2"], ["S′ → S •, $"],
  ["S → 0 • T, $", "T → • E 1, $", "T → • F 2, $", "E → • A, 1", "F → • A, 2", "A → •, 1/2"],
  ["S → 0 T •, $"], ["T → E • 1, $"], ["T → F • 2, $"], ["E → A •, 1", "F → A •, 2"], ["T → E 1 •, $"], ["T → F 2 •, $"],
  ["E → A •, 2", "F → A •, 1"], ["S → F • 1, $"], ["S → E • 2, $"], ["S → F 1 •, $"], ["S → E 2 •, $"],
];
const E2P = {};
an.midA.lr1.states.forEach((s, e) => { E2P[e] = PAPER_A.findIndex((l) => norm(l) === norm(lr1Lines(an.midA.lr1.P, s.items))); });
fact("midA", Object.values(E2P).every((p) => p >= 0) && new Set(Object.values(E2P)).size === 14, `every engine state maps to one printed state: ${JSON.stringify(E2P)}`);
fact("midA", JSON.stringify(E2P) === JSON.stringify({ 0: 0, 1: 1, 2: 2, 3: 11, 4: 10, 5: 9, 6: 3, 7: 4, 8: 5, 9: 6, 10: 13, 11: 12, 12: 7, 13: 8 }), "engine → paper mapping as recorded in walk-plan.md");

const T = {
  expr: engineTable(an.expr, an.expr.slr, ["id", "+", "*", "(", ")", "$", "E", "T", "F"]),
  remidB: engineTable(an.remidB, an.remidB.slr, ["i", "e", "u", "$", "S", "M", "O", "T"]),
  cc: engineTable(an.cc, an.cc.clr, ["c", "d", "$", "S", "C"]),
  lalr: engineTable(an.cc, an.cc.lalr, ["c", "d", "$", "S", "C"], (i) => an.cc.lalrC.states[i].name),
  midA: engineTable(an.midA, an.midA.clr, ["0", "1", "2", "$", "S", "T", "E", "F", "A"], (i) => String(E2P[i])),
};
for (const k of Object.keys(REF)) fact(`engine:${k}`, sameTable(T[k], REF[k]), `engine table ${k} differs from the instructor's printed table`);
fact("engine", an.expr.slr.conflicts.length === 0 && an.remidB.slr.conflicts.length === 0 && an.cc.clr.conflicts.length === 0 && an.cc.lalr.conflicts.length === 0 && an.midA.clr.conflicts.length === 0, "the five exam tables have no conflicts");
fact("engine", an.expr.lr0.states.length === 12 && an.expr.lr0.edges.length === 22, "expression LR(0): 12 states, 22 arrows");
fact("engine", an.cc.lr1.states.length === 10 && an.cc.lr0.states.length === 7 && an.cc.lalrC.states.length === 7, "S → CC: CLR 10 states, LR(0) and LALR 7");
fact("engine", JSON.stringify(an.cc.lalrC.states.map((s) => s.name)) === JSON.stringify(["0", "1", "2", "36", "47", "5", "89"]), "LALR merges 36/47/89");

// --- grids (text cells `${p}-${row}-${col}`) ---
const SAFE = { "+": "plus", "*": "star", "(": "lp", ")": "rp", "$": "end", "=": "eq" };
const sid = (c) => SAFE[c] ?? c;
const GRIDS = { x: ["expr", REF.expr], b: ["remidB", REF.remidB], c: ["cc", REF.cc], m: ["midA", REF.midA] };
const FULL = { "c06-name": "x", "c09-exam": "b", "c11-name": "c", "c12-exam": "m" };
for (const s of scenes) {
  if (s.stage.kind !== "elements") continue;
  for (const [p, [name, ref]] of Object.entries(GRIDS)) {
    const has = s.stage.items.some((e) => e.id === `${p}-r-0`);
    if (!has) continue;
    const cols = Object.keys(ref["0"]);
    revealStates[s.id].forEach((stMap, ri) => {
      for (const r of Object.keys(ref)) for (const c of cols) {
        const got = stMap.get(`${p}-${r}-${sid(c)}`)?.text ?? null;
        if (got === null) { err(s.id, `grid ${p} lacks cell ${r},${c}`); continue; }
        counts.b++;
        if (got !== "" && got !== ref[r][c]) err(s.id, `FACT: after reveal ${ri + 1}, ${name}[${r}, ${c}] shows "${got}", engine says "${ref[r][c]}"`);
        if (FULL[s.id] === p && ri === s.reveals.length - 1 && got !== ref[r][c]) err(s.id, `FACT: the full table must show ${name}[${r}, ${c}] = "${ref[r][c]}" (has "${got}")`);
      }
    });
    // GOTO columns are printed in both papers: they must be visible from the start.
    if (p === "b" || p === "m") {
      const nts = p === "b" ? ["S", "M", "O", "T"] : ["S", "T", "E", "F", "A"];
      for (const r of Object.keys(ref)) for (const c of nts) {
        const el = s.stage.items.find((e) => e.id === `${p}-${r}-${sid(c)}`);
        fact(s.id, el && el.text === ref[r][c], `printed GOTO[${r}, ${c}] = "${ref[r][c]}" must be filled from the start`);
      }
    }
  }
}
// Re-Mid B row 6 stays blank until the check.
for (const sidn of ["c09-build2", "c09-build3"]) for (const c of ["i", "e", "u", "$"]) fact(sidn, finalText(sidn, `b-6-${sid(c)}`) === "", `row 6 (${c}) is the learner's blank`);
{
  const k = sceneById["c09-check"].check;
  fact("c09-check", optText(sceneById["c09-check"]) === `s9 under e, and r1 under $` && T.remidB["6"].e === "s9" && T.remidB["6"].$ === "r1" && !T.remidB["6"].i && !T.remidB["6"].u, "row 6 = s9 under e, r1 under $");
  void k;
  const nS = Object.values(T.remidB).flatMap((r) => Object.values(r)).filter((v) => /^s/.test(v)).length;
  const nR = Object.values(T.remidB).flatMap((r) => Object.values(r)).filter((v) => /^r/.test(v)).length;
  shows("c09-exam", `${nS} shifts, ${nR} reduces and one acc`);
  for (const nt of ["S", "M", "O", "T"]) fact("c09", allText(sceneById["c09-build2"]).includes(followStr(an.remidB, nt)), `printed ${followStr(an.remidB, nt)} matches the engine`);
  fact("c09", followStr(an.remidB, "M") === "FOLLOW(M) = { e, $ }".replace("e, $", [...an.remidB.ff.follow.M].includes("e") ? "e, $" : "?"), "FOLLOW(M) = { e, $ } as printed in Re-Mid B");
}

// --- automata ---
const machineOf = (coll, name = (i) => "I" + i) => ({ states: coll.states.map((_, i) => name(i)), edges: coll.edges.map((e) => [name(e.from), prime(e.symbol), name(e.to)]) });
for (const [ref, coll] of [["expr-lr0", an.expr.lr0], ["remidB-lr0", an.remidB.lr0], ["cc-lr1", an.cc.lr1]]) {
  const m = data.machines?.[ref], want = machineOf(coll);
  fact(ref, m && JSON.stringify(m.states) === JSON.stringify(want.states) && JSON.stringify(m.edges) === JSON.stringify(want.edges), `machine ${ref} equals the engine's collection`);
}
// C5: each appear adds states in discovery order, with the arrows out of states already shown.
{
  const shown = new Set(["I0"]);
  for (const sidn of ["c05-build1", "c05-build2"]) {
    const s = sceneById[sidn];
    const hidden = new Set(s.stage.hidden);
    for (const st of data.machines["expr-lr0"].states) if (!hidden.has(st)) shown.add(st);
    for (const r of s.reveals) for (const m of r.moves || []) if (m.do === "appear") for (const id of m.ids) {
      if (!id.includes("->")) { fact(sidn, Number(id.slice(1)) === shown.size, `state ${id} appears in discovery order`); shown.add(id); }
      else { const [f, t] = id.split("->"); fact(sidn, shown.has(f) && shown.has(t), `arrow ${id} appears with both ends shown`); }
    }
  }
  fact("c05", shown.size === 12, "all 12 states shown by the end of c05-build2");
  const lines = an.expr.lr0.states.map((st, i) => `I${i}: ` + st.items.map((it) => itemText(an.expr.lr0.P, it)).join(", "));
  lines.forEach((l, i) => fact("c05-name", finalText("c05-name", "set" + i) === l, `set I${i} line`));
  const k = sceneById["c05-check"];
  const g = an.expr.lr0.edges.find((e) => e.from === 6 && e.symbol === "F");
  fact("c05-check", g.to === 3 && optText(k) === "To I3", "GOTO(I6, F) = I3");
  fact("c05-build1", an.expr.lr0.edges.filter((e) => e.from === 0).length === 5, "I0 has five arrows");
}

// --- items, closure, GOTO (C2–C4) ---
{
  const P = an.expr.lr0.P;
  const I = (k) => an.expr.lr0.states[k].items.map((it) => itemText(P, it));
  I(0).forEach((t, k) => fact("c03-build", sceneById["c03-build"].stage.items.find((e) => e.id === "i0-" + k)?.text === t, `I0 item ${k} = ${t}`));
  fact("c03-build", I(0).length === 7, "I0 has seven items");
  fact("c04-build1", finalText("c04-build1", "gh0") === I(1)[0] && finalText("c04-build1", "gh1") === I(1)[1] && I(1).length === 2, "GOTO(I0, E) = I1");
  I(6).forEach((t, k) => fact("c04-build2", sceneById["c04-build2"].stage.items.find((e) => e.id === "h6-" + k)?.text === t, `I6 item ${k}`));
  fact("c04-build2", an.expr.lr0.edges.some((e) => e.from === 1 && e.symbol === "+" && e.to === 6), "GOTO(I1, +) = I6");
  fact("c04-build3", an.expr.lr0.edges.some((e) => e.from === 6 && e.symbol === "F" && e.to === 3) && I(3).join() === "T → F •", "GOTO(I6, F) = I3 = { T → F • }");
  fact("c04-watch", an.expr.lr0.edges.some((e) => e.from === 4 && e.symbol === "T" && e.to === 2), "GOTO(I4, T) = I2");
  const k4 = sceneById["c04-check"];
  const i7 = I(an.expr.lr0.edges.find((e) => e.from === 2 && e.symbol === "*").to);
  fact("c04-check", norm(optText(k4).replace(/[{}]/g, "").split(",").map((x) => x.trim())) === norm(i7), `GOTO(I2, *) = ${i7.join(", ")}`);
  const k3 = sceneById["c03-check"];
  fact("c03-check", norm(i7.slice(1)) === norm(optText(k3).split(" and ")), "closure of {T → T * • F} adds the two F items");
  const k2 = sceneById["c02-check"];
  fact("c02-check", Number(optText(k2)) === "T * F".split(" ").length + 1, "T → T * F has 4 items");
  fact("c02-watch", an.paren.lr0.states[0].items.some((it) => an.paren.lr0.P[it.p].rhs.length === 0 && it.d === 0), "an ε-rule's only item A → • is in the closure, already complete");
  fact("c05-watch", an.expr.lr0.states[4].items.map((it) => itemText(P, it)).join() === sceneById["c05-watch"].stage.items.filter((e) => /^w4-/.test(e.id)).map((e) => e.text).join(), "I4 items");
  fact("c06-build3", ["E", "T", "F"].every((nt) => allText(sceneById["c06-build3"]).includes(followStr(an.expr, nt))), "FOLLOW sets of the expression grammar");
  const k6 = sceneById["c06-check"];
  fact("c06-check", T.expr["9"][")"] === optText(k6), "ACTION[9, )] = r1");
  const k8 = sceneById["c08-check"];
  fact("c08-check", T.expr["2"]["*"] === "s7" && !T.expr["2"]["*"].includes("/") && optText(k8).startsWith("No"), "row 2 of the expression table has no conflict");
}

// --- traces (C1 without states, C7 with states) ---
function stackAfter(sidn, ri, y) {
  const m = revealStates[sidn][ri];
  return [...m.values()].filter((e) => e.visible && e.type === "chip" && e.y === y && (e.x < 560)).sort((a, b) => a.x - b.x).map((e) => e.text);
}
{
  const rows = GE.lrTrace(an.expr.g, an.expr.lr0, an.expr.slr, "id + id");
  const stackSyms = (r) => r.stack.split(" ").filter((_, i) => i % 2 === 1);
  const sc = [["c01-build2", 0, 5], ["c01-build3", 5, 9]];
  for (const [sidn, from, to] of sc) for (let k = from; k < to; k++) {
    const after = stackSyms(rows[k + 1]);
    fact(sidn, JSON.stringify(stackAfter(sidn, k - from, 150)) === JSON.stringify(after), `after move ${k + 1} the stack is ${after.join(" ")} (shows ${stackAfter(sidn, k - from, 150).join(" ")})`);
  }
  fact("c01-build3", rows[9].kind === "acc", "id + id is accepted after nine moves");
  const k = sceneById["c01-check"];
  const at = rows.find((r) => r.stack === "0 E 1 + 6 id 5" && r.input === "$");
  fact("c01-check", at && at.action.startsWith("reduce r6") && optText(k) === "Reduce by F → id", "E + id with $ left: reduce by F → id");
  fact("c01-build1", JSON.stringify(rows.filter((r) => r.kind === "reduce").map((r) => r.action.match(/r(\d)/)[1])) === JSON.stringify(["6", "4", "2", "6", "4", "1"]), "tree nodes appear in the order of reduces 6, 4, 2, 6, 4, 1");
}
{
  const rows = GE.lrTrace(an.expr.g, an.expr.lr0, an.expr.slr, "id * id + id");
  fact("c07", rows.length === 14 && rows[13].kind === "acc", "id * id + id: 14 rows ending in accept");
  const words = (r) => r.kind === "shift" ? `shift ${r.action.match(/go to (\d+)/)[1]}` : r.kind === "reduce" ? `reduce ${r.action.match(/: (.+?);/)[1]}` : "accept";
  const sc = [["c07-build1", 0, 5], ["c07-build2", 5, 10], ["c07-build3", 10, 14]];
  for (const [sidn, from, to] of sc) for (let k = from; k < to; k++) {
    const st = finalStates[sidn];
    fact(sidn, st.get(`tr${k}s`)?.text === rows[k].stack && st.get(`tr${k}i`)?.text === rows[k].input && st.get(`tr${k}a`)?.text === words(rows[k]), `written row ${k + 1}: ${rows[k].stack} | ${rows[k].input} | ${words(rows[k])}`);
    if (k < 13) {
      const want = rows[k + 1].stack.split(" ");
      const got = stackAfter(sidn, k - from, 110);
      fact(sidn, JSON.stringify(got) === JSON.stringify(want), `stack after row ${k + 1} is ${want.join(" ")} (shows ${got.join(" ")})`);
    }
    const top = rows[k].stack.split(" ").pop(), a = rows[k].input.split(" ")[0];
    const cell = (an.expr.slr.action[Number(top)][a] || [])[0];
    const look = revealStates[sidn][k - from].get("look")?.text;
    fact(sidn, look === `ACTION[${top}, ${a}] = ${cell}`, `lookup line for row ${k + 1}: ACTION[${top}, ${a}] = ${cell} (shows ${look})`);
    shows(sidn, `ACTION[${top}, ${a}] = \`${cell}\``);
  }
  const k = sceneById["c07-check"];
  const r7 = rows.find((r) => r.stack === "0 T 2 * 7 F 10");
  fact("c07-check", r7 && r7.action.startsWith("reduce r3") && rows[rows.indexOf(r7) + 1].stack === optText(k), "after r3: 0 T 2");
  const pr = GE.lrTrace(an.paren.g, an.paren.lr0, an.paren.slr, "( )");
  fact("c07-watch", pr[1].stack === "0 ( 2" && pr[1].action === "reduce r2: S → ε; GOTO[2, S] = 3" && pr[2].stack === "0 ( 2 S 3" && pr[2].input === pr[1].input, "( ): ACTION[2, )] = r2 (S → ε), GOTO[2, S] = 3, input unchanged");
}

// --- conflicts (C8) ---
{
  const lrI2 = an.lr.lr0.states[2].items.map((it) => itemText(an.lr.lr0.P, it));
  fact("c08-build1", finalText("c08-build1", "i2a") === lrI2[0] && finalText("c08-build1", "i2b") === lrI2[1], "L = R: I2 items");
  fact("c08-build1", (an.lr.slr.action[2]["="] || []).join(" / ") === finalText("c08-build1", "cell") && an.lr.slr.conflicts.some((c) => c.state === 2 && c.symbol === "=" && c.kind === "shift-reduce"), "L = R: [2, =] = s6 / r5, a shift-reduce conflict");
  fact("c08-build1", [...an.lr.ff.follow.R].includes("="), "= is in FOLLOW(R)");
  const s = an.midA.slr;
  const st = an.midA.lr0.states.findIndex((x) => x.items.length === 2 && x.items.every((it) => an.midA.lr0.P[it.p].rhs.join() === "A"));
  fact("c08-build2", ["1", "2"].every((t) => (s.action[st][t] || []).sort().join(" / ") === "r6 / r7") && s.conflicts.every((c) => c.kind === "reduce-reduce"), "Mid-Sem A under SLR: r6 / r7 under 1 and 2");
  fact("c08-build2", finalText("c08-build2", "c1") === "r6 / r7" && finalText("c08-build2", "c2") === "r6 / r7", "cells show r6 / r7");
}

// --- LR(1) items, CLR, Mid-Sem A, LALR (C10–C13) ---
{
  const P = an.cc.lr1.P;
  const I = (k) => lr1Lines(P, an.cc.lr1.states[k].items);
  I(0).forEach((t, k) => fact("c10-build1", sceneById["c10-build1"].stage.items.find((e) => e.id === "ci" + k)?.text === t, `I0 line ${t}`));
  fact("c10-build1", allText(sceneById["c10-build1"]).includes("FIRST(C $) = { c, d }") && [...an.cc.ff.first.C].sort().join() === "c,d", "FIRST(C $) = { c, d }");
  for (const k of [2, 3, 6]) I(k).forEach((t, j) => fact("c10-build2", sceneById["c10-build2"].stage.items.find((e) => e.id === `c${k}-${j}`)?.text === t, `I${k} line ${t}`));
  fact("c10-build2", norm(I(3).map((l) => l.replace(/, .+$/, ""))) === norm(I(6).map((l) => l.replace(/, .+$/, ""))), "I3 and I6 share their items");
  fact("c10-watch", I(7)[0] === "C → d •, $" && I(4)[0] === "C → d •, c/d", "I7 and I4 items");
  const k10 = sceneById["c10-check"];
  const e0 = an.midA.lr1.states[0].items.filter((it) => an.midA.lr1.P[it.p].lhs === "E").map((it) => it.la);
  fact("c10-check", JSON.stringify(e0) === JSON.stringify([optText(k10)]), `E → • A gets lookahead ${e0}`);
  const lrI2 = lr1Lines(an.lr.lr1.P, an.lr.lr1.states[2].items);
  fact("c11-build2", finalText("c11-build2", "a") === lrI2[0] && finalText("c11-build2", "b") === lrI2[1], "L = R LR(1) I2 lines");
  fact("c11-build2", (an.lr.clr.action[2]["="] || []).join() === finalText("c11-build2", "veq") && (an.lr.clr.action[2]["$"] || []).join() === finalText("c11-build2", "vend") && an.lr.clr.conflicts.length === 0, "CLR L = R: [2, =] = s6, [2, $] = r5, no conflict");
  shows("c11-build2", `${an.lr.lr1.states.length} states`);
  const i5 = lr1Lines(an.lr.lr1.P, an.lr.lr1.states[5].items)[0];
  fact("c11-check", finalText("c11-check", "i5") === i5 && an.lr.clr.action[5]["="]?.[0] === "r4" && an.lr.clr.action[5]["$"]?.[0] === "r4" && !an.lr.clr.action[5]["*"] && !an.lr.clr.action[5]["id"] && optText(sceneById["c11-check"]).startsWith("Under = and under $"), "L = R CLR I5: r4 under = and $");
  const k12 = sceneById["c12-check"];
  fact("c12-check", T.midA["9"]["1"] === optText(k12), "ACTION[9, 1] = r7");
  for (const p of [6, 9]) fact("c12-name", norm(PAPER_A[p].map((l) => l.replace(/, .+$/, ""))) === norm(["E → A •", "F → A •"]), `State ${p} core`);
  // LALR
  const t = data.tables["cc-lalr"];
  const asRef = Object.fromEntries(t.rows.map((r) => [r.head, Object.fromEntries(t.cols.map((c, i) => [c, r.cells[i]]))]));
  fact("c13-build2", sameTable(asRef, T.lalr), "LALR table data equals the engine");
  for (const [a, b] of [[3, 6], [4, 7], [8, 9]]) {
    const merged = an.cc.lalrC.states.find((s) => s.members.includes(a) && s.members.includes(b));
    const el = sceneById["c13-build1"].stage.items.find((e) => e.id === `m${a}${b}`);
    const kern = lr1Lines(P, merged.items.filter((it) => it.d > 0 || P[it.p].lhs === "S'"))[0];
    fact("c13-build1", merged && el && el.text === `I${a}${b}: ${kern}`, `merge I${a} + I${b} = ${kern}`);
  }
  fact("c13-check", T.lalr["47"]["$"] === optText(sceneById["c13-check"]), "ACTION[47, $] = r3");
  fact("c13-watch", an.midA.lalr.conflicts.length > 0 && an.midA.lalr.conflicts.every((c) => c.kind === "reduce-reduce") && an.midA.clr.conflicts.length === 0, "Mid-Sem A: LR(1) but not LALR(1), reduce-reduce only");
  shows("c13-why", `CLR ${an.cc.lr1.states.length} states`);
}

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "bottom-up parsing": /\bbottom-up\b/i,
  "shift": /\bshift(?:s|ed|ing)?\b/i,
  "reduce": /\breduc(?:e|es|ed|ing|tion|tions)\b/i,
  "handle": /\bhandles?\b/i,
  "accept": /\baccept(?:s|ed|ing)?\b|\bacc\b/i,
  "LR parser": /\bLR pars(?:er|ers|ing)\b/i,
  "item": /\bitems?\b/i,
  "complete item": /\bcomplete items?\b/i,
  "augmented grammar": /\baugment(?:ed|ing)?\b/i,
  "closure": /\bclosures?\b/i,
  "kernel item": /\bkernel\b/i,
  "state": /\bstates?\b/i,
  "GOTO": /\bgoto\b/i,
  "canonical LR(0) collection": /\bcanonical (?:LR\(0\) )?collection\b/i,
  "LR(0) automaton": /\bLR\(0\) automat(?:on|a)\b/i,
  "LR parsing table": /\bparsing tables?\b/i,
  "ACTION": /\bACTION\b/,
  "SLR(1)": /\bSLR\b/,
  "configuration": /\bconfigurations?\b/i,
  "conflict": /\bconflicts?\b/i,
  "shift-reduce conflict": /\bshift-reduce conflicts?\b/i,
  "reduce-reduce conflict": /\breduce-reduce conflicts?\b|\breduce-reduce\b/i,
  "dangling else": /\bdangling\b/i,
  "LR(1) item": /\bLR\(1\) items?\b/i,
  "lookahead": /\blookaheads?\b/i,
  "CLR(1)": /\bCLR\b|\bcanonical LR\(1\)/i,
  "core": /\bcores?\b/i,
  "LALR(1)": /\bLALR\b/,
};
for (const k of Object.keys(walk.glossary)) if (!TERMS[k]) err("glossary", `no lint pattern for "${k}"`);
for (const k of Object.keys(TERMS)) if (!walk.glossary[k]) err("glossary", `term "${k}" missing from glossary`);

const MARK_RE = /\*\*(.+?)\*\*|==(.+?)==|\+\+(.+?)\+\+|!!(.+?)!!|\[\[(.+?)\]\]/g;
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

// No term before its Name-it scene. Concept titles and the walk title are navigation and exempt;
// a Name-it scene's own title announces its terms and is exempt.
for (const s of scenes) {
  for (const [term, re] of Object.entries(TERMS)) {
    const at = namedAt[term];
    if (!at) continue;
    const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
    if (order[s.id] < order[at.scene]) {
      const hit = allText(s).match(g);
      if (hit) err(s.id, `uses "${hit[0]}" (term "${term}") before its Name-it scene ${at.scene}`);
    } else if (s.id === at.scene) {
      s.reveals.forEach((r, ri) => {
        const body = [r.text, r.hinglish || ""].join("\n");
        const boldSpans = [...body.matchAll(/\*\*(.+?)\*\*/g)].map((b) => [b.index, b.index + b[0].length]);
        for (const m of body.matchAll(g)) {
          if (boldSpans.some(([a, z]) => m.index >= a && m.index < z && !(ri === at.reveal && a === at.index))) continue;
          if (ri < at.reveal || (ri === at.reveal && m.index < at.index)) err(s.id, `reveal ${ri + 1} uses "${m[0]}" before bolding "${term}"`);
        }
      });
      for (const e of s.stage.items || []) if (!e.hidden && g.test(e.text)) { g.lastIndex = 0; err(s.id, `initial stage element ${e.id} shows "${term}" before it is named`); }
    }
  }
}

let interactive = 0;
for (const s of scenes) {
  const txt = (s.reveals || []).map((r) => r.text + " " + (r.hinglish || "")).join(" ");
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
  const markTexts = [...(s.reveals || []).map((r) => r.text), s.check?.prompt || ""].join("\n");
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
    for (const e of s.stage.items || []) if (e.tone === "look" && plain(s.check.options[s.check.answer]).includes(e.text)) err(s.id, `stage highlights the answer (${e.id})`);
  }
  for (const r of s.reveals || []) {
    for (const sent of plain(r.text).split(/(?<=[.!?])\s+/)) {
      const k = sent.split(/\s+/).filter(Boolean).length;
      if (k > 25) warn(s.id, `long sentence (${k} words): "${sent.slice(0, 60)}…"`);
    }
    for (const span of r.text.match(/\*\*|==|\+\+|!!/g) || []) void span;
    for (const tag of ["**", "==", "++", "!!"]) {
      const c = r.text.split(tag).length - 1;
      if (c % 2) err(s.id, `unbalanced ${tag} in "${r.text.slice(0, 50)}…"`);
    }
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
console.log(`(a) schema + layout: ${counts.a} scenes simulated reveal by reveal; ${Object.keys(data.machines || {}).length} automaton layouts checked`);
console.log(`(b) facts recomputed: ${counts.b}`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
