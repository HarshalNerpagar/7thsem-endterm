# 01 · Compiler and regex foundations

> Sources: Lecture 01 (course intro, six phases), Lecture 02 (file titled "Lecture 03 · Lexical Analysis Part 2": alphabets, regex rules, operations on languages), Lecture 03 (regex and token specification: Chomsky hierarchy, shorthand, regular definitions, token classes, properties, worked examples), _The Compiler Notebook_ §§0.4–0.6 and 1.1–1.6.
> Exam weight evidence: no supplied paper asks a stand-alone question from this block. Contest 1 Q2 (6 marks) ends with "write the corresponding regular expression" and "describe the language L", which uses this block. Mid-Sem Set A Q2 (5 marks, mixed Lex/Yacc) asks for the regular expression for `num`. Contest 2 Sets A/B use 1-mark MCQs, so expect short definition/MCQ items (phases, token vs lexeme, ε vs ∅, precedence) in the end-semester paper. Final paper weights are unknown.

## Big picture

A compiler is a translator: it reads a program in one language (C, Java) and writes an equivalent program in another (machine code). It works as a pipeline of six phases. The very first phase, the **lexical analyzer (lexer)**, cuts the stream of characters into words called **tokens**. To tell the lexer exactly which character rows count as a word, we use **regular expressions (regex)**: a short formula that names a set of strings. This block gives you the vocabulary (alphabet, string, language), the three regex operators, the shorthand real tools use, and how to write the pattern for every token class.

> **Analogy:** A compiler is a factory assembly line. Raw material (characters) enters at one end. Each station (phase) changes it into a cleaner shape and passes it on. The first station sorts loose letters into labelled words; the regex is the sorting rule written on the wall.

## Concepts

### Compiler Phases and Architecture

**Plain meaning.** A **compiler** is a program that takes a program written in a _source language_ and translates it into an equivalent program in a _target language_, and reports errors when it cannot [Lecture 01 p. 10]. "Equivalent" means it must do exactly the same thing.

**Two halves.** [Lecture 01 p. 13]
- **Analysis (front end)** understands the source and builds an _intermediate representation (IR)_: Lexical Analyzer → Syntax Analyzer → Semantic Analyzer.
- **Synthesis (back end)** produces the target from the IR: Intermediate Code Generator → Code Optimizer → Code Generator.

**The six phases, with her running example `newval = oldval + 12`** [Lecture 01 pp. 14–25]

| # | Phase | Input → output | What happens to `newval = oldval + 12` |
|---|---|---|---|
| 1 | Lexical analyzer | characters → tokens | `id(newval) assign id(oldval) add num(12)` |
| 2 | Syntax analyzer (parser) | tokens → parse tree | `assignment(newval, =, expr(oldval + 12))` |
| 3 | Semantic analyzer | parse tree → checked tree | checks type(newval) = type(oldval + 12) (type checking) |
| 4 | Intermediate code generation | checked tree → three-address code | `temp1 = oldval + 12 ; newval = temp1` |
| 5 | Code optimizer | IR → tighter IR | removes a useless temporary (3 → 2 instructions) |
| 6 | Code generator | IR → target code | `MOVE oldval,R1 · ADD #12,R1 · MOVE R1,newval` |

Two **shared services** talk to every phase: the **symbol table** (names, types, scopes, storage) and the **error handler** (report and recover so compiling can continue) [Lecture 01 p. 14].

> **Analogy:** The symbol table is the factory's shared notice board; the error handler is the quality inspector who flags a fault and lets the line keep running.

**Scope boundary** [Lecture 01 p. 4]: Preprocessing (macros, `#include`) → **Compilation** (the six phases, this course) → Assembly → Linking (join object files and libraries) → Loading (OS puts it in memory). Only compilation is in scope.

**Misconception she corrects** [Lecture 01 p. 12]: a compiler does _not_ read the program and immediately produce machine code. It passes through several intermediate representations, each simpler than the last, so each phase can be tested separately.

> **Yaad rakho:** "Lexer → Parser → Semantic → ICG → Optimizer → Codegen" — teen samajhne wale (analysis), teen banane wale (synthesis).

**Exam tip:** Be able to name the phase that catches an error: `int x; x = "hi";` parses fine but is rejected by the **semantic** analyzer (type error) [Lecture 01 p. 20]. An illegal character like `@` is a **lexical** error.

### Role of Lexical Analysis

**Plain meaning.** The lexer reads source **character by character** and groups characters into **tokens**, the smallest meaningful units [Lecture 01 p. 16]. It throws away whitespace and comments and puts identifier information into the symbol table.

For `newval = oldval + 12` it produces five tokens: `newval` identifier, `=` assignment operator, `oldval` identifier, `+` add operator, `12` a number [Lecture 01 p. 16].

**Why the lexer runs first** [Lecture 01 p. 17]: the parser's job is to reason about structure ("Is this a valid statement?"). If it also had to handle whitespace, comments and raw characters, it could not work efficiently. "The lexer's job is to stop the parser from ever having to look at a single character."

**Spec vs machine** [Lecture 01 p. 16; Lecture 02 p. 2]: **Regular expressions describe tokens** (specification). **A DFA implements the recognizer** (implementation). "Do not confuse the two."

**What a lexer must handle** (previewed) [Lecture 01 p. 18]: keyword vs identifier (`if` vs `iffy`), longest match (`<=` vs `<` then `=`), skipping whitespace/comments, reporting illegal characters without halting.

> **Analogy:** Reading "thequickbrownfox" is hard; "the quick brown fox" is easy. The lexer is the part of your brain that puts in the spaces before you think about grammar [Notebook §1.1].

### Formal Language Hierarchy

**Plain meaning.** Languages (sets of strings) come in four levels of difficulty. Each level needs a more powerful machine to recognise it. This is the **Chomsky hierarchy** [Lecture 03 pp. 6–7].

| Type | Language class | Recognizer (machine) | Where in this course |
|---|---|---|---|
| Type 3 | Regular | Finite automata (DFA/NFA) | Lexical analysis |
| Type 2 | Context-free | Pushdown automata | Syntax analysis |
| Type 1 | Context-sensitive | Linear-bounded automata | Mentioned only (type/scope checking) |
| Type 0 | Recursively enumerable | Turing machines | Computability limits |

Each level is a strict superset of the one above it in the table: **Regular ⊂ Context-Free ⊂ Context-Sensitive ⊂ Recursively Enumerable**.

> **Analogy:** Nested boxes (matryoshka dolls). Regular is the smallest doll; every regular language is also context-free, and so on outward.

**Exam tip:** Match type ↔ machine ↔ compiler phase. "Regular languages are recognised by finite automata and used in lexical analysis" is the most likely 1-mark fact.

### Alphabet, Strings, and Languages

Three definitions she says to be "pedantic about" [Lecture 02 p. 3; Lecture 03 p. 3]:

| Term | Symbol | Plain meaning | Example |
|---|---|---|---|
| Alphabet | Σ | a finite, non-empty set of symbols (for a compiler, usually ASCII) | Σ = {0, 1}, Σ = {a, b, c, d} |
| String | s | a finite row of symbols taken from Σ | `0110`, `abba` |
| Language | L | any set of strings over a fixed Σ | ∅, {ε}, "all identifiers", "all well-formed C programs" |

Facts to quote:
- **ε** is the empty string, a valid string of length 0. **ε can never be a part of Σ.**
- |s| is the length of s. |abba| = 4, |ε| = 0.
- s ε = ε s = s (gluing ε changes nothing).
- sⁿ = s s … s (n times), and **s⁰ = ε**.
- **∅** is the empty language (zero strings). **{ε}** contains exactly one string, the empty one. They are different.

> **Analogy:** Σ is the set of Scrabble tiles, a string is one row you lay down, a language is a dictionary (a chosen collection of rows). An empty row is still a row (ε); an empty dictionary (∅) has no rows at all.

**Exam tip:** "A language is just a set of strings" [Lecture 02 p. 3]. It need not be interesting or finite.

### Core Operators (Union, Concatenation, Kleene Star)

**Plain meaning.** A **regular expression** is a finite piece of notation that names a possibly infinite set of strings. "Finite notation, infinite language" [Lecture 02 p. 5]. The language a regex denotes is a **regular language**.

**The six defining rules** (two base cases, four inductive rules) [Lecture 02 p. 6; Lecture 03 p. 9]:

| Regular expression | Language it denotes | Kind |
|---|---|---|
| ε | { ε } | base case |
| a (a ∈ Σ) | { a } | base case |
| (r₁) \| (r₂) | L(r₁) ∪ L(r₂) | **union** (core) |
| (r₁)(r₂) | L(r₁) L(r₂) | **concatenation** (core) |
| (r)\* | (L(r))\* | **Kleene closure** (core) |
| (r) | L(r) | grouping |

**Precedence** [Lecture 02 p. 7]: `*` highest → concatenation → `|` lowest. So `ab*|c` means `(a(b)*) | (c)`. "When in doubt, add the parentheses back."

Over Σ = {0, 1} [Lecture 02 p. 7]: `0|1` = {0, 1}; `(0|1)(0|1)` = {00, 01, 10, 11}; `0*` = {ε, 0, 00, …}; `(0|1)*` = every binary string including ε.

**Operations on languages** [Lecture 02 p. 8; Lecture 03 p. 12]

| Operation | Definition | Plain words |
|---|---|---|
| Concatenation | L₁L₂ = { s₁s₂ \| s₁ ∈ L₁ and s₂ ∈ L₂ } | every string of L₁ glued to every string of L₂ |
| Union | L₁ ∪ L₂ = { s \| s ∈ L₁ or s ∈ L₂ } | everything in either |
| Exponentiation | L⁰ = {ε}, L¹ = L, L² = LL | L glued to itself n times |
| Kleene closure | L\* = ⋃ Lⁱ, i = 0 … ∞ | zero or more; **always contains ε** |
| Positive closure | L⁺ = ⋃ Lⁱ, i = 1 … ∞ | one or more; excludes ε unless L contains it |

"Kleene closure is the only one of the five that can produce an infinite language from a finite one."

> **Analogy:** Union = "tea **or** coffee". Concatenation = "tea **then** biscuit". Star = "as many cups as you like, including none".

**Exam tip (her words):** "The only difference between L\* and L⁺ is whether ε is a member … it is the most common slip in this course" [Lecture 02 p. 9]. Also: `|` and `+` both mean union in formal notation, so `(a|b)*` = `(a+b)*` [Lecture 02 p. 10].

### Extended Operators and Shorthand

**Plain meaning.** Shorthand saves typing but adds **zero power**; everything can be rewritten using ε, symbols, `|`, concatenation and `*` [Lecture 03 p. 15].

| Shorthand | Means | Example |
|---|---|---|
| r⁺ | r r\* (one or more) | digit⁺ |
| r? | r \| ε (optional) | (E (+\|-)? digit⁺)? |
| [abc] | a \| b \| c | [+-] |
| [a-z] | a \| b \| … \| z | [0-9] |
| [^abc] | any symbol of Σ except a, b, c | `[^"\n]` |
| . | any character (union of every symbol in Σ) | |
| r{m,n} | between m and n copies of r | digit{3,3} = digit³ |
| [a–zA–Z_] | [a–z] \| [A–Z] \| (_) | identifier start |

**Regular definitions** [Lecture 03 p. 16]: name the pieces.

```text
d₁ → r₁
d₂ → r₂
 ⋮
dₙ → rₙ
```
Each dᵢ is a distinct name; rᵢ is a regex over Σ ∪ {d₁, …, dᵢ₋₁} (only **earlier** names). Therefore **no definition may refer to itself**. "The moment you need recursion, you have left the regular languages."

Her two examples [Lecture 03 p. 17]:

```text
letter → A | B | … | Z | a | b | … | z
digit  → 0 | 1 | … | 9
id     → letter ( letter | digit )*

digit        → 0 | 1 | … | 9
digits       → digit⁺
opt-fraction → ( . digits )?
opt-exponent → ( E (+|-)? digits )?
unsigned-num → digits opt-fraction opt-exponent
```

> **Analogy:** A regular definition is like naming contacts in your phone: you save "Mom" once and then reuse "Mom" instead of typing the number. You can only use names you saved earlier.

### Keywords, Identifiers, Literals, Operators

**Four terms first** [Lecture 03 p. 19]:

| Term | What it is | Example |
|---|---|---|
| **Pattern** | the rule (a regex) | letter (letter\|digit)\* |
| **Token** | the class name the parser receives | id |
| **Lexeme** | the actual matched text | newval |
| **Attribute** | extra data the name does not carry | pointer to symbol-table entry |

The lexer returns **⟨token-name, attribute⟩**: `<id, attr>` (pointer into symbol table), `<assgop, _>` (no attribute needed), `<num, val>` (the value). "Token name plus attribute uniquely identifies a lexeme. Neither alone is enough."

> **Analogy (Notebook §1.6):** At a railway station the pattern is "a printed card with a PNR", the token is the word TICKET, the lexeme is the card in your hand, the attribute is your PNR and seat.

**The token classes** [Lecture 01 p. 16; Lecture 03 pp. 20–23]:

| Class | Pattern / list | Notes |
|---|---|---|
| Keywords | `if → if`, `then → then`, `else → else` | fixed finite list; **reserved** |
| Identifiers | `id → letter ( letter | digit )*` | lexeme goes into symbol table |
| Literals (numbers) | `num → digit⁺ ( . digit⁺ )? ( E (+|-)? digit⁺ )?` | matches 12, 3.14, 6E4, 1.5E-3, 0.001; rejects .5, 12., 1E |
| Relational operators | `relop → < | <= | = | <> | > | >=` | one token, six attributes LT LE EQ NE GT GE |
| Delimiters | `+ → PLUS`, `; → SEMI`, `( → LPAREN`, `{ → LBRACE` | single character, no attribute |
| Whitespace | `delim → blank | tab | newline`, `ws → delim⁺` | recognised but **discarded** |

**Keyword vs identifier:** every keyword also matches the id pattern (`if` is a legal id shape). Resolved by **rule order**: keyword rules listed first, so the lexer reports the keyword [Lecture 03 p. 20].

**Longest match:** on seeing `<` the lexer looks at the next character; `<=` is one token, not two. "Longest match is a lexer rule, not a regex rule" [Lecture 03 p. 22].

**Exam tip:** In the num pattern, `( . digit⁺ )?` means the fraction is optional _but if present needs digits_. That is why `12.` and `.5` are rejected [Lecture 03 p. 21].

### Regular Language Properties and Equivalences

**Closure properties** [Lecture 03 p. 25]: build a new language from regular ones using any of these and the result is still regular.

| Operation | Regex syntax? |
|---|---|
| Union L₁ ∪ L₂ | yes, r₁ \| r₂ |
| Concatenation L₁L₂ | yes, r₁r₂ |
| Kleene star L\* | yes, r\* |
| Intersection L₁ ∩ L₂ | no operator, but still regular |
| Complement Σ\* − L | no operator, but still regular |

**Algebraic laws** (two regexes are \*equivalent\* when they denote the same language) [Lecture 03 p. 26]:

| Law | Name |
|---|---|
| r \| s = s \| r | union is commutative |
| r \| (s \| t) = (r \| s) \| t | union is associative |
| (rs)t = r(st) | concatenation is associative |
| r(s \| t) = rs \| rt | concatenation distributes over union |
| εr = rε = r | ε is the identity for concatenation |
| r\* = (r \| ε)\* | star already includes ε |
| r\*\* = r\* | star is idempotent |
| (r\*)(r\*) = r\* | star absorbs repetition |
| **rs ≠ sr** | concatenation is **NOT** commutative (ab ≠ ba) |

**Limits** [Lecture 03 p. 27]: regex/finite automata **cannot** describe balanced parentheses `((()))` or aⁿbⁿ (`aaabbb`). Both need unbounded memory (a counter); a finite automaton has a fixed number of states. These need a **CFG + pushdown automaton (stack)**, which is why the parser is a separate phase.

> **Analogy:** A finite automaton is a turnstile: it only knows its current state, it cannot count how many people went through today.

### Worked Token Pattern Examples

Her three from-scratch examples [Lecture 03 pp. 29–30] are solved in full in **Worked examples** below: phone number `(650)-723-3232`, email `anyone@cs.ucdavis.edu`, and the full token specification for the `if-then-else` grammar fragment. The method is always: **name the pieces, then assemble**.

## Worked examples

### 1. Operations on languages [Lecture 02 p. 9]

L₁ = {a, b, c, d}, L₂ = {1, 2}.

| Expression | Answer |
|---|---|
| L₁L₂ | {a1, a2, b1, b2, c1, c2, d1, d2} (4 × 2 = 8 strings) |
| L₁ ∪ L₂ | {a, b, c, d, 1, 2} |
| L₁³ | all strings of length three over a, b, c, d (4³ = 64) |
| L₁\* | all strings over a, b, c, d, **including ε** |
| L₁⁺ | the same, **excluding ε** |

Notebook bonus: L₁(L₁ ∪ L₂)\* = "starts with a letter, then letters or digits" — the shape of an identifier.

### 2. From regex to language, Σ = {a, b} [Lecture 02 p. 10]

| Regex | In words | Members | Not members |
|---|---|---|---|
| (a\|b)\* | all strings of a's and b's, any order, including ε | ε, a, b, aa, ab, … | — |
| a(a\|b)\* | all strings that **start** with a | a, aa, ab, aba, abb | ε, b, ba, bab |
| (a\|b)\*a | all strings that **end** with a | a, aa, ba, aaa, aba, bba | ε, ab, bb, aabb |

Her closing line: "(a|b)\* always contains ε — but strings required to start or end with a never do."

### 3. Reading precedence [Lecture 02 p. 7]

Question: fully parenthesise `ab*|c`.
1. Star binds first: `b*` → `(b)*`.
2. Concatenation next: `a(b)*`.
3. Union last: `( a(b)* ) | ( c )`.

Language: {c, a, ab, abb, abbb, …}. It is **not** `(ab)*`.

### 4. Phone number [Lecture 03 p. 29]

Lexeme: `(650)-723-3232`

```text
Σ            = digit ∪ { -, (, ) }
area         = digit³
exchange     = digit³
phone        = digit⁴
phone_number = '(' area ')-' exchange '-' phone
```

### 5. Email address [Lecture 03 p. 29]

Lexeme: `anyone@cs.ucdavis.edu`

```text
Σ       = letter ∪ { ., @ }
name    = letter⁺
address = name '@' name '.' name '.' name
```

Her caveat: this is "deliberately naive": it demands exactly three dotted parts after `@`, so it rejects `anyone@ucdavis.edu`. Fix (new): `address = name '@' name ( '.' name )⁺`.

### 6. Full token specification [Lecture 03 p. 30]

Grammar fragment:
```text
stmt → if expr then stmt
     | if expr then stmt else stmt
     | ε
expr → term relop term
     | term
term → id | num
```
Regular definitions for its terminals:
```text
if    → if
then  → then
else  → else
relop → < | <= | = | <> | > | >=
id    → letter ( letter | digit )*
num   → digit⁺ ( . digit⁺ )? ( E (+|-)? digit⁺ )?
delim → blank | tab | newline
ws    → delim⁺
```
Output: for each lexeme the lexer returns ⟨token, attribute⟩. Assume keywords are reserved and lexemes separated by whitespace. Sample output (new): for `if x1 <= 3.5 then y` →

| Lexeme | Token | Attribute |
|---|---|---|
| if | if | — |
| x1 | id | pointer to symbol-table entry |
| <= | relop | LE |
| 3.5 | num | 3.5 |
| then | then | — |
| y | id | pointer to symbol-table entry |

(whitespace matched `ws` and was discarded.)

### 7. Which num lexemes match? [Lecture 03 p. 21]

`num → digit⁺ ( . digit⁺ )? ( E (+|-)? digit⁺ )?`

| Lexeme | Match? | Reason |
|---|---|---|
| 12 | ✓ | digit⁺ only |
| 3.14 | ✓ | fraction present with digits |
| 6E4 | ✓ | exponent, no sign |
| 1.5E-3 | ✓ | all three parts |
| .5 | ✗ | digit⁺ before the point is required |
| 12. | ✗ | fraction needs digit⁺ after the point |
| 1E | ✗ | exponent needs digit⁺ after E |

## How it is asked

- **No stand-alone question** from this block in Contest 1, Mid-Sem A or Re-Mid B. It shows up _inside_ other questions:
  - Contest 1 Q2 (6 marks): after NFA → DFA, "describe the language L recognized by it, and write the corresponding regular expression". You need the regex-reading skills of this block (answer there: L = all strings of a's incl. ε, regex `a*`).
  - Mid-Sem Set A Q2 (5 marks, Lex/Yacc): "TEST ITEM 1: Regular Expression for 'num'. Matches positive numbers, including integers and optional decimal fractions." A good answer: `[0-9]+(\.[0-9]+)?`. That is exactly her `digit⁺ ( . digit⁺ )?` in Lex shorthand.
- Contest 2 (Sets A and B) used 10 × 1-mark MCQs on later blocks. Predict similar MCQ/short items here: phase that catches an error, phase order, analysis vs synthesis, token vs lexeme vs pattern, ε vs ∅, L\* vs L⁺, regex precedence, Chomsky type ↔ machine, closure properties, what regex cannot express.
- Likely short-answer formats (predicted from lecture emphasis): "Explain the phases of a compiler with `newval = oldval + 12`" (draw the pipeline table); "Write regular definitions for identifiers and unsigned numbers"; "Give the regex for strings over {a,b} that start/end with a".

## Exam recipe

**Phases of a compiler (5-mark answer)**
1. Define compiler (source → equivalent target, plus error messages).
2. Draw: Source → Lexical → Syntax → Semantic → ICG → Optimizer → Codegen → Target, with Symbol Table and Error Handler connected to all.
3. Label front end = analysis (first three), back end = synthesis (last three).
4. Show `newval = oldval + 12` after each phase (table in Concepts).

**Write a regex for a described language**
1. List 3–4 strings that must be in and 2–3 that must not (always ask "is ε in?").
2. Write the fixed part literally (start/end/required substring).
3. Fill "anything" with `(a|b)*`; "one or more" with `x⁺` or `xx*`; optional with `x?`.
4. Test every listed string; fix.

**Write regular definitions for a token**
1. Define the smallest names first (`letter`, `digit`).
2. Build bigger names only from earlier names (no self-reference).
3. Mark optional parts with `?`, required repeats with `⁺`.
4. Check against her accepted/rejected lexemes.

**Token table for a line of code**
1. Scan left to right, take the longest lexeme at each point.
2. Keywords before identifiers (reserved words).
3. Write ⟨token, attribute⟩; skip whitespace.

## Traps

- **ε vs ∅ vs {ε}.** ε is a string; ∅ is a language with no strings; {ε} has one string. Fix: say "how many strings?" — 0 for ∅, 1 for {ε}.
- **Putting ε inside Σ.** ε is never a symbol of the alphabet.
- **L\* vs L⁺.** Only difference is ε. L⁺ excludes ε unless L itself contains ε.
- **Precedence.** `ab*` is a(b\*), not (ab)\*. `ab|c` is (ab)|c. Add brackets when unsure.
- **`+` has two meanings.** Infix `a+b` in formal notation = union. Postfix `a⁺` / Flex `a+` = one or more. Read the question.
- **Concatenation is not commutative.** ab ≠ ba.
- **Recursive regular definition.** `balanced → ( balanced )` is not allowed; that needs a CFG.
- **Token vs lexeme.** `newval` is a lexeme; `id` is the token. Don't swap them.
- **Phase confusion.** Type mismatch → semantic, missing `;` → syntax, illegal `@` → lexical.
- **num pattern.** `.5`, `12.`, `1E` are rejected by her pattern.

## Practice

**Q1.** Over Σ = {0, 1}, write a regular expression for (a) binary strings that end in 1, (b) binary strings that contain at least one 0. (new, matches the "ends in 1" lesson)

<details><summary>Answer</summary>

(a) `(0|1)*1` — anything, then a final 1. ε ✗, 1 ✓, 01 ✓, 10 ✗.

(b) `(0|1)*0(0|1)*` — anything, a required 0, anything. ε ✗, 1 ✗, 0 ✓, 110 ✓.

</details>

**Q2.** Let L₁ = {x, y} and L₂ = {0, 1, 2}. Write L₁L₂, L₁ ∪ L₂, and state how many strings are in L₁² and whether ε ∈ L₁⁺. (adapted from Lecture 02 p. 9)

<details><summary>Answer</summary>

- L₁L₂ = {x0, x1, x2, y0, y1, y2} (2 × 3 = 6).
- L₁ ∪ L₂ = {x, y, 0, 1, 2}.
- L₁² = {xx, xy, yx, yy}: 4 strings.
- ε ∉ L₁⁺ because L₁ does not contain ε.

</details>

**Q3.** For `count2 = count2 + 15 ;` give the token stream as ⟨token, attribute⟩ pairs and name the phase that would reject `int a; a = "hi";`. (new, follows Lecture 01 p. 16 and Lecture 03 p. 19)

<details><summary>Answer</summary>

⟨id, ptr to count2⟩ ⟨assgop, _⟩ ⟨id, ptr to count2⟩ ⟨add, _⟩ ⟨num, 15⟩ ⟨semi, _⟩.
Both `count2` lexemes point to the **same** symbol-table entry.
`a = "hi"` is grammatical but a type error: the **semantic analyzer** rejects it.

</details>

**Q4.** Write regular definitions for a signed integer with an optional fraction, e.g. `-12`, `+3.5`, `7`, but not `3.` or `.5`. (new)

<details><summary>Answer</summary>

```text
digit  → 0 | 1 | … | 9
digits → digit⁺
sign   → ( + | - )?
snum   → sign digits ( . digits )?
```
`3.` fails because `( . digits )` needs digits after the point; `.5` fails because `digits` is required first.

</details>

**Q5.** True or false, with one-line reasons: (a) r(s|t) = rs|rt; (b) rs = sr; (c) the intersection of two regular languages is regular; (d) {aⁿbⁿ | n ≥ 0} is regular. (Lecture 03 pp. 25–27)

<details><summary>Answer</summary>

(a) True — concatenation distributes over union.
(b) False — concatenation is not commutative (ab ≠ ba).
(c) True — regular languages are closed under intersection (no regex operator for it, still regular).
(d) False — needs to count n; a finite automaton has no counter. Needs a PDA.

</details>

## One-day revision

**Compiler** = translator source → equivalent target + error messages. **Analysis/front end**: Lexical (chars → tokens), Syntax (tokens → parse tree), Semantic (type checking → checked tree). **Synthesis/back end**: ICG (→ three-address code), Optimizer (→ tighter code), Codegen (→ machine/assembly). Shared: **symbol table**, **error handler**. Example `newval = oldval + 12` → `id(newval) assign id(oldval) add num(12)` → tree → type check → `temp1 = oldval + 12; newval = temp1` → `MOVE oldval,R1; ADD #12,R1; MOVE R1,newval`. In scope: compilation only (not preprocess/assemble/link/load).

**Lexer role**: group characters into tokens, drop whitespace/comments, fill symbol table, so the parser never sees characters. Regex = spec, DFA = implementation.

**Chomsky**: Type 3 regular (FA, lexer) ⊂ Type 2 CF (PDA, parser) ⊂ Type 1 CS (LBA) ⊂ Type 0 RE (TM).

**Σ** finite non-empty set of symbols; **string** finite row of symbols; **language** any set of strings. ε = empty string, |ε| = 0, ε ∉ Σ, sε = εs = s, s⁰ = ε. ∅ ≠ {ε}.

**Regex rules**: ε, a, r|s (union), rs (concat), r\* (star), (r). Precedence \* > concat > |. `ab*|c = (a(b)*)|(c)`. Language ops: L₁L₂, L₁ ∪ L₂, Lⁿ, L\* (has ε), L⁺ (no ε unless L has it). (a|b)\* all strings; a(a|b)\* starts with a; (a|b)\*a ends with a.

**Shorthand** (no extra power): r⁺ = rr\*, r? = r|ε, [abc], [a-z], [^abc], ., r{m,n}. **Regular definitions** dᵢ → rᵢ using only earlier names; no recursion.

**Tokens**: pattern (rule) / token (class) / lexeme (text) / attribute (extra data); output ⟨id, ptr⟩, ⟨num, val⟩, ⟨relop, LE⟩. `id → letter(letter|digit)*`; `num → digit⁺(.digit⁺)?(E(+|-)?digit⁺)?`; `relop → < | <= | = | <> | > | >=`; `ws → delim⁺` (discarded). Keywords reserved, listed first. Longest match: `<=` one token.

**Properties**: closed under ∪, concat, \*, ∩, complement. Laws: r|s = s|r, distributivity, εr = r, r\*\* = r\*, r\*r\* = r\*, (r|ε)\* = r\*; **rs ≠ sr**. Cannot do balanced parens or aⁿbⁿ (needs a stack).

**Worked specs**: phone = '(' digit³ ')-' digit³ '-' digit⁴; email = name '@' name '.' name '.' name with name = letter⁺.

- **Exam:** Phases answer (5 marks): define compiler, draw the pipeline with symbol table and error handler, label front/back end, trace `newval = oldval + 12`.
- **Exam:** Regex for a described language: list strings that must be in and out (is ε in?), write the fixed part, fill with `(a|b)*`, test each.
- **Trap:** Token vs lexeme: `newval` is the lexeme; `id` is the token. Don't swap them.
- **Trap:** `+` has two meanings: infix `a+b` is union; postfix `a⁺` / Flex `a+` is one or more. Read the question.

## Two-hour revision

- Six phases in order + symbol table + error handler; front end = analysis, back end = synthesis. Use `newval = oldval + 12`.
- Lexer: characters → tokens; regex specifies, DFA implements.
- Σ, string, language; ε (length 0, never in Σ); ∅ vs {ε}.
- Regex core: |, concatenation, \*; precedence \* > concat > |.
- L\* has ε, L⁺ does not (unless L has ε) — her "most common slip".
- r⁺ = rr\*, r? = r|ε; shorthand adds no power; regular definitions cannot be recursive.
- id → letter(letter|digit)\*; num → digit⁺(.digit⁺)?(E(+|-)?digit⁺)?; relop has six attributes.
- Pattern / token / lexeme / attribute.
- Closed under ∪, ·, \*, ∩, complement; rs ≠ sr; aⁿbⁿ is not regular.
- **Exam:** Mid-Sem A Q2 asked the Lex regex for `num` (positive numbers, optional decimal fraction): `[0-9]+(\.[0-9]+)?`.
- **Trap:** Phase confusion: type mismatch → semantic, missing `;` → syntax, illegal `@` → lexical.
- **Trap:** Her `num` pattern rejects `.5`, `12.` and `1E`.

## Thirty-minute revision

- Lexical → Syntax → Semantic | ICG → Optimizer → Codegen; symbol table + error handler serve all.
- Lexer output for `newval = oldval + 12`: id assign id add num.
- ε is a string (length 0), ∅ is an empty set, {ε} has one string; ε ∉ Σ.
- Precedence: \* > concatenation > |. `ab*|c = (a(b)*)|c`.
- L\* includes ε; L⁺ excludes ε (unless L has it).
- (a|b)\*a ends with a; a(a|b)\* starts with a; neither contains ε.
- id → letter(letter|digit)\*; num rejects .5, 12., 1E.
- Pattern = rule, token = class name, lexeme = matched text, attribute = extra info.
- Type 3 regular ↔ finite automata ↔ lexer; aⁿbⁿ needs a stack.
- **Exam:** Phases answer: draw the pipeline, label front end = analysis and back end = synthesis, show `newval = oldval + 12` after each phase.
- **Trap:** Phase confusion: type mismatch → semantic, missing `;` → syntax, illegal `@` → lexical.
