# Block 01 blueprint · Compiler and regex foundations

Built from scratch on 2026-12-06 following [docs/curriculum-design.md](../../docs/curriculum-design.md).
The old `lessons/00-foundations` and `lessons/10-phases` material was not
reused. Lesson files: [lesson.js](lesson.js) (walkthrough and practice), [film.py](film.py)
(scene `B01Film`), [verify.py](verify.py) (checks every regex, set and token
answer). Status: draft awaiting learner feedback.

## 1. What will the exam ask?

No supplied paper asks a stand-alone Block 01 question. The block appears
inside other questions and as 1-mark MCQs. The end-semester weights are unknown.

| Evidence | Marks | What it needs from this block |
| --- | --- | --- |
| Contest 1 Q2 (`sources/assessments/CD Contest 1 Subjective_2023.pdf`) | 6 (with the DFA part) | "describe the language L … write the corresponding regular expression". The answer is `a*`. Needs regex reading and writing. |
| Mid-Sem Set A Q2, TEST ITEM 1 | 1 of 5 | "Regular Expression for 'num' … integers and optional decimal fractions": `[0-9]+(\.[0-9]+)?` in Lex. |
| Contest 2 Sets A/B (format only) | 1 each | 10 one-mark MCQs on later blocks. Expect the same form here: phase order, phase for an error, token vs lexeme, ε vs ∅, L* vs L⁺, precedence, Chomsky type ↔ machine, closure, rs ≠ sr. |
| Lecture 01 pp. 14–25, Lecture 03 pp. 17, 29–30 (predicted) | 5 | "Explain the phases with newval = oldval + 12"; "write regular definitions for id and unsigned numbers"; a token table for a line. |

**Hook question** (film chapter 1 and walkthrough step 1, solved in chapter 15 / step 49):
(a) List the tokens of `newval = oldval + 12` [3]. (b) Write regular definitions
for an identifier and an unsigned number with optional fraction and exponent [4].
(c) Name the phase that catches `new@val = 1`, a missing `;`, and int + array [3].
It is built from Lecture 01 p. 16, Lecture 03 p. 17 and Lecture 01 p. 20. The
practice paper is a near-transfer variant (new line, underscore ids, three new errors).

## 2. What must the learner be able to do?

R = recognise, P = produce, E = explain. Objective IDs are used in the matrix.

| Syllabus topic (syllabus.md wording) | Objectives |
| --- | --- |
| Compiler Phases and Architecture | **1R** order the six phases; front end vs back end. **1P** write the anchor's form after each phase. **1E** name the phase that catches an error, with a reason. |
| Role of Lexical Analysis | **2R** the lexer's jobs, and that it does not check grammar. **2P** split a line into tokens and ⟨token, attribute⟩ pairs. **2E** pattern vs token vs lexeme vs attribute. |
| Formal Language Hierarchy | **3R** Type 3/2/1/0 ↔ FA/PDA/LBA/TM ↔ lexer/parser. **3E** aⁿbⁿ is not regular, so the parser needs a CFG and a stack. |
| Alphabet, Strings, and Languages | **4R** Σ, string, \|w\|, ε ∉ Σ, Σ* (infinite set, finite strings). **4E** ∅ (0 strings) vs { ε } (1 string). |
| Core Operators (Union, Concatenation, Kleene Star) | **5R** read \|, concatenation, *, ⁺; L* has ε, L⁺ only if L does. **5P** compute L₁L₂, L₁ ∪ L₂; bracket by precedence; write "starts/ends with" regexes. |
| Extended Operators and Shorthand | **6R** expand r⁺, r?, [abc], [a-z], [^abc], ., r{m,n}; two meanings of +. **6P** write regular definitions using only earlier names. **6E** why recursion is not allowed. |
| Keywords, Identifiers, Literals, Operators | **7R** the token classes; relop with six attributes. **7E** keyword vs id (rule priority), longest match (`iffy`, `<=`). |
| Regular Language Properties and Equivalences | **8R** closure under ∪, ·, *, ∩, complement; the laws; rs ≠ sr. **8E** check a law with one counterexample. |
| Worked Token Pattern Examples | **9P** write id and num as regular definitions. **9E** test matches and near misses (`.5`, `12.`, `1E`); Mid-Sem Lex form. |

## 3. In what order do the ideas build?

Prerequisites: none from earlier blocks. The film's "recap" chapter
("Start from what you already know") uses two things every beginner knows: code
is typed as characters, and a sentence is read as words. Under one minute.

Order used, with changes from the seed:

1. Hook → known → **phases** (anchor through all six) → **which phase catches it**.
   I split error detection into its own chapter because "which phase catches
   this?" is the most likely MCQ, and the semantic-vs-syntax trap needs its
   own predict.
2. **Lexer role** → **pattern/token/lexeme/attribute**. The seed put the four
   words inside the lexer chapter. I gave them a separate short chapter because
   the hook's part (a) is written as a Lexeme | Token | Attribute table.
3. **Alphabet, strings, languages** → **core operators** → **precedence**.
   Precedence gets its own chapter because `ab*` vs `(ab)*` and `a|b*` vs
   `(a|b)*` are the commonest reading errors.
4. **Shorthand and regular definitions** → **token classes and tie-breaks** →
   **build and test id and num**. Token classes come after shorthand so that
   `relop` and `ws → delim⁺` can be read in the notation just learned.
5. **Properties, laws and limits** → **hierarchy**. The seed and I both place
   the hierarchy last, against the syllabus order. It needs "language" and
   "regular", and the aⁿbⁿ limit motivates it.
6. Hook solved in her layout → recap card.

**Anchor example:** Lecture 01's `newval = oldval + 12`. It runs through phases, the lexer,
the symbol table, ⟨token, attribute⟩ pairs and the hook. Side examples:
Σ = {0,1} strings, her L₁ = {a,b,c,d}, L₂ = {1,2} (Lecture 02 p. 9), `ab*|c`
(Lecture 02 p. 7), `(a|b)*a` (Lecture 02 p. 10), and `if x1 <= 3.5 then y` (new
example, after the Lecture 03 p. 30 grammar). Also her num test lexemes
(Lecture 03 p. 21).

## 4. Where do students go wrong?

| Misconception | Trap it causes | Fix | Where it is tested |
| --- | --- | --- | --- |
| ε vs ∅ vs { ε } | says ∅ = { ε } | count strings: 0 vs 1 | predict 21; check 7 |
| ε is a symbol of Σ | writes Σ = {0, 1, ε} | ε is a string of length 0 | step 18; check 7 (wrong option) |
| The lexer checks syntax | blames the lexer for a missing ; | the lexer only matches patterns | predict 13; checks 4, 5 |
| Token = lexeme | writes newval as the token | token = class, lexeme = text | predict 15; check 6 |
| L* lacks ε / L⁺ never has ε | wrong MCQ on ε membership | zero pieces → ε | predict 25; check 9 |
| `ab*` means `(ab)*` | accepts abab | star binds tightest | predict 28; check 11 |
| A keyword matches as an identifier | tags `if` as id | reserved, listed first | predict 36; check 15 |
| Type errors belong to the parser | calls int + array a syntax error | parses fine → semantic | predict 10; check 3 |
| Σ* holds infinitely long strings | wrong MCQ on Σ* | infinite set, finite members | predict 20; check 8 |
| `12.` matches num (? makes digits optional) | accepts 12., .5, 1E | optional group is all or nothing | predict 41; check 17 |
| A definition may refer to itself | recursive "regular" definition | earlier names only | predict 33; check 14 |
| rs = sr | "commutative" MCQ | counterexample ab ≠ ba | predict 44; check 18 |
| `+` always means one-or-more | misreads (a+b)* | between = union, raised = one or more | step 32, exam card 34 |
| `iffy` = keyword `if` + `fy` | splits identifiers | longest match | step 37; check 15 |

## 5. What picture explains it?

| Big idea | Analogy | Visual (what moves / stays) |
| --- | --- | --- |
| Compiler | translation office, six desks in a row | Phase list stays on the left. Each desk lights up, then its input (muted) and output (bright) appear on the right. |
| Lexer | cutting "thequickbrownfox" into words and tagging them | Character tape. A gold frame scans each group, and a copy flies down to become a token chip. Spaces fade. |
| Four words | railway ticket (Notebook §1.6) | Four cards (pattern, token, lexeme, attribute) for newval. |
| Language | a club's membership list | Two club boxes, ∅ and { ε }, with counts hidden until the predict. |
| Regex | the club's membership rule | Three operator cards, then the 4 × 2 grid for L₁L₂ revealed after the predict. |
| Star | "repeat zero or more times; zero is allowed" | ε chip drops into L* only. |
| Precedence | arithmetic: powers, ×, + | Brackets added one step at a time under the ladder. |
| Regular definitions | saving phone contacts | Definitions stack top-down; the recursive line is flagged red. |
| id / num tests | — | Each character tile coloured by the piece it matches. The failing character turns red. |
| Limits | a turnstile cannot count visitors | aⁿbⁿ and ((())) chips, then two cards. |
| Hierarchy | nested rings of machine power | Four nested rounded rings. aⁿbⁿ sits in Type 2 outside Type 3. Machines for Types 1/0 are hidden until the predict. |

## 6. How do we know it worked?

18 checks (one per objective, every misconception covered) and one
blank-page paper question (10 practice marks) with a marked model answer.
Pause-and-predict appears 15 times in the film and 18 times in the
walkthrough (8 typed answers, per the UX council rules).

## Coverage matrix

Film chapter numbers are 1-based in the order of `CHAPTERS` in film.py. EC = exam-card step.

| Syllabus topic | Objectives | Film chapter | Walkthrough steps | Checks |
| --- | --- | --- | --- | --- |
| Compiler Phases and Architecture | 1R, 1P, 1E | 3 Six phases · 4 Which phase catches the error? · 15 Hook solved (c) | 3–8 (EC 8), 9–11 (EC 11), 49 | 1, 2, 3, 4; paper 3 |
| Role of Lexical Analysis | 2R, 2P, 2E | 5 Lexer cuts characters · 6 Pattern, token, lexeme, attribute · 15 (a) | 12–14 (EC 14), 15–16 (EC 16), 49 | 5, 6; paper 1 |
| Formal Language Hierarchy | 3R, 3E | 13 Properties, laws and limits (aⁿbⁿ) · 14 Hierarchy | 45, 47–48 (EC 48) | 18 |
| Alphabet, Strings, and Languages | 4R, 4E | 7 Alphabet, string, language | 17–22 (EC 22) | 7, 8 |
| Core Operators | 5R, 5P | 8 Union, concatenation, star · 9 Precedence | 23–26 (EC 26), 27–30 (EC 30) | 9, 10, 11, 12 |
| Extended Operators and Shorthand | 6R, 6P, 6E | 10 Shorthand and regular definitions | 31–34 (EC 34) | 13, 14 |
| Keywords, Identifiers, Literals, Operators | 7R, 7E | 11 Token classes and tie-breaks | 35–38 (EC 38) | 15, 16; paper 1 |
| Regular Language Properties and Equivalences | 8R, 8E | 13 Properties, laws and limits | 43–46 (EC 46) | 18 |
| Worked Token Pattern Examples | 9P, 9E | 12 Build and test id and num · 15 (b) | 39–42 (EC 42), 49 | 17; paper 2 |

## Verification

`python3 lessons/b01-foundations/verify.py` checks every claim with Python `re`
and brute-force language comparison up to length 7. It covers id, num (12, 3.14,
6E4, 1.5E-3, 0.001, 2.5E1, 25E-1 in; .5, 12., 1E, 2., .25 out), the Mid-Sem Lex
num, precedence (`ab*|c`, `ab*` vs `(ab)*`, `a|b*` vs `(a|b)*`), starts/ends
with a, L₁L₂ = 8, L₁ ∪ L₂ = 6, L* vs L⁺, xy ≠ yx, and nine laws, including
the new `(a|b)* = (a*b*)*`. A small lexer with keyword priority and longest
match checks every token answer: the anchor, `if x1 <= 3.5 then y`, `iffy`,
`a<=b`, `x>=10;`, `then`/`thenx`, the scrambled line, `new@val`, `tot#al` and
the 11-token paper line.

New examples, not the instructor's: the int + array error, the scrambled
line, `if x1 <= 3.5 then y` (her grammar, new sample line), the 2 → 1
optimizer step for the anchor, `(a|b)* = (a*b*)*`, `abba = (ab)(b)(a)`, the
practice paper, and the check variants. The `assign` token name follows
Lecture 01 p. 25; Lecture 03 p. 19 writes `assgop`.

## Packaging

```sh
mkdir -p render-output/b01
CD_B01_TIMELINE=render-output/b01/timeline.json PYTHONDONTWRITEBYTECODE=1 \
  .venv/bin/manimgl lessons/b01-foundations/film.py B01Film -w --hd --fps 30 \
  --video_dir render-output/b01 --file_name raw
mkdir -p lessons/b01-foundations/video
ffmpeg -i render-output/b01/raw.mp4 -i render-output/b01/chapters.ffmeta \
  -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v copy \
  -af loudnorm=I=-14:TP=-1.5:LRA=7 -c:a aac -b:a 160k -ar 48000 \
  -movflags +faststart lessons/b01-foundations/video/lesson.mp4
ffmpeg -ss 60 -i lessons/b01-foundations/video/lesson.mp4 -frames:v 1 -q:v 3 \
  lessons/b01-foundations/video/lesson.jpg
ffmpeg -v error -xerror -i lessons/b01-foundations/video/lesson.mp4 -f null -
```
