"""Block 03 · Lexical analysis and Lex/Flex, rendered with ManimGL and the local Kokoro Heart voice.

From the project root (draft, then final):
    mkdir -p render-output/b03
    CD_B03_TIMELINE=render-output/b03/timeline.json CD_VOICE_CACHE=render-output/b03/voice \
      PYTHONDONTWRITEBYTECODE=1 .venv/bin/manimgl lessons/b03-lexer/film.py B03Film \
      -w -l --fps 15 --video_dir render-output/b03 --file_name draft
    (final: replace "-l --fps 15" with "--hd --fps 30" and --file_name lesson-raw)

The timeline JSON holds chapter start times; a chapters.ffmeta file is written beside it.
Package (audio loudness-normalised, video copied, fast-start):
    ffmpeg -i render-output/b03/lesson-raw.mp4 -i render-output/b03/chapters.ffmeta \
      -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v copy \
      -af loudnorm=I=-14:TP=-1.5:LRA=7 -c:a aac -b:a 160k -ar 48000 \
      -movflags +faststart lessons/b03-lexer/video/lesson.mp4

Every Lex program and printed output on screen was compiled with flex 2.6.4 and cc and run
(the Yacc half of Mid-Sem Set A with bison -dy); see blueprint.md "Verification".
Set CD_TTS_DIR to override ~/.local/share/compiler-study-tts.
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
    Arrow, Circle, FadeIn, FadeOut, Line, RoundedRectangle, Scene, Text,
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
TEAL_FILL = "#2A6F63"   # the active state: teal fill (AGENTS.md DFA convention)
EDGE = "#8FA7BD"
PI = np.pi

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
# hear "y y text" while the caption shows the exam notation yytext.
SPEECH = {
    # 0 · hook and recap
    "hook": ("This is a real five mark question from your re-mid semester paper. A Lex program has blanks to fill, and you must predict what it prints for: Hi All, then five exclamation marks.",
             "This is a real 5-mark question from your Re-Mid paper. A Lex program has blanks to fill, and you must predict what it prints for: Hi All !!!!!"),
    "hook2": ("The written mid-sem asked the same kind of question about a calculator. By the end you will solve both, starting from zero.",
              "The written Mid-Sem asked the same kind of question about a calculator. By the end you will solve both, starting from zero."),
    "recap1": "Three words from block one. A lexeme is the actual text, like count. A token is its category, like identifier. A pattern is the rule that describes the category.",
    "recap2": ("Lex patterns are regular expressions. Plus means one or more. Brackets with a caret mean any character except those listed. A dot means any one character except newline.",
               "Lex patterns are regular expressions. + means one or more. [^ ...] means any character except those listed. A dot means any one character except newline."),
    # 1 · lexer and parser
    "l1": "The lexer is the first phase. It reads characters and groups them into tokens, the words of the language. The parser only ever sees tokens. Spaces and comments never reach it.",
    "l2": "Think of reading a message aloud. First you split it into words. Making sense of the words is the next person's job.",
    "l3": ("They work on demand. Each time the parser needs a token, it calls y y lex. The lexer returns the token's code, and puts any value, like twelve, in y y l val.",
           "They work on demand. Each time the parser needs a token, it calls yylex(). The lexer returns the token's code, and puts any value, like 12, in yylval."),
    "l4": ("When the input runs out, y y lex returns zero, and the parser stops asking.",
           "When the input runs out, yylex() returns 0, and the parser stops asking."),
    "l5": "On paper, write each token as a record: type, lexeme, line number. For a equals a shift-left two, that is six tokens, then end of file.",
    "card1": "Exam card. Characters in, tokens out, one at a time. Each token is type, lexeme, line. Whitespace and comments make no token.",
    # 2 · longest match and priority
    "m1": "Patterns overlap. Greater-than is the start of greater-or-equal. One is the start of twelve. So which token does the scanner take?",
    "m2": "Trace greater-than, equals, z. After greater-than, the scanner is in an accepting state, G T. It bookmarks this spot, but it does not stop.",
    "m3": "Pause. The next character is equals, and a transition exists. Emit G T now, or keep reading?",
    "m4": "Keep reading. Now it is in G E, accepting again, so the bookmark moves. The next character, z, has no transition. The scanner is stuck.",
    "m5": "It backs up to the last bookmark, emits G E, and leaves z for the next token. This is the longest match rule, also called maximal munch.",
    "m6": "Now keywords. On iffy, the keyword rule matches two characters, but the identifier rule matches four. Longest wins, so iffy is an identifier.",
    "m7": "Pause. On just if, both rules match two characters. Which one wins?",
    "m8": "It's a tie, and in Lex the rule written first wins a tie. So the keyword rule goes above the identifier rule, and if becomes the keyword.",
    "m9": "Swap the order, and the keyword rule can never fire. Flex even warns: rule cannot be matched. We ran both versions to check.",
    "card2": "Exam card. Longest match first. Only a tie goes to the rule listed first. Keywords above identifiers.",
    # 3 · lookahead, buffers, comments
    "k1": "To decide, the scanner peeks: it looks at the next character without consuming it. After equals, peek. Another equals gives E Q. Anything else gives assign.",
    "k2": "On forty-two x: read four, read two, peek x. Not a digit, so emit NUM forty-two, and x stays for the next token.",
    "k3": "Pause. To scan shift-left-assign, the scanner peeks twice. How many characters does each peek look at?",
    "k4": "Just one. Multi-symbol lookahead is a chain of single peeks: less-than, peek less-than, peek equals.",
    "k5": "The real problem is unbounded lookahead. In old FORTRAN, the deciding comma or dot comes after a number of any length, so no fixed number of peeks works.",
    "k6": "To peek cheaply, scanners use two buffers. lexeme begin marks where the token started, forward runs ahead, and a sentinel marks each end.",
    "k7": "Spaces and comments separate tokens but never become tokens. A loop skips them before every token. A line comment ends at the newline, a block comment at star slash.",
    "k8": "Pause. A block comment covers lines two and three. On which line is the keyword if?",
    "k9": "Line four. Every newline still counts, even inside a comment. If the file ends before star slash, that is an unterminated comment error.",
    "card3": "Exam card. Peek without consuming. Multi-symbol means a chain of single peeks. Skip whitespace and comments, but count every newline.",
    # 4 · token buffer, classification, errors
    "b1": "A hand-written scanner collects the lexeme in an array called buf. An index counts the characters, guarded against overflow. The extra character is pushed back, and a null ends the string.",
    "b2": "Then it classifies the word by its shape. All digits: integer. A lowercase letter, then digits: identifier. Word-shaped but neither: error.",
    "b3": "Pause. Which class is a b?",
    "b4": "Error. It looks like a word but breaks the identifier shape. Operators like equals are classified during the peek chain instead.",
    "e1": "A lexical error means no pattern matches. Five kinds: an illegal character, an unterminated string, an unterminated comment, a malformed number, and a bad escape.",
    "e2": "Never stop at the first error. Delete a bad character, insert a missing quote, or skip ahead to a safe point. Then keep scanning.",
    "e3": "In her example, the at sign is reported on line one, deleted, and scanning carries on.",
    "card4": "Exam card. Buffer, terminate, push back, classify. Five error types. Report, then delete, insert or synchronize, and keep going.",
    # 5 · the Lex file
    "f1": ("Writing all that by hand is long. Lex lets you write patterns and actions instead. A Lex file has three parts, separated by percent percent lines.",
           "Writing all that by hand is long. Lex lets you write patterns and actions instead. A Lex file has three parts, separated by %% lines."),
    "f2": ("Definitions. C code between percent brace lines is copied as it is. A named pattern is written name, then pattern, and used later in braces.",
           "Definitions. C code between %{ and %} is copied as it is. A named pattern is written name, then pattern, and used later in braces."),
    "f3": "Rules. A pattern, then an action in braces. A vertical bar as the action means: same action as the next rule.",
    "f4": ("User code is copied to the end. If you leave it empty, Lex supplies a main that just calls y y lex.",
           "User code is copied to the end. If you leave it empty, Lex supplies a main() that just calls yylex()."),
    "f5": "Her try lex file. rain and rose share one reply. Any other word gets: what is that? Anything else is echoed.",
    "f6": "Pause. The input is rainbow. Which rule wins, and what is printed?",
    "f7": "The letters rule matches seven characters, rain only four. Longest wins, so it prints: rainbow, dot dot dot, what is that?",
    "f8": "On plain rain, both match four characters. A tie, so the earlier rain rule wins. And potato chip, with its space, beats potato because it is longer.",
    "f9": "Text that no pattern matches is echoed to the output. Her count I D file has no catch-all rule, so the equals, plus, three and semicolon get printed.",
    "card5": ("Exam card. Definitions, percent percent, rules, percent percent, user code. Name, then pattern. Unmatched text is echoed.",
              "Exam card. Definitions %% rules %% user code. Name, then pattern. Unmatched text is echoed."),
    # 6 · yytext, yyleng, yylval, yywrap
    "y1": ("Inside an action, y y text holds the matched text, and y y leng its length. Both change on every match.",
           "Inside an action, yytext holds the matched text, and yyleng its length. Both change on every match."),
    "y2": ("Pause. The pattern matches five exclamation marks. What is y y leng?",
           "Pause. The pattern matches !!!!!. What is yyleng?"),
    "y3": ("Five. For a parser, an action does two things. It sets y y l val to the value, then returns the token code. a to f turns the text into a number.",
           "Five. For a parser, an action does two things. It sets yylval to the value, then returns the token code. atof turns the text into a number."),
    "y4": ("No return means skip and keep scanning, as for spaces. Return y y text zero hands back one character, like plus, as its own code.",
           "No return means skip and keep scanning, as for spaces. return yytext[0] hands back one character, like +, as its own code."),
    "y5": ("Both files agree on the codes. Percent token NUM in the yacc file becomes a define in y dot tab dot h, and the lex file includes it.",
           "Both files agree on the codes. %token NUM in the Yacc file becomes a #define in y.tab.h, and the Lex file includes it."),
    "y6": ("Pause. At end of file, Lex calls y y wrap. What should it return to stop?",
           "Pause. At end of file, Lex calls yywrap(). What should it return to stop?"),
    "y7": ("One means done. Zero means you opened another file, so keep going. Or skip it with percent option no y y wrap, or link the library with minus l l.",
           "1 means done. 0 means you opened another file, so keep going. Or skip it with %option noyywrap, or link the library with -ll."),
    "card6": ("Exam card. y y text is the text, y y leng the length, y y l val the value, and return gives the code. Zero means end. y y wrap returns one to stop.",
              "Exam card. yytext is the text, yyleng the length, yylval the value, and return gives the code. 0 means end. yywrap returns 1 to stop."),
    # 7 · build
    "w1": ("Building takes three steps. Flex turns the dot l file into C, called lex dot y y dot c. G C C compiles it, and a dot out turns input into tokens.",
           "Building takes three steps. flex turns the .l file into C, called lex.yy.c. gcc compiles it, and a.out turns input into tokens."),
    "w2": ("With a parser, yacc minus d comes first. It makes y dot tab dot c, and the header y dot tab dot h. Then flex, then compile both C files together.",
           "With a parser, yacc -d comes first. It makes y.tab.c, and the header y.tab.h. Then flex, then compile both C files together."),
    "w3": "Pause. Write the command that builds an executable named result.",
    "w4": ("G C C, lex dot y y dot c, y dot tab dot c, minus o result. Add minus l m because the parser calls pow.",
           "gcc lex.yy.c y.tab.c -o result. Add -lm because the parser calls pow()."),
    "w5": ("Lex is the original Unix tool. Flex, fast lex, is the free version almost everyone uses now. Same file format, same output file. Its library is minus l f l, and percent option lines are a Flex feature.",
           "Lex is the original Unix tool. Flex, fast lex, is the free version almost everyone uses now. Same file format, same lex.yy.c. Its library is -lfl, and %option lines are a Flex feature."),
    "card7": ("Exam card. flex, then G C C on lex dot y y dot c. With yacc: yacc minus d first, then G C C both files, minus o name, and minus l m for pow.",
              "Exam card. flex, then gcc lex.yy.c. With Yacc: yacc -d first, then gcc both files, -o name, and -lm for pow()."),
    # 8 · Mid-Sem Set A
    "s1": "Now the written mid-sem question. Test item one: a pattern named num, for positive numbers with an optional decimal part.",
    "s2": "Pause. Write num in the definitions section.",
    "s3": "num, then one or more digits, then, optionally, a dot and more digits. The backslash makes the dot literal. So seven and twelve point five both match.",
    "s4": ("Test item two: y y l val equals a to f of y y text. The value travels to the parser, which set its type to double.",
           "Test item 2: yylval = atof(yytext). The value travels to the parser, which set its type to double."),
    "s5": "Test item three: power must bind tighter than times, and group from the right. So pow is factor, caret, pow, or just factor.",
    "s6": "Pause. With this rule, what is two caret three caret two?",
    "s7": "Five hundred twelve: two to the ninth. The left recursive version gives sixty four. We built both with flex and bison to check.",
    "s8": ("Test item four: y y parse starts the parser, and it calls y y lex itself. Test item five is the G C C command from the last chapter.",
           "Test item 4: yyparse() starts the parser, and it calls yylex() itself. Test item 5 is the gcc command from the last chapter."),
    "card8": ("Exam card. Definitions use name, then pattern. y y l val carries the value. Right recursion for the caret. main calls y y parse.",
              "Exam card. Definitions use name, then pattern. yylval carries the value. Right recursion for ^. main calls yyparse()."),
    # 9 · ExprLang, manual vs generated, testing
    "x1": "Her toy language, ExprLang. An identifier is one lowercase letter, then digits, like x1. Comments and spaces are skipped. Two catch-all error rules come last.",
    "x2": "Run it on this input. x1 is an identifier. But y alone has no digit, so the catch-all reports an error, and scanning goes on.",
    "x3": "Pause. What does nine x produce?",
    "x4": "One error token. The integer rule matches only the nine. The catch-all matches nine x, which is longer, so it wins.",
    "x5": "Why write a scanner by hand? You control every transition, and it can handle rules that aren't regular, like nested comments. Why Flex? About ten rules replace a hundred and fifty lines.",
    "x6": "To test a lexer: unit tests for each token type, edge cases like empty input, ambiguity tests like if and iffy, and error tests that check recovery.",
    "x7": "Golden-file tests compare with saved output. Differential tests compare two lexers, with no answer key. A rule that never fires may be shadowed.",
    "card9": "Exam card. Catch-all rules go last. Hand-written for control, Flex for speed. Test each category, the edges, the ties and the errors.",
    # 10 · Re-Mid B Q2 solved
    "h1": "Back to the opening question. Read each rule in words first. A newline. A run of characters that are not space, tab or newline: a word. Any other single character.",
    "h2": "Pause. Does the word rule match five exclamation marks?",
    "h3": "Yes. Not space, tab or newline means punctuation counts too. So the exclamation marks form one word.",
    "h4": ("Item one: a newline is a line and a character, so n char plus plus. Item two: n word plus plus, and n char plus equals y y leng, the whole run at once.",
           "Item 1: a newline is a line and a character, so nchar++. Item 2: nword++, and nchar += yyleng, the whole run at once."),
    "h5": ("Item three: if y y leng is greater than longest, copy y y text into long word, destination first. Item four: long word, then longest, to match percent s and percent d.",
           "Item 3: if yyleng > longest, copy yytext into longWord, destination first. Item 4: longWord, then longest, to match %s and %d."),
    "h6": "Now trace the input. Hi sets longest to two. All raises it to three. The exclamation marks raise it to five.",
    "h7": "Pause. Write the last line the program prints.",
    "h8": "Longest word is: five exclamation marks, length five. The common wrong answer is All. We ran the completed program with flex to confirm.",
    # 11 · recap
    "r1": "To recap. The lexer turns characters into tokens on demand. Longest match first, then the earlier rule. Peek without consuming. Report errors and keep going.",
    "r2": "A Lex file is definitions, rules, user code. Know y y text, y y leng, y y l val and y y wrap, and the build commands. Then trace one match per row. Now try the paper question.",
}
SPEECH["r2"] = (SPEECH["r2"], "A Lex file is definitions, rules, user code. Know yytext, yyleng, yylval, yywrap and the build commands. Trace one match per row. Now try the paper question.")

CHAPTERS = (
    ("By the end: Re-Mid B Q2", 1),
    ("The lexer feeds the parser", 4),
    ("Longest match, then rule order", 8),
    ("Lookahead, buffers and comments", 14),
    ("Token buffer, classes and errors", 20),
    ("Inside a Lex file", 25),
    ("yytext, yyleng, yylval, yywrap", 31),
    ("Build it: flex, yacc, gcc", 36),
    ("Mid-Sem Set A Q2: the calculator", 40),
    ("ExprLang, hand-written vs Flex, testing", 45),
    ("Re-Mid B Q2 in her layout", 50),
    ("What to write in the exam", 54),
)


def spoken(key):
    value = SPEECH[key]
    return value[0] if isinstance(value, tuple) else value


def shown(key):
    value = SPEECH[key]
    return value[1] if isinstance(value, tuple) else value


def at(x, y):
    return np.array([x, y, 0.0])


def unit(v):
    return v / np.linalg.norm(v)


def rot(v, t):
    c, s = np.cos(t), np.sin(t)
    return np.array([v[0] * c - v[1] * s, v[0] * s + v[1] * c, 0.0])


def dirv(t):
    return np.array([np.cos(t), np.sin(t), 0.0])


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
        width=w, height=h, corner_radius=0.10, stroke_color=border,
        stroke_width=1.6, fill_color=fill_color, fill_opacity=1,
    ).move_to(at(x, y))


def frame_box(w, h, x, y, color=GOLD, width=2.6):
    """An outline only, so the text under it stays readable."""
    return RoundedRectangle(width=w, height=h, corner_radius=0.08, stroke_color=color,
                            stroke_width=width, fill_opacity=0).move_to(at(x, y))


FILLS = {TEAL: GREEN_BOX, GOLD: GOLD_BOX, RED: RED_BOX}


def cell(value, x, y, w, h, color=INK, size=24, mono=True):
    return VGroup(
        box(w - 0.06, h - 0.06, x, y, fill_color=FILLS.get(color, PANEL),
            border=LINE if color in (INK, MUTED) else color),
        centered(value, x, y, size, color, mono=mono, width=w - 0.16),
    )


def note(value, x, y, w, h, color=INK, size=24, mono=False):
    """A bordered note box whose text is centred and kept inside."""
    text = centered(value, x, y, size, color, width=w - 0.3, mono=mono)
    if text.get_height() > h - 0.16:
        text.set_height(h - 0.16)
    return VGroup(box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color == INK else color), text)


def arrow(x0, y0, x1, y1, color=EDGE):
    return Arrow(at(x0, y0), at(x1, y1), buff=0, fill_color=color, thickness=3)


MONO_W = {16: 0.0975, 17: 0.1036, 18: 0.1097, 19: 0.1158, 20: 0.1219, 21: 0.1280, 22: 0.1341, 24: 0.1463}


class Code:
    """Monospace lines laid out like a printed listing; indentation is kept by column."""

    def __init__(self, lines, x, y, *, size=19, lh=0.34, colors=None):
        self.x, self.y, self.size, self.lh = x, y, size, lh
        self.rows = [self.make(line, i, (colors or {}).get(i, INK)) for i, line in enumerate(lines)]
        self.group = VGroup(*[r for r in self.rows if r is not None])

    def make(self, line, i, color=INK):
        stripped = line.lstrip(" ")
        if not stripped:
            return None
        indent = len(line) - len(stripped)
        return left(stripped, self.x + indent * MONO_W[self.size], self.y - i * self.lh, self.size, color, mono=True)

    def row_y(self, i):
        return self.y - i * self.lh

    def bar(self, i, j=None, *, x0=None, x1=None, color=GOLD):
        j = i if j is None else j
        x0 = self.x - 0.1 if x0 is None else x0
        if x1 is None:
            x1 = max(r.get_right()[0] for r in self.rows[i:j + 1] if r is not None) + 0.12
        top = self.row_y(i) + self.lh / 2
        bottom = self.row_y(j) - self.lh / 2
        return frame_box(x1 - x0, top - bottom, (x0 + x1) / 2, (top + bottom) / 2, color)


class Tape:
    """Input characters in cells; spans underneath compare candidate matches."""

    def __init__(self, chars, x, y, *, w=0.5, h=0.56, size=24):
        self.x, self.y, self.w, self.h = x, y, w, h
        self.chars = chars
        self.cells = [cell("␣" if ch == " " else ch, x + i * w, y, w, h, INK, size) for i, ch in enumerate(chars)]
        self.group = VGroup(*self.cells)

    def mark(self, i, j, color=GOLD):
        anims = []
        for k in range(i, j):
            b, t = self.cells[k]
            anims += [b.animate.set_stroke(color, 3).set_fill(FILLS.get(color, PANEL), 1), t.animate.set_fill(color)]
        return anims

    def used(self, i, j):
        anims = []
        for k in range(i, j):
            b, t = self.cells[k]
            anims += [b.animate.set_stroke(LINE, 1.6).set_fill(SURFACE, 1), t.animate.set_fill(LINE)]
        return anims

    def span(self, i, j, text, color=GOLD, depth=1, size=20):
        y = self.y - self.h / 2 - 0.18 - (depth - 1) * 0.52
        x0 = self.x + i * self.w - self.w / 2 + 0.05
        x1 = self.x + (j - 1) * self.w + self.w / 2 - 0.05
        bar = VGroup(
            Line(at(x0, y), at(x1, y), stroke_color=color, stroke_width=4),
            Line(at(x0, y + 0.1), at(x0, y - 0.02), stroke_color=color, stroke_width=4),
            Line(at(x1, y + 0.1), at(x1, y - 0.02), stroke_color=color, stroke_width=4),
        )
        words = left(text, x0, y - 0.24, size, color)
        return VGroup(bar, words)


class Machine:
    """Circles, arrows and labels for a small automaton (copied from the Block 02 film)."""

    def __init__(self, states, edges, *, start=None, start_from=PI, r=0.36, size=24, scale=1.0,
                 shift=(0.0, 0.0), edge_size=None):
        self.r = r * scale
        self.nodes, self.rings, self.points = {}, {}, {}
        sx, sy = shift
        name_size = size * scale
        for name, (x, y, accepting) in states.items():
            p = at(x * scale + sx, y * scale + sy)
            ring = Circle(radius=self.r, stroke_color=MUTED, stroke_width=2.4,
                          fill_color=PANEL, fill_opacity=1).move_to(p)
            parts = [ring]
            if accepting:
                parts.append(Circle(radius=self.r - 0.075 * max(scale, 0.7), stroke_color=MUTED,
                                    stroke_width=2.0).move_to(p))
            text = label(name, name_size, INK, mono=True, bold=True, width=2 * self.r - 0.12)
            parts.append(text.move_to(p))
            self.nodes[name] = VGroup(*parts)
            self.rings[name] = ring
            self.points[name] = p
        self.edges = {}
        esize = (edge_size or size - 2) * scale
        for spec in edges:
            arrow_, text = self._edge(spec, esize)
            self.edges[(spec["src"], spec["dst"], spec["text"])] = VGroup(arrow_, text)
        extras = []
        if start:
            p = self.points[start]
            d = dirv(start_from)
            extras.append(Arrow(p + d * (self.r + 0.6 * scale), p + d * self.r, buff=0,
                                fill_color=EDGE, thickness=3))
        self.group = VGroup(*extras, *self.edges.values(), *self.nodes.values())

    def _edge(self, spec, esize):
        src, dst, text = spec["src"], spec["dst"], spec["text"]
        p, q = self.points[src], self.points[dst]
        r = self.r
        if src == dst:
            angle = spec.get("loop", PI / 2)
            s = p + dirv(angle + 0.55) * r
            t = p + dirv(angle - 0.55) * r
            arrow_ = Arrow(s, t, buff=0, path_arc=-4.4, fill_color=EDGE, thickness=3)
            pos = p + dirv(angle) * (r + 0.62 * (r / 0.36) ** 0.5)
        else:
            u = unit(q - p)
            right = np.array([u[1], -u[0], 0.0])
            theta = spec.get("arc", 0.0)
            s = p + rot(u, -theta / 2) * r
            t = q - rot(u, theta / 2) * r
            arrow_ = Arrow(s, t, buff=0, path_arc=theta, fill_color=EDGE, thickness=3)
            mid = (p + q) / 2
            pos = mid - right * spec.get("side", 1) * spec.get("gap", 0.24)
        words = label(text, esize, MUTED, mono=True)
        return arrow_, words.move_to(pos + np.array([*spec.get("shift", (0, 0)), 0]))

    def light(self, names, on=True):
        anims = []
        for name in names:
            ring = self.rings[name]
            if on:
                anims.append(ring.animate.set_fill(TEAL_FILL, 1).set_stroke(TEAL, 3.2))
            else:
                anims.append(ring.animate.set_fill(PANEL, 1).set_stroke(MUTED, 2.4))
        return anims

    def pulse(self, keys, color=GOLD):
        anims = []
        for key in keys:
            arrow_, text = self.edges[key]
            anims += [arrow_.animate.set_fill(color), text.animate.set_fill(color)]
        return anims

    def calm(self, keys):
        return self.pulse(keys, EDGE) + [self.edges[k][1].animate.set_fill(MUTED) for k in keys]


class B03Film(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.scene_items = []
        self.chapters = []
        self.add(
            left("COMPILER DESIGN  /  BLOCK 03  /  LEXICAL ANALYSIS AND LEX/FLEX", -6.22, 3.54, 23, TEAL, bold=True),
            Line(at(-6.23, 2.50), at(6.23, 2.50), stroke_color=LINE, stroke_width=2),
            box(12.50, 4.70, 0, 0.02, fill_color=SURFACE),
            box(12.50, 1.16, 0, -3.02, fill_color=PANEL),
        )
        self.load_voice()
        self.hook()
        self.lexer_parser()
        self.longest()
        self.lookahead()
        self.buffer_errors()
        self.lex_file()
        self.actions()
        self.build()
        self.set_a()
        self.exprlang()
        self.remid()
        self.recap()
        self.wait(1.0)
        duration = round(self.get_time(), 3)
        if timeline := os.environ.get("CD_B03_TIMELINE"):
            path = Path(timeline)
            path.write_text(json.dumps({"chapters": self.chapters, "duration": duration}, indent=2) + "\n",
                            encoding="utf-8")
            ends = [c["time"] for c in self.chapters[1:]] + [duration]
            with path.with_name("chapters.ffmeta").open("w", encoding="utf-8") as meta:
                print(";FFMETADATA1\ntitle=Lexical analysis and Lex/Flex", file=meta)
                for chapter, end in zip(self.chapters, ends):
                    print(f"\n[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(chapter['time'] * 1000)}"
                          f"\nEND={round(end * 1000)}\ntitle={chapter['title']}", file=meta)

    # ---------- narration machinery (from the Block 02 film) ----------
    def load_voice(self):
        model = Path(os.environ.get("CD_TTS_DIR", Path.home() / ".local/share/compiler-study-tts"))
        cache = Path(os.environ["CD_VOICE_CACHE"]) if os.environ.get("CD_VOICE_CACHE") else None
        keys = {k: sha1(f"af_heart|0.93|0.30|0.12|{spoken(k)}".encode()).hexdigest() for k in SPEECH}
        missing = [k for k in SPEECH if not (cache and (cache / f"{keys[k]}.wav").exists())]
        self._scratch = TemporaryDirectory(prefix="b03-voice-")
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

    def fill_blank(self, old, new, run_time=0.5):
        """Fade a blank out (kept in its group at zero opacity) and the answer in, in place."""
        self.play(old.animate.set_opacity(0), FadeIn(new), run_time=run_time)
        self.scene_items.append(new)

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

    def mark_rows(self, code, i, j=None, color=GOLD, **kw):
        frame = code.bar(i, j, color=color, **kw)
        self.reveal(frame, run_time=0.3)
        return frame

    # ---------- 0 · hook and recap ----------
    REMID_LINES = [
        "\\n         { nline++;",
        "            ____________; }",
        "[^ \\t\\n]+  { ____________;",
        "            ____________;",
        "            if (_________________) {",
        "                longest = yyleng;",
        "                strncpy(_______, _______, ...);",
        "            } }",
        ".          { nchar++; }",
        "%%   ...   printf(\"Longest word is: %s (Length: %d)\\n\", ____, ____);",
    ]

    def hook(self):
        self.chapter(0)
        code = Code(self.REMID_LINES, -6.0, 2.05, size=17, lh=0.33)
        tags = VGroup(*[left(t, -1.9, code.row_y(r), 17, GOLD, bold=True)
                        for t, r in (("ITEM 1", 1), ("ITEM 2", 2), ("ITEM 3", 4), ("ITEM 4 ↓", 8))])
        side = VGroup(
            left("RE-MID SET B  ·  Q2  ·  5 MARKS", 1.6, 2.05, 20, GOLD, bold=True, width=4.4),
            left("ITEM 5  input:", 1.6, 1.45, 20, INK),
            left("Hi All !!!!!", 1.6, 1.0, 24, GOLD, mono=True),
            left("Longest word is: ____ (Length: __ )", 1.6, 0.5, 18, INK, mono=True, width=4.4),
        )
        self.reveal(code.group)
        self.cue("hook", lambda: self.reveal(tags, side), at_fraction=0.1)
        goal = left("By the end of this film you can fill every blank.", -6.0, -1.25, 24, TEAL)
        self.cue("hook2", lambda: self.reveal(goal), at_fraction=0.2)
        self.keep_title()
        tape = Tape("count = 12 ;", -5.4, 1.65, w=0.5)
        groups = [(0, 5, "count", "ID"), (6, 7, "=", "ASSIGN"), (8, 10, "12", "NUM"), (11, 12, ";", "SEMI")]
        spans = [tape.span(i, j, f"{tok}", TEAL) for i, j, _lx, tok in groups]
        terms = VGroup(
            left("lexeme", 1.3, 1.95, 24, GOLD, bold=True), left("the actual text:  count", 3.0, 1.95, 22, INK),
            left("token", 1.3, 1.35, 24, TEAL, bold=True), left("its category:  ID", 3.0, 1.35, 22, INK),
            left("pattern", 1.3, 0.75, 24, MUTED, bold=True), left("the rule:  letter(letter|digit)*", 3.0, 0.75, 22, INK, width=3.0),
        )

        def show_terms():
            self.reveal(tape.group)
            self.play(*tape.mark(0, 5), run_time=0.3)
            self.reveal(*spans, terms)

        self.cue("recap1", show_terms, at_fraction=0.05)
        rx = VGroup(
            left("[0-9]+", -5.6, -0.35, 24, GOLD, mono=True), left("one or more digits:  7, 42, 007", -3.0, -0.35, 22, INK),
            left("[^ \\t\\n]+", -5.6, -0.85, 24, GOLD, mono=True), left("one or more characters that are NOT space, tab, newline", -3.0, -0.85, 22, INK, width=8.6),
            left(".", -5.6, -1.35, 24, GOLD, mono=True), left("any one character except newline", -3.0, -1.35, 22, INK),
        )
        self.cue("recap2", lambda: self.reveal(rx), at_fraction=0.1)

    # ---------- 1 · the lexer feeds the parser ----------
    def lexer_parser(self):
        self.chapter(1)
        src = note("a = b + c * d", -4.6, 1.55, 2.9, 0.7, INK, 24, mono=True)
        lexer = note("LEXER", -1.6, 1.55, 1.7, 0.7, GOLD, 26)
        toks = note("id = id + id * id", 1.75, 1.55, 3.3, 0.7, TEAL, 22, mono=True)
        parser = note("PARSER", 4.85, 1.55, 1.7, 0.7, INK, 26)
        arrows = [arrow(-3.1, 1.55, -2.5, 1.55), arrow(-0.7, 1.55, 0.05, 1.55), arrow(3.45, 1.55, 3.95, 1.55)]
        words = VGroup(left("characters", -5.3, 0.95, 20, MUTED), left("tokens", 1.3, 0.95, 20, MUTED),
                       left("spaces, comments: dropped", -2.6, 0.95, 18, RED))
        self.reveal(src)
        self.cue("l1", lambda: self.reveal(lexer, *arrows, toks, parser, words), at_fraction=0.15)
        analogy = left("Reading a message aloud: first split it into words, then make sense of them.", -6.0, 0.35, 22, GOLD, width=11.8)
        self.cue("l2", lambda: self.reveal(analogy), at_fraction=0.1)
        self.clear_items(analogy)
        ask = arrow(3.9, -0.15, -0.8, -0.15, GOLD)
        ask_t = left("yyparse() calls  yylex()", 0.2, 0.1, 20, GOLD, mono=True)
        give = arrow(-0.8, -0.75, 3.9, -0.75, TEAL)
        give_t = left("returns NUM,  yylval = 12", 0.0, -1.0, 20, TEAL, mono=True)
        self.cue("l3", lambda: (self.reveal(ask, ask_t), self.wait(1.4), self.reveal(give, give_t)), at_fraction=0.2)
        end = left("yylex() returns 0  →  end of input", -6.0, -0.45, 22, RED, mono=True, width=4.6)
        self.cue("l4", lambda: self.reveal(end), at_fraction=0.1)
        self.keep_title()
        rows = [("ID", "a"), ("ASSIGN", "="), ("ID", "a"), ("SHL", "<<"), ("INT_LITERAL", "2"), ("SEMI", ";"), ("EOF", "")]
        source = left("a = a << 2;", -5.8, 1.9, 28, GOLD, mono=True)
        recs = [left(f'<{t}, "{lx}", line 1>', -1.6 + (i // 4) * 4.0, 1.9 - (i % 4) * 0.5, 21, TEAL if t != "EOF" else MUTED, mono=True)
                for i, (t, lx) in enumerate(rows)]
        cap = left("Lecture 05 p. 22", -5.8, 1.3, 18, MUTED)

        def stream():
            self.reveal(source, cap)
            for r in recs:
                self.reveal(r, run_time=0.22)

        self.cue("l5", stream, at_fraction=0.15)
        self.exam_card("card1", "Characters in, tokens out, one per yylex() call. Record = <type, lexeme, line>. Whitespace and comments make no token.")

    # ---------- 2 · longest match, then rule order ----------
    def longest(self):
        self.chapter(2)
        pairs = VGroup(*[left(t, -6.0 + 2.2 * i, 1.95, 24, INK, mono=True) for i, t in
                         enumerate(["= / ==", "1 / 12", "int / integer", "> / >="])])
        self.cue("m1", lambda: self.reveal(pairs), at_fraction=0.1)
        self.keep_title()
        m = Machine({"S": (-5.2, 0.9, False), "GT": (-3.2, 0.9, True), "GE": (-1.2, 0.9, True)},
                    [{"src": "S", "dst": "GT", "text": ">"}, {"src": "GT", "dst": "GE", "text": "="}],
                    start="S", r=0.42, size=22)
        tape = Tape(">=z", 1.2, 1.6, w=0.62)
        book = left("bookmark: GT at 1", 1.0, 0.6, 22, TEAL, mono=True)
        self.reveal(m.group, tape.group)

        def step_gt():
            self.play(*tape.mark(0, 1), *m.pulse([("S", "GT", ">")]), run_time=0.4)
            self.play(*m.light(["GT"]), run_time=0.4)
            self.reveal(book)

        self.cue("m2", step_gt, at_fraction=0.3)
        self.predict("m3", "In accepting GT, next char '=' has an arrow. Emit GT, or keep reading?")
        book2 = left("bookmark: GE at 2", 1.0, 0.6, 22, TEAL, mono=True)
        stuck = left("peek 'z': no arrow → stuck", 1.0, 0.05, 22, RED, mono=True)

        def step_ge():
            self.play(*tape.used(0, 1), *tape.mark(1, 2), *m.calm([("S", "GT", ">")]), *m.pulse([("GT", "GE", "=")]), run_time=0.4)
            self.play(*m.light(["GT"], False), *m.light(["GE"]), Transform(book, book2), run_time=0.4)
            self.wait(1.6)
            self.play(*tape.mark(2, 3, RED), run_time=0.3)
            self.reveal(stuck)

        self.cue("m4", step_ge, at_fraction=0.1)
        emit = left('emit <GE, ">=">   ·   retract z', 1.0, -0.6, 22, GOLD, mono=True, width=5.0)
        mm = left("longest match = maximal munch", -6.0, -0.6, 24, TEAL, bold=True, width=5.6)
        self.cue("m5", lambda: (self.play(*tape.mark(0, 2, TEAL), *tape.used(2, 3), run_time=0.4), self.reveal(emit, mm)),
                 at_fraction=0.25)
        self.keep_title()
        tape2 = Tape("iffy", -5.4, 1.8, w=0.62)
        rules = Code(['"if"      { return IF; }', "[a-z]+    { return ID; }"], 0.6, 1.95, size=20, lh=0.5)
        s1 = tape2.span(0, 2, '"if": length 2', MUTED, 1)
        s2 = tape2.span(0, 4, "[a-z]+: length 4  ✓ ID", TEAL, 2)
        self.reveal(tape2.group, rules.group)
        self.cue("m6", lambda: (self.reveal(s1), self.wait(1.2), self.reveal(s2)), at_fraction=0.2)
        self.clear_items(tape2.group, s1, s2)
        tape3 = Tape("if", -5.4, 1.8, w=0.62)
        t1 = tape3.span(0, 2, '"if": length 2', GOLD, 1)
        t2 = tape3.span(0, 2, "[a-z]+: length 2", GOLD, 2)
        self.reveal(tape3.group, t1, t2)
        self.predict("m7", "On input  if  both rules match 2 characters. Which rule wins?")
        win = self.mark_rows(rules, 0, color=TEAL)
        tie = left("tie → the rule listed FIRST wins → IF", -6.0, -0.35, 24, TEAL, width=6.2)
        self.cue("m8", lambda: self.reveal(tie), at_fraction=0.3)
        self.clear_items(win, tie)
        swapped = Code(["[a-z]+    { return ID; }", '"if"      { return IF; }'], 0.6, 0.55, size=20, lh=0.5)
        warn = left("flex: warning, rule cannot be matched", 0.6, -0.55, 20, RED, mono=True, width=5.4)
        out = left("if  →  ID", -6.0, -0.35, 24, RED, mono=True)
        self.cue("m9", lambda: (self.reveal(swapped.group), self.reveal(swapped.bar(1, color=RED)), self.reveal(warn, out)),
                 at_fraction=0.1)
        self.exam_card("card2", "Longest match first. Only an equal-length tie goes to the rule listed first. Keywords above identifiers.")

    # ---------- 3 · lookahead, buffers, comments ----------
    def lookahead(self):
        self.chapter(3)
        peek = VGroup(
            left("read  =", -6.0, 1.95, 24, INK, mono=True),
            left("peek  =  →  EQ  \"==\"", -3.4, 1.95, 24, TEAL, mono=True),
            left("peek  other  →  ASSIGN  \"=\"", -3.4, 1.4, 24, GOLD, mono=True),
        )
        self.cue("k1", lambda: self.reveal(peek), at_fraction=0.2)
        tape = Tape("42x", 2.4, 1.65, w=0.62)
        res = left('emit NUM "42", retract x', 2.0, 0.85, 22, TEAL, mono=True, width=4.0)

        def scan42():
            self.reveal(tape.group)
            self.play(*tape.mark(0, 1), run_time=0.3)
            self.play(*tape.mark(1, 2), run_time=0.3)
            self.play(*tape.mark(2, 3, RED), run_time=0.3)
            self.reveal(res)

        self.cue("k2", scan42, at_fraction=0.15)
        self.keep_title()
        chain = Tape("<<=", -5.6, 1.7, w=0.62)
        cons = left("consume <", -6.0, 0.85, 22, INK, mono=True)
        p1 = left("peek #1: '<'?", -3.6, 0.85, 22, GOLD, mono=True)
        p2 = left("peek #2: '='?", -1.0, 0.85, 22, GOLD, mono=True)
        self.reveal(chain.group, cons, p1, p2)
        self.predict("k3", "Scanning <<= needs two peeks. How many characters does each peek inspect?")
        ans = left("each peek inspects ONE character  →  SHL_ASSIGN \"<<=\"", -6.0, 0.25, 22, TEAL, mono=True, width=11.5)
        self.cue("k4", lambda: (self.play(*chain.mark(0, 3, TEAL), run_time=0.4), self.reveal(ans)), at_fraction=0.1)
        fort = VGroup(
            left("DO 5 I = 1,25", -6.0, -0.45, 24, INK, mono=True), left("a loop", -2.9, -0.45, 22, TEAL),
            left("DO 5 I = 1.25", -6.0, -0.95, 24, INK, mono=True), left("assignment to DO5I", -2.9, -0.95, 22, GOLD),
            left("deciding , or . comes after an unbounded numeral", 0.6, -0.7, 20, RED, width=5.4),
        )
        self.cue("k5", lambda: self.reveal(fort), at_fraction=0.2)
        self.keep_title()
        chars = list("int x = 3") + ["eof"] + list("; y = 1") + ["eof"]
        buf = [cell(c if c != " " else "␣", -5.6 + i * 0.6, 1.5, 0.6, 0.55, RED if c == "eof" else INK, 18 if c == "eof" else 22)
               for i, c in enumerate(chars)]
        halves = VGroup(left("buffer 1", -5.85, 2.05, 18, MUTED), left("buffer 2", 0.15, 2.05, 18, MUTED))
        lb = VGroup(arrow(-3.2, 0.55, -3.2, 1.15, TEAL), left("lexemeBegin", -4.0, 0.3, 18, TEAL, mono=True))
        fw = VGroup(arrow(-1.4, 0.55, -1.4, 1.15, GOLD), left("forward", -1.85, 0.3, 18, GOLD, mono=True))
        sent = left("sentinel eof: one test for 'end of buffer'", 1.2, 0.6, 18, RED, width=4.8)
        self.cue("k6", lambda: self.reveal(*buf, halves, lb, fw, sent), at_fraction=0.15)
        self.keep_title()
        src = Code(["int total = 12;     // running sum", "/* accumulate", "     values */",
                    "if (total >= max) total = 0;"], -5.5, 1.85, size=20, lh=0.46)
        nums = VGroup(*[left(str(i + 1), -6.05, src.row_y(i), 20, MUTED, mono=True) for i in range(4)])
        self.reveal(src.group, nums)

        def dim_comments():
            self.reveal(src.bar(0, x0=-3.16, color=RED), src.bar(1, 2, color=RED))
            self.reveal(left("skipped: no token", 1.6, src.row_y(1), 20, RED))

        self.cue("k7", dim_comments, at_fraction=0.35)
        self.predict("k8", "The block comment covers lines 2 and 3. On which line is the keyword  if ?")
        ln = left('<KEYWORD, "if", line 4>   every \\n counts, even inside /* */', -5.5, -0.4, 20, TEAL, mono=True, width=11.0)
        self.cue("k9", lambda: (self.reveal(src.bar(3, x1=-5.2, color=TEAL)), self.reveal(ln)), at_fraction=0.05)
        self.exam_card("card3", "Peek without consuming. Multi-symbol = a chain of single peeks. Skip whitespace and comments, but count every \\n.")

    # ---------- 4 · token buffer, classes, errors ----------
    def buffer_errors(self):
        self.chapter(4)
        letters = ["a", "1", "2", "\\0", "", ""]
        cells = [cell(c, -5.6 + i * 0.62, 1.75, 0.62, 0.58, TEAL if c == "\\0" else INK, 22) for i, c in enumerate(letters)]
        lab = left("char buf[MAX_LEXEME];   i = 3", -6.0, 2.25 - 0.05, 18, MUTED, mono=True)
        peeked = VGroup(cell(";", -1.4, 1.75, 0.62, 0.58, GOLD, 22), left("ungetc(';')", -0.9, 1.75, 20, GOLD, mono=True))
        self.cue("b1", lambda: self.reveal(*cells, lab, peeked), at_fraction=0.1)
        heads = [("buf shape", 2.7), ("token type", 2.4)]
        rows = [("all digits", "INT_LITERAL"), ("[a-z] then digits", "IDENTIFIER"), ("word, neither", "ERROR")]
        table = []
        for r, (shape, tok) in enumerate(rows):
            y = 0.75 - r * 0.5
            table += [cell(shape, -4.6, y, 2.9, 0.5, INK, 20, mono=False), cell(tok, -1.9, y, 2.4, 0.5, TEAL if r < 2 else RED, 20)]
        self.cue("b2", lambda: self.reveal(*table), at_fraction=0.2)
        ab = VGroup(left("buf = \"ab\"", 1.2, 0.75, 24, GOLD, mono=True), left("→  ?", 3.3, 0.75, 24, GOLD, mono=True))
        self.reveal(ab)
        self.predict("b3", "Which class is the buffered word  ab ?")
        verdict = left("ERROR: a letter must be followed by digits", 1.2, 0.15, 20, RED, width=4.9)
        ops = left("=, (, ; are classified during the peek chain", 1.2, -0.35, 20, MUTED, width=4.9)
        self.cue("b4", lambda: self.reveal(verdict, ops), at_fraction=0.05)
        self.keep_title()
        errs = [("illegal character", "@"), ("unterminated string", "\"hello"), ("unterminated comment", "/* note"),
                ("malformed number", "3.14.5   2e"), ("invalid escape", "'\\q'")]
        etable = []
        for r, (kind, ex) in enumerate(errs):
            y = 1.95 - r * 0.46
            etable += [cell(kind, -4.4, y, 3.3, 0.46, INK, 19, mono=False), cell(ex, -1.55, y, 2.3, 0.46, RED, 19)]
        self.cue("e1", lambda: self.reveal(*etable), at_fraction=0.2)
        recs = VGroup(*[left(t, 0.6, 1.95 - i * 0.46, 20, c, width=5.4) for i, (t, c) in enumerate([
            ("1  never stop at the first error", TEAL), ("2  delete the bad character", INK),
            ("3  insert the missing terminator", INK), ("4  synchronize: skip to a safe point", INK)])])
        self.cue("e2", lambda: self.reveal(recs), at_fraction=0.1)
        bad = Tape("int x = 3@14;", -5.6, -0.55, w=0.42, h=0.48, size=20)
        fixed = left("line 1: illegal '@' → delete → int x = 3 14 ;", -0.0, -0.55, 18, TEAL, mono=True, width=6.0)
        self.cue("e3", lambda: (self.reveal(bad.group), self.play(*bad.mark(9, 10, RED), run_time=0.3), self.reveal(fixed)),
                 at_fraction=0.1)
        self.exam_card("card4", "Buffer, null-terminate, push back, classify. Five error types. Report, then delete / insert / synchronize, and keep going.")

    # ---------- 5 · the Lex file ----------
    def lex_file(self):
        self.chapter(5)
        parts = [("Definitions", "%{ C code %}   ·   name  pattern", GOLD), ("%%", "", MUTED),
                 ("Rules", "pattern   { action }", TEAL), ("%%", "", MUTED),
                 ("User code", "main(), yywrap(), helpers", INK)]
        items = []
        for i, (name, body, color) in enumerate(parts):
            y = 2.0 - i * 0.55
            if name == "%%":
                items.append(left("%%", -5.2, y, 24, MUTED, mono=True))
            else:
                items += [note(name, -4.6, y, 2.4, 0.5, color, 22), left(body, -3.1, y, 20, INK, mono=True, width=3.4)]
        self.cue("f1", lambda: self.reveal(*items), at_fraction=0.3)
        defs = Code(["%{", "int count;", "%}", "digit   [0-9]", "letter  [a-zA-Z]", "%option noyywrap"], 1.0, 2.05, size=19, lh=0.36)
        self.cue("f2", lambda: (self.reveal(defs.group), self.reveal(defs.bar(0, 2, color=GOLD), defs.bar(3, 4, color=TEAL))),
                 at_fraction=0.15)
        self.clear_items(*self.scene_items[-3:])
        rules = Code(["{letter}+    { count++; }", "rain |", "rose         { printf(...); }"], 1.0, 2.05, size=19, lh=0.4)
        bar_note = left("|  =  same action as the next rule", 1.0, 0.6, 19, GOLD, width=5.0)
        self.cue("f3", lambda: (self.reveal(rules.group), self.reveal(rules.bar(1, color=GOLD), bar_note)), at_fraction=0.2)
        self.clear_items(*self.scene_items[-3:])
        user = Code(["int main() {", "    yylex();", "    return 0;", "}"], 1.0, 2.05, size=19, lh=0.36)
        dflt = left("empty?  Lex supplies this main()", 1.0, 0.45, 19, TEAL, width=5.0)
        self.cue("f4", lambda: self.reveal(user.group, dflt), at_fraction=0.2)
        self.keep_title()
        tl = Code(['[\\t ]+            ;', 'rain |', 'rose     { printf("%s!! That is my favorite.\\n", yytext); }',
                   '"potato chip" |', 'potato |', 'chip     { printf("%s...!! now and then, ...\\n", yytext); }',
                   '[A-Za-z]+         { printf("%s..., what is that?\\n", yytext); }', '.|\\n              { ECHO; }'],
                  -6.0, 2.05, size=17, lh=0.33)
        src = left("try_lex.l  (L9_Lex p. 6)", 1.5, tl.row_y(7), 17, MUTED)
        self.cue("f5", lambda: self.reveal(tl.group, src), at_fraction=0.1)
        tape = Tape("rainbow", -5.6, -0.95, w=0.45, h=0.48, size=20)
        self.reveal(tape.group)
        self.predict("f6", "Input: rainbow. Which rule wins, and what is printed?", cx=2.75, w=6.5, y=-0.95)
        s1 = tape.span(0, 4, "rain: 4", MUTED, 1, size=18)
        s2 = tape.span(0, 7, "[A-Za-z]+: 7 ✓", TEAL, 1, size=18)
        out = left("rainbow..., what is that?", 0.0, -1.0, 22, TEAL, mono=True)

        def win():
            self.reveal(tl.bar(6, color=TEAL))
            self.reveal(s1)
            self.wait(1.0)
            self.clear_items(s1)
            self.reveal(s2, out)

        self.cue("f7", win, at_fraction=0.15)
        tie = left("rain: tie 4 = 4 → earlier rule.  potato chip (11) beats potato (6).", -2.3, -1.6, 19, GOLD, width=8.3)
        self.cue("f8", lambda: (self.reveal(tl.bar(1, 2, color=GOLD)), self.reveal(tie)), at_fraction=0.1)
        self.keep_title()
        cid = Code(["{letter}({letter}|{digit})*   count++;", "%%", "/* no catch-all rule */"], -6.0, 2.0, size=19, lh=0.4)
        inp = left("input:   int a1 = b2 + 3;", -6.0, 0.55, 22, INK, mono=True)
        outp = Code(["  =  + 3;", "number of identifiers = 3"], -6.0, -0.15, size=20, lh=0.42, colors={0: GOLD, 1: INK})
        why = left("echoed: no rule matched them", 0.4, -0.15, 20, GOLD, width=5.4)
        why2 = left("int counts as an identifier too", 0.4, -0.57, 20, MUTED, width=5.4)
        self.cue("f9", lambda: (self.reveal(cid.group, inp), self.reveal(outp.group, why, why2)), at_fraction=0.15)
        self.exam_card("card5", "Definitions  %%  rules  %%  user code. Definitions: name then pattern. Unmatched text is ECHOed.")

    # ---------- 6 · yytext, yyleng, yylval, yywrap ----------
    def actions(self):
        self.chapter(6)
        tape = Tape("Hi All !!!!!", -5.6, 1.75, w=0.5)
        self.reveal(tape.group)
        vals = VGroup(left('yytext = "All"', 1.2, 1.95, 24, TEAL, mono=True), left("yyleng = 3", 1.2, 1.4, 24, TEAL, mono=True))
        self.cue("y1", lambda: (self.play(*tape.mark(3, 6), run_time=0.4), self.reveal(vals)), at_fraction=0.3)
        self.play(*tape.used(3, 6), *tape.mark(7, 12), run_time=0.4)
        q = VGroup(left('yytext = "!!!!!"', 1.2, 0.75, 24, GOLD, mono=True), left("yyleng = ?", 1.2, 0.2, 24, GOLD, mono=True))
        self.reveal(q)
        self.predict("y2", "The match is  !!!!!  What is yyleng?")
        self.keep_title()
        act = Code(["{num}  { yylval = atof(yytext);", "         return NUM; }"], -6.0, 1.95, size=22, lh=0.48)
        notes = VGroup(left("value → yylval", 0.9, 1.95, 22, TEAL), left("code  → return", 0.9, 1.47, 22, GOLD))
        self.cue("y3", lambda: (self.reveal(act.group), self.reveal(act.bar(0, x0=-4.9, x1=-1.72), notes)), at_fraction=0.3)
        table = []
        for r, (a, b) in enumerate([("return NUM;", "token code; value already in yylval"),
                                    ("return yytext[0];", "one char, e.g. '+', is its own code"),
                                    ("no return", "skip, keep scanning (spaces)"),
                                    ("yylex() returns 0", "end of input")]):
            y = 0.75 - r * 0.46
            table += [cell(a, -4.4, y, 3.4, 0.46, GOLD if r == 1 else INK, 19), cell(b, 0.6, y, 6.4, 0.46, INK, 19, mono=False)]
        self.cue("y4", lambda: self.reveal(*table), at_fraction=0.1)
        self.keep_title()
        y_file = note("%token NUM", -4.6, 1.75, 2.8, 0.62, GOLD, 22, mono=True)
        hdr = note("#define NUM 258", -0.6, 1.75, 3.4, 0.62, TEAL, 22, mono=True)
        l_file = note('#include "y.tab.h"', 3.7, 1.75, 3.6, 0.62, INK, 22, mono=True)
        cap = VGroup(left("Expr.y", -5.3, 2.25, 17, MUTED), left("y.tab.h  (yacc -d)", -1.6, 2.25, 17, MUTED), left("Expr.l", 2.4, 2.25, 17, MUTED))
        a1, a2 = arrow(-3.15, 1.75, -2.35, 1.75), arrow(1.15, 1.75, 1.85, 1.75)
        res = left("codes 0–255 are kept for single characters", -6.0, 1.0, 20, MUTED)
        self.cue("y5", lambda: self.reveal(y_file, a1, hdr, a2, l_file, cap, res), at_fraction=0.2)
        ww = left("end of file  →  yywrap()  →  ?", -6.0, 0.35, 24, GOLD, mono=True)
        self.reveal(ww)
        self.predict("y6", "At end of file Lex calls yywrap(). What must it return to stop?")
        ways = Code(["int yywrap() { return 1; }    /* 1 = stop, 0 = next file */",
                     "%option noyywrap", "gcc lex.yy.c -ll        (flex: -lfl)"], -6.0, -0.3, size=19, lh=0.42)
        self.cue("y7", lambda: self.reveal(ways.group), at_fraction=0.1)
        self.exam_card("card6", "yytext = text, yyleng = length, yylval = value, return = code, 0 = end. yywrap() returns 1 to stop.")

    # ---------- 7 · build ----------
    def build(self):
        self.chapter(7)
        stages = [("lex.l", INK), ("lex.yy.c", TEAL), ("a.out", GOLD), ("tokens", INK)]
        boxes = [note(n, -5.0 + i * 3.3, 1.75, 2.2, 0.6, c, 22, mono=True) for i, (n, c) in enumerate(stages)]
        tools = ["flex", "gcc", "input"]
        arrows = [arrow(-3.85 + i * 3.3, 1.75, -3.0 + i * 3.3 - 0.05, 1.75) for i in range(3)]
        words = [centered(t, -3.42 + i * 3.3, 2.2, 18, GOLD, mono=True) for i, t in enumerate(tools)]
        self.cue("w1", lambda: self.reveal(*boxes, *arrows, *words), at_fraction=0.15)
        cmds = Code(["$ yacc -d Expr.y     → y.tab.c  y.tab.h", "$ flex Expr.l        → lex.yy.c",
                     "$ ____________________________________"], -6.0, 0.75, size=21, lh=0.5)
        self.cue("w2", lambda: self.reveal(cmds.group), at_fraction=0.1)
        self.predict("w3", "Write the command that compiles everything into an executable named  result.")
        answer = left("$ gcc lex.yy.c y.tab.c -o result -lm", -6.0, cmds.row_y(2), 21, TEAL, mono=True)
        why = left("-lm: maths library for pow()", 0.0, cmds.row_y(2) - 0.5, 19, MUTED)
        self.cue("w4", lambda: (self.fill_blank(cmds.rows[2], answer), self.reveal(why)), at_fraction=0.05)
        self.keep_title()
        rows = [("what", "original Unix tool", "fast lex: free, used today"),
                ("input file", ".l, same 3 parts", ".l, same 3 parts"),
                ("output", "lex.yy.c", "lex.yy.c"),
                ("library", "-ll", "-lfl"),
                ("%option lines", "no", "yes (noyywrap, yylineno)")]
        cells = [cell("Lex", -2.1, 1.95, 2.8, 0.46, MUTED, 19, mono=False), cell("Flex", 1.3, 1.95, 4.0, 0.46, MUTED, 19, mono=False)]
        for r, row in enumerate(rows):
            y = 1.49 - r * 0.46
            cells += [cell(row[0], -4.9, y, 2.6, 0.46, INK, 18, mono=False),
                      cell(row[1], -2.1, y, 2.8, 0.46, INK, 18, mono=False),
                      cell(row[2], 1.3, y, 4.0, 0.46, TEAL if r in (0, 4) else INK, 18, mono=False)]
        self.cue("w5", lambda: self.reveal(*cells), at_fraction=0.1)
        self.exam_card("card7", "flex x.l → gcc lex.yy.c. With Yacc: yacc -d x.y, flex x.l, gcc lex.yy.c y.tab.c -o name (-lm for pow).")

    # ---------- 8 · Mid-Sem Set A Q2 ----------
    def set_a(self):
        self.chapter(8)
        lines = ["%{  ...  #define YYSTYPE double  #include \"y.tab.h\"  %}",
                 "_______________________________      /* TEST ITEM 1 */",
                 "%%",
                 "{num}  { __________ = atof(yytext);  /* TEST ITEM 2 */",
                 "         return NUM; }",
                 "[ \\t]  ;",
                 "\\n     { return '\\n'; }",
                 ".      { return yytext[0]; }"]
        code = Code(lines, -6.0, 2.05, size=19, lh=0.38)
        tag = left("MID-SEM SET A · Q2 · 5 MARKS · Expr.l", 1.2, -0.95 + 0.0, 18, GOLD, bold=True)
        tag.move_to(at(1.2 + tag.get_width() / 2, 2.05 - 0.38 * 2))
        self.reveal(code.group, tag)
        self.cue("s1", lambda: self.reveal(code.bar(1, color=GOLD)), at_fraction=0.2)
        self.predict("s2", "TEST ITEM 1: write the definition of  num  (integers with an optional decimal part).")
        num = left("num   [0-9]+(\\.[0-9]+)?", -6.0, code.row_y(1), 19, TEAL, mono=True)
        ok = left("✓ 7   ✓ 12.5   ✗ .5   ✗ 5.", 1.2, code.row_y(5), 20, MUTED, mono=True)
        self.cue("s3", lambda: (self.fill_blank(code.rows[1], num), self.reveal(ok)), at_fraction=0.05)
        item2 = left("{num}  { yylval = atof(yytext);", -6.0, code.row_y(3), 19, TEAL, mono=True)
        self.cue("s4", lambda: self.fill_blank(code.rows[3], item2), at_fraction=0.15)
        self.keep_title()
        ladder = Code(["expr : expr '+' term | term ;", "term : term '*' pow  | pow ;",
                       "pow  : _______________  { $$ = pow($1, $3); }", "     | _______________ ;",
                       "factor : '(' expr ')' | NUM ;"], -6.0, 2.0, size=20, lh=0.44)
        tag2 = left("Expr.y · TEST ITEM 3", 1.6, 2.0, 18, GOLD, bold=True)
        tag2.move_to(at(6.0 - tag2.get_width(), 2.0))
        self.reveal(ladder.group, tag2)
        p1 = left("pow  : factor '^' pow    { $$ = pow($1, $3); }", -6.0, ladder.row_y(2), 20, TEAL, mono=True)
        p2 = left("     | factor ;", -6.0, ladder.row_y(3), 20, TEAL, mono=True)
        p2.move_to(at(-6.0 + 5 * MONO_W[20] + p2.get_width() / 2, ladder.row_y(3)))
        self.cue("s5", lambda: (self.fill_blank(ladder.rows[2], p1), self.fill_blank(ladder.rows[3], p2)), at_fraction=0.4)
        self.predict("s6", "With pow : factor '^' pow, what does  2^3^2  print?")
        res = VGroup(left("2^3^2 = 2^(3^2) = 2^9 = 512", -6.0, -0.35, 24, TEAL, mono=True),
                     left("left-recursive pow : pow '^' factor  →  64  ✗", -6.0, -0.85, 20, RED, mono=True))
        self.cue("s7", lambda: self.reveal(res), at_fraction=0.05)
        self.keep_title()
        items = Code(["int main() {", "    printf(\"Enter mathematical expressions:\\n\");",
                      "    yyparse();                 /* TEST ITEM 4 */", "    return 0;", "}",
                      "$ gcc lex.yy.c y.tab.c -o result -lm    /* TEST ITEM 5 */"], -6.0, 2.0, size=20, lh=0.42,
                     colors={2: TEAL, 5: TEAL})
        self.cue("s8", lambda: (self.reveal(items.group), self.reveal(items.bar(2, color=TEAL, x1=-4.1))), at_fraction=0.15)
        self.exam_card("card8", "num [0-9]+(\\.[0-9]+)?  ·  yylval = atof(yytext)  ·  pow : factor '^' pow | factor  ·  yyparse();")

    # ---------- 9 · ExprLang, manual vs generated, testing ----------
    def exprlang(self):
        self.chapter(9)
        spec = [("IDENTIFIER", "{LOWER}{DIGIT}+    x1, a12"), ("INT_LITERAL", "{DIGIT}+"), ("OP", "+ - * / ="),
                ("PUNCT", "( ) ;"), ("skipped", "\"//\".*   [ \\t\\r]+   \\n"), ("ERROR (last)", "[a-zA-Z0-9_]+   .")]
        table = []
        for r, (tok, rx) in enumerate(spec):
            y = 2.0 - r * 0.42
            col = RED if r == 5 else (MUTED if r == 4 else TEAL)
            table += [cell(tok, -4.9, y, 2.4, 0.42, col, 18), cell(rx, -1.4, y, 4.6, 0.42, INK, 18)]
        self.cue("x1", lambda: self.reveal(*table), at_fraction=0.2)
        out = Code(["x1 = 42 + y;", "IDENTIFIER 'x1'  OP '='  INT_LITERAL '42'", "OP '+'  ERROR 'y'  PUNCT ';'"],
                   1.3, 2.0, size=17, lh=0.4, colors={0: GOLD})
        self.cue("x2", lambda: (self.reveal(out.group), self.reveal(out.bar(2, x0=2.05, x1=3.2, color=RED))), at_fraction=0.2)
        tape = Tape("9x", 1.6, 0.4, w=0.6)
        self.reveal(tape.group)
        self.predict("x3", "Input  9x . Which token(s) does ExprLang produce?", cx=3.65, w=4.9, y=-0.75)
        s1 = tape.span(0, 1, "{INT}: 1", MUTED, 1, size=17)
        s2 = tape.span(0, 2, "catch-all: 2 ✓", RED, 2, size=17)
        res = left("ERROR '9x'", 3.3, 0.4, 22, RED, mono=True)
        self.cue("x4", lambda: (self.reveal(s1), self.wait(0.8), self.reveal(s2, res)), at_fraction=0.15)
        self.keep_title()
        heads = [cell("Hand-written (lexer_manual.c)", -3.0, 2.0, 5.9, 0.46, GOLD, 19, mono=False),
                 cell("Generated (lexer.l, Flex)", 3.0, 2.0, 5.9, 0.46, TEAL, 19, mono=False)]
        pairs = [("you write and step through every transition", "~10 rules replace ~150 lines"),
                 ("handles non-regular rules: nested comments, indentation", "one new line adds a token"),
                 ("custom error messages", "longest match built in; pairs with yacc")]
        cells = []
        for r, (a, b) in enumerate(pairs):
            y = 1.54 - r * 0.46
            cells += [cell(a, -3.0, y, 5.9, 0.46, INK, 17, mono=False), cell(b, 3.0, y, 5.9, 0.46, INK, 17, mono=False)]
        self.cue("x5", lambda: self.reveal(*heads, *cells), at_fraction=0.15)
        tests = VGroup(*[left(t, -6.0 + (i // 2) * 6.0, 0.15 - (i % 2) * 0.42, 19, INK, width=5.7) for i, t in enumerate([
            "1  unit test per token category", "2  boundary: empty input, no final \\n",
            "3  ambiguity: if / iffy,  = / ==", "4  error path: error AND recovery"])])
        self.cue("x6", lambda: self.reveal(tests), at_fraction=0.1)
        more = VGroup(left("golden file: compare with saved output", -6.0, -0.8, 19, TEAL, width=5.7),
                      left("differential: two lexers agree, no answer key", 0.0, -0.8, 19, TEAL, width=5.9),
                      left("a rule that never fires → maybe shadowed", -6.0, -1.22, 19, RED, width=5.7))
        self.cue("x7", lambda: self.reveal(more), at_fraction=0.1)
        self.exam_card("card9", "Catch-all rules last. Hand-written for control and non-regular rules; Flex for speed. Test categories, edges, ties, errors.")

    # ---------- 10 · Re-Mid B Q2 solved ----------
    def remid(self):
        self.chapter(10)
        code = Code(self.REMID_LINES, -6.0, 2.05, size=17, lh=0.33)
        self.reveal(code.group)
        words = [left("a newline", 2.0, code.row_y(0), 18, MUTED), left("a word: run of non-blanks", 2.0, code.row_y(2), 18, MUTED),
                 left("any other single char", 2.0, code.row_y(8), 18, MUTED)]

        def read_rules():
            for w, r in zip(words, (0, 2, 8)):
                self.reveal(code.bar(r, x1=-4.93 if r != 8 else -5.6, color=TEAL), w, run_time=0.3)
                self.wait(0.9)

        self.cue("h1", read_rules, at_fraction=0.25)
        self.predict("h2", "Does  [^ \\t\\n]+  match  !!!!!  ?", cx=3.8, w=4.6, y=-1.55)
        yes = left("yes: ! is not space, tab or newline", 2.0, -0.85, 18, TEAL, width=4.0)
        self.cue("h3", lambda: self.reveal(yes), at_fraction=0.05)
        self.clear_items(yes)
        i1 = left("nchar++; }", -6.0 + 12 * MONO_W[17], code.row_y(1), 17, TEAL, mono=True)
        i2a = left("nword++;", -6.0 + 13 * MONO_W[17], code.row_y(2), 17, TEAL, mono=True)
        i2b = left("nchar += yyleng;", -6.0 + 12 * MONO_W[17], code.row_y(3), 17, TEAL, mono=True)

        def items12():
            self.play(code.rows[1].animate.set_opacity(0), code.rows[2].animate.set_opacity(0),
                      code.rows[3].animate.set_opacity(0), run_time=0.3)
            first = left("[^ \\t\\n]+  {", -6.0, code.row_y(2), 17, INK, mono=True)
            self.reveal(first, i1)
            self.wait(2.0)
            self.reveal(i2a, i2b)

        self.cue("h4", items12, at_fraction=0.2)
        i3 = left("if (yyleng > longest) {", -6.0 + 12 * MONO_W[17], code.row_y(4), 17, TEAL, mono=True)
        i3b = left("strncpy(longWord, yytext, ...);", -6.0 + 16 * MONO_W[17], code.row_y(6), 17, TEAL, mono=True)
        i4 = left('%%   ...   printf("Longest word is: %s (Length: %d)\\n", longWord, longest);', -6.0, code.row_y(9), 17, TEAL, mono=True,
                  width=11.9)

        def items34():
            self.fill_blank(code.rows[4], i3, run_time=0.3)
            self.fill_blank(code.rows[6], i3b, run_time=0.3)
            self.wait(2.2)
            self.fill_blank(code.rows[9], i4, run_time=0.3)

        self.cue("h5", items34, at_fraction=0.15)
        self.keep_title()
        cols = [("match", 1.5), ("rule", 1.8), ("nchar", 1.1), ("nword", 1.1), ("nline", 1.1), ("longest", 1.3), ("longWord", 1.6)]
        xs = []
        x = -6.0
        for _, w in cols:
            xs.append(x + w / 2)
            x += w
        head = [cell(n, xs[i], 2.0, cols[i][1], 0.42, MUTED, 17) for i, (n, _) in enumerate(cols)]
        trace = [("Hi", "word", "2", "1", "0", "2", "Hi"), ("␣", ".", "3", "1", "0", "2", "Hi"),
                 ("All", "word", "6", "2", "0", "3", "All"), ("␣", ".", "7", "2", "0", "3", "All"),
                 ("!!!!!", "word", "12", "3", "0", "5", "!!!!!"), ("\\n", "\\n", "13", "3", "1", "5", "!!!!!")]
        rows = [[cell(v, xs[c], 1.58 - r * 0.42, cols[c][1], 0.42, GOLD if (c in (5, 6) and r in (0, 2, 4)) else INK, 17)
                 for c, v in enumerate(row)] for r, row in enumerate(trace)]
        self.reveal(*head)

        def run_trace():
            for r, row in enumerate(rows):
                self.reveal(*row, run_time=0.25)
                self.wait(0.75 if r in (0, 2, 4) else 0.2)

        self.cue("h6", run_trace, at_fraction=0.05)
        self.predict("h7", "Write the last line printed:  Longest word is: ____ (Length: __)", y=-1.9)
        final = left("Longest word is: !!!!! (Length: 5)", -5.0, -1.3, 28, TEAL, mono=True, bold=True)
        wrong = left("not  All (Length: 3)", 2.2, -1.0, 22, RED, mono=True)
        wrong.move_to(at(6.0 - wrong.get_width() / 2, -1.3))
        self.cue("h8", lambda: self.reveal(final, wrong), at_fraction=0.05, hold=1.0)

    # ---------- 11 · recap ----------
    def recap(self):
        self.chapter(11)
        lines = [
            ("Lexer", "characters → tokens <type, lexeme, line>, one per yylex() call"),
            ("Choose", "longest match first · tie → earlier rule · keywords above ID"),
            ("Scan", "peek without consuming · skip whitespace/comments, count \\n"),
            ("Errors", "5 types · report, delete / insert / synchronize, keep going"),
            ("Lex file", "definitions %% rules %% user code · unmatched text is ECHOed"),
            ("Names", "yytext · yyleng · yylval = atof(yytext); return NUM; · yywrap → 1"),
            ("Build", "yacc -d · flex · gcc lex.yy.c y.tab.c -o result -lm · yyparse()"),
        ]
        items = []
        for i, (headw, body) in enumerate(lines):
            y = 2.0 - i * 0.56
            items.append(left(headw, -6.0, y, 22, TEAL, bold=True))
            items.append(left(body, -4.2, y, 20, INK, width=10.1))
        self.cue("r1", lambda: self.reveal(*items[:8]), at_fraction=0.05)
        self.cue("r2", lambda: self.reveal(*items[8:]), at_fraction=0.05, hold=2.0)
