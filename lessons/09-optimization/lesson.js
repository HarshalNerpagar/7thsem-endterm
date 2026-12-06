(() => {
  "use strict";

  // Block 10 · Optimization, complexity and testing.
  // Content source: subjects/compiler-design/notes/10-optimization.md.
  // The running TAC listing and the peephole listing are new examples built on
  // The Compiler Notebook §5.11. The debug example is Lecture 25 p. 6.
  // Authoring rules: docs/lesson-brief.md and research/ux-council/unified-spec.md §5 and §8.
  // Typed answers (96, if 0 goto L1, k = 12, return 96, SLL R2, R1, 3, 4) were re-checked by script
  // against the notes' Example 2 and Example 4.

  const board = (content) => '<div class="study-diagram">' + content + '</div>';
  const c = (text, cls) => cls ? '<code class="' + cls + '">' + text + '</code>' : '<code>' + text + '</code>';
  const span = (cls, text) => '<span class="' + cls + '">' + text + '</span>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((p) => '<div>' + p + '</div>').join('') + '</div>';
  const flow = (items) => '<div class="study-flow">' + items.map((item) => Array.isArray(item)
    ? '<span class="' + item[1] + '">' + item[0] + '</span>' : '<span>' + item + '</span>').join('') + '</div>';
  // A cell is a string or [value, class].
  const cell = (value, tag, attrs = '') => Array.isArray(value)
    ? '<' + tag + attrs + ' class="' + value[1] + '">' + value[0] + '</' + tag + '>'
    : '<' + tag + attrs + '>' + value + '</' + tag + '>';
  const table = (headers, records) =>
    '<table><thead><tr>' + headers.map((name) => '<th scope="col">' + name + '</th>').join('') +
    '</tr></thead><tbody>' + records.map(([name, ...cells]) =>
      '<tr>' + cell(name, 'th', ' scope="row"') + cells.map((value) => cell(value, 'td')).join('') + '</tr>').join('') +
    '</tbody></table>';
  const callout = (kind, labelText, html) =>
    '<div class="callout callout--' + kind + '"><p class="callout-label">' + labelText + '</p>' + html + '</div>';
  const examCard = ({ question, recipe, layout, traps }) => side(
    callout('exam', 'Exam card', '<p>' + question + '</p><ol>' + recipe.map((r) => '<li>' + r + '</li>').join('') +
      '</ol><p class="is-focus"><strong>Answer layout.</strong> ' + layout + '</p>'),
    callout('trap', 'Top traps', '<ul>' + traps.map((t) => '<li>' + t + '</li>').join('') + '</ul>'),
  );

  // A numbered listing. Row marks: focus (one line), evidence, fresh, done, clash (deleted now).
  // hide: lines whose code cell stays "?" until the predict is answered.
  const listing = (lines, { focus = 0, evidence = [], fresh = [], done = [], clash = [], hide = [], title = '' } = {}) =>
    (title ? '<p><strong>' + title + '</strong></p>' : '') +
    '<table><tbody>' + Object.entries(lines).map(([n, text]) => {
      const number = Number(n);
      const cls = number === focus ? 'is-focus' : evidence.includes(number) ? 'is-evidence'
        : clash.includes(number) ? 'is-clash' : done.includes(number) ? 'is-done' : fresh.includes(number) ? 'is-new' : '';
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th scope="row">(' + n + ')</th><td' +
        (hide.includes(number) ? ' class="is-hidden"' : '') + '><code>' + text + '</code></td></tr>';
    }).join('') + '</tbody></table>';

  const original = {
    1: 'n = 4', 2: 'm = n * 2', 3: 'k = m + n', 4: 'debug = 0', 5: 'if debug goto L1',
    6: 't = k * 8', 7: 'return t', 8: 'L1: print k', 9: 'return 0',
  };
  const after1 = { ...original, 2: 'm = 4 * 2', 3: 'k = m + 4', 5: 'if 0 goto L1' };
  const after2 = { ...after1, 2: 'm = 8' };
  const after4 = { ...after2, 3: 'k = 12' };
  const folded = { ...after4, 6: 't = 96', 7: 'return 96', 8: 'L1: print 12' };

  const peep = {
    1: 'LD   R1, x', 2: 'MUL  R2, R1, 8', 3: 'ST   y, R2', 4: 'LD   R2, y',
    5: 'ADDI R3, R2, 0', 6: 'J    L5', 7: 'L5: ST z, R3',
  };
  const peepShift = { ...peep, 2: 'SLL  R2, R1, 3' };
  const peepDone = { ...peepShift, 7: 'L5: ST z, R2' };

  const handRunKeep = '<p><strong>Hand run</strong>: the original listing returns ' + c('96') +
    '. Every optimized version must return the same value.</p>';
  const classKeep = '<p><strong>Keep in mind</strong>: P ⊆ NP · NP-complete = NP ∩ NP-hard · P = NP is open</p>';

  window.courseLesson = {
    title: "Optimization, complexity and testing",
    intro: "Make code faster or smaller without changing what it computes. Watch one TAC listing shrink to a single line through propagation, folding and dead-code removal, then slide a peephole window over machine code. Finish with why no optimizer can be perfect (P, NP, NP-hard, Rice) and how compilers are tested instead.",
    sources: [
      {
        name: "TOC & Compiler Design Syllabus 2026(1).md",
        detail: "Lines 142–157 list the 15 topics of this block: peephole window, redundant instructions, strength reduction, unreachable and useless dead code, constant folding and propagation and their interaction, P and NP, NP-hardness, heuristics, fundamental limits, phase ordering, per-phase unit tests, regression testing and fuzzing.",
      },
      {
        name: "Lecture 24 - Limits of Compiler Optimization_Part1.pdf",
        detail: "p. 1: P solves quickly, NP checks quickly (Sudoku), NP-complete and NP-hard table, intractable register allocation, n² versus 2ⁿ. p. 2: the P ⊆ NP diagram and key relationships (NP-complete = NP ∩ NP-hard; halting is NP-hard and undecidable; P = NP open).",
      },
      {
        name: "Lecture 24 - Linked notes.png",
        detail: "Handwritten notes of 19/11/26: P = ∪ₖ TIME(nᵏ), PATH ∈ P, every CFL is in P, verifiers and certificates, NP = polynomial-time verifiable, HAMPATH is polynomially verifiable.",
      },
      {
        name: "Lecture 25 - Undecidability and Limits of Compiler Optimization_Part2.pdf",
        detail: "p. 3: Rice's theorem for programs (“is this line ever reached?” is undecidable). p. 4: conservative optimizers, smallest equivalent program undecidable. p. 5: NP-hard compiler tasks and the suitcase heuristic. p. 6: three layers of limits, sound but incomplete, phase ordering with int debug = 0; if (debug) log(\"x\"), the pipeline. p. 7: regression, differential testing, fuzzing, Csmith, C-Reduce, sanitizers.",
      },
      {
        name: "Lecture 26 - Code Generation Back End.pdf",
        detail: "p. 3: multiply by 2ⁿ becomes a shift left by n (SLL).",
      },
      {
        name: "The Compiler Notebook.html",
        detail: "§5.11: optimisation table, the folding/propagation/DCE chain a = 5 … return e, and the peephole pattern table. §5.12: P vs NP and the growth table. §5.14 Written Q3: the peephole exercise in step 28. Lectures 27–28 on peephole and folding had no uploaded notes, so the running listings are marked as new examples.",
      },
      {
        name: "Assessment evidence",
        detail: "Contest 2 Sets A and B (Nov 2026) asked nothing from this block. Practice therefore uses the Contest 2 format (1-mark MCQs, 2.5-mark one-line puzzles, match-the-column) plus one written before/after question. End-semester weights are unknown.",
      },
    ],
    chapters: [
      // Start times come from the film's rendered timeline (CD_OPTIMIZATION_TIMELINE).
      { title: "What does optimizing mean?", time: 0, step: 1 },
      { title: "Propagate, then fold", time: 84.3, step: 5 },
      { title: "Remove dead code", time: 198.867, step: 13 },
      { title: "Why the order of passes matters", time: 280.3, step: 19 },
      { title: "Peephole: a sliding window", time: 344.533, step: 23 },
      { title: "P, NP and NP-hard", time: 470.2, step: 32 },
      { title: "Why no optimizer is perfect", time: 598.667, step: 39 },
      { title: "Testing the compiler", time: 680.533, step: 44 },
    ],
    steps: [
      // ---------- 1 · What does optimizing mean? ----------
      // 1
      {
        title: "Where optimization happens",
        board: board(flow(['Lexer', 'Parser', 'Semantic check', ['TAC (IR)', 'is-evidence'], ['Optimize TAC', 'is-focus'],
          'Code generation', ['Peephole', 'is-new'], 'Assembler']) +
          '<p>' + c('x = a + b * c') + ' ⇒ ' + c('t1 = b * c') + ' · ' + c('t2 = a + t1') + ' · ' + c('x = t2') + '</p>'),
        caption: "After parsing and checking, the compiler writes " + span('is-evidence', "three-address code (TAC)") + ", one operation per line. " + span('is-focus', "Machine-independent optimization works on that TAC") + ", and peephole optimization later works on the machine instructions.",
        more: "Recap: TAC is the intermediate representation (IR) from the previous block. This block works in two places: machine-independent optimization on the TAC, and peephole optimization on the final machine instructions, just before the assembler [Lecture 25 p. 6].",
      },
      // 2
      {
        title: "Same result, faster or smaller",
        board: board('<h2>Same result · faster or smaller</h2>' +
          '<p>Essay edit: “two plus three” → “five” · delete a paragraph nobody reads</p>' +
          '<p class="is-focus">Changed result = a bug, not an optimization</p>'),
        caption: "To optimize, the code must " + span('is-evidence', "compute exactly the same result") + ", only faster or smaller. A change that alters what the program prints or returns is " + span('is-focus', "a bug, not an optimization") + ".",
        more: "Like editing an essay: shorter, same meaning. Folding is replacing “two plus three” with “five”; dead-code removal is deleting a paragraph nobody will read [Notebook §5.11].",
      },
      // 3
      {
        title: "Run the example by hand first",
        board: board(side(listing(original, { title: 'Running example (new example)', evidence: [4] }),
          '<p><strong>Hand run</strong></p><p>' + c('n = ?') + ', ' + c('m = ?') + ', ' + c('k = ?') + '</p>' +
          '<p>' + c('debug = 0') + ' → jump taken?</p><p>' + c('t = ?') + '</p>' +
          '<p class="is-focus"><strong>returns ' + span('is-hidden', '96') + '</strong></p>')),
        caption: "Line (4) sets " + span('is-evidence', "debug = 0") + ", and L1 is reached only from line (5). Hand-run the listing first, because every optimized version must " + span('is-focus', "return that same value") + ".",
        predict: {
          prompt: "Run the listing by hand. What value does it return?",
          answer: ['96', 'return 96'],
          hint: "Compute n, m and k, then decide whether line (5) jumps.",
          explain: "n = 4, m = 8, k = 12; debug is 0, so the jump to L1 is not taken; t = 12 × 8 = 96 and line (7) returns it.",
          wrong: {
            '0': "Return 0 is in the L1 block, which runs only if debug is non-zero. Line (4) makes debug 0.",
            '12': "12 is k. Line (6) multiplies k by 8 before the return.",
            '8': "8 is m. Keep going: k = m + n, then t = k * 8.",
          },
        },
        more: "This hand run is how you check your own optimization on paper: the final listing must return the same value.",
      },
      // 4
      {
        title: "Exam card: what optimization means",
        board: board(examCard({
          question: "Short answer (predicted; no past paper yet): “What is code optimization? Where do machine-independent and peephole optimization run?”",
          recipe: [
            "Definition: same result, faster or smaller code.",
            "A change in output is a bug, not an optimization.",
            "Machine-independent: on the TAC (IR), after intermediate code generation.",
            "Peephole: on target instructions, after code generation, before the assembler.",
            "Back it with one tiny example: " + c('x = 3 * 4') + " → " + c('x = 12') + ".",
          ],
          layout: "A one-line definition, then the pipeline as an arrow chain with both optimization stages marked.",
          traps: [
            "Saying an optimization may change the output “slightly”.",
            "Placing peephole before code generation.",
            "Skipping the hand run that checks the optimized result.",
          ],
        })),
        caption: "The marks rest on " + span('is-evidence', "the definition: same result, faster or smaller") + ". Then draw " + span('is-focus', "the pipeline with both optimization stages marked") + ".",
      },
      // ---------- 2 · Propagate, then fold ----------
      // 5
      {
        title: "Constant folding",
        keep: handRunKeep,
        board: board('<p>In ' + c('x = 3 * 4') + ', ' + span('is-evidence', 'both operands are constants') + '.</p>' +
          '<p class="is-focus">' + c('x = 3 * 4') + ' ⇒ ' + c('x = 12') + '</p>' +
          '<p class="is-clash">' + c('y = 1 / 0') + ' → do not fold (keep the run-time error)</p>' +
          '<p>Also take care with integer overflow and floating-point rounding.</p>'),
        caption: "In " + c('x = 3 * 4') + ", " + span('is-evidence', "every operand is a known constant") + ". Constant folding " + span('is-focus', "does the arithmetic at compile time") + " and writes " + c('x = 12') + " into the code.",
        more: "Fold only when the result is the same as at run time: leave " + c('1/0') + " alone, and watch integer overflow and floating-point rounding [Notebook §5.11].",
      },
      // 6
      {
        title: "Constant propagation",
        board: board('<p>' + c('a = 5', 'is-evidence') + ' is the only definition of ' + c('a') + ' that reaches the use.</p>' +
          '<p class="is-focus">' + c('b = a * 2') + ' ⇒ ' + c('b = 5 * 2') + ' ⇒ (fold) ' + c('b = 10') + '</p>' +
          '<p><strong>Safe only if</strong> one definition reaches the use: no reassignment in between, and no other path with a different value.</p>' +
          '<p>Copy propagation: after ' + c('x = y') + ', write ' + c('z = y + 1') + ' for ' + c('z = x + 1') + '.</p>'),
        caption: span('is-evidence', "a = 5") + " is the only definition of a reaching the use. Constant propagation " + span('is-focus', "substitutes 5 for a") + ", and folding then gives " + c('b = 10') + ".",
        more: "Like replacing “the number I just said” with the number itself. The related copy propagation uses y in place of x after " + c('x = y') + " [Notebook §5.11].",
      },
      // 7
      {
        title: "Pass 1: propagate n and debug",
        board: board(side(listing(after1, { focus: 5, evidence: [1, 4], fresh: [2, 3], hide: [5] }),
          '<p>' + c('n = 4') + ' is the only definition of ' + c('n') + ' → replace in (2), (3).</p>' +
          '<p>' + c('debug = 0') + ' → replace in (5).</p>')),
        caption: span('is-evidence', "n = 4") + " and " + span('is-evidence', "debug = 0") + " are never reassigned. Propagation " + span('is-focus', "substitutes each constant at every use") + ", changing lines (2), (3) and (5).",
        predict: {
          prompt: "Propagate <code>debug = 0</code>. Write line (5) after the substitution.",
          answer: ['if 0 goto L1'],
          hint: "Replace only the variable debug; the rest of the line stays.",
          explain: "debug has one constant definition, so its use in line (5) becomes 0: if 0 goto L1.",
          wrong: {
            'if debug goto L1': "That is the line before propagation. Line (4) is the only definition of debug, so substitute 0.",
            'if 0 goto L0': "Only the test changes; the jump target stays L1.",
            'goto L1': "The test is not removed by propagation. It becomes the constant 0, and deleting it is a later dead-code step.",
          },
        },
        more: "Write “constant propagation” beside each changed line in an exam answer.",
      },
      // 8
      {
        title: "Pass 2: fold m",
        board: board(side(listing(after2, { focus: 2, done: [1, 4] }),
          '<p>(2) ' + c('m = 4 * 2', 'is-evidence') + ' → ' + c('m = 8') + ' (fold)</p>' +
          '<p>(3) after one more propagate and fold: ' + c('k = 12', 'is-hidden') + '</p>')),
        caption: "Line (2) reads " + span('is-evidence', "m = 4 * 2") + ", with both operands constant. Folding " + span('is-focus', "rewrites it as m = 8") + ", a new constant definition that propagation can use next.",
        predict: {
          prompt: "Line (3) is <code>k = m + 4</code>. Propagate <code>m = 8</code>, then fold. Write line (3).",
          answer: ['k = 12', '12'],
          hint: "Substitute 8 for m, then add.",
          explain: "Propagation gives k = 8 + 4; folding gives k = 12.",
          wrong: {
            'k = 8 + 4': "That is after propagation only. Folding then computes 8 + 4.",
            'k = m + 4': "m now has one constant definition, m = 8, so it can be propagated into line (3).",
            'k = 16': "Line (3) already reads + 4, because n was replaced by 4 in pass 1: 8 + 4 = 12.",
          },
        },
      },
      // 9
      {
        title: "Passes 3–4: propagate m, fold k",
        board: board(side(listing(after4, { focus: 3, evidence: [2], done: [1, 4] }),
          '<p>(3) ' + c('k = m + 4') + ' → ' + c('k = 8 + 4') + ' (propagate m)</p>' +
          '<p>→ ' + c('k = 12') + ' (fold)</p>')),
        caption: span('is-evidence', "m = 8") + " now reaches line (3). Propagate it and fold " + c('8 + 4') + ", so line (3) " + span('is-focus', "becomes k = 12") + ", another new constant.",
        more: "Each fold produces a new constant, and each new constant can be propagated again. That back-and-forth is the interaction between folding and propagation [Notebook §5.11].",
      },
      // 10
      {
        title: "Passes 5–7: reach return 96",
        board: board(side(listing(folded, { focus: 7, evidence: [3], fresh: [6, 8], done: [1, 2, 4], hide: [7] }),
          '<p>5 propagate k → (6) ' + c('t = 12 * 8') + ', (8) ' + c('print 12') + '</p>' +
          '<p>6 fold → (6) ' + c('t = 96') + '</p><p>7 propagate t → (7) ' + span('is-hidden', c('return 96')) + '</p>')),
        caption: span('is-evidence', "k = 12") + " reaches lines (6) and (8), and " + c('12 * 8') + " folds to 96. Propagating " + c('t = 96') + " " + span('is-focus', "rewrites line (7)") + ", and then nothing more changes.",
        predict: {
          prompt: "Line (6) is now <code>t = 96</code>. Propagate t. Write line (7).",
          answer: ['return 96'],
          hint: "Line (7) reads t; substitute its constant.",
          explain: "t = 96 is the only definition of t reaching line (7), so it becomes return 96.",
          wrong: {
            'return t': "That is before propagation. Line (6), t = 96, is the only definition of t reaching line (7).",
            'return 12': "12 is k. Line (6) multiplied it by 8.",
            '96': "Write the whole TAC line, starting with return.",
          },
        },
        more: "The Notebook §5.11 chain works the same way: " + c('a = 5; b = a * 2; c = b + 0; d = c * 1; e = d - a; return e') + " → " + c('return 5') + ". Along the way " + c('x + 0') + " and " + c('x * 1') + " simplify to " + c('x') + ".",
      },
      // 11
      {
        title: "Propagate ⇄ fold, until nothing changes",
        board: board(side('<p>' + span('is-done', 'propagate → fold → propagate → fold → … → dead-code elimination → repeat') + '</p>',
          '<p>Trap (new example):</p><pre>if p goto L\n' + span('is-evidence', 'a = 1') + '\ngoto M\nL: ' + span('is-evidence', 'a = 2') +
          '\nM: ' + span('is-focus', 'b = a + 1') + '</pre><p>' + c('b = 2') + '? ' + span('is-hidden', 'No: a is not one constant at M') + '</p>')),
        caption: "Two paths reach line M, bringing " + span('is-evidence', "a = 1 and a = 2") + ". Propagation needs one agreed constant on every path into " + span('is-focus', "b = a + 1") + ".",
        predict: {
          prompt: "In the trap listing, can <code>b = a + 1</code> become <code>b = 2</code>?",
          options: ["Yes, a = 1 is the nearest definition.", "No, a is 1 on one path and 2 on the other.", "Yes, a = 2 is the last definition written."],
          correct: 1,
          explain: "Two definitions of a reach line M with different values, so a is not a single constant there; leave b = a + 1.",
          wrong: { 0: "The path through L brings a = 2. Every path into the use must agree.", 2: "Text order is not run order. The path that skips L brings a = 1." },
        },
        more: "The two passes feed each other, and both create dead code for the next pass [Notebook §5.11]. Propagation needs one constant reaching the use; at a join where two paths bring different values, the variable is not a constant.",
      },
      // 12
      {
        title: "Exam card: propagate and fold",
        board: board(examCard({
          question: "2.5-mark puzzle (predicted): “Apply constant propagation and folding. Show the listing after each pass and name the pass. What does the function return?”",
          recipe: [
            "Copy the block with line numbers and hand-run it.",
            "Propagate: replace a variable whose single reaching definition is a constant.",
            "Fold: compute every all-constant expression; simplify " + c('x + 0') + " and " + c('x * 1') + ".",
            "Repeat propagate ⇄ fold until a full pass changes nothing.",
            "Write the pass name beside each changed line.",
            "Check the final value against the hand run.",
          ],
          layout: "A table Pass | Change | Changed lines, ending with the final listing.",
          traps: [
            "Propagating into a join where two paths bring different values.",
            "Propagating past a reassignment of the variable.",
            "Folding " + c('1 / 0') + " or an overflowing value.",
          ],
        })),
        caption: "Marks go to " + span('is-evidence', "each named intermediate listing") + ", not only the final answer. Lay it out as " + span('is-focus', "a Pass | Change table") + ", checked against the hand run.",
      },
      // ---------- 3 · Remove dead code ----------
      // 13
      {
        title: "Two kinds of dead code",
        board: board(side(listing(folded, { evidence: [5] }),
          '<p class="is-focus">Dead code: <strong>unreachable</strong> (never runs) · <strong>useless assignment</strong> (runs, result never read)</p>')),
        caption: "The listing still has nine lines, though " + span('is-evidence', "line (5) can never jump") + ". " + span('is-focus', "Dead code") + " comes in two kinds: unreachable code that never runs, and useless assignments nobody reads.",
      },
      // 14
      {
        title: "Delete unreachable code",
        board: board(side(listing(folded, { focus: 5, clash: [8, 9] }),
          '<p>(5) ' + c('if 0 goto L1') + ': ' + span('is-evidence', '0 is false') + ', the jump is never taken → delete.</p>' +
          '<p>L1 was reached only from (5) → (8), (9) can never run → delete.</p>')),
        caption: "In line (5), " + span('is-evidence', "the test is the constant 0") + ", so the jump is never taken. " + span('is-focus', "Delete line (5)") + "; then nothing reaches L1, so lines (8) and (9) go too.",
        more: "That is unreachable code elimination [Lecture 25 p. 6; Notebook §5.11]. On a flow graph, a basic block with no path from the entry block is unreachable.",
      },
      // 15
      {
        title: "No label after a jump: unreachable",
        board: board('<pre>' + span('is-evidence', 'goto L2') + '\n' + span('is-focus', 'x = 1') + '        ← no label: delete\nL3: y = 2    ← label: keep</pre>' +
          '<p>' + c('return x') + ' then ' + c('L7: z = 0') + ': ' + span('is-hidden', 'keep unless no jump targets L7') + '</p>'),
        caption: "The line after " + span('is-evidence', "an unconditional goto") + " has no label, so no jump can land there. " + span('is-focus', "Delete x = 1") + ", but keep a labelled line unless nothing jumps to it.",
        predict: {
          prompt: "After <code>return x</code>, the next line is <code>L7: z = 0</code>. Can you delete it?",
          options: ["Yes, it follows a return.", "Not on that evidence: the label means another jump may land there.", "Yes, all code after a return is dead."],
          correct: 1,
          explain: "The label is an entry point, so check whether any jump targets L7 before deleting it.",
          wrong: { 0: "Following a return makes it unreachable by fall-through only. A goto L7 elsewhere still reaches it.", 2: "Only unlabelled code after a return is unreachable by that rule." },
        },
        more: "The same rule applies after a " + c('return') + " [Notebook §5.11].",
      },
      // 16
      {
        title: "Delete useless assignments",
        board: board(side(listing(folded, { clash: [1, 2, 3, 4, 6], done: [5, 8, 9] }),
          '<p>' + span('is-evidence', c('n m k debug t') + ' are assigned but never read again') + '.</p>' +
          '<p class="is-focus"><strong>Final: ' + c('return 96') + '</strong> ✓ matches the hand run</p>' +
          '<p>If (7) still read ' + c('return t') + ', keep only ' + span('is-hidden', '(6)') + '</p>')),
        caption: "After propagation, " + span('is-evidence', "no line reads n, m, k, debug or t") + ". Useless assignment elimination " + span('is-focus', "deletes their assignments") + ", leaving " + c('return 96') + ", which matches the hand run.",
        predict: {
          prompt: "Suppose propagation had <em>not</em> reached line (7), so it still read <code>return t</code>. Which of (1)–(4) and (6) would have to stay?",
          options: ["Only (6)", "(6) and (3), because t came from k", "All of (1)–(4) and (6)", "None of them"],
          correct: 0,
          explain: "Line (6) is already t = 96, a constant that reads no other variable, so only (6) stays live for the return.",
          wrong: { 1: "Line (6) was folded to t = 96. It no longer reads k.", 2: "After folding, no line reads n, m, k or debug.", 3: "return t reads t, so its assignment (6) is live." },
        },
        more: "Each variable is not live after its assignment and the right-hand side has no side effect, so the assignment is useless. Deleting one useless assignment can make the ones that fed it useless too, so repeat.",
      },
      // 17
      {
        title: "Unreachable or useless?",
        board: board(table(['Kind', 'Meaning', 'Example'], [
          ['Unreachable', ['never runs', 'is-evidence'], c('if 0 goto L1') + ' · code after ' + c('goto') + ' with no label'],
          ['Useless assignment', 'runs, result never read', c('x = 7') + ' and x never read again'],
        ]) + '<p class="is-focus">Keep ' + c('x = f()') + ' and ' + c('print x') + ': side effects matter. Remove only code you can <strong>prove</strong> is dead.</p>'),
        caption: span('is-evidence', "Unreachable code never executes") + "; a useless assignment executes but its value is never used. Calls and I/O have side effects, so " + span('is-focus', "only provably dead code is removed") + ".",
        more: "“Is this line ever reached?” is undecidable in general [Lecture 25 p. 3], so compilers delete only what they can prove.",
      },
      // 18
      {
        title: "Exam card: dead code",
        board: board(examCard({
          question: "MCQ or 2 marks (predicted): “Distinguish unreachable code from a useless assignment, with an example of each”, or “Remove the dead code from this listing.”",
          recipe: [
            "Unreachable first: " + c('if 0') + ", or code after " + c('goto') + " / " + c('return') + " with no label.",
            "Delete a labelled block only if no path reaches it.",
            "Useless next: the variable is not live after the assignment and the right side has no side effect.",
            "Repeat: deleting one useless line can make its feeders useless.",
            "Check the result against the hand run.",
          ],
          layout: "A Kind | Meaning | Example table, or the listing with each deleted line struck through and named.",
          traps: [
            "Deleting a labelled line without checking for jumps to it.",
            "Deleting " + c('x = f()') + " or " + c('print x') + " (side effects).",
            "Calling a useless assignment “unreachable”.",
          ],
        })),
        caption: "The deciding test is " + span('is-evidence', "never runs versus runs but unused") + ". Answer with " + span('is-focus', "a Kind | Meaning | Example table") + ", or the listing with each deleted line named.",
      },
      // ---------- 4 · Why the order of passes matters ----------
      // 19
      {
        title: "Her example: DCE first",
        keep: '',
        board: board('<pre>int debug = 0;\nif (' + span('is-evidence', 'debug') + ') log("x");</pre>' +
          '<p class="is-focus"><strong>DCE first</strong>: the test is on a variable → nothing removed.</p>' +
          '<p>Order that removes the call: ' + span('is-hidden', 'propagation, then DCE') + '</p>'),
        caption: "Dead-code elimination run first sees a test on the " + span('is-evidence', "variable debug") + ", not a constant. It cannot prove the branch dead, so " + span('is-focus', "it removes nothing") + ".",
        predict: {
          prompt: "DCE first removed nothing. Which order removes the <code>log(\"x\")</code> call?",
          options: ["DCE, then constant propagation", "Constant propagation, then DCE", "Either order gives the same result"],
          correct: 1,
          explain: "Propagation turns if (debug) into if (0); only then can DCE prove the branch is dead.",
          wrong: { 0: "DCE runs first, sees a variable in the test and removes nothing. Propagation afterwards leaves if (0) log(\"x\") behind.", 2: "That is exactly what the example disproves: DCE first removes nothing." },
        },
        more: "Lecture 25 p. 6 uses this example to show why the order of passes matters.",
      },
      // 20
      {
        title: "Her example: propagation first",
        board: board('<pre>int debug = 0;\nif (' + span('is-evidence', '0') + ') log("x");    ← after propagation</pre>' +
          '<p class="is-focus"><strong>then DCE</strong>: the call can never run → removed.</p>'),
        caption: "Propagation first turns the test into " + span('is-evidence', "if (0)") + ". Dead-code elimination can then " + span('is-focus', "prove the call never runs and delete it") + ": the phase ordering problem.",
        more: "The output of one pass changes what the next can do. That is the phase ordering problem [Lecture 25 p. 6].",
      },
      // 21
      {
        title: "Fixing the order",
        board: board('<ul><li>a <strong>fixed order</strong> tuned by experience and benchmarking</li>' +
          '<li>repeat passes until nothing changes (a <strong>fixed point</strong>), with a limit</li>' +
          '<li class="is-evidence">the best order is unknown in general: too many orderings</li></ul>' +
          flow(['TAC', ['propagate · fold · DCE', 'is-focus'], 'code gen', 'peephole', 'assembler'])),
        caption: span('is-evidence', "The best order is unknown in general") + ", because there are too many orderings. Compilers use " + span('is-focus', "a fixed, tuned order") + " or repeat passes to a fixed point, with a limit.",
        more: "Pipeline [Lecture 25 p. 6]: machine-independent optimization on the IR → code generation (instruction selection, scheduling, register allocation) → peephole → assembler and linker.",
      },
      // 22
      {
        title: "Exam card: phase ordering",
        board: board(examCard({
          question: "Short written answer (predicted): “Explain with an example why the order of constant propagation and dead-code elimination matters.”",
          recipe: [
            "Write her example: " + c('int debug = 0; if (debug) log("x");') + ".",
            "DCE first: the test is a variable → nothing removed.",
            "Propagation first: " + c('if (0) log("x")') + ".",
            "Then DCE removes the call.",
            "Name it: the phase ordering problem.",
            "Fix: a fixed tuned order, or iterate to a fixed point with a limit.",
          ],
          layout: "Two short columns, DCE first versus propagation first, then one sentence naming the problem and the fix.",
          traps: [
            "Saying either order gives the same result.",
            "Saying DCE first removes the call.",
            "Claiming compilers know the best order.",
          ],
        })),
        caption: "Quote " + span('is-evidence', "her debug example from Lecture 25") + " as the evidence. Lay out " + span('is-focus', "DCE first versus propagation first") + ", then name the phase ordering problem and its fix.",
      },
      // ---------- 5 · Peephole: a sliding window ----------
      // 23
      {
        title: "The peephole window",
        board: board(side(listing(peep, { focus: 2, evidence: [1], title: 'Target code (new example)' }),
          '<p>Window = 2–3 neighbouring instructions.</p><p>Match a wasteful pattern → replace → slide down → repeat.</p>' +
          '<p>(2) becomes ' + c('SLL R2, R1, 3', 'is-hidden') + '</p>')),
        caption: "Peephole looks at " + span('is-evidence', "a window of 2–3 neighbouring instructions") + " and compares it with known wasteful patterns. It " + span('is-focus', "replaces any match") + ", slides down and repeats until nothing changes.",
        predict: {
          prompt: "The window reaches <code>MUL R2, R1, 8</code>. Write the one cheaper instruction that replaces it (Lecture 26 notation).",
          answer: ['SLL R2, R1, 3'],
          hint: "8 = 2³. Shift left by the exponent.",
          explain: "8 = 2³, so multiplying by 8 is a shift left by 3: SLL R2, R1, 3.",
          wrong: {
            'SLL R2, R1, 8': "Shifting by 8 multiplies by 2⁸ = 256. Use the exponent 3, not the multiplier.",
            'SRL R2, R1, 3': "SRL shifts right, which divides.",
            'ADD R2, R1, R1': "R1 + R1 is R1 × 2, not × 8.",
          },
        },
        more: "Peephole runs after code generation, just before the assembler [Notebook §5.11]. Analogy: proofreading through a magnifying glass, three lines at a time.",
      },
      // 24
      {
        title: "The pattern table",
        board: board(table(['Pattern', 'Before', 'After'], [
          ['Redundant load after store', c('ST a, R0') + ' / ' + c('LD R0, a'), c('ST a, R0')],
          ['Redundant store after load', c('LD R0, a') + ' / ' + c('ST a, R0'), c('LD R0, a')],
          ['Unreachable', c('goto L2') + ' / ' + c('x = 1') + ' (no label)', c('goto L2')],
          ['Jump to a jump', c('goto L1') + ' … ' + c('L1: goto L2'), c('goto L2') + ' …'],
          ['Algebraic', c('x = x + 0') + ', ' + c('x = x * 1'), '(deleted)'],
          ['Strength reduction', c('x * 8'), c('x << 3')],
          ['Machine idiom', c('x = x + 1'), c('INC x')],
        ]) + '<p class="is-focus">Redundant instruction elimination = rows 1–2 + algebraic identities + a jump to the very next line</p>'),
        caption: "Each window is checked against " + span('is-evidence', "this pattern table") + ". " + span('is-focus', "Redundant instruction elimination") + " covers the first two rows, algebraic identities and a jump to the very next line.",
        more: "Pattern table from Notebook §5.11.",
      },
      // 25
      {
        title: "Window on MUL: strength reduction",
        board: board(side(listing(peepShift, { focus: 2, done: [1] }),
          '<p>' + c('MUL R2, R1, 8') + ' · ' + span('is-evidence', '8 = 2³') + '</p><p>→ ' + c('SLL R2, R1, 3') + '</p>' +
          '<p>Next window (3)–(4): ' + span('is-hidden', 'delete the LD') + '</p>')),
        caption: span('is-evidence', "8 = 2³") + ", and multiplying by 2ⁿ equals shifting left by n. " + span('is-focus', "MUL becomes SLL R2, R1, 3") + ", swapping an expensive operation for a cheaper one: strength reduction.",
        predict: {
          prompt: "Next window: <code>ST y, R2</code> then <code>LD R2, y</code>. Which one goes?",
          options: ["The ST", "The LD", "Both", "Neither: they touch memory"],
          correct: 1,
          explain: "The store must stay so y gets the value; the load just re-reads what R2 already holds.",
          wrong: { 0: "Memory y must receive the value for later readers. The LD is the wasted one.", 2: "Without the ST, y would never be updated.", 3: "Touching memory is exactly why the repeated LD is costly; R2 already has the value." },
        },
        more: "Lecture 26 p. 3: multiply by 2ⁿ becomes SLL by n. <em>Mehenga hatao, sasta lagao, answer same rehna chahiye.</em>",
      },
      // 26
      {
        title: "Delete a redundant load",
        board: board(side(listing(peepShift, { focus: 4, evidence: [3], done: [1, 2] }),
          '<p>(3) ' + c('ST y, R2') + ' puts R2 into y.</p><p>(4) ' + c('LD R2, y') + ' loads the same value back → delete.</p>')),
        caption: "Line (3) " + span('is-evidence', "stores R2 into y") + ", so R2 still holds that value. " + span('is-focus', "Delete the load in line (4)") + ": it only re-reads what R2 already has.",
        more: "Safety: both instructions must be in the same basic block, with no label between them.",
      },
      // 27
      {
        title: "Delete a copy and a jump to the next line",
        board: board(side(listing(peepDone, { focus: 7, clash: [5, 6], done: [4] }),
          '<p>(5) ' + c('ADDI R3, R2, 0') + ' is a copy; ' + span('is-evidence', 'R3 is used only at (7)') + ' → use R2 there.</p>' +
          '<p>(6) ' + c('J L5') + ' jumps to the very next line → delete.</p>' +
          '<p><strong>7 instructions → ' + span('is-hidden', '4') + '</strong></p>')),
        caption: span('is-evidence', "R3 is used only at line (7)") + ", and " + c('J L5') + " jumps to the very next line. Rewrite " + span('is-focus', "line (7) to use R2") + ", then drop the copy and the jump.",
        predict: {
          prompt: "Lines (4), (5) and (6) are gone and line (7) now reads <code>L5: ST z, R2</code>. How many of the original 7 instructions remain?",
          answer: ['4', 'four'],
          hint: "Count the rows that are not deleted.",
          explain: "LD R1, x · SLL R2, R1, 3 · ST y, R2 · L5: ST z, R2: four instructions.",
          wrong: {
            '5': "Three lines are deleted, (4), (5) and (6): 7 − 3 = 4.",
            '3': "L5: ST z, R2 stays; the labelled line is a real store.",
            '6': "Three lines are deleted, (4), (5) and (6): 7 − 3 = 4.",
          },
        },
        more: "Result: " + c('LD R1, x') + " · " + c('SLL R2, R1, 3') + " · " + c('ST y, R2') + " · " + c('L5: ST z, R2') + ". Adding 0 only copied R2 into R3.",
      },
      // 28
      {
        title: "One deletion opens another",
        board: board(side(
          '<p><strong>Notebook §5.14 Written Q3</strong></p><pre>LD  R0, a\nADD R0, R0, #0\nST  a, R0\nLD  R0, a\ngoto L1\nMUL R1, R1, #2\nL1: goto L2</pre>',
          '<ol><li class="is-evidence">' + c('ADD R0, R0, #0') + ': adds 0 → delete</li>' +
          '<li class="is-focus">now ' + c('LD R0, a') + ' / ' + c('ST a, R0') + ' are adjacent → delete the ST</li>' +
          '<li>second ' + c('LD R0, a') + ': R0 already holds a → delete</li>' +
          '<li>' + c('MUL') + ' has no label after ' + c('goto') + ' → unreachable</li>' +
          '<li>' + c('goto L1') + ' where ' + c('L1: goto L2') + ' → ' + c('goto L2') + '</li></ol>')),
        caption: "Deleting " + span('is-evidence', "ADD R0, R0, #0") + " makes the load and store neighbours. They " + span('is-focus', "match a new pattern") + ", which is why peephole repeats until a full pass changes nothing.",
        more: "Result: " + c('LD R0, a') + " · " + c('goto L2') + " · " + c('L1: goto L2') + ". The last line can go too if nothing else jumps to L1.",
      },
      // 29
      {
        title: "Strength reduction table",
        board: board(table(['Before', 'After', 'Why'], [
          [c('x * 2'), c('x + x') + ' or ' + c('x << 1'), 'add/shift beats multiply'],
          [c('x * 8'), c('x << 3') + ' (' + c('SLL R1, R1, 3') + ')', '× 2ⁿ = shift left n'],
          [[c('x / 4') + ' (unsigned)', 'is-focus'], c('x >> 2'), ['÷ 2ⁿ = shift right n', 'is-evidence']],
          [c('x ^ 2'), c('x * x'), 'multiply beats a power call'],
          [c('t = 4 * i') + ' in a loop', c('t = t + 4') + ' each trip', 'induction variable'],
        ]) + '<p>Signed, possibly negative x: ' + c('x / 4 → x >> 2') + ' is ' + span('is-hidden', 'not always exact') + '</p>'),
        caption: span('is-evidence', "Dividing by 2ⁿ") + " becomes a right shift, and a loop's " + c('4 * i') + " becomes " + c('t = t + 4') + ". Check the sign: " + span('is-focus', "x / 4 → x &gt;&gt; 2") + " needs unsigned or non-negative x.",
        predict: {
          prompt: "For a <em>signed</em> int x that may be negative, is <code>x / 4 → x &gt;&gt; 2</code> always safe?",
          options: ["Yes, shifting right always divides by 2ⁿ.", "No, it is exact only for unsigned or non-negative x."],
          correct: 1,
          explain: "For negative x, an arithmetic right shift rounds down while integer division rounds toward zero: −5 / 4 = −1 but −5 >> 2 = −2.",
          wrong: { 0: "Try x = −5: −5 / 4 = −1 in C, but −5 >> 2 = −2. Different results means it is not an optimization." },
        },
        more: "Cheaper equivalents [Notebook §5.11]. In a loop where i steps by 1, 4 * i grows by 4 each trip, so an addition replaces the multiply.",
      },
      // 30
      {
        title: "Peephole safety and repetition",
        board: board('<pre>ST  a, R0\n' + span('is-evidence', 'L4:') + ' ' + span('is-focus', 'LD R0, a') + '    ← label: another path may arrive here</pre>' +
          '<p>Do not delete this load: a jump to L4 may bring a different R0.</p>' +
          '<p><strong>Recipe</strong>: slide a 2–3 window · check patterns · replace · restart near the change · stop when a full pass changes nothing.</p>'),
        caption: span('is-evidence', "The label L4") + " means another path may arrive with a different R0. " + span('is-focus', "Keep this load") + ": peephole windows stay inside one basic block and never cross a label.",
        more: "Each change can expose a new match, so passes repeat until nothing changes. Peephole runs after code generation, just before the assembler.",
      },
      // 31
      {
        title: "Exam card: peephole",
        board: board(examCard({
          question: "2.5-mark puzzle (predicted; Notebook §5.14 Written Q3 style): “Apply peephole optimization to these instructions. Name each pattern and say how many remain.”",
          recipe: [
            "Slide a 2–3 instruction window from the top.",
            "Check: redundant LD/ST, " + c('x + 0') + " or " + c('x * 1') + ", unreachable after a jump, jump to a jump, jump to the next line.",
            "Multiply or divide by 2ⁿ → shift by n (strength reduction).",
            "Replace, then restart near the change.",
            "Never merge across a label.",
            "Stop when a full pass changes nothing; count what is left.",
          ],
          layout: "A table Window | Pattern | Action, then the final listing and the count.",
          traps: [
            "Deleting the store instead of the redundant load.",
            "Shifting by the multiplier (8) instead of the exponent (3).",
            "Deleting a labelled line or merging across a label.",
          ],
        })),
        caption: "The count earns marks only when " + span('is-evidence', "each change names its pattern") + ". Write " + span('is-focus', "a Window | Pattern | Action table") + ", then the final listing and how many instructions remain.",
      },
      // ---------- 6 · P, NP and NP-hard ----------
      // 32
      {
        title: "How fast work grows",
        board: board(table(['n', 'n²', '2ⁿ'], [
          ['10', '100', '1,024'], ['20', '400', '1,048,576'], ['30', '900', '1,073,741,824'],
          ['100', ['10,000', 'is-evidence'], ['≈ 10³⁰', 'is-focus']],
        ])),
        caption: "At n = 100, " + span('is-evidence', "n² is 10,000 steps") + " but " + span('is-focus', "2ⁿ is about 10³⁰") + ". Polynomial work stays manageable while exponential work explodes, so trying every possible program is intractable.",
        more: "Could a compiler just try every possible program and keep the best? A problem whose algorithm is too slow to use is intractable [Lecture 24 p. 1; Notebook §5.12].",
      },
      // 33
      {
        title: "P: solvable quickly",
        keep: classKeep,
        board: board('<p class="is-focus"><strong>P = ∪ₖ TIME(nᵏ)</strong></p>' +
          '<p>Decided in polynomial time on a deterministic single-tape TM.</p>' +
          '<p>Examples: sorting · shortest path · ' + span('is-evidence', 'PATH') + ' · every CFL · lexing · LR parsing · liveness analysis</p>' +
          '<p>Checking a given HAMPATH path takes ' + span('is-hidden', 'polynomial time') + '</p>'),
        caption: span('is-evidence', "Searching outward from s") + " answers PATH in polynomial time. So " + span('is-focus', "PATH is in P") + ", the class of problems solvable in n, n² or n³ steps.",
        predict: {
          prompt: "HAMPATH asks for a path s → t visiting every node once. Someone hands you the path <code>s a b c t</code>. Checking it takes…",
          options: ["Polynomial time: walk it once", "Exponential time: try all orders", "It cannot be checked"],
          correct: 0,
          explain: "Check that each consecutive pair is an edge and each node appears once, a quick scan, which is why HAMPATH is in NP.",
          wrong: { 1: "Trying all orders is how you might <em>find</em> a path. Checking a given one is a single pass.", 2: "A path is a perfect certificate; you can verify it directly." },
        },
        more: "PATH asks whether a directed graph has a route from s to t [Lecture 24 linked notes]. P is decided in polynomial time on a deterministic single-tape TM.",
      },
      // 34
      {
        title: "NP: checkable quickly",
        board: board('<p>Graph (new example): edges s–a, s–b, a–b, a–c, b–c, b–t, c–t</p>' +
          '<p><strong>HAMPATH</strong>: a path s → t visiting every node exactly once?</p>' +
          '<div class="study-tiles is-evidence"><span>s</span><span>a</span><span>b</span><span>c</span><span>t</span></div>' +
          '<p class="is-focus">✓ each step is an edge · ✓ each node once · ✓ starts s, ends t</p>'),
        caption: "The path " + span('is-evidence', "s a b c t") + " is a certificate, and checking it takes one pass. NP is exactly the problems with " + span('is-focus', "a polynomial-time verifier") + ", like checking a filled Sudoku.",
        more: "Finding a Hamiltonian path may need many tries, but checking a proposed one is fast. The proposed answer is a certificate; the checking algorithm is a verifier [Lecture 24 p. 1].",
      },
      // 35
      {
        title: "NP-hard and NP-complete",
        board: board(table(['Class', 'Meaning', 'In NP?', 'Examples'], [
          ['P', 'solved quickly', 'yes', 'sorting, PATH'],
          ['NP', 'checked quickly', 'yes', 'Sudoku, HAMPATH'],
          ['NP-complete', ['in NP and NP-hard', 'is-focus'], 'yes', 'SAT, graph colouring'],
          ['NP-hard', 'at least as hard as all of NP', ['not necessarily', 'is-evidence'], 'halting problem'],
        ]) + '<p>Is halting NP-complete? ' + span('is-hidden', 'No: undecidable, so not in NP') + '</p>'),
        caption: span('is-evidence', "NP-hard") + " means at least as hard as every problem in NP. " + span('is-focus', "NP-complete = NP ∩ NP-hard") + ": the hardest problems whose answers can still be checked quickly.",
        predict: {
          prompt: "The halting problem is NP-hard. Is it NP-complete?",
          options: ["Yes, every NP-hard problem is NP-complete.", "No, it is undecidable, so it is not in NP.", "Yes, because a program's run is a certificate."],
          correct: 1,
          explain: "NP-complete needs membership in NP, and halting is undecidable, so no verifier handles every case.",
          wrong: { 0: "NP-complete = NP ∩ NP-hard. An NP-hard problem must also be in NP.", 2: "If a program never halts, there is no finite run to check." },
        },
        more: "NP means nondeterministic polynomial, not “not polynomial” [Lecture 24 pp. 1–2].",
      },
      // 36
      {
        title: "The class diagram",
        board: board('<div class="cd-side"><svg viewBox="0 0 520 220" role="img" aria-label="P inside NP; NP-hard overlaps NP in NP-complete">' +
          '<rect x="10" y="20" width="335" height="190" rx="14" fill="var(--ok)" fill-opacity=".1" stroke="var(--ok)" stroke-width="2"/>' +
          '<rect x="25" y="70" width="140" height="120" rx="12" fill="var(--ok)" fill-opacity=".22" stroke="var(--ok)" stroke-width="2"/>' +
          '<rect x="200" y="20" width="310" height="190" rx="14" fill="var(--trap)" fill-opacity=".12" stroke="var(--trap)" stroke-width="2"/>' +
          '<g fill="var(--graph-ink)" font-size="17" font-family="sans-serif"><text x="22" y="48" font-weight="700">NP</text><text x="85" y="100" font-weight="700">P</text>' +
          '<text x="45" y="130">sorting</text><text x="45" y="155">PATH</text><text x="45" y="180">LR parsing</text>' +
          '<text x="214" y="90" font-weight="700">NP-complete</text><text x="222" y="120">SAT</text><text x="222" y="145">colouring</text>' +
          '<text x="420" y="48" font-weight="700">NP-hard</text><text x="400" y="130">halting</text></g></svg></div>' +
          '<p>' + span('is-evidence', 'Drawn assuming P ≠ NP') + '</p>' +
          '<p class="is-focus"><strong>P ⊆ NP</strong> · NP-complete = NP ∩ NP-hard · P = NP is <strong>open</strong> (most believe P ≠ NP)</p>'),
        caption: "The diagram " + span('is-evidence', "assumes P ≠ NP") + ", which nobody has proved. If any NP-complete problem got a fast algorithm, " + span('is-focus', "P = NP") + " and P, NP and NP-complete would merge.",
        more: "Lecture 24 p. 2: P ⊆ NP; NP-complete = NP ∩ NP-hard; NP-hard extends beyond NP (halting is undecidable); P = NP is unsolved.",
      },
      // 37
      {
        title: "Classify a problem",
        board: board(table(['Problem', 'Class', 'Reason'], [
          ['Sorting', 'P', 'solvable in polynomial time'],
          [['PATH; membership in a CFL; liveness', 'is-evidence'], 'P', 'linked notes; Lecture 24'],
          ['Sudoku / HAMPATH', 'NP', 'certificate checked quickly'],
          ['SAT, graph k-colouring (k ≥ 3)', 'NP-complete', 'in NP and NP-hard'],
          ['Optimal register allocation', 'NP-hard', '≡ graph colouring'],
          ['Halting problem', 'NP-hard, not in NP', 'undecidable'],
          [['Does a token stream parse under an LR grammar?', 'is-focus'], ['P', 'is-hidden'], ['every CFL is in P; one linear pass', 'is-hidden']],
        ])),
        caption: "First ask " + span('is-evidence', "whether a fast solver exists or only a fast checker") + ". Then " + span('is-focus', "classify") + ": P solves fast, NP checks fast, NP-complete is in NP and NP-hard, and halting is NP-hard only.",
        predict: {
          prompt: "Checking whether a token stream parses under an LR grammar belongs to which class? Type P, NP, NP-complete or NP-hard.",
          answer: ['P'],
          hint: "An LR parser decides in one left-to-right pass.",
          explain: "LR parsing runs in polynomial (linear) time, and every CFL is in P.",
          wrong: {
            'NP': "It is in NP too, since P ⊆ NP, but the tightest class is P: the parser decides without any search.",
            'NP-complete': "Nothing about parsing needs a search; the parser decides in one left-to-right pass.",
            'NP-hard': "Syntax questions are decidable. Rice's theorem is about behaviour, not text.",
          },
        },
        more: "Exam recipe: fast to solve → P. Answer fast to check with a certificate → NP. Known NP-complete (SAT, colouring) and in NP → NP-complete. As hard as NP but not checkable or undecidable → NP-hard only.",
      },
      // 38
      {
        title: "Exam card: P, NP and NP-hard",
        board: board(examCard({
          question: "Short written answer (predicted): “Define P, NP, NP-complete and NP-hard with an example each, and show how they relate.”",
          recipe: [
            "P: solvable in polynomial time (sorting, PATH, LR parsing).",
            "NP: a certificate is checked in polynomial time (Sudoku, HAMPATH).",
            "NP-complete = NP ∩ NP-hard (SAT, graph colouring).",
            "NP-hard: at least as hard as all of NP; may be undecidable (halting).",
            "Draw P inside NP, with NP-hard overlapping NP in NP-complete, labelled “assuming P ≠ NP”.",
            "State P ⊆ NP and that P = NP is open.",
          ],
          layout: "A four-row table Class | Meaning | In NP? | Example, then the diagram.",
          traps: [
            "Writing NP = “not polynomial”.",
            "Saying every NP-hard problem is in NP.",
            "Saying P ≠ NP has been proved.",
          ],
        })),
        caption: "The marks hang on " + span('is-evidence', "one example per class") + " and the relationship. Write " + span('is-focus', "the class table with one example per row") + ", then the diagram labelled “assuming P ≠ NP”.",
      },
      // ---------- 7 · Why no optimizer is perfect ----------
      // 39
      {
        title: "Where compilers hit NP-hard problems",
        keep: '',
        board: board(table(['Compiler task', 'Why it is hard'], [
          ['Register allocation', ['equivalent to graph colouring', 'is-evidence']],
          ['Optimal instruction scheduling', 'many orderings, with dependency and resource limits'],
          ['Optimal instruction selection on DAGs', 'many ways to cover the DAG'],
          ['Smallest / fastest equivalent code (superoptimization)', 'search over all instruction sequences'],
        ]) + '<p class="is-focus">Exact algorithms exist, but they are too slow: <strong>intractable</strong></p>'),
        caption: span('is-evidence', "Register allocation is equivalent to graph colouring") + ", which is NP-hard. These back-end jobs have exact algorithms, but " + span('is-focus', "their time explodes as programs grow") + ".",
        more: "Lecture 25 p. 5 lists these tasks. Optimal register allocation is the instructor's standard example of an intractable task [Lecture 24 p. 1].",
      },
      // 40
      {
        title: "Heuristics",
        board: board('<p class="is-focus"><strong>Heuristic</strong> = fast rule of thumb · usually good · no guarantee of the best</p>' +
          '<p class="is-evidence">Suitcase: biggest items first.</p>' +
          '<p>Compiler heuristics: Chaitin-style colouring for registers · list scheduling · greedy instruction selection · a fixed pass order · time limits on what is worth trying</p>'),
        caption: "Exact answers are too slow, so compilers use " + span('is-evidence', "fast rules of thumb") + ". A " + span('is-focus', "heuristic") + " runs in polynomial time and gives a good answer, with no guarantee of the best.",
        more: "Like packing a suitcase biggest-first: quick and usually decent [Lecture 25 pp. 4–5; Notebook §5.12].",
      },
      // 41
      {
        title: "Three layers of limits",
        board: board(table(['Layer', 'Meaning', 'Example'], [
          [['1 Undecidable', 'is-hidden'], ['no exact answer exists (Rice)', 'is-hidden'], ['“Is line 50 ever reached?”', 'is-evidence']],
          ['2 Intractable', 'exact answer exists but is too slow (NP-hard)', 'optimal register allocation'],
          ['3 Missing information', 'compiler sees the program, not the run', 'the input value at run time'],
        ]) + '<p class="is-focus">So no perfect optimizer can exist.</p>'),
        caption: "Asking " + span('is-evidence', "whether line 50 is ever reached") + " is a question about what a program does. Three layers of limits mean " + span('is-focus', "no perfect optimizer can exist") + ".",
        predict: {
          prompt: "Why can no compiler remove all dead code?",
          options: ["Dead code is NP-complete to find.", "Whether a line is ever reached is undecidable (Rice's theorem).", "Dead code needs run-time profiling only."],
          correct: 1,
          explain: "Reachability of a line is a behavioural question, so by Rice's theorem no algorithm answers it exactly for every program.",
          wrong: { 0: "The obstacle is stronger than NP-hardness: no algorithm at all decides it for every program (layer 1, not layer 2).", 2: "Missing run-time information is layer 3; the core reason is undecidability." },
        },
        more: "Rice's theorem: every nontrivial question about what a program does is undecidable, so analyses must approximate [Lecture 25 pp. 3, 6]. Even finding the smallest equivalent program is undecidable [Lecture 25 p. 4].",
      },
      // 42
      {
        title: "Sound but incomplete",
        board: board('<p class="is-evidence"><strong>Sound</strong>: never applies an unsafe change.</p>' +
          '<p class="is-focus"><strong>' + span('is-hidden', 'Incomplete') + '</strong>: misses some safe ones.</p>' +
          '<p>Conservative: change code only when it is <strong>proved</strong> safe; skip when no proof is available.</p>' +
          '<p>Trade-offs: compile time · code size · run time · debuggability</p>'),
        caption: "Compilers " + span('is-evidence', "never apply an unsafe change") + ", because they act only on a proof. They " + span('is-focus', "miss some safe ones") + ", so a smarter compiler can always improve some program.",
        predict: {
          prompt: "Fill the blank in her phrase: compilers are “sound but ______”.",
          answer: ['incomplete'],
          hint: "Sound means never wrong. What do they fail to do?",
          explain: "Sound: never an unsafe change. Incomplete: some safe improvements are missed.",
          wrong: {
            'complete': "Complete would mean finding every safe improvement, which Rice's theorem rules out.",
            'unsound': "Unsound would mean making unsafe changes; compilers act only on a proof.",
            'conservative': "Conservative describes how they act; her phrase pairs sound with incomplete.",
          },
        },
        more: "Lecture 25 p. 6. <em>Yaad rakho: compiler kabhi galat nahi karega, par har mauka pakdega bhi nahi.</em>",
      },
      // 43
      {
        title: "Exam card: limits of optimization",
        board: board(examCard({
          question: "Short written answer (predicted): “Why can no compiler optimize perfectly? What do compilers do instead?”",
          recipe: [
            "Layer 1 undecidable: Rice's theorem (is this line ever reached?).",
            "Layer 2 intractable: NP-hard, e.g. optimal register allocation.",
            "Layer 3 missing information: the run-time input is unknown.",
            "So compilers are sound but incomplete (conservative).",
            "Instead: heuristics, a fixed pass order, and testing.",
          ],
          layout: "Three numbered layers with one example each, then one line: sound but incomplete.",
          traps: [
            "Saying dead-code detection is merely NP-complete (it is undecidable).",
            "Saying heuristics guarantee the best answer.",
            "Writing “complete but unsound”.",
          ],
        })),
        caption: "The marking point is " + span('is-evidence', "three layers, each with an example") + ". Answer with " + span('is-focus', "three numbered layers") + ", then sound but incomplete, heuristics and testing.",
      },
      // ---------- 8 · Testing the compiler ----------
      // 44
      {
        title: "Unit-test each phase",
        board: board(table(['Phase', 'Test input', 'Check'], [
          ['Lexer', c('x = a + 12;'), c('&lt;id,x&gt; &lt;=&gt; &lt;id,a&gt; &lt;+&gt; &lt;num,12&gt; &lt;;&gt;') + '; bad character → error, not crash'],
          ['Parser', 'valid and invalid token streams', 'accept / reject, AST shape'],
          ['Semantic analysis', c('int x = "hi";'), 'type error at the right line'],
          ['IR generation', c('x = a + b * c'), c('t1 = b * c; t2 = a + t1; x = t2')],
          [['Optimizer', 'is-focus'], ['before / after TAC', 'is-evidence'], 'expected rewrite and the same output'],
          ['Code generator', 'small programs', 'prints the expected result'],
        ])),
        caption: "Each phase talks through " + span('is-evidence', "a clear data structure") + ": tokens, AST or IR. A " + span('is-focus', "per-phase unit test") + " feeds one phase a small input and checks its output alone.",
        more: "No one can prove every optimization correct, so testing stands in for proof [Lecture 25 p. 7]. The per-phase table is a new summary built on that point.",
      },
      // 45
      {
        title: "Regression testing",
        board: board('<p class="is-focus"><strong>Regression</strong> = something that used to work breaks after a change.</p>' +
          '<p class="is-evidence">Keep every past bug as a permanent test · run the whole suite on every change</p>' +
          '<p>Also track performance regressions: compile time, code size, benchmark run time.</p>' +
          '<p>' + c('-O0') + ' versus ' + c('-O2') + ' comparison: ' + span('is-hidden', 'differential testing') + '</p>'),
        caption: "A " + span('is-focus', "regression") + " is something that used to work breaking after a change. A regression suite " + span('is-evidence', "keeps every past bug as a permanent test") + " and runs on every change.",
        predict: {
          prompt: "Compiling the same program at <code>-O0</code> and <code>-O2</code>, running both and comparing outputs is called…",
          answer: ['differential testing', 'differential'],
          whitespace: 'tokens',
          hint: "It compares two builds that should differ only in optimization.",
          explain: "Comparing two builds of the same program against each other is differential testing.",
          wrong: {
            'regression testing': "Regression testing replays known past bugs after each change.",
            'regression': "Regression testing replays known past bugs after each change.",
            'fuzzing': "Fuzzing feeds random or mutated input; here one program is compiled twice and compared.",
          },
        },
        more: "Like re-driving every pothole you ever fixed after each road repair [Lecture 25 p. 7]. If an old bug comes back, the suite catches it at once.",
      },
      // 46
      {
        title: "Differential testing and fuzzing",
        board: board(table(['Technique', 'What it does'], [
          [['Differential testing', 'is-focus'], 'compile at ' + c('-O0') + ' and ' + c('-O2') + ', run both, compare (' + span('is-evidence', '96 vs 96') + ' ✓)'],
          ['Front-end fuzzing', 'random bytes or shuffled tokens → should print an error, not crash'],
          ['Csmith', 'generates random valid C programs; compare optimization levels'],
          ['C-Reduce', 'shrinks a failing program to the smallest that still fails'],
          ['Sanitizers', 'catch hidden memory and undefined-behaviour bugs'],
        ])),
        caption: "If " + span('is-evidence', "-O0 and -O2 give different outputs") + ", an optimization has a bug. " + span('is-focus', "Differential testing") + " compares them, and fuzzing feeds random or mutated input to find crashes, hangs or wrong results.",
        more: "Lecture 25 p. 7: fuzzing, Csmith, C-Reduce and sanitizers. Differential testing is very useful for optimizers.",
      },
      // 47
      {
        title: "Exam card: testing the compiler",
        board: board(examCard({
          question: "Match the column (predicted, 1 mark per row): an old bug came back · an optimizer changed the output · garbage input crashes the compiler · one phase checked alone.",
          recipe: [
            "Old bug returns → regression test.",
            "Output differs between " + c('-O0') + " and " + c('-O2') + " → differential testing.",
            "Garbage input crashes the compiler → front-end fuzzing.",
            "Random valid C programs → Csmith; shrink a failure → C-Reduce.",
            "One phase alone → per-phase unit test.",
            "Close with: testing shows bugs exist, never that none remain.",
          ],
          layout: "One line per row: situation → technique, with a tool name where one fits.",
          traps: [
            "Confusing regression testing with differential testing.",
            "Writing that testing proves the compiler correct.",
            "Calling peephole a testing technique.",
          ],
        })),
        caption: "Each row is decided by " + span('is-evidence', "what the symptom compares") + ": past bugs, two builds or random input. Write " + span('is-focus', "situation → technique") + ", naming Csmith or C-Reduce where they fit.",
      },
      // 48
      {
        title: "Exam recipe for the whole block",
        board: board(callout('exam', 'Whole-block recipe', '<ol><li>Copy the block with line numbers; hand-run it for the answer.</li>' +
          '<li>Propagate, fold, repeat; name each pass beside the line.</li>' +
          '<li>Delete unreachable code, then useless assignments; check against the hand run.</li>' +
          '<li>Peephole: slide a 2–3 window; redundant LD/ST, identities, jumps, ×2ⁿ → shift; never across a label.</li>' +
          '<li>Classify: P solves fast, NP checks fast, NP-complete = NP ∩ NP-hard, halting = NP-hard only.</li>' +
          '<li>“Why not perfect?”: undecidable, intractable, missing information → sound but incomplete, heuristics.</li>' +
          '<li>Testing: unit per phase, regression, differential (-O0 vs -O2), fuzzing (Csmith), C-Reduce.</li></ol>' +
          '<p class="is-focus">Show every intermediate listing and name each optimization.</p>')),
        caption: "Testing " + span('is-evidence', "can show that bugs exist, never that none remain") + ". On paper, " + span('is-focus', "show every intermediate listing and name each optimization") + ": that is where the marks are.",
        more: "Testing as evidence, not proof: Lecture 25 p. 7.",
      },
    ],
    checks: [
      {
        skill: "Peephole window",
        step: 23,
        prompt: "Peephole optimization is best described as…",
        options: [
          "examining a small sliding window of consecutive target instructions and replacing wasteful patterns",
          "optimizing the whole program's flow graph at once before code generation",
          "choosing which variables live in registers by graph colouring",
          "removing tokens the lexer cannot match",
        ],
        correct: 0,
        feedback: "Peephole looks at 2–3 neighbouring instructions at a time, after code generation, and repeats until nothing changes.",
      },
      {
        skill: "Redundant instruction elimination",
        step: 26,
        prompt: "Apply peephole optimization. How many instructions remain? <code>ST a, R1 ; LD R1, a ; MUL R2, R1, 4 ; J L2 ; L2: ADD R3, R2, R1</code>",
        correct: ["3", "three"],
        ignoreCase: true,
        feedback: "Delete LD R1, a (R1 already holds a after the store); MUL by 4 becomes SLL R2, R1, 2 (still one instruction); J L2 jumps to the next line, so delete it. ST, SLL and the L2 line remain: 3.",
      },
      {
        skill: "Strength reduction",
        step: 25,
        prompt: "Replace <code>MUL R4, R4, 16</code> with one cheaper MIPS-style instruction (Lecture 26 notation).",
        correct: ["SLL R4, R4, 4", "SLL R4,R4,4"],
        ignoreCase: true,
        feedback: "16 = 2⁴, so multiply by 16 is a shift left by 4: SLL R4, R4, 4.",
      },
      {
        skill: "Unreachable code",
        step: 15,
        prompt: "Select every line that is unreachable. (No other jump targets L9.) <code>(1) x = 2 ; (2) goto L5 ; (3) y = x + 1 ; (4) L9: z = 0 ; (5) L5: return x</code>",
        options: ["(1)", "(3)", "(4)", "(5)"],
        correct: [1, 2],
        feedback: "(3) has no label and follows an unconditional goto. (4) has a label, but nothing jumps to L9 and the line before it falls through only from the unreachable (3). (5) is the jump target.",
      },
      {
        skill: "Useless assignment",
        step: 17,
        prompt: "In <code>x = y + 1; x = 5; print x</code>, the first assignment is…",
        options: [
          "unreachable code, because it never runs",
          "a useless assignment: it runs, but x is overwritten before being read",
          "needed, because print x reads x",
          "a side effect that must be kept",
        ],
        correct: 1,
        feedback: "The first x = y + 1 does execute, but its value is overwritten by x = 5 before anyone reads it. Runs but never read = useless, not unreachable.",
      },
      {
        skill: "Constant folding",
        step: 5,
        prompt: "Which expression should a compiler <strong>not</strong> fold at compile time?",
        options: ["3 * 4", "10 - 2 * 3", "1 / 0", "2 + 0"],
        correct: 2,
        feedback: "Folding must give the same result as run time. 1/0 is a run-time error, so leave it for run time.",
      },
      {
        skill: "Constant propagation",
        step: 11,
        prompt: "<code>if p goto L ; a = 3 ; goto M ; L: a = 3 ; M: b = a * 2</code>. Can <code>b = a * 2</code> become <code>b = 6</code>?",
        options: [
          "Yes: every path into M brings a = 3, so propagate and fold",
          "No: a has two definitions, so it is never a constant",
          "No: propagation never crosses a label",
        ],
        correct: 0,
        feedback: "The rule is that every reaching definition gives the same constant. Both paths set a = 3, so a is 3 at M and 3 * 2 folds to 6. (Contrast walkthrough step 11, where the paths disagree.)",
      },
      {
        skill: "Folding ⇄ propagation chain",
        step: 10,
        prompt: "Optimize fully with folding, propagation and dead-code elimination. What does the function return? <code>p = 3 ; q = p + 2 ; r = q * p ; s = r - 15 ; if s goto L ; u = r * 4 ; return u ; L: return 0</code> (L is reached only from the if.)",
        correct: ["60", "return 60"],
        ignoreCase: true,
        feedback: "q = 5, r = 15, s = 0, so if 0 goto L never jumps and the L block is unreachable; u = 60 and the whole function becomes return 60.",
      },
      {
        skill: "Phase ordering",
        step: 20,
        prompt: "Match the symptom to the fix: dead-code elimination fails to remove <code>if (debug) log(\"x\")</code> even though <code>debug = 0</code>.",
        options: [
          "Run constant propagation before DCE",
          "Run peephole before parsing",
          "Use a regression test instead",
          "Strength-reduce the call",
        ],
        correct: 0,
        feedback: "Lecture 25 p. 6: propagation turns the test into if (0); only then can DCE prove the call is dead.",
      },
      {
        skill: "P and NP",
        step: 34,
        prompt: "Select every true statement.",
        options: [
          "NP stands for “not polynomial”.",
          "A problem is in NP if a proposed answer (certificate) can be checked in polynomial time.",
          "P ⊆ NP.",
          "P ≠ NP has been proved.",
        ],
        correct: [1, 2],
        feedback: "NP = nondeterministic polynomial = verifiable quickly; every quickly solvable problem is also quickly checkable, so P ⊆ NP. P vs NP is still open.",
      },
      {
        skill: "Classify complexity",
        step: 37,
        prompt: "Which pair is NP-complete?",
        options: ["Sorting and PATH", "SAT and graph 3-colouring", "Halting problem and SAT", "LR parsing and liveness analysis"],
        correct: 1,
        feedback: "SAT and k-colouring (k ≥ 3) are in NP and NP-hard. Sorting, PATH, LR parsing and liveness are in P; halting is undecidable, NP-hard but not in NP.",
      },
      {
        skill: "NP-hard compiler tasks",
        step: 39,
        prompt: "Optimal register allocation is NP-hard because it is equivalent to…",
        options: ["graph colouring", "shortest path", "LR parsing", "constant folding"],
        correct: 0,
        feedback: "Variables that are live together interfere and need different registers: that is colouring the interference graph with k colours (Lecture 25 p. 5).",
      },
      {
        skill: "Heuristics",
        step: 40,
        prompt: "A heuristic in a compiler is…",
        options: [
          "a fast rule of thumb that usually gives a good answer, with no guarantee of the best",
          "an exact algorithm that always finds the optimal register assignment",
          "a proof that an optimization is safe",
          "a test that compares -O0 and -O2",
        ],
        correct: 0,
        feedback: "Lecture 25 p. 5: fast, usually good, not guaranteed optimal. Example: packing a suitcase biggest-first; Chaitin colouring.",
      },
      {
        skill: "Fundamental limits",
        step: 41,
        prompt: "Why are compilers described as “sound but incomplete”? Choose the best explanation.",
        options: [
          "Undecidability (Rice), NP-hardness and missing run-time information mean they can only apply changes they can prove safe, so they miss some safe ones.",
          "They apply every possible optimization, but some are unsafe.",
          "Compilers are complete for dead code but unsound for folding.",
        ],
        correct: 0,
        feedback: "Three layers of limits (Lecture 25 p. 6). Sound = never an unsafe change; incomplete = some safe improvements are missed.",
      },
      {
        skill: "Per-phase unit tests",
        step: 44,
        prompt: "Which is a per-phase unit test of the optimizer?",
        options: [
          "Feed it a small TAC listing, check the expected rewrite, and check the program still gives the same output",
          "Compile a whole program and only check that it finishes",
          "Feed random bytes to the lexer",
          "Measure the code size of the assembler",
        ],
        correct: 0,
        feedback: "A unit test drives one phase through its own interface: TAC in, TAC out, plus a check that behaviour is unchanged.",
      },
      {
        skill: "Regression and fuzzing",
        step: 46,
        prompt: "Match each situation to the best technique. Select the option with all three correct: (i) an old bug came back · (ii) an optimizer changed a program's output · (iii) find crashes from garbage input",
        options: [
          "(i) regression test · (ii) differential testing · (iii) front-end fuzzing",
          "(i) fuzzing · (ii) regression test · (iii) differential testing",
          "(i) differential testing · (ii) heuristics · (iii) regression test",
        ],
        correct: 0,
        feedback: "Regression suites replay past bugs; differential testing compares -O0 against -O2; front-end fuzzing feeds random bytes and expects an error, not a crash.",
      },
    ],
    paper: {
      prompt: '<p>Work on a blank page, without the solution first. <strong>(12 practice marks; not an official allocation.)</strong></p>' +
        '<p><strong>(a)</strong> Optimize this TAC using constant propagation, constant folding and dead-code elimination. Show the listing after each pass and name the pass. L1 is reached only from line (5). <em>(6)</em></p>' +
        '<pre>(1)  a = 6\n(2)  b = a / 2\n(3)  c = b * a\n(4)  flag = 0\n(5)  if flag goto L1\n(6)  d = c - 10\n(7)  e = d * 4\n(8)  return e\n(9)  L1: print c\n(10) return 0</pre>' +
        '<p><strong>(b)</strong> Apply peephole optimization. Name the pattern for each change and say how many instructions remain. <em>(4)</em></p>' +
        '<pre>1  LD   R0, p\n2  ADD  R0, R0, #0\n3  MUL  R1, R0, 16\n4  ST   q, R1\n5  LD   R1, q\n6  J    L3\n7  L3: ST r, R1</pre>' +
        '<p><strong>(c)</strong> Explain why running dead-code elimination <em>before</em> propagation would leave lines (5), (9) and (10) in place. <em>(1)</em></p>' +
        '<p><strong>(d)</strong> Name one test that would show your optimized code still behaves like the original. <em>(1)</em></p>',
      solution: '<p><strong>(a) · 6 marks</strong></p>' +
        table(['Pass', 'Change', 'Mark'], [
          ['1 propagate', 'a → 6 in (2), (3); flag → 0 in (5): ' + c('b = 6 / 2') + ', ' + c('c = b * 6') + ', ' + c('if 0 goto L1'), '1'],
          ['2 fold', c('b = 3') + ' (6 / 2 is exact; no division by zero)', '½'],
          ['3–4 propagate b, fold', c('c = 3 * 6') + ' → ' + c('c = 18'), '½'],
          ['5–6 propagate c, fold', c('d = 18 - 10') + ' → ' + c('d = 8') + '; (9) ' + c('print 18'), '1'],
          ['7–9 propagate d, fold, propagate e', c('e = 8 * 4') + ' → ' + c('e = 32') + '; (8) ' + c('return 32'), '1'],
          ['10 unreachable code', '(5) never jumps → delete; L1 has no other path → delete (9), (10)', '1'],
          ['11 useless assignments', 'a, b, c, flag, d, e are never read → delete (1)–(4), (6), (7)', '1'],
        ]) +
        '<p>Final: <code>return 32</code>. Check by hand: a = 6, b = 3, c = 18, no jump, d = 8, e = 32 ✓.</p>' +
        '<p><strong>(b) · 4 marks, 1 per change</strong></p>' +
        '<ul><li>(2) <code>ADD R0, R0, #0</code>: algebraic identity → delete.</li>' +
        '<li>(3) <code>MUL R1, R0, 16</code>: strength reduction, 16 = 2⁴ → <code>SLL R1, R0, 4</code>.</li>' +
        '<li>(5) <code>LD R1, q</code> right after <code>ST q, R1</code>: redundant load → delete.</li>' +
        '<li>(6) <code>J L3</code> jumps to the very next line → delete.</li></ul>' +
        '<pre>LD   R0, p\nSLL  R1, R0, 4\nST   q, R1\nL3: ST r, R1</pre><p><strong>4 instructions</strong> remain.</p>' +
        '<p><strong>(c) · 1 mark</strong> Before propagation, line (5) tests the <em>variable</em> <code>flag</code>, so DCE cannot prove the jump is never taken; L1 still looks reachable. This is the phase-ordering problem (Lecture 25 p. 6 <code>debug</code> example): propagate first, or iterate to a fixed point.</p>' +
        '<p><strong>(d) · 1 mark</strong> Differential testing: compile at <code>-O0</code> and <code>-O2</code>, run both, and compare outputs (both must give 32). A unit test of the optimizer that checks the same output also earns the mark.</p>',
    },
  };
})();
