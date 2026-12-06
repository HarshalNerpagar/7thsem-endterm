# Block 06 walkthrough: cold beginner and correctness review

Date: 2026-12-07. I read spec §2–§4 and `walk.json` first, as a student who knows grammars
and FIRST/FOLLOW (blocks 04–05) but has never seen shift-reduce, items or LR tables, and has not
watched the film. I followed every reveal, stage element, check and exam line in order. After
that I read `research/walkthrough-v2/b01-beginner-review.md` and `research/teacher-style.md`.
All fixes are in `build_walk.mjs`. `walk.json` was regenerated, `verify_walk.mjs` passes, and
`web: npm run check` passes.

Status: **fixed** means changed in the generator. **left** means kept, with the reason given.

## Verdict

The block is strong. The two faded worked examples are the right design for the two 10-mark
papers: the expression grammar leads into Re-Mid B for SLR, and `S → C C` leads into Mid-Sem A
for CLR. Every number I checked by hand matches. The main teaching gaps were:

- the reason reduces go under FOLLOW was never given;
- the general closure rule was never stated in words;
- the text referred to states (I2–I5, I3, I4) before the learner had seen them built;
- Mid-Sem A uses the digits 0, 1 and 2 as tokens, which a beginner can mistake for state numbers.

The syllabus lists Yacc/Bison and PLY, and this block did not cover them.

## Hand re-derivation (independent of the engine)

- **I0** of `E′ → E` and the expression grammar has 7 items: `E′→•E, E→•E+T, E→•T, T→•T*F, T→•F,
  F→•(E), F→•id`. This matches c03-build.
- **GOTO(I0, E)** = `{E′→E•, E→E•+T}` = I1. **GOTO(I1, +)** = `{E→E+•T, T→•T*F, T→•F, F→•(E),
  F→•id}` = I6. **GOTO(I6, F)** = `{T→F•}` = I3, and **GOTO(I2, \*)** = I7. All match.
  There are 22 arrows in total (5+1+1+5+4+3+2+1). This matches.
- **FOLLOW:** E = {+, ), $} and T = F = {+, \*, ), $}.
- **SLR cells:**

  | Cell | Value |
  | --- | --- |
  | [0, id] | s5 |
  | [2, +] | r2 |
  | [2, \*] | s7 |
  | [3, $] | r4 |
  | [9, )] | r1 |
  | [10, \*] | r3 |
  | [11, +] | r5 |
  | [5, \*] | r6 |

  All match c06.
- **Trace of `id * id + id`:** rows 1–4 (`0` s5; `0 id 5` r6; `0 F 3` r4; `0 T 2` s7) and row 7
  (`0 T 2 * 7 F 10`, r3 → `0 T 2`) match. The trace has 14 rows and ends in acc.
- **`S → C C` in LR(1)** has 10 states:
  - I0 = `S′→•S,$; S→•CC,$; C→•cC,c/d; C→•d,c/d`
  - I2 = `S→C•C,$; C→•cC,$; C→•d,$`
  - I3/I6 = `C→c•C` with c/d and with $
  - I4/I7 = `C→d•` with c/d and with $
  - I5 = `S→CC•,$`
  - I8/I9 = `C→cC•` with c/d and with $

  The LALR merges are 36, 47 and 89, which gives 7 states. This matches.
- **Re-Mid B:**
  - I6 = `{M→iM•eM, T→M•eO, S→M•}`, giving s9 under e and r1 under $ only. FOLLOW(M) = {e, $}.
  - Counts: 7 shifts, 10 reduces, 1 acc.
  - I9 on i returns to I4.

  All match.
- **Mid-Sem A:**
  - State 0 has `A→•,1/2`, so r8 goes under 1 and 2.
  - State 6 = `E→A•,1; F→A•,2` (r6 under 1, r7 under 2). State 9 is its mirror.
  - The LALR merge of 6 and 9 gives a reduce-reduce conflict.
  - In the c10-check, `E→•A` gets lookahead 2.

  All match. The `L = R` CLR I5 `L→id•, =/$` and its r4 also match.

## Findings and changes

### Fixed
1. **Why FOLLOW (c06-build3).** The scene said "write r4 under FOLLOW(T)" without a reason.
   Added a teal reason: "Making T only helps if the next token can follow a T." The CLR side
   was already well motivated in c10-why ("FOLLOW is too generous", where only `$` can follow
   at this spot).
2. **Closure rule (c03-name).** The Name-it scene only said "adding rules this way". Without
   the general rule, a learner cannot build a state alone. It now says: "For a dot before
   a non-terminal B, add every B rule, dot at the start. Repeat until nothing is new."
3. **States named before they are built:**
   - c04-build2 said "I0's own symbols already found I2 to I5". It now says that I0's other four
     arrows, on T, F, `(` and `id`, are numbered first.
   - c04-build3 now says that I0 on F gives this very set, already numbered I3.
   - c04-watch now says that I4 is reached from I0 on `(`.
4. **Tokens are digits (c12-why).** Mid-Sem A's tokens are 0, 1 and 2, the same symbols as
   state numbers, and the table has `s2` under the column `0`. A rose trap now says that
   column 1 means the token 1, never state 1.
5. **Two meanings of GOTO (c06-name).** The GOTO part of the table is now tied to the GOTO
   function: "the GOTO arrows on non-terminals".
6. **LR(0) in the power order (c13-exam).** LR(0) was ranked, but its table was never
   described. The scene now adds "(which reduces under every token)".
7. **CLR shifts (c11-build1).** The scene now says the shifts come from the arrows of the
   10-state automaton, so the learner knows where `s3/s4/s6/s7` came from.
8. **Scope: Yacc/Bison/PLY added** (see below).

### Scope check: Yacc/PLY and precedence
`sources/syllabus.md` lists the following under this block:

- "Precedence declarations in Yacc/Bison"
- "Yacc/Bison grammar file structure"
- "PLY parser specification"
- "Parser generator integration workflow"

Mid-Sem A Q2 (5 marks) asked for a Yacc rule, the `yyparse()` call and the gcc build command
(notes `06-bottom-up.md` header). No v2 walkthrough covered these. The plan's claim that block 03
teaches them refers to the old `lesson.js`.

The verifier allows at most 14 concepts, and all 13 checks are pinned by scene id, one per
concept. A new concept was therefore impossible without editing the verifier, so the material
went into C13 (LALR), which already says Yacc builds LALR tables:
- **c13-yacc (Name it):** why a parser generator exists; Yacc, Bison and PLY; the three `%%`
  parts of a `.y` file; `main` calls `yyparse()`; `yacc -d calc.y` makes `y.tab.c`;
  `gcc lex.yy.c y.tab.c`.
- **c13-prec (Watch out):** an ambiguous `e '+' e | e '*' e` grammar gives shift-reduce
  conflicts. `%left '+'` then `%left '*'`: a lower line binds tighter. On a tie, `%left`
  reduces and `%right` shifts. With no declaration, Yacc shifts. In a reduce-reduce
  conflict, it uses the rule written first. The facts come from notes `06-bottom-up.md`
  §Precedence and Lec22 p. 12.
- **c13-exam R3:** a new exam reveal about Mid-Sem A Q2.

There is no new check: C13 already has its one check. No glossary terms were added. The
verifier's term list is fixed, so Yacc and PLY are not bolded.

### Left, with reasons
- **Trace action wording.** The stage says "shift 5" and "reduce F → id". The instructor writes
  "Shift 5" and "Reduce F → id (r6)". The verifier pins the exact words. The `look` line above
  the trace already shows `ACTION[5, *] = r6`. Writing "(rN)" on paper is worth a
  practice-stage note.
- **Stack format.** Interleaved `0 T 2 * 7`, top on the right, matches the instructor (L13
  p. 17). c07-name also shows her states-only layout and says to keep one per answer. This is
  correct.
- **c05-check repeats c04-build3.** "From I6 on F → I3" was worked step by step ten scenes
  earlier, so it tests memory, not skill. A better check would be GOTO(I4, `(`) = I4. The
  verifier pins the scene id and the answer "To I3", so it was not changed. **Recommend** changing
  the verifier and check together.
- **Pacing, 110 scenes.** Candidates to merge or cut without losing an exam skill:
  - c05-why and c05-picture: GOTO already says "applied again and again". Merge them into one
    why.
  - c06-try and c08-try: these open the FIRST/FOLLOW view and add little after c06-build3.
  - c10-picture and c13-picture: both analogies are thin and could be cut.
  - c11-name R3 and c13-why overlap. Each pair of `*-exam` R2 lines repeats the exam line.

  Merging C4 and C5 would also fix the "I4 before it is built" ordering. It is blocked by the
  verifier's pinned check ids and the 14-concept cap.
- **Building states from a blank page.** C3–C5 now teach this: closure rule, GOTO, compare whole
  sets. The walkthrough never asks for a full LR(1) collection from scratch. The papers print
  it, so this fits the exam evidence.
- **CLR/LALR trace (`ccdcd`).** It is mentioned as the lecture exercise but not worked. Leave
  it to Practice.

## Can a learner do the papers after this?
- **Re-Mid B (SLR):** yes. c09 does every row except row 6, which is the check, and c09-exam
  gives the full ACTION part, the counts and the one-line justification.
- **Mid-Sem A (CLR):** yes. c12 is a faded "your turn" for every row. It covers the ε item
  (r8 in rows 0 and 2), the mirrored rows 6/9 and the justification. The new digit-token
  warning removes the main misreading risk.
- **Still missing:**
  - a blank-page SLR table for an unseen grammar, including computing FOLLOW yourself;
  - one CLR/LALR trace;
  - the Yacc output-prediction style of Q2.

  These belong in Practice.

## Verify output
```
walk.json: 14 concepts, 110 scenes, 28 glossary terms
scenes by kind: why 13, picture 6, build 32, name 15, watchout 13, check 13, exam 14, try 2, recap 2
checks + try-its: 15/110 = 13.6%
(b) facts recomputed: 5494
OK: all checks pass
web: npm run check → check: ok
```
