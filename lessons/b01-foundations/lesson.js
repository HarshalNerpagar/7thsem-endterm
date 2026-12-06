(() => {
  "use strict";

  // Authoring rules: research/ux-council/unified-spec.md §5 and §8.
  // One .is-focus per step, .is-evidence for the deciding fact, .is-done, .is-clash,
  // .is-hidden for what a predict asks. No inline styles. Exam cards use callouts.
  // Every answer is checked by lessons/b01-foundations/verify.py.

  const span = (text, cls) => (cls ? '<span class="' + cls + '">' + text + '</span>' : '<span>' + text + '</span>');
  const tiles = (items) => '<div class="study-tiles">' + items.map(([text, cls]) => span(text, cls)).join('') + '</div>';
  const flow = (items) => '<div class="study-flow">' + items.map(([text, cls]) => span(text, cls)).join('') + '</div>';
  const board = (...parts) => '<div class="study-diagram">' + parts.join('') + '</div>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((p) => '<div>' + p + '</div>').join('') + '</div>';
  const p = (html) => '<p>' + html + '</p>';
  const code = (text, cls) => '<code' + (cls ? ' class="' + cls + '"' : '') + '>' + text + '</code>';
  const table = (headers, rows) =>
    '<table><thead><tr>' + headers.map((h) => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map((cells) => '<tr>' + cells.map((c, i) => (i === 0 ? '<th scope="row">' + c + '</th>' : '<td>' + c + '</td>')).join('') + '</tr>').join('') +
    '</tbody></table>';
  const exam = ({ ask, recipe, layout, traps }) =>
    '<div class="callout callout--exam"><p class="callout-label">Exam card</p>' +
    p('<strong>Asked as:</strong> ' + span(ask, 'is-focus')) +
    '<ol>' + recipe.map((r) => '<li>' + r + '</li>').join('') + '</ol>' + layout + '</div>' +
    '<div class="callout callout--trap"><p class="callout-label">Top traps</p><ul>' +
    traps.map((t) => '<li>' + t + '</li>').join('') + '</ul></div>';

  const anchor = code('newval = oldval + 12');
  const charTape = (cls = () => '') => tiles('newval = oldval + 12'.split('').map((ch, i) => [ch === ' ' ? '·' : ch, cls(i)]));
  const phases = (focus, done = [], hidden = []) => flow([
    'Lexical', 'Syntax', 'Semantic', 'Intermediate code', 'Optimizer', 'Code generator',
  ].map((name, i) => [(i + 1) + ' · ' + name, i === focus ? 'is-focus' : hidden.includes(i) ? 'is-hidden' : done.includes(i) ? 'is-done' : '']));

  window.courseLesson = {
    title: "Compiler and regex foundations",
    intro: "Start from one line of code, newval = oldval + 12. Follow it through the six compiler phases, zoom into the lexer, then learn the alphabet, string and regex rules that describe every token. Finish by writing regular definitions for id and num and solving the block's exam-shaped question on paper.",
    sources: [
      { name: "TOC & Compiler Design Syllabus 2026(1).md", detail: "Block 01 lists compiler phases and architecture, role of lexical analysis, formal language hierarchy, alphabet/strings/languages, core operators, extended operators and shorthand, keywords/identifiers/literals/operators, regular language properties and equivalences, and worked token pattern examples." },
      { name: "Lecture 01 - Notes.pdf", detail: "p. 10 defines a compiler; p. 12 corrects the 'straight to machine code' belief; p. 13 analysis vs synthesis; p. 14 six phases with symbol table and error handler; p. 16 lexer output for newval = oldval + 12; p. 17 why the lexer runs first; p. 18 if vs iffy and <= previews; p. 20 int x; x = \"hi\" type error; p. 25 the one-statement recap." },
      { name: "Lecture 02 - Notes.pdf (file titled Lecture 03 · Lexical Analysis Part 2)", detail: "p. 3 Σ, string, ε, language, ∅ vs {ε}; p. 6 the six regex rules; p. 7 precedence and ab*|c; p. 8 operations on languages; p. 9 L₁ = {a,b,c,d}, L₂ = {1,2} worked example and the L* vs L⁺ 'most common slip'; p. 10 (a|b)*, a(a|b)*, (a|b)*a and | = +." },
      { name: "Lecture 03 - Notes.pdf (Regular Expressions & Token Specification)", detail: "pp. 6–7 Chomsky hierarchy; p. 15 shorthand; p. 16 regular definitions use earlier names only; p. 17 id and unsigned-num definitions; p. 19 pattern/token/lexeme/attribute; pp. 20–23 keywords vs identifiers, num literals (.5, 12., 1E rejected), relop with LT…GE, delimiters, whitespace; p. 25 closure; p. 26 laws and rs ≠ sr; p. 27 aⁿbⁿ and balanced brackets; pp. 29–30 phone, email and if-then-else token specification." },
      { name: "CD MidSem 2026 Written Set A.docx.pdf · Q2", detail: "TEST ITEM 1 asks for the Lex regular expression for num, 'positive numbers, including integers and optional decimal fractions': [0-9]+(\\.[0-9]+)?." },
      { name: "CD Contest 1 Subjective_2023.pdf · Q2", detail: "6 marks: after NFA → DFA, describe L and write the regular expression (answer a*). Uses this block's regex reading." },
      { name: "The Compiler Notebook.html", detail: "§1.1 'thequickbrownfox' analogy; §1.6 railway-ticket analogy for pattern, token, lexeme and attribute." },
    ],
    chapters: [
      // From render-output/b01/timeline.json (final 1080p30 render).
      { title: "By the end you can do this", time: 0.00, step: 1 },
      { title: "Start from what you already know", time: 26.00, step: 2 },
      { title: "Six phases, one statement", time: 48.20, step: 3 },
      { title: "Which phase catches the error?", time: 140.53, step: 9 },
      { title: "The lexer cuts characters into tokens", time: 187.90, step: 12 },
      { title: "Pattern, token, lexeme, attribute", time: 238.57, step: 15 },
      { title: "Alphabet, string, language", time: 287.70, step: 17 },
      { title: "Union, concatenation, star", time: 365.63, step: 23 },
      { title: "Precedence: who grabs what", time: 421.43, step: 27 },
      { title: "Shorthand and regular definitions", time: 466.77, step: 31 },
      { title: "Token classes and tie-breaks", time: 523.80, step: 35 },
      { title: "Build and test id and num", time: 570.03, step: 39 },
      { title: "Properties, laws and limits", time: 629.03, step: 43 },
      { title: "The hierarchy of languages", time: 688.03, step: 47 },
      { title: "The hook, solved on paper", time: 726.23, step: 49 },
      { title: "Recap: what to write", time: 748.20, step: 50 },
    ],
    steps: [
      // ---- 0 hook
      {
        title: "The question you will answer",
        board: board(
          p('<strong>(a)</strong> List the tokens of ' + code('newval = oldval + 12', 'is-focus') + '. <em>3 marks</em>'),
          p('<strong>(b)</strong> Write regular definitions for an identifier and an unsigned number with optional fraction and exponent. <em>4 marks</em>'),
          p('<strong>(c)</strong> Name the phase that catches ' + code('new@val = 1') + ', a missing ' + code(';') + ', and adding an int to an array. <em>3 marks</em>'),
        ),
        caption: 'Every part uses the <span class="is-focus">one line of code</span> on the board. By the last step you can answer all three parts from a blank page.',
        more: 'Practice marks follow the mid-sem style. No past paper asked this exact question; it is built from Lecture 01 p. 16, Lecture 03 p. 17 and Lecture 01 p. 20.',
      },
      // ---- 1 what you know
      {
        title: "Characters in, words out",
        board: board(charTape(), p(code('thequickbrownfox', 'is-evidence') + ' → ' + code('the quick brown fox', 'is-focus'))),
        caption: 'Code arrives as <span class="is-evidence">characters</span>, 20 here counting spaces. A compiler first cuts them into <span class="is-focus">words</span>, just as spaces make a run-on sentence readable.',
        more: 'Notebook §1.1: reading "thequickbrownfox" is hard; "the quick brown fox" is easy. The lexer is the part of your brain that puts the spaces in.',
      },
      // ---- 2 phases
      {
        title: "What a compiler is",
        board: board(
          flow([['source program', 'is-evidence'], ['→ compiler →', ''], ['equivalent target program', 'is-focus'], ['+ error messages', '']]),
          p('Equivalent = does exactly the same thing. It passes through several intermediate forms, not straight to machine code.'),
        ),
        caption: 'The input is a <span class="is-evidence">source program</span> such as C. The compiler outputs an <span class="is-focus">equivalent target program</span> and reports errors on the way.',
        more: 'Analogy: a translation office with six desks in a row. Each desk does one job and passes the page on. Lecture 01 p. 12 corrects the belief that a compiler jumps straight to machine code.',
      },
      {
        title: "Phase 1: characters become tokens",
        board: board(
          phases(0, [], [1]),
          p('IN ' + anchor),
          tiles([['id(newval)', 'is-evidence'], ['assign', ''], ['id(oldval)', ''], ['add', ''], ['num(12)', '']]),
          p('Phase 2 output: ' + span('a parse tree', 'is-hidden')),
        ),
        caption: 'The lexical analyzer reads <span class="is-evidence">characters</span>. It outputs a flat row of <span class="is-focus">tokens</span>: id, assign, id, add, num.',
        predict: {
          prompt: 'The tokens sit in a flat row. Which phase is the first to know that <code>+</code> joins <code>oldval</code> and <code>12</code>?',
          options: ['Lexical analyzer', 'Syntax analyzer', 'Semantic analyzer'],
          correct: 1,
          explain: 'The syntax analyzer builds the parse tree, the first structure that shows + joining oldval and 12 (Lecture 01 p. 19).',
          wrong: {
            0: 'The lexer only outputs the flat row id assign id add num; nothing in that row says which tokens group together.',
            2: 'The semantic analyzer checks types on a tree that already exists; it does not build the grouping.',
          },
        },
      },
      {
        title: "Phases 2 and 3: tree, then meaning",
        board: board(
          phases(1, [0]),
          '<pre>        assignment\n      /     |     \\\n  newval    =     expr\n                /  |  \\\n          oldval   +   12</pre>',
          p('Phase 3 check: ' + code('type(newval) = type(oldval + 12)', 'is-evidence')),
        ),
        caption: 'The parser turns the tokens into a <span class="is-focus">parse tree</span>. The semantic analyzer then checks <span class="is-evidence">type(newval) = type(oldval + 12)</span>, its main job being type checking.',
      },
      {
        title: "Phases 4 to 6: build the target",
        board: board(
          phases(3, [0, 1, 2]),
          side(
            p('<strong>4 · Intermediate code</strong><br>' + code('temp1 = oldval + 12', 'is-evidence') + '<br>' + code('newval = temp1')),
            p('<strong>5 · Optimizer</strong><br>' + code('newval = oldval + 12') + '<br>2 → 1 instruction'),
            p('<strong>6 · Code generator</strong><br>' + code('MOVE oldval, R1') + '<br>' + code('ADD #12, R1') + '<br>' + code('MOVE R1, newval')),
          ),
        ),
        caption: 'The checked tree is flattened into <span class="is-focus">three-address code</span>, at most one operator per line. The optimizer folds out temp1, and the code generator writes machine instructions.',
        more: 'Lecture 01 p. 25 recap gives the TAC and the MOVE/ADD/MOVE target. The 2 → 1 optimizer step for this line is a new example; her optimizer slide (p. 23) shows 3 → 2 for newval = oldval * fact + 1.',
      },
      {
        title: "Front end, back end, two helpers",
        board: board(
          side(
            p('<strong>Front end · analysis</strong><br>Lexical · Syntax · Semantic'),
            p('<strong>Back end · synthesis</strong><br>ICG · ' + 'Optimizer' + ' · Code generator'),
          ),
          side(
            p('<span class="is-focus">Symbol table</span>: names, types, scopes; every phase reads or writes it'),
            p('<span class="is-evidence">Error handler</span>: every phase reports; it recovers so compiling continues'),
          ),
        ),
        caption: 'The first three phases <span class="is-evidence">understand</span> the source and the last three build the target. The <span class="is-focus">symbol table</span> and error handler serve all six.',
        more: 'Analogy: the symbol table is the office notice board; the error handler is the inspector who flags a fault and lets the line keep running. Yaad rakho: teen samajhne wale, teen banane wale.',
      },
      {
        title: "Exam card: phases of a compiler",
        board: board(exam({
          ask: '“Explain the phases of a compiler with newval = oldval + 12.” (predicted form; Lecture 01 pp. 14–25)',
          recipe: [
            'Define: source → equivalent target, plus error messages.',
            'Draw six boxes in order: Lexical → Syntax → Semantic → ICG → Optimizer → Code generator.',
            'Connect the symbol table and error handler to all six.',
            'Label 1–3 front end (analysis) and 4–6 back end (synthesis).',
            'Write the anchor line after each phase.',
          ],
          layout: table(['Phase', 'Output for newval = oldval + 12'], [
            ['Lexical', '<code>id(newval) assign id(oldval) add num(12)</code>'],
            ['Syntax', '<code>assignment(newval, =, expr(oldval + 12))</code>'],
            ['Semantic', '<code>type(newval) = type(oldval + 12)</code>'],
            ['ICG', '<code>temp1 = oldval + 12 ; newval = temp1</code>'],
            ['Code generator', '<code>MOVE oldval,R1 · ADD #12,R1 · MOVE R1,newval</code>'],
          ]),
          traps: ['Putting the optimizer in the front end.', 'Forgetting the symbol table and error handler.', 'Saying a compiler goes straight to machine code.'],
        })),
        caption: 'The <span class="is-evidence">six phases plus two helpers</span> are the whole architecture. Write them in order with the anchor line after each one.',
      },
      // ---- 3 errors
      {
        title: "A bad character: lexical error",
        board: board(
          p(code('new<span class="is-clash">@</span>val = oldval + 12;', 'is-focus')),
          p('Phase: ' + 'lexical'),
        ),
        caption: 'The <span class="is-evidence">@</span> fits no token pattern, neither letter, digit nor operator. The <span class="is-focus">line</span> cannot even be cut into tokens.',
      },
      {
        title: "Bad order vs bad meaning",
        board: board(
          table(['Line', 'Tokens OK?', 'Grammar OK?', 'Phase'], [
            ['<code>x = 1   y = 2;</code>', 'yes', '<span class="is-clash">no: missing ;</span>', 'syntax'],
            ['<code class="is-focus">int n; int a[5]; n = n + a;</code>', 'yes', 'yes', '<span class="is-hidden">semantic</span>'],
          ]),
          p('<span class="is-evidence">int + array</span> is a type mismatch'),
        ),
        caption: 'The second line has good tokens and good grammar, but adds <span class="is-evidence">an int to an array</span>. Only a phase that checks meaning can reject it.',
        predict: {
          prompt: 'Type the phase that rejects <code>n = n + a</code> when n is an int and a is an int array.',
          answer: ['semantic', 'semantic analyzer', 'semantic analysis', 'semanticanalyser'],
          ignoreCase: true,
          explain: 'Semantic: the line parses cleanly, but int + array is a type error, and type checking is the semantic analyzer’s main job.',
        },
      },
      {
        title: "Exam card: which phase catches it",
        board: board(exam({
          ask: '“Which phase detects the error in …?” (MCQ form; Lecture 01 pp. 16–20)',
          recipe: ['Can every character become a token? If not → lexical.', 'Are the tokens in a grammatical order? If not → syntax.', 'Does it mean something (types, declarations)? If not → semantic.', 'Write the phase plus a one-line reason.'],
          layout: table(['Error', 'Phase', 'Reason'], [
            ['<code>new@val</code>', 'Lexical', '@ matches no token pattern'],
            ['missing <code>;</code> or <code>)</code>', 'Syntax', 'order breaks the grammar'],
            ['<code>x = "hi"</code> with int x', 'Semantic', 'type error'],
          ]),
          traps: ['Calling a type error a syntax error.', 'Calling a misspelt keyword lexical when it is still a valid id shape.', 'Saying the lexer catches a missing semicolon.'],
        })),
        caption: 'Ask three questions in order: <span class="is-evidence">character, order, meaning</span>. The first one that fails names the phase.',
      },
      // ---- 4 lexer
      {
        title: "The lexer groups characters into tokens",
        board: board(
          charTape((i) => ([6, 8, 15, 17].includes(i) ? 'is-done' : i < 6 ? 'is-evidence' : '')),
          tiles([['id', 'is-focus'], ['assign', ''], ['id', ''], ['add', ''], ['num', '']]),
          p('Token count: ' + '5' + ' · the four <span class="is-done">·</span> spaces are discarded'),
        ),
        caption: 'The lexer reads left to right and groups <span class="is-evidence">n e w v a l</span> into one <span class="is-focus">id token</span>. Spaces are recognised and thrown away, never reaching the parser.',
        more: 'Analogy: cutting a sentence into words and tagging each word with its type. A token is the smallest meaningful unit of the language (Lecture 01 p. 16).',
      },
      {
        title: "No grammar checks in the lexer",
        board: board(
          side(
            p('<strong>Symbol table</strong><br>1 · newval<br>2 · oldval'),
            p('<strong>Scrambled input</strong><br>' + code('=  newval  12  +  oldval', 'is-focus')),
          ),
          tiles([['assign', 'is-evidence'], ['id', 'is-evidence'], ['num', 'is-evidence'], ['add', 'is-evidence'], ['id', 'is-evidence']]),
          p('Lexer error? ' + span('no', 'is-hidden')),
        ),
        caption: 'Each piece of the scrambled line is a <span class="is-evidence">valid token</span>. Decide whether the <span class="is-focus">lexer</span> objects to their order.',
        predict: {
          prompt: 'Does the lexer report an error for <code>= newval 12 + oldval</code>?',
          options: ['Yes, the order is wrong', 'No, it outputs five tokens; the parser rejects the order', 'Yes, = cannot come first in a token'],
          correct: 1,
          explain: 'The lexer only checks that each piece matches a token pattern; order is the parser’s job.',
          wrong: {
            0: 'Order is grammar. The five chips assign, id, num, add, id are all valid tokens, so the lexer is satisfied.',
            2: '= is a complete token by itself (assign). Where it sits in the line is a syntax question.',
          },
        },
      },
      {
        title: "Exam card: role of lexical analysis",
        board: board(exam({
          ask: '“What is the role of the lexical analyzer?” (predicted short answer; Lecture 01 pp. 16–18)',
          recipe: ['Reads characters left to right.', 'Groups them into tokens (smallest meaningful units).', 'Drops whitespace and comments.', 'Enters identifiers in the symbol table.', 'Reports illegal characters without halting.', 'Regex specifies tokens; a DFA implements the recognizer.'],
          layout: p('Output for the anchor: ' + code('id assign id add num')),
          traps: ['Saying the lexer checks grammar.', 'Confusing the regex (specification) with the DFA (implementation).', 'Counting spaces as tokens.'],
        })),
        caption: 'The lexer turns <span class="is-evidence">characters into tokens</span>. It drops noise and fills the symbol table, but never checks grammar.',
        more: 'Lecture 01 p. 17: "The lexer\'s job is to stop the parser from ever having to look at a single character."',
      },
      // ---- 5 four words
      {
        title: "Pattern, token, lexeme, attribute",
        board: board(table(['Word', 'Meaning', 'For newval'], [
          ['Pattern', 'the rule', '<code>letter(letter|digit)*</code>'],
          ['Token', 'the class name the parser receives', '<code class="is-evidence">id</code>'],
          ['<span class="is-focus">Lexeme</span>', 'the actual matched text', '<span class="is-hidden">newval</span>'],
          ['Attribute', 'extra data', 'pointer → symbol-table entry 1'],
        ])),
        caption: 'The token <span class="is-evidence">id</span> is only the class name. The <span class="is-focus">lexeme</span> is the real text the pattern matched.',
        more: 'Notebook §1.6: at a railway station the pattern is "a printed card with a PNR", the token is the word TICKET, the lexeme is the card in your hand, the attribute is your PNR and seat.',
        predict: {
          prompt: 'In the pair ⟨id, 1⟩ for <code>newval</code>, type the lexeme.',
          answer: ['newval'],
          explain: 'The lexeme is the matched text, newval. id is the token and 1 is the attribute.',
        },
      },
      {
        title: "Exam card: ⟨token, attribute⟩ pairs",
        board: board(exam({
          ask: '“Give the token stream as ⟨token, attribute⟩ pairs.” (Lecture 03 p. 19)',
          recipe: ['Split the line into lexemes, longest first.', 'Name each token class.', 'Identifier → pointer to its symbol-table entry.', 'Number → its value.', 'Operator → no attribute (–), or LT…GE for relop.'],
          layout: p(code('⟨id, 1⟩ ⟨assign, –⟩ ⟨id, 2⟩ ⟨add, –⟩ ⟨num, 12⟩')),
          traps: ['Writing newval as the token (it is the lexeme).', 'Giving 12 a symbol-table pointer instead of its value.', 'Two entries for a name that appears twice.'],
        })),
        caption: 'The <span class="is-evidence">token name plus attribute</span> together pin down the lexeme. Neither alone is enough.',
        more: 'Lecture 03 p. 19 writes the assignment token as assgop; Lecture 01 p. 25 writes assign. Either name earns the mark.',
      },
      // ---- 6 strings
      {
        title: "Alphabet and string",
        board: board(
          p('Σ = { 0, 1 } · <strong>alphabet</strong>: a finite, non-empty set of symbols'),
          tiles([['0', ''], ['1', ''], ['1', ''], ['0', '']]),
          p(span('|0110| = 4', 'is-focus')),
        ),
        caption: 'The symbols come from the <span class="is-evidence">alphabet Σ = {0, 1}</span>. A string is a finite row of them, and its <span class="is-focus">length |0110| = 4</span> counts the symbols.',
      },
      {
        title: "ε, the empty string",
        board: board(
          tiles([['ε', 'is-focus']]),
          p('|ε| = 0 · εs = sε = s · s⁰ = ε'),
          p('ε is a string, not a symbol: <span class="is-evidence">ε ∉ Σ</span>'),
        ),
        caption: 'A row with <span class="is-focus">nothing in it</span> is still a string, written ε, with length 0. Because it is not a symbol, <span class="is-evidence">ε is never in Σ</span>.',
      },
      {
        title: "Gluing strings: concatenation",
        board: board(
          p('x = 01 · y = 10'),
          tiles([['xy = 0110', 'is-focus'], ['yx = 1001', 'is-evidence']]),
          p('xy ≠ yx · εx = x'),
        ),
        caption: 'Gluing x then y gives <span class="is-focus">0110</span>, but y then x gives <span class="is-evidence">1001</span>. Concatenation keeps order, and gluing ε changes nothing.',
      },
      {
        title: "Σ* and Σ²",
        board: board(
          p(code('Σ* = { ε, 0, 1, 00, 01, 10, 11, 000, … }', 'is-focus')),
          p(code('Σ² = { 00, 01, 10, 11 }')),
          p('Longest string in Σ*: ' + span('none; every string is finite', 'is-hidden')),
        ),
        caption: '<span class="is-focus">Σ*</span> lists every string over Σ, starting with ε and never ending. Σ² holds just the four strings of length 2.',
        predict: {
          prompt: 'Σ* has infinitely many strings. Is any one of them infinitely long?',
          options: ['Yes, the last one', 'No, every string in Σ* is finite', 'Only if Σ is infinite'],
          correct: 1,
          explain: 'The set is infinite, but each member is a finite row of symbols.',
          wrong: {
            0: 'There is no last string: after every string of length n come the strings of length n + 1, each still finite.',
            2: 'Σ is always finite (the definition says so), and strings are finite rows by definition.',
          },
        },
      },
      {
        title: "Language: ∅ vs { ε }",
        board: board(
          p('A <strong>language</strong> is any set of strings over Σ, e.g. strings ending in 1 = { 1, 01, 11, 001, … }'),
          side(p(code('∅', 'is-focus') + ' · ' + span('0 strings', 'is-hidden')), p(code('{ ε }', 'is-evidence') + ' · ' + span('1 string', 'is-hidden'))),
        ),
        caption: 'Both <span class="is-focus">∅</span> and <span class="is-evidence">{ ε }</span> are languages. Count how many strings each one holds.',
        more: 'Analogy: a language is a club\'s membership list. ∅ is a club with no members; { ε } has one member, the empty string.',
        predict: {
          prompt: 'How many strings are in ∅ and in { ε }?',
          options: ['0 and 0', '0 and 1', '1 and 1', '1 and 0'],
          correct: 1,
          explain: '∅ has no strings; { ε } has exactly one string, the empty one.',
          wrong: {
            0: '{ ε } is not empty: it holds one member, the string ε.',
            2: '∅ is the empty set; it has no members at all, not even ε.',
            3: 'Swapped: ∅ is the one with zero strings.',
          },
        },
      },
      {
        title: "Exam card: alphabet, string, language",
        board: board(exam({
          ask: '“Differentiate ε, ∅ and { ε }.” / MCQ on Σ, |w|, L* (Lecture 02 p. 3)',
          recipe: ['Σ: finite, non-empty set of symbols.', 'String: finite row from Σ; |s| its length.', 'ε: the string of length 0; ε ∉ Σ.', 'Language: any set of strings over Σ.', 'Count strings: ∅ = 0, { ε } = 1.'],
          layout: table(['Object', 'Kind', 'Strings'], [['ε', 'a string', '(it is one string)'], ['∅', 'a language', '0'], ['{ ε }', 'a language', '1']]),
          traps: ['Treating ε, ∅ and { ε } as the same.', 'Putting ε inside Σ.', 'Thinking Σ* contains an infinitely long string.'],
        })),
        caption: 'Ask <span class="is-evidence">how many strings</span> each object holds. That one question separates ε, ∅ and { ε }.',
      },
      // ---- 7 operators
      {
        title: "Three core operators",
        board: board(table(['Operator', 'Regex', 'Language', 'Read as'], [
          ['Union', '<code>a | b</code>', '{ a, b }', 'or'],
          ['Concatenation', '<code>a b</code>', '{ ab }', 'then'],
          ['Kleene star', '<code class="is-focus">a*</code>', '{ <span class="is-evidence">ε</span>, a, aa, … }', 'zero or more'],
        ])),
        caption: 'Star allows <span class="is-evidence">zero repeats</span>, so its set starts with ε. <span class="is-focus">a*</span> is therefore never empty and always contains ε.',
        more: 'A regex is a club\'s membership rule: a short, finite rule naming a possibly infinite set (Lecture 02 p. 5). Analogy for the operators: tea or coffee; tea then biscuit; as many cups as you like, including none.',
      },
      {
        title: "Concatenation of languages",
        board: board(
          p('L₁ = { a, b, c, d } · L₂ = { 1, 2 }'),
          tiles([['a1', 'is-evidence'], ['b1', ''], ['c1', ''], ['d1', ''], ['a2', ''], ['b2', ''], ['c2', ''], ['d2', '']]),
          p(span('|L₁L₂|', 'is-focus') + ' = ' + span('8', 'is-hidden') + ' · L₁ ∪ L₂ = { a, b, c, d, 1, 2 }'),
        ),
        caption: 'Each string of L₁ is glued to <span class="is-evidence">each string of L₂</span>. Count the results to get the size of <span class="is-focus">L₁L₂</span>.',
        predict: {
          prompt: 'How many strings are in L₁L₂? Type a number.',
          answer: '8',
          explain: '4 first choices × 2 second choices = 8 (Lecture 02 p. 9).',
        },
      },
      {
        title: "L* vs L⁺",
        board: board(
          p('L = { a, b }'),
          p(code('L*') + ' = { ' + span('ε', 'is-hidden') + ', a, b, aa, ab, … } · zero or more'),
          p(code('L⁺', 'is-focus') + ' = { a, b, aa, ab, … } · one or more'),
        ),
        caption: 'L* allows <span class="is-evidence">zero pieces</span> while L⁺ needs at least one. Decide which set gets ε.',
        predict: {
          prompt: 'L = { a, b }. Which contains ε?',
          options: ['L* only', 'L⁺ only', 'Both', 'Neither'],
          correct: 0,
          explain: 'Choosing zero pieces gives ε, which L* allows and L⁺ does not (L⁺ has ε only if L itself has ε).',
          wrong: {
            1: 'L⁺ needs at least one piece from L, and neither a nor b is empty.',
            2: 'L⁺ excludes ε here because L = { a, b } does not contain ε.',
            3: 'L* always contains ε: that is the zero-pieces case.',
          },
        },
      },
      {
        title: "Exam card: core operators",
        board: board(exam({
          ask: 'MCQ: “Which language contains ε?” and “Find L₁L₂” (Lecture 02 pp. 8–9)',
          recipe: ['| = union: everything in either.', 'Side by side = concatenation: every s₁ glued to every s₂.', '* = zero or more: always contains ε.', '⁺ = one or more: r⁺ = r r*.', 'Count |L₁L₂| as |L₁| × |L₂| when all products differ.'],
          layout: p(code('L₁L₂ = {a1, a2, b1, b2, c1, c2, d1, d2}')),
          traps: ['Saying L* lacks ε.', 'Saying L⁺ always lacks ε (it has ε when L does).', 'Reading concatenation as union.'],
        })),
        caption: 'The <span class="is-evidence">only difference between L* and L⁺ is ε</span>. Lecture 02 calls it the most common slip in the course.',
      },
      // ---- 8 precedence
      {
        title: "Precedence: star, then concatenation, then union",
        board: board(
          flow([['1 · *', 'is-evidence'], ['2 · concatenation', ''], ['3 · |', '']]),
          p(code('ab*|c', 'is-focus') + ' = ' + span('(a(b*))|c', 'is-hidden')),
          p('= { c, a, ab, abb, … }'),
        ),
        caption: 'The <span class="is-evidence">star binds tightest</span>, so it grabs only b. Concatenation comes next and union is applied last.',
        more: 'Like arithmetic: powers before ×, × before +. 2 × 3² is 18, not 36.',
        predict: {
          prompt: 'Add the brackets back to <code>ab*|c</code>.',
          answer: ['(a(b*))|c', '(a(b*))|(c)', '(a(b)*)|(c)', '(a(b)*)|c', '(ab*)|c', '(ab*)|(c)'],
          explain: 'Star first: b*. Then concatenation: a(b*). Union last: (a(b*)) | (c) (Lecture 02 p. 7).',
        },
      },
      {
        title: "ab* is not (ab)*",
        board: board(table(['Regex', 'Language', 'abab?'], [
          ['<code class="is-focus">ab*</code>', '{ a, ab, abb, … }', '<span class="is-hidden">no</span>'],
          ['<code>(ab)*</code>', '{ ε, ab, abab, … }', 'yes'],
        ])),
        caption: 'In <span class="is-focus">ab*</span> the star touches only the b. Test whether abab fits one a followed by b’s.',
        predict: {
          prompt: 'Does <code>ab*</code> match <code>abab</code>?',
          options: ['Yes', 'No'],
          correct: 1,
          explain: 'ab* is one a then b’s; the second a in abab breaks it. Repeating the pair needs (ab)*.',
          wrong: { 0: 'That reading is (ab)*. In ab* the star covers only b, so after the first a no second a may appear.' },
        },
      },
      {
        title: "a|b* vs (a|b)*; starts and ends with a",
        board: board(
          table(['Regex', 'Meaning', 'ab?'], [
            ['<code>a|b*</code>', 'a alone, or a run of b’s', 'no'],
            ['<code>(a|b)*</code>', 'every string of a’s and b’s', 'yes'],
            ['<code>a(a|b)*</code>', 'starts with a', 'yes'],
            ['<code class="is-focus">' + '<span class="is-hidden">(a|b)*a</span>' + '</code>', 'ends with a', 'no'],
          ]),
        ),
        caption: 'Brackets decide what the star repeats: <span class="is-evidence">(a|b)*</span> means anything. Put the fixed a where the description says, then fill anything with (a|b)*.',
        predict: {
          prompt: 'Over Σ = {a, b}, write the regex for strings that <strong>end</strong> with a.',
          answer: ['(a|b)*a', '(b|a)*a', '(a+b)*a', '(b+a)*a'],
          explain: 'Anything, then a final a: (a|b)*a. It holds a, ba, aba but not ε, ab or bb (Lecture 02 p. 10).',
        },
      },
      {
        title: "Exam card: reading and writing a regex",
        board: board(exam({
          ask: '“Describe the language L and write the corresponding regular expression.” (Contest 1 Q2, 6 marks with the DFA part; answer a*)',
          recipe: ['List 3–4 strings that must be in and 2–3 that must not. Ask: is ε in?', 'Write the fixed part literally (start, end, required symbol).', 'Fill “anything” with (a|b)*.', 'Use ⁺ or xx* for “one or more”, ? for optional.', 'Bracket by precedence: * > concatenation > |.', 'Test every listed string.'],
          layout: p(code('ends with a: (a|b)*a') + ' · ' + code('starts with a: a(a|b)*')),
          traps: ['Reading ab* as (ab)*.', 'Writing a|b* for “any string of a and b”.', 'Forgetting to test ε.'],
        })),
        caption: 'Precedence is <span class="is-evidence">star, concatenation, union</span>. When in doubt, add the brackets back and test ε.',
      },
      // ---- 9 shorthand and definitions
      {
        title: "Shorthand operators",
        board: board(table(['Shorthand', 'Means', 'Read as'], [
          ['<code>r⁺</code>', '<code>r r*</code>', 'one or more'],
          ['<code class="is-focus">r?</code>', '<span>r | ε</span>', 'optional'],
          ['<code>[abc]</code>', '<code>a | b | c</code>', 'one of these'],
          ['<code>[a-z]</code>', '<code>a | b | … | z</code>', 'a range'],
          ['<code>[^abc]</code>', 'any symbol of Σ except a, b, c', 'negated class'],
          ['<code>.</code>', 'any one character', 'dot'],
          ['<code>r{m,n}</code>', 'm to n copies of r', 'count'],
        ])),
        caption: 'Every shorthand <span class="is-evidence">expands into the three core operators</span>. Shorthand saves typing but adds zero power.',
      },
      {
        title: "Two meanings of +",
        board: board(side(
          p(code('a + b', 'is-focus') + '<br>between two things = union (older notation): (a+b)* = (a|b)*'),
          p(code('a⁺', 'is-evidence') + ' or Lex <code>a+</code><br>after one thing = one or more: a a*'),
        )),
        caption: 'A <span class="is-focus">+ between</span> two expressions is union, as in her (a+b)*abb. A <span class="is-evidence">raised or trailing +</span> means one or more.',
      },
      {
        title: "Regular definitions",
        board: board(
          '<pre>letter → A | B | … | Z | a | b | … | z\ndigit  → 0 | 1 | … | 9\nid     → letter ( letter | digit )*</pre>',
          p('Each name may use only names defined <strong>above</strong> it.'),
          p(code("paren → '(' paren ')'", 'is-focus') + ' · breaks the rule at: ' + span('paren', 'is-hidden')),
        ),
        caption: 'Each name may use only <span class="is-evidence">earlier names</span>. Check which name the <span class="is-focus">paren</span> line uses on its own right side.',
        more: 'Like saving phone contacts: save "letter" once, then reuse the name. Lecture 03 p. 16: "The moment you need recursion, you have left the regular languages."',
        predict: {
          prompt: 'Type the name that makes <code>paren → \'(\' paren \')\'</code> an invalid regular definition.',
          answer: ['paren'],
          explain: 'paren uses itself, which is recursion. Balanced brackets need a grammar, not a regex.',
        },
      },
      {
        title: "Exam card: shorthand and definitions",
        board: board(exam({
          ask: '“Write regular definitions for …” (Lecture 03 pp. 16–17; Mid-Sem A Q2 in Lex shorthand)',
          recipe: ['Define the smallest names first (letter, digit).', 'Build bigger names only from earlier ones.', 'Use ? for optional parts, ⁺ for required repeats.', 'Never let a name use itself.'],
          layout: '<pre>d₁ → r₁\nd₂ → r₂   (r₂ may use d₁)\n⋮\ndₙ → rₙ   (rₙ uses d₁ … dₙ₋₁)</pre>',
          traps: ['Writing a recursive definition.', 'Reading a+b as one-or-more in formal notation.', 'Thinking shorthand adds power.'],
        })),
        caption: 'Shorthand expands, as in <span class="is-evidence">r⁺ = r r*</span> and r? = r | ε. Definitions look only backwards, never at themselves.',
      },
      // ---- 10 token classes
      {
        title: "Token classes",
        board: board(
          table(['Class', 'Examples', 'Pattern or list'], [
            ['Keywords', '<code>if then else</code>', 'fixed, reserved list'],
            ['Identifiers', '<code>x1 y newval</code>', '<code>letter(letter|digit)*</code>'],
            ['Literals', '<code class="is-focus">3.5</code> <code>12</code> <code>6E4</code>', '<span>num</span>'],
            ['Operators', '<code>&lt;= + =</code>', '<code>relop → &lt; | &lt;= | = | &lt;&gt; | &gt; | &gt;=</code>'],
            ['Delimiters', '<code>; ( ) {</code>', 'one character each'],
            ['Whitespace', 'blank tab newline', '<code>ws → delim⁺</code>, discarded'],
          ]),
          p('Line (new example, after Lecture 03 p. 30): ' + code('if x1 &lt;= 3.5 then y')),
        ),
        caption: 'Every lexer recognises the same families: <span class="is-evidence">keywords, identifiers, literals, operators, delimiters</span>. Whitespace is matched only to be thrown away.',
      },
      {
        title: "Keyword or identifier?",
        board: board(
          tiles([['if', 'is-focus'], ['x1', ''], ['&lt;=', ''], ['3.5', ''], ['then', ''], ['y', '']]),
          p('<code>if</code> matches the keyword rule <em>and</em> <code class="is-evidence">letter(letter|digit)*</code>'),
          p('Result: ' + span('keyword if', 'is-hidden')),
        ),
        caption: '<span class="is-focus">if</span> fits the <span class="is-evidence">identifier pattern</span> as well as the keyword rule. A tie needs a priority rule.',
        predict: {
          prompt: 'What does the lexer return for <code>if</code>, keywords being reserved?',
          options: ['Keyword if', 'id, because it matches letter(letter|digit)*', 'An error, because two rules match'],
          correct: 0,
          explain: 'Keywords are reserved and their rules are listed first, so the earlier rule wins (Lecture 03 p. 20).',
          wrong: {
            1: 'Matching the id pattern is not enough: the keyword rule matches the same two characters and is listed first.',
            2: 'Two matching rules are a priority question, not an error; rule order settles it.',
          },
        },
      },
      {
        title: "Longest match and relop",
        board: board(
          tiles([['a', ''], ['&lt;=', 'is-focus'], ['b', '']]),
          p('On <code class="is-evidence">&lt;</code>, peek at the next character: <code>=</code> follows, so <code>&lt;=</code> is one token'),
          p('Tokens in a&lt;=b: ' + span('3', 'is-hidden') + ' · ⟨relop, LE⟩ · six lexemes share relop: LT LE EQ NE GT GE · <code>iffy</code> = one id (4 characters beat 2)'),
        ),
        caption: 'After <span class="is-evidence">&lt;</span> the lexer sees =, so it takes the longer lexeme. <span class="is-focus">&lt;=</span> becomes one relop token with attribute LE.',
        predict: {
          prompt: 'How many tokens does <code>a&lt;=b</code> produce? Type a number.',
          answer: '3',
          explain: 'id, relop (LE), id. Longest match keeps <= as one token.',
        },
      },
      {
        title: "Exam card: token table for a line",
        board: board(exam({
          ask: '“Identify the lexemes and tokens in …” (Lecture 03 pp. 19–23, 30)',
          recipe: ['Scan left to right; take the longest lexeme at each point.', 'Keywords before identifiers (reserved).', 'Skip whitespace and comments.', 'Write Lexeme | Token | Attribute.'],
          layout: table(['Lexeme', 'Token', 'Attribute'], [
            ['if', 'if', '–'], ['x1', 'id', 'pointer to entry'], ['&lt;=', 'relop', 'LE'], ['3.5', 'num', '3.5'], ['then', 'then', '–'], ['y', 'id', 'pointer to entry'],
          ]),
          traps: ['Tagging if as an identifier.', 'Splitting &lt;= into &lt; and =.', 'Splitting iffy into if and fy.'],
        })),
        caption: '<span class="is-evidence">Longest match</span> decides where a lexeme ends, and rule order breaks ties. The table has one row per lexeme.',
      },
      // ---- 11 id and num
      {
        title: "Build and test id",
        board: board(
          '<pre>letter → [A-Za-z]\ndigit  → [0-9]\nid     → letter ( letter | digit )*</pre>',
          table(['Test', 'First character a letter?', 'Rest letters/digits?', 'Match'], [
            ['<code>count2</code>', 'c ✓', 'ount2 ✓', '✓'],
            ['<code class="is-focus">2x</code>', '<span class="is-clash">2 ✗</span>', '—', '<span class="is-hidden">✗</span>'],
            ['<code>new@val</code>', 'n ✓', '<span class="is-clash">@ ✗</span>', '✗'],
          ]),
        ),
        caption: 'The first character of <span class="is-focus">2x</span> is <span class="is-evidence">a digit</span>. Decide whether id can start that way.',
        predict: {
          prompt: 'Does <code>2x</code> match <code>letter(letter|digit)*</code>?',
          options: ['Yes', 'No'],
          correct: 1,
          explain: 'id must start with a letter; 2 is a digit, so 2x fails at the first character.',
          wrong: { 0: 'The digit option is only inside the star, which comes after the first letter. Position 1 must be a letter.' },
        },
      },
      {
        title: "Build num from named pieces",
        board: board('<pre>digits       → digit⁺\nopt-fraction → ( . digits )?\nopt-exponent → ( E ( + | - )? digits )?\nnum          → digits opt-fraction opt-exponent</pre>',
          p('<span class="is-focus">1</span><span class="is-evidence">.5</span><span class="is-done">E-3</span> = digits · fraction · exponent')),
        caption: 'Each optional part gets a <span class="is-evidence">question mark</span>, but inside it the digits are required. <span class="is-focus">digits</span> comes first and is never optional.',
        more: 'Lecture 03 p. 17. Written out in one line: digit⁺ ( . digit⁺ )? ( E (+|-)? digit⁺ )?',
      },
      {
        title: "Test num: matches and near misses",
        board: board(table(['Lexeme', 'Match?', 'Deciding piece'], [
          ['<code>12</code>', '✓', 'digits only'],
          ['<code>3.14</code>', '✓', 'fraction with digits'],
          ['<code>6E4</code>', '✓', 'exponent, no sign'],
          ['<code>1.5E-3</code>', '✓', 'all three parts'],
          ['<code class="is-focus">12.</code>', '<span class="is-hidden">✗</span>', '<span class="is-evidence">dot with no digits after it</span>'],
          ['<code>.5</code>', '✗', 'no leading digits'],
          ['<code>1E</code>', '✗', 'E with no digits after it'],
        ])),
        caption: 'In <span class="is-focus">12</span>, the dot is followed by <span class="is-evidence">nothing</span>. Check whether the optional fraction may stop after its dot.',
        predict: {
          prompt: 'Does <code>12.</code> match num?',
          options: ['Yes, the fraction is optional', 'No, a dot must be followed by digits'],
          correct: 1,
          explain: 'The ? makes the whole “. digits” group optional, but once the dot appears, its digits are required (Lecture 03 p. 21).',
          wrong: { 0: 'Optional means take all of ( . digits ) or none of it. 12. takes the dot without the digits.' },
        },
      },
      {
        title: "Exam card: id and num",
        board: board(exam({
          ask: '“Regular Expression for num: matches positive numbers, including integers and optional decimal fractions.” (Mid-Sem Set A Q2, TEST ITEM 1)',
          recipe: ['Name the pieces: letter, digit, digits.', 'Assemble with ( … )? for optional parts.', 'Test 3 strings that match.', 'Test the near misses .5, 12., 1E.'],
          layout: '<pre>id  → letter ( letter | digit )*\nnum → digit⁺ ( . digit⁺ )? ( E ( + | - )? digit⁺ )?\nLex: num   [0-9]+(\\.[0-9]+)?</pre>',
          traps: ['Writing ( . digit* )? so 12. matches.', 'Making the leading digits optional so .5 matches.', 'Forgetting the escape \\. in Lex.'],
        })),
        caption: 'Name the pieces, assemble, then <span class="is-evidence">test a match and a near miss</span>. The mid-sem asked for exactly this num in Lex.',
      },
      // ---- 12 properties
      {
        title: "Closure properties",
        board: board(table(['Operation', 'Regex symbol', 'Still regular?'], [
          ['Union L₁ ∪ L₂', '<code>r₁ | r₂</code>', 'yes'],
          ['Concatenation L₁L₂', '<code>r₁ r₂</code>', 'yes'],
          ['Star L*', '<code>r*</code>', 'yes'],
          ['<span class="is-focus">Intersection L₁ ∩ L₂</span>', '<span class="is-evidence">none</span>', '<span>yes</span>'],
          ['Complement Σ* − L', 'none', 'yes'],
        ])),
        caption: 'Intersection has <span class="is-evidence">no regex symbol</span>. Decide whether that stops the <span class="is-focus">intersection</span> of two regular languages from being regular.',
      },
      {
        title: "Algebraic laws",
        board: board(table(['Law', 'Name'], [
          ['<code>r | s = s | r</code>', 'union is commutative'],
          ['<code>r(s | t) = rs | rt</code>', 'concatenation distributes over union'],
          ['<code>εr = rε = r</code>', 'ε is the identity'],
          ['<code>(r*)* = r*</code> · <code>r*r* = r*</code>', 'star is idempotent'],
          ['<code>(r | ε)* = r*</code>', 'star already includes ε'],
          ['<code class="is-focus">rs = sr ?</code>', '<span class="is-hidden">NOT a law</span>'],
        ])),
        caption: 'Union may swap its sides, as the <span class="is-evidence">first law</span> shows. Decide whether concatenation may swap too.',
        predict: {
          prompt: 'Is <code>ab = ba</code>?',
          options: ['Yes, like r | s = s | r', 'No, concatenation is not commutative'],
          correct: 1,
          explain: 'ab and ba are different strings, so rs ≠ sr (Lecture 03 p. 26).',
          wrong: { 0: 'Commutativity holds for | only. The strings ab and ba differ in their first symbol.' },
        },
      },
      {
        title: "One more equivalence, and the limit",
        board: board(
          p(code('(a|b)* = (a*b*)*') + ' (new example, checked by brute force to length 7): <code>abba</code> = (ab)(b)(a)'),
          p('<code class="is-focus">aⁿbⁿ</code>: aaabbb · balanced: ((())) → need an <span class="is-evidence">unbounded count</span>'),
          p('Regular? <span class="is-clash">no</span> → needs a grammar and a stack (CFG, PDA) → the parser'),
        ),
        caption: 'Matching n a’s with n b’s needs an <span class="is-evidence">unbounded count</span>. A finite automaton has no counter, so <span class="is-focus">aⁿbⁿ</span> is not regular.',
        more: 'Analogy: a finite automaton is a turnstile. It knows its current state but cannot count how many people went through (Lecture 03 p. 27).',
      },
      {
        title: "Exam card: properties and limits",
        board: board(exam({
          ask: 'True/false or MCQ: “Regular languages are closed under …”, “rs = sr?”, “Is aⁿbⁿ regular?” (Lecture 03 pp. 25–27)',
          recipe: ['Closed under ∪, concatenation, *, ∩, complement.', 'Equivalent = same language.', 'Check a law with one counterexample string.', 'Unbounded counting → not regular → CFG + PDA.'],
          layout: p(code('rs ≠ sr') + ' · ' + code('(r*)* = r*') + ' · ' + code('r(s|t) = rs|rt')),
          traps: ['Thinking ∩ or complement leave the regular languages.', 'Treating concatenation as commutative.', 'Writing a regex for aⁿbⁿ such as a*b*.'],
        })),
        caption: 'One <span class="is-evidence">counterexample string</span> settles a law, as ab vs ba does. Counting without a bound marks the edge of the regular languages.',
      },
      // ---- 13 hierarchy
      {
        title: "The Chomsky hierarchy",
        board: board(table(['Type', 'Language class', 'Machine', 'Compiler phase'], [
          ['3', 'Regular', 'Finite automaton (DFA/NFA)', 'Lexical analysis'],
          ['<span class="is-focus">2</span>', 'Context-free', '<span class="is-hidden">Pushdown automaton</span>', 'Syntax analysis'],
          ['1', 'Context-sensitive', 'Linear-bounded automaton', 'mentioned only'],
          ['0', 'Recursively enumerable', 'Turing machine', 'computability limits'],
        ]), p('Regular ⊂ Context-free ⊂ Context-sensitive ⊂ Recursively enumerable · <code class="is-evidence">aⁿbⁿ</code> is type 2, not type 3')),
        caption: '<span class="is-evidence">aⁿbⁿ</span> needs a stack, so it sits in type 2. Name the machine that adds a stack to a finite automaton.',
        more: 'Analogy: nested rings of machine power. Each ring holds every language of the rings inside it (Lecture 03 pp. 6–7).',
        predict: {
          prompt: 'Type the machine that recognises Type 2 (context-free) languages.',
          answer: ['pda', 'pushdown automaton', 'pushdown automata', 'push down automaton', 'push-down automaton'],
          ignoreCase: true,
          explain: 'A pushdown automaton: a finite automaton plus a stack. The parser works at this level.',
        },
      },
      {
        title: "Exam card: hierarchy",
        board: board(exam({
          ask: 'MCQ: “Regular languages are recognised by … and used in …” (Lecture 03 p. 6)',
          recipe: ['Type 3 regular ↔ finite automaton ↔ lexer.', 'Type 2 context-free ↔ PDA ↔ parser.', 'Type 1 context-sensitive ↔ LBA.', 'Type 0 recursively enumerable ↔ Turing machine.', 'Each type is a strict subset of the next.'],
          layout: p(code('Regular ⊂ CF ⊂ CS ⊂ RE')),
          traps: ['Numbering backwards (regular is Type 3, not Type 0).', 'Giving the parser a finite automaton.', 'Saying a context-free language is never regular (every regular language is also context-free).'],
        })),
        caption: 'Match <span class="is-evidence">type, machine and phase</span> in one row each. Type 3 is the smallest ring.',
      },
      // ---- 14 hook solved
      {
        title: "The hook, solved in exam layout",
        board: board(
          p('<strong>(a) 3 marks</strong>'),
          table(['Lexeme', 'Token', 'Attribute'], [
            ['newval', 'id', 'pointer → entry 1'], ['=', 'assign', '–'], ['oldval', 'id', 'pointer → entry 2'], ['+', 'add', '–'], ['12', 'num', '12'],
          ]),
          p('<strong>(b) 4 marks</strong>'),
          '<pre class="is-focus">letter       → A | … | Z | a | … | z\ndigit        → 0 | 1 | … | 9\nid           → letter ( letter | digit )*\ndigits       → digit⁺\nopt-fraction → ( . digits )?\nopt-exponent → ( E ( + | - )? digits )?\nnum          → digits opt-fraction opt-exponent</pre>',
          p('<strong>(c) 3 marks</strong> · <code>new@val = 1</code> → lexical (@ matches no pattern) · missing <code>;</code> → syntax (order breaks the grammar) · int + array → semantic (type error)'),
        ),
        caption: 'Each answer reuses one <span class="is-evidence">exam card</span> from this lesson. Write the <span class="is-focus">table, the definitions and three phase-plus-reason lines</span>.',
        more: 'Marks (practice): (a) 1 for five lexemes with spaces dropped, 1 for token names, 1 for attributes. (b) 1 letter/digit, 1 id, 1 fraction and exponent pieces, 1 num assembled. (c) 1 per line, phase plus reason.',
      },
      // ---- 15 recap
      {
        title: "Recap: what to write",
        board: board('<div class="callout callout--exam"><p class="callout-label is-focus">Write these from memory</p><ol>' +
          '<li>Lexical → Syntax → Semantic | ICG → Optimizer → Code generator, plus symbol table and error handler.</li>' +
          '<li>Bad character → lexical · bad order → syntax · bad type → semantic.</li>' +
          '<li>Lexer: characters → ⟨token, attribute⟩; drops spaces and comments; no grammar checks.</li>' +
          '<li>ε has length 0 and ε ∉ Σ · ∅ has 0 strings · { ε } has 1 · L* has ε, L⁺ not (unless L has ε).</li>' +
          '<li>* &gt; concatenation &gt; | · id → letter(letter|digit)* · num → digit⁺(.digit⁺)?(E(+|-)?digit⁺)?</li>' +
          '<li>Closed under ∪, ·, *, ∩, complement · rs ≠ sr · aⁿbⁿ not regular · Type 3 FA, 2 PDA, 1 LBA, 0 TM.</li></ol></div>'),
        caption: 'These <span class="is-evidence">six lines</span> cover every Block 01 syllabus topic. Next, practise each one without the board.',
      },
    ],
    checks: [
      {
        skill: "Order the six phases",
        step: 8,
        prompt: "Which sequence lists the compiler phases in order, with the front end first?",
        options: [
          "Lexical → Syntax → Semantic → Intermediate code → Optimizer → Code generator",
          "Syntax → Lexical → Semantic → Optimizer → Intermediate code → Code generator",
          "Lexical → Semantic → Syntax → Intermediate code → Code generator → Optimizer",
          "Lexical → Syntax → Intermediate code → Semantic → Optimizer → Code generator",
        ],
        correct: 0,
        feedback: "The lexer must make tokens before the parser can group them, and meaning is checked on the tree before intermediate code is made. The optimizer works on intermediate code before code generation.",
      },
      {
        skill: "Front end vs back end",
        step: 7,
        prompt: "Select every phase that belongs to the front end (analysis).",
        options: ["Lexical analyzer", "Syntax analyzer", "Semantic analyzer", "Code optimizer", "Symbol table"],
        correct: [0, 1, 2],
        feedback: "The front end is the first three phases, which understand the source. The optimizer is back end (phase 5), and the symbol table is a helper shared by all six.",
      },
      {
        skill: "Phase for a type error",
        step: 10,
        prompt: "<code>int x; x = \"hi\";</code> Which phase rejects this program?",
        options: ["Lexical analyzer: \"hi\" is not a number", "Syntax analyzer: the statement is wrong", "Semantic analyzer: a string cannot be stored in an int", "Code generator: there is no instruction for it"],
        correct: 2,
        feedback: "Every token is valid and the statement is grammatical, so it parses. Storing a string in an int is a type error, caught by the semantic analyzer (Lecture 01 p. 20).",
      },
      {
        skill: "Phase for a bad character or missing symbol",
        step: 9,
        prompt: "Match each error: (i) <code>tot#al = 1;</code> (ii) <code>a = (b + 2;</code>. Which pair is right?",
        options: ["(i) lexical, (ii) syntax", "(i) syntax, (ii) syntax", "(i) lexical, (ii) semantic", "(i) semantic, (ii) lexical"],
        correct: 0,
        feedback: "# matches no token pattern, so (i) fails in the lexer. In (ii) every token is valid but the missing ) breaks the grammar, a syntax error.",
      },
      {
        skill: "What the lexer does not do",
        step: 13,
        prompt: "Which of these is NOT a job of the lexical analyzer?",
        options: ["Discard whitespace and comments", "Enter identifiers in the symbol table", "Check that tokens appear in a grammatical order", "Report an illegal character"],
        correct: 2,
        feedback: "Order is grammar, which is the parser's job. The lexer only checks that each piece matches a token pattern.",
      },
      {
        skill: "Token vs lexeme vs attribute",
        step: 15,
        prompt: "In <code>count = count + 1</code>, the lexer returns ⟨id, 1⟩ for the first <code>count</code>. Which statement is right?",
        options: ["id is the lexeme and count is the token", "count is the lexeme, id is the token, 1 points to its symbol-table entry", "1 is the value of count", "The second count gets a new entry, 2"],
        correct: 1,
        feedback: "The lexeme is the matched text, the token is the class name, and an identifier's attribute is a symbol-table pointer. Both counts share entry 1.",
      },
      {
        skill: "ε, ∅ and { ε }",
        step: 21,
        prompt: "Which statement is true?",
        options: ["∅ and { ε } are the same language", "{ ε } contains exactly one string", "ε is a symbol of every alphabet", "∅ contains ε"],
        correct: 1,
        feedback: "{ ε } holds one string, the empty one. ∅ holds none, and ε is a string of length 0, never a symbol of Σ.",
      },
      {
        skill: "Σ* is infinite, its strings are not",
        step: 20,
        prompt: "Σ = { 0, 1 }. Which statement about Σ* is correct?",
        options: ["Σ* contains some infinitely long strings", "Σ* is infinite, and every string in it is finite", "Σ* does not contain ε", "Σ* = Σ²"],
        correct: 1,
        feedback: "Σ* lists strings of every finite length, starting with ε. The set never ends, but each member is a finite row.",
      },
      {
        skill: "L* vs L⁺",
        step: 25,
        prompt: "L = { ab }. Which string is in L* but not in L⁺?",
        options: ["ab", "abab", "ε", "a"],
        correct: 2,
        feedback: "ε comes from choosing zero pieces, which only L* allows. ab and abab are in both, and a is in neither.",
      },
      {
        skill: "Concatenate two languages",
        step: 24,
        prompt: "L₁ = { x, y } and L₂ = { 0, 1, 2 }. How many strings are in L₁L₂? Type a number.",
        correct: "6",
        feedback: "Every string of L₁ is glued to every string of L₂: 2 × 3 = 6 (x0, x1, x2, y0, y1, y2).",
      },
      {
        skill: "Read precedence",
        step: 28,
        prompt: "Select every string matched by <code>ab*|c</code>.",
        options: ["a", "abb", "c", "abab", "ac"],
        correct: [0, 1, 2],
        feedback: "ab*|c = (a(b*))|c: one a followed by b's, or a lone c. abab needs (ab)*, and ac mixes both sides of the union.",
      },
      {
        skill: "Write a regex from a description",
        step: 29,
        prompt: "Over Σ = { a, b }, write a regex for all strings that <strong>start</strong> with b.",
        correct: ["b(a|b)*", "b(b|a)*", "b(a+b)*", "b(b+a)*"],
        feedback: "Write the fixed b first, then fill 'anything' with (a|b)*. It accepts b, ba, bab and rejects ε and ab.",
        help: "<p>Lecture 02 p. 10 writes 'starts with a' as <code>a(a|b)*</code>.</p>",
      },
      {
        skill: "Expand shorthand",
        step: 31,
        prompt: "Which expansion is correct?",
        options: ["r⁺ = r*", "r? = r | ε", "[^abc] = a | b | c", "[a-c] = a | c"],
        correct: 1,
        feedback: "r? means optional, r or nothing. r⁺ = r r* (no ε unless r has it), [^abc] means anything except a, b, c, and [a-c] includes b.",
      },
      {
        skill: "Valid regular definitions",
        step: 33,
        prompt: "Which list is a valid set of regular definitions?",
        options: [
          "digit → 0|…|9 · num → digit num",
          "num → digit⁺ · digit → 0|…|9",
          "digit → 0|…|9 · digits → digit⁺ · num → digits ( . digits )?",
          "list → list , digit | digit",
        ],
        correct: 2,
        feedback: "Each name may use only names defined above it. The first and last are recursive, and the second uses digit before defining it.",
      },
      {
        skill: "Keyword vs identifier",
        step: 36,
        prompt: "Keywords are reserved and listed first. What does the lexer return for <code>then</code> and for <code>thenx</code>?",
        options: ["keyword then, and keyword then followed by id x", "keyword then, and one id", "id for both", "keyword then for both"],
        correct: 1,
        feedback: "then ties between the keyword and id rules, and the earlier keyword rule wins. For thenx the id rule matches 5 characters, and the longest match wins.",
      },
      {
        skill: "Longest match and relop",
        step: 37,
        prompt: "How many tokens does <code>x&gt;=10;</code> produce? Type a number.",
        correct: "4",
        feedback: "id, relop (GE), num, semicolon. >= is one relop token by longest match.",
      },
      {
        skill: "Test the num pattern",
        step: 41,
        prompt: "<code>num → digit⁺ ( . digit⁺ )? ( E (+|-)? digit⁺ )?</code>. Select every lexeme it matches.",
        options: ["12", "3.14", ".5", "12.", "6E4", "1E", "1.5E-3"],
        correct: [0, 1, 4, 6],
        feedback: ".5 lacks the leading digits, 12. has a dot with no digits after it, and 1E has an E with no digits after it.",
      },
      {
        skill: "Properties, limits and hierarchy",
        step: 45,
        prompt: "Select every true statement.",
        options: [
          "The intersection of two regular languages is regular",
          "rs = sr for all regular expressions",
          "{ aⁿbⁿ | n ≥ 0 } is regular",
          "Type 2 (context-free) languages are recognised by pushdown automata",
          "(a|b)* = (a*b*)*",
        ],
        correct: [0, 3, 4],
        feedback: "Regular languages are closed under ∩. Concatenation is not commutative (ab ≠ ba). aⁿbⁿ needs an unbounded count, so it needs a PDA, the Type 2 machine. (a|b)* = (a*b*)* holds.",
      },
    ],
    paper: {
      prompt: '<p>On a blank page, without the walkthrough. Treat <code>=</code> as the assignment token, and assume keywords are reserved.</p>' +
        '<ol><li>List each lexeme of <code>if count2 &gt;= 10 then total = total + 2.5E1 ;</code> with its token and attribute. <em>(3)</em></li>' +
        '<li>Write regular definitions for <code>id</code> (a letter or underscore first, then letters, digits or underscores) and for an unsigned <code>num</code> with optional fraction and optional signed exponent. State whether <code>2.</code>, <code>.25</code> and <code>25E-1</code> match your num. <em>(4)</em></li>' +
        '<li>Name the phase that catches each error, with a reason: (i) <code>total# = 1;</code> (ii) <code>total = (price + 2;</code> (iii) <code>int n; n = "hi";</code> <em>(3)</em></li></ol>',
      solution: '<p><strong>10 practice marks.</strong> New example, built on Lecture 03 pp. 17–22 and Lecture 01 p. 20.</p>' +
        '<p><strong>1 · Token table (3 marks)</strong></p>' +
        table(['Lexeme', 'Token', 'Attribute'], [
          ['if', 'if', '–'], ['count2', 'id', 'pointer → entry 1'], ['&gt;=', 'relop', 'GE'], ['10', 'num', '10'],
          ['then', 'then', '–'], ['total', 'id', 'pointer → entry 2'], ['=', 'assign', '–'], ['total', 'id', 'pointer → entry 2 (same entry)'],
          ['+', 'add', '–'], ['2.5E1', 'num', '2.5E1 (= 25)'], [';', 'semi', '–'],
        ]) +
        '<p>1 mark: eleven lexemes, spaces dropped, &gt;= kept as one token. 1 mark: if and then as keywords, the rest correctly classed. 1 mark: attributes, including the same entry for both totals.</p>' +
        '<p><strong>2 · Regular definitions (4 marks)</strong></p>' +
        '<pre>letter       → A | … | Z | a | … | z | _\ndigit        → 0 | 1 | … | 9\nid           → letter ( letter | digit )*\ndigits       → digit⁺\nopt-fraction → ( . digits )?\nopt-exponent → ( E ( + | - )? digits )?\nnum          → digits opt-fraction opt-exponent</pre>' +
        '<p>1 mark: letter (with _) and digit defined first. 1 mark: id. 1 mark: fraction and exponent pieces with ? outside and digits required inside. 1 mark: <code>2.</code> ✗ (dot needs digits after it), <code>.25</code> ✗ (leading digits required), <code>25E-1</code> ✓.</p>' +
        '<p><strong>3 · Phases (3 marks)</strong></p>' +
        table(['Error', 'Phase', 'Reason'], [
          ['<code>total# = 1;</code>', 'Lexical', '# matches no token pattern'],
          ['<code>total = (price + 2;</code>', 'Syntax', 'tokens valid, missing ) breaks the grammar'],
          ['<code>int n; n = "hi";</code>', 'Semantic', 'grammatical, but a string stored in an int is a type error'],
        ]) +
        '<p>1 mark per line, phase and reason together.</p>',
    },
  };
})();
