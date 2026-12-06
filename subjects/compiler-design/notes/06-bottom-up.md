# 06 · Bottom-up parsing

> Sources: Lecture 13 (`Lecture 13 - Lecture19.pdf`: LR model, LR(0) items, closure, goto, SLR, LR(1), CLR, LALR, conflicts, ambiguous grammars), Lecture 14 (`Lecture 14 - Lecture 21.pdf` pp. 20–23: Yacc/Bison file, calculator, precedence), Lecture 15 (`Lecture 15 - Lec22_Lex_and_Yacc.pptx.pdf`: Lex/Yacc integration, conflict defaults), Lab 2 (`sources/labs/lecture-15/expr1.y`, `expr1.l`), Mid-Sem Set A Q1, Re-Mid Set B Q1, Mid-Sem Set A Q2 (Yacc parts). *The Compiler Notebook* Unit 3 is used only as a cross-check.
> Exam weight evidence: **both written mid-sems gave 10 of 15 marks to filling an LR parsing table.** Mid-Sem Set A Q1 = canonical LR(1) (CLR) table from a given LR(1) automaton, 10 marks. Re-Mid Set B Q1 = SLR(1) table from a given LR(0) automaton and given FOLLOW sets, 10 marks. Mid-Sem Set A Q2 (5 marks, mixed) also asked for a Yacc grammar rule, the `yyparse()` call and the `gcc` build command. Contest 1 and both Contest 2 forms have no question from this block. End-semester weights are unknown, but this is the single best-evidenced block.

## Big picture

A **parser** checks that the stream of tokens from the lexer fits the grammar and builds the structure (the parse tree). A **bottom-up** parser starts from the tokens (the leaves) and keeps **gluing** groups of symbols into bigger non-terminals until only the start symbol is left. It uses a **stack**: it either pushes the next token (**shift**) or replaces the right side of a rule on top of the stack by its left side (**reduce**). The whole question is *when to shift and when to reduce*, and the answer is written in a **table** (ACTION and GOTO) that we build from **items** (rules with a dot). The four table-builders, weakest to strongest: LR(0) → SLR(1) → LALR(1) → CLR(1). Yacc/Bison (and Python's PLY) build an LALR(1) table for you. [Lecture 13 pp. 2–3]

> **Analogy:** Building a Lego model from a picture, but backwards. You pick up bricks one at a time (shift). As soon as the bricks in your hand match a sub-assembly in the manual ("these 3 bricks = one wheel"), you snap them together (reduce). The manual page you are on is the **state**; the table tells you, for the next brick in the box, whether to pick it up or to snap.

> **Yaad rakho:** Shift = token utha ke stack pe rakho. Reduce = stack ke upar ka right side hata ke left side rakh do. Table bas yeh batata hai ki kab kya karna hai.

## Concepts

### Shift, Reduce, Accept & Error Actions

**Plain meaning.** At every step the parser looks at two things: the state on top of its stack and the next input token. The table cell for that pair says one of four things:

| Action | Written in table as | What the parser does |
| --- | --- | --- |
| Shift | `sN` (e.g. `s5`) | Push the token and go to **state** N. Advance the input. |
| Reduce | `rN` (e.g. `r3`) | Use **production number** N, A → β. Pop \|β\| states, look at the state now on top, push GOTO[that state, A]. Input does **not** move. |
| Accept | `acc` | Input is `$` and the stack holds S′ → S done. Stop: the string is correct. |
| Error | blank cell | No legal move: syntax error. |

**Tiny example.** In the expression table, ACTION[0, id] = `s5`: in state 0, seeing `id`, push it and go to state 5. ACTION[5, +] = `r6`: in state 5, seeing `+`, reduce by rule (6) F → id. [Lecture 13 p. 20]

**Exam notation** [Lecture 13 pp. 5–6, 13]:
- If action[sm, ai] = shift s: push s, advance input.
- If action[sm, ai] = reduce A → β: pop r = |β| states, then push goto[s(m−r), A].
- If action = accept: stop. If action = error: attempt recovery.

**Exam tip:** `s` + **state** number, `r` + **production** number. Mixing them up loses the whole table. GOTO cells hold only a plain number (no `s`).

### Parse stack and input buffer

**Plain meaning.** The **stack** remembers what we have already read and grouped (as states; symbols are optional). The **input buffer** holds the tokens not yet read, ending with `$` (end marker).

**Exam notation.** A configuration is the pair (s0 s1 … sm, ai ai+1 … an $), stack top on the **right**. It stands for the right-sentential form X1 X2 … Xm ai … an. [Lecture 13 p. 5]

The instructor writes traces in two equivalent layouts:

```text
Layout 1 (Lecture 13 p. 17): states and symbols interleaved in one column
Step | Stack       | Input | Action
2    | 0 ( 2       | )$    | Reduce S → ε (r2)

Layout 2 (Lecture 13 p. 20): states only in STACK, symbols in a separate column
     | STACK   | SYMBOLS | INPUT    | ACTION
(5)  | 0 2 7   | T *     | id+id$   | shift
```

**Driver loop** [Lecture 13 p. 6]:

```text
push s0
token := next_token()
repeat
  s := top of stack
  if action[s,token] = 'shift si'      then push si; token := next_token()
  else if action[s,token] = 'reduce A→β' then pop |β| states; s' := top; push goto[s',A]
  else if action[s,token] = 'accept'   then done
  else error
```

**Exam tip:** In Layout 1 each symbol has a state after it, so a reduce by A → β pops **2·|β|** entries; in Layout 2 it pops **|β|** states. A reduce by an ε-rule pops nothing.

### LR(0) items — dotted productions

**Plain meaning.** An **item** is a grammar rule with a dot `•` somewhere on its right side. The dot says "I have already seen everything to the left of the dot; I hope to see what is on the right."

**Tiny example** [Lecture 13 p. 8]: A → XYZ gives 4 LR(0) items:

```text
A → •XYZ    (seen nothing yet)
A → X•YZ    (seen X)
A → XY•Z    (seen X Y)
A → XYZ•    (seen everything: ready to reduce)
```

An ε-rule A → ε gives exactly **one** item, `A → •`, and it is already complete (dot at the end).

**Augmented grammar** [Lecture 13 p. 9]: add S′ → S with a new start symbol S′. The start item is S′ → •S ("we hope to read a whole S"). Item S′ → S• means "accept on `$`".

**Kernel vs closure items.** Kernel items: S′ → •S plus every item whose dot is not at the far left. Closure items: the `B → •γ` items added by closure.

### Closure operation

**Plain meaning.** If the dot is just before a non-terminal B, then "I hope to see B next" also means "I hope to see the *start* of any B-rule". So add `B → •γ` for every B-rule, and repeat for anything new.

> **Analogy:** You plan to "make tea". That means you are also at the start of "boil water", and boiling water means you are at the start of "fill kettle". Closure writes down all these "start-of" plans at once.

**Algorithm** [Lecture 13 p. 11]:

```text
closure(I) ← I
repeat until no more changes
  for each A → α•Bβ in closure(I)
    for each production B → γ with B → •γ not in closure(I)
      add B → •γ to closure(I)
```

**Tiny example** (expression grammar, Lecture 13 p. 19): closure({E′ → •E}) = I0:

```text
E′ → •E          (start)
E  → •E + T      E → •T        (dot before E → add all E-rules)
T  → •T * F      T → •F        (dot before T → add all T-rules)
F  → •( E )      F → •id       (dot before F → add all F-rules)
```

### GOTO function

**Plain meaning.** goto(I, X) = "where do I go from state I after reading symbol X?" Take every item in I with the dot **just before X**, move the dot past X, then take the closure.

**Definition** [Lecture 13 p. 12]: goto(I, X) = closure({A → αX•β | A → α•Xβ ∈ I}).

**Tiny example:** I = {E′ → E•, E → E•+T}; goto(I, +) = closure({E → E+•T}) = {E → E+•T, T → •T*F, T → •F, F → •(E), F → •id} = I6. [Lecture 13 pp. 12, 19]

If no item has the dot before X, goto(I, X) is empty: no arrow.

### Canonical LR(0) automaton — state construction

**Plain meaning.** Start with I0 = closure({S′ → •S}). For every state and every grammar symbol, compute goto. If the result is a new item set, it becomes a new state; if it equals an existing set, just draw the arrow to the old one (this is how loops appear). Stop when nothing new appears. The states are the **canonical LR(0) collection**. [Lecture 13 pp. 10, 12]

```text
1. C ← { closure({S′ → •S}) }
2. repeat until no more changes:
     for each I in C, for each grammar symbol X
       if goto(I,X) is not empty and not in C: add goto(I,X) to C
```

**Exam tip:** Compare the **whole** item set when deciding "new or old". In Re-Mid B, goto(I9, i) = {M → i•MeM, O → i•T} + closure, which is exactly I4, so the arrow from I9 on `i` goes back to I4.

### SLR(1) ACTION & SLR(1) GOTO table population

**Plain meaning.** Turn each state into a table row. Arrows on terminals become shifts; arrows on non-terminals become GOTO numbers; complete items become reduces, placed only under the tokens that can legally **follow** the left-side non-terminal.

**Rules** [Lecture 13 p. 13]:
1. Build C = {I0, …, In}, the LR(0) collection of G′. Row i comes from Ii.
2. (a) If [A → α•aβ] is in Ii and goto(Ii, a) = Ij (a a terminal): ACTION[i, a] = **shift j**.
   (b) If [A → α•] is in Ii (A ≠ S′): ACTION[i, a] = **reduce A → α** for **every a in FOLLOW(A)**.
   (c) If [S′ → S•] is in Ii: ACTION[i, $] = **accept**.
3. If goto(Ii, A) = Ij for non-terminal A: GOTO[i, A] = j.
4. All other entries are error (blank).
5. The start state is the one containing S′ → •S.

If any cell gets two entries, the grammar is **not SLR(1)**. [Lecture 13 pp. 14, 22]

### SLR(1) parse trace

**Plain meaning.** Run the driver loop on a string, writing one row per move, until `accept` or `error`. See the worked examples for "( )" [Lecture 13 p. 17] and "id*id+id" [Lecture 13 p. 20].

**Row-making rule.** Read (top state, first input symbol) → cell. `sN`: append N (and the symbol), drop the first input symbol. `rN`: pop |β|, look up GOTO[new top, A], push it, input unchanged. Stop at `acc`/blank.

### LR(1) items: lookahead computation

**Plain meaning.** SLR reduces on the whole FOLLOW set, which is sometimes too generous and causes false conflicts. An **LR(1) item** carries one extra token, the **lookahead**: "reduce this rule only if the next token is exactly this". [Lecture 13 pp. 23–25]

**Notation:** [A → α•β, a]. Several items with the same core are written together as `A → •d, c/d` (lookaheads c or d). [Lecture 13 p. 31]
- For [A → α•, a]: reduce only if the next input is a.
- For [A → α•β, a] with β ≠ ε: the lookahead has no effect yet; it is carried along.

**Closure for LR(1)** [Lecture 13 p. 26]: if [A → α•Bβ, a] is in the set, then for each B → γ and **each terminal b in FIRST(βa)**, add [B → •γ, b].

> **Yaad rakho:** Lookahead = FIRST of "jo B ke baad likha hai" + purana lookahead. Agar B ke baad kuch nahi, toh purana lookahead hi copy karo.

**Tiny example** (Mid-Sem Set A, state 0):

```text
[S → •E 2, $]  : B = E, β = "2"  → FIRST(2 $) = {2}  → add [E → •A, 2]
[S → •F 1, $]  : B = F, β = "1"  → FIRST(1 $) = {1}  → add [F → •A, 1]
[E → •A, 2]    : B = A, β = ε    → FIRST(2)   = {2}  → add [A → •, 2]
[F → •A, 1]    : B = A, β = ε    → FIRST(1)   = {1}  → add [A → •, 1]
written as  A → •, 1/2
```

**GOTO for LR(1)** [Lecture 13 p. 27]: move the dot exactly as in LR(0); the lookahead is **copied unchanged**; then take LR(1) closure. **Start state:** closure({[S′ → •S, $]}). [Lecture 13 p. 28]

### CLR(1) table construction

**Plain meaning.** Same as the SLR table, except a complete item [A → α•, a] puts `reduce` **only under its own lookahead a**, not under all of FOLLOW(A). [Lecture 13 p. 29]

1. Build the canonical collection of LR(1) item sets for G′.
2. [A → α•aβ, b] in Ii and goto(Ii, a) = Ij → ACTION[i, a] = shift j.
   [A → α•, a] in Ii, A ≠ S′ → ACTION[i, a] = reduce A → α.
   [S′ → S•, $] in Ii → ACTION[i, $] = accept.
   Any conflicting entries → grammar is **not LR(1)**.
3. goto(Ii, A) = Ij → GOTO[i, A] = j. 4. Others are errors. 5. Start state contains [S′ → •S, $].

**Exam tip:** In a CLR question the lookaheads are printed after the comma in each state box. You do **not** need FOLLOW; just read the lookaheads.

### LALR(1): state merging by core

**Plain meaning.** CLR often has several states that contain the **same items** and differ only in their lookaheads. The **core** of an LR(1) state is its set of items with the lookaheads erased. LALR merges all states with the same core into one, taking the **union** of their lookaheads. Result: the same number of states as SLR/LR(0), but sharper reduce decisions than SLR. Yacc builds LALR. [Lecture 13 pp. 34–36]

**Method** [Lecture 13 p. 36]:
1. Build the canonical LR(1) collection.
2. Merge all sets with the same core (name the merged state by joining numbers, e.g. I3 + I6 → I36).
3. Build the ACTION table exactly as for CLR.
4. goto(merged J, X) = the merged state containing goto(I1, X).

**Tiny example** (S → CC): I3 + I6 → I36, I4 + I7 → I47, I8 + I9 → I89; 10 states become 7. [Lecture 13 p. 35]

**Conflicts after merging** [Lecture 13 p. 38]: merging **never creates a new shift-reduce conflict** (shifts don't use lookaheads), but it **may create a reduce-reduce conflict**. If no conflict appears, the grammar is LALR(1).

**Error detection** [Lecture 13 pp. 40–42]: a CLR parser never makes even one reduction before reporting an error; SLR and LALR may make some extra reductions first; but no LR parser ever shifts an erroneous token.

### Shift-reduce conflict: cause, detection & resolution

**Plain meaning.** In one cell, the parser could both shift the next token and reduce by some rule. [Lecture 13 p. 21]

- **Cause:** a state contains a complete item A → α• and also an item B → γ•aδ, and the reduce lookahead set (FOLLOW(A) in SLR, the item's lookahead in CLR) contains the same terminal a. Typical sources: an ambiguous grammar (E → E+E | E*E, dangling else) or an SLR FOLLOW set that is too coarse.
- **Detection:** fill the table; a cell holding both `sN` and `rM` (e.g. action[2, =] = s6 and r5 in the S → L=R grammar). [Lecture 13 p. 22]
- **Resolution:**
  1. Use a stronger method: CLR/LALR lookaheads split the state (S → L=R becomes conflict-free in CLR). [Lecture 13 p. 24]
  2. Rewrite the grammar (layered E/T/F grammar; matched/open if-else grammar of Re-Mid B).
  3. Keep the ambiguous grammar and pick one action using **precedence and associativity** [Lecture 13 pp. 43–47]. Yacc: `%left`, `%right`, `%nonassoc`.
  4. Yacc's default with no declaration: **shift** (so `else` attaches to the nearest `if`). [Lec22_Lex_and_Yacc p. 12]

### Reduce-reduce conflict: cause, detection & resolution

**Plain meaning.** In one cell, two **different** rules could be reduced. [Lecture 13 p. 21]

- **Cause:** a state holds two complete items A → α• and B → β•, and their reduce sets overlap. Typical sources: two non-terminals that derive the same string (A → c, B → c; E → A, F → A), SLR FOLLOW sets that are too wide, or LALR merging.
- **Detection:** a cell with two `r` entries, e.g. LALR I69 = {[A → c•, d/e], [B → c•, d/e]} → reduce A or B on d? on e? [Lecture 13 p. 39]
- **Resolution:** use CLR (keep the states unmerged), or rewrite the grammar so one non-terminal is used. Yacc's default: reduce by the rule **written first** in the file, with a warning. [Lec22_Lex_and_Yacc p. 12]

### Precedence declarations in Yacc/Bison

**Plain meaning.** Lines in the declarations section that tell Yacc which operator binds tighter and which way equal operators group, so it can settle shift-reduce conflicts in an ambiguous expression grammar. [Lecture 14 p. 23]

```yacc
%left '+' '-'       /* lowest precedence, left-associative */
%left '*' '/'
%right '^'          /* right-associative */
%right UMINUS       /* highest; a name used only via %prec */
```

1. **Order = precedence.** Each line is higher than the one above. Tokens on one line share a level.
2. **Rules get a precedence.** A rule takes the precedence of its **last terminal**, or whatever `%prec` names (`'-' expr %prec UMINUS`).
3. **Deciding a conflict.** Compare the rule (to reduce) with the lookahead token (to shift). Token higher → **shift**. Rule higher → **reduce**. Equal → `%left` reduces, `%right` shifts, `%nonassoc` makes it an error.

Without the four lines, Bison reports **30 shift/reduce conflicts** for the calculator; with them, zero, and 2^3^2 = 2^(3^2) = 512. [Lecture 14 p. 22] (Verified: removing them gives exactly `conflicts: 30 shift/reduce`.)

### Yacc/Bison grammar file structure

**Plain meaning.** A `.y` file has the same three parts as a `.l` file, separated by `%%`. [Lecture 14 p. 21; Lec22_Lex_and_Yacc p. 13]

```text
%{
  C code copied as-is: #includes, helper declarations (int yylex(); void yyerror(...);)
%}
  declarations: %token names, %left / %right / %nonassoc
%%
  grammar rules, each with an optional C action:
  expr : expr '+' expr   { $$ = $1 + $3; }
       ;
%%
  more C code: main() (calls yyparse()), yyerror(), ...
```

- `$$` = value of the rule's left side; `$1`, `$2`, `$3` = values of the 1st, 2nd, 3rd right-side symbols (in `expr '+' expr`, `$2` is the `'+'`). Actions run **each time the rule is reduced**. `{ $$ = $1; }` is the default action. [expr1.y comment]
- Rules are written `lhs : alt1 | alt2 ;` with `:` instead of →, `|` between alternatives, `;` at the end; an empty alternative is written `/* empty */`.
- `%token DIGIT` becomes `#define DIGIT 258` in `y.tab.h`; codes 0–255 are reserved for single characters like `'+'`. [Lec22_Lex_and_Yacc p. 17]
- The special token `error` gives recovery: `line : error '\n' { yyerrok; }`. [expr1.y]

### PLY parser specification

**Plain meaning.** PLY ("Python Lex-Yacc") is the Python version of Lex + Yacc. Lecture 07's index lists "PLY Specification Syntax", but the supplied slides contain no PLY code, so the example below is a **(new example)** that mirrors the instructor's Bison calculator. It was run with PLY 3.11 and printed the same answers (14, 3, 512, −6, 20).

| Yacc/Bison | PLY (`ply.yacc`) |
| --- | --- |
| `%token NUM` | `tokens = ('NUM', 'PLUS', ...)` (shared with the lexer module) |
| `%left '+' '-'` … | `precedence = (('left','PLUS','MINUS'), ('left','TIMES','DIVIDE'), ('right','POW'), ('right','UMINUS'))`, lowest first |
| rule `expr : expr '+' expr` | docstring of a function whose name starts with `p_` |
| `$$`, `$1`, `$3` | `p[0]`, `p[1]`, `p[3]` |
| `%prec UMINUS` | `'expr : MINUS expr %prec UMINUS'` |
| `yyerror()` | `def p_error(p):` |
| `yyparse()` | `parser = yacc.yacc()` then `parser.parse(text)` |

```python
import ply.yacc as yacc
from calclex import tokens          # token list from the ply.lex module

precedence = (('left', 'PLUS', 'MINUS'), ('left', 'TIMES', 'DIVIDE'),
              ('right', 'POW'), ('right', 'UMINUS'))

def p_expr_plus(p):
    'expr : expr PLUS expr'
    p[0] = p[1] + p[3]

def p_expr_uminus(p):
    'expr : MINUS expr %prec UMINUS'
    p[0] = -p[2]

def p_expr_num(p):
    'expr : NUM'
    p[0] = p[1]

def p_error(p):
    print('Syntax error at', p)

parser = yacc.yacc()                # builds LALR tables (parsetab.py, parser.out)
print(parser.parse('2+3*4'))
```

The first `p_` function's rule gives the start symbol. Like Bison, PLY builds an **LALR(1)** table and reports shift/reduce and reduce/reduce conflicts in `parser.out`.

### Parser generator integration workflow

**Plain meaning.** Three ordinary commands turn a `.l` and a `.y` into one program. [Lec22_Lex_and_Yacc pp. 5, 16; expr1.y comment]

```text
bison -dy calc.y      (or: yacc -d calc.y)  → y.tab.c (yyparse) + y.tab.h (token numbers)
flex calc.l           (or: lex calc.l)      → lex.yy.c (yylex)
gcc lex.yy.c y.tab.c -o calc                → executable   (slide adds -ll -ly; add -lm if you use pow on Linux)
./calc
```

- `-d` writes the header `y.tab.h`; `-y` makes Bison use the classic names `y.tab.c`/`y.tab.h`.
- The `.l` file does `#include "y.tab.h"` so lexer and parser agree on token numbers.
- `main()` calls `yyparse()`; `yyparse()` calls `yylex()` each time it needs a token; the lexer passes a token's value in `yylval` (type `YYSTYPE`, default `int`; `#define YYSTYPE double` or `%union` to change it). [Lec22_Lex_and_Yacc p. 17]

> **Analogy:** Bison writes the brain (parser), Flex writes the eyes (scanner), `y.tab.h` is the shared dictionary of token numbers, and `gcc` stitches them into one body.

## Worked examples

### Example 1 — S → (S) S | ε: items, closure, goto, SLR table and trace of "( )" [Lecture 13 pp. 15–17]

**Grammar (numbered as the instructor does):** (1) S → ( S ) S  (2) S → ε. Augment: S′ → S.

**Step 1 — FOLLOW.** S′ → S gives $ ∈ FOLLOW(S). S → ( S ) S: the first S is followed by `)`; the last S is at the end, so it gets FOLLOW(S). **FOLLOW(S) = { ), $ }.**

**Step 2 — canonical LR(0) collection** (closure written under each kernel):

```text
I0 = closure({S′ → •S}) : S′ → •S
                          S  → •(S)S
                          S  → •            (ε-rule: dot already at end)
I1 = goto(I0, S)        : S′ → S•
I2 = goto(I0, ( )       : S  → (•S)S   +  S → •(S)S,  S → •
I3 = goto(I2, S)        : S  → (S•)S
I4 = goto(I3, ) )       : S  → (S)•S   +  S → •(S)S,  S → •
I5 = goto(I4, S)        : S  → (S)S•
goto(I2, ( ) = I2   goto(I4, ( ) = I2      (same set → arrow back, no new state)
```

**Step 3 — table.** Shifts from `(`/`)` arrows; `S → •` and `S → (S)S•` reduce on FOLLOW(S) = { ), $ }; S′ → S• gives acc.

| STATE | ( | ) | $ | S |
| --- | --- | --- | --- | --- |
| 0 | s2 | r2 | r2 | 1 |
| 1 |  |  | acc |  |
| 2 | s2 | r2 | r2 | 3 |
| 3 |  | s4 |  |  |
| 4 | s2 | r2 | r2 | 5 |
| 5 |  | r1 | r1 |  |

(The slide prints `S2`, `S4`, `Acc`; the same table in Lecture 13's other examples uses lowercase `s2`, `acc`.)

**Step 4 — trace of ( )** (Layout 1, symbols interleaved):

| Step | Stack | Input | Action |
| --- | --- | --- | --- |
| 1 | 0 | ( ) $ | Shift 2 |
| 2 | 0 ( 2 | ) $ | Reduce S → ε (r2) |
| 3 | 0 ( 2 S 3 | ) $ | Shift 4 |
| 4 | 0 ( 2 S 3 ) 4 | $ | Reduce S → ε (r2) |
| 5 | 0 ( 2 S 3 ) 4 S 5 | $ | Reduce S → (S)S (r1) |
| 6 | 0 S 1 | $ | Accept |

Step 2: reduce by ε pops nothing; GOTO[2, S] = 3 is pushed. Step 5: |(S)S| = 4 symbols → pop 8 entries back to `0`; GOTO[0, S] = 1.

### Example 2 — Expression grammar: LR(0) automaton, SLR table, trace of id*id+id [Lecture 13 pp. 18–20]

**Grammar:** E′ → E, (1) E → E+T (2) E → T (3) T → T*F (4) T → F (5) F → (E) (6) F → id.

**FOLLOW:** FOLLOW(E) = { +, ), $ }; FOLLOW(T) = FOLLOW(F) = { +, *, ), $ }.

**Canonical LR(0) collection** [Lecture 13 p. 19]:

```text
I0 : E′→•E, E→•E+T, E→•T, T→•T*F, T→•F, F→•(E), F→•id
I1 = goto(I0,E) : E′→E•, E→E•+T
I2 = goto(I0,T) : E→T•, T→T•*F
I3 = goto(I0,F) : T→F•
I4 = goto(I0,() : F→(•E), E→•E+T, E→•T, T→•T*F, T→•F, F→•(E), F→•id
I5 = goto(I0,id): F→id•
I6 = goto(I1,+) : E→E+•T, T→•T*F, T→•F, F→•(E), F→•id
I7 = goto(I2,*) : T→T*•F, F→•(E), F→•id
I8 = goto(I4,E) : F→(E•), E→E•+T
I9 = goto(I6,T) : E→E+T•, T→T•*F
I10= goto(I7,F) : T→T*F•
I11= goto(I8,)) : F→(E)•
Back-arrows: I4 on ( → I4, T → I2, F → I3, id → I5; I6 on F → I3, ( → I4, id → I5;
             I7 on ( → I4, id → I5; I8 on + → I6; I9 on * → I7.
```

**SLR table** [Lecture 13 p. 20]:

| STATE | id | + | * | ( | ) | $ | E | T | F |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | s5 |  |  | s4 |  |  | 1 | 2 | 3 |
| 1 |  | s6 |  |  |  | acc |  |  |  |
| 2 |  | r2 | s7 |  | r2 | r2 |  |  |  |
| 3 |  | r4 | r4 |  | r4 | r4 |  |  |  |
| 4 | s5 |  |  | s4 |  |  | 8 | 2 | 3 |
| 5 |  | r6 | r6 |  | r6 | r6 |  |  |  |
| 6 | s5 |  |  | s4 |  |  |  | 9 | 3 |
| 7 | s5 |  |  | s4 |  |  |  |  | 10 |
| 8 |  | s6 |  |  | s11 |  |  |  |  |
| 9 |  | r1 | s7 |  | r1 | r1 |  |  |  |
| 10 |  | r3 | r3 |  | r3 | r3 |  |  |  |
| 11 |  | r5 | r5 |  | r5 | r5 |  |  |  |

How row 2 is filled: I2 = {E → T•, T → T•*F}. `T → T•*F` has the dot before terminal `*`, and goto(I2, *) = I7, so ACTION[2, *] = s7. `E → T•` is complete, rule (2), so r2 under every token of FOLLOW(E) = { +, ), $ }. `*` is not in FOLLOW(E), so there is no clash with s7.

**Moves of the parser on id*id+id** (Layout 2):

| | STACK | SYMBOLS | INPUT | ACTION |
| --- | --- | --- | --- | --- |
| (1) | 0 |  | id*id+id$ | shift |
| (2) | 0 5 | id | *id+id$ | reduce by F → id |
| (3) | 0 3 | F | *id+id$ | reduce by T → F |
| (4) | 0 2 | T | *id+id$ | shift |
| (5) | 0 2 7 | T * | id+id$ | shift |
| (6) | 0 2 7 5 | T * id | +id$ | reduce by F → id |
| (7) | 0 2 7 10 | T * F | +id$ | reduce by T → T * F |
| (8) | 0 2 | T | +id$ | reduce by E → T |
| (9) | 0 1 | E | +id$ | shift |
| (10) | 0 1 6 | E + | id$ | shift |
| (11) | 0 1 6 5 | E + id | $ | reduce by F → id |
| (12) | 0 1 6 3 | E + F | $ | reduce by T → F |
| (13) | 0 1 6 9 | E + T | $ | reduce by E → E + T |
| (14) | 0 1 | E | $ | accept |

Row (7): pop 3 states (T, *, F) from 0 2 7 10 → `0`; GOTO[0, T] = 2 → `0 2`. Row (4) vs (8): state 2 shifts on `*` (s7) but reduces on `+` (r2): that is how `*` gets higher precedence than `+` in the layered grammar.

### Example 3 — Re-Mid Set B Q1: SLR(1) table for the if-else grammar (10 marks) [Re-Mid B pp. 1–3]

**What is given:** the left-factored unambiguous if-else grammar with short names S (statement), M (matched), O (open), i (if cond), e (else), u (unconditional):

```text
(1) S → M      (2) S → O      (3) M → i M e M
(4) M → u      (5) O → i T    (6) T → M e O      (7) T → S
FOLLOW(S) = {$}   FOLLOW(M) = {e,$}   FOLLOW(O) = {$}   FOLLOW(T) = {$}
```

plus the LR(0) automaton I0–I11 and a blank table with **GOTO already filled**. **Asked:** derive the SLR(1) table (productions numbered as given) and justify whether the grammar is SLR(1).

**The LR(0) automaton (as printed):**

```text
I0 : S′→•S, S→•M, S→•O, M→•iMeM, M→•u, O→•iT     S→I1  M→I2  O→I3  i→I4  u→I5
I1 : S′→S•                                          $ → accept
I2 : S→M•
I3 : S→O•
I4 : M→i•MeM, O→i•T, M→•iMeM, M→•u, T→•MeO, T→•S, S→•M, S→•O, O→•iT
                                                    i→I4  u→I5  M→I6  T→I7  S→I8  O→I3
I5 : M→u•
I6 : M→iM•eM, T→M•eO, S→M•                          e→I9
I7 : O→iT•
I8 : T→S•
I9 : M→iMe•M, T→Me•O, M→•iMeM, M→•u, O→•iT         M→I10  O→I11  i→I4  u→I5
I10: M→iMeM•
I11: T→MeO•
```

**Answer table:**

| STATE | i | e | u | $ | S | M | O | T |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | s4 |  | s5 |  | 1 | 2 | 3 |  |
| 1 |  |  |  | acc |  |  |  |  |
| 2 |  |  |  | r1 |  |  |  |  |
| 3 |  |  |  | r2 |  |  |  |  |
| 4 | s4 |  | s5 |  | 8 | 6 | 3 | 7 |
| 5 |  | r4 |  | r4 |  |  |  |  |
| 6 |  | s9 |  | r1 |  |  |  |  |
| 7 |  |  |  | r5 |  |  |  |  |
| 8 |  |  |  | r7 |  |  |  |  |
| 9 | s4 |  | s5 |  |  | 10 | 11 |  |
| 10 |  | r3 |  | r3 |  |  |  |  |
| 11 |  |  |  | r6 |  |  |  |  |

**How each row was filled:**
- **Row 0:** arrows on terminals: i → I4 (s4), u → I5 (s5). No complete item. (GOTO 1, 2, 3 given.)
- **Row 1:** S′ → S• → `acc` under $.
- **Row 2:** S → M• is rule (1); FOLLOW(S) = {$} → r1 under $.
- **Row 3:** S → O• is rule (2); FOLLOW(S) = {$} → r2 under $.
- **Row 4:** i → I4 (the loop arrow!) → s4; u → I5 → s5. No complete item.
- **Row 5:** M → u• is rule (4); FOLLOW(M) = {e, $} → r4 under e and $.
- **Row 6:** two items have the dot before `e` and goto(I6, e) = I9 → s9 under e. S → M• is rule (1), FOLLOW(S) = {$} → r1 under $. Different columns: **no conflict**.
- **Row 7:** O → iT• is rule (5); FOLLOW(O) = {$} → r5.
- **Row 8:** T → S• is rule (7); FOLLOW(T) = {$} → r7.
- **Row 9:** i → I4 → s4; u → I5 → s5. (GOTO 10, 11 given.)
- **Row 10:** M → iMeM• is rule (3); FOLLOW(M) = {e, $} → r3 under e and $.
- **Row 11:** T → MeO• is rule (6); FOLLOW(T) = {$} → r6.

**Justification (write this):** "Every ACTION cell has at most one entry. The only state with both a shift and a reduce is I6, where the shift is on `e` and the reduce S → M is only on FOLLOW(S) = {$}, which does not contain `e`. There is no shift-reduce or reduce-reduce conflict, so the grammar is SLR(1)."

Why it works: this grammar was written to remove the dangling-else ambiguity, so `e` can never follow a complete statement S; only a matched M can sit before `else`.

### Example 4 — S → CC: canonical LR(1) collection and CLR table [Lecture 13 pp. 30–32]

**Grammar:** S′ → S, (1) S → CC, (2) C → cC, (3) C → d.

**LR(1) goto graph:**

```text
I0 : S′→•S,$   S→•CC,$   C→•cC,c/d   C→•d,c/d      S→I1  C→I2  c→I3  d→I4
I1 : S′→S•,$
I2 : S→C•C,$   C→•cC,$   C→•d,$                    C→I5  c→I6  d→I7
I3 : C→c•C,c/d C→•cC,c/d C→•d,c/d                 C→I8  c→I3  d→I4
I4 : C→d•,c/d
I5 : S→CC•,$
I6 : C→c•C,$   C→•cC,$   C→•d,$                    C→I9  c→I6  d→I7
I7 : C→d•,$
I8 : C→cC•,c/d
I9 : C→cC•,$
```

Lookahead check in I0: from [S → •CC, $], B = C, β = C, so lookaheads = FIRST(C $) = FIRST(C) = {c, d}. In I2: from [S → C•C, $], β = ε, so lookahead = FIRST($) = {$}.

**Canonical parsing table:**

| STATE | c | d | $ | S | C |
| --- | --- | --- | --- | --- | --- |
| 0 | s3 | s4 |  | 1 | 2 |
| 1 |  |  | acc |  |  |
| 2 | s6 | s7 |  |  | 5 |
| 3 | s3 | s4 |  |  | 8 |
| 4 | r3 | r3 |  |  |  |
| 5 |  |  | r1 |  |  |
| 6 | s6 | s7 |  |  | 9 |
| 7 |  |  | r3 |  |  |
| 8 | r2 | r2 |  |  |  |
| 9 |  |  | r2 |  |  |

Row 4 vs row 7: both are C → d•, but I4's lookaheads are c/d and I7's is $. CLR puts r3 only under the item's own lookaheads.

**Trace of ccdcd (the slide's exercise):**

| | STACK | SYMBOLS | INPUT | ACTION |
| --- | --- | --- | --- | --- |
| (1) | 0 |  | ccdcd$ | shift 3 |
| (2) | 0 3 | c | cdcd$ | shift 3 |
| (3) | 0 3 3 | c c | dcd$ | shift 4 |
| (4) | 0 3 3 4 | c c d | cd$ | reduce by C → d |
| (5) | 0 3 3 8 | c c C | cd$ | reduce by C → cC |
| (6) | 0 3 8 | c C | cd$ | reduce by C → cC |
| (7) | 0 2 | C | cd$ | shift 6 |
| (8) | 0 2 6 | C c | d$ | shift 7 |
| (9) | 0 2 6 7 | C c d | $ | reduce by C → d |
| (10) | 0 2 6 9 | C c C | $ | reduce by C → cC |
| (11) | 0 2 5 | C C | $ | reduce by S → CC |
| (12) | 0 1 | S | $ | accept |

### Example 5 — CLR vs LALR: merging S → CC by core [Lecture 13 pp. 35–37, 40–41]

**Find equal cores** (erase lookaheads and compare whole sets):

| CLR states | Core | Merged LALR state | Lookaheads |
| --- | --- | --- | --- |
| I3: [C→c•C, c/d] …, I6: [C→c•C, $] … | {C→c•C, C→•cC, C→•d} | **I36** | c/d/$ |
| I4: [C→d•, c/d], I7: [C→d•, $] | {C→d•} | **I47** | [C→d•, c/d/$] |
| I8: [C→cC•, c/d], I9: [C→cC•, $] | {C→cC•} | **I89** | [C→cC•, c/d/$] |

10 states become 7.

**LALR(1) parsing table:**

| STATE | c | d | $ | S | C |
| --- | --- | --- | --- | --- | --- |
| 0 | s36 | s47 |  | 1 | 2 |
| 1 |  |  | acc |  |  |
| 2 | s36 | s47 |  |  | 5 |
| 36 | s36 | s47 |  |  | 89 |
| 47 | r3 | r3 | r3 |  |  |
| 5 |  |  | r1 |  |  |
| 89 | r2 | r2 | r2 |  |  |

Every `s3`/`s6` becomes `s36`, every `s4`/`s7` becomes `s47`, GOTO 8/9 becomes 89. The reduce rows take the union of lookaheads. No cell has two entries, so S → CC is LALR(1).

**Error detection on ccd$** (only one C, so it is wrong):

```text
CLR : 0 3 3 4 , input $ → ACTION[4,$] is blank → ERROR immediately (no reduction made)
LALR: 0 36 36 47 → r3 → 0 36 36 89 → r2 → 0 36 89 → r2 → 0 2 → ACTION[2,$] blank → ERROR
```

LALR makes three extra reductions before finding the error, but neither parser shifts the bad `$`. [Lecture 13 pp. 40–42]

### Example 6 — Mid-Sem Set A Q1: canonical LR(1) table (10 marks) [Mid-Sem A pp. 1–3]

**What is given:** terminals 0, 1, 2; non-terminals S (start), T, E, F, A;

```text
(1) S → 0 T    (2) S → E 2    (3) S → F 1
(4) T → E 1    (5) T → F 2    (6) E → A
(7) F → A      (8) A → ε
```

plus the LR(1) automaton (States 0–13) and a blank table with **GOTO already filled** (row 0: S 1, E 11, F 10, A 9; row 2: T 3, E 4, F 5, A 6). **Asked:** construct the canonical LR(1) parsing table (productions numbered as given) and justify from the table that the grammar is canonical LR(1).

**The LR(1) automaton (as printed):**

```text
State 0 : S′→.S,$  S→.0T,$  S→.E2,$  S→.F1,$  E→.A,2  F→.A,1  A→.,1/2
          S→1  0→2  A→9  F→10  E→11
State 1 : S′→S.,$                         $ → Accept
State 2 : S→0.T,$  T→.E1,$  T→.F2,$  E→.A,1  F→.A,2  A→.,1/2
          T→3  E→4  F→5  A→6
State 3 : S→0T.,$
State 4 : T→E.1,$        1→7
State 5 : T→F.2,$        2→8
State 6 : E→A.,1   F→A.,2
State 7 : T→E1.,$
State 8 : T→F2.,$
State 9 : E→A.,2   F→A.,1
State 10: S→F.1,$        1→12
State 11: S→E.2,$        2→13
State 12: S→F1.,$
State 13: S→E2.,$
```

**Answer table:**

| STATE | 0 | 1 | 2 | $ | S | T | E | F | A |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | s2 | r8 | r8 |  | 1 |  | 11 | 10 | 9 |
| 1 |  |  |  | acc |  |  |  |  |  |
| 2 |  | r8 | r8 |  |  | 3 | 4 | 5 | 6 |
| 3 |  |  |  | r1 |  |  |  |  |  |
| 4 |  | s7 |  |  |  |  |  |  |  |
| 5 |  |  | s8 |  |  |  |  |  |  |
| 6 |  | r6 | r7 |  |  |  |  |  |  |
| 7 |  |  |  | r4 |  |  |  |  |  |
| 8 |  |  |  | r5 |  |  |  |  |  |
| 9 |  | r7 | r6 |  |  |  |  |  |  |
| 10 |  | s12 |  |  |  |  |  |  |  |
| 11 |  |  | s13 |  |  |  |  |  |  |
| 12 |  |  |  | r3 |  |  |  |  |  |
| 13 |  |  |  | r2 |  |  |  |  |  |

**How each row was filled:**
- **Row 0:** the arrow on terminal `0` goes to State 2 → s2. The item A → ., 1/2 is **complete** (ε-rule: the dot is already at the end), rule (8) → r8 under its lookaheads 1 and 2. The arrows on S, E, F, A are the given GOTO entries.
- **Row 1:** S′ → S., $ → acc under $.
- **Row 2:** no terminal arrows. A → ., 1/2 → r8 under 1 and 2.
- **Row 3:** S → 0T., $ is rule (1) → r1 under $.
- **Row 4:** T → E.1, $ has the dot before terminal 1; arrow 1 → State 7 → s7.
- **Row 5:** T → F.2, $ → arrow 2 → State 8 → s8.
- **Row 6:** E → A., 1 is rule (6) → r6 under **1**; F → A., 2 is rule (7) → r7 under **2**.
- **Row 7:** T → E1., $ is rule (4) → r4 under $.
- **Row 8:** T → F2., $ is rule (5) → r5 under $.
- **Row 9:** E → A., 2 → r6 under **2**; F → A., 1 → r7 under **1** (the opposite of State 6).
- **Row 10:** S → F.1, $ → arrow 1 → State 12 → s12.
- **Row 11:** S → E.2, $ → arrow 2 → State 13 → s13.
- **Row 12:** S → F1., $ is rule (3) → r3 under $.
- **Row 13:** S → E2., $ is rule (2) → r2 under $.

**Justification (write this):** "Each ACTION entry holds at most one action. States 6 and 9 each contain two complete items, but their lookaheads differ (State 6: r6 on 1, r7 on 2; State 9: r6 on 2, r7 on 1), so there is no reduce-reduce conflict and no shift-reduce conflict anywhere. Hence the grammar is canonical LR(1)."

**Why the paper asked for CLR (bonus insight).**
- **SLR fails:** FOLLOW(E) = FOLLOW(F) = {1, 2}, so in the LR(0) state {E → A•, F → A•} both r6 and r7 would go under 1 and under 2: reduce-reduce conflict.
- **LALR fails:** States 6 and 9 have the same core {E → A•, F → A•}. Merging them gives [E → A•, 1/2] and [F → A•, 1/2] → r6/r7 in both columns: reduce-reduce conflict. This grammar is **LR(1) but not LALR(1)**, just like the instructor's S → aAd | bBd | aBe | bAe example.

### Example 7 — Shift-reduce conflict that CLR removes: S → L = R | R [Lecture 13 pp. 22, 24, 33]

**Grammar:** (1) S → L=R (2) S → R (3) L → \*R (4) L → id (5) R → L. FOLLOW(R) = { =, $ } (because S ⇒ L=R ⇒ \*R=R).

**SLR:** I2 = {S → L•=R, R → L•}. The shift item gives action[2, =] = s6. The complete item R → L• gives r5 under FOLLOW(R) = { =, $ }, so action[2, =] = r5 too. **Shift-reduce conflict → no SLR parsing table**, although the grammar is unambiguous.

**CLR:** I2 = {[S → L•=R, $], [R → L•, $]}. The lookahead of R → L• is only `$`, so action[2, =] = s6 and action[2, $] = r5. No conflict: "Should not reduce on =, because no right-sentential form begins with R=." The CLR automaton has 14 states (the slide labels the extra copies I3′, I5′, I7′, I8′).

### Example 8 — Reduce-reduce conflict created by LALR merging [Lecture 13 p. 39]

**Grammar:** S′ → S, S → aAd | bBd | aBe | bAe, A → c, B → c.

| CLR: I6 (after a c) | CLR: I9 (after b c) | LALR: I69 (merged) |
| --- | --- | --- |
| [A → c•, d] [B → c•, e] | [A → c•, e] [B → c•, d] | [A → c•, d/e] [B → c•, d/e] |
| d → reduce A, e → reduce B | d → reduce B, e → reduce A | d → reduce A or B? e → reduce A or B? |
| no conflict | no conflict | **reduce-reduce conflict** |

The grammar is LR(1) but not LALR(1). (SLR also fails here: FOLLOW(A) = FOLLOW(B) = {d, e}.)

### Example 9 — Ambiguous E → E+E | E*E | (E) | id resolved by precedence [Lecture 13 pp. 43–47]

**Grammar:** (1) E → E+E (2) E → E\*E (3) E → (E) (4) E → id. FOLLOW(E) = { $, +, \*, ) }.

I7 = {E → E+E•, E → E•+E, E → E•\*E} and I8 = {E → E\*E•, E → E•+E, E → E•\*E} each have shift/reduce conflicts on `+` and `*`.

| State (just read) | Next token | Choose | Because |
| --- | --- | --- | --- |
| I7 (E + E) | + | reduce r1 | + is left-associative |
| I7 (E + E) | * | shift s5 | * has higher precedence than + |
| I8 (E * E) | + | reduce r2 | * has higher precedence than + |
| I8 (E * E) | * | reduce r2 | * is left-associative |

Resolved SLR table:

| STATE | id | + | * | ( | ) | $ | E |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | s3 |  |  | s2 |  |  | 1 |
| 1 |  | s4 | s5 |  |  | acc |  |
| 2 | s3 |  |  | s2 |  |  | 6 |
| 3 |  | r4 | r4 |  | r4 | r4 |  |
| 4 | s3 |  |  | s2 |  |  | 7 |
| 5 | s3 |  |  | s2 |  |  | 8 |
| 6 |  | s4 | s5 |  | s9 |  |  |
| 7 |  | r1 | s5 |  | r1 | r1 |  |
| 8 |  | r2 | r2 |  | r2 | r2 |  |
| 9 |  | r3 | r3 |  | r3 | r3 |  |

This is exactly what Yacc produces from `%left '+'` followed by `%left '*'`.

### Example 10 — The Lab 2 Yacc file and its build [`sources/labs/lecture-15/expr1.y`]

```yacc
%{
#include<stdio.h>
#include<stdlib.h>
int yylex();
void yyerror(const char *s);
%}
%token DIGIT
%%
lines : lines line | /* empty */ ;
line  : expr '\n'   { printf("%d\n", $1); }
      | '\n'
      | error '\n'  { yyerrok; }
      ;
expr  : expr '+' term   { $$ = $1 + $3; } | term ;
term  : term '*' factor { $$ = $1 * $3; } | factor ;
factor: '(' expr ')'    { $$ = $2; }      | DIGIT { $$ = $1; } ;
%%
void yyerror(const char *s) { printf("Incorrect Expression\n"); }
int main() { yyparse(); return 0; }
```

Build: `flex expr1.l` → `bison -dy expr1.y` → `gcc lex.yy.c y.tab.c -o output` → `./output`. The layered expr/term/factor grammar needs **no** `%left` lines: Bison reports zero conflicts (verified), and `2+3*4` prints 14. Mid-Sem A Q2 used the same skeleton with a `pow` level: `pow : factor '^' pow { $$ = pow($1, $3); } | factor ;` (right recursion makes `^` right-associative), `yyparse();` in `main`, and `gcc lex.yy.c y.tab.c -o result` (verified: 2^3^2 prints 512).

## How it is asked

- **Mid-Sem Set A Q1 (10 marks, CLR).** Given: a grammar with productions already numbered (1)–(8), including an ε-production; the full LR(1) automaton drawn as boxes "State 0 … State 13" with items like `E → . A , 2` and lookaheads such as `1 / 2`; a blank table with columns `STATE | ACTION: 0 1 2 $ | GOTO: S T E F A` and the GOTO part pre-filled. Asked: "construct the (canonical) LR(1) parsing table … number the productions as given … justify that the given grammar is (canonical) LR(1)." The answer is filled into the printed table. Marks are for the ACTION cells (shifts, reduces with correct numbers under correct lookaheads, acc) and the one-line justification.
- **Re-Mid Set B Q1 (10 marks, SLR).** Given: the if-else grammar (numbered (1)–(7)), FOLLOW sets of all non-terminals, the LR(0) automaton boxes I0–I11, and a blank table `STATE | ACTION: i e u $ | GOTO: S M O T` with GOTO pre-filled. Asked: "derive the SLR(1) parsing table … Justify from the parsing table whether the grammar in question is SLR(1)."
- **Pattern:** the hard part (items, closure, goto, FOLLOW) is **given**. Marks come from reading the diagram correctly: terminal arrows → `sN`, complete items → `rN` under the right columns, `acc`, blank = error, and a conflict check. Both papers are 25-minute papers, so the table must be filled in about 15 minutes.
- **Mid-Sem Set A Q2 (5 marks, mixed Lex/Yacc):** fill a Yacc rule's right sides (`factor '^' pow` and `factor`), the call `yyparse();`, and the build command `gcc lex.yy.c y.tab.c -o result`.
- **Predicted end-sem formats** (from lecture emphasis; not confirmed): the same "fill the table from a given automaton" question in SLR, CLR or LALR form; build the LR(0) item sets yourself for a small grammar like S → CC or S → AA; merge CLR states into LALR and say whether a conflict appears; parse a short string with Stack | Input | Action columns; resolve a shift-reduce conflict with precedence/associativity; short theory (difference SLR/CLR/LALR, Yacc file sections, `%left`/`%right` meaning).

## Exam recipe

**A. How to fill an ACTION table in 10 minutes (from a given automaton)**
1. **Write the numbered productions** in a row above the table (use the question's numbers; S′ → S has no number).
2. **Decide the type:** items carry `, lookahead` → CLR/LALR (use lookaheads). No lookaheads → SLR (write FOLLOW of every non-terminal; it is usually given).
3. **Pass 1 — shifts (go arrow by arrow).** For every arrow labelled with a **terminal** a from state i to state j: write `sj` in row i, column a. Don't forget loop arrows (I4 → I4 on i) and long arrows that go back.
4. **Pass 2 — accept.** The state with S′ → S• gets `acc` under `$`. Nothing else in that row unless another item is there.
5. **Pass 3 — reduces (go state by state).** For each item with the dot at the **end** (including `A → •` for ε-rules): find its production number n; write `rn` under each terminal in **FOLLOW(A)** (SLR) or under **only the item's lookaheads** (CLR/LALR).
6. **GOTO:** for each arrow on a **non-terminal** A from i to j, write plain `j` in GOTO[i, A] (often pre-filled; check it).
7. **Leave everything else blank** (= error).
8. **Conflict check + sentence:** scan for any cell with two entries. Write: "No cell has more than one entry (no S/R or R/R conflict), so the grammar is SLR(1) / LR(1) / LALR(1)." If there is a clash, write both entries in the cell (`s6/r5`) and say "shift-reduce conflict in state 2 on `=`, so not SLR(1)."

**B. Build the LR(0) collection yourself**
1. Number productions; add S′ → S.
2. I0 = closure({S′ → •S}). Closure: dot before non-terminal B → add B → •γ for all B-rules; repeat.
3. For each state, for each symbol X after a dot: move dot over X in those items, take closure. New set → new state number in order; old set → arrow to old state.
4. Stop when no new sets. Draw boxes and labelled arrows.

**C. LR(1) collection (CLR)**
1. I0 = closure({[S′ → •S, $]}).
2. Closure: for [A → α•Bβ, a], add [B → •γ, b] for every b in FIRST(βa). Combine same items: `c/d`.
3. goto: move dot, **copy** lookahead, closure. A state is "the same" only if items **and** lookaheads match.

**D. LALR from CLR**
1. Erase lookaheads; group states with identical item sets (cores).
2. Merge each group: name by joining numbers (I3 + I6 → I36); union the lookaheads.
3. Rewrite the table: replace sN with the merged name; reduce under the union of lookaheads.
4. Check for new reduce-reduce conflicts (shift-reduce can't appear newly).

**E. Parse trace**
1. Columns: Stack | (Symbols) | Input | Action. Start: `0` and `w$`.
2. Look up ACTION[top, first input]. `sN` → push N, remove first input. `rN` (A → β) → pop |β| states, push GOTO[new top, A]. `acc` → stop. Blank → error.

**F. Resolve a shift-reduce conflict by precedence**
1. Find the rule to reduce (its precedence = its last terminal) and the token to shift.
2. Token higher → shift. Rule higher → reduce. Equal → left-assoc reduce, right-assoc shift, nonassoc error.

## Traps

- **Forgetting the ε-rule reduce.** `A → •` (or `A → .`) is already complete. In Mid-Sem A, State 0 and State 2 need `r8` under 1 and 2. Fix: in pass 3, look for items that end with a dot *or* have nothing after the arrow except the dot.
- **sN vs rN numbering mix-up.** `s` takes a **state** number, `r` takes a **production** number. Fix: write the numbered productions above the table before filling.
- **Using FOLLOW in a CLR table.** That reproduces SLR's conflicts (Mid-Sem A States 6/9 would get both r6 and r7 in two columns). Fix: in CLR, reduce only under the lookahead printed after the comma.
- **Using all terminals instead of FOLLOW in SLR** (that is LR(0)). Fix: reduce only on FOLLOW(A) of the rule's **left side**.
- **Putting `acc` in the wrong place.** Only the state with S′ → S• gets `acc`, only under `$`. State 2 of Re-Mid B (S → M•) is `r1`, not acc.
- **Writing `s` in GOTO cells or numbers under ACTION for non-terminals.** GOTO cells hold a bare state number; ACTION columns are terminals and `$` only.
- **Missing loop and back arrows** (I4 → I4 on i, I9 → I4 on i, I9 → I5 on u). Fix: list every arrow leaving each box before filling its row.
- **Swapping States 6 and 9 in Mid-Sem A.** They look alike but their lookaheads are opposite. Read each item's lookahead separately.
- **Popping the wrong number in a trace.** Pop |β| states (2·|β| entries if symbols are interleaved). ε-rule pops 0. Then GOTO uses the state now exposed, not the old top.
- **Merging LALR states that differ in items.** Merge only when the whole core matches, not just the first item.
- **Claiming LALR merging can cause shift-reduce conflicts.** It can only add reduce-reduce conflicts (shifts don't depend on lookaheads).
- **Precedence order reversed.** In Yacc, *later* `%left/%right` lines are *higher* precedence. Fix: "lowest at top".
- **Forgetting `$$`/`$n` meaning.** `$2` in `expr '+' expr` is the `'+'` token, so the sum is `$1 + $3`.
- **Missing the justification sentence.** The question asks you to justify SLR(1)/LR(1). Always end with the "no cell has two entries" line.

## Practice

**Q1 (new example, adapted from the S → CC lecture grammar).** For (1) S → AA (2) A → aA (3) A → b: build the LR(0) item sets, the SLR(1) table, and parse `abb`.

<details><summary>Answer</summary>

FOLLOW(S) = {$}, FOLLOW(A) = {a, b, $}.

```text
I0 : S′→•S, S→•AA, A→•aA, A→•b      S→I1 A→I2 a→I3 b→I4
I1 : S′→S•
I2 : S→A•A, A→•aA, A→•b             A→I5 a→I3 b→I4
I3 : A→a•A, A→•aA, A→•b             A→I6 a→I3 b→I4
I4 : A→b•
I5 : S→AA•
I6 : A→aA•
```

| STATE | a | b | $ | S | A |
| --- | --- | --- | --- | --- | --- |
| 0 | s3 | s4 |  | 1 | 2 |
| 1 |  |  | acc |  |  |
| 2 | s3 | s4 |  |  | 5 |
| 3 | s3 | s4 |  |  | 6 |
| 4 | r3 | r3 | r3 |  |  |
| 5 |  |  | r1 |  |  |
| 6 | r2 | r2 | r2 |  |  |

| Stack | Input | Action |
| --- | --- | --- |
| 0 | abb$ | shift 3 |
| 0 3 | bb$ | shift 4 |
| 0 3 4 | b$ | reduce A → b (r3), GOTO[3,A]=6 |
| 0 3 6 | b$ | reduce A → aA (r2), GOTO[0,A]=2 |
| 0 2 | b$ | shift 4 |
| 0 2 4 | $ | reduce A → b (r3), GOTO[2,A]=5 |
| 0 2 5 | $ | reduce S → AA (r1), GOTO[0,S]=1 |
| 0 1 | $ | accept |

No conflicts: SLR(1). (The CLR collection has 10 states; LALR merges back to 7.)

</details>

**Q2 (Re-Mid B table).** Using the Re-Mid Set B SLR table (Example 3), parse `iiueu` (if c if c u else u). Which `if` does the `else` attach to?

<details><summary>Answer</summary>

| Stack | Input | Action |
| --- | --- | --- |
| 0 | iiueu$ | shift 4 |
| 0 4 | iueu$ | shift 4 |
| 0 4 4 | ueu$ | shift 5 |
| 0 4 4 5 | eu$ | reduce M → u (r4), GOTO[4,M]=6 |
| 0 4 4 6 | eu$ | shift 9 |
| 0 4 4 6 9 | u$ | shift 5 |
| 0 4 4 6 9 5 | $ | reduce M → u (r4), GOTO[9,M]=10 |
| 0 4 4 6 9 10 | $ | reduce M → iMeM (r3), GOTO[4,M]=6 |
| 0 4 6 | $ | reduce S → M (r1), GOTO[4,S]=8 |
| 0 4 8 | $ | reduce T → S (r7), GOTO[4,T]=7 |
| 0 4 7 | $ | reduce O → iT (r5), GOTO[0,O]=3 |
| 0 3 | $ | reduce S → O (r2), GOTO[0,S]=1 |
| 0 1 | $ | accept |

The `else` attaches to the **inner (nearest)** `if`: the reduce by M → i M e M uses the second `i`. The outer `if` becomes an open statement O → i T.

</details>

**Q3 (new example).** For S → A a A b | B b B a, A → ε, B → ε (number them 1–4): show that the grammar is not SLR(1) but is LR(1). Write CLR row 0.

<details><summary>Answer</summary>

LR(0) I0 = {S′ → •S, S → •AaAb, S → •BbBa, A → •, B → •}. FOLLOW(A) = FOLLOW(B) = {a, b}. SLR puts r3 and r4 under both `a` and `b`: **reduce-reduce conflict**, not SLR(1).

LR(1) I0 = {[S′ → •S, $], [S → •AaAb, $], [S → •BbBa, $], [A → •, a], [B → •, b]}. The lookahead of A → • is FIRST(aAb$) = {a}; of B → • is FIRST(bBa$) = {b}.

| STATE | a | b | $ | S | A | B |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | r3 | r4 |  | 1 | 2 | 3 |

No cell has two entries in the full CLR table (10 states), so the grammar is LR(1) (and LALR(1): no two states share a core).

</details>

**Q4 (Lecture 13 p. 45 style).** In state I7 of the ambiguous grammar (E → E+E•, E → E•+E, E → E•*E), what goes under `+` and `*` if the Yacc file says `%left '+'` then `%left '*'`? What if it said `%right '+'`?

<details><summary>Answer</summary>

Rule E → E+E has the precedence of `+`. Under `*`: token `*` is higher → **shift (s5)**. Under `+`: equal precedence, `%left` → **reduce (r1)**. With `%right '+'`, the `+` column becomes **shift (s4)**, so a+b+c groups as a+(b+c); the `*` column stays s5.

</details>

**Q5 (Mid-Sem A Q2 items 3–5).** Complete: `pow : ______ { $$ = pow($1, $3); } | ______ ;`, the line in `main()` that starts parsing, and the command after `flex Expr.l` and `yacc -d Expr.y` that builds an executable named `result`.

<details><summary>Answer</summary>

`pow : factor '^' pow { $$ = pow($1, $3); } | factor ;` (right recursion → `^` is right-associative, so 2^3^2 = 512).
`yyparse();`
`gcc lex.yy.c y.tab.c -o result` (add `-lm` if the linker cannot find `pow` on Linux).

</details>

**Q6 (Example 5 extension).** The CLR table for S → CC has 10 states. List the merged LALR states and show the LALR row for the merged C → d• state.

<details><summary>Answer</summary>

I36, I47, I89 (plus unchanged 0, 1, 2, 5) → 7 states. Row 47: r3 under c, d and $ (union of c/d from I4 and $ from I7). No conflict.

</details>

## One-day revision

- **Bottom-up / shift-reduce:** read tokens left to right; shift onto a stack; reduce when the top matches a rule's right side; build the tree from leaves to root. LR = Left-to-right scan, Rightmost derivation in reverse.
- **Actions:** `sN` push state N and advance; `rN` reduce by production N (pop |β| states, push GOTO[top, A]); `acc` on `$` in the S′ → S• state; blank = error.
- **Configuration:** (s0 s1 … sm, ai … an $), top at right. Trace columns: Stack | (Symbols) | Input | Action.
- **LR(0) item:** rule with a dot. A → XYZ has 4 items; A → ε has one: A → •. Augment with S′ → S.
- **closure(I):** dot before B → add B → •γ for all B-rules, repeat.
- **goto(I, X):** move the dot over X in all items that have it before X; closure.
- **Canonical collection:** I0 = closure({S′ → •S}); add every new goto set; same set → arrow back.
- **SLR table:** terminal arrow → sj; complete A → α• → r under FOLLOW(A); S′ → S• → acc on $; non-terminal arrow → GOTO j. Two entries in a cell → not SLR(1).
  Mini: S → (S)S | ε → I0 row: `s2 | r2 | r2 | GOTO 1`.
- **LR(1) item:** [A → α•β, a]. Closure adds [B → •γ, b] for b ∈ FIRST(βa). goto copies lookahead. Start: [S′ → •S, $].
- **CLR table:** like SLR but reduce only under the item's own lookahead. Mini: S → CC: I4 [C → d•, c/d] → r3 under c, d; I7 [C → d•, $] → r3 under $.
- **LALR:** merge states with the same core, union lookaheads (I36, I47, I89; 10 → 7 states). Same number of states as SLR. May add reduce-reduce conflicts, never new shift-reduce. Yacc/Bison/PLY build LALR.
- **Error detection:** CLR reports before any extra reduction; SLR/LALR may reduce a few times first; none shifts the bad token.
- **Power:** LR(0) ⊂ SLR(1) ⊂ LALR(1) ⊂ LR(1). Every SLR(1) grammar is unambiguous, but some unambiguous grammars are not SLR(1) (S → L=R | R).
- **Shift-reduce conflict:** complete item and shift item compete on the same token. Fix: CLR lookaheads, rewrite the grammar, or precedence/associativity. Yacc default = shift.
- **Reduce-reduce conflict:** two complete items compete. Fix: CLR or rewrite. Yacc default = rule written first.
- **Precedence:** later `%left/%right` line = higher. Rule precedence = last terminal or `%prec`. Token higher → shift; rule higher → reduce; equal → left reduce, right shift, nonassoc error.
- **Yacc file:** `%{ C %}` + declarations `%%` rules with `{ $$ = $1 + $3; }` `%%` C code (main calls yyparse, yyerror).
- **PLY:** `tokens`, `precedence` tuple, `def p_rule(p): 'expr : expr PLUS expr'; p[0] = p[1] + p[3]`, `p_error`, `yacc.yacc()`, `parser.parse(s)`.
- **Build:** `bison -dy x.y` (y.tab.c, y.tab.h) → `flex x.l` (lex.yy.c) → `gcc lex.yy.c y.tab.c -o prog`.
- **Mid-Sem A answer key (CLR):** 0: s2, r8@1, r8@2 · 1: acc · 2: r8@1, r8@2 · 3: r1@$ · 4: s7@1 · 5: s8@2 · 6: r6@1, r7@2 · 7: r4 · 8: r5 · 9: r7@1, r6@2 · 10: s12@1 · 11: s13@2 · 12: r3 · 13: r2.
- **Re-Mid B answer key (SLR):** 0: s4@i, s5@u · 1: acc · 2: r1@$ · 3: r2@$ · 4: s4@i, s5@u · 5: r4@e,$ · 6: s9@e, r1@$ · 7: r5 · 8: r7 · 9: s4@i, s5@u · 10: r3@e,$ · 11: r6@$.
- **Exam:** End with: "No cell has more than one entry (no S/R or R/R conflict), so the grammar is SLR(1) / LR(1) / LALR(1)."
- **Trap:** Forgetting the ε-rule reduce: `A → •` is complete; Mid-Sem A States 0 and 2 need `r8` under 1 and 2.

## Two-hour revision

- **Notation:** `sN` = shift, go to **state** N; `rN` = reduce by **production** N; `acc` only in the S′ → S• state under `$`; GOTO cells = plain numbers; blank = error.
- **10-minute fill recipe:** numbered rules on top → pass 1: every terminal arrow i –a→ j gives `sj` at [i, a] (include loops) → pass 2: `acc` → pass 3: every complete item (including `A → •`) gives `rn` under FOLLOW(A) (SLR) or its lookaheads (CLR/LALR) → check no cell has two entries → write the justification sentence.
- **SLR vs CLR vs LALR:** SLR = LR(0) items + FOLLOW. CLR = LR(1) items, reduce only on lookahead (most states, strongest). LALR = merge same-core CLR states (SLR-sized, may get reduce-reduce conflicts).
- **Lookahead rule:** [A → α•Bβ, a] adds [B → •γ, FIRST(βa)].
- **Top traps:** forgetting `r8` for A → ε; using FOLLOW in CLR; swapping States 6/9 lookaheads; missing loop arrows; `acc` in the wrong row.
- **Conflicts:** S/R (shift vs reduce: dangling else, E+E•*); R/R (two complete items: A → c•, B → c• after LALR merge). Yacc defaults: shift; first rule.
- **Yacc:** three parts split by `%%`; `$$ = $1 + $3`; `%left` lines lowest first; build with `bison -dy`, `flex`, `gcc lex.yy.c y.tab.c -o name`.
- **Exam:** Mid-Sem A and Re-Mid B (10 marks, 25-minute papers): automaton, FOLLOW and GOTO are given; marks are for the ACTION cells and the justification.
- **Trap:** Using all terminals instead of FOLLOW in SLR gives LR(0); reduce only on FOLLOW of the rule's left side.

## Thirty-minute revision

- `s` + state number, `r` + production number, `acc` only at [S′ → S• state, $], blank = error.
- Terminal arrow → shift; non-terminal arrow → GOTO; dot at end → reduce.
- SLR reduces under FOLLOW(left side); CLR/LALR reduce only under the item's lookahead.
- `A → •` (ε-rule) is complete: it needs a reduce entry (Mid-Sem A: r8 in states 0 and 2 under 1 and 2).
- Lookahead of a new closure item = FIRST(what follows the non-terminal, then the old lookahead).
- LALR = merge same-core CLR states, union lookaheads; can add reduce-reduce, never shift-reduce.
- End every table answer: "No cell has two entries, so the grammar is SLR(1) / LR(1)."
- Yacc: `%left` lines lowest first; token higher → shift, rule higher → reduce, equal → left reduce / right shift.
- Build: `bison -dy f.y`, `flex f.l`, `gcc lex.yy.c y.tab.c -o out`; `main` calls `yyparse()`.
- **Exam:** On a clash write both entries (`s6/r5`) and say "shift-reduce conflict in state 2 on `=`, so not SLR(1)."
- **Trap:** In a trace pop |β| states (ε-rule pops 0); GOTO then uses the state now exposed, not the old top.
