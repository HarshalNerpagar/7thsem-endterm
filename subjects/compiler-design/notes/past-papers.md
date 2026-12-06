# Past papers, solved

Every question from the five supplied assessment forms in
[`sources/assessments/`](../../../sources/assessments/), reproduced from the
PDFs (text and diagrams both checked visually), with a model answer laid out
the way a marker expects. Block numbers follow the
[exam roadmap](../../../README.md#exam-roadmap): 01 foundations, 02 DFA/NFA,
03 lexer, 04 CFG/PDA, 05 predictive, 06 bottom-up LR, 07 AST/types/TAC,
08 TM/decidability, 09 runtime/codegen, 10 optimization/complexity/testing.

How the answers were checked: every table, item set, count and printed output
below was recomputed with a Python script (subset construction, parse-tree
counting, a PDA simulator compared with the grammar on every string up to
length 10, a canonical LR(1) builder, an LR(0) builder with FIRST/FOLLOW and
SLR filling, and the Contest 2 arithmetic). The Re-Mid Lex program was
completed, compiled with `flex` and `gcc`, and run on the exam input. The
Mid-Sem A Yacc file could not be built on the checking machine (no working
`bison`/`yacc`), so its blanks are verified by reasoning against the lab file
`sources/labs/lecture-15/expr1.y` and the lecture guide, not by a run.

The supplied papers contain **no end-semester paper or blueprint**. Marks
below show past format and depth only.

## Summary

| Paper | Question | Block | Marks | Format |
| --- | --- | --- | --- | --- |
| Contest 1 (Sep) | Q1 | 04 | 5 | Proof: grammar is ambiguous |
| Contest 1 (Sep) | Q2 | 02 | 6 | Construction: ε-NFA → DFA, state language, write regex |
| Contest 1 (Sep) | Q3 | 04 | 4 | Construction: CFG → PDA |
| Mid-Sem Set A (Oct) | Q1 | 06 | 10 | Table fill: CLR(1) ACTION from a given LR(1) automaton (GOTO given) + justify |
| Mid-Sem Set A (Oct) | Q2 | 03 (+06 Yacc) | 5 | Fill-in-the-blank: Lex regex, `yylval`, Yacc rules, `yyparse()`, gcc command |
| Re-Mid Set B (Oct) | Q1 | 06 | 10 | Table fill: SLR(1) ACTION from a given LR(0) automaton + FOLLOW (GOTO given) + justify |
| Re-Mid Set B (Oct) | Q2 | 03 | 5 | Fill-in-the-blank Lex program + predict printed output |
| Contest 2 Set A (Nov) | A1–A10 | 07 ×8, 08 ×1, 09 ×1 | 10 (1 each) | MCQ |
| Contest 2 Set A (Nov) | B1–B4 | 07, 07, 09, 07 | 10 (2.5 each) | Numerical "puzzles" (one-line answer) |
| Contest 2 Set A (Nov) | C | 08 | 5 (1 each) | Match the column (computability) |
| Contest 2 Set B (Nov) | A1–A10 | 07 ×2, 08 ×5, 09 ×3 | 10 (1 each) | MCQ |
| Contest 2 Set B (Nov) | B1–B4 | 09, 07, 09, 07/09 | 10 (2.5 each) | Numerical "puzzles" (one-line answer) |
| Contest 2 Set B (Nov) | C | 07/09 | 5 (1 each) | Match the column (problem → engineering fix) |

---

## Contest 1 — Sep 2026 (15 marks, 25 min)

Source: `sources/assessments/CD Contest 1 Subjective_2023.pdf`, pp. 1–2.
Course code CSA421, Theory of Automata and Compiler Design. Instructions:
start each answer on a fresh page; scientific calculator prohibited.

### Q1 (5 marks) — Ambiguity proof · block 04

> 1\. Prove that the following grammar is ambiguous:
>
>     S → XY
>     X → XX | a
>     Y → YY | b

<details><summary>Model answer</summary>

**Definition.** A grammar is ambiguous if some string in its language has
two different parse trees (equivalently, two different leftmost
derivations). One such string is enough.

**Choose the string `aaab`.** (Note: `ab`, `aab`, `abb` have only one tree;
`X → XX` needs at least three `a`s before the grouping can differ.)

**Leftmost derivation 1** (expand the *second* X of `XX`):

S ⇒ XY ⇒ XXY ⇒ aXY ⇒ aXXY ⇒ aaXY ⇒ aaaY ⇒ aaab

**Leftmost derivation 2** (expand the *first* X of `XX`):

S ⇒ XY ⇒ XXY ⇒ XXXY ⇒ aXXY ⇒ aaXY ⇒ aaaY ⇒ aaab

**Parse tree 1** — groups a(aa)

```
            S
          /   \
         X     Y
        / \    |
       X   X   b
       |  / \
       a X   X
         |   |
         a   a
```

**Parse tree 2** — groups (aa)a

```
            S
          /   \
         X     Y
        / \    |
       X   X   b
      / \   \
     X   X   a
     |   |
     a   a
```

Both trees have yield `aaab` but different structure (the third step of
derivation 1 is `XXY ⇒ aXY`, of derivation 2 is `XXY ⇒ XXXY`), so the two
leftmost derivations are distinct. **Hence the grammar is ambiguous.** ∎

(The same argument works with `abbb` using `Y → YY`. Source of ambiguity:
`X → XX` does not say whether to group to the left or to the right.)

Verified: a parse-tree counter gives 2 trees for `aaab` and `abbb`, 1 for
`ab`, `aab`, `abb`, `aabb`.

</details>

### Q2 (6 marks) — ε-NFA → DFA, language, regex · block 02

> 2\. Construct an equivalent DFA for the provided non-deterministic machine,
> describe the language L recognized by it, and write the corresponding
> regular expression.

The paper gives the machine as a diagram (p. 2). Here it is as an edge
list: start state q1 (arrow in), accepting state q4 (double circle),
alphabet {a}. Each row is one arrow of the diagram.

| From | Label | To |
| --- | --- | --- |
| q1 | ε | q2 |
| q1 | ε | q3 |
| q2 | a | q3 (left vertical arrow, pointing down) |
| q3 | ε | q2 (right vertical arrow, pointing up) |
| q2 | ε | q4 |
| q3 | a | q4 |

<details><summary>Model answer</summary>

**Step 1 — NFA transition table and ε-closures**

| State | a | ε | ECLOSE |
| --- | --- | --- | --- |
| →q1 | – | {q2, q3} | {q1, q2, q3, q4} |
| q2 | {q3} | {q4} | {q2, q4} |
| q3 | {q4} | {q2} | {q2, q3, q4} |
| *q4 | – | – | {q4} |

**Step 2 — subset construction** (DFA state = ECLOSE(move(T, a)))

- Start: A = ECLOSE(q1) = {q1, q2, q3, q4}. Contains q4 → accepting.
- move(A, a) = {q3 (from q2), q4 (from q3)}; ECLOSE = {q2, q3, q4} = B.
  Contains q4 → accepting.
- move(B, a) = {q3, q4}; ECLOSE = {q2, q3, q4} = B.

| DFA state | NFA subset | a |
| --- | --- | --- |
| →*A | {q1, q2, q3, q4} | B |
| *B | {q2, q3, q4} | B |

DFA diagram (text): `→ ((A)) --a--> ((B))`, and B has a self-loop on `a`.
Both states are accepting (they behave identically, so the minimal DFA is a
single accepting start state with an `a` self-loop).

**Step 3 — language.** Every string of a's is accepted, including the empty
string (q1 reaches q4 by ε alone):

L = { aⁿ : n ≥ 0 } = { ε, a, aa, aaa, … }

**Step 4 — regular expression:** `a*`

Verified: subset construction script gives exactly the two rows above; the
NFA simulator accepts ε, a, aa, aaa.

</details>

### Q3 (4 marks) — CFG → PDA · block 04

> 3\. Construct a Pushdown Automaton (PDA) that accepts the language generated
> by the given context-free grammar (CFG).
>
>     S → (S) S | ()

<details><summary>Model answer</summary>

**Idea (standard CFG → PDA construction).** Put S on the stack. When a
non-terminal is on top, replace it by one of its right-hand sides (ε-move).
When a terminal is on top and matches the next input symbol, pop it and read
the symbol. Accept when input is finished and the stack is empty. The stack
always holds "what we still expect to see"; the moves trace a leftmost
derivation.

**Formal PDA (accept by empty stack, one state).** Stack top written at
the **left** of γ.

P = ({q}, {(, )}, {S, (, )}, δ, q, S, ∅)

| # | Transition | Meaning |
| --- | --- | --- |
| 1 | δ(q, ε, S) = {(q, (S)S), (q, ())} | expand S by either rule |
| 2 | δ(q, (, () = {(q, ε)} | match `(` |
| 3 | δ(q, ), )) = {(q, ε)} | match `)` |

Accept by empty stack after all input is read.

**Equivalent accept-by-final-state version** (if the marker wants Z₀):
δ(q0, ε, Z₀) = {(q1, S Z₀)}; rules 1–3 in state q1;
δ(q1, ε, Z₀) = {(q2, Z₀)}; F = {q2}.

**Trace on `(())()`** (a string of the language: S ⇒ (S)S ⇒ (())S ⇒ (())())

| Stack (top left) | Remaining input | Move |
| --- | --- | --- |
| S | (())() | expand S → (S)S |
| (S)S | (())() | match ( |
| S)S | ())() | expand S → () |
| ())S | ())() | match ( |
| ))S | ))() | match ) |
| )S | )() | match ) |
| S | () | expand S → () |
| () | () | match ( |
| ) | ) | match ) |
| ε | ε | accept (empty stack, input used) |

Flowchart form (Cohen style, as drawn in the Lecture 09 whiteboard notes):
START → PUSH S → POP (central). POP S branches nondeterministically to
"PUSH S, PUSH ), PUSH S, PUSH (" (right side pushed in reverse) or
"PUSH ), PUSH (" ; POP `(` → READ `(` → back to POP; POP `)` → READ `)` →
back to POP; POP Δ → READ Δ → ACCEPT.

Note: keep the literal base case `()`. With this grammar the inner S of
`(S)S` cannot be empty, so `()()` is **not** in L; the shortest strings are
`()` and `(())()`. (Verified: the PDA simulator agrees with the grammar on
every string of length ≤ 10.)

</details>

---

## Mid Semester Examination Set A — Oct 2026 (15 marks, 25 min)

Source: `sources/assessments/CD MidSem 2026 Written Set A.docx.pdf`, pp. 1–5.
Course code CSA01C4201, Theory of Computation & Compiler Design.
"Please complete the solutions in this paper. No additional sheet is
required."

### Q1 (10 marks) — Canonical LR(1) table from a given automaton · block 06

> The following grammar has terminals 0, 1, and 2, and non-terminals S
> (start symbol), T, E, F, and A.
>
>     (1) S → 0 T     (2) S → E 2     (3) S → F 1
>     (4) T → E 1     (5) T → F 2     (6) E → A
>     (7) F → A       (8) A → ε
>
> The LR(1) automaton for this grammar given below.
>
> Using the LR(1) automaton, construct the (canonical) LR(1) parsing table
> for the grammar (number the productions as given). GOTO values are already
> filled. From the table, justify that the given grammar is (canonical) LR(1).

The paper draws the LR(1) automaton as a diagram (p. 2). Here it is as a
table: each row is one box of the diagram, and "Transitions" lists the
arrows leaving it (`E→11` means the arrow labelled E goes to State 11).
Items are written `item , lookahead`; `1/2` means two items with lookaheads
1 and 2.

| State | Items | Transitions |
| --- | --- | --- |
| 0 | S′ → .S, $<br>S → .0T, $<br>S → .E2, $<br>S → .F1, $<br>E → .A, 2<br>F → .A, 1<br>A → ., 1/2 | S→1, 0→2, A→9, F→10, E→11 |
| 1 | S′ → S., $ | $ → Accept |
| 2 | S → 0.T, $<br>T → .E1, $<br>T → .F2, $<br>E → .A, 1<br>F → .A, 2<br>A → ., 1/2 | T→3, E→4, F→5, A→6 |
| 3 | S → 0T., $ | |
| 4 | T → E.1, $ | 1→7 |
| 5 | T → F.2, $ | 2→8 |
| 6 | E → A., 1<br>F → A., 2 | |
| 7 | T → E1., $ | |
| 8 | T → F2., $ | |
| 9 | E → A., 2<br>F → A., 1 | |
| 10 | S → F.1, $ | 1→12 |
| 11 | S → E.2, $ | 2→13 |
| 12 | S → F1., $ | |
| 13 | S → E2., $ | |

Blank table given in the paper (pp. 2–3). ACTION and GOTO are the two
halves; only the GOTO cells below are pre-filled, every other cell is blank:

| State | 0 | 1 | 2 | $ | S | T | E | F | A |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | | | | | 1 | | 11 | 10 | 9 |
| 1 | | | | | | | | | |
| 2 | | | | | | 3 | 4 | 5 | 6 |
| 3–13 | | | | | | | | | |

[10 marks]

<details><summary>Model answer</summary>

**Rules used** (Lecture 13 file `Lecture19.pdf`, p. 29):
- `[A → α.aβ, b]` in Iᵢ and GOTO(Iᵢ, a) = Iⱼ ⇒ ACTION[i, a] = sj.
- `[A → α., a]` in Iᵢ, A ≠ S′ ⇒ ACTION[i, a] = r(n) for that production —
  **only on the item's own lookahead a**, not on all of FOLLOW(A).
- `[S′ → S., $]` in Iᵢ ⇒ ACTION[i, $] = acc. Empty cells = error.

**Canonical LR(1) parsing table**

| State | 0 | 1 | 2 | $ | S | T | E | F | A |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | s2 | r8 | r8 | | 1 | | 11 | 10 | 9 |
| 1 | | | | acc | | | | | |
| 2 | | r8 | r8 | | | 3 | 4 | 5 | 6 |
| 3 | | | | r1 | | | | | |
| 4 | | s7 | | | | | | | |
| 5 | | | s8 | | | | | | |
| 6 | | r6 | r7 | | | | | | |
| 7 | | | | r4 | | | | | |
| 8 | | | | r5 | | | | | |
| 9 | | r7 | r6 | | | | | | |
| 10 | | s12 | | | | | | | |
| 11 | | | s13 | | | | | | |
| 12 | | | | r3 | | | | | |
| 13 | | | | r2 | | | | | |

How the reduce cells were filled:
- States 0 and 2: `A → ., 1/2` ⇒ r8 on 1 and on 2.
- State 6: `E → A., 1` ⇒ r6 on 1; `F → A., 2` ⇒ r7 on 2.
- State 9: `E → A., 2` ⇒ r6 on 2; `F → A., 1` ⇒ r7 on 1.
- States 3, 7, 8, 12, 13: the complete item has lookahead $ ⇒ r1, r4, r5,
  r3, r2 on $.

**Justification.** Every ACTION cell holds at most one entry: no
shift/reduce and no reduce/reduce conflict. In particular, the two states
that can reduce A to E or F (6 and 9) separate the reductions by lookahead
(state 6: E on 1, F on 2; state 9: E on 2, F on 1). Therefore the grammar is
**canonical LR(1)**.

Useful extra remarks (often credited):
- The grammar is **not SLR(1)**: FOLLOW(E) = FOLLOW(F) = {1, 2}, so an SLR
  table would put both r6 and r7 in state 6/9 on 1 and on 2.
- It is **not LALR(1)** either: states 6 and 9 have the same core
  {E → A., F → A.}; merging them gives `E → A., 1/2` and `F → A., 1/2`, a
  reduce/reduce conflict on both 1 and 2. This is exactly the
  "LR(1) but not LALR(1)" situation shown in Lecture 13 p. 39.

Verified: an LR(1) builder reproduces the 14 states (same item sets, paper
numbering mapped), gives exactly this ACTION table with zero conflicts, and
reports the 6+9 merge conflict.

</details>

### Q2 (5 marks) — Lex + Yacc calculator, fill the blanks · block 03 (+06)

> Consider the two source files below used to evaluate a mathematical
> expression. Complete the missing elements as required by the instructions
> inside the comment blocks.

**Part 1: Lexer File (Expr.l file)**

```lex
%{
#include <stdio.h>
#include <stdlib.h>
#define YYSTYPE double
#include "y.tab.h"
%}

/* TEST ITEM 1: Regular Expression for 'num'
   Matches positive numbers, including integers and optional decimal fractions. */

_______________________________________________________

%%

{num} {
      /* TEST ITEM 2: Fetch Decimal Value of Input Number
         Converts the matched text token (yytext) into a floating-point number
         and assigns it to the parser's semantic value placeholder. */
        __________________ = atof(yytext);
        return NUM;
      }
[ \t] ; /* Skip spaces and tabs */
\n { return '\n'; }
.     { return yytext[0]; }
%%

int yywrap() {
   return 1;
}
```

**Part 2: Parser File (Expr.y file)**

```yacc
%{
#include <stdio.h>
#include <stdlib.h>
#include <math.h>

#define YYSTYPE double   /* Global configuration to ensure all semantic values handle decimals*/

int yylex(void);
void yyerror(const char *s);
%}

%token NUM

%%
lines: lines line
   | /* empty */
   ;

line : expr '\n' { printf("Result = %g\n", $1); }
   | '\n'
   | error '\n' { yyerrok; }   /* Error recovery to keep the calculator loop alive */
   ;

expr : expr '+' term { $$ = $1 + $3; }
   | term
   ;

term : term '*' pow { $$ = $1 * $3; }
   | pow
   ;

/* TEST ITEM 3: Grammar Rules for Exponentiation Operator
   Define the production rules to implement the exponentiation operator ('^').
   Fill in only the right-hand side (RHS) of the rules. */
pow : _____________________________ { $$ = pow($1, $3); }
     | _____________________________   /*No action to be defined*/
     ;

factor : '(' expr ')' { $$ = $2; }
     | NUM            { $$ = $1; }
     ;

%%

void yyerror(const char *s) {
  fprintf(stderr, "Syntax Error: Incorrect expression\n");
}

int main() {
   printf("Enter mathematical expressions:\n");

/* TEST ITEM 4: Function Call to Initiate the Program
   Invoke the function to start processing tokens from the input stream. */
    _____________________________

    return 0;
}
```

**Part 3: Compilation and Execution**

**TEST ITEM 5:** Following the initial generation steps below:

1. `flex Expr.l`
2. `yacc -d Expr.y`

Write the terminal command required to complete the build process.

3\. \_\_\_\_\_\_\_\_\_\_\_\_ (Command to compile the project into an executable
named **result**).

[5 marks]

<details><summary>Model answer</summary>

| Item | Answer | Why |
| --- | --- | --- |
| 1 | `num   [0-9]+(\.[0-9]+)?` | Definitions section: name, then pattern. One or more digits, then an optional group "dot followed by one or more digits". Rejects `5.` and `.5`, as "positive numbers with optional decimal fraction" requires. |
| 2 | `yylval` | The lexer passes a token's semantic value to the parser through `yylval` (type `YYSTYPE`, here `double`). Lecture 07 p. 4 uses the same `yylval… = atof(yytext)`. |
| 3 | `pow : factor '^' pow { $$ = pow($1, $3); }` and `\| factor` | `$1` = factor, `$3` = pow, as the action requires. Recursion on the **right** makes `^` right-associative (2^3^2 = 2^9 = 512) and the new level sits below `term`, so `^` binds tighter than `*`. The second alternative is the chain rule `factor` (default action `$$ = $1`). |
| 4 | `yyparse();` | `yyparse()` starts the parser, which calls `yylex()` for each token (Lex/Yacc guide p. 5). |
| 5 | `gcc lex.yy.c y.tab.c -o result -lm` | Compile the scanner (`lex.yy.c`) and parser (`y.tab.c`) together; `-o result` names the executable; `-lm` links the math library for `pow()`. (`yywrap` is defined, so `-ll` is not needed.) |

Sample run (expected): input `2^3^2` → `Result = 512`; `2.5*2+1` →
`Result = 6`.

Lab evidence: `sources/labs/lecture-15/expr1.y` is the same calculator
skeleton with the build `flex expr1.l`, `bison -dy expr1.y`,
`gcc lex.yy.c y.tab.c -o output`.

</details>

---

## Re-Mid Semester Examination Set B — Oct 2026 (15 marks, 25 min)

Source: `sources/assessments/CD MidSem 2026 Written Set B_2023.pdf`, pp. 1–5.
Course code CSA01C4201. "Please complete the solutions in this paper."

### Q1 (10 marks) — SLR(1) table from a given LR(0) automaton · block 06

> Consider the unambiguous if-else grammar.
>
>     statement → matched | open
>     matched   → if cond matched else matched | unconditional
>     open      → if cond matched else open | if cond statement
>
> Let us use the short-cut names S (statement), M (matched), O (open), i (if
> cond), e (else), and u (unconditional), where the upper-case letters stand
> for non-terminals, and the lower-case letters for terminals. Using left
> factoring, we restate these rules as follows.
>
>     (1) S → M       (2) S → O       (3) M → i M e M
>     (4) M → u       (5) O → i T     (6) T → M e O     (7) T → S
>
> FOLLOW functions of non-terminals are:
>
>     FOLLOW(S) = {$}
>     FOLLOW(M) = {e,$}
>     FOLLOW(O) = {$}
>     FOLLOW(T) = {$}
>
> The LR(0) automaton for this grammar is given below:
>
> Using the above information, derive the SLR(1) (simple LR(1)) parsing
> table. Number the productions as given. GOTO values are already filled.
> Justify from the parsing table whether the grammar in question is SLR(1).

The paper draws the LR(0) automaton as a diagram (p. 2). Here it is as a
table: each row is one box of the diagram, and "Transitions" lists the
arrows leaving it (`M→I6` means the arrow labelled M goes to I6).

| State | Items | Transitions |
| --- | --- | --- |
| I0 | S′ → .S<br>S → .M<br>S → .O<br>M → .iMeM<br>M → .u<br>O → .iT | S→I1, M→I2, O→I3, i→I4, u→I5 |
| I1 | S′ → S. | $ → Accept |
| I2 | S → M. | |
| I3 | S → O. | |
| I4 | M → i.MeM<br>O → i.T<br>M → .iMeM<br>M → .u<br>T → .MeO<br>T → .S<br>S → .M<br>S → .O<br>O → .iT | M→I6, T→I7, S→I8, O→I3, i→I4 (self-loop), u→I5 |
| I5 | M → u. | |
| I6 | M → iM.eM<br>T → M.eO<br>S → M. | e→I9 |
| I7 | O → iT. | |
| I8 | T → S. | |
| I9 | M → iMe.M<br>T → Me.O<br>M → .iMeM<br>M → .u<br>O → .iT | M→I10, O→I11, i→I4, u→I5 |
| I10 | M → iMeM. | |
| I11 | T → MeO. | |

Blank table given in the paper (p. 3). ACTION columns i, e, u, $ and GOTO
columns S, M, O, T; only these GOTO cells are pre-filled:

| State | i | e | u | $ | S | M | O | T |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | | | | | 1 | 2 | 3 | |
| 1–3 | | | | | | | | |
| 4 | | | | | 8 | 6 | 3 | 7 |
| 5–8 | | | | | | | | |
| 9 | | | | | | 10 | 11 | |
| 10–11 | | | | | | | | |

[10 marks]

<details><summary>Model answer</summary>

**Rules used** (Lecture 13 file `Lecture19.pdf`, p. 13):
- `A → α.aβ` in Iᵢ, GOTO(Iᵢ, a) = Iⱼ ⇒ ACTION[i, a] = sj.
- `A → α.` in Iᵢ (A ≠ S′) ⇒ ACTION[i, a] = r(n) **for every a in FOLLOW(A)**.
- `S′ → S.` in Iᵢ ⇒ ACTION[i, $] = acc.

**SLR(1) parsing table**

| State | i | e | u | $ | S | M | O | T |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | s4 | | s5 | | 1 | 2 | 3 | |
| 1 | | | | acc | | | | |
| 2 | | | | r1 | | | | |
| 3 | | | | r2 | | | | |
| 4 | s4 | | s5 | | 8 | 6 | 3 | 7 |
| 5 | | r4 | | r4 | | | | |
| 6 | | s9 | | r1 | | | | |
| 7 | | | | r5 | | | | |
| 8 | | | | r7 | | | | |
| 9 | s4 | | s5 | | | 10 | 11 | |
| 10 | | r3 | | r3 | | | | |
| 11 | | | | r6 | | | | |

How the reduce cells were filled:
- I2 `S → M.` and I3 `S → O.`: FOLLOW(S) = {$} ⇒ r1, r2 on $.
- I5 `M → u.` and I10 `M → iMeM.`: FOLLOW(M) = {e, $} ⇒ r4, r3 on e and $.
- I7 `O → iT.`: FOLLOW(O) = {$} ⇒ r5. I8 `T → S.`: FOLLOW(T) = {$} ⇒ r7.
  I11 `T → MeO.`: FOLLOW(T) = {$} ⇒ r6.
- I6 has both a shift (`M → iM.eM`, `T → M.eO` on e ⇒ s9) and a complete
  item (`S → M.` ⇒ r1 on FOLLOW(S) = {$}).

**Justification.** The only state with both a shift and a reduce item is
I6. It shifts on `e` and reduces S → M only on `$`. Since
e ∉ FOLLOW(S) = {$}, the two actions fall in different cells. No cell has
more than one entry (no shift/reduce, no reduce/reduce conflict), so the
grammar **is SLR(1)**. This is the payoff of the matched/open rewrite: the
dangling-else conflict of the ambiguous if-else grammar (Lecture 11 p. 2–3)
has disappeared.

Verified: an LR(0) builder reproduces the 12 item sets and transitions
(numbering mapped to the paper's), recomputes the printed FOLLOW sets, and
fills exactly this table with zero conflicts.

</details>

### Q2 (5 marks) — Lex word/char/line counter, fill the blanks + output · block 03

> An incomplete Lex (.l) program designed to count characters (nchar), words
> (nword), and lines (nline), as well as isolate the longest continuous
> non-whitespace sequence in an input stream, is given below. Analyze the
> program structure and fulfill the requirements specified in Items 1
> through 5.

```lex
%{
#include <string.h>
#include <stdio.h>

int nchar = 0, nword = 0, nline = 0;
int longest = 0;
char longWord[256] = "";
%}

%option noyywrap

%%

\n          {
/* ITEM 1: Update the required counter when a newline is matched. */
            nline++;
            ____________________; }

[^ \t\n]+ {
/* ITEM 2: Update the required counters when a non-whitespace sequence is matched. */
                ____________________;
                ____________________;

/* ITEM 3: Task is to find the longest continuous non-whitespace sequence.
   Fill in the if condition, and the first two arguments of string copy */
             if (____________________________________) {
                 longest = yyleng;
                 strncpy(____________________, __________________, sizeof(longWord) - 1);
                 longWord[sizeof(longWord) - 1] = '\0';
             }
         }

.        { nchar++; }
%%

int main(void) {
    yylex();

    printf("Chars\tWords\tLines\n");
    printf("%d\t%d\t%d\n", nchar, nword, nline);

/* ITEM 4: Provide the missing second and third arguments. */
    printf("Longest word is: %s (Length: %d)\n",___________________,________________);

    return 0;
}
```

> **TEST ITEM 5:** If a user sends the following interactive console
> execution input line:
>
>     Hi All !!!!!
>
> What is the output of the last printf statement?
>
>     Longest word is:____________ (Length:______ )
>
> [5 marks]

<details><summary>Model answer</summary>

| Item | Answer | Why |
| --- | --- | --- |
| 1 | `nchar++` | A newline is also a character. |
| 2 | `nword++;` and `nchar += yyleng;` | One match of `[^ \t\n]+` is one word; `yyleng` is its length in characters. |
| 3 | condition `yyleng > longest`; `strncpy(longWord, yytext, …)` | Destination first, source (`yytext`, the matched text) second. Strict `>` keeps the first word of the maximum length. |
| 4 | `longWord, longest` | `%s` ← the stored word, `%d` ← its length. |
| 5 | `Longest word is: !!!!! (Length: 5)` | The rule `[^ \t\n]+` matches **any** non-whitespace run, punctuation included. Words: `Hi` (2), `All` (3), `!!!!!` (5). |

Whole program output for that input line (with its newline):

```
Chars	Words	Lines
13	3	1
Longest word is: !!!!! (Length: 5)
```

(13 = 2 + 1 space + 3 + 1 space + 5 + 1 newline.)

Verified: the completed file was built with `flex` + `gcc` and run with
`printf 'Hi All !!!!!\n'`; the output is exactly as above. The program
merges two lab files, `sources/labs/lecture-15/countLWC.l` and
`LongestW.l` (the lab version only counts `[a-zA-Z]+`, which would give
`All`; the exam version deliberately changes the pattern).

</details>

---

## Contest 2 Set A — Nov 2026 (25 marks, 60 min)

Source: `sources/assessments/_TOC & CD_ Contest 2 _ Set A _ 2023 Batch.pdf`,
pp. 1–6. Course code CSA421. Calculator prohibited. Section A MCQs
(1 × 10 = 10), Section B Puzzles (4 × 2.5 = 10), Section C Match the column
(1 × 5 = 5).

### Section A, Q1 (1 mark) — Type constructors · block 07

> Which of the following is commonly considered a type constructor?
>
> - A. Array
> - B. Assignment
> - C. Comparison
> - D. Branch

<details><summary>Model answer</summary>

**A. Array.** A type constructor builds a new type from types:
array(I, T), product T1 × T2, record, pointer(T), function D → R
(Lecture 18 `Lec24_Type Checking`, pp. 3–4). The others are statements or
operators, not types.

</details>

### Section A, Q2 (1 mark) — TM components · block 08

> Which component stores symbols in a Turing machine?
>
> - A. Tape
> - B. State register
> - C. Transition table only
> - D. Input grammar

<details><summary>Model answer</summary>

**A. Tape.** The tape holds input, scratch work and answer, one symbol per
cell; the state register only remembers which step of the plan we are on
(Lecture 20 `Lec27_Turing_Machines`, p. 3).

</details>

### Section A, Q3 (1 mark) — Triples · block 07

> Which three-address code implementation uses only three fields (op, arg1,
> arg2) and refers to intermediate results by their instruction position
> rather than using explicit temporary names?
>
> - A. Quadruples
> - B. Triples
> - C. Syntax trees
> - D. Postfix notation

<details><summary>Model answer</summary>

**B. Triples.** No result field; a result is referred to by its position,
e.g. `(2)` (Lecture 19 `Lec25_ Intermediate Code Generation_Part1`, p. 13).
Quadruples have four fields including `result`.

</details>

### Section A, Q4 (1 mark) — Static typing · block 07

> Which statement best describes a statically typed language?
>
> - A. Type checking is skipped completely
> - B. Types are determined only after execution
> - C. Variables cannot change values
> - D. Types are checked mainly before execution

<details><summary>Model answer</summary>

**D.** Static checks are done during compilation; dynamic checks at run
time (Lecture 18, p. 2).

</details>

### Section A, Q5 (1 mark) — Post-order type checking · block 07

> Why is post-order traversal useful for type checking an expression AST?
>
> - A. Parent nodes are checked before children
> - B. Child types are available before checking the parent
> - C. Variables need not be declared
> - D. Symbol tables become unnecessary

<details><summary>Model answer</summary>

**B.** Post-order visits children first, so E₁.type and E₂.type exist when
the rule for E → E₁ + E₂ runs (synthesized attributes; Lecture 14 file
`Lecture 21`, p. 11).

</details>

### Section A, Q6 (1 mark) — S-attributed ⊂ L-attributed · block 07

> Why is every S-attributed syntax-directed definition (SDD) also considered
> L-attributed?
>
> - A. S-attributed definitions allow inherited attributes to depend on right siblings
> - B. S-attributed definitions use only synthesized attributes, so L-attributed restrictions on inherited attributes are vacuously satisfied
> - C. S-attributed definitions require building a dependency graph before parsing
> - D. S-attributed definitions restrict semantic actions to the leftmost symbol of a production

<details><summary>Model answer</summary>

**B.** L-attributed only restricts inherited attributes (they may depend on
the parent's inherited attributes and on left siblings). An S-attributed
SDD has no inherited attributes, so there is nothing to violate.

</details>

### Section A, Q7 (1 mark) — Structural equivalence · block 07

> Two separately declared records have the same field types in the same
> order. Under structural equivalence, they are generally:
>
> - A. Equivalent
> - B. Invalid
> - C. Unrelated
> - D. Dynamically typed

<details><summary>Model answer</summary>

**A. Equivalent.** Structural equivalence compares structure, not names
(Lecture 18, p. 10: `vector` and `weight` are both array[1..10] of real, so
x, y, z are structurally equivalent; under name equivalence z differs).

</details>

### Section A, Q8 (1 mark) — SDT action placement · block 07

> When converting an L-attributed SDD into a syntax-directed translation
> scheme (SDT), which rule governs the placement of semantic actions?
>
> - A. All semantic actions must be placed at the extreme right end of every production body
> - B. An inherited attribute for a RHS symbol must be computed in an action placed before that symbol, without referencing synthesized attributes of symbols to the right of the action
> - C. Synthesized attributes of the LHS nonterminal must be computed before any RHS symbols are parsed
> - D. Actions computing inherited attributes must be placed after the symbol that uses them

<details><summary>Model answer</summary>

**B.** Inherited attribute of X: action immediately before X, using only
what is already known (parent's inherited, left siblings). Synthesized
attribute of the head: action at the end of the body.

</details>

### Section A, Q9 (1 mark) — TAC for an expression · block 07

> Which TAC correctly represents:
>
>     x = a + b * c
>
> | A. | B. | C. | D. |
> | --- | --- | --- | --- |
> | `t1 = a + b`<br>`x = t1 * c` | `t1 = b * c`<br>`t2 = a + t1`<br>`x = t2` | `t1 = a * c`<br>`x = t1 + b` | `t1 = a + c`<br>`x = t1 * b` |

<details><summary>Model answer</summary>

**B.** `*` has higher precedence, so `b * c` is computed first, then added
to `a`; each TAC line has at most one operator (Lecture 19 p. 6:
`x + y * 2` → `t1 = y * 2`, `t2 = x + t1`).

</details>

### Section A, Q10 (1 mark) — Dangling reference · block 09

> What causes a dangling reference during run-time storage management?
>
> - A. Calling a recursive procedure without a base case
> - B. Returning a pointer or reference to a local variable whose activation record is de-allocated upon procedure exit
> - C. Allocating an array whose size is known at compile time in the static data area
> - D. Passing an expression instead of a variable using call-by-value

<details><summary>Model answer</summary>

**B.** Lecture 22 `Run-Time Environments_Part2`, p. 13:
`int *dangle() { int i = 2; return &i; }`.

</details>

### Section B, Q1 (2.5 marks) — Counting temporaries · block 07

> For the expression:
>
>     (a + b) * (c - d) / e
>
> Assume one temporary is generated for every binary operation. How many
> temporaries are needed?
>
> Your Answer: \_\_\_\_\_\_

<details><summary>Model answer</summary>

**4.** Binary operators: `+`, `-`, `*`, `/`.

```
t1 = a + b
t2 = c - d
t3 = t1 * t2
t4 = t3 / e
```

</details>

### Section B, Q2 (2.5 marks) — 1-D array address · block 07

> A one-dimensional integer array A has starting base address baseA=1000,
> first element index low=1, and element size width=4 bytes. Using the 1D
> array address formula, what is the memory location of A[6]?
>
> Your Answer: \_\_\_\_\_\_

<details><summary>Model answer</summary>

**1020.** addr(A[i]) = base + (i − low) × width = 1000 + (6 − 1) × 4 =
1000 + 20 = 1020.

</details>

### Section B, Q3 (2.5 marks) — Parameter passing trace · block 09

> Consider the following code. What are the final values of n and m after
> the revise(&n, m) function call finishes?
>
>     void revise(int *x, int y)
>     { *x = *x + y; y = y * 2; *x = *x - y; }
>
>     int main()
>     { int n = 9, m = 4; revise(&n, m); return 0; }
>
> Your Answer: n = \_\_\_\_\_\_ ; m = \_\_\_\_\_\_

<details><summary>Model answer</summary>

**n = 5; m = 4.** `x` points to n (call by reference via pointer); `y` is a
copy of m (call by value).

| Step | *x (= n) | y | m |
| --- | --- | --- | --- |
| start | 9 | 4 | 4 |
| `*x = *x + y` | 13 | 4 | 4 |
| `y = y * 2` | 13 | 8 | 4 |
| `*x = *x - y` | 5 | 8 | 4 |

Changing the copy `y` never touches m.

</details>

### Section B, Q4 (2.5 marks) — DAG node count · block 07

> Consider the arithmetic expression: x = (a + b) * (a + b) - (a + b). When
> constructing a Directed Acyclic Graph (DAG) using mknode and mkleaf (where
> identical existing nodes are reused rather than duplicated), how many total
> nodes (operators + unique leaf operands) exist in the DAG for the
> right-hand side expression (a + b) * (a + b) - (a + b)?
>
> Your Answer: \_\_\_\_\_\_

<details><summary>Model answer</summary>

**5.** Leaves: `a`, `b` (2). Operators: one shared `+` node for `a + b`,
`*` (both children point to that `+`), `-` (left child `*`, right child the
same `+`) — 3.

DAG as an edge list (each node drawn once):

```
n1 = leaf a
n2 = leaf b
n3 = +(n1, n2)        reused for all three (a + b)
n4 = *(n3, n3)
n5 = -(n4, n3)        root
```

2 + 3 = 5.

</details>

### Section C (5 marks) — Match the column · block 08

> Description: Match each computability concept with the property that best
> defines it.

| Column A | Column B |
| --- | --- |
| A. Recognizable language | 1. Halts on every input |
| B. Church-Turing thesis | 2. May loop on a non-member |
| C. Halting Problem | 3. Same computability as standard TM |
| D. Multi-tape Turing Machine (TM) | 4. Asks whether computation terminates |
| E. Decidable language | 5. Effective computation can be modeled by TM |

<details><summary>Model answer</summary>

**A–2, B–5, C–4, D–3, E–1.**

- Recognizable: accepts members, may reject or loop on non-members.
- Church–Turing: anything computable by an algorithm is computable by a TM.
- Halting Problem: does M halt on w?
- Multi-tape TM: a variant with the same power as one tape.
- Decidable: a decider halts on every input (Lecture 20, pp. 13–14).

</details>

---

## Contest 2 Set B — Nov 2026 (25 marks, 60 min)

Source: `sources/assessments/TOC & CD_ Contest 2 _ Set B _ 2023 Batch.pdf`,
pp. 1–6. Same format as Set A.

### Section A, Q1 (1 mark) — TAC operands · block 07

> Which may appear as a TAC operand?
>
> - A. Constant
> - B. Variable name
> - C. Temporary
> - D. All of these

<details><summary>Model answer</summary>

**D. All of these.** An address in TAC is a name, a constant, or a
compiler-generated temporary (Lecture 19, p. 9).

</details>

### Section A, Q2 (1 mark) — Halting Problem · block 08

> The Halting Problem asks whether:
>
> - A. A program eventually halts on a given input
> - B. A DFA can be minimized
> - C. A grammar is ambiguous
> - D. A stack becomes empty

<details><summary>Model answer</summary>

**A.**

</details>

### Section A, Q3 (1 mark) — Environment mapping · block 09

> In run-time environments, what does the environment map to storage
> locations (l-values)?
>
> - A. R-values
> - B. Variable names
> - C. Machine registers
> - D. Return addresses

<details><summary>Model answer</summary>

**B. Variable names.** Environment: name → location (l-value);
state: location → value (r-value).

</details>

### Section A, Q4 (1 mark) — Short-circuit TAC · block 07

> In translating the boolean expression A && B into Three-Address Code (TAC)
> using short-circuit evaluation, what happens immediately if the relational
> check for A evaluates to false?
>
> - A. B is evaluated to a temporary, then the final result is discarded
> - B. The program halts immediately with a runtime error
> - C. Control jumps directly to the false exit label, completely bypassing the evaluation of B
> - D. Both A and B are assigned to temporaries before jumping to the next block

<details><summary>Model answer</summary>

**C.** `ifFalse A goto Lfalse` — if A is false, A && B is false whatever B
is, so B's code is skipped.

</details>

### Section A, Q5 (1 mark) — Recognizable language · block 08

> A language is recognizable if a Turing machine:
>
> - A. Halts on every input
> - B. Accepts members but may loop on non-members
> - C. Rejects every non-member immediately
> - D. Uses multiple tapes

<details><summary>Model answer</summary>

**B.** (A describes a decider.)

</details>

### Section A, Q6 (1 mark) — TM configuration · block 08

> What constitutes a single "configuration" of a Turing Machine during
> computation?
>
> - A. The set of all possible states and the tape alphabet
> - B. The compiled source code of the Turing Machine's transition function
> - C. The current state, the current tape contents, and the current head position
> - D. The memory addresses of the accept and reject states

<details><summary>Model answer</summary>

**C.** A configuration is a snapshot: state, tape, head position
(Lecture 20, p. 7, written e.g. (q1, ▷bbabba⊔)).

</details>

### Section A, Q7 (1 mark) — Complement of decidable · block 08

> If language L is decidable, what can be concluded about its complement?
>
> - A. It is undecidable
> - B. It is also decidable
> - C. It must be finite
> - D. It is only recognizable

<details><summary>Model answer</summary>

**B.** Swap the accept and reject states of the decider; every run still
halts (Lecture 20, p. 15).

</details>

### Section A, Q8 (1 mark) — Stack frame contents · block 09

> Which is most likely stored in a function's stack frame?
>
> - A. Return address
> - B. Entire executable code
> - C. Heap allocator metadata
> - D. Global data section

<details><summary>Model answer</summary>

**A. Return address** (part of the saved machine status; the activation
record also holds return value, actual parameters, control/access links,
locals and temporaries — Lecture 22, p. 3).

</details>

### Section A, Q9 (1 mark) — Returning from a call · block 09

> If a function alpha calls function beta, which memory structure is
> strictly utilized to ensure the execution successfully returns to alpha
> after beta completes?
>
> - A. Global data section
> - B. Instruction cache
> - C. Stack frame
> - D. Heap memory

<details><summary>Model answer</summary>

**C. Stack frame.** beta's activation record (pushed on the control stack)
holds the return address into alpha.

</details>

### Section A, Q10 (1 mark) — L and complement recognizable · block 08

> If a language L is Turing-recognizable, and its exact complement is also
> Turing-recognizable, what can definitively be concluded?
>
> - A. L is Turing-decidable
> - B. L must be a finite regular language
> - C. L is undecidable
> - D. The languages violate Kleene's theorem

<details><summary>Model answer</summary>

**A.** Run both recognizers in alternation; one must accept, so the
combined machine always halts (Lecture 20, p. 16: L decidable ⇔ L and its
complement both recognizable).

</details>

### Section B, Q1 (2.5 marks) — Active stack frames · block 09

> Suppose:
>
>     main() calls A()
>     A() calls B()
>     B() calls C()
>
> No function has returned yet. How many active stack frames are present?
>
> Your Answer: \_\_\_\_\_\_

<details><summary>Model answer</summary>

**4** — main, A, B, C (one activation record per live call; stack from
bottom: main | A | B | C).

</details>

### Section B, Q2 (2.5 marks) — DAG node count · block 07

> Consider the arithmetic expression: y = (p - q) * (p - q) + (p - q) / r.
> When constructing a Directed Acyclic Graph (DAG) using mknode and mkleaf
> (where identical existing nodes are reused rather than duplicated), how
> many total nodes (operators + unique leaf operands) exist in the DAG for
> the right-hand side expression (p - q) * (p - q) + (p - q) / r?
>
> Your Answer: \_\_\_\_\_\_

<details><summary>Model answer</summary>

**7.** Leaves: `p`, `q`, `r` (3). Operators: one shared `-` (p − q), `*`
(both children = the `-`), `/` (children `-` and `r`), `+` (children `*`
and `/`) — 4. Total 3 + 4 = 7.

</details>

### Section B, Q3 (2.5 marks) — Call-by-reference trace · block 09

> Trace the following code assuming Call-by-Reference parameter passing:
>
>     void adjust(int *x, int *y) { *x = *x * 3; *y = *x - *y; }
>     int main() { int p = 4, q = 5; adjust(&p, &q); return 0; }
>
> After adjust(&p, &q) finishes, what are the final values of p and q?
>
> Your Answer: p: \_\_\_\_\_\_, q: \_\_\_\_\_\_

<details><summary>Model answer</summary>

**p = 12, q = 7.**

| Step | p (= *x) | q (= *y) |
| --- | --- | --- |
| start | 4 | 5 |
| `*x = *x * 3` | 12 | 5 |
| `*y = *x - *y` | 12 | 12 − 5 = 7 |

The second line uses the **updated** p (12), because both are references.

</details>

### Section B, Q4 (2.5 marks) — 2-D row-major address · block 07/09

> A two-dimensional array B[3][5] is stored in row-major order, indexed from
> B[0][0]. Its base address is 2000 and each element occupies 4 bytes. What
> is the address of B[2][3]?
>
> Your Answer: \_\_\_\_\_\_

<details><summary>Model answer</summary>

**2052.** Row-major: addr = base + (i × n_cols + j) × w
= 2000 + (2 × 5 + 3) × 4 = 2000 + 13 × 4 = 2052.

</details>

### Section C (5 marks) — Match the column · block 07/09

> Description: A compiler or runtime designer must choose the most
> defensible correction for each observed problem. Match each case in
> Column A with the best engineering response in Column B.

| Column A — Observed problem | Column B — Best response |
| --- | --- |
| A. A branch's jump target is not yet known during IR emission | 1. Promote the integer operand to the floating-point type before the mixed-type operation |
| B. A returning function leaves a pointer to its expired local variable | 2. Record unresolved jump sites and patch their target labels later |
| C. Identical subexpressions in an AST are re-evaluated redundantly during intermediate code generation. | 3. Replace direct triple indices with an indirect triple table that stores a separate list of pointers to the underlying triples |
| D. An integer is added to a floating-point operand under widening rules | 4. Avoid returning a pointer to automatic storage; return a value or use appropriately long-lived storage |
| E. Moving or optimizing Three-Address Code instructions invalidates operand references that point directly to instruction line numbers | 5. Construct a Directed Acyclic Graph (DAG) by checking for existing identical nodes before allocating new ones |

<details><summary>Model answer</summary>

**A–2, B–4, C–5, D–1, E–3.**

- A: backpatching (leave a hole, fill the label later — Lecture 26 p. 7).
- B: dangling reference (Lecture 22 p. 13).
- C: DAG via mknode/mkleaf reuse (Lecture 19 p. 5).
- D: widening int → real (Lecture 18 p. 6 rule for E₁ + E₂).
- E: indirect triples let instructions be reordered by permuting the
  pointer list (Lecture 19 p. 14).

</details>
