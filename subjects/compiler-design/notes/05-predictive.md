# 05 · Predictive parsing (top-down)

> Sources: Lecture 10 (file "Lecture 15.pptx", Top-Down Parsing, pp. 1–26), Lecture 11 (file "Lec16.pptx", dangling else and error recovery, pp. 2–8), Lecture 12 (file "Lecture 18.pptx", operator precedence and associativity, pp. 1–9), The Compiler Notebook §2.5 and §§2.10–2.15, Re-Mid Set B Q1, Contest 1 Q1.
> Exam weight evidence: none of the five supplied papers asks for an LL(1) table directly. Re-Mid Set B Q1 (10 marks) hands you a **left-factored dangling-else grammar** and its **FOLLOW sets**, then asks for an SLR table, so FOLLOW and left factoring are already being used as tools. Contest 1 Q1 (5 marks) proves that the left-recursive grammar `S → XY, X → XX | a, Y → YY | b` is ambiguous. The lecture index gives this block three lectures (17, 22, 24 Sept), so expect a written LL(1) question (left recursion → left factor → FIRST/FOLLOW → table → trace) worth roughly 5–10 marks. Final paper weights are unknown.

## Big picture

After the lexer turns source code into tokens, the **parser** checks whether that row of tokens obeys the grammar, and builds the parse tree. A **top-down** parser starts from the start symbol (the root of the tree) and grows the tree downwards until the leaves spell the input. It always expands the leftmost non-terminal first, so it builds a **leftmost derivation** [Lecture 10 p. 1]. A **predictive** parser is a top-down parser that never has to guess and go back: by peeking at just **one** next token (the *lookahead*) it knows which rule to use. To make that possible we (1) remove left recursion, (2) left-factor, (3) compute FIRST and FOLLOW, (4) fill an LL(1) table and check it has no clashes [Lecture 10 p. 3].

> **Analogy:** A railway enquiry counter with a chart on the wall. Row = which train you want (non-terminal), column = which ticket the passenger shows next (lookahead token). The clerk never has to "try" a route and come back; one glance at the chart says exactly which platform (rule) to send you to. If a chart cell lists two platforms, the chart is useless — that is a *conflict*.

> **Yaad rakho:** Top-down = upar se neeche, leftmost derivation, ek token aage dekh ke rule chuno.

## Concepts

### Recursive descent — non-terminal to procedure mapping

**Plain meaning.** Write the parser as a set of small functions, **one function per non-terminal**. Inside a function, walk through the right-hand side of the rule: a **terminal** means "check the current token is this, then move to the next token"; a **non-terminal** means "call its function".

**Tiny example (instructor's).** `A → aBb` (only rule for A) [Lecture 10 p. 5]:

```text
proc A {
   - match the current token with a, and move to the next token;
   - call 'B';
   - match the current token with b, and move to the next token;
}
```

With two alternatives `A → aBb | bAB`, the procedure **looks at the current token to choose** [Lecture 10 p. 6]:

```text
proc A {
   case of the current token {
     'a': - match a, move to next token;  - call 'B';  - match b, move to next token;
     'b': - match b, move to next token;  - call 'A';  - call 'B';
   }
}
```

**When to use an ε-rule?** For `A → aA | bB | ε`: if the current token is neither `a` nor `b`, apply `A → ε` (return without reading anything). The most correct test: apply the ε-rule when the current token is in **FOLLOW(A)** [Lecture 10 p. 7].

**Exam name.** *Recursive predictive parsing* = recursive descent **without** backtracking. The call tree of the functions is exactly the parse tree [Notebook §2.12].

> **Exam tip:** When asked to "write the recursive-descent procedure", write one `proc` per non-terminal, use `case of the current token`, and put the ε-alternative under "tokens in FOLLOW(A)".

### Token consumption and backtracking

**Plain meaning.** *Consuming* a token = matching it and moving the input pointer forward by one. *Backtracking* = if a chosen rule fails later, **rewind the input pointer** to where you were and try the next alternative.

**Instructor's example** [Lecture 10 p. 2]: `S → aBc`, `B → bc | b`, input `abc`.

```text
Try 1:        S                     Try 2:        S
          /   |   \                           /   |   \
         a    B    c                         a    B    c
             / \                                  |
            b   c                                 b
  B used "bc" → S now needs c,           rewind to just after a,
  but input is finished → FAILS,         B uses "b" → S matches c → success
  backtrack
```

**Exam facts** [Lecture 10 p. 1]: recursive descent with backtracking is general but **not efficient** (can take exponential time) and not widely used. **Predictive parsing** needs **no backtracking**, is efficient, but needs an **LL(1) grammar**. The non-recursive (table-driven) predictive parser is also called the **LL(1) parser**.

### Direct left recursion & Indirect left recursion

**Plain meaning.** A rule is *left recursive* when a non-terminal can produce a string that **starts with itself again**. A top-down parser expanding it calls itself forever without reading any token.

> **Analogy:** A shopkeeper says "ask me again before I answer". You ask, he says the same thing — forever. No input is ever consumed.

```text
int E(void) {
    E();          /* E → E + T: E calls E before reading anything */
    match('+');   /* never reached: infinite recursion */
    T();
}
```
[Notebook §2.10]

**Exam definitions.**
- **Direct (immediate)** left recursion: a rule of the form `A → A α`. Example: `E → E + T | T`.
- **Indirect** left recursion: no rule starts with its own left side, but after **several** steps it comes back: `A ⇒⁺ A α`. Example: `S → A a | b`, `A → S c | d`, because `S ⇒ A a ⇒ S c a` [Notebook §2.10].

**Why it matters for LL(1):** a left-recursive grammar is **never** LL(1). For `A → Aα | β`, every terminal in FIRST(β) is also in FIRST(Aα), because `Aα ⇒ βα` — two rules land in the same table cell [Lecture 10 p. 25].

### Left recursion elimination algorithm

**Plain meaning.** `A → Aα | β` makes the strings β, βα, βαα, … — "one β, then any number of α's". Generate the same strings from left to right: first the β, then a new non-terminal A′ ("the rest") that produces zero or more α's.

**Formula (memorise).**

```text
A → A α | β            becomes      A  → β A′
                                    A′ → α A′ | ε

General:  A → A α1 | A α2 | … | A αm | β1 | β2 | … | βn     (no β starts with A)
          A  → β1 A′ | β2 A′ | … | βn A′
          A′ → α1 A′ | α2 A′ | … | αm A′ | ε
```

**Classic example** [Notebook §2.10, used as the instructor's LL(1) grammar in Lecture 10 p. 13]:

| Before | After |
|---|---|
| `E → E + T | T` (α = `+ T`, β = `T`) | `E → T E′`, `E′ → + T E′ | ε` |
| `T → T * F | F` (α = `* F`, β = `F`) | `T → F T′`, `T′ → * F T′ | ε` |
| `F → ( E ) | id` (no left recursion) | `F → ( E ) | id` |

**Indirect left recursion — algorithm** [Notebook §2.10]:
1. Put the non-terminals in an order A1, A2, …, An.
2. For each Ai in order: for every earlier Aj (j < i), replace each rule `Ai → Aj γ` by `Ai → δ1 γ | δ2 γ | …` where `Aj → δ1 | δ2 | …` are Aj's current rules.
3. Then remove **direct** left recursion from Ai with the formula.

(The algorithm is guaranteed only when the grammar has no ε-rules and no cycles `A ⇒⁺ A`.)

> **Yaad rakho:** "β pehle, α baad mein, A′ ke saath; A′ ke end mein ε zaroor."

### Left factoring

**Plain meaning.** If two alternatives **begin with the same symbols**, one token of lookahead cannot choose between them. So pull the common beginning out and **delay the decision** until after it.

> **Analogy:** Two bus routes share the first five stops. Don't decide at the depot; board, ride the shared stops, and choose at the fork.

**Formula** [Notebook §2.11]:

```text
A → α β1 | α β2 | γ      becomes     A  → α A′ | γ
                                     A′ → β1 | β2
```
α = **longest** common prefix. Repeat until no two alternatives of any non-terminal share a prefix.

**Example** — the if-statement:

```text
stmt → if expr then stmt else stmt | if expr then stmt
   ⇓  (α = if expr then stmt)
stmt      → if expr then stmt else_part
else_part → else stmt | ε
```

**Two-step example** [Notebook §2.11]: `A → a d | a | a b | a b c | b`

```text
Step 1 (factor a):  A → a A′ | b         A′ → d | ε | b | b c
Step 2 (factor b):  A′ → d | ε | b A″    A″ → ε | c
```

**Past-paper link:** Re-Mid Set B Q1 states "Using left factoring, we restate these rules": `O → if cond matched else open | if cond statement` became `O → i T`, `T → M e O | S` [Re-Mid B p. 1].

> **Exam tip:** The instructor's order is **eliminate left recursion → left factor → check LL(1)**, and she warns there is "no 100% guarantee" the result is LL(1) [Lecture 10 p. 3].

### FIRST set & FOLLOW set

**Plain meaning.**
- **FIRST(α)** = the set of terminals that can appear as the **first** token of something α produces. If α can produce nothing at all (ε), ε is also in FIRST(α) [Lecture 10 p. 15].
- **FOLLOW(A)** = the set of terminals that can appear **immediately after** A in some sentential form derived from the start symbol. `$` (end of input) is in FOLLOW(A) if A can be the last thing [Lecture 10 p. 15].

> **Analogy:** FIRST = "which words can start this kind of sentence". FOLLOW = "which words can come right after this word" (after "the" comes a noun or adjective, never a verb).

**FIRST rules** [Lecture 10 p. 16]:
1. X terminal → FIRST(X) = {X}.
2. `X → ε` is a rule → ε ∈ FIRST(X).
3. `X → Y1 Y2 … Yn` → add FIRST(Y1) − ε. If Y1 can give ε, also add FIRST(Y2) − ε, and so on. If **all** Y1…Yn can give ε, add ε.
4. FIRST of a string `Y1Y2…Yn` is computed exactly like rule 3.

**FOLLOW rules** [Lecture 10 p. 18]:
1. S is the start symbol → `$` ∈ FOLLOW(S).
2. `A → α B β` → everything in FIRST(β) **except ε** goes into FOLLOW(B).
3. `A → α B`, **or** `A → α B β` with ε ∈ FIRST(β) → everything in FOLLOW(A) goes into FOLLOW(B).
4. Repeat until nothing more can be added.

**Instructor's results for the expression grammar** [Lecture 10 pp. 17, 19] (verified by script):

| Non-terminal | FIRST | FOLLOW |
|---|---|---|
| E | { (, id } | { $, ) } |
| E′ | { +, ε } | { $, ) } |
| T | { (, id } | { +, ), $ } |
| T′ | { *, ε } | { +, ), $ } |
| F | { (, id } | { +, *, ), $ } |

### ε-production impact on FIRST and FOLLOW

**Plain meaning.** An ε-production lets a symbol "vanish". A symbol that can vanish is called **nullable**. Nullable symbols change three things:

1. **FIRST passes through them.** In `FIRST(Y1 Y2 …)`, if Y1 is nullable you must keep looking at Y2. Example: `S → A B`, `A → a A | ε`, `B → b B | c` gives FIRST(S) = {a, b, c} (new example, verified).
2. **FOLLOW passes through them.** In `A → α B β`, if β is nullable, FOLLOW(A) is added to FOLLOW(B). This is "the step most students forget" [Notebook §2.13].
3. **The ε-rule is placed using FOLLOW, not FIRST.** `A → ε` goes in row A under every terminal of FOLLOW(A) [Lecture 10 p. 20].

**Chain-of-ε example** [Notebook §2.13]: `S → a B D h`, `B → c C`, `C → b C | ε`, `D → E F`, `E → g | ε`, `F → f | ε`.

| NT | FIRST | FOLLOW | Why (FOLLOW) |
|---|---|---|---|
| S | {a} | {$} | start symbol |
| B | {c} | {g, f, h} | B is followed by D h; FIRST(D) = {g, f, ε}; D vanishes, so h too |
| C | {b, ε} | {g, f, h} | C ends `B → c C`, so FOLLOW(B) |
| D | {g, f, ε} | {h} | D followed by h |
| E | {g, ε} | {f, h} | E followed by F (f); F vanishes, so FOLLOW(D) = h |
| F | {f, ε} | {h} | F ends `D → E F`, so FOLLOW(D) |

> **Yaad rakho:** ε kabhi FOLLOW mein nahi; $ kabhi FIRST mein nahi.

### LL(1) grammar conditions

**Plain meaning.** LL(1) = **L**eft-to-right scan of the input, **L**eftmost derivation, **1** token of lookahead [Lecture 10 p. 22]. A grammar is LL(1) if its parsing table has **no multiply-defined entries** (no cell with two rules).

**Exam conditions** — for every pair of different rules `A → α` and `A → β` [Lecture 10 p. 23]:
1. α and β cannot both derive strings starting with the **same terminal** (FIRST(α) ∩ FIRST(β) = ∅).
2. **At most one** of α and β can derive ε.
3. If β can derive ε, then α cannot derive any string starting with a terminal in **FOLLOW(A)** (FIRST(α) ∩ FOLLOW(A) = ∅).

**Quick no-go facts** [Lecture 10 p. 25]: a grammar that is **left recursive**, **not left factored**, or **ambiguous** cannot be LL(1). Removing left recursion and left factoring is *necessary* but *not sufficient*.

### Parsing table construction from FIRST and FOLLOW

**Plain meaning.** Make a grid M[A, a]: one **row per non-terminal**, one **column per terminal plus `$`**. Each cell holds the rule to use when A is on top of the stack and a is the lookahead [Lecture 10 p. 9].

**Algorithm** [Lecture 10 p. 20]. For each rule `A → α`:
1. For each terminal a in FIRST(α): put `A → α` in M[A, a].
2. If ε ∈ FIRST(α): for each terminal b in FOLLOW(A), put `A → α` in M[A, b].
3. If ε ∈ FIRST(α) and `$` ∈ FOLLOW(A): put `A → α` in M[A, $].
4. Every other cell is an **error** entry.

> **Analogy:** Filling a timetable: each rule is a class; FIRST tells you which periods it occupies; an "empty" class (ε) is put into the periods given by FOLLOW.

### Table conflict detection

**Plain meaning.** A **conflict** = a cell that receives **two** rules. Then the parser cannot decide, so the grammar is **not LL(1)**. Always *state the cell* (e.g. "M[E, e] has two entries") when you justify.

Two kinds (named in the Notebook §2.14):

| Conflict | Example | Cell |
|---|---|---|
| FIRST/FIRST | `S → i E t S | i E t S e S` (not left-factored) | M[S, i] |
| FIRST/FOLLOW | `S → A a`, `A → a | ε` — FOLLOW(A) = {a} = FIRST(a) | M[A, a] gets `A → a` and `A → ε` |

**Instructor's conflict** [Lecture 10 p. 24; Lecture 11 p. 2]: `S → iCtSE | a`, `E → eS | ε`, `C → b` — **M[E, e]** holds both `E → eS` and `E → ε`. "Problem: ambiguity."

**What to do** [Lecture 10 p. 25]: if not already done, eliminate left recursion; left factor; if the new table still has multiply-defined entries, the grammar is ambiguous or inherently not LL(1). There is no universal rule to make a grammar LL(1).

### Operator precedence encoding in grammar

**Plain meaning.** *Precedence* = which operator "binds tighter" (is done first). In `2 + 3 * 4`, `*` has higher precedence, so the answer is 14, not 20. A grammar fixes precedence by using **one non-terminal per precedence level**: **lower** precedence near the **start symbol**, **higher** precedence **deeper** in the tree [Notebook §2.5].

```text
E → E + T | T      (+ : lowest precedence, nearest the top)
T → T * F | F      (* : higher precedence, one level deeper)
F → ( E ) | id     (brackets and identifiers bind tightest)
```

Deeper in the tree = evaluated first = higher precedence. The ambiguous version `E → E + E | E * E | ( E ) | id` gives two trees for `id + id * id` and so is never LL(1).

**Instructor's slide (operator-precedence relations)** [Lecture 12 p. 8]: if θ1 has higher precedence than θ2, then `θ1 ·> θ2` and `θ2 <· θ1`. Example from the table on p. 9: `* ·> +` and `+ <· *`.

> **Analogy:** BODMAS written into the grammar's floors: + lives on the ground floor, * on the first floor, brackets and ids on the top floor. You must climb to the top floor before you can come down to finish.

### Left associativity vs. right associativity rules

**Plain meaning.** *Associativity* decides grouping when the **same** operator (or operators of equal precedence) repeats. `8 − 3 − 2`: left-associative gives `(8 − 3) − 2 = 3`; right-associative gives `8 − (3 − 2) = 7`. `−`, `+`, `*`, `/` are left-associative; `^` (power) and assignment `=` are right-associative.

**In a grammar** [Notebook §2.5]:
- **Left-recursive** rule `E → E + T` ⇒ **left**-associative (tree leans left).
- **Right-recursive** rule `F → P ^ F` ⇒ **right**-associative (tree leans right).

For LL(1) we must remove left recursion. The rewritten grammar `E′ → + T E′ | ε` builds a right-leaning tree, but the parser still evaluates left to right by passing the value computed so far into E′ (Notebook §2.12 calculator: `8-3-2` prints 3). A right-recursive rule like `F → P ^ F | P` only needs left factoring: `F → P F′`, `F′ → ^ F | ε` (new example, verified LL(1)).

**Instructor's precedence-relation rule** [Lecture 12 p. 8]: for θ1, θ2 of **equal** precedence:
- left-associative → `θ1 ·> θ2` **and** `θ2 ·> θ1` (e.g. `+ ·> +`, `+ ·> −`, `− ·> +`)
- right-associative → `θ1 <· θ2` **and** `θ2 <· θ1` (e.g. `^ <· ^`)

> **Yaad rakho:** Left recursion → left associative. Right recursion → right associative. Same operator, left-assoc → "·>" (reduce first); right-assoc → "<·" (wait, shift more).

### Dangling-else: ambiguity source, resolution strategies

**Plain meaning.** In `if E1 then if E2 then S1 else S2`, the single `else` could belong to the inner `if` or the outer `if`. Two parse trees for one string ⇒ the grammar is **ambiguous** [Notebook §2.5].

```text
Tree 1 (else → inner if, what C/Java choose):   if E1 then [ if E2 then S1 else S2 ]
Tree 2 (else → outer if):                        if E1 then [ if E2 then S1 ] else S2
```

**How it shows in LL(1)** [Lecture 10 p. 24; Lecture 11 p. 2]: in `S → iCtSE | a`, `E → eS | ε`, `C → b` (i = if, t = then, e = else, C = condition, E = else-part), FOLLOW(E) = {$, e}, so M[E, e] gets both `E → eS` and `E → ε`.

**Resolution strategies** [Lecture 11 p. 3]:
1. **Prefer the non-ε alternative**: on seeing `else`, always choose `E → e S` (else binds to the nearest unmatched if). This is what real tools do — same convention as yacc's default "shift over reduce".
2. **Grammar transformation**: separate matched and unmatched statements:
   ```text
   stmt          → matchedstmt | unmatchedstmt
   matchedstmt   → if expr then matchedstmt else matchedstmt | otherstmts
   unmatchedstmt → if expr then stmt
                 | if expr then matchedstmt else unmatchedstmt
   ```
3. **Explicit delimiters (language design)**: force `endif` or braces `{ … }` (Ada, Swift, Go), removing the ambiguity from the syntax.

**Past-paper link:** Re-Mid Set B Q1 uses exactly strategy 2 (matched/open). That grammar is unambiguous but still **not LL(1)** (M[S, i] gets both `S → M` and `S → O`); it *is* SLR(1), which is why the paper asks for an SLR table.

### Predictive parser: driver loop, error recovery

**Parts** [Lecture 10 pp. 8–9]: an **input buffer** ending in `$`; a **stack** of grammar symbols with `$` at the bottom, initially `$S` (S on top); the **parsing table** M[A, a]; the **output** = the rules used, in order (a leftmost derivation). Stack is written with its **top on the right**.

**Driver loop** — X = top of stack, a = current input symbol [Lecture 10 p. 10]:
1. X = a = `$` → **halt, accept** (successful completion).
2. X = a ≠ `$` (same terminal) → **pop X, advance input** ("match").
3. X is a non-terminal → look at M[X, a]. If it holds `X → Y1 Y2 … Yk`: **pop X, push Yk, …, Y2, Y1** (reverse order, so Y1 is on top) and **output** the rule.
4. Anything else → **error** (empty cell, or terminal on top ≠ a).

**Error detection** [Lecture 11 p. 4]: terminal on top does not match input; or M[A, a] is empty.

**Panic-mode recovery** [Lecture 11 p. 5]: synchronising set of A = FOLLOW(A); empty cells in A's row are "synch".
- **Blank entry, non-terminal A on top:** skip input symbols until one in FOLLOW(A) appears, then **pop A** and continue (A is treated as finished).
- **Terminal on top doesn't match:** **pop** the terminal and report "**missing X, inserted**".

**Phrase-level recovery** [Lecture 11 p. 8]: each empty cell points to its own error routine that may change, insert or delete input symbols, issue a message, and pop the stack. More precise messages, but every blank cell needs a routine, and a careless one can loop forever.

> **Analogy:** Panic mode = you lose your place while reading aloud in class, so you skip ahead to the next full stop and carry on.

## Worked examples

### Example 1 — LL(1) table and trace for `S → aBa`, `B → bB | ε`, input `abba` [Lecture 10 pp. 11–12]

**FIRST/FOLLOW** (verified): FIRST(S) = {a}, FIRST(B) = {b, ε}; FOLLOW(S) = {$}, FOLLOW(B) = {a}.

**Table:**

| | a | b | $ |
|---|---|---|---|
| S | S → aBa | | |
| B | B → ε | B → bB | |

`B → ε` sits under `a` because FOLLOW(B) = {a}.

**Trace** (stack top on the right):

| Stack | Input | Output |
|---|---|---|
| $S | abba$ | S → aBa |
| $aBa | abba$ | match a |
| $aB | bba$ | B → bB |
| $aBb | bba$ | match b |
| $aB | ba$ | B → bB |
| $aBb | ba$ | match b |
| $aB | a$ | B → ε |
| $a | a$ | match a |
| $ | $ | accept, successful completion |

**Outputs** S → aBa, B → bB, B → bB, B → ε give the leftmost derivation `S ⇒ aBa ⇒ abBa ⇒ abbBa ⇒ abba`.

```text
            S
        /   |   \
       a    B    a
          /   \
         b     B
             /   \
            b     B
                  |
                  ε
```

### Example 2 — the expression grammar end to end [Lecture 10 pp. 13–21; Notebook §§2.10, 2.13, 2.14]

**Step 1 — Eliminate left recursion** from `E → E + T | T`, `T → T * F | F`, `F → ( E ) | id`:

```text
E  → T E′
E′ → + T E′ | ε
T  → F T′
T′ → * F T′ | ε
F  → ( E ) | id
```

**Step 2 — Left factoring:** no two alternatives share a prefix; nothing to do.

**Step 3 — FIRST** (bottom-up) [Lecture 10 p. 17]:
- FIRST(F) = { (, id } — both rules start with terminals.
- FIRST(T′) = { *, ε }.
- FIRST(T) = FIRST(F T′) = FIRST(F) = { (, id } — F cannot vanish, so stop.
- FIRST(E′) = { +, ε }.
- FIRST(E) = FIRST(T E′) = FIRST(T) = { (, id }.
- Right sides: FIRST(TE′) = {(, id}, FIRST(+TE′) = {+}, FIRST(FT′) = {(, id}, FIRST(\*FT′) = {\*}, FIRST((E)) = {(}, FIRST(id) = {id}, FIRST(ε) = {ε}.

**Step 4 — FOLLOW** [Lecture 10 p. 19]:

| Set | Where it comes from | Result |
|---|---|---|
| FOLLOW(E) | start symbol → $; in `F → ( E )`, E is followed by `)` | { $, ) } |
| FOLLOW(E′) | E′ at the end of `E → T E′` ⇒ FOLLOW(E) | { $, ) } |
| FOLLOW(T) | in `E → T E′`: FIRST(E′) − ε = {+}; E′ can vanish ⇒ add FOLLOW(E) | { +, ), $ } |
| FOLLOW(T′) | T′ at the end of `T → F T′` ⇒ FOLLOW(T) | { +, ), $ } |
| FOLLOW(F) | in `T → F T′`: FIRST(T′) − ε = {*}; T′ can vanish ⇒ add FOLLOW(T) | { +, *, ), $ } |

**Step 5 — Place each rule** [Lecture 10 p. 21]:

| Rule | FIRST(right side) | Goes into |
|---|---|---|
| E → TE′ | {(, id} | M[E, (], M[E, id] |
| E′ → +TE′ | {+} | M[E′, +] |
| E′ → ε | {ε} → use FOLLOW(E′) = {$, )} | M[E′, $], M[E′, )] |
| T → FT′ | {(, id} | M[T, (], M[T, id] |
| T′ → *FT′ | {*} | M[T′, *] |
| T′ → ε | {ε} → use FOLLOW(T′) = {$, ), +} | M[T′, $], M[T′, )], M[T′, +] |
| F → (E) | {(} | M[F, (] |
| F → id | {id} | M[F, id] |

**Step 6 — The table** [Lecture 10 p. 13] (verified):

| | id | + | * | ( | ) | $ |
|---|---|---|---|---|---|---|
| E | E → TE′ | | | E → TE′ | | |
| E′ | | E′ → +TE′ | | | E′ → ε | E′ → ε |
| T | T → FT′ | | | T → FT′ | | |
| T′ | | T′ → ε | T′ → *FT′ | | T′ → ε | T′ → ε |
| F | F → id | | | F → (E) | | |

No cell has two rules ⇒ the grammar **is LL(1)**.

**Step 7 — Trace `id+id`** [Lecture 10 p. 14]:

| Stack | Input | Output |
|---|---|---|
| $E | id+id$ | E → TE′ |
| $E′T | id+id$ | T → FT′ |
| $E′T′F | id+id$ | F → id |
| $E′T′id | id+id$ | match id |
| $E′T′ | +id$ | T′ → ε |
| $E′ | +id$ | E′ → +TE′ |
| $E′T+ | +id$ | match + |
| $E′T | id$ | T → FT′ |
| $E′T′F | id$ | F → id |
| $E′T′id | id$ | match id |
| $E′T′ | $ | T′ → ε |
| $E′ | $ | E′ → ε |
| $ | $ | accept |

**Longer trace `id+id*id`** (Notebook §2.14, verified): after `match +` and `T → FT′`, `F → id`, `match id`, the stack is `$E′T′` with input `*id$`; M[T′, *] = `T′ → *FT′` → stack `$E′T′F*` → match `*` → `F → id` → match id → `T′ → ε` → `E′ → ε` → accept (17 rows in all).

### Example 3 — a grammar that is not LL(1): the dangling else [Lecture 10 p. 24; Lecture 11 p. 2]

`S → iCtSE | a`, `E → eS | ε`, `C → b`

- FIRST(iCtSE) = {i}, FIRST(a) = {a}, FIRST(eS) = {e}, FIRST(ε) = {ε}, FIRST(b) = {b}.
- FOLLOW(S) = {$, e} (S is the start; S is followed by E whose FIRST has e and which can vanish, so FOLLOW(S) ⊆ FOLLOW(E) and FOLLOW(E) ⊆ FOLLOW(S)), FOLLOW(E) = {$, e}, FOLLOW(C) = {t}.

| | a | b | e | i | t | $ |
|---|---|---|---|---|---|---|
| S | S → a | | | S → iCtSE | | |
| E | | | E → eS<br>E → ε | | | E → ε |
| C | | C → b | | | | |

Two production rules for **M[E, e]** ⇒ **not LL(1)**. Problem: ambiguity (dangling else). Fix in practice: always choose `E → eS` [Lecture 11 p. 3].

### Example 4 — panic-mode recovery, missing terminal [Lecture 11 p. 6]

Grammar `S → AbS | e | ε`, `A → a | cAd`; FOLLOW(S) = {$}, FOLLOW(A) = {b, d}. Input `aab`.

| Stack | Input | Output |
|---|---|---|
| $S | aab$ | S → AbS |
| $SbA | aab$ | A → a |
| $Sba | aab$ | match a |
| $Sb | ab$ | Error: missing b, inserted |
| $S | ab$ | S → AbS |
| $SbA | ab$ | A → a |
| $Sba | ab$ | match a |
| $Sb | b$ | match b |
| $S | $ | S → ε |
| $ | $ | accept |

### Example 5 — panic-mode recovery, skipping to a sync token [Lecture 11 p. 7]

Same grammar, input `ceadb`.

| Stack | Input | Output |
|---|---|---|
| $S | ceadb$ | S → AbS |
| $SbA | ceadb$ | A → cAd |
| $SbdAc | ceadb$ | match c |
| $SbdA | eadb$ | Error: unexpected e (illegal A) — skip e, a (remove all input tokens until first b or d); pop A |
| $Sbd | db$ | match d |
| $Sb | b$ | match b |
| $S | $ | S → ε |
| $ | $ | accept |

### Example 6 — indirect left recursion [Notebook §2.10]

`S → A a | b`, `A → A c | S d | f`, order S, A.

| Step | Work |
|---|---|
| i = 1 (S) | Nothing earlier to substitute; `S → A a | b` has no direct left recursion. Unchanged. |
| i = 2 (A), substitute S | `A → S d` becomes `A → A a d | b d`. Now `A → A c | A a d | b d | f`. |
| i = 2 (A), remove direct | α1 = c, α2 = a d; β1 = b d, β2 = f. |
| Result | `S → A a | b`; `A → b d A′ | f A′`; `A′ → c A′ | a d A′ | ε` |

### Example 7 — full question: `S → ( L ) | a`, `L → L , S | S` [Notebook §2.16, written question 1]

(i) `L → L , S | S` has α = `, S`, β = `S` ⇒ `L → S L′`, `L′ → , S L′ | ε`.

(ii) FIRST(S) = {(, a}, FIRST(L) = {(, a}, FIRST(L′) = {,, ε}. FOLLOW(S) = {$, ,, )}, FOLLOW(L) = {)}, FOLLOW(L′) = {)} (verified).

(iii)

| | ( | ) | a | , | $ |
|---|---|---|---|---|---|
| S | S → (L) | | S → a | | |
| L | L → SL′ | | L → SL′ | | |
| L′ | | L′ → ε | | L′ → ,SL′ | |

No conflicts ⇒ LL(1).

(iv) Trace `(a,a)`:

| Stack | Input | Output |
|---|---|---|
| $S | (a,a)$ | S → (L) |
| $)L( | (a,a)$ | match ( |
| $)L | a,a)$ | L → SL′ |
| $)L′S | a,a)$ | S → a |
| $)L′a | a,a)$ | match a |
| $)L′ | ,a)$ | L′ → ,SL′ |
| $)L′S, | ,a)$ | match , |
| $)L′S | a)$ | S → a |
| $)L′a | a)$ | match a |
| $)L′ | )$ | L′ → ε |
| $) | )$ | match ) |
| $ | $ | accept |

## How it is asked

- **No direct LL(1) question in the supplied papers.** Contest 1 (15 marks), Mid-Sem Set A (15), Re-Mid Set B (15) and the two Contest 2 forms (25, mostly MCQ on later blocks) contain no "build the LL(1) table" question. The final paper's mix is unknown.
- **Re-Mid Set B Q1 (10 marks)** uses this block's tools: it shows the matched/open dangling-else grammar, says "Using left factoring, we restate these rules as follows", and **gives FOLLOW(S) = {$}, FOLLOW(M) = {e, $}, FOLLOW(O) = {$}, FOLLOW(T) = {$}**. A future paper could just as easily ask you to *compute* those FOLLOW sets (they check out by script) or to show the grammar is not LL(1).
- **Contest 1 Q1 (5 marks)**: "Prove that the following grammar is ambiguous: S → XY, X → XX | a, Y → YY | b". Same grammar is a natural left-recursion question.
- **Style to expect** (from the lecture emphasis and the Notebook's exam-length question): "For grammar G: (i) remove left recursion, (ii) left factor, (iii) compute FIRST and FOLLOW, (iv) construct the LL(1) table, (v) is G LL(1)? justify, (vi) parse the string w showing stack, input and output." Short theory parts: define LL(1), state the three LL(1) conditions, explain dangling else and its resolutions, panic vs phrase-level recovery.
- The instructor's justification style (from both Mid-Sem papers): "From the table, justify …" — name the cell that is or is not multiply defined.

## Exam recipe

**A. Eliminate direct left recursion**
1. Group A's rules: those starting with A (`A α1 … A αm`) and the rest (`β1 … βn`).
2. Write `A → β1 A′ | … | βn A′`.
3. Write `A′ → α1 A′ | … | αm A′ | ε`.

**B. Eliminate indirect left recursion**
1. Order the non-terminals A1 … An.
2. For each Ai, substitute every earlier Aj that starts a rule of Ai.
3. Remove direct left recursion from Ai. Write a step table.

**C. Left factor**
1. For each non-terminal, find alternatives with a common prefix α (longest).
2. `A → α A′ | (others)`, `A′ → (the leftover tails, ε if a tail is empty)`.
3. Repeat until no shared prefix remains.

**D. FIRST**
1. Terminals: FIRST = itself.
2. Work bottom-up from non-terminals whose rules start with terminals.
3. For `X → Y1Y2…`: take FIRST(Y1) − ε; move to Y2 only if Y1 is nullable; add ε only if all are nullable.
4. Also list FIRST of every right-hand side (you need these for the table).

**E. FOLLOW**
1. Put `$` in FOLLOW(start).
2. Scan every right side; for each non-terminal B, look at what is right after it (β): add FIRST(β) − ε.
3. If B is last, or β is nullable, add FOLLOW(left side).
4. Repeat until nothing changes. Never put ε in FOLLOW.

**F. LL(1) table**
1. Rows = non-terminals, columns = terminals + `$`.
2. `A → α`: put under each terminal of FIRST(α).
3. If α is ε (or nullable): put under each symbol of FOLLOW(A), including `$`.
4. Blank = error. Any cell with 2 rules ⇒ "not LL(1), conflict at M[A, a]".

**G. Trace (stack | input | output)**
1. Start: stack `$S`, input `w$`.
2. Non-terminal on top: write the rule from M[top, lookahead]; replace top by the right side **reversed**.
3. Terminal on top = lookahead: write "match a", pop, advance.
4. `$` and `$`: write "accept". Empty cell / mismatch: write "error".

**H. Panic-mode recovery**
1. Empty M[A, a]: skip input until a token in FOLLOW(A); pop A.
2. Terminal mismatch: pop it, report "missing X, inserted".

## Traps

- **Forgetting the ε in A′.** `A′ → α A′` without `| ε` never stops. Fix: always end A′ with `| ε`.
- **Putting β after A′** (`A → A′ β`). Fix: β goes first, then A′: `A → β A′`.
- **Putting ε in a FOLLOW set or $ in a FIRST set.** Fix: ε lives only in FIRST; `$` lives only in FOLLOW.
- **Stopping FOLLOW too early when the rest can vanish.** In `E → T E′`, FOLLOW(T) needs both FIRST(E′) − ε = {+} **and** FOLLOW(E) because E′ is nullable. Fix: after taking FIRST(β), ask "can β vanish?".
- **Placing an ε-rule using FIRST.** `E′ → ε` goes under FOLLOW(E′) = {$, )}, not under anything from FIRST. Fix: ε-rules always use FOLLOW of the left side.
- **Pushing the right side in the wrong order.** For `E → TE′` with top on the right, stack becomes `$E′T` (T on top). Fix: push reversed so the first symbol is on top.
- **Writing the stack top on the left.** The instructor writes `$` at the left, top at the right (`$E′T′F`). Keep that and say "top on the right".
- **Consuming input on an expansion.** Only a *match* moves the input. Rows with `T′ → ε` keep the same input as the row above.
- **Claiming "left recursion removed + left factored ⇒ LL(1)".** Not guaranteed (Re-Mid B grammar, Contest 1 grammar). Fix: build the table and check.
- **Saying "not LL(1)" without naming the cell.** Fix: "M[E, e] contains E → eS and E → ε."
- **Mixing up associativity signs.** Left-associative equal operators: `·>` both ways; right-associative: `<·` both ways [Lecture 12 p. 8].

## Practice

**Q1.** (new example) Boolean expressions: `B → B or T | T`, `T → T and F | F`, `F → not F | ( B ) | id`. (a) Remove left recursion. (b) Find FIRST and FOLLOW. (c) Build the LL(1) table. (d) Trace `id or not id`.

<details><summary>Answer</summary>

(a) `B → T B′`, `B′ → or T B′ | ε`, `T → F T′`, `T′ → and F T′ | ε`, `F → not F | ( B ) | id`.

(b)

| NT | FIRST | FOLLOW |
|---|---|---|
| B | { not, (, id } | { $, ) } |
| B′ | { or, ε } | { $, ) } |
| T | { not, (, id } | { or, $, ) } |
| T′ | { and, ε } | { or, $, ) } |
| F | { not, (, id } | { and, or, $, ) } |

(c)

| | or | and | not | ( | ) | id | $ |
|---|---|---|---|---|---|---|---|
| B | | | B → TB′ | B → TB′ | | B → TB′ | |
| B′ | B′ → or TB′ | | | | B′ → ε | | B′ → ε |
| T | | | T → FT′ | T → FT′ | | T → FT′ | |
| T′ | T′ → ε | T′ → and FT′ | | | T′ → ε | | T′ → ε |
| F | | | F → not F | F → (B) | | F → id | |

No multiply-defined cell ⇒ LL(1).

(d)

| Stack | Input | Output |
|---|---|---|
| $B | id or not id $ | B → TB′ |
| $B′T | id or not id $ | T → FT′ |
| $B′T′F | id or not id $ | F → id |
| $B′T′id | id or not id $ | match id |
| $B′T′ | or not id $ | T′ → ε |
| $B′ | or not id $ | B′ → or TB′ |
| $B′T or | or not id $ | match or |
| $B′T | not id $ | T → FT′ |
| $B′T′F | not id $ | F → not F |
| $B′T′F not | not id $ | match not |
| $B′T′F | id $ | F → id |
| $B′T′id | id $ | match id |
| $B′T′ | $ | T′ → ε |
| $B′ | $ | B′ → ε |
| $ | $ | accept |

</details>

**Q2.** (Notebook §2.10 illustration, solved here) Remove the indirect left recursion from `S → A a | b`, `A → S c | d` using the order S, A.

<details><summary>Answer</summary>

| Step | Work |
|---|---|
| i = 1 (S) | Nothing earlier; no direct left recursion. Unchanged. |
| i = 2 (A), substitute S | `A → S c` becomes `A → A a c | b c`. Now `A → A a c | b c | d`. |
| i = 2 (A), remove direct | α = a c; β1 = b c, β2 = d. |
| Result | `S → A a | b`; `A → b c A′ | d A′`; `A′ → a c A′ | ε` |

(Bonus: still not LL(1) — M[S, b] gets `S → A a` and `S → b`, because FIRST(A a) = {b, d}.)

</details>

**Q3.** (new example) Left factor `X → a b c | a b d | a e | f`.

<details><summary>Answer</summary>

Step 1 (factor a): `X → a X′ | f`, `X′ → b c | b d | e`.
Step 2 (factor b in X′): `X′ → b X″ | e`, `X″ → c | d`.
Final: `X → a X′ | f`, `X′ → b X″ | e`, `X″ → c | d` (verified LL(1)).

</details>

**Q4.** (adapted from Contest 1 Q1) For `S → XY`, `X → XX | a`, `Y → YY | b`: remove left recursion, then show the result is still not LL(1).

<details><summary>Answer</summary>

`X → XX | a`: α = X, β = a ⇒ `X → a X′`, `X′ → X X′ | ε`. Likewise `Y → b Y′`, `Y′ → Y Y′ | ε`.

FIRST(X) = {a}, FIRST(X′) = {a, ε}, FIRST(Y) = {b}, FIRST(Y′) = {b, ε}.

FOLLOW(S) = {$}; FOLLOW(X) = FIRST(X′) − ε ∪ FIRST(Y) ∪ FOLLOW(X′) = {a, b}; FOLLOW(X′) = FOLLOW(X) = {a, b}; FOLLOW(Y) = FOLLOW(Y′) = {b, $}.

`X′ → X X′` goes in M[X′, a] (FIRST(X) = {a}). `X′ → ε` goes in M[X′, a] and M[X′, b] (FOLLOW(X′)). So **M[X′, a] has two rules** (also M[Y′, b]). Not LL(1): the grammar is ambiguous (Contest 1 Q1 proves it), and removing left recursion cannot remove ambiguity.

</details>

**Q5.** (adapted from the Re-Mid Set B Q1 grammar; the paper asks for SLR, not LL(1)) For `S → M | O`, `M → i M e M | u`, `O → i T`, `T → M e O | S`: verify the given FOLLOW sets and decide whether the grammar is LL(1).

<details><summary>Answer</summary>

FIRST(M) = {i, u}, FIRST(O) = {i}, FIRST(S) = {i, u}, FIRST(T) = {i, u}.

FOLLOW(S) = {$} (start; S at end of `T → S` adds FOLLOW(T) = FOLLOW(O) ⊆ FOLLOW(S) = {$}). FOLLOW(M): in `M → i M e M` M is followed by e; M last in `S → M`, `M → i M e M` adds FOLLOW(S) = {$} ⇒ {e, $}. FOLLOW(O) = FOLLOW(S) ∪ FOLLOW(T) = {$}. FOLLOW(T) = FOLLOW(O) = {$}. Matches the paper.

Not LL(1): `S → M` and `S → O` both have i in FIRST ⇒ **M[S, i]** has two rules (FIRST/FIRST). Also M[T, i] and M[T, u] get `T → M e O` and `T → S`.

</details>

**Q6.** (new input, Lecture 11 grammar) Using panic mode with `S → AbS | e | ε`, `A → a | cAd`, trace `cab`.

<details><summary>Answer</summary>

| Stack | Input | Output |
|---|---|---|
| $S | cab$ | S → AbS |
| $SbA | cab$ | A → cAd |
| $SbdAc | cab$ | match c |
| $SbdA | ab$ | A → a |
| $Sbda | ab$ | match a |
| $Sbd | b$ | Error: missing d, inserted (pop d) |
| $Sb | b$ | match b |
| $S | $ | S → ε |
| $ | $ | accept (1 error reported) |

</details>

## One-day revision

**Top-down / predictive.** Top-down builds the tree root → leaves, leftmost derivation. Recursive descent = one procedure per non-terminal; may need backtracking (`S → aBc, B → bc | b` on `abc`: B tries bc, S fails, rewind, B tries b) — inefficient. Predictive = no backtracking, one lookahead token, needs LL(1) grammar. Table-driven predictive parser = LL(1) parser [Lecture 10 pp. 1–3].

**Procedures.** `A → aBb | bAB` ⇒ `proc A { case current token: 'a': match a; call B; match b. 'b': match b; call A; call B }`. ε-rule chosen when the token is in FOLLOW(A) [Lecture 10 pp. 5–7].

**Left recursion.** Direct `A → Aα`; indirect `A ⇒⁺ Aα` (`S → Aa | b, A → Sc | d`). Fix: `A → Aα | β` ⇒ `A → βA′, A′ → αA′ | ε`. Indirect: order NTs, substitute earlier ones, then remove direct. Left-recursive ⇒ never LL(1).

**Left factoring.** `A → αβ1 | αβ2` ⇒ `A → αA′, A′ → β1 | β2`. Example: `stmt → if E then S else_part`, `else_part → else S | ε`.

**FIRST.** Terminal: itself. `X → ε`: add ε. `X → Y1…Yn`: FIRST(Y1)−ε, go on while nullable; ε only if all nullable.
**FOLLOW.** `$` in FOLLOW(start). `A → αBβ`: FIRST(β)−ε into FOLLOW(B). B last or β nullable: FOLLOW(A) into FOLLOW(B). Repeat.
Expression grammar: FIRST(E, T, F) = {(, id}; FIRST(E′) = {+, ε}; FIRST(T′) = {*, ε}; FOLLOW(E, E′) = {$, )}; FOLLOW(T, T′) = {+, ), $}; FOLLOW(F) = {+, *, ), $}.

**Table.** `A → α` under FIRST(α); if ε ∈ FIRST(α), under FOLLOW(A) (incl. $). Blank = error. Two rules in a cell ⇒ not LL(1). (Shorthand below: each cell shows only the right side; in the exam write the full rule, e.g. `E → TE′`.)

| | id | + | * | ( | ) | $ |
|---|---|---|---|---|---|---|
| E | TE′ | | | TE′ | | |
| E′ | | +TE′ | | | ε | ε |
| T | FT′ | | | FT′ | | |
| T′ | | ε | *FT′ | | ε | ε |
| F | id | | | (E) | | |

**LL(1) conditions.** For `A → α | β`: FIRST(α) ∩ FIRST(β) = ∅; at most one derives ε; if β ⇒* ε then FIRST(α) ∩ FOLLOW(A) = ∅. Left-recursive, non-factored or ambiguous ⇒ not LL(1).

**Driver.** Stack `$S` (top right), input `w$`. X = a = $: accept. X = a: pop, advance (match). X non-terminal: M[X, a] = X → Y1…Yk: pop, push Yk…Y1, output rule. Else error. Mini: `$E | id+id$ | E → TE′` → `$E′T | id+id$ | T → FT′` …

**Conflict example.** `S → iCtSE | a, E → eS | ε, C → b`: FOLLOW(E) = {$, e} ⇒ M[E, e] = {E → eS, E → ε}: dangling else.

**Dangling else fixes** [Lecture 11 p. 3]: (1) prefer non-ε rule (else to nearest if; yacc "shift over reduce"); (2) matched/unmatched grammar; (3) explicit delimiters (endif, braces).

**Precedence & associativity.** One NT per level; lower precedence nearer the start symbol. Left recursion ⇒ left-assoc; right recursion (`F → P ^ F`) ⇒ right-assoc. Relations: higher θ1 ⇒ `θ1 ·> θ2`, `θ2 <· θ1`; equal & left-assoc ⇒ `·>` both ways; equal & right-assoc ⇒ `<·` both ways [Lecture 12 p. 8].

**Error recovery.** Errors: terminal mismatch, empty cell. Panic mode: empty M[A, a] ⇒ skip input until FOLLOW(A), pop A; terminal mismatch ⇒ pop, "missing X, inserted". Phrase-level: an error routine per blank cell (insert/delete/change input, message, pop) — precise but risk of infinite loop.

- **Exam:** Expected parts: remove left recursion, left factor, FIRST and FOLLOW, LL(1) table, justify LL(1) or not, parse w (stack, input, output).
- **Exam:** Justify from the table by naming the cell: "M[E, e] contains E → eS and E → ε."
- **Trap:** Left recursion removed + left factored does not guarantee LL(1) (Re-Mid B, Contest 1 grammars). Build the table and check.
- **Trap:** Only a match moves the input; rows with `T′ → ε` keep the same input as the row above.

## Two-hour revision

- **Order of work:** remove left recursion → left factor → FIRST → FOLLOW → table → check conflicts → trace.
- `A → Aα | β` ⇒ `A → βA′`, `A′ → αA′ | ε`. `A → αβ1 | αβ2` ⇒ `A → αA′`, `A′ → β1 | β2`.
- FIRST: look past nullable symbols. FOLLOW: `$` for start; FIRST(next) − ε; if next can vanish or B is last, add FOLLOW(left side). ε never in FOLLOW.
- Table: FIRST(α) columns; ε-rules under FOLLOW(A). Two rules in a cell ⇒ not LL(1); name the cell.
- Expression grammar sets and table (memorise): FOLLOW(E) = {$, )}, FOLLOW(T) = {+, $, )}, FOLLOW(F) = {+, *, $, )}.
- Trace columns: Stack (top right, starts `$S`) | Input (ends `$`) | Output (rule or "match a" or "accept"). Push right side reversed.
- Dangling else: M[E, e] conflict; fix by choosing `E → eS`, matched/unmatched grammar, or endif/braces.
- Panic mode: skip to FOLLOW(A) and pop A; or pop unmatched terminal "missing, inserted".
- Traps: missing `| ε` in A′; ε-rule placed by FIRST; stack order; expansions don't consume input.
- **Exam:** Re-Mid B Q1 gave FOLLOW(S) = {$}, FOLLOW(M) = {e, $}, FOLLOW(O) = {$}, FOLLOW(T) = {$}; a paper could ask you to compute them.
- **Trap:** Putting β after A′ (`A → A′β`) is wrong: β goes first, `A → βA′`.

## Thirty-minute revision

- LL(1) = Left-to-right, Leftmost derivation, 1 lookahead; table with no double entries.
- `A → Aα | β` ⇒ `A → βA′`, `A′ → αA′ | ε`.
- Left factor: `A → αβ1 | αβ2` ⇒ `A → αA′`, `A′ → β1 | β2`.
- FOLLOW: `$` in start; FIRST(β) − ε; if β ⇒ ε or B last, add FOLLOW(A).
- ε-rule goes under FOLLOW(A); every other rule under FIRST(right side).
- Stack starts `$S`, top on the right; push right side reversed; only "match" moves the input.
- Not LL(1) if left-recursive, not left-factored, or ambiguous; dangling else ⇒ M[E, e] double.
- Dangling else fixes: choose non-ε (nearest if), matched/unmatched grammar, endif/braces.
- Left recursion ⇒ left-assoc; right recursion ⇒ right-assoc; lower precedence nearer the start symbol.
- Panic mode: skip input to FOLLOW(A), pop A; mismatched terminal: pop, "missing X, inserted".
- **Exam:** Trace columns: Stack | Input | Output; each row writes the rule, "match a", "accept" or "error".
- **Trap:** Never put ε in a FOLLOW set or `$` in a FIRST set.
