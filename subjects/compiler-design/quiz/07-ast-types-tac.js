window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-07-01', block: '07', topic: 'Parse tree vs. AST: structural differences', skill: 'produce',
    type: 'input',
    prompt: 'Using the grammar <code>E → E + T | E - T | T, T → T * F | F, F → ( E ) | id</code>, how many nodes does the <b>AST</b> of <code>(a + b) * (c - d)</code> have? Type a number.',
    accept: ['7'],
    why: 'An AST keeps only operators and operands: 3 operators (*, +, −) and 4 operands (a, b, c, d) = 7. Brackets and the E/T/F chain nodes are dropped.',
    source: 'Lecture 15 p. 3 (adapted); Notebook §4.13 Q5'
  },
  {
    id: 'cd-07-02', block: '07', topic: 'Concrete syntax noise: delimiters and chain productions', skill: 'recognize',
    type: 'mcq',
    prompt: 'In the grammar <code>E → E + T | T, T → T * F | F, F → ( E ) | id</code>, which production is a <b>chain production</b>?',
    options: ['<code>F → ( E )</code>', '<code>E → T</code>', '<code>E → E + T</code>', '<code>F → id</code>'],
    answer: 1,
    why: 'A chain production has a single non-terminal and nothing else on its right side. E → T only passes T up one level, so it disappears from the AST.',
    wrong: {
      0: 'F → ( E ) has three symbols on the right; the brackets are delimiter noise, not a chain step.',
      2: 'E → E + T carries the + operator, which becomes a real AST node.',
      3: 'F → id has a terminal (id) on the right, not a single non-terminal.'
    },
    source: 'Lecture 15 p. 5'
  },
  {
    id: 'cd-07-03', block: '07', topic: 'Static vs. dynamic type systems', skill: 'recognize',
    type: 'mcq',
    prompt: 'Given <code>int x[100]; … x[i]</code>, which check can most compilers <b>not</b> complete at compile time, so it must be done dynamically?',
    options: ['That <code>x</code> has been declared', 'That <code>i</code> lies between 0 and 99', 'That the index <code>i</code> has type int', 'That <code>x</code> is an array type'],
    answer: 1,
    why: 'The value of i is only known when the program runs, so the bounds check is a dynamic (run-time) check. The other three are static checks done by the type checker.',
    wrong: {
      0: 'Declarations are looked up in the symbol table at compile time: a static check.',
      2: 'The rule E → E1[E2] checks E2.type = int at compile time.',
      3: 'The rule E → E1[E2] checks E1.type = array(s, t) at compile time.'
    },
    source: 'Lecture 18 p. 2'
  },
  {
    id: 'cd-07-04', block: '07', topic: 'Type expressions and type constructors', skill: 'recognize',
    type: 'mcq',
    prompt: 'What is the type expression of <code>int f(double x, char y)</code>?',
    options: ['<code>int → double × char</code>', '<code>double → char → int</code>', '<code>double × char → int</code>', '<code>array(double, char) → int</code>'],
    answer: 2,
    why: 'A function type is D → R. The two arguments form a product double × char on the left; the return type int is on the right.',
    wrong: {
      0: 'The arrow points from argument types to the return type; int is the return type, so it goes on the right.',
      1: 'The two arguments are taken together as one product (×), not as two separate arrows.',
      3: 'array(I, T) is the array constructor; arguments are combined with the product constructor ×.'
    },
    source: 'Lecture 18 p. 8'
  },
  {
    id: 'cd-07-05', block: '07', topic: 'Type equivalence: structural vs. nominal', skill: 'explain',
    type: 'mcq',
    prompt: '<pre>type vector = array [1..10] of real\ntype weight = array [1..10] of real\nvar x, y : vector;\nvar z : weight;</pre>Under <b>name (nominal) equivalence</b>, which statement is true?',
    options: ['x, y and z all have equivalent types', 'x and y are equivalent; z is different', 'No two of them are equivalent', 'x and z are equivalent; y is different'],
    answer: 1,
    why: 'Name equivalence compares type names: x and y are both vector, z is weight. Under structural equivalence all three would match, since each is array(1..10, real).',
    wrong: {
      0: 'That is the structural-equivalence answer; by name, vector ≠ weight.',
      2: 'x and y share the same name vector, so they are equivalent.',
      3: 'x is vector and z is weight: different names.'
    },
    source: 'Lecture 18 p. 10'
  },
  {
    id: 'cd-07-06', block: '07', topic: 'Type widening and coercion rules', skill: 'recognize',
    type: 'mcq',
    prompt: 'With <code>i : int</code> and <code>x : real</code>, what does the type checker do with <code>i + x</code>?',
    options: ['Gives type_error, because the operand types differ', 'Converts x to int; the result is int', 'Converts i to real; the result is real', 'Leaves both as they are; the result is int'],
    answer: 2,
    why: 'Under the rule for E1 + E2, int + real → real. The int operand is widened (coerced) to real, e.g. with an inttofloat instruction.',
    wrong: {
      0: 'The + rule explicitly allows int with real and gives real.',
      1: 'Converting real → int is narrowing and loses information; widening goes int → real.',
      3: 'Mixed int and real gives real, not int.'
    },
    source: 'Lecture 18 p. 6 (related: Contest 2 Set B Section C, row D)'
  },
  {
    id: 'cd-07-07', block: '07', topic: 'Typing rules for arithmetic expressions, Boolean expressions, assignments', skill: 'explain',
    type: 'mcq',
    prompt: 'Declarations: <code>i : int; x : real</code>. Using the lecture rule <code>S → id = E { if id.type = E.type then void else type_error }</code>, what is the type of <code>i = x + 1</code>?',
    options: ['void, because x + 1 is int', 'void, because the real is narrowed to int automatically', 'type_error, because x + 1 is real but i is int', 'boolean'],
    answer: 2,
    why: 'x + 1 is real + int → real. Then id.type (int) ≠ E.type (real), so the statement gets type_error. Real → int would be narrowing.',
    wrong: {
      0: 'x is real, so real + int is real, not int.',
      1: 'The lecture rule demands equal types; narrowing real → int is not an automatic coercion.',
      3: 'Only relational and logical operators produce boolean; a correct assignment has type void.'
    },
    source: 'Lecture 18 pp. 6–7'
  },
  {
    id: 'cd-07-08', block: '07', topic: 'TAC instruction format', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which three-address code implementation uses only three fields (op, arg1, arg2) and refers to intermediate results by their instruction position rather than using explicit temporary names?',
    options: ['Quadruples', 'Triples', 'Syntax trees', 'Postfix notation'],
    answer: 1,
    why: 'Triples drop the result field; a result is named by its position, e.g. (0) means "the result of instruction 0".',
    wrong: {
      0: 'Quadruples have four fields; the fourth (result) holds a temporary name like t1.',
      2: 'A syntax tree is a tree IR, not a field-based TAC implementation.',
      3: 'Postfix notation is a flat operator string (x y 2 - +), not a table of op/arg fields.'
    },
    source: 'Contest 2 Set A Section A Q3; Lecture 19 p. 13'
  },
  {
    id: 'cd-07-09', block: '07', topic: 'TAC operand types: names, constants, temporaries', skill: 'recognize',
    type: 'mcq',
    prompt: 'In <code>t2 = x + 4</code> followed by <code>y = t2</code>, which statement about the operands is correct?',
    options: ['x and y are temporaries; t2 is a name', 't2 is a compiler-generated temporary, x and y are names, 4 is a constant', 'Constants cannot appear in TAC', 'Only temporaries may appear on the right-hand side'],
    answer: 1,
    why: 'An address in TAC can be a source-program name (x, y), a constant (4) or a compiler-generated temporary (t2).',
    wrong: {
      0: 'x and y come from the source program, so they are names; t2 is made by newtemp().',
      2: 'Constants are one of the three allowed address kinds (e.g. t1 = y * 2).',
      3: 'Names and constants may appear on the right too, as in t1 = y * 2.'
    },
    source: 'Lecture 19 p. 9 (related: Contest 2 Set B Section A Q1)'
  },
  {
    id: 'cd-07-10', block: '07', topic: 'Arithmetic and copy, Relational and logical TAC instructions', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which line is <b>not</b> a single valid three-address instruction?',
    options: ['<code>t1 = a < b</code>', '<code>x = y</code>', '<code>if a < b goto L1</code>', '<code>x = a + b * c</code>'],
    answer: 3,
    why: 'A TAC instruction has at most one operator on the right. a + b * c has two (+ and *), so it must be split: t1 = b * c; t2 = a + t1; x = t2.',
    wrong: {
      0: 'x = y op z with a relational op is allowed; t1 holds a boolean.',
      1: 'x = y is the copy instruction.',
      2: 'if x relop y goto L is the conditional jump form.'
    },
    source: 'Lecture 19 pp. 6, 10'
  },
  {
    id: 'cd-07-11', block: '07', topic: 'Temporary generation and naming', skill: 'produce',
    type: 'input',
    prompt: 'For the expression <code>(a + b) * (c - d) / e</code>, assume one temporary is generated for every binary operation. How many temporaries are needed? Type a number.',
    accept: ['4'],
    why: 't1 = a + b; t2 = c - d; t3 = t1 * t2; t4 = t3 / e. Four binary operators give four temporaries.',
    source: 'Contest 2 Set A Section B Q1'
  },
  {
    id: 'cd-07-12', block: '07', topic: 'TAC generation for expressions', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which TAC correctly represents <code>x = a + b * c</code>?',
    options: ['<pre>t1 = a + b\nx = t1 * c</pre>', '<pre>t1 = b * c\nt2 = a + t1\nx = t2</pre>', '<pre>t1 = a * c\nx = t1 + b</pre>', '<pre>t1 = a + c\nx = t1 * b</pre>'],
    answer: 1,
    why: '* has higher precedence, so b * c is computed first into t1, then a + t1 into t2, then copied into x.',
    wrong: {
      0: 'Computing a + b first means (a + b) * c, which ignores the precedence of *.',
      2: 'a * c multiplies the wrong operands; the product is b * c.',
      3: 'a + c groups operands that are not added in the source.'
    },
    source: 'Contest 2 Set A Section A Q9'
  },
  {
    id: 'cd-07-13', block: '07', topic: 'Basic block leader identification rules', skill: 'produce',
    type: 'input',
    prompt: 'List the <b>leaders</b> (instruction numbers) as a comma-separated set:<pre>1)  i = 1\n2)  j = 1\n3)  t1 = 10 * i\n4)  t2 = t1 + j\n5)  t3 = 8 * t2\n6)  t4 = t3 - 88\n7)  a[t4] = 0.0\n8)  j = j + 1\n9)  if j <= 10 goto (3)\n10) i = i + 1\n11) if i <= 10 goto (2)\n12) i = 1\n13) t5 = i - 1\n14) t6 = 88 * t5\n15) a[t6] = 1.0\n16) i = i + 1\n17) if i <= 10 goto (13)</pre>',
    accept: ['1,2,3,10,12,13'],
    set: true,
    why: 'Rule 1: 1 is first. Rule 2: jump targets 3, 2, 13. Rule 3: instructions right after jumps 9 and 11 are 10 and 12 (17 is last).',
    source: 'Lecture 23 pp. 1–2'
  },
  {
    id: 'cd-07-14', block: '07', topic: 'Basic block construction from TAC', skill: 'produce',
    type: 'input',
    prompt: 'How many basic blocks does this TAC have? Type a number.<pre>1)     s = 0\n2)     i = 0\n3) L1: if i >= 10 goto L2\n4)     i = i + 1\n5)     if i == 5 goto L1\n6)     if s > 20 goto L2\n7)     s = s + i\n8)     goto L1\n   L2:</pre>',
    accept: ['5'],
    why: 'Leaders: 1 (first), 3 (target of 5 and 8), 4 (after jump 3), 6 (after jump 5), 7 (after jump 6). Blocks: 1–2, 3, 4–5, 6, 7–8 = 5. L2 lies after the listing.',
    source: 'new'
  },
  {
    id: 'cd-07-15', block: '07', topic: 'IR for if-then, if-then-else, while loop, for loop, do-while loop', skill: 'explain',
    type: 'mcq',
    prompt: 'Which TAC correctly translates <code>do { s = s + i; i = i + 1; } while (i <= n);</code>?',
    options: [
      '<pre>L1: if i > n goto L2\n    s = s + i\n    i = i + 1\n    goto L1\nL2:</pre>',
      '<pre>L1: s = s + i\n    i = i + 1\n    if i <= n goto L1</pre>',
      '<pre>L1: s = s + i\n    i = i + 1\n    if i > n goto L1</pre>',
      '<pre>    if i > n goto L2\nL1: s = s + i\n    i = i + 1\n    goto L1\nL2:</pre>'
    ],
    answer: 1,
    why: 'A do-while runs the body first, then tests at the bottom and jumps back while the condition is true, so the test is not inverted.',
    wrong: {
      0: 'This tests before the body: it is a while loop, which may run the body zero times.',
      2: 'The bottom test is inverted (i > n), so it loops only when it should stop.',
      3: 'It tests before the first iteration and then loops forever with goto L1 (no test inside the loop).'
    },
    source: 'Lecture 26 p. 4 (while pattern); do-while is new'
  },
  {
    id: 'cd-07-16', block: '07', topic: 'Break and continue target labels', skill: 'explain',
    type: 'mcq',
    prompt: 'For <code>for (i = 1; i <= 10; i = i + 1) { … continue; … }</code> translated with labels L1 (test), L2 (step <code>i = i + 1</code>) and L3 (exit), where must <code>continue</code> jump?',
    options: ['<code>goto L1</code> (the test)', '<code>goto L2</code> (the step)', '<code>goto L3</code> (the exit)', 'To the first instruction of the body'],
    answer: 1,
    why: 'continue ends this iteration, but a for loop must still run its step before the next test, so it jumps to the step label L2.',
    wrong: {
      0: 'Jumping to the test skips i = i + 1, so i never changes and the loop can run forever. (In a while loop the test is correct.)',
      2: 'The exit label is the break target, not the continue target.',
      3: 'Jumping to the body skips both the step and the test.'
    },
    source: 'new'
  }
);
