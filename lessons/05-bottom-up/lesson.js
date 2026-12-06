(() => {
  "use strict";

  // Block 06 · Bottom-up parsing (SLR, CLR, LALR).
  // Every table and trace below was checked with assets/grammar-engine.js
  // (SLR, CLR and LALR builders and lrTrace) and against
  // subjects/compiler-design/notes/06-bottom-up.md.
  // Authoring rules: docs/lesson-brief.md and research/ux-council/unified-spec.md §5 and §8.
  // One .is-focus per step; .is-evidence marks the deciding fact; stack top on the RIGHT.
  // The film (video/lesson.mp4) is fixed: chapters[].time must not change, only chapters[].step.

  const board = (content) => '<div class="study-diagram">' + content + '</div>';
  const span = (cls, text) => '<span class="' + cls + '">' + text + '</span>';
  const E = (text) => span('is-evidence', text);
  const F = (text) => span('is-focus', text);
  const H = (text) => span('is-focus', span('is-hidden', text)); // the focus item a predict withholds
  const code = (text, cls) => cls ? '<code class="' + cls + '">' + text + '</code>' : '<code>' + text + '</code>';
  const lines = (...items) => '<p>' + items.map((i) => code(i)).join('<br>') + '</p>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((part) => '<div>' + part + '</div>').join('') + '</div>';
  const tiles = (symbols, marks = {}, boxClass = '') => '<div class="study-tiles' + (boxClass ? ' ' + boxClass : '') + '">' + symbols.split(' ').map((s, i) =>
    marks[i] ? '<span class="' + marks[i] + '">' + s + '</span>' : '<span>' + s + '</span>').join('') + '</div>';
  const callout = (kind, labelText, html) =>
    '<div class="callout callout--' + kind + '"><p class="callout-label">' + labelText + '</p>' + html + '</div>';
  const examCard = ({ question, recipe, layout, traps }) => side(
    callout('exam', 'Exam card', '<p>' + question + '</p><ol>' + recipe.map((r) => '<li>' + r + '</li>').join('') +
      '</ol><p class="is-focus"><strong>Answer layout.</strong> ' + layout + '</p>'),
    callout('trap', 'Top traps', '<ul>' + traps.map((t) => '<li>' + t + '</li>').join('') + '</ul>'),
  );

  // Item and cell marks: '!' focus, '~' evidence, '?' focus + hidden, '-' done, 'x' clash, '+' new.
  const MARK = { '!': 'is-focus', '~': 'is-evidence', '-': 'is-done', 'x': 'is-clash', '+': 'is-new' };
  const markItem = (item) => {
    const m = item[0];
    if (m === '?') return H(code(item.slice(1)));
    if (MARK[m]) return code(item.slice(1), MARK[m]);
    if (m === '<') return item; // raw HTML
    return code(item);
  };

  // A state box as drawn in the papers.
  const state = (name, items, arrows = '') =>
    '<div class="cd-state"><strong>' + name + '</strong><br>' + items.map(markItem).join('<br>') +
    (arrows ? '<br><small>' + arrows + '</small>' : '') + '</div>';

  // A table cell: a string, or [value, cls]. cls 'hide' = focus + hidden.
  const cellHtml = (c, tag = 'td', extra = '') => {
    const [value, cls] = Array.isArray(c) ? c : [c, ''];
    const classes = [cls === 'hide' ? 'is-focus' : cls, extra].filter(Boolean).join(' ');
    const inner = cls === 'hide' ? span('is-hidden', value || '·') : value;
    return '<' + tag + (classes ? ' class="' + classes + '"' : '') + '>' + inner + '</' + tag + '>';
  };
  const table = (headers, records) =>
    '<table><thead><tr>' + headers.map((name) => '<th scope="col">' + name + '</th>').join('') +
    '</tr></thead><tbody>' + records.map((cells) => '<tr>' + cells.map((c) => cellHtml(c)).join('') + '</tr>').join('') +
    '</tbody></table>';

  // LR table. Rows are [name, ...cells]. marks: { 'row,col' (col 1-based): cls }. split = index of the first GOTO column.
  const lr = (columns, rows, split, marks = {}) =>
    '<table><thead><tr><th scope="col">STATE</th>' + columns.map((c, i) =>
      '<th scope="col"' + (i === split ? ' class="cd-split"' : '') + '>' + c + '</th>').join('') +
    '</tr></thead><tbody>' + rows.map(([name, ...cells]) =>
      '<tr><th scope="row">' + name + '</th>' + cells.map((value, i) => {
        const v = String(value ?? '');
        const cls = marks[name + ',' + (i + 1)];
        return cellHtml(cls ? [v || (cls === 'hide' ? '' : '·'), cls] : v, 'td', i === split ? 'cd-split' : '');
      }).join('') + '</tr>').join('') + '</tbody></table>';

  // ---- Through-line 1: S → ( S ) S | ε  [Lecture 13 pp. 15–17]
  const parenKeep = '<p><strong>Grammar</strong> (Lecture 13 pp. 15–17): ' + code('(1) S → ( S ) S · (2) S → ε · augmented S′ → S') + '</p>';
  const parenStates = {
    I0: ['S′ → •S', 'S → •(S)S', 'S → •'],
    I1: ['S′ → S•'],
    I2: ['S → (•S)S', 'S → •(S)S', 'S → •'],
    I3: ['S → (S•)S'],
    I4: ['S → (S)•S', 'S → •(S)S', 'S → •'],
    I5: ['S → (S)S•'],
  };
  const parenArrows = { I0: '( → I2 · S → I1', I1: '$ → accept', I2: '( → I2 · S → I3', I3: ') → I4', I4: '( → I2 · S → I5', I5: '' };
  // over: { I4: { items: [...], arrows: '...' } } replaces one box's items or arrows.
  const parenCollection = (over = {}) => Object.keys(parenStates).map((name) =>
    state(name, (over[name] && over[name].items) || parenStates[name],
      (over[name] && over[name].arrows !== undefined) ? over[name].arrows : parenArrows[name])).join('');
  const parenCols = ['(', ')', '$', 'S'];
  const parenFull = [
    ['0', 's2', 'r2', 'r2', '1'], ['1', '', '', 'acc', ''], ['2', 's2', 'r2', 'r2', '3'],
    ['3', '', 's4', '', ''], ['4', 's2', 'r2', 'r2', '5'], ['5', '', 'r1', 'r1', ''],
  ];
  const parenTable = (marks = {}) => lr(parenCols, parenFull, 3, marks);

  const parenTrace = [
    ['0', '( ) $', 'Shift 2'],
    ['0 ( 2', ') $', 'Reduce S → ε (r2)'],
    ['0 ( 2 S 3', ') $', 'Shift 4'],
    ['0 ( 2 S 3 ) 4', '$', 'Reduce S → ε (r2)'],
    ['0 ( 2 S 3 ) 4 S 5', '$', 'Reduce S → ( S ) S (r1)'],
    ['0 S 1', '$', 'Accept'],
  ];
  // Rows 1..n; the last shown action is the focus, earlier actions are done.
  // opt.action: class for the last action instead of focus. opt.next: add row n+1 with its stack hidden (focus).
  const traceUpTo = (n, opt = {}) => {
    const rows = parenTrace.slice(0, n).map(([s, i, a], k) => [String(k + 1), code(s), code(i),
      [a, k === n - 1 ? (opt.action || 'is-focus') : 'is-done']]);
    if (opt.next) {
      const [s, i] = parenTrace[n];
      rows.push([String(n + 1), [code(s), 'hide'], code(i), '']);
    }
    return table(['Step', 'Stack (top right)', 'Input', 'Action'], rows);
  };

  // ---- Through-line 2: S → C C, C → c C | d  [Lecture 13 pp. 30–37]
  const ccRules = lines('(1) S → C C', '(2) C → c C', '(3) C → d');
  const ccKeep = '<p><strong>Grammar</strong> (Lecture 13 pp. 30–37): ' + code('(1) S → C C · (2) C → c C · (3) C → d') + '</p>';

  // ---- Re-Mid Set B Q1  [CD MidSem 2026 Written Set B_2023.pdf pp. 1–3]
  const remidKeep = '<p><strong>Re-Mid B grammar</strong>: ' +
    code('(1) S → M · (2) S → O · (3) M → i M e M · (4) M → u · (5) O → i T · (6) T → M e O · (7) T → S') +
    '</p><p><strong>Given FOLLOW</strong>: ' + code('S {$} · M {e, $} · O {$} · T {$}') + '</p>';
  const remidCols = ['i', 'e', 'u', '$', 'S', 'M', 'O', 'T'];
  const remidGoto = { 0: ['1', '2', '3', ''], 4: ['8', '6', '3', '7'], 9: ['', '10', '11', ''] };
  const remidAction = {
    0: ['s4', '', 's5', ''], 1: ['', '', '', 'acc'], 2: ['', '', '', 'r1'], 3: ['', '', '', 'r2'],
    4: ['s4', '', 's5', ''], 5: ['', 'r4', '', 'r4'], 6: ['', 's9', '', 'r1'], 7: ['', '', '', 'r5'],
    8: ['', '', '', 'r7'], 9: ['s4', '', 's5', ''], 10: ['', 'r3', '', 'r3'], 11: ['', '', '', 'r6'],
  };
  // show: which rows have ACTION filled (true, or an explicit partial row); marks: { 'row,col': cls } with 1-based columns.
  const remidTable = (show, marks = {}) => lr(remidCols, Array.from({ length: 12 }, (_, r) => {
    const shown = show(r);
    const action = Array.isArray(shown) ? shown : shown ? remidAction[r] : ['', '', '', ''];
    return [String(r), ...action, ...(remidGoto[r] || ['', '', '', ''])];
  }), 4, marks);

  window.courseLesson = {
    title: "Bottom-up parsing (SLR, CLR, LALR)",
    intro: "Glue tokens upward into the start symbol with shift and reduce moves, then build the table that decides each move. Fill SLR, CLR and LALR tables the way both mid-sem papers asked, justify the verdict, and finish with Yacc, PLY and the build commands.",
    sources: [
      {
        name: "TOC & Compiler Design Syllabus 2026(1).md",
        detail: "Lines 68–85 list the 17 bottom-up topics: actions, stack and input, LR(0) items, closure, GOTO, the canonical LR(0) automaton, SLR(1) table and trace, LR(1) lookaheads, CLR(1), LALR(1) merging, shift-reduce and reduce-reduce conflicts, Yacc precedence and file structure, PLY and the build workflow.",
      },
      {
        name: "Lecture 13 - Lecture19.pdf",
        detail: "pp. 2–6 LR model, configurations and driver; p. 8 items of A → XYZ; p. 9 augmented grammar; pp. 10–12 closure, GOTO and the canonical collection; p. 13 SLR rules; pp. 15–17 S → (S)S | ε table and trace of ( ) (the film's through-line); pp. 18–20 expression grammar automaton, table and trace of id*id+id; pp. 21–22 conflicts and S → L=R; pp. 23–29 LR(1) items, closure and CLR rules; pp. 30–33 S → CC canonical collection and table; pp. 34–39 LALR merging and the reduce-reduce example; pp. 40–42 error detection; pp. 43–47 ambiguous grammar with precedence.",
      },
      {
        name: "Lecture 11 - Lec16.pptx.pdf",
        detail: "pp. 9–18 introduce bottom-up parsing, handles and handle pruning.",
      },
      {
        name: "Lecture 14 - Lecture 21.pdf",
        detail: "pp. 20–23 the Yacc/Bison file, the calculator, %left/%right precedence, 2^3^2 = 512, and the 30 shift/reduce conflicts reported without the precedence lines.",
      },
      {
        name: "Lecture 15 - Lec22_Lex_and_Yacc.pptx.pdf",
        detail: "pp. 5 and 16 the build commands; p. 12 Yacc's conflict defaults (shift for shift-reduce, earlier rule for reduce-reduce); p. 13 file sections; p. 17 y.tab.h token numbers and yylval.",
      },
      {
        name: "sources/labs/lecture-15/expr1.y and expr1.l",
        detail: "The Lab 2 calculator: layered expr/term/factor grammar, $$ = $1 + $3 actions, error '\\n' { yyerrok; }, and the flex → bison -dy → gcc build.",
      },
      {
        name: "CD MidSem 2026 Written Set B_2023.pdf · Re-Mid Q1",
        detail: "pp. 1–3 give the if-else grammar (7 numbered rules), FOLLOW sets, the LR(0) automaton I0–I11 and a table with GOTO pre-filled. Fill the SLR(1) ACTION part and justify (10 marks). Walkthrough steps 28–34.",
      },
      {
        name: "CD MidSem 2026 Written Set A.docx.pdf · Q1 and Q2",
        detail: "Q1 (pp. 1–3): canonical LR(1) table from a given LR(1) automaton, States 0–13, with ε-rule A → ε, then justify (10 marks). Steps 40–41. Q2 (5 marks) asks for a Yacc rule, the yyparse() call and the gcc build command. Steps 53–54.",
      },
      {
        name: "New examples",
        detail: "The PLY code (step 52), the exam-card wordings marked “predicted”, the check grammars and the practice paper grammar S → A b S | c, A → a A | ε are new examples, verified with the project's grammar engine. Lecture 07's index lists PLY, but the supplied slides contain no PLY code.",
      },
    ],
    chapters: [
      // Start times come from the film's rendered timeline (render-output/bottomup/timeline.json). Do not change them.
      { title: "What bottom-up parsing needs", time: 0, step: 1 },
      { title: "Shift and reduce: glue tokens into S", time: 35.9, step: 2 },
      { title: "Four actions in one table: s, r, acc, blank", time: 114.933, step: 6 },
      { title: "Items: a rule with a dot", time: 159.9, step: 8 },
      { title: "Closure and GOTO build the states", time: 216.3, step: 10 },
      { title: "The canonical LR(0) collection", time: 291.567, step: 14 },
      { title: "Fill the SLR(1) table", time: 322.133, step: 17 },
      { title: "Trace ( ) with the table", time: 403.933, step: 22 },
      { title: "Exam pattern: Re-Mid B, fill ACTION from the automaton", time: 476.3, step: 28 },
      { title: "LR(1) items carry a lookahead", time: 548.267, step: 35 },
      { title: "CLR(1): reduce only on the item's lookahead", time: 625.333, step: 39 },
      { title: "LALR(1): merge states with the same core", time: 707.0, step: 42 },
      { title: "Conflicts: cause, detection, resolution", time: 776.233, step: 46 },
      { title: "Yacc, PLY and the build", time: 851.9, step: 50 },
      { title: "Exam recipe: fill any LR table", time: 917.9, step: 55 },
    ],
    steps: [
      // ===== 1 · What bottom-up parsing needs =====
      // 1
      {
        title: "What this block needs from earlier blocks",
        keep: '',
        board: board(side(lines('(1) S → C C', '(2) C → c C', '<span class="is-evidence">(3) C → d</span>'),
          '<p><strong>Terminals</strong> (tokens): ' + code('c  d  $') + '<br><strong>Non-terminals</strong> (names): ' + code('S  C') +
          '<br><strong>Stack</strong>: top on the right<br>' + F('<strong>FOLLOW(C) = { c, d, $ }</strong>') + '</p>') +
          callout('exam', 'Exam tip', '<p>Every LR question prints the productions already numbered. Copy those numbers: they are the N in rN.</p>')),
        caption: "Rules are numbered because a cell will say " + E("reduce by rule 3") + ". We also reuse the stack, top on the right, and " + F("FOLLOW(C)") + ", the tokens that can come right after C.",
        more: "A <strong>grammar</strong> is a list of rules. Little letters are <strong>terminals</strong> (real tokens from the lexer); capitals are <strong>non-terminals</strong> (names for groups). FOLLOW(A) is the set of tokens that can come right after A, with <code>$</code> for end of input.",
      },
      // ===== 2 · Shift and reduce =====
      // 2
      {
        title: "Bottom-up means gluing upward",
        board: board(tiles('c d d', {}, 'is-evidence') + '<p>↑ glue <code>d</code> into <code>C</code>, <code>c C</code> into <code>C</code>, <code>C C</code> into <code>S</code> ↑</p>' + tiles('S', { 0: 'is-focus' })),
        caption: "Bottom-up parsing starts from the " + E("tokens c d d") + ", the leaves of the tree. It keeps gluing groups into bigger names until only " + F("S") + " is left.",
        more: "Top-down parsing started at <code>S</code> and guessed which rule to expand. Bottom-up does the opposite. Think of building a Lego model backwards: pick up bricks, and snap them together as soon as they match a part in the manual.",
      },
      // 3
      {
        title: "Shift and reduce by hand on c d d",
        board: board(table(['Stack (top right)', 'Unread input', 'Move'], [
          [code(''), code('c d d $'), ['shift c', 'is-done']],
          [code('c'), code('d d $'), ['shift d', 'is-done']],
          [code('c d'), code('d $'), ['reduce by (3) C → d', 'is-done']],
          [[code('c C'), 'is-evidence'], code('d $'), ['reduce by (2) C → c C', 'hide']],
        ])),
        caption: "A shift pushes the next token; a reduce replaces a complete right side on top by its left side. Look at the " + E("stack top c C") + " and choose the " + F("next move") + ".",
        predict: {
          prompt: "Stack <code>c C</code>, next token <code>d</code>. What is the next move?",
          options: ["Shift d", "Reduce c C to C by rule (2)", "Accept"],
          correct: 1,
          explain: "<code>c C</code> on top is exactly the right side of (2) C → c C, so reduce it to one <code>C</code> before shifting the last <code>d</code>.",
          wrong: { 0: "Look at the top of the stack first: <code>c C</code> is already a complete right side. Shifting now would leave it unglued.", 2: "Accept needs only <code>S</code> on the stack and <code>$</code> as the input. A <code>d</code> is still unread." },
        },
        more: "After <code>shift c</code> and <code>shift d</code>, the top <code>d</code> was the whole right side of <code>C → d</code>, so we reduced it.",
      },
      // 4
      {
        title: "Finish the hand parse: handles and the name LR",
        board: board(table(['Stack (top right)', 'Unread input', 'Move'], [
          [code('c C'), code('d $'), ['reduce by (2) C → c C', 'is-evidence']],
          [code('C'), code('d $'), ['shift d', 'is-done']],
          [code('C d'), code('$'), ['reduce by (3) C → d', 'is-done']],
          [code('C C'), code('$'), ['reduce by (1) S → C C', 'is-done']],
          [code('S'), code('$'), ['accept', 'is-focus']],
        ]) + '<p><code>c d d ⇐ c C d ⇐ C d ⇐ C C ⇐ S</code></p>'),
        caption: "Each reduce glues one " + E("handle") + ", the right side matched on top of the stack. Only S with input $ remains, so the parser " + F("accepts") + ".",
        more: "Handles and handle pruning: Lecture 11 pp. 9–18. Read the forms from right to left: <code>S ⇒ C C ⇒ C d ⇒ c C d ⇒ c d d</code> always expands the rightmost name. <strong>LR</strong> = scan <strong>L</strong>eft to right, build a <strong>R</strong>ightmost derivation in reverse.",
      },
      // 5
      {
        title: "Exam card: a shift-reduce parse",
        board: board(examCard({
          question: "Exam-shaped (new example, Lecture 11 style): “Show the shift-reduce parse of <code>c d d</code> for S → C C, C → c C | d.”",
          recipe: ["Draw Stack | Input | Move; stack top on the right, input ends with <code>$</code>.",
            "Shift while the top is not a complete right side.",
            "When the top is a whole right side (the handle), reduce: pop it, push the left side.",
            "Write each row as it was before its move.",
            "Accept only when the stack is <code>S</code> and the input is <code>$</code>."],
          layout: "Three columns, Stack | Input | Move, one row per move, ending with accept.",
          traps: ["Moving the input on a reduce: only a shift reads a token.", "Accepting while tokens are still unread.", "Writing the stack top on the left; she writes it on the right."],
        })),
        caption: "The exam form is a " + E("Stack | Input | Move") + " table. Write " + F("one row per move") + ", ending with accept when only S and $ remain.",
      },
      // ===== 3 · Four actions =====
      // 6
      {
        title: "Four actions in one table",
        board: board(table(['Cell says', 'Meaning', 'What the parser does'], [
          [[code('s2'), 'is-evidence'], 'shift, then state 2', 'push the token and state 2; move to the next token'],
          [code('r3'), ['reduce by production (3)', 'hide'], 'pop the right side, push GOTO[exposed state, left side]; input stays'],
          [code('acc'), 'accept', 'only in the state with S′ → S•, under $'],
          ['(blank)', 'error', 'no legal move: syntax error'],
        ])),
        caption: "The parser reads the cell for the top state and next token, and " + E("s2") + " means shift and go to state 2. Work out what " + F("r3") + " means before the reveal.",
        predict: {
          prompt: "A cell says <code>r5</code>. What does the parser do?",
          options: ["Shift and go to state 5", "Reduce by production (5)", "Reduce, then go to state 5"],
          correct: 1,
          explain: "The number after <code>r</code> is a production number; the new state comes from the GOTO table after the pop.",
          wrong: { 0: "That would be written <code>s5</code>. The letter tells you the kind of action.", 2: "After a reduce the new state is GOTO[exposed state, left side], not the number after r." },
        },
        more: "Yaad rakho: <code>s</code> + <strong>state</strong> number, <code>r</code> + <strong>rule</strong> number. Mixing them up loses the whole table.",
      },
      // 7
      {
        title: "Stack and input: the two written layouts",
        board: board(table(['Layout', 'Stack', 'Symbols', 'Input'], [
          ['1 · interleaved (L13 p. 17)', [code('0 ( 2 S 3'), 'is-focus'], '—', code(') $')],
          ['2 · separate (L13 p. 20)', code('0 2 3'), code('( S'), code(') $')],
        ]) + '<p class="is-evidence">Reduce by <code>A → β</code>: pop <strong>|β|</strong> states (layout 2) or <strong>2·|β|</strong> entries (layout 1). <code>A → ε</code> pops nothing.</p>' +
          callout('exam', 'Exam tip', '<p>Pick one layout and keep it for the whole trace. In a table, <code>s</code> takes a state number and <code>r</code> a production number.</p>')),
        caption: "A configuration is the " + E("stack and unread input") + ", stack top on the right, input ending in $. Layout 1 puts a " + F("state after every symbol") + ", so a reduce pops two entries per symbol.",
        more: "Configurations: Lecture 13 p. 5. The lecture writes the stack both ways: interleaved on p. 17 and with a separate symbols column on p. 20.",
      },
      // ===== 4 · Items =====
      // 8
      {
        title: "The through-line grammar: S → ( S ) S | ε",
        keep: parenKeep,
        board: board(lines('(1) S → ( S ) S', '<span class="is-evidence">(2) S → ε</span>', '<span class="is-focus">augmented: S′ → S</span>') +
          tiles('( ( ) ) ( )') + '<p>balanced brackets · the empty string is allowed</p>'),
        caption: "Rule (1) wraps an S in brackets and lets another S follow; " + E("rule (2)") + " lets S be empty. We " + F("augment") + " with S′ → S, and reaching S′ → S• on $ will mean accept.",
        more: "This is the instructor's SLR example (Lecture 13 pp. 15–17). Augmenting (p. 9) gives the parser one clear finishing item.",
      },
      // 9
      {
        title: "Items: a rule with a dot",
        board: board(lines('S → •(S)S', 'S → (•S)S', 'S → (S•)S', 'S → (S)•S') +
          '<p>' + F(code('S → (S)S•')) + ' complete</p><p>' + E(code('S → •')) + ' is the only item of <code>S → ε</code>, and it is already complete</p>' +
          callout('exam', 'Exam tip', '<p>“Write the LR(0) items of a rule”: put the dot in every gap, including the very end. An ε rule gives the single item <code>A → •</code>.</p>')),
        caption: "Left of the dot is " + E("already seen") + "; right of the dot is still hoped for. An item with the " + F("dot at the end") + " is complete, ready to reduce.",
        predict: {
          prompt: "How many LR(0) items does <code>A → X Y Z</code> have? Type a number.",
          answer: ['4', 'four'],
          explain: "Three symbols leave four places for the dot: before X, before Y, before Z and at the end.",
          hint: "Count dot positions, not symbols.",
          wrong: { '3': "Count the positions, not the symbols: the dot can also sit at the very end.", '5': "Count again: •XYZ, X•YZ, XY•Z, XYZ•." },
        },
        more: "A rule with n symbols has n + 1 items (Lecture 13 p. 8). Because <code>ε</code> has no symbols, <code>S → ε</code> gives one item, <code>S → •</code>, complete from the start.",
      },
      // ===== 5 · Closure and GOTO =====
      // 10
      {
        title: "Closure builds state I0",
        board: board(state('I0 = closure({S′ → •S})', ['~S′ → •S', '!S → •(S)S', '+S → •']) +
          '<p>dot before <code>S</code> → add every <code>S</code> rule with the dot at the far left</p>'),
        caption: "In " + E("S′ → •S") + " the dot sits before S, so we are also at the start of every S rule. Closure adds " + F("S → •(S)S") + " and S → •, giving state I0.",
        more: "This step is <strong>closure</strong> (Lecture 13 p. 11). Think of planning to make tea: that also means you are at the start of “boil water”.",
      },
      // 11
      {
        title: "Closure in general: repeat until nothing new",
        board: board('<p><code>closure(I)</code>: for each <code>A → α•Bβ</code>, add <code>B → •γ</code> for every B-rule; repeat</p>' +
          state('Expression grammar I0 (L13 p. 19)', ['E′ → •E', 'E → •E + T', '~E → •T', '!T → •T * F', '+T → •F', 'F → •( E )', 'F → •id'])),
        caption: "A new item like " + E("E → •T") + " has the dot before another non-terminal, so that non-terminal's rules join too, such as " + F("T → •T * F") + ". Stop when one full pass adds nothing.",
        more: "In the lecture's expression grammar, <code>E</code> brings in <code>T</code>, and <code>T</code> brings in <code>F</code>. Items whose dot is not at the far left (plus <code>S′ → •S</code>) are <strong>kernel</strong> items; the added ones are <strong>closure</strong> items.",
      },
      // 12
      {
        title: "GOTO: move the dot, then take closure",
        board: board(side(state('I0', ['S′ → •S', '~S → •(S)S', 'S → •']),
          '<p>— ( →</p>',
          state('I2 = GOTO(I0, ( )', ['!S → (•S)S', '+S → •(S)S', '+S → •']))),
        caption: "From I0, only " + E("S → •(S)S") + " has the dot before (. Moving the dot past it gives " + F("S → (•S)S") + ", and closure adds both S rules: that set is I2.",
        predict: {
          prompt: "GOTO(I0, <code>)</code>) is…",
          options: ["Empty: no item in I0 has the dot before )", "I3", "I2 again"],
          correct: 0,
          explain: "No item in I0 has <code>•)</code>, so there is no arrow on <code>)</code> from I0, and that cell stays blank unless a reduce fills it.",
          wrong: { 1: "I3 is GOTO(I2, S). Look in I0 for an item with the dot right before ).", 2: "I2 is GOTO(I0, ( ). GOTO needs an item with the dot before the symbol you read." },
        },
        more: "<strong>GOTO(I, X)</strong> answers: where do we go after reading X? Take every item in I with the dot just before X, move the dot past X, then take the closure (Lecture 13 p. 12).",
      },
      // 13
      {
        title: "Same set means an arrow back",
        board: board(side(state('I2', ['S → (•S)S', '~S → •(S)S', 'S → •']), '<p>— ( →</p>',
          state('GOTO(I2, ( )', ['S → (•S)S', 'S → •(S)S', 'S → •']) + '<p>' + F('<strong>= I2 → loop</strong>') + '</p>') +
          callout('exam', 'Exam tip', '<p>“Compute closure(I) and GOTO(I, X)”: move the dot over X in every item that has it, then close. Compare the whole set before you number a new state.</p>')),
        caption: "GOTO(I2, ( ) moves " + E("S → •(S)S") + " to S → (•S)S, and closure adds the same two items. The set equals I2, so draw an " + F("arrow back to I2") + " instead of a new state.",
        more: "Always compare the <strong>whole</strong> item set. In Re-Mid B, GOTO(I9, i) is exactly I4, which is why I9 shifts <code>i</code> to state 4.",
      },
      // ===== 6 · Canonical collection =====
      // 14
      {
        title: "The canonical LR(0) collection",
        board: board(parenCollection({ I4: { items: ['S → (S)•S', 'S → •(S)S', 'S → •'].map((i, k) => k === 0 ? '~' + i : i), arrows: '( → I2 · S → ' + H('I5') } })),
        caption: "Repeat GOTO for " + E("every state and every symbol after a dot") + " until no new set appears. Six states result, and one arrow, " + F("GOTO(I4, S)") + ", is hidden for you to fill.",
        predict: {
          prompt: "In I4 the dot is before S in <code>S → (S)•S</code>. Type the state that GOTO(I4, S) reaches.",
          answer: ['I5', '5'],
          explain: "Moving the dot past S gives {S → (S)S•}, which is I5.",
          hint: "Move the dot past S, then find the box with that item.",
          wrong: { 'I4': "Moving the dot changes the item to S → (S)S•, so the set is not I4.", 'I1': "I1 holds S′ → S•, the augmented item; here the item is S → (S)S•.", 'I3': "I3 is S → (S•)S, reached from I2 on S." },
        },
        more: "Number new states in the order you find them. These six states are the <strong>canonical LR(0) collection</strong> for <code>S → (S)S | ε</code> (Lecture 13 pp. 10–12). Arrows on terminals will become shifts; arrows on non-terminals become GOTO entries.",
      },
      // 15
      {
        title: "FOLLOW(S) for the SLR reduces",
        board: board('<p><code>S′ → S</code> ⇒ <code>$ ∈ FOLLOW(S)</code></p><p class="is-evidence"><code>S → ( S ) S</code>: the first <code>S</code> is followed by <code>)</code></p>' +
          '<p>the last <code>S</code> is at the end ⇒ it only copies FOLLOW(S)</p><p><code>FOLLOW(S) = </code>' + H(code('{ ), $ }')) + '</p>'),
        caption: "SLR places each reduce under " + E("FOLLOW of the rule's left side") + ". Use the start rule and the symbol after the first S in ( S ) S to write " + F("FOLLOW(S)") + ".",
        predict: {
          prompt: "Type FOLLOW(S) as a set, for example <code>{ x, y }</code>.",
          answer: ['{ ), $ }'],
          explain: "<code>$</code> comes from the start rule, and <code>)</code> comes right after the first S in <code>( S ) S</code>.",
          wrong: { '{ (, ), $ }': "<code>(</code> starts an S; it never appears right after an S in any rule.", '{ $ }': "Look inside rule (1): <code>)</code> comes right after the first S.", '{ ) }': "The start rule S′ → S always puts <code>$</code> in FOLLOW(S)." },
        },
      },
      // 16
      {
        title: "Exam card: build the LR(0) collection",
        board: board(examCard({
          question: "Predicted end-sem form (from lecture emphasis, not yet asked): “Construct the canonical collection of LR(0) items for S → CC, C → cC | d.”",
          recipe: ["Number the productions and add S′ → S.", "I0 = closure({S′ → •S}).",
            "For each state and each symbol X after a dot: move the dot over X, then close.",
            "A new set gets the next number; a repeated set gets an arrow back.",
            "Stop when no new set appears.", "Draw the boxes with labelled arrows."],
          layout: "Boxes I0, I1, … with one item per line, and arrows labelled by the symbol read.",
          traps: ["Forgetting the closure after moving the dot.", "Making a duplicate state instead of a loop, as for GOTO(I2, ( ) = I2.", "Dropping the ε item A → • from a closure."],
        })),
        caption: "Both mid-sems printed the automaton, but the end-sem may ask you to " + E("build it") + ". Follow the recipe and draw " + F("numbered boxes with labelled arrows") + ".",
      },
      // ===== 7 · SLR table =====
      // 17
      {
        title: "SLR rules and the empty table",
        board: board(lr(parenCols, parenFull.map((row) => [row[0], '', '', '', '']), 3) +
          '<p><span class="is-evidence">ACTION columns: terminals and <code>$</code></span> · GOTO columns: non-terminals</p>' +
          '<p class="is-focus">Pass 1 shifts · Pass 2 accept · Pass 3 reduces on FOLLOW · Pass 4 GOTO · rest blank</p>'),
        caption: "Columns split into " + E("ACTION (terminals and $)") + " and GOTO (non-terminals). Fill the rows in " + F("four passes") + ": shifts, accept, reduces on FOLLOW, then GOTO numbers, leaving blanks as errors.",
        more: "The SLR construction rules are on Lecture 13 p. 13. One row per state.",
      },
      // 18
      {
        title: "Pass 1: shifts come from terminal arrows",
        board: board(side(parenCollection({
          I0: { arrows: E('( → I2') + ' · S → I1' }, I2: { arrows: E('( → I2') + ' · S → I3' },
          I3: { arrows: E(') → I4') }, I4: { arrows: E('( → I2') + ' · S → I5' },
        }), lr(parenCols, [['0', 's2', '', '', ''], ['1', '', '', '', ''], ['2', 's2', '', '', ''], ['3', '', 's4', '', ''], ['4', 's2', '', '', ''], ['5', '', '', '', '']], 3,
          { '0,1': 'is-new', '2,1': 'is-new', '4,1': 'is-new', '3,2': 'hide' }))),
        caption: "Each " + E("terminal arrow") + " i → j writes sj in row i under that terminal. The ( arrows give s2 three times, so fill " + F("ACTION[3, )]") + " from the ) arrow.",
        predict: {
          prompt: "The arrow on <code>)</code> goes from I3 to I4. Type ACTION[3, )].",
          answer: 's4',
          explain: "A terminal arrow from state 3 to state 4 writes s4 in row 3.",
          wrong: { '4': "A bare number belongs in a GOTO column; <code>)</code> is a terminal, so write s4.", 'r4': "r takes a production number; an arrow always means shift.", 's3': "The number is the target state, I4, not the row you are in." },
        },
        more: "Go arrow by arrow, and include the loops: I2 –(→ I2 is a loop and still writes s2.",
      },
      // 19
      {
        title: "Passes 2 and 3: accept, then reduces on FOLLOW",
        board: board(lr(parenCols, [['0', 's2', 'r2', 'r2', ''], ['1', '', '', 'acc', ''], ['2', 's2', 'r2', 'r2', ''],
          ['3', '', 's4', '', ''], ['4', 's2', 'r2', 'r2', ''], ['5', '', 'r1', 'r1', '']], 3,
          { '0,2': 'is-new', '0,3': 'is-new', '1,3': 'is-new', '2,2': 'is-new', '2,3': 'is-new', '4,2': 'is-new', '4,3': 'is-new', '5,2': 'is-new', '5,3': 'is-new', '5,1': 'hide' }) +
          '<p>' + E(code('FOLLOW(S) = { ), $ }')) + '</p>'),
        caption: "Complete items reduce under " + E("FOLLOW(S) = { ), $ }") + ": r2 in rows 0, 2 and 4, r1 in row 5, and acc at [1, $]. Decide what goes in " + F("ACTION[5, (]") + ".",
        predict: {
          prompt: "Row 5 holds only <code>S → (S)S•</code>. What goes in ACTION[5, <code>(</code>]?",
          options: ["Nothing: blank = error", "r1", "s2"],
          correct: 0,
          explain: "<code>(</code> is not in FOLLOW(S) = { ), $ }, and I5 has no arrow on <code>(</code>, so the cell stays blank.",
          wrong: { 1: "Reducing under every terminal is the LR(0) rule. SLR uses only FOLLOW(S) = { ), $ }.", 2: "A shift needs an arrow on ( leaving I5. I5 has no outgoing arrows." },
        },
        more: "I1 holds <code>S′ → S•</code>: acc under <code>$</code>. States 0, 2 and 4 hold the complete item <code>S → •</code>, rule (2). I5 holds <code>S → (S)S•</code>, rule (1).",
      },
      // 20
      {
        title: "GOTO columns and the SLR(1) verdict",
        board: board(parenTable({ '0,4': 'is-evidence', '2,4': 'is-evidence', '4,4': 'is-evidence' }) +
          '<p class="is-focus"><strong>No cell has two entries → SLR(1)</strong></p>'),
        caption: "Non-terminal arrows become " + E("plain numbers in GOTO") + ": 1, 3 and 5 under S. No cell has two entries, so the grammar is " + F("SLR(1)") + ".",
        more: "I0 –S→ I1, I2 –S→ I3, I4 –S→ I5. Never write <code>s</code> in a GOTO cell. This is the lecture's table; the slide prints <code>S2</code> and <code>Acc</code>.",
      },
      // 21
      {
        title: "Exam card: the SLR(1) table",
        board: board(examCard({
          question: "Lecture 13 form (pp. 15–16): “Construct the SLR parsing table for S → ( S ) S | ε.”",
          recipe: ["Write the numbered productions and FOLLOW of every non-terminal.",
            "Pass 1: terminal arrow i → j ⇒ sj in row i.",
            "Pass 2: acc in the S′ → S• row, under $ only.",
            "Pass 3: each complete item A → α• (and A → •) ⇒ rN under FOLLOW(A).",
            "Pass 4: non-terminal arrow i → j ⇒ plain j in GOTO.",
            "Scan for a two-entry cell and write the verdict."],
          layout: "STATE | ACTION (terminals, $) ‖ GOTO (non-terminals), then the one-line justification.",
          traps: ["Reducing under every terminal: that is LR(0), not SLR.", "Putting acc in any row other than the S′ → S• state.", "Writing s in a GOTO cell."],
        })),
        caption: "The SLR question always ends with " + E("fill, then justify") + ". Run the four passes and finish with the " + F("one-line verdict") + ".",
      },
      // ===== 8 · Trace ( ) =====
      // 22
      {
        title: "Trace ( ): shift the first bracket",
        board: board(side(traceUpTo(1), parenTable({ '0,1': 'is-evidence' }))),
        caption: E("ACTION[0, (] = s2") + ", read from the top state 0 and the next token (. Push ( and 2, then " + F("move past the bracket") + ".",
        more: "Start the stack with state <code>0</code> and write <code>$</code> after the input. Every move is one lookup: ACTION[top state, next token].",
      },
      // 23
      {
        title: "Trace: reduce by S → ε",
        board: board(side(traceUpTo(2, { action: 'is-done', next: true }), parenTable({ '2,2': 'is-evidence' }))),
        caption: E("ACTION[2, )] = r2") + " reduces by S → ε, whose empty right side pops nothing. Push S and GOTO[exposed state, S] to get the " + F("new stack") + "; the input stays.",
        predict: {
          prompt: "The reduce by S → ε popped nothing. Type the stack after it, top on the right.",
          answer: '0 ( 2 S 3',
          explain: "State 2 is still exposed and GOTO[2, S] = 3, so push S 3: <code>0 ( 2 S 3</code>.",
          hint: "Look up GOTO with the state now on top and the left side S.",
          wrong: { '0 S 1': "State 0 is not exposed: nothing was popped, so 2 is still on top.", '0 ( 2 ) 4': "That would be a shift. A reduce first pushes the left side S and its GOTO state.", '0 ( 2 S 1': "Use GOTO with the exposed state 2: GOTO[2, S] = 3, not GOTO[0, S]." },
        },
        more: "The input never moves on a reduce. Only a shift consumes a token.",
      },
      // 24
      {
        title: "Trace: shift ) and reduce ε again",
        board: board(side(traceUpTo(4), parenTable({ '3,2': 'is-evidence', '4,3': 'is-evidence' }))),
        caption: E("ACTION[3, )] = s4") + " shifts the bracket, then ACTION[4, $] = r2. The " + F("second ε reduce") + " pops nothing, and GOTO[4, S] = 5 pushes S 5.",
      },
      // 25
      {
        title: "Trace: reduce S → ( S ) S pops four symbols",
        board: board(side(traceUpTo(5, { action: 'is-evidence', next: true }), parenTable({ '5,3': 'is-evidence' }))),
        caption: E("ACTION[5, $] = r1") + " reduces by S → ( S ) S, whose right side has 4 symbols. Pop 4 states, then push S and GOTO[exposed state, S] to get the " + F("new stack") + ".",
        predict: {
          prompt: "Stack <code>0 ( 2 S 3 ) 4 S 5</code>, reduce by (1). What is the stack afterwards?",
          options: ["0 S 1", "0 ( 2 S 3", "0 S 5"],
          correct: 0,
          explain: "Pop the 4 symbols with their states back to <code>0</code>, then push <code>S</code> and GOTO[0, S] = 1.",
          wrong: { 1: "That pops only 2 symbols. The right side ( S ) S has 4.", 2: "After the pop the new state comes from GOTO[0, S], not from the old top 5." },
        },
        more: "In layout 1 (interleaved) four symbols means eight entries. State 0 is exposed, and GOTO[0, S] = 1.",
      },
      // 26
      {
        title: "Accept, and the written trace",
        board: board(traceUpTo(6) + '<p>' + E(code('ACTION[1, $] = acc')) + '</p>'),
        caption: E("ACTION[1, $]") + " holds acc, so the parser " + F("accepts") + " and the brackets are balanced. This is the lecture's trace, row for row.",
        more: "Lecture 13 p. 17. Write each row as it was <strong>before</strong> its action. Shift: push and advance. Reduce: pop |β|, push GOTO, input unchanged. Blank cell: write “error” and stop.",
      },
      // 27
      {
        title: "Exam card: an LR parse trace",
        board: board(examCard({
          question: "Lecture 13 form (p. 17): “Using the parsing table, show the moves of the LR parser on input ( ).”",
          recipe: ["Start the stack with 0 and append $ to the input.",
            "Look up ACTION[top state, next token].",
            "sN: push the token and N, then advance the input.",
            "rN by A → β: pop |β| states, push A and GOTO[exposed state, A]; the input stays.",
            "acc: stop and accept. Blank: write error and stop."],
          layout: "Stack (top right) | Input | Action, one row per move, each row as it was before its action.",
          traps: ["Popping the wrong count: ε pops 0, and layout 1 pops 2·|β| entries.", "Using the old top for GOTO instead of the exposed state.", "Advancing the input on a reduce."],
        })),
        caption: "A trace question gives the table and one string, and each row is " + E("one lookup") + ". The answer is the " + F("three-column table") + " ending in accept or error.",
      },
      // ===== 9 · Re-Mid B =====
      // 28
      {
        title: "Mid-sem pattern: what Re-Mid B gives you",
        keep: remidKeep,
        board: board(side(state('I0', ['S′→•S', 'S→•M', 'S→•O', 'M→•iMeM', 'M→•u', 'O→•iT'], 'S→1 M→2 O→3 i→4 u→5'),
          state('I4', ['M→i•MeM', 'O→i•T', 'M→•iMeM', 'M→•u', 'T→•MeO', 'T→•S', 'S→•M', 'S→•O', 'O→•iT'], 'i→4 u→5 M→6 T→7 S→8 O→3'),
          state('I6', ['M→iM•eM', 'T→M•eO', 'S→M•'], 'e→9'),
          state('I9', ['M→iMe•M', 'T→Me•O', 'M→•iMeM', 'M→•u', 'O→•iT'], 'M→10 O→11 i→4 u→5')) +
          '<p><small>I1 S′→S• · I2 S→M• · I3 S→O• · I5 M→u• · I7 O→iT• · I8 T→S• · I10 M→iMeM• · I11 T→MeO•</small></p>' +
          '<p>Given: grammar, FOLLOW sets, automaton I0–I11, ' + E('GOTO columns') + ' · ' + F('You fill: ACTION + justify') + '</p>'),
        caption: "Re-Mid Set B Q1 (10 marks) printed the grammar, FOLLOW sets, automaton and " + E("GOTO columns") + ". You fill only " + F("ACTION and the justification") + ", the pattern both mid-sems used.",
        more: "The grammar is the dangling-else rewrite: i = if, e = else, u = any other statement.",
      },
      // 29
      {
        title: "Re-Mid B pass 1: shifts, including loops",
        board: board(remidTable((r) => [0, 4, 9].includes(r),
          { '0,1': 'is-new', '0,3': 'is-new', '4,1': 'is-new', '4,3': 'is-new', '9,1': 'is-new', '9,3': 'is-new', '6,2': 'hide' }) +
          '<p>' + E('I6: e → I9') + '</p>'),
        caption: "I0, I4 and I9 each have " + E("arrows i → I4 and u → I5") + ", so rows 0, 4 and 9 get s4 and s5. Fill " + F("ACTION[6, e]") + " from the arrow e → I9.",
        predict: {
          prompt: "I6 has the arrow <code>e → I9</code>. Type ACTION[6, e].",
          answer: 's9',
          explain: "A terminal arrow to state 9 is a shift, s9; a bare 9 belongs only in GOTO columns.",
          wrong: { '9': "Plain numbers are for GOTO (non-terminal) columns, and <code>e</code> is a terminal.", 'r9': "r takes a production number, and there is no rule 9. An arrow always means shift.", 's6': "The number is the target state I9, not the row." },
        },
        more: "List every terminal arrow before filling. I4 –i→ I4 is a loop and I9 –i→ I4 is a long arrow back: both are easy to miss.",
      },
      // 30
      {
        title: "Re-Mid B: reduces come from FOLLOW",
        board: board(remidTable((r) => (r === 6 ? ['', 's9', '', ''] : true),
          { '1,4': 'is-new', '2,4': 'is-new', '3,4': 'is-new', '7,4': 'is-new', '8,4': 'is-new', '10,2': 'is-new', '10,4': 'is-new', '11,4': 'is-new',
            '5,2': 'hide', '5,4': 'is-hidden' }) +
          '<p>' + E(code('FOLLOW(M) = {e, $}')) + '</p>'),
        caption: "Each complete item writes r + its rule number under " + E("FOLLOW of its left side") + ", and I1 alone gets acc. Fill " + F("row 5") + ", where M → u• is rule (4).",
        predict: {
          prompt: "I5 is <code>M → u•</code>, rule (4). Type the set of columns that get <code>r4</code>.",
          answer: ['{e, $}', 'e, $', 'e $', '$ e', 'e and $', '$ and e'],
          explain: "FOLLOW(M) = {e, $}: a matched statement can be followed by else or by the end.",
          hint: "The left side is M. Which FOLLOW set is that?",
          wrong: { '{$}': "That is FOLLOW(S). The left side here is M, and FOLLOW(M) = {e, $}.", '$': "That is FOLLOW(S). The left side here is M, and FOLLOW(M) = {e, $}.", '{i, e, u, $}': "All terminals is the LR(0) rule. SLR uses FOLLOW(M) only." },
        },
        more: "I2 <code>S → M•</code> gives r1 and I3 <code>S → O•</code> gives r2, under $ (not acc!). I7 r5, I8 r7 and I11 r6 go under $. I10 <code>M → iMeM•</code> has left side M, so r3 goes under FOLLOW(M) = {e, $}.",
      },
      // 31
      {
        title: "Re-Mid B state I6: shift and reduce in one row",
        board: board(side(state('I6', ['M → i M•e M', 'T → M•e O', 'S → M•'], 'e → I9'),
          lr(remidCols.slice(0, 4), [['6', '', 's9', '', 'r1']], 99, { '6,2': 'is-new', '6,4': 'is-focus' }) +
          '<p>' + E(code('FOLLOW(S) = {$}')) + '</p>')),
        caption: "Two items have the dot before e, giving s9; S → M• is rule (1) and reduces under " + E("FOLLOW(S) = {$}") + ". Decide why " + F("r1") + " beside s9 is not a conflict.",
        predict: {
          prompt: "Why is there no shift-reduce conflict in row 6?",
          options: ["e ∉ FOLLOW(S), so r1 never lands under e", "Shifts always win over reduces", "I6 has only one complete item"],
          correct: 0,
          explain: "The shift is under e and the reduce only under FOLLOW(S) = {$}; a conflict needs both in the same cell.",
          wrong: { 1: "That is Yacc's default for a real conflict. Here there is no conflict to resolve.", 2: "One complete item can still clash with a shift. What matters is which columns it uses." },
        },
        more: "This is the state the marks hinge on: the one row with both a shift and a reduce.",
      },
      // 32
      {
        title: "Re-Mid B: full table and the justification",
        board: board(remidTable(() => true, { '6,2': 'is-evidence', '6,4': 'is-evidence' }) +
          '<p class="is-focus"><strong>Justify:</strong> every ACTION cell has at most one entry. I6 shifts on e but reduces S → M only on FOLLOW(S) = {$}. No S/R or R/R conflict, so the grammar is SLR(1).</p>'),
        caption: "Row 6 holds " + E("s9 under e and r1 under $") + ", never both in one cell. Copy the table and add the " + F("one-sentence justification") + " naming state I6.",
        more: "Why it works: the grammar was rewritten so that a complete statement S is never followed by <code>else</code>. Both mid-sem questions ended with “justify”.",
      },
      // 33
      {
        title: "When SLR fails: S → L = R | R",
        keep: '<p><strong>Grammar</strong> (Lecture 13 p. 22): ' + code('(1) S → L = R · (2) S → R · (3) L → * R · (4) L → id · (5) R → L') + '</p>',
        board: board(side(state('SLR I2', ['S → L•=R', 'R → L•'], '= → I6'), lr(['=', '$'], [['2', 's6 / r5', 'r5']], 99, { '2,1': 'hide' })) +
          '<p>' + E(code('FOLLOW(R) = { =, $ }')) + ' because <code>S ⇒ L = R ⇒ * R = R</code></p>'),
        caption: "SLR puts r5 for R → L• under all of " + E("FOLLOW(R) = { =, $ }") + ", which includes =. Fill " + F("ACTION[2, =]") + ", where S → L•=R already shifts on =.",
        predict: {
          prompt: "Type ACTION[2, =] for SLR. If two entries land there, write both, like <code>s1/r2</code>.",
          answer: ['s6/r5', 'r5/s6', 's6, r5', 'r5, s6'],
          explain: "The arrow on = gives s6, and = ∈ FOLLOW(R) puts r5 for R → L there too: a shift-reduce conflict.",
          wrong: { 's6': "= is in FOLLOW(R), so R → L• also writes r5 in this cell.", 'r5': "S → L•=R has the dot before =, and the arrow = → I6 writes s6.", 's6/r3': "R → L is rule (5) in the numbered list." },
        },
        more: "Two entries in one cell is a <strong>shift-reduce conflict</strong>, though the grammar is unambiguous. FOLLOW is a summary of the whole grammar, too wide for this state. CLR's lookahead ($ only) removes the clash.",
      },
      // 34
      {
        title: "Exam card: fill ACTION from a given automaton",
        keep: '',
        board: board(examCard({
          question: "Re-Mid Set B Q1 (10 marks): “Derive the SLR(1) parsing table … Justify from the parsing table whether the grammar in question is SLR(1).” FOLLOW, automaton and GOTO are printed.",
          recipe: ["List every arrow leaving each box, loops and back arrows too.",
            "Terminal arrow i → j ⇒ sj in the printed row i.",
            "acc only at [the S′ → S• state, $].",
            "Each complete item ⇒ r + rule number under the printed FOLLOW of its left side.",
            "Check the pre-filled GOTO, then scan for two-entry cells.",
            "Justify by naming the interesting state (I6: s9 on e, r1 on $)."],
          layout: "Entries written into her printed table, then “Every ACTION cell has at most one entry … so the grammar is SLR(1).” A clash is written as s6/r5 with “not SLR(1)”.",
          traps: ["acc for S → M•: that is r1.", "Missing the long arrow I9 –i→ I4.", "Using FOLLOW(S) for an M rule."],
        })),
        caption: "Re-Mid B gave everything except " + E("ACTION and the verdict") + ". Fill the printed table in about 15 minutes and end with the " + F("justification naming I6") + ".",
      },
      // ===== 10 · LR(1) items =====
      // 35
      {
        title: "LR(1) items carry a lookahead",
        keep: ccKeep,
        board: board('<p><code>[ A → α•β , ' + E('a') + ' ]</code></p>' + table(['Item', 'Means'], [
          [[code('[C → d• , $]'), 'is-focus'], 'reduce C → d only if the next token is $'],
          [code('[C → •d , c/d]'), 'two items: lookahead c, and lookahead d'],
          [code('[S → C•C , $]'), 'lookahead is carried along until the item is complete'],
        ])),
        caption: "An LR(1) item adds one terminal, the " + E("lookahead") + ", after a comma. It matters only when the item is " + F("complete") + ": reduce C → d only if the next token is $.",
        more: "Lecture 13 pp. 23–25. Items with the same core are written together, as in <code>c/d</code>.",
      },
      // 36
      {
        title: "Lookaheads come from FIRST(β a)",
        board: board(state('I0 (LR(1))', ['S′ → •S, $', '~S → •C C, $',
          '<code>C → •c C, ' + H('c/d') + '</code>', '<code>C → •d, ' + span('is-hidden', 'c/d') + '</code>']) +
          '<p>For <code>[A → α•Bβ, a]</code> add <code>[B → •γ, b]</code> for every <code>b ∈ FIRST(β a)</code></p>'),
        caption: "For " + E("[S → •C C, $]") + ", look at what follows the first C, then the old lookahead: FIRST(C $). Every terminal in it becomes a " + F("lookahead of the new C items") + ".",
        predict: {
          prompt: "In <code>[S → •C C, $]</code> the dot is before the first C. Type the lookaheads of the new C items, written like <code>x/y</code>.",
          answer: ['c/d', 'd/c', '{c, d}', 'c, d'],
          explain: "After the first C comes another C, then $; FIRST(C $) = FIRST(C) = {c, d}, because C cannot vanish.",
          hint: "What can the second C start with?",
          wrong: { '$': "$ would be right only if nothing followed this C. Here a second C follows it.", 'c/d/$': "LR(1) uses FIRST(β a) for this exact item, not the whole-grammar FOLLOW(C).", '{c, d, $}': "LR(1) uses FIRST(β a) for this exact item, not the whole-grammar FOLLOW(C)." },
        },
        more: "LR(1) closure is on Lecture 13 p. 26. Yaad rakho: lookahead = FIRST of “jo B ke baad likha hai” + purana lookahead.",
      },
      // 37
      {
        title: "I2, GOTO copies the lookahead, and 10 states",
        board: board(side(state('I2', ['S → C•C, $', '~C → •c C, $', 'C → •d, $']),
          state('I3 = GOTO(I0, c)', ['-C → c•C, c/d', '-C → •c C, c/d', '-C → •d, c/d']),
          state('I6 = GOTO(I2, c)', ['!C → c•C, $', 'C → •c C, $', 'C → •d, $'])) +
          '<p>Same items, different lookaheads → different LR(1) states · 10 states in all</p>'),
        caption: "In I2 only $ follows the last C, so its C items get " + E("lookahead $") + ". GOTO copies it unchanged, so " + F("I6") + " has I3's items with $ instead of c/d.",
        more: "GOTO moves the dot and <strong>copies</strong> the lookahead (Lecture 13 p. 27). I3 and I6 have the same items but different lookaheads, so LR(1) keeps them apart. S → CC has 10 LR(1) states, against 7 LR(0) states.",
      },
      // 38
      {
        title: "Exam card: the LR(1) collection",
        board: board(examCard({
          question: "Lecture 13 form (pp. 30–32): “Construct the canonical LR(1) collection for S → CC, C → cC | d.” Both mid-sems printed this collection instead.",
          recipe: ["I0 = closure({[S′ → •S, $]}).",
            "Closure: for [A → α•Bβ, a] add [B → •γ, b] for every b in FIRST(β a).",
            "Write items with the same core together: C → •d, c/d.",
            "GOTO: move the dot, copy the lookahead, then close.",
            "A state repeats only if items and lookaheads both match."],
          layout: "Boxes I0–I9, each item written as [item, lookaheads], with labelled arrows.",
          traps: ["Using FOLLOW instead of FIRST(β a).", "Changing the lookahead on a GOTO move.", "Merging I3 and I6: that is LALR, not CLR."],
        })),
        caption: "Building the LR(1) collection is LR(0) work plus " + E("one lookahead rule") + ". The answer is " + F("ten boxes") + " for S → CC, against seven in LR(0).",
      },
      // ===== 11 · CLR(1) =====
      // 39
      {
        title: "CLR(1) table: reduce only on the item's lookahead",
        board: board(side(state('I4', ['C → d•, c/d']) + state('I7', ['~C → d•, $']),
          lr(['c', 'd', '$', 'S', 'C'], [
            ['0', 's3', 's4', '', '1', '2'], ['1', '', '', 'acc', '', ''], ['2', 's6', 's7', '', '', '5'],
            ['3', 's3', 's4', '', '', '8'], ['4', 'r3', 'r3', '', '', ''], ['5', '', '', 'r1', '', ''],
            ['6', 's6', 's7', '', '', '9'], ['7', '', '', 'r3', '', ''], ['8', 'r2', 'r2', '', '', ''], ['9', '', '', 'r2', '', ''],
          ], 3, { '7,3': 'hide' }))),
        caption: "CLR uses the SLR passes with one change: a complete item " + E("[A → α•, a]") + " reduces only under a. Read I7's lookahead to fill " + F("row 7") + ".",
        predict: {
          prompt: "I7 is <code>[C → d•, $]</code>. Where does <code>r3</code> go in row 7?",
          options: ["Under $ only", "Under c, d and $ (FOLLOW(C))", "Under c and d"],
          correct: 0,
          explain: "In CLR the reduce goes only under the item's own lookahead, $; using FOLLOW would make it SLR.",
          wrong: { 1: "That is the SLR rule. In a CLR table read the lookahead after the comma.", 2: "Those are I4's lookaheads. Each state's item has its own." },
        },
        more: "The <strong>CLR(1)</strong> (canonical LR) rules are on Lecture 13 p. 29. You do not need FOLLOW: just read the lookaheads printed after the comma.",
      },
      // 40
      {
        title: "Mid-Sem A: States 6 and 9, and the ε item",
        keep: '<p><strong>Mid-Sem A rules used here</strong>: ' + code('(6) E → A · (7) F → A · (8) A → ε') + '</p>',
        board: board(side(state('State 0 (part)', ['~A → ., 1/2']), state('State 6', ['E → A., 1', 'F → A., 2']), state('State 9', ['E → A., 2', '~F → A., 1'])) +
          lr(['0', '1', '2', '$'], [['0', 's2', 'r8', 'r8', ''], ['6', '', 'r6', 'r7', ''], ['9', '', 'r7', 'r6', '']], 99,
            { '0,2': 'is-new', '0,3': 'is-new', '9,2': 'hide', '9,3': 'is-hidden' })),
        caption: "State 0's ε item is already complete, so " + E("r8") + " goes under 1 and 2. States 6 and 9 hold the same two items with swapped lookaheads, so fill " + F("ACTION[9, 1]") + ".",
        predict: {
          prompt: "State 9 = {[E → A., 2], [F → A., 1]}. Type ACTION[9, 1].",
          answer: 'r7',
          explain: "In State 9 the item with lookahead 1 is F → A., rule (7); State 6 is the opposite, r6 under 1.",
          wrong: { 'r6': "That is State 6's entry. In State 9, E → A. has lookahead 2.", 'r6/r7': "Each lookahead belongs to only one item in State 9, so there is no clash. That is why the grammar is LR(1).", 'r8': "r8 is the ε rule A → ε from States 0 and 2. State 9 completes E → A and F → A." },
        },
        more: "Mid-Sem Set A Q1 (10 marks) printed States 0–13 and asked for the CLR table. State 0 holds <code>A → ., 1/2</code>, so r8 goes under 1 and 2 (also in State 2).",
      },
      // 41
      {
        title: "Exam card: the CLR(1) table",
        keep: '',
        board: board(examCard({
          question: "Mid-Sem Set A Q1 (10 marks): “Construct the (canonical) LR(1) parsing table … number the productions as given … justify that the given grammar is (canonical) LR(1).”",
          recipe: ["Write productions (1)–(8) above the table.",
            "Terminal arrow i → j ⇒ sj in row i.",
            "acc at [the S′ → S• state, $].",
            "Complete item [A → α•, a] ⇒ rN under a only, including A → •.",
            "Check the given GOTO and scan for two-entry cells.",
            "Justify: the lookaheads keep States 6 and 9 apart."],
          layout: "Her printed table filled in, then “No cell has more than one entry, so the grammar is LR(1).”",
          traps: ["Using FOLLOW: States 6 and 9 would get r6/r7 clashes.", "Forgetting r8 in States 0 and 2.", "Swapping States 6 and 9."],
        })),
        caption: "Mid-Sem A printed the LR(1) automaton and GOTO part. You read " + E("each item's own lookahead") + " and finish with the " + F("LR(1) justification") + ".",
      },
      // ===== 12 · LALR(1) =====
      // 42
      {
        title: "LALR(1): merge states with the same core",
        keep: ccKeep,
        board: board(table(['CLR states', 'Core (lookaheads erased)', 'LALR state', 'Lookaheads'], [
          ['I3 [c/d] + I6 [$]', code('C → c•C, C → •cC, C → •d'), 'I36', 'c/d/$'],
          ['I4 [c/d] + I7 [$]', [code('C → d•'), 'is-evidence'], 'I47', ['c/d/$', 'hide']],
          ['I8 [c/d] + I9 [$]', code('C → cC•'), 'I89', 'c/d/$'],
        ]) + '<p>10 CLR states → 7 LALR states (same count as LR(0)/SLR)</p>'),
        caption: "The " + E("core") + " of an LR(1) state is its items with lookaheads erased. LALR merges states with the same core and takes the " + F("union of their lookaheads") + ", naming them I36, I47 and I89.",
        predict: {
          prompt: "I4 has <code>[C → d•, c/d]</code> and I7 has <code>[C → d•, $]</code>. Type the lookaheads of merged I47, like <code>x/y</code>.",
          answer: ['c/d/$', 'c/$/d', 'd/c/$', 'd/$/c', '$/c/d', '$/d/c', '{c, d, $}', 'c, d, $'],
          explain: "Merging takes the union: c/d from I4 and $ from I7 give c/d/$.",
          wrong: { 'c/d': "Merging takes the union, and I7 adds $.", '$': "Union, not I7 alone: I4 brings c/d." },
        },
        more: "Lecture 13 pp. 34–36. Name a merged state by joining the numbers. Merge only when the <strong>whole</strong> core matches, not just the first item.",
      },
      // 43
      {
        title: "The LALR(1) table",
        board: board(lr(['c', 'd', '$', 'S', 'C'], [
          ['0', 's36', 's47', '', '1', '2'], ['1', '', '', 'acc', '', ''], ['2', 's36', 's47', '', '', '5'],
          ['36', 's36', 's47', '', '', '89'], ['47', 'r3', 'r3', 'r3', '', ''], ['5', '', '', 'r1', '', ''], ['89', 'r2', 'r2', 'r2', '', ''],
        ], 3, { '0,1': 'is-evidence', '47,3': 'is-focus' })),
        caption: "Every s3/s6 becomes " + E("s36") + ", s4/s7 becomes s47, and GOTO 8/9 becomes 89. Reduces go under the union, so row 47 gains " + F("r3 under $") + ".",
        predict: {
          prompt: "Input <code>c c d $</code> is wrong (only one C). Which parser reports the error before making any reduction?",
          options: ["CLR", "LALR", "Both make the same moves"],
          correct: 0,
          explain: "CLR reaches state 4 with $ next and ACTION[4, $] is blank, while LALR's row 47 reduces on $ first; neither shifts the bad token (Lecture 13, pages 40–42).",
          wrong: { 1: "LALR's merged row 47 reduces on $ as well, so it makes extra reductions first.", 2: "Merging changed row 47: it now reduces on $, where CLR's row 4 is blank." },
        },
        more: "No cell has two entries, so S → CC is <strong>LALR(1)</strong>. Yacc, Bison and PLY build LALR(1) tables.",
      },
      // 44
      {
        title: "Merging may add reduce-reduce, never new shift-reduce",
        keep: '<p><strong>Grammar</strong> (Lecture 13 p. 39): ' + code('S → a A d | b B d | a B e | b A e · A → c · B → c') + '</p>',
        board: board(table(['CLR I6 (after a c)', 'CLR I9 (after b c)', 'LALR I69'], [
          [[code('[A → c•, d] [B → c•, e]'), 'is-evidence'], [code('[A → c•, e] [B → c•, d]'), 'is-evidence'], [code('[A → c•, d/e] [B → c•, d/e]'), 'is-new']],
          ['d → reduce A · e → reduce B', 'd → reduce B · e → reduce A', ['d → A or B? e → A or B?', 'is-focus is-clash']],
        ])),
        caption: E("I6 and I9") + " hold A → c• and B → c• with swapped lookaheads. Merging puts both reductions under d and under e, a " + F("reduce-reduce conflict") + " that CLR did not have.",
        more: "Shifts do not look at lookaheads, so merging can never create a new <strong>shift-reduce</strong> conflict. This grammar is LR(1) but not LALR(1). Power ladder: LR(0) ⊂ SLR(1) ⊂ LALR(1) ⊂ LR(1).",
      },
      // 45
      {
        title: "Exam card: LALR from CLR",
        keep: '',
        board: board(examCard({
          question: "Lecture 13 form (pp. 35–37): “Construct the LALR(1) parsing table for S → CC, C → cC | d”, or “merge the CLR states and say whether a conflict appears.”",
          recipe: ["Erase lookaheads and group states with identical cores.",
            "Name each merge by joining numbers: I3 + I6 → I36.",
            "Union the lookaheads of the merged items.",
            "Rewrite the table: sN → the merged name; reduces under the union.",
            "Check for a new reduce-reduce conflict and write the verdict."],
          layout: "The LALR table with merged row names (36, 47, 89), then “No cell has two entries, so the grammar is LALR(1).”",
          traps: ["Merging states whose cores differ, such as I2 and I6.", "Claiming merging can create a shift-reduce conflict.", "Leaving s3 where s36 belongs."],
        })),
        caption: "LALR questions start from the CLR collection. " + E("Group by core") + ", merge, and rewrite the table with " + F("merged names and unioned lookaheads") + ".",
      },
      // ===== 13 · Conflicts =====
      // 46
      {
        title: "Shift-reduce conflict: cause, detection, resolution",
        board: board(table(['', 'Shift-reduce conflict'], [
          ['Cause', ['a state has a complete item A → α• and an item B → γ•aδ, and a is in the reduce set', 'is-evidence']],
          ['Detection', ['one cell holds sN and rM, e.g. ACTION[2, =] = s6 / r5', 'is-focus']],
          ['Resolution', 'CLR/LALR lookaheads · rewrite the grammar · precedence and associativity'],
          ['Yacc default', 'shift (so else attaches to the nearest if)'],
        ])),
        caption: "A shift-reduce conflict needs a complete item and an item with the " + E("dot before a") + ", where a is in the reduce set. It shows as " + F("sN and rM in one cell") + ".",
        more: "Typical sources: an ambiguous grammar (<code>E → E + E</code>, dangling else) or an SLR FOLLOW set that is too wide (<code>S → L = R</code>). With no declaration, Yacc picks <strong>shift</strong> and warns (Lec22_Lex_and_Yacc p. 12).",
      },
      // 47
      {
        title: "Reduce-reduce conflict: cause, detection, resolution",
        board: board(table(['', 'Reduce-reduce conflict'], [
          ['Cause', ['two complete items A → α• and B → β• whose reduce sets overlap', 'is-evidence']],
          ['Detection', ['one cell holds two r entries, e.g. LALR I69 under d: r(A → c) / r(B → c)', 'is-focus']],
          ['Resolution', 'use CLR (keep the states apart) · rewrite so one non-terminal is used'],
          ['Yacc default', 'reduce by the rule written first in the file, with a warning'],
        ])),
        caption: "A reduce-reduce conflict needs " + E("two complete items") + " whose reduce sets overlap. It shows as " + F("two r entries in one cell") + ", and Yacc then reduces by the rule written first.",
        predict: {
          prompt: "Mid-Sem A's grammar has E → A and F → A with FOLLOW(E) = FOLLOW(F) = {1, 2}. What happens in an SLR table?",
          options: ["Reduce-reduce conflict in the {E → A•, F → A•} state", "Shift-reduce conflict", "No conflict"],
          correct: 0,
          explain: "Both complete items reduce under 1 and 2 using FOLLOW, giving r6/r7 in two cells; CLR's lookaheads separate them, which is why the paper used CLR.",
          wrong: { 1: "That state has no shift items. Both entries are reduces.", 2: "With FOLLOW, both rules land under 1 and 2. Only the CLR lookaheads keep them apart." },
        },
        more: "Sources: two names deriving the same string (A → c, B → c; E → A, F → A), SLR's wide FOLLOW sets, or LALR merging.",
      },
      // 48
      {
        title: "Ambiguous grammars: pick by precedence",
        keep: '<p><strong>Grammar</strong> (Lecture 13 pp. 43–47): ' + code('(1) E → E + E · (2) E → E * E · (3) E → ( E ) · (4) E → id') + '</p>',
        board: board(side(state('I7', ['E → E + E•', 'E → E•+ E', '~E → E•* E']),
          lr(['id', '+', '*', '(', ')', '$'], [['7 (before)', '', 's4 / r1', 's5 / r1', '', 'r1', 'r1'], ['7 (resolved)', '', 'r1', 's5', '', 'r1', 'r1']], 99,
            { '7 (before),2': 'is-clash', '7 (before),3': 'is-clash', '7 (resolved),2': 'is-new', '7 (resolved),3': 'is-focus' }))),
        caption: "In I7 the parser has read E + E and the next token is " + E("*") + ", which binds tighter. So it " + F("shifts") + "; under + it reduces, because + is left-associative.",
        predict: {
          prompt: "I8 has read <code>E * E</code> (E → E * E•). Next token <code>+</code>. Shift or reduce?",
          options: ["Reduce by (2): * is higher than +", "Shift +: shifts always win", "Conflict cannot be resolved"],
          correct: 0,
          explain: "The rule's precedence is that of <code>*</code>, higher than the token <code>+</code>, so reduce: <code>a*b+c</code> = <code>(a*b)+c</code>.",
          wrong: { 1: "Shift is only Yacc's default when no precedence is declared. Here precedence decides.", 2: "Precedence and associativity resolve every cell of this grammar." },
        },
        more: "An ambiguous grammar always gives conflicts. Shifting under * lets the * group first; reducing under + groups a+b first (Lecture 13 pp. 43–47).",
      },
      // 49
      {
        title: "Exam card: conflicts and precedence",
        keep: '',
        board: board(examCard({
          question: "Predicted form (from lecture emphasis, not yet asked): “Explain shift-reduce and reduce-reduce conflicts with an example, and resolve the conflicts of E → E + E | E * E using precedence.”",
          recipe: ["Name the cell: state, token and both entries (s6/r5).",
            "Shift-reduce: a complete item plus a dot before the same token.",
            "Reduce-reduce: two complete items share a column.",
            "Cures: lookaheads (CLR/LALR), rewriting, or precedence.",
            "Precedence: a rule takes its last terminal's level; higher wins; a tie goes %left → reduce, %right → shift."],
          layout: "Cause · Detection · Resolution for each kind, with one example cell each.",
          traps: ["Calling every conflict ambiguity: S → L = R is unambiguous.", "Saying LALR merging adds shift-reduce conflicts.", "Reversing %left order: later lines are higher."],
        })),
        caption: "Conflict questions want " + E("the clashing cell") + " named, then a cure. Write " + F("cause, detection and resolution") + " for each kind with one example.",
      },
      // ===== 14 · Yacc, PLY and the build =====
      // 50
      {
        title: "Precedence declarations in Yacc/Bison",
        board: board('<pre>%left  \'+\' \'-\'     ' + E('/* lowest */') + '\n%left  \'*\' \'/\'\n%right \'^\'\n%right UMINUS     /* highest, used with %prec */</pre>' +
          table(['Compare', 'Action'], [['token higher than rule', 'shift'], ['rule higher than token', 'reduce'], ['equal, %left', 'reduce'], ['equal, %right', ['shift', 'is-focus']], ['equal, %nonassoc', 'error']])),
        caption: "Each line is " + E("higher than the line above it") + ", and a rule takes the precedence of its last terminal. Equal levels follow associativity, so %right ^ " + F("shifts") + " and 2^3^2 = 512.",
        more: "Tokens on one line share a level. A rule can borrow a level with <code>%prec</code>, as in <code>'-' expr %prec UMINUS</code>. Without these four lines Bison reports 30 shift/reduce conflicts for the lecture calculator (Lecture 14 pp. 22–23).",
      },
      // 51
      {
        title: "Yacc/Bison grammar file structure",
        board: board('<pre>%{\n  #include &lt;stdio.h&gt;\n  int yylex(); void yyerror(const char *s);\n%}\n%token DIGIT                      <b>1 · declarations</b>\n' + E('%%') +
          '\nexpr : expr \'+\' term  { ' + F('$$ = $1 + $3;') + ' }   <b>2 · rules + actions</b>\n     | term ;\nline : expr \'\\n\'       { printf("%d\\n", $1); }\n     | error \'\\n\'      { yyerrok; } ;\n%%\nint main() { yyparse(); return 0; }   <b>3 · C code</b></pre>'),
        caption: "Two " + E("%%") + " lines split the file into declarations, rules with actions, and C code. In an action, " + F("$$ = $1 + $3") + " sets the left side from the 1st and 3rd right-side symbols.",
        more: "Lecture 14 p. 21; Lab 2 <code>expr1.y</code>. Rules use <code>:</code> for →, <code>|</code> between alternatives and <code>;</code> at the end. <code>$2</code> is the <code>'+'</code> token. An action runs <strong>each time its rule is reduced</strong>.",
      },
      // 52
      {
        title: "PLY parser specification (new example)",
        board: board(table(['Yacc/Bison', 'PLY (ply.yacc)'], [
          [code('%token NUM'), code("tokens = ('NUM', 'PLUS', ...)")],
          [code("%left '+' '-'"), code("precedence = (('left','PLUS','MINUS'), ...)")],
          [code("expr : expr '+' expr"), [code("def p_expr_plus(p):\n  'expr : expr PLUS expr'"), 'is-evidence']],
          [code('$$ = $1 + $3'), [code('p[0] = p[1] + p[3]'), 'is-focus']],
          [code('yyerror()'), code('def p_error(p):')],
          [code('yyparse()'), code('yacc.yacc().parse(text)')],
        ])),
        caption: "PLY writes each rule as the " + E("docstring of a p_ function") + ". In the body, " + F("p[0] = p[1] + p[3]") + " plays $$ = $1 + $3.",
        more: "<strong>PLY</strong> is Python Lex-Yacc. The <code>precedence</code> tuple is listed lowest first. Like Bison, <code>yacc.yacc()</code> builds an <strong>LALR(1)</strong> table and reports conflicts in <code>parser.out</code>.",
      },
      // 53
      {
        title: "Parser generator integration workflow",
        board: board('<pre>' + E('bison -dy calc.y') + '     → y.tab.c (yyparse) + ' + H('y.tab.h') + ' (token numbers)\nflex calc.l          → lex.yy.c (yylex)     /* calc.l #includes the header */\ngcc lex.yy.c y.tab.c -o calc\n./calc</pre>' +
          '<p><code>main()</code> → <code>yyparse()</code> → calls <code>yylex()</code> for each token → value passed in <code>yylval</code></p>'),
        caption: "The " + E("-d") + " flag makes Bison write a header of token numbers that the Flex scanner includes. Then gcc compiles both generated C files into " + F("one program") + ".",
        predict: {
          prompt: "Which file does <code>bison -d</code> write for the Flex scanner to <code>#include</code>? Type its name.",
          answer: 'y.tab.h',
          explain: "<code>-d</code> writes y.tab.h, the shared list of token numbers; with <code>-y</code> the names stay y.tab.*.",
          wrong: { 'y.tab.c': "y.tab.c holds yyparse(). The -d flag adds the header with the token numbers.", 'lex.yy.c': "lex.yy.c is Flex's output, the scanner itself." },
        },
        more: "Bison writes the parser, Flex writes the scanner, and <code>gcc</code> joins them (Lec22_Lex_and_Yacc pp. 5, 16). Mid-Sem A Q2 asked for exactly <code>yyparse();</code> and <code>gcc lex.yy.c y.tab.c -o result</code>.",
      },
      // 54
      {
        title: "Exam card: Yacc code and the build",
        board: board(examCard({
          question: "Mid-Sem Set A Q2 (5 marks): fill the Yacc rule's right sides (<code>factor '^' pow</code> and <code>factor</code>), the call <code>yyparse();</code> and the build command <code>gcc lex.yy.c y.tab.c -o result</code>.",
          recipe: ["Three sections split by %%: declarations, rules, C code.",
            "Rule syntax: <code>lhs : alt1 | alt2 ;</code> with <code>{ $$ = … }</code> actions.",
            "Right-associative power: <code>pow : factor '^' pow | factor ;</code>",
            "main() calls <code>yyparse();</code>",
            "Build: <code>flex x.l</code>, <code>bison -dy x.y</code>, <code>gcc lex.yy.c y.tab.c -o result</code>."],
          layout: "The code lines exactly as asked, one per blank.",
          traps: ["Writing $2 for the right operand: $2 is the operator token.", "Compiling only y.tab.c.", "Writing pow : pow '^' factor, which makes ^ left-associative."],
        })),
        caption: "Mid-Sem A Q2 asked for " + E("code, not theory") + ": a rule, a call and a command. Write each " + F("exactly as Bison expects") + ", ending rules with a semicolon.",
      },
      // ===== 15 · Exam recipe =====
      // 55
      {
        title: "Exam recipe: fill any LR table",
        board: board(examCard({
          question: "Any LR table question, SLR, CLR or LALR (10 marks, about ten minutes), as in both mid-sems.",
          recipe: ["Write the numbered productions above the table. Items with a comma → CLR/LALR; none → SLR (write FOLLOW).",
            "Every terminal arrow i → j: sj in row i, loops and long arrows back included.",
            "The state with S′ → S•: acc under $ only.",
            "Every complete item, including A → •: rN under FOLLOW(A) (SLR) or its lookaheads (CLR/LALR).",
            "Non-terminal arrow i → j: plain j in GOTO (often pre-filled: check it).",
            "Scan for a cell with two entries and write the one-line verdict."],
          layout: "The filled table, then “No cell has two entries, so the grammar is SLR(1) / LR(1) / LALR(1).”",
          traps: ["Forgetting the ε reduce A → •.", "Using FOLLOW in a CLR table.", "Putting acc in the wrong row."],
        })),
        caption: "This is the " + E("10-mark routine") + " from both mid-sems, in about ten minutes. End with the " + F("one-line verdict") + " that no cell has two entries.",
        more: "Other common lost marks: swapping look-alike states (Mid-Sem A States 6 and 9) and missing loop arrows (Re-Mid B I4 –i→ I4).",
      },
    ],
    checks: [
      {
        skill: "Read table actions",
        step: 6,
        prompt: "In an LR parsing table, a cell holds <code>r4</code>. What does the parser do?",
        options: [
          "Reduce by production (4): pop its right side, then push GOTO[exposed state, left side]",
          "Shift the token and go to state 4",
          "Reduce, then go to state 4",
          "Report an error in row 4",
        ],
        correct: 0,
        feedback: "The letter gives the action and the number after r is a production number. The next state comes from GOTO, not from the 4.",
      },
      {
        skill: "Count LR(0) items",
        step: 9,
        prompt: "How many LR(0) items does <code>T → x y z</code> have, and how many does <code>T → ε</code> have? Type the two numbers separated by a comma.",
        correct: ["4,1"],
        feedback: "Three symbols give four dot positions. An ε rule has only T → •, which is already complete.",
      },
      {
        skill: "Take a closure",
        step: 11,
        prompt: "Grammar <code>S → A A</code>, <code>A → a A | b</code>, augmented with <code>S′ → S</code>. Select every item in <code>closure({S′ → •S})</code>.",
        options: ["S′ → •S", "S → •A A", "A → •a A", "A → •b", "A → a•A", "S → A•A"],
        correct: [0, 1, 2, 3],
        feedback: "Dot before S adds S → •A A. That item has the dot before A, so add both A rules with the dot at the far left. Items with the dot moved come only from GOTO.",
      },
      {
        skill: "Compute GOTO",
        step: 12,
        prompt: "Same grammar. I0 = {S′ → •S, S → •A A, A → •a A, A → •b}. What is GOTO(I0, a)?",
        options: [
          "{ A → a•A, A → •a A, A → •b }",
          "{ A → a•A }",
          "{ S → A•A, A → •a A, A → •b }",
          "Empty",
        ],
        correct: 0,
        feedback: "Only A → •a A has the dot before a. Move it: A → a•A. The dot is now before A, so the closure adds both A rules.",
      },
      {
        skill: "Build the canonical collection",
        step: 13,
        prompt: "While building the LR(0) collection, GOTO(I3, a) gives exactly the item set of I3. What do you do?",
        options: [
          "Draw an arrow from I3 back to I3 on a; no new state",
          "Create a new state I7 with the same items",
          "Stop: a loop means the grammar is not LR(0)",
          "Skip the arrow, because it adds nothing",
        ],
        correct: 0,
        feedback: "Compare the whole set. An existing set gets an arrow, not a new number. That loop becomes a shift (s3) in row 3.",
      },
      {
        skill: "Place SLR reduces",
        step: 19,
        prompt: "SLR table. State I6 = {A → a A•}, which is rule (2). FOLLOW(A) = {a, b, $}. Select every cell that gets <code>r2</code>.",
        options: ["ACTION[6, a]", "ACTION[6, b]", "ACTION[6, $]", "GOTO[6, A]"],
        correct: [0, 1, 2],
        feedback: "A complete item reduces under every terminal in FOLLOW of its left side. GOTO cells only hold state numbers.",
      },
      {
        skill: "Justify an SLR table",
        step: 31,
        prompt: "Re-Mid B row 6 holds <code>s9</code> under e and <code>r1</code> (S → M) under $. Which sentence justifies that the grammar is SLR(1)?",
        options: [
          "Every ACTION cell has at most one entry; I6 shifts on e but reduces only on FOLLOW(S) = {$}, so there is no conflict.",
          "I6 has a shift and a reduce, so the grammar is SLR(1) because shifts win.",
          "The GOTO columns were given, so the grammar is SLR(1).",
          "The grammar has an else, so it must be ambiguous and not SLR(1).",
        ],
        correct: 0,
        feedback: "The test is one entry per cell. Name the state with both kinds of item and show the columns differ.",
      },
      {
        skill: "Trace a reduce",
        step: 25,
        prompt: "SLR table for <code>S → ( S ) S | ε</code>. Stack <code>0 ( 2 S 3 ) 4 S 5</code> (layout 1), input <code>$</code>, ACTION[5, $] = r1 (S → ( S ) S) and GOTO[0, S] = 1. Type the stack after this move.",
        correct: ["0 S 1"],
        feedback: "Four symbols means 8 entries in layout 1. Popping exposes 0; push S and GOTO[0, S] = 1. The input stays at $.",
      },
      {
        skill: "Compute an LR(1) lookahead",
        step: 36,
        prompt: "An LR(1) state contains <code>[S → •A a A b, $]</code> and the grammar has <code>A → ε</code>. What lookahead does the new item <code>A → •</code> get? Type one symbol.",
        correct: ["a"],
        feedback: "Look after the first A: the rest is a A b, then $. FIRST(a A b $) = {a}.",
      },
      {
        skill: "Fill a CLR row",
        step: 40,
        prompt: "Mid-Sem A, State 9 = {[E → A., 2], [F → A., 1]} with (6) E → A and (7) F → A. What is ACTION[9, 1]?",
        options: ["r7", "r6", "r6 / r7", "blank"],
        correct: 0,
        feedback: "In CLR read each item's own lookahead. In State 9 the item with lookahead 1 is F → A., rule (7).",
      },
      {
        skill: "Merge LALR states",
        step: 42,
        prompt: "The CLR collection for <code>S → C C, C → c C | d</code> has states I0–I9. Select every pair that LALR merges.",
        options: ["I3 and I6", "I4 and I7", "I8 and I9", "I2 and I6", "I4 and I8"],
        correct: [0, 1, 2],
        feedback: "Merge only states whose items are identical once lookaheads are erased: I36, I47 and I89. I2 has S → C•C, which I6 lacks.",
      },
      {
        skill: "Know what merging can break",
        step: 44,
        prompt: "Merging CLR states with the same core into LALR states can create which <strong>new</strong> kind of conflict?",
        options: ["Reduce-reduce only", "Shift-reduce only", "Both kinds", "Neither"],
        correct: 0,
        feedback: "A shift does not depend on the lookahead, so merged shifts are unchanged. Merged reduce lookaheads can overlap, as in Lecture 13's I69.",
      },
      {
        skill: "Detect a shift-reduce conflict",
        step: 46,
        prompt: "SLR state I2 = {S → L•=R, R → L•}, GOTO(I2, =) = I6, rule (5) is R → L, FOLLOW(R) = {=, $}. What is in ACTION[2, =]?",
        options: ["s6 / r5: a shift-reduce conflict", "s6 only", "r5 only", "r5 / r6: a reduce-reduce conflict"],
        correct: 0,
        feedback: "The arrow on = gives s6, and = is in FOLLOW(R), so R → L• also writes r5 there. Two entries: not SLR(1). CLR's lookahead $ removes it.",
      },
      {
        skill: "Resolve with precedence",
        step: 50,
        prompt: "A Yacc file declares <code>%left '+'</code> and then <code>%left '*'</code>. In a state with <code>E → E * E•</code> and <code>E → E•+ E</code>, the next token is <code>+</code>. What does Bison choose?",
        options: ["Reduce by E → E * E", "Shift +", "Report the conflict and stop", "Reduce by E → E + E"],
        correct: 0,
        feedback: "The rule takes the precedence of its last terminal, *. The later %left line is higher, so the rule beats the token +: reduce.",
      },
      {
        skill: "Write Yacc and PLY actions",
        step: 52,
        prompt: "The Yacc rule <code>term : term '*' factor { $$ = $1 * $3; }</code> is rewritten in PLY. Which line goes in the body of <code>p_term_times(p)</code>?",
        options: ["p[0] = p[1] * p[3]", "p[1] = p[0] * p[2]", "$$ = p[1] * p[3]", "return p[1] * p[2]"],
        correct: 0,
        feedback: "$$ (the left side) is p[0]; $1 and $3 are p[1] and p[3]. p[2] is the '*' token.",
      },
      {
        skill: "Build with Bison, Flex and gcc",
        step: 53,
        prompt: "You have run <code>flex calc.l</code> and <code>bison -dy calc.y</code>. Type the gcc command that builds an executable named <code>calc</code>.",
        correct: ["gcc lex.yy.c y.tab.c -o calc", "gcc y.tab.c lex.yy.c -o calc", "gcc -o calc lex.yy.c y.tab.c", "gcc -o calc y.tab.c lex.yy.c",
          "gcc lex.yy.c y.tab.c -o calc -ll -ly", "gcc lex.yy.c y.tab.c -o calc -lm"],
        whitespace: "tokens",
        feedback: "Compile both generated C files together: lex.yy.c from Flex and y.tab.c from Bison, with -o calc.",
      },
    ],
    paper: {
      prompt: '<p><strong>Fresh question in the Re-Mid B format (10 marks, about 15 minutes).</strong> Work on a blank page before opening the solution.</p>' +
        '<p>Consider the grammar (new example) with productions numbered as given:</p>' +
        lines('(1) S → A b S   (2) S → c   (3) A → a A   (4) A → ε') +
        '<p><code>FOLLOW(S) = { $ }</code>   <code>FOLLOW(A) = { b }</code></p>' +
        '<p>Its LR(0) automaton:</p>' +
        '<div>' + [
          state('I0', ['S′ → •S', 'S → •A b S', 'S → •c', 'A → •a A', 'A → •'], 'S→I1 A→I2 c→I3 a→I4'),
          state('I1', ['S′ → S•']),
          state('I2', ['S → A•b S'], 'b→I5'),
          state('I3', ['S → c•']),
          state('I4', ['A → a•A', 'A → •a A', 'A → •'], 'A→I6 a→I4'),
          state('I5', ['S → A b•S', 'S → •A b S', 'S → •c', 'A → •a A', 'A → •'], 'S→I7 A→I2 c→I3 a→I4'),
          state('I6', ['A → a A•']),
          state('I7', ['S → A b S•']),
        ].join('') + '</div>' +
        '<p>GOTO part (given): row 0: S 1, A 2 · row 4: A 6 · row 5: S 7, A 2.</p>' +
        '<ol><li>Derive the SLR(1) ACTION table (columns <code>a b c $</code>). Justify from the table whether the grammar is SLR(1). (8)</li>' +
        '<li>Using your table, write the stack trace for <code>a b c</code> with columns Stack | Input | Action, stack top on the right. (2)</li></ol>',
      solution: '<p><strong>10 practice marks.</strong></p>' +
        lr(['a', 'b', 'c', '$', 'S', 'A'], [
          ['0', 's4', 'r4', 's3', '', '1', '2'], ['1', '', '', '', 'acc', '', ''], ['2', '', 's5', '', '', '', ''],
          ['3', '', '', '', 'r2', '', ''], ['4', 's4', 'r4', '', '', '', '6'], ['5', 's4', 'r4', 's3', '', '7', '2'],
          ['6', '', 'r3', '', '', '', ''], ['7', '', '', '', 'r1', '', ''],
        ], 4) +
        '<p><strong>Shifts · 3 marks.</strong> 1 mark for s4 under a in rows 0, 4 and 5 (the loop I4 → I4 and the arrow I5 → I4 included). 1 mark for s3 under c in rows 0 and 5. 1 mark for s5 under b in row 2.</p>' +
        '<p><strong>ε reduces · 2 marks.</strong> I0, I4 and I5 each contain the complete item <code>A → •</code>, rule (4). FOLLOW(A) = {b}, so r4 goes under b in rows 0, 4 and 5 (1 mark for finding all three rows, 1 mark for using only column b).</p>' +
        '<p><strong>Other reduces and accept · 2 marks.</strong> acc at [1, $]. r2 at [3, $] (S → c•, FOLLOW(S) = {$}), r3 at [6, b] (A → a A•, FOLLOW(A) = {b}), r1 at [7, $] (S → A b S•).</p>' +
        '<p><strong>Justification · 1 mark.</strong> “Every ACTION cell has at most one entry. Rows 0, 4 and 5 shift on a (and c) but reduce A → ε only on FOLLOW(A) = {b}, a different column. No shift-reduce or reduce-reduce conflict, so the grammar is SLR(1).”</p>' +
        '<p><strong>Trace · 2 marks</strong> (1 mark for the two reduces with correct GOTO states, 1 mark for the rest through accept).</p>' +
        table(['Stack (top right)', 'Input', 'Action'], [
          [code('0'), code('a b c $'), 'Shift 4'],
          [code('0 a 4'), code('b c $'), 'Reduce A → ε (r4), GOTO[4, A] = 6'],
          [code('0 a 4 A 6'), code('b c $'), 'Reduce A → a A (r3), GOTO[0, A] = 2'],
          [code('0 A 2'), code('b c $'), 'Shift 5'],
          [code('0 A 2 b 5'), code('c $'), 'Shift 3'],
          [code('0 A 2 b 5 c 3'), code('$'), 'Reduce S → c (r2), GOTO[5, S] = 7'],
          [code('0 A 2 b 5 S 7'), code('$'), 'Reduce S → A b S (r1), GOTO[0, S] = 1'],
          [code('0 S 1'), code('$'), 'Accept'],
        ]) +
        '<p>Check yourself: the ε reduce in row 2 of the trace pops nothing, and the r1 reduce pops three symbols (six entries) back to state 0.</p>',
    },
  };
})();
