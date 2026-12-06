(() => {
  "use strict";

  // Authoring rules: docs/lesson-brief.md and research/ux-council/unified-spec.md §5 and §8.
  // One .is-focus per step, .is-evidence for the deciding fact, .is-done, .is-clash, and
  // .is-hidden for what a predict asks. No inline styles or hex colours. Exam cards use callouts.
  // Every count, address, leader set and loop trace was re-checked by a throwaway script
  // against subjects/compiler-design/notes/07-ast-types-tac.md.

  const esc = (value) => value.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  // Listing marks: [[x]] focus · {{x}} evidence · [?x?] hidden (predict answer) · [!x!] hidden focus · ~~x~~ done · !!x!! clash.
  const marks = (text) => esc(text)
    .replace(/\[!(.+?)!\]/g, '<span class="is-hidden is-focus">$1</span>')
    .replace(/\[\?(.+?)\?\]/g, '<span class="is-hidden">$1</span>')
    .replace(/\[\[(.+?)\]\]/g, '<span class="is-focus">$1</span>')
    .replace(/\{\{(.+?)\}\}/g, '<span class="is-evidence">$1</span>')
    .replace(/~~(.+?)~~/g, '<span class="is-done">$1</span>')
    .replace(/!!(.+?)!!/g, '<span class="is-clash">$1</span>');
  const pre = (text) => '<pre><code>' + marks(text) + '</code></pre>';
  const c = (text, cls) => '<code' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(text) + '</code>';
  const span = (cls, html) => '<span class="' + cls + '">' + html + '</span>';
  const p = (html, cls) => '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + html + '</p>';
  const board = (...parts) => '<div class="study-diagram">' + parts.join('') + '</div>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((part) => '<div>' + part + '</div>').join('') + '</div>';
  // A cell is a string or [html, class].
  const cell = (value) => Array.isArray(value) ? '<td class="' + value[1] + '">' + value[0] + '</td>' : '<td>' + value + '</td>';
  const table = (headers, records) =>
    '<table><thead><tr>' + headers.map((h) => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>' +
    records.map((cells) => '<tr>' + cells.map(cell).join('') + '</tr>').join('') + '</tbody></table>';
  const flow = (items) => '<div class="study-flow">' + items.map(([text, cls], i) =>
    (i ? '<span aria-hidden="true">→</span>' : '') + '<span' + (cls ? ' class="' + cls + '"' : '') + '>' + text + '</span>').join('') + '</div>';
  const stages = ['source', 'parser', 'AST', 'type check', 'TAC', 'basic blocks'];
  const pipeline = (focus, done = []) => flow(stages.map((s, i) => [s, i === focus ? 'is-focus' : done.includes(i) ? 'is-done' : '']));
  const callout = (kind, label, html) => '<div class="callout callout--' + kind + '"><p class="callout-label">' + label + '</p>' + html + '</div>';
  // Exam card: the question as printed, a recipe of at most 6 steps, the answer layout (the focus) and the top 3 traps.
  const examCard = ({ question, recipe, layout, traps }) => side(
    callout('exam', 'Exam card', p(question) + '<ol>' + recipe.map((r) => '<li>' + r + '</li>').join('') + '</ol>' +
      p('<strong>Answer layout.</strong> ' + layout, 'is-focus')),
    callout('trap', 'Top traps', '<ul>' + traps.map((t) => '<li>' + t + '</li>').join('') + '</ul>'),
  );

  const grammarKeep = p('<strong>Grammar</strong> ' + c('E → E + T | T') + ' · ' + c('T → T * F | F') + ' · ' + c('F → ( E ) | id'));
  const statementKeep = p('<strong>Statement</strong> ' + c('x = (a + b) * c') + ' · declarations ' + c('a, b : int') + ' · ' + c('c, x : real'));
  const relopKeep = p('<strong>Inverted tests</strong> ' + c('<') + ' ↔ ' + c('>=') + ' · ' + c('<=') + ' ↔ ' + c('>') + ' · ' + c('==') + ' ↔ ' + c('!='));

  const parseTree = String.raw`                 E
                 |
                 T
           /     |     \
          T      *      F
          |             |
          F             c
       /  |  \
      (   E   )
        / | \
       E  +  T
       |     |
       T     F
       |     |
       F     b
       |
       a`;
  const astTree = String.raw`        [[*]]
       / \
      +   c
     / \
    a   b`;
  const matrix = [
    'i = 1', 'j = 1', 't1 = 10 * i', 't2 = t1 + j', 't3 = 8 * t2', 't4 = t3 - 88', 'a[t4] = 0.0',
    'j = j + 1', 'if j <= 10 goto (3)', 'i = i + 1', 'if i <= 10 goto (2)', 'i = 1', 't5 = i - 1',
    't6 = 88 * t5', 'a[t6] = 1.0', 'i = i + 1', 'if i <= 10 goto (13)',
  ];
  // notes[n] = text written after line n (may carry marks).
  const listing = (notes = {}) => pre(matrix.map((line, i) => {
    const n = String(i + 1).padStart(2) + ')  ';
    return notes[i + 1] ? n + line.padEnd(20) + ' ← ' + notes[i + 1] : n + line;
  }).join('\n'));

  window.courseLesson = {
    title: "AST, types and intermediate code",
    intro: "Follow one statement, x = (a + b) * c, from its parse tree to an AST, through a type check with widening, into three-address code. Then cut TAC into basic blocks and translate if, while, for, do-while, break and continue into jumps.",
    sources: [
      {
        name: "TOC & Compiler Design Syllabus 2026(1).md",
        detail: "Lines 87–104 list the 16 topics of this block: parse tree vs. AST, syntax noise, static and dynamic types, type expressions, equivalence, widening, typing rules, TAC format, operands, instruction kinds, temporaries, TAC for expressions, leaders, basic blocks, IR for if/while/for/do-while, and break/continue labels.",
      },
      {
        name: "Lecture 15 - Lecture22.pdf",
        detail: "p. 2 defines the AST as a contraction of the parse tree. p. 3 works (a + b) * c: parse tree 18 nodes, AST 5 nodes. pp. 4–5 name the two kinds of concrete-syntax noise, delimiters and chain productions.",
      },
      {
        name: "Lecture 18 - Lec24_Type Checking (1).pdf",
        detail: "p. 2 static vs. dynamic checks, type system, sound and strongly typed. pp. 3–4 type expressions and constructors. pp. 5–8 typing rules, including the int/real rule for + on p. 6 and the function type double × char → int on p. 8. pp. 9–12 name and structural equivalence (vector and weight, p. 10), sequiv (p. 11) and cycles (p. 12).",
      },
      {
        name: "Lecture 19 - Lec25_ Intermediate Code Generation_Part1.pdf",
        detail: "pp. 4–5 DAG and the mknode/mkleaf rules. pp. 6–8 TAC for x + y * 2, a = b * -c + b * -c and a + a * (b - c) + (b - c) * d. p. 9 operand kinds. p. 10 the instruction list. pp. 12–14 quadruples, triples and indirect triples.",
      },
      {
        name: "Lecture 23 - Basic block and Flow Graphs.pdf",
        detail: "p. 1 basic-block definition and the three leader rules. pp. 1–2 the 17-line identity-matrix listing: leaders 1, 2, 3, 10, 12, 13 and blocks B1–B6. pp. 2–4 flow-graph edges, ENTRY/EXIT and loops.",
      },
      {
        name: "Lecture 26 - Code Generation Back End.pdf",
        detail: "p. 4 writes the while loop as L1: if i >= n goto L2 … goto L1, with the inverted test leaving the loop. The if, if-else, for, do-while and break/continue translations in this lesson are new examples in that style.",
      },
      {
        name: "TOC & CD Contest 2 Set A and Set B (2023 batch)",
        detail: "Set A: MCQs Q1, Q3, Q4, Q5, Q7, Q9; puzzles B1 (temporaries), B2 (1-D array address) and B4 (DAG nodes). Set B: MCQs Q1 and Q4 (short-circuit), puzzles B2 (DAG nodes) and B4 (2-D row-major address), match-the-column A, C, D, E. Worked answers are in subjects/compiler-design/notes/past-papers.md.",
      },
      {
        name: "The Compiler Notebook.html",
        detail: "§4.11 coercion and inttofloat. §5.3 translation scheme with newtemp. §5.4 array addressing. §5.5 basic blocks. Lectures 16–17 had no uploaded notes, so the statement-level AST, for, do-while and break/continue examples are marked as new examples.",
      },
    ],
    chapters: [
      // The film renderer records these start times in its timeline output.
      // Steps were renumbered when an exam-card step was added at the end of each chapter.
      { title: "Where this block starts", time: 0, step: 1 },
      { title: "Parse tree or AST?", time: 45.6, step: 5 },
      { title: "Types are rules checked before running", time: 129.3, step: 11 },
      { title: "Type-check the statement bottom-up", time: 227.033, step: 16 },
      { title: "Three-address code: one operator per line", time: 313.233, step: 20 },
      { title: "Quadruples, triples and the DAG", time: 440.7, step: 28 },
      { title: "Array address puzzles", time: 523.1, step: 33 },
      { title: "Leaders, basic blocks and the flow graph", time: 564.933, step: 35 },
      { title: "If and loops become jumps", time: 648.9, step: 41 },
      { title: "Short-circuit, break and continue", time: 726.833, step: 47 },
    ],
    steps: [
      // ---- 1 · where the block starts (1–4)
      {
        title: "What happens after the parser says yes",
        board: board(pipeline(1, [0]), p('The parser has checked the grammar. The program still cannot run.')),
        caption: 'The <span class="is-focus">parser</span> only says whether the line follows the grammar. This block adds three jobs: keep the meaning as an AST, check the types, and flatten everything into three-address code.',
        more: 'A compiler works in stages. TAC is short for three-address code. Each stage hands a simpler, more checked version of the program to the next one.',
      },
      {
        title: "Recap: the expression grammar",
        board: board(pre('E → E + T | T\n{{T → T * F | F}}\nF → [[( E )]] | id'),
          p('Lower level = binds tighter. <code>*</code> (level T) happens before <code>+</code> (level E).')),
        caption: 'Because <span class="is-evidence">T sits below E</span>, multiplication is grouped before addition. <span class="is-focus">Brackets</span> in F override that order.',
        more: 'This is the grammar from the parsing blocks. Each level handles one kind of operator, which is how a grammar encodes precedence.',
      },
      {
        title: "The line we follow through the block",
        board: board('<div class="study-tiles"><span class="is-focus">x = (a + b) * c</span></div>',
          p('Declarations: ' + c('a, b : int', 'is-evidence') + ' · ' + c('c, x : real', 'is-evidence') + ' (new example built on Lecture 15 p. 3)'),
          pipeline(-1, [0, 1])),
        caption: 'Two names are <span class="is-evidence">int</span> and two are real, and that mix matters at the type check. We take <span class="is-focus">this one statement</span> through tree, type check and TAC.',
      },
      {
        title: "Exam card: what this block asks",
        board: board(examCard({
          question: 'Contest 2 format: Section A 1-mark MCQs, Section B 2.5-mark one-line puzzles, Set B Section C match the column. The lectures also signal a 5–8 mark written “find the leaders, blocks and flow graph” or “write TAC for this loop”.',
          recipe: [
            'Parse tree → AST: both trees, node counts, the removed noise.',
            'Type of an expression: post-order table, sub-expression · rule · type.',
            'TAC for an expression: t1, t2, … one operator per line, copy last.',
            'Leaders and blocks: each leader with its rule, block table, flow graph with ENTRY/EXIT.',
            'TAC for control flow: labels, inverted test, goto back; do-while not inverted.',
          ],
          layout: 'Show every intermediate artifact. A bare final number earns the puzzle marks only.',
          traps: ['Counting brackets as AST nodes.', 'Two operators in one TAC line.', 'Missing the leader right after a conditional jump.'],
        })),
        caption: 'Contest 2 asks <span class="is-evidence">MCQs and one-line puzzles</span>, and the lectures signal one longer written question. Each chapter below ends with a card like this, showing <span class="is-focus">what to write</span>.',
      },
      // ---- 2 · parse tree vs AST (5–10)
      {
        title: "The parse tree keeps every rule",
        keep: grammarKeep,
        board: board(side(pre(parseTree),
          p('Parse tree: ' + span('is-evidence', '18 nodes') + ' (Lecture 15 p. 3)') +
          p('Meaning only (AST): ' + span('is-hidden is-focus', '5 nodes')))),
        caption: 'Every rule used is an inside node and every token, brackets included, is a leaf: <span class="is-evidence">18 nodes</span>. The meaning is only “add a and b, then multiply by c”, which needs far <span class="is-focus">fewer nodes</span>.',
        predict: {
          prompt: "How many nodes does a tree need to say only “add a and b, then multiply by c”? Type a number.",
          answer: '5',
          explain: "Two operators (*, +) plus three operands (a, b, c) make 5 nodes.",
          hint: "Count operators plus operand occurrences. Brackets and E, T, F make no node.",
          wrong: { '7': "7 keeps the two brackets. Brackets never become nodes.", '18': "18 is the parse tree, which still has the grammar scaffolding.", '3': "3 counts only the operands. The operators * and + are nodes too." },
        },
      },
      {
        title: "Noise 1: delimiters",
        board: board(table(['Delimiter', 'Its job in the text', 'In the AST'], [
          [[c('( )'), 'is-focus'], [ 'override precedence', 'is-evidence'], 'the tree shape: + sits below *'],
          [c('{ }'), 'start and end a block', 'one Block node'],
          [c(';'), 'end a statement', 'nothing'],
          [c(','), 'separate list items', 'nothing'],
          [c('if, while'), 'say which statement this is', 'the node kind: IfStmt, WhileStmt'],
        ])),
        caption: '<span class="is-evidence">Delimiters</span> help the parser find structure in flat text, and once the tree exists its shape shows that structure. So the delimiters are dropped, and <span class="is-focus">brackets</span> become the shape of the tree.',
      },
      {
        title: "Noise 2: chain productions",
        board: board(pre('a alone:   E → T → F → a     4 parse-tree nodes\n           [[a]]                 1 AST node'),
          p('Chain production = right side is ' + span('is-evidence', 'one non-terminal and nothing else') + ': ' + c('E → T') + ', ' + c('T → F') + '.'),
          p(c('E → ( E )') + ' is <em>not</em> a chain production: it has three symbols. It is delimiter noise.')),
        caption: 'A chain production such as E → T has <span class="is-evidence">one non-terminal and nothing else</span> on the right, so it adds no meaning. The AST collapses the whole chain to <span class="is-focus">the thing at its bottom</span>.',
        more: 'Chain productions exist only to encode precedence levels. They pass the same value up one level.',
        predict: {
          prompt: "Which of these is a chain production?",
          options: ["T → F", "F → ( E )", "E → E + T", "F → id"],
          correct: 0,
          explain: "T → F has exactly one non-terminal on the right and nothing else.",
          wrong: { 1: "F → ( E ) has three symbols on the right, ( E ). It is delimiter noise, not a chain.", 2: "E → E + T carries the operator +, so it means something.", 3: "id is a token (terminal), not a non-terminal." },
        },
      },
      {
        title: "The AST: operators inside, operands at the leaves",
        board: board(side(pre(astTree),
          table(['Production', 'Semantic rule'], [
            [c('E → E1 * E2'), c("E.nptr = mknode('*', E1.nptr, E2.nptr)")],
            [[c('E → ( E1 )'), 'is-evidence'], c('E.nptr = E1.nptr')],
            [c('E → id'), c('E.nptr = mkleaf(id, id.entry)')],
          ])), p('<strong>5 nodes</strong>: count = operators + operand occurrences.')),
        caption: 'The lecture builds the AST with mknode and mkleaf, and <span class="is-evidence">E → ( E1 )</span> just passes E1.nptr up. So brackets make no node and <span class="is-focus">*</span> becomes the root over + and c.',
        more: 'An abstract syntax tree (AST) keeps only the meaning: operators are inside nodes, operands are leaves.',
      },
      {
        title: "Statements lose their noise too (new example)",
        board: board(p(c('{ x = a + b; if (x > 0) y = x; }', 'is-evidence')), pre(String.raw`            [[Block]]
           /     \
      Assign      IfStmt
      /    \      /     \
     x      +    >       Assign
           / \  / \      /    \
          a  b x   0    y      x`), p('<code>{ }</code> → Block · <code>;</code> → gone · <code>if ( )</code> → IfStmt')),
        caption: 'The <span class="is-evidence">braces, semicolons and if</span> are statement-level noise. Braces become one <span class="is-focus">Block</span> node, semicolons vanish, and if becomes the node kind IfStmt.',
      },
      {
        title: "Exam card: parse tree → AST",
        board: board(examCard({
          question: 'Written style (Lecture 15 p. 3 works it for (a + b) * c): “Using E → E + T | T, T → T * F | F, F → ( E ) | id, draw the parse tree and the AST. How many nodes does each have?”',
          recipe: [
            'Draw the parse tree: every rule a node, every token a leaf.',
            'Delete delimiters: ( ) { } ; , and keywords.',
            'Collapse chain productions: E → T → F → id becomes id.',
            'Put each operator above its operands.',
            'Count: AST nodes = operators + operand occurrences.',
          ],
          layout: 'Both trees side by side, each with its node count, and one line naming the removed noise.',
          traps: ['Counting ( and ) as AST nodes.', 'Calling E → ( E ) a chain production.', 'Leaving E, T or F nodes in the AST.'],
        })),
        caption: 'The answer turns on <span class="is-evidence">the two kinds of noise</span>. Draw both trees, give <span class="is-focus">both counts</span>, and name what was removed.',
      },
      // ---- 3 · types (11–15)
      {
        title: "Static and dynamic checking",
        keep: '',
        board: board(table(['', 'When', 'Example language'], [
          ['<strong>Static</strong>', ['compile time, before the program runs', 'is-hidden is-focus'], 'C, Java'],
          ['<strong>Dynamic</strong>', ['run time, while the program runs', 'is-evidence'], 'Python'],
        ]), p(c('int x[100]; … x[i]') + ' → the bounds check usually must be <strong>dynamic</strong>: <code>i</code> is unknown until run time.')),
        caption: 'A type says what kind of value something holds, and a <span class="is-evidence">dynamic</span> check happens while the program runs. A <span class="is-focus">static</span> check happens at the other end, and type checking is one.',
        predict: {
          prompt: "Which statement best describes a statically typed language? (Contest 2 Set A Q4)",
          options: ["Types are checked mainly before execution", "Types are determined only after execution", "Type checking is skipped", "Variables cannot change values"],
          correct: 0,
          explain: "Static means compile time, before the program runs.",
          wrong: { 1: "“After execution” is the Dynamic row's run-time idea, and even that checks during the run.", 2: "Static typing still checks types, just early, at compile time.", 3: "Changing values is about constants, not typing." },
        },
      },
      {
        title: "Type system, type checker, sound, strongly typed",
        board: board(table(['Term', 'Plain meaning'], [
          [['type system', 'is-focus'], 'the collection of rules that gives each part of a program a type expression'],
          ['type checker', 'the compiler part that implements a type system'],
          ['sound type system', 'removes the need for run-time checks of type errors'],
          ['strongly typed', 'every program the compiler accepts runs without type errors'],
        ])),
        caption: 'These four definitions come from <span class="is-evidence">Lecture 18, page 2</span>. A <span class="is-focus">type system</span> is the rule book, and the type checker is the referee that applies it.',
        more: 'In practice some checks still happen at run time, so most languages are not strictly strongly typed.',
      },
      {
        title: "Type expressions and constructors",
        board: board(table(['Constructor', 'Type expression', 'Example'], [
          ['array', c('array(I, T)'), c('array(0..99, int)')],
          ['product', c('T1 × T2'), c('int × int')],
          ['record', 'product with field names', c('struct { double r; int i; }')],
          ['pointer', c('pointer(T)'), c('pointer(int)')],
          ['function', [c('D → R'), 'is-evidence'], [c('int f(double x, char y)') + ' : ' + c('double × char → int'), 'is-focus']],
        ]), p('Basic types: <code>int, real, char, boolean</code>, plus <code>void</code> and <code>type_error</code>.')),
        caption: 'A type constructor builds a bigger type from smaller ones, and a function is written <span class="is-evidence">D → R</span>. So <span class="is-focus">int f(double x, char y)</span> has type double × char → int.',
        more: 'A type expression writes a type down, built from basic types the way an arithmetic expression is built from numbers.',
        predict: {
          prompt: "Which of these is a type constructor? (Contest 2 Set A Q1)",
          options: ["Array", "Assignment", "Comparison", "Branch"],
          correct: 0,
          explain: "array(I, T) builds a new type from an index range and an element type.",
          wrong: { 1: "Assignment is a statement; it is not a row of the Constructor column.", 2: "Comparison is an operator that produces a boolean value, not a type builder.", 3: "A branch is control flow; it is not in the Constructor column." },
        },
      },
      {
        title: "Name vs. structural equivalence",
        board: board(pre('type vector = array [1..10] of real\ntype weight = array [1..10] of real\nvar x, y : vector;\nvar z    : weight;'),
          table(['Rule', 'x and y', 'x and z'], [
            ['Name (nominal)', 'equivalent', ['<strong>different</strong>: vector ≠ weight', 'is-evidence']],
            ['Structural', 'equivalent', ['<strong>equivalent</strong>: both array(1..10, real)', 'is-hidden is-focus']],
          ]),
          p('Cycles break structural checking: ' + c('type link = ↑cell; cell = record x: int, next: link end') + '.')),
        caption: 'Name equivalence compares only names, so <span class="is-evidence">vector ≠ weight</span>. Structural equivalence compares the shape instead, which decides <span class="is-focus">x and z</span>.',
        more: 'Structural: the same basic type, or the same constructor applied to equivalent parts. A type that refers to itself, like a linked-list cell, would make structural comparison go round forever.',
        predict: {
          prompt: "Two separately declared records have the same field types in the same order. Under structural equivalence they are: (Contest 2 Set A Q7)",
          options: ["Equivalent", "Different", "Invalid", "Dynamically typed"],
          correct: 0,
          explain: "Structural equivalence compares the shape, not the declared name.",
          wrong: { 1: "“Different” is the Name (nominal) row, vector ≠ weight.", 2: "Both declarations are legal type declarations.", 3: "Equivalence is about comparing types, not when they are checked." },
        },
      },
      {
        title: "Exam card: type theory MCQs",
        board: board(examCard({
          question: 'Contest 2 Set A, 1 mark each: Q1 “Which is a type constructor?” · Q4 “Which best describes a statically typed language?” · Q7 “Same field types, same order, structural equivalence?”',
          recipe: [
            'Static = compile time; dynamic = run time.',
            'Constructors: array, product ×, record, pointer, function →.',
            'Function type: argument types joined by ×, then →, then the result.',
            'Name equivalence: same declared name.',
            'Structural equivalence: same constructor on equivalent parts.',
          ],
          layout: 'One letter for an MCQ. For a short answer, state the rule and give the vector/weight pair.',
          traps: ['vector and weight are different under name equivalence.', 'Assignment and branch are not type constructors.', 'An array bounds check on an unknown i is dynamic.'],
        })),
        caption: 'These questions test <span class="is-evidence">five definitions</span>. Learn the <span class="is-focus">vector/weight pair</span> as the example for both equivalence rules.',
      },
      // ---- 4 · type checking (16–19)
      {
        title: "Type-check bottom-up: the leaves and the plus",
        keep: statementKeep,
        board: board(side(pre(String.raw`          =
        /   \
  x:real      *
            /   \
       [[+ : int]]    c:real
         /   \
    {{a:int}}   {{b:int}}`), table(['Node', 'Rule', 'Type'], [
          ['a, b, c, x', 'lookup in the symbol table', 'int, int, real, real'],
          [c('a + b'), 'int + int → int', 'int'],
          [c('(a + b) * c'), 'int * real → ?', span('is-hidden', 'real')],
        ]))),
        caption: 'The leaves <span class="is-evidence">a:int and b:int</span> come from the declarations, and the checker walks in post-order, children first. So <span class="is-focus">a + b</span> is int + int, which gives int.',
        predict: {
          prompt: "The * node has int on the left (a + b) and real on the right (c). What is its type?",
          options: ["real, with the int widened", "int, with c narrowed", "type_error"],
          correct: 0,
          explain: "Lecture 18 p. 6: int with real gives real. The int side is promoted (widened).",
          wrong: { 1: "Narrowing c:real to int could lose the fraction, so the rule never does that.", 2: "Mixed int/real arithmetic is allowed; the int from a + b is converted." },
        },
      },
      {
        title: "Widening at the * node, then the assignment",
        board: board(table(['Node', 'Rule', 'Type'], [
          [c('a + b'), 'int + int → int', 'int'],
          [c('(a + b) * c'), ['int * real → real · <strong>int widened</strong>', 'is-evidence'], ['real', 'is-focus']],
          [c('x = …'), 'id.type = E.type: real = real', 'void ✓'],
          [c('i = x + 1'), 'int ≠ real (would narrow)', ['type_error', 'is-clash']],
        ]), p('The checker records the widening, so code generation inserts ' + c('t2 = inttofloat t1') + '.')),
        caption: '<span class="is-evidence">Widening</span> converts int to real, which can hold every int value, so the * node is <span class="is-focus">real</span>. The assignment real = real is void, but storing real into an int narrows and gives type_error.',
        more: 'Widening is safe because no value is lost. A correct statement gets type void. Narrowing (real → int) could lose the fraction, so the lecture rule rejects it.',
      },
      {
        title: "Typing rules for Boolean expressions and statements",
        board: board(table(['Construct', 'Rule'], [
          [c('E1 + E2'), 'int,int → int; any real → real; else type_error'],
          [[c('E1 < E2'), 'is-evidence'], 'both numbers (or both char) → boolean'],
          [[c('E1 and E2'), 'is-focus'], 'both boolean → boolean, else type_error'],
          [c('E1 [ E2 ]'), 'E2 int and E1 array(s, t) → t'],
          [c('E1 ↑'), 'E1 pointer(t) → t'],
          [c('if E then S1'), 'E boolean → S1.type'],
          [c('while E do S1'), 'E boolean → S1.type'],
          [c('S1 ; S2'), 'both void → void'],
        ]), p(c('b and i') + ' with <code>i : int</code> → ' + span('is-clash', 'type_error') + ', and the error passes up.'),
          p('<strong>Coercion</strong> = implicit conversion inserted by the compiler. <strong>Cast</strong> = explicit, such as ' + c('(float) i') + '.')),
        caption: '<span class="is-evidence">Comparisons</span> produce boolean whatever numbers they compare. <span class="is-focus">and</span> needs two booleans, so b and i is type_error.',
        more: 'Every rule has the same shape: look at the children\'s types and decide the parent\'s type, or report type_error. if and while need a boolean condition.',
        predict: {
          prompt: "Declarations i : int, x : real, b : boolean. What is the type of  i < x and b ?",
          options: ["boolean", "real", "type_error, because i and x differ", "int"],
          correct: 0,
          explain: "i < x compares two numbers → boolean. boolean and boolean → boolean.",
          wrong: { 1: "The E1 < E2 row says a comparison produces boolean, not a number.", 2: "The E1 < E2 row allows any two numbers, so int < real is fine.", 3: "The E1 and E2 row produces boolean, not int." },
        },
      },
      {
        title: "Exam card: the type of an expression",
        board: board(examCard({
          question: 'Contest 2 Set A Q5: “Why is an AST type-checked in post-order?” → child types are available before the parent. Written: “Give the type of each sub-expression of x = (a + b) * c.”',
          recipe: [
            'Write each name\'s type from the declarations.',
            'Work bottom-up, one row per sub-expression.',
            'Mixed int/real arithmetic → real; say “int widened to real”.',
            'Relational → boolean; and/or need boolean operands.',
            'Assignment: equal types → void, else type_error.',
          ],
          layout: 'A table with columns sub-expression · rule · type. The last row is the statement: void or type_error.',
          traps: ['Calling int + real a type_error: it is real.', 'Accepting real stored into int: it narrows, so type_error.', 'Giving a comparison a number type: it is boolean.'],
        })),
        caption: 'Post-order works because <span class="is-evidence">child types come first</span>. Write <span class="is-focus">one row per node</span> and name the widening where it happens.',
      },
      // ---- 5 · TAC (20–27)
      {
        title: "Three-address code: one operator per line",
        board: board('<div class="study-tiles"><span class="is-focus">x = y op z</span></div>',
          p(c('x = a + b * c', 'is-clash') + ' two operators · ' + c('t1 = b * c', 'is-evidence') + ' one')),
        caption: 'Each TAC instruction has <span class="is-evidence">at most one operator</span> on the right. So the form is <span class="is-focus">x = y op z</span>: at most three addresses, two operands and a result.',
        more: 'Three-address code is a list of tiny instructions. Think of an assembly line where each worker does one small job.',
      },
      {
        title: "Operands: names, constants, temporaries",
        board: board(pre('t1 = {{y}} * {{2}}'), table(['Address', 'Kind'], [
          [c('y'), 'a <strong>name</strong> from the source program'],
          [c('2'), 'a <strong>constant</strong>'],
          [[c('t1'), 'is-focus'], 'a compiler-generated <strong>temporary</strong>'],
        ])),
        caption: 'In t1 = y * 2, <span class="is-evidence">y and 2</span> are a name and a constant. The result <span class="is-focus">t1</span> is a temporary the compiler made for a half-finished value.',
        predict: {
          prompt: "Which may appear as a TAC operand? (Contest 2 Set B Q1)",
          options: ["Constant", "Variable name", "Temporary", "All of these"],
          correct: 3,
          explain: "Lecture 19 p. 9: an address is a name, a constant or a compiler-generated temporary.",
          wrong: { 0: "The constant 2 can, but so can the name y and the temporary t1 in the same line.", 1: "The name y can, but so can 2 and t1.", 2: "The temporary t1 can, but so can y and 2." },
        },
      },
      {
        title: "The instruction kinds",
        board: board(table(['Form', 'Kind', 'Example'], [
          [[c('x = y op z'), 'is-focus'], 'binary (arithmetic, relational, logical)', c('t2 = a < b')],
          [c('x = op y'), 'unary', c('t1 = minus c')],
          [[c('x = y'), 'is-evidence'], 'copy', c('a = t5')],
          [c('goto L'), 'unconditional jump', c('goto L1')],
          [c('if x relop y goto L'), 'conditional jump', c('if j <= 10 goto (3)')],
          [c('ifFalse x goto L'), 'jump on a boolean', c('ifFalse t1 goto L2')],
          [c('param x; call p, n'), 'procedure call', c('param x; call p, 1')],
          [c('x = y[i]  x[i] = y'), 'indexed copy', c('a[t4] = 0.0')],
          [c('x = &y  x = *y  *x = y'), 'address and pointer', c('p = &a')],
        ])),
        caption: 'Lecture 19, page 10, lists these forms, and a <span class="is-evidence">copy</span> has no operator at all. Arithmetic, relational and logical operators all share <span class="is-focus">the binary form</span>.',
      },
      {
        title: "newtemp and the translation scheme",
        board: board(pre("S → id = E     { gen(id.name '=' E.addr) }\nE → E1 + E2    { [[E.addr = newtemp()]]; gen(E.addr '=' E1.addr '+' E2.addr) }\nE → - E1       { E.addr = newtemp(); gen(E.addr '=' 'minus' E1.addr) }\nE → ( E1 )     { E.addr = E1.addr }\nE → id         { E.addr = id.name }"),
          p('Rule of thumb: ' + span('is-evidence', 'one new temporary per operator') + '. Copies and brackets make none.'),
          p('First line for ' + c('x = (a + b) * c') + ': ' + span('is-hidden', c('t1 = a + b')))),
        caption: 'TAC is generated by a <span class="is-evidence">post-order</span> walk of the AST. Every operator calls <span class="is-focus">newtemp()</span>, which returns a fresh t1, t2, t3, … and never restarts.',
        more: 'The statement ends with a copy into the target variable. Brackets only pass E1.addr up.',
        predict: {
          prompt: "Type the first TAC instruction for x = (a + b) * c.",
          answer: ['t1 = a + b', 't1 = b + a'],
          explain: "Post-order: the deepest operator, the bracketed +, comes first.",
          hint: "Which operator sits lowest in the AST? The brackets put it below *.",
          wrong: { 't1 = b * c': "The brackets put + below *, so * must wait for a + b.", 't1 = inttofloat a': "The widening applies to the int result of a + b, so a + b is computed first.", 'x = t1': "The copy into x is always the last line." },
        },
      },
      {
        title: "TAC for our statement",
        board: board(pre('t1 = a + b\n[[t2 = inttofloat t1]]   ← {{widening recorded by the checker}}\nt3 = t2 * c\nx  = t3'),
          p('Three temporaries: one for <code>+</code>, one for the conversion, one for <code>*</code>.')),
        caption: 'The checker <span class="is-evidence">recorded a widening</span> at the * node. It becomes its own unary line, <span class="is-focus">t2 = inttofloat t1</span>, and the final copy x = t3 makes no temporary.',
      },
      {
        title: "Contest: x = a + b * c and counting temporaries",
        keep: '',
        board: board(side(
          pre('x = a + b * c\nt1 = b * c\nt2 = a + t1\nx  = t2'),
          pre('(a + b) * (c - d) / e\n[?t1 = a + b?]\n[?t2 = c - d?]\n[?t3 = t1 * t2?]\n[?t4 = t3 / e?]')),
          p('Contest 2 Set A Q9 → ' + c('t1 = b * c', 'is-evidence') + ' first. Set A puzzle B1 → temporaries: ' + span('is-hidden is-focus', '4'))),
        caption: 'Precedence puts <span class="is-evidence">* before +</span>, brackets first, and equal precedence left to right. To count <span class="is-focus">temporaries</span> from the tree, count the operators.',
        predict: {
          prompt: "How many temporaries for (a + b) * (c - d) / e, one per binary operation? Type a number.",
          answer: '4',
          explain: "Operators +, -, *, / give four temporaries.",
          hint: "List the operators in the expression; brackets are not operators.",
          wrong: { '3': "Count again: +, -, * and / are four operators.", '5': "Five would count the brackets or a copy; neither makes a temporary.", '2': "Each operator needs its own temporary, not one per bracket pair." },
        },
      },
      {
        title: "Relational and logical operators in TAC",
        board: board(pre('flag = a < b and c < d\n\n{{t1 = a < b}}\n{{t2 = c < d}}\n[[t3 = t1 and t2]]\nflag = t3'),
          p('As a <strong>value</strong>: one temporary per operator. Inside <code>if</code>/<code>while</code>: conditions become <strong>jumps</strong> (later steps).')),
        caption: 'When a result is stored, <span class="is-evidence">relational operators</span> are ordinary binary operators with their own temporaries. Then <span class="is-focus">and</span> combines t1 and t2 in one more line.',
        more: 'This is a new example in the lecture\'s format. Inside an if or while condition the compiler uses jumps instead, as the last two chapters show.',
      },
      {
        title: "Exam card: TAC for an expression",
        board: board(examCard({
          question: 'Contest 2 Set A Q9: “Which is the TAC for x = a + b * c?” (1 mark) · Set A Section B Q1: “How many temporaries for (a + b) * (c - d) / e?” (2.5 marks)',
          recipe: [
            'Put in the implicit brackets by precedence and left-to-right order.',
            'Post-order: innermost operator first, one new temporary each.',
            'Write a widening as its own inttofloat line if the checker recorded one.',
            'Last line: copy into the target, x = tk.',
            'Temporaries from the tree = number of operators.',
          ],
          layout: 'Numbered lines t1 = …, t2 = …, one operator each, copy last. A puzzle wants one number.',
          traps: ['Writing t1 = a + b first for a + b * c.', 'Two operators in one line.', 'Counting the final copy as a temporary.'],
        })),
        caption: 'Every TAC answer follows <span class="is-evidence">precedence, then post-order</span>. Write <span class="is-focus">one operator per numbered line</span> and end with the copy.',
      },
      // ---- 6 · representations and DAG (28–32)
      {
        title: "Quadruples",
        board: board(pre('a = b * -c + b * -c'), table(['#', 'op', 'arg1', 'arg2', 'result'], [
          ['0', 'minus', 'c', ['', 'is-evidence'], 't1'], ['1', '*', 'b', 't1', 't2'], ['2', 'minus', 'c', '', 't3'],
          ['3', '*', 'b', 't3', 't4'], [['4', 'is-focus'], '+', 't2', 't4', 't5'], ['5', '=', 't5', '', 'a'],
        ])),
        caption: 'Quadruples have four fields, op, arg1, arg2 and result, and a unary minus leaves <span class="is-evidence">arg2 empty</span>. Row <span class="is-focus">4</span> adds the two results t2 and t4 by name.',
        more: 'TAC can be stored in three ways: quadruples, triples and indirect triples. This is the lecture\'s own example (Lecture 19 p. 12).',
      },
      {
        title: "Triples and indirect triples",
        board: board(table(['#', 'op', 'arg1', 'arg2'], [
          ['0', 'minus', 'c', ''], ['1', '*', 'b', ['<strong>(0)</strong>', 'is-evidence']], ['2', 'minus', 'c', ''],
          ['3', '*', 'b', ['<strong>(2)</strong>', 'is-evidence']], ['4', '+', ['(1)', 'is-focus'], '(3)'], ['5', '=', 'a', '(4)'],
        ]), p('<strong>Indirect triples</strong>: a separate list 35 → (0), 36 → (1), …, 40 → (5) gives the execution order.')),
        caption: 'Triples drop the result field, so a later row refers to an earlier result by <span class="is-evidence">position</span>, like (0). Row 4 adds <span class="is-focus">(1)</span> and (3), the results of rows 1 and 3.',
        more: 'Moving a triple would break those position numbers, so indirect triples keep a list of pointers: the optimiser reorders the list, not the triples.',
        predict: {
          prompt: "Which representation uses only op, arg1, arg2 and refers to results by instruction position? (Contest 2 Set A Q3)",
          options: ["Triples", "Quadruples", "Syntax trees", "Postfix notation"],
          correct: 0,
          explain: "Three fields and position references such as (0) mean triples.",
          wrong: { 1: "Quadruples have a fourth field, result, holding a temporary name such as t1.", 2: "A syntax tree is not a numbered instruction table.", 3: "Postfix has no fields and no (0)-style positions." },
        },
      },
      {
        title: "The DAG shares identical subtrees",
        board: board(side(
          pre('Syntax tree (5 temps)\nt1 = minus c\nt2 = b * t1\n~~t3 = minus c~~\n~~t4 = b * t3~~\nt5 = t2 + t4\na  = t5'),
          pre('DAG (shared b * -c)\nt1 = minus c\n{{t2 = b * t1}}\n[[t5 = t2 + t2]]\na  = t5')),
          p('Before making a node, <code>mknode</code>/<code>mkleaf</code> check whether an identical node already exists and return it.')),
        caption: 'The DAG builds <span class="is-evidence">b * -c</span> once and reuses it. So the + node reads <span class="is-focus">t2 + t2</span>, and the lecture\'s DAG version needs only three temporaries.',
        more: 'A DAG (directed acyclic graph) is a syntax tree in which identical subtrees are stored once (Lecture 19 p. 7).',
      },
      {
        title: "Counting DAG nodes (Contest puzzle)",
        board: board(pre('(a + b) * (a + b) - (a + b)\n\nn1 = leaf a\nn2 = leaf b\n{{n3 = +(n1, n2)}}    built once, reused three times\nn4 = *(n3, n3)\nn5 = -(n4, n3)    root'),
          p('2 unique leaves + 3 unique operators = ' + span('is-focus', '5 nodes') + ' (the plain tree would have 11).'),
          p('Set B: ' + c('(p - q) * (p - q) + (p - q) / r') + ' → ' + span('is-hidden', '7 nodes'))),
        caption: 'DAG nodes are unique leaves plus unique operators, and <span class="is-evidence">a + b</span> is built only once. So the Set A puzzle has <span class="is-focus">5 nodes</span>, against 11 in the plain tree.',
        predict: {
          prompt: "Contest 2 Set B: how many DAG nodes for (p - q) * (p - q) + (p - q) / r? Type a number.",
          answer: '7',
          explain: "Leaves p, q, r (3); the shared -, then *, / and + (4). 3 + 4 = 7.",
          hint: "Count each distinct leaf once, then each distinct operator node once.",
          wrong: { '13': "13 is the plain syntax tree, which repeats p - q three times.", '5': "5 forgets the leaf r and the / node.", '6': "Count the operators again: -, *, / and + are four distinct nodes." },
        },
      },
      {
        title: "Exam card: DAG and representations",
        board: board(examCard({
          question: 'Contest 2 Set A Section B Q4 (2.5 marks): “How many nodes in the DAG for (a + b) * (a + b) - (a + b)?” · Set A Q3 (1 mark): “Which representation uses op, arg1, arg2 and refers to results by position?”',
          recipe: [
            'Write each distinct leaf once.',
            'Build each distinct operator node once; reuse it when it repeats.',
            'DAG nodes = unique leaves + unique operators.',
            'Quadruples: op, arg1, arg2, result.',
            'Triples: op, arg1, arg2 with (n) references; indirect triples add a pointer list.',
          ],
          layout: 'One number for the puzzle, ideally with the node list n1 … nk. For representations, a table with # · op · arg1 · arg2 (· result).',
          traps: ['Counting a + b once per use.', 'Forgetting a leaf that appears only once, such as r.', 'Mixing up triples (3 fields) and quadruples (4).'],
        })),
        caption: 'The DAG puzzle counts <span class="is-evidence">each distinct node once</span>. Write the <span class="is-focus">node list</span> so the count can be checked.',
      },
      // ---- 7 · arrays (33–34)
      {
        title: "Array address puzzles",
        board: board(table(['Layout', 'Formula', 'Contest example'], [
          ['1-D', c('base + (i − low) × width'), c('A[6]: 1000 + (6 − 1) × 4 = 1020')],
          ['2-D row-major, from 0', [c('base + (i × ncols + j) × width'), 'is-evidence'], c('B[3][5], B[2][3]: 2000 + (2 × 5 + 3) × 4 = 2052')],
        ]), p('Row-major ' + c('C[4][6]') + ', from 0, base 500, width 4. Address of ' + c('C[3][2]') + ': ' + span('is-hidden is-focus', '580'))),
        caption: 'Count the elements before the one you want with the <span class="is-evidence">row-major formula</span>, multiply by the width, and add the base. Apply it to <span class="is-focus">C[3][2]</span>.',
        more: 'Row-major means whole rows are stored one after another (Notebook §5.4). The matrix listing in the next chapter uses this idea: t3 = 8 * t2 and t4 = t3 - 88 compute an offset for a[t4].',
        predict: {
          prompt: "Row-major C[4][6], indexed from 0, base 500, width 4. Type the address of C[3][2].",
          answer: '580',
          explain: "3 × 6 + 2 = 20 elements before it; 20 × 4 = 80; 500 + 80 = 580.",
          hint: "Elements before = i × ncols + j, with ncols = 6.",
          wrong: { '572': "572 uses 3 × 6 = 18 and forgets the column j = 2.", '556': "556 multiplies the row by 4 (the number of rows) instead of ncols = 6.", '596': "596 counts four elements too many: 3 × 6 + 2 is 20, not 24." },
        },
      },
      {
        title: "Exam card: array address",
        board: board(examCard({
          question: 'Contest 2 Set A Section B Q2 (2.5 marks): 1-D, base 1000, low 1, width 4, find A[6] → 1020. Set B Section B Q4: row-major B[3][5], base 2000, width 4, find B[2][3] → 2052.',
          recipe: [
            'Read off base, width, and low (1-D) or ncols (2-D).',
            '1-D: elements before = i − low.',
            '2-D row-major from 0: elements before = i × ncols + j.',
            'Multiply by the width.',
            'Add the base.',
          ],
          layout: 'The formula, the numbers substituted, then the final address.',
          traps: ['Forgetting − low when the array starts at 1.', 'Using the number of rows instead of ncols.', 'Forgetting to add the column j.'],
        })),
        caption: 'Both contest sets asked an <span class="is-evidence">address puzzle</span>. Show <span class="is-focus">the formula with numbers in it</span> before the final address.',
        more: 'Array addressing is not a listed topic of this block, but it was asked in Contest 2 (Notebook §5.4).',
      },
      // ---- 8 · blocks (35–40)
      {
        title: "Basic blocks and the lecture listing",
        board: board(listing({ 9: '{{jump}}', 11: '{{jump}}', 17: '{{jump}}' }), p('Jumps: lines 9, 11, 17', 'is-focus')),
        caption: 'A basic block is entered only at the top and left only at the bottom, and <span class="is-evidence">jumps</span> break that flow. So the first job is to <span class="is-focus">find every jump</span>: lines 9, 11 and 17.',
        more: 'A basic block is a maximal run of instructions with no way in except the top and no way out except the bottom, like a road with no junctions. A leader is the first instruction of a block.',
      },
      {
        title: "The three leader rules",
        board: board(listing({ 1: 'rule 1: first', 2: 'rule 2: target of 11', 3: 'rule 2: target of 9', 9: '{{jump}}', 10: '[?rule 3: after 9?]', 11: '{{jump}}', 12: '[?rule 3: after 11?]', 13: 'rule 2: target of 17', 17: '{{jump}}' }),
          p('<strong>Leaders: 1, 2, 3, ' + span('is-hidden', '10') + ', ' + span('is-hidden', '12') + ', 13</strong>', 'is-focus')),
        caption: 'Rule 1 is the first line and rule 2 is every jump target, already marked. Rule 3 adds every line right after a <span class="is-evidence">jump</span>, which completes <span class="is-focus">the leader list</span>.',
        more: '<em>Pehla, jahan jump aaye, aur jump ke baad wala.</em> Line 17 is the last line, so nothing follows it inside the listing.',
        predict: {
          prompt: "Rule 3: which lines immediately follow a jump in this listing? Type the line numbers, separated by a comma.",
          answer: ['10, 12', '12, 10', '10 and 12', '10 12'],
          whitespace: 'tokens',
          explain: "The jumps are 9, 11 and 17. Lines 10 and 12 follow them; nothing follows 17.",
          hint: "Find the jump lines 9, 11 and 17, then add one to each that is still inside the listing.",
          wrong: { '2, 3, 13': "Those are jump targets (rule 2).", '9, 11, 17': "Those are the jumps themselves. They end blocks; they don't start them.", '10, 12, 18': "There is no line 18 in the listing." },
        },
      },
      {
        title: "Cut the listing into blocks",
        board: board(p('Sorted leaders: ' + span('is-evidence', '1, 2, 3, 10, 12, 13')), table(['Block', 'Instructions', 'Ends with'], [
          ['B1', '1', 'falls through'], ['B2', '2', 'falls through'], ['B3', ['3 to 9', 'is-focus'], c('if j <= 10 goto B3')],
          ['B4', '10 to 11', c('if i <= 10 goto B2')], ['B5', '12', 'falls through'], ['B6', '13 to 17', c('if i <= 10 goto B6')],
        ])),
        caption: 'Each block runs from one <span class="is-evidence">leader</span> up to, but not including, the next. Six leaders give six blocks, so <span class="is-focus">B3 is lines 3 to 9</span>.',
        more: 'This is the instructor\'s own listing and block table (Lecture 23 p. 1).',
      },
      {
        title: "Draw the flow graph",
        board: board(pre(String.raw`         ENTRY
           |
    B1  [ i = 1 ]
           |
    B2  [ j = 1 ] <----------------------------+
           |                                   |
    B3  [ t1 = 10 * i ... j = j + 1  ] <--+    |
        [ if j <= 10 goto B3         ] ---+    |
           |                                   |
    B4  [ i = i + 1                  ]         |
        [[[ if i <= 10 goto B2         ]]] --------+
           |
    B5  [ i = 1 ]
           |
    B6  [ t5 = i - 1 ... i = i + 1   ] <--+
        [ if i <= 10 goto B6         ] ---+
           |
          EXIT`)),
        caption: 'Draw an edge for each jump and a fall-through edge to the next block, unless the block ends in an unconditional goto. Look at <span class="is-focus">B4\'s last line</span> to decide its edges.',
        more: 'Nodes are blocks. Add ENTRY and EXIT. Rewrite goto (3) as goto B3.',
        predict: {
          prompt: "B4 ends with  if i <= 10 goto B2. Which edges leave B4?",
          options: ["B4 → B2 and B4 → B5", "Only B4 → B2", "Only B4 → B5", "B4 → B3"],
          correct: 0,
          explain: "A conditional jump has two ways out: the jump to B2 and the fall-through to B5.",
          wrong: { 1: "When i <= 10 is false, control falls through to B5.", 2: "When i <= 10 is true, control jumps to B2.", 3: "Nothing in B4 names B3; its jump target is B2." },
        },
      },
      {
        title: "Find the loops",
        board: board(table(['Loop', 'Entry', 'Back edge'], [
          ['{B3}', 'B3', 'B3 → B3'], ['{B6}', 'B6', 'B6 → B6'], [['{B2, B3, B4}', 'is-focus'], 'B2', ['B4 → B2', 'is-evidence']],
          [['{B2}', 'is-clash'], 'B2', 'none'],
        ]), p('Edges: ENTRY→B1, B1→B2, B2→B3, B3→B3, B3→B4, B4→B2, B4→B5, B5→B6, B6→B6, B6→EXIT.')),
        caption: '<span class="is-evidence">B4 → B2</span> is a back edge into B2, the one entry of that set. So the outer loop is <span class="is-focus">{B2, B3, B4}</span>, while B2 alone has no edge back to itself.',
        more: 'A loop is a set of blocks with one entry, where every block in the set can get back to that entry without leaving the set.',
      },
      {
        title: "Exam card: leaders, blocks, flow graph",
        board: board(examCard({
          question: 'Signalled by Lecture 23, which works it in full (expect 5–8 marks): “Find the leaders, construct the basic blocks and draw the flow graph for this TAC.”',
          recipe: [
            'Number every instruction.',
            'Leaders: the first; every jump target; every line right after a jump. Write the rule beside each.',
            'Sort the leaders; a block runs to the line before the next leader.',
            'Edges: jump → target block; fall-through unless the block ends in goto.',
            'Add ENTRY and EXIT; rewrite goto (n) as goto Bk.',
            'Name the loops by their back edges.',
          ],
          layout: 'Leader list with the rule beside each, a block table (block · lines · ends with), then the flow graph.',
          traps: ['Missing the rule-3 leader after a conditional jump.', 'A fall-through edge after an unconditional goto.', 'Calling B2 alone a loop.'],
        })),
        caption: 'The marks sit in <span class="is-evidence">three artifacts</span>: leaders, blocks and edges. Write <span class="is-focus">the rule beside each leader</span> so the examiner sees why.',
      },
      // ---- 9 · control flow (41–46)
      {
        title: "if-then: jump over the body on the inverted test",
        keep: relopKeep,
        board: board(pre('if ({{a < b}}) x = x + 1;\n\n    [[if a >= b goto L1]]\n    t1 = x + 1\n    x = t1\nL1:')),
        caption: 'TAC has only labels and jumps, and the body must be skipped when <span class="is-evidence">a &lt; b</span> is false. So the code tests the inverted condition, <span class="is-focus">if a &gt;= b goto L1</span>.',
        more: 'A label is a bookmark a jump can reach. You may also write ifFalse a < b goto L1.',
      },
      {
        title: "if-then-else: the then-part jumps over the else-part",
        board: board(pre('if (a < b) m = b - a; else m = a - b;\n\n    {{if a >= b goto L1}}\n    t1 = b - a\n    m = t1\n    [[goto L2]]          // skip the else-part\nL1: t2 = a - b\n    m = t2\nL2:'),
          p('Check: a = 1, b = 5 → m = 4 · a = 9, b = 2 → m = 7')),
        caption: 'The <span class="is-evidence">false case</span> jumps to L1, where the else-part starts. After the then-part, <span class="is-focus">goto L2</span> skips the else-part, and both paths meet at L2.',
      },
      {
        title: "while: test at the top, goto back",
        board: board(pre('while ({{i < n}}) { s = s + i; i = i + 1; }      (Lecture 26 p. 4)\n\nL1: [!if i >= n goto L2!]\n    s = s + i\n    i = i + 1\n    goto L1\nL2:'),
          p('Blocks: B1 = the test, B2 = body + goto. Edges B1→B2, B2→B1, B1→EXIT.')),
        caption: 'The loop must stop when <span class="is-evidence">i &lt; n</span> becomes false. Write <span class="is-focus">the test at L1</span> that leaves the loop, in the instructor\'s style.',
        more: 'This is the instructor\'s pattern: put the test at a label, leave on the inverted condition, run the body, then goto the test again. The exit label L2 is the statement after the loop.',
        predict: {
          prompt: "Type the instruction at L1 for while (i < n).",
          answer: ['if i >= n goto L2', 'ifFalse i < n goto L2'],
          explain: "Leave the loop on the inverted test: i < n false means i >= n, so jump to the exit L2.",
          hint: "Invert < using the strip above, and jump to the exit label.",
          wrong: { 'if i < n goto L2': "That leaves the loop while i < n is still true. Invert < to >=.", 'if i > n goto L2': "The inverse of < is >=, not >. With >, the body would still run when i = n.", 'if i >= n goto L1': "L1 is the test itself. The exit label is L2." },
        },
      },
      {
        title: "for: init, test, body, step",
        board: board(pre('for (i = 1; i <= 10; i = i + 1) s = s + i;\n\n    {{i = 1}}                 init, once\nL1: if i > 10 goto L3     test\n    s = s + i             body\n[!L2: i = i + 1!]             step\n    goto L1\nL3:'),
          p('Trace: s = 55. (New example.)')),
        caption: 'A for loop is a while loop with an <span class="is-evidence">init</span> before the test label and a step after the body. The <span class="is-focus">step</span> gets its own label L2, because continue will need it.',
        predict: {
          prompt: "Where does the step  i = i + 1  go in the TAC of a for loop?",
          options: ["After the body, just before goto L1", "Before the test at L1", "Before the init"],
          correct: 0,
          explain: "The step runs after each pass of the body, then control returns to the test.",
          wrong: { 1: "Then i would change before the first test at L1, so i = 1 would be skipped.", 2: "The init i = 1 sets i; stepping before it is meaningless." },
        },
      },
      {
        title: "do-while: body first, test at the bottom",
        board: board(pre('do { s = s + i; i = i + 1; } while ({{i <= n}});\n\nL1: s = s + i\n    i = i + 1\n    [[if i <= n goto L1]]     NOT inverted'),
          p('Trace with i = 9, n = 5: the body still runs once, s = 9.')),
        caption: 'The body runs before any test, and the loop repeats while <span class="is-evidence">i &lt;= n</span> is true. So the bottom test <span class="is-focus">jumps back on the condition itself</span>, the one pattern that is not inverted.',
      },
      {
        title: "Exam card: TAC for if and loops",
        board: board(examCard({
          question: 'Signalled by Lecture 26 p. 4: “Write three-address code for the following while (or for) loop.”',
          recipe: [
            'Create labels: test, step (for loops only), exit.',
            'if / while / for: if &lt;inverted condition&gt; goto exit-or-else.',
            'Body; in a for loop, then the step.',
            'goto test (loops) or goto end (after the then-part of if-else).',
            'do-while: body first, then if &lt;condition&gt; goto top.',
          ],
          layout: 'Labels in the left margin, one instruction per line, the exit label on the line after the loop.',
          traps: ['Not inverting the test at the loop top.', 'Inverting the do-while bottom test.', 'Putting the for-loop init inside the loop.'],
        })),
        caption: 'Every loop pattern comes from <span class="is-evidence">the while template</span>. Write <span class="is-focus">labels at the left</span>, the inverted test, the body and the goto back.',
      },
      // ---- 10 · short-circuit, break, continue (47–51)
      {
        title: "Short-circuit &&",
        board: board(pre('if (a < b && c < d) x = 1; else x = 0;\n\n    [[if a >= b goto L1]]     [?A false: skip B?]\n    {{if c >= d goto L1}}\n    x = 1\n    goto L2\nL1: x = 0\nL2:')),
        caption: 'For A &amp;&amp; B, a false A already makes the whole condition false. So <span class="is-focus">the first test</span> jumps straight to the false exit L1, past <span class="is-evidence">B\'s test</span>.',
        more: 'For A || B, a true A already makes the condition true, so its test jumps straight to the true exit.',
        predict: {
          prompt: "Translating A && B with short-circuit TAC: what happens if A is false? (Contest 2 Set B Q4)",
          options: ["Jump directly to the false exit, bypassing B", "Evaluate B and discard it", "Halt with a run-time error", "Store A and B in temporaries first"],
          correct: 0,
          explain: "A false decides the result, so B's code is skipped.",
          wrong: { 1: "Short-circuit means the line if c >= d goto L1 is never reached when A is false.", 2: "A false condition is normal; it just leads to L1.", 3: "Storing both in temporaries is value-style evaluation, not short-circuit jumps." },
        },
      },
      {
        title: "Where break and continue jump",
        board: board(table(['Loop', 'break jumps to', 'continue jumps to'], [
          ['while', 'exit label', 'test label (top)'],
          [['for', 'is-evidence'], 'exit label', ['<strong>step label</strong>, not the test', 'is-focus']],
          ['do-while', 'exit label', 'the test at the bottom'],
        ]), p('A stack of (continue, break) labels, one pair per enclosing loop, makes <code>break</code> leave only the <strong>innermost</strong> loop.')),
        caption: 'break leaves the loop, so it jumps to the exit, while continue starts the next pass. In a <span class="is-evidence">for</span> loop the next pass must do the step first, so continue jumps to <span class="is-focus">the step label</span>.',
        more: 'If continue jumped to the test in a for loop, the step would never run and the loop would never advance. New example; Lectures 16–17 had no uploaded notes.',
      },
      {
        title: "break and continue in one for loop",
        board: board(pre('for (i = 1; i <= 10; i = i + 1) {\n    if (i == 3) continue;\n    if (i == 8) break;\n    s = s + i;\n}\n\n1)     i = 1\n2) L1: if i > 10 goto L3\n3)     [[if i == 3 goto [?L2?]]]       continue\n4)     if i == 8 goto L3       break\n5)     s = s + i\n6) {{L2: i = i + 1}}\n7)     goto L1\n   L3:'),
          p('Leaders 1, 2, 3, 4, 5, 6 · trace s = 1 + 2 + 4 + 5 + 6 + 7 = 25')),
        caption: 'The labels are L1 for the test, <span class="is-evidence">L2 for the step</span> and L3 for the exit. Line 3 is <span class="is-focus">the continue</span>, and jumps on 2, 3 and 4 make 3, 4 and 5 leaders.',
        predict: {
          prompt: "Type the label the continue on line 3 should jump to.",
          answer: 'L2',
          explain: "continue in a for loop runs the step i = i + 1 at L2 before testing again.",
          hint: "In a for loop, the next pass starts with the step.",
          wrong: { 'L1': "Jumping to the test skips i = i + 1, so i stays 3 forever.", 'L3': "L3 is where break goes: it leaves the loop.", '1': "Re-running the init on line 1 would reset i to 1." },
        },
      },
      {
        title: "Backpatching",
        board: board(pre('4)     if i == 8 goto [[___]]     L3 not emitted yet\n…\n   {{L3:}}                         now known'),
          p(c('goto ___') + ' → patched to ' + c('goto L3') + ' once L3 is known = <strong>backpatching</strong>')),
        caption: 'The break on line 4 is emitted before <span class="is-evidence">L3</span> exists. The compiler leaves <span class="is-focus">the target blank</span>, records the spot, and fills it in later: backpatching.',
        more: 'Backpatching is the fix in Contest 2 Set B match-the-column A (“jump target unknown”).',
      },
      {
        title: "Exam card: short-circuit, break and continue",
        board: board(examCard({
          question: 'Contest 2 Set B Q4 (1 mark): “When translating A && B with short-circuit TAC, if A is false …” · Set B match A: “A jump\'s target is not yet known” → backpatching.',
          recipe: [
            'A &amp;&amp; B: test A inverted → false exit; then test B inverted → false exit.',
            'A || B: test A → true exit; then test B.',
            'break → goto the exit label of the innermost loop.',
            'continue → test (while, do-while) or step (for).',
            'Unknown forward target: leave it blank and backpatch.',
          ],
          layout: 'Numbered TAC with L1 = test, L2 = step, L3 = exit, and the leaders listed under it.',
          traps: ['Sending continue in a for loop to the test.', 'Evaluating B when A is already false.', 'Making break leave every enclosing loop.'],
        })),
        caption: 'Short-circuit and break both <span class="is-evidence">jump past code</span> that no longer matters. Write <span class="is-focus">the numbered TAC with named labels</span>, then the leaders.',
      },
    ],
    checks: [
      {
        skill: "Count AST nodes",
        step: 8,
        prompt: "With E → E + T | T, T → T * F | F, F → ( E ) | id, the input is <code>a * (b + c)</code>. How many nodes does its <strong>AST</strong> have? Type a number.",
        correct: "5",
        feedback: "AST nodes = operators + operand occurrences: *, + and a, b, c. Brackets and chain non-terminals make no node. (The parse tree has 18.)",
      },
      {
        skill: "Spot concrete-syntax noise",
        step: 7,
        prompt: "Which of these productions is a <strong>chain production</strong>?",
        options: ["E → T", "F → ( E )", "E → E + T", "S → id = E"],
        correct: 0,
        feedback: "A chain production has exactly one non-terminal on the right and nothing else. F → ( E ) is delimiter noise because its right side has three symbols.",
      },
      {
        skill: "Static vs. dynamic checks",
        step: 11,
        prompt: "<code>int x[100]; … x[i] = 0;</code> where <code>i</code> is read from input. When can the compiler's check that <code>0 ≤ i ≤ 99</code> be done?",
        options: ["Only at run time: it is a dynamic check", "At compile time: it is a static check", "Never: array indices are not checked"],
        correct: 0,
        feedback: "The value of i is unknown until the program runs, so the bounds check is dynamic (Lecture 18 p. 2).",
      },
      {
        skill: "Recognise type constructors",
        step: 13,
        prompt: "Select <strong>every</strong> type constructor.",
        options: ["array(I, T)", "pointer(T)", "D → R (function)", "assignment", "branch"],
        correct: [0, 1, 2],
        feedback: "Type constructors build new types from types: array, product ×, record, pointer and function →. Assignment and branch are statements.",
      },
      {
        skill: "Name vs. structural equivalence",
        step: 14,
        prompt: "<code>type cm = array[1..5] of int; type mm = array[1..5] of int; var p : cm; q : mm;</code> Which is right?",
        options: [
          "Name equivalence: p and q differ. Structural: p and q are equivalent.",
          "Name equivalence: p and q are equivalent. Structural: they differ.",
          "Both rules say p and q are equivalent.",
          "Both rules say p and q differ.",
        ],
        correct: 0,
        feedback: "cm and mm are different names, so name equivalence says different. Both are array(1..5, int), so structural equivalence says equivalent (the vector/weight example, Lecture 18 p. 10).",
      },
      {
        skill: "Apply widening and typing rules",
        step: 17,
        prompt: "Declarations <code>i : int; x : real</code>. Using the lecture's assignment rule (types must be equal), what does the checker give for <code>x = i * x</code> and for <code>i = i * x</code>?",
        options: [
          "x = i * x → void (i widened);  i = i * x → type_error",
          "both → void",
          "both → type_error",
          "x = i * x → type_error;  i = i * x → void",
        ],
        correct: 0,
        feedback: "i * x is int * real → real with i widened. real = real is void. Storing real into int would narrow, so i = i * x is type_error.",
      },
      {
        skill: "Typing Boolean expressions",
        step: 18,
        prompt: "Declarations <code>i : int; b : boolean</code>. What type does the checker give <code>b and i</code>?",
        options: ["type_error", "boolean", "int", "void"],
        correct: 0,
        feedback: "and needs two boolean operands. i is int, so the result is type_error, and the error passes up to any statement containing it.",
      },
      {
        skill: "Match the column (Contest 2 Set B format)",
        step: 30,
        prompt: "<p>Match each problem with its fix. Type the four numbers for A, B, C, D in order, for example <code>1234</code>.</p>" +
          "<p>A. Mixed int and real operands in one addition<br>B. The same subexpression is computed twice<br>C. Reordering TAC breaks references to instruction positions<br>D. A forward jump's target is not yet known</p>" +
          "<p>1. Use indirect triples<br>2. Leave the target blank and patch it later (backpatching)<br>3. Promote the int to real before the operation<br>4. Build a DAG that reuses identical nodes</p>",
        correct: ["3412", "3,4,1,2", "A3B4C1D2", "A-3,B-4,C-1,D-2", "A3,B4,C1,D2"],
        ignoreCase: true,
        feedback: "A → 3 widening, B → 4 DAG, C → 1 indirect triples, D → 2 backpatching.",
      },
      {
        skill: "Recognise valid TAC",
        step: 22,
        prompt: "Select <strong>every</strong> line that is a valid TAC instruction.",
        options: ["t1 = a < b", "t3 = t1 and t2", "t2 = a + b * c", "x = t3", "if x > 10 goto L2"],
        correct: [0, 1, 3, 4],
        feedback: "Each TAC line may have at most one operator on the right. t2 = a + b * c has two. Relational and logical operators, copies and conditional jumps are all valid forms.",
      },
      {
        skill: "Classify TAC operands",
        step: 21,
        prompt: "In <code>t4 = t3 * 8</code> followed by <code>a[t4] = 0.0</code>, which statement is correct?",
        options: [
          "t3 and t4 are temporaries, 8 and 0.0 are constants, a is a name",
          "a is a temporary because it is indexed",
          "8 is a name because it is an operand",
          "0.0 cannot be an operand",
        ],
        correct: 0,
        feedback: "TAC operands are names (from the program), constants, and compiler temporaries (t1, t2, …). All three appear here.",
      },
      {
        skill: "Count temporaries (Contest puzzle)",
        step: 25,
        prompt: "For <code>a * b + c * d - e</code>, one temporary per binary operation from the syntax tree, how many temporaries are needed? Type a number.",
        correct: "4",
        feedback: "Operators *, *, +, -: four temporaries (t1 = a * b, t2 = c * d, t3 = t1 + t2, t4 = t3 - e).",
      },
      {
        skill: "Write TAC for an expression",
        step: 24,
        prompt: "Which TAC is correct for <code>y = a - b * c / d</code>?",
        options: [
          "t1 = b * c;  t2 = t1 / d;  t3 = a - t2;  y = t3",
          "t1 = a - b;  t2 = t1 * c;  t3 = t2 / d;  y = t3",
          "t1 = c / d;  t2 = b * t1;  t3 = a - t2;  y = t3",
          "t1 = b * c / d;  t2 = a - t1;  y = t2",
        ],
        correct: 0,
        feedback: "* and / bind tighter than -, and equal precedence goes left to right: (b * c) first, then / d, then a minus that. The option with two operators on one line is not TAC.",
      },
      {
        skill: "Count DAG nodes (Contest puzzle)",
        step: 31,
        prompt: "Using mknode/mkleaf with reuse of identical nodes, how many nodes are in the DAG for <code>(x * y) + (x * y) * z</code>? Type a number.",
        correct: "6",
        feedback: "Leaves x, y, z (3). Shared x * y (1), then * with z (1), then + (1). 3 + 3 = 6. The plain tree would have 9.",
      },
      {
        skill: "Array address (Contest puzzle)",
        step: 33,
        prompt: "A one-dimensional array A has base address 2000, first index low = 1 and element width 8 bytes. What is the address of <code>A[10]</code>? Type a number.",
        correct: "2072",
        feedback: "base + (i − low) × width = 2000 + (10 − 1) × 8 = 2000 + 72 = 2072.",
      },
      {
        skill: "Find leaders, blocks and flow-graph edges",
        step: 38,
        prompt: "<p>Which answer is correct for this listing?</p>" +
          "<pre><code>1)     x = 0\n2)     i = 0\n3) L1: if i &gt;= 5 goto L2\n4)     x = x + i\n5)     i = i + 1\n6)     goto L1\n7) L2: y = x</code></pre>",
        options: [
          "Leaders 1, 3, 4, 7 · blocks 1–2, 3, 4–6, 7 · edges B2→B3, B2→B4, B3→B2, no edge B3→B4",
          "Leaders 1, 3, 7 · blocks 1–2, 3–6, 7 · edges B2→B2, B2→B3",
          "Leaders 1, 3, 4, 7 · blocks 1–2, 3, 4–6, 7 · edges B2→B3, B2→B4, B3→B2 and B3→B4",
          "Leaders 1, 3, 6, 7 · blocks 1–2, 3–5, 6, 7 · edges B2→B3, B3→B4, B4→B2",
        ],
        correct: 0,
        feedback: "Rule 1: line 1. Rule 2: jump targets 3 (L1) and 7 (L2). Rule 3: line 4 follows the jump on line 3 (line 7 also follows the goto on 6). B3 ends with an unconditional goto, so it has no fall-through edge to B4. A jump ends a block; it does not start one.",
        help: "<p>The jumps are on lines 3 and 6. Mark their targets, then the line after each jump.</p>",
      },
      {
        skill: "Translate a for loop with continue",
        step: 49,
        prompt: "<code>for (i = 0; i &lt; n; i = i + 1) { if (i == k) continue; s = s + i; }</code> with labels L1 = test, L2 = step, L3 = exit. Which TAC is correct?",
        options: [
          "i = 0 · L1: if i >= n goto L3 · if i == k goto L2 · s = s + i · L2: i = i + 1 · goto L1 · L3:",
          "i = 0 · L1: if i < n goto L3 · if i == k goto L2 · s = s + i · L2: i = i + 1 · goto L1 · L3:",
          "i = 0 · L1: if i >= n goto L3 · if i == k goto L1 · s = s + i · L2: i = i + 1 · goto L1 · L3:",
          "i = 0 · L1: if i >= n goto L3 · if i == k goto L3 · s = s + i · L2: i = i + 1 · goto L1 · L3:",
        ],
        correct: 0,
        feedback: "Leave the loop on the inverted test (i >= n). continue in a for loop goes to the step L2, not the test L1 (that would loop forever with i = k) and not the exit L3 (that is break).",
      },
    ],
    paper: {
      prompt: '<p>On a blank page, without the solution first. Declarations: <code>i, n : int; s, y : real</code>. Fresh question in the Contest 2 / written style.</p>' +
        pre('s = 0.0;\ni = 1;\nwhile (i <= n) {\n    s = s + y * i;\n    i = i + 1;\n}') +
        '<ol><li>Type-check <code>s = s + y * i</code> bottom-up. Give a row for each node and say where widening happens. <strong>(2 marks)</strong></li>' +
        '<li>Write numbered TAC with labels in the lecture style: inverted test at the top, <code>goto</code> back. <strong>(3 marks)</strong></li>' +
        '<li>Find the leaders (name the rule for each), list the basic blocks and draw the flow graph with ENTRY and EXIT. Name the loop. <strong>(3 marks)</strong></li>' +
        '<li>For <code>z = (m + n) * (m + n) / k</code>: count temporaries from the syntax tree, and count nodes in the DAG. <strong>(2 marks)</strong></li></ol>',
      solution: '<p><strong>10 practice marks.</strong></p>' +
        '<p><strong>1 · Types (2 marks)</strong></p>' +
        table(['Node', 'Rule', 'Type'], [
          [c('y'), 'lookup', 'real'], [c('i'), 'lookup', 'int'],
          [c('y * i'), 'real * int → real, <strong>i widened</strong>', 'real'],
          [c('s + y * i'), 'real + real → real', 'real'],
          [c('s = …'), 'real = real', 'void'],
        ]) +
        '<p>1 mark for the post-order rows with types. 1 mark for naming the widening of <code>i</code> (int → real) at the <code>*</code> node and the final <code>void</code>. The condition <code>i &lt;= n</code> is int, int → boolean, so <code>while</code> is well typed.</p>' +
        '<p><strong>2 · TAC (3 marks)</strong></p>' +
        pre('1)     s = 0.0\n2)     i = 1\n3) L1: if i > n goto L2\n4)     t1 = inttofloat i\n5)     t2 = y * t1\n6)     s = s + t2\n7)     i = i + 1\n8)     goto L1\n   L2:') +
        '<p>1 mark for the inverted test <code>if i &gt; n goto L2</code> at the label. 1 mark for one operator per line with fresh temporaries (the conversion may be written as its own line, as here). 1 mark for <code>goto L1</code> back and the exit label. Writing <code>t3 = s + t2; s = t3</code> is also correct.</p>' +
        '<p><strong>3 · Blocks (3 marks)</strong></p>' +
        '<p>Leaders: 1 (rule 1, first) · 3 (rule 2, target of line 8) · 4 (rule 3, after the jump on line 3). <code>L2</code> lies after the listing, so it is the next statement.</p>' +
        table(['Block', 'Lines'], [['B1', '1–2'], ['B2', '3'], ['B3', '4–8']]) +
        '<p>Edges: ENTRY→B1, B1→B2, B2→B3 (fall-through), B2→EXIT (jump to L2), B3→B2 (goto). No fall-through out of B3, because it ends in an unconditional goto. Loop {B2, B3} with entry B2.</p>' +
        '<p>1 mark for the leaders with rules, 1 for the blocks, 1 for the edges and the loop.</p>' +
        '<p><strong>4 · Counting (2 marks)</strong></p>' +
        '<p>Tree: operators +, +, *, / → <strong>4 temporaries</strong> (1 mark). DAG: leaves m, n, k (3) + shared + (1) + * (1) + / (1) = <strong>6 nodes</strong> (1 mark).</p>' +
        '<p>Checked by running the TAC: with n = 4 and y = 0.5 it ends with s = 5.0 = 0.5 × (1 + 2 + 3 + 4).</p>',
    },
  };
})();
