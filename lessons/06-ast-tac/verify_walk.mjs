// Verifies lessons/06-ast-tac/walk.json (walkthrough v2, block 07).
//   node lessons/06-ast-tac/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7, ids, move references, layout overlap after every
//     reveal (copy and tone moves included), automaton label/arrow geometry;
// (b) recomputes every fact with small independent engines: an expression parser, a parse-tree
//     builder for the course grammar, an SDD evaluator (synthesized val, inherited L.in), the
//     lecture's type rules, a post-order TAC generator with newtemp, a TAC interpreter with labels
//     and jumps, quadruple/triple/indirect-triple builders, a hash-consing DAG builder, the array
//     address formulas and the leader / basic-block / flow-graph algorithm. Trees drawn on the stage
//     are rebuilt from their arrows and checked against the grammar before they are evaluated;
//     trace moves on TAC listings are compared with the interpreter's executed lines;
// (c) lints the text rules of spec §3–§4.
// Exit code 1 if any error. Warnings do not fail.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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
const LEGACY_MAX = 51; // steps in the old lessons/06-ast-tac/lesson.js

// =====================================================================
// (a) SCHEMA AND LAYOUT
// =====================================================================
const KINDS = ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"];
const EL_TYPES = ["text", "code", "chip", "box", "slot", "label", "char"];
const TONES = ["ink", "look", "reason", "trap", "exam", "muted"];
const MOVES = ["appear", "dim", "undim", "mark", "unmark", "hide", "group", "fly", "trace", "arrow", "set", "copy", "tone"];

if (walk.version !== 2) err("walk", "version must be 2");
if (typeof walk.title !== "string" || !walk.title) err("walk", "title missing");
for (const [k, v] of Object.entries(walk.glossary || {})) if (typeof v !== "string" || !v) err("glossary", `"${k}" has no definition`);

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
    default: return [0, 0, 0];
  }
}
const rect = (el) => { const [w, h] = sizeOf(el); return { x0: el.x - w / 2, x1: el.x + w / 2, y0: el.y - h / 2, y1: el.y + h / 2 }; };
const GAP = 2;
const overlaps = (a, b) => !(a.x1 + GAP <= b.x0 || b.x1 + GAP <= a.x0 || a.y1 + GAP <= b.y0 || b.y1 + GAP <= a.y0);

// ---- automaton geometry: a copy of web/components/walk/stage-automaton.tsx edgeGeometry (as in block 06) ----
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
const arrowsOf = {}; // sceneId -> [[from, to, label]] drawn by the end
const tracesOf = {}; // sceneId -> [[ids...] per reveal]
for (const s of scenes) {
  const w = s.id;
  if (!KINDS.includes(s.kind)) err(w, `bad kind ${s.kind}`);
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
    if (g.kind !== "grammar" || !data.grammars?.[g.ref] || g.tab !== "trace") err(w, `bad widget ${JSON.stringify(g)}`);
  }
  const stage = s.stage;
  tracesOf[w] = [];
  if (stage.kind === "automaton") {
    const m = data.machines?.[stage.ref];
    if (!m) { err(w, `machine ${stage.ref} missing`); continue; }
    const ids = new Set([...m.states, ...edgeGroups(m).map((g) => g.id)]);
    const vis = new Set([...ids].filter((i) => !(stage.hidden || []).includes(i)));
    for (const h of stage.hidden || []) if (!ids.has(h)) err(w, `hidden id ${h} is not on the machine`);
    for (const r of s.reveals) for (const mv of r.moves || []) {
      const named = mv.do === "trace" ? mv.path : mv.ids || [mv.id, mv.from, mv.to].filter(Boolean);
      for (const id of named) if (!ids.has(id)) err(w, `move ${mv.do} names ${id}, not on the machine`);
      if (mv.do === "appear") mv.ids.forEach((i) => vis.add(i));
    }
    for (const g of edgeGroups(m)) if (vis.has(g.id) && (!vis.has(g.from) || !vis.has(g.to))) err(w, `edge ${g.id} visible while a state is hidden`);
    finalStates[w] = vis;
    continue;
  }
  if (stage.kind !== "elements") { err(w, `stage kind ${stage.kind} not used by this block`); continue; }
  const els = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!/^[A-Za-z0-9_.:-]+$/.test(el.id)) err(w, `element id ${el.id} has characters the schema rejects`);
    if (!EL_TYPES.includes(el.type)) err(w, `${el.id}: bad type ${el.type}`);
    if (el.tone && !TONES.includes(el.tone)) err(w, `${el.id}: bad tone ${el.tone}`);
    els.set(el.id, { ...el, visible: !el.hidden });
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
      if (nd > wd + 0.01) err(w, `${lbl}: text of ${e.id} ("${e.text}") is wider than its w=${wd}`);
    }
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) if (overlaps(rect(vis[i]), rect(vis[j]))) err(w, `${lbl}: ${vis[i].id} overlaps ${vis[j].id}`);
    for (const [a, b] of arrows) {
      const A = els.get(a), B = els.get(b);
      if (A && B && (!A.visible || !B.visible)) err(w, `${lbl}: arrow ${a}→${b} touches a hidden element (arrows stay drawn)`);
    }
  };
  const snap = () => new Map([...els].map(([k, v]) => [k, { ...v }]));
  checkState("start");
  revealStates[w] = [];
  s.reveals.forEach((rv, ri) => {
    const tr = [];
    for (const m of rv.moves || []) {
      const ctx = `reveal ${ri + 1} ${m.do}`;
      if (!MOVES.includes(m.do)) { err(w, `${ctx}: unknown move`); continue; }
      if (["appear", "dim", "undim", "mark", "unmark", "hide"].includes(m.do)) {
        for (const id of m.ids || []) { const e = need(id, ctx); if (e) { if (m.do === "appear") e.visible = true; if (m.do === "hide") e.visible = false; if (m.do === "dim") e.dim = true; if (m.do === "undim") e.dim = false; } }
      } else if (m.do === "tone") {
        if (!TONES.includes(m.tone)) err(w, `${ctx}: bad tone`);
        for (const id of m.ids) { const e = need(id, ctx); if (e) e.tone = m.tone; }
      } else if (m.do === "group") {
        const into = need(m.into, ctx);
        for (const id of m.ids) { const e = need(id, ctx); if (e) e.visible = false; }
        if (into) into.visible = true;
      } else if (m.do === "fly") {
        const e = need(m.id, ctx), t = need(m.to, ctx);
        if (t && t.type !== "slot") err(w, `${ctx}: target ${m.to} is not a slot`);
        if (e && t) { e.x = t.x; e.y = t.y; e.visible = true; filled.add(t.id); }
      } else if (m.do === "copy") {
        const src = need(m.id, ctx), t = typeof m.to === "string" ? need(m.to, ctx) : null;
        if (els.has(m.as)) err(w, `${ctx}: copy makes "${m.as}", which already exists`);
        if (src && (t || Array.isArray(m.to))) {
          const [x, y] = t ? [t.x, t.y] : m.to;
          els.set(m.as, { ...src, id: m.as, x, y, visible: true, hidden: false, copyOf: m.id });
          if (t && t.type === "slot") filled.add(t.id);
          if (!src.visible) err(w, `${ctx}: copies hidden element ${m.id}`);
        }
      } else if (m.do === "trace") {
        for (const id of m.path) { need(id, ctx); tr.push(id); }
      } else if (m.do === "arrow") {
        const a = need(m.from, ctx), b = need(m.to, ctx);
        if (a && b && (!a.visible || !b.visible)) err(w, `${ctx}: arrow ${m.from}→${m.to} touches a hidden element`);
        if (!arrows.some(([f, t]) => f === m.from && t === m.to)) arrows.push([m.from, m.to, m.label]);
      } else if (m.do === "set") {
        const e = need(m.id, ctx);
        if (e) e.text = m.text;
      }
    }
    tracesOf[w].push(tr);
    checkState(`after reveal ${ri + 1}`);
    revealStates[w].push(snap());
  });
  finalStates[w] = els;
  arrowsOf[w] = arrows;
}
for (const [name, m] of Object.entries(data.machines || {})) for (const p of automatonProblems(m, m.layout)) err(`machine ${name}`, p);
counts.a = scenes.length;

// =====================================================================
// (b) FACTS, recomputed
// =====================================================================
const fact = (where, ok, msg) => { counts.b++; if (!ok) err(where, `FACT: ${msg}`); };
const eq = (where, got, want, what) => fact(where, JSON.stringify(got) === JSON.stringify(want), `${what}: stage has ${JSON.stringify(got)}, computed ${JSON.stringify(want)}`);
const fin = (sid, id) => finalStates[sid]?.get(id);
const finText = (sid, id) => fin(sid, id)?.text;
const optText = (s) => s.check.options[s.check.answer].replace(/`/g, "");
const allText = (s) => {
  const parts = [s.title, ...s.reveals.flatMap((r) => [r.text, r.hinglish || ""])];
  if (s.stage?.items) parts.push(...s.stage.items.map((e) => e.text));
  for (const r of s.reveals) for (const m of r.moves || []) if (m.do === "set") parts.push(m.text);
  if (s.check) parts.push(s.check.prompt, ...(s.check.options || []), s.check.why, ...Object.values(s.check.wrong || {}));
  return parts.join("\n");
};
const shows = (sid, str) => fact(sid, allText(sceneById[sid]).replace(/`/g, "").includes(str), `scene does not show "${str}"`);

// ---------- expressions: tokenizer, parser (precedence, left assoc, unary minus), evaluator ----------
const tokens = (src) => src.match(/[A-Za-z_]\w*|\d+(?:\.\d+)?|[-+*/()]/g);
function parseExpr(src) {
  const t = tokens(src); let i = 0;
  const peek = () => t[i];
  const prim = () => {
    const x = t[i++];
    if (x === "(") { const e = add(); if (t[i++] !== ")") throw new Error("missing )"); return e; }
    if (x === "-") return { op: "minus", kids: [prim()] };
    return { leaf: x };
  };
  const mul = () => { let l = prim(); while (peek() === "*" || peek() === "/") { const op = t[i++]; l = { op, kids: [l, prim()] }; } return l; };
  const add = () => { let l = mul(); while (peek() === "+" || peek() === "-") { const op = t[i++]; l = { op, kids: [l, mul()] }; } return l; };
  const e = add();
  if (i !== t.length) throw new Error(`trailing tokens in ${src}`);
  return e;
}
const astCount = (n) => (n.leaf ? 1 : 1 + n.kids.reduce((a, k) => a + astCount(k), 0));
const evalAst = (n, env) => {
  if (n.leaf) return /^\d/.test(n.leaf) ? Number(n.leaf) : env[n.leaf];
  const v = n.kids.map((k) => evalAst(k, env));
  return n.op === "minus" ? -v[0] : n.op === "+" ? v[0] + v[1] : n.op === "-" ? v[0] - v[1] : n.op === "*" ? v[0] * v[1] : v[0] / v[1];
};
const astStr = (n) => (n.leaf ? n.leaf : `${n.op}(${n.kids.map(astStr).join(",")})`);
const names = (n, s = new Set()) => { if (n.leaf) { if (!/^\d/.test(n.leaf)) s.add(n.leaf); } else n.kids.forEach((k) => names(k, s)); return s; };

// Full parse tree for E → E + T | T, T → T * F | F, F → ( E ) | id (binary + and * only).
function parseTreeCount(src) {
  const t = tokens(src); let i = 0;
  const F = () => { if (t[i] === "(") { i++; const e = Ecount(); i++; return 1 + 1 + e + 1; } i++; return 2; }; // F node + leaf, or F ( E )
  const Tcount = () => { let n = 1 + F(); while (t[i] === "*") { i++; n = 1 + n + 1 + F(); } return n; }; // T → F, then T → T * F
  const Ecount = () => { let n = 1 + Tcount(); while (t[i] === "+") { i++; n = 1 + n + 1 + Tcount(); } return n; };
  return Ecount();
}

// ---------- trees drawn on the stage ----------
function stageTree(sid, rootId) {
  const els = finalStates[sid];
  const kids = {};
  for (const [f, t] of arrowsOf[sid] || []) (kids[f] ||= []).push(t);
  for (const k of Object.keys(kids)) kids[k].sort((a, b) => els.get(a).x - els.get(b).x);
  const build = (id) => ({ id, text: els.get(id).text, kids: (kids[id] || []).map(build) });
  return build(rootId);
}
const treeLeaves = (n) => (n.kids.length ? n.kids.flatMap(treeLeaves) : [n.text]);
const treeSize = (n) => 1 + n.kids.reduce((a, k) => a + treeSize(k), 0);
// Check every inside node against a grammar {LHS: [[rhs symbols]]}; `isTerm(text)` maps a leaf to its token.
function checkGrammar(sid, node, G, tok) {
  if (!node.kids.length) return;
  const rhs = node.kids.map((k) => (k.kids.length ? k.text : tok(k.text)));
  fact(sid, (G[node.text] || []).some((r) => r.join(" ") === rhs.join(" ")), `node ${node.id} (${node.text} → ${rhs.join(" ")}) is not a production`);
  node.kids.forEach((k) => checkGrammar(sid, k, G, tok));
}
// Turn a stage AST (operators inside, names at leaves) into the parser's shape.
const stageAst = (n) => (n.kids.length ? { op: n.text === "-" && n.kids.length === 1 ? "minus" : n.text, kids: n.kids.map(stageAst) } : { leaf: n.text });

const EXPR_G = { E: [["E", "+", "T"], ["T"]], T: [["T", "*", "F"], ["F"]], F: [["(", "E", ")"], ["id"]] };
const idTok = (x) => (/^[a-z]\w*$/.test(x) ? "id" : x);

// C1: the parse tree of a + b * c, the AST beside it, and the (a + b) * c counts.
{
  const sid = "c01-build1";
  const pt = stageTree(sid, "pE0");
  checkGrammar(sid, pt, EXPR_G, idTok);
  eq(sid, treeLeaves(pt).join(" "), "a + b * c", "parse tree leaves");
  eq(sid, treeSize(pt), parseTreeCount("a + b * c"), "parse tree size");
  shows(sid, `The finished tree has ${parseTreeCount("a + b * c")} nodes`);
  const s2 = "c01-build2";
  eq(s2, astStr(stageAst(stageTree(s2, "aPl"))), astStr(parseExpr("a + b * c")), "AST of a + b * c");
  eq(s2, finText(s2, "lb-pt"), `parse tree · ${parseTreeCount("a + b * c")} nodes`, "parse-tree count label");
  eq(s2, finText(s2, "lb-ast"), `new tree · ${astCount(parseExpr("a + b * c"))} nodes`, "AST count label");
  // the noise nodes turned rose are exactly the chain-production nodes
  const chain = []; const walkChain = (n) => { if (n.kids.length === 1 && n.kids[0].kids.length) chain.push(n.kids[0].id); n.kids.forEach(walkChain); };
  const chainNodes = []; const wc = (n) => { if (n.kids.length === 1) chainNodes.push(n.id); n.kids.forEach(wc); };
  wc(pt);
  const isPreterminal = (id) => { const f = (n) => (n.id === id ? n : n.kids.map(f).find(Boolean)); const nd = f(pt); return nd.kids.length === 1 && !nd.kids[0].kids.length; };
  const rose = [...finalStates[s2].values()].filter((e) => e.tone === "trap").map((e) => e.id).sort();
  eq(s2, rose, chainNodes.sort(), "rose nodes = nodes with one child (chain steps and F → id)");
  void chain; void isPreterminal;
  const s3 = "c01-build3";
  eq(s3, astStr(stageAst(stageTree(s3, "rSt"))), astStr(parseExpr("(a + b) * c")), "AST of (a + b) * c");
  eq(s3, finText(s3, "q-cnt"), `opened up: ${parseTreeCount("(a + b) * c")} nodes`, "18-node count");
  eq(s3, finText(s3, "r-cnt"), `new tree: ${astCount(parseExpr("(a + b) * c"))} nodes`, "5-node count");
  // the drawn part is the top of the real parse tree: E → T → T * F, T → F → ( E ), F → c
  checkGrammar(s3, stageTree(s3, "qE0"), { ...EXPR_G, E: [...EXPR_G.E, ["E: a + b"]] }, (x) => (x === "E: a + b" ? "E" : idTok(x)));
  const ck = sceneById["c01-check"];
  eq("c01-check", optText(ck), String(astCount(parseExpr("x * (y + z)"))), "AST nodes of x * (y + z)");
  eq("c01-check", ck.check.options[2], String(parseTreeCount("a + b * c")), "distractor 13 = parse tree of a + b * c");
  shows("c01-exam", `${parseTreeCount("(a + b) * c")} nodes vs ${astCount(parseExpr("(a + b) * c"))} nodes`);
}

// C2: the val SDD on the annotated parse tree of 5 + 3 * 4 n (Lecture 14 pp. 9–10).
const VAL_G = { L: [["E", "n"]], E: [["E", "+", "T"], ["T"]], T: [["T", "*", "F"], ["F"]], F: [["(", "E", ")"], ["digit"]] };
const digitTok = (x) => (/^\d$/.test(x) ? "digit" : x);
function evalVal(n, out) {
  if (!n.kids.length) return Number(n.text);
  const v = n.kids.map((k) => (k.kids.length || /^\d$/.test(k.text) ? evalVal(k, out) : null));
  let r;
  if (n.text === "L") r = v[0];
  else if (n.kids.length === 3 && n.kids[1].text === "+") r = v[0] + v[2];
  else if (n.kids.length === 3 && n.kids[1].text === "*") r = v[0] * v[2];
  else if (n.kids.length === 3) r = v[1];
  else r = v[0];
  out[n.id] = r;
  return r;
}
{
  const sid = "c02-build1";
  const t = stageTree(sid, "vL");
  checkGrammar(sid, t, VAL_G, digitTok);
  eq(sid, treeLeaves(t).join(" "), "5 + 3 * 4 n", "leaves");
  const val = {}; evalVal(t, val);
  for (const id of ["vFb", "vTb", "vEb", "vFd", "vTc", "vFc"]) eq(sid, finText(sid, `v-${id}`), String(val[id]), `value of ${id}`);
  const s2 = "c02-build2";
  checkGrammar(s2, stageTree(s2, "vL"), VAL_G, digitTok);
  for (const id of ["vEb", "vTb", "vFb", "vTc", "vFd", "vFc", "vTa", "vEa"]) eq(s2, finText(s2, `v-${id}`), String(val[id]), `value of ${id}`);
  eq(s2, finText(s2, "prt"), `prints ${val.vL}`, "printed value");
  eq(s2, val.vL, evalAst(parseExpr("5 + 3 * 4"), {}), "SDD value = arithmetic value");
  shows(s2, `T₁.val * F.val = 3 * 4 = ${val.vTa}`);
  shows(s2, `E₁.val + T.val = 5 + ${val.vTa} = ${val.vEa}`);
  // the copies that fly up come from the children
  const copies = sceneById[s2].reveals.flatMap((r) => (r.moves || []).filter((m) => m.do === "copy"));
  const kidsOf = (id) => { const f = (n) => (n.id === id ? n : n.kids.map(f).find(Boolean)); return f(t).kids.map((k) => k.id); };
  for (const m of copies) {
    const parent = m.to.replace(/^s-/, ""), child = m.id.replace(/^v-/, "");
    fact(s2, kidsOf(parent).includes(child), `copy ${m.id} → ${m.to}: ${child} is not a child of ${parent}`);
  }
  const ltr = [5, 3, 4].reduce((a, b, i) => (i === 1 ? a + b : i === 2 ? a * b : a));
  eq("c02-watch", finText("c02-watch", "wl2-2"), `8 * 4 = ${ltr}`, "left-to-right value");
  eq("c02-watch", finText("c02-watch", "wr2-2"), `5 + 12 = ${val.vL}`, "tree value");
  eq("c02-check", optText(sceneById["c02-check"]), String(evalAst(parseExpr("2 * 3 + 4"), {})), "top E.val of 2 * 3 + 4");
  eq("c02-check", sceneById["c02-check"].check.options[1], String(evalAst(parseExpr("2 * (3 + 4)"), {})), "distractor 14");
}

// C3: the inherited L.in SDD on real id1 , id2 , id3 (Lecture 14 pp. 12–13).
{
  const sid = "c03-build";
  const t = stageTree(sid, "dD");
  const DG = { D: [["T", "L"]], T: [["real"], ["int"]], L: [["L", ",", "id"], ["id"]] };
  checkGrammar(sid, t, DG, (x) => (/^id\d$/.test(x) ? "id" : x));
  eq(sid, treeLeaves(t).join(" "), "real id1 , id2 , id3", "leaves");
  // evaluate: T.type synthesized, L.in inherited, addtype in the order the rules fire (top-down along L)
  const attr = {}; const table = [];
  const T = t.kids[0], L = t.kids[1];
  attr[T.id] = T.kids[0].text;
  const visitL = (n, inh) => { attr[n.id] = inh; const id = n.kids.at(-1).text; table.push(`${id} : ${inh}`); if (n.kids.length === 3) visitL(n.kids[0], inh); };
  visitL(L, attr[T.id]);
  for (const id of ["dT", "dL", "dL1", "dL2"]) eq(sid, finText(sid, `v-${id}`), attr[id], `attribute at ${id}`);
  const appearOrder = sceneById[sid].reveals.flatMap((r) => (r.moves || []).filter((m) => m.do === "appear").flatMap((m) => m.ids)).filter((i) => /^sym\d$/.test(i));
  eq(sid, appearOrder.map((i) => finText(sid, i)), table, "symbol-table rows in addtype order");
  eq("c03-check", optText(sceneById["c03-check"]), "Between T and L", "action placement for an inherited attribute of L");
}

// C5: the lecture's type rules (Lecture 18 pp. 6–7) on the drawn ASTs.
function typeOf(n, env, notes) {
  if (!n.kids.length) return /^\d+$/.test(n.text) ? "int" : env[n.text];
  const ts = n.kids.map((k) => typeOf(k, env, notes));
  let r;
  if (n.text === "=") r = ts[0] === ts[1] ? "void" : "type_error";
  else if (["+", "*", "-", "/"].includes(n.text)) {
    const num = (x) => x === "int" || x === "real";
    r = num(ts[0]) && num(ts[1]) ? (ts[0] === "int" && ts[1] === "int" ? "int" : "real") : "type_error";
    if (r === "real" && ts.includes("int")) notes.push(n.id);
  }
  notes.types ||= {}; notes.types[n.id] = r;
  return r;
}
{
  const sid = "c05-build1";
  const t = stageTree(sid, "yEq");
  eq(sid, astStr(stageAst(t)), astStr({ op: "=", kids: [{ leaf: "x" }, parseExpr("(a + b) * c")] }), "AST of x = (a + b) * c");
  const env = { a: "int", b: "int", c: "real", x: "real" };
  const notes = []; typeOf(t, env, notes);
  const shown = (id) => finText(sid, `t-${id}`);
  for (const id of ["yA", "yB", "yC", "yX"]) eq(sid, shown(id), env[finText(sid, id)], `type of leaf ${id}`);
  for (const id of ["yPl", "ySt", "yEq"]) eq(sid, shown(id), notes.types[id], `type of ${id}`);
  eq(sid, notes.slice(), ["ySt"], "the widening happens at the * node");
  const s2 = "c05-build2";
  const t2 = stageTree(s2, "zEq");
  const n2 = []; typeOf(t2, { i: "int", x: "real" }, n2);
  eq(s2, finText(s2, "u-zPl"), n2.types.zPl, "type of x + 1");
  eq(s2, n2.types.zEq, "type_error", "i = x + 1 is a type error");
  eq(s2, finText(s2, "u-zEq"), "error", "error tag shown at =");
  const n3 = []; typeOf({ id: "r", text: "+", kids: [{ id: "a", text: "a", kids: [] }, { id: "c", text: "c", kids: [] }] }, { a: "int", c: "real" }, n3);
  eq("c05-check", optText(sceneById["c05-check"]), n3.types.r, "type of a + c");
}

// ---------- TAC: generator (post-order, newtemp), interpreter (labels, jumps, arrays) ----------
function genTac(ast, target, types) {
  let n = 0; const out = [];
  const go = (e) => {
    if (e.leaf) return { addr: e.leaf, type: types?.[e.leaf] ?? "int" };
    const k = e.kids.map(go);
    if (e.op === "minus") { const t = `t${++n}`; out.push(`${t} = minus ${k[0].addr}`); return { addr: t, type: k[0].type }; }
    if (types && k[0].type !== k[1].type) {
      const i = k[0].type === "int" ? 0 : 1; const t = `t${++n}`; out.push(`${t} = inttofloat ${k[i].addr}`); k[i] = { addr: t, type: "real" };
    }
    const t = `t${++n}`; out.push(`${t} = ${k[0].addr} ${e.op} ${k[1].addr}`);
    return { addr: t, type: k[0].type === "real" || k[1].type === "real" ? "real" : "int" };
  };
  const r = go(ast);
  if (target) out.push(`${target} = ${r.addr}`);
  return { lines: out, temps: n };
}
function runTac(lines, env0, limit = 10000) {
  const env = { ...env0 }; const labels = {}; const code = [];
  lines.forEach((raw, i) => {
    let l = raw.trim().replace(/^\d+\)\s*/, "");
    const m = l.match(/^(L\d+):\s*(.*)$/);
    if (m) { labels[m[1]] = i; l = m[2]; }
    code.push(l);
  });
  const val = (x) => (/^-?\d+(\.\d+)?$/.test(x) ? Number(x) : (x in env ? env[x] : NaN));
  const rel = { "<": (a, b) => a < b, "<=": (a, b) => a <= b, ">": (a, b) => a > b, ">=": (a, b) => a >= b, "==": (a, b) => a === b, "!=": (a, b) => a !== b };
  const target = (L) => (L.startsWith("(") ? Number(L.slice(1, -1)) - 1 : labels[L]);
  const path = []; let pc = 0; let steps = 0;
  while (pc < code.length && steps++ < limit) {
    const l = code[pc]; path.push(pc);
    let m;
    if (!l) { pc++; continue; }
    if ((m = l.match(/^goto (\S+)$/))) { pc = target(m[1]); continue; }
    if ((m = l.match(/^if (\S+) (<=|>=|==|!=|<|>) (\S+) goto (\S+)$/))) { pc = rel[m[2]](val(m[1]), val(m[3])) ? target(m[4]) : pc + 1; continue; }
    if ((m = l.match(/^(\w+)\[(\w+)\] = (\S+)$/))) { env[`${m[1]}[${val(m[2])}]`] = val(m[3]); pc++; continue; }
    if ((m = l.match(/^(\w+) = (minus|inttofloat) (\S+)$/))) { env[m[1]] = m[2] === "minus" ? -val(m[3]) : val(m[3]); pc++; continue; }
    if ((m = l.match(/^(\w+) = (\S+) ([-+*/]) (\S+)$/))) {
      const a = val(m[2]), b = val(m[4]);
      env[m[1]] = m[3] === "+" ? a + b : m[3] === "-" ? a - b : m[3] === "*" ? a * b : a / b; pc++; continue;
    }
    if ((m = l.match(/^(\w+) = (\S+)$/))) { env[m[1]] = val(m[2]); pc++; continue; }
    throw new Error(`cannot run TAC line "${l}"`);
  }
  if (steps >= limit) throw new Error("TAC did not stop");
  return { env, path };
}
const rowText = (sid, prefix, n) => Array.from({ length: n }, (_, k) => finText(sid, `${prefix}-${k}`)).join(" ");
const listText = (sid, prefix, n) => Array.from({ length: n }, (_, k) => finText(sid, `${prefix}${k + 1}`));
let rng = 7; const rand = () => { rng = (rng * 1103515245 + 12345) % 2147483648; return (rng % 19) - 9; };
function sameAsSource(where, lines, src, target, extraEnv = {}) {
  const ast = parseExpr(src);
  for (let trial = 0; trial < 25; trial++) {
    const env = { ...extraEnv }; for (const v of names(ast)) env[v] = rand() || 3;
    const got = runTac(lines, env).env[target];
    const want = evalAst(ast, env);
    if (Math.abs(got - want) > 1e-9) { fact(where, false, `TAC gives ${target} = ${got}, source gives ${want} (env ${JSON.stringify(env)})`); return; }
  }
  fact(where, true, "");
}
{
  // C6: x + y * 2 (Lecture 19 p. 6)
  const g = genTac(parseExpr("x + y * 2")).lines;
  eq("c06-build1", [rowText("c06-build1", "e8a", 5), rowText("c06-build1", "e8b", 5)], g, "TAC of x + y * 2");
  sameAsSource("c06-build1", g, "x + y * 2", "t2");
  eq("c06-build2", rowText("c06-build2", "e9", 5), g[0], "the line t1 = y * 2");
  // C6 watch and C7: x = a + b * c (Contest 2 Set A Q9)
  const q9 = genTac(parseExpr("a + b * c"), "x");
  eq("c06-watch", listText("c06-watch", "w9-ok", 3).map((_, i) => finText("c06-watch", `w9-ok${i + 1}`)), q9.lines, "split of x = a + b * c");
  eq("c07-build2", [rowText("c07-build2", "g1", 5), rowText("c07-build2", "g2", 5), rowText("c07-build2", "g3", 3)], q9.lines, "TAC of x = a + b * c");
  eq("c07-build1", rowText("c07-build1", "g1", 5), q9.lines[0], "first line");
  sameAsSource("c07-build2", q9.lines, "a + b * c", "x");
  // post-order: the trace visits children before parents, and lines appear when their operator is visited
  const po = []; const tGT = stageTree("c07-build1", "gEq"); const post = (n) => { n.kids.forEach(post); po.push(n.id); }; post(tGT);
  eq("c07-build2", astStr(stageAst(tGT)), astStr({ op: "=", kids: [{ leaf: "x" }, parseExpr("a + b * c")] }), "AST of x = a + b * c");
  eq("c07-build1", [...tracesOf["c07-build1"].flat(), ...tracesOf["c07-build2"].flat()], po, "trace order = post-order");
  eq("c07-build1", q9.temps, 2, "temporaries");
  // C7 build 3: x = (a + b) * c with a, b : int and c, x : real
  const typed = genTac(parseExpr("(a + b) * c"), "x", { a: "int", b: "int", c: "real" });
  eq("c07-build3", listText("c07-build3", "k", 4), typed.lines, "typed TAC with inttofloat");
  eq("c07-build3", astStr(stageAst(stageTree("c07-build3", "kEq"))), astStr({ op: "=", kids: [{ leaf: "x" }, parseExpr("(a + b) * c")] }), "AST");
  sameAsSource("c07-build3", typed.lines, "(a + b) * c", "x");
  shows("c07-build3", `Four lines, three temporaries`);
  eq("c07-build3", typed.temps, 3, "three temporaries");
  // C7 watch: run option A and option B
  const A = listText("c07-watch", "wa", 2), B = listText("c07-watch", "wb", 3);
  eq("c07-watch", B, q9.lines, "option B is the generated TAC");
  const env = { a: 2, b: 3, c: 4 };
  eq("c07-watch", finText("c07-watch", "wa-r"), `a=2, b=3, c=4 → x = ${runTac(A, env).env.x}`, "option A result");
  eq("c07-watch", finText("c07-watch", "wb-r"), `a=2, b=3, c=4 → x = ${runTac(B, env).env.x}`, "option B result");
  eq("c07-watch", finText("c07-watch", "w11-s"), `2 + 3 * 4 = ${evalAst(parseExpr("2 + 3 * 4"), {})}`, "true value");
  // C7 check: (a + b) * (c - d) / e
  eq("c07-check", optText(sceneById["c07-check"]), String(genTac(parseExpr("(a + b) * (c - d) / e")).temps), "temporaries puzzle");
  shows("c07-check", "t4 = t3 / e");
}

// C8: quadruples, triples, indirect triples for a = b * -c + b * -c (Lecture 19 pp. 7, 12–14).
const quadOf = (l) => {
  let m;
  if ((m = l.match(/^(\w+) = minus (\w+)$/))) return ["minus", m[2], "", m[1]];
  if ((m = l.match(/^(\w+) = (\w+) ([-+*/]) (\w+)$/))) return [m[3], m[2], m[4], m[1]];
  if ((m = l.match(/^(\w+) = (\w+)$/))) return ["=", m[2], "", m[1]];
  throw new Error(l);
};
function triplesOf(quads) {
  const where = {};
  return quads.map(([op, a1, a2, res], i) => {
    const ref = (x) => (x in where ? `(${where[x]})` : x);
    if (op === "=") return ["=", res, ref(a1)]; // the lecture writes the copy as  =  a  (4)
    where[res] = i;
    return [op, ref(a1), ref(a2)];
  });
}
function runTriples(tr, order, env0) {
  const env = { ...env0 }; const res = {};
  const v = (x) => (x === "" ? undefined : x.startsWith("(") ? res[x.slice(1, -1)] : env[x]);
  for (const i of order) {
    const [op, a1, a2] = tr[i];
    if (op === "=") env[a1] = v(a2);
    else if (op === "minus") res[i] = -v(a1);
    else { const a = v(a1), b = v(a2); res[i] = op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b; }
    if (op !== "=" && Number.isNaN(res[i])) throw new Error(`triple ${i} used a result not yet computed`);
  }
  return env;
}
{
  const g = genTac(parseExpr("b * -c + b * -c"), "a").lines;
  eq("c08-build1", listText("c08-build1", "q", 6).map((_, i) => finText("c08-build1", `q${i}`)), g, "TAC of a = b * -c + b * -c");
  eq("c09-why", listText("c09-why", "wd", 6), g, "the six lines");
  eq("c09-build2", listText("c09-build2", "dt", 6), g, "tree TAC");
  sameAsSource("c08-build1", g, "b * -c + b * -c", "a");
  const quads = g.map(quadOf);
  const tr = triplesOf(quads);
  const grid = (sid, p, rows, cols) => Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => finText(sid, `${p}-${r}-${c}`)));
  eq("c08-build2", grid("c08-build2", "qd", 6, 4), quads, "quadruples");
  eq("c08-build3", grid("c08-build3", "tr", 6, 3), tr, "triples");
  eq("c08-build4", grid("c08-build4", "it", 6, 3), tr, "triples under the pointer list");
  const env = { b: 3, c: 5 };
  eq("c08-build3", runTriples(tr, [0, 1, 2, 3, 4, 5], env).a, evalAst(parseExpr("b * -c + b * -c"), env), "triples compute a");
  const order = Array.from({ length: 6 }, (_, i) => finText("c08-build4", `in${i}`)).map((t) => { const m = t.match(/^(\d+) → \((\d)\)$/); return [Number(m[1]), Number(m[2])]; });
  eq("c08-build4", order.map(([n]) => n), [35, 36, 37, 38, 39, 40], "pointer numbers");
  eq("c08-build4", [...order.map(([, r]) => r)].sort(), [0, 1, 2, 3, 4, 5], "the list points at every row once");
  let okRun = true; try { eq("c08-build4", runTriples(tr, order.map(([, r]) => r), env).a, evalAst(parseExpr("b * -c + b * -c"), env), "reordered list computes a"); } catch (e) { okRun = false; err("c08-build4", `FACT: reordered list is not valid: ${e.message}`); }
  fact("c08-build4", okRun, "");
  eq("c08-check", optText(sceneById["c08-check"]), "Triples", "three fields, by position");
}

// C9: the DAG (mknode/mkleaf reuse identical nodes).
function dagOf(src) {
  const nodes = []; const key = new Map();
  const mk = (k, desc) => { if (!key.has(k)) { key.set(k, nodes.length + 1); nodes.push(desc); } return key.get(k); };
  const go = (e) => (e.leaf ? mk(`leaf:${e.leaf}`, e.leaf) : (() => { const ks = e.kids.map(go); const op = e.op === "minus" ? "-" : e.op; return mk(`${op}(${ks})`, `${op}(${ks.join(", ")})`); })());
  go(parseExpr(src));
  return nodes;
}
function dagTac(src, target) {
  const nodes = []; const key = new Map(); const out = []; let n = 0;
  const go = (e) => {
    if (e.leaf) return e.leaf;
    const ks = e.kids.map(go); const k = `${e.op}(${ks})`;
    if (key.has(k)) return key.get(k);
    const t = `t${++n}`; out.push(e.op === "minus" ? `${t} = minus ${ks[0]}` : `${t} = ${ks[0]} ${e.op} ${ks[1]}`); key.set(k, t); nodes.push(k);
    return t;
  };
  const r = go(parseExpr(src)); out.push(`${target} = ${r}`);
  return out;
}
{
  const src = "b * -c + b * -c";
  eq("c09-build1", finText("c09-build1", "dg-l1"), `tree: ${astCount(parseExpr(src))} nodes`, "tree node count");
  eq("c09-build1", finText("c09-build1", "dg-l2"), `shared: ${dagOf(src).length} nodes`, "DAG node count");
  eq("c09-build1", astStr(stageAst(stageTree("c09-build1", "xPl"))), astStr(parseExpr(src)), "the drawn tree");
  // the shared version drawn with copies has exactly the DAG's edges
  const dEdges = arrowsOf["c09-build1"].filter(([f]) => f.startsWith("y")).map(([f, t]) => `${finText("c09-build1", f)}>${finText("c09-build1", t)}`).sort();
  eq("c09-build1", dEdges, ["+>*", "*>b", "*>-", "->c"].sort(), "DAG edges (+ points at one shared *)");
  // DAG TAC: one temporary per DAG operator node; the lecture keeps the tree's name t5 for the sum
  const dt = dagTac(src, "a");
  const lecture = dt.map((l) => l.replace(/\bt3\b/g, "t5"));
  eq("c09-build2", listText("c09-build2", "dd", 4), lecture, "DAG TAC (t3 named t5 as in the lecture)");
  sameAsSource("c09-build2", lecture, src, "a");
  // Contest 2 Set A B4 node list and drawing
  const p = "(a + b) * (a + b) - (a + b)";
  const nl = dagOf(p).map((d, i) => `${i + 1}  ${/^\w$/.test(d) ? `${d}  (leaf)` : d.replace(/^(.)\(/, "$1 (")}`);
  eq("c09-build3", Array.from({ length: 5 }, (_, i) => finText("c09-build3", `dl${i}`)), nl, "DAG node list for Set A B4");
  const dp = arrowsOf["c09-build3"].map(([f, t]) => `${finText("c09-build3", f)}>${finText("c09-build3", t)}`).sort();
  eq("c09-build3", dp, ["+>a", "+>b", "*>+", "->*", "->+"].sort(), "drawn DAG edges");
  eq("c09-watch", finText("c09-watch", "w14-1"), `plain tree: ${astCount(parseExpr(p))} nodes`, "plain tree count");
  eq("c09-watch", finText("c09-watch", "w14-2"), `DAG: ${dagOf(p).length} nodes`, "DAG count");
  const q = "(p - q) * (p - q) + (p - q) / r";
  eq("c09-check", optText(sceneById["c09-check"]), String(dagOf(q).length), "DAG nodes for Set B B2");
  eq("c09-check", sceneById["c09-check"].check.options[1], String(astCount(parseExpr(q))), "distractor = plain tree");
}

// C10: array addresses.
{
  const a1 = (base, low, w, i) => base + (i - low) * w;
  for (let i = 1; i <= 6; i++) eq("c10-build1", finText("c10-build1", `aa${i}`), String(a1(1000, 1, 4, i)), `address of A[${i}]`);
  eq("c10-build1", finText("c10-build1", "a-f"), `1000 + (6 − 1) × 4 = ${a1(1000, 1, 4, 6)}`, "Set A B2");
  const a2 = (base, ncols, w, i, j) => base + (i * ncols + j) * w;
  eq("c10-build2", finText("c10-build2", "b-f"), `2000 + (2 × 5 + 3) × 4 = ${a2(2000, 5, 4, 2, 3)}`, "Set B B4");
  eq("c10-build2", finText("c10-build2", "b-cnt"), `10 + 3 = ${2 * 5 + 3} elements before B[2][3]`, "count before B[2][3]");
  const shaded = [...finalStates["c10-build2"].values()].filter((e) => /^bc\d\d$/.test(e.id) && e.tone === "look").length;
  eq("c10-build2", shaded, 2 * 5 + 3, "shaded cells");
  eq("c10-watch", finText("c10-watch", "w16-no"), `1000 + 6 × 4 = ${1000 + 6 * 4}`, "the trap");
  eq("c10-watch", 1000 + 6 * 4, a1(1000, 1, 4, 7), "the trap is A[7]");
  eq("c10-check", optText(sceneById["c10-check"]), String(a1(500, 1, 2, 10)), "A[10]");
  eq("c10-picture", finText("c10-picture", "hl4"), `${1000 + 3 * 4} m`, "house 4");
}

// C11–C12: control flow, run by the interpreter and compared with the source semantics.
function checkTrace(sid, prefix, n, env, revealIdx) {
  const lines = listText(sid, prefix, n);
  const { path } = runTac(lines, env);
  const got = (revealIdx === undefined ? tracesOf[sid].flat() : revealIdx.flatMap((i) => tracesOf[sid][i])).map((id) => Number(id.slice(prefix.length)) - 1);
  eq(sid, got, path, "trace = lines the interpreter runs");
  return runTac(lines, env).env;
}
{
  const IF = listText("c11-build1", "if", 4);
  for (const [a, b, x] of [[1, 5, 7], [5, 1, 7], [3, 3, 0]]) eq("c11-build1", runTac(IF, { a, b, x }).env.x, a < b ? x + 1 : x, `if on a=${a}, b=${b}`);
  const IE = listText("c11-build2", "ie", 7);
  for (const [a, b] of [[1, 5], [9, 2], [4, 4]]) eq("c11-build2", runTac(IE, { a, b }).env.m, a < b ? b - a : a - b, `if-else on a=${a}, b=${b}`);
  const ieEnv = checkTrace("c11-build2", "ie", 7, { a: 1, b: 5 });
  eq("c11-build2", finText("c11-build2", "ie-m"), `m = ${ieEnv.m}`, "m shown");
  const WH = listText("c11-build3", "wl", 5);
  const whJs = (i, n, s) => { while (i < n) { s = s + i; i = i + 1; } return { i, s }; };
  for (const [i, n, s] of [[0, 3, 0], [2, 7, 1], [5, 2, 0]]) { const r = runTac(WH, { i, n, s }).env; eq("c11-build3", [r.i, r.s], [whJs(i, n, s).i, whJs(i, n, s).s], `while on i=${i}, n=${n}`); }
  const whEnv = checkTrace("c11-build3", "wl", 5, { i: 0, n: 3, s: 0 });
  eq("c11-build3", finText("c11-build3", "wl-s"), `i = ${whEnv.i} · s = ${whEnv.s}`, "final i and s");
  const one = whJs(0, 1, 0);
  eq("c11-build3", revealStates["c11-build3"][1].get("wl-s").text, `i = ${one.i} · s = ${one.s}`, "after one round");
  const MG = listText("c11-watch", "mg", 5);
  eq("c11-watch", finText("c11-watch", "mg-r"), `a = 1, b = 5 → m = ${runTac(MG, { a: 1, b: 5 }).env.m}`, "missing-goto result");
  checkTrace("c11-watch", "mg", 5, { a: 1, b: 5 });
  const inv = { "<": ">=", "<=": ">", ">": "<=", ">=": "<", "==": "!=", "!=": "==" };
  eq("c11-check", optText(sceneById["c11-check"]), `L1: if k ${inv["<="]} 9 goto L2`, "inverted test for k <= 9");
  // the inverted line really leaves exactly when the source condition is false
  for (const k of [8, 9, 10]) eq("c11-check", runTac([optText(sceneById["c11-check"]), "x = 1", "goto L3", "L2: x = 0", "L3:"], { k }).env.x, k <= 9 ? 1 : 0, `k = ${k}`);

  const FOR = listText("c12-build1", "fl", 6);
  let s = 0; for (let i = 1; i <= 10; i = i + 1) s = s + i;
  eq("c12-build1", runTac(FOR, { s: 0 }).env.s, s, "for loop sum");
  shows("c12-build1", `s = ${s}`);
  const DO = listText("c12-build2", "dw", 3);
  const doJs = (i, n, s) => { do { s = s + i; i = i + 1; } while (i <= n); return { i, s }; };
  for (const [i, n] of [[9, 5], [1, 4]]) { const r = runTac(DO, { i, n, s: 0 }).env; eq("c12-build2", [r.i, r.s], [doJs(i, n, 0).i, doJs(i, n, 0).s], `do-while on i=${i}, n=${n}`); }
  const doEnv = checkTrace("c12-build2", "dw", 3, { i: 9, n: 5, s: 0 });
  eq("c12-build2", finText("c12-build2", "dw-s"), `s = ${doEnv.s} · i = ${doEnv.i}`, "do-while result");
  const AND = listText("c12-build3", "al", 6);
  for (const [a, b, c, d] of [[5, 2, 1, 9], [1, 2, 1, 9], [1, 2, 9, 1]]) eq("c12-build3", runTac(AND, { a, b, c, d }).env.x, a < b && c < d ? 1 : 0, `&& on ${[a, b, c, d]}`);
  const andEnv = checkTrace("c12-build3", "al", 6, { a: 5, b: 2, c: 1, d: 9 });
  eq("c12-build3", finText("c12-build3", "al-x"), `x = ${andEnv.x}, c < d skipped`, "&& result");
  const BC = listText("c12-build4", "bc", 8);
  let s2 = 0; for (let i = 1; i <= 10; i = i + 1) { if (i === 3) continue; if (i === 8) break; s2 = s2 + i; }
  eq("c12-build4", runTac(BC, { s: 0 }).env.s, s2, "break/continue loop");
  eq("c12-build4", finText("c12-build4", "bc-r"), `s = 1 + 2 + 4 + 5 + 6 + 7 = ${s2}`, "sum shown");
  // continue to the test instead of the step never stops
  let loops = false; try { runTac(BC.map((l) => l.replace("if i == 3 goto L2", "if i == 3 goto L1")), { s: 0 }, 5000); } catch { loops = true; }
  fact("c12-watch", loops, "continue sent to L1 should loop forever");
  eq("c12-name", finText("c12-name", "n18-p"), BC[3], "backpatched jump = the break line");
}

// C13: leaders, basic blocks and the flow graph (Lecture 23).
function leadersOf(lines) {
  const L = new Set([1]);
  lines.forEach((l, i) => {
    const m = l.match(/goto \((\d+)\)/);
    if (m) { L.add(Number(m[1])); if (i + 2 <= lines.length) L.add(i + 2); }
  });
  return [...L].sort((a, b) => a - b);
}
{
  const sid = "c13-build1";
  const lines = Array.from({ length: 17 }, (_, i) => finText(sid, `bb${i + 1}`).replace(/^\d+\)\s+/, ""));
  Array.from({ length: 17 }, (_, i) => fact(sid, finText(sid, `bb${i + 1}`).startsWith(`${i + 1})`), `line ${i + 1} numbered`));
  const leaders = leadersOf(lines);
  eq(sid, leaders, [1, 2, 3, 10, 12, 13], "leaders (Lecture 23)");
  const looks = [...finalStates["c13-build2"].values()].filter((e) => /^bb\d+$/.test(e.id) && e.tone === "look").map((e) => Number(e.id.slice(2))).sort((a, b) => a - b);
  eq("c13-build2", looks, leaders, "leaders lit in the rules scene");
  eq("c13-build2", finText("c13-build2", "bb-note"), `starts: ${leaders.join(", ")}`, "leader list");
  const blocks = leaders.map((l, i) => [l, (leaders[i + 1] ?? 18) - 1]);
  // each block chip sits on its leader's row
  blocks.forEach(([l], i) => fact("c13-build3", Math.abs(fin("c13-build3", `blkB${i + 1}`).y - fin("c13-build3", `bb${l}`).y) < 1, `B${i + 1} chip is on line ${l}`));
  eq("c13-build3", finText("c13-build3", "bb-note"), `B4 = ${blocks[3][0]}–${blocks[3][1]} · B5 = ${blocks[4][0]} · B6 = ${blocks[5][0]}–${blocks[5][1]}`, "block ranges");
  shows("c13-build3", `B3 runs from line ${blocks[2][0]} to line ${blocks[2][1]}`);
  // flow graph edges: jump to the target's block; fall through unless the block ends in a plain goto
  const blockOf = (line) => blocks.findIndex(([a, b]) => line >= a && line <= b);
  const edges = [];
  blocks.forEach(([, b], i) => {
    const last = lines[b - 1];
    const m = last.match(/goto \((\d+)\)/);
    if (m) edges.push([`B${i + 1}`, "jump", `B${blockOf(Number(m[1])) + 1}`]);
    if (!/^goto/.test(last)) edges.push([`B${i + 1}`, "next", i + 1 < blocks.length ? `B${i + 2}` : "exit"]);
  });
  const fg = data.machines.flow;
  eq("c13-build4", fg.edges.map((e) => e.join(" ")).sort(), edges.map((e) => e.join(" ")).sort(), "flow-graph edges");
  const vis = finalStates["c13-build4"];
  fact("c13-build4", fg.states.every((s) => vis.has(s)) && edgeGroups(fg).every((g) => vis.has(g.id)), "every block and edge is shown by the end");
  // loops: {B3}, {B6} self-loops and {B2, B3, B4} via the back edge B4 → B2
  const succ = (b) => fg.edges.filter(([f]) => f === b).map(([, , t]) => t);
  fact("c13-name", succ("B3").includes("B3") && succ("B6").includes("B6") && succ("B4").includes("B2"), "loops {B3}, {B6}, {B2, B3, B4}");
  fact("c13-name", !succ("B2").includes("B2"), "B2 alone has no self-edge");
  const ck = Array.from({ length: 7 }, (_, i) => finText("c13-check", `ck13-${i + 1}`).replace(/^\d+\)\s+/, ""));
  eq("c13-check", optText(sceneById["c13-check"]), leadersOf(ck).join(", "), "leaders of the if-else listing");
  // the check listing is the if-else of C11 with numbered targets; it computes the same m
  const asLabels = ck.map((l) => l.replace(/goto \((\d+)\)/, (_, n) => `goto (${n})`));
  for (const [a, b] of [[1, 5], [9, 2]]) eq("c13-check", runTac(asLabels, { a, b }).env.y, a < b ? b - a : a - b, `check listing on a=${a}, b=${b}`);
}
// The exam lines and recaps quote the computed answers.
shows("c07-exam", "`t1 = b * c`, `t2 = a + t1`, `x = t2`".replace(/`/g, ""));
shows("c10-exam", "1000 + (6 − 1) × 4 = 1020");
shows("c10-exam", "2000 + (2 × 5 + 3) × 4 = 2052");
shows("c11-exam", "s = 3");

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "abstract syntax tree (AST)": /\bASTs?\b|\babstract syntax trees?\b/,
  "syntax noise": /\bnoise\b/i,
  "chain production": /\bchain productions?\b/i,
  "delimiter": /\bdelimiters?\b/i,
  "attribute": /\battributes?\b/i,
  "semantic rule": /\bsemantic rules?\b/i,
  "syntax-directed definition (SDD)": /\bSDDs?\b|\bsyntax-directed definitions?\b/i,
  "synthesized attribute": /\bsynthesi[sz]ed\b/i,
  "annotated parse tree": /\bannotat(?:ed|ing|e)\b/i,
  "S-attributed": /\bS-attributed\b/,
  "post-order": /\bpost-?order\b/i,
  "inherited attribute": /\binherited\b/i,
  "dependency graph": /\bdependency graphs?\b/i,
  "L-attributed": /\bL-attributed\b/,
  "translation scheme (SDT)": /\btranslation schemes?\b|\bSDTs?\b/i,
  "static check": /\bstatic(?:ally)?\b/i,
  "dynamic check": /\bdynamic(?:ally)?\b/i,
  "type system": /\btype systems?\b/i,
  "type checker": /\btype checkers?\b/i,
  "type expression": /\btype expressions?\b/i,
  "type constructor": /\bconstructors?\b/i,
  "name equivalence": /\bname equivalence\b/i,
  "structural equivalence": /\bstructural(?:ly)?\b/i,
  "coercion": /\bcoerc(?:ion|ions|ed|e)\b/i,
  "widening": /\bwiden(?:ing|ed|s)?\b/i,
  "type_error": /\btype_error\b/,
  "three-address code (TAC)": /\bTAC\b|\bthree-address\b/i,
  "address": /\baddress(?:es)?\b/i,
  "temporary": /\btemporar(?:y|ies)\b/i,
  "newtemp": /\bnewtemp\b/,
  "E.addr": /\.addr\b/,
  "quadruple": /\bquadruples?\b/i,
  "triple": /\btriples?\b/i,
  "indirect triple": /\bindirect triples?\b/i,
  "DAG": /\bDAGs?\b|\bdirected acyclic\b/i,
  "common subexpression": /\bcommon subexpressions?\b/i,
  "base address": /\bbase address(?:es)?\b/i,
  "width": /\bwidth\b/i,
  "row-major order": /\brow-major\b/i,
  "label": /\blabels?\b/i,
  "jump": /\bjump(?:s|ed|ing)?\b/i,
  "conditional jump": /\bconditional jumps?\b/i,
  "inverted condition": /\binvert(?:ed|ing|s)?\b/i,
  "short-circuit evaluation": /\bshort-circuit\b/i,
  "break": /\bbreak\b/i,
  "continue": /\bcontinue\b/i,
  "backpatching": /\bbackpatch(?:ing|ed)?\b/i,
  "basic block": /\bbasic blocks?\b/i,
  "leader": /\bleaders?\b/i,
  "flow graph": /\bflow graphs?\b/i,
};
for (const k of Object.keys(walk.glossary)) if (!TERMS[k]) err("glossary", `no lint pattern for "${k}"`);
for (const k of Object.keys(TERMS)) if (!walk.glossary[k]) err("glossary", `term "${k}" missing from glossary`);

const MARK_RE = /\*\*(.+?)\*\*|==(.+?)==|\+\+(.+?)\+\+|!!(.+?)!!|\[\[(.+?)\]\]/g;
const plain = (t) => t.replace(/\*\*|==|\+\+|!!|\[\[|\]\]|`/g, "");
const words = (t) => plain(t).split(/\s+/).filter((x) => /[\p{L}\p{N}ε]/u.test(x)).length;
// Prose for the "no term before its Name-it" rule: code spans and code/chip elements are literal
// source (`break;`, `goto L1`) and are exempt; text, label and box elements and set texts count.
const noCode = (t) => t.replace(/`[^`]*`/g, " ");
const prose = (s) => {
  const parts = [s.title, ...s.reveals.flatMap((r) => [noCode(r.text), r.hinglish || ""])];
  if (s.stage?.items) parts.push(...s.stage.items.filter((e) => !["code", "chip"].includes(e.type)).map((e) => e.text));
  const types = Object.fromEntries((s.stage?.items || []).map((e) => [e.id, e.type]));
  for (const r of s.reveals) for (const m of r.moves || []) if (m.do === "set" && !["code", "chip"].includes(types[m.id])) parts.push(m.text);
  if (s.check) parts.push(noCode(s.check.prompt), ...(s.check.options || []).map(noCode), noCode(s.check.why), ...Object.values(s.check.wrong || {}).map(noCode));
  return parts.join("\n");
};

const namedAt = {};
const order = Object.fromEntries(scenes.map((s, i) => [s.id, i]));
scenes.forEach((s) => {
  s.reveals.forEach((r, ri) => {
    for (const m of r.text.matchAll(/\*\*(.+?)\*\*/g)) {
      const term = Object.keys(TERMS).find((k) => k.toLowerCase() === m[1].toLowerCase()) || Object.keys(TERMS).filter((k) => new RegExp(`^(?:${TERMS[k].source})$`, TERMS[k].flags).test(m[1])).sort((a, b) => b.length - a.length)[0];
      if (!term) { err(s.id, `bold "${m[1]}" is not a glossary term (bold is for new terms only)`); continue; }
      if (s.kind !== "name") err(s.id, `term "${term}" is bolded outside a Name-it scene`);
      if (namedAt[term]) err(s.id, `term "${term}" bolded again (first at ${namedAt[term].scene})`);
      else namedAt[term] = { scene: s.id, reveal: ri, index: m.index };
    }
  });
});
for (const term of Object.keys(TERMS)) if (!namedAt[term]) err("glossary", `term "${term}" is never named (bolded) in a Name-it scene`);

for (const s of scenes) {
  for (const [term, re] of Object.entries(TERMS)) {
    const at = namedAt[term];
    if (!at) continue;
    const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
    if (order[s.id] < order[at.scene]) {
      const hit = prose(s).match(g);
      if (hit) err(s.id, `uses "${hit[0]}" (term "${term}") before its Name-it scene ${at.scene}`);
    } else if (s.id === at.scene) {
      s.reveals.forEach((r, ri) => {
        const body = [r.text, r.hinglish || ""].join("\n");
        const boldSpans = [...body.matchAll(/\*\*(.+?)\*\*/g)].map((b) => [b.index, b.index + b[0].length]);
        const codeSpans = [...body.matchAll(/`[^`]*`/g)].map((b) => [b.index, b.index + b[0].length]);
        for (const m of body.matchAll(g)) {
          if (boldSpans.some(([a, z]) => m.index >= a && m.index < z)) continue;
          if (codeSpans.some(([a, z]) => m.index >= a && m.index < z)) continue;
          if (ri < at.reveal || (ri === at.reveal && m.index < at.index)) err(s.id, `reveal ${ri + 1} uses "${m[0]}" before bolding "${term}"`);
        }
      });
      for (const e of s.stage.items || []) if (!e.hidden && !["code", "chip"].includes(e.type) && g.test(e.text)) { g.lastIndex = 0; err(s.id, `initial stage element ${e.id} shows "${term}" before it is named`); }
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
  if (s.check?.options) {
    const ans = plain(s.check.options[s.check.answer]).trim();
    for (const m of marks) {
      const inner = plain(m.slice(1).find((x) => x !== undefined));
      if (inner.includes(ans)) err(s.id, `highlight "${inner}" contains the check answer`);
    }
    for (const e of s.stage.items || []) if (e.tone === "look" && ans.includes(e.text)) err(s.id, `stage highlights the answer (${e.id})`);
    // options should not give the answer away by length
    const lens = s.check.options.map((o) => o.length);
    if (lens[s.check.answer] > 1.6 * Math.max(...lens.filter((_, i) => i !== s.check.answer)) && lens[s.check.answer] > 12) warn(s.id, "the right option is much longer than the others");
  }
  for (const r of s.reveals) {
    for (const sent of plain(r.text).split(/(?<=[.!?])\s+/)) {
      const k = sent.split(/\s+/).filter(Boolean).length;
      if (k > 25) warn(s.id, `long sentence (${k} words): "${sent.slice(0, 60)}…"`);
    }
    for (const tag of ["**", "==", "++", "!!"]) if ((noCode(r.text).split(tag).length - 1) % 2) err(s.id, `unbalanced ${tag} in "${r.text.slice(0, 50)}…"`);
    if ((r.text.split("`").length - 1) % 2) err(s.id, `unbalanced backtick in "${r.text.slice(0, 50)}…"`);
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
console.log(`(a) schema + layout: ${counts.a} scenes simulated reveal by reveal; ${Object.keys(data.machines || {}).length} automaton layout checked`);
console.log(`(b) facts recomputed: ${counts.b}`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
