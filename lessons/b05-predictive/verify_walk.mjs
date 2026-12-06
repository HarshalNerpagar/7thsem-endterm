// Verifies lessons/b05-predictive/walk.json (walkthrough v2), modelled on block 01's verifier.
//   node lessons/b05-predictive/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7, ids, move references, layout overlap after every reveal;
// (b) recomputes every fact with assets/grammar-engine.js plus a small panic-mode driver and a
//     backtracking parser: FIRST/FOLLOW chips, every table cell, every trace row, the live stack and
//     input, set and M[A, a] claims written in the text, and every check answer;
// (c) lints the text rules of spec §3–§4.
// Exit code 1 if any error. Warnings do not fail.
//
// Layout convention: stage box 1000 x 600, (x, y) is the element's CENTRE.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const walk = JSON.parse(readFileSync(join(here, "walk.json"), "utf8"));

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const counts = { a: 0, b: 0, c: 0 };

const scenes = walk.concepts.flatMap((c) => c.scenes.map((s) => ({ ...s, concept: c })));
const sceneById = Object.fromEntries(scenes.map((s) => [s.id, s]));

// =====================================================================
// (a) SCHEMA AND LAYOUT
// =====================================================================
const KINDS = ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"];
const EL_TYPES = ["text", "code", "chip", "box", "slot", "label", "char"];
const TONES = ["ink", "look", "reason", "trap", "exam", "muted"];
const MOVES = ["appear", "dim", "undim", "mark", "unmark", "hide", "group", "fly", "trace", "arrow", "set"];
const ID_RE = /^[A-Za-z0-9_.:-]+$/;

if (walk.version !== 2) err("walk", "version must be 2");
if (typeof walk.title !== "string" || !walk.title) err("walk", "title missing");
if (!walk.glossary || typeof walk.glossary !== "object") err("walk", "glossary missing");
for (const [k, v] of Object.entries(walk.glossary || {})) if (typeof v !== "string" || !v) err("glossary", `"${k}" has no definition`);

const seen = new Set();
const uniq = (id, where) => {
  if (seen.has(id)) err(where, `duplicate id "${id}"`);
  seen.add(id);
};
for (const c of walk.concepts) {
  uniq(c.id, "concept");
  for (const f of ["id", "title", "examLine"]) if (typeof c[f] !== "string" || !c[f]) err(c.id, `concept.${f} missing`);
  if (!Array.isArray(c.scenes) || !c.scenes.length) err(c.id, "no scenes");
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
const rect = (el) => {
  const [w, h] = sizeOf(el);
  return { x0: el.x - w / 2, x1: el.x + w / 2, y0: el.y - h / 2, y1: el.y + h / 2 };
};
const GAP = 2;
const overlaps = (a, b) => !(a.x1 + GAP <= b.x0 || b.x1 + GAP <= a.x0 || a.y1 + GAP <= b.y0 || b.y1 + GAP <= a.y0);

// Simulate every scene, reveal by reveal. Keeps the start and final state of each scene.
const startStates = {}, finalStates = {};
for (const s of scenes) {
  const w = s.id;
  if (!ID_RE.test(s.id)) err(w, "scene id has characters the schema rejects");
  if (!KINDS.includes(s.kind)) err(w, `bad kind ${s.kind}`);
  if (typeof s.title !== "string" || !s.title) err(w, "title missing");
  if (!Array.isArray(s.reveals) || s.reveals.length < 1 || s.reveals.length > 6) err(w, `reveals must be 1–6 (has ${s.reveals?.length})`);
  if ((s.kind === "check") !== !!s.check) err(w, "check field must be present exactly when kind is check");
  if ((s.kind === "try") !== !!s.widget) err(w, "widget field must be present exactly when kind is try");
  if (s.legacyStep !== undefined && !(Number.isInteger(s.legacyStep) && s.legacyStep >= 1 && s.legacyStep <= 50)) err(w, "legacyStep must be an old step 1–50");
  if (s.legacyStep === undefined) warn(w, "no legacyStep");
  if (s.check) {
    const k = s.check;
    if (!k.prompt || !k.why) err(w, "check needs prompt and why");
    if (k.options) {
      if (!(Number.isInteger(k.answer) && k.answer >= 0 && k.answer < k.options.length)) err(w, "check answer index out of range");
      for (const key of Object.keys(k.wrong || {})) {
        if (!(Number(key) >= 0 && Number(key) < k.options.length) || Number(key) === k.answer) err(w, `wrong["${key}"] is not a wrong option`);
      }
    } else if (typeof k.answer !== "string") err(w, "typed check needs a string answer");
  }
  if (s.widget) {
    const g = s.widget;
    const ok = { grammar: () => g.ref && ["ff", "ll1"].includes(g.tab) && walk.data?.grammars?.[g.ref] };
    if (!ok[g.kind] || !ok[g.kind]()) err(w, `bad widget ${JSON.stringify(g)}`);
  }
  const stage = s.stage;
  if (!stage || stage.kind !== "elements") { err(w, "this block uses elements stages only"); continue; }
  const els = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!ID_RE.test(el.id)) err(w, `element id ${el.id} has characters the schema rejects`);
    if (!EL_TYPES.includes(el.type)) err(w, `${el.id}: bad type ${el.type}`);
    if (el.tone && !TONES.includes(el.tone)) err(w, `${el.id}: bad tone ${el.tone}`);
    if (typeof el.text !== "string") err(w, `${el.id}: text must be a string`);
    if (typeof el.x !== "number" || typeof el.y !== "number") err(w, `${el.id}: x, y must be numbers`);
    els.set(el.id, { ...el, visible: !el.hidden, dimmed: false, marked: false });
  }
  startStates[w] = new Map([...els].map(([k, v]) => [k, { ...v }]));
  const filled = new Set();
  const need = (id, ctx) => { if (!els.has(id)) err(w, `${ctx} references missing element "${id}"`); return els.get(id); };
  const checkState = (label) => {
    const vis = [...els.values()].filter((e) => e.visible && !(e.type === "slot" && filled.has(e.id)));
    for (const e of vis) {
      const r = rect(e);
      if (r.x0 < 0 || r.x1 > 1000 || r.y0 < 0 || r.y1 > 600) err(w, `${label}: ${e.id} leaves the 1000x600 stage (${r.x0.toFixed(0)},${r.y0.toFixed(0)})–(${r.x1.toFixed(0)},${r.y1.toFixed(0)})`);
      const [wd, , needW] = sizeOf(e);
      if (needW > wd) err(w, `${label}: text of ${e.id} ("${e.text}") is wider than its w=${wd}`);
    }
    for (let i = 0; i < vis.length; i++)
      for (let j = i + 1; j < vis.length; j++)
        if (overlaps(rect(vis[i]), rect(vis[j]))) err(w, `${label}: ${vis[i].id} overlaps ${vis[j].id}`);
  };
  checkState("start");
  (s.reveals || []).forEach((rv, ri) => {
    if (typeof rv.text !== "string" || !rv.text) err(w, `reveal ${ri + 1} has no text`);
    for (const m of rv.moves || []) {
      const ctx = `reveal ${ri + 1} ${m.do}`;
      if (!MOVES.includes(m.do)) { err(w, `${ctx}: unknown move`); continue; }
      if (["appear", "dim", "undim", "mark", "unmark", "hide"].includes(m.do)) {
        for (const id of m.ids || []) {
          const e = need(id, ctx);
          if (!e) continue;
          if (m.do === "appear") { e.visible = true; e.dimmed = false; }
          if (m.do === "hide") e.visible = false;
          if (m.do === "dim") e.dimmed = true;
          if (m.do === "undim") e.dimmed = false;
          if (m.do === "mark") e.marked = true;
          if (m.do === "unmark") e.marked = false;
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
        for (const id of m.path) { const e = need(id, ctx); if (e && !e.visible) err(w, `${ctx}: trace lights hidden element ${id}`); }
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
globalThis.window = globalThis;
(0, eval)(readFileSync(join(root, "assets/grammar-engine.js"), "utf8"));
const GE = globalThis.GrammarEngine;
const G = {
  tiny: "S -> a B a\nB -> b B | ε",
  expr: "E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id",
  sab: "S -> A B\nA -> a A | ε\nB -> b B | c",
  dangle: "S -> i C t S E | a\nE -> e S | ε\nC -> b",
  remid: "S -> M | O\nM -> i M e M | u\nO -> i T\nT -> M e O | S",
  conf: "S -> A c | d\nA -> d | ε",
  paren: "S -> ( L ) | a\nL -> S L'\nL' -> , S L' | ε",
  panic: "S -> A b S | e | ε\nA -> a | c A d",
  x1: "X -> y X | z",
  x2: "X -> Y Z w\nY -> y | ε\nZ -> z | ε",
  leftrec: "E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id",
};
const AN = Object.fromEntries(Object.entries(G).map(([k, v]) => [k, GE.analyse(v)]));
const fact = (where, ok, msg) => { counts.b++; if (!ok) err(where, `FACT: ${msg}`); };
const pr = (s) => s.replace(/'/g, "′");
const unpr = (s) => s.replace(/′/g, "'");
const rhsStr = (rhs) => (rhs.length ? rhs.map(pr).join("") : "ε");
const ruleC = (p) => `${pr(p.lhs)}→${rhsStr(p.rhs)}`;
const ruleS = (p) => `${pr(p.lhs)} → ${rhsStr(p.rhs)}`;
const SYM_BACK = { plus: "+", star: "*", lp: "(", rp: ")", end: "$", comma: ",", eps: "ε" };
const symBack = (id) => SYM_BACK[id] ?? id.replace(/p$/, "'");
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const fmtSet = (xs) => `{${[...xs].join(", ")}}`;
const finalText = (sid, id) => finalStates[sid]?.get(id)?.text;
const allText = (s) => {
  const parts = [s.title, ...(s.reveals || []).flatMap((r) => [r.text, r.hinglish || ""])];
  if (s.stage?.items) parts.push(...s.stage.items.map((e) => e.text));
  for (const r of s.reveals || []) for (const m of r.moves || []) if (m.do === "set") parts.push(m.text);
  if (s.check) parts.push(s.check.prompt, ...(s.check.options || []), s.check.why, ...Object.values(s.check.wrong || {}));
  return parts.join("\n");
};
const shows = (sid, str) => fact(sid, allText(sceneById[sid]).includes(str), `scene does not show "${str}"`);

// The instructor's own results (Lecture 10 pp. 13, 17, 19) and Re-Mid Set B's printed FOLLOW sets.
{
  const e = AN.expr.ff, S = (x) => [...x];
  const her = {
    first: { E: ["(", "id"], "E'": ["+", "ε"], T: ["(", "id"], "T'": ["*", "ε"], F: ["(", "id"] },
    follow: { E: ["$", ")"], "E'": ["$", ")"], T: ["+", ")", "$"], "T'": ["+", ")", "$"], F: ["+", "*", ")", "$"] },
  };
  for (const k of ["first", "follow"]) for (const [A, v] of Object.entries(her[k])) fact("anchor", sameSet(S(e[k][A]), v), `${k}(${A}) should be her ${fmtSet(v)}`);
  fact("anchor", AN.expr.ll.conflicts.length === 0, "the expression grammar is LL(1)");
  const remid = { S: ["$"], M: ["e", "$"], O: ["$"], T: ["$"] };
  for (const [A, v] of Object.entries(remid)) fact("anchor", sameSet(S(AN.remid.ff.follow[A]), v), `Re-Mid FOLLOW(${A}) should be ${fmtSet(v)}`);
  fact("anchor", JSON.stringify(AN.dangle.ll.conflicts) === JSON.stringify([{ row: "E", col: "e" }]), "dangling else conflicts only at M[E, e]");
  fact("anchor", AN.remid.ll.conflicts.some((c) => c.row === "S" && c.col === "i"), "Re-Mid grammar conflicts at M[S, i]");
  fact("anchor", AN.leftrec.ll.conflicts.length > 0, "the left-recursive grammar is not LL(1)");
  // the widget grammars are the ones the scenes talk about
  fact("data", walk.data?.grammars?.expr === G.expr && walk.data?.grammars?.dangle === G.dangle, "widget grammars");
}

// --- FIRST/FOLLOW rows: chips, slots, labels -------------------------
for (const s of scenes) {
  const els = finalStates[s.id];
  if (!els) continue;
  const rows = {};
  for (const [id, e] of els) {
    const m = /^(s|c|p)\.(first|follow)\.(\w+)\.(\w+)\.(\d+)$/.exec(id);
    if (!m) continue;
    const [, t, kind, g, A, k] = m;
    const key = `${kind}.${g}.${A}`;
    rows[key] ??= { kind, g, A: symBack(A), slots: new Set(), chips: {} };
    if (t === "s") rows[key].slots.add(+k);
    else if (e.visible) {
      if (t === "c") {
        const sl = els.get(`s.${kind}.${g}.${A}.${k}`);
        fact(s.id, sl && sl.x === e.x && sl.y === e.y, `chip ${id} did not land in its slot`);
      }
      rows[key].chips[k] = e.text;
    }
    if (t === "p") rows[key].slots.add(+k);
  }
  for (const [key, r] of Object.entries(rows)) {
    const want = [...AN[r.g].ff[r.kind][r.A]];
    fact(s.id, r.slots.size === want.length && [...r.slots].every((k) => k < want.length), `${key}: ${r.slots.size} places for a set of ${want.length}`);
    const got = Object.values(r.chips);
    fact(s.id, got.every((x) => want.includes(x)), `${key}: ${got} not all in ${r.kind.toUpperCase()}(${r.A}) = ${fmtSet(want)}`);
    fact(s.id, new Set(got).size === got.length, `${key}: duplicate member`);
    if (got.length === want.length) fact(s.id, sameSet(got, want), `${key}: complete row ${fmtSet(got)} ≠ ${fmtSet(want)}`);
    const lbl = finalText(s.id, `n.${key}`);
    if (lbl && /^(FIRST|FOLLOW)\(/.test(lbl)) fact(s.id, lbl === `${r.kind.toUpperCase()}(${pr(r.A)})`, `row label ${lbl} for ${key}`);
  }
}
// scenes where every row must be complete at the end
for (const [sid, keys] of Object.entries({
  "c04-build2": ["E", "E'", "T", "T'", "F"].map((A) => `first.expr.${A}`),
  "c05-build": ["S", "A", "B"].map((A) => `first.sab.${A}`),
  "c07-build": ["E", "E'", "T", "T'", "F"].map((A) => `follow.expr.${A}`),
})) {
  for (const key of keys) {
    const [kind, g, A] = key.split(".");
    const want = [...AN[g].ff[kind][A]];
    const got = want.map((_, k) => {
      const base = `${kind}.${g}.${A.replace(/'/g, "p")}.${k}`;
      const e = finalStates[sid].get(`c.${base}`) ?? finalStates[sid].get(`p.${base}`);
      return e?.visible ? e.text : undefined;
    });
    fact(sid, sameSet(got, want), `${key} should end complete as ${fmtSet(want)}, got ${got}`);
  }
}
// FOLLOW after rules 1 and 2 only (c06-build): exactly E {$, )}, T {+}, F {*}
{
  const got = {};
  for (const [id, e] of finalStates["c06-build"]) {
    const m = /^c\.follow\.expr\.(\w+)\.\d+$/.exec(id);
    if (m && e.visible) (got[symBack(m[1])] ??= []).push(e.text);
  }
  // rule 1 and rule 2 by hand: $ for the start; FIRST of what follows, without ε
  const g = AN.expr.g, ff = AN.expr.ff;
  const r12 = Object.fromEntries(g.nonterminals.map((A) => [A, new Set(A === g.start ? ["$"] : [])]));
  for (const p of g.prods) p.rhs.forEach((B, i) => { if (g.isNT(B)) for (const x of ff.firstOfSeq(p.rhs.slice(i + 1))) if (x !== "ε") r12[B].add(x); });
  for (const A of g.nonterminals) fact("c06-build", sameSet(got[A] || [], [...r12[A]]), `rules 1–2 give ${A} ${fmtSet(r12[A])}, scene shows ${got[A] || []}`);
}

// --- tables ------------------------------------------------------------
const cellText = (g, A, c) => (AN[g].ll.table[A][c] || []).map((i) => ruleC(AN[g].g.prods[i])).join(", ");
const COMPLETE = { "c08-build1": "tiny", "c08-build3": "expr", "c08-name": "expr", "c09-build": "dangle", "c09-name": "dangle", "c13-build4": "paren" };
for (const s of scenes) {
  const els = finalStates[s.id];
  if (!els) continue;
  const heads = {};
  for (const [id, e] of els) {
    const m = /^m\.(\w+)\.(\w+)\.(\w+)$/.exec(id);
    if (m) {
      const [, g, A, c] = m;
      const want = cellText(g, symBack(A), symBack(c));
      if (e.text) fact(s.id, e.text === want, `M[${symBack(A)}, ${symBack(c)}] shows "${e.text}", engine says "${want}"`);
      if (COMPLETE[s.id] === g) fact(s.id, e.text === want, `complete table: M[${symBack(A)}, ${symBack(c)}] should be "${want}"`);
    }
    const h = /^h\.(\w+)\.(\w+)$/.exec(id);
    if (h) (heads[h[1]] ??= []).push([e.x, e.text]);
  }
  for (const [g, hs] of Object.entries(heads)) {
    const cols = hs.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    fact(s.id, sameSet(cols, [...AN[g].g.terminals, "$"]), `${g} columns ${cols} should be its terminals plus $`);
    if (g === "expr") fact(s.id, cols.join(" ") === "id + * ( ) $", "her column order id + * ( ) $ (Lecture 10 p. 13)");
  }
}
{
  const filled = Object.values(AN.expr.ll.table).reduce((a, r) => a + Object.keys(r).length, 0);
  fact("c08-build3", filled === 13, `the expression table has ${filled} filled cells`);
  shows("c08-build3", "thirteen filled cells");
  shows("c13-build1", "13 filled cells");
  fact("c09-build", finalStates["c09-build"].get("m.dangle.E.e").marked, "the conflict cell M[E, e] stays ringed");
}

// --- traces --------------------------------------------------------------
const TR = {
  abba: ["tiny", "a b b a"], idid: ["expr", "id + id"], idid2: ["expr", "id + id * id"], bad: ["expr", "id + * id"],
  paren: ["paren", "( a , a )"], aab: ["panic", "a a b", true], ceadb: ["panic", "c e a d b", true],
};
// Independent panic-mode driver (Lecture 11 p. 5).
function panic(an, input) {
  const { g, ll, ff } = an;
  const toks = [...input.split(" "), "$"];
  const st = ["$", g.start];
  let i = 0;
  const out = [];
  for (let guard = 0; guard < 100; guard++) {
    const X = st[st.length - 1], a = toks[i];
    const row = { stack: [...st], input: toks.slice(i) };
    if (X === "$" && a === "$") { out.push({ ...row, out: "accept" }); break; }
    if (!g.isNT(X)) {
      if (X === a) { out.push({ ...row, out: `match ${a}` }); st.pop(); i++; }
      else { out.push({ ...row, out: `Error: missing ${X}, inserted` }); st.pop(); }
      continue;
    }
    const cell = ll.table[X][a];
    if (!cell) {
      const skip = [];
      while (toks[i] !== "$" && !ff.follow[X].has(toks[i])) skip.push(toks[i++]);
      out.push({ ...row, out: `Error: skip ${skip.join(", ")}; pop ${pr(X)}` });
      st.pop();
      continue;
    }
    const p = g.prods[cell[0]];
    out.push({ ...row, out: ruleS(p) });
    st.pop();
    st.push(...[...p.rhs].reverse());
  }
  return out;
}
function rowsOf(name) {
  const [g, input, isPanic] = TR[name];
  if (isPanic) return panic(AN[g], input);
  return GE.ll1Trace(AN[g].g, AN[g].ll, input).map((r) => {
    let out = r.action;
    if (out.startsWith("apply ")) { const [l, rr] = out.slice(6).split(" → "); out = `${pr(l)} → ${rr.split(" ").map(pr).join("")}`; }
    else if (out.startsWith("error: M[")) { const [X, a] = out.slice(9).split("]")[0].split(", "); out = `Error: M[${pr(X)}, ${a}] is empty`; }
    return { stack: r.stack.split(" "), input: r.input.split(" "), out };
  });
}
const RWS = Object.fromEntries(Object.keys(TR).map((k) => [k, rowsOf(k)]));
// her slides, Lecture 11 pp. 6–7 and Lecture 10 pp. 12, 14
const HER = {
  aab: ["$S aab$ S → AbS", "$SbA aab$ A → a", "$Sba aab$ match a", "$Sb ab$ Error: missing b, inserted", "$S ab$ S → AbS", "$SbA ab$ A → a", "$Sba ab$ match a", "$Sb b$ match b", "$S $ S → ε", "$ $ accept"],
  ceadb: ["$S ceadb$ S → AbS", "$SbA ceadb$ A → cAd", "$SbdAc ceadb$ match c", "$SbdA eadb$ Error: skip e, a; pop A", "$Sbd db$ match d", "$Sb b$ match b", "$S $ S → ε", "$ $ accept"],
  abba: ["$S abba$ S → aBa", "$aBa abba$ match a", "$aB bba$ B → bB", "$aBb bba$ match b", "$aB ba$ B → bB", "$aBb ba$ match b", "$aB a$ B → ε", "$a a$ match a", "$ $ accept"],
  idid: ["$E id+id$ E → TE′", "$E′T id+id$ T → FT′", "$E′T′F id+id$ F → id", "$E′T′id id+id$ match id", "$E′T′ +id$ T′ → ε", "$E′ +id$ E′ → +TE′", "$E′T+ +id$ match +", "$E′T id$ T → FT′", "$E′T′F id$ F → id", "$E′T′id id$ match id", "$E′T′ $ T′ → ε", "$E′ $ E′ → ε", "$ $ accept"],
};
const stackStr = (st) => "$" + st.slice(1).map(pr).join("");
const inputStr = (inp) => inp.join("");
const rowLine = (r) => `${stackStr(r.stack)} ${inputStr(r.input)} ${r.out}`;
for (const [k, lines] of Object.entries(HER)) {
  const got = RWS[k].map(rowLine);
  fact("slides", JSON.stringify(got) === JSON.stringify(lines), `${k} trace differs from her slide:\n${got.join("\n")}`);
}
fact("slides", RWS.idid2.length === 17 && RWS.paren.length === 12 && RWS.idid.length === 13, "trace lengths 13 / 17 / 12");
shows("c11-build3", "Thirteen rows"); shows("c13-build2", "seventeen rows"); shows("c14-exam", "17 rows"); shows("c13-build5", "Twelve rows");
shows("c11-why", "thirteen rows");
fact("c12-why", RWS.bad.at(-1).out === "Error: M[T, *] is empty" && RWS.bad.length === 8, "id+*id stops at M[T, *] in row 8");
shows("c12-why", "first seven rows");

for (const s of scenes) {
  const els = finalStates[s.id];
  if (!els) continue;
  let lastShown = 0, traceName = null;
  for (const [id, e] of els) {
    const m = /^r\.(\w+)\.(\d+)\.(st|in|out)$/.exec(id);
    if (!m) continue;
    const [, t, i, col] = m;
    const r = RWS[t][+i - 1];
    traceName = t;
    if (!r) { err(s.id, `row ${id} is past the end of trace ${t}`); continue; }
    const want = col === "st" ? stackStr(r.stack) : col === "in" ? inputStr(r.input) : r.out;
    fact(s.id, e.text === want, `${id} shows "${e.text}", trace says "${want}"`);
    if (e.visible) lastShown = Math.max(lastShown, +i);
  }
  // the live view: stack chips and input chips match the configuration after the last shown row
  if (traceName && els.has("sk0")) {
    const rows = RWS[traceName];
    const next = rows[Math.min(lastShown, rows.length - 1)] ?? rows.at(-1);
    const after = lastShown >= rows.length ? rows.at(-1) : next;
    const stack = [...Array(6).keys()].map((k) => els.get("sk" + k)).filter((e) => e.visible).map((e) => e.text);
    const wantStack = (lastShown >= rows.length ? [] : after.stack.map(pr));
    if (lastShown < rows.length) fact(s.id, stack.join(" ") === wantStack.join(" "), `live stack "${stack.join(" ")}" should be "${wantStack.join(" ")}" after row ${lastShown}`);
    const toks = rows[0].input;
    const consumed = [...toks.keys()].filter((k) => { const e = els.get("in" + k); return e && (e.dimmed || e.tone === "muted"); }).length;
    const wantConsumed = toks.length - after.input.length;
    fact(s.id, consumed === wantConsumed, `${consumed} input tokens greyed, ${wantConsumed} consumed after row ${lastShown}`);
    fact(s.id, toks.every((t, k) => els.get("in" + k)?.text === t), "input chips spell the input");
    // start: live stack equals the stack of the first hidden row
    const st0 = startStates[s.id];
    const firstHidden = Math.min(...[...st0.keys()].map((id) => /^r\.\w+\.(\d+)\.st$/.exec(id)).filter(Boolean).map((m) => +m[1]).filter((i) => !st0.get(`r.${traceName}.${i}.st`).visible));
    if (Number.isFinite(firstHidden)) {
      const s0 = [...Array(6).keys()].map((k) => st0.get("sk" + k)).filter((e) => e.visible).map((e) => e.text);
      fact(s.id, s0.join(" ") === rows[firstHidden - 1].stack.map(pr).join(" "), `live stack at start should be row ${firstHidden}'s`);
    }
    // the lookup line describes the last shown row
    const look = els.get("look");
    if (look?.visible) {
      const r = rows[lastShown - 1];
      const X = r.stack.at(-1), a = r.input[0];
      const want = r.out === "accept" ? "top $ and lookahead $: accept" : r.out.startsWith("match") ? `top ${a} = lookahead ${a}: match` : `M[${pr(X)}, ${a}] = ${r.out}`;
      fact(s.id, look.text === want, `lookup line "${look.text}" should be "${want}"`);
    }
  }
}

// --- set and cell claims written in the text --------------------------
const SCENE_G = (s) => ({
  "c01": "tiny", "c03": "expr", "c04": "expr", "c05": "sab", "c06": "expr", "c07": "expr", "c08": "expr", "c09": "dangle",
  "c10": "tiny", "c11": "expr", "c12": "panic", "c13": "expr", "c14": "expr",
}[s.concept.id]);
const SCENE_G_OVERRIDE = {
  "c06-why": "tiny", "c07-check": "remid", "c07-exam": "remid", "c08-build1": "tiny", "c08-check": "expr", "c09-watch": "remid", "c09-check": "conf",
  "c04-check": "x1", "c05-check": "x2", "c13-build3": "paren", "c13-build4": "paren", "c13-check": "paren", "c10-check": "expr", "c10-watch": "expr",
};
function symbolsOf(an) { return [...an.g.nonterminals.map(pr), ...an.g.terminals, "ε"].sort((a, b) => b.length - a.length); }
function tokenize(str, an) {
  const syms = symbolsOf(an), out = [];
  let rest = str.replace(/\s+/g, "");
  while (rest) {
    const s = syms.find((x) => rest.startsWith(x));
    if (!s) return null;
    if (s !== "ε") out.push(unpr(s));
    rest = rest.slice(s.length);
  }
  return out;
}
const CLAIM = /((?:(?:FIRST|FOLLOW)\((?:[^()\n]|\([^()\n]*\))+\) *= *)+)\{([^}\n]*)\}/g;
let claims = 0;
for (const s of scenes) {
  const g = SCENE_G_OVERRIDE[s.id] ?? SCENE_G(s);
  if (!g) continue;
  const an = AN[g];
  const parts = [s.title, ...(s.reveals || []).flatMap((r) => [r.text.replace(/!!.+?!!/g, "")])];
  for (const e of s.stage.items || []) if (e.tone !== "trap") parts.push(e.text);
  for (const r of s.reveals || []) for (const m of r.moves || []) if (m.do === "set") parts.push(m.text);
  if (s.check) parts.push(s.check.why, ...Object.values(s.check.wrong || {}));
  const body = parts.join("\n").replace(/`/g, "");
  for (const m of body.matchAll(CLAIM)) {
    const members = m[2].trim().split(", ").map((x) => x.trim()).filter(Boolean);
    for (const c of m[1].matchAll(/(FIRST|FOLLOW)\(((?:[^()]|\([^()]*\))+)\)/g)) {
      const [, kind, arg] = c;
      let want;
      if (kind === "FOLLOW") want = an.ff.follow[unpr(arg)] ? [...an.ff.follow[unpr(arg)]] : null;
      else {
        // a string from this scene's grammar, else from the expression grammar (c05-name mentions FIRST(TE′))
        const ga = [an, AN.expr].find((x) => tokenize(arg, x));
        want = ga ? [...ga.ff.firstOfSeq(tokenize(arg, ga))] : null;
      }
      claims++;
      if (!want) { err(s.id, `FACT: cannot evaluate ${kind}(${arg}) in grammar ${g}`); continue; }
      fact(s.id, sameSet(members, want), `${kind}(${arg}) = ${fmtSet(members)} but grammar ${g} gives ${fmtSet(want)}`);
    }
  }
  for (const m of body.matchAll(/M\[([^,\]]+), ([^\]]+)\] = ([^\s=]+ → [^\s,.;:]+)/g)) {
    const [, A, a, rule] = m;
    claims++;
    const cell = an.ll.table[unpr(A)]?.[a];
    const want = cell ? cell.map((i) => ruleS(an.g.prods[i])) : [];
    fact(s.id, want.length === 1 && want[0] === rule.replace(/`/g, ""), `M[${A}, ${a}] = ${rule}, grammar ${g} gives ${want}`);
  }
}
fact("claims", claims > 60, `only ${claims} set/cell claims found in the text`);

// --- the backtracking demo (Lecture 10 p. 2) ---------------------------
{
  const rules = { S: [["a", "B", "c"]], B: [["b", "c"], ["b"]] };
  const tries = [];
  // try every rule for B in order, as the slide does
  for (const alt of rules.B) {
    const s = ["a", ...alt, "c"];
    tries.push(s.join(""));
  }
  const input = "abc";
  fact("c01-build2", tries[0] !== input && tries[1] === input, "B → bc fails on abc, B → b succeeds");
  fact("c01-build2", tries[0].startsWith("abc") && tries[0].length > input.length, "try 1 needs a c after the input ends");
  const k = sceneById["c01-check"].check;
  fact("c01-check", k.options[k.answer].includes("B → b") && k.options[k.answer].includes("back"), "answer: move back, try B → b");
}
// --- the C1 tree and derivation ----------------------------------------
{
  const els = finalStates["c01-build"];
  const leaves = ["t-a1", "t-b1", "t-b2", "t-e", "t-a2"].map((id) => els.get(id)).sort((a, b) => a.x - b.x).map((e) => e.text).filter((t) => t !== "ε");
  fact("c01-build", leaves.join("") === "abba", `leaves read ${leaves.join("")}`);
  fact("c01-build", finalText("c01-build", "form") === "abba", "string so far ends as abba");
  // leftmost derivation of abba with the tiny grammar
  const der = ["S"];
  let cur = "S";
  for (const [nt, rhs] of [["S", "aBa"], ["B", "bB"], ["B", "bB"], ["B", ""]]) { cur = cur.replace(nt, rhs); der.push(cur); }
  fact("c01-name2", finalText("c01-name2", "der") === der.join(" ⇒ "), `derivation ${der.join(" ⇒ ")}`);
  const sets = sceneById["c01-build"].reveals.flatMap((r) => (r.moves || []).filter((m) => m.do === "set").map((m) => m.text));
  fact("c01-build", JSON.stringify(["S", ...sets]) === JSON.stringify(der), "the string-so-far steps are the leftmost derivation");
}
// --- left recursion removal (c03) ---------------------------------------
{
  const expected = ["E → TE′", "E′ → +TE′ | ε", "T → FT′", "T′ → *FT′ | ε", "F → (E) | id"];
  fact("c03-build", ["n1", "n2", "n3", "n4", "n5"].map((id) => finalText("c03-build", id)).join(" / ") === expected.join(" / "), "rewritten rules");
  fact("c03-build", AN.expr.g.prods.length === 8, "the rewritten grammar has 8 rules");
  // same language as the left-recursive grammar, on all token strings up to length 5
  const T = ["id", "+", "*", "(", ")"];
  let strs = [[]];
  const all = [];
  for (let L = 1; L <= 5; L++) { strs = strs.flatMap((s) => T.map((t) => [...s, t])); all.push(...strs); }
  const accepts = (an, w) => GE.ll1Trace(an.g, an.ll, w.join(" ")).at(-1).action === "accept";
  // the left-recursive grammar has conflicts, so recognise it with a tiny CYK-free recursive check instead
  const leftOk = (w) => {
    const memo = new Map();
    const P = { E: [["E", "+", "T"], ["T"]], T: [["T", "*", "F"], ["F"]], F: [["(", "E", ")"], ["id"]] };
    const can = (X, i, j) => {
      const key = `${X}${i},${j}`;
      if (memo.has(key)) return memo.get(key);
      memo.set(key, false);
      let ok = false;
      if (!P[X]) ok = j === i + 1 && w[i] === X;
      else for (const rhs of P[X]) {
        const split = (k, pos) => (k === rhs.length ? pos === j : [...Array(j - pos).keys()].some((d) => can(rhs[k], pos, pos + d + 1) && split(k + 1, pos + d + 1)));
        if (split(0, i)) { ok = true; break; }
      }
      memo.set(key, ok);
      return ok;
    };
    return can("E", 0, w.length);
  };
  const diff = all.filter((w) => accepts(AN.expr, w) !== leftOk(w));
  fact("c03-build", diff.length === 0, `rewrite changes the language on ${diff.slice(0, 3).map((w) => w.join(""))}`);
}

// --- checks ---------------------------------------------------------------
const optSet = (o) => o.replace(/[{}`]/g, "").split(", ").map((x) => x.trim()).filter(Boolean);
{
  const k4 = sceneById["c04-check"].check;
  fact("c04-check", sameSet(optSet(k4.options[k4.answer]), [...AN.x1.ff.first.X]), "FIRST(X) for X → yX | z");
  fact("c04-check", k4.options.filter((o) => sameSet(optSet(o), [...AN.x1.ff.first.X])).length === 1, "one right option");
  const k5 = sceneById["c05-check"].check;
  fact("c05-check", sameSet(optSet(k5.options[k5.answer]), [...AN.x2.ff.first.X]), "FIRST(X) for X → YZw");
  fact("c05-check", k5.options.filter((o) => sameSet(optSet(o), [...AN.x2.ff.first.X])).length === 1, "one right option");
  const k7 = sceneById["c07-check"].check;
  fact("c07-check", sameSet(optSet(k7.options[k7.answer]), [...AN.remid.ff.follow.M]), "FOLLOW(M) in the Re-Mid grammar");
  const k8 = sceneById["c08-check"].check;
  const cellsTp = Object.entries(AN.expr.ll.table["T'"]).filter(([, ps]) => ps.some((i) => AN.expr.g.prods[i].rhs.length === 0)).map(([a]) => `M[T′, ${a}]`);
  const opt8 = [...k8.options[k8.answer].matchAll(/M\[T′, ([^\]]+)\]/g)].map((m) => `M[T′, ${m[1]}]`);
  fact("c08-check", sameSet(opt8, cellsTp), `T′ → ε cells ${cellsTp}`);
  const k9 = sceneById["c09-check"].check;
  const conf = AN.conf.ll.conflicts.map((c) => `M[${c.row}, ${c.col}]`);
  fact("c09-check", conf.length === 1 && k9.options[k9.answer] === conf[0], `conflicts ${conf}`);
  const k10 = sceneById["c10-check"].check;
  const i10 = RWS.idid.findIndex((r) => stackStr(r.stack) === "$E′T" && r.input[0] === "id");
  fact("c10-check", i10 >= 0 && RWS.idid[i10].out === "T → FT′" && k10.options[k10.answer] === stackStr(RWS.idid[i10 + 1].stack), "stack after T → FT′");
  const k11 = sceneById["c11-check"].check;
  const r11 = RWS.idid.find((r) => stackStr(r.stack) === "$E′T′" && inputStr(r.input) === "+id$");
  fact("c11-check", r11 && k11.options[k11.answer] === r11.out, "next output on $E′T′, +id$");
  const k12 = sceneById["c12-check"].check;
  const toks = ["x", "a", "b", "$"], fol = new Set(["b", "d"]);
  let i = 0;
  while (toks[i] !== "$" && !fol.has(toks[i])) i++;
  fact("c12-check", toks.slice(0, i).join(",") === "x,a" && toks[i] === "b" && k12.options[k12.answer].startsWith("Skips `x` and `a`, stops at `b`"), "panic skip x, a; stop at b");
  const k13 = sceneById["c13-check"].check;
  const pa = GE.ll1Trace(AN.paren.g, AN.paren.ll, "( a )").map((r) => ({ st: r.stack.replace(/ /g, ""), inp: r.input.replace(/ /g, ""), act: r.action }));
  const r13 = pa.find((r) => r.st === "$)L'" && r.inp === ")$");
  fact("c13-check", r13 && r13.act === "apply L' → ε" && k13.options[k13.answer] === "L′ → ε", `next output for (a): ${r13?.act}`);
  fact("c13-check", pa.at(-1).act === "accept", "(a) is accepted");
}
// --- other explicit claims ------------------------------------------------
{
  shows("c09-build", "Two rules in one cell");
  fact("c09-watch", ["S", "T"].every((A) => AN.remid.ll.conflicts.some((c) => c.row === A)), "Re-Mid conflicts in rows S and T");
  shows("c09-watch", "M[S, i] holds `S → M` and `S → O`");
  fact("c09-try", (() => { const a = GE.analyse("S -> i C t S E | a\nE -> e S\nC -> b"); return a.ll.conflicts.length === 0; })(), "removing | ε clears the conflict");
  fact("c09-try", (() => GE.analyse("S -> A a\nA -> a | ε").ll.conflicts.length === 1)(), "S → Aa, A → a | ε has a conflict");
  fact("c07-try", (() => {
    const a = GE.analyse(G.expr.replace("F -> ( E ) | id", "F -> ( E ) | id | num"));
    const firstGain = ["E", "T", "F"].every((A) => a.ff.first[A].has("num"));
    const followSame = a.g.nonterminals.every((A) => sameSet([...a.ff.follow[A]], [...AN.expr.ff.follow[A]]));
    return firstGain && followSame;
  })(), "adding | num adds num to FIRST(E, T, F) and changes no FOLLOW set");
  fact("c13-build4", AN.paren.ll.conflicts.length === 0, "the paren grammar is LL(1)");
  fact("c13-build1", AN.expr.ll.conflicts.length === 0, "(iv) LL(1)");
  for (const [sid, line, g] of [["c13-build1", "a2", "expr"], ["c13-build1", "a3", "expr"]]) {
    const t = finalText(sid, line);
    for (const m of t.matchAll(/((?:[A-Z]′?,?\s*)+)= \{([^}]*)\}/g)) {
      const kind = line === "a2" ? "first" : "follow";
      const nts = m[1].split(",").map((x) => unpr(x.trim())).filter(Boolean);
      for (const A of nts) fact(sid, sameSet(optSet(m[2]), [...AN[g].ff[kind][A]]), `${kind}(${A}) in the summary line`);
    }
  }
  fact("c14-exam", AN.expr.ff.follow.F.size === 4, "FOLLOW(F) has 4 members");
}

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "terminal": /(?<!non-)\bterminals?\b/i,
  "non-terminal": /\bnon-terminals?\b/i,
  "start symbol": /\bstart symbols?\b/i,
  "leftmost derivation": /\bleftmost derivations?\b/i,
  "top-down parsing": /\btop-down\b/i,
  "backtracking": /\bbacktrack\w*/i,
  "lookahead": /\blook-?aheads?\b/i,
  "recursive descent": /\brecursive[- ]descent\b/i,
  "predictive parser": /\bpredictive pars\w*/i,
  "left recursion": /\bleft[- ]recursi\w*/i,
  "left factoring": /\bleft[- ]factor\w*/i,
  "FIRST set": /\bFIRST\b/,
  "nullable": /\bnullable\b/i,
  "FOLLOW set": /\bFOLLOW\b/,
  "end marker": /\bend marker\b/i,
  "LL(1) parsing table": /\bparsing tables?\b/i,
  "error entry": /\berror entr(?:y|ies)\b/i,
  "conflict": /\bconflicts?\b/i,
  "LL(1) grammar": /\bLL\(1\)(?!\s*parsing table)/,
  "FIRST/FIRST conflict": /FIRST\/FIRST/,
  "FIRST/FOLLOW conflict": /FIRST\/FOLLOW/,
  "dangling else": /\bdangling[- ]else\b/i,
  "driver loop": /\bdriver loop\b/i,
  "panic mode": /\bpanic[- ]mode\b/i,
  "synchronizing set": /\bsynchroni[sz]ing\b|\bsynch\b/i,
  "phrase-level recovery": /\bphrase[- ]level\b/i,
};
for (const k of Object.keys(walk.glossary)) if (!TERMS[k]) err("glossary", `no lint pattern for "${k}"`);
for (const k of Object.keys(TERMS)) if (!walk.glossary[k]) err("glossary", `term "${k}" missing from glossary`);

const MARK_RE = /\*\*(.+?)\*\*|==(.+?)==|\+\+(.+?)\+\+|!!(.+?)!!|\[\[(.+?)\]\]/g;
const plain = (t) => t.replace(/\*\*|==|\+\+|!!|\[\[|\]\]|`/g, "");
const words = (t) => plain(t).split(/\s+/).filter((w) => /[\p{L}\p{N}ε∅Σ$]/u.test(w)).length;

// Where is each term named? (bold in a name scene)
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

// No term before its Name-it scene. Concept titles, the walk title and the try widgets' grammar
// panels are navigation and exempt; a Name-it scene's own title announces the terms and is exempt.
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

// Per-scene text rules.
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
  }
}
counts.c = scenes.length;

// Concept order rules.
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
console.log(`(b) facts recomputed: ${counts.b} (${claims} set/cell claims parsed from the text)`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
