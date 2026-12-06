window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-04-01', block: '04', topic: 'CFG definition — non-terminals, terminals, productions', skill: 'produce',
    type: 'input',
    prompt: 'The Contest 1 Q1 grammar:<pre>S → XY\nX → XX | a\nY → YY | b</pre>List the non-terminals as a comma-separated set, e.g. <code>A, B</code>.',
    accept: ['S, X, Y'],
    set: true,
    why: 'Non-terminals are the symbols that appear on the left of a production and can still be replaced: S, X, Y. <code>a</code> and <code>b</code> are terminals.',
    source: 'adapted from Contest 1 Q1 (same grammar)'
  },
  {
    id: 'cd-04-02', block: '04', topic: 'Start symbol and language of a grammar', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which grammar generates L = { aⁿ bᵐ aᵐ bⁿ : n, m ≥ 1 }?',
    options: ['<code>S → aSb | ab</code>', '<code>S → aSb | aXb, X → bXa | ba</code>', '<code>S → aSa | aba</code>', '<code>S → aXb, X → bXa | ε</code>'],
    answer: 1,
    why: 'The outer a…b pairs come from <code>S → aSb</code>, the inner b…a pairs from <code>X → bXa</code>; the base rules <code>aXb</code> and <code>ba</code> force n, m ≥ 1.',
    wrong: { 0: 'This is aⁿbⁿ: it never produces the middle bᵐaᵐ block.', 2: 'This is aⁿbaⁿ from the same lecture page.', 3: '<code>X → ε</code> allows m = 0 (e.g. <code>ab</code>), and S has no recursion so n is always 1.' },
    source: 'Lecture 08 (CFG examples)'
  },
  {
    id: 'cd-04-03', block: '04', topic: 'Leftmost & Rightmost Derivation', skill: 'produce',
    type: 'input',
    prompt: 'Grammar <code>E → E + E | E * E | id</code>. In a <b>rightmost</b> derivation of <code>id + id * id</code>, the sentential form after <code>E ⇒ E + E ⇒ E + E * E</code> is? Type it without spaces.',
    accept: ['E+E*id'],
    why: 'Rightmost: replace the last non-terminal, the E after <code>*</code>, by <code>id</code>.',
    source: 'Notebook §2.3'
  },
  {
    id: 'cd-04-04', block: '04', topic: 'Parse tree construction', skill: 'recognize',
    type: 'mcq',
    prompt: 'A leftmost and a rightmost derivation of the same string in an unambiguous grammar are drawn as parse trees. What do you get?',
    options: ['Two different trees', 'The same tree, built in a different order', 'A tree and its mirror image', 'No tree for the rightmost one'],
    answer: 1,
    why: 'A parse tree forgets the order of replacements. LMD and RMD of the same structure give one tree.',
    wrong: { 0: 'Two different trees for one string would mean the grammar is ambiguous.', 2: 'Children are always in right-side order; trees are never mirrored.', 3: 'Every derivation corresponds to a parse tree.' },
    source: 'Notebook §2.4'
  },
  {
    id: 'cd-04-05', block: '04', topic: 'Ambiguity — multiple parse trees', skill: 'produce',
    type: 'mcq',
    prompt: 'Contest 1 Q1 asks you to prove this grammar is ambiguous:<pre>S → XY\nX → XX | a\nY → YY | b</pre>Which string is a valid witness of ambiguity (a string with two parse trees)?',
    options: ['<code>ab</code>', '<code>aab</code>', '<code>aaab</code>', '<code>aabb</code>'],
    answer: 2,
    why: 'Three a’s need <code>X → XX</code> twice, and the second split can go on the left X or the right X: (aa)a vs a(aa). Two trees.',
    wrong: { 0: '<code>ab</code> uses only X → a, Y → b: one tree.', 1: '<code>aab</code> uses X → XX once: one tree only.', 3: '<code>aabb</code> uses X → XX once and Y → YY once: each has a single way, so one tree.' },
    source: 'Contest 1 Q1, first step of the proof'
  },
  {
    id: 'cd-04-06', block: '04', topic: 'Ambiguity — multiple parse trees', skill: 'explain',
    type: 'mcq',
    prompt: 'A student "proves" ambiguity by giving one leftmost and one rightmost derivation of <code>aab</code>. Why does this lose marks?',
    options: ['Derivations are never accepted, only trees', 'Both derivations may build the same parse tree; ambiguity needs two different trees or two different leftmost derivations', 'The string must be longer than 3', 'Rightmost derivations are not allowed in this grammar'],
    answer: 1,
    why: 'Changing the replacement order does not change the tree. The proof needs two distinct trees for one string.',
    wrong: { 0: 'Two different <b>leftmost</b> derivations are an accepted proof.', 2: 'Length does not matter; the number of distinct trees does.', 3: 'Every CFG has rightmost derivations.' },
    source: 'Notebook §2.5'
  },
  {
    id: 'cd-04-07', block: '04', topic: 'Ambiguity sources in grammar design', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which rewrite of <code>E → E - E | id</code> removes the ambiguity and makes <code>-</code> left-associative?',
    options: ['<code>E → T - E | T, T → id</code>', '<code>E → E - T | T, T → id</code>', '<code>E → E - E | E | id</code>', '<code>E → id - id</code>'],
    answer: 1,
    why: 'Left recursion (<code>E → E - T</code>) makes the left operand grow, so <code>id - id - id</code> groups as (id − id) − id.',
    wrong: { 0: 'Right recursion makes <code>-</code> right-associative: id − (id − id).', 2: 'Still has E - E (ambiguous) and adds a useless unit loop E → E.', 3: 'Generates only one string, not the same language.' },
    source: 'Notebook §2.5'
  },
  {
    id: 'cd-04-08', block: '04', topic: 'Chomsky Normal Form', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which set of rules is in Chomsky Normal Form?',
    options: ['<code>S → aSa | a</code>', '<code>S → S₁A | a, S₁ → AS, A → a</code>', '<code>S → A, A → a</code>', '<code>S → ABC, A → a, B → b, C → c</code>'],
    answer: 1,
    why: 'Every rule is two non-terminals or one terminal.',
    wrong: { 0: '<code>aSa</code> mixes terminals with a non-terminal and has length 3.', 2: '<code>S → A</code> is a unit production, not allowed in CNF.', 3: '<code>ABC</code> has three non-terminals; it must be binarized.' },
    source: 'Lecture 08 (CNF example 2)'
  },
  {
    id: 'cd-04-09', block: '04', topic: 'Chomsky Normal Form', skill: 'produce',
    type: 'mcq',
    prompt: 'Lecture 08 example 1: <code>S → A | bb, A → B | b, B → S | a</code>. After removing unit productions, what are the right sides of S?',
    options: ['<code>bb</code> only', '<code>b | bb | a</code>', '<code>A | B | bb</code>', '<code>a | b</code>'],
    answer: 1,
    why: 'Follow the unit chain S → A → B: S keeps <code>bb</code>, gets <code>b</code> from A and <code>a</code> from B.',
    wrong: { 0: 'Forgets the non-unit right sides reachable through A and B.', 2: 'Unit productions S → A and S → B must be removed, not kept.', 3: 'Drops S’s own production <code>bb</code>.' },
    source: 'Lecture 08 (CNF example 1)'
  },
  {
    id: 'cd-04-10', block: '04', topic: 'Toy language grammar sketch', skill: 'explain',
    type: 'mcq',
    prompt: 'A toy grammar has <code>stmt → if ( cond ) stmt | if ( cond ) stmt else stmt | id = expr ;</code>. What problem does it have?',
    options: ['It cannot generate a while loop, so it is ambiguous', 'Dangling else: <code>if (c) if (c) s else s</code> has two parse trees', 'Left recursion makes it ambiguous', 'No problem; it is unambiguous'],
    answer: 1,
    why: 'The else can attach to either if. The MiniLang grammar fixes it with matched/unmatched statements.',
    wrong: { 0: 'Missing a construct is incompleteness, not ambiguity.', 2: 'There is no left recursion in these stmt rules.', 3: 'The nested if-else string has two trees.' },
    source: 'Notebook §2.5; Lecture 15 Lex&Yacc p. 18'
  },
  {
    id: 'cd-04-11', block: '04', topic: 'PDA model — states, stack alphabet, transitions', skill: 'recognize',
    type: 'mcq',
    prompt: 'On a PDA diagram, what does the label <code>b, a / ε</code> mean?',
    options: ['Read b, push a', 'Read b with a on top of the stack, pop the a and push nothing', 'Read a, replace it with b', 'Move without reading, push b then a'],
    answer: 1,
    why: 'Format is <code>read, pop / push</code>. ε after the slash means push nothing.',
    wrong: { 0: 'Nothing is pushed; ε after the slash means empty push.', 2: 'The first field is the input read (b); the second is the stack top popped (a).', 3: 'The first field b is read from the input, so it is not an ε-move.' },
    source: 'Notebook §2.7; Lecture 09'
  },
  {
    id: 'cd-04-12', block: '04', topic: 'PDA acceptance by final state & empty stack', skill: 'explain',
    type: 'mcq',
    prompt: 'A one-state PDA accepts by empty stack. A snapshot is written <code>(state, input still unread, stack)</code>. It reaches the snapshot <code>(q, (), ε)</code> and has no move from there. Does it accept?',
    options: ['Yes, the stack is empty', 'No, the input <code>()</code> is still unread', 'Yes, q is the only state', 'It depends on Z₀'],
    answer: 1,
    why: 'Empty-stack acceptance needs both: all input read AND stack empty. Here two symbols are unread and no move is possible.',
    wrong: { 0: 'Stack empty alone is not enough; the middle field shows unread input.', 2: 'There is no accepting state in empty-stack mode; the condition is input + stack.', 3: 'This stack is already completely empty (ε), so Z₀ is not involved.' },
    source: 'Notebook §2.7'
  },
  {
    id: 'cd-04-13', block: '04', topic: 'CFG–PDA equivalence', skill: 'produce',
    type: 'input',
    prompt: 'Contest 1 Q3 asks for a PDA for <code>S → (S) S | ()</code>. In the one-state PDA built from the grammar (stack top written at the left), the stack is <code>S)S</code>. Apply the move <code>ε, S / ()</code>. Type the new stack.',
    accept: ['())S'],
    why: 'Replace only the top S by <code>()</code> with <code>(</code> on top; the rest <code>)S</code> stays below: <code>())S</code>.',
    source: 'adapted from Contest 1 Q3 (one move of the answer PDA)'
  },
  {
    id: 'cd-04-14', block: '04', topic: 'CFG–PDA equivalence', skill: 'explain',
    type: 'mcq',
    prompt: 'Contest 1 Q3 asks for a PDA for <code>S → (S) S | ()</code>. Why is a simple "push on <code>(</code>, pop on <code>)</code>, accept on empty stack" PDA wrong?',
    options: ['It rejects <code>()</code>', 'It also accepts <code>()()</code> and <code>(())</code>, which this grammar cannot generate', 'A PDA cannot match brackets', 'It needs two states'],
    answer: 1,
    why: 'The grammar has no ε rule, so every long expansion needs a non-empty S after the <code>)</code>. Its language is (), (())(), … — a proper subset of balanced strings. Build the PDA from the grammar.',
    wrong: { 0: 'It accepts <code>()</code> correctly; the problem is accepting too much.', 2: 'Matching brackets is exactly what a stack can do.', 3: 'The number of states is not the issue; the accepted language is.' },
    source: 'adapted from Contest 1 Q3'
  },
  {
    id: 'cd-04-15', block: '04', topic: 'Grammar for assignment statements, arithmetic expressions, Boolean expressions, control-flow statements', skill: 'recognize',
    type: 'mcq',
    prompt: 'In MiniLang, <code>power → factor ^ power | factor</code>. How is <code>2 ^ 3 ^ 2</code> grouped?',
    options: ['(2 ^ 3) ^ 2 = 64', '2 ^ (3 ^ 2) = 512', 'It is ambiguous', 'It is a syntax error'],
    answer: 1,
    why: 'The recursion is on the right, so <code>^</code> is right-associative.',
    wrong: { 0: 'That grouping needs left recursion <code>power → power ^ factor</code>.', 2: 'Only one tree exists: the left operand is always a single factor.', 3: 'The rule allows chains of ^.' },
    source: 'Lecture 15 Lex&Yacc pp. 14, 18'
  },
  {
    id: 'cd-04-16', block: '04', topic: 'Toy language grammar — full consolidation', skill: 'recognize',
    type: 'mcq',
    prompt: 'The Boolean part of the MiniLang grammar:<pre>bool_expr   → bool_expr || bool_term | bool_term\nbool_term   → bool_term &amp;&amp; bool_factor | bool_factor\nbool_factor → ! bool_factor | ( bool_expr ) | relation | true | false\nrelation    → expr relop expr          (expr holds + - * / ^)</pre>Which operator binds <b>loosest</b>, that is, is applied last when an expression is grouped?',
    options: ['<code>&&</code>', '<code>||</code>', '<code>!</code>', '<code>+</code>'],
    answer: 1,
    why: '<code>bool_expr → bool_expr || bool_term</code> is the top Boolean level; deeper levels bind tighter.',
    wrong: { 0: '<code>&&</code> is one level deeper, in <code>bool_term</code>.', 2: '<code>!</code> is in <code>bool_factor</code>, deeper still.', 3: '<code>+</code> is inside <code>relation → expr relop expr</code>, far below the Boolean operators.' },
    source: 'Lecture 15 Lex&Yacc p. 18'
  }
);
