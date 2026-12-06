// Verifies lessons/b01-foundations/walk.json (walkthrough v2).
//   node lessons/b01-foundations/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7, ids, move references, layout overlap;
// (b) recomputes every factual answer (tokens, regex matches, sets, check answers);
// (c) lints the text rules of spec §3–§4.
// Exit code 1 if any error. Warnings do not fail.
//
// Layout convention: stage box 1000 x 600, (x, y) is the element's CENTRE.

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

// Simulate every scene, reveal by reveal. Returns per-reveal states for later checks.
const finalStates = {};
for (const s of scenes) {
  const w = s.id;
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
    const ok = { tokenizer: () => typeof g.start === "string", regex: () => typeof g.pattern === "string" && Array.isArray(g.tests), dfa: () => g.ref && g.start !== undefined, grammar: () => g.ref && g.tab };
    if (!ok[g.kind] || !ok[g.kind]()) err(w, `bad widget ${JSON.stringify(g)}`);
  }
  const stage = s.stage;
  if (!stage || stage.kind !== "elements") { if (stage?.kind) continue; err(w, "stage missing"); continue; }
  const els = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!EL_TYPES.includes(el.type)) err(w, `${el.id}: bad type ${el.type}`);
    if (el.tone && !TONES.includes(el.tone)) err(w, `${el.id}: bad tone ${el.tone}`);
    if (typeof el.text !== "string") err(w, `${el.id}: text must be a string`);
    if (typeof el.x !== "number" || typeof el.y !== "number") err(w, `${el.id}: x, y must be numbers`);
    els.set(el.id, { ...el, visible: !el.hidden });
  }
  const filled = new Set();
  const need = (id, ctx) => { if (!els.has(id)) err(w, `${ctx} references missing element "${id}"`); return els.get(id); };
  const checkState = (label) => {
    const vis = [...els.values()].filter((e) => e.visible && !(e.type === "slot" && filled.has(e.id)));
    for (const e of vis) {
      const r = rect(e);
      if (r.x0 < 0 || r.x1 > 1000 || r.y0 < 0 || r.y1 > 600) err(w, `${label}: ${e.id} leaves the 1000x600 stage (${r.x0.toFixed(0)},${r.y0.toFixed(0)})–(${r.x1.toFixed(0)},${r.y1.toFixed(0)})`);
      const [wd, , need] = sizeOf(e);
      if (need > wd) err(w, `${label}: text of ${e.id} ("${e.text}") is wider than its w=${wd}`);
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
  });
  finalStates[w] = els;
}
counts.a = scenes.length;

// =====================================================================
// (b) FACTS
// =====================================================================
const KEYWORDS = new Set(["if", "then", "else", "while", "int"]);
const RELOP = { "<=": "LE", ">=": "GE", "<>": "NE", "<": "LT", ">": "GT", "==": "EQ" };
// Small lexer: keyword priority, longest match, whitespace dropped.
function lex(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    let m;
    if ((m = /^\s+/.exec(rest))) { i += m[0].length; continue; }
    if ((m = /^[A-Za-z][A-Za-z0-9]*/.exec(rest))) out.push({ lexeme: m[0], token: KEYWORDS.has(m[0]) ? m[0] : "id" });
    else if ((m = /^[0-9]+(\.[0-9]+)?(E[+-]?[0-9]+)?/.exec(rest))) out.push({ lexeme: m[0], token: "num" });
    else if ((m = /^"[^"\n]*"/.exec(rest))) out.push({ lexeme: m[0], token: "literal" });
    else if ((m = /^(<=|>=|<>|==|<|>)/.exec(rest))) out.push({ lexeme: m[0], token: "relop", attr: RELOP[m[0]] });
    else if (rest[0] === "=") { m = ["="]; out.push({ lexeme: "=", token: "assign" }); }
    else if (rest[0] === "+") { m = ["+"]; out.push({ lexeme: "+", token: "add" }); }
    else if (rest[0] === ";") { m = [";"]; out.push({ lexeme: ";", token: "semi" }); }
    else return { tokens: out, error: { at: i, char: rest[0] } };
    i += m[0].length;
  }
  return { tokens: out, error: null };
}
// Tiny parser + type checker for: "int id ;" declarations and "id = term (+ term)* ;?" assignments.
function analyse(src, env = {}) {
  const { tokens, error } = lex(src);
  if (error) return { phase: "lexical", detail: `no pattern matches '${error.char}'` };
  const types = { ...env };
  let p = 0;
  const peek = () => tokens[p]?.token;
  const eat = (t) => (peek() === t ? tokens[p++] : null);
  const stmts = [];
  while (p < tokens.length) {
    if (eat("int")) {
      const id = eat("id");
      if (!id || !eat("semi")) return { phase: "syntax", detail: "bad declaration" };
      types[id.lexeme] = "int";
      continue;
    }
    const lhs = eat("id");
    if (!lhs || !eat("assign")) return { phase: "syntax", detail: `unexpected ${tokens[p]?.lexeme ?? "end"}` };
    const terms = [];
    const term = () => tokens[p] && ["id", "num", "literal"].includes(peek()) ? tokens[p++] : null;
    let t = term();
    if (!t) return { phase: "syntax", detail: "expression expected" };
    terms.push(t);
    while (eat("add")) { t = term(); if (!t) return { phase: "syntax", detail: "term expected after +" }; terms.push(t); }
    if (!eat("semi") && p < tokens.length) return { phase: "syntax", detail: `missing ; before ${tokens[p].lexeme}` };
    stmts.push({ lhs, terms });
  }
  const typeOf = (t) => (t.token === "num" ? "int" : t.token === "literal" ? "text" : types[t.lexeme] ?? "int");
  for (const { lhs, terms } of stmts) {
    const ts = terms.map(typeOf);
    if (ts.some((x) => x !== ts[0])) return { phase: "semantic", detail: `cannot combine ${ts.join(" + ")}` };
    if ((types[lhs.lexeme] ?? ts[0]) !== ts[0]) return { phase: "semantic", detail: `${types[lhs.lexeme]} = ${ts[0]}` };
  }
  return { phase: null };
}
const full = (re) => new RegExp("^(?:" + re + ")$");
const matches = (re, s) => full(re).test(s);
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
const LINE = "newval = oldval + 12";
const anchor = lex(LINE);
fact("anchor", !anchor.error && anchor.tokens.map((t) => t.token).join(" ") === "id assign id add num", "anchor tokens should be id assign id add num");

// Character tapes: groups must reproduce the lexer's lexemes, spaces must vanish, kind labels must match.
for (const s of scenes) {
  const items = s.stage?.items || [];
  const chars = items.filter((e) => /^ch\d+$/.test(e.id)).sort((a, b) => +a.id.slice(2) - +b.id.slice(2));
  if (!chars.length) continue;
  const line = chars.map((e) => (e.text === "·" ? " " : e.text)).join("");
  const lx = lex(line);
  fact(s.id, !lx.error, `tape line "${line}" does not tokenise`);
  const groups = s.reveals.flatMap((r) => (r.moves || []).filter((m) => m.do === "group"));
  const byId = Object.fromEntries(items.map((e) => [e.id, e]));
  const grouped = groups.map((g) => ({ text: g.ids.map((id) => byId[id].text).join(""), chip: byId[g.into].text }));
  fact(s.id, grouped.every((g) => g.text === g.chip), `a group's characters do not spell its chip: ${JSON.stringify(grouped)}`);
  fact(s.id, JSON.stringify(grouped.map((g) => g.chip)) === JSON.stringify(lx.tokens.map((t) => t.lexeme)), `groups ${grouped.map((g) => g.chip)} ≠ lexemes ${lx.tokens.map((t) => t.lexeme)}`);
  const hidden = s.reveals.flatMap((r) => (r.moves || []).filter((m) => m.do === "hide").flatMap((m) => m.ids));
  const spaces = chars.filter((e) => e.text === "·").map((e) => e.id);
  fact(s.id, spaces.every((id) => hidden.includes(id)) && hidden.filter((id) => /^ch/.test(id)).every((id) => spaces.includes(id)), "exactly the spaces must be hidden");
  const labels = items.filter((e) => /^tk\d$/.test(e.id));
  if (labels.length) fact(s.id, labels.map((e) => e.text).join(" ") === lx.tokens.map((t) => t.token).join(" "), `kind labels ${labels.map((e) => e.text)} ≠ tokens`);
  const cl = items.find((e) => e.id === "chars-lbl");
  if (cl) fact(s.id, cl.text === `${line.length} characters`, `label says "${cl.text}", line has ${line.length}`);
  if (/\b20 separate characters\b/.test(allText(s))) fact(s.id, line.length === 20, "text says 20 characters");
}
// ⟨token, attribute⟩ pairs with symbol-table numbering.
function pairs(src) {
  const table = [];
  return lex(src).tokens.map((t) => {
    if (t.token === "id") { if (!table.includes(t.lexeme)) table.push(t.lexeme); return { ...t, attr: String(table.indexOf(t.lexeme) + 1) }; }
    if (t.token === "num") return { ...t, attr: t.lexeme };
    if (t.token === "relop") return t;
    return { ...t, attr: null };
  });
}
const P = pairs(LINE);
{
  const sid = "c04-build2";
  const shown = [0, 1, 2, 3, 4].map((i) => finalText(sid, "pr" + i));
  const want = P.map((t) => (t.attr ? `⟨${t.token}, ${t.attr}⟩` : `⟨${t.token}⟩`));
  fact(sid, JSON.stringify(shown) === JSON.stringify(want), `pairs ${shown} ≠ ${want}`);
  fact(sid, finalText(sid, "st1") === "1 · newval" && finalText(sid, "st2") === "2 · oldval", "symbol table rows");
  const stream = P.map((t) => (t.attr ? `⟨${t.token},${t.attr}⟩` : `⟨${t.token}⟩`)).join(" ");
  shows("c04-exam", stream);
  shows("c14-exam", stream);
  const rows = P.map((t) => [t.lexeme, t.token, t.token === "id" ? `entry ${t.attr}` : t.token === "num" ? t.attr : "—"]);
  rows.forEach((row, r) => row.forEach((c, k) => fact("c04-exam", finalText("c04-exam", "tr" + r + k) === c, `table cell r${r}c${k} should be "${c}"`)));
  // the name scene's attribute for newval is its entry number
  fact("c04-name", finalText("c04-name", "v-att") === P[0].attr && finalText("c04-name", "v-tok") === P[0].token && finalText("c04-name", "v-lex") === P[0].lexeme, "token/lexeme/attribute card for newval");
}
// Scrambled line: tokenises cleanly, five tokens, five ticks; but does not parse.
{
  const sid = "c04-watch", src = finalText(sid, "scr");
  const r = lex(src);
  fact(sid, !r.error && r.tokens.length === 5, "scrambled line should be 5 good tokens");
  fact(sid, analyse(src).phase === "syntax", "scrambled line should fail only in the parser");
  fact(sid, [0, 1, 2, 3, 4].every((i) => finalText(sid, "ok" + i) === "✓"), "five ticks");
}
// Tie-breaks.
{
  const one = (s) => lex(s).tokens.map((t) => `${t.lexeme}:${t.token}`).join(" ");
  fact("c05-build2", one("if") === "if:if", "if is the keyword if");
  fact("c05-build2", one("iffy") === "iffy:id", "iffy is one id");
  fact("c05-build2", one("a <= b") === "a:id <=:relop b:id", "<= is one token");
  fact("c05-exam", lex("<=").tokens[0].attr === "LE", "<= has attribute LE");
  fact("c05-build", matches("[A-Za-z][A-Za-z0-9]*", "count1") && !matches("[A-Za-z][A-Za-z0-9]*", "1count"), "count1 is an id, 1count is not");
  for (const sug of ["iffy <= 10", "if x1 <= 10"]) { shows("c05-try", sug); fact("c05-try", !lex(sug).error, `suggested line "${sug}" should tokenise`); }
  fact("c05-try", sceneById["c05-try"].widget.start === LINE, "tokenizer starts on the instructor line");
  const k = sceneById["c05-check"].check;
  const got = lex("ifx <= 9").tokens.map((t) => t.lexeme);
  const opt = (o) => [...o.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  fact("c05-check", JSON.stringify(opt(k.options[k.answer])) === JSON.stringify(got), `answer should be ${got}`);
  fact("c05-check", k.options.filter((o) => JSON.stringify(opt(o)) === JSON.stringify(got)).length === 1, "exactly one option is right");
}
// Errors: the phase that catches each line.
{
  const phaseOpt = { lexical: "Lexical analyzer", syntax: "Syntax analyzer", semantic: "Semantic analyzer" };
  const want = [["e1", "lexical"], ["e2", "syntax"], ["e3", "semantic"]];
  for (const [id, ph] of want) {
    const src = finalText("c06-build", id);
    const got = analyse(src);
    fact("c06-build", got.phase === ph, `"${src}" is caught by ${got.phase}, not ${ph}`);
    const col = { lexical: 1, syntax: 2, semantic: 3 }[ph];
    const r = id.slice(1);
    fact("c06-build", finalText("c06-build", `c${r}${col}`) === "✗", `row ${r} should fail at column ${col}`);
    for (let c = 1; c < col; c++) fact("c06-build", finalText("c06-build", `c${r}${c}`) === "✓", `row ${r} should pass column ${c}`);
  }
  const k = sceneById["c06-check"].check;
  const got = analyse("n = n + a;", { n: "int", a: "int[5]" });
  fact("c06-check", k.options[k.answer] === phaseOpt[got.phase], `n = n + a is caught by ${got.phase}`);
  fact("c06-exam", analyse("int x; x = \"hi\";").phase === "semantic" && analyse("x = 1 y = 2").phase === "syntax", "exam examples");
  fact("c14-exam", analyse("new@val = 1").phase === "lexical", "new@val is lexical");
}
// Phase knowledge used by checks (Lecture 01 p. 14).
{
  const PH = ["Lexical analyzer", "Syntax analyzer", "Semantic analyzer", "Intermediate code generator", "Code optimizer", "Code generator"];
  const OUT = ["words", "parse tree", "checked tree", "three-address code", "tighter code", "machine code"];
  const k = sceneById["c02-check"].check;
  fact("c02-check", k.options[k.answer] === PH[OUT.indexOf("parse tree")], "the parse tree comes from the syntax analyzer");
  const k3 = sceneById["c03-check"].check;
  fact("c03-check", PH.indexOf("Code optimizer") >= 3 && k3.options[k3.answer].startsWith("Back end"), "optimizer is phase 5, back end");
  fact("c02-exam", finalText("c02-exam", "ro0") === lex(LINE).tokens.map((t) => t.lexeme).join(" | "), "lexical row lists the five lexemes");
}
// Strings and languages.
{
  fact("c07-name", "0110".length === 4 && finalText("c07-name", "len") === "|0110| = 4", "|0110| = 4");
  const sigma = ["0", "1"];
  const k = sceneById["c07-check"].check;
  const truth = [sigma.includes(""), [].length === 0 && [""].length === 0, "".length === 0 && [""].length === 1];
  fact("c07-check", truth.filter(Boolean).length === 1 && truth[k.answer], "exactly the chosen statement is true");
  const lenLabels = finalText("c07-build", "len") === "4 tiles" && finalText("c07-build", "len0") === "0 tiles";
  fact("c07-build", lenLabels, "tile counts");
}
// Languages built from operations.
const L1 = ["a", "b", "c", "d"], L2 = ["1", "2"];
const cat = (A, B) => A.flatMap((a) => B.map((b) => a + b));
const union = (A, B) => [...new Set([...A, ...B])];
{
  const grid = L1.flatMap((a, i) => L2.map((b, j) => finalText("c08-build2", `g${i}${j}`)));
  fact("c08-build2", JSON.stringify(grid) === JSON.stringify(cat(L1, L2)) && grid.length === 8, "grid is L1L2, 8 strings");
  fact("c08-build2", !cat(L1, L2).includes("1a"), "1a is not in L1L2");
  fact("c08-build1", finalText("c08-build1", "res2") === `{ ${union(L1, L2).join(", ")} }` && union(L1, L2).length === 6, "L1 ∪ L2 has 6 strings");
  const k = sceneById["c08-check"].check;
  fact("c08-check", Number(k.options[k.answer]) === cat(["x", "y"], ["0", "1", "2"]).length, "|L1L2| = 6");
  fact("c08-check", Number(k.options[0]) === union(["x", "y"], ["0", "1", "2"]).length, "option 5 is the union size, as the why says");
  fact("c08-exam", cat(L1, L2).length === 8 && union(L1, L2).length === 6, "exam numbers 8 and 6");
}
// Every string over an alphabet up to a length, for language comparisons.
const upTo = (alpha, n) => { let all = [""], layer = [""]; for (let k = 0; k < n; k++) { layer = layer.flatMap((s) => alpha.map((a) => s + a)); all = all.concat(layer); } return all; };
const lang = (re, alpha, n) => upTo(alpha, n).filter((s) => matches(re, s));
const same = (r1, r2, alpha, n = 6) => JSON.stringify(lang(r1, alpha, n)) === JSON.stringify(lang(r2, alpha, n));
{
  const AB = ["a", "b"];
  fact("c08-build1", JSON.stringify(lang("a|b", AB, 4)) === JSON.stringify(["a", "b"]), "a|b = {a, b}");
  fact("c08-build3", ["", "a", "aa", "aaa"].every((s) => matches("a*", s)), "a* has ε, a, aa, aaa");
  fact("c08-build3", ["", "0", "1", "01", "110"].every((s) => matches("(0|1)*", s)), "(0|1)* members shown");
  fact("c08-build3", ["sa0", "sb0"].every((id) => finalText("c08-build3", id) === "ε"), "ε chips");
  fact("c09-build", JSON.stringify(lang("ab*", AB, 3)) === JSON.stringify(["a", "ab", "abb"]), "ab* = {a, ab, abb, …}");
  fact("c09-build", JSON.stringify(lang("(ab)*", AB, 4)) === JSON.stringify(["", "ab", "abab"]), "(ab)* = {ε, ab, abab, …}");
  fact("c09-build", same("ab|c", "(ab)|c", ["a", "b", "c"]), "ab|c = (ab)|c");
  fact("c09-name", same("ab*|c", "(a(b*))|c", ["a", "b", "c"]) && same("ab*|c", "a(b*)|c", ["a", "b", "c"]), "bracketing of ab*|c");
  fact("c09-name", JSON.stringify(lang("ab*|c", ["a", "b", "c"], 3)) === JSON.stringify(["a", "c", "ab", "abb"]), "ab*|c members");
  fact("c09-watch", !matches("ab*", "abab") && finalText("c09-watch", "vl").startsWith("no match"), "ab* rejects abab");
  fact("c09-watch", matches("(ab)*", "abab") && finalText("c09-watch", "vr").startsWith("match"), "(ab)* accepts abab");
  fact("c09-watch", matches("ab*", "ab") && !matches("ab*", "aba"), "trace on ab* fails at the second a");
  const k = sceneById["c09-check"].check;
  const ok = k.options.map((o) => matches("a|b*", o.replace(/`/g, "")));
  fact("c09-check", ok.filter(Boolean).length === 1 && ok[k.answer], `a|b* matches ${ok}`);
  fact("c09-check", k.options.every((o) => matches("(a|b)*", o.replace(/`/g, ""))), "(a|b)* accepts all three, as the why says");
  fact("c09-exam", lang("a(a|b)*", AB, 6).every((s) => s.startsWith("a")) && upTo(AB, 6).filter((s) => s.startsWith("a")).every((s) => matches("a(a|b)*", s)), "a(a|b)* = starts with a");
  fact("c09-exam", lang("(a|b)*a", AB, 6).every((s) => s.endsWith("a")) && upTo(AB, 6).filter((s) => s.endsWith("a")).every((s) => matches("(a|b)*a", s)), "(a|b)*a = ends with a");
  fact("c09-exam", !matches("a(a|b)*", "") && !matches("(a|b)*a", ""), "neither contains ε");
  const D = "0123456789".split("");
  fact("c10-build", same("[0-9]", "0|1|2|3|4|5|6|7|8|9", D, 2), "[0-9] = 0|…|9");
  fact("c10-build", same("[0-9]+", "[0-9][0-9]*", D, 3), "digit⁺ = digit digit*");
  fact("c10-build", same("x?", "x|", ["x"], 3), "x? = x|ε");
  const kk = sceneById["c10-check"].check;
  const star = upTo(["a"], 3).filter((s) => matches("(a)*", s)), plus = upTo(["a"], 3).filter((s) => matches("(a)+", s));
  const hasEps = [plus.includes(""), star.includes(""), plus.includes("") && star.includes("")];
  fact("c10-check", hasEps.filter(Boolean).length === 1 && hasEps[kk.answer], "only L* contains ε for L = {a}");
  fact("c13-build", matches("a*b*", "aaabbb") && matches("a*b*", "aab"), "a*b* accepts both aaabbb and aab");
}
// Identifier and number regexes, in Lex notation.
const ID = "[A-Za-z][A-Za-z0-9]*";
const NUM = "[0-9]+(\\.[0-9]+)?";
const NUMFULL = "[0-9]+(\\.[0-9]+)?(E[+-]?[0-9]+)?";
{
  ["x", "newval", "x1", "1x"].forEach((s, i) => {
    fact("c11-build", finalText("c11-build", "t" + i) === s, `test ${i} is ${s}`);
    fact("c11-build", finalText("c11-build", "v" + i) === (matches(ID, s) ? "✓" : "✗"), `verdict for ${s}`);
  });
  const w = sceneById["c11-try"].widget;
  fact("c11-try", w.pattern === ID, "identifier widget pattern");
  fact("c11-try", !matches(w.pattern, "new_val") && matches("[A-Za-z_][A-Za-z0-9_]*", "new_val"), "adding _ to both brackets makes new_val match");
  const k = sceneById["c11-check"].check;
  const okId = k.options.map((o) => matches(ID, o.replace(/`/g, "")));
  fact("c11-check", okId.filter((x) => !x).length === 1 && !okId[k.answer], `id rejects only the answer: ${okId}`);
  [["12", true], ["0", true], ["3.14", false]].forEach(([s, ok], i) => {
    fact("c12-build1", matches("[0-9]+", s) === ok && finalText("c12-build1", "v" + i) === (ok ? "✓" : "✗"), `digits on ${s}`);
  });
  fact("c12-build1", matches("[0-9]*", ""), "digit* allows the empty string");
  fact("c12-build2", matches(NUM, "3.14") && matches("[0-9]+", "3") && matches("\\.[0-9]+", ".14"), "3.14 = 3 + .14");
  for (const s of ["12", "3.14"]) fact("c12-why", matches(NUM, s), `${s} must match`);
  for (const s of [".5", "12."]) fact("c12-why", !matches(NUM, s), `${s} must not match`);
  fact("c12-name", finalText("c12-name", "lex") === NUM && matches(NUMFULL, "6E4") && !matches(NUM, "6E4"), "Lex form and exponent example");
  fact("c12-watch", !matches(NUM, "12.") && !matches(NUM, ".5") && matches("[0-9]*(\\.[0-9]+)?", "") && finalText("c12-watch", "m3") === "[0-9]*(\\.[0-9]+)?", "near misses");
  const wn = sceneById["c12-try"].widget;
  fact("c12-try", wn.pattern === NUM, "num widget pattern");
  const ext = wn.pattern + "(E[+-]?[0-9]+)?";
  fact("c12-try", matches(ext, "6E4") && !matches(ext, "1E") && !matches(wn.pattern, "6E4"), "adding the exponent turns 6E4 green, 1E stays red");
  const kn = sceneById["c12-check"].check;
  const okN = kn.options.map((o) => matches(NUM, o.replace(/`/g, "")));
  fact("c12-check", okN.filter(Boolean).length === 1 && okN[kn.answer], `num matches ${okN}`);
  fact("c12-exam", finalText("c12-exam", "lex") === NUM, "exam line regex");
  for (const s of ["12", "3.14", "6E4", "1.5E-3", "0.001"]) fact("c14-exam", matches(NUMFULL, s), `full num matches ${s}`);
  for (const s of [".5", "12.", "1E"]) fact("c14-exam", !matches(NUMFULL, s), `full num rejects ${s}`);
  // walk.json shows the Mid-Sem answer exactly
  shows("c12-exam", "[0-9]+(\\.[0-9]+)?");
}

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "compiler": /\bcompil(?:er|ers|ing|es|ed)\b/i,
  "source program": /\bsource programs?\b/i,
  "target program": /\btarget programs?\b/i,
  "phase": /\bphases?\b/i,
  "lexical analyzer": /\blexical analy[sz]ers?\b|\blexers?\b/i,
  "syntax analyzer": /\bsyntax analy[sz]ers?\b|\bparsers?\b/i,
  "parse tree": /\bparse trees?\b/i,
  "semantic analyzer": /\bsemantic analy[sz]ers?\b/i,
  "type checking": /\btype[- ]check/i,
  "intermediate code generator": /\bintermediate code\b/i,
  "three-address code": /\bthree-address code\b/i,
  "code optimizer": /\boptimi[sz](?:er|ers|ation|e|es|ed|ing)\b/i,
  "code generator": /\bcode generat/i,
  "front end": /\bfront end\b/i,
  "back end": /\bback end\b/i,
  "symbol table": /\bsymbol[- ]tables?\b/i,
  "error handler": /\berror handlers?\b/i,
  "token": /\btoken(?:s|ise|ize|ised|ized|izer)?\b/i,
  "lexeme": /\blexemes?\b/i,
  "attribute": /\battributes?\b/i,
  "whitespace": /\bwhite ?space\b/i,
  "pattern": /\bpatterns?\b/i,
  "keyword": /\bkeywords?\b/i,
  "identifier": /\bidentifiers?\b/i,
  "longest match": /\blongest match\b/i,
  "lexical error": /\blexical errors?\b/i,
  "syntax error": /\bsyntax errors?\b/i,
  "semantic error": /\bsemantic errors?\b/i,
  "alphabet": /\balphabets?\b|Σ/i,
  "string": /\bstrings?\b/i,
  "empty string": /\bempty string\b|ε/i,
  "language": /\blanguages?\b/i,
  "empty language": /\bempty language\b|∅/i,
  "regular expression": /\bregular expressions?\b|\bregex(?:es)?\b/i,
  "union": /\bunions?\b/i,
  "concatenation": /\bconcatenat\w*/i,
  "Kleene star": /\bkleene\b|\bstar\b/i,
  "precedence": /\bprecedence\b/i,
  "character class": /\bcharacter class(?:es)?\b/i,
  "positive closure": /\bpositive closure\b/i,
  "optional operator": /\boptional operator\b/i,
  "regular definition": /\bregular definitions?\b/i,
  "unsigned number": /\bunsigned numbers?\b/i,
  "escaped dot": /\bescaped dot\b/i,
  "finite automaton": /\bfinite automat(?:on|a)\b/i,
  "regular language": /\bregular languages?\b/i,
  "pushdown automaton": /\bpushdown automat(?:on|a)\b/i,
  "Chomsky hierarchy": /\bchomsky\b/i,
};
for (const k of Object.keys(walk.glossary)) if (!TERMS[k]) err("glossary", `no lint pattern for "${k}"`);
for (const k of Object.keys(TERMS)) if (!walk.glossary[k]) err("glossary", `term "${k}" missing from glossary`);

const MARK_RE = /\*\*(.+?)\*\*|==(.+?)==|\+\+(.+?)\+\+|!!(.+?)!!|\[\[(.+?)\]\]/g;
const plain = (t) => t.replace(/\*\*|==|\+\+|!!|\[\[|\]\]|`/g, "");
const words = (t) => plain(t).split(/\s+/).filter((w) => /[\p{L}\p{N}ε∅Σ]/u.test(w)).length;

// Where is each term named? (bold in a name scene)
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

// No term before its Name-it scene. Concept titles and the walk title are navigation and exempt;
// a Name-it scene's own title announces the terms and is exempt.
for (const s of scenes) {
  for (const [term, re] of Object.entries(TERMS)) {
    const at = namedAt[term];
    if (!at) continue;
    const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
    if (order[s.id] < order[at.scene]) {
      const hit = allText(s).match(g);
      if (hit) err(s.id, `uses "${hit[0]}" (term "${term}") before its Name-it scene ${at.scene}`);
    } else if (s.id === at.scene) {
      // inside the naming scene: no use in an earlier reveal or earlier in the same reveal, nor on the initial stage
      s.reveals.forEach((r, ri) => {
        const body = [r.text, r.hinglish || ""].join("\n");
        const boldSpans = [...body.matchAll(/\*\*(.+?)\*\*/g)].map((b) => [b.index, b.index + b[0].length]);
        for (const m of body.matchAll(g)) {
          if (boldSpans.some(([a, z]) => m.index >= a && m.index < z && !(ri === at.reveal && a === at.index))) continue; // inside another term's bold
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
    // no option (right or wrong) may be marked on the stage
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
console.log(`(b) facts recomputed: ${counts.b}`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
