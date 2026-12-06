(() => {
  "use strict";

  // Block 03 · Lexical analysis and Lex/Flex. Built fresh from blueprint.md (same folder);
  // lessons/02-lexer was not used. Authoring rules: research/ux-council/unified-spec.md §5 and §8.
  // Every Lex program and printed output below was compiled with flex 2.6.4 + cc and run
  // (the Yacc half of Mid-Sem Set A with bison -dy). See blueprint.md "Verification".

  const board = (content) => '<div class="study-diagram">' + content + '</div>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((p) => '<div>' + p + '</div>').join('') + '</div>';
  const span = (cls, text) => '<span class="' + cls + '">' + text + '</span>';
  const code = (text, cls) => cls ? '<code class="' + cls + '">' + text + '</code>' : '<code>' + text + '</code>';
  const pre = (lines) => '<pre>' + lines.join('\n') + '</pre>';
  const tiles = (chars, marks = {}) => '<div class="study-tiles">' + chars.map((s, i) =>
    '<span' + (marks[i] ? ' class="' + marks[i] + '"' : '') + '>' + s + '</span>').join('') + '</div>';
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
  const sp = '␣';
  const chars = (s) => [...s].map((c) => (c === ' ' ? sp : c));

  // ---------- the instructor's programs (exact text, blanks as printed) ----------
  const remidRules = (m = {}) => pre([
    '%%',
    span(m.r0 || '', '\\n') + '          {',
    '            nline++;',
    '            ' + (m.i1 || '____________________') + '; }       /* ITEM 1 */',
    span(m.r2 || '', '[^ \\t\\n]+') + ' {',
    '            ' + (m.i2a || '____________________') + ';        /* ITEM 2 */',
    '            ' + (m.i2b || '____________________') + ';',
    '            if (' + (m.i3 || '____________________') + ') {    /* ITEM 3 */',
    '                longest = yyleng;',
    '                strncpy(' + (m.i3b || '__________, __________') + ', sizeof(longWord) - 1);',
    '                longWord[sizeof(longWord) - 1] = \'\\0\';',
    '            }',
    '         }',
    span(m.r8 || '', '.') + '        { nchar++; }',
    '%%',
    '    printf("Longest word is: %s (Length: %d)\\n", ' + (m.i4 || '_______, _______') + ');   /* ITEM 4 */',
  ]);
  const remidKeep = '<p><strong>Re-Mid B Q2</strong> · rules: <code>\\n</code> · <code>[^ \\t\\n]+</code> · <code>.</code> · ' +
    'globals <code>nchar, nword, nline, longest, longWord[256]</code> · ITEM 5 input <code>Hi All !!!!!</code> then Enter</p>';
  const tryLex = (m = {}) => pre([
    '%%',
    '[\\t ]+ ;',
    span(m.rain || '', 'rain |'),
    'rose     { printf("%s!! That is my favorite.\\n", yytext); }',
    'love |',
    'story    { printf("%s!! I like a love story. ^_~\\n", yytext); }',
    span(m.chip || '', '"potato chip" |'),
    'potato |',
    'chip     { printf("%s...!! now and then, I have a potato chip.\\n", yytext); }',
    span(m.word || '', '[A-Za-z]+') + '         { printf("%s..., what is that?\\n", yytext); }',
    '.|\\n              { ECHO; }',
    '%%',
  ]);
  const exprL = (m = {}) => pre([
    '%{',
    '#include &lt;stdio.h&gt;',
    '#include &lt;stdlib.h&gt;',
    '#define YYSTYPE double',
    '#include "y.tab.h"',
    '%}',
    '/* TEST ITEM 1: Regular Expression for \'num\' */',
    m.i1 || '_______________________________________________________',
    '%%',
    '{num} {',
    '        ' + (m.i2 || '__________________') + ' = atof(yytext);   /* TEST ITEM 2 */',
    '        return NUM;',
    '      }',
    '[ \\t] ; /* Skip spaces and tabs */',
    '\\n { return \'\\n\'; }',
    '.     { return yytext[0]; }',
    '%%',
    'int yywrap() {',
    '   return 1;',
    '}',
  ]);

  window.courseLesson = {
    title: "Lexical analysis and Lex/Flex",
    intro: "Start from one line of code and end by filling every blank of both written Mid-Sem Q2s. You will see how the lexer feeds the parser, how longest match and rule order pick a token, how lookahead, comments and errors are handled, and how to read, build and trace a Lex program.",
    sources: [
      { name: "TOC & Compiler Design Syllabus 2026(1).md", detail: "Block lines 21–32: longest-match rule; priority ordering; lexical error types and recovery; single and multi-symbol lookahead; whitespace, line and block comments; token buffer, classification and token stream format; Lex/Flex file structure; action code and token return values; compilation workflow; manual vs generated trade-offs; toy language lexer; lexer testing." },
      { name: "CD MidSem 2026 Written Set B_2023.pdf (Re-Mid) · Q2", detail: "pp. 3–5, 5 marks: the char/word/line counter with the longest word, ITEMS 1–5, input Hi All !!!!!. The hook question; solved in steps 50–53." },
      { name: "CD MidSem 2026 Written Set A.docx.pdf · Q2", detail: "pp. 3–5, 5 marks: Expr.l + Expr.y calculator, TEST ITEMS 1–5 (num regex, yylval, pow rules, yyparse(), gcc command). Solved in steps 40–43." },
      { name: "Lecture 05 - Notes.pdf (Inside the Scanner)", detail: "p. 4 longest match; p. 5 the >=z trace; p. 6 priority table; pp. 8–9 error types and recovery (int x = 3@14;); pp. 11–14 lookahead, <<= chain, FORTRAN DO, double buffer; pp. 16–18 whitespace and comments; pp. 20–22 token buffer, classification, <type, lexeme, line>; pp. 23–24 the snippet token stream." },
      { name: "lectures/lecture-06/L9_Lex.pdf (Introducing Lex)", detail: "p. 2 lex.l → lex.yy.c → a.out pipeline; pp. 3–5 three parts, definitions, rules, user code and default main(); pp. 6–7 try_lex.l and its run; p. 8 yywrap() and its three options." },
      { name: "Lecture 07 - L10_Lex_Part2.pdf", detail: "p. 4 return values (NUMBER, 0, nothing) and yylval = atof(yytext); p. 7 ExprLang token table; p. 9 manual vs generated; pp. 11–13 testing: unit, boundary, ambiguity, error path, golden file, differential, never-firing rule." },
      { name: "Lecture 15 - Lec22_Lex_and_Yacc.pptx.pdf (Lex & Yacc guide)", detail: "p. 4 a = b + c * d → tokens; p. 5 yacc -d, lex, gcc build; pp. 7–9 pattern cheat sheet, longest match, ties go to the first rule, yytext/yyleng; p. 14 2^3^2 = 512; p. 16 integration and -ll -ly; p. 17 %token → #define 258 in y.tab.h, yylval, YYSTYPE." },
      { name: "sources/labs/lecture-15 and lecture-06", detail: "countLWC.l and LongestW.l (Re-Mid Q2 source), expr1.l/.y (Set A source), countID.l (default ECHO), TokenTypes.l (greedy comment), lexer.l (ExprLang). All rebuilt and run for this lesson." },
      { name: "subjects/compiler-design/notes/03-lexer.md", detail: "Verified block notes; every worked output used here was re-run with flex for this lesson." },
    ],
    chapters: [
      { title: "By the end: Re-Mid B Q2", time: 0, step: 1 },
      { title: "The lexer feeds the parser", time: 45.6, step: 4 },
      { title: "Longest match, then rule order", time: 105.0, step: 8 },
      { title: "Lookahead, buffers and comments", time: 204.8, step: 14 },
      { title: "Token buffer, classes and errors", time: 308.3, step: 20 },
      { title: "Inside a Lex file", time: 384.8, step: 25 },
      { title: "yytext, yyleng, yylval, yywrap", time: 480.0, step: 31 },
      { title: "Build it: flex, yacc, gcc", time: 565.9, step: 36 },
      { title: "Mid-Sem Set A Q2: the calculator", time: 638.9, step: 40 },
      { title: "ExprLang, hand-written vs Flex, testing", time: 725.4, step: 45 },
      { title: "Re-Mid B Q2 in her layout", time: 808.6, step: 50 },
      { title: "What to write in the exam", time: 888.9, step: 54 },
    ],
    steps: [
      // ---------- 1 · hook and recap ----------
      {
        title: "The question you will solve",
        keep: '',
        board: board(side(
          remidRules(),
          '<p>An incomplete Lex (.l) program designed to count characters (nchar), words (nword), and lines (nline), as well as isolate the longest continuous non-whitespace sequence in an input stream, is given below.</p>' +
          '<p class="is-focus"><strong>TEST ITEM 5:</strong> If a user sends the following interactive console execution input line: <code>Hi All !!!!!</code> What is the output of the last printf statement? <code>Longest word is:____________ (Length:______ )</code></p>' +
          '<p>Re-Mid Semester · Oct 2026 · Q2 · <strong>5 marks</strong></p>')),
        caption: "This is " + span('is-focus', "Re-Mid Set B Q2") + ", worth 5 of 15 marks. By step 53 you will fill all five items, starting from what a token is.",
        more: "The written Mid-Sem Set A asked the same shape of question about a Lex + Yacc calculator. Chapter 9 solves that one. The %{ %} block above declares <code>int nchar = 0, nword = 0, nline = 0; int longest = 0; char longWord[256] = \"\";</code> and the file uses <code>%option noyywrap</code>.",
      },
      {
        title: "Recap: lexeme, token, pattern",
        board: board(tiles(chars('count = 12 ;'), { 0: 'is-evidence', 1: 'is-evidence', 2: 'is-evidence', 3: 'is-evidence', 4: 'is-evidence' }) +
          table(['Word', 'Meaning', 'Example'], [
            ['Lexeme', 'the actual characters', code('count')],
            ['Token', 'the category of a lexeme', code('ID')],
            ['Pattern', 'the rule a category follows', code('letter(letter|digit)*')],
          ]) + '<p>Tokens in <code>count = 12 ;</code>: ' + span('is-hidden is-focus', '4: ID ASSIGN NUM SEMI') + '</p>'),
        caption: "The " + span('is-evidence', "lexeme count") + " is the text and ID is its token. Spaces separate lexemes but are " + span('is-focus', "not tokens") + " themselves.",
        predict: {
          prompt: "How many tokens does a C lexer produce for <code>count = 12 ;</code>?",
          options: ["4", "3", "12", "7"],
          correct: 0,
          explain: "count → ID, = → ASSIGN, 12 → NUM, ; → SEMI. The three spaces produce no token.",
          wrong: { 1: "The ; at the end is a token too (SEMI); only the spaces are dropped.", 2: "That counts characters. A token is a whole lexeme such as count, not one letter.", 3: "That counts the spaces as tokens. Whitespace is skipped and never reaches the parser." },
        },
      },
      {
        title: "Exam card: how her Q2 is built",
        board: board(examCard({
          question: "Both written Mid-Sem forms ask Q2 (5 marks): a lab Lex (or Lex + Yacc) file with five blanks, ending with “what is printed for this input?”",
          recipe: ["Read each pattern in words: <code>[0-9]+</code> one or more digits; <code>[^ \\t\\n]+</code> one or more characters that are not space, tab or newline; <code>.</code> any one character except newline; <code>\\n</code> newline.",
            "Fill each blank from what that pattern means.", "Trace the input one match per row.", "Copy the printf format exactly."],
          layout: "Item number, then the exact code for the blank; for the output, the full printed line.",
          traps: ["Treating punctuation as “not a word” in <code>[^ \\t\\n]+</code>.", "Writing the variable name in the wrong argument slot.", "Leaving out the spaces and brackets of the printf format."],
        })),
        caption: "Her Q2 is " + span('is-evidence', "a lab file with five blanks") + ". Reading each pattern in plain words is " + span('is-focus', "the first move") + " for every item.",
        more: "Source pattern: Re-Mid B Q2 merges lab countLWC.l and LongestW.l; Mid-Sem A Q2 extends lab expr1.l/expr1.y (research/teacher-style.md).",
      },
      // ---------- 2 · the lexer feeds the parser ----------
      {
        title: "Characters in, tokens out",
        board: board(flow([['a = b + c * d'], ['LEXER →', 'is-focus'], ['id = id + id * id'], ['PARSER →'], ['syntax tree']]) +
          '<p>' + span('is-evidence', 'Spaces and comments') + ' are read and dropped; they never reach the parser.</p>'),
        caption: "The " + span('is-evidence', "characters a = b + c * d") + " enter the first phase. The " + span('is-focus', "lexer") + " groups them into tokens, and the parser sees only those tokens.",
        more: "Analogy: reading a message aloud. First you split it into words; making sense of the words is the next person's job. Source: Lex &amp; Yacc guide p. 4.",
      },
      {
        title: "The parser asks, the lexer answers",
        board: board(table(['Who', 'Does what'], [
          [code('yyparse()'), 'the parser; calls ' + code('yylex()', 'is-evidence') + ' each time it needs a token'],
          [code('yylex()'), 'scans one lexeme, sets ' + code('yylval') + ' (its value), returns the token code'],
          [code('return 0'), 'end of input: the parser stops asking'],
        ]) + '<p>Who calls <code>yylex()</code> in a Lex + Yacc program? ' + span('is-hidden is-focus', 'yyparse()') + '</p>'),
        caption: "The " + span('is-evidence', "parser calls yylex()") + " once per token, on demand. Each call returns " + span('is-focus', "one token code") + ", with any value left in yylval.",
        predict: {
          prompt: "In a Lex + Yacc calculator, which function calls <code>yylex()</code>?",
          options: ["yyparse()", "main()", "yywrap()", "printf()"],
          correct: 0,
          explain: "Yacc's parser calls yylex() automatically every time it needs another token; main() only calls yyparse() (guide p. 17).",
          wrong: { 1: "main() calls yyparse(), not yylex(); the guide says you never call yylex() yourself in a Yacc program.", 2: "yywrap() is called BY the scanner at end of file; it does not ask for tokens.", 3: "printf only prints; it never reads input." },
        },
      },
      {
        title: "Each token is a record",
        board: board(side(
          '<p><code>a = a &lt;&lt; 2;</code></p>',
          pre(['&lt;ID,          "a",  line 1&gt;', '&lt;ASSIGN,      "=",  line 1&gt;', '&lt;ID,          "a",  line 1&gt;',
            span('is-focus', '&lt;SHL,         "&lt;&lt;", line 1&gt;'), '&lt;INT_LITERAL, "2",  line 1&gt;', '&lt;SEMI,        ";",  line 1&gt;',
            '&lt;EOF,         "",   line 1&gt;']))),
        caption: "Her slide writes each token as " + span('is-evidence', "&lt;type, lexeme, line&gt;") + ". " + span('is-focus', "&lt;&lt; is one SHL token") + ", and the stream ends with EOF.",
        more: "The records are collected into an array or handed out one at a time as the parser calls get_next_token().",
      },
      {
        title: "Exam card: what the lexer does",
        board: board(examCard({
          question: "Likely short answer: “What is the role of the lexical analyser? Give the token stream for <code>a = a &lt;&lt; 2;</code>.”",
          recipe: ["Reads characters, groups them into tokens.", "Drops whitespace and comments, counts lines.", "Hands one token per call to the parser (yylex / get_next_token).", "Reports characters that fit no pattern."],
          layout: "One line per token: <code>&lt;TYPE, \"lexeme\", line n&gt;</code>, ending with EOF.",
          traps: ["Giving whitespace or comments a token.", "Splitting <code>&lt;&lt;</code> or <code>&gt;=</code> into two tokens.", "Saying the lexer checks grammar: that is the parser."],
        })),
        caption: "The lexer turns " + span('is-evidence', "characters into tokens") + " for the parser. Write " + span('is-focus', "one record per token") + ", and give whitespace and comments none.",
      },
      // ---------- 3 · longest match, then rule order ----------
      {
        title: "Patterns overlap",
        board: board(table(['Short lexeme', 'Longer lexeme', 'The scanner takes'], [
          [code('='), code('=='), '== as one EQ'],
          [code('1'), code('12'), '12 as one NUM'],
          [code('int'), code('integer'), 'integer as one ID'],
          [code('&gt;', 'is-evidence'), code('&gt;='), span('is-focus', '?')],
        ])),
        caption: "Each " + span('is-evidence', "short lexeme") + " is the start of a longer one. The scanner needs a rule for " + span('is-focus', "which length to take") + ".",
        more: "Lecture 05 p. 4 and the Lex &amp; Yacc guide p. 8: “42 is one token, never two separate 4 and 2.”",
      },
      {
        title: "Trace >=z: accepting, but keep going",
        keep: '<p><strong>Scanner fragment</strong> · <code>START –&gt;→ GT</code> (accepting) · <code>GT –=→ GE</code> (accepting) · input <code>&gt;=z</code></p>',
        board: board(tiles(chars('>=z'), { 0: 'is-done', 1: 'is-evidence' }) +
          table(['Read so far', 'State', 'Accepting?', 'Next char', 'Decision'], [
            [code('&gt;'), 'GT', 'yes: bookmark at 1', [code('='), 'is-evidence'], ['keep reading', 'is-hidden is-focus']],
          ])),
        caption: "After &gt; the scanner is in " + span('is-evidence', "accepting state GT") + ", and = still has an arrow. Accepting alone does not stop it, so it " + span('is-focus', "keeps reading") + ".",
        predict: {
          prompt: "The scanner has read <code>&gt;</code> and is in accepting GT. The next character <code>=</code> has a transition. What happens?",
          options: ["Keep reading: consume = and move to GE", "Emit GT now", "Report a lexical error", "Retract > and start again"],
          correct: 0,
          explain: "Longest match: keep consuming while a transition exists. GT is only bookmarked (Lecture 05 p. 5).",
          wrong: { 1: "Emitting now would split >= into GT and ASSIGN; the arrow on = means a longer token is still possible.", 2: "Nothing is wrong: > and >= are both legal tokens.", 3: "Retracting happens only when the scanner is stuck, and here = has an arrow." },
        },
      },
      {
        title: "Stuck at z: back up, emit, retract",
        board: board(tiles(chars('>=z'), { 0: 'is-evidence', 1: 'is-evidence', 2: 'is-clash' }) +
          table(['Read so far', 'State', 'Accepting?', 'Next char', 'Decision'], [
            [code('&gt;'), 'GT', 'yes: bookmark 1', code('='), 'keep reading'],
            [code('&gt;='), 'GE', 'yes: bookmark 2', [code('z'), 'is-clash'], 'stuck'],
            ['', '', '', '', [code('emit &lt;GE, "&gt;="&gt;, retract z'), 'is-focus']],
          ])),
        caption: "Peeking " + span('is-evidence', "z finds no arrow") + " from GE, so the scanner is stuck. It returns to the last bookmark and " + span('is-focus', "emits GE") + ", leaving z for the next token.",
        more: "Exam definition (Lecture 05 p. 4): keep consuming characters as long as some transition exists; when stuck, back up to the last position where the scanner was in an accepting state. Also called maximal munch.",
      },
      {
        title: "iffy: longest match beats the keyword",
        keep: '',
        board: board(tiles(chars('iffy'), { 0: 'is-evidence', 1: 'is-evidence', 2: 'is-evidence', 3: 'is-evidence' }) +
          table(['Rule (in file order)', 'Matches', 'Length'], [
            [code('"if"'), code('if'), '2'],
            [code('[a-z]+'), code('iffy', 'is-evidence'), '4'],
          ]) + '<p>Token for <code>iffy</code>: ' + span('is-hidden is-focus', 'ID') + '</p>'),
        caption: "The " + span('is-evidence', "identifier rule matches 4 characters") + " and the keyword rule only 2. Length is checked first, so " + span('is-focus', "iffy is one token") + ".",
        predict: {
          prompt: "Lecture 05 p. 6. Type the token produced for <code>iffy</code> (IF or ID).",
          answer: ["ID", "identifier"],
          explain: "[a-z]+ matches all four letters; the keyword match \"if\" is only two long, so longest match picks ID.",
          wrong: { "IF": "IF would leave fy behind as a second token; the 4-letter identifier match is longer, and longer always wins first." },
        },
      },
      {
        title: "A tie goes to the rule written first",
        board: board(side(
          table(['Input', '"if" first', '[a-z]+ first'], [
            [code('if'), [code('IF'), 'is-focus'], [code('ID'), 'is-clash']],
            [code('iffy'), code('ID'), code('ID')],
          ]),
          '<p>With <code>[a-z]+</code> above <code>"if"</code>, flex prints:</p>' + pre(['warning, rule cannot be matched']))),
        caption: "On " + span('is-evidence', "if both rules match 2 characters") + ", a tie. Lex picks " + span('is-focus', "the earlier rule") + ", so keywords go above identifiers or they can never match.",
        more: "Checked with flex 2.6.4 on a small lexer (new example): with the keyword rule first, <code>if iffy&gt;=12</code> prints <code>IF ID(iffy) GE NUM(12)</code>; swapped, it prints <code>ID(if) ID(iffy) GE NUM(12)</code> and flex warns that the \"if\" rule cannot be matched. Guide p. 8: “Ties go to whichever rule is listed first in the lex file.”",
      },
      {
        title: "Exam card: which token wins",
        board: board(examCard({
          question: "Likely: “Explain the longest-match rule and priority ordering with an example.” Also every “what is printed” trace.",
          recipe: ["At the current position, list every rule that matches and its length.", "The longest match wins.", "Only on an equal-length tie, the rule listed first wins.", "Unconsumed characters start the next token."],
          layout: "Definition in one sentence each, then <code>&gt;=z</code> (emit GE, retract z) and <code>if</code> / <code>iffy</code> (IF / ID).",
          traps: ["Thinking rule order beats length: <code>iffy</code> is never IF + fy.", "Stopping at the first accepting state (GT).", "Putting <code>[a-z]+</code> above the keywords."],
        })),
        caption: "Compare " + span('is-evidence', "match lengths") + " first. " + span('is-focus', "Rule order only breaks a tie") + ", so keywords must be listed above identifiers.",
      },
      // ---------- 4 · lookahead, buffers, comments ----------
      {
        title: "Peek: look without consuming",
        board: board(table(['After reading', 'Peek next char', 'Decision'], [
          [code('='), code('=') + ' / other', 'EQ / ASSIGN'],
          [code('/'), code('/') + ' · ' + code('*') + ' · other', 'line comment · block comment · DIVIDE'],
          [code('4 2'), [code('x'), 'is-evidence'], [code('emit NUM "42", retract x'), 'is-focus']],
        ])),
        caption: "Peeking " + span('is-evidence', "x after 42") + " shows it is not a digit. The scanner " + span('is-focus', "emits NUM 42") + " and leaves x unconsumed for the next token.",
        more: "Lecture 05 p. 11: the / case has three branches but still needs only ONE peek, because one next character decides it.",
      },
      {
        title: "Multi-symbol lookahead is a chain of single peeks",
        board: board(tiles(chars('<<='), { 0: 'is-done', 1: 'is-evidence', 2: 'is-evidence' }) +
          table(['Consume', 'Peek #1', 'Peek #2', 'Result'], [
            [code('&lt;'), code('&lt;') + ' yes → consume', code('=') + ' yes → consume', code('SHL_ASSIGN "&lt;&lt;="')],
          ]) + '<p>Characters inspected by each peek: ' + span('is-hidden is-focus', 'exactly one') + '</p>'),
        caption: "Scanning " + span('is-evidence', "&lt;&lt;= uses two peeks") + " after the first &lt;. Each peek " + span('is-focus', "inspects one character") + ", one after another.",
        predict: {
          prompt: "To scan <code>&lt;&lt;=</code>, the scanner consumes <code>&lt;</code> and then peeks twice. How many characters does each peek inspect?",
          options: ["Exactly one", "Two at once", "All remaining characters", "None: it uses a lookup table"],
          correct: 0,
          explain: "Lecture 05 p. 12: multi-symbol lookahead is resolved as a chain of single-character peeks, never one atomic look at two characters.",
          wrong: { 1: "The slide says “never one atomic look at two characters at once”; peek #2 happens only after peek #1 succeeds.", 2: "The chain is fixed by the operator set: at most two more characters here.", 3: "Each peek is an ordinary DFA-style move on one character." },
        },
      },
      {
        title: "Unbounded lookahead and the double buffer",
        board: board(side(
          table(['Fixed chain', 'Unbounded'], [
            [code('*  *=  **=  &lt;&lt;='), code('DO 5 I = 1,25') + ' (loop) vs ' + code('DO 5 I = 1.25') + ' (assignment)'],
            ['peeks known in advance', [span('is-evidence', ', or . comes after a numeral of any length'), '']],
          ]),
          pre(['buffer 1: | i n t ␣ x ␣ = ␣ 3 eof |', '              ^lexemeBegin  ^forward', 'buffer 2: | ; ␣ y ␣ = ␣ 1 ...     eof |']) +
          '<p>' + span('is-focus', 'Sentinel eof') + ': one test checks the character and the buffer edge.</p>')),
        caption: "In FORTRAN the " + span('is-evidence', "deciding comma or dot") + " comes after a numeral of any length, so no fixed peek count works. Scanners keep two buffers with a " + span('is-focus', "sentinel") + " at each end.",
        more: "Lecture 05 pp. 13–14. lexemeBegin marks where the current token started; forward scans ahead. When forward reaches the end of one buffer, the other is already refilled, so lookahead never waits on the disk.",
      },
      {
        title: "Whitespace and comments make no token",
        keep: '<p><strong>Lecture 05 snippet</strong> · line 1 <code>int total = 12;  // running sum</code> · lines 2–3 <code>/* accumulate … values */</code> · line 4 <code>if (total &gt;= max) total = 0;</code></p>',
        board: board(pre(['1  int total = 12;          ' + span('is-done', '// running sum'), '2  ' + span('is-evidence', '/* accumulate'),
          '3  ' + span('is-evidence', '     values */'), '4  if (total &gt;= max) total = 0;']) +
          '<p>Line number of the token ' + code('if') + ': ' + span('is-hidden is-focus', '4') + '</p>'),
        caption: "The " + span('is-evidence', "block comment's newlines") + " still increment line_no. So the keyword if is reported on " + span('is-focus', "line 4") + ", not line 2.",
        predict: {
          prompt: "A pre-scan loop skips whitespace and both comments. Type the line number recorded for the keyword <code>if</code>.",
          answer: ["4", "line 4"],
          explain: "Every \\n increments line_no, including the two inside /* … */ (Lecture 05 pp. 16–18); the 16-token stream ends with EOF on line 5.",
          wrong: { "2": "That is the line count with the comment's newlines ignored; the comment's newlines still count.", "1": "Lines 2–3 are inside the comment, but they are still lines of source." },
        },
      },
      {
        title: "Skipping in Lex, and a greedy-comment trap",
        board: board(side(
          pre(['[ \\t\\r]+    { /* whitespace: skip */ }', '"//".*      { /* line comment: skip */ }', span('is-evidence', '"/*"(.|\\n)*"*/"') + '  {printf("\\n%s &lt;comment&gt;",yytext);}']),
          '<p>Input <code>/* a */ x /* b */</code> gives ' + span('is-hidden is-focus', 'ONE comment token that swallows x') + '</p>')),
        caption: "In Lex a skip rule is a pattern with " + span('is-evidence', "an empty action") + ". The lab's comment rule (.|\\n)* is greedy, so " + span('is-focus', "it runs to the last */") + ".",
        predict: {
          prompt: "Lab TokenTypes.l uses <code>\"/*\"(.|\\n)*\"*/\"</code>. What does it do with <code>/* a */ x /* b */</code>?",
          options: ["One comment from the first /* to the last */, swallowing x", "Two comments, and x as an identifier", "An unterminated-comment error", "It matches only /* a */ and stops"],
          correct: 0,
          explain: "Longest match: (.|\\n)* can also eat */ x /*, so the longest possible match ends at the final */. Verified with flex.",
          wrong: { 1: "That is what a careful hand-written loop does, stopping at the first */; the regex has no such stop.", 2: "There is a closing */, at the very end.", 3: "Stopping at the first */ would be the SHORTER match; Lex always takes the longest." },
        },
      },
      {
        title: "Exam card: lookahead and skipping",
        board: board(examCard({
          question: "Likely: “Differentiate single and multi-symbol lookahead” or “How does a scanner skip comments?”",
          recipe: ["Peek = look at the next char without consuming it.", "Multi-symbol = a fixed chain of single peeks (<code>&lt;&lt;=</code>).", "Unbounded (FORTRAN DO) needs buffering or backtracking.", "Pre-scan loop: skip spaces, <code>//</code> to newline, <code>/*</code> to <code>*/</code>; <code>line_no++</code> on every \\n."],
          layout: "Definition + the <code>&lt;&lt;=</code> table; for comments, the skip loop or the two Lex skip rules.",
          traps: ["Saying multi-symbol peeks two characters at once.", "Losing line numbers inside block comments.", "Forgetting EOF inside /* is an unterminated-comment error."],
        })),
        caption: "A peek " + span('is-evidence', "inspects one character") + " without consuming it. Skipped text still " + span('is-focus', "counts its newlines") + ".",
      },
      // ---------- 5 · token buffer, classes, errors ----------
      {
        title: "The token buffer",
        keep: '',
        board: board(pre(['char buf[MAX_LEXEME];  int i = 0;', 'buf[i++] = first_char;', 'while ((c = fgetc(src)) != EOF &amp;&amp; isalnum(c))',
          '    if (i &lt; MAX_LEXEME - 1) buf[i++] = c;   // guarded', span('is-focus', 'if (c != EOF) ungetc(c, src);            // 1-char pushback'),
          "buf[i] = '\\0';                           // C string"])),
        caption: "The loop reads " + span('is-evidence', "one character too many") + " to see the word end. " + span('is-focus', "ungetc pushes it back") + ", and a null byte turns buf into a string.",
        more: "Lecture 05 p. 20: fixed-size array, an index guarded against overflow, reset to 0 for every token, null-terminated before classification.",
      },
      {
        title: "Classify the word by its shape",
        board: board(table(['Shape of buf', 'Token type'], [
          ['all digits', code('TOK_INT_LITERAL')],
          [span('is-evidence', '[a-z] followed by digits'), code('TOK_IDENTIFIER')],
          ['word-shaped, neither', code('TOK_ERROR')],
          ['single symbol = ( ;', 'classified during the peek chain'],
        ]) + '<p><code>buf = "ab"</code> → ' + span('is-hidden is-focus', 'TOK_ERROR') + '</p>'),
        caption: "This language's " + span('is-evidence', "identifier shape") + " is one lowercase letter followed by digits. " + span('is-focus', "ab has no digit") + ", so it is word-shaped but matches neither class.",
        predict: {
          prompt: "Lecture 05 p. 21 rules. Type the token type for the buffered word <code>ab</code> (INT_LITERAL, IDENTIFIER or ERROR).",
          answer: ["ERROR", "TOK_ERROR"],
          explain: "ab is not all digits, and b is not a digit, so it breaks [a-z] followed by digits: TOK_ERROR.",
          wrong: { "IDENTIFIER": "In this course language an identifier needs digits after the letter (x1, a12); ab has none.", "TOK_IDENTIFIER": "In this course language an identifier needs digits after the letter (x1, a12); ab has none." },
        },
      },
      {
        title: "Five kinds of lexical error",
        board: board(table(['Error type', 'Example', 'Why it fails'], [
          [span('is-focus', 'Illegal character'), code('@'), 'not in any token\'s alphabet'],
          ['Unterminated string', code('"hello'), 'no closing quote before newline/EOF'],
          ['Unterminated block comment', code('/* note…'), 'no */ before EOF'],
          ['Malformed number', code('3.14.5') + ' · ' + code('2e'), 'no complete numeric pattern'],
          ['Invalid escape', code("'\\q'"), '\\q is not defined'],
        ])),
        caption: "In every row " + span('is-evidence', "no token pattern matches") + " at the current position. The scanner must decide what to do next, " + span('is-focus', "not just halt") + ".",
        more: "Lecture 05 p. 8. Analogy: a teacher checking spellings circles every mistake and keeps reading; she does not throw the copy away at the first one.",
      },
      {
        title: "Recover and keep scanning",
        board: board(side(
          table(['#', 'Strategy', 'Used for'], [
            ['1', 'Never stop at the first error', 'every error'],
            ['2', [span('is-evidence', 'Delete'), ''], 'illegal character'],
            ['3', 'Insert', [span('is-hidden is-focus', 'unterminated string: close it at end of line'), '']],
            ['4', 'Synchronize', 'skip to a safe point (EOF)'],
          ]),
          '<p><code>int x = 3@14;</code><br>→ illegal <code>@</code> at line 1, delete it → <code>int x = 3 14 ;</code></p>')),
        caption: "Her example " + span('is-evidence', "deletes the illegal @") + " and resumes. An unterminated string is repaired by " + span('is-focus', "inserting the missing quote") + ".",
        predict: {
          prompt: "Lecture 05 p. 9. Which recovery fits an unterminated string <code>\"hello</code>?",
          options: ["Insert: treat it as closed at end of line", "Delete the whole program", "Synchronize to end of file", "Stop compiling at once"],
          correct: 0,
          explain: "Insert pretends the missing terminator was there, so scanning continues on the next line.",
          wrong: { 1: "No strategy discards the program; strategy 1 is to keep scanning.", 2: "Synchronize is for bigger structural errors; skipping to EOF would hide later errors.", 3: "Strategy 1 is “never stop at the first error”, so every error appears in one compile." },
        },
      },
      {
        title: "Exam card: buffer, classify, recover",
        board: board(examCard({
          question: "Likely: “List the lexical error types with an example and the recovery strategies.”",
          recipe: ["Buffer: <code>buf[MAX_LEXEME]</code>, guarded index, reset per token, <code>'\\0'</code>, <code>ungetc</code>.", "Classify word-shaped lexemes after buffering, symbols during the peek chain.", "5 errors: illegal char, unterminated string, unterminated comment, malformed number, bad escape.", "4 recoveries: never stop, delete, insert, synchronize."],
          layout: "A table: error type | example | recovery.",
          traps: ["Saying the scanner stops at the first error.", "Calling a missing ; a lexical error (that is the parser's)."],
        })),
        caption: "A lexical error means " + span('is-evidence', "no pattern matches") + ". " + span('is-focus', "Report it, repair it, keep scanning") + ", so all errors appear in one compile.",
      },
      // ---------- 6 · the Lex file ----------
      {
        title: "A Lex file has three parts",
        board: board(pre([span('is-evidence', 'Definitions') + '    %{ C code copied as-is %}   +   name   pattern', span('is-focus', '%%'),
          'Rules          pattern   { action }', '%%', 'User code      main(), yywrap(), helpers: copied as-is'])),
        caption: "The three parts are always in this order. A " + span('is-focus', "%% line") + " separates definitions from rules and rules from user code.",
        more: "L9_Lex p. 3. Analogy: a restaurant order sheet. The top lists the ingredients, the middle says “if the customer says X, do Y”, the bottom holds the manager's own notes.",
      },
      {
        title: "Definitions: C code and named patterns",
        board: board(side(
          pre(['%{', 'int count;          /* copied into lex.yy.c */', '%}', span('is-focus', 'digit    [0-9]'), 'letter   [a-zA-Z]', '%option noyywrap', '%%', span('is-evidence', '{letter}+') + '   { count++; }']),
          '<p>Name, spaces, pattern. No braces, no action. Use it in a rule as <code>{digit}</code>.</p>')),
        caption: "A definition is " + span('is-focus', "a name, then a pattern") + ". The rules section refers to it in braces, as in " + span('is-evidence', "{letter}+") + ".",
        more: "L9_Lex p. 4 shorthands: <code>letter [a-zA-Z]</code>, <code>digit [0-9]</code>, <code>punct [,.:;!?]</code>, <code>nonblank [^ \\t]</code>.",
      },
      {
        title: "Rules and user code",
        board: board(side(
          pre(['rain |', 'rose     { printf("%s!! That is my favorite.\\n", yytext); }']),
          '<p>' + span('is-focus', '|') + ' = “same action as the next rule”.</p><p>Empty user code? Lex supplies:</p>' + pre(['int main() {', '    yylex();', '    return 0;', '}']))),
        caption: "Each rule is " + span('is-evidence', "a pattern, then an action in braces") + ". An action written as " + span('is-focus', "|") + " shares the next rule's action.",
        more: "L9_Lex p. 5: yylex() is called until input runs out; its return value is the token type, and 0 signals end of input.",
      },
      {
        title: "Trace try_lex.l on rainbow",
        keep: '<p><strong>try_lex.l</strong> (L9_Lex p. 6) · rule order: <code>[\\t ]+</code> · <code>rain|rose</code> · <code>love|story</code> · <code>"potato chip"|potato|chip</code> · <code>[A-Za-z]+</code> · <code>.|\\n ECHO</code></p>',
        board: board(tryLex({ rain: 'is-done', word: 'is-evidence' }) +
          tiles(chars('rainbow')) + '<p>Printed: ' + span('is-hidden is-focus', 'rainbow..., what is that?') + '</p>'),
        caption: "On rainbow, rain matches 4 characters but " + span('is-evidence', "[A-Za-z]+ matches 7") + ". Longest wins, so the " + span('is-focus', "generic reply") + " is printed.",
        predict: {
          prompt: "Type the line try_lex.l prints for the input <code>rainbow</code>.",
          answer: ["rainbow..., what is that?"],
          explain: "[A-Za-z]+ matches all 7 letters, longer than rain (4), so its printf runs with yytext = rainbow. Verified with flex.",
          wrong: { "rain!! That is my favorite.": "That takes rain (4) and ignores the 7-letter match; longest match comes first.", "rainbow!! That is my favorite.": "The rain rule matches only the 4 letters r-a-i-n, never rainbow." },
        },
      },
      {
        title: "Ties, and text no rule matches",
        board: board(side(
          table(['Input', 'Why', 'Printed'], [
            [code('rain'), 'tie 4 = 4 → earlier rule', code('rain!! That is my favorite.')],
            [code('potato chip'), '"potato chip" 11 beats potato 6', code('potato chip...!! now and then, …')],
          ]),
          '<p>countID.l has no catch-all. Input <code>int a1 = b2 + 3;</code> prints</p>' +
          pre([span('is-focus', '  =  + 3;'), 'number of identifiers = 3']))),
        caption: "Characters that " + span('is-evidence', "no pattern matches") + " are copied to the output by default. That is why countID.l " + span('is-focus', "echoes = + 3 ;") + " before its count.",
        more: "Checked with flex: countID.l's only rule is <code>{letter}({letter}|{digit})*</code>, so <code>int</code>, <code>a1</code> and <code>b2</code> are counted (int too: there is no keyword rule), and the spaces, =, +, 3, ; and newline are ECHOed.",
      },
      {
        title: "Exam card: reading a Lex file",
        board: board(examCard({
          question: "Likely: “Explain the structure of a Lex program” or a blank in the definitions section (Mid-Sem A TEST ITEM 1).",
          recipe: ["Definitions: <code>%{ C %}</code>, then <code>name pattern</code>, <code>%option</code>.", "<code>%%</code>, then rules: <code>pattern { action }</code>; <code>|</code> shares the next action.", "<code>%%</code>, then user code; empty → default <code>main()</code> calling <code>yylex()</code>.", "Unmatched characters are ECHOed."],
          layout: "The three-part skeleton with one line in each part.",
          traps: ["Writing an action in the definitions section.", "Forgetting unmatched text is printed (ECHO)."],
        })),
        caption: "Definitions, " + span('is-evidence', "%%") + ", rules, %%, user code. In definitions write " + span('is-focus', "name then pattern") + ", with no action.",
      },
      // ---------- 7 · yytext, yyleng, yylval, yywrap ----------
      {
        title: "yytext and yyleng",
        keep: '',
        board: board(tiles(chars('Hi All !!!!!'), { 3: 'is-done', 4: 'is-done', 5: 'is-done', 7: 'is-evidence', 8: 'is-evidence', 9: 'is-evidence', 10: 'is-evidence', 11: 'is-evidence' }) +
          table(['Match', 'yytext', 'yyleng'], [
            ['All', code('"All"'), '3'],
            ['!!!!!', [code('"!!!!!"'), 'is-evidence'], ['5', 'is-hidden is-focus']],
          ])),
        caption: "yytext is " + span('is-evidence', "the matched text") + " and yyleng its length. Both are " + span('is-focus', "reset on every match") + ".",
        predict: {
          prompt: "The rule <code>[^ \\t\\n]+</code> has just matched <code>!!!!!</code>. Type the value of <code>yyleng</code>.",
          answer: ["5"],
          explain: "yyleng counts the characters in yytext: five exclamation marks.",
          wrong: { "3": "3 was yyleng for the previous match, All; it changes on every match.", "1": "The whole run !!!!! is one match, not five matches of one character." },
        },
      },
      {
        title: "yylval and the return value",
        board: board(pre(['{num}  { ' + span('is-focus', 'yylval = atof(yytext);') + '   /* the value  */', '         return NUM; }          /* the code   */']) +
          table(['Action ends with', 'Meaning'], [
            [code('return NUM;'), 'token code; its value is already in yylval'],
            [code('return yytext[0];'), 'a single character such as + is its own code'],
            ['no return', 'skip it and keep scanning (spaces, comments)'],
            [code('yylex()') + ' returns 0', 'end of input'],
          ])),
        caption: "yytext holds " + span('is-evidence', "the text \"12.5\"") + ", but the parser needs a number. " + span('is-focus', "yylval = atof(yytext)") + " stores the value before the token code is returned.",
        more: "Lecture 07 p. 4: “yytext holds the matched characters, yylval carries the semantic value the parser will read, and the return value is the token's identity.” Its slide form is <code>yylval.num = atof(yytext); return FLOAT;</code>.",
      },
      {
        title: "How both files agree on token codes",
        board: board(flow([['%token NUM  (Expr.y)'], ['yacc -d →'], ['#define NUM 258  (y.tab.h)', 'is-evidence'], ['#include →'], ['Expr.l']]) +
          '<p>Codes 0–255 are kept for single characters, so <code>return yytext[0];</code> for <code>+</code> returns ' + span('is-hidden is-focus', "'+' (43), which Yacc reads as the token '+'") + '</p>'),
        caption: "Named tokens get " + span('is-evidence', "codes from 258 in y.tab.h") + ". A single character can be " + span('is-focus', "its own code") + ", because 0–255 are left free for characters.",
        predict: {
          prompt: "Why can Expr.l return <code>yytext[0]</code> for <code>+</code> without declaring a token?",
          options: ["Codes 0–255 are reserved for single characters, and Yacc reads '+' as a token", "yytext[0] is always 0, which means end of input", "Yacc ignores operators", "+ is defined in y.tab.h as 258"],
          correct: 0,
          explain: "Guide p. 17: token values 0–255 are reserved for character literals; generated names start around 258.",
          wrong: { 1: "yytext[0] is the first matched character, '+', not 0. Only a returned 0 means end of input.", 2: "The grammar uses '+' in expr : expr '+' term, so the parser must receive it.", 3: "Only %token names such as NUM get 258+; '+' is never declared." },
        },
      },
      {
        title: "yywrap(): what happens at end of file",
        board: board(table(['Option', 'Code'], [
          ['Write your own', code('int yywrap() { return 1; }', 'is-focus')],
          ['Link the default', code('gcc lex.yy.c -ll') + ' (flex: ' + code('-lfl') + ')'],
          ['Opt out', code('%option noyywrap')],
        ]) + '<p>Return ' + span('is-evidence', '1 = no more input, stop') + '; return 0 = you pointed <code>yyin</code> at another file, keep scanning.</p>'),
        caption: "At end of file Lex calls yywrap(), and " + span('is-evidence', "returning 1 means stop") + ". Mid-Sem A " + span('is-focus', "writes its own") + "; Re-Mid B uses %option noyywrap.",
        more: "L9_Lex p. 8. Without any of the three, the link step fails with an undefined yywrap.",
      },
      {
        title: "Exam card: the yy names",
        board: board(examCard({
          question: "Likely blanks: <code>____ = atof(yytext);</code>, <code>nchar += ____;</code>, <code>strncpy(____, ____, …)</code>, or “what does yywrap return?”",
          recipe: ["<code>yytext</code>: matched text (char *).", "<code>yyleng</code>: its length.", "<code>yylval</code>: value for the parser (type YYSTYPE).", "<code>return CODE;</code> token code; 0 = end; no return = skip.", "<code>yywrap()</code>: 1 = stop."],
          layout: "Write the exact identifier in the blank, spelled as in the program.",
          traps: ["<code>yytext = atof(...)</code> instead of yylval.", "<code>nchar++</code> where the whole run needs <code>+= yyleng</code>.", "Calling <code>yylex()</code> from a Yacc main."],
        })),
        caption: "yytext is " + span('is-evidence', "text") + ", yyleng a length, yylval " + span('is-focus', "the value for the parser") + ". Return gives the code, and yywrap() returns 1 to stop.",
      },
      // ---------- 8 · build ----------
      {
        title: "Build a lexer on its own",
        board: board(flow([['lex.l'], ['flex →'], ['lex.yy.c', 'is-focus'], ['gcc →'], ['a.out'], ['input →'], ['tokens']]) +
          pre(['$ flex try_lex.l', '$ gcc lex.yy.c            (add -ll / -lfl if you wrote no main or yywrap)', '$ ./a.out'])),
        caption: "Flex turns the .l file into " + span('is-focus', "C source named lex.yy.c") + ". " + span('is-evidence', "gcc compiles it") + " into a.out, which turns input into tokens.",
        more: "L9_Lex pp. 2 and 7: each stage's output feeds the next.",
      },
      {
        title: "Build Lex + Yacc together",
        board: board(pre(['$ flex Expr.l          → lex.yy.c', '$ ' + span('is-evidence', 'yacc -d Expr.y') + '        → y.tab.c  y.tab.h', '$ ' + span('is-hidden is-focus', 'gcc lex.yy.c y.tab.c -o result -lm')])),
        caption: "yacc -d writes the " + span('is-evidence', "y.tab.h header") + " that Expr.l includes. The final step " + span('is-focus', "compiles both C files together") + ", names the program and links the maths library.",
        predict: {
          prompt: "Mid-Sem A TEST ITEM 5. Type the command that compiles the project into an executable named <code>result</code> (the parser calls <code>pow()</code>).",
          answer: ["gcc lex.yy.c y.tab.c -o result -lm", "gcc y.tab.c lex.yy.c -o result -lm", "cc lex.yy.c y.tab.c -o result -lm", "gcc lex.yy.c y.tab.c -lm -o result", "gcc -o result lex.yy.c y.tab.c -lm"],
          whitespace: 'tokens',
          explain: "Both generated C files go into one gcc call; -o result names the executable; -lm links pow(). yywrap() and main() are written in the files, so -ll -ly are not needed.",
          wrong: { "gcc lex.yy.c y.tab.c -o result": "Correct shape, but Expr.y calls pow() from math.h; add -lm to link the maths library.", "gcc Expr.l Expr.y -o result": "gcc compiles C, not .l or .y; compile the generated lex.yy.c and y.tab.c." },
        },
      },
      {
        title: "Lex vs Flex",
        board: board(table(['', 'Lex', 'Flex'], [
          ['What', 'the original Unix scanner generator', [span('is-focus', '“fast lex”, the free re-implementation used today'), '']],
          ['Input file', '.l, same three parts', '.l, same three parts'],
          ['Output', code('lex.yy.c'), code('lex.yy.c')],
          ['Default library', code('-ll'), code('-lfl')],
          [span('is-evidence', '%option lines'), 'no', 'yes: ' + code('noyywrap') + ', ' + code('yylineno')],
        ])),
        caption: "Flex reads " + span('is-evidence', "the same three-part .l file") + " and writes the same lex.yy.c. It is " + span('is-focus', "the free, faster version") + " we actually run, and it adds %option lines.",
        more: "Her slides write “flex / lex” and “-ll / -lfl” side by side (L9_Lex pp. 2, 8), so either name is accepted in her answers. Both labs use %option noyywrap, a Flex feature.",
      },
      {
        title: "Exam card: build commands",
        board: board(examCard({
          question: "Mid-Sem A TEST ITEM 5: “Following flex Expr.l and yacc -d Expr.y, write the command to compile into an executable named result.”",
          recipe: ["Lex only: <code>flex f.l</code> → <code>gcc lex.yy.c</code> → <code>./a.out</code>.", "With Yacc: <code>yacc -d f.y</code> (or <code>bison -dy f.y</code>) makes y.tab.c and y.tab.h.", "<code>gcc lex.yy.c y.tab.c -o name</code>, plus <code>-lm</code> for pow().", "<code>-ll -ly</code> only if main or yywrap is missing."],
          layout: "<code>gcc lex.yy.c y.tab.c -o result -lm</code>",
          traps: ["Compiling the .l or .y file directly.", "Forgetting <code>-d</code>, so no y.tab.h.", "Leaving out <code>-o result</code> when the name is asked for."],
        })),
        caption: "The generated " + span('is-evidence', "lex.yy.c and y.tab.c") + " are compiled " + span('is-focus', "in one gcc call") + ". Add -o for the name and -lm for pow().",
      },
      // ---------- 9 · Mid-Sem Set A Q2 ----------
      {
        title: "TEST ITEM 1: the num definition",
        keep: '<p><strong>Mid-Sem A Q2</strong> · Expr.l + Expr.y evaluate expressions such as <code>2.5*2+1</code> · <code>#define YYSTYPE double</code> in both files</p>',
        board: board(exprL({ i1: span('is-hidden is-focus', 'num   [0-9]+(\\.[0-9]+)?') }) +
          '<p>Must match ' + span('is-evidence', 'positive integers and optional decimal fractions') + ': ✓ 7 ✓ 12.5 ✗ .5 ✗ 5.</p>'),
        caption: "Item 1 sits in the " + span('is-evidence', "definitions section") + ", so the answer is a name then a pattern. The pattern needs digits, then " + span('is-focus', "an optional dot-and-digits") + " group.",
        predict: {
          prompt: "Type the definition line for <code>num</code> (name, then pattern).",
          answer: ["num [0-9]+(\\.[0-9]+)?", "num [0-9]+(\".\"[0-9]+)?", "num {digit}+(\\.{digit}+)?", "[0-9]+(\\.[0-9]+)?"],
          explain: "[0-9]+ one or more digits; (\\.[0-9]+)? optionally a literal dot and more digits. Checked with flex: 7 and 12.5 match as one num.",
          hint: "A plain . means any character; write \\. for a literal dot.",
          wrong: { "num [0-9]+(.[0-9]+)?": "An unescaped . matches ANY character, so 1x5 would be one number; write \\. for a literal dot.", "num [0-9]*(\\.[0-9]+)?": "[0-9]* allows zero digits, so .5 would match; the question asks for numbers with digits before the point." },
        },
      },
      {
        title: "TEST ITEM 2: pass the value with yylval",
        board: board(exprL({ i1: 'num   [0-9]+(\\.[0-9]+)?', i2: span('is-focus', 'yylval') })),
        caption: "The blank receives " + span('is-evidence', "the converted value atof(yytext)") + ". The parser's value placeholder is " + span('is-focus', "yylval") + ", declared double through YYSTYPE.",
        more: "Common wrong answer: <code>yytext</code>. yytext is the text itself; assigning a double to it is a type error.",
      },
      {
        title: "TEST ITEM 3: right-associative ^",
        keep: '',
        board: board(pre(['expr : expr \'+\' term { $$ = $1 + $3; } | term ;', 'term : term \'*\' pow  { $$ = $1 * $3; } | pow ;',
          'pow  : ' + span('is-focus', "factor '^' pow") + '   { $$ = pow($1, $3); }', '     | ' + span('is-evidence', 'factor') + '            /* no action */',
          '     ;', "factor : '(' expr ')' { $$ = $2; } | NUM { $$ = $1; } ;"]) +
          '<p><code>2^3^2</code> prints ' + span('is-hidden', 'Result = 512') + '</p>'),
        caption: "pow sits " + span('is-evidence', "between term and factor") + ", so ^ binds tighter than *. " + span('is-focus', "Recursion on the right") + " makes 2^3^2 group as 2^(3^2).",
        predict: {
          prompt: "With <code>pow : factor '^' pow | factor</code>, what does the calculator print for <code>2^3^2</code>?",
          options: ["Result = 512", "Result = 64", "Result = 12", "Syntax Error: Incorrect expression"],
          correct: 0,
          explain: "Right recursion groups 2^(3^2) = 2^9 = 512, matching the guide p. 14. Built with flex + bison -dy and run.",
          wrong: { 1: "64 = (2^3)^2 comes from the left-recursive pow : pow '^' factor (verified); this rule recurses on the right.", 2: "That adds or multiplies; $$ = pow($1, $3) raises to a power.", 3: "The grammar accepts ^ through the pow rule, so the line parses." },
        },
      },
      {
        title: "TEST ITEMS 4 and 5: start and build",
        board: board(pre(['int main() {', '   printf("Enter mathematical expressions:\\n");', '    ' + span('is-focus', 'yyparse();') + '               /* TEST ITEM 4 */', '    return 0;', '}']) +
          pre(['1. flex Expr.l', '2. yacc -d Expr.y', '3. ' + span('is-evidence', 'gcc lex.yy.c y.tab.c -o result -lm') + '   /* TEST ITEM 5 */'])),
        caption: "Item 4 must " + span('is-focus', "start the parser with yyparse()") + ", which calls yylex() itself. Item 5 is " + span('is-evidence', "the gcc command") + " from step 37.",
        more: "Verified run: inputs <code>2^3^2</code>, <code>2.5*2+1</code>, <code>(1+2)*3</code> print <code>Result = 512</code>, <code>Result = 6</code>, <code>Result = 9</code>.",
      },
      {
        title: "Exam card: the Lex + Yacc calculator",
        board: board(examCard({
          question: "Mid-Sem Set A Q2 (5 marks): five TEST ITEMS in Expr.l and Expr.y.",
          recipe: ["Item 1: <code>num [0-9]+(\\.[0-9]+)?</code>", "Item 2: <code>yylval</code>", "Item 3: <code>factor '^' pow</code> and <code>factor</code>", "Item 4: <code>yyparse();</code>", "Item 5: <code>gcc lex.yy.c y.tab.c -o result -lm</code>"],
          layout: "One line per item, exactly as it would be typed into the blank. 1 mark each.",
          traps: ["Unescaped <code>.</code> in the regex.", "Left recursion for ^ (gives 64).", "Calling yylex() in main."],
        })),
        caption: "Each blank is " + span('is-evidence', "one exact line of code") + ". Learn " + span('is-focus', "these five answers") + " and why each one fits.",
      },
      // ---------- 10 · ExprLang, manual vs generated, testing ----------
      {
        title: "ExprLang: her toy language lexer",
        board: board(table(['Token', 'Pattern (lexer.l, in file order)'], [
          [span('is-focus', 'IDENTIFIER'), code('{LOWER}{DIGIT}+') + ': x1, a12'],
          ['INT_LITERAL', code('{DIGIT}+')],
          ['OP', code('"+"|"-"|"*"|"/"|"="')],
          ['PUNCT', code('"("|")"|";"')],
          ['(skipped)', code('"//".*') + ' · ' + code('[ \\t\\r]+') + ' · ' + code('\\n')],
          [span('is-evidence', 'ERROR (last)'), code('[a-zA-Z0-9_]+') + ' · ' + code('.')],
        ])),
        caption: "An identifier is " + span('is-focus', "one lowercase letter, then digits") + ". The " + span('is-evidence', "two catch-all ERROR rules") + " come last, so they only win when nothing better matches.",
        more: "Lecture 07 p. 7 and lab lecture-06/lexer.l, which prints <code>TYPE  line N  'lexeme'</code> using %option yylineno and ends with an EOF token. (The lab file has a line break inside <code>if</code> in main(); join it before compiling.)",
      },
      {
        title: "Run ExprLang: errors and recovery",
        board: board(side(
          pre(['x1 = 42 + y;', 'ab = a12 // note', '9x @']),
          pre(["IDENTIFIER  line 1  'x1'", "OP          line 1  '='", "INT_LITERAL line 1  '42'", "OP          line 1  '+'", "ERROR       line 1  'y'",
            "PUNCT       line 1  ';'", "ERROR       line 2  'ab'", "OP          line 2  '='", "IDENTIFIER  line 2  'a12'",
            span('is-hidden is-focus', "ERROR       line 3  '9x'"), "ERROR       line 3  '@'", "EOF         line 4  'EOF'"]))),
        caption: span('is-evidence', "{INT} matches only 9") + ", but the catch-all matches 9x. Longest match makes " + span('is-focus', "9x one ERROR token") + ", and scanning carries on to @.",
        predict: {
          prompt: "Type the token type ExprLang prints for <code>9x</code>.",
          answer: ["ERROR"],
          explain: "{INT} matches 9 (length 1), [a-zA-Z0-9_]+ matches 9x (length 2); longer wins, so one ERROR token. Run with the lab lexer.l (new example input).",
          wrong: { "INT_LITERAL": "INT_LITERAL would take only the 9; the catch-all's 2-character match is longer.", "IDENTIFIER": "An identifier must start with a lowercase letter; 9x starts with a digit." },
        },
      },
      {
        title: "Hand-written scanner vs Flex",
        board: board(table(['Hand-written (lexer_manual.c)', 'Generated (lexer.l, Flex)'], [
          ['every transition is your own code; you can step through it', '~10 rules replace ~150 lines'],
          [span('is-hidden is-focus', 'handles non-regular rules: nested comments, indentation'), 'one new line adds a token'],
          ['custom error wording; see exactly why a bug happens', 'longest match built in; pairs with yacc/bison'],
        ])),
        caption: "Choose hand-written when you need " + span('is-focus', "control or non-regular rules") + ". Choose Flex when the " + span('is-evidence', "token rules are regular") + " and speed of writing matters.",
        predict: {
          prompt: "Lecture 07 p. 9. Which situation calls for the hand-written scanner?",
          options: ["Comments may nest, so you need a counter", "The token rules are regular and you pair with yacc", "You want longest match handled for you", "Development speed matters most"],
          correct: 0,
          explain: "Nested comments are not regular; a counter in hand-written code handles them.",
          wrong: { 1: "Regular rules plus yacc is the slide's case FOR Flex.", 2: "Flex gives longest match for free; that is a reason to use Flex.", 3: "~10 rules replacing ~150 lines makes Flex the faster choice." },
        },
      },
      {
        title: "Testing a lexer",
        board: board(side(
          table(['#', 'Test', 'Example'], [
            ['1', 'Unit, per category', 'one lexeme → right type and value'],
            ['2', 'Boundary', 'empty input, no final newline, longest identifier'],
            ['3', 'Ambiguity', code('if') + ' / ' + code('iffy') + ', ' + code('=') + ' / ' + code('==')],
            ['4', 'Error path', 'malformed input: error AND recovery'],
          ]),
          '<p><strong>Golden file:</strong> compare with saved output.</p><p>' + span('is-focus', 'Differential:') + ' two lexers must agree; no answer key needed.</p><p>' +
          span('is-evidence', 'A rule that never fires') + ' may be shadowed.</p>')),
        caption: "Differential testing runs " + span('is-focus', "two independent lexers") + " on the same input and needs no answer key. A " + span('is-evidence', "rule that never fires") + " hints at shadowing.",
        more: "Lecture 07 pp. 11–13. The manual and Flex ExprLang lexers are exactly such a pair. Flex's “rule cannot be matched” warning (step 12) is the never-fires sign caught at build time.",
      },
      {
        title: "Exam card: toy lexer, trade-offs, testing",
        board: board(examCard({
          question: "Likely: “Write a Lex specification for a small language” or “Compare a manual scanner with a generated one”.",
          recipe: ["Definitions for DIGIT, LOWER, then token rules.", "Skip rules for whitespace and comments.", "Catch-all ERROR rules last.", "Trade-offs: control vs speed; non-regular rules need hand code.", "Tests: unit, boundary, ambiguity, error path; golden file; differential."],
          layout: "Token table (token | regex), then the rules; for comparisons, a two-column table.",
          traps: ["Catch-all rule placed first: it shadows everything.", "Calling y or ab an identifier in ExprLang."],
        })),
        caption: "Catch-all rules go " + span('is-evidence', "last") + ". For comparisons, " + span('is-focus', "write a two-column table") + " with one reason per row.",
      },
      // ---------- 11 · Re-Mid B Q2 in her layout ----------
      {
        title: "Read each rule in words",
        keep: remidKeep,
        board: board(side(remidRules({ r0: 'is-done', r2: 'is-evidence', r8: 'is-done' }),
          table(['Pattern', 'In words'], [
            [code('\\n'), 'a newline: one line and one character'],
            [code('[^ \\t\\n]+'), 'a run of non-blank characters: a word'],
            [code('.'), 'any other single character: space or tab'],
          ]) + '<p>Does <code>[^ \\t\\n]+</code> match <code>!!!!!</code>? ' + span('is-hidden is-focus', 'Yes: ! is not space, tab or newline') + '</p>')),
        caption: "The " + span('is-evidence', "class [^ \\t\\n]") + " excludes only space, tab and newline. Every other character, " + span('is-focus', "punctuation included") + ", can be part of a word.",
        predict: {
          prompt: "Does the word rule <code>[^ \\t\\n]+</code> match the five characters <code>!!!!!</code>?",
          options: ["Yes, as one word of length 5", "No, ! is not a letter", "Yes, but as five separate words", "No, they go to the . rule"],
          correct: 0,
          explain: "[^ \\t\\n] means any character except space, tab and newline, so ! qualifies, and + takes the whole run.",
          wrong: { 1: "The class is not [a-zA-Z]; ^ negates only space, tab and newline.", 2: "+ is greedy: longest match takes all five at once.", 3: ". matches only one character, so the 5-character word match is longer and wins." },
        },
      },
      {
        title: "ITEMS 1 and 2: the counters",
        board: board(remidRules({ i1: span('is-hidden', 'nchar++'), i2a: span('is-focus', 'nword++'), i2b: span('is-evidence', 'nchar += yyleng') })),
        caption: "A word adds " + span('is-evidence', "yyleng characters") + " at once, so item 2 is nword++ and nchar += yyleng. In item 1, " + span('is-focus', "the newline is a character too") + ".",
        predict: {
          prompt: "ITEM 1. The <code>\\n</code> rule already has <code>nline++;</code>. Type the second statement.",
          answer: ["nchar++", "nchar++;", "nchar+=1", "nchar += 1;", "nchar = nchar + 1", "++nchar"],
          explain: "A newline is one character as well as a line ending, exactly as lab countLWC.l writes { nline++; nchar++; }.",
          wrong: { "nword++": "A newline separates words; it is not a word.", "nchar += yyleng": "Correct value here (yyleng is 1), but the lab and expected answer is nchar++; for a single character." },
        },
      },
      {
        title: "ITEMS 3 and 4: keep the longest",
        board: board(remidRules({ i1: 'nchar++', i2a: 'nword++', i2b: 'nchar += yyleng', i3: span('is-focus', 'yyleng &gt; longest'), i3b: span('is-evidence', 'longWord, yytext'), i4: 'longWord, longest' })),
        caption: "strncpy copies " + span('is-evidence', "into longWord from yytext") + ", destination first. The " + span('is-focus', "condition yyleng &gt; longest") + " is strict, so the first of two equal-length words is kept.",
        more: "ITEM 4 follows the format: %s needs the string <code>longWord</code>, %d needs the int <code>longest</code>. Checked with flex: on <code>to be or</code> the strict &gt; prints <code>Longest word is: to (Length: 2)</code>.",
      },
      {
        title: "ITEM 5: trace Hi All !!!!!",
        board: board(tiles(chars('Hi All !!!!!').concat(['\\n'])) +
          table(['Match', 'Rule', 'nchar', 'nword', 'nline', 'longest', 'longWord'], [
            [code('Hi'), 'word', '2', '1', '0', '2', 'Hi'],
            [code(sp), '.', '3', '1', '0', '2', 'Hi'],
            [code('All'), 'word', '6', '2', '0', '3', 'All'],
            [code(sp), '.', '7', '2', '0', '3', 'All'],
            [code('!!!!!'), 'word', '12', '3', '0', ['5', 'is-evidence'], ['!!!!!', 'is-evidence']],
            [code('\\n'), '\\n', '13', '3', '1', '5', '!!!!!'],
          ]) + '<p>' + span('is-hidden is-focus', 'Longest word is: !!!!! (Length: 5)') + '</p>'),
        caption: "The " + span('is-evidence', "last word row") + " sets longest to 5 and longWord to !!!!!. Nothing after it is longer, so the " + span('is-focus', "last printf") + " reports that word.",
        predict: {
          prompt: "Type the full line printed by the last printf.",
          answer: ["Longest word is: !!!!! (Length: 5)"],
          explain: "!!!!! is the longest run (5) of non-blank characters. The full output is Chars Words Lines / 13 3 1 / Longest word is: !!!!! (Length: 5), confirmed by building the completed file with flex and cc.",
          wrong: { "Longest word is: All (Length: 3)": "That treats ! as not part of a word; [^ \\t\\n]+ accepts punctuation, so !!!!! (5) is longer.", "Longest word is: !!!!! (Length: 6)": "The newline is not part of the word; the word rule stops at \\n." },
        },
      },
      {
        title: "Exam card: what to write in the exam",
        keep: '',
        board: board(examCard({
          question: "Re-Mid B Q2 (5 marks), 1 mark per item. Model answer:",
          recipe: ["ITEM 1: <code>nchar++;</code>", "ITEM 2: <code>nword++;</code> and <code>nchar += yyleng;</code>", "ITEM 3: <code>yyleng &gt; longest</code>; <code>strncpy(longWord, yytext, …)</code>", "ITEM 4: <code>longWord, longest</code>", "ITEM 5: <code>Longest word is: !!!!! (Length: 5)</code>"],
          layout: "For any “what is printed” item: a trace table, one row per match (match | rule | variables), then the exact printed line.",
          traps: ["All (Length: 3): punctuation forgotten.", "nchar++ in the word rule.", "strncpy(yytext, longWord, …): arguments reversed."],
        })),
        caption: "Every item follows from " + span('is-evidence', "reading the three patterns in words") + ". For the output, " + span('is-focus', "trace one match per row") + " and copy the printf format exactly.",
      },
    ],
    checks: [
      {
        skill: "Longest match",
        step: 10,
        prompt: "A lexer has the rules <code>\"&lt;\"</code> (LT), <code>\"&lt;=\"</code> (LE) and <code>[0-9]+</code> (NUM). What are the tokens for <code>&lt;=5</code>?",
        options: ["LE NUM", "LT ASSIGN NUM", "LT error NUM", "LE"],
        correct: 0,
        feedback: "From the first character, LT matches 1 and LE matches 2 characters; the longer LE wins, then 5 is NUM.",
      },
      {
        skill: "Priority ordering on a tie",
        step: 12,
        prompt: "Rules in this order: <code>\"=\"</code> ASSIGN · <code>\"==\"</code> EQ · <code>[a-z]+</code> ID · <code>\"if\"</code> IF. Type the token types for <code>if==iffy</code>, separated by spaces.",
        correct: ["ID EQ ID"],
        whitespace: 'tokens',
        feedback: "if: [a-z]+ and \"if\" both match 2, tie → the earlier [a-z]+ wins (ID). == : EQ (2) beats ASSIGN (1). iffy: ID (4). The \"if\" rule can never fire: it is shadowed.",
      },
      {
        skill: "Explain the two disambiguation rules",
        step: 13,
        prompt: "Which statement is correct?",
        options: ["Longest match is applied first; rule order only breaks equal-length ties", "Rule order is applied first; longest match breaks ties", "Keywords always win, whatever their length", "The scanner emits as soon as it reaches any accepting state"],
        correct: 0,
        feedback: "iffy is ID although the keyword rule is first: length is compared first (Lecture 05 p. 6; guide p. 8).",
      },
      {
        skill: "Multi-symbol lookahead",
        step: 15,
        prompt: "A scanner has just consumed <code>*</code> and must tell <code>*</code>, <code>*=</code>, <code>**</code> and <code>**=</code> apart. At most how many single-character peeks can it need?",
        correct: ["2", "two"],
        feedback: "Peek #1 for * or =; if it was *, peek #2 for =. A fixed chain of single peeks (Lecture 05 pp. 12–13).",
      },
      {
        skill: "Line numbers through comments",
        step: 17,
        prompt: "Source: line 1 <code>x = 1; /* a</code>, line 2 <code>b */ y = 2;</code>, line 3 <code>// end</code>, line 4 <code>z = 3;</code>. Type the line number of the token <code>y</code>.",
        correct: ["2"],
        feedback: "The comment opens on line 1 and its newline still counts, so y is on line 2 (new example).",
      },
      {
        skill: "Lexical errors and recovery",
        step: 23,
        prompt: "Match the input to its error and the usual recovery: <code>x = 5 # 3;</code> in a C-like language.",
        options: ["Illegal character; delete # and continue", "Unterminated string; insert a quote", "Malformed number; synchronize to EOF", "Syntax error; the lexer stops"],
        correct: 0,
        feedback: "# is in no token's alphabet: an illegal character. Delete it and resume, giving x = 5 3; (Lecture 05 pp. 8–9).",
      },
      {
        skill: "Token buffer and pushback",
        step: 20,
        prompt: "Why does the token-buffer loop call <code>ungetc(c, src)</code> after the word ends?",
        options: ["It read one character too many to see the end, and that character starts the next token", "To add the null byte", "To skip whitespace", "To report an error"],
        correct: 0,
        feedback: "The loop stops only after reading a non-alphanumeric character; pushing it back keeps it for the next token (Lecture 05 p. 20).",
      },
      {
        skill: "Token stream output format",
        step: 6,
        prompt: "Using records <code>&lt;type, lexeme, line&gt;</code>, how many tokens (not counting EOF) does <code>x1 = y2 &gt;= 10; // done</code> produce?",
        correct: ["6", "six"],
        feedback: "x1, =, y2, >= (one GE token), 10, ; = 6. The comment and spaces produce none.",
      },
      {
        skill: "Lex file structure",
        step: 26,
        prompt: "In which section, and in what form, does <code>digit [0-9]</code> belong?",
        options: ["Definitions section: name, then pattern", "Rules section: pattern { action }", "User code section, as a C function", "Between %{ and %}"],
        correct: 0,
        feedback: "Named shorthands go in the definitions section as name pattern, and rules use them as {digit} (L9_Lex p. 4). Code between %{ %} is C, copied as-is.",
      },
      {
        skill: "Action code and yylval",
        step: 32,
        prompt: "Fill the blank in <code>{num} { ____ = atof(yytext); return NUM; }</code>.",
        correct: ["yylval"],
        feedback: "yylval carries the semantic value to the parser; yytext is the matched text (Lecture 07 p. 4; Mid-Sem A TEST ITEM 2).",
      },
      {
        skill: "Default ECHO",
        step: 29,
        prompt: "countID.l has one rule, <code>{letter}({letter}|{digit})* count++;</code>, and its main prints <code>number of identifiers = %d</code>. What appears for the input <code>x = 7;</code> then Enter?",
        options: ["\" = 7;\" on one line, then number of identifiers = 1", "number of identifiers = 1 only", "number of identifiers = 2", "Nothing: unmatched text is an error"],
        correct: 0,
        feedback: "Unmatched characters (space, =, 7, ;, newline) are ECHOed by default; only x is an identifier. Verified with flex on the lab file.",
      },
      {
        skill: "yywrap",
        step: 34,
        prompt: "Which of these lets a Flex program link without a yywrap() error? Select all.",
        options: ["%option noyywrap in the definitions section", "int yywrap() { return 1; } in user code", "Linking with -lfl (or -ll for lex)", "Returning 0 from main()"],
        correct: [0, 1, 2],
        feedback: "L9_Lex p. 8 lists exactly these three: write your own, link the default library, or opt out. main()'s return value is unrelated.",
      },
      {
        skill: "Build workflow",
        step: 37,
        prompt: "Type the command that creates both <code>y.tab.c</code> and <code>y.tab.h</code> from <code>Expr.y</code>.",
        correct: ["yacc -d Expr.y", "bison -dy Expr.y", "bison -d -y Expr.y"],
        whitespace: 'tokens',
        feedback: "-d writes the header y.tab.h with the #define token codes that Expr.l includes (guide pp. 5, 16).",
      },
      {
        skill: "Lex vs Flex",
        step: 38,
        prompt: "Which statement about Lex and Flex is true?",
        options: ["Both read the same three-part .l file and write lex.yy.c", "Flex output is a parser table", "Lex supports %option noyywrap but Flex does not", "Flex needs y.tab.h to run"],
        correct: 0,
        feedback: "Flex is the free re-implementation of Lex: same input format, same lex.yy.c output. %option lines are the Flex addition; y.tab.h is needed only when a parser is used.",
      },
      {
        skill: "Hand-written vs generated",
        step: 47,
        prompt: "Select every reason Lecture 07 p. 9 gives for choosing Flex.",
        options: ["Token rules are regular", "You will pair it with yacc/bison", "Lexical rules are not regular (nested comments)", "Error messages need very specific custom wording"],
        correct: [0, 1],
        feedback: "Regular rules and a yacc pairing favour Flex; non-regular rules and custom error wording favour the hand-written scanner.",
      },
      {
        skill: "Toy language lexer",
        step: 46,
        prompt: "In ExprLang (identifier = <code>{LOWER}{DIGIT}+</code>, catch-alls last), what is printed for the input <code>b7 = z;</code>?",
        options: ["IDENTIFIER b7, OP =, ERROR z, PUNCT ;", "IDENTIFIER b7, OP =, IDENTIFIER z, PUNCT ;", "ERROR b7, OP =, ERROR z, PUNCT ;", "IDENTIFIER b7, OP =, ERROR z;"],
        correct: 0,
        feedback: "b7 fits a lowercase letter then digits; z has no digit, so the catch-all [a-zA-Z0-9_]+ reports ERROR, and ; is PUNCT.",
      },
      {
        skill: "Lexer testing",
        step: 48,
        prompt: "During testing, the rule <code>\"while\"</code> never fires on any input. What is the most likely cause?",
        options: ["An earlier, broader rule such as [a-z]+ shadows it", "The input files are too short", "Flex cannot match keywords", "Differential testing disabled it"],
        correct: 0,
        feedback: "Lecture 07 p. 12: a rule that never fires is a warning sign that an earlier, broader rule shadows it. Flex also warns “rule cannot be matched”.",
      },
      {
        skill: "Trace a Lex program's printed output",
        step: 53,
        prompt: "Run the completed Re-Mid B program on <code>to be or</code> then Enter. Type the last printed line.",
        correct: ["Longest word is: to (Length: 2)"],
        feedback: "to, be and or all have length 2. The strict yyleng > longest updates only on the first one, so longWord stays \"to\". Verified with flex.",
      },
    ],
    paper: {
      prompt: '<p>On a blank page, in the Mid-Sem Q2 layout (new example, 5 marks). An incomplete Lex program counts the keywords <code>if</code>/<code>while</code>, the identifiers and the integers in its input, and adds up the integers. Any other non-blank character is printed in angle brackets.</p>' +
        pre(['%{', '#include &lt;stdio.h&gt;', '#include &lt;stdlib.h&gt;', 'int nkey = 0, nid = 0, nnum = 0, sum = 0;', '%}', '%option noyywrap',
          'digit   [0-9]', 'letter  [a-zA-Z]', '/* ITEM 1: id = a letter followed by any letters or digits */', 'id      ______________________', '%%',
          '"if"|"while"   { nkey++; }      /* ITEM 3: why must this rule come before {id}? */', '{id}           { nid++; }',
          '{digit}+       { ____________;     /* ITEM 2 */', '                 ____________; }', '[ \\t\\n]+       ;', '.              { printf("&lt;%s&gt;", yytext); }', '%%',
          'int main(void) {', '    yylex();', '    printf("\\nkeywords=%d ids=%d nums=%d sum=%d\\n", ____, ____, ____, ____);   /* ITEM 4 */', '    return 0;', '}']) +
        '<ol><li>ITEM 1: complete the definition of <code>id</code>.</li><li>ITEM 2: complete the integer action.</li>' +
        '<li>ITEM 3: explain in one sentence why the keyword rule must be listed before <code>{id}</code>, and what happens to <code>iffy</code>.</li>' +
        '<li>ITEM 4: give the four printf arguments.</li><li>ITEM 5: write everything the program prints for the input line <code>if iffy x1&gt;10 while y=2+30;</code> followed by Enter.</li></ol>',
      solution: '<p><strong>5 marks, 1 per item.</strong> Every answer was checked by compiling the completed file with flex 2.6.4 and cc.</p>' +
        '<p><strong>ITEM 1 · 1 mark</strong> <code>id      {letter}({letter}|{digit})*</code> (name, then pattern; <code>[a-zA-Z][a-zA-Z0-9]*</code> also earns the mark).</p>' +
        '<p><strong>ITEM 2 · 1 mark</strong> <code>nnum++;</code> and <code>sum += atoi(yytext);</code> (½ each). <code>yytext</code> is text, so it must be converted with <code>atoi</code>.</p>' +
        '<p><strong>ITEM 3 · 1 mark</strong> On <code>if</code> both rules match 2 characters; a tie goes to the rule listed first, so the keyword rule must come first, or it can never match (flex warns “rule cannot be matched”) (½). <code>iffy</code> is still an identifier, because {id} matches 4 characters and longest match is applied before rule order (½).</p>' +
        '<p><strong>ITEM 4 · 1 mark</strong> <code>nkey, nid, nnum, sum</code>, in the order of the four %d.</p>' +
        '<p><strong>ITEM 5 · 1 mark</strong> Trace, one match per row:</p>' +
        table(['Match', 'Rule', 'Effect'], [
          [code('if'), '"if"|"while" (tie, listed first)', 'nkey = 1'],
          [code('iffy'), '{id} (4 &gt; 2)', 'nid = 1'],
          [code('x1'), '{id}', 'nid = 2'],
          [code('&gt;'), '.', 'prints &lt;&gt;&gt;'],
          [code('10'), '{digit}+', 'nnum = 1, sum = 10'],
          [code('while'), 'keyword (tie, listed first)', 'nkey = 2'],
          [code('y'), '{id}', 'nid = 3'],
          [code('='), '.', 'prints &lt;=&gt;'],
          [code('2'), '{digit}+', 'nnum = 2, sum = 12'],
          [code('+'), '.', 'prints &lt;+&gt;'],
          [code('30'), '{digit}+', 'nnum = 3, sum = 42'],
          [code(';'), '.', 'prints &lt;;&gt;'],
        ]) +
        '<p>Printed (spaces and the newline are skipped by <code>[ \\t\\n]+</code>):</p>' +
        pre(['&lt;&gt;&gt;&lt;=&gt;&lt;+&gt;&lt;;&gt;', 'keywords=2 ids=3 nums=3 sum=42']) +
        '<p><strong>Common losses.</strong> Counting <code>iffy</code> as a keyword (keywords=3); forgetting that the bracketed symbols print on the first line before main\'s printf; <code>sum += yytext</code> without atoi. If the keyword rule is moved below {id}, the output becomes <code>keywords=0 ids=5</code> (checked).</p>',
    },
  };
})();
