# How this instructor teaches and asks questions

A profile for lesson writers, built from the supplied lecture files and the
five assessment forms. The instructor told the class: "YouTube won't save
you. My presentation notes, the questions I gave, and the way I solved them
will." So copy her notation, her examples and her answer layout. Do not
substitute textbook or YouTube conventions where hers differ.

Paths are relative to `sources/`. "p." is the PDF page. Lecture files keep
their original names, and the number in a file name often differs from the
lecture number. For example, `lectures/Lecture 13 - Lecture19.pdf` is
lecture 13 in the index. Solved answers to every supplied paper are in
[past-papers.md](../subjects/compiler-design/notes/past-papers.md).

**No end-semester paper, blueprint or topic weighting exists in the
supplied material.** The only weighting fact is that the end-semester exam is
40% of the course grade (`lectures/Lecture 01 - Notes.pdf` p. 6: contests 20,
mid-sem 20, labs 10, assignments 10). Everything in the ranking below is
inference from past forms and lecture emphasis.

## 1. The lecture material comes in four layers

| Layer | Files | What it looks like |
| --- | --- | --- |
| A. Typed slide decks | L01–L05, L07, L9_Lex, Lex/Yacc guide, `Lecture22` (AST), `Lec27_Turing_Machines`, `Run-Time Environments_Part2` | Each slide has a section label in caps (RECAP, AGENDA, DEFINITION, THE RULES, NOTATION, WORKED EXAMPLE, MISCONCEPTION CHECK, WRAP-UP). A one-sentence subtitle follows, then a table or two-column contrast. The opening RECAP shows a "you are here" pipeline (L02 p. 2, L03 p. 2), and each deck ends with "Questions?" |
| B. Adapted classic parsing decks | L10 `Lecture 15.pptx`, L11 `Lec16.pptx`, L12 `Lecture 18.pptx`, L13 `Lecture19`, L14 `Lecture 21`, L18 `Lec24_Type Checking`, L19 `Lec25_ Intermediate Code Generation` | Bullet-dense Dragon-book material: algorithm, then example grammar, then table, then trace. These decks hold all the parsing tables and TAC conventions that the exams reuse. |
| C. Handwritten whiteboard notes | L08 `Lecture_12.png` (CNF), L09 `PDA.png`, L20 `L_TuringMachines.png`, L21 `L_TuringMachines_Part2.png`, L24 `Linked notes.png` | Automata theory in **Cohen** (*Introduction to Computer Theory*, in `references/`) and **Lewis–Papadimitriou** notation. They use Λ for empty, `+`/`–` state marks, START/READ/PUSH/POP/ACCEPT/REJECT flowcharts and `(K, Σ, δ, s, {h})`. Each page ends with HOMEWORK and "Exercise" prompts. |
| D. Plain prose notes (late semester) | L23 `Basic block and Flow Graphs`, L23 `Undecidability_Part1`, L24 `Limits…Part1`, L25 `Undecidability…Part2`, L26 `Code Generation Back End` | Numbered sections, short sentences, "In plain words" restatements and everyday analogies. They carry worked tables such as TAC → MIPS/x86/bytecode. |

A lesson writer should expect exam notation from layers B and C and
explanation style from layers A and D.

## 2. How a lecture is built

- **Start with a recap and a question.** "Today's question" on the
  pipeline graphic (L02 p. 2, L03 p. 2), then an AGENDA of 3–5 numbered parts
  (L03 p. 4; L04 p. 2; L05 p. 2).
- **Define in plain words before using the formal version.** Slides put
  "In one line" or "Idea in plain words" next to the formal table. L20 p. 5
  gives each δ row an "In words" column ("found an a: write a blank over
  it"). L23 Undecidability p. 2 pairs the diagonalization proof with a
  handshake-party analogy. L25 p. 1 explains reduction with "type the
  address into a map app", and L25 p. 5 explains heuristics with suitcase
  packing.
- **Correct misconceptions explicitly.** "One Belief to Correct Before We
  Move On" uses a ✗ WRONG / ✓ RIGHT pair (L01 p. 12).
- **Show the procedure, then complete it once.** Each method gets an
  algorithm slide, then the complete worked artifact: the table, trace or
  final DFA. Examples are L04 pp. 13–16 for subset construction, L10
  pp. 11–14 for LL(1) traces, L10 pp. 17–21 for FIRST, FOLLOW and the
  table, and L13 pp. 15–20 and 30–37 for SLR, CLR and LALR. She also
  verifies her examples: "Both traces verified end to end" (L11 p. 7), and
  "Built and run … 2^3^2 = 512" for the Bison calculator (L14 p. 22).
- **Ask students to work before showing the answer.** "Work each of these
  out on paper before you look at the answer column" (L03 p. 13). Unsolved
  exercises appear at L04 p. 17, L13 pp. 30 and 37, L08 and L09.
- **Close with a recap of 4–5 ideas.** Examples are L04 p. 26 ("Four Ideas,
  One Pipeline") and L05 p. 25.
- **Teach one automaton just before the compiler phase that uses it.** L01
  p. 3 says each automaton "arrives right before the compiler phase it
  builds". L20 p. 2 places the TM on the DFA ⊂ PDA ⊂ TM ladder.

## 3. Examples and grammars she reuses

Teach with these exact objects. They recur across lectures and papers.

| Object | Where it appears |
| --- | --- |
| `newval = oldval + 12` / `x = a + 12;` | L01 pp. 2, 16–20 (pipeline walk-through) |
| ε-NFA → DFA with subset names written as digit strings (`01`, `0124`, `0134`) | L04 pp. 13–16; exercise `(a+b)*abb` at L04 p. 17; Contest 1 Q2 |
| `>=` longest match, `if` vs identifier priority | L01 p. 18, L05 pp. 4–6 |
| Expression grammar `E → TE′, E′ → +TE′ \| ε, T → FT′, T′ → *FT′ \| ε, F → (E) \| id` | L10 pp. 13–21 (table, FIRST, FOLLOW, trace of `id+id`) |
| `S → aBa, B → bB \| ε` on `abba` | L10 pp. 11–12 |
| Dangling else `S → iCtSE \| a, E → eS \| ε, C → b` | L10 p. 24, L11 p. 2; the matched/open rewrite (L11 p. 3) **is the Re-Mid B Q1 grammar** |
| Panic-mode grammar `S → AbS \| e \| ε, A → a \| cAd` | L11 pp. 6–7 |
| `S → (S) S \| ε` SLR table, parse `()` | L13 pp. 15–17; the Contest 1 Q3 grammar `S → (S)S \| ()` is a variant |
| `E → E+T \| T, T → T*F \| F, F → (E) \| id`, parse `id*id+id` | L13 pp. 18–20; ambiguous version L13 pp. 43–47 |
| `S → CC, C → cC \| d` (CLR 10 states → LALR 7) | L13 pp. 30–37 |
| `S → aAd \| bBd \| aBe \| bAe, A → c, B → c` (LALR reduce/reduce) | L13 p. 39; same "LR(1) but not LALR" phenomenon as Mid-Sem A Q1 |
| SDD `L → En`, annotated tree for `5+3*4`; `D → TL` with `real id1, id2, id3` | L14 pp. 9–17 |
| `a = b * -c + b * -c` in TAC, quadruples, triples, indirect triples | L19 pp. 7, 12–14 |
| `a + a*(b–c) + (b–c)*d` DAG | L19 pp. 4, 8; the Contest 2 DAG puzzles use the same mknode/mkleaf rule (L19 p. 5) |
| `swap`, `dangle()`, copy-restore `unsafe(a)`, call-by-name `Init(j, A[j])` | L22 pp. 13, 17–20; Contest 2 A10, B3 and Set B match C–B |
| TM "erase every a", "swap a's and b's", the looping machine | L20 pp. 5–12 |
| `int f(){ x=10,a=1,b=2,c=3; s=a+b; t=s*c; return t+x; }` running backend example (9-edge interference graph) | L26 pp. 1, 5 |
| `int debug = 0; if (debug) log("x");` phase-ordering example | L25 p. 6 |
| Lab Lex/Yacc files `countLWC.l`, `LongestW.l`, `expr1.l/.y` | `labs/lecture-15/`; **Re-Mid B Q2 combines `countLWC.l` and `LongestW.l`**, and Mid-Sem A Q2 extends `expr1.y` |

## 4. Notation conventions

- **LL(1) stack.** `$` is at the bottom, written at the left, with the top at
  the right. The initial stack is `$S` and the input ends with `$`. Trace
  columns are `stack | input | output`. The table is `M[A, a]` with rows for
  non-terminals and columns for terminals plus `$` (L10 pp. 9–14; L11
  pp. 6–7 adds rows such as "Error: missing b, inserted").
- **LR stack and trace.** States and symbols are interleaved with the top at
  the right, for example `0 ( 2 S 3`. The trace columns are
  `Step | Stack | Input | Action` with actions written as "Shift 2", "Reduce
  S → ε (r2)" and "Accept" (L13 p. 17, seen visually). L13 p. 5 also writes
  the configuration as a pair `(s0 s1 … sm, ai … an$)` with "top on the
  right".
- **LR table.** The header is `STATE | ACTION (terminals, $) | GOTO
  (non-terminals)`, with entries `s3`, `r2` and `acc`. The scanned SLR table
  uses capitals, `S2` and `Acc` (L13 pp. 16–17, 32, 37). In merged LALR
  states the state names are concatenated, as in `s36` and `I89` (L13
  pp. 35–37). Productions are numbered (1), (2), … and `rN` refers to that
  number. Both mid-sem papers print the numbering and say "number the
  productions as given".
- **Items.** An LR(0) item is written `A → α•β`, sometimes with `.`. The
  grammar is augmented with `S′ → S`. An LR(1) item is `[A → α•β, a]`, with
  several lookaheads joined by `/`, as in `c/d` (L13 pp. 25, 35) and `1/2`
  (Mid-Sem A p. 2). Sets are named `I0, I1, …` (Re-Mid B) or "State 0"
  (Mid-Sem A).
- **FIRST and FOLLOW.** These are set literals with ε shown explicitly, as
  in `FIRST(T′) = {*, ε}` and `FOLLOW(E) = { $, ) }` (L10 pp. 17, 19).
- **Regular expressions.** Typed decks use `|` for union and `ε` for the
  empty string (L02, L03). Cohen-style handwriting and exercises use `+` for
  union, as in `(a+b)*abb` (L04 p. 17, L09), with `Λ` for the empty string
  (L08). Both forms are acceptable to her, and first-five.md agrees.
- **Automaton drawings.** The typed decks use circles and double circles.
  Handwritten notes mark the start state with `–` and the final state with
  `+`, Cohen-style (L09). PDAs are drawn as Cohen flowcharts with START,
  READ, PUSH x, POP, ACCEPT and REJECT boxes, where Δ means blank or end of
  input (L09).
- **TAC** (L19 pp. 6–14). Instructions are written as `t1 = y * 2` and
  `t1 = minus c` (unary). Jumps are `goto L`, `if x relop y goto L` and
  `ifFalse x goto L`. Calls are `param x1 … call p, n`, with indexed and
  pointer forms `x = y[i]` and `x = &y`. Temporaries are `t1, t2, …`.
  Quadruple columns are `op | arg1 | arg2 | result`. Triples refer to
  results by position, as `(0)`, and indirect triples add an instruction
  list numbered 35, 36, …. L26 writes loops as
  `L1: if i >= n goto L2 … goto L1`, with the inverted test exiting the loop.
- **Basic blocks** (L23 pp. 1–2). The three leader rules are numbered:
  first instruction, jump target, instruction after a jump. A block runs from
  a leader up to the next leader. The flow graph adds ENTRY and EXIT nodes.
- **Target code** (L26 pp. 2–4). The MIPS-like form is `LD R1, y`,
  `ADD R1, R1, R2`, `ADDI R1, R1, 5` and `ST x, R1`, with branches `BGE R1,
  R2, L2` and `J L1`. It sits beside x86 (`mov eax, [y]`), and stack
  bytecode is written as `PUSH / LOAD / STORE / ADD / JZ`.
- **Turing machines** (L20, L21 PNG). These follow Lewis–Papadimitriou:
  `M = (K, Σ, δ, s, {h})`, with ▷ for the left end and ⊔ for blank. A
  δ-row either writes, as in δ(q0, a) = (q1, ⊔), or moves, as in
  (q0, →). A configuration is written `(q1, ▷bbabba⊔)` and ⊢ means
  "yields". The handwritten notes use machine schemas such as `R⊔ L`.
  Note one inconsistency: L20 p. 3 says one step can "read, write, and
  move", but every δ table in L20 uses the write-or-move form. Follow the
  tables in traces.
- **Lex and Yacc.** A source file has three parts: `%{ … %}` definitions,
  then `%%` rules, then `%%` user code. Use `%option noyywrap` or define
  `int yywrap(){ return 1; }`. Pass semantic values through
  `yylval = atof(yytext)` (L07 p. 4). Build with `flex x.l`, then
  `yacc -d x.y` or `bison -dy x.y`, then `gcc lex.yy.c y.tab.c`, adding
  `-o name` and optionally `-ll -ly` (Lex/Yacc guide pp. 5, 16; lab
  `expr1.y`). The guide declares precedence with
  `%left '+' '-' / %left '*' '/' / %right '^' / %right UMINUS` (L14 pp. 22–23).

## 5. What she emphasizes

- **Mechanical procedures with a visible intermediate artifact.** Examples
  are ε-closure tables, subset-construction rows, FIRST/FOLLOW, LL(1) and LR
  tables and parser traces, TAC and its representations, leaders and
  blocks, and δ-table traces.
- **"Justify from the table."** Both mid-sem questions end with "justify
  that/whether the grammar is (canonical) LR(1)/SLR(1)". The expected
  argument is a single claim: no cell holds two entries, so there is no
  shift/reduce or reduce/reduce conflict. Lectures state the same test for
  LL(1) ("no multiply-defined entries", L10 p. 22) and for LR (L13 pp. 21,
  29).
- **Where each method's power ends.** She covers SLR conflicts that LR(1)
  fixes, LALR merges that introduce reduce/reduce conflicts (L13 pp. 22–39),
  regex limits (L03 p. 27) and the DFA ⊂ PDA ⊂ TM ladder (L20 p. 2). She
  also covers what is decidable versus undecidable in a compiler (L25
  pp. 4–5) and NP-hard backend tasks (L25 p. 5, L26 p. 5).
- **Real tools and testing.** She runs the Lex and Bison examples (L9_Lex
  p. 7; L14 p. 22) and covers lexer testing, golden-file regression and
  differential testing (L07 pp. 11–13). Compiler testing and fuzzing get
  their own section (L25 p. 7).
- **Error handling as a core job.** She covers lexical error recovery (L05
  pp. 8–9), panic and phrase mode (L11 pp. 5–8), operator-precedence error
  routines (L12 pp. 13–16) and the `error '\n' { yyerrok; }` rule in every
  Yacc calculator.

## 6. How she frames questions

| Paper | Time and marks | Given | Asked |
| --- | --- | --- | --- |
| Contest 1 | 25 min / 15 | A grammar or an NFA diagram, nothing else | Full textbook constructions: ambiguity proof (5), NFA → DFA plus language plus regex (6), CFG → PDA (4) |
| Mid-Sem A / Re-Mid B | 25 min / 15 each | The **complete automaton** (item sets and transitions), the numbered productions, **pre-filled GOTO columns**, and (in B) the FOLLOW sets | Fill only the ACTION part, then justify (10) |
| Mid-Sem A / Re-Mid B | (same paper) | A near-complete Lex or Lex/Yacc program with boxed `TEST ITEM n` blanks | 5 items: write a regex, name a variable or call, write grammar RHS or a build command, and **predict the printed output on a tricky input** (5) |
| Contest 2 A / B | 60 min / 25 each | Short stems | 10 one-mark MCQs, 4 × 2.5 numerical "puzzles" with a one-line answer, and a 5 × 1 match-the-column |

Patterns:

- **She provides the heavy construction and grades the judgment.** In 25
  minutes nobody builds 14 LR(1) item sets, so she supplies them. The marks
  depend on choosing between the item's own lookahead (CLR) and FOLLOW
  (SLR), and on spotting the one interesting state: Mid A states 6 and 9,
  Re-Mid B state I6. Expect the same at the end-sem, though a longer paper
  could ask you to build the sets. The L13 exercises do: parse `ccdcd`
  (p. 30) and draw the LALR table for the `S → L = R` grammar (p. 37).
- **Answers are written on the question paper.** Every form says "complete
  the solutions in this paper. No additional sheet is required." Answers
  are compact: table cells, blanks and one-line numbers. Contest 1, by
  contrast, says "Start each answer on a fresh page".
- **She plants a trap in the output question.** Re-Mid B uses `Hi All
  !!!!!` so that the "longest word" is the punctuation run. The lab version
  `[a-zA-Z]+` would answer `All`, but the exam pattern `[^ \t\n]+` gives
  `!!!!!`. Mid-Sem A requires right recursion for `^`. Contest 2 B3 depends
  on the order of updates through references, and A3 depends on
  value-versus-reference.
- **The two forms of a paper are parallel.** Contest 2 A and B share
  structure and swap the expression, array or call trace. Expect "same
  procedure, fresh numbers".
- **Most questions recycle lecture or lab material.** Re-Mid B Q1 uses the
  L11 p. 3 grammar, and Re-Mid B Q2 merges two lab files. Mid-Sem A Q2
  extends lab `expr1.y`. The Contest 2 DAG questions apply the L19 p. 5
  mknode/mkleaf rule, and Contest 1 Q3 adapts L13 p. 15.
- **The MCQs test definitions.** Each distractor is a wrong definition.
  Examples are recognizable versus decidable, quadruples versus triples,
  and static versus dynamic typing. The match-the-column in Set B pairs a
  symptom with a fix: backpatching, dangling reference, DAG, widening,
  indirect triples.
- **Marks per format so far.** Constructions and proofs: 4–6 each.
  Table fill plus justification: 10. Code completion and output: 5.
  MCQ: 1. Numerical puzzle: 2.5. Match: 5 for five pairs.

## 7. Most likely end-semester question types (ranked)

There is **no end-sem blueprint**. This ranking weighs (a) repetition across
past forms, (b) how much worked lecture material exists, and (c) syllabus
blocks taught after the mid-sem that only the Contest 2 objective format has
tested.

1. **LR table construction or completion with a justification.** This is
   SLR(1), CLR(1) or LALR(1), possibly with a stack trace of one string. It
   took 10 of 15 marks in both mid-sem forms. L13 has three worked tables,
   two traces and two unsolved exercises: `ccdcd` and the LALR table for
   `S → L = R`.
2. **Contest-2-style objective and numerical items on blocks 07–09.** These
   cover TAC and its representations, DAG node counts, temporaries, array
   address formulas, parameter-passing traces, stack frames, type rules and
   TM/decidability facts. This is the most recent format, and it is the only
   assessment of the post-mid-sem lectures.
3. **Lex or Lex/Yacc completion plus output prediction.** It took 5 marks in
   both mid-sem forms, and it is built directly from the lab files, which
   students already have.
4. **LL(1) work.** This means removing left recursion, left factoring,
   FIRST/FOLLOW, the table, the conflict verdict and a trace. L10–L11 teach
   it with full worked tables and traces, plus two panic-mode traces, but
   **no supplied paper has asked it yet**. That gap makes it a plausible
   end-sem question, but this is inference only.
5. **NFA → DFA (subset construction) with the language and a regex.**
   Thompson construction or minimization may be added. Evidence: Contest 1
   Q2 (6 marks), the L04 worked example, the L04 p. 17 exercise and the
   `NFA_to_DFA` handout.
6. **TAC generation and basic blocks.** This covers writing TAC for an
   expression or statement, quadruples, triples and indirect triples,
   leaders and blocks, the flow graph and loops. L19 and L23 have worked
   examples, and the syllabus lists if/while/for IR and break/continue.
7. **CFG work.** This covers derivations and parse trees, an ambiguity
   proof, CNF conversion and CFG → PDA. Contest 1 Q1 and Q3 gave 9 marks.
   L08 and L09 have several exercises and HOMEWORK items, including a PDA
   for aⁿbᵐaᵐbⁿ and for aⁿb²ⁿ.
8. **TM trace and computability short answers.** These include tracing a
   δ-table as configurations, recognizable versus decidable, closure under
   complement, the Halting Problem, the direction of a reduction, and Rice
   (semantic versus syntactic) with compiler consequences (L20, L23, L25).
9. **Backend and optimization short problems.** These include live ranges
   and the interference graph for the L26 running example, TAC →
   MIPS/bytecode, k-coloring as NP-complete, constant
   folding/propagation/DCE and the phase-ordering example (L25 p. 6).
   The syllabus lists peephole optimization and strength reduction, but no
   supplied lecture works them in detail. L27–L28 have no uploaded notes.
10. **Lower-probability topics.** These are the SDD annotated parse tree
    and dependency graph (L14), the type-checking rules and name versus
    structural equivalence (L18), and operator-precedence relations and
    functions (L12). All three are taught, but only MCQs have touched them.

## 8. Agreement and disagreement with existing project notes

- **research/first-five.md.** This profile agrees with its findings: the
  Contest 1 diagram accepts `a*`, Re-Mid B gives the FOLLOW sets, the Re-Mid
  B non-whitespace rule includes punctuation, and Mid-Sem A Q2 is a mixed
  Lex/Yacc question. It also agrees with the marks breakdown, with infix `+`
  meaning union in formal notation, and with "keep `$` and top-at-right in
  LL(1) traces".
  - One nuance: first-five says the Notebook writes the PDA stack with the
    top at the left. The instructor's own PDA material (L09 whiteboard)
    uses Cohen flowcharts with no written stack string, so the top-at-left
    convention comes from *The Compiler Notebook*, not from her. Her own
    traces (LL(1) and LR) always put the top at the **right**. Either is
    defensible for Contest 1 Q3. State the convention in the answer.
  - first-five cites "Lecture 11 continues conflict and recovery". That is
    correct, but the same file (`Lec16.pptx`) also starts bottom-up parsing:
    handles and handle pruning at pp. 9–18.
- **sources/README.md.** It says "Lecture 14 on CLR and LALR". This is
  **incorrect**. `lectures/Lecture 14 - Lecture 21.pdf` covers
  syntax-directed translation and Yacc/Bison. SLR, CLR **and** LALR are all
  in `lectures/Lecture 13 - Lecture19.pdf`: SLR at pp. 9–22, CLR at
  pp. 23–33 and LALR at pp. 34–42. I did not edit that file, because this
  task was limited to two new files.
- **Who wrote the Notebook.** `references/The Compiler Notebook.html` reads
  as a study guide, not as the instructor's slides. Treat its conventions
  as secondary to the lecture files where the two differ.
- **File numbering.** `Lecture 02 - Notes.pdf` is headed "Lecture: 03"
  (p. 1), and L01 p. 1 shows course code CSA222. The papers use CSA421
  (contests) and CSA01C4201 (mid-sems). Cite by file name and page, not by
  a lecture number inside the slides.

## 9. Not verified

- I skimmed every `lectures/*.pdf` as text. I checked these pages
  visually: L13 pp. 16–17, the L08, L09 and L21 PNGs, and all automaton and
  table pages of the papers. Other slide diagrams, such as the L23
  basic-block worked example and the L13 p. 19 automaton, were not
  checked visually. The text extraction loses their layout.
- I did not open the L20 TM PNG, the L24 linked-notes PNG or
  `references/introduction to computer theory.pdf`.
- Whether the end-sem uses the 25-minute "fill the given table" format or
  asks for full construction is unknown.
