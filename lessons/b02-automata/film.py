"""Block 02 · DFA and NFA, rendered with ManimGL and the local Kokoro Heart voice.

From the project root (draft, then final):
    mkdir -p render-output/b02
    CD_B02_TIMELINE=render-output/b02/timeline.json CD_VOICE_CACHE=render-output/b02/voice \
      PYTHONDONTWRITEBYTECODE=1 .venv/bin/manimgl lessons/b02-automata/film.py B02Film \
      -w -q -l --fps 15 --video_dir render-output/b02 --file_name draft
    (final: replace "-l --fps 15" with "--hd --fps 30" and --file_name lesson-raw)

The timeline JSON holds chapter start times; a chapters.ffmeta file is written beside it.
Package (audio loudness-normalised, video copied, fast-start):
    ffmpeg -i render-output/b02/lesson-raw.mp4 -i render-output/b02/chapters.ffmeta \
      -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v copy \
      -af loudnorm=I=-14:TP=-1.5:LRA=7 -c:a aac -b:a 160k -ar 48000 \
      -movflags +faststart lessons/b02-automata/video/lesson.mp4

Every computed answer on screen was checked with a throwaway script first
(Thompson closures, the five subset rows, the minimization passes, Contest 1 Q2
and the regexes, brute-forced on all strings up to length 10).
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

# Spoken words. The caption shows the same words, so the film also works muted.
# Spelled-out letters (D F A, E close) help Heart; the screen uses the exam notation.
SPEECH = {
    # 1 · hook and recap
    "hook": "This is a real six mark question from your Contest 1 paper. Convert this machine into a D F A, describe its language, and write a regular expression. By the end, you will solve it in the instructor's layout.",
    "hook2": "If circles and arrows mean nothing yet, that's fine. We start from one circle and one arrow.",
    "recap1": "Three words from block one. The alphabet, sigma, is the set of symbols we may use: here a and b. A string is a row of symbols. Epsilon is the empty string.",
    "recap2": "This regular expression means any mix of a's and b's that ends in a b b. So b a b b fits. a b b a does not.",
    "chain": "This block turns that rule into a machine. The instructor's chain: regex, N F A, D F A, a smaller D F A, then a scanner. We will walk it with this one regex.",
    # 2 · states, transitions, acceptance
    "one1": "Start tiny. A circle is a state, the machine's memory of what it has read. The teal fill marks where we are now: q zero.",
    "one2": "An arrow is a transition: in q zero, reading a, go to q one. The a lights up, the arrow pulses gold, and the marker and read count move together.",
    "one3": "Now the whole machine. Every state has exactly one arrow for a and one for b. Pause. The marker is on q one and the next symbol is b. Where does it go?",
    "one4": "Back to q zero. There was exactly one arrow to follow, nothing to guess. That is what deterministic means.",
    "one5": "The arrow from nowhere marks the start. The double ring marks an accepting state. If we stand on a double ring after the last symbol, we accept. This machine accepts strings ending in a.",
    "one6": "Think of a board game where each dice face allows exactly one move.",
    "one7": "On paper, write a table: rows are states, columns are symbols. An arrow marks the start row, a plus marks an accepting row. Formally, a D F A is five things: states, alphabet, delta, start and accepting set.",
    "one8": "Every state needs an arrow for every symbol. When the pattern says no, the arrow goes to a dead state, which loops on everything and never accepts. Here, a digit first means dead.",
    "card1": "Exam card. One arrow per symbol from every state. Missing arrow, dead state. Judge only after the last symbol.",
    # 3 · DFA tracing
    "tr1": "A bigger D F A. Each state remembers how much of a b b we have just seen: nothing, a, a b, or all of a b b. Only q three accepts.",
    "tr2": "To trace, read one symbol, follow its arrow, repeat. Trace a a b b. The first a takes q zero to q one.",
    "tr3": "The second a uses the loop. The marker stays on q one, but the read count still goes up. A loop still uses a symbol.",
    "tr4": "Pause. We are on q one and the next symbol is b. Which state is next?",
    "tr5": "q two. The last b takes us to q three. Input finished, on a double ring: accept.",
    "tr6": "Now trace a b b a. After a b b, the marker is on q three, the accepting state.",
    "tr6b": "Pause. One a is still unread. Is the string accepted?",
    "tr7": "Not yet. The last a sends us back to q one, a single ring. Reject. Only the state after the last symbol counts.",
    "tr8": "To describe the language, use the state meanings. Only q three accepts, and it means we just read a b b. So L is all strings ending in a b b.",
    "tr9": "A lexer traces tokens the same way. count2 ends on the identifier state: accept. 2count starts with a digit, falls into the dead state and stays there: reject.",
    "card2": "Exam card. One symbol per step, loops included. Judge at the end. Describe L by what each state means.",
    # 4 · NFA and epsilon
    "n1": "Another machine for the same language, with four states. Look at p zero. On a, it has two arrows: the loop, and the arrow to p one.",
    "n2": "And p one has no a arrow at all. A machine with these freedoms is a nondeterministic finite automaton, an N F A.",
    "n3": "Picture cloning yourself at every fork. A clone with no arrow vanishes. If any clone ends on an accepting state, we accept.",
    "n4": "An N F A may also have epsilon arrows. An epsilon arrow is a free move, like a teleporter. It reads no symbol.",
    "n5": "Pause. If the marker takes the epsilon arrow, what happens to the read count?",
    "n6": "Nothing. It stays at zero. Then reading a moves the count to one and takes us to r two.",
    "n7": "The states reachable by epsilon arrows alone form the epsilon closure. It always includes the state itself. E close of r zero is r zero and r one.",
    "n8": "Formally, an N F A's delta takes a state and a symbol or epsilon, and returns a set of states, possibly empty.",
    "card3": "Exam card. N F A: many, one or no arrows per symbol, plus free epsilon arrows. The closure includes the state itself.",
    # 5 · NFA tracing
    "s1": "To trace an N F A, follow every clone at once and write the set of states they stand on. Trace a a b b. We start in p zero.",
    "s2": "Read a. The clone on p zero splits: one stays, one goes to p one. The set is p zero, p one.",
    "s3": "Second a. The clone on p one has no a arrow, so it vanishes, and p zero splits again. Still p zero, p one.",
    "s4": "Now b. Pause and work out the new set.",
    "s5": "p zero loops, and p one moves to p two: p zero, p two. The last b gives p zero, p three.",
    "s6": "The final set holds p three, an accepting state. One clone is enough: accept. If the set ever becomes empty, reject.",
    "s7": "With epsilon arrows, start from E close of the start state, and after every move, close again.",
    "card4": "Exam card. Trace with a set. Move on the symbol, then close. Accept if any state in the final set accepts.",
    # 6 · equivalence
    "e1": "A regex, a D F A and an N F A, all for strings ending in a b b. Regular expressions, N F As and D F As have exactly the same power.",
    "e2": "Each converts into the others. We write with the regex, build with the N F A, and run with the D F A, which never guesses.",
    "e3": "A typical M C Q. Can an N F A accept a language that no D F A accepts? Pause.",
    "e4": "No. The price is size: an N F A with n states may need up to two to the n D F A states, one per subset.",
    "card5": "Exam card. Equal power. Thompson gives regex to N F A. Subset construction gives N F A to D F A.",
    # 7 · Thompson
    "t1": "Thompson's construction turns a regex into an N F A, like Lego. Every fragment has one start state and one accept state.",
    "t2": "Two base pieces: one epsilon arrow for epsilon, one a arrow for a symbol a.",
    "t3": "For s or t: a new start with epsilon arrows into both pieces, and a new accept reached from both. The pieces are never changed.",
    "t4": "For s followed by t, the instructor adds no arrow. Pause. How many new states does concatenation add?",
    "t5": "None. The accept of s and the start of t merge into one state.",
    "t6": "For s star: a new start and accept, a skip arrow for zero repeats, and a repeat arrow from the end of s back to its start.",
    "t7": "Build our regex inside out. States zero and one make a. Two and three make b. Four and five join them in a union.",
    "t8": "Six and seven wrap the star: six to four, five to seven, the skip from six to seven, and the repeat from five back to four.",
    "t9": "Now append a b b. Pause. Which state starts the tail, and how many new states do we need?",
    "t10": "Seven is the junction, so seven reads a into eight, then b to nine, and b to ten. Eleven states. Six is the start, and only ten accepts.",
    "card6": "Exam card. Base, two states. Union and star add two states each. Concatenation merges. Star needs skip and repeat.",
    # 8 · subset construction
    "c1": "Subset construction follows the whole team of clones as one state. Each D F A state is a set of N F A states.",
    "c2": "Two tools. E close: everything reachable by epsilon alone. Move on a symbol: everywhere one real arrow with that symbol leads.",
    "c3": "First, the start state. Is it just state six? Pause.",
    "c4": "No. Before reading, the clones spread along epsilon arrows. Six reaches four and seven, four reaches zero and two. A is zero, two, four, six, seven.",
    "c5": "A on a. Which lit states have an a arrow? Zero goes to one, seven goes to eight. Move is one, eight.",
    "c6": "Now close it. One reaches five, five reaches four and seven, four reaches zero and two. A new set, B, in row A under a.",
    "c7": "A on b. Only state two has a b arrow. Pause. What is the move set, and is its closure new?",
    "c8": "Move is three. It closes to zero, two, three, four, five, seven. New: call it C.",
    "c9": "Repeat for each new row. B on a closes back to B. B on b reaches three and nine: a new set, D.",
    "c10": "C on a is B, C on b is C. D on a is B. D on b reaches three and ten. Ten is the N F A's accept state, so this new set, E, accepts.",
    "c11": "E on a is B, E on b is C. No new sets, so we stop with five states. Only E contains ten, so only E accepts.",
    "c12": "In her layout, an arrow marks the start row and a plus marks accepting rows. She names sets by their digits. An empty move would be the dead state, empty set.",
    "card7": "Exam card. Start at E close of the start. Each entry is the closure of the move. Plus on every set with an accept state.",
    # 9 · minimization
    "m1": "Five states, but some may be twins: states that give the same answer for every rest of the input. Twins merge, like two rooms that behave the same.",
    "m2": "Step one: accepting, just E, against non-accepting, A, B, C, D. These can never merge. On empty input they already disagree.",
    "m3": "Step two: for each state, write which group each symbol leads to. A, B and C stay in the big group. D on b reaches E's group.",
    "m4": "Pause. Which state must split off?",
    "m5": "D. Now check again with three groups. A and C behave alike, but B on b now goes to D, a different group.",
    "m6": "So B splits off. Pause. A and C: split now, or stay together?",
    "m7": "They stay. Both go to B on a and to their own group on b. Nothing splits, so we stop and merge A and C.",
    "m8": "The group with A is the start, the group with E accepts. And look: it is exactly the D F A we traced earlier.",
    "card8": "Exam card. Accepting against non-accepting first. Split by target group, not target state. Repeat until stable.",
    # 10 · scanner
    "sc1": "The last link is a scanner: one D F A with a shared start state. Letters lead to I D, digits to NUM, greater-than to G T.",
    "sc2": "Maximal munch: always take the longest match. int8 is one identifier, and greater-or-equal is one token.",
    "sc3": "Scan count, greater-or-equal, ten. Letters run through I D. The greater-than sign has no I D arrow, so the scanner emits I D, without consuming that sign.",
    "sc4": "That is the retract: the over-read character stays for the next token. From start, it leads to G T.",
    "sc5": "Pause. In G T, the next character is equals. Emit G T now, or keep going?",
    "sc6": "Keep going: equals completes greater-or-equal, the longer match. Then ten becomes NUM. With count greater-than one, G T would emit and retract the one.",
    "sc7": "In code, each state is a case. An accepting branch ends with emit, and retract means do not consume.",
    "card9": "Exam card. Longest match wins. On over-read, emit and retract. Each state is a case.",
    # 11 · Contest 1 Q2
    "k1": "Back to the contest. First, her N F A table with an E close column. Only q two and q three read a: q two goes to q three, and q three to q four.",
    "k2": "Now closures. q one reaches q two, q three, and through q two, q four. q two gives q two, q four. q three goes up to q two, so q two, q three, q four. q four is itself.",
    "k3": "Pause. What is the D F A start state, and does it accept?",
    "k4": "E close of q one, written one two three four. It contains q four, so it gets a minus for start and a plus for accepting.",
    "k5": "On a, the move set is q three, q four. Its closure is two three four, a new state.",
    "k6": "Two three four on a gives the same move, so the same closure. Nothing new. Both contain q four, so both accept.",
    "k7": "Pause. Which strings does it accept? Remember the start state accepts.",
    "k8": "Every string of a's, including the empty string. The regex is a star, not a plus, because epsilon is accepted.",
    "k9": "That is the full answer: closure table, D F A table, diagram, language and regex.",
    # 12 · recap
    "r1": "To recap. D F A: one arrow per symbol, judged at the end. N F A: a set, move then close. Thompson: fragments, and concatenation merges.",
    "r2": "Subset: start at E close, plus on any set with an accept state. Minimize by groups. Scanner: longest match and retract. Now try the paper question.",
}

CHAPTERS = (
    ("By the end: Contest 1 Q2", 1),
    ("One state, one symbol, one arrow", 4),
    ("Trace a DFA to the last symbol", 9),
    ("NFA: choices and free ε moves", 15),
    ("Trace an NFA with a set of states", 20),
    ("Regex = NFA = DFA in power", 24),
    ("Thompson: regex → NFA", 26),
    ("Subset construction: NFA → DFA", 33),
    ("Minimize: merge twin states", 42),
    ("From DFA to a hand-written scanner", 47),
    ("Contest 1 Q2 in her layout", 51),
    ("What to write in the exam", 55),
)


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


FILLS = {TEAL: GREEN_BOX, GOLD: GOLD_BOX, RED: RED_BOX}


def cell(value, x, y, w, h, color=INK, size=24, mono=True):
    return VGroup(
        box(w - 0.06, h - 0.06, x, y, fill_color=FILLS.get(color, PANEL),
            border=LINE if color in (INK, MUTED) else color),
        centered(value, x, y, size, color, mono=mono, width=w - 0.16),
    )


def note(value, x, y, w, h, color=INK, size=24):
    """A bordered note box whose text is centred and kept inside."""
    text = centered(value, x, y, size, color, width=w - 0.3)
    if text.get_height() > h - 0.16:
        text.set_height(h - 0.16)
    return VGroup(box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color == INK else color), text)


class Machine:
    """Circles, arrows and labels for one automaton, with highlight helpers.

    states: {name: (x, y, accepting)}; edges: list of dicts with src, dst, text and optional
    arc (radians, + bulges right of travel), loop (angle), nudge (parallel offset), side.
    """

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
            text = label(name, name_size, INK, mono=True, bold=True, width=2 * self.r - 0.1)
            parts.append(text.move_to(p))
            self.nodes[name] = VGroup(*parts)
            self.rings[name] = ring
            self.points[name] = p
        self.edges = {}
        esize = (edge_size or size - 2) * scale
        for spec in edges:
            arrow, text = self._edge(spec, esize)
            self.edges[(spec["src"], spec["dst"], spec["text"])] = VGroup(arrow, text)
        extras = []
        if start:
            p = self.points[start]
            d = dirv(start_from)
            self.start_arrow = Arrow(p + d * (self.r + 0.6 * scale), p + d * self.r, buff=0,
                                     fill_color=EDGE, thickness=3)
            extras.append(self.start_arrow)
        self.group = VGroup(*extras, *self.edges.values(), *self.nodes.values())

    def _edge(self, spec, esize):
        src, dst, text = spec["src"], spec["dst"], spec["text"]
        p, q = self.points[src], self.points[dst]
        r = self.r
        if src == dst:
            angle = spec.get("loop", PI / 2)
            s = p + dirv(angle + 0.55) * r
            t = p + dirv(angle - 0.55) * r
            arrow = Arrow(s, t, buff=0, path_arc=-4.4, fill_color=EDGE, thickness=3)
            pos = p + dirv(angle) * (r + 0.62 * (r / 0.36) ** 0.5)
        else:
            u = unit(q - p)
            nudge = spec.get("nudge", 0.0)
            right = np.array([u[1], -u[0], 0.0])
            p, q = p + right * nudge, q + right * nudge
            theta = spec.get("arc", 0.0)
            s = p + rot(u, -theta / 2) * r
            t = q - rot(u, theta / 2) * r
            arrow = Arrow(s, t, buff=0, path_arc=theta, fill_color=EDGE, thickness=3)
            chord = np.linalg.norm(q - p)
            mid = (p + q) / 2
            if abs(theta) > 1e-3:
                big = chord / (2 * np.sin(abs(theta) / 2))
                sag = big * (1 - np.cos(abs(theta) / 2))
                bulge = right if theta > 0 else -right
                pos = mid + bulge * (sag + spec.get("gap", 0.2))
            else:
                side = spec.get("side", 1)
                pos = mid - right * side * spec.get("gap", 0.22)
        words = label(text, esize, MUTED, mono=True)
        return arrow, words.move_to(pos + np.array([*spec.get("shift", (0, 0)), 0]))

    def light(self, names, on=True):
        anims = []
        for name in names:
            ring = self.rings[name]
            if on:
                anims.append(ring.animate.set_fill(TEAL_FILL, 1).set_stroke(TEAL, 3.2))
            else:
                anims.append(ring.animate.set_fill(PANEL, 1).set_stroke(MUTED, 2.4))
        return anims

    def mark(self, names, color=GOLD):
        return [self.rings[name].animate.set_stroke(color, 4.0) for name in names]

    def pulse(self, keys, color=GOLD):
        anims = []
        for key in keys:
            arrow, text = self.edges[key]
            anims += [arrow.animate.set_fill(color), text.animate.set_fill(color)]
        return anims

    def calm(self, keys):
        return self.pulse(keys, EDGE) + [self.edges[k][1].animate.set_fill(MUTED) for k in keys]


class Tape:
    """Input tiles with the read count beside them."""

    def __init__(self, symbols, x, y, *, w=0.62, size=28, counter=True):
        self.symbols = symbols
        self.cells = [cell(ch, x + i * w, y, w, 0.62, INK, size) for i, ch in enumerate(symbols)]
        self.counter_at = (x + len(symbols) * w - w / 2 + 0.25, y)
        self.counter = self.count_text(0) if counter else None
        self.group = VGroup(*self.cells, *([self.counter] if counter else []))

    def count_text(self, k):
        return left(f"read {k} / {len(self.symbols)}", *self.counter_at, 24, MUTED)

    def focus(self, k):
        box_, text = self.cells[k]
        return [box_.animate.set_stroke(GOLD, 3).set_fill(GOLD_BOX, 1), text.animate.set_fill(GOLD)]

    def used(self, k):
        box_, text = self.cells[k]
        return [box_.animate.set_stroke(LINE, 1.6).set_fill(SURFACE, 1), text.animate.set_fill(LINE)]

    def count(self, k):
        return [Transform(self.counter, self.count_text(k))] if self.counter else []


class B02Film(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.scene_items = []
        self.chapters = []
        self.add(
            left("COMPILER DESIGN  /  BLOCK 02  /  DFA AND NFA", -6.22, 3.54, 23, TEAL, bold=True),
            Line(at(-6.23, 2.50), at(6.23, 2.50), stroke_color=LINE, stroke_width=2),
            box(12.50, 4.70, 0, 0.02, fill_color=SURFACE),
            box(12.50, 1.16, 0, -3.02, fill_color=PANEL),
        )
        self.load_voice()
        self.hook()
        self.basics()
        self.dfa_trace()
        self.nfa_intro()
        self.nfa_trace()
        self.equivalence()
        self.thompson()
        self.subset()
        self.minimize()
        self.scanner()
        self.contest()
        self.recap()
        self.wait(1.0)
        duration = round(self.get_time(), 3)
        if timeline := os.environ.get("CD_B02_TIMELINE"):
            path = Path(timeline)
            path.write_text(json.dumps({"chapters": self.chapters, "duration": duration}, indent=2) + "\n",
                            encoding="utf-8")
            ends = [c["time"] for c in self.chapters[1:]] + [duration]
            with path.with_name("chapters.ffmeta").open("w", encoding="utf-8") as meta:
                print(";FFMETADATA1\ntitle=DFA and NFA", file=meta)
                for chapter, end in zip(self.chapters, ends):
                    print(f"\n[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(chapter['time'] * 1000)}"
                          f"\nEND={round(end * 1000)}\ntitle={chapter['title']}", file=meta)

    # ---------- narration machinery ----------
    def load_voice(self):
        model = Path(os.environ.get("CD_TTS_DIR", Path.home() / ".local/share/compiler-study-tts"))
        cache = Path(os.environ["CD_VOICE_CACHE"]) if os.environ.get("CD_VOICE_CACHE") else None
        keys = {k: sha1(f"af_heart|0.93|0.30|0.12|{t}".encode()).hexdigest() for k, t in SPEECH.items()}
        missing = [k for k in SPEECH if not (cache and (cache / f"{keys[k]}.wav").exists())]
        self._scratch = TemporaryDirectory(prefix="b02-voice-")
        scratch = Path(self._scratch.name)
        if missing:
            run([str(model / "venv/bin/python"), "-c", SYNTHESIZE, str(model), str(scratch)],
                input=json.dumps([SPEECH[k] for k in missing]), text=True, check=True)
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
        caption = left(fill(SPEECH[key], width=98), -5.96, -3.02, 25, width=11.91)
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

    def walk(self, machine, tape, k, src, dst, key, *, run_time=0.45):
        """Evidence first (symbol and arrow turn gold), then marker and read count move together."""
        self.play(*tape.focus(k), *machine.pulse([key]), run_time=run_time)
        self.play(*machine.light([src], False), *machine.light([dst]), *tape.count(k + 1), run_time=run_time)
        self.play(*machine.calm([key]), *tape.used(k), run_time=0.2)

    # ---------- shared machines ----------
    @staticmethod
    def contest_nfa(scale=1.0, shift=(0, 0)):
        states = {"q1": (-5.0, 0.0, False), "q2": (-3.4, 1.35, False), "q3": (-3.4, -1.15, False),
                  "q4": (-1.8, 0.1, True)}
        edges = [
            {"src": "q1", "dst": "q2", "text": "ε", "side": 1},
            {"src": "q1", "dst": "q3", "text": "ε", "side": -1},
            {"src": "q2", "dst": "q3", "text": "a", "nudge": -0.13, "side": 1, "gap": 0.24},
            {"src": "q3", "dst": "q2", "text": "ε", "nudge": -0.13, "side": 1, "gap": 0.24},
            {"src": "q2", "dst": "q4", "text": "ε", "side": 1},
            {"src": "q3", "dst": "q4", "text": "a", "side": -1},
        ]
        return Machine(states, edges, start="q1", scale=scale, shift=shift, r=0.38)

    @staticmethod
    def abb_dfa(names=("q0", "q1", "q2", "q3"), size=24):
        a, b, c, d = names
        states = {a: (-5.0, 0.35, False), b: (-2.9, 0.35, False), c: (-0.8, 0.35, False), d: (1.3, 0.35, True)}
        edges = [
            {"src": a, "dst": a, "text": "b", "loop": PI / 2},
            {"src": a, "dst": b, "text": "a"},
            {"src": b, "dst": b, "text": "a", "loop": PI / 2 + 0.25},
            {"src": b, "dst": c, "text": "b"},
            {"src": c, "dst": d, "text": "b"},
            {"src": c, "dst": b, "text": "a", "arc": -1.0, "gap": 0.17},
            {"src": d, "dst": b, "text": "a", "arc": 1.2},
            {"src": d, "dst": a, "text": "b", "arc": -1.4},
        ]
        return Machine(states, edges, start=a, size=size)

    @staticmethod
    def small_nfa():
        states = {"p0": (-4.8, 0.45, False), "p1": (-2.8, 0.45, False), "p2": (-0.8, 0.45, False),
                  "p3": (1.2, 0.45, True)}
        edges = [
            {"src": "p0", "dst": "p0", "text": "a,b", "loop": PI / 2},
            {"src": "p0", "dst": "p1", "text": "a"},
            {"src": "p1", "dst": "p2", "text": "b"},
            {"src": "p2", "dst": "p3", "text": "b"},
        ]
        return Machine(states, edges, start="p0")

    @staticmethod
    def thompson_nfa(scale=1.0, shift=(0, 0), size=24, edge_size=None):
        y, up, dn = 0.45, 1.1, -0.2
        states = {"6": (-5.6, y, False), "4": (-4.3, y, False), "0": (-3.0, up, False), "1": (-1.7, up, False),
                  "2": (-3.0, dn, False), "3": (-1.7, dn, False), "5": (-0.4, y, False), "7": (0.9, y, False),
                  "8": (2.3, y, False), "9": (3.7, y, False), "10": (5.1, y, True)}
        e = [("6", "4", "ε"), ("4", "0", "ε"), ("4", "2", "ε"), ("0", "1", "a"), ("2", "3", "b"),
             ("1", "5", "ε"), ("3", "5", "ε"), ("5", "7", "ε"), ("7", "8", "a"), ("8", "9", "b"), ("9", "10", "b")]
        edges = [{"src": s, "dst": d, "text": t} for s, d, t in e]
        edges[2]["side"] = -1
        edges[6]["side"] = -1
        edges.append({"src": "6", "dst": "7", "text": "ε", "arc": -1.6})
        edges.append({"src": "5", "dst": "4", "text": "ε", "arc": -2.4, "gap": 0.16})
        return Machine(states, edges, start="6", r=0.3, size=size, scale=scale, shift=shift, edge_size=edge_size)

    # ---------- 1 · hook and recap ----------
    def hook(self):
        self.chapter(0)
        nfa = self.contest_nfa(scale=0.95, shift=(0.0, 0.25))
        tasks = VGroup(
            left("CONTEST 1  ·  Q2  ·  6 MARKS", 0.4, 1.75, 22, GOLD, bold=True),
            left("1   Construct an equivalent DFA", 0.4, 1.0, 28),
            left("2   Describe the language L", 0.4, 0.3, 28),
            left("3   Write the regular expression", 0.4, -0.4, 28),
            left("By the end of this film you can answer all three.", 0.4, -1.35, 24, TEAL),
        )
        self.reveal(nfa.group)
        self.cue("hook", lambda: self.reveal(tasks), at_fraction=0.1)
        self.cue("hook2")
        self.keep_title()
        lines = VGroup(
            left("Σ = { a, b }", -5.7, 1.75, 30, TEAL, mono=True),
            left("the alphabet: symbols we may use", -2.2, 1.75, 24, MUTED),
            left("a b b", -5.7, 1.0, 30, INK, mono=True),
            left("a string: a row of symbols", -2.2, 1.0, 24, MUTED),
            left("ε", -5.7, 0.25, 30, GOLD, mono=True),
            left("the empty string: zero symbols", -2.2, 0.25, 24, MUTED),
        )
        self.cue("recap1", lambda: self.reveal(lines), at_fraction=0.1)
        regex = left("(a|b)*abb", -5.7, -0.6, 34, GOLD, mono=True, bold=True)
        fits = left("b a b b  ✓ ends in abb", -1.6, -0.6, 26, TEAL, mono=True)
        miss = left("a b b a  ✗ ends in a", 2.6, -0.6, 26, RED, mono=True)
        self.cue("recap2", lambda: (self.reveal(regex), self.reveal(fits, miss)), at_fraction=0.15)
        self.keep_title()
        names = ["regex", "NFA", "DFA", "min DFA", "scanner"]
        how = ["Thompson", "subset", "minimize", "code"]
        boxes = [note(n, -5.0 + i * 2.5, 0.7, 1.9, 0.8, TEAL if i == 0 else INK, 26) for i, n in enumerate(names)]
        arrows = [Arrow(at(-5.0 + i * 2.5 + 0.98, 0.7), at(-5.0 + (i + 1) * 2.5 - 0.98, 0.7), buff=0,
                        fill_color=EDGE, thickness=3) for i in range(4)]
        words = [centered(h, -3.75 + i * 2.5, 0.05, 20, GOLD) for i, h in enumerate(how)]
        anchor = left("One anchor example the whole way:  (a|b)*abb", -5.6, -0.95, 26, MUTED)
        self.cue("chain", lambda: self.reveal(*boxes, *arrows, *words, anchor), at_fraction=0.15)

    # ---------- 2 · states, transitions, acceptance ----------
    def basics(self):
        self.chapter(1)
        states = {"q0": (-4.6, 0.55, False), "q1": (-1.6, 0.55, False)}
        first = Machine(states, [{"src": "q0", "dst": "q1", "text": "a", "arc": -0.6}])
        tape = Tape("a", 1.3, 1.3)
        tape_label = left("INPUT", 1.0, 1.95, 20, TEAL, bold=True)
        self.reveal(first.group, tape.group, tape_label)
        self.cue("one1", lambda: self.play(*first.light(["q0"]), run_time=0.4), at_fraction=0.5)
        key = ("q0", "q1", "a")
        self.cue("one2", lambda: self.walk(first, tape, 0, "q0", "q1", key), at_fraction=0.45)
        # the full "ends in a" machine (Notebook Fig 1.2, Lecture 04 p. 20 result)
        self.clear_items(first.group, tape.group, tape_label)
        states = {"q0": (-4.6, 0.55, False), "q1": (-1.6, 0.55, True)}
        full = Machine(states, [
            {"src": "q0", "dst": "q1", "text": "a", "arc": -0.6},
            {"src": "q1", "dst": "q0", "text": "b", "arc": -0.6},
            {"src": "q0", "dst": "q0", "text": "b", "loop": PI / 2},
            {"src": "q1", "dst": "q1", "text": "a", "loop": PI / 2},
        ], start="q0")
        self.reveal(full.group)
        self.play(*full.light(["q1"]), run_time=0.3)
        tape2 = Tape("ab", 1.3, 1.3)
        tape2.cells[0][0].set_stroke(LINE, 1.6).set_fill(SURFACE, 1)
        tape2.cells[0][1].set_fill(LINE)
        tape2.counter.become(tape2.count_text(1))
        self.reveal(tape2.group, tape_label)
        self.predict("one3", "Marker on q1, next symbol b. Where does it go?")
        self.cue("one4", lambda: self.walk(full, tape2, 1, "q1", "q0", ("q1", "q0", "b")), at_fraction=0.05)
        start_note = left("start", -6.05, 0.95, 20, MUTED)
        acc_note = left("double ring = accepting", -2.6, -0.55, 22, TEAL)
        self.cue("one5", lambda: self.reveal(start_note, acc_note), at_fraction=0.1)
        analogy = left("Board game: one legal move for each dice face.", 1.0, 0.15, 22, GOLD, width=5.0)
        self.cue("one6", lambda: self.reveal(analogy), at_fraction=0.1)
        self.clear_items(tape2.group, tape_label, analogy)
        heads = [cell(h, 1.4 + i * 1.3, 1.75, 1.3, 0.55, MUTED, 24) for i, h in enumerate(["δ", "a", "b"])]
        rows = [[cell(v, 1.4 + i * 1.3, 1.2 - j * 0.55, 1.3, 0.55, TEAL if (j, i) == (1, 0) else INK, 24)
                 for i, v in enumerate(r)] for j, r in enumerate([["→ q0", "q1", "q0"], ["+ q1", "q1", "q0"]])]
        tup = left("M = (Q, Σ, δ, q0, F)", 1.0, -0.1, 26, GOLD, mono=True)
        self.cue("one7", lambda: self.reveal(*heads, *rows[0], *rows[1], tup), at_fraction=0.1)
        # dead state: identifier DFA, letter(letter|digit)*
        self.keep_title()
        ident = Machine({"S": (-4.4, 0.4, False), "ID": (-1.2, 1.25, True), "dead": (-1.2, -0.55, False)}, [
            {"src": "S", "dst": "ID", "text": "letter"},
            {"src": "S", "dst": "dead", "text": "digit", "side": -1},
            {"src": "ID", "dst": "ID", "text": "letter, digit", "loop": 0.0, "shift": (0.75, 0)},
            {"src": "dead", "dst": "dead", "text": "any", "loop": 0.0, "shift": (0.2, 0)},
        ], start="S", size=21)
        dead_note = left("dead state: not accepting,\nevery symbol loops back", 1.6, -0.5, 22, RED)
        pattern = left("identifier = letter (letter | digit)*", 1.6, 1.95, 22, MUTED)
        self.cue("one8", lambda: (self.reveal(ident.group, pattern), self.reveal(dead_note)), at_fraction=0.1)
        self.exam_card("card1", "One arrow per symbol from every state. Missing arrow → dead state. Accept only after the last symbol.")

    # ---------- 3 · DFA tracing ----------
    def dfa_trace(self):
        self.chapter(2)
        m = self.abb_dfa()
        meanings = VGroup(
            left("q0  nothing useful yet", 2.55, 1.75, 21, MUTED, mono=True),
            left("q1  just read a", 2.55, 1.3, 21, MUTED, mono=True),
            left("q2  just read ab", 2.55, 0.85, 21, MUTED, mono=True),
            left("q3  just read abb", 2.55, 0.4, 21, TEAL, mono=True),
        )
        self.reveal(m.group)
        self.cue("tr1", lambda: self.reveal(meanings), at_fraction=0.2)
        tape = Tape("aabb", -5.2, -1.65)
        self.reveal(tape.group)
        self.play(*m.light(["q0"]), run_time=0.3)
        path = [("q0", "q1", "a"), ("q1", "q1", "a"), ("q1", "q2", "b"), ("q2", "q3", "b")]
        self.cue("tr2", lambda: self.walk(m, tape, 0, *path[0][:2], path[0]), at_fraction=0.7)
        self.cue("tr3", lambda: self.walk(m, tape, 1, *path[1][:2], path[1]), at_fraction=0.2)
        self.predict("tr4", "On q1, next symbol b. Which state comes next?", cx=2.75, w=6.8, y=-1.72)

        def finish():
            self.walk(m, tape, 2, *path[2][:2], path[2])
            self.walk(m, tape, 3, *path[3][:2], path[3])
            self.reveal(left("ACCEPT  ·  ends on a double ring", 0.9, -1.65, 26, TEAL, bold=True))

        self.cue("tr5", finish, at_fraction=0.05)
        # abba: passes through q3, then leaves it
        verdict = self.scene_items[-1]
        self.clear_items(tape.group, verdict)
        self.play(*m.light(["q3"], False), *m.light(["q0"]), run_time=0.3)
        tape = Tape("abba", -5.2, -1.65)
        self.reveal(tape.group)

        def three():
            for k, step in enumerate([("q0", "q1", "a"), ("q1", "q2", "b"), ("q2", "q3", "b")]):
                self.walk(m, tape, k, *step[:2], step, run_time=0.35)

        self.cue("tr6", three, at_fraction=0.05, hold=0.3)
        self.predict("tr6b", "Marker on q3, one a still unread. Accepted?", cx=2.75, w=6.8, y=-1.72)

        def last():
            self.walk(m, tape, 3, "q3", "q1", ("q3", "q1", "a"))
            self.reveal(left("REJECT  ·  last state q1 is a single ring", 0.9, -1.65, 26, RED, bold=True))

        self.cue("tr7", last, at_fraction=0.2)
        lang = left("L = all strings over {a, b}\n      that end in abb", 2.55, -0.35, 22, GOLD)
        self.cue("tr8", lambda: self.reveal(lang), at_fraction=0.6)
        # token recognition with the identifier DFA
        self.keep_title()
        ident = Machine({"S": (-4.6, 0.6, False), "ID": (-1.6, 1.35, True), "dead": (-1.6, -0.25, False)}, [
            {"src": "S", "dst": "ID", "text": "letter"},
            {"src": "S", "dst": "dead", "text": "digit", "side": -1},
            {"src": "ID", "dst": "ID", "text": "letter, digit", "loop": 0.0, "shift": (0.75, 0)},
            {"src": "dead", "dst": "dead", "text": "any", "loop": 0.0, "shift": (0.2, 0)},
        ], start="S", size=21)
        good = Tape("count2", 1.85, 1.35, w=0.5, size=24)
        bad = Tape("2count", 1.85, -0.25, w=0.5, size=24)
        self.reveal(ident.group, good.group, bad.group)

        def tokens():
            self.play(*ident.light(["S"]), run_time=0.2)
            self.walk(ident, good, 0, "S", "ID", ("S", "ID", "letter"), run_time=0.25)
            for k in range(1, 6):
                self.walk(ident, good, k, "ID", "ID", ("ID", "ID", "letter, digit"), run_time=0.16)
            self.reveal(left("ACCEPT · identifier", 1.6, 0.72, 22, TEAL, bold=True))
            self.play(*ident.light(["ID"], False), *ident.light(["S"]), run_time=0.25)
            self.walk(ident, bad, 0, "S", "dead", ("S", "dead", "digit"), run_time=0.25)
            for k in range(1, 6):
                self.walk(ident, bad, k, "dead", "dead", ("dead", "dead", "any"), run_time=0.16)
            self.reveal(left("REJECT · stuck in dead", 1.6, -0.88, 22, RED, bold=True))

        self.cue("tr9", tokens, at_fraction=0.05)
        self.exam_card("card2", "One symbol per step, loops included. Judge only after the last symbol. Describe L by what each state means.")

    # ---------- 4 · NFA and epsilon ----------
    def nfa_intro(self):
        self.chapter(3)
        m = self.small_nfa()
        self.reveal(m.group)
        self.cue("n1", lambda: self.play(*m.pulse([("p0", "p0", "a,b"), ("p0", "p1", "a")]), run_time=0.5),
                 at_fraction=0.55)
        none = left("p1: no arrow on a", -3.6, -0.45, 22, RED)
        self.cue("n2", lambda: (self.play(*m.calm([("p0", "p0", "a,b"), ("p0", "p1", "a")]), run_time=0.3),
                                self.reveal(none)), at_fraction=0.05)
        clones = VGroup(
            left("Fork  →  clone yourself", 2.4, 1.6, 22, INK),
            left("No arrow  →  that clone vanishes", 2.4, 1.1, 22, INK),
            left("Any clone accepts  →  accept", 2.4, 0.6, 22, TEAL),
        )
        self.cue("n3", lambda: self.reveal(clones), at_fraction=0.1)
        self.keep_title()
        eps = Machine({"r0": (-4.6, 0.6, False), "r1": (-2.2, 0.6, False), "r2": (0.2, 0.6, True)}, [
            {"src": "r0", "dst": "r1", "text": "ε"}, {"src": "r1", "dst": "r2", "text": "a"},
        ], start="r0")
        tape = Tape("a", -4.0, -0.75)
        tele = left("ε arrow = free teleporter: no symbol is read", 1.6, 1.6, 22, GOLD, width=4.5)
        self.reveal(eps.group, tape.group)
        self.play(*eps.light(["r0"]), run_time=0.3)
        self.cue("n4", lambda: self.reveal(tele), at_fraction=0.4)
        self.predict("n5", "The marker takes the ε arrow. What happens to the read count?", y=-2.0)

        def move():
            self.play(*eps.pulse([("r0", "r1", "ε")]), run_time=0.4)
            self.play(*eps.light(["r0"], False), *eps.light(["r1"]), run_time=0.45)
            self.play(*eps.calm([("r0", "r1", "ε")]), run_time=0.2)
            self.reveal(left("← still 0: ε reads nothing", -1.8, -0.75, 22, GOLD))
            self.wait(0.8)
            self.walk(eps, tape, 0, "r1", "r2", ("r1", "r2", "a"))

        self.cue("n6", move, at_fraction=0.05)
        closures = VGroup(
            left("ECLOSE(r0) = { r0, r1 }", 1.6, 0.85, 24, TEAL, mono=True),
            left("ECLOSE(r1) = { r1 }", 1.6, 0.35, 24, INK, mono=True),
            left("ECLOSE(r2) = { r2 }", 1.6, -0.15, 24, INK, mono=True),
            left("the state itself is always in", 1.6, -0.6, 20, MUTED),
        )
        self.cue("n7", lambda: self.reveal(closures), at_fraction=0.35)
        formal = left("NFA  δ : Q × (Σ ∪ {ε}) → set of states    ·    DFA  δ : Q × Σ → one state",
                      -5.7, -1.2, 21, MUTED, mono=True, width=11.4)
        self.cue("n8", lambda: self.reveal(formal), at_fraction=0.1)
        self.exam_card("card3", "NFA: many, one or no arrows per symbol, plus free ε arrows. ε-closure always includes the state itself.")

    # ---------- 5 · NFA tracing ----------
    def nfa_trace(self):
        self.chapter(4)
        m = self.small_nfa()
        tape = Tape("aabb", -5.2, -1.0)
        self.reveal(m.group, tape.group)
        hist_x = 2.45
        title = left("SET OF CURRENT STATES", hist_x, 1.85, 20, TEAL, bold=True)
        rows = [left("start   { p0 }", hist_x, 1.35, 24, INK, mono=True)]

        def show_start():
            self.play(*m.light(["p0"]), run_time=0.3)
            self.reveal(title, rows[0])

        self.cue("s1", show_start, at_fraction=0.55)
        sets = [["p0", "p1"], ["p0", "p1"], ["p0", "p2"], ["p0", "p3"]]
        prev = ["p0"]
        moves = [
            [("p0", "p0", "a,b"), ("p0", "p1", "a")],
            [("p0", "p0", "a,b"), ("p0", "p1", "a")],
            [("p0", "p0", "a,b"), ("p1", "p2", "b")],
            [("p0", "p0", "a,b"), ("p2", "p3", "b")],
        ]

        def step(k):
            nonlocal prev
            self.play(*tape.focus(k), *m.pulse(moves[k]), run_time=0.4)
            gone = [s for s in prev if s not in sets[k]]
            self.play(*m.light(gone, False), *m.light(sets[k]), *tape.count(k + 1), run_time=0.45)
            self.play(*m.calm(moves[k]), *tape.used(k), run_time=0.2)
            text = "{ " + ", ".join(sets[k]) + " }"
            self.reveal(left(f"{'aabb'[k]}  →    {text}", hist_x, 1.35 - (k + 1) * 0.45, 24,
                             TEAL if k == 3 else INK, mono=True))
            prev = sets[k]

        self.cue("s2", lambda: step(0), at_fraction=0.2)
        self.cue("s3", lambda: step(1), at_fraction=0.35)
        self.predict("s4", "Set { p0, p1 }, next symbol b. What is the new set?", y=-2.0)

        def two():
            step(2)
            self.wait(0.6)
            step(3)

        self.cue("s5", two, at_fraction=0.05)
        self.cue("s6", lambda: self.reveal(
            left("p3 ∈ set  →  ACCEPT", 0.0, -0.95, 26, TEAL, bold=True),
            left("empty set  →  reject", 0.0, -1.38, 22, RED),
        ), at_fraction=0.2)
        recipe = note("With ε arrows:   start = ECLOSE(start)   →   each symbol:  move,  then ECLOSE",
                      0, -1.95, 12.2, 0.62, GOLD, 22)
        self.cue("s7", lambda: self.reveal(recipe), at_fraction=0.1, hold=0.8)
        self.clear_items(recipe)
        self.exam_card("card4", "Trace an NFA with a set: move on the symbol, then ε-close. Accept if ANY state in the final set accepts.")

    # ---------- 6 · equivalence ----------
    def equivalence(self):
        self.chapter(5)
        items = [("regex", "(a|b)*abb", TEAL), ("NFA", "4 states (p0–p3)", INK),
                 ("DFA", "4 states (q0–q3)", INK)]
        notes_ = [note(f"{a}\n{b}", -4.2 + i * 4.2, 1.15, 3.2, 1.05, c, 24) for i, (a, b, c) in enumerate(items)]
        arrows = [Arrow(at(-2.55 + i * 4.2, 1.15), at(-1.75 + i * 4.2, 1.15), buff=0, fill_color=EDGE, thickness=3)
                  for i in range(2)]
        back = Arrow(at(4.2, 0.55), at(-4.2, 0.55), buff=0, path_arc=-0.35, fill_color=EDGE, thickness=3)
        words = VGroup(centered("Thompson", -2.1, 1.85, 18, GOLD), centered("subset", 2.1, 1.85, 18, GOLD),
                       centered("read the language back", 0.0, -0.35, 18, GOLD))
        self.cue("e1", lambda: self.reveal(*notes_), at_fraction=0.3)
        self.cue("e2", lambda: self.reveal(*arrows, back, words), at_fraction=0.2)
        self.predict("e3", "Can an NFA accept a language that no DFA accepts?", y=-1.55)
        answer = left("No. Same power.  n NFA states  →  up to 2ⁿ DFA states (one per subset)", -5.7, -1.2,
                      24, TEAL, width=11.4)
        self.cue("e4", lambda: self.reveal(answer), at_fraction=0.05)
        self.exam_card("card5", "Regex = NFA = DFA in power. Thompson: regex → NFA. Subset: NFA → DFA (up to 2ⁿ states).")

    # ---------- 7 · Thompson ----------
    def thompson(self):
        self.chapter(6)
        lego = left("Each fragment: exactly one start, one accept. Fragments snap together like Lego.",
                    -5.7, 1.85, 22, MUTED, width=11.4)
        self.cue("t1", lambda: self.reveal(lego), at_fraction=0.2)
        base_e = Machine({"i": (-5.0, 0.8, False), "f": (-3.2, 0.8, True)},
                         [{"src": "i", "dst": "f", "text": "ε"}], start="i", r=0.32)
        base_a = Machine({"i": (-1.2, 0.8, False), "f": (0.6, 0.8, True)},
                         [{"src": "i", "dst": "f", "text": "a"}], start="i", r=0.32)
        captions = [centered("N(ε)", -4.1, 1.45, 22, GOLD), centered("N(a)", -0.3, 1.45, 22, GOLD)]
        self.cue("t2", lambda: self.reveal(base_e.group, base_a.group, *captions), at_fraction=0.1)
        self.keep_title()
        # union fragment with boxes
        ns, nt = box(1.8, 0.62, -2.9, 1.25, fill_color=PANEL, border=TEAL), box(1.8, 0.62, -2.9, -0.15,
                                                                               fill_color=PANEL, border=TEAL)
        union = Machine({"i": (-5.1, 0.55, False), "f": (-0.7, 0.55, True)}, [], start="i", r=0.3)
        u_edges = [Arrow(at(-4.82, 0.66), at(-3.82, 1.2), buff=0, fill_color=GOLD, thickness=3),
                   Arrow(at(-4.82, 0.44), at(-3.82, -0.1), buff=0, fill_color=GOLD, thickness=3),
                   Arrow(at(-1.98, 1.2), at(-0.98, 0.66), buff=0, fill_color=GOLD, thickness=3),
                   Arrow(at(-1.98, -0.1), at(-0.98, 0.44), buff=0, fill_color=GOLD, thickness=3)]
        u_words = [centered("N(s)", -2.9, 1.25, 22, TEAL), centered("N(t)", -2.9, -0.15, 22, TEAL),
                   centered("N(s | t)", -2.9, 2.0, 24, GOLD)]
        u_eps = [centered("ε", x, y, 20, GOLD) for x, y in ((-4.45, 1.12), (-4.45, -0.02), (-1.35, 1.12),
                                                            (-1.35, -0.02))]
        self.cue("t3", lambda: self.reveal(ns, nt, union.group, *u_edges, *u_words, *u_eps), at_fraction=0.1)
        # concatenation: merged middle state
        c_s = box(1.7, 0.62, 1.8, 1.25, fill_color=PANEL, border=TEAL)
        c_t = box(1.7, 0.62, 4.5, 1.25, fill_color=PANEL, border=TEAL)
        c_words = [centered("N(s)", 1.8, 1.25, 22, TEAL), centered("N(t)", 4.5, 1.25, 22, TEAL),
                   centered("N(st)", 3.15, 2.0, 24, GOLD)]
        self.reveal(c_s, c_t, *c_words)
        self.predict("t4", "How many new states does concatenation add?", y=-1.95)
        merged = Circle(radius=0.26, stroke_color=GOLD, stroke_width=3, fill_color=GOLD_BOX,
                        fill_opacity=1).move_to(at(3.15, 1.25))
        merged_note = centered("accept(s) = start(t): merged, no ε arrow", 3.15, 0.45, 20, GOLD)
        self.cue("t5", lambda: self.reveal(merged, merged_note), at_fraction=0.1)
        # star fragment
        st_box = box(1.8, 0.62, 3.15, -0.8, fill_color=PANEL, border=TEAL)
        star = Machine({"i": (0.95, -0.8, False), "f": (5.35, -0.8, True)}, [], start="i", r=0.27)
        s_edges = [Arrow(at(1.22, -0.8), at(2.25, -0.8), buff=0, fill_color=GOLD, thickness=3),
                   Arrow(at(4.05, -0.8), at(5.08, -0.8), buff=0, fill_color=GOLD, thickness=3),
                   Arrow(at(1.1, -0.57), at(5.2, -0.57), buff=0, path_arc=-0.75, fill_color=GOLD, thickness=3),
                   Arrow(at(4.0, -1.08), at(2.3, -1.08), buff=0, path_arc=-1.6, fill_color=GOLD, thickness=3)]
        s_words = [centered("N(s)", 3.15, -0.8, 22, TEAL), centered("skip (zero times)", 3.15, 0.0, 18, GOLD),
                   centered("repeat", 3.15, -1.85, 18, GOLD), centered("N(s*)", 0.95, -0.15, 22, GOLD)]
        self.cue("t6", lambda: self.reveal(st_box, star.group, *s_edges, *s_words), at_fraction=0.1)
        # build (a|b)*abb with the instructor's numbering 0–10
        self.keep_title()
        t = self.thompson_nfa(shift=(0.25, 0.0))
        regex = left("(a|b)*abb", 3.0, 1.9, 28, GOLD, mono=True, bold=True)
        self.reveal(regex)
        n, e = t.nodes, t.edges
        part1 = [n["0"], n["1"], n["2"], n["3"], e[("0", "1", "a")], e[("2", "3", "b")]]
        part2 = [n["4"], n["5"], e[("4", "0", "ε")], e[("4", "2", "ε")], e[("1", "5", "ε")], e[("3", "5", "ε")]]
        part3 = [n["6"], n["7"], t.start_arrow, e[("6", "4", "ε")], e[("5", "7", "ε")], e[("6", "7", "ε")],
                 e[("5", "4", "ε")]]
        part4 = [n["8"], n["9"], n["10"], e[("7", "8", "a")], e[("8", "9", "b")], e[("9", "10", "b")]]

        def build_inner():
            self.reveal(*part1)
            self.wait(1.2)
            self.reveal(*part2)

        self.cue("t7", build_inner, at_fraction=0.2)
        self.cue("t8", lambda: self.reveal(*part3), at_fraction=0.2)
        self.predict("t9", "Append abb. Which state starts the tail? How many new states?", y=-1.95)
        summary = left("11 states (0–10) · start 6 · accept only 10", 0.4, -0.85, 22, TEAL)
        self.cue("t10", lambda: (self.reveal(*part4), self.reveal(summary)), at_fraction=0.15)
        self.exam_card("card6", "Base: 2 states. Union and star: +2 states with ε arrows. Concatenation merges (+0). Star needs skip AND repeat.")

    # ---------- 8 · subset construction ----------
    def subset(self):
        self.chapter(7)
        t = self.thompson_nfa(scale=0.62, shift=(-2.1, 0.98), size=30, edge_size=31)
        self.reveal(t.group)
        nx = 1.55
        idea = left("DFA state = the SET of NFA states\nthe clones could be on", nx, 1.75, 21, MUTED)
        self.cue("c1", lambda: self.reveal(idea), at_fraction=0.3)
        tools = VGroup(left("ECLOSE(T): reach by ε only", nx, 0.95, 21, TEAL),
                       left("move(T, x): one x arrow", nx, 0.5, 21, GOLD))
        self.cue("c2", lambda: self.reveal(tools), at_fraction=0.1)
        # table skeleton
        cols = [(-5.35, 1.0), (-2.75, 4.2), (1.15, 3.6), (4.75, 3.6)]
        hy, rh = -0.08, 0.39

        def grid(value, r, c, color=INK, size=20):
            x, w = cols[c]
            return cell(value, x, hy - r * rh, w, rh, color, size)

        header = [grid(h, 0, i, MUTED) for i, h in enumerate(["DFA", "NFA set", "a: move → state", "b: move → state"])]
        self.reveal(*header)
        self.predict("c3", "Is the DFA start state just { 6 }?", y=-2.0)
        self.clear_items(idea, tools)
        A = ["0", "2", "4", "6", "7"]
        A_note = left("ECLOSE(6) = {0,2,4,6,7} = A", nx, 1.75, 21, TEAL, mono=True)

        def start():
            self.play(*t.light(["6"]), run_time=0.3)
            self.play(*t.pulse([("6", "4", "ε"), ("6", "7", "ε")], TEAL), run_time=0.35)
            self.play(*t.light(["4", "7"]), run_time=0.35)
            self.play(*t.pulse([("4", "0", "ε"), ("4", "2", "ε")], TEAL), run_time=0.35)
            self.play(*t.light(["0", "2"]), run_time=0.35)
            self.play(*t.calm([("6", "4", "ε"), ("6", "7", "ε"), ("4", "0", "ε"), ("4", "2", "ε")]), run_time=0.2)
            self.reveal(A_note)
            self.copy(A_note, VGroup(grid("→ A", 1, 0, TEAL), grid("{0,2,4,6,7}", 1, 1, TEAL)))

        self.cue("c4", start, at_fraction=0.2)
        move_note = left("move(A, a) = {1, 8}", nx, 1.3, 21, GOLD, mono=True)

        def move_a():
            self.play(*t.pulse([("0", "1", "a"), ("7", "8", "a")]), run_time=0.4)
            self.play(*t.mark(["1", "8"]), run_time=0.35)
            self.reveal(move_note)

        self.cue("c5", move_a, at_fraction=0.35)
        B = ["0", "1", "2", "4", "5", "7", "8"]
        B_note = left("ECLOSE({1,8}) = {0,1,2,4,5,7,8} = B", nx, 0.85, 19, TEAL, mono=True, width=4.6)

        def close_a():
            self.play(*t.calm([("0", "1", "a"), ("7", "8", "a")]), *t.light(A, False), run_time=0.3)
            self.play(*t.light(["1", "8"]), run_time=0.3)
            eps = [("1", "5", "ε"), ("5", "4", "ε"), ("5", "7", "ε"), ("4", "0", "ε"), ("4", "2", "ε")]
            self.play(*t.pulse(eps, TEAL), run_time=0.4)
            self.play(*t.light(["5", "4", "7", "0", "2"]), run_time=0.4)
            self.play(*t.calm(eps), run_time=0.2)
            self.reveal(B_note)
            self.copy(B_note, grid("{1,8} → B", 1, 2, TEAL))

        self.cue("c6", close_a, at_fraction=0.15)
        self.clear_items(move_note, B_note, A_note)
        self.play(*t.light(B, False), *t.mark(["1", "8"], MUTED), run_time=0.3)
        self.play(*t.light(A), run_time=0.3)
        self.predict("c7", "A on b: what is the move set? Is its closure new?", y=-2.0)
        C_note = left("move(A, b) = {3}\nECLOSE({3}) = {0,2,3,4,5,7} = C", nx, 1.45, 19, TEAL, mono=True, width=4.6)

        def move_b():
            self.play(*t.pulse([("2", "3", "b")]), run_time=0.4)
            self.play(*t.light(A, False), *t.light(["3"]), run_time=0.35)
            self.play(*t.light(["5", "4", "7", "0", "2"]), *t.calm([("2", "3", "b")]), run_time=0.4)
            self.reveal(C_note)
            self.copy(C_note, grid("{3} → C", 1, 3, TEAL))

        self.cue("c8", move_b, at_fraction=0.1)
        self.play(*t.light(["3", "5", "4", "7", "0", "2"], False), run_time=0.3)
        self.clear_items(C_note)
        rows = [
            ("B", "{0,1,2,4,5,7,8}", "{1,8} → B", "{3,9} → D"),
            ("C", "{0,2,3,4,5,7}", "{1,8} → B", "{3} → C"),
            ("D", "{0,2,3,4,5,7,9}", "{1,8} → B", "{3,10} → E"),
            ("+ E", "{0,2,3,4,5,7,10}", "{1,8} → B", "{3} → C"),
        ]
        row_items = []

        def add_row(i, color=INK):
            items = [grid(v, i + 2, c, TEAL if (c == 0 and v.startswith("+")) else color) for c, v in enumerate(rows[i])]
            row_items.append(items)
            self.reveal(*items, run_time=0.4)

        self.cue("c9", lambda: add_row(0), at_fraction=0.3)

        def cd():
            add_row(1)
            self.wait(1.4)
            add_row(2)
            self.play(*t.light(["10"]), run_time=0.3)

        self.cue("c10", cd, at_fraction=0.05)

        def e_row():
            add_row(3)
            self.play(*t.light(["10"], False), run_time=0.2)

        self.cue("c11", e_row, at_fraction=0.05)
        # her layout: the finished table moves up; the diagram goes away
        self.clear_items(t.group)
        table_items = [it for it in self.scene_items[1:]]
        self.play(*(it.animate.shift(np.array([0.0, 2.05, 0.0])) for it in table_items), run_time=0.6)
        layout = VGroup(
            left("→ start row     + accepting row (contains NFA accept 10)", -5.7, -0.5, 22, MUTED),
            left("Her names: a set is written by its digits, e.g. 0124.  Empty move → ∅ dead state, loops on a, b.",
                 -5.7, -1.0, 22, GOLD, width=11.5),
        )
        self.cue("c12", lambda: self.reveal(layout), at_fraction=0.1)
        self.exam_card("card7", "Start = ECLOSE(start). Entry = ECLOSE(move(T, x)). + on every set holding an NFA accept. Empty → ∅.")

    # ---------- 9 · minimization ----------
    def minimize(self):
        self.chapter(8)
        cols = [(-5.4, 1.1), (-4.25, 1.2), (-3.05, 1.2)]
        def g(value, r, c, color=INK):
            x, w = cols[c]
            return cell(value, x, 1.85 - r * 0.46, w, 0.46, color, 22)
        data = [("→ A", "B", "C"), ("B", "B", "D"), ("C", "B", "C"), ("D", "B", "E"), ("+ E", "B", "C")]
        table = [g(h, 0, i, MUTED) for i, h in enumerate(["state", "a", "b"])]
        table += [g(v, r + 1, c, TEAL if v == "+ E" else INK) for r, row in enumerate(data) for c, v in enumerate(row)]
        twins = left("Twins: same answer for every rest of input → merge\n(two rooms that behave the same)",
                     -2.0, 1.55, 22, MUTED)
        self.reveal(*table)
        self.cue("m1", lambda: self.reveal(twins), at_fraction=0.3)
        self.clear_items(twins)
        px = -2.0
        p0 = left("Pass 0:   { A, B, C, D }   { E }", px, 1.85, 24, INK, mono=True)
        self.cue("m2", lambda: self.reveal(p0), at_fraction=0.1)
        pats = VGroup(
            left("A → (big, big)   B → (big, big)   C → (big, big)", px, 1.35, 21, MUTED, mono=True, width=8.1),
            left("D → (big, E's group)", px, 0.92, 21, GOLD, mono=True),
        )
        self.cue("m3", lambda: self.reveal(pats), at_fraction=0.25)
        self.predict("m4", "Which state must split off?", y=-1.95)
        p1 = left("Pass 1:   { A, B, C }   { D }   { E }", px, 0.35, 24, INK, mono=True)
        pats1 = left("A → (ABC, ABC)   C → (ABC, ABC)   B → (ABC, D)", px, -0.1, 21, GOLD, mono=True, width=8.1)
        self.cue("m5", lambda: (self.reveal(p1), self.reveal(pats1)), at_fraction=0.05)
        self.predict("m6", "B splits off. A and C: split, or stay together?", y=-1.95)
        p2 = left("Pass 2:   { A, C }   { B }   { D }   { E }", px, -0.6, 24, INK, mono=True, width=8.1)
        stable = left("A → (B, AC)   C → (B, AC)   identical → no split, stop", px, -1.05, 21, TEAL, mono=True,
                      width=8.1)
        self.cue("m7", lambda: self.reveal(p2, stable), at_fraction=0.2)
        self.keep_title()
        m = self.abb_dfa(names=("AC", "B", "D", "E"), size=22)
        legend = left("AC = q0    B = q1    D = q2    E = q3    (the DFA traced in chapter 3)", -5.6, -1.4, 22,
                      GOLD, width=11.2)
        self.cue("m8", lambda: (self.reveal(m.group), self.reveal(legend)), at_fraction=0.1)
        self.clear_items(legend)
        self.exam_card("card8", "First split accepting / non-accepting. Split by target GROUP, not target state. Repeat until stable, then merge.")

    # ---------- 10 · scanner ----------
    def scanner(self):
        self.chapter(9)
        m = Machine({"START": (-5.0, 0.35, False), "ID": (-2.3, 1.55, True), "NUM": (-2.3, 0.45, True),
                     "GT": (-2.3, -0.65, True), "GE": (-0.2, -0.65, True)}, [
            {"src": "START", "dst": "ID", "text": "letter"},
            {"src": "START", "dst": "NUM", "text": "digit"},
            {"src": "START", "dst": "GT", "text": ">", "side": -1},
            {"src": "GT", "dst": "GE", "text": "="},
            {"src": "ID", "dst": "ID", "text": "letter|digit", "loop": 0.0, "shift": (0.8, 0)},
            {"src": "NUM", "dst": "NUM", "text": "digit", "loop": 0.0, "shift": (0.35, 0)},
            {"src": "START", "dst": "START", "text": "space", "loop": -PI / 2},
        ], start="START", size=19, r=0.42)
        self.cue("sc1", lambda: self.reveal(m.group), at_fraction=0.1)
        munch = left("Maximal munch: longest match wins\nint8 = one ID   ·   >= = one token", 1.3, 1.6, 21, GOLD)
        self.cue("sc2", lambda: self.reveal(munch), at_fraction=0.1)
        tape = Tape("count>=10", 1.3, 0.45, w=0.5, size=22, counter=False)
        out_title = left("EMITTED", 1.3, -0.35, 20, TEAL, bold=True)
        self.reveal(tape.group, out_title)

        def read_id():
            self.play(*m.light(["START"]), run_time=0.2)
            self.play(*tape.focus(0), *m.pulse([("START", "ID", "letter")]), run_time=0.3)
            self.play(*m.light(["START"], False), *m.light(["ID"]), *tape.used(0), run_time=0.3)
            for k in range(1, 5):
                self.play(*tape.focus(k), run_time=0.15)
                self.play(*tape.used(k), run_time=0.12)
            self.play(*m.calm([("START", "ID", "letter")]), *tape.focus(5), run_time=0.3)
            self.reveal(left("ID(count)", 2.6, -0.35, 22, INK, mono=True))

        self.cue("sc3", read_id, at_fraction=0.2)
        retract = left("retract: '>' is left unread", 1.3, -0.85, 20, GOLD)

        def to_gt():
            self.reveal(retract)
            self.play(*m.light(["ID"], False), *m.light(["START"]), run_time=0.3)
            self.play(*m.pulse([("START", "GT", ">")]), run_time=0.3)
            self.play(*m.light(["START"], False), *m.light(["GT"]), *tape.used(5), run_time=0.3)
            self.play(*m.calm([("START", "GT", ">")]), *tape.focus(6), run_time=0.3)

        self.cue("sc4", to_gt, at_fraction=0.3)
        self.predict("sc5", "In GT, the next character is '='. Emit GT now, or keep going?", y=-1.95)

        def finish():
            self.play(*m.pulse([("GT", "GE", "=")]), run_time=0.3)
            self.play(*m.light(["GT"], False), *m.light(["GE"]), *tape.used(6), run_time=0.3)
            self.reveal(left("GE", 4.35, -0.35, 22, INK, mono=True))
            self.play(*m.calm([("GT", "GE", "=")]), *m.light(["GE"], False), run_time=0.2)
            for k in (7, 8):
                self.play(*tape.focus(k), run_time=0.15)
                self.play(*tape.used(k), run_time=0.12)
            self.reveal(left("NUM(10)", 5.0, -0.35, 22, INK, mono=True))
            self.reveal(left("count>1:  GT sees '1' → emit GT, retract '1'", 1.3, -1.3, 20, MUTED, width=4.8))

        self.cue("sc6", finish, at_fraction=0.1)
        self.keep_title()
        code = VGroup(
            box(7.2, 3.6, -2.2, 0.35, fill_color=PANEL),
            left("switch (state):\n  case START:  if letter: state = IN_ID\n"
                 "               elif c == '>': state = SEEN_GT\n"
                 "  case IN_ID:  if letter or digit: consume()\n"
                 "               else: emit(ID); state = START\n"
                 "  case SEEN_GT: if c == '=': consume(); emit(GE)\n"
                 "                else: emit(GT)   // retract",
                 -5.6, 0.35, 19, INK, mono=True, width=6.8),
        )
        rules = left("each state → a case\naccepting branch → emit(...)\nretract = do not consume",
                     1.9, 0.6, 22, GOLD)
        self.cue("sc7", lambda: self.reveal(code, rules), at_fraction=0.1)
        self.exam_card("card9", "One combined DFA, shared START. Longest match wins. On over-read: emit, then retract. Each state → a case.")

    # ---------- 11 · Contest 1 Q2 ----------
    def contest(self):
        self.chapter(10)
        nfa = self.contest_nfa(scale=0.8, shift=(-0.9, 0.7))
        self.reveal(nfa.group)
        cols = [(-1.0, 1.2), (0.25, 1.3), (2.35, 2.9)]

        def g(value, r, c, color=INK, y0=1.85):
            x, w = cols[c]
            return cell(value, x, y0 - r * 0.42, w, 0.42, color, 21)

        head = [g(h, 0, i, MUTED) for i, h in enumerate(["state", "a", "ε-closure"])]
        names = [g(v, r + 1, 0, INK) for r, v in enumerate(["– q1", "q2", "q3", "+ q4"])]
        moves = [g(v, r + 1, 1, GOLD if v != "–" else INK) for r, v in enumerate(["–", "q3", "q4", "–"])]
        title = left("NFA transition table", -1.6, 2.2, 18, TEAL, bold=True)
        self.cue("k1", lambda: (self.reveal(title, *head, *names), self.play(
            *nfa.pulse([("q2", "q3", "a"), ("q3", "q4", "a")]), run_time=0.4), self.reveal(*moves)), at_fraction=0.2)
        closes = [g(v, r + 1, 2, TEAL) for r, v in enumerate(["q1, q2, q3, q4", "q2, q4", "q2, q3, q4", "q4"])]

        def close_all():
            self.play(*nfa.calm([("q2", "q3", "a"), ("q3", "q4", "a")]), run_time=0.2)
            for k, c in enumerate(closes):
                self.reveal(c, run_time=0.3)
                self.wait(1.2 if k < 3 else 0.3)

        self.cue("k2", close_all, at_fraction=0.08)
        self.predict("k3", "What is the DFA start state? Is it accepting?", y=-2.0)
        dcols = [(4.6, 1.3), (5.6, 0.75)]

        def d(value, r, c, color=INK):
            x, w = dcols[c]
            return cell(value, x, 1.85 - r * 0.42, w, 0.42, color, 21)

        dtitle = left("DFA", 3.95, 2.2, 18, TEAL, bold=True)
        dhead = [d("States", 0, 0, MUTED), d("a", 0, 1, MUTED)]
        row1 = d("– + 1234", 1, 0, TEAL)
        self.cue("k4", lambda: (self.reveal(dtitle, *dhead), self.copy(closes[0], row1)), at_fraction=0.15)
        r1a = d("234", 1, 1, TEAL)

        def k5():
            self.play(*nfa.light(["q1", "q2", "q3", "q4"]), run_time=0.3)
            self.play(*nfa.pulse([("q2", "q3", "a"), ("q3", "q4", "a")]), run_time=0.4)
            self.reveal(left("move(1234, a) = {q3, q4}\nECLOSE → {q2, q3, q4}", 3.95, 0.55, 18, GOLD, width=2.2))
            self.copy(closes[2], r1a)
            self.play(*nfa.calm([("q2", "q3", "a"), ("q3", "q4", "a")]), *nfa.light(["q1"], False), run_time=0.3)

        self.cue("k5", k5, at_fraction=0.15)
        row2 = [d("+ 234", 2, 0, TEAL), d("234", 2, 1, TEAL)]
        self.cue("k6", lambda: self.reveal(*row2), at_fraction=0.3)
        self.play(*nfa.light(["q2", "q3", "q4"], False), run_time=0.2)
        dfa = Machine({"1234": (-4.9, -1.3, True), "234": (-2.8, -1.3, True)}, [
            {"src": "1234", "dst": "234", "text": "a"},
            {"src": "234", "dst": "234", "text": "a", "loop": 0.0},
        ], start="1234", size=18, r=0.34)
        self.reveal(dfa.group)
        self.predict("k7", "Which strings does this DFA accept? The start state accepts.", cx=2.5, w=7.2, y=-1.25)
        answer = VGroup(
            left("L = { ε, a, aa, aaa, … }: all strings of a's, ε included", -1.2, -0.95, 22, TEAL, width=7.2),
            left("Regex:  a*   (not a⁺: ε is accepted)", -1.2, -1.55, 24, GOLD, mono=True),
        )
        self.cue("k8", lambda: self.reveal(answer), at_fraction=0.1)
        self.cue("k9", hold=1.5)

    # ---------- 12 · recap ----------
    def recap(self):
        self.chapter(11)
        lines = [
            ("DFA", "one arrow per symbol · judge after the last symbol · missing → dead"),
            ("NFA", "trace a SET · move, then ε-close · accept if ANY state accepts"),
            ("Thompson", "base 2 · union/star +2 with ε · concat merges"),
            ("Subset", "start = ECLOSE(start) · + if it holds an accept · ∅ dead state"),
            ("Minimize", "accepting vs non-accepting · split by groups · until stable"),
            ("Scanner", "longest match · emit, then retract · state → case"),
        ]
        items = []
        for i, (head, body) in enumerate(lines):
            y = 1.85 - i * 0.68
            items.append(left(head, -5.7, y, 24, TEAL, bold=True))
            items.append(left(body, -3.5, y, 22, INK, width=9.4))
        self.cue("r1", lambda: self.reveal(*items[:6]), at_fraction=0.05)
        self.cue("r2", lambda: self.reveal(*items[6:]), at_fraction=0.05, hold=2.0)
