# 07 · AST, types and intermediate code

> Sources: Lecture 15 (Lecture22.pdf: parse tree vs. AST, syntax noise), Lecture 18 (Lec24 Type Checking), Lecture 19 (Lec25 Intermediate Code Generation Part 1: TAC, DAG, quadruples, triples), Lecture 23 (Basic block and Flow Graphs), Lecture 26 (Code Generation Back End p. 4: the instructor's while-loop TAC), The Compiler Notebook §4.8, §4.10–4.12, §5.1–5.5. Lectures 16 and 17 (syntax-noise elimination, AST node categories) had no uploaded notes; those gaps are filled from the syllabus wording and the Notebook and marked "(new example)".
> Exam weight evidence: Contest 2 Set A (25 marks) asked 6 one-mark MCQs from this block (type constructor, triples, static typing, post-order type checking, structural equivalence, TAC for `x = a + b * c`) and two 2.5-mark puzzles (count temporaries; count DAG nodes), plus a 2.5-mark 1-D array address puzzle. Set B asked 2 MCQs (TAC operands, short-circuit `&&`), a 2.5-mark DAG-count puzzle, a 2.5-mark 2-D array address puzzle and 4 of the 5 match-the-column items (backpatching, DAG, widening, indirect triples). Contest 1 and both mid-sems had nothing from this block. End-semester weights are unknown.

## Big picture

After the parser says "this program is grammatical", the compiler still has to (1) throw away grammar scaffolding and keep only the meaning, as an **AST**; (2) check that values are used sensibly, as **type checking**; and (3) flatten the tree into tiny one-operator steps, as **three-address code (TAC)**, which is then cut into **basic blocks** for the optimiser. This block sits in the middle of the pipeline: parser → AST → type checker → intermediate code generator → optimiser → code generator. Every phase after the parser works on the AST, and every phase after the intermediate code generator works on TAC. [Lecture 15 p. 2; Lecture 19 p. 2]

> **Analogy:** Building a house. The parse tree is the house with all its scaffolding still on. The AST is the house with the scaffolding removed. Type checking is the inspector checking every plug fits its socket. TAC is the step-by-step assembly-line card a worker follows: one small job per line.

## Concepts

### Parse tree vs. AST: structural differences

**Plain meaning.** A *parse tree* is a full picture of how the grammar produced the input: every grammar rule used becomes an inside node, every token becomes a leaf, nothing is left out. An *abstract syntax tree (AST)* keeps only the meaning: operators are inside nodes, operands are leaves. [Lecture 15 p. 2]

**Tiny example (the instructor's).** For `(a + b) * c` with the grammar E → E + T | T, T → T * F | F, F → ( E ) | id, the parse tree has **18 nodes**; the AST has **5 nodes**: `*` at the root, `+` below it on the left, `c` on the right, and `a`, `b` under `+`. [Lecture 15 p. 3]

**Exam definition.** "An AST is a contraction of the parse tree: most of the nodes for non-terminals are simply gone." Inside nodes of an AST are operators (or statement kinds); inside nodes of a parse tree are non-terminals. The parser is the only phase that cares about the grammar; type checking and code generation work on the AST. [Lecture 15 p. 2]

**How the AST is built.** The instructor's SDD uses `mknode(op, left, right)` for operator nodes and `mkleaf(id, id.entry)` for leaves. The key rule is E → ( E1 ) gives `E.nptr = E1.nptr`, so brackets create **no** node. [Lecture 19 p. 5]

| Production | Semantic rule |
|---|---|
| S → id = E | S.nptr = mknode('=', mkleaf(id, id.entry), E.nptr) |
| E → E1 + E2 | E.nptr = mknode('+', E1.nptr, E2.nptr) |
| E → E1 * E2 | E.nptr = mknode('*', E1.nptr, E2.nptr) |
| E → - E1 | E.nptr = mknode('uminus', E1.nptr) |
| E → ( E1 ) | E.nptr = E1.nptr |
| E → id | E.nptr = mkleaf(id, id.entry) |

> **Yaad rakho:** Parse tree = "kaise likha"; AST = "kya matlab hai".

Exam tip: count AST nodes as (number of operators) + (number of operand occurrences). Brackets never count.

### Concrete syntax noise: delimiters and chain productions

**Plain meaning.** "Noise" means parts of the parse tree that exist only because of *how the text was written*, not *what it means*. There are two kinds. [Lecture 15 pp. 4–5]

**Noise #1: delimiters.** Delimiters are tokens whose only job is to help the parser find structure in a flat line of text. Once the tree exists, the tree shape shows the structure, so they are dropped.

| Delimiter | Its job in the source text | What replaces it in the AST |
|---|---|---|
| ( ) | override precedence: (a + b) * c | the shape of the tree: + sits below * |
| { } | mark where a block starts and ends | a Block node holding a list of statements |
| ; | mark where a statement ends | nothing — each statement is already its own node |
| , | separate items in a list | nothing — the items sit in a vector |
| if, while, func | tell the parser which kind of statement this is | the node's type: IfStmt, WhileStmt, VarDecl, FuncDecl |

**Noise #2: chain productions.** A chain production is a rule whose right side is a **single non-terminal and nothing else**, such as E → T or T → F. Grammars need them to encode precedence (one non-terminal per level), but they add no meaning; they just pass the same value up one level. The input `a` alone is `E → T → F → a` in the parse tree (4 nodes, 3 of them chain steps) but just `a` (1 node) in the AST. [Lecture 15 p. 5]

> **Analogy:** Gift wrapping. The box, paper and ribbon (brackets, semicolons, E → T → F) help carry the gift; once it is opened you keep only the gift.

Exam tip: E → ( E ) is **not** a chain production (its right side has three symbols). It is delimiter noise.

### Static vs. dynamic type systems

**Plain meaning.** A *static* check is done by the compiler **before the program runs** (at compile time). A *dynamic* check is done **while the program runs**. Type checking is one of the static checks. [Lecture 18 p. 2]

**Example.** `int x[100]; … x[i]` — most compilers cannot guarantee at compile time that `i` is between 0 and 99, so the bounds check must be dynamic. [Lecture 18 p. 2]

**Exam definitions.** [Lecture 18 p. 2]
- A **type system** is a collection of rules for assigning type expressions to the parts of a program. A **type checker** implements a type system.
- A **statically typed** language checks types mainly before execution (C, Java). A **dynamically typed** language checks them at run time (Python).
- A **sound** type system eliminates the need for run-time checking of type errors.
- A language is **strongly typed** if every program its compiler accepts will execute without type errors. In practice some checks are done at run time, so most languages are not strictly strongly typed.

> **Analogy:** Static = checking the plug fits the socket before switching on. Dynamic = finding out when the fuse blows.

Exam tip (Contest 2 Set A Q5): the type of an expression is a *synthesized* attribute, so the checker walks the AST in **post-order**: child types are available before the parent is checked.

### Type expressions and type constructors

**Plain meaning.** A *type expression* is a way of writing down a type, built like an arithmetic expression from basic types using *type constructors* (operators that build bigger types). [Lecture 18 pp. 3–4]

| Kind | Type expression | Example |
|---|---|---|
| Basic type | integer, real, char, boolean; `type_error`; `void` (no type) | int |
| Type name | a name that stands for a type expression | `type link = ↑cell` |
| Array constructor | array(I, T), I = index range | array(0..99, int) |
| Product constructor | T1 × T2 | int × int |
| Record constructor | like product, but fields have names | struct { double r; int i; } |
| Pointer constructor | pointer(T) | pointer(int) |
| Function constructor | D → R (argument types → result type) | int → int |

Instructor's function example: `int f(double x, char y)` has type **double × char → int** (argument types on the left, return type on the right). [Lecture 18 p. 8]

Exam tip (Contest 2 Set A Q1): "array" is a type constructor; assignment, comparison and branch are not.

### Type equivalence: structural vs. nominal

**Plain meaning.** When are two types "the same"? [Lecture 18 pp. 9–11]
- **Name (nominal) equivalence:** two types are equivalent iff they have the **same name**.
- **Structural equivalence:** two types are equivalent iff they have the **same structure**: (1) same basic type, or (2) same constructor applied to structurally equivalent types, or (3) one is a type name that denotes the other.

**The instructor's example.** [Lecture 18 p. 10]
```text
type vector = array [1..10] of real
type weight = array [1..10] of real
var x, y : vector;
var z    : weight;
```

| Rule | x and y | x and z |
|---|---|---|
| Name equivalence | equivalent (both `vector`) | different (`vector` vs `weight`) |
| Structural equivalence | equivalent | equivalent (both array(1..10, real)) |

**Algorithm `sequiv(s, t)`** [Lecture 18 p. 11]: same basic type → true; array(s1,s2) vs array(t1,t2) → sequiv(s1,t1) and sequiv(s2,t2); s1 × s2 vs t1 × t2 → both parts; pointer(s1) vs pointer(t1) → sequiv(s1,t1); s1 → s2 vs t1 → t2 → both parts; otherwise false.

**Cycles.** `type link = ↑cell; type cell = record x : int, next : link end;` refers to itself, so plain structural comparison would recurse forever. "We cannot use structural equivalence if there are cycles in type expressions." [Lecture 18 p. 12]

> **Analogy:** Name equivalence = two people are the same only if they have the same Aadhaar name. Structural equivalence = two Lego models are the same if built from the same bricks in the same order.

Exam tip (Contest 2 Set A Q7): two separately declared records with the same field types in the same order are **equivalent under structural equivalence**.

### Type widening and coercion rules

**Plain meaning.** *Coercion* = the compiler converts a value's type automatically (an implicit conversion); a cast like `(float)i` is an explicit one. *Widening* = converting to a "wider" type that can hold every value of the narrower one (int → float → double). It is safe. Narrowing (float → int) can lose information. [Notebook §4.11]

**Rule from the instructor's `+` rule** [Lecture 18 p. 6]: int + int → int; int + real → real; real + int → real; real + real → real; anything else → type_error. So in a mixed int/real operation the **int is promoted (widened) to real** and the result is real. The checker records the conversion so the code generator inserts a conversion instruction such as `inttofloat` (Notebook §4.11).

**Example (new example).** `i : int; y : real; x = i + y`:
```text
t1 = inttofloat i
t2 = t1 + y
x  = t2
```

Exam tip (Contest 2 Set B match D → 1): "An integer is added to a floating-point operand under widening rules" → "promote the integer operand to the floating-point type before the mixed-type operation".

### Typing rules for arithmetic expressions, Boolean expressions, assignments

**Plain meaning.** Each rule says: "look at the types of the children; decide the type of the parent, or give `type_error`". [Lecture 18 pp. 5–8]

Declarations put types into the symbol table:
```text
D → id : T                 { addtype(id.entry, T.type) }
T → char | int | real      { T.type = char | int | real }
T → ↑T1                    { T.type = pointer(T1.type) }
T → array[intnum] of T1    { T.type = array(1..intnum.val, T1.type) }
```

Expressions:
```text
E → id          { E.type = lookup(id.entry) }
E → intliteral  { E.type = int }          E → realliteral { E.type = real }
E → E1 + E2     { int,int → int; int,real / real,int / real,real → real; else type_error }
E → E1 [E2]     { if E2.type = int and E1.type = array(s,t) then t else type_error }
E → E1 ↑        { if E1.type = pointer(t) then t else type_error }
E → E1 and E2   { if both boolean then boolean else type_error }
E → E1 < E2     { if both are int/real, or both char, then boolean else type_error }
E → E1 ( E2 )   { if E2.type = s and E1.type = s → t then t else type_error }
```

Statements (a correct statement gets `void`):
```text
S → id = E           { if id.type = E.type then void else type_error }
S → if E then S1     { if E.type = boolean then S1.type else type_error }
S → while E do S1    { if E.type = boolean then S1.type else type_error }
S → S1 ; S2          { if S1.type = void and S2.type = void then void else type_error }
```

Exam tip: the instructor's assignment rule needs `id.type = E.type` exactly. If a question says widening is allowed on assignment, then int → real is accepted (the int is widened); real → int is still rejected because it narrows.

### TAC instruction format

**Plain meaning.** Three-address code (TAC) is a list of tiny instructions. Each instruction has **at most one operator on the right-hand side** and at most three addresses (two operands and one result): `x = y op z`. It is machine independent but close to machine instructions. [Lecture 19 pp. 2, 6]

> **Analogy:** An assembly line: each worker does exactly one small job and passes the half-finished part (a temporary) to the next worker. [Notebook §5.2]

**Stored three ways** [Lecture 19 pp. 11–14]:
- **Quadruples:** four fields `op, arg1, arg2, result`. Unary ops have no arg2; `param` has no arg2 and no result; jumps put the target label in result.
- **Triples:** only three fields `op, arg1, arg2`; a result is referred to by its **position**, e.g. `(0)`. No temporary names.
- **Indirect triples:** a separate list of pointers to triples gives the execution order, so the optimiser can reorder instructions without renumbering the triples.

Exam tips: Contest 2 Set A Q3 — "only three fields, results referred to by instruction position" = **triples**. Set B match E → 3 — "moving instructions invalidates references to line numbers" → use **indirect triples**.

### TAC operand types: names, constants, temporaries

An address (operand) in TAC can be one of three things [Lecture 19 p. 9]:
1. **A name** — a source-program name such as `x`, `b`.
2. **A constant** — such as `2`, `88`, `1.0`.
3. **A compiler-generated temporary** — such as `t1`, `t2`.

Example: in `t1 = y * 2`, `t1` is a temporary, `y` a name, `2` a constant. Exam tip (Contest 2 Set B Q1): "Which may appear as a TAC operand?" → **all of these**.

### Arithmetic and copy, Relational and logical TAC instructions

The instructor's instruction list [Lecture 19 p. 10]:

| Form | Kind | Example |
|---|---|---|
| x = y op z | binary assignment (arithmetic, relational or logical op) | t1 = b * c; t2 = a < b; t3 = t1 and t2 |
| x = op y | unary assignment | t1 = minus c; t2 = not t1 |
| x = y | copy | a = t5 |
| goto L | unconditional jump | goto L1 |
| if x goto L / ifFalse x goto L | conditional jump on a boolean | ifFalse t1 goto L2 |
| if x relop y goto L | conditional jump with comparison | if j <= 10 goto (3) |
| param x1 … param xn; call p, n | procedure call | param x; call p, 1 |
| x = y[i], x[i] = y | indexed copy | a[t4] = 0.0 |
| x = &y, x = *y, *x = y | address and pointer | p = &a |

**Relational/logical as values (new example).** `flag = a < b and c < d`:
```text
t1 = a < b
t2 = c < d
t3 = t1 and t2
flag = t3
```
**Relational/logical as jumps (short-circuit).** Inside an `if` or loop, conditions become jumps. For `A && B`, if A is false, control jumps straight to the false exit and **B is never evaluated** (Contest 2 Set B Q4). For `A || B`, if A is true, jump straight to the true exit.

### Temporary generation and naming

**Plain meaning.** A temporary is a compiler-made name for a half-finished result. A helper `newtemp()` returns a fresh name each time it is called: `t1`, `t2`, `t3`, … Each temporary is new; the numbering never restarts within one translation. [Lecture 19 p. 6; Notebook §5.3]

Counting rule used by the instructor's puzzle: **one temporary per operator** (binary or unary `minus`) when you translate the syntax tree. Copies (`x = t2`) and brackets make no temporary. With a DAG, a repeated subexpression is computed once, so fewer temporaries are needed (Lecture 19 p. 7: 5 temporaries from the tree but only 3 from the DAG, which names them t1, t2, t5).

### TAC generation for expressions

**Translation scheme** (Notebook §5.3, same output as Lecture 19 pp. 6–8). `E.addr` is the name holding E's value; `gen` writes one instruction.
```text
S → id = E     { gen(id.name '=' E.addr) }
E → E1 + E2    { E.addr = newtemp(); gen(E.addr '=' E1.addr '+' E2.addr) }
E → E1 * E2    { E.addr = newtemp(); gen(E.addr '=' E1.addr '*' E2.addr) }
E → - E1       { E.addr = newtemp(); gen(E.addr '=' 'minus' E1.addr) }
E → ( E1 )     { E.addr = E1.addr }
E → id         { E.addr = id.name }
```
In words: walk the tree in **post-order** (children first), give each operator a new temporary, and finish with a copy into the target variable. Precedence decides the order: `*` and `/` before `+` and `-`, brackets first, equal precedence left to right.

Instructor's example 1 [Lecture 19 p. 6]: `x + y * 2` → `t1 = y * 2`, `t2 = x + t1`.

**DAG.** A DAG is a syntax tree in which identical subtrees are shared. `mknode`/`mkleaf` first check whether an identical node already exists and return it instead of making a new one. [Lecture 19 pp. 4–5]

### Basic block leader identification rules

**Plain meaning.** A *basic block* is a maximal run of consecutive TAC instructions where control can **enter only at the top** and **leave only at the bottom**. A *leader* is the first instruction of a block. [Lecture 23 p. 1]

> **Analogy:** A stretch of road with no junctions. Once you enter at the start, you must drive to the end. Junctions (jumps and jump targets) are where one stretch ends and the next begins. [Notebook §5.5]

**The three leader rules** [Lecture 23 p. 1]:
1. The **first** instruction of the program is a leader.
2. Any instruction that is the **target of a jump** (conditional or unconditional) is a leader.
3. Any instruction that **immediately follows a jump** is a leader.

> **Yaad rakho:** "Pehla, jahan jump aaye, aur jump ke baad wala."

### Basic block construction from TAC

**Rule** [Lecture 23 p. 1]: each block is a leader plus all instructions up to, but not including, the next leader (or the end of the program).

**Flow graph** [Lecture 23 pp. 2–3]: nodes are basic blocks. There is an edge B → C if C's first instruction can come right after B's last one: (a) B ends with a jump (conditional or unconditional) to C's leader, or (b) C immediately follows B in the code and B does **not** end in an unconditional jump (fall-through). Add ENTRY → first block, and an edge to EXIT from every block that can be the last executed. Jumps are rewritten to block names (`goto B3`) so optimisations do not need to repair instruction numbers.

**Loops** [Lecture 23 pp. 3–4]: a set of nodes L is a loop with entry e if e is not ENTRY, only e has predecessors outside L, and every node in L has a nonempty path inside L back to e.

### IR for if-then, if-then-else, while loop, for loop, do-while loop

**Plain meaning.** TAC has no `if`, `while` or `for`; only labels and jumps. A *label* (L1, L2, …) is a bookmark in the code that a jump can go to. The instructor's style [Lecture 26 p. 4]: put the loop test at a label, **branch out on the inverted condition**, and jump back with `goto`.

```text
while (i < n) { s = s + i; i = i + 1; }        [Lecture 26 p. 4]

L1: if i >= n goto L2
    s = s + i
    i = i + 1
    goto L1
L2:
```

The patterns (C = condition, not C = inverted relop, e.g. `<` ↔ `>=`, `<=` ↔ `>`, `==` ↔ `!=`):

```text
if-then             if-then-else           while                for (init; C; step)    do S while (C)
    if not C goto L1    if not C goto L1   L1: if not C goto L2     init                L1: code S
    code S              code S1                code S           L1: if not C goto L3    L2: if C goto L1
L1:                     goto L2                goto L1              code S              L3:
                    L1: code S2            L2:                  L2: step
                    L2:                                             goto L1
                                                                L3:
```

You may equally write `ifFalse C goto L` (the Notebook's style; both forms are in the instructor's instruction list, Lecture 19 p. 10).

Exam tip: in **do-while** the body runs first and the test sits at the bottom, jumping **back on the true condition** (not inverted).

### Break and continue target labels

**Plain meaning.** `break` = leave the loop now; `continue` = skip the rest of this iteration and go to the next one. In TAC both become a `goto` to a label the loop already has (new example; lectures 16–17 notes were not uploaded):

| Loop | `break` jumps to | `continue` jumps to |
|---|---|---|
| while | the exit label (after the loop) | the test label (top) |
| for | the exit label | the **step** label (i = i + 1), not the test |
| do-while | the exit label | the **test** at the bottom, not the top of the body |

The compiler keeps a stack of (continue-label, break-label) pairs, one per enclosing loop, so a `break` always targets the **innermost** loop. A `break` outside any loop is a static (flow-of-control) error (Notebook §4.1). When the target label is not yet known, the compiler emits the jump with an empty target and fills it in later — **backpatching** (Contest 2 Set B match A → 2).

> **Analogy:** In a running race on a track, `continue` = skip to the next lap's start line (for a `for` loop, after stamping your lap card); `break` = leave the track through the exit gate.

## Worked examples

### Example 1: AST from the parse tree of (a + b) * c [Lecture 15 p. 3]

Grammar: E → E + T | T, T → T * F | F, F → ( E ) | id.

**Step 1 — parse tree (18 nodes).**
```text
                 E
                 |
                 T
           /     |     \
          T      *      F
          |             |
          F             c
       /  |  \
      (   E   )
        / | \
       E  +  T
       |     |
       T     F
       |     |
       F     b
       |
       a
```
Count: E, T, T, *, F, c (6); F, (, E, ) (10); E, +, T (13); T, F, a (16); F, b (18).

**Step 2 — remove noise.** Delete the brackets `( )` (the shape already puts + below *). Collapse every chain E → T → F → … into the thing at its bottom.

**Step 3 — AST (5 nodes).**
```text
        *
       / \
      +   c
     / \
    a   b
```
Answer layout: draw both trees, write "parse tree 18 nodes, AST 5 nodes", and name the removed noise (delimiters `(`, `)`; chain productions E → T, T → F).

### Example 2: AST for a statement block (new example)

`{ x = a + b; if (x > 0) y = x; }`

Noise removed: `{ }` becomes a Block node; `;` disappears; `if`, `(`, `)` become the node kind IfStmt.
```text
            Block
           /     \
      Assign      IfStmt
      /    \      /     \
     x      +    >       Assign
           / \  / \      /    \
          a  b x   0    y      x
```

### Example 3: a widening typing derivation (new example, rules from Lecture 18 pp. 5–7)

Declarations: `i : int; x : real; a : array[10] of real; b : boolean`.

**Statement 1: `x = i + 2 + a[i]`** (+ is left-associative, so it is `(i + 2) + a[i]`).

| Step | Sub-expression | Rule used | Type |
|---|---|---|---|
| 1 | i | E → id, lookup | int |
| 2 | 2 | E → intliteral | int |
| 3 | i + 2 | int + int | int |
| 4 | a | lookup | array(1..10, real) |
| 5 | a[i] | E2 = int and E1 = array(s, t) → t | real |
| 6 | (i + 2) + a[i] | int + real → real; **int widened to real** | real |
| 7 | x = … | id.type = real = E.type | void (OK) |

**Statement 2: `i = x + 1`.** x + 1 is real + int → real. Then id.type = int ≠ real → **type_error** (it would need narrowing real → int).

**Statement 3: `if i < x then x = 0.5`.** i < x: both numbers → boolean (i coerced to real for the comparison). The inner assignment is real = real → void. The if rule gives S.type = S1.type = void (OK).

**Statement 4: `b = b and i`.** `and` needs both boolean; i is int → **type_error**, and the error passes upward (the assignment is also type_error).

### Example 4: TAC and temporaries for (a + b) * (c - d) / e [Contest 2 Set A Section B Q1, 2.5 marks]

Order: brackets first, then `*` and `/` left to right.
```text
t1 = a + b
t2 = c - d
t3 = t1 * t2
t4 = t3 / e
```
Answer: **4 temporaries** (one per binary operator: +, −, *, /).

### Example 5: x = a + b * c [Contest 2 Set A Q9]

`*` binds tighter, so `b * c` is first:
```text
t1 = b * c
t2 = a + t1
x  = t2
```
Answer **B**. Option A (`t1 = a + b`) computes `(a + b) * c`, ignoring precedence.

### Example 6: a = b * -c + b * -c, tree vs. DAG [Lecture 19 p. 7]

```text
Syntax tree (5 temporaries)        DAG (shared b * -c)
t1 = minus c                       t1 = minus c
t2 = b * t1                        t2 = b * t1
t3 = minus c                       t5 = t2 + t2
t4 = b * t3                        a  = t5
t5 = t2 + t4
a  = t5
```
Quadruples for the tree version [Lecture 19 p. 12]:

| # | op | arg1 | arg2 | result |
|---|---|---|---|---|
| 0 | minus | c | | t1 |
| 1 | * | b | t1 | t2 |
| 2 | minus | c | | t3 |
| 3 | * | b | t3 | t4 |
| 4 | + | t2 | t4 | t5 |
| 5 | = | t5 | | a |

Triples [Lecture 19 p. 13]:

| # | op | arg1 | arg2 |
|---|---|---|---|
| 0 | minus | c | |
| 1 | * | b | (0) |
| 2 | minus | c | |
| 3 | * | b | (2) |
| 4 | + | (1) | (3) |
| 5 | = | a | (4) |

Indirect triples: a list such as 35 → (0), 36 → (1), …, 40 → (5) gives the order [Lecture 19 p. 14].

The lecture's Example 3, `a + a * (b - c) + (b - c) * d`, uses the DAG (b − c computed once): `t1 = b - c`, `t2 = a * t1`, `t3 = a + t2`, `t4 = t1 * d`, `t5 = t3 + t4` [Lecture 19 p. 8]. The DAG has 9 nodes: 4 operators (+, +, *, *), 1 shared −, and leaves a, b, c, d.

### Example 7: DAG node counts [Contest 2 Set A Section B Q4 and Set B Section B Q2, 2.5 marks each]

**Set A:** `(a + b) * (a + b) - (a + b)`. Unique leaves: a, b (2). `a + b` is built once and reused three times (1). Then `*` (1) and `-` (1). **Total = 5 nodes.**
```text
node 1: a        (leaf)
node 2: b        (leaf)
node 3: +(1, 2)  built once, reused for all three (a + b)
node 4: *(3, 3)  both children point to node 3
node 5: -(4, 3)  root; right child points to node 3 again
```
**Set B:** `(p - q) * (p - q) + (p - q) / r`. Leaves p, q, r (3). Shared `p - q` (1). `*` (1), `/` (1), `+` (1). **Total = 7 nodes.**

Verified with a script: the plain syntax trees would have 11 and 13 nodes.

### Example 8: leaders, basic blocks and flow graph [Lecture 23 pp. 1–4, the instructor's example]

Source (10 × 10 identity matrix):
```text
for i from 1 to 10 do
    for j from 1 to 10 do
        a[i, j] = 0.0;
for i from 1 to 10 do
    a[i, i] = 1.0;
```
TAC:
```text
1)  i = 1
2)  j = 1
3)  t1 = 10 * i
4)  t2 = t1 + j
5)  t3 = 8 * t2
6)  t4 = t3 - 88
7)  a[t4] = 0.0
8)  j = j + 1
9)  if j <= 10 goto (3)
10) i = i + 1
11) if i <= 10 goto (2)
12) i = 1
13) t5 = i - 1
14) t6 = 88 * t5
15) a[t6] = 1.0
16) i = i + 1
17) if i <= 10 goto (13)
```

**Step 1 — leaders.**
- Rule 1: instruction **1** is a leader.
- Rule 2: jumps are at 9, 11, 17; their targets **3, 2, 13** are leaders.
- Rule 3: instructions after the jumps, **10** and **12**, are leaders. (17 is last, so nothing follows it.)
- Leaders: **1, 2, 3, 10, 12, 13**.

**Step 2 — blocks.**

| Block | Instructions |
|---|---|
| B1 | 1 |
| B2 | 2 |
| B3 | 3 to 9 |
| B4 | 10 to 11 |
| B5 | 12 |
| B6 | 13 to 17 |

**Step 3 — flow graph** (rewrite jumps as block names).
```text
         ENTRY
           |
    B1  [ i = 1 ]
           |
    B2  [ j = 1 ] <----------------------------+
           |                                   |
    B3  [ t1 = 10 * i ... j = j + 1  ] <--+    |
        [ if j <= 10 goto B3         ] ---+    |
           |                                   |
    B4  [ i = i + 1                  ]         |
        [ if i <= 10 goto B2         ] --------+
           |
    B5  [ i = 1 ]
           |
    B6  [ t5 = i - 1 ... i = i + 1   ] <--+
        [ if i <= 10 goto B6         ] ---+
           |
          EXIT
```
Edges: ENTRY→B1, B1→B2, B2→B3, B3→B3, B3→B4, B4→B2, B4→B5, B5→B6, B6→B6, B6→EXIT.

**Step 4 — loops.** {B3} entry B3 (self-edge); {B6} entry B6 (self-edge); {B2, B3, B4} entry B2 (B2 → B3 → B4 → B2). B2 alone is not a loop: it has no edge back to itself. (Script-checked: same leaders, blocks and edges.)

### Example 9: if-then and if-then-else (new examples, instructor's inverted-jump style)

`if (a < b) x = x + 1;`
```text
    if a >= b goto L1
    t1 = x + 1
    x = t1
L1:
```
`if (a < b) m = b - a; else m = a - b;`
```text
    if a >= b goto L1
    t1 = b - a
    m = t1
    goto L2          // skip the else-part
L1: t2 = a - b
    m = t2
L2:
```
Leaders: 1 (first), 2 (after the jump), 5 (target L1), and L2's instruction (target, the next statement). Check by tracing: a = 1, b = 5 → m = 4; a = 9, b = 2 → m = 7.

### Example 10: while, for and do-while (Lecture 26 p. 4 for while; for and do-while are new examples)

**while** `while (i < n) { s = s + i; i = i + 1; }` — see the pattern above: `L1: if i >= n goto L2 … goto L1 L2:`. Two blocks: B1 = test, B2 = body + goto; edges B1→B2, B2→B1, B1→EXIT.

**for** `for (i = 1; i <= 10; i = i + 1) s = s + i;`
```text
    i = 1
L1: if i > 10 goto L2
    s = s + i
    i = i + 1
    goto L1
L2:
```
(Trace: s = 55.)

**do-while** `do { s = s + i; i = i + 1; } while (i <= n);`
```text
L1: s = s + i
    i = i + 1
    if i <= n goto L1
```
(Trace: with i = 9, n = 5 the body still runs once, s = 9 — a do-while always runs at least once.)

### Example 11: break and continue (new example)

```text
for (i = 1; i <= 10; i = i + 1) {
    if (i == 3) continue;
    if (i == 8) break;
    s = s + i;
}
```
Labels: L1 = test, L2 = step (continue target), L3 = exit (break target).
```text
1)     i = 1
2) L1: if i > 10 goto L3
3)     if i == 3 goto L2       // continue → step
4)     if i == 8 goto L3       // break → exit
5)     s = s + i
6) L2: i = i + 1
7)     goto L1
   L3:
```
Leaders: 1 (first); 2 and 6 (targets L1, L2); 3, 4, 5 (after jumps 2, 3, 4). Blocks: B1 = 1, B2 = 2, B3 = 3, B4 = 4, B5 = 5, B6 = 6–7. Edges: B1→B2, B2→B3, B2→EXIT, B3→B6, B3→B4, B4→EXIT, B4→B5, B5→B6, B6→B2. Trace: s = 1 + 2 + 4 + 5 + 6 + 7 = **25** (script-checked).

## How it is asked

- **MCQ, 1 mark (Contest 2 Set A):**
  - Q1 type constructor → **A. Array**.
  - Q3 three fields, results by position → **B. Triples**.
  - Q4 statically typed → **D. Types are checked mainly before execution**.
  - Q5 why post-order for type checking an AST → **B. Child types are available before checking the parent**.
  - Q7 records with same field types in same order, structural equivalence → **A. Equivalent**.
  - Q9 TAC for `x = a + b * c` → **B** (`t1 = b * c; t2 = a + t1; x = t2`).
- **MCQ, 1 mark (Contest 2 Set B):** Q1 TAC operand → **D. All of these**; Q4 `A && B` with A false → **C. jumps directly to the false exit, bypassing B**.
- **Puzzles, 2.5 marks, one-line answer:** Set A Q1 temporaries for `(a + b) * (c - d) / e` → **4**. Set A Q4 DAG nodes for `(a + b) * (a + b) - (a + b)` → **5**. Set B Q2 DAG nodes for `(p - q) * (p - q) + (p - q) / r` → **7**.
- **Array-address puzzles (2.5 marks; asked in Contest 2, not a listed topic of this block, Notebook §5.4):** 1-D: address = base + (i − low) × width. Set A Q2: 1000 + (6 − 1) × 4 = **1020**. Row-major 2-D: base + (i × ncols + j) × width (0-indexed). Set B Q4: B[3][5], B[2][3] → 2000 + (2 × 5 + 3) × 4 = **2052**.
- **Match the column (Set B Section C, 1 mark each):** A (jump target unknown) → **2** backpatching; B (pointer to expired local) → **4** (run-time block); C (identical subexpressions re-evaluated) → **5** DAG; D (int + float under widening) → **1** promote the int; E (moving TAC breaks line-number references) → **3** indirect triples.
- **Not yet seen but strongly signalled by the lectures:** "Find the leaders, construct basic blocks and draw the flow graph" for a TAC listing (Lecture 23 works it in full, including loops), and "write TAC for this if/while/for loop" (Lecture 26 p. 4). Expect a 5–8 mark written question of that kind; the answer must show the leader list with the rule used for each, a block table, and the flow graph with ENTRY/EXIT.

## Exam recipe

**A. Parse tree → AST**
1. Draw the parse tree with the given grammar (every rule a node, every token a leaf).
2. Delete delimiters: `( ) { } ; ,` and keywords.
3. Collapse chain productions (E → T → F → id becomes id).
4. Put each operator as the parent of its operands. Count nodes = operators + operand occurrences.

**B. Type of an expression / statement**
1. Write each name's type from the declarations (array(1..n, T), pointer(T), …).
2. Work bottom-up (post-order), one row per sub-expression: sub-expression | rule | type.
3. Mixed int/real arithmetic → real (say "int widened to real").
4. Relational → boolean; `and`/`or` need boolean operands.
5. Assignment: id.type = E.type → void, else type_error (allow only int → real widening if the question permits it).

**C. TAC for an expression**
1. Put in the implicit brackets by precedence and left-to-right associativity.
2. Post-order: innermost operator first, one new temporary each: t1, t2, …
3. Last line: copy into the target (`x = tk`).
4. Count temporaries = number of operators (tree); with a DAG, count each distinct subexpression once.

**D. Leaders → blocks → flow graph**
1. Number every instruction.
2. Leaders: (1) the first; (2) every jump target; (3) every instruction right after a jump. Write the rule beside each.
3. Sort the leaders; block = leader up to the instruction before the next leader.
4. Edges: jump → target block; fall-through to the next block unless the block ends in an unconditional `goto`. Add ENTRY and EXIT.
5. Rewrite `goto (n)` as `goto Bk`; name loops (back edges).

**E. TAC for control flow**
1. Create labels: test, (step for `for`), exit.
2. while/for/if: `if <inverted condition> goto exit-or-else`.
3. Body; for-loop then step; then `goto test` (loops) or `goto end` (after the then-part of if-else).
4. do-while: body first, then `if <condition> goto top`.
5. `break` → `goto exit`; `continue` → `goto test` (while, do-while) or `goto step` (for).

## Traps

- Counting brackets or chain non-terminals as AST nodes → AST has only operators and operands.
- Calling E → ( E ) a chain production → a chain production has exactly one non-terminal on the right.
- Writing `t1 = a + b` first for `a + b * c` → do the higher-precedence `*` first.
- Writing two operators in one TAC line (`x = a + b * c`) → at most one operator per instruction.
- Reusing or restarting temporary numbers → `newtemp()` always gives a fresh name.
- Counting the final copy `x = t2` as a temporary → copies make no temporary.
- In a DAG count, counting `a + b` three times → shared nodes are counted once; leaves are counted once each.
- Missing rule 3 leaders (instruction after a conditional jump) → every jump, conditional or not, ends a block.
- Treating the target of a jump that lies beyond the last instruction as a leader inside the listing → it is the next statement, outside the listing.
- Adding a fall-through edge after an unconditional `goto` → no fall-through edge from a block ending in `goto`.
- Calling B2 alone a loop in the matrix example → it has no edge back to itself; the loop is {B2, B3, B4}.
- Forgetting to invert the condition at the loop top (`while (i < n)` → `if i >= n goto exit`).
- In do-while, inverting the bottom test → it jumps back when the condition is **true**.
- Sending `continue` in a `for` loop to the test → it must go to the step (`i = i + 1`) first, or the loop never advances.
- Saying int + real is type_error → it is real (widening). Saying real → int assignment is fine → it narrows; the lecture rule gives type_error.
- Name vs. structural: `vector` and `weight` look identical but are **different under name equivalence**.

## Practice

**Q1.** With E → E + T | T, T → T * F | F, F → ( E ) | id, draw the parse tree and the AST for `a * (b + c)`. How many nodes does each have? Which nodes are noise?

<details><summary>Answer</summary>

Parse tree (18 nodes): E → T; T → T * F; left T → F → a; F → ( E ); inner E → E + T; E → T → F → b; T → F → c.
Count: E, T, T, *, F, F, a, (, E, ), E, +, T, T, F, b, F, c = 18.

AST (5 nodes):
```text
    *
   / \
  a   +
     / \
    b   c
```
Noise: delimiters `(` `)`; chain productions E → T, T → F (and the non-terminal nodes they create).

</details>

**Q2.** Declarations: `i : int; x : real; b : boolean; p : ↑int; v : array[5] of int`. Give the type of: (1) `p↑ + x` (2) `v[i] < x and b` (3) `b + i` (4) `v[x]` (5) statement `i = v[2] + i`.

<details><summary>Answer</summary>

1. p↑: pointer(int) → int. int + real → **real** (int widened).
2. v[i]: array(1..5, int) indexed by int → int. int < real → boolean. boolean and boolean → **boolean**.
3. `+` needs numbers; b is boolean → **type_error**.
4. Index x is real, not int → **type_error**.
5. v[2] + i: int + int → int. id.type = int = E.type → **void** (well typed).

</details>

**Q3.** For `z = a * b + a * b - c`: (a) write TAC from the syntax tree and count temporaries; (b) count DAG nodes; (c) write TAC from the DAG.

<details><summary>Answer</summary>

(a)
```text
t1 = a * b
t2 = a * b
t3 = t1 + t2
t4 = t3 - c
z  = t4
```
4 temporaries.

(b) Leaves a, b, c (3) + shared `*` (1) + `+` (1) + `-` (1) = **6 nodes**.

(c)
```text
t1 = a * b
t2 = t1 + t1
t3 = t2 - c
z  = t3
```

</details>

**Q4.** Translate into TAC with labels, then find leaders and basic blocks:
```text
s = 0; i = 0;
while (i < 10) {
    i = i + 1;
    if (i == 5) continue;
    if (s > 20) break;
    s = s + i;
}
```

<details><summary>Answer</summary>

```text
1)     s = 0
2)     i = 0
3) L1: if i >= 10 goto L2      // loop test (continue target)
4)     i = i + 1
5)     if i == 5 goto L1       // continue
6)     if s > 20 goto L2       // break
7)     s = s + i
8)     goto L1
   L2:                         // exit (break target)
```
Leaders: 1 (first); 3 (target of 5 and 8); 4 (after jump 3); 6 (after jump 5); 7 (after jump 6). L2 is outside the listing.

| Block | Instructions |
|---|---|
| B1 | 1–2 |
| B2 | 3 |
| B3 | 4–5 |
| B4 | 6 |
| B5 | 7–8 |

Edges: ENTRY→B1, B1→B2, B2→B3, B2→EXIT, B3→B2, B3→B4, B4→B5, B4→EXIT, B5→B2. (Trace: s = 23, i = 8.)

</details>

**Q5.** Write short-circuit TAC for `if (a < b && c < d) x = 1; else x = 0;`. What happens when `a < b` is false?

<details><summary>Answer</summary>

```text
    if a >= b goto L1
    if c >= d goto L1
    x = 1
    goto L2
L1: x = 0
L2:
```
If `a < b` is false, control jumps straight to L1 (the false exit); `c < d` is never evaluated.

</details>

**Q6.** `type vector = array[1..10] of real; type weight = array[1..10] of real; var x, y : vector; z : weight;` Under name and structural equivalence, is `x = z` type-correct?

<details><summary>Answer</summary>

Name equivalence: **no** — `vector` and `weight` are different names. Structural equivalence: **yes** — both are array(1..10, real) (same constructor on equivalent types). [Lecture 18 p. 10]

</details>

## One-day revision

**AST.** Parse tree = every rule and token; AST = operators inside, operands at leaves. `(a + b) * c`: parse tree 18 nodes, AST 5. Built with mknode/mkleaf; E → ( E1 ) passes E1.nptr up (no node).
**Noise.** Delimiters `( ) { } ; ,` and keywords → replaced by tree shape, Block node, nothing, or the node kind (IfStmt, WhileStmt). Chain productions (one non-terminal on the right, E → T, T → F) encode precedence but add no meaning: `a` is 4 parse-tree nodes, 1 AST node.
**Static vs. dynamic.** Static = compile time; dynamic = run time (array bounds `x[i]`). Type system = rules giving types; type checker implements it; sound = no run-time type errors possible; strongly typed = accepted programs never have type errors. Type checking = post-order (synthesized E.type).
**Type expressions.** Basic (int, real, char, boolean, type_error, void); type names; constructors array(I, T), T1 × T2, record, pointer(T), D → R. `int f(double, char)` = double × char → int.
**Equivalence.** Name: same name. Structural: same basic type / same constructor on equivalent parts / a name for the other. vector vs weight: different by name, equal by structure. Cycles (link/cell) break structural checking.
**Widening.** int + real → real; the int is converted (`inttofloat`). Coercion = implicit; cast = explicit. Narrowing real → int is unsafe.
**Typing rules.** E1 + E2 (table above); E1[E2]: int index on array(s, t) → t; E1↑: pointer(t) → t; and: boolean; E1 < E2: numbers or chars → boolean; f(E2): s → t with E2 = s → t. S → id = E: equal types → void; if/while need boolean; S1 ; S2 both void → void.
**TAC.** `x = y op z`, at most one operator. Operands: names, constants, temporaries. Forms: binary, unary (`minus`, `not`), copy, goto, if x goto / ifFalse x goto, if x relop y goto, param/call, x = y[i], x[i] = y, &, *. Stored as quadruples (op, arg1, arg2, result), triples (no result; refer by position), indirect triples (pointer list, easy reorder).
**Temps.** newtemp() → t1, t2, …; one per operator from the tree. `(a + b) * (c - d) / e` → 4. `x = a + b * c` → t1 = b * c; t2 = a + t1; x = t2.
**DAG.** Reuse identical nodes. `(a + b) * (a + b) - (a + b)` → 5 nodes; `(p - q) * (p - q) + (p - q) / r` → 7.
**Leaders.** First; jump targets; after jumps. Block = leader to before next leader. Matrix example: leaders 1, 2, 3, 10, 12, 13 → B1 = 1, B2 = 2, B3 = 3–9, B4 = 10–11, B5 = 12, B6 = 13–17; loops {B3}, {B6}, {B2, B3, B4}.
**Flow graph.** Jump edge + fall-through edge (not after unconditional goto); ENTRY, EXIT; jumps renamed to blocks.
**Control flow.** while: `L1: if not C goto L2; S; goto L1; L2:`. for: init; L1 test; S; L2 step; goto L1; L3. do-while: `L1: S; if C goto L1`. if-else: `if not C goto L1; S1; goto L2; L1: S2; L2:`.
**break/continue.** break → exit label; continue → test (while, do-while) or step (for). Unknown targets → backpatching.

- **Exam:** Contest 2 puzzles (2.5 marks) take one-line answers: temporaries count, DAG node count, array address.
- **Exam:** Leaders question (predicted 5–8 marks): leader list with the rule used for each, a block table, and the flow graph with ENTRY/EXIT.
- **Trap:** At most one operator per TAC line; the final copy `x = t2` makes no temporary.
- **Trap:** Missing rule-3 leaders: the instruction after every jump, conditional or not, is a leader.

## Two-hour revision

- AST = operators + operands only; drop brackets, `;`, `{ }`, keywords and chain rules E → T → F. `(a + b) * c`: 18 vs 5 nodes.
- Static = before running, dynamic = while running; type checking is post-order.
- Constructors: array, ×, record, pointer, →. `int f(double, char)` = double × char → int.
- Name vs. structural equivalence: vector/weight differ by name, match by structure.
- int op real → real (widen the int). Assignment needs equal types (real → int = type_error).
- TAC: one operator per line; operands = names, constants, temporaries; triples refer by position.
- Temps = one per operator: `(a + b) * (c - d) / e` → 4. DAG shares nodes: 5 and 7 in the contest puzzles.
- Leaders: first, targets, after-jumps. Matrix: 1, 2, 3, 10, 12, 13 → six blocks.
- Loops in TAC: inverted test at the top, `goto` back; do-while tests at the bottom without inverting.
- break → exit; continue → test (while) or step (for).
- **Exam:** Leaders answer: write the rule beside each leader, rewrite `goto (n)` as `goto Bk`, and name the loops (back edges).
- **Trap:** For `a + b * c` do the higher-precedence `*` first, not `t1 = a + b`.
- **Trap:** E → ( E ) is not a chain production: a chain production has exactly one non-terminal on the right.

## Thirty-minute revision

- AST keeps meaning; parse tree keeps grammar. Noise = delimiters + chain productions.
- Statically typed = checked before execution; post-order because child types come first.
- Array is a type constructor; structural-equivalent records with same fields = equivalent.
- int + real → real (promote the int).
- TAC: at most one operator; operands: name, constant, temporary. Triples = 3 fields, position refs.
- `x = a + b * c` → t1 = b * c, t2 = a + t1, x = t2. Temps = number of operators.
- DAG nodes = unique leaves + unique operators.
- Leaders: 1st instruction, every jump target, every instruction after a jump.
- `&&` short-circuit: A false → jump to false exit, skip B.
- for-loop `continue` → step label; `break` → exit label.
- **Exam:** Control-flow TAC: create labels (test, step, exit), test the inverted condition at the top, body, then `goto test`.
- **Trap:** In do-while, do not invert the bottom test: it jumps back when the condition is true.
