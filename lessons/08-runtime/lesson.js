(() => {
  "use strict";

  // Runtime and code generation (syllabus block 09). Worked answers were re-checked by a
  // liveness / colouring / bytecode script: f() has 9 edges and needs 4 registers; after
  // spilling x it is 3-colourable; the practice block has 4 edges and needs 3 registers;
  // revise → n 5, m 4; adjust → p 12, q 7; copy-restore prints 2; MUL leaves [9].
  // Authoring rules: research/ux-council/unified-spec.md §5 and §8.
  // One .is-focus per step, .is-evidence for the deciding fact, .is-done, .is-clash,
  // .is-hidden for what a predict asks. No inline styles or hex colours. Exam cards use callouts.

  const cls = (name) => (name ? ' class="' + name + '"' : '');
  const span = (text, name) => '<span' + cls(name) + '>' + text + '</span>';
  const code = (text, name) => '<code' + cls(name) + '>' + text + '</code>';
  const p = (html, name) => '<p' + cls(name) + '>' + html + '</p>';
  const cell = (value) => (Array.isArray(value) ? value : [value, '']);
  const board = (...parts) => '<div class="study-diagram">' + parts.join('') + '</div>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((part) => '<div>' + part + '</div>').join('') + '</div>';
  const tiles = (items) => '<div class="study-tiles">' + items.map((item) => span(...cell(item))).join('') + '</div>';
  // marks: { lineIndex: 'is-focus' | 'is-evidence' | ... }
  const pre = (lines, marks = {}) => '<pre>' + lines.map((line, index) =>
    (marks[index] ? span(line, marks[index]) : line)).join('\n') + '</pre>';
  // A header or cell may be [html, class]. rowMarks: { rowIndex: class }.
  const table = (headers, records, rowMarks = {}) =>
    '<table><thead><tr>' + headers.map((head) => { const [text, name] = cell(head); return '<th scope="col"' + cls(name) + '>' + text + '</th>'; }).join('') +
    '</tr></thead><tbody>' + records.map((cells, index) =>
      '<tr' + cls(rowMarks[index]) + '>' + cells.map((value, column) => {
        const [text, name] = cell(value);
        return column === 0 ? '<th scope="row"' + cls(name) + '>' + text + '</th>' : '<td' + cls(name) + '>' + text + '</td>';
      }).join('') + '</tr>').join('') +
    '</tbody></table>';
  // The instructor draws the newest frame at the bottom. Items: [name, note, rowClass].
  const frames = (items, head = 'Frame · newest at bottom') => table([head, 'Note'],
    items.map(([name, note = '']) => [name, note]),
    Object.fromEntries(items.map((item, index) => [index, item[2]]).filter((entry) => entry[1])));
  const exam = ({ ask, recipe, layout, traps }) =>
    '<div class="callout callout--exam"><p class="callout-label">Exam card</p>' +
    p('<strong>Asked as:</strong> ' + span(ask, 'is-focus')) +
    '<ol>' + recipe.map((step) => '<li>' + step + '</li>').join('') + '</ol>' + layout + '</div>' +
    '<div class="callout callout--trap"><p class="callout-label">Top traps</p><ul>' +
    traps.map((trap) => '<li>' + trap + '</li>').join('') + '</ul></div>';

  const fSource = ['int f() {', '    int x = 10, a = 1, b = 2, c = 3;', '    int s = a + b;', '    int t = s * c;',
    '    return t + x;', '}'];
  const fTac = ['1: x = 10', '2: a = 1', '3: b = 2', '4: c = 3', '5: s = a + b', '6: t = s * c', '7: r = t + x', '8: return r'];
  const fKeep = '<span>f() TAC</span>' + fTac.map((line) => '<code>' + line + '</code>').join('');
  const qProgram = ['program main;', '  procedure p;', '    function q(a:integer):integer;', '      begin',
    '        if (a=1) then q := 1', '        else q := a + q(a-1);', '      end;', '    begin q(3); end;', '  begin p; end.'];
  const qKeep = '<span>Lecture 22 p. 5</span><code>q(a) = 1 if a = 1, else a + q(a−1)</code><code>main → p → q(3)</code>';
  const liveHead = ['#', 'Statement', 'def', 'uses', 'live-out', 'live-in'];
  const edgeHead = ['Def', 'live-out', 'New edges'];

  // Interference graph. Strokes and text use currentColor, so the board theme and the
  // .is-focus / .is-done classes colour them. focus: edges drawn as one .is-focus group.
  const fmt = (n) => String(Math.round(n * 10) / 10);
  const graph = (nodes, edges, { focus = [], dim = [], mark = {}, colours = {}, hideColour = [] } = {}) => {
    const R = 22;
    const same = ([a, b], [c, d]) => (a === c && b === d) || (a === d && b === c);
    const line = ([a, b], width) => {
      const [x1, y1] = nodes[a]; const [x2, y2] = nodes[b];
      const length = Math.hypot(x2 - x1, y2 - y1); const ux = (x2 - x1) / length; const uy = (y2 - y1) / length;
      return '<line x1="' + fmt(x1 + ux * R) + '" y1="' + fmt(y1 + uy * R) + '" x2="' + fmt(x2 - ux * R) + '" y2="' + fmt(y2 - uy * R) +
        '" stroke="currentColor" stroke-width="' + width + '"/>';
    };
    const hot = edges.filter((edge) => focus.some((other) => same(edge, other)));
    const faded = edges.filter((edge) => !hot.includes(edge) && (dim.includes(edge[0]) || dim.includes(edge[1])));
    const plain = edges.filter((edge) => !hot.includes(edge) && !faded.includes(edge));
    const lines = '<g>' + plain.map((edge) => line(edge, 2.5)).join('') + '</g>' +
      (faded.length ? '<g class="is-done">' + faded.map((edge) => line(edge, 2)).join('') + '</g>' : '') +
      (hot.length ? '<g class="is-focus">' + hot.map((edge) => line(edge, 4)).join('') + '</g>' : '');
    const circles = Object.entries(nodes).map(([name, [x, y]]) =>
      '<g' + cls(mark[name] || (dim.includes(name) ? 'is-done' : '')) + '><circle cx="' + x + '" cy="' + y + '" r="' + R +
      '" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
      '<text x="' + x + '" y="' + (y + 7) + '" text-anchor="middle" fill="currentColor" font-size="20" font-weight="700">' + name + '</text>' +
      (colours[name] ? '<text' + cls(hideColour.includes(name) ? 'is-hidden' : '') + ' x="' + x + '" y="' + (y + 42) +
        '" text-anchor="middle" fill="currentColor" font-size="15">' + colours[name] + '</text>' : '') + '</g>').join('');
    return '<svg viewBox="0 0 360 250" width="360" role="img" aria-label="interference graph" font-family="ui-monospace, Menlo, monospace">' +
      lines + circles + '</svg>';
  };
  const fNodes = { x: [110, 70], a: [250, 70], b: [250, 190], c: [110, 190], s: [35, 130], t: [180, 25], r: [325, 130] };
  const fEdges = [['a', 'x'], ['b', 'a'], ['b', 'x'], ['c', 'a'], ['c', 'b'], ['c', 'x'], ['s', 'c'], ['s', 'x'], ['t', 'x']];
  const clique = [['a', 'x'], ['b', 'a'], ['b', 'x'], ['c', 'a'], ['c', 'b'], ['c', 'x']];
  const spillNodes = { x1: [40, 40], a: [130, 90], b: [260, 90], c: [195, 180], s: [70, 200], t: [230, 25], x2: [320, 25], r: [320, 200] };
  const spillEdges = [['a', 'b'], ['a', 'c'], ['b', 'c'], ['c', 's'], ['t', 'x2']];

  window.courseLesson = {
    title: "Runtime and code generation",
    intro: "Follow one small program from memory layout and stack frames, through calls and parameter passing, to assembly, register allocation and stack bytecode. Every worked answer uses the instructor's own examples and layout.",
    sources: [
      {
        name: "TOC & Compiler Design Syllabus 2026(1).md",
        detail: "Lines 123–140 list the 17 topics of this block: memory layout, stack frames, heap, static data, instruction format, addressing modes, both calling-convention topics, IR-to-assembly arithmetic and branches, live ranges, interference graph, colouring, spill selection, and the three bytecode topics.",
      },
      {
        name: "Lecture 22 - Run-Time Environments_Part2.pdf",
        detail: "p. 2 defines the activation record. p. 3 lists its fields in order. p. 5 is the recursive q(3) example. pp. 6–7 cover storage strategies and static allocation limits. p. 8 covers stack allocation. pp. 10–11 give the calling and return sequences. p. 12 covers variable-length data and p. 13 the dangle() dangling reference. p. 14 covers heap allocation. pp. 15–20 cover parameter passing: swap, revise-style reference, unsafe(a) copy-restore and Init(j, A[j]) call-by-name.",
      },
      {
        name: "Lecture 26 - Code Generation Back End.pdf",
        detail: "p. 1 gives the overview and the running example int f() with its 8-line TAC. pp. 1–2 cover instruction format: R/I/J and 3-, 2- and 0-operand styles. pp. 2–3 cover addressing modes. p. 3 gives the naive TAC→assembly table (LD, ADD, ADDI, LI, ST x, R1). p. 4 covers branches (B<relop>, J) and the while loop. p. 5 covers live ranges, the 9-edge interference graph, k-colourability and spilling. pp. 5–7 cover the bytecode VM, its instruction set and the TAC→bytecode table.",
      },
      {
        name: "TOC & CD_ Contest 2 _ Set A _ 2023 Batch.pdf / Set B",
        detail: "Set A Q10 asks about the dangling-reference cause. Set A Section B Q3 is the revise(&n, m) trace. Set B Q3 asks what the environment maps, Q8 asks about stack-frame contents and Q9 asks how beta returns to alpha. Set B Section B Q1 counts active frames and Section B Q3 is the adjust(&p, &q) trace. Section C row B asks for a dangling-pointer fix. Answers are in subjects/compiler-design/notes/past-papers.md.",
      },
      {
        name: "The Compiler Notebook.html",
        detail: "§5.9 covers memory layout, the stack, calling conventions and the System V argument registers. §5.10 covers code generation and graph colouring.",
      },
      {
        name: "subjects/compiler-design/notes/09-runtime-codegen.md",
        detail: "The verified chapter notes. The heap free list, caller- and callee-saved registers, the Chaitin simplify steps, the spill rule of thumb and the bytecode slot traces are standard material or new worked steps on her running example. They are marked (new example) where the lecture gives no worked answer. Lectures 27–28 had no uploaded notes.",
      },
    ],
    chapters: [
      // Start times come from render-output/runtime/timeline.json. Steps renumbered after
      // exam-card steps were added at chapter ends (the film itself is unchanged).
      { title: "From TAC to a running program", time: 0, step: 1 },
      { title: "Four areas of memory", time: 31.8, step: 2 },
      { title: "One call, one activation record", time: 117.7, step: 8 },
      { title: "Recursion grows and shrinks the stack", time: 163.3, step: 11 },
      { title: "Calling and return sequences", time: 239.4, step: 17 },
      { title: "Passing parameters", time: 317.4, step: 22 },
      { title: "Dangling references", time: 402.0, step: 28 },
      { title: "Instruction format and addressing modes", time: 427.7, step: 30 },
      { title: "TAC to assembly", time: 491.6, step: 35 },
      { title: "Liveness and the interference graph", time: 554.9, step: 39 },
      { title: "Colouring and spilling", time: 630.7, step: 44 },
      { title: "Bytecode for a stack machine", time: 706.2, step: 49 },
      { title: "Exam checklist", time: 784.7, step: 54 },
    ],
    steps: [
      // ---------- 1 · recap ----------
      {
        title: "Start from the TAC you already know",
        board: board(side(p('<strong>Source</strong> · Lecture 26 p. 1') + pre(fSource),
          p('<strong>Three-address code</strong> · one basic block') + '<pre class="is-focus">' + fTac.join('\n') + '</pre>')),
        caption: 'The front end already turned <code>f()</code> into <span class="is-focus">three-address code</span>, one operation per line. This block asks where each value lives at run time and how each TAC line becomes machine instructions.',
        more: "TAC (three-address code) has at most one operation per line. We use her function <code>f()</code> all the way through: first for frames and calls, then for assembly, registers and bytecode.",
      },
      // ---------- 2 · memory ----------
      {
        title: "Four areas of memory",
        board: board(table(['Segment · high address at top', 'Holds', 'Size known', 'Grows'], [
          ['Stack', 'one frame per active call', 'run time', ['↓ down', 'is-evidence']],
          ['… free space …', 'shared by stack and heap', '', ''],
          ['Heap', '<code>malloc</code> / <code>new</code> blocks', 'run time', ['↑ up', 'is-evidence']],
          ['Static / global data', 'globals, <code>static</code> variables', 'compile time', 'fixed'],
          ['Code (text)', 'machine instructions', 'compile time', 'fixed'],
        ], { 1: 'is-focus' })),
        caption: 'The <span class="is-evidence">stack grows down</span> from the top while the <span class="is-evidence">heap grows up</span>. So the <span class="is-focus">free space</span> between them serves both, and code and static data sit fixed at the bottom.',
        more: "A running program gets one block of memory, split into four segments. Think of a kitchen: the recipe book (code), fixed shelves (static data), a storeroom you fetch from in any order (heap) and a pile of trays you add to and take from the top (stack).",
        keep: '',
      },
      {
        title: "Place each variable in its area",
        board: board(pre(['int count;              // global', 'int main() {', '    int i;              // local',
          '    int *p = malloc(40); // block of 40 bytes', '}']),
          table(['Thing', 'Declared as', ['Lives in', 'is-focus']], [
            ['<code>count</code>', ['global', 'is-evidence'], ['data', 'is-hidden']],
            ['<code>i</code>', ['local of main', 'is-evidence'], ['stack', 'is-hidden']],
            ['the 40-byte block', ['<code>malloc(40)</code>', 'is-evidence'], ['heap', 'is-hidden']],
          ])),
        caption: 'The <span class="is-evidence">declaration</span> of each name decides its home. Fill the <span class="is-focus">Lives in</span> column for the global, the local and the malloc block.',
        predict: {
          prompt: "Where do <code>count</code>, <code>i</code> and the 40-byte block live?",
          options: ["data · stack · heap", "stack · stack · heap", "data · heap · stack", "heap · stack · data"],
          correct: 0,
          explain: "A global has one fixed address in the data area, the local i lives in main's stack frame, and malloc takes its block from the heap.",
          wrong: {
            1: "Row count, Declared as 'global': a global is in no frame. It exists for the whole run at one fixed address in the data area.",
            2: "Row i, Declared as 'local of main': a local disappears when its call returns, which is stack behaviour. Heap blocks stay until freed.",
            3: "Row count, 'global': globals are placed at compile time in the data area. Only run-time requests like malloc(40) go to the heap.",
          },
        },
        more: "Note that <code>p</code> itself is a local, so it sits on the stack, but the address it holds points into the heap.",
      },
      {
        title: "Static allocation and global placement",
        board: board(table(['Static allocation · Lecture 22 p. 7', ''], [
          ['Rule', ['names are bound to storage at <strong>compile time</strong>; a name always means the same location', 'is-evidence']],
          ['Good for', 'globals and <code>static</code> locals: one address, reached directly, as in <code>LD R1, y</code>'],
          ['Limit 1', 'size must be known at compile time'],
          ['Limit 2', 'recursive procedures cannot be implemented'],
          ['Limit 3', 'no data structure can be created dynamically'],
        ], { 3: 'is-focus' })),
        caption: 'Static allocation binds each name to <span class="is-evidence">one fixed address at compile time</span>. Recursion needs a fresh copy of the locals for every call, so <span class="is-focus">recursive procedures cannot be implemented</span> statically.',
        more: "That suits globals perfectly. But one fixed slot cannot hold three live copies of <code>a</code> during q(3), q(2) and q(1), so recursion needs the stack (Lecture 22 p. 7).",
      },
      {
        title: "Heap: free list, fit and fragmentation",
        board: board(tiles([['used', 'is-done'], ['free 120', 'is-evidence'], ['used', 'is-done'], ['free 80', 'is-evidence'], ['used', 'is-done'], ['free 100', 'is-evidence']]),
          p('Free in total: 120 + 80 + 100 = <strong>300 bytes</strong>'),
          p(code('malloc(200)', 'is-focus') + ' → ' + span('fails: no single hole holds 200', 'is-clash')),
          p('First fit = first hole that fits · best fit = smallest hole that fits')),
        caption: 'The free list holds <span class="is-evidence">300 bytes in three holes</span>, but none of them is 200 bytes. So <span class="is-focus">malloc(200)</span> fails, and scattered holes like these are called fragmentation.',
        more: "The heap hands out blocks of any size, in any order. A free list tracks the holes, and each block has a small header with its size. After many frees the holes become small and scattered. C frees with <code>free</code>; Java uses a garbage collector.",
      },
      {
        title: "Compare the three storage strategies",
        board: board(table(['Strategy', ['When bound', 'is-evidence'], 'Recursion?', ['Verdict', 'is-focus'], 'Lecture 22'], [
          ['Static', 'compile time', 'no', ['least flexible', 'is-hidden'], 'p. 7'],
          ['Stack', 'on call / return (LIFO)', 'yes: fresh frame per call', ['fast, LIFO only', 'is-hidden'], 'p. 8'],
          ['Heap', 'any time, any order', 'yes', ['most flexible, most inefficient', 'is-hidden'], 'p. 14'],
        ])),
        caption: 'The <span class="is-evidence">When bound</span> column shows how strict each strategy is about order. The <span class="is-focus">Verdict</span> column ranks them by flexibility and cost.',
        predict: {
          prompt: "Which strategy does the lecture call the <em>most flexible</em> and the <em>most inefficient</em>?",
          options: ["Static", "Stack", "Heap"],
          correct: 2,
          explain: "Heap allocation does not need activations to be LIFO, so it is the most flexible, and it needs real dynamic memory management, so it is the most inefficient (Lecture 22, page 14).",
          wrong: {
            0: "Static row, When bound 'compile time': everything is fixed before the run, so it is the least flexible.",
            1: "Stack row, 'on call / return (LIFO)': the stack is fast because it frees in strict LIFO order. The heap removes exactly that restriction.",
          },
        },
        more: "Lecture 22 names three storage allocation strategies: static, stack and heap. The heap does not need LIFO order, so a value can outlive the function that made it.",
      },
      {
        title: "Exam card: where things live",
        board: board(exam({
          ask: '“Which is most likely stored in a function’s stack frame?” and “Where do a global, a local and a malloc block live?” (Contest 2 Set B Q8 style, 1 mark each)',
          recipe: [
            'Global or <code>static</code> → static data segment, one address fixed at compile time.',
            'Local or parameter → the stack frame of its call.',
            '<code>malloc</code> / <code>new</code> → heap. The pointer itself is still a local on the stack.',
            'Stack grows down, heap grows up, free space in between.',
            'Static cannot do recursion: one slot per name, but each call needs fresh locals.',
          ],
          layout: table(['Segment', 'Holds'], [['Stack', 'frames: locals, parameters, return address'], ['Heap', 'malloc / new blocks'], ['Data', 'globals, static'], ['Code', 'instructions']]),
          traps: ['Putting the pointer <code>p</code> in the heap: only the block it points to is there.', 'Swapping the growth directions of stack and heap.', 'Thinking enough total free heap space means a request succeeds: fragmentation.'],
        })),
        caption: 'A placement question is decided by <span class="is-evidence">how the name is declared</span>. Write the <span class="is-focus">segment</span> for each name, then a one-line reason.',
      },
      // ---------- 3 · activation record ----------
      {
        title: "One call, one activation record",
        board: board(frames([['main'], ['p'], ['q(3)', '← new block for this call', 'is-focus']]),
          p(span('pushed when the call starts', 'is-evidence') + ' · popped when it returns')),
        caption: 'Each call that <span class="is-evidence">starts</span> gets its own contiguous block on the stack, called the <span class="is-focus">activation record</span> or stack frame. It is pushed when the procedure is entered and popped when it exits.',
        more: "Lecture 22 p. 2: the activation record is allocated when the procedure is entered and de-allocated when it exits.",
      },
      {
        title: "The seven fields, in her order",
        board: board(table(['Field (top → bottom)', 'Purpose'], [
          ['return value', 'the callee leaves its answer here for the caller'],
          ['actual parameters', 'the caller supplies the arguments here'],
          ['control link', 'points to the <strong>caller\'s</strong> activation record'],
          ['access link', 'reaches non-local data in other records'],
          [['saved machine status', 'is-hidden'], ['<strong>return address</strong> and saved registers', 'is-evidence']],
          ['local data', 'this call\'s local variables'],
          ['temporaries', '<code>t1</code>, <code>t2</code>, …'],
        ], { 4: 'is-focus' })),
        caption: 'Lecture 22 lists seven fields from top to bottom. The <span class="is-evidence">return address</span> sits inside <span class="is-focus">one of them</span>, together with the saved registers.',
        predict: {
          prompt: "Type the name of the field that holds the return address.",
          answer: ["saved machine status", "machine status", "saved machine status field", "saved status"],
          explain: "Saved machine status holds the return address and the saved registers (Lecture 22, page 3).",
          hint: "It is the fifth field, between the access link and the local data.",
          wrong: {
            "control link": "The control link points to the caller's activation record, not to the instruction to resume.",
            "return value": "The return value field holds the answer sent back, not the address to go back to.",
            "access link": "The access link reaches non-local data in other records.",
          },
        },
        more: "Think of a hotel check-in card: who sent you (control link), where to go back (return address), what you brought (parameters) and your scratch notes (temporaries). Heap metadata and the program code are never in a frame.",
      },
      {
        title: "Exam card: activation record fields",
        board: board(exam({
          ask: '“List the fields of an activation record” or “Which is most likely stored in a function’s stack frame?” (Lecture 22 p. 3; Contest 2 Set B Q8 → return address)',
          recipe: [
            'Write the seven fields top to bottom in her order.',
            'Return value and actual parameters first: the caller and callee exchange data there.',
            'Control link → caller’s record; access link → non-local data.',
            'Saved machine status → return address and saved registers.',
            'Local data, then temporaries, last.',
          ],
          layout: p('return value · actual parameters · control link · access link · saved machine status · local data · temporaries'),
          traps: ['Saying the return address is in the heap or global data.', 'Mixing up the control link (caller) with the access link (non-local data).', 'Listing heap metadata such as the free list as a frame field.'],
        })),
        caption: 'The <span class="is-evidence">field order</span> from Lecture 22 is what she marks. Write all seven, then name the <span class="is-focus">one field</span> the MCQ asks about.',
      },
      // ---------- 4 · recursion ----------
      {
        title: "Read her recursive program",
        board: board(pre(qProgram, { 4: 'is-evidence', 5: 'is-evidence', 7: 'is-focus' })),
        caption: 'The program reaches <span class="is-focus">q(3)</span> through main and p. The <span class="is-evidence">base case</span> q(1) returns 1, so the calls in order are main, p, q(3), q(2), q(1).',
        more: "Lecture 22 p. 5. q(a) returns a + q(a−1), and q(1) returns 1. Before drawing anything, list the calls in order.",
        keep: qKeep,
      },
      {
        title: "main and p push the first frames",
        board: board(frames([['main', '', 'is-evidence'], ['p', '← top (SP)', 'is-focus']])),
        caption: 'Program start pushes <span class="is-evidence">main</span>, and main\'s call pushes a frame for <span class="is-focus">p</span>. She draws each new frame below its caller, and the register SP points at the newest one.',
      },
      {
        title: "Each recursive call gets its own a",
        board: board(frames([['main'], ['p'], ['q(3)', span('a: 3', 'is-evidence')], ['q(2)', span('a: 2', 'is-evidence')], ['q(1)', 'a: 1 ← SP', 'is-focus']])),
        caption: 'Each recursive call pushes a <span class="is-focus">fresh frame</span> with <span class="is-evidence">its own copy of a</span>. That is why stack allocation supports recursion and static allocation cannot.',
      },
      {
        title: "Count the frames at the deepest point",
        board: board(frames([['main', 'waiting'], ['p', 'waiting'], ['q(3)', 'a: 3 · waiting'], ['q(2)', 'a: 2 · waiting'], ['q(1)', 'a: 1 · running', 'is-focus']]),
          p(span('Active frame', 'is-evidence') + ' = started and not yet returned · live records: ' + span('5', 'is-hidden'))),
        caption: 'An <span class="is-evidence">active frame</span> belongs to every call that has started and not returned. Count them while <span class="is-focus">q(1)</span> is running.',
        predict: {
          prompt: "While <code>q(1)</code> is running, how many activation records are live? Type a number.",
          answer: "5",
          explain: "main, p, q(3), q(2) and q(1) make 5, and none of them has returned yet.",
          wrong: {
            "3": "That counts only the q calls. main and p are still waiting, so they still have frames.",
            "4": "Count main too. It started first and has not returned.",
            "6": "There is no q(0): q(1) is the base case and makes no further call.",
          },
        },
      },
      {
        title: "Unwind: return values flow back",
        board: board(table(['Returns', 'Computation', 'Return-value field', 'Frames left'], [
          ['q(1)', 'base case', '1', '4'], ['q(2)', '2 + q(1) = 2 + 1', ['3', 'is-evidence'], '3'], ['q(3)', '3 + q(2) = 3 + 3', '<strong>6</strong>', '2'], ['p', '—', '—', '1'],
        ], { 0: 'is-done', 2: 'is-focus' })),
        caption: 'Returns run newest first, and <span class="is-evidence">q(2) returns 3</span> into its return-value field. So <span class="is-focus">q(3)</span> computes 3 + 3 = 6, and each pop hands the stack back to the caller underneath.',
        more: "q(1) puts 1 in its return-value field and its frame is popped. Then q(2) finishes with 3 and q(3) with 6.",
      },
      {
        title: "Exam card: count active frames",
        board: board(exam({
          ask: '“main() calls A(), A() calls B(), B() calls C(). No function has returned yet. How many active stack frames are present?” (Contest 2 Set B Section B Q1, 2.5 marks, answer only)',
          recipe: [
            'List the calls in order.',
            'Cross out every call that has already returned.',
            'Count one frame per remaining call, including main.',
            'If asked to draw: newest frame at the bottom, with its parameter values.',
            'For return values, unwind from the newest frame outward.',
          ],
          layout: frames([['main', 'waiting'], ['A', 'waiting'], ['B', 'waiting'], ['C', 'running']]) +
            p('Answer: ' + span('4', 'is-hidden')),
          traps: ['Forgetting main.', 'Counting a call that has already returned.', 'Inventing a call past the base case, such as q(0).'],
        })),
        caption: 'The rule is <span class="is-evidence">one frame per call that has not returned</span>. Apply it to the <span class="is-focus">printed question</span> before you check.',
        predict: {
          prompt: "How many active stack frames are present? Type a number.",
          answer: "4",
          explain: "main, A, B and C make 4, because a call that had already returned would have lost its frame.",
          wrong: {
            "3": "main still has a frame. It is waiting for A to return.",
            "1": "Only C is running, but main, A and B are waiting, and a waiting call keeps its frame.",
          },
        },
        keep: '',
      },
      // ---------- 5 · calling convention ----------
      {
        title: "The calling sequence: who builds the frame",
        board: board(table(['#', 'Who', 'Action · Lecture 22 p. 10'], [
          ['1', ['caller', 'is-evidence'], 'evaluates the actual parameters and places them in the callee\'s record'],
          ['2', ['caller', 'is-evidence'], 'stores the <strong>return address</strong> and the old <code>stack_top</code> in the callee\'s record'],
          ['3', ['caller', 'is-evidence'], 'increments <code>stack_top</code> past the callee\'s temporaries and locals'],
          ['4', ['caller', 'is-evidence'], 'branches to the callee\'s code'],
          ['5', 'callee', 'saves all needed register values and status'],
          ['6', 'callee', 'initialises its locals and begins execution'],
        ], { 1: 'is-focus' })),
        caption: 'In her calling sequence the <span class="is-evidence">caller</span> runs steps 1 to 4. In step 2 the caller <span class="is-focus">stores the return address</span> in the callee\'s record, and the callee then does steps 5 and 6.',
        more: "A calling convention is the agreement between caller and callee about who puts what where (Lecture 22 p. 10).",
      },
      {
        title: "The return sequence: how control gets back",
        board: board(side(table(['#', 'Return sequence · Lecture 22 p. 11'], [
          ['1', 'callee places the return value in its slot'],
          ['2', 'restores <code>stack_top</code> and the saved registers'],
          ['3', 'branches to the saved <strong>return address</strong>'],
        ], { 2: 'is-focus' }), frames([['alpha', 'waiting'], ['beta', span('ret addr → alpha', 'is-evidence')]], 'Call')),
          p('Structure that keeps the way back: ' + span('beta\'s stack frame', 'is-hidden'))),
        caption: 'The return sequence ends by <span class="is-focus">branching to the saved return address</span>. Decide which structure kept that <span class="is-evidence">address</span> safe while beta ran.',
        predict: {
          prompt: "Contest 2 Set B Q9: alpha calls beta. Which memory structure ensures execution returns to alpha?",
          options: ["Global data section", "Instruction cache", "Stack frame", "Heap memory"],
          correct: 2,
          explain: "beta's stack frame (activation record) holds the return address into alpha, in its saved machine status.",
          wrong: {
            0: "Global data has one fixed address, but the 'ret addr → alpha' note differs for every call, so it cannot live there.",
            1: "A cache only speeds up memory access. It does not hold the 'ret addr → alpha' note in beta's row.",
            3: "The heap holds malloc/new blocks. The 'ret addr → alpha' note is in beta's row of the call stack.",
          },
        },
      },
      {
        title: "Caller-saved vs callee-saved registers",
        board: board(table(['', ['Caller-saved (scratch)', 'is-focus'], 'Callee-saved (preserved)'], [
          ['Who saves', 'the <strong>caller</strong>, before the call, only if it needs the value afterwards', 'the <strong>callee</strong>, at entry, only if it uses the register; restores before returning'],
          ['After the call', ['value may be destroyed', 'is-evidence'], ['value guaranteed unchanged', 'is-evidence']],
          ['Good for', 'short-lived temporaries', 'values that must live across calls'],
          ['x86-64 SysV', '<code>rax rcx rdx rsi rdi r8–r11</code>', '<code>rbx rbp r12–r15</code>'],
          ['MIPS', '<code>$t0–$t9</code>', '<code>$s0–$s7</code>'],
        ])),
        caption: 'Every function shares the same registers, so the <span class="is-evidence">convention splits the work</span>. <span class="is-focus">Caller-saved</span> means save it before the call if you care, and callee-saved means restore it before returning if you used it.',
        more: "Standard explanation, new to these notes. A caller-saved register may be destroyed by the call; a callee-saved one is guaranteed unchanged when the callee returns.",
      },
      {
        title: "Argument registers, l-values and the environment",
        board: board(tiles([['n', 'is-evidence'], ['→ 0x40', 'is-focus'], '→ 9']),
          p('<strong>environment</strong>: ' + span('name', 'is-hidden') + ' → location (l-value) · <strong>state</strong>: location → value (r-value)'),
          p('System V AMD64: arguments in <code>rdi, rsi, rdx, rcx, r8, r9</code> · result in <code>rax</code>')),
        caption: 'An <span class="is-focus">l-value</span> is a location such as 0x40, and an r-value is the value stored there. Two maps connect them, and the <span class="is-evidence">environment</span> comes first.',
        predict: {
          prompt: "Contest 2 Set B Q3: what does the environment map to storage locations (l-values)?",
          options: ["R-values", "Variable names", "Machine registers", "Return addresses"],
          correct: 1,
          explain: "The environment maps a variable name such as n to its location 0x40; the state then maps that location to its value 9.",
          wrong: {
            0: "The tile '→ 9' is the r-value, which the state gives you from a location. That is the second map, not the first.",
            2: "Registers are hardware. The first tile, n, is a name in the program.",
            3: "A return address is one field in a frame, not what the environment maps from n.",
          },
        },
        more: "Real conventions also fix where arguments travel. On 64-bit Linux the first six integer arguments go in registers and the result comes back in <code>rax</code> (Notebook §5.9).",
      },
      {
        title: "Exam card: calling and return sequences",
        board: board(exam({
          ask: '“alpha calls beta. Which memory structure ensures execution returns to alpha?” and “What does the environment map?” (Contest 2 Set B Q9 and Q3, 1 mark each)',
          recipe: [
            'Caller evaluates the arguments into the callee’s record.',
            'Caller stores the return address and old <code>stack_top</code>, bumps <code>stack_top</code>, and branches.',
            'Callee saves registers and initialises its locals.',
            'Return: callee writes the return value, restores, and branches to the return address.',
            'Environment: name → location; state: location → value.',
          ],
          layout: table(['Who', 'Does'], [['caller', 'args, return address, stack_top, branch'], ['callee', 'save registers, locals; on return: value, restore, jump back']]),
          traps: ['Saying the callee stores the return address: in her sequence the caller does.', 'Swapping caller-saved and callee-saved.', 'Saying the environment maps to r-values.'],
        })),
        caption: 'These MCQs turn on <span class="is-evidence">who does which step</span> of the sequence. Write the six-step table, then answer the <span class="is-focus">printed question</span>.',
      },
      // ---------- 6 · parameter passing ----------
      {
        title: "Call-by-value passes a copy",
        board: board(pre(['procedure swap(x, y: integer);  { by value }', '  temp := x; x := y; y := temp',
          'a := 1; b := 2; swap(a, b)'], { 0: 'is-evidence' }),
          p('afterwards ' + span('a = 1, b = 2', 'is-focus') + ': only the copies were swapped')),
        caption: '<span class="is-evidence">Call-by-value</span> passes a copy, so x and y are locals in swap\'s frame. Swapping them leaves <span class="is-focus">a = 1, b = 2</span> unchanged.',
        more: "There are four parameter-passing methods (Lecture 22 pp. 15–20). Call-by-value passes the r-value, so changing the formal never changes the caller's variable.",
      },
      {
        title: "Call-by-reference: trace revise(&n, m)",
        board: board(side(pre(['void revise(int *x, int y) {', '    *x = *x + y;', '    y = y * 2;', '    *x = *x - y;', '}',
          'n = 9, m = 4;  revise(&n, m);'], { 0: 'is-evidence' }),
          table(['Step', 'n (= *x)', 'y (copy)', 'm'], [['start', '9', '4', '4'], ['<code>*x = *x + y</code>', '13', '4', '4'],
            ['<code>y = y * 2</code>', '13', '8', '4'], ['<code>*x = *x - y</code>', ['5', 'is-hidden'], '8', ['4', 'is-hidden']]], { 3: 'is-focus' }))),
        caption: '<span class="is-evidence">x holds the address of n</span>, so a write to *x changes n at once, while y is only a copy of m. Finish the <span class="is-focus">last row</span> of the table.',
        predict: {
          prompt: "Contest 2 Set A Section B Q3: type n and m after the call as <code>n,m</code> (for example <code>1,2</code>).",
          answer: ["5,4", "n=5,m=4", "5;4", "n=5;m=4"],
          explain: "13 − 8 = 5 is written straight into n, and m stays 4 because only its copy y was doubled.",
          hint: "Last line: *x = *x − y with *x = 13 and y = 8.",
          wrong: {
            "5,8": "y is a value parameter. Doubling it changes the copy in the y column, never m.",
            "13,4": "That is n before the last line. The last line subtracts y = 8.",
            "9,4": "x is a pointer to n, so *x = … writes into n itself.",
            "1,4": "Use the new y = 8 from line 2, not the old 4 doubled twice: 13 − 8 = 5.",
          },
        },
        more: "Make one column per real variable and per copy, and update it after every line. This is the 2.5-mark answer-only puzzle format.",
      },
      {
        title: "Two references: trace adjust(&p, &q)",
        board: board(side(pre(['void adjust(int *x, int *y) {', '    *x = *x * 3;', '    *y = *x - *y;', '}',
          'p = 4, q = 5;  adjust(&p, &q);'], { 2: 'is-focus' }),
          table(['Step', 'p (= *x)', 'q (= *y)'], [['start', '4', '5'], ['<code>*x = *x * 3</code>', ['12', 'is-evidence'], '5'], ['<code>*y = *x - *y</code>', '12', ['7', 'is-hidden']]]))),
        caption: 'Line one already made <span class="is-evidence">p = 12</span> through *x. The <span class="is-focus">second line</span> reads that new value, not the old 4.',
        predict: {
          prompt: "Contest 2 Set B Section B Q3: what is q after the second line? Type a number.",
          answer: "7",
          explain: "*x is already 12, so q = 12 − 5 = 7, giving p = 12 and q = 7.",
          wrong: {
            "-1": "That uses the old p (4 − 5). Line one already changed p to 12 through the pointer.",
            "−1": "That uses the old p (4 − 5). Line one already changed p to 12 through the pointer.",
            "12": "*y is assigned, so q changes. Compute 12 − 5.",
            "5": "q is passed by reference, so the write through *y reaches it.",
          },
        },
        more: "Both formals are addresses, so every line works on the real p and q. The trap is using the old value of p on the second line.",
      },
      {
        title: "Copy-restore copies back at return",
        board: board(pre(['program copyout;', '  var a: integer;', '  procedure unsafe(var x: integer);',
          '  begin x := 2; a := 0 end;', 'begin a := 1; unsafe(a); writeln(a) end.'], { 3: 'is-evidence' }),
          tiles(['copy in: x = 1', ['x := 2', 'is-evidence'], ['a := 0', 'is-done'], ['restore: a ← x', 'is-focus']]),
          p('prints ' + span('2', 'is-hidden'))),
        caption: 'Copy-restore copies a in, and at return copies <span class="is-evidence">x\'s final value</span> back into a. That <span class="is-focus">restore</span> runs last, after a := 0.',
        predict: {
          prompt: "What does <code>writeln(a)</code> print under copy-restore? Type the number.",
          answer: "2",
          explain: "The restore a ← x runs at return, after a := 0, so a becomes 2 and the program prints 2 (Lecture 22, page 19).",
          wrong: {
            "0": "That is call-by-reference, where x and a are one location. Copy-restore copies x = 2 back at return, after a := 0.",
            "1": "a starts at 1, but the restore tile overwrites it with x's final value.",
          },
        },
        more: "Copy-restore (value-result) copies the value in like call-by-value. By reference, x and a would be the same location and it would print 0.",
      },
      {
        title: "Call-by-name substitutes the text",
        board: board(pre(['void Init(int x, int y) {', '    for (int k = 0; k < 10; k++) { y = 0; x++; }', '}',
          'j = 0;  Init(j, A[j]);'], { 3: 'is-evidence' }),
          p(code('y = 0', 'is-focus') + ' runs as <code>A[j] = 0</code> with the current <code>j</code> → A[0] … A[9] all become 0')),
        caption: '<span class="is-evidence">Call-by-name</span> substitutes the actual\'s text, so <span class="is-focus">y = 0</span> runs as A[j] = 0 with the current j. Because x++ raises j, the loop clears A[0] … A[9].',
        more: "Call-by-name (Algol) replaces each formal with the actual's text, not its value, so A[j] is re-evaluated at every use (Lecture 22 p. 20).",
      },
      {
        title: "Exam card: parameter-passing traces",
        board: board(exam({
          ask: '“void revise(int *x, int y) { … } with n = 9, m = 4; revise(&amp;n, m). What are n and m?” (Contest 2 Set A Section B Q3, 2.5 marks, answer only)',
          recipe: [
            'Mark each formal: value (copy) or reference (address of …).',
            'Make a table with one column per real variable and per copy.',
            'Run line by line; a write through <code>*x</code> changes the real variable at once.',
            'A write to a value parameter changes only the copy.',
            'Copy-restore: copy back at return. Call-by-name: re-evaluate the text at each use.',
          ],
          layout: table(['Step', 'n (= *x)', 'y (copy)', 'm'], [['start', '9', '4', '4'], ['…', '…', '…', '…'], ['end', '5', '8', '4']]),
          traps: ['Changing the caller’s value parameter (m stays 4).', 'Using the old value after a reference write (adjust: q = 12 − 5).', 'Giving the call-by-reference result for copy-restore.'],
        })),
        caption: 'Every trace turns on <span class="is-evidence">value or reference</span> for each formal. Build the <span class="is-focus">column table</span> and update it after every line.',
      },
      // ---------- 7 · dangling ----------
      {
        title: "Dangling reference",
        board: board(side(pre(['main() {', '    int *p;', '    p = dangle();', '}', 'int *dangle() {', '    int i = 2;', '    return &i;', '}'], { 6: 'is-focus' }),
          frames([['main', 'p = &i'], ['dangle', 'i = 2 · popped', 'is-clash']])),
          p('Fix: ' + span('avoid returning a pointer to stack storage', 'is-hidden'))),
        caption: 'When dangle returns, <span class="is-evidence">its frame holding i is popped</span>, yet p still holds that address. So <span class="is-focus">return &amp;i</span> leaves p pointing at freed storage, a dangling reference.',
        predict: {
          prompt: "Contest 2 Set B Section C row B: which fix matches \"a returning function leaves a pointer to its expired local\"?",
          options: ["Avoid returning a pointer to automatic (stack) storage", "Add a base case to the recursion", "Pass the argument by value", "Make the array size known at compile time"],
          correct: 0,
          explain: "Return the value itself, or put the data in longer-lived storage: static or heap (malloc).",
          wrong: {
            1: "There is no recursion here. The popped dangle row is the problem, not endless calls.",
            2: "dangle has no parameters. The problem is the pointer in <code>return &amp;i</code>.",
            3: "Array size is about static allocation. The problem is a pointer into the popped dangle frame.",
          },
        },
        more: "Lecture 22 p. 13. Contest 2 Set A Q10 asks for the cause: returning a pointer or reference to a local whose activation record is de-allocated.",
      },
      {
        title: "Exam card: dangling references",
        board: board(exam({
          ask: '“What causes a dangling reference?” (Contest 2 Set A Q10) and the match-the-column fix (Set B Section C row B)',
          recipe: [
            'Find the pointer to a local (automatic) variable.',
            'Note that the local\'s activation record is popped when the function returns.',
            'Cause: the pointer still holds the address of de-allocated storage.',
            'Fix: return the value, or use <code>static</code> or heap (<code>malloc</code>) storage.',
          ],
          layout: pre(['int *make() { int v = 5; return &v; }      // dangles', 'int  make() { int v = 5; return v; }       // fixed: by value',
            'int *make() { static int v = 5; return &v; } // fixed: static']),
          traps: ['Blaming a missing recursion base case.', 'Thinking a global copy of the pointer fixes it: the storage is still gone.', 'Confusing a dangling pointer with a memory leak.'],
        })),
        caption: 'The cause is always <span class="is-evidence">a pointer into a popped frame</span>. State it in one line, then pick the <span class="is-focus">fix</span> that gives the data a longer life.',
      },
      // ---------- 8 · instruction format and addressing ----------
      {
        title: "Instruction format: opcode and operands",
        board: board(tiles([['opcode', 'is-focus'], 'operand 1', 'operand 2', 'operand 3']),
          table(['Format', ['Fields (bits)', 'is-evidence'], 'Used for', 'Example'], [
            ['R', 'opcode 6 · reg 5 · reg 5 · reg 5 · shift 5 · funct 6', 'register arithmetic', '<code>ADD R1, R2, R3</code>'],
            ['I', 'opcode 6 · reg 5 · reg 5 · immediate 16', 'immediates, load/store, branches', '<code>ADDI R1, R1, 5</code>'],
            ['J', 'opcode 6 · address 26', 'unconditional jump', '<code>J L</code>'],
          ])),
        caption: 'The <span class="is-focus">opcode</span> says what to do and the operand fields say what to do it to. The <span class="is-evidence">format</span> R, I or J fixes how the 32 bits are cut.',
        more: "A machine instruction is a row of bits cut into fields. Operands can be registers, an immediate, a memory address or a jump target. The opcode decides how many operand fields follow (Lecture 26 pp. 1–2).",
      },
      {
        title: "Operand count, length and field limits",
        board: board(table(['Style', 'Meaning', 'Example'], [
          ['3-operand (RISC)', 'destination and two sources', '<code>ADD R1, R2, R3</code>'],
          ['2-operand (x86)', 'destination is also a source', '<code>add eax, ebx</code> → eax = eax + ebx'],
          ['0-operand (stack)', 'operands are on the stack', '<code>ADD</code> pops two, pushes the sum'],
        ]), p('fixed length (RISC, 4 bytes) · variable length (x86, 1–15 bytes)'),
          p(span('5-bit register field → 2⁵ = 32 registers', 'is-focus') + ' · ' + span('16-bit immediate ≈ −32768 … 32767', 'is-evidence'))),
        caption: 'A <span class="is-focus">5-bit register field</span> can name at most 32 registers, which caps k, the colours available to register allocation. A constant too big for the <span class="is-evidence">16-bit immediate</span> needs extra instructions.',
      },
      {
        title: "Addressing modes: where the operand lives",
        board: board(table(['Mode', ['Operand is', 'is-evidence'], 'MIPS-like', 'x86', 'Speed'], [
          ['Immediate', 'a constant inside the instruction', '<code>ADDI R1, R1, 5</code>', '<code>add eax, 5</code>', 'fast'],
          ['Register', 'in a register', '<code>ADD R1, R2, R3</code>', '<code>add eax, ebx</code>', 'fast'],
          ['Memory', 'at an address in memory', '<code>LD R1, y</code>', '<code>mov eax, [y]</code>', 'slow'],
        ]), p(code('LD R1, -4(fp)', 'is-focus') + ' → mode: ' + span('memory, base + offset', 'is-hidden'))),
        caption: 'An <span class="is-evidence">addressing mode</span> tells the CPU where an operand lives: in the instruction, in a register or in memory. Classify the operand of <span class="is-focus">LD R1, -4(fp)</span>.',
        predict: {
          prompt: "In <code>LD R1, -4(fp)</code>, which mode is <code>-4(fp)</code>?",
          options: ["Immediate", "Register", "Memory, base + offset", "Memory, direct (absolute)"],
          correct: 2,
          explain: "The address is fp plus the constant −4, which is base + offset, the usual way to reach a local or a spilled value in the frame.",
          wrong: {
            0: "Immediate row: the operand is a constant inside the instruction. Here −4 is added to fp to make an address, and the value is fetched from memory.",
            1: "Register row: the operand would be in fp itself. Here fp holds an address, and the operand is the value at fp − 4.",
            3: "Direct mode names a fixed address, as in <code>LD R1, y</code>. Here the address is computed from the register fp.",
          },
        },
        more: "Lecture 26 pp. 2–3. Immediate is money in your hand, register is money in your pocket, and memory is money in the bank.",
      },
      {
        title: "Memory sub-modes, and RISC vs x86",
        board: board(table(['Sub-mode', 'Example', 'Typical use'], [
          [['direct (absolute)', 'is-evidence'], '<code>LD R1, y</code>', 'a global'],
          [['base + offset', 'is-evidence'], '<code>LD R1, -4(fp)</code>', 'a local or spilled value in the frame, a struct field'],
          ['indexed', '<code>[base + index*4]</code>', 'an array element: base + i × size'],
        ]), p('RISC: arithmetic uses only registers and immediates. ' + span('Only LD and ST touch memory.', 'is-focus')),
          p('x86: <code>add eax, [z]</code> may read memory directly.')),
        caption: 'Globals use <span class="is-evidence">direct</span> addressing and locals use base + offset from fp. On RISC <span class="is-focus">only LD and ST touch memory</span>, so every memory value must first be loaded into a register.',
        more: "That is why keeping values in registers saves so many instructions.",
      },
      {
        title: "Exam card: format and addressing modes",
        board: board(exam({
          ask: '“Name the addressing mode of each operand in ADDI R1, R2, 5 and LD R3, -8(fp)” or “How many registers can a 5-bit field name?” (predicted form, Lecture 26 pp. 1–3; not yet asked)',
          recipe: [
            'Split the instruction: opcode, then operand fields.',
            'Constant written in the instruction → immediate.',
            'Register name → register.',
            'Address or <code>offset(reg)</code> → memory: direct, base + offset or indexed.',
            'Register count = 2<sup>bits</sup>; on RISC only LD and ST touch memory.',
          ],
          layout: table(['Operand', 'Mode'], [['R1, R2', 'register'], ['5', 'immediate'], ['-8(fp)', 'memory, base + offset']]),
          traps: ['Calling −8 in −8(fp) an immediate.', 'Saying a 5-bit field gives 64 registers: 2⁵ = 32.', 'Saying a RISC ADD can read a variable straight from memory.'],
        })),
        caption: 'Each operand\'s <span class="is-evidence">form on the page</span> decides its mode. Label every <span class="is-focus">operand</span> and give the bit arithmetic when asked.',
      },
      // ---------- 9 · TAC to assembly ----------
      {
        title: "TAC to assembly: arithmetic",
        board: board(table(['TAC', 'MIPS-like (naive)', 'x86-style'], [
          ['<code>x = y + z</code>', '<code>LD R1, y; LD R2, z; ADD R1, R1, R2; ST x, R1</code>', '<code>mov eax, [y]; add eax, [z]; mov [x], eax</code>'],
          ['<code>x = y + 5</code>', '<code>LD R1, y; ADDI R1, R1, 5; ST x, R1</code>', '<code>mov eax, [y]; add eax, 5; mov [x], eax</code>'],
          ['<code>x = 10</code>', '<code>LI R1, 10; ST x, R1</code>', '<code>mov dword [x], 10</code>'],
          ['<code>x = y * z</code>', '<code>LD R1, y; LD R2, z; MUL R1, R1, R2; ST x, R1</code>', '<code>mov eax, [y]; imul eax, [z]; mov [x], eax</code>'],
        ], { 0: 'is-evidence', 1: 'is-focus' })),
        caption: 'Each TAC line maps to <span class="is-evidence">load the operands, operate, store the result</span>. A constant uses the immediate form, so <span class="is-focus">x = y + 5</span> becomes LD, ADDI, then ST x, R1.',
        more: "Her store writes the destination first: <code>ST x, R1</code> means store R1 into x. A multiply by 8 can become <code>SLL R1, R1, 3</code> (Lecture 26 p. 3).",
      },
      {
        title: "Her f() with the naive mapping",
        board: board(pre(['1: LI R1, 10 ; ST x, R1', '2: LI R1, 1  ; ST a, R1', '3: LI R1, 2  ; ST b, R1', '4: LI R1, 3  ; ST c, R1',
          '5: LD R1, a ; LD R2, b ; ADD R1, R1, R2 ; ST s, R1', '6: LD R1, s ; LD R2, c ; MUL R1, R1, R2 ; ST t, R1',
          '7: LD R1, t ; LD R2, x ; ADD R1, R1, R2 ; ST r, R1', '8: LD R1, r            ; return value in R1'], { 4: 'is-evidence' }),
          p(span('21 instructions, 14 of them LD or ST', 'is-focus'))),
        caption: 'With every variable kept in memory, each TAC line needs <span class="is-evidence">its own loads and stores</span>. Her 8 lines become <span class="is-focus">21 instructions, 14 of them LD or ST</span>.',
        more: "The rest of this block is about cutting that down: keep values in registers and only touch memory when we must.",
        keep: '',
      },
      {
        title: "TAC to assembly: branches and loops",
        board: board(side(table(['TAC relation', 'MIPS-like', 'x86'], [
          ['&lt;', '<code>BLT R1, R2, L</code>', '<code>jl L</code>'], ['&lt;=', '<code>BLE</code>', '<code>jle</code>'],
          ['&gt;', '<code>BGT</code>', '<code>jg</code>'], ['&gt;=', '<code>BGE</code>', '<code>jge</code>'],
          ['==', '<code>BEQ</code>', '<code>je</code>'], ['!=', '<code>BNE</code>', '<code>jne</code>'],
        ]), pre(['while (i < n) {', '    s = s + i;', '    i = i + 1;', '}', '', 'i in R1, n in R2, s in R3', '',
          span('L1: ' + span('BGE  R1, R2, L2', 'is-hidden'), 'is-focus'), '    ADD  R3, R3, R1', '    ADDI R1, R1, 1', '    J    L1', 'L2:'], { 0: 'is-evidence' }))),
        caption: 'The loop runs while <span class="is-evidence">i &lt; n</span>, but the test at the top must leave the loop. So the branch at <span class="is-focus">L1</span> uses the inverted condition.',
        predict: {
          prompt: "Type the instruction at L1 that leaves the loop (registers R1, R2, label L2).",
          answer: ["BGE R1, R2, L2", "BGE R1,R2,L2"],
          explain: "The loop runs while i < n, so it must exit when i >= n: her TAC is <code>L1: if i >= n goto L2</code> → <code>BGE R1, R2, L2</code>.",
          hint: "Invert i < n, then look up that relation in the table.",
          wrong: {
            "BLT R1, R2, L2": "BLT would leave the loop exactly when it should keep running. The exit test is the inverted condition.",
            "BGT R1, R2, L2": "i > n misses the case i = n. The loop must also stop when i equals n, so use the &gt;= row.",
            "J L2": "An unconditional jump would skip the body every time. The exit must depend on i and n.",
          },
        },
        more: "Labels stay as labels. <code>goto L</code> becomes <code>J L</code>, and <code>if x relop y goto L</code> becomes <code>B&lt;relop&gt; R1, R2, L</code> (Lecture 26 p. 4).",
      },
      {
        title: "Exam card: TAC to assembly",
        board: board(exam({
          ask: '“Translate this three-address code into assembly” (predicted written form, Lecture 26 pp. 3–4; not yet asked)',
          recipe: [
            'Arithmetic: LD the operands, operate, ST the result.',
            'A constant uses the immediate form: <code>ADDI</code>, or <code>LI</code> to load it.',
            'Store syntax writes the destination first: <code>ST x, R1</code>.',
            'Keep labels; <code>goto L</code> → <code>J L</code>.',
            '<code>if a relop b goto L</code> → <code>B&lt;relop&gt; Ra, Rb, L</code>.',
            'Loops: inverted test at the top, <code>J</code> back at the bottom.',
          ],
          layout: table(['TAC', 'Assembly'], [['<code>x = y + 5</code>', '<code>LD R1, y; ADDI R1, R1, 5; ST x, R1</code>'], ['<code>L1: if i >= n goto L2</code>', '<code>L1: BGE R1, R2, L2</code>']]),
          traps: ['Writing the source condition instead of its inverse.', 'Reversing the ST operands.', 'Forgetting the <code>J L1</code> back to the loop test.'],
        })),
        caption: 'Assembly questions are marked <span class="is-evidence">line by line</span> against her table. Map each <span class="is-focus">TAC line</span> separately and keep her LD, op, ST order.',
      },
      // ---------- 10 · liveness ----------
      {
        title: "What \"live\" means",
        board: board(p('A variable is <strong>live</strong> at a point if its current value may still be read later.', 'is-evidence'),
          p('<strong>Live range</strong> = from its definition to its last use.'),
          p('live-in = (live-out − {def}) ∪ uses · work <strong>bottom to top</strong>', 'is-focus')),
        caption: 'A variable is <span class="is-evidence">live</span> while its current value may still be read later. Work <span class="is-focus">bottom to top</span> with live-in = (live-out − def) ∪ uses.',
        more: "A value needs a register only while it is live (Lecture 26 p. 5). Two values whose live ranges never overlap can share one register. Think of a desk: keep a book on it from when you get it until the last time you open it.",
        keep: fKeep,
      },
      {
        title: "Liveness table for f(), bottom-up",
        board: board(table(liveHead, [
          ['1', '<code>x = 10</code>', 'x', '–', '…', '…'],
          ['2', '<code>a = 1</code>', 'a', '–', '…', '…'],
          ['3', '<code>b = 2</code>', 'b', '–', '…', '…'],
          ['4', '<code>c = 3</code>', 'c', '–', '…', '…'],
          ['5', '<code>s = a + b</code>', 's', 'a, b', ['{s, c, x}', 'is-evidence'], ['{a, b, c, x}', 'is-hidden']],
          ['6', '<code>t = s * c</code>', 't', 's, c', '{t, x}', '{s, c, x}'],
          ['7', '<code>r = t + x</code>', 'r', 't, x', '{r}', '{t, x}'],
          ['8', '<code>return r</code>', '–', 'r', '{ }', '{r}'],
        ], { 4: 'is-focus', 5: 'is-done', 6: 'is-done', 7: 'is-done' })),
        caption: 'Line 5 defines s and uses a and b, and its <span class="is-evidence">live-out is {s, c, x}</span>. Going upward, remove the def and add the uses to get the <span class="is-focus">live-in</span>.',
        predict: {
          prompt: "Type the live-in set of line 5, <code>s = a + b</code>, as a set such as <code>{p, q}</code>.",
          answer: "{a, b, c, x}",
          explain: "Remove the def s from {s, c, x} to get {c, x}, then add the uses a and b: {a, b, c, x}.",
          hint: "live-in = (live-out − {s}) ∪ {a, b}.",
          wrong: {
            "{s, c, x}": "That is the live-out cell. Going upward past the line, remove s and add a and b.",
            "{a, b, s, c, x}": "s is defined on this line, so its old value is not needed before it. Remove s.",
            "{a, b}": "c and x are in the live-out cell and are still needed at lines 6 and 7. They pass straight through.",
            "{c, x}": "You removed s but forgot the uses: line 5 reads a and b.",
          },
        },
        more: "The live-out of a line is the live-in of the line below it. Finishing the table gives the live ranges: x 1–7, a 2–5, b 3–5, c 4–6, s 5–6, t 6–7, r 7–8.",
      },
      {
        title: "Interference edges at each definition",
        board: board(side(table(edgeHead, [
          ['1 x', '{x}', 'none'], ['2 a', '{a, x}', 'a–x'], ['3 b', '{a, b, x}', 'b–a, b–x'], ['4 c', '{a, b, c, x}', 'c–a, c–b, c–x'],
          ['5 s', ['{s, c, x}', 'is-evidence'], ['s–c, s–x', 'is-hidden']], ['6 t', '{t, x}', 't–x'], ['7 r', '{r}', 'none'],
        ], { 0: 'is-done', 1: 'is-done', 2: 'is-done', 3: 'is-done', 4: 'is-focus' }),
          graph(fNodes, clique.concat([['t', 'x']])))),
        caption: 'At each definition, join the defined variable to <span class="is-evidence">every other variable live after</span> that line. Apply it to <span class="is-focus">line 5</span>, where s is defined.',
        predict: {
          prompt: "Line 5 defines s. Is s joined to a?",
          options: ["Yes, s = a + b uses a", "No, a is not live after line 5", "Yes, every pair in a line is joined"],
          correct: 1,
          explain: "Use live-out, not live-in: line 5 is the last use of a and b, so s is joined only to c and x and may reuse a's register.",
          wrong: {
            0: "The live-out cell of row 5 s is {s, c, x}. Using a value is not living alongside it, and a is dead after line 5.",
            2: "Edges come from the live-out cell {s, c, x}, not from the variables written in the line.",
          },
        },
        more: "A node is a variable and an edge means the two are live at the same time, so they cannot share a register (Lecture 26 p. 5).",
      },
      {
        title: "Adjacency list, 9 edges, a 4-clique",
        board: board(side(pre(['x : a, b, c, s, t   degree 5', 'a : x, b, c         degree 3', 'b : x, a, c         degree 3',
          'c : x, a, b, s      degree 4', 's : x, c            degree 2', 't : x               degree 1', 'r : —               degree 0'],
          { 0: 'is-evidence', 1: 'is-evidence', 2: 'is-evidence', 3: 'is-evidence' }),
          graph(fNodes, fEdges, { focus: clique }))),
        caption: 'After line 4, <span class="is-evidence">x, a, b and c are all live together</span>. They form a <span class="is-focus">4-clique</span> among the 9 edges, so this block needs at least 4 registers.',
        more: "Write the result as an adjacency list with degrees. Nine edges matches the lecture: six among x, a, b, c, plus s–x, s–c and t–x.",
      },
      {
        title: "Exam card: liveness and interference",
        board: board(exam({
          ask: '“Compute the live ranges and draw the interference graph. How many edges? What is the minimum number of registers?” (predicted form, Lecture 26 p. 5; not yet asked)',
          recipe: [
            'Liveness table bottom-up: live-in = (live-out − def) ∪ uses.',
            'Live-out of a line = live-in of the line below.',
            'At each def, join it to every other variable in its live-out.',
            'Adjacency list with degrees; count the edges.',
            'Largest set live together = lower bound on registers.',
          ],
          layout: table(liveHead, [['5', '<code>s = a + b</code>', 's', 'a, b', '{s, c, x}', '{a, b, c, x}']]),
          traps: ['Joining s to a and b when s = a + b is their last use.', 'Computing liveness top-down.', 'Building edges from live-in instead of live-out.'],
        })),
        caption: 'The edges come from <span class="is-evidence">live-out at each definition</span>. Show the table, the edge list and the <span class="is-focus">adjacency list</span>, since she marks the intermediate work.',
      },
      // ---------- 11 · colouring and spilling ----------
      {
        title: "k-colourability and the simplify heuristic",
        board: board(side(table(['Action (k = 3)', 'Reason', 'Degrees after'], [
          ['remove r', '0 &lt; 3', '—'], ['remove t', '1 &lt; 3', 'x 4'], ['remove s', '2 &lt; 3', 'x 3, c 3'],
          [['stuck: spill needed', 'is-hidden'], ['x, a, b, c: 3 each', 'is-evidence'], ''],
        ], { 0: 'is-done', 1: 'is-done', 2: 'is-done', 3: 'is-focus' }), graph(fNodes, fEdges, { dim: ['r', 't', 's'] }))),
        caption: 'Simplify removes any node with <span class="is-evidence">fewer than k neighbours</span>, here k = 3. After r, t and s go, <span class="is-focus">x, a, b and c</span> each have 3 neighbours.',
        predict: {
          prompt: "With k = 3, x, a, b and c each have 3 neighbours. What happens next?",
          options: ["Remove x, because it has the most neighbours", "We are stuck, so one value must be spilled", "Colour them with 3 colours, since 3 = k"],
          correct: 1,
          explain: "Simplify can only remove a node with degree below k, every remaining node has degree 3 ≥ 3, and the 4-clique really needs 4 colours, so we spill.",
          wrong: {
            0: "The cell 'x, a, b, c: 3 each' shows x at degree 3 ≥ k. Removing it would be a spill decision, not a simplify step.",
            2: "x, a, b and c form a 4-clique, and a 4-clique needs 4 different colours. Three cannot work.",
          },
        },
        more: "Colours = registers, and joined nodes need different colours. Asking whether k colours are enough is k-colourability, which is NP-complete for k ≥ 3, so compilers use this heuristic (Chaitin-style, new example on her graph).",
      },
      {
        title: "Pick the spill candidate",
        board: board(table(['Candidate', 'defs + uses', ['Degree', 'is-evidence'], ['Live range', 'is-evidence'], 'Verdict'], [
          ['x', '1 + 1', '5', '1–7 (longest)', '<strong>spill</strong>'], ['a', '1 + 1', '3', '2–5', 'keep'], ['b', '1 + 1', '3', '3–5', 'keep'], ['c', '1 + 1', '4', '4–6', 'keep'],
        ], { 0: 'is-focus' }), p('rule of thumb: spill the lowest (uses + defs, ×10 per loop level) ÷ degree')),
        caption: 'All four cost the same, one def and one use, so the <span class="is-evidence">degree and live range</span> break the tie. Spill <span class="is-focus">x</span>, with the longest range and highest degree.',
        more: "A spill keeps a value in memory instead of a register: store after the definition, load before each use. Pick the one that costs least and helps most. Never spill a value used inside a hot loop if a cheaper one exists.",
      },
      {
        title: "Rewrite with the spill and colour with 3 registers",
        board: board(side(pre(['1:  x1 = 10', '    ST -4(fp), x1', '2:  a = 1', '3:  b = 2', '4:  c = 3', '5:  s = a + b',
          '6:  t = s * c', '    x2 = LD -4(fp)', '7:  r = t + x2', '8:  return r'], { 1: 'is-done', 5: 'is-evidence', 7: 'is-done' }),
          graph(spillNodes, spillEdges, { colours: { x1: 'R1', a: 'R1', b: 'R2', c: 'R3', s: 'R1', t: 'R1', x2: 'R2', r: 'R1' }, mark: { s: 'is-focus' }, hideColour: ['s'] }))),
        caption: 'After the spill, s interferes only with <span class="is-evidence">c, which holds R3</span>, and a has died at line 5. Give <span class="is-focus">s</span> the lowest free register.',
        predict: {
          prompt: "Which register does s get? Type it, for example <code>R2</code>.",
          answer: "R1",
          explain: "s is joined only to c (R3), and a's register R1 became free when a died at line 5, so s takes R1, the lowest free register.",
          wrong: {
            "R3": "c holds R3 and c–s is an edge, so s cannot share it.",
            "R2": "R2 is free too, but the rule is the lowest free register, and R1 is free because a died at line 5.",
          },
        },
        more: "x now lives in the frame at <code>-4(fp)</code>, reached by base + offset. The new edges are a–b, a–c, b–c, c–s and t–x2, so at most 3 values are live together. Pop the nodes, give each the lowest free register, and check every edge: its two ends must differ.",
      },
      {
        title: "Final code: 9 instructions instead of 21",
        board: board(pre(['LI   R1, 10', 'ST   -4(fp), R1     ; spill x', 'LI   R1, 1          ; a', 'LI   R2, 2          ; b',
          'LI   R3, 3          ; c', 'ADD  R1, R1, R2     ; s = a + b', 'MUL  R1, R1, R3     ; t = s * c',
          'LD   R2, -4(fp)     ; reload x', 'ADD  R1, R1, R2     ; r = t + x = 19'], { 1: 'is-evidence', 7: 'is-focus' })),
        caption: 'Only the <span class="is-evidence">spill store</span> and its <span class="is-focus">reload</span> still touch memory. Register allocation turned 21 instructions with 14 memory accesses into 9 instructions with 2.',
        more: "On paper, show the liveness table, edges, adjacency list, the spill and its reason, the colouring and an edge check.",
      },
      {
        title: "Exam card: colouring and spilling",
        board: board(exam({
          ask: '“Colour the interference graph with k = 3 registers. If it is not possible, choose a spill, rewrite and recolour.” (predicted form, Lecture 26 p. 5; not yet asked)',
          recipe: [
            'Find the largest set live together; a 4-clique rules out k = 3.',
            'Simplify: remove nodes with degree &lt; k.',
            'If stuck, spill the lowest cost ÷ degree: few uses, long range, high degree, not in a loop.',
            'Insert ST after the spilled def and LD before each use; redo the edges.',
            'Pop and give each node the lowest free register.',
            'Check every edge has two different registers.',
          ],
          layout: table(['Variable', 'Register', 'Why allowed'], [['c', 'R3', 'joined to a, b'], ['s', 'R1', 'joined only to c; a died at line 5']]),
          traps: ['Calling a graph 3-colourable without checking for a 4-clique.', 'Spilling a variable used inside a loop when a cheaper one exists.', 'Saying compilers colour exactly: k-colourability is NP-complete, so they use heuristics.'],
        })),
        caption: 'The answer is judged by the <span class="is-evidence">edge check</span> at the end. Show the simplify order, the spill reason and the <span class="is-focus">register table</span>.',
        keep: '',
      },
      // ---------- 12 · bytecode ----------
      {
        title: "The bytecode virtual machine",
        board: board(tiles(['code array', 'PC', ['operand stack', 'is-focus'], 'locals / frames', 'constant pool']),
          p(code('3 + 4') + ' → ' + code('PUSH 3; PUSH 4; ADD', 'is-evidence') + ' leaves 7 on the stack'),
          p('Register allocation needed? ' + span('no: operands live on the stack', 'is-hidden'))),
        caption: 'A stack VM keeps every operand on the <span class="is-focus">operand stack</span>. <span class="is-evidence">PUSH 3; PUSH 4; ADD</span> leaves 7 there without naming any register.',
        predict: {
          prompt: "Why does a stack-based VM skip register allocation?",
          options: ["Its operands live on an operand stack, so there is no fixed set of k registers to colour", "Bytecode is always faster than native code", "It spills every variable to the heap"],
          correct: 0,
          explain: "Each instruction pops its inputs and pushes its result, so nothing has to be fitted into k registers.",
          wrong: {
            1: "It is the opposite: running through a VM is slower than native code. The operand stack trades speed for simplicity.",
            2: "Variables live in the 'locals / frames' slots of the VM, not the heap.",
          },
        },
        more: "Bytecode is code for a virtual machine, a program that acts like a CPU. The same bytecode runs anywhere the VM runs, as with Java's JVM. A register-based VM names virtual registers instead (Lecture 26 pp. 5–6).",
      },
      {
        title: "Design the instruction set",
        board: board(table(['Group', 'Instructions'], [
          ['Constants', '<code>PUSH n</code>'], ['Variables', '<code>LOAD i</code>, <code>STORE i</code> (local slot i)'],
          ['Arithmetic', '<code>ADD SUB MUL DIV NEG</code>'], ['Comparison', ['<code>LT LE EQ NE</code> (push 1 or 0)', 'is-evidence']],
          ['Control flow', '<code>JMP addr</code>, <code class="is-focus">JZ addr</code> (jump if top is 0), <code>JNZ addr</code>'],
          ['Functions', '<code>CALL addr</code>, <code>RET</code>'], ['Other', '<code>PRINT</code>, <code>HALT</code>'],
        ]), p('stack effect · <code>ADD: (a b → a+b)</code> · no <code>GE</code>: use <code>LT</code> + <code>JZ</code>')),
        caption: 'The set has <span class="is-evidence">LT but no GE</span>, and each instruction has a clear stack effect. <span class="is-focus">JZ addr</span> jumps when the top is 0, which handles every if-false test.',
        more: "Design questions: stack or register machine? A 1-byte opcode allows 256 instructions. Are operands immediate bytes or constant-pool indexes? Fixed or variable length? Typed (<code>IADD</code>) or untyped? Keep the set small. <code>ADD</code> has no operand fields at all.",
      },
      {
        title: "f() in bytecode, with the stack",
        board: board(side(table(['TAC', 'Bytecode', 'Stack after (top right)'], [
          ['<code>s = a + b</code>', '<code>LOAD 1</code> <code>LOAD 2</code> <code>ADD</code> <code>STORE 4</code>', '[1] [1 2] [3] [ ]'],
          ['<code>t = s * c</code>', '<code>LOAD 4</code> <code>LOAD 3</code> <code>MUL</code> <code>STORE 5</code>', '[3] [3 3] ' + span('[9]', 'is-hidden') + ' [ ]'],
          ['<code>r = t + x</code>', '<code>LOAD 5</code> <code>LOAD 0</code> <code>ADD</code> <code>STORE 6</code>', '…'],
          ['<code>return r</code>', '<code>LOAD 6</code> <code>RET</code>', '…'],
        ], { 0: 'is-done', 1: 'is-focus' }), p('slots: x 0 · a 1 · b 2 · c 3') + p('s 4 · t 5 · r 6') + tiles([['3', 'is-evidence'], ['3', 'is-evidence']]))),
        caption: 'The rule is <span class="is-evidence">push the operands, apply the operation, store the result</span>. After LOAD 4 and LOAD 3 the stack is [3 3], and <span class="is-focus">MUL</span> runs next.',
        predict: {
          prompt: "What does <code>MUL</code> leave on the stack? Type it as <code>[n]</code>.",
          answer: ["[9]", "9"],
          explain: "MUL pops both 3s and pushes 9; STORE 5 then saves it in t, r = t + x later leaves 19, and RET returns 19.",
          wrong: {
            "[3 3 9]": "Arithmetic pops its inputs. They do not stay underneath the result.",
            "[6]": "That would be ADD. This row is t = s * c.",
            "[]": "MUL pushes its result. Only STORE empties the stack.",
            "[ ]": "MUL pushes its result. Only STORE empties the stack.",
          },
        },
        more: "<code>x = y + z</code> → <code>LOAD y; LOAD z; ADD; STORE x</code>, and a constant uses <code>PUSH</code>. Each variable gets a slot number. The first lines <code>x = 10</code> … <code>c = 3</code> are <code>PUSH n; STORE slot</code> (new worked trace on her example).",
      },
      {
        title: "Loops in bytecode, with backpatching",
        board: board(side(pre([' 0  LOAD i       L1:', ' 1  LOAD n', ' 2  LT           1 if i < n', ' 3  JZ   13      hole → patched to 13',
          ' 4  LOAD s', ' 5  LOAD i', ' 6  ADD', ' 7  STORE s', ' 8  LOAD i', ' 9  PUSH 1', '10  ADD', '11  STORE i', '12  JMP  0       goto L1', '13  …            L2:'],
          { 2: 'is-evidence', 3: 'is-focus' }),
          table(['TAC', 'Bytecode'], [['<code>goto L</code>', '<code>JMP L</code>'], ['<code>ifFalse x goto L</code>', '<code>LOAD x; JZ L</code>'],
            ['<code>if x &lt; y goto L</code>', '<code>LOAD x; LOAD y; LT; JNZ L</code>'], ['<code>return x</code>', '<code>LOAD x; RET</code>']]))),
        caption: 'With no GE, test <span class="is-evidence">i &lt; n</span> using LT and leave with JZ when it is false. L2 is unknown at address 3, so <span class="is-focus">JZ</span> gets a hole that is backpatched to 13.',
        more: "Leaving a hole and filling it in once the label is reached is called backpatching. With i = 0 and n = 3 the loop ends with s = 3 (new worked example).",
      },
      {
        title: "Exam card: TAC to stack bytecode",
        board: board(exam({
          ask: '“Translate this TAC into stack bytecode and show the stack” (predicted written form, Lecture 26 pp. 5–7; not yet asked)',
          recipe: [
            'Give each variable a slot number.',
            '<code>x = y op z</code> → <code>LOAD y; LOAD z; OP; STORE x</code>; constants use <code>PUSH</code>.',
            '<code>ifFalse c goto L</code> → code for c; <code>JZ L</code>.',
            '<code>goto L</code> → <code>JMP L</code>; <code>return x</code> → <code>LOAD x; RET</code>.',
            'Number the instructions and backpatch forward jumps.',
            'Show the stack after every instruction, top on the right.',
          ],
          layout: table(['TAC', 'Bytecode', 'Stack'], [['<code>t = s * c</code>', '<code>LOAD 4; LOAD 3; MUL; STORE 5</code>', '[3] [3 3] [9] [ ]']]),
          traps: ['Writing <code>GE</code> when the set has only LT, LE, EQ and NE.', 'Forgetting STORE after an expression.', 'Pushing SUB or DIV operands in the wrong order: left operand first.'],
        })),
        caption: 'Bytecode answers are checked by <span class="is-evidence">the stack after each instruction</span>. Write the slots, the <span class="is-focus">instruction list</span> and the stack column.',
      },
      // ---------- 13 · exam checklist ----------
      {
        title: "Exam checklist: the whole block",
        board: board('<div class="callout callout--exam"><p class="callout-label">Exam checklist</p>' +
          table(['Question type', 'Do this', 'Trap'], [
            ['Count frames', 'one frame per call started and not returned', 'forgetting main, or counting returned calls'],
            ['Parameter trace', 'one column per real variable and per copy; update every line', 'changing a value parameter\'s caller; using the old value after a reference write'],
            ['TAC → asm', 'LD, LD, op, ST; ADDI for constants; loop test inverted, J back', 'writing the source condition instead of its inverse'],
            ['Registers', 'liveness bottom-up → edges from live-out → adjacency + degrees → simplify, spill, colour, check edges', 'joining s to a when s = a + b is a\'s last use'],
            ['Bytecode', 'slots; operands, op, STORE; JZ for if-false; backpatch', 'wrong operand order for SUB/DIV; missing STORE'],
          ], { 3: 'is-focus' }) + '</div>' +
          '<div class="callout callout--trap"><p class="callout-label">Top traps</p><ul><li>Forgetting main when counting frames.</li>' +
          '<li>Using live-in instead of live-out for edges.</li><li>Putting the return address anywhere but the callee\'s stack frame.</li></ul></div>'),
        caption: 'Contest 2 asked runtime as <span class="is-evidence">one-mark MCQs and 2.5-mark puzzles</span>. Code generation came later, so expect a written <span class="is-focus">liveness to colouring</span> or TAC to code question with working shown.',
        more: "Register allocation and bytecode were taught after Contest 2. Next: practise each skill, then try the blank-page paper.",
      },
    ],
    checks: [
      {
        skill: "Memory layout and global placement",
        step: 3,
        prompt: "<pre>int total;\nint main() { int k; int *q = malloc(64); }</pre>Where do <code>total</code>, <code>k</code> and the 64-byte block live?",
        options: ["data · stack · heap", "stack · stack · heap", "data · heap · heap", "heap · stack · data"],
        correct: 0,
        feedback: "A global gets one fixed address in the static/global data area. A local lives in its call's stack frame. A malloc block comes from the heap.",
      },
      {
        skill: "Heap organisation",
        step: 5,
        prompt: "After many <code>malloc</code> and <code>free</code> calls the heap has 300 bytes free in total, but <code>malloc(200)</code> fails. Why?",
        options: ["The free space is split into holes, and none of them is 200 bytes (fragmentation)", "The stack has grown into the heap", "Heap blocks must be freed in LIFO order", "Static allocation reserved the space at compile time"],
        correct: 0,
        feedback: "Total free space is not enough. A request needs one contiguous hole of its size. Scattered small holes are called fragmentation.",
      },
      {
        skill: "Stack frame fields",
        step: 9,
        prompt: "Which of these would you <strong>not</strong> find in a function's activation record?",
        options: ["The return address", "The actual parameters", "The control link to the caller's record", "The heap allocator's free list"],
        correct: 3,
        feedback: "Lecture 22 p. 3: return value, actual parameters, control link, access link, saved machine status (return address, registers), local data and temporaries. Heap metadata lives in the heap.",
      },
      {
        skill: "Count active frames",
        step: 16,
        prompt: "<code>main</code> calls <code>P</code>. <code>P</code> calls <code>Q</code>, and <code>Q</code> returns. <code>P</code> then calls <code>R</code>, and <code>R</code> calls <code>S</code>. <code>S</code> is running. How many active stack frames are there? Type a number.",
        correct: "4",
        feedback: "main, P, R and S have started and not returned. Q's frame was popped when it returned, so it does not count.",
        help: "<p>Write the calls in order and cross out each one that has returned. Count main.</p>",
      },
      {
        skill: "Calling sequence",
        step: 17,
        prompt: "In the lecture's calling sequence, who stores the return address in the callee's activation record?",
        options: ["The caller, before branching to the callee", "The callee, after it starts", "The heap allocator", "The return sequence"],
        correct: 0,
        feedback: "Lecture 22 p. 10, step 2: the caller stores a return address and the old stack_top in the callee's record, then branches. The callee saves registers and initialises locals.",
      },
      {
        skill: "Caller- vs callee-saved",
        step: 19,
        prompt: "A function keeps a value in a <strong>caller-saved</strong> register and still needs it after calling <code>h()</code>. What must happen?",
        options: ["The caller saves it before the call and restores it afterwards", "Nothing: h() must leave every register unchanged", "h() saves it at entry because it is caller-saved", "The value must move to the heap"],
        correct: 0,
        feedback: "Caller-saved (scratch) registers may be destroyed by the call, so the caller protects any value it still needs. Callee-saved registers are the ones h() must restore.",
      },
      {
        skill: "Trace value and reference parameters",
        step: 23,
        prompt: "<pre>void bump(int *x, int y) {\n    y = y + *x;\n    *x = *x * 2;\n    *x = *x + y;\n}\nm = 3, n = 5;  bump(&m, n);</pre>What are m and n afterwards? Type them as <code>m,n</code>, for example <code>1,2</code>.",
        correct: ["14,5", "m=14,n=5", "m=14;n=5", "14;5"],
        feedback: "y is a copy of n: y = 5 + 3 = 8. Through x, m becomes 6, then 6 + 8 = 14. n stays 5, because only its copy changed.",
        help: "<p>Make columns for m (through *x), y and n. Update after every line.</p>",
      },
      {
        skill: "Copy-restore vs reference",
        step: 25,
        prompt: "<pre>procedure unsafe(var x: integer);\nbegin x := 5; a := 3 end;\na := 1; unsafe(a); writeln(a)</pre>What does <code>writeln(a)</code> print under <strong>copy-restore</strong>?",
        options: ["5", "3", "1", "8"],
        correct: 0,
        feedback: "Copy-restore copies x's final value 5 back into a at return. That happens after a := 3, so it prints 5. By reference, x and a are one location, so it would print 3.",
      },
      {
        skill: "Dangling reference",
        step: 28,
        prompt: "<pre>int *make() { int v = 5; return &v; }</pre>Which changes remove the dangling reference? Select all that apply.",
        options: ["Return v by value: <code>int make()</code>", "Declare <code>static int v = 5;</code>", "Allocate v with malloc and return that pointer", "Store the returned pointer in a global variable"],
        correct: [0, 1, 2],
        feedback: "The problem is a pointer into make's popped frame. Returning the value, static storage and heap storage all outlive the call. Where the caller keeps the pointer does not matter.",
      },
      {
        skill: "Instruction format and addressing modes",
        step: 32,
        prompt: "Consider <code>ADDI R1, R2, 5</code> and <code>LD R3, -8(fp)</code>. Select every true statement.",
        options: ["ADDI is the opcode; R1, R2 and 5 fill operand fields", "5 is an immediate: it is stored inside the instruction", "-8(fp) is memory mode, base + offset", "A 5-bit register field allows 64 registers", "On RISC, ADD can read y directly from memory"],
        correct: [0, 1, 2],
        feedback: "Opcode = what to do, operands = what to do it to. 5 is immediate and -8(fp) is base + offset memory. 2⁵ = 32 registers, not 64. On RISC only LD and ST touch memory.",
      },
      {
        skill: "TAC to assembly: arithmetic",
        step: 35,
        prompt: "Write naive MIPS-like code for <code>x = y + 7</code> with every variable in memory. Use R1, separate instructions with <code>;</code>, and use her store syntax.",
        correct: ["LD R1, y; ADDI R1, R1, 7; ST x, R1", "LD R1, y; ADDI R1, R1, 7; ST x, R1;"],
        ignoreCase: true,
        feedback: "Load y, add the constant with the immediate form ADDI, then store: LD R1, y; ADDI R1, R1, 7; ST x, R1. The destination comes first in ST x, R1.",
        help: "<p>Lecture 26 p. 3 does <code>x = y + 5</code> this way. A constant does not need its own register.</p>",
      },
      {
        skill: "TAC to assembly: branches",
        step: 37,
        prompt: "Translate <code>while (i &lt;= n) { … }</code> with i in R1 and n in R2. Which instruction at L1 leaves the loop?",
        options: ["BLE R1, R2, L2", "BGT R1, R2, L2", "BGE R1, R2, L2", "BLT R1, R2, L2"],
        correct: 1,
        feedback: "The exit test is the inverse of the loop condition. The loop runs while i <= n, so it leaves when i > n: BGT R1, R2, L2. BGE would also exit when i = n, which is one pass too early.",
      },
      {
        skill: "Liveness and interference edges",
        step: 41,
        prompt: "<pre>1 a = 4\n2 b = 6\n3 c = a + b\n4 d = a * c\n5 e = d - b\n6 return e</pre>Compute liveness bottom-up and join each definition to its live-out. How many interference edges are there? Type a number.",
        correct: "4",
        feedback: "Live-out sets: line 2 {a, b}, line 3 {a, b, c}, line 4 {b, d}, line 5 {e}. The edges are a–b, a–c, b–c and b–d. d is not joined to a or c, because line 4 is their last use.",
        help: "<p>Line 6 has live-in {e}. Line 5 has live-in {d, b}. Keep going upward with live-in = (live-out − def) ∪ uses.</p>",
      },
      {
        skill: "Colouring and spill choice",
        step: 45,
        prompt: "Same block. Its edges are a–b, a–c, b–c and b–d, so it needs 3 registers. With only <strong>k = 2</strong>, which single variable should you spill so the rest fits in 2 registers?",
        options: ["a", "b", "c", "d"],
        correct: 1,
        feedback: "b has the most neighbours (3) and the longest range (2–5), so spilling it breaks the a–b–c triangle. Spilling a or c still leaves a reload live next to the other two, and d has degree 1. Simplify would remove it anyway.",
      },
      {
        skill: "Bytecode VM and instruction set",
        step: 50,
        prompt: "Select every true statement about the course's stack VM.",
        options: ["The PC holds the index of the next bytecode instruction", "ADD has no operand fields; it pops two values and pushes their sum", "A stack VM needs graph-colouring register allocation", "JZ L jumps when the value on top of the stack is 0", "Bytecode runs faster than native code because it skips the CPU"],
        correct: [0, 1, 3],
        feedback: "PC, operand stack and local slots make up the VM. ADD's operands are implicit and JZ jumps on 0. Operands live on a stack, so there is no register allocation, and a VM is slower than native code.",
      },
      {
        skill: "TAC to stack bytecode",
        step: 51,
        prompt: "Write stack bytecode for <code>x = (a - b) * c</code> using variable names, for example <code>LOAD a</code>. Separate instructions with <code>;</code>.",
        correct: ["LOAD a; LOAD b; SUB; LOAD c; MUL; STORE x", "LOAD a; LOAD b; SUB; LOAD c; MUL; STORE x;"],
        ignoreCase: true,
        feedback: "Post-order: the operands of the subtraction first (left operand first), then SUB, then c, then MUL, then STORE x. With a = 9, b = 4 and c = 2, the stack goes [9] [9 4] [5] [5 2] [10], and x = 10.",
        help: "<p>Emit operands before their operator. The partial result a − b waits on the stack.</p>",
      },
    ],
    paper: {
      prompt: '<p><strong>Blank-page question · 12 practice marks</strong> (new example in the Contest 2 / mid-sem written style). Show your working.</p>' +
        '<p><strong>(a)</strong> <code>int g(int n) { if (n == 0) return 0; return n + g(n - 1); }</code> and <code>main() { int s = g(2); }</code></p>' +
        '<ol><li>Draw the control stack at the deepest point and state how many activation records are live.</li>' +
        '<li>Give the value each call returns, in the order the calls return.</li>' +
        '<li>Name the activation-record field that holds the place to resume in main.</li></ol>' +
        '<p><strong>(b)</strong> <code>void k(int *x, int y) { y = *x + y; *x = y - 1; y = 0; }</code> with <code>a = 6, b = 2; k(&amp;a, b);</code> Trace the call in a table and give the final a and b.</p>' +
        '<p><strong>(c)</strong> For the basic block</p><pre>1 a = 2\n2 b = 5\n3 c = a + b\n4 d = c * a\n5 e = d + b\n6 f = e - c\n7 return f</pre>' +
        '<ol><li>Write the liveness table bottom-up, with live-out and live-in for every line.</li>' +
        '<li>Build the interference graph as an adjacency list with degrees.</li>' +
        '<li>Is it 2-colourable? Give the minimum number of registers with a reason.</li>' +
        '<li>Assign registers R1, R2, R3 and check every edge.</li>' +
        '<li>Write stack bytecode for lines 3 and 4 with slots a 0, b 1, c 2, d 3.</li></ol>',
      solution: '<p><strong>(a) Runtime · 3 marks</strong></p>' +
        frames([['main'], ['g(2)', 'n = 2'], ['g(1)', 'n = 1'], ['g(0)', 'n = 0']]) +
        '<p>1 mark: the stack main | g(2) | g(1) | g(0), so <strong>4</strong> activation records are live. ' +
        '1 mark: g(0) returns 0, g(1) returns 1 + 0 = 1, and g(2) returns 2 + 1 = <strong>3</strong>. ' +
        '1 mark: the <strong>saved machine status</strong> field holds the <strong>return address</strong> (in g(2)\'s frame).</p>' +
        '<p><strong>(b) Parameter trace · 2 marks</strong></p>' +
        table(['Step', 'a (= *x)', 'y (copy of b)', 'b'], [['start', '6', '2', '2'], ['<code>y = *x + y</code>', '6', '8', '2'],
          ['<code>*x = y - 1</code>', '7', '8', '2'], ['<code>y = 0</code>', '7', '0', '2']]) +
        '<p>1 mark for the table, with x as a reference and y as a copy. 1 mark for <strong>a = 7, b = 2</strong>.</p>' +
        '<p><strong>(c) Code generation · 7 marks</strong></p>' +
        table(['#', 'Statement', 'live-out', 'live-in'], [
          ['7', '<code>return f</code>', '{ }', '{f}'], ['6', '<code>f = e - c</code>', '{f}', '{c, e}'], ['5', '<code>e = d + b</code>', '{c, e}', '{b, c, d}'],
          ['4', '<code>d = c * a</code>', '{b, c, d}', '{a, b, c}'], ['3', '<code>c = a + b</code>', '{a, b, c}', '{a, b}'],
          ['2', '<code>b = 5</code>', '{a, b}', '{a}'], ['1', '<code>a = 2</code>', '{a}', '{ }'],
        ]) +
        '<p>2 marks: the liveness table, computed bottom-up with live-in = (live-out − def) ∪ uses.</p>' +
        '<pre>a : b, c        degree 2\nb : a, c, d     degree 3\nc : a, b, d, e  degree 4\nd : b, c        degree 2\ne : c           degree 1\nf : —           degree 0</pre>' +
        '<p>2 marks: edges at each definition joined to the live-out set. b–a (line 2); c–a, c–b (3); d–b, d–c (4); e–c (5). That makes <strong>6 edges</strong>. ' +
        'd is not joined to a, because line 4 is a\'s last use.</p>' +
        '<p>1 mark: <strong>not 2-colourable</strong>. After line 3, a, b and c are live together, a triangle (b, c, d form another). The minimum is <strong>3 registers</strong>.</p>' +
        '<p>1 mark: c → R1, b → R2, a → R3, d → R3, e → R2, f → R1. Check: a–b R3/R2, a–c R3/R1, b–c R2/R1, b–d R2/R3, c–d R1/R3, c–e R1/R2. Every edge has two different registers.</p>' +
        '<p>1 mark: <code>LOAD 0; LOAD 1; ADD; STORE 2; LOAD 2; LOAD 0; MUL; STORE 3</code>. The stack goes [2] [2 5] [7] [ ] [7] [7 2] [14] [ ], giving c = 7 and d = 14.</p>' +
        '<p>Checked by script: 6 edges, chromatic number 3, a = 7, g(2) = 3.</p>',
    },
  };
})();
