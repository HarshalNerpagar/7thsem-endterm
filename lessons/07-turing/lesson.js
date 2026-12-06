(() => {
  "use strict";

  // Block 08 · Turing machines and decidability. Authoring rules: docs/lesson-brief.md and
  // research/ux-council/unified-spec.md §5 and §8. Every configuration and typed answer below was
  // checked by simulating the machines (swap on ▷aabbba and ▷ab, erase, the paper machine on ▷aab)
  // against subjects/compiler-design/notes/08-turing-decidability.md. The film is unchanged; chapter
  // steps were renumbered after the exam-card steps were added.

  const board = (content) => '<div class="study-diagram">' + content + '</div>';
  const span = (cls, text) => '<span class="' + cls + '">' + text + '</span>';
  const p = (text, cls) => cls ? '<p class="' + cls + '">' + text + '</p>' : '<p>' + text + '</p>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((part) => '<div>' + part + '</div>').join('') + '</div>';
  const callout = (kind, labelText, html) =>
    '<div class="callout callout--' + kind + '"><p class="callout-label">' + labelText + '</p>' + html + '</div>';
  const examCard = ({ question, recipe, layout, traps }) => board(side(
    callout('exam', 'Exam card', '<p>' + question + '</p><ol>' + recipe.map((r) => '<li>' + r + '</li>').join('') +
      '</ol><p class="is-focus"><strong>Answer layout.</strong> ' + layout + '</p>'),
    callout('trap', 'Top traps', '<ul>' + traps.map((t) => '<li>' + t + '</li>').join('') + '</ul>'),
  ));

  // Tape cells as tiles. `marks` maps a cell index to a class (0 = ▷).
  const tape = (cells, marks = {}) => '<div class="study-tiles" aria-label="tape ' + cells + '">' +
    [...cells].map((cell, index) => '<span' + (marks[index] ? ' class="' + marks[index] + '"' : '') + '>' + cell + '</span>')
      .join('') + '<span aria-hidden="true">…</span></div>';
  // Her configuration: (state, tape) with the scanned symbol underlined.
  const config = (state, cells, head, cls) => '<code' + (cls ? ' class="' + cls + '"' : '') + '>(' + state + ', ' +
    [...cells].slice(0, head).join('') + '<u>' + [...cells][head] + '</u>' + [...cells].slice(head + 1).join('') + ')</code>';
  const machine = (state, cells, head, headCls = 'is-focus', stateCls = '') =>
    '<p><strong' + (stateCls ? ' class="' + stateCls + '"' : '') + '>state ' + state +
    '</strong> · the marked cell is under the head</p>' + tape(cells, { [head]: headCls });
  // A cell is a string or [value, class]. rowCls maps a row index to a class for its <tr>.
  const td = (c) => Array.isArray(c) ? '<td class="' + c[1] + '">' + c[0] + '</td>' : '<td>' + c + '</td>';
  const table = (headers, records, rowCls = {}) =>
    '<table><thead><tr>' + headers.map((name) => '<th scope="col">' + name + '</th>').join('') +
    '</tr></thead><tbody>' + records.map((cells, index) =>
      '<tr' + (rowCls[index] ? ' class="' + rowCls[index] + '"' : '') + '>' + cells.map(td).join('') + '</tr>').join('') +
    '</tbody></table>';
  const deltaHead = ['q', 'σ', 'δ(q, σ)', 'In words'];

  const eraseRows = [
    ['q0', 'a', '(q1, ⊔)', 'found an a: write a blank over it'],
    ['q0', '⊔', '(h, ⊔)', 'blank: nothing left, halt'],
    ['q0', '▷', '(q0, →)', 'step off the left end'],
    ['q1', 'a', '(q0, a)', 'never used here'],
    ['q1', '⊔', '(q0, →)', 'just erased one: move to the next cell'],
    ['q1', '▷', '(q1, →)', 'never used here'],
  ];
  const swapRows = [
    ['q0', 'a', '(q1, b)', 'write b over a'],
    ['q0', 'b', '(q1, a)', 'write a over b'],
    ['q0', '⊔', '(h, ⊔)', 'end of input: halt'],
    ['q0', '▷', '(q0, →)', 'step off the left end'],
    ['q1', 'a, b, ⊔', '(q0, →)', 'swapped one symbol: move right'],
    ['q1', '▷', '(q1, →)', 'never used here'],
  ];
  // cellCls maps 'row,col' to a class for one cell.
  const swapTable = (rowCls = {}, cellCls = {}) => table(deltaHead, swapRows.map((row, r) =>
    row.map((cell, c) => cellCls[r + ',' + c] ? [cell, cellCls[r + ',' + c]] : cell)), rowCls);

  // Example 2 on ▷aabbba (Lecture 20 pp. 9–10). Checked by simulation: 13 steps.
  const swap = [
    ['q0', '▷aabbba⊔', 1, 'start'],
    ['q1', '▷babbba⊔', 1, 'δ(q0, a) = (q1, b) · write'],
    ['q0', '▷babbba⊔', 2, 'δ(q1, b) = (q0, →) · move'],
    ['q1', '▷bbbbba⊔', 2, 'δ(q0, a) = (q1, b) · write'],
    ['q0', '▷bbbbba⊔', 3, 'δ(q1, b) = (q0, →) · move'],
    ['q1', '▷bbabba⊔', 3, 'δ(q0, b) = (q1, a) · write'],
    ['q0', '▷bbabba⊔', 4, 'δ(q1, a) = (q0, →) · move'],
    ['q1', '▷bbaaba⊔', 4, 'δ(q0, b) = (q1, a) · write'],
    ['q0', '▷bbaaba⊔', 5, 'δ(q1, a) = (q0, →) · move'],
    ['q1', '▷bbaaaa⊔', 5, 'δ(q0, b) = (q1, a) · write'],
    ['q0', '▷bbaaaa⊔', 6, 'δ(q1, a) = (q0, →) · move'],
    ['q1', '▷bbaaab⊔', 6, 'δ(q0, a) = (q1, b) · write'],
    ['q0', '▷bbaaab⊔', 7, 'δ(q1, b) = (q0, →) · move'],
    ['h', '▷bbaaab⊔', 7, 'δ(q0, ⊔) = (h, ⊔) · halt'],
  ];
  const swapConfig = (index, cls) => config(swap[index][0], swap[index][1], swap[index][2], cls);
  // One step: the deciding row is evidence, the old line is done, the scanned cell is the focus.
  const swapStep = (index, rowIndex) => board(
    swapTable({ [rowIndex]: 'is-evidence' }) +
    p('Before · ' + swapConfig(index - 1), 'is-done') +
    machine(swap[index][0], swap[index][1], swap[index][2]) +
    p('⊢<sub>M</sub> ' + swapConfig(index) + ' &nbsp; <strong>' + swap[index][3] + '</strong>'),
  );
  // cfgCls maps a step index to a class for its configuration cell.
  const swapTrace = (from, to, cfgCls = {}) => table(['Step', 'Configuration', 'Rule used'],
    swap.slice(from, to).map(([, , , rule], offset) => {
      const index = from + offset;
      const cfg = (index ? '⊢<sub>M</sub> ' : '') + swapConfig(index);
      return [String(index), cfgCls[index] ? [cfg, cfgCls[index]] : cfg, rule];
    }));
  // Typed configurations: accept with or without ▷, brackets, a comma and the trailing ⊔.
  const cfgAnswers = (state, cells) => {
    const out = new Set();
    for (const t of [cells, cells.replace('▷', '')]) {
      for (const u of [t, t + '⊔']) {
        out.add(state + ', ' + u); out.add('(' + state + ', ' + u + ')'); out.add(state + ' ' + u);
      }
    }
    return [...out];
  };

  window.courseLesson = {
    title: "Turing machines and decidability",
    intro: "Trace the instructor's swap machine one configuration at a time, then see which yes/no questions no machine can ever answer: the halting problem, reductions, Rice's theorem, and why every compiler must play safe.",
    sources: [
      {
        name: "TOC & Compiler Design Syllabus 2026(1).md",
        detail: "Lines 106–121 list the 15 topics of this block, from TM components to the limits of static analysis and optimization.",
      },
      {
        name: "Lecture 20 - Lec27_Turing_Machines.pdf",
        detail: "p. 2 the DFA ⊂ PDA ⊂ TM ladder and language hierarchy. p. 3 tape, head and state register. p. 4 ▷ and ⊔. p. 5 Example 1, erase every a. pp. 7–8 configurations and ⊢. pp. 9–10 Example 2, swap a's and b's on ▷aabbba (the film's through-line). pp. 11–12 accept, reject, loop and Example 3. p. 13 Church–Turing. p. 14 recognizer and decider. pp. 15–16 the two complement facts.",
      },
      {
        name: "Lecture 20 - L_TuringMachines.png and Lecture 21 - L_TuringMachines_Part2.png",
        detail: "Handwritten notes: M = (K, Σ, δ, s, H), the two ▷ rules on δ, machine schemas with y for accept, the aⁿbⁿcⁿ marking machine, output M(w), and the multi-tape copy example.",
      },
      {
        name: "Lecture 23 - Undecidability_Part1.pdf",
        detail: "p. 1 three outcomes, L(M), Lu and the universal TM, recursive / RE / non-RE. p. 2 Ld and the handshake-party analogy. p. 3 reduce from Ld for non-RE and from Lu for undecidable.",
      },
      {
        name: "Lecture 24 - Limits of Compiler Optimization_Part1.pdf and Linked notes.png",
        detail: "pp. 1–2 the halting problem is NP-hard but undecidable. The linked notes give the O(t²) multi-tape and 2^O(t) nondeterministic simulations and A = {0ᵏ1ᵏ} as decidable.",
      },
      {
        name: "Lecture 25 - Undecidability and Limits of Compiler Optimization_Part2.pdf",
        detail: "p. 1 reductions with the map-app analogy and theorems (a), (b). pp. 2–3 Rice's theorem, semantic vs syntactic, scope. pp. 3–5 static analysis limits, line 50 reachability, conservative answers. pp. 5–6 three layers of limits, sound but incomplete, phase ordering with int debug = 0.",
      },
      {
        name: "TOC & CD_ Contest 2 _ Set B _ 2023 Batch.pdf and _TOC & CD_ Contest 2 _ Set A _ 2023 Batch.pdf",
        detail: "Set A Q2 (tape stores symbols) and Section C match-the-column (5 marks). Set B Q2, Q5, Q6, Q7 and Q10 (1 mark each). Every past item on this block is a definition MCQ or a match. The aⁿbⁿ table machine, the paper machine and the worked reductions are new examples.",
      },
    ],
    chapters: [
      // Start times from the rendered timeline (render-output/turing/timeline.json).
      // Steps renumbered after adding one exam-card step at the end of each chapter.
      { title: "Why we need a stronger machine", time: 0, step: 1 },
      { title: "Tape, head and state register", time: 48.3, step: 3 },
      { title: "The rule book: write or move", time: 109.733, step: 7 },
      { title: "Configurations and ⊢", time: 168.4, step: 10 },
      { title: "Trace the swap machine on ▷aabbba", time: 216.7, step: 13 },
      { title: "Halt, accept, reject or loop", time: 335.767, step: 22 },
      { title: "Variants and the Church–Turing thesis", time: 402.267, step: 27 },
      { title: "Recognizer vs decider", time: 454.6, step: 30 },
      { title: "Complements", time: 514.2, step: 33 },
      { title: "The halting problem", time: 580.933, step: 37 },
      { title: "Reductions: known-hard to new", time: 656.4, step: 42 },
      { title: "Rice's theorem", time: 721.767, step: 47 },
      { title: "What compilers cannot know", time: 762.567, step: 50 },
    ],
    steps: [
      // ---------- 1 · Why we need a stronger machine ----------
      // 1
      {
        title: "Recap: what each machine can remember",
        board: board(table(['Machine', 'Memory', 'Can check', 'Cannot check'], [
          ['DFA', 'only its current state', 'strings that end in ab', 'aⁿbⁿ (cannot count)'],
          ['PDA', 'a stack', 'aⁿbⁿ', ['aⁿbⁿcⁿ', 'is-evidence']],
          ['<strong>TM</strong>', '<strong>a tape it can read, write and revisit</strong>', 'aⁿbⁿcⁿ and anything a program can compute', '—'],
        ], { 2: 'is-focus' })),
        caption: "A PDA's one stack <span class=\"is-evidence\">cannot also check aⁿbⁿcⁿ</span>. A <span class=\"is-focus\">Turing machine</span> adds a tape it can read, write and revisit, so it can compute anything a program can.",
        more: "A DFA remembers only which state it is in. A PDA adds a stack, so it can count a's against b's, but it cannot also check the c's. A Turing machine (TM) adds an endless tape it can rewrite anywhere (Lecture 20 p. 2: DFA ⊂ PDA ⊂ TM).",
      },
      // 2
      {
        title: "Exam card: the machine ladder",
        board: examCard({
          question: "Likely MCQ (no past paper yet; Lecture 20 p. 2): “Which machine can recognize aⁿbⁿcⁿ?” or “Order DFA, PDA and TM by power.”",
          recipe: ["DFA: memory is the current state only.", "PDA: adds one stack, enough for aⁿbⁿ.", "TM: adds a tape it can read, write and revisit.", "Power: DFA ⊂ PDA ⊂ TM."],
          layout: "One line per machine: its memory, one language it checks, one it cannot.",
          traps: ["Saying a PDA checks aⁿbⁿcⁿ: one stack matches only one pair of counts.", "Treating the TM tape as read-only input, as in a DFA.", "Forgetting that a TM may overwrite its own input."],
        }),
        caption: "The question tests <span class=\"is-evidence\">what memory each machine has</span>. Write the <span class=\"is-focus\">answer layout</span>, one line per machine, and avoid the three traps.",
      },
      // ---------- 2 · Tape, head and state register ----------
      // 3
      {
        title: "Three parts: tape, head, state register",
        board: board(p('<strong>state register: q3</strong>') + tape('abba⊔⊔', { 1: 'is-evidence' }) +
          table(['Component', 'What it holds', 'Picture it as'], [
            [['Tape', 'is-hidden is-focus'], 'every symbol: input, scratch work and the answer', 'a notebook'],
            ['Head', 'nothing; it points at one cell', 'a pencil tip'],
            ['State register', 'one state name, such as q3', 'a sticky note “I am on step 3”'],
          ])),
        caption: "The <span class=\"is-evidence\">head</span> only points at one cell, and the state register holds just one name such as q3. Name the <span class=\"is-focus\">part that stores the symbols</span> themselves.",
        predict: {
          prompt: "Contest 2 Set A Q2: which component stores the symbols? Type its name.",
          answer: ["tape", "the tape"],
          explain: "Every symbol sits in a tape cell. The state register stores only the current state, such as q3.",
          hint: "The head points and the state register holds one name. What row of cells is left?",
          wrong: {
            "state register": "The state register holds one state name like q3, not the symbols being worked on.",
            "head": "The head only looks at one cell. The symbols sit in the cells it looks at.",
            "transition function": "δ is the rule book. It says what to do, but it holds no input or scratch symbols.",
          },
        },
        more: "There are only finitely many states, so the tape does the real remembering (Lecture 20 p. 3).",
      },
      // 4
      {
        title: "The left end ▷ and the blank ⊔",
        board: board(tape('▷aba⊔⊔⊔', { 0: 'is-focus', 4: 'is-evidence' }) +
          p('<code>▷</code> left-end marker: the head never falls off &nbsp;·&nbsp; <code>⊔</code> blank cell')),
        caption: "The input starts right after the <span class=\"is-focus\">▷ marker</span>, and every other cell is a <span class=\"is-evidence\">blank ⊔</span>. Moving left on ▷ leaves the head put, and the tape never runs out to the right.",
        more: "Unlike a DFA, a TM may overwrite its own input: the tape is input and scratch paper at once (Lecture 20 p. 4).",
      },
      // 5
      {
        title: "Her formal definition: M = (K, Σ, δ, s, H)",
        board: board(table(['Part', 'Meaning'], [
          ['<code>K</code>', 'finite set of states'],
          ['<code>Σ</code>', 'alphabet, including ⊔ and ▷ (but not the moves ← →)'],
          ['<code>s ∈ K</code>', 'initial state'],
          ['<code>H ⊆ K</code>', 'halting states (h, or y and n)'],
          ['<code>δ</code>', '(K − H) × Σ → K × (Σ ∪ {←, →})'],
        ], { 4: 'is-focus' }) + p('On <code>▷</code> the only allowed action is <code>→</code>. Nobody ever writes <code>▷</code>.', 'is-evidence')),
        caption: "In M = (K, Σ, δ, s, H) the key is <span class=\"is-focus\">δ</span>: state and symbol in, new state plus one action out. <span class=\"is-evidence\">On ▷ the only action is →</span>, and nobody writes ▷.",
        more: "The handwritten notes write a TM as a five-part list, a quintuple. δ takes a non-halting state and a symbol and gives a new state plus one action: a symbol to write, or a move.",
      },
      // 6
      {
        title: "Exam card: components and the quintuple",
        board: examCard({
          question: "Contest 2 Set A Q2 (1 mark): “Which component of a Turing machine stores symbols?” A likely short answer: “Define a TM formally.”",
          recipe: ["Tape: stores every symbol, endless to the right.", "Head: scans one cell at a time.", "State register: the current state, from a finite set.", "Write M = (K, Σ, δ, s, H) and one line per part.", "δ: (K − H) × Σ → K × (Σ ∪ {←, →}).", "On ▷ the only action is →; ▷ is never written."],
          layout: "M = (K, Σ, δ, s, H), then one line defining each part, then the type of δ.",
          traps: ["Answering “state register” for “stores symbols”.", "Putting ← and → inside Σ.", "Letting δ write ▷ or move left off ▷."],
        }),
        caption: "The 1-mark answer is <span class=\"is-evidence\">the tape</span>, and a definition question wants the quintuple. Write the <span class=\"is-focus\">answer layout</span> with one line per part.",
      },
      // ---------- 3 · The rule book: write or move ----------
      // 7
      {
        title: "Read the rule book: erase every a",
        board: board(table(deltaHead, eraseRows, { 0: 'is-focus' }) +
          machine('q0', '▷aaa⊔', 1, 'is-evidence') +
          p('<code>K = {q0, q1, h}</code>, <code>Σ = {a, ⊔, ▷}</code>, <code>s = q0</code>')),
        caption: "In state q0 the head <span class=\"is-evidence\">scans an a</span>, so row (q0, a) applies. <span class=\"is-focus\">δ(q0, a) = (q1, ⊔)</span> writes a blank over the a and goes to q1; the head stays.",
        more: "Each row says: in state q, seeing σ, do this. q0 means “look at the cell”. q1 means “I just erased an a, now step right” (Lecture 20 p. 5).",
      },
      // 8
      {
        title: "One step writes OR moves, never both",
        board: board(table(deltaHead, eraseRows, { 4: 'is-focus' }) +
          machine('q1', '▷⊔aa⊔', 1, 'is-done') +
          p('<code>δ(q, σ) = (p, b)</code> &nbsp; b a symbol → <strong>write</strong>, head stays &nbsp;·&nbsp; b = ← or → → <strong>move</strong>, tape unchanged', 'is-evidence') +
          p('Result: ' + span('is-hidden', 'state q0, head one cell right, tape unchanged'))),
        caption: "Her rule line says <span class=\"is-evidence\">a symbol means write, an arrow means move</span>. Apply it to <span class=\"is-focus\">δ(q1, ⊔) = (q0, →)</span> before you choose.",
        predict: {
          prompt: "The machine is in q1 and the head sees ⊔. What does δ(q1, ⊔) = (q0, →) do?",
          options: [
            "Go to q0 and move one cell right; the tape is unchanged",
            "Write → on the tape",
            "Write ⊔ and move right in the same step",
            "Halt, because the symbol is a blank",
          ],
          correct: 0,
          explain: "The second part is an arrow, so this step is a move: the state becomes q0 and nothing is written.",
          wrong: {
            1: "Arrows are not tape symbols. Σ excludes ← and →, so the → in (q0, →) always means move.",
            2: "In this notation one step either writes or moves. Writing ⊔ was the previous step, by row (q0, a).",
            3: "Only row (q0, ⊔) leads to h. In q1 the row (q1, ⊔) says move.",
          },
        },
        more: "Yaad rakho: ek step mein ya likho, ya chalo. Slide 3 says a step can read, write and move, but every one of her δ tables uses write-or-move. Follow the tables.",
      },
      // 9
      {
        title: "Exam card: reading a δ table",
        board: examCard({
          question: "Short answer: “What does δ(q, σ) = (p, x) do?” or “Write δ for the machine that erases every a” (Lecture 20 p. 5).",
          recipe: ["Find the row for (current state, scanned symbol).", "Second part a symbol ⇒ write it; the head stays.", "Second part ← or → ⇒ move one cell; the tape is unchanged.", "The first part is the new state.", "On ▷ the only action is →."],
          layout: "A table with columns q | σ | δ(q, σ), one row per (state, symbol) pair.",
          traps: ["Writing and moving in one step.", "Matching only the symbol and ignoring the state.", "Treating ← or → as a symbol to write."],
        }),
        caption: "Every δ question turns on <span class=\"is-evidence\">symbol = write, arrow = move</span>. Write the <span class=\"is-focus\">answer layout</span> as her q | σ | δ(q, σ) table.",
      },
      // ---------- 4 · Configurations and ⊢ ----------
      // 10
      {
        title: "A configuration is a snapshot",
        board: board(machine('q1', '▷bbabba⊔', 3, 'is-evidence') + p('written ' + config('q1', '▷bbabba⊔', 3)) +
          p('Configuration = ' + span('is-hidden is-focus', 'current state + tape contents + head position'))),
        caption: "The snapshot shows the <span class=\"is-evidence\">scanned cell</span> as well as the state and the tape. A <span class=\"is-focus\">configuration</span> is whatever you need to pause the run and resume it exactly.",
        predict: {
          prompt: "Contest 2 Set B Q6: which list is a complete configuration?",
          options: [
            "Current state, tape contents, head position",
            "All states and the tape alphabet",
            "The transition table and the start state",
            "The current state only",
          ],
          correct: 0,
          explain: "Those three facts let you continue the run exactly; anything less loses information.",
          wrong: {
            1: "K and Σ describe the machine, not one moment of a run.",
            2: "The table is the same at every moment. A snapshot must say where the run is now.",
            3: "Two runs can be in q1 with different tapes or a different underlined cell. You need all three.",
          },
        },
        more: "On paper she underlines the scanned symbol, as in (q1, ▷bb<u>a</u>bba). That underline is the head position.",
      },
      // 11
      {
        title: "⊢ means “yields in one step”",
        board: board(p('C₁ = ' + config('q0', '▷bbbbba', 3), 'is-done') + p('by δ(q0, b) = (q1, a)', 'is-evidence') +
          p('C₂ = ' + config('q1', '▷bbabba', 3), 'is-focus') +
          p('<code>C₁ ⊢<sub>M</sub> C₂</code> &nbsp;·&nbsp; <code>⊢<sub>M</sub>*</code> = zero or more steps')),
        caption: "Rule <span class=\"is-evidence\">δ(q0, b) = (q1, a)</span> wrote a over b without moving. So <span class=\"is-focus\">C₁ ⊢<sub>M</sub> C₂</span>, read “C₁ yields C₂”, records exactly one step of M.",
        more: "A start configuration has the start state and the input. A halting configuration has a state in H. A computation is a chain C₀ ⊢ C₁ ⊢ … ⊢ Cₙ.",
      },
      // 12
      {
        title: "Exam card: configurations",
        board: examCard({
          question: "Contest 2 Set B Q6 (1 mark): “What constitutes a single configuration of a TM during computation?”",
          recipe: ["Current state + tape contents + head position.", "Write (q, ▷w) with the scanned symbol underlined.", "C₁ ⊢<sub>M</sub> C₂: one step.", "⊢<sub>M</sub>*: zero or more steps.", "Start (s, ▷w); halting: the state is in H."],
          layout: "(q1, ▷bb<u>a</u>bba): state, a comma, then the tape with the scanned symbol underlined.",
          traps: ["Dropping the underline, so the head position is lost.", "Listing K and Σ, which describe the machine, not a moment.", "Using ⊢ for several steps instead of ⊢*."],
        }),
        caption: "The 1-mark answer is <span class=\"is-evidence\">state + tape + head position</span>. In a trace, use the <span class=\"is-focus\">answer layout</span> with the scanned symbol underlined on every line.",
      },
      // ---------- 5 · Trace the swap machine on ▷aabbba ----------
      // 13
      {
        title: "Her Example 2: swap a's and b's",
        board: board(swapTable({ 2: 'is-evidence' }) +
          p('q0 swaps the scanned symbol · q1 steps right', 'is-focus') +
          p('Input <code>▷aabbba</code>, head on the first <code>a</code>')),
        caption: "<span class=\"is-focus\">q0 swaps</span> the scanned symbol and q1 steps right, so they take turns on every cell. Row <span class=\"is-evidence\">(q0, ⊔)</span> ends the run once the input is finished.",
        more: "This is the machine we trace in full (Lecture 20 pp. 9–10). Before each step, find the row that matches the current state and the scanned symbol.",
      },
      // 14
      {
        title: "Start: find the matching row",
        board: board(swapTable({ 0: 'is-evidence' }) + machine('q0', '▷aabbba⊔', 1) +
          p('Start ' + swapConfig(0)) + p('Next: ' + span('is-hidden', swapConfig(1)))),
        caption: "The head is in q0 <span class=\"is-evidence\">scanning a</span>, so row (q0, a) applies. That row writes b in the <span class=\"is-focus\">scanned cell</span> and changes the state to q1.",
        predict: {
          prompt: "Type the next configuration as state, tape (the head stays put, so skip the underline). Example format: q0, ▷aabbba",
          answer: cfgAnswers('q1', '▷babbba'),
          explain: "δ(q0, a) = (q1, b) writes b in the scanned cell. The head stays, so the underline stays on the same cell: (q1, ▷<u>b</u>abbba).",
          hint: "Find row (q0, a). Its second part is a symbol, so write it over the scanned a.",
          wrong: Object.fromEntries([
            ...cfgAnswers('q1', '▷aabbba').map((k) => [k, "The state changed but the scanned a was not overwritten; row (q0, a) writes b."]),
            ...cfgAnswers('q0', '▷babbba').map((k) => [k, "The tape is right, but row (q0, a) also changes the state to q1."]),
            ...cfgAnswers('q0', '▷aabbba').map((k) => [k, "That is the start configuration. Apply row (q0, a) once."]),
          ]),
        },
        more: "Always find the row first, then change the tape.",
      },
      // 15
      {
        title: "Step 1: write b over a",
        board: swapStep(1, 0),
        caption: "Row <span class=\"is-evidence\">(q0, a) = (q1, b)</span> is a write. The <span class=\"is-focus\">scanned cell</span> became b, the head did not move, and the state is now q1.",
      },
      // 16
      {
        title: "Step 2: q1 steps right",
        board: swapStep(2, 4),
        caption: "Row <span class=\"is-evidence\">(q1, b) = (q0, →)</span> is a move, so the tape is unchanged. The <span class=\"is-focus\">head</span> shifts one cell right to the second a, back in q0.",
      },
      // 17
      {
        title: "Steps 3 and 4: the same pair again",
        board: board(swapTable() + swapTrace(2, 5, { 2: 'is-done', 3: 'is-done' }) + machine('q0', '▷bbbbba⊔', 3, 'is-evidence') +
          p('Step 5 writes ' + span('is-hidden is-focus', 'a'))),
        caption: "After step 4 the machine is in q0 with the head <span class=\"is-evidence\">on b</span>. Find the row for that pair; <span class=\"is-focus\">step 5</span> writes its symbol and goes to q1.",
        predict: {
          prompt: "Now (q0, ▷bb<u>b</u>bba). Type the symbol that step 5 writes in the scanned cell.",
          answer: "a",
          explain: "The state is q0 and the scanned symbol is b, so row (q0, b) = (q1, a) applies: write a and go to q1.",
          hint: "Match both the state (q0) and the scanned symbol (b) to one row.",
          wrong: {
            "b": "That is what row (q0, a) writes. The scanned symbol is b, so use row (q0, b).",
            "→": "q1 rows move. The state is q0, and q0 on a letter writes.",
            "⊔": "Only row (q0, ⊔) involves a blank, and the head is on b.",
          },
        },
        more: "Read the rows in pairs: swap, then step. After step 4 the head is on the first b of the input.",
      },
      // 18
      {
        title: "Step 5: the slide's C₁ ⊢ C₂",
        board: swapStep(5, 1),
        caption: "Row <span class=\"is-evidence\">(q0, b) = (q1, a)</span> applies. The <span class=\"is-focus\">scanned b becomes a</span>, which is exactly the C₁ ⊢<sub>M</sub> C₂ example on slide 8.",
        more: "Slide 8: (q0, ▷bb<u>b</u>bba) ⊢<sub>M</sub> (q1, ▷bb<u>a</u>bba). Now you know where it came from.",
      },
      // 19
      {
        title: "Steps 6 to 12 follow the same pattern",
        board: board(swapTrace(6, 13, { 11: 'is-evidence', 12: 'is-hidden is-focus' }) +
          p('After step 12 the head scans ' + span('is-hidden', '⊔'))),
        caption: "In step 11, q0 <span class=\"is-evidence\">scans a and writes b</span> in the last input cell. In <span class=\"is-focus\">step 12</span>, q1 moves one cell right; work out what the head lands on.",
        predict: {
          prompt: "After step 12, which symbol is under the head? Type it (⊔ or the word blank).",
          answer: ["⊔", "blank", "a blank", "_"],
          explain: "Step 12 moves right from the last input cell, so the head lands on the blank after the input: (q0, ▷bbaaab<u>⊔</u>).",
          hint: "The input ▷bbaaab has six letters. Where does one move right from the sixth letter go?",
          wrong: {
            "b": "b is the last input symbol, written in step 11. Step 12 is a move past it.",
            "a": "The a's are behind the head now. Step 12 moves right from the last cell.",
          },
        },
        more: "Each pair swaps one symbol and steps right. Check one row yourself before trusting the pattern.",
      },
      // 20
      {
        title: "Step 13: q0 sees ⊔ and halts",
        board: board(swapTable({}, { '2,2': 'is-hidden' }) + machine('h', '▷bbaaab⊔', 7, 'is-evidence', 'is-focus') +
          p('<code>(q0, ▷<u>a</u>abbba) ⊢<sub>M</sub>* (h, ▷bbaaab<u>⊔</u>)</code>')),
        caption: "The head is on the <span class=\"is-evidence\">blank after the input</span> in state q0, and that row leads to h. The run stops in <span class=\"is-focus\">state h</span>: aabbba became bbaaab in 13 steps.",
        predict: {
          prompt: "Why does the run stop here and not earlier?",
          options: [
            "This is the first time q0 scans a blank, and (q0, ⊔) is the only halting row",
            "Every cell has been visited twice",
            "The tape has an equal number of a's and b's",
            "q1 halts whenever it sees a blank",
          ],
          correct: 0,
          explain: "Only δ(q0, ⊔) = (h, ⊔) leads to h, and that needs state q0 with the head on the blank after the input.",
          wrong: {
            1: "Each input cell is visited once by q0 and once by q1, but the stop comes from row (q0, ⊔), not a count.",
            2: "The machine never counts symbols. It stops because of row (q0, ⊔).",
            3: "Row (q1, a, b, ⊔) says (q0, →): it moves; it does not halt.",
          },
        },
        more: "h is in H, so this is a halting configuration and no rule applies after it. On paper: one configuration per line, scanned symbol underlined, rule on the right, and a final ⊢<sub>M</sub>* summary line.",
      },
      // 21
      {
        title: "Exam card: a full configuration trace",
        board: examCard({
          question: "Likely long answer (lecture emphasis, not yet asked): “Trace the TM on ▷aabbba, writing each configuration.”",
          recipe: ["Write the start configuration (s, ▷w), scanned symbol underlined.", "Look up δ(current state, scanned symbol).", "Symbol ⇒ replace the scanned symbol; arrow ⇒ move the underline.", "Write ⊢<sub>M</sub> and the new configuration; note the rule used.", "Stop at a halting state; if a configuration repeats, write “loops forever”.", "Finish with (s, ▷w) ⊢<sub>M</sub>* (halting configuration) and the verdict."],
          layout: "One configuration per line, ⊢<sub>M</sub> on the left, the rule on the right, then the ⊢<sub>M</sub>* summary.",
          traps: ["Writing and moving in one line.", "Losing the underline after a move.", "Stopping before q0 actually reaches ⊔, or leaving out the final verdict."],
        }),
        caption: "The marks go to <span class=\"is-evidence\">the rule named on every line</span>. Write the <span class=\"is-focus\">answer layout</span>, one configuration per line, and end with the ⊢<sub>M</sub>* summary.",
      },
      // ---------- 6 · Halt, accept, reject or loop ----------
      // 22
      {
        title: "Three outcomes: accept, reject, loop",
        board: board(table(['Outcome', 'What happens', 'Example (Lecture 20 p. 11)'], [
          ['<strong>Accept</strong>', 'reaches the accept state and halts', 'aabb on the aⁿbⁿ machine'],
          ['<strong>Reject</strong>', 'reaches a reject state and halts', 'aab on the same machine'],
          ['<strong>Loop</strong>', 'never reaches a halting state: no answer ever', '▷aaaa on the loop machine'],
        ], { 2: 'is-focus' }) + p('<strong>Halts</strong> = accepts or rejects', 'is-evidence')),
        caption: "A run either <span class=\"is-evidence\">halts</span>, by accepting or rejecting, or it never halts. That third ending, the <span class=\"is-focus\">loop</span>, gives no answer at all, not even “no”.",
        more: "Think of a phone stuck on “loading…”. You cannot tell whether it will finish in one more second or never.",
      },
      // 23
      {
        title: "Her Example 3: a machine that never halts",
        board: board(table(['q', 'σ', 'δ(q, σ)'], [
          ['q0', 'a', '(q0, ←)'], ['q0', '⊔', '(h, ⊔)'], ['q0', '▷', '(q0, →)'],
        ], { 0: 'is-evidence' }) + p(config('q0', '▷aaaa', 1) + ' ⊢ ' + config('q0', '▷aaaa', 0) + ' ⊢ ' +
          config('q0', '▷aaaa', 1, 'is-focus') + ' ⊢ …') +
          p('Head on ⊔ instead: ' + span('is-hidden', 'halts at once by δ(q0, ⊔) = (h, ⊔)'))),
        caption: "Row <span class=\"is-evidence\">(q0, a) = (q0, ←)</span> moves left, and on ▷ the machine must move right. The <span class=\"is-focus\">same configuration returns</span>, so with an a under the head it bounces forever.",
        predict: {
          prompt: "Same machine, but the head starts on a blank ⊔. What happens?",
          options: ["It halts at once", "It loops forever", "It moves left onto ▷ first", "It rejects"],
          correct: 0,
          explain: "δ(q0, ⊔) = (h, ⊔) applies immediately, so whether this machine halts depends on the input.",
          wrong: {
            1: "The loop needs an a under the head, which uses row (q0, a). A blank uses row (q0, ⊔).",
            2: "Row (q0, ⊔) writes ⊔ and goes to h. No move happens.",
            3: "This machine has only one halting state, h. It halts; it does not reject.",
          },
        },
        more: "The same machine halts on one input and loops on another. In a trace, if a configuration repeats exactly, the run can never escape: write “loops forever”. Keep this question in mind: can some program always tell, in advance, whether a run will halt? That is the halting problem.",
      },
      // 24
      {
        title: "Accept, reject and L(M)",
        board: board(table(['Term', 'Meaning'], [
          ['M <strong>accepts</strong> w', 'the run on w halts in the accepting state (y, or q_accept)'],
          ['M <strong>rejects</strong> w', 'the run halts in a non-accepting halting state (n, or q_reject)'],
          ['<strong>L(M)</strong>', ['the set of strings M accepts', 'is-evidence']],
          ['looped strings', ['<strong>not</strong> in L(M), but M never said no', 'is-hidden']],
        ], { 3: 'is-focus' }) + p('Function view: <code>(s, ▷⊔w) ⊢<sub>M</sub>* (h, ▷⊔y)</code> means output <code>M(w) = y</code>')),
        caption: "<span class=\"is-evidence\">L(M)</span> holds only the strings that make M halt in y, the accept state. Decide where a string M <span class=\"is-focus\">loops on</span> belongs, and whether M rejected it.",
        predict: {
          prompt: "M loops forever on w. Which statement is true?",
          options: ["w ∉ L(M), but M did not reject w", "M rejected w", "w ∈ L(M) because M never said no", "M accepted w after infinitely many steps"],
          correct: 0,
          explain: "Only accepted strings are in L(M), and rejecting needs a halt in n, which a loop never reaches.",
          wrong: {
            1: "The “rejects” row needs a halt in n. A loop never halts.",
            2: "The L(M) row holds only strings that M accepts, which needs a halt in y.",
            3: "The “accepts” row requires halting. An infinite run has no last configuration.",
          },
        },
        more: "Her handwritten machines name the accept state y and the reject state n. Trap: looping is not rejecting. A machine that loops never gave an answer.",
      },
      // 25
      {
        title: "A machine that rejects: aⁿbⁿ (new example)",
        board: board(p('Idea, like her aⁿbⁿcⁿ marking machine: mark the leftmost a with d, mark the rightmost b with d, repeat.') +
          p('<code>aabb</code>: d a b d → d d d d → q1 sees d → <strong>y</strong> (accept)') +
          p('<code>aab</code>: d a b → d a d → the second a finds no b → q4 sees d → <strong>n</strong> (reject)', 'is-focus') +
          p('Halts on every input ⇒ a <strong>decider</strong>', 'is-evidence')),
        caption: "This machine <span class=\"is-evidence\">halts on every input</span>: aabb ends in y and <span class=\"is-focus\">aab ends in n</span>. A TM that always halts is a decider, so {aⁿbⁿ} is decidable.",
        more: "Lecture 20 p. 11 says aabb is accepted and aab rejected, without giving the table. The notes build one in her style, checked on every string up to length 10. No past paper has asked for a TM construction, so know the idea and the outcome first.",
      },
      // 26
      {
        title: "Exam card: accept, reject or loop",
        board: examCard({
          question: "Likely short answer or match: “Does M accept, reject or loop on w? Is looping the same as rejecting?”",
          recipe: ["Trace until a halting state, or until a configuration repeats.", "Halts in y (q_accept) ⇒ accepts; in n (q_reject) ⇒ rejects.", "A configuration repeats ⇒ loops forever: no answer.", "L(M) = the accepted strings only.", "Halts on every input ⇒ M is a decider."],
          layout: "The trace, then one verdict line: “M halts in n, so M rejects w” or “configuration repeats: M loops on w, so w ∉ L(M), but M did not reject it”.",
          traps: ["Calling a loop a reject.", "Saying a loop accepts “after infinitely many steps”.", "Deciding by counting symbols instead of reading the halting row."],
        }),
        caption: "The question checks <span class=\"is-evidence\">loop ≠ reject</span>. Write the <span class=\"is-focus\">answer layout</span>: the trace, then one verdict line naming the halting state or the repeat.",
      },
      // ---------- 7 · Variants and the Church–Turing thesis ----------
      // 27
      {
        title: "Variants: multi-tape and nondeterministic TMs",
        board: board(table(['Variant', 'What changes', 'Single-tape simulation'], [
          ['Multi-tape TM', 'several tapes, one head each', ['<strong>O(t²(n))</strong> time', 'is-evidence']],
          ['Nondeterministic TM (NTM)', 'several possible next moves; accepts if <strong>some</strong> branch accepts', ['<strong>2<sup>O(t(n))</sup></strong> time', 'is-evidence']],
        ]) + p('<strong>Same computability as a standard TM.</strong> Only speed changes.', 'is-hidden is-focus')),
        caption: "A one-tape TM can <span class=\"is-evidence\">simulate</span> both variants, only more slowly. Decide what that means for <span class=\"is-focus\">their power</span> compared with a standard TM.",
        predict: {
          prompt: "Contest 2 Set A match: “Multi-tape TM” pairs with…",
          options: ["Same computability as standard TM", "Decides the halting problem", "Strictly more languages than one tape", "Halts on every input"],
          correct: 0,
          explain: "Every multi-tape TM has an equivalent single-tape TM with an O(t²) slowdown, so power stays the same.",
          wrong: {
            1: "No TM variant decides the halting problem. The O(t²) column shows extra tapes change speed only.",
            2: "The O(t²) simulation means a single tape can do all the tapes' work, so no new languages appear.",
            3: "That describes a decider. A multi-tape machine can still loop.",
          },
        },
        more: "Lecture 21 copies a number onto tape 2. Like cooking with three pots: faster, but no new dishes.",
      },
      // 28
      {
        title: "The Church–Turing thesis",
        board: board(p('<strong>Anything that can be computed by an algorithm can be computed by a Turing machine.</strong>', 'is-focus') +
          p('Thesis, not theorem: “algorithm” is an informal idea, so it cannot be proved.', 'is-evidence') +
          p('Consequence: programs ≡ TMs, so “impossible for TMs” = impossible for every compiler, in every language.')),
        caption: "<span class=\"is-evidence\">“Algorithm” has no formal definition</span>, so the claim cannot be proved and is called a thesis. The <span class=\"is-focus\">Church–Turing thesis</span> says anything an algorithm computes, some TM computes.",
        more: "In plain words: if clear step-by-step instructions can solve a task, some TM can do it (Lecture 20 p. 13). Set A match: Church–Turing ↔ “effective computation can be modeled by TM”.",
      },
      // 29
      {
        title: "Exam card: variants and Church–Turing",
        board: examCard({
          question: "Contest 2 Set A Section C (match, 1 mark each): “Multi-tape TM ↔ ?” and “Church–Turing thesis ↔ ?”",
          recipe: ["Multi-tape TM: same computability, O(t²) simulation.", "NTM: accepts if some branch accepts; 2<sup>O(t)</sup> simulation.", "Church–Turing: effective computation can be modeled by a TM.", "It is a thesis, not a theorem."],
          layout: "Match lines: “Multi-tape TM – same computability as standard TM”, “Church–Turing thesis – effective computation can be modeled by TM”.",
          traps: ["Calling a variant more powerful.", "Calling Church–Turing a theorem.", "Saying an NTM decides halting by guessing."],
        }),
        caption: "Both match items rest on <span class=\"is-evidence\">same power, different speed</span>. Write the <span class=\"is-focus\">answer layout</span> as one match line per item.",
      },
      // ---------- 8 · Recognizer vs decider ----------
      // 30
      {
        title: "Recognizer vs decider",
        board: board(table(['Term', 'Other name', 'On w ∈ L', 'On w ∉ L'], [
          ['<strong>Decidable</strong>', 'Recursive', 'accepts', ['<strong>rejects</strong> (always halts)', 'is-evidence']],
          ['<strong>Recognizable</strong>', 'Recursively enumerable (RE)', 'accepts', ['rejects <strong>or loops</strong>', 'is-hidden']],
          ['Non-RE', '—', 'no TM at all', '—'],
        ], { 1: 'is-focus' })),
        caption: "A decider <span class=\"is-evidence\">always halts</span>, so it rejects every non-member. Decide what a <span class=\"is-focus\">recognizer</span> may do on a non-member instead.",
        predict: {
          prompt: "Contest 2 Set B Q5: a language is recognizable if a TM…",
          options: ["Accepts members but may loop on non-members", "Halts on every input", "Rejects every non-member immediately", "Uses multiple tapes"],
          correct: 0,
          explain: "A recognizer must accept every member; on a non-member it may reject or run forever.",
          wrong: {
            1: "Halting on every input is the Decidable row, the stronger notion.",
            2: "A recognizer gives no promise on non-members, let alone an immediate one.",
            3: "Tape count does not matter. Multi-tape TMs have the same power.",
          },
        },
        more: "A decider is a shopkeeper who always answers “in stock” or “not in stock”. A recognizer shouts “yes!” when the item is there, but may search the godown forever when it is not. Every decider is also a recognizer, so decidable ⊂ recognizable.",
      },
      // 31
      {
        title: "Three groups of languages",
        board: board(table(['Group (outer to inner)', 'What exists', 'Examples'], [
          ['All languages, <strong>non-RE</strong> part', 'not even a yes-detector', 'L<sub>d</sub>, complement of HALT'],
          ['<strong>Recognizable = RE</strong>, not recursive', 'a TM that may loop on non-members', 'L<sub>u</sub>, HALT'],
          ['<strong>Decidable = recursive</strong>', 'a TM that always halts', '{aⁿbⁿ}'],
          ['Context-free ⊃ regular', 'inside the decidable group', 'grammars, regexes'],
        ], { 1: 'is-focus' }) + p('<strong>Undecidable</strong> = not recursive = the RE-only group and the non-RE group', 'is-evidence')),
        caption: "<span class=\"is-evidence\">Undecidable means not recursive</span>, so it covers two groups. <span class=\"is-focus\">RE but not recursive</span> has a yes-detector only (L<sub>u</sub>, HALT); non-RE has not even that (L<sub>d</sub>).",
        more: "Her key terms (Lecture 23 p. 1): recursive = a TM that always halts exists. RE but not recursive = “a yes-detector exists but nothing reliable for no”. Non-RE = “not even a yes-detector”.",
      },
      // 32
      {
        title: "Exam card: decidable vs recognizable",
        board: examCard({
          question: "Contest 2 Set B Q5 (1 mark): “A language is recognizable if a TM…”. Likely short answer: “Define recognizable and decidable, with one example each.”",
          recipe: ["Always halts with yes/no ⇒ decidable (recursive).", "Only a yes-detector, may loop on no ⇒ recognizable (RE), not recursive: L<sub>u</sub>, HALT.", "Not even a yes-detector ⇒ non-RE: L<sub>d</sub>, complement of HALT.", "Undecidable = not recursive (both outer groups)."],
          layout: "Two definitions, one line each, then one example each: {aⁿbⁿ} decidable, HALT recognizable but undecidable.",
          traps: ["Writing “rejects” where a recognizer may also loop.", "Mixing the names: recursive = decidable, RE = recognizable.", "Thinking undecidable means only non-RE."],
        }),
        caption: "The definitions differ only in <span class=\"is-evidence\">what happens on non-members</span>. Write the <span class=\"is-focus\">answer layout</span>: two one-line definitions and one example each.",
      },
      // ---------- 9 · Complements ----------
      // 33
      {
        title: "Complement 1: swap accept and reject",
        board: board(p('M decides L: &nbsp; accept ⇔ w ∈ L, &nbsp; reject ⇔ w ∉ L, &nbsp; <strong>every run halts</strong>', 'is-evidence') +
          p('M′ = M with <strong>q_accept and q_reject swapped</strong>', 'is-focus') +
          p('M′ decides L̄, so L̄ is ' + span('is-hidden', 'decidable')) +
          p('For a recognizer the swap fails: a loop stays a loop', 'is-clash')),
        caption: "A decider <span class=\"is-evidence\">halts on every input</span> in exactly one of its two answers. <span class=\"is-focus\">Swapping q_accept and q_reject</span> flips every answer; decide what that makes L̄.",
        predict: {
          prompt: "Contest 2 Set B Q7: L is decidable. Type what its complement L̄ is.",
          answer: ["decidable", "also decidable", "decidable (recursive)", "recursive"],
          explain: "Swap q_accept and q_reject of the decider. Every run still halts, now with the flipped answer, so L̄ is decidable.",
          hint: "The swapped machine M′ still halts on every input. What do we call a language with such a machine?",
          wrong: {
            "undecidable": "The swapped machine M′ is a decider for L̄, so L̄ cannot be undecidable.",
            "recognizable": "It is recognizable, but more: M′ always halts, so it is decidable.",
            "not recognizable": "M′ accepts exactly L̄ and always halts, so L̄ is certainly recognizable, and in fact decidable.",
          },
        },
        more: "The complement L̄ is every string not in L. Decidable languages are closed under complement.",
      },
      // 34
      {
        title: "Complement 2: run two recognizers side by side",
        board: board(p('M₁ recognizes L &nbsp;·&nbsp; M₂ recognizes L̄') +
          p('On w: one step of M₁, one step of M₂, one step of M₁, …', 'is-evidence') +
          p('M₁ accepts → <strong>ACCEPT</strong> &nbsp;·&nbsp; M₂ accepts → <strong>REJECT</strong>') +
          p('<strong>Theorem: L decidable ⇔ L and L̄ both recognizable</strong>', 'is-focus')),
        caption: "Every w is in L or L̄, so <span class=\"is-evidence\">one recognizer must accept</span>; alternating steps means a loop cannot block it. The combined machine always halts, proving the <span class=\"is-focus\">theorem</span>: L decidable ⇔ L and L̄ recognizable.",
        more: "Two security guards: one shouts when a guest is on the list, the other when a guest is not. One of them must eventually shout (Lecture 20 p. 16). Contest 2 Set B Q10 asks this.",
      },
      // 35
      {
        title: "The complement facts you need",
        board: board(table(['If you know…', '…then', 'Reason'], [
          ['L decidable', 'L̄ decidable', 'swap accept / reject'],
          ['L and L̄ recognizable', 'L decidable', 'run side by side'],
          ['L recognizable, not decidable (HALT, L<sub>u</sub>)', ['<strong>L̄ not recognizable</strong>', 'is-hidden'], 'else the row above makes L decidable'],
          ['L recognizable', 'nothing about L̄', 'loops survive the swap'],
          ['L undecidable', 'L̄ undecidable', 'if L̄ were decidable, so would L be'],
        ], { 1: 'is-evidence', 2: 'is-focus' })),
        caption: "The second row says <span class=\"is-evidence\">L and L̄ both recognizable ⇒ L decidable</span>. Apply it to an undecidable but recognizable L, such as HALT, to <span class=\"is-focus\">place L̄</span>.",
        predict: {
          prompt: "L is recognizable but undecidable. Type what L̄ is.",
          answer: ["not recognizable", "non-RE", "non RE", "not RE", "not recursively enumerable", "unrecognizable", "not recognisable"],
          explain: "If L̄ were recognizable, L and L̄ would both be recognizable, making L decidable. That contradicts the given fact, so L̄ is not recognizable.",
          hint: "Suppose L̄ were recognizable and apply the second row.",
          wrong: {
            "decidable": "Then L would be decidable as well, by the first row (swap). But L is undecidable.",
            "recognizable": "Both recognizable would make L decidable by the second row (side by side).",
            "undecidable": "True, but it says too little. Use the second row to decide whether L̄ is even recognizable.",
          },
        },
        more: "This row is the one students miss. HALT is recognizable but not decidable, so the complement of HALT is not RE. Recognizable languages are not closed under complement.",
      },
      // 36
      {
        title: "Exam card: complements",
        board: examCard({
          question: "Contest 2 Set B Q7 and Q10 (1 mark each): “If L is decidable, its complement is…” and “L and L̄ both recognizable implies…”.",
          recipe: ["L decidable ⇒ L̄ decidable: swap q_accept and q_reject.", "L and L̄ recognizable ⇒ L decidable: run both, one step each.", "L recognizable, undecidable ⇒ L̄ not recognizable.", "L recognizable alone ⇒ nothing about L̄."],
          layout: "One line with the reason: “L decidable ⇒ L̄ decidable: swap the accept and reject states; every run still halts with the flipped answer.”",
          traps: ["Claiming recognizable languages are closed under complement.", "Calling the complement of HALT recognizable.", "Running the two recognizers one after the other instead of alternately."],
        }),
        caption: "Every complement answer rests on <span class=\"is-evidence\">swap, or run side by side</span>. Write the <span class=\"is-focus\">answer layout</span>: the fact plus its one-line reason.",
      },
      // ---------- 10 · The halting problem ----------
      // 37
      {
        title: "The halting problem",
        board: board(p('<code>HALT = { (M, w) : M halts on input w }</code>') +
          p('Recognizable: simulate M on w, accept if it halts', 'is-evidence') +
          p('Decidable? <strong>No TM always answers correctly</strong>', 'is-focus') +
          p('Universal TM U: program M and data w both on its tapes · <code>L<sub>u</sub> = {(M, w) : M accepts w}</code>')),
        caption: "Simulating M on w <span class=\"is-evidence\">answers yes when M halts</span>, but it loops when M loops. So <span class=\"is-focus\">HALT is RE but not recursive</span>, just like L<sub>u</sub>.",
        more: "Given any program M and input w, will M eventually halt on w? Contest 2 Set B Q2: the halting problem asks whether a program eventually halts on a given input.",
      },
      // 38
      {
        title: "The diagonal story: build the contrarian D",
        board: board(p('<strong>Suppose</strong> a decider H exists: H(M, w) = “halts” or “loops”, and H itself always halts.', 'is-evidence') +
          p('Build D on input ⟨M⟩ (a program’s own code):') +
          p('run H(M, ⟨M⟩) &nbsp; → “halts” ⇒ D <strong>loops forever</strong> &nbsp; · &nbsp; “loops” ⇒ D <strong>halts</strong>', 'is-focus')),
        caption: "<span class=\"is-evidence\">Suppose a decider H exists</span> that always halts with “halts” or “loops”. Build <span class=\"is-focus\">D</span>, which runs H on a program and its own code and does the opposite.",
        keep: '<p><strong>D on ⟨M⟩:</strong> run H(M, ⟨M⟩); “halts” ⇒ loop forever; “loops” ⇒ halt</p>',
        more: "This is a proof by contradiction. Building D is easy if H exists; the contradiction comes next.",
      },
      // 39
      {
        title: "Feed D its own code",
        board: board(table(['H(D, ⟨D⟩) says', 'so D on ⟨D⟩', 'H was'], [
          ['“halts”', ['loops forever', 'is-evidence'], ['wrong', 'is-clash']],
          [['“loops”', 'is-hidden'], 'halts', ['wrong', 'is-clash']],
        ]) + p('Both cases fail, so <strong>H cannot exist</strong>. HALT is undecidable.', 'is-focus')),
        caption: "Whatever H predicts about D on its own code, <span class=\"is-evidence\">D does the opposite</span>, so H is wrong in both rows. Both cases contradict, so <span class=\"is-focus\">H cannot exist</span> and HALT is undecidable.",
        predict: {
          prompt: "If D halts on ⟨D⟩, what must H(D, ⟨D⟩) have said?",
          options: ["“loops”, so H was wrong, because D halted", "“halts”, and H was right", "H never answered", "Nothing; D ignores H"],
          correct: 0,
          explain: "D halts only when H predicts “loops”, so H predicted “loops” about a run that halted, which contradicts H being a decider.",
          wrong: {
            1: "Row 1: when H says “halts”, D deliberately loops forever. So D could not have halted after that answer.",
            2: "H is a decider by assumption, so it always answers.",
            3: "The kept rule shows D's only job: run H and do the opposite.",
          },
        },
        more: "This is the same self-disagreement as her party analogy: a person who shakes hands with everyone who does not shake their own hand.",
      },
      // 40
      {
        title: "The diagonal language L_d is not even RE",
        board: board(p('<code>L<sub>d</sub> = { wᵢ : Mᵢ does not accept wᵢ }</code>', 'is-evidence') +
          p('Suppose L(Mᵢ) = L<sub>d</sub>. Is wᵢ in L<sub>d</sub>?') +
          p('yes ⇒ Mᵢ accepts wᵢ ⇒ wᵢ ∉ L<sub>d</sub>', 'is-clash') +
          p('no ⇒ Mᵢ does not accept wᵢ ⇒ wᵢ ∈ L<sub>d</sub>', 'is-clash') +
          p('So no TM recognizes L<sub>d</sub>: it is <strong>non-RE</strong>', 'is-focus')),
        caption: "<span class=\"is-evidence\">L<sub>d</sub></span> collects the codes wᵢ whose machine Mᵢ does not accept wᵢ. Any machine for it disagrees with itself on its own code, so <span class=\"is-focus\">L<sub>d</sub> is non-RE</span>.",
        keep: '',
        more: "List every TM as M₁, M₂, … with code w₁, w₂, …. Non-RE means not even a yes-detector exists (Lecture 23 p. 2).",
      },
      // 41
      {
        title: "Exam card: the halting problem",
        board: examCard({
          question: "Contest 2 Set B Q2 (1 mark): “The halting problem asks…”. Likely short answer: “State the halting problem and explain why it is undecidable.”",
          recipe: ["HALT = {(M, w) : M halts on w}.", "Assume a decider H for HALT.", "Build D(⟨M⟩): if H(M, ⟨M⟩) = halts, loop; else halt.", "Run D on ⟨D⟩: halts ⇒ loops; loops ⇒ halts.", "Contradiction either way, so no H exists.", "HALT is RE (simulate) but undecidable."],
          layout: "The set definition, then the six-line D argument ending “contradiction either way, so H does not exist”.",
          traps: ["Calling HALT non-RE: simulation recognizes it.", "Letting D do the same as H instead of the opposite.", "Forgetting to feed D its own code ⟨D⟩."],
        }),
        caption: "The proof turns on <span class=\"is-evidence\">D doing the opposite of H</span>. Write the <span class=\"is-focus\">answer layout</span>: the set, then the six-line contradiction.",
      },
      // ---------- 11 · Reductions: known-hard to new ----------
      // 42
      {
        title: "Reduction: convert, then ask someone else",
        board: board(p('<strong>P₁ ≤ P₂</strong>: an always-halting converter turns every instance of P₁ into an instance of P₂', 'is-focus') +
          p('yes ↦ yes &nbsp;·&nbsp; no ↦ no', 'is-evidence') +
          p('“Find my way in a new city” (P₁) → “type the address into a map app” (P₂)')),
        caption: "The converter must <span class=\"is-evidence\">keep every answer</span>, yes to yes and no to no, and must itself always halt. Then <span class=\"is-focus\">P₁ ≤ P₂</span> means a P₂ solver would also solve P₁.",
        more: "The converter solves nothing on its own. It only passes the work on, like typing an address into a map app (Lecture 25 p. 1).",
      },
      // 43
      {
        title: "Direction: known-hard ≤ new",
        board: board(p('Read <code>P₁ ≤ P₂</code> as “P₁ is no harder than P₂”') +
          p('(a) P₁ undecidable ⇒ P₂ undecidable &nbsp;·&nbsp; (b) P₁ non-RE ⇒ P₂ non-RE', 'is-evidence') +
          p('To prove X undecidable from HALT, show ' + span('is-hidden is-focus', 'HALT ≤ X'))),
        caption: "Theorem (a) says <span class=\"is-evidence\">P₁ undecidable ⇒ P₂ undecidable</span> when P₁ ≤ P₂. Decide which side the known-impossible problem must sit on to <span class=\"is-focus\">prove X undecidable</span>.",
        predict: {
          prompt: "You want to prove a new problem X undecidable using HALT. Type the reduction you show (use ≤ or <=).",
          answer: ["HALT ≤ X", "HALT <= X", "HALT reduces to X"],
          explain: "Known-hard ≤ new: a decider for X would then decide HALT, which is impossible.",
          hint: "Theorem (a): the known-undecidable problem is P₁, on the left.",
          wrong: {
            "X ≤ HALT": "X ≤ HALT says X is no harder than HALT. That gives no lower bound on X.",
            "X <= HALT": "X ≤ HALT says X is no harder than HALT. That gives no lower bound on X.",
            "X reduces to HALT": "Reducing X to a hard problem shows nothing about X being hard.",
          },
        },
        more: "If I could lift this car, I could lift this bike by putting it in the car; the bike is known impossible, so the car is too. Purana mushkil problem → naya problem. From L<sub>u</sub> or HALT for undecidable; from L<sub>d</sub> for non-RE.",
      },
      // 44
      {
        title: "The written reduction proof template",
        board: board('<ol><li>Known: P₁ (L<sub>u</sub> or HALT) is undecidable.</li>' +
          '<li>Assume a decider D₂ for P₂.</li><li class="is-focus">Converter: from an instance x of P₁, build f(x) of P₂ (always halts).</li>' +
          '<li class="is-evidence">Show x is yes ⇔ f(x) is yes.</li><li>“Compute f(x), run D₂” decides P₁: contradiction.</li>' +
          '<li>So P₂ is undecidable (P₁ ≤ P₂).</li></ol>'),
        caption: "The marks sit in a converter that <span class=\"is-focus\">always halts</span> and in <span class=\"is-evidence\">the answer kept in both directions</span>. Every reduction proof fits this six-line shape.",
        more: "No past paper has asked for a reduction proof yet, so treat it as a possible long answer.",
      },
      // 45
      {
        title: "Worked reduction: L_u ≤ HALT",
        board: board(p('Given (M, w), build M′: on input x, run M on x; <strong>accept → halt</strong>, <strong>reject → loop forever</strong>. Output (M′, w).') +
          table(['M on w', 'M′ on w'], [['accepts', 'halts'], ['rejects', 'loops'], ['loops', 'loops']], { 0: 'is-evidence', 1: 'is-focus' }) +
          p('(M, w) ∈ L<sub>u</sub> ⇔ (M′, w) ∈ HALT', 'is-hidden')),
        caption: "M′ is built so that <span class=\"is-evidence\">accept becomes halt</span> and <span class=\"is-focus\">reject becomes a loop</span>. Building M′ only edits text, so the converter always halts.",
        predict: {
          prompt: "Why does M′ loop when M rejects?",
          options: [
            "So that M′ halts exactly when M accepts",
            "Because rejecting is the same as looping",
            "To make the converter run forever",
            "Because HALT only accepts machines that loop",
          ],
          correct: 0,
          explain: "Then “M′ halts on w” is a yes exactly when “M accepts w” is a yes, so the answers line up in both directions.",
          wrong: {
            1: "In the rejects row M halts; M′ changes that halt into a loop on purpose.",
            2: "The converter only writes M′'s code. It never runs M, so it always halts.",
            3: "HALT contains the pairs where the machine halts, as in the accepts row.",
          },
        },
        more: "A HALT decider would now decide L<sub>u</sub>, which is impossible. This is a new write-up of the Lecture 23/25 method.",
      },
      // 46
      {
        title: "Exam card: a reduction proof",
        board: examCard({
          question: "Likely long answer (not yet asked): “Prove P₂ undecidable by reduction from L<sub>u</sub> or HALT.”",
          recipe: ["Pick a known undecidable P₁ (L<sub>u</sub> or HALT).", "Give an always-halting converter x ↦ f(x).", "Prove x ∈ P₁ ⇔ f(x) ∈ P₂, both directions.", "A decider for P₂ would decide P₁: contradiction.", "Write “P₁ ≤ P₂, so P₂ is undecidable”."],
          layout: "Known P₁ · converter f · x ∈ P₁ ⇔ f(x) ∈ P₂ · contradiction · “P₁ ≤ P₂”.",
          traps: ["Reducing the wrong way: new ≤ known-hard proves nothing.", "A converter that runs M, which may loop.", "Proving only one direction of the ⇔."],
        }),
        caption: "A reduction scores on <span class=\"is-evidence\">known-hard ≤ new</span> and an always-halting converter. Write the <span class=\"is-focus\">answer layout</span> in five short lines.",
      },
      // ---------- 12 · Rice's theorem ----------
      // 47
      {
        title: "Rice's theorem",
        board: board(p('<strong>Every nontrivial property of RE languages is undecidable.</strong>', 'is-focus') +
          p('<strong>Property</strong>: a yes/no question about the language L(M) a TM accepts', 'is-evidence') +
          p('<strong>Nontrivial</strong>: true for some RE languages, false for others')),
        caption: "Rice covers <span class=\"is-evidence\">questions about L(M)</span>, what the machine accepts, such as emptiness or finiteness. If such a question is nontrivial, <span class=\"is-focus\">no algorithm answers it for all machines</span>.",
        more: "Examples: is L(M) empty, finite, regular, does it contain 101 (Lecture 25 pp. 2–3). Judge a book by its cover (pages, font) easily; no machine can judge what every story means.",
      },
      // 48
      {
        title: "Does Rice apply? A three-question check",
        board: board(table(['Question about M', 'Rice?', 'Why'], [
          ['Is L(M) empty? finite? regular?', '<strong>Yes</strong> → undecidable', ['semantic, nontrivial', 'is-evidence']],
          ['Does M accept 101?', '<strong>Yes</strong> → undecidable', 'semantic, nontrivial'],
          ['Does M have more than 10 states?', ['No → decidable', 'is-hidden'], 'syntactic: count them'],
          ['Does M have a rule that moves left?', 'No → decidable', 'syntactic: read the rules'],
          ['Is L(M) recursively enumerable?', 'No', 'trivial: true for every M'],
        ], { 2: 'is-focus' })),
        caption: "Rice applies only when a question is <span class=\"is-evidence\">semantic and nontrivial</span>, both yes. A question about <span class=\"is-focus\">how M is written</span>, such as its state count, is syntactic.",
        predict: {
          prompt: "“Does M have more than 10 states?” Type decidable or undecidable.",
          answer: "decidable",
          explain: "Rice only covers properties of L(M). Counting states reads the machine's description and always halts.",
          hint: "Is the question about L(M), or about M's table?",
          wrong: {
            "undecidable": "Nontrivial is not enough: Rice needs a property of L(M). Counting states is syntactic, as the “Why” column says.",
          },
        },
        more: "Undecidable does not mean no single program can be analysed. It means no algorithm works for every program.",
      },
      // 49
      {
        title: "Exam card: Rice's theorem",
        board: examCard({
          question: "Likely short answer: “State Rice's theorem. Does it apply to ‘Is L(M) finite?’ and to ‘Does M have more than 4 states?’”",
          recipe: ["Statement: every nontrivial property of RE languages is undecidable.", "Ask: is it about L(M), the behaviour (semantic)?", "Ask: is it nontrivial, true for some TMs and false for others?", "Both yes ⇒ undecidable by Rice; else Rice does not apply."],
          layout: "The statement, then one line per property: “semantic? nontrivial? ⇒ verdict”.",
          traps: ["Applying Rice to a syntactic question such as the state count.", "Missing a trivial property such as “Is L(M) RE?”.", "Reading undecidable as “no program can ever be analysed”."],
        }),
        caption: "The verdict rests on <span class=\"is-evidence\">semantic and nontrivial</span>. Write the <span class=\"is-focus\">answer layout</span>: the statement, then one check line per property.",
      },
      // ---------- 13 · What compilers cannot know ----------
      // 50
      {
        title: "Static analysis: structure yes, behaviour no",
        board: board(table(['Check', 'About', 'In general'], [
          ['lexing (regular), parsing (CFG)', 'the text', 'decidable'],
          ['type checking, declared variables', 'the text', 'decidable'],
          ['is line 50 reachable?', 'the run', ['undecidable', 'is-hidden is-focus']],
          ['can this pointer be null? divide by zero?', 'the run', 'undecidable'],
          ['do two programs give the same output?', 'the run', 'undecidable'],
        ]) + p('<code>P(x); line50: print("done");</code> &nbsp; line 50 reached ⇔ P halts on x', 'is-evidence')),
        caption: "In the two-line program, <span class=\"is-evidence\">line 50 runs exactly when P halts on x</span>. Decide whether a perfect <span class=\"is-focus\">reachability checker</span> can exist.",
        predict: {
          prompt: "“Is line 50 reachable?” for every program: type decidable or undecidable.",
          answer: "undecidable",
          explain: "A checker that always answered correctly would decide whether P halts on x, so reachability is undecidable in general.",
          hint: "Line 50 runs exactly when P(x) halts.",
          wrong: {
            "decidable": "A perfect checker would tell whether P halts on x, which the evidence line shows is the halting problem.",
          },
        },
        more: "Static analysis studies a program without running it. Checks about its text are decidable. Checks about its behaviour are semantic, so Rice applies, because programs ≡ TMs.",
      },
      // 51
      {
        title: "Play safe: false alarms, never missed errors",
        board: board(p('Answers: <strong>definitely safe</strong> · <strong>definitely buggy</strong> · <strong>don’t know</strong>', 'is-evidence') +
          p('Sound / conservative: when unsure, ' + span('is-hidden', 'say “maybe a problem”'), 'is-focus') +
          p('Smoke detector that beeps for toast: fine') + p('Silent in a real fire', 'is-clash')),
        caption: "An analyser may answer <span class=\"is-evidence\">“don't know”</span> and must choose which way to err. A <span class=\"is-focus\">sound</span> analyser never gives an unproved “safe” answer.",
        predict: {
          prompt: "An analyser cannot prove whether a pointer can be null. A sound analyser reports…",
          options: ["“Maybe null” (a possible false alarm)", "“Never null”, to avoid noise", "Nothing; it skips the check", "It runs the program on every input"],
          correct: 0,
          explain: "Sound means never claiming safety it cannot prove; the cost is a false alarm, never a missed bug.",
          wrong: {
            1: "That is the “silent in a real fire” line: it could hide a real bug.",
            2: "Silence counts as “safe”, the dangerous side of the smoke detector.",
            3: "Inputs are infinite and runs can loop, so this cannot finish.",
          },
        },
        more: "Exact answers are impossible, so analysers approximate. A sound analyser accepts some false alarms but misses no real errors. The undecidability hides in “don't know” (Lecture 25 p. 4).",
      },
      // 52
      {
        title: "No perfect optimizer exists",
        board: board(table(['Layer', 'Meaning', 'Examples'], [
          ['1. Undecidable', 'exact answers about behaviour do not exist (Rice)', 'smallest equivalent program, perfect dead-code removal'],
          ['2. Intractable', 'exact answers exist but are too slow (NP-hard)', 'register allocation (graph colouring), instruction scheduling'],
          ['3. Missing information', 'the compiler sees the code, not the run-time input', 'which branch is hot'],
        ], { 0: 'is-evidence', 1: 'is-focus' }) + p('Compilers are <strong>sound but incomplete</strong>: never unsafe, some safe changes missed.')),
        caption: "Keeping behaviour the same is <span class=\"is-evidence\">a semantic question</span>, so no compiler always produces the best program. <span class=\"is-focus\">Register allocation</span> is different: intractable, slow but solvable, not undecidable.",
        more: "Compilers change code only when they can prove it safe. Halting is undecidable: no algorithm at all.",
      },
      // 53
      {
        title: "Heuristics, testing and phase ordering",
        board: board(p('<code>int debug = 0; if (debug) log("x");</code>', 'is-evidence') +
          p('Dead-code elimination first: keeps the call (debug is a variable)', 'is-done') +
          p('Constant propagation first: <code>if (0) log("x")</code> → dead-code elimination removes it', 'is-focus') +
          p('Heuristics (biggest suitcase item first) · time limits · regression, differential (-O0 vs -O2) and fuzz testing')),
        caption: "Because <span class=\"is-evidence\">debug is a variable</span>, dead-code elimination run first keeps the call. Run <span class=\"is-focus\">constant propagation first</span> and the if (0) lets dead-code elimination remove it.",
        more: "Because perfect answers are out of reach, compilers use heuristics, time limits and testing instead of proofs. The order of passes matters too (Lecture 25 p. 6).",
      },
      // 54
      {
        title: "The block on one page",
        board: board(table(['Idea', 'One line to write'], [
          ['TM', 'tape stores symbols; head writes or moves; finite states'],
          ['Configuration', '(state, tape, head) · underline the scanned symbol · ⊢ one step'],
          ['Outcomes', 'accept, reject (halt) or loop · loop ≠ reject'],
          ['Variants, Church–Turing', 'same power · algorithm = TM (a thesis)'],
          ['Decidable / recognizable', 'always halts / may loop on non-members'],
          ['Complement', 'decidable closed; L and L̄ RE ⇔ L decidable'],
          ['HALT', 'RE, undecidable: D does the opposite on ⟨D⟩'],
          ['Reduction', 'known-hard ≤ new'],
          ['Rice', 'nontrivial semantic ⇒ undecidable'],
          ['Compilers', 'conservative: sound but incomplete'],
        ]) + p('Contest 2: 1-mark MCQs and a 5-mark match, all at this level', 'is-evidence') +
          p('Next: the practice questions, then the blank-page paper', 'is-focus')),
        caption: "Contest 2 asked this block as <span class=\"is-evidence\">1-mark MCQs and a 5-mark match</span>, all at this definition level. Learn the ten lines, then go on to <span class=\"is-focus\">practice and the blank-page paper</span>.",
      },
      // 55
      {
        title: "Exam card: limits of compilers",
        board: examCard({
          question: "Likely short answer (Lecture 25): “Why can't a compiler optimize perfectly or be a perfect static analyser?”",
          recipe: ["Behaviour questions are semantic, so Rice makes them undecidable.", "Example: line 50 reachable ⇔ P halts on x.", "Three layers: undecidable, intractable (NP-hard), missing run-time information.", "So analysers are sound (conservative): false alarms, never missed errors.", "Compilers use heuristics, testing and pass ordering instead."],
          layout: "Three layers with one example each, then “so compilers are sound but incomplete”.",
          traps: ["Calling register allocation undecidable: it is NP-hard.", "Reading sound as “no false alarms”: it means no missed errors.", "Saying undecidable means no program can be analysed."],
        }),
        caption: "The answer rests on <span class=\"is-evidence\">behaviour is semantic, so Rice applies</span>. Write the <span class=\"is-focus\">answer layout</span>: three layers with an example each, then sound but incomplete.",
      },
    ],
    checks: [
      {
        skill: "Name the TM component that stores symbols",
        step: 3,
        prompt: "Which component of a Turing machine holds the input, the scratch work and the answer?",
        options: ["Tape", "Head", "State register", "Transition function"],
        correct: 0,
        feedback: "The tape stores one symbol per cell. The head only points at a cell, and the state register only stores the current state (Contest 2 Set A Q2).",
      },
      {
        skill: "Apply one transition",
        step: 15,
        prompt: "Use the swap machine. The configuration is <code>(q0, ▷a<u>b</u>a)</code>. Which configuration comes next?",
        options: ["(q1, ▷a<u>a</u>a)", "(q1, ▷aa<u>a</u>)", "(q0, ▷ab<u>a</u>)", "(q1, ▷a<u>b</u>a)"],
        correct: 0,
        feedback: "Find row (q0, b): it gives (q1, a), a write. Replace the scanned b with a and keep the head on the same cell.",
      },
      {
        skill: "Trace a whole run",
        step: 20,
        prompt: "Run the swap machine on <code>▷ab</code> with the head on the a. Type the tape between <code>▷</code> and the first <code>⊔</code> when it halts.",
        correct: ["ba"],
        ignoreCase: true,
        feedback: "(q0, ▷<u>a</u>b) ⊢ (q1, ▷<u>b</u>b) ⊢ (q0, ▷b<u>b</u>) ⊢ (q1, ▷b<u>a</u>) ⊢ (q0, ▷ba<u>⊔</u>) ⊢ (h, ▷ba<u>⊔</u>). Five steps; every symbol flipped.",
        help: "<p>Pairs of steps: q0 writes the opposite letter, q1 moves right. Stop when q0 sees ⊔.</p>",
      },
      {
        skill: "Define a configuration",
        step: 10,
        prompt: "What constitutes a single configuration of a Turing machine during computation?",
        options: [
          "The set of all states and the tape alphabet",
          "The compiled code of the transition function",
          "The current state, the current tape contents and the current head position",
          "The memory addresses of the accept and reject states",
        ],
        correct: 2,
        feedback: "A configuration is a snapshot of one moment: state, tape and head position, written like (q1, ▷bb<u>a</u>bba) (Contest 2 Set B Q6).",
      },
      {
        skill: "Tell looping from rejecting",
        step: 24,
        prompt: "Her Example 3 has δ(q0, a) = (q0, ←), δ(q0, ⊔) = (h, ⊔), δ(q0, ▷) = (q0, →). On <code>▷aaaa</code> with the head on the first a, which is true?",
        options: [
          "It loops forever, so aaaa is not accepted, but it was not rejected either",
          "It rejects, because it never reaches h",
          "It halts after four steps",
          "It accepts, because it never says no",
        ],
        correct: 0,
        feedback: "It bounces between ▷ and the first a forever. A loop never halts, so it neither accepts nor rejects. Rejecting needs a halt.",
      },
      {
        skill: "Know what variants change",
        step: 27,
        prompt: "Which statement about a nondeterministic TM is correct?",
        options: [
          "It recognizes exactly the same languages as a deterministic TM; simulation may take 2^O(t) time",
          "It can decide the halting problem by guessing",
          "It recognizes strictly more languages than a one-tape TM",
          "It always halts",
        ],
        correct: 0,
        feedback: "Multi-tape and nondeterministic TMs have the same computability as a standard TM. They change speed only (O(t²) and 2^O(t) simulations).",
      },
      {
        skill: "Define recognizable",
        step: 30,
        prompt: "A language is recognizable if a Turing machine:",
        options: ["Halts on every input", "Accepts members but may loop on non-members", "Rejects every non-member immediately", "Uses multiple tapes"],
        correct: 1,
        feedback: "A recognizer accepts every member; on a non-member it may reject or loop. “Halts on every input” defines a decider (Contest 2 Set B Q5).",
      },
      {
        skill: "Use the complement facts",
        step: 34,
        prompt: "Select every valid conclusion.",
        options: [
          "L decidable ⇒ L̄ decidable",
          "L and L̄ both recognizable ⇒ L decidable",
          "L recognizable ⇒ L̄ recognizable",
          "L decidable ⇒ L̄ is only recognizable, not decidable",
        ],
        correct: [0, 1],
        feedback: "Swap accept and reject for the first. Run the two recognizers side by side for the second. Recognizable languages are not closed under complement, because a loop survives the swap (Set B Q7 and Q10).",
      },
      {
        skill: "Classify a complement",
        step: 35,
        prompt: "HALT is recognizable but undecidable. Where does the complement of HALT belong?",
        options: ["Decidable", "Recognizable but undecidable", "Not recognizable (non-RE)", "Regular"],
        correct: 2,
        feedback: "If the complement were recognizable, HALT and its complement would both be recognizable, so HALT would be decidable. It is not, so the complement is non-RE.",
      },
      {
        skill: "Follow the diagonal argument",
        step: 39,
        prompt: "In the proof that HALT is undecidable, D runs H(M, ⟨M⟩). What does D do when H answers “halts”?",
        options: ["D loops forever", "D halts", "D accepts M", "D calls H again on ⟨D⟩"],
        correct: 0,
        feedback: "D always does the opposite of H's prediction. Feeding D its own code makes both answers of H wrong, so H cannot exist.",
      },
      {
        skill: "Get the reduction direction right",
        step: 43,
        prompt: "To prove a new problem X undecidable, you know L<sub>u</sub> is undecidable. Which do you show?",
        options: ["L_u ≤ X", "X ≤ L_u", "X ≤ L_d", "Either direction"],
        correct: 0,
        feedback: "Known-hard ≤ new: an always-halting converter from L_u instances to X instances. Then a decider for X would decide L_u.",
      },
      {
        skill: "Build the converter in a reduction",
        step: 45,
        prompt: "In L<sub>u</sub> ≤ HALT, the converter turns (M, w) into (M′, w). What must M′ do when M rejects?",
        options: ["Loop forever", "Halt and accept", "Halt and reject", "Run H"],
        correct: 0,
        feedback: "M′ must halt exactly when M accepts. If M′ halted on a reject, a “halts” answer could come from a non-member of L_u.",
      },
      {
        skill: "Apply Rice's theorem",
        step: 48,
        prompt: "Select every question that Rice's theorem shows undecidable.",
        options: [
          "Is L(M) empty?",
          "Does M have exactly 7 states?",
          "Is L(M) regular?",
          "Is L(M) recursively enumerable?",
          "Does M accept the string 101?",
        ],
        correct: [0, 2, 4],
        feedback: "Rice needs a semantic (about L(M)) and nontrivial property. State count is syntactic. “Is L(M) RE?” is true for every M, so it is trivial.",
      },
      {
        skill: "Explain a static-analysis limit",
        step: 51,
        prompt: "Why do compilers sometimes warn about a null pointer that can never actually be null?",
        options: [
          "Exact null-checking is undecidable, so a sound analyser says “maybe” when it cannot prove safety",
          "The compiler did not run the type checker",
          "Null checking is NP-hard, so it times out",
          "The warning is a parser error",
        ],
        correct: 0,
        feedback: "Behavioural questions are semantic, so Rice makes them undecidable. Sound analysers accept false alarms so that no real error is missed.",
      },
      {
        skill: "Separate undecidable from intractable",
        step: 52,
        prompt: "Which compiler task is <em>intractable</em> (NP-hard) rather than undecidable?",
        options: ["Optimal register allocation", "Finding the smallest equivalent program", "Deciding whether line 50 is reachable", "Deciding whether two programs always give the same output"],
        correct: 0,
        feedback: "Register allocation is graph colouring: an exact answer exists but is too slow. The other three ask about behaviour, so no algorithm exists at all.",
      },
      {
        skill: "Match the column (Contest 2 style)",
        step: 54,
        prompt: "<p>Match each item with its property. Type five digits for A to E in order, e.g. <code>12345</code>.</p>" +
          "<p>A. Decider &nbsp; B. Nondeterministic TM &nbsp; C. Halting problem &nbsp; D. Reduction P₁ ≤ P₂ &nbsp; E. Church–Turing thesis</p>" +
          "<p>1. Converts instances keeping yes/no answers &nbsp; 2. Halts on every input &nbsp; 3. Asks whether computation terminates &nbsp; 4. Any algorithm can be carried out by a TM &nbsp; 5. Same computability as a deterministic TM</p>",
        correct: ["25314", "2,5,3,1,4", "A2B5C3D1E4", "A-2,B-5,C-3,D-1,E-4", "A2,B5,C3,D1,E4"],
        ignoreCase: true,
        feedback: "A–2 (decider halts always), B–5 (same power), C–3 (termination), D–1 (answer-preserving converter), E–4 (thesis about algorithms).",
      },
    ],
    paper: {
      prompt: '<p>On a blank page (10 practice marks). M = (K, Σ, δ, q0, {y, n}) with K = {q0, q1, y, n} and Σ = {a, b, x, ⊔, ▷}. Each step writes or moves.</p>' +
        table(['q', 'σ', 'δ(q, σ)'], [
          ['q0', '▷', '(q0, →)'], ['q0', 'a', '(q1, x)'], ['q0', 'b', '(n, b)'], ['q0', '⊔', '(y, ⊔)'], ['q1', 'x', '(q0, →)'],
        ]) +
        '<ol><li>Write the full sequence of configurations for input <code>▷aab</code>, head on <code>▷</code>. Underline the scanned symbol and say whether M accepts. (3)</li>' +
        '<li>What is L(M)? Is M a decider? Give a reason. (1)</li>' +
        '<li>Define recognizable and decidable languages. If L is decidable, what can you say about L̄, and why? (2)</li>' +
        '<li>State the halting problem and sketch why it is undecidable. (2)</li>' +
        '<li>State Rice\'s theorem. Does it apply to “Is L(M) finite?” and to “Does M have more than 4 states?”. What does this mean for dead-code elimination? (2)</li></ol>',
      solution: '<p><strong>1 · Trace (3 marks)</strong> (new example, checked by simulation)</p>' +
        '<pre>   (q0, <u>▷</u>aab)\n⊢M (q0, ▷<u>a</u>ab)    δ(q0,▷) = (q0,→)\n⊢M (q1, ▷<u>x</u>ab)    δ(q0,a) = (q1,x)\n⊢M (q0, ▷x<u>a</u>b)    δ(q1,x) = (q0,→)\n' +
        '⊢M (q1, ▷x<u>x</u>b)    δ(q0,a) = (q1,x)\n⊢M (q0, ▷xx<u>b</u>)    δ(q1,x) = (q0,→)\n⊢M (n,  ▷xx<u>b</u>)    δ(q0,b) = (n,b)</pre>' +
        '<p>1 mark for the step off ▷ and the first write without moving. 1 mark for the alternating write/move rows with the underline in the right cell. 1 mark for halting in n: <strong>M rejects aab</strong>.</p>' +
        '<p><strong>2 · L(M) (1 mark)</strong> L(M) = a* (only a\'s, including ε). Every run halts: each pair of steps moves right, and it stops at the first b (n) or ⊔ (y). So M is a decider and a* is decidable.</p>' +
        '<p><strong>3 · Definitions (2 marks)</strong> Recognizable (RE): some TM accepts every member; on non-members it may reject or loop (1/2). Decidable (recursive): some TM halts on every input, accepting members and rejecting the rest (1/2). L decidable ⇒ L̄ decidable: swap the accept and reject states; every run still halts with the flipped answer (1).</p>' +
        '<p><strong>4 · Halting problem (2 marks)</strong> HALT = {(M, w) : M halts on w}: given any program and input, decide whether it eventually halts (1/2). Suppose a decider H exists. Build D(⟨M⟩): if H(M, ⟨M⟩) = halts, loop forever; else halt. Run D on ⟨D⟩: if it halts, H said halts, so it loops; if it loops, H said loops, so it halts. Contradiction either way, so H does not exist (1½).</p>' +
        '<p><strong>5 · Rice (2 marks)</strong> Every nontrivial property of RE languages (of L(M)) is undecidable (1/2). “L(M) finite?” is semantic and nontrivial → undecidable (1/2). “More than 4 states?” is syntactic → decidable by counting; Rice does not apply (1/2). “Is this code ever reached?” is a semantic property (it reduces from HALT), so a compiler can only remove code it <em>proves</em> dead: sound but incomplete (1/2).</p>',
    },
  };
})();
