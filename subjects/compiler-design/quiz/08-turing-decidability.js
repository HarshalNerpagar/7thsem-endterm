window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-08-01', block: '08', topic: 'TM components: tape, head, state register', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which component stores symbols in a Turing machine?',
    options: ['Tape', 'State register', 'Transition table only', 'Input grammar'],
    answer: 0,
    why: 'The tape is the endless row of cells, one symbol per cell. It holds the input, the scratch work and the answer.',
    wrong: { 1: 'The state register remembers only which state (step of the plan) the machine is in, not tape symbols.', 2: 'The transition table is the rule book δ; it says what to do, it does not hold the data being worked on.', 3: 'A TM has no input grammar; grammars belong to CFG/parsing topics.' },
    source: 'Contest 2 Set A Section A Q2; Lecture 20 slide 3'
  },
  {
    id: 'cd-08-02', block: '08', topic: 'Transition function: read, write, move', skill: 'produce',
    type: 'mcq',
    prompt: 'Swap machine (Lecture 20 Example 2). ▷ marks the left end of the tape, ⊔ is a blank, h is the halt state. In one step the machine either writes a symbol or moves the head (→ means move right).<pre>δ(q0, a) = (q1, b)      write b\nδ(q0, b) = (q1, a)      write a\nδ(q1, a) = δ(q1, b) = δ(q1, ⊔) = (q0, →)\nδ(q0, ⊔) = (h, ⊔)       halt</pre>The machine is in configuration <code>(q0, ▷b[b]a)</code>; the brackets mark the cell under the head. What is the next configuration?',
    options: ['<code>(q1, ▷b[a]a)</code>', '<code>(q1, ▷ba[a])</code>', '<code>(q0, ▷bb[a])</code>', '<code>(q1, ▷b[b]a)</code>'],
    answer: 0,
    why: 'Read b in q0, so apply δ(q0,b) = (q1,a): write a in the scanned cell, head stays, state becomes q1.',
    wrong: { 1: 'This writes a AND moves right in one step. In this notation one step either writes or moves, never both.', 2: 'Moving right with no write would be a q1 rule; in q0 on b the rule writes a.', 3: 'The state changes to q1 but the scanned b must be overwritten with a; here the tape is unchanged.' },
    source: 'Lecture 20 slides 8–10'
  },
  {
    id: 'cd-08-03', block: '08', topic: 'TM configurations', skill: 'recognize',
    type: 'mcq',
    prompt: 'What constitutes a single "configuration" of a Turing Machine during computation?',
    options: ['The set of all possible states and the tape alphabet', "The compiled source code of the Turing Machine's transition function", 'The current state, the current tape contents, and the current head position', 'The memory addresses of the accept and reject states'],
    answer: 2,
    why: 'A configuration is a snapshot: state + whole tape + head position. That is exactly what you need to pause and resume the run.',
    wrong: { 0: 'K and Σ are fixed parts of the machine definition, not a snapshot of one moment of a run.', 1: 'δ is the fixed rule book; it does not change during the run, so it cannot describe the current moment.', 3: 'Accept/reject states are part of the definition; a configuration must say which state we are in NOW and where the head is.' },
    source: 'Contest 2 Set B Section A Q6; Lecture 20 slide 7'
  },
  {
    id: 'cd-08-04', block: '08', topic: 'TM configurations', skill: 'produce',
    type: 'input',
    prompt: 'Erase-a machine (Lecture 20 Example 1). ▷ marks the left end of the tape, ⊔ is a blank, h is the halt state, → means move right.<pre>δ(q0, ▷) = (q0, →)      step off the left end\nδ(q0, a) = (q1, ⊔)      erase the a\nδ(q1, ⊔) = (q0, →)      move to the next cell\nδ(q0, ⊔) = (h, ⊔)       halt</pre>It starts in <code>(q0, [▷]aa)</code>; the brackets mark the cell under the head. How many steps (each ⊢ is one step) until the machine reaches h? Type a number.',
    accept: ['6'],
    why: '(q0,[▷]aa) ⊢ (q0,▷[a]a) ⊢ (q1,▷[⊔]a) ⊢ (q0,▷⊔[a]) ⊢ (q1,▷⊔[⊔]) ⊢ (q0,▷⊔⊔[⊔]) ⊢ (h,▷⊔⊔[⊔]) — 6 steps: 1 to leave ▷, 2 per a, 1 to halt.',
    source: 'Lecture 20 slides 5–6 (shorter input)'
  },
  {
    id: 'cd-08-05', block: '08', topic: 'Computation steps: halting vs. looping', skill: 'explain',
    type: 'mcq',
    prompt: 'Lecture 20 Example 3. ▷ marks the left end of the tape, ⊔ is a blank, h is the halt state, ← and → move the head.<pre>δ(q0, a) = (q0, ←)\nδ(q0, ▷) = (q0, →)\nδ(q0, ⊔) = (h, ⊔)</pre>The tape is <code>▷aaaa</code> and the head starts on the first a. What happens, and why?',
    options: ['Halts after 4 steps because it reads all four a\'s', 'Loops forever: on a it moves left to ▷, on ▷ it moves right back to the same a', 'Rejects, because there is no rule for a', 'Halts immediately because ▷ is a halting symbol'],
    answer: 1,
    why: 'The head bounces between ▷ and the first a and never reaches a blank, so it never enters h: the run loops forever.',
    wrong: { 0: 'The head never gets past the first a: δ(q0,a) moves it LEFT, not right.', 2: 'There is a rule for a, (q0,←); the machine never stops at all, which is different from rejecting.', 3: '▷ is only the left-end marker; δ(q0,▷) = (q0,→) moves the head back right, it does not halt.' },
    source: 'Lecture 20 slide 12'
  },
  {
    id: 'cd-08-06', block: '08', topic: 'Acceptance and rejection conditions', skill: 'recognize',
    type: 'mcq',
    prompt: 'M runs on input w and never halts. Which statement is correct?',
    options: ['M rejects w', 'w ∉ L(M), but M did not reject w either — it loops', 'w ∈ L(M) because M never said no', 'This cannot happen for a TM'],
    answer: 1,
    why: 'L(M) is the set of strings M accepts. Rejected and looped strings are both outside L(M), but looping means no answer at all.',
    wrong: { 0: 'Rejecting means halting in a non-accepting state. A looping run never halts.', 2: 'Only strings that reach the accept state are in L(M).', 3: 'Example 3 of Lecture 20 loops forever on ▷aaaa; looping is one of the three outcomes.' },
    source: 'Lecture 23 p. 1'
  },
  {
    id: 'cd-08-07', block: '08', topic: 'TM variants: multi-tape, nondeterministic TM', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which is true about multi-tape and nondeterministic Turing machines?',
    options: ['They can decide the halting problem', 'They recognize exactly the same languages as a standard single-tape TM; only speed changes', 'A multi-tape TM is more powerful, an NTM is not', 'An NTM is weaker because it may choose a wrong branch'],
    answer: 1,
    why: 'A t(n)-time multi-tape TM has an O(t²(n)) single-tape equivalent; a t(n)-time NTM has a 2^O(t(n)) deterministic equivalent. Same computability.',
    wrong: { 0: 'No TM variant decides HALT; if one did, the standard TM simulating it would too.', 2: 'Multi-tape is simulated by a single tape with O(t²) slowdown, so it adds no power.', 3: 'An NTM accepts if SOME branch accepts, and a deterministic TM can try all branches, so it is not weaker.' },
    source: 'Lecture 24 linked notes (related: Contest 2 Set A Section C, row D)'
  },
  {
    id: 'cd-08-08', block: '08', topic: 'Church–Turing thesis', skill: 'recognize',
    type: 'mcq',
    prompt: 'The Church–Turing thesis says:',
    options: ['Every TM halts on every input', 'Anything that can be computed by an algorithm can be computed by a Turing machine', 'Every language is decidable by some TM', 'Multi-tape TMs are faster than single-tape TMs'],
    answer: 1,
    why: 'It identifies "effective computation / algorithm" with "TM computation". It is a thesis, not a proved theorem.',
    wrong: { 0: 'Example 3 of Lecture 20 loops forever; TMs need not halt.', 2: 'Ld and HALT are not decidable; the thesis is about what can be computed, not that everything can.', 3: 'That is a speed fact about variants (O(t²)), not the Church–Turing thesis.' },
    source: 'Lecture 20 slide 13 (related: Contest 2 Set A Section C, row B)'
  },
  {
    id: 'cd-08-09', block: '08', topic: 'Recognizable vs. decidable languages', skill: 'recognize',
    type: 'mcq',
    prompt: 'A language is recognizable if a Turing machine:',
    options: ['Halts on every input', 'Accepts members but may loop on non-members', 'Rejects every non-member immediately', 'Uses multiple tapes'],
    answer: 1,
    why: 'A recognizer must accept every w in L; for w not in L it may reject or loop forever (recursively enumerable).',
    wrong: { 0: 'Halting on every input is the definition of a DECIDER (decidable / recursive).', 2: 'A recognizer is not required to reject non-members at all, let alone immediately.', 3: 'Number of tapes does not change what is recognizable.' },
    source: 'Contest 2 Set B Section A Q5; Lecture 20 slide 14'
  },
  {
    id: 'cd-08-10', block: '08', topic: 'Complement and decidability', skill: 'recognize',
    type: 'mcq',
    prompt: 'If a language L is Turing-recognizable and its exact complement is also Turing-recognizable, what can definitively be concluded?',
    options: ['L is Turing-decidable', 'L must be a finite regular language', 'L is undecidable', 'The languages violate Kleene\'s theorem'],
    answer: 0,
    why: 'Run the recognizer for L and the one for its complement side by side, one step each. One must accept, so the combined machine always halts: a decider.',
    wrong: { 1: 'Decidable languages can be infinite and non-regular, e.g. {0ᵏ1ᵏ | k ≥ 0}.', 2: 'The side-by-side machine is a decider, so L is decidable, not undecidable.', 3: 'Kleene\'s theorem is about regular expressions and finite automata; it is unrelated.' },
    source: 'Contest 2 Set B Section A Q10; Lecture 20 slide 16'
  },
  {
    id: 'cd-08-11', block: '08', topic: 'Halting problem: problem statement', skill: 'recognize',
    type: 'mcq',
    prompt: 'The Halting Problem asks whether:',
    options: ['A program eventually halts on a given input', 'A DFA can be minimized', 'A grammar is ambiguous', 'A stack becomes empty'],
    answer: 0,
    why: 'HALT = {(M, w) : M halts on w}. It is RE but not recursive (undecidable).',
    wrong: { 1: 'DFA minimization is a decidable procedure from the automata block.', 2: 'Ambiguity of grammars is a different question (about parse trees), not about a program terminating.', 3: 'Empty stack refers to PDA acceptance, not to whether a program terminates.' },
    source: 'Contest 2 Set B Section A Q2; Lecture 23 p. 1'
  },
  {
    id: 'cd-08-12', block: '08', topic: 'Reduction: definition and mechanism', skill: 'explain',
    type: 'mcq',
    prompt: 'You want to prove a NEW problem P₂ is undecidable, using the known undecidable problem HALT. Which reduction must you show?',
    options: ['P₂ ≤ HALT: convert P₂ instances into HALT instances', 'HALT ≤ P₂: convert every HALT instance into a P₂ instance with the same yes/no answer', 'Either direction works', 'Show that HALT and P₂ have the same number of states'],
    answer: 1,
    why: 'Known-hard ≤ new. If P₂ had a decider, "convert then call it" would decide HALT — impossible. So P₂ is undecidable.',
    wrong: { 0: 'P₂ ≤ HALT only says P₂ is no harder than HALT; an easy problem can also reduce to HALT. It proves nothing.', 2: 'The instructor stresses that the reverse direction proves nothing.', 3: 'Reductions convert instances with the same answer; counting states is irrelevant.' },
    source: 'Lecture 25 p. 1'
  },
  {
    id: 'cd-08-13', block: '08', topic: 'Reduction-based undecidability proofs', skill: 'produce',
    type: 'mcq',
    prompt: 'To reduce Lu = {(M, w) : M accepts w} to HALT, we build M′ from M. What must M′ do on input x so that "M accepts w ⇔ M′ halts on w"?',
    options: ['Run M on x; accept if M accepts; if M rejects, loop forever', 'Run M on x; accept if M accepts; reject if M rejects', 'Always halt immediately', 'Loop forever on every input'],
    answer: 0,
    why: 'Turning "reject" into "loop" makes halting happen exactly when M accepts. M looping already gives M′ looping.',
    wrong: { 1: 'Then M′ also halts when M rejects w, so "M′ halts" no longer means "M accepts".', 2: 'Then every (M′, w) is a yes-instance of HALT, regardless of what M does.', 3: 'Then every instance becomes a no-instance; the answer no longer depends on M.' },
    source: 'new (method from Lecture 23 p. 3 and Lecture 25 p. 1)'
  },
  {
    id: 'cd-08-14', block: '08', topic: 'Rice\'s theorem: statement', skill: 'recognize',
    type: 'mcq',
    prompt: 'For which question does Rice\'s theorem show it is undecidable?',
    options: ['Does M have exactly 5 states?', 'Does M have a rule that moves left?', 'Does M accept the string 101?', 'Is L(M) recursively enumerable?'],
    answer: 2,
    why: '"Accepts 101" is about the language L(M) (semantic) and is true for some TMs and false for others (nontrivial), so Rice applies.',
    wrong: { 0: 'Number of states is syntactic (how M is written); just count them — decidable.', 1: 'Reading the rules is syntactic and decidable; Rice covers only semantic properties.', 3: 'Every L(M) is RE, so the property is trivial (true for all); Rice needs nontrivial properties.' },
    source: 'Lecture 25 p. 2–3'
  },
  {
    id: 'cd-08-15', block: '08', topic: 'Undecidability and static analysis limits', skill: 'explain',
    type: 'mcq',
    prompt: 'A sound (conservative) static analyser checks for possible null-pointer errors. Because the exact question is undecidable, what behaviour should you expect?',
    options: ['It reports every real error and never gives a false alarm', 'It may give false alarms on code that is fine, but never misses a real error', 'It may miss real errors but never gives false alarms', 'It refuses to compile any program with pointers'],
    answer: 1,
    why: 'Sound analysis never gives a wrong "safe" answer: when unsure it says "maybe a problem". Cost: false alarms, no missed errors.',
    wrong: { 0: 'Perfect answers for all programs would decide a nontrivial semantic property, which Rice forbids.', 2: 'That is the opposite (unsound) choice the lecture warns misses real bugs.', 3: 'Analysers approximate with a three-way answer (safe / buggy / don\'t know); they do not reject all pointer code.' },
    source: 'Lecture 25 p. 3–4'
  },
  {
    id: 'cd-08-16', block: '08', topic: 'Undecidability and optimization limits', skill: 'explain',
    type: 'mcq',
    prompt: 'Which statement about compiler optimization limits is correct?',
    options: ['Optimal register allocation is undecidable', 'Finding the smallest equivalent program is undecidable, so optimizers are sound but incomplete', 'Lexing and parsing are undecidable', 'A good enough compiler always produces the best possible program'],
    answer: 1,
    why: 'Deciding that two programs behave the same is semantic, so exact optimization is undecidable. Compilers change code only when proved safe and miss some safe improvements.',
    wrong: { 0: 'Register allocation is INTRACTABLE (NP-hard, graph colouring): an exact algorithm exists but is too slow. That is a different layer from undecidable.', 2: 'Lexing (regular languages) and parsing (CFGs) are the decidable parts of a compiler.', 3: 'No perfect optimizer exists: there is always a program a smarter compiler could improve.' },
    source: 'Lecture 25 p. 4–6; Lecture 24 p. 1'
  }
);
