"""Block 01 film: Compiler and regex foundations. ManimGL scene B01Film, narrated by Heart.

From the project root (one render at a time):
    mkdir -p render-output/b01
    CD_B01_TIMELINE=render-output/b01/timeline.json PYTHONDONTWRITEBYTECODE=1 \
      .venv/bin/manimgl lessons/b01-foundations/film.py B01Film \
      -w -l --fps 15 --video_dir render-output/b01 --file_name draft      # draft
    # final: replace "-l --fps 15" with "--hd --fps 30" and --file_name raw

Environment:
    CD_TTS_DIR          Kokoro install (default ~/.local/share/compiler-study-tts)
    CD_B01_VOICE_CACHE  WAV cache keyed by wording (default render-output/b01/voice)
    CD_B01_TIMELINE     JSON chapter timeline; chapters.ffmeta is written beside it

The render prints "LAYOUT WARNING" lines when two board items overlap or an item
leaves the board. Package with ffmpeg (see blueprint.md, "Packaging").

Sources: Lecture 01 pp. 10-25 (definition, six phases, newval = oldval + 12),
Lecture 02 pp. 3-10 and Lecture 03 pp. 3-30 (alphabet, regex rules, precedence,
language operations, shorthand, regular definitions, token classes, properties,
limits, Chomsky hierarchy), Mid-Sem Set A Q2 (num in Lex). Items marked
"(new example)" are not the instructor's. Every answer is checked by verify.py.
"""

import hashlib
import json
import os
from pathlib import Path
from subprocess import run
from textwrap import fill
import wave

import numpy as np
from manimlib import (
    FadeIn, FadeOut, Indicate, Line, RoundedRectangle, Scene, Text, Transform,
    TransformFromCopy, VGroup, linear,
)

# Palette and fonts follow lessons/04-predictive/predictive_film.py.
BG = "#0D1824"
PANEL = "#142637"
SURFACE = "#102030"
LINE = "#36516B"
INK = "#F2F6FA"
MUTED = "#B9CEE1"
TEAL = "#A4EED7"
GOLD = "#FFD194"
RED = "#FFB8BF"
LILAC = "#D3C4FF"
GREEN_BOX = "#204740"
GOLD_BOX = "#473B2B"
RED_BOX = "#482E3C"
LILAC_BOX = "#332E4D"
FILLS = {TEAL: GREEN_BOX, GOLD: GOLD_BOX, RED: RED_BOX, LILAC: LILAC_BOX}

# Board limits used by the layout audit.
BOARD_X = (-6.25, 6.25)
BOARD_Y = (-2.33, 2.37)

CHAPTERS = (
    ("By the end you can do this", 1),
    ("Start from what you already know", 2),
    ("Six phases, one statement", 3),
    ("Which phase catches the error?", 9),
    ("The lexer cuts characters into tokens", 12),
    ("Pattern, token, lexeme, attribute", 15),
    ("Alphabet, string, language", 17),
    ("Union, concatenation, star", 23),
    ("Precedence: who grabs what", 27),
    ("Shorthand and regular definitions", 31),
    ("Token classes and tie-breaks", 35),
    ("Build and test id and num", 39),
    ("Properties, laws and limits", 43),
    ("The hierarchy of languages", 47),
    ("The hook, solved on paper", 49),
    ("Recap: what to write", 50),
)

SPEECH = {
    'hook_a': 'Here is an exam-shaped question. By the end, you can answer it from a blank page. Part a: list the tokens of new val equals old val plus twelve.',
    'hook_b': 'Part b: regular definitions for an identifier and an unsigned number.',
    'hook_c': 'Part c: the phase that catches each of three errors.',
    'hook_calm': "New words? That's fine. We build each one from zero, with this one line of code.",
    'k_chars': 'You already know two things. Code is typed one character at a time. This line is twenty characters, counting spaces.',
    'k_words': 'And you read words, not letters. Run together, the quick brown fox is hard to read.',
    'k_plan': 'A compiler must do the same cutting: characters in, words out, plus rules for what a word may look like.',
    'c_def': 'A compiler translates a program into an equivalent program in a target language, and reports errors. Equivalent means it does exactly the same thing.',
    'c_office': 'Picture an office with six desks in a row. Each desk does one job and passes the page on. Each desk is a phase.',
    'c_lex': 'Desk one, the lexical analyzer, groups characters into tokens.',
    'c_pred': 'Pause and predict. Which phase is the first to know that plus joins old val and twelve?',
    'c_syn': 'Syntax. Desk two, the parser, builds a parse tree that shows plus joining old val and twelve.',
    'c_sem': "Desk three, the semantic analyzer, checks meaning, mainly types. Does new val's type match old val plus twelve?",
    'c_front': 'These three desks understand the source: the front end, or analysis.',
    'c_icg': 'Desk four flattens the tree into three address code.',
    'c_opt': 'Desk five, the optimizer, keeps the result but saves work. Temp one only carries the sum, so two lines become one.',
    'c_gen': 'Desk six, the code generator, writes machine instructions.',
    'c_back': 'These three desks build the target: the back end, or synthesis.',
    'c_help': 'Two helpers serve every desk. The symbol table stores names and types. The error handler records each fault and lets the line keep running.',
    'c_card': 'Exam card. Six phases in order, two halves, two helpers.',
    'e_intro': "Each desk catches only the mistakes it looks at. Let's sort three errors.",
    'e_lex': "Line one. The at sign fits no token pattern. That's a lexical error.",
    'e_syn': 'Line two. The tokens are fine, but a semicolon is missing, so the order breaks the grammar. Syntax error.',
    'e_pred': 'Pause and predict. Line three has good tokens and good grammar, but adds an int to an array. Which phase rejects it?',
    'e_sem': 'Semantic. It parses, but the meaning is wrong. Type errors belong to the semantic analyzer, not the parser.',
    'e_card': 'Exam card. Bad character, lexical. Bad order, syntax. Bad meaning, semantic.',
    'x_read': 'Zoom into desk one. The lexer reads characters left to right.',
    'x_group': 'n, e, w, v, a, l belong together. They form one word, tagged identifier. A tagged word is a token.',
    'x_rest': 'Then assign, identifier, add, and number.',
    'x_space': 'Spaces are recognised, then thrown away. So are comments.',
    'x_table': 'New names go into the symbol table: new val is entry one, old val entry two.',
    'x_pred': 'Pause and predict. Does the lexer report an error for this scrambled line?',
    'x_no': "No. Every piece is a valid token. Order is the parser's job. The lexer never checks grammar.",
    'x_card': 'Exam card. Characters in, tokens out, no grammar checks.',
    'p_pattern': 'Four words get mixed up. The pattern is the rule: a letter, then letters or digits.',
    'p_token': 'The token is the class name the parser gets: i d.',
    'p_lexeme': 'The lexeme is the actual text: new val.',
    'p_attr': 'The attribute is extra data, like a pointer to the symbol table.',
    'p_ticket': 'Like a railway ticket: the rule, the word ticket, the card in your hand, and your seat.',
    'p_pred': 'Pause and predict. For the lexeme twelve, what is the attribute?',
    'p_val': 'Its value, twelve. An operator like assign needs no attribute.',
    'p_pairs': 'So the lexer outputs pairs. Token and attribute together pin down the lexeme.',
    'p_card': 'Exam card. Rule, class, text, extra data.',
    'a_sigma': 'An alphabet, sigma, is a finite, non-empty set of symbols. Here, zero and one.',
    'a_string': 'A string is a finite row of those symbols. This one has length four.',
    'a_eps': "An empty row is still a string: epsilon, length zero. It's not a symbol, so it's never in sigma.",
    'a_concat': 'Gluing strings is concatenation. x y and y x differ, so order matters. Gluing epsilon changes nothing.',
    'a_star': 'Sigma star is every string over sigma, on forever. Sigma two is the strings of length two.',
    'a_pred': 'Pause and predict. Is any string in sigma star infinitely long?',
    'a_finite': 'No. The set is infinite, but every string is finite.',
    'a_lang': "A language is any set of strings, like a club's membership list.",
    'a_pred2': 'Pause and predict. How many strings are in the empty set, and in the set holding epsilon?',
    'a_empty': 'Zero, and one. A club with no members is different from a club whose one member is the empty string.',
    'a_card': 'Exam card. Sigma, string, epsilon, language, and empty set versus the epsilon set.',
    'o_rule': 'A regular expression is a membership rule. Three operators are enough.',
    'o_union': 'The bar means or.',
    'o_concat': 'Side by side means then.',
    'o_star': 'Star means zero or more, so it always contains epsilon.',
    'o_sets': "They work on whole languages too. Take the lecture's L one and L two.",
    'o_pred': 'Pause and predict. How many strings are in L one L two?',
    'o_eight': 'Eight: four times two. The union just pools them: six.',
    'o_plus': 'L star is zero or more strings from L. L plus is one or more.',
    'o_pred2': 'Pause and predict. Which one contains epsilon?',
    'o_eps': 'Only L star. The lecture calls this the most common slip in the course.',
    'o_card': 'Exam card. Or, then, zero or more, one or more.',
    'q_rank': 'Without brackets, star binds tightest, then concatenation, then union. Like powers before times before plus.',
    'q_steps': 'So the star grabs only b, a joins b star, and the bar splits last.',
    'q_pred': 'Pause and predict. Does a b star match a b a b?',
    'q_no': "No. a b star is one a, then b's. Repeating the pair needs brackets.",
    'q_bar': 'Likewise, a bar b star is not a or b, in brackets, star.',
    'q_ends': 'Starts with a, and ends with a. Neither contains epsilon.',
    'q_card': 'Exam card. Star, then concatenation, then union. When in doubt, add brackets.',
    's_list': 'Real tools add shorthand. Plus is one or more, question mark is optional, brackets pick one character, and a dash gives a range.',
    's_list2': 'A caret means any except these, a dot is any one character, braces give a count.',
    's_power': 'Shorthand saves typing but adds zero power.',
    's_plus': "Watch the plus. Between two things, it's union. Raised after one thing, it's one or more.",
    's_defs': 'Long patterns get names, like saving phone contacts. This is a regular definition.',
    's_rule': 'Each name may use only names defined above it.',
    's_pred': 'Pause and predict. Is this paren definition valid?',
    's_rec': 'No. It uses itself. Recursion leaves the regular languages and needs a grammar.',
    's_card': 'Exam card. Shorthand expands; definitions look only backwards.',
    't_classes': 'Every lexer knows the same families: keywords, identifiers, literals, operators, delimiters. Whitespace is thrown away.',
    't_line': "Let's tag each lexeme of this line.",
    't_pred': 'Pause and predict. if also fits the identifier pattern. Keyword or identifier?',
    't_kw': 'Keyword. Keywords are reserved and listed first, so the earlier rule wins.',
    't_iffy': 'But i f f y is one identifier: four characters beat two. The longest match wins.',
    't_relop': 'Less-than then equals is one token, relop, with attribute L E.',
    't_card': 'Exam card. Rule priority, longest match, relop.',
    'w_id': 'Now part b. Name the pieces, assemble, test. An identifier is a letter, then letters or digits.',
    'w_test': 'Colour each character by its piece. Both of these match.',
    'w_pred': 'Pause and predict. Does two x match?',
    'w_2x': 'No. The first character must be a letter. New at val fails at the at sign.',
    'w_num': 'The number: digits, an optional dot with digits, and an optional exponent: E, a sign, digits.',
    'w_parts': 'Colour the parts. One point five E minus three uses all three pieces.',
    'w_pred2': 'Pause and predict. Does twelve point match?',
    'w_reject': 'No. After the dot, digits are required. Point five and one E fail too.',
    'w_card': 'Exam card. Both definitions, tested with a near miss. The mid-sem asked for num in Lex.',
    'r_closed': 'Regular languages are closed under union, concatenation, star, intersection and complement.',
    'r_nosym': 'Intersection and complement have no regex symbol, but the result is still regular.',
    'r_laws': 'Equivalent regexes name the same language. These laws always hold.',
    'r_pred': 'Pause and predict. Is a b equal to b a?',
    'r_not': 'No. Concatenation is not commutative.',
    'r_new': "One more, checked by computer: any string of a's and b's splits into blocks of a's then b's.",
    'r_limit': "Now the limit. Matching n a's with n b's, or balanced brackets, needs counting without a bound.",
    'r_gate': "A finite automaton is like a turnstile: it can't count. These need a grammar and a stack, which is why the parser is separate.",
    'r_card': 'Exam card. Closure, the laws, the law that fails, and the limit.',
    'h_intro': 'Last idea: the Chomsky hierarchy. Four nested rings, each needing a stronger machine.',
    'h_3': 'Type three, regular: a finite automaton. The lexer works here.',
    'h_2': 'Type two, context free: a pushdown automaton, with a stack. The parser works here.',
    'h_pred': 'Pause and predict. Which machines handle type one and type zero?',
    'h_01': 'Type one, a linear bounded automaton. Type zero, a Turing machine.',
    'h_card': 'Exam card. Type, language class, machine, phase.',
    's_a': 'Now the hook, as the exam expects. Part a: lexeme, token, attribute. Spaces make no token.',
    's_b': 'Part b: smallest names first, then id, then the number pieces.',
    's_c': 'Part c: one phase and one reason per line.',
    'z_1': "What to write: phases, error to phase, and the lexer's job.",
    'z_2': 'Epsilon and the empty set, star versus plus, precedence, id and num, properties, and the four types. Now try the walkthrough.',
}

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
for name, wording in json.load(sys.stdin).items():
    samples, rate = kokoro.create(
        wording, voice="af_heart", speed=0.93, sentence_pause=0.30, clause_pause=0.12,
    )
    soundfile.write(out / name, samples, rate)
"""
VOICE_SETTINGS = "af_heart|0.93|0.30|0.12|kokoro-v1.0.int8"


def voice_files(project_root):
    """Synthesize missing narration into a cache keyed by wording and voice settings."""
    model = Path(os.environ.get("CD_TTS_DIR", Path.home() / ".local/share/compiler-study-tts"))
    cache = Path(os.environ.get("CD_B01_VOICE_CACHE", project_root / "render-output/b01/voice"))
    cache.mkdir(parents=True, exist_ok=True)
    names = {key: hashlib.sha1(f"{VOICE_SETTINGS}|{text}".encode()).hexdigest()[:16] + ".wav"
             for key, text in SPEECH.items()}
    missing = {names[key]: SPEECH[key] for key in SPEECH if not (cache / names[key]).exists()}
    if missing:
        run([str(model / "venv/bin/python"), "-c", SYNTHESIZE, str(model), str(cache)],
            input=json.dumps(missing), text=True, check=True)
    return {key: cache / name for key, name in names.items()}


def P(x, y):
    return np.array([x, y, 0.0])


def txt(value, size=28, color=INK, *, mono=False, bold=False, limit=11.9):
    item = Text(value, font="Menlo" if mono else "Avenir Next", font_size=size,
                fill_color=color, weight="BOLD" if bold else "NORMAL")
    if item.get_width() > limit:
        item.set_width(limit)
    return item


def L(value, x, y, size=28, color=INK, **kw):
    item = txt(value, size, color, **kw)
    return item.move_to(P(x + item.get_width() / 2, y))


def C(value, x, y, size=28, color=INK, **kw):
    return txt(value, size, color, **kw).move_to(P(x, y))


def panel(w, h, x, y, fill=PANEL, border=LINE, width=1.6, opacity=1.0):
    return RoundedRectangle(width=w, height=h, corner_radius=0.10, stroke_color=border,
                            stroke_width=width, fill_color=fill, fill_opacity=opacity).move_to(P(x, y))


def outline(mob, color=GOLD, buff=0.08):
    frame = RoundedRectangle(width=mob.get_width() + 2 * buff, height=mob.get_height() + 2 * buff,
                             corner_radius=0.10, stroke_color=color, stroke_width=3.5, fill_opacity=0)
    frame.move_to(mob.get_center())
    frame.overlay = True
    return frame


def chip(value, x, y, color=INK, *, w=None, h=0.60, size=26, mono=True, bold=True):
    label = txt(value, size, color, mono=mono, bold=bold)
    width = w if w else label.get_width() + 0.36
    if label.get_width() > width - 0.16:
        label.set_width(width - 0.16)
    border = LINE if color in (INK, MUTED) else color
    return VGroup(panel(width, h, x, y, FILLS.get(color, PANEL), border), label.move_to(P(x, y)))


def card(title, body, x, y, w, h=1.0, *, tone=TEAL, size=26, mono=True, title_size=18, body_color=INK):
    """Box with a small caps title and one or more body lines; x is the left edge."""
    lines = body if isinstance(body, (list, tuple)) else [body]
    parts = [panel(w, h, x + w / 2, y, FILLS.get(tone, PANEL) if tone in (GOLD, RED) else PANEL,
                   tone if tone in (GOLD, RED, LILAC) else LINE)]
    top = y + h / 2 - 0.22
    parts.append(L(title, x + 0.18, top, title_size, tone, bold=True, limit=w - 0.36))
    step = (h - 0.42) / max(len(lines), 1)
    for i, line in enumerate(lines):
        parts.append(L(line, x + 0.18, top - 0.30 - step * i - (step - 0.30) / 2 + 0.02, size,
                       body_color, mono=mono, limit=w - 0.36))
    return VGroup(*parts)


def tape(value, x0, y, cell=0.55, size=28, colors=None):
    cells = []
    for i, ch in enumerate(value):
        color = (colors[i] if colors else INK)
        fill = FILLS.get(color, PANEL)
        border = LINE if color in (INK, MUTED) else color
        shown = "·" if ch == " " else ch
        ink = MUTED if ch == " " else color
        cells.append(VGroup(panel(cell - 0.05, cell + 0.08, x0 + cell * (i + 0.5), y, fill, border),
                            C(shown, x0 + cell * (i + 0.5), y, size, ink, mono=True, bold=True)))
    return VGroup(*cells)


PHASES = ("1  Lexical analyzer", "2  Syntax analyzer", "3  Semantic analyzer",
          "4  Intermediate code gen", "5  Code optimizer", "6  Code generator")
PHASE_Y = (1.52, 0.94, 0.36, -0.70, -1.28, -1.86)


def phase_box(i, state):
    fill, border, ink = {"wait": (PANEL, LINE, MUTED), "now": (GREEN_BOX, TEAL, TEAL),
                         "done": (PANEL, LINE, INK)}[state]
    return VGroup(panel(3.55, 0.48, -4.22, PHASE_Y[i], fill, border),
                  L(PHASES[i], -5.85, PHASE_Y[i], 22, ink, bold=state == "now"))


class B01Film(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.content = []
        self.heading = None
        self.chapters = []
        self.where = "start"
        self.add(
            L("COMPILER DESIGN   /   BLOCK 01  ·  COMPILER AND REGEX FOUNDATIONS", -6.25, 3.54, 21, TEAL,
              bold=True, limit=8.6),
            Line(P(-6.25, 2.50), P(6.25, 2.50), stroke_color=LINE, stroke_width=2),
            panel(12.55, 4.74, 0, 0.02, SURFACE),
            panel(12.55, 1.16, 0, -3.02),
        )
        root = Path(__file__).resolve().parents[2]
        self.voices = voice_files(root)
        if os.environ.get("CD_B01_SYNTH_ONLY"):
            total = 0.0
            for key, path in self.voices.items():
                with wave.open(str(path)) as clip:
                    total += clip.getnframes() / clip.getframerate()
            print(f"SPEECH TOTAL {total:.1f}s over {len(self.voices)} cues", flush=True)
            return
        sections = (self.hook, self.known, self.phases, self.errors, self.lexer, self.four_words,
                    self.strings, self.operators, self.precedence, self.shorthand, self.classes,
                    self.patterns, self.properties, self.hierarchy, self.solved, self.recap)
        for index, section in enumerate(sections):
            self.chapter(index)
            section()
        self.wait(1.5)
        if timeline := os.environ.get("CD_B01_TIMELINE"):
            self.write_timeline(Path(timeline))

    # ---------------------------------------------------------------- machinery
    def write_timeline(self, path):
        duration = round(self.get_time(), 3)
        path.write_text(json.dumps({"chapters": self.chapters, "duration": duration}, indent=2) + "\n",
                        encoding="utf-8")
        ends = [c["time"] for c in self.chapters[1:]] + [duration]
        with path.with_name("chapters.ffmeta").open("w", encoding="utf-8") as meta:
            print(";FFMETADATA1\ntitle=Compiler and regex foundations", file=meta)
            for chap, end in zip(self.chapters, ends):
                print(f'\n[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(chap["time"] * 1000)}'
                      f'\nEND={round(end * 1000)}\ntitle={chap["title"]}', file=meta)

    def chapter(self, index):
        title, step = CHAPTERS[index]
        start = round(self.get_time(), 3)
        self.chapters.append({"title": title, "time": start, "step": step})
        self.where = title
        print(f"{start:.2f} | {title}", flush=True)
        marks = VGroup(*[
            Line(P(2.70 + 0.22 * i, 3.54), P(2.86 + 0.22 * i, 3.54),
                 stroke_color=TEAL if i <= index else LINE, stroke_width=4)
            for i in range(len(CHAPTERS))
        ])
        heading = VGroup(L(title, -6.25, 2.98, 42, bold=True, limit=12.4), marks)
        animations = [FadeIn(heading), *(FadeOut(item) for item in self.content)]
        if self.heading is not None:
            animations.append(FadeOut(self.heading))
        self.play(*animations, run_time=0.45)
        self.heading = heading
        self.content = []

    def audit(self):
        items = [m for m in self.content if not getattr(m, "overlay", False)]
        for m in items:
            if (m.get_left()[0] < BOARD_X[0] or m.get_right()[0] > BOARD_X[1]
                    or m.get_bottom()[1] < BOARD_Y[0] or m.get_top()[1] > BOARD_Y[1]):
                print(f"LAYOUT WARNING off-board in '{self.where}': {self.describe(m)}", flush=True)
        for i, a in enumerate(items):
            for b in items[i + 1:]:
                dx = min(a.get_right()[0], b.get_right()[0]) - max(a.get_left()[0], b.get_left()[0])
                dy = min(a.get_top()[1], b.get_top()[1]) - max(a.get_bottom()[1], b.get_bottom()[1])
                if dx > 0.03 and dy > 0.03:
                    print(f"LAYOUT WARNING overlap in '{self.where}': {self.describe(a)} / {self.describe(b)}",
                          flush=True)

    @staticmethod
    def describe(m):
        texts = [s.text for s in m.family_members_with_points() if hasattr(s, "text")] if False else []
        c = m.get_center()
        return f"{type(m).__name__}@({c[0]:.2f},{c[1]:.2f}) w{m.get_width():.2f} h{m.get_height():.2f}"

    def show(self, *items, run_time=0.40):
        self.play(*(FadeIn(item) for item in items), run_time=run_time)
        self.content.extend(items)
        self.audit()

    def drop(self, *items, run_time=0.30):
        self.play(*(FadeOut(item) for item in items), run_time=run_time)
        for item in items:
            if item in self.content:
                self.content.remove(item)

    def swap(self, old, new, run_time=0.40):
        self.play(FadeOut(old), FadeIn(new), run_time=run_time)
        if old in self.content:
            self.content.remove(old)
        self.content.append(new)
        self.audit()

    def carry(self, source, target, run_time=0.60):
        self.play(TransformFromCopy(source, target, path_arc=-0.12), run_time=run_time)
        self.content.append(target)
        self.audit()

    def clear_board(self):
        if self.content:
            self.drop(*list(self.content))

    def pulse(self, item, color=GOLD):
        self.play(Indicate(item, color=color, scale_factor=1.05), run_time=0.6)

    def caption(self, words, color=INK):
        sub = txt(fill(words, width=82), 27, color)
        if sub.get_height() > 0.95:
            sub.set_height(0.95)
        if sub.get_width() > 11.95:
            sub.set_width(11.95)
        return sub.move_to(P(-6.0 + sub.get_width() / 2, -3.02))

    def cue(self, key, words, motion=None, *, at=0.22, hold=0.5, color=INK, keep=False):
        path = self.voices[key]
        with wave.open(str(path)) as clip:
            duration = clip.getnframes() / clip.getframerate()
        sub = self.caption(words, color)
        start = self.get_time()
        self.add(sub)
        self.add_sound(str(path), time_offset=0.12)
        if motion:
            self.wait(0.12 + duration * at)
            motion()
        self.wait(max(0.12, start + duration + 0.12 + hold - self.get_time()))
        if keep:
            return sub
        self.remove(sub)
        return None

    def predict(self, key, words, pause=4.5):
        """Ask with the answer hidden, then hold with a shrinking timer bar."""
        sub = self.cue(key, "PAUSE AND PREDICT  ·  " + words, color=GOLD, hold=0.2, keep=True)
        bar = Line(P(-6.0, -2.53), P(6.0, -2.53), stroke_color=GOLD, stroke_width=5)
        self.add(bar)
        self.play(bar.animate.stretch(0.002, 0, about_edge=np.array([-1.0, 0, 0])),
                  run_time=pause, rate_func=linear)
        self.remove(bar, sub)

    def exam_card(self, key, lines, words):
        self.clear_board()
        rows = [txt(line, 30, INK, limit=10.6) for line in lines]
        height = 1.05 + 0.62 * len(rows)
        frame = panel(11.4, height, 0, 0.05, GOLD_BOX, GOLD, width=2.4)
        top = 0.05 + height / 2
        group = [frame, L("EXAM CARD", -5.35, top - 0.35, 22, GOLD, bold=True)]
        for i, row in enumerate(rows):
            row.move_to(P(-5.35 + row.get_width() / 2, top - 0.95 - 0.62 * i))
            group.append(row)
        self.cue(key, words, lambda: self.show(VGroup(*group)), at=0.0, hold=2.2)

    # ---------------------------------------------------------------- 0 hook
    def hook(self):
        tag = L("EXAM-SHAPED QUESTION  ·  10 practice marks", -5.95, 1.98, 22, GOLD, bold=True)
        a = card("(a)  3 marks", "List the tokens of    newval = oldval + 12", -5.95, 1.10, 11.9, 1.0,
                 size=28, mono=False)
        b = card("(b)  4 marks", "Write regular definitions for an identifier and an unsigned number",
                 -5.95, -0.05, 11.9, 1.0, size=28, mono=False)
        c = card("(c)  3 marks",
                 "Name the phase that catches:   new@val = 1   ·   a missing ;   ·   int + array",
                 -5.95, -1.20, 11.9, 1.0, size=28, mono=False)
        self.cue("hook_a", "By the end you can answer this from a blank page.  (a) List the tokens.",
                 lambda: self.show(tag, a), at=0.0)
        self.cue("hook_b", "(b) Regular definitions for an identifier and an unsigned number.",
                 lambda: self.show(b), at=0.0)
        self.cue("hook_c", "(c) Which phase catches each error?", lambda: self.show(c), at=0.0)
        anchor = C("newval = oldval + 12", 0, -2.0, 30, TEAL, mono=True, bold=True)
        self.cue("hook_calm", "New words? Fine. We build each one from zero, with this one line.",
                 lambda: self.show(anchor), at=0.3, hold=1.0)

    # ---------------------------------------------------------------- 1 what you know
    def known(self):
        line = "newval = oldval + 12"
        cells = tape(line, -5.5, 1.35)
        count = L("20 characters, counting the spaces", -5.5, 0.55, 24, MUTED)
        self.cue("k_chars", "Code is typed one character at a time: 20 characters here.",
                 lambda: self.show(cells, count), at=0.15)
        run_on = L("thequickbrownfox", -5.5, -0.45, 32, MUTED, mono=True)
        arrow = C("→", 0.35, -0.45, 34, MUTED)
        words = L("the quick brown fox", 1.0, -0.45, 32, TEAL, mono=True, bold=True)
        self.cue("k_words", "You read words, not letters. Spaces make the row easy to read.",
                 lambda: (self.show(run_on), self.show(arrow, words)), at=0.25)
        plan = C("characters in   →   words out   →   rules for what a word may look like", 0, -1.55, 25, GOLD)
        self.cue("k_plan", "Characters in, words out, rules for the words: that is this block.",
                 lambda: self.show(plan), at=0.35, hold=1.0)

    # ---------------------------------------------------------------- 2 phases
    def phases(self):
        define = card("COMPILER", ["source program  →  equivalent target program", "+ error messages"],
                      -5.95, 1.15, 11.9, 1.45, size=28, mono=False)
        office = L("Like a translation office: six desks in a row, each does one job and passes the page on.",
                   -5.95, -0.35, 24, MUTED, limit=11.9)
        self.cue("c_def", "A compiler translates a program into an equivalent program, and reports errors.",
                 lambda: self.show(define), at=0.0)
        self.cue("c_office", "Analogy: six desks in a row. Each desk is one phase.",
                 lambda: self.show(office), at=0.05)
        self.clear_board()
        boxes = [phase_box(i, "wait") for i in range(6)]
        front = L("FRONT END  ·  analysis", -5.95, 2.04, 19, TEAL, bold=True)
        back = L("BACK END  ·  synthesis", -5.95, -0.18, 19, GOLD, bold=True)
        self.show(*boxes)
        state = {"right": []}

        def activate(i, inline, outs, note=None):
            def go():
                anims = [FadeOut(boxes[i])]
                new = phase_box(i, "now")
                anims.append(FadeIn(new))
                if i > 0:
                    anims += [FadeOut(boxes[i - 1])]
                    done = phase_box(i - 1, "done")
                    anims.append(FadeIn(done))
                    self.content.remove(boxes[i - 1])
                    boxes[i - 1] = done
                    self.content.append(done)
                anims += [FadeOut(m) for m in state["right"]]
                self.play(*anims, run_time=0.40)
                self.content.remove(boxes[i])
                boxes[i] = new
                self.content.append(new)
                for m in state["right"]:
                    self.content.remove(m)
                inl = L(inline, -1.95, 1.98, 21, MUTED, limit=7.9)
                self.show(inl)
                self.show(*outs)
                extra = [L(note, -1.95, -1.88, 23, GOLD, limit=7.9)] if note else []
                if extra:
                    self.show(*extra)
                state["right"] = [inl, *outs, *extra]
            return go

        tokens = ["id(newval)", "assign", "id(oldval)", "add", "num(12)"]
        widths = [1.62, 1.18, 1.62, 0.82, 1.32]
        xs, x = [], -1.85
        for w in widths:
            xs.append(x + w / 2)
            x += w + 0.14
        tok = [chip(t, xs[i], 0.35, TEAL if t.startswith("id") or t.startswith("num") else INK,
                    w=widths[i], size=20) for i, t in enumerate(tokens)]
        self.cue("c_lex", "Phase 1 · characters → tokens.",
                 activate(0, "IN   characters:  newval = oldval + 12", tok), at=0.0)
        hidden = C("?", 2.0, -0.75, 44, GOLD, bold=True)
        self.show(hidden)
        self.predict("c_pred", "Which phase first knows that + joins oldval and 12?")
        self.drop(hidden)
        # parse tree
        nodes = {
            "assignment": chip("assignment", 2.0, 1.25, TEAL, size=20),
            "newval": chip("newval", 0.0, 0.25, size=20),
            "=": chip("=", 2.0, 0.25, size=20),
            "expr": chip("expr", 3.9, 0.25, TEAL, size=20),
            "oldval": chip("oldval", 2.85, -0.85, size=20),
            "+": chip("+", 3.9, -0.85, size=20),
            "12": chip("12", 4.95, -0.85, size=20),
        }
        edges = []
        for parent, kids in (("assignment", ("newval", "=", "expr")), ("expr", ("oldval", "+", "12"))):
            for kid in kids:
                e = Line(nodes[parent].get_bottom(), nodes[kid].get_top(), stroke_color=LINE, stroke_width=2.5)
                e.overlay = True
                edges.append(e)
        self.cue("c_syn", "Phase 2 · tokens → parse tree. Syntax is the first to see the structure.",
                 activate(1, "IN   tokens:  id assign id add num", [*edges, *nodes.values()],
                          "+ joins oldval and 12"), at=0.05)
        sem = [C("type(newval)  =  type(oldval + 12) ?", 2.05, 0.75, 26, INK, mono=True, limit=7.8),
               C("int  =  int + int     ✓  types agree", 2.05, -0.15, 26, TEAL, mono=True, limit=7.8)]
        self.cue("c_sem", "Phase 3 · type checking: do the types agree?",
                 activate(2, "IN   parse tree", sem, "grammatical but meaningless code is caught here"), at=0.05)
        self.show(front)
        self.cue("c_front", "Phases 1-3 understand the source: front end (analysis).",
                 lambda: self.pulse(front, TEAL), at=0.1)
        icg = [C("temp1 = oldval + 12", 2.05, 0.65, 30, INK, mono=True),
               C("newval = temp1", 2.05, -0.10, 30, INK, mono=True)]
        self.cue("c_icg", "Phase 4 · three-address code: at most one operator per right side.",
                 activate(3, "IN   checked tree", icg, "nothing nested any more"), at=0.05)
        opt = [C("before:  temp1 = oldval + 12 ;  newval = temp1", 2.05, 0.75, 21, MUTED, mono=True, limit=7.8),
               C("newval = oldval + 12", 2.05, -0.05, 30, TEAL, mono=True)]
        self.cue("c_opt", "Phase 5 · same result, fewer instructions: 2 → 1.",
                 activate(4, "IN   three-address code", opt, "temp1 was only a pass-through"), at=0.05)
        gen = [C("MOVE  oldval, R1", 2.05, 0.95, 28, INK, mono=True),
               C("ADD   #12, R1", 2.05, 0.30, 28, INK, mono=True),
               C("MOVE  R1, newval", 2.05, -0.35, 28, INK, mono=True)]
        self.cue("c_gen", "Phase 6 · intermediate code → machine instructions.",
                 activate(5, "IN   optimised code", gen, "target program (Lecture 01 recap)"), at=0.05)
        self.show(back)
        self.cue("c_back", "Phases 4-6 build the target: back end (synthesis).",
                 lambda: self.pulse(back, GOLD), at=0.1)
        self.drop(*state["right"])
        helpers = [card("SYMBOL TABLE  ·  notice board", ["names, types, scopes", "every phase reads/writes it"],
                        -1.95, 1.05, 7.9, 1.30, size=24, mono=False),
                   card("ERROR HANDLER  ·  inspector", ["every phase reports to it", "recover and keep going"],
                        -1.95, -0.55, 7.9, 1.30, tone=GOLD, size=24, mono=False)]
        self.cue("c_help", "Two helpers serve all six phases: symbol table and error handler.",
                 lambda: self.show(*helpers), at=0.05)
        self.exam_card("c_card", [
            "Lexical → Syntax → Semantic  |  ICG → Optimizer → Code generator",
            "Front end = analysis (1-3)   ·   Back end = synthesis (4-6)",
            "Symbol table + error handler connect to all six phases",
            "Yaad rakho: teen samajhne wale, teen banane wale",
        ], "Exam card: six phases in order, two halves, two helpers.")

    # ---------------------------------------------------------------- 3 errors
    def errors(self):
        rows = [("new@val = oldval + 12;", 1.45), ("x = 1   y = 2;", 0.30), ("int n; int a[5];  n = n + a;", -0.85)]
        codes = []
        for code, y in rows:
            g = VGroup(panel(6.9, 0.80, -2.50, y), L(code, -5.75, y, 26, INK, mono=True, limit=6.4))
            codes.append(g)
        head = L("Which desk catches it?", 1.25, 2.05, 21, MUTED, bold=True)
        self.cue("e_intro", "Each phase catches only the mistakes it looks at.",
                 lambda: self.show(head, *codes), at=0.0)

        def verdict(name, reason, y, color):
            return VGroup(panel(4.95, 0.80, 3.52, y, FILLS[color], color),
                          L(name, 1.22, y + 0.17, 22, color, bold=True),
                          L(reason, 1.22, y - 0.18, 18, INK, limit=4.6))

        at_sign = outline(codes[0][1][3], RED, 0.05)
        v1 = verdict("LEXICAL", "@ fits no token pattern", 1.45, RED)
        self.cue("e_lex", "@ fits no token pattern → lexical error.",
                 lambda: (self.show(at_sign), self.show(v1)), at=0.15)
        v2 = verdict("SYNTAX", "tokens fine, order breaks the grammar", 0.30, GOLD)
        gap = C("^ ; missing", -3.6, -0.22, 18, GOLD, mono=True)
        gap.overlay = True
        self.cue("e_syn", "Tokens are fine, but the missing ; breaks the grammar → syntax error.",
                 lambda: (self.show(gap), self.show(v2)), at=0.2)
        ask = VGroup(panel(4.95, 0.80, 3.52, -0.85, PANEL, GOLD), C("lexical?  syntax?  semantic?", 3.52, -0.85, 22, GOLD))
        self.show(ask)
        self.predict("e_pred", "Good tokens, good grammar, int + array. Which phase?")
        v3 = verdict("SEMANTIC", "parses fine, but int + array is a type error", -0.85, TEAL)
        rule = C("Type errors are semantic, not syntax.  Lecture 01: int x;  x = \"hi\";  → semantic",
                 0, -1.85, 22, MUTED, limit=11.8)
        self.cue("e_sem", "Semantic: it parses, but the meaning (types) is wrong.",
                 lambda: (self.swap(ask, v3), self.show(rule)), at=0.05)
        self.exam_card("e_card", [
            "Bad character (no token pattern)  →  LEXICAL",
            "Bad order, missing ; or )  →  SYNTAX",
            "Bad meaning (type mismatch, undeclared)  →  SEMANTIC",
        ], "Exam card: character → lexical · order → syntax · meaning → semantic.")

    # ---------------------------------------------------------------- 4 lexer
    def lexer(self):
        line = "newval = oldval + 12"
        x0, cell = -5.5, 0.55
        cells = tape(line, x0, 1.62, cell)
        self.cue("x_read", "The lexer reads characters left to right.", lambda: self.show(cells), at=0.0)
        groups = [(0, 6, "id", TEAL), (7, 8, "assign", INK), (9, 15, "id", TEAL), (16, 17, "add", INK),
                  (18, 20, "num", TEAL)]
        chips = []
        for a, b, name, color in groups:
            cx = x0 + cell * (a + b) / 2
            chips.append(chip(name, cx, 0.72, color, size=22, h=0.55))
        scan = outline(VGroup(*cells[0:6]), GOLD, 0.04)

        def first():
            self.show(scan)
            self.carry(VGroup(*cells[0:6]).copy(), chips[0])

        self.cue("x_group", "n e w v a l belong together → one token: id.", first, at=0.25)

        def rest():
            for (a, b, _, _), c in zip(groups[1:], chips[1:]):
                target = outline(VGroup(*cells[a:b]), GOLD, 0.04)
                self.play(Transform(scan, target), run_time=0.35)
                self.carry(VGroup(*cells[a:b]).copy(), c, run_time=0.45)

        self.cue("x_rest", "Then assign, id, add, num.", rest, at=0.0, hold=0.4)
        self.drop(scan)
        spaces = [cells[i] for i in (6, 8, 15, 17)]
        gone = L("4 spaces: recognised, then thrown away  ·  comments too", -5.5, -0.05, 23, MUTED)
        self.cue("x_space", "Spaces and comments are recognised, then thrown away.",
                 lambda: (self.play(*(c.animate.set_opacity(0.25) for c in spaces), run_time=0.4),
                          self.show(gone)), at=0.1)
        table = VGroup(panel(3.9, 1.45, 4.05, -1.05),
                       L("SYMBOL TABLE", 2.30, -0.52, 18, TEAL, bold=True),
                       L("1   newval", 2.30, -0.98, 24, INK, mono=True),
                       L("2   oldval", 2.30, -1.45, 24, INK, mono=True))
        self.cue("x_table", "New names go into the symbol table: newval → 1, oldval → 2.",
                 lambda: self.show(table), at=0.15)
        self.clear_board()
        scrambled = C("=   newval   12   +   oldval", 0, 1.55, 34, INK, mono=True, bold=True)
        names = ["assign", "id", "num", "add", "id"]
        sxs = [-4.0, -2.0, 0.0, 2.0, 4.0]
        schips = [chip(n, sxs[i], 0.60, TEAL if n in ("id", "num") else INK, w=1.5, size=22) for i, n in enumerate(names)]
        self.show(scrambled)
        self.predict("x_pred", "Does the lexer report an error for this scrambled line?")
        verdict1 = L("Lexer: no error — five valid tokens", -5.5, -0.40, 28, TEAL, bold=True)
        verdict2 = L("Parser: the order is wrong → syntax error", -5.5, -1.10, 28, GOLD, bold=True)
        why = L("The lexer never checks grammar. It stops the parser from ever seeing a single character.",
                -5.5, -1.80, 22, MUTED, limit=11.4)
        self.cue("x_no", "No: every piece is a valid token. Order is the parser's job.",
                 lambda: (self.show(*schips), self.show(verdict1), self.show(verdict2, why)), at=0.1)
        self.exam_card("x_card", [
            "Lexer: characters  →  tokens (smallest meaningful units)",
            "Drops whitespace and comments; enters names in the symbol table",
            "Does NOT check grammar: that is the parser",
            "Regex = specification · DFA = implementation (Lecture 02 p. 2)",
        ], "Exam card: characters in, tokens out; no grammar checks.")

    # ---------------------------------------------------------------- 5 four words
    def four_words(self):
        xs = (-5.95, -2.95, 0.05, 3.05)
        specs = [("PATTERN · the rule", "letter(letter|digit)*", "p_pattern",
                  "Pattern = the rule a lexeme must follow."),
                 ("TOKEN · the class", "id", "p_token", "Token = the class name the parser receives."),
                 ("LEXEME · the text", "newval", "p_lexeme", "Lexeme = the actual matched text."),
                 ("ATTRIBUTE · extra data", "→ entry 1", "p_attr", "Attribute = extra data, e.g. symbol-table pointer.")]
        for (title, body, key, words), x in zip(specs, xs):
            c = card(title, body, x, 1.30, 2.90, 1.15, tone=TEAL if key != "p_lexeme" else GOLD, size=24,
                     title_size=17)
            self.cue(key, words, lambda c=c: self.show(c), at=0.0, hold=0.4)
        ticket = [L("Railway ticket:  rule = 'a printed card with a PNR'  ·  token = TICKET", -5.95, 0.22, 23, MUTED),
                  L("lexeme = the card in your hand  ·  attribute = your PNR and seat   (Notebook §1.6)",
                    -5.95, -0.25, 23, MUTED)]
        self.cue("p_ticket", "Analogy: a railway ticket has a rule, a class, the card itself, and your seat.",
                 lambda: self.show(*ticket), at=0.05)
        q = L("Lexeme 12  →  token num.   Attribute = ?", -5.95, -0.95, 27, GOLD, bold=True)
        opts = [chip(t, x, -1.70, INK, w=3.6, size=21, mono=False) for t, x in
                (("pointer to symbol table", -4.0), ("the value 12", 0.0), ("nothing", 4.0))]
        self.show(q, *opts)
        self.predict("p_pred", "For the lexeme 12, what is the attribute?")
        right = outline(opts[1], TEAL, 0.06)
        self.cue("p_val", "Its value, 12. Numbers carry a value; assign needs no attribute.",
                 lambda: self.show(right), at=0.05)
        self.drop(q, *opts, right)
        pairs = C("⟨id, 1⟩  ⟨assign, –⟩  ⟨id, 2⟩  ⟨add, –⟩  ⟨num, 12⟩", 0, -1.0, 28, TEAL, mono=True, bold=True)
        note = C("token name + attribute together identify the lexeme — neither alone is enough", 0, -1.70, 22, MUTED)
        self.cue("p_pairs", "The lexer outputs ⟨token, attribute⟩ pairs.", lambda: self.show(pairs, note), at=0.05)
        self.exam_card("p_card", [
            "Pattern = the rule (regex), e.g. letter(letter|digit)*",
            "Token = the class name, e.g. id",
            "Lexeme = the matched text, e.g. newval",
            "Attribute = extra data: pointer, value, or LE",
        ], "Exam card: rule, class, text, extra data.")

    # ---------------------------------------------------------------- 6 strings
    def strings(self):
        sigma = L("Σ = { 0, 1 }", -5.9, 1.80, 40, GOLD, mono=True, bold=True)
        sdef = L("ALPHABET: a finite, non-empty set of symbols", -1.6, 1.80, 23, MUTED)
        self.cue("a_sigma", "Alphabet Σ: a finite, non-empty set of symbols.", lambda: self.show(sigma, sdef), at=0.1)
        s1 = tape("0110", -5.8, 0.65, 0.6, 30)
        l1 = L("|0110| = 4", -5.8, -0.15, 26, INK, mono=True)
        self.cue("a_string", "A string is a finite row of symbols. |0110| = 4.", lambda: self.show(s1, l1), at=0.1)
        empty = panel(1.2, 0.68, -0.9, 0.65, PANEL, TEAL)
        el = L("ε   ·   |ε| = 0", -1.5, -0.15, 26, TEAL, mono=True)
        not_in = VGroup(L("ε is a string (the empty row),", 0.75, 0.82, 24, TEAL),
                        L("not a symbol:   ε ∉ Σ", 0.75, 0.42, 24, TEAL, bold=True))
        self.cue("a_eps", "ε is the empty string, length 0. It is not a symbol: ε ∉ Σ.",
                 lambda: self.show(VGroup(empty), el, not_in), at=0.2)
        cat = [L("x = 01     y = 10", -5.9, -0.95, 26, INK, mono=True),
               L("xy = 0110    yx = 1001    xy ≠ yx    εx = x", -1.0, -0.95, 26, GOLD, mono=True, limit=7.0)]
        self.cue("a_concat", "Concatenation glues strings: xy ≠ yx, and εx = x.", lambda: self.show(*cat), at=0.1)
        self.clear_board()
        star = L("Σ* = { ε, 0, 1, 00, 01, 10, 11, 000, … }", -5.9, 1.75, 30, INK, mono=True)
        two = L("Σ² = { 00, 01, 10, 11 }   (strings of length 2)", -5.9, 1.05, 26, MUTED, mono=True)
        self.cue("a_star", "Σ* = every string over Σ. Σ² = the strings of length 2.", lambda: self.show(star, two), at=0.1)
        self.predict("a_pred", "Σ* is infinite. Is any string in it infinitely long?")
        fin = L("No: infinitely many strings, but each one is finite.", -5.9, 0.25, 27, TEAL, bold=True)
        self.cue("a_finite", "No. The set is infinite; every string is finite.", lambda: self.show(fin), at=0.05)
        self.clear_board()
        lang = L("LANGUAGE: any set of strings over Σ   —   a club's membership list", -5.9, 1.85, 24, INK)
        ex = L("L = binary strings ending in 1 = { 1, 01, 11, 001, … }", -5.9, 1.20, 26, TEAL, mono=True)
        self.cue("a_lang", "A language is any set of strings, like a club's member list.",
                 lambda: self.show(lang, ex), at=0.1)
        clubs = [VGroup(panel(5.6, 1.85, -3.05, -0.70), C("∅", -3.05, -0.30, 48, INK, bold=True)),
                 VGroup(panel(5.6, 1.85, 3.05, -0.70), C("{ ε }", 3.05, -0.30, 44, INK, mono=True, bold=True))]
        self.show(*clubs)
        self.predict("a_pred2", "How many strings are in ∅? How many in { ε }?")
        counts = [C("no members  ·  0 strings", -3.05, -1.20, 26, GOLD, bold=True),
                  C("one member, the empty string  ·  1 string", 3.05, -1.20, 22, TEAL, bold=True)]
        for c in counts:
            c.overlay = True
        self.cue("a_empty", "∅ has 0 strings. { ε } has exactly 1. Different languages.",
                 lambda: self.show(*counts), at=0.1)
        self.exam_card("a_card", [
            "Σ: finite, non-empty set of symbols   ·   ε ∉ Σ",
            "String: finite row of symbols   ·   |ε| = 0   ·   εs = sε = s",
            "Language: any set of strings   ·   Σ* infinite, each string finite",
            "∅ = 0 strings      { ε } = 1 string      ε = a string, not a set",
        ], "Exam card: Σ, string, ε, language, ∅ vs { ε }.")

    # ---------------------------------------------------------------- 7 operators
    def operators(self):
        intro = C("REGEX = a membership rule that names a set of strings", 0, 2.05, 22, MUTED, bold=True)
        self.cue("o_rule", "A regex is a membership rule: it names a set of strings.", lambda: self.show(intro), at=0.1)
        ops = [("UNION  ·  or", "a | b", "{ a, b }", -5.95, "o_union", "Union | means or: a|b = {a, b}."),
               ("CONCATENATION  ·  then", "a b", "{ ab }", -1.95, "o_concat", "Side by side means then: ab."),
               ("STAR  ·  zero or more", "a*", "{ ε, a, aa, … }", 2.05, "o_star", "Star: zero or more. a* always contains ε.")]
        for title, rx, lang, x, key, words in ops:
            c = VGroup(panel(3.9, 1.30, x + 1.95, 1.05),
                       L(title, x + 0.18, 1.48, 18, TEAL, bold=True),
                       L(rx, x + 0.18, 1.02, 32, INK, mono=True, bold=True),
                       L(lang, x + 0.18, 0.62, 22, GOLD, mono=True))
            self.cue(key, words, lambda c=c: self.show(c), at=0.0, hold=0.4)
        sets = L("L₁ = { a, b, c, d }      L₂ = { 1, 2 }      (Lecture 02 p. 9)", -5.95, -0.05, 25, INK, mono=True)
        self.cue("o_sets", "The operators work on whole languages too.", lambda: self.show(sets), at=0.2)
        q = L("How many strings in L₁L₂ ?", -5.95, -0.70, 26, GOLD, bold=True)
        self.show(q)
        self.predict("o_pred", "L₁L₂ glues every string of L₁ to every string of L₂. How many?")
        grid = [chip(a + d, -5.45 + 0.92 * i, -0.85 - 0.68 * j, TEAL, w=0.80, size=22)
                for j, d in enumerate("12") for i, a in enumerate("abcd")]
        res = [L("L₁L₂: 4 × 2 = 8 strings", -1.6, -0.95, 25, TEAL, bold=True),
               L("L₁ ∪ L₂ = { a, b, c, d, 1, 2 }: 6", -1.6, -1.60, 25, INK, mono=True)]

        def build():
            self.drop(q)
            self.show(*grid)
            self.show(*res)

        self.cue("o_eight", "Eight: 4 × 2. The union pools them: 6.", build, at=0.0)
        self.drop(*grid, *res, sets)
        lstar = L("L*  = { ?, a, b, aa, ab, ba, bb, … }   zero or more", -5.95, -0.60, 26, INK, mono=True)
        lplus = L("L⁺  = { a, b, aa, ab, ba, bb, … }      one or more", -5.95, -1.25, 26, INK, mono=True)
        given = L("L = { a, b }", -5.95, 0.02, 26, GOLD, mono=True, bold=True)
        self.cue("o_plus", "L* = zero or more pieces; L⁺ = one or more.", lambda: self.show(given, lstar, lplus), at=0.1)
        self.predict("o_pred2", "L = {a, b}. Which contains ε: L* or L⁺?")
        mark = lstar[4]  # glyphs L, *, =, {, ? : the placeholder for ε
        eps = chip("ε", mark.get_center()[0], -0.60, GOLD, w=0.50, h=0.50, size=26)
        eps.overlay = True
        slip = L("L⁺ has ε only if L itself has ε  —  'the most common slip' (Lecture 02 p. 9)", -5.95, -1.95, 23,
                 GOLD, limit=11.8)

        def reveal_eps():
            self.play(mark.animate.set_opacity(0), run_time=0.2)
            self.show(eps)
            self.show(slip)

        self.cue("o_eps", "Only L*: zero pieces gives ε.", reveal_eps, at=0.05)
        self.exam_card("o_card", [
            "r | s  = or (union)      rs = then (concatenation)",
            "r*  = zero or more  →  always contains ε",
            "r⁺ = r r*  = one or more  →  ε only if ε ∈ L(r)",
            "L₁L₂ = every s₁ glued to every s₂   (|L₁L₂| = 4 × 2 = 8)",
        ], "Exam card: or, then, zero or more, one or more.")

    # ---------------------------------------------------------------- 8 precedence
    def precedence(self):
        ranks = [VGroup(panel(3.7, 0.56, -4.10, y, PANEL, LINE), L(t, -5.80, y, 24, c, bold=True))
                 for t, y, c in (("1   *   star  (tightest)", 1.62, TEAL), ("2   side by side", 0.96, INK),
                                 ("3   |   union  (loosest)", 0.30, GOLD))]
        arith = L("like  ^  before  ×  before  +", -5.95, -0.40, 22, MUTED)
        steps = [C("a b* | c", 2.30, 1.62, 34, INK, mono=True, bold=True),
                 C("a (b*) | c", 2.30, 0.96, 30, TEAL, mono=True),
                 C("(a (b*)) | (c)", 2.30, 0.30, 30, TEAL, mono=True),
                 C("= { c, a, ab, abb, abbb, … }", 2.30, -0.40, 26, GOLD, mono=True)]
        self.cue("q_rank", "Precedence: star, then concatenation, then union.",
                 lambda: self.show(*ranks, arith), at=0.15)
        self.cue("q_steps", "Add the brackets back in that order.",
                 lambda: [self.show(s) for s in steps], at=0.12)
        self.clear_board()
        rows = [("ab*", "{ a, ab, abb, … }", 1.55), ("(ab)*", "{ ε, ab, abab, … }", 0.80)]
        cards = []
        for rx, lang, y in rows:
            cards.append(VGroup(chip(rx, -4.8, y, INK, w=2.0, size=28),
                                L(lang, -3.5, y, 26, MUTED, mono=True)))
        test = L("abab ?", 2.6, 1.95, 22, GOLD, bold=True)
        self.show(*cards, test)
        self.predict("q_pred", "Does ab* match abab?")
        ticks = [C("✗  no", 3.2, 1.55, 28, RED, bold=True), C("✓  yes", 3.2, 0.80, 28, TEAL, bold=True)]
        self.cue("q_no", "No: ab* = a then b's. Repeat the pair with (ab)*.", lambda: self.show(*ticks), at=0.05)
        rows2 = [("a|b*", "{ a, ε, b, bb, … }", -0.40, "✗  no", RED), ("(a|b)*", "every string of a's and b's", -1.15,
                                                                         "✓  yes", TEAL)]
        test2 = L("ab ?", 2.6, 0.05, 22, GOLD, bold=True)
        more = []
        for rx, lang, y, mark, color in rows2:
            more.append(VGroup(chip(rx, -4.8, y, INK, w=2.0, size=26), L(lang, -3.5, y, 24, MUTED, mono=True)))
        marks = [C(m, 3.2, y, 28, col, bold=True) for _, _, y, m, col in rows2]
        self.cue("q_bar", "Same rule: a|b* is not (a|b)*. Only the second holds ab.",
                 lambda: (self.show(test2, *more), self.show(*marks)), at=0.1)
        self.clear_board()
        se = [card("STARTS WITH a", ["a(a|b)*", "a, ab, aba …   ✗ ε, b, ba"], -5.95, 0.95, 5.8, 1.55, size=26),
              card("ENDS WITH a", ["(a|b)*a", "a, ba, aba …   ✗ ε, ab, bb"], 0.15, 0.95, 5.8, 1.55, size=26)]
        note = C("(a|b)* contains ε, but strings that must start or end with a never do  (Lecture 02 p. 10)",
                 0, -0.70, 22, GOLD, limit=11.8)
        self.cue("q_ends", "Starts with a: a(a|b)*. Ends with a: (a|b)*a. Neither has ε.",
                 lambda: (self.show(*se), self.show(note)), at=0.1)
        self.exam_card("q_card", [
            "Precedence:   *   >   concatenation   >   |",
            "ab*|c  =  (a(b*)) | c          ab*  ≠  (ab)*",
            "a|b*  ≠  (a|b)*       starts a: a(a|b)*   ends a: (a|b)*a",
            "When in doubt, add the brackets back",
        ], "Exam card: star, then concatenation, then union.")

    # ---------------------------------------------------------------- 9 shorthand
    def shorthand(self):
        table = [("r⁺", "r r*", "one or more"), ("r?", "r | ε", "optional"), ("[abc]", "a | b | c", "one of these"),
                 ("[a-z]", "a | b | … | z", "a range"), ("[^abc]", "any symbol but a, b, c", "negated class"),
                 (".", "any one character", "dot"), ("r{m,n}", "m to n copies of r", "count")]
        rows = []
        for i, (short, full, meaning) in enumerate(table):
            y = 1.85 - 0.48 * i
            rows.append(VGroup(L(short, -5.80, y, 26, GOLD, mono=True, bold=True),
                               L("=  " + full, -3.90, y, 24, INK, mono=True),
                               L(meaning, 1.60, y, 22, MUTED)))
        self.cue("s_list", "Shorthand: r⁺ one or more, r? optional, [ ] one character, a-z a range.",
                 lambda: self.show(*rows[:4]), at=0.2)
        self.cue("s_list2", "[^ ] = any except; . = any one character; {m,n} = a count.",
                 lambda: self.show(*rows[4:]), at=0.1)
        power = L("Shorthand adds zero power: each one expands into ε, symbols, |, concatenation, *",
                  -5.80, -1.65, 23, TEAL, limit=11.6)
        self.cue("s_power", "Shorthand saves typing but adds zero power.", lambda: self.show(power), at=0.1)
        self.clear_board()
        plus = [card("a + b   (between)", "union, older notation:  (a+b)* = (a|b)*", -5.95, 1.35, 5.85, 1.15,
                     tone=GOLD, size=22, mono=False),
                card("a⁺   (raised, or Lex a+)", "one or more:  a⁺ = a a*", 0.10, 1.35, 5.85, 1.15, size=22,
                     mono=False)]
        self.cue("s_plus", "Two meanings of +: between = union; raised = one or more.", lambda: self.show(*plus), at=0.1)
        defs = [L("letter  →  A | B | … | Z | a | b | … | z", -5.90, 0.25, 25, INK, mono=True),
                L("digit   →  0 | 1 | … | 9", -5.90, -0.30, 25, INK, mono=True),
                L("id      →  letter ( letter | digit )*", -5.90, -0.85, 25, TEAL, mono=True, bold=True)]
        self.cue("s_defs", "A regular definition names pieces, like saving phone contacts.",
                 lambda: self.show(*defs), at=0.2)
        rule = L("each name uses only names defined ABOVE it", 1.15, -0.30, 22, GOLD, bold=True, limit=4.9)
        self.cue("s_rule", "Rule: only names defined above. Never itself.", lambda: self.show(rule), at=0.1)
        bad = L("paren  →  '(' paren ')'     valid?", -5.90, -1.60, 25, GOLD, mono=True)
        self.show(bad)
        self.predict("s_pred", "Is  paren → '(' paren ')'  a valid regular definition?")
        no = L("✗ uses itself (recursion) → needs a grammar", 1.25, -1.60, 22, RED, bold=True, limit=4.8)
        self.cue("s_rec", "No: recursion leaves the regular languages.", lambda: self.show(no), at=0.05)
        self.exam_card("s_card", [
            "r⁺ = r r*    r? = r | ε    [a-z] = a | … | z    [^abc] = all but a, b, c",
            "Shorthand adds no power",
            "d₁ → r₁, d₂ → r₂, …  each rᵢ uses only d₁ … dᵢ₋₁",
            "No definition may use itself (recursion ⇒ not regular)",
        ], "Exam card: shorthand expands; definitions use only earlier names.")

    # ---------------------------------------------------------------- 10 token classes
    def classes(self):
        kinds = [("KEYWORDS", "if then else"), ("IDENTIFIERS", "x1  y  newval"), ("LITERALS", "12  3.5  6E4"),
                 ("OPERATORS", "<=  +  ="), ("DELIMITERS", ";  (  )  {")]
        cards = [card(t, b, -5.95 + 2.40 * i, 1.70, 2.30, 0.98, size=21, title_size=16) for i, (t, b) in enumerate(kinds)]
        ws = L("WHITESPACE:  ws → delim⁺   recognised, then thrown away", -5.95, 0.90, 21, MUTED)
        self.cue("t_classes", "Token classes: keywords, identifiers, literals, operators, delimiters.",
                 lambda: self.show(*cards, ws), at=0.1)
        lex = ["if", "x1", "<=", "3.5", "then", "y"]
        xs = [-4.65, -2.85, -1.05, 0.75, 2.55, 4.35]
        lchips = [chip(v, x, 0.20, INK, w=1.45, size=26) for v, x in zip(lex, xs)]
        line_tag = L("(new example, after Lecture 03 p. 30)", 3.2, 0.90, 17, MUTED)
        self.cue("t_line", "Tag each lexeme of  if x1 <= 3.5 then y.", lambda: self.show(*lchips, line_tag), at=0.1)
        toks = ["keyword", "id", "relop, LE", "num, 3.5", "keyword", "id"]
        tchips = [chip(t, x, -0.55, TEAL, w=1.62, size=19) for t, x in zip(toks, xs)]
        q = L("'if' also fits letter(letter|digit)*.  Keyword or id?", -5.95, -1.30, 24, GOLD, bold=True)
        self.show(q)
        self.predict("t_pred", "if fits the identifier pattern too. Keyword or id?")
        ans = L("Keyword: reserved, and keyword rules are listed first (rule priority)", -5.95, -1.30, 23, TEAL,
                bold=True, limit=11.8)
        self.cue("t_kw", "Keyword: reserved and listed first; the earlier rule wins.",
                 lambda: (self.swap(q, ans), self.show(tchips[0], tchips[4])), at=0.05)
        iffy = L("iffy → one id: id matches 4 characters, keyword 'if' only 2 (longest match)", -5.95, -1.90, 22,
                 GOLD, limit=11.8)
        self.cue("t_iffy", "iffy is one id: the longer match wins.",
                 lambda: self.show(iffy, tchips[1], tchips[5], tchips[3]), at=0.1)
        rel = L("<=  peek at next char → one token relop, attribute LE   (LT LE EQ NE GT GE)", -5.95, -1.30, 22,
                TEAL, limit=11.8)
        self.cue("t_relop", "<= is one token: relop with attribute LE.",
                 lambda: (self.swap(ans, rel), self.show(tchips[2]), self.pulse(lchips[2])), at=0.1)
        self.exam_card("t_card", [
            "Keywords are reserved and listed before id  →  'if' is a keyword",
            "Longest match:  iffy = one id,   <= = one token",
            "relop → < | <= | = | <> | > | >=   (attribute LT LE EQ NE GT GE)",
            "Whitespace and comments: matched, then discarded",
        ], "Exam card: rule priority, longest match, relop.")

    # ---------------------------------------------------------------- 11 id and num
    def patterns(self):
        defs = [L("letter  →  [A-Za-z]", -5.95, 1.75, 25, INK, mono=True),
                L("digit   →  [0-9]", -5.95, 1.20, 25, INK, mono=True),
                L("id      →  letter ( letter | digit )*", -5.95, 0.65, 25, TEAL, mono=True, bold=True)]
        legend = L("teal = letter (first)   gold = letter | digit   red = fails", -5.95, 0.05, 20, MUTED)
        self.cue("w_id", "Name the pieces, assemble, test. id = letter, then letters or digits.",
                 lambda: self.show(*defs, legend), at=0.2)

        def colored(word, bad=None):
            cols = []
            for i, ch in enumerate(word):
                if bad is not None and i == bad:
                    cols.append(RED)
                elif i == 0:
                    cols.append(TEAL)
                else:
                    cols.append(GOLD)
            return cols

        tests = [("newval", None, 1.75, "✓"), ("count2", None, 1.05, "✓")]
        shown = []
        for word, bad, y, mark in tests:
            shown.append(tape(word, 0.9, y, 0.46, 22, colored(word, bad)))
            shown.append(C(mark, 5.6, y, 30, TEAL, bold=True))
        self.cue("w_test", "Colour each character by its piece: newval ✓, count2 ✓.",
                 lambda: self.show(*shown), at=0.15)
        two = tape("2x", 0.9, 0.35, 0.46, 22, [INK, INK])
        self.show(two)
        self.predict("w_pred", "Does 2x match id?")
        two_red = tape("2x", 0.9, 0.35, 0.46, 22, [RED, MUTED])
        at = tape("new@val", 0.9, -0.35, 0.46, 22, colored("new@val", 3))
        marks = [C("✗", 5.6, 0.35, 30, RED, bold=True), C("✗", 5.6, -0.35, 30, RED, bold=True)]
        why = L("first character must be a letter; @ is neither letter nor digit", -5.95, -1.10, 22, RED, limit=11.8)
        self.cue("w_2x", "No: the first character must be a letter. new@val fails at @.",
                 lambda: (self.swap(two, two_red), self.show(at, *marks), self.show(why)), at=0.05)
        self.clear_board()
        nd = [L("digits        →  digit⁺", -5.95, 1.85, 24, TEAL, mono=True),
              L("opt-fraction  →  ( . digits )?", -5.95, 1.35, 24, GOLD, mono=True),
              L("opt-exponent  →  ( E ( + | - )? digits )?", -5.95, 0.85, 24, LILAC, mono=True),
              L("num           →  digits opt-fraction opt-exponent", -5.95, 0.35, 24, INK, mono=True, bold=True)]
        src = L("Lecture 03 p. 17", 3.9, 1.85, 18, MUTED)
        self.cue("w_num", "num = digits, optional . digits, optional E sign digits.",
                 lambda: [self.show(*nd[:2], src), self.show(*nd[2:])], at=0.15)

        def num_tape(word, x, y, parts):
            cols = []
            for ch_part in parts:
                cols.append({"d": TEAL, "f": GOLD, "e": LILAC, "x": RED}[ch_part])
            return tape(word, x, y, 0.40, 20, cols)

        good = [("12", "dd", -5.9), ("3.14", "dfff", -4.6), ("6E4", "dee", -2.5), ("1.5E-3", "dffeee", -0.8)]
        gshown = []
        for word, parts, x in good:
            gshown.append(num_tape(word, x, -0.45, parts))
        gmark = L("all ✓", 1.75, -0.45, 24, TEAL, bold=True)
        self.cue("w_parts", "Colour the parts: 1.5E-3 uses all three; 12 only digits; 6E4 skips the fraction.",
                 lambda: self.show(*gshown, gmark), at=0.15)
        q12 = num_tape("12.", -5.9, -1.25, "ddf")
        self.show(q12)
        self.predict("w_pred2", "Does  12.  (nothing after the dot) match num?")
        bad = [num_tape("12.", -5.9, -1.25, "ddx"), num_tape(".5", -4.0, -1.25, "xf"), num_tape("1E", -2.5, -1.25, "dx")]
        bmark = L("all ✗", 1.75, -1.25, 24, RED, bold=True)
        reason = L("a dot needs digits after it · leading digits are required · E needs digits after it",
                   -5.9, -1.95, 21, RED, limit=11.8)
        self.cue("w_reject", "No. 12. , .5 and 1E all fail.",
                 lambda: (self.swap(q12, bad[0]), self.show(*bad[1:], bmark), self.show(reason)), at=0.05)
        self.exam_card("w_card", [
            "id  →  letter ( letter | digit )*",
            "num →  digit⁺ ( . digit⁺ )? ( E ( + | - )? digit⁺ )?",
            "✓ 12  3.14  6E4  1.5E-3      ✗ .5  12.  1E",
            "Mid-Sem A Q2 (Lex):  num   [0-9]+(\\.[0-9]+)?",
        ], "Exam card: both definitions, tested with a match and a near miss.")

    # ---------------------------------------------------------------- 12 properties
    def properties(self):
        ops = [("L₁ ∪ L₂", "union", "r₁ | r₂"), ("L₁L₂", "concatenation", "r₁ r₂"), ("L*", "star", "r*"),
               ("L₁ ∩ L₂", "intersection", "no symbol"), ("Σ* − L", "complement", "no symbol")]
        items = []
        for i, (op, name, sym) in enumerate(ops):
            x = -4.80 + 2.40 * i
            color = TEAL if i < 3 else GOLD
            items.append(VGroup(chip(op, x, 1.55, color, w=2.20, size=24),
                                C(name, x, 0.85, 20, INK), C(sym, x, 0.40, 20, MUTED, mono=True)))
        still = C("Start regular, apply any of these  →  still regular  (closure, Lecture 03 p. 25)", 0, -0.45, 23, TEAL)
        self.cue("r_closed", "Closed under union, concatenation, star, intersection, complement.",
                 lambda: (self.show(*items[:3]), self.show(*items[3:]), self.show(still)), at=0.1)
        nosym = C("∩ and complement have no regex symbol — the result is regular all the same", 0, -1.15, 22, GOLD)
        self.cue("r_nosym", "No regex symbol for ∩ or complement, but still regular.", lambda: self.show(nosym), at=0.1)
        self.clear_board()
        laws = ["r | s  =  s | r", "r(s | t)  =  rs | rt", "εr  =  rε  =  r", "(r*)*  =  r*", "(r | ε)*  =  r*",
                "r* r*  =  r*"]
        lrows = [L(t, -5.90, 1.85 - 0.50 * i, 25, INK, mono=True) for i, t in enumerate(laws)]
        self.cue("r_laws", "Equivalent = same language. These laws always hold (Lecture 03 p. 26).",
                 lambda: self.show(*lrows), at=0.1)
        q = L("ab  =  ba ?", 0.9, 1.85, 30, GOLD, mono=True, bold=True)
        self.show(q)
        self.predict("r_pred", "Is ab equal to ba?")
        no = L("✗  rs ≠ sr: concatenation is not commutative", 0.9, 1.25, 22, RED, bold=True, limit=5.2)
        self.cue("r_not", "No: concatenation is not commutative.", lambda: self.show(no), at=0.05)
        new = [L("(a|b)*  =  (a*b*)*      (new example)", 0.9, 0.35, 23, TEAL, mono=True, limit=5.2),
               L("abba = (ab)(b)(a): each block is a*b*", 0.9, -0.20, 21, MUTED, mono=True, limit=5.2)]
        self.cue("r_new", "Checked by computer: (a|b)* = (a*b*)*.", lambda: self.show(*new), at=0.2)
        self.clear_board()
        lim = [chip("aⁿbⁿ :  aaabbb", -3.1, 1.55, GOLD, w=5.0, size=28),
               chip("balanced :  ((()))", 3.1, 1.55, GOLD, w=5.0, size=28)]
        count = C("must remember how many are still open — no upper bound", 0, 0.70, 24, INK)
        self.cue("r_limit", "aⁿbⁿ and balanced brackets need an unbounded count.", lambda: self.show(*lim, count), at=0.1)
        gate = [card("TURNSTILE  =  finite automaton", ["knows its state", "cannot count visitors"], -5.95, -0.75,
                     5.8, 1.35, tone=TEAL, size=22, mono=False),
                card("SO WHAT HANDLES THEM", ["grammar + stack (CFG, PDA)", "→ the parser is a separate phase"],
                     0.15, -0.75, 5.8, 1.35, tone=GOLD, size=22, mono=False)]
        self.cue("r_gate", "A finite automaton can't count. These need a grammar and a stack.",
                 lambda: self.show(*gate), at=0.15)
        self.exam_card("r_card", [
            "Closed under ∪, concatenation, *, ∩, complement",
            "Laws: r|s = s|r,  r(s|t) = rs|rt,  εr = r,  (r*)* = r*",
            "NOT a law:  rs ≠ sr",
            "aⁿbⁿ and balanced brackets are not regular (need a stack)",
        ], "Exam card: closure, laws, the law that fails, the limit.")

    # ---------------------------------------------------------------- 13 hierarchy
    def hierarchy(self):
        rings = [(8.0, 4.40, 0.00, "TYPE 0  ·  recursively enumerable", None),
                 (7.2, 3.60, -0.30, "TYPE 1  ·  context-sensitive", None),
                 (6.4, 2.80, -0.60, "TYPE 2  ·  context-free  ·  pushdown automaton (stack)  ·  PARSER", None),
                 (5.4, 1.62, -0.98, "TYPE 3  ·  regular  ·  finite automaton  ·  LEXER", None)]
        boxes, labels = [], []
        cx = -2.0
        colors = [MUTED, MUTED, GOLD, TEAL]
        for (w, h, y, text, _), col in zip(rings, colors):
            r = RoundedRectangle(width=w, height=h, corner_radius=0.25, stroke_color=col, stroke_width=2.5,
                                 fill_color=SURFACE, fill_opacity=0.0).move_to(P(cx, y))
            r.overlay = True
            boxes.append(r)
            labels.append(L(text, cx - w / 2 + 0.22, y + h / 2 - 0.25, 17, col, bold=True, limit=w - 0.44))
        self.cue("h_intro", "Chomsky hierarchy: four nested rings, each needs a stronger machine.",
                 lambda: self.show(*boxes, labels[0], labels[1]), at=0.1)
        reg_ex = C("e.g. letter(letter|digit)*", cx, -1.30, 18, INK, mono=True)
        self.cue("h_3", "Type 3 regular: finite automaton, used by the lexer.",
                 lambda: self.show(labels[3], reg_ex), at=0.1)
        anbn = L("aⁿbⁿ", -0.85, 0.12, 22, GOLD, mono=True, bold=True)
        self.cue("h_2", "Type 2 context-free: pushdown automaton (stack), used by the parser. aⁿbⁿ is here.",
                 lambda: self.show(labels[2], anbn), at=0.1)
        side = [L("TYPE 1  →  ?", 2.35, 1.55, 24, GOLD, bold=True), L("TYPE 0  →  ?", 2.35, 0.95, 24, GOLD, bold=True)]
        self.show(*side)
        self.predict("h_pred", "Which machines recognise Type 1 and Type 0?")
        ans = [L("TYPE 1  →  linear-bounded", 2.35, 1.55, 22, TEAL, bold=True, limit=3.8),
               L("TYPE 0  →  Turing machine", 2.35, 0.95, 22, TEAL, bold=True, limit=3.8),
               L("Regular ⊂ CF ⊂ CS ⊂ RE", 2.35, 0.05, 22, INK, mono=True, limit=3.8),
               L("(Lecture 03 pp. 6-7)", 2.35, -0.50, 18, MUTED)]
        self.cue("h_01", "Type 1: linear-bounded automaton. Type 0: Turing machine.",
                 lambda: (self.swap(side[0], ans[0]), self.swap(side[1], ans[1]), self.show(*ans[2:])), at=0.05)
        self.exam_card("h_card", [
            "Type 3 · regular · finite automaton (DFA/NFA) · lexer",
            "Type 2 · context-free · pushdown automaton · parser",
            "Type 1 · context-sensitive · linear-bounded automaton",
            "Type 0 · recursively enumerable · Turing machine",
            "Regular ⊂ CF ⊂ CS ⊂ RE",
        ], "Exam card: type, language class, machine, phase.")

    # ---------------------------------------------------------------- 14 solved
    def solved(self):
        head = L("(a)  Tokens of   newval = oldval + 12", -5.95, 2.02, 23, GOLD, bold=True)
        cols = (-5.6, -2.9, -0.6)
        hdr = [L(t, x, 1.45, 22, TEAL, bold=True) for t, x in zip(("Lexeme", "Token", "Attribute"), cols)]
        data = [("newval", "id", "pointer → entry 1"), ("=", "assign", "–"), ("oldval", "id", "pointer → entry 2"),
                ("+", "add", "–"), ("12", "num", "value 12")]
        rows = []
        for i, rec in enumerate(data):
            y = 0.90 - 0.52 * i
            rows.append(VGroup(*[L(v, x, y, 24, INK, mono=True) for v, x in zip(rec, cols)]))
        rule = Line(P(-5.7, 1.18), P(2.7, 1.18), stroke_color=LINE, stroke_width=2)
        rule.overlay = True
        marks = card("3 marks", ["1  five lexemes, no spaces", "1  token names", "1  attributes"],
                     3.10, 0.10, 2.95, 2.0, tone=GOLD, size=20, mono=False)
        self.cue("s_a", "(a) Lexeme | Token | Attribute: five rows, spaces make no token.",
                 lambda: (self.show(head, *hdr, rule), self.show(*rows), self.show(marks)), at=0.05, hold=2.0)
        self.clear_board()
        head_b = L("(b)  Regular definitions", -5.95, 2.02, 23, GOLD, bold=True)
        lines = ["letter        →  A | B | … | Z | a | b | … | z", "digit         →  0 | 1 | … | 9",
                 "id            →  letter ( letter | digit )*", "digits        →  digit⁺",
                 "opt-fraction  →  ( . digits )?", "opt-exponent  →  ( E ( + | - )? digits )?",
                 "num           →  digits opt-fraction opt-exponent"]
        block = [L(t, -5.85, 1.45 - 0.50 * i, 22, TEAL if t.startswith(("id", "num")) else INK, mono=True, limit=8.6)
                 for i, t in enumerate(lines)]
        marks_b = card("4 marks", ["1  letter, digit", "1  id", "1  fraction, exponent", "1  num assembled"],
                       3.10, 0.05, 2.95, 2.30, tone=GOLD, size=20, mono=False)
        self.cue("s_b", "(b) Smallest names first, then id, then the num pieces and num.",
                 lambda: (self.show(head_b), self.show(*block[:3]), self.show(*block[3:]), self.show(marks_b)),
                 at=0.05, hold=2.4)
        self.clear_board()
        head_c = L("(c)  Phase that catches each error", -5.95, 2.02, 23, GOLD, bold=True)
        errs = [("new@val = 1", "Lexical", "@ matches no token pattern", RED),
                ("x = 1  y = 2   (missing ;)", "Syntax", "tokens valid, order breaks the grammar", GOLD),
                ("n = n + a   (int + int array)", "Semantic", "parses, but a type error", TEAL)]
        erows = []
        for i, (code, phase, reason, col) in enumerate(errs):
            y = 1.25 - 0.85 * i
            erows.append(VGroup(L(code, -5.85, y, 22, INK, mono=True, limit=5.0),
                                L(phase, -0.55, y, 24, col, bold=True),
                                L(reason, 1.25, y, 20, MUTED, limit=4.8)))
        marks_c = L("3 marks: 1 per line (phase + reason)", -5.85, -1.55, 22, GOLD, bold=True)
        self.cue("s_c", "(c) One phase and one reason per line.",
                 lambda: (self.show(head_c), self.show(*erows), self.show(marks_c)), at=0.05, hold=2.4)

    # ---------------------------------------------------------------- 15 recap
    def recap(self):
        lines = [
            ("Lexical → Syntax → Semantic | ICG → Optimizer → Code generator", INK),
            ("+ symbol table and error handler serve all six", INK),
            ("Bad character → lexical · bad order → syntax · bad type → semantic", TEAL),
            ("Lexer: characters → ⟨token, attribute⟩, no grammar checks", TEAL),
            ("|ε| = 0, ε ∉ Σ · ∅ has 0 strings, { ε } has 1 · L* has ε, L⁺ not", INK),
            ("Precedence * > concatenation > | · id → letter(letter|digit)*", INK),
            ("num → digit⁺(.digit⁺)?(E(+|-)?digit⁺)? · ✗ .5  12.  1E", TEAL),
            ("Closed under ∪ · * ∩ complement · rs ≠ sr · aⁿbⁿ needs a PDA", TEAL),
        ]
        rows = [L(t, -5.90, 1.95 - 0.55 * i, 25, c, limit=11.8) for i, (t, c) in enumerate(lines)]
        self.cue("z_1", "What to write: phases, error → phase, the lexer's job.",
                 lambda: self.show(*rows[:4]), at=0.05)
        self.cue("z_2", "Then ε and ∅, L* vs L⁺, precedence, id and num, properties and the hierarchy.",
                 lambda: self.show(*rows[4:]), at=0.05, hold=3.0)
