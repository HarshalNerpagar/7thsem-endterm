// Verifies lessons/07-turing/walk.json (walkthrough v2, block 08).
//   node lessons/07-turing/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7, ids, move references, layout overlap after every reveal;
// (b) recomputes every fact with an independent Turing-machine simulator in the instructor's write-or-move
//     notation: every δ table drawn on a stage is parsed back from its text, every trace scene is replayed
//     reveal by reveal (state chip, tape cells, head position, written configuration, lit row, step count,
//     continuity between scenes), the course tables are compared with the printed ones, the aⁿbⁿ machine is
//     checked by brute force, and the remaining pictures and check answers are recomputed;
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
const counts = { a: 0, b: 0, c: 0, traces: 0, configs: 0 };

const scenes = walk.concepts.flatMap((c) => c.scenes.map((s) => ({ ...s, concept: c })));
const sceneById = Object.fromEntries(scenes.map((s) => [s.id, s]));
const LEGACY_MAX = 55; // steps in the old lessons/07-turing/lesson.js

// =====================================================================
// (a) SCHEMA AND LAYOUT
// =====================================================================
const KINDS = ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"];
const EL_TYPES = ["text", "code", "chip", "box", "slot", "label", "char", "stack"];
const TONES = ["ink", "look", "reason", "trap", "exam", "muted"];
const MOVES = ["appear", "dim", "undim", "mark", "unmark", "hide", "group", "fly", "trace", "arrow", "set", "tone", "push", "pop"];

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

// Same numbers as web/lib/walk/model.ts elSize(); third value = width the text itself needs.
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
const STACK = { gap: 6, pad: 14, perChar: 15.6, minW: 44, extra: 22 };
const stackWidth = (texts) => STACK.pad + texts.reduce((n, t, i) => n + Math.max(STACK.minW, Array.from(t).length * STACK.perChar + STACK.extra) + (i ? STACK.gap : 0), 0) + STACK.pad;

const revealStates = {}; // sceneId -> [Map at start, Map after reveal 1, ...]
for (const s of scenes) {
  const w = s.id;
  if (!KINDS.includes(s.kind)) err(w, `bad kind ${s.kind}`);
  if (typeof s.title !== "string" || !s.title) err(w, "title missing");
  if (!Array.isArray(s.reveals) || s.reveals.length < 1 || s.reveals.length > 6) err(w, `reveals must be 1–6 (has ${s.reveals?.length})`);
  if ((s.kind === "check") !== !!s.check) err(w, "check field must be present exactly when kind is check");
  if ((s.kind === "try") !== !!s.widget) err(w, "widget field must be present exactly when kind is try");
  if (!(Number.isInteger(s.legacyStep) && s.legacyStep >= 1 && s.legacyStep <= LEGACY_MAX)) err(w, `legacyStep must be an old step 1–${LEGACY_MAX}`);
  if (s.check) {
    const k = s.check;
    if (!k.prompt || !k.why) err(w, "check needs prompt and why");
    if (k.options) {
      if (!(Number.isInteger(k.answer) && k.answer >= 0 && k.answer < k.options.length)) err(w, "check answer index out of range");
      for (const key of Object.keys(k.wrong || {})) if (!(Number(key) >= 0 && Number(key) < k.options.length) || Number(key) === k.answer) err(w, `wrong["${key}"] is not a wrong option`);
      const lens = k.options.map((o) => o.length);
      if (lens[k.answer] === Math.max(...lens) && lens[k.answer] > 1.6 * [...lens].sort((a, b) => b - a)[1]) warn(w, "the right option is much the longest; it may be guessable");
    } else if (typeof k.answer !== "string") err(w, "typed check needs a string answer");
  }
  const stage = s.stage;
  if (!stage || stage.kind !== "elements") { err(w, `stage kind ${stage?.kind} not used by this block`); continue; }
  const els = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!/^[A-Za-z0-9_.:-]+$/.test(el.id)) err(w, `element id ${el.id} has characters the schema rejects`);
    if (!EL_TYPES.includes(el.type)) err(w, `${el.id}: bad type ${el.type}`);
    if (el.tone && !TONES.includes(el.tone)) err(w, `${el.id}: bad tone ${el.tone}`);
    if (typeof el.text !== "string") err(w, `${el.id}: text must be a string`);
    if (typeof el.x !== "number" || typeof el.y !== "number") err(w, `${el.id}: x, y must be numbers`);
    const e = { ...el, visible: !el.hidden, marked: false, tone: el.tone ?? "ink" };
    if (el.type === "stack") e.chips = el.text.split(/\s+/).filter(Boolean);
    els.set(el.id, e);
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
      if (e.type === "stack" && stackWidth(e.chips) > wd) err(w, `${lbl}: stack ${e.id} outgrows w=${wd}`);
    }
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) if (overlaps(rect(vis[i]), rect(vis[j]))) err(w, `${lbl}: ${vis[i].id} overlaps ${vis[j].id}`);
  };
  const snap = () => new Map([...els].map(([k, v]) => [k, { ...v, chips: v.chips && [...v.chips] }]));
  checkState("start");
  revealStates[w] = [snap()];
  (s.reveals || []).forEach((rv, ri) => {
    if (typeof rv.text !== "string" || !rv.text) err(w, `reveal ${ri + 1} has no text`);
    for (const m of rv.moves || []) {
      const ctx = `reveal ${ri + 1} ${m.do}`;
      if (!MOVES.includes(m.do)) { err(w, `${ctx}: unknown move`); continue; }
      if (["appear", "dim", "undim", "mark", "unmark", "hide"].includes(m.do)) {
        for (const id of m.ids || []) {
          const e = need(id, ctx);
          if (!e) continue;
          if (m.do === "appear") e.visible = true;
          if (m.do === "hide") e.visible = false;
          if (m.do === "mark") { if (!e.visible) err(w, `${ctx}: marks hidden ${id}`); e.marked = true; }
          if (m.do === "unmark") { if (!e.marked) warn(w, `${ctx}: unmarks ${id}, which is not marked`); e.marked = false; }
        }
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
      } else if (m.do === "tone") {
        if (!TONES.includes(m.tone)) err(w, `${ctx}: bad tone ${m.tone}`);
        for (const id of m.ids) { const e = need(id, ctx); if (e) e.tone = m.tone; }
      } else if (m.do === "push" || m.do === "pop") {
        const e = need(m.stack, ctx);
        if (e && e.type !== "stack") err(w, `${ctx}: ${m.stack} is not a stack`);
        else if (e && m.do === "push") e.chips.push(m.text);
        else if (e) { const n = m.count ?? 1; if (e.chips.length < n) err(w, `${ctx}: pops ${n} from ${e.chips.length} chips`); e.chips.splice(-n); }
      }
    }
    checkState(`after reveal ${ri + 1}`);
    revealStates[w].push(snap());
  });
}
counts.a = scenes.length;

// =====================================================================
// (b) FACTS: an independent TM simulator in the instructor's notation
// =====================================================================
const fact = (where, ok, msg) => { counts.b++; if (!ok) err(where, `FACT: ${msg}`); };
const allText = (s) => {
  const parts = [s.title, ...(s.reveals || []).flatMap((r) => [r.text, r.hinglish || ""])];
  if (s.stage?.items) parts.push(...s.stage.items.map((e) => e.text));
  for (const r of s.reveals || []) for (const m of r.moves || []) if (m.do === "set" || m.do === "push") parts.push(m.text);
  if (s.check) parts.push(s.check.prompt, ...(s.check.options || []), s.check.why, ...Object.values(s.check.wrong || {}));
  return parts.join("\n");
};
const optText = (sid) => { const k = sceneById[sid].check; return k.options[k.answer]; };

// --- rows parsed back from the drawn text: "δ(q2, a/Y) = (q2, →)" or "q0 sees a: (q1, ⊔)" ---
const ROW_D = /^δ\((\w+), ([^)]+)\) = \((\w+), (.+)\)$/;
const ROW_P = /^(\w+) sees ([^:]+): \((\w+), (.+)\)$/;
function parseRow(t) {
  const m = t.match(ROW_D) || t.match(ROW_P);
  return m ? { q: m[1], syms: m[2].split("/"), p: m[3], b: m[4] } : null;
}
const HALTS = ["h", "y", "n"];
/** One step; a pair with no row goes to n (reject), writing the same symbol. */
function step(rows, c) {
  const s = c.tape[c.h] ?? "⊔";
  const idx = rows.findIndex((r) => r.q === c.q && r.syms.includes(s));
  const { p, b } = idx >= 0 ? rows[idx] : { p: "n", b: s };
  const tape = [...c.tape];
  let h = c.h;
  if (b === "→") h++;
  else if (b === "←") h = Math.max(0, h - 1);
  else tape[h] = b;
  while (tape.length <= h) tape.push("⊔");
  return { c: { q: p, tape, h }, row: idx };
}
function runTM(rows, q, w, h, max = 200) {
  let c = { q, tape: ["▷", ...w], h };
  const out = [c];
  for (let k = 0; k < max && !HALTS.includes(c.q); k++) { c = step(rows, c).c; out.push(c); }
  return out;
}
const trimmed = (tape, h) => { const t = [...tape]; while (t.length - 1 > h && t[t.length - 1] === "⊔") t.pop(); return t; };
const cfgText = (c) => { const t = trimmed(c.tape, c.h); return `(${c.q}, ${t.slice(0, c.h).join("")}[${t[c.h]}]${t.slice(c.h + 1).join("")})`; };
const sameCfg = (a, b) => a.q === b.q && a.h === b.h && trimmed(a.tape, Math.max(a.h, b.h)).join("") === trimmed(b.tape, Math.max(a.h, b.h)).join("");

// --- the course's printed tables (Lecture 20 pp. 5, 9, 12), as (q, σ) → (p, b) ---
const REF = {
  er: { "q0,a": "q1,⊔", "q0,⊔": "h,⊔", "q0,▷": "q0,→", "q1,a": "q0,a", "q1,⊔": "q0,→", "q1,▷": "q1,→" },
  sw: { "q0,a": "q1,b", "q0,b": "q1,a", "q0,⊔": "h,⊔", "q0,▷": "q0,→", "q1,a": "q0,→", "q1,b": "q0,→", "q1,⊔": "q0,→", "q1,▷": "q1,→" },
  lp: { "q0,a": "q0,←", "q0,⊔": "h,⊔", "q0,▷": "q0,→" },
};
const flatRows = (rows) => Object.fromEntries(rows.flatMap((r) => r.syms.map((s) => [`${r.q},${s}`, `${r.p},${r.b}`])));
const sameMap = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

/** Rows on a stage (or a snapshot), by prefix. */
function rowsOf(map) {
  const byP = {};
  for (const [id, e] of map) {
    const m = id.match(/^([a-z]{2})r(\d+)$/);
    if (!m) continue;
    const r = parseRow(e.text);
    if (!r) continue;
    (byP[m[1]] ??= [])[Number(m[2])] = { ...r, id };
  }
  return byP;
}
/** Configuration drawn on a snapshot: state chip, tape cells t0.., head x. */
function drawn(map) {
  const st = map.get("st"), hd = map.get("hd");
  const cells = [];
  for (let k = 0; map.has(`t${k}`); k++) cells.push(map.get(`t${k}`));
  const h = cells.findIndex((c) => Math.abs(c.x - hd.x) < 0.5);
  return { c: { q: st.text, tape: cells.map((c) => c.text), h }, cells, hd, step: Number((map.get("stp")?.text || "").replace("step ", "")) };
}

// --- every trace scene, reveal by reveal ---
const traceEnds = {}; // sceneId -> { prefix, cfg, step }
// Non-build scenes that show the middle of a run: the input and head start of that run.
const MIDRUN = {
  "c03-name1": { w: "aaa", h: 0 }, "c04-name1": { w: "aabbba", h: 1 }, "c04-check": { w: "aabbba", h: 1 },
  "c05-name": { w: "aabb", h: 0 }, "c05-watch": { w: "abb", h: 0 }, "c05-check": { w: "aab", h: 0 }, "c06-check": { w: "abb", h: 0 },
};
const lastByPrefix = {};
const tables = {}; // prefix -> rows (the full table, from the scene showing all of them)
for (const s of scenes) {
  const states = revealStates[s.id];
  if (!states) continue;
  const start = states[0];
  if (!start.has("hd") || !start.has("st") || !start.has("t0")) continue;
  const byP = rowsOf(start);
  const prefixes = Object.keys(byP);
  if (!prefixes.length) continue; // pictures without a rule table are checked below
  if (prefixes.length !== 1) { err(s.id, `trace stage mixes tables ${prefixes}`); continue; }
  const p = prefixes[0];
  const rows = byP[p];
  if (rows.some((r) => !r)) err(s.id, `rows of ${p} are not numbered 0..n`);
  const full = flatRows(rows.filter(Boolean));
  if (!tables[p] || Object.keys(full).length > Object.keys(flatRows(tables[p])).length) tables[p] = rows.filter(Boolean);
  // After the Name-it scene renames rows, the table must be the same (plain form vs δ form).
  for (let i = 1; i < states.length; i++) {
    const again = rowsOf(states[i])[p];
    if (again && !sameMap(flatRows(again.filter(Boolean)), full)) err(s.id, `reveal ${i}: the rule table changed meaning`);
  }
  counts.traces++;
  let d0 = drawn(start);
  if (d0.h < 0) { err(s.id, "head is not under a tape cell at the start"); continue; }
  if (d0.step > 0 && s.kind === "build") {
    const prev = lastByPrefix[p];
    fact(s.id, prev && prev.step === d0.step && sameCfg(prev.cfg, d0.c), `starts at step ${d0.step} ${cfgText(d0.c)} but the previous ${p} build scene ended at ${prev ? `step ${prev.step} ${cfgText(prev.cfg)}` : "nothing"}`);
  } else if (d0.step > 0) {
    // A picture of the middle of a run: it must be that run's configuration at that step.
    const src = MIDRUN[s.id];
    if (!src) err(s.id, `starts mid-run (step ${d0.step}) with no source run listed in MIDRUN`);
    else {
      const out = runTM(rows.filter(Boolean), "q0", src.w, src.h);
      fact(s.id, out[d0.step] && sameCfg(out[d0.step], d0.c), `start ${cfgText(d0.c)} should be step ${d0.step} of the run on ${src.w}`);
    }
  }
  let cur = d0.c, n = d0.step;
  const cfStart = start.get("cf");
  if (cfStart?.visible) fact(s.id, cfStart.text === cfgText(cur), `written line "${cfStart.text}" at the start should be ${cfgText(cur)}`);
  for (let i = 1; i < states.length; i++) {
    const d = drawn(states[i]);
    if (d.h < 0) { err(s.id, `reveal ${i}: head is not under a tape cell`); break; }
    if (!d.hd.visible) err(s.id, `reveal ${i}: head hidden`);
    // step exactly as many times as the step label advanced, then compare with the drawing
    const want = d.step - n;
    if (!(want >= 0)) { err(s.id, `reveal ${i}: step label went from ${n} to ${d.step}`); break; }
    let c = cur, k = 0, lastRow = null;
    while (k < want) { if (HALTS.includes(c.q)) break; const r = step(rows, c); c = r.c; lastRow = r.row; k++; counts.configs++; }
    if (k !== want || !sameCfg(c, d.c)) { err(s.id, `reveal ${i}: after ${want} step(s) from ${cfgText(cur)} the simulator has ${cfgText(c)}, the stage draws ${cfgText(d.c)}`); break; }
    n += k;
    const cf = states[i].get("cf");
    if (cf?.visible) fact(s.id, cf.text === cfgText(d.c), `reveal ${i}: written line "${cf.text}" should be ${cfgText(d.c)}`);
    if (k > 0) {
      const litId = lastRow >= 0 ? rows[lastRow].id : `${p}note`;
      const lit = [...states[i].values()].filter((e) => e.marked && /^[a-z]{2}(r\d+|note)$/.test(e.id)).map((e) => e.id);
      fact(s.id, lit.length === 1 && lit[0] === litId, `reveal ${i}: lit row should be ${litId}, is [${lit}]`);
    }
    for (const cell of d.cells) {
      const want = cell.text === "⊔" || cell.text === "▷" ? "muted" : /^[XYZ]$/.test(cell.text) ? "reason" : "ink";
      if (cell.visible && cell.tone !== want) err(s.id, `reveal ${i}: cell ${cell.id} "${cell.text}" has tone ${cell.tone}, want ${want}`);
    }
    if (d.cells.length < d.c.tape.length && d.c.tape.slice(d.cells.length).some((x) => x !== "⊔")) err(s.id, `reveal ${i}: tape runs past the drawn cells`);
    cur = d.c;
  }
  traceEnds[s.id] = { prefix: p, cfg: cur, step: n };
  if (s.kind === "build") lastByPrefix[p] = { cfg: cur, step: n };
}

// --- the tables themselves ---
for (const p of ["er", "sw", "lp"]) fact(`table ${p}`, tables[p] && sameMap(flatRows(tables[p]), REF[p]), `table ${p} differs from the printed one`);
const AB = tables.ab;
fact("table ab", AB && AB.length === 12, "the aⁿbⁿ table has 12 rows");
const isAnBn = (w) => { const m = w.match(/^(a*)(b*)$/); return !!m && m[1].length === m[2].length; };
let brute = 0, halted = 0, moveOrWrite = true;
for (const r of AB || []) {
  if (!(r.b === "→" || r.b === "←" || r.b.length === 1)) moveOrWrite = false;
  if (r.syms.includes("▷") && r.b !== "→") moveOrWrite = false;
  if (r.b === "▷") moveOrWrite = false;
}
for (const p of Object.keys(tables)) for (const r of tables[p]) {
  fact(`table ${p}`, !(r.syms.includes("▷") && r.b !== "→") && r.b !== "▷", `row ${r.id} breaks the ▷ conditions (on ▷ only →; never write ▷)`);
}
fact("table ab", moveOrWrite, "every row writes one symbol or moves");
if (AB) {
  for (let len = 0; len <= 10; len++) for (let m = 0; m < 1 << len; m++) {
    const w = Array.from({ length: len }, (_, i) => ((m >> i) & 1 ? "b" : "a")).join("");
    const out = runTM(AB, "q0", w, 0, 500);
    const end = out.at(-1).q;
    if (HALTS.includes(end)) halted++;
    if ((end === "y") !== isAnBn(w) || !HALTS.includes(end)) err("table ab", `FACT: on "${w}" the machine ends in ${end}`);
    brute++;
  }
  fact("table ab", halted === brute, `halts on all ${brute} strings over {a, b} up to length 10`);
  counts.b += brute;
}
// --- run lengths and verdicts the text states ---
const endOf = (sid) => traceEnds[sid];
const claim = (sid, q, n, tapeStr) => {
  const e = endOf(sid);
  fact(sid, e && e.cfg.q === q && e.step === n && (!tapeStr || trimmed(e.cfg.tape, e.cfg.h).join("") === tapeStr), `run should end in ${q} after ${n} steps${tapeStr ? ` with ${tapeStr}` : ""}; got ${e ? `${e.cfg.q} after ${e.step}, ${e.cfg.tape.join("")}` : "nothing"}`);
};
claim("c03-build2", "h", 8, "▷⊔⊔⊔⊔");
claim("c04-build3", "h", 13, "▷bbaaab⊔");
claim("c05-build3", "y", 18, "▷XXYY⊔");
claim("c06-build1", "y", 8, "▷XY⊔");
claim("c06-build2", "y", 18, "▷XXYY⊔");
claim("c06-build3", "n", 12, "▷XXY⊔");
claim("c07-build2", "h", 1, "▷aaaa⊔");
for (const [sid, words] of [["c03-build2", "8 steps"], ["c04-build3", "13 steps"], ["c06-build1", "8 steps"], ["c06-build3", "12 steps"]]) fact(sid, allText(sceneById[sid]).includes(words), `text should state "${words}"`);
fact("c04-build3", allText(sceneById["c04-build3"]).includes("`aabbba` became `bbaaab`"), "swap result stated");
// the loop: the configuration repeats every two steps and never halts
{
  const lp = tables.lp;
  const out = runTM(lp, "q0", "aaaa", 1, 300);
  fact("c07-build1", !HALTS.includes(out.at(-1).q) && sameCfg(out[0], out[2]) && sameCfg(out[1], out[3]) && !sameCfg(out[0], out[1]), "Example 3 on ▷aaaa (head on the first a) repeats every 2 steps and never halts");
  const e = endOf("c07-build1");
  fact("c07-build1", e && e.step === 4 && sameCfg(e.cfg, out[0]), "after 4 steps the loop is back where it began");
}
// the swap run, written out in the exam layout and in the name-it scenes
{
  const sw = runTM(tables.sw, "q0", "aabbba", 1);
  fact("swap", sw.length === 14 && sw.at(-1).q === "h", "swap on ▷aabbba halts in 13 steps");
  const ex = revealStates["c04-exam"][0];
  sw.forEach((c, i) => fact("c04-exam", ex.get(`ex${i}`)?.text.replace(/^(⊢M)?\s*/, "") === cfgText(c), `line ${i} should be ${cfgText(c)}`));
  fact("c04-exam", ex.get("ex-sum").text === `${cfgText(sw[0])} ⊢M* ${cfgText(sw[13])}`, "summary line");
  const nm = revealStates["c04-name2"][0];
  fact("c04-name2", nm.get("y1").text === cfgText(sw[4]) && nm.get("y2").text === cfgText(sw[5]) && step(tables.sw, sw[4]).c && sameCfg(step(tables.sw, sw[4]).c, sw[5]), "C₁ ⊢M C₂ is step 5 of the run, as on slide 8");
  fact("c04-name2", cfgText(sw[4]) === "(q0, ▷bb[b]bba)" && cfgText(sw[5]) === "(q1, ▷bb[a]bba)", "slide 8's C₁ and C₂");
  fact("c04-name2", nm.get("y-r").text === "by δ(q0, b) = (q1, a)", "rule named for step 5");
  fact("c04-name1", allText(sceneById["c04-name1"]).includes("(q1, ▷bbabba)") && trimmed(sw[5].tape, 0).join("") === "▷bbabba" && sw[5].h === 3, "the underlined example is step 5: ▷bb a bba, head on the a after bb");
  fact("c04-why", revealStates["c04-why"][0].get("w-line").text === cfgText(sw[5]), "the why picture is step 5");
}
// aⁿbⁿ configurations used outside the trace scenes
{
  const ab = runTM(AB, "q0", "ab", 0), aab = runTM(AB, "q0", "aab", 0), abb = runTM(AB, "q0", "abb", 0);
  const ex = revealStates["c06-exam"][0];
  ab.forEach((c, i) => fact("c06-exam", ex.get(`ex${i}`)?.text.replace(/^(⊢M)?\s*/, "") === cfgText(c), `line ${i} should be ${cfgText(c)}`));
  fact("c06-exam", ab.at(-1).q === "y", "ab is accepted");
  const nm = revealStates["c06-name"][0];
  fact("c06-name", nm.get("a1").text === cfgText(ab.at(-1)) && nm.get("r1").text === cfgText(aab.at(-1)) && aab.at(-1).q === "n", "final configurations of ab (y) and aab (n)");
  fact("c06-check", optText("c06-check") === cfgText(abb.at(-1)) && sameCfg(drawn(revealStates["c06-check"][0]).c, abb[6]) && cfgText(abb[6]) === "(q0, ▷X[Y]b)", "abb: from (q0, ▷X[Y]b) the run ends in (n, ▷XY[b])");
  for (const o of sceneById["c06-check"].check.options) if (o !== optText("c06-check")) fact("c06-check", !abb.some((c) => cfgText(c) === o && HALTS.includes(c.q)), `distractor ${o} is not where the run ends`);
  const ck = drawn(revealStates["c05-check"][0]).c;
  fact("c05-check", sameCfg(ck, aab[11]) && ck.q === "q2" && ck.tape[ck.h] === "⊔" && step(AB, ck).row === -1 && step(AB, ck).c.q === "n", "aab round 2: q2 scans ⊔, no row, goes to n");
  const wt = revealStates["c05-watch"];
  fact("c05-watch", sameCfg(drawn(wt[0]).c, abb[6]) && sameCfg(drawn(wt.at(-1)).c, abb[8]) && abb[8].q === "n", "abb: q0 on Y goes to q5, which rejects the b");
  // Without q5 (q0 on Y accepting at once) abb would be accepted: the trap is real.
  const noQ5 = AB.filter((r) => r.q !== "q5").map((r) => (r.q === "q0" && r.syms.includes("Y") ? { ...r, p: "y", b: "Y" } : r));
  fact("c05-watch", runTM(noQ5, "q0", "abb", 0).at(-1).q === "y", "dropping the q5 check would accept abb");
  // the plan scene: XXYY after two rounds, as in the real run
  const plan = revealStates["c05-build1"];
  const planTape = (m) => [0, 1, 2, 3, 4, 5].map((k) => m.get(`t${k}`).text).join("");
  fact("c05-build1", planTape(plan[2]) === "▷XaYb⊔" && planTape(plan[3]) === "▷XXYY⊔", "the plan marks one pair per round");
  const aabb = runTM(AB, "q0", "aabb", 0);
  fact("c05-build1", aabb.some((c) => trimmed(c.tape, 0).join("") === "▷XaYb") && aabb.at(-1).tape.join("").startsWith("▷XXYY"), "the plan matches the machine's run on aabb");
}
// C1: the aⁿbⁿcⁿ rounds and the PDA stack
{
  const r = revealStates["c01-build"];
  const tape = (m) => [0, 1, 2, 3, 4, 5].map((k) => m.get(`c${k}`).text).join("");
  // marking simulator: each round marks the first unmarked a, b and c.
  let t = "aabbcc".split("");
  const rounds = [];
  for (;;) { const ia = t.indexOf("a"), ib = t.indexOf("b"), ic = t.indexOf("c"); if (ia < 0 || ib < 0 || ic < 0) break; t[ia] = "X"; t[ib] = "Y"; t[ic] = "Z"; rounds.push(t.join("")); }
  fact("c01-build", tape(r[2]) === rounds[0] && tape(r[3]) === rounds[1] && rounds.length === 2 && !/[abc]/.test(rounds[1]), "rounds of aabbcc: XaYbZc, then XXYYZZ, all crossed off");
  const pda = revealStates["c01-why"];
  fact("c01-why", pda[1].get("pda").chips.join(" ") === "$ a a" && pda[2].get("pda").chips.join(" ") === "$", "PDA: push a a, the b's pop both, only $ is left for the c's");
}
// C11: the diagonal grid
{
  const g = revealStates["c11-build1"].at(-1);
  const M = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => g.get(`g${i}${j}`).text));
  const D = [0, 1, 2, 3].map((j) => g.get(`gd${j}`).text);
  const flip = (x) => (x === "✓" ? "✗" : "✓");
  fact("c11-build1", D.every((x, j) => x === flip(M[j][j])), "D is the flipped diagonal");
  fact("c11-build1", M.every((row, i) => row[i] !== D[i]), "D differs from every Mᵢ at wᵢ, so D is no row of the list");
}
// C8: the ladder and its types
{
  const l = revealStates["c08-name1"].at(-1);
  const rows = [0, 1, 2, 3].map((i) => [l.get(`lt${i}`).text, l.get(`ll${i}`).text, l.get(`lm${i}`).text]);
  fact("c08-name1", JSON.stringify(rows) === JSON.stringify([["type 3", "regular", "DFA"], ["type 2", "context-free", "PDA"], ["type 1", "context-sensitive", "LBA"], ["type 0", "unrestricted", "TM"]]), "Chomsky types and machines (block 01 notes)");
}
// Contest 2 answers, as printed and keyed in the block 08 notes
for (const [sid, ans] of [
  ["c02-check", "Tape"],
  ["c04-check", "The current state, the current tape contents, and the current head position"],
  ["c08-check", "Same computability as standard TM"],
  ["c09-check", "Accepts members but may loop on non-members"],
  ["c10-check", "L is Turing-decidable"],
  ["c12-check", "HALT ≤ X: convert every HALT question into an X question with the same answer"],
  ["c13-check", "Only (i)"],
  ["c11-check", "A–2, B–5, C–4, D–3, E–1"],
  ["c07-check", "w is not in L(M), and M did not reject w"],
  ["c05-check", "This a has no b partner, so the machine goes to n"],
  ["c03-check", "The head moves one cell right, the tape is unchanged, and the state becomes q0"],
]) fact(sid, optText(sid) === ans, `answer should be "${ans}"`);
// c03-check: the rule really is a move in her notation
{ const r = parseRow("δ(q1, ⊔) = (q0, →)"); const out = step([r], { q: "q1", tape: ["▷", "⊔", "x"], h: 1 }); fact("c03-check", out.c.h === 2 && out.c.q === "q0" && out.c.tape[1] === "⊔", "δ(q1, ⊔) = (q0, →) moves right and writes nothing"); }
// c11-check: the key matches Contest 2 Set A Section C
{
  const key = { A: 2, B: 5, C: 4, D: 3, E: 1 };
  const parsed = Object.fromEntries(optText("c11-check").split(", ").map((x) => x.split("–")).map(([l, n]) => [l, Number(n)]));
  fact("c11-check", JSON.stringify(parsed) === JSON.stringify(key), "Set A Section C key A–2, B–5, C–4, D–3, E–1");
}

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "Turing machine": /\bTuring machines?\b|\bTMs?\b/,
  "tape": /\btapes?\b/i,
  "head": /\bheads?\b/i,
  "state register": /\bstate registers?\b/i,
  "left-end marker": /\bleft-end markers?\b/i,
  "blank": /\bblanks?\b/i,
  "transition function": /\btransition functions?\b/i,
  "halting state": /\bhalting states?\b/i,
  "quintuple": /\bquintuples?\b/i,
  "configuration": /\bconfigurations?\b/i,
  "yields": /\byields?\b|⊢/,
  "computation": /\bcomputations?\b/i,
  "marker symbol": /\bmarker symbols?\b/i,
  "accepting state": /\baccepting states?\b/i,
  "rejecting state": /\brejecting states?\b/i,
  "loop": /\bloop(?:s|ed|ing)?\b/i,
  "L(M)": /L\(M\)/,
  "Chomsky hierarchy": /\bChomsky\b/,
  "linear bounded automaton": /\blinear bounded automat(?:on|a)\b|\bLBA\b/,
  "multi-tape TM": /\bmulti-tape\b/i,
  "nondeterministic TM": /\bnondeterministic\b/i,
  "Church–Turing thesis": /\bChurch[–-]Turing\b/,
  "decider": /\bdeciders?\b/i,
  "decidable": /\bdecidable\b/i,
  "recursive": /\brecursive\b/i,
  "recognizer": /\brecognizers?\b/i,
  "recognizable": /\brecognizable\b/i,
  "recursively enumerable": /\brecursively enumerable\b|\bRE\b/,
  "undecidable": /\bundecidable\b/i,
  "complement": /\bcomplements?\b/i,
  "halting problem": /\bhalting problem\b|\bHALT\b/,
  "diagonal language": /\bdiagonal language\b|\bLd\b/,
  "universal language": /\buniversal language\b|\bLu\b/,
  "reduction": /\breductions?\b/i,
  "Rice's theorem": /\bRice\b/,
  "semantic property": /\bsemantic\b/i,
  "nontrivial": /\bnontrivial\b/i,
  "conservative": /\bconservative\b|\bsound but incomplete\b/i,
  "intractable": /\bintractable\b/i,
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
// No term before its Name-it scene. Concept titles and the walk title are navigation and exempt.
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
          if (boldSpans.some(([a, z]) => m.index >= a && m.index < z)) continue;
          if (ri < at.reveal || (ri === at.reveal && m.index < at.index)) err(s.id, `reveal ${ri + 1} uses "${m[0]}" before bolding "${term}"`);
        }
        for (const mv of r.moves || []) if (mv.do === "set" && ri < at.reveal && g.test(mv.text)) { g.lastIndex = 0; err(s.id, `reveal ${ri + 1} sets "${mv.text}" before "${term}" is named`); }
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
    for (const e of s.stage.items || []) if (e.tone === "look" && e.text.length > 2 && ans.includes(e.text)) err(s.id, `stage highlights the answer (${e.id})`);
  }
  for (const r of s.reveals || []) {
    for (const sent of plain(r.text).split(/(?<=[.!?])\s+/)) {
      const k = sent.split(/\s+/).filter(Boolean).length;
      if (k > 25) warn(s.id, `long sentence (${k} words): "${sent.slice(0, 60)}…"`);
    }
    for (const tag of ["**", "==", "++", "!!"]) {
      const c = r.text.split(tag).length - 1;
      if (c % 2) err(s.id, `unbalanced ${tag} in "${r.text.slice(0, 50)}…"`);
    }
    if (/\bread\b/i.test(r.text) && /\bmachine\b/i.test(r.text) && /\bread (it|the machine)\b/i.test(r.text)) warn(s.id, "\"read\" may be ambiguous here (run vs read)");
  }
  if (/Practise/.test(allText(s))) err(s.id, "UI word is \"Practice\", not \"Practise\"");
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
console.log(`(a) schema + layout: ${counts.a} scenes simulated reveal by reveal`);
console.log(`(b) facts recomputed: ${counts.b} (${counts.traces} TM trace scenes replayed, ${counts.configs} configurations stepped)`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
