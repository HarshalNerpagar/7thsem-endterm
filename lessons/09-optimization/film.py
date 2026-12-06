"""Render Optimization, complexity and testing with ManimGL and Kokoro Heart.

From the project root:
mkdir -p render-output/optimization
CD_OPTIMIZATION_TIMELINE=render-output/optimization/timeline.json PYTHONDONTWRITEBYTECODE=1 \
  .venv/bin/manimgl lessons/09-optimization/film.py OptimizationFilm \
  -w -q --hd --fps 30 --video_dir render-output/optimization --file_name lesson-raw

The render also writes chapters.ffmeta beside timeline.json. Copy the chapter
times into lesson.js, then package:
ffmpeg -i render-output/optimization/lesson-raw.mp4 -i render-output/optimization/chapters.ffmeta \
  -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v copy \
  -af loudnorm=I=-16:TP=-1.5:LRA=11 -c:a aac -b:a 128k -ar 48000 \
  -movflags +faststart lessons/09-optimization/video/lesson.mp4
Set CD_TTS_DIR to override ~/.local/share/compiler-study-tts. Set CD_VOICE_CACHE to a
directory to reuse synthesized narration between renders.

The running TAC listing and the peephole listing are new examples built on
The Compiler Notebook §5.11. The debug example is Lecture 25 p. 6.
"""

from hashlib import sha1
import json
import os
from pathlib import Path
from shutil import copyfile
from subprocess import run
from tempfile import TemporaryDirectory
from textwrap import fill
import wave

import numpy as np
from manimlib import (
    Circle, FadeIn, FadeOut, Line, RoundedRectangle, Scene, ShowCreation, Text, Transform,
    TransformFromCopy, VGroup,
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

SPEECH = {
    # 1 · What optimizing means
    "recap": "Quick recap. After parsing and checking, the compiler writes three address code, or TAC. Each TAC line does at most one operation, like t1 equals b times c.",
    "pipeline": "This block lives in two places. TAC is optimized right after it is generated. Peephole cleanup comes later, after the real machine instructions are made.",
    "goal": "Optimizing means making code faster or smaller while it computes exactly the same result. A change that alters the result is not an optimization. It is a bug.",
    "analogy": "Think of editing an essay. Replace two plus three with five. Delete a paragraph nobody will ever read. The meaning stays the same, and the essay gets shorter.",
    "listing": "Here is our running example, a new one made for this lesson. Nine TAC lines. The label L1 is reached only from the jump in line five.",
    "run_predict": "Before we change anything, run it by hand. What value does this code return? Pause and work it out.",
    "run": "n is 4, so m is 8 and k is 12. debug is 0, so the jump is not taken. t is 12 times 8, which is 96. Every optimized version must still return 96.",
    # 2 · Propagate and fold
    "fold": "First idea. If every operand is a known constant, do the arithmetic while compiling. x equals 3 times 4 becomes x equals 12. This is constant folding.",
    "fold_care": "Fold only when the answer is the same as at run time. Leave one divided by zero alone, so the error still happens when the program runs.",
    "propagate": "Second idea. If a variable is known to hold a constant, put the constant where the variable is used. b equals a times 2 becomes b equals 5 times 2. This is constant propagation.",
    "prop_safe": "It is safe only when that one definition is the only one reaching the use. No reassignment in between, and no other path bringing a different value.",
    "pass1": "Back to our listing. n equals 4 is the only definition of n. Find its uses in lines two and three, and replace them with 4. Do the same for debug in line five.",
    "pass2": "Line two now reads m equals 4 times 2. Both operands are constants, so fold it. m equals 8.",
    "k_predict": "Line three is k equals m plus 4. What will it become after one more propagation and one more fold? Think before it changes.",
    "pass34": "Propagate m to get 8 plus 4. Fold to get k equals 12. Each fold creates a new constant, and each new constant can be propagated again.",
    "pass567": "Propagate k into lines six and eight. Fold 12 times 8 to get 96. Then propagate t, so the return becomes return 96.",
    "loop": "So the two passes feed each other. Propagate, fold, propagate, fold, until nothing changes. A related pass, copy propagation, uses y in place of x after x equals y.",
    # 3 · Dead code
    "dead_intro": "Now look at what is left. Several lines no longer do anything useful. This is dead code, and there are two kinds.",
    "unreachable": "Line five is now if 0 goto L1. Zero is false, so this jump is never taken. Delete it. L1 was reached only from that jump, so lines eight and nine can never run either.",
    "unreach_rule": "Code that can never run is unreachable. Also, a line right after an unconditional goto or return, with no label, cannot be reached. A label means a jump may land there, so keep it.",
    "useless_predict": "Line seven now returns 96 directly. Which assignments in lines one to six are still read by anyone? Pause and check.",
    "useless": "None of them. n, m, k, debug and t are assigned but never read again, so each is dead after its assignment. Deleting them is useless assignment elimination.",
    "final": "One line remains, return 96. That matches our hand run, so the meaning is unchanged.",
    "contrast": "Keep the two kinds apart. Unreachable code never runs. A useless assignment does run, but nobody reads its result. Never delete a call or a print, because its side effect matters.",
    # 4 · Phase ordering
    "debug_code": "Your instructor's example in Lecture 25 has two lines. int debug equals 0. If debug, log x.",
    "dce_first": "Run dead code elimination first. It sees a test on a variable called debug. It cannot prove the branch is dead, so it removes nothing.",
    "order_predict": "Now run constant propagation first. What does the if become, and what can dead code elimination do after that?",
    "prop_first": "Propagation turns it into if 0, log x. Now dead code elimination can prove the call never runs, and it removes it.",
    "fixed": "The output of one pass changes what the next can do. This is the phase ordering problem. Compilers use a fixed order tuned by experience, or repeat the passes until nothing changes, with a limit.",
    "pipe_place": "The best order is not known in general, because there are too many possible orders. In the pipeline, these passes run on TAC. Peephole runs at the very end.",
    # 5 · Peephole
    "peep_intro": "After code generation we have real machine instructions. Peephole optimization looks at only two or three neighbouring instructions at a time, through a small window.",
    "peep_how": "If the window matches a known wasteful pattern, replace it with something shorter or faster. Then slide the window down. It is like proofreading with a magnifying glass.",
    "mul_predict": "The window reaches MUL R2, R1, 8. Eight is two to the power three. Which cheaper instruction gives the same result?",
    "shift": "Shift left by three. Multiplying by two to the n is the same as shifting left by n. Replacing a costly operation with a cheaper one is strength reduction.",
    "load": "Next window. ST y, R2 stores R2 into y. The very next instruction loads y back into R2. R2 already holds that value, so delete the load.",
    "copy": "ADDI R3, R2, 0 only copies R2 into R3. R3 is used only in line seven, so write R2 there and delete the copy.",
    "jump": "J L5 jumps to the very next instruction. Falling through gets there anyway, so delete the jump.",
    "result": "Seven instructions became four, and the multiply became a shift. One change can expose another, so repeat until a whole pass changes nothing.",
    "patterns": "Other patterns to know. Delete a store right after a load of the same value. Delete x plus 0 and x times 1. Point a jump to a jump straight at the final target.",
    "strength": "More strength reduction. x times 2 becomes x plus x. x divided by 4 becomes a right shift by 2, but only for unsigned values. In a loop, t equals 4 times i becomes t equals t plus 4.",
    "label_rule": "One safety rule. Never match a window across a label. Another path can jump to that label carrying different values.",
    # 6 · P and NP
    "growth": "Could a compiler simply search for the best possible code? Look at how work grows. n squared stays manageable. Two to the n explodes. At n equal 100, two to the n is about ten to the thirty.",
    "p_def": "P is the class of problems a computer can solve in polynomial time, like n squared or n cubed steps. Sorting, lexing, parsing a context free language, and liveness analysis are all in P.",
    "path": "PATH asks whether a route exists from s to t. Searching outward from s answers that quickly. Your instructor's notes put PATH in P.",
    "ham_predict": "HAMPATH asks for a route from s to t that visits every node exactly once. Finding one can take many tries. But if someone hands you a path, how hard is it to check?",
    "verify": "Checking is fast. Confirm each step is an edge, each node appears once, and the path runs from s to t. The proposed path is a certificate. The checking program is a verifier.",
    "np_def": "NP is the class of problems whose answers can be checked in polynomial time using a certificate. Like Sudoku: checking a filled grid is quick, solving a blank one is not. NP does not mean not polynomial.",
    "hard": "NP hard means at least as hard as every problem in NP. NP complete means NP hard and also inside NP. SAT and graph colouring are NP complete.",
    "halt_predict": "The halting problem is NP hard. Is it also in NP?",
    "halting": "No. Halting is undecidable, so no verifier can check every case. It sits in NP hard, outside NP.",
    "relations": "Remember these facts. P is inside NP. If any NP complete problem gets a fast algorithm, all of NP does, and P equals NP. Whether P equals NP is still open. Most experts believe it does not.",
    # 7 · Limits
    "np_tasks": "Several back end jobs are NP hard. Register allocation is equivalent to graph colouring. Optimal instruction scheduling, optimal instruction selection, and finding the smallest equivalent code are hard too.",
    "heuristic": "So compilers use heuristics. A heuristic is a fast rule of thumb that usually gives a good answer, with no guarantee of the best one. Like packing a suitcase with the biggest items first.",
    "heur_examples": "Compiler examples are Chaitin style colouring for registers, list scheduling, greedy instruction selection, and time limits on what is worth trying.",
    "layers_predict": "There are three separate reasons no compiler can ever be perfect. One is NP hardness. Can you name the other two?",
    "layers": "First, undecidable questions. By Rice's theorem, is this line ever reached has no exact answer for every program. Second, intractable problems that are NP hard. Third, missing information: the compiler never sees the run time input.",
    "sound": "So compilers are sound but incomplete. They never apply an unsafe change, but they miss some safe ones. They also trade off compile time, code size, speed and debuggability.",
    # 8 · Testing
    "unit": "If correctness cannot be proved, it must be tested. Each phase has a clear interface, so test each one alone. Give the lexer a line and check its tokens. Give the optimizer TAC and check the rewrite.",
    "regression": "A regression is something that used to work and now breaks after a change. Keep every past bug as a permanent test, and run the whole suite on every change. Track compile time and code size too.",
    "differential": "For an optimizer, differential testing is powerful. Compile the same program at O zero and at O two, run both, and compare. Our example must return 96 both times. A difference means an optimization bug.",
    "fuzz": "Fuzzing feeds random or mutated input automatically. Random bytes test the front end, which should report an error, not crash. Csmith generates random valid C programs to compare across optimization levels.",
    "reduce": "C Reduce shrinks a failing program to the smallest one that still fails. Sanitizers catch hidden memory and undefined behaviour bugs while fuzzing.",
    "finish": "Testing can show that bugs exist, never that none remain. Now try a fresh optimization question on paper, and name each pass as you use it.",
}

LISTING = {
    1: "n = 4", 2: "m = n * 2", 3: "k = m + n", 4: "debug = 0", 5: "if debug goto L1",
    6: "t = k * 8", 7: "return t", 8: "L1: print k", 9: "return 0",
}
FOLDED = {
    1: "n = 4", 2: "m = 8", 3: "k = 12", 4: "debug = 0", 5: "if 0 goto L1",
    6: "t = 96", 7: "return 96", 8: "L1: print 12", 9: "return 0",
}
PEEP = {
    1: "LD   R1, x", 2: "MUL  R2, R1, 8", 3: "ST   y, R2", 4: "LD   R2, y",
    5: "ADDI R3, R2, 0", 6: "J    L5", 7: "L5: ST z, R3",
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


def box(w, h, x, y, *, fill_color=PANEL, border=LINE, opacity=1):
    return RoundedRectangle(
        width=w, height=h, corner_radius=0.12, stroke_color=border,
        stroke_width=1.6, fill_color=fill_color, fill_opacity=opacity,
    ).move_to(at(x, y))


def outline(w, h, x, y, color=GOLD, width=3.2):
    return RoundedRectangle(
        width=w, height=h, corner_radius=0.10, stroke_color=color,
        stroke_width=width, fill_opacity=0,
    ).move_to(at(x, y))


FILLS = {TEAL: GREEN_BOX, GOLD: GOLD_BOX, RED: RED_BOX}


def chip(value, x, y, w, h=0.62, color=INK, size=24, mono=False):
    return VGroup(
        box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color in (INK, MUTED) else color),
        centered(value, x, y, size, color, mono=mono, bold=not mono, width=w - 0.24),
    )


def row(name, value, x, y, *, w=5.4, color=INK, size=28, mono=True):
    return VGroup(
        box(w, 0.92, x, y),
        left(name, x - w / 2 + 0.20, y + 0.24, 19, MUTED, bold=True, width=w - 0.40),
        left(value, x - w / 2 + 0.20, y - 0.14, size, color, mono=mono, width=w - 0.40),
    )


def cell(value, x, y, w, h, color=INK, size=22, mono=False, bold=False):
    return VGroup(
        box(w - 0.06, h - 0.06, x, y, fill_color=FILLS.get(color, PANEL),
            border=LINE if color in (INK, MUTED) else color),
        centered(value, x, y, size, color, mono=mono, bold=bold, width=w - 0.22),
    )


class OptimizationFilm(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.scene_items = []
        self.chapters = []
        self.heading = None
        self.add(
            left("COMPILER DESIGN  /  OPTIMIZATION, COMPLEXITY & TESTING", -6.22, 3.54, 23, TEAL, bold=True),
            Line(at(-6.23, 2.50), at(6.23, 2.50), stroke_color=LINE, stroke_width=2),
            box(12.50, 4.70, 0, 0.02, fill_color=SURFACE),
            box(12.50, 1.16, 0, -3.02, fill_color=PANEL),
        )
        default_model = Path.home() / ".local/share/compiler-study-tts"
        model = Path(os.environ.get("CD_TTS_DIR", default_model))
        with TemporaryDirectory(prefix="optimization-voice-") as scratch:
            # Optional cache (CD_VOICE_CACHE): WAVs keyed by wording and voice settings.
            cache = Path(os.environ["CD_VOICE_CACHE"]) if os.environ.get("CD_VOICE_CACHE") else None
            keys = {key: sha1(f"af_heart|0.93|0.30|0.12|{text}".encode()).hexdigest() for key, text in SPEECH.items()}
            missing = [key for key in SPEECH if not (cache and (cache / f"{keys[key]}.wav").exists())]
            if missing and os.environ.get("CD_FAKE_VOICE"):
                # Layout check only: silent clips at roughly Heart's speaking rate.
                for number, key in enumerate(missing):
                    with wave.open(str(Path(scratch) / f"{number}.wav"), "wb") as clip:
                        clip.setnchannels(1)
                        clip.setsampwidth(2)
                        clip.setframerate(24000)
                        clip.writeframes(b"\0\0" * int(24000 * len(SPEECH[key].split()) / 2.6))
                cache = None
            elif missing:
                run(
                    [str(model / "venv/bin/python"), "-c", SYNTHESIZE, str(model), scratch],
                    input=json.dumps([SPEECH[key] for key in missing]), text=True, check=True,
                )
            self.voice_paths = {}
            for key in SPEECH:
                if key in missing:
                    path = Path(scratch) / f"{missing.index(key)}.wav"
                    if cache:
                        cache.mkdir(parents=True, exist_ok=True)
                        copyfile(path, cache / f"{keys[key]}.wav")
                    self.voice_paths[key] = path
                else:
                    self.voice_paths[key] = cache / f"{keys[key]}.wav"
            self.meaning()
            self.propagate_fold()
            self.dead_code()
            self.phase_order()
            self.peephole()
            self.complexity()
            self.limits()
            self.testing()
        if timeline := os.environ.get("CD_OPTIMIZATION_TIMELINE"):
            self.write_timeline(Path(timeline))

    # ---------- machinery ----------

    def write_timeline(self, path):
        duration = round(self.get_time(), 3)
        path.write_text(json.dumps({"chapters": self.chapters, "duration": duration}, indent=2) + "\n",
                        encoding="utf-8")
        ends = [chapter["time"] for chapter in self.chapters[1:]] + [duration]
        with path.with_name("chapters.ffmeta").open("w", encoding="utf-8") as metadata:
            print(";FFMETADATA1\ntitle=Optimization, complexity and testing", file=metadata)
            for chapter, end in zip(self.chapters, ends):
                print(f'\n[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(chapter["time"] * 1000)}'
                      f'\nEND={round(end * 1000)}\ntitle={chapter["title"]}', file=metadata)

    def chapter(self, title, step, *items):
        time = round(self.get_time(), 3)
        self.chapters.append({"title": title, "step": step, "time": time})
        print(f"{time:.2f} | {title}", flush=True)
        if self.scene_items:
            self.clear(*self.scene_items)
        self.heading = left(title, -6.22, 2.99, 45, bold=True, width=11.5)
        self.reveal(self.heading, *items)

    def reveal(self, *items, run_time=0.30):
        self.play(*(FadeIn(item) for item in items), run_time=run_time)
        self.scene_items.extend(items)

    def clear(self, *items):
        self.play(*(FadeOut(item) for item in items), run_time=0.22)
        for item in items:
            self.scene_items.remove(item)

    def wipe(self):
        rest = [item for item in self.scene_items if item is not self.heading]
        if rest:
            self.clear(*rest)

    def swap(self, pairs, run_time=0.45):
        """Replace each old mobject with its new one in a single motion."""
        self.play(*(FadeOut(old, shift=0.14 * np.array([0, 1, 0])) for old, _ in pairs),
                  *(FadeIn(new, shift=0.14 * np.array([0, 1, 0])) for _, new in pairs), run_time=run_time)
        for old, new in pairs:
            self.scene_items.remove(old)
            self.scene_items.append(new)

    def copy(self, source, target):
        self.play(TransformFromCopy(source, target, path_arc=-0.13), run_time=0.55)
        self.scene_items.append(target)

    def cue(self, key, motion=None, *, at_fraction=0.28, hold=0.48):
        path = self.voice_paths[key]
        with wave.open(str(path)) as clip:
            duration = clip.getnframes() / clip.getframerate()
        caption = left(fill(SPEECH[key], width=100), -5.96, -3.02, 25, width=11.91)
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

    def pause_tag(self, question, x=0.45, y=-1.85, width=5.6):
        tag = VGroup(
            left("PAUSE  ·  PREDICT", x, y + 0.30, 19, GOLD, bold=True),
            left(question, x, y - 0.06, 24, GOLD, width=width),
        )
        self.reveal(tag)
        return tag

    # Code listing: a numbered column whose lines can be rewritten in place.
    def code_y(self, n, top=1.92, gap=0.47):
        return top - (n - 1) * gap

    def code_text(self, n, text, color=INK, x=-5.10):
        return left(text, x, self.code_y(n), 27, color, mono=True, width=4.5)

    def show_code(self, lines, colors=None, x=-5.10):
        colors = colors or {}
        self.numbers = {n: left(f"({n})", -5.95, self.code_y(n), 20, MUTED, mono=True) for n in lines}
        self.code = {n: self.code_text(n, text, colors.get(n, INK), x) for n, text in lines.items()}
        self.reveal(*self.numbers.values(), *self.code.values())

    def rewrite(self, changes, color=GOLD, x=-5.10):
        pairs = []
        for n, text in changes.items():
            new = self.code_text(n, text, color, x)
            pairs.append((self.code[n], new))
            self.code[n] = new
        self.swap(pairs)

    def mark(self, lines, color=GOLD, x=-3.25, w=5.55):
        lines = list(lines)
        marks = [outline(w, 0.42, x, self.code_y(n), color) for n in lines]
        self.play(*(ShowCreation(m) for m in marks), run_time=0.35)
        self.scene_items.extend(marks)
        return marks

    def strike(self, lines):
        strikes = []
        for n in lines:
            text = self.code[n]
            strikes.append(Line(text.get_left() + at(-0.08, 0), text.get_right() + at(0.08, 0),
                                stroke_color=RED, stroke_width=3.5))
        self.play(*(ShowCreation(s) for s in strikes),
                  *(self.code[n].animate.set_fill(DIM) for n in lines),
                  *(self.numbers[n].animate.set_fill(DIM) for n in lines), run_time=0.45)
        self.scene_items.extend(strikes)

    def log(self, text, color=INK, size=22):
        item = left(text, 0.55, self.log_y, size, color, width=5.5)
        self.log_y -= 0.42
        self.reveal(item)
        return item

    # ---------- 1 · What optimizing means ----------

    def meaning(self):
        self.chapter("What does optimizing mean?", 1)
        front = [chip(name, -4.5 + i * 3.0, 1.50, 2.70) for i, name in
                 enumerate(("Lexer", "Parser", "Semantic check", "TAC (IR)"))]
        back = [chip(name, -4.5 + i * 3.0, 0.35, 2.70) for i, name in
                enumerate(("Optimize TAC", "Code generation", "Peephole", "Assembler"))]
        tac = VGroup(
            left("x = a + b * c", -5.60, -0.95, 27, INK, mono=True),
            left("⇒", -2.95, -0.95, 27, MUTED),
            left("t1 = b * c    t2 = a + t1    x = t2", -2.35, -0.95, 27, TEAL, mono=True, width=8.2),
        )
        self.reveal(left("FRONT END", -5.85, 2.05, 18, MUTED, bold=True), *front)
        self.cue("recap", lambda: self.reveal(
            tac, left("TAC: at most one operation on each line", -5.60, -1.62, 24, MUTED)))
        self.reveal(left("BACK END", -5.85, 0.90, 18, MUTED, bold=True), *back)

        def light():
            hot = [chip("Optimize TAC", -4.5, 0.35, 2.70, color=GOLD), chip("Peephole", 1.5, 0.35, 2.70, color=GOLD)]
            self.swap([(back[0], hot[0]), (back[2], hot[1])])

        self.cue("pipeline", light, at_fraction=0.20)
        self.wipe()
        self.cue("goal", lambda: self.reveal(
            centered("Same result  ·  faster or smaller", 0, 1.20, 40, TEAL, bold=True),
            centered("Changed result  =  a bug, not an optimization", 0, 0.30, 32, RED),
        ), at_fraction=0.10)
        self.cue("analogy", lambda: self.reveal(
            centered("Essay edit:  “two plus three” → “five”   ·   delete a paragraph nobody reads", 0, -0.75,
                     25, GOLD, width=11.6),
            centered("Constant folding                       Dead-code elimination", 0, -1.35, 22, MUTED,
                     width=11.0),
        ))
        self.wipe()
        self.reveal(left("RUNNING EXAMPLE  ·  TAC  (new example)", -5.95, 2.24, 18, TEAL, bold=True))
        self.cue("listing", lambda: self.show_code(LISTING), at_fraction=0.15)
        tag = self.pause_tag("What does this code return?", y=1.70)
        self.cue("run_predict", hold=4.5)
        self.clear(tag)
        self.log_y = 1.85
        self.reveal(left("HAND RUN", 0.55, 2.24, 18, GOLD, bold=True))

        def hand_run():
            self.log("n = 4   m = 8   k = 12", INK, 25)
            self.log("debug = 0  →  jump not taken", INK, 25)
            self.log("t = 12 × 8 = 96", INK, 25)
            self.log("returns 96", TEAL, 30)

        self.cue("run", hand_run, at_fraction=0.10)
        self.log_y -= 0.25
        self.log("Every optimized version must still return 96.", GOLD, 23)

    # ---------- 2 · Propagate and fold ----------

    def propagate_fold(self):
        self.chapter("Propagate, then fold", 4)
        self.cue("fold", lambda: self.reveal(
            row("CONSTANT FOLDING  ·  compute at compile time", "x = 3 * 4   ⇒   x = 12", -3.05, 1.35, w=5.9,
                color=TEAL),
        ), at_fraction=0.35)
        self.cue("fold_care", lambda: self.reveal(
            row("DON'T FOLD  ·  keep the run-time error", "y = 1 / 0   stays", -3.05, 0.15, w=5.9, color=RED),
        ), at_fraction=0.30)
        self.cue("propagate", lambda: self.reveal(
            row("CONSTANT PROPAGATION  ·  substitute the value", "a = 5; b = a * 2  ⇒  b = 5 * 2", 3.10, 1.35,
                w=5.9, color=GOLD),
        ), at_fraction=0.45)
        self.cue("prop_safe", lambda: self.reveal(
            row("SAFE ONLY IF", "one definition reaches the use", 3.10, 0.15, w=5.9, size=24, mono=False),
            centered("Analogy: “the number I just said”  →  say the number itself", 0, -1.15, 24, MUTED),
        ))
        self.wipe()
        self.reveal(left("RUNNING EXAMPLE", -5.95, 2.24, 18, TEAL, bold=True),
                    left("PASS LOG", 0.55, 2.24, 18, GOLD, bold=True))
        self.show_code(LISTING)
        self.log_y = 1.85

        def pass1():
            marks = self.mark([1], TEAL) + self.mark([2, 3])
            self.rewrite({2: "m = 4 * 2", 3: "k = m + 4"})
            self.clear(*marks)
            marks = self.mark([4], TEAL) + self.mark([5])
            self.rewrite({5: "if 0 goto L1"})
            self.clear(*marks)
            self.log("1  propagate n, debug  →  (2) (3) (5)", GOLD)

        self.cue("pass1", pass1, at_fraction=0.30)

        def pass2():
            marks = self.mark([2])
            self.rewrite({2: "m = 8"}, TEAL)
            self.clear(*marks)
            self.log("2  fold 4 * 2 = 8  →  (2)", TEAL)

        self.cue("pass2", pass2, at_fraction=0.45)
        tag = self.pause_tag("What will line (3) become?")
        self.cue("k_predict", hold=4.5)
        self.clear(tag)

        def pass34():
            marks = self.mark([2], TEAL) + self.mark([3])
            self.rewrite({3: "k = 8 + 4"})
            self.log("3  propagate m  →  (3)", GOLD)
            self.rewrite({3: "k = 12"}, TEAL)
            self.clear(*marks)
            self.log("4  fold 8 + 4 = 12  →  (3)", TEAL)

        self.cue("pass34", pass34, at_fraction=0.10)

        def pass567():
            marks = self.mark([3], TEAL) + self.mark([6, 8])
            self.rewrite({6: "t = 12 * 8", 8: "L1: print 12"})
            self.log("5  propagate k  →  (6) (8)", GOLD)
            self.rewrite({6: "t = 96"}, TEAL)
            self.log("6  fold 12 * 8 = 96  →  (6)", TEAL)
            self.clear(*marks)
            marks = self.mark([6], TEAL) + self.mark([7])
            self.rewrite({7: "return 96"})
            self.clear(*marks)
            self.log("7  propagate t  →  (7)", GOLD)

        self.cue("pass567", pass567, at_fraction=0.08)
        self.cue("loop", lambda: self.log("propagate ⇄ fold  …  until nothing changes", INK, 23))

    # ---------- 3 · Dead code ----------

    def dead_code(self):
        self.chapter("Remove dead code", 11,
                     left("AFTER PROPAGATION AND FOLDING", -5.95, 2.24, 18, TEAL, bold=True))
        self.show_code(FOLDED)
        self.log_y = 1.85
        self.reveal(left("DEAD CODE", 0.55, 2.24, 18, RED, bold=True))
        self.cue("dead_intro")

        def unreachable():
            marks = self.mark([5])
            self.log("(5) if 0 … never jumps", INK)
            self.strike([5])
            self.clear(*marks)
            marks = self.mark([8, 9], RED)
            self.log("(8) (9) no path reaches L1", INK)
            self.strike([8, 9])
            self.clear(*marks)
            self.log("UNREACHABLE  ·  can never run", RED, 24)

        self.cue("unreachable", unreachable, at_fraction=0.22)
        self.cue("unreach_rule", lambda: self.reveal(
            left("goto L2   x = 1  ← no label: unreachable", 0.55, self.log_y - 0.10, 21, MUTED, mono=True,
                 width=5.5),
            left("L3: x = 1  ← label: a jump may land, keep", 0.55, self.log_y - 0.52, 21, MUTED, mono=True,
                 width=5.5),
        ), at_fraction=0.35)
        self.log_y -= 0.95
        tag = self.pause_tag("Which of (1)–(6) are still read?", y=self.log_y - 0.25)
        self.cue("useless_predict", hold=4.5)
        self.clear(tag)

        def useless():
            marks = self.mark([1, 2, 3, 4, 6], RED)
            self.strike([1, 2, 3, 4, 6])
            self.clear(*marks)
            self.log("USELESS  ·  runs, result never read", RED, 24)

        self.cue("useless", useless, at_fraction=0.45)
        self.cue("final", lambda: self.mark([7], TEAL))
        self.wipe()
        self.reveal(
            row("UNREACHABLE CODE", "never runs", -3.10, 1.30, w=5.8, color=RED, mono=False),
            row("USELESS ASSIGNMENT", "runs · result never read", 3.10, 1.30, w=5.8, color=GOLD, mono=False),
        )
        self.cue("contrast", lambda: self.reveal(
            left("if 0 goto L1   ·   code after goto with no label", -5.80, 0.30, 21, MUTED, mono=True,
                 width=5.5),
            left("x = 7 and x is never read again", 0.40, 0.30, 21, MUTED, mono=True, width=5.5),
            centered("Keep  x = f()  and  print x  —  side effects matter", 0, -0.85, 27, TEAL, width=11.5),
            centered("Remove only code you can PROVE is dead", 0, -1.55, 25, INK, bold=True),
        ), at_fraction=0.50)

    # ---------- 4 · Phase ordering ----------

    def phase_order(self):
        self.chapter("Why the order of passes matters", 16)
        code = VGroup(
            centered("int debug = 0;", 0, 1.92, 28, INK, mono=True),
            centered("if (debug) log(\"x\");", 0, 1.45, 28, INK, mono=True),
        )
        self.cue("debug_code", lambda: self.reveal(
            code, left("Lecture 25 p. 6", 3.70, 1.92, 19, MUTED)), at_fraction=0.10)
        self.cue("dce_first", lambda: self.reveal(
            row("ORDER A  ·  DCE first", "if (debug) log(\"x\");", -3.10, 0.45, w=5.8, color=INK),
            left("debug is a variable → nothing removed", -5.80, -0.40, 22, RED, width=5.5),
        ), at_fraction=0.20)
        self.reveal(row("ORDER B  ·  propagation first", "?", 3.10, 0.45, w=5.8, color=INK))
        b_slot = self.scene_items[-1]
        self.cue("order_predict", hold=4.2)

        def prop_first():
            step1 = row("ORDER B  ·  propagation first", "if (0) log(\"x\");", 3.10, 0.45, w=5.8, color=GOLD)
            self.swap([(b_slot, step1)])
            self.reveal(left("then DCE → the call is removed", 0.40, -0.40, 22, TEAL, width=5.5))

        self.cue("prop_first", prop_first, at_fraction=0.15)
        self.cue("fixed", lambda: self.reveal(
            left("Fix 1: a fixed order tuned by experience", -5.80, -1.08, 24, INK),
            left("Fix 2: repeat passes to a fixed point (with a limit)", -5.80, -1.58, 24, INK),
        ), at_fraction=0.45)
        self.wipe()
        stages = ("TAC", "propagate · fold · DCE", "code gen", "peephole", "assembler")
        widths = (1.3, 3.3, 2.0, 1.9, 2.0)
        xs, x = [], -5.80
        for w in widths:
            xs.append(x + w / 2)
            x += w + 0.22
        chips = [chip(name, cx, 0.80, w, color=GOLD if name in ("propagate · fold · DCE", "peephole") else INK,
                      size=22) for name, cx, w in zip(stages, xs, widths)]
        self.cue("pipe_place", lambda: self.reveal(
            *chips, centered("Machine-independent passes run on TAC; peephole runs on final instructions.", 0,
                             -0.40, 24, MUTED, width=11.5)), at_fraction=0.45)

    # ---------- 5 · Peephole ----------

    def peephole(self):
        self.chapter("Peephole: a sliding window", 19,
                     left("TARGET CODE  (new example)", -5.95, 2.24, 18, TEAL, bold=True),
                     left("PATTERN FOUND", 0.55, 2.24, 18, GOLD, bold=True))
        self.show_code(PEEP)
        self.log_y = 1.85
        gap = 0.47

        def window_box(a, b):
            mid = (self.code_y(a) + self.code_y(b)) / 2
            return outline(5.70, (b - a) * gap + 0.42, -3.20, mid, GOLD, 4)

        window = window_box(1, 2)
        self.cue("peep_intro", lambda: (self.play(ShowCreation(window), run_time=0.5),
                                        self.scene_items.append(window)), at_fraction=0.45)

        def move(a, b):
            self.play(Transform(window, window_box(a, b)), run_time=0.55)

        self.cue("peep_how", lambda: (move(2, 3), move(1, 2)), at_fraction=0.45)
        move(2, 2)
        tag = self.pause_tag("8 = 2³. What replaces MUL?", y=-1.30)
        self.cue("mul_predict", hold=4.3)
        self.clear(tag)

        def shift():
            self.rewrite({2: "SLL  R2, R1, 3"}, TEAL)
            self.log("(2) ×8 → shift left 3: strength reduction", TEAL)

        self.cue("shift", shift, at_fraction=0.15)

        def load():
            move(3, 4)
            self.strike([4])
            self.log("(4) load right after store: redundant", RED)

        self.cue("load", load, at_fraction=0.40)

        def copy():
            move(5, 7)
            self.strike([5])
            self.rewrite({7: "L5: ST z, R2"}, TEAL)
            self.log("(5) copy into R3: use R2 at (7)", RED)

        self.cue("copy", copy, at_fraction=0.30)

        def jump():
            move(6, 7)
            self.strike([6])
            self.log("(6) jump to the next line: delete", RED)

        self.cue("jump", jump, at_fraction=0.25)
        self.play(FadeOut(window), run_time=0.25)
        self.scene_items.remove(window)
        self.cue("result", lambda: self.reveal(
            left("7 instructions  →  4", 0.55, self.log_y - 0.25, 30, TEAL, bold=True),
            left("LD R1, x  ·  SLL R2, R1, 3", 0.55, self.log_y - 0.80, 22, MUTED, mono=True, width=5.5),
            left("ST y, R2  ·  L5: ST z, R2", 0.55, self.log_y - 1.20, 22, MUTED, mono=True, width=5.5),
        ), at_fraction=0.20)
        self.wipe()
        patterns = (
            ("Redundant store", "LD R0, a  ·  ST a, R0", "delete the ST"),
            ("Algebraic identity", "x = x + 0  ·  x = x * 1", "delete"),
            ("Jump to a jump", "goto L1 … L1: goto L2", "goto L2"),
        )
        cells = []
        for i, (name, before, after) in enumerate(patterns):
            y = 1.70 - i * 0.66
            cells += [cell(name, -4.35, y, 3.6, 0.66, INK, 22, bold=True),
                      cell(before, -0.45, y, 4.2, 0.66, INK, 22, mono=True),
                      cell(after, 3.70, y, 4.1, 0.66, TEAL, 22, mono=True)]
        self.cue("patterns", lambda: self.reveal(*cells), at_fraction=0.20)
        strength = (
            ("x * 2", "x + x"), ("x / 4  (unsigned)", "x >> 2"), ("t = 4 * i  (loop)", "t = t + 4"),
        )
        items = []
        for i, (before, after) in enumerate(strength):
            y = -0.70 - i * 0.52
            items += [left(before, -5.80, y, 24, INK, mono=True), left("→", -2.0, y, 24, MUTED),
                      left(after, -1.40, y, 24, GOLD, mono=True)]
        self.cue("strength", lambda: self.reveal(
            left("STRENGTH REDUCTION", -5.80, -0.25, 18, GOLD, bold=True), *items,
            left("Mehenga hatao, sasta lagao.", 2.10, -0.70, 23, MUTED),
            left("Answer same rehna chahiye.", 2.10, -1.12, 23, MUTED)), at_fraction=0.15)
        self.cue("label_rule", lambda: self.reveal(
            left("Never match a window across a label.", 2.10, -1.74, 23, RED, width=3.9)), at_fraction=0.20)

    # ---------- 6 · P, NP and NP-hard ----------

    def complexity(self):
        self.chapter("P, NP and NP-hard", 27)
        values = (("n", "n²", "2ⁿ"), ("10", "100", "1,024"), ("20", "400", "1,048,576"),
                  ("30", "900", "1,073,741,824"), ("100", "10,000", "≈ 10³⁰"))
        cells = []
        for r, record in enumerate(values):
            for c, value in enumerate(record):
                color = MUTED if r == 0 else (RED if c == 2 and r >= 2 else INK)
                cells.append(cell(value, -4.30 + c * 2.65, 1.75 - r * 0.62, 2.6, 0.62, color, 24,
                                  mono=r > 0, bold=r == 0))
        self.cue("growth", lambda: self.reveal(*cells, run_time=0.6), at_fraction=0.25)
        self.cue("p_def", lambda: self.reveal(
            left("P  =  solvable in polynomial time", 2.55, 1.60, 26, TEAL, bold=True, width=3.6),
            left("P = ∪ TIME(nᵏ) over all k", 2.55, 1.05, 23, MUTED, width=3.6),
            left("sorting · lexing", 2.55, 0.40, 23, INK, width=3.6),
            left("LR parsing · every CFL", 2.55, -0.05, 23, INK, width=3.6),
            left("liveness analysis", 2.55, -0.50, 23, INK, width=3.6),
        ), at_fraction=0.20)
        self.wipe()
        # Small graph (new example): s-a, s-b, a-b, a-c, b-c, b-t, c-t.
        spots = {"s": (-5.30, 0.40), "a": (-3.90, 1.55), "b": (-3.90, -0.75), "c": (-2.20, 1.55),
                 "t": (-2.20, -0.75)}
        edges = (("s", "a"), ("s", "b"), ("a", "b"), ("a", "c"), ("b", "c"), ("b", "t"), ("c", "t"))

        def edge(u, v, color=LINE, width=3):
            return Line(at(*spots[u]), at(*spots[v]), stroke_color=color, stroke_width=width)

        lines = [edge(u, v) for u, v in edges]
        nodes = [VGroup(Circle(radius=0.33, stroke_color=MUTED, stroke_width=2.5, fill_color=PANEL,
                               fill_opacity=1).move_to(at(*p)), centered(n, *p, 26, INK, mono=True, bold=True))
                 for n, p in spots.items()]
        for node in nodes:
            node.set_z_index(2)
        self.reveal(*lines, *nodes, left("GRAPH  (new example)", -5.95, 2.24, 18, MUTED, bold=True))
        route = [edge("s", "b", TEAL, 7), edge("b", "t", TEAL, 7)]
        for item in route:
            item.set_z_index(1)

        def path():
            self.play(*(ShowCreation(r) for r in route), run_time=0.6)
            self.scene_items.extend(route)
            self.reveal(
                left("PATH: is there any route s → t?", 0.0, 1.75, 25, TEAL, bold=True, width=6.0),
                left("search outward from s  →  yes, fast  ·  PATH ∈ P", 0.0, 1.25, 22, INK, width=6.0))

        self.cue("path", path, at_fraction=0.25)
        tag = self.pause_tag("Checking a given path: fast or slow?", x=0.0, y=0.05, width=6.0)
        self.reveal(left("HAMPATH: visit every node once, s → t", 0.0, 0.75 + 0.0, 22, GOLD, bold=True,
                         width=6.0))
        self.cue("ham_predict", hold=4.3)
        self.clear(tag, *route)
        cert = [edge(u, v, GOLD, 7) for u, v in (("s", "a"), ("a", "b"), ("b", "c"), ("c", "t"))]
        for item in cert:
            item.set_z_index(1)

        def verify():
            self.reveal(left("certificate:  s  a  b  c  t", 0.0, 0.20, 24, GOLD, mono=True, width=6.0))
            for item in cert:
                self.play(ShowCreation(item), run_time=0.30)
            self.scene_items.extend(cert)
            self.reveal(left("✓ each step is an edge   ✓ each node once", 0.0, -0.35, 22, TEAL, width=6.0),
                        left("✓ starts at s, ends at t  →  checked fast", 0.0, -0.80, 22, TEAL, width=6.0))

        self.cue("verify", verify, at_fraction=0.10)
        self.cue("np_def", lambda: self.reveal(
            left("NP  =  answer CHECKABLE in polynomial time", 0.0, -1.40, 23, GOLD, bold=True, width=6.0),
            left("Sudoku: check a filled grid fast · solve a blank one slowly", 0.0, -1.85, 20, MUTED,
                 width=6.0),
        ), at_fraction=0.20)
        self.wipe()
        np_box = box(6.4, 3.95, -2.60, -0.05, fill_color=GREEN_BOX, border=TEAL, opacity=0.35)
        p_box = box(3.0, 2.30, -4.10, -0.30, fill_color=GREEN_BOX, border=TEAL, opacity=0.8)
        hard_box = box(7.50, 3.95, 2.15, -0.05, fill_color=RED_BOX, border=RED, opacity=0.35)
        self.reveal(
            np_box, p_box,
            left("NP", -5.60, 1.62, 30, TEAL, bold=True),
            centered("P", -4.10, 0.45, 30, TEAL, bold=True),
            centered("sorting", -4.10, -0.15, 21, INK), centered("PATH · lexing", -4.10, -0.55, 21, INK),
            centered("LR parsing", -4.10, -0.95, 21, INK),
            left("Sudoku, HAMPATH: checkable", -5.60, -1.75, 19, MUTED, width=3.9),
        )
        self.cue("hard", lambda: self.reveal(
            hard_box, left("NP-hard", 3.85, 1.62, 30, RED, bold=True),
            centered("NP-complete", -0.50, 0.70, 22, GOLD, bold=True, width=2.0),
            centered("SAT", -0.50, 0.15, 22, INK), centered("graph", -0.50, -0.30, 22, INK),
            centered("colouring", -0.50, -0.68, 22, INK),
        ), at_fraction=0.20)
        slot = centered("halting  ?", 3.25, 0.15, 25, INK)
        self.reveal(slot)
        tag = self.pause_tag("Halting: in NP or not?", x=1.10, y=-1.25, width=4.4)
        self.cue("halt_predict", hold=4.0)
        self.clear(tag)

        def halting():
            self.swap([(slot, centered("halting problem", 3.25, 0.15, 25, RED, bold=True))])
            self.reveal(centered("undecidable → not in NP", 3.25, -0.40, 21, INK))

        self.cue("halting", halting, at_fraction=0.10)
        self.cue("relations", lambda: self.reveal(
            centered("P ⊆ NP", 3.25, -1.05, 23, TEAL, bold=True),
            centered("P = NP?  open (most believe ≠)", 3.25, -1.50, 20, MUTED, width=4.4),
        ), at_fraction=0.10)

    # ---------- 7 · Limits ----------

    def limits(self):
        self.chapter("Why no optimizer is perfect", 33)
        tasks = (("Register allocation", "≡ graph colouring"),
                 ("Optimal instruction scheduling", "many orderings + limits"),
                 ("Optimal instruction selection", "many ways to cover a DAG"),
                 ("Smallest equivalent code", "search all sequences"))
        cells = [left("NP-HARD BACK-END TASKS  ·  Lecture 25 p. 5", -5.95, 2.24, 18, RED, bold=True)]
        for i, (task, why) in enumerate(tasks):
            y = 1.72 - i * 0.58
            cells += [cell(task, -3.20, y, 5.9, 0.58, INK, 22, bold=True),
                      cell(why, 2.95, y, 6.2, 0.58, MUTED, 21)]
        self.cue("np_tasks", lambda: self.reveal(*cells, run_time=0.5), at_fraction=0.15)
        self.cue("heuristic", lambda: self.reveal(
            row("HEURISTIC", "fast rule of thumb · good, not guaranteed best", -2.95, -0.85, w=6.4, size=22,
                color=GOLD, mono=False),
            left("Suitcase: biggest items first.", 0.70, -0.70, 23, MUTED, width=5.3),
        ), at_fraction=0.30)
        self.cue("heur_examples", lambda: self.reveal(
            left("Chaitin colouring · list scheduling · greedy selection · time limits", -5.85, -1.85, 22,
                 TEAL, width=11.6)), at_fraction=0.20)
        self.wipe()
        layers = (("1  Undecidable", "Rice: “is line 50 ever reached?” has no exact answer", RED),
                  ("2  Intractable", "exact answer exists but is NP-hard: register allocation", GOLD),
                  ("3  Missing information", "the run-time input is unknown at compile time", TEAL))
        slots = [cell("?", 0, 1.65 - i * 0.80, 12.0, 0.70, MUTED, 24) for i in range(3)]
        self.reveal(left("THREE LAYERS OF LIMITS  ·  Lecture 25 p. 6", -5.95, 2.24, 18, MUTED, bold=True),
                    *slots)
        tag = self.pause_tag("NP-hard is one. Name the other two.", x=-5.80, y=-0.75, width=11.0)
        self.cue("layers_predict", hold=4.3)
        self.clear(tag)

        def show_layers():
            news = []
            for i, (name, why, color) in enumerate(layers):
                y = 1.65 - i * 0.80
                news.append(VGroup(box(11.94, 0.64, 0, y, fill_color=FILLS[color], border=color),
                                   left(name, -5.75, y, 25, color, bold=True),
                                   left(why, -1.80, y, 22, INK, width=7.6)))
            self.swap(list(zip(slots, news)))

        self.cue("layers", show_layers, at_fraction=0.08)
        self.cue("sound", lambda: self.reveal(
            centered("Sound  ·  never an unsafe change", -3.0, -0.75, 27, TEAL, bold=True, width=5.6),
            centered("Incomplete  ·  misses some safe ones", 3.0, -0.75, 27, GOLD, bold=True, width=5.6),
            centered("Yaad rakho: compiler kabhi galat nahi karega, par har mauka pakdega bhi nahi.", 0, -1.55,
                     22, MUTED, width=11.5),
        ), at_fraction=0.10)

    # ---------- 8 · Testing ----------

    def testing(self):
        self.chapter("Testing the compiler", 37)
        tests = (("Lexer", "x = a + 12;", "<id,x> <=> <id,a> <+> <num,12> <;>"),
                 ("Parser", "good and bad token streams", "accept / reject, AST shape"),
                 ("Semantic", "int x = \"hi\";", "type error on the right line"),
                 ("Optimizer", "small TAC listing", "expected rewrite + same output"))
        cells = [left("UNIT TEST EACH PHASE THROUGH ITS INTERFACE", -5.95, 2.24, 18, TEAL, bold=True)]
        for i, (phase, given, check) in enumerate(tests):
            y = 1.72 - i * 0.56
            cells += [cell(phase, -5.0, y, 2.2, 0.56, TEAL, 21, bold=True),
                      cell(given, -1.95, y, 3.9, 0.56, INK, 19, mono=True),
                      cell(check, 2.95, y, 5.9, 0.56, MUTED, 19, mono=i == 0)]
        self.cue("unit", lambda: self.reveal(*cells, run_time=0.5), at_fraction=0.20)
        self.cue("regression", lambda: self.reveal(
            row("REGRESSION TEST", "every past bug stays in the suite", -3.0, -0.85, w=6.2, size=23,
                color=GOLD, mono=False),
            left("re-run on every change", 0.40, -0.70, 23, INK, width=5.6),
            left("+ compile time, code size, speed", 0.40, -1.10, 21, MUTED, width=5.6),
        ), at_fraction=0.25)
        self.wipe()
        source = chip("same program", -4.6, 1.30, 2.8, color=INK, size=22)
        o0 = chip("-O0  →  96", -0.6, 1.75, 3.0, color=TEAL, size=23, mono=True)
        o2 = chip("-O2  →  96", -0.6, 0.85, 3.0, color=TEAL, size=23, mono=True)

        def differential():
            self.reveal(source, left("DIFFERENTIAL TESTING", -5.95, 2.24, 18, GOLD, bold=True))
            self.copy(source, o0)
            self.copy(source, o2)
            self.reveal(left("same  ✓", 1.25, 1.30, 26, TEAL, bold=True),
                        left("If -O2 gave 95: an optimization bug", 1.25, 0.80, 22, RED, width=4.8))

        self.cue("differential", differential, at_fraction=0.30)
        fuzz = (("Front-end fuzzing", "random bytes → error message, not a crash", INK),
                ("Csmith", "random valid C programs → compare -O0 / -O2", INK))
        rows = []
        for i, (name, what, color) in enumerate(fuzz):
            y = -0.15 - i * 0.62
            rows += [cell(name, -4.15, y, 3.9, 0.60, GOLD, 22, bold=True),
                     cell(what, 2.0, y, 8.3, 0.60, color, 21)]
        self.cue("fuzz", lambda: self.reveal(*rows), at_fraction=0.20)
        self.cue("reduce", lambda: self.reveal(
            cell("C-Reduce", -4.15, -1.39, 3.9, 0.60, GOLD, 22, bold=True),
            cell("shrink the failing program · sanitizers catch hidden bugs", 2.0, -1.39, 8.3, 0.60, INK, 21),
        ), at_fraction=0.15)
        self.cue("finish", lambda: self.reveal(
            centered("Testing shows bugs exist — never that none remain.", 0, -2.03, 24, TEAL, bold=True),
        ), at_fraction=0.10, hold=2.2)
