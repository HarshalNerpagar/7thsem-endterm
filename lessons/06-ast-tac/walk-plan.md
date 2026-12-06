# Block 07 walkthrough v2 plan: AST, types and intermediate code

Folder `lessons/06-ast-tac/` (topic `tac`). This block has no `blueprint.md`,
so this plan also does the blueprint's job: what the exam asks, where the
learner starts, the concept order, and how every concept is built on the
stage. Phase D's cold-review fixes are listed at the end.

Sources used: `subjects/compiler-design/notes/07-ast-types-tac.md`, the old
`lesson.js` (51 steps), `subjects/compiler-design/notes/past-papers.md`,
both Contest 2 papers in `sources/assessments/`, and the lectures:

- Lecture 14 (`sources/lectures/Lecture 14 - Lecture 21.pdf`): syntax-directed
  translation. p. 9 the `val` SDD, p. 10 the annotated tree of `5+3*4`, p. 11
  S-attributed, p. 12 the inherited `L.in` declaration SDD, p. 13 `real id1,
  id2, id3`, pp. 14–18 dependency graphs and topological order.
- Lecture 15 (`Lecture 15 - Lecture22.pdf`): parse tree vs AST (p. 2), `(a + b)
  * c` with 18 and 5 nodes (p. 3), delimiters (p. 4), chain productions (p. 5).
- Lecture 18 (`Lecture 18 - Lec24_Type Checking (1).pdf`): static and dynamic
  checks (p. 2), type expressions (pp. 3–4), the type-checking SDD (pp. 5–7),
  the function type (p. 8), name and structural equivalence (pp. 9–11),
  cycles (p. 12).
- Lecture 19 (`Lecture 19 - Lec25_ Intermediate Code Generation_Part1.pdf`):
  DAG and `mknode`/`mkleaf` (pp. 4–5), TAC (p. 6, `x + y * 2`), `a = b * -c +
  b * -c` (p. 7), `a + a*(b–c) + (b–c)*d` (p. 8), addresses (p. 9),
  instructions (p. 10), quadruples, triples, indirect triples (pp. 11–14).
- Lecture 23 (`Lecture 23 - Basic block and Flow Graphs.pdf`): leaders,
  blocks, flow graph and loops on the 17-line matrix listing.
- Lecture 26 (`Lecture 26 - Code Generation Back End.pdf`) p. 4: the
  instructor's while loop `L1: if i >= n goto L2 … goto L1`.

## 1. What the exam asks

Contest 2 is the only paper so far with this block, and it gave it most of
its compiler marks. Both mid-sems had nothing from it.

| Paper | Question (quoted) | Marks |
| --- | --- | --- |
| Contest 2 Set A (`sources/assessments/_TOC & CD_ Contest 2 _ Set A _ 2023 Batch.pdf`) p. 2 Q1 | "Which of the following is commonly considered a type constructor? A. Array B. Assignment C. Comparison D. Branch" | 1 |
| Set A p. 2 Q3 | "Which three-address code implementation uses only three fields (op, arg1, arg2) and refers to intermediate results by their instruction position…?" (Triples) | 1 |
| Set A pp. 2–3 Q4 | "Which statement best describes a statically typed language?" (checked mainly before execution) | 1 |
| Set A p. 3 Q5 | "Why is post-order traversal useful for type checking an expression AST?" (child types first) | 1 |
| Set A p. 3 Q6 | "Why is every S-attributed syntax-directed definition (SDD) also considered L-attributed?" | 1 |
| Set A p. 3 Q7 | "Two separately declared records have the same field types in the same order. Under structural equivalence, they are generally:" (Equivalent) | 1 |
| Set A pp. 3–4 Q8 | "When converting an L-attributed SDD into a syntax-directed translation scheme (SDT), which rule governs the placement of semantic actions?" | 1 |
| Set A p. 4 Q9 | "Which TAC correctly represents: x = a + b * c" (`t1 = b * c`, `t2 = a + t1`, `x = t2`) | 1 |
| Set A p. 5 B1 | "(a + b) * (c - d) / e … one temporary is generated for every binary operation. How many temporaries are needed?" (4) | 2.5 |
| Set A p. 5 B2 | "A one-dimensional integer array A has … baseA=1000, … low=1, … width=4 bytes. … what is the memory location of A[6]?" (1020) | 2.5 |
| Set A p. 6 B4 | "x = (a + b) * (a + b) - (a + b) … DAG using mknode and mkleaf … how many total nodes (operators + unique leaf operands)" (5) | 2.5 |
| Set B (`…Set B _ 2023 Batch.pdf`) p. 2 Q1 | "Which may appear as a TAC operand? A. Constant B. Variable name C. Temporary D. All of these" | 1 |
| Set B pp. 2–3 Q4 | "In translating the boolean expression A && B into … TAC using short-circuit evaluation, what happens immediately if the relational check for A evaluates to false?" | 1 |
| Set B p. 5 B2 | "y = (p - q) * (p - q) + (p - q) / r … how many total nodes … in the DAG" (7) | 2.5 |
| Set B p. 5 B4 | "B[3][5] is stored in row-major order, indexed from B[0][0]. Its base address is 2000 and each element occupies 4 bytes. What is the address of B[2][3]?" (2052) | 2.5 |
| Set B p. 6 C | match A (jump target unknown → backpatching), C (identical subexpressions → DAG), D (int + float → promote the int), E (moved TAC breaks line references → indirect triples) | 4 × 1 |

Expected working: one-line answers for the puzzles, but the learner should
be able to show the TAC lines, the DAG node list, or the address formula with
numbers in it. The notes and `research/teacher-style.md` §7 also predict a
longer written question: "write TAC for this loop" and "find the leaders,
basic blocks and flow graph" (Lecture 23 works one in full).

## 2. The beginner's starting point

Knows, from blocks 01 and 04–06:

- the compiler's phases, tokens and the symbol table (block 01);
- grammars, terminals and non-terminals, derivations, the parse tree;
- the expression grammar `E → E + T | T, T → T * F | F, F → ( E ) | id`, and
  that T below E makes `*` group before `+`;
- bottom-up parsing: a reduce replaces a rule's right side by its left side,
  so the tree is finished from the leaves up (block 06).

Does not know: AST, noise, attribute, semantic rule, SDD, synthesized or
inherited attributes, annotated tree, S-/L-attributed, translation scheme;
any type theory (type expression, constructor, equivalence, coercion,
widening, `type_error`); TAC, temporaries, quadruples, triples, DAG; labels
and jumps; array address formulas; leaders and basic blocks. Has probably
never seen `goto`.

## 3. Concepts in teaching order

| # | Concept | Needs |
| --- | --- | --- |
| C1 | Parse tree vs AST: drop the scaffolding | parse tree, expression grammar (b04) |
| C2 | Attributes flow up: the SDD and the annotated parse tree | C1, reduce (b06) |
| C3 | Inherited attributes, L-attributed SDDs and translation schemes | C2 |
| C4 | Types, type expressions and type equivalence | C2 (an attribute can hold a type) |
| C5 | Type checking bottom-up, with widening | C1 (AST), C2 (synthesized), C4 |
| C6 | Three-address code: one operator a line | C1 |
| C7 | TAC for expressions and assignments: walk the tree | C6, C5 (inttofloat) |
| C8 | Quadruples, triples, indirect triples | C7 |
| C9 | DAG: build a common subexpression once | C7, C8 |
| C10 | Array addresses (the indexed TAC form) | C6 |
| C11 | if, if-else and while: labels and jumps | C6 |
| C12 | for, do-while, `&&`, break, continue, backpatching | C11 |
| C13 | Basic blocks, leaders and the flow graph | C11, C12 |
| C14 | Recap and the exam card | all |

The faded worked example for the TAC skill runs C7 → C9 → C14: `x = a + b * c`
fully worked (C7), `(a + b) * (c - d) / e` with the count as the Check (C7),
`a = b * -c + b * -c` turned into tables row by row (C8), the DAG puzzle node
list fully worked then the Set B puzzle as the Check (C9). For control flow:
while fully worked (C11), for and break/continue worked (C12), the leaders of
the instructor's listing found rule by rule, then a Check (C13).

Left out on purpose, kept in the notes and the old lesson:

- the statement-level AST (`{ x = a + b; if … }`, old step 9), a new example
  not from the instructor; C1's Watch-out names `{ } ; if` noise in words;
- relational values as TAC (old step 26) gets one line in C6's instruction
  list instead of its own scene;
- `sequiv` as an algorithm (only its three conditions are taught) and cycles
  in type expressions (one sentence in C4's Name-it).

## 4. Each concept

Common stage conventions: trees are drawn on the elements stage with chips
and arrows (root at the top). Values and types are teal (`reason`) chips beside
their node, so they read as "information attached to the node". TAC lines are
`code` elements that appear one by one; when a temporary is used again, both
its birth and its use are marked.

### C1 Parse tree vs AST

- **Core idea:** the parse tree records how the grammar produced the text;
  later phases only need what it means, so the compiler keeps a smaller tree
  with operators inside and operands at the leaves.
- **Analogies:** a house with its scaffolding (chosen: it has the "helped
  build it, not part of it" idea); gift wrapping; a sentence diagram vs its
  meaning. Chosen: scaffolding, used in the Picture scene and the Hinglish cue.
- **Example:** `a + b * c` (the exact Contest 2 Q9 expression, so C7 can turn
  this same tree into TAC). Parse tree: 13 nodes, depth 4. AST: 5 nodes.
  - **Build 1:** the parse tree grows top-down, one rule per reveal, the
    learner knows this from b04.
  - **Build 2 (side by side):** the parse tree stays on the left. The chain
    `E → T → F` over `a` turns rose; `a` is copied to the right. Then `+`
    is copied to the right as the root, `*` under it, `b` and `c` below.
    Arrows draw the new tree. The chain nodes dim on the left.
  - **Build 3:** the instructor's `(a + b) * c`: the bracket subtree `F → ( E )`
    is shown with the inner `a + b` as one box; the brackets turn rose and
    the AST puts `+` below `*`. Counts: 18 and 5 (verified).
- **Name it:** abstract syntax tree (AST), syntax noise, chain production,
  delimiter.
- **Watch out:** `E → ( E )` is not a chain production (three symbols on the
  right); it is delimiter noise. Brackets never become AST nodes.
- **Check:** how many nodes does the AST of `x * (y + z)` have? (5.)
- **Exam line:** draw both trees, give both counts, name the removed noise.

### C2 Attributes flow up: SDD and annotated parse tree

- **Core idea:** attach a value to each node of the tree and give every rule
  a small formula that computes it from the children; work from the leaves up.
- **Analogies:** a family's monthly expense sheet totalled up the levels
  (chosen: totals flowing up are exactly synthesized values); a cricket
  scoreboard; a relay of buckets.
- **Example:** the instructor's SDD (L14 p. 9) on `5 + 3 * 4 n` (L14 p. 10).
  - **Build 1:** the rules table: `E.val = E₁.val + T.val`, …,
    `F.val = digit.lexval`.
  - **Build 2:** the parse tree (6 levels) with an empty value slot by each
    non-terminal; the leaves show lexval 5, 3, 4.
  - **Builds 3–4:** values travel up, node by node, in post-order: 5 → F → T →
    E; 3 → F → T; 4 → F; 3 and 4 fly into T's slot and become 12; 5 and 12
    fly into the top E and become 17; L prints 17. Each reveal shows the rule
    used in a formula line.
- **Name it:** attribute, semantic rule, syntax-directed definition (SDD),
  synthesized attribute, annotated parse tree, S-attributed. Post-order is
  named here as "children first, then the parent".
- **Try it:** the grammar widget's trace tab, SLR parser, `id * id + id`:
  every reduce row is where a semantic rule runs, children always first.
- **Watch out:** the order is forced: a parent's value cannot be computed
  before its children's. `T.val = 12` needs `T₁.val` and `F.val` first.
- **Check:** in the annotated tree of `2 * 3 + 4`, what is the top E.val?
  (10.)
- **Exam line:** draw the annotated parse tree with `X.val = …` at every node.

### C3 Inherited attributes, L-attributed, translation schemes

- **Core idea:** some information comes from the parent or a left sibling,
  not from the children. In `real id1, id2, id3`, the type is known on the
  left and must travel down the list to every name.
- **Analogies:** a school bus where the first pupil hears "trip to the zoo"
  and passes it back seat by seat (chosen); a family surname given to every
  child; a WhatsApp forward.
- **Example:** L14 p. 12 SDD on `real id1 , id2 , id3` (L14 p. 13).
  - **Build 1:** the tree. `T.type = real` goes up from `real` (synthesized,
    like C2).
  - **Build 2:** `L.in = T.type`: the value moves sideways to the sibling L,
    then down: `L₁.in = L.in` twice. At each L, `addtype(id, real)` writes
    the name into a small symbol-table panel: id3, id2, id1.
- **Name it:** inherited attribute, dependency graph (an arrow for each "needs"),
  L-attributed (inherited values use only the parent and left siblings),
  translation scheme (SDT: actions in braces placed inside the rule).
  Every S-attributed SDD is L-attributed: it has no inherited attributes to
  break the rule.
- **Watch out:** an action that computes an inherited attribute of X goes
  just before X; a synthesized attribute of the head goes at the end. Shown
  with `D → T { L.in = T.type } L` (right) vs the action after L (wrong).
- **Check:** where must `{ L.in = T.type }` go in `D → T L`? (Between T and L.)
- **Exam line:** Contest 2 Q6 and Q8 wording.

### C4 Types, type expressions and equivalence

- **Core idea:** a type says what kind of value a thing holds; the compiler
  checks types before the program runs, writing each type as a small
  expression built from basic types with constructors.
- **Analogies:** plug and socket checked before switching on (chosen, also
  the static vs dynamic contrast); a recipe card; Lego bricks.
- **Example:** `int x[100]; … x[i]` for static vs dynamic; then the type
  expressions `array(0..99, int)`, `pointer(int)`, `int × int`, and the
  function `int f(double x, char y)` built piece by piece into
  `double × char → int` (L18 p. 8). Then the vector/weight declarations
  (L18 p. 10): x, y, z compared by name and by structure.
- **Name it:** static check, dynamic check, type system, type checker,
  type expression, type constructor, name equivalence, structural equivalence.
  Sound and strongly typed are given as one sentence each in the Name-it.
- **Watch out:** constructors build types (array, ×, record, pointer, →);
  assignment, comparison and branch are not types at all (Set A Q1 traps).
- **Check:** under name equivalence, are `x` and `z` the same type? (No.)
- **Exam line:** Set A Q1, Q4, Q7.

### C5 Type checking bottom-up, with widening

- **Core idea:** the type of each sub-expression is a synthesized attribute;
  work from the leaves up and apply the rule at each operator.
- **Analogy:** reuse the plug/socket inspector from C4, now walking room by
  room from the smallest parts up; no separate Picture scene.
- **Example:** `x = (a + b) * c` with `a, b : int` and `c, x : real` (old
  lesson's statement). AST on stage, types fly up: a, b int → `+` int; c real
  → `*` int with real → real, the int side widened (an `inttofloat` tag
  appears on that edge); `=`: real into real → void. Then `i = x + 1` with
  `i : int`: real into int → type_error.
- **Name it:** coercion, widening, `type_error` (and `void`, "no type: the
  statement is fine").
- **Watch out:** int + real is not an error (widen the int); real stored into
  an int is an error under the lecture's rule (it narrows).
- **Check:** type of `a + c` with `a : int`, `c : real`. (real.)
- **Exam line:** a row per node: sub-expression | rule | type; Set A Q5.

### C6 Three-address code

- **Core idea:** turn the tree into a list of tiny steps, each with at most
  one operator, like `t1 = b * c`; a half-finished result gets a made-up name.
- **Analogies:** an assembly line where each worker does one job and passes
  the part on (chosen); a recipe with one action per line; a calculator used
  one key at a time.
- **Example:** `x + y * 2` (L19 p. 6) → `t1 = y * 2`, `t2 = x + t1`. The three
  addresses of `t1 = y * 2` are labelled result / operand / operand, then
  each operand's kind: name, constant, temporary (L19 p. 9).
- **Name it:** three-address code (TAC), address, temporary, `newtemp()`.
  The instruction kinds (L19 p. 10) appear as a list: binary, unary, copy,
  goto, conditional jumps, param/call, indexed copy, address/pointer.
- **Watch out:** `x = a + b * c` written as one TAC line has two operators.
- **Check:** in `t3 = t1 * 8`, which operand is a constant? (8.)
- **Exam line:** Set B Q1 "all of these".

### C7 TAC for expressions and assignments

- **Core idea:** walk the AST children first; at each operator, get a new
  temporary and write one line; at the `=`, copy the last temporary into
  the variable.
- **Analogy:** reuse the assembly line; no Picture scene.
- **Example:** the AST of `x = a + b * c` from C1, now with an `=` root.
  - **Build 1:** the post-order walk is traced node by node (b, c, *, then a,
    +, then x, =). On `*`, the line `t1 = b * c` appears and a `t1` tag is
    pinned to the `*` node.
  - **Build 2:** on `+`, `t2 = a + t1` appears; `t1` lights both in line 1
    and in line 2. On `=`, `x = t2` appears.
  - **Build 3:** `x = (a + b) * c` with the C5 types: `t1 = a + b`,
    `t2 = inttofloat t1`, `t3 = t2 * c`, `x = t3`.
- **Name it:** translation scheme for TAC (`E.addr`, `gen`), post-order
  generation. Counting rule: one temporary per operator from the tree.
- **Watch out:** the wrong option A, `t1 = a + b; x = t1 * c`, computes
  `(a + b) * c`: run both on a = 2, b = 3, c = 4 (14 vs 20).
- **Check:** temporaries for `(a + b) * (c - d) / e`. (4.)
- **Exam line:** Set A Q9 and B1.

### C8 Quadruples, triples, indirect triples

- **Core idea:** the same TAC stored as a table in three ways: with a result
  column, without one (refer to rows by number), or with a separate list
  saying the order.
- **Analogies:** a register with named lockers vs "the parcel from row 3" vs
  a playlist that points at songs (chosen: the playlist for indirect triples,
  lockers for quadruples).
- **Example:** `a = b * -c + b * -c` (L19 pp. 7, 12–14).
  - **Build 1:** TAC lines appear (6 lines, 5 temporaries).
  - **Build 2:** the quadruple grid fills row by row as each TAC line is
    marked.
  - **Build 3:** the triple grid: result column gone; `t1` becomes `(0)`,
    `t2` becomes `(1)`…; the reference arrows show `(1)` and `(3)` in row 4.
  - **Build 4:** indirect triples: 35 → (0) … 40 → (5); swapping two pointers
    reorders without renumbering.
- **Name it:** quadruple, triple, indirect triple.
- **Watch out:** in a triple, `(2)` means "the result of row 2", not the
  number 2.
- **Check:** a description "only three fields, refer by position" (Set A Q3).
- **Exam line:** Set A Q3 and Set B match E.

### C9 DAG

- **Core idea:** when the same sub-expression appears twice, build its node
  once and point to it from both places; compute it once.
- **Analogies:** one photo shared in two albums vs two prints (chosen); a
  family tree where cousins share grandparents.
- **Example:** `a = b * -c + b * -c`: the tree's two `b * -c` subtrees merge
  into one; the DAG TAC is `t1 = minus c`, `t2 = b * t1`, `t5 = t2 + t2`,
  `a = t5` (the lecture keeps the tree's t5 name). Then Set A B4,
  `(a + b) * (a + b) - (a + b)`: node list 1 a, 2 b, 3 +(1, 2), 4 *(3, 3),
  5 -(4, 3).
- **Name it:** DAG (directed acyclic graph), common subexpression; `mknode`
  and `mkleaf` check for an identical node first (L19 p. 5).
- **Watch out:** count shared nodes once and each leaf name once; the plain
  tree would have 11 nodes.
- **Check:** Set B B2, `(p - q) * (p - q) + (p - q) / r`. (7.)
- **Exam line:** node count = unique leaves + unique operators.

### C10 Array addresses

- **Core idea:** an array's elements sit side by side in memory, so the
  address of one element is the start plus (how many come before it) × (the
  size of one).
- **Analogies:** houses on a street with equal plots (chosen); seats in a
  cinema row; train coaches.
- **Example:** Set A B2: A with base 1000, low 1, width 4. The boxes A[1] … A[6]
  are drawn with addresses 1000, 1004, …; the five before A[6] are counted:
  1000 + 5 × 4 = 1020. Then Set B B4: B[3][5] drawn as a 3 × 5 grid, row 0
  and row 1 shade (10), then three more in row 2 (13): 2000 + 13 × 4 = 2052.
  TAC form: `t1 = i - 1`, `t2 = t1 * 4`, `x = A[t2]`.
- **Name it:** base address, width, row-major order; the formulas.
- **Watch out:** subtract `low` (1-based arrays), and in row-major order a
  whole row is `ncols` elements.
- **Check:** A[10] with base 500, low 1, width 2. (518.)
- **Exam line:** write the formula with the numbers in it.

### C11 if, if-else and while

- **Core idea:** TAC has no `if` or loop; only labels (bookmarks) and jumps.
  Test the opposite condition and jump past code that must not run.
- **Analogies:** a board game: "if you land here, jump to square 12" (chosen);
  a choose-your-path story book; a train track switch.
- **Example:** `if (a < b) x = x + 1;` → `if a >= b goto L1`. Then if-else
  with `goto L2` over the else part. Then the instructor's while (L26 p. 4):
  `L1: if i >= n goto L2`, body, `goto L1`, `L2:`. Each is run by a trace on
  the TAC lines with sample values (verified by the interpreter): if-else on
  a = 1, b = 5 → m = 4; while on i = 0, n = 3 → s = 3.
- **Name it:** label, jump (`goto`), conditional jump, inverted condition.
- **Watch out:** forget the `goto L2` in if-else and the else part runs after
  the then part too.
- **Check:** the first line of TAC for `while (k <= 9)`. (`if k > 9 goto L2`.)
- **Exam line:** labels at the left, inverted test, body, goto back.

### C12 for, do-while, `&&`, break and continue

- **Core idea:** every other loop is the while pattern with small changes;
  `&&` jumps out as soon as one test fails; break and continue are gotos to
  labels the loop already has.
- **Analogies:** a running track: continue = start the next lap (after
  stamping your card, the step), break = leave by the exit gate (chosen).
- **Example:** `for (i = 1; i <= 10; i = i + 1) s = s + i;` (init, test,
  body, step); do-while (body first, test at the bottom, not inverted);
  `if (a < b && c < d) x = 1; else x = 0;`; the break/continue for loop of
  the notes (s = 25 by the interpreter); a blank jump target filled later.
- **Name it:** short-circuit evaluation, break, continue, backpatching.
- **Watch out:** `continue` in a for loop goes to the step, not the test.
- **Check:** Set B Q4, A false in `A && B`.
- **Exam line:** Set B Q4 and match A.

### C13 Basic blocks, leaders and flow graph

- **Core idea:** cut the TAC into straight runs: you enter a run only at its
  top and leave only at its bottom. Three rules find the first line of each.
- **Analogies:** a road with no junctions (chosen); chapters of a book;
  metro lines between interchanges.
- **Example:** the instructor's 17-line listing (L23 pp. 1–4).
  - **Build 1:** the listing; jumps 9, 11, 17 marked.
  - **Build 2:** rule 1 → 1; rule 2 → targets 3, 2, 13; rule 3 → 10, 12.
  - **Build 3:** cut into B1–B6.
  - **Build 4 (automaton stage):** the flow graph: B1 → B2 → B3, B3 loops,
    B3 → B4, B4 → B2, B4 → B5 → B6, B6 loops, B6 → exit.
- **Name it:** basic block, leader, flow graph, loop.
- **Watch out:** the line after a conditional jump is a leader too; no
  fall-through edge after an unconditional `goto`.
- **Check:** leaders of a short if-else listing.
- **Exam line:** leader list with rules, block table, flow graph with ENTRY
  and EXIT.

### C14 Recap and exam card

Three screens: tree and attributes; types and TAC; the exam card (TAC,
temporaries, DAG count, address, loop TAC, leaders).

## 5. Where a "try it" widget earns its place

The engine's widgets are tokenizer, regex, dfa and grammar. Only one fits:
C2's grammar trace (SLR on `id * id + id`), because the reduce rows are the
exact moments an S-attributed rule runs. Wished for: a TAC widget (type an
expression, watch the post-order walk write TAC, and run it), and a
leaders widget.

## 6. How the block ends

After C7, C9, C10 and C13 the learner has worked every Contest 2 puzzle type
(temporaries, DAG count, 1-D and 2-D address) and seen the long-question
types (loop TAC, leaders and blocks) built in full. The C14 exam card lists
the recipe for each in one line.

## 7. Phase D: cold self-review fixes

Verification first (phase C), then a cold read of `walk.json` alone
(all 119 scenes dumped as plain text). Fixes made:

1. Layout: widths given by hand were too narrow for 45 stage texts. The
   builder now widens any `w` that would cut its text, and the verifier
   still checks every overlap afterwards. Moved overlapping elements in
   c04-build1 (run-time vs compile-time notes), c07-name (the `E.addr`
   rules split onto two lines and revealed with their productions) and
   c06-name2 (the instruction-form chips left the stage).
2. Flow graph: the exit state sat where the B6 self-loop label and the
   `next` label collided. It is now at (950, 400).
3. Terms before naming: c02-name1 showed the "semantic rule" column
   header before the term was bolded (now revealed with it); c04-build2
   said "address" before C6 (now "tells where an int is stored"); c07-name
   showed `E.addr` before naming it (rules now appear after the bold);
   c08-name said "jump" before C11 (now "a `goto`").
4. Word budgets: 17 scenes were over 90 words, mostly the build and
   Name-it scenes of C1–C4. They were tightened sentence by sentence
   without dropping a step. One of the three Hinglish cues in C1 was cut.
5. Cold-read clarity:
   - c11-build3 never said which loop it was translating; it now opens
     with `while (i < n)`.
   - c12-build3 said "the first test holds" when the source test
     `a < b` was false. It now says "the first line's test, 5 >= 2,
     holds".
   - c14-exam pointed at "the last line"; it now says "the card's bottom
     line". It also claimed Contest 2 gave this block "most" of its marks,
     which was not counted; now "many of its questions".
6. Verifier lint: bold plurals ("delimiters", "indirect triples") now
   match their glossary term; `==` inside code spans (`i == 3`) is no
   longer read as an unbalanced highlight.
7. Mutation test: changing "prints 17", one TAC operand and the 1020
   address in `walk.json` makes the verifier fail with the computed
   value in each case.

Left as warnings: 19 sentences of 26–36 words, mostly in exam scenes
that quote a contest question.
