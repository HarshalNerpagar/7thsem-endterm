# Block 01 walkthrough: cold beginner review

Date: 2026-12-07. The reviewer read only spec §2–§4 and `lessons/b01-foundations/walk.json`,
as a student who knows only basic programming and has not seen the film. Every reveal,
stage label, Hinglish cue, check and glossary entry was read in order, and the stage was
rendered mentally move by move. Fixes were made in `build_walk.mjs` only. `walk.json` was
regenerated, and `verify_walk.mjs` passes.

## Verdict

The arc is sound. Every concept follows why → build → name → check → exam, and no term
appears before its Name-it scene. Every check tests something the walkthrough has just
built. Most of the problems were small gaps a beginner would notice: a symbol or notation
used without a plain reading, a fact introduced for the first time in an exam line, and two
places where the stage did not match the text.

## Findings by scene

Status: **fixed** = changed in the generator. **left** = kept, with the reason given.

### C1 What a compiler is
- c01-build / c02-build4: the "why" scene says the processor runs 0s and 1s, but the
  target is shown as `MOVE oldval, R1`. A beginner would ask which one is true. **Fixed**
  in c02-build4: "shown here in readable words instead of 0s and 1s".
- c01-exam R2 states the "immediately produces machine code" misconception, and
  c02-watch repeats it a few scenes later. **Left**: the repeat is short and the misconception is
  the teacher's own check, so meeting it twice is reasonable.
- c01-build: the hidden `cname` ("translator") label never appears. It is harmless. **Left**.

### C2 Six phases on one line
- c02-build1 R2 said "letters keep joining until a space breaks the run". That would
  mislead on `x=y+1`, which has no spaces. **Fixed**: "until a character that cannot be
  part of a name, here a space."
- c02-build4: `#12` was unexplained. **Fixed** ("means the number 12 itself").
- c02-build4 covers three desks in one scene. It is dense, but each desk gets its own
  reveal and the output is short. **Left**.
- c02-exam: the lexical row shows plain words, not tokens, because tokens are not taught
  yet. A full exam answer writes row 1 as the token stream. The verifier pins this row
  to the lexemes, so it was not changed. **Fixed downstream**: c04-exam and c14-recap1 now say
  that the token stream is row 1 of the phases answer.
- c02-why R2 and c03-build R1–R2 both make the "understand vs build" split. **Left**: in
  c03 the split leads into the names front end / back end.

### C3 Front end, back end, two helpers
- c03-exam: the text says "connect … to all six phases", but the stage drew arrows from
  phases 1 and 6 only. A learner copying the picture would lose the marks the text warns
  about. **Fixed**: arrows now run from all six phases to both helpers.

### C4 Token and lexeme
- c04-build1 repeats the c02-build1 character-grouping animation almost exactly, so a learner
  would be bored. **Fixed**: R1 now says "You saw desk 1 group these characters. Now we zoom
  in…", so the learner knows the new part, the token labels, is coming.
- c04-build2: the `⟨id, 1⟩` angle-bracket notation appeared without comment. **Fixed**
  ("written as a pair in angle brackets").
- c04-exam: nothing said whether token names are fixed. The source note shows the teacher
  writes both `assign` and `assgop`. **Fixed**: "Token names vary: your teacher also
  writes `assgop` for `assign`."

### C5 Pattern, keyword, identifier, longest match
- c05-name: the stage lists "keywords · identifiers · literals · operators · punctuation",
  but "literals" and "punctuation" were never explained. **Fixed**: one sentence names the five
  families, with `12` and `;` as examples.
- c05-build2 R1 said "special-word rules are listed first", which suggests the keyword rule
  beats longest match. That contradicts the `ifx` check. **Fixed**: "When two rules match
  the very same text, the special-word rule wins."
- c05-exam: `relop` and LT…GE are introduced in the exam line, and the abbreviations were
  not expanded. **Fixed** by spelling them out. **Left** in the exam scene: moving relop into
  c05-name would overload that scene, and the c05-build2 stage already shows `<=` as one token.
- c05-name stage shows `letter ( letter | digit )*` before `|` and `*` are taught. The text
  calls it a preview. **Left**.

### C6 Which phase catches the error?
- This concept is clear. The airport analogy maps exactly onto the three questions.
  `int x` and the quotes are explained in c06-build R3. No change.

### C7 Alphabet, string, language
- c07-build: the curly-bracket set notation was not explained. **Fixed** ("written in curly
  brackets … order inside does not matter").
- c07-exam relied on "Σ is finite, non-empty" without teaching it. **Fixed** in c07-name R1.
- c07-check: the correct option was the longest and most precise, so it could be guessed.
  **Fixed**: the wrong options now have similar length and give a reason.

### C8 Union, concatenation, star
- c08-build1: `L₁` appeared with no reading. **Fixed** ("two languages (L for language)").
- c08-build3 uses `(0|1)*` brackets before precedence. The plain reading is given, so a
  beginner can follow. **Left**.

### C9 Precedence
- c09-exam introduces `a(a|b)*` and `(a|b)*a` for the first time. Both can be worked out
  from what has been taught, and the verifier checks them. **Left**.

### C10 Plus, question mark, character classes
- c10-why: `digit digit*` used the word `digit` as a symbol before regular definitions
  exist. **Fixed**: "Write `digit` for 'any one digit'."
- c10-name: "L⁺ contains ε only if L does" gave no reason. **Fixed**: "because one copy of
  ε is still ε".

### C11 Regular definitions
- c11-build: the `→` arrow was never read aloud. **Fixed** ("Read the arrow → as 'is
  defined as'").
- c11-picture: the analogy "save 'Mom' as 'call Mom'" was confusing. **Fixed**: "save Mom's
  number as just 'Mom' … no real digits anywhere".
- c11-watch: `paren → ( paren )` had two problems. Its brackets could be read as regex
  grouping, and with no base case it describes nothing, so the "balanced brackets" claim
  was off. **Fixed**: `paren → ( paren ) | ε`, with "a real bracket pair around a smaller
  balanced string, or nothing."
- c11-try: the test `if` lights green under the id regex. A curious learner may ask why,
  but c05 already said keywords are a separate tie-break. **Left**.

### C12 Unsigned number
- c12-name: `6E4` and `(+|-)?` were unexplained. **Fixed** ("6 × 10⁴, that is 60000";
  "an optional sign").
- c12-watch: the Hinglish cue "Poora lo ya chhodo" sits on the `.5` reveal, but it fits
  the fraction (`12.`) idea. **Left**: the cue still makes sense in context.

### C13 What regex cannot do
- c13-build: "push and pop" were not explained. **Fixed** in plain words.
- c13-name R3 said "the two outer levels", but the stage lists them as the lower two.
  **Fixed** ("lower").
- c13-exam: "intersection" and "complement" were new words in an exam line. **Fixed** with
  plain glosses.

### C14 Recap and exam card
- The exam card has no phases item. c02-exam covers phases, and the recap now links the token
  stream to row 1. **Left**: the card follows the blueprint's hook question.

## Overall arc: can a beginner answer the three target questions?

- **(a) Tokens of `newval = oldval + 12`.** Yes. c04 builds the lexeme/token/attribute table
  and the stream, the c04-check tests token versus lexeme, and the c14 card restates it.
  The only gap was whether token names are fixed, which is now fixed.
- **(b) Phases with that line.** Mostly yes. c02 gives the six forms and c03 adds the
  helpers. Gaps before this review: row 1 was not tied to the token stream, the target
  appeared as words when the processor was said to run 0s and 1s, `#12` was unexplained,
  and the exam diagram did not connect every phase. All four are fixed. One gap remains:
  the semantic row (`type(newval) = type(oldval + 12)`) is a simplification. Textbook
  answers draw the annotated tree. That is acceptable for a pass-first goal.
- **(c) Regular definition for an unsigned number with an optional fraction.** Yes. c10
  teaches `⁺` and `?`, and c11 teaches the name → regex form, smallest first. c12 builds digit,
  digits, opt-fraction and num, then tests near misses. The missing reading of `→` and the
  missing meaning of E and the optional sign are now fixed.

## Verify output after the fixes

```
walk.json: 14 concepts, 92 scenes, 48 glossary terms
scenes by kind: why 13, picture 7, build 21, name 14, exam 14, watchout 7, check 11, try 3, recap 2
checks + try-its: 14/92 = 15.2%
words per explanation scene: min 40, max 90, mean 62
(a) schema + layout: 92 scenes simulated reveal by reveal
(b) facts recomputed: 128
(c) text lint: 92 scenes, 48 terms checked for use before naming
OK: all checks pass
```
