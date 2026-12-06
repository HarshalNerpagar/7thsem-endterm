// Subject manifest read by the study hub (index.html).
// To add another subject, copy this file's shape into subjects/<id>/subject.js
// and list the id in subjects/registry.js. See subjects/AUTHORING.md.
window.registerSubject({
  id: 'compiler-design',
  title: 'Compiler Design',
  long: 'Theory of Automata & Compiler Design',
  mark: '>_',
  goal: 'Pass with a cushion above 40%, then push toward 60–70%.',
  // Teacher's advice, kept on the dashboard as the guiding rule.
  motto: 'Her presentation notes, her questions and the way she solved them. Not YouTube.',
  quizPrefix: 'cd',
  pastPapers: 'past-papers',
  // Legacy lessons (built before the hub) keep their own progress under this key.
  legacyProgressKey: 'compiler-design:progress:v1',
  // Best order for marks when starting from zero: each block only needs blocks before it.
  recommendedOrder: [
    { block: '01', film: '13 min', why: 'The words every later lesson uses: phases, tokens, strings, regex. Regex reappears inside the Lex and DFA questions.', needs: [] },
    { block: '04', film: '14 min', why: 'Contest 1 Q1 ambiguity proof (5 marks) and Q3 CFG → PDA (4 marks). Grammars are the base for both parsing blocks.', needs: ['01'] },
    { block: '05', film: '14 min', why: 'FIRST and FOLLOW, which the SLR table in block 06 needs. A full LL(1) question is also likely.', needs: ['04'] },
    { block: '06', film: '16 min', why: 'The biggest earner: 10 of 15 marks in both written mid-sems (fill an SLR or CLR table and justify).', needs: ['04', '05'] },
    { block: '03', film: '15 min', why: 'Q2 of both mid-sems (5 marks each): Lex blanks, actions and printed output. Builds on the Yacc part of block 06.', needs: ['01'] },
    { block: '02', film: '16 min', why: 'Contest 1 Q2 (6 marks): ε-NFA → DFA, the language and its regex.', needs: ['01'] },
    { block: '07', film: '13 min', why: 'Contest 2 MCQs and numericals: types, SDDs, TAC, temporaries, DAG nodes, array addresses.', needs: ['04'] },
    { block: '09', film: '14 min', why: 'Contest 2 MCQs and numericals: stack frames, parameter passing, dangling references.', needs: ['07'] },
    { block: '10', film: '13 min', why: 'Optimization MCQs: folding, propagation, dead code, peephole, P vs NP.', needs: ['07'] },
    { block: '08', film: '14 min', why: 'Turing machines and decidability MCQs. Mostly standalone; DFA and grammar ideas help.', needs: ['02', '04'] },
  ],
  blocks: [
    {
      id: '01', slug: '01-foundations', title: 'Compiler and regex foundations', priority: 'core',
      evidence: 'Underpins every other question. Regex appears inside the 6-mark Contest 1 NFA question.',
      lessons: [
        { title: 'Compiler and regex foundations · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=b01', legacy: 'b01' },
        { title: 'Older foundations walkthrough', label: 'Old walkthrough', href: 'lessons/00-foundations/start-here.html' },
        { title: 'Writing patterns · film, walkthrough, practice', label: 'Old regex film', href: 'lessons/00-foundations/topic.html', legacy: 'regex' },
      ],
      topics: [
        'Compiler Phases and Architecture', 'Role of Lexical Analysis', 'Formal Language Hierarchy',
        'Alphabet, Strings, and Languages', 'Core Operators (Union, Concatenation, Kleene Star)',
        'Extended Operators and Shorthand', 'Keywords, Identifiers, Literals, Operators',
        'Regular Language Properties and Equivalences', 'Worked Token Pattern Examples',
      ],
    },
    {
      id: '02', slug: '02-automata', title: 'DFA and NFA', priority: 'high',
      evidence: 'Contest 1 Q2: NFA → DFA, language and regex (6 marks).',
      lessons: [
        { title: 'DFA and NFA · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=b02', legacy: 'b02' },
        { title: 'Older DFA and NFA lesson', label: 'Old lesson', href: 'lessons/01-automata/topic.html', legacy: 'automata' },
      ],
      topics: [
        'States, Transitions, and Acceptance Conditions', 'DFA Tracing for Token Recognition',
        'NFA Definition and Epsilon Transitions', 'NFA Tracing and Acceptance',
        'DFA, NFA, and regex equivalence',
        'Thompson construction (base cases, union fragment, concatenation fragment, Kleene star fragment)',
        'Subset Construction (NFA → DFA)', 'DFA minimization', 'Manual scanner state machine layout',
      ],
    },
    {
      id: '03', slug: '03-lexer', title: 'Lexical analysis and Lex/Flex', priority: 'high',
      evidence: 'Q2 of both written mid-sems (5 marks each): Lex blanks, actions and printed output.',
      lessons: [
        { title: 'Lexical analysis and Lex/Flex · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=b03', legacy: 'b03' },
        { title: 'Older Lex/Flex lesson', label: 'Old lesson', href: 'lessons/course-topic.html?topic=lexer', legacy: 'lexer' },
      ],
      topics: [
        'Longest-match rule', 'Priority ordering among token rules', 'Lexical error types & recovery strategies',
        'Single-symbol & multi-symbol lookahead', 'Whitespace, Line comment, Block comment handling',
        'Token buffer structure, Token classification logic, Token stream output format',
        'Lex/Flex file structure', 'Action code and token return values', 'Lex/Flex compilation workflow',
        'Manual scanner vs. generated lexer trade-offs', 'Toy language lexer specification',
        'Lexer testing and validation',
      ],
    },
    {
      id: '04', slug: '04-cfg-pda', title: 'CFG, ambiguity and PDA', priority: 'high',
      evidence: 'Contest 1 Q1 ambiguity proof (5 marks) and Q3 CFG → PDA (4 marks).',
      lessons: [
        { title: 'CFG, ambiguity and PDA · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=b04', legacy: 'b04' },
        { title: 'Older CFG and PDA lesson', label: 'Old lesson', href: 'lessons/course-topic.html?topic=cfg', legacy: 'cfg' },
      ],
      topics: [
        'CFG definition — non-terminals, terminals, productions', 'Start symbol and language of a grammar',
        'Leftmost & Rightmost Derivation', 'Parse tree construction', 'Ambiguity — multiple parse trees',
        'Ambiguity sources in grammar design', 'Chomsky Normal Form', 'Toy language grammar sketch',
        'PDA model — states, stack alphabet, transitions', 'PDA acceptance by final state & empty stack',
        'CFG–PDA equivalence',
        'Grammar for assignment statements, arithmetic expressions, Boolean expressions, control-flow statements',
        'Toy language grammar — full consolidation',
      ],
    },
    {
      id: '05', slug: '05-predictive', title: 'Predictive parsing (LL(1))', priority: 'high',
      evidence: 'FIRST/FOLLOW feed both mid-sem table questions; LL(1) is a classic long answer.',
      lessons: [
        { title: 'Predictive parsing (LL(1)) · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=b05', legacy: 'b05' },
        { title: 'Older predictive parsing lesson', label: 'Old lesson', href: 'lessons/course-topic.html?topic=predictive', legacy: 'predictive' },
        { title: 'Grammar lab: check FIRST/FOLLOW, LL(1) tables and traces', label: 'Grammar lab', href: 'grammar-lab.html?tab=ll1' },
      ],
      topics: [
        'Recursive descent — non-terminal to procedure mapping', 'Token consumption and backtracking',
        'Direct left recursion & Indirect left recursion', 'Left recursion elimination algorithm',
        'Left factoring', 'FIRST set & FOLLOW set', 'ε-production impact on FIRST and FOLLOW',
        'LL(1) grammar conditions', 'Parsing table construction from FIRST and FOLLOW',
        'Table conflict detection', 'Operator precedence encoding in grammar',
        'Left associativity vs. right associativity rules',
        'Dangling-else: ambiguity source, resolution strategies', 'Predictive parser: driver loop, error recovery',
      ],
    },
    {
      id: '06', slug: '06-bottom-up', title: 'Bottom-up parsing (SLR, CLR, LALR)', priority: 'top',
      evidence: '10 of 15 marks in BOTH written mid-sems: fill a CLR (Set A) or SLR (Re-Mid B) table.',
      lessons: [
        { title: 'Bottom-up parsing · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=bottomup', legacy: 'bottomup' },
        { title: 'Grammar lab: step through item sets, SLR/CLR/LALR tables and parse traces', label: 'Grammar lab', href: 'grammar-lab.html?tab=lr0' },
      ],
      topics: [
        'Shift, Reduce, Accept & Error Actions', 'Parse stack and input buffer', 'LR(0) items — dotted productions',
        'Closure operation', 'GOTO function', 'Canonical LR(0) automaton — state construction',
        'SLR(1) ACTION & SLR(1) GOTO table population', 'SLR(1) parse trace',
        'LR(1) items: lookahead computation', 'CLR(1) table construction', 'LALR(1): state merging by core',
        'Shift-reduce conflict: cause, detection & resolution', 'Reduce-reduce conflict: cause, detection & resolution',
        'Precedence declarations in Yacc/Bison', 'Yacc/Bison grammar file structure', 'PLY parser specification',
        'Parser generator integration workflow',
      ],
    },
    {
      id: '07', slug: '07-ast-types-tac', title: 'AST, types and intermediate code', priority: 'high',
      evidence: 'Contest 2 (both sets): types, SDDs, TAC, temporaries, DAG node counts and array addresses as short questions.',
      lessons: [
        { title: 'AST, types and TAC · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=tac', legacy: 'tac' },
      ],
      topics: [
        'Parse tree vs. AST: structural differences', 'Concrete syntax noise: delimiters and chain productions',
        'Static vs. dynamic type systems', 'Type expressions and type constructors',
        'Type equivalence: structural vs. nominal', 'Type widening and coercion rules',
        'Typing rules for arithmetic expressions, Boolean expressions, assignments', 'TAC instruction format',
        'TAC operand types: names, constants, temporaries', 'Arithmetic and copy, Relational and logical TAC instructions',
        'Temporary generation and naming', 'TAC generation for expressions', 'Basic block leader identification rules',
        'Basic block construction from TAC', 'IR for if-then, if-then-else, while loop, for loop, do-while loop',
        'Break and continue target labels',
      ],
    },
    {
      id: '08', slug: '08-turing-decidability', title: 'Turing machines and decidability', priority: 'high',
      evidence: 'Contest 2 (both sets): TM and computability short questions. Taught late, so likely on the end-sem.',
      lessons: [
        { title: 'Turing machines and decidability · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=turing', legacy: 'turing' },
      ],
      topics: [
        'TM components: tape, head, state register', 'Transition function: read, write, move', 'TM configurations',
        'Computation steps: halting vs. looping', 'Acceptance and rejection conditions',
        'TM variants: multi-tape, nondeterministic TM', 'Church–Turing thesis', 'Recognizable vs. decidable languages',
        'Complement and decidability', 'Halting problem: problem statement', 'Reduction: definition and mechanism',
        'Reduction-based undecidability proofs', "Rice's theorem: statement", 'Undecidability and static analysis limits',
        'Undecidability and optimization limits',
      ],
    },
    {
      id: '09', slug: '09-runtime-codegen', title: 'Runtime and code generation', priority: 'core',
      evidence: 'Contest 2: stack frames, parameter passing and dangling references (MCQs and numericals). Code generation was taught after Contest 2.',
      lessons: [
        { title: 'Runtime and code generation · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=runtime', legacy: 'runtime' },
      ],
      topics: [
        'Memory layout — text, data, heap, stack segments', 'Stack frame structure — return address, saved registers, locals',
        'Heap organization and dynamic allocation', 'Static memory and global variable placement',
        'Instruction format — opcode and operand fields', 'Addressing modes — immediate, register, memory',
        'Calling convention — argument passing', 'Calling convention — caller-saved vs. callee-saved registers',
        'IR-to-assembly mapping — arithmetic ops', 'IR-to-assembly mapping — branch and jump', 'Live range analysis',
        'Interference graph construction', 'Graph coloring — k-colorability and register assignment',
        'Spill candidate selection', 'Bytecode virtual machine model', 'Bytecode instruction set design',
        'IR-to-bytecode mapping',
      ],
    },
    {
      id: '10', slug: '10-optimization', title: 'Optimization, complexity and testing', priority: 'core',
      evidence: 'No past question yet. Short definitions plus one before/after optimization are the likely format.',
      lessons: [
        { title: 'Optimization, complexity and testing · film, walkthrough, practice', label: 'Film + lesson', href: 'lessons/course-topic.html?topic=optimization', legacy: 'optimization' },
      ],
      topics: [
        'Peephole window and pattern matching', 'Redundant instruction elimination', 'Strength reduction via peephole',
        'Dead code — unreachable code elimination', 'Dead code — useless assignment elimination',
        'Constant folding — compile-time expression evaluation', 'Constant propagation — value substitution across statements',
        'Interaction between folding and propagation', 'P class & NP class', 'NP-hardness and optimization intractability',
        'Heuristics as practical substitutes', 'Fundamental limits of compiler optimization',
        'Phase ordering and pipeline integration', 'Compiler testing strategy — per-phase unit tests',
        'Regression testing and fuzzing basics',
      ],
    },
  ],
});
