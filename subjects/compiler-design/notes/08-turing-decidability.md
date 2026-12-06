# 08 · Turing machines and decidability

> Sources: Lecture 20 slides (Lec27_Turing_Machines.pdf, 16 slides) and handwritten notes (L_TuringMachines.png), Lecture 21 handwritten notes (L_TuringMachines_Part2.png), Lecture 23 (Undecidability_Part1.pdf), Lecture 24 (Limits of Compiler Optimization_Part1.pdf + Linked notes.png), Lecture 25 (Undecidability and Limits of Compiler Optimization_Part2.pdf), Contest 2 Set A and Set B.
> Exam weight evidence: Contest 2 Set A asked 1 MCQ (Q2, tape, 1 mark) plus a 5-mark match-the-column on recognizable / Church–Turing / halting / multi-tape / decidable (Section C) = 6 of 25 marks. Contest 2 Set B asked 5 MCQs (Q2 halting, Q5 recognizable, Q6 configuration, Q7 complement of decidable, Q10 L and complement recognizable) = 5 of 25 marks. All past questions are definition-level (MCQ / match). No past paper asked for a full TM construction or a written proof, so treat those as possible long answers, not proven ones. End-semester weights are unknown.

## Big picture

So far we met machines with small memory: a DFA remembers only its current state, and a PDA has a stack. A **Turing machine (TM)** has an endless tape it can read, write and revisit, so it can do anything a program can do [Lecture 20 slide 2]. This block asks two questions. First, how does a TM work, step by step? Second, which yes/no questions can **no** program answer, ever? The answer to the second ("does this program halt?", "is this line ever reached?") explains why a compiler's analyser and optimizer can never be perfect and must play safe [Lecture 25 p. 2].

> **Analogy:** A DFA is a person who can only remember which page of a recipe they are on. A TM is a person with an unlimited notebook and an eraser: they can write notes, go back, cross things out and check again.

Language hierarchy to remember [Lecture 20 slide 2]:

```text
Regular  ⊂  Context-Free  ⊂  Decidable       ⊂  Recognizable   ⊂  All languages
(DFA/regex)  (PDA/CFG)        (TM that always   (TM that may       (no machine
                               halts)            loop)               at all)
```

## Concepts

### TM components: tape, head, state register

Plain meaning: a TM is a tiny machine with three parts [Lecture 20 slide 3].

- **Tape**: an endless row of cells, one symbol per cell. It holds the input, the scratch work and the answer.
- **Head**: looks at one cell at a time. In one step it can read that cell, write on it, or move one cell left or right.
- **State register**: remembers which step of the plan we are on. There are only finitely many states, so the **tape does the real remembering**.

The tape starts like this [Lecture 20 slide 4]:

```text
 ▷ | a | b | a | ⊔ | ⊔ | ⊔ | …
 ▷ = left-end marker (head never falls off it)    ⊔ = blank
```

- Input sits at the left, everything else is blank ⊔.
- A DFA cannot change its input; a TM **can** (tape = input + scratch paper).
- Told to move left while on ▷, the head stays. To the right, the tape never runs out.

Formal definition used in class [Lecture 20 notes]: a TM is a quintuple **M = (K, Σ, δ, s, H)** where
1. K = finite set of states,
2. Σ = alphabet containing the blank ⊔ and left-end symbol ▷ (but not the move symbols ← →),
3. s ∈ K = initial state,
4. H ⊆ K = set of halting states,
5. δ = transition function from (K − H) × Σ to K × (Σ ∪ {←, →}), such that (a) for every q ∈ K − H, if δ(q, ▷) = (p, b) then b = → (on ▷ you must move right), and (b) if δ(q, a) = (p, b) then b ≠ ▷ (you may never write ▷).

> **Analogy:** Tape = notebook, head = your pencil tip, state register = the sticky note saying "I am on step 3 of the plan."

Exam tip: Contest 2 Set A Q2 — "Which component stores symbols in a TM?" → **Tape** (the state register stores only the current state).

### Transition function: read, write, move

Plain meaning: the rule book. "If I am in state q and I see symbol σ, then go to state p and do b." In the instructor's notation each step **either writes a symbol or moves one cell** (not both) [Lecture 20 slide 5]:

```text
δ(q, σ) = (p, b)     b = a symbol  → write it, head stays
                     b = ←  or  →  → move, tape unchanged
```

Example 1 of the lecture — **erase every a** [Lecture 20 slide 5]: M = (K, Σ, δ, s, {h}), K = {q0, q1, h}, Σ = {a, ⊔, ▷}, s = q0.

| q | σ | δ(q, σ) | In words |
|---|---|---|---|
| q0 | a | (q1, ⊔) | found an a: write a blank over it |
| q0 | ⊔ | (h, ⊔) | blank: nothing left, halt |
| q0 | ▷ | (q0, →) | step off the left end |
| q1 | a | (q0, a) | never used here |
| q1 | ⊔ | (q0, →) | just erased one: move to the next cell |
| q1 | ▷ | (q1, →) | never used here |

q0 means "look at the next cell"; q1 means "I just erased an a, step right."

> **Yaad rakho:** Ek step mein ya likho, ya chalo — dono nahi. (In this notation one step = write OR move.)

### TM configurations

Plain meaning: a **snapshot** of the machine — everything you need to pause and resume the run. It records three things [Lecture 20 slide 7]: **the current state, the whole tape contents, and where the head is.**

Notation: (q1, ▷bb**a**bba⊔). On paper the instructor **underlines** the scanned symbol; in these notes it is written in square brackets: (q1, ▷bb[a]bba).

- **C₁ ⊢M C₂** is read "C₁ yields C₂" — one step [Lecture 20 slide 8].
- **⊢M\*** means "zero or more steps".
- **Start configuration**: start state, input on tape, head at the beginning.
- **Halting configuration**: state is in H; no rule applies after it.
- **Computation**: a chain C₀ ⊢M C₁ ⊢M C₂ ⊢M … ⊢M Cₙ.

Example from the slide: C₁ = (q0, ▷bb[b]bba) ⊢M C₂ = (q1, ▷bb[a]bba) by the rule δ(q0, b) = (q1, a): the head read b, wrote a, and the state changed to q1 [Lecture 20 slide 8].

Exam tip: Contest 2 Set B Q6 — a configuration is "the current state, the current tape contents, and the current head position" (option C).

### Computation steps: halting vs. looping

Plain meaning: from the start configuration, the run has **exactly three outcomes** [Lecture 20 slide 11; Lecture 23 p. 1]:

1. **Accept** — reaches the accept state and halts.
2. **Reject** — reaches a reject (non-accepting) halting state and halts.
3. **Loop** — never reaches a halting state; there is never an answer.

"Halts" = accepts or rejects. Example 3 of the lecture — **a machine that never halts** [Lecture 20 slide 12]:

| q | σ | δ(q, σ) |
|---|---|---|
| q0 | a | (q0, ←) |
| q0 | ⊔ | (h, ⊔) |
| q0 | ▷ | (q0, →) |

On input ▷aaaa with the head on the first a: on a move left, on ▷ move right, on a move left … it bounces between ▷ and the first a **forever**. If the head starts on a blank, it halts at once. **So "does it halt?" depends on the input.**

```text
(q0, ▷[a]aaa) ⊢ (q0, [▷]aaaa) ⊢ (q0, ▷[a]aaa) ⊢ (q0, [▷]aaaa) ⊢ …  forever
```

> **Analogy:** A phone that is "loading…" — you cannot tell if it will finish in one more second or never. Looping is exactly that: no answer, not even "no".

### Acceptance and rejection conditions

- M **accepts** w if the run on w halts in the accepting state (the instructor's handwritten machines call it **y**; slides say q_accept).
- M **rejects** w if the run halts in a non-accepting halting state (**n** / q_reject).
- **L(M)** = the set of strings M accepts. Strings that are rejected **or** looped on are simply not in L(M) [Lecture 23 p. 1].
- A TM can also compute a function: if (s, ▷⊔w) ⊢M\* (h, ▷⊔y), then y is the output, written M(w); M(w) is defined iff M halts on w [Lecture 21 notes].

Exam tip: looping is **not** rejecting. A string that makes M loop is not accepted, but M never "said no" either.

### TM variants: multi-tape, nondeterministic TM

- **Multi-tape TM**: several tapes, each with its own head (in Lecture 21 the instructor copies one number of a binary addition input onto "tape 2"). It is **not more powerful**: every t(n)-time multi-tape TM has an equivalent **O(t²(n))**-time single-tape TM [Lecture 24 linked notes].
- **Nondeterministic TM (NTM)**: from one configuration it may have several possible next moves; it accepts if **some** branch accepts. Also **not more powerful**: every t(n)-time NTM has an equivalent **2^O(t(n))**-time deterministic single-tape TM [Lecture 24 linked notes].

> **Analogy:** Cooking with three pots instead of one is faster, but it does not let you cook any dish you could not cook with one pot and more time.

Exam tip: Contest 2 Set A match: Multi-tape TM ↔ "**Same computability as standard TM**". Variants change **speed**, never **what can be computed**.

### Church–Turing thesis

Plain meaning [Lecture 20 slide 13]: **Anything that can be computed by an algorithm can be computed by a Turing machine.** If a task can be solved by clear step-by-step instructions, some TM can do it.

- It is a **thesis** (a widely accepted claim), not a theorem, because "algorithm" is an informal idea.
- Consequence used in this block: programs and TMs are equivalent in power, so anything proved impossible for TMs is impossible for every compiler, in every language [Lecture 25 p. 3].

Exam tip: Contest 2 Set A match: Church–Turing thesis ↔ "**Effective computation can be modeled by TM**".

### Recognizable vs. decidable languages

[Lecture 20 slide 14; Lecture 23 p. 1]

| Term | Other name | Machine | On w ∈ L | On w ∉ L |
|---|---|---|---|---|
| **Decidable** | **Recursive** | **Decider** — halts on every input | accepts | **rejects** (halts) |
| **Recognizable** | **Recursively Enumerable (RE)** | **Recognizer** | accepts | rejects **or loops** |
| **Non-RE** | — | no TM at all | — | — |

Instructor's handwritten key terms [Lecture 23 p. 1]:
1. Recursive (decidable): a TM that always halts exists.
2. RE but not recursive: a TM exists but none that always halts — "a 'yes' detector exists but nothing reliable for 'no'".
3. Non-RE: no TM at all — "not even a 'yes' detector exists".

**Undecidable** means **not recursive** = group (2) + group (3). Recursive ⊂ RE ⊂ All languages.

Every decider is also a recognizer, so decidable ⊂ recognizable.

> **Analogy:** A decider is a shopkeeper who always answers "yes, in stock" or "no". A recognizer is one who shouts "yes!" when the item is there, but if it is not, may keep searching the godown forever.

Examples from class: A = {0ᵏ1ᵏ | k ≥ 0} is **decidable** [Lecture 24 linked notes]; Lu (universal language) is **RE but not recursive**; Ld (diagonal language) is **non-RE** [Lecture 23].

Exam tip: Contest 2 Set B Q5 — recognizable means "accepts members but **may loop on non-members**" (B). Set A match: Recognizable ↔ "May loop on a non-member"; Decidable ↔ "Halts on every input".

### Complement and decidability

Complement of L, written L̄ = all strings **not** in L.

**Fact 1 — decidable languages are closed under complement** [Lecture 20 slide 15]. If M decides L, build M′ by **swapping q_accept and q_reject**. Every run of M halts, so it ends in exactly one of the two states; swap them and every answer flips. M′ decides L̄.

**Why this fails for recognizers:** a run that loops still loops after the swap, so there is still no answer. Recognizable languages are **not** closed under complement.

**Fact 2 — L and L̄ both recognizable ⇒ L decidable** [Lecture 20 slide 16]. Let M₁ recognize L and M₂ recognize L̄. On input w, run them **side by side, one step each in turn**. If M₁ accepts → ACCEPT; if M₂ accepts → REJECT. Either w ∈ L or w ∉ L, so one of them must eventually accept: the combined machine always halts — it is a decider. Conversely, a decider for L gives recognizers for both L and L̄. **Theorem: L is decidable ⇔ L and L̄ are both recognizable.**

Complement facts table:

| If you know… | …then you can conclude | Reason |
|---|---|---|
| L decidable | L̄ decidable | swap accept/reject |
| L decidable | L and L̄ both recognizable | every decider is a recognizer |
| L and L̄ both recognizable | L decidable | run side by side |
| L recognizable but **not** decidable (e.g. Lu, HALT) | L̄ is **not** recognizable | else L would be decidable by the row above |
| L recognizable | **nothing** about L̄ in general | looping survives the swap |
| L undecidable | L̄ undecidable | if L̄ were decidable, so would L be |
| Ld non-RE | L̄d = {wᵢ : Mᵢ accepts wᵢ} is RE (but not recursive) | simulate Mᵢ on wᵢ and accept if it accepts |

> **Analogy:** Two security guards — one shouts when a guest **is** on the list, the other shouts when a guest **is not**. Stand both at the door and wait: one of them is sure to shout, so you always get an answer.

Exam tip: Contest 2 Set B Q7 (L decidable ⇒ complement **also decidable**) and Q10 (L and complement both recognizable ⇒ **L is Turing-decidable**).

### Halting problem: problem statement

Plain meaning: given **any program M and any input w**, decide whether M **eventually halts** on w (or runs forever).

HALT = { (M, w) : M halts on input w }.

- HALT is **RE but not recursive** (like Lu) [Lecture 23 p. 1]: it is recognizable (run M on w; if it halts, accept), but **no TM decides it** — no algorithm answers correctly for all (M, w).
- The universal language Lu = { (M, w) : M accepts w } is accepted by the **universal TM U**, which works like a stored-program computer: program M and data w both sit on its tapes. **Lu is RE but not recursive.**
- In the P/NP picture the halting problem is **NP-hard but not in NP** — it is undecidable, so it cannot even be checked [Lecture 24 p. 1–2].

Exam tip: Contest 2 Set B Q2 — "The Halting Problem asks whether: a program eventually halts on a given input" (A). Set A match: Halting Problem ↔ "Asks whether computation terminates".

The diagonal argument (Ld proof from class, and the halting proof in exam form) is in Worked examples below.

### Reduction: definition and mechanism

Plain meaning [Lecture 25 p. 1]: **P₁ reduces to P₂ (written P₁ ≤ P₂)** if there is an algorithm that converts any instance of P₁ into an instance of P₂ **with the same answer**: yes becomes yes, no becomes no. The conversion must itself **always halt**. It does not solve anything; it only rewrites and passes the work on.

> **Analogy (instructor's):** You need to find your way in a new city (P₁). You convert it into "type the address into a map app" (P₂). If the app works, your problem is solved. The conversion does not solve anything itself.

**Direction, made very plain.** Read "P₁ ≤ P₂" as "**P₁ is no harder than P₂**", because a P₂-solver would also solve P₁.

- Theorem (a): if P₁ is **undecidable**, then P₂ is undecidable. Proof: if P₂ had an algorithm, convert-then-call would be an algorithm for P₁ — contradiction.
- Theorem (b): if P₁ is **non-RE**, then P₂ is non-RE.
- **Direction rule:** to show a new problem is hard, reduce the **known-hard problem → new problem** (hard ≤ new). Doing it the other way round proves nothing.
- The converter only needs to map **instances of P₁** correctly; it need not cover all instances of P₂.
- From Lecture 23 p. 3: to show non-RE, reduce **from Ld**; to show undecidable (maybe RE), reduce **from Lu** (or HALT).

> **Analogy for the direction:** "If I could lift this car (new problem), I could certainly lift this bike (known-hard problem) — I would just put the bike in the car." If we already know the bike is **impossible** to lift, then lifting the car must be impossible too. You put the **known-impossible thing inside the new thing**, never the reverse.

> **Yaad rakho:** Purana mushkil problem → naya problem. Known-hard ≤ new. Ulta karoge toh kuch prove nahi hota.

### Reduction-based undecidability proofs

Template for writing (fits ~6–8 lines):

```text
Claim: P₂ is undecidable.
1. Known: P₁ (e.g. Lu or HALT) is undecidable.
2. Assume, for contradiction, a decider D₂ for P₂ exists.
3. Converter: given an instance x of P₁, build (always halting) an instance f(x) of P₂.
4. Show: x is a yes-instance of P₁ ⇔ f(x) is a yes-instance of P₂.
5. Then "compute f(x), run D₂" decides P₁ — contradiction with step 1.
6. Hence P₂ is undecidable.  (P₁ ≤ P₂, hard → new.)
```

Two worked reductions are below: Lu ≤ HALT and Lu ≤ "does M accept 101".

### Rice's theorem: statement

Setup [Lecture 25 p. 2]:
- A **property** of RE languages = a yes/no question about **the language a TM accepts** (e.g. is it empty, finite, regular, context-free, does it contain "010"). Formally the property is a set of RE languages.
- **Trivial** = true for no RE language or for all RE languages. **Nontrivial** = true for some, false for others.
- We feed the **code** of a TM (the language itself may be infinite). L_P = codes of machines whose language has property P; "P is decidable" means L_P is decidable.
- Note: the empty property ∅ (true for nothing) ≠ the property "the language is empty" ({∅}).

**Rice's theorem: Every nontrivial property of RE languages is undecidable.** (Proved using reductions.)

Scope [Lecture 25 p. 3]: only **semantic** properties (about what the machine computes — its language) and only **nontrivial** ones. It says "no algorithm for **all** machines"; individual machines or special classes can still be analysed.

| Question | Rice applies? | Why |
|---|---|---|
| Is L(M) empty? | Yes → undecidable | semantic, nontrivial |
| Is L(M) finite? | Yes → undecidable | semantic, nontrivial |
| Is L(M) regular? / context-free? | Yes → undecidable | semantic, nontrivial |
| Does M accept all palindromes? | Yes → undecidable | semantic, nontrivial |
| Does M accept the string "101"? | Yes → undecidable | semantic, nontrivial |
| Does M have exactly 5 states? | **No** → decidable (count them) | syntactic |
| Does M have a rule that moves left? | **No** → decidable (read the rules) | syntactic |
| Is L(M) recursively enumerable? | **No** (trivially "yes" for every M) | trivial property |

> **Analogy:** You may judge a book by its cover (number of pages, font — syntactic, easy). You cannot have one machine that judges, for **every** book, what the story finally means (semantic — impossible in general).

### Undecidability and static analysis limits

[Lecture 25 p. 3–4]
- **Static analysis** = studying a program without running it (at compile time).
- **Structural checks** (about the program text): type checking, code after return, declared variables, parameter counts → **decidable**. Lexing (regular languages) and parsing (CFGs) are decidable.
- **Behavioural / semantic checks** (what the program does when run): null-pointer warnings, "is this line ever reached", "is this value ever read", security holes → **undecidable in general** (Rice, because programs ≡ TMs).
- Undecidable questions about programs: does it halt on x? is this line reached? can this variable be null? does this variable always hold the same constant? can it divide by zero? do two programs give the same output for all inputs? does it have any bug? Example: "**Is line 50 reachable?**" is undecidable.
- What compilers do: **approximate**, and pick the side to err on. **Sound / conservative**: never give a wrong "safe" answer; when unsure say "maybe a problem". Result: **false alarms but no missed errors.** Practical answers are three-way: definitely safe / definitely buggy / **don't know** — the undecidability hides in "don't know".

> **Analogy:** A smoke detector that sometimes beeps for toast (false alarm) is acceptable; one that stays silent in a real fire is not. Compilers choose the first kind.

### Undecidability and optimization limits

[Lecture 25 p. 4–6; Lecture 24 p. 1]
- An **optimizer** rewrites a program to run faster or smaller **with the same behaviour**. Being sure "the meaning did not change" is a semantic question → Rice applies.
- **No perfect optimizer exists**: no compiler always produces the best program; even finding the **smallest equivalent program** is undecidable.
- So optimizers are **conservative**: change code only when it can be proved safe; skip it otherwise. Compilers are **sound but incomplete**: never an unsafe transformation, but some safe ones are missed.
- **Three layers of limits**: (1) **Undecidable** — exact answers about behaviour do not exist (Rice). (2) **Intractable** — exact answers exist but are too slow (NP-hard): register allocation (= graph colouring), optimal instruction scheduling, optimal instruction selection on DAGs, superoptimization. (3) **Missing information** — the compiler sees the program, not the run-time input or machine state.
- Substitutes: **heuristics** (fast rules of thumb, e.g. pack the biggest suitcase items first), time limits, and **testing** (regression, differential -O0 vs -O2, fuzzing) instead of proofs.
- **Phase ordering**: the order of passes matters. `int debug = 0; if (debug) log("x");` — DCE first sees nothing (debug is a variable); constant propagation first gives `if (0) log("x")` and then DCE removes it. Practical answers: a fixed tuned order, or repeat until a fixed point (with a limit).

## Worked examples

### Example 2 (swap a's and b's): full configuration trace [Lecture 20 slides 9–10]

Machine table:

| q | σ | δ(q, σ) | In words |
|---|---|---|---|
| q0 | a | (q1, b) | write b over a |
| q0 | b | (q1, a) | write a over b |
| q0 | ⊔ | (h, ⊔) | end of input: halt |
| q0 | ▷ | (q0, →) | step off the left end |
| q1 | a, b, ⊔ | (q0, →) | swapped one symbol: move right |
| q1 | ▷ | (q1, →) | never used here |

Input ▷aabbba, head on the first a (this is also the handwritten Exercise 4.1.1). Write one configuration per line, scanned symbol underlined (here in brackets), and the rule used on the right:

```text
   (q0, ▷[a]abbba)                     start
⊢M (q1, ▷[b]abbba)     δ(q0,a) = (q1,b)  write
⊢M (q0, ▷b[a]bbba)     δ(q1,b) = (q0,→)  move
⊢M (q1, ▷b[b]bbba)     δ(q0,a) = (q1,b)
⊢M (q0, ▷bb[b]bba)     δ(q1,b) = (q0,→)
⊢M (q1, ▷bb[a]bba)     δ(q0,b) = (q1,a)   ← this is C₁ ⊢ C₂ on slide 8
⊢M (q0, ▷bba[b]ba)     δ(q1,a) = (q0,→)
⊢M (q1, ▷bba[a]ba)     δ(q0,b) = (q1,a)
⊢M (q0, ▷bbaa[b]a)     δ(q1,a) = (q0,→)
⊢M (q1, ▷bbaa[a]a)     δ(q0,b) = (q1,a)
⊢M (q0, ▷bbaaa[a])     δ(q1,a) = (q0,→)
⊢M (q1, ▷bbaaa[b])     δ(q0,a) = (q1,b)
⊢M (q0, ▷bbaaab[⊔])    δ(q1,b) = (q0,→)
⊢M (h,  ▷bbaaab[⊔])    δ(q0,⊔) = (h,⊔)   halt
```

Result: (q0, ▷aabbba) ⊢M\* (h, ▷bbaaab⊔). aabbba becomes bbaaab in 13 steps. (Checked by simulation.)

### Example 1 (erase every a) on ▷aaa [Lecture 20 slide 6]

```text
   (q0, [▷]aaa)
⊢M (q0, ▷[a]aa)      step off ▷
⊢M (q1, ▷[⊔]aa)      erase
⊢M (q0, ▷⊔[a]a)      move right
⊢M (q1, ▷⊔[⊔]a)
⊢M (q0, ▷⊔⊔[a])
⊢M (q1, ▷⊔⊔[⊔])
⊢M (q0, ▷⊔⊔⊔[⊔])
⊢M (h,  ▷⊔⊔⊔[⊔])     blank under q0: halt
```

This machine always halts on input of this kind; final tape is all blanks.

### Instructor's machine diagram: {aⁿbⁿcⁿ : n ≥ 0} [Lecture 20 notes]

The handwritten notes draw machines in **machine-schema notation**: R = move right one cell, L = move left, R⊔ / L⊔ = move right / left until a blank, a symbol letter (like d) = write that symbol, an arrow labelled σ = "if you read σ, go this way", a loop labelled with symbols = "repeat while reading these", y = halt and accept. Input starts as ▷⊔w with the head on the ⊔ before w. Missing arrow = halt without accepting.

```text
          d                a,d              b,d            c
        ┌──┐             ┌──┐             ┌──┐           ┌──┐
        ▼  │             ▼  │             ▼  │           ▼  │
   > ─► R ─┘ ──a──► d R ─┘ ──b──► d R ─┘ ──c──► d R ─┘ ──⊔──► L⊔ ──┐
        ▲ │                                                         │
        │ └──⊔──► y                                                 │
        └───────────────────────────────────────────────────────────┘
```

How to read it: from the left, skip marked cells d; turn the first a into d; skip a's and d's; turn the first b into d; skip b's and d's; turn the first c into d; skip c's to the blank; L⊔ goes back to the blank before the input; repeat. If the first R finds only d's and then ⊔, every a, b, c was matched → **y**. Any other symbol where no arrow exists → reject. Pass 1 on aabbcc: d a d b d c; pass 2: d d d d d d; pass 3 reaches ⊔ → y. (Verified on all strings over {a,b,c} up to length 9.)

### A table-form TM for {aⁿbⁿ : n ≥ 0} with full trace (new example)

Lecture 20 slide 11 says "aabb on the aⁿbⁿ machine: ACCEPT; aab: REJECT" without giving the table. Here is one in the instructor's (K, Σ, δ, s, H) style, each step writes **or** moves. Idea (like her aⁿbⁿcⁿ diagram): mark the leftmost a with d, mark the rightmost b with d, repeat.

M = (K, Σ, δ, q0, {y, n}), K = {q0, …, q6, y, n}, Σ = {a, b, d, ⊔, ▷}.

| q | σ | δ(q, σ) | In words |
|---|---|---|---|
| q0 | ▷ | (q1, →) | step off the left end |
| q1 | a | (q2, d) | mark leftmost unmarked a |
| q1 | d | (y, d) | middle is empty: all matched, accept |
| q1 | ⊔ | (y, ⊔) | empty input: accept |
| q1 | b | (n, b) | b with no a before it: reject |
| q2 | d | (q3, →) | just marked: move right |
| q3 | a, b | (q3, →) | run right over the middle |
| q3 | ⊔, d | (q4, ←) | hit the end (or the right block of d's): step back |
| q4 | b | (q5, d) | mark rightmost unmarked b |
| q4 | a, d | (n, same) | no b to match this a: reject |
| q5 | d | (q6, ←) | just marked: move left |
| q6 | a, b | (q6, ←) | run left over the middle |
| q6 | d | (q1, →) | reached left d's: step right, next round |

(Any pair not listed is never reached; send it to n, with → on ▷.)

Trace on **aabb** (accept):

```text
   (q0, [▷]aabb)
⊢M (q1, ▷[a]abb)
⊢M (q2, ▷[d]abb)       mark a
⊢M (q3, ▷d[a]bb)
⊢M (q3, ▷da[b]b)
⊢M (q3, ▷dab[b])
⊢M (q3, ▷dabb[⊔])
⊢M (q4, ▷dab[b])
⊢M (q5, ▷dab[d])       mark b
⊢M (q6, ▷da[b]d)
⊢M (q6, ▷d[a]bd)
⊢M (q6, ▷[d]abd)
⊢M (q1, ▷d[a]bd)       round 2
⊢M (q2, ▷d[d]bd)       mark a
⊢M (q3, ▷dd[b]d)
⊢M (q3, ▷ddb[d])
⊢M (q4, ▷dd[b]d)
⊢M (q5, ▷dd[d]d)       mark b
⊢M (q6, ▷d[d]dd)
⊢M (q1, ▷dd[d]d)
⊢M (y,  ▷dd[d]d)       q1 sees d: accept
```

Trace on **aab** (reject):

```text
   (q0, [▷]aab) ⊢M (q1, ▷[a]ab) ⊢M (q2, ▷[d]ab) ⊢M (q3, ▷d[a]b) ⊢M (q3, ▷da[b])
⊢M (q3, ▷dab[⊔]) ⊢M (q4, ▷da[b]) ⊢M (q5, ▷da[d]) ⊢M (q6, ▷d[a]d) ⊢M (q6, ▷[d]ad)
⊢M (q1, ▷d[a]d) ⊢M (q2, ▷d[d]d) ⊢M (q3, ▷dd[d]) ⊢M (q4, ▷d[d]d) ⊢M (n, ▷d[d]d)
```

The second a finds no b left (q4 sees d), so M rejects. This machine halts on every input, so {aⁿbⁿ} is **decidable** (matches A = {0ᵏ1ᵏ | k ≥ 0} decidable in the Lecture 24 notes). (Simulated and checked against every string over {a, b} up to length 10.)

### Diagonal language Ld is not RE [Lecture 23 p. 2]

Ld = { wᵢ : the TM Mᵢ (represented by wᵢ) does **not** accept wᵢ }.

```text
Suppose some TM M has L(M) = Ld.
M is a TM over {0,1}, so M = Mᵢ for some i.
Ask: is wᵢ in Ld?
 If yes: Mᵢ accepts wᵢ (since L(Mᵢ) = Ld). But wᵢ ∈ Ld means Mᵢ does NOT accept wᵢ. Contradiction.
 If no:  Mᵢ does not accept wᵢ. But by definition, then wᵢ ∈ Ld. Contradiction.
Both answers fail, so the assumed M cannot exist. Ld is not RE.
```

Instructor's illustrations: H₂ "prints hello, world if my input program does **not** print hello, world when run on itself" — feed H₂ its own code: if it prints, it should not; if it doesn't, it should. Party analogy: "a person who shakes hands with everyone who doesn't shake their own hand" cannot exist.

### Halting problem is undecidable — diagonal proof sketch (exam-writable, ~10 lines)

```text
Claim: HALT = {(M, w) : M halts on w} is undecidable.
1. Suppose a TM H decides HALT: H(M, w) = "yes" if M halts on w, "no" otherwise; H always halts.
2. Build a new TM D that takes a machine code ⟨M⟩:
      run H(M, ⟨M⟩);
      if H says "yes" (M halts on its own code) → D loops forever;
      if H says "no"                            → D halts.
3. Run D on its own code ⟨D⟩.
4. If D halts on ⟨D⟩, then H(D, ⟨D⟩) = yes, so D loops forever. Contradiction.
5. If D loops on ⟨D⟩, then H(D, ⟨D⟩) = no, so D halts. Contradiction.
6. Both cases are impossible, so H cannot exist. HALT is undecidable.
7. HALT is still RE: simulate M on w and accept if it halts.
   So HALT is RE but not recursive, and its complement is not RE.
```

Same "do the opposite of yourself on your own code" idea as Ld and H₂.

### Worked reduction 1: Lu ≤ HALT (new write-up of the Lecture 23/25 method)

Lu = {(M, w) : M accepts w} is undecidable [Lecture 23 p. 1]. Show HALT is undecidable by reducing **from Lu** (known hard → new).

```text
Converter: given (M, w), build M′ that on input x:
     run M on x;  if M accepts → accept (halt);  if M rejects → loop forever.
Output (M′, w).  (Building M′ is just text editing, so it always halts.)
Check: M accepts w  ⇒ M′ halts on w.
       M rejects w  ⇒ M′ loops on w.   M loops on w ⇒ M′ loops on w.
So (M, w) ∈ Lu ⇔ (M′, w) ∈ HALT.
If HALT had a decider, "convert then ask it" would decide Lu — contradiction.
Hence HALT is undecidable.
```

### Worked reduction 2: "Does M accept 101?" is undecidable (new; a Rice example done by hand)

```text
Known hard: Lu.  New problem: A101 = {⟨M⟩ : M accepts the string 101}.
Converter: given (M, w), build M″ that on input x:
     ignore x; run M on w; if M accepts w → accept x.
Then L(M″) = Σ* (all strings) if M accepts w, and ∅ otherwise.
So M accepts w ⇔ 101 ∈ L(M″) ⇔ ⟨M″⟩ ∈ A101.   (Lu ≤ A101)
A decider for A101 would decide Lu — contradiction. A101 is undecidable.
```

The same trick (L(M″) is Σ* or ∅) works for "is L(M) empty", "finite", "regular", … — that is the heart of Rice's theorem.

### Compiler version: "Is this line reachable?" (new, from Lecture 25 p. 4)

```text
Given a program P and input x, write:     P(x);        // call P on x
                                           line50: print("done");
line50 is reached ⇔ P halts on x.
A perfect reachability checker would decide HALT — impossible.
So dead-code detection must be conservative: keep code unless it is PROVED unreachable.
```

### Contest 2 answers for this block

| Paper | Q | Answer | One-line reason |
|---|---|---|---|
| Set A | Q2 | A. Tape | tape holds the symbols; state register holds only the state |
| Set A | Sec C | A–2, B–5, C–4, D–3, E–1 | recognizable may loop; C-T thesis = TM models effective computation; halting asks termination; multi-tape same power; decidable halts always |
| Set B | Q2 | A | halting = does the program eventually halt on a given input |
| Set B | Q5 | B | recognizer accepts members, may loop on non-members |
| Set B | Q6 | C | configuration = state + tape contents + head position |
| Set B | Q7 | B | swap accept/reject → complement decidable |
| Set B | Q10 | A | run both recognizers side by side → decider |

## How it is asked

- **Contest 2 Set A (25 marks)**: Section A Q2 (1 mark) — which TM component stores symbols. Section C (5 marks, 1 each) — match five computability concepts (recognizable, Church–Turing, halting problem, multi-tape TM, decidable) with one-line properties. So 6/25 marks from this block, all definitions.
- **Contest 2 Set B (25 marks)**: Section A Q2, Q5, Q6, Q7, Q10 (1 mark each) — halting statement, recognizable definition, configuration, complement of decidable, L and L̄ both recognizable. 5/25 marks.
- Mid-Sem and Contest 1 predate this block; nothing asked there.
- No past question asked to **build** a TM, write a trace, or write a proof. Likely end-sem formats predicted from lecture emphasis (unverified): MCQ / match as above; a short answer "define recognizable vs decidable with one example each"; "trace this TM on input w writing configurations" (the slides spend 4 slides on traces); "state the halting problem and explain why it is undecidable"; "state Rice's theorem and say whether it applies to property X"; "why can't a compiler optimize perfectly / be a perfect static analyser" (3 layers of limits, sound but incomplete).

## Exam recipe

**Trace a TM (configurations)**
1. Write the start configuration (s, ▷w) with the scanned symbol underlined.
2. Look up δ(current state, scanned symbol) in the table.
3. If the result is (p, symbol): replace the scanned symbol, head stays. If (p, ←/→): move the underline one cell; tape unchanged.
4. Write ⊢M and the new configuration on the next line; note the rule used.
5. Stop at a halting state: write "halt; accept" (y / q_accept / h) or "reject" (n). If a configuration repeats with no progress, write "loops forever".
6. Final answer: (s, ▷w) ⊢M\* (halting configuration), plus accept/reject/output.

**Decide/Recognize/Neither classification**
1. Is there an algorithm that always halts with yes/no? → decidable (recursive).
2. Only a "yes" detector (may run forever on no)? → recognizable / RE, not recursive (Lu, HALT).
3. Not even a yes detector? → non-RE (Ld, complement of HALT, complement of Lu).
4. Use the complement table: decidable ⇔ L and L̄ recognizable.

**Halting-problem proof (6 lines)**: assume H decides HALT → build D: "if H(M,⟨M⟩) = halts then loop else halt" → run D on ⟨D⟩ → halts ⇒ loops, loops ⇒ halts → contradiction → no H.

**Reduction proof**
1. Pick a known undecidable P₁ (Lu or HALT).
2. Show an always-halting converter x ↦ f(x).
3. Prove x ∈ P₁ ⇔ f(x) ∈ P₂ (both directions).
4. Conclude: a decider for P₂ would decide P₁ → P₂ undecidable. Write "P₁ ≤ P₂".

**Rice check (3 questions)**
1. Is it about the **language / behaviour** (semantic)? If it is about states, rules or code text → Rice does not apply (usually decidable).
2. Is it **nontrivial** (some TMs yes, some no)?
3. Both yes → undecidable by Rice.

## Traps

- **Looping ≠ rejecting.** A recognizer may never answer on non-members. Fix: say "rejects or loops".
- **Reduction direction backwards.** Showing new ≤ known-hard proves nothing. Fix: always known-hard ≤ new ("put the known problem inside the new one").
- **"Recognizable languages are closed under complement"** — false; swapping fails on loops. Only decidable languages are closed under complement.
- **Multi-tape / NTM "more powerful"** — false. Same computability; only speed differs (O(t²), 2^O(t)).
- **Calling Church–Turing a theorem.** It is a thesis (cannot be proved; "algorithm" is informal).
- **Applying Rice to syntactic questions.** "Does M have 5 states?" is decidable — Rice is only for semantic, nontrivial properties.
- **Thinking undecidable = never solvable for any program.** It means no single algorithm works for **all** programs; specific programs can still be analysed.
- **Writing and moving in one step** in the instructor's table notation. Her δ gives either a symbol to write or a move ← / →, not both. Also on ▷ the only allowed action is → and ▷ is never written.
- **Forgetting the head position in a configuration.** Underline the scanned symbol every line, otherwise the configuration is incomplete.
- **Mixing names:** decidable = recursive; recognizable = recursively enumerable (RE); undecidable = not recursive (includes RE-but-not-recursive **and** non-RE).
- **"Undecidable" vs "intractable"**: register allocation is NP-hard (slow but solvable); halting is undecidable (no algorithm at all).

## Practice

1. Using Example 2 (swap machine), write the full configuration sequence for input ▷abb (head on the first a). What is the final tape?

<details><summary>Answer</summary>

```text
   (q0, ▷[a]bb)
⊢M (q1, ▷[b]bb)     δ(q0,a) = (q1,b)
⊢M (q0, ▷b[b]b)     δ(q1,b) = (q0,→)
⊢M (q1, ▷b[a]b)     δ(q0,b) = (q1,a)
⊢M (q0, ▷ba[b])     δ(q1,a) = (q0,→)
⊢M (q1, ▷ba[a])     δ(q0,b) = (q1,a)
⊢M (q0, ▷baa[⊔])    δ(q1,a) = (q0,→)
⊢M (h,  ▷baa[⊔])    δ(q0,⊔) = (h,⊔)
```

Final tape ▷baa⊔: every a became b and every b became a. 7 steps.

</details>

2. Fill the blanks: (i) A language accepted by a TM that halts on every input is called \_\_\_\_ (also \_\_\_\_). (ii) If L is recognizable and L̄ is recognizable, then L is \_\_\_\_. (iii) If L is RE but not recursive, L̄ is \_\_\_\_.

<details><summary>Answer</summary>

(i) decidable, recursive. (ii) decidable — run both recognizers side by side, one step each; one must accept. (iii) not RE — if L̄ were RE too, L would be decidable.

</details>

3. State the halting problem and prove (sketch) that it is undecidable.

<details><summary>Answer</summary>

Statement: given a TM (program) M and an input w, decide whether M eventually halts on w. HALT = {(M, w) : M halts on w}.

Proof: Suppose a decider H exists. Build D(⟨M⟩): run H(M, ⟨M⟩); if "halts", loop forever; if "loops", halt. Run D on ⟨D⟩. If D halts, H said "halts", so D loops — contradiction. If D loops, H said "loops", so D halts — contradiction. Hence H cannot exist; HALT is undecidable. (It is RE: simulate and accept on halting.)

</details>

4. For each, say whether Rice's theorem shows it undecidable: (a) Is L(M) = ∅? (b) Does M ever write the symbol x on its tape? (c) Does M have more than 10 states? (d) Is L(M) context-free? (e) Is L(M) an RE language?

<details><summary>Answer</summary>

(a) Yes — semantic, nontrivial. (b) Rice does **not** apply as stated: this is about how M runs, not about L(M). (It happens to be undecidable by a separate reduction from HALT, but that is not Rice.) (c) No — syntactic, decidable by counting. (d) Yes — semantic, nontrivial. (e) No — trivial property (every L(M) is RE).

</details>

5. Explain why a compiler cannot remove every piece of dead code, and what it does instead.

<details><summary>Answer</summary>

"Is this line ever reached?" is a semantic, nontrivial property of the program, so by Rice's theorem (or by reduction from HALT: put the line after a call P(x); it is reached iff P halts on x) no algorithm answers it exactly for all programs. Compilers are therefore conservative (sound but incomplete): they remove code only when they can prove it unreachable (e.g. `if (0)` after constant propagation) and keep it when unsure. They miss some dead code but never delete live code.

</details>

6. Match: (A) decider (B) recognizer (C) multi-tape TM (D) Church–Turing thesis (E) Ld — with (1) no TM accepts it (2) halts on every input (3) may loop on non-members (4) any algorithm can be done by a TM (5) same power, O(t²) simulation.

<details><summary>Answer</summary>

A–2, B–3, C–5, D–4, E–1.

</details>

## One-day revision

- **TM** = tape (endless cells, holds input/scratch/answer, ▷ left end, ⊔ blank) + head (one cell; read, write or move) + state register (finite; current step). M = (K, Σ, δ, s, H); δ: (K − H) × Σ → K × (Σ ∪ {←, →}); on ▷ always →; never write ▷.
- **δ(q, σ) = (p, b)**: b a symbol → write it; b = ← / → → move. One step does one of the two.
- **Configuration** = (state, tape, head position), e.g. (q1, ▷bb[a]bba). C₁ ⊢M C₂ = one step; ⊢M\* = zero or more. Start config, halting config, computation chain.
- Mini example (swap machine): (q0, ▷[a]ab) ⊢M (q1, ▷[b]ab) ⊢M (q0, ▷b[a]b) … ⊢M (h, ▷bba[⊔]).
- **Outcomes**: accept, reject (both halt) or loop (never halts). Example 3 loops on ▷aaaa by bouncing between ▷ and the first a; halts at once on a blank.
- **L(M)** = accepted strings; rejected and looped strings are not in L(M).
- **Variants**: multi-tape (O(t²) single-tape simulation) and NTM (2^O(t) deterministic simulation) — same computability.
- **Church–Turing thesis**: anything computable by an algorithm is computable by a TM (a thesis, not a theorem).
- **Decidable (recursive)**: decider halts on all inputs. **Recognizable (RE)**: accepts members, may loop on non-members. **Non-RE**: no TM. Recursive ⊂ RE ⊂ All. Undecidable = not recursive.
- **Complement**: decidable closed (swap accept/reject); RE not closed (loops survive); L and L̄ RE ⇔ L decidable (run side by side); L RE-not-recursive ⇒ L̄ non-RE.
- **Lu** = {(M, w) : M accepts w}, accepted by universal TM U, RE not recursive. **HALT** same status. **Ld** = {wᵢ : Mᵢ does not accept wᵢ}, non-RE (diagonal: is wᵢ ∈ Ld? both answers contradict).
- **Halting proof**: H decides HALT → D does the opposite of H(M,⟨M⟩) → D on ⟨D⟩ contradicts.
- **Reduction P₁ ≤ P₂**: always-halting converter, yes ↦ yes, no ↦ no. P₁ undecidable ⇒ P₂ undecidable; P₁ non-RE ⇒ P₂ non-RE. Direction: known-hard → new. From Ld for non-RE, from Lu for undecidable. Example: Lu ≤ HALT via M′ (accept → halt, reject → loop).
- **Rice**: every nontrivial property of RE languages (semantic) is undecidable. Applies: empty, finite, regular, CF, accepts 101, all palindromes. Not: 5 states, left-move rule (syntactic), "is RE" (trivial).
- **Static analysis**: structural checks decidable (types, lexing, parsing); behavioural checks undecidable (reachability, null, div-by-zero, equivalence). Answer conservatively: false alarms, no missed errors; safe / buggy / don't know.
- **Optimization**: no perfect optimizer; smallest equivalent program undecidable; sound but incomplete. Limits: undecidable, intractable (register allocation = graph colouring, scheduling, instruction selection, superoptimization), missing run-time information. Heuristics, testing, phase-ordering issues (propagate constants before DCE).
- **Exam:** Contest 2 gave this block 6/25 (Set A) and 5/25 (Set B) marks, all definitions: 1-mark MCQs and match-the-column.
- **Exam:** TM trace: start (s, ▷w) with the scanned symbol underlined, one ⊢M line per step noting the rule, end with accept, reject or loops forever.
- **Trap:** Undecidable ≠ intractable: register allocation is NP-hard (slow but solvable); halting is undecidable (no algorithm at all).
- **Trap:** Undecidable means no single algorithm works for all programs; specific programs can still be analysed.

## Two-hour revision

- Components: **tape** stores symbols, **head** reads/writes/moves one cell, **state register** holds current state.
- **Configuration = state + tape contents + head position**; write (q, ▷…[x]…), chain with ⊢M.
- Trace rule: δ(q, σ) = (p, symbol) → write; (p, ←/→) → move. Stop at h / y (accept) or n (reject); repeating forever = loop.
- **Decidable** = halts on every input (recursive). **Recognizable** = may loop on non-members (RE).
- Complement: decidable ⇒ complement decidable; **L and L̄ recognizable ⇒ L decidable**; RE is not closed under complement.
- Multi-tape and NTM: **same computability** as a standard TM. Church–Turing: **effective computation = TM computation**.
- **Halting problem**: does M halt on w? RE but undecidable. Proof: D does the opposite of H on its own code.
- **Reduction**: known-hard ≤ new; converter must always halt and keep yes/no.
- **Rice**: nontrivial semantic property ⇒ undecidable; syntactic or trivial ⇒ Rice says nothing.
- Compilers: perfect static analysis and perfect optimization are impossible → conservative, sound but incomplete.
- **Exam:** Classify: always-halting yes/no algorithm → decidable; only a yes detector → RE (Lu, HALT); not even that → non-RE (Ld).
- **Trap:** Church–Turing is a thesis, not a theorem: "algorithm" is informal, so it cannot be proved.
- **Trap:** Underline the scanned symbol on every configuration line, or the configuration is incomplete.

## Thirty-minute revision

- Tape stores symbols; configuration = state + tape + head position.
- Run outcomes: accept, reject, loop. Loop is not reject.
- Decidable = always halts (recursive); recognizable = may loop on non-members (RE).
- L decidable ⇒ L̄ decidable. L and L̄ both recognizable ⇒ L decidable.
- Multi-tape and nondeterministic TMs: same power as a standard TM.
- Church–Turing: anything an algorithm can do, a TM can do.
- Halting problem: does program M halt on input w? Undecidable (but RE).
- Reduction: known-hard ≤ new problem, never the reverse.
- Rice: every nontrivial property of what a TM accepts is undecidable; syntax questions (state count) are not covered.
- So compilers analyse and optimize conservatively: sound but incomplete.
- **Exam:** Likely short answer (predicted): define recognizable vs decidable with one example each.
- **Trap:** Recognizable languages are not closed under complement: swapping accept/reject fails on loops.
