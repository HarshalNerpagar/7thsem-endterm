// Generates walk.json for block 03, Lexical analysis and Lex/Flex
// (walkthrough v2, research/walkthrough-v2/spec.md §7).
// Edit this file, then run:  node lessons/b03-lexer/build_walk.mjs
// and check with:            node lessons/b03-lexer/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Sizes used by the overlap check live in verify_walk.mjs (sizeOf), copied from block 01.
//
// Every Lex program shown here lives in lex/*.l and is compiled with flex + cc by
// verify_walk.mjs. The match rows of the "matcher" scenes are computed below with a
// small longest-match / first-rule simulator, and recomputed independently by the verifier.
// Id conventions the verifier relies on:
//   matcher scenes  <p>t<i> tape char, <p>r<g> rule group, <p>n<g> match length, <p>o<k> output line
//   trace tables    tr.<p>.<row>.<col> cells, <p>t<i> tape chars

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// ---------- element helpers (as block 01) ----------
const E = (type) => (id, text, x, y, o = {}) => ({ id, type, text, x, y, ...o });
const code = E("code"), chip = E("chip"), box = E("box"), slot = E("slot"), label = E("label"), text = E("text"), char = E("char");
const H = { hidden: true };
const st = (...groups) => ({ kind: "elements", items: groups.flat(Infinity).filter(Boolean) });
const R = (txt, moves, hinglish) => {
  const r = { text: txt };
  if (hinglish) r.hinglish = hinglish;
  const m = (moves || []).flat(Infinity).filter(Boolean);
  if (m.length) r.moves = m;
  return r;
};
const appear = (...ids) => ({ do: "appear", ids: ids.flat() });
const hide = (...ids) => ({ do: "hide", ids: ids.flat() });
const dim = (...ids) => ({ do: "dim", ids: ids.flat() });
const undim = (...ids) => ({ do: "undim", ids: ids.flat() });
const mark = (...ids) => ({ do: "mark", ids: ids.flat() });
const unmark = (...ids) => ({ do: "unmark", ids: ids.flat() });
const group = (ids, into) => ({ do: "group", ids, into });
const fly = (id, to) => ({ do: "fly", id, to });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const trace = (...path) => ({ do: "trace", path: path.flat() });
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const len = (s) => Array.from(s).length;
const codeW = (s) => len(s) * 18 + 16;
const codeL = (id, s, left, y, o = {}) => code(id, s, left + codeW(s) / 2, y, o);
const labelL = (id, s, left, y, o = {}) => label(id, s, left + (len(s) * 10.5) / 2, y, o);
const textL = (id, s, left, y, o = {}) => text(id, s, left + (len(s) * 12) / 2, y, o);
// a left-aligned code line whose text will change: sized for the longest text it will show
const codeLW = (id, s, longest, left, y, o = {}) => { const w = codeW(longest); return code(id, s, left + w / 2, y, { w, ...o }); };

// Visible stand-ins for the invisible characters.
const SHOW = { " ": "␣", "\n": "⏎", "\t": "⇥" };
const show = (c) => SHOW[c] ?? c;
const PITCH = 44;
const tapeX = (i, n, cx = 500) => cx - ((n - 1) * PITCH) / 2 + i * PITCH;
function tape(p, s, y, o = {}) {
  const chars = Array.from(s);
  return chars.map((c, i) => char(`${p}t${i}`, show(c), tapeX(i, chars.length, o.cx ?? 500), y,
    { ...(SHOW[c] ? { tone: "muted" } : {}), ...(o.hidden ? H : {}) }));
}
const tids = (p, a, b) => range(a, b).map((i) => `${p}t${i}`);

// ---------- a tiny Lex matcher: longest match, then the earlier rule ----------
function lexToJs(pat, defs = {}) {
  let out = "";
  for (let i = 0; i < pat.length; i++) {
    const c = pat[i];
    if (c === '"') {
      let j = i + 1, lit = "";
      while (pat[j] !== '"') lit += pat[j++];
      out += lit.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
      i = j;
    } else if (c === "{") {
      const j = pat.indexOf("}", i);
      out += "(?:" + lexToJs(defs[pat.slice(i + 1, j)], defs) + ")";
      i = j;
    } else if (c === "[") {
      const j = pat.indexOf("]", i + 2);
      out += pat.slice(i, j + 1);
      i = j;
    } else if (c === "\\") { out += pat.slice(i, i + 2); i++; }
    else if (c === ".") out += "[^\\n]";
    else out += c;
  }
  return out;
}
function longest(re, s, pos) {
  const full = new RegExp("^(?:" + re + ")$");
  for (let k = s.length - pos; k >= 1; k--) if (full.test(s.slice(pos, pos + k))) return k;
  return 0;
}
// groups: [{ disp, pats: [lex patterns] }]; returns one entry per match.
function runLex(groups, s, defs = {}) {
  const rules = groups.flatMap((g, gi) => g.pats.map((p) => ({ gi, re: lexToJs(p, defs) })));
  const steps = [];
  for (let pos = 0; pos < s.length;) {
    const lens = rules.map((r) => longest(r.re, s, pos));
    const best = Math.max(...lens);
    const glen = groups.map((_, gi) => Math.max(0, ...rules.map((r, k) => (r.gi === gi ? lens[k] : 0))));
    if (best === 0) { steps.push({ pos, len: 1, group: -1, glen, text: s[pos] }); pos++; continue; }
    const k = lens.indexOf(best);
    steps.push({ pos, len: best, group: rules[k].gi, glen, text: s.slice(pos, pos + best) });
    pos += best;
  }
  return steps;
}

// ---------- the matcher stage ----------
// Rule groups on the left, a length column, a short action note, the input on top,
// and the printed output building up at the bottom.
function matcher(p, input, groups, o = {}) {
  const y0 = o.y0 ?? 150, dy = o.dy ?? 58, lenX = o.lenX ?? 620, actX = o.actX ?? 830;
  const outY = o.outY ?? y0 + dy * groups.length + 20;
  const items = [
    ...tape(p, input, o.tapeY ?? 60),
    ...groups.map((g, gi) => codeL(`${p}r${gi}`, g.disp, 24, y0 + dy * gi)),
    ...groups.map((g, gi) => label(`${p}n${gi}`, "", lenX, y0 + dy * gi, H)),
    ...groups.map((g, gi) => (g.act ? label(`${p}a${gi}`, g.act, actX, y0 + dy * gi, { tone: "muted" }) : null)),
    labelL(`${p}ol`, "printed:", 24, outY, { tone: "muted" }),
    ...range(0, (o.outLines ?? 1) - 1).map((k) => codeL(`${p}o${k}`, " ", 120, outY + 52 * k, H)),
  ];
  return items;
}
// Moves that show every rule trying at the step's position.
function tryMoves(p, step, groups) {
  const m = [mark(`${p}t${step.pos}`)];
  groups.forEach((g, gi) => {
    const L = step.glen[gi];
    if (L) m.push(trace(tids(p, step.pos, step.pos + L - 1)));
    m.push(set(`${p}n${gi}`, L ? `${L} char${L > 1 ? "s" : ""}` : "—"), appear(`${p}n${gi}`));
  });
  return m;
}
// Moves that pick the winner, use up its characters and print.
function winMoves(p, step, prevWinner, out) {
  const m = [unmark(`${p}t${step.pos}`)];
  if (prevWinner !== undefined && prevWinner >= 0) m.push(unmark(`${p}r${prevWinner}`));
  if (step.group >= 0) m.push(mark(`${p}r${step.group}`));
  m.push(dim(tids(p, step.pos, step.pos + step.len - 1)));
  if (out) for (const [k, t] of out) m.push(set(`${p}o${k}`, t), appear(`${p}o${k}`));
  return m;
}

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage, reveals, ...extra });
const data = { machines: {} };


// ===== c01 · The lexer's job =====
const L1 = "a = a << 2;";
const L1W = [["w0", "a", [0]], ["w1", "=", [2]], ["w2", "a", [4]], ["w3", "<<", [6, 7]], ["w4", "2", [9]], ["w5", ";", [10]]];
const L1REC = ['<ID, "a", line 1>', '<ASSIGN, "=", line 1>', '<ID, "a", line 1>', '<SHL, "<<", line 1>', '<INT_LITERAL, "2", line 1>', '<SEMI, ";", line 1>', '<EOF, "", line 1>'];
const l1chips = (y) => L1W.map(([id, t, cs]) => chip(id, t, (tapeX(cs[0], len(L1)) + tapeX(cs.at(-1), len(L1))) / 2, y, { w: cs.length === 1 ? 40 : 80, hidden: true }));
const l1group = (k) => group(L1W[k][2].map((c) => `a1t${c}`), L1W[k][0]);
const recs = (y0, o = {}) => L1REC.map((r, k) => code("rec" + k, r, 500, y0 + 52 * k, o));
C("c01", "The lexer's job: characters in, token records out",
  "Write one <type, lexeme, line> record per token, drop whitespace and comments, and end the stream with an EOF record.",
  [
    S("c01-why", "why", "The question you will solve, and where it starts",
      st(box("q2", "Mid-sem Q2 · 5 marks", 500, 90, { tone: "exam" }),
        label("q2a", "a short program with five blanks", 500, 160),
        label("q2b", "“what does it print on this input?”", 500, 205),
        tape("a1", L1, 360, { hidden: true }),
        label("chars", "11 characters, one after another", 500, 440, { tone: "muted", hidden: true }),
        label("need", "the parser needs words", 500, 520, { tone: "look", hidden: true })),
      [
        R("Both of your written mid-sems had the same kind of Q2, worth 5 marks. It gave a short program with five blanks and asked what it prints on one input. By the end of this block you will answer it fully.", [mark("q2")]),
        R("We start much earlier, with one line of code. To the computer, `a = a << 2;` is just eleven characters in a row. The parser needs ==words==, not characters. Who cuts the line into words, and how?",
          [unmark("q2"), appear(tids("a1", 0, 10), "chars", "need")]),
      ], { legacyStep: 1, source: "Re-Mid Set B Q2 and Mid-Sem Set A Q2 (5 marks each); Lecture 05 p. 22" }),
    S("c01-picture", "picture", "Picture a waiter",
      st(box("kitchen", "kitchen", 200, 250, { w: 220 }), box("table", "your table", 800, 250, { w: 220 }),
        chip("dish", "one dish", 500, 250, H), label("scraps", "peels and scraps stay in the kitchen", 200, 360, { tone: "muted", hidden: true }),
        label("ask", "“next dish, please”", 500, 160, { tone: "look", hidden: true })),
      [
        R("Picture a restaurant. You never walk into the kitchen. You ask the waiter, and the waiter brings ==one dish at a time==, cooked and ready on a plate.",
          [appear("ask"), arrow("table", "kitchen"), appear("dish"), arrow("kitchen", "table")]),
        R("You start eating the first dish while the next one is cooked. And you never see the peels and scraps. The kitchen throws those away before anything reaches you.", [appear("scraps")], "Ek baar mein ek plate."),
      ], { legacyStep: 4, source: "Analogy chosen in walk-plan.md §4.1" }),
    S("c01-build", "build", "From characters to records",
      st(tape("a1", L1, 80), l1chips(80), recs(190, H)),
      [
        R("The lexer reads from the left. `a` cannot grow into a longer word, so it is one word. Spaces, shown as ␣, only separate words, so they go.",
          [l1group(0), l1group(1), l1group(2), hide("a1t1", "a1t3")]),
        R("`<` followed by another `<` makes one word, `<<`, the shift operator. Then `2` and `;`. Six words, no spaces.",
          [l1group(3), l1group(4), l1group(5), hide("a1t5", "a1t8")]),
        R("Each word leaves as a small card with three facts: its kind, its exact text, and its line. The first `a` is an ID on line 1.",
          [appear("rec0", "rec1", "rec2"), trace("rec0", "rec1", "rec2")]),
        R("`<<` becomes one SHL card. A final EOF card, short for end of file, says there is nothing more to read.",
          [appear("rec3", "rec4", "rec5", "rec6"), trace("rec3", "rec4", "rec5", "rec6"), mark("rec6")]),
      ], { legacyStep: 4, source: "Lecture 05 p. 22 (her a = a << 2; stream)" }),
    S("c01-build2", "build", "The parser asks, one card at a time",
      st(box("lx", "lexer", 200, 110, { w: 200 }), box("ps", "parser", 800, 110, { w: 200 }),
        code("src", L1, 200, 230),
        slot("s0", "", 700, 260, { w: 400 }), slot("s1", "", 700, 330, { w: 400 }), slot("s2", "", 700, 400, { w: 400 }),
        L1REC.slice(0, 3).map((r, k) => code("rc" + k, r, 400, 480, H)),
        label("nochar", "no characters, no spaces", 700, 520, { tone: "reason", hidden: true })),
      [
        R("The two desks do not wait for the whole file. The parser asks: ==next word, please==. The lexer reads just enough characters and hands back one card.",
          [arrow("ps", "lx", "next?"), appear("rc0"), fly("rc0", "s0")]),
        R("The parser uses that card, then asks again. Card by card, the line arrives: ID, then ASSIGN, then ID, and so on to EOF.",
          [appear("rc1"), fly("rc1", "s1"), appear("rc2"), fly("rc2", "s2")]),
        R("++The parser never sees a single character or space.++ It works only with cards, so its own job stays simple: checking how the cards fit together.",
          [appear("nochar"), mark("ps")]),
      ], { legacyStep: 5, source: "Lecture 05 p. 22 (records streamed as the parser calls get_next_token())" }),
    S("c01-name", "name", "Name it: token record, token stream",
      st(recs(150), label("fmt", "<type, lexeme, line>", 500, 90, { tone: "look", hidden: true })),
      [
        R("Each card is a **token record**. Your teacher writes it as `<type, lexeme, line>`: the token, the lexeme, and the line number.", [appear("fmt")]),
        R("The whole row of records, ending in EOF, is the **token stream**. The parser pulls it one record at a time, only when it needs the next one.",
          [trace(range(0, 6).map((k) => "rec" + k))]),
        R("So the lexer's job fits in one line: characters in, token stream out, whitespace and comments dropped.", [mark("rec6")], "Lexer akshar leta hai, token deta hai."),
      ], { legacyStep: 6, source: "Lecture 05 p. 22" }),
    S("c01-check", "check", "Check: count the records",
      st(code("src", "x = y;", 500, 250)),
      [R("Picture the lexer handing the parser one card at a time, from the first character to the end. Count every card it hands over.")],
      {
        legacyStep: 2,
        check: {
          prompt: "How many token records does the lexer produce for `x = y;`?",
          options: ["4", "5", "7"],
          answer: 1,
          why: "The words are `x`, `=`, `y` and `;`, so four records. The stream always ends with an EOF record, which makes 5. The two spaces only separate words; they never become records.",
          wrong: {
            "0": "Four counts the words, but the stream must end with the EOF record, so add one.",
            "2": "Seven counts the two spaces as records. Spaces are thrown away; they never reach the parser.",
          },
        },
      }),
    S("c01-exam", "exam", "Exam line: the token stream",
      st(recs(150)),
      [
        R("[[Token stream question: write one `<type, lexeme, line>` record per token, drop whitespace and comments, and end with `<EOF, \"\", line>`.]]"),
        R("Show `<<` as one record, not two. The lexer takes the longest operator it can. The next concept shows exactly how it decides where a word ends.", [mark("rec3")]),
      ], { legacyStep: 7, source: "Lecture 05 p. 22" }),
  ]);

// ===== c02 · Longest match =====
data.machines.ge = {
  states: ["start", "GT", "GE"], start: "start", accept: ["GT", "GE"],
  edges: [["start", ">", "GT"], ["GT", "=", "GE"]],
  layout: { start: [200, 230], GT: [500, 230], GE: [800, 230] },
};
C("c02", "Longest match, traced character by character",
  "Longest match: keep consuming while some transition exists; when stuck, back up to the last accepting state and emit that token (retract the rest).",
  [
    S("c02-why", "why", "Where does a word end?",
      st(code("e1", ">=", 300, 150), label("e1b", "“>” then “=”?  or one “>=”?", 680, 150),
        code("e2", "12", 300, 260), label("e2b", "“1” then “2”?  or one “12”?", 680, 260),
        code("e3", "iffy", 300, 370), label("e3b", "“if” then “fy”?  or one “iffy”?", 680, 370),
        label("bad", "> then a lonely = : nonsense for the parser", 500, 490, { tone: "trap", hidden: true })),
      [
        R("When the lexer sees `>`, it could stop and send 'greater than'. Or it could read on, because `>=` is also a word. The same choice appears with `12` and with `iffy`.", [mark("e1")]),
        R("Stop too early and the parser gets nonsense, like 'greater than' followed by a lonely `=`. The lexer needs one clear rule for when a word ends.", [appear("bad")]),
      ], { legacyStep: 8, source: "Lecture 05 p. 4" }),
    S("c02-picture", "picture", "Picture reading “carpet”",
      st(tape("cp", "carpet", 200), label("car", "car: already a word…", 380, 300, { tone: "muted", hidden: true }),
        label("carpet", "carpet: the longest word ✓", 500, 400, { tone: "reason", hidden: true })),
      [
        R("You read the word `carpet` in a newspaper. After three letters you already have a real word, `car`. But you do not stop there.",
          [trace(tids("cp", 0, 2)), appear("car")]),
        R("You keep reading while the letters can still make a longer word. When they cannot, you take ==the longest word you completed==. The lexer does exactly this.",
          [trace(tids("cp", 0, 5)), appear("carpet")], "Car pe mat ruko, carpet tak padho."),
      ], { legacyStep: 8, source: "Analogy from the block 03 blueprint" }),
    S("c02-build", "build", "The machine reads >=z",
      { kind: "automaton", ref: "ge", input: ">=z" },
      [
        R("Here is a small machine from block 02 for these operators. It reads `>` and moves to GT. GT has a double ring: `>` alone is a complete word. But an arrow labelled `=` still leaves GT, so it ==keeps going==.",
          [trace("GT")]),
        R("It reads `=` and moves to GE, 'greater or equal'. Again a double ring, so `>=` is complete too.", [trace("GE")]),
        R("Next on the tape is `z`. No arrow leaves GE on `z`. The machine is stuck, so `>=` is the longest word it can make here.", [mark("GE")]),
      ], { legacyStep: 9, source: "Lecture 05 p. 5 (her >=z trace on the GT/GE fragment)" }),
    S("c02-build2", "build", "Bookmarks, and going back",
      st(tape("gz", ">=z", 90), labelL("bml", "bookmark:", 160, 220, { tone: "muted" }), code("bm", "none yet", 560, 220),
        chip("emit", "GE   >=", 500, 360, { tone: "reason", hidden: true }),
        label("zl", "z waits for the next word", 500, 450, { tone: "look", hidden: true })),
      [
        R("Watch the lexer's notes as it reads. After `>` it has a complete word, so it writes a bookmark: 'after 1 character, GT'.",
          [dim("gzt0"), set("bm", "after 1 char: GT")]),
        R("After `=` the word is complete again, so the bookmark moves to 'after 2 characters, GE'. A newer bookmark always replaces the older one.",
          [dim("gzt1"), set("bm", "after 2 chars: GE")]),
        R("It looks at `z`, finds no arrow, and stops. It goes back to the bookmark, sends the token GE with lexeme `>=`, and ==puts `z` back== for the next word.",
          [mark("gzt2"), appear("emit", "zl")]),
      ], { legacyStep: 10, source: "Lecture 05 p. 5" }),
    S("c02-name", "name", "Name it: accepting state, maximal munch, retract",
      st(code("r1", "keep reading while an arrow exists", 500, 200), code("r2", "stuck → go back to the last bookmark", 500, 300),
        code("r3", "give back the extra characters", 500, 400, H)),
      [
        R("A double-ring state, where the text read so far is a complete word, is an **accepting state**. The bookmark always sits at the last accepting state reached.", [mark("r1")]),
        R("This is the longest match rule from block 01, also called **maximal munch**. Keep reading while some arrow exists. When stuck, go back to the last accepting state.", [unmark("r1"), mark("r2")]),
        R("Giving back characters that were read but not used, like `z`, is to **retract** them. Her slide says: emit that token, and retract `z` for the next scan.", [unmark("r2"), appear("r3")]),
      ], { legacyStep: 9, source: "Lecture 05 pp. 4–5" }),
    S("c02-watch", "watchout", "Watch out: a double ring is not a stop sign",
      st(code("inp", ">=z", 500, 110), label("wl", "stop at the first double ring", 250, 230, { tone: "trap", hidden: true }),
        code("wrong", "GT  ASSIGN  ID", 250, 300, { tone: "trap", hidden: true }),
        label("rl", "stop only when stuck", 750, 230, { tone: "reason", hidden: true }), code("right", "GE  ID", 750, 300, { tone: "reason", hidden: true })),
      [
        R("The common slip is to stop at the first double ring. Then `>=z` gives !!GT, then ASSIGN for the `=`!!, then ID for `z`: three tokens.", [appear("wl", "wrong")]),
        R("The right answer is GE, then ID: two tokens. ++Reaching a double ring is not a reason to stop.++ Only being stuck is.", [appear("rl", "right")]),
      ], { legacyStep: 9, source: "Lecture 05 p. 5" }),
    S("c02-check", "check", "Check: three rules, one input",
      st(codeL("k1", "\"<\"      LT", 300, 180), codeL("k2", "\"<=\"     LE", 300, 250), codeL("k3", "[0-9]+   NUM", 300, 320), code("ki", "input:  <=5", 500, 440)),
      [R("Each rule is a pattern, then its token. Text in double quotes, like `\"<=\"`, means exactly those characters. `[0-9]+` is one or more digits, from block 01.")],
      {
        legacyStep: 10,
        check: {
          prompt: "A lexer has the three rules shown. What tokens does it give for `<=5`?",
          options: ["LT, then an error at `=`, then NUM", "LE NUM", "LT LE NUM"],
          answer: 1,
          why: "From the first character, LT can match 1 character and LE can match 2. Longest match takes the 2-character LE. The scan then restarts at `5`, which NUM matches. So the tokens are LE, then NUM.",
          wrong: {
            "0": "That stops at the first complete word, `<`. But `<=` is longer and still possible, so the lexer keeps reading.",
            "2": "Each character is used once. `<` cannot be both part of LT and part of LE.",
          },
        },
      }),
    S("c02-exam", "exam", "Exam line: define longest match",
      st(tape("gx", ">=z", 200), chip("ge2", "GE  >=", 400, 340, { tone: "reason" }), chip("z2", "z retracted", 640, 340, { tone: "look" })),
      [
        R("[[Define longest match: keep consuming characters while some transition exists; when stuck, back up to the last accepting state and emit that token.]]"),
        R("Say both halves, 'keep going' and 'back up'. Use her example: on `>=z` the lexer emits GE for `>=` and retracts `z`.", [mark("ge2")]),
      ], { legacyStep: 13, source: "Lecture 05 pp. 4–5" }),
  ]);

// ===== c03 · Ties =====
const TIE_GROUPS = [{ disp: "keyword rule", pats: ["if|for"] }, { disp: "name rule", pats: ["[a-z]+"] }];
const TIE_WORDS = ["if", "iffy", "for", "format"];
const tieRow = (w) => {
  const s = runLex(TIE_GROUPS, w)[0];
  return { kw: s.glen[0], id: s.glen[1], win: s.group === 0 ? w.toUpperCase() : "ID" };
};
const TCX = [150, 390, 630, 850];
const tieTable = () => [
  ["input", "name rule", "keyword rule", "winner"].map((h, c) => label("th" + c, h, TCX[c], 120, { tone: "muted" })),
  TIE_WORDS.map((w, r) => {
    const t = tieRow(w);
    const y = 200 + 80 * r;
    return [code(`tw${r}`, w, TCX[0], y), label(`tid${r}`, `${t.id} chars`, TCX[1], y, H), label(`tkw${r}`, `${t.kw} chars`, TCX[2], y, H),
      code(`twin${r}`, t.win, TCX[3], y, H)];
  }),
];
const tieShow = (r) => [appear(`tid${r}`, `tkw${r}`, `twin${r}`), trace(`tid${r}`, `tkw${r}`, `twin${r}`)];
C("c03", "A tie: the rule written first wins",
  "Longest match is applied first; rule priority only breaks a tie between equal lengths, and the rule listed first wins.",
  [
    S("c03-why", "why", "Two rules, the same length",
      st(codeL("k1", "if        special word", 200, 180), codeL("k2", "[a-z]+    any name", 200, 260), code("inp", "if", 500, 400),
        label("both", "both match 2 letters", 500, 480, { tone: "look", hidden: true })),
      [
        R("Longest match settles most cases, but not all. A language has a rule for the special word `if`, and a rule for names made of letters. On the input `if`, both rules match ==exactly two letters==.",
          [mark("inp"), appear("both")]),
        R("Same length, two rules. Is it the special word, or a name like `total`? We need a second rule, used only for a tie. Think of a photo finish in a race, settled by a fixed lane order.", [unmark("inp")]),
      ], { legacyStep: 11, source: "Lecture 05 p. 6" }),
    S("c03-build", "build", "Her table, row by row",
      st(tieTable()),
      [
        R("Her table. On `if`, the name rule matches 2 characters and the keyword rule also matches 2. A tie, so the keyword wins: IF.", [tieShow(0)]),
        R("On `iffy`, the name rule matches all 4 letters, but the keyword rule only the first 2. ++Longer wins, no tie needed++: one ID.", [tieShow(1)]),
        R("`for` ties at 3 letters, so FOR. `format` gives 6 against 3, so one ID.", [tieShow(2), tieShow(3)]),
        R("So the tie-break matters only when the lengths are equal. The keywords are listed first, so they win every tie.", [mark("twin0", "twin2")]),
      ], { legacyStep: 12, source: "Lecture 05 p. 6 (her if / iffy / for / format table)" }),
    S("c03-name", "name", "Name it: rule priority, shadowed rule",
      st(codeL("o1", "1.  \"if\"     → IF", 220, 200), codeL("o2", "2.  [a-z]+   → ID", 220, 280),
        label("ol", "earlier rule wins a tie", 500, 380, { tone: "reason", hidden: true })),
      [
        R("Breaking a tie by a fixed order is **rule priority**. In the scanner tools we meet soon, the order is simply the order you write the rules: ==the earlier rule wins==.", [appear("ol")]),
        R("If a broad rule comes first, a later rule may never win at all, because the broad rule always matches at least as much. That later rule is a **shadowed rule**.", [mark("o2")]),
        R("So the habit is: special words first, general names after.", [unmark("o2"), mark("o1")], "Lamba match pehle; tie ho to jo rule upar likha, woh jeetega."),
      ], { legacyStep: 12, source: "Lecture 05 p. 6; Lecture 15 Lex&Yacc p. 8 (ties go to the rule listed first)" }),
    S("c03-watch", "watchout", "Watch out: the broad rule written first",
      st(codeL("b1", "1.  \"=\"     ASSIGN", 220, 120), codeL("b2", "2.  \"==\"    EQ", 220, 180), codeL("b3", "3.  [a-z]+  ID", 220, 240), codeL("b4", "4.  \"if\"    IF", 220, 300, { tone: "trap" }),
        code("bin", "input:  if==iffy", 500, 390), code("bout", "ID EQ ID", 500, 470, { hidden: true, tone: "trap" }),
        label("warn", "the tool warns: rule cannot be matched", 500, 545, { tone: "trap", hidden: true })),
      [
        R("Here the name rule `[a-z]+` sits above `\"if\"`. Input: `if==iffy`. On `if`, both match 2 letters, and the earlier rule wins. !!So `if` comes out as ID, not IF.!!", [mark("b3")]),
        R("`==` beats `=` by length, so EQ. `iffy` is ID. Output: `ID EQ ID`. The real tool even prints a warning that rule 4 can never match. ++Rule 4 is shadowed.++",
          [appear("bout", "warn")]),
      ], { legacyStep: 12, source: "Flex run of lex/order_bad.l (new example); Lecture 07 p. 12" }),
    S("c03-try", "try", "Try it: longest match and priority",
      st(code("hint", "if   iffy   <=   <", 500, 300)),
      [R("Type your own lines. Try `if`, `iffy`, `ifx`, `<`, `<=` and `if<=x`. Each box shows the lexeme and the token that won.")],
      { legacyStep: 13, widget: { kind: "tokenizer", start: "if iffy <= 10" } }),
    S("c03-check", "check", "Check: fixed order",
      st(codeL("g1", "1.  \"if\"    IF", 220, 130), codeL("g2", "2.  \"=\"     ASSIGN", 220, 190), codeL("g3", "3.  \"==\"    EQ", 220, 250), codeL("g4", "4.  [a-z]+  ID", 220, 310),
        code("gin", "input:  if==iffy", 500, 420)),
      [R("Same input as before, but now `\"if\"` is written first. Compare lengths first, then order.")],
      {
        legacyStep: 13,
        check: {
          prompt: "With the rules in this order, what does `if==iffy` give?",
          options: ["IF EQ ID", "IF ASSIGN ASSIGN ID", "ID EQ ID"],
          answer: 0,
          why: "On `if`, rules 1 and 4 both match 2 letters, a tie, and rule 1 is written first, so IF. On `==`, EQ matches 2 characters and ASSIGN only 1, so EQ. On `iffy`, rule 4 matches 4 letters and rule 1 only 2, so ID.",
          wrong: {
            "1": "`=` matches 1 character but `==` matches 2. Longest match takes EQ before order is ever used.",
            "2": "That was the old order. Now `\"if\"` is above `[a-z]+`, so it wins the tie on `if`.",
          },
        },
      }),
    S("c03-exam", "exam", "Exam line: which token wins",
      st(code("x1", "if    → IF   (tie, earlier rule)", 500, 220), code("x2", "iffy  → ID   (longer match)", 500, 320)),
      [
        R("[[Longest match is applied first; rule priority only breaks a tie between equal lengths, and the rule listed first wins.]]"),
        R("Her favourite pair: `if` gives IF by priority, and `iffy` gives ID by longest match alone. A shadowed keyword rule is a bug: put keywords above the name rule.", [mark("x2")]),
      ], { legacyStep: 13, source: "Lecture 05 p. 6" }),
  ]);


// ===== c04 · Peeking ahead and buffering =====
// double buffer: block A "a = tot" + eof, block B "al + 1;" + eof
const DBA = "a = tot", DBB = "al + 1;";
const dbX = (blk, i) => (blk === 0 ? 70 : 530) + i * PITCH;
const dbEls = () => [
  box("blkA", "block 1", 230, 110, { w: 200 }), box("blkB", "block 2", 690, 110, { w: 200 }),
  Array.from(DBA).map((c, i) => char(`dbt${i}`, show(c), dbX(0, i), 220, SHOW[c] ? { tone: "muted" } : {})),
  chip("eofA", "eof", dbX(0, 6) + 60, 220, { tone: "reason", w: 72 }),
  Array.from(DBB).map((c, i) => char(`dbt${7 + i}`, show(c), dbX(1, i), 220, SHOW[c] ? { tone: "muted" } : {})),
  chip("eofB", "eof", dbX(1, 6) + 60, 220, { tone: "reason", w: 72 }),
  label("lb", "start of word", dbX(0, 4), 300, { tone: "look", hidden: true }),
  label("fw0", "runner", dbX(0, 6), 360, { tone: "look", hidden: true }),
  label("fw1", "runner", dbX(0, 6) + 60, 360, { tone: "look", hidden: true }),
  label("fw2", "runner", dbX(1, 2), 360, { tone: "look", hidden: true }),
  code("word", "total", 500, 470, { hidden: true, tone: "reason" }),
];
C("c04", "Peeking ahead and buffering",
  "Lookahead: peek at one character without consuming it; multi-symbol lookahead is a chain of single peeks (<<=); a double buffer with sentinels keeps lookahead from stalling.",
  [
    S("c04-why", "why", "Has the number ended?",
      st(tape("p4", "42x", 200), label("q", "is the number over?", 500, 320, { tone: "look", hidden: true }),
        label("maybe", "it could still be 427…", 500, 400, { tone: "muted", hidden: true })),
      [
        R("Think about `42x`. After reading `4` and `2`, has the number ended? The lexer cannot know yet. The next character might be another digit, as in `427`.",
          [dim("p4t0", "p4t1"), appear("q", "maybe")]),
        R("So it must look at one more character, `x`, to learn that the number is over. But `x` is not part of the number. ==It must stay unused==, ready to start the next word.", [mark("p4t2")]),
      ], { legacyStep: 14, source: "Lecture 05 p. 11" }),
    S("c04-build", "build", "Scanning 42x",
      st(tape("q4", "42x", 140), label("st0", "digit: keep going", 500, 250, H),
        label("st1", "not a digit: stop", 500, 310, { tone: "look", hidden: true }),
        chip("num", "NUM   42", 400, 420, { tone: "reason", hidden: true }), label("xs", "x stays for the next word", 680, 420, { tone: "look", hidden: true })),
      [
        R("Read `4`: a digit, keep going. Read `2`: a digit, keep going. Both are used up.", [dim("q4t0"), dim("q4t1"), appear("st0")]),
        R("Now ==look at `x` without using it up==. It is not a digit, so the number stops here.", [mark("q4t2"), appear("st1")]),
        R("Send NUM with lexeme `42`. The `x` was only looked at, never used, so the next word starts from it. One look was enough to decide.", [appear("num", "xs")]),
      ], { legacyStep: 14, source: "Lecture 05 p. 11 (scanning \"42x\")" }),
    S("c04-build2", "build", "A chain of looks: <<=",
      st(tape("sh", "<<=", 140),
        label("c0", "use", tapeX(0, 3), 220, H), label("c1", "look 1: yes, use", tapeX(1, 3), 270, H), label("c2", "look 2: yes, use", tapeX(2, 3), 320, H),
        chip("tok", "SHL_ASSIGN   <<=", 500, 440, { tone: "reason", hidden: true })),
      [
        R("Some operators need more than one look. Take `a <<= 2;` from her slide. The lexer reads the first `<`.", [dim("sht0"), appear("c0")]),
        R("It looks at the next character: another `<`, which can extend the word, so it uses it. Now it has `<<`.", [mark("sht1"), appear("c1"), dim("sht1")]),
        R("It looks again: `=`, so it uses that too. The token is SHL_ASSIGN with lexeme `<<=`. That took ==two looks, each at one character==, one after the other.",
          [unmark("sht1"), mark("sht2"), appear("c2"), dim("sht2"), appear("tok")]),
      ], { legacyStep: 15, source: "Lecture 05 p. 12" }),
    S("c04-build3", "build", "Two blocks of input",
      st(dbEls()),
      [
        R("Fetching characters one by one from the disk is slow. So the lexer copies big blocks of the file into memory, ==two blocks== side by side.", [mark("blkA", "blkB")]),
        R("Two markers move over them. One stays on the first letter of `total`; the runner reads ahead.",
          [unmark("blkA", "blkB"), appear("lb", "fw0")]),
        R("Each block ends with a special `eof` character. At it, the lexer jumps to the other block, already refilled. ++One test answers two questions++: which character, and is the block over?",
          [hide("fw0"), appear("fw1"), mark("eofA")]),
        R("`total` starts in block 1 and ends in block 2. Nothing waited for the disk.", [unmark("eofA"), hide("fw1"), appear("fw2", "word")]),
      ], { legacyStep: 16, source: "Lecture 05 p. 14 (double buffer, lexemeBegin, forward, eof sentinel)" }),
    S("c04-build4", "build", "Holding the word while it grows",
      st(tape("tb", "ab12 =", 100),
        range(0, 4).map((k) => slot(`bs${k}`, "", 260 + 120 * k, 260, { w: 100 })),
        range(0, 4).map((k) => label(`bl${k}`, `buf[${k}]`, 260 + 120 * k, 320, { tone: "muted" })),
        chip("nul", "'\\0'", 740, 400, H), label("ung", "pushed back with ungetc", tapeX(4, 6), 180, { tone: "look", hidden: true }),
        code("str", "buf holds \"ab12\"", 500, 500, { hidden: true, tone: "reason" })),
      [
        R("While reading a word, the lexer copies each character into a small array, one box at a time. A counter `i` says how many boxes are full.",
          [fly("tbt0", "bs0"), fly("tbt1", "bs1"), fly("tbt2", "bs2"), fly("tbt3", "bs3")]),
        R("It reads one character too many, the space, to see that the word ended. It pushes that space back with `ungetc`, so the next word can use it.", [mark("tbt4"), appear("ung")]),
        R("Then it writes `'\\0'` in the next box. In C this marks the end of a string, so `buf` now holds the text `ab12`.", [appear("nul"), fly("nul", "bs4"), appear("str")]),
      ], { legacyStep: 20, source: "Lecture 05 p. 20 (scan_word, buf[MAX_LEXEME], ungetc, '\\0')" }),
    S("c04-name", "name", "Name it: peek, lookahead, double buffer, sentinel, token buffer",
      st(code("n1", "42x      one peek", 500, 150, H), code("n2", "<<=      two peeks, one at a time", 500, 240, H),
        code("n3", "eof      end of each block", 500, 330, H), code("n4", "buf[i]   the current word", 500, 420, H)),
      [
        R("Looking at the next character without using it up is a **peek**. The characters a lexer must see beyond the current word are its **lookahead**.", [appear("n1", "n2"), mark("n1")]),
        R("`42x` needed one peek, and `<<=` a chain of two. The two blocks are a **double buffer**. The end marker in each block is a **sentinel**, written `eof`.", [unmark("n1"), appear("n3")]),
        R("The array holding the current word is the **token buffer**. Her slide calls the two markers `lexemeBegin` and `forward`.", [appear("n4")]),
      ], { legacyStep: 16, source: "Lecture 05 pp. 11–14, 20" }),
    S("c04-watch", "watchout", "Watch out: one character per peek",
      st(code("w1", "peek 2 characters at once", 280, 160, { tone: "trap" }), code("w2", "peek, then peek again", 760, 160, { tone: "reason" }),
        code("f1", "DO 5 I = 1,25    a loop", 500, 330, H), code("f2", "DO 5 I = 1.25    a variable DO5I", 500, 400, H),
        label("f3", "the deciding , or . comes after a number of any length", 500, 480, { tone: "look", hidden: true })),
      [
        R("!!Wrong: 'multi-symbol lookahead looks at two characters at once.'!! Her slide is clear. It is a chain of single peeks, each looking at exactly one character.", [mark("w1")]),
        R("The real difficulty is when the number of peeks has no limit. In old FORTRAN, the comma or dot that decides between these two lines comes after a number of any length. ++No fixed count of peeks works++, so the lexer must buffer ahead and back up.",
          [unmark("w1"), appear("f1", "f2", "f3")], "Ek baar mein ek hi akshar jhaanko."),
      ], { legacyStep: 16, source: "Lecture 05 pp. 12–13" }),
    S("c04-check", "check", "Check: count the peeks",
      st(tape("ck", "**=", 220), label("ckl", "the first * is already used", 500, 330, { tone: "muted" })),
      [R("Use the `<<=` chain you just watched, but with a different operator.")],
      {
        legacyStep: 15,
        check: {
          prompt: "The lexer has used the first `*` of `**=`. How many single peeks does it make to finish the token?",
          options: ["1", "2", "3"],
          answer: 1,
          why: "Peek 1 sees `*`, which extends the word, so it is used: `**`. Peek 2 sees `=`, also used: `**=`. Two peeks, each looking at exactly one character, the same shape as `<<=`.",
          wrong: {
            "0": "One peek gets you only to `**`. The `=` needs a second peek.",
            "2": "After the first `*` only two characters are left, so at most two peeks finish the token.",
          },
        },
      }),
    S("c04-exam", "exam", "Exam line: lookahead and buffering",
      st(code("e1", "peek: look, do not consume", 500, 200), code("e2", "<<=  =  two single peeks", 500, 290), code("e3", "lexemeBegin · forward · eof", 500, 380)),
      [
        R("[[Lookahead: peek at one character without consuming it; multi-symbol lookahead, as in `<<=`, is a chain of single peeks.]]"),
        R("If asked about buffering, draw the two blocks with `lexemeBegin`, `forward` and an `eof` sentinel at the end of each, and say why: lookahead never waits for the disk.", [mark("e3")]),
      ], { legacyStep: 19, source: "Lecture 05 pp. 11–14" }),
  ]);

// ===== c05 · What the scanner throws away, and what it reports =====
const SNIP = ["int total = 12;  // running sum", "/* accumulate", "     values */", "if (total >= max) total = 0;"];
C("c05", "What the scanner throws away, and what it reports",
  "Comments and whitespace produce no tokens, yet every newline inside them still advances the line count; on a lexical error, report it and keep scanning.",
  [
    S("c05-why", "why", "Skip it, but keep counting",
      st(code("s1", "x  =  1 ;", 500, 170), label("sl", "spaces: for people, not for the parser", 500, 240, { tone: "muted" }),
        code("s2", "error at line 4", 500, 380, { hidden: true, tone: "trap" }), label("s2l", "which line? the newlines decide", 500, 450, { tone: "look", hidden: true })),
      [
        R("Spaces, tabs, new lines and notes for people help us read code. They separate words but are never words themselves. The lexer must skip them.", [mark("s1")]),
        R("But it cannot forget them completely. When it reports a mistake, it says ==which line==. So every new line it skips must still be counted.", [unmark("s1"), appear("s2", "s2l")]),
      ], { legacyStep: 17, source: "Lecture 05 p. 16" }),
    S("c05-build", "build", "Her snippet: line numbers survive",
      st(SNIP.map((l, k) => codeL("l" + k, l, 24, 110 + 62 * k)), chip("ln", "line 1", 880, 110, { tone: "look" }),
        code("rec", "<KEYWORD, \"if\", line 4>", 500, 440, { hidden: true, tone: "reason" }),
        label("tot", "15 tokens, then EOF on line 5", 500, 520, { tone: "muted", hidden: true })),
      [
        R("Her snippet. Line 1 gives five tokens: `int`, `total`, `=`, `12`, `;`. Then `//` starts a note that runs to the end of the line. The note is skipped, ==but its newline is counted==.",
          [mark("l0"), set("ln", "line 2")]),
        R("`/*` starts a note that can cover many lines, until `*/`. The lexer throws away every character inside, yet counts each newline: line 3, then line 4.",
          [unmark("l0"), dim("l1", "l2"), set("ln", "line 3"), set("ln", "line 4")]),
        R("So `if` is reported on line 4, not line 2. The notes produced no tokens at all. The whole snippet gives 15 tokens, then EOF on line 5.", [mark("l3"), appear("rec", "tot")]),
      ], { legacyStep: 17, source: "Lecture 05 pp. 17–18, 23–24 (her snippet); flex run of lex/stream.l" }),
    S("c05-build2", "build", "A bad character: report it, keep going",
      st(tape("er", "int x = 3@14;", 110), code("msg", "bad character '@' at line 1", 500, 260, { hidden: true, tone: "trap" }),
        code("res", "int  x  =  3  14  ;", 500, 400, { hidden: true, tone: "reason" }), label("resl", "scanning carries on", 500, 470, { tone: "muted", hidden: true })),
      [
        R("Now a mistake. In `int x = 3@14;` no token's pattern can start with `@`. Every rule fails at that spot.", [mark("ert9")]),
        R("The lexer does not give up. It reports the bad character and its line, ==deletes the `@`==, and carries on from the next character.", [appear("msg"), hide("ert9")]),
        R("Scanning resumes and gives `int x = 3 14 ;`. ++Every error in the file shows up in one run++, instead of one error per run.", [appear("res", "resl")]),
      ], { legacyStep: 23, source: "Lecture 05 p. 9 (int x = 3@14;)" }),
    S("c05-name", "name", "Name it: line comment, block comment, illegal character, error recovery",
      st(labelL("e0", "@             no token uses this character", 60, 230, H), labelL("e1", "\"hello        string never closed", 60, 280, H),
        labelL("e2", "/* note…      comment never closed", 60, 330, H), labelL("e3", "3.14.5  2e    broken number", 60, 380, H), labelL("e4", "'\\q'          unknown escape", 60, 430, H),
        code("cm", "//  …   and   /* … */", 500, 120)),
      [
        R("A note from `//` to the end of the line is a **line comment**. A note between `/*` and `*/` is a **block comment**. Neither ever becomes a token.", [mark("cm")]),
        R("Her five kinds of lexical error are listed below. `@` is an **illegal character**: it belongs to no token's pattern.", [unmark("cm"), appear("e0", "e1", "e2", "e3", "e4"), trace("e0", "e1", "e2", "e3", "e4")]),
        R("Carrying on after an error is **error recovery**. Her four moves: never stop at the first error; delete the bad character; insert a missing closing quote; or skip ahead to a safe point.", [mark("e0")], "Galti likho, aage badho."),
      ], { legacyStep: 22, source: "Lecture 05 pp. 8–9" }),
    S("c05-watch", "watchout", "Watch out: a greedy comment rule",
      st(code("g", "\"/*\"(.|\\n)*\"*/\"", 500, 110), tape("gc", "/* a */ x /* b */", 230),
        label("gw", "one giant comment: x is swallowed", 500, 330, { tone: "trap", hidden: true })),
      [
        R("Her lab file skips block comments with this pattern: `/*`, then any characters, then `*/`. Try it on `/* a */ x /* b */`.", [mark("g")]),
        R("Longest match strikes. The middle part can run past the first `*/` to the last one. !!So the variable `x` vanishes into one giant comment.!! ++Longest match always prefers the longer comment.++",
          [unmark("g"), trace(tids("gc", 0, 16)), appear("gw"), mark("gct8")]),
      ], { legacyStep: 18, source: "Lab labs/lecture-15/TokenTypes.l, flex run on /* a */ x /* b */" }),
    S("c05-check", "check", "Check: which line?",
      st(codeL("k1", "x = 1; /* a", 300, 180), codeL("k2", "b", 300, 240), codeL("k3", "c */ y = 2;", 300, 300)),
      [R("Count newlines as the lexer does, including the ones inside the note.")],
      {
        legacyStep: 17,
        check: {
          prompt: "On which line does the lexer report the token `y`?",
          options: ["line 1", "line 2", "line 3"],
          answer: 2,
          why: "The block comment starts on line 1 and ends on line 3. The lexer throws away its characters but still counts the two newlines inside it. So `y`, after the `*/`, is on line 3.",
          wrong: {
            "0": "Line 1 would be right only if the newlines inside the comment were ignored. They are still counted.",
            "1": "The comment contains two newlines, not one: after `a` and after `b`.",
          },
        },
      }),
    S("c05-exam", "exam", "Exam line: skipping and errors",
      st(code("x1", "no tokens from comments or spaces", 500, 180), code("x2", "newlines still count", 500, 260), code("x3", "report · delete / insert / skip · go on", 500, 340)),
      [
        R("[[Comments and whitespace produce no tokens, but every newline inside them still increases the line count; on an error, report it and keep scanning.]]"),
        R("For an error question, name the type with an example, such as `@` or `\"hello`, and give its recovery: delete, insert or skip ahead.", [mark("x3")]),
      ], { legacyStep: 24, source: "Lecture 05 pp. 8–9, 16–18" }),
  ]);


// ===== c06 · Lex and its three parts =====
const WC_DEFS = ["%{", "#include <stdio.h>", "int words = 0;", "%}", "letter   [a-z]", "%option noyywrap", "%%"];
const WC_RULES = ["{letter}+   { words++; printf(\"<word>\"); }", "[0-9]+      { printf(\"<NUM>\"); }", "%%"];
const WC_MAIN = ["int main(void) {", "    yylex();", "    printf(\"words = %d\\n\", words);", "    return 0;", "}"];
C("c06", "Lex: a scanner generator, and its three parts",
  "A Lex file has three parts in fixed order: definitions (%{ C %} and name pattern) %% rules (pattern { action }) %% user code (main and helpers).",
  [
    S("c06-why", "why", "Why write rules instead of a scanner?",
      st(box("hand", "by hand: about 150 lines of C", 270, 200, { w: 420 }), box("rules", "rules: about 10 lines", 760, 200, { w: 360, tone: "reason", hidden: true }),
        label("hl", "every new token = new states by hand", 270, 290, { tone: "trap" }),
        label("rl", "a tool writes the C for you", 760, 290, { tone: "reason", hidden: true })),
      [
        R("Everything so far, longest match, ties, peeks and skipping, can be written by hand in C. Her hand-written scanner for a small language is about 150 lines. Every new token means new states, written by hand.", [mark("hand")]),
        R("But the token rules are just patterns, written as regular expressions. What if you wrote only the patterns, with what to do for each one, and ==a tool wrote the scanner for you==?",
          [unmark("hand"), appear("rules", "rl")]),
      ], { legacyStep: 47, source: "Lecture 07 p. 9 (~10 rules replace ~150 lines)" }),
    S("c06-build", "build", "Part 1, line by line",
      st(WC_DEFS.map((l, k) => codeL("d" + k, l, 60, 70 + 64 * k, H)), label("tag1", "part 1: setup", 800, 230, { tone: "look", hidden: true })),
      [
        R("Here is a tiny file for the tool, built line by line. It starts with ordinary C between `%{` and `%}`. The tool copies it straight into the scanner it writes: here, a counter `words`.",
          [appear("d0", "d1", "d2", "d3"), appear("tag1")]),
        R("Next, a shorthand: `letter   [a-z]`. A name, some space, then a pattern. Later lines can write `{letter}` instead of repeating `[a-z]`.", [appear("d4"), mark("d4")]),
        R("`%option noyywrap` is a setting line, explained in concept 9. A line holding only `%%` ends part 1.", [unmark("d4"), appear("d5", "d6"), mark("d6")]),
      ], { legacyStep: 26, source: "L9_Lex pp. 3–4; lex/wc.l (new example in her format)" }),
    S("c06-build2", "build", "Parts 2 and 3",
      st(box("p1c", "part 1: setup (7 lines)", 500, 60, { w: 420, tone: "muted" }),
        WC_RULES.map((l, k) => codeL("r" + k, l, 24, 150 + 64 * k, H)),
        codeL("m0", "int main(void) { … }", 24, 360, H), label("ml", "runs the rules, then prints the count", 640, 420, { tone: "muted", hidden: true }),
        label("tag2", "part 2: rules", 830, 105, { tone: "look", hidden: true }), label("tag3", "part 3: plain C", 800, 360, { tone: "look", hidden: true })),
      [
        R("Part 2 holds the rules, one per line. Each is a pattern, some space, then C code in braces. `{letter}+` means one or more letters: count a word and print `<word>`.",
          [appear("r0", "tag2"), mark("r0")]),
        R("`[0-9]+`, one or more digits, prints `<NUM>`. A second line holding only `%%` ends the rules.", [unmark("r0"), appear("r1", "r2")]),
        R("Part 3 is plain C, copied as it is. Its `main` starts the scanning, which runs the rules until the input ends, and then prints the count.", [appear("m0", "ml", "tag3")]),
      ], { legacyStep: 27, source: "L9_Lex pp. 5–6; lex/wc.l" }),
    S("c06-name1", "name", "Name it: Lex, Flex, Yacc, action, yylex",
      st(codeL("rr", WC_RULES[0], 24, 140), label("pat", "pattern", 120, 210, { tone: "look", hidden: true }), label("act", "action", 640, 210, { tone: "look", hidden: true }),
        WC_MAIN.map((l, k) => codeL("mm" + k, l, 60, 300 + 56 * k, H))),
      [
        R("The tool is **Lex**. The free, faster version everyone runs today is **Flex**. Both read exactly this kind of file and write a scanner in C. Lex's partner, **Yacc**, writes parsers the same way.", []),
        R("The C code in braces after a pattern is the rule's **action**. It runs each time its pattern matches.", [appear("pat", "act")]),
        R("**yylex** is the scanning function Lex writes. Here is part 3 in full: its call `yylex()` runs the rules on the input until it ends.", [appear(WC_MAIN.map((_, k) => "mm" + k)), mark("mm1")]),
      ], { legacyStep: 25, source: "L9_Lex pp. 2–5; Lecture 15 Lex&Yacc p. 5" }),
    S("c06-name2", "name", "Name it: the three sections",
      st(box("s1", "%{ C %}   ·   name  pattern   ·   %option", 500, 110, { w: 760 }), label("x1", "%%", 500, 185, { tone: "muted" }),
        box("s2", "pattern   { action }", 500, 260, { w: 760 }), label("x2", "%%", 500, 335, { tone: "muted" }),
        box("s3", "main( ), helpers: copied as is", 500, 410, { w: 760 })),
      [
        R("Part 1 is the **definitions section**: C code between `%{` and `%}`, named shorthands like `letter [a-z]`, and `%option` lines.", [mark("s1")]),
        R("Part 2 is the **rules section**: a pattern and its action on each line. Part 3 is the **user code section**: plain C such as `main`, copied as is.", [unmark("s1"), mark("s2", "s3")]),
        R("A `%%` line separates the parts, always in this order. If the user code section is empty, Lex supplies a `main` that just calls `yylex()`.", [unmark("s2", "s3"), mark("x1", "x2")], "Teen hisse, do lakeeren."),
      ], { legacyStep: 25, source: "L9_Lex pp. 3–5" }),
    S("c06-watch", "watchout", "Watch out: each line has its place",
      st(labelL("wl", "in the definitions section:", 60, 140, { tone: "muted" }), codeL("w1", "letter  [a-z]  { words++; }", 60, 200, { tone: "trap" }),
        codeL("w2", "letter  [a-z]", 60, 290, { tone: "reason", hidden: true }),
        labelL("wr", "in the rules section:", 60, 380, { tone: "muted", hidden: true }), codeL("w3", "{letter}+   { words++; }", 60, 440, { tone: "reason", hidden: true })),
      [
        R("!!An action written in the definitions section is wrong.!! Part 1 only names patterns, `name pattern`, with no braces after them.", [mark("w1")]),
        R("Actions belong in the rules section, on the same line as their pattern. ++Each section has a fixed job++, so a line's position tells you what it must look like.",
          [unmark("w1"), appear("w2", "wr", "w3")]),
      ], { legacyStep: 26, source: "L9_Lex pp. 4–6" }),
    S("c06-check", "check", "Check: where does it go?",
      st(code("q", "digit   [0-9]", 500, 250)),
      [R("Look at the shape of the line: a name, then a pattern, and nothing else.")],
      {
        legacyStep: 30,
        check: {
          prompt: "In which section of a Lex file does the line `digit   [0-9]` belong?",
          options: ["definitions section", "rules section", "user code section"],
          answer: 0,
          why: "A name followed by a pattern, with no action, is a shorthand definition. Shorthands live in the definitions section, before the first `%%`. Rules later use it as `{digit}`.",
          wrong: {
            "1": "A rule needs an action in braces after its pattern. This line has a name and a pattern only.",
            "2": "The user code section holds plain C such as `main`. A pattern is not C code.",
          },
        },
      }),
    S("c06-exam", "exam", "Exam line: the Lex file",
      st(code("e1", "definitions", 500, 130), code("e2", "%%", 500, 210), code("e3", "rules", 500, 290), code("e4", "%%", 500, 370), code("e5", "user code", 500, 450)),
      [
        R("[[Lex file: definitions (%{ C %} and name pattern) %% rules (pattern { action }) %% user code (main and helpers), always in this order.]]"),
        R("In a fill-the-blank, first decide which section the blank is in. A blank in the definitions section is always a name, then a pattern.", [mark("e1")]),
      ], { legacyStep: 30, source: "L9_Lex p. 3" }),
  ]);

// ===== c07 · How a Lex program picks a rule =====
const TRY = [
  { disp: "[\\t ]+", pats: ["[\\t ]+"], act: "nothing (skip)" },
  { disp: "rain | rose", pats: ["rain", "rose"], act: "word!! That is my favorite." },
  { disp: "love | story", pats: ["love", "story"], act: "word!! I like a love story. ^_~" },
  { disp: "\"potato chip\" | potato | chip", pats: ["\"potato chip\"", "potato", "chip"], act: "word...!! now and then, I have…" },
  { disp: "[A-Za-z]+", pats: ["[A-Za-z]+"], act: "word..., what is that?" },
  { disp: ".|\\n", pats: [".|\\n"], act: "print it as is" },
];
const textLout = (p, k, y) => text(`${p}o${k}`, " ", 560, y, { w: 860, hidden: true });
function tryStage(p, input) {
  const items = matcher(p, input, TRY, { outLines: 0 });
  return [...items, textLout(p, 0, 518), textLout(p, 1, 566)];
}
const RB = runLex(TRY, "rainbow\n");
const PC = runLex(TRY, "potato chips\n");
const CID_IN = "int a1 = b2 + 3;\n";
const CID = runLex([{ disp: "{letter}({letter}|{digit})*", pats: ["{letter}({letter}|{digit})*"] }], CID_IN, { letter: "[A-Za-z]", digit: "[0-9]" });
C("c07", "How a Lex program picks a rule",
  "To predict a Lex program's output: at each position list every rule's match length; the longest wins, a tie goes to the earlier rule, and unmatched characters are echoed.",
  [
    S("c07-why", "why", "What will her program print?",
      st(tryStage("tw", "rainbow\n")),
      [
        R("Here is her lab program `try_lex.l`. In her file, `rain` is followed by `|` instead of an action: 'same action as the next line'. So `rain` and `rose` share one reply. Grey notes show what is printed; `word` is the matched text.", [mark("twr1")]),
        R("Quotes make text exact, so `\"potato chip\"` includes its space. A `.` means any one character except newline, so `.|\\n` is any one character at all.", [unmark("twr1"), mark("twr3", "twr5")]),
        R("Type `rainbow` and press Enter. `rain` fits the first four letters, and `[A-Za-z]+` fits letters. ==Which rule runs, and what is printed?==", [unmark("twr3", "twr5"), mark("twt0")]),
      ], { legacyStep: 28, source: "L9_Lex p. 6 (try_lex.l)" }),
    S("c07-build", "build", "rainbow: the longer match wins",
      st(tryStage("rb", "rainbow\n")),
      [
        R("Every rule tries at the first character, `r`. `rain` matches 4 characters. `[A-Za-z]+` keeps going to 7. `.|\\n` could take just 1.", tryMoves("rb", RB[0], TRY)),
        R("Longest match: 7 beats 4, so `[A-Za-z]+` wins. Its action prints the matched word and a reply. All 7 letters are now used up.", winMoves("rb", RB[0], undefined, [[0, "rainbow..., what is that?"]])),
        R("Only the newline is left. Just `.|\\n` matches it, and its action prints it unchanged, so the output ends with a blank line.",
          [...tryMoves("rb", RB[1], TRY), ...winMoves("rb", RB[1], RB[0].group, [[1, "⏎"]])]),
      ], { legacyStep: 28, source: "L9_Lex p. 6; flex run of lex/try_lex.l on rainbow" }),
    S("c07-build2", "build", "potato chips: longest match inside a rule line",
      st(tryStage("pc", "potato chips\n")),
      [
        R("Now `potato chips`. In rule line 4, `\"potato chip\"` matches 11 characters, space included, while `potato` stops at 6. `[A-Za-z]+` also stops at 6, at the space.", tryMoves("pc", PC[0], TRY)),
        R("11 is the longest, so line 4's action runs. The first 11 characters are used.", winMoves("pc", PC[0], undefined, [[0, "potato chip...!! now and then, I have a potato chip."]])),
        R("Only `s` is left before the newline. `[A-Za-z]+` matches 1 and `.|\\n` matches 1: ==a tie==. The earlier rule wins.",
          [...tryMoves("pc", PC[1], TRY), ...winMoves("pc", PC[1], PC[0].group, [[1, "s..., what is that?"]])]),
        R("The newline is printed as it is, as before. Two lines of replies from one input line.", [...tryMoves("pc", PC[2], TRY), ...winMoves("pc", PC[2], PC[1].group)]),
      ], { legacyStep: 28, source: "L9_Lex p. 6; flex run of lex/try_lex.l on potato chips" }),
    S("c07-build3", "build", "Text that no rule matches",
      st(codeL("cr", "{letter}({letter}|{digit})*   count++;", 24, 70), label("crl", "the only rule", 870, 130, { tone: "muted" }),
        tape("ci", CID_IN, 200), chip("cnt", "count = 0", 500, 300, { tone: "look" }),
        labelL("col", "printed:", 24, 410, { tone: "muted" }), code("cout", " ", 500, 410, H), code("cout2", "number of identifiers = 3", 500, 480, H),
        label("sp", "␣ is a printed space", 500, 550, { tone: "muted", hidden: true })),
      [
        R("Her lab file `countID.l` has one rule: a letter, then letters or digits, adds 1 to `count`; a one-line action may skip braces. Input: `int a1 = b2 + 3;`, then Enter.", [mark("cr")]),
        R("`int` matches: count becomes 1, and nothing is printed. Next comes a space: ==no rule matches it==.",
          [unmark("cr"), dim(tids("ci", 0, 2)), set("cnt", "count = 1"), mark("cit3")]),
        R("A character that no rule matches is printed unchanged, so the space appears in the output.",
          [set("cout", "␣"), appear("cout", "sp"), dim("cit3"), unmark("cit3")]),
        R("Likewise `a1` and `b2` are counted, while spaces, `=`, `+`, `3`, `;` and the newline are printed. Then `main` prints the count on the next line.",
          [dim(tids("ci", 4, 16)), set("cnt", "count = 3"), set("cout", "␣␣=␣␣+␣3;"), appear("cout2")]),
      ], { legacyStep: 29, source: "Lab labs/lecture-15/countID.l; flex run on int a1 = b2 + 3;" }),
    S("c07-name", "name", "Name it: the default rule, ECHO",
      st(code("dr", ".|\\n    { ECHO; }", 500, 200, H), label("drl", "her try_lex.l writes it on purpose", 500, 270, { tone: "muted" }),
        code("steps", "all try → longest → earlier on a tie → echo the rest", 500, 400, H)),
      [
        R("Printing unmatched text unchanged is Lex's **default rule**. It works as if every program ended with one hidden rule: any single character, print it.", []),
        R("The action that prints the matched text unchanged is called **ECHO**. Her `try_lex.l` writes `.|\\n { ECHO; }` on purpose, so the newline is handled by her own rule.", [appear("dr"), mark("dr")]),
        R("So, to trace any Lex program: at each spot every rule tries, longest match wins, a tie goes to the earlier rule, and leftover characters are echoed.", [unmark("dr"), appear("steps")], "Koi rule nahi mila? Jaisa hai waisa chhaap do."),
      ], { legacyStep: 29, source: "L9_Lex p. 6; Lecture 15 Lex&Yacc p. 8" }),
    S("c07-watch", "watchout", "Watch out: order does not beat length",
      st(code("in", "rainbow", 500, 100), labelL("wl", "wrong: rain is written first", 60, 200, { tone: "trap" }),
        textL("w1", "rain!! That is my favorite.", 60, 250, { tone: "trap" }), textL("w2", "bow..., what is that?", 60, 290, { tone: "trap" }),
        labelL("rl", "right: 7 letters beat 4", 60, 390, { tone: "reason", hidden: true }), textL("r1", "rainbow..., what is that?", 60, 440, { tone: "reason", hidden: true })),
      [
        R("!!Wrong: '`rain` is written first, so it wins on `rainbow`.'!! That would print two lines, one for `rain` and one for `bow`.", [mark("wl")]),
        R("Rule order is only for ties. `[A-Za-z]+` matches 7 letters against 4, so ++the longer match wins whatever the order++, and a single line is printed.", [unmark("wl"), appear("rl", "r1")]),
      ], { legacyStep: 28, source: "flex run of lex/try_lex.l" }),
    S("c07-check", "check", "Check: one word",
      st(tryStage("ck", "rain\n")),
      [R("The same program. Type `rain` and press Enter. List the match lengths first.")],
      {
        legacyStep: 28,
        check: {
          prompt: "What is the first line `try_lex.l` prints for the input `rain`?",
          options: ["rain!! That is my favorite.", "rain..., what is that?", "rain, echoed unchanged"],
          answer: 0,
          why: "`rain` and `[A-Za-z]+` both match all 4 letters: a tie. The tie goes to the rule written first, the `rain | rose` line, so its action prints `rain!! That is my favorite.` The newline is then echoed.",
          wrong: {
            "1": "`[A-Za-z]+` also matches 4 letters, but that is a tie, and the `rain` line is written earlier.",
            "2": "Echo is only for text no rule matches. Here two rules match.",
          },
        },
      }),
    S("c07-exam", "exam", "Exam line: predicting output",
      st(code("e1", "1. list every rule's match length", 500, 160), code("e2", "2. longest wins; tie → earlier rule", 500, 250), code("e3", "3. run its action; echo unmatched text", 500, 340)),
      [
        R("[[To predict a Lex program's output: at each position list every rule's match length; the longest wins, a tie goes to the earlier rule, and unmatched characters are echoed.]]"),
        R("Write each printed line exactly, with its punctuation and spaces. Her `try_lex.l` replies are a favourite for this.", [mark("e3")]),
      ], { legacyStep: 30, source: "L9_Lex pp. 6–7" }),
  ]);

// ===== c08 · Inside an action =====
const HA = "Hi All !!!!!";
C("c08", "Inside an action: yytext, yyleng, return and yylval",
  "yytext is the matched text, yyleng its length, yylval the value passed to the parser, and return gives the token code; yylex() returns 0 at the end of input.",
  [
    S("c08-why", "why", "The action needs to see the match",
      st(codeL("r", "{letter}+   { words++; printf(\"<word>\"); }", 24, 150), code("now", "<word> <NUM> <word>!", 500, 260),
        code("want", "<rain> <NUM> <go>!", 500, 360, { hidden: true, tone: "look" }), label("wl", "wanted: the word itself", 500, 430, { tone: "look", hidden: true })),
      [
        R("Counting words is easy. But what if the action must print the word itself, or its length? Then it needs to know ==what was just matched==.", [mark("now"), appear("want", "wl")]),
        R("A parser asking for tokens needs even more. Hearing 'a number' is not enough; it needs the value, 12 or 7, to calculate with. Lex gives actions all of this through a few fixed names.", [unmark("now")]),
      ], { legacyStep: 31, source: "Lecture 07 p. 4" }),
    S("c08-build", "build", "Watch the match change",
      st(codeL("rule", "[^ \\t\\n]+", 24, 70), labelL("rl", "^ first inside [ ] means: anything except these", 260, 70, { tone: "muted" }),
        tape("ha", HA, 190), labelL("tl", "matched text:", 120, 320, { tone: "muted" }), code("mt", "—", 420, 320),
        labelL("ll", "its length:", 120, 400, { tone: "muted" }), code("ml", "—", 420, 400)),
      [
        R("Take the rule `[^ \\t\\n]+`. Inside square brackets, a `^` written first means ==any character except== those listed: space, tab and newline. So it matches a run of non-space characters.", [mark("rule")]),
        R("On `Hi All !!!!!`, it first matches `Hi`. Lex stores the matched text, `Hi`, and its length, 2, for the action to read.",
          [unmark("rule"), trace(tids("ha", 0, 1)), dim(tids("ha", 0, 1)), set("mt", "Hi"), set("ml", "2")]),
        R("Next match: `All`, length 3. The space before it is not part of the match. Both values are replaced on every match.",
          [trace(tids("ha", 3, 5)), dim(tids("ha", 2, 5)), set("mt", "All"), set("ml", "3")]),
        R("Then `!!!!!`, length 5. ++A `!` is not a space, tab or newline++, so it belongs to the run.", [trace(tids("ha", 7, 11)), dim(tids("ha", 6, 11)), set("mt", "!!!!!"), set("ml", "5")]),
      ], { legacyStep: 31, source: "Re-Mid Set B Q2 rule; Lecture 15 Lex&Yacc p. 7 ([^ab])" }),
    S("c08-build2", "build", "Serving a parser: a code and a value",
      st(box("ps", "parser", 820, 90, { w: 200 }), box("sc", "scanner", 180, 90, { w: 200 }), tape("ct", "12+7", 200, { cx: 180 }),
        codeL("ra", "[0-9]+ → value = the number; hand back NUM", 24, 320), codeL("rb", ".      → hand back the character itself", 24, 380),
        slot("q0", "", 640, 200, { w: 150 }), slot("q1", "", 640, 260, { w: 150 }), slot("q2", "", 820, 200, { w: 150 }), slot("q3", "", 820, 260, { w: 150 }),
        chip("a0", "NUM 12", 480, 480, H), chip("a1", "'+'", 600, 480, H), chip("a2", "NUM 7", 720, 480, H), chip("a3", "0 = end", 860, 480, H)),
      [
        R("Now a scanner that serves a parser, as in the calculator question. The parser asks for a token. On `12` the digits rule matches. It stores the value 12 in a shared variable and hands back the code NUM.",
          [arrow("ps", "sc", "next?"), dim("ctt0", "ctt1"), mark("ra"), appear("a0"), fly("a0", "q0")]),
        R("Asked again, it sees `+`. The last rule hands back the character `+` itself as the code. Then `7` gives NUM again, with the value 7.",
          [unmark("ra"), mark("rb"), dim("ctt2"), appear("a1"), fly("a1", "q1"), dim("ctt3"), appear("a2"), fly("a2", "q2")]),
        R("At the end of the input the scanner hands back 0, meaning 'no more tokens'. The parser received NUM 12, `+`, NUM 7, then the end.", [unmark("rb"), appear("a3"), fly("a3", "q3")]),
      ], { legacyStep: 32, source: "Lecture 07 p. 4 (return values table); flex run of lex/calc_tokens.l on 12+7" }),
    S("c08-name", "name", "Name it: yytext, yyleng, token code, yylval",
      st(codeL("c1", "[0-9]+  { yylval = atoi(yytext); return NUM; }", 24, 160, H), codeL("c2", ".       { return yytext[0]; }", 24, 240, H),
        code("t1", "yytext = \"12\"   yyleng = 2", 500, 360, H), code("t2", "yylval = 12   code = NUM", 500, 440, H)),
      [
        R("The matched text is **yytext**, and its length is **yyleng**. Lex fills both again before every action runs.", [appear("c1", "c2", "t1")]),
        R("`return NUM;` ends this call of `yylex()` and hands back a number naming the kind of token: its **token code**. A single character such as `'+'` can be its own code, as `yytext[0]` shows.", [mark("c2")]),
        R("The value travels separately, in **yylval**. `atoi(yytext)` turns the text \"12\" into the number 12. ECHO, by contrast, just prints `yytext`.", [unmark("c2"), mark("c1"), appear("t2")], "Text yytext mein, value yylval mein."),
      ], { legacyStep: 33, source: "Lecture 07 p. 4; Lecture 15 Lex&Yacc p. 17" }),
    S("c08-watch", "watchout", "Watch out: text is not a value",
      st(code("w", "yytext = atof(yytext);", 500, 200, { tone: "trap" }), code("r", "yylval = atof(yytext);", 500, 330, { hidden: true, tone: "reason" })),
      [
        R("`atof` is like `atoi`, but it gives a decimal number: \"2.5\" becomes 2.5. !!A classic wrong blank: `yytext = atof(yytext);`!! That stores a number into the text variable, which holds characters only.", [mark("w")]),
        R("The converted value goes into `yylval`, and the action then returns the code. ++Text comes in through `yytext`; the value goes out through `yylval`.++", [unmark("w"), appear("r")]),
      ], { legacyStep: 35, source: "Mid-Sem Set A Q2 TEST ITEM 2" }),
    S("c08-check", "check", "Check: a length",
      st(codeL("r", "[^ \\t\\n]+   { … }", 300, 180), code("in", "a = b;", 500, 320)),
      [R("Use the same non-space rule. Find the run that contains `b`.")],
      {
        legacyStep: 31,
        check: {
          prompt: "On the input `a = b;`, what is `yyleng` when the rule matches the run containing `b`?",
          options: ["1", "2", "6"],
          answer: 1,
          why: "The run starts at `b` and goes on while the characters are not a space, tab or newline. `;` is not a space, so the match is `b;`, two characters. yyleng is the length of yytext, so it is 2.",
          wrong: {
            "0": "The `;` is not a space, tab or newline, so it joins the run. The match is `b;`, not `b`.",
            "2": "yyleng is the length of one match, not of the whole line. The spaces stop each run.",
          },
        },
      }),
    S("c08-exam", "exam", "Exam line: the yy names",
      st(code("e1", "yytext  the matched text", 500, 140), code("e2", "yyleng  its length", 500, 220), code("e3", "yylval  the value for the parser", 500, 300), code("e4", "return  the token code; 0 = end", 500, 380)),
      [
        R("[[yytext is the matched text, yyleng its length, yylval the value passed to the parser, and return gives the token code; yylex() returns 0 at the end of input.]]"),
        R("Blanks like `nchar += ____` or `____ = atof(yytext)` test exactly these names. Ask: do I need the text, its length, or a value?", [mark("e3")]),
      ], { legacyStep: 35, source: "Lecture 07 p. 4" }),
  ]);

// ===== c09 · Build and run =====
C("c09", "Build and run: flex, cc, yywrap, Lex with Yacc",
  "Build: flex Expr.l and yacc -d Expr.y (either order), then gcc lex.yy.c y.tab.c -o result -lm; a Lex-only program needs just flex and gcc lex.yy.c.",
  [
    S("c09-why", "why", "A rule file is not a program yet",
      st(code("f", "wc.l", 500, 200), label("fl", "a list of rules: the computer cannot run it", 500, 280, { tone: "trap" }),
        label("q", "rules → C code → a program", 500, 400, { tone: "look", hidden: true })),
      [
        R("You cannot run `wc.l` directly. It is a list of rules, not a program the computer understands.", [mark("f")]),
        R("So two tools work in a row: one turns the rules into C code, and the C compiler turns that code into a program you can run. Her slide calls each row's output the next row's input.", [unmark("f"), appear("q")]),
      ], { legacyStep: 36, source: "L9_Lex p. 2" }),
    S("c09-build", "build", "Three steps from rules to output",
      st(box("a1", "wc.l", 160, 120, { w: 180 }), box("a2", "flex", 500, 120, { w: 180 }), box("a3", "lex.yy.c", 840, 120, { w: 180 }),
        box("b1", "lex.yy.c", 160, 270, { w: 180, hidden: true }), box("b2", "cc", 500, 270, { w: 180, hidden: true }), box("b3", "a.out", 840, 270, { w: 180, hidden: true }),
        box("c1", "rain 42 go!", 160, 420, { w: 220, hidden: true }), box("c2", "a.out", 500, 420, { w: 180, hidden: true }),
        code("o1", "<word> <NUM> <word>!", 790, 400, { hidden: true, tone: "reason" }), code("o2", "words = 2", 790, 460, { hidden: true, tone: "reason" }),
        label("cm1", "$ flex wc.l", 500, 185, { tone: "muted" }), label("cm2", "$ cc lex.yy.c", 500, 335, { tone: "muted", hidden: true }), label("cm3", "$ ./a.out", 500, 545, { tone: "muted", hidden: true })),
      [
        R("Step 1: `flex wc.l`. Flex reads the rules and writes a C file, `lex.yy.c`: the whole scanner, longest match and all.", [arrow("a1", "a2"), arrow("a2", "a3")]),
        R("Step 2: run the C compiler `cc` on that file. Out comes a program, `a.out`.", [appear("b1", "b2", "b3", "cm2"), arrow("b1", "b2"), arrow("b2", "b3")]),
        R("Step 3: run `./a.out` and type `rain 42 go!`. It prints `<word> <NUM> <word>!`, echoing the space and the `!`. When the input ends, `main` prints `words = 2`.",
          [appear("c1", "c2", "cm3"), arrow("c1", "c2"), appear("o1", "o2")]),
      ], { legacyStep: 36, source: "L9_Lex pp. 2, 7; flex run of lex/wc.l on rain 42 go!" }),
    S("c09-build2", "build", "Lex with Yacc: four steps",
      st(codeL("s1", "1.  yacc -d Expr.y   → y.tab.c, y.tab.h", 24, 110), codeL("s2", "2.  flex Expr.l      → lex.yy.c", 24, 190, H),
        codeLW("s3", "3.  gcc lex.yy.c y.tab.c", "3.  gcc lex.yy.c y.tab.c -o result -lm", 24, 270, H), codeL("s4", "4.  ./result", 24, 350, H),
        label("h", "gcc reads y.tab.h: both agree on the token codes", 500, 450, { tone: "reason", hidden: true })),
      [
        R("Two files: `Expr.l` for Lex and `Expr.y` for Yacc. `yacc -d Expr.y` writes the parser `y.tab.c` and, because of `-d`, the header `y.tab.h` listing the token codes.", [mark("s1")]),
        R("`flex Expr.l` writes `lex.yy.c`. Flex does not read `y.tab.h`, so these two steps can come in either order; her paper runs `flex` first. Only `gcc` needs the header.", [unmark("s1"), appear("s2", "h")]),
        R("Step 3 compiles both C files together. Add `-o result` to name the program `result`.", [appear("s3"), set("s3", "3.  gcc lex.yy.c y.tab.c -o result"), mark("s3")]),
        R("The parser calls `pow()`, which lives in the maths library, so ==add `-lm`==. Then step 4 runs it.", [set("s3", "3.  gcc lex.yy.c y.tab.c -o result -lm"), appear("s4")]),
      ], { legacyStep: 37, source: "Lecture 15 Lex&Yacc pp. 5, 16; lab expr1.y comment; Mid-Sem Set A Q2 TEST ITEM 5" }),
    S("c09-name", "name", "Name it: yywrap",
      st(box("y1", "int yywrap() { return 1; }", 500, 250, { w: 520, hidden: true }), box("y2", "link the library: -ll  (Flex: -lfl)", 500, 340, { w: 520, hidden: true }),
        box("y3", "%option noyywrap", 500, 430, { w: 520, hidden: true }), code("y0", "end of input → yywrap( ) → 1 = stop", 500, 130, H)),
      [
        R("When the input ends, the scanner calls **yywrap**. Returning 1 means 'stop'. Returning 0 means 'another input file is ready, keep going'.", [appear("y0"), mark("y0")]),
        R("Every scanner needs one. There are three ways. Write `int yywrap() { return 1; }` yourself, link the Lex library with `-ll` (or `-lfl` for Flex), or switch it off with `%option noyywrap`.",
          [unmark("y0"), appear("y1", "y2", "y3")]),
        R("The C file Flex writes is always named `lex.yy.c`. Yacc writes its header `y.tab.h` only when given `-d`.", [], "flex aur yacc -d pehle, gcc hamesha aakhir mein."),
      ], { legacyStep: 34, source: "L9_Lex p. 8" }),
    S("c09-watch", "watchout", "Watch out: Lex and Flex are one format",
      st(code("w", "Lex and Flex need different files", 500, 160, { tone: "trap" }), code("r1", "same .l file  →  same lex.yy.c", 500, 300, { hidden: true, tone: "reason" }),
        code("r2", "lex · -ll      or      flex · -lfl", 500, 390, H)),
      [
        R("!!Wrong: 'Lex and Flex need different files.'!! Flex reads the same three-part file and writes the same `lex.yy.c`. It is the free, faster version, and it adds `%option` lines.", [mark("w")]),
        R("The only differences you write are the command, `lex` or `flex`, and the library, `-ll` or `-lfl`. ++Same file, same output.++", [unmark("w"), appear("r1", "r2")]),
      ], { legacyStep: 38, source: "L9_Lex pp. 7–8 (flex / lex, -ll / -lfl side by side)" }),
    S("c09-check", "check", "Check: which step makes the header?",
      st(code("h", "y.tab.h", 500, 250)),
      [R("Think about which tool knows the list of token names.")],
      {
        legacyStep: 37,
        check: {
          prompt: "Which command creates the header `y.tab.h`?",
          options: ["flex Expr.l", "yacc -d Expr.y", "gcc lex.yy.c y.tab.c -o result"],
          answer: 1,
          why: "The token names are declared in the Yacc file with `%token`. `yacc -d` writes them into `y.tab.h`, and the `-d` flag is what asks for the header. The Lex file only includes it.",
          wrong: {
            "0": "flex writes only `lex.yy.c`. It copies the `#include \"y.tab.h\"` line without reading the header.",
            "2": "gcc compiles the C files; it does not write headers.",
          },
        },
      }),
    S("c09-exam", "exam", "Exam line: build commands",
      st(code("e1", "yacc -d Expr.y", 500, 160), code("e2", "flex Expr.l", 500, 240), code("e3", "gcc lex.yy.c y.tab.c -o result -lm", 500, 320)),
      [
        R("[[Build: flex Expr.l and yacc -d Expr.y (either order), then gcc lex.yy.c y.tab.c -o result -lm; a Lex-only program needs just flex and gcc lex.yy.c.]]"),
        R("`-o result` names the program and `-lm` links `pow()`. No `yywrap` and no `%option noyywrap`? Add `-ll`, the Lex library.", [mark("e3")]),
      ], { legacyStep: 39, source: "Lecture 15 Lex&Yacc pp. 5, 16" }),
  ]);


// ===== trace tables =====
const LWC = [{ disp: "\\n", pats: ["\\n"] }, { disp: "[^ \\t\\n]+", pats: ["[^ \\t\\n]+"] }, { disp: ".", pats: ["."] }];
// Run the counter actions of countLWC.l / the Re-Mid program over the match steps.
function countRows(input) {
  const v = { nchar: 0, nword: 0, nline: 0, longest: 0, longWord: "" };
  return runLex(LWC, input).map((s) => {
    if (s.group === 0) { v.nline++; v.nchar++; }
    else if (s.group === 1) { v.nword++; v.nchar += s.len; if (s.len > v.longest) { v.longest = s.len; v.longWord = s.text; } }
    else v.nchar++;
    return { match: Array.from(s.text).map(show).join(""), rule: LWC[s.group].disp, ...v, pos: s.pos, len: s.len };
  });
}
function traceTable(p, cols, xs, rows, y0, dy, visible = 0) {
  return [
    cols.map((c, k) => label(`th.${p}.${k}`, c.head, xs[k], y0, { tone: "muted" })),
    rows.map((r, i) => cols.map((c, k) => text(`tr.${p}.${i}.${k}`, String(r[c.key]), xs[k], y0 + 50 + dy * i, i < visible ? {} : H))),
  ];
}
const rowIds = (p, i, n) => range(0, n - 1).map((k) => `tr.${p}.${i}.${k}`);

// ===== c10 · Trace a program's printed output =====
const LWC_IN = "a = b;\nx++\n";
const LWC_ROWS = countRows(LWC_IN);
const LWC_COLS = [{ head: "match", key: "match" }, { head: "rule", key: "rule" }, { head: "nchar", key: "nchar" }, { head: "nword", key: "nword" }, { head: "nline", key: "nline" }];
const LWC_X = [110, 300, 520, 660, 800];
const lwcRow = (i) => {
  const r = LWC_ROWS[i];
  return [appear(rowIds("lw", i, 5)), trace(rowIds("lw", i, 5)), dim(tids("lw", r.pos, r.pos + r.len - 1))];
};
C("c10", "Trace a program's printed output, row by row",
  "Trace a Lex program with one row per match (match, rule, every variable after the action), then copy the printf line exactly.",
  [
    S("c10-why", "why", "Guessing the output fails",
      st(codeL("p", "printf(\"%d\\t%d\\t%d\\n\", nchar, nword, nline);", 24, 200), label("q", "what does it print for  a = b;⏎x++⏎ ?   (⏎ = newline)", 500, 300, { tone: "look" }),
        label("t", "one row per match, in order", 500, 420, { tone: "reason", hidden: true })),
      [
        R("Her exam asks: what does this program print for this input? In this `printf`, each `%d` is replaced by the next number, `\\t` prints a tab and `\\n` ends the line. Counting in your head goes wrong fast with spaces and newlines you cannot see.", [mark("p")]),
        R("The safe method is a table: ==one row per match==, in order, with every variable written after its action runs. At the end, the printf line just copies the last row. Let us do it on her lab file `countLWC.l`.", [unmark("p"), appear("t")]),
      ], { legacyStep: 51, source: "Lab labs/lecture-15/countLWC.l" }),
    S("c10-build", "build", "First, read each rule in words",
      st(codeL("r0", "\\n          { nline++; nchar++; }", 24, 120), codeL("r1", "[^ \\t\\n]+   { nword++, nchar += yyleng; }", 24, 220), codeL("r2", ".           { nchar++; }", 24, 320),
        label("w0", "a newline: one line, one character", 640, 170, { tone: "reason", hidden: true }), label("w1", "a non-space run: one word, yyleng characters", 560, 270, { tone: "reason", hidden: true }),
        label("w2", "any other single character (space, tab): one character", 500, 370, { tone: "reason", hidden: true }),
        label("lg", "⏎ = newline   ␣ = space", 500, 480, { tone: "muted" })),
      [
        R("Rule 1, `\\n`, matches one newline. It counts a line, and also a character, because a newline is a character too.", [mark("r0"), appear("w0")]),
        R("Rule 2 matches a run of characters that are not space, tab or newline: a word, punctuation included. The comma in `nword++, nchar += yyleng` just means 'do both'.", [unmark("r0"), mark("r1"), appear("w1")]),
        R("Rule 3, `.`, matches any single character except a newline. Rule 2 already takes everything else, so here `.` only ever gets ==a space or a tab==.", [unmark("r1"), mark("r2"), appear("w2")], "Pehle har rule ko shabdon mein padho."),
      ], { legacyStep: 50, source: "Lab countLWC.l; Lecture 15 Lex&Yacc p. 7" }),
    S("c10-build2", "build", "Rows 1 to 4",
      st(tape("lw", LWC_IN, 60), traceTable("lw", LWC_COLS, LWC_X, LWC_ROWS, 130, 46)),
      [
        R("All counters start at 0. Match 1: `a`, a run of length 1, so rule 2. nword becomes 1 and nchar becomes 1.", [lwcRow(0)]),
        R("Match 2: the space. Rule 2 cannot take it, and `.` takes 1 character. nchar becomes 2.", [lwcRow(1)]),
        R("Match 3: `=`. It is not a space, so it is a word for this program! nword 2, nchar 3.", [lwcRow(2)]),
        R("Match 4: another space, by rule 3. nchar 4. Notice ++every character lands in exactly one row++.", [lwcRow(3)]),
      ], { legacyStep: 53, source: "Lab countLWC.l, traced; flex run on a = b;⏎x++⏎" }),
    S("c10-build3", "build", "Rows 5 to 8, then the printed line",
      st(tape("lw", LWC_IN, 60, {}), traceTable("lw", LWC_COLS, LWC_X, LWC_ROWS, 130, 46, 4),
        labelL("pl", "printed (tabs between):", 24, 565, { tone: "muted", hidden: true }), code("out", `${LWC_ROWS.at(-1).nchar}   ${LWC_ROWS.at(-1).nword}   ${LWC_ROWS.at(-1).nline}`, 600, 565, { hidden: true, tone: "reason" })),
      [
        R("Match 5: `b;` is one run of 2 characters, so nchar goes up by yyleng, 2. nword 3, nchar 6.", [dim(tids("lw", 0, 3)), lwcRow(4)]),
        R("Match 6: the newline, rule 1. nline 1, nchar 7.", [lwcRow(5)]),
        R("Match 7: `x++`, a run of 3. nword 4, nchar 10.", [lwcRow(6)]),
        R("Match 8: the last newline. nline 2, nchar 11. The input is over.", [lwcRow(7)]),
        R("Now `main` runs its printf with the last row: ==11, 4, 2==, separated by tabs.", [appear("pl", "out"), mark(rowIds("lw", 7, 5))]),
      ], { legacyStep: 53, source: "flex run of lex/countLWC.l on a = b;⏎x++⏎ prints 11⇥4⇥2" }),
    S("c10-name", "name", "Name it: trace table",
      st(code("h", "match | rule | variables after the action", 500, 200), code("last", "last row → the printf line", 500, 300, H), code("pc", "actions print? add a printed column", 500, 400, H)),
      [
        R("This table, one row per match with each variable after its action, is a **trace table**. It earns method marks even if one number slips.", [mark("h")]),
        R("Two habits make it reliable. Mark every space and newline on the input before you start. And check at the end that the matched lengths add up to the input length: here 11.", [unmark("h"), appear("last")]),
        R("For a new program, if an action prints, as in `try_lex.l`, add a ==printed== column. Write what that row prints, and an echoed character for text no rule matches.", [appear("pc")]),
      ], { legacyStep: 53, source: "Method from subjects/compiler-design/notes/03-lexer.md, recipe B" }),
    S("c10-check", "check", "Check: a new input",
      st(codeL("r", "same countLWC.l", 300, 200), code("in", "hi there⏎", 500, 320)),
      [R("Build a quick trace table on paper: one row per match.")],
      {
        legacyStep: 53,
        check: {
          prompt: "What does `countLWC.l` print (nchar, nword, nline) for `hi there` followed by Enter?",
          options: ["9 2 1", "8 2 1", "9 2 0"],
          answer: 0,
          why: "Rows: `hi` (word, 2 characters), the space (1), `there` (word, 5), the newline (1 line, 1 character). nchar = 2 + 1 + 5 + 1 = 9, nword = 2, nline = 1.",
          wrong: {
            "1": "8 forgets that the newline rule also adds 1 to nchar.",
            "2": "The Enter key is a newline, so rule 1 runs once and nline becomes 1.",
          },
        },
      }),
    S("c10-exam", "exam", "Exam line: predicted output",
      st(code("e", "11   4   2", 500, 250)),
      [
        R("[[For a printed-output question, show a trace table with one row per match, then write the printf line exactly as the format says.]]"),
        R("Tabs, spaces, brackets and colons in the format all appear in the output. A lost newline or space is the usual reason for a wrong count.", [mark("e")]),
      ], { legacyStep: 53, source: "Re-Mid Set B Q2 ITEM 5" }),
  ]);

// ===== c11 · Mid-Sem Set A Q2 =====
C("c11", "Mid-Sem Set A Q2: the calculator blanks",
  "Set A Q2: num [0-9]+(\\.[0-9]+)? · yylval · pow : factor '^' pow | factor · yyparse(); · gcc lex.yy.c y.tab.c -o result -lm.",
  [
    S("c11-why", "why", "The question: two files, five blanks",
      st(box("f1", "Expr.l  (Lex)", 260, 120, { w: 280 }), box("f2", "Expr.y  (Yacc)", 740, 120, { w: 280 }),
        labelL("i1", "ITEM 1  a pattern for num", 160, 240, H), labelL("i2", "ITEM 2  where the value goes", 160, 290, H), labelL("i3", "ITEM 3  the rules for ^", 160, 340, H),
        labelL("i4", "ITEM 4  the call that starts it all", 160, 390, H), labelL("i5", "ITEM 5  the build command", 160, 440, H)),
      [
        R("Mid-Sem Set A Q2, 5 marks. Two files make a calculator: you type `2.5*2+1` and it prints `Result = 6`. The Lex file finds numbers; the Yacc file knows the grammar.", [mark("f1", "f2")]),
        R("Five blanks, one mark each. Each blank is ==one exact line==, and each follows from something you have already learned in this block.", [unmark("f1", "f2"), appear("i1", "i2", "i3", "i4", "i5")]),
      ], { legacyStep: 40, source: "CD MidSem 2026 Written Set A.docx.pdf, Q2, pp. 3–5" }),
    S("c11-build", "build", "ITEM 1: the num definition",
      st(labelL("sec", "above the first %%: the definitions section", 24, 90, { tone: "muted" }), code("ans", "____________________", 500, 190),
        code("use", "{num}  {  ____ = atof(yytext);  return NUM;  }", 500, 290),
        labelL("t0", "7  ✓", 300, 420, H), labelL("t1", "12.5  ✓", 420, 420, H), labelL("t2", ".5  ✗", 560, 420, { tone: "trap", hidden: true }), labelL("t3", "5.  ✗", 680, 420, { tone: "trap", hidden: true })),
      [
        R("ITEM 1 sits above the first `%%`, in the definitions section. So the answer must be ==a name, then a pattern==. The rule below uses `{num}`, so the name is `num`.", [mark("use")]),
        R("The comment asks for positive numbers with an optional decimal part. The integer part is `[0-9]+`, one or more digits.", [unmark("use"), set("ans", "num   [0-9]+")]),
        R("Then the optional part: a real dot `\\.`, then digits, grouped in brackets and made optional with `?`. ++Without the backslash, `.` would mean any character.++", [set("ans", "num   [0-9]+(\\.[0-9]+)?"), mark("ans")]),
        R("Test it: `7` and `12.5` match. `.5` and `5.` do not: each part needs a digit.", [unmark("ans"), appear("t0", "t1", "t2", "t3")]),
      ], { legacyStep: 40, source: "Mid-Sem Set A Q2 TEST ITEM 1; block 01 regular definitions" }),
    S("c11-build2", "build", "ITEMS 2 and 5: the value and the build",
      st(code("b2", "{num} {  __________ = atof(yytext);  return NUM;  }", 500, 130), label("l2", "#define YYSTYPE double: yylval holds a double", 500, 200, { tone: "muted" }),
        code("b5", "3.  ________________________________", 500, 340), label("l5", "after 1. flex Expr.l  and  2. yacc -d Expr.y", 500, 410, { tone: "muted" })),
      [
        R("ITEM 2: the comment says 'assign the converted value to the parser's value placeholder'. `atof(yytext)` turns the matched text into a decimal number.", [mark("b2")]),
        R("The value must reach the parser, so the blank is ==`yylval`==. `#define YYSTYPE double` makes `yylval` a double, so `12.5` survives.", [set("b2", "{num} {  yylval = atof(yytext);  return NUM;  }")]),
        R("ITEM 5 asks for step 3, the program named `result`: both C files, `-o result`, and `-lm` because the parser calls `pow()`.",
          [unmark("b2"), mark("b5"), set("b5", "3.  gcc lex.yy.c y.tab.c -o result -lm")]),
      ], { legacyStep: 41, source: "Mid-Sem Set A Q2 TEST ITEMS 2 and 5; bison -dy + flex + cc run of lex/Expr.l, lex/Expr.y" }),
    S("c11-build3", "build", "ITEM 3: the rules for ^",
      st(codeL("g0", "expr : expr '+' term  | term", 24, 80), codeL("g1", "term : term '*' pow   | pow", 24, 140), codeL("g2", "pow  : ______________ | ______", 24, 200, { tone: "look" }), codeL("g3", "factor : '(' expr ')' | NUM", 24, 260), codeL("ga", "first choice's action:  { $$ = pow($1, $3); }", 24, 320, H),
        code("v1", "2^3^2 = 2^(3^2) = 2^9 = 512", 500, 380, H), code("v2", "(2^3)^2 = 8^2 = 64", 500, 460, { hidden: true, tone: "trap" })),
      [
        R("Yacc rules say how pieces are built: `term : term '*' pow | pow` means a term is term `*` pow, or just a pow. `pow` sits below term, so `^` is done before `*`.", [mark("g2")]),
        R("In `{ $$ = pow($1, $3); }`, `$1` and `$3` are the first and third parts' values; `$$` is the result. So the first blank is `factor '^' pow`, and the second is just `factor`.",
          [unmark("g2"), appear("ga"), set("g2", "pow  : factor '^' pow  | factor")]),
        R("With `pow` on the right, `2^3^2` groups rightwards: `3^2` is 9, then `2^9`, so `Result = 512`.", [appear("v1")]),
        R("!!`pow '^' factor` instead groups from the left and prints 64.!! ++In maths `^` groups from the right++.", [appear("v2")]),
      ], { legacyStep: 42, source: "Mid-Sem Set A Q2 TEST ITEM 3; Lecture 15 Lex&Yacc p. 14; bison runs give 512 and 64" }),
    S("c11-name", "name", "Name it: right recursion, yyparse",
      st(code("rr", "pow : factor '^' pow", 500, 130), label("rrl", "pow again at the right end", 500, 195, { tone: "reason" }),
        codeL("m0", "int main() {", 60, 300), codeL("m1", "   printf(\"Enter mathematical expressions:\\n\");", 60, 360), codeLW("m2", "   ______________", "   ______________", 60, 420), codeL("m3", "   return 0;  }", 60, 480)),
      [
        R("A rule whose own name comes back at its right end, like `pow : factor '^' pow`, uses **right recursion**. It makes the operator group from the right.", [mark("rr")]),
        R("ITEM 4 is in `main`. It must start the parser: **yyparse**`();`. Each time the parser needs a token, `yyparse()` calls `yylex()` by itself.", [unmark("rr"), set("m2", "   yyparse();"), mark("m2")]),
        R("So in a Lex with Yacc program, `main` never calls `yylex()` directly. A Lex-only program does, as in `countLWC.l`.", [], "yyparse bulata hai, yylex token laata hai."),
      ], { legacyStep: 43, source: "Mid-Sem Set A Q2 TEST ITEM 4; Lecture 15 Lex&Yacc p. 5 (bas.exe runs yyparse(), which calls yylex() for you)" }),
    S("c11-try", "try", "Try it: the num pattern",
      st(code("pat", "[0-9]+(\\.[0-9]+)?", 500, 250)),
      [R("Edit the pattern and watch the test strings light up. Change the second `+` to `*` and see `5.` turn green. Delete the `?` and see `7` fail.")],
      { legacyStep: 40, widget: { kind: "regex", pattern: "[0-9]+(\\.[0-9]+)?", tests: ["7", "12.5", ".5", "5.", "3.14.5", "007"] } }),
    S("c11-check", "check", "Check: the wrong recursion",
      st(code("w", "pow : pow '^' factor  | factor", 500, 220), code("in", "input:  2^3^2", 500, 330)),
      [R("Suppose a student filled ITEM 3 with this left-recursive rule.")],
      {
        legacyStep: 42,
        check: {
          prompt: "With this rule, what does the calculator print for `2^3^2`?",
          options: ["Result = 512", "Result = 64", "Result = 12"],
          answer: 1,
          why: "`pow` now repeats at the left end, so `^` groups from the left: (2^3)^2. That is 8^2 = 64, and the program prints `Result = 64`. The paper wants right recursion, which gives 2^(3^2) = 512.",
          wrong: {
            "0": "512 comes from the right-recursive rule `factor '^' pow`. This rule repeats on the left.",
            "2": "12 would be 2·3·2. `pow()` raises to a power; it does not multiply.",
          },
        },
      }),
    S("c11-exam", "exam", "Exam line: all five Set A answers",
      st(code("a1", "1  num   [0-9]+(\\.[0-9]+)?", 500, 110), code("a2", "2  yylval", 500, 180), code("a3", "3  factor '^' pow   |   factor", 500, 250),
        code("a4", "4  yyparse();", 500, 320), code("a5", "5  gcc lex.yy.c y.tab.c -o result -lm", 500, 390)),
      [
        R("[[Set A Q2: num [0-9]+(\\.[0-9]+)? · yylval · pow : factor '^' pow | factor · yyparse(); · gcc lex.yy.c y.tab.c -o result -lm.]]"),
        R("For each, write a one-line reason: the definitions section needs a name and a pattern; the value goes to yylval; right recursion gives right grouping; yyparse drives yylex; `-lm` is for `pow()`.", [mark("a3")]),
      ], { legacyStep: 44, source: "Mid-Sem Set A Q2" }),
  ]);


// ===== c12 · A whole toy-language lexer =====
const EXL = [
  { disp: "{LOWER}{DIGIT}+", pats: ["{LOWER}{DIGIT}+"], act: "IDENTIFIER" },
  { disp: "{DIGIT}+", pats: ["{DIGIT}+"], act: "INT_LITERAL" },
  { disp: "\"+\"|\"-\"|\"*\"|\"/\"|\"=\"", pats: ["\"+\"|\"-\"|\"*\"|\"/\"|\"=\""], act: "OP" },
  { disp: "\"(\"|\")\"|\";\"", pats: ["\"(\"|\")\"|\";\""], act: "PUNCT" },
  { disp: "\"//\".*", pats: ["\"//\".*"], act: "skip" },
  { disp: "[ \\t\\r]+", pats: ["[ \\t\\r]+"], act: "skip" },
  { disp: "\\n", pats: ["\\n"], act: "skip" },
  { disp: "[a-zA-Z0-9_]+", pats: ["[a-zA-Z0-9_]+"], act: "ERROR" },
  { disp: ".", pats: ["."], act: "ERROR" },
];
const EXL_DEFS = { LOWER: "[a-z]", DIGIT: "[0-9]" };
const EXL_RUN = runLex(EXL, "9x @", EXL_DEFS);
const exlStage = (p, input) => [...matcher(p, input, EXL, { y0: 100, dy: 50, tapeY: 40, outLines: 0 }), text(`${p}o0`, " ", 560, 570, { w: 860, hidden: true })];
const EXL_OUT = [
  ["IDENTIFIER  line 1  'x1'", "OP  line 1  '='", "INT_LITERAL  line 1  '42'", "OP  line 1  '+'", "ERROR  line 1  'y'", "PUNCT  line 1  ';'"],
  ["ERROR  line 2  'ab'", "OP  line 2  '='", "IDENTIFIER  line 2  'a12'"],
  ["ERROR  line 3  '9x'", "ERROR  line 3  '@'", "EOF  line 4  'EOF'"],
];
const exOut = () => EXL_OUT.flat().map((t, k) => textL(`ex${k}`, t, k < 6 ? 60 : 540, 250 + 46 * (k % 6), H));
C("c12", "A whole toy-language lexer: catch-alls, manual vs Flex, testing",
  "A toy-language lexer lists a pattern per token class, skip rules, and catch-all ERROR rules last; Flex suits regular rules and speed, a hand-written scanner suits control and non-regular rules.",
  [
    S("c12-why", "why", "Every input needs an answer",
      st(code("ok", "x1   a12   b7", 300, 180, { tone: "reason" }), label("okl", "allowed names", 300, 245, { tone: "muted" }),
        code("bad", "y   ab   9x", 720, 180, { tone: "trap", hidden: true }), label("badl", "not allowed: what now?", 720, 245, { tone: "muted", hidden: true })),
      [
        R("Her toy language, ExprLang, allows a name only in one shape: one lowercase letter followed by digits, like `x1` or `a12`.", [mark("ok")]),
        R("But people type anything. A real lexer must give every input some answer, including `y`, `ab` and `9x`. The trick is a ==safety net at the bottom== of the rule list.", [unmark("ok"), appear("bad", "badl")]),
      ], { legacyStep: 45, source: "Lecture 07 p. 7 (ExprLang token table)" }),
    S("c12-build", "build", "Her lab lexer, rule by rule",
      st(exlStage("ex", "9x @")),
      [
        R("Her lab file `lexer.l`. The first two rules use shorthands from the definitions section: `{LOWER}{DIGIT}+` is a name, `{DIGIT}+` an integer.", [mark("exr0", "exr1")]),
        R("Next come operators and punctuation, written in quotes so that `*` and `(` mean themselves. Then three skip rules: a `//` comment to the line's end, spaces and tabs, and the newline.",
          [unmark("exr0", "exr1"), mark("exr2", "exr3", "exr4", "exr5", "exr6")]),
        R("Last, two safety nets that report ERROR: any word-shaped run, then any single character. ++Written last, they lose every tie++, so they win only when nothing better matches.",
          [unmark("exr2", "exr3", "exr4", "exr5", "exr6"), mark("exr7", "exr8")]),
      ], { legacyStep: 45, source: "Lab labs/lecture-06/lexer.l" }),
    S("c12-build2", "build", "Run it on 9x @",
      st(exlStage("ey", "9x @")),
      [
        R("Input `9x @`. On `9x`, the integer rule matches only `9`, length 1. The word-shaped net matches `9x`, length 2.", tryMoves("ey", EXL_RUN[0], EXL)),
        R("Longest match makes `9x` ==one ERROR token==, not a number followed by something.", winMoves("ey", EXL_RUN[0], undefined, [[0, "ERROR  '9x'"]])),
        R("The space matches the skip rule. Nothing is printed.", [...tryMoves("ey", EXL_RUN[1], EXL), ...winMoves("ey", EXL_RUN[1], EXL_RUN[0].group)]),
        R("Only `.` matches `@`: another ERROR. ++The scanner reports it and carries on++, so both errors appear in one run.",
          [...tryMoves("ey", EXL_RUN[2], EXL), ...winMoves("ey", EXL_RUN[2], EXL_RUN[1].group, [[0, "ERROR  '9x'     ERROR  '@'"]])]),
      ], { legacyStep: 46, source: "flex run of lex/exprlang.l (lab lexer.l, one broken line joined)" }),
    S("c12-build3", "build", "Her test input, start to finish",
      st(codeL("i0", "x1 = 42 + y;", 24, 80), codeL("i1", "ab = a12 // note", 340, 80), codeL("i2", "9x @", 720, 80), label("il", "three input lines", 500, 140, { tone: "muted" }), exOut(),
        label("errs", "4 lexical errors, all reported in one run", 500, 560, { tone: "trap", hidden: true })),
      [
        R("Line 1: `x1`, `=`, `42` and `+` are fine. `y` has no digit, so the net reports ERROR. Then `;` is PUNCT.", [mark("i0"), appear(range(0, 5).map((k) => "ex" + k))]),
        R("Line 2: `ab` is an ERROR for the same reason. `a12` is a proper IDENTIFIER, and the `//` comment produces nothing.", [unmark("i0"), mark("i1"), appear("ex6", "ex7", "ex8")]),
        R("Line 3 gives the two errors you traced, and `main` adds an EOF line. The file had ==four errors==, and the lexer found all of them.", [unmark("i1"), mark("i2"), appear("ex9", "ex10", "ex11", "errs")]),
      ], { legacyStep: 46, source: "flex run of lex/exprlang.l on the three lines shown" }),
    S("c12-build4", "build", "By hand or by Flex?",
      st(box("mh", "hand-written C", 260, 90, { w: 300 }), box("fx", "Flex rules", 740, 90, { w: 300 }),
        labelL("m1", "you control every state", 60, 180, H), labelL("m2", "handles rules no regex can:", 60, 230, H), labelL("m3", "  Python indentation, nested comments", 60, 270, H), labelL("m4", "custom error messages", 60, 320, H),
        labelL("f1", "about 10 rules, not 150 lines", 560, 180, H), labelL("f2", "a new token = one new line", 560, 230, H), labelL("f3", "longest match built in", 560, 280, H), labelL("f4", "pairs with Yacc", 560, 330, H)),
      [
        R("Her slide compares the two ways. Write it by hand when you need full control: when the rules are not regular, like Python's indentation or comments inside comments, or when errors need special wording.",
          [appear("m1", "m2", "m3", "m4")]),
        R("Use Flex when the token rules are regular. About 10 rules replace about 150 lines, a new token is one new line, longest match comes free, and it pairs with Yacc. ==Pick by the job==, not by habit.",
          [appear("f1", "f2", "f3", "f4")]),
      ], { legacyStep: 47, source: "Lecture 07 p. 9" }),
    S("c12-build5", "build", "How do you know a lexer is right?",
      st(labelL("k1", "1  one lexeme per category: right token back?", 60, 110, H), labelL("k2", "2  edges: empty input, no final newline, longest name", 60, 160, H),
        labelL("k3", "3  ties: if / iffy,  = / ==", 60, 210, H), labelL("k4", "4  bad input: error reported, scanning recovers", 60, 260, H),
        box("g1", "save today's output; compare after every change", 500, 370, { w: 760, hidden: true }), box("g2", "two separate lexers, same input: outputs must agree", 500, 460, { w: 760, hidden: true })),
      [
        R("Her four core tests: one lexeme per category, and edge cases. Then inputs that test longest match and ties, and bad inputs that must report an error and recover.", [appear("k1", "k2", "k3", "k4")]),
        R("Two whole-run checks. Save a good run's output and compare against it after every change. Or run two lexers built separately, say Flex and hand-written, and demand ==identical output==.",
          [appear("g1", "g2")]),
        R("A rule that never fires in any test is a warning sign: it may be shadowed by a broader rule above it.", [mark("k3")], "Har rule ko kam se kam ek baar chalao."),
      ], { legacyStep: 48, source: "Lecture 07 pp. 11–13" }),
    S("c12-name", "name", "Name it: catch-all rule, golden-file testing, differential testing",
      st(code("c", "[a-zA-Z0-9_]+   ERROR      .   ERROR", 500, 140), box("g1", "golden file", 280, 320, { w: 280, hidden: true }), box("g2", "differential", 720, 320, { w: 280, hidden: true })),
      [
        R("A broad rule written last to catch whatever no other rule wants is a **catch-all rule**. Hers report ERROR, and they must stay at the bottom.", [mark("c")]),
        R("Saving a good run's output and comparing every later run with it is **golden-file testing**. It catches changes you did not mean to make.", [unmark("c"), appear("g1"), mark("g1")]),
        R("Running two separately built lexers on the same input and comparing them is **differential testing**. It needs no answer key at all.", [unmark("g1"), appear("g2"), mark("g2")]),
      ], { legacyStep: 48, source: "Lecture 07 pp. 7, 12" }),
    S("c12-try", "try", "Try it: ExprLang's name shape",
      st(code("pat", "[a-z][0-9]+", 500, 250)),
      [R("This is `{LOWER}{DIGIT}+` written out. Which test strings are names? Change `+` to `*` and see `y` become a name.")],
      { legacyStep: 45, widget: { kind: "regex", pattern: "[a-z][0-9]+", tests: ["x1", "a12", "y", "ab", "9x", "z007"] } }),
    S("c12-check", "check", "Check: one more line",
      st(code("in", "b7 = z;", 500, 250)),
      [R("Same lab lexer. Check each word against the name shape first.")],
      {
        legacyStep: 46,
        check: {
          prompt: "What does the ExprLang lexer report for `z` in `b7 = z;`?",
          options: ["IDENTIFIER", "ERROR", "OP"],
          answer: 1,
          why: "A name needs a lowercase letter followed by at least one digit. `z` has no digit, so the name rule does not match. The word-shaped catch-all matches `z` instead and reports ERROR. `b7` is fine.",
          wrong: {
            "0": "`{LOWER}{DIGIT}+` needs one or more digits after the letter. `z` has none.",
            "2": "OP is only for `+ - * / =`.",
          },
        },
      }),
    S("c12-exam", "exam", "Exam line: toy lexer, trade-offs, testing",
      st(code("e1", "token table · rule order · catch-alls last", 500, 160), code("e2", "hand-written ↔ Flex: one reason per row", 500, 250), code("e3", "4 test kinds · golden file · differential", 500, 340)),
      [
        R("[[A toy-language lexer lists one pattern per token class, then skip rules, then catch-all ERROR rules last; give two reasons each for a hand-written scanner and for Flex.]]"),
        R("For a comparison question, draw two columns with one reason per row. For testing, name the four kinds, then golden-file and differential testing.", [mark("e2")]),
      ], { legacyStep: 49, source: "Lecture 07 pp. 7–13" }),
  ]);

// ===== c13 · Re-Mid Set B Q2, end to end =====
const HAI = "Hi All !!!!!\n";
const HA_ROWS = countRows(HAI);
const HA_COLS = [{ head: "match", key: "match" }, { head: "rule", key: "rule" }, { head: "nchar", key: "nchar" }, { head: "nword", key: "nword" },
  { head: "nline", key: "nline" }, { head: "longest", key: "longest" }, { head: "longWord", key: "longWord" }];
const HA_X = [80, 230, 400, 520, 640, 770, 905];
const haRow = (i) => {
  const r = HA_ROWS[i];
  return [appear(rowIds("ha", i, 7)), trace(rowIds("ha", i, 7)), dim(tids("hb", r.pos, r.pos + r.len - 1))];
};
const haPeek = (i) => mark(tids("hb", HA_ROWS[i].pos, HA_ROWS[i].pos + HA_ROWS[i].len - 1));
const haUnpeek = (i) => unmark(tids("hb", HA_ROWS[i].pos, HA_ROWS[i].pos + HA_ROWS[i].len - 1));
C("c13", "Re-Mid Set B Q2, end to end",
  "Re-Mid B Q2: nchar++ · nword++; nchar += yyleng; · yyleng > longest, strncpy(longWord, yytext, …) · longWord, longest · Longest word is: !!!!! (Length: 5).",
  [
    S("c13-why", "why", "The question from the first screen",
      st(box("q", "Re-Mid Set B Q2 · 5 marks", 500, 90, { tone: "exam" }),
        label("d1", "counts characters, words and lines", 500, 180), label("d2", "keeps the longest run of non-space characters", 500, 230),
        labelL("i1", "ITEMS 1–4   fill in four pieces of code", 200, 340, H), labelL("i2", "ITEM 5   what is printed for  Hi All !!!!!", 200, 400, H)),
      [
        R("Here is the question from the very first screen. Its program counts characters, words and lines, and keeps the longest run of non-space characters it sees.", [mark("q")]),
        R("ITEMS 1 to 4 are code blanks. ITEM 5 asks for the last printed line for one input. You now know every piece: the rules, `yyleng`, `yytext`, and the trace table. ==Do it with me, step by step.==",
          [unmark("q"), appear("i1", "i2")]),
      ], { legacyStep: 1, source: "CD MidSem 2026 Written Set B_2023.pdf, Q2, pp. 3–5" }),
    S("c13-build", "build", "Worked: read the three rules",
      st(codeL("r0", "\\n", 24, 120), codeL("r1", "[^ \\t\\n]+", 24, 220), codeL("r2", ".", 24, 320),
        label("w0", "a newline: one line and one character", 560, 120, H), label("w1", "a non-space run, punctuation too: one word", 560, 220, H),
        label("w2", "a space or tab: one character", 560, 320, H),
        code("g", "nchar = nword = nline = 0", 500, 440, H), code("g2", "longest = 0    longWord = \"\"", 500, 500, H)),
      [
        R("Worked step, as always: read each pattern in words. `\\n` is one newline: it is a line, and it is also a character.", [appear("w0")]),
        R("`[^ \\t\\n]+` is a run of anything except space, tab and newline: one word. ++Punctuation counts++, so `!!!!!` is a word.", [appear("w1")]),
        R("`.` gets whatever is left: a single space or tab, one character.", [appear("w2")]),
        R("The globals start at zero: all three counters, `longest = 0`, and `longWord` empty. Same rules as `countLWC.l`, plus the longest word.", [appear("g", "g2")], "Rule padho, phir blank bharo."),
      ], { legacyStep: 50, source: "Re-Mid Set B Q2 program" }),
    S("c13-build2", "build", "Your turn with a hint: ITEMS 1 and 2",
      st(codeLW("a", "\\n          { nline++;  ____________ ; }", "\\n          { nline++;  ____________ ; }", 24, 130),
        codeLW("b0", "[^ \\t\\n]+  { ____________ ;", "[^ \\t\\n]+  { ____________ ;", 24, 260), codeLW("b1", "             ____________ ;", "             nchar += yyleng ;", 24, 320), codeL("b2", "             if (…) { … } }", 24, 380)),
      [
        R("ITEM 1. ==Write it first:== the newline rule already counts the line. What else must it count?", [mark("a")]),
        R("A newline is also a character, so ITEM 1 is `nchar++`.", [set("a", "\\n          { nline++;  nchar++ ; }"), unmark("a")]),
        R("ITEM 2 has two blanks. ==Write them first:== which two counters change when a whole word is matched, and by how much?", [mark("b0", "b1")]),
        R("One more word: `nword++`. Its characters all at once: `nchar += yyleng`. !!`nchar++` here would count only one character per word.!!",
          [unmark("b0", "b1"), set("b0", "[^ \\t\\n]+  { nword++ ;"), set("b1", "             nchar += yyleng ;")]),
      ], { legacyStep: 51, source: "Re-Mid Set B Q2 ITEMS 1–2; lab countLWC.l" }),
    S("c13-build3", "build", "Your turn with a hint: ITEMS 3 and 4",
      st(codeLW("c0", "if ( __________________ ) {", "if ( __________________ ) {", 24, 110), codeL("c1", "    longest = yyleng;", 24, 170),
        codeLW("c2", "    strncpy(______, ______, sizeof(longWord) - 1);", "    strncpy(longWord, yytext, sizeof(longWord) - 1);", 24, 230), labelL("cl", "strncpy(destination, source, n)", 300, 290, { tone: "muted" }),
        codeL("d0", "printf(\"Longest word is: %s (Length: %d)\\n\",", 24, 400), codeLW("d1", "       ______, ______);", "       longWord, longest);", 24, 460)),
      [
        R("ITEM 3. ==Write the condition first.== The body sets `longest = yyleng`, so when should that happen?", [mark("c0")]),
        R("Only when this word is longer than the best so far: `yyleng > longest`. Then copy the word: `strncpy` copies into its first argument from its second, so `longWord`, then `yytext`.",
          [unmark("c0"), set("c0", "if ( yyleng > longest ) {"), set("c2", "    strncpy(longWord, yytext, sizeof(longWord) - 1);")]),
        R("ITEM 4. ==Write it first:== which variable goes to the text placeholder `%s`, and which to the number placeholder `%d`?", [mark("d0")]),
        R("In order: the word, then its length. ITEM 4 is `longWord, longest`.", [unmark("d0"), set("d1", "       longWord, longest);")]),
      ], { legacyStep: 52, source: "Re-Mid Set B Q2 ITEMS 3–4; lab LongestW.l" }),
    S("c13-build4", "build", "ITEM 5 with support: rows 1 to 3",
      st(tape("hb", HAI, 60), traceTable("ha", HA_COLS, HA_X, HA_ROWS, 140, 46)),
      [
        R("ITEM 5: input `Hi All !!!!!`, then Enter. ==Predict row 1 first==: which rule takes `Hi`, and what changes?", [haPeek(0)]),
        R("The word rule, length 2: nchar 2, nword 1. 2 is greater than 0, so longest becomes 2 and longWord becomes `Hi`.", [haUnpeek(0), haRow(0)]),
        R("Row 2 is the space. Predict it, then continue.", [haPeek(1)]),
        R("The `.` rule: nchar 3. Nothing else changes.", [haUnpeek(1), haRow(1)]),
        R("Row 3: `All`. Predict, especially the last two columns.", [haPeek(2)]),
        R("Word rule, length 3: nchar 6, nword 2. 3 > 2, so longest 3 and longWord `All`.", [haUnpeek(2), haRow(2)]),
      ], { legacyStep: 53, source: "Re-Mid Set B Q2 ITEM 5; flex run of lex/remid_b_q2.l" }),
    S("c13-build5", "build", "ITEM 5 with support: rows 4 to 6",
      st(tape("hb", HAI, 60), traceTable("ha", HA_COLS, HA_X, HA_ROWS, 140, 46, 3)),
      [
        R("Row 4 is a space again: the `.` rule, nchar 7.", [dim(tids("hb", 0, 5)), haRow(3)]),
        R("Row 5: `!!!!!`. ==Predict carefully.== Is it a word, how long is it, and does it beat 3?", [haPeek(4)]),
        R("`!` is not a space, tab or newline, so the word rule takes all five. nchar 12, nword 3. 5 > 3, so longest 5 and longWord `!!!!!`.", [haUnpeek(4), haRow(4)]),
        R("Row 6: Enter. The newline rule: nline 1, nchar 13. The input is over.", [haRow(5)]),
        R("Now put the last row into the printf on paper. Write the whole line before you continue.", [mark(rowIds("ha", 5, 7).slice(5))]),
      ], { legacyStep: 53, source: "Re-Mid Set B Q2 ITEM 5; flex run of lex/remid_b_q2.l" }),
    S("c13-name", "name", "Name it: format string",
      st(code("f", "\"Longest word is: %s (Length: %d)\\n\"", 500, 160), code("args", "longWord ,  longest", 500, 260),
        label("s", "%s ← longWord (text)", 330, 360, { tone: "look", hidden: true }), label("d", "%d ← longest (number)", 680, 360, { tone: "look", hidden: true })),
      [
        R("The text in quotes is the **format string**. `printf` copies it out exactly, but swaps each `%` placeholder for the next argument, in order.", [mark("f")]),
        R("`%s` takes a string: the first argument, `longWord`. `%d` takes a whole number: the second, `longest`. The `\\n` at the end finishes the line.", [unmark("f"), appear("s", "d")]),
        R("So the answer is the format string with your two traced values dropped in. Copy every other character exactly: the colon, the spaces and the brackets.", [mark("args")]),
      ], { legacyStep: 53, source: "Re-Mid Set B Q2 ITEM 4–5" }),
    S("c13-watch", "watchout", "Watch out: ties and reversed copies",
      st(code("in", "to be or⏎", 500, 90), labelL("tl", "be is also 2 long, but 2 > 2 is false", 140, 170, { tone: "reason" }),
        code("to", "Longest word is: to (Length: 2)", 500, 240, { hidden: true, tone: "reason" }),
        code("bad", "strncpy(yytext, longWord, …)", 500, 380, { tone: "trap", hidden: true }), code("good", "strncpy(longWord, yytext, …)", 500, 460, { hidden: true, tone: "reason" })),
      [
        R("Change the input to `to be or`. `to` sets longest to 2. `be` is also 2, but ++`2 > 2` is false++, so longWord stays `to`. The first of two equal words is kept.", [appear("to")]),
        R("!!Second trap: reversed arguments, `strncpy(yytext, longWord, …)`!!. strncpy copies into its first argument, so the destination always comes first.", [appear("bad", "good")]),
      ], { legacyStep: 52, source: "flex run of lex/remid_b_q2.l on to be or⏎" }),
    S("c13-check", "check", "Check: ITEM 5",
      st(tape("hc", HAI, 120), codeL("f", "printf(\"Longest word is: %s (Length: %d)\\n\",", 24, 280), codeL("f2", "       longWord, longest);", 24, 340)),
      [R("Use your finished trace table and the format string.")],
      {
        legacyStep: 53,
        check: {
          prompt: "What does the last printf print for `Hi All !!!!!` followed by Enter?",
          options: ["Longest word is: All (Length: 3)", "Longest word is: !!!!! (Length: 5)", "Longest word is: !!!!! (Length: 6)"],
          answer: 1,
          why: "Row 5 matched `!!!!!` with the word rule, because `!` is not a space, tab or newline. Its length 5 beat the old best, 3, so longWord is `!!!!!` and longest is 5. The newline is a separate match and never joins a word.",
          wrong: {
            "0": "That treats `!` as a non-word character. The class `[^ \\t\\n]` excludes only space, tab and newline, so `!!!!!` is a word of length 5.",
            "2": "The newline is matched by its own rule. It is never part of the word, so the length is 5.",
          },
        },
      }),
    S("c13-exam", "exam", "Exam line: the full Re-Mid answer",
      st(code("a1", "1  nchar++", 500, 90), code("a2", "2  nword++;   nchar += yyleng;", 500, 160), code("a3", "3  yyleng > longest  ·  longWord, yytext", 500, 230),
        code("a4", "4  longWord, longest", 500, 300), code("a5", "5  Longest word is: !!!!! (Length: 5)", 500, 370)),
      [
        R("[[Re-Mid B Q2: ITEM 1 nchar++ · ITEM 2 nword++; nchar += yyleng; · ITEM 3 yyleng > longest, then longWord, yytext · ITEM 4 longWord, longest · ITEM 5 Longest word is: !!!!! (Length: 5).]]"),
        R("If the program runs to the end of input, all three printfs appear: `Chars Words Lines`, then `13 3 1`, then the longest-word line. ITEM 5 asks only for the last one.", [mark("a5")]),
      ], { legacyStep: 54, source: "Re-Mid Set B Q2; flex run of lex/remid_b_q2.l" }),
  ]);

// ===== c14 · Recap and exam card =====
C("c14", "Recap and exam card",
  "Q2 of both mid-sems: read every pattern in words, fill each blank with one line, and trace the output with one row per match.",
  [
    S("c14-recap1", "recap", "Recap 1: inside the scanner",
      st(code("k1", "characters → <type, lexeme, line> records", 500, 90), code("k2", "longest match, then the earlier rule on a tie", 500, 170),
        code("k3", "peek without consuming; <<= = two single peeks", 500, 250), code("k4", "double buffer: lexemeBegin, forward, eof", 500, 330),
        code("k5", "comments: no tokens, newlines still counted", 500, 410), code("k6", "errors: report, recover, keep scanning", 500, 490)),
      [
        R("The scanner turns characters into token records for the parser, one at a time, on demand. It keeps reading while a longer token is possible, then goes back to the last complete one. A tie goes to the earlier rule.", [trace("k1", "k2")]),
        R("It peeks one character at a time and reads through a double buffer with sentinels. It drops comments and spaces but counts every newline, and it reports errors without stopping.", [trace("k3", "k4", "k5", "k6")]),
      ], { legacyStep: 54, source: "Lecture 05" }),
    S("c14-recap2", "recap", "Recap 2: Lex and Flex",
      st(code("k1", "definitions  %%  rules  %%  user code", 500, 90), code("k2", "all rules try → longest → earlier → echo", 500, 170),
        code("k3", "yytext · yyleng · yylval · return code", 500, 250), code("k4", "yacc -d  →  flex  →  gcc … -o result -lm", 500, 330),
        code("k5", "yyparse() calls yylex()", 500, 410), code("k6", "yywrap: 1 = stop", 500, 490)),
      [
        R("A Lex file has three parts split by `%%`. At each spot all rules try; the longest match wins, the earlier rule breaks a tie, and unmatched text is echoed.", [trace("k1", "k2")]),
        R("In actions, `yytext` is the text, `yyleng` its length, `yylval` the value, and `return` the code. Build with `yacc -d`, `flex`, then `gcc`. `yyparse()` drives `yylex()`, and `yywrap` returning 1 stops at the end.", [trace("k3", "k4", "k5", "k6")]),
      ], { legacyStep: 54, source: "L9_Lex; Lecture 07; Lecture 15 Lex&Yacc" }),
    S("c14-recap3", "recap", "Recap 3: the exam method",
      st(code("k1", "1. read each pattern in words", 500, 120), code("k2", "2. find the blank's section", 500, 200), code("k3", "3. one exact line per blank", 500, 280),
        code("k4", "4. trace table: one row per match", 500, 360), code("k5", "5. copy the printf format exactly", 500, 440)),
      [
        R("Her Q2 always takes a lab file and blanks out five lines. First read each pattern in plain words, and find which section each blank is in.", [trace("k1", "k2")]),
        R("Fill each blank with one exact line and a one-line reason. For an output item, build a trace table with one row per match, then put the last row into the format string.", [trace("k3", "k4", "k5")], "Har match ek row, har blank ek line."),
      ], { legacyStep: 54, source: "research/teacher-style.md §3; both mid-sem Q2s" }),
    S("c14-exam", "exam", "Exam card",
      st(box("q", "Q2 · 5 marks · a lab Lex file with five blanks", 500, 90, { tone: "exam", w: 700 }),
        code("t1", "trap: [^ \\t\\n]+ includes punctuation", 500, 220, { tone: "trap" }), code("t2", "trap: nchar += yyleng, not nchar++", 500, 300, { tone: "trap" }),
        code("t3", "trap: yylval = atof(yytext), not yytext = …", 500, 380, { tone: "trap" }), code("t4", "trap: pow : factor '^' pow (right)", 500, 460, { tone: "trap" })),
      [
        R("[[Q2 of both mid-sems: read every pattern in words, fill each blank with one exact line, and trace the output with one row per match.]]"),
        R("Before you hand in, check the four traps on the stage: punctuation inside words, `yyleng` for a word's characters, `yylval` for values, and right recursion for `^`. Then go to Practice for a fresh paper.", [mark("t1", "t2", "t3", "t4")]),
      ], { legacyStep: 54, source: "Both mid-sem Q2s; subjects/compiler-design/notes/03-lexer.md, Traps" }),
  ]);


// ---------- glossary ----------
// New terms of this block: each is bolded once in its Name-it scene (the verifier lints them).
const NEW_TERMS = {
  "token record": "One token as the lexer hands it over: <type, lexeme, line>, such as <ID, \"a\", line 1>.",
  "token stream": "The row of token records the lexer produces, ending with an EOF record. The parser takes them one at a time.",
  "accepting state": "A double-ring state of an automaton: the text read so far is a complete word.",
  "maximal munch": "Another name for longest match: keep reading while a longer token is possible, then go back to the last complete one.",
  "retract": "To give back characters that were read but not used, so the next token starts from them (z in >=z).",
  "rule priority": "The tie-break: when two rules match the same longest length, the rule written first wins.",
  "shadowed rule": "A rule that can never win because a broader rule above it always matches at least as much. Flex warns: rule cannot be matched.",
  "peek": "Looking at the next character without using it up.",
  "lookahead": "The characters a lexer must see beyond the current token to decide where it ends.",
  "double buffer": "Two blocks of input in memory: one is read while the other is refilled, so lookahead never waits for the disk.",
  "sentinel": "The special eof character at the end of each buffer block; one test checks both the character and the block's end.",
  "token buffer": "A small array, buf[i], that holds the characters of the current word until it ends; '\\0' then makes it a C string.",
  "line comment": "A note from // to the end of the line. It produces no token; its newline still counts.",
  "block comment": "A note between /* and */, possibly over many lines. It produces no token; every newline inside still counts.",
  "illegal character": "A character that belongs to no token's pattern, such as @ in a C-like language.",
  "error recovery": "Carrying on after a lexical error: report it, then delete, insert or skip ahead, and keep scanning.",
  "Lex": "A tool that reads a file of pattern-and-action rules and writes a scanner in C (lex.yy.c).",
  "Flex": "The free, faster version of Lex. Same input file, same lex.yy.c; library -lfl.",
  "Yacc": "Lex's partner tool: it reads grammar rules (a .y file) and writes a parser in C (y.tab.c).",
  "action": "The C code in braces after a Lex pattern. It runs each time the pattern matches.",
  "yylex": "The scanning function Lex writes. Each call runs the rules until an action returns a token code; it returns 0 at the end of input.",
  "definitions section": "Part 1 of a Lex file, before the first %%: C code in %{ %}, name pattern shorthands and %option lines.",
  "rules section": "Part 2 of a Lex file, between the two %% lines: one pattern and its action per line.",
  "user code section": "Part 3 of a Lex file, after the second %%: plain C such as main(), copied as is.",
  "default rule": "Lex's hidden last rule: any character no rule matches is printed unchanged.",
  "ECHO": "The Lex action that prints the matched text, yytext, unchanged.",
  "yytext": "In a Lex action, the text just matched.",
  "yyleng": "In a Lex action, the length of the text just matched.",
  "token code": "The number an action returns to name the kind of token, such as NUM, or a single character such as '+'.",
  "yylval": "The variable that carries a token's value (such as the number 12) from the lexer to the parser.",
  "yywrap": "The function the scanner calls at the end of input; returning 1 means stop. Or use %option noyywrap, or link -ll / -lfl.",
  "trace table": "A table with one row per match: the matched text, the rule, and every variable after the action.",
  "right recursion": "A grammar rule whose own name comes back at its right end, like pow : factor '^' pow. It makes the operator group from the right.",
  "yyparse": "The parser function Yacc writes. main calls yyparse(), and it calls yylex() whenever it needs a token.",
  "catch-all rule": "A broad rule written last to take whatever no other rule wants, such as [a-zA-Z0-9_]+ → ERROR.",
  "golden-file testing": "Save a good run's output, then compare every later run with it (regression testing).",
  "differential testing": "Run two separately built lexers on the same input and check that their outputs agree. No answer key needed.",
  "format string": "The text in quotes in a printf. It is copied out, with each % placeholder replaced by the next argument.",
};
// Terms taught in block 01 (lessons/b01-foundations/walk.json), kept for hover.
const KNOWN_TERMS = {
  "token": "The kind of a word, such as ID, NUM or ASSIGN. The parser receives tokens.",
  "lexeme": "The actual text that matched a token's pattern, such as total.",
  "pattern": "The rule describing which lexemes belong to a token, usually a regular expression.",
  "keyword": "A reserved word such as if or for. It cannot be used as a name.",
  "identifier": "A name chosen by the programmer, such as total.",
  "whitespace": "Spaces, tabs and new lines. The lexer matches them and throws them away.",
  "longest match": "The lexer rule: always take the longest lexeme possible, so iffy is one ID and <= is one token.",
  "lexical analyzer": "Phase 1, also called the lexer. It groups characters into tokens and drops whitespace.",
  "syntax analyzer": "Phase 2, also called the parser. It checks how the tokens fit together.",
  "regular expression": "A short formula (regex) for a set of strings, using union, concatenation and star.",
  "character class": "Shorthand for a set of single characters, such as [0-9]. [^ …] means any character except those listed.",
  "lexical error": "A character that fits no token pattern, such as @. Caught by the lexer.",
  "escaped dot": "\\. in Lex: a real dot character. A bare . means any character except newline.",
};

const walk = {
  version: 2,
  title: "Lexical analysis and Lex/Flex",
  glossary: { ...NEW_TERMS, ...KNOWN_TERMS },
  concepts,
  data,
};
writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 1) + "\n");
const nScenes = concepts.reduce((a, c) => a + c.scenes.length, 0);
console.log(`wrote walk.json: ${concepts.length} concepts, ${nScenes} scenes`);
