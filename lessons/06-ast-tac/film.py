"""Render AST, types and intermediate code with ManimGL and the local Kokoro Heart model.

From the project root:
mkdir -p render-output/tac
CD_TAC_TIMELINE=render-output/tac/timeline.json PYTHONDONTWRITEBYTECODE=1 \
  .venv/bin/manimgl lessons/06-ast-tac/film.py TacFilm \
  -w -q --hd --fps 30 --video_dir render-output/tac --file_name tac-raw

Set CD_TTS_DIR to override ~/.local/share/compiler-study-tts. Heart clips are
cached by wording in render-output/tac/voice (override with CD_TAC_VOICE_CACHE).
The render writes chapters.ffmeta beside the timeline. Package with:
ffmpeg -i render-output/tac/tac-raw.mp4 -i render-output/tac/chapters.ffmeta \
  -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v copy \
  -af loudnorm=I=-16:TP=-1.5:LRA=11 -c:a aac -b:a 128k -ar 48000 \
  -movflags +faststart lessons/06-ast-tac/video/lesson.mp4
ffmpeg -ss 260 -i lessons/06-ast-tac/video/lesson.mp4 -frames:v 1 \
  -vf scale=1280:-2 -q:v 3 lessons/06-ast-tac/video/lesson.jpg
Then copy the chapter times from timeline.json into lesson.js.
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
    Circle, FadeIn, FadeOut, Line, Polygon, RoundedRectangle, Scene, Text, TransformFromCopy, VGroup,
)


BG = "#0D1824"
PANEL = "#142637"
SURFACE = "#102030"
LINE = "#36516B"
INK = "#F2F6FA"
MUTED = "#B9CEE1"
DIM = "#5F7A93"
TEAL = "#A4EED7"
GOLD = "#FFD194"
RED = "#FFB8BF"
GREEN_BOX = "#204740"
GOLD_BOX = "#473B2B"
RED_BOX = "#482E3C"
FILLS = {TEAL: GREEN_BOX, GOLD: GOLD_BOX, RED: RED_BOX}

SYNTHESIZE = """
import json, sys
from pathlib import Path

import onnxruntime
import soundfile
from kokoro_onnx import Kokoro

model, out = map(Path, sys.argv[1:3])
jobs = json.load(sys.stdin)
options = onnxruntime.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
session = onnxruntime.InferenceSession(
    str(model / "kokoro-v1.0.int8.onnx"), sess_options=options,
    providers=["CPUExecutionProvider"],
)
kokoro = Kokoro.from_session(session, str(model / "voices-v1.0.bin"))
for name, wording in jobs:
    samples, rate = kokoro.create(
        wording, voice="af_heart", speed=0.93, sentence_pause=0.30, clause_pause=0.12,
    )
    soundfile.write(out / f"{name}.wav", samples, rate)
"""

SPEECH = {
    # 1 · where the block starts
    "open": "The parser has done its job. It says this line is grammatical. But the computer still cannot run it. Three jobs remain, and they make up this whole block.",
    "jobs": "First, throw away the grammar scaffolding and keep the meaning. That is the A S T. Second, check that the types fit. Third, flatten the tree into tiny one-step instructions.",
    "recap": "One recap from parsing. The grammar has three levels. E handles plus, T handles times, F handles brackets and names. Lower levels bind tighter, so times comes before plus.",
    "example": "Here is the line we will follow all the way through. x equals a plus b, in brackets, times c. a and b are integers. c and x are reals.",
    # 2 · parse tree vs AST
    "ptree": "This is the parse tree for a plus b, in brackets, times c. Every grammar rule used becomes an inside node. Every token becomes a leaf. Count them. Eighteen nodes.",
    "predict_ast": "The meaning is only this: add a and b, then multiply by c. How many nodes do you need to say just that? Pause and count.",
    "delims": "First kind of noise: delimiters. The brackets only told the parser to group a plus b. Once plus sits below times, the tree shape already says that. Drop them.",
    "chains": "Second kind: chain productions. A rule like E goes to T has a single non-terminal on its right side. It only passes the same value up one level. Drop those too.",
    "ast": "Keep operators as inside nodes and operands as leaves. Times at the root, plus on its left, c on its right, a and b under plus. Five nodes. That is the abstract syntax tree.",
    "mknode": "The lecture builds it with two helpers. mknode makes an operator node, and mkleaf makes a leaf. For brackets, E goes to bracket E one just passes E one's pointer up. No new node.",
    "block_ast": "Statements lose noise too. The curly braces become one Block node. Semicolons vanish. The keyword if becomes the kind of node, IfStmt.",
    # 3 · types
    "static": "A type says what kind of value something holds. Static checking happens at compile time, before the program runs. Dynamic checking happens while it runs.",
    "bounds": "Some checks must wait. x has a hundred elements, and we read x of i. The compiler usually cannot know i in advance, so the bounds check is dynamic.",
    "terms": "A type system is the set of rules that gives each part of a program a type. A type checker implements those rules. A sound type system makes run time type errors impossible.",
    "constructors": "Types are written as type expressions. Basic types are int, real, char and boolean. Type constructors build bigger types: array, product, record, pointer and function.",
    "function": "A function taking a double and a char and returning int is written double cross char, arrow, int. Arguments on the left, result on the right. Array is a constructor. Assignment is not.",
    "predict_equiv": "vector and weight are both arrays one to ten of real. x is a vector and z is a weight. Are x and z the same type? It depends on the rule. Think about both.",
    "name_eq": "Name equivalence says same only if the names match. vector is not weight, so x and z differ. Structural equivalence compares the shape. Both are array one to ten of real, so they match.",
    "cycle": "Structural checking has one weak spot. A list cell holds a link, and a link points back to a cell. Comparing the structure would go round forever.",
    # 4 · type checking
    "postorder": "Type checking walks the A S T in post order: children first, then the parent. A parent's type is built from its children's types, so it has to wait for them.",
    "leaves": "Leaves first. Look up a and b in the symbol table: int. Look up c: real. x is real too.",
    "plus": "Now the plus node. int plus int gives int.",
    "predict_times": "Next is times, with int on the left and real on the right. What type comes out? Is it an error?",
    "widen": "The rule says int with real gives real. The int is widened, which means promoted, to real. The checker records this, so code generation can insert int to float.",
    "assign": "Last, the assignment. x is real and the right side is real. The types are equal, so the statement gets type void. Here void means checked, with no error.",
    "narrowing": "Now flip it. i is int and x is real. In i equals x plus one, the right side is real. Storing it in i would narrow real to int, so the rule gives type error.",
    "bool_rules": "The other rules follow the same pattern. Comparing two numbers gives boolean. And needs two booleans. An if or a while needs a boolean condition.",
    "coercion": "Keep two words apart. Coercion is an automatic conversion the compiler inserts, like this widening. A cast is a conversion the programmer writes.",
    # 5 · TAC
    "format": "Now flatten the tree. Three address code, or T A C, allows at most one operator on the right of each line. That means at most three addresses: two operands and a result.",
    "assembly": "Think of an assembly line. Each worker does one small job, then passes the half finished part along. That half finished part is a temporary.",
    "operands": "An address can be a name from the program, like y. It can be a constant, like two. Or it can be a temporary the compiler made, like t one.",
    "kinds": "Here is the lecture's instruction list. Binary and unary assignments, plain copies, jumps, conditional jumps, calls with param, indexed copies and pointer operations.",
    "newtemp": "To generate T A C, walk the A S T in post order. Each operator asks newtemp for a fresh name: t one, then t two, then t three. The numbering never restarts.",
    "predict_first": "Back to our line. Which instruction is written first?",
    "gen1": "The deepest operator comes first. t one equals a plus b.",
    "gen2": "Next, the widening the type checker recorded. t two equals int to float of t one.",
    "gen3": "Now multiply. t three equals t two times c.",
    "gen4": "Finally, copy the result into x. A copy uses no new temporary.",
    "contest_predict": "A contest question. x equals a plus b times c. Which line is first?",
    "contest": "Times binds tighter, so t one equals b times c. Then t two equals a plus t one. Then x equals t two. The answer that adds a and b first ignores precedence.",
    "count": "A counting puzzle. a plus b, times c minus d, divided by e. One temporary for each operator. Four operators, so four temporaries.",
    "relational": "Comparisons and and, or, not are operators too. flag equals a less than b and c less than d needs three temporaries. Inside an if, they become jumps instead.",
    # 6 · representations
    "tac6": "The lecture's own example. a equals b times minus c, plus b times minus c. Translating the tree gives five temporaries.",
    "quads": "Quadruples store each line in four fields: op, argument one, argument two, and result.",
    "triples": "Triples drop the result field. A later line refers to an earlier result by its position, like zero in brackets. No temporary names.",
    "indirect": "Moving a triple would break those position numbers. Indirect triples keep a separate list of pointers. To reorder, the optimizer reorders the list, not the triples.",
    "dag": "Notice that b times minus c is computed twice. A D A G shares identical subtrees. Before making a node, mknode checks whether the same node exists, and reuses it.",
    "dag_tac": "From the D A G, the shared part is computed once. t five equals t two plus t two. Three temporaries instead of five.",
    "predict_dag": "Contest puzzle. a plus b, times a plus b, minus a plus b. How many D A G nodes? Count unique leaves and unique operators.",
    "dag_count": "Leaves a and b, that is two. One shared plus. One times, whose two children are both that plus. One minus. Five nodes in total.",
    # 7 · arrays
    "array1": "Indexed copies need an address. For a one dimensional array: base, plus index minus low, times width. Base one thousand, low one, width four, element six: one thousand twenty.",
    "array2": "Row major, two dimensions, counting from zero: base, plus row times columns plus column, times width. B has three rows and five columns. Base two thousand, width four. Find B two three.",
    "predict_arr": "Work it out before the answer appears.",
    "array_ans": "Two times five plus three is thirteen. Thirteen times four is fifty two. The address is two thousand fifty two.",
    # 8 · basic blocks
    "block_def": "A basic block is a straight run of instructions. Control enters only at the top and leaves only at the bottom. Think of a road with no junctions.",
    "listing": "This is the lecture's listing. It fills a ten by ten identity matrix. Look for the jumps first. They are lines nine, eleven and seventeen.",
    "rule1": "Leader rule one. The first instruction is a leader. That is line one.",
    "rule2": "Rule two. Every jump target is a leader. Nine jumps to three. Eleven jumps to two. Seventeen jumps to thirteen.",
    "predict_rule3": "Rule three. The instruction right after a jump is a leader. Which lines are those?",
    "rule3": "Ten follows nine, and twelve follows eleven. Seventeen is the last line, so nothing follows it. Leaders: one, two, three, ten, twelve and thirteen.",
    "blocks": "Each block runs from a leader up to the line before the next leader. That gives six blocks, B one to B six.",
    "graph": "Now the flow graph. Draw an edge for each jump, and a fall through edge to the next block, unless the block ends in a plain goto. Add entry and exit.",
    "loops": "Back edges show the loops. B three loops on itself. B six loops on itself. And B two, B three and B four form the outer loop. B two alone is not a loop.",
    # 9 · control flow
    "labels": "T A C has no if, while or for. Only labels and jumps. A label is a bookmark that a jump can go to.",
    "ifthen": "If a is less than b, add one to x. We must skip the body when the condition is false. So write the inverted test: if a greater or equal b, goto L one.",
    "predict_else": "Now add an else part. After the then part runs, where must control go next?",
    "ifelse": "It must skip the else part. So the then part ends with goto L two. The else part starts at L one, and both paths meet at L two.",
    "while": "The lecture's while loop. At label L one, test the inverted condition and leave to L two. Run the body. Then goto L one to test again.",
    "predict_for": "A for loop has an init, a test and a step. Where does the step, i equals i plus one, go?",
    "for": "Init runs once, before L one. The test sits at L one. The step comes after the body, at its own label L two, then goto L one. The exit is L three.",
    "dowhile": "A do while loop runs the body first and tests at the bottom. It jumps back when the condition is true. So here the test is not inverted.",
    # 10 · short-circuit, break, continue
    "shortc": "Inside a condition, A and B is short circuit. If A is false, the whole thing is false. Jump straight to the false exit, and B is never evaluated.",
    "breakcont": "Break leaves the loop, so it jumps to the exit label. Continue starts the next round. In a while loop that is the test. In a for loop, it is the step first.",
    "predict_cont": "In this for loop, if i equals three we continue. Which label should that jump go to?",
    "cont_ans": "L two, the step. Jumping to the test would skip i plus one, and the loop would never move on. Break jumps to L three, the exit.",
    "backpatch": "Sometimes a jump is written before its target exists. Leave the target blank and fill it in later. That is called backpatching.",
    "finish": "On paper, show each artifact: the A S T, a type table, the T A C with temporaries, the leaders with their rules, the block table and the flow graph. Now try the practice.",
}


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
        width=w, height=h, corner_radius=0.12, stroke_color=border,
        stroke_width=1.6, fill_color=fill_color, fill_opacity=1,
    ).move_to(at(x, y))


def chip(value, x, y, w, h=0.62, color=INK, size=26, mono=True):
    return VGroup(
        box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color in (INK, MUTED) else color),
        centered(value, x, y, size, color, mono=mono, width=w - 0.2),
    )


def row(name, value, x, y, *, w=4.80, color=INK, size=30):
    return VGroup(
        box(w, 0.92, x, y),
        left(name, x - w / 2 + 0.20, y + 0.24, 19, MUTED, bold=True, width=w - 0.40),
        left(value, x - w / 2 + 0.20, y - 0.14, size, color, mono=True, width=w - 0.40),
    )


def grid(headers, records, x0, y0, widths, h=0.48, size=22, colors=None):
    """A table whose cells are returned by (row, column); row 0 is the header."""
    cells = {}
    for r, values in enumerate([headers, *records]):
        cx = x0
        for c, (value, w) in enumerate(zip(values, widths)):
            color = MUTED if r == 0 else (colors or {}).get((r, c), INK)
            cells[r, c] = chip(value, cx + w / 2, y0 - r * h, w - 0.05, h - 0.06, color, size)
            cx += w
    return cells


def code(lines, x, y, size=26, gap=0.46, color=INK, width=None):
    """Left-aligned monospace lines; leading spaces become a measured indent."""
    em = label("0000000000", size, mono=True).get_width() / 10
    items = []
    for i, text in enumerate(lines):
        indent = len(text) - len(text.lstrip(" "))
        items.append(left(text.lstrip(" "), x + indent * em, y - i * gap, size, color, mono=True, width=width))
    return items


def node(value, x, y, color=INK, r=0.21, size=22, mono=True):
    return VGroup(
        Circle(radius=r, stroke_color=LINE if color in (INK, MUTED) else color, stroke_width=1.8,
               fill_color=FILLS.get(color, PANEL), fill_opacity=1).move_to(at(x, y)),
        centered(value, x, y, size, color, mono=mono),
    )


def link(p, q, rp=0.21, rq=0.21, color=LINE, width=2.2):
    p, q = at(*p), at(*q)
    unit = (q - p) / np.linalg.norm(q - p)
    return Line(p + rp * unit, q - rq * unit, stroke_color=color, stroke_width=width)


def arrow(points, color=MUTED, width=2.6, tip=0.17):
    pts = [at(*p) for p in points]
    unit = (pts[-1] - pts[-2]) / np.linalg.norm(pts[-1] - pts[-2])
    normal = np.array([-unit[1], unit[0], 0.0])
    end = pts[-1]
    parts = [Line(a, b, stroke_color=color, stroke_width=width) for a, b in zip(pts[:-2], pts[1:-1])]
    parts.append(Line(pts[-2], end - tip * 0.8 * unit, stroke_color=color, stroke_width=width))
    parts.append(Polygon(end, end - tip * unit + 0.45 * tip * normal, end - tip * unit - 0.45 * tip * normal,
                         fill_color=color, fill_opacity=1, stroke_width=0))
    return VGroup(*parts)


def tree(spec, edges, r=0.21, size=22):
    nodes = {key: node(value, x, y, color, r, size, mono) for key, (value, x, y, color, mono) in spec.items()}
    lines = VGroup(*[link(spec[a][1:3], spec[b][1:3], r, r) for a, b in edges])
    return nodes, lines


class TacFilm(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.scene_items = []
        self.chapters = []
        self.heading = None
        self.add(
            left("COMPILER DESIGN  /  AST, TYPES AND INTERMEDIATE CODE", -6.22, 3.54, 23, TEAL, bold=True),
            Line(at(-6.23, 2.50), at(6.23, 2.50), stroke_color=LINE, stroke_width=2),
            box(12.50, 4.70, 0, 0.02, fill_color=SURFACE),
            box(12.50, 1.16, 0, -3.02, fill_color=PANEL),
        )
        self.voice_paths = self.synthesize()
        for section in (
            self.pipeline, self.ast, self.types, self.check, self.tac,
            self.representations, self.arrays, self.blocks, self.control, self.jumps,
        ):
            section()
        if timeline := os.environ.get("CD_TAC_TIMELINE"):
            self.write_timeline(Path(timeline))

    # ---- machinery -------------------------------------------------------
    def synthesize(self):
        model = Path(os.environ.get("CD_TTS_DIR", Path.home() / ".local/share/compiler-study-tts"))
        cache = Path(os.environ.get("CD_TAC_VOICE_CACHE", "render-output/tac/voice"))
        cache.mkdir(parents=True, exist_ok=True)
        names = {key: hashlib.sha1(("af_heart|0.93|" + text).encode()).hexdigest()[:16]
                 for key, text in SPEECH.items()}
        missing = [[names[key], SPEECH[key]] for key in SPEECH if not (cache / f"{names[key]}.wav").exists()]
        if missing:
            run([str(model / "venv/bin/python"), "-c", SYNTHESIZE, str(model), str(cache)],
                input=json.dumps(missing), text=True, check=True)
        return {key: cache / f"{names[key]}.wav" for key in SPEECH}

    def write_timeline(self, path):
        duration = round(self.get_time(), 3)
        path.write_text(json.dumps({"chapters": self.chapters, "duration": duration}, indent=2) + "\n",
                        encoding="utf-8")
        ends = [chapter["time"] for chapter in self.chapters[1:]] + [duration]
        with path.with_name("chapters.ffmeta").open("w", encoding="utf-8") as metadata:
            print(";FFMETADATA1\ntitle=AST, types and intermediate code", file=metadata)
            for chapter, end in zip(self.chapters, ends):
                print(f'\n[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(chapter["time"] * 1000)}'
                      f'\nEND={round(end * 1000)}\ntitle={chapter["title"]}', file=metadata)

    def chapter(self, title, step, *items):
        time = round(self.get_time(), 3)
        self.chapters.append({"title": title, "step": step, "time": time})
        print(f"{time:.2f} | {title}", flush=True)
        if self.scene_items:
            self.clear(*self.scene_items)
        heading = left(title, -6.22, 2.99, 45, bold=True, width=11.5)
        self.reveal(heading, *items)

    def reveal(self, *items):
        self.play(*(FadeIn(item) for item in items), run_time=0.30)
        self.scene_items.extend(items)

    def clear(self, *items):
        self.play(*(FadeOut(item) for item in items), run_time=0.22)
        for item in items:
            self.scene_items.remove(item)

    def clear_board(self):
        """Remove everything except the chapter heading."""
        self.clear(*self.scene_items[1:])

    def swap(self, old, new):
        self.play(FadeOut(old), FadeIn(new), run_time=0.30)
        self.scene_items[self.scene_items.index(old)] = new

    def copy(self, source, target):
        self.play(TransformFromCopy(source, target, path_arc=-0.13), run_time=0.55)
        self.scene_items.append(target)

    def tint(self, item, color):
        """Recolour a chip or node in place: border and text take the colour."""
        shape, text = item[0], item[1]
        self.play(shape.animate.set_stroke(color).set_fill(FILLS.get(color, PANEL), 1),
                  text.animate.set_fill(color), run_time=0.35)

    def cue(self, key, motion=None, *, at_fraction=0.28, hold=0.48):
        path = self.voice_paths[key]
        with wave.open(str(path)) as clip:
            duration = clip.getnframes() / clip.getframerate()
        caption = left(fill(SPEECH[key], width=96), -5.96, -3.02, 26, width=11.91)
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

    # ---- 1 · pipeline ----------------------------------------------------
    def pipeline(self):
        names = ("source", "parser", "AST", "type check", "TAC", "basic blocks")
        xs = [-5.25 + i * 2.10 for i in range(6)]
        stages = [chip(name, x, 1.55, 1.72, 0.70, INK, 24, mono=False) for name, x in zip(names, xs)]
        links = [arrow([(xs[i] + 0.88, 1.55), (xs[i + 1] - 0.88, 1.55)], DIM) for i in range(5)]
        self.chapter("Where this block starts", 1, *stages, *links)

        def done():
            self.tint(stages[1], TEAL)
            self.reveal(centered("grammar checked ✓", xs[1], 0.95, 20, TEAL))

        self.cue("open", done, at_fraction=0.25)

        def jobs():
            for i, note in ((2, "keep meaning"), (3, "types fit?"), (4, "1 op per line")):
                self.tint(stages[i], GOLD)
                self.reveal(centered(note, xs[i], 0.95, 20, GOLD))
                self.wait(1.4)

        self.cue("jobs", jobs, at_fraction=0.12)
        grammar = [
            left("E → E + T | T", -5.70, 0.05, 28, INK, mono=True),
            left("T → T * F | F", -5.70, -0.50, 28, INK, mono=True),
            left("F → ( E ) | id", -5.70, -1.05, 28, INK, mono=True),
            left("lower level = binds tighter", -5.70, -1.70, 22, MUTED),
        ]
        self.cue("recap", lambda: self.reveal(left("RECAP  ·  EXPRESSION GRAMMAR", -5.70, 0.55, 20, TEAL, bold=True),
                                              *grammar))
        self.cue("example", lambda: self.reveal(
            left("THE LINE WE FOLLOW", 0.60, 0.55, 20, GOLD, bold=True),
            chip("x = (a + b) * c", 3.15, -0.15, 5.10, 0.80, GOLD, 34),
            left("a, b : int      c, x : real", 0.70, -1.05, 25, MUTED, mono=True),
        ))

    # ---- 2 · parse tree vs AST ---------------------------------------------
    def ast(self):
        spec = {
            "E0": ("E", -3.0, 2.05, INK, False), "T0": ("T", -3.0, 1.55, INK, False),
            "T1": ("T", -4.0, 1.05, INK, False), "*": ("*", -3.0, 1.05, INK, True), "F1": ("F", -2.0, 1.05, INK, False),
            "F2": ("F", -4.0, 0.55, INK, False), "c": ("c", -2.0, 0.55, INK, True),
            "(": ("(", -5.0, 0.05, INK, True), "E1": ("E", -4.0, 0.05, INK, False), ")": (")", -3.0, 0.05, INK, True),
            "E2": ("E", -4.8, -0.45, INK, False), "+": ("+", -4.0, -0.45, INK, True), "T2": ("T", -3.2, -0.45, INK, False),
            "T3": ("T", -4.8, -0.95, INK, False), "F3": ("F", -3.2, -0.95, INK, False),
            "F4": ("F", -4.8, -1.45, INK, False), "b": ("b", -3.2, -1.45, INK, True),
            "a": ("a", -4.8, -1.95, INK, True),
        }
        edges = [("E0", "T0"), ("T0", "T1"), ("T0", "*"), ("T0", "F1"), ("T1", "F2"), ("F1", "c"),
                 ("F2", "("), ("F2", "E1"), ("F2", ")"), ("E1", "E2"), ("E1", "+"), ("E1", "T2"),
                 ("E2", "T3"), ("T2", "F3"), ("T3", "F4"), ("F3", "b"), ("F4", "a")]
        nodes, lines = tree(spec, edges)
        self.chapter("Parse tree or AST?", 4, left("PARSE TREE", -5.95, 2.05, 20, TEAL, bold=True))
        count = left("18 nodes", -1.55, -1.95, 28, TEAL, bold=True)

        def grow():
            self.play(FadeIn(lines), *(FadeIn(n) for n in nodes.values()), run_time=1.4)
            self.scene_items.extend([lines, *nodes.values()])
            self.wait(2.2)
            self.reveal(count)

        self.cue("ptree", grow, at_fraction=0.10)
        self.reveal(left("AST  ·  how many nodes?", 0.55, 2.05, 20, GOLD, bold=True))
        self.cue("predict_ast", hold=4.2)

        def delims():
            self.tint(nodes["("], RED)
            self.tint(nodes[")"], RED)
            self.reveal(left("( )  delimiters", -1.55, 0.05, 22, RED, mono=True))

        self.cue("delims", delims, at_fraction=0.30)

        def chains():
            for key in ("E0", "T1", "E2", "T3", "T2"):
                self.tint(nodes[key], GOLD)
            self.reveal(left("E → T, T → F  chains", -1.55, -0.45, 22, GOLD, mono=True))

        self.cue("chains", chains, at_fraction=0.30)
        ast_spec = {
            "*": ("*", 3.55, 1.35, TEAL, True), "+": ("+", 2.45, 0.30, TEAL, True), "c": ("c", 4.65, 0.30, INK, True),
            "a": ("a", 1.80, -0.75, INK, True), "b": ("b", 3.10, -0.75, INK, True),
        }
        ast_nodes, ast_lines = tree(ast_spec, [("*", "+"), ("*", "c"), ("+", "a"), ("+", "b")], r=0.30, size=32)

        def build():
            for key in ("*", "+", "c", "a", "b"):
                self.copy(nodes[key], ast_nodes[key])
            self.play(FadeIn(ast_lines), run_time=0.4)
            self.scene_items.append(ast_lines)
            self.reveal(left("5 nodes", 4.75, -0.75, 28, TEAL, bold=True))

        self.cue("ast", build, at_fraction=0.08)
        self.cue("mknode", lambda: self.reveal(
            left("mknode('*', +, c)    mkleaf(id, entry)", 0.55, -1.45, 20, MUTED, mono=True, width=5.6),
            left("E → ( E1 )   E.nptr = E1.nptr   no node", 0.55, -1.95, 20, GOLD, mono=True, width=5.6),
        ), at_fraction=0.20)
        self.clear_board()
        source = chip("{ x = a + b; if (x > 0) y = x; }", 0.0, 1.85, 8.6, 0.66, INK, 26)
        self.reveal(source)
        stmt = {
            "B": ("Block", 0.0, 0.95, TEAL, False), "A1": ("Assign", -2.6, 0.15, TEAL, False),
            "I": ("IfStmt", 2.6, 0.15, TEAL, False), "x1": ("x", -3.4, -0.75, INK, True),
            "p": ("+", -1.8, -0.75, INK, True), "g": (">", 1.6, -0.75, INK, True),
            "A2": ("Assign", 3.6, -0.75, TEAL, False), "a": ("a", -2.3, -1.65, INK, True),
            "b": ("b", -1.3, -1.65, INK, True), "x2": ("x", 1.1, -1.65, INK, True), "0": ("0", 2.1, -1.65, INK, True),
            "y": ("y", 3.1, -1.65, INK, True), "x3": ("x", 4.1, -1.65, INK, True),
        }
        st_edges = [("B", "A1"), ("B", "I"), ("A1", "x1"), ("A1", "p"), ("I", "g"), ("I", "A2"), ("p", "a"),
                    ("p", "b"), ("g", "x2"), ("g", "0"), ("A2", "y"), ("A2", "x3")]
        st_nodes = {k: node(v, x, y, c, 0.27 if len(v) == 1 else 0.40, 20 if len(v) > 1 else 24, m)
                    for k, (v, x, y, c, m) in stmt.items()}
        st_lines = VGroup(*[link(stmt[p][1:3], stmt[q][1:3], 0.30, 0.30) for p, q in st_edges])
        for key, item in st_nodes.items():
            if len(stmt[key][0]) > 1:
                item[0].stretch_to_fit_width(1.25)
        self.cue("block_ast", lambda: self.reveal(st_lines, *st_nodes.values(), left(
            "{ } → Block      ;  → gone      if ( ) → IfStmt", -5.9, -2.12, 21, GOLD, mono=True, width=11.6)),
            at_fraction=0.12)

    # ---- 3 · types -----------------------------------------------------------
    def types(self):
        self.chapter("Types are rules checked before running", 9)
        static = row("STATIC  ·  compile time", "C, Java", -3.15, 1.70, w=5.6, color=TEAL)
        dynamic = row("DYNAMIC  ·  run time", "Python", 3.15, 1.70, w=5.6, color=GOLD)
        self.cue("static", lambda: self.reveal(static, dynamic), at_fraction=0.25)
        self.cue("bounds", lambda: self.reveal(
            left("int x[100];  …  x[i]   → bounds check waits for run time", -5.95, 0.85, 23, GOLD, mono=True,
                 width=11.8)))
        self.cue("terms", lambda: self.reveal(
            left("type system = rules giving types   ·   type checker = implements them   ·   sound = no run-time type errors",
                 -5.95, 0.30, 21, MUTED, width=11.8)))
        self.clear_board()
        cells = grid(("constructor", "type expression", "example"), [
            ("array", "array(I, T)", "array(0..99, int)"),
            ("product", "T1 × T2", "int × int"),
            ("record", "record(fields)", "struct { double r; int i; }"),
            ("pointer", "pointer(T)", "pointer(int)"),
            ("function", "D → R", "double × char → int"),
        ], -5.95, 2.00, (2.2, 3.0, 4.6), h=0.50, size=21)
        self.cue("constructors", lambda: self.reveal(*cells.values(),
                                                     left("basic: int, real, char, boolean, void, type_error",
                                                          -5.95, -1.10, 21, MUTED, mono=True)), at_fraction=0.35)

        def function():
            self.tint(cells[5, 2], TEAL)
            self.reveal(left("int f(double x, char y)   →   double × char → int", -5.95, -1.60, 24, TEAL, mono=True,
                             width=11.6),
                        left("array ✓ constructor      assignment ✗  comparison ✗  branch ✗", -5.95, -2.07, 21,
                             GOLD, mono=True, width=11.6))

        self.cue("function", function, at_fraction=0.10)
        self.clear_board()
        decls = code(["type vector = array [1..10] of real", "type weight = array [1..10] of real",
                      "var x, y : vector;", "var z    : weight;"], -5.95, 1.95, 24, 0.48)
        self.reveal(*decls)
        self.reveal(left("x and z the same type?", 1.20, 1.47, 26, GOLD, bold=True))
        self.cue("predict_equiv", hold=4.0)
        self.cue("name_eq", lambda: self.reveal(
            row("NAME equivalence", "x, z differ", -3.15, -0.45, w=5.6, color=RED),
            row("STRUCTURAL equivalence", "x, z match", 3.15, -0.45, w=5.6, color=TEAL),
        ), at_fraction=0.10)
        self.cue("cycle", lambda: self.reveal(left(
            "type link = ↑cell;   cell = record x: int, next: link   → cycle", -5.95, -1.55, 22, MUTED,
            mono=True, width=11.8)))

    # ---- 4 · type checking --------------------------------------------------------
    def check(self):
        spec = {
            "=": ("=", -3.20, 1.80, INK, True), "x": ("x", -4.60, 0.80, INK, True),
            "*": ("*", -1.80, 0.80, INK, True), "+": ("+", -2.90, -0.20, INK, True),
            "c": ("c", -0.70, -0.20, INK, True), "a": ("a", -3.70, -1.20, INK, True),
            "b": ("b", -2.10, -1.20, INK, True),
        }
        nodes, lines = tree(spec, [("=", "x"), ("=", "*"), ("*", "+"), ("*", "c"), ("+", "a"), ("+", "b")],
                            r=0.27, size=28)
        self.chapter("Type-check the statement bottom-up", 13, lines, *nodes.values(),
                     left("post-order: children → parent", -5.95, -1.95, 21, MUTED))
        header = grid(("node", "rule", "type"), [], 0.30, 2.00, (1.30, 3.20, 1.40), h=0.50, size=20)
        self.cue("postorder", lambda: self.reveal(*header.values()), at_fraction=0.5)
        rows = []

        def add(r, values, color=INK):
            cells = grid(("", "", ""), [values], 0.30, 2.00 - (r - 1) * 0.50, (1.30, 3.20, 1.40), h=0.50, size=20,
                         colors={(1, 2): color})
            items = [cells[1, c] for c in range(3)]
            rows.append(items)
            self.reveal(*items)

        def tag(key, text, color, dx=0.55, dy=0.0):
            x, y = spec[key][1:3]
            self.reveal(left(text, x + dx - 0.05, y + dy, 20, color, mono=True))

        def leaves():
            for key, ty in (("a", "int"), ("b", "int"), ("c", "real"), ("x", "real")):
                tag(key, ty, MUTED, 0.30, -0.40)
            add(1, ("a, b, c", "lookup in symbol table", "int,int,real"))

        self.cue("leaves", leaves, at_fraction=0.15)

        def plus():
            self.tint(nodes["+"], TEAL)
            tag("+", "int", TEAL, 0.38)
            add(2, ("a + b", "int + int → int", "int"), TEAL)

        self.cue("plus", plus, at_fraction=0.20)
        self.tint(nodes["*"], GOLD)
        self.cue("predict_times", hold=4.0)

        def widen():
            tag("*", "real", GOLD, 0.38)
            add(3, ("(a+b) * c", "int * real → real (widen)", "real"), GOLD)
            self.reveal(chip("inttofloat", -4.60, -0.20, 1.80, 0.50, GOLD, 20),
                        arrow([(-3.68, -0.05), (-2.42, 0.28)], GOLD, 2.2, 0.13))

        self.cue("widen", widen, at_fraction=0.20)

        def assign():
            self.tint(nodes["="], TEAL)
            add(4, ("x = …", "real = real", "void ✓"), TEAL)

        self.cue("assign", assign, at_fraction=0.30)
        self.cue("narrowing", lambda: add(5, ("i = x + 1", "int ≠ real (narrow)", "type_error"), RED), at_fraction=0.55)
        self.cue("bool_rules", lambda: self.reveal(
            left("E1 < E2 → boolean   E1 and E2 → both boolean", 0.30, -0.98, 20, MUTED, mono=True, width=5.9),
            left("if E / while E → E must be boolean", 0.30, -1.34, 20, MUTED, mono=True, width=5.9),
        ), at_fraction=0.20)
        self.cue("coercion", lambda: self.reveal(
            left("coercion = implicit (compiler)", 0.30, -1.74, 22, TEAL, width=5.9),
            left("cast = explicit, e.g. (float) i", 0.30, -2.10, 22, MUTED, width=5.9),
        ), at_fraction=0.20)

    # ---- 5 · TAC -----------------------------------------------------------------
    def tac(self):
        self.chapter("Three-address code: one operator per line", 16,
                     chip("x = y op z", -3.20, 1.75, 4.2, 0.80, TEAL, 36))
        self.cue("format", lambda: self.reveal(
            left("result", -4.70, 0.95, 21, GOLD), left("operand 1", -3.55, 0.95, 21, GOLD),
            left("operand 2", -1.90, 0.95, 21, GOLD),
            left("at most ONE operator on the right", -5.30, 0.45, 23, MUTED),
        ), at_fraction=0.35)
        self.cue("assembly", lambda: self.reveal(
            left("x = a + b * c", 1.10, 1.75, 30, RED, mono=True), left("✗ two operators", 4.00, 1.75, 22, RED),
            left("t1 = b * c", 1.10, 1.15, 30, TEAL, mono=True), left("✓ one job", 4.00, 1.15, 22, TEAL),
        ), at_fraction=0.10)
        self.cue("operands", lambda: self.reveal(
            chip("t1 = y * 2", 3.15, 0.25, 3.8, 0.66, INK, 28),
            left("t1 temporary · y name · 2 constant", 1.25, -0.35, 22, GOLD, width=4.9),
        ), at_fraction=0.10)
        self.clear_board()
        cells = grid(("form", "kind", "example"), [
            ("x = y op z", "binary (arith, relop, and/or)", "t2 = a < b"),
            ("x = op y", "unary", "t1 = minus c"),
            ("x = y", "copy", "a = t5"),
            ("goto L", "unconditional jump", "goto L1"),
            ("if x relop y goto L", "conditional jump", "if j <= 10 goto (3)"),
            ("param x / call p, n", "procedure call", "param x; call p, 1"),
            ("x = y[i]  x[i] = y", "indexed copy", "a[t4] = 0.0"),
            ("x = &y  x = *y", "address / pointer", "p = &a"),
        ], -5.95, 2.05, (3.40, 4.40, 4.00), h=0.47, size=19)
        self.cue("kinds", lambda: self.reveal(*cells.values()), at_fraction=0.18)
        self.clear_board()
        spec = {
            "*": ("*", -3.60, 1.70, INK, True), "+": ("+", -4.60, 0.80, INK, True), "c": ("c", -2.60, 0.80, INK, True),
            "a": ("a", -5.30, -0.10, INK, True), "b": ("b", -3.90, -0.10, INK, True),
        }
        nodes, lines = tree(spec, [("*", "+"), ("*", "c"), ("+", "a"), ("+", "b")], r=0.27, size=28)
        self.reveal(lines, *nodes.values(), left("x = (a + b) * c", -5.90, -0.95, 26, MUTED, mono=True),
                    left("widen marked at *", -5.90, -1.45, 21, GOLD))
        self.cue("newtemp", lambda: self.reveal(
            left("newtemp() → t1, t2, t3, …", 0.20, 2.00, 24, TEAL, mono=True)), at_fraction=0.35)
        self.cue("predict_first", hold=3.6)
        lines_out = code(["t1 = a + b", "t2 = inttofloat t1", "t3 = t2 * c", "x  = t3"], 0.40, 1.30, 30, 0.58)
        focus = {"gen1": "+", "gen3": "*"}
        for key, out in zip(("gen1", "gen2", "gen3", "gen4"), lines_out):
            def emit(out=out, key=key):
                if key in focus:
                    self.tint(nodes[focus[key]], TEAL)
                self.reveal(out)
            self.cue(key, emit, at_fraction=0.30, hold=0.6)
        self.reveal(left("3 temporaries (+, inttofloat, *) · copy makes none", 0.40, -1.20, 20, MUTED, width=5.7))
        self.clear_board()
        q = chip("x = a + b * c", -3.20, 1.75, 4.6, 0.75, GOLD, 32)
        self.reveal(q)
        self.cue("contest_predict", hold=3.6)
        self.cue("contest", lambda: self.reveal(
            *code(["t1 = b * c", "t2 = a + t1", "x  = t2"], -5.20, 0.85, 28, 0.52, TEAL),
            left("✗  t1 = a + b  ignores precedence", -5.20, -0.85, 22, RED),
        ), at_fraction=0.10)
        puzzle = code(["(a + b) * (c - d) / e", "t1 = a + b", "t2 = c - d", "t3 = t1 * t2", "t4 = t3 / e"],
                      1.00, 1.75, 26, 0.48)
        puzzle[0].set_fill(GOLD)

        def count():
            self.reveal(puzzle[0])
            self.wait(1.6)
            self.reveal(*puzzle[1:])
            self.reveal(left("4 operators → 4 temporaries", 1.00, -0.75, 24, TEAL, bold=True))

        self.cue("count", count, at_fraction=0.05)
        self.cue("relational", lambda: self.reveal(left(
            "flag = a < b and c < d  →  t1 = a < b · t2 = c < d · t3 = t1 and t2 · flag = t3", -5.90, -1.70, 20,
            MUTED, mono=True, width=11.8)), at_fraction=0.30)

    # ---- 6 · representations ------------------------------------------------------------------
    def representations(self):
        lines = code(["t1 = minus c", "t2 = b * t1", "t3 = minus c", "t4 = b * t3", "t5 = t2 + t4", "a  = t5"],
                     -5.95, 1.55, 24, 0.45)
        self.chapter("Quadruples, triples and the DAG", 23,
                     left("a = b * -c + b * -c", -5.95, 2.05, 24, GOLD, mono=True))
        self.cue("tac6", lambda: self.reveal(*lines), at_fraction=0.45)
        quads = grid(("#", "op", "arg1", "arg2", "result"), [
            ("0", "minus", "c", "", "t1"), ("1", "*", "b", "t1", "t2"), ("2", "minus", "c", "", "t3"),
            ("3", "*", "b", "t3", "t4"), ("4", "+", "t2", "t4", "t5"), ("5", "=", "t5", "", "a"),
        ], -1.70, 2.05, (0.55, 1.20, 0.95, 0.95, 1.10), h=0.45, size=19)
        self.cue("quads", lambda: self.reveal(left("QUADRUPLES", -1.70, -1.20, 19, TEAL, bold=True),
                                              *quads.values()), at_fraction=0.10)
        triples = grid(("#", "op", "arg1", "arg2"), [
            ("0", "minus", "c", ""), ("1", "*", "b", "(0)"), ("2", "minus", "c", ""),
            ("3", "*", "b", "(2)"), ("4", "+", "(1)", "(3)"), ("5", "=", "a", "(4)"),
        ], 3.30, 2.05, (0.55, 1.10, 0.85, 0.85), h=0.45, size=19, colors={(2, 3): GOLD, (5, 2): GOLD, (5, 3): GOLD})
        self.cue("triples", lambda: self.reveal(left("TRIPLES", 3.30, -1.20, 19, TEAL, bold=True),
                                                *triples.values()), at_fraction=0.10)
        self.cue("indirect", lambda: self.reveal(left(
            "INDIRECT TRIPLES  ·  35 → (0)  36 → (1)  …  40 → (5)   reorder the pointer list", -5.95, -1.75, 20,
            GOLD, mono=True, width=11.8)), at_fraction=0.40)
        self.clear_board()
        dag_spec = {
            "+": ("+", -3.00, 1.80, INK, True), "*": ("*", -3.00, 0.75, TEAL, True),
            "b": ("b", -4.10, -0.30, INK, True), "m": ("minus", -1.90, -0.30, TEAL, True),
            "c": ("c", -1.90, -1.35, INK, True),
        }
        dag_nodes = {k: node(v, x, y, color, 0.30 if len(v) == 1 else 0.50, 26 if len(v) == 1 else 20, m)
                     for k, (v, x, y, color, m) in dag_spec.items()}
        dag_lines = VGroup(
            link((-3.00, 1.80), (-3.00, 0.75), 0.30, 0.30, TEAL, 2.6), link((-3.00, 0.75), (-4.10, -0.30), 0.30, 0.30),
            link((-3.00, 0.75), (-1.90, -0.30), 0.30, 0.50), link((-1.90, -0.30), (-1.90, -1.35), 0.50, 0.30),
        )
        twin = arrow([(-2.75, 1.62), (-2.10, 1.20), (-2.72, 0.90)], TEAL, 2.6)
        self.cue("dag", lambda: self.reveal(dag_lines, twin, *dag_nodes.values(),
                                            left("both children of + point to the same *", -5.95, -1.95, 21, TEAL,
                                                 width=5.6)), at_fraction=0.40)
        self.cue("dag_tac", lambda: self.reveal(
            *code(["t1 = minus c", "t2 = b * t1", "t5 = t2 + t2", "a  = t5"], 0.60, 1.80, 28, 0.52, TEAL),
            left("3 temporaries, not 5", 0.60, -0.35, 24, TEAL, bold=True),
        ), at_fraction=0.30)
        self.clear_board()
        self.reveal(chip("(a + b) * (a + b) - (a + b)", -2.6, 1.80, 6.8, 0.72, GOLD, 30),
                    left("DAG nodes = ?", 1.40, 1.80, 28, GOLD, bold=True))
        self.cue("predict_dag", hold=4.5)
        dag2 = {
            "-": ("-", -3.0, 0.95, TEAL, True), "*": ("*", -4.2, 0.0, TEAL, True), "+": ("+", -2.6, -0.85, TEAL, True),
            "a": ("a", -3.3, -1.80, INK, True), "b": ("b", -1.9, -1.80, INK, True),
        }
        d_nodes = {k: node(v, x, y, color, 0.28, 26) for k, (v, x, y, color, _) in dag2.items()}
        d_lines = VGroup(
            link((-3.0, 0.95), (-4.2, 0.0), 0.28, 0.28), link((-3.0, 0.95), (-2.6, -0.85), 0.28, 0.28),
            arrow([(-4.25, -0.28), (-3.75, -0.95), (-2.88, -0.92)], LINE, 2.2, 0.12),
            arrow([(-3.95, -0.08), (-3.15, -0.25), (-2.80, -0.64)], LINE, 2.2, 0.12),
            link((-2.6, -0.85), (-3.3, -1.80), 0.28, 0.28), link((-2.6, -0.85), (-1.9, -1.80), 0.28, 0.28),
        )
        listing = code(["n1 = leaf a", "n2 = leaf b", "n3 = +(n1, n2)   reused ×3", "n4 = *(n3, n3)", "n5 = -(n4, n3)"],
                       0.20, 0.95, 24, 0.46)

        def count():
            self.reveal(d_lines, *d_nodes.values())
            self.wait(1.2)
            self.reveal(*listing)
            self.reveal(left("2 leaves + 3 operators = 5", 0.20, -1.55, 26, TEAL, bold=True))

        self.cue("dag_count", count, at_fraction=0.05)

    # ---- 7 · arrays -------------------------------------------------------------------------------
    def arrays(self):
        self.chapter("Array address puzzles", 27,
                     left("1-D", -5.95, 1.95, 22, TEAL, bold=True),
                     left("addr = base + (i − low) × width", -5.20, 1.95, 28, INK, mono=True))
        self.cue("array1", lambda: self.reveal(
            left("A[6]:  1000 + (6 − 1) × 4  =  1020", -5.20, 1.30, 28, TEAL, mono=True)), at_fraction=0.55)
        self.cue("array2", lambda: self.reveal(
            left("2-D", -5.95, 0.45, 22, GOLD, bold=True),
            left("addr = base + (i × ncols + j) × width", -5.20, 0.45, 28, INK, mono=True),
            left("B[3][5], base 2000, width 4  →  B[2][3] = ?", -5.20, -0.20, 28, GOLD, mono=True),
        ), at_fraction=0.20)
        self.cue("predict_arr", hold=4.0)
        self.cue("array_ans", lambda: self.reveal(
            left("2000 + (2 × 5 + 3) × 4  =  2000 + 13 × 4  =  2052", -5.20, -0.95, 28, TEAL, mono=True,
                 width=11.0)), at_fraction=0.10)

    # ---- 8 · basic blocks -------------------------------------------------------------------------
    def blocks(self):
        tac = ["i = 1", "j = 1", "t1 = 10 * i", "t2 = t1 + j", "t3 = 8 * t2", "t4 = t3 - 88", "a[t4] = 0.0",
               "j = j + 1", "if j <= 10 goto (3)", "i = i + 1", "if i <= 10 goto (2)", "i = 1", "t5 = i - 1",
               "t6 = 88 * t5", "a[t6] = 1.0", "i = i + 1", "if i <= 10 goto (13)"]
        lines = []
        for i, text in enumerate(tac):
            col, r = (0, i) if i < 9 else (1, i - 9)
            x = -5.55 + col * 3.55
            y = 2.05 - r * 0.465
            lines.append(VGroup(left(f"{i + 1:>2})", x - 0.55, y, 21, DIM, mono=True),
                                left(text, x, y, 21, INK, mono=True, width=2.85)))
        self.chapter("Leaders, basic blocks and the flow graph", 28)
        self.cue("block_def", lambda: self.reveal(left("enter only at the top · leave only at the bottom",
                                                       1.45, 2.05, 21, MUTED, width=4.7)), at_fraction=0.30)

        def show_listing():
            self.reveal(*lines)
            self.wait(1.8)
            for n in (9, 11, 17):
                self.play(lines[n - 1][1].animate.set_fill(GOLD), run_time=0.25)

        self.cue("listing", show_listing, at_fraction=0.10)
        leader_note = []

        def mark(numbers, color):
            for n in numbers:
                self.play(lines[n - 1][0].animate.set_fill(color), lines[n - 1][1].animate.set_fill(color),
                          run_time=0.22)

        def rule(r, text, numbers, color):
            item = left(text, 1.45, 1.45 - r * 0.55, 22, color, width=4.7)
            leader_note.append(item)
            self.reveal(item)
            mark(numbers, color)

        self.cue("rule1", lambda: rule(0, "Rule 1 · first instruction → 1", (1,), TEAL), at_fraction=0.20)
        self.cue("rule2", lambda: rule(1, "Rule 2 · jump targets → 3, 2, 13", (3, 2, 13), TEAL), at_fraction=0.20)
        self.cue("predict_rule3", hold=3.6)
        self.cue("rule3", lambda: (rule(2, "Rule 3 · after a jump → 10, 12", (10, 12), TEAL),
                                   self.reveal(left("Leaders: 1, 2, 3, 10, 12, 13", 1.45, -0.35, 25, TEAL,
                                                    bold=True))), at_fraction=0.20)
        summary = left("B1 = 1 · B2 = 2 · B3 = 3–9 · B4 = 10–11 · B5 = 12 · B6 = 13–17", 1.45, -0.95, 19, GOLD,
                       mono=True, width=4.75)
        summary2 = left("6 blocks", 1.45, -1.45, 26, GOLD, bold=True)
        self.cue("blocks", lambda: self.reveal(summary, summary2), at_fraction=0.35)
        self.clear_board()
        table = grid(("block", "lines", "ends with"), [
            ("B1", "1", "fall through"), ("B2", "2", "fall through"), ("B3", "3–9", "if … goto B3"),
            ("B4", "10–11", "if … goto B2"), ("B5", "12", "fall through"), ("B6", "13–17", "if … goto B6"),
        ], -5.95, 2.00, (1.05, 1.25, 2.55), h=0.50, size=19)
        self.reveal(*table.values())
        ys = {"ENTRY": 2.08, "B1": 1.50, "B2": 0.90, "B3": 0.30, "B4": -0.30, "B5": -0.90, "B6": -1.50, "EXIT": -2.08}
        gx = 2.20
        graph = {k: chip(k, gx, y, 1.40 if k.startswith("B") else 1.20, 0.38, INK if k.startswith("B") else MUTED, 19,
                         mono=False) for k, y in ys.items()}
        order = list(ys)
        down = [arrow([(gx, ys[a] - 0.19), (gx, ys[b] + 0.19)], MUTED, 2.2, 0.12) for a, b in zip(order, order[1:])]
        loop3 = arrow([(gx + 0.70, ys["B3"] + 0.08), (gx + 1.10, ys["B3"] + 0.08), (gx + 1.10, ys["B3"] - 0.08),
                       (gx + 0.70, ys["B3"] - 0.08)], GOLD, 2.4, 0.12)
        loop6 = arrow([(gx + 0.70, ys["B6"] + 0.08), (gx + 1.10, ys["B6"] + 0.08), (gx + 1.10, ys["B6"] - 0.08),
                       (gx + 0.70, ys["B6"] - 0.08)], GOLD, 2.4, 0.12)
        back42 = arrow([(gx + 0.70, ys["B4"]), (gx + 1.75, ys["B4"]), (gx + 1.75, ys["B2"]), (gx + 0.70, ys["B2"])],
                       GOLD, 2.4, 0.13)

        def draw():
            self.reveal(*graph.values())
            self.reveal(*down)
            self.wait(1.0)
            self.reveal(loop3, back42, loop6)

        self.cue("graph", draw, at_fraction=0.18)

        def loops():
            for k in ("B2", "B3", "B4"):
                self.tint(graph[k], TEAL)
            self.reveal(left("loops: {B3}  {B6}  {B2, B3, B4}", -5.95, -1.55, 22, TEAL, mono=True, width=5.2),
                        left("B2 alone: no edge back to itself", -5.95, -2.05, 20, MUTED, width=5.2))

        self.cue("loops", loops, at_fraction=0.30)

    # ---- 9 · control flow ----------------------------------------------------------------------------
    def control(self):
        self.chapter("If and loops become jumps", 33)
        self.cue("labels", lambda: self.reveal(left("labels  L1, L2, …  =  bookmarks a jump can reach", -5.95, 2.05, 22,
                                                    MUTED, width=11.5)), at_fraction=0.30)
        src = left("if (a < b) x = x + 1;", -5.95, 1.40, 26, GOLD, mono=True)
        out = code(["    if a >= b goto L1", "    t1 = x + 1", "    x = t1", "L1:"], -5.95, 0.75, 24, 0.44)
        out[0].set_fill(TEAL)
        self.cue("ifthen", lambda: self.reveal(src, *out), at_fraction=0.45)
        src2 = left("if (a < b) m = b - a; else m = a - b;", 0.20, 1.40, 22, GOLD, mono=True, width=5.9)
        self.reveal(src2)
        self.cue("predict_else", hold=3.6)
        out2 = code(["    if a >= b goto L1", "    t1 = b - a", "    m = t1", "    goto L2", "L1: t2 = a - b",
                     "    m = t2", "L2:"], 0.20, 0.75, 22, 0.40)
        out2[3].set_fill(TEAL)
        self.cue("ifelse", lambda: self.reveal(*out2), at_fraction=0.15)
        self.clear_board()
        w_src = VGroup(*code(["while (i < n) {", "  s = s + i; i = i + 1; }"], -5.95, 2.05, 20, 0.36, GOLD, 3.9))
        w_out = code(["L1: if i >= n goto L2", "    s = s + i", "    i = i + 1", "    goto L1", "L2:"],
                     -5.95, 1.15, 23, 0.44)
        w_out[0].set_fill(TEAL)
        w_out[3].set_fill(TEAL)
        self.cue("while", lambda: self.reveal(left("WHILE", -5.95, -1.15, 18, TEAL, bold=True), w_src, *w_out),
                 at_fraction=0.10)
        f_src = VGroup(*code(["for (i = 1; i <= 10;", "     i = i + 1) s = s + i;"], -1.85, 2.05, 20, 0.36, GOLD, 3.9))
        self.reveal(f_src)
        self.cue("predict_for", hold=3.6)
        f_out = code(["    i = 1", "L1: if i > 10 goto L3", "    s = s + i", "L2: i = i + 1", "    goto L1", "L3:"],
                     -1.85, 1.15, 23, 0.44)
        f_out[3].set_fill(GOLD)
        f_out[1].set_fill(TEAL)
        self.cue("for", lambda: self.reveal(left("FOR", -1.85, -1.55, 18, TEAL, bold=True), *f_out), at_fraction=0.10)
        d_src = VGroup(*code(["do { s = s + i; i = i + 1; }", "while (i <= n);"], 2.30, 2.05, 20, 0.36, GOLD, 3.85))
        d_out = code(["L1: s = s + i", "    i = i + 1", "    if i <= n goto L1"], 2.30, 1.15, 23, 0.44)
        d_out[2].set_fill(TEAL)
        self.cue("dowhile", lambda: self.reveal(left("DO-WHILE", 2.30, -0.25, 18, TEAL, bold=True), d_src, *d_out,
                                                left("test at bottom, NOT inverted", 2.30, -0.70, 21, MUTED,
                                                     width=3.8)), at_fraction=0.20)

    # ---- 10 · short-circuit, break, continue -------------------------------------------------------------
    def jumps(self):
        self.chapter("Short-circuit, break and continue", 38)
        sc = code(["if (a < b && c < d) x = 1; else x = 0;", "    if a >= b goto L1     ← A false: skip B",
                   "    if c >= d goto L1", "    x = 1", "    goto L2", "L1: x = 0", "L2:"], -5.95, 2.05, 20, 0.40)
        sc[0].set_fill(GOLD)
        sc[1].set_fill(TEAL)
        self.cue("shortc", lambda: self.reveal(*sc), at_fraction=0.25)
        table = grid(("loop", "break →", "continue →"), [
            ("while", "exit", "test (top)"), ("for", "exit", "STEP"), ("do-while", "exit", "test (bottom)"),
        ], 0.55, 2.05, (1.75, 1.40, 2.45), h=0.50, size=20, colors={(2, 2): GOLD})
        self.cue("breakcont", lambda: self.reveal(*table.values()), at_fraction=0.20)
        self.clear_board()
        src = code(["for (i = 1; i <= 10; i = i + 1) {", "    if (i == 3) continue;", "    if (i == 8) break;",
                    "    s = s + i;", "}"], -5.95, 2.05, 21, 0.42)
        src[1].set_fill(GOLD)
        self.reveal(*src)
        out = code(["1)     i = 1", "2) L1: if i > 10 goto L3", "3)     if i == 3 goto L2", "4)     if i == 8 goto L3",
                    "5)     s = s + i", "6) L2: i = i + 1", "7)     goto L1", "   L3:"], 0.40, 2.05, 21, 0.42)
        self.reveal(*out[:2])
        self.cue("predict_cont", hold=4.0)

        def answer():
            self.reveal(*out[2:])
            self.play(out[2].animate.set_fill(GOLD), out[5].animate.set_fill(GOLD), run_time=0.3)
            self.play(out[3].animate.set_fill(TEAL), out[7].animate.set_fill(TEAL), run_time=0.3)

        self.cue("cont_ans", answer, at_fraction=0.05)
        self.cue("backpatch", lambda: self.reveal(
            left("goto ___   →   patched to goto L3 once L3 is known", -5.95, -0.50, 21, MUTED, mono=True, width=5.9),
            left("= backpatching", -5.95, -0.95, 24, TEAL, bold=True),
        ), at_fraction=0.30)
        self.cue("finish", lambda: self.reveal(left(
            "AST  →  type table  →  TAC + temps  →  leaders (rule)  →  blocks  →  flow graph", -5.95, -1.85, 21, GOLD,
            width=11.8)), at_fraction=0.30, hold=2.2)
