"""Render Turing machines and decidability with ManimGL and the local Kokoro Heart model.

From the project root:
mkdir -p render-output/turing
CD_TURING_TIMELINE=render-output/turing/timeline.json PYTHONDONTWRITEBYTECODE=1 \
  .venv/bin/manimgl lessons/07-turing/film.py TuringFilm \
  -w -q --hd --fps 30 --video_dir render-output/turing --file_name lesson-raw

The render writes timeline.json and chapters.ffmeta beside each other.
Copy the chapter times into lesson.js, then package:
ffmpeg -i render-output/turing/lesson-raw.mp4 -i render-output/turing/chapters.ffmeta \
  -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v copy \
  -af loudnorm=I=-16:TP=-1.5:LRA=11 -c:a aac -b:a 128k -ar 48000 \
  -movflags +faststart lessons/07-turing/video/lesson.mp4
ffmpeg -ss 200 -i lessons/07-turing/video/lesson.mp4 -frames:v 1 \
  -vf scale=1280:-2 -q:v 3 lessons/07-turing/video/lesson.jpg

Set CD_TTS_DIR to override ~/.local/share/compiler-study-tts.
Set CD_TURING_VOICE_CACHE to reuse synthesized narration between renders.
Through-line: the instructor's Example 2 (swap a's and b's) on ▷aabbba,
Lecture 20 pp. 9-10, traced one configuration at a time. Each step either
writes or moves, as in her δ tables.
"""

import hashlib
import json
import os
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
import wave

import numpy as np
from manimlib import (
    FadeIn, FadeOut, Indicate, Line, Polygon, RoundedRectangle, Scene, Text, Transform, VGroup,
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

# Narration. On-screen captions are shorter and are given with each cue.
SPEECH = {
    # 1 · recap
    "recap_dfa": "Let's start from machines you already know. A D F A remembers only one thing, the state it is in. That is enough to check that a string ends in a b, but not enough to count.",
    "recap_pda": "A P D A adds a stack. Now it can count a's against b's, so it checks a to the n, b to the n. But one stack cannot also check a matching run of c's.",
    "recap_tm": "A Turing machine adds the most memory: an endless tape it can read, write, and revisit. With it, a machine can check a n b n c n, and anything a program can compute.",
    "recap_ladder": "So the ladder is: regular, inside context free, inside decidable, inside recognizable, inside all languages. Today we climb to the top two rungs, and find where machines stop.",
    # 2 · components
    "tape": "A Turing machine has three parts. First, the tape. It is an endless row of cells with one symbol in each. It holds the input, the scratch work, and the answer.",
    "head": "Second, the head. It looks at exactly one cell at a time. In one step it can change that cell, or move one cell left or right.",
    "state": "Third, the state register. It remembers which step of the plan we are on, like a sticky note saying step three. There are only finitely many states.",
    "component_predict": "Contest two asked this. Which component stores the symbols? Think before I answer.",
    "component_answer": "The tape. The state register stores only the state name. Because there are few states, the tape does the real remembering.",
    "ends": "The tape begins with a left end marker, drawn as a small triangle. The head can never fall off it. After the input, every cell is a blank, drawn as a little cup. The tape never runs out to the right.",
    # 3 · rule book
    "quintuple": "In the handwritten notes, a machine is a list of five things. K, the states. Sigma, the alphabet with blank and the left marker. Delta, the rules. s, the start state. And H, the halting states.",
    "erase_table": "Here is her first example, erase every a. Each row says: in this state, seeing this symbol, do this. Read the first row. In q zero, seeing a, go to q one and write a blank.",
    "write_or_move": "Look at the second part of each answer. A symbol means write it, and the head stays. An arrow means move one cell, and the tape stays. One step does one or the other, never both.",
    "erase_run": "Watch it run on three a's. Step off the marker. Erase. Step right. Erase. Step right. Erase. Step right. Now q zero sees a blank, and halts in h.",
    "ladder_rules": "Two side rules. On the left marker, the only allowed action is move right. And nobody ever writes the left marker.",
    # 4 · configurations
    "snapshot": "Pause a run at any moment. To resume it later, you need three facts. The state, everything on the tape, and where the head is. That snapshot is a configuration.",
    "notation": "She writes it in brackets: the state, a comma, then the tape. The scanned symbol is underlined. So this says: state q one, head on the a.",
    "yields": "One step turns one configuration into the next. The turnstile sign is read yields. With a star, it means zero or more steps. A chain of them is a computation.",
    "config_predict": "Contest two set B asked what one configuration contains. Say the three parts to yourself.",
    "config_answer": "State, tape contents, and head position. Not the table, and not the list of all states.",
    # 5 · the swap machine trace
    "swap_table": "Now the main example from her slides. This machine swaps a's and b's. In q zero it swaps the symbol under the head. In q one it steps right. Blank means the input is finished.",
    "swap_start": "The input is a a b b b a, and the head starts on the first a. The start configuration is q zero, head on a.",
    "swap_p1": "Before anything changes, find the row. State q zero, scanned symbol a. What is the next configuration? Pause and write it.",
    "swap_s1": "Row q zero, a, says q one, b. That is a write. The a becomes b. The head stays on the same cell, and the state becomes q one.",
    "swap_s2": "Now the row for q one, b, says q zero, right arrow. A move. The underline shifts one cell right. The tape does not change.",
    "swap_s3": "q zero sees a. Write b, go to q one.",
    "swap_s4": "q one moves right. Read the rows in pairs: swap, then step.",
    "swap_p5": "Now we are in q zero, on the first b. Which row decides step five? Try it.",
    "swap_s5": "Row q zero, b, writes a. This is exactly the slide's example, C one yields C two. Now you know where it came from.",
    "swap_rest": "The same pair repeats. Swap b to a, step. Swap the next b, step. Swap the last a to b, and step onto the blank.",
    "swap_p13": "q zero now scans a blank. Which row applies, and what happens?",
    "swap_halt": "Row q zero, blank, goes to h. h is a halting state, so no rule applies after it. Thirteen steps turned a a b b b a into b b a a a b.",
    "swap_paper": "On paper, write one configuration per line. Underline the scanned symbol, and note the rule on the right. End with one summary line using yields star.",
    # 6 · outcomes
    "outcomes": "Every run ends in one of three ways. It accepts: it halts in the accept state. It rejects: it halts in a reject state. Or it loops: it never halts, and there is never an answer.",
    "loop_table": "Here is her third example. On a, move left. On the marker, move right. On a blank, halt.",
    "loop_run": "Start with the head on an a. Left onto the marker. Right onto the a. Left. Right. The same configuration keeps coming back. It bounces forever.",
    "loop_predict": "Same machine, but the head starts on a blank. What happens?",
    "loop_answer": "It halts at once, using the blank row. So whether a machine halts can depend on the input.",
    "accept_terms": "Her handwritten machines call the accept state y and the reject state n. L of M is the set of strings M accepts. Strings that are rejected, or looped on, are simply not in L of M.",
    "loop_trap": "Careful. Looping is not rejecting. A rejecting machine said no. A looping machine never said anything, like a phone stuck on loading.",
    # 7 · variants and Church-Turing
    "multitape": "Can a fancier machine do more? A multi tape machine has several tapes, each with its own head. A single tape machine can simulate it, in about t squared time.",
    "ntm": "A nondeterministic machine may branch, and accepts if some branch accepts. A deterministic machine can simulate it too, in exponential time.",
    "same_power": "So variants change speed, never what can be computed. Three cooking pots are faster than one, but they don't make new dishes.",
    "church": "The Church Turing thesis says: anything that can be computed by an algorithm can be computed by a Turing machine. It is a thesis, not a theorem, because algorithm is an informal idea.",
    "church_use": "That is why everything we prove impossible for Turing machines is impossible for every program, and every compiler, in every language.",
    # 8 · recognizer vs decider
    "decider": "A decider is a shopkeeper who always answers. Yes, in stock. Or no, not in stock. It halts on every input. Its language is called decidable, or recursive.",
    "recognizer": "A recognizer shouts yes when the item is there. But when it isn't, it may keep searching the storeroom forever. Its language is recognizable, also called recursively enumerable.",
    "rec_predict": "Contest two asked: a language is recognizable if a Turing machine does what? Choose before I show it.",
    "rec_answer": "It accepts members, but may loop on non members. Halting on every input is the stronger notion, a decider.",
    "groups": "Every decider is also a recognizer, so decidable sits inside recognizable. Outside both are languages with no machine at all, like the diagonal language. Undecidable means not decidable, the outer two rings.",
    # 9 · complements
    "complement": "The complement of L is every string not in L. Suppose M decides L. Every run ends in accept or reject. Swap the two states, and every answer flips.",
    "complement_fail": "So the complement of a decidable language is decidable. But try the swap on a recognizer. A run that loops still loops. Recognizable languages are not closed under complement.",
    "guards": "Now suppose one machine recognizes L, and another recognizes its complement. Run them side by side, one step each in turn. Like two guards at a door: one shouts if you're on the list, one shouts if you're not.",
    "guards_result": "One of them must shout. So the combined machine always halts. L is decidable exactly when L and its complement are both recognizable.",
    "comp_predict": "The halting problem is recognizable but not decidable. What does that force about its complement?",
    "comp_answer": "Its complement cannot be recognizable. Otherwise both would be recognizable, and halting would be decidable.",
    # 10 · the halting problem
    "halt_statement": "The halting problem asks: given any program M and any input w, will M eventually halt on w? We can simulate, and say yes if it halts. But if it loops, the simulation loops too.",
    "halt_assume": "Let's prove that no perfect checker exists. Suppose one does. Call it H. H takes a program and an input, always halts, and correctly says halts or loops.",
    "halt_build": "Using H, build a contrarian program D. D takes a program's code, and asks H what that program does on its own code. If H says halts, D loops forever. If H says loops, D halts.",
    "halt_feed": "Now feed D its own code. Pause. What happens?",
    "halt_case1": "If D halts, then H must have said loops. So H was wrong.",
    "halt_case2": "If D loops, then H must have said halts. Wrong again. Both cases contradict, so H cannot exist. The halting problem is undecidable.",
    "halt_party": "It is her party puzzle. A guest shakes hands with everyone who doesn't shake their own hand. Does that guest shake their own hand? Either answer breaks the rule. The diagonal language has the same self disagreement.",
    # 11 · reductions
    "reduce_meaning": "To show more problems are impossible, we use reductions. P one reduces to P two if an always halting converter turns every P one question into a P two question with the same answer. Like typing an address into a map app.",
    "reduce_direction": "Direction matters. If a P two solver existed, convert then ask would solve P one. So if P one is known impossible, P two is impossible. Put the known hard problem inside the new one.",
    "reduce_predict": "You want to prove a new problem X undecidable, using the halting problem. Which way does the arrow go?",
    "reduce_answer": "Halting reduces to X. Known hard, then new. The reverse proves nothing. Purana mushkil problem, phir naya problem.",
    "reduce_example": "Example. Universal language reduces to halting. From M and w, build M prime: run M; if it accepts, halt; if it rejects, loop forever. Now M prime halts exactly when M accepts.",
    # 12 · Rice
    "rice": "Rice's theorem generalizes all of this. Every nontrivial property of the language a machine accepts is undecidable. Nontrivial means true for some machines, false for others.",
    "rice_semantic": "Is L of M empty? Finite? Regular? Does it contain one zero one? All about behaviour, all nontrivial, so all undecidable.",
    "rice_predict": "Now: does M have more than ten states? Does Rice make that undecidable?",
    "rice_answer": "No. That's about how M is written, not what it accepts. Just count the states. Rice covers only semantic, nontrivial properties.",
    # 13 · compilers
    "static": "Back to compilers. Checks about the program's text are decidable: lexing, parsing, types, declared names. Checks about its behaviour are not.",
    "line50": "Here is why. Put a call to P on x, then line fifty. Line fifty is reached exactly when P halts on x. A perfect reachability checker would solve the halting problem.",
    "sound": "So analysers approximate and play safe. Like a smoke detector that sometimes beeps for toast, but never stays silent in a fire. False alarms, but no missed errors.",
    "layers": "Optimizers face three limits. Undecidable questions about behaviour. Intractable ones, like register allocation, that are solvable but too slow. And missing run time information.",
    "incomplete": "So compilers are sound but incomplete. They never make an unsafe change, but they miss some safe ones, and they rely on heuristics and testing.",
    "phase": "Even pass order matters. With debug equal to zero, propagate the constant first. Then if debug becomes if zero, and dead code elimination removes the call.",
    "finish": "That's the block. Trace a machine in configurations, tell looping from rejecting, decidable from recognizable, and reason about complements, halting, reductions and Rice. Now try the practice questions.",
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


def card(title, value, x, y, *, w=5.6, h=0.97, color=INK, size=30, mono=True):
    return VGroup(
        box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color == INK else color),
        left(title, x - w / 2 + 0.20, y + h / 2 - 0.22, 19, MUTED, bold=True, width=w - 0.40),
        left(value, x - w / 2 + 0.20, y - 0.14, size, color, mono=mono, width=w - 0.40),
    )


def note(value, x, y, w, h, color=INK, size=25):
    group = VGroup(box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color == INK else color))
    lines = value.split("\n")
    for index, line in enumerate(lines):
        offset = (len(lines) - 1) / 2 - index
        group.add(centered(line, x, y + offset * size * 0.0155, size, color, width=w - 0.3))
    return group


class Tape(VGroup):
    """A row of tape cells with a head pointer and a state tag above the scanned cell."""

    def __init__(self, cells, head, state, x0, y, *, cell=0.66):
        super().__init__()
        self.cell, self.x0, self.y = cell, x0, y
        self.symbols = list(cells)
        self.boxes = VGroup(*(box(cell - 0.06, cell - 0.06, self.x(i), y) for i in range(len(cells))))
        self.glyphs = VGroup(*(centered(s, self.x(i), y, 30, INK, mono=True) for i, s in enumerate(cells)))
        self.more = centered("…", self.x(len(cells)), y, 30, MUTED)
        self.head = head
        self.pointer = Polygon(at(0, 0), at(-0.17, -0.26), at(0.17, -0.26),
                               fill_color=GOLD, fill_opacity=1, stroke_width=0).move_to(at(self.x(head), y - 0.52))
        self.tag = VGroup(box(0.86, 0.46, self.x(head), y + 0.66, fill_color=GREEN_BOX, border=TEAL),
                          centered(state, self.x(head), y + 0.66, 24, TEAL, mono=True, bold=True))
        self.boxes[head].set_stroke(GOLD, 3)
        self.add(self.boxes, self.glyphs, self.more, self.pointer, self.tag)

    def x(self, index):
        return self.x0 + index * self.cell


def config_text(state, cells, head, x, y, size=30, color=INK, *, prefix=""):
    """Her configuration form, (state, ▷tape), with the scanned symbol underlined."""
    value = f"{prefix}({state}, {cells})"
    text = left(value, x, y, size, color, mono=True)
    glyph = text.submobjects[(prefix.replace(" ", "") + f"({state},").__len__() + head]
    mark = Line(glyph.get_corner(np.array([-1, -1, 0])) + at(0, -0.07),
                glyph.get_corner(np.array([1, -1, 0])) + at(0, -0.07), stroke_color=GOLD, stroke_width=4)
    return VGroup(text, mark)


class DeltaTable(VGroup):
    def __init__(self, rows, x, y, *, w=5.3, h=0.46, size=24, words=True):
        super().__init__()
        self.rows = VGroup()
        self.row_y = []
        header = VGroup(
            left("q", x - w / 2 + 0.20, y, 20, MUTED, bold=True),
            left("σ", x - w / 2 + 0.80, y, 20, MUTED, bold=True),
            left("δ(q, σ)", x - w / 2 + 1.85, y, 20, MUTED, bold=True),
        )
        if words:
            header.add(left("in words", x - w / 2 + 3.30, y, 20, MUTED, bold=True))
        self.add(header)
        for index, cells in enumerate(rows):
            ry = y - (index + 1) * h
            self.row_y.append(ry)
            row = VGroup(
                left(cells[0], x - w / 2 + 0.20, ry, size, INK, mono=True),
                left(cells[1], x - w / 2 + 0.80, ry, size, INK, mono=True),
                left(cells[2], x - w / 2 + 1.85, ry, size, TEAL, mono=True),
            )
            if words and len(cells) > 3:
                row.add(left(cells[3], x - w / 2 + 3.30, ry, 18, MUTED, width=w - 3.45))
            self.rows.add(row)
        self.add(self.rows)
        self.x, self.w, self.h = x, w, h
        self.marker = None

    def mark(self, index):
        item = box(self.w, self.h - 0.04, self.x, self.row_y[index], fill_color=GOLD, border=GOLD)
        return item.set_fill(GOLD, opacity=0.16)


ERASE = (("q0", "a", "(q1, ⊔)", "erase: write ⊔"), ("q0", "⊔", "(h, ⊔)", "nothing left: halt"),
         ("q0", "▷", "(q0, →)", "step off ▷"), ("q1", "a", "(q0, a)", "never used"),
         ("q1", "⊔", "(q0, →)", "move to next cell"), ("q1", "▷", "(q1, →)", "never used"))
SWAP = (("q0", "a", "(q1, b)", "write b over a"), ("q0", "b", "(q1, a)", "write a over b"),
        ("q0", "⊔", "(h, ⊔)", "end of input: halt"), ("q0", "▷", "(q0, →)", "step off ▷"),
        ("q1", "a,b,⊔", "(q0, →)", "move right"), ("q1", "▷", "(q1, →)", "never used"))


class TuringFilm(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.scene_items = []
        self.chapters = []
        self.add(
            left("COMPILER DESIGN  /  TURING MACHINES AND DECIDABILITY", -6.22, 3.54, 23, TEAL, bold=True),
            Line(at(-6.23, 2.50), at(6.23, 2.50), stroke_color=LINE, stroke_width=2),
            box(12.50, 4.70, 0, 0.02, fill_color=SURFACE),
            box(12.50, 1.16, 0, -3.02, fill_color=PANEL),
        )
        default_model = Path.home() / ".local/share/compiler-study-tts"
        model = Path(os.environ.get("CD_TTS_DIR", default_model))
        with TemporaryDirectory(prefix="turing-voice-") as scratch:
            self.voice_paths = self.synthesize(model, Path(scratch))
            self.recap()
            self.components()
            self.rule_book()
            self.configurations()
            self.swap_trace()
            self.outcomes()
            self.variants()
            self.recognizers()
            self.complements()
            self.halting()
            self.reductions()
            self.rice()
            self.compilers()
        if timeline := os.environ.get("CD_TURING_TIMELINE"):
            timing = {"chapters": self.chapters, "duration": round(self.get_time(), 3)}
            path = Path(timeline)
            path.write_text(json.dumps(timing, indent=2) + "\n", encoding="utf-8")
            meta = [";FFMETADATA1", "title=Turing machines and decidability"]
            ends = [c["time"] for c in self.chapters[1:]] + [timing["duration"]]
            for chapter, end in zip(self.chapters, ends):
                meta += ["[CHAPTER]", "TIMEBASE=1/1000", f"START={int(chapter['time'] * 1000)}",
                         f"END={int(end * 1000)}", f"title={chapter['title']}"]
            path.with_name("chapters.ffmeta").write_text("\n".join(meta) + "\n", encoding="utf-8")

    def synthesize(self, model, scratch):
        cache = Path(os.environ.get("CD_TURING_VOICE_CACHE", scratch))
        cache.mkdir(parents=True, exist_ok=True)
        names = {key: hashlib.sha1(("af_heart|0.93|" + text).encode()).hexdigest()[:16]
                 for key, text in SPEECH.items()}
        missing = [(names[key], SPEECH[key]) for key in SPEECH if not (cache / f"{names[key]}.wav").exists()]
        if missing:
            run([str(model / "venv/bin/python"), "-c", SYNTHESIZE, str(model), str(cache)],
                input=json.dumps(missing), text=True, check=True)
        return {key: cache / f"{name}.wav" for key, name in names.items()}

    # ---- shared helpers -------------------------------------------------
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
            if item in self.scene_items:
                self.scene_items.remove(item)

    def swap_in(self, old, new):
        self.clear(old)
        self.reveal(new)

    def cue(self, key, caption, motion=None, *, at_fraction=0.28, hold=0.48):
        path = self.voice_paths[key]
        with wave.open(str(path)) as clip:
            duration = clip.getnframes() / clip.getframerate()
        text = left(caption, -5.96, -3.02, 27, INK, width=11.91)
        self.add(text)
        start = self.get_time()
        self.add_sound(str(path), time_offset=0.12)
        if motion:
            self.wait(0.12 + duration * at_fraction)
            motion()
        self.wait(max(0.12, start + duration + 0.12 + hold - self.get_time()))
        self.remove(text)

    def pause(self, caption, seconds=4.0):
        """Silent think time with the answer still hidden."""
        text = left(caption, -5.96, -3.02, 27, GOLD, width=11.91)
        self.add(text)
        self.wait(seconds)
        self.remove(text)

    def write(self, tape, index, symbol, *, run_time=0.55):
        new = centered(symbol, tape.x(index), tape.y, 30, GOLD, mono=True)
        self.play(Indicate(tape.boxes[index], color=GOLD, scale_factor=1.08),
                  Transform(tape.glyphs[index], new), run_time=run_time)
        tape.symbols[index] = symbol

    def move(self, tape, direction, *, run_time=0.45):
        target = tape.head + (1 if direction == "→" else -1)
        if target < 0:
            return
        tape.boxes[tape.head].set_stroke(LINE, 1.6)
        shift = at((target - tape.head) * tape.cell, 0)
        self.play(tape.pointer.animate.shift(shift), tape.tag.animate.shift(shift), run_time=run_time)
        tape.boxes[target].set_stroke(GOLD, 3)
        tape.head = target

    def set_state(self, tape, state, color=TEAL):
        new = centered(state, tape.x(tape.head), tape.y + 0.66, 24, color, mono=True, bold=True)
        self.play(Transform(tape.tag[1], new), run_time=0.25)

    # ---- 1 · recap ------------------------------------------------------
    def recap(self):
        self.chapter("Why we need a stronger machine", 1)
        dfa = card("DFA  ·  memory: only its current state", "ends in ab ✓     aⁿbⁿ ✗", -2.95, 1.55, w=6.0)
        pda = card("PDA  ·  memory: a stack", "aⁿbⁿ ✓     aⁿbⁿcⁿ ✗", -2.95, 0.40, w=6.0)
        tm = card("TM  ·  memory: a tape it can read, write, revisit", "aⁿbⁿcⁿ ✓   any program ✓", -2.95, -0.75,
                  w=6.0, color=TEAL)
        self.cue("recap_dfa", "A DFA remembers only its state: it cannot count.", lambda: self.reveal(dfa))
        self.cue("recap_pda", "A PDA adds a stack: aⁿbⁿ yes, aⁿbⁿcⁿ no.", lambda: self.reveal(pda))
        self.cue("recap_tm", "A Turing machine adds an endless rewritable tape.", lambda: self.reveal(tm))
        rungs = VGroup(*(
            note(name, 3.55, 1.62 - i * 0.80, 4.6, 0.62, color, size=24)
            for i, (name, color) in enumerate((
                ("All languages  (no machine)", RED), ("Recognizable  (TM may loop)", GOLD),
                ("Decidable  (TM always halts)", TEAL), ("Context-free  (PDA)", INK), ("Regular  (DFA)", INK),
            ))
        ))
        self.cue("recap_ladder", "Regular ⊂ Context-free ⊂ Decidable ⊂ Recognizable ⊂ All",
                 lambda: self.reveal(rungs), at_fraction=0.10)

    # ---- 2 · components ------------------------------------------------
    def components(self):
        self.chapter("Tape, head and state register", 2)
        tape = Tape("▷aba⊔⊔⊔", 1, "q3", -3.4, 0.55)
        self.cue("tape", "TAPE: endless cells, one symbol each. Input + scratch + answer.",
                 lambda: self.reveal(VGroup(tape.boxes, tape.glyphs, tape.more),
                                     left("tape", -4.95, 0.55, 24, MUTED, bold=True)))
        self.cue("head", "HEAD: sees one cell. Each step: write it, or move one cell.",
                 lambda: self.reveal(tape.pointer, left("head", tape.x(1) + 0.30, -0.02, 24, GOLD, bold=True)))
        self.cue("state", "STATE REGISTER: which step of the plan. Finitely many states.",
                 lambda: self.reveal(tape.tag, left("state register", tape.x(1) + 0.55, 1.21, 24, TEAL, bold=True)))
        question = note("Which component stores the symbols?\nA. Tape   B. State register   C. Transition table only",
                        0, -1.38, 11.2, 0.95, GOLD, size=26)
        self.cue("component_predict", "Contest 2 Set A Q2 · predict", lambda: self.reveal(question), at_fraction=0.05)
        self.pause("Think: which one holds a, b, a?", 4.0)
        answer = note("A. Tape  ·  the state register holds only “q3”", 0, -1.38, 11.2, 0.95, TEAL, size=28)
        self.cue("component_answer", "Tape = notebook · head = pencil tip · state = sticky note",
                 lambda: self.swap_in(question, answer), at_fraction=0.05)
        ends = VGroup(
            left("▷  left end: never fall off, never write it", 2.05, 1.05, 23, MUTED, mono=False),
            left("⊔  blank: the tape never runs out →", 2.05, 0.45, 23, MUTED),
        )
        self.cue("ends", "▷ = left end marker   ·   ⊔ = blank", lambda: self.reveal(ends))

    # ---- 3 · the rule book ---------------------------------------------
    def rule_book(self):
        self.chapter("The rule book: write or move", 5)
        five = left("M = (K, Σ, δ, s, H)", -5.75, 1.85, 32, TEAL, mono=True)
        self.cue("quintuple", "K states · Σ alphabet · δ rules · s start · H halting states",
                 lambda: self.reveal(five), at_fraction=0.05)
        table = DeltaTable(ERASE, -2.85, 1.20, w=6.0, size=22)
        marker = table.mark(0)
        self.cue("erase_table", "Example 1 · erase every a.  δ(q0, a) = (q1, ⊔)",
                 lambda: self.reveal(marker, table), at_fraction=0.10)
        rule = VGroup(
            left("δ(q, σ) = (p, b)", 0.85, 1.55, 30, INK, mono=True),
            left("b a symbol → WRITE it, head stays", 0.85, 0.95, 25, GOLD),
            left("b = ← or → → MOVE, tape stays", 0.85, 0.45, 25, TEAL),
            left("Ek step: ya likho, ya chalo.", 0.85, -0.10, 25, MUTED),
        )
        self.cue("write_or_move", "One step writes OR moves. Never both.", lambda: self.reveal(rule))
        tape = Tape("▷aaa⊔", 0, "q0", 1.20, -1.35, cell=0.62)
        self.reveal(tape)

        def run_erase():
            plan = (("→", 2, "q0"), ("⊔", 0, "q1"), ("→", 4, "q0"), ("⊔", 0, "q1"), ("→", 4, "q0"),
                    ("⊔", 0, "q1"), ("→", 4, "q0"))
            for action, row, state in plan:
                self.swap_marker(table, row)
                if action == "→":
                    self.move(tape, "→", run_time=0.35)
                else:
                    self.write(tape, tape.head, "⊔", run_time=0.40)
                self.set_state(tape, state)
            self.swap_marker(table, 1)
            self.set_state(tape, "h", GOLD)

        self.marker = marker
        self.cue("erase_run", "Step off ▷ · erase · step · erase · step · erase · step · halt in h",
                 run_erase, at_fraction=0.02)
        self.cue("ladder_rules", "On ▷ the only action is → .  ▷ is never written.")

    def swap_marker(self, table, index):
        new = table.mark(index)
        self.play(Transform(self.marker, new), run_time=0.18)

    # ---- 4 · configurations --------------------------------------------
    def configurations(self):
        self.chapter("Configurations and ⊢", 7)
        tape = Tape("▷bbabba⊔", 3, "q1", -4.9, 1.05)
        self.cue("snapshot", "A configuration = state + whole tape + head position.", lambda: self.reveal(tape))
        written = config_text("q1", "▷bbabba⊔", 3, -1.9, -0.25, 36, TEAL)
        self.cue("notation", "Written (q1, ▷bbabba⊔) with the scanned symbol underlined.",
                 lambda: self.reveal(written))
        chain = VGroup(
            config_text("q0", "▷bbbbba", 3, -5.6, -1.05, 28, prefix="C₁ = "),
            left("⊢M", -0.55, -1.05, 30, GOLD, mono=True),
            config_text("q1", "▷bbabba", 3, 0.3, -1.05, 28, prefix="C₂ = "),
            left("by δ(q0, b) = (q1, a)", 2.45, -1.62, 22, MUTED),
            left("⊢M* = zero or more steps", -5.6, -1.62, 22, MUTED),
        )
        self.cue("yields", "C₁ ⊢M C₂: “C₁ yields C₂” in one step.", lambda: self.reveal(chain))
        self.cue("config_predict", "Contest 2 Set B Q6 · what is one configuration?")
        self.pause("Name the three parts.", 3.0)
        self.cue("config_answer", "State · tape contents · head position",
                 lambda: self.reveal(note("state  +  tape  +  head position", 3.3, 1.30, 5.2, 0.70, TEAL, size=26)),
                 at_fraction=0.05)

    # ---- 5 · the through-line trace ------------------------------------
    def swap_trace(self):
        self.chapter("Trace the swap machine on ▷aabbba", 9)
        table = DeltaTable(SWAP, -3.25, 2.05, w=5.6, size=22)
        self.cue("swap_table", "Example 2 (Lecture 20 pp. 9–10): q0 swaps, q1 steps right.",
                 lambda: self.reveal(table), at_fraction=0.05)
        tape = Tape("▷aabbba⊔", 1, "q0", 0.75, 1.15)
        state = {"before": None, "after": None}
        steps = (
            # (table row, action, new state)
            (0, "b", "q1"), (4, "→", "q0"), (0, "b", "q1"), (4, "→", "q0"), (1, "a", "q1"), (4, "→", "q0"),
            (1, "a", "q1"), (4, "→", "q0"), (1, "a", "q1"), (4, "→", "q0"), (0, "b", "q1"), (4, "→", "q0"),
            (2, "⊔", "h"),
        )
        # Precompute configurations from the same plan, so the text always agrees with the tape.
        configs = [("q0", "▷aabbba⊔", 1)]
        cells, head = list("▷aabbba⊔"), 1
        for _, action, new_state in steps:
            if action == "→":
                head += 1
            else:
                cells[head] = action
            configs.append((new_state, "".join(cells), head))

        def config_rows(index):
            rows = []
            if index > 0:
                s, c, h = configs[index - 1]
                rows.append(config_text(s, c, h, -0.35, -0.55, 28, MUTED, prefix="   "))
            s, c, h = configs[index]
            rows.append(config_text(s, c, h, -0.35, -1.15, 30, INK, prefix="⊢M " if index else "   "))
            return VGroup(*rows)

        self.marker = table.mark(0)
        current = config_rows(0)
        self.cue("swap_start", "Start configuration: (q0, ▷aabbba⊔), head on the first a.",
                 lambda: self.reveal(tape, current))
        self.reveal(self.marker)
        self.cue("swap_p1", "Find the row (q0, a) first. Predict the next configuration.", hold=0.2)
        self.pause("Write it: state? tape? underline where?", 4.5)
        captions = {
            1: ("swap_s1", "δ(q0, a) = (q1, b): WRITE. Head stays; state → q1."),
            2: ("swap_s2", "δ(q1, b) = (q0, →): MOVE. Tape unchanged."),
            3: ("swap_s3", "q0 on a: write b."),
            4: ("swap_s4", "q1: step right. Swap, then step."),
            5: ("swap_s5", "δ(q0, b) = (q1, a) · this is slide 8's C₁ ⊢M C₂"),
        }

        def do_step(index, quick=False):
            row, action, new_state = steps[index - 1]
            if not quick:
                self.swap_marker(table, row)
            else:
                self.play(Transform(self.marker, table.mark(row)), run_time=0.12)
            if action == "→":
                self.move(tape, "→", run_time=0.30 if quick else 0.45)
            else:
                self.write(tape, tape.head, action, run_time=0.35 if quick else 0.55)
            self.set_state(tape, new_state, GOLD if new_state == "h" else TEAL)

        for index in range(1, 6):
            if index == 5:
                self.cue("swap_p5", "Now (q0, ▷bbbbba⊔) with the head on b. Which row decides step 5?", hold=0.2)
                self.pause("Match BOTH the state and the scanned symbol.", 4.0)
            key, caption = captions[index]

            def advance(index=index):
                nonlocal current
                do_step(index)
                new = config_rows(index)
                self.clear(current)
                self.reveal(new)
                current = new

            self.cue(key, caption, advance, at_fraction=0.20)

        def run_rest():
            nonlocal current
            for index in range(6, 13):
                do_step(index, quick=True)
                new = config_rows(index)
                self.clear(current)
                self.reveal(new)
                current = new

        self.cue("swap_rest", "Steps 6–12: swap, step, swap, step… onto the blank.", run_rest, at_fraction=0.02)
        self.cue("swap_p13", "(q0, ▷bbaaab⊔) with the head on ⊔. Which row now?", hold=0.2)
        self.pause("Is there a row for (q0, ⊔)? Where does it go?", 3.5)

        def halt():
            nonlocal current
            do_step(13)
            new = config_rows(13)
            self.clear(current)
            self.reveal(new)
            current = new

        self.cue("swap_halt", "δ(q0, ⊔) = (h, ⊔): halt. aabbba → bbaaab in 13 steps.", halt, at_fraction=0.15)
        summary = VGroup(
            box(11.9, 0.62, 0, -1.85, fill_color=GREEN_BOX, border=TEAL),
            centered("(q0, ▷aabbba)  ⊢M*  (h, ▷bbaaab⊔)", 0, -1.85, 28, TEAL, mono=True),
        )
        self.cue("swap_paper", "On paper: one configuration per line, underline, rule on the right, ⊢M* summary.",
                 lambda: self.reveal(summary))

    # ---- 6 · outcomes ---------------------------------------------------
    def outcomes(self):
        self.chapter("Halt, accept, reject or loop", 17)
        three = VGroup(
            note("ACCEPT\nhalts in y (q_accept)", -4.1, 1.55, 3.6, 0.95, TEAL, size=25),
            note("REJECT\nhalts in n (q_reject)", 0.0, 1.55, 3.6, 0.95, GOLD, size=25),
            note("LOOP\nnever halts: no answer", 4.1, 1.55, 3.6, 0.95, RED, size=25),
        )
        self.cue("outcomes", "Three outcomes. “Halts” = accepts or rejects.", lambda: self.reveal(three))
        loop_rows = (("q0", "a", "(q0, ←)"), ("q0", "⊔", "(h, ⊔)"), ("q0", "▷", "(q0, →)"))
        table = DeltaTable(loop_rows, -3.9, 0.65, w=3.8, size=22, words=False)
        self.cue("loop_table", "Example 3: a on → move left · ▷ → move right · ⊔ → halt",
                 lambda: self.reveal(table), at_fraction=0.05)
        tape = Tape("▷aaaa⊔", 1, "q0", 0.0, -0.20, cell=0.62)
        self.reveal(tape)
        self.marker = table.mark(0)
        self.reveal(self.marker)

        def bounce():
            for _ in range(3):
                self.swap_marker(table, 0)
                self.move(tape, "←", run_time=0.35)
                self.swap_marker(table, 2)
                self.move(tape, "→", run_time=0.35)
            self.reveal(left("same configuration again → loops forever", 0.0, -1.20, 24, RED))

        self.cue("loop_run", "(q0, ▷aaaa) ⊢ (q0, ▷aaaa) ⊢ (q0, ▷aaaa) ⊢ …", bounce, at_fraction=0.05)
        self.cue("loop_predict", "Predict: same machine, head starts on ⊔.", hold=0.2)
        self.pause("Which row applies first?", 3.5)
        self.cue("loop_answer", "δ(q0, ⊔) = (h, ⊔): halts at once. Halting depends on the input.",
                 lambda: self.reveal(left("head on ⊔ → halts at once", 0.0, -1.70, 24, TEAL)))
        self.clear(table, tape, self.marker, *[item for item in self.scene_items[-2:]])
        terms = VGroup(
            card("L(M)", "the set of strings M accepts", -2.95, -0.05, w=5.8, size=26, mono=False),
            card("rejected or looped on", "not in L(M)", 3.0, -0.05, w=5.6, size=26, mono=False, color=GOLD),
        )
        self.cue("accept_terms", "Accept = halt in y · reject = halt in n · L(M) = accepted strings",
                 lambda: self.reveal(terms))
        trap = note("Looping ≠ rejecting.  A loop never says “no”.", 0, -1.45, 11.0, 0.70, RED, size=28)
        self.cue("loop_trap", "Trap: looping is NOT rejecting.", lambda: self.reveal(trap))

    # ---- 7 · variants ----------------------------------------------------
    def variants(self):
        self.chapter("Variants and the Church–Turing thesis", 22)
        multi = card("Multi-tape TM  ·  several tapes, one head each", "1 tape simulates it in O(t²)",
                     -2.95, 1.45, w=5.8, size=26)
        ntm = card("Nondeterministic TM  ·  accepts if SOME branch accepts", "deterministic in 2^O(t)",
                   3.0, 1.45, w=5.6, size=26)
        self.cue("multitape", "Multi-tape: same power, O(t²) single-tape simulation.", lambda: self.reveal(multi))
        self.cue("ntm", "NTM: same power, exponential-time simulation.", lambda: self.reveal(ntm))
        same = note("Same computability as a standard TM.  Only speed changes.", 0, 0.30, 11.6, 0.70, TEAL, size=28)
        self.cue("same_power", "Variants change SPEED, never WHAT can be computed.", lambda: self.reveal(same))
        thesis = note("Anything computable by an algorithm\nis computable by a Turing machine.", 0, -0.88, 11.6, 1.05,
                      GOLD, size=30)
        self.cue("church", "Church–Turing THESIS (not a theorem: “algorithm” is informal).",
                 lambda: self.reveal(thesis))
        self.cue("church_use", "Impossible for TMs ⇒ impossible for every program and compiler.",
                 lambda: self.reveal(left("programs ≡ TMs", 3.4, -1.80, 24, MUTED, bold=True)))

    # ---- 8 · recognizers -------------------------------------------------
    def recognizers(self):
        self.chapter("Recognizer vs decider", 24)
        decider = card("DECIDER  ·  decidable = recursive", "w ∈ L: accept    w ∉ L: reject", -2.95, 1.45,
                       w=5.8, size=26, color=TEAL)
        recog = card("RECOGNIZER  ·  recognizable = RE", "w ∈ L: accept    w ∉ L: reject or LOOP", 3.0, 1.45,
                     w=5.6, size=24, color=GOLD)
        self.cue("decider", "Decider: always answers. Halts on every input.", lambda: self.reveal(decider))
        self.cue("recognizer", "Recognizer: says yes on members; may search forever otherwise.",
                 lambda: self.reveal(recog))
        question = note("Recognizable means a TM…\nA. halts on every input   B. accepts members, may loop on non-members",
                        0, 0.05, 11.6, 0.95, GOLD, size=25)
        self.cue("rec_predict", "Contest 2 Set B Q5 · predict", lambda: self.reveal(question), at_fraction=0.05)
        self.pause("A or B?", 3.5)
        answer = note("B.  (A describes a decider.)", 0, 0.05, 11.6, 0.95, TEAL, size=30)
        self.cue("rec_answer", "B · accepts members, may loop on non-members", lambda: self.swap_in(question, answer),
                 at_fraction=0.05)
        rings = VGroup(
            note("All languages · non-RE: Ld, complement of HALT", 0, -1.00, 11.6, 0.52, RED, size=22),
            note("Recognizable (RE) · Lu, HALT", 0, -1.55, 8.6, 0.52, GOLD, size=22),
            note("Decidable (recursive) · {aⁿbⁿ}", 0, -2.05, 5.6, 0.44, TEAL, size=22),
        )
        self.clear(answer)
        self.cue("groups", "Decidable ⊂ Recognizable ⊂ All.  Undecidable = not decidable.",
                 lambda: self.reveal(*(ring.shift(at(0, 1.05)) for ring in rings)))

    # ---- 9 · complements -------------------------------------------------
    def complements(self):
        self.chapter("Complements", 26)
        before = card("M decides L", "accept ⇔ w ∈ L    reject ⇔ w ∉ L", -2.95, 1.45, w=5.8, size=25)
        after = card("M′ = M with accept ⇄ reject", "accept ⇔ w ∉ L    reject ⇔ w ∈ L", 3.0, 1.45, w=5.6,
                     size=25, color=TEAL)
        self.cue("complement", "Swap q_accept and q_reject: every answer flips.",
                 lambda: (self.reveal(before), self.reveal(after)))
        fail = note("Decidable: closed under complement ✓     Recognizer: a loop stays a loop ✗", 0, 0.42, 11.6,
                    0.62, GOLD, size=24)
        self.cue("complement_fail", "Recognizable languages are NOT closed under complement.",
                 lambda: self.reveal(fail))
        guards = VGroup(
            note("M₁ recognizes L\naccepts → ACCEPT", -3.9, -0.65, 3.8, 0.95, TEAL, size=24),
            note("M₂ recognizes the complement\naccepts → REJECT", 3.2, -0.65, 5.0, 0.95, GOLD, size=24),
            centered("⇄ one step each", -0.65, -0.65, 20, MUTED),
        )
        self.cue("guards", "Run both side by side, one step each in turn.", lambda: self.reveal(guards))
        theorem = note("L decidable  ⇔  L and its complement are both recognizable", 0, -1.62, 11.6, 0.55, TEAL,
                       size=26)
        self.cue("guards_result", "One guard must shout, so it always halts (Set B Q10).",
                 lambda: self.reveal(theorem))
        self.clear(before, after, fail)
        question = note("HALT is recognizable but NOT decidable.\nWhat is its complement?", 0, 1.10, 11.6, 1.05,
                        GOLD, size=28)
        self.cue("comp_predict", "Predict before the reveal.", lambda: self.reveal(question), at_fraction=0.05)
        self.pause("Use the theorem in the bottom row.", 4.0)
        answer = note("NOT recognizable (non-RE).  Else HALT would be decidable.", 0, 1.10, 11.6, 1.05, TEAL,
                      size=28)
        self.cue("comp_answer", "Complement of HALT is not RE.", lambda: self.swap_in(question, answer),
                 at_fraction=0.05)

    # ---- 10 · halting problem -------------------------------------------
    def halting(self):
        self.chapter("The halting problem", 29)
        statement = note("HALT = { (M, w) : M halts on input w }", 0, 1.65, 11.6, 0.62, INK, size=28)
        self.cue("halt_statement", "Does program M eventually halt on input w?  Recognizable: simulate.",
                 lambda: self.reveal(statement))
        h_box = note("H(M, w)\n“halts” or “loops”", -4.15, 0.45, 3.4, 1.10, TEAL, size=25)
        self.cue("halt_assume", "Suppose a perfect checker H exists (always halts, always right).",
                 lambda: self.reveal(h_box))
        d_box = VGroup(
            box(7.6, 1.30, 1.85, 0.45, fill_color=PANEL, border=GOLD),
            left("D(⟨M⟩):  ask H(M, ⟨M⟩)", -1.85, 0.80, 25, GOLD, mono=True),
            left("H says “halts”  →  D loops forever", -1.85, 0.36, 24, INK),
            left("H says “loops”  →  D halts", -1.85, -0.04, 24, INK),
        )
        self.cue("halt_build", "Build D: do the OPPOSITE of H's prediction on your own code.",
                 lambda: self.reveal(d_box))
        feed = note("Run D on ⟨D⟩ — its own code.  Does D halt?", 0, -0.82, 11.6, 0.55, GOLD, size=27)
        self.cue("halt_feed", "Predict: what happens when D reads ⟨D⟩?", lambda: self.reveal(feed), at_fraction=0.05)
        self.pause("Try both cases: D halts … D loops …", 4.5)
        case1 = left("D halts ⇒ H said “loops” ⇒ H was wrong ✗", -5.6, -1.45, 25, RED)
        self.cue("halt_case1", "Case 1: D halts ⇒ H said “loops” ⇒ wrong.", lambda: self.reveal(case1))
        case2 = left("D loops ⇒ H said “halts” ⇒ H was wrong ✗   ⇒  no H exists", -5.6, -1.95, 25, RED)
        self.cue("halt_case2", "Case 2: D loops ⇒ H said “halts” ⇒ wrong. HALT is undecidable.",
                 lambda: self.reveal(case2))
        self.clear(h_box, d_box, feed, case1, case2)
        party = VGroup(
            note("Party rule: shake hands with everyone who does\nNOT shake their own hand. Do you shake your own?",
                 0, 0.40, 11.6, 1.10, GOLD, size=26),
            note("Ld = { wᵢ : Mᵢ does not accept wᵢ }  is not even RE", 0, -1.05, 11.6, 0.62, TEAL, size=26),
        )
        self.cue("halt_party", "Same self-disagreement: the party puzzle and the diagonal language Ld.",
                 lambda: self.reveal(party))

    # ---- 11 · reductions -------------------------------------------------
    def reductions(self):
        self.chapter("Reductions: known-hard to new", 33)
        p1 = note("P₁ question", -4.5, 1.40, 2.8, 0.75, INK, size=26)
        conv = note("converter\n(always halts)", -0.6, 1.40, 3.2, 0.95, GOLD, size=24)
        p2 = note("P₂ question\nsame yes / no", 3.6, 1.40, 3.6, 0.95, TEAL, size=24)
        arrows = VGroup(centered("→", -2.55, 1.40, 40, MUTED), centered("→", 1.40, 1.40, 40, MUTED))
        self.cue("reduce_meaning", "P₁ ≤ P₂: convert every P₁ question to a P₂ question, same answer.",
                 lambda: self.reveal(p1, conv, p2, arrows))
        rule = note("P₁ impossible  ⇒  P₂ impossible.   Show:  KNOWN-HARD ≤ NEW", 0, 0.20, 11.6, 0.62, GOLD,
                    size=27)
        self.cue("reduce_direction", "A P₂-solver would solve P₁. So hardness flows from P₁ to P₂.",
                 lambda: self.reveal(rule))
        question = note("Prove new problem X undecidable using HALT:\nHALT ≤ X   or   X ≤ HALT ?", 0, -1.00,
                        11.6, 1.05, GOLD, size=27)
        self.cue("reduce_predict", "Predict the direction.", lambda: self.reveal(question), at_fraction=0.05)
        self.pause("Which problem goes inside the other?", 4.0)
        answer = note("HALT ≤ X   (known-hard → new).  X ≤ HALT proves nothing.", 0, -1.00, 11.6, 1.05, TEAL,
                      size=27)
        self.cue("reduce_answer", "Purana mushkil problem → naya problem.", lambda: self.swap_in(question, answer),
                 at_fraction=0.05)
        self.clear(answer, rule)
        example = VGroup(
            left("Lu ≤ HALT:  from (M, w) build M′ = “run M; accept → halt; reject → loop forever”", -5.8, 0.20,
                 23, INK, width=11.5),
            left("M accepts w  ⇔  M′ halts on w", -5.8, -0.45, 28, TEAL, mono=True),
            left("A HALT decider would decide Lu — impossible.", -5.8, -1.10, 24, MUTED),
        )
        self.cue("reduce_example", "Worked: Lu ≤ HALT. Turn “reject” into “loop”.", lambda: self.reveal(example))

    # ---- 12 · Rice --------------------------------------------------------
    def rice(self):
        self.chapter("Rice's theorem", 37)
        statement = note("Every NONTRIVIAL property of the language L(M) is undecidable.", 0, 1.65, 11.6, 0.62,
                         GOLD, size=27)
        self.cue("rice", "Nontrivial = true for some machines, false for others.", lambda: self.reveal(statement))
        semantic = VGroup(*(
            left(text, -5.6, 0.90 - i * 0.50, 25, TEAL)
            for i, text in enumerate(("Is L(M) empty?   finite?   regular?", "Does M accept 101?",
                                      "→ semantic + nontrivial → undecidable"))
        ))
        self.cue("rice_semantic", "About behaviour (semantic) and nontrivial → undecidable.",
                 lambda: self.reveal(semantic))
        question = note("Does M have more than 10 states?  Undecidable by Rice?", 0, -0.95, 11.6, 0.62, GOLD, size=27)
        self.cue("rice_predict", "Predict: does Rice apply?", lambda: self.reveal(question), at_fraction=0.05)
        self.pause("Is it about L(M), or about how M is written?", 4.0)
        answer = note("No: syntactic (how M is written). Count the states → decidable.", 0, -0.95, 11.6, 0.62,
                      TEAL, size=27)
        self.cue("rice_answer", "Rice covers only semantic, nontrivial properties.",
                 lambda: self.swap_in(question, answer), at_fraction=0.05)

    # ---- 13 · compilers ----------------------------------------------------
    def compilers(self):
        self.chapter("What compilers cannot know", 39)
        text_side = card("About the TEXT · decidable", "lexing, parsing, types, names", -2.95, 1.45, w=5.8,
                         size=25, color=TEAL, mono=False)
        run_side = card("About the RUN · undecidable in general", "reachable? null? same output?", 3.0, 1.45,
                        w=5.6, size=25, color=RED, mono=False)
        self.cue("static", "Structure: decidable.  Behaviour: undecidable (Rice).",
                 lambda: self.reveal(text_side, run_side))
        program = VGroup(
            left("P(x);", -5.6, 0.40, 28, INK, mono=True),
            left('line50: print("done");', -5.6, -0.05, 28, INK, mono=True),
            left("line 50 reached  ⇔  P halts on x", 0.9, 0.18, 26, GOLD),
        )
        self.cue("line50", "A perfect reachability checker would decide HALT.", lambda: self.reveal(program))
        sound = note("Sound / conservative: false alarms OK, missed errors never.\nsafe · buggy · don't know",
                     0, -1.20, 11.6, 0.95, TEAL, size=25)
        self.cue("sound", "Smoke detector: beeps for toast, never silent in a fire.", lambda: self.reveal(sound))
        self.clear(text_side, run_side, program, sound)
        layers = VGroup(
            card("1 · Undecidable", "smallest equivalent program", -4.1, 1.40, w=3.8, size=22, color=RED,
                 mono=False),
            card("2 · Intractable (NP-hard)", "register allocation", 0.0, 1.40, w=3.8, size=22, color=GOLD,
                 mono=False),
            card("3 · Missing information", "run-time input unknown", 4.1, 1.40, w=3.8, size=22, mono=False),
        )
        self.cue("layers", "Three layers of limits on optimization.", lambda: self.reveal(layers))
        incomplete = note("Sound but incomplete: never unsafe, some safe changes missed.", 0, 0.25, 11.6, 0.60,
                          TEAL, size=27)
        self.cue("incomplete", "Compilers: sound but incomplete · heuristics · testing",
                 lambda: self.reveal(incomplete))
        phase = VGroup(
            left("int debug = 0;  if (debug) log(\"x\");", -5.6, -0.65, 26, INK, mono=True),
            left("const-prop first → if (0) log(\"x\") → DCE removes it", -5.6, -1.25, 24, GOLD, mono=True,
                 width=11.3),
        )
        self.cue("phase", "Phase ordering: propagate constants, then remove dead code.", lambda: self.reveal(phase))
        self.cue("finish", "Next: practice questions, then the blank-page paper question.", hold=1.9)
