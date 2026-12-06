window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-10-01', block: '10', topic: 'Peephole window and pattern matching', skill: 'recognize',
    type: 'mcq',
    prompt: 'What does a peephole optimiser do?',
    options: [
      'Builds the interference graph for the whole program',
      'Slides a small window of a few consecutive instructions over the generated code and replaces known wasteful patterns',
      'Proves that the optimised program is the shortest possible',
      'Converts the AST into three-address code'
    ],
    answer: 1,
    why: 'Peephole optimisation looks at a few instructions at a time, matches patterns (redundant load, jump to jump, x + 0, ...) and rewrites them. It runs after code generation.',
    wrong: {
      0: 'Building the interference graph is register allocation, which works on whole live ranges, not a small window.',
      2: 'Finding the shortest equivalent code (superoptimisation) is undecidable or NP-hard in general. Peephole optimisation only fixes local patterns.',
      3: 'Converting the AST to TAC is intermediate code generation, an earlier phase.'
    },
    source: 'Notebook §5.11'
  },
  {
    id: 'cd-10-02', block: '10', topic: 'Redundant instruction elimination', skill: 'recognize',
    type: 'mcq',
    prompt: 'A peephole window holds these two instructions, with no label between them:<pre>ST a, R0      store R0 into a\nLD R0, a      load a into R0</pre>Which can be deleted?',
    options: ['The ST', 'The LD', 'Both', 'Neither'],
    answer: 1,
    why: 'After the store, R0 already holds a\'s value, so reloading it is redundant. The store must stay because memory needs the new a.',
    wrong: {
      0: 'The store writes a\'s new value to memory. Later code or other blocks may read a from memory.',
      2: 'Deleting the store would lose the update to a in memory.',
      3: 'The load is redundant: R0 already equals a.'
    },
    source: 'Notebook §5.11'
  },
  {
    id: 'cd-10-03', block: '10', topic: 'Redundant instruction elimination', skill: 'produce',
    type: 'input',
    prompt: 'Apply peephole optimisation:<pre>ST  a, R1\nLD  R1, a\nMUL R2, R1, 4\nJ   L2\nL2: ADD R3, R2, R1</pre>How many instructions remain? (number)',
    accept: ['3'],
    why: 'Delete LD R1, a (redundant after the store). MUL by 4 becomes SLL R2, R1, 2 (still one instruction). J L2 jumps to the next instruction, so delete it. Remaining: ST, SLL, ADD = 3.',
    source: 'new'
  },
  {
    id: 'cd-10-04', block: '10', topic: 'Strength reduction via peephole', skill: 'recognize',
    type: 'mcq',
    prompt: 'Replacing <code>MUL R1, R1, 8</code> with <code>SLL R1, R1, 3</code> is an example of:',
    options: ['Constant folding', 'Strength reduction', 'Dead-code elimination', 'Copy propagation'],
    answer: 1,
    why: 'A multiplication by 2³ is replaced by a cheaper shift left by 3. Same result, cheaper operation.',
    wrong: {
      0: 'Folding computes an all-constant expression at compile time. Here R1 is not a constant.',
      2: 'Nothing is removed. The instruction is swapped for a cheaper one.',
      3: 'Copy propagation replaces x by y after x = y. No copy is involved here.'
    },
    source: 'Lecture 26 p. 3; Notebook §5.11'
  },
  {
    id: 'cd-10-05', block: '10', topic: 'Dead code — unreachable code elimination', skill: 'recognize',
    type: 'mcq',
    prompt: 'In this code, why can <code>x = 1</code> be removed?<pre>    goto L2\n    x = 1\nL2: ...</pre>',
    options: [
      'x is never used later',
      'It follows an unconditional jump and has no label, so no path can reach it',
      'x = 1 is a constant expression',
      'goto L2 is redundant'
    ],
    answer: 1,
    why: 'Control always leaves at goto L2, and nothing can jump to the unlabelled x = 1. It is unreachable code.',
    wrong: {
      0: 'That reason would make it a useless assignment. Here the statement can never even run.',
      2: 'Being constant would allow folding, not removal.',
      3: 'The goto is needed to skip the dead line. Once x = 1 is deleted, the goto to the next line can also go, but that is a separate step.'
    },
    source: 'Notebook §5.11'
  },
  {
    id: 'cd-10-06', block: '10', topic: 'Dead code — useless assignment elimination', skill: 'explain',
    type: 'mcq',
    prompt: 'Which assignment can be removed as a <b>useless assignment</b>, where w is never read afterwards?',
    options: [
      '<code>w = f(x)</code>, where f prints to the screen',
      '<code>w = x * 100</code>',
      '<code>w = x * 100</code>, where w is read on the next line',
      '<code>L3: w = x</code>, the target of a jump, where w is read after L3'
    ],
    answer: 1,
    why: 'w is not live after the statement and x * 100 has no side effect, so deleting it cannot change the program\'s behaviour.',
    wrong: {
      0: 'The call has a side effect (printing). The call must stay even if w is unused.',
      2: 'If w is read on the next line, it is live, so the assignment is needed.',
      3: 'w is read later, so this assignment is useful. Being a jump target only means the line is reachable.'
    },
    source: 'Notebook §5.11'
  },
  {
    id: 'cd-10-07', block: '10', topic: 'Constant folding — compile-time expression evaluation', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which rewrite is constant folding?',
    options: ['<code>x = 3 * 4</code> → <code>x = 12</code>', '<code>a = 5; b = a * 2</code> → <code>b = 5 * 2</code>', '<code>x * 8</code> → <code>x &lt;&lt; 3</code>', '<code>x = y; z = x + 1</code> → <code>z = y + 1</code>'],
    answer: 0,
    why: 'Every operand is a constant, so the compiler computes 3 × 4 = 12 at compile time.',
    wrong: {
      1: 'Replacing the variable a by its known value 5 is constant propagation.',
      2: 'That is strength reduction: x is unknown, and only the operation changes.',
      3: 'Using y in place of x after x = y is copy propagation.'
    },
    source: 'Notebook §5.11'
  },
  {
    id: 'cd-10-08', block: '10', topic: 'Constant propagation — value substitution across statements', skill: 'explain',
    type: 'mcq',
    prompt: '<pre>a = 5\nif c goto L\na = 7\nL: b = a + 1</pre>Can constant propagation rewrite the last line as <code>b = 5 + 1</code>?',
    options: [
      'Yes, a = 5 is the first definition',
      'No: on the path where c is false, a = 7 reaches L, so a is not a single known constant at that use',
      'Yes, propagation ignores branches',
      'No, because b is dead'
    ],
    answer: 1,
    why: 'Propagation is safe only when every path to the use gives the same constant. Here a may be 5 or 7.',
    wrong: {
      0: 'Being first does not matter. a = 7 can overwrite it on the fall-through path.',
      2: 'Ignoring branches would change the program\'s meaning, and optimisers must be sound.',
      3: 'Nothing says b is dead, and liveness has no bearing on whether a is a constant.'
    },
    source: 'new'
  },
  {
    id: 'cd-10-09', block: '10', topic: 'Interaction between folding and propagation', skill: 'produce',
    type: 'input',
    prompt: 'Apply propagation, folding and dead-code elimination until nothing changes:<pre>a = 5\nb = a * 2\nc = b + 0\nd = c * 1\ne = d - a\nreturn e</pre>What number does the final single statement return?',
    accept: ['5', 'return5'],
    why: 'Propagate a and fold to get b = 10. Simplify to c = 10 and d = 10. Then e = 10 − 5 = 5. Every assignment is now dead, so only return 5 remains.',
    source: 'Notebook §5.11'
  },
  {
    id: 'cd-10-10', block: '10', topic: 'Phase ordering and pipeline integration', skill: 'explain',
    type: 'mcq',
    prompt: '<code>int debug = 0; if (debug) log("x");</code> Which pass order removes the call to log?',
    options: [
      'Dead-code elimination, then constant propagation',
      'Constant propagation, then dead-code elimination',
      'Either order removes it equally',
      'Neither, because whether code is reachable is undecidable'
    ],
    answer: 1,
    why: 'Propagation turns the test into if (0). Only then can DCE see that the call is unreachable. This is the instructor\'s phase-ordering example.',
    wrong: {
      0: 'If DCE runs first, debug is still a variable, so DCE removes nothing.',
      2: 'The order matters: one pass creates the opportunity for the other.',
      3: 'Here propagation proves the condition is 0. Undecidability applies to the general case, not to this simple one.'
    },
    source: 'Lecture 25 p. 6'
  },
  {
    id: 'cd-10-11', block: '10', topic: 'P class & NP class', skill: 'recognize',
    type: 'mcq',
    prompt: 'According to Lecture 24, what is NP?',
    options: [
      'Problems that cannot be solved in polynomial time',
      'Languages that have a polynomial-time verifier: a proposed answer (certificate) can be checked quickly',
      'Only the problems that are undecidable',
      'Problems solvable in time n² or less'
    ],
    answer: 1,
    why: 'NP = languages with polynomial-time verifiers, or equivalently languages decided by a nondeterministic polynomial-time TM. P ⊆ NP.',
    wrong: {
      0: 'NP means nondeterministic polynomial, not "not polynomial". Every problem in P is also in NP.',
      2: 'Undecidable problems (e.g. halting) are not in NP. They are NP-hard only.',
      3: 'That describes part of P, and P allows any polynomial nᵏ.'
    },
    source: 'Lecture 24 p. 1; Lecture 24 linked notes'
  },
  {
    id: 'cd-10-12', block: '10', topic: 'NP-hardness and optimization intractability', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which statement is correct (assuming P ≠ NP)?',
    options: [
      'NP-hard problems are always inside NP',
      'NP-complete = NP ∩ NP-hard; e.g. SAT and graph colouring',
      'The halting problem is NP-complete',
      'Optimal register allocation is in P'
    ],
    answer: 1,
    why: 'NP-complete problems are in NP and NP-hard. Lecture 24 lists SAT and graph colouring as examples.',
    wrong: {
      0: 'NP-hard extends beyond NP. Some NP-hard problems cannot even be checked quickly.',
      2: 'Halting is NP-hard but undecidable, so it is not in NP and cannot be NP-complete.',
      3: 'Optimal register allocation is equivalent to graph colouring, which is NP-hard (Lecture 25 p. 5).'
    },
    source: 'Lecture 24 pp. 1–2'
  },
  {
    id: 'cd-10-13', block: '10', topic: 'Heuristics as practical substitutes', skill: 'recognize',
    type: 'mcq',
    prompt: 'A heuristic in a compiler is:',
    options: [
      'An exact algorithm that always finds the optimal answer',
      'A fast rule of thumb that usually gives a good answer, with no guarantee of the best one',
      'A proof that an optimisation is safe',
      'A test that compares -O0 and -O2 output'
    ],
    answer: 1,
    why: 'Heuristics trade optimality for speed, e.g. Chaitin-style colouring for registers, or packing the biggest items first in a suitcase.',
    wrong: {
      0: 'For NP-hard tasks an exact optimal algorithm would be too slow. That is why heuristics are used.',
      2: 'Heuristics decide what to try. Safety still has to be proved before the change is applied.',
      3: 'Comparing -O0 and -O2 output is differential testing.'
    },
    source: 'Lecture 25 p. 5'
  },
  {
    id: 'cd-10-14', block: '10', topic: 'Fundamental limits of compiler optimization', skill: 'explain',
    type: 'mcq',
    prompt: 'Which set gives the three layers of limits from Lecture 25?',
    options: [
      'Lexing, parsing, code generation',
      'Undecidable (Rice), intractable (NP-hard), missing run-time information',
      'Too few registers, too little memory, slow disks',
      'Syntax errors, type errors, run-time errors'
    ],
    answer: 1,
    why: 'Exact answers about behaviour may not exist, may be too slow to compute, or may depend on input the compiler cannot see. So compilers are sound but incomplete.',
    wrong: {
      0: 'These are compiler phases, and lexing and parsing are decidable.',
      2: 'These are hardware constraints. They are not the theoretical limits on optimisation.',
      3: 'These are error categories, not limits of optimisation.'
    },
    source: 'Lecture 25 p. 6'
  },
  {
    id: 'cd-10-15', block: '10', topic: 'Compiler testing strategy — per-phase unit tests', skill: 'explain',
    type: 'mcq',
    prompt: 'Why can each compiler phase be unit-tested on its own?',
    options: [
      'Because each phase talks to the next through a well-defined data structure (tokens, AST, IR, flow graph), so it can be fed inputs and checked directly',
      'Because testing proves the phase has no bugs',
      'Because all phases are decidable',
      'Because phases share global variables'
    ],
    answer: 0,
    why: 'A clear interface for each phase lets you test and replace phases separately (e.g. give the lexer a string and check the token list).',
    wrong: {
      1: 'Testing can show that bugs exist, never that none remain.',
      2: 'Optimisation questions are undecidable in general, and decidability is not what makes unit testing possible.',
      3: 'Shared global state would make isolated testing harder, not easier.'
    },
    source: 'Lecture 25 pp. 6–7'
  },
  {
    id: 'cd-10-16', block: '10', topic: 'Regression testing and fuzzing basics', skill: 'recognize',
    type: 'mcq',
    prompt: 'A tool generates random but valid C programs, compiles each at different optimisation levels and compares the outputs. This is:',
    options: [
      'Regression testing with a fixed bug list',
      'Program-generating fuzzing (e.g. Csmith) combined with differential testing',
      'Front-end fuzzing with random bytes',
      'Test-case reduction (C-Reduce)'
    ],
    answer: 1,
    why: 'Csmith-style fuzzing makes valid programs. A mismatch between optimisation levels reveals an optimiser bug.',
    wrong: {
      0: 'Regression tests re-run known past bugs. They do not generate new random programs.',
      2: 'Front-end fuzzing feeds invalid bytes or shuffled tokens to check that the compiler reports an error and does not crash.',
      3: 'C-Reduce shrinks an already failing program. It does not generate new ones.'
    },
    source: 'Lecture 25 p. 7'
  }
);
