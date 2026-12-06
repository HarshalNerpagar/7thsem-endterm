# 02 · DFA and NFA

> Sources: Lecture 04 Notes (Thompson pp. 4–10, subset construction pp. 12–17, minimization pp. 19–21, manual scanner pp. 23–25), Lecture 04 NFA_to_DFA handwritten handout (two solved conversions, pp. 1–3; same file as references/NFA_to_DFA.pdf), Contest 1 Q2. The lecture slides start at Thompson; the DFA/NFA definitions and tracing are taken from _The Compiler Notebook_ §§1.7–1.10 and 1.15 (cited as Notebook).
> Exam weight evidence: **Contest 1 Q2 (6 of 15 marks)**: "Construct an equivalent DFA for the provided non-deterministic machine, describe the language L recognized by it, and write the corresponding regular expression." It was the biggest question on that paper. No Mid-Sem or Contest 2 question tests this block directly. The final paper's weights are unknown, but NFA → DFA is the one procedure from this block with a confirmed past question.

## Big picture

Block 01 gave us regular expressions: a way to _write_ what a token looks like. This block builds the _machine_ that checks text against that rule. The machine is a **finite automaton**: circles (states) joined by labelled arrows (transitions). The pipeline the instructor teaches is: **regex → NFA (Thompson) → DFA (subset construction) → smaller DFA (minimization) → hand-written scanner**. The NFA is easy to build but allowed to "guess"; the DFA never guesses, so it is fast enough to run on every character of a program.

> **Analogy:** A metro turnstile. It is always in exactly one state (locked/unlocked). Each card tap or push moves it to the next state. It does not remember how many people passed, only where it is now. A DFA is exactly this kind of machine [Notebook §1.7].

## Concepts

### States, Transitions, and Acceptance Conditions

**Plain meaning.** A **state** is one thing the machine can "remember" about what it has read so far, drawn as a circle. A **transition** is an arrow from one state to another labelled with a symbol: "in state p, if you read a, go to state q". The **start state** has an arrow coming from nowhere. **Accepting (final) states** are double circles. After reading the _whole_ input, the machine says **accept** if it is on a double circle, else **reject**.

Example (Notebook Figure 1.2, strings over {a, b} that **end in a**):

```text
          b               a
        ┌───┐           ┌───┐
        ▼   │    a      ▼   │
 ──▶  ( q0 ) ─────────▶ (( q1 ))
         ▲                 │
         └─────── b ───────┘
q0 = "last symbol was not a"     q1 = "last symbol was a" (accepting)
```

**Exam definition.** A DFA is a 5-tuple **M = (Q, Σ, δ, q0, F)**:
- Q = finite set of states, Σ = input alphabet,
- δ : Q × Σ → Q = transition function (exactly **one** next state),
- q0 = start state, F ⊆ Q = accepting states.

Here Q = {q0, q1}, Σ = {a, b}, δ(q0,a)=q1, δ(q0,b)=q0, δ(q1,a)=q1, δ(q1,b)=q0, F = {q1}.

Transition table (her marks: **→** or **–** for start, **+** for accepting; the Notebook uses \* for accepting):

| state | a | b |
|---|---|---|
| → q0 | q1 | q0 |
| + q1 | q1 | q0 |

**Dead (trap) state:** a non-accepting state that loops to itself on every symbol. A missing arrow means "go to the dead state". In the handwritten handout she draws it as **∅** with an `a, b` self-loop [Lecture 04 NFA_to_DFA p. 2].

> **Yaad rakho:** Accept/reject sirf **end** pe decide hota hai — beech mein double circle se guzarna kuch nahi.

### DFA Tracing for Token Recognition

**Plain meaning.** "Tracing" = put your finger on the start state, read one symbol, follow its arrow, repeat. Accept iff your finger is on a double circle after the **last** symbol. A string of length n takes exactly n steps, no guessing — that is why lexers run DFAs [Notebook §1.7].

Written layout (trace `abba` on the "ends in a" DFA):

| Step | Current state | Read | Next state |
|---|---|---|---|
| 1 | q0 | a | q1 |
| 2 | q1 | b | q0 |
| 3 | q0 | b | q0 |
| 4 | q0 | a | q1 ✔ accept (q1 ∈ F) |

**Token recognition** = the same trace on the identifier DFA `letter (letter | digit)*` [Notebook §1.8 Fig 1.6]:

```text
 ──▶ ( S ) ──letter──▶ (( ID )) ⟲ letter, digit
       │
     digit
       ▼
    ( dead ) ⟲ any
```
- `count2`: S –c→ ID –o→ ID –u→ ID –n→ ID –t→ ID –2→ ID. Ends on ID → **accept** (identifier).
- `2count`: S –2→ dead, stays dead → **reject**.

The study lesson uses the binary version: "strings ending in 1" (q0 ⟲0, q0 –1→ q1, q1 ⟲1, q1 –0→ q0, accept q1).

**Exam tip:** A loop still consumes a symbol even though the state does not change. Count your steps = length of the string.

### NFA Definition and Epsilon Transitions

**Plain meaning.** An **NFA** (nondeterministic finite automaton) is allowed to: have **several** arrows for the same symbol, have **no** arrow for a symbol, and have **ε-arrows** that move **without reading any input** ("free moves"). It accepts if **at least one** way of moving ends in an accepting state.

> **Analogy:** Walking a maze where, at every fork, you can clone yourself and send a copy down each path. Clones that hit a dead end vanish. If any clone is at the exit when the input ends, you win [Notebook §1.10].

**Exam definition.** N = (Q, Σ, δ, q0, F) with **δ : Q × (Σ ∪ {ε}) → P(Q)** — δ returns a _set_ of states (possibly empty) and may fire on ε.

| | DFA | NFA |
|---|---|---|
| arrows per (state, symbol) | exactly one | zero, one or many |
| ε-moves | not allowed | allowed |
| tracing keeps | one current state | a set of current states |
| accept when | the single path ends in F | at least one path ends in F |
| easy to build from regex? | no | yes (Thompson) |
| fast to run? | yes | slower |

**ε-closure (her slide name: ECLOSE)** [Lecture 04 p. 12]: ε-closure(T) = every NFA state reachable from set T using **only ε-transitions** (zero or more). A state is always in its own closure.
**move(T, a)** = every NFA state reachable from T on **one** a-arrow.

Her key sentence: "**Before reading the first symbol, the NFA already sits in ECLOSE(q0) — not just q0 itself**" [Lecture 04 p. 13].

### NFA Tracing and Acceptance

**Recipe** [Notebook §1.10; Lecture 04 p. 15 "close every move under ε again"]:
1. Current set = ε-closure({start}).
2. For the next symbol: move (collect every state reachable on that symbol from any state in the set).
3. Take the ε-closure of that → new set.
4. Repeat for each symbol. **Accept iff the final set contains at least one accepting state.** If the set becomes ∅, reject.

Trace `ab` on the Lecture 04 p. 13 NFA (accepting q3, q4):

| Read | move | ε-closure = new set |
|---|---|---|
| (start) | — | {q0, q1} |
| a | q0 → q0; q1 has no a → {q0} | {q0, q1} |
| b | q0 → q0, q2; q1 → q2, q4 → {q0, q2, q4} | {q0, q1, q2, q4} — contains q4 ✔ accept |

### DFA, NFA, and regex equivalence

**Plain meaning.** Regular expressions, NFAs and DFAs have **exactly the same power**: any language described by one can be described by the other two. "We use the regex to **write**, the NFA to **build**, and the DFA to **run**" [Notebook §1.10].

```text
regex ──Thompson──▶ ε-NFA ──subset construction──▶ DFA ──minimization──▶ minimum DFA ──▶ scanner code
```

Going back (DFA → language/regex) is what Contest 1 Q2 asks after the conversion: give each DFA state a meaning ("no b seen yet", "at least one b seen") and read the language off [Lecture 04 p. 16].

> **Analogy:** Recipe (regex), rough prototype (NFA), factory machine (DFA). Same dish, three forms.

**Exam tip:** An NFA with n states can give a DFA with up to 2ⁿ states (one per subset), but for token patterns it is usually small [Notebook §1.12].

### Thompson construction (base cases, union fragment, concatenation fragment, Kleene star fragment)

**Plain meaning.** Build a tiny NFA for each symbol, then glue pieces together with ε-arrows, one operator at a time, following the structure of the regex. Every fragment has **exactly one start state and one accept state**. "Fragments plug into each other using ε-transitions — larger fragments reuse smaller ones without ever modifying them" [Lecture 04 p. 4].

> **Analogy:** LEGO blocks: each block has one input stud and one output hole, so any two snap together.

Her four slides [Lecture 04 pp. 5–8]:

```text
Base cases            N(ε):   ─▶(i) ──ε──▶ ((f))        accepts only ε
                      N(a):   ─▶(i) ──a──▶ ((f))        accepts only "a"

Union N(s|t):                 ┌─ε─▶ [ N(s) ] ─ε─┐
                        ─▶(i)─┤                  ├─▶((f))
                              └─ε─▶ [ N(t) ] ─ε─┘
   new start i, new accept f; N(s), N(t) never touched, only wrapped

Concatenation N(st):    ─▶ [ N(s) ](m)[ N(t) ] ─▶((f))
   accept(N(s)) and start(N(t)) MERGED into one state m — no extra ε-edge needed

Kleene star N(s*):            ┌──────────── ε (skip: zero times) ───────────┐
                        ─▶(i)─ε─▶ [start N(s) … accept N(s)] ─ε─▶((f))◀──┘
                                       ▲──── ε (repeat) ────┘
   new i and f; skip edge i→f; repeat edge accept(N(s)) → start(N(s))
```

Count check: union and star each add **2 new states**; concatenation adds **0** (it merges one); each symbol adds 2.

### Subset Construction (NFA → DFA)

**Plain meaning.** Each DFA state is the **set** of NFA states the clones could be standing on. We discover those sets one by one until no new set appears.

Her four steps [Lecture 04 p. 12]:
1. **ε-closure(T)** — every NFA state reachable from T using only ε-transitions.
2. **move(T, a)** — every NFA state reachable from T on input symbol a.
3. **Start state** — the DFA's start state is ε-closure({NFA start state}).
4. **Build & repeat** — for each DFA state T and symbol a, add a transition to **ε-closure(move(T, a))**; repeat until nothing new appears. **T is accepting iff it contains an NFA accept state.**

Her written layout (both slides and handwritten):
- First an **NFA transition table with an extra ε-closure column** (state | a | b | ε-closure).
- Then a **DFA table**: `States | a | b`, start row marked **→** (slides) or **–** (handwritten), accepting rows marked **+**.
- DFA states named by concatenating the NFA state numbers: {q0, q1, q2, q4} is written **0124**.
- An empty move becomes the dead state **∅** (with an a, b self-loop).
- Then draw the DFA diagram and state the language.

### DFA minimization

**Plain meaning.** Two states are "twins" if, for every possible rest-of-input, they give the same answer. Twins can be merged. Minimization finds the smallest DFA for the same language.

> **Analogy:** Two office clerks who, for any request, always send you to the same desk. From outside you cannot tell them apart, so the office keeps one [Notebook §1.13].

Her four steps [Lecture 04 p. 19]:
1. **Partition into two groups.** G₁ = accepting states, G₂ = non-accepting states.
2. **Refine each group.** s₁ and s₂ stay together only if, for **every** input symbol a, both go into the **same group**.
3. **Repeat** until a full pass splits nothing.
4. **Read off.** Start = group containing the old start state; accepting = groups containing old accepting states.

(Remove unreachable states first. The Lecture 04 recap also names the equivalent "table-filling" method: mark pairs that are distinguishable; both give the same answer.)

### Manual scanner state machine layout

**Plain meaning.** A real scanner recognises many token types at once, so we join the ID DFA, NUM DFA, keyword DFA and operator DFA into **one combined machine with one shared START state** [Lecture 04 p. 23].

Two rules [Lecture 04 p. 23]:
- **Maximal munch** (longest match): when more than one token could match, take the longest — `int8` is one identifier, not `int` then `8`.
- **Retract**: the scanner often reads one character past the end of a token to know it is over; it must push that character back before starting the next token.

Her combined scanner [Lecture 04 p. 24]:

```text
              ⟲ whitespace
           ( START )
   letter ──▶ ((ID))  ⟲ letter | digit
   digit  ──▶ ((NUM)) ⟲ digit
   >      ──▶ ((GT)) ── = ──▶ ((GE))
   (      ──▶ ((LP))
   +      ──▶ ((PL))
```
"Why SEEN_GT matters: reading '=' after '>' completes `>=`. Reading anything else means the scanner over-read by one character — it must emit GT and retract that character."

From diagram to code [Lecture 04 p. 25]: **each state becomes a `case`; each accepting state's branch ends with `emit(...)`; "don't consume" is the retract.**

```text
state = START
while not end_of_input():
    c = peek_char()
    switch (state):
        case START:
            if is_letter(c):      state = IN_ID
            elif is_digit(c):     state = IN_NUM
            elif is_whitespace(c): consume(); continue
            elif c == '>':        state = SEEN_GT
            ...
        case IN_ID:
            if is_letter(c) or is_digit(c): consume()
            else: emit(ID); state = START        // retract: no consume
        case SEEN_GT:
            if c == '=': consume(); emit(GE); state = START
            else:        emit(GT); state = START  // retract: no consume
```

Keywords: the Notebook (§1.15) adds that hand-written scanners usually read a keyword as an identifier, then look it up in a keyword table.

## Worked examples

### 1. NFA → DFA with ε-moves [Lecture 04 pp. 13–16]

NFA (start q0; accepting q3, q4): q0 ⟲ a, b; q0 –ε→ q1; q0 –b→ q2; q1 –b→ q2; q1 –b→ q4; q2 –a→ q3; q3 –ε→ q4; q4 –a→ q3.

**Step 1 — NFA transition table and ε-closure** [p. 14]

| state | a | b | ε-closure |
|---|---|---|---|
| q0 | q0 | q0, q2 | q0, q1 |
| q1 | – | q2, q4 | q1 |
| q2 | q3 | – | q2 |
| q3 | – | – | q3, q4 |
| q4 | q3 | – | q4 |

**Step 2 — start state:** ECLOSE(q0) = {q0, q1} → call it **01**.

**Step 3 — build rows** (move first, then close):
- 01 on a: move = {q0} → closure {q0, q1} = **01**.
- 01 on b: move = {q0, q2} ∪ {q2, q4} = {q0, q2, q4} → closure {q0, q1, q2, q4} = **0124** (new).
- 0124 on a: move = {q0, q3} (q0→q0, q2→q3, q4→q3) → closure {q0, q1, q3, q4} = **0134** (new).
- 0124 on b: move = {q0, q2, q4} → **0124**.
- 0134 on a: move = {q0, q3} → **0134**. 0134 on b: move = {q0, q2, q4} → **0124**. Nothing new — stop.

**Step 4 — DFA table** [p. 15]

| DFA state (= NFA subset) | a | b |
|---|---|---|
| → 01 = {q0, q1} | 01 | 0124 |
| + 0124 = {q0, q1, q2, q4} | 0134 | 0124 |
| + 0134 = {q0, q1, q3, q4} | 0134 | 0124 |

(→ start; + accepting: contains q3 and/or q4.)

**Step 5 — diagram and language** [p. 16]

```text
     ⟲a              ⟲b                ⟲a
 ──▶ (01) ──b──▶ ((0124)) ──a──▶ ((0134))
                      ◀────b─────────┘
```
"01" = no b seen yet; "0124"/"0134" = at least one b seen. **L = all strings over {a, b} that contain at least one b.** Regex: **(a+b)\*b(a+b)\***. (The handwritten copy on NFA_to_DFA p. 3 writes "All strings that have atleast one 'b'".)

### 2. NFA → DFA with a dead state [Lecture 04 NFA_to_DFA pp. 1–2, handwritten]

NFA given by her table (start q0, accepting q4):

| state | a | b | ε (closure of state) |
|---|---|---|---|
| – q0 | – | q2 | q0, q1 |
| q1 | q0, q4 | – | q1, q2, q3 |
| q2 | – | q4 | q2 |
| q3 | q4 | – | q3 |
| q4 | – | – | q4, q3 |

"How to get start state of DFA? Using recursive closure technique, find closure of start state of given NFA": ε-closure(q0) = q0 → q1 → q2, q3 = **0123**.

- 0123 on a: move = {q0, q4} (from q1) ∪ {q4} (from q3) = {q0, q4} → closure {0,1,2,3,4} = **01234**.
- 0123 on b: move = {q2} (from q0) ∪ {q4} (from q2) = {q2, q4} → closure **234**.
- 01234 on a → 01234; on b → 234 (same moves; q4 adds nothing).
- 234 on a: {q4} (from q3) → closure **34**. 234 on b: {q4} (from q2) → **34**.
- 34 on a: {q4} → **34**. 34 on b: nothing → **∅**.
- ∅ on a, b → ∅.

| States | a | b |
|---|---|---|
| – 0123 | 01234 | 234 |
| + 01234 | 01234 | 234 |
| + 234 | 34 | 34 |
| + 34 | 34 | ∅ |
| ∅ | ∅ | ∅ |

```text
 ──▶ (0123) ──a──▶ ((01234)) ⟲a
        │               │
        b               b
        ▼               ▼
      ((234)) ──a,b──▶ ((34)) ⟲a ──b──▶ (∅) ⟲a,b
```
Note: 0123 and 01234 have the same row but stay different states because only 01234 is accepting. (Language, derived and checked by us, not written in the handout: a⁺ + a\*b(ε + (a+b)a\*) — non-empty strings with at most two b's, where two b's must be adjacent.)

### 3. Contest 1 Q2 — full answer (6 marks)

NFA: q1 –ε→ q2, q1 –ε→ q3, q2 –a→ q3, q3 –ε→ q2, q2 –ε→ q4, q3 –a→ q4. Start q1, accepting q4. Σ = {a}.

**NFA table with ε-closure**

| state | a | ε-closure |
|---|---|---|
| – q1 | – | q1, q2, q3, q4 |
| q2 | q3 | q2, q4 |
| q3 | q4 | q2, q3, q4 |
| + q4 | – | q4 |

(q1 → q2, q3 by ε; q2 → q4 by ε. q3 → q2 → q4 by ε.)

**DFA**
- Start A = ε-closure(q1) = **1234**. Contains q4 → accepting.
- A on a: move = {q3} (from q2) ∪ {q4} (from q3) = {q3, q4} → closure {q2, q3, q4} = **234** = B.
- B on a: move = {q3, q4} → **234** = B. Stop.

| States | a |
|---|---|
| – + 1234 (A) | 234 |
| + 234 (B) | 234 |

```text
 ──▶ ((1234)) ──a──▶ ((234)) ⟲a
```
**Language:** L = {ε, a, aa, aaa, …} = all strings of a's, **including the empty string** (start state is accepting). **Regex: a\***.
Bonus (minimization): A and B are both accepting and both go to B on a → merge into one accepting start state with an a-loop.

### 4. Thompson's construction for (a|b)\*abb [Lecture 04 pp. 9–10]

Build inside-out, numbering states in creation order:
1. N(a): 0 –a→ 1. N(b): 2 –b→ 3. (base cases)
2. Union (a|b): new start **4** (4 –ε→ 0, 4 –ε→ 2), new accept **5** (1 –ε→ 5, 3 –ε→ 5).
3. Star (a|b)\*: new start **6**, new accept **7**: 6 –ε→ 4, 5 –ε→ 7, repeat 5 –ε→ 4, skip 6 –ε→ 7.
4. Concatenate a, b, b: 7 –a→ 8, 8 –b→ 9, 9 –b→ 10. State 7 stops being accepting; it is the junction.

```text
                ┌──────────────── ε ────────────────┐
                │        ε→(0)─a→(1)─ε               ▼
 ──▶ (6) ─ε─▶ (4)                  (5) ─ε─▶ (7) ─a─▶ (8) ─b─▶ (9) ─b─▶ ((10))
                 ▲      ε→(2)─b→(3)─ε  │
                 └──────── ε ──────────┘
```
11 states, start 6, accept only 10.

### 5. Subset construction on the Thompson NFA [Lecture 04 p. 17 exercise; solution as in Notebook §1.12]

State names here use letters because "10" would be ambiguous in digit-concatenation names.

A = ε-closure({6}) = {0, 2, 4, 6, 7}.

| DFA state | NFA set | move on a → ε-closure | move on b → ε-closure |
|---|---|---|---|
| → A | {0,2,4,6,7} | {1,8} → {0,1,2,4,5,7,8} = B | {3} → {0,2,3,4,5,7} = C |
| B | {0,1,2,4,5,7,8} | {1,8} → B | {3,9} → {0,2,3,4,5,7,9} = D |
| C | {0,2,3,4,5,7} | {1,8} → B | {3} → C |
| D | {0,2,3,4,5,7,9} | {1,8} → B | {3,10} → {0,2,3,4,5,7,10} = E |
| + E | {0,2,3,4,5,7,10} | {1,8} → B | {3} → C |

Only E contains 10, so only E is accepting. Example closure: ε-closure({1, 8}): 1 → 5 → 4, 7; 4 → 0, 2 → {0,1,2,4,5,7,8}.

### 6. Minimizing that DFA (5 → 4 states) [method Lecture 04 p. 19; worked in Notebook §1.13]

| Pass | Groups | Where each state goes (a, b) by group | Result |
|---|---|---|---|
| 0 | G₁ = {E}, G₂ = {A,B,C,D} | A:(G₂,G₂) B:(G₂,G₂) C:(G₂,G₂) D:(G₂,**G₁**) | split D off: {A,B,C}, {D}, {E} |
| 1 | {A,B,C}, {D}, {E} | A:(ABC,ABC) B:(ABC,**D**) C:(ABC,ABC) | split B off: {A,C}, {B}, {D}, {E} |
| 2 | {A,C}, {B}, {D}, {E} | A:(B, AC) C:(B, AC) — identical | no split, done |

Minimum DFA: {A,C} (start) –a→ B, –b→ {A,C}; B –a→ B, –b→ D; D –a→ B, –b→ E; E (accepting) –a→ B, –b→ {A,C}. States mean "no progress / seen a / seen ab / seen abb".

### 7. Minimizing a DFA [Lecture 04 p. 20]

DFA: 1 –a→ 2, 1 –b→ 3; 2 –a→ 2, 2 –b→ 3; 3 –a→ 2, 3 –b→ 3. Start 1, accepting {2}.

**G₁ = {2}  G₂ = {1, 3}**

G₂ cannot be split further:
```text
move(1,a) = 2    move(3,a) = 2
move(1,b) = 3    move(3,b) = 3
```
States 1 and 3 send every symbol to the same group — they are indistinguishable.

Minimized DFA: ─▶ ({1,3}) ⟲b, {1,3} –a→ (({2})), {2} ⟲a, {2} –b→ {1,3}. (It is the "ends in a" machine.)

### 8. Minimizing a larger DFA [Lecture 04 p. 21]

| state | a | b |
|---|---|---|
| → 1 | 2 | 3 |
| 2 | 2 | 3 |
| 3 | 4 | 3 |
| + 4 | 2 | 3 |

- Groups: {1,2,3} {4}.
- 1: a→2 (G), b→3 (G). 2: a→2, b→3. **3: a→4** (other group). Split → {1,2} {3} {4}.
- {1,2}: both a→{1,2}, b→{3}. No further splits — done.

Minimized DFA: ─▶ ({1,2}) ⟲a, {1,2} –b→ {3}; {3} ⟲b, {3} –a→ (({4})); {4} –a→ {1,2}, {4} –b→ {3}. (Language: strings ending in "ba".)

### 9. Scanner trace (new example on her combined scanner, Lecture 04 pp. 24–25)

Input: `count>=10`

| Char seen | State before | Action | Emitted |
|---|---|---|---|
| c | START | letter → IN_ID, consume | |
| o u n t | IN_ID | letter → consume | |
| > | IN_ID | not letter/digit → emit, **retract** (no consume), → START | ID(count) |
| > | START | → SEEN_GT, consume | |
| = | SEEN_GT | consume, emit, → START | GE |
| 1 0 | START → IN_NUM | digits consumed | |
| (end) | IN_NUM | emit | NUM(10) |

Tokens: **ID GE NUM**. If the input were `count>1`, SEEN_GT would see `1`, emit **GT** and retract `1`.

## How it is asked

- **Contest 1 Q2 (6 marks, 25-minute paper, 15 marks total):** "Construct an equivalent DFA for the provided non-deterministic machine, describe the language L recognized by it, and write the corresponding regular expression." The NFA had 4 states and ε-moves. Three deliverables, so write three labelled parts: (i) DFA (closure table + DFA table + diagram), (ii) L in words, (iii) regex. The mark split per part is not printed.
- No Mid-Sem (A or Re-Mid B) question and no Contest 2 question tests this block directly. Contest 2 Set B Q2 only uses "A DFA can be minimized" as a wrong option to the Halting-problem MCQ.
- Predicted from lecture emphasis (Lecture 04 has slides on all four): draw the Thompson NFA for a short regex such as (a|b)\*abb; NFA → DFA (most likely, given the past question and the two handwritten solved examples); minimize a 4–5-state DFA by partitioning; ε-closure of a state; trace a string on a DFA/NFA; short theory on DFA vs NFA, maximal munch and retract; 1-mark MCQs in the Contest 2 style.

## Exam recipe

**A. NFA → DFA (subset construction) — the 6-mark answer**
1. Write the NFA table: `state | a | b | ε-closure`. Mark start (–/→) and accept (+).
2. ε-closure of each state: follow ε-arrows repeatedly, include the state itself.
3. DFA start = ε-closure(NFA start). Name it by its digits (e.g. 0123).
4. For each new DFA state T and each symbol: move(T, x), then ε-closure → U. New U → new row.
5. Empty set → ∅ dead state with self-loops.
6. Mark **every** set containing an NFA accept state with +.
7. Draw the DFA. Give each state a meaning in words.
8. Write L in words, then the regex. Check ε: is the start state accepting?

**B. Thompson's construction**
1. Fully bracket the regex (\* > concat > |).
2. Base fragment for each symbol: i –a→ f (number in order 0,1,2,…).
3. Union: new i with ε to both starts; both accepts ε to new f.
4. Concatenation: merge accept of left with start of right.
5. Star: new i, f; ε i→start, accept→f, accept→start (repeat), i→f (skip).
6. One start, one accept; state numbers in creation order.

**C. DFA minimization (partition)**
1. Remove unreachable states. Make the DFA complete (add dead state if needed).
2. G₁ = accepting, G₂ = non-accepting.
3. For each group, write for each state which group it goes to on each symbol.
4. Split states whose group-pattern differs. Repeat until a full pass splits nothing.
5. Each group = one state; start = group with old start; accepting = groups with old accepting states. Draw it.

**D. Trace a string**
- DFA: table `Step | state | read | next`; accept iff final state ∈ F.
- NFA: table `Read | move | ε-closure`; start with ε-closure(start); accept iff final set ∩ F ≠ ∅.

**E. Manual scanner**
1. One START state; one branch per token class by first character.
2. Loop while letter/digit; on other character emit and retract.
3. Two-character operators: intermediate state (SEEN_GT); `=` → GE, else emit GT and retract.
4. Code: each state a `case`; accepting branch ends with `emit`; retract = don't consume.

## Traps

- **Forgetting the ε-closure of the start state.** The DFA starts at ECLOSE(q0), not q0. Contest 1: start is {q1,q2,q3,q4}, not {q1}.
- **Forgetting to close after move.** Always: move first, then ε-closure.
- **Taking ε-closure before the move and calling it the move.** move uses only real symbol arrows.
- **Marking only "the last" set accepting.** Every set containing any NFA accept state gets +.
- **Missing the ε in the language.** If the DFA start state is accepting, ε ∈ L (Contest 1: a\*, not a⁺).
- **Dropping the dead state.** If move is empty, write ∅ and give it a self-loop on every symbol (her handout does this).
- **Merging states with identical rows but different acceptance.** 0123 and 01234 in example 2 have the same row but one is accepting; never merge them.
- **Minimization splits on group, not on state.** Two states can go to different states that are in the same group and still stay together.
- **Thompson concatenation.** Her version merges states (no extra ε-edge). Star needs both the skip edge and the repeat edge.
- **DFA trace: judging acceptance mid-string.** Only the state after the last symbol matters.
- **Scanner: consuming the lookahead.** On over-read, emit and do _not_ consume (retract).

## Practice

**Q1.** Trace `bab` and `abb` on the "ends in a" DFA (q0 –a→ q1, q0 –b→ q0, q1 –a→ q1, q1 –b→ q0; start q0, accept q1). (Notebook Fig. 1.2)

<details><summary>Answer</summary>

`bab`: q0 –b→ q0 –a→ q1 –b→ q0. Ends in q0 ∉ F → **reject**.
`abb`: q0 –a→ q1 –b→ q0 –b→ q0 → **reject**. (Passing through q1 does not count.)

</details>

**Q2.** Convert to a DFA, state L and give a regex. NFA over {a, b}: start q0, accept q3. q0 –a→ q0, q0 –b→ q0, q0 –a→ q1, q1 –ε→ q2, q2 –b→ q3. (new, Contest 1 Q2 style)

<details><summary>Answer</summary>

| state | a | b | ε-closure |
|---|---|---|---|
| – q0 | q0, q1 | q0 | q0 |
| q1 | – | – | q1, q2 |
| q2 | – | q3 | q2 |
| + q3 | – | – | q3 |

Start = ε-closure(q0) = **0**.
- 0 on a: {q0, q1} → closure **012**. 0 on b: {q0} → **0**.
- 012 on a: {q0, q1} → **012**. 012 on b: {q0, q3} → **03**.
- 03 on a: → **012**. 03 on b: → **0**.

| States | a | b |
|---|---|---|
| – 0 | 012 | 0 |
| 012 | 012 | 03 |
| + 03 | 012 | 0 |

L = all strings over {a, b} that **end in ab**. Regex: **(a+b)\*ab**. ε ∉ L (start not accepting).

</details>

**Q3.** Minimize: Σ = {0, 1}, start A, accepting {D}. A: 0→B, 1→C. B: 0→B, 1→D. C: 0→B, 1→A. D: 0→E, 1→A. E: 0→B, 1→D. (new)

<details><summary>Answer</summary>

- G₁ = {D}, G₂ = {A, B, C, E}.
- A: (G₂, G₂). B: (G₂, **G₁**). C: (G₂, G₂). E: (G₂, **G₁**). Split → {A, C}, {B, E}, {D}.
- {A, C}: A: 0→B ({B,E}), 1→C ({A,C}); C: 0→B ({B,E}), 1→A ({A,C}) — same.
  {B, E}: B: 0→B ({B,E}), 1→D; E: 0→B ({B,E}), 1→D — same. No split, done.

Minimum DFA (3 states): → {A,C}: 0→{B,E}, 1→{A,C}; {B,E}: 0→{B,E}, 1→{D}; + {D}: 0→{B,E}, 1→{A,C}. Language: binary strings ending in **01**.

</details>

**Q4.** (Chain) For (a|b)\*a: (i) build the Thompson NFA using her numbering, (ii) convert to a DFA, (iii) minimize. (new, same build order as Lecture 04 pp. 9–10)

<details><summary>Answer</summary>

(i) 0 –a→ 1, 2 –b→ 3; union 4 (ε→0, ε→2), 5 (1 –ε→ 5, 3 –ε→ 5); star 6 –ε→ 4, 5 –ε→ 7, 5 –ε→ 4, 6 –ε→ 7; then 7 –a→ 8. Start 6, accept 8 (9 states).

(ii) A = ε-closure({6}) = {0,2,4,6,7}.

| DFA state | a | b |
|---|---|---|
| → A {0,2,4,6,7} | {1,8} → {0,1,2,4,5,7,8} = B | {3} → {0,2,3,4,5,7} = C |
| + B {0,1,2,4,5,7,8} | B | C |
| C {0,2,3,4,5,7} | B | C |

(iii) G₁ = {B}, G₂ = {A, C}. A: a→B, b→C; C: a→B, b→C — identical → merge. Minimum DFA: {A,C} (start) –a→ B, ⟲b; B (accepting) ⟲a, –b→ {A,C}. This is exactly the Lecture 04 p. 20 minimized DFA ("ends in a").

</details>

**Q5.** Give ε-closure of each state for the Contest 1 NFA and explain in one line why the DFA start state is accepting.

<details><summary>Answer</summary>

ε-closure(q1) = {q1, q2, q3, q4}; ε-closure(q2) = {q2, q4}; ε-closure(q3) = {q2, q3, q4}; ε-closure(q4) = {q4}.
The start state {q1,q2,q3,q4} contains the NFA accept state q4 (reachable by ε alone), so the empty string is accepted.

</details>

**Q6.** In the Lecture 04 combined scanner, list the tokens emitted for `x1+(y>z` and say where retraction happens. (new)

<details><summary>Answer</summary>

ID(x1) [retract `+`], PL, LP, ID(y) [retract `>`], GT [retract `z`: SEEN_GT saw a non-`=`], ID(z) [emitted at end of input].

</details>

## One-day revision

**DFA** = (Q, Σ, δ, q0, F), δ : Q × Σ → Q, exactly one arrow per (state, symbol). Start arrow from nowhere; accepting = double circle; table marks → (or –) start, + accepting. Dead state ∅ loops on all symbols. **Trace**: one state at a time, n steps for n symbols, accept iff final state ∈ F (e.g. "ends in a": abba → q1 accept). Identifier DFA: S –letter→ ID ⟲ letter/digit; S –digit→ dead.

**NFA** = δ : Q × (Σ ∪ {ε}) → P(Q); zero/one/many arrows, ε free moves; accept iff **some** path ends in F. **ε-closure(T)**: all states reachable by ε only (incl. itself). **move(T,a)**: states reachable on one a. NFA trace: start ε-closure(start), then repeatedly move → closure; accept iff set ∩ F ≠ ∅.

**Equivalence**: regex = NFA = DFA in power. regex →(Thompson)→ NFA →(subset)→ DFA →(minimize)→ min DFA → scanner. Up to 2ⁿ DFA states.

**Thompson**: N(ε) i–ε→f; N(a) i–a→f; union: new i ε to both, both ε to new f; concat: merge accept(N(s)) with start(N(t)); star: new i, f; i→start, accept→f, accept→start (repeat), i→f (skip). (a|b)\*abb: 0–a→1, 2–b→3, 4/5 union, 6/7 star, 7–a→8–b→9–b→10; 11 states.

**Subset**: start = ε-closure(start); for each T, x: ε-closure(move(T,x)); new sets → new rows; + if contains NFA accept. Lecture example: 01 →b 0124 →a 0134; L = at least one b, (a+b)\*b(a+b)\*. Contest 1: 1234 →a 234 ⟲a, both accepting, L = a\*, regex a\*.

**Minimize**: G₁ accepting / G₂ non-accepting → split by target groups → repeat → read off. L04 p.20: {2}, {1,3} (1,3 identical moves). L04 p.21: {1,2,3}{4} → {1,2}{3}{4}. (a|b)\*abb DFA: A≡C → 4 states.

**Scanner**: one combined DFA, shared START; maximal munch (`int8` one ID); retract on over-read; SEEN_GT: `=` → GE else GT + retract; each state a case, accepting branch emits, retract = don't consume.

- **Exam:** Contest 1 Q2 (6 marks): write three labelled parts: (i) DFA (closure table, DFA table, diagram), (ii) L in words, (iii) regex.
- **Exam:** Trace tables: DFA `Step | state | read | next`; NFA `Read | move | ε-closure`.
- **Trap:** Never merge states with identical rows but different acceptance (0123 and 01234 in example 2).
- **Trap:** Minimization splits on group, not state: two states going to different states in the same group stay together.

## Two-hour revision

- DFA 5-tuple; δ gives exactly one state; NFA δ gives a set and allows ε.
- Accept only at the end; dead state ∅ with self-loops.
- ε-closure includes the state itself; DFA start = ε-closure(NFA start).
- Subset rows: ε-closure(move(T, x)); name sets by digits (0124); + on every set with an NFA accept state.
- Contest 1 Q2 answer: {q1,q2,q3,q4} –a→ {q2,q3,q4} ⟲a, both +; L = all strings of a's incl. ε; regex a\*.
- Thompson fragments: base (2 states), union (+2, ε in/out), concat (merge), star (+2, skip + repeat).
- Minimize: accepting vs non-accepting, split by groups, repeat; start group and accepting groups.
- Scanner: maximal munch + retract; each state → case.
- **Exam:** NFA → DFA answer in three labelled parts: (i) DFA, (ii) L in words, (iii) regex. Check ε: is the start state accepting?
- **Trap:** Taking ε-closure before the move and calling it the move: move uses only real symbol arrows.
- **Trap:** Never merge states with identical rows but different acceptance (0123 vs 01234).

## Thirty-minute revision

- DFA: one arrow per symbol. NFA: many/none/ε arrows, accept if any path accepts.
- Start of DFA = ε-closure(NFA start) — never just the start state.
- Move first, then ε-closure. Every set with an NFA final state is final (+).
- Empty move → ∅ dead state (loops on all symbols).
- Contest answer pattern: closure table → DFA table → diagram → L in words → regex. Check whether ε ∈ L.
- Thompson: union/star add 2 states with ε-edges; concatenation merges states.
- Minimize: G₁ = accepting, G₂ = rest; split until stable.
- Maximal munch: `int8` is one ID; `>=` is one token; over-read → retract.
- **Exam:** NFA trace: table `Read | move | ε-closure`, starting from ε-closure(start); accept iff the final set contains an NFA accept state.
- **Trap:** Minimization splits on group, not state: two states going to different states in the same group stay together.
