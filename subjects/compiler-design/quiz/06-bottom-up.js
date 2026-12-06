window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-06-01', block: '06', topic: 'Shift, Reduce, Accept & Error Actions', skill: 'recognize',
    type: 'mcq',
    prompt: 'In the SLR table for the expression grammar, rule (6) is <code>F → id</code>. The ACTION cell for state 5 under <code>+</code> contains <code>r6</code>. What does the parser do?',
    options: [
      'Push <code>+</code> and go to state 6',
      'Reduce by production number 6 (pop its right side, then push GOTO of the exposed state)',
      'Reduce and then go to state 6',
      'Accept after reading 6 symbols'
    ],
    answer: 1,
    why: '<code>r</code> is followed by a production number. <code>r6</code> means reduce by rule (6), here F → id; the next state comes from the GOTO table, not from the 6.',
    wrong: {
      0: 'That is <code>s6</code>: <code>s</code> is followed by a state number. An <code>r</code> entry never moves the input.',
      2: 'The 6 is the rule number, not a state. After popping, the new state is GOTO[exposed state, F], e.g. GOTO[0,F] = 3.',
      3: 'Accept is written <code>acc</code>, only in the S′ → S• state under <code>$</code>.'
    },
    source: 'Lecture 13 pp. 5, 20'
  },
  {
    id: 'cd-06-02', block: '06', topic: 'Parse stack and input buffer', skill: 'produce',
    type: 'mcq',
    prompt: 'Expression grammar SLR parse of <code>id*id+id</code>. The stack (states only) is <code>0 2 7 10</code>, input <code>+id$</code>, action is reduce by (3) T → T * F. GOTO[0,T] = 2. What is the stack after this move?',
    options: ['<code>0 2 7</code>', '<code>0 2</code>', '<code>0 1</code>', '<code>0 2 7 10 2</code>'],
    answer: 1,
    why: '|T * F| = 3, so pop 3 states (2, 7, 10) leaving <code>0</code>; then push GOTO[0,T] = 2, giving <code>0 2</code>. The input <code>+id$</code> is not touched.',
    wrong: {
      0: 'Only one state was popped. A reduce pops |β| = 3 states for T → T * F.',
      2: 'State 1 comes later, after reduce by E → T uses GOTO[0,E] = 1. Here the left side is T, so use GOTO[0,T] = 2.',
      3: 'Nothing was popped. A reduce must remove the right side T * F before pushing the GOTO state.'
    },
    source: 'Lecture 13 p. 20'
  },
  {
    id: 'cd-06-03', block: '06', topic: 'LR(0) items — dotted productions', skill: 'produce',
    type: 'input',
    prompt: 'How many LR(0) items does the production <code>A → XYZ</code> generate? Type a number.',
    accept: ['4'],
    why: 'The dot can be in 4 places: •XYZ, X•YZ, XY•Z, XYZ•. In general a right side of length n gives n + 1 items (an ε-rule gives just A → •).',
    source: 'Lecture 13 p. 8'
  },
  {
    id: 'cd-06-04', block: '06', topic: 'Closure operation', skill: 'recognize',
    type: 'mcq',
    prompt: 'Expression grammar:<pre>E → E + T | T\nT → T * F | F\nF → ( E ) | id</pre>Which set is closure({E → E + •T})?',
    options: [
      'E → E+•T, T → •T*F, T → •F, F → •(E), F → •id',
      'E → E+•T, T → •T*F, T → •F',
      'E → E+•T, E → •E+T, E → •T, T → •T*F, T → •F, F → •(E), F → •id',
      'E → E+T•'
    ],
    answer: 0,
    why: 'The dot is before T, so add both T-rules. T → •F puts the dot before F, so add both F-rules. This is state I6.',
    wrong: {
      1: 'It stops too early: T → •F has the dot before F, so F → •(E) and F → •id must also be added.',
      2: 'E-rules are added only when some item has the dot before E. In E → E+•T the dot is before T, so E → •E+T and E → •T do not belong.',
      3: 'That moves the dot over T, which is goto(I, T), not closure.'
    },
    source: 'Lecture 13 pp. 11, 19'
  },
  {
    id: 'cd-06-05', block: '06', topic: 'GOTO function', skill: 'recognize',
    type: 'mcq',
    prompt: 'Re-Mid Set B Q1 grammar (S, M, O, T non-terminals; i, e, u terminals):<pre>(1) S → M       (2) S → O       (3) M → i M e M\n(4) M → u       (5) O → i T     (6) T → M e O     (7) T → S</pre>In its LR(0) automaton, I4 = {M → i•MeM, O → i•T, M → •iMeM, M → •u, T → •MeO, T → •S, S → •M, S → •O, O → •iT} and I9 = {M → iMe•M, T → Me•O, M → •iMeM, M → •u, O → •iT}. Which state is goto(I9, i)?',
    options: ['I4', 'I9 (a loop)', 'I6', 'A new state I12'],
    answer: 0,
    why: 'Move the dot over i in M → •iMeM and O → •iT: kernel {M → i•MeM, O → i•T}. Its closure is exactly the item set of I4, so the arrow goes back to I4 and row 9 gets <code>s4</code> under i.',
    wrong: {
      1: 'goto never keeps the dot where it was: after reading i the items become M → i•MeM and O → i•T, which are not in I9.',
      2: 'I6 = {M → iM•eM, T → M•eO, S → M•} is reached on M from I4, not on i.',
      3: 'The resulting set equals I4 completely, so no new state is created; the printed automaton draws the arrow from I9 to I4.'
    },
    source: 'adapted from Re-Mid Set B Q1 automaton, p. 2'
  },
  {
    id: 'cd-06-06', block: '06', topic: 'Canonical LR(0) automaton — state construction', skill: 'explain',
    type: 'mcq',
    prompt: 'While building the canonical collection for the expression grammar you compute goto(I4, <code>(</code>) and get exactly the item set of I4. What do you do?',
    options: [
      'Create a new state I12 with those items',
      'Draw a loop arrow from I4 to I4 on <code>(</code>; add no new state',
      'Ignore it, because goto results equal to an existing state are discarded',
      'Report a shift-reduce conflict'
    ],
    answer: 1,
    why: 'A goto result that equals an existing set becomes an arrow to that state. Here it is a loop, so ACTION[4, (] = s4.',
    wrong: {
      0: 'The collection must not hold duplicate sets. A state is new only if its item set is not already in C.',
      2: 'The arrow is still needed. Without it ACTION[4, (] would be blank and (( would be rejected.',
      3: 'A repeated item set is normal. A conflict means two actions in one table cell.'
    },
    source: 'Lecture 13 pp. 12, 19'
  },
  {
    id: 'cd-06-07', block: '06', topic: 'SLR(1) ACTION & SLR(1) GOTO table population', skill: 'produce',
    type: 'mcq',
    prompt: 'Re-Mid B (SLR). I6 = {M → iM•eM, T → M•eO, S → M•}, goto(I6, e) = I9, production (1) S → M, FOLLOW(S) = {$}, FOLLOW(M) = {e, $}. What is row 6 of ACTION (columns i, e, u, $)?',
    options: [
      'i: blank, e: s9, u: blank, $: r1',
      'i: blank, e: s9/r1, u: blank, $: r1',
      'i: blank, e: r1, u: blank, $: r1',
      'i: blank, e: s9, u: blank, $: acc'
    ],
    answer: 0,
    why: 'The two items with the dot before e give s9 under e. S → M• is rule (1); SLR puts r1 under FOLLOW(S) = {$} only. Different columns, so no conflict.',
    wrong: {
      1: 'r1 goes under FOLLOW(S), the left side of S → M, which is {$}. FOLLOW(M) = {e,$} is irrelevant here, so e is not a conflict.',
      2: 'The shift on e is lost, and r1 is placed under e although e ∉ FOLLOW(S).',
      3: '<code>acc</code> belongs only to I1 (S′ → S•). S → M• is an ordinary reduce, r1.'
    },
    source: 'Re-Mid Set B Q1, row 6 of the table'
  },
  {
    id: 'cd-06-08', block: '06', topic: 'SLR(1) ACTION & SLR(1) GOTO table population', skill: 'produce',
    type: 'input',
    prompt: 'Re-Mid B (SLR). I5 = {M → u•}, production (4) M → u, FOLLOW(M) = {e, $}. Type the set of columns that get <code>r4</code> in row 5, comma-separated (e.g. <code>i, $</code>).',
    accept: ['e,$'],
    set: true,
    why: 'SLR reduces on FOLLOW of the rule\'s left side: FOLLOW(M) = {e, $}. So r4 goes under e and $.',
    source: 'Re-Mid Set B Q1, row 5 of the table'
  },
  {
    id: 'cd-06-09', block: '06', topic: 'SLR(1) parse trace', skill: 'produce',
    type: 'mcq',
    prompt: 'Expression grammar SLR table: ACTION[5, +] = r6, ACTION[7, id] = s5. Stack <code>0 2 7 5</code>, input <code>+id$</code>. What is the next action?',
    options: ['reduce by F → id', 'shift 6', 'reduce by T → T * F', 'error'],
    answer: 0,
    why: 'Look up ACTION[top = 5, first input = +] = r6, rule (6) F → id. Then GOTO[7, F] = 10, giving 0 2 7 10.',
    wrong: {
      1: 'Shift 6 is ACTION[1, +], used later when the top is state 1. The top here is 5.',
      2: 'T → T * F needs T * F on the stack; the top is still id (state 5). That reduce comes one step later from state 10.',
      3: 'ACTION[5, +] is filled (r6) because + ∈ FOLLOW(F).'
    },
    source: 'Lecture 13 p. 20'
  },
  {
    id: 'cd-06-10', block: '06', topic: 'LR(1) items: lookahead computation', skill: 'produce',
    type: 'mcq',
    prompt: 'Mid-Sem Set A Q1 grammar (terminals 0, 1, 2):<pre>(1) S → 0 T     (2) S → E 2     (3) S → F 1\n(4) T → E 1     (5) T → F 2     (6) E → A\n(7) F → A       (8) A → ε</pre>Closure of the LR(1) item [S → •E 2, $] adds an item for E. What is its lookahead?',
    options: ['2', '$', '1', '1/2'],
    answer: 0,
    why: 'For [A → α•Bβ, a] add [B → •γ, b] for b ∈ FIRST(βa). Here β = "2", a = $, so FIRST(2 $) = {2}: [E → •A, 2].',
    wrong: {
      1: '$ is only used when nothing follows E in the item. Here the terminal 2 follows E.',
      2: '1 is the lookahead of [F → •A, 1], which comes from S → •F 1. Do not mix up the E and F items.',
      3: '1/2 is the lookahead of A → •, which collects from both E → •A, 2 and F → •A, 1. E alone gets only 2.'
    },
    source: 'adapted from Mid-Sem Set A Q1 automaton, p. 2'
  },
  {
    id: 'cd-06-11', block: '06', topic: 'CLR(1) table construction', skill: 'produce',
    type: 'input',
    prompt: 'Mid-Sem Set A Q1 (canonical LR(1) table). In the paper an item is written <code>production , lookahead</code>, and <code>.</code> marks how far the parser has got (the dot). <code>1/2</code> is short for two items, one with lookahead 1 and one with lookahead 2. State 9 holds two items:<pre>E → A . , 2\nF → A . , 1</pre>Productions: (6) E → A, (7) F → A. Type the entry for ACTION[9, 1].',
    accept: ['r7'],
    why: 'In CLR a complete item reduces only under its own lookahead. F → A. has lookahead 1, so r7 goes under 1 (and E → A., 2 gives r6 under 2).',
    source: 'Mid-Sem Set A Q1, one cell of the table'
  },
  {
    id: 'cd-06-12', block: '06', topic: 'CLR(1) table construction', skill: 'recognize',
    type: 'mcq',
    prompt: 'Mid-Sem Set A Q1 (canonical LR(1) table). In the paper an item is written <code>production , lookahead</code>, and <code>.</code> marks how far the parser has got (the dot). <code>1/2</code> is short for two items, one with lookahead 1 and one with lookahead 2. State 0 contains these items, among others:<pre>S → . 0 T , $      (arrow on 0 goes to State 2)\nA → . , 1/2</pre>Production (8) is A → ε. What is ACTION row 0 under columns 0, 1, 2, $?',
    options: [
      '0: s2, 1: r8, 2: r8, $: blank',
      '0: s2, 1: blank, 2: blank, $: blank',
      '0: s2, 1: r8, 2: r8, $: r8',
      '0: s2, 1: s9, 2: s9, $: blank'
    ],
    answer: 0,
    why: 'A → . is already complete (an ε-rule has nothing to read), so r8 goes under its lookaheads 1 and 2. The arrow on terminal 0 gives s2.',
    wrong: {
      1: 'Most common slip: forgetting that A → . (ε-rule) is a complete item. Without r8 the parser could never start on input 1 or 2.',
      2: '$ is not a lookahead of A → . in State 0 (only 1/2). CLR uses lookaheads, not FOLLOW-like guessing.',
      3: '9 is GOTO[0, A], a non-terminal arrow. It goes in the GOTO table, never as a shift under a terminal.'
    },
    source: 'Mid-Sem Set A Q1, row 0 of the table'
  },
  {
    id: 'cd-06-13', block: '06', topic: 'LALR(1): state merging by core', skill: 'recognize',
    type: 'mcq',
    prompt: 'Mid-Sem A: State 6 = {E → A., 1 ; F → A., 2} and State 9 = {E → A., 2 ; F → A., 1}. What happens if you build the LALR(1) table?',
    options: [
      'States 6 and 9 merge (same core); r6 and r7 both appear under 1 and under 2, a reduce-reduce conflict, so the grammar is LR(1) but not LALR(1)',
      'They cannot merge because their lookaheads differ',
      'They merge and create a shift-reduce conflict',
      'They merge with no conflict, so the grammar is LALR(1)'
    ],
    answer: 0,
    why: 'The core (items without lookaheads) of both is {E → A•, F → A•}. Merging unions the lookaheads: [E → A•, 1/2] and [F → A•, 1/2], so each of columns 1 and 2 gets r6 and r7.',
    wrong: {
      1: 'LALR merges exactly the states that differ only in lookahead. Equal core is the only condition.',
      2: 'Neither state contains a shift item. Merging can never create a new shift-reduce conflict, because shifts do not depend on lookaheads.',
      3: 'After the union, both complete items have lookaheads {1, 2}. Two reduces in one cell is a conflict.'
    },
    source: 'adapted from Mid-Sem Set A Q1 (extension, not asked); Lecture 13 pp. 35, 38–39'
  },
  {
    id: 'cd-06-14', block: '06', topic: 'Shift-reduce conflict: cause, detection & resolution', skill: 'explain',
    type: 'mcq',
    prompt: 'Grammar:<pre>(1) S → L = R\n(2) S → R\n(3) L → * R\n(4) L → id\n(5) R → L</pre>The SLR state I2 = {S → L•=R, R → L•}. Why does the SLR table get two actions, s6 and r5, in the cell ACTION[2, =]?',
    options: [
      'Because = ∈ FOLLOW(R) (S ⇒ L=R ⇒ *R=R), so SLR puts r5 under =, while S → L•=R shifts on =',
      'Because the grammar is ambiguous',
      'Because R → L• and S → L•=R are both complete items',
      'Because = ∈ FOLLOW(S)'
    ],
    answer: 0,
    why: 'SLR reduces R → L on all of FOLLOW(R) = {=, $}. The = comes from a different context, *R=R. CLR keeps [R → L•, $] in I2, so the conflict disappears.',
    wrong: {
      1: 'The grammar is unambiguous. The conflict comes from SLR using the coarse FOLLOW set, which is why CLR can parse it.',
      2: 'S → L•=R is not complete: the dot is before =. One shift item plus one complete item is a shift-reduce conflict, not a reduce-reduce one.',
      3: 'FOLLOW(S) = {$}. The reduce in I2 is for R → L, so FOLLOW(R) is what matters.'
    },
    source: 'Lecture 13 pp. 22, 24'
  },
  {
    id: 'cd-06-15', block: '06', topic: 'Reduce-reduce conflict: cause, detection & resolution', skill: 'recognize',
    type: 'mcq',
    prompt: 'Yacc/Bison finds a reduce-reduce conflict and you have given no extra declarations. What does it do?',
    options: [
      'Reduces by the rule written first in the grammar file, and warns',
      'Always shifts',
      'Uses %left/%right to decide',
      'Refuses to generate a parser'
    ],
    answer: 0,
    why: 'The default for reduce-reduce is the earlier rule in the file. The proper fix is to rewrite the grammar so only one rule can apply.',
    wrong: {
      1: 'Shifting is the default for shift-reduce conflicts. A reduce-reduce cell has no shift to choose.',
      2: 'Precedence compares a rule with a token to shift, so it settles shift-reduce conflicts.',
      3: 'Yacc still writes the parser; it only warns about the conflicts and applies its default.'
    },
    source: 'Lec22_Lex_and_Yacc p. 12'
  },
  {
    id: 'cd-06-16', block: '06', topic: 'Precedence declarations in Yacc/Bison', skill: 'explain',
    type: 'mcq',
    prompt: 'Declarations: <code>%left \'+\' \'-\'</code> then <code>%left \'*\' \'/\'</code>. The parser has <code>expr + expr</code> on the stack and the lookahead is <code>*</code>. What does Yacc choose, and why?',
    options: [
      'Shift, because the token * is on a later line, so its precedence is higher than the rule\'s (+)',
      'Reduce, because + is left-associative',
      'Reduce, because the rule appears first',
      'Error, because %left makes ties an error'
    ],
    answer: 0,
    why: 'The rule expr + expr has the precedence of its last terminal, +. Later lines are higher, so * > +: token higher → shift. That gives 2+3*4 = 14.',
    wrong: {
      1: 'Associativity matters only when the rule and the token have equal precedence, e.g. lookahead +. Here + and * are on different lines.',
      2: 'Rule order decides reduce-reduce conflicts. This is shift-reduce, settled by precedence.',
      3: '%nonassoc makes equal-precedence cases an error. %left reduces when the levels are equal.'
    },
    source: 'Lecture 14 pp. 22–23'
  },
  {
    id: 'cd-06-17', block: '06', topic: 'Yacc/Bison grammar file structure', skill: 'recognize',
    type: 'mcq',
    prompt: 'In the Yacc rule <code>expr : expr \'+\' term { $$ = $1 + $3; }</code>, what are <code>$$</code> and <code>$3</code>?',
    options: [
      '$$ = value of the left side expr; $3 = value of term',
      '$$ = value of the first expr; $3 = the \'+\' token',
      '$$ = the token code; $3 = the third line of input',
      '$$ = yylval; $3 = the third token returned by yylex()'
    ],
    answer: 0,
    why: '$$ is the value produced for the rule\'s left side when the rule is reduced; $1, $2, $3 are the right-side symbols in order (expr, \'+\', term).',
    wrong: {
      1: '$1 is the first right-side symbol (expr), and $2 is \'+\'. The third symbol, $3, is term.',
      2: '$n counts symbols in the rule body, not lines of input, and $$ holds a semantic value, not a token code.',
      3: 'yylval is how the lexer passes a token\'s value. $3 refers to the third symbol of this rule, not the third token of the whole input.'
    },
    source: 'Lecture 14 p. 21; Lec22_Lex_and_Yacc p. 13'
  },
  {
    id: 'cd-06-18', block: '06', topic: 'PLY parser specification', skill: 'recognize',
    type: 'mcq',
    prompt: 'In PLY (Python Lex-Yacc), where is the grammar rule <code>expr : expr PLUS expr</code> written, and what corresponds to Yacc\'s <code>$$</code>?',
    options: [
      'In the docstring of a function named <code>p_...(p)</code>; <code>p[0]</code> is $$',
      'In a separate .y file; <code>p[1]</code> is $$',
      'In a <code>%%</code> section of the Python file; <code>yylval</code> is $$',
      'In the <code>tokens</code> tuple; <code>p[-1]</code> is $$'
    ],
    answer: 0,
    why: 'PLY reads each rule from the docstring of a p_ function. p[0] is the result (like $$) and p[1], p[2], … are the right-side values (like $1, $2).',
    wrong: {
      1: 'PLY needs no .y file; the grammar lives in Python. p[1] is like $1, the first right-side symbol.',
      2: 'PLY has no %% sections, and yylval belongs to C Lex/Yacc.',
      3: 'tokens only lists token names. Grammar rules go in p_ function docstrings.'
    },
    source: 'new'
  },
  {
    id: 'cd-06-19', block: '06', topic: 'Parser generator integration workflow', skill: 'produce',
    type: 'input',
    prompt: 'After <code>flex Expr.l</code> and <code>yacc -d Expr.y</code>, type the gcc command that builds an executable named <code>result</code>.',
    accept: ['gcc lex.yy.c y.tab.c -o result -lm', 'gcc lex.yy.c y.tab.c -o result', 'gcc y.tab.c lex.yy.c -o result', 'gcc -o result y.tab.c lex.yy.c', 'gcc -o result lex.yy.c y.tab.c -lm', 'gcc -o result y.tab.c lex.yy.c -lm', 'gcc y.tab.c lex.yy.c -lm -o result', 'gcc y.tab.c lex.yy.c -o result -lm', 'gcc -o result lex.yy.c y.tab.c', 'gcc lex.yy.c y.tab.c -lm -o result', 'gcc lex.yy.c y.tab.c -o result -ll -ly', 'cc lex.yy.c y.tab.c -o result'],
    why: 'flex wrote lex.yy.c (yylex) and yacc -d wrote y.tab.c (yyparse) plus y.tab.h. gcc compiles and links both C files into one program; -o names it result. Add -lm on Linux if pow() is used.',
    source: 'Mid-Sem Set A Q2, Test Item 5; Lec22_Lex_and_Yacc p. 16'
  }
);
