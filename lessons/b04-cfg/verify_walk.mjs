// Verifies lessons/b04-cfg/walk.json (walkthrough v2).
//   node lessons/b04-cfg/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7, ids, move references, layout overlap after every reveal;
// (b) recomputes every fact: derivations step by step against the grammar, parse trees (shape, yield,
//     values, tree counts), languages, left-recursion / left-factoring / CNF equivalences, the grammar
//     engine's LL(1) verdicts, and every PDA snapshot with a small PDA simulator;
// (c) lints the text rules of spec §3–§4.
// Exit code 1 if any error. Warnings do not fail.
//
// Layout convention: stage box 1000 x 600, (x, y) is the element's CENTRE (as block 01).

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const walk = JSON.parse(readFileSync(join(here, "walk.json"), "utf8"));

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const counts = { a: 0, b: 0, c: 0 };
const fact = (where, ok, msg) => { counts.b++; if (!ok) err(where, `FACT: ${msg}`); };

const scenes = walk.concepts.flatMap((c) => c.scenes.map((s) => ({ ...s, concept: c })));
const sceneById = Object.fromEntries(scenes.map((s) => [s.id, s]));
const data = walk.data ?? {};

// =====================================================================
// (a) SCHEMA AND LAYOUT
// =====================================================================
const KINDS = ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"];
const EL_TYPES = ["text", "code", "chip", "box", "slot", "label", "char"];
const TONES = ["ink", "look", "reason", "trap", "exam", "muted"];
const MOVES = ["appear", "dim", "undim", "mark", "unmark", "hide", "group", "fly", "trace", "arrow", "set"];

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

// ids exposed by the non-element stages (mirrors web/lib/walk/model.ts stageIds)
function treeIds(node, path = "n", out = []) { out.push(node.id ?? path); (node.children ?? []).forEach((k, i) => treeIds(k, `${path}.${i}`, out)); return out; }
function stageIds(stage) {
  if (stage.kind === "automaton") {
    const m = data.machines?.[stage.ref];
    if (!m) return null;
    const ids = new Set(m.states);
    for (const [f, , t] of m.edges) ids.add(`${f}->${t}`);
    return ids;
  }
  if (stage.kind === "table") {
    const t = data.tables?.[stage.ref];
    if (!t) return null;
    const ids = new Set(t.cols.map((c) => `col:${c}`));
    for (const r of t.rows) { ids.add(r.head); for (const c of t.cols) ids.add(`${r.head}:${c}`); }
    for (const r of t.rows) if (r.cells.length !== t.cols.length) err(`table ${stage.ref}`, `row ${r.head} has ${r.cells.length} cells`);
    return ids;
  }
  if (stage.kind === "tree") { const t = data.trees?.[stage.ref]; return t ? new Set(treeIds(t)) : null; }
  return null;
}

// Simulate every elements scene reveal by reveal. Keeps states (per reveal) for fact checks.
const states = {}; // sceneId -> [state after reveal 0..n-1], state = Map id -> el (+visible, marked, visited)
const arrowsAt = {}; // sceneId -> [[from, to], ...] (final)
for (const s of scenes) {
  const w = s.id;
  if (!KINDS.includes(s.kind)) err(w, `bad kind ${s.kind}`);
  if (!Array.isArray(s.reveals) || s.reveals.length < 1 || s.reveals.length > 6) err(w, `reveals must be 1–6 (has ${s.reveals?.length})`);
  if ((s.kind === "check") !== !!s.check) err(w, "check field must be present exactly when kind is check");
  if ((s.kind === "try") !== !!s.widget) err(w, "widget field must be present exactly when kind is try");
  if (s.legacyStep === undefined) warn(w, "no legacyStep");
  else if (!(Number.isInteger(s.legacyStep) && s.legacyStep >= 1 && s.legacyStep <= 54)) err(w, "legacyStep must be an old lesson.js step 1–54");
  if (s.check) {
    const k = s.check;
    if (!k.prompt || !k.why) err(w, "check needs prompt and why");
    if (k.options) {
      if (!(Number.isInteger(k.answer) && k.answer >= 0 && k.answer < k.options.length)) err(w, "check answer index out of range");
      for (const key of Object.keys(k.wrong || {})) if (!(Number(key) >= 0 && Number(key) < k.options.length) || Number(key) === k.answer) err(w, `wrong["${key}"] is not a wrong option`);
    } else if (typeof k.answer !== "string") err(w, "typed check needs a string answer");
  }
  const stage = s.stage;
  if (stage.kind !== "elements") {
    const ids = stageIds(stage);
    if (!ids) { err(w, `stage ref "${stage.ref}" missing from data`); continue; }
    const vis = new Map([...ids].map((id) => [id, !(stage.hidden ?? []).includes(id)]));
    for (const h of stage.hidden ?? []) if (!ids.has(h)) err(w, `hidden id ${h} is not on the stage`);
    s.reveals.forEach((rv, ri) => {
      for (const m of rv.moves || []) {
        const named = m.do === "trace" ? m.path : m.do === "arrow" ? [m.from, m.to] : m.do === "set" ? [m.id] : m.ids ?? [m.id, m.to];
        for (const id of named) if (!ids.has(id)) err(w, `reveal ${ri + 1} ${m.do}: "${id}" is not on the ${stage.kind} stage`);
        if (m.do === "group" || m.do === "fly") err(w, `${m.do} works on an elements stage only`);
        if (m.do === "appear" && stage.kind === "tree") {
          // a tree node may only appear once its parent is visible
          const parentOf = {};
          (function walkT(n, p, path) { const id = n.id ?? path; parentOf[id] = p; (n.children ?? []).forEach((k, i) => walkT(k, id, `${path}.${i}`)); })(data.trees[stage.ref], null, "n");
          for (const id of m.ids) { if (parentOf[id] && !vis.get(parentOf[id])) err(w, `reveal ${ri + 1}: tree node ${id} appears before its parent`); vis.set(id, true); }
        }
      }
    });
    if (stage.kind === "tree" && [...vis.values()].some((v) => !v)) err(w, "some tree nodes never appear");
    continue;
  }
  const els = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!EL_TYPES.includes(el.type)) err(w, `${el.id}: bad type ${el.type}`);
    if (el.tone && !TONES.includes(el.tone)) err(w, `${el.id}: bad tone ${el.tone}`);
    els.set(el.id, { ...el, visible: !el.hidden, marked: false, visited: false });
  }
  const filled = new Set();
  const arrows = [];
  const need = (id, ctx) => { if (!els.has(id)) err(w, `${ctx} references missing element "${id}"`); return els.get(id); };
  const checkState = (lbl) => {
    const vis = [...els.values()].filter((e) => e.visible && !(e.type === "slot" && filled.has(e.id)));
    for (const e of vis) {
      const r = rect(e);
      if (r.x0 < 0 || r.x1 > 1000 || r.y0 < 0 || r.y1 > 600) err(w, `${lbl}: ${e.id} leaves the 1000x600 stage (${r.x0.toFixed(0)},${r.y0.toFixed(0)})–(${r.x1.toFixed(0)},${r.y1.toFixed(0)})`);
      const [wd, , needW] = sizeOf(e);
      if (needW > wd) err(w, `${lbl}: text of ${e.id} ("${e.text}") is wider than its w=${wd}`);
    }
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++)
      if (overlaps(rect(vis[i]), rect(vis[j]))) err(w, `${lbl}: ${vis[i].id} overlaps ${vis[j].id}`);
  };
  checkState("start");
  const snap = () => new Map([...els].map(([k, v]) => [k, { ...v }]));
  states[w] = [];
  s.ringLog = []; // for derivation checks: [{appeared: ids[], marked: ids[]}]
  s.reveals.forEach((rv, ri) => {
    for (const m of rv.moves || []) {
      const ctx = `reveal ${ri + 1} ${m.do}`;
      if (!MOVES.includes(m.do)) { err(w, `${ctx}: unknown move`); continue; }
      if (["appear", "dim", "undim", "mark", "unmark", "hide"].includes(m.do)) {
        for (const id of m.ids) {
          const e = need(id, ctx);
          if (!e) continue;
          if (m.do === "appear") e.visible = true;
          if (m.do === "hide") e.visible = false;
          if (m.do === "mark") e.marked = true;
          if (m.do === "unmark") e.marked = false;
        }
        if (m.do === "appear") s.ringLog.push({ appeared: m.ids, marked: [...els.values()].filter((e) => e.marked).map((e) => e.id) });
      } else if (m.do === "fly") {
        const e = need(m.id, ctx), t = need(m.to, ctx);
        if (t && t.type !== "slot") err(w, `${ctx}: target ${m.to} is not a slot`);
        if (e && t) { e.x = t.x; e.y = t.y; e.visible = true; filled.add(t.id); }
      } else if (m.do === "trace") {
        for (const id of m.path) { const e = need(id, ctx); if (e) { if (!e.visible) err(w, `${ctx}: traces hidden ${id}`); e.visited = true; } }
      } else if (m.do === "arrow") {
        const a = need(m.from, ctx), b = need(m.to, ctx);
        if (a && b && (!a.visible || !b.visible)) err(w, `${ctx}: arrow ${m.from}→${m.to} touches a hidden element`);
        arrows.push([m.from, m.to]);
      } else if (m.do === "set") {
        const e = need(m.id, ctx);
        if (e) e.text = m.text;
      } else if (m.do === "group") {
        err(w, "group is not used in this block");
      }
    }
    checkState(`after reveal ${ri + 1}`);
    states[w].push(snap());
  });
  arrowsAt[w] = arrows;
}
counts.a = scenes.length;

// =====================================================================
// (b) FACTS
// =====================================================================
// ---------- grammars ----------
// "S -> X Y | a" one production line per entry; ε for empty.
function G(...lines) {
  const prods = [];
  for (const line of lines) {
    const [lhs, rhs] = line.split("->").map((x) => x.trim());
    for (const alt of rhs.split("|")) prods.push({ lhs, rhs: alt.trim().split(/\s+/).filter((t) => t && t !== "ε") });
  }
  const nts = new Set(prods.map((p) => p.lhs));
  const terms = [...new Set(prods.flatMap((p) => p.rhs).filter((t) => !nts.has(t)))];
  return { prods, nts, terms, start: prods[0].lhs };
}
function countTrees(g, w, start = g.start) {
  const memo = new Map();
  const busy = new Set();
  const cnt = (A, i, j) => {
    const key = `${A}|${i}|${j}`;
    if (memo.has(key)) return memo.get(key);
    if (busy.has(key)) return 0; // cycle guard (unit or ε cycles)
    busy.add(key);
    let total = 0;
    for (const p of g.prods) if (p.lhs === A) total += seq(p.rhs, 0, i, j);
    busy.delete(key);
    memo.set(key, total);
    return total;
  };
  const seq = (rhs, k, i, j) => {
    if (k === rhs.length) return i === j ? 1 : 0;
    const X = rhs[k];
    if (!g.nts.has(X)) return i < j && w[i] === X ? seq(rhs, k + 1, i + 1, j) : 0;
    let t = 0;
    for (let m = i; m <= j; m++) { const c = cnt(X, i, m); if (c) t += c * seq(rhs, k + 1, m, j); }
    return t;
  };
  return cnt(start, 0, w.length);
}
const inL = (g, w) => countTrees(g, w) > 0;
function allStrings(alpha, n) {
  const out = [[]];
  let layer = [[]];
  for (let k = 1; k <= n; k++) { layer = layer.flatMap((s) => alpha.map((a) => [...s, a])); for (const x of layer) out.push(x); }
  return out;
}
// Every sentence of length ≤ n, by expanding leftmost non-terminals breadth first (terminal count pruned).
function genLang(g, n) {
  const out = new Set();
  const seenF = new Set();
  let layer = [[g.start]];
  while (layer.length) {
    const next = [];
    for (const f of layer) {
      const i = f.findIndex((x) => g.nts.has(x));
      if (i < 0) { out.add(f.join(" ")); continue; }
      for (const p of g.prods) if (p.lhs === f[i]) {
        const nf = [...f.slice(0, i), ...p.rhs, ...f.slice(i + 1)];
        if (nf.filter((x) => !g.nts.has(x)).length > n || nf.length > 2 * n + 3) continue;
        const k = nf.join(" ");
        if (!seenF.has(k)) { seenF.add(k); next.push(nf); }
      }
    }
    layer = next;
  }
  return out;
}
function sameLanguage(g1, g2, _alpha, n) {
  const a = genLang(g1, n), b = genLang(g2, n);
  for (const w of a) if (!b.has(w)) return w || "ε";
  for (const w of b) if (!a.has(w)) return w || "ε";
  return null;
}
function maxTrees(g, _alpha, n) {
  let worst = 0;
  for (const w of genLang(g, n)) worst = Math.max(worst, countTrees(g, w ? w.split(" ") : []));
  return worst;
}
const toks = (s) => s.match(/id|num|Z0|E′|T′|A′|S′|\|\||&&|[^\s]/g) ?? [];

// ---------- the grammars of this block ----------
const Q1 = G("S -> X Y", "X -> X X | a", "Y -> Y Y | b");
const Q1fix = G("S -> X Y", "X -> a X | a", "Y -> b Y | b");
const ANBN = G("S -> a S b | a b");
const ANB2N = G("S -> a S b b | a b b");
const AMB = G("E -> E + E | E * E | id");
const ETF = G("E -> E + T | T", "T -> T * F | F", "F -> ( E ) | id");
const ETF2 = G("E -> T E′", "E′ -> + T E′ | ε", "T -> F T′", "T′ -> * F T′ | ε", "F -> ( E ) | id");
const SUB = G("E -> E − T | T", "T -> num");
const SUBAMB = G("E -> E − E | id");
const POW = G("P -> F ^ P | F", "F -> num");
const DANG = G("S -> i S | i S e S | u");
const MO = G("S -> M | O", "M -> i M e M | u", "O -> i S | i M e O");
const MOfact = G("S -> M | O", "M -> i M e M | u", "O -> i T", "T -> M e O | S");
const ELR = G("E -> E + T | T");
const ELR2 = G("E -> T E′", "E′ -> + T E′ | ε");
const IND = G("S -> A a | b", "A -> S c | d");
const IND2 = G("S -> A a | b", "A -> b c A′ | d A′", "A′ -> a c A′ | ε");
const LF = G("stmt -> if E then S else S | if E then S");
const LF2 = G("stmt -> if E then S S′", "S′ -> else S | ε");
const CNF1a = G("S -> a X | b X", "X -> a | b | ε");
const CNF1b = G("S -> a X | b X | a | b", "X -> a | b");
const CNF2a = G("S -> A | b b", "A -> B | b", "B -> S | a");
const CNF2b = G("S -> a | b | b b");
const Q3 = G("S -> ( S ) S | ( )");
const Q3cnf = G("S -> A X | A B", "X -> S Y", "Y -> B S", "A -> (", "B -> )");
const FRESH = G("S -> S S | a S b | a b");
const CHK04 = G("S -> A B", "A -> a A | a", "B -> b");
const CHK02 = G("A -> a A b | B", "B -> b B | c");
const BOOL = G("B -> B or T | T", "T -> T and F | F", "F -> not F | ( B ) | id"); // || written "or" (G splits on |)

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const anbn = (n) => [..."a".repeat(n), ..."b".repeat(n)];

// L(Q1) = a⁺b⁺, the doubling witnesses, the fix
{
  const alpha = ["a", "b"];
  const bad = allStrings(alpha, 8).find((w) => inL(Q1, w) !== /^a+b+$/.test(w.join("")));
  fact("c03", !bad, `L(Q1) differs from a⁺b⁺ at ${bad?.join("")}`);
  for (const [w, n] of [["ab", 1], ["aab", 1], ["abb", 1], ["aaab", 2], ["abbb", 2]]) fact("c07-build1", countTrees(Q1, [...w]) === n, `${w} should have ${n} tree(s) in Q1, has ${countTrees(Q1, [...w])}`);
  fact("c07-exam", !sameLanguage(Q1, Q1fix, alpha, 8) && maxTrees(Q1fix, alpha, 8) === 1, "Q1 fix must keep the language and have one tree per string");
  for (const w of ["ab", "aab", "abbb", "aabbb"]) fact("c03-build2", inL(Q1, [...w]), `${w} should be in L(Q1)`);
  for (const w of ["ba", "abab"]) fact("c03-watch", !inL(Q1, [...w]), `${w} should not be in L(Q1)`);
  fact("c02-build", Q1.prods.length === 5 && [...Q1.nts].join() === "S,X,Y" && Q1.terms.join() === "a,b", "Q1 has V={S,X,Y}, T={a,b}, 5 productions");
  fact("c02-check", CHK02.prods.length === 4, `check grammar has ${CHK02.prods.length} productions, not 4`);
}
// aⁿbⁿ and aⁿb²ⁿ
{
  const isAnBn = (w) => w.length > 0 && w.length % 2 === 0 && w.join("") === "a".repeat(w.length / 2) + "b".repeat(w.length / 2);
  const bad1 = allStrings(["a", "b"], 10).find((w) => inL(ANBN, w) !== isAnBn(w));
  fact("c01-build", !bad1, `S → aSb | ab differs from aⁿbⁿ at ${bad1?.join("")}`);
  const bad2 = allStrings(["a", "b"], 9).find((w) => { const s = w.join(""); const n = s.length / 3; return inL(ANB2N, w) !== (Number.isInteger(n) && n >= 1 && s === "a".repeat(n) + "b".repeat(2 * n)); });
  fact("c03-exam", !bad2, `S → aSbb | abb differs from aⁿb²ⁿ at ${bad2?.join("")}`);
  // the c01 regex claim: a*b* matches aab and abbb, so it cannot enforce equal counts
  const rx = /^a*b*$/;
  fact("c01-try", rx.test("aab") && rx.test("abbb") && rx.test("aaabbb") && !rx.test("ba"), "a*b* should match aab, abbb, aaabbb and not ba");
}
// ambiguity and its fixes
{
  const e3 = toks("id + id * id");
  fact("c06-build", countTrees(AMB, e3) === 2, "id + id * id should have 2 trees in E → E+E | E*E | id");
  fact("c08-build2", countTrees(ETF, e3) === 1, "id + id * id should have 1 tree in E/T/F");
  fact("c06-name", !sameLanguage(AMB, G("E -> E + T | T", "T -> T * F | F", "F -> id"), ["id", "+", "*"], 7), "E/T/F (without brackets) must match the ambiguous grammar's language");
  fact("c08-build1", maxTrees(ETF, ["id", "+", "*", "(", ")"], 7) === 1, "E/T/F must be unambiguous (strings up to 7 tokens)");
  fact("c07-check", countTrees(SUBAMB, toks("id − id − id")) === 2 && countTrees(SUBAMB, toks("id − id")) === 1 && countTrees(SUBAMB, ["id"]) === 1, "E → E − E | id witness counts");
  fact("c08-build3", countTrees(SUB, toks("num − num − num")) === 1, "E → E − T | T gives one tree");
  fact("c08-check", countTrees(POW, toks("num ^ num ^ num")) === 1 && 2 ** (3 ** 2) === 512 && (2 ** 3) ** 2 === 64, "P → F ^ P | F: one tree, 2^(3^2) = 512");
  fact("c09-build1", countTrees(DANG, [..."iiueu"]) === 2, "i i u e u should have 2 trees in S → iS | iSeS | u");
  fact("c09-build2", countTrees(MO, [..."iiueu"]) === 1 && !sameLanguage(DANG, MO, ["i", "e", "u"], 9) && maxTrees(MO, ["i", "e", "u"], 9) === 1, "the matched/open grammar: same language, unambiguous");
  fact("c10-exam", !sameLanguage(MO, MOfact, ["i", "e", "u"], 9), "Re-Mid B's left-factored rules generate the same language");
  fact("c09-build3", countTrees(BOOL, "id or id and id".split(" ")) === 1, "Boolean levels: id || id && id has one tree");
  fact("c14-build", countTrees(FRESH, [..."ababab"]) === 2 && countTrees(FRESH, [..."abab"]) === 1, "S → SS | aSb | ab: ababab 2 trees, abab 1");
}
// left recursion, left factoring
{
  fact("c10-build1", !sameLanguage(ELR, ELR2, ["T", "+"], 9), "E → E + T | T and E → T E′, E′ → + T E′ | ε differ");
  fact("c10-name", !sameLanguage(ETF, ETF2, ["id", "+", "*", "(", ")"], 7), "E/T/F and its left-recursion-free version differ");
  fact("c10-watch", !sameLanguage(IND, IND2, ["a", "b", "c", "d"], 9), "indirect example: substituted and removed grammar differs");
  fact("c10-build3", !sameLanguage(LF, LF2, ["if", "E", "then", "S", "else"], 7), "left factoring changed the language");
  fact("c10-check", !sameLanguage(G("A -> A b | c"), G("A -> c A′", "A′ -> b A′ | ε"), ["b", "c"], 9), "A → Ab | c removal differs");
  // The grammar engine's verdict: left recursion means LL(1) conflicts; the rewritten grammar has none.
  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(join(root, "assets/grammar-engine.js"), "utf8"), ctx);
  const GE = ctx.window.GrammarEngine;
  const ll = (text) => GE.analyse(text).ll.conflicts.length;
  fact("c10-exam", ll("E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id") > 0, "grammar engine: left-recursive E/T/F should have LL(1) conflicts");
  fact("c10-exam", ll("E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id") === 0, "grammar engine: E → TE′ … should be LL(1)");
  fact("c10-build3", ll("stmt -> if E then S else S | if E then S") > 0 && ll("stmt -> if E then S S'\nS' -> else S | ε") === 0, "grammar engine: left factoring removes the if conflict");
}
// CNF
{
  const isCNF = (g) => g.prods.every((p) => (p.rhs.length === 2 && p.rhs.every((x) => g.nts.has(x))) || (p.rhs.length === 1 && !g.nts.has(p.rhs[0])));
  fact("c11-build1", !sameLanguage(CNF1a, CNF1b, ["a", "b"], 4), "Λ removal changed the language");
  fact("c11-build2", !sameLanguage(CNF2a, CNF2b, ["a", "b"], 5), "unit removal changed the language");
  fact("c11-build3", !sameLanguage(Q3, Q3cnf, ["(", ")"], 12) && isCNF(Q3cnf), "Q3 CNF must be CNF with the same language");
  fact("c11-check", !isCNF(G("A -> a B", "B -> b")) && isCNF(G("S -> A B", "A -> a", "B -> b")), "A → aB is not CNF, S → AB and B → b are");
}

// ---------- derivations drawn on the stage ----------
const DERIV = {
  "1": { g: ANBN, mode: "any", end: "aaabbb" },
  "3": { g: Q1, mode: "any", end: "ab" },
  "3x": { g: Q1, mode: "lm", start: "X", end: "aa" },
  "3y": { g: Q1, mode: "lm", start: "Y", end: "bb" },
  "4l": { g: Q1, mode: "lm", end: "aab" },
  "4r": { g: Q1, mode: "rm", end: "aab" },
  "5l": { g: Q1, mode: "lm", end: "aab" },
  "5r": { g: Q1, mode: "rm", end: "aab" },
  "7a": { g: Q1, mode: "lm", end: "aaab" },
  "7b": { g: Q1, mode: "lm", end: "aaab" },
  "10": { g: ELR2, mode: "lm", end: "T+T" },
};
const fmtRule = (p) => `${p.lhs}→${p.rhs.join("") || "ε"}`;
const allLMDs = (g, target, max = 12) => { // every leftmost derivation of target (as row strings)
  const out = [];
  const go = (form, path) => {
    if (path.length > max) return;
    const i = form.findIndex((x) => g.nts.has(x));
    if (i < 0) { if (form.join("") === target) out.push(path); return; }
    if (form.filter((x) => !g.nts.has(x)).length > target.length) return;
    if (form.length > target.length) return;
    for (const p of g.prods) if (p.lhs === form[i]) { const next = [...form.slice(0, i), ...p.rhs, ...form.slice(i + 1)]; go(next, [...path, next.join("")]); }
  };
  go([g.start], [g.start]);
  return out;
};
for (const s of scenes) {
  if (s.stage.kind !== "elements") continue;
  const fin = states[s.id].at(-1);
  const tags = new Set([...fin.keys()].map((id) => /^D(\w+?)r\d+c\d+$/.exec(id)?.[1]).filter(Boolean));
  for (const tag of tags) {
    const spec = DERIV[tag];
    if (!spec) { err(s.id, `derivation D${tag} has no spec in verify`); continue; }
    const rows = [];
    for (const [id, e] of fin) { const m = new RegExp(`^D${tag}r(\\d+)c(\\d+)$`).exec(id); if (m) ((rows[+m[1]] ??= [])[+m[2]] = e.text); }
    fact(s.id, rows[0].join("") === (spec.start ?? spec.g.start), `D${tag} must start at ${spec.start ?? spec.g.start}`);
    for (let r = 1; r < rows.length; r++) {
      const prev = rows[r - 1], cur = rows[r];
      const fits = [];
      prev.forEach((X, i) => {
        if (!spec.g.nts.has(X)) return;
        for (const p of spec.g.prods) if (p.lhs === X) {
          const next = [...prev.slice(0, i), ...p.rhs, ...prev.slice(i + 1)];
          if (next.join(" ") === cur.join(" ")) fits.push({ i, p });
        }
      });
      const ntIdx = prev.map((x, i) => (spec.g.nts.has(x) ? i : -1)).filter((i) => i >= 0);
      const want = spec.mode === "lm" ? ntIdx[0] : spec.mode === "rm" ? ntIdx.at(-1) : undefined;
      const fit = fits.find((f) => want === undefined || f.i === want);
      fact(s.id, !!fit, `D${tag} row ${r} (${cur.join("")}) is not a ${spec.mode} step from ${prev.join("")}`);
      if (!fit) continue;
      const rl = fin.get(`D${tag}u${r}`);
      if (rl) fact(s.id, rl.text.replace(/\s/g, "") === fmtRule(fit.p), `D${tag} row ${r} rule label "${rl.text}" ≠ ${fmtRule(fit.p)}`);
      // the ring: when row r appears, the replaced symbol of row r-1 is the one ringed
      const log = s.ringLog.find((l) => l.appeared.includes(`D${tag}r${r}c0`));
      if (log) fact(s.id, log.marked.includes(`D${tag}r${r - 1}c${fit.i}`) && log.marked.filter((m) => m.startsWith(`D${tag}r`)).length === 1, `D${tag} row ${r}: the ring is not on the replaced symbol (index ${fit.i})`);
    }
    fact(s.id, rows.at(-1).join("") === spec.end, `D${tag} ends at ${rows.at(-1).join("")}, expected ${spec.end}`);
  }
}
// both LMDs of aaab are exactly the two drawn, and they first differ at row 3
{
  const lmds = allLMDs(Q1, "aaab");
  const drawn = ["7a", "7b"].map((t) => sceneById[t === "7a" ? "c07-build2" : "c07-build3"]).map((s, k) => {
    const fin = states[s.id].at(-1); const tag = k ? "7b" : "7a"; const rows = [];
    for (const [id, e] of fin) { const m = new RegExp(`^D${tag}r(\\d+)c(\\d+)$`).exec(id); if (m) ((rows[+m[1]] ??= [])[+m[2]] = e.text); }
    return rows.map((r) => r.join(""));
  });
  fact("c07", lmds.length === 2, `aaab should have exactly 2 LMDs, found ${lmds.length}`);
  fact("c07", drawn.every((d) => lmds.some((l) => l.join() === d.join())), "the drawn LMDs must be the two LMDs of aaab");
  const firstDiff = drawn[0].findIndex((r, i) => r !== drawn[1][i]);
  fact("c07-build4", firstDiff === 3 && drawn[0][3] === "XXXY" && drawn[1][3] === "aXY", "the LMDs should first differ at row 3: XXXY vs aXY");
  const lmdF = allLMDs(FRESH, "ababab");
  fact("c14-build", lmdF.length === 2 && lmdF.some((l) => l.join(" ⇒ ") === "S ⇒ SS ⇒ SSS ⇒ abSS ⇒ ababS ⇒ ababab") && lmdF.some((l) => l.join(" ⇒ ") === "S ⇒ SS ⇒ abS ⇒ abSS ⇒ ababS ⇒ ababab"), "the two LMDs of ababab");
  const txt = (sid) => JSON.stringify(sceneById[sid]);
  fact("c14-build", txt("c14-build").includes("S ⇒ SS ⇒ SSS ⇒ abSS ⇒ ababS ⇒ ababab") && txt("c14-build").includes("S ⇒ SS ⇒ abS ⇒ abSS ⇒ ababS ⇒ ababab"), "c14-build must show both LMDs");
  const l = allLMDs(Q1, "aab")[0], r = ["S", "XY", "Xb", "XXb", "Xab", "aab"];
  fact("c04-name", txt("c04-name").includes(l.join(" ⇒ ")) && txt("c04-name").includes(r.join(" ⇒ ")), "c04-name chains");
  // c04-check: the only leftmost step from AB towards aab is aAB
  const after = allLMDs(CHK04, "aab").map((p) => p[2]);
  fact("c04-check", after.length === 1 && after[0] === "aAB" && sceneById["c04-check"].check.options[sceneById["c04-check"].check.answer] === "`aAB`", "c04-check answer");
}

// ---------- parse trees drawn on the stage ----------
const TREES = {
  "5l": { g: Q1, y: "aab" }, "5r": { g: Q1, y: "aab" }, "5n": { g: Q1, y: "aab" },
  "6a": { g: AMB, y: "id+id*id", val: 14 }, "6b": { g: AMB, y: "id+id*id", val: 20 },
  "7a": { g: Q1, y: "aaab" }, "7b": { g: Q1, y: "aaab" }, "7c": { g: Q1, y: "aaab" }, "7d": { g: Q1, y: "aaab" },
  "8s": { g: SUB, y: "8−3−2", val: 3, nums: true },
  "9a": { g: DANG, y: "iiueu" }, "9b": { g: DANG, y: "iiueu" }, "9m": { g: MO, y: "iiueu" },
  "11p": { g: G("A -> B C", "B -> b", "C -> D E", "D -> d", "E -> e"), y: "bde" },
};
const builtTrees = {};
function evalTree(n, vals) {
  if (!n.kids.length) return n.lab === "id" ? vals.shift() : Number(n.lab);
  if (n.kids.length === 1) return evalTree(n.kids[0], vals);
  if (n.kids[0].lab === "(") return evalTree(n.kids[1], vals);
  const a = evalTree(n.kids[0], vals), op = n.kids[1].lab, b = evalTree(n.kids[2], vals);
  return { "+": a + b, "*": a * b, "−": a - b, "^": a ** b }[op];
}
for (const s of scenes) {
  if (s.stage.kind !== "elements") continue;
  const fin = states[s.id].at(-1);
  const tags = new Set([...fin.keys()].map((id) => /^T(\w+?)_r\d*$/.exec(id)?.[1]).filter(Boolean));
  for (const tag of tags) {
    const spec = TREES[tag];
    if (!spec) { err(s.id, `tree T${tag} has no spec in verify`); continue; }
    const nodes = new Map([...fin].filter(([id]) => id.startsWith(`T${tag}_r`)).map(([id, e]) => [id, { id, lab: e.text, x: e.x, y: e.y, vis: e.visible, kids: [] }]));
    for (const [a, b] of arrowsAt[s.id]) if (nodes.has(a) && nodes.has(b)) nodes.get(a).kids.push(nodes.get(b));
    for (const n of nodes.values()) {
      n.kids.sort((p, q) => p.x - q.x);
      fact(s.id, n.vis, `tree node ${n.id} never shown`);
      // children follow the path order (T<tag>_r<path><i>)
      n.kids.forEach((k, i) => fact(s.id, k.id === `${n.id}${i}`, `tree ${tag}: child order at ${n.id}`));
      if (n.kids.length) {
        const ok = spec.g.prods.some((p) => p.lhs === n.lab && p.rhs.length === n.kids.length && p.rhs.every((x, i) => x === n.kids[i].lab || (spec.nums && x === "num" && /^\d+$/.test(n.kids[i].lab))));
        fact(s.id, ok, `tree ${tag}: ${n.lab} → ${n.kids.map((k) => k.lab).join(" ")} is not a production`);
        n.kids.forEach((k) => fact(s.id, k.y > n.y, `tree ${tag}: child ${k.id} not below its parent`));
      } else fact(s.id, !spec.g.nts.has(n.lab), `tree ${tag}: leaf ${n.lab} is a non-terminal`);
    }
    const rootN = nodes.get(`T${tag}_r`);
    fact(s.id, rootN?.lab === spec.g.start, `tree ${tag}: root must be ${spec.g.start}`);
    const leaves = [...nodes.values()].filter((n) => !n.kids.length).sort((p, q) => p.x - q.x).map((n) => n.lab).join("");
    fact(s.id, leaves === spec.y, `tree ${tag}: yield ${leaves} ≠ ${spec.y}`);
    if (spec.val !== undefined) fact(s.id, evalTree(rootN, [2, 3, 4]) === spec.val, `tree ${tag}: value ${evalTree(rootN, [2, 3, 4])} ≠ ${spec.val}`);
    const shape = (n) => n.lab + (n.kids.length ? "(" + n.kids.map(shape).join(",") + ")" : "");
    builtTrees[`${s.id}/${tag}`] = shape(rootN);
  }
}
// trees that must differ / match
fact("c06-build", builtTrees["c06-build/6a"] !== builtTrees["c06-build/6b"], "trees A and B must differ");
fact("c07-build4", builtTrees["c07-build4/7c"] !== builtTrees["c07-build4/7d"] && builtTrees["c07-build4/7c"] === builtTrees["c07-build2/7a"] && builtTrees["c07-build4/7d"] === builtTrees["c07-build3/7b"], "c07-build4 must show the two trees of builds 2 and 3");
fact("c05-build2", builtTrees["c05-build1/5l"] === builtTrees["c05-build2/5r"] && builtTrees["c05-name/5n"] === builtTrees["c05-build1/5l"], "LMD and RMD of aab must grow the same tree");
fact("c09-build1", builtTrees["c09-build1/9a"] !== builtTrees["c09-build1/9b"], "dangling-else trees must differ");
// value labels match the trees
{
  const fin = states["c06-build"].at(-1);
  fact("c06-build", fin.get("va").text.endsWith("= 14") && fin.get("vb").text.endsWith("= 20"), "value labels must say 14 and 20");
  fact("c08-build3", states["c08-build3"].at(-1).get("v").text === "(8 − 3) − 2 = 3" && 8 - (3 - 2) === 7, "8 − 3 − 2 labels");
}
// the tree stage (E/T/F)
{
  const t = data.trees.etf;
  const toNode = (n) => ({ lab: n.label, kids: (n.children ?? []).map(toNode) });
  const rootN = toNode(t);
  let ok = true;
  const yieldOf = (n) => (n.kids.length ? n.kids.map(yieldOf).join("") : n.lab);
  const check = (n) => { if (!n.kids.length) return; if (!ETF.prods.some((p) => p.lhs === n.lab && p.rhs.join(" ") === n.kids.map((k) => k.lab).join(" "))) ok = false; n.kids.forEach(check); };
  check(rootN);
  fact("c08-build2", ok && yieldOf(rootN) === "id+id*id" && evalTree(rootN, [2, 3, 4]) === 14, "the E/T/F tree must be a valid tree for id + id * id with value 14");
}

// ---------- PDAs ----------
// moves: [state, read ('ε' or symbol), pop, next, push written top-first as a token list]
const PDA_ANBN = { start: "q0", accept: ["q2"], init: ["Z0"], moves: [
  ["q0", "a", "Z0", "q0", ["a", "Z0"]], ["q0", "a", "a", "q0", ["a", "a"]], ["q0", "b", "a", "q1", []],
  ["q1", "b", "a", "q1", []], ["q1", "ε", "Z0", "q2", ["Z0"]]] };
const PDA_ANBN_ES = { start: "q0", accept: [], empty: true, init: ["Z0"], moves: [
  ["q0", "a", "Z0", "q0", ["a", "Z0"]], ["q0", "a", "a", "q0", ["a", "a"]], ["q0", "b", "a", "q1", []],
  ["q1", "b", "a", "q1", []], ["q1", "ε", "Z0", "q1", []]] };
// every symbol of these grammars yields at least one terminal, so a stack longer than the input can be pruned
const fromGrammar = (g) => ({ start: "q", accept: [], empty: true, prune: true, init: [g.start], moves: [
  ...g.prods.map((p) => ["q", "ε", p.lhs, "q", p.rhs]), ...g.terms.map((a) => ["q", a, a, "q", []])] });
const PDA_Q3 = fromGrammar(Q3);
const PDA_FRESH = fromGrammar(FRESH);
// One step. A config is { q, inp: token[], stack: token[] (top at the END = right) }.
function stepPDA(M, c) {
  const out = [];
  const top = c.stack.at(-1);
  M.moves.forEach((m, k) => {
    const [q, rd, pop, nq, push] = m;
    if (q !== c.q || pop !== top) return;
    if (rd !== "ε" && c.inp[0] !== rd) return;
    const stack = [...c.stack.slice(0, -1), ...[...push].reverse()];
    out.push({ c: { q: nq, inp: rd === "ε" ? c.inp : c.inp.slice(1), stack }, k });
  });
  return out;
}
function accepts(M, w, bound = 40) {
  const seenC = new Set();
  const stack = [{ q: M.start, inp: w, stack: [...M.init] }];
  while (stack.length) {
    const c = stack.pop();
    const key = `${c.q}|${c.inp.join("")}|${c.stack.join(" ")}`;
    if (seenC.has(key) || c.stack.length > bound || (M.prune && c.stack.length > c.inp.length)) continue;
    seenC.add(key);
    if (!c.inp.length && (M.empty ? !c.stack.length : M.accept.includes(c.q))) return true;
    for (const { c: n } of stepPDA(M, c)) stack.push(n);
  }
  return false;
}
const parseID = (t) => { const [q, inp, st] = t.slice(1, -1).split(", "); return { q, inp: inp === "ε" ? [] : [...inp], stack: st === "ε" ? [] : st.match(/Z0|./g) }; };
const sameC = (a, b) => a.q === b.q && a.inp.join("") === b.inp.join("") && a.stack.join(" ") === b.stack.join(" ");
// languages
{
  const anbnOK = allStrings(["a", "b"], 8).every((w) => accepts(PDA_ANBN, w) === (w.length > 0 && w.join("") === "a".repeat(w.length / 2) + "b".repeat(w.length / 2)));
  fact("c12-build2", anbnOK, "the final-state PDA must accept exactly aⁿbⁿ (n ≥ 1) up to length 8");
  const esOK = allStrings(["a", "b"], 8).every((w) => accepts(PDA_ANBN_ES, w) === accepts(PDA_ANBN, w));
  fact("c12-name2", esOK, "the empty-stack variant must accept the same strings");
  fact("c12-build1", !accepts(PDA_ANBN, [..."aab"]), "aab must be rejected");
  const q3OK = allStrings(["(", ")"], 10).every((w) => accepts(PDA_Q3, w) === inL(Q3, w));
  fact("c13-build2", q3OK, "the one-state PDA must accept exactly L(S → (S)S | ()) up to length 10");
  for (const w of ["()", "(())()"]) fact("c13-build1", inL(Q3, [...w]) && accepts(PDA_Q3, [...w]), `${w} must be in L and accepted`);
  for (const w of ["()()", "(())"]) {
    fact("c13-build1", !inL(Q3, [...w]), `${w} must not be in L(Q3)`);
    // a plain bracket counter would accept it
    let d = 0, ok = true; for (const ch of w) { d += ch === "(" ? 1 : -1; if (d < 0) ok = false; }
    fact("c13-build1", ok && d === 0, `${w} must be balanced (a counter accepts it)`);
  }
  fact("c14-check", PDA_FRESH.moves.length === 5, `fresh PDA has ${PDA_FRESH.moves.length} moves, not 5`);
  const freshOK = allStrings(["a", "b"], 8).every((w) => accepts(PDA_FRESH, w) === inL(FRESH, w));
  fact("c14-exam", freshOK, "the fresh PDA must accept exactly L(S → SS | aSb | ab) up to length 8");
}
// every drawn snapshot chain
const TRACES = {
  "12t": { M: PDA_ANBN, input: "aabb", accept: "final" },
  "13a": { M: PDA_Q3, input: "(())()" },
  "13b": { M: PDA_Q3, input: "(())()", accept: "empty" },
};
const moveText = (m) => `${m[1]}, ${m[2]} / ${m[4].join("") || "ε"}`;
for (const s of scenes) {
  if (s.stage.kind !== "elements") continue;
  const fin = states[s.id].at(-1);
  const tags = new Set([...fin.keys()].map((id) => /^I(\w+?)\d+$/.exec(id)?.[1]).filter((t) => t && TRACES[t]));
  for (const tag of tags) {
    const spec = TRACES[tag];
    const rows = [];
    for (const [id, e] of fin) { const m = new RegExp(`^I${tag}(\\d+)$`).exec(id); if (m) rows[+m[1]] = { c: parseID(e.text), mv: fin.get(`I${tag}m${m[1]}`)?.text }; }
    for (let i = 1; i < rows.length; i++) {
      const nexts = stepPDA(spec.M, rows[i - 1].c);
      const hit = nexts.find((n) => sameC(n.c, rows[i].c));
      fact(s.id, !!hit, `trace ${tag} row ${i} is not one move from row ${i - 1}`);
      if (!hit) continue;
      const m = spec.M.moves[hit.k];
      if (spec.M === PDA_Q3) fact(s.id, rows[i].mv?.startsWith(String(hit.k + 1)), `trace ${tag} row ${i}: label "${rows[i].mv}" should name move ${hit.k + 1}`);
      else fact(s.id, rows[i].mv === moveText(m), `trace ${tag} row ${i}: label "${rows[i].mv}" ≠ ${moveText(m)}`);
    }
    const last = rows.at(-1).c;
    if (spec.accept === "final") fact(s.id, !last.inp.length && spec.M.accept.includes(last.q), `trace ${tag} should end accepted by final state`);
    if (spec.accept === "empty") fact(s.id, !last.inp.length && !last.stack.length, `trace ${tag} should end with input and stack empty`);
    // the live picture after each reveal: visible stack cells spell the newest visible row's stack, tape consumption matches
    states[s.id].forEach((st, ri) => {
      const visRows = rows.map((_, i) => i).filter((i) => st.get(`I${tag}${i}`).visible);
      const cur = rows[visRows.at(-1)].c;
      const cells = [...st.values()].filter((e) => e.visible && new RegExp(`^K${tag}p\\d+_`).test(e.id)).sort((a, b) => a.x - b.x).map((e) => e.text);
      fact(s.id, cells.join(" ") === cur.stack.join(" "), `reveal ${ri + 1}: stack cells "${cells.join("")}" ≠ row stack "${cur.stack.join("")}"`);
      const tape = [...st.values()].filter((e) => new RegExp(`^P${tag}t\\d+$`).test(e.id));
      const used = tape.filter((e) => e.visited || e.tone === "muted").length;
      fact(s.id, used === spec.input.length - cur.inp.length, `reveal ${ri + 1}: ${used} tape symbols used, row says ${spec.input.length - cur.inp.length}`);
      fact(s.id, tape.map((e) => e.text).join("") === spec.input, `tape of ${tag} must spell ${spec.input}`);
      if (st.has(`Q${tag}`)) fact(s.id, st.get(`Q${tag}`).text === cur.q, `reveal ${ri + 1}: state box ${st.get(`Q${tag}`).text} ≠ ${cur.q}`);
    });
  }
}
// c12-build1: the pile without snapshot rows
{
  const st = states["c12-build1"];
  st.forEach((m, ri) => {
    const n = [...m.values()].filter((e) => /^P12t\d$/.test(e.id) && e.visited).length;
    let c = { q: "q0", inp: [..."aabb"], stack: ["Z0"] };
    for (let k = 0; k < n; k++) c = stepPDA(PDA_ANBN, c).find((x) => x.c.inp.length === c.inp.length - 1).c;
    const cells = [...m.values()].filter((e) => e.visible && /^K12p/.test(e.id)).sort((a, b) => a.x - b.x).map((e) => e.text);
    fact("c12-build1", cells.join(" ") === c.stack.join(" "), `reveal ${ri + 1}: pile ${cells.join("")} ≠ ${c.stack.join("")}`);
  });
}
// c12 checks and side facts
{
  const one = stepPDA(PDA_ANBN, { q: "q0", inp: [..."abb"], stack: ["Z0", "a"] }).find((x) => x.k === 1).c;
  fact("c12-check", one.stack.join("") === "Z0aa" && sceneById["c12-check"].check.options[0] === "`Z0aa`" && sceneById["c12-check"].check.answer === 0, "c12-check: Z0a + a,a/aa = Z0aa");
  let c = { q: "q0", inp: [..."aabb"], stack: ["Z0"] };
  const path = [];
  while (true) { const n = stepPDA(PDA_ANBN_ES, c); if (!n.length) break; c = n[0].c; path.push(c); }
  fact("c12-name2", c.q === "q1" && !c.inp.length && !c.stack.length, "empty-stack run on aabb should end (q1, ε, ε)");
  let r = { q: "q0", inp: [..."aab"], stack: ["Z0"] };
  while (true) { const n = stepPDA(PDA_ANBN, r); if (!n.length) break; r = n[0].c; }
  fact("c12-build1", r.q === "q1" && r.stack.join("") === "Z0a" && !r.inp.length, "aab should stop at (q1, ε, Z0a)");
  // push order of S → (S)S and the c13 check
  const pushed = stepPDA(PDA_Q3, { q: "q", inp: [..."(())()"], stack: ["S"] })[0].c.stack.join("");
  const fin = states["c13-build3"].at(-1);
  const slots = ["sl0", "sl1", "sl2", "sl3"].map((sl) => [...fin.values()].find((e) => e.type === "char" && e.x === fin.get(sl).x && e.y === fin.get(sl).y && e.visible)?.text).join("");
  fact("c13-build3", pushed === "S)S(" && slots === "S)S(" && fin.get("res").text.endsWith("S)S("), `push order: simulator ${pushed}, stage ${slots}`);
  const g = G("S -> a S b | a b");
  const after = stepPDA(fromGrammar(g), { q: "q", inp: [..."aabb"], stack: ["S"] })[0].c.stack.join("");
  fact("c13-check", after === "bSa" && sceneById["c13-check"].check.options[sceneById["c13-check"].check.answer] === "`bSa`", `c13-check: simulator gives ${after}`);
  // c14 exam trace, read from its code lines
  const f = states["c14-exam"].at(-1);
  const ids = ["t1", "t2", "t3"].flatMap((id) => [...f.get(id).text.matchAll(/\((q), ([^,]+), ([^)\s]+)\)/g)].map((m) => parseID(m[0])));
  let okT = ids.length === 8 && sameC(ids[0], { q: "q", inp: [..."abab"], stack: ["S"] });
  for (let i = 1; i < ids.length; i++) okT &&= stepPDA(PDA_FRESH, ids[i - 1]).some((n) => sameC(n.c, ids[i]));
  fact("c14-exam", okT && !ids.at(-1).inp.length && !ids.at(-1).stack.length, "c14-exam trace of abab must be a valid accepting run");
  const mvTxt = f.get("m").text;
  fact("c14-exam", PDA_FRESH.moves.every((m) => mvTxt.includes(`${m[1]},${m[2]}/${m[4].join("") || "ε"}`)), "c14-exam move list must match the construction");
  // q3 machine in data and the c13-build2 list
  const q3Lab = data.machines.q3.edges[0][1];
  fact("c13-exam", PDA_Q3.moves.every((m) => q3Lab.includes(`${m[1]},${m[2]}/${m[4].join("") || "ε"}`)), "q3 diagram label must list all four moves");
  const b2 = states["c13-build2"].at(-1);
  fact("c13-build2", PDA_Q3.moves.every((m, k) => b2.get(`m${k + 1}`).text.replace(/\s+/g, " ").endsWith(moveText(m))), "c13-build2 move list must match the construction (in order)");
  const an = data.machines.anbn.edges.map((e) => e[1]).join(" · ");
  fact("c12-name1", PDA_ANBN.moves.every((m) => an.includes(`${m[1]},${m[2]}/${m[4].join("") || "ε"}`)), "aⁿbⁿ diagram labels must list all five moves");
}
// table and course quotes
{
  const t = data.tables.parts;
  const cell = (h, c) => t.rows.find((r) => r.head === h).cells[t.cols.indexOf(c)];
  fact("c02-name", cell("V", "Q1") === "{ S, X, Y }" && cell("T", "Q1") === "{ a, b }" && cell("P", "Q1") === String(Q1.prods.length) && cell("S", "Q1") === Q1.start, "c02-name table matches the Q1 grammar");
  try {
    const pdf = execFileSync("pdftotext", ["-layout", join(root, "sources/assessments/CD Contest 1 Subjective_2023.pdf"), "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
    fact("c07-why", /Prove that the following grammar is ambiguous/.test(pdf) && /X → XX \| a/.test(pdf) && /\(5 Marks\)/.test(pdf), "Contest 1 Q1 wording");
    fact("c13-why", /Construct a Pushdown Automaton \(PDA\) that accepts the language generated by the given context-free grammar \(CFG\)/.test(pdf) && /S→ \(S\) S \| \(\)/.test(pdf) && /\(4 Marks\)/.test(pdf), "Contest 1 Q3 wording");
    const midA = execFileSync("pdftotext", ["-layout", join(root, "sources/assessments/CD MidSem 2026 Written Set A.docx.pdf"), "-"], { encoding: "utf8" });
    fact("c08-exam", /expr : expr '\+' term/.test(midA) && /term : term '\*' pow/.test(midA) && /Exponentiation Operator/.test(midA), "Mid-Sem A Q2 wording");
    const midB = execFileSync("pdftotext", ["-layout", join(root, "sources/assessments/CD MidSem 2026 Written Set B_2023.pdf"), "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
    fact("c09-exam", /Consider the unambiguous if-else grammar\. statement → matched \| open/.test(midB) && /Using left factoring, we restate these rules/.test(midB), "Re-Mid B Q1 wording");
  } catch (e) {
    warn("sources", `pdftotext unavailable, quote checks skipped (${e.message.split("\n")[0]})`);
  }
}

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "grammar": /\bgrammars?\b/i,
  "non-terminal": /\bnon-terminals?\b/i,
  "terminal": /(?<!non-)\bterminals?\b/i,
  "production": /\bproductions?\b/i,
  "start symbol": /\bstart symbols?\b/i,
  "context-free grammar": /\bcontext-free\b|\bCFGs?\b/,
  "derivation": /\bderivations?\b/i,
  "sentential form": /\bsentential forms?\b/i,
  "sentence": /\bsentences?\b/i,
  "language of the grammar": /\blanguage of (?:a|the) grammar\b|\bL\(G\)/i,
  "leftmost derivation": /\bleftmost derivations?\b|\bLMDs?\b/,
  "rightmost derivation": /\brightmost derivations?\b|\bRMDs?\b/,
  "parse tree": /\bparse trees?\b/i,
  "root": /\broots?\b/i,
  "leaf": /\bleaf\b|\bleaves\b/i,
  "yield": /\byields?\b/i,
  "ambiguous grammar": /\bambiguous(?: grammars?)?\b|\bambiguity\b/i,
  "witness": /\bwitness(?:es)?\b/i,
  "precedence": /\bprecedence\b/i,
  "associativity": /\bassociativ(?:ity|e)\b/i,
  "left recursion": /\bleft[- ]recursi(?:on|ve)\b/i,
  "right recursion": /\bright[- ]recursi(?:on|ve)\b/i,
  "dangling else": /\bdangling[- ]else\b/i,
  "matched statement": /\bmatched statements?\b/i,
  "unmatched statement": /\bunmatched statements?\b/i,
  "direct left recursion": /\bdirect left recursion\b/i,
  "indirect left recursion": /\bindirect left recursion\b/i,
  "left factoring": /\bleft[- ]factor(?:ing|ed)?\b/i,
  "Chomsky Normal Form": /\bChomsky Normal Form\b|\bCNF\b/,
  "ε-production": /[εΛ]-productions?/,
  "unit production": /\bunit productions?\b/i,
  "useless symbol": /\buseless symbols?\b/i,
  "state": /\bstates?\b/i,
  "stack": /\bstacks?\b/i,
  "pushdown automaton": /\bpushdown automat(?:on|a)\b|\bPDAs?\b/i,
  "bottom marker": /\bbottom marker\b/i,
  "instantaneous description": /\binstantaneous descriptions?\b|\bIDs?\b/,
  "acceptance by final state": /\bacceptance by final state\b|\bfinal[- ]state\b/i,
  "acceptance by empty stack": /\bacceptance by empty stack\b|\bempty[- ]stack\b/i,
  "expand move": /\bexpand moves?\b/i,
  "match move": /\bmatch moves?\b/i,
  "CFG–PDA equivalence": /CFG[–-]PDA equivalence/,
};
for (const k of Object.keys(walk.glossary)) if (!TERMS[k]) err("glossary", `no lint pattern for "${k}"`);
for (const k of Object.keys(TERMS)) if (!walk.glossary[k]) err("glossary", `term "${k}" missing from glossary`);

const MARK_RE = /\*\*(.+?)\*\*|==(.+?)==|\+\+(.+?)\+\+|!!(.+?)!!|\[\[(.+?)\]\]/g;
const plain = (t) => t.replace(/\*\*|==|\+\+|!!|\[\[|\]\]|`/g, "");
const words = (t) => plain(t).split(/\s+/).filter((w) => /[\p{L}\p{N}εΣ]/u.test(w)).length;
const stageText = (s) => {
  const st = s.stage;
  if (st.kind === "elements") return st.items.map((e) => e.text);
  if (st.kind === "table") { const t = data.tables[st.ref]; return [...t.cols, ...t.rows.flatMap((r) => [r.head, ...r.cells])]; }
  if (st.kind === "automaton") return data.machines[st.ref].edges.map((e) => e[1]);
  return [];
};
const allText = (s) => {
  const parts = [s.title, ...(s.reveals || []).flatMap((r) => [r.text, r.hinglish || ""]), ...stageText(s)];
  for (const r of s.reveals || []) for (const m of r.moves || []) { if (m.do === "set") parts.push(m.text); if (m.do === "arrow" && m.label) parts.push(m.label); }
  if (s.check) parts.push(s.check.prompt, ...(s.check.options || []), s.check.why, ...Object.values(s.check.wrong || {}));
  return parts.join("\n");
};

const namedAt = {};
const order = Object.fromEntries(scenes.map((s, i) => [s.id, i]));
scenes.forEach((s) => {
  (s.reveals || []).forEach((r, ri) => {
    for (const m of r.text.matchAll(/\*\*(.+?)\*\*/g)) {
      const bt = m[1].toLowerCase();
      const term = Object.keys(TERMS).find((k) => [k, k + "s", k + "es"].map((x) => x.toLowerCase()).includes(bt))
        ?? Object.keys(TERMS).find((k) => new RegExp("^(?:" + TERMS[k].source + ")$", "i").test(m[1]));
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
      if (s.stage.kind === "elements") for (const e of s.stage.items) if (!e.hidden && g.test(e.text)) { g.lastIndex = 0; err(s.id, `initial stage element ${e.id} shows "${term}" before it is named`); }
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
    if (s.stage.kind === "elements") for (const e of s.stage.items) if (e.tone === "look" && e.text.includes(ans)) err(s.id, `stage highlights the answer (${e.id})`);
  }
  for (const r of s.reveals || []) for (const sent of plain(r.text).split(/(?<=[.!?])\s+/)) {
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
  const firstCheck = kinds.indexOf("check");
  if (firstCheck >= 0 && (firstCheck < kinds.indexOf("build") || (!isRecap && firstCheck < kinds.indexOf("name")))) err(c.id, "Check before Build/Name-it");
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
console.log(`stages: ${Object.entries(scenes.reduce((a, s) => ((a[s.stage.kind] = (a[s.stage.kind] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`checks + try-its: ${interactive}/${scenes.length} = ${(share * 100).toFixed(1)}%`);
console.log(`words per explanation scene: min ${Math.min(...wordsAll)}, max ${Math.max(...wordsAll)}, mean ${(wordsAll.reduce((a, b) => a + b, 0) / wordsAll.length).toFixed(0)}`);
console.log(`(a) schema + layout: ${counts.a} scenes simulated reveal by reveal`);
console.log(`(b) facts recomputed: ${counts.b}`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
