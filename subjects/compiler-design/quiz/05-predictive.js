window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-05-01',
    block: '05',
    topic: 'Recursive descent — non-terminal to procedure mapping',
    skill: 'recognize',
    type: 'mcq',
    prompt: 'For <code>A → aBb | bAB</code>, the recursive-descent procedure <code>proc A</code> sees current token <code>b</code>. What does it do?',
    options: [
      'match b and move on; call A; call B',
      'call B; match b and move on',
      'match a and move on; call B; match b and move on',
      'apply A → ε and return without reading anything'
    ],
    answer: 0,
    why: 'The token b selects the alternative <code>bAB</code>. Walk its right side: terminal b = match and advance, then non-terminal A = call A, non-terminal B = call B [Lecture 10 p. 6].',
    wrong: {
      1: 'This skips the leading terminal b. The alternative is <code>b A B</code>, so the first action is to match b, not to call B.',
      2: 'That is the body for the <code>a</code> case (<code>aBb</code>). The current token is b, so the a-branch is not chosen.',
      3: 'There is no ε-alternative in <code>A → aBb | bAB</code>, and b clearly starts <code>bAB</code>.'
    },
    source: 'Lecture 10 p. 6'
  },
  {
    id: 'cd-05-02',
    block: '05',
    topic: 'Token consumption and backtracking',
    skill: 'recognize',
    type: 'mcq',
    prompt: 'Grammar <code>S → aBc</code>, <code>B → bc | b</code>, input <code>abc</code>. A backtracking parser first lets B use <code>bc</code>. What happens next?',
    options: [
      'The parse succeeds immediately',
      'S now needs c but the input is finished, so it fails; the input pointer is rewound to just after a and B tries b',
      'The parser reports a syntax error and stops',
      'The parser rewinds to the very start and tries a different rule for S'
    ],
    answer: 1,
    why: 'B consumed both b and c, so S cannot match its final c. Backtracking rewinds the input to where B started (just after a) and tries B → b; then S matches c and succeeds [Lecture 10 p. 2].',
    wrong: {
      0: 'After B uses <code>bc</code>, S still needs its own final c, and no input is left. So this first attempt fails.',
      2: 'A backtracking parser does not give up at the first failure; it tries the next alternative of B.',
      3: 'S has only one rule. The choice that failed belongs to B, so only B is retried, from the position after a.'
    },
    source: 'Lecture 10 p. 2'
  },
  {
    id: 'cd-05-03',
    block: '05',
    topic: 'Direct left recursion & Indirect left recursion',
    skill: 'recognize',
    type: 'mcq',
    prompt: 'Which grammar has <b>indirect</b> left recursion but no direct left recursion?',
    options: [
      '<code>E → E + T | T</code>',
      '<code>S → a S | b</code>',
      '<code>S → A a | b</code>, <code>A → S c | d</code>',
      '<code>S → ( S ) S | ε</code>'
    ],
    answer: 2,
    why: 'No rule starts with its own left side, but <code>S ⇒ A a ⇒ S c a</code>: S comes back at the left after two steps. That is indirect left recursion [Notebook §2.10].',
    wrong: {
      0: '<code>E → E + T</code> starts with E itself in one step, so this is direct (immediate) left recursion.',
      1: '<code>S → a S</code> has S at the right end: right recursion, not left recursion.',
      3: 'S appears after <code>(</code>, never as the first symbol, so no left recursion at all.'
    },
    source: 'Notebook §2.10'
  },
  {
    id: 'cd-05-04',
    block: '05',
    topic: 'Left recursion elimination algorithm',
    skill: 'produce',
    type: 'mcq',
    prompt: 'Eliminate left recursion from <code>A → A c | A a d | b d | e</code>.',
    options: [
      '<code>A → c A′ | a d A′</code>, <code>A′ → b d A′ | e | ε</code>',
      '<code>A → b d A′ | e A′</code>, <code>A′ → c A′ | a d A′ | ε</code>',
      '<code>A → b d A′ | e A′</code>, <code>A′ → c A′ | a d A′</code>',
      '<code>A → A′ b d | A′ e</code>, <code>A′ → c | a d | ε</code>'
    ],
    answer: 1,
    why: 'α1 = c, α2 = a d (the tails after A); β1 = b d, β2 = e (the rules not starting with A). Formula: <code>A → β A′</code>, <code>A′ → α A′ | ε</code>.',
    wrong: {
      0: 'α and β are swapped. The rules that do not start with A (b d, e) must come first in A.',
      2: 'A′ has no <code>| ε</code>, so A′ can never stop and the grammar generates no finite string.',
      3: 'The formula is <code>A → β A′</code>: β (b d or e) comes first, then A′. Here A′ comes first, and A′ → c | a d | ε does not call A′ again, so c or a d could not repeat.'
    },
    source: 'Notebook §2.16 Q4'
  },
  {
    id: 'cd-05-05',
    block: '05',
    topic: 'Left factoring',
    skill: 'produce',
    type: 'mcq',
    prompt: 'First step of left factoring <code>A → a d | a | a b | a b c | b</code>:',
    options: [
      '<code>A → a A′ | b</code>, <code>A′ → d | ε | b | b c</code>',
      '<code>A → a A′</code>, <code>A′ → d | b | b c | b</code>',
      '<code>A → a A′ | b</code>, <code>A′ → d | b | b c</code>',
      '<code>A → a b A′ | a d | a | b</code>, <code>A′ → ε | c</code>'
    ],
    answer: 0,
    why: 'Four alternatives start with a. Pull it out: <code>A → a A′ | b</code>. The leftover tails are d, (nothing = ε), b, b c. Step 2 then factors b out of A′ [Notebook §2.11].',
    wrong: {
      1: 'The alternative <code>b</code> does not start with a, so it stays in A, not inside A′. Also the ε tail from <code>A → a</code> is lost.',
      2: 'The alternative <code>A → a</code> leaves an empty tail, so A′ must include ε.',
      3: 'This factors ab first but leaves a d and a still sharing the prefix a with it. Always factor the common prefix of all of them (a) first.'
    },
    source: 'Notebook §2.11'
  },
  {
    id: 'cd-05-06',
    block: '05',
    topic: 'FIRST set & FOLLOW set',
    skill: 'produce',
    type: 'input',
    prompt: 'Grammar:<pre>E  → T E′\nE′ → + T E′ | ε\nT  → F T′\nT′ → * F T′ | ε\nF  → ( E ) | id</pre>Write FOLLOW(F) as a comma-separated set, e.g. <code>a, b, $</code>',
    accept: ['+, *, ), $'],
    set: true,
    why: 'In <code>T → FT′</code>, F is followed by T′: add FIRST(T′) − ε = {*}. T′ can vanish, so add FOLLOW(T) = {+, ), $}. FOLLOW(F) = {+, *, ), $} [Lecture 10 p. 19].',
    source: 'Lecture 10 p. 19'
  },
  {
    id: 'cd-05-07',
    block: '05',
    topic: 'ε-production impact on FIRST and FOLLOW',
    skill: 'explain',
    type: 'mcq',
    prompt: 'Part of a grammar (the rules for B do not matter here):<pre>S → a B D h\nD → E F\nE → g | ε\nF → f | ε</pre>Why is <code>h</code> in FOLLOW(B)?',
    options: [
      'Because h is the last symbol of the start rule',
      'Because D can derive ε, so the symbol after D (h) can come straight after B',
      'Because h is in FIRST(D)',
      'Because FOLLOW(B) always contains FOLLOW(S)'
    ],
    answer: 1,
    why: 'B is followed by D h. FIRST(D) = {g, f, ε}; since D is nullable, we keep looking past it and reach h. So FOLLOW(B) = {g, f, h} [Notebook §2.13].',
    wrong: {
      0: 'Being last in a rule matters only for the symbol that is last. Here B is not last; what matters is what can stand right after B.',
      2: 'FIRST(D) = {g, f, ε}. h is not in it; h is reached only because D can vanish.',
      3: 'FOLLOW(S) = {$} is added to FOLLOW(B) only if B is last or everything after it can vanish. h cannot vanish, and $ is not in FOLLOW(B).'
    },
    source: 'Notebook §2.13'
  },
  {
    id: 'cd-05-08',
    block: '05',
    topic: 'LL(1) grammar conditions',
    skill: 'recognize',
    type: 'mcq',
    prompt: 'Which grammar is <b>not</b> LL(1)?',
    options: [
      '<code>S → ( S ) | ε</code>',
      '<code>S → a S | b</code>',
      '<code>S → A B</code>, <code>A → a A | ε</code>, <code>B → b B | c</code>',
      '<code>S → a S b S | b S a S | ε</code>'
    ],
    answer: 3,
    why: 'FOLLOW(S) = {a, b, $}. The ε-rule goes under a and b, where <code>S → aSbS</code> and <code>S → bSaS</code> already sit. Condition 3 (FIRST(α) ∩ FOLLOW(A) = ∅) fails [Lecture 10 p. 23].',
    wrong: {
      0: 'FIRST((S)) = {(} and FOLLOW(S) = {), $}. They do not overlap, so ( goes to one rule and ), $ to ε. LL(1).',
      1: 'FIRST(aS) = {a}, FIRST(b) = {b}: disjoint and no ε. LL(1).',
      2: 'For A: FIRST(aA) = {a}, FOLLOW(A) = {b, c}: disjoint. For B: {b} vs {c}. No double cell, so LL(1).'
    },
    source: 'Notebook §2.16 Q3'
  },
  {
    id: 'cd-05-09',
    block: '05',
    topic: 'Parsing table construction from FIRST and FOLLOW',
    skill: 'produce',
    type: 'mcq',
    prompt: 'In the LL(1) table for the expression grammar (<code>T′ → *FT′ | ε</code>, FOLLOW(T′) = {+, ), $}), which cells hold <code>T′ → ε</code>?',
    options: [
      'M[T′, *] only',
      'M[T′, $] only',
      'M[T′, +], M[T′, )] and M[T′, $]',
      'M[T′, +], M[T′, *], M[T′, )] and M[T′, $]'
    ],
    answer: 2,
    why: 'FIRST(ε) = {ε}, so the ε-rule is placed under every symbol of FOLLOW(T′) = {+, ), $} [Lecture 10 p. 21].',
    wrong: {
      0: 'M[T′, *] holds <code>T′ → *FT′</code> because * is in FIRST(*FT′). The ε-rule never goes by FIRST.',
      1: '$ is only one member of FOLLOW(T′). The ε-rule goes under all of FOLLOW(T′), including + and ).',
      3: '* is not in FOLLOW(T′). Putting ε there would also clash with <code>T′ → *FT′</code> in M[T′, *].'
    },
    source: 'Lecture 10 p. 21'
  },
  {
    id: 'cd-05-10',
    block: '05',
    topic: 'Table conflict detection',
    skill: 'recognize',
    type: 'mcq',
    prompt: 'For <code>S → A a</code>, <code>A → a | ε</code>, which table cell is multiply defined?',
    options: ['M[S, a]', 'M[A, a]', 'M[A, $]', 'No cell: the grammar is LL(1)'],
    answer: 1,
    why: 'FIRST(a) = {a} puts <code>A → a</code> in M[A, a]. FOLLOW(A) = {a} puts <code>A → ε</code> in M[A, a] too. A FIRST/FOLLOW conflict [Notebook §2.14].',
    wrong: {
      0: 'S has one rule, so M[S, a] holds only <code>S → A a</code>.',
      2: '$ is not in FOLLOW(A) (A is always followed by a), so M[A, $] is empty.',
      3: 'M[A, a] gets two rules, so the grammar is not LL(1).'
    },
    source: 'Notebook §2.14'
  },
  {
    id: 'cd-05-11',
    block: '05',
    topic: 'Table conflict detection',
    skill: 'explain',
    type: 'mcq',
    prompt: 'Re-Mid Set B Q1 gives this left-factored grammar (the paper asks for an SLR table; this question asks about LL(1) instead):<pre>S → M | O\nM → i M e M | u\nO → i T\nT → M e O | S</pre>Why is it <b>not</b> LL(1)?',
    options: [
      'Because it is ambiguous',
      'Because FOLLOW(M) = {e, $} contains $',
      'Because FIRST(M) and FIRST(O) both contain i, so M[S, i] gets S → M and S → O',
      'Because it is still left recursive'
    ],
    answer: 2,
    why: 'FIRST(M) = {i, u}, FIRST(O) = {i}. Both alternatives of S start with i, a FIRST/FIRST conflict at M[S, i]. Left factoring the open rules alone does not make it LL(1).',
    wrong: {
      0: 'The matched/open grammar was designed to remove the dangling-else ambiguity. It is unambiguous (and is SLR(1), as the paper asks you to show).',
      1: 'Having $ in a FOLLOW set is normal. It causes a conflict only if an ε-rule and another rule share a column, and this grammar has no ε-rule.',
      3: 'No rule starts with its own left side, directly or through others. The problem is a shared first token, not left recursion.'
    },
    source: 'adapted from Re-Mid Set B Q1 (same grammar, new question)'
  },
  {
    id: 'cd-05-12',
    block: '05',
    topic: 'Operator precedence encoding in grammar',
    skill: 'recognize',
    type: 'mcq',
    prompt: 'Grammar:<pre>E → E + T | T\nT → T * F | F\nF → ( E ) | id</pre>Which statement about the precedence of + and * is right?',
    options: [
      '+ has higher precedence because E is the start symbol',
      '* has higher precedence because T is deeper in the tree than E',
      'Both have equal precedence because both rules are left recursive',
      'Precedence cannot be decided from a grammar'
    ],
    answer: 1,
    why: 'One non-terminal per level: lower precedence is nearer the start symbol, higher precedence is deeper. Deeper = grouped first, so * binds tighter [Notebook §2.5].',
    wrong: {
      0: 'Being nearer the start symbol means being grouped last, which is lower precedence.',
      2: 'Left recursion gives associativity (both are left-associative). Precedence comes from the level (E vs T), which differs.',
      3: 'The layered grammar gives id + id * id only one tree, with * grouped first. That tree is how a grammar encodes precedence.'
    },
    source: 'Notebook §2.5'
  },
  {
    id: 'cd-05-13',
    block: '05',
    topic: 'Left associativity vs. right associativity rules',
    skill: 'explain',
    type: 'mcq',
    prompt: 'The power operator <code>^</code> is right-associative: <code>2^3^2</code> means <code>2^(3^2)</code>. Two questions: (1) by the Lecture 12 rules for operator-precedence relations (<code>&lt;·</code>, <code>=·</code>, <code>·&gt;</code>), which relation holds between one <code>^</code> and the next? (2) Which grammar rule gives right associativity? (In the rules, F is the power level and P is the level below it.)',
    options: [
      '<code>^ ·> ^</code>; left-recursive rule <code>F → F ^ P</code>',
      '<code>^ <· ^</code>; right-recursive rule <code>F → P ^ F</code>',
      '<code>^ =· ^</code>; either rule shape',
      '<code>^ ·> ^</code>; right-recursive rule <code>F → P ^ F</code>'
    ],
    answer: 1,
    why: 'Equal precedence and right-associative ⇒ θ1 <· θ2 and θ2 <· θ1 [Lecture 12 p. 8]. In a grammar, right recursion makes the tree lean right, so 2^3^2 = 2^(3^2) [Notebook §2.5].',
    wrong: {
      0: '<code>·></code> between equal operators is the left-associative rule, and a left-recursive rule makes ^ group to the left, which is wrong for power.',
      2: '<code>=·</code> is used for pairs like ( and ) that sit inside the same handle, not for associativity.',
      3: 'The grammar shape is right, but <code>^ ·> ^</code> would reduce the left ^ first, which is left associativity.'
    },
    source: 'Lecture 12 p. 8'
  },
  {
    id: 'cd-05-14',
    block: '05',
    topic: 'Dangling-else: ambiguity source, resolution strategies',
    skill: 'recognize',
    type: 'mcq',
    prompt: 'The if-then-else grammar (i = if, t = then, e = else, C = condition):<pre>S → i C t S E | a\nE → e S | ε\nC → b</pre>The LL(1) cell M[E, e] holds two rules, <code>E → eS</code> and <code>E → ε</code>. Which resolution do real tools use?',
    options: [
      'Always choose E → ε, so else binds to the outer if',
      'Always choose E → eS, the non-ε alternative, so else binds to the nearest if',
      'Report a syntax error whenever else appears',
      'Choose randomly; both give the same tree'
    ],
    answer: 1,
    why: 'Lecture 11 p. 3, strategy 1: when an ε-rule and a non-ε rule clash on the same token, pick the non-ε one. On else, take E → eS. Yacc does the same with its default shift over reduce.',
    wrong: {
      0: 'Choosing ε would leave else for an outer if. Tools choose the opposite; else goes with the nearest unmatched if.',
      2: 'Nested if-else is valid code. The conflict is resolved by preference, not by rejecting else.',
      3: 'The two choices build different trees with different meaning, which is why the grammar is ambiguous.'
    },
    source: 'Lecture 11 p. 3'
  },
  {
    id: 'cd-05-15',
    block: '05',
    topic: 'Predictive parser: driver loop, error recovery',
    skill: 'produce',
    type: 'mcq',
    prompt: 'Grammar:<pre>E  → T E′\nE′ → + T E′ | ε\nT  → F T′\nT′ → * F T′ | ε\nF  → ( E ) | id</pre>Its LL(1) table has M[T′, +] = <code>T′ → ε</code> and M[E′, +] = <code>E′ → + T E′</code>. While tracing <code>id+id</code>, the stack is <code>$E′T′</code> (top on the right) and the input is <code>+id$</code>. What is the next row?',
    options: [
      'Output T′ → ε; stack becomes $E′; input stays +id$',
      'Output T′ → ε; stack becomes $E′; input becomes id$',
      'match +; stack becomes $E′T′; input becomes id$',
      'Output E′ → +TE′; stack becomes $E′T+'
    ],
    answer: 0,
    why: 'Top is the non-terminal T′ and lookahead is +. M[T′, +] = T′ → ε: pop T′, push nothing. An expansion does not consume input [Lecture 10 p. 14].',
    wrong: {
      1: 'Only a match moves the input. Applying T′ → ε leaves + unread.',
      2: 'A match needs the same terminal on top. The top is T′, a non-terminal, so we look up the table instead.',
      3: 'E′ is not on top yet; T′ is. E′ → +TE′ is the row after T′ is popped.'
    },
    source: 'Lecture 10 p. 14'
  },
  {
    id: 'cd-05-16',
    block: '05',
    topic: 'Predictive parser: driver loop, error recovery',
    skill: 'recognize',
    type: 'mcq',
    prompt: 'Panic-mode recovery in an LL(1) parser. Grammar:<pre>S → A b S | e | ε\nA → a | c A d</pre>FOLLOW(A) = {b, d}. The stack is <code>$SbdA</code> (top on the right) and the input is <code>eadb$</code>. The cell M[A, e] is empty. What does the parser do?',
    options: [
      'Pop A and report "missing A, inserted"',
      'Skip e and a until b or d is found, then pop A',
      'Skip only e, then expand A → a',
      'Stop parsing and report one error'
    ],
    answer: 1,
    why: 'For an empty cell with non-terminal A on top, skip input until a token in FOLLOW(A) = {b, d} appears, then pop A. Here e and a are skipped, leaving d b $ [Lecture 11 pp. 5, 7].',
    wrong: {
      0: '"Missing, inserted" is the rule for a terminal on top that does not match. A is a non-terminal.',
      2: 'That is the variant that also adds FIRST(A) to the sync set. The instructor\'s rule uses FOLLOW(A) only, so a is skipped as well.',
      3: 'Panic mode recovers and continues so it can find more errors; this trace goes on to accept.'
    },
    source: 'Lecture 11 p. 7'
  }
);
