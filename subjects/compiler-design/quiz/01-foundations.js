window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-01-01', block: '01', topic: 'Compiler Phases and Architecture', skill: 'recognize',
    type: 'mcq',
    prompt: 'The program <code>int x; x = "hi";</code> has correct grammar but assigns a string to an int. Which phase rejects it?',
    options: ['Lexical analyzer', 'Syntax analyzer', 'Semantic analyzer', 'Code optimizer'],
    answer: 2,
    why: 'Type checking is the central job of the semantic analyzer. The statement parses fine, but its meaning is wrong: string → int is a type error.',
    wrong: {
      0: 'Every lexeme here (int, x, =, "hi", ;) is a valid token, so the lexer is happy.',
      1: 'The statement follows the grammar (id = expr ;), so the parser builds a tree without complaint.',
      3: 'The optimizer only runs on code that has already passed checking; it never rejects programs.'
    },
    source: 'Lecture 01 p. 20'
  },
  {
    id: 'cd-01-02', block: '01', topic: 'Compiler Phases and Architecture', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which list contains exactly the <b>synthesis (back end)</b> phases, in order?',
    options: [
      'Lexical analyzer → Syntax analyzer → Semantic analyzer',
      'Intermediate code generator → Code optimizer → Code generator',
      'Syntax analyzer → Intermediate code generator → Code generator',
      'Code optimizer → Intermediate code generator → Code generator'
    ],
    answer: 1,
    why: 'Synthesis produces the target from the intermediate representation: ICG, then the optimizer works on that IR, then the code generator emits target code.',
    wrong: {
      0: 'These three are the analysis (front end) phases: they understand the source.',
      2: 'Syntax analyzer is a front-end (analysis) phase, and this list skips the optimizer.',
      3: 'Wrong order: the optimizer improves the intermediate code, so ICG must come before it.'
    },
    source: 'Lecture 01 pp. 13–14'
  },
  {
    id: 'cd-01-03', block: '01', topic: 'Role of Lexical Analysis', skill: 'produce',
    type: 'input',
    prompt: 'How many tokens does the lexer produce for <code>newval = oldval + 12</code>? Type a number.',
    accept: ['5'],
    why: 'newval (identifier), = (assignment operator), oldval (identifier), + (add operator), 12 (number): five tokens. Spaces are discarded, not returned.',
    source: 'Lecture 01 p. 16'
  },
  {
    id: 'cd-01-04', block: '01', topic: 'Role of Lexical Analysis', skill: 'explain',
    type: 'mcq',
    prompt: 'Why does the lexer run before the parser?',
    options: [
      'So the parser receives a clean token stream and never has to deal with whitespace, comments or single characters',
      'Because the lexer checks that types match before parsing',
      'Because the lexer builds the parse tree that the parser then checks',
      'Because regular expressions can describe nested parentheses and the parser cannot'
    ],
    answer: 0,
    why: 'Her words: the lexer absorbs the noise so the parser can reason about structure efficiently. "The lexer\'s job is to stop the parser from ever having to look at a single character."',
    wrong: {
      1: 'Type checking is the semantic analyzer (phase 3), not the lexer.',
      2: 'The parse tree is built by the syntax analyzer; the lexer only produces tokens.',
      3: 'Reversed: regex cannot describe balanced parentheses (needs a stack); that is exactly why parsing is a separate phase.'
    },
    source: 'Lecture 01 p. 17'
  },
  {
    id: 'cd-01-05', block: '01', topic: 'Formal Language Hierarchy', skill: 'recognize',
    type: 'mcq',
    prompt: 'In the Chomsky hierarchy, which pairing is correct?',
    options: [
      'Type 3 regular — pushdown automata — syntax analysis',
      'Type 2 context-free — pushdown automata — syntax analysis',
      'Type 2 context-free — finite automata — lexical analysis',
      'Type 0 recursively enumerable — linear-bounded automata'
    ],
    answer: 1,
    why: 'Type 3 regular ↔ finite automata ↔ lexer; Type 2 context-free ↔ pushdown automata ↔ parser; Type 1 ↔ linear-bounded automata; Type 0 ↔ Turing machines.',
    wrong: {
      0: 'Regular (Type 3) languages are recognised by finite automata (DFA/NFA) and used in lexical analysis, not by PDAs.',
      2: 'Context-free needs a stack (PDA); finite automata only handle regular languages.',
      3: 'Linear-bounded automata go with Type 1 (context-sensitive); Type 0 goes with Turing machines.'
    },
    source: 'Lecture 03 p. 6'
  },
  {
    id: 'cd-01-06', block: '01', topic: 'Alphabet, Strings, and Languages', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which statement is TRUE?',
    options: ['ε can be a symbol of Σ', '∅ and {ε} are the same language', '{ε} contains exactly one string, of length 0', 's⁰ = s'],
    answer: 2,
    why: '{ε} is a set with one member, the empty string, and |ε| = 0.',
    wrong: {
      0: 'Her slide says "ε can never be a part of Σ". ε is the absence of symbols.',
      1: '∅ has zero strings; {ε} has one string. Different sizes, different languages.',
      3: 's⁰ = ε (zero copies of s), not s. s¹ = s.'
    },
    source: 'Lecture 02 p. 3'
  },
  {
    id: 'cd-01-07', block: '01', topic: 'Core Operators (Union, Concatenation, Kleene Star)', skill: 'produce',
    type: 'input',
    prompt: 'L₁ = {a, b} and L₂ = {1, 2}. Write L₁L₂ as a comma-separated set, e.g. <code>x1, x2</code>',
    accept: ['a1,a2,b1,b2'],
    set: true,
    why: 'Concatenation glues every string of L₁ in front of every string of L₂: 2 × 2 = 4 strings.',
    source: 'Lecture 02 p. 9 (adapted)'
  },
  {
    id: 'cd-01-08', block: '01', topic: 'Core Operators (Union, Concatenation, Kleene Star)', skill: 'recognize',
    type: 'mcq',
    prompt: 'Using the precedence rules, what does <code>ab*|c</code> mean?',
    options: ['<code>(ab)*|c</code>', '<code>a(b|c)*</code>', '<code>(a(b)*)|(c)</code>', '<code>(ab*|c)*</code>'],
    answer: 2,
    why: 'Star binds tightest, then concatenation, then union (lowest). So b* first, then a·b*, then | c.',
    wrong: {
      0: 'Star applies only to b (the symbol right before it), not to ab.',
      1: 'Union has the lowest precedence, so | c splits the whole expression; c is not inside the star.',
      3: 'There is no outer star in the expression; nothing repeats the whole thing.'
    },
    source: 'Lecture 02 p. 7'
  },
  {
    id: 'cd-01-09', block: '01', topic: 'Core Operators (Union, Concatenation, Kleene Star)', skill: 'explain',
    type: 'mcq',
    prompt: 'L = {a, b, c, d}. What is the only difference between L* and L⁺?',
    options: [
      'L⁺ contains ε and L* does not',
      'L* contains ε and L⁺ does not',
      'L* is infinite and L⁺ is finite',
      'L⁺ allows only one symbol per string'
    ],
    answer: 1,
    why: 'L* = L⁰ ∪ L¹ ∪ … includes L⁰ = {ε}; L⁺ starts at L¹. Since ε ∉ L, ε ∉ L⁺. She calls this "the most common slip in this course".',
    wrong: {
      0: 'Reversed: the star (zero or more) is the one that always contains ε.',
      2: 'Both are infinite here: L⁺ also contains strings of every length ≥ 1.',
      3: 'L⁺ is one OR MORE strings from L glued together, so lengths 1, 2, 3, … are all allowed.'
    },
    source: 'Lecture 02 pp. 8–9'
  },
  {
    id: 'cd-01-10', block: '01', topic: 'Extended Operators and Shorthand', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which expansion of the shorthand is correct?',
    options: ['r⁺ = r* | ε', 'r? = r | ε', 'r? = r r*', '[abc] = abc'],
    answer: 1,
    why: 'r? means "optional": r or nothing. Her slide: (r)? = (r) | ε and (r)⁺ = (r)(r)*.',
    wrong: {
      0: 'r⁺ means one or more, so it cannot contain ε (unless r does). r⁺ = r r*.',
      2: 'r r* is the expansion of r⁺ (one or more), not r? (zero or one).',
      3: '[abc] is a character class: a | b | c (one symbol), not the three-symbol string abc.'
    },
    source: 'Lecture 02 p. 6; Lecture 03 p. 15'
  },
  {
    id: 'cd-01-11', block: '01', topic: 'Extended Operators and Shorthand', skill: 'explain',
    type: 'mcq',
    prompt: 'Why is <code>balanced → ( balanced )</code> NOT a valid regular definition?',
    options: [
      'Parentheses are not allowed in Σ',
      'A name may only use names defined before it, so it can never refer to itself',
      'Regular definitions cannot use concatenation',
      'Every regular definition must end with a star'
    ],
    answer: 1,
    why: 'rᵢ is a regex over Σ ∪ {d₁, …, dᵢ₋₁}: only earlier names. Self-reference is recursion, and "the moment you need recursion, you have left the regular languages".',
    wrong: {
      0: 'Parentheses can be symbols of Σ (her phone example puts ( and ) in Σ).',
      2: 'Concatenation is a core operator; definitions use it all the time (letter ( letter | digit )*).',
      3: 'No such rule: digit → 0 | 1 | … | 9 has no star.'
    },
    source: 'Lecture 03 p. 16'
  },
  {
    id: 'cd-01-12', block: '01', topic: 'Keywords, Identifiers, Literals, Operators', skill: 'recognize',
    type: 'mcq',
    prompt: 'In the source text <code>newval = 12</code>, which description of <code>newval</code> is correct?',
    options: [
      'Token = newval, lexeme = id',
      'Lexeme = newval, token = id, attribute = pointer to its symbol-table entry',
      'Pattern = newval, token = letter (letter | digit)*',
      'Lexeme = id, attribute = 12'
    ],
    answer: 1,
    why: 'The lexeme is the actual matched text (newval); the token is the class name the parser receives (id); the attribute is the extra data (symbol-table pointer).',
    wrong: {
      0: 'Swapped: newval is the text (lexeme); id is the class (token).',
      2: 'letter (letter | digit)* is the pattern (the rule), not the token; newval is not a pattern.',
      3: '12 is the attribute of the num token, not of newval; and id is a token, not a lexeme.'
    },
    source: 'Lecture 03 p. 19'
  },
  {
    id: 'cd-01-13', block: '01', topic: 'Keywords, Identifiers, Literals, Operators', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which lexeme is REJECTED by <code>num → digit⁺ ( . digit⁺ )? ( E ( + | - )? digit⁺ )?</code>?',
    options: ['<code>0.001</code>', '<code>6E4</code>', '<code>1.5E-3</code>', '<code>12.</code>'],
    answer: 3,
    why: 'The fraction part ( . digit⁺ ) is optional, but if the point is present at least one digit must follow it. 12. has nothing after the point.',
    wrong: {
      0: '0 is digit⁺, then . and 001 is digit⁺: valid ("leading zero is fine").',
      1: '6 is digit⁺, then E with no sign (the sign is optional) and 4 is digit⁺: valid.',
      2: 'All three parts present: 1, .5, E-3. Valid.'
    },
    source: 'Lecture 03 p. 21'
  },
  {
    id: 'cd-01-14', block: '01', topic: 'Keywords, Identifiers, Literals, Operators', skill: 'explain',
    type: 'mcq',
    prompt: '<code>if</code> matches both the keyword rule and <code>id → letter ( letter | digit )*</code>. How does the lexer decide?',
    options: [
      'Longest match: if is longer as an identifier',
      'Rule order: keywords are reserved and listed first, so it reports the keyword',
      'It returns both tokens and lets the parser choose',
      'It reports a lexical error because the patterns overlap'
    ],
    answer: 1,
    why: 'Both patterns match the same 2 characters, so length cannot decide. Her slide: "Resolved by rule order: keyword rules are listed first". Overlap is a priority question, not a bug.',
    wrong: {
      0: 'Both matches are the same length (2 characters), so longest match gives a tie.',
      2: 'The lexer returns exactly one token per lexeme.',
      3: 'Her slide: "Two patterns that overlap are not a bug in the specification — they are a priority question for the lexer."'
    },
    source: 'Lecture 03 p. 20'
  },
  {
    id: 'cd-01-15', block: '01', topic: 'Regular Language Properties and Equivalences', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which of these is NOT a valid law / property for regular expressions and regular languages?',
    options: [
      'r(s | t) = rs | rt',
      'rs = sr',
      'The intersection of two regular languages is regular',
      'r** = r*'
    ],
    answer: 1,
    why: 'Concatenation is not commutative: ab and ba are different languages. Her slide calls this "the one that is not a law".',
    wrong: {
      0: 'Valid: concatenation distributes over union.',
      2: 'Valid: regular languages are closed under intersection, even though regex has no ∩ operator.',
      3: 'Valid: star is idempotent; starring twice adds nothing.'
    },
    source: 'Lecture 03 pp. 25–26'
  },
  {
    id: 'cd-01-16', block: '01', topic: 'Worked Token Pattern Examples', skill: 'produce',
    type: 'input',
    prompt: 'Over Σ = {a, b}, write a regular expression for all strings that <b>end with a</b>. Use <code>|</code> for union and <code>*</code> for star.',
    accept: ['(a|b)*a', '(b|a)*a', '(a+b)*a', '(b+a)*a', '[ab]*a', '(b*a)+', '(b*a)(b*a)*'],
    why: '(a|b)* is "anything, including nothing", then the required final a. It accepts a, ba, aba and rejects ε, ab, bb.',
    source: 'Lecture 02 p. 10'
  }
);
