# Block 03 blueprint: Lexical analysis and Lex/Flex

Built from scratch for topic id `b03`. Nothing in `lessons/02-lexer` was reused or
consulted. The method follows `docs/curriculum-design.md`. The board and caption
rules come from `research/ux-council/unified-spec.md` §5 and §8. Examples marked
"(new example)" in `lesson.js` are not the instructor's. All other code is copied
from her papers, slides or lab files.

## The six questions

1. **What will the exam ask?**
   - Both written Mid-Sem forms ask Q2 for 5 marks. Each Q2 gives a lab Lex or
     Lex + Yacc file with five blanks.
     - **Re-Mid Set B Q2** (`sources/assessments/CD MidSem 2026 Written Set B_2023.pdf`,
       pp. 3–5) gives the char/word/line counter with the longest word. ITEMS 1–4 are
       code blanks. ITEM 5 asks for the last printed line for `Hi All !!!!!`.
     - **Mid-Sem Set A Q2** (`CD MidSem 2026 Written Set A.docx.pdf`, pp. 3–5) gives
       the Expr.l + Expr.y calculator. The blanks are the `num` regex, `yylval`, the
       `pow` rules, `yyparse();` and the gcc build command.
   - Contest 1 and Contest 2 have no Lex question. The theory topics (longest match,
     priority, errors, lookahead, comments, buffers, manual vs Flex, testing) have
     no past question. Expect them as 2–5 mark "explain with an example" or
     "token stream" questions, or as Contest-2-style MCQs. End-semester weights are
     unknown.
   - **Hook question: Re-Mid Set B Q2, exactly as printed.** Film chapter 1 and step 1
     show it. Steps 50–54 and film chapter 11 solve it.
2. **What must the learner be able to do?** See the objectives table: one row per
   syllabus topic, each with a recognise, produce and explain objective.
3. **In what order do the ideas build?**
   - Recap from Block 01 in under a minute: lexeme, token, pattern, and the regex
     pieces Lex uses (`+`, `[^…]`, `.`, `\n`).
   - Order: the lexer feeds the parser → longest match and priority → lookahead,
     buffering and skipping → buffer, classification and errors → the Lex file →
     the yy names → build → Set A Q2 → ExprLang, trade-offs and testing →
     Re-Mid B Q2 → recap.
   - Every chapter uses only ideas from the chapters before it. The hand-written
     scanner topics come first so that Lex is seen as an automation of them.
   - **Anchor:** the Re-Mid B counter (`countLWC.l` + `LongestW.l`) on `Hi All !!!!!`.
     It opens the lesson. Its patterns are the recap's regex pieces, its `yyleng`
     drives step 31, and it is solved at the end.
   - **Side examples** cover what the anchor cannot show:
     - `>=z` and `iffy` / `if` (Lecture 05) for longest match and priority;
     - `<<=` and the Lecture 05 snippet for lookahead and line counting;
     - `int x = 3@14;` for error recovery;
     - `try_lex.l` (L9_Lex) and `countID.l` for rule tracing and the default ECHO;
     - Expr.l/Expr.y (Set A) for yylval, yyparse and building;
     - ExprLang (Lecture 07, lab `lexer.l`) for the toy language.
4. **Where do students go wrong?** See the misconception table. Every misconception
   appears as a predict, as a wrong option with feedback, or both.
5. **What picture explains each idea?** See the analogies and visuals table.
6. **How do we know it worked?**
   - 18 checks (MCQ, select-all and typed), at least one per syllabus topic.
   - 20 walkthrough predicts, 10 of them typed. The typed predicts ask for a printed
     line, a regex, a blank or a token type.
   - The film has 14 pause-and-predict beats.
   - Paper: a fresh 5-mark Lex program in the Mid-Sem Q2 layout, with ITEMS 1–5 and
     a marked model answer.

## Objectives (R = recognise, P = produce, E = explain)

| # | Syllabus topic (syllabus lines 21–32) | R | P | E |
|---|---|---|---|---|
| T0 | Role of the lexer; lexer–parser interaction (task list) | Who calls `yylex()`; what reaches the parser | Write `<type, lexeme, line>` records | Why whitespace and comments make no token |
| T1 | Longest-match rule | Pick the token for `<=5`, `>=z` | Trace the bookmark table for `>=z` | "Keep consuming while a transition exists, back up to the last accepting state" |
| T2 | Priority ordering among token rules | Spot a shadowed rule | Tokens for `if==iffy` with a given rule order | Why priority only breaks ties; keywords above identifiers |
| T3 | Lexical error types and recovery | Name the error for `@`, `"hello`, `3.14.5` | Give the recovery for each | Why a scanner never stops at the first error |
| T4 | Single- and multi-symbol lookahead | One peek inspects one character | Peek chain for `<<=` and `**=` | Fixed chain vs unbounded (FORTRAN DO); double buffer and sentinel |
| T5 | Whitespace, line comment, block comment | Comments make no token | Line number after a block comment | Why newlines inside comments still count; the greedy `(.\|\n)*` trap |
| T6 | Token buffer, classification, token stream format | Why `ungetc` | Classify `ab`, `a12`; count tokens | Word-shaped tokens are classified after buffering, symbols during the peek chain |
| T7 | Lex/Flex file structure | Which section a line belongs to | Write `name pattern` definitions | Unmatched text is ECHOed; `\|` shares an action |
| T8 | Action code and token return values (yytext, yyleng, yylval, yywrap, yylex) | Meaning of each yy name | Fill `____ = atof(yytext)`, `nchar += ____` | Return code vs value; 0 = end; `yywrap` returns 1 to stop |
| T9 | Lex/Flex compilation workflow; Lex vs Flex | Which command makes `y.tab.h`; Lex vs Flex facts | Write `gcc lex.yy.c y.tab.c -o result -lm` | Why `-d`, `-lm`, `-ll/-lfl` |
| T10 | Manual scanner vs generated lexer | Pick the case for each | List two reasons each | Non-regular rules need hand code |
| T11 | Toy language lexer specification | ExprLang token for `z`, `9x` | Write the token table and rule order | Catch-alls last; longest match makes `9x` one ERROR |
| T12 | Lexer testing and validation | Cause of a never-firing rule | Name the four test kinds | Golden file vs differential |
| T13 | Tracing printed output (Mid-Sem Q2 skill) | Which rule matches `!!!!!` | The full printed line for a given input | One match per row, longest match then rule order |

## Coverage matrix (every cell filled)

| Topic | Film chapter (title, start) | Walkthrough steps | Predicts | Checks |
|---|---|---|---|---|
| T0 Role, lexer–parser interaction | 2 "The lexer feeds the parser" | 2, 4, 5, 6, 7 | 2, 5 | C8, C10 |
| T1 Longest match | 3 "Longest match, then rule order" | 8, 9, 10, 13 | 9, 11 | C1, C3 |
| T2 Priority ordering | 3 | 11, 12, 13 | 11 | C2, C3 |
| T3 Errors and recovery | 5 "Token buffer, classes and errors" | 22, 23, 24 | 23 | C6 |
| T4 Lookahead and buffering | 4 "Lookahead, buffers and comments" | 14, 15, 16, 19 | 15 | C4 |
| T5 Whitespace and comments | 4 | 17, 18, 19 | 17, 18 | C5 |
| T6 Buffer, classification, stream format | 2 and 5 | 6, 20, 21, 24 | 21 | C7, C8 |
| T7 Lex file structure | 6 "Inside a Lex file" | 25, 26, 27, 28, 29, 30 | 28 | C9, C11 |
| T8 Actions and yy names | 7 "yytext, yyleng, yylval, yywrap" | 31, 32, 33, 34, 35, 41 | 31, 33 | C10, C12 |
| T9 Build workflow; Lex vs Flex | 8 "Build it: flex, yacc, gcc" | 36, 37, 38, 39, 43 | 37 | C13, C14 |
| T10 Manual vs generated | 10 "ExprLang, hand-written vs Flex, testing" | 47, 49 | 47 | C15 |
| T11 Toy language lexer | 10 | 45, 46, 49 | 46 | C16 |
| T12 Testing and validation | 10 | 48, 49 (and 12 for the flex warning) | (wrong options in 47) | C17 |
| T13 Tracing printed output | 6, 9 and 11 | 28, 29, 42, 50–54 | 28, 42, 50, 51, 53 | C18, C11, paper ITEM 5 |
| Hook: Re-Mid B Q2 | 1 and 11 | 1, 3, 50–54 | 50, 51, 53 | C18, paper |
| Mid-Sem A Q2 | 9 "Mid-Sem Set A Q2: the calculator" | 40–44 | 40, 42 | C10, C13 |

Film chapters map to walkthrough steps as follows: 1→1, 2→4, 3→8, 4→14, 5→20, 6→25,
7→31, 8→36, 9→40, 10→45, 11→50, 12 (recap)→54. Every chapter ends with an exam card,
both in the film and as a walkthrough step: 3, 7, 13, 19, 24, 30, 35, 39, 44, 49, 54.

## Misconceptions → where they are fixed

| Misconception | Predict step | Check |
|---|---|---|
| Spaces are tokens / a token is a character | 2 | C8 |
| main() calls yylex() in a Yacc program | 5 (wrong option) | C13 feedback, step 43 |
| Emit at the first accepting state (GT) | 9 | C1, C3 |
| Rule order beats length (`iffy` → IF + fy) | 11 | C2, C3 |
| Keyword rule below `[a-z]+` still works | step 12 board, C2 | C2, C17 |
| Multi-symbol lookahead peeks two characters at once | 15 | C4 |
| Newlines inside comments do not count | 17 | C5 |
| `(.\|\n)*` stops at the first `*/` | 18 | (step 18 only) |
| `ab` is an identifier in the course language | 21 | C16 |
| The scanner stops at the first error | 23 | C6 |
| Unmatched text disappears (no ECHO) | step 29 board | C11 |
| Action code goes in the definitions section | step 26 board | C9 |
| `yytext = atof(…)` | 41 board, step 35 | C10 |
| `yyleng` keeps its old value | 31 (typed wrong reason) | C18 |
| `return yytext[0]` needs a %token | 33 | (step 33 only) |
| Compiling the .l/.y files directly; missing `-lm`, `-d` | 37 (typed wrong reasons) | C13 |
| Lex and Flex use different file formats | 38 board | C14 |
| Unescaped `.` in the `num` regex | 40 (typed wrong reason) | paper ITEM 1 |
| Left recursion for `^` (64 instead of 512) | 42 | (step 42 only) |
| `9x` is INT_LITERAL + something | 46 | C16 |
| Hand-written scanners are always better or always worse | 47 | C15 |
| `[^ \t\n]+` excludes punctuation ("All, length 3") | 50, 53 | C18 |
| `nchar++` in the word rule; `nword++` for a newline | 51 | step 54 card |
| strncpy arguments reversed | 52 board | step 54 card |

## Analogies and visuals

| Big idea | Analogy (in a `more` field or the film) | Visual: what moves, what is highlighted, what stays |
|---|---|---|
| Lexer role | Reading a message aloud: split into words before making sense of them | Pipeline boxes; the token line appears after the LEXER box; the yylex() request and reply arrows |
| Longest match | Reading "carpet", not stopping at "car" | GT → GE machine: the tape cell and the arrow turn gold, then the state fills teal; the bookmark text updates; z turns rose |
| Priority | A tie-break rule in a race | Two match spans under one cursor; the longer one wins; on a tie, the earlier rule's row is outlined |
| Lookahead | Glancing at the next word without reading it aloud | `42x`: the 4 and 2 cells turn gold, x turns rose; the `<<=` chain |
| Errors | A teacher circles every spelling mistake and keeps reading | Error table; `@` turns rose in `int x = 3@14;` |
| Lex file | Restaurant order sheet: setup, if-then rules, manager's notes | Three labelled parts with `%%`; definition and rule rows outlined |
| yy names | — | `Hi All !!!!!` tape with yytext and yyleng beside the highlighted match |
| Build | Assembly line | lex.l → lex.yy.c → a.out → tokens; the gcc blank filled in place |
| Hook trace | — | Re-Mid code with blanks filled in place, then a trace table row by row |

## Verification (how every computed answer was checked)

Everything ran with **flex 2.6.4 and Apple clang** in the session scratchpad. The
`/usr/bin/yacc` shim needs Xcode, so the Yacc half used
`/Library/Developer/CommandLineTools/usr/bin/bison -dy`, which is equivalent to `yacc -d`.

| Program | Input | Verified output |
|---|---|---|
| Re-Mid B completed (ITEMS 1–4 filled) | `Hi All !!!!!` + Enter | `Chars Words Lines` / `13 3 1` / `Longest word is: !!!!! (Length: 5)` |
| same | `a = b;\nx++\n` | `11 4 2`, longest `x++ (Length: 3)` |
| same | `to be or\n` (C18) | `Longest word is: to (Length: 2)`; the strict `>` keeps the first word |
| `try_lex.l` (L9_Lex p. 6) | rain · love story · potato chip · rainbow · potato chips | as on the slide; `rainbow..., what is that?`; `potato chip...!!…` then `s..., what is that?` |
| Set A Expr.l + Expr.y completed | `2^3^2`, `2.5*2+1`, `(1+2)*3`, `1.5^2`, `12.5` | `Result = 512`, `6`, `9`, `2.25`, `12.5` |
| Set A with left-recursive `pow : pow '^' factor` | `2^3^2` | `Result = 64` |
| Priority demo (new example) | `if iffy>=12` / `x==y @` / `if=ifx` | `IF ID(iffy) GE NUM(12)` / `ID(x) EQ ID(y) ERROR(@)` / `IF ASSIGN ID(ifx)` |
| Same, with `[a-z]+` above `"if"` | `if iffy>=12` | flex: `warning, rule cannot be matched`; prints `ID(if) ID(iffy) GE NUM(12)` |
| Rules `=`, `==`, `[a-z]+`, `if` (C2) | `if==iffy` | `ID EQ ID` plus the flex shadow warning |
| Rules `<`, `<=`, `[0-9]+` (C1) | `<=5` | `LE NUM` |
| Lab `lexer.l` (ExprLang; one broken line in main() joined) | `x1 = 42 + y;` / `ab = a12 // note` / `9x @` | 12 lines ending `ERROR '9x'`, `ERROR '@'`, `EOF line 4`; 4 errors |
| same | `b7 = z;` (C16) | `IDENTIFIER b7`, `OP =`, `ERROR z`, `PUNCT ;` |
| Lab `countID.l` | `int a1 = b2 + 3;` | `  =  + 3;` / `number of identifiers = 3` (ECHO, int counted) |
| same | `x = 7;` (C11) | ` = 7;` / `number of identifiers = 1` |
| Lab `TokenTypes.l` | `/* a */ x /* b */` | one `<comment>` covering all of it (greedy) |
| Token-stream lexer (new, with yylineno) | the Lecture 05 snippet; `a <<= b1; // shift`; `x1 = y2 >= 10; // done`; the C5 source | 16 tokens with `if` on line 4 and EOF on line 5; `SHL_ASSIGN`; 6 tokens; `y` on line 2 |
| Paper program (new example) | `if iffy x1>10 while y=2+30;` | `<>><=><+><;>` / `keywords=2 ids=3 nums=3 sum=42`; with the keyword rule moved below `{id}`: `keywords=0 ids=5` and a flex warning |

The conceptual traces come from the instructor's slides: `>=z`, `<<=`, the error
types, the buffer and the classification (Lecture 05 pp. 5, 8–9, 11–14, 20–22).

## Decisions and open points

- The film and the walkthrough end on Re-Mid B Q2, the hook. Set A Q2 is a chapter
  of its own because it shares half its blanks (yylval, build) with the T8 and T9
  objectives.
- Lex vs Flex: the slides only write "flex / lex" and "-ll / -lfl" side by side.
  The facts on step 38 are general tool knowledge, not instructor claims. They are:
  Flex is the free re-implementation; it uses the same input and output; its
  library is `-lfl`; and `%option` is a Flex feature.
- The instructor's lab `lexer.l` has a line break inside `if` in `main()`, so it
  does not compile as shipped. The step 45 `more` field says to join that line
  first.
- Pacing of the film awaits learner feedback.
