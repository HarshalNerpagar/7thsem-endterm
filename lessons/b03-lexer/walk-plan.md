# Block 03 walkthrough v2: plan

Written before any JSON, following `research/walkthrough-v2/block-brief.md` Phase A.
The binding rules are in `research/walkthrough-v2/spec.md`. Every printed output
below was produced by compiling the program in `lex/` with **flex 2.6.4 and Apple
clang**. The Yacc half of Mid-Sem A used `/Library/Developer/CommandLineTools/usr/bin/bison -dy`.
`verify_walk.mjs` rebuilds and reruns each program. It also recomputes every match row
with an independent JS simulator of longest-match and first-rule semantics.

## 1. What the exam asks

- **Re-Mid Set B Q2, 5 marks** (`sources/assessments/CD MidSem 2026 Written Set B_2023.pdf`, pp. 3–5).
  The paper prints an incomplete Lex program that counts characters, words and lines and keeps the
  longest non-whitespace run. Its rules are `\n`, `[^ \t\n]+` and `.`.
  - ITEM 1 is the second counter in the `\n` action.
  - ITEM 2 is the two counters in the word action.
  - ITEM 3 is the `if` condition plus the first two `strncpy` arguments.
  - ITEM 4 is the two `printf` arguments.
  - ITEM 5: "If a user sends `Hi All !!!!!`, what is the output of the last printf?"
    The verified answer is `Longest word is: !!!!! (Length: 5)`.
  - The program merges the lab files `countLWC.l` and `LongestW.l` (`research/teacher-style.md` §3).
- **Mid-Sem Set A Q2, 5 marks** (`CD MidSem 2026 Written Set A.docx.pdf`, pp. 3–5). It gives
  the `Expr.l` and `Expr.y` calculator with five TEST ITEMS:
  1. the `num` definition, `num [0-9]+(\.[0-9]+)?`;
  2. `yylval`;
  3. the right-hand sides of `pow`, which are `factor '^' pow` and `factor`;
  4. `yyparse();`;
  5. `gcc lex.yy.c y.tab.c -o result -lm`.

  This extends lab `expr1.l/.y`. Running the verified build prints `2^3^2` → `Result = 512`.
  With the left-recursive rule it prints 64.
- Contest 1 and Contest 2 have no Lex question. The theory topics have no past question:
  longest match, priority, errors, lookahead, comments, buffers, manual vs Flex and testing.
  Expect them as 2–5 mark "explain with an example" or token-stream questions
  (`subjects/compiler-design/notes/03-lexer.md`, "How it is asked").
- **Expected working:** read each pattern in words, then fill each blank with one line of C.
  For an output question, keep a trace table with one row per match, then copy the printf
  format exactly.

## 2. The beginner's starting point

- **Knows, from block 01:** compiler phases, the lexical analyzer and parser, token, lexeme,
  pattern, keyword, identifier, whitespace, and longest match as a one-line tie-break. Also
  regular expressions with `|`, `*`, `+`, `?`, character classes `[0-9]`, regular
  definitions `name → regex`, and the escaped dot.
- **Knows, from block 02:** a DFA with states, arrows and accepting states.
- **Does not know:** how a scanner actually decides where a token ends, what "back up"
  means, what Lex is, the three-part file, the yy names, how to build, or how to trace
  a program on input.
- **Likely weak spots:**
  - negated classes `[^ …]` and `.`, which mean "anything except";
  - the invisible characters (space, tab, newline);
  - C syntax such as `printf`, `%s`, `%d` and `strncpy`;
  - the difference between text (`yytext`) and value (`yylval`).
- The verifier lints only this block's new terms for "no term before its Name-it scene".
  Block-01 terms are listed as KNOWN and must exist in block 01's glossary. They stay in
  this glossary for hover.

## 3. Concepts, in teaching order

| # | Concept | Prerequisite |
|---|---|---|
| 1 | The lexer's job: characters in, token records out, one at a time | block 01 |
| 2 | Longest match, traced character by character (`>=z`) | 1, block 02 DFA |
| 3 | A tie: the rule written first wins (`if`, `iffy`) | 2 |
| 4 | Peeking ahead and buffering (`42x`, `<<=`, double buffer, token buffer) | 2 |
| 5 | What the scanner throws away, and what it reports (comments, line numbers, errors) | 1, 4 |
| 6 | Lex: a scanner generator, and its three-part file | 1–3 |
| 7 | How a Lex program picks a rule on input, and the default ECHO | 2, 3, 6 |
| 8 | Inside an action: yytext, yyleng, return and yylval | 6, 7 |
| 9 | Build and run: flex, cc, yywrap, Lex with Yacc, Lex vs Flex | 6, 8 |
| 10 | Trace a program's printed output row by row (`countLWC.l`) | 7, 8 |
| 11 | Mid-Sem Set A Q2: the calculator blanks | 8, 9 |
| 12 | A whole toy-language lexer: catch-alls, manual vs Flex, testing | 5, 7 |
| 13 | Re-Mid Set B Q2, end to end (worked, then a blank, then your turn) | 10 |
| 14 | Recap and exam card | all |

## 4. Each concept

### 1. The lexer's job
- **Core idea:** the parser never sees characters. Each time it asks, the lexer hands it the
  next token as a small record.
- **Analogies considered:** reading a WhatsApp message aloud; a shopkeeper handing items one
  at a time; a typist splitting words. **Picked:** a waiter who brings one dish each time
  you ask. On demand, one at a time, and the parser never goes into the kitchen.
- **Example:** her `a = a << 2;` (L05 p. 22). The characters slide into chips, and each chip
  becomes a `<type, "lexeme", line>` record. The stream ends with `<EOF, "", line 1>`.
  A request arrow ("next?") runs from the parser box to the lexer box. The reply arrow
  carries one record.
- **Traps:** spaces become tokens; `<<` is two tokens; the lexer scans the whole file first.
- **Check:** how many records for `x = y;`, counting EOF (5).

### 2. Longest match
- **Core idea:** keep reading while some token could still grow. When stuck, go back to the
  last point where you had a complete token.
- **Analogies:** "carpet", not "car"; filling a form; a bus stop. **Picked:** carpet.
- **Animation:** an automaton stage (start → GT on `>`, GT → GE on `=`; both accepting)
  with the tape `>=z`. The trace reads `>` into GT ("complete, but keep going") and `=` into
  GE. Then an elements stage replays the bookmark idea: each time the scanner reaches a
  complete token, a bookmark updates. Peeking `z` finds no arrow, the scanner goes back to
  bookmark 2, `>=` flies out as GE, and `z` stays.
- **Traps:** stopping at the first complete token (GT).
- **Check:** `<=5` with rules `<`, `<=`, `[0-9]+` gives `LE NUM` (flex-verified).

### 3. Ties: first rule wins
- **Core idea:** if two rules match the same, longest length, the one written first wins.
  Length is always compared first.
- **Analogy:** a race photo finish decided by lane order. Folded into Why; no separate scene.
- **Animation:** her L05 p. 6 table filled cell by cell (`if`, `iffy`, `for`, `format`),
  showing length per rule and the winner. Then the shadowed rule: with `[a-z]+` above
  `"if"`, flex prints "rule cannot be matched", and `if==iffy` becomes `ID EQ ID`
  (flex-verified).
- **Try it:** the tokenizer on `if iffy <= 10`.
- **Check:** `if==iffy` with `"if"` moved to the top gives `IF EQ ID` (flex-verified).

### 4. Peeking ahead and buffering
- **Core idea:** to know a token ended, the scanner must look at one character beyond it
  without using it up.
- **Analogy:** glancing at the next word before reading aloud.
- **Animation:**
  - `42x` (L05 p. 11): read `4` and `2`, peek `x`, emit `NUM 42`, leave `x`;
  - the `<<=` chain of two single peeks (L05 p. 12);
  - the double buffer with the `lexemeBegin` and `forward` pointers and the `eof` sentinel
    (L05 p. 14);
  - the token buffer `buf[i]` with `'\0'` and `ungetc` (L05 p. 20).
- **Watch out:** "multi-symbol means peeking at two characters at once" is false. FORTRAN
  `DO 5 I = 1,25` needs unbounded lookahead.
- **Check:** how many peeks `<<=` needs after the first `<` (2).

### 5. What the scanner throws away and reports
- **Core idea:** spaces and comments separate tokens but never become tokens. Every newline
  still counts. When no rule matches, the scanner reports the error and keeps going.
- **Analogy:** a teacher circles every spelling mistake and keeps reading.
- **Animation:**
  - her L05 snippet: the comment lines dim while a line counter steps 1 → 2 → 3 → 4, and
    `if` is reported on line 4 (flex-verified with `stream.l`);
  - then her error table and `int x = 3@14;`, where `@` turns rose, is deleted, and
    scanning resumes.
- **Watch out:** the greedy lab comment rule `"/*"(.|\n)*"*/"` swallows `x` in
  `/* a */ x /* b */` (flex-verified with `TokenTypes.l`).
- **Check:** the line of `if` after a two-line block comment.

### 6. Lex and its three parts
- **Core idea:** instead of hand-writing the scanner, you write rules (a pattern and the C
  code to run), and a tool writes the scanner for you.
- **Analogy:** a restaurant order sheet: setup, "if the customer says X, do Y" rules, and the
  manager's notes. **Picked.**
- **Animation:** `wc.l` (new example) built line by line in three coloured bands with `%%`
  dividers. Definitions (`%{ … %}`, `letter [a-z]`), then the rules, then the user code.
- **Watch out:** action code in the definitions section, or a missing `%%`.
- **Check:** which section `letter [a-z]` goes in.

### 7. How a Lex program picks a rule
- **Core idea:** at the current position, every rule tries to match. The longest match wins,
  and a tie goes to the earlier rule. Run the action, move past the match, repeat.
  Unmatched characters are printed as they are.
- **Animation:** the matcher stage.
  - The input tape is on top; the rule list is on the left, with a match-length label beside
    each rule; the printed output builds up at the bottom.
  - Each step marks the start character, traces each candidate rule's characters, sets
    the lengths, rings the winning rule, sets the output line and dims the used characters.
  - Inputs: `try_lex.l` (L9_Lex p. 6) on `rainbow` and on `potato chips` (flex-verified),
    then `countID.l` on `int a1 = b2 + 3;` to show the default ECHO.
- **Traps:** unmatched text disappears; rule order beats length.
- **Check:** the output of `try_lex.l` on `rain`.

### 8. Inside an action
- **Core idea:**
  - `yytext` is the matched text and `yyleng` its length, both fresh on every match;
  - `ECHO` prints `yytext`;
  - `return` hands a token code to whoever called;
  - `yylval` carries the value.
- **Animation:** the tape `Hi All !!!!!` with the yytext and yyleng chips updating per word
  (a preview of Re-Mid B). Then `calc_tokens.l` on `12+7` gives `NUM(12) '+' NUM(7) end`.
- **Watch out:** `yytext = atof(yytext)`.
- **Check:** `yyleng` after matching `All` (3).

### 9. Build and run
- **Core idea:** flex turns the `.l` file into C (`lex.yy.c`), and cc turns that into a
  program. With Yacc, run `yacc -d` first so that `y.tab.h` exists.
- **Analogy:** an assembly line.
- **Animation:**
  - the three-row pipeline from L9_Lex p. 2;
  - the yywrap choices (L9_Lex p. 8);
  - the four-step Lex + Yacc build, with the gcc command assembled one piece at a time
    (`-o result`, `-lm`).
- **Check:** which command creates `y.tab.h`.

### 10. Trace the printed output
- **Core idea:** one row per match, in order. Update the variables, then print at the end.
- **Animation:** lab `countLWC.l` on `a = b;⏎x++⏎`, eight rows over two scenes. Live counters
  update; the printf line fills to `11 4 2`, tab-separated (flex-verified).
- **Check:** totals for `hi there⏎`, which are 9, 2 and 1 (flex-checked in the verifier).

### 11. Mid-Sem Set A Q2
- **Worked example.** Item 1, `num`, comes with the regex try-it. Item 2 is yylval. Item 3
  is right recursion: `2^3^2` gives 512, against 64 for the left-recursive rule
  (bison-verified). Items 4 and 5 follow.
- **Try it:** the regex widget on `[0-9]+(\.[0-9]+)?`.
- **Check:** item 4, the start call.

### 12. A whole toy-language lexer
- ExprLang (`lab lexer.l`, L07 p. 7) on `x1 = 42 + y;` / `ab = a12 // note` / `9x @`. It
  prints twelve lines and finds four errors (flex-verified). `9x` is one ERROR by longest
  match.
- Manual vs Flex (L07 p. 9), and the four test kinds plus golden-file and differential
  testing (L07 pp. 11–13).
- **Try it:** the regex widget on `[a-z][0-9]+`.
- **Check:** the token for `ab` (ERROR).

### 13. Re-Mid Set B Q2, end to end
- **Worked:** read the three rules in words.
- **With a blank:** items 1–2, then items 3–4. Each reveal says "write it first", then fills
  the blank in place.
- **Your turn with support:** ITEM 5, six rows over two scenes. Each reveal asks the learner
  to predict the row before showing it.
- **Watch out:** `All (Length: 3)`, from forgetting that `!` is not whitespace. Also
  `to be or` keeps `to`, because `>` is strict (flex-verified).
- **Check:** the typed final line.

### 14. Recap and exam card
- Three recap screens and the exam card.

## 5. Where a try-it widget earns its place

- **c03, the tokenizer** on `if iffy <= 10`. The learner can see longest match and keyword
  priority on their own lines.
- **c11, the regex widget** for item 1. Strings `7`, `12.5`, `.5`, `5.` and `3.14.5` light up.
- **c12, the regex widget** for ExprLang's identifier, where `y` and `ab` fail.
- The widget has no `[^…]` support, so there is no widget for the Re-Mid class. The matcher
  stage plays that role.

## 6. How the block ends

- **Fully worked:** c10 (countLWC trace) and c11 (Set A, every blank explained).
- **With a blank:** c13 items 1–4, where the learner writes each blank before it fills in.
- **With support:** c13 ITEM 5, where the learner predicts each row before it appears, and
  the final line is a typed check.
- c14 gives the exam card. Practice then gives a fresh 5-mark paper.

## Phase D: cold self-review (fixes)

I re-read `walk.json` alone, scene by scene, with each stage's visible text next to its
reveals, as a beginner who had seen nothing else. Fixed in `build_walk.mjs`:

- **Symbols with no reading.**
  - The `␣` space marker appeared on the first tape with no explanation. c01-build now says
    "spaces, shown as ␣".
  - The `⏎` in the c10-why question label had no reading. The label now says "(⏎ = newline)".
- **Wording that changed between the picture and the text.** c03-build's table said
  "keyword rule" while the text said "special-word rule". Both now say "keyword", which
  block 01 already taught.
- **A picture that did not match the text.**
  - c04-build3 claimed `total` finishes in block 2 without saying it began in block 1. Since
    the split word is the point of the stage, the text now says it.
  - c14-exam pointed to traps "on the left" that sit in the middle of the stage. It now says
    "on the stage".
- **A check the walk had not fully prepared.** c07-check asks for `rain!! That is my favorite.`,
  but the grey action notes only showed "…That is my favorite.". The notes now give the whole
  reply with `word` standing for the matched text, and c07-why explains the convention.
- **An unclear pronoun.** c06-name1 now says "Lex's partner, Yacc" instead of "Its partner".
- **A file name hidden behind a vague label.** c09-build said "a C file" while its command
  label read `cc lex.yy.c`. The boxes and the text now name `lex.yy.c`.

Earlier, while the lint was failing:
- Terms appeared on a Name-it stage before they were bolded: `peek`, `ECHO`, `yytext`,
  `yylval`, `yywrap`, golden-file and differential. Those stage lines now appear in the
  same reveal that names the term.
- In c06-build2, `yylex()` was in `main` before it was named. That part now shows
  `int main(void) { … }`, and c06-name1 shows the full `main` as it names **yylex**.
- `lex.yy.c` and `y.tab.h` are treated as file names explained where they appear, not as
  glossary terms. A build command cannot hide its own file names.

Left as is, with reasons:
- Item 3 of Set A is Yacc grammar, which belongs to block 06. It is taught here only to
  the depth the blank needs: one level per operator, `$1`/`$3`, and right recursion with
  the bison-verified 512 against 64. That way the whole Set A question is covered.
- The regex widget has no `[^…]`, so the Re-Mid class has no try-it. The matcher and
  trace stages play that role.
- Five long-sentence warnings remain. All are exam lines or answer lists, where one
  sentence per answer is the point.

## Verification summary

`node lessons/b03-lexer/verify_walk.mjs` compiles every program in `lex/` with flex + cc
(bison -dy for Expr.y) and checks the walk against it:
- the printed outputs;
- the rule `flex -d` chose for every match, against the matcher rows and trace tables;
- the stage code, against the source files;
- the widget claims, against `web/lib/walk/regex.ts` and `lexer.ts`.

A mutation test confirmed the checks bite. A wrong match length, a wrong trace cell, a
wrong check answer and a wrong printed total were each reported.
