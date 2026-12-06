window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-02-01', block: '02', topic: 'States, Transitions, and Acceptance Conditions', skill: 'recognize',
    type: 'mcq',
    prompt: 'In a DFA M = (Q, Σ, δ, q0, F), what does δ return for one state and one input symbol?',
    options: ['A set of states, possibly empty', 'Exactly one next state', 'Accept or reject', 'The ε-closure of the state'],
    answer: 1,
    why: 'δ : Q × Σ → Q. Deterministic means every (state, symbol) pair has exactly one arrow, so the next state is a simple lookup.',
    wrong: {
      0: 'A set of states (δ : Q × (Σ ∪ {ε}) → P(Q)) is the NFA transition function.',
      2: 'Accept/reject is decided only after the whole input is read, by checking whether the final state is in F.',
      3: 'DFAs have no ε-moves; ε-closure belongs to NFAs and subset construction.'
    },
    source: 'Notebook §1.7'
  },
  {
    id: 'cd-02-02', block: '02', topic: 'DFA Tracing for Token Recognition', skill: 'produce',
    type: 'input',
    prompt: 'DFA "ends in a": q0 –a→ q1, q0 –b→ q0, q1 –a→ q1, q1 –b→ q0. Start q0, accepting q1.<br>Trace <code>abab</code>. In which state does it finish? (e.g. <code>q0</code>)',
    accept: ['q0'],
    why: 'q0 –a→ q1 –b→ q0 –a→ q1 –b→ q0. It ends in q0, which is not accepting, so abab is rejected (it ends in b).',
    source: 'Notebook §1.7 Fig. 1.2 (new string)'
  },
  {
    id: 'cd-02-03', block: '02', topic: 'DFA Tracing for Token Recognition', skill: 'explain',
    type: 'mcq',
    prompt: 'A DFA passes through an accepting state after reading the 2nd symbol of a 4-symbol string, then ends in a non-accepting state. What is the result?',
    options: [
      'Accepted, because it visited an accepting state',
      'Rejected, because acceptance is checked only after the last symbol',
      'Accepted only if the string is a token',
      'The DFA must backtrack to the accepting state'
    ],
    answer: 1,
    why: 'Acceptance is decided only at the end. Passing through a double circle in the middle means nothing.',
    wrong: {
      0: 'Visiting an accepting state mid-string does not count; only the state after the final symbol matters.',
      2: 'Token or not, a whole-string DFA trace accepts only if the final state is in F.',
      3: 'A DFA never backtracks or guesses; each symbol is one table lookup.'
    },
    source: 'Notebook §1.7'
  },
  {
    id: 'cd-02-04', block: '02', topic: 'NFA Definition and Epsilon Transitions', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which feature is allowed in an NFA but NOT in a DFA?',
    options: [
      'An accepting start state',
      'A self-loop on a symbol',
      'An ε-arrow that moves without reading input',
      'A dead state'
    ],
    answer: 2,
    why: 'NFAs may have ε-moves (free moves), several arrows for one symbol, or none. DFAs have exactly one arrow per symbol and no ε.',
    wrong: {
      0: 'A DFA may have an accepting start state (then it accepts ε), e.g. the Contest 1 DFA start 1234.',
      1: 'Self-loops are normal in DFAs, e.g. q0 –b→ q0 in the "ends in a" DFA.',
      3: 'Dead (trap) states are a DFA idea: a non-accepting state that loops on every symbol (∅ in her handout).'
    },
    source: 'Notebook §1.10; Lecture 04 p. 13'
  },
  {
    id: 'cd-02-05', block: '02', topic: 'NFA Definition and Epsilon Transitions', skill: 'produce',
    type: 'input',
    prompt: 'Contest 1 NFA: q1 –ε→ q2, q1 –ε→ q3, q2 –a→ q3, q3 –ε→ q2, q2 –ε→ q4, q3 –a→ q4.<br>Write ε-closure(q3) as a comma-separated set, e.g. <code>q1, q2</code>',
    accept: ['q2,q3,q4'],
    set: true,
    why: 'Start with q3 itself. q3 –ε→ q2, and q2 –ε→ q4. No more ε-arrows. So {q2, q3, q4}.',
    source: 'Contest 1 Q2'
  },
  {
    id: 'cd-02-06', block: '02', topic: 'NFA Tracing and Acceptance', skill: 'produce',
    type: 'input',
    prompt: 'Lecture 04 NFA (accepting q3, q4) with table: q0: a→{q0}, b→{q0,q2}, ε→{q1}; q1: b→{q2,q4}; q2: a→{q3}; q3: ε→{q4}; q4: a→{q3}.<br>Starting from {q0, q1}, read <code>b</code>. Write the new set (after move, then ε-closure), comma-separated.',
    accept: ['q0,q1,q2,q4'],
    set: true,
    why: 'move: q0 –b→ q0, q2; q1 –b→ q2, q4 → {q0, q2, q4}. ε-closure adds q1 (from q0) → {q0, q1, q2, q4}. It contains q4, so b is accepted.',
    source: 'Lecture 04 pp. 14–15'
  },
  {
    id: 'cd-02-07', block: '02', topic: 'DFA, NFA, and regex equivalence', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which pipeline matches Lecture 04 ("From Regular Expressions to a Working Scanner")?',
    options: [
      'regex → DFA (Thompson) → NFA (subset construction) → scanner',
      'regex → NFA (Thompson) → DFA (subset construction) → minimized DFA → scanner',
      'NFA → regex (Thompson) → DFA (minimization) → scanner',
      'regex → minimized DFA → NFA (subset construction) → scanner'
    ],
    answer: 1,
    why: 'Thompson turns a regex into an NFA; subset construction turns the NFA into a DFA; minimization merges equivalent states; the DFA becomes scanner code.',
    wrong: {
      0: 'Thompson outputs an NFA (with ε-moves), and subset construction goes NFA → DFA, not DFA → NFA.',
      2: 'Thompson starts from a regex, not from an NFA; minimization works on a DFA, it does not create one.',
      3: 'Subset construction produces a DFA from an NFA; you never go back from a DFA to an NFA in this pipeline.'
    },
    source: 'Lecture 04 pp. 2, 26'
  },
  {
    id: 'cd-02-08', block: '02', topic: 'Thompson construction (base cases, union fragment, concatenation fragment, Kleene star fragment)', skill: 'recognize',
    type: 'mcq',
    prompt: 'In her concatenation fragment N(st), how are N(s) and N(t) joined?',
    options: [
      'A new start state with ε-arrows into both',
      'The accept state of N(s) and the start state of N(t) are merged into one state',
      'An ε-arrow from the accept of N(t) back to the start of N(s)',
      'A skip edge from the start of N(s) to the accept of N(t)'
    ],
    answer: 1,
    why: 'Her slide: "N(s)\'s accept state and N(t)\'s start state are merged into one state — no extra ε-edge is even needed."',
    wrong: {
      0: 'A new start with ε into both machines is the union fragment N(s | t).',
      2: 'A back ε-edge is the repeat edge of the Kleene star fragment.',
      3: 'A skip edge i → f is the "zero repetitions" edge of the star fragment.'
    },
    source: 'Lecture 04 p. 7'
  },
  {
    id: 'cd-02-09', block: '02', topic: 'Thompson construction (base cases, union fragment, concatenation fragment, Kleene star fragment)', skill: 'produce',
    type: 'input',
    prompt: 'Her Thompson NFA for <code>(a|b)*abb</code> numbers states from 0. How many states does the finished NFA have? Type a number.',
    accept: ['11'],
    why: 'a: 0–1, b: 2–3, union adds 4–5, star adds 6–7, then a, b, b add 8, 9, 10 (7 is the merged junction). States 0…10 = 11. Start 6, accept 10.',
    source: 'Lecture 04 p. 10'
  },
  {
    id: 'cd-02-10', block: '02', topic: 'Subset Construction (NFA → DFA)', skill: 'produce',
    type: 'input',
    prompt: 'Contest 1 NFA (start q1, accept q4): q1 –ε→ q2, q1 –ε→ q3, q2 –a→ q3, q3 –ε→ q2, q2 –ε→ q4, q3 –a→ q4.<br>What is the DFA start state? Write the NFA states, comma-separated.',
    accept: ['q1,q2,q3,q4'],
    set: true,
    why: 'DFA start = ε-closure({q1}). q1 –ε→ q2, q3; q2 –ε→ q4. So {q1, q2, q3, q4}. It contains q4, so the start is also accepting (ε ∈ L).',
    source: 'Contest 1 Q2'
  },
  {
    id: 'cd-02-11', block: '02', topic: 'Subset Construction (NFA → DFA)', skill: 'recognize',
    type: 'mcq',
    prompt: 'Contest 1 Q2 asks for the language and regex of that NFA. Its DFA is 1234 –a→ 234, 234 –a→ 234, both accepting. Which answer is correct?',
    options: [
      'L = one or more a\'s; regex a⁺',
      'L = all strings of a\'s including ε; regex a*',
      'L = strings of even length; regex (aa)*',
      'L = {a}; regex a'
    ],
    answer: 1,
    why: 'The start state 1234 is accepting, so ε is accepted; every further a stays in accepting state 234. So every string of a\'s is accepted: a*.',
    wrong: {
      0: 'a⁺ misses ε. The start state contains q4 (reachable by ε alone), so ε IS accepted.',
      2: '234 loops to itself on every a and is accepting, so odd lengths like a and aaa are accepted too.',
      3: 'aa is also accepted: 1234 –a→ 234 –a→ 234, which is accepting.'
    },
    source: 'Contest 1 Q2'
  },
  {
    id: 'cd-02-12', block: '02', topic: 'Subset Construction (NFA → DFA)', skill: 'produce',
    type: 'input',
    prompt: 'Lecture 04 subset table. DFA state 0124 = {q0, q1, q2, q4}. NFA moves on a: q0→q0, q2→q3, q4→q3 (q1 has no a). ε: q0→q1, q3→q4.<br>Which DFA state does 0124 go to on <code>a</code>? Write it in her digit style, e.g. <code>01</code>.',
    accept: ['0134', '{q0,q1,q3,q4}', 'q0,q1,q3,q4', '{0,1,3,4}'],
    why: 'move(0124, a) = {q0, q3}. ε-closure adds q1 (from q0) and q4 (from q3) → {q0, q1, q3, q4} = 0134. It contains q3/q4, so it is accepting (+).',
    source: 'Lecture 04 p. 15'
  },
  {
    id: 'cd-02-13', block: '02', topic: 'Subset Construction (NFA → DFA)', skill: 'explain',
    type: 'mcq',
    prompt: 'In her handwritten DFA table, state 34 = {q3, q4} has no move on b. What should you write in that cell?',
    options: [
      'Leave it blank; the string is still accepted',
      '34 — stay in the same state',
      '∅ — a dead state, which goes to ∅ on every symbol',
      'The start state 0123'
    ],
    answer: 2,
    why: 'An empty move gives the empty set. She writes ∅ and draws it with an a, b self-loop; it is non-accepting, so any string reaching it is rejected.',
    wrong: {
      0: 'A blank cell is an incomplete DFA; the empty set must appear as the dead state ∅ (and it is not accepting).',
      1: 'Staying in 34 would need a b-arrow out of q3 or q4; there is none.',
      3: 'Nothing sends the machine back to the start; restarting is not part of subset construction.'
    },
    source: 'Lecture 04 NFA_to_DFA p. 2'
  },
  {
    id: 'cd-02-14', block: '02', topic: 'DFA minimization', skill: 'recognize',
    type: 'mcq',
    prompt: 'DFA (start 1, accepting {2}): 1 –a→ 2, 1 –b→ 3, 2 –a→ 2, 2 –b→ 3, 3 –a→ 2, 3 –b→ 3. What is the first partition, and does it split?',
    options: [
      'G₁ = {1}, G₂ = {2, 3}; G₂ splits',
      'G₁ = {2}, G₂ = {1, 3}; G₂ cannot be split, so 1 and 3 merge',
      'G₁ = {2}, G₂ = {1, 3}; G₂ splits because 1 is the start state',
      'G₁ = {1, 2, 3}; no split'
    ],
    answer: 1,
    why: 'Start with accepting vs non-accepting: {2} and {1, 3}. move(1,a) = 2, move(3,a) = 2; move(1,b) = 3, move(3,b) = 3. Same groups on every symbol → indistinguishable → merge to {1,3}.',
    wrong: {
      0: 'The first split is accepting vs non-accepting, not start vs others. State 2 is the only accepting state.',
      2: 'Being the start state never causes a split; only the groups the transitions reach matter.',
      3: 'Accepting and non-accepting states are always separated in the very first step.'
    },
    source: 'Lecture 04 pp. 19–20'
  },
  {
    id: 'cd-02-15', block: '02', topic: 'DFA minimization', skill: 'produce',
    type: 'input',
    prompt: 'Minimize (start 1, accepting {4}):<br><table><tr><th>state</th><th>a</th><th>b</th></tr><tr><td>1</td><td>2</td><td>3</td></tr><tr><td>2</td><td>2</td><td>3</td></tr><tr><td>3</td><td>4</td><td>3</td></tr><tr><td>4</td><td>2</td><td>3</td></tr></table>How many states does the minimized DFA have?',
    accept: ['3'],
    why: '{1,2,3} {4} → state 3 goes to {4} on a while 1 and 2 go to {1,2,3}, so split: {1,2} {3} {4}. 1 and 2 both go a→{1,2}, b→{3}: no further split. 3 states.',
    source: 'Lecture 04 p. 21'
  },
  {
    id: 'cd-02-16', block: '02', topic: 'Manual scanner state machine layout', skill: 'explain',
    type: 'mcq',
    prompt: 'In her combined scanner the input is <code>&gt;1</code>. The scanner is in SEEN_GT and reads <code>1</code>. What happens?',
    options: [
      'consume 1, emit GE',
      'emit GT, do NOT consume 1 (retract), go back to START',
      'report a lexical error, because > must be followed by =',
      'consume 1 and emit NUM'
    ],
    answer: 1,
    why: 'Reading anything other than = after > means the scanner over-read by one character. It emits GT and retracts that character ("don\'t consume"), so 1 starts the next token.',
    wrong: {
      0: 'GE is emitted only when the next character is =.',
      2: '> on its own is a valid token (GT); no error.',
      3: 'The 1 belongs to the next token; the scanner must first emit GT and return to START before reading the number.'
    },
    source: 'Lecture 04 pp. 24–25'
  }
);
