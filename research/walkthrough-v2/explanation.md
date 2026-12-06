# Walkthrough v2 · Beginner explanation

Council member: beginner explanation. Written 2026-12-07 after the learner
called the b01 walkthrough "only bigger texts without animations, pretty small
texts, nothing to understand, no proper explanations". Evidence: `lessons/b01-foundations/lesson.js`
(50 steps), `film.py`, the blueprint, and headless Chromium at 1440 × 900.
The screenshots are in the session scratchpad (`walk-council/explain/step-NN.png`) and are not committed.
Status: proposal, awaiting learner feedback.

## 1. Diagnosis: where a beginner gets lost in b01

**The friendly part is hidden.** Every analogy sits in `more`, behind a
"Why?" toggle: the translation office (step 3), the railway ticket (15), the
club list (21), the turnstile (45). The visible caption follows the
unified-spec rule "sentence 1 names the evidence, sentence 2 states the move".
That suits a learner who already knows the idea. A beginner gets the result
and never the reason.

**Terms are used before they are defined.**
- Step 3 says "equivalent target program". Step 5 shows a "parse tree"
  without saying what a tree is for.
- Step 6 says "three-address code, at most one operator per line".
- Step 7 says "analysis/synthesis" with no plain meaning.
- Step 16 writes "pointer → symbol-table entry 1" before saying what a
  pointer or entry is.
- Step 20 uses **Σ\*** before the star is taught (step 23). Steps 43 and
  47 use "complement Σ* − L", "linear-bounded automaton" and "recursively
  enumerable" with no gloss.

**Boards show results without showing how they were made.**
- Step 4 shows all five token chips at once: "It outputs a flat row of
  tokens: id, assign, id, add, num". Nothing shows `n e w v a l` becoming
  `id`.
- Step 45 packs `(a|b)* = (a*b*)*`, aⁿbⁿ and `((()))` into one step.
  Step 31 shows a seven-row table in one move.

**Answers leak before the predict.**
- Step 9 is titled "A bad character: lexical error" and its board says
  "Phase: lexical".
- In step 41 the "Deciding piece" column already says "dot with no digits
  after it". One predict option repeats it: "No, a dot must be followed by
  digits".
- Step 41's caption also reads "In 12, the dot…" because the focus span drops
  the dot.

**Jumps and overload.** The exam cards (steps 8, 22) cram a 5-item recipe, a
5-row table and 3 traps onto one screen at 12.5 px. The "Six phases" chapter
covers a definition, six phases, two helpers, and front end vs back end in
six steps, with only one predict.

**The text hierarchy is inverted.**
- Step 4: the input line `IN newval = oldval + 12` is about 12 px, while the
  token chips are about 36 px.
- Step 9: the only content is a 12 px code line in a 550 px empty board. Its
  clash "×" overlaps the `@`.
- Captions are 17 px, wrap at about 690 px and sit below a divider, away
  from the thing they describe. The amber and teal underlines are never
  explained, so they read as links.

**Hinglish appears once** ("Yaad rakho", hidden in step 7's `more`).

## 2. The beat pattern

One beat explains one new idea and usually fills two or three steps. At
most about 90 words are on screen at once. Aim for Class 7–8 reading: sentences
of 15 words or fewer, one idea each, everyday words before exam words.

| Part | What it does | Budget |
| --- | --- | --- |
| 1. Hook question | A question the learner cares about, shown above the board | ≤ 12 words |
| 2. Tiny example | Something already readable: one line, 2–6 tiles, two circles | ≤ 8 tiles; nothing unexplained |
| 3. One idea in plain words | What changed, and **why**, beside the moving part | ≤ 25 words, ≤ 2 sentences |
| Hinglish cue (optional) | A memory hook, never the only explanation | ≤ 8 words |
| 4. Name / notation | "This is called a **lexeme**." The symbol appears now, not before | ≤ 15 words |
| 5. Learner does it | Click a tile, type one entry, or choose 2–3 options. Answer hidden | 1 action |
| 6. Feedback | Names the exact tile or symbol, pulses it on the board, allows a retry | ≤ 30 words |
| 7. Exam link | One blue line: how the paper asks it, and what to write | ≤ 20 words |

Analogies go in part 3, not behind "Why?". Exam cards split into recipe,
then the answer built row by row, then traps.

## 3. Five b01 steps rewritten

### A. Step 4 · Phase 1

**Before.** All five chips are on the board, the input is 12 px, and the
caption is "The lexical analyzer reads characters. It outputs a flat row of
tokens: id, assign, id, add, num." Then a predict about the syntax analyzer.

**After** (3 steps).
1. *Hook:* "How does the computer know `newval` is one name?" *Board:* 20
   character tiles. *Moves:* an amber frame slides over `n e w v a l` and stops
   at the space. *Idea:* "It reads letters until something that can't
   continue a name appears: here, a space."
2. *Moves:* the six tiles merge into one chip `newval` and a label **id**
   drops under it. Spaces fade. *Name:* "Each word is called a **token**.
   `id` means 'a name'." *Hinglish:* "Akshar jodo, shabd banao."
3. *Do:* "Click the tiles that become the next token." Correct: `=`. If the
   learner clicks `= o`, the feedback is: "`o` can't follow `=` in one token.
   `=` alone is complete." *Exam:* "Lexer: characters → tokens, spaces
   dropped."

### B. Steps 9–10 · Which phase catches the error?

**Before.** The title says "lexical error", the board says "Phase: lexical",
and the line is 12 px.

**After.**
*Hook:* "Three broken lines. Who complains first?"
*Board:* a large 3-row table: `new@val = 1`, `x = 1 y = 2`,
`n = n + a` (a is an array). Three checkpoint columns: **Characters OK?** →
**Order OK?** → **Meaning OK?**
*Idea:* "Check in this order, like airport security: ticket, bag, passport.
The first desk that stops you is the answer."
*Do:* for each row, click the first column that fails. Row 1 then turns `@`
rose ("no token starts with @").
*Feedback* if the learner picks Order for row 3: "`n + a` is in a legal
order. Grammar is fine; adding an int to an array is a meaning problem."
*Name:* lexical / syntax / semantic.
*Exam:* "Which phase detects…? Write phase + one reason."

### C. Step 21 · ∅ vs { ε }

**Before.** "Both ∅ and { ε } are languages. Count how many strings each one
holds." The club analogy is hidden.

**After.**
*Hook:* "An empty box, or a box holding an empty paper?"
*Board:* two boxes. Left: empty. Right: one blank paper slip labelled `ε`.
*Idea:* "A language is a box of strings. The right box isn't empty: it holds
one string with zero letters." *Hinglish:* "Khaali dabba ≠ khaali parchi wala
dabba."
*Name:* the left box is labelled `∅` and the right `{ ε }`.
*Do:* type the count under each box.
*Feedback* for "0, 0": "Look inside the right box: the slip is there. ε is
one string."
*Exam:* "Differentiate ε, ∅, {ε}: ε is a string; ∅ has 0 strings; {ε} has
1."

### D. Steps 27–28 · `ab*` vs `(ab)*`

**Before.** A 240 px table with "{ a, ab, abb, … }" already listed, and the
caption gives the rule.

**After.**
*Hook:* "Does `ab*` match `abab`?" Ask it first, then *Do:* Yes/No, before
any rule is shown.
*Board:* a large `a b *`. *Moves:* the star reaches back and grabs only the
`b`, which glows amber. Then the brackets `(ab)*` appear and the star grabs
both.
*Idea:* "The star is shy: it holds only the one thing right before it.
Brackets make it hold more."
*Do:* tile-trace `abab` against `ab*`: `a` ✓, `b` ✓, then `a`, which turns
rose.
*Feedback:* "After the b's, `ab*` allows nothing else. The second `a` breaks
it."
*Name:* "precedence: * before joining before |".
*Exam:* "Bracket it back: `(a(b*))|c`."

### E. Step 41 · Does `12.` match num?

**Before.** The reason is printed on the board, and the caption says "In 12,
the dot…".

**After.**
*Hook:* "A student wrote `12.` as a number. Accept it?"
*Board:* `num → digits ( . digits )? …` with the `( . digits )` group drawn
as one box with a lid. Tiles: `1 2 .`.
*Moves:* `12` lights teal under **digits**. The `.` enters the box, the box
asks for digits, and the input is empty, so the box turns rose.
*Idea:* "`?` means take the whole box or skip it. You can't take half."
*Hinglish:* "Poora lo ya chhodo."
*Do:* choose Yes/No, then repeat for `.5` (it fails at the first tile).
*Feedback* for Yes: "The `.` opened the box; the box needs digits after
it. None came."
*Exam:* "Test near misses `.5`, `12.`, `1E` beside your num answer."

## 4. Highlighting language for text

These keep the four UX-council meanings and add a rule for new terms.

| Role | Look | Use |
| --- | --- | --- |
| **Key term** (first time only) | bold, same ink | the word being defined in part 4 |
| **Look here / symbol** | amber chip, the same in the caption and on the board | the single symbol or tile this step is about |
| **Reason** | teal dashed | the fact that decides the answer |
| **Exam phrase** | blue line, label "Exam" | wording the paper uses; what to write |
| **Trap** | rose, with ✕ | the wrong move and the exact spot where it fails |

Per screen: at most 1 amber, 1 teal and 1 rose; blue only on the exam line;
at most 2 bold terms; at most 5 marked spans in total. Symbols and code are
always monospace and at least 20 px, the same size as the caption, never
smaller.

**Never highlight:**
- whole sentences
- citations
- words the learner already knows
- the answer before it is revealed (this includes titles)
- a term on its second appearance
- decoration

## 5. Writer's checklist for all ten blocks

- [ ] Every beat opens with a question, not a statement or a title that holds
  the answer.
- [ ] The example is tiny and fully readable before any notation appears.
- [ ] Each new term is defined in plain words at its first use. A grep for
  the block's glossary finds no term used before its defining step.
- [ ] Every result is built on screen (a tile moves, a row fills). Nothing
  appears finished.
- [ ] One idea per step. A board with more than one table, or more than 5
  rows appearing at once, is split.
- [ ] The **why** is visible. Put analogies in the idea line. `more` holds
  only citations.
- [ ] Caption ≤ 25 words, beside the element it explains, with ≥ 20 px text.
  Board text is no smaller than caption text.
- [ ] A Hinglish cue appears in at least every other beat, ≤ 8 words, and
  never carries the only explanation.
- [ ] About every second step asks the learner to act. Titles, columns,
  options and captions do not reveal the answer.
- [ ] Wrong feedback names the exact tile or symbol and pulses it. A retry is
  allowed.
- [ ] Each beat ends with one blue exam line. Exam cards are split into
  recipe → built answer → traps.
- [ ] Highlighted caption words match the board exactly (the `12` vs `12.`
  bug), and the step reads with sound off.
