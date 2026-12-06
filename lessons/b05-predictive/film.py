"""Block 05 · Predictive parsing (LL(1)), rendered with ManimGL and the local Kokoro Heart voice.

From the project root (draft, then final):
    mkdir -p render-output/b05
    CD_B05_TIMELINE=render-output/b05/timeline.json CD_VOICE_CACHE=render-output/b05/voice \
      PYTHONDONTWRITEBYTECODE=1 .venv/bin/manimgl lessons/b05-predictive/film.py B05Film \
      -w -l --fps 15 --video_dir render-output/b05 --file_name draft
    (final: replace "-l --fps 15" with "--hd --fps 30" and --file_name lesson-raw)

The timeline JSON holds chapter start times; a chapters.ffmeta file is written beside it.
Package (audio loudness-normalised, video copied, fast-start):
    ffmpeg -i render-output/b05/lesson-raw.mp4 -i render-output/b05/chapters.ffmeta \
      -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v copy \
      -af loudnorm=I=-14:TP=-1.5:LRA=7 -c:a aac -b:a 160k -ar 48000 \
      -movflags +faststart lessons/b05-predictive/video/lesson.mp4

Every FIRST/FOLLOW set, table cell and trace on screen was checked with assets/grammar-engine.js
and an independent Python script (panic mode included); see blueprint.md "Verification".
Stack top is on the RIGHT, as the instructor writes it. Set CD_TTS_DIR to override
~/.local/share/compiler-study-tts.
"""

import json
import os
from hashlib import sha1
from pathlib import Path
from shutil import copyfile
from subprocess import run
from tempfile import TemporaryDirectory
from textwrap import fill
import wave

import numpy as np
from manimlib import (
    Arrow, FadeIn, FadeOut, Line, RoundedRectangle, Scene, Text,
    Transform, TransformFromCopy, VGroup,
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
EDGE = "#8FA7BD"
UP = np.array([0.0, 1.0, 0.0])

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
for number, wording in enumerate(json.load(sys.stdin)):
    samples, rate = kokoro.create(
        wording, voice="af_heart", speed=0.93, sentence_pause=0.30, clause_pause=0.12,
    )
    soundfile.write(out / f"{number}.wav", samples, rate)
"""

# Spoken words. A plain string is both spoken and shown. A (spoken, shown) pair lets Heart
# hear "E prime" while the caption shows E′.
SPEECH = {
    # 0 · hook and recap
    "hook": ("Here is a full L L one question, built from your lecture ten grammar. Remove left recursion, find FIRST and FOLLOW, build the table, decide if it is L L one, and parse id plus id times id.",
             "Here is a full LL(1) question, built from your Lecture 10 grammar. Remove left recursion, find FIRST and FOLLOW, build the table, decide if it is LL(1), and parse id+id*id."),
    "hook2": "No past paper has asked it yet, but her lectures solve every piece. By the end of this film you can write the whole answer.",
    "recap1": "A quick recap from the grammar block. Capital letters are non-terminals: names still to be expanded. Symbols like id and plus are terminals: the real tokens.",
    "recap2": ("A leftmost derivation always expands the leftmost non-terminal first. And in her traces, the stack starts with dollar on the left, so the top is on the right.",
               "A leftmost derivation always expands the leftmost non-terminal first. In her traces the stack starts with $ on the left, so the top is on the right."),
    "p0": ("Pause. In the stack dollar, E prime, T prime, F, which symbol is on top?",
           "Pause. In the stack $E′T′F, which symbol is on top?"),
    "a0": "F, the rightmost symbol. It was pushed last, so the parser looks at it next.",
    # 1 · top-down and recursive descent
    "t1": "A top-down parser starts at the start symbol, the root, and grows the tree down until the leaves spell the input. Here is her example: a, b, b, a.",
    "t2": "Each step expands the leftmost non-terminal. So top-down parsing builds a leftmost derivation.",
    "t3": "Recursive descent writes one procedure per non-terminal. A terminal means: match it, and move on. A non-terminal means: call its procedure.",
    "t4": "With two alternatives, the procedure looks at the current token to choose. On a, take the first branch. On b, the second.",
    "p1": ("Pause. For A goes to a A, b B, or epsilon, the current token is c, and c can follow A. What should proc A do?",
           "Pause. For A → aA | bB | ε, the current token is c, and c can follow A. What should proc A do?"),
    "a1": ("Apply the epsilon rule, and return without reading. Her slide says: choose epsilon when the token is in FOLLOW of A.",
           "Apply the ε rule, and return without reading. Her slide says: choose ε when the token is in FOLLOW(A)."),
    "card1": ("Exam card. One procedure per non-terminal. Case on the current token. Match terminals, call non-terminals. Epsilon on FOLLOW.",
              "Exam card. One procedure per non-terminal. Case on the current token. Match terminals, call non-terminals. ε on FOLLOW."),
    # 2 · backtracking
    "b1": "Now a grammar where guessing goes wrong. S goes to a B c, and B goes to b c, or b. The input is a, b, c.",
    "b2": "Match a. B tries its first rule, b c, and uses up both the b and the c.",
    "p2": "Pause. S still needs a c, but the input is finished. What does a backtracking parser do?",
    "b3": "It rewinds the input to just after a, and tries B goes to b. Now S finds its c. Success.",
    "b4": ("That undo and retry can take exponential time, so her slide calls it not efficient. A predictive parser never guesses. One lookahead token picks the rule, but the grammar must be L L one.",
           "Undo-and-retry can take exponential time, so her slide calls it not efficient. A predictive parser never guesses: one lookahead token picks the rule, but the grammar must be LL(1)."),
    "card2": "Exam card. Consuming means match and advance. Backtracking rewinds and tries the next rule. Predictive parsing never backtracks.",
    # 3 · left recursion
    "l1": "First obstacle: left recursion. In E goes to E plus T, the very first thing proc E does is call E.",
    "p3": "Pause. How many tokens does E read before calling itself again?",
    "a3": ("Zero. It calls E, which calls E, forever, without reading anything. So a left recursive grammar is never L L one.",
           "Zero. It calls E, which calls E, forever, without reading anything. So a left-recursive grammar is never LL(1)."),
    "l2": ("The fix. A goes to A alpha, or beta, makes one beta, then any number of alphas. So write beta first, then a new A prime that repeats alpha, or stops with epsilon.",
           "The fix. A → Aα | β makes one β, then any number of α. So write β first, then a new A′ that repeats α, or stops with ε."),
    "l3": ("For E, alpha is plus T, and beta is T. So E goes to T E prime, and E prime goes to plus T E prime, or epsilon. T works the same way, with times F.",
           "For E, α is +T and β is T. So E → TE′, and E′ → +TE′ | ε. T works the same way, with *F."),
    "l4": "Left recursion can also hide. S goes to A a, and A goes to S c. So S gives A a, which gives S c a. S is back in front: indirect left recursion.",
    "l5": ("To remove it, substitute S's rules into A. A goes to A a c, b c, or d. Then remove the direct recursion with the same formula.",
           "To remove it, substitute S's rules into A: A → Aac | bc | d. Then remove the direct recursion with the same formula."),
    "card3": ("Exam card. A goes to beta A prime. A prime goes to alpha A prime, or epsilon. Never forget the epsilon.",
              "Exam card. A → βA′. A′ → αA′ | ε. Never forget the ε."),
    # 4 · left factoring
    "f1": "Second obstacle: two rules that start the same way. Both if statement rules begin with: if, E, then, S.",
    "p4": "Pause. The lookahead is if. Which rule should the parser choose?",
    "f2": ("It cannot tell. Both start with if. So pull the shared part out, and decide after it. The else part goes to else S, or epsilon.",
           "It cannot tell: both start with if. So pull the shared part out, and decide after it. else_part → else S | ε."),
    "f3": ("Sometimes you factor twice. A goes to a d, a, a b, a b c, or b. Factor out a. A prime still has b, and b c. Factor out b, and A double prime goes to epsilon, or c.",
           "Sometimes you factor twice. A → ad | a | ab | abc | b. Factor out a. A′ still has b and bc. Factor out b, and A″ → ε | c."),
    "card4": ("Exam card. Her order: remove left recursion, then left factor, then check the table. There is no guarantee the result is L L one.",
              "Exam card. Her order: remove left recursion, then left factor, then check the table. There is no guarantee the result is LL(1)."),
    # 5 · FIRST
    "s1": ("The grammar is ready. FIRST of a symbol is the set of tokens that can begin what it produces. If it can produce nothing, epsilon is in FIRST too.",
           "The grammar is ready. FIRST of a symbol is the set of tokens that can begin what it produces. If it can produce nothing, ε is in FIRST too."),
    "s2": ("Start with rules that begin with a terminal. F gives open bracket, or id. T prime gives star, or epsilon. E prime gives plus, or epsilon.",
           "Start with rules that begin with a terminal. F gives ( or id. T′ gives * or ε. E′ gives + or ε."),
    "p5": ("Pause. T goes to F T prime. What is FIRST of T?", "Pause. T → FT′. What is FIRST(T)?"),
    "s3": "Just FIRST of F: open bracket, and id. F can never vanish, so we stop there. E is the same.",
    "s4": ("When a symbol can vanish, look past it. Here A can produce epsilon, so S can start with A's a, or with B's b or c. No epsilon, because B cannot vanish.",
           "When a symbol can vanish, look past it. Here A can produce ε, so S can start with A's a, or with B's b or c. No ε, because B cannot vanish."),
    "card5": ("Exam card. Look past symbols that can vanish. Epsilon only if everything can vanish. Dollar is never in FIRST.",
              "Exam card. Look past symbols that can vanish. ε only if everything can vanish. $ is never in FIRST."),
    # 6 · FOLLOW
    "o1": ("FOLLOW of a non-terminal is the set of tokens that can come right after it. Rule one: dollar goes in FOLLOW of the start symbol.",
           "FOLLOW of a non-terminal is the set of tokens that can come right after it. Rule 1: $ goes in FOLLOW of the start symbol."),
    "o2": ("Rule two: if B is followed by beta, add FIRST of beta, without epsilon. Rule three: if B is last, or beta can vanish, add FOLLOW of the left side.",
           "Rule 2: if B is followed by β, add FIRST(β) without ε. Rule 3: if B is last, or β can vanish, add FOLLOW of the left side."),
    "o3": ("E is the start, so dollar. And E sits before a closing bracket, in F goes to bracket E bracket. E prime ends E's rule, so it copies the same set.",
           "E is the start, so $. And E sits before ) in F → (E). E′ ends E's rule, so it copies the same set."),
    "p6": ("Pause. T is followed by E prime. What is FOLLOW of T?", "Pause. T is followed by E′. What is FOLLOW(T)?"),
    "o4": "Plus, from FIRST of E prime. But E prime can vanish, so FOLLOW of E joins too: plus, closing bracket, dollar. This is the step most students forget.",
    "o5": "One level down, the same pattern. T prime copies FOLLOW of T. F gets star from T prime, then FOLLOW of T: plus, star, closing bracket, dollar.",
    "card6": ("Exam card. Epsilon never goes in FOLLOW. When the rest can vanish, carry FOLLOW of the left side.",
              "Exam card. ε never goes in FOLLOW. When the rest can vanish, carry FOLLOW of the left side."),
    # 7 · table
    "m1": ("The table M has one row per non-terminal, and one column per terminal, plus dollar. Each cell says which rule to use for that top and that lookahead.",
           "The table M has one row per non-terminal, and one column per terminal, plus $. Each cell says which rule to use for that top and that lookahead."),
    "m2": "Each rule goes under FIRST of its right side. FIRST of T E prime is open bracket and id, so E goes to T E prime fills those two cells.",
    "p7": ("Pause. E prime goes to epsilon has no terminal in FIRST. Which cells does it go in?",
           "Pause. E′ → ε has no terminal in FIRST. Which cells does it go in?"),
    "m3": ("Under FOLLOW of E prime: closing bracket, and dollar. Epsilon rules are always placed by FOLLOW.",
           "Under FOLLOW(E′): ) and $. ε rules are always placed by FOLLOW."),
    "m4": ("Fill the rest the same way. T prime goes to epsilon lands under plus, closing bracket and dollar. Blank cells mean error, and no cell has two rules.",
           "Fill the rest the same way. T′ → ε lands under +, ) and $. Blank cells mean error, and no cell has two rules."),
    "card7": ("Exam card. A rule goes under FIRST of its right side. An epsilon rule goes under FOLLOW of its left side. Blank means error.",
              "Exam card. A rule goes under FIRST of its right side. An ε rule goes under FOLLOW of its left side. Blank means error."),
    # 8 · conflicts
    "c1": ("L L one means: scan left to right, build a leftmost derivation, with one lookahead token. A grammar is L L one when no table cell holds two rules.",
           "LL(1) means: scan Left to right, build a Leftmost derivation, with 1 lookahead token. A grammar is LL(1) when no table cell holds two rules."),
    "c2": ("Her example that fails: the dangling else. E goes to e S, or epsilon. FOLLOW of E contains e, because an else can follow a statement.",
           "Her example that fails: the dangling else. E → eS | ε. FOLLOW(E) contains e, because an else can follow a statement."),
    "p8": "Pause. Which cell gets two rules?",
    "c3": ("M of E, e. E goes to e S, from FIRST, and E goes to epsilon, from FOLLOW. Two rules in one cell: not L L one. Her slide says: problem, ambiguity.",
           "M[E, e]. E → eS from FIRST, and E → ε from FOLLOW. Two rules in one cell: not LL(1). Her slide says: problem, ambiguity."),
    "c4": "There are two kinds of clash. FIRST FIRST: two rules start with the same token. FIRST FOLLOW: an epsilon rule meets a token that also starts the other rule.",
    "c5": "Three fixes for the dangling else. Choose e S on else, so else binds to the nearest if. Rewrite with matched and unmatched statements. Or require end if, or braces.",
    "card8": ("Exam card. To justify, name the cell, and both rules in it. Left recursive, unfactored or ambiguous grammars are never L L one.",
              "Exam card. To justify, name the cell and both rules in it. Left-recursive, unfactored or ambiguous grammars are never LL(1)."),
    # 9 · precedence and associativity
    "r1": "Precedence lives in the grammar's levels. Plus is made by E, nearest the start. Times is made by T, one level deeper. Brackets and id are deepest.",
    "p9": "Pause. In the tree for id plus id times id, which operator sits deeper?",
    "r2": "Times. It is grouped first, so it binds tighter. Deeper means done first.",
    "r3": "Associativity comes from the side of the recursion. Left recursion leans left: eight minus three minus two is three. Right recursion leans right: two to the three to the two is five hundred twelve.",
    "card9": "Exam card. One non-terminal per level. Lower precedence near the start. Left recursion means left associative. Right recursion means right associative.",
    # 10 · driver and trace
    "d1": ("Now run the parser. The input ends with dollar. The stack starts as dollar E. Each move looks at the top X, and the lookahead a.",
           "Now run the parser. The input ends with $. The stack starts as $E. Each move looks at the top X and the lookahead a."),
    "d2": ("Four actions. Both dollar: accept. The same terminal: pop and advance, a match. A non-terminal: replace it by the rule in M of X, a, pushed in reverse. Anything else: error.",
           "Four actions. Both $: accept. The same terminal: pop and advance, a match. A non-terminal: replace it by the rule in M[X, a], pushed in reverse. Anything else: error."),
    "d3": "Top E, lookahead id. M of E, id is E goes to T E prime. Write it in the output.",
    "p10": "Pause. After pushing T E prime in reverse, what is the stack?",
    "d4": "Dollar, E prime, T. T is on top, ready for the next move.",
    "d5": "T gives F T prime. F meets id, so F goes to id. Now id is on top, and matches the input. Only a match moves the input forward.",
    "p11": "Pause. Top T prime, lookahead plus. What goes in the output?",
    "d6": "T prime goes to epsilon, because plus is in FOLLOW of T prime. T prime is popped, and the input does not move.",
    "d7": "The rest goes the same way, until both are dollar: accept. Thirteen rows, exactly her slide. Read the outputs top to bottom, and you have the leftmost derivation.",
    "card10": "Exam card. Three columns: stack, input, output. Push the right side reversed. Only a match moves the input.",
    # 11 · error recovery
    "e1": "Errors come in two kinds. A terminal on top that does not match. Or an empty table cell. In id plus star id, M of T, star is empty.",
    "e2": "Panic mode uses FOLLOW as a safe point. Her example: with A on top and e as the lookahead, the cell is empty.",
    "p12": "Pause. FOLLOW of A is b and d. Which input is skipped?",
    "e3": "e and a are skipped, until d appears. Then A is popped, and parsing carries on to accept.",
    "e4": "If a terminal on top does not match, panic mode pops it and reports: missing b, inserted. Phrase level recovery gives every blank cell its own routine instead.",
    "card11": "Exam card. Empty cell: skip to FOLLOW of A, and pop A. Mismatch: pop the terminal, and report it missing. Phrase level: one routine per blank cell.",
    # 12 · the full question
    "h1": "Back to the question. Part one: the two rewritten rule pairs. Part two: FIRST and FOLLOW for all five non-terminals.",
    "h2": ("Part three: the table. Part four: one sentence. It is L L one, because no cell holds more than one rule.",
           "Part three: the table. Part four: one sentence. It is LL(1), because no cell holds more than one rule."),
    "h3": "Part five: parse id plus id times id. The first ten rows go just like before. Now T prime meets star.",
    "p13": ("Pause. M of T prime, star is T prime goes to star F T prime. What is the stack after this move?",
            "Pause. M[T′, *] = T′ → *FT′. What is the stack after this move?"),
    "h4": "Dollar, E prime, T prime, F, star. Star is on top, and matches. Then F goes to id, match, T prime and E prime vanish, and accept. Seventeen rows.",
    # 13 · recap
    "z1": "To recap. Remove left recursion. Left factor. Compute FIRST, then FOLLOW. Then fill the table.",
    "z2": ("Judge L L one by naming a cell, and trace with the stack top on the right. Now try the paper question.",
           "Judge LL(1) by naming a cell, and trace with the stack top on the right. Now try the paper question."),
}

CHAPTERS = (
    ("By the end: a full LL(1) question", 1),
    ("Top-down parsing and recursive descent", 3),
    ("Backtracking, and why we avoid it", 6),
    ("Left recursion", 9),
    ("Left factoring", 14),
    ("FIRST sets", 17),
    ("FOLLOW sets and ε", 21),
    ("Building the LL(1) table", 26),
    ("When a grammar is not LL(1)", 30),
    ("Precedence and associativity", 35),
    ("The driver loop and trace", 38),
    ("Error recovery", 43),
    ("The full question, in her layout", 47),
    ("What to write in the exam", 50),
)

GRAMMAR = ["E  → TE′", "E′ → +TE′ | ε", "T  → FT′", "T′ → *FT′ | ε", "F  → (E) | id"]
NTS = ["E", "E′", "T", "T′", "F"]
COLS = ["id", "+", "*", "(", ")", "$"]
LL = {
    ("E", "id"): "E→TE′", ("E", "("): "E→TE′",
    ("E′", "+"): "E′→+TE′", ("E′", ")"): "E′→ε", ("E′", "$"): "E′→ε",
    ("T", "id"): "T→FT′", ("T", "("): "T→FT′",
    ("T′", "+"): "T′→ε", ("T′", "*"): "T′→*FT′", ("T′", ")"): "T′→ε", ("T′", "$"): "T′→ε",
    ("F", "id"): "F→id", ("F", "("): "F→(E)",
}
FIRST = {"E": "{ (, id }", "E′": "{ +, ε }", "T": "{ (, id }", "T′": "{ *, ε }", "F": "{ (, id }"}
FOLLOW = {"E": "{ $, ) }", "E′": "{ $, ) }", "T": "{ +, ), $ }", "T′": "{ +, ), $ }", "F": "{ +, *, ), $ }"}
# verified traces (grammar engine + Python): her id+id (13 rows) and the hook's id+id*id (17 rows)
T_IDID = [
    ("$E", "id+id$", "E → TE′"), ("$E′T", "id+id$", "T → FT′"), ("$E′T′F", "id+id$", "F → id"),
    ("$E′T′id", "id+id$", "match id"), ("$E′T′", "+id$", "T′ → ε"), ("$E′", "+id$", "E′ → +TE′"),
    ("$E′T+", "+id$", "match +"), ("$E′T", "id$", "T → FT′"), ("$E′T′F", "id$", "F → id"),
    ("$E′T′id", "id$", "match id"), ("$E′T′", "$", "T′ → ε"), ("$E′", "$", "E′ → ε"), ("$", "$", "accept"),
]
T_HOOK = [
    ("$E", "id+id*id$", "E → TE′"), ("$E′T", "id+id*id$", "T → FT′"), ("$E′T′F", "id+id*id$", "F → id"),
    ("$E′T′id", "id+id*id$", "match id"), ("$E′T′", "+id*id$", "T′ → ε"), ("$E′", "+id*id$", "E′ → +TE′"),
    ("$E′T+", "+id*id$", "match +"), ("$E′T", "id*id$", "T → FT′"), ("$E′T′F", "id*id$", "F → id"),
    ("$E′T′id", "id*id$", "match id"), ("$E′T′", "*id$", "T′ → *FT′"), ("$E′T′F*", "*id$", "match *"),
    ("$E′T′F", "id$", "F → id"), ("$E′T′id", "id$", "match id"), ("$E′T′", "$", "T′ → ε"),
    ("$E′", "$", "E′ → ε"), ("$", "$", "accept"),
]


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


def box(w, h, x, y, *, fill_color=PANEL, border=LINE):
    return RoundedRectangle(
        width=w, height=h, corner_radius=0.08, stroke_color=border,
        stroke_width=1.6, fill_color=fill_color, fill_opacity=1,
    ).move_to(at(x, y))


def frame_box(w, h, x, y, color=GOLD, width=2.6):
    """An outline only, so the text under it stays readable."""
    return RoundedRectangle(width=w, height=h, corner_radius=0.08, stroke_color=color,
                            stroke_width=width, fill_opacity=0).move_to(at(x, y))


FILLS = {TEAL: GREEN_BOX, GOLD: GOLD_BOX, RED: RED_BOX}


def cell(value, x, y, w, h, color=INK, size=24, mono=True):
    parts = [box(w - 0.06, h - 0.06, x, y, fill_color=FILLS.get(color, PANEL),
                 border=LINE if color in (INK, MUTED) else color)]
    if value:
        parts.append(centered(value, x, y, size, color, mono=mono, width=w - 0.16))
    return VGroup(*parts)


def note(value, x, y, w, h, color=INK, size=24, mono=False):
    """A bordered note box whose text is centred and kept inside."""
    text = centered(value, x, y, size, color, width=w - 0.3, mono=mono)
    if text.get_height() > h - 0.16:
        text.set_height(h - 0.16)
    return VGroup(box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color == INK else color), text)


def arrow(x0, y0, x1, y1, color=EDGE):
    return Arrow(at(x0, y0), at(x1, y1), buff=0, fill_color=color, thickness=3)


MONO_W = {15: 0.0914, 16: 0.0975, 17: 0.1036, 18: 0.1097, 19: 0.1158, 20: 0.1219, 21: 0.1280, 22: 0.1341,
          23: 0.1402, 24: 0.1463, 26: 0.1585}


def lines(rows, x, y, size=22, lh=0.42, color=INK, mono=True, colors=None):
    """Left-aligned rows of text; leading spaces become an indent (Text drops them)."""
    out = []
    for i, r in enumerate(rows):
        body = r.lstrip(" ")
        indent = (len(r) - len(body)) * MONO_W.get(size, size * 0.0061) if mono else 0
        out.append(left(body, x + indent, y - i * lh, size, (colors or {}).get(i, color), mono=mono))
    return out


def outline(item, color=GOLD, pad=0.08):
    return frame_box(item.get_width() + 2 * pad, item.get_height() + 2 * pad, *item.get_center()[:2], color)


class Grid:
    """A table of cells; row 0 and column 0 are headers."""

    def __init__(self, rows, x0, y0, widths, *, h=0.42, size=18):
        self.widths, self.h, self.y0, self.size = widths, h, y0, size
        self.xs = []
        x = x0
        for w in widths:
            self.xs.append(x + w / 2)
            x += w
        self.cells = {}
        for r, row in enumerate(rows):
            for c, v in enumerate(row):
                head = r == 0 or c == 0
                self.cells[(r, c)] = self.make(v, r, c, MUTED if head else INK, head=head)
        self.group = VGroup(*self.cells.values())

    def pos(self, r, c):
        return self.xs[c], self.y0 - r * self.h

    def make(self, value, r, c, color=INK, *, head=False, fill=None):
        x, y = self.pos(r, c)
        w = self.widths[c]
        parts = [box(w - 0.05, self.h - 0.05, x, y, fill_color=fill or (SURFACE if head else PANEL),
                     border=LINE if color in (INK, MUTED) else color)]
        if value:
            parts.append(centered(value, x, y, self.size, color, mono=True, width=w - 0.14))
        return VGroup(*parts)

    def ring(self, r, c, color=GOLD):
        x, y = self.pos(r, c)
        return frame_box(self.widths[c] - 0.02, self.h - 0.02, x, y, color, 3)

    def filled(self, value, r, c, color=TEAL):
        return self.make(value, r, c, color, fill=FILLS.get(color, PANEL))


class Trace:
    """Her three-column trace (Stack | Input | Output); old rows scroll up when it is full."""

    def __init__(self, x0, y0, widths=(2.0, 1.9, 2.1), *, h=0.36, size=18, max_rows=9):
        self.x0, self.y0, self.widths, self.h, self.size, self.max_rows = x0, y0, widths, h, size, max_rows
        self.xs = []
        x = x0
        for w in widths:
            self.xs.append(x + w / 2)
            x += w
        self.head = VGroup(*[cell(t, self.xs[i], y0, widths[i], h, MUTED, size - 1, mono=False)
                             for i, t in enumerate(("Stack", "Input", "Output"))])
        self.rows = []

    def make(self, values, slot, colors=(INK, INK, INK)):
        y = self.y0 - (slot + 1) * self.h
        parts = [self.text(v, i, slot, colors[i]) for i, v in enumerate(values) if v]
        line = Line(at(self.x0, y - self.h / 2), at(self.x0 + sum(self.widths), y - self.h / 2),
                    stroke_color=LINE, stroke_width=1)
        return VGroup(*parts, line)

    def text(self, value, i, slot, color=INK):
        y = self.y0 - (slot + 1) * self.h
        t = label(value, self.size, color, mono=True, width=self.widths[i] - 0.2)
        if i == 0:
            return t.move_to(at(self.xs[i] - self.widths[i] / 2 + 0.12 + t.get_width() / 2, y))
        if i == 1:
            return t.move_to(at(self.xs[i] + self.widths[i] / 2 - 0.12 - t.get_width() / 2, y))
        return t.move_to(at(self.xs[i] - self.widths[i] / 2 + 0.14 + t.get_width() / 2, y))


def stack_strip(symbols, x, y, *, w=0.56, size=24):
    """Stack tiles left to right, bottom first; the top is the right-most tile (her convention)."""
    parts = [left("bottom", x - 1.05, y, 18, MUTED)]
    for i, s in enumerate(symbols):
        last = i == len(symbols) - 1
        parts.append(cell(s, x + w / 2 + i * w, y, w, 0.52, GOLD if last else INK, size))
    parts.append(centered("top", x + w / 2 + (len(symbols) - 1) * w, y + 0.45, 17, GOLD))
    return VGroup(*parts)


class Tape:
    """Input tokens in cells with a pointer underneath."""

    def __init__(self, tokens, x, y, *, w=0.6, h=0.52, size=24):
        self.x, self.y, self.w, self.h = x, y, w, h
        self.cells = [cell(t, x + i * w, y, w, h, INK, size) for i, t in enumerate(tokens)]
        self.ptr = Arrow(at(x, y - h / 2 - 0.5), at(x, y - h / 2 - 0.06), buff=0, fill_color=GOLD, thickness=4)
        self.group = VGroup(*self.cells)

    def ptr_at(self, i):
        return at(self.x + i * self.w, self.y - self.h / 2 - 0.28)

    def strike(self, i):
        cx = self.x + i * self.w
        return Line(at(cx - self.w / 2 + 0.08, self.y), at(cx + self.w / 2 - 0.08, self.y), stroke_color=RED, stroke_width=5)


class Tree:
    """Parse tree from a nested spec: ("S", "a", ("B", "b"), "a"); a string is a leaf (from the Block 04 film)."""

    def __init__(self, spec, x, y, *, dx=0.8, dy=0.7, size=26):
        self.labels, self.parent, self.depth, self.leaf, self.kids, raw = [], [], [], [], [], []
        count = [0]

        def walk(node, depth, parent):
            index = len(self.labels)
            is_leaf = isinstance(node, str)
            self.labels.append(node if is_leaf else node[0])
            self.parent.append(parent)
            self.depth.append(depth)
            self.leaf.append(is_leaf)
            self.kids.append([])
            raw.append(None)
            if is_leaf:
                raw[index] = count[0] * dx
                count[0] += 1
            else:
                children = [walk(child, depth + 1, index) for child in node[1:]]
                self.kids[index] = children
                raw[index] = (raw[children[0]] + raw[children[-1]]) / 2
            return index

        walk(spec, 0, None)
        width = (count[0] - 1) * dx
        self.points = [at(x - width / 2 + rx, y - self.depth[i] * dy) for i, rx in enumerate(raw)]
        self.nodes = [centered(lab, *self.points[i][:2], size, TEAL if self.leaf[i] else INK, mono=True, bold=True)
                      for i, lab in enumerate(self.labels)]
        self.edges = {}
        for i, p in enumerate(self.parent):
            if p is not None:
                a, b = self.points[p], self.points[i]
                u = (b - a) / np.linalg.norm(b - a)
                self.edges[i] = Line(a + u * 0.22, b - u * 0.22, stroke_color=EDGE, stroke_width=2.2)
        self.group = VGroup(*self.edges.values(), *self.nodes)

    def stages(self):
        """Root, then each inner node's children in preorder (= leftmost-derivation order)."""
        out = [VGroup(self.nodes[0])]
        stack = [0]
        while stack:
            i = stack.pop(0)
            if self.kids[i]:
                out.append(VGroup(*[self.edges[k] for k in self.kids[i]], *[self.nodes[k] for k in self.kids[i]]))
                stack = [k for k in self.kids[i] if self.kids[k]] + stack
        return out


class B05Film(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.scene_items = []
        self.chapters = []
        self.add(
            left("COMPILER DESIGN  /  BLOCK 05  /  PREDICTIVE PARSING  ·  LL(1)", -6.22, 3.54, 23, TEAL, bold=True),
            Line(at(-6.23, 2.50), at(6.23, 2.50), stroke_color=LINE, stroke_width=2),
            box(12.50, 4.70, 0, 0.02, fill_color=SURFACE),
            box(12.50, 1.16, 0, -3.02, fill_color=PANEL),
        )
        self.load_voice()
        self.hook()
        self.top_down()
        self.backtracking()
        self.left_recursion()
        self.left_factoring()
        self.first_sets()
        self.follow_sets()
        self.table()
        self.conflicts()
        self.precedence()
        self.driver()
        self.recovery()
        self.solved()
        self.recap()
        self.wait(1.0)
        duration = round(self.get_time(), 3)
        if timeline := os.environ.get("CD_B05_TIMELINE"):
            path = Path(timeline)
            path.write_text(json.dumps({"chapters": self.chapters, "duration": duration}, indent=2) + "\n",
                            encoding="utf-8")
            ends = [c["time"] for c in self.chapters[1:]] + [duration]
            with path.with_name("chapters.ffmeta").open("w", encoding="utf-8") as meta:
                print(";FFMETADATA1\ntitle=Predictive parsing (LL(1))", file=meta)
                for chapter, end in zip(self.chapters, ends):
                    print(f"\n[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(chapter['time'] * 1000)}"
                          f"\nEND={round(end * 1000)}\ntitle={chapter['title']}", file=meta)

    # ---------- narration machinery (from the Block 02/03 films) ----------
    def load_voice(self):
        model = Path(os.environ.get("CD_TTS_DIR", Path.home() / ".local/share/compiler-study-tts"))
        cache = Path(os.environ["CD_VOICE_CACHE"]) if os.environ.get("CD_VOICE_CACHE") else None
        keys = {k: sha1(f"af_heart|0.93|0.30|0.12|{spoken(k)}".encode()).hexdigest() for k in SPEECH}
        missing = [k for k in SPEECH if not (cache and (cache / f"{keys[k]}.wav").exists())]
        self._scratch = TemporaryDirectory(prefix="b05-voice-")
        scratch = Path(self._scratch.name)
        if missing:
            run([str(model / "venv/bin/python"), "-c", SYNTHESIZE, str(model), str(scratch)],
                input=json.dumps([spoken(k) for k in missing]), text=True, check=True)
        self.voice_paths = {}
        for k in SPEECH:
            if k in missing:
                path = scratch / f"{missing.index(k)}.wav"
                if cache:
                    cache.mkdir(parents=True, exist_ok=True)
                    copyfile(path, cache / f"{keys[k]}.wav")
                self.voice_paths[k] = path
            else:
                self.voice_paths[k] = cache / f"{keys[k]}.wav"

    def chapter(self, index):
        title, step = CHAPTERS[index]
        time = round(self.get_time(), 3)
        self.chapters.append({"title": title, "step": step, "time": time})
        print(f"{time:.2f} | {title}", flush=True)
        if self.scene_items:
            self.clear_items(*self.scene_items)
        self.reveal(left(title, -6.22, 2.99, 42, bold=True, width=11.6))

    def reveal(self, *items, run_time=0.35):
        if items:
            self.play(*(FadeIn(item) for item in items), run_time=run_time)
            self.scene_items.extend(items)

    def clear_items(self, *items):
        items = [i for i in items if i in self.scene_items]
        if items:
            self.play(*(FadeOut(item) for item in items), run_time=0.25)
            for item in items:
                self.scene_items.remove(item)

    def keep_title(self):
        """Clear everything in the chapter except its heading."""
        self.clear_items(*self.scene_items[1:])

    def copy(self, source, target, run_time=0.6):
        self.play(TransformFromCopy(source, target, path_arc=-0.12), run_time=run_time)
        self.scene_items.append(target)

    def cue(self, key, motion=None, *, at_fraction=0.25, hold=0.45):
        path = self.voice_paths[key]
        with wave.open(str(path)) as clip:
            duration = clip.getnframes() / clip.getframerate()
        caption = left(fill(shown(key), width=98), -5.96, -3.02, 25, width=11.91)
        if caption.get_height() > 0.96:
            caption.set_height(0.96)
            caption.move_to(at(-5.96 + caption.get_width() / 2, -3.02))
        self.add(caption)
        start = self.get_time()
        self.add_sound(str(path), time_offset=0.12)
        if motion:
            self.wait(0.12 + duration * at_fraction)
            motion()
        self.wait(max(0.12, start + duration + 0.12 + hold - self.get_time()))
        self.remove(caption)

    def predict(self, key, question, *, cx=0.0, w=12.2, y=-1.88, hold=4.2):
        """Pause-and-predict: the question stays on screen, the answer stays hidden."""
        x = cx - w / 2 + 0.3
        if w >= 10:
            tag = VGroup(box(w, 0.74, cx, y, fill_color=GOLD_BOX, border=GOLD),
                         left("PAUSE AND PREDICT", x, y, 20, GOLD, bold=True),
                         left(question, x + 3.05, y, 25, INK, width=w - 3.65))
        else:
            tag = VGroup(box(w, 0.92, cx, y, fill_color=GOLD_BOX, border=GOLD),
                         left("PAUSE AND PREDICT", x, y + 0.2, 17, GOLD, bold=True),
                         left(question, x, y - 0.17, 22, INK, width=w - 0.6))
        self.reveal(tag)
        self.cue(key, hold=hold)
        self.clear_items(tag)

    def exam_card(self, key, text, y=-1.88):
        card = VGroup(
            box(12.2, 0.78, 0, y, fill_color=GREEN_BOX, border=TEAL),
            left("EXAM CARD", -5.9, y, 20, TEAL, bold=True),
            left(text, -4.25, y, 24, INK, width=10.2),
        )
        if card[2].get_height() > 0.66:
            card[2].set_height(0.66)
            card[2].move_to(at(-4.25 + card[2].get_width() / 2, y))
        self.cue(key, lambda: self.reveal(card), at_fraction=0.05, hold=1.2)

    def ll_grid(self, x0, y0, *, wr=0.8, wc=1.3, h=0.42, size=17, filled=True):
        rows = [[""] + COLS] + [[a] + [(LL.get((a, c), "") if filled else "") for c in COLS] for a in NTS]
        return Grid(rows, x0, y0, [wr] + [wc] * 6, h=h, size=size)

    def attach(self, trace, slot, show, item):
        """Show an output entry, then make it part of its trace row so it scrolls with the row."""
        show(item)
        self.scene_items.remove(item)
        self.remove(item)
        trace.rows[slot].add(item)

    def add_row(self, trace, values, colors=(INK, INK, INK), run_time=0.3):
        if len(trace.rows) >= trace.max_rows:
            old = trace.rows.pop(0)
            self.play(FadeOut(old), *[r.animate.shift(UP * trace.h) for r in trace.rows], run_time=0.25)
            self.scene_items.remove(old)
        row = trace.make(values, len(trace.rows), colors)
        trace.rows.append(row)
        self.reveal(row, run_time=run_time)
        return row

    # ---------- 0 · hook and recap ----------
    def hook(self):
        self.chapter(0)
        q = lines(["For  E → E+T | T,  T → T*F | F,  F → (E) | id :",
                   "(i)   Eliminate left recursion.                      [2]",
                   "(ii)  Compute FIRST and FOLLOW.                      [3]",
                   "(iii) Construct the LL(1) parsing table.             [2]",
                   "(iv)  Is the grammar LL(1)? Justify from the table.  [1]",
                   "(v)   Parse id+id*id: stack, input, output.          [2]"],
                  -6.0, 2.0, 21, 0.47, colors={0: GOLD})
        tag = left("Exam-shaped · built from Lecture 10 pp. 13–21 · 10 marks", -6.0, -0.95, 20, MUTED)
        self.cue("hook", lambda: [self.reveal(r, run_time=0.25) for r in q] and None, at_fraction=0.08)
        goal = left("By the end of this film you can write all five parts.", -6.0, -1.45, 26, TEAL)
        self.cue("hook2", lambda: self.reveal(tag, goal), at_fraction=0.15)
        self.keep_title()
        rows = [("Non-terminal", "a name still to expand", "E, T, E′"), ("Terminal", "a real token", "id, +, *, (, )"),
                ("Production", "one rule", "E → TE′"), ("Start symbol", "where it begins", "E")]
        items = []
        for i, (a, b, c) in enumerate(rows):
            y = 1.95 - i * 0.48
            items += [left(a, -6.0, y, 22, GOLD, bold=True), left(b, -3.6, y, 21, INK), left(c, -0.4, y, 22, TEAL, mono=True)]
        self.cue("recap1", lambda: self.reveal(*items), at_fraction=0.1)
        deriv = left("E ⇒ TE′ ⇒ FT′E′ ⇒ id T′E′ ⇒ …", -6.0, -0.15, 22, INK, mono=True)
        strip = stack_strip(["$", "E′", "T′", "F"], 2.6, -0.15)
        strip.remove(strip[-1])
        self.cue("recap2", lambda: (self.reveal(deriv), self.wait(1.6), self.reveal(strip)), at_fraction=0.1)
        self.predict("p0", "In the stack  $E′T′F , which symbol is on top?")
        top = centered("top", 2.6 + 0.28 + 3 * 0.56, 0.32, 18, GOLD)
        ring = frame_box(0.62, 0.6, 2.6 + 0.28 + 3 * 0.56, -0.15, TEAL, 3.4)
        self.cue("a0", lambda: self.reveal(top, ring), at_fraction=0.05)

    # ---------- 1 · top-down and recursive descent ----------
    def top_down(self):
        self.chapter(1)
        gram = left("S → aBa     B → bB | ε     input  abba", -6.0, 1.95, 22, GOLD, mono=True)
        tree = Tree(("S", "a", ("B", "b", ("B", "b", ("B", "ε"))), "a"), 3.0, 1.55, dx=0.75, dy=0.62, size=24)
        derivs = lines(["S", "⇒ aBa", "⇒ abBa", "⇒ abbBa", "⇒ abba"], -6.0, 1.25, 24, 0.5)
        stages = tree.stages()
        self.reveal(gram)

        def grow():
            for d, s in zip(derivs, stages):
                self.reveal(d, run_time=0.25)
                self.play(FadeIn(s), run_time=0.35)
                self.scene_items.append(s)
                self.wait(0.55)

        self.cue("t1", grow, at_fraction=0.25)
        tag = left("root first  ·  leftmost non-terminal first", -6.0, -1.3, 22, TEAL)
        self.cue("t2", lambda: self.reveal(tag), at_fraction=0.3)
        self.keep_title()
        code = lines(["proc A {                       A → aBb | bAB",
                      "  case of the current token {",
                      "    'a': match a; call B; match b;",
                      "    'b': match b; call A; call B;",
                      "  }", "}"], -6.0, 1.95, 20, 0.4)
        self.cue("t3", lambda: self.reveal(*code), at_fraction=0.15)
        tok = note("current token:  a", 3.6, 0.4, 3.4, 0.6, GOLD, 22, mono=True)
        bar = outline(code[2], GOLD)
        tok2 = note("current token:  b", 3.6, 0.4, 3.4, 0.6, GOLD, 22, mono=True)
        bar2 = outline(code[3], GOLD)
        self.cue("t4", lambda: (self.reveal(tok, bar), self.wait(1.4), self.clear_items(tok, bar), self.reveal(tok2, bar2)),
                 at_fraction=0.35)
        self.clear_items(tok2, bar2)
        eps = left("A → aA | bB | ε      current token: c,  c ∈ FOLLOW(A)", -6.0, -0.65, 21, INK, mono=True)
        self.reveal(eps)
        self.predict("p1", "A → aA | bB | ε, token c, and c can follow A. What does proc A do?")
        ans = left("apply A → ε : return without reading c", -6.0, -1.2, 22, TEAL, mono=True)
        self.cue("a1", lambda: self.reveal(ans), at_fraction=0.05)
        self.clear_items(ans)
        self.exam_card("card1", "One proc per non-terminal · case on the current token · match terminals, call non-terminals · ε on FOLLOW(A).")

    # ---------- 2 · backtracking ----------
    def backtracking(self):
        self.chapter(2)
        gram = left("S → aBc      B → bc | b", -6.0, 1.95, 24, GOLD, mono=True)
        tape = Tape(["a", "b", "c"], -5.4, 1.0)
        self.reveal(gram)
        self.cue("b1", lambda: self.reveal(tape.group, tape.ptr), at_fraction=0.5)
        t1 = Tree(("S", "a", ("B", "b", "c"), "c"), 1.6, 1.85, dx=0.75, dy=0.7, size=24)
        try1 = left("try 1", 0.2, 1.95, 20, MUTED)

        def first_try():
            self.reveal(try1, t1.group)
            self.play(tape.ptr.animate.move_to(tape.ptr_at(1)), run_time=0.4)
            self.wait(0.6)
            self.play(tape.ptr.animate.move_to(tape.ptr_at(3)), run_time=0.5)

        self.cue("b2", first_try, at_fraction=0.1)
        need = left("S still needs c … input finished ✕", -6.0, -0.2, 22, RED)
        self.reveal(need)
        self.predict("p2", "S needs a c, but the input is finished. What does a backtracking parser do?")
        t2 = Tree(("S", "a", ("B", "b"), "c"), 4.6, 1.85, dx=0.75, dy=0.7, size=24)
        try2 = left("try 2", 3.3, 1.95, 20, TEAL)
        back = left("rewind to just after a", -6.0, -0.7, 22, GOLD)

        def second_try():
            self.play(tape.ptr.animate.move_to(tape.ptr_at(1)).set_fill(RED), run_time=0.5)
            self.reveal(back)
            self.wait(0.8)
            self.reveal(try2, t2.group)
            self.play(tape.ptr.animate.move_to(tape.ptr_at(2)).set_fill(TEAL), run_time=0.4)
            self.play(tape.ptr.animate.move_to(tape.ptr_at(3)), run_time=0.4)

        self.cue("b3", second_try, at_fraction=0.05)
        self.keep_title()
        rows = [("", "backtracking", "predictive"), ("choice", "guess, undo on failure", "one lookahead decides"),
                ("speed", "can be exponential", "one pass, efficient"), ("needs", "no left recursion", "an LL(1) grammar")]
        items = []
        for i, (a, b, c) in enumerate(rows):
            y = 1.9 - i * 0.55
            col = MUTED if i == 0 else INK
            items += [left(a, -6.0, y, 22, MUTED, bold=True), left(b, -3.8, y, 22, RED if i == 2 else col),
                      left(c, 1.2, y, 22, TEAL if i > 0 else col)]
        self.cue("b4", lambda: self.reveal(*items), at_fraction=0.1)
        self.exam_card("card2", "Consume = match and advance · backtracking rewinds and tries the next rule · predictive: one lookahead, no backtracking.")

    # ---------- 3 · left recursion ----------
    def left_recursion(self):
        self.chapter(3)
        gram = left("E → E + T | T", -6.0, 1.95, 26, GOLD, mono=True)
        code = lines(["proc E {", "    call E;      // E → E + T", "    match +;     // never reached", "    call T;", "}"],
                     -6.0, 1.3, 20, 0.4)
        self.reveal(gram)
        self.cue("l1", lambda: (self.reveal(*code), self.reveal(outline(code[1], RED))), at_fraction=0.3)
        self.predict("p3", "How many tokens does E read before calling itself again?")
        calls = [note("E()", 1.0 + i * 1.25, 1.3, 1.0, 0.55, RED if i == 3 else INK, 22, mono=True) for i in range(4)]
        dots = left("…", 5.9, 1.3, 26, RED)
        tape = Tape(["id", "+", "id"], 1.2, -0.1, w=0.7)
        zero = left("tokens read: 0", 3.5, -0.1, 22, RED)

        def loop():
            self.reveal(tape.group, tape.ptr)
            self.play(tape.ptr.animate.move_to(tape.ptr_at(0)), run_time=0.2)
            for c in calls:
                self.reveal(c, run_time=0.25)
            self.reveal(dots, zero)

        self.cue("a3", loop, at_fraction=0.05)
        self.keep_title()
        f1 = left("A → A α | β", -6.0, 1.95, 26, INK, mono=True)
        f2 = left("makes  β, βα, βαα, …  : one β, then any number of α", -6.0, 1.4, 21, MUTED)
        f3 = left("A  → β A′", -6.0, 0.75, 26, TEAL, mono=True)
        f4 = left("A′ → α A′ | ε", -6.0, 0.2, 26, TEAL, mono=True)
        self.cue("l2", lambda: (self.reveal(f1, f2), self.wait(2.2), self.reveal(f3), self.wait(1.0), self.reveal(f4),
                                self.reveal(outline(f4, GOLD))), at_fraction=0.1)
        rows = [("E → E + T | T", "α = +T, β = T", "E → TE′    E′ → +TE′ | ε"),
                ("T → T * F | F", "α = *F, β = F", "T → FT′    T′ → *FT′ | ε")]
        items = []
        for i, (a, b, c) in enumerate(rows):
            y = -0.55 - i * 0.5
            items += [left(a, -6.0, y, 20, INK, mono=True), left(b, -2.6, y, 20, GOLD, mono=True),
                      left(c, 0.6, y, 20, TEAL, mono=True)]
        self.cue("l3", lambda: (self.reveal(*items[:3]), self.wait(2.5), self.reveal(*items[3:])), at_fraction=0.15)
        self.keep_title()
        g2 = left("S → Aa | b      A → Sc | d", -6.0, 1.95, 24, GOLD, mono=True)
        chain = [left(t, -6.0 + i * 1.25, 1.15, 26, c, mono=True)
                 for i, (t, c) in enumerate((("S", INK), ("⇒ Aa", INK), ("⇒ Sca", RED)))]
        self.reveal(g2)
        self.cue("l4", lambda: [self.reveal(c, run_time=0.3) or self.wait(0.9) for c in chain] and None, at_fraction=0.35)
        steps = lines(["order: S, A",
                       "A → Sc  becomes  A → Aac | bc | d",
                       "remove direct:  A → bcA′ | dA′    A′ → acA′ | ε"], -6.0, 0.3, 20, 0.5, colors={2: TEAL})
        self.cue("l5", lambda: [self.reveal(s, run_time=0.3) or self.wait(1.1) for s in steps] and None, at_fraction=0.1)
        self.exam_card("card3", "A → Aα | β  ⇒  A → βA′,  A′ → αA′ | ε. Never forget the ε. Left-recursive ⇒ never LL(1).")

    # ---------- 4 · left factoring ----------
    def left_factoring(self):
        self.chapter(4)
        r1 = left("stmt → if E then S else S", -6.0, 1.9, 24, INK, mono=True)
        r2 = left("| if E then S", -6.0 + 5 * 0.1463, 1.4, 24, INK, mono=True)
        cw = 0.1463  # Menlo 24 advance per character
        common = VGroup(*[frame_box(11 * cw + 0.16, 0.46, -6.0 + 7 * cw + 5.5 * cw, y, GOLD) for y in (1.9, 1.4)])
        self.cue("f1", lambda: (self.reveal(r1, r2), self.wait(0.8), self.reveal(common)), at_fraction=0.2)
        look = note("lookahead:  if", 3.6, 1.65, 3.0, 0.6, GOLD, 22, mono=True)
        self.reveal(look)
        self.predict("p4", "The lookahead is  if . Which stmt rule should the parser choose?")
        f1 = left("stmt      → if E then S else_part", -6.0, 0.5, 24, TEAL, mono=True)
        f2 = left("else_part → else S | ε", -6.0, 0.0, 24, TEAL, mono=True)
        cant = left("cannot tell: both start with if", 2.1, 0.95, 21, RED)
        self.cue("f2", lambda: (self.reveal(cant), self.wait(1.6), self.reveal(f1, f2)), at_fraction=0.05)
        self.keep_title()
        steps = lines(["A  → ad | a | ab | abc | b",
                       "A  → aA′ | b        A′ → d | ε | b | bc",
                       "A′ → d | ε | bA″    A″ → ε | c"], -6.0, 1.8, 23, 0.65, colors={2: TEAL})
        tags = [left(t, 2.6, 1.8 - i * 0.65, 19, MUTED) for i, t in enumerate(("start", "factor a", "factor b in A′"))]
        self.cue("f3", lambda: [self.reveal(s, t, run_time=0.3) or self.wait(1.7) for s, t in zip(steps, tags)] and None,
                 at_fraction=0.15)
        self.exam_card("card4", "A → αβ1 | αβ2 ⇒ A → αA′, A′ → β1 | β2. Her order: left recursion → left factor → check the table.")

    # ---------- 5 · FIRST ----------
    def grammar_panel(self, y=1.95, colors=None):
        return lines(GRAMMAR, -6.0, y, 21, 0.44, colors=colors)

    def first_sets(self):
        self.chapter(5)
        gram = self.grammar_panel()
        self.reveal(*gram)
        defs = left("FIRST(α) = tokens that can begin α  (+ ε if α can vanish)", -2.2, 1.95, 20, MUTED, width=8.2)
        self.cue("s1", lambda: self.reveal(defs), at_fraction=0.1)
        g = Grid([["", "FIRST"]] + [[a, ""] for a in NTS], 0.3, 1.5, [0.8, 2.6], h=0.44, size=19)
        self.reveal(g.group)
        order = [(5, "F", 4), (4, "T′", 3), (2, "E′", 1)]

        def fill_simple():
            for r, a, gi in order:
                self.reveal(outline(gram[gi], GOLD), run_time=0.2)
                self.reveal(g.filled(FIRST[a], r, 1), run_time=0.3)
                self.wait(1.1)

        self.cue("s2", fill_simple, at_fraction=0.18)
        self.predict("p5", "T → FT′.  What is FIRST(T)?", cx=3.1, w=5.8, y=-1.45)
        why = left("F never vanishes → stop at F", -6.0, -0.55, 20, TEAL)
        self.cue("s3", lambda: (self.reveal(g.filled(FIRST["T"], 3, 1)), self.reveal(why), self.wait(1.5),
                                self.reveal(g.filled(FIRST["E"], 1, 1))), at_fraction=0.05)
        self.keep_title()
        ex = left("(new example)   S → AB     A → aA | ε     B → bB | c", -6.0, 1.95, 21, GOLD, mono=True)
        fa = left("FIRST(A) = { a, ε }   ← A can vanish", -6.0, 1.25, 22, INK, mono=True)
        fb = left("FIRST(B) = { b, c }", -6.0, 0.75, 22, INK, mono=True)
        fs = left("FIRST(S) = { a } ∪ { b, c } = { a, b, c }", -6.0, 0.05, 24, TEAL, mono=True)
        no = left("no ε: B cannot vanish", -6.0, -0.5, 20, MUTED)
        self.reveal(ex)
        self.cue("s4", lambda: (self.reveal(fa, fb), self.reveal(outline(fa, TEAL)), self.wait(2.2), self.reveal(fs), self.wait(1.4),
                                self.reveal(no)), at_fraction=0.12)
        self.exam_card("card5", "FIRST: look past symbols that can vanish · ε only if all vanish · $ never in FIRST.")

    # ---------- 6 · FOLLOW ----------
    def follow_sets(self):
        self.chapter(6)
        gram = self.grammar_panel()
        self.reveal(*gram)
        rules = lines(["1  $ ∈ FOLLOW(start)", "2  A → αBβ : FIRST(β) − ε → FOLLOW(B)", "3  B last, or β vanishes : FOLLOW(A) → FOLLOW(B)"],
                      -0.9, 1.98, 19, 0.4, mono=False, color=MUTED)
        self.cue("o1", lambda: self.reveal(rules[0]), at_fraction=0.5)
        self.cue("o2", lambda: (self.reveal(rules[1]), self.wait(2.4), self.reveal(rules[2])), at_fraction=0.05)
        g = Grid([["", "FOLLOW"]] + [[a, ""] for a in NTS], 1.2, 0.7, [0.8, 2.9], h=0.38, size=18)
        self.reveal(g.group)

        def e_rows():
            self.reveal(outline(gram[4], GOLD), run_time=0.2)
            self.reveal(g.filled(FOLLOW["E"], 1, 1))
            self.wait(1.6)
            self.reveal(outline(gram[0], GOLD), run_time=0.2)
            self.reveal(g.filled(FOLLOW["E′"], 2, 1))

        self.cue("o3", e_rows, at_fraction=0.1)
        self.predict("p6", "T is followed by E′.  What is FOLLOW(T)?", cx=-3.4, w=5.2, y=-1.45)
        src = left("{+} from FIRST(E′)  ∪  FOLLOW(E), since E′ ⇒ ε", -6.0, -0.75, 18, TEAL, width=5.0)
        self.cue("o4", lambda: (self.reveal(src), self.reveal(g.filled(FOLLOW["T"], 3, 1))), at_fraction=0.1)
        self.clear_items(src)
        src2 = left("F: {*} from FIRST(T′)  ∪  FOLLOW(T)", -6.0, -0.75, 18, TEAL, width=5.0)
        self.cue("o5", lambda: (self.reveal(g.filled(FOLLOW["T′"], 4, 1)), self.wait(1.4), self.reveal(src2),
                                self.reveal(g.filled(FOLLOW["F"], 5, 1, GOLD))), at_fraction=0.15)
        self.exam_card("card6", "ε never in FOLLOW · $ in FOLLOW(start) · when the rest can vanish, carry FOLLOW of the left side.")

    # ---------- 7 · the table ----------
    def table(self):
        self.chapter(7)
        ff = [left(f"{a}: FOLLOW {FOLLOW[a]}", -6.1, 1.95 - i * 0.38, 15, MUTED, mono=True) for i, a in enumerate(NTS)]
        g = self.ll_grid(-1.75, 1.95, wr=0.75, wc=1.1, h=0.46, size=16, filled=False)
        self.cue("m1", lambda: (self.reveal(g.group), self.reveal(*ff)), at_fraction=0.15)
        pos = {a: i + 1 for i, a in enumerate(NTS)}
        col = {c: i + 1 for i, c in enumerate(COLS)}

        def place(keys, color=TEAL):
            for a, c in keys:
                rings = [g.ring(0, col[c]), g.ring(pos[a], 0)]
                self.reveal(*rings, run_time=0.2)
                self.reveal(g.filled(LL[(a, c)], pos[a], col[c], color), run_time=0.3)
                self.clear_items(*rings)

        why = left("FIRST(TE′) = { (, id }", -6.1, -0.2, 18, GOLD, mono=True)
        self.cue("m2", lambda: (self.reveal(why), place([("E", "id"), ("E", "(")]), place([("E′", "+")])), at_fraction=0.35)
        self.predict("p7", "E′ → ε has no terminal in FIRST. Which cells get it?")
        why2 = left("FOLLOW(E′) = { $, ) }", -6.1, -0.65, 18, TEAL, mono=True)
        self.cue("m3", lambda: (self.reveal(why2, outline(ff[1], TEAL)), place([("E′", ")"), ("E′", "$")])), at_fraction=0.1)
        rest = [("T", "id"), ("T", "("), ("T′", "*"), ("F", "id"), ("F", "(")]
        eps = [("T′", "+"), ("T′", ")"), ("T′", "$")]
        self.cue("m4", lambda: (place(rest, INK), place(eps, GOLD)), at_fraction=0.1)
        self.exam_card("card7", "A → α under FIRST(α) · ε-rule under FOLLOW(A), $ included · blank = error · no cell with two rules.")

    # ---------- 8 · conflicts ----------
    def conflicts(self):
        self.chapter(8)
        c1 = lines(["L  scan input Left to right", "L  Leftmost derivation", "1  one lookahead token"], -6.0, 1.95, 22, 0.45, mono=False)
        rule = left("LL(1) grammar = no table cell holds two rules", -6.0, 0.45, 24, TEAL)
        self.cue("c1", lambda: (self.reveal(*c1), self.wait(1.8), self.reveal(rule)), at_fraction=0.1)
        self.keep_title()
        g1 = left("S → iCtSE | a     E → eS | ε     C → b", -6.0, 1.95, 21, GOLD, mono=True)
        fo = left("FOLLOW(E) = { $, e }", -6.0, 1.4, 21, TEAL, mono=True)
        g = Grid([["", "a", "b", "e", "i", "t", "$"],
                  ["S", "S→a", "", "", "S→iCtSE", "", ""],
                  ["E", "", "", "", "", "", "E→ε"],
                  ["C", "", "C→b", "", "", "", ""]], -6.0, 0.75, [0.7, 1.0, 1.0, 1.9, 1.6, 0.8, 1.0], h=0.5, size=17)
        self.reveal(g1)
        self.cue("c2", lambda: (self.reveal(fo), self.reveal(g.group)), at_fraction=0.4)
        self.predict("p8", "Which cell gets two rules?", cx=3.5, w=4.4, y=-1.45)
        clash = g.make("E→eS  E→ε", 2, 3, RED, fill=RED_BOX)
        ring = g.ring(2, 3, RED)
        self.cue("c3", lambda: (self.reveal(clash, ring), self.reveal(left("✕ not LL(1): ambiguity", 2.4, 0.25, 22, RED))),
                 at_fraction=0.1)
        self.keep_title()
        kinds = [("FIRST/FIRST", "S → iEtS | iEtSeS", "M[S, i]"),
                 ("FIRST/FIRST via ε", "S → Ac | d,  A → d | ε  (new example)", "M[S, d]"),
                 ("FIRST/FOLLOW", "S → Aa,  A → a | ε", "M[A, a]")]
        items = []
        for i, (a, b, c) in enumerate(kinds):
            y = 1.9 - i * 0.55
            items += [left(a, -6.0, y, 20, GOLD, bold=True), left(b, -3.2, y, 20, INK, mono=True), left(c, 3.6, y, 20, RED, mono=True)]
        self.cue("c4", lambda: [self.reveal(*items[k:k + 3]) or self.wait(1.6) for k in (0, 3, 6)] and None, at_fraction=0.15)
        fixes = lines(["1  on else, choose E → eS: else binds to the nearest if",
                       "2  rewrite: matched / unmatched statements",
                       "3  require endif or braces { }"], -6.0, 0.05, 21, 0.45, mono=False, color=TEAL)
        self.cue("c5", lambda: [self.reveal(f) or self.wait(1.4) for f in fixes] and None, at_fraction=0.15)
        self.exam_card("card8", "Justify: “M[A, a] holds A → α and A → β” or “no cell has two rules”. Left-recursive, unfactored, ambiguous ⇒ never LL(1).")

    # ---------- 9 · precedence and associativity ----------
    def precedence(self):
        self.chapter(9)
        levels = lines(["E → E + T | T     + : lowest", "T → T * F | F     * : deeper", "F → ( E ) | id    tightest"],
                       -6.0, 1.95, 20, 0.45, colors={0: MUTED, 1: GOLD, 2: TEAL})
        tree = Tree(("E", ("E", ("T", ("F", "id"))), "+", ("T", ("T", ("F", "id")), "*", ("F", "id"))),
                    2.9, 2.0, dx=0.62, dy=0.52, size=20)
        self.cue("r1", lambda: (self.reveal(*levels), self.reveal(tree.group)), at_fraction=0.15)
        self.predict("p9", "In the tree for id+id*id, which operator sits deeper?", cx=-3.2, w=5.6, y=-1.45)
        star = tree.nodes[tree.labels.index("*")]
        self.cue("r2", lambda: (self.reveal(outline(star, GOLD, 0.12)), self.reveal(left("deeper = done first", -6.0, 0.4, 22, GOLD))),
                 at_fraction=0.05)
        self.keep_title()
        a1 = lines(["E → E − T   (left recursion)", "8 − 3 − 2 = (8 − 3) − 2 = 3"], -6.0, 1.8, 22, 0.5, colors={1: TEAL})
        a2 = lines(["F → P ^ F   (right recursion)", "2 ^ 3 ^ 2 = 2 ^ (3 ^ 2) = 512"], 0.4, 1.8, 22, 0.5, colors={1: GOLD})
        rel = left("Lecture 12 p. 8 · equal, left-assoc: θ1 ·> θ2 both ways · right-assoc: θ1 <· θ2 both ways", -6.0, 0.4, 19, MUTED, width=12.0)
        self.cue("r3", lambda: (self.reveal(*a1), self.wait(3.2), self.reveal(*a2), self.wait(1.2), self.reveal(rel)), at_fraction=0.1)
        self.exam_card("card9", "One non-terminal per level, lower precedence near the start · left recursion ⇒ left-assoc · right recursion ⇒ right-assoc.")

    # ---------- 10 · driver and trace ----------
    def driver(self):
        self.chapter(10)
        acts = lines(["X = a = $        →  accept",
                      "X = a terminal   →  pop, advance (match)",
                      "X non-terminal   →  pop X, push M[X, a] reversed, output it",
                      "otherwise        →  error"], -6.0, 1.0, 21, 0.45)
        parts = lines(["input   id+id$", "stack   $E   (top on the right)"], -6.0, 1.95, 22, 0.45, colors={0: GOLD, 1: TEAL})
        self.cue("d1", lambda: self.reveal(*parts), at_fraction=0.2)
        self.cue("d2", lambda: [self.reveal(a) or self.wait(1.3) for a in acts] and None, at_fraction=0.08)
        self.keep_title()
        tr = Trace(-6.1, 1.95, (1.7, 1.5, 2.0), h=0.34, size=17, max_rows=9)
        g = self.ll_grid(-0.6, 1.95, wr=0.62, wc=1.0, h=0.42, size=15)
        self.reveal(tr.head, g.group)
        row = {a: i + 1 for i, a in enumerate(NTS)}
        col = {c: i + 1 for i, c in enumerate(COLS)}

        def look(a, c):
            rings = [g.ring(row[a], 0), g.ring(0, col[c]), g.ring(row[a], col[c], TEAL)]
            self.reveal(*rings, run_time=0.25)
            return rings

        def put(i, *, hide_out=False, colors=(INK, INK, INK)):
            st, inp, out = T_IDID[i]
            r = self.add_row(tr, (st, inp, "" if hide_out else out), colors)
            return r

        def first_move():
            r0 = put(0, hide_out=True)
            rings = look("E", "id")
            self.attach(tr, 0, lambda t: self.copy(g.cells[(row["E"], col["id"])], t), tr.text(T_IDID[0][2], 2, 0, TEAL))
            self.wait(0.6)
            self.clear_items(*rings)

        self.cue("d3", first_move, at_fraction=0.15)
        self.predict("p10", "After pushing TE′ in reverse, what is the stack?", cx=3.0, w=6.0, y=-1.45)
        self.cue("d4", lambda: put(1, hide_out=True, colors=(GOLD, INK, INK)), at_fraction=0.05)

        def to_match():
            rings = look("T", "id")
            self.attach(tr, 1, lambda t: self.reveal(t), tr.text(T_IDID[1][2], 2, 1, TEAL))
            self.clear_items(*rings)
            put(2)
            put(3, colors=(INK, INK, TEAL))

        self.cue("d5", to_match, at_fraction=0.15)
        put(4, hide_out=True, colors=(INK, GOLD, INK))
        self.predict("p11", "Top T′, lookahead +. What goes in the output?", cx=3.0, w=6.0, y=-1.45)

        def eps_move():
            rings = look("T′", "+")
            self.attach(tr, 4, lambda t: self.copy(g.cells[(row["T′"], col["+"])], t), tr.text(T_IDID[4][2], 2, 4, TEAL))
            self.clear_items(*rings)
            self.reveal(left("input did not move", 2.4, -1.0, 20, GOLD))

        self.cue("d6", eps_move, at_fraction=0.05)

        def rest():
            for i in range(5, 13):
                put(i, colors=(INK, INK, TEAL if i == 12 else INK))
                self.wait(0.35)

        self.cue("d7", rest, at_fraction=0.05, hold=0.8)
        self.exam_card("card10", "Stack | Input | Output · start $S and w$ · push the right side reversed · only a match moves the input.")

    # ---------- 11 · error recovery ----------
    def recovery(self):
        self.chapter(11)
        kinds = lines(["1  terminal on top ≠ lookahead", "2  non-terminal A on top, M[A, a] empty"], -6.0, 1.95, 22, 0.45, mono=False)
        ex = left("(new example)  $E′T | *id$  →  M[T, *] is empty", -6.0, 0.95, 21, RED, mono=True)
        self.cue("e1", lambda: (self.reveal(*kinds), self.wait(2.2), self.reveal(ex)), at_fraction=0.1)
        self.keep_title()
        gram = left("S → AbS | e | ε     A → a | cAd     FOLLOW(A) = { b, d }", -6.0, 1.95, 20, GOLD, mono=True)
        tr = Trace(-6.1, 1.4, (1.7, 1.5, 3.6), h=0.38, size=17, max_rows=8)
        tape = Tape(["c", "e", "a", "d", "b", "$"], 1.6, 0.5, w=0.6)
        self.reveal(gram, tr.head)
        rows = [("$S", "ceadb$", "S → AbS"), ("$SbA", "ceadb$", "A → cAd"), ("$SbdAc", "ceadb$", "match c")]

        def start():
            for r in rows:
                self.add_row(tr, r)
            self.add_row(tr, ("$SbdA", "eadb$", ""), (GOLD, GOLD, INK))
            self.reveal(tape.group, tape.ptr)
            self.play(tape.ptr.animate.move_to(tape.ptr_at(1)), run_time=0.3)

        self.cue("e2", start, at_fraction=0.2)
        self.predict("p12", "FOLLOW(A) = {b, d}. Which input is skipped?", cx=3.4, w=5.0, y=-1.95)

        def skip():
            self.reveal(tape.strike(1), tape.strike(2))
            self.play(tape.ptr.animate.move_to(tape.ptr_at(3)).set_fill(TEAL), run_time=0.4)
            self.attach(tr, 3, lambda t: self.reveal(t), tr.text("Error: skip e, a; pop A", 2, 3, RED))
            for r in (("$Sbd", "db$", "match d"), ("$Sb", "b$", "match b"), ("$S", "$", "S → ε"), ("$", "$", "accept")):
                self.add_row(tr, r, (INK, INK, TEAL if r[2] == "accept" else INK))

        self.cue("e3", skip, at_fraction=0.05)
        self.keep_title()
        miss = Trace(-6.1, 1.95, (1.7, 1.5, 3.6), h=0.4, size=18, max_rows=4)
        self.reveal(miss.head)
        phrase = left("phrase level: each blank cell → its own error routine", -6.0, -0.35, 21, MUTED)

        def missing():
            self.add_row(miss, ("$Sba", "aab$", "match a"))
            self.add_row(miss, ("$Sb", "ab$", "Error: missing b, inserted"), (GOLD, GOLD, RED))
            self.add_row(miss, ("$S", "ab$", "S → AbS"))
            self.wait(1.4)
            self.reveal(phrase)

        self.cue("e4", missing, at_fraction=0.15)
        self.exam_card("card11", "Empty M[A, a]: skip input to FOLLOW(A), pop A · mismatch: pop it, “missing X, inserted” · phrase level: a routine per blank.")

    # ---------- 12 · the full question ----------
    def solved(self):
        self.chapter(12)
        p1 = [left("(i) [2]", -6.0, 1.95, 20, GOLD, bold=True)] + lines(GRAMMAR, -6.0, 1.45, 20, 0.42)
        g = Grid([["", "FIRST", "FOLLOW"]] + [[a, FIRST[a], FOLLOW[a]] for a in NTS], -0.9, 1.45, [0.8, 2.3, 2.9], h=0.42, size=18)
        p2 = left("(ii) [3]", -0.9, 1.95, 20, GOLD, bold=True)
        self.cue("h1", lambda: (self.reveal(*p1), self.wait(1.6), self.reveal(p2, g.group)), at_fraction=0.1)
        self.keep_title()
        t = self.ll_grid(-6.0, 1.95, wr=0.8, wc=1.4, h=0.42, size=17)
        p3 = left("(iii) [2]", 3.95, 1.95, 20, GOLD, bold=True)
        p4 = left("(iv) [1]  LL(1): no cell holds more than one rule.", -6.0, -0.75, 22, TEAL)
        self.cue("h2", lambda: (self.reveal(t.group, p3), self.wait(2.2), self.reveal(p4)), at_fraction=0.05)
        self.keep_title()
        tr = Trace(-6.1, 1.95, (2.0, 2.0, 2.1), h=0.36, size=17, max_rows=9)
        p5 = left("(v) [2]", 0.4, 1.95, 20, GOLD, bold=True)
        self.reveal(tr.head, p5)

        def first_ten():
            for i in range(10):
                self.add_row(tr, T_HOOK[i], run_time=0.15)
                self.wait(0.12)
            self.add_row(tr, ("$E′T′", "*id$", "T′ → *FT′"), (INK, GOLD, TEAL))

        self.cue("h3", first_ten, at_fraction=0.05)
        self.predict("p13", "M[T′, *] = T′ → *FT′. Stack after this move?", cx=3.4, w=5.2, y=-1.45)

        def finish():
            self.add_row(tr, T_HOOK[11], (GOLD, INK, INK))
            self.wait(0.8)
            for i in range(12, 17):
                self.add_row(tr, T_HOOK[i], (INK, INK, TEAL if i == 16 else INK), run_time=0.2)
                self.wait(0.25)
            self.reveal(left("17 rows", 1.0, 0.3, 24, TEAL, bold=True))

        self.cue("h4", finish, at_fraction=0.05, hold=1.0)

    # ---------- 13 · recap ----------
    def recap(self):
        self.chapter(13)
        rows = [
            ("Left recursion", "A → Aα | β  ⇒  A → βA′,  A′ → αA′ | ε"),
            ("Left factor", "A → αβ1 | αβ2  ⇒  A → αA′,  A′ → β1 | β2"),
            ("FIRST", "look past what can vanish · ε only if all vanish"),
            ("FOLLOW", "$ in start · FIRST(rest) − ε · FOLLOW(lhs) if the rest vanishes"),
            ("Table", "under FIRST(α) · ε-rules under FOLLOW(A) · blank = error"),
            ("LL(1)?", "name the cell with two rules, or say none has"),
            ("Trace", "Stack ($…top right) | Input (…$) | Output · push reversed"),
        ]
        items = []
        for i, (h, b) in enumerate(rows):
            y = 2.0 - i * 0.56
            items.append(left(h, -6.0, y, 22, TEAL, bold=True))
            items.append(left(b, -3.6, y, 20, INK, width=9.6))
        self.cue("z1", lambda: self.reveal(*items[:10]), at_fraction=0.05)
        self.cue("z2", lambda: self.reveal(*items[10:]), at_fraction=0.05, hold=2.0)
