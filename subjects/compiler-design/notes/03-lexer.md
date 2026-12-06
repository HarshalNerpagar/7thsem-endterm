# 03 · Lexical analysis and Lex/Flex

> Sources: Lecture 05 "Inside the Scanner" (pp. 4–24), Lecture 06 `L9_Lex.pdf` (pp. 2–8), Lecture 07 `L10_Lex_Part2.pdf` (pp. 4–13), Lecture 15 `Lec22_Lex_and_Yacc.pptx.pdf` (pp. 5–9, 16–17), lab files `labs/lecture-06/lexer.l` and `labs/lecture-15/*.l`, Mid-Sem Set A Q2, Re-Mid Set B Q2.
> Exam weight evidence: Mid-Sem Set A Q2 (5 marks) = fill-in-the-blanks in a Lex + Yacc calculator (number regex, `yylval`, a grammar rule, `yyparse()`, gcc build command). Re-Mid Set B Q2 (5 marks) = fill-in-the-blanks in a Lex word/line/char counter plus the **exact printed output** for a given input. Both are lifted almost line-for-line from the Lecture 15 lab files (`countLWC.l`, `LongestW.l`, `expr1.l/.y`). Theory topics (longest match, errors, lookahead, comments) have no past question yet; expect short definitions or a token-stream question.

## Big picture

The **lexer** (scanner) is the first phase of the compiler. It reads the source program one character at a time and groups characters into **tokens** — the "words" of the language, like `int`, `total`, `=`, `12`, `;`. It throws away things that are not tokens (spaces, newlines, comments) and reports characters that fit no pattern. The parser (next phase) only ever sees the clean token stream. You can write a scanner by hand in C, or write a short **Lex/Flex** file of `pattern { action }` rules and let Flex generate the C scanner for you.

> **Analogy:** The lexer is a person reading a WhatsApp message out loud. They don't think about grammar yet — they just split the letters into words, skip the extra spaces and emojis they can't pronounce, and say "unknown symbol" for gibberish. The listener (the parser) then makes sense of the words.

> **Yaad rakho:** Pehle sabse lamba match, phir tie ho to jo rule pehle likha hai woh jeetega.

## Concepts

### Longest-match rule

**Plain meaning.** When several token patterns could start at the current position, the scanner keeps reading as long as it can still be building *some* token. When it finally gets stuck, it goes back to the last point where it had a complete token and emits that one — the longest one.

**Tiny example.** `=` is a prefix of `==`; `int` is a prefix of `integer`; `1` is a prefix of `12` [Lecture 05 p. 4]. On input `12`, the scanner does not emit `1` and then `2`; it emits one number `12`. "42 is one token, never two separate 4 and 2" [Lecture 15 Lex&Yacc p. 8].

**Exam definition.** *Longest-match (maximal munch) rule: keep consuming characters as long as some transition exists; when the scanner gets stuck, back up to the last position where it was in an accepting state and emit that token* [Lecture 05 p. 4].

The instructor's trace of `>=z` [Lecture 05 p. 5]:

| Read so far | State | Accepting? | Next char | Decision |
|---|---|---|---|---|
| `>` | GT | yes (bookmark at pos 1) | `=` — a transition exists | keep going |
| `>=` | GE | yes (bookmark at pos 2) | `z` — no transition | stuck → back up to last bookmark |
| emit | — | — | — | emit **GE `>=`**, retract `z` for the next scan |

> **Analogy:** Reading a long word in a newspaper — you don't stop at "car" when the word is "carpet".

Exam tip: say *both* halves — "keep going while a transition exists" and "back up to the last accepting state".

### Priority ordering among token rules

**Plain meaning.** Sometimes two patterns match the *same* longest length. Then a fixed preference order decides. Conventionally, keywords beat identifiers. In Lex/Flex the rule written **first** in the file wins a tie.

**Example table** [Lecture 05 p. 6]:

| Input | Identifier match | Keyword match | Winner |
|---|---|---|---|
| `if` | yes (len 2) | yes (len 2) — tie | **IF** (priority) |
| `iffy` | yes (len 4) | no (`if` is only len 2) | **ID** (longest match alone) |
| `for` | yes (len 3) | yes (len 3) — tie | **FOR** (priority) |
| `format` | yes (len 6) | no | **ID** (longest match alone) |

**Exam definition.** *Longest match is applied first. Priority ordering only breaks a tie between equal-length matches; in Lex, "ties go to whichever rule is listed first in the lex file"* [Lecture 15 Lex&Yacc p. 8].

Practical note from the slide: most hand-written scanners don't put keywords in the DFA; they scan any letter-run as an identifier and then **look it up in a keyword table** [Lecture 05 p. 6].

> **Yaad rakho:** Priority sirf tie todti hai. Lamba match hamesha pehle.

### Lexical error types & recovery strategies

**Plain meaning.** A lexical error happens when, at some position, **no token pattern matches**. The scanner must not just crash; it reports the problem and keeps going.

**Five error types** [Lecture 05 p. 8]:

| Error type | Example | Why it fails |
|---|---|---|
| Illegal character | `@` in a C-like language | not in any token's alphabet |
| Unterminated string | `"hello` (no closing quote) | literal never closes before newline/EOF |
| Unterminated block comment | `/* note...` (no `*/`) | comment never closes before EOF |
| Malformed number | `3.14.5` or `2e` | doesn't match any complete numeric pattern |
| Invalid escape sequence | `'\q'` | `\q` is not a defined escape |

**Four recovery strategies** [Lecture 05 p. 9]:

1. **Never stop at the first error** — report it and keep scanning, so all errors appear in one compile.
2. **Delete** — skip the one bad character and resume from the next (standard for an illegal character).
3. **Insert** — pretend a missing terminator was there (treat an unterminated string as closed at end of line).
4. **Synchronize** — on a bigger structural error, skip forward to a safe point (e.g. end of file).

Instructor's example: `int x = 3@14;` → report illegal character `@` at line 1, delete it, resume: `int x = 3 14 ;` [Lecture 05 p. 9].

> **Analogy:** A teacher checking spellings circles every wrong word and keeps reading; she doesn't stop at the first mistake and throw the copy away.

### Single-symbol & multi-symbol lookahead

**Plain meaning.** *Lookahead* = peeking at the next character **without consuming it**, to decide what to do.

**Single-symbol lookahead** [Lecture 05 p. 11] — most tokens need just one peek:

- After `=`: peek `=` → `EQ`, else → `ASSIGN`.
- After digits: peek digit → continue, `.` → decimal, else → stop.
- After `/`: peek `/` → line comment, `*` → block comment, else → `DIVIDE`. (Three branches, still only **one** peek.)
- Scanning `42x`: read `4`, read `2`; peek `x` → not a digit, stop; emit `NUM "42"`, retract `x`.

This is the `peek()` pattern: read one character ahead, decide, then either consume it or leave it for the next token.

**Multi-symbol lookahead** [Lecture 05 p. 12] — when an operator's meaning depends on more than one following character, e.g. `*` vs `*=` vs `**=`, or `<<=`. It is resolved as a **chain of single-character peeks**, never one atomic look at two characters:

| Consume | Peek #1 | Peek #2 | Result |
|---|---|---|---|
| `<` | `<` ? yes → consume, have `<<` | `=` ? yes → consume | token `SHL_ASSIGN "<<="` |

**Fixed chain vs unbounded** [Lecture 05 p. 13]: the real dividing line is whether the number of peeks is **fixed by the grammar** (operators like `*=`, `<<=` — ordinary DFA moves) or **depends on the input length**. FORTRAN `DO 5 I = 1,25` (a loop) vs `DO 5 I = 1.25` (an assignment to `DO5I`): the deciding `,` or `.` comes after an unbounded numeral, so it needs full buffering or backtracking.

**Buffering — the double-buffer scheme** [Lecture 05 p. 14]: two alternating buffers; pointer `lexemeBegin` marks where the current token started, pointer `forward` scans ahead. When `forward` reaches the end of one buffer, the other is already refilled, so lookahead never stalls on I/O. A **sentinel** (`eof`) at the end of each buffer lets one comparison check both "what character is this?" and "am I at the buffer edge?".

### Whitespace, Line comment, Block comment handling

**Plain meaning.** Spaces, tabs, newlines and comments separate tokens but **never become tokens**. They are matched and thrown away, in one pre-scan loop that runs before every token [Lecture 05 p. 16].

- **Whitespace**: skip it, but every `\n` must do `line_no++` so error messages point to the right line. When a real character appears, push it back with `ungetc` and return.
- **Line comment `//`** [p. 17]: on `/`, `peek()` for a second `/` (1 char lookahead). Then consume and discard until `\n` or EOF. The ending newline still increments `line_no`.
- **Block comment `/* … */`** [p. 18]: on `/`, `peek()` for `*`. Enter an "inside comment" state; consume until `*` followed by `/`. Every `\n` inside still increments `line_no`. Its length is **unbounded** (unlike fixed operator chains). EOF before `*/` = **unterminated comment** error.

The instructor's C skeleton (write this if asked "how does a scanner skip comments?"):

```text
while ((c = fgetc(src)) != EOF) {
    if (c == '\n') line_no++;                 // track line
    else if (isspace(c)) ;                     // skip
    else if (c == '/' && peek() == '/') {      // line comment
        fgetc(src);
        while ((c = fgetc(src)) != EOF && c != '\n');
        if (c == '\n') line_no++;
    }
    else if (c == '/' && peek() == '*') {      // block comment
        fgetc(src);
        while ((c = fgetc(src)) != EOF) {
            if (c == '\n') line_no++;
            if (c == '*' && peek() == '/') { fgetc(src); break; }
        }
    }
    else { ungetc(c, src); return; }           // real token starts here
}
```

In Lex the same jobs are one-line rules: `[ \t\r]+ { }` and `"//".* { }` [Lecture 07 p. 7].

### Token buffer structure, Token classification logic, Token stream output format

**Token buffer** [Lecture 05 p. 20]: a fixed-size array `char buf[MAX_LEXEME]` collects the characters of the current lexeme; an index `i` counts them and is guarded `if (i < MAX_LEXEME - 1)` to prevent overflow; the buffer starts fresh (`i = 0`) for every token; after the last character, `buf[i] = '\0'` makes it a C string. The extra character read to know the word ended is pushed back with `ungetc` (1-char pushback).

**Classification logic** [Lecture 05 p. 21]: once a word-shaped lexeme is fully buffered, check its shape in order:

| Shape of `buf` | Token type |
|---|---|
| all digits | `TOK_INT_LITERAL` |
| `[a-z]` followed by digits | `TOK_IDENTIFIER` |
| word-shaped but matches neither | `TOK_ERROR` |
| single fixed symbol (`=`, `/`, `<`…) | operator/punctuation token, classified **during** the peek-chain |

Key distinction: word-shaped tokens are classified **after** buffering; one-character tokens are classified **during** the peek chain.

**Token stream output format** [Lecture 05 p. 22]: each token is a record **`<type, lexeme, line_number>`**, collected into an array or handed out one at a time as the parser calls `get_next_token()`. For `a = a << 2;`:

```text
<ID, "a", line 1>
<ASSIGN, "=", line 1>
<ID, "a", line 1>
<SHL, "<<", line 1>
<INT_LITERAL, "2", line 1>
<SEMI, ";", line 1>
<EOF, "", line 1>
```

### Lex/Flex file structure

**Plain meaning.** A Lex file is a list of patterns with the C code to run for each. It has **three parts, always in this order, separated by `%%` on its own line** [L9_Lex p. 3]:

```text
Definitions      %{ C code copied as-is %}   plus   name  pattern   shorthands
%%
Rules            pattern   { action }        ← the heart of the scanner
%%
User code        main(), yywrap(), helpers   ← copied as-is into lex.yy.c
```

- **Definitions** [L9_Lex p. 4]: code between `%{` and `%}` is copied straight into the C file (includes, global counters). Named shorthands: `letter [a-zA-Z]`, `digit [0-9]`, `punct [,.:;!?]`, `nonblank [^ \t]`. Used in rules with braces: `{letter}+`. Options such as `%option noyywrap` also go here.
- **Rules**: each line is a regular expression, then whitespace, then an action in `{ }`. A `|` as the action means "same action as the next rule" [L9_Lex p. 6].
- **User code**: if empty, Lex supplies a default `main() { yylex(); return 0; }` [L9_Lex p. 5].

**Pattern cheat sheet** [Lecture 15 Lex&Yacc p. 7]: `*` zero or more (`abc*` → ab, abc, abcc…); `+` one or more (`a(bc)+` → abc, abcbc…); `|` or; `[^ab]` anything except a or b; `[ \t\n]+` whitespace. Inside `[ ]` most metacharacters lose their meaning except `-` (range) and `^` (negation, when first). `.` = any character except newline. Quotes make symbols literal: `"+"`, `"//"`. `\.` is a literal dot.

**`yywrap()`** [L9_Lex p. 8]: called at end-of-file. Return 1 (true) → stop scanning; return 0 → you've opened another file in `yyin`, continue. Three ways to provide it: write `int yywrap(){ return 1; }`, link the default with `-ll` / `-lfl`, or `%option noyywrap`.

> **Analogy:** A Lex file is like a restaurant's order sheet: top section = kitchen setup (ingredients/shortcuts), middle = "if customer says X, do Y" rules, bottom = the manager's own instructions.

### Action code and token return values

**Plain meaning.** The action is the C code that runs when its pattern matches. Inside an action [Lecture 07 p. 4]:

| Name | Meaning |
|---|---|
| `yytext` | the matched characters (a `char *` string) |
| `yyleng` | length of the match |
| `yylval` | the **semantic value** handed to the parser (e.g. the number's value); type `YYSTYPE`, `int` by default |
| `return CODE;` | the token's identity as an integer code; `yylex()` returns it |
| no `return` | token is skipped; scanning just continues (whitespace, comments) |
| `yylex()` returning `0` | end of input |
| `ECHO` | print `yytext` unchanged |

Return values from the slide: `NUMBER` (value set into `yylval`), `PLUS · MINUS · MULTIPLY · DIVIDE` (no extra value), `0` (end of input), nothing (whitespace) [Lecture 07 p. 4].

Parser-driven action pattern (memorise this shape):

```text
{DIGIT}+"."{DIGIT}+   { yylval.num = atof(yytext); return FLOAT; }
```

"yytext holds the matched characters, yylval carries the semantic value the parser will read, and the return value is the token's identity" [Lecture 07 p. 4].

**Lex ↔ Yacc plumbing** [Lecture 15 Lex&Yacc p. 17]: `%token INTEGER` in the `.y` file becomes `#define INTEGER 258` in `y.tab.h`, which the `.l` file `#include`s. Token values 0–255 are reserved for single characters, which is why `return yytext[0];` works for `+`, `(`, `\n`. `YYSTYPE` is the type of `yylval`. Yacc calls `yylex()` itself every time it needs a token.

### Lex/Flex compilation workflow

**Lex alone** [L9_Lex pp. 2, 7]:

```text
lex.l  --(flex / lex)-->  lex.yy.c  --(gcc)-->  a.out  --(input)-->  tokens

$ flex try_lex.l
$ gcc lex.yy.c          (add -ll / -lfl if you did not write yywrap/main)
$ ./a.out
```

**Lex + Yacc** [Lecture 15 Lex&Yacc pp. 5, 16; lab `expr1.y` comment]:

```text
yacc -d calc.y        → y.tab.c, y.tab.h   (or: bison -dy calc.y)
flex calc.l           → lex.yy.c           (calc.l #includes y.tab.h)
gcc lex.yy.c y.tab.c -o calc   (+ -lm if pow() is used; -ll -ly if no main/yywrap)
./calc
```

`yacc -d` is what creates the header `y.tab.h`; without `-d` the lexer cannot get the token numbers.

### Manual scanner vs. generated lexer trade-offs

[Lecture 07 p. 9]

| Manual (`lexer_manual.c`) | Generated (`lexer.l`, Flex) |
|---|---|
| hand-written state machine — every transition is your code, you can step through it | Flex compiles regex spec to C — ~10 rules replace ~150 lines |
| forces you to understand the DFA | one new line adds a token; no state-table edits |
| more lines to write/debug; new token = new states by hand | longest-match handled for you |
| **Use when:** lexical rules aren't regular (Python indentation, nested comments needing a counter); the aim is understanding the DFA; you must see *why* a longest-match/priority bug happens; error messages need custom wording | **Use when:** token rules are regular; you'll pair it with yacc/bison; development speed matters more than micro-tuning |

### Toy language lexer specification

**ExprLang** [Lecture 07 p. 7; lab `lexer.l`] — recognises identifiers, integers, operators, punctuation, comments, and reports anything else as an error:

| Token | Regex |
|---|---|
| IDENTIFIER | `{LOWER}{DIGIT}+` — one lowercase letter followed by digits (e.g. `x1`, `a12`) |
| INT_LITERAL | `{DIGIT}+` |
| OP | `+ - * / =` |
| PUNCT | `( ) ;` |
| (skipped) | `"//".*` line comment, `[ \t\r]+` whitespace, `\n` |
| ERROR | `[a-zA-Z0-9_]+` (word-shaped but wrong) or `.` (any other char) — placed **last** |

The lab file prints each token as `TYPE  line N  'lexeme'` using `%option yylineno`, and ends with an `EOF` token. Note that a plain name like `y` or `ab` is an **ERROR** here, because the strict identifier needs a digit after the letter.

### Lexer testing and validation

[Lecture 07 pp. 11–13]

1. **Unit tests per category** — feed one isolated lexeme, assert the right type and value come back.
2. **Boundary & edge cases** — empty input, no trailing newline, maximum-length identifier.
3. **Ambiguity tests** — inputs designed to exercise longest match and priority (e.g. `if` vs `iffy`, `=` vs `==`).
4. **Error-path tests** — malformed input; confirm the error **and** that scanning recovers afterwards.
- **Regression (golden-file) testing** — save the token output of a real input as the "golden" answer; after every change, re-run and compare.
- **Differential testing** — run the same input through two independently built lexers (Flex one and hand-written one) and confirm identical token streams; needs no answer key.
- A rule that **never fires** in any test is a warning sign: an earlier, broader rule may be shadowing it.

## Worked examples

### 1. Re-Mid Set B Q2 — character/word/line counter with longest word (5 marks)

The paper is the lab file `countLWC.l` plus the `LongestW.l` idea [labs/lecture-15]. Read each rule first:

- `\n` → a newline: it is a line **and** a character.
- `[^ \t\n]+` → a maximal run of non-space characters = one "word" (punctuation counts! `!!!!!` is a word).
- `.` → any other single character (space or tab) = a character only.

**Item 1** (newline rule):

```text
\n   { nline++;
       nchar++; }
```

**Item 2** (non-whitespace run):

```text
nword++;
nchar += yyleng;
```

(`yyleng` because the whole run of characters is counted at once.)

**Item 3** (keep the longest):

```text
if (yyleng > longest) {
    longest = yyleng;
    strncpy(longWord, yytext, sizeof(longWord) - 1);
```

`strncpy(destination, source, n)`: destination `longWord`, source `yytext`.

**Item 4**:

```text
printf("Longest word is: %s (Length: %d)\n", longWord, longest);
```

**Item 5** — input `Hi All !!!!!` then Enter. Trace every match:

| Match | Rule | nchar | nword | nline | longest | longWord |
|---|---|---|---|---|---|---|
| `Hi` | `[^ \t\n]+` | 2 | 1 | 0 | 2 | Hi |
| ` ` | `.` | 3 | 1 | 0 | 2 | Hi |
| `All` | `[^ \t\n]+` | 6 | 2 | 0 | 3 | All |
| ` ` | `.` | 7 | 2 | 0 | 3 | All |
| `!!!!!` | `[^ \t\n]+` | 12 | 3 | 0 | 5 | !!!!! |
| `\n` | `\n` | 13 | 3 | 1 | 5 | !!!!! |

Answer: **`Longest word is: !!!!! (Length: 5)`**

(If the program reaches end of input, the full output is `Chars Words Lines` / `13 3 1` / `Longest word is: !!!!! (Length: 5)`. Verified by building the completed file with flex 2.6.4 and gcc.) Common wrong answer: `All (Length: 3)` — forgetting that `!` is a non-whitespace character.

### 2. Mid-Sem Set A Q2 — Lex + Yacc calculator (5 marks)

Same shape as lab `expr1.l`/`expr1.y` [labs/lecture-15], upgraded to decimals.

**Test item 1** — definition of `num` (definitions section, so it is `name pattern`):

```text
num   [0-9]+(\.[0-9]+)?
```

Read it: one or more digits, then optionally (`?`) a literal dot `\.` followed by one or more digits. Matches `7`, `12.5`; does not accept `.5` or `5.` as one number.

**Test item 2** — the semantic value placeholder:

```text
yylval = atof(yytext);
return NUM;
```

`yytext` is the text `"12.5"`, `atof` converts it to `12.5`, `yylval` carries it to the parser (`YYSTYPE` is `double`).

**Test item 3** — exponent rule. `^` must be higher precedence than `*` (so it sits one level deeper, between `term` and `factor`) and **right-associative** (so the recursion is on the right):

```text
pow : factor '^' pow   { $$ = pow($1, $3); }
    | factor           /* default $$ = $1 */
    ;
```

`$1` = value of `factor`, `$3` = value of the right `pow`. So `2^3^2 = 2^(3^2) = 512`, matching the Lex&Yacc slide [Lecture 15 Lex&Yacc p. 14].

**Test item 4** — start the program:

```text
yyparse();
```

(`yyparse()` calls `yylex()` for each token; you never call `yylex()` yourself here.)

**Test item 5** — after `flex Expr.l` and `yacc -d Expr.y`:

```text
gcc lex.yy.c y.tab.c -o result -lm
```

`-o result` names the executable; `-lm` links the maths library for `pow()`. The lab comment's form `gcc lex.yy.c y.tab.c -o output` is the same pattern [lab `expr1.y`]. `-ll`/`-ly` are not needed because `yywrap()` and `main()` are written in the files.

(The Lex file was built with flex 2.6.4 here; Yacc could not be run in this environment, so the parser half was checked by reasoning against the lab file and slide p. 14.)

### 3. Lecture 06 `try_lex.l` — tracing rule choice [L9_Lex pp. 6–7]

Rules (in order): `[\t ]+ ;` · `rain | rose` · `love | story` · `"potato chip" | potato | chip` · `[A-Za-z]+` · `.|\n ECHO`.

| Input | What matches, and why | Printed |
|---|---|---|
| `rain` | `rain` (len 4) and `[A-Za-z]+` (len 4) tie → first rule | `rain!! That is my favorite.` |
| `love story` | `love` tie → love rule; space skipped; `story` tie → same rule | two lines: `love!! I like…` / `story!! I like…` |
| `potato chip` | `"potato chip"` (len 11) beats `potato` (6) — longest match | `potato chip...!! now and then, I have a potato chip.` |
| `rainbow` (new) | `[A-Za-z]+` gives 7 > `rain` 4 — longest match | `rainbow..., what is that?` |
| `potato chips` (new) | `"potato chip"` 11 wins; then `s` alone matches `[A-Za-z]+` | `potato chip...!!…` then `s..., what is that?` |

(The new rows were run with flex 2.6.4.)

### 4. Lecture 05 snippet → token stream [Lecture 05 pp. 23–24]

```text
int total = 12;          // running sum
/* accumulate
     values */
if (total >= max) total = 0;
```

| # | Type | Lexeme | Line |
|---|---|---|---|
| 1 | KEYWORD | int | 1 |
| 2 | ID | total | 1 |
| 3 | ASSIGN | = | 1 |
| 4 | NUM | 12 | 1 |
| 5 | SEMI | ; | 1 |
| 6 | KEYWORD | if | 4 |
| 7 | LPAREN | ( | 4 |
| 8 | ID | total | 4 |
| 9 | GE | >= | 4 |
| 10 | ID | max | 4 |
| 11 | RPAREN | ) | 4 |
| 12 | ID | total | 4 |
| 13 | ASSIGN | = | 4 |
| 14 | NUM | 0 | 4 |
| 15 | SEMI | ; | 4 |
| 16 | EOF | — | 5 |

Points a marker looks for: comments and whitespace produce **no** tokens; the block comment's newlines still move the line count to 4; `>=` is **one** GE token (longest match); `if` is a KEYWORD not ID (priority).

### 5. ExprLang lexer on a test input (new example, run with the lab `lexer.l`)

Input:

```text
x1 = 42 + y;
ab = a12 // note
9x @
```

Output:

```text
IDENTIFIER     line 1    'x1'
OP             line 1    '='
INT_LITERAL    line 1    '42'
OP             line 1    '+'
ERROR          line 1    'y'
PUNCT          line 1    ';'
ERROR          line 2    'ab'
OP             line 2    '='
IDENTIFIER     line 2    'a12'
ERROR          line 3    '9x'
ERROR          line 3    '@'
EOF            line 4    'EOF'
```

Why: `y` and `ab` lack the required digit → the catch-all `[a-zA-Z0-9_]+`. `9x`: `{INT}` matches only `9` (length 1), the catch-all matches `9x` (length 2) → longest match makes it one ERROR. `@` matches only `.`. The comment vanishes. The scanner keeps going after each error (recovery). 4 errors reported.

## How it is asked

| Paper | Q | Marks | Format | What the answer must contain |
|---|---|---|---|---|
| Mid-Sem 2026 Set A | Q2 | 5 | Fill 5 "TEST ITEMS" in a given `Expr.l` + `Expr.y` calculator | regex for `num` in definitions; `yylval`; RHS of `pow` rules (right-recursive); `yyparse();`; `gcc lex.yy.c y.tab.c -o result` (+`-lm`) |
| Re-Mid 2026 Set B | Q2 | 5 | Fill 5 "ITEMS" in a char/word/line counter with longest word | counter updates (`nchar++`, `nword++`, `nchar += yyleng`), `if (yyleng > longest)`, `strncpy(longWord, yytext, …)`, printf args `longWord, longest`, and exact output for a given input |
| Contest 1 | — | 0 | none from this block | — |

Pattern: the instructor takes a **lab file**, blanks out 5 lines, and asks for one predicted output or one build command. Practise every lab file in `labs/lecture-15` (`countID.l`, `countLWC.l`, `LongestW.l`, `TokenTypes.l`, `ValidExpr.l`, `expr1.l/.y`) until you can rewrite each from memory. Theory topics (longest match, priority, errors, lookahead, comments, buffers, testing, manual vs generated) have no past question; likely as 2–5 mark "explain with example" or "give the token stream for this snippet" questions.

## Exam recipe

**A. Fill-in-the-blank Lex program**
1. Read each rule's pattern and say in words what it matches (`\n`, `[^ \t\n]+` = word incl. punctuation, `.` = any other single char).
2. Count: one char per `.`/`\n` match → `nchar++`; a multi-char match → `nchar += yyleng`.
3. Words → `nword++`; lines → `nline++`.
4. "Longest" → `if (yyleng > longest) { longest = yyleng; strcpy/strncpy(longWord, yytext …) }`.
5. Printing → pass the variables in the order of `%s`, `%d`.

**B. Predict output of a Lex program**
1. Split the input at the current position: list every rule that can match and its length.
2. Longest wins; on a tie, the earlier rule wins.
3. Run the action; update a trace table (one row per match).
4. Unmatched characters are ECHOed by default (they appear in the output).
5. Write the printf line **exactly**, including spaces, brackets and punctuation.

**C. Lex + Yacc calculator blanks**
1. `name pattern` in definitions: `num [0-9]+(\.[0-9]+)?`.
2. Action: `yylval = atof(yytext); return NUM;` (`atoi` for integers).
3. New operator level: `level : lower OP level | lower` for right-assoc (`^`); `level : level OP lower | lower` for left-assoc.
4. `main` calls `yyparse();`.
5. Build: `yacc -d X.y` → `flex X.l` → `gcc lex.yy.c y.tab.c -o name [-lm] [-ll -ly]`.

**D. Token stream for a snippet**
1. Skip whitespace/comments (count newlines).
2. At each position apply longest match, then priority.
3. Write `<TYPE, lexeme, line>` per token; end with `<EOF, "", line>`.

## Traps

- **Counting `!!!!!` as non-word.** `[^ \t\n]+` matches *anything* except space, tab, newline — punctuation included. Fix: check the character class literally.
- **Writing `nchar++` in the word rule.** A word adds `yyleng` characters. Fix: `nchar += yyleng`.
- **Forgetting the newline is a character** in the `\n` rule. Fix: `nline++; nchar++;` (as in `countLWC.l`).
- **`yytext = atof(…)`** instead of `yylval`. Fix: `yytext` is the text; `yylval` carries the value.
- **Left-recursive `pow`** (`pow : pow '^' factor`) gives `2^3^2 = 64`. Fix: right recursion `factor '^' pow`.
- **Calling `yylex()` in the Yacc `main`.** Fix: `yyparse();` (it calls `yylex` itself).
- **Thinking priority beats length.** `iffy` is ID, not IF + fy. Fix: longest match first, priority only on ties.
- **Putting a broad rule first.** If `[A-Za-z]+` is written before `if`, the keyword rule never fires (shadowed). Fix: keywords before identifiers.
- **Greedy block-comment regex.** Lab `TokenTypes.l` uses `"/*"(.|\n)*"*/"`; on `/* a */ x /* b */` it swallows `x` too as one comment (verified). Mention it as a known limitation if asked.
- **Saying multi-symbol lookahead peeks two characters at once.** Fix: it is a chain of single peeks.
- **Missing `-d` in `yacc -d`.** Without it, no `y.tab.h`, so the lexer can't `#include` it.
- **Forgetting line numbers inside block comments.** Every `\n` inside still increments `line_no`.

## Practice

**P1.** In a Lex file the rules are, in order: `"=" {return ASSIGN;}` · `"==" {return EQ;}` · `[a-z]+ {return ID;}` · `"if" {return IF;}`. Give the tokens for `if==iffy`. Is any rule useless?

<details><summary>Answer</summary>

At `if==iffy`: `[a-z]+` matches `if` (len 2), `"if"` also len 2 → tie → earlier rule `[a-z]+` wins → **ID**. Next `==`: `"="` len 1, `"=="` len 2 → **EQ**. Then `iffy`: `[a-z]+` len 4 → **ID**. Tokens: `ID EQ ID`. The `"if"` rule can **never** fire because `[a-z]+` is listed before it and always matches at least as long — it is shadowed. Fix: move `"if"` above `[a-z]+`. (Lecture 07 p. 12: a rule that never fires is a warning sign.)

</details>

**P2.** Using `countLWC.l` (`\n {nline++; nchar++;}`, `[^ \t\n]+ {nword++, nchar += yyleng;}`, `. {nchar++;}`), give the printed line `nchar nword nline` for the input `a = b;` newline `x++` newline.

<details><summary>Answer</summary>

Line 1 `a = b;`: words `a`, `=`, `b;` (3 words, 4 chars), 2 spaces (2 chars), newline (1) → 7 chars. Line 2 `x++`: 1 word (3 chars), newline (1) → 4 chars. Totals: nchar = 11, nword = 4, nline = 2 → `11	4	2` (tab-separated). Verified with flex.

</details>

**P3.** Classify the lexical error and give the recovery for each: (a) `x = 5 # 3;` (b) `s = "abc;` (c) `y = 1.2.3;` (d) `/* start` and the file ends.

<details><summary>Answer</summary>

(a) Illegal character `#` → **delete**: report and resume with `x = 5 3;`. (b) Unterminated string → **insert** a closing quote at end of line and continue. (c) Malformed number → report; one simple recovery is to delete the extra `.3` (or synchronise to `;`). (d) Unterminated block comment → report at EOF (**synchronize** to end of file). In every case, report and keep scanning — never stop at the first error [Lecture 05 pp. 8–9].

</details>

**P4.** Write a complete Flex program that counts identifiers (letter followed by letters/digits) in the input and prints `number of identifiers = N`. Give the build commands.

<details><summary>Answer</summary>

```text
digit  [0-9]
letter [A-Za-z]
%{
int count;
%}
%option noyywrap
%%
{letter}({letter}|{digit})*   count++;
.|\n                          ;
%%
int main() {
    yylex();
    printf("number of identifiers = %d\n", count);
    return 0;
}
```

Build: `flex countID.l` → `gcc lex.yy.c -o countID` → `./countID`. (Adapted from lab `countID.l`; the `.|\n ;` rule is added so other characters are not echoed.)

</details>

**P5.** Give the token stream `<type, lexeme, line>` for `a <<= b1; // shift`, and say how many peeks the `<<=` needs.

<details><summary>Answer</summary>

`<ID, "a", 1>`, `<SHL_ASSIGN, "<<=", 1>`, `<ID, "b1", 1>`, `<SEMI, ";", 1>`, `<EOF, "", 1>`. The comment produces nothing. `<<=`: consume `<`, peek #1 `<` (consume), peek #2 `=` (consume) → two single-character peeks in a chain [Lecture 05 p. 12].

</details>

**P6.** Give two reasons to choose a hand-written scanner and two to choose Flex.

<details><summary>Answer</summary>

Manual: lexical rules that aren't regular (Python indentation, nested comments needing a counter); you need custom error messages / want to understand the DFA and see why a longest-match bug happens. Flex: token rules are regular and it pairs with yacc/bison; ~10 rules replace ~150 lines and adding a token is one line [Lecture 07 p. 9].

</details>

## One-day revision

**Lexer job:** characters → tokens `<type, lexeme, line>`; drop whitespace and comments; report errors and keep going.

**Longest match:** keep consuming while a transition exists; when stuck, back up to the last accepting state. `>=z` → GE `>=`, retract `z`. `12` is one NUM.

**Priority:** only for equal-length ties; keywords beat identifiers; in Lex the earlier rule wins. `if` → IF; `iffy` → ID.

**Errors (5):** illegal char `@`, unterminated string `"hello`, unterminated comment `/* …`, malformed number `3.14.5`/`2e`, invalid escape `'\q'`. **Recovery (4):** don't stop at the first error; delete; insert; synchronize. `int x = 3@14;` → delete `@`.

**Lookahead:** single peek (`=`/`==`, digits, `/` → `//` `/*` or DIVIDE). Multi-symbol = chain of single peeks (`<<=`). Fixed chain vs unbounded (FORTRAN `DO 5 I = 1,25`). Double buffer: `lexemeBegin`, `forward`, sentinel `eof`.

**Non-tokens:** one pre-scan loop; `\n` → `line_no++`; `//` → skip to `\n`; `/*` → skip to `*/`, count newlines, EOF first = unterminated comment.

**Token buffer:** `char buf[MAX_LEXEME]`, index `i` guarded, reset per token, `buf[i]='\0'`, `ungetc` the extra char. Classify after buffering: digits → INT_LITERAL, `[a-z]` digits → IDENTIFIER, else ERROR; operators during peek chain.

**Lex file:** Definitions `%{ C %}` + `name pattern` / `%%` / Rules `pattern {action}` / `%%` / User code. `yytext`, `yyleng`, `yylval`, `return TOKEN`, no return = skip, `yylex()` returns 0 at end. `yywrap()` return 1 = stop; or `%option noyywrap`; or `-ll`.

**Build:** `flex f.l; gcc lex.yy.c; ./a.out`. With Yacc: `yacc -d f.y; flex f.l; gcc lex.yy.c y.tab.c -o name -lm`.

**Manual vs Flex:** manual = control, non-regular rules, custom errors; Flex = short, longest match built in, pairs with yacc.

**ExprLang:** ID `{LOWER}{DIGIT}+`, INT `{DIGIT}+`, OP `+-*/=`, PUNCT `();`, skip `"//".*` and whitespace, ERROR catch-alls last.

**Testing:** unit per category, boundary, ambiguity, error-path; golden-file regression; differential (two lexers agree); never-firing rule = shadowed.

**Mini examples:** Re-Mid B: `Hi All !!!!!` → `Longest word is: !!!!! (Length: 5)`. Set A: `num [0-9]+(\.[0-9]+)?`, `yylval`, `pow : factor '^' pow | factor`, `yyparse();`, `gcc lex.yy.c y.tab.c -o result -lm`.

- **Exam:** She blanks out 5 lines of a lab file and asks one predicted output or build command; rewrite each `labs/lecture-15` file from memory.
- **Exam:** Predicted output: write the printf line exactly, including spaces, brackets and punctuation; unmatched characters are ECHOed.
- **Trap:** Left-recursive `pow : pow '^' factor` gives `2^3^2 = 64`; use right recursion.
- **Trap:** `yytext = atof(…)` is wrong: `yytext` is the text; `yylval` carries the value.

## Two-hour revision

- Longest match first, then earlier rule on a tie. `iffy` = ID, `if` = IF (if keyword rule is first).
- Action anatomy: `yytext` (text), `yyleng` (length), `yylval = atof(yytext); return NUM;`.
- Counter idioms: `\n {nline++; nchar++;}`, `[^ \t\n]+ {nword++; nchar += yyleng;}`, `. {nchar++;}`; longest: `if (yyleng > longest) { longest = yyleng; strcpy(longWord, yytext); }`.
- Right-assoc `^`: `pow : factor '^' pow | factor`.
- `main` → `yyparse();` · Build → `yacc -d`, `flex`, `gcc lex.yy.c y.tab.c -o result -lm`.
- Error types (5) and recovery (4); lookahead = chain of single peeks; comments/whitespace produce no tokens but newlines count.
- Token record `<type, lexeme, line>`.
- Trap: punctuation counts as part of a "word" in `[^ \t\n]+`.
- **Exam:** Mid-Sem A Q2 and Re-Mid B Q2 (5 marks each): fill 5 blanked lines of a lab Lex/Yacc file.
- **Trap:** Missing `-d` in `yacc -d`: no `y.tab.h`, so the lexer cannot `#include` it.

## Thirty-minute revision

- Longest match → then rule order. Priority only breaks ties.
- `yytext` = matched text, `yyleng` = length, `yylval` = value to parser, `return` = token code, 0 = end.
- Lex file: Definitions `%%` Rules `%%` User code.
- `flex x.l` → `lex.yy.c`; `yacc -d x.y` → `y.tab.c`, `y.tab.h`; `gcc lex.yy.c y.tab.c -o result -lm`.
- `yyparse();` starts the parser; it calls `yylex()`.
- `[^ \t\n]+` includes `!` → `Hi All !!!!!` gives `!!!!! (Length: 5)`.
- Errors: illegal char, unterminated string/comment, malformed number, bad escape → report, delete/insert/synchronize, keep going.
- Token = `<type, lexeme, line>`; comments/whitespace vanish but `\n` updates the line.
- **Exam:** Token stream: skip whitespace/comments, apply longest match then priority, write `<TYPE, lexeme, line>`, end with `<EOF, "", line>`.
- **Trap:** A broad rule like `[A-Za-z]+` written before `if` shadows the keyword; put keywords before identifiers.
