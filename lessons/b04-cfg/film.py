"""Block 04 · CFG, ambiguity and PDA, rendered with ManimGL and the local Kokoro Heart voice.

From the project root (draft, then final):
    mkdir -p render-output/b04
    CD_B04_TIMELINE=render-output/b04/timeline.json CD_VOICE_CACHE=render-output/b04/voice \
      PYTHONDONTWRITEBYTECODE=1 .venv/bin/manimgl lessons/b04-cfg/film.py B04Film \
      -w -q -l --fps 15 --video_dir render-output/b04 --file_name draft
    (final: replace "-l --fps 15" with "--hd --fps 30" and --file_name lesson-raw)

The timeline JSON holds chapter start times; a chapters.ffmeta file is written beside it.
Package (audio loudness-normalised, video copied, fast-start):
    ffmpeg -i render-output/b04/lesson-raw.mp4 -i render-output/b04/chapters.ffmeta \
      -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v copy \
      -af loudnorm=I=-14:TP=-1.5:LRA=7 -c:a aac -b:a 160k -ar 48000 \
      -movflags +faststart lessons/b04-cfg/video/lesson.mp4

Machinery and palette are copied from lessons/b02-automata/film.py (the accepted film).
Every derivation, tree count, CNF result and PDA trace on screen was checked with a
throwaway script first (see blueprint.md). Stack top is written on the RIGHT, as in the
instructor's own LL(1) and LR traces.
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
TEAL_FILL = "#2A6F63"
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
# Symbols are spelled out for Heart; the board shows the exam notation.
SPEECH = {
    # 1 · hook and recap
    "hook": "Two real questions from your Contest 1 paper, worth nine of fifteen marks. Question one: prove this grammar is ambiguous. Question three: build a pushdown automaton from this grammar.",
    "hook2": "By the end, you will write both answers in full. We start from zero.",
    "recap1": "One idea from earlier blocks. A D F A has a fixed number of states and no other memory. Now look at a to the n, b to the n: some a's, then exactly as many b's.",
    "recap2": "Pause. Can a D F A check that the counts match, for every n?",
    "recap3": "No. With k states it cannot count past k. We need rules that nest, a grammar, and a machine with a stack, a P D A.",
    # 2 · grammar
    "g1": "A grammar is a set of replacement rules. S may be replaced by a S b, or by a b. The bar means or.",
    "g2": "Start from S and replace it by a b. No S is left, so we have made the string a b.",
    "g3": "Or wrap first: S becomes a S b, then the middle S becomes a b. That gives a a b b.",
    "g4": "Pause. Wrap twice, then finish. What string do you get?",
    "g5": "a a a b b b. Every wrap adds one a and one b, so the counts always match.",
    "g6": "Now the contest grammar. Every grammar has four parts. V, the non-terminals: S, X and Y, placeholders still to be replaced.",
    "g7": "T, the terminals: a and b, the symbols of the final string. In a compiler, they are the lexer's tokens.",
    "g8": "P, the productions: each bar starts a new one, so there are five. And S, the start symbol. One non-terminal on every left side: that is what context free means.",
    "g9": "The language is every terminal string you can derive from S. X makes a's, Y makes b's, so L is a plus b plus.",
    "g10": "A form with non-terminals, like X X Y, is a sentential form. Only an all-terminal string is a sentence of the language.",
    "card1": "Exam card. The four-tuple, every production listed separately, and the language as a set.",
    # 3 · derivations
    "d1": "Derive a a b. Each double arrow replaces exactly one non-terminal. S becomes X Y, then X becomes X X.",
    "d2": "X X Y has three non-terminals. A leftmost derivation always replaces the first one.",
    "d3": "Pause. The first X becomes a. What is the next form?",
    "d4": "a X Y. Then a a Y, then a a b. Every step replaced the leftmost non-terminal.",
    "d5": "A rightmost derivation always replaces the last one. From X Y it expands Y first: X b, then X X b, X a b, a a b.",
    "d6": "Top-down L L parsers build the leftmost derivation. Bottom-up L R parsers build the rightmost one, in reverse.",
    "card2": "Exam card. One non-terminal per step: leftmost takes the first, rightmost the last. Write the rule beside each row.",
    # 4 · parse trees
    "t1": "A parse tree is the picture of a derivation. The root is S. S becomes X Y, so S gets children X and Y, in order.",
    "t2": "X becomes X X. Each of those becomes a, and Y becomes b. The leaves, left to right, spell a a b: the yield.",
    "t3": "The rightmost derivation expands Y first, but Y lands in exactly the same place.",
    "t4": "Pause. Two derivations of a a b. Is the grammar ambiguous?",
    "t5": "No. Both give this one tree. A tree forgets the order, and a different order is not ambiguity.",
    "card3": "Exam card. Root S, children in rule order, and the yield must spell the string.",
    # 5 · ambiguity
    "a1": "Why care? With E goes to E plus E, or E times E, or i d, the string i d plus i d times i d has two trees.",
    "a2": "With two, three and four, one tree gives fourteen and the other gives twenty. One string, two meanings. A compiler must never guess.",
    "a3": "So a grammar is ambiguous if one string has two different parse trees, or equivalently, two different leftmost derivations.",
    "a4": "For the contest grammar, the string must use X goes to X X twice, so that it can group two ways.",
    "a5": "Pause. Which is the shortest string with two trees?",
    "a6": "a a a b. Three X's group as X X then X, or X then X X. Two X's group only one way.",
    "a7": "Leftmost derivation one: S, X Y, X X Y, then split the first X again: X X X Y. Then a, a, a, and b.",
    "a8": "Derivation two: S, X Y, X X Y, but now the first X becomes a at once.",
    "a9": "Pause. The leftmost X splits. What is the next form?",
    "a10": "a X X Y, then a a X Y, a a a Y, a a a b. Both are leftmost, both end in a a a b, and they differ at row three.",
    "a11": "Draw both trees over the same leaves. In tree one the left X splits. In tree two the right X splits.",
    "a12": "Same yield, different trees. Since a a a b has two distinct parse trees, the grammar is ambiguous.",
    "card4": "Exam card. Witness, two leftmost derivations, two trees, and one sentence of conclusion.",
    # 6 · removing ambiguity
    "r1": "To remove the ambiguity, give each precedence level its own non-terminal: E for plus, T for times, F for brackets and i d.",
    "r2": "Lower precedence near the start symbol, higher precedence deeper. Deeper in the tree means done first.",
    "r3": "Now i d plus i d times i d has one tree. Plus comes from E goes to E plus T at the top; times is made inside T.",
    "r4": "Pause. Which operator is applied first?",
    "r5": "Times. It sits deeper, so two plus three times four is fourteen.",
    "r6": "Associativity. E goes to E minus T recurses on the left, so eight minus three minus two is eight minus three, then minus two: three.",
    "r7": "Power is right associative, so its recursion is on the right. Two to the three to the two is five hundred and twelve.",
    "r8": "The same idea fixes the contest grammar: X goes to a X or a. Same language, one tree per string.",
    "r9": "Third source: the dangling else. In if, then if, then, else, which if owns the else?",
    "r10": "Her fix: matched and unmatched statements. Only a matched statement may sit before else, so each else goes to the nearest unmatched if.",
    "card5": "Exam card. One level per precedence. Left recursion for left associative, right for right. Matched and unmatched for if else.",
    # 7 · left recursion
    "l1": "The fixed grammar has a new problem. A top-down parser for E goes to E plus T calls E again before reading anything, forever. That is left recursion.",
    "l2": "The rule makes one beta, then any number of alphas.",
    "l3": "So A goes to beta A prime, and A prime goes to alpha A prime, or epsilon.",
    "l4": "Pause. For E goes to E plus T, or T, what is the E prime rule?",
    "l5": "E prime goes to plus T E prime, or epsilon. Never drop the epsilon.",
    "l6": "Indirect recursion takes a few steps. Substitute the earlier rules first, then use the same formula.",
    "l7": "Left factoring. These if rules share a prefix, so one token of lookahead cannot choose.",
    "l8": "Pull out the longest common prefix and decide after it, like two bus routes that share the first stops.",
    "card6": "Exam card. Name alpha and beta, keep the epsilon, and factor the longest prefix.",
    # 8 · CNF
    "c1": "Chomsky Normal Form: every rule is two non-terminals, or one terminal.",
    "c2": "Pause. Which rule is not in C N F?",
    "c3": "A goes to a B. It mixes a terminal with a non-terminal.",
    "c4": "Her five steps, in order: lambda rules, unit rules, useless symbols, isolate terminals, binarize.",
    "c5": "Step one. X goes to lambda, so X is nullable. Every rule with X gets a copy without it: S gains a and b.",
    "c6": "Step two. A unit rule only renames. S reaches A and B, so S collects their real right sides.",
    "c7": "Step three. Drop symbols that never finish or are never reached, with every rule that uses them.",
    "c8": "Steps four and five, on the question three grammar. A goes to open, B goes to close, so S becomes A S B S, or A B.",
    "c9": "Cut into pairs: S goes to A X, X goes to S Y, Y goes to B S. Every rule now fits.",
    "card7": "Exam card. Lambda, unit, useless, isolate, binarize. Then check every rule.",
    # 9 · statements
    "s1": "Real languages use the same tools: one level per precedence, with power right recursive.",
    "s2": "Boolean expressions stack the same way, with and below or. So and binds tighter.",
    "s3": "Statements reuse matched and unmatched. A program is a list of statements.",
    "s4": "A leftmost derivation turns a while statement into the lexer's tokens.",
    "card8": "Exam card. One block per construct, precedence levels, matched and unmatched, tokens as terminals.",
    # 10 · PDA
    "p1": "Now the machine. A pushdown automaton is an N F A plus one stack, like a stack of plates: only the top can be seen, taken or added.",
    "p2": "Seven parts. The new ones are gamma, the stack alphabet, and Z zero, the bottom marker.",
    "p3": "A label reads: input, pop, slash, push. This one reads a, pops Z zero, and pushes a on top.",
    "p4": "For a to the n b to the n: q zero pushes an a for each a. Each b pops an a. When Z zero shows again, it moves to q two and accepts.",
    "p5": "Trace with instantaneous descriptions: state, unread input, stack, with the top on the right, as in her traces.",
    "p6": "Start: q zero, a a b b, Z zero. Read a and push: Z zero a.",
    "p7": "Pause. Read the second a. What is the stack?",
    "p8": "Z zero a a. Each b pops one a, then the epsilon move goes to q two. Input finished, accepting state: accept.",
    "p9": "The Notebook writes the top on the left. Either is fine, but say which.",
    "card9": "Exam card. Seven-tuple, push per a, pop per b, one I D per move, and state where the top is.",
    # 11 · acceptance
    "f1": "Two ways to accept. By final state: input finished, accepting state. The stack does not matter.",
    "f2": "By empty stack: input finished and stack empty. Here the last move pops Z zero.",
    "f3": "Pause. Final state mode, input finished, accepting state, Z zero still there. Accept?",
    "f4": "Yes. The two modes have equal power. But a nondeterministic P D A is more powerful than a deterministic one.",
    "card10": "Exam card. Equal power for the two modes. Nondeterminism adds power. Always write your acceptance condition.",
    # 12 · Contest 1 Q3
    "q1": "Back to question three. Read the language first. There is no epsilon rule, so every S makes at least one pair.",
    "q2": "Pause. Is open, close, open, close in the language?",
    "q3": "No. The inner S of open S close S is never empty. A plain bracket counter would be wrong.",
    "q4": "Build from the grammar. One state. For each production, an epsilon move that pops S and pushes the right side. For each terminal, a match move.",
    "q5": "Four moves. Start with S on the stack and accept by empty stack.",
    "q6": "Trace open, open, close, close, open, close. Expand S with the first rule, open bracket on top.",
    "q7": "Pause. With the top on the right, how is the stack written?",
    "q8": "S, close, S, open. It reads backwards, like E prime T in her L L traces.",
    "q9": "Match the open bracket. The inner S must make just one pair, so choose S goes to open close.",
    "q10": "Match, match, match, expand, match, match. Input finished, stack empty: accept.",
    "q11": "Full marks: tuple and mode, expand moves, match moves, and a trace.",
    "card11": "Exam card. Build from the grammar, not from the look of the strings.",
    # 13 · recap
    "z1": "To recap. Four parts. One non-terminal per step. A tree forgets order. Ambiguity is one string with two trees.",
    "z2": "Fix it with levels, recursion direction, and matched and unmatched. C N F: lambda, unit, useless, isolate, binarize.",
    "z3": "A P D A is an N F A with a stack. From a grammar: expand, match, empty stack. Now try the paper question.",
}

CHAPTERS = (
    ("By the end: Contest 1 Q1 and Q3", 1),
    ("A grammar is a set of replacement rules", 3),
    ("Leftmost and rightmost derivations", 7),
    ("Parse trees", 11),
    ("Ambiguity: Contest 1 Q1", 14),
    ("Removing ambiguity", 21),
    ("Left recursion and left factoring", 27),
    ("Simplify, then Chomsky Normal Form", 32),
    ("Grammars for real statements", 38),
    ("PDA: an NFA plus a stack", 42),
    ("Final state vs empty stack", 46),
    ("CFG → PDA: Contest 1 Q3", 48),
    ("What to write in the exam", 54),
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




def mono(value, x, y, size, color=INK, *, bold=False, width=None):
    """Left-aligned monospace text (sentential forms, rules, IDs)."""
    return left(value, x, y, size, color, mono=True, bold=bold, width=width)


def tint(text, indices, color):
    """Colour single glyphs of a Text (spaces are not glyphs)."""
    for k in indices:
        text[k].set_fill(color)
    return text


class Tree:
    """Parse tree from a nested spec: ("S", ("X", "a"), ("Y", "b")); a string is a leaf.

    Nodes are laid out with leaves evenly spaced; leaves_bottom puts every leaf on the last row
    so two trees for the same string line up over the same leaves.
    """

    def __init__(self, spec, x, y, *, dx=0.8, dy=0.7, size=28, leaves_bottom=False):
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
        deepest = max(self.depth)
        width = (count[0] - 1) * dx
        self.points = []
        for i, rx in enumerate(raw):
            d = deepest if (leaves_bottom and self.leaf[i]) else self.depth[i]
            self.points.append(at(x - width / 2 + rx, y - d * dy))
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
        order = [0]
        stack = [0]
        while stack:
            i = stack.pop(0)
            if self.kids[i]:
                out.append(VGroup(*[self.edges[k] for k in self.kids[i]], *[self.nodes[k] for k in self.kids[i]]))
                inner = [k for k in self.kids[i] if self.kids[k]]
                stack = inner + stack
                order.append(i)
        return out

    def leaves(self):
        return [self.nodes[i] for i in range(len(self.labels)) if self.leaf[i]]


def stack_strip(symbols, x, y, *, w=0.5, size=24, label_top=True):
    """Stack tiles left to right, bottom first; the top is the right-most tile (her convention)."""
    parts = [left("bottom", x - 1.05, y, 18, MUTED)]
    if not symbols:
        parts.append(left("empty", x, y, 22, TEAL, mono=True))
    for i, s in enumerate(symbols):
        last = i == len(symbols) - 1
        parts.append(cell(s, x + w / 2 + i * w, y, w, 0.5, GOLD if last else INK, size))
    if symbols and label_top:
        parts.append(centered("top", x + w / 2 + (len(symbols) - 1) * w, y + 0.43, 17, GOLD))
    return VGroup(*parts)


class B04Film(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.scene_items = []
        self.chapters = []
        self.add(
            left("COMPILER DESIGN  /  BLOCK 04  /  CFG, AMBIGUITY AND PDA", -6.22, 3.54, 23, TEAL, bold=True),
            Line(at(-6.23, 2.50), at(6.23, 2.50), stroke_color=LINE, stroke_width=2),
            box(12.50, 4.70, 0, 0.02, fill_color=SURFACE),
            box(12.50, 1.16, 0, -3.02, fill_color=PANEL),
        )
        self.load_voice()
        self.hook()
        self.grammar()
        self.derivations()
        self.trees()
        self.ambiguity()
        self.fixes()
        self.left_recursion()
        self.cnf()
        self.statements()
        self.pda()
        self.acceptance()
        self.contest_q3()
        self.recap()
        self.wait(1.0)
        duration = round(self.get_time(), 3)
        if timeline := os.environ.get("CD_B04_TIMELINE"):
            path = Path(timeline)
            path.write_text(json.dumps({"chapters": self.chapters, "duration": duration}, indent=2) + "\n",
                            encoding="utf-8")
            ends = [c["time"] for c in self.chapters[1:]] + [duration]
            with path.with_name("chapters.ffmeta").open("w", encoding="utf-8") as meta:
                print(";FFMETADATA1\ntitle=CFG, ambiguity and PDA", file=meta)
                for chapter, end in zip(self.chapters, ends):
                    print(f"\n[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(chapter['time'] * 1000)}"
                          f"\nEND={round(end * 1000)}\ntitle={chapter['title']}", file=meta)

    # ---------- narration machinery ----------
    def load_voice(self):
        model = Path(os.environ.get("CD_TTS_DIR", Path.home() / ".local/share/compiler-study-tts"))
        cache = Path(os.environ["CD_VOICE_CACHE"]) if os.environ.get("CD_VOICE_CACHE") else None
        keys = {k: sha1(f"af_heart|0.93|0.30|0.12|{t}".encode()).hexdigest() for k, t in SPEECH.items()}
        missing = [k for k in SPEECH if not (cache and (cache / f"{keys[k]}.wav").exists())]
        self._scratch = TemporaryDirectory(prefix="b04-voice-")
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


    # ---------- small builders ----------
    def drows(self, rows, x, y0, *, dy=0.5, size=26, rule_x=None, rule_size=19):
        """Derivation rows [(form, rule)]; returns [(group, form_text)]. Forms carry no spaces."""
        out = []
        for i, (form, rule) in enumerate(rows):
            y = y0 - i * dy
            parts = []
            if i:
                parts.append(left("⇒", x, y, size, MUTED))
            f = mono(form, x + 0.42, y, size, INK)
            parts.append(f)
            if rule:
                rx = rule_x if rule_x is not None else x + 0.42 + f.get_width() + 0.35
                parts.append(left(rule, rx, y, rule_size, MUTED))
            out.append((VGroup(*parts), f))
        return out

    def lines(self, texts, x, y0, *, dy=0.5, size=24, color=INK, monospace=True, width=None):
        return [left(t, x, y0 - i * dy, size, color, mono=monospace, width=width) for i, t in enumerate(texts)]

    def swap(self, old, new, run_time=0.35):
        self.play(FadeOut(old), FadeIn(new), run_time=run_time)
        if old in self.scene_items:
            self.scene_items.remove(old)
        self.scene_items.append(new)

    def grow(self, tree, upto=None, run_time=0.4):
        stages = tree.stages()
        for g in stages[:upto]:
            self.reveal(g, run_time=run_time)

    # ---------- 1 · hook and recap ----------
    def hook(self):
        self.chapter(0)
        q1 = VGroup(
            box(5.95, 3.3, -3.08, 0.75, fill_color=PANEL, border=GOLD),
            left("CONTEST 1  ·  Q1  ·  5 MARKS", -5.8, 2.05, 21, GOLD, bold=True),
            left("Prove that the following\ngrammar is ambiguous:", -5.8, 1.28, 25),
            *self.lines(["S → XY", "X → XX | a", "Y → YY | b"], -5.4, 0.45, dy=0.48, size=28, color=TEAL),
        )
        q3 = VGroup(
            box(5.95, 3.3, 3.12, 0.75, fill_color=PANEL, border=GOLD),
            left("CONTEST 1  ·  Q3  ·  4 MARKS", 0.4, 2.05, 21, GOLD, bold=True),
            left("Construct a PDA that accepts\nthe language generated\nby the given CFG:", 0.4, 1.12, 25),
            left("S → (S) S | ()", 0.8, -0.05, 30, TEAL, mono=True),
        )
        goal = left("9 of 15 marks  ·  by the end you will write both answers in full", -5.8, -1.45, 25, TEAL)
        self.cue("hook", lambda: self.reveal(q1, q3), at_fraction=0.08)
        self.cue("hook2", lambda: self.reveal(goal), at_fraction=0.1)
        self.keep_title()
        dfa = VGroup(left("DFA", -5.8, 1.85, 28, TEAL, bold=True),
                     left("a fixed number of states, and no other memory", -4.6, 1.85, 25, MUTED))
        word = [cell(ch, -5.5 + i * 0.62, 0.85, 0.62, 0.62, GOLD if ch == "a" else INK, 30) for i, ch in enumerate("aaabbb")]
        lang = left("aⁿbⁿ:  some a's, then exactly as many b's", -1.4, 0.85, 26, INK)
        self.cue("recap1", lambda: (self.reveal(dfa), self.reveal(*word, lang)), at_fraction=0.08)
        self.predict("recap2", "Can a DFA check that the counts match, for every n?", y=-1.6)
        need = VGroup(left("No: k states cannot count past k.", -5.8, -0.2, 26, RED),
                      left("Need: a grammar (rules that nest)  +  a PDA (a machine with a stack)", -5.8, -0.85, 26, TEAL))
        self.cue("recap3", lambda: self.reveal(need), at_fraction=0.08)

    # ---------- 2 · grammar ----------
    def grammar(self):
        self.chapter(1)
        rule = VGroup(left("S → aSb | ab", -5.8, 1.85, 34, GOLD, mono=True, bold=True),
                      left("“S may be replaced by aSb, or by ab”   ·   the bar | means “or”", -1.6, 1.85, 22, MUTED))
        self.cue("g1", lambda: self.reveal(rule), at_fraction=0.1)
        cols = [-5.6, -1.6, 2.4]
        heads = ["shortest", "next", "third"]
        col1 = self.drows([("S", ""), ("ab", "S → ab")], cols[0], 0.85, size=28)
        col2 = self.drows([("S", ""), ("aSb", "S → aSb"), ("aabb", "S → ab")], cols[1], 0.85, size=28)
        col3 = self.drows([("S", ""), ("aSb", "S → aSb"), ("aaSbb", "S → aSb")], cols[2], 0.85, size=28)
        tags = [left(h, cols[i], 1.3, 19, TEAL, bold=True) for i, h in enumerate(heads)]
        self.cue("g2", lambda: (self.reveal(tags[0]), self.reveal(*[g for g, _ in col1])), at_fraction=0.2)
        self.cue("g3", lambda: (self.reveal(tags[1]), self.reveal(*[g for g, _ in col2])), at_fraction=0.2)
        self.reveal(tags[2], *[g for g, _ in col3])
        hole = VGroup(left("⇒", cols[2], 0.85 - 1.5, 28, MUTED), mono("?", cols[2] + 0.42, 0.85 - 1.5, 28, GOLD))
        self.reveal(hole)
        self.predict("g4", "Wrap twice with S → aSb, then finish with S → ab. What string?", y=-1.7)
        answer = VGroup(left("⇒", cols[2], 0.85 - 1.5, 28, MUTED), mono("aaabbb", cols[2] + 0.42, 0.85 - 1.5, 28, TEAL),
                        left("S → ab", cols[2] + 1.75, 0.85 - 1.5, 19, MUTED))
        recipe = left("grammar = recipe book  ·  one derivation = one dish  ·  a's and b's always match", -5.6, -1.45, 22, GOLD)
        self.cue("g5", lambda: (self.swap(hole, answer), self.reveal(recipe)), at_fraction=0.05)
        # the four parts on the contest grammar
        self.keep_title()
        gbox = VGroup(box(3.6, 1.9, -4.35, 1.25, fill_color=PANEL),
                      *self.lines(["S → XY", "X → XX | a", "Y → YY | b"], -5.75, 1.85, dy=0.55, size=28, color=TEAL))
        parts = [
            (left("V = { S, X, Y }", -1.9, 1.85, 27, INK, mono=True), left("non-terminals: placeholders", 1.9, 1.85, 22, MUTED)),
            (left("T = { a, b }", -1.9, 1.25, 27, INK, mono=True), left("terminals: the tokens", 1.9, 1.25, 22, MUTED)),
            (left("P = 5 productions", -1.9, 0.65, 27, INK, mono=True), left("each | starts a new one", 1.9, 0.65, 22, MUTED)),
            (left("S = start symbol", -1.9, 0.05, 27, INK, mono=True), left("every derivation starts here", 1.9, 0.05, 22, MUTED)),
        ]
        tuple_ = left("G = (V, T, P, S)", -5.75, -0.55, 30, GOLD, mono=True, bold=True)
        self.cue("g6", lambda: (self.reveal(gbox, tuple_), self.reveal(*parts[0])), at_fraction=0.3)
        self.cue("g7", lambda: self.reveal(*parts[1]), at_fraction=0.05)
        cf = left("context-free: exactly ONE non-terminal on every left side", -1.9, -0.6, 23, TEAL)
        self.cue("g8", lambda: (self.reveal(*parts[2]), self.wait(2.0), self.reveal(*parts[3]), self.reveal(cf)), at_fraction=0.05)
        self.clear_items(*parts[0], *parts[1], *parts[2], *parts[3], cf, tuple_)
        lang = VGroup(left("L(G) = { w ∈ T* | S ⇒* w }", -1.9, 1.85, 27, INK, mono=True),
                      left("= a⁺b⁺", -1.9, 1.2, 30, TEAL, mono=True, bold=True),
                      left("X makes only a's, Y makes only b's, S puts them in order", -1.9, 0.6, 22, MUTED))
        self.cue("g9", lambda: self.reveal(lang), at_fraction=0.15)
        forms = VGroup(left("sentential form", -5.75, -0.35, 23, MUTED), mono("XXY", -2.9, -0.35, 27, INK),
                       left("still has non-terminals", -1.9, -0.35, 22, MUTED),
                       left("sentence", -5.75, -0.95, 23, MUTED), mono("aab", -2.9, -0.95, 27, TEAL),
                       left("terminals only: in L(G)", -1.9, -0.95, 22, TEAL))
        self.cue("g10", lambda: self.reveal(forms), at_fraction=0.1)
        self.exam_card("card1", "G = (V, T, P, S): one non-terminal on each left side. List every production. L(G) as a set.")

    # ---------- 3 · derivations ----------
    def derivations(self):
        self.chapter(2)
        note = left("S → XY    X → XX | a    Y → YY | b        target:  aab", -5.8, 2.0, 22, MUTED, mono=True)
        self.reveal(note)
        lmd_head = left("LEFTMOST  ⇒lm", -5.8, 1.5, 20, TEAL, bold=True)
        lmd = self.drows([("S", ""), ("XY", "S → XY"), ("XXY", "X → XX"), ("aXY", "X → a"), ("aaY", "X → a"), ("aab", "Y → b")],
                         -5.8, 1.0, dy=0.47, size=27, rule_x=-3.6)
        tint(lmd[1][1], [0], GOLD)
        self.cue("d1", lambda: (self.reveal(lmd_head), self.reveal(*[g for g, _ in lmd[:3]])), at_fraction=0.25)
        self.cue("d2", lambda: self.play(lmd[2][1][0].animate.set_fill(GOLD).scale(1.25), run_time=0.5),
                 at_fraction=0.55)
        hole = VGroup(left("⇒", -5.8, 1.0 - 3 * 0.47, 27, MUTED), mono("?", -5.38, 1.0 - 3 * 0.47, 27, GOLD))
        self.reveal(hole)
        self.predict("d3", "The first X becomes a. What is the next leftmost form?", cx=2.6, w=6.8, y=0.4)
        tint(lmd[3][1], [1], GOLD)
        tint(lmd[4][1], [2], GOLD)

        def rest():
            self.play(lmd[2][1][0].animate.scale(0.8), run_time=0.2)
            self.swap(hole, lmd[3][0])
            self.wait(0.8)
            self.reveal(lmd[4][0])
            self.wait(0.8)
            self.reveal(lmd[5][0])

        self.cue("d4", rest, at_fraction=0.05)
        rmd_head = left("RIGHTMOST  ⇒rm", 0.6, 1.5, 20, GOLD, bold=True)
        rmd = self.drows([("S", ""), ("XY", "S → XY"), ("Xb", "Y → b"), ("XXb", "X → XX"), ("Xab", "X → a"), ("aab", "X → a")],
                         0.6, 1.0, dy=0.47, size=27, rule_x=2.8)
        tint(rmd[1][1], [1], GOLD)
        tint(rmd[2][1], [0], GOLD)
        tint(rmd[3][1], [1], GOLD)
        tint(rmd[4][1], [0], GOLD)

        def right():
            self.reveal(rmd_head)
            for g, _ in rmd:
                self.reveal(g, run_time=0.3)
                self.wait(0.55)

        self.cue("d5", right, at_fraction=0.12)
        link = left("top-down LL ↔ leftmost      bottom-up LR ↔ rightmost, in reverse", -5.8, -1.95, 24, TEAL)
        self.cue("d6", lambda: self.reveal(link), at_fraction=0.3)
        self.clear_items(link)
        self.exam_card("card2", "One non-terminal per step. LMD: the first one. RMD: the last one. Write the rule beside each row.")

    # ---------- 4 · parse trees ----------
    def trees(self):
        self.chapter(3)
        t = Tree(("S", ("X", ("X", "a"), ("X", "a")), ("Y", "b")), -3.3, 1.85, dx=1.0, dy=0.78, size=30, leaves_bottom=True)
        stages = t.stages()
        rules = VGroup(left("S → XY", 0.4, 1.85, 24, MUTED, mono=True), left("X → XX", 0.4, 1.35, 24, MUTED, mono=True),
                       left("X → a,  X → a,  Y → b", 0.4, 0.85, 24, MUTED, mono=True))
        root_note = left("root = start symbol", 0.4, 0.2, 22, TEAL)

        def first():
            self.reveal(stages[0], root_note)
            self.wait(1.2)
            self.reveal(rules[0])
            self.reveal(stages[1], run_time=0.5)

        self.cue("t1", first, at_fraction=0.2)
        yield_note = VGroup(left("yield (leaves, left to right):", 0.4, -0.45, 22, MUTED), mono("aab", 3.75, -0.45, 28, TEAL, bold=True))

        def second():
            self.reveal(rules[1])
            self.reveal(stages[2], run_time=0.5)
            self.reveal(rules[2])
            for g in stages[3:]:
                self.reveal(g, run_time=0.3)
            self.play(*[n.animate.set_fill(GOLD) for n in t.leaves()], run_time=0.4)
            self.reveal(yield_note)

        self.cue("t2", second, at_fraction=0.05)
        rmd = left("RMD order:  Y first, then X, X, X", 0.4, -1.05, 22, GOLD)

        def rmd_cue():
            self.reveal(rmd)
            y_node = t.nodes[t.labels.index("Y")]
            self.play(y_node.animate.set_fill(GOLD).scale(1.3), run_time=0.4)
            self.play(y_node.animate.set_fill(INK).scale(1 / 1.3), run_time=0.4)

        self.cue("t3", rmd_cue, at_fraction=0.3)
        self.predict("t4", "Two derivations of aab. Is the grammar ambiguous?", y=-1.75)
        verdict = left("One tree. A tree forgets the order: LMD vs RMD is NOT ambiguity.", -5.8, -1.6, 24, TEAL)
        self.cue("t5", lambda: self.reveal(verdict), at_fraction=0.05)
        self.clear_items(verdict)
        self.exam_card("card3", "Root = S. Children in rule order. Leaves read left to right must spell the string.")

    # ---------- 5 · ambiguity: Contest 1 Q1 ----------
    def ambiguity(self):
        self.chapter(4)
        gram = left("E → E + E | E * E | id", -2.4, 2.05, 24, MUTED, mono=True)
        ta = Tree(("E", ("E", "id"), "+", ("E", ("E", "id"), "*", ("E", "id"))), -3.1, 1.45, dx=0.72, dy=0.72, size=24,
                  leaves_bottom=True)
        tb = Tree(("E", ("E", ("E", "id"), "+", ("E", "id")), "*", ("E", "id")), 3.1, 1.45, dx=0.72, dy=0.72, size=24,
                  leaves_bottom=True)
        self.cue("a1", lambda: (self.reveal(gram), self.reveal(ta.group, tb.group)), at_fraction=0.4)
        va = left("2 + (3 × 4) = 14", -4.5, -1.0, 26, TEAL, mono=True)
        vb = left("(2 + 3) × 4 = 20", 1.7, -1.0, 26, GOLD, mono=True)

        def values():
            self.play(ta.nodes[4].animate.set_fill(TEAL), *[ta.nodes[k].animate.set_fill(TEAL) for k in (5, 6, 7, 8, 9)], run_time=0.4)
            self.reveal(va)
            self.wait(1.4)
            self.play(*[tb.nodes[k].animate.set_fill(GOLD) for k in (1, 2, 3, 4, 5, 6)], run_time=0.4)
            self.reveal(vb)

        self.cue("a2", values, at_fraction=0.05)
        self.keep_title()
        definition = VGroup(box(12.2, 0.85, 0, 1.85, fill_color=GREEN_BOX, border=TEAL),
                            left("AMBIGUOUS", -5.85, 1.85, 20, TEAL, bold=True),
                            left("one string with two different parse trees  (= two different leftmost derivations)", -4.1, 1.85, 23, INK))
        self.cue("a3", lambda: self.reveal(definition), at_fraction=0.1)
        gram = VGroup(*self.lines(["S → XY", "X → XX | a", "Y → YY | b"], -5.8, 0.85, dy=0.5, size=26, color=TEAL))
        rows = [(mono("ab", -1.2, 0.85, 27), left("1 tree", 1.0, 0.85, 23, MUTED)),
                (mono("aab", -1.2, 0.3, 27), left("1 tree: two X's group one way", 1.0, 0.3, 23, MUTED)),
                (mono("aaab", -1.2, -0.25, 27, GOLD), left("?", 1.0, -0.25, 25, GOLD))]
        self.cue("a4", lambda: (self.reveal(gram), self.reveal(*rows[0], *rows[1], *rows[2])), at_fraction=0.2)
        self.predict("a5", "Which is the shortest string with two trees?", y=-1.6)
        two = left("2 trees:  (XX)X  or  X(XX)", 1.0, -0.25, 23, TEAL)
        self.cue("a6", lambda: self.swap(rows[2][1], two), at_fraction=0.05)
        # the two leftmost derivations
        self.keep_title()
        h1 = left("LMD 1  ·  split the FIRST X again", -5.9, 2.0, 20, TEAL, bold=True)
        h2 = left("LMD 2  ·  first X becomes a at once", 0.3, 2.0, 20, GOLD, bold=True)
        d1 = self.drows([("S", ""), ("XY", "S → XY"), ("XXY", "X → XX"), ("XXXY", "X → XX"), ("aXXY", "X → a"),
                         ("aaXY", "X → a"), ("aaaY", "X → a"), ("aaab", "Y → b")], -5.9, 1.5, dy=0.42, size=25, rule_x=-3.6)
        d2 = self.drows([("S", ""), ("XY", "S → XY"), ("XXY", "X → XX"), ("aXY", "X → a"), ("aXXY", "X → XX"),
                         ("aaXY", "X → a"), ("aaaY", "X → a"), ("aaab", "Y → b")], 0.3, 1.5, dy=0.42, size=25, rule_x=2.6)
        tint(d1[3][1], [0, 1], GOLD)
        tint(d2[3][1], [0], GOLD)

        def lmd1():
            self.reveal(h1)
            for g, _ in d1:
                self.reveal(g, run_time=0.25)
                self.wait(0.45)

        self.cue("a7", lmd1, at_fraction=0.08)

        def lmd2():
            self.reveal(h2)
            for g, _ in d2[:4]:
                self.reveal(g, run_time=0.25)
                self.wait(0.4)

        self.cue("a8", lmd2, at_fraction=0.1)
        hole = VGroup(left("⇒", 0.3, 1.5 - 4 * 0.42, 25, MUTED), mono("?", 0.72, 1.5 - 4 * 0.42, 25, GOLD))
        self.reveal(hole)
        self.predict("a9", "Row 4 of LMD 2: the leftmost X splits (X → XX). Next form?", cx=3.1, w=6.0, y=-1.72)
        tint(d2[4][1], [1, 2], TEAL)

        def finish():
            self.swap(hole, d2[4][0])
            for g, _ in d2[5:]:
                self.reveal(g, run_time=0.25)
                self.wait(0.35)
            self.reveal(left("← first difference: row 3", -2.0, 1.5 - 3 * 0.42, 18, GOLD))

        self.cue("a10", finish, at_fraction=0.05)
        # the two trees over the same leaves
        self.keep_title()
        t1 = Tree(("S", ("X", ("X", ("X", "a"), ("X", "a")), ("X", "a")), ("Y", "b")), -3.1, 2.0, dx=0.78, dy=0.6,
                  size=25, leaves_bottom=True)
        t2 = Tree(("S", ("X", ("X", "a"), ("X", ("X", "a"), ("X", "a"))), ("Y", "b")), 3.1, 2.0, dx=0.78, dy=0.6,
                  size=25, leaves_bottom=True)
        lab1 = left("Tree 1:  (aa)a", -5.9, 2.0, 22, TEAL, bold=True)
        lab2 = left("Tree 2:  a(aa)", 3.85, 2.0, 22, GOLD, bold=True)

        def both():
            self.reveal(*t1.leaves(), *t2.leaves())
            self.wait(0.6)
            for g in t1.stages():
                self.reveal(VGroup(*[m for m in g if not any(m is lf for lf in t1.leaves())]), run_time=0.22)
            self.reveal(lab1)
            split1 = t1.nodes[2]
            self.play(split1.animate.set_fill(TEAL).scale(1.3), run_time=0.35)
            for g in t2.stages():
                self.reveal(VGroup(*[m for m in g if not any(m is lf for lf in t2.leaves())]), run_time=0.22)
            self.reveal(lab2)
            split2 = t2.nodes[4]
            self.play(split2.animate.set_fill(GOLD).scale(1.3), run_time=0.35)

        self.cue("a11", both, at_fraction=0.05)
        concl = VGroup(box(12.2, 0.66, 0, -1.25, fill_color=GREEN_BOX, border=TEAL),
                       left("aaab has two distinct parse trees  ⇒  G is ambiguous.  ∎", -5.8, -1.25, 25, INK))
        self.cue("a12", lambda: self.reveal(concl), at_fraction=0.3)
        self.clear_items(concl)
        self.exam_card("card4", "Witness aaab, LMD 1 + tree 1, LMD 2 + tree 2, one-line conclusion. (abbb works too.)")

    # ---------- 6 · removing ambiguity ----------
    def fixes(self):
        self.chapter(5)
        g = self.lines(["E → E + T | T", "T → T * F | F", "F → ( E ) | id"], -5.9, 1.85, dy=0.6, size=27, color=TEAL)
        notes = [left("+   lowest, nearest S", -2.1, 1.85, 21, MUTED), left("*   middle", -2.1, 1.25, 21, MUTED),
                 left("( ) id   highest, deepest", -2.1, 0.65, 21, MUTED)]
        self.cue("r1", lambda: self.reveal(*g, *notes), at_fraction=0.3)
        rule = left("deeper in the tree  =  done first", -5.9, -0.1, 25, GOLD)
        self.cue("r2", lambda: self.reveal(rule), at_fraction=0.4)
        t = Tree(("E", ("E", ("T", ("F", "id"))), "+", ("T", ("T", ("F", "id")), "*", ("F", "id"))), 3.4, 2.0,
                 dx=0.62, dy=0.52, size=22, leaves_bottom=True)

        def grow():
            for st in t.stages():
                self.reveal(st, run_time=0.22)

        self.cue("r3", grow, at_fraction=0.08)
        self.predict("r4", "In this tree, which operator is applied first?", cx=-2.9, w=6.2, y=-1.7)
        star = t.nodes[t.labels.index("*")]
        first = left("* first:  2 + (3 × 4) = 14", 0.9, -0.85, 24, TEAL, mono=True)
        self.cue("r5", lambda: (self.play(star.animate.set_fill(GOLD).scale(1.4), run_time=0.4), self.reveal(first)),
                 at_fraction=0.05)
        # associativity
        self.keep_title()
        lt = Tree(("E", ("E", ("E", ("T", "8")), "−", ("T", "3")), "−", ("T", "2")), -3.2, 1.95, dx=0.62, dy=0.55, size=22,
                  leaves_bottom=True)
        rt = Tree(("P", ("F", "2"), "^", ("P", ("F", "3"), "^", ("P", ("F", "2")))), 3.0, 1.95, dx=0.62, dy=0.55, size=22,
                  leaves_bottom=True)
        lg = left("E → E − T | T   (left recursion)", -5.9, -0.7, 22, TEAL, mono=True)
        rg = left("P → F ^ P | F   (right recursion)", 0.6, -0.7, 22, GOLD, mono=True)
        lv = left("(8 − 3) − 2 = 3", -5.9, -1.25, 25, INK, mono=True)
        rv = left("2 ^ (3 ^ 2) = 512", 0.6, -1.25, 25, INK, mono=True)
        self.cue("r6", lambda: (self.reveal(lt.group, lg), self.reveal(lv)), at_fraction=0.15)
        self.cue("r7", lambda: (self.reveal(rt.group, rg), self.reveal(rv)), at_fraction=0.15)
        self.clear_items(lt.group, rt.group, lg, rg, lv, rv)
        fix = VGroup(left("Contest 1 Q1, made unambiguous:", -5.9, 1.6, 24, MUTED),
                     left("S → XY     X → aX | a     Y → bY | b", -5.9, 0.95, 28, TEAL, mono=True),
                     left("same language a⁺b⁺  ·  every string now has exactly one tree", -5.9, 0.3, 24, INK))
        self.cue("r8", lambda: self.reveal(fix), at_fraction=0.15)
        # dangling else
        self.keep_title()
        s = left("if E1 then if E2 then S1 else S2", -5.9, 1.9, 27, INK, mono=True)
        a = left("A:  if E1 then ( if E2 then S1 else S2 )", -5.9, 1.25, 23, TEAL, mono=True)
        b = left("B:  if E1 then ( if E2 then S1 ) else S2", -5.9, 0.75, 23, RED, mono=True)
        self.cue("r9", lambda: (self.reveal(s), self.reveal(a, b)), at_fraction=0.3)
        fixg = VGroup(*self.lines(["stmt      → matched | unmatched",
                                   "matched   → if E then matched else matched | other",
                                   "unmatched → if E then stmt | if E then matched else unmatched"],
                                  -5.9, 0.05, dy=0.45, size=21, color=GOLD))
        src = left("Lecture 11 p. 3", 3.9, 0.05, 18, MUTED)
        ok = left("✓ nearest if", 2.2, 1.25, 23, TEAL, bold=True)
        bad = left("✕", 2.2, 0.75, 25, RED, bold=True)
        self.cue("r10", lambda: (self.reveal(fixg, src), self.reveal(ok, bad)), at_fraction=0.15)
        self.exam_card("card5", "One level per precedence. Left recursion = left-assoc, right recursion = right-assoc. Matched / unmatched.")

    # ---------- 7 · left recursion and left factoring ----------
    def left_recursion(self):
        self.chapter(6)
        code = VGroup(box(5.6, 2.1, -3.3, 1.1, fill_color=PANEL),
                      left("void E() {\n    E();      // E → E + T\n    match('+');\n    T();\n}", -5.85, 1.1, 22, INK, mono=True))
        msg = left("calls E again before reading\nany token: it never stops", 0.6, 1.3, 25, RED)
        kinds = VGroup(left("direct:   A → A α        (E → E + T)", 0.6, 0.2, 21, MUTED, mono=True),
                       left("indirect: A ⇒⁺ A α       (S → Aa, A → Sc)", 0.6, -0.3, 21, MUTED, mono=True))
        self.cue("l1", lambda: (self.reveal(code), self.reveal(msg), self.reveal(kinds)), at_fraction=0.2)
        self.keep_title()
        f = VGroup(left("A → A α | β", -5.9, 1.85, 30, INK, mono=True),
                   left("makes:  β,  βα,  βαα, …", -5.9, 1.2, 24, MUTED, mono=True))
        f2 = VGroup(left("A  → β A′", -5.9, 0.4, 30, TEAL, mono=True),
                    left("A′ → α A′ | ε", -5.9, -0.2, 30, TEAL, mono=True))
        self.cue("l2", lambda: self.reveal(f), at_fraction=0.2)
        self.cue("l3", lambda: self.reveal(f2), at_fraction=0.3)
        ex = VGroup(left("E → E + T | T", 0.6, 1.85, 28, INK, mono=True),
                    left("α = + T     β = T", 0.6, 1.2, 24, GOLD, mono=True),
                    left("E  → T E′", 0.6, 0.4, 28, TEAL, mono=True))
        hole = left("E′ → ?", 0.6, -0.2, 28, GOLD, mono=True)
        self.reveal(ex, hole)
        self.predict("l4", "For E → E + T | T, what is the E′ rule?", y=-1.7)
        ans = left("E′ → + T E′ | ε", 0.6, -0.2, 28, TEAL, mono=True)
        self.cue("l5", lambda: self.swap(hole, ans), at_fraction=0.1)
        ind = VGroup(left("Indirect:  S → Aa | b,  A → Sc | d   (S ⇒ Aa ⇒ Sca)", -5.9, -0.95, 21, MUTED, mono=True),
                     left("substitute:  A → Aac | bc | d   ⇒   A → bcA′ | dA′,  A′ → acA′ | ε", -5.9, -1.45, 21, GOLD, mono=True))
        self.cue("l6", lambda: self.reveal(ind), at_fraction=0.15)
        # left factoring
        self.keep_title()
        before = VGroup(left("stmt → if E then stmt else stmt", -5.9, 1.85, 26, INK, mono=True),
                        left("     | if E then stmt", -5.9, 1.3, 26, INK, mono=True))
        same = left("same prefix: one lookahead\ntoken cannot choose", 1.2, 1.55, 23, GOLD)

        def shared():
            self.reveal(before)
            self.play(*[before[0][k].animate.set_fill(GOLD) for k in range(5, 16)],
                      *[before[1][k].animate.set_fill(GOLD) for k in range(1, 12)], run_time=0.5)
            self.reveal(same)

        self.cue("l7", shared, at_fraction=0.3)
        after = VGroup(left("stmt → if E then stmt S′", -5.9, 0.35, 26, TEAL, mono=True),
                       left("S′   → else stmt | ε", -5.9, -0.2, 26, TEAL, mono=True),
                       left("A → αβ1 | αβ2   ⇒   A → αA′,  A′ → β1 | β2", -5.9, -0.95, 22, MUTED, mono=True))
        self.cue("l8", lambda: self.reveal(after), at_fraction=0.2)
        self.clear_items(after[2])
        self.exam_card("card6", "Name α and β; A → βA′, A′ → αA′ | ε. Factor the LONGEST common prefix.")

    # ---------- 8 · simplify, then CNF ----------
    def cnf(self):
        self.chapter(7)
        shapes = VGroup(left("A → B C", -5.9, 1.85, 30, TEAL, mono=True), left("two non-terminals", -3.4, 1.85, 22, MUTED),
                        left("A → a", 0.6, 1.85, 30, TEAL, mono=True), left("one terminal", 2.4, 1.85, 22, MUTED))
        self.cue("c1", lambda: self.reveal(shapes), at_fraction=0.3)
        rules = ["S → AB", "B → b", "A → aB", "X → YZ"]
        tiles = [note(r, -4.6 + i * 3.05, 0.85, 2.6, 0.7, INK, 26) for i, r in enumerate(rules)]
        self.reveal(*tiles)
        self.predict("c2", "Which of these four rules is NOT in CNF?", y=-1.7)
        bad = note("A → aB  ✕", -4.6 + 2 * 3.05, 0.85, 2.6, 0.7, RED, 26)
        self.cue("c3", lambda: self.swap(tiles[2], bad), at_fraction=0.1)
        steps = ["1 remove Λ", "2 remove units", "3 remove useless", "4 isolate", "5 binarize"]
        boxes = [note(s, -4.95 + i * 2.48, -0.35, 2.25, 0.62, GOLD if i == 0 else INK, 21) for i, s in enumerate(steps)]

        def order():
            for b in boxes:
                self.reveal(b, run_time=0.25)
                self.wait(0.35)

        self.cue("c4", order, at_fraction=0.2)
        self.keep_title()
        y = 1.9
        lam = VGroup(left("1  Λ", -5.9, y, 22, GOLD, bold=True),
                     left("S → aX | bX,  X → a | b | Λ", -4.4, y, 24, INK, mono=True),
                     left("⇒  S → aX | bX | a | b,  X → a | b", -4.4, y - 0.5, 24, TEAL, mono=True))
        self.cue("c5", lambda: self.reveal(lam), at_fraction=0.15)
        unit = VGroup(left("2  unit", -5.9, y - 1.25, 22, GOLD, bold=True),
                      left("S → A | bb,  A → B | b,  B → S | a      chain S → A → B", -4.4, y - 1.25, 24, INK, mono=True),
                      left("⇒  S → a | b | bb   (A, B now unreachable)", -4.4, y - 1.75, 24, TEAL, mono=True))
        self.cue("c6", lambda: self.reveal(unit), at_fraction=0.15)
        use = VGroup(left("3  useless", -5.9, y - 2.5, 22, GOLD, bold=True),
                     left("S → AB | a,  A → aA | a,  B → bB,  C → c   (new example)", -4.4, y - 2.5, 24, INK, mono=True),
                     left("B never finishes; A, C unreachable  ⇒  S → a", -4.4, y - 3.0, 24, TEAL, mono=True))
        self.cue("c7", lambda: self.reveal(use), at_fraction=0.15)
        self.keep_title()
        q3 = VGroup(left("Contest 1 Q3 grammar", -5.9, 1.95, 21, MUTED), left("S → (S)S | ()", -5.9, 1.4, 30, INK, mono=True))
        iso = VGroup(left("4  isolate", -5.9, 0.6, 22, GOLD, bold=True), left("A → (     B → )", -3.9, 0.6, 26, TEAL, mono=True),
                     left("S → ASBS | AB", -3.9, 0.05, 26, INK, mono=True))
        self.cue("c8", lambda: (self.reveal(q3), self.reveal(iso)), at_fraction=0.25)
        bina = VGroup(left("5  binarize", 0.9, 0.6, 22, GOLD, bold=True),
                      *self.lines(["S → AX | AB", "X → SY", "Y → BS"], 0.9, 0.05, dy=0.47, size=26, color=TEAL),
                      left("plus A → (, B → ):  all BC or a  ✓", 0.9, -1.4, 21, TEAL))
        self.cue("c9", lambda: self.reveal(bina), at_fraction=0.2)
        self.clear_items(bina[-1])
        self.exam_card("card7", "Λ → unit → useless → isolate → binarize. Then check every rule is BC or a.")

    # ---------- 9 · grammars for real statements ----------
    def statements(self):
        self.chapter(8)
        arith = VGroup(*self.lines(["assign → id = expr ;", "expr   → expr + term | expr - term | term",
                                    "term   → term * power | term / power | power", "power  → factor ^ power | factor",
                                    "factor → ( expr ) | id | num"], -5.9, 1.95, dy=0.44, size=21, color=INK))
        self.cue("s1", lambda: self.reveal(arith), at_fraction=0.1)
        boolean = VGroup(*self.lines(["bexpr   → bexpr || bterm | bterm", "bterm   → bterm && bfactor | bfactor",
                                      "bfactor → ! bfactor | ( bexpr ) | expr relop expr"], -5.9, -0.35, dy=0.44, size=21, color=TEAL))
        tighter = left("&& is deeper  ⇒  && binds tighter than ||", 1.0, -0.35, 21, GOLD)
        self.cue("s2", lambda: (self.reveal(boolean), self.reveal(tighter)), at_fraction=0.1)
        self.keep_title()
        stm = VGroup(*self.lines(["program   → list", "list      → stmt list | ε",
                                  "stmt      → matched | unmatched",
                                  "matched   → if ( bexpr ) matched else matched",
                                  "          | while ( bexpr ) matched | assign | { list }",
                                  "unmatched → if ( bexpr ) stmt | if ( bexpr ) matched else unmatched"],
                                 -5.9, 1.95, dy=0.42, size=20, color=INK))
        self.cue("s3", lambda: self.reveal(stm), at_fraction=0.1)
        d = VGroup(*self.lines(["stmt ⇒ matched ⇒ while ( bexpr ) matched",
                                "⇒* while ( id < id ) matched ⇒ while ( id < id ) assign",
                                "⇒* while ( id < id ) id = id + num ;"], -5.9, -0.7, dy=0.42, size=20, color=GOLD))
        tok = left("tokens from the lexer", 2.8, -1.55, 20, TEAL)
        self.cue("s4", lambda: (self.reveal(d), self.reveal(tok)), at_fraction=0.1)
        self.clear_items(d, tok)
        self.exam_card("card8", "One block per construct. One level per precedence. Matched / unmatched for if. Tokens are the terminals.")

    # ---------- 10 · PDA ----------
    def pda(self):
        self.chapter(9)
        eq = left("PDA  =  NFA  +  one stack", -5.9, 1.85, 32, GOLD, bold=True)
        st = stack_strip(["Z0", "a", "a"], -4.4, 0.75, w=0.7, size=26)
        plates = left("only the top can be seen, taken or added", -1.6, 0.75, 23, MUTED)
        self.cue("p1", lambda: (self.reveal(eq), self.reveal(st, plates)), at_fraction=0.2)
        tup = VGroup(left("P = (Q, Σ, Γ, δ, q0, Z0, F)", -5.9, -0.2, 28, TEAL, mono=True),
                     left("Γ stack alphabet  ·  Z0 bottom marker  ·  δ moves  ·  F accepting", -5.9, -0.8, 22, MUTED))
        self.cue("p2", lambda: self.reveal(tup), at_fraction=0.15)
        self.keep_title()
        anat = VGroup(left("a, Z0 / aZ0", -5.9, 1.9, 32, INK, mono=True),
                      left("read a   ·   pop Z0   ·   push aZ0  (a ends on top)", -1.6, 1.9, 23, MUTED))
        self.cue("p3", lambda: self.reveal(anat), at_fraction=0.2)
        m = Machine({"q0": (-4.3, 0.05, False), "q1": (-0.9, 0.05, False), "q2": (2.5, 0.05, True)}, [
            {"src": "q0", "dst": "q0", "text": "a, Z0 / aZ0 · a, a / aa", "loop": PI / 2},
            {"src": "q0", "dst": "q1", "text": "b, a / ε"},
            {"src": "q1", "dst": "q1", "text": "b, a / ε", "loop": PI / 2},
            {"src": "q1", "dst": "q2", "text": "ε, Z0 / Z0"},
        ], start="q0", size=22, edge_size=20)

        def machine():
            self.reveal(m.group)
            for keys in ([("q0", "q0", "a, Z0 / aZ0 · a, a / aa")], [("q0", "q1", "b, a / ε"), ("q1", "q1", "b, a / ε")],
                         [("q1", "q2", "ε, Z0 / Z0")]):
                self.play(*m.pulse(keys), run_time=0.35)
                self.wait(1.6)
                self.play(*m.calm(keys), run_time=0.25)

        self.cue("p4", machine, at_fraction=0.05)
        # ID trace
        self.keep_title()
        moves = VGroup(left("moves", 2.6, 1.95, 19, TEAL, bold=True),
                       *self.lines(["q0: a, Z0 / aZ0", "q0: a, a / aa", "q0→q1: b, a / ε", "q1: b, a / ε", "q1→q2: ε, Z0 / Z0"],
                                   2.6, 1.5, dy=0.4, size=20, color=MUTED))
        head = left("(state, unread input, stack)   ·   stack top at RIGHT", -5.9, 1.95, 20, GOLD, bold=True)
        ids = ["(q0, aabb, Z0)", "(q0, abb, Z0a)", "(q0, bb, Z0aa)", "(q1, b, Z0a)", "(q1, ε, Z0)", "(q2, ε, Z0)"]
        rows = [mono(("    " if i == 0 else "⊢  ") + s, -5.9, 1.45 - i * 0.45, 25, INK) for i, s in enumerate(ids)]
        stacks = [["Z0"], ["Z0", "a"], ["Z0", "a", "a"], ["Z0", "a"], ["Z0"], ["Z0"]]
        strip = [stack_strip(s, -0.9, 0.55, w=0.62, size=24) for s in stacks]
        self.cue("p5", lambda: (self.reveal(moves), self.reveal(head)), at_fraction=0.3)
        self.cue("p6", lambda: (self.reveal(rows[0], strip[0]), self.wait(1.6), self.reveal(rows[1]), self.swap(strip[0], strip[1])),
                 at_fraction=0.05)
        hole = mono("⊢  (q0, bb, ?)", -5.9, 1.45 - 2 * 0.45, 25, GOLD)
        self.reveal(hole)
        self.predict("p7", "Read the second a (a, a / aa). Stack, top at right?", cx=2.9, w=6.4, y=-1.25)

        def rest():
            self.swap(hole, rows[2])
            self.swap(strip[1], strip[2])
            for k in (3, 4, 5):
                self.wait(0.9)
                self.reveal(rows[k])
                self.swap(strip[k - 1], strip[k])
            self.reveal(left("input done, q2 ∈ F: ACCEPT", -1.3, -0.8, 23, TEAL, bold=True))

        self.cue("p8", rest, at_fraction=0.03)
        trap = VGroup(box(6.0, 0.62, 3.05, -1.25, fill_color=RED_BOX, border=RED),
                      left("Notebook writes it top-LEFT: aaZ0. Say which!", 0.25, -1.25, 21, INK))
        self.cue("p9", lambda: self.reveal(trap), at_fraction=0.1)
        self.clear_items(trap, *[i for i in self.scene_items if i in strip])
        self.exam_card("card9", "7-tuple · push per a, pop per b · one ID per move with ⊢ · head the column “stack top at right”.")

    # ---------- 11 · acceptance ----------
    def acceptance(self):
        self.chapter(10)
        lbox = VGroup(box(5.95, 2.7, -3.08, 1.0, fill_color=PANEL, border=TEAL),
                      left("BY FINAL STATE", -5.8, 2.0, 21, TEAL, bold=True),
                      left("input read  AND  state ∈ F", -5.8, 1.4, 24, INK),
                      left("(q2, ε, Z0)  ✓", -5.8, 0.75, 27, TEAL, mono=True),
                      left("Z0 may stay on the stack", -5.8, 0.15, 22, MUTED))
        rbox = VGroup(box(5.95, 2.7, 3.12, 1.0, fill_color=PANEL, border=GOLD),
                      left("BY EMPTY STACK", 0.4, 2.0, 21, GOLD, bold=True),
                      left("input read  AND  stack empty", 0.4, 1.4, 24, INK),
                      left("last move  ε, Z0 / ε", 0.4, 0.75, 25, GOLD, mono=True),
                      left("(q1, ε, ε)  ✓", 0.4, 0.15, 27, TEAL, mono=True))
        self.cue("f1", lambda: self.reveal(lbox), at_fraction=0.1)
        self.cue("f2", lambda: self.reveal(rbox), at_fraction=0.1)
        self.predict("f3", "Final-state mode: input done, accepting state, Z0 still on the stack. Accept?", y=-1.6)
        facts = VGroup(left("Yes.  Both modes: equal power.   NPDA > DPDA (wwᴿ needs a guess).   DFA ⊂ PDA ⊂ TM", -5.9, -0.75, 22, TEAL))
        self.cue("f4", lambda: self.reveal(facts), at_fraction=0.03)
        self.clear_items(facts)
        self.exam_card("card10", "Final state or empty stack: equal power. NPDA beats DPDA. Write your acceptance condition.")

    # ---------- 12 · CFG → PDA, Contest 1 Q3 ----------
    def contest_q3(self):
        self.chapter(11)
        g = left("S → (S)S | ()", -5.9, 1.9, 32, GOLD, mono=True, bold=True)
        noeps = left("no ε rule: every S makes at least one pair", -1.4, 1.9, 23, MUTED)
        strings = [("()", "✓  S → ()", TEAL), ("(())()", "✓  (S)S with S → () twice", TEAL), ("(())", "✕  trailing S cannot be ε", RED)]
        rows = [VGroup(mono(s, -5.4, 1.05 - i * 0.55, 28, INK), left(r, -2.6, 1.05 - i * 0.55, 23, c)) for i, (s, r, c) in enumerate(strings)]
        q = VGroup(mono("()()", -5.4, 1.05 - 3 * 0.55, 28, GOLD), left("?", -2.6, 1.05 - 3 * 0.55, 25, GOLD))
        self.cue("q1", lambda: (self.reveal(g), self.reveal(noeps), self.reveal(*rows)), at_fraction=0.25)
        self.reveal(q)
        self.predict("q2", "Is ()() in the language?", y=-1.75)
        no = VGroup(mono("()()", -5.4, 1.05 - 3 * 0.55, 28, GOLD), left("✕  the inner S of (S)S is never empty", -2.6, 1.05 - 3 * 0.55, 23, RED))
        counter = left("a push-( / pop-) counter would accept ()() and (()): WRONG for Q3", -5.9, -1.25, 22, RED)
        self.cue("q3", lambda: (self.swap(q, no), self.reveal(counter)), at_fraction=0.05)
        # construction
        self.keep_title()
        qp = at(-4.6, 0.65)
        m = VGroup(Arrow(qp + at(-1.0, 0), qp + at(-0.4, 0), buff=0, fill_color=EDGE, thickness=3),
                   Arrow(qp + dirv(PI / 2 + 0.55) * 0.4, qp + dirv(PI / 2 - 0.55) * 0.4, buff=0, path_arc=-4.4,
                         fill_color=EDGE, thickness=3),
                   Circle(radius=0.4, stroke_color=MUTED, stroke_width=2.4, fill_color=PANEL, fill_opacity=1).move_to(qp),
                   centered("q", -4.6, 0.65, 28, INK, mono=True, bold=True),
                   centered("all four moves loop on q", -4.6, -0.15, 18, MUTED))
        moves = [("1", "ε, S / (S)S", "expand S → (S)S"), ("2", "ε, S / ()", "expand S → ()"),
                 ("3", "(, ( / ε", "match ("), ("4", "), ) / ε", "match )")]
        mv = [VGroup(left(n, -2.9, 1.9 - i * 0.55, 22, MUTED), mono(t, -2.4, 1.9 - i * 0.55, 27, TEAL if i < 2 else GOLD),
                     left(w, 0.9, 1.9 - i * 0.55, 22, MUTED)) for i, (n, t, w) in enumerate(moves)]

        def build():
            self.reveal(m)
            self.reveal(mv[0], mv[1])
            self.wait(2.5)
            self.reveal(mv[2], mv[3])

        self.cue("q4", build, at_fraction=0.2)
        tup = VGroup(left("P = ({q}, {(, )}, {S, (, )}, δ, q, S, ∅)", -5.9, -0.45, 24, INK, mono=True),
                     left("start stack S  ·  accept by EMPTY STACK  ·  CFG ⇔ PDA", -5.9, -1.0, 23, GOLD))
        self.cue("q5", lambda: self.reveal(tup), at_fraction=0.1)
        # trace
        self.keep_title()
        small = VGroup(*[mono(t, 3.3, 1.95 - i * 0.36, 19, TEAL if i < 2 else GOLD) for i, (_, t, _) in enumerate(moves)])
        head = left("(state, unread, stack) · top at RIGHT", -5.9, 2.05, 19, GOLD, bold=True)
        ids = ["(q, (())(), S )", "(q, (())(), S)S( )", "(q, ())(), S)S )", "(q, ())(), S))( )", "(q, ))(), S)) )",
               "(q, )(), S) )", "(q, (), S )", "(q, (), )( )", "(q, ), ) )", "(q, ε, ε )"]
        why = ["start", "1  expand (S)S", "3  match (", "2  expand ()", "3  match (", "4  match )", "4  match )",
               "2  expand ()", "3  match (", "4  match )  →  accept"]
        dy = 0.355
        rows = [VGroup(mono(("   " if i == 0 else "⊢ ") + s, -5.9, 1.6 - i * dy, 22, INK), left(why[i], -1.55, 1.6 - i * dy, 18, MUTED))
                for i, s in enumerate(ids)]
        stacks = [["S"], ["S", ")", "S", "("], ["S", ")", "S"], ["S", ")", ")", "("], ["S", ")", ")"], ["S", ")"], ["S"],
                  [")", "("], [")"], []]
        strip = [stack_strip(s, 2.6, -0.55, w=0.55, size=24) for s in stacks]
        self.cue("q6", lambda: (self.reveal(small, head), self.reveal(rows[0], strip[0])),
                 at_fraction=0.3)
        hole = VGroup(mono("⊢ (q, (())(), ? )", -5.9, 1.6 - dy, 22, GOLD), left(why[1], -1.55, 1.6 - dy, 18, MUTED))
        self.reveal(hole)
        self.predict("q7", "Expand S → (S)S, ( on top. Stack, top at right?", cx=2.9, w=6.3, y=-1.65)
        self.cue("q8", lambda: (self.swap(hole, rows[1]), self.swap(strip[0], strip[1])), at_fraction=0.05)

        def mid():
            for k in (2, 3):
                self.reveal(rows[k])
                self.swap(strip[k - 1], strip[k])
                self.wait(1.6)

        self.cue("q9", mid, at_fraction=0.05)

        def end():
            for k in range(4, 10):
                self.reveal(rows[k], run_time=0.25)
                self.swap(strip[k - 1], strip[k], run_time=0.25)
                self.wait(0.45)
            self.reveal(left("input done, stack empty: ACCEPT", 1.55, -1.25, 22, TEAL, bold=True))

        self.cue("q10", end, at_fraction=0.03)
        marks = left("marks: tuple + mode 1 · expand moves 1 · match moves 1 · trace 1", 1.55, 0.35, 18, GOLD, width=4.2)
        self.cue("q11", lambda: self.reveal(marks), at_fraction=0.05)
        self.keep_title()
        self.exam_card("card11", "Build from the GRAMMAR: ε, A / α per rule, a, a / ε per terminal, start S, empty stack, trace.",
                       y=0.4)

    # ---------- 13 · recap ----------
    def recap(self):
        self.chapter(12)
        lines = [
            ("CFG", "G = (V, T, P, S) · one non-terminal on the left · L(G) = { w | S ⇒* w }"),
            ("Derive", "one non-terminal per step · LMD first · RMD last · tree forgets order"),
            ("Ambiguity", "one string, two trees · witness + 2 LMDs + 2 trees + conclusion"),
            ("Fix", "levels for precedence · recursion direction · matched / unmatched"),
            ("Rewrite", "A → βA′, A′ → αA′ | ε · factor longest prefix · CNF: Λ, unit, useless, isolate, binarize"),
            ("PDA", "NFA + stack · IDs with ⊢, top at right · CFG → PDA: expand, match, empty stack"),
        ]
        items = []
        for i, (headtext, body) in enumerate(lines):
            y = 1.9 - i * 0.66
            items.append(left(headtext, -5.9, y, 24, TEAL, bold=True))
            items.append(left(body, -3.7, y, 21, INK, width=9.7))
        self.cue("z1", lambda: self.reveal(*items[:6]), at_fraction=0.05)
        self.cue("z2", lambda: self.reveal(*items[6:10]), at_fraction=0.05)
        self.cue("z3", lambda: self.reveal(*items[10:]), at_fraction=0.05, hold=2.0)

