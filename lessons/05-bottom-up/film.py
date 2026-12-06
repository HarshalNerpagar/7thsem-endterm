"""Render Bottom-up parsing (SLR, CLR, LALR) with ManimGL and the local Kokoro Heart model.

From the project root:
mkdir -p render-output/bottomup
CD_BOTTOMUP_TIMELINE=render-output/bottomup/timeline.json \
CD_BOTTOMUP_VOICE_CACHE=render-output/bottomup/voice \
  .venv/bin/manimgl lessons/05-bottom-up/film.py BottomUpFilm \
  -w -q --hd --fps 30 --video_dir render-output/bottomup --file_name lesson-raw

The timeline run also writes chapters.ffmeta beside timeline.json. Package with:
ffmpeg -i render-output/bottomup/lesson-raw.mp4 -i render-output/bottomup/chapters.ffmeta \
  -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v copy \
  -af loudnorm=I=-16:TP=-1.5:LRA=11 -c:a aac -b:a 128k -ar 48000 \
  -movflags +faststart lessons/05-bottom-up/video/lesson.mp4
ffmpeg -ss 420 -i lessons/05-bottom-up/video/lesson.mp4 -frames:v 1 \
  -vf scale=1280:-2 -q:v 3 lessons/05-bottom-up/video/lesson.jpg
Copy the chapter times from timeline.json into lesson.js.
Set CD_TTS_DIR to override ~/.local/share/compiler-study-tts.
CD_BOTTOMUP_VOICE_CACHE (optional) keeps the Heart clips between renders.

Every table and trace in this film was checked against assets/grammar-engine.js
and subjects/compiler-design/notes/06-bottom-up.md.
"""

import hashlib
import json
import os
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from textwrap import fill
import wave

import numpy as np
from manimlib import (
    Arrow, FadeIn, FadeOut, Line, RoundedRectangle, Scene, Text, TransformFromCopy, VGroup,
)


BG = "#0D1824"
PANEL = "#142637"
SURFACE = "#102030"
LINE = "#36516B"
INK = "#F2F6FA"
MUTED = "#B9CEE1"
TEAL = "#A4EED7"
GOLD = "#FFD194"
RED = "#FFB8BF"
GREEN_BOX = "#204740"
GOLD_BOX = "#473B2B"
RED_BOX = "#482E3C"

VOICE = "af_heart"
SPEED = 0.93

SYNTHESIZE = """
import json, sys
from pathlib import Path

import onnxruntime
import soundfile
from kokoro_onnx import Kokoro

model, out = map(Path, sys.argv[1:])
options = onnxruntime.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
session = onnxruntime.InferenceSession(
    str(model / "kokoro-v1.0.int8.onnx"), sess_options=options,
    providers=["CPUExecutionProvider"],
)
kokoro = Kokoro.from_session(session, str(model / "voices-v1.0.bin"))
for name, wording in json.load(sys.stdin):
    samples, rate = kokoro.create(
        wording, voice="af_heart", speed=0.93, sentence_pause=0.30, clause_pause=0.12,
    )
    soundfile.write(out / f"{name}.wav", samples, rate)
"""

# Each cue is (spoken by Heart, shown as the caption). A plain string is used for both.
SPEECH = {
    # 1 · Recap
    "recap_grammar": (
        "Here's the grammar we parse first. S goes to C C. C goes to little c then C, or to a single d. "
        "Each rule has a number, because the table refers to rules by number.",
        "First grammar: S → C C,  C → c C,  C → d. Each rule has a number, because the table "
        "will refer to rules by that number.",
    ),
    "recap_names": (
        "Little c and d are terminals: real tokens from the lexer. Capital S and C are non-terminals: "
        "names for groups we build. Dollar marks the end of the input.",
        "c and d are terminals: real tokens from the lexer. S and C are non-terminals: names for groups "
        "we build. $ marks the end of the input.",
    ),
    "recap_stack": (
        "Two tools from the last block. A stack, written with its top on the right. And FOLLOW of a name: "
        "the tokens that can come right after it. FOLLOW of C is c, d and dollar.",
        "Two tools from the last block: a stack, top on the right, and FOLLOW(A), the tokens that can "
        "come right after A. Here FOLLOW(C) = { c, d, $ }.",
    ),
    # 2 · Shift and reduce by hand
    "bu_idea": (
        "Top-down parsing started from S and guessed downward. Bottom-up parsing starts from the tokens "
        "and glues them upward until only S is left. Let's do that by hand for c d d.",
        "Top-down parsing started at S and guessed downward. Bottom-up parsing starts from the tokens "
        "and glues them upward until only S is left. Try c d d.",
    ),
    "bu_shift": (
        "A shift moves the next token onto the stack. Shift c. Shift d. The stack now holds c d, and one "
        "d is still unread.",
        "A shift moves the next token onto the stack. Shift c. Shift d. The stack holds c d; one d is "
        "still unread.",
    ),
    "bu_handle": (
        "The top d matches the whole right side of rule three, C goes to d. Replace it with C. That "
        "replacement is a reduce, and the matched part is called the handle.",
        "The top d is the whole right side of rule (3), C → d. Replace it with C. That is a reduce; "
        "the matched part is the handle.",
    ),
    "bu_predict": (
        "The stack says c C. The next token is d. Should we shift d, or reduce? Look for a whole right "
        "side on top of the stack.",
        "Predict: stack c C, next token d. Shift d, or reduce? Look for a whole right side on top of "
        "the stack.",
    ),
    "bu_reveal": (
        "Reduce. c C is the right side of rule two, so it becomes one C. Nothing else on top matches a "
        "rule, so now we shift the last d.",
        "Reduce: c C is the right side of rule (2), so it becomes one C. Nothing else matches, so shift "
        "the last d.",
    ),
    "bu_finish": (
        "Reduce d to C, then C C to S. Only S is left and the input is at dollar, so we accept. Read the "
        "forms from right to left and you get a rightmost derivation. That's the R in L R.",
        "Reduce d to C, then C C to S. Only S is left at $: accept. Read right to left, these forms are "
        "a rightmost derivation: the R in LR.",
    ),
    "bu_question": (
        "We chose each move by looking at the whole picture. A parser needs a rule it can follow one "
        "token at a time. That rule is a table, built from states.",
        "We chose each move by looking at the whole picture. A parser needs a rule it can follow one "
        "token at a time: a table built from states.",
    ),
    # 3 · Four actions
    "act_four": (
        "Every L R parser looks at two things: the state on top of its stack, and the next token. The "
        "table cell for that pair holds one of four actions.",
        "An LR parser looks at two things: the state on top of its stack and the next token. That "
        "table cell holds one of four actions.",
    ),
    "act_sr": (
        "s 2 means shift, then go to state 2. r 3 means reduce using production 3. The s number is a "
        "state. The r number is a rule. Mixing them up costs the whole table.",
        "s2 = shift, then go to state 2. r3 = reduce by production (3). The s number is a state; the r "
        "number is a rule. Never mix them.",
    ),
    "act_acc": (
        "Accept appears once: in the state holding S prime goes to S dot, under dollar. A blank cell "
        "means error. There is no legal move.",
        "acc appears once: in the state holding S′ → S•, under $. A blank cell means error: there is "
        "no legal move.",
    ),
    "act_config": (
        "On paper, a configuration is the stack and the unread input, top on the right. The lecture "
        "interleaves states and symbols, like zero, c, three. Or it lists them in separate columns.",
        "A configuration is (stack, unread input), top on the right. Lecture 13 interleaves states "
        "and symbols (0 c 3) or uses separate columns.",
    ),
    # 4 · Items
    "it_grammar": (
        "Now the lecture's own SLR example. Rule one: S goes to open bracket, S, close bracket, S. Rule "
        "two: S goes to epsilon. It makes balanced brackets. We add S prime goes to S as a new start.",
        "Lecture 13's SLR example: (1) S → ( S ) S,  (2) S → ε. It makes balanced brackets. Augment it "
        "with a new start rule S′ → S.",
    ),
    "it_dot": (
        "An item is a rule with a dot in it. The dot means: I've already seen everything on its left, "
        "and I hope to see what's on its right.",
        "An item is a rule with a dot. Left of the dot: already seen. Right of the dot: still hoped "
        "for.",
    ),
    "it_predict": (
        "How many items does S goes to open S close S have? Count the places where the dot can sit.",
        "Predict: how many items does S → ( S ) S have? Count the places the dot can sit.",
    ),
    "it_count": (
        "Five. Four symbols give five dot positions. The last one, with the dot at the end, is "
        "complete. Complete means: ready to reduce.",
        "Five: four symbols give five dot positions. The item with the dot at the end is complete: "
        "ready to reduce.",
    ),
    "it_eps": (
        "Epsilon has no symbols, so S goes to epsilon gives exactly one item: S goes to dot. It is "
        "already complete. Forgetting its reduce is the most common lost mark.",
        "S → ε has no symbols, so it gives one item: S → •. It is already complete. Forgetting its "
        "reduce is the most common lost mark.",
    ),
    # 5 · Closure and GOTO
    "cl_start": (
        "State I zero starts from S prime goes to dot S. We hope to see a whole S next.",
        "State I0 starts from S′ → •S: we hope to see a whole S next.",
    ),
    "cl_add": (
        "Hoping to see S means we are also at the start of every S rule. So add S goes to dot open S "
        "close S, and S goes to dot. That step is closure.",
        "Hoping for S means standing at the start of every S rule. Add S → •(S)S and S → •. That "
        "step is closure.",
    ),
    "cl_rule": (
        "The rule: whenever the dot sits before a non-terminal B, add every B rule with the dot at "
        "the far left. Repeat for the new items until nothing changes.",
        "Closure: dot before a non-terminal B → add every B → •γ. Repeat on the new items until "
        "nothing changes.",
    ),
    "gt_idea": (
        "GOTO answers: from this state, where do we go after reading one symbol? Take the items with "
        "the dot just before that symbol, and move the dot past it.",
        "GOTO(I, X): where do we go after reading X? Take the items with the dot just before X and "
        "move the dot past X.",
    ),
    "gt_move": (
        "From I zero on open bracket, only one item has the dot before it. Moving the dot gives S goes "
        "to open, dot S, close S.",
        "From I0 on ( only S → •(S)S has the dot before (. Moving the dot gives S → (•S)S.",
    ),
    "gt_close": (
        "The dot now sits before S, so close again: add both S rules. This new set is state I two.",
        "The dot now sits before S, so take the closure: add S → •(S)S and S → •. This set is I2.",
    ),
    "gt_predict": (
        "From I two, read another open bracket. Do we get a new state, or one we already have? "
        "Compare the whole set.",
        "Predict: from I2, read another (. A new state, or one we already have? Compare the whole "
        "item set.",
    ),
    "gt_same": (
        "The same three items come back, so it is I two again. Draw an arrow back to the old state "
        "instead of making a new one. That's how loops appear.",
        "The same three items come back: it is I2 again. Draw an arrow back instead of making a new "
        "state. That is how loops appear.",
    ),
    # 6 · Collection
    "co_build": (
        "Keep going. For every state and every symbol after a dot, compute GOTO. From I zero, S leads "
        "to I one, where S prime goes to S dot.",
        "Repeat for every state and every symbol after a dot. From I0, S leads to I1 = { S′ → S• }.",
    ),
    "co_more": (
        "From I two, S gives I three. From I three, close bracket gives I four, which closes again. "
        "From I four, S gives I five, the complete rule.",
        "I2 on S → I3. I3 on ) → I4, which closes again. I4 on S → I5, the complete item S → (S)S•.",
    ),
    "co_back": (
        "Open bracket from I two or I four leads back to I two. No new sets appear, so we stop. These "
        "six states are the canonical L R zero collection.",
        "( from I2 or I4 leads back to I2. No new sets appear, so stop. These six states are the "
        "canonical LR(0) collection.",
    ),
    # 7 · SLR table
    "sl_setup": (
        "Now turn the automaton into a table. One row per state. ACTION columns for the terminals and "
        "dollar. GOTO columns for the non-terminals.",
        "One row per state. ACTION columns for the terminals and $. GOTO columns for the "
        "non-terminals.",
    ),
    "sl_shift": (
        "Pass one, shifts. Each arrow on a terminal from state i to state j writes s j in row i. Open "
        "bracket goes to I two from rows zero, two and four. Close bracket goes from three to four.",
        "Pass 1, shifts: each terminal arrow i → j writes sj in row i. ( goes to I2 from rows 0, 2 "
        "and 4. ) goes from 3 to 4.",
    ),
    "sl_acc": (
        "Pass two, accept. I one holds S prime goes to S dot, so write acc under dollar.",
        "Pass 2, accept: I1 holds S′ → S•, so write acc under $.",
    ),
    "sl_follow": (
        "Pass three, reduces. SLR puts a complete item's reduce under every token in FOLLOW of its left "
        "side. Here FOLLOW of S is close bracket and dollar.",
        "Pass 3, reduces: SLR writes the reduce under every token in FOLLOW of the left side. "
        "FOLLOW(S) = { ), $ }.",
    ),
    "sl_predict": (
        "Row zero contains S goes to dot. That's rule two. Under which columns does r 2 go?",
        "Predict: row 0 contains S → •, rule (2). Under which columns does r2 go?",
    ),
    "sl_reduce": (
        "Under close bracket and dollar, in rows zero, two and four. Row five holds S goes to open S "
        "close S dot, rule one, so r 1 goes under the same two columns.",
        "r2 under ) and $ in rows 0, 2 and 4. Row 5 holds S → (S)S•, rule (1), so r1 goes under ) "
        "and $.",
    ),
    "sl_goto": (
        "GOTO columns copy the non-terminal arrows as plain numbers: one, three and five. No letter s "
        "there.",
        "GOTO columns copy the non-terminal arrows as plain numbers: 1, 3 and 5. No s in a GOTO cell.",
    ),
    "sl_verdict": (
        "Every cell holds at most one action. No shift reduce clash, and no reduce reduce clash. So "
        "this grammar is S L R one.",
        "Every cell holds at most one action: no shift-reduce or reduce-reduce conflict. So the "
        "grammar is SLR(1).",
    ),
    # 8 · Trace
    "tr_setup": (
        "Let's parse open bracket, close bracket. The stack starts with state zero. The input ends with "
        "dollar. Each row, look up the top state and the next token.",
        "Parse ( ). The stack starts as 0; the input ends with $. Each row: look up ACTION[top state, "
        "next token].",
    ),
    "tr_1": (
        "ACTION of zero and open bracket is s 2. Push the bracket and state two, and move past the "
        "bracket.",
        "ACTION[0, (] = s2. Push ( and 2, and advance the input.",
    ),
    "tr_2": (
        "ACTION of two and close bracket is r 2: S goes to epsilon. Epsilon pops nothing. GOTO of two "
        "and S is three, so push S and three. The input does not move.",
        "ACTION[2, )] = r2: S → ε pops nothing. GOTO[2, S] = 3, so push S 3. The input does not move.",
    ),
    "tr_3": (
        "ACTION of three and close bracket is s 4. Shift it.",
        "ACTION[3, )] = s4. Shift it.",
    ),
    "tr_4": (
        "At four with dollar, the cell says r 2 again. Pop nothing. GOTO of four and S is five.",
        "ACTION[4, $] = r2 again. Pop nothing; GOTO[4, S] = 5.",
    ),
    "tr_predict": (
        "State five with dollar gives r 1, S goes to open S close S. How many entries do we pop, and "
        "which state is left on top?",
        "Predict: ACTION[5, $] = r1, S → ( S ) S. How many entries do we pop, and which state is "
        "exposed?",
    ),
    "tr_5": (
        "Four symbols, each with its state: pop eight entries. State zero is exposed. GOTO of zero and "
        "S is one. Push S and one.",
        "4 symbols, each with its state: pop 8 entries. 0 is exposed. GOTO[0, S] = 1, so push S 1.",
    ),
    "tr_6": (
        "State one with dollar is accept. On paper, write each row as it was before its action, "
        "exactly like this trace.",
        "ACTION[1, $] = acc. On paper, write each row as it was before its action, exactly like this "
        "trace.",
    ),
    # 9 · Re-Mid B
    "rm_given": (
        "Here's the real mid-sem pattern. Re-Mid Set B gave the numbered grammar, the FOLLOW sets, the "
        "full automaton, and the GOTO columns. You fill ACTION and justify. Ten marks.",
        "Re-Mid Set B Q1 (10 marks) gave the numbered grammar, FOLLOW sets, the LR(0) automaton and "
        "the GOTO columns. You fill ACTION and justify.",
    ),
    "rm_shift": (
        "Pass one, arrow by arrow. I zero, I four and I nine each shift i to I four and u to I five. "
        "Don't miss the loop from I four back to itself on i.",
        "Pass 1, arrow by arrow: rows 0, 4 and 9 get s4 under i and s5 under u. Don't miss the loop "
        "I4 → I4 on i.",
    ),
    "rm_i5": (
        "I five holds M goes to u dot. That's rule four. FOLLOW of M is e and dollar, so r 4 goes under "
        "e, and under dollar.",
        "I5 holds M → u•, rule (4). FOLLOW(M) = { e, $ }, so r4 goes under e and under $.",
    ),
    "rm_predict": (
        "Now the state the marks hinge on. I six has two items with the dot before e, and the complete "
        "item S goes to M dot. Fill row six.",
        "Predict: I6 has two items with the dot before e, and the complete item S → M•. What goes in "
        "row 6?",
    ),
    "rm_i6": (
        "The e arrow goes to I nine, so s 9 under e. S goes to M dot is rule one, and FOLLOW of S is "
        "only dollar, so r 1 under dollar. Different columns. No conflict.",
        "The e arrow goes to I9: s9 under e. S → M• is rule (1) and FOLLOW(S) = { $ }: r1 under $ "
        "only. Different columns, no conflict.",
    ),
    "rm_justify": (
        "Write the justification in one sentence. Every ACTION cell has at most one entry. I six "
        "shifts on e but reduces only on dollar. So the grammar is S L R one.",
        "Justify: every ACTION cell has at most one entry. I6 shifts on e but reduces only on $. No "
        "conflict, so the grammar is SLR(1).",
    ),
    # 10 · LR(1) items
    "l1_why": (
        "FOLLOW is a summary for the whole grammar. Sometimes it is too generous and makes SLR clash. "
        "An L R one item carries one exact next token instead, called the lookahead.",
        "FOLLOW summarises the whole grammar and is sometimes too generous. An LR(1) item carries one "
        "exact next token: the lookahead.",
    ),
    "l1_note": (
        "We write it after a comma. A complete item with lookahead a means: reduce only if the next "
        "token is a.",
        "It is written after a comma: [A → α•, a] means reduce only if the next token is a.",
    ),
    "l1_start": (
        "Back to S goes to C C. State zero starts with S prime goes to dot S, comma dollar. Closure "
        "adds S goes to dot C C, comma dollar.",
        "For S → C C, I0 starts with [S′ → •S, $]. Closure adds [S → •C C, $].",
    ),
    "l1_predict": (
        "Now the dot is before the first C. When we add C goes to dot c C, which tokens can come right "
        "after that C? Look at what's written after it.",
        "Predict: dot before the first C. When we add C → •c C, which tokens can come right after that "
        "C?",
    ),
    "l1_first": (
        "After the first C comes another C, then the old lookahead dollar. FIRST of C dollar is c and "
        "d. So both C items get lookahead c slash d.",
        "After that C comes C, then the old lookahead $. FIRST(C $) = { c, d }, so both C items get "
        "lookahead c/d.",
    ),
    "l1_i2": (
        "In I two, the dot is before the last C. Nothing follows it except the old lookahead, so the "
        "new items get dollar only.",
        "In I2, [S → C•C, $]: nothing follows the last C except $. So its C items get $ only.",
    ),
    "l1_goto": (
        "GOTO moves the dot and copies the lookahead unchanged. Now I three and I six have the same "
        "items with different lookaheads. In L R one they are different states. That's why there are "
        "ten.",
        "GOTO moves the dot and copies the lookahead. I3 and I6 share items but differ in lookahead, "
        "so they stay separate: 10 states.",
    ),
    # 11 · CLR table
    "cr_rule": (
        "The canonical L R one table, or C L R, is built like SLR with one change. A complete item "
        "reduces only under its own lookahead, not all of FOLLOW.",
        "CLR(1) table = the SLR rules with one change: a complete item reduces only under its own "
        "lookahead, not all of FOLLOW.",
    ),
    "cr_rows": (
        "I four is C goes to d dot, comma c slash d: r 3 under c and d. I seven is the same item with "
        "dollar: r 3 under dollar only.",
        "I4 = [C → d•, c/d]: r3 under c and d. I7 = [C → d•, $]: r3 under $ only.",
    ),
    "cr_mida": (
        "Mid-Sem Set A asked exactly this. State six holds E goes to A dot, comma one, and F goes to A "
        "dot, comma two. State nine has the same items with the lookaheads swapped.",
        "Mid-Sem Set A Q1: State 6 = [E → A., 1], [F → A., 2]. State 9 has the same items with the "
        "lookaheads swapped.",
    ),
    "cr_predict": (
        "E goes to A is rule six, and F goes to A is rule seven. What goes in state nine, under the "
        "token one?",
        "Predict: E → A is rule (6) and F → A is rule (7). What goes in State 9 under 1?",
    ),
    "cr_reveal": (
        "r 7. In state nine, F goes to A has lookahead one. State six puts r 6 under one. Read each "
        "item's own lookahead. Never copy one row into the other.",
        "r7: in State 9, F → A has lookahead 1. State 6 puts r6 under 1. Read each item's own "
        "lookahead.",
    ),
    "cr_eps": (
        "And the trap. State zero holds A goes to dot, comma one slash two. Epsilon makes it complete, "
        "so r 8 goes under one and under two.",
        "The trap: State 0 holds [A → ., 1/2]. The ε rule is already complete, so r8 goes under 1 and "
        "under 2.",
    ),
    "cr_justify": (
        "No cell has two entries, so the grammar is canonical L R one. With FOLLOW instead, states six "
        "and nine would clash. That's why the paper asked for C L R.",
        "No cell has two entries, so the grammar is LR(1). With FOLLOW, States 6 and 9 would clash: "
        "that is why the paper asked for CLR.",
    ),
    # 12 · LALR
    "la_core": (
        "C L R can have many states. The core of a state is its items with the lookaheads erased. I "
        "three and I six have the same core. So do four and seven, and eight and nine.",
        "The core of a state = its items with lookaheads erased. I3 and I6 share a core. So do I4 and "
        "I7, and I8 and I9.",
    ),
    "la_merge": (
        "L A L R merges states with the same core and takes the union of their lookaheads. Name each by "
        "joining the numbers: thirty six, forty seven, eighty nine. Ten states become seven.",
        "LALR merges same-core states and unions their lookaheads. Name them by joining numbers: I36, "
        "I47, I89. 10 states become 7.",
    ),
    "la_table": (
        "In the table, every s 3 or s 6 becomes s 36. Row forty seven reduces by rule three under c, d "
        "and dollar together.",
        "In the table, s3 and s6 both become s36. Row 47 reduces by r3 under c, d and $ together.",
    ),
    "la_yacc": (
        "L A L R has as few states as SLR, but sharper lookaheads. That's the method Yacc, Bison and "
        "PLY use.",
        "LALR has as few states as SLR, with sharper lookaheads. Yacc, Bison and PLY all build LALR(1) "
        "tables.",
    ),
    "la_predict": (
        "Can merging create a new shift reduce conflict? Think about whether a shift ever uses the "
        "lookahead.",
        "Predict: can merging create a new shift-reduce conflict? Does a shift ever use the lookahead?",
    ),
    "la_rr": (
        "No. Shifts ignore lookaheads, so merging can't add a shift reduce clash. It can add a reduce "
        "reduce clash. In this lecture example, merging I six and I nine puts both reductions in the "
        "same cells.",
        "No: shifts ignore lookaheads. But merging can add a reduce-reduce conflict: Lecture 13's I6 + "
        "I9 put A → c and B → c in the same cells.",
    ),
    # 13 · Conflicts
    "cf_sr": (
        "A shift reduce conflict is one cell holding a shift and a reduce. In S goes to L equals R, "
        "SLR's state two shifts on equals, but FOLLOW of R also contains equals.",
        "Shift-reduce conflict: one cell holds a shift and a reduce. For S → L = R | R, SLR state 2 "
        "shifts on =, but FOLLOW(R) also has =.",
    ),
    "cf_sr_fix": (
        "Three fixes. Use C L R, whose lookahead for R goes to L is only dollar. Rewrite the grammar. "
        "Or pick one action by precedence. With no declaration, Yacc shifts.",
        "Fixes: use CLR (R → L• has lookahead $ only), rewrite the grammar, or choose by precedence. "
        "With no declaration, Yacc shifts.",
    ),
    "cf_rr": (
        "A reduce reduce conflict is one cell with two different reduces, like A goes to c dot and B "
        "goes to c dot. Fix it with C L R or a rewrite. Yacc picks the rule written first.",
        "Reduce-reduce conflict: two reduces in one cell (A → c•, B → c•). Fix with CLR or a "
        "rewrite. Yacc picks the rule written first.",
    ),
    "cf_amb": (
        "An ambiguous grammar always clashes. For E goes to E plus E, or E times E, state seven has "
        "read E plus E. On plus or times, it could reduce or keep shifting.",
        "Ambiguous E → E + E | E * E | ( E ) | id: state 7 has read E + E. On + or * it could reduce "
        "or shift.",
    ),
    "cf_predict": (
        "Times binds tighter than plus. In state seven, with times as the next token, should the "
        "parser shift or reduce?",
        "Predict: * binds tighter than +. In state 7 with * next, shift or reduce?",
    ),
    "cf_resolve": (
        "Shift. The times must group first, so keep reading. Under plus, reduce, because plus is left "
        "associative. These are exactly the choices percent left declarations produce.",
        "Shift s5: the * must group first. Under +, reduce r1: + is left-associative. Yacc's %left "
        "lines produce exactly these choices.",
    ),
    # 14 · Yacc, PLY, build
    "y_file": (
        "A Yacc file has three parts, split by percent percent lines. Declarations and token names. "
        "Then grammar rules with actions. Then C code, where main calls y y parse.",
        "A Yacc file has three parts split by %%: declarations (C code, %token), grammar rules with "
        "actions, then C code where main() calls yyparse().",
    ),
    "y_prec": (
        "Precedence lines go in the first part. Later lines bind tighter. Percent left groups left to "
        "right. Percent right, as for power, groups right to left.",
        "Precedence lines go in the declarations. Later lines bind tighter. %left groups left to "
        "right; %right (as for ^) groups right to left.",
    ),
    "y_vals": (
        "In an action, dollar dollar is the value of the left side. Dollar one and dollar three are the "
        "first and third symbols. The action runs each time the rule is reduced.",
        "In an action, $$ is the left side's value; $1 and $3 are the 1st and 3rd right-side symbols. "
        "It runs each time the rule is reduced.",
    ),
    "y_ply": (
        "PLY is the Python version. Each rule is the docstring of a p underscore function. p zero is "
        "dollar dollar. A precedence tuple replaces percent left. yacc dot yacc builds an L A L R table.",
        "PLY is Python Lex-Yacc: each rule is a p_ function's docstring, p[0] is $$, a precedence tuple "
        "replaces %left, and yacc.yacc() builds LALR.",
    ),
    "y_build": (
        "To build: bison dash d y writes y dot tab dot c and its header. flex writes lex dot y y dot c. "
        "gcc compiles both into one program. y y parse calls y y lex for each token.",
        "Build: bison -dy calc.y → y.tab.c + y.tab.h; flex calc.l → lex.yy.c; gcc lex.yy.c y.tab.c -o "
        "calc. yyparse() calls yylex() per token.",
    ),
    # 15 · Recipe
    "rc_recipe": (
        "In the exam, number the rules. Pass one: terminal arrows give shifts. Pass two: accept. Pass "
        "three: complete items reduce, under FOLLOW for SLR, under the lookahead for C L R and L A L R.",
        "Exam recipe: number the rules. Pass 1: terminal arrows → sN. Pass 2: acc. Pass 3: complete "
        "items → rN under FOLLOW (SLR) or the lookahead (CLR, LALR).",
    ),
    "rc_finish": (
        "Then scan for any cell with two entries, and write your one line verdict. Next, the "
        "walkthrough. Then fill a fresh table on paper.",
        "Then scan for a cell with two entries and write the one-line verdict. Next: the walkthrough, "
        "then a fresh table on paper.",
    ),
}


def spoken(key):
    value = SPEECH[key]
    return value[0] if isinstance(value, tuple) else value


def shown(key):
    value = SPEECH[key]
    return value[1] if isinstance(value, tuple) else value


def at(x, y):
    return np.array([x, y, 0.0])


def label(value, size, color=INK, *, width=None, mono=False, bold=False):
    item = Text(
        value, font="Menlo" if mono else "Avenir Next", font_size=size,
        fill_color=color, weight="BOLD" if bold else "NORMAL",
    )
    if width and item.get_width() > width:
        item.set_width(width)
    return item


def left(value, x, y, size, color=INK, **kwargs):
    item = label(value, size, color, **kwargs)
    return item.move_to(at(x + item.get_width() / 2, y))


def centered(value, x, y, size, color=INK, **kwargs):
    return label(value, size, color, **kwargs).move_to(at(x, y))


def box(w, h, x, y, *, fill_color=PANEL, border=LINE, width=1.6):
    return RoundedRectangle(
        width=w, height=h, corner_radius=0.12, stroke_color=border,
        stroke_width=width, fill_color=fill_color, fill_opacity=1,
    ).move_to(at(x, y))


FILLS = {TEAL: GREEN_BOX, GOLD: GOLD_BOX, RED: RED_BOX}


def tile(value, x, y, color=INK, *, w=0.80, h=0.72, size=34):
    return VGroup(
        box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color == INK else color),
        centered(value, x, y, size, color, mono=True, bold=True),
    )


def row(name, value, x, y, *, w=4.80, color=INK, size=31):
    return VGroup(
        box(w, 0.97, x, y),
        left(name, x - w / 2 + 0.20, y + 0.26, 20, MUTED, bold=True, width=w - 0.40),
        left(value, x - w / 2 + 0.20, y - 0.14, size, color, mono=True, width=w - 0.40),
    )


def rule(value, x, y, color=INK, *, w=4.80, size=31):
    return VGroup(box(w, 0.70, x, y), centered(value, x, y, size, color, mono=True, width=w - 0.36))


def grid_cell(value, x, y, w, h, color=INK, size=26):
    return VGroup(
        box(w - 0.06, h - 0.06, x, y, fill_color=FILLS.get(color, PANEL),
            border=LINE if color in (INK, MUTED) else color),
        centered(value, x, y, size, color, mono=True, width=w - 0.16),
    )


def ring(mob, color=GOLD, buff=0.06):
    return RoundedRectangle(
        width=mob.get_width() + 2 * buff, height=mob.get_height() + 2 * buff, corner_radius=0.08,
        stroke_color=color, stroke_width=5, fill_opacity=0,
    ).move_to(mob.get_center())


def arrow(x1, y1, x2, y2, color=MUTED):
    return Arrow(at(x1, y1), at(x2, y2), buff=0.04, thickness=2.6, fill_color=color)


def state_box(name, lines, x, y, w, *, size=24, line_h=0.40, color=INK):
    """A state drawn as in the papers: a name on top and one item per line."""
    h = 0.52 + line_h * len(lines)
    top = y + h / 2
    frame = box(w, h, x, y, fill_color=PANEL, border=TEAL if color == TEAL else LINE)
    title = left(name, x - w / 2 + 0.14, top - 0.20, 19, TEAL, bold=True)
    items = [left(text, x - w / 2 + 0.22, top - 0.50 - i * line_h, size, color, mono=True, width=w - 0.36)
             for i, text in enumerate(lines)]
    return VGroup(frame, title, *items), items


class Grid:
    """Row-and-column table. Cells are keyed (row index, column index)."""

    def __init__(self, columns, rows, x0, ytop, name_w, col_w, row_h, *, gap_before=None, size=26,
                 heading="STATE"):
        self.columns, self.rows = columns, rows
        self.x0, self.ytop, self.name_w, self.col_w, self.row_h = x0, ytop, name_w, col_w, row_h
        self.gap_before, self.size = gap_before, size
        self.header = [grid_cell(heading, x0 + name_w / 2, ytop - row_h / 2, name_w, row_h, MUTED, 20)]
        self.header += [grid_cell(c, self.cx(j), ytop - row_h / 2, col_w, row_h, MUTED, size)
                        for j, c in enumerate(columns)]
        self.names = [grid_cell(str(r), x0 + name_w / 2, self.cy(i), name_w, row_h, MUTED, size)
                      for i, r in enumerate(rows)]
        self.cells = {(i, j): self.make(i, j, "·", MUTED) for i in range(len(rows)) for j in range(len(columns))}

    def cx(self, j):
        gap = 0.12 if self.gap_before is not None and j >= self.gap_before else 0
        return self.x0 + self.name_w + gap + self.col_w * (j + 0.5)

    def cy(self, i):
        return self.ytop - self.row_h * (i + 1.5)

    def make(self, i, j, value, color=INK):
        return grid_cell(value, self.cx(j), self.cy(i), self.col_w, self.row_h, color, self.size)

    def all(self):
        return [*self.header, *self.names, *self.cells.values()]


def act_color(value):
    if value in ("·", ""):
        return MUTED
    if value.startswith("r"):
        return GOLD
    if "/" in value:
        return RED
    return TEAL


class BottomUpFilm(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.scene_items = []
        self.chapters = []
        self.add(
            left("COMPILER DESIGN  /  BOTTOM-UP PARSING", -6.22, 3.54, 23, TEAL, bold=True),
            Line(at(-6.23, 2.50), at(6.23, 2.50), stroke_color=LINE, stroke_width=2),
            box(12.50, 4.70, 0, 0.02, fill_color=SURFACE),
            box(12.50, 1.16, 0, -3.02, fill_color=PANEL),
        )
        default_model = Path.home() / ".local/share/compiler-study-tts"
        model = Path(os.environ.get("CD_TTS_DIR", default_model))
        with TemporaryDirectory(prefix="bottomup-voice-") as scratch:
            cache = Path(os.environ.get("CD_BOTTOMUP_VOICE_CACHE") or scratch)
            cache.mkdir(parents=True, exist_ok=True)
            self.voice_paths = {}
            missing = []
            for key in SPEECH:
                digest = hashlib.sha1(f"{VOICE}|{SPEED}|{spoken(key)}".encode()).hexdigest()[:16]
                self.voice_paths[key] = cache / f"{digest}.wav"
                if not self.voice_paths[key].exists():
                    missing.append([digest, spoken(key)])
            if missing:
                run([str(model / "venv/bin/python"), "-c", SYNTHESIZE, str(model), str(cache)],
                    input=json.dumps(missing), text=True, check=True)
            self.recap()
            self.shift_reduce()
            self.four_actions()
            self.items()
            self.closure_goto()
            self.collection()
            self.slr_table()
            self.slr_trace()
            self.remid()
            self.lr1_items()
            self.clr_table()
            self.lalr()
            self.conflicts()
            self.yacc()
            self.recipe()
        if timeline := os.environ.get("CD_BOTTOMUP_TIMELINE"):
            self.write_timeline(Path(timeline))

    def write_timeline(self, path):
        duration = round(self.get_time(), 3)
        path.write_text(json.dumps({"chapters": self.chapters, "duration": duration}, indent=2) + "\n",
                        encoding="utf-8")
        end_times = [chapter["time"] for chapter in self.chapters[1:]] + [duration]
        with path.with_name("chapters.ffmeta").open("w", encoding="utf-8") as metadata:
            print(";FFMETADATA1\ntitle=Bottom-up parsing: SLR, CLR and LALR", file=metadata)
            for chapter, end in zip(self.chapters, end_times):
                print(f'\n[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(chapter["time"] * 1000)}'
                      f'\nEND={round(end * 1000)}\ntitle={chapter["title"]}', file=metadata)

    # ---- shared motion -------------------------------------------------------------------

    def chapter(self, title, step, *items):
        time = round(self.get_time(), 3)
        self.chapters.append({"title": title, "step": step, "time": time})
        print(f"{time:.2f} | {title}", flush=True)
        if self.scene_items:
            self.clear(*self.scene_items)
        heading = left(title, -6.22, 2.99, 42, bold=True, width=11.5)
        self.reveal(heading, *items)

    def reveal(self, *items):
        if not items:
            return
        self.play(*(FadeIn(item) for item in items), run_time=0.30)
        self.scene_items.extend(items)

    def clear(self, *items):
        items = [item for item in items if item in self.scene_items]
        if not items:
            return
        self.play(*(FadeOut(item) for item in items), run_time=0.22)
        for item in items:
            self.scene_items.remove(item)

    def keep_heading(self):
        """Clear everything except the chapter heading."""
        self.clear(*self.scene_items[1:])

    def copy(self, source, target):
        self.play(TransformFromCopy(source, target, path_arc=-0.13), run_time=0.55)
        self.scene_items.append(target)

    def set_cell(self, grid, key, value, color=None):
        old = grid.cells[key]
        new = grid.make(*key, value, color or act_color(value))
        self.clear(old)
        self.reveal(new)
        grid.cells[key] = new
        return new

    def fill_cells(self, grid, entries):
        olds, news = [], []
        for key, value in entries:
            olds.append(grid.cells[key])
            grid.cells[key] = grid.make(*key, value, act_color(value))
            news.append(grid.cells[key])
        self.clear(*olds)
        self.reveal(*news)

    def cue(self, key, motion=None, *, at_fraction=0.28, hold=0.48):
        path = self.voice_paths[key]
        with wave.open(str(path)) as clip:
            duration = clip.getnframes() / clip.getframerate()
        caption = left(fill(shown(key), width=96), -5.96, -3.02, 26, width=11.91)
        if caption.get_height() > 0.94:
            caption.set_height(0.94)
            caption.move_to(at(-5.96 + caption.get_width() / 2, -3.02))
        self.add(caption)
        start = self.get_time()
        self.add_sound(str(path), time_offset=0.12)
        if motion:
            self.wait(0.12 + duration * at_fraction)
            motion()
        self.wait(max(0.12, start + duration + 0.12 + hold - self.get_time()))
        self.remove(caption)

    def predict(self, key, text, x=-5.9, y=-1.95, hold=4.4, width=11.6):
        prompt = left("PREDICT  ·  " + text, x, y, 25, GOLD, bold=True, width=width)
        self.reveal(prompt)
        self.cue(key, hold=hold)
        self.clear(prompt)

    # ---- 1 · recap ---------------------------------------------------------------------

    def recap(self):
        rules = [rule(text, -3.25, y, w=5.6) for text, y in
                 (("(1)  S → C C", 1.62), ("(2)  C → c C", 0.82), ("(3)  C → d", 0.02))]
        self.chapter("What bottom-up parsing needs", 1,
                     left("GRAMMAR  ·  NUMBERED PRODUCTIONS", -6.0, 2.18, 20, TEAL, bold=True), *rules)
        self.cue("recap_grammar")
        self.cue("recap_names", lambda: self.reveal(
            row("Terminals · real input tokens", "c   d   $", 3.15, 1.62, w=5.7, color=TEAL),
            row("Non-terminals · names we build", "S   C", 3.15, 0.47, w=5.7, color=GOLD),
        ))
        self.cue("recap_stack", lambda: self.reveal(
            row("Stack · top on the right", "0  c  3  ← top", -3.25, -1.25, w=5.6),
            row("FOLLOW(C) · what can come after C", "{ c, d, $ }", 3.15, -1.25, w=5.7, color=GOLD),
        ))

    # ---- 2 · shift and reduce by hand ----------------------------------------------------

    def shift_reduce(self):
        self.chapter("Shift and reduce: glue tokens into S", 2)
        self.reveal(
            left("STACK  /  TOP ON RIGHT", -5.55, 2.02, 21, TEAL, bold=True),
            left("UNREAD INPUT", 0.53, 2.02, 21, GOLD, bold=True),
            box(5.48, 1.13, -2.98, 1.10), box(5.48, 1.13, 3.07, 1.10),
            left("(1) S → C C    (2) C → c C    (3) C → d", 0.40, 0.08, 23, MUTED, mono=True),
        )
        self.stack_text, self.input_text = "", "cdd$"
        self.stack_tiles, self.input_tiles = [], self.make_input("cdd$")
        self.action = left("Start: empty stack, all of c d d unread.", -5.55, -0.70, 27, MUTED)
        self.cue("bu_idea", lambda: self.reveal(*self.input_tiles, self.action))

        def two_shifts():
            self.hand_move("c", "dd$", "shift c")
            self.wait(0.9)
            self.hand_move("cd", "d$", "shift d")

        self.cue("bu_shift", two_shifts, at_fraction=0.22)

        def handle():
            mark = ring(self.stack_tiles[-1])
            self.reveal(mark)
            self.wait(1.2)
            self.clear(mark)
            self.hand_move("cC", "d$", "reduce by (3) C → d   ·   handle = d")

        self.cue("bu_handle", handle, at_fraction=0.15)
        self.predict("bu_predict", "stack c C, next d: shift or reduce?", y=-1.40)

        def reduce_then_shift():
            mark = ring(VGroup(*self.stack_tiles[-2:]))
            self.reveal(mark)
            self.wait(0.8)
            self.clear(mark)
            self.hand_move("C", "d$", "reduce by (2) C → c C")
            self.wait(1.6)
            self.hand_move("Cd", "$", "shift d")

        self.cue("bu_reveal", reduce_then_shift, at_fraction=0.08)

        def finish():
            self.hand_move("CC", "$", "reduce by (3) C → d")
            self.wait(0.9)
            self.hand_move("S", "$", "reduce by (1) S → C C   →   accept", TEAL)
            self.reveal(left("c d d   ⇐   c C d   ⇐   C d   ⇐   C C   ⇐   S", -5.55, -1.45, 27, GOLD,
                             mono=True, width=11.0))

        self.cue("bu_finish", finish, at_fraction=0.05)
        self.cue("bu_question", lambda: self.reveal(
            left("Next: a table decides each move from (state, next token).", -5.55, -2.00, 25, TEAL,
                 bold=True),
        ))

    def make_stack(self, text):
        return [tile(s, -5.14 + i * 0.91, 1.10, TEAL if i == len(text) - 1 else INK)
                for i, s in enumerate(text)]

    def make_input(self, text):
        return [tile(s, 0.91 + i * 0.91, 1.10, GOLD if i == 0 else INK) for i, s in enumerate(text)]

    def hand_move(self, new_stack, new_input, wording, color=INK):
        same = 0
        for i, (a, b) in enumerate(zip(self.stack_text, new_stack)):
            last_old, last_new = i == len(self.stack_text) - 1, i == len(new_stack) - 1
            if a != b or last_old != last_new:
                break
            same += 1
        stack = self.make_stack(new_stack)
        stack[:same] = self.stack_tiles[:same]
        moved = new_input != self.input_text
        unread = self.make_input(new_input) if moved else self.input_tiles
        action = left(wording, -5.55, -0.70, 27, color, mono=True, width=11.0)
        self.clear(self.action, *self.stack_tiles[same:], *(self.input_tiles if moved else ()))
        self.reveal(action, *stack[same:], *(unread if moved else ()))
        self.stack_tiles, self.input_tiles, self.action = stack, unread, action
        self.stack_text, self.input_text = new_stack, new_input

    # ---- 3 · four actions ----------------------------------------------------------------

    def four_actions(self):
        self.chapter("Four actions in one table: s, r, acc, blank", 5)
        self.cue("act_four", lambda: self.reveal(
            left("ACTION[ state on top ,  next token ]", -3.2, 1.95, 30, GOLD, mono=True),
        ))
        self.cue("act_sr", lambda: self.reveal(
            row("Shift · push token, go to STATE 2", "s2", -3.15, 1.0, w=5.9, color=TEAL),
            row("Reduce · use PRODUCTION (3)", "r3", 3.15, 1.0, w=5.9, color=GOLD),
        ))
        self.cue("act_acc", lambda: self.reveal(
            row("Accept · state with S′ → S•, column $", "acc", -3.15, -0.15, w=5.9, color=TEAL),
            row("Error · nothing in the cell", "blank", 3.15, -0.15, w=5.9, color=RED),
        ))
        self.cue("act_config", lambda: self.reveal(
            left("Layout 1   Stack 0 c 3 d 4   |  Input d $", -5.9, -1.28, 25, INK, mono=True, width=11.6),
            left("Layout 2   STACK 0 3 4  |  SYMBOLS c d  |  INPUT d $", -5.9, -1.85, 25, MUTED, mono=True,
                 width=11.6),
        ))

    # ---- 4 · items ---------------------------------------------------------------------

    def items(self):
        self.chapter("Items: a rule with a dot", 7,
                     left("LECTURE 13 pp. 15–17", -6.0, 2.18, 20, TEAL, bold=True))
        self.cue("it_grammar", lambda: self.reveal(
            rule("(1)  S → ( S ) S", -3.25, 1.55, w=5.6),
            rule("(2)  S → ε", -3.25, 0.70, w=5.6),
            row("Augment · new start rule", "S′ → S", -3.25, -0.35, w=5.6, color=TEAL),
        ))
        self.cue("it_dot", lambda: self.reveal(
            left("•  =  seen  |  hoped for", 0.75, 2.02, 26, GOLD, bold=True),
            left("S → •(S)S", 0.95, 1.45, 30, INK, mono=True),
            left("S → (•S)S", 0.95, 0.90, 30, INK, mono=True),
        ), at_fraction=0.4)
        self.predict("it_predict", "how many items does S → ( S ) S have?", y=-1.45)
        self.cue("it_count", lambda: self.reveal(
            left("S → (S•)S", 0.95, 0.35, 30, INK, mono=True),
            left("S → (S)•S", 0.95, -0.20, 30, INK, mono=True),
            left("S → (S)S•   complete", 0.95, -0.75, 30, TEAL, mono=True),
        ), at_fraction=0.10)
        self.cue("it_eps", lambda: self.reveal(
            row("S → ε gives exactly one item · already complete", "S → •", 3.15, -1.75, w=5.8, color=GOLD),
        ))

    # ---- 5 · closure and GOTO ------------------------------------------------------------

    def closure_goto(self):
        i0, i0_lines = state_box("I0", ["S′ → •S", "S → •(S)S", "S → •"], -3.6, 1.0, 4.2, size=30, line_h=0.52)
        i2, i2_lines = state_box("I2 = GOTO(I0, ( )", ["S → (•S)S", "S → •(S)S", "S → •"], 3.0, 1.0, 4.6,
                                 size=30, line_h=0.52)
        frame0 = VGroup(i0[0], i0[1])
        self.chapter("Closure and GOTO build the states", 9, frame0)
        self.cue("cl_start", lambda: self.reveal(i0_lines[0]), at_fraction=0.2)

        def add_closure():
            mark = ring(i0_lines[0])
            self.reveal(mark)
            self.wait(0.8)
            self.clear(mark)
            self.reveal(i0_lines[1], i0_lines[2])

        self.cue("cl_add", add_closure, at_fraction=0.30)
        self.cue("cl_rule", lambda: self.reveal(
            left("closure: dot before B  →  add every B → •γ, repeat", -5.9, -0.85, 25, TEAL, mono=True,
                 width=11.6),
        ))
        self.cue("gt_idea", lambda: self.reveal(
            VGroup(i2[0], i2[1]), arrow(-1.45, 1.35, 0.65, 1.35, GOLD), centered("(", -0.40, 1.62, 32, GOLD, mono=True),
        ))

        def move_dot():
            mark = ring(i0_lines[1])
            self.reveal(mark)
            self.wait(0.6)
            self.copy(i0_lines[1], i2_lines[0])
            self.clear(mark)

        self.cue("gt_move", move_dot, at_fraction=0.35)
        self.cue("gt_close", lambda: self.reveal(i2_lines[1], i2_lines[2]), at_fraction=0.35)
        self.predict("gt_predict", "GOTO(I2, ( ) is a new state, or an old one?", y=-1.55)
        self.cue("gt_same", lambda: self.reveal(
            left("GOTO(I2, ( ) = { S → (•S)S, S → •(S)S, S → • } = I2   →  arrow back", -5.9, -1.55, 24,
                 GOLD, mono=True, width=11.6),
        ), at_fraction=0.12)

    # ---- 6 · canonical collection ----------------------------------------------------------

    def collection(self):
        specs = {
            "I0": (["S′ → •S", "S → •(S)S", "S → •"], -4.2, 1.20),
            "I2": (["S → (•S)S", "S → •(S)S", "S → •"], 0.0, 1.20),
            "I4": (["S → (S)•S", "S → •(S)S", "S → •"], 4.2, 1.20),
            "I1": (["S′ → S•"], -4.2, -1.28),
            "I3": (["S → (S•)S"], 0.0, -1.28),
            "I5": (["S → (S)S•"], 4.2, -1.28),
        }
        boxes = {name: state_box(name, lines, x, y, 2.9, size=24)[0] for name, (lines, x, y) in specs.items()}
        self.chapter("The canonical LR(0) collection", 13, boxes["I0"])

        def label_at(text, x, y, color=GOLD):
            return centered(text, x, y, 30, color, mono=True, bold=True)

        self.cue("co_build", lambda: self.reveal(
            arrow(-4.2, 0.33, -4.2, -0.78), label_at("S", -3.95, -0.22), boxes["I1"],
        ), at_fraction=0.45)

        def more():
            self.reveal(arrow(-2.75, 1.45, -1.45, 1.45), label_at("(", -2.1, 1.72), boxes["I2"])
            self.wait(1.0)
            self.reveal(arrow(0, 0.33, 0, -0.78), label_at("S", 0.25, -0.22), boxes["I3"])
            self.wait(1.6)
            self.reveal(arrow(1.45, -0.95, 2.95, 0.30), label_at(")", 2.45, -0.62), boxes["I4"])
            self.wait(1.6)
            self.reveal(arrow(4.2, 0.33, 4.2, -0.78), label_at("S", 4.45, -0.22), boxes["I5"])

        self.cue("co_more", more, at_fraction=0.02)
        self.cue("co_back", lambda: self.reveal(
            arrow(2.75, 0.85, 1.45, 0.85), label_at("(", 2.1, 0.60),
            left("( loops: I2 → I2 and I4 → I2", -5.65, -2.10, 22, GOLD, bold=True),
        ), at_fraction=0.10)

    # ---- 7 · SLR table ----------------------------------------------------------------

    def slr_lines(self, x=-6.05, y0=1.88, step=0.58, size=22):
        data = [
            ("I0", "S′→•S  S→•(S)S  S→•", "( 2   S 1"),
            ("I1", "S′→S•", "$ acc"),
            ("I2", "S→(•S)S  S→•(S)S  S→•", "( 2   S 3"),
            ("I3", "S→(S•)S", ") 4"),
            ("I4", "S→(S)•S  S→•(S)S  S→•", "( 2   S 5"),
            ("I5", "S→(S)S•", ""),
        ]
        lines = []
        for i, (name, items, arrows) in enumerate(data):
            y = y0 - i * step
            lines.append(VGroup(
                left(name, x, y, size, TEAL, mono=True, bold=True),
                left(items, x + 0.55, y, size, INK, mono=True, width=3.85),
                left(arrows, x + 4.55, y, size - 2, MUTED, mono=True),
            ))
        return lines

    def slr_table(self):
        lines = self.slr_lines()
        grid = Grid(["(", ")", "$", "S"], range(6), 0.55, 2.25, 0.85, 1.15, 0.57, gap_before=3)
        self.chapter("Fill the SLR(1) table", 15, *lines)
        self.cue("sl_setup", lambda: self.reveal(
            *grid.all(),
            left("(1) S → (S)S    (2) S → ε", -6.05, -1.55, 22, MUTED, mono=True),
        ))

        def shifts():
            for k in (0, 2, 4):
                self.set_cell(grid, (k, 0), "s2")
            self.wait(0.5)
            self.set_cell(grid, (3, 1), "s4")

        self.cue("sl_shift", shifts, at_fraction=0.50)
        self.cue("sl_acc", lambda: self.set_cell(grid, (1, 2), "acc"), at_fraction=0.45)
        self.cue("sl_follow", lambda: self.reveal(
            left("FOLLOW(S) = { ), $ }", -6.05, -2.02, 25, GOLD, mono=True, bold=True),
        ), at_fraction=0.60)
        self.predict("sl_predict", "row 0, S → •: which columns get r2?", x=0.65, y=-2.05, width=5.5)

        def reduces():
            self.fill_cells(grid, [((k, c), "r2") for k in (0, 2, 4) for c in (1, 2)])
            self.wait(1.5)
            self.fill_cells(grid, [((5, 1), "r1"), ((5, 2), "r1")])

        self.cue("sl_reduce", reduces, at_fraction=0.08)
        self.cue("sl_goto", lambda: self.fill_cells(grid, [((0, 3), "1"), ((2, 3), "3"), ((4, 3), "5")]),
                 at_fraction=0.35)
        self.cue("sl_verdict", lambda: self.reveal(
            left("≤ 1 entry per cell  →  SLR(1)", 0.65, -2.07, 25, TEAL, bold=True),
        ))

    # ---- 8 · SLR trace ----------------------------------------------------------------

    def slr_trace(self):
        table = {
            0: ["s2", "r2", "r2", "1"], 1: ["", "", "acc", ""], 2: ["s2", "r2", "r2", "3"],
            3: ["", "s4", "", ""], 4: ["s2", "r2", "r2", "5"], 5: ["", "r1", "r1", ""],
        }
        grid = Grid(["(", ")", "$", "S"], range(6), 0.80, 2.20, 0.70, 1.05, 0.52, gap_before=3, size=24)
        for r, values in table.items():
            for c, v in enumerate(values):
                grid.cells[(r, c)] = grid.make(r, c, v or "·", act_color(v) if v else MUTED)
        # A three-column written trace, laid out like Lecture 13 p. 17.
        widths = [3.05, 1.15, 2.45]
        xs = [-6.15 + sum(widths[:j]) + widths[j] / 2 for j in range(3)]
        header = [grid_cell(name, xs[j], 2.20 - 0.26, widths[j], 0.52, MUTED, 20)
                  for j, name in enumerate(("STACK (top right)", "INPUT", "ACTION"))]

        def trace_row(i, stack, unread, action="", color=INK):
            y = 2.20 - 0.52 * (i + 1.5)
            return [grid_cell(stack, xs[0], y, widths[0], 0.52, INK, 23),
                    grid_cell(unread, xs[1], y, widths[1], 0.52, INK, 23),
                    grid_cell(action or "", xs[2], y, widths[2], 0.52, color, 22)]

        moves = [
            ("0", "( ) $", "shift 2", (0, 0), None, "tr_1"),
            ("0 ( 2", ") $", "r2: S → ε", (2, 1), (2, 3), "tr_2"),
            ("0 ( 2 S 3", ") $", "shift 4", (3, 1), None, "tr_3"),
            ("0 ( 2 S 3 ) 4", "$", "r2: S → ε", (4, 2), (4, 3), "tr_4"),
            ("0 ( 2 S 3 ) 4 S 5", "$", "r1: S → (S)S", (5, 2), (0, 3), "tr_5"),
            ("0 S 1", "$", "accept", (1, 2), None, "tr_6"),
        ]
        self.chapter("Trace ( ) with the table", 19, *grid.all(), *header)
        rows = []

        def start():
            rows.append(trace_row(0, "0", "( ) $"))
            self.reveal(*rows[0][:2])

        self.cue("tr_setup", start, at_fraction=0.30)
        for i, (stack, unread, action, cell, goto_cell, key) in enumerate(moves):
            if key == "tr_5":
                self.predict("tr_predict", "r1 pops how many entries? Which state is exposed?", x=-6.15,
                             y=-1.95)

            def step(i=i, action=action, cell=cell, goto_cell=goto_cell):
                mark = ring(grid.cells[cell])
                self.reveal(mark)
                self.wait(0.7)
                color = TEAL if action.startswith(("shift", "accept")) else GOLD
                filled = trace_row(i, "", "", action, color)[2]
                self.reveal(filled)
                marks = [mark]
                if goto_cell is not None:
                    self.wait(0.6)
                    goto_mark = ring(grid.cells[goto_cell], TEAL)
                    self.reveal(goto_mark)
                    marks.append(goto_mark)
                self.wait(0.6)
                if i + 1 < len(moves):
                    nxt = trace_row(i + 1, moves[i + 1][0], moves[i + 1][1])
                    self.reveal(*nxt[:2])
                self.clear(*marks)

            self.cue(key, step, at_fraction=0.18)

    # ---- 9 · Re-Mid B ----------------------------------------------------------------

    def remid(self):
        columns = ["i", "e", "u", "$", "S", "M", "O", "T"]
        grid = Grid(columns, range(12), 0.40, 2.32, 0.60, 0.63, 0.34, gap_before=4, size=22)
        gotos = {0: {4: "1", 5: "2", 6: "3"}, 4: {4: "8", 5: "6", 6: "3", 7: "7"}, 9: {5: "10", 6: "11"}}
        for r, entries in gotos.items():
            for c, v in entries.items():
                grid.cells[(r, c)] = grid.make(r, c, v, INK)
        given = [
            left("(1) S → M   (2) S → O   (3) M → i M e M", -6.05, 1.95, 21, INK, mono=True, width=6.1),
            left("(4) M → u   (5) O → i T   (6) T → M e O", -6.05, 1.55, 21, INK, mono=True, width=6.1),
            left("(7) T → S", -6.05, 1.15, 21, INK, mono=True),
            left("FOLLOW: S {$}  M {e,$}  O {$}  T {$}", -6.05, 0.68, 21, GOLD, mono=True, width=6.1),
        ]
        self.chapter("Exam pattern: Re-Mid B, fill ACTION from the automaton", 24, *given)
        self.cue("rm_given", lambda: self.reveal(*grid.all()), at_fraction=0.45)

        def shifts():
            self.fill_cells(grid, [((r, 0), "s4") for r in (0, 4, 9)] + [((r, 2), "s5") for r in (0, 4, 9)])
            self.wait(0.6)
            self.set_cell(grid, (1, 3), "acc")

        self.cue("rm_shift", shifts, at_fraction=0.35)
        i5, i5_lines = state_box("I5", ["M → u•"], -4.85, -0.35, 2.4, size=24)

        def fill_i5():
            self.reveal(i5)
            self.wait(0.8)
            self.fill_cells(grid, [((5, 1), "r4"), ((5, 3), "r4")])

        self.cue("rm_i5", fill_i5, at_fraction=0.25)
        i6, i6_lines = state_box("I6   e → I9", ["M → i M•e M", "T → M•e O", "S → M•"], -1.85, -0.85, 3.3,
                                 size=23)
        self.reveal(i6)
        self.predict("rm_predict", "row 6: which cells, which entries?", x=-6.05, y=-2.05, width=6.1)

        def fill_i6():
            marks = [ring(i6_lines[0]), ring(i6_lines[1])]
            self.reveal(*marks)
            self.set_cell(grid, (6, 1), "s9")
            self.wait(1.4)
            self.clear(*marks)
            mark = ring(i6_lines[2], TEAL)
            self.reveal(mark)
            self.set_cell(grid, (6, 3), "r1")
            self.wait(1.0)
            self.clear(mark)

        self.cue("rm_i6", fill_i6, at_fraction=0.10)

        def rest():
            self.fill_cells(grid, [((2, 3), "r1"), ((3, 3), "r2"), ((7, 3), "r5"), ((8, 3), "r7"),
                                   ((10, 1), "r3"), ((10, 3), "r3"), ((11, 3), "r6")])
            self.reveal(left("No cell has two entries  →  SLR(1)", -6.05, -2.05, 25, TEAL, bold=True))

        self.cue("rm_justify", rest, at_fraction=0.25)

    # ---- 10 · LR(1) items ----------------------------------------------------------------

    def lr1_items(self):
        i0, lines = state_box("I0  (LR(1) items)", ["S′ → •S, $", "S → •C C, $", "C → •c C, c/d", "C → •d, c/d"],
                              -3.30, -0.35, 5.0, size=28, line_h=0.50)
        self.chapter("LR(1) items carry a lookahead", 30,
                     left("(1) S → C C   (2) C → c C   (3) C → d", -5.8, 1.98, 24, MUTED, mono=True))
        self.cue("l1_why", lambda: self.reveal(
            row("LR(1) item = item + one next token", "[ A → α•β , a ]", 3.15, 1.55, w=5.8, color=GOLD),
        ))
        self.cue("l1_note", lambda: self.reveal(
            row("Complete item: reduce only when next = a", "[ A → α• , a ]", 3.15, 0.45, w=5.8, color=TEAL),
        ))
        self.cue("l1_start", lambda: self.reveal(VGroup(i0[0], i0[1]), lines[0], lines[1]), at_fraction=0.35)
        mark = ring(lines[1])
        self.reveal(mark)
        self.predict("l1_predict", "lookahead for the new C items?", x=0.35, y=-0.70, width=5.8)
        self.clear(mark)

        def first():
            self.reveal(left("after C:  C $   →   FIRST(C $) = { c, d }", 0.35, -0.70, 22, GOLD, mono=True,
                             width=5.8))
            self.wait(1.4)
            self.reveal(lines[2], lines[3])

        self.cue("l1_first", first, at_fraction=0.20)
        self.cue("l1_i2", lambda: self.reveal(
            left("I2: [S → C•C, $]  →  [C → •c C, $]  [C → •d, $]", 0.35, -1.25, 22, TEAL, mono=True,
                 width=5.8),
        ), at_fraction=0.30)
        self.cue("l1_goto", lambda: self.reveal(
            left("I3 [C → c•C, c/d]  ≠  I6 [C → c•C, $]   →  10 states", 0.35, -1.85, 22, GOLD, mono=True,
                 width=5.8),
        ), at_fraction=0.40)

    # ---- 11 · CLR table ----------------------------------------------------------------

    def clr_table(self):
        self.chapter("CLR(1): reduce only on the item's lookahead", 33)
        i4 = state_box("I4", ["C → d•, c/d"], -4.6, 1.30, 3.0, size=26)
        i7 = state_box("I7", ["C → d•, $"], -1.35, 1.30, 3.0, size=26)
        grid = Grid(["c", "d", "$"], [4, 7], 1.0, 2.05, 0.8, 1.2, 0.55)
        self.cue("cr_rule", lambda: self.reveal(i4[0], i7[0], *grid.all()))

        def rows():
            self.fill_cells(grid, [((0, 0), "r3"), ((0, 1), "r3")])
            self.wait(1.4)
            self.set_cell(grid, (1, 2), "r3")

        self.cue("cr_rows", rows, at_fraction=0.20)
        self.keep_heading()
        s6 = state_box("State 6", ["E → A., 1", "F → A., 2"], -4.6, 0.85, 3.0, size=26)
        s9 = state_box("State 9", ["E → A., 2", "F → A., 1"], -1.35, 0.85, 3.0, size=26)
        prods = left("(6) E → A   (7) F → A   (8) A → ε", -6.0, 1.98, 23, MUTED, mono=True)
        grid = Grid(["1", "2", "$"], [0, 6, 9], 1.0, 2.05, 0.8, 1.2, 0.55)
        def mida():
            self.reveal(prods, s6[0], s9[0], *grid.all())
            self.wait(2.2)
            self.fill_cells(grid, [((1, 0), "r6"), ((1, 1), "r7")])

        self.cue("cr_mida", mida, at_fraction=0.15)
        self.predict("cr_predict", "State 9, column 1?", x=-6.0, y=-0.65, width=6.4)

        def reveal9():
            mark = ring(s9[1][1])
            self.reveal(mark)
            self.set_cell(grid, (2, 0), "r7")
            self.wait(0.8)
            self.set_cell(grid, (2, 1), "r6")
            self.clear(mark)

        self.cue("cr_reveal", reveal9, at_fraction=0.08)
        s0 = left("State 0 contains  A → ., 1/2   (complete!)", -6.0, -0.65, 24, GOLD, mono=True, width=6.4)

        def eps():
            self.reveal(s0)
            self.wait(1.0)
            self.fill_cells(grid, [((0, 0), "r8"), ((0, 1), "r8")])

        self.cue("cr_eps", eps, at_fraction=0.30)
        self.cue("cr_justify", lambda: self.reveal(
            left("No cell has two entries  →  canonical LR(1)", -6.0, -1.35, 25, TEAL, bold=True),
            left("SLR would put r6 and r7 under both 1 and 2: FOLLOW(E) = FOLLOW(F) = {1, 2}", -6.0, -1.95,
                 22, RED, width=11.8),
        ))

    # ---- 12 · LALR ---------------------------------------------------------------------

    def lalr(self):
        pairs = [
            ("I3 [c/d]  +  I6 [$]", "C → c•C  …", "I36", "C → c•C, c/d/$  …", 1.45),
            ("I4 [c/d]  +  I7 [$]", "C → d•", "I47", "C → d•, c/d/$", 0.30),
            ("I8 [c/d]  +  I9 [$]", "C → cC•", "I89", "C → cC•, c/d/$", -0.85),
        ]
        lefts = [row(f"{name}  ·  same core", core, -3.25, y, w=5.6) for name, core, _, _, y in pairs]
        rights = [row(f"{merged}  ·  union of lookaheads", items, 3.25, y, w=5.6, color=TEAL)
                  for _, _, merged, items, y in pairs]
        self.chapter("LALR(1): merge states with the same core", 35)
        self.cue("la_core", lambda: self.reveal(*lefts), at_fraction=0.35)

        def merge():
            for a, b in zip(lefts, rights):
                self.copy(a, b)
                self.wait(0.5)

        self.cue("la_merge", merge, at_fraction=0.30)
        self.cue("la_table", lambda: self.reveal(
            left("s3, s6 → s36    s4, s7 → s47    GOTO 8, 9 → 89    row 47: r3 under c, d, $", -5.9, -1.75,
                 22, GOLD, mono=True, width=11.7),
        ), at_fraction=0.20)
        self.cue("la_yacc", lambda: self.reveal(
            left("Same state count as SLR (7)  ·  Yacc, Bison, PLY build LALR(1)", -5.9, -2.12, 22, TEAL,
                 bold=True, width=11.7),
        ))
        self.keep_heading()
        self.predict("la_predict", "can merging create a NEW shift-reduce conflict?", y=1.95)

        def rr():
            self.reveal(
                row("CLR I6 (after a c)", "A → c•, d   B → c•, e", -4.15, 0.95, w=3.95),
                row("CLR I9 (after b c)", "A → c•, e   B → c•, d", 0.0, 0.95, w=3.95),
            )
            self.wait(2.0)
            self.reveal(
                row("LALR I69 · merged", "A → c•, d/e  B → c•, d/e", 4.15, 0.95, w=3.95, color=RED),
                left("Under d: reduce A or B?  Under e: reduce A or B?  →  reduce-reduce conflict", -5.9,
                     -0.35, 24, RED, width=11.7),
                left("Shifts never use lookaheads, so merging adds no new shift-reduce conflict.", -5.9,
                     -0.95, 24, TEAL, width=11.7),
            )

        self.cue("la_rr", rr, at_fraction=0.10)

    # ---- 13 · conflicts ----------------------------------------------------------------

    def conflicts(self):
        self.chapter("Conflicts: cause, detection, resolution", 38)
        self.cue("cf_sr", lambda: self.reveal(
            row("SLR state 2 · S → L = R | R", "S → L•=R   R → L•", -3.20, 1.55, w=5.7),
            row("FOLLOW(R)", "{ =, $ }", -3.20, 0.45, w=5.7, color=GOLD),
            row("ACTION[2, =]", "s6 / r5   shift-reduce", 3.20, 1.55, w=5.7, color=RED),
        ), at_fraction=0.35)
        self.cue("cf_sr_fix", lambda: self.reveal(
            row("Fix", "CLR · rewrite · precedence", 3.20, 0.45, w=5.7, color=TEAL),
        ))
        self.cue("cf_rr", lambda: self.reveal(
            row("Reduce-reduce · two complete items", "A → c•   B → c•   r5 / r6", -3.20, -0.70, w=5.7, color=RED),
            row("Yacc defaults", "S/R → shift   R/R → first rule", 3.20, -0.70, w=5.7, color=GOLD),
        ), at_fraction=0.35)
        self.keep_heading()
        grid = Grid(["id", "+", "*", "(", ")", "$"], [7], 0.10, 1.60, 0.8, 0.85, 0.62)
        i7 = state_box("I7", ["E → E+E•", "E → E•+E", "E → E•*E"], -4.55, 0.55, 3.0, size=24)
        cells = [((0, 1), "s4/r1"), ((0, 2), "s5/r1"), ((0, 4), "r1"), ((0, 5), "r1")]

        def amb():
            self.reveal(
                left("(1) E → E+E  (2) E → E*E  (3) E → (E)  (4) E → id", -5.9, 1.98, 23, MUTED, mono=True,
                     width=11.6),
                i7[0], *grid.all(),
            )
            self.wait(1.2)
            self.fill_cells(grid, cells)

        self.cue("cf_amb", amb, at_fraction=0.10)
        self.predict("cf_predict", "state 7, next token *: shift or reduce?", x=0.15, y=-1.05, width=5.9)

        def resolve():
            self.set_cell(grid, (0, 2), "s5", TEAL)
            self.wait(1.4)
            self.set_cell(grid, (0, 1), "r1", GOLD)
            self.reveal(
                left("%left '+'", 0.15, -1.05, 26, TEAL, mono=True),
                left("%left '*'    ← later line binds tighter", 0.15, -1.55, 26, TEAL, mono=True, width=6.0),
            )

        self.cue("cf_resolve", resolve, at_fraction=0.08)

    # ---- 14 · Yacc, PLY, build --------------------------------------------------------------

    def yacc(self):
        code = [
            ("%{  #include <stdio.h>  int yylex(); void yyerror(const char*);  %}", MUTED),
            ("%token NUM", INK),
            ("%left '+' '-'", TEAL),
            ("%left '*' '/'", TEAL),
            ("%right '^'", TEAL),
            ("%%", GOLD),
            ("expr : expr '+' expr   { $$ = $1 + $3; }", INK),
            ("  | NUM ;", INK),
            ("%%", GOLD),
            ("int main() { yyparse(); return 0; }", MUTED),
        ]
        lines = [left(text, -6.0 + (0.62 if text.startswith("  |") else 0), 2.00 - i * 0.40, 22, color,
                      mono=True, width=7.0) for i, (text, color) in enumerate(code)]
        self.chapter("Yacc, PLY and the build", 41)
        self.cue("y_file", lambda: self.reveal(
            *lines,
            left("1 · declarations", 1.55, 1.40, 23, MUTED, bold=True),
            left("2 · rules + actions", 1.55, -0.40, 23, MUTED, bold=True),
            left("3 · C code", 1.55, -1.60, 23, MUTED, bold=True),
        ), at_fraction=0.30)
        self.cue("y_prec", lambda: self.reveal(
            left("%left / %right: lowest line first, later line = tighter", 1.55, 0.95, 21, TEAL, width=4.6),
        ))
        self.cue("y_vals", lambda: self.reveal(
            left("$$ = left side   $1, $3 = 1st, 3rd symbols", 1.55, -0.85, 21, GOLD, width=4.6),
        ))
        self.keep_heading()
        self.cue("y_ply", lambda: self.reveal(
            row("Yacc rule  →  PLY", "def p_expr_plus(p): 'expr : expr PLUS expr'", -3.20, 1.55, w=5.7, size=24),
            row("$$  $1  $3  →  PLY", "p[0] = p[1] + p[3]", 3.20, 1.55, w=5.7),
            row("%left lines  →  PLY", "precedence = (('left','PLUS'),…)", -3.20, 0.45, w=5.7, size=24),
            row("yyparse()  →  PLY", "yacc.yacc().parse(text)", 3.20, 0.45, w=5.7, size=26),
        ), at_fraction=0.20)
        self.cue("y_build", lambda: self.reveal(
            left("bison -dy calc.y   →  y.tab.c + y.tab.h", -5.9, -0.65, 24, INK, mono=True),
            left("flex calc.l        →  lex.yy.c", -5.9, -1.15, 24, INK, mono=True),
            left("gcc lex.yy.c y.tab.c -o calc", -5.9, -1.65, 24, TEAL, mono=True),
            left("main → yyparse() → yylex()", 1.9, -1.15, 24, GOLD, mono=True, width=4.2),
        ), at_fraction=0.10)

    # ---- 15 · recipe ---------------------------------------------------------------------

    def recipe(self):
        steps = [
            ("0", "Write the numbered productions above the table.", INK),
            ("1", "Terminal arrow i → j:  sj in row i  (include loops).", TEAL),
            ("2", "S′ → S•:  acc under $ only.", TEAL),
            ("3", "Complete A → α• (also A → •):  rN under FOLLOW(A) or its lookahead.", GOLD),
            ("4", "Non-terminal arrow i → j:  plain j in GOTO.", INK),
            ("5", "No cell with two entries  →  SLR(1) / LR(1) / LALR(1).", TEAL),
        ]
        items = []
        for i, (n, text, color) in enumerate(steps):
            y = 1.85 - i * 0.68
            items += [tile(n, -5.6, y, color, w=0.62, h=0.56, size=26), left(text, -5.05, y, 27, color, width=10.9)]
        self.chapter("Exam recipe: fill any LR table", 45)
        self.cue("rc_recipe", lambda: self.reveal(*items), at_fraction=0.10)
        self.cue("rc_finish", hold=2.2)
