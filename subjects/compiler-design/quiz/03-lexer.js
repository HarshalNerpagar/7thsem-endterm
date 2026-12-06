window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-03-01', block: '03', topic: 'Longest-match rule', skill: 'recognize',
    type: 'mcq',
    prompt: 'A scanner has tokens GT (<code>&gt;</code>) and GE (<code>&gt;=</code>). The input is <code>&gt;=z</code>. What does the scanner emit first?',
    options: ['GT <code>&gt;</code>, then retracts <code>=z</code>', 'GE <code>&gt;=</code>, then retracts <code>z</code>', 'An error, because <code>&gt;=z</code> is not a token', 'GE <code>&gt;=z</code>'],
    answer: 1,
    why: 'After <code>&gt;</code> a transition on <code>=</code> still exists, so it keeps going. At <code>z</code> it is stuck, backs up to the last accepting state (GE at position 2) and retracts <code>z</code>.',
    wrong: { 0: 'GT is accepting, but the scanner does not stop while a transition on <code>=</code> still exists.', 2: 'No error: the scanner backs up to its last accepting position (GE) instead of failing.', 3: '<code>z</code> has no transition from GE, so it is not part of the token.' },
    source: 'Lecture 05 p. 5'
  },
  {
    id: 'cd-03-02', block: '03', topic: 'Priority ordering among token rules', skill: 'recognize',
    type: 'mcq',
    prompt: 'Keyword rule <code>"if"</code> is listed before the identifier rule <code>[a-z]+</code>. What token does the input <code>iffy</code> produce?',
    options: ['IF followed by ID <code>fy</code>', 'ID <code>iffy</code>', 'IF <code>iffy</code>', 'An error'],
    answer: 1,
    why: 'Longest match comes first: the identifier rule matches 4 characters, the keyword only 2. Priority only breaks equal-length ties.',
    wrong: { 0: 'Splitting into IF + fy would ignore the longer 4-character identifier match.', 2: 'The keyword pattern matches only <code>if</code> (length 2); it cannot cover <code>iffy</code>.', 3: '<code>iffy</code> matches the identifier pattern, so there is no error.' },
    source: 'Lecture 05 p. 6'
  },
  {
    id: 'cd-03-03', block: '03', topic: 'Priority ordering among token rules', skill: 'explain',
    type: 'mcq',
    prompt: 'In a Flex file, <code>[a-z]+ {return ID;}</code> is written <b>before</b> <code>"if" {return IF;}</code>. What happens on input <code>if</code>?',
    options: ['IF, because keywords always win', 'ID, because both match length 2 and the earlier rule wins; the IF rule can never fire', 'IF, because the longer pattern wins', 'Flex refuses to compile the file'],
    answer: 1,
    why: 'Equal-length tie goes to the rule listed first. Flex even warns "rule cannot be matched" for the shadowed <code>"if"</code> rule.',
    wrong: { 0: 'Keywords win only if their rule is listed first; Flex has no built-in keyword idea.', 2: 'Both matches are length 2, so there is no longer pattern.', 3: 'Flex compiles it with a warning; it does not refuse.' },
    source: 'Lecture 15 Lex&Yacc p. 8; Lecture 07 p. 12'
  },
  {
    id: 'cd-03-04', block: '03', topic: 'Lexical error types & recovery strategies', skill: 'recognize',
    type: 'mcq',
    prompt: 'For <code>int x = 3@14;</code> the scanner reports the error and continues with <code>int x = 3 14 ;</code>. Which recovery strategy is this?',
    options: ['Insert', 'Synchronize', 'Delete', 'Stop at first error'],
    answer: 2,
    why: 'The single illegal character <code>@</code> is skipped and scanning resumes from the next character — the Delete strategy.',
    wrong: { 0: 'Insert adds a missing terminator (e.g. a closing quote); nothing is added here.', 1: 'Synchronize skips ahead to a safe point such as end of file, not one character.', 3: 'The scanner kept going after reporting, so it did not stop.' },
    source: 'Lecture 05 p. 9'
  },
  {
    id: 'cd-03-05', block: '03', topic: 'Lexical error types & recovery strategies', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which lexical error type is <code>3.14.5</code>?',
    options: ['Illegal character', 'Malformed number', 'Invalid escape sequence', 'Unterminated string'],
    answer: 1,
    why: 'It does not match any complete numeric pattern because of the second dot.',
    wrong: { 0: 'Every character (digits and dots) is in the alphabet; the problem is the shape.', 2: 'Escape sequences are things like <code>\\q</code> inside quotes.', 3: 'There are no quotes in <code>3.14.5</code>.' },
    source: 'Lecture 05 p. 8'
  },
  {
    id: 'cd-03-06', block: '03', topic: 'Single-symbol & multi-symbol lookahead', skill: 'explain',
    type: 'mcq',
    prompt: 'How does the scanner recognise <code>&lt;&lt;=</code> as one SHL_ASSIGN token?',
    options: ['It looks at two characters at once after <code>&lt;</code>', 'It consumes <code>&lt;</code>, peeks <code>&lt;</code> and consumes it, then peeks <code>=</code> and consumes it', 'It needs unbounded backtracking like the FORTRAN DO loop', 'It reads to the end of the line first'],
    answer: 1,
    why: 'Multi-symbol lookahead is a fixed chain of single-character peeks, never one atomic look at two characters.',
    wrong: { 0: 'The slide stresses each peek inspects exactly ONE character.', 2: 'Unbounded lookahead is for cases like <code>DO 5 I = 1,25</code>, where the deciding character comes after an unbounded numeral.', 3: 'No line buffering is needed; two peeks are enough.' },
    source: 'Lecture 05 pp. 12–13'
  },
  {
    id: 'cd-03-07', block: '03', topic: 'Whitespace, Line comment, Block comment handling', skill: 'recognize',
    type: 'mcq',
    prompt: 'While skipping a block comment <code>/* ... */</code> that spans three lines, what must the scanner still do?',
    options: ['Emit a COMMENT token', 'Increment <code>line_no</code> for every newline inside it', 'Stop at the first <code>*</code>', 'Use two characters of lookahead to find <code>/*</code>'],
    answer: 1,
    why: 'Comments are discarded, but every <code>\\n</code> consumed must still increment the line counter so later error messages point to the right line.',
    wrong: { 0: 'Comments never become tokens; they are matched and discarded.', 2: 'It stops only at <code>*</code> followed by <code>/</code>.', 3: '<code>/*</code> is resolved with a single peek after the first <code>/</code>.' },
    source: 'Lecture 05 p. 18'
  },
  {
    id: 'cd-03-08', block: '03', topic: 'Token buffer structure, Token classification logic, Token stream output format', skill: 'produce',
    type: 'input',
    prompt: 'Using the lecture format <code>&lt;type, lexeme, line&gt;</code>, how many tokens (including the final EOF token) are produced for the single line <code>a = a &lt;&lt; 2;</code>? Type a number.',
    accept: ['7'],
    why: 'ID a, ASSIGN =, ID a, SHL &lt;&lt;, INT_LITERAL 2, SEMI ;, EOF — seven records. Spaces produce no tokens and <code>&lt;&lt;</code> is one token by longest match.',
    source: 'Lecture 05 p. 22'
  },
  {
    id: 'cd-03-09', block: '03', topic: 'Lex/Flex file structure', skill: 'recognize',
    type: 'mcq',
    prompt: 'In a Lex file, where does <code>digit [0-9]</code> go, and what separates the three parts?',
    options: ['Rules section; separated by <code>%{ %}</code>', 'Definitions section; separated by <code>%%</code> on its own line', 'User code section; separated by <code>;;</code>', 'Definitions section; separated by blank lines'],
    answer: 1,
    why: 'Named shorthands live in the Definitions section. Definitions, Rules and User code are separated by <code>%%</code> lines.',
    wrong: { 0: '<code>%{ %}</code> only wraps C code copied into the output; it does not separate sections.', 2: 'User code holds C functions like <code>main()</code>; <code>;;</code> is not Lex syntax.', 3: 'Blank lines do not separate sections; <code>%%</code> does.' },
    source: 'L9_Lex pp. 3–4'
  },
  {
    id: 'cd-03-10', block: '03', topic: 'Action code and token return values', skill: 'produce',
    type: 'input',
    prompt: 'Mid-Sem Set A Q2, Test Item 2. The lexer has <code>#define YYSTYPE double</code> and includes <code>y.tab.h</code>. Fill the blank: it converts the matched text into a number and hands it to the parser as the token&#39;s semantic value.<pre>{num} {\n        ________ = atof(yytext);\n        return NUM;\n      }</pre>',
    accept: ['yylval'],
    why: '<code>yylval</code> is the semantic value the parser reads; <code>YYSTYPE</code> is <code>double</code> here, so it holds the converted number.',
    source: 'Mid-Sem Set A Q2, Test Item 2'
  },
  {
    id: 'cd-03-11', block: '03', topic: 'Action code and token return values', skill: 'produce',
    type: 'input',
    prompt: 'Re-Mid Set B Q2, Item 3 (the <code>if</code> condition only). <code>longest</code> holds the length of the longest run seen so far. Fill the condition that detects a new longest non-whitespace run:<pre>[^ \\t\\n]+ {\n    ...\n    if (____________) {\n        longest = yyleng;\n        strncpy(longWord, yytext, sizeof(longWord) - 1);\n        longWord[sizeof(longWord) - 1] = &#39;\\0&#39;;\n    }\n}</pre>',
    accept: ['yyleng>longest', 'longest<yyleng'],
    why: '<code>yyleng</code> is the length of the current match; update only when it is strictly greater than the best so far.',
    source: 'Re-Mid Set B Q2, Item 3 (condition part)'
  },
  {
    id: 'cd-03-12', block: '03', topic: 'Action code and token return values', skill: 'produce',
    type: 'input',
    prompt: 'Re-Mid Set B Q2, Item 5: the rules are <code>\\n</code>, <code>[^ \\t\\n]+</code> and <code>.</code>. For input <code>Hi All !!!!!</code> the last line printed is <code>Longest word is: ____ (Length: __)</code>. Type the word and the length separated by a comma, e.g. <code>abc,3</code>.',
    accept: ['!!!!!,5'],
    why: '<code>[^ \\t\\n]+</code> matches any non-whitespace run, including punctuation. Runs: Hi (2), All (3), !!!!! (5). Verified with flex.',
    source: 'Re-Mid Set B Q2, Item 5'
  },
  {
    id: 'cd-03-13', block: '03', topic: 'Lex/Flex compilation workflow', skill: 'recognize',
    type: 'mcq',
    prompt: 'After <code>flex Expr.l</code> and <code>yacc -d Expr.y</code>, which command builds the executable <code>result</code> for the Set A calculator (which calls <code>pow</code>)?',
    options: ['<code>gcc Expr.l Expr.y -o result</code>', '<code>gcc lex.yy.c -o result</code>', '<code>gcc lex.yy.c y.tab.c -o result -lm</code>', '<code>yacc lex.yy.c y.tab.c -o result</code>'],
    answer: 2,
    why: 'Compile both generated C files together; <code>-o result</code> names the program and <code>-lm</code> links the math library for <code>pow</code>.',
    wrong: { 0: 'gcc compiles the generated C files, not the <code>.l</code>/<code>.y</code> specifications.', 1: 'Missing <code>y.tab.c</code>, which contains <code>yyparse()</code> and <code>main()</code>.', 3: 'yacc is the parser generator; it does not link C files.' },
    source: 'Mid-Sem Set A Q2, Test Item 5 (as multiple choice); Lecture 15 Lex&Yacc p. 16'
  },
  {
    id: 'cd-03-14', block: '03', topic: 'Manual scanner vs. generated lexer trade-offs', skill: 'explain',
    type: 'mcq',
    prompt: 'Which situation is a reason to prefer a hand-written scanner over Flex?',
    options: ['Token rules are regular and you will pair with yacc', 'Python-style indentation or nested comments that need a counter', 'Development speed matters most', 'You want longest match handled automatically'],
    answer: 1,
    why: 'Indentation and nested comments are not regular; a hand-written scanner can keep the extra counter.',
    wrong: { 0: 'Regular rules plus yacc is the classic case FOR Flex.', 2: 'Speed of development favours Flex (~10 rules replace ~150 lines).', 3: 'Automatic longest match is a Flex advantage.' },
    source: 'Lecture 07 p. 9'
  },
  {
    id: 'cd-03-15', block: '03', topic: 'Toy language lexer specification', skill: 'recognize',
    type: 'mcq',
    prompt: 'The ExprLang lexer has these rules, in this order:<pre>IDENTIFIER   [a-z][0-9]+       one lowercase letter, then digits (x1)\nINT_LITERAL  [0-9]+\nERROR        [a-zA-Z0-9_]+     catch-all, listed last</pre>What does it output for the input <code>9x</code>?',
    options: ['INT_LITERAL 9, then ERROR x', 'One ERROR token <code>9x</code>', 'IDENTIFIER <code>9x</code>', 'INT_LITERAL 9, then IDENTIFIER x'],
    answer: 1,
    why: 'INT matches only <code>9</code> (length 1) but the catch-all matches <code>9x</code> (length 2); longest match wins even though the catch-all is listed last. Verified by running the lab file.',
    wrong: { 0: 'That ignores the longer 2-character catch-all match.', 2: 'An identifier must start with a lowercase letter.', 3: '<code>x</code> alone is not a valid ID (needs digits), and the longest match takes <code>9x</code> together anyway.' },
    source: 'Lecture 07 p. 7; labs/lecture-06/lexer.l'
  },
  {
    id: 'cd-03-16', block: '03', topic: 'Lexer testing and validation', skill: 'explain',
    type: 'mcq',
    prompt: 'You run the Flex lexer and the hand-written lexer on the same <code>sample.txt</code> and compare their token streams. What is this called, and what is its advantage?',
    options: ['Golden-file testing; it needs a hand-verified answer key', 'Differential testing; it needs no answer key, only two independent lexers that should agree', 'Unit testing; it checks one lexeme at a time', 'Boundary testing; it checks empty input'],
    answer: 1,
    why: 'Differential testing compares two independently built implementations; any disagreement means one has a bug.',
    wrong: { 0: 'Golden-file (regression) testing compares against a saved earlier output, not another lexer.', 2: 'Unit tests feed one isolated lexeme to one lexer.', 3: 'Boundary tests are about edge inputs like empty files or max-length identifiers.' },
    source: 'Lecture 07 pp. 12–13'
  }
);
