// Generates walk.json for block 02, DFA and NFA (walkthrough v2, research/walkthrough-v2/spec.md §7).
// Edit this file, then run:  node lessons/b02-automata/build_walk.mjs
// and check with:            node lessons/b02-automata/verify_walk.mjs
//
// Stage coordinates: a 1000 x 600 box, and (x, y) is the CENTRE of each element.
// Automaton stages use the machines in walk.data; state and edge ids are the
// engine's: a state name, or `from->to` for the arrow(s) between two states.
// Colours on the automaton stage: teal fill = where the machine is now (the one
// state of a DFA, or every state of an NFA's current set, via `active`), gold pulse
// = the arrow being followed, double ring = accepting, nothing else. Never `mark`
// a state where a ring could pass for a double ring: use `active` for clones.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// ---------- element helpers (block 01 reference) ----------
const E = (type) => (id, text, x, y, o = {}) => ({ id, type, text, x, y, ...o });
const code = E("code"), chip = E("chip"), box = E("box"), slot = E("slot"),
  label = E("label"), text = E("text"), char = E("char");
const H = { hidden: true };
const st = (...groups) => ({ kind: "elements", items: groups.flat(Infinity) });
const R = (txt, moves, hinglish) => {
  const r = { text: txt };
  if (hinglish) r.hinglish = hinglish;
  if (moves && moves.length) r.moves = moves;
  return r;
};
const appear = (...ids) => ({ do: "appear", ids });
const hide = (...ids) => ({ do: "hide", ids });
const dim = (...ids) => ({ do: "dim", ids });
const undim = (...ids) => ({ do: "undim", ids });
const mark = (...ids) => ({ do: "mark", ids });
const unmark = (...ids) => ({ do: "unmark", ids });
const fly = (id, to) => ({ do: "fly", id, to });
const trace = (...path) => ({ do: "trace", path });
const active = (...ids) => ({ do: "active", ids });
const arrow = (from, to, lbl) => (lbl ? { do: "arrow", from, to, label: lbl } : { do: "arrow", from, to });
const set = (id, t) => ({ do: "set", id, text: t });
const tone = (ids, t) => ({ do: "tone", ids, tone: t });

const auto = (ref, o = {}) => ({ kind: "automaton", ref, ...o });
const tab = (ref, o = {}) => ({ kind: "table", ref, ...o });

// ---------- machines ----------
const M = (states, start, accept, edges, layout) => ({ states, start, accept, edges, layout });
const row4 = (names, y = 300) => Object.fromEntries(names.map((n, i) => [n, [150 + 230 * i, y]]));
const pair = (a, b, y = 260) => ({ [a]: [330, y], [b]: [670, y] });
const ABBL = { q0: [150, 200], q1: [420, 200], q2: [690, 200], q3: [690, 440] };

const machines = {
  beat1: M(["q0", "q1"], "q0", [], [["q0", "1", "q1"]], pair("q0", "q1")),
  ends1: M(["q0", "q1"], "q0", ["q1"],
    [["q0", "0", "q0"], ["q0", "1", "q1"], ["q1", "1", "q1"], ["q1", "0", "q0"]], pair("q0", "q1")),
  contains1: M(["q0", "q1"], "q0", ["q1"],
    [["q0", "0", "q0"], ["q0", "1", "q1"], ["q1", "0", "q1"], ["q1", "1", "q1"]], pair("q0", "q1")),
  starts1: M(["q0", "q1", "dead"], "q0", ["q1"],
    [["q0", "1", "q1"], ["q1", "0", "q1"], ["q1", "1", "q1"], ["q0", "0", "dead"], ["dead", "0", "dead"], ["dead", "1", "dead"]],
    { q0: [260, 300], q1: [680, 190], dead: [680, 430] }),
  abb: M(["q0", "q1", "q2", "q3"], "q0", ["q3"],
    [["q0", "a", "q1"], ["q0", "b", "q0"], ["q1", "a", "q1"], ["q1", "b", "q2"], ["q2", "a", "q1"], ["q2", "b", "q3"], ["q3", "a", "q1"], ["q3", "b", "q0"]],
    ABBL),
  nfa1: M(["p0", "p1"], "p0", ["p1"], [["p0", "0", "p0"], ["p0", "1", "p0"], ["p0", "1", "p1"]], pair("p0", "p1", 300)),
  eps: M(["r0", "r1", "r2", "r3"], "r0", ["r3"], [["r0", "ε", "r1"], ["r1", "ε", "r2"], ["r2", "a", "r3"]], row4(["r0", "r1", "r2", "r3"], 300)),
  lec: M(["q0", "q1", "q2", "q3", "q4"], "q0", ["q3", "q4"],
    [["q0", "a", "q0"], ["q0", "b", "q0"], ["q0", "ε", "q1"], ["q0", "b", "q2"], ["q1", "b", "q2"], ["q1", "b", "q4"],
      ["q2", "a", "q3"], ["q3", "ε", "q4"], ["q4", "a", "q3"]],
    { q0: [160, 300], q1: [360, 470], q2: [500, 170], q3: [830, 170], q4: [830, 470] }),
  lecdfa: M(["01", "0124", "0134"], "01", ["0124", "0134"],
    [["01", "a", "01"], ["01", "b", "0124"], ["0124", "a", "0134"], ["0124", "b", "0124"], ["0134", "a", "0134"], ["0134", "b", "0124"]],
    { "01": [180, 330], "0124": [500, 330], "0134": [820, 330] }),
  abbmin: M(["AC", "B", "D", "E"], "AC", ["E"],
    [["AC", "a", "B"], ["AC", "b", "AC"], ["B", "a", "B"], ["B", "b", "D"], ["D", "a", "B"], ["D", "b", "E"], ["E", "a", "B"], ["E", "b", "AC"]],
    { AC: ABBL.q0, B: ABBL.q1, D: ABBL.q2, E: ABBL.q3 }),
  abnfa: M(["q0", "q1", "q2", "q3"], "q0", ["q3"],
    [["q0", "a", "q0"], ["q0", "b", "q0"], ["q0", "a", "q1"], ["q1", "ε", "q2"], ["q2", "b", "q3"]], row4(["q0", "q1", "q2", "q3"], 320)),
  abdfa: M(["0", "012", "03"], "0", ["03"],
    [["0", "a", "012"], ["0", "b", "0"], ["012", "a", "012"], ["012", "b", "03"], ["03", "a", "012"], ["03", "b", "0"]],
    { "0": [200, 330], "012": [500, 170], "03": [800, 330] }),
  contest: M(["q1", "q2", "q3", "q4"], "q1", ["q4"],
    [["q1", "ε", "q2"], ["q1", "ε", "q3"], ["q2", "a", "q3"], ["q3", "ε", "q2"], ["q2", "ε", "q4"], ["q3", "a", "q4"]],
    { q1: [200, 300], q2: [500, 140], q3: [500, 460], q4: [800, 300] }),
  contestdfa: M(["1234", "234"], "1234", ["1234", "234"], [["1234", "a", "234"], ["234", "a", "234"]],
    { "1234": [320, 320], "234": [680, 320] }),
};
// Thompson pieces for (a|b)*abb, numbered in creation order (Lecture 04 pp. 9–10).
const TH = { 6: [110, 500], 4: [230, 250], 0: [350, 110], 1: [480, 110], 2: [350, 390], 3: [480, 390], 5: [600, 250], 7: [690, 500], 8: [820, 450], 9: [930, 350], 10: [930, 200] };
const thLayout = (names) => Object.fromEntries(names.map((n) => [n, TH[n]]));
const unionEdges = [["4", "ε", "0"], ["4", "ε", "2"], ["0", "a", "1"], ["2", "b", "3"], ["1", "ε", "5"], ["3", "ε", "5"]];
const starEdges = [...unionEdges, ["6", "ε", "4"], ["5", "ε", "7"], ["5", "ε", "4"], ["6", "ε", "7"]];
Object.assign(machines, {
  tha: M(["0", "1"], "0", ["1"], [["0", "a", "1"]], { 0: [380, 280], 1: [620, 280] }),
  thunion: M(["4", "0", "1", "2", "3", "5"], "4", ["5"], unionEdges, thLayout([4, 0, 1, 2, 3, 5])),
  thstar: M(["6", "4", "0", "1", "2", "3", "5", "7"], "6", ["7"], starEdges, thLayout([6, 4, 0, 1, 2, 3, 5, 7])),
  thfull: M(["6", "4", "0", "1", "2", "3", "5", "7", "8", "9", "10"], "6", ["10"],
    [...starEdges, ["7", "a", "8"], ["8", "b", "9"], ["9", "b", "10"]], thLayout([6, 4, 0, 1, 2, 3, 5, 7, 8, 9, 10])),
});

// ---------- tables ----------
const T = (corner, cols, rows, o = {}) => ({ corner, cols, rows: rows.map(([head, ...cells]) => ({ head, cells })), ...o });
const tables = {
  ends1: T("state", ["0", "1"], [["→ q0", "q0", "q1"], ["+ q1", "q0", "q1"]]),
  run0110: T("step", ["state", "read", "next"], [["1", "q0", "0", "q0"], ["2", "q0", "1", "q1"], ["3", "q1", "1", "q1"], ["4", "q1", "0", "q0"]]),
  nfa101: T("step", ["read", "set"], [["0", "–", "{p0}"], ["1", "1", "{p0, p1}"], ["2", "0", "{p0}"], ["3", "1", "{p0, p1}"]]),
  epsreach: T("state", ["free reach"], [["r0", "{r0, r1, r2}"], ["r1", "{r1, r2}"], ["r2", "{r2}"], ["r3", "{r3}"]]),
  lecrun: T("read", ["move", "then close"], [["start", "–", "{q0, q1}"], ["a", "{q0}", "{q0, q1}"], ["b", "{q0, q2, q4}", "{q0, q1, q2, q4}"]]),
  lecnfa: T("state", ["a", "b", "ε-closure"], [
    ["q0", "q0", "q0, q2", "q0, q1"], ["q1", "–", "q2, q4", "q1"], ["q2", "q3", "–", "q2"], ["q3", "–", "–", "q3, q4"], ["q4", "q3", "–", "q4"]]),
  lecdfa: T("States", ["a", "b"], [["01", "01", "0124"], ["0124", "0134", "0124"], ["0134", "0134", "0124"]]),
  abbsub: T("States", ["a", "b"], [["→ A", "B", "C"], ["B", "B", "D"], ["C", "B", "C"], ["D", "B", "E"], ["+ E", "B", "C"]]),
  abnfa: T("state", ["a", "b", "ε-closure"], [["q0", "q0, q1", "q0", "q0"], ["q1", "–", "–", "q1, q2"], ["q2", "–", "q3", "q2"], ["q3", "–", "–", "q3"]]),
  abdfa: T("States", ["a", "b"], [["0", "012", "0"], ["012", "012", "03"], ["03", "012", "0"]]),
  contestnfa: T("state", ["a", "ε-closure"], [["q1", "–", "q1, q2, q3, q4"], ["q2", "q3", "q2, q4"], ["q3", "q4", "q2, q3, q4"], ["q4", "–", "q4"]]),
  contestdfa: T("States", ["a"], [["1234", "234"], ["234", "234"]]),
};
const cells = (t, head) => tables[t].cols.map((c) => `${head}:${c}`);
const rowIds = (t, head) => [head, ...cells(t, head)];
const col = (t, c) => tables[t].rows.map((r) => `${r.head}:${c}`);

// ---------- concepts ----------
const concepts = [];
const C = (id, title, examLine, scenes) => concepts.push({ id, title, examLine, scenes });
const S = (id, kind, title, stage, reveals, extra = {}) => ({ id, kind, title, stage, reveals, ...extra });
const NB = "The Compiler Notebook";
const L04 = "Lecture 04 Notes";
const CONTEST = "Contest 1 Q2 (sources/assessments/CD Contest 1 Subjective_2023.pdf, pp. 1–2)";

// ===== c01 · A machine that reads one symbol at a time =====
C("c01", "A machine that reads one symbol at a time",
  "Define a DFA and draw one with its transition table: one transition per symbol from every state, → on the start row, + on accepting rows.",
  [
    S("c01-why", "why", "A pattern describes; a machine checks",
      st(label("pat-l", "block 01: a pattern describes the strings", 500, 90),
        code("pat", "(0|1)*1", 500, 150),
        label("str-l", "a string to check", 500, 270, H),
        ["0", "1", "1", "0"].map((c, i) => char("w" + i, c, 410 + 60 * i, 330, H)),
        label("q", "yes or no?", 500, 430, { tone: "look", hidden: true })),
      [
        R("In block 01 you wrote patterns like `(0|1)*1`, the strings that end in 1. A pattern only describes which strings belong.", [mark("pat")]),
        R("The lexer, the compiler's first phase, must do more. It gets a real string and has to answer yes or no, looking at one symbol at a time, from left to right.", [unmark("pat"), appear("str-l", "w0", "w1", "w2", "w3"), appear("q")]),
        R("So we need a tiny machine that checks strings. This block builds it, starting from a single arrow."),
      ], { legacyStep: 1, source: `${NB} §1.7` }),
    S("c01-picture", "picture", "Picture rooms joined by labelled doors",
      st(box("roomA", "room A", 300, 280, { w: 180 }), box("roomB", "room B", 700, 280, { w: 180, hidden: true }),
        label("you", "you are here", 300, 210, { tone: "reason" }),
        label("door", "door labelled 1", 500, 360, H)),
      [
        R("Picture a house of rooms. You always stand in exactly one room. Every door has a label, such as 0 or 1."),
        R("You take the next symbol of your string and walk through the door with that label. Then you take the next symbol, and the next.", [appear("roomB", "door"), arrow("roomA", "roomB", "1")]),
        R("When the string runs out, you stop. The room you stopped in gives the answer. Some rooms mean yes, the rest mean no."),
      ], { legacyStep: 4, source: "Analogy from the block 02 blueprint (a state as a room)" }),
    S("c01-build1", "build", "One circle, one arrow, one symbol",
      auto("beat1", { input: "1", hidden: ["q1", "q0->q1"] }),
      [
        R("Here is the smallest machine. The circle `q0` is a room. The start arrow says where you begin, and the teal fill shows where you are now. Below is the string to check: `1`."),
        R("One door appears: an arrow from `q0` to `q1`, labelled `1`. It means: standing in `q0`, if the next symbol is 1, go to `q1`.", [appear("q1", "q0->q1")]),
        R("Watch one step. The `1` lights up, the arrow pulses gold, and the teal fill moves to `q1`. The counter says read 1/1.", [trace("q0->q1")], "Ek symbol, ek arrow, ek kadam."),
      ], { legacyStep: 4, source: `${NB} §1.7, Figure 1.2 (a → 1, b → 0)` }),
    S("c01-build2", "build", "Every room gets a door for every symbol",
      auto("ends1", { hidden: ["q0->q0", "q1->q1", "q1->q0"] }),
      [
        R("With symbols 0 and 1, every circle needs one arrow for each. `q0` has its 1 arrow.", [mark("q0->q1")]),
        R("`q0` on 0 loops back to `q0`. ++A loop is still a real step++: you read the 0 and stay put.", [unmark("q0->q1"), appear("q0->q0"), mark("q0->q0")]),
        R("`q1` gets its two arrows: on 1 it loops, on 0 it goes back to `q0`. Now each circle has one arrow per symbol.", [unmark("q0->q0"), appear("q1->q1", "q1->q0")]),
        R("`q1` has a ==double ring==: if the string ends in `q1`, the answer is yes. So this machine says yes when the last symbol is 1."),
      ], { legacyStep: 5, source: `${NB} §1.7, Figure 1.2` }),
    S("c01-name1", "name", "Name it: state, transition, start, accepting, DFA",
      auto("ends1"),
      [
        R("Each circle is a **state**. Each labelled arrow is a **transition**: from this state, on this symbol, go to that state.", [mark("q0->q0", "q0->q1", "q1->q1", "q1->q0")]),
        R("The state with the arrow from nowhere is the **start state**. A double-ring state is an **accepting state**, also called a final state. A machine can have several of them.", [unmark("q0->q0", "q0->q1", "q1->q1", "q1->q0")]),
        R("A machine with exactly one transition for every symbol from every state is a **DFA**, a deterministic finite automaton. Deterministic means there is never a choice."),
      ], { legacyStep: 6, source: `${NB} §1.7` }),
    S("c01-name2", "name", "Name it: transition table",
      tab("ends1"),
      [
        R("Exams also write the machine as a **transition table**: one row per state, one column per symbol. Each cell says where that arrow goes."),
        R("Your teacher marks the start row with → (or –) and each accepting row with +. Read row `q1`, column 0 as: from `q1`, reading 0, go to `q0`.", [mark("+ q1:0")]),
        R("The diagram and the table hold exactly the same facts. Exams ask for both."),
      ], { legacyStep: 6, source: `${L04} p. 15 (→ and + marks); NFA_to_DFA handout p. 1 (– for start)` }),
    S("c01-check", "check", "Check: a loop is a step",
      tab("ends1"),
      [R("Use the table. The machine is in `q1` and reads a 1.")],
      {
        legacyStep: 7,
        check: {
          prompt: "The machine is in q1 and reads 1. Where is it after this step?",
          options: ["q1, by the loop", "q0, the start state", "Nowhere: the machine stops on a double ring", "It cannot read 1 from q1"],
          answer: 0,
          why: "Row q1, column 1 says q1. That transition is a loop: the machine reads the 1 and stays in q1. A loop still counts as one step, and the machine never stops early just because it stands on a double ring.",
          wrong: {
            1: "q0 is where q1 goes on 0, not on 1. Read the cell in row q1, column 1.",
            2: "The machine keeps reading until the string ends. Standing on a double ring changes nothing mid-string.",
            3: "A DFA has a transition for every symbol from every state. Row q1 has a cell for 1.",
          },
        },
      }),
    S("c01-exam", "exam", "Exam line: define a DFA",
      st(code("tuple", "M = (Q, Σ, δ, q0, F)", 500, 200),
        label("t1", "Q states · Σ symbols · δ transitions · q0 start · F accepting", 500, 270),
        label("t2", "diagram + table with → and +", 500, 360, { tone: "exam", hidden: true })),
      [
        R("[[Define a DFA: a finite set of states, an alphabet, exactly one transition per state and symbol, one start state, and a set of accepting states.]]"),
        R("Books write it as M = (Q, Σ, δ, q0, F). Read it as: states, symbols, transitions, start state, accepting states. Then draw the diagram and the table.", [appear("t2")]),
      ], { legacyStep: 8, source: `${NB} §1.7 (5-tuple)` }),
  ]);

// ===== c02 · Running a DFA =====
C("c02", "Running a DFA",
  "Trace a string on a DFA in a Step | state | read | next table, and accept only if the state after the last symbol is accepting.",
  [
    S("c02-why", "why", "Does 0110 end in 1?",
      auto("ends1", { input: "0110" }),
      [
        R("We have the machine. Now give it the string `0110`, shown on the tape, and ask: does it end in 1? The machine must answer on its own, one symbol at a time."),
        R("There is one tricky moment. Halfway through, the machine will stand on the double ring. Is that already a yes? Let us run it and see."),
      ], { legacyStep: 9, source: `${NB} §1.7` }),
    S("c02-picture", "picture", "Picture a cricket over",
      st(["1", "4", "6", "0", "0", "W"].map((c, i) => char("ball" + i, c, 350 + 60 * i, 250)),
        label("mid", "after ball 3: looks great", 410, 330, { tone: "muted", hidden: true }),
        label("end", "only the final score counts", 650, 400, { tone: "reason", hidden: true })),
      [
        R("Think of a cricket over. After ball 3, a team may look like it is winning easily.", [trace("ball0", "ball1", "ball2"), appear("mid")]),
        R("But nobody calls the result there. A wicket on the last ball can change everything. ++Only the score after the last ball counts.++", [trace("ball3", "ball4", "ball5"), appear("end")]),
        R("A machine is judged the same way. Where it stands after the last symbol decides yes or no, never where it stood in the middle."),
      ], { legacyStep: 11, source: "Analogy chosen in walk-plan.md §4" }),
    S("c02-build1", "build", "Run 0110, one symbol per step",
      auto("ends1", { input: "0110" }),
      [
        R("Start in teal `q0`, read 0/4. The first symbol is 0, and the 0 arrow from `q0` is the loop: read the 0, stay in `q0`.", [trace("q0->q0")]),
        R("Second symbol 1: `q0` → `q1`, onto the double ring, 2 of 4 read.", [trace("q0->q1")]),
        R("Third symbol 1: the loop on `q1`. Still on the double ring, 3 of 4 read.", [trace("q1->q1")]),
        R("Last symbol 0: `q1` → `q0`. All four are read and the machine stands in `q0`, a single ring. The answer is !!no!!, although it visited `q1`.", [trace("q1->q0")], "Faisla sirf aakhri symbol ke baad."),
      ], { legacyStep: 11, source: `${NB} §1.7` }),
    S("c02-build2", "build", "Run 101",
      auto("ends1", { input: "101" }),
      [
        R("Now `101`. The 1 takes `q0` to `q1`. The 0 takes `q1` back to `q0`.", [trace("q0->q1", "q1->q0")]),
        R("The last 1 takes `q0` to `q1`. Every symbol is read and the machine stops on the double ring, so the answer is yes.", [trace("q0->q1")]),
        R("Notice: 3 symbols took exactly 3 steps, with no guessing and no going back. That is why lexers like this kind of machine."),
      ], { legacyStep: 10, source: `${NB} §1.7` }),
    S("c02-name", "name", "Name it: accept, reject, the language of a machine",
      tab("run0110"),
      [
        R("If the machine is in an accepting state after reading the whole string, it **accepts** the string. Otherwise it **rejects** it. So `0110` is rejected and `101` is accepted."),
        R("On paper, write a run as a table with one row per symbol: step, state, symbol read, next state. Papers call this tracing the string.", [mark("4:next")]),
        R("The **language of a machine** is the set of all strings it accepts, written L. Here: binary strings that end in 1."),
      ], { legacyStep: 14, source: `${NB} §1.7; notes 02 recipe D` }),
    S("c02-watch", "watchout", "Watch out: visiting a double ring is not enough",
      st(code("bad", "0110: q0 q0 q1 q1 q0", 500, 200, { tone: "trap" }),
        label("bad-l", "visited q1, ends in q0: rejected", 500, 260, { tone: "trap" }),
        code("good", "0111: q0 q0 q1 q1 q1", 500, 380, { tone: "reason", hidden: true }),
        label("good-l", "ends in q1: accepted", 500, 440, { tone: "reason", hidden: true })),
      [
        R("A common slip: !!saying accept because the run passed through a double ring!!. `0110` visits `q1` twice and still ends in `q0`.", [mark("bad")]),
        R("Change only the last symbol to get `0111`. The first three steps are identical; only the final state changes, and so does the answer.", [unmark("bad"), appear("good", "good-l")]),
        R("Second slip: skipping loop steps. Count the rows: a string of 4 symbols always has 4 steps."),
      ], { legacyStep: 11, source: `${NB} §1.7` }),
    S("c02-try", "try", "Try it: run your own strings",
      auto("ends1"),
      [R("Type any string of 0s and 1s. Step through it and watch when the verdict appears: only after the last symbol.")],
      { legacyStep: 10, widget: { kind: "dfa", ref: "ends1", start: "0110" } }),
    S("c02-check", "check", "Check: is 1100 accepted?",
      auto("ends1"),
      [R("Run `1100` on this machine in your head, one symbol at a time.")],
      {
        legacyStep: 11,
        check: {
          prompt: "Is 1100 accepted by this machine?",
          options: ["No: it ends in q0", "Yes: it reaches q1 after 11", "Yes: it contains two 1s", "No: the machine gets stuck on the first 0"],
          answer: 0,
          why: "1 takes q0 to q1, the second 1 loops on q1, the first 0 goes back to q0 and the last 0 loops on q0. After all four symbols the machine is in q0, a single ring, so 1100 is rejected.",
          wrong: {
            1: "Being in q1 after two symbols does not count. Two more symbols take it back to q0.",
            2: "The machine accepts strings that end in 1, not strings with 1s somewhere.",
            3: "A DFA never gets stuck: q1 has a 0 arrow, back to q0.",
          },
        },
      }),
    S("c02-exam", "exam", "Exam line: the trace table",
      st(code("hdr", "Step | state | read | next", 500, 220), label("e1", "last row's next state: accepting or not?", 500, 300)),
      [
        R("[[Trace questions: write one row per symbol, Step | state | read | next, then say accept or reject from the last row only.]]"),
        R("Name the final state in your verdict, for example: ends in q0, which is not accepting, so reject. That one line earns the mark."),
      ], { legacyStep: 14, source: "notes 02, exam recipe D" }),
  ]);

// ===== c03 · Designing a DFA =====
C("c03", "Designing a DFA: each state remembers one fact",
  "To design a DFA, give each state one memory, then draw one transition per symbol from every state, adding a dead state where the string has already failed.",
  [
    S("c03-why", "why", "Two languages that sound alike",
      st(code("l1", "ends in 1", 300, 180), code("l2", "contains a 1", 700, 180),
        code("ten", "10", 500, 330), label("v1", "no", 300, 260, { tone: "trap", hidden: true }), label("v2", "yes", 700, 260, { tone: "reason", hidden: true })),
      [
        R("Here are two languages that sound alike: binary strings that end in 1, and binary strings that contain a 1 somewhere."),
        R("Take `10`. It contains a 1, but its last symbol is 0. So the two languages differ, and they need different machines.", [mark("ten"), appear("v1", "v2")]),
        R("How do you design a machine from a sentence like this? There is a simple method, and it starts with a question."),
      ], { legacyStep: 13, source: "learning-tools.md (AutomataLab distinguishes the two with 10)" }),
    S("c03-picture", "picture", "Picture a scorer with one sticky note",
      st(box("note", "seen a six yet?", 500, 230, { w: 260 }), label("n1", "no", 400, 330, { tone: "muted" }), label("n2", "yes", 600, 330, { tone: "reason" })),
      [
        R("Picture a scorer who may keep only one sticky note. They cannot write down the whole match, ball by ball."),
        R("If the question is \"has anyone hit a six yet?\", the note needs only two answers: no and yes. Once it says yes, it never goes back to no.", [mark("note")]),
        R("A machine is the same. Each state is one possible note. Few notes means few states."),
      ], { legacyStep: 13, source: "Analogy chosen in walk-plan.md §4" }),
    S("c03-build1", "build", "Build \"contains a 1\"",
      auto("contains1", { hidden: ["q0->q0", "q0->q1", "q1->q1"] }),
      [
        R("Ask: what must the machine remember? Only one fact: have I seen a 1 yet? Two answers, so two states: `q0` means no 1 yet, `q1` means seen a 1."),
        R("From `q0`, a 0 changes nothing, so it loops. A 1 is what we were waiting for, so it goes to `q1`.", [appear("q0->q0", "q0->q1")]),
        R("From `q1`, nothing can undo a 1 already seen, so both 0 and 1 loop. `q1` is accepting because ++its memory is exactly the yes condition++.", [appear("q1->q1")], "Pehle socho: machine ko kya yaad rakhna hai?"),
      ], { legacyStep: 13, source: "new example (block 02 blueprint, learning-tools.md)" }),
    S("c03-build2", "build", "Run 10 on the new machine",
      auto("contains1", { input: "10" }),
      [
        R("Run `10` here. The 1 takes `q0` to `q1`. The 0 loops on `q1`.", [trace("q0->q1", "q1->q1")]),
        R("The machine stops on the double ring, so `10` is accepted. On the ends-in-1 machine the same `10` goes `q0`, `q1`, `q0` and is rejected."),
        R("The only difference between the two machines is ==one arrow==: where `q1` goes on 0. That arrow is what each state remembers."),
      ], { legacyStep: 13, source: "new example" }),
    S("c03-build3", "build", "Build \"starts with 1\": a room for failure",
      auto("starts1", { hidden: ["dead", "q0->dead", "dead->dead"] }),
      [
        R("Now strings that start with 1. `q0` means nothing read yet. On 1, go to `q1`, which means started with 1. After that, anything may follow, so `q1` loops on 0 and 1."),
        R("But `q0` on 0? The string has already failed, and no later symbol can save it. The machine still needs an arrow, so we add a third state.", [appear("dead", "q0->dead")]),
        R("That state loops on every symbol and is never accepting. Once in, the string stays rejected.", [appear("dead->dead"), mark("dead")]),
      ], { legacyStep: 7, source: `${L04} NFA_to_DFA handout p. 2 (∅ with a, b loop)` }),
    S("c03-name", "name", "Name it: dead state",
      auto("starts1"),
      [
        R("A state that is not accepting and loops to itself on every symbol is a **dead state**, also called a trap state.", [mark("dead")]),
        R("Many drawings leave the dead state out to save space. Then ++a missing arrow means: go to the dead state++. A DFA with every arrow drawn is called complete."),
        R("Your teacher's handout draws it as ∅, the empty set, with an a, b loop."),
      ], { legacyStep: 7, source: `${L04} NFA_to_DFA handout p. 2` }),
    S("c03-watch", "watchout", "Watch out: two slips in design",
      st(code("w1", "dead state with a double ring", 500, 200, { tone: "trap" }),
        code("w2", "a state missing its 0 arrow", 500, 330, { tone: "trap", hidden: true }),
        label("fix", "fix: one memory per state, one arrow per symbol", 500, 450, { tone: "reason", hidden: true })),
      [
        R("Slip 1: making the dead state accepting. Then failed strings would be accepted. !!The dead state is never a double ring.!!", [mark("w1")]),
        R("Slip 2: forgetting an arrow. Go state by state and tick off each symbol, so every state ends with one arrow per symbol.", [unmark("w1"), appear("w2")]),
        R("Use the same order each time: list the memories, make one state each, then draw the arrows.", [appear("fix")]),
      ], { legacyStep: 7, source: "block 02 blueprint, misconception table" }),
    S("c03-try", "try", "Try it: the dead state at work",
      auto("starts1"),
      [R("Run strings on \"starts with 1\". Try `0111`: the first 0 sends it to the dead state, and nothing gets it out.")],
      { legacyStep: 12, widget: { kind: "dfa", ref: "starts1", start: "0111" } }),
    S("c03-check", "check", "Check: one string tells them apart",
      st(code("l1", "ends in 1", 300, 220), code("l2", "contains a 1", 700, 220)),
      [R("Exactly one of these strings is accepted by one machine and rejected by the other. Run each one on both machines.")],
      {
        legacyStep: 13,
        check: {
          prompt: "Which string is in \"contains a 1\" but not in \"ends in 1\"?",
          options: ["110", "011", "1", "000"],
          answer: 0,
          why: "110 contains a 1, so the contains-a-1 machine reaches q1, stays there and accepts. Its last symbol is 0, so the ends-in-1 machine goes q0, q1, q1, q0 and rejects. 011 and 1 end in 1, so both machines accept them. 000 has no 1, so both reject it.",
          wrong: {
            1: "011 ends in 1 and contains a 1, so both machines accept it.",
            2: "1 ends in 1, so both machines accept it.",
            3: "000 has no 1 at all, so both machines reject it.",
          },
        },
      }),
    S("c03-exam", "exam", "Exam line: design a small DFA",
      st(code("e1", "state = one memory", 500, 200), code("e2", "one arrow per symbol, per state", 500, 290), code("e3", "dead state where it has failed", 500, 380)),
      [
        R("[[Design questions: write what each state means next to it, draw every arrow, and include the dead state if any string can fail early.]]"),
        R("Test it on a string that should be accepted and one that should not. A lexer's name machine works the same way: a letter first, then letters or digits; a digit first goes to the dead state."),
      ], { legacyStep: 8, source: "block 02 blueprint, exam card for T1" }),
  ]);

// ===== c04 · From a DFA to words to a regex =====
C("c04", "From a DFA to words to a regex",
  "Describe L from what each state means, then write the regex, and check whether ε is in L: it is exactly when the start state is accepting.",
  [
    S("c04-why", "why", "What does this machine accept?",
      auto("abb"),
      [
        R("Contest 1 Q2 asks you to build a machine, then describe its language and write a regex for it. So you must be able to look at a machine and say which strings it accepts."),
        R("Here is a four-state machine over the symbols a and b. Only `q3` is accepting. What does it accept? Let us find out by running it first.", [mark("q3")]),
      ], { legacyStep: 9, source: `${NB} §1.12; ${CONTEST}` }),
    S("c04-build1", "build", "Run aabb",
      auto("abb", { input: "aabb" }),
      [
        R("Run `aabb`. The first a takes `q0` to `q1`. The second a loops on `q1`.", [trace("q0->q1", "q1->q1")]),
        R("Then b takes `q1` to `q2`, and the last b takes `q2` to `q3`. The machine ends on the double ring: accepted.", [trace("q1->q2", "q2->q3")]),
        R("Notice where each symbol sent the machine. Every a went to `q1`, wherever it started. That is a clue to what `q1` remembers."),
      ], { legacyStep: 10, source: `${NB} §1.12` }),
    S("c04-build2", "build", "Say what each state remembers",
      auto("abb"),
      [
        R("Every a arrow lands in `q1`. So `q1` means: the last symbol was a, a possible start of abb.", [mark("q1")]),
        R("`q1` on b goes to `q2`: the last two symbols were ab. `q2` on b goes to `q3`: the last three were abb.", [unmark("q1"), mark("q2", "q3")]),
        R("`q0` means no progress. From `q3`, b goes back to `q0`: after abbb, no new abb has begun.", [unmark("q2", "q3"), mark("q0", "q3->q0")]),
        R("Only `q3` accepts. So the language is ++all strings over {a, b} that end in abb++.", [unmark("q0", "q3->q0"), mark("q3")], "Har state ka matlab likho, phir L padho."),
      ], { legacyStep: 13, source: `${NB} §1.12; ${L04} p. 16 (meanings for 01, 0124, 0134)` }),
    S("c04-name", "name", "Name it: state meaning, then L, then regex",
      st(code("s1", "1. write each state meaning", 500, 160, H), code("s2", "2. L = the accepting meanings", 500, 260, H),
        code("s3", "3. regex: (a|b)*abb", 500, 360, H), code("s4", "4. is ε in L?", 500, 460, H)),
      [
        R("What a state remembers is its **state meaning**. Write it beside each state, as your teacher does on Lecture 04 p. 16.", [appear("s1"), mark("s1")]),
        R("L is every string whose run ends in an accepting state, so read L from the accepting meanings. Then turn the words into a regex: any a's and b's, then abb, gives `(a|b)*abb`.", [unmark("s1"), appear("s2", "s3"), mark("s3")]),
        R("Last, test the empty string. ε is in L only if the start state is accepting. Here `q0` is a single ring, so ε is not in L.", [unmark("s3"), appear("s4")]),
      ], { legacyStep: 13, source: `${L04} p. 16` }),
    S("c04-watch", "watchout", "Watch out: contains abb is not ends in abb",
      auto("abb", { input: "abba" }),
      [
        R("Run `abba`. It goes `q0`, `q1`, `q2`, `q3`, and reaches the double ring after abb.", [trace("q0->q1", "q1->q2", "q2->q3")]),
        R("But one a is left, and `q3` on a goes to `q1`. The string ends on a single ring: rejected. So !!\"contains abb\" is the wrong description!!. The machine checks the end.", [trace("q3->q1")]),
        R("Test your words on a near miss like this before you write them down."),
      ], { legacyStep: 11, source: `${NB} §1.12` }),
    S("c04-try", "try", "Try it: test the regex",
      auto("abb"),
      [R("Here is `(a|b)*abb`. The tests include `abba` and ε. Add your own strings and compare them with the machine.")],
      { legacyStep: 13, widget: { kind: "regex", pattern: "(a|b)*abb", tests: ["abb", "aabb", "babb", "abba", "ab", "ε"] } }),
    S("c04-exam", "exam", "Exam line: language and regex",
      st(code("e1", "L = { strings over {a, b} ending in abb }", 500, 220), code("e2", "regex: (a|b)*abb", 500, 310)),
      [
        R("[[Contest 1 Q2's last two parts: describe L in words, then write the regex. Say whether ε is in L.]]"),
        R("Your teacher also writes union as +, so `(a+b)*abb` means the same as `(a|b)*abb`. Either form is fine in the paper."),
      ], { legacyStep: 13, source: CONTEST }),
  ]);

// ===== c05 · NFA =====
C("c05", "NFA: choices, and all branches at once",
  "An NFA may have several transitions or none for a symbol; it accepts if any branch ends in an accepting state, so a trace keeps a set of states.",
  [
    S("c05-why", "why", "What if a machine could guess?",
      st(code("rule", "exactly one arrow, every state, every symbol", 500, 200),
        label("hard", "for big patterns this is hard to design", 500, 280, { tone: "trap", hidden: true }),
        label("idea", "allow choices, and try all of them", 500, 380, { tone: "reason", hidden: true })),
      [
        R("A DFA must have exactly one arrow for every symbol from every state. For small languages that is fine.", [mark("rule")]),
        R("For bigger patterns, getting every arrow right is hard work. It would be easier to draw only the arrows that matter and let the machine guess.", [unmark("rule"), appear("hard")]),
        R("Computers cannot guess. But they can try every guess at the same time. That is the next idea.", [appear("idea")]),
      ], { legacyStep: 15, source: `${NB} §1.10` }),
    S("c05-picture", "picture", "Picture clones in a maze",
      st(box("fork", "a fork in the maze", 500, 150, { w: 240 }), box("c1", "clone 1", 330, 320, { w: 160, hidden: true }), box("c2", "clone 2", 670, 320, { w: 160, hidden: true }),
        label("dead", "dead end: this clone vanishes", 670, 420, { tone: "trap", hidden: true }), label("win", "any clone at the exit: you win", 500, 520, { tone: "reason", hidden: true })),
      [
        R("Picture walking a maze where, at every fork, you can split into clones, one for each path.", [appear("c1", "c2"), arrow("fork", "c1"), arrow("fork", "c2")]),
        R("A clone that hits a dead end simply vanishes. The others keep walking.", [appear("dead")]),
        R("When the walk is over, ++if any one clone stands at the exit, you win++. You never had to pick the right path in advance.", [appear("win")]),
      ], { legacyStep: 16, source: `${NB} §1.10 (clones analogy)` }),
    S("c05-build1", "build", "Run 101 with every branch at once",
      auto("nfa1"),
      [
        R("Again \"ends in 1\". `p0` loops on 0 and 1, and has a second 1 arrow, to `p1`: ==two arrows, one label==.", [mark("p0->p1")]),
        R("We follow both. Each teal state holds a clone. One clone starts in `p0`.", [unmark("p0->p1"), active("p0")]),
        R("Read 1: one clone loops in `p0`, one goes to `p1`. The set spreads.", [mark("p0->p0", "p0->p1"), active("p0", "p1")]),
        R("Read 0: `p1` has no 0 arrow, so that clone vanishes. The set shrinks.", [unmark("p0->p1"), active("p0")]),
        R("Read 1: `p0` and `p1` are teal again. `p1` is a double ring: `101` is accepted.", [mark("p0->p1"), active("p0", "p1")]),
      ], { legacyStep: 20, source: `${NB} §1.10` }),
    S("c05-build2", "build", "Write the run as a table",
      tab("nfa101", { hidden: [...col("nfa101", "set"), ...rowIds("nfa101", "1"), ...rowIds("nfa101", "2"), ...rowIds("nfa101", "3")] }),
      [
        R("On paper, keep one row per symbol with the whole set of teal states. Before anything is read, the set is {p0}.", [appear("0:set")]),
        R("After 1 the set is {p0, p1}. After 0 the p1 clone has vanished, leaving {p0}.", [appear(...rowIds("nfa101", "1")), appear(...rowIds("nfa101", "2"))]),
        R("After the last 1 the set is {p0, p1}. It contains `p1`, a double ring, so the string is accepted.", [appear(...rowIds("nfa101", "3")), mark("3:set")]),
      ], { legacyStep: 21, source: `${NB} §1.10` }),
    S("c05-name", "name", "Name it: NFA, current set",
      auto("nfa1"),
      [
        R("A machine that may have several arrows for one symbol, or none, is an **NFA**, a nondeterministic finite automaton. Nondeterministic means the next step is not fixed.", [mark("p0->p0", "p0->p1")]),
        R("The set of states where clones stand, the teal ones, is the **current set**. An NFA trace keeps the whole current set, not one state.", [unmark("p0->p0", "p0->p1"), active("p0", "p1")]),
        R("An NFA accepts a string if, after the last symbol, its current set contains at least one accepting state."),
      ], { legacyStep: 16, source: `${NB} §1.10` }),
    S("c05-watch", "watchout", "Watch out: one winner is enough",
      st(code("w1", "a clone vanishes → reject?", 500, 180, { tone: "trap" }), label("w1b", "no: the other clones keep going", 500, 240, { tone: "reason", hidden: true }),
        code("w2", "some clones end on single rings → reject?", 500, 360, { tone: "trap", hidden: true }), label("w2b", "no: one clone on a double ring is enough", 500, 420, { tone: "reason", hidden: true })),
      [
        R("Slip 1: thinking a vanishing clone rejects the string. !!A missing arrow only ends that one branch.!!", [appear("w1b")], "Ek bhi clone jeeta, toh string accept."),
        R("Slip 2: thinking every clone must finish on a double ring. In {p0, p1}, `p0` is a single ring, yet the string is accepted because `p1` is accepting.", [appear("w2", "w2b")]),
        R("The string is rejected only if no clone at all ends on a double ring, including when the set becomes empty."),
      ], { legacyStep: 21, source: `${NB} §1.10` }),
    S("c05-check", "check", "Check: the current set after 11",
      auto("nfa1"),
      [R("Start with one clone in `p0` and read `11`.")],
      {
        legacyStep: 20,
        check: {
          prompt: "What is the current set after reading 11?",
          options: ["{p0, p1}", "{p1}", "{p0}", "{p0, p1, p1}"],
          answer: 0,
          why: "After the first 1 the set is {p0, p1}. On the second 1, the clone in p0 again splits into p0 and p1, and the clone in p1 has no 1 arrow, so it vanishes. The set is {p0, p1}: a set lists each state once.",
          wrong: {
            1: "p0 loops on 1, so a clone always stays in p0.",
            2: "p0 has a second 1 arrow, to p1, so a clone also goes there.",
            3: "A set lists each state only once, however many clones reach it.",
          },
        },
      }),
    S("c05-exam", "exam", "Exam line: DFA versus NFA",
      st(code("d", "DFA: one arrow per symbol · one state", 500, 220), code("n", "NFA: zero, one or many arrows · a set", 500, 310)),
      [
        R("[[Short answers: a DFA has exactly one transition per state and symbol; an NFA may have zero, one or many, and accepts if any branch ends in an accepting state.]]"),
        R("NFA trace questions want the current set after every symbol, in a table."),
      ], { legacyStep: 19, source: "notes 02, DFA vs NFA table" }),
  ]);

// ===== c06 · ε arrows and ε-closure =====
C("c06", "Free moves: ε arrows and ε-closure",
  "ε-closure(s) is every state reachable from s by ε arrows alone, including s itself.",
  [
    S("c06-why", "why", "Moving without reading",
      auto("eps"),
      [
        R("Sometimes it helps if a machine can move without reading anything, for example to skip an optional part of a pattern."),
        R("We draw such an arrow with the label ε, the empty string from block 01. It is an arrow that reads ==no symbol at all==.", [mark("r0->r1", "r1->r2")]),
      ], { legacyStep: 17, source: `${L04} p. 5 (N(ε)); ${NB} §1.10` }),
    S("c06-picture", "picture", "Picture a free teleporter pad",
      st(box("pad", "teleporter pad", 330, 260, { w: 220 }), box("other", "other room", 690, 260, { w: 200 }),
        label("t", "no ticket used", 510, 350, { tone: "reason", hidden: true })),
      [
        R("Picture a teleporter pad in a game. Step on it and you may appear in the other room.", [arrow("pad", "other", "free"), appear("t")]),
        R("It costs no ticket. Your ticket here is the next symbol of the string, so a free move leaves the string exactly where it was."),
        R("And you are not forced to use it. A clone may stay, or go, so we keep both."),
      ], { legacyStep: 17, source: "block 02 blueprint analogy (free teleporter)" }),
    S("c06-build1", "build", "Watch clones cross free arrows",
      auto("eps"),
      [
        R("One clone starts in `r0`. The string is `a`, and nothing has been read yet.", [active("r0")]),
        R("`r0` has a free arrow to `r1`. A clone appears in `r1`, and ++still zero symbols are read++.", [mark("r0->r1"), active("r0", "r1")]),
        R("`r1` has a free arrow to `r2`. Free moves chain, so `r2` gets a clone too. Three teal states, and the string has not moved.", [mark("r1->r2"), active("r0", "r1", "r2")]),
        R("Now read `a`. Only `r2` has an a arrow. That clone moves to `r3`; the rest vanish. The set is {r3}: accepted.", [unmark("r0->r1", "r1->r2"), mark("r2->r3"), active("r3")], "ε ka matlab: muft ka kadam, koi symbol nahi."),
      ], { legacyStep: 17, source: "block 02 blueprint (r0–r2 example, extended)" }),
    S("c06-build2", "build", "List every state you can reach for free",
      tab("epsreach", { hidden: col("epsreach", "free reach") }),
      [
        R("For each state, list everywhere a clone can reach using free arrows only. Always include the state itself: zero free moves is allowed.", [appear("r0:free reach"), mark("r0:free reach")]),
        R("Row `r0`: itself, then `r1`, then `r2` by chaining. A clone in `r0` is also, for free, in `r1` and `r2`.", [unmark("r0:free reach"), appear("r1:free reach")]),
        R("From `r1`: itself and `r2`. From `r2` and `r3`: just themselves, because they have no free arrow.", [appear("r2:free reach", "r3:free reach")]),
      ], { legacyStep: 18, source: `${L04} p. 12 (step 1)` }),
    S("c06-name", "name", "Name it: ε-move, ε-closure",
      tab("epsreach"),
      [
        R("An arrow labelled ε is an **ε-move** (or ε-transition): a move that reads no symbol. Only an NFA may have them."),
        R("The set of states reachable from a state by ε-moves alone, including the state itself, is its **ε-closure**. Your teacher's slides call it ECLOSE.", [set("col:free reach", "ε-closure"), mark("col:free reach")]),
        R("So ε-closure(r0) = {r0, r1, r2}, and ε-closure(r2) = {r2}."),
      ], { legacyStep: 18, source: `${L04} p. 12` }),
    S("c06-watch", "watchout", "Watch out: the state itself belongs",
      st(code("bad", "ε-closure(r1) = {r2}", 500, 200, { tone: "trap" }), code("good", "ε-closure(r1) = {r1, r2}", 500, 330, { tone: "reason", hidden: true }),
        label("why", "zero ε-moves is allowed", 500, 420, { tone: "reason", hidden: true })),
      [
        R("Slip 1: !!leaving the state out of its own closure!!. The clone that does not move is still there.", [mark("bad")]),
        R("Correct: ε-closure(r1) = {r1, r2}.", [unmark("bad"), appear("good", "why")]),
        R("Slip 2: following one ε-move and stopping. Keep following ε arrows from every new state until nothing new appears, as `r0` → `r1` → `r2` showed."),
      ], { legacyStep: 18, source: "block 02 blueprint, misconception table" }),
    S("c06-check", "check", "Check: a closure with a loop back",
      auto("eps"),
      [R("Suppose we add one more ε arrow, from `r3` back to `r0`.")],
      {
        legacyStep: 18,
        check: {
          prompt: "With an extra ε arrow from r3 to r0, what is ε-closure(r3)?",
          options: ["{r0, r1, r2, r3}", "{r0, r3}", "{r3}", "{r0, r1, r2}"],
          answer: 0,
          why: "Start with r3 itself. The new ε arrow reaches r0. From r0, ε reaches r1, and from r1, ε reaches r2. Keep following until nothing new appears: {r0, r1, r2, r3}. The a arrow is not used, because a closure follows only ε arrows.",
          wrong: {
            1: "Do not stop after one ε-move. From r0 the ε arrows continue to r1 and then r2.",
            2: "That ignores the new ε arrow out of r3.",
            3: "The state itself always belongs to its own closure.",
          },
        },
      }),
    S("c06-exam", "exam", "Exam line: write ε-closure",
      st(code("e", "state | a | b | ε-closure", 500, 240)),
      [
        R("[[Your teacher's NFA table has an extra ε-closure column. Fill it for every state before building the DFA.]]"),
        R("Write each closure with the state itself first, then follow ε arrows until nothing new appears. Check each closure twice: a missing state spoils every later row."),
      ], { legacyStep: 19, source: `${L04} p. 14; NFA_to_DFA handout p. 1` }),
  ]);

// ===== c07 · Move, then close =====
C("c07", "Move, then close: running an NFA with ε",
  "To trace an ε-NFA: start with ε-closure(start), and for each symbol take the move, then the ε-closure; accept if the final set holds an accepting state.",
  [
    S("c07-why", "why", "Symbol arrows and free arrows together",
      auto("lec"),
      [
        R("This is the NFA from your teacher's Lecture 04. It has both symbol arrows and free ε arrows. `q3` and `q4`, the double rings, are accepting."),
        R("With both kinds of arrows, it is easy to lose a clone. We need a fixed routine for reading each symbol. It has two beats, and we will run `ab` with it."),
      ], { legacyStep: 22, source: `${L04} p. 13` }),
    S("c07-build1", "build", "Run ab: move, then close",
      auto("lec"),
      [
        R("Start: a clone in `q0`, and the ε arrow adds `q1`. The set is {q0, q1}.", [active("q0"), mark("q0->q1"), active("q0", "q1")]),
        R("Read a. Beat 1, follow only a arrows: `q0` loops, `q1` has none. The set is {q0}.", [unmark("q0->q1"), mark("q0->q0"), active("q0")]),
        R("Beat 2, add free moves: `q0` → `q1` again. The set is {q0, q1}.", [unmark("q0->q0"), mark("q0->q1"), active("q0", "q1")]),
        R("Read b. Beat 1: `q0` gives `q0`, `q2`; `q1` gives `q2`, `q4`. The set is {q0, q2, q4}.", [unmark("q0->q1"), mark("q0->q0", "q0->q2", "q1->q2", "q1->q4"), active("q0", "q2", "q4")]),
        R("Beat 2: `q0` → `q1` adds `q1`. Final set {q0, q1, q2, q4}. It holds `q4`, so `ab` is accepted.", [unmark("q0->q0", "q0->q2", "q1->q2", "q1->q4"), mark("q0->q1"), active("q0", "q1", "q2", "q4")], "Pehle move, phir closure. Har symbol pe."),
      ], { legacyStep: 22, source: `${L04} pp. 13–15` }),
    S("c07-build2", "build", "Write it in two columns",
      tab("lecrun", { hidden: [...cells("lecrun", "a"), ...cells("lecrun", "b"), "a", "b"] }),
      [
        R("On paper the two beats get two columns. The start row has no move, only the closure of `q0`.", [mark("start:then close")]),
        R("Row a: the move gives {q0}; closing gives {q0, q1}.", [unmark("start:then close"), appear(...rowIds("lecrun", "a"))]),
        R("Row b: the move gives {q0, q2, q4}; closing adds `q1`. The last set contains `q4`, an accepting state, so the answer is accept.", [appear(...rowIds("lecrun", "b")), mark("b:then close")]),
      ], { legacyStep: 22, source: `${L04} p. 15; notes 02 recipe D` }),
    S("c07-name", "name", "Name it: move(T, a)",
      tab("lecrun"),
      [
        R("Beat 1 has a name. **move(T, a)** is every state reached from the set T by one a arrow, and nothing else. No ε arrows are used.", [mark("b:move")]),
        R("Beat 2 is the ε-closure of that set. So each step is ε-closure(move(T, a)): first move, then close.", [unmark("b:move"), mark("b:then close")]),
        R("The very first set is ε-closure of the start state, never the start state alone."),
      ], { legacyStep: 22, source: `${L04} p. 12` }),
    S("c07-watch", "watchout", "Watch out: close again after every move",
      st(code("bad", "b: {q0, q2, q4}  ← stopped after move", 500, 190, { tone: "trap" }), code("good", "b: {q0, q1, q2, q4}  ← closed again", 500, 310, { tone: "reason", hidden: true }),
        label("w2", "and move uses symbol arrows only", 500, 420, { tone: "trap", hidden: true })),
      [
        R("Slip 1: !!forgetting to close after the move!!. Here that loses `q1`, and later rows go wrong.", [mark("bad")]),
        R("The move set is only half a step. Always close it.", [unmark("bad"), appear("good")]),
        R("Slip 2: mixing the beats, by following ε arrows during the move and calling that the move. Keep the move pure: one symbol arrow only. Then close.", [appear("w2")]),
      ], { legacyStep: 23, source: `${L04} p. 15 ("close every move under ε again")` }),
    S("c07-check", "check", "Check: is a accepted?",
      auto("lec"),
      [R("Use the routine on the one-symbol string `a`.")],
      {
        legacyStep: 22,
        check: {
          prompt: "Does this NFA accept the string a?",
          options: ["No: the final set {q0, q1} has no accepting state", "Yes: q0 loops on a", "Yes: q4 is reachable for free", "No: q1 has no a arrow, so the string dies"],
          answer: 0,
          why: "The start set is {q0, q1}. Reading a, the move gives {q0}, because only q0 has an a arrow. Closing adds q1, giving {q0, q1}. Neither q0 nor q1 is accepting, so a is rejected. One clone without an arrow does not decide anything.",
          wrong: {
            1: "Looping only keeps a clone alive. The final set must contain q3 or q4.",
            2: "q4 is free only from q3. From {q0, q1}, no ε arrow reaches q4.",
            3: "One clone vanishing does not end the run. The clone in q0 survives, and the answer comes from the final set.",
          },
        },
      }),
    S("c07-exam", "exam", "Exam line: the NFA trace table",
      st(code("e", "read | move | ε-closure", 500, 240)),
      [
        R("[[NFA trace questions: a table read | move | ε-closure, starting from ε-closure(start), and accept if the last set contains an accepting state.]]"),
        R("This same rhythm, move then close, is the whole engine of the conversion to a DFA in two concepts' time."),
      ], { legacyStep: 23, source: "notes 02 recipe D" }),
  ]);

// ===== c08 · Same power, and Thompson's construction =====
const thStage = (ref, hidden = []) => auto(ref, hidden.length ? { hidden } : {});
C("c08", "Same power, and Thompson's construction",
  "Thompson's construction: base fragments i –a→ f, union and star each add 2 states with ε arrows, and concatenation merges the end of one fragment with the start of the next.",
  [
    S("c08-why", "why", "Three ways to describe the same strings",
      st(box("rx", "regex", 180, 260, { w: 160 }), box("nf", "NFA", 500, 260, { w: 160 }), box("df", "DFA", 820, 260, { w: 160 }),
        label("l1", "write it", 180, 340, { tone: "muted" }), label("l2", "build it", 500, 340, { tone: "muted" }), label("l3", "run it", 820, 340, { tone: "muted" })),
      [
        R("You now know three ways to describe a set of strings: a regex, an NFA and a DFA."),
        R("A central result says they are ==exactly as powerful as each other==. Any language one of them describes, the other two can describe too. An NFA's choices make it easier to draw, not more powerful.", [arrow("rx", "nf"), arrow("nf", "df")]),
        R("Exams use this as a chain: write a regex, build an NFA from it, convert the NFA into a DFA, and run the DFA. This concept builds the first link."),
      ], { legacyStep: 24, source: `${NB} §1.10` }),
    S("c08-picture", "picture", "Picture LEGO bricks",
      st(box("b1", "piece", 330, 260, { w: 160 }), box("b2", "piece", 670, 260, { w: 160 }),
        label("s1", "one way in, one way out", 500, 370, { tone: "reason" })),
      [
        R("Picture LEGO bricks. Every brick has exactly one stud on top and one hole underneath, so any two bricks snap together.", [arrow("b1", "b2", "snap")]),
        R("We will build a machine for `(a|b)*abb` the same way: a tiny piece for each symbol, then glue pieces together, one operator at a time."),
        R("Every piece has exactly one start state and one end state. Gluing never changes the inside of a piece."),
      ], { legacyStep: 26, source: `${L04} p. 4` }),
    S("c08-build1", "build", "The smallest piece: one symbol",
      thStage("tha"),
      [
        R("For the symbol a: a start state, an end state, and one arrow labelled a between them. It accepts exactly the string `a`."),
        R("States are numbered in the order we create them, so this piece has states 0 and 1. The piece for b is the same shape with states 2 and 3.", [mark("0->1")]),
        R("A piece for ε would use an ε arrow instead. These are the base cases; everything else is glue."),
      ], { legacyStep: 26, source: `${L04} p. 5` }),
    S("c08-build2", "build", "Glue for a|b: wrap both pieces",
      thStage("thunion", ["4", "5", "4->0", "4->2", "1->5", "3->5"]),
      [
        R("Here are the pieces for a (0, 1) and b (2, 3). For `a|b` a clone must be able to take either one."),
        R("Add a new start state 4 with free ε arrows into both pieces.", [appear("4", "4->0", "4->2")]),
        R("Add a new end state 5 that both pieces reach by ε arrows. ++The old pieces are not changed, only wrapped.++ Union adds 2 states.", [appear("5", "1->5", "3->5")]),
      ], { legacyStep: 27, source: `${L04} p. 6` }),
    S("c08-build3", "build", "Glue for (a|b)*: skip and repeat",
      thStage("thstar", ["6", "7", "6->4", "5->7", "5->4", "6->7"]),
      [
        R("Star means zero or more times. Add a new start 6 and a new end 7. `6` → `4` enters the piece, and `5` → `7` leaves it.", [appear("6", "7", "6->4", "5->7")]),
        R("`5` → `4` is the repeat arrow: after one a or b, go round again.", [appear("5->4"), mark("5->4")]),
        R("`6` → `7` is the skip arrow: zero times, so ε is accepted. Star adds 2 states, with four ε arrows in all.", [unmark("5->4"), appear("6->7"), mark("6->7")], "Star = skip bhi, repeat bhi."),
      ], { legacyStep: 29, source: `${L04} p. 8` }),
    S("c08-build4", "build", "Glue in a row: append abb",
      thStage("thfull", ["8", "9", "10", "7->8", "8->9", "9->10"]),
      [
        R("Now concatenate a, b, b. For pieces in a row, the end of one piece becomes the start of the next: the two states merge into one."),
        R("So 7 itself becomes the start of the a piece: `7` → `8` on a. Then `8` → `9` on b and `9` → `10` on b. No ε arrows are needed.", [appear("8", "7->8"), appear("9", "8->9"), appear("10", "9->10")]),
        R("State 7 is no longer an end; only 10 accepts. The finished machine has 11 states, 0 to 10, with start 6.", [mark("10")]),
      ], { legacyStep: 31, source: `${L04} pp. 7, 9–10` }),
    S("c08-name", "name", "Name it: equivalent, Thompson's construction, fragment",
      thStage("thfull"),
      [
        R("Two machines, or a machine and a regex, that describe the same language are **equivalent**. Regex, NFA and DFA can always be made equivalent to each other."),
        R("This piece-by-piece method is **Thompson's construction**. Each piece is a **fragment**, with one start and one end state.", [mark("6", "10")]),
        R("Her four slides: base cases, union, concatenation (merge), and star (skip and repeat)."),
      ], { legacyStep: 30, source: `${L04} pp. 4–10` }),
    S("c08-watch", "watchout", "Watch out: merge, and do not forget the skip",
      st(code("cat-bad", "ab: 0 –a→ 1 –ε→ 2 –b→ 3", 500, 160, { tone: "trap" }), code("cat-good", "ab: 0 –a→ 1 –b→ 2", 500, 250, { tone: "reason", hidden: true }),
        code("star-bad", "a*: no 6 → 7 arrow", 500, 380, { tone: "trap", hidden: true }), label("star-why", "then ε is not accepted, but a* must accept it", 500, 450, { tone: "reason", hidden: true })),
      [
        R("Slip 1: !!adding an ε arrow and new states for concatenation!!. In your teacher's version the end of `a` and the start of `b` are one state.", [mark("cat-bad")]),
        R("Correct: `0 –a→ 1 –b→ 2`. Concatenation adds no states.", [unmark("cat-bad"), appear("cat-good")]),
        R("Slip 2: drawing star without the skip arrow. Then zero repetitions are impossible. Star needs both the skip and the repeat arrow.", [appear("star-bad", "star-why")]),
      ], { legacyStep: 28, source: `${L04} pp. 7–8` }),
    S("c08-check", "check", "Check: count the states",
      st(code("rx", "(a|b)*a", 500, 240)),
      [R("Build `(a|b)*a` in your head with the same steps, numbering states in order.")],
      {
        legacyStep: 31,
        check: {
          prompt: "How many states does Thompson's construction give for (a|b)*a?",
          options: ["9", "8", "10", "11"],
          answer: 0,
          why: "The pieces for a and b give 4 states. Union adds 2 (now 6), and star adds 2 more (now 8). Appending a merges its start with state 7, so it adds only its end state: 9 states, numbered 0 to 8.",
          wrong: {
            1: "That forgets the end state of the final a piece. Merging removes one state, not two.",
            2: "That treats concatenation as adding two states. Its start merges with state 7.",
            3: "11 is the count for (a|b)*abb, which appends three symbols, not one.",
          },
        },
      }),
    S("c08-exam", "exam", "Exam line: draw the Thompson NFA",
      st(code("e1", "(a|b)*abb → 11 states, 0 to 10", 500, 220), code("e2", "start 6 · accept 10", 500, 310)),
      [
        R("[[Thompson questions: bracket the regex, build the fragments inside out, number the states in creation order, and mark one start and one accepting state.]]"),
        R("Lecture 04's answer for `(a|b)*abb` has 11 states, start 6 and accepting 10. Use the same numbering so the examiner can follow."),
      ], { legacyStep: 32, source: `${L04} pp. 9–10` }),
  ]);

// ===== c09 · Subset construction =====
const dfaHidden = ["01:a", "01:b", ...rowIds("lecdfa", "0124"), ...rowIds("lecdfa", "0134")];
C("c09", "Subset construction, row by row",
  "Subset construction: DFA start = ε-closure(start); each entry is ε-closure(move(T, a)); every new set gets a row; + on each set holding an NFA accepting state.",
  [
    S("c09-why", "why", "An NFA is easy to build, awkward to run",
      auto("lec"),
      [
        R("An NFA is easy to build, but running it means carrying a whole set of states around. A real lexer wants one state at a time, like a DFA."),
        R("So we want a DFA that accepts exactly the same strings as this NFA. The trick: ==one DFA state for each set of NFA states== we can be in, like the teal set {q0, q1} at the start.", [active("q0", "q1")]),
      ], { legacyStep: 33, source: `${L04} p. 12` }),
    S("c09-picture", "picture", "Picture a group photo",
      st(box("p1", "photo: {q0, q1}", 330, 230, { w: 240 }), box("p2", "photo: {q0, q1, q2, q4}", 670, 230, { w: 300, hidden: true }),
        label("pl", "each different photo = one new DFA state", 500, 360, { tone: "reason", hidden: true })),
      [
        R("Picture taking a group photo of all the clones after every symbol. The photo shows the whole current set."),
        R("A new symbol gives a new photo. Some photos repeat ones you already have; some are new.", [appear("p2"), arrow("p1", "p2", "b")]),
        R("Each different photo becomes one state of the DFA. When no new photo appears, the DFA is finished.", [appear("pl")]),
      ], { legacyStep: 33, source: "Analogy chosen in walk-plan.md §4" }),
    S("c09-build1", "build", "Step 1: the ε-closure column",
      tab("lecnfa", { hidden: col("lecnfa", "ε-closure") }),
      [
        R("Your teacher first writes the NFA as a table: one row per state, one column per symbol, and an extra ε-closure column."),
        R("`q0` has an ε arrow to `q1`, so its closure is {q0, q1}. `q1` and `q2` have no ε arrows: just themselves.", [appear("q0:ε-closure"), appear("q1:ε-closure", "q2:ε-closure")]),
        R("`q3` has an ε arrow to `q4`, so {q3, q4}. `q4` has none: {q4}.", [appear("q3:ε-closure"), appear("q4:ε-closure"), mark("q3:ε-closure")]),
        R("Why this column? ++To close a whole set, join its members' closure entries.++ To find a move, join the entries in those rows' symbol column.", [unmark("q3:ε-closure")]),
      ], { legacyStep: 34, source: `${L04} p. 14` }),
    S("c09-build2", "build", "Step 2: fill the DFA table row by row",
      tab("lecdfa", { hidden: dfaHidden, reason: "start = ε-closure(q0) = {q0, q1} → 01" }),
      [
        R("The DFA starts at ε-closure(q0) = {q0, q1}. She names a set by its digits: `01`.", [mark("01")]),
        R("01 on a: rows q0, q1 give move {q0}, close {q0, q1}: 01 again. On b: close {q0, q1, q2, q4}, ==new==: row `0124`.", [unmark("01"), set("reason", "01 –b→ move {q0, q2, q4} → close {q0, q1, q2, q4}"), appear("01:a"), appear("01:b"), appear("0124")]),
        R("0124 on a: move {q0, q3}, close {q0, q1, q3, q4}: new, row `0134`. On b: 0124 again.", [set("reason", "0124 –a→ move {q0, q3} → close {q0, q1, q3, q4}"), appear("0124:a", "0124:b"), appear("0134")]),
        R("0134 gives 0134 on a and 0124 on b. ++No new set appeared, so we stop.++", [set("reason", "0134 –a→ move {q0, q3} → close {q0, q1, q3, q4}"), appear("0134:a", "0134:b")]),
        R("Mark → on the start row, and + on every row whose set holds `q3` or `q4`.", [set("01", "→ 01"), set("0124", "+ 0124"), set("0134", "+ 0134"), set("reason", "+ = the set contains an NFA accepting state")]),
      ], { legacyStep: 36, source: `${L04} pp. 13–15` }),
    S("c09-build3", "build", "Step 3: draw the DFA in the same order",
      auto("lecdfa", { hidden: ["0124", "0134", "01->01", "01->0124", "0124->0134", "0124->0124", "0134->0134", "0134->0124"] }),
      [
        R("Draw the states in the order their rows appeared. Start `01` loops on a.", [appear("01->01")]),
        R("`01` on b goes to the new state `0124`, which is accepting. It loops on b.", [appear("0124", "01->0124"), appear("0124->0124")]),
        R("`0124` on a goes to the new state `0134`, which loops on a and goes back to `0124` on b. Every state has one arrow per symbol: a real DFA.", [appear("0134", "0124->0134"), appear("0134->0134", "0134->0124")]),
      ], { legacyStep: 40, source: `${L04} p. 16` }),
    S("c09-build4", "build", "Step 4: the language and the regex",
      auto("lecdfa"),
      [
        R("Give each state a meaning. `01` means no b seen yet: only a's loop there.", [mark("01")]),
        R("Both accepting states mean at least one b has been seen; once a b arrives, the machine never returns to `01`.", [unmark("01"), mark("0124", "0134")]),
        R("So L = all strings over {a, b} with at least one b. Regex: `(a|b)*b(a|b)*`. ε is not in L, since `01` is a single ring.", [], "Ek baar b aaya, toh accept."),
      ], { legacyStep: 40, source: `${L04} p. 16; NFA_to_DFA handout p. 3` }),
    S("c09-name", "name", "Name it: subset construction",
      tab("lecdfa", { reason: "each DFA state = a set of NFA states" }),
      [
        R("This method is the **subset construction**. Her four steps: the ε-closure of each state; move; start = ε-closure of the NFA start; then build rows and repeat until nothing new appears."),
        R("Each entry is ε-closure(move(T, a)). A DFA state is accepting if its set contains at least one NFA accepting state.", [set("01", "→ 01"), set("0124", "+ 0124"), set("0134", "+ 0134")]),
        R("If a move is empty, write ∅: a dead state that loops on every symbol. An NFA with n states can give up to 2ⁿ sets, but usually far fewer."),
      ], { legacyStep: 33, source: `${L04} p. 12; NFA_to_DFA handout p. 2 (∅)` }),
    S("c09-try", "try", "Try it: run the new DFA",
      auto("lecdfa"),
      [R("Run strings on the converted DFA. It accepts a string exactly when it contains at least one b.")],
      { legacyStep: 40, widget: { kind: "dfa", ref: "lecdfa", start: "aab" } }),
    S("c09-check", "check", "Check: which rows get a +",
      tab("lecdfa"),
      [R("The NFA's accepting states are `q3` and `q4`. Look at each DFA set.")],
      {
        legacyStep: 39,
        check: {
          prompt: "Which DFA states are accepting?",
          options: ["0124 and 0134", "only 0134", "only the last row found", "01, because it is the start"],
          answer: 0,
          why: "A DFA state is accepting when its set contains any NFA accepting state. 0124 = {q0, q1, q2, q4} contains q4, and 0134 = {q0, q1, q3, q4} contains q3 and q4. 01 = {q0, q1} contains neither, so it is not accepting.",
          wrong: {
            1: "0124 holds q4, an NFA accepting state, so it is accepting too.",
            2: "The order rows were found does not matter. Check every set for q3 or q4.",
            3: "Being the start says nothing about accepting. {q0, q1} holds no accepting state.",
          },
        },
      }),
    S("c09-exam", "exam", "Exam line: the conversion layout",
      st(code("e1", "NFA table + ε-closure column", 500, 170), code("e2", "DFA table: States | a | b, → and +", 500, 260), code("e3", "diagram · L in words · regex", 500, 350)),
      [
        R("[[NFA to DFA: the NFA table with ε-closure, then the DFA table named by digits with → and +, then the diagram, L and the regex.]]"),
        R("This is exactly the layout of Contest 1 Q2, worth 6 marks. You will do it again twice before the end of this block."),
      ], { legacyStep: 41, source: `${L04} pp. 12–16; ${CONTEST}` }),
  ]);

// ===== c10 · Minimization =====
const MX = (k) => 300 + 85 * k;
const groupRow = (tag, y, n) => Array.from({ length: n }, (_, k) => slot(`${tag}-${k}`, "", MX(k), y, { w: 70 }));
const minStage = () => st(
  label("hdr", "groups", 300, 60, { tone: "muted" }),
  label("g1", "group 1", 130, 140), groupRow("g1", 140, 4),
  label("g2", "group 2", 130, 240), groupRow("g2", 240, 4),
  label("g3", "group 3", 130, 340, H), groupRow("g3", 340, 4),
  label("g4", "group 4", 130, 440, H), groupRow("g4", 440, 4),
  ["A", "B", "C", "D", "E"].map((s, k) => chip("m" + s, s, 300 + 85 * k, 540, { w: 70 })),
  ["A", "B", "C", "D"].map((s, k) => text("p" + s, "", 760, 160 + 80 * k, { w: 300 })),
);
C("c10", "Minimization: merge twin states",
  "Minimize by partition: split accepting from non-accepting, split any group whose states go to different groups on some symbol, repeat until stable, then merge each group.",
  [
    S("c10-why", "why", "Five states doing a four-state job",
      tab("abbsub", { reason: "A = {0,2,4,6,7} · only E holds 10, the NFA end" }),
      [
        R("Run Thompson's construction on `(a|b)*abb`, then the subset construction, and you get this 5-state DFA. Lecture 04 sets it as an exercise."),
        R("But the abb machine from earlier did the same job with only 4 states. So ==two of these states must be doing the same job==. Which ones, and how can we be sure?", [mark("→ A", "C")]),
      ], { legacyStep: 42, source: `${L04} p. 17 (exercise); notes 02 example 5` }),
    S("c10-picture", "picture", "Picture two clerks who always agree",
      st(box("k1", "clerk 1", 330, 230, { w: 170 }), box("k2", "clerk 2", 670, 230, { w: 170 }), box("desk", "same desk", 500, 400, { w: 190 })),
      [
        R("Picture two clerks in an office. Whatever request you bring, both always send you to the same desk.", [arrow("k1", "desk"), arrow("k2", "desk")]),
        R("From outside you cannot tell them apart. The office could keep just one clerk and nobody would notice."),
        R("States work the same way. If two states give the same answer for every possible rest of the input, ++they can be merged++."),
      ], { legacyStep: 42, source: `${NB} §1.13 (clerks analogy)` }),
    S("c10-build1", "build", "Pass 0: accepting versus not",
      minStage(),
      [
        R("Start with the one split we are sure of. An accepting state and a non-accepting state can never be merged: if the input ended right there, one says yes and the other no."),
        R("So group 1 holds the accepting state `E`, and group 2 holds `A`, `B`, `C` and `D`.", [fly("mE", "g1-0"), fly("mA", "g2-0"), fly("mB", "g2-1"), fly("mC", "g2-2"), fly("mD", "g2-3")]),
        R("Now test group 2. For each state, ask: on a, and on b, which ++group++ do I land in?"),
      ], { legacyStep: 42, source: `${L04} p. 19 (step 1)` }),
    S("c10-build2", "build", "Pass 1: D splits off",
      st(...minStage().items.map((e) => (e.id.startsWith("m") ? { ...e, x: { mE: MX(0), mA: MX(0), mB: MX(1), mC: MX(2), mD: MX(3) }[e.id], y: e.id === "mE" ? 140 : 240 } : e.id.startsWith("g1-0") || /^g2-[0-3]$/.test(e.id) ? { ...e, hidden: true } : e))),
      [
        R("`A` on a goes to `B`, on b to `C`: both in group 2. `B` goes to `B` and `D`: group 2, group 2. `C` goes to `B` and `C`: group 2, group 2.", [set("pA", "A: a→g2  b→g2"), set("pB", "B: a→g2  b→g2"), set("pC", "C: a→g2  b→g2")]),
        R("`D` on b goes to `E`, which is in group 1. ==D behaves differently==, so it splits off into its own group.", [set("pD", "D: a→g2  b→g1"), tone(["pD"], "trap"), appear("g3"), fly("mD", "g3-0")]),
        R("Groups now: {E}, {A, B, C}, {D}. A split can break other groups, so we test again."),
      ], { legacyStep: 43, source: `${L04} p. 19 (step 2)` }),
    S("c10-build3", "build", "Pass 2 splits B; pass 3 changes nothing",
      st(...minStage().items.map((e) => {
        const pos = { mE: [MX(0), 140], mA: [MX(0), 240], mB: [MX(1), 240], mC: [MX(2), 240], mD: [MX(0), 340] }[e.id];
        if (pos) return { ...e, x: pos[0], y: pos[1] };
        if (["g1-0", "g2-0", "g2-1", "g2-2", "g3-0"].includes(e.id)) return { ...e, hidden: true };
        if (e.id === "g3") return { ...e, hidden: false };
        return e;
      })),
      [
        R("Test {A, B, C}. `A` lands in {A, B, C} on both symbols, and so does `C`. But `B` on b goes to `D`, now in group 3.", [set("pA", "A: a→g2  b→g2"), set("pB", "B: a→g2  b→g3"), set("pC", "C: a→g2  b→g2"), tone(["pB"], "trap")]),
        R("So `B` splits off too. Groups: {E}, {A, C}, {D}, {B}.", [appear("g4"), fly("mB", "g4-0")]),
        R("Pass 3: `A` and `C` both go to `B` on a, and stay in {A, C} on b. Nothing splits, so we stop. A and C are twins.", [set("pA", "A: a→B  b→AC"), set("pB", ""), set("pC", "C: a→B  b→AC"), tone(["pB"], "ink"), tone(["pA", "pC"], "reason")], "Group dekho, state nahi."),
      ], { legacyStep: 44, source: `${L04} p. 19 (steps 2–3); notes 02 example 6` }),
    S("c10-build4", "build", "Read off the smaller machine",
      auto("abbmin"),
      [
        R("Each group becomes one state. The group holding the old start `A` is the start, `AC`. The group holding `E` is accepting.", [mark("AC", "E")]),
        R("Copy each arrow from any member: `AC` goes to `B` on a and stays on b, and so on.", [unmark("AC", "E"), mark("AC->B", "AC->AC")]),
        R("Compare with the abb machine from earlier: `AC`, `B`, `D`, `E` play the parts of `q0`, `q1`, `q2`, `q3`. ++The procedure found the same 4-state machine.++", [unmark("AC->B", "AC->AC")]),
      ], { legacyStep: 45, source: `${NB} §1.13` }),
    S("c10-name", "name", "Name it: minimization, equivalent states",
      auto("abbmin"),
      [
        R("Making the smallest DFA for the same language is **minimization**. Your teacher's method splits groups, also called partitioning."),
        R("Two states that give the same answer for every rest of the input are **equivalent states**. `A` and `C` were equivalent, so they merged into `AC`.", [mark("AC")]),
        R("Before you start, remove states the start can never reach, and add the dead state if arrows are missing."),
      ], { legacyStep: 42, source: `${L04} p. 19` }),
    S("c10-watch", "watchout", "Watch out: compare groups, not states",
      st(code("bad", "A → C, B → D: different, so split?", 500, 190, { tone: "trap" }),
        code("good", "C and D in the same group: no split", 500, 310, { tone: "reason", hidden: true }),
        code("bad2", "merge an accepting state with a non-accepting one", 500, 440, { tone: "trap", hidden: true })),
      [
        R("Slip 1: !!splitting because two states go to different states!!. What matters is whether those targets are in the same group.", [mark("bad")]),
        R("In pass 1, `A` on b goes to `C` and `B` on b goes to `D`. Different states, but both were in group 2, so `A` and `B` stayed together.", [unmark("bad"), appear("good")]),
        R("Slip 2: merging across the first split. Accepting and non-accepting states are never equivalent.", [appear("bad2")]),
      ], { legacyStep: 43, source: "block 02 blueprint, misconception table" }),
    S("c10-check", "check", "Check: the first split",
      tab("abbsub"),
      [R("Start from {E} and {A, B, C, D}, and test each state in the big group.")],
      {
        legacyStep: 43,
        check: {
          prompt: "In the first pass, which state splits off from {A, B, C, D}?",
          options: ["D", "B", "C", "A"],
          answer: 0,
          why: "On a, every state goes to B, which is in {A, B, C, D}. On b, A goes to C, B to D and C to C, all inside the big group. Only D goes to E on b, which is in the other group. So D splits off; B splits only in the next pass.",
          wrong: {
            1: "B on b goes to D, and D is still in the big group during the first pass. B splits in pass 2.",
            2: "C goes to B and C, both inside the big group.",
            3: "A goes to B and C, both inside the big group.",
          },
        },
      }),
    S("c10-exam", "exam", "Exam line: minimization passes",
      st(code("e1", "pass | groups | targets by group | split", 500, 220), code("e2", "start group · accepting groups", 500, 310)),
      [
        R("[[Minimization questions: show every pass as groups with each state's targets by group, stop when a pass splits nothing, then draw the merged DFA.]]"),
        R("Mark the start group and the accepting groups in the final drawing. Lecture 04 pp. 20–21 have two more examples to practise on."),
      ], { legacyStep: 46, source: `${L04} pp. 19–21` }),
  ]);

// ===== c11 · Scanner =====
const SRC = "count>=10";
const SX = (i) => 260 + 60 * i;
C("c11", "From a DFA to a hand-written scanner",
  "A scanner joins the token DFAs at one START state, takes the longest match, and retracts the extra character it read; each state becomes a case in the code.",
  [
    S("c11-why", "why", "One machine for every kind of token",
      st(code("src", SRC, 500, 180), label("q", "where does each token end?", 500, 260, { tone: "look" }),
        label("k", "names · numbers · > GT · >= GE", 500, 340, { tone: "muted", hidden: true })),
      [
        R("A real program mixes names, numbers and symbols. A lexer must cut `count>=10` into its tokens, deciding where each one ends."),
        R("Your teacher joins the small machines, one for names, one for numbers, one for `>` (token GT) and `>=` (token GE), into one machine with a shared START state.", [appear("k")]),
        R("Two questions remain: how long should each token be, and what happens to the character that showed a token was over?"),
      ], { legacyStep: 47, source: `${L04} p. 23` }),
    S("c11-build1", "build", "Run count>=10",
      st(Array.from(SRC).map((c, i) => char("s" + i, c, SX(i), 150)),
        label("state", "state: START", 500, 260, { w: 260, tone: "reason" }),
        chip("t1", "ID(count)", 260, 400, H), chip("t2", "GE", 470, 400, H), chip("t3", "NUM(10)", 650, 400, H),
        label("rt", "> is given back", 500, 500, { tone: "trap", hidden: true })),
      [
        R("A letter sends START to the name state. Letters and digits keep it there: c, o, u, n, t.", [set("state", "state: IN_ID"), trace("s0", "s1", "s2", "s3", "s4")]),
        R("Then `>`: not a letter or digit, so the name is over. Emit ID(count). The `>` was only peeked at, so it is ==given back==.", [trace("s5"), appear("t1", "rt"), set("state", "state: START")]),
        R("From START, `>` goes to a waiting state. The next `=` completes `>=`: emit GE. Taking the longest token beats stopping at `>`.", [hide("rt"), set("state", "state: SEEN_GT"), trace("s5", "s6"), appear("t2"), set("state", "state: START")]),
        R("Digits 1, 0 build a number. At the end of input, emit NUM(10). Tokens: ID GE NUM.", [set("state", "state: IN_NUM"), trace("s7", "s8"), appear("t3")], "Sabse lamba token lo, extra character wapas do."),
      ], { legacyStep: 48, source: `${L04} pp. 24–25; notes 02 example 9 (new example)` }),
    S("c11-name", "name", "Name it: scanner, maximal munch, retract",
      st(code("c1", "case IN_ID:", 330, 160), code("c2", "  letter or digit → consume", 520, 230), code("c3", "  else → emit(ID); no consume", 540, 300)),
      [
        R("A hand-written lexer built from one combined machine is a **scanner**. In code, each state becomes a `case`, and each accepting branch ends with emit."),
        R("Taking the longest possible token is **maximal munch**: `int8` is one name, and `>=` is one token, not `>` then `=`.", [mark("c2")]),
        R("Giving back the one character read past the token's end is called **retract**. In the code it simply means: do not consume.", [unmark("c2"), mark("c3")]),
      ], { legacyStep: 49, source: `${L04} pp. 23, 25` }),
    S("c11-check", "check", "Check: a different ending",
      st(code("src", "count>1", 500, 220)),
      [R("Run the same scanner on `count>1`, one character at a time.")],
      {
        legacyStep: 48,
        check: {
          prompt: "Which tokens does the scanner emit for count>1?",
          options: ["ID GT NUM", "ID GE NUM", "ID GT GT NUM", "ID NUM"],
          answer: 0,
          why: "count is a name, emitted as ID when the > shows up, and the > is given back. From START, > goes to the waiting state. The next character is 1, not =, so the scanner emits GT and gives the 1 back. Then 1 becomes NUM at the end.",
          wrong: {
            1: "GE needs = right after >. Here the next character is 1.",
            2: "The > is emitted once. Retracting gives back the next character; it does not repeat a token.",
            3: "The > is a token of its own. The waiting state emits GT before the number starts.",
          },
        },
      }),
    S("c11-exam", "exam", "Exam line: scanner questions",
      st(code("e1", "START → ID · NUM · GT → GE", 500, 220), code("e2", "maximal munch + retract", 500, 310)),
      [
        R("[[Scanner questions: draw one START with a branch per token kind, show the waiting state for >=, and list the tokens with each retract marked.]]"),
        R("If asked for code, write one case per state and say that retract means the character is not consumed."),
      ], { legacyStep: 50, source: `${L04} pp. 23–25` }),
  ]);

// ===== c12 · A second conversion, with blanks =====
C("c12", "A second conversion, with blanks",
  "Practise the full NFA → DFA answer on a fresh machine: closures, rows, drawing, L and regex, working each cell before checking it.",
  [
    S("c12-why", "why", "A fresh machine to convert",
      auto("abnfa"),
      [
        R("Time to do the whole conversion again, on a machine you have not seen. ++Try each step on paper before you press Continue.++ That is how it will feel in the exam."),
        R("This NFA reads a and b. `q0` has two a arrows, and there is one ε arrow, from `q1` to `q2`. The accepting state is `q3`.", [mark("q1->q2", "q3")]),
      ], { legacyStep: 51, source: "notes 02 practice Q2 (new example, Contest 1 Q2 style)" }),
    S("c12-build1", "build", "Closures first",
      tab("abnfa", { hidden: col("abnfa", "ε-closure") }),
      [
        R("Work out the ε-closure column yourself first. Then continue."),
        R("`q0` has no ε arrow: {q0}. `q1` → `q2` by ε: {q1, q2}.", [appear("q0:ε-closure"), appear("q1:ε-closure"), mark("q1:ε-closure")]),
        R("`q2` and `q3` have no ε arrows: each is just itself. The DFA start is ε-closure(q0) = {q0}, named `0`.", [unmark("q1:ε-closure"), appear("q2:ε-closure", "q3:ε-closure")]),
      ], { legacyStep: 51, source: "notes 02 practice Q2" }),
    S("c12-build2", "build", "The rows, one at a time",
      tab("abdfa", { hidden: ["0:a", "0:b", ...rowIds("abdfa", "012"), ...rowIds("abdfa", "03")], reason: "try each cell on paper first" }),
      [
        R("Row 0 on a: move {q0, q1}, close {q0, q1, q2}: new, named `012`. On b: move {q0}, so 0 again.", [set("reason", "0 –a→ move {q0, q1} → close {q0, q1, q2}"), appear("0:a", "0:b"), appear("012")]),
        R("Row 012 on a: move {q0, q1} again, so 012. On b: `q0` gives `q0` and `q2` gives `q3`. Move {q0, q3}, close {q0, q3}: new, named `03`.", [set("reason", "012 –b→ move {q0, q3} → close {q0, q3}"), appear("012:a", "012:b"), appear("03")]),
        R("Row 03: a gives 012, b gives 0. Nothing new: stop. Only `03` holds `q3`, so only it gets +.", [set("reason", "+ only on 03, the set holding q3"), appear("03:a", "03:b"), set("0", "→ 0"), set("03", "+ 03")]),
      ], { legacyStep: 52, source: "notes 02 practice Q2" }),
    S("c12-build3", "build", "Draw it and give each state a meaning",
      auto("abdfa"),
      [
        R("Here is the DFA from the table. Give each state a meaning before writing L.", [mark("0", "012", "03")]),
        R("Every a lands in `012`: the last symbol was a. From `012`, b goes to `03`: the last two symbols were ab.", [unmark("0", "03"), mark("012->03")]),
        R("`0` means no useful progress. Only `03` is accepting. Now write L and the regex yourself, then check.", [unmark("012", "012->03"), mark("03")], "Pehle khud likho, phir milao."),
      ], { legacyStep: 53, source: "notes 02 practice Q2" }),
    S("c12-name", "name", "Name it: her four steps, in order",
      st(code("n1", "1. ε-closure(T): ε arrows only", 500, 140), code("n2", "2. move(T, a): one a arrow only", 500, 230),
        code("n3", "3. start = ε-closure(NFA start)", 500, 320), code("n4", "4. rows ε-closure(move(T, a)), repeat", 500, 410),
        label("n4b", "+ on every set holding an accepting state", 500, 470, { tone: "reason" })),
      [
        R("You have now used the subset construction twice. Here are her four steps from Lecture 04 p. 12, in her order."),
        R("Steps 1 and 2 are the two tools: close and move. Step 3 uses a closure once, to get the DFA start.", [mark("n3")]),
        R("Step 4 repeats for every new set and stops when a row brings nothing new. Then put + on every row that holds an accepting state, not only the last one.", [unmark("n3"), mark("n4")]),
      ], { legacyStep: 41, source: `${L04} p. 12` }),
    S("c12-check", "check", "Check: the language of the new DFA",
      auto("abdfa"),
      [R("Use the state meanings: `03` means the last two symbols were ab.")],
      {
        legacyStep: 53,
        check: {
          prompt: "Which regex describes this DFA's language?",
          options: ["(a|b)*ab", "(a|b)*ab(a|b)*", "a(a|b)*b", "(a|b)*ab*"],
          answer: 0,
          why: "Only 03 accepts, and 03 means the last two symbols read were a then b. So L is every string over {a, b} that ends in ab: (a|b)*ab. ε is not in L, because the start state 0 is a single ring.",
          wrong: {
            1: "That allows anything after ab, so it accepts aba. In the DFA, aba ends in 012, which is not accepting.",
            2: "That forces the string to start with a, but bab is accepted by the DFA.",
            3: "b* also allows zero b's, so it accepts a, but a ends in 012, not accepting.",
          },
        },
      }),
    S("c12-exam", "exam", "Exam line: the finished answer",
      st(code("e1", "→ 0 | 012 | 0", 500, 140), code("e2", "012 | 012 | 03", 500, 210), code("e3", "+ 03 | 012 | 0", 500, 280),
        code("e4", "L: strings over {a, b} ending in ab", 500, 380), code("e5", "regex: (a|b)*ab", 500, 450)),
      [
        R("[[A full answer: the NFA table with closures, the DFA table with → and +, the drawing, L in words, and the regex.]]"),
        R("Here: L is every string over {a, b} ending in ab, and the regex is `(a|b)*ab`. ε is not in L. Next: the real contest question."),
      ], { legacyStep: 54, source: "notes 02 practice Q2" }),
  ]);

// ===== c13 · Contest 1 Q2 =====
C("c13", "Contest 1 Q2, on your own",
  "Contest 1 Q2 (6 marks): ε-closures, DFA –+1234 –a→ +234 with a loop, L = all strings of a's including ε, regex a*.",
  [
    S("c13-why", "why", "The real question",
      auto("contest"),
      [
        R("This is Contest 1 Q2, worth 6 of 15 marks: construct an equivalent DFA for this NFA, describe its language L, and write the regular expression."),
        R("It reads only the symbol a. It has four ε arrows, including one from `q3` back up to `q2`, and its only accepting state is `q4`. ++Work each step on paper before you continue.++", [mark("q3->q2", "q4")]),
      ], { legacyStep: 51, source: CONTEST }),
    S("c13-build1", "build", "Step 1: the closures",
      tab("contestnfa", { hidden: col("contestnfa", "ε-closure") }),
      [
        R("Write the four closures yourself first."),
        R("`q1` reaches `q2` and `q3` by ε, and `q2` reaches `q4`. So ε-closure(q1) = {q1, q2, q3, q4}.", [appear("q1:ε-closure"), mark("q1:ε-closure")]),
        R("ε-closure(q2) = {q2, q4}. From `q3`, ε reaches `q2`, then `q4`: {q2, q3, q4}. And `q4` alone: {q4}.", [unmark("q1:ε-closure"), appear("q2:ε-closure"), appear("q3:ε-closure"), appear("q4:ε-closure")], "Har ε arrow ke aage tak jao."),
      ], { legacyStep: 51, source: CONTEST }),
    S("c13-build2", "build", "Step 2: the DFA rows",
      tab("contestdfa", { hidden: ["1234:a", ...rowIds("contestdfa", "234")], reason: "start = ε-closure(q1) = {q1, q2, q3, q4} → 1234" }),
      [
        R("The start is ε-closure(q1) = {q1, q2, q3, q4}, named `1234`. Is it accepting? Decide before you continue.", [mark("1234")]),
        R("It holds `q4`, so yes: ==the start state is accepting==. Mark it both – and +.", [unmark("1234"), set("1234", "– + 1234"), set("reason", "1234 holds q4, so it is accepting")]),
        R("1234 on a: `q2` gives `q3`, `q3` gives `q4`. Move {q3, q4}, close {q2, q3, q4}: new, named `234`.", [set("reason", "1234 –a→ move {q3, q4} → close {q2, q3, q4}"), appear("1234:a"), appear("234")]),
        R("234 on a: the same move, {q3, q4}, so 234 again. Nothing new: stop. 234 holds `q4`: +.", [set("reason", "234 –a→ move {q3, q4} → close {q2, q3, q4}"), appear("234:a"), set("234", "+ 234")]),
      ], { legacyStep: 52, source: CONTEST }),
    S("c13-build3", "build", "Step 3: draw the DFA",
      auto("contestdfa", { hidden: ["234", "1234->234", "234->234"] }),
      [
        R("The start `1234` has a double ring, because it is accepting."),
        R("`1234` on a goes to `234`, also accepting, which loops on a.", [appear("234", "1234->234"), appear("234->234")]),
        R("Every state has its one a arrow, so no dead state is needed. Both states accept and both go to `234` on a, so minimization could merge them into one looping state. The question asks only for an equivalent DFA, so two states are a full answer."),
      ], { legacyStep: 53, source: CONTEST }),
    S("c13-build4", "build", "Step 4: L and the regex",
      st(code("w0", "ε → accepted (start is +)", 500, 140), code("w1", "a → 234: accepted", 500, 220, H), code("w2", "aa, aaa, … → 234: accepted", 500, 300, H),
        code("L", "L = { ε, a, aa, aaa, … }", 500, 400, H), code("rx", "regex: a*", 500, 480, { hidden: true, tone: "reason" })),
      [
        R("Test the shortest strings. The empty string: the machine stays in `1234`, which is accepting, so ε is in L.", [mark("w0")]),
        R("One a: `234`, accepted. Any more a's loop on `234`: accepted.", [unmark("w0"), appear("w1", "w2")]),
        R("So L is every string of a's, ++including the empty string++. The regex is `a*`.", [appear("L", "rx")]),
      ], { legacyStep: 53, source: CONTEST }),
    S("c13-name", "name", "Name it: the three-part answer",
      st(code("p1", "(i) DFA: closure table, DFA table, drawing", 500, 170), code("p2", "(ii) L in words", 500, 270), code("p3", "(iii) regex", 500, 370)),
      [
        R("The question has three deliverables, so write three labelled parts. The mark split per part is not printed, so give each part its own heading."),
        R("Part (i) is the longest: the NFA table with the ε-closure column, the DFA table with – and +, and the drawing.", [mark("p1")]),
        R("Parts (ii) and (iii) are one line each, but they come only from a correct part (i).", [unmark("p1"), mark("p2", "p3")]),
      ], { legacyStep: 54, source: CONTEST }),
    S("c13-try", "try", "Try it: a* against a+",
      auto("contestdfa"),
      [R("Here is `a*`. Change it to `a+` and watch ε: it is the one string that tells them apart.")],
      { legacyStep: 53, widget: { kind: "regex", pattern: "a*", tests: ["ε", "a", "aa", "aaa"] } }),
    S("c13-check", "check", "Check: why a* and not a+",
      auto("contestdfa"),
      [R("Both regexes match a, aa and aaa. So what decides it?")],
      {
        legacyStep: 53,
        check: {
          prompt: "Why is the answer a* and not a+?",
          options: ["The start state is accepting, so ε is in L", "The DFA has a loop on 234", "The NFA has ε arrows", "a+ cannot match aaa"],
          answer: 0,
          why: "a+ means one or more a's, and a* means zero or more. They differ only on the empty string. The DFA's start state 1234 contains q4, so it is accepting, and the machine accepts ε without reading anything. So the regex must include ε: a*.",
          wrong: {
            1: "Both a* and a+ need a loop. The loop explains aa and aaa, not the empty string.",
            2: "Many NFAs have ε arrows and still reject ε. What matters is whether the DFA start state is accepting.",
            3: "a+ matches aaa. The two only differ on ε.",
          },
        },
      }),
    S("c13-exam", "exam", "Exam line: the 6-mark answer",
      st(code("e1", "closures: 1234 · 24 · 234 · 4", 500, 150), code("e2", "– + 1234 –a→ + 234, 234 loops on a", 500, 250),
        code("e3", "L = all strings of a's, with ε", 500, 350), code("e4", "regex: a*", 500, 440)),
      [
        R("[[Contest 1 Q2: the closures, then – + 1234 –a→ + 234 with an a loop, then L = every string of a's including ε, then a*.]]"),
        R("Writing `a+` loses the mark for part (iii), and starting the DFA at {q1} instead of its closure spoils every row."),
      ], { legacyStep: 54, source: CONTEST }),
  ]);

// ===== c14 · Recap =====
C("c14", "Recap and the exam card",
  "Contest 1 Q2 layout: (i) NFA table with ε-closure, DFA table with → / – and +, diagram; (ii) L in words; (iii) regex, checking ε.",
  [
    S("c14-recap1", "recap", "Recap: DFA and NFA",
      st(code("r1", "DFA: one arrow per symbol · one state", 500, 150), code("r2", "decide after the last symbol", 500, 240),
        code("r3", "NFA: choices, ε-moves · a current set", 500, 330), code("r4", "accept if any state in the set accepts", 500, 420)),
      [R("A DFA reads one symbol at a time and follows exactly one transition, and the verdict comes only after the last symbol. Design one by giving each state a memory, with a dead state where the string has failed. An NFA may have choices, missing arrows and ε-moves, so its trace keeps a current set. It accepts if any state in the final set is accepting. Each step is move, then ε-closure.")],
      { legacyStep: 55 }),
    S("c14-recap2", "recap", "Recap: the conversions",
      st(code("r1", "regex → Thompson → NFA", 500, 150), code("r2", "NFA → subset construction → DFA", 500, 240),
        code("r3", "DFA → minimization → smallest DFA", 500, 330), code("r4", "DFA → state meanings → L, regex", 500, 420)),
      [R("Thompson's construction builds an NFA from fragments: union and star add two states each, and concatenation merges. The subset construction starts at the ε-closure of the start and fills rows with ε-closure(move(T, a)) until nothing new appears. Minimization splits groups until stable. State meanings give L and the regex, and the start state tells you whether ε is in L.")],
      { legacyStep: 55 }),
    S("c14-recap3", "recap", "Recap: the four traps",
      st(code("t1", "DFA start = ε-closure(start), not start", 500, 150, { tone: "trap" }), code("t2", "move, then close, every time", 500, 240, { tone: "trap" }),
        code("t3", "+ on every set holding an accepting state", 500, 330, { tone: "trap" }), code("t4", "start accepting → ε in L → a*, not a+", 500, 420, { tone: "trap" })),
      [R("Four slips cost the most marks. Starting the DFA at the NFA start instead of its closure. Forgetting to close again after each move. Marking only one set accepting when several hold an accepting state. And forgetting ε in the language, which turns `a*` into `a+`. Check these four before you hand in any conversion.")],
      { legacyStep: 55 }),
    S("c14-exam", "exam", "Exam card: NFA → DFA, L and regex",
      st(code("c1", "(i) state | a | b | ε-closure", 500, 120), code("c2", "    States | a | b  with → / – and +", 500, 200),
        code("c3", "    the DFA drawing", 500, 280), code("c4", "(ii) L in words", 500, 360), code("c5", "(iii) regex, with the ε check", 500, 440)),
      [
        R("[[Contest 1 Q2, 6 marks: construct an equivalent DFA, describe L and write the regex, in three labelled parts.]]"),
        R("Practice next: the separate Practice stage has fresh conversions and a blank-page paper question, so you can see whether this transfers to exam work."),
      ], { legacyStep: 55, source: CONTEST }),
  ]);

// ---------- glossary ----------
const glossary = {
  "state": "One circle of a machine. It stands for one fact the machine remembers about what it has read so far.",
  "transition": "A labelled arrow: from this state, on this symbol, go to that state.",
  "start state": "The state a machine begins in, shown with an arrow from nowhere. Tables mark it with → or –.",
  "accepting state": "A double-ring state (also called a final state). Ending there after the whole string means yes. Tables mark it with +.",
  "DFA": "Deterministic finite automaton: exactly one transition for every symbol from every state, so there is never a choice.",
  "transition table": "The machine written as a table: one row per state, one column per symbol, each cell the next state.",
  "accept": "A machine accepts a string if it is in an accepting state after reading the whole string.",
  "reject": "A machine rejects a string if, after the whole string, it is not in an accepting state.",
  "language of a machine": "All the strings the machine accepts.",
  "dead state": "A non-accepting state that loops to itself on every symbol (also called a trap state, drawn ∅). Missing arrows go there.",
  "state meaning": "What a state remembers about the symbols read so far, written beside it in words.",
  "NFA": "Nondeterministic finite automaton: it may have several transitions for one symbol, none, or ε-moves, and accepts if any branch ends in an accepting state.",
  "current set": "All the states an NFA could be in at this moment: one per live branch.",
  "ε-move": "A transition labelled ε. It reads no symbol: a free move.",
  "ε-closure": "All states reachable from a state by ε-moves alone, including the state itself (her slides: ECLOSE).",
  "move(T, a)": "All states reached from the set T by exactly one a transition, without any ε-moves.",
  "equivalent": "Describing exactly the same language, as a regex, an NFA and a DFA can.",
  "Thompson's construction": "Building an NFA from a regex by snapping small fragments together with ε-moves.",
  "fragment": "A piece of a Thompson NFA with exactly one start state and one end state.",
  "subset construction": "Turning an NFA into a DFA: each DFA state is a set of NFA states, and each entry is ε-closure(move(T, a)).",
  "minimization": "Making the smallest DFA for the same language by merging equivalent states.",
  "equivalent states": "Two states that give the same answer for every possible rest of the input, so they can be merged.",
  "scanner": "A hand-written lexer built from one combined machine with a shared START state.",
  "maximal munch": "Always taking the longest possible token, such as >= rather than >.",
  "retract": "Give back the one character read past a token's end, so the next token can start with it.",
};

const walk = {
  version: 2,
  title: "DFA and NFA",
  glossary,
  concepts,
  data: { machines, tables },
};
writeFileSync(join(here, "walk.json"), JSON.stringify(walk, null, 2) + "\n");
const nScenes = concepts.reduce((n, c) => n + c.scenes.length, 0);
console.log(`walk.json: ${concepts.length} concepts, ${nScenes} scenes`);
