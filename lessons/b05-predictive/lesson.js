(() => {
  "use strict";

  // Block 05 · Predictive parsing (LL(1)). Built fresh from blueprint.md (same folder);
  // lessons/04-predictive was not used. Authoring rules: research/ux-council/unified-spec.md §5 and §8.
  // Every FIRST/FOLLOW set, table cell and trace below was checked with assets/grammar-engine.js
  // (G.analyse, G.ll1Trace) and with an independent Python script that also runs the Lecture 11
  // panic-mode rules. See blueprint.md "Verification". Stack top is on the RIGHT, as she writes it.

  const board = (content) => '<div class="study-diagram">' + content + '</div>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((p) => '<div>' + p + '</div>').join('') + '</div>';
  const span = (cls, text) => '<span class="' + cls + '">' + text + '</span>';
  const code = (text, cls) => cls ? '<code class="' + cls + '">' + text + '</code>' : '<code>' + text + '</code>';
  const pre = (lines) => '<pre>' + lines.join('\n') + '</pre>';
  const flow = (items) => '<div class="study-flow">' + items.map(([text, cls]) =>
    '<span' + (cls ? ' class="' + cls + '"' : '') + '>' + text + '</span>').join('') + '</div>';
  // A cell is a string or [value, class].
  const td = (c, tag = 'td') => Array.isArray(c) ? '<' + tag + ' class="' + c[1] + '">' + c[0] + '</' + tag + '>'
    : '<' + tag + '>' + c + '</' + tag + '>';
  const table = (headers, rows) => '<table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(([head, ...cells]) => '<tr>' + td(head, 'th') + cells.map((c) => td(c)).join('') + '</tr>').join('') +
    '</tbody></table>';
  const callout = (kind, labelText, html) =>
    '<div class="callout callout--' + kind + '"><p class="callout-label">' + labelText + '</p>' + html + '</div>';
  const examCard = ({ question, recipe, layout, traps }) => side(
    callout('exam', 'Exam card', '<p>' + question + '</p><ol>' + recipe.map((r) => '<li>' + r + '</li>').join('') +
      '</ol><p class="is-focus"><strong>Answer layout.</strong> ' + layout + '</p>'),
    callout('trap', 'Top traps', '<ul>' + traps.map((t) => '<li>' + t + '</li>').join('') + '</ul>'),
  );

  // Typed answers: accept ' ′ ’ for primes, -> or → for arrows, eps or ε for epsilon.
  const forms = (...answers) => {
    const out = new Set();
    for (const a of answers) {
      for (const p of ["′", "'", "’"]) {
        for (const arrow of ['→', '->']) {
          for (const e of ['ε', 'eps', 'epsilon']) {
            out.add(a.replace(/′/g, p).replace(/→/g, arrow).replace(/ε/g, e));
          }
        }
      }
    }
    return [...out];
  };
  // Expand the keys of a typed predict's wrong-answer map the same way.
  const wf = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => forms(k).map((f) => [f, v])));

  // ---------- the instructor's objects ----------
  const P = '′';
  const exprLR = 'E → E + T | T &nbsp;·&nbsp; T → T * F | F &nbsp;·&nbsp; F → ( E ) | id';
  const exprLL = 'E → TE′ &nbsp;·&nbsp; E′ → +TE′ | ε &nbsp;·&nbsp; T → FT′ &nbsp;·&nbsp; T′ → *FT′ | ε &nbsp;·&nbsp; F → (E) | id';
  const exprKeep = '<p><strong>Anchor grammar</strong> (Lecture 10 p. 13): ' + code(exprLL) + '</p>';
  const ffRows = (m = {}) => [
    ['E', m.fE || '{ (, id }', m.oE || '{ $, ) }'],
    ['E′', m.fE1 || '{ +, ε }', m.oE1 || '{ $, ) }'],
    ['T', m.fT || '{ (, id }', m.oT || '{ +, ), $ }'],
    ['T′', m.fT1 || '{ *, ε }', m.oT1 || '{ +, ), $ }'],
    ['F', m.fF || '{ (, id }', m.oF || '{ +, *, ), $ }'],
  ];
  const ffTable = (m) => table(['', 'FIRST', 'FOLLOW'], ffRows(m));
  const ffKeep = exprKeep.replace('</p>', '') + ' · FOLLOW: E, E′ {$, )} · T, T′ {+, ), $} · F {+, *, ), $}</p>';
  // LL(1) table rows; m maps "row,col" to a class to mark one cell.
  const LLCOLS = ['id', '+', '*', '(', ')', '$'];
  const LLT = {
    'E': { 'id': 'E → TE′', '(': 'E → TE′' },
    'E′': { '+': 'E′ → +TE′', ')': 'E′ → ε', '$': 'E′ → ε' },
    'T': { 'id': 'T → FT′', '(': 'T → FT′' },
    'T′': { '+': 'T′ → ε', '*': 'T′ → *FT′', ')': 'T′ → ε', '$': 'T′ → ε' },
    'F': { 'id': 'F → id', '(': 'F → (E)' },
  };
  const llTable = (m = {}, only = null) => table([''].concat(LLCOLS), Object.keys(LLT).map((A) => [A].concat(LLCOLS.map((a) => {
    const key = A + ',' + a;
    let v = LLT[A][a] || '';
    if (only && !only.includes(key) && !m[key]) v = '';
    return m[key] ? [v || '&nbsp;', m[key]] : v;
  }))));
  // her id+id trace (Lecture 10 p. 14), verified
  const T_IDID = [
    ['$E', 'id+id$', 'E → TE′'],
    ['$E′T', 'id+id$', 'T → FT′'],
    ['$E′T′F', 'id+id$', 'F → id'],
    ['$E′T′id', 'id+id$', 'match id'],
    ['$E′T′', '+id$', 'T′ → ε'],
    ['$E′', '+id$', 'E′ → +TE′'],
    ['$E′T+', '+id$', 'match +'],
    ['$E′T', 'id$', 'T → FT′'],
    ['$E′T′F', 'id$', 'F → id'],
    ['$E′T′id', 'id$', 'match id'],
    ['$E′T′', '$', 'T′ → ε'],
    ['$E′', '$', 'E′ → ε'],
    ['$', '$', 'accept'],
  ];
  // id+id*id (hook part v), verified: 17 rows
  const T_HOOK = [
    ['$E', 'id+id*id$', 'E → TE′'],
    ['$E′T', 'id+id*id$', 'T → FT′'],
    ['$E′T′F', 'id+id*id$', 'F → id'],
    ['$E′T′id', 'id+id*id$', 'match id'],
    ['$E′T′', '+id*id$', 'T′ → ε'],
    ['$E′', '+id*id$', 'E′ → +TE′'],
    ['$E′T+', '+id*id$', 'match +'],
    ['$E′T', 'id*id$', 'T → FT′'],
    ['$E′T′F', 'id*id$', 'F → id'],
    ['$E′T′id', 'id*id$', 'match id'],
    ['$E′T′', '*id$', 'T′ → *FT′'],
    ['$E′T′F*', '*id$', 'match *'],
    ['$E′T′F', 'id$', 'F → id'],
    ['$E′T′id', 'id$', 'match id'],
    ['$E′T′', '$', 'T′ → ε'],
    ['$E′', '$', 'E′ → ε'],
    ['$', '$', 'accept'],
  ];
  // rows: [stack, input, output]; upto = number of rows shown; marks = { rowIndex: [colIndex, class] or class for whole output }
  const trace = (rows, upto, marks = {}) => table(['Stack', 'Input', 'Output'], rows.slice(0, upto).map((r, i) => {
    const m = marks[i];
    if (!m) return [code(r[0]), code(r[1]), r[2]];
    const cells = [code(r[0]), code(r[1]), r[2]];
    for (const [col, cls] of m) cells[col] = [col < 2 ? code(r[col]) : r[col], cls];
    return cells;
  }));
  const hookQ = '<p><strong>Question (exam-shaped, built from Lecture 10, 10 marks).</strong> For the grammar ' +
    code(exprLR) + ':</p><ol type="i"><li>Eliminate left recursion. <strong>(2)</strong></li>' +
    '<li>Compute FIRST and FOLLOW of every non-terminal. <strong>(3)</strong></li>' +
    '<li>Construct the LL(1) parsing table. <strong>(2)</strong></li>' +
    '<li>Is the grammar LL(1)? Justify from the table. <strong>(1)</strong></li>' +
    '<li>Parse <code>id+id*id</code> showing stack, input and output. <strong>(2)</strong></li></ol>';
  const hookKeep = '<p><strong>Hook question</strong> · ' + code(exprLR) + ' · (i) left recursion (ii) FIRST/FOLLOW (iii) table (iv) LL(1)? (v) parse <code>id+id*id</code></p>';
  const panicKeep = '<p><strong>Lecture 11 grammar</strong> · ' + code('S → AbS | e | ε &nbsp;·&nbsp; A → a | cAd') +
    ' · FOLLOW(S) = {$} · FOLLOW(A) = {b, d}</p>';

  window.courseLesson = {
    title: "Predictive parsing (LL(1))",
    intro: "Start from what a grammar is and end by answering a full LL(1) exam question in the instructor's layout. You will see how a top-down parser chooses rules, why backtracking and left recursion break it, how to left factor, how to compute FIRST and FOLLOW, fill and check the LL(1) table, trace the stack and input, and recover from errors.",
    sources: [
      { name: "TOC & Compiler Design Syllabus 2026(1).md", detail: "The two predictive-parsing groups: recursive descent, token consumption and backtracking, direct and indirect left recursion, elimination, left factoring, FIRST and FOLLOW, ε-production impact; LL(1) conditions, table construction, conflict detection, precedence encoding, associativity, dangling else, driver loop and error recovery." },
      { name: "Lecture 10 - Lecture 15.pptx.pdf (Top-Down Parsing)", detail: "p. 1 top-down forms; p. 2 S → aBc, B → bc | b on abc; p. 3 eliminate left recursion → left factor, no 100% guarantee; pp. 5–7 proc A and the ε-rule by FOLLOW; pp. 8–10 parser parts and the four actions; pp. 11–12 abba; pp. 13–14 the expression table and id+id trace; pp. 15–21 FIRST, FOLLOW and table algorithm; pp. 22–25 LL(1) definition, conditions, dangling-else conflict, left recursion/factoring/ambiguity facts; p. 26 error cases." },
      { name: "Lecture 11 - Lec16.pptx.pdf (Predictive parser error recovery)", detail: "p. 2 M[E, e] conflict; p. 3 three dangling-else resolutions; p. 4 error cases; p. 5 panic-mode rules; p. 6 aab (missing b, inserted); p. 7 ceadb (skip to a sync token); p. 8 phrase-level recovery." },
      { name: "Lecture 12 - Lecture 18.pptx.pdf (Operator precedence)", detail: "p. 8 precedence and associativity relations: higher θ1 ⇒ θ1 ·> θ2; equal and left-associative ⇒ ·> both ways; right-associative ⇒ <· both ways." },
      { name: "references/The Compiler Notebook.html", detail: "§2.5 precedence levels and associativity; §2.10 indirect left recursion S → Aa | b, A → Sc | d; §2.11 left factoring (if-statement; A → ad | a | ab | abc | b); §2.13 ε chain example; §2.14 FIRST/FIRST and FIRST/FOLLOW conflicts." },
      { name: "CD MidSem 2026 Written Set B_2023.pdf (Re-Mid) · Q1 and Contest 1 Q1", detail: "Re-Mid B Q1 restates a dangling-else grammar “using left factoring” and gives FOLLOW sets; Contest 1 Q1 is the left-recursive S → XY, X → XX | a, Y → YY | b. No supplied paper asks for an LL(1) table; teacher-style.md ranks it as a plausible end-sem type (inference)." },
      { name: "subjects/compiler-design/notes/05-predictive.md", detail: "Verified block notes; every set, table and trace used here was recomputed for this lesson." },
    ],
    chapters: [
      { title: "By the end: a full LL(1) question", time: 0, step: 1 },
      { title: "Top-down parsing and recursive descent", time: 60.6, step: 3 },
      { title: "Backtracking, and why we avoid it", time: 129.7, step: 6 },
      { title: "Left recursion", time: 186.1, step: 9 },
      { title: "Left factoring", time: 267.4, step: 14 },
      { title: "FIRST sets", time: 317.5, step: 17 },
      { title: "FOLLOW sets and ε", time: 376.8, step: 21 },
      { title: "Building the LL(1) table", time: 447.5, step: 26 },
      { title: "When a grammar is not LL(1)", time: 507.0, step: 30 },
      { title: "Precedence and associativity", time: 582.3, step: 35 },
      { title: "The driver loop and trace", time: 635.2, step: 38 },
      { title: "Error recovery", time: 727.9, step: 43 },
      { title: "The full question, in her layout", time: 787.0, step: 47 },
      { title: "What to write in the exam", time: 837.2, step: 50 },
    ],
    steps: [
      // ---------- 1 · hook and recap ----------
      {
        title: "The question you will solve",
        keep: '',
        board: board(side(
          hookQ,
          '<p>Her slides solve this grammar in Lecture 10 (pp. 13–21) and trace <code>id+id</code>.</p>' +
          '<p class="is-focus"><strong>By step 49</strong> you will write all five parts on a blank page, in her stack · input · output layout.</p>' +
          '<p>No supplied paper has asked LL(1) yet, so this is a plausible end-sem question, not a confirmed one.</p>')),
        caption: "This is " + span('is-evidence', "the full LL(1) chain") + " her lectures teach. You will " + span('is-focus', "solve every part") + " by step 49, starting from what a grammar is.",
        more: "The likely marks follow the Mid-Sem pattern: a construction plus “justify from the table”. teacher-style.md §7 ranks LL(1) work as the fourth most likely end-sem question type.",
      },
      {
        title: "Recap: grammar words and the stack",
        board: board(side(
          table(['Word', 'Meaning', 'In ' + code('E → TE′')], [
            ['Non-terminal', 'a name that still has to be expanded (capital letter)', code('E, T, E′')],
            ['Terminal', 'a real token from the lexer', code('id, +, *, (, )')],
            ['Production', 'one rule: left side → right side', code('E → TE′')],
            ['Start symbol', 'where every derivation begins', code('E')],
          ]),
          '<p><strong>Leftmost derivation:</strong> always expand the leftmost non-terminal first.</p>' +
          '<p><strong>Stack, her way:</strong> ' + code('$E′T′F') + ' · <code>$</code> is the bottom on the left; the top is on the <strong>right</strong>.</p>' +
          '<p>Top of ' + code('$E′T′F') + ': ' + span('is-hidden is-focus', 'F') + '</p>')),
        caption: "Lecture 10 writes the " + span('is-evidence', "stack with $ on the left") + ". So the " + span('is-focus', "top is the rightmost symbol") + ", the one the parser looks at next.",
        predict: {
          prompt: "In her trace the stack is written <code>$E′T′F</code>. Which symbol is on top?",
          options: ["F", "$", "E′", "T′"],
          correct: 0,
          explain: "She writes $ at the bottom on the left, so the top is the rightmost symbol, F.",
          wrong: { 1: "$ is the bottom marker; it is written first, on the left.", 2: "E′ was pushed first of the three, so it is deepest, next to $.", 3: "T′ is just under F; F was pushed last." },
        },
      },
      // ---------- 2 · top-down parsing and recursive descent ----------
      {
        title: "Top-down: grow the tree from the root",
        keep: '',
        board: board(side(
          '<p>Grammar (Lecture 10 p. 11): ' + code('S → aBa · B → bB | ε') + ' · input ' + code('abba') + '</p>' +
          pre(['S ⇒ aBa', '  ⇒ abBa', '  ⇒ abbBa', '  ⇒ abba']),
          pre(['        S', '     /  |  \\', '    a   B   a', '       / \\', '      b   B', '         / \\', '        b   B', '            |', '            ε']) +
          '<p class="is-focus">Root first, then down: each step expands the <strong>leftmost</strong> non-terminal.</p>')),
        caption: "The tree starts at " + span('is-evidence', "the start symbol S") + " and grows down to the leaves abba. A " + span('is-focus', "top-down parser") + " builds exactly this leftmost derivation.",
        more: "Analogy: planning a trip from the country, to the city, to the street. Bottom-up parsing (next block) works the other way, from the leaves up. Lecture 10 p. 1: top-down “tries to find the left-most derivation”.",
      },
      {
        title: "One procedure per non-terminal",
        board: board(side(
          '<p>' + code('A → aBb | bAB') + ' (Lecture 10 p. 6)</p>' +
          pre(['proc A {', '  case of the current token {', "    'a': match a; call B; match b;", "    'b': match b; call A; call B;", '  }', '}']),
          '<p>' + code('A → aA | bB | ε') + ' (Lecture 10 p. 7)</p>' +
          '<p>A terminal in the rule ⇒ <strong>match</strong> it and move to the next token. A non-terminal ⇒ <strong>call</strong> its procedure.</p>' +
          '<p>Current token ' + code('c', 'is-evidence') + ', and c ∈ FOLLOW(A): ' + span('is-hidden is-focus', 'apply A → ε, return without reading') + '</p>')),
        caption: "Each procedure " + span('is-evidence', "looks at the current token") + " to pick a branch. For the ε-rule, she says apply it when the token is " + span('is-focus', "in FOLLOW(A)") + ".",
        predict: {
          prompt: "In <code>proc A</code> for <code>A → aA | bB | ε</code>, the current token is <code>c</code>, and c is in FOLLOW(A). What does proc A do?",
          options: ["Apply A → ε: return without reading c", "Report an error, because no branch starts with c", "Match c and move to the next token", "Call B, the last non-terminal"],
          correct: 0,
          explain: "Lecture 10 p. 7: apply the ε-production when the current token is in FOLLOW(A); c will be matched by whoever called A.",
          wrong: { 1: "c can legally come after A (it is in FOLLOW(A)), so A may simply produce nothing.", 2: "c is not in any of A's rules; matching it here would steal a token that belongs after A.", 3: "B is only called on the b-branch; the token is not b." },
        },
        more: "The call tree of the procedures is exactly the parse tree. Without backtracking this is called recursive predictive parsing (Lecture 10 p. 1).",
      },
      {
        title: "Exam card: recursive descent",
        board: board(examCard({
          question: "Short answer: “Write the recursive-descent procedure for A → aBb | bAB” (Lecture 10 pp. 5–6).",
          recipe: ["One <code>proc</code> per non-terminal.", "<code>case of the current token</code>: one branch per alternative, chosen by its first terminal.", "Terminal ⇒ match it and move on; non-terminal ⇒ call its proc.", "ε-alternative ⇒ chosen when the token is in FOLLOW(A)."],
          layout: "<code>proc A { case of the current token { 'a': …; 'b': …; } }</code> with one line per symbol.",
          traps: ["Calling a terminal as if it were a procedure.", "Choosing the ε-branch “when nothing else fits” instead of on FOLLOW(A).", "Forgetting that a match moves the input pointer."],
        })),
        caption: "Recursive descent maps " + span('is-evidence', "each non-terminal to a procedure") + ". The exam layout is " + span('is-focus', "one case per alternative") + ", chosen by the current token.",
      },
      // ---------- 3 · backtracking ----------
      {
        title: "Backtracking: try a rule, fail, go back",
        board: board(side(
          '<p>' + code('S → aBc · B → bc | b') + ' · input ' + code('abc') + ' (Lecture 10 p. 2)</p>' +
          table(['Try', 'B uses', 'Then S needs', 'Result'], [
            ['1', code('bc', 'is-evidence'), code('c') + ', but the input is finished', ['fails', 'is-clash']],
            ['2', span('is-hidden', 'rewind to just after a; B → b'), code('c') + ' = next token', span('is-hidden', 'success')],
          ]),
          '<p class="is-focus">After try 1 fails, a backtracking parser ' + span('is-hidden', 'rewinds the input pointer and tries B → b') + '.</p>')),
        caption: "Try 1 lets " + span('is-evidence', "B take bc") + ", so S finds no c left. The parser must " + span('is-focus', "undo that choice") + " and try the next rule for B.",
        predict: {
          prompt: "Try 1 used B → bc, and now S needs a c but the input is finished. What does a backtracking parser do?",
          options: ["Rewind the input to just after a and try B → b", "Reject abc: it is not in the language", "Skip the missing c and accept", "Try S again from the beginning with B → bc"],
          correct: 0,
          explain: "Backtracking means: undo the failed choice, move the input pointer back, and try the next alternative. With B → b, S then matches c.",
          wrong: { 1: "abc is in the language (S ⇒ aBc ⇒ abc); one wrong choice does not prove the string is bad.", 2: "Skipping symbols is error recovery, not parsing; a correct parse must use every token.", 3: "Repeating the same choice fails the same way; it must try a different alternative for B." },
        },
        more: "Analogy: a wrong turn. You drive back to the junction and take the other road. Every kilometre driven on the wrong road was wasted.",
      },
      {
        title: "Why backtracking is avoided",
        board: board(table(['', 'Recursive descent with backtracking', 'Predictive parsing'], [
          ['Choice of rule', 'guess, undo on failure', 'decided by <strong>one</strong> lookahead token'],
          ['Speed', ['can take exponential time; not efficient', 'is-clash'], ['efficient, one pass', 'is-focus']],
          ['Use', 'general but not widely used', 'table-driven = the <strong>LL(1) parser</strong>'],
          ['Needs', 'any grammar without left recursion', ['an LL(1) grammar', 'is-evidence']],
        ])),
        caption: "Her slide calls backtracking " + span('is-evidence', "not efficient") + ". A " + span('is-focus', "predictive parser") + " never guesses: one lookahead token picks the rule, but it needs an LL(1) grammar.",
        more: "Undoing is costly in real compilers too: actions already done (symbol-table entries, error messages) would also need to be undone. The rest of this block is about making a grammar LL(1) and using it.",
      },
      {
        title: "Exam card: backtracking",
        board: board(examCard({
          question: "MCQ or 2 marks: “Why is backtracking avoided? What does a predictive parser need?”",
          recipe: ["Consuming = match the token and advance the pointer.", "Backtracking = on failure, rewind the pointer and try the next alternative (abc example).", "It can take exponential time, so it is not widely used.", "Predictive = no backtracking, one lookahead, needs an LL(1) grammar."],
          layout: "Two trees for <code>abc</code> (B → bc fails, B → b succeeds) and one sentence on cost.",
          traps: ["Saying the string is rejected after the first failure.", "Thinking the predictive parser also backtracks “sometimes”.", "Mixing up recursive descent (procedures) with backtracking (one way to run them)."],
        })),
        caption: "Backtracking " + span('is-evidence', "rewinds the input") + " after a wrong guess. The exam point: " + span('is-focus', "predictive parsing removes the guess") + " with one lookahead token.",
      },
      // ---------- 4 · left recursion ----------
      {
        title: "Left recursion: the parser calls itself forever",
        keep: '<p><strong>Original grammar</strong>: ' + code(exprLR) + '</p>',
        board: board(side(
          pre(['proc E {', '    call E;        ' + span('is-evidence', '/* E → E + T */'), '    match +;       /* never reached */', '    call T;', '}']),
          flow([['E()'], ['E()'], ['E()'], ['E() …', 'is-clash']]) +
          '<p>Tokens read before the next call: ' + span('is-hidden is-focus', '0') + '</p>')),
        caption: "In " + span('is-evidence', "E → E + T") + ", the first thing E does is call E again. No token is read, so " + span('is-focus', "the recursion never stops") + ".",
        predict: {
          prompt: "For <code>E → E + T</code>, how many input tokens does proc E read before calling E again?",
          options: ["0", "1 (the +)", "2 (+ and T)", "It depends on the input"],
          correct: 0,
          explain: "E is the first symbol of its own right side, so the call to E happens before any match: zero tokens, infinite recursion.",
          wrong: { 1: "The + comes after E in E + T; it is never reached.", 2: "Neither + nor T is reached; E is called first.", 3: "The input is never looked at before the call, so every input loops." },
        },
        more: "Analogy: a shopkeeper who says “ask me again before I answer”. A rule A → Aα is directly left recursive; A ⇒⁺ Aα through other rules is indirect.",
      },
      {
        title: "The removal formula",
        board: board(side(
          pre(['A → A α | β', '', 'makes:  β,  β α,  β α α,  …', '        one β, then any number of α']),
          pre(['A  → β A′', span('is-focus', 'A′ → α A′ | ε'), '', 'General:', 'A  → Aα1 | … | Aαm | β1 | … | βn', 'A  → β1 A′ | … | βn A′', 'A′ → α1 A′ | … | αm A′ | ε']))),
        caption: "A → Aα | β makes " + span('is-evidence', "one β, then any number of α") + ". So write β first, then a new " + span('is-focus', "A′ that repeats α or stops with ε") + ".",
        more: "Yaad rakho: “β pehle, α baad mein, A′ ke saath; A′ ke end mein ε zaroor.” Without the ε, A′ could never stop.",
      },
      {
        title: "Apply it to E and T",
        board: board(table(['Rule', 'α (after A)', 'β (the rest)', 'Result'], [
          [code('E → E + T | T'), code('+ T', 'is-evidence'), code('T'), [code('E → TE′') + ' · ' + span('is-hidden', 'E′ → +TE′ | ε'), 'is-focus']],
          [code('T → T * F | F'), code('* F'), code('F'), code('T → FT′') + ' · ' + code('T′ → *FT′ | ε')],
          [code('F → ( E ) | id'), '—', '—', 'no left recursion: unchanged'],
        ])),
        caption: "For E the repeated part is " + span('is-evidence', "α = + T") + " and β = T. That gives E → TE′ and " + span('is-focus', "a new rule for E′") + ".",
        predict: {
          prompt: "Write the productions for E′ after removing left recursion from <code>E → E + T | T</code>.",
          answer: forms('E′→+TE′|ε', 'E′→ε|+TE′'),
          explain: "A′ → αA′ | ε with α = +T gives E′ → +TE′ | ε (Lecture 10 p. 13).",
          hint: "α is what follows E in E + T. Remember the ε.",
          wrong: wf({ "e'→+te'": "Add | ε, or E′ can never stop.", "e'→+t|ε": "A′ must call itself again: α A′, so +TE′.", "e'→e'+t|ε": "That is still left recursive; A′ goes at the end: α A′." }),
        },
      },
      {
        title: "Indirect left recursion",
        keep: '',
        board: board(side(
          '<p>' + code('S → Aa | b · A → Sc | d') + ' (Notebook §2.10)</p>' +
          '<p>No rule starts with its own left side, but: ' + span('is-hidden is-focus', 'S ⇒ Aa ⇒ Sca') + '</p>',
          table(['Step', 'Work'], [
            ['Order', 'S, A'],
            ['A: substitute S', code('A → Sc', 'is-evidence') + ' becomes ' + code('A → Aac | bc') + ', so ' + code('A → Aac | bc | d')],
            ['A: remove direct', 'α = ac; β = bc, d'],
            ['Result', code('S → Aa | b · A → bcA′ | dA′ · A′ → acA′ | ε')],
          ]))),
        caption: "S starts with A, and " + span('is-evidence', "A starts with S") + ". After two steps S is back at the front: " + span('is-focus', "indirect left recursion") + ".",
        predict: {
          prompt: "<code>S → Aa | b</code>, <code>A → Sc | d</code>. Is this grammar left recursive?",
          options: ["Yes, indirectly: S ⇒ Aa ⇒ Sca", "No: no rule starts with its own left side", "Yes, directly: S → Aa", "Only if the input starts with d"],
          correct: 0,
          explain: "S ⇒ Aa ⇒ Sca puts S at the front again after two steps, so S ⇒⁺ S…: indirect left recursion.",
          wrong: { 1: "That only rules out direct recursion; follow the chain S → A → S.", 2: "Direct needs S → S…; S → Aa starts with A, not S.", 3: "Left recursion is a property of the grammar, not of any input." },
        },
        more: "Algorithm: order the non-terminals; for each one, substitute every earlier non-terminal that starts one of its rules; then remove direct recursion with the formula. Guaranteed for grammars without ε-rules or cycles.",
      },
      {
        title: "Exam card: left recursion",
        board: board(examCard({
          question: "“Eliminate left recursion from E → E+T | T, T → T*F | F, F → (E) | id.” (2 marks in the hook)",
          recipe: ["Split A's rules into A α … (left recursive) and β … (the rest).", "Write A → β A′ for every β.", "Write A′ → α A′ for every α, then | ε.", "Indirect: order the non-terminals, substitute earlier ones, then remove direct."],
          layout: "One line per rule: <code>E → TE′</code>, <code>E′ → +TE′ | ε</code>, <code>T → FT′</code>, <code>T′ → *FT′ | ε</code>, <code>F → (E) | id</code>.",
          traps: ["Forgetting <code>| ε</code> in A′.", "Writing <code>A → A′β</code> (β must come first).", "A left-recursive grammar is never LL(1): FIRST(β) ⊆ FIRST(Aα) (Lecture 10 p. 25)."],
        })),
        caption: "The formula is " + span('is-evidence', "A → βA′, A′ → αA′ | ε") + ". In the exam, " + span('is-focus', "write each new rule on its own line") + ", ε included.",
      },
      // ---------- 5 · left factoring ----------
      {
        title: "Two rules, same beginning",
        keep: '',
        board: board(side(
          pre(['stmt → ' + span('is-evidence', 'if E then S') + ' else S', '     | ' + span('is-evidence', 'if E then S')]),
          '<p>Lookahead <code>if</code>: which rule? ' + span('is-hidden is-focus', 'Cannot tell: both start with if') + '</p>' +
          pre(['stmt      → if E then S else_part', 'else_part → else S | ε']))),
        caption: "Both alternatives begin with " + span('is-evidence', "if E then S") + ". One token of lookahead " + span('is-focus', "cannot choose") + ", so pull the shared part out and decide after it.",
        predict: {
          prompt: "The lookahead is <code>if</code>. Which stmt rule should a predictive parser choose?",
          options: ["It cannot tell: both rules start with if", "The first one, because it is longer", "The second one, because it is shorter", "Whichever has else in the input later"],
          correct: 0,
          explain: "Both rules have if in FIRST, so M[stmt, if] would hold two rules. The difference (else) appears only much later.",
          wrong: { 1: "A predictive parser has no “prefer longer” rule; it only sees one token.", 2: "Length plays no part; one token (if) is all it may look at.", 3: "Seeing else later needs unlimited lookahead; LL(1) sees one token." },
        },
        more: "Analogy: two bus routes share the first five stops. Board the bus, ride the shared stops, and choose at the fork.",
      },
      {
        title: "The factoring formula, twice",
        board: board(side(
          pre(['A → α β1 | α β2 | γ', '', 'A  → α A′ | γ', 'A′ → β1 | β2']),
          table(['Step', 'Result'], [
            ['Start', code('A → ad | a | ab | abc | b')],
            ['Factor a', code('A → aA′ | b') + ' · ' + code('A′ → d | ε | b | bc', 'is-evidence')],
            ['Factor b in A′', code('A′ → d | ε | bA″') + ' · ' + span('is-hidden is-focus', 'A″ → ε | c')],
          ]))),
        caption: "After factoring a, " + span('is-evidence', "A′ → b | bc") + " still share b. Factor again and " + span('is-focus', "A″ holds the tails") + ", ε for the empty one.",
        predict: {
          prompt: "Factor b out of <code>A′ → d | ε | b | bc</code>. Write the productions of the new A″.",
          answer: forms('A″→ε|c', 'A″→c|ε', "A′′→ε|c", "A′′→c|ε"),
          explain: "b and bc share b; the leftover tails are ε (after b) and c (after bc): A″ → ε | c (Notebook §2.11).",
          hint: "What is left of b after taking b away? And of bc?",
          wrong: wf({ "a″→c": "The tail of b alone is empty, so A″ also needs ε.", "a″→b|bc": "Take the shared b off first; only the tails go into A″." }),
        },
      },
      {
        title: "Exam card: left factoring",
        board: board(examCard({
          question: "“Left factor the grammar” — often given after left recursion (Re-Mid B Q1: “Using left factoring, we restate these rules”).",
          recipe: ["For each non-terminal, find alternatives with a common prefix α (longest).", "Write A → α A′ | (the others).", "Write A′ → the tails, with ε for an empty tail.", "Repeat until no two alternatives share a prefix."],
          layout: "Her order (Lecture 10 p. 3): eliminate left recursion → left factor → check LL(1). “No 100% guarantee.”",
          traps: ["Factoring only part of the prefix, or only once.", "Dropping the empty tail (ε).", "Thinking factoring fixes ambiguity: the dangling else stays a conflict."],
        })),
        caption: "Left factoring " + span('is-evidence', "delays the choice") + " until after the shared prefix. " + span('is-focus', "Repeat it") + " until no two alternatives start the same way.",
      },
      // ---------- 6 · FIRST ----------
      {
        title: "FIRST: which tokens can start it",
        keep: exprKeep,
        board: board(side(
          '<p><strong>FIRST(α)</strong> = the terminals that can begin a string made from α, plus ε if α can make nothing.</p>' +
          '<ol><li>Terminal x: FIRST(x) = {x}.</li><li>X → ε: add ε.</li><li>X → Y1Y2…: add FIRST(Y1) − ε; move to Y2 only if Y1 can vanish; ε only if all can.</li></ol>',
          table(['', 'FIRST', 'Why'], [
            ['F', code('{ (, id }'), 'both rules start with a terminal'],
            ['T′', [code('{ *, ε }'), 'is-focus'], code('*FT′') + ' starts with *; ' + code('ε', 'is-evidence') + ' rule'],
            ['E′', code('{ +, ε }'), 'same shape'],
          ]))),
        caption: "Start with rules that " + span('is-evidence', "begin with a terminal or are ε") + ". So " + span('is-focus', "FIRST(T′) = {*, ε}") + ": * from *FT′, ε from the empty rule.",
        more: "Analogy: FIRST is “which words can start this kind of sentence”. Work bottom-up: F first, because T and E depend on it (Lecture 10 p. 17).",
      },
      {
        title: "FIRST(T): stop when a symbol cannot vanish",
        board: board(side(
          pre(['T → ' + span('is-evidence', 'F') + ' T′', '', 'FIRST(F) = { (, id }', 'F can vanish?  no']),
          table(['', 'FIRST'], [['F', code('{ (, id }')], ['T', span('is-hidden is-focus', '{ (, id }')], ['E', code('{ (, id }')]]))),
        caption: "T → FT′ starts with " + span('is-evidence', "F, which never vanishes") + ". So FIRST(T) is " + span('is-focus', "just FIRST(F)") + "; T′ is never reached.",
        predict: {
          prompt: "Type FIRST(T) for <code>T → FT′</code>, with FIRST(F) = { (, id }.",
          answer: '{(, id}',
          explain: "F cannot produce ε, so FIRST(T) = FIRST(F) = { (, id }. The same argument gives FIRST(E) = FIRST(T).",
          hint: "Can F disappear? If not, stop at F.",
          wrong: wf({ '{(,id,*}': "* is in FIRST(T′), but T′ comes after F, and F never vanishes.", '{(,id,ε}': "ε would need every symbol of FT′ to vanish; F cannot." }),
        },
      },
      {
        title: "ε lets FIRST pass through",
        keep: '',
        board: board(side(
          '<p>(new example) ' + code('S → AB · A → aA | ε · B → bB | c') + '</p>' +
          table(['', 'FIRST'], [['A', code('{ a, ε }', 'is-evidence')], ['B', code('{ b, c }')]]),
          '<p>FIRST(S) = FIRST(A) − ε, then, because A can vanish, FIRST(B):</p>' +
          '<p>FIRST(S) = ' + span('is-hidden is-focus', '{ a, b, c }') + '</p>')),
        caption: "A " + span('is-evidence', "can vanish (ε ∈ FIRST(A))") + ", so the first token may come from B. Add FIRST(B) and " + span('is-focus', "leave ε out") + ", because B cannot vanish.",
        predict: {
          prompt: "Type FIRST(S) for <code>S → AB</code>, <code>A → aA | ε</code>, <code>B → bB | c</code>.",
          answer: '{a, b, c}',
          explain: "FIRST(A) − ε = {a}; A is nullable, so add FIRST(B) = {b, c}; B is not nullable, so no ε. Verified by script.",
          hint: "Take FIRST(A) without ε. Can A vanish? Then look at B too.",
          wrong: wf({ '{a,ε}': "Look past A: when A vanishes, S starts with B's first token.", '{a,b,c,ε}': "ε needs both A and B to vanish; B cannot.", '{a}': "A can produce ε, so B's tokens can also come first." }),
        },
      },
      {
        title: "Exam card: FIRST",
        board: board(examCard({
          question: "Part (ii) of the hook: FIRST of every non-terminal, written as sets with ε shown: <code>FIRST(T′) = {*, ε}</code>.",
          recipe: ["Terminals: FIRST = itself.", "Start with non-terminals whose rules begin with terminals (F, T′, E′).", "For X → Y1Y2…: FIRST(Y1) − ε; continue only while the symbol can vanish.", "List FIRST of every right side too: the table needs them."],
          layout: "FIRST(E) = FIRST(T) = FIRST(F) = {(, id}; FIRST(E′) = {+, ε}; FIRST(T′) = {*, ε}.",
          traps: ["Putting $ in a FIRST set.", "Stopping at a nullable symbol.", "Adding ε when only some symbols can vanish."],
        })),
        caption: "FIRST is built " + span('is-evidence', "bottom-up from terminals") + ". The exam answer is " + span('is-focus', "one set per non-terminal") + ", with ε written where it belongs.",
        more: "FIRST of right sides (Lecture 10 p. 17): FIRST(TE′) = {(, id}, FIRST(+TE′) = {+}, FIRST(FT′) = {(, id}, FIRST(*FT′) = {*}, FIRST((E)) = {(}, FIRST(id) = {id}, FIRST(ε) = {ε}.",
      },
      // ---------- 7 · FOLLOW ----------
      {
        title: "FOLLOW: which tokens can come right after",
        keep: exprKeep,
        board: board(side(
          '<p><strong>FOLLOW(A)</strong> = terminals that can appear right after A; <code>$</code> if A can be last (Lecture 10 p. 18).</p>' +
          '<ol><li>Start symbol: add <code>$</code>.</li><li>A → αBβ: add FIRST(β) − ε to FOLLOW(B).</li><li>A → αB, or β can vanish: add FOLLOW(A) to FOLLOW(B).</li></ol>',
          table(['', 'FOLLOW', 'Why'], [
            ['E', code('{ $, ) }'), 'start symbol; ' + code('F → ( E )', 'is-evidence')],
            ['E′', span('is-hidden is-focus', '{ $, ) }'), 'E′ is last in ' + code('E → TE′')],
          ]))),
        caption: "E is the start and sits before " + span('is-evidence', ") in F → (E)") + ". E′ ends E → TE′, so " + span('is-focus', "FOLLOW(E′) copies FOLLOW(E)") + ".",
        predict: {
          prompt: "FOLLOW(E) = { $, ) }. E′ is the last symbol of <code>E → TE′</code>. Type FOLLOW(E′).",
          answer: '{$, )}',
          explain: "Rule 3: when B is last in A → αB, everything in FOLLOW(A) goes into FOLLOW(B). So FOLLOW(E′) = FOLLOW(E) = {$, )}.",
          hint: "Whatever follows E must follow E′, its last symbol.",
          wrong: wf({ '{+,ε}': "That is FIRST(E′). FOLLOW looks to the right of E′, and ε never goes in FOLLOW.", '{$}': "E also appears inside ( E ), so ) follows E, and therefore E′." }),
        },
        more: "Analogy: FOLLOW is “which words can come right after this word”. After “the” you get a noun or adjective, never a verb.",
      },
      {
        title: "FOLLOW(T): look past what can vanish",
        board: board(side(
          pre(['E  → ' + span('is-evidence', 'T') + ' E′', 'E′ → + ' + span('is-evidence', 'T') + ' E′']),
          table(['Source', 'Adds'], [
            ['FIRST(E′) − ε', code('{ + }')],
            ['E′ can vanish ⇒ FOLLOW(E)', code('{ $, ) }')],
            ['FOLLOW(T)', span('is-hidden is-focus', '{ +, $, ) }')],
          ]))),
        caption: "After T comes E′, giving " + span('is-evidence', "+ from FIRST(E′)") + ". Because E′ can vanish, " + span('is-focus', "FOLLOW(E) joins too") + ".",
        predict: {
          prompt: "Type FOLLOW(T). T is followed by E′ in <code>E → TE′</code> and <code>E′ → +TE′</code>; FIRST(E′) = {+, ε}; FOLLOW(E) = FOLLOW(E′) = {$, )}.",
          answer: '{+, $, )}',
          explain: "FIRST(E′) − ε = {+}; E′ is nullable, so add FOLLOW(E) and FOLLOW(E′) = {$, )}. Total {+, ), $} (Lecture 10 p. 19).",
          hint: "Take FIRST(E′) without ε. Then ask: can E′ vanish?",
          wrong: wf({ '{+}': "E′ can vanish, so whatever follows E also follows T. This is the step most students forget.", '{+,ε}': "ε never goes in FOLLOW; replace it by FOLLOW of the left side.", '{+,ε,$,)}': "Drop the ε: FOLLOW sets never contain ε." }),
        },
      },
      {
        title: "FOLLOW(T′) and FOLLOW(F)",
        board: board(side(
          pre(['T  → ' + span('is-evidence', 'F') + ' T′', 'T′ → * ' + span('is-evidence', 'F') + ' T′']),
          table(['', 'FOLLOW', 'Why'], [
            ['T′', code('{ +, ), $ }'), 'last in T → FT′ ⇒ FOLLOW(T)'],
            ['F', span('is-hidden is-focus', '{ +, *, ), $ }'), 'FIRST(T′) − ε = {*}; T′ vanishes ⇒ FOLLOW(T)'],
          ]))),
        caption: "F is followed by T′, giving " + span('is-evidence', "* from FIRST(T′)") + ". T′ can vanish, so " + span('is-focus', "FOLLOW(T) is added") + " as well.",
        predict: {
          prompt: "Type FOLLOW(F). F is followed by T′; FIRST(T′) = {*, ε}; FOLLOW(T) = FOLLOW(T′) = {+, ), $}.",
          answer: '{+, *, ), $}',
          explain: "{*} from FIRST(T′) − ε, plus FOLLOW(T) = {+, ), $} because T′ can vanish: {+, *, ), $} (Lecture 10 p. 19).",
          hint: "Same pattern as FOLLOW(T), one level down.",
          wrong: wf({ '{*}': "T′ can vanish, so add FOLLOW(T) as well.", '{*,ε}': "No ε in FOLLOW; replace it with FOLLOW(T).", '{+,),$}': "Also add * from FIRST(T′)." }),
        },
      },
      {
        title: "A chain of things that vanish",
        keep: '',
        board: board(side(
          '<p>(Notebook §2.13) ' + code('S → aBDh · B → cC · C → bC | ε · D → EF · E → g | ε · F → f | ε') + '</p>' +
          table(['', 'FIRST'], [['D', code('{ g, f, ε }', 'is-evidence')], ['E', code('{ g, ε }')], ['F', code('{ f, ε }')]]),
          '<p>In <code>S → aB<strong>D h</strong></code>: FIRST(D) − ε = {g, f}; D can vanish ⇒ also h.</p>' +
          '<p>FOLLOW(B) = ' + span('is-focus', '{ g, f, h }') + '</p>')),
        caption: "After B comes " + span('is-evidence', "D, which can vanish") + ". So FOLLOW(B) takes g and f from D, then " + span('is-focus', "h from behind D") + ".",
      },
      {
        title: "Exam card: FOLLOW",
        board: board(examCard({
          question: "Part (ii): FOLLOW of every non-terminal, with $ shown: <code>FOLLOW(E) = { $, ) }</code>.",
          recipe: ["Put $ in FOLLOW(start).", "Scan every right side; after each non-terminal B, add FIRST(rest) − ε.", "If B is last, or the rest can vanish, add FOLLOW(left side).", "Repeat until nothing changes."],
          layout: "FOLLOW(E) = FOLLOW(E′) = {$, )}; FOLLOW(T) = FOLLOW(T′) = {+, ), $}; FOLLOW(F) = {+, *, ), $}.",
          traps: ["ε in FOLLOW, or $ in FIRST: never.", "Forgetting FOLLOW(left side) when the rest can vanish.", "Missing ) from F → (E)."],
        })),
        caption: "FOLLOW looks " + span('is-evidence', "to the right of each non-terminal") + ". When the rest can vanish, " + span('is-focus', "carry FOLLOW of the left side") + " into it.",
        more: "Yaad rakho: ε kabhi FOLLOW mein nahi; $ kabhi FIRST mein nahi.",
      },
      // ---------- 8 · the table ----------
      {
        title: "The table grid and the first rules",
        keep: ffKeep,
        board: board(side(
          '<p><strong>M[A, a]</strong>: rows = non-terminals; columns = terminals and <code>$</code> (Lecture 10 p. 9).</p>' +
          '<ol><li>A → α: put it under every terminal in FIRST(α).</li><li>If ε ∈ FIRST(α): put it under every symbol in FOLLOW(A), $ included.</li><li>Every other cell: error.</li></ol>',
          llTable({ 'E,id': 'is-focus', 'E,(': 'is-new', 'E′,+': 'is-new' }, ['E,id', 'E,(', 'E′,+']))),
        caption: "FIRST(TE′) is " + span('is-evidence', "{(, id}") + ", so " + span('is-focus', "E → TE′ goes in M[E, id] and M[E, (]") + ". E′ → +TE′ goes under +.",
        more: "Analogy: a railway enquiry chart. Row = the train you want (non-terminal), column = the ticket shown (lookahead). One glance gives the platform (rule).",
      },
      {
        title: "ε-rules go under FOLLOW",
        board: board(side(
          pre(['E′ → ε', 'FIRST(ε) = { ε }', 'FOLLOW(E′) = ' + span('is-evidence', '{ $, ) }')]),
          llTable({ 'E′,)': 'is-hidden is-focus', 'E′,$': 'is-hidden' }, ['E,id', 'E,(', 'E′,+', 'E′,)', 'E′,$']))),
        caption: "E′ → ε has no terminal in FIRST. It goes under " + span('is-evidence', "FOLLOW(E′) = {$, )}") + ", so " + span('is-focus', "M[E′, )] gets E′ → ε") + ".",
        predict: {
          prompt: "Type the entry for <code>M[E′, )]</code>.",
          answer: forms('E′→ε'),
          explain: "ε ∈ FIRST(ε) and ) ∈ FOLLOW(E′), so E′ → ε goes in M[E′, )] and M[E′, $] (Lecture 10 p. 21).",
          hint: "Which E′ rule lets E′ disappear when ) comes next?",
          wrong: wf({ "e′→+te′": "That rule needs + as the next token; its FIRST is {+}.", 'error': "FOLLOW(E′) contains ), so this cell is filled, not blank." }),
        },
      },
      {
        title: "The complete table",
        board: board(side(
          llTable({ 'T′,+': 'is-focus', 'T′,)': 'is-new', 'T′,$': 'is-new' }),
          '<p>' + code('T′ → ε') + ': FOLLOW(T′) = ' + code('{ +, ), $ }', 'is-evidence') + '</p><p>Blank cell = <strong>error</strong>. No cell has two rules.</p>')),
        caption: "T′ → ε follows " + span('is-evidence', "FOLLOW(T′) = {+, ), $}") + ". That fills the last three cells and " + span('is-focus', "completes the table") + ", matching her slide.",
      },
      {
        title: "Exam card: building the table",
        board: board(examCard({
          question: "Part (iii): “Construct the LL(1) parsing table.”",
          recipe: ["Rows = non-terminals; columns = terminals + $.", "Each A → α under FIRST(α).", "Each ε-rule (or nullable α) under FOLLOW(A), $ included.", "Blank = error."],
          layout: "Write full rules in cells (<code>E′ → ε</code>, not just ε). Show the placement line per rule, as on Lecture 10 p. 21.",
          traps: ["Placing ε-rules by FIRST.", "Forgetting the $ column.", "Writing only the right side when the marker expects the rule."],
        })),
        caption: "Every rule goes " + span('is-evidence', "under FIRST of its right side") + "; ε-rules " + span('is-focus', "go under FOLLOW of the left side") + ".",
      },
      // ---------- 9 · conflicts ----------
      {
        title: "What LL(1) means",
        keep: '',
        board: board(side(
          table(['Letter', 'Meaning'], [['L', 'input scanned Left to right'], ['L', 'Leftmost derivation'], ['1', 'one lookahead token']]),
          '<p class="is-focus"><strong>LL(1) grammar</strong> = its table has <strong>no multiply-defined entries</strong> (Lecture 10 p. 22).</p>' +
          '<p>For every pair A → α | β (Lecture 10 p. 23):</p><ol><li>FIRST(α) ∩ FIRST(β) = ∅.</li><li>At most one of α, β derives ε.</li><li>If β ⇒* ε, FIRST(α) ∩ FOLLOW(A) = ∅.</li></ol>')),
        caption: "LL(1) means " + span('is-evidence', "one token decides every move") + ". So a grammar is LL(1) exactly when " + span('is-focus', "no table cell holds two rules") + ".",
      },
      {
        title: "Her conflict: the dangling else",
        board: board(side(
          '<p>' + code('S → iCtSE | a · E → eS | ε · C → b') + ' (Lecture 10 p. 24)</p>' +
          '<p>FOLLOW(E) = ' + code('{ $, e }', 'is-evidence') + ' (S ends iCtSE; E follows S)</p>',
          table(['', 'a', 'b', 'e', 'i', 't', '$'], [
            ['S', 'S → a', '', '', 'S → iCtSE', '', ''],
            ['E', '', '', [span('is-hidden', 'E → eS · E → ε'), 'is-clash is-focus'], '', '', 'E → ε'],
            ['C', '', 'C → b', '', '', '', ''],
          ]))),
        caption: "E → eS goes under e, and " + span('is-evidence', "e is also in FOLLOW(E)") + ". So " + span('is-focus', "M[E, e] holds two rules") + ": not LL(1).",
        predict: {
          prompt: "Which cell of this table holds two rules?",
          options: ["M[E, e]", "M[E, $]", "M[S, i]", "M[C, b]"],
          correct: 0,
          explain: "E → eS goes under FIRST(eS) = {e}; E → ε goes under FOLLOW(E) = {$, e}. Both land in M[E, e]. “Problem: ambiguity.”",
          wrong: { 1: "Only E → ε goes under $; E → eS needs e.", 2: "Only S → iCtSE starts with i; S → a starts with a.", 3: "C has one rule, so it cannot clash." },
        },
        more: "i = if, t = then, e = else, C = condition, E = the optional else part. With if-if-else input, the else could belong to either if.",
      },
      {
        title: "Two kinds of conflict",
        board: board(table(['Kind', 'Grammar', 'Clash'], [
          ['FIRST/FIRST', code('S → iEtS | iEtSeS | a') + ' (not factored)', 'M[S, i]'],
          ['FIRST/FIRST through ε', '(new example) ' + code('S → Ac | d · A → d | ε'), [span('is-hidden', 'M[S, d]'), 'is-focus']],
          ['FIRST/FOLLOW', code('S → Aa · A → a | ε') + ' · FOLLOW(A) = {a}', 'M[A, a]'],
          ['Left recursion', code('E → E + T | T'), 'M[E, id], M[E, (]'],
        ])),
        caption: "In the new example, " + span('is-evidence', "A can vanish") + ", so FIRST(Ac) = {d, c}. That overlaps FIRST(d), so " + span('is-focus', "both S rules land under d") + ".",
        predict: {
          prompt: "For <code>S → Ac | d</code>, <code>A → d | ε</code> (new example), which cell clashes?",
          options: ["M[S, d]", "M[S, c]", "M[A, c]", "No cell: the grammar is LL(1)"],
          correct: 0,
          explain: "FIRST(Ac) = {d, c} because A can vanish; FIRST(d) = {d}; so M[S, d] holds S → Ac and S → d. Verified by engine and script.",
          wrong: { 1: "Only S → Ac has c in FIRST, so M[S, c] has one rule.", 2: "M[A, c] holds only A → ε (FOLLOW(A) = {c}).", 3: "Condition 1 fails: FIRST(Ac) ∩ FIRST(d) = {d}." },
        },
        more: "Lecture 10 p. 25: a left-recursive, a non-left-factored or an ambiguous grammar can never be LL(1). Removing left recursion and left factoring is necessary but not sufficient: Contest 1's S → XY, X → XX | a, Y → YY | b still clashes at M[X′, a] after the rewrite.",
      },
      {
        title: "Resolving the dangling else",
        board: board(table(['Strategy (Lecture 11 p. 3)', 'What it does'], [
          [['1. Prefer the non-ε rule', 'is-focus'], 'On else, always take E → eS: else binds to the nearest if (yacc’s “shift over reduce”).'],
          ['2. Rewrite the grammar', code('matchedstmt') + ' / ' + code('unmatchedstmt') + ': unambiguous, used in Re-Mid B Q1 (still not LL(1)).'],
          ['3. Explicit delimiters', code('endif') + ' or braces { } (Ada, Swift, Go) remove the ambiguity from the language.'],
          [['Not a fix: left factoring', 'is-clash'], 'The grammar is already factored; the clash comes from ambiguity.'],
        ])),
        caption: "The clash is caused by " + span('is-evidence', "ambiguity, not by a prefix") + ". Real parsers simply " + span('is-focus', "choose E → eS") + ", so else goes with the nearest if.",
        more: "Re-Mid B Q1 gives exactly strategy 2 and its FOLLOW sets, then asks for an SLR table. That grammar is unambiguous, but M[S, i] still holds S → M and S → O, so it is not LL(1).",
      },
      {
        title: "Exam card: is it LL(1)?",
        board: board(examCard({
          question: "Part (iv): “Is the grammar LL(1)? Justify from the table.”",
          recipe: ["Build the table.", "Look for any cell with two rules.", "None ⇒ “LL(1): no multiply-defined entries.”", "Some ⇒ “Not LL(1): M[A, a] holds A → α and A → β.”"],
          layout: "One sentence naming the cell, the two rules and the kind (FIRST/FIRST or FIRST/FOLLOW).",
          traps: ["Saying “not LL(1)” without naming the cell.", "Assuming factored + no left recursion ⇒ LL(1).", "Thinking left factoring fixes the dangling else."],
        })),
        caption: "The justification is " + span('is-evidence', "one cell") + ". Name it and " + span('is-focus', "name both rules in it") + ", or say no cell has two.",
      },
      // ---------- 10 · precedence and associativity ----------
      {
        title: "Precedence: one non-terminal per level",
        board: board(side(
          pre(['E → E + T | T      + : lowest, nearest the start', 'T → T * F | F      * : one level deeper', 'F → ( E ) | id     ( ) and id : tightest']),
          pre(['        E', '      / | \\', '     E  +  T', '     |    /|\\', '     T   T * F', '     |   |   |', '     F   F   id', '     |   |', '    id  id']) +
          '<p>In <code>id+id*id</code>, the deeper operator is ' + span('is-hidden is-focus', '*: it is evaluated first') + '</p>')),
        caption: "The grammar puts " + span('is-evidence', "* one level below +") + ". Deeper in the tree means evaluated first, so " + span('is-focus', "* binds tighter") + ".",
        predict: {
          prompt: "In the parse tree of <code>id+id*id</code> for this grammar, which operator sits deeper, and so is evaluated first?",
          options: ["*: it comes from T, a level below +", "+: it is read first", "Both at the same depth: order decides", "Whichever rule is written first in the grammar"],
          correct: 0,
          explain: "Lower precedence lives nearer the start symbol; * is generated inside T, under the + node. So id*id is grouped first.",
          wrong: { 1: "Reading order does not decide grouping; the grammar's levels do.", 2: "+ and * come from different non-terminals (E and T), so they sit at different depths.", 3: "Rule order in the listing has no effect on the tree." },
        },
        more: "Analogy: BODMAS built into floors. + lives on the ground floor, * on the first floor, brackets and ids at the top. The ambiguous E → E+E | E*E | id has no floors, so it gives two trees and is never LL(1).",
      },
      {
        title: "Associativity: which side the recursion is on",
        board: board(table(['Rule shape', 'Tree leans', 'Result'], [
          [code('E → E - T') + ' (left recursive)', 'left', ['8 − 3 − 2 = (8 − 3) − 2 = 3', 'is-focus']],
          [code('F → P ^ F') + ' (right recursive)', 'right', '2 ^ 3 ^ 2 = 2 ^ 9 = 512'],
          ['LL(1) form of ' + code('F → P ^ F | P'), '—', code('F → PF′ · F′ → ^F | ε') + ' (left factor only)'],
          ['Lecture 12 p. 8 relations', '—', 'equal and left-assoc: θ1 ·> θ2 both ways; right-assoc: θ1 &lt;· θ2 both ways'],
        ])),
        caption: "In " + span('is-evidence', "E → E - T") + " the tree leans left, so the left minus is done first. " + span('is-focus', "8 − 3 − 2 groups as (8 − 3) − 2") + ".",
        more: "After left-recursion removal, E′ → −TE′ builds a right-leaning tree, but a parser still computes left to right by passing the value so far into E′ (Notebook §2.12 calculator prints 3 for 8-3-2).",
      },
      {
        title: "Exam card: precedence and associativity",
        board: board(examCard({
          question: "Short answer: “How does a grammar encode precedence and associativity?”",
          recipe: ["One non-terminal per precedence level.", "Lower precedence nearer the start symbol; higher deeper.", "Left recursion ⇒ left-associative; right recursion ⇒ right-associative.", "Relations (L12 p. 8): higher θ1 ⇒ θ1 ·> θ2 and θ2 &lt;· θ1."],
          layout: "The three-level E/T/F grammar plus one tree for <code>id+id*id</code> or <code>8-3-2</code>.",
          traps: ["Claiming rule order sets precedence.", "Mixing ·> (left-assoc, reduce first) with &lt;· (right-assoc, shift).", "Removing left recursion from ^ when only factoring is needed."],
        })),
        caption: "Depth gives " + span('is-evidence', "precedence") + "; the side of the recursion gives " + span('is-focus', "associativity") + ".",
      },
      // ---------- 11 · driver loop and trace ----------
      {
        title: "The parser's parts and its four actions",
        keep: exprKeep,
        board: board(side(
          flow([['input  id+id$'], ['stack  $E'], ['table  M[X, a]'], ['output  rules used']]),
          table(['Top X, lookahead a', 'Action (Lecture 10 p. 10)'], [
            ['X = a = $', 'accept'],
            ['X = a, a terminal', 'pop X, advance the input (match)'],
            [['X is a non-terminal', 'is-evidence'], ['pop X, push the right side of M[X, a] reversed, output the rule', 'is-focus']],
            ['anything else', 'error'],
          ]))),
        caption: "The stack starts as $E and " + span('is-evidence', "the input ends in $") + ". On a non-terminal, the parser " + span('is-focus', "replaces it by the rule's right side") + ", first symbol on top.",
        more: "Analogy: a pile of to-do cards. Take the top card; if it is a task (non-terminal), replace it by its sub-tasks with the first sub-task on top; if it is a token, tick it off against the input.",
      },
      {
        title: "Move 1: expand E",
        board: board(side(
          trace(T_IDID, 1, { 0: [[0, 'is-evidence'], [2, 'is-done']] }) +
          '<p>Stack after the move: ' + span('is-hidden is-focus', '$E′T') + '</p>',
          llTable({ 'E,id': 'is-evidence' }, ['E,id']))),
        caption: "Top " + span('is-evidence', "E with lookahead id") + " gives M[E, id] = E → TE′. Pop E, push E′ then T, so " + span('is-focus', "T ends on top") + ".",
        predict: {
          prompt: "Stack <code>$E</code>, input <code>id+id$</code>, M[E, id] = E → TE′. Type the stack after this move (top on the right).",
          answer: forms('$E′T'),
          explain: "Pop E, push the right side reversed: E′ first, then T. Written top-right: $E′T (Lecture 10 p. 14).",
          hint: "The first symbol of TE′ must end on top, at the right.",
          wrong: wf({ "$te′": "That puts E′ on top. Push in reverse so T, the first symbol, is on top.", "$e": "E is popped and replaced, not kept.", "$e′t$": "$ appears only once, at the bottom." }),
        },
      },
      {
        title: "Expand until a terminal is on top, then match",
        board: board(side(
          trace(T_IDID, 5, { 3: [[0, 'is-evidence'], [2, 'is-done']], 4: [[1, 'is-evidence'], [2, 'is-hidden is-focus']] }),
          '<p>Only a <strong>match</strong> moves the input. Row 5: top ' + code('T′') + ', lookahead ' + code('+') + ' → M[T′, +].</p>')),
        caption: "Matching id " + span('is-evidence', "pops it and advances to +") + ". Now T′ meets +, and " + span('is-focus', "M[T′, +] decides") + " the output.",
        predict: {
          prompt: "Stack <code>$E′T′</code>, input <code>+id$</code>. Type the output for this row.",
          answer: forms('T′→ε'),
          explain: "M[T′, +] = T′ → ε because + ∈ FOLLOW(T′). T′ is popped and nothing is pushed; the input stays at +.",
          hint: "Look up row T′, column + in the table.",
          wrong: wf({ "t′→*ft′": "That needs * as the lookahead; here it is +.", "match +": "The top is T′, a non-terminal; only a terminal on top can match.", "error": "M[T′, +] is filled: + is in FOLLOW(T′)." }),
        },
      },
      {
        title: "The rest of the trace, to accept",
        board: board(side(
          trace(T_IDID, 13, { 12: [[2, 'is-focus']] }),
          '<p><strong>Output read top to bottom</strong> = the leftmost derivation: E ⇒ TE′ ⇒ FT′E′ ⇒ id T′E′ ⇒ id E′ ⇒ id + TE′ ⇒ … ⇒ id + id.</p>')),
        caption: "After E′ → +TE′, the second id is handled the same way. When " + span('is-evidence', "both are $") + ", the parser " + span('is-focus', "accepts") + ": 13 rows, exactly as on her slide.",
        more: "Her slide leaves the output blank on match rows; her Lecture 11 traces write “match a”. Either is accepted; writing it makes the trace easier to check.",
      },
      {
        title: "Exam card: the trace",
        board: board(examCard({
          question: "Part (v): “Parse w showing stack, input and output.”",
          recipe: ["Start: stack $S, input w$.", "Non-terminal on top: write M[top, lookahead]; replace top by the right side reversed.", "Terminal on top = lookahead: “match a”, pop, advance.", "$ and $: accept. Empty cell or mismatch: error."],
          layout: "Three columns <strong>Stack | Input | Output</strong>, stack written $… with the top on the right, one move per row.",
          traps: ["Pushing the right side in reading order.", "Moving the input on an expansion.", "Writing the stack top on the left."],
        })),
        caption: "One row per move: " + span('is-evidence', "expansions keep the input") + ", matches advance it. The table is " + span('is-focus', "Stack | Input | Output") + ".",
      },
      // ---------- 12 · error recovery ----------
      {
        title: "Two ways an LL(1) parse fails",
        keep: '',
        board: board(side(
          table(['Error (Lecture 11 p. 4)', 'Example'], [
            ['Terminal on top ≠ lookahead', 'top ' + code('b') + ', input ' + code('a…')],
            [['Non-terminal A on top, M[A, a] empty', 'is-evidence'], '(new example) ' + code('id+*id') + ': top T, input *'],
          ]),
          '<p>' + code('$E′T | *id$') + ': M[T, *] is ' + span('is-focus', 'empty: syntax error') + '</p><p>The parser should report it clearly, then <strong>recover</strong> and keep parsing.</p>')),
        caption: "After + the parser needs a T, but " + span('is-evidence', "* cannot start T") + ". M[T, *] is blank, so " + span('is-focus', "an error is reported") + ".",
      },
      {
        title: "Panic mode: skip to a FOLLOW token",
        keep: panicKeep,
        board: board(side(
          table(['Stack', 'Input', 'Output'], [
            [code('$S'), code('ceadb$'), 'S → AbS'],
            [code('$SbA'), code('ceadb$'), 'A → cAd'],
            [code('$SbdAc'), code('ceadb$'), 'match c'],
            [[code('$SbdA'), 'is-evidence'], code('eadb$'), [span('is-hidden', 'Error: skip e, a until b or d; pop A'), 'is-focus']],
            [code('$Sbd'), code('db$'), 'match d'],
            [code('$Sb'), code('b$'), 'match b'],
            [code('$S'), code('$'), 'S → ε'],
            [code('$'), code('$'), 'accept'],
          ]),
          '<p>Synchronising set of A = <strong>FOLLOW(A) = {b, d}</strong>. Blank cells of row A are “synch”.</p>')),
        caption: "Top A with lookahead e: " + span('is-evidence', "M[A, e] is empty") + ". Skip input until a token in FOLLOW(A), then " + span('is-focus', "pop A and carry on") + ".",
        predict: {
          prompt: "Stack <code>$SbdA</code>, input <code>eadb$</code>, M[A, e] empty, FOLLOW(A) = {b, d}. What does panic mode do?",
          options: ["Skip e and a, then pop A", "Skip only e, then expand A → a", "Pop A without skipping anything", "Stop: report the error and halt"],
          correct: 0,
          explain: "Skip input symbols until one in FOLLOW(A) = {b, d}: e and a go, d is reached; then pop A, treating it as finished (Lecture 11 p. 7).",
          wrong: { 1: "Panic mode does not try to restart A; it skips to a synchronising token in FOLLOW(A).", 2: "e is not in FOLLOW(A), so it must be skipped first.", 3: "Recovery means continuing; her trace goes on to accept the rest." },
        },
      },
      {
        title: "Missing terminal, and phrase-level recovery",
        board: board(side(
          table(['Stack', 'Input', 'Output'], [
            [code('$Sba'), code('aab$'), 'match a'],
            [[code('$Sb'), 'is-evidence'], code('ab$'), ['Error: missing b, inserted', 'is-focus']],
            [code('$S'), code('ab$'), 'S → AbS'],
          ]),
          table(['Method', 'What it does'], [
            ['Panic mode', 'blank cell: skip to FOLLOW(A), pop A · mismatch: pop the terminal, “missing, inserted”'],
            ['Phrase level', 'each blank cell points to its own routine: change, insert or delete input, print a message, pop; precise, but a bad routine can loop forever'],
          ]))),
        caption: "Top b but lookahead a: " + span('is-evidence', "a terminal mismatch") + ". Panic mode " + span('is-focus', "pops b and reports it missing") + ", then parsing continues.",
        more: "Analogy: panic mode is like losing your place reading aloud: you skip to the next full stop and continue. Phrase level is a teacher who writes a specific correction for every kind of slip.",
      },
      {
        title: "Exam card: error recovery",
        board: board(examCard({
          question: "Short answer or trace: “Explain panic-mode recovery” or “parse this faulty input with panic mode”.",
          recipe: ["Detect: terminal mismatch, or M[A, a] empty.", "Empty cell: skip input until a token in FOLLOW(A); pop A.", "Mismatch: pop the terminal; write “Error: missing X, inserted”.", "Phrase level: a routine per blank cell."],
          layout: "Her trace rows: <code>$SbdA | eadb$ | Error: unexpected e — skip e, a; pop A</code>.",
          traps: ["Skipping input on a terminal mismatch (pop the stack instead).", "Stopping at the first error.", "Using FIRST(A) instead of FOLLOW(A) as the sync set."],
        })),
        caption: "Panic mode syncs on " + span('is-evidence', "FOLLOW(A)") + ". Write the error row " + span('is-focus', "in her words") + ", then continue the trace.",
      },
      // ---------- 13 · the hook in her layout ----------
      {
        title: "Parts (i) and (ii) on paper",
        keep: hookKeep,
        board: board(side(
          '<p><strong>(i) [2]</strong></p>' + pre(['E  → TE′', 'E′ → +TE′ | ε', 'T  → FT′', 'T′ → *FT′ | ε', 'F  → (E) | id']),
          '<p><strong>(ii) [3]</strong></p>' + table(['', 'FIRST', 'FOLLOW'], ffRows().map((r, i) => i === 4 ? [r[0], r[1], [r[2], 'is-focus']] : r)))),
        caption: "Part (i) applies " + span('is-evidence', "the formula to E and T") + ". Part (ii) lists both sets per non-terminal, " + span('is-focus', "FOLLOW(F) the longest") + ".",
        more: "Mark split used here: (i) 1 per rewritten rule pair; (ii) ½ per correct FIRST/FOLLOW pair, rounded. Final paper marking is unknown.",
      },
      {
        title: "Parts (iii) and (iv): table and verdict",
        board: board(side(
          llTable(),
          '<p><strong>(iv) [1]</strong> ' + span('is-focus', 'LL(1): no cell has more than one rule.') + '</p>')),
        caption: "Every cell holds " + span('is-evidence', "at most one rule") + ". The one-line justification is " + span('is-focus', "“no multiply-defined entries”") + ".",
      },
      {
        title: "Part (v): parse id+id*id",
        board: board(side(
          trace(T_HOOK, 12, { 10: [[1, 'is-evidence'], [2, 'is-done']], 11: [[0, 'is-hidden is-focus']] }),
          '<p>Row 11: top T′, lookahead ' + code('*') + ' → M[T′, *] = ' + code('T′ → *FT′') + '. Then: match *, F → id, match id, T′ → ε, E′ → ε, accept: <strong>17 rows</strong>.</p>' +
          '<p><strong>[2]</strong>: 1 for correct moves, 1 for correct stack and input columns.</p>')),
        caption: "The new move is " + span('is-evidence', "T′ meeting *") + ". M[T′, *] = T′ → *FT′, so " + span('is-focus', "F and * go on top") + ", with * on top.",
        predict: {
          prompt: "Stack <code>$E′T′</code>, input <code>*id$</code>, output T′ → *FT′. Type the stack after this move.",
          answer: forms('$E′T′F*'),
          explain: "Pop T′, push the right side *FT′ reversed: T′, F, then *. Written top-right: $E′T′F* (verified, row 12 of 17).",
          hint: "Push T′, then F, then *: the first symbol of *FT′ ends on top.",
          wrong: wf({ "$e′*ft′": "That is reading order; push reversed so * is on the right (top).", "$e′t′": "T′ is popped and replaced by *FT′; the stack grows.", "$e′t′f": "* is pushed too, last, so it sits on top." }),
        },
      },
      // ---------- 14 · recap ----------
      {
        title: "What to write in the exam",
        keep: '',
        board: board(side(
          callout('exam', 'The LL(1) chain', '<ol>' +
            '<li><strong>Left recursion</strong>: A → Aα | β ⇒ A → βA′, A′ → αA′ | ε.</li>' +
            '<li><strong>Left factor</strong>: A → αβ1 | αβ2 ⇒ A → αA′, A′ → β1 | β2.</li>' +
            '<li><strong>FIRST</strong>: look past what can vanish; ε only if all vanish.</li>' +
            '<li><strong>FOLLOW</strong>: $ for start; FIRST(rest) − ε; FOLLOW(left side) if the rest vanishes.</li>' +
            '<li><strong>Table</strong>: FIRST(α) columns; ε-rules under FOLLOW(A).</li>' +
            '<li class="is-focus"><strong>LL(1)?</strong> Name the cell with two rules, or say none has.</li>' +
            '<li><strong>Trace</strong>: Stack ($…top right) | Input (…$) | Output.</li></ol>'),
          callout('trap', 'Also know', '<ul><li>Recursive descent: one proc per non-terminal; backtracking is exponential.</li>' +
            '<li>Dangling else: M[E, e]; fix by choosing E → eS, matched/unmatched, or endif.</li>' +
            '<li>Precedence: lower nearer the start; left recursion ⇒ left-assoc.</li>' +
            '<li>Panic mode: skip to FOLLOW(A), pop A; mismatch ⇒ “missing, inserted”. Phrase level: a routine per blank cell.</li></ul>'))),
        caption: "Every LL(1) answer is " + span('is-evidence', "the same seven-step chain") + ". The marks depend on " + span('is-focus', "the verdict naming a cell") + ".",
      },
    ],
    checks: [
      {
        skill: "Top-down parsing",
        step: 3,
        prompt: "Which statement about a top-down parser is correct?",
        options: ["It builds the parse tree from the root and finds a leftmost derivation", "It builds the tree from the leaves and finds a rightmost derivation in reverse", "It always needs backtracking", "It reads the input right to left"],
        correct: 0,
        feedback: "Lecture 10 p. 1: the tree is created top to bottom and the parser tries to find the leftmost derivation. Leaves-up with a reversed rightmost derivation is bottom-up (LR).",
      },
      {
        skill: "Recursive descent procedure",
        step: 4,
        prompt: "In <code>proc A</code> for <code>A → aBb</code>, what does the procedure do for the symbol <code>B</code>?",
        options: ["Call proc B", "Match the token B and advance", "Push B on a stack and stop", "Skip B if the token is not b"],
        correct: 0,
        feedback: "Each non-terminal maps to a procedure, so B means “call B”. Terminals (a, b) are matched and the input advances (Lecture 10 p. 5).",
      },
      {
        skill: "Backtracking",
        step: 6,
        prompt: "With <code>S → aBc</code>, <code>B → bc | b</code> and input <code>abc</code>, a backtracking parser first tries B → bc. What happens?",
        options: ["S then finds no c, so it rewinds and tries B → b, which succeeds", "It succeeds at once", "It rejects abc", "It loops forever"],
        correct: 0,
        feedback: "B → bc uses up the c, so S's own c is missing. The parser backtracks to just after a, tries B → b, and S matches c (Lecture 10 p. 2).",
      },
      {
        skill: "Direct left recursion removal",
        step: 11,
        prompt: "Remove left recursion from <code>A → A x | y</code>. Which grammar is correct?",
        options: ["A → yA′, A′ → xA′ | ε", "A → A′y, A′ → xA′ | ε", "A → yA′, A′ → xA′", "A → xA′, A′ → yA′ | ε"],
        correct: 0,
        feedback: "α = x (after A), β = y: A → βA′, A′ → αA′ | ε. Wrong versions put β after A′, drop the ε (so A′ never stops), or swap α and β.",
      },
      {
        skill: "Indirect left recursion",
        step: 12,
        prompt: "Which grammar has <strong>indirect</strong> left recursion?",
        options: ["X → Yb | a, Y → Xc | d", "X → Xb | a", "X → aX | b", "X → bY, Y → aX | c"],
        correct: 0,
        feedback: "X ⇒ Yb ⇒ Xcb brings X back to the front in two steps. X → Xb is direct; aX is right recursion; the last grammar always starts with a terminal.",
      },
      {
        skill: "Left factoring",
        step: 15,
        prompt: "(new example) Left factor <code>X → abc | abd | ae | f</code>. Which result is fully factored?",
        options: ["X → aX′ | f, X′ → bX″ | e, X″ → c | d", "X → aX′ | f, X′ → bc | bd | e", "X → abX′ | ae | f, X′ → c | d", "X → aX′, X′ → bc | bd | e | f"],
        correct: 0,
        feedback: "Factor a first (X′ → bc | bd | e), then b inside X′ (X″ → c | d). Wrong versions stop early (bc and bd still share b), leave abX′ and ae sharing a, or wrongly move f under a.",
      },
      {
        skill: "FIRST with ε",
        step: 19,
        prompt: "(new example) <code>X → YZw</code>, <code>Y → y | ε</code>, <code>Z → z | ε</code>. Type FIRST(X) as a set, e.g. <code>{a, b}</code>.",
        correct: ['{y,z,w}', '{y,w,z}', '{z,y,w}', '{z,w,y}', '{w,y,z}', '{w,z,y}'],
        feedback: "y from Y; Y can vanish, so z from Z; Z can vanish, so w. w cannot vanish, so no ε: {y, z, w} (verified).",
      },
      {
        skill: "FOLLOW with ε",
        step: 22,
        prompt: "Same grammar: <code>X → YZw</code>, <code>Y → y | ε</code>, <code>Z → z | ε</code>, X the start. Type FOLLOW(Y) as a set.",
        correct: ['{z,w}', '{w,z}'],
        feedback: "After Y comes Zw: FIRST(Z) − ε = {z}; Z can vanish, so w too. w cannot vanish, so FOLLOW(X) is not needed: {z, w} (verified).",
      },
      {
        skill: "ε-production placement",
        step: 27,
        prompt: "Why does <code>E′ → ε</code> go in the columns of FOLLOW(E′)?",
        options: ["E′ should vanish exactly when the next token is one that can come after E′", "Because FIRST(ε) is empty, so any column will do", "Because ε is a terminal that must have its own column", "Because ε-rules are always placed under $ only"],
        correct: 0,
        feedback: "Choosing E′ → ε means the next token must be matched by whatever follows E′, so the rule belongs under FOLLOW(E′) = {$, )} (Lecture 10 pp. 7, 20).",
      },
      {
        skill: "Table entry",
        step: 28,
        prompt: "In the expression-grammar table, type the entry of <code>M[T′, )]</code> (use ' for the prime and -> or → for the arrow).",
        correct: forms('T′→ε'),
        feedback: ") is in FOLLOW(T′) = {+, ), $}, so M[T′, )] = T′ → ε.",
      },
      {
        skill: "LL(1) conditions",
        step: 30,
        prompt: "Select <strong>all</strong> that make a grammar not LL(1).",
        options: ["It is left recursive", "It is ambiguous", "Two alternatives of one non-terminal share a first terminal", "It contains an ε-production"],
        correct: [0, 1, 2],
        feedback: "Lecture 10 p. 25: left-recursive, not left-factored and ambiguous grammars are never LL(1). ε-productions are fine (the anchor has two) as long as FIRST and FOLLOW do not overlap.",
      },
      {
        skill: "Conflict detection",
        step: 32,
        prompt: "(new example) <code>S → aS | a</code>. Which cell is multiply defined, and why?",
        options: ["M[S, a]: both alternatives start with a (FIRST/FIRST)", "M[S, $]: FOLLOW(S) = {$}", "No cell: the grammar is LL(1)", "M[S, a]: FIRST/FOLLOW, because S can vanish"],
        correct: 0,
        feedback: "FIRST(aS) = FIRST(a) = {a}, so both rules go in M[S, a]. It is not left factored; factoring gives S → aS′, S′ → S | ε. S cannot vanish, so it is not FIRST/FOLLOW.",
      },
      {
        skill: "Precedence encoding",
        step: 35,
        prompt: "In a grammar with levels E (for +), T (for *), F (for ^, brackets, id), which operator has the highest precedence?",
        options: ["^, because its non-terminal is deepest, farthest from the start symbol", "+, because E is the start symbol", "*, because it is in the middle", "They are equal; parentheses decide"],
        correct: 0,
        feedback: "Lower precedence lives nearer the start symbol; the deepest level binds tightest and is evaluated first.",
      },
      {
        skill: "Associativity",
        step: 36,
        prompt: "Which rule makes <code>^</code> right-associative, so that 2^3^2 = 512?",
        options: ["P → B ^ P | B", "P → P ^ B | B", "P → P ^ P | B", "P → ^ P B | B"],
        correct: 0,
        feedback: "Right recursion (P on the right of ^) builds a right-leaning tree: 2^(3^2) = 512. P → P ^ B is left-associative (64); P → P ^ P is ambiguous.",
      },
      {
        skill: "Dangling else",
        step: 33,
        prompt: "Which is <strong>not</strong> a resolution of the dangling-else conflict from Lecture 11 p. 3?",
        options: ["Left factor the grammar once more", "Always choose E → eS on else (else binds to the nearest if)", "Rewrite with matched and unmatched statements", "Require endif or braces"],
        correct: 0,
        feedback: "S → iCtSE | a is already left factored; the conflict at M[E, e] comes from ambiguity. The three listed fixes are her slide's strategies.",
      },
      {
        skill: "Driver: stack after a move",
        step: 39,
        prompt: "Grammar <code>S → aBa, B → bB | ε</code>. Stack <code>$aB</code>, input <code>ba$</code>. Type the stack after the next move (top on the right).",
        correct: ['$aBb'],
        feedback: "M[B, b] = B → bB: pop B, push B then b, so b is on top: $aBb (Lecture 10 p. 11).",
      },
      {
        skill: "Panic-mode recovery",
        step: 44,
        prompt: "Lecture 11 grammar, input <code>cb</code>. After match c, the stack is <code>$SbdA</code> and the input <code>b$</code>; M[A, b] is empty. What does panic mode do?",
        options: ["Pop A without skipping, because b is in FOLLOW(A)", "Skip b, then pop A", "Insert an a and continue", "Halt with one error"],
        correct: 0,
        feedback: "Skip input until a token in FOLLOW(A) = {b, d}: b already is one, so nothing is skipped; A is popped. Next, top d ≠ b gives “missing d, inserted”, then the parse accepts (verified by script).",
      },
      {
        skill: "Explain LL(1)",
        step: 30,
        prompt: "What do the letters in LL(1) stand for?",
        options: ["Left-to-right scan, Leftmost derivation, 1 lookahead token", "Leftmost derivation, Left recursion allowed, 1 rule per row", "Left-to-right scan, Last derivation, 1 stack", "Lookahead, Lookahead, 1 table"],
        correct: 0,
        feedback: "Lecture 10 p. 22: input scanned from left to right, leftmost derivation, one input symbol of lookahead.",
      },
    ],
    paper: {
      prompt: '<p>On a blank page (new example, 10 marks). A declaration grammar is</p>' +
        pre(['D → T L ;', 'T → int | float', 'L → L , id | id']) +
        '<ol type="a"><li>Eliminate left recursion. <strong>(2)</strong></li>' +
        '<li>Compute FIRST and FOLLOW of every non-terminal of the new grammar. <strong>(3)</strong></li>' +
        '<li>Construct the LL(1) table and state, with a reason, whether the grammar is LL(1). <strong>(3)</strong></li>' +
        '<li>Parse <code>int id , id ;</code> showing stack, input and output. <strong>(2)</strong></li></ol>',
      solution: '<p><strong>10 marks.</strong> All sets, the table and the trace were checked with the grammar engine and an independent script.</p>' +
        '<p><strong>(a) 2 marks.</strong> Only L is left recursive: α = <code>, id</code>, β = <code>id</code>.</p>' +
        pre(['D  → T L ;', 'T  → int | float', 'L  → id L′', 'L′ → , id L′ | ε']) +
        '<p>1 for <code>L → id L′</code>, 1 for <code>L′ → , id L′ | ε</code> (½ lost without the ε).</p>' +
        '<p><strong>(b) 3 marks</strong> (½ per correct set, rounded up).</p>' +
        table(['', 'FIRST', 'FOLLOW'], [
          ['D', '{ int, float }', '{ $ }'],
          ['T', '{ int, float }', '{ id }'],
          ['L', '{ id }', '{ ; }'],
          ['L′', '{ , , ε }', '{ ; }'],
        ]) +
        '<p>FOLLOW(T) = FIRST(L) = {id}. FOLLOW(L) = {;} from D → T L ;. L′ is last in L → id L′, so FOLLOW(L′) = FOLLOW(L) = {;}.</p>' +
        '<p><strong>(c) 3 marks</strong> (2 for the table, 1 for the verdict).</p>' +
        table(['', 'int', 'float', 'id', ',', ';', '$'], [
          ['D', 'D → TL;', 'D → TL;', '', '', '', ''],
          ['T', 'T → int', 'T → float', '', '', '', ''],
          ['L', '', '', 'L → idL′', '', '', ''],
          ['L′', '', '', '', 'L′ → ,idL′', 'L′ → ε', ''],
        ]) +
        '<p>L′ → ε goes under FOLLOW(L′) = {;}. <strong>LL(1)</strong>: no cell holds more than one rule.</p>' +
        '<p><strong>(d) 2 marks</strong> (1 for the moves, 1 for the stack and input columns; stack top on the right).</p>' +
        table(['Stack', 'Input', 'Output'], [
          [code('$D'), code('int id , id ;$'), 'D → TL;'],
          [code('$;LT'), code('int id , id ;$'), 'T → int'],
          [code('$;Lint'), code('int id , id ;$'), 'match int'],
          [code('$;L'), code('id , id ;$'), 'L → idL′'],
          [code('$;L′id'), code('id , id ;$'), 'match id'],
          [code('$;L′'), code(', id ;$'), 'L′ → ,idL′'],
          [code('$;L′id,'), code(', id ;$'), 'match ,'],
          [code('$;L′id'), code('id ;$'), 'match id'],
          [code('$;L′'), code(';$'), 'L′ → ε'],
          [code('$;'), code(';$'), 'match ;'],
          [code('$'), code('$'), 'accept'],
        ]) +
        '<p><strong>Common losses.</strong> Writing FOLLOW(L′) = {,} (that is FIRST); pushing <code>T L ;</code> in reading order (the stack must be <code>$;LT</code>); placing L′ → ε under $ (FOLLOW(L′) is {;} only). Leaving the output blank on match rows, as Lecture 10 p. 14 does, is also accepted.</p>',
    },
  };
})();
