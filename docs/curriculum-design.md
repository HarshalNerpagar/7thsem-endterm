# Curriculum design: how every block lesson is planned

Every lesson starts from a written blueprint, not from an old lesson. The
blueprint answers six questions in order. Its coverage matrix
then drives the film, the walkthrough and the practice, so no syllabus topic
is taught in one place and forgotten in another.

## The six questions

1. **What will the exam ask?** List the question types for the block with
   marks: MCQ facts (Contest 2 style), numericals, constructions and written
   answers (Contest 1 / mid-sem style). Use the past papers and the syllabus.
   Pick one **hook question**, a real or exam-shaped task the learner will
   be able to solve by the end. Show it in the first minute.
2. **What must the learner be able to do?** For every syllabus topic, write
   one objective at each level it is examined at:
   - **Recognise:** answer an MCQ or spot the right item.
   - **Produce:** compute, construct, trace or write.
   - **Explain:** justify in one exam sentence.
3. **In what order do the ideas build?** List the prerequisites from earlier
   blocks (recapped in under a minute), then order topics so each uses only
   what came before. Choose **one anchor example** that threads through the
   block, plus tiny side examples where the anchor cannot show a topic.
4. **Where do students go wrong?** List the misconceptions and the trap
   each one causes, plus the fix. Every misconception must appear as a
   predict question or a wrong option with feedback.
5. **What picture explains it?** For each big idea, choose one everyday
   analogy and one visual (what moves, what is highlighted, what stays
   visible). Show the evidence before the result.
6. **How do we know it worked?** Write the practice and map every objective
   to at least one check. End with the hook question solved on paper in the
   instructor's layout, with a mark split.

## Lesson architecture (same for every block)

- **Film, about 10–15 minutes** (the depth decides):
  1. The hook question on screen: "By the end you can do this."
  2. A recap of what is needed from earlier blocks, under a minute.
  3. One chapter per objective cluster. Each chapter goes: concrete example →
     plain idea → analogy → exam name or notation → evidence-before-result
     animation → pause and predict (answer hidden) → a one-line **exam card**
     on screen.
  4. The hook question solved in the instructor's written layout.
  5. A 30-second recap card listing what to write in the exam.
- **Walkthrough:** the same chapters, in the same order and with the same
  visuals, one move per step. About one step in three asks the learner to
  predict before revealing. Each chapter ends with an exam-card step.
- **Practice:** at least one check per objective. Mix MCQ, numerical/typed and
  "explain" checks. Add one blank-page paper question with a marked model answer.
- **Coverage matrix:** `blueprint.md` in the lesson folder maps each syllabus
  topic → objectives → film chapter → walkthrough steps → checks. A topic with
  an empty cell is not done.

## Production rules

- **Render in batches of two, in syllabus order.** Never more than two films
  render at once on the learner's Mac.
- Draft render at low quality to check timing and layout, then one final
  1080p render. Inspect sampled frames from every chapter.
- Verify every computed answer with a script before filming it.
- [docs/lesson-brief.md](lesson-brief.md) gives the file formats and the
  packaging steps.

---

## Blueprint seed · Block 01 · Compiler and regex foundations

**Exam targets.**
- MCQ facts on phases, tokens, ε/∅, the hierarchy and regex laws.
- Write a regex or regular definition (inside Contest 1 Q2 and Mid-Sem A Q2's
  `num` pattern).
- "Which phase catches this error?"

**Hook question.**
(a) List the tokens of `newval = oldval + 12`.
(b) Write regular definitions for an identifier and an unsigned number
    (with optional fraction and exponent).
(c) Name the phase that catches `@` in an identifier, a missing `;`, and
    adding an int to an array.

**Anchor example.** Lecture 01's `newval = oldval + 12`. Follow it through
every phase, then zoom into the lexer.

**Order and objectives.**
1. Compiler phases and architecture:
   - The six phases plus the symbol table and error handler.
   - Front end vs back end.
   - What each phase takes in and gives out, applied to the anchor.
   - Which phase catches which error.
2. Role of lexical analysis:
   - Reads characters and outputs tokens.
   - Removes whitespace and comments.
   - Fills the symbol table.
   - Does **not** check grammar.
   - Pattern vs lexeme vs token vs attribute.
3. Alphabet, strings, languages:
   - Σ, string, length |w|, ε.
   - Language as a set; ∅ vs {ε}.
   - Concatenation and Σ*.
4. Core operators:
   - Union, concatenation, star (and L⁺).
   - Precedence star > concat > union.
   - `a|b*` vs `(a|b)*`.
5. Extended operators and shorthand: `+ ? [a-z] [^…] .` and regular
   definitions.
6. Keywords, identifiers, literals, operators: the token classes, with
   keyword-vs-identifier priority.
7. Worked token patterns:
   - `letter(letter|digit)*`.
   - `digits(.digits)?(E[+-]?digits)?`.
   - Test strings that should match and strings that should not (`.5`, `12.`, `1E`).
8. Regular-language properties and equivalences:
   - Closure under union, concatenation, star, complement and intersection.
   - Laws such as `r|s = s|r`, `(r*)* = r*`, `εr = r`, `r(s|t) = rs|rt`,
     `(a|b)* = (a*b*)*`.
9. Formal language hierarchy:
   - Types 0–3 with their machines (TM, LBA, PDA, FA).
   - `aⁿbⁿ` is not regular, which is why the parser needs a CFG.

**Misconceptions to target.**
- ε vs ∅ vs {ε}.
- The lexer "checks syntax".
- Token vs lexeme.
- L* lacks ε.
- `ab*` means `(ab)*`.
- A keyword matches as an identifier.
- Type errors belong to the parser.
- Every string in Σ* is "infinite".

**Analogies.**
- Compiler: a translation office's assembly line.
- Lexer: cutting a sentence into words and tagging each word's type.
- Language: a club's membership list.
- Regex: the membership rule.
- Star: "repeat zero or more times; zero is allowed".
- Hierarchy: nested rings of machine power.

## Blueprint seed · Block 02 · DFA and NFA

**Exam targets.**
- Contest 1 Q2 (6 marks): ε-NFA → DFA, then the language and a regex.
- Predicted long answers: Thompson construction, minimization.
- MCQs on acceptance, ε-closure and equivalence.

**Hook question.** Contest 1 Q2 exactly as printed: convert, state L, write
the regex.

**Anchor example.** The instructor's `(a|b)*abb`, followed through the whole
chain: Thompson NFA (states 0–10) → subset construction → DFA → minimal
DFA → scanner. Finish with Contest 1 Q2.

**Order and objectives.**
1. States, transitions, acceptance:
   - Start state, accepting (double ring), the δ table.
   - A complete DFA has exactly one arrow per symbol per state; a missing
     arrow goes to a dead state.
2. DFA tracing:
   - Trace a string one symbol at a time.
   - Decide accept/reject only after the last symbol.
   - Describe L in words.
3. NFA and ε moves:
   - Several arrows on the same symbol, missing arrows, free ε moves.
4. NFA tracing and acceptance:
   - Track the *set* of current states.
   - Accept if **any** path ends in an accepting state.
   - ε-closure includes the state itself.
5. Equivalence of DFA, NFA and regex:
   - Each can be converted to the others.
   - The chain the rest of the block follows.
6. Thompson construction:
   - Base, union, concatenation (the instructor merges states) and star
     fragments.
   - Build `(a|b)*abb` step by step.
7. Subset construction:
   - ε-closure and move.
   - The instructor's table layout: ECLOSE column, joined state names,
     → start, + accepting, ∅ dead state.
   - The start state is ε-closure(start).
8. DFA minimization:
   - Remove unreachable states.
   - Partition into accepting and non-accepting groups.
   - Split by where each symbol leads, until stable; merge the groups.
9. Manual scanner layout:
   - A transition table or switch/case on the state.
   - Maximal munch: remember the last accepting position and retract.

**Misconceptions to target.**
- Accepting part-way through the string.
- Forgetting the dead state.
- An NFA that "must" take one particular path.
- The start set is {q0} instead of its ε-closure.
- A DFA set is accepting only if all its states are.
- Minimization merging an accepting state with a non-accepting one.
- The ε-closure leaving out the state itself.

**Analogies.**
- DFA: a board game with exactly one legal move for each dice face.
- NFA: clone yourself at each fork; you win if any clone wins.
- ε: a free teleporter.
- Subset construction: following the whole team of clones as one state.
- Minimization: merging rooms that behave identically on every input.
