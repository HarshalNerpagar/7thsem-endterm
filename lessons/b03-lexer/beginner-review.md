# Block 03 walkthrough: cold beginner and correctness review

Date: 2026-12-07. The reviewer first read spec §2–§4 and `walk.json`, as a
student who knows blocks 01–02 (tokens, lexemes, regex, DFA/NFA) but has
never seen Lex, Flex or Yacc and knows only basic C. Each stage was played
reveal by reveal from a text dump of every element and move. Then the reviewer
read the b01, b04 and 05-bottom-up reviews and compared c11 and c13 with the
two printed papers (`sources/assessments/CD MidSem 2026 Written Set A.docx.pdf`
Q2 and `CD MidSem 2026 Written Set B_2023.pdf` Q2). Fixes were made in
`build_walk.mjs` only. `walk.json` was regenerated, `verify_walk.mjs` passes,
and `web: npm run check` passes.

## Verdict

The block is strong and closely tied to the exam. Both mid-sem Q2s are
reproduced item for item:

- Set A: `num`, `yylval`, `pow : factor '^' pow | factor`, `yyparse();` and the
  gcc line.
- Set B: ITEMs 1–4, plus the ITEM 5 trace to `!!!!! (Length: 5)`.

In both cases the walkthrough's text matches the paper's code. A learner who
finishes c10–c13 can fill the blanks and predict the printed line alone.

The main defects:

- one factual error that contradicted the Set A paper (build order);
- several pieces of Lex, C and Yacc syntax used before they were explained;
- one check hint that gave the answer away.

## Independent re-derivations (by hand, then compared with the file and real flex)

- **`try_lex.l` on `potato chips⏎`**:
  - Position 0: `"potato chip"` matches 11 characters, `potato` 6,
    `[A-Za-z]+` 6 and `.|\n` 1. The 11-character match wins.
  - `s`: `[A-Za-z]+` and `.|\n` both match 1, a tie, so the earlier rule wins.
  - The newline is echoed.
  - Hand result: `potato chip...!! now and then, I have a potato chip.⏎s..., what is that?⏎⏎`.
  - A real `flex` + `cc` run (`od -c`) gives the same output byte for byte, and
    it matches c07-build2.
- **Re-Mid B on `Hi All !!!!!⏎`**:
  - Rows: Hi (2,1,0,2,Hi), ␣ (3), All (6,2,0,3,All), ␣ (7),
    !!!!! (12,3,0,5,!!!!!), ⏎ (13,3,1).
  - Real run: `13	3	1` / `Longest word is: !!!!! (Length: 5)`. This matches c13.
- **`to be or⏎`** (c13-watch tie): real run prints `Longest word is: to (Length: 2)`. ✓
- **`countID.l` on `int a1 = b2 + 3;`**: echoes `␣␣=␣␣+␣3;`, count 3. ✓ (See fix 4
  for the missing newline.)
- **`countLWC.l` on `a = b;⏎x++⏎`**: the eight rows sum to 11 characters, and the
  output is 11⇥4⇥2. ✓

## Problems found and fixed

1. **Wrong build order (could cost a mark and confused the paper).**
   - c09 said the build must run `yacc -d` first, because "`Expr.l` includes
     `y.tab.h`, so the header must already exist". The check feedback said the
     same thing.
   - Flex never reads the `#include`. Only `gcc` needs `y.tab.h`.
   - The Set A paper itself lists `1. flex Expr.l  2. yacc -d Expr.y`. A learner
     taught "yacc first" would think the paper is wrong, or would "correct" it.
   - Fixed in c09-build2, c09-name (text and Hinglish), the c09-check wrong-option
     feedback, the c09-exam line and the concept exam line. They now say: either
     order, her paper runs flex first, and only gcc reads the header.
   - The exam tip "add `-ll -ly`" (`-ly` was never explained) became "no
     `yywrap` and no `%option noyywrap`? Add `-ll`".
2. **Yacc grammar explained "as in block 04".** Block 04 comes after this block.
   c11-build3 now explains `term : term '*' pow | pow` in plain words.
3. **`$$` used without explanation, and the action missing from the stage.**
   c11-build3 now draws `{ $$ = pow($1, $3); }` and says `$$` is the result.
4. **`countID.l` output not exact.** The input had no Enter, but the stage showed
   the count on its own line. Without the newline, the real program prints
   `…3;number of identifiers = 3`. The input is now `…3;⏎`, the newline is
   echoed, and the count appears on the next line, matching verify's flex run.
   The scene also explains `count++;` without braces (a one-line action).
5. **c07 `|` explained one way, drawn another.** The stage shows `rain | rose`,
   but the text said "`|` in place of an action". The text now says that in her
   file `rain` is followed by `|` where the action would be.
6. **Quoted text and `.` used before they were defined.**
   - The c02-check hint now explains that text in double quotes means exactly
     those characters, and recalls `[0-9]+`.
   - A new c07-why reveal says quotes make `"potato chip"` include its space,
     and `.|\n` means any one character. Before this, `.` was first defined in
     c10, three concepts after the learner needed it.
7. **printf format used before it was explained.** c10-why showed
   `printf("%d\t%d\t%d\n", …)` with no explanation of `%d`, `\t` or `\n`. The
   term "format string" is only named in c13. c10-why now says what each piece
   prints.
8. **`atof` never introduced** (only `atoi` was). c08-watch now explains it.
9. **c01-check hint gave the answer away.** It said "spaces make no card, and the
   stream ends with one extra card", which disposes of both distractors. The
   hint is now neutral.
10. **Trace method did not transfer to programs that print in actions.** The c10
    trace table has only counter columns. c10-name now adds the rule for a new
    program: if actions print, add a *printed* column, and include echoed
    characters there. This joins c07's echo method to c10's table.
11. **Pacing.** c06-picture (the order-sheet analogy) was cut. It added a
    second restaurant metaphor and a screen without new content. Its Hinglish
    cue moved to c06-name2. The block now has 107 scenes.

## Left as is (flagged for the author)

- **Pacing candidates.** For a pass-first learner the block is long. These
  could be merged or cut without losing exam marks:
  - c01-build2 overlaps c01-build and c01-name (pull model).
  - c09-watch (Lex and Flex are one format) could be one reveal in c09-name.
  - c04-build3 and c04-build4 (double buffer, token buffer) go deeper than any
    paper question so far. Keep at most one.
  - c12-build4, c12-build5 and c12-name (hand vs Flex, testing) are syllabus
    lines 33 and 35 with no past-paper question. They could become a single
    theory screen.
  - The recaps could be two screens instead of three.
- **Set A ITEM 1 alternatives.** Answers such as `num [0-9]+("."[0-9]+)?` are
  also correct. The walkthrough shows only the backslash form. Practice
  marking should accept both.
- **`[ \t] ;` (empty action) from Set A** is shown only as "nothing (skip)" in
  c07. It is not taught as syntax. It is unlikely to be a blank.
- **The c13 "Your turn" reveals** put the prompt and the answer on consecutive
  Continues. That is acceptable for the walkthrough, because the blank-page
  attempt belongs in Practice.
- **Five long-sentence lint warnings** remain, all in exam-line scenes, where
  they are the exam sentence itself.

## Verify output (after fixes)

```
walk.json: 14 concepts, 107 scenes, 51 glossary terms (38 new)
scenes by kind: why 13, picture 2, build 36, name 14, check 13, exam 14, watchout 9, try 3, recap 3
checks + try-its: 16/107 = 15.0%
words per explanation scene: min 43, max 90, mean 68
(a) schema + layout: 107 scenes simulated reveal by reveal
(b) facts recomputed: 418 (35 real flex/cc/bison program runs)
(c) text lint: 107 scenes, 38 terms checked for use before naming
WARN  ×5 long sentence (exam-line scenes)
OK: all checks pass
```

`cd web && npm run check`: `check: ok` (b03: 14 concepts, 107 scenes, 13 checks).
