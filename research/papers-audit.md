# Past-paper audit (2026-12-07)

The learner asked whether practice questions labelled "Mid-Sem", "Re-Mid" or
"Contest … Q X" match the papers, and whether diagrams were missing. Every
question that cites a paper was compared with the original PDF in
`sources/assessments/`. Each page was rendered to PNG and read alongside
its `pdftotext -layout` output. The rendered pages were then screenshotted in
the built v2 site at 1440 px width: `/compiler-design/papers/` and the block
practice sets.

## What was wrong

1. **Lines merged into one (worst, on the Papers page).** The notes builder
   (Python-Markdown) joins consecutive lines of a paragraph with a space. Every
   multi-line grammar and option list on the Papers page therefore showed as
   one line. For example, the Contest 1 grammar rendered as
   `S → XY X → XX | a Y → YY | b`. The Mid-Sem A productions (1)–(8), the Re-Mid
   grammar and FOLLOW sets, and all 20 Contest 2 MCQ option lists
   (`A. … B. … C. … D. …`) were merged the same way. Content fix: grammars and
   FOLLOW sets are now indented code blocks inside the question quote, and MCQ
   options are list items.
2. **Code mangled.** A fenced code block inside a `>` quote is not supported
   by the builder. In Contest 2 Set A B3 and Set B B3, the literal "```c" was
   printed, and `*x` was turned into italics, so the C code was unreadable.
   The blanks `____` beside it, and the Mid-Sem A Test Item 5 blank, rendered as
   bold/italic markers. Content fix: indented code blocks and escaped
   `\_` blanks.
3. **A question that referred to a figure it did not show.** Quiz `cd-02-11`
   said "that NFA" and gave the DFA as `1234 –a→ 234`. Practice shuffles
   questions, so the NFA from an earlier question was usually not on screen.
   The full arrow list is now in the prompt.
4. **Attribution.** Several labels were ambiguous, wrong or overstated:
   - Contest 2 has a Section A Q1–Q10 and a Section B Q1–Q4, so
     "Contest 2 Set A Q3" could mean either. Every label now names the section.
   - Two Re-Mid items were labelled "CD MidSem 2026 Written Set B", the file
     name, while the paper is the Re-Mid.
   - Some questions are the paper's grammar or automaton with a different
     question. Examples: LL(1) on the Re-Mid grammar, LALR merge on Mid-Sem A,
     non-terminals of the Contest 1 grammar, and one PDA move. These are now
     labelled "adapted from …".
   - Some lecture questions cited a paper question that asks something else.
     Examples: `cd-07-09` was cited as Set B Q1, and `cd-09-09` as Set A Q10.
     These are now labelled "(related: …)".
5. **Wording drift** in three verbatim MCQs ("using", "exact", "Turing
   Machine's") was restored to the paper's text.
6. **subject.js** said Contest 2 covered "basic blocks" (block 07) and
   "register allocation" (block 09). Neither appears in either set. The text now
   lists what was actually asked.

No figure was lost. The three diagrams were already recreated as text: the
Contest 1 ε-NFA, the Mid-Sem A LR(1) automaton and the Re-Mid LR(0)
automaton. They were checked edge by edge against the rendered pages and are
correct. They are now easier to read: one item per line, and a caption saying
how to read the table. The blank answer tables (GOTO pre-filled) were added
as real tables.

## Papers page (`subjects/compiler-design/notes/past-papers.md`)

| Source | Status | What changed |
| --- | --- | --- |
| Contest 1 Q1 | fixed | Grammar was merged into one line; now a code block. Wording and marks match. |
| Contest 1 Q2 | OK | Paper's figure (p. 2) is reproduced as an edge list, which checks against the diagram. The caption now says it is the diagram as a list. |
| Contest 1 Q3 | fixed | Grammar now in a code block (was one line already; for consistency). |
| Mid-Sem A Q1 | fixed | Productions (1)–(8) were merged; now a code block in the paper's 3-column layout. Automaton items one per line, with a caption. Blank table (GOTO pre-filled) added as a table, plus [10 marks]. Automaton checked state by state against p. 2. |
| Mid-Sem A Q2 | fixed | Code listings already matched pp. 3–5. Test Item 5 had the steps "1. flex 2. yacc" on one line, and its blank rendered as bold/italic; now a numbered list with a plain blank. |
| Re-Mid B Q1 | fixed | The long-form grammar, the 7 numbered productions and the 4 FOLLOW lines were merged; each is now a code block. Automaton items one per line; blank table added. Automaton checked against p. 2. |
| Re-Mid B Q2 | fixed | Program matched pp. 3–5. Test Item 5 input and output template now on their own lines. |
| Contest 2 Set A, A1–A8, A10 | fixed | Options merged into one paragraph; now one option per line. Text matches. |
| Contest 2 Set A, A9 | fixed | The four TAC options were written with " / "; now a table with each option's lines stacked, as in the paper. |
| Contest 2 Set A, B1, B2, B4 | fixed | Expression on its own line (B1); blank on its own line. |
| Contest 2 Set A, B3 | fixed | C code was mangled (literal ```c, `*x` italicised, blanks bold); now a code block. |
| Contest 2 Set A, C | OK | Match table matches p. 6. |
| Contest 2 Set B, A1–A10 | fixed | Options merged; now one per line. Text matches. |
| Contest 2 Set B, B1 | fixed | The paper's four lines ("main() calls A()" …) are now a code block. |
| Contest 2 Set B, B2, B4 | fixed | Blank on its own line. |
| Contest 2 Set B, B3 | fixed | C code was mangled the same way as Set A B3; now a code block. |
| Contest 2 Set B, C | OK | Match table matches p. 6. |

## Practice questions (`subjects/compiler-design/quiz/*.js`)

Status "label" means the question and data were right and only the source label changed.

| Item | Source label now | Status | What changed |
| --- | --- | --- | --- |
| cd-02-05 | Contest 1 Q2, first step of the answer | fixed | NFA arrows, start and accept state shown as a block, one arrow per line. |
| cd-02-10 | Contest 1 Q2, step of the answer | fixed | Same NFA block. |
| cd-02-11 | Contest 1 Q2, last two parts | fixed | Said "that NFA" without showing it; DFA states named `1234`. Now shows the NFA and names states as sets. |
| cd-03-10 | Mid-Sem Set A Q2, Test Item 2 | fixed | Added the `YYSTYPE` context and the rule as a code block; label was the file name. |
| cd-03-11 | Re-Mid Set B Q2, Item 3 (condition part) | fixed | Added the surrounding rule as code; says it is only part of Item 3; label said "MidSem Set B". |
| cd-03-12 | Re-Mid Set B Q2, Item 5 | label | Was "CD MidSem 2026 Written Set B Q2". |
| cd-03-13 | Mid-Sem Set A Q2, Test Item 5 (as multiple choice) | label | The paper asks for the command; this is the MCQ version. |
| cd-04-01 | adapted from Contest 1 Q1 (same grammar) | fixed | Grammar was one comma-separated line; now a block. Paper does not ask for non-terminals. The answer was stored as `s,x,y`; it is now `S, X, Y`, because the reveal shows the first `accept` entry. Matching ignores case. |
| cd-04-05 | Contest 1 Q1, first step of the proof | fixed | Grammar now a block. |
| cd-04-13 | adapted from Contest 1 Q3 (one move of the answer PDA) | fixed | Reworded; marked adapted. The answer was stored as `())s`; it now shows as `())S`. |
| cd-04-14 | adapted from Contest 1 Q3 | label | Marked adapted. |
| cd-05-11 | adapted from Re-Mid Set B Q1 (same grammar, new question) | fixed | Paper asks SLR, not LL(1); the prompt now says so. Grammar as a block. |
| cd-06-05 | adapted from Re-Mid Set B Q1 automaton, p. 2 | fixed | The grammar was not shown; now the paper's 7 productions and the I4 item set, so the learner can compare. The paper gives the automaton, so it never asks for goto. |
| cd-06-07 | Re-Mid Set B Q1, row 6 of the table | label | |
| cd-06-08 | Re-Mid Set B Q1, row 5 of the table | label | |
| cd-06-10 | adapted from Mid-Sem Set A Q1 automaton, p. 2 | fixed | Only 2 of the 8 productions were shown; now the full numbered grammar. The lookahead is printed in the paper's automaton. |
| cd-06-11 | Mid-Sem Set A Q1, one cell of the table | fixed | Used the paper's `.` dot and `, lookahead` notation unexplained; now explained, with the items one per line. |
| cd-06-12 | Mid-Sem Set A Q1, row 0 of the table | fixed | Explains the `.` dot and the `1/2` shorthand (two items, lookaheads 1 and 2); items one per line. |
| cd-06-13 | adapted from Mid-Sem Set A Q1 (extension, not asked) | label | LALR merge is not asked by the paper. |
| cd-06-19 | Mid-Sem Set A Q2, Test Item 5 | fixed | Added accepted orders such as `gcc -o result y.tab.c lex.yy.c`. The model answer with `-lm` is now first, so it is what the reveal shows. |
| cd-07-06 | Lecture 18 p. 6 (related: Contest 2 Set B Section C, row D) | label | |
| cd-07-08 | Contest 2 Set A Section A Q3 | fixed | Section added; wording restored ("using"). |
| cd-07-09 | Lecture 19 p. 9 (related: Contest 2 Set B Section A Q1) | label | Was presented as the paper's Q1, which asks a different question. |
| cd-07-11 | Contest 2 Set A Section B Q1 | OK | |
| cd-07-12 | Contest 2 Set A Section A Q9 | label | Options already stacked with `<pre>`. |
| cd-08-01 | Contest 2 Set A Section A Q2 | label | |
| cd-08-03 | Contest 2 Set B Section A Q6 | fixed | Wording restored to the paper's. |
| cd-08-07 | Lecture 24 linked notes (related: Contest 2 Set A Section C, row D) | label | Adds NTMs; not the paper's question. |
| cd-08-08 | Lecture 20 slide 13 (related: Contest 2 Set A Section C, row B) | label | |
| cd-08-09 | Contest 2 Set B Section A Q5 | label | |
| cd-08-10 | Contest 2 Set B Section A Q10 | fixed | Wording restored ("exact complement"). |
| cd-08-11 | Contest 2 Set B Section A Q2 | label | |
| cd-09-02 | Contest 2 Set B Section A Q8 | label | |
| cd-09-03 | Contest 2 Set B Section B Q1 | OK | |
| cd-09-08 | Contest 2 Set A Section B Q3 | fixed | Code was two inline lines without `main`; now the paper's code as a block, with its question. |
| cd-09-09 | Lecture 22 p. 13 (related: Contest 2 Set A Section A Q10) | label | Paper asks for the cause as an MCQ; this uses the lecture code. |

Items flagged by the parallel practice-bank audit (`research/practice-audit.md`) and fixed here: cd-03-11 (code context, fixed in the first pass), cd-04-01, cd-04-13, cd-06-05, cd-06-10, cd-06-11, cd-06-12 and cd-06-19.

## Other content touched

- `notes/05-predictive.md` Q5 was labelled "(from Re-Mid Set B Q1)" but asks
  for LL(1). It is now "adapted …". The FIRST and FOLLOW lines of Q4 and Q5
  no longer merge.
- The same scan found unescaped `*` and `_` turning into italics in three
  non-paper places: `05-predictive.md` FIRST(\*FT′), the `06-bottom-up.md`
  L = R and E\*E grammars, and the `08-turing-decidability.md` fill-in blanks.
  All are escaped.
- `subject.js`: the Contest 2 evidence for blocks 07 and 09 is corrected (see
  item 6 above).

## Left open

- **needs-figure:** none. Every paper figure is an automaton or a blank table,
  and each is now authored as a table.
- **needs-renderer:** none blocking. The cause of items 1–2 is the notes
  builder's normal Markdown behaviour (`tools/build_notes.py`,
  Python-Markdown). Line breaks inside a paragraph are joined, and fenced
  code inside `>` is not parsed. Authors should put grammars and code in
  indented (4-space) code blocks inside quotes and options in lists. A
  line like that could go in `subjects/AUTHORING.md`. Quiz HTML (`Rich`)
  renders `<pre>`, `<br>` and tables correctly.
- `npm run check` currently fails on `lessons/b03-lexer/walk.json` (c13 check
  answer key). That is in-progress lesson work, unrelated to this audit.
