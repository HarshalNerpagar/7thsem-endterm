// Verifies lessons/b03-lexer/walk.json (walkthrough v2).
//   node lessons/b03-lexer/verify_walk.mjs
// (a) schema of research/walkthrough-v2/spec.md §7, ids, move references, layout overlap,
//     automaton stages against their machine;
// (b) recomputes every factual claim:
//     - compiles every program in lex/ with the real flex + cc (and bison -dy for the Yacc half)
//       and compares each printed output shown in the walk with the program's real output;
//     - builds each program with `flex -d` to get the real rule chosen for every match, and
//       checks the walk's matcher scenes and trace tables against it and against an
//       independent JS simulator of longest-match / first-rule semantics;
//     - checks every code line shown on a stage against the .l / .y source it claims to show;
//     - checks the try-it widget claims with the engine's own regex and lexer (web/lib/walk);
// (c) lints the text rules of spec §3–§4.
// Exit code 1 on any error. Warnings do not fail. If flex or cc is missing, the flex checks
// are reported as warnings and the JS simulator checks still run.

import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const walk = JSON.parse(readFileSync(join(here, "walk.json"), "utf8"));
const LEX = (f) => join(here, "lex", f);

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const counts = { a: 0, b: 0, c: 0, flex: 0 };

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

const finalStates = {};   // scene -> Map(id -> element state after the last reveal)
const revealStates = {};  // scene -> [Map after reveal 1, ...]
for (const s of scenes) {
  const w = s.id;
  if (!KINDS.includes(s.kind)) err(w, `bad kind ${s.kind}`);
  if (typeof s.title !== "string" || !s.title) err(w, "title missing");
  if (!Array.isArray(s.reveals) || s.reveals.length < 1 || s.reveals.length > 6) err(w, `reveals must be 1–6 (has ${s.reveals?.length})`);
  if ((s.kind === "check") !== !!s.check) err(w, "check field must be present exactly when kind is check");
  if ((s.kind === "try") !== !!s.widget) err(w, "widget field must be present exactly when kind is try");
  if (s.legacyStep === undefined) warn(w, "no legacyStep");
  else if (!(Number.isInteger(s.legacyStep) && s.legacyStep >= 1 && s.legacyStep <= 54)) err(w, "legacyStep must be an old step 1–54");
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
    const ok = { tokenizer: () => typeof g.start === "string", regex: () => typeof g.pattern === "string" && Array.isArray(g.tests) };
    if (!ok[g.kind] || !ok[g.kind]()) err(w, `bad widget ${JSON.stringify(g)}`);
  }
  const stage = s.stage;
  if (stage?.kind === "automaton") {
    const m = walk.data?.machines?.[stage.ref];
    if (!m) { err(w, `automaton ref ${stage.ref} missing`); continue; }
    for (const r of s.reveals) for (const mv of r.moves || []) {
      const ids = mv.do === "trace" ? mv.path : mv.ids || [];
      for (const id of ids) if (!m.states.includes(id)) err(w, `${mv.do} names ${id}, not a state of ${stage.ref}`);
    }
    continue;
  }
  if (!stage || stage.kind !== "elements") { err(w, "stage missing"); continue; }
  const els = new Map();
  for (const el of stage.items) {
    if (els.has(el.id)) err(w, `duplicate element id ${el.id}`);
    if (!/^[A-Za-z0-9_.:-]+$/.test(el.id)) err(w, `${el.id}: bad id characters`);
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
    revealStates[w].push(new Map([...els].map(([k, v]) => [k, { ...v }])));
  });
  finalStates[w] = els;
}
counts.a = scenes.length;

// =====================================================================
// (b) FACTS
// =====================================================================
const fact = (where, ok, msg) => { counts.b++; if (!ok) err(where, `FACT: ${msg}`); };
const finalText = (sid, id) => finalStates[sid]?.get(id)?.text;
const allText = (s) => {
  const parts = [s.title, ...(s.reveals || []).flatMap((r) => [r.text, r.hinglish || ""])];
  if (s.stage?.items) parts.push(...s.stage.items.map((e) => e.text));
  for (const r of s.reveals || []) for (const m of r.moves || []) if (m.do === "set") parts.push(m.text);
  if (s.check) parts.push(s.check.prompt, ...(s.check.options || []), s.check.why, ...Object.values(s.check.wrong || {}));
  return parts.join("\n");
};
const shows = (sid, str) => fact(sid, allText(sceneById[sid]).includes(str), `scene does not show "${str}"`);
const UNSHOW = { "␣": " ", "⏎": "\n", "⇥": "\t" };
const unshow = (t) => Array.from(t).map((c) => UNSHOW[c] ?? c).join("");
const answerOf = (sid) => { const k = sceneById[sid].check; return k.options[k.answer]; };

// ---------- Lex source files: parse the rules section ----------
function lexFile(name) {
  const src = readFileSync(LEX(name), "utf8");
  const lines = src.split("\n");
  const marks = lines.map((l, i) => (l.trim() === "%%" ? i : -1)).filter((i) => i >= 0);
  const defs = {};
  for (const l of lines.slice(0, marks[0])) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)\s+(\S.*)$/.exec(l);
    if (m && !l.startsWith("%")) defs[m[1]] = m[2].trim();
  }
  const rules = [];
  for (let i = marks[0] + 1; i < marks[1]; i++) {
    const l = lines[i];
    if (!l.trim() || /^\s/.test(l)) continue;
    // the pattern ends at the first whitespace outside quotes and brackets
    let j = 0, q = false, br = false;
    for (; j < l.length; j++) {
      const c = l[j];
      if (c === "\\") { j++; continue; }
      if (q) { if (c === '"') q = false; continue; }
      if (br) { if (c === "]") br = false; continue; }
      if (c === '"') q = true; else if (c === "[") br = true; else if (c === " " || c === "\t") break;
    }
    rules.push({ line: i + 1, pat: l.slice(0, j), action: l.slice(j).trim() });
  }
  // rules whose action is "|" share the next rule's action: one group
  const groups = [];
  let cur = [];
  for (const r of rules) { cur.push(r); if (r.action !== "|") { groups.push(cur); cur = []; } }
  return { src, defs, rules, groups };
}
// Independent simulator: translate each Lex pattern to a JS regex, take the longest prefix.
function toJs(p, defs) {
  let out = "", i = 0;
  while (i < p.length) {
    const c = p[i];
    if (c === "\\") { out += p.slice(i, i + 2); i += 2; }
    else if (c === '"') { const j = p.indexOf('"', i + 1); out += p.slice(i + 1, j).split("").map((x) => (/[\w ]/.test(x) ? x : "\\" + x)).join(""); i = j + 1; }
    else if (c === "[") { let j = i + 1; if (p[j] === "^") j++; if (p[j] === "]") j++; while (p[j] !== "]") j += p[j] === "\\" ? 2 : 1; out += p.slice(i, j + 1); i = j + 1; }
    else if (c === "{" && /^\{[A-Za-z_]\w*\}/.test(p.slice(i))) { const j = p.indexOf("}", i); out += "(?:" + toJs(defs[p.slice(i + 1, j)], defs) + ")"; i = j + 1; }
    else if (c === ".") { out += "[^\\n]"; i++; }
    else { out += c; i++; }
  }
  return out;
}
function simulate(file, input) {
  const F = lexFile(file);
  const res = F.rules.map((r) => new RegExp("^(?:" + toJs(r.pat, F.defs) + ")"));
  const anchored = F.rules.map((r) => new RegExp("^(?:" + toJs(r.pat, F.defs) + ")$"));
  const out = [];
  let pos = 0;
  while (pos < input.length) {
    let best = 0, who = -1;
    F.rules.forEach((r, k) => {
      for (let L = input.length - pos; L > best; L--) if (anchored[k].test(input.slice(pos, pos + L))) { best = L; who = k; break; }
    });
    void res;
    if (who < 0) { out.push({ line: null, text: input[pos], pos }); pos++; }
    else { out.push({ line: F.rules[who].line, text: input.slice(pos, pos + best), pos }); pos += best; }
  }
  return out;
}

// ---------- real flex runs ----------
const hasTool = (t, a) => spawnSync(t, a, { encoding: "utf8" }).status === 0;
const BISON = ["/Library/Developer/CommandLineTools/usr/bin/bison", "bison"].find((b) => existsSync(b) || hasTool(b, ["--version"]));
const FLEX_OK = hasTool("flex", ["--version"]) && hasTool("cc", ["--version"]);
const WORK = join(tmpdir(), "b03-verify-walk");
mkdirSync(WORK, { recursive: true });
const built = {};
function build(name, debug = false) {
  const key = name + (debug ? ":d" : "");
  if (built[key]) return built[key];
  const dir = join(WORK, key.replace(/[^\w]/g, "_"));
  mkdirSync(dir, { recursive: true });
  const fl = spawnSync("flex", [...(debug ? ["-d"] : []), LEX(name)], { cwd: dir, encoding: "utf8" });
  if (fl.status !== 0) throw new Error(`flex ${name}: ${fl.stderr}`);
  execFileSync("cc", ["-w", "lex.yy.c", "-o", "prog"], { cwd: dir });
  return (built[key] = { dir, flexStderr: fl.stderr });
}
function run(name, input, debug = false) {
  const b = build(name, debug);
  const r = spawnSync(join(b.dir, "prog"), [], { input, encoding: "utf8" });
  counts.flex++;
  return { out: r.stdout, err: r.stderr, warn: b.flexStderr };
}
// flex -d prints one "--accepting rule at line N ("text")" per match.
function flexMatches(name, input) {
  const { err: e } = run(name, input, true);
  const out = [];
  const re = /--accepting (?:rule at line (\d+)|default rule) \("([\s\S]*?)"\)\n/g;
  let m;
  while ((m = re.exec(e))) out.push({ line: m[1] ? Number(m[1]) : null, text: m[2] });
  return out;
}
const lines = (s) => s.replace(/\n$/, "").split("\n");
const flexFact = (where, fn) => {
  if (!FLEX_OK) { warn(where, "flex or cc not installed: flex check skipped"); return; }
  try { fn(); } catch (e) { err(where, `flex run failed: ${e.message}`); }
};
// The simulator must agree with real flex on every input the walk traces.
const simVsFlex = (where, file, input) => {
  const sim = simulate(file, input).map((s) => `${s.line}:${s.text}`);
  flexFact(where, () => {
    const real = flexMatches(file, input).map((s) => `${s.line}:${s.text}`);
    fact(where, JSON.stringify(sim) === JSON.stringify(real), `simulator ${JSON.stringify(sim)} ≠ flex ${JSON.stringify(real)} on ${JSON.stringify(input)}`);
  });
  return simulate(file, input);
};

// ---------- code shown on stage must exist in the source ----------
const squash = (t) => t.replace(/\s+/g, "");
function codeIn(sid, ids, file, useFinal = true) {
  const src = squash(readFileSync(LEX(file), "utf8"));
  for (const id of ids) {
    const t = useFinal ? finalText(sid, id) : sceneById[sid].stage.items.find((e) => e.id === id)?.text;
    if (t === undefined) { err(sid, `no element ${id}`); continue; }
    const body = t.replace(/^\d+\.\s+/, "");
    fact(sid, src.includes(squash(body)), `stage line ${id} "${t}" is not in lex/${file}`);
  }
}

// ---------- matcher scenes ----------
// Rule groups on the stage must be the program's rule groups, in order. Each reveal that sets a
// length label must show every group's longest match at the current position; each winner ring
// must be the group flex chose; the characters dimmed must be exactly that match.
function checkMatcher(sid, p, file, input) {
  const s = sceneById[sid];
  const F = lexFile(file);
  const items = s.stage.items;
  const tapeText = items.filter((e) => new RegExp(`^${p}t\\d+$`).test(e.id)).sort((a, b) => +a.id.slice(p.length + 1) - +b.id.slice(p.length + 1)).map((e) => unshow(e.text)).join("");
  fact(sid, tapeText === input, `tape "${tapeText}" ≠ input "${input}"`);
  const groupEls = items.filter((e) => new RegExp(`^${p}r\\d+$`).test(e.id));
  fact(sid, groupEls.length === F.groups.length, `${groupEls.length} rule rows, program has ${F.groups.length} groups`);
  const expand = (pat) => pat.replace(/\{(\w+)\}/g, (m, n) => (F.defs[n] && /^\{/.test(F.defs[n]) ? F.defs[n] : m));
  groupEls.forEach((e, g) => {
    const want = F.groups[g]?.map((r) => r.pat).join("|");
    const shown = squash(e.text);
    fact(sid, shown === squash(want) || shown === squash(expand(want)), `rule row ${g} "${e.text}" ≠ program group "${want}"`);
  });
  const lineToGroup = {};
  F.groups.forEach((grp, g) => grp.forEach((r) => (lineToGroup[r.line] = g)));
  const steps = simVsFlex(sid, file, input);
  const res = F.rules.map((r) => new RegExp("^(?:" + toJs(r.pat, F.defs) + ")$"));
  const groupLen = (pos, g) => {
    let best = 0;
    F.rules.forEach((r, k) => {
      if (lineToGroup[r.line] !== g) return;
      for (let L = input.length - pos; L > best; L--) if (res[k].test(input.slice(pos, pos + L))) { best = L; break; }
    });
    return best;
  };
  let si = 0;
  s.reveals.forEach((rv, ri) => {
    for (const m of rv.moves || []) {
      const step = steps[si];
      if (m.do === "set" && new RegExp(`^${p}n\\d+$`).test(m.id)) {
        if (!step) { err(sid, `reveal ${ri + 1}: length set after the input is used up`); continue; }
        const g = +m.id.slice(p.length + 1);
        const L = groupLen(step.pos, g);
        fact(sid, m.text === (L ? `${L} char${L > 1 ? "s" : ""}` : "—"), `reveal ${ri + 1}: rule row ${g} at position ${step.pos} should show ${L}, shows "${m.text}"`);
      }
      if (m.do === "mark" && new RegExp(`^${p}r\\d+$`).test(m.id)) {
        if (!step) { err(sid, `reveal ${ri + 1}: winner after the input is used up`); continue; }
        fact(sid, lineToGroup[step.line] === +m.id.slice(p.length + 1), `reveal ${ri + 1}: winner ${m.id}, but flex chose line ${step.line} for "${step.text}"`);
      }
      if (m.do === "dim" && m.ids.some((id) => new RegExp(`^${p}t\\d+$`).test(id))) {
        if (!step) { err(sid, `reveal ${ri + 1}: dim after the input is used up`); continue; }
        const want = Array.from(step.text).map((_, k) => `${p}t${step.pos + k}`);
        fact(sid, JSON.stringify(m.ids) === JSON.stringify(want), `reveal ${ri + 1}: dims ${m.ids} but the match "${step.text}" is ${want}`);
        si++;
      }
    }
  });
  return steps;
}
// Output lines shown (⏎ = an empty line) must be the program's real stdout lines, in order.
function checkOutput(sid, p, file, input, n) {
  flexFact(sid, () => {
    const real = lines(run(file, input).out);
    for (let k = 0; k < n; k++) {
      const t = finalText(sid, `${p}o${k}`);
      fact(sid, (t === "⏎" ? "" : t) === real[k], `output line ${k + 1} "${t}" ≠ program "${real[k]}"`);
    }
  });
}

// ----- c01: token stream of a = a << 2; -----
{
  const recs = [0, 1, 2, 3, 4, 5, 6].map((k) => finalText("c01-build", "rec" + k));
  flexFact("c01-build", () => fact("c01-build", JSON.stringify(lines(run("stream.l", "a = a << 2;").out)) === JSON.stringify(recs), `records ≠ stream.l output`));
  // groups spell the chips; the spaces are the hidden characters
  const s = sceneById["c01-build"], byId = Object.fromEntries(s.stage.items.map((e) => [e.id, e]));
  for (const g of s.reveals.flatMap((r) => (r.moves || []).filter((m) => m.do === "group"))) fact("c01-build", g.ids.map((id) => byId[id].text).join("") === byId[g.into].text, `group ${g.into} does not spell its chip`);
  flexFact("c01-check", () => fact("c01-check", String(lines(run("stream.l", "x = y;").out).length) === answerOf("c01-check"), "record count for x = y;"));
  fact("c01-name", JSON.stringify([0, 1, 2, 3, 4, 5, 6].map((k) => finalText("c01-name", "rec" + k))) === JSON.stringify(recs), "name scene records");
}
// ----- c02: the >=z machine; <=5 -----
{
  const m = walk.data.machines.ge;
  const step = (q, c) => m.edges.find(([f, x]) => f === q && x === c)?.[2];
  const q1 = step(m.start, ">"), q2 = step(q1, "=");
  fact("c02-build", q1 === "GT" && q2 === "GE" && m.accept.includes("GT") && m.accept.includes("GE") && step(q2, "z") === undefined, "machine: > to GT, = to GE, stuck on z");
  fact("c02-build", JSON.stringify(sceneById["c02-build"].reveals.flatMap((r) => (r.moves || []).filter((x) => x.do === "trace").flatMap((x) => x.path))) === JSON.stringify([q1, q2]), "trace path GT, GE");
  fact("c02-build2", finalText("c02-build2", "bm") === "after 2 chars: GE", "last bookmark is GE after 2");
  flexFact("c02-check", () => fact("c02-check", run("lt_le.l", "<=5\n").out.trim() === answerOf("c02-check"), "<=5 gives LE NUM"));
}
// ----- c03: the tie table; shadowed rule; fixed order -----
{
  const rule = (re, w) => { for (let L = w.length; L > 0; L--) if (new RegExp(`^(?:${re})$`).test(w.slice(0, L))) return L; return 0; };
  ["if", "iffy", "for", "format"].forEach((w, r) => {
    const id = rule("[a-z]+", w), kw = rule("if|for", w);
    fact("c03-build", finalText("c03-build", `tw${r}`) === w, `row ${r} word`);
    fact("c03-build", finalText("c03-build", `tid${r}`) === `${id} chars` && finalText("c03-build", `tkw${r}`) === `${kw} chars`, `row ${r} lengths ${id}/${kw}`);
    fact("c03-build", finalText("c03-build", `twin${r}`) === (kw === id ? w.toUpperCase() : "ID"), `row ${r} winner`);
  });
  codeIn("c03-watch", [], "order_bad.l");
  flexFact("c03-watch", () => {
    const r = run("order_bad.l", "if==iffy\n");
    fact("c03-watch", r.out.trim() === finalText("c03-watch", "bout"), `order_bad prints ${r.out.trim()}`);
    fact("c03-watch", /rule cannot be matched/.test(r.warn), "flex warns that the if rule cannot be matched");
    fact("c03-check", run("order_good.l", "if==iffy\n").out.trim() === answerOf("c03-check"), "order_good gives IF EQ ID");
  });
}
// ----- c04: 42x, <<=, **= -----
{
  const num = /^[0-9]+/.exec("42x")[0];
  fact("c04-build", num === "42" && finalText("c04-build", "num") === "NUM   42", "42x gives NUM 42");
  fact("c04-check", answerOf("c04-check") === String("**=".length - 1), "**= needs 2 peeks after the first *");
}
// ----- c05: line numbers, comments, errors -----
{
  const snip = "int total = 12;          // running sum\n/* accumulate\n     values */\nif (total >= max) total = 0;\n";
  flexFact("c05-build", () => {
    const out = lines(run("stream.l", snip).out);
    fact("c05-build", out.includes(finalText("c05-build", "rec")), `${finalText("c05-build", "rec")} not in stream.l output`);
    fact("c05-build", out.length === 16 && out[15] === '<EOF, "", line 5>' && finalText("c05-build", "tot") === "15 tokens, then EOF on line 5", "15 tokens then EOF on line 5");
    const y = lines(run("stream.l", "x = 1; /* a\nb\nc */ y = 2;").out).find((l) => l.startsWith('<ID, "y"'));
    fact("c05-check", y && y.endsWith(`${answerOf("c05-check")}>`), `y is reported as ${y}`);
    const g = run("TokenTypes.l", "/* a */ x /* b */").out;
    fact("c05-watch", /\/\* a \*\/ x \/\* b \*\/ <comment>/.test(g), "the greedy rule swallows x into one comment");
  });
  fact("c05-build2", finalText("c05-build2", "res").replace(/\s+/g, " ") === "int x = 3 14 ;", "resumed stream");
}
// ----- c06: wc.l shown line by line -----
{
  codeIn("c06-build", ["d0", "d1", "d2", "d3", "d4", "d5", "d6"], "wc.l");
  codeIn("c06-build2", ["r0", "r1", "r2"], "wc.l");
  codeIn("c06-name1", ["rr", "mm0", "mm1", "mm2", "mm3", "mm4"], "wc.l");
  codeIn("c08-why", ["r"], "wc.l");
}
// ----- c07: try_lex.l and countID.l -----
{
  const trySrc = lexFile("try_lex.l");
  fact("c07-why", trySrc.groups.length === 6, "try_lex.l has six rule groups");
  checkMatcher("c07-why", "tw", "try_lex.l", "rainbow\n");
  checkMatcher("c07-build", "rb", "try_lex.l", "rainbow\n");
  checkOutput("c07-build", "rb", "try_lex.l", "rainbow\n", 2);
  checkMatcher("c07-build2", "pc", "try_lex.l", "potato chips\n");
  checkOutput("c07-build2", "pc", "try_lex.l", "potato chips\n", 2);
  checkMatcher("c07-check", "ck", "try_lex.l", "rain\n");
  flexFact("c07-check", () => fact("c07-check", lines(run("try_lex.l", "rain\n").out)[0] === answerOf("c07-check"), "rain line"));
  flexFact("c07-watch", () => fact("c07-watch", lines(run("try_lex.l", "rainbow\n").out)[0] === finalText("c07-watch", "r1"), "right line for rainbow"));
  codeIn("c07-build3", ["cr"], "countID.l");
  flexFact("c07-build3", () => {
    const out = lines(run("countID.l", "int a1 = b2 + 3;\n").out);
    fact("c07-build3", out[0] === unshow(finalText("c07-build3", "cout")) && out[1] === finalText("c07-build3", "cout2"), `countID prints ${JSON.stringify(out)}`);
    const n = simVsFlex("c07-build3", "countID.l", "int a1 = b2 + 3;\n").filter((s) => s.line !== null).length;
    fact("c07-build3", finalText("c07-build3", "cnt") === `count = ${n}`, "count after the run");
  });
}
// ----- c08: yytext / yyleng on Hi All !!!!!; tokens and values -----
{
  const runs = [...("Hi All !!!!!".matchAll(/[^ \t\n]+/g))].map((m) => m[0]);
  const st = revealStates["c08-build"];
  [1, 2, 3].forEach((ri, k) => fact("c08-build", st[ri].get("mt").text === runs[k] && st[ri].get("ml").text === String(runs[k].length), `reveal ${ri + 1} shows ${runs[k]}`));
  fact("c08-check", answerOf("c08-check") === String(/[^ \t\n]+/.exec("b;")[0].length), "yyleng of b; is 2");
  flexFact("c08-build2", () => {
    const out = run("calc_tokens.l", "12+7\n").out.trim();
    fact("c08-build2", out === "NUM(12) '+' NUM(7) end", `calc_tokens prints ${out}`);
    const chips = ["a0", "a1", "a2", "a3"].map((id) => finalText("c08-build2", id));
    fact("c08-build2", JSON.stringify(chips) === JSON.stringify(["NUM 12", "'+'", "NUM 7", "0 = end"]), "reply chips match the run");
  });
  codeIn("c08-name", ["c1", "c2"], "calc_tokens.l");
}
// ----- c09: build pipeline -----
flexFact("c09-build", () => {
  const out = lines(run("wc.l", "rain 42 go!\n").out);
  fact("c09-build", out[0] === finalText("c09-build", "o1") && out[1] === finalText("c09-build", "o2"), `wc.l prints ${JSON.stringify(out)}`);
  fact("c08-why", out[0] === finalText("c08-why", "now"), "wc.l output in c08-why");
});
// ----- c10 / c13: trace tables -----
function checkTrace(sid, p, tapeP, file, input, cols) {
  const steps = simVsFlex(sid, file, input);
  const F = lexFile(file);
  const v = { nchar: 0, nword: 0, nline: 0, longest: 0, longWord: "" };
  const show = (t) => Array.from(t).map((c) => ({ " ": "␣", "\n": "⏎", "\t": "⇥" }[c] ?? c)).join("");
  steps.forEach((s, i) => {
    const pat = F.rules.find((r) => r.line === s.line)?.pat;
    if (pat === "\\n") { v.nline++; v.nchar++; }
    else if (pat === "[^ \\t\\n]+") { v.nword++; v.nchar += s.text.length; if (s.text.length > v.longest) { v.longest = s.text.length; v.longWord = s.text; } }
    else if (pat === ".") v.nchar++;
    else err(sid, `unexpected rule ${pat}`);
    const want = { match: show(s.text), rule: pat, ...v };
    cols.forEach((c, k) => {
      const t = finalText(sid, `tr.${p}.${i}.${k}`);
      fact(sid, t === String(want[c]), `row ${i + 1} ${c}: shows "${t}", should be "${want[c]}"`);
    });
  });
  const tape = sceneById[sid].stage.items.filter((e) => new RegExp(`^${tapeP}t\\d+$`).test(e.id)).map((e) => unshow(e.text)).join("");
  fact(sid, tape === input, "tape spells the input");
  return v;
}
{
  const cols = ["match", "rule", "nchar", "nword", "nline"];
  const v = checkTrace("c10-build3", "lw", "lw", "countLWC.l", "a = b;\nx++\n", cols);
  checkTrace("c10-build2", "lw", "lw", "countLWC.l", "a = b;\nx++\n", cols);
  flexFact("c10-build3", () => {
    const out = run("countLWC.l", "a = b;\nx++\n").out.trim();
    fact("c10-build3", out === `${v.nchar}\t${v.nword}\t${v.nline}` && out.split("\t").join("   ") === finalText("c10-build3", "out"), `countLWC prints ${JSON.stringify(out)}`);
    fact("c10-check", run("countLWC.l", "hi there\n").out.trim().split("\t").join(" ") === answerOf("c10-check"), "hi there totals");
  });
  codeIn("c10-build", ["r0", "r1", "r2"], "countLWC.l");
  const cols2 = ["match", "rule", "nchar", "nword", "nline", "longest", "longWord"];
  const v2 = checkTrace("c13-build5", "ha", "hb", "remid_b_q2.l", "Hi All !!!!!\n", cols2);
  checkTrace("c13-build4", "ha", "hb", "remid_b_q2.l", "Hi All !!!!!\n", cols2);
  flexFact("c13-check", () => {
    const out = lines(run("remid_b_q2.l", "Hi All !!!!!\n").out);
    fact("c13-check", out[2] === answerOf("c13-check") && out[2] === `Longest word is: ${v2.longWord} (Length: ${v2.longest})`, `remid prints ${JSON.stringify(out)}`);
    fact("c13-exam", JSON.stringify(out.slice(0, 2)) === JSON.stringify(["Chars\tWords\tLines", "13\t3\t1"]), "first two lines");
    shows("c13-exam", out[2]);
    fact("c13-watch", lines(run("remid_b_q2.l", "to be or\n").out)[2] === finalText("c13-watch", "to"), "to be or keeps to");
  });
  // the filled blanks are the completed program
  codeIn("c13-build2", ["a", "b0", "b1"], "remid_b_q2.l");
  codeIn("c13-build3", ["c0", "c1", "c2", "d0", "d1"], "remid_b_q2.l");
  codeIn("c13-check", ["f", "f2"], "remid_b_q2.l");
}
// ----- c11: Set A, with bison -----
{
  codeIn("c11-build2", ["b2"], "Expr.l");
  fact("c11-build", finalText("c11-build", "ans") === "num   [0-9]+(\\.[0-9]+)?", "item 1 answer");
  codeIn("c11-build", ["ans"], "Expr.l");
  // grammar lines: each alternative must be in Expr.y as "lhs : alt" or "| alt"
  {
    const y = squash(readFileSync(LEX("Expr.y"), "utf8"));
    for (const id of ["g0", "g1", "g2", "g3"]) {
      const [lhs, rhs] = finalText("c11-build3", id).split(":");
      rhs.split("|").forEach((alt, k) => fact("c11-build3", y.includes(squash(k === 0 ? `${lhs}:${alt}` : `|${alt}`)), `${id}: "${lhs}: ${alt}" not in Expr.y`));
    }
  }
  codeIn("c11-name", ["m2"], "Expr.y");
  const NUM = /^[0-9]+(\.[0-9]+)?$/;
  [["t0", "7", true], ["t1", "12.5", true], ["t2", ".5", false], ["t3", "5.", false]].forEach(([id, s, ok]) =>
    fact("c11-build", NUM.test(s) === ok && finalText("c11-build", id).startsWith(s) && finalText("c11-build", id).endsWith(ok ? "✓" : "✗"), `num test ${s}`));
  const calc = (y, input) => {
    const dir = join(WORK, "calc_" + y.replace(/\W/g, "_"));
    mkdirSync(dir, { recursive: true });
    execFileSync(BISON, ["-dy", LEX(y)], { cwd: dir, stdio: "pipe" });
    execFileSync("flex", [LEX("Expr.l")], { cwd: dir });
    execFileSync("cc", ["-w", "lex.yy.c", "y.tab.c", "-o", "result", "-lm"], { cwd: dir });
    counts.flex++;
    return spawnSync(join(dir, "result"), [], { input, encoding: "utf8" }).stdout;
  };
  if (FLEX_OK && BISON) {
    try {
      const right = lines(calc("Expr.y", "2^3^2\n2.5*2+1\n"));
      fact("c11-build3", right[1] === "Result = 512" && finalText("c11-build3", "v1").endsWith("512"), `right recursion prints ${right[1]}`);
      fact("c11-why", right[2] === "Result = 6", "2.5*2+1 gives 6");
      const left = lines(calc("Expr_left.y", "2^3^2\n"));
      fact("c11-check", left[1] === answerOf("c11-check") && finalText("c11-build3", "v2").endsWith("64"), `left recursion prints ${left[1]}`);
      const ly = readFileSync(LEX("Expr_left.y"), "utf8");
      fact("c11-check", squash(ly).includes(squash(finalText("c11-check", "w").split("|")[0])), "left-recursive rule shown is the one compiled");
    } catch (e) { err("c11", `bison build failed: ${e.message}`); }
  } else warn("c11", "bison/flex missing: calculator checks skipped");
}
// ----- c12: ExprLang -----
{
  checkMatcher("c12-build", "ex", "exprlang.l", "9x @");
  checkMatcher("c12-build2", "ey", "exprlang.l", "9x @");
  flexFact("c12-build3", () => {
    const out = lines(run("exprlang.l", "x1 = 42 + y;\nab = a12 // note\n9x @\n").out).map((l) => l.replace(/\s+/g, " ").trim());
    const shown = range12().map((k) => finalText("c12-build3", "ex" + k).replace(/\s+/g, " "));
    fact("c12-build3", JSON.stringify(out) === JSON.stringify(shown), `exprlang output ${JSON.stringify(out)} ≠ shown ${JSON.stringify(shown)}`);
    fact("c12-build3", out.filter((l) => l.startsWith("ERROR")).length === 4, "four errors");
    const z = lines(run("exprlang.l", "b7 = z;\n").out).find((l) => / 'z'$/.test(l));
    fact("c12-check", z && z.startsWith(answerOf("c12-check")), `z is reported as ${z}`);
    const e = lines(run("exprlang.l", "9x @").out).map((l) => l.split(/\s+/)[0] + " " + l.split(/\s+/).at(-1));
    fact("c12-build2", e[0] === "ERROR '9x'" && e[1] === "ERROR '@'" && finalText("c12-build2", "eyo0").replace(/\s+/g, " ") === "ERROR '9x' ERROR '@'", "9x @ gives two errors");
  });
}
function range12() { return Array.from({ length: 12 }, (_, k) => k); }

// ----- widgets: use the engine's own regex and lexer -----
try {
  const { compileRegex } = await import(join(root, "web/lib/walk/regex.ts"));
  const { lex } = await import(join(root, "web/lib/walk/lexer.ts"));
  const test = (pat, s) => { const r = compileRegex(pat); return (r.test ?? r.matches ?? r.match).call(r, s); };
  const w11 = sceneById["c11-try"].widget;
  fact("c11-try", w11.pattern === "[0-9]+(\\.[0-9]+)?" && w11.pattern === finalText("c11-build", "ans").replace(/^num\s+/, ""), "widget pattern is the item 1 answer");
  fact("c11-try", ["7", "12.5", "007"].every((s) => test(w11.pattern, s)) && [".5", "5.", "3.14.5"].every((s) => !test(w11.pattern, s)), "widget results for item 1");
  fact("c11-try", test("[0-9]+(\\.[0-9]*)?", "5.") && !test("[0-9]+(\\.[0-9]+)", "7"), "the suggested edits do what the text says");
  const w12 = sceneById["c12-try"].widget;
  fact("c12-try", ["x1", "a12", "z007"].every((s) => test(w12.pattern, s)) && ["y", "ab", "9x"].every((s) => !test(w12.pattern, s)) && test("[a-z][0-9]*", "y"), "ExprLang name widget");
  const toks = lex(sceneById["c03-try"].widget.start).lexemes.filter((l) => l.kind !== "ws").map((l) => `${l.text}:${l.token}`);
  fact("c03-try", JSON.stringify(toks) === JSON.stringify(["if:if", "iffy:id", "<=:relop", "10:num"]), `tokenizer gives ${toks}`);
} catch (e) { warn("widgets", `could not import the engine's regex/lexer (${e.message}); widget checks skipped`); }

// =====================================================================
// (c) TEXT LINT
// =====================================================================
const TERMS = {
  "token record": /\btoken records?\b/i,
  "token stream": /\btoken streams?\b/i,
  "accepting state": /\baccepting states?\b/i,
  "maximal munch": /\bmaximal munch\b/i,
  "retract": /\bretract(?:s|ed|ing)?\b/i,
  "rule priority": /\bpriority\b/i,
  "shadowed rule": /\bshadow(?:s|ed|ing)?\b/i,
  "peek": /\bpeek(?:s|ed|ing)?\b/i,
  "lookahead": /\blookahead\b/i,
  "double buffer": /\bdouble buffer\b/i,
  "sentinel": /\bsentinels?\b/i,
  "token buffer": /\btoken buffer\b/i,
  "line comment": /\bline comments?\b/i,
  "block comment": /\bblock comments?\b/i,
  "illegal character": /\billegal characters?\b/i,
  "error recovery": /\berror recovery\b/i,
  "Lex": /\blex\b/i,
  "Flex": /\bflex\b/i,
  "Yacc": /\byacc\b/i,
  "action": /\bactions?\b/i,
  "yylex": /\byylex\b/,
  "definitions section": /\bdefinitions section\b/i,
  "rules section": /\brules section\b/i,
  "user code section": /\buser code\b/i,
  "default rule": /\bdefault rule\b/i,
  "ECHO": /\bECHO\b/,
  "yytext": /\byytext\b/,
  "yyleng": /\byyleng\b/,
  "token code": /\btoken codes?\b/i,
  "yylval": /\byylval\b/,
  "yywrap": /\byywrap\b/,
  "trace table": /\btrace tables?\b/i,
  "right recursion": /\bright[- ]recursi(?:on|ve)\b/i,
  "yyparse": /\byyparse\b/,
  "catch-all rule": /\bcatch-alls?\b/i,
  "golden-file testing": /\bgolden\b/i,
  "differential testing": /\bdifferential\b/i,
  "format string": /\bformat strings?\b/i,
};
// Terms already named in block 01: they must be in block 01's glossary, and are not linted here.
const KNOWN = ["token", "lexeme", "pattern", "keyword", "identifier", "whitespace", "longest match", "lexical analyzer", "syntax analyzer", "regular expression", "character class", "lexical error", "escaped dot"];
{
  const b01 = JSON.parse(readFileSync(join(root, "lessons/b01-foundations/walk.json"), "utf8")).glossary;
  for (const k of KNOWN) if (!b01[k]) err("glossary", `known term "${k}" is not in block 01's glossary`);
}
for (const k of Object.keys(walk.glossary)) if (!TERMS[k] && !KNOWN.includes(k)) err("glossary", `no lint pattern for "${k}"`);
for (const k of [...Object.keys(TERMS), ...KNOWN]) if (!walk.glossary[k]) err("glossary", `term "${k}" missing from glossary`);

const MARK_RE = /\*\*(.+?)\*\*|==(.+?)==|\+\+(.+?)\+\+|!!(.+?)!!|\[\[(.+?)\]\]/g;
const plain = (t) => t.replace(/\*\*|==|\+\+|!!|\[\[|\]\]|`/g, "");
const words = (t) => plain(t).split(/\s+/).filter((x) => /[\p{L}\p{N}ε]/u.test(x)).length;

const namedAt = {};
const order = Object.fromEntries(scenes.map((s, i) => [s.id, i]));
scenes.forEach((s) => {
  (s.reveals || []).forEach((r, ri) => {
    for (const m of r.text.matchAll(/\*\*(.+?)\*\*/g)) {
      const term = Object.keys(TERMS).find((k) => [k, k + "s"].map((x) => x.toLowerCase()).includes(m[1].toLowerCase()))
        ?? Object.keys(TERMS).find((k) => new RegExp("^(?:" + TERMS[k].source + ")$", TERMS[k].flags).test(m[1]));
      if (!term) { err(s.id, `bold "${m[1]}" is not a new glossary term (bold is for new terms only)`); continue; }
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
          if (boldSpans.some(([a, z]) => m.index >= a && m.index < z)) continue;
          if (ri < at.reveal || (ri === at.reveal && m.index < at.index)) err(s.id, `reveal ${ri + 1} uses "${m[0]}" before bolding "${term}"`);
        }
      });
      for (const e of s.stage.items || []) if (!e.hidden && g.test(e.text)) { g.lastIndex = 0; err(s.id, `initial stage element ${e.id} shows "${term}" before it is named`); }
      // a move that sets text showing the term must come at or after the naming reveal
      s.reveals.forEach((r, ri) => { for (const m of r.moves || []) if (m.do === "set" && ri < at.reveal && new RegExp(re.source, re.flags).test(m.text)) err(s.id, `reveal ${ri + 1} sets "${m.text}" before naming "${term}"`); });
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
  const markTexts = [...(s.reveals || []).map((r) => r.text), s.check?.prompt || ""].join("\n").replace(/`[^`]*`/g, "§");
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
    for (const e of s.stage.items || []) if (e.tone === "look" && e.text.includes(ans)) err(s.id, `stage highlights the answer (${e.id})`);
    // the check scene's stage must not print the answer either
    for (const e of s.stage.items || []) if (!e.hidden && ans.length > 3 && e.text.includes(ans)) err(s.id, `stage shows the answer "${ans}" (${e.id})`);
  }
  for (const r of s.reveals || []) for (const sent of plain(r.text).split(/(?<=[.!?])\s+/)) {
    const k = sent.split(/\s+/).filter(Boolean).length;
    if (k > 28) warn(s.id, `long sentence (${k} words): "${sent.slice(0, 60)}…"`);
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
console.log(`walk.json: ${walk.concepts.length} concepts, ${scenes.length} scenes, ${Object.keys(walk.glossary).length} glossary terms (${Object.keys(TERMS).length} new)`);
console.log("scenes by kind:", Object.entries(byKind).map(([k, v]) => `${k} ${v}`).join(", "));
console.log(`checks + try-its: ${interactive}/${scenes.length} = ${(share * 100).toFixed(1)}%`);
console.log(`words per explanation scene: min ${Math.min(...wordsAll)}, max ${Math.max(...wordsAll)}, mean ${(wordsAll.reduce((a, b) => a + b, 0) / wordsAll.length).toFixed(0)}`);
console.log(`(a) schema + layout: ${counts.a} scenes simulated reveal by reveal`);
console.log(`(b) facts recomputed: ${counts.b} (${FLEX_OK ? `${counts.flex} real flex/cc${BISON ? "/bison" : ""} program runs` : "flex not available"})`);
console.log(`(c) text lint: ${counts.c} scenes, ${Object.keys(TERMS).length} terms checked for use before naming`);
for (const w of warnings) console.log("WARN  " + w);
for (const e of errors) console.log("ERROR " + e);
console.log(errors.length ? `FAILED with ${errors.length} error(s)` : "OK: all checks pass");
process.exit(errors.length ? 1 : 0);
