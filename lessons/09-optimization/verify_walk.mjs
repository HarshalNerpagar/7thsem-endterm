// Verifies lessons/09-optimization/walk.json (walkthrough v2, block 10).
//   node lessons/09-optimization/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7 plus the engine's copy/tone moves: ids, move
//     references, and no overlap or off-stage element after any reveal (elements stages);
//     table stages: every move and hidden id names a real cell;
// (b) recomputes every fact: a small TAC interpreter runs the code shown at the start and at the
//     end of each listing scene on many inputs and requires the same returned value and printed
//     output; a register-machine simulator does the same for the peephole listings; leaders and
//     blocks, the DAG merges and node counts, liveness and reaching definitions, the growth table,
//     the route check and every Check answer are recomputed;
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
const counts = { a: 0, b: 0, c: 0 };

const scenes = walk.concepts.flatMap((c) => c.scenes.map((s) => ({ ...s, concept: c })));
const sceneById = Object.fromEntries(scenes.map((s) => [s.id, s]));
const tables = walk.data?.tables ?? {};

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

function sizeOf(el) {
  const n = Array.from(el.text ?? "").length;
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

function tableIds(t, stage) {
  const ids = new Set();
  for (const c of t.cols) ids.add(`col:${c}`);
  for (const g of t.groups ?? []) ids.add(`group:${g.label}`);
  for (const r of t.rows) { ids.add(r.head); for (const c of t.cols) ids.add(`${r.head}:${c}`); }
  if (stage.reason !== undefined) ids.add("reason");
  return ids;
}

const startStates = {};
const finalStates = {};
const cloneEls = (els) => new Map([...els].map(([k, v]) => [k, { ...v }]));
for (const s of scenes) {
  const w = s.id;
  if (!KINDS.includes(s.kind)) err(w, `bad kind ${s.kind}`);
  if (typeof s.title !== "string" || !s.title) err(w, "title missing");
  if (!Array.isArray(s.reveals) || s.reveals.length < 1 || s.reveals.length > 6) err(w, `reveals must be 1–6 (has ${s.reveals?.length})`);
  if ((s.kind === "check") !== !!s.check) err(w, "check field must be present exactly when kind is check");
  if ((s.kind === "try") !== !!s.widget) err(w, "widget field must be present exactly when kind is try");
  if (!(Number.isInteger(s.legacyStep) && s.legacyStep >= 1 && s.legacyStep <= 48)) err(w, "legacyStep must be an old step 1–48");
  if (s.check) {
    const k = s.check;
    if (!k.prompt || !k.why) err(w, "check needs prompt and why");
    if (k.options) {
      if (!(Number.isInteger(k.answer) && k.answer >= 0 && k.answer < k.options.length)) err(w, "check answer index out of range");
      for (const key of Object.keys(k.wrong || {})) if (!(Number(key) >= 0 && Number(key) < k.options.length) || Number(key) === k.answer) err(w, `wrong["${key}"] is not a wrong option`);
    } else if (typeof k.answer !== "string") err(w, "typed check needs a string answer");
  }
  const stage = s.stage;
  if (stage?.kind === "table") {
    const t = tables[stage.ref];
    if (!t) { err(w, `table "${stage.ref}" missing from data.tables`); continue; }
    for (const r of t.rows) if (r.cells.length !== t.cols.length) err(w, `table ${stage.ref} row ${r.head}: ${r.cells.length} cells for ${t.cols.length} cols`);
    const ids = tableIds(t, stage);
    for (const h of stage.hidden ?? []) if (!ids.has(h)) err(w, `hidden "${h}" is not a cell of ${stage.ref}`);
    for (const rv of s.reveals) for (const m of rv.moves || []) {
      if (!["appear", "dim", "undim", "mark", "unmark", "hide", "tone", "set", "trace"].includes(m.do)) err(w, `${m.do} is not allowed on a table stage`);
      for (const id of m.ids || m.path || (m.id ? [m.id] : [])) if (!ids.has(id)) err(w, `${m.do} names "${id}", not a cell of ${stage.ref}`);
    }
    continue;
  }
  if (!stage || stage.kind !== "elements") { err(w, "stage must be elements or table"); continue; }
  const els = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!EL_TYPES.includes(el.type)) err(w, `${el.id}: bad type ${el.type}`);
    if (el.tone && !TONES.includes(el.tone)) err(w, `${el.id}: bad tone ${el.tone}`);
    if (typeof el.text !== "string") err(w, `${el.id}: text must be a string`);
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
    for (let i = 0; i < vis.length; i++)
      for (let j = i + 1; j < vis.length; j++)
        if (overlaps(rect(vis[i]), rect(vis[j]))) err(w, `${lbl}: ${vis[i].id} overlaps ${vis[j].id}`);
  };
  checkState("start");
  startStates[w] = cloneEls(els);
  s.reveals.forEach((rv, ri) => {
    if (typeof rv.text !== "string" || !rv.text) err(w, `reveal ${ri + 1} has no text`);
    for (const m of rv.moves || []) {
      const ctx = `reveal ${ri + 1} ${m.do}`;
      if (!MOVES.includes(m.do)) { err(w, `${ctx}: unknown move`); continue; }
      if (["appear", "dim", "undim", "mark", "unmark", "hide"].includes(m.do)) {
        for (const id of m.ids) { const e = need(id, ctx); if (e) { if (m.do === "appear") e.visible = true; if (m.do === "hide") e.visible = false; } }
      } else if (m.do === "tone") {
        if (!TONES.includes(m.tone)) err(w, `${ctx}: bad tone ${m.tone}`);
        for (const id of m.ids) { const e = need(id, ctx); if (e) e.tone = m.tone; }
      } else if (m.do === "group") {
        const into = need(m.into, ctx);
        for (const id of m.ids) { const e = need(id, ctx); if (e && into) { e.visible = false; e.x = into.x; e.y = into.y; } }
        if (into) into.visible = true;
      } else if (m.do === "fly") {
        const e = need(m.id, ctx), t = need(m.to, ctx);
        if (t && t.type !== "slot") err(w, `${ctx}: target ${m.to} is not a slot`);
        if (e && t) { e.x = t.x; e.y = t.y; e.visible = true; filled.add(t.id); }
      } else if (m.do === "copy") {
        const src = need(m.id, ctx);
        if (els.has(m.as)) err(w, `${ctx}: copy id ${m.as} already exists`);
        let at = null;
        if (Array.isArray(m.to)) at = { x: m.to[0], y: m.to[1] };
        else { const t = need(m.to, ctx); if (t) { at = { x: t.x, y: t.y }; if (t.type === "slot") filled.add(t.id); } }
        if (src && at) els.set(m.as, { ...src, id: m.as, x: at.x, y: at.y, visible: true, copyOf: m.id });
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
  });
  finalStates[w] = els;
}
counts.a = scenes.length;

// =====================================================================
// (b) FACTS
// =====================================================================
const fact = (where, ok, msg) => { counts.b++; if (!ok) err(where, `FACT: ${msg}`); };
const allText = (s) => {
  const parts = [s.title, ...(s.reveals || []).flatMap((r) => [r.text, r.hinglish || ""])];
  if (s.stage?.items) parts.push(...s.stage.items.map((e) => e.text));
  for (const r of s.reveals || []) for (const m of r.moves || []) if (m.do === "set") parts.push(m.text);
  if (s.check) parts.push(s.check.prompt, ...(s.check.options || []), s.check.why, ...Object.values(s.check.wrong || {}));
  return parts.join("\n");
};
const shows = (sid, str) => fact(sid, allText(sceneById[sid]).includes(str), `scene does not show "${str}"`);
const finalText = (sid, id) => finalStates[sid]?.get(id)?.text;
const finalEl = (sid, id) => finalStates[sid]?.get(id);

// ---------- TAC interpreter ----------
const stripNum = (t) => t.replace(/^\(.+?\)\s*/, "");
function parseTac(lines) {
  const prog = [];
  const labels = {};
  for (const raw of lines) {
    let t = stripNum(raw).trim();
    const lm = /^([A-Za-z]\w*):\s*(.*)$/.exec(t);
    if (lm) { labels[lm[1]] = prog.length; t = lm[2]; }
    let m;
    if ((m = /^return (\S+)$/.exec(t))) prog.push({ op: "ret", a: m[1] });
    else if ((m = /^print (\S+)$/.exec(t))) prog.push({ op: "print", a: m[1] });
    else if ((m = /^goto (\w+)$/.exec(t))) prog.push({ op: "goto", L: m[1] });
    else if ((m = /^if (\S+) (<=|>=|==|!=|<|>) (\S+) goto (\w+)$/.exec(t))) prog.push({ op: "ifrel", a: m[1], rel: m[2], b: m[3], L: m[4] });
    else if ((m = /^if (\S+) goto (\w+)$/.exec(t))) prog.push({ op: "if", a: m[1], L: m[2] });
    else if ((m = /^(\w+) = minus (\S+)$/.exec(t))) prog.push({ op: "neg", x: m[1], a: m[2] });
    else if ((m = /^(\w+) = (\S+) (\+|-|\*|\/|<<|>>) (\S+)$/.exec(t))) prog.push({ op: "bin", x: m[1], a: m[2], o: m[3], b: m[4] });
    else if ((m = /^(\w+) = (\S+)$/.exec(t))) prog.push({ op: "copy", x: m[1], a: m[2] });
    else throw new Error(`cannot parse TAC line "${raw}"`);
  }
  return { prog, labels };
}
const namesIn = (lines) => [...new Set(lines.flatMap((l) => stripNum(l).replace(/^[A-Za-z]\w*:\s*/, "").replace(/\b(return|print|goto|if|minus)\b/g, " ").match(/\b[a-z]\w*\b/g) || []))];
function runTac(lines, env0) {
  const { prog, labels } = parseTac(lines);
  const env = { ...env0 };
  const out = [];
  const val = (a) => (/^-?\d+$/.test(a) ? Number(a) : env[a]);
  let pc = 0;
  for (let steps = 0; steps < 20000; steps++) {
    if (pc >= prog.length) return { ret: undefined, out };
    const i = prog[pc];
    const jump = (L) => { if (!(L in labels)) throw new Error(`no label ${L}`); pc = labels[L]; };
    switch (i.op) {
      case "ret": return { ret: val(i.a), out };
      case "print": out.push(val(i.a)); pc++; break;
      case "goto": jump(i.L); break;
      case "if": if (val(i.a) !== 0) jump(i.L); else pc++; break;
      case "ifrel": {
        const a = val(i.a), b = val(i.b);
        const ok = { "<": a < b, "<=": a <= b, ">": a > b, ">=": a >= b, "==": a === b, "!=": a !== b }[i.rel];
        if (ok) jump(i.L); else pc++;
        break;
      }
      case "neg": env[i.x] = -val(i.a); pc++; break;
      case "copy": env[i.x] = val(i.a); pc++; break;
      case "bin": {
        const a = val(i.a), b = val(i.b);
        if (i.o === "/" && b === 0) throw new Error("division by zero");
        env[i.x] = { "+": a + b, "-": a - b, "*": a * b, "/": Math.trunc(a / b), "<<": a << b, ">>": a >> b }[i.o];
        pc++;
        break;
      }
    }
  }
  throw new Error("did not halt");
}
// deterministic inputs
let seed = 12345;
const rnd = (lo, hi) => { seed = (seed * 1103515245 + 12345) % 2147483648; return lo + (seed % (hi - lo + 1)); };
function envsFor(lines) {
  const names = namesIn(lines);
  const envs = [];
  for (let k = 0; k < 40; k++) {
    const e = {};
    for (const n of names) e[n] = rnd(-20, 20);
    if ("n" in e) e.n = rnd(-1, 7);
    if ("c" in e && k % 2 === 0) e.c = 0;
    envs.push(e);
  }
  return envs;
}
const sameRun = (A, B, envs) => envs.every((e) => { const a = runTac(A, e), b = runTac(B, e); return a.ret === b.ret && JSON.stringify(a.out) === JSON.stringify(b.out); });
const differs = (A, B, envs) => envs.some((e) => { const a = runTac(A, e), b = runTac(B, e); return a.ret !== b.ret || JSON.stringify(a.out) !== JSON.stringify(b.out); });

// rows of listing `p` in a state, in reading order
function rowsOf(state, p) {
  const re = new RegExp(`^${p}(\\d+|n\\d+)$`);
  return [...state.values()].filter((e) => re.test(e.id) && e.visible).sort((a, b) => a.y - b.y || a.x - b.x).map((e) => e.text);
}
const startRows = (sid, p) => rowsOf(startStates[sid], p);
const endRows = (sid, p) => rowsOf(finalStates[sid], p);
function listingSame(sid, p) {
  const A = startRows(sid, p), B = endRows(sid, p);
  fact(sid, A.length > 0, `listing ${p} has rows`);
  let ok = false;
  try { ok = sameRun(A, B, envsFor([...A, ...B])); } catch (e) { fact(sid, false, `listing ${p}: ${e.message}`); return; }
  fact(sid, ok, `listing ${p}: start and end give different results\n  start: ${A.join(" ; ")}\n  end:   ${B.join(" ; ")}`);
  return { A, B };
}
const linesEq = (a, b) => JSON.stringify(a.map(stripNum)) === JSON.stringify(b.map(stripNum));

// Every listing scene: start ≡ end.
const LISTINGS = [
  ["c01-build", "ca"], ["c01-watch", "cw"], ["c02-build1", "lb"], ["c03-build1", "fa"], ["c03-build2", "ga"],
  ["c04-build1", "pa"], ["c04-build2", "qa"], ["c04-build3", "qb"], ["c04-watch", "va"],
  ["c05-build1", "db"], ["c05-build2", "ua"], ["c06-build1", "lv"], ["c06-build2", "rd"],
  ["c07-build1", "tb"], ["c07-build3", "td"], ["c07-watch", "cx"],
  ["c08-build1", "ma"], ["c08-build2", "mb"],
  ["c10-build1", "xa"], ["c10-build2", "xb"], ["c10-build3", "xc"],
];
const L = {};
for (const [sid, p] of LISTINGS) L[sid] = listingSame(sid, p);

// The passes join up: each scene starts where the previous one ended.
const chainPairs = [["c04-build2", "c04-build3"], ["c10-build1", "c10-build2"], ["c10-build2", "c10-build3"]];
for (const [a, b] of chainPairs) fact(b, linesEq(L[a].B, L[b].A), `${b} should start with ${a}'s final code`);
fact("c05-why", linesEq(L["c04-build3"].B, startRows("c05-why", "da")), "c05-why shows the chain after propagation");
fact("c05-build1", linesEq(L["c04-build3"].B, L["c05-build1"].A), "c05-build1 starts from the propagated chain");
fact("c08-build2", linesEq(L["c08-build1"].B, L["c08-build2"].A.filter((t) => !t.startsWith("(new)"))), "c08-build2 starts after the code motion");
// whole-chain results
const CH0 = L["c04-build2"].A;
fact("c04-build2", runTac(CH0, {}).ret === 5, "Notebook chain returns 5");
fact("c05-build1", linesEq(L["c05-build1"].B, ["return 5"]) && sameRun(CH0, L["c05-build1"].B, envsFor(CH0)), "chain ends as return 5, same as the original");
const EX0 = L["c10-build1"].A;
fact("c10-build1", runTac(EX0, {}).ret === 96, "EX2 returns 96");
fact("c10-build3", linesEq(L["c10-build3"].B, ["return 96"]) && sameRun(EX0, L["c10-build3"].B, envsFor(EX0)), "EX2 ends as return 96, same as the original");
fact("c13-build2", runTac(EX0, {}).ret === 96, "differential example: 96 both times");
// hand-run claims
fact("c04-build2", /a = 5, b = 10, c = 10, d = 10, e = 10 − 5 = 5/.test(allText(sceneById["c04-build2"])), "hand run of the chain");
const chainVals = (() => { const env = {}; const { prog } = parseTac(CH0); for (const i of prog) if (i.x) { env[i.x] = i.op === "copy" ? (env[i.a] ?? Number(i.a)) : null; } return env; })();
const handEnv = {}; for (const t of CH0.slice(0, 5)) { const [x, e] = stripNum(t).split(" = "); handEnv[x] = Function(...Object.keys(handEnv), `return ${e}`)(...Object.values(handEnv)); }
fact("c04-build2", JSON.stringify(handEnv) === JSON.stringify({ a: 5, b: 10, c: 10, d: 10, e: 5 }), `chain values ${JSON.stringify(handEnv)}`);
void chainVals;
fact("c01-build", runTac(L["c01-build"].A, {}).ret === 10, "c01 block returns 10");
const c01good = [...L["c01-build"].A.slice(0, 2), finalText("c01-build", "cg3")];
const c01bad = [...L["c01-build"].A.slice(0, 2), finalText("c01-build", "cb3")];
fact("c01-build", sameRun(L["c01-build"].A, c01good, envsFor(c01good)) && differs(L["c01-build"].A, c01bad, envsFor(c01bad)), "return 10 allowed, return 5 a bug");
fact("c01-build", sameRun(L["c01-build"].A, [finalText("c01-build", "cg3")], envsFor(L["c01-build"].A)), "return 10 alone is equivalent");
{
  const orig = L["c01-watch"].A;
  const bad = [finalText("c01-watch", "cwb1")];
  fact("c01-watch", runTac(orig, {}).out.join() === "3" && runTac(orig, {}).ret === 3 && runTac(bad, {}).ret === 3 && differs(orig, bad, envsFor(orig)), "the print-dropping rewrite returns 3 but changes the output");
}
// c01-check: options against the original
{
  const orig = ["(1) x = 2 + 3", "(2) return x"];
  const opts = [["return 5"], ["return 23"], ["x = 5"], ["return x"]];
  const env = envsFor(orig);
  const okIdx = opts.map((o, i) => (sameRun(orig, o, env) ? i : -1)).filter((i) => i >= 0);
  fact("c01-check", okIdx.length === 1 && okIdx[0] === sceneById["c01-check"].check.answer, `allowed options ${okIdx}`);
  fact("c01-check", startRows("c01-check", "ck").join("|") === orig.join("|"), "c01-check shows the block");
}

// ---------- leaders and blocks (C2) ----------
function leaders(lines) {
  const { prog, labels } = parseTac(lines);
  const lead = new Set([0]);
  prog.forEach((i, k) => {
    if (i.L !== undefined) { lead.add(labels[i.L]); if (k + 1 < prog.length) lead.add(k + 1); }
  });
  return [...lead].sort((a, b) => a - b).map((k) => k + 1);
}
{
  const rows = L["c02-build1"].A;
  const ld = leaders(rows);
  fact("c02-build1", JSON.stringify(ld) === "[1,3,4,10]", `leaders ${ld}`);
  const looked = [...finalStates["c02-build1"].values()].filter((e) => /^lb\d+$/.test(e.id) && e.tone === "look").map((e) => Number(e.id.slice(2))).sort((a, b) => a - b);
  fact("c02-build1", JSON.stringify(looked) === JSON.stringify(ld), `rows lit as leaders ${looked}`);
  shows("c02-build1", "(1), (3), (4) and (10)");
  // blocks: leader to just before next leader
  const blocks = ld.map((a, i) => [a, (ld[i + 1] ?? rows.length + 1) - 1]);
  const want = blocks.map(([a, b], i) => `B${i + 1}: ` + (a === b ? `(${a})` : `(${a})–(${b})`));
  want.forEach((t, i) => fact("c02-build2", finalText("c02-build2", `B${i + 1}`) === t, `block box ${t}`));
  // edges: fall-through unless unconditional goto; jump targets
  const { prog, labels } = parseTac(rows);
  const blockOf = (line) => blocks.findIndex(([a, b]) => line >= a && line <= b) + 1;
  const edges = new Set();
  blocks.forEach(([, b], i) => {
    const last = prog[b - 1];
    if (last.L !== undefined) edges.add(`B${i + 1}->B${blockOf(labels[last.L] + 1)}`);
    if (last.op !== "goto" && last.op !== "ret" && i + 1 < blocks.length) edges.add(`B${i + 1}->B${i + 2}`);
  });
  const drawn = new Set();
  for (const r of sceneById["c02-build2"].reveals) for (const m of r.moves || []) if (m.do === "arrow") drawn.add(`${m.from}->${m.to}`);
  if (drawn.has("B3->Bback") && drawn.has("Bback->B2")) drawn.add("B3->B2");
  drawn.delete("B3->Bback"); drawn.delete("Bback->B2");
  fact("c02-build2", JSON.stringify([...edges].sort()) === JSON.stringify([...drawn].sort()), `flow-graph edges ${[...edges].sort()} vs drawn ${[...drawn].sort()}`);
}

// ---------- folding, identities, strength reduction (C3) ----------
for (const v of [-9, -1, 0, 1, 5, 13]) {
  fact("c03-build1", v + 0 === v && v * 1 === v && v - v === 0, `identities at ${v}`);
  fact("c03-build2", (v << 3) === v * 8 && v + v === v * 2, `shift and add at ${v}`);
}
fact("c03-build2", [5, 10, 20, 40].join() === ["gd0", "gd1", "gd2", "gd3"].map((id) => finalText("c03-build2", id)).join() && (5 << 3) === 40, "doubling chips 5 → 40");
fact("c03-build1", finalText("c03-build1", "fa1") === "(1) x = 12" && 3 * 4 === 12, "3 * 4 folds to 12");
fact("c03-watch", Math.trunc(-7 / 4) === -1 && (-7 >> 2) === -2, "−7 / 4 = −1 but −7 >> 2 = −2");
shows("c03-watch", "−7 / 4 is −1, while −7 >> 2 is −2");
{
  const k = sceneById["c03-check"].check;
  const fns = [(x) => x << 4, (x) => x << 16, (x) => x >> 4, (x) => x + 16];
  const good = fns.map((f, i) => ([-3, 1, 2, 7, 100].every((x) => f(x) === x * 16) ? i : -1)).filter((i) => i >= 0);
  fact("c03-check", good.length === 1 && good[0] === k.answer, `x*16 equivalents ${good}`);
  fact("c03-check", (1 << 16) === 65536, "x << 16 is x × 65536");
}

// ---------- propagation (C4) ----------
{
  const orig = L["c04-watch"].A;
  const bad = [orig[0], orig[1], finalText("c04-watch", "vbad"), orig[3]];
  const good = [orig[0], finalText("c04-watch", "vok"), "(3) b = 6 * 2", orig[3]];
  fact("c04-watch", runTac(orig, {}).ret === 12 && runTac(bad, {}).ret === 10, "watch-out: real 12, wrong carry 10");
  fact("c04-watch", sameRun(orig, good, envsFor(orig)) && differs(orig, bad, envsFor(orig)), "carry into (2) is safe, into (3) is not");
  const ck = ["x = 7", "y = x", "z = y + 1", "return z"];
  fact("c04-check", runTac(ck, {}).ret === 8 && sceneById["c04-check"].check.options[sceneById["c04-check"].check.answer] === "`z = 8`", "x = 7; y = x; z = y + 1 gives z = 8");
}

// ---------- reachability (C5) ----------
function reachable(lines) {
  const { prog, labels } = parseTac(lines);
  const seenL = new Set();
  const stack = [0];
  while (stack.length) {
    const k = stack.pop();
    if (k >= prog.length || seenL.has(k)) continue;
    seenL.add(k);
    const i = prog[k];
    if (i.op === "ret") continue;
    if (i.op === "goto") { stack.push(labels[i.L]); continue; }
    if (i.op === "if" && /^-?\d+$/.test(i.a)) { stack.push(Number(i.a) !== 0 ? labels[i.L] : k + 1); continue; }
    if (i.L !== undefined) stack.push(labels[i.L]);
    stack.push(k + 1);
  }
  return seenL;
}
{
  const A = L["c05-build2"].A;
  const r = reachable(A);
  const dead = A.map((_, k) => k).filter((k) => !r.has(k)).map((k) => k + 1);
  fact("c05-build2", JSON.stringify(dead) === "[4,7,8]", `unreachable lines ${dead} (line 2 is the never-taken test)`);
  fact("c05-build2", runTac(A, { n: 3 }).out.join() === "4" && runTac(A, { n: 3 }).ret === 4, "prints n + 1, returns n + 1");
  const ck = ["goto L3", "y = 2", "L3: z = 4", "return z"];
  const rc = reachable(ck);
  const un = ck.map((_, k) => k).filter((k) => !rc.has(k));
  fact("c05-check", JSON.stringify(un) === "[1]" && sceneById["c05-check"].check.answer === 0, `c05-check unreachable ${un}`);
}

// ---------- liveness and reaching definitions (C6) ----------
function liveness(lines) {
  const { prog } = parseTac(lines);
  const isName = (a) => a !== undefined && !/^-?\d+$/.test(a);
  let live = new Set();
  const before = [];
  for (let k = prog.length - 1; k >= 0; k--) {
    const i = prog[k];
    const after = new Set(live);
    const def = i.x;
    const use = [i.a, i.b].filter(isName);
    const nxt = new Set(after);
    if (def) nxt.delete(def);
    for (const u of use) nxt.add(u);
    before[k] = { before: nxt, after, def };
    live = nxt;
  }
  return before;
}
const fmt = (set) => `{${[...set].sort().join(", ")}}`;
{
  const A = L["c06-build1"].A;
  const lv = liveness(A);
  lv.forEach((r, k) => fact("c06-build1", finalText("c06-build1", `lvs${k + 1}`) === fmt(r.before), `live before (${k + 1}) is ${fmt(r.before)}`));
  const useless = lv.map((r, k) => (r.def && !r.after.has(r.def) ? k + 1 : null)).filter(Boolean);
  fact("c06-build1", JSON.stringify(useless) === "[3]", `useless assignments ${useless}`);
  const ck = ["p = q + 1", "q = 5", "return p"];
  const lc = liveness(ck);
  fact("c06-check", fmt(lc[1].before) === "{p}" && sceneById["c06-check"].check.options[sceneById["c06-check"].check.answer] === "`{p}`", `live before (2) ${fmt(lc[1].before)}`);
}
function reachingAt(lines, target) {
  // forward over line indices: sets of [var, line] definitions
  const { prog, labels } = parseTac(lines);
  const IN = prog.map(() => new Set());
  let changed = true;
  const succ = (k) => {
    const i = prog[k];
    if (i.op === "ret") return [];
    if (i.op === "goto") return [labels[i.L]];
    const s = [k + 1];
    if (i.L !== undefined) s.push(labels[i.L]);
    return s.filter((x) => x < prog.length);
  };
  while (changed) {
    changed = false;
    prog.forEach((i, k) => {
      const out = new Set([...IN[k]].filter((d) => !(i.x && d.startsWith(i.x + "@"))));
      if (i.x) out.add(`${i.x}@${k + 1}`);
      for (const t of succ(k)) for (const d of out) if (!IN[t].has(d)) { IN[t].add(d); changed = true; }
    });
  }
  return [...IN[target - 1]].sort();
}
{
  const A = L["c06-build2"].A;
  const rd = reachingAt(A, 4).filter((d) => d.startsWith("a@"));
  fact("c06-build2", JSON.stringify(rd) === JSON.stringify(["a@1", "a@3"]), `definitions of a reaching (4): ${rd}`);
  const bad = [A[0], A[1], A[2], finalText("c06-build2", "rdbad"), A[4]];
  fact("c06-build2", runTac(A, { c: 0 }).ret === 3 && runTac(bad, { c: 0 }).ret === 2 && runTac(A, { c: 1 }).ret === 2, "join: c = 0 gives 3, the bad carry gives 2");
  fact("c13-build2", runTac(A, { c: 0 }).ret === 3 && runTac(bad, { c: 0 }).ret === 2, "differential testing example 3 vs 2");
}

// ---------- DAG (C7) ----------
// value numbering over a basic block: leaves by name, operator nodes by (op, children)
function dagOfBlock(lines) {
  const { prog } = parseTac(lines);
  const nodes = [];
  const key = new Map();
  const cur = {};
  const node = (k, n) => { if (!key.has(k)) { key.set(k, nodes.length); nodes.push(n); } return key.get(k); };
  const leaf = (a) => (cur[a] !== undefined ? cur[a] : node(`leaf:${a}`, { leaf: a }));
  const labelsOf = {};
  for (const i of prog) {
    let id;
    if (i.op === "neg") id = node(`minus:${leaf(i.a)}`, { op: "minus" });
    else if (i.op === "bin") id = node(`${i.o}:${leaf(i.a)}:${leaf(i.b)}`, { op: i.o });
    else if (i.op === "copy") id = leaf(i.a);
    else continue;
    cur[i.x] = id;
    (labelsOf[id] ||= []).push(i.x);
  }
  return { nodes, labelsOf };
}
function treeSize(lines) {
  // nodes of the plain tree of the expression computed by the last assignment
  const { prog } = parseTac(lines);
  const def = {};
  for (const i of prog) def[i.x] = i;
  const size = (a) => {
    const i = def[a];
    if (!i || !/^t\d+$/.test(a)) return 1;
    if (i.op === "neg") return 1 + size(i.a);
    if (i.op === "bin") return 1 + size(i.a) + size(i.b);
    return size(i.a);
  };
  return size(prog[prog.length - 1].a);
}
{
  const A = L["c07-build1"].A;
  const d = dagOfBlock(A);
  fact("c07-build2", d.nodes.length === 5, `DAG has ${d.nodes.length} nodes`);
  fact("c07-build1", treeSize(A) === 9, `tree has ${treeSize(A)} nodes`);
  const shared = Object.values(d.labelsOf).map((l) => l.join(", "));
  fact("c07-build2", shared.includes("t1, t3") && shared.includes("t2, t4"), `shared labels ${shared}`);
  fact("c07-build2", finalText("c07-build2", "lmi1") === "t1, t3" && finalText("c07-build2", "ltm1") === "t2, t4", "merged node labels on the stage");
  const chipsLeft = [...finalStates["c07-build2"].values()].filter((e) => e.type === "chip" && e.visible).length;
  fact("c07-build2", chipsLeft === 5, `${chipsLeft} nodes visible after merging`);
  const chipsBuilt = [...finalStates["c07-build1"].values()].filter((e) => e.type === "chip" && e.visible).length;
  fact("c07-build1", chipsBuilt === 9, `${chipsBuilt} nodes drawn from the tree code`);
  fact("c07-build3", linesEq(L["c07-build3"].B, ["t1 = minus c", "t2 = b * t1", "t5 = t2 + t2", "a = t5"]), "the DAG code of Lecture 19 p. 7");
  // name-scene DAG matches
  fact("c07-name", finalText("c07-name", "gmil") === "t1, t3" && finalText("c07-name", "gtml") === "t2, t4", "name-scene DAG labels");
  const W = L["c07-watch"].A;
  const bad = [W[0], W[1], finalText("c07-watch", "cxbad"), W[3]];
  fact("c07-watch", differs(W, bad, envsFor(W)), "t3 = t1 is wrong after i changes");
  fact("c07-watch", dagOfBlock(W).labelsOf && !Object.values(dagOfBlock(W).labelsOf).some((l) => l.includes("t1") && l.includes("t3")), "DAG does not share 4 * i across the change");
}
// expression DAG counts (check + Contest 2)
function exprDag(src) {
  const toks = src.match(/[a-z]+|[-+*/()]/g);
  let p = 0;
  const nodes = new Map();
  let treeN = 0;
  const mk = (k) => { treeN++; if (!nodes.has(k)) nodes.set(k, nodes.size); return nodes.get(k); };
  const prim = () => { const t = toks[p++]; if (t === "(") { const v = add(); p++; return v; } return mk(`leaf:${t}`); };
  const mul = () => { let a = prim(); while (toks[p] === "*" || toks[p] === "/") { const o = toks[p++]; const b = prim(); a = mk(`${o}:${a}:${b}`); } return a; };
  const add = () => { let a = mul(); while (toks[p] === "+" || toks[p] === "-") { const o = toks[p++]; const b = mul(); a = mk(`${o}:${a}:${b}`); } return a; };
  add();
  return { dag: nodes.size, tree: treeN };
}
fact("c07-check", exprDag("(a + b) * (a + b)").dag === 4 && exprDag("(a + b) * (a + b)").tree === 7 && sceneById["c07-check"].check.options[sceneById["c07-check"].check.answer] === "4", "DAG of (a+b)*(a+b) has 4 nodes, tree 7");
fact("c07-exam", exprDag("(a + b) * (a + b) - (a + b)").dag === 5, "Contest 2 Set A: 5 nodes");
fact("c07-exam", exprDag("(p - q) * (p - q) + (p - q) / r").dag === 7, "Contest 2 Set B: 7 nodes");

// ---------- loops (C8) ----------
{
  const A = L["c08-build1"].A, B = L["c08-build2"].B;
  fact("c08-build1", JSON.stringify(leaders(A)) === "[1,3,4,10]", "same LOOP as the flow graph");
  fact("c08-build1", linesEq(A, L["c02-build1"].A), "c08 uses the C2 listing");
  fact("c08-build2", sameRun(A, B, envsFor(A)), "motion + induction variable keep s");
  fact("c08-build2", !B.some((t) => /4 \* i/.test(t)), "the multiply is gone");
  // t1 = 4 i at the top of each trip: 0 4 8 12
  fact("c08-build2", [0, 1, 2, 3].map((i) => 4 * i).join() === "0,4,8,12" && /t1:\s+0\s+4\s+8\s+12/.test(finalText("c08-build2", "mbt")), "t1 values 0 4 8 12");
  // the watch-out: moving t1 = 4 * i before the loop changes s
  const moved = [A[0], A[1], "(5) t1 = 4 * i", A[2], A[3], A[5], A[6], A[7], A[8], A[9]];
  fact("c08-watch", differs(A, moved, envsFor(A)), "moving t1 = 4 * i out of the loop changes s");
  // y and z are not assigned inside the loop (3)..(9)
  const { prog } = parseTac(A);
  fact("c08-build1", !prog.slice(2, 9).some((i) => i.x === "y" || i.x === "z") && prog.slice(2, 9).filter((i) => i.x === "x").length === 1, "y, z unchanged in the loop; x set once");
}

// ---------- peephole machine (C9) ----------
function runAsm(lines, init) {
  const prog = [], labels = {};
  for (const raw of lines) {
    let t = stripNum(raw).trim();
    const lm = /^([A-Za-z]\w*):\s*(.*)$/.exec(t);
    if (lm) { labels[lm[1]] = prog.length; t = lm[2]; }
    prog.push(t.split(/[\s,]+/).filter(Boolean));
  }
  const reg = { R0: init.R0, R1: init.R1, R2: init.R2, R3: init.R3 }, mem = { a: init.a };
  const v = (x) => (x.startsWith("#") ? Number(x.slice(1)) : /^-?\d+$/.test(x) ? Number(x) : reg[x]);
  let pc = 0;
  for (let steps = 0; steps < 1000; steps++) {
    if (pc >= prog.length) break;
    const [op, x, y, z] = prog[pc];
    if (op === "goto" || op === "J") { if (!(x in labels)) break; pc = labels[x]; continue; }
    if (op === "LD") reg[x] = mem[y];
    else if (op === "ST") mem[x] = reg[y];
    else if (op === "ADD") reg[x] = reg[y] + v(z);
    else if (op === "MUL") reg[x] = reg[y] * v(z);
    else if (op === "SLL") reg[x] = reg[y] << v(z);
    else throw new Error(`unknown op ${op}`);
    pc++;
  }
  return JSON.stringify({ reg, mem });
}
const asmInits = Array.from({ length: 30 }, () => ({ R0: rnd(-9, 9), R1: rnd(-9, 9), R2: rnd(-9, 9), R3: rnd(-9, 9), a: rnd(-9, 9) }));
const asmSame = (A, B) => asmInits.every((i) => runAsm(A, i) === runAsm(B, i));
{
  const A = startRows("c09-build1", "pa"), B1 = endRows("c09-build1", "pa");
  const B2a = startRows("c09-build2", "pb"), B2 = endRows("c09-build2", "pb");
  fact("c09-build1", asmSame(A, B1), "first three fixes keep registers and memory");
  fact("c09-build2", linesEq(B1, B2a), "c09-build2 starts where c09-build1 ended");
  fact("c09-build2", asmSame(A, B2) && B2.length === 3, `Notebook Q3 result equivalent (${B2.length} lines incl. L1)`);
  fact("c09-build2", asmSame(A, B2.slice(0, 2)), "LD R0, a and goto L2 alone are equivalent (L1 deletable)");
  const q2 = [1, 2, 3, 4, 5].map((k) => finalText("c09-check", `k${k}`));
  const q2after = ["ST a, R1", "SLL R2, R1, 2", "L2: ADD R3, R2, R1"];
  fact("c09-check", asmSame(q2, q2after) && String(q2after.length) === sceneById["c09-check"].check.answer, "Practice Q2 leaves 3 equivalent instructions");
  fact("c09-check", !asmSame(q2, ["ST a, R1", "L2: ADD R3, R2, R1"]), "the SLL cannot be dropped");
  // the label watch-out: entering at L4 with another R0 needs the load
  const wl = ["ST a, R0", "goto L4", "L4: LD R0, a"];
  fact("c09-watch", runAsm(["goto L4", "ST a, R0", "L4: LD R0, a"], { R0: 1, a: 7 }) !== runAsm(["goto L4", "ST a, R0", "L4: ADD R0, R0, #0"], { R0: 1, a: 7 }), "a jump into L4 needs the load");
  void wl;
}

// ---------- C10 check ----------
{
  const q1 = range8().map((k) => finalText("c10-check", `kq${k}`));
  fact("c10-check", runTac(q1, {}).ret === 60 && sceneById["c10-check"].check.answer === "60", `Practice Q1 returns ${runTac(q1, {}).ret}`);
  const r = reachable(q1.map((t) => t.replace("if s goto", "if 0 goto")));
  fact("c10-check", !r.has(7), "after s = 0, L is unreachable");
}
function range8() { return [0, 1, 2, 3, 4, 5, 6, 7]; }

// ---------- growth table, route (C11) ----------
{
  const t = tables.growth;
  const fmtN = (x) => x.toLocaleString("en-US");
  for (const r of t.rows) {
    const n = Number(r.head);
    fact("c11-why", r.cells[0] === fmtN(n * n), `n² at ${n}`);
    const p = 2n ** BigInt(n);
    if (n <= 30) fact("c11-why", r.cells[1] === p.toLocaleString("en-US"), `2ⁿ at ${n}`);
    else {
      const m = /≈ ([\d.]+) × 10([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/.exec(r.cells[1]);
      const sup = "⁰¹²³⁴⁵⁶⁷⁸⁹";
      const e = m ? Number([...m[2]].map((c) => sup.indexOf(c)).join("")) : NaN;
      const approx = m ? Number(m[1]) * 10 ** e : NaN;
      fact("c11-why", m && Math.abs(approx - Number(p)) / Number(p) < 0.05, `2ⁿ at ${n} ≈ ${r.cells[1]}`);
    }
  }
  shows("c11-why", "1,024");
  const edges = [];
  for (const rv of sceneById["c11-build2"].reveals) for (const m of rv.moves || []) if (m.do === "arrow") edges.push([m.from, m.to]);
  const has = (a, b) => edges.some(([x, y]) => x === a && y === b);
  const route = ["gs", "ga", "gb", "gc", "gt"];
  fact("c11-build2", route.every((x, i) => i === 0 || has(route[i - 1], x)) && new Set(route).size === 5, "route s a b c t uses real roads and visits each place once");
  fact("c11-build2", finalText("c11-build2", "gcert") === "s a b c t", "certificate shown");
  // count Hamiltonian s→t paths by brute force (the search the text describes)
  const nodesG = ["gs", "ga", "gb", "gc", "gt"];
  let hp = 0;
  const perm = (path, rest) => { if (!rest.length) { if (path.at(-1) === "gt" && path.every((x, i) => i === 0 || has(path[i - 1], x))) hp++; return; } for (const r of rest) perm([...path, r], rest.filter((x) => x !== r)); };
  perm(["gs"], nodesG.slice(1));
  fact("c11-build2", hp >= 1, `${hp} Hamiltonian route(s) from s to t`);
}

// ---------- check answers that are definitions (no computation): option sanity ----------
fact("c08-check", sceneById["c08-check"].check.options[sceneById["c08-check"].check.answer].startsWith("strength reduction"), "Notebook §5.14 Q5 answer");
fact("c11-check", sceneById["c11-check"].check.options[sceneById["c11-check"].check.answer] === "NP", "Sudoku is in NP");
fact("c12-check", /undecidable/.test(sceneById["c12-check"].check.options[sceneById["c12-check"].check.answer]), "Notebook §5.14 Q4 answer");
fact("c13-check", sceneById["c13-check"].check.options[sceneById["c13-check"].check.answer] === "a regression test", "regression test catches a returning bug");

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "optimization": /\boptimi[sz](?:e|es|ed|ing|er|ers|ation|ations)\b/i,
  "machine-independent optimization": /\bmachine-independent\b/i,
  "leader": /\bleaders?\b/i,
  "basic block": /\bbasic blocks?\b/i,
  "flow graph": /\bflow graphs?\b/i,
  "loop": /\bloops?\b/i,
  "local optimization": /\blocal optimi[sz]ations?\b/i,
  "global optimization": /\bglobal optimi[sz]ations?\b/i,
  "constant folding": /\bconstant folding\b/i,
  "algebraic simplification": /\balgebraic simplification\b/i,
  "strength reduction": /\bstrength reduction\b/i,
  "constant propagation": /\bconstant propagation\b/i,
  "copy propagation": /\bcopy propagation\b/i,
  "dead code": /\bdead(?:[- ]code)?\b/i,
  "unreachable code": /\bunreachable\b/i,
  "useless assignment": /\buseless assignments?\b/i,
  "dead-code elimination": /\bdead-code elimination\b|\bDCE\b/,
  "data-flow analysis": /\bdata-?flow\b/i,
  "live variable": /\blive(?:ness)?\b|\blive variables?\b/i,
  "reaching definition": /\breaching definitions?\b/i,
  "common subexpression": /\bcommon subexpressions?\b/i,
  "common subexpression elimination": /\bcommon subexpression elimination\b|\bCSE\b/,
  "DAG": /\bDAGs?\b/,
  "loop-invariant code motion": /\bloop-invariant\b|\bcode motion\b/i,
  "induction variable": /\binduction variables?\b/i,
  "peephole optimization": /\bpeephole\b/i,
  "redundant instruction elimination": /\bredundant instruction/i,
  "machine idiom": /\bmachine idioms?\b/i,
  "phase ordering": /\bphase ordering\b/i,
  "fixed point": /\bfixed point\b/i,
  "polynomial time": /\bpolynomial\b/i,
  "P": /(?<![\w-])P(?![\w-])/,
  "NP": /(?<![\w-])NP\b/,
  "certificate": /\bcertificates?\b/i,
  "NP-hard": /\bNP-hard\b/,
  "NP-complete": /\bNP-complete\b/,
  "intractable": /\bintractable\b/i,
  "heuristic": /\bheuristics?\b/i,
  "sound but incomplete": /\bsound but incomplete\b/i,
  "unit test": /\bunit tests?\b/i,
  "regression test": /\bregressions?\b/i,
  "differential testing": /\bdifferential\b/i,
  "fuzzing": /\bfuzz(?:ing|er|ers|ed)?\b/i,
};
for (const k of Object.keys(walk.glossary)) if (!TERMS[k]) err("glossary", `no lint pattern for "${k}"`);
for (const k of Object.keys(TERMS)) if (!walk.glossary[k]) err("glossary", `term "${k}" missing from glossary`);

const MARK_RE = /\*\*(.+?)\*\*|==(.+?)==|\+\+(.+?)\+\+|!!(.+?)!!|\[\[(.+?)\]\]/g;
const plain = (t) => t.replace(/\*\*|==|\+\+|!!|\[\[|\]\]|`/g, "");
const words = (t) => plain(t).split(/\s+/).filter((w) => /[\p{L}\p{N}ε∅Σ]/u.test(w)).length;

const namedAt = {};
const order = Object.fromEntries(scenes.map((s, i) => [s.id, i]));
scenes.forEach((s) => {
  s.reveals.forEach((r, ri) => {
    for (const m of r.text.matchAll(/\*\*(.+?)\*\*/g)) {
      const bt = m[1].toLowerCase();
      const term = Object.keys(TERMS).find((k) => [k, k + "s", k + "es"].map((x) => x.toLowerCase()).includes(bt));
      if (!term) { err(s.id, `bold "${m[1]}" is not a glossary term (bold is for new terms only)`); continue; }
      if (s.kind !== "name") err(s.id, `term "${term}" is bolded outside a Name-it scene`);
      if (namedAt[term]) err(s.id, `term "${term}" bolded again (first at ${namedAt[term].scene})`);
      else namedAt[term] = { scene: s.id, reveal: ri, index: m.index };
    }
  });
});
for (const term of Object.keys(TERMS)) if (!namedAt[term]) err("glossary", `term "${term}" is never named (bolded) in a Name-it scene`);

const visibleStageText = (s) => (s.stage.items || []).filter((e) => !e.hidden).map((e) => e.text).join("\n");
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
      if (g.test(visibleStageText(s))) err(s.id, `initial stage shows "${term}" before it is named`);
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
  if (s.check) {
    const ans = s.check.options ? plain(s.check.options[s.check.answer]).trim() : s.check.answer;
    for (const m of marks) {
      const inner = plain(m.slice(1).find((x) => x !== undefined));
      if (inner.includes(ans)) err(s.id, `highlight "${inner}" contains the check answer`);
    }
    for (const e of s.stage.items || []) if (e.tone === "look" && e.text.includes(ans)) err(s.id, `stage highlights the answer (${e.id})`);
  }
  for (const r of s.reveals) {
    for (const sent of plain(r.text).split(/(?<=[.!?])\s+/)) {
      const k = sent.split(/\s+/).filter(Boolean).length;
      if (k > 25) warn(s.id, `long sentence (${k} words): "${sent.slice(0, 60)}…"`);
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
  if (hing === 0) warn(c.id, "no Hinglish cue");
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
console.log(`(b) facts recomputed: ${counts.b} (${LISTINGS.length} listings run before/after on 40 inputs each)`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
