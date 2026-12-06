"""Render Runtime and code generation with ManimGL and the local Kokoro Heart model.

From the project root (draft):
    mkdir -p render-output/runtime
    CD_RUNTIME_TIMELINE=render-output/runtime/timeline.json CD_RUNTIME_VOICE_CACHE=render-output/runtime/voice \
      PYTHONDONTWRITEBYTECODE=1 \
      .venv/bin/manimgl lessons/08-runtime/film.py RuntimeFilm \
      -w -q --hd --fps 30 --video_dir render-output/runtime --file_name lesson-raw

The render writes timeline.json and chapters.ffmeta side by side. Package with:
    ffmpeg -i render-output/runtime/lesson-raw.mp4 -i render-output/runtime/chapters.ffmeta \
      -map 0:v:0 -map 0:a:0 -map_metadata 1 -map_chapters 1 -c:v libx264 -crf 20 -preset slow \
      -pix_fmt yuv420p -af loudnorm=I=-16:TP=-1.5:LRA=11 -c:a aac -b:a 128k -ar 48000 \
      -movflags +faststart lessons/08-runtime/video/lesson.mp4
    ffmpeg -ss 200 -i lessons/08-runtime/video/lesson.mp4 -frames:v 1 \
      -vf scale=1280:-2 -q:v 3 lessons/08-runtime/video/lesson.jpg
Then copy the chapter times into lesson.js.
Set CD_TTS_DIR to override ~/.local/share/compiler-study-tts.

Sources: Lecture 22 Run-Time Environments Part 2 (pp. 2-20) and Lecture 26
Code Generation Back End (pp. 1-7). Colouring, spill and bytecode traces on
her running example are new worked steps, checked by script.
"""

import json
import os
from hashlib import sha1
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from textwrap import fill
import wave

import numpy as np
from manimlib import (
    DOWN, UP, Arrow, Circle, FadeIn, FadeOut, Line, RoundedRectangle, Scene, Text,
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
BLUE = "#B7D3FF"
GREEN_BOX = "#204740"
GOLD_BOX = "#473B2B"
RED_BOX = "#482E3C"
BLUE_BOX = "#24395A"
FILLS = {TEAL: GREEN_BOX, GOLD: GOLD_BOX, RED: RED_BOX, BLUE: BLUE_BOX}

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

# Caption text shown on screen. SAY holds a spoken variant where symbols would trip the voice.
SPEECH = {
    # 1 · recap
    "open": "Last block, the front end turned source code into three-address code. Here is the instructor's running example, a small function f. Each TAC line does at most one operation.",
    "questions": "Now the back end asks two questions. First, where does every value live while the program runs? Second, how does each TAC line become instructions a machine can run?",
    "route": "We answer the first with memory areas and stack frames. We answer the second with assembly, registers and bytecode.",
    # 2 · memory
    "layout": "A running program gets one block of memory, cut into four areas. Code sits at the bottom. Global and static data sits just above it.",
    "heapstack": "The heap grows up from there. The stack starts at the top and grows down. The free space between them can be used by either one.",
    "analogy": "Think of a kitchen. The recipe book is the code. Fixed shelves hold the globals. A big storeroom is the heap. A pile of trays, one per order, is the stack.",
    "place_predict": "Predict. A global counter, a local i, and a block from malloc. Which area holds each one? Think before the arrows appear.",
    "place": "The global goes in the data area, at one fixed address. The local i goes in the current stack frame. The malloc block goes in the heap.",
    "static": "Static allocation fixes every address at compile time. That is perfect for globals. But a recursive call needs a fresh copy of its locals each time, so static allocation cannot handle recursion.",
    "heap": "The heap hands out blocks of any size, in any order. A free list tracks the holes. After many frees the holes become small and scattered. That is fragmentation.",
    "heap2": "Here 300 bytes are free in total, but no single hole holds 200. Heap allocation is the most flexible strategy, and the least efficient.",
    # 3 · activation record
    "ar_def": "Each time a function is called, it gets its own block on the stack. The lecture calls it an activation record, or stack frame. It is pushed when the call starts and popped when the call returns.",
    "fields1": "Her field list, top to bottom. The return value, for the answer. The actual parameters, supplied by the caller. A control link, pointing to the caller's record.",
    "fields2": "An access link, for non-local data. Saved machine status, which holds the return address and saved registers. Then local data, and temporaries.",
    "card": "It is like a hotel check-in card for one stay. Who sent you, where to go back to, what you brought, and your scratch notes. At checkout, the card is thrown away.",
    # 4 · recursion
    "prog": "Here is her recursive example. main calls p. p calls q of 3. q of a returns a plus q of a minus 1, and q of 1 returns 1.",
    "push_main": "Watch the stack. main starts first, then p. She draws each new frame below the one that called it.",
    "push_q": "q of 3 calls q of 2, and q of 2 calls q of 1. Each call gets its own frame, with its own copy of a.",
    "count_predict": "Predict. While q of 1 is running, how many activation records are live?",
    "count": "Five. main, p, q of 3, q of 2 and q of 1. Count main too. A call that has started and not returned still has a frame.",
    "unwind1": "Now unwind. q of 1 puts 1 in its return value field, and its frame is popped.",
    "unwind2": "q of 2 computes 2 plus 1, which is 3. Pop. Then q of 3 computes 3 plus 3, which is 6. Pop.",
    "contest": "Contest 2 asked this. main calls A, A calls B, B calls C, and nothing has returned. How many active frames? Count before the answer appears.",
    "contest_a": "Four. One frame per unfinished call, including main.",
    # 5 · calling convention
    "callseq": "Who builds the new frame? Her calling sequence. The caller evaluates the arguments and places them in the callee's record. It stores the return address and the old stack top.",
    "callseq2": "The caller moves stack top past the new frame and branches to the callee. The callee saves the registers it needs, sets up its locals, and starts.",
    "retseq": "On return, the callee puts the return value in its slot, restores stack top and the saved registers, and jumps to the return address.",
    "alpha": "Contest 2 asked this too. If alpha calls beta, what brings control back to alpha when beta finishes? Think first.",
    "alpha_a": "The return address, saved in beta's stack frame. So the answer is the stack frame.",
    "saved": "Registers are shared by every function. Caller-saved registers are scratch: if the caller needs one after the call, the caller saves it first. Callee-saved registers must look unchanged: a callee that uses one saves and restores it.",
    "regs": "Real conventions also fix where arguments go. On 64-bit Linux the first integer arguments travel in rdi and rsi, and so on, and the result comes back in rax.",
    # 6 · parameter passing
    "lr": "Two words first. An l-value is a location, an address. An r-value is the value stored there. The environment maps a name to its location. The state maps that location to its value.",
    "byvalue": "Call-by-value passes a copy, the r-value. Changing the copy never changes the caller's variable.",
    "byref": "Call-by-reference passes the address. Contest 2 set A: revise gets x as the address of n, and y as a copy of m. n is 9 and m is 4.",
    "ref1": "Line one. Star x equals star x plus y. n becomes 13.",
    "ref2": "Line two. y equals y times 2. Only the copy changes. y is 8, and m stays 4.",
    "ref_predict": "Predict the last line. Star x equals star x minus y. What is n now?",
    "ref3": "13 minus 8 is 5. So n is 5, and m is still 4.",
    "copyrestore": "Copy-restore copies the value in, then copies the formal back at return. In her unsafe example, x becomes 2, the global a is set to 0, then the restore copies 2 back into a. It prints 2.",
    "byname": "Call-by-name substitutes the argument's text into the body. In her Init example, A of j is re-evaluated every time it is used, with the current j.",
    # 7 · dangling
    "dangle": "Her dangle function returns the address of its local i. But i lives inside dangle's own frame.",
    "dangle_pop": "When dangle returns, that frame is popped. p still holds the address. p now points at storage that is gone. That is a dangling reference.",
    "fix": "The fix. Never return a pointer to a local. Return the value instead, or use storage that lives longer, static or heap.",
    # 8 · instruction format
    "format": "Now the second question. A machine instruction is a row of bits cut into fields. The opcode says what to do. The operand fields say what to do it to.",
    "rij": "In MIPS style, R format names three registers. I format holds a 16-bit immediate. J format holds a jump address.",
    "limit": "Field sizes set limits. A 5-bit register field allows 2 to the 5, which is 32 registers. That caps k, the number of registers the allocator can use.",
    "modes_predict": "Addressing modes say where an operand lives. Look at the gold operands. Which one needs a trip to memory?",
    "modes": "The 5 is immediate: it sits inside the instruction. R2 is a register. Minus 4 of fp is memory, base plus offset: a local in the frame. Only memory mode is slow.",
    "risc": "On a RISC machine, only load and store touch memory. Arithmetic works on registers and immediates.",
    # 9 · TAC to assembly
    "arith": "Map one TAC line at a time. x equals y plus z: load y, load z, add, then store into x. Her store writes the destination first.",
    "consts": "A constant uses the immediate form, ADDI. LI loads a constant. A multiply by 8 can become a shift left by 3.",
    "naive": "Apply this naive mapping to f. Every variable lives in memory. That costs 21 instructions, and 14 of them touch memory. Register allocation will cut that down.",
    "branch": "Branches keep their labels. goto L becomes J L. if x less than y goto L becomes BLT. Each relation has its own branch.",
    "loop_predict": "Predict. For while i is less than n, the test sits at the top and must leave the loop. Which branch do we write?",
    "loop": "The inverted test. BGE: branch if i is greater than or equal to n, out to L2. The body follows, then J L1 jumps back.",
    # 10 · liveness and interference
    "live": "A variable is live at a point if its current value may still be read later. A value needs a register only while it is live.",
    "rule": "Work bottom up. Live-in equals live-out, minus the variable defined, plus the variables used.",
    "table1": "return r uses r, so live-in is r. Line 7 defines r and uses t and x, so live-in is t and x.",
    "table2": "Line 6 gives s, c and x. Line 5 defines s from a and b, giving a, b, c and x.",
    "table3": "Lines 4 to 1 each define a constant, so they only remove a name. The table is done.",
    "edges": "Now the edges. At each definition, join the defined variable to every other variable live after that line.",
    "edges_predict": "Predict. Line 5 defines s. Is s joined to a?",
    "edges2": "No. Line 5 is the last use of a and b, so they are not live after it. s is joined only to c and x, and it can reuse a's register.",
    "graph": "Nine edges in all, matching the lecture. After line 4, x, a, b and c are all live together. That is a four-clique, so this block needs four registers.",
    # 11 · colouring and spilling
    "colour": "Colours are registers. Joined nodes need different colours. Asking whether k colours are enough is k-colourability. It is NP-complete for k of 3 or more, so compilers use a heuristic.",
    "simplify": "Try k equals 3. Remove any node with fewer than 3 neighbours. r goes, then t, then s.",
    "stuck_predict": "x, a, b and c now have 3 neighbours each. Can we remove another one?",
    "stuck": "No. We are stuck, so something must be spilled. A spill keeps a value in memory instead of a register.",
    "choose": "Pick the cheapest spill that helps most. Each candidate has one definition and one use. x has the longest range and the most neighbours, so spill x.",
    "rewrite": "Store x right after it is defined, and load it back just before line 7. Now at most three values are live at once.",
    "assign": "Pop the nodes and give each the lowest free register. a gets R1, b gets R2, c gets R3. s and t reuse R1. The reloaded x gets R2.",
    "final": "The final code has 9 instructions instead of 21. Only one store and one load touch memory.",
    # 12 · bytecode
    "vm": "The other target is bytecode for a virtual machine. A stack machine keeps operands on a stack, so it needs no register allocation. The same bytecode runs anywhere the VM runs.",
    "parts": "The VM has a code array, a program counter, an operand stack, local slots in frames, and an optional constant pool.",
    "set": "Her instruction set: PUSH, LOAD and STORE, arithmetic, comparisons that push 1 or 0, and jumps. JZ jumps when the top is zero.",
    "map": "The rule: push the operands, apply the operation, store the result. Each variable gets a slot number.",
    "run1": "s equals a plus b. LOAD 1 pushes a. LOAD 2 pushes b. ADD pops both and pushes 3. STORE 4 saves it in s.",
    "run_predict": "t equals s times c. After LOAD 4 and LOAD 3, what will MUL leave on the stack?",
    "run2": "It pops 3 and 3, and pushes 9. Then r equals t plus x leaves 19, and RET returns it.",
    "jz": "For a loop, an if-false jump becomes JZ. When the JZ is written, its target is still unknown. Leave a hole and fill it in later. That is backpatching.",
    # 13 · checklist
    "recap1": "For the exam. Count frames as calls not yet returned, including main. A write through a reference changes the real variable at once.",
    "recap2": "For code: map TAC line by line, compute liveness bottom up, join each definition to its live-out, colour with k, and spill when stuck. For bytecode: operands, operation, store.",
    "finish": "Now walk through it at your own pace, then try the practice and a blank-page paper.",
}

SAY = {
    "open": "Last block, the front end turned source code into three address code. Here is the instructor's running example, a small function f. Each T A C line does at most one operation.",
    "questions": "Now the back end asks two questions. First, where does every value live while the program runs? Second, how does each T A C line become instructions a machine can run?",
    "regs": "Real conventions also fix where arguments go. On sixty four bit Linux, the first integer arguments travel in R D I and R S I, and so on, and the result comes back in R A X.",
    "lr": "Two words first. An L value is a location, an address. An R value is the value stored there. The environment maps a name to its location. The state maps that location to its value.",
    "byvalue": "Call by value passes a copy, the R value. Changing the copy never changes the caller's variable.",
    "modes": "The 5 is immediate: it sits inside the instruction. R 2 is a register. Minus 4 of F P is memory, base plus offset: a local in the frame. Only memory mode is slow.",
    "arith": "Map one T A C line at a time. x equals y plus z: load y, load z, add, then store into x. Her store writes the destination first.",
    "consts": "A constant uses the immediate form, add I. L I loads a constant. A multiply by 8 can become a shift left by 3.",
    "branch": "Branches keep their labels. go to L becomes J L. If x less than y, go to L, becomes B L T. Each relation has its own branch.",
    "loop": "The inverted test. B G E: branch if i is greater than or equal to n, out to L 2. The body follows, then J L 1 jumps back.",
    "assign": "Pop the nodes and give each the lowest free register. a gets R 1, b gets R 2, c gets R 3. s and t reuse R 1. The reloaded x gets R 2.",
    "colour": "Colours are registers. Joined nodes need different colours. Asking whether k colours are enough is k colourability. It is N P complete for k of 3 or more, so compilers use a heuristic.",
    "vm": "The other target is bytecode for a virtual machine. A stack machine keeps operands on a stack, so it needs no register allocation. The same bytecode runs anywhere the V M runs.",
    "parts": "The V M has a code array, a program counter, an operand stack, local slots in frames, and an optional constant pool.",
    "set": "Her instruction set: push, load and store, arithmetic, comparisons that push 1 or 0, and jumps. J Z jumps when the top is zero.",
    "run1": "s equals a plus b. Load 1 pushes a. Load 2 pushes b. Add pops both and pushes 3. Store 4 saves it in s.",
    "run_predict": "t equals s times c. After load 4 and load 3, what will multiply leave on the stack?",
    "run2": "It pops 3 and 3, and pushes 9. Then r equals t plus x leaves 19, and return hands it back.",
    "jz": "For a loop, an if false jump becomes J Z. When the J Z is written, its target is still unknown. Leave a hole and fill it in later. That is backpatching.",
}

CHAPTERS = (
    ("From TAC to a running program", 1),
    ("Four areas of memory", 2),
    ("One call, one activation record", 7),
    ("Recursion grows and shrinks the stack", 9),
    ("Calling and return sequences", 15),
    ("Passing parameters", 19),
    ("Dangling references", 24),
    ("Instruction format and addressing modes", 25),
    ("TAC to assembly", 29),
    ("Liveness and the interference graph", 32),
    ("Colouring and spilling", 36),
    ("Bytecode for a stack machine", 40),
    ("Exam checklist", 44),
)


def at(x, y):
    return np.array([x, y, 0.0])


def label(value, size, color=INK, *, width=None, mono=False, bold=False):
    if mono:
        value = value.replace(" ", "\u00a0")  # Pango would otherwise drop leading and trailing spaces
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


def outline(w, h, x, y, color=GOLD):
    return RoundedRectangle(
        width=w, height=h, corner_radius=0.08, stroke_color=color, stroke_width=3, fill_opacity=0,
    ).move_to(at(x, y))


def chip(value, x, y, w, color=INK, *, h=0.62, size=26, mono=True):
    return VGroup(
        box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color in (INK, MUTED) else color),
        centered(value, x, y, size, color, mono=mono, width=w - 0.22),
    )


def row(name, value, x, y, *, w=5.4, color=INK, size=30):
    return VGroup(
        box(w, 0.92, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color == INK else color),
        left(name, x - w / 2 + 0.20, y + 0.24, 19, MUTED, bold=True, width=w - 0.40),
        left(value, x - w / 2 + 0.20, y - 0.14, size, color, mono=True, width=w - 0.40),
    )


def char_width(size):
    """Menlo advance width. Text positions by visible glyphs, so leading spaces need an explicit offset."""
    return label("0" * 20, size, mono=True).get_width() / 20


def code(lines, x, y, size=24, gap=0.42, color=INK):
    step = char_width(size)
    return VGroup(*(left(text.lstrip(" "), x + (len(text) - len(text.lstrip(" "))) * step, y - i * gap, size, color,
                         mono=True) if text.strip() else left("·", x, y - i * gap, size, SURFACE, mono=True)
                    for i, text in enumerate(lines)))


def arrow(start, end, color=GOLD, buff=0.08):
    return Arrow(at(*start), at(*end), buff=buff, fill_color=color, thickness=3.2)


def node(name, x, y, color=INK, radius=0.33):
    return VGroup(
        Circle(radius=radius, stroke_color=LINE if color == INK else color, stroke_width=3,
               fill_color=FILLS.get(color, PANEL), fill_opacity=1).move_to(at(x, y)),
        centered(name, x, y, 26, color, mono=True, bold=True),
    )


def edge(p, q, color=MUTED, radius=0.33):
    start, end = at(*p), at(*q)
    direction = (end - start) / np.linalg.norm(end - start)
    return Line(start + direction * radius, end - direction * radius, stroke_color=color, stroke_width=3)


def frame_box(name, detail, x, y, color=INK, *, w=3.8, h=0.60):
    return VGroup(
        box(w, h, x, y, fill_color=FILLS.get(color, PANEL), border=LINE if color == INK else color),
        left(name, x - w / 2 + 0.18, y, 26, color, mono=True, bold=True),
        left(detail, x - w / 2 + 1.40, y, 22, MUTED, mono=True, width=w - 1.55),
    )


class RuntimeFilm(Scene):
    default_camera_config = {"background_color": BG}

    def construct(self):
        self.scene_items = []
        self.chapters = []
        self.add(
            left("COMPILER DESIGN  /  RUNTIME AND CODE GENERATION", -6.22, 3.54, 23, TEAL, bold=True),
            Line(at(-6.23, 2.50), at(6.23, 2.50), stroke_color=LINE, stroke_width=2),
            box(12.50, 4.70, 0, 0.02, fill_color=SURFACE),
            box(12.50, 1.16, 0, -3.02, fill_color=PANEL),
        )
        default_model = Path.home() / ".local/share/compiler-study-tts"
        model = Path(os.environ.get("CD_TTS_DIR", default_model))
        cache = os.environ.get("CD_RUNTIME_VOICE_CACHE")
        with TemporaryDirectory(prefix="runtime-voice-") as scratch:
            self.voice_dir = Path(cache or scratch)
            self.voice_dir.mkdir(parents=True, exist_ok=True)
            # Each clip is named by its key and a hash of its spoken text, so a cache survives edits.
            names = {key: f"{key}-{sha1(SAY.get(key, text).encode()).hexdigest()[:10]}" for key, text in SPEECH.items()}
            missing = [key for key in SPEECH if not (self.voice_dir / f"{names[key]}.wav").exists()]
            if missing:
                run(
                    [str(model / "venv/bin/python"), "-c", SYNTHESIZE, str(model), scratch],
                    input=json.dumps([SAY.get(key, SPEECH[key]) for key in missing]), text=True, check=True,
                )
                for number, key in enumerate(missing):
                    Path(scratch, f"{number}.wav").replace(self.voice_dir / f"{names[key]}.wav")
            self.voice_paths = {key: self.voice_dir / f"{names[key]}.wav" for key in SPEECH}
            for section in (
                self.recap, self.memory, self.record, self.recursion, self.calling, self.parameters,
                self.dangling, self.instructions, self.assembly, self.liveness, self.colouring,
                self.bytecode, self.checklist,
            ):
                section()
        if timeline := os.environ.get("CD_RUNTIME_TIMELINE"):
            self.write_timeline(Path(timeline))

    def write_timeline(self, path):
        duration = round(self.get_time(), 3)
        path.write_text(json.dumps({"chapters": self.chapters, "duration": duration}, indent=2) + "\n",
                        encoding="utf-8")
        end_times = [chapter["time"] for chapter in self.chapters[1:]] + [duration]
        with path.with_name("chapters.ffmeta").open("w", encoding="utf-8") as metadata:
            print(";FFMETADATA1\ntitle=Runtime and code generation", file=metadata)
            for chapter, end in zip(self.chapters, end_times):
                print(f'\n[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(chapter["time"] * 1000)}'
                      f'\nEND={round(end * 1000)}\ntitle={chapter["title"]}', file=metadata)

    # ---- machinery copied from the predictive film -------------------------------------
    def chapter(self, index, *items):
        title, step = CHAPTERS[index]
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
        """Clear everything except the chapter heading."""
        self.clear(*self.scene_items[1:])

    def swap(self, old, new):
        self.play(FadeOut(old), FadeIn(new), run_time=0.35)
        self.scene_items.remove(old)
        self.scene_items.append(new)

    def copy(self, source, target):
        self.play(TransformFromCopy(source, target, path_arc=-0.13), run_time=0.55)
        self.scene_items.append(target)

    def push(self, item, direction=DOWN):
        self.play(FadeIn(item, shift=direction * 0.35), run_time=0.45)
        self.scene_items.append(item)

    def pop(self, item, direction=UP):
        self.play(FadeOut(item, shift=direction * 0.35), run_time=0.45)
        self.scene_items.remove(item)

    def cue(self, key, motion=None, *, at_fraction=0.28, hold=0.48):
        path = self.voice_paths[key]
        with wave.open(str(path)) as clip:
            duration = clip.getnframes() / clip.getframerate()
        caption = left(fill(SPEECH[key], width=96), -5.96, -3.02, 26, width=11.91)
        if caption.get_height() > 0.86:
            caption.set_height(0.86)
            caption.move_to(at(-5.96 + caption.get_width() / 2, -3.02))
        self.add(caption)
        start = self.get_time()
        self.add_sound(str(path), time_offset=0.12)
        if motion:
            self.wait(0.12 + duration * at_fraction)
            motion()
        self.wait(max(0.12, start + duration + 0.12 + hold - self.get_time()))
        self.remove(caption)

    def steps(self, *pairs):
        """Run a list of motions spread across one cue: [(fraction, motion), ...]."""
        def runner():
            begin = self.get_time()
            for offset, motion in pairs:
                self.wait(max(0.05, begin + offset - self.get_time()))
                motion()
        return runner

    # ---- 1 · recap ----------------------------------------------------------------------
    def recap(self):
        source = code(["int f() {", "  int x = 10, a = 1,", "      b = 2, c = 3;", "  int s = a + b;",
                       "  int t = s * c;", "  return t + x;", "}"], -5.85, 1.62, 24)
        tac = code(["1: x = 10", "2: a = 1", "3: b = 2", "4: c = 3", "5: s = a + b", "6: t = s * c",
                    "7: r = t + x", "8: return r"], 1.2, 1.78, 24, gap=0.47, color=TEAL)
        self.chapter(0, left("SOURCE  ·  LECTURE 26 RUNNING EXAMPLE", -5.85, 2.12, 19, MUTED, bold=True), source)
        self.cue("open", lambda: self.reveal(
            left("THREE-ADDRESS CODE  ·  ONE BASIC BLOCK", 1.2, 2.12, 19, TEAL, bold=True), tac,
            arrow((-0.9, 0.3), (0.8, 0.3), MUTED),
        ))

        def questions():
            self.clear_board()
            self.reveal(
                row("Question 1  ·  runtime environment", "Where does each value live?", -3.05, 1.35, w=5.9,
                    color=TEAL, size=26),
                row("Question 2  ·  code generation", "How does TAC become instructions?", 3.15, 1.35, w=5.9,
                    color=GOLD, size=26),
            )

        self.cue("questions", questions, at_fraction=0.15)
        names = ("memory", "frames", "calls", "assembly", "registers", "bytecode")
        tiles = [chip(name, -5.05 + i * 2.02, -0.55, 1.86, TEAL if i < 3 else GOLD, size=24) for i, name in enumerate(names)]
        self.cue("route", lambda: self.reveal(*tiles, left("Today's route, in order", -6.0, 0.15, 22, MUTED)))

    # ---- 2 · memory ---------------------------------------------------------------------
    def memory(self):
        cx, w = -3.9, 3.3
        code_seg = chip("Code (text)", cx, -1.75, w, INK, h=0.66, size=24, mono=False)
        data_seg = chip("Static / global data", cx, -1.02, w, INK, h=0.66, size=24, mono=False)
        heap_seg = chip("Heap   ↑ grows up", cx, -0.29, w, TEAL, h=0.66, size=24, mono=False)
        free_seg = VGroup(box(w, 0.82, cx, 0.52, fill_color=SURFACE), centered("free space", cx, 0.52, 22, MUTED))
        stack_seg = chip("Stack   ↓ grows down", cx, 1.35, w, GOLD, h=0.66, size=24, mono=False)
        self.chapter(1, left("high address", -5.5, 2.05, 18, MUTED), left("low address", -5.5, -2.21, 18, MUTED))
        self.cue("layout", self.steps((0.0, lambda: self.push(code_seg, UP)), (2.6, lambda: self.push(data_seg, UP))),
                 at_fraction=0.30)
        self.cue("heapstack", self.steps((0.0, lambda: self.push(heap_seg, UP)), (0.9, lambda: self.reveal(free_seg)),
                                         (1.6, lambda: self.push(stack_seg, DOWN))), at_fraction=0.05)
        kitchen = VGroup(
            left("Code  →  recipe book", 0.2, 1.45, 27),
            left("Globals  →  fixed shelves", 0.2, 0.75, 27),
            left("Heap  →  storeroom, any size, any order", 0.2, 0.05, 27, TEAL, width=5.9),
            left("Stack  →  pile of trays, one per order", 0.2, -0.65, 27, GOLD, width=5.9),
        )
        self.cue("analogy", lambda: self.reveal(left("ANALOGY  ·  A KITCHEN", 0.2, 2.05, 19, MUTED, bold=True), kitchen),
                 at_fraction=0.12)
        self.clear(*self.scene_items[-2:])
        items = [chip("int i;   local in main", 2.9, 1.45, 5.0, INK, size=24),
                 chip("p = malloc(40)", 2.9, 0.45, 5.0, INK, size=24),
                 chip("int count;   global", 2.9, -0.55, 5.0, INK, size=24)]
        self.reveal(left("WHERE DOES EACH ONE LIVE?", 0.4, 2.05, 19, GOLD, bold=True), *items)
        self.cue("place_predict", hold=3.6)

        def place():
            self.reveal(
                arrow((0.38, 1.45), (-2.2, 1.35), GOLD),
                arrow((0.38, 0.45), (-2.2, -0.29), TEAL),
                arrow((0.38, -0.55), (-2.2, -1.02), GOLD),
            )
            self.reveal(left("stack", 5.48, 1.45, 22, GOLD, bold=True), left("heap", 5.48, 0.45, 22, TEAL, bold=True),
                        left("data", 5.48, -0.55, 22, GOLD, bold=True))

        self.cue("place", place, at_fraction=0.10)
        self.clear(*self.scene_items[self.scene_items.index(stack_seg) + 1:])
        self.cue("static", lambda: self.reveal(
            row("Static allocation  ·  bound at compile time", "count → one fixed address", 2.8, 1.35, w=6.4),
            row("Recursion needs a fresh a per call", "q(3) q(2) q(1) → 3 copies of a", 2.8, 0.20, w=6.4, color=RED),
            left("One fixed slot cannot hold three live copies.", 0.0, -0.75, 24, RED, width=6.0),
        ), at_fraction=0.25)
        self.clear(*self.scene_items[self.scene_items.index(stack_seg) + 1:])
        blocks = (("used", 0.9, INK), ("free 120", 1.25, TEAL), ("used", 0.7, INK), ("free 80", 0.95, TEAL),
                  ("used", 0.8, INK), ("free 100", 1.1, TEAL))
        x = -0.1
        strip = []
        for text, width, color in blocks:
            strip.append(chip(text, x + width / 2, 1.05, width - 0.04, color, h=0.72, size=19))
            x += width
        self.cue("heap", lambda: self.reveal(left("THE HEAP  ·  FREE LIST OF HOLES", -0.1, 1.85, 19, TEAL, bold=True),
                                             *strip), at_fraction=0.15)
        self.cue("heap2", lambda: self.reveal(
            left("120 + 80 + 100 = 300 bytes free", -0.1, 0.05, 26, TEAL),
            chip("malloc(200)  →  no hole is big enough", 2.85, -0.75, 5.9, RED, size=22),
            left("fragmentation  ·  most flexible  ·  least efficient", -0.1, -1.55, 22, MUTED),
        ), at_fraction=0.10)

    # ---- 3 · activation record ----------------------------------------------------------
    def record(self):
        fields = (("return value", "answer for the caller"), ("actual parameters", "supplied by the caller"),
                  ("control link", "→ the caller's record"), ("access link", "→ non-local data"),
                  ("saved machine status", "return address, registers"), ("local data", "this call's locals"),
                  ("temporaries", "t1, t2, …"))
        rows, notes = [], []
        for i, (name, note) in enumerate(fields):
            y = 1.98 - i * 0.61
            color = GOLD if name == "saved machine status" else INK
            rows.append(chip(name, -3.1, y, 5.0, color, h=0.56, size=24))
            notes.append(left(note, 0.0, y, 23, GOLD if color == GOLD else MUTED))
        self.chapter(2)
        self.cue("ar_def", self.steps((0.0, lambda: self.push(frame_box("main", "", -3.1, 1.3))),
                                      (0.8, lambda: self.push(frame_box("f()", "← new frame", -3.1, 0.6, TEAL))),
                                      (2.0, lambda: self.reveal(
            left("ACTIVATION RECORD  =  STACK FRAME", 0.0, 1.4, 23, TEAL, bold=True),
            left("pushed when the call starts", 0.0, 0.75, 24, MUTED),
            left("popped when the call returns", 0.0, 0.25, 24, MUTED),
        ))), at_fraction=0.15)
        self.clear(*self.scene_items[1:])
        self.cue("fields1", self.steps(*((i * 1.9, (lambda i=i: self.reveal(rows[i], notes[i]))) for i in range(3))),
                 at_fraction=0.12)
        self.cue("fields2", self.steps(*((i * 1.7, (lambda i=i: self.reveal(rows[i], notes[i]))) for i in range(3, 7))),
                 at_fraction=0.05)
        marks = [outline(5.14, 0.66, -3.1, 1.98 - i * 0.61, TEAL) for i in (2, 4, 1, 5, 6)]
        self.cue("card", self.steps(*((0.9 + i * 1.6, (lambda m=m: self.reveal(m))) for i, m in enumerate(marks))),
                 at_fraction=0.10)

    # ---- 4 · recursion ------------------------------------------------------------------
    def recursion(self):
        program = code(["program main;", "  procedure p;", "    function q(a:integer):integer;", "    begin",
                        "      if (a=1) then q := 1", "      else q := a + q(a-1);", "    end;",
                        "  begin q(3); end;", "begin p; end."], -6.0, 1.95, 20, gap=0.43)
        self.chapter(3, left("LECTURE 22 p. 5", -6.0, -1.98, 18, MUTED, bold=True))
        self.cue("prog", lambda: self.reveal(program), at_fraction=0.05)
        sx = 2.6
        ys = [1.88, 1.18, 0.48, -0.22, -0.92]
        frames = [frame_box("main", "", sx, ys[0]), frame_box("p", "", sx, ys[1]),
                  frame_box("q(3)", "a: 3  ret: ?", sx, ys[2], TEAL), frame_box("q(2)", "a: 2  ret: ?", sx, ys[3], TEAL),
                  frame_box("q(1)", "a: 1  ret: ?", sx, ys[4], TEAL)]
        sp = [left("← top (SP)", sx + 2.02, y, 20, GOLD, bold=True) for y in ys]
        current = {"sp": None}

        def put(i):
            self.push(frames[i])
            if current["sp"] is not None:
                self.swap(current["sp"], sp[i])
            else:
                self.reveal(sp[i])
            current["sp"] = sp[i]

        self.cue("push_main", self.steps((0.0, lambda: put(0)), (1.0, lambda: put(1))), at_fraction=0.18)
        self.cue("push_q", self.steps((0.0, lambda: put(2)), (1.7, lambda: put(3)), (3.4, lambda: put(4))),
                 at_fraction=0.12)
        self.cue("count_predict", hold=3.8)
        self.cue("count", lambda: self.reveal(chip("5 activation records", sx, -1.75, 3.8, GOLD, size=24)),
                 at_fraction=0.05)
        self.clear(self.scene_items[-1])
        calc = {"item": None}

        def finish(i, text, value):
            done = frame_box(f"q({3 - (i - 2)})", f"a: {5 - i}  ret: {value}", sx, ys[i], GOLD)
            note = left(text, 0.2, -1.75, 25, GOLD)
            self.swap(frames[i], done)
            frames[i] = done
            if calc["item"]:
                self.swap(calc["item"], note)
            else:
                self.reveal(note)
            calc["item"] = note

        def drop(i):
            self.pop(frames[i])
            self.swap(current["sp"], sp[i - 1])
            current["sp"] = sp[i - 1]

        self.cue("unwind1", self.steps((0.0, lambda: finish(4, "q(1) = 1", 1)), (1.6, lambda: drop(4))),
                 at_fraction=0.25)
        self.cue("unwind2", self.steps((0.0, lambda: finish(3, "q(2) = 2 + q(1) = 3", 3)), (1.3, lambda: drop(3)),
                                       (2.6, lambda: finish(2, "q(3) = 3 + q(2) = 6", 6)), (4.2, lambda: drop(2))),
                 at_fraction=0.05)

        def contest():
            self.clear_board()
            self.reveal(left("CONTEST 2 SET B  ·  SECTION B Q1", -6.0, 1.95, 19, MUTED, bold=True),
                        left("main() → A() → B() → C()", -6.0, 1.15, 28, INK, mono=True),
                        left("No function has returned yet.", -6.0, 0.45, 25, MUTED))
            for i, name in enumerate(("main", "A", "B", "C")):
                self.push(frame_box(name, "running" if name == "C" else "waiting", 3.15, 1.75 - i * 0.68,
                                    GOLD if name == "C" else INK))

        self.cue("contest", contest, at_fraction=0.10, hold=3.0)
        self.cue("contest_a", lambda: self.reveal(chip("Answer: 4 active frames", -3.4, -0.7, 4.9, TEAL, size=25)),
                 at_fraction=0.05)

    # ---- 5 · calling sequence -----------------------------------------------------------
    def calling(self):
        caller = ["1  evaluate arguments → callee's record", "2  store return address, old stack_top",
                  "3  move stack_top past the new frame", "4  branch to the callee's code"]
        callee = ["5  save the registers it needs", "6  initialise locals, start running"]
        self.chapter(4, left("LECTURE 22 p. 10  ·  CALLING SEQUENCE", -6.0, 2.05, 19, MUTED, bold=True))
        rows_a = [left(t, -5.6, 1.25 - i * 0.52, 25, TEAL if i < 4 else GOLD) for i, t in enumerate(caller + callee)]
        self.reveal(left("CALLER", -5.95, 1.68, 18, TEAL, bold=True))
        self.cue("callseq", self.steps((0.0, lambda: self.reveal(rows_a[0])), (3.0, lambda: self.reveal(rows_a[1]))),
                 at_fraction=0.32)

        def callee_rows():
            self.reveal(rows_a[2])
            self.wait(1.4)
            self.reveal(rows_a[3])
            self.wait(1.0)
            self.reveal(left("CALLEE", -5.95, -0.86, 18, GOLD, bold=True), rows_a[4], rows_a[5])

        rows_a[4].shift(at(0, -0.35))
        rows_a[5].shift(at(0, -0.35))
        self.cue("callseq2", callee_rows, at_fraction=0.05)

        def return_sequence():
            self.clear_board()
            self.reveal(left("LECTURE 22 p. 11  ·  RETURN SEQUENCE", -6.0, 2.05, 19, MUTED, bold=True),
                        left("1  callee stores the return value", -5.6, 1.4, 25, GOLD),
                        left("2  restores stack_top and saved registers", -5.6, 0.85, 25, GOLD),
                        left("3  jumps to the saved return address", -5.6, 0.30, 25, GOLD))

        self.cue("retseq", return_sequence, at_fraction=0.05)

        self.cue("alpha", lambda: self.reveal(frame_box("alpha", "waiting", 3.6, 1.55, INK, w=4.2),
                                              frame_box("beta", "running", 3.6, 0.80, TEAL, w=4.2)),
                 at_fraction=0.20, hold=2.8)
        self.cue("alpha_a", lambda: self.reveal(
            frame_box("beta", "ret addr → alpha", 3.6, 0.80, GOLD, w=4.2),
            chip("Contest 2 B Q9  →  C. stack frame", 1.2, -1.0, 6.4, TEAL, size=22)), at_fraction=0.15)

        def saved():
            self.clear_board()
            self.reveal(
                row("Caller-saved  ·  scratch, volatile", "caller saves before the call", -3.1, 1.45, w=6.0, color=TEAL, size=25),
                row("Callee-saved  ·  preserved", "callee saves at entry, restores", 3.15, 1.45, w=6.0, color=GOLD, size=25),
                left("x86-64: rax rcx rdx rsi rdi r8–r11", -6.0, 0.55, 22, TEAL, mono=True),
                left("x86-64: rbx rbp r12–r15", 0.25, 0.55, 22, GOLD, mono=True),
                left("MIPS: $t0–$t9", -6.0, 0.05, 22, TEAL, mono=True),
                left("MIPS: $s0–$s7", 0.25, 0.05, 22, GOLD, mono=True),
            )

        self.cue("saved", saved, at_fraction=0.08)
        regs = ["rdi", "rsi", "rdx", "rcx", "r8", "r9"]
        self.cue("regs", lambda: self.reveal(
            left("Arguments 1–6", -6.0, -0.85, 22, MUTED),
            *(chip(r, -3.6 + i * 1.12, -0.85, 1.0, INK, h=0.56, size=22) for i, r in enumerate(regs)),
            left("result →", 3.25, -0.85, 22, MUTED), chip("rax", 5.15, -0.85, 1.0, GOLD, h=0.56, size=22),
        ), at_fraction=0.35)

    # ---- 6 · parameter passing ----------------------------------------------------------
    def parameters(self):
        self.chapter(5)
        self.cue("lr", lambda: self.reveal(
            chip("name  n", -4.6, 1.2, 2.4, INK), chip("location  0x40", -0.4, 1.2, 3.2, TEAL),
            chip("value  9", 3.6, 1.2, 2.2, GOLD),
            arrow((-3.35, 1.2), (-2.05, 1.2), MUTED), arrow((1.25, 1.2), (2.45, 1.2), MUTED),
            centered("environment", -2.7, 1.75, 20, MUTED), centered("state", 1.85, 1.75, 20, MUTED),
            left("l-value = location   ·   r-value = value stored there", -5.6, 0.25, 25, INK),
        ), at_fraction=0.10)
        self.cue("byvalue", lambda: self.reveal(
            left("Call-by-value: swap(a, b) gets copies  →  a = 1, b = 2 afterwards", -5.6, -0.6, 24, MUTED),
        ), at_fraction=0.30)
        self.clear_board()
        revise = code(["void revise(int *x, int y) {", "  *x = *x + y;", "  y = y * 2;", "  *x = *x - y;", "}",
                       "n = 9, m = 4;", "revise(&n, m);"], -6.0, 1.95, 21, gap=0.45)
        header = [chip(t, 0.55 + i * 1.52, 1.95, 1.42, MUTED, h=0.52, size=21) for i, t in enumerate(("step", "n (*x)", "y", "m"))]
        self.cue("byref", lambda: self.reveal(left("CONTEST 2 SET A  ·  SECTION B Q3", -6.0, -1.55, 18, MUTED, bold=True),
                                              revise, *header), at_fraction=0.15)

        def trow(i, values, colors):
            return [chip(v, 0.55 + j * 1.52, 1.30 - i * 0.62, 1.42, c, h=0.52, size=22)
                    for j, (v, c) in enumerate(zip(values, colors))]

        start = trow(0, ("start", "9", "4", "4"), (MUTED, INK, INK, INK))
        self.reveal(*start)
        marks = {}

        def mark(i):
            if "line" in marks:
                self.clear(marks["line"])
            line = revise[i]
            marks["line"] = outline(line.get_width() + 0.3, 0.42, line.get_center()[0], line.get_center()[1])
            self.reveal(marks["line"])

        self.cue("ref1", self.steps((0.0, lambda: mark(1)), (0.9, lambda: self.reveal(
            *trow(1, ("line 1", "13", "4", "4"), (MUTED, GOLD, INK, INK))))), at_fraction=0.15)
        self.cue("ref2", self.steps((0.0, lambda: mark(2)), (0.9, lambda: self.reveal(
            *trow(2, ("line 2", "13", "8", "4"), (MUTED, INK, GOLD, TEAL))))), at_fraction=0.15)
        self.cue("ref_predict", lambda: mark(3), hold=3.4)
        self.cue("ref3", lambda: self.reveal(*trow(3, ("line 3", "5", "8", "4"), (MUTED, GOLD, INK, TEAL)),
                                             chip("n = 5,  m = 4", 3.3, -1.25, 3.4, TEAL, size=24)), at_fraction=0.10)

        def copy_restore():
            self.clear_board()
            self.reveal(code(["procedure unsafe(var x: integer);", "begin x := 2; a := 0 end;",
                              "a := 1; unsafe(a); writeln(a)"], -6.0, 1.95, 21, gap=0.45),
                        left("LECTURE 22 p. 19  ·  COPY-RESTORE", -6.0, 0.55, 18, MUTED, bold=True))
            for i, (t, c) in enumerate((("copy in: x = 1", INK), ("x := 2", INK), ("a := 0", INK),
                                        ("restore: a ← x = 2", GOLD))):
                self.push(chip(t, -4.5 + i * 2.95, -0.35, 2.75, c, size=20), UP)
                self.wait(0.6)
            self.reveal(left("prints 2", 3.4, -1.25, 28, GOLD, bold=True))

        self.cue("copyrestore", copy_restore, at_fraction=0.18)

        def by_name():
            self.clear_board()
            self.reveal(code(["void Init(int x, int y) {", "  for (k = 0; k < 10; k++) { y = 0; x++; }", "}",
                              "j = 0;  Init(j, A[j]);"], -6.0, 1.95, 21, gap=0.45),
                        left("LECTURE 22 p. 20  ·  CALL-BY-NAME", -6.0, 0.1, 18, MUTED, bold=True),
                        left("y = 0  is read as  A[j] = 0  with the current j  →  A[0], A[1], … A[9]", -6.0,
                             -0.65, 23, GOLD, width=12.0))

        self.cue("byname", by_name, at_fraction=0.12)

    # ---- 7 · dangling ------------------------------------------------------------------
    def dangling(self):
        prog = code(["main() {", "  int *p;", "  p = dangle();", "}", "int *dangle() {", "  int i = 2;",
                     "  return &i;", "}"], -6.0, 1.95, 22, gap=0.43)
        main_f = frame_box("main", "p = ?", 2.9, 1.5, INK, w=4.2)
        dangle_f = frame_box("dangle", "i = 2", 2.9, 0.78, TEAL, w=4.2)
        self.chapter(6, prog, left("LECTURE 22 p. 13", -6.0, -1.65, 18, MUTED, bold=True))
        self.cue("dangle", self.steps((0.0, lambda: self.push(main_f)), (0.7, lambda: self.push(dangle_f)),
                                      (1.6, lambda: self.reveal(outline(prog[6].get_width() + 0.3, 0.42, *prog[6].get_center()[:2])))),
                 at_fraction=0.10)

        def pop():
            gone = VGroup(box(4.2, 0.60, 2.9, 0.78, fill_color=RED_BOX, border=RED),
                          centered("popped  ·  storage freed", 2.9, 0.78, 22, RED))
            self.swap(dangle_f, gone)
            self.swap(main_f, frame_box("main", "p = &i", 2.9, 1.5, GOLD, w=4.2))
            self.reveal(Arrow(at(5.15, 1.5), at(5.15, 0.78), path_arc=2.2, buff=0.05, fill_color=RED, thickness=3),
                        left("dangling reference", 1.0, -0.15, 27, RED, bold=True))

        self.cue("dangle_pop", pop, at_fraction=0.18)
        self.cue("fix", lambda: self.reveal(
            chip("return the value", -0.2, -1.05, 2.6, TEAL, size=20, mono=False),
            chip("static storage", 2.45, -1.05, 2.4, TEAL, size=20, mono=False),
            chip("heap (malloc)", 4.95, -1.05, 2.4, TEAL, size=20, mono=False),
        ), at_fraction=0.35)

    # ---- 8 · instruction format ------------------------------------------------------------
    def instructions(self):
        fields = [chip("opcode", -3.6, 1.6, 2.4, GOLD, size=24), chip("operand 1", -1.15, 1.6, 2.4, TEAL, size=24),
                  chip("operand 2", 1.3, 1.6, 2.4, TEAL, size=24), chip("operand 3", 3.75, 1.6, 2.4, TEAL, size=24)]
        self.chapter(7)
        self.cue("format", self.steps((0.0, lambda: self.reveal(*fields)),
                                      (2.0, lambda: self.reveal(centered("what to do", -3.6, 0.98, 21, GOLD),
                                                                centered("what to do it to", 1.3, 0.98, 21, TEAL)))),
                 at_fraction=0.30)
        formats = [row("R  ·  opcode 6 | reg 5 | reg 5 | reg 5 | shift 5 | funct 6", "ADD R1, R2, R3", -2.95, 0.02, w=6.4),
                   row("I  ·  opcode 6 | reg 5 | reg 5 | immediate 16", "ADDI R1, R1, 5", -2.95, -1.0, w=6.4),
                   row("J  ·  opcode 6 | jump address 26", "J L", 3.45, 0.02, w=5.3)]
        self.cue("rij", self.steps((0.0, lambda: self.reveal(formats[0])), (1.6, lambda: self.reveal(formats[1])),
                                   (3.2, lambda: self.reveal(formats[2]))), at_fraction=0.12)
        self.cue("limit", lambda: self.reveal(chip("5-bit register field → 2⁵ = 32 registers", 3.45, -1.0, 5.3, GOLD,
                                                   size=20)), at_fraction=0.25)

        def modes_board():
            self.clear_board()
            parts = (("ADDI R1, R1, ", "5", -4.1), ("ADD R1, ", "R2", -0.05), ("LD R1, ", "-4(fp)", 3.75))
            for head, operand, x in parts:
                full = label(head + operand, 28, INK, mono=True)
                start = x - full.get_width() / 2
                body = left(head, start, 1.4, 28, INK, mono=True)
                tail = left(operand, start + body.get_width() + char_width(28), 1.4, 28, GOLD, mono=True, bold=True)
                self.reveal(body, tail)

        modes_board()
        self.cue("modes_predict", hold=3.4)
        self.cue("modes", lambda: self.reveal(
            row("Immediate", "inside the instruction", -4.1, 0.3, w=3.85, color=TEAL, size=21),
            row("Register", "in a register", -0.05, 0.3, w=3.85, color=TEAL, size=21),
            row("Memory  ·  base + offset", "a local in the frame", 3.95, 0.3, w=3.95, color=GOLD, size=21),
            left("fast", -4.1, -0.5, 22, TEAL), left("fast", -0.05, -0.5, 22, TEAL),
            left("slow: a memory trip", 3.95 - 1.9, -0.5, 22, GOLD),
        ), at_fraction=0.10)
        self.cue("risc", lambda: self.reveal(
            left("RISC: only LD and ST touch memory  ·  x86 can do  add eax, [z]", -5.9, -1.4, 24, INK),
        ), at_fraction=0.20)

    # ---- 9 · TAC to assembly ---------------------------------------------------------------
    def assembly(self):
        self.chapter(8, left("LECTURE 26 p. 3  ·  NAIVE MAPPING, EVERY VALUE IN MEMORY", -6.0, 2.05, 19, MUTED, bold=True))
        maps = [("x = y + z", "LD R1, y; LD R2, z; ADD R1, R1, R2; ST x, R1"),
                ("x = y + 5", "LD R1, y; ADDI R1, R1, 5; ST x, R1"),
                ("x = 10", "LI R1, 10; ST x, R1"),
                ("x = y * 8", "LD R1, y; SLL R1, R1, 3; ST x, R1")]
        rows = [VGroup(left(t, -6.0, 1.45 - i * 0.62, 24, TEAL, mono=True),
                       left(m, -2.6, 1.45 - i * 0.62, 24, INK, mono=True, width=8.7)) for i, (t, m) in enumerate(maps)]
        self.cue("arith", lambda: self.reveal(rows[0]), at_fraction=0.25)
        self.cue("consts", self.steps((0.0, lambda: self.reveal(rows[1])), (1.4, lambda: self.reveal(rows[2])),
                                      (2.6, lambda: self.reveal(rows[3]))), at_fraction=0.10)

        def naive():
            self.clear_board()
            lines = ["LI R1, 10 ; ST x, R1", "LI R1, 1 ; ST a, R1", "LI R1, 2 ; ST b, R1", "LI R1, 3 ; ST c, R1",
                     "LD R1, a ; LD R2, b ; ADD R1, R1, R2 ; ST s, R1",
                     "LD R1, s ; LD R2, c ; MUL R1, R1, R2 ; ST t, R1",
                     "LD R1, t ; LD R2, x ; ADD R1, R1, R2 ; ST r, R1", "LD R1, r"]
            self.reveal(code([f"{i + 1}: " + text for i, text in enumerate(lines)], -6.0, 1.95, 21, gap=0.44))
            self.reveal(chip("21 instructions  ·  14 touch memory", 3.3, -1.75, 5.6, RED, size=23))

        self.cue("naive", naive, at_fraction=0.20)

        def branches():
            self.clear_board()
            rel = [("<", "BLT"), ("<=", "BLE"), (">", "BGT"), (">=", "BGE"), ("==", "BEQ"), ("!=", "BNE")]
            self.reveal(left("goto L  →  J L", -6.0, 1.9, 26, TEAL, mono=True),
                        left("if x relop y goto L  →  B<relop> R1, R2, L", -6.0, 1.3, 26, TEAL, mono=True),
                        *(chip(f"{r}  {b}", -5.0 + (i % 3) * 2.2, 0.45 - (i // 3) * 0.7, 2.0, INK, h=0.56, size=22)
                          for i, (r, b) in enumerate(rel)))

        self.cue("branch", branches, at_fraction=0.10)
        def loop_board():
            self.clear_board()
            self.reveal(left("while (i < n) { s = s + i; i = i + 1; }", -6.0, 1.95, 24, MUTED, mono=True),
                        left("i in R1  ·  n in R2  ·  s in R3", -6.0, 1.4, 22, MUTED),
                        left("TAC", -6.0, 0.85, 19, TEAL, bold=True), left("MIPS-LIKE", 0.6, 0.85, 19, GOLD, bold=True))
            hidden["chip"] = chip("L1:  ???  R1, R2, L2", 2.55, 0.3, 3.9, GOLD, h=0.5, size=21)
            self.reveal(hidden["chip"])

        hidden = {}
        self.cue("loop_predict", loop_board, at_fraction=0.02, hold=3.2)
        tac = code(["L1: if i >= n goto L2", "    s = s + i", "    i = i + 1", "    goto L1", "L2:"], -6.0, 0.3, 22,
                   gap=0.44, color=TEAL)
        asm = code(["L1: BGE  R1, R2, L2", "    ADD  R3, R3, R1", "    ADDI R1, R1, 1", "    J    L1", "L2:"], 0.6, 0.3,
                   22, gap=0.44, color=GOLD)

        def loop():
            self.clear(hidden["chip"])
            self.reveal(tac[0], asm[0], left("inverted: i < n  →  exit when i >= n", 0.6, -1.95, 22, TEAL))
            self.wait(2.2)
            self.reveal(*tac[1:], *asm[1:])

        self.cue("loop", loop, at_fraction=0.05)

    # ---- 10 · liveness ---------------------------------------------------------------------
    def liveness(self):
        self.chapter(9)
        self.cue("live", lambda: self.reveal(
            left("live at a point  =  its value may still be read later", -5.9, 1.3, 29, TEAL),
            left("live range  =  from its definition to its last use", -5.9, 0.55, 27, INK),
            left("two values that are never live together can share a register", -5.9, -0.2, 25, MUTED),
        ), at_fraction=0.20)
        self.clear_board()
        xs = {"#": (-5.8, 0.55), "stmt": (-4.2, 2.45), "out": (-1.55, 2.75), "in": (1.3, 2.75)}
        head = [chip(name, xs[key][0], 2.03, xs[key][1], MUTED, h=0.44, size=19, mono=False)
                for key, name in (("#", "#"), ("stmt", "statement"), ("out", "live-out"), ("in", "live-in"))]
        stmts = ["x = 10", "a = 1", "b = 2", "c = 3", "s = a + b", "t = s * c", "r = t + x", "return r"]
        outs = ["{x}", "{a, x}", "{a, b, x}", "{a, b, c, x}", "{s, c, x}", "{t, x}", "{r}", "{ }"]
        ins = ["{ }", "{x}", "{a, x}", "{a, b, x}", "{a, b, c, x}", "{s, c, x}", "{t, x}", "{r}"]
        ys = [1.53 - i * 0.5 for i in range(8)]
        base = [VGroup(chip(str(i + 1), xs["#"][0], ys[i], xs["#"][1], INK, h=0.44, size=20),
                       chip(stmts[i], xs["stmt"][0], ys[i], xs["stmt"][1], INK, h=0.44, size=20)) for i in range(8)]
        rule = VGroup(box(2.8, 1.6, 4.65, 1.35, fill_color=PANEL, border=GOLD),
                      centered("live-in =", 4.65, 1.8, 22, GOLD, mono=True),
                      centered("(live-out − def)", 4.65, 1.35, 22, GOLD, mono=True),
                      centered("∪ uses", 4.65, 0.9, 22, GOLD, mono=True))
        self.cue("rule", lambda: self.reveal(*head, *base, rule, left("work ↑ bottom to top", 3.35, 0.15, 22, MUTED)),
                 at_fraction=0.20)

        def fill(i):
            def go():
                self.reveal(chip(outs[i], xs["out"][0], ys[i], xs["out"][1], TEAL, h=0.44, size=20),
                            chip(ins[i], xs["in"][0], ys[i], xs["in"][1], GOLD, h=0.44, size=20))
            return go

        self.cue("table1", self.steps((0.0, fill(7)), (2.2, fill(6))), at_fraction=0.10)
        self.cue("table2", self.steps((0.0, fill(5)), (1.8, fill(4))), at_fraction=0.10)
        self.cue("table3", self.steps(*((i * 0.6, fill(3 - i)) for i in range(4))), at_fraction=0.15)

        # Edges board: def / live-out / new edges on the left, graph on the right.
        defs = [("1 x", "{x}", "—"), ("2 a", "{a, x}", "a–x"), ("3 b", "{a, b, x}", "b–a b–x"),
                ("4 c", "{a, b, c, x}", "c–a c–b c–x"), ("5 s", "{s, c, x}", "s–c s–x"), ("6 t", "{t, x}", "t–x"),
                ("7 r", "{r}", "—")]
        pos = {"x": (2.05, 1.45), "a": (4.75, 1.45), "b": (4.75, -0.95), "c": (2.05, -0.95), "s": (0.75, 0.25),
               "t": (3.4, 1.95), "r": (5.7, 0.25)}
        self.graph_pos = pos

        def edges_board():
            self.clear_board()
            self.reveal(*(chip(t, x, 2.03, w, MUTED, h=0.44, size=19, mono=False)
                          for t, x, w in (("def", -5.55, 1.05), ("live-out", -3.75, 2.4), ("new edges", -1.45, 2.05))))
            self.edge_rows = []
            for i, (d, o, e) in enumerate(defs):
                y = 1.53 - i * 0.52
                self.edge_rows.append(VGroup(chip(d, -5.55, y, 1.05, INK, h=0.46, size=20),
                                             chip(o, -3.75, y, 2.4, TEAL, h=0.46, size=20)))
                self.edge_rows[-1].add(chip(e, -1.45, y, 2.05, GOLD if e != "—" else MUTED, h=0.46, size=20))
            self.nodes = {name: node(name, *xy) for name, xy in pos.items()}
            self.reveal(*(row[:2] for row in self.edge_rows), *self.nodes.values())

        self.edge_lines = {}

        def join(pairs):
            lines = []
            for p in pairs:
                a, b = p
                self.edge_lines[p] = edge(pos[a], pos[b])
                lines.append(self.edge_lines[p])
            return lines

        first = join([("a", "x"), ("b", "a"), ("b", "x"), ("c", "a"), ("c", "b"), ("c", "x")])
        groups = ((0, []), (1, first[:1]), (2, first[1:3]), (3, first[3:]))

        def add_rows():
            for i, lines in groups:
                self.reveal(self.edge_rows[i][2], *lines)
                self.wait(0.5)

        self.cue("edges", self.steps((0.0, edges_board), (2.4, add_rows)), at_fraction=0.02, hold=0.8)
        self.cue("edges_predict", lambda: self.reveal(outline(5.8, 0.54, -3.25, 1.53 - 4 * 0.52)), hold=3.2)
        second = join([("s", "c"), ("s", "x"), ("t", "x")])
        self.cue("edges2", self.steps((0.0, lambda: self.reveal(self.edge_rows[4][2], *second[:2])),
                                      (3.2, lambda: self.reveal(self.edge_rows[5][2], self.edge_rows[6][2], second[2]))),
                 at_fraction=0.30)
        clique = [edge(pos[a], pos[b], GOLD) for a, b in (("a", "x"), ("b", "a"), ("b", "x"), ("c", "a"), ("c", "b"),
                                                         ("c", "x"))]
        self.cue("graph", self.steps((0.0, lambda: self.reveal(chip("9 edges", -3.3, -2.1, 2.2, TEAL, h=0.40, size=20))),
                                     (2.4, lambda: self.reveal(*clique, chip("x a b c: 4-clique → 4 registers", 3.3, -2.1,
                                                                             5.6, GOLD, h=0.40, size=20)))),
                 at_fraction=0.10)

    # ---- 11 · colouring ------------------------------------------------------------------------
    def colouring(self):
        pos = self.graph_pos
        nodes = {name: node(name, *xy) for name, xy in pos.items()}
        pairs = [("a", "x"), ("b", "a"), ("b", "x"), ("c", "a"), ("c", "b"), ("c", "x"), ("s", "c"), ("s", "x"), ("t", "x")]
        lines = {p: edge(pos[p[0]], pos[p[1]]) for p in pairs}
        self.chapter(10, *lines.values(), *nodes.values())
        self.cue("colour", lambda: self.reveal(
            left("colour = register", -6.0, 1.6, 28, TEAL, bold=True),
            left("joined nodes → different colours", -6.0, 1.0, 24, INK),
            left("k-colourable? NP-complete for k ≥ 3", -6.0, 0.4, 24, GOLD),
            left("→ heuristic (Chaitin)", -6.0, -0.15, 24, MUTED),
        ), at_fraction=0.10)
        self.clear(*self.scene_items[-4:])
        notes = []

        def remove(name, text, y):
            def go():
                gone = [lines[p] for p in pairs if name in p]
                self.play(*(FadeOut(m) for m in gone), nodes[name].animate.set_opacity(0.25), run_time=0.4)
                for m in gone:
                    self.scene_items.remove(m)
                note = left(text, -6.0, y, 23, MUTED)
                notes.append(note)
                self.reveal(note)
            return go

        self.reveal(left("SIMPLIFY WITH k = 3", -6.0, 1.95, 19, GOLD, bold=True))
        self.cue("simplify", self.steps((0.0, remove("r", "remove r   (0 neighbours)", 1.4)),
                                        (1.0, remove("t", "remove t   (1)  → x has 4", 0.9)),
                                        (2.0, remove("s", "remove s   (2)  → x 3, c 3", 0.4))), at_fraction=0.55)
        self.cue("stuck_predict", hold=3.4)
        self.cue("stuck", lambda: self.reveal(left("stuck: x, a, b, c all have 3 ≥ k", -6.0, -0.15, 23, RED),
                                              left("→ spill one value to memory", -6.0, -0.65, 23, RED)), at_fraction=0.12)
        spill_x = node("x", *pos["x"], GOLD)
        self.cue("choose", self.steps(
            (0.0, lambda: self.reveal(left("each: 1 def + 1 use", -6.0, -1.25, 22, MUTED))),
            (2.6, lambda: self.swap(nodes["x"], spill_x)),
            (3.0, lambda: self.reveal(left("x: range 1–7, degree 5 → spill x", -6.0, -1.75, 23, GOLD, bold=True))),
        ), at_fraction=0.20)

        def rewrite():
            self.clear_board()
            lines_new = ["1:  x1 = 10", "    ST -4(fp), x1", "2:  a = 1", "3:  b = 2", "4:  c = 3", "5:  s = a + b",
                         "6:  t = s * c", "    x2 = LD -4(fp)", "7:  r = t + x2", "8:  return r"]
            listing = code(lines_new, -6.0, 1.95, 21, gap=0.43)
            for i in (1, 7):
                listing[i].set_color(GOLD)
            self.reveal(listing)
            new_pos = {"x1": (0.9, 1.6), "a": (2.5, 0.9), "b": (4.6, 0.9), "c": (3.55, -0.45), "s": (1.6, -1.0),
                       "t": (4.25, 1.95), "x2": (5.7, 1.95), "r": (5.7, -1.0)}
            self.new_pos = new_pos
            self.new_nodes = {name: node(name, *xy, radius=0.36) for name, xy in new_pos.items()}
            pairs_new = [("a", "b"), ("a", "c"), ("b", "c"), ("c", "s"), ("t", "x2")]
            self.reveal(*(edge(new_pos[a], new_pos[b], radius=0.36) for a, b in pairs_new), *self.new_nodes.values())
            self.reveal(chip("at most 3 live at once", 3.3, -2.05, 4.6, TEAL, h=0.46, size=21))

        self.cue("rewrite", rewrite, at_fraction=0.10)
        colours = {"a": TEAL, "b": GOLD, "c": BLUE, "s": TEAL, "t": TEAL, "x2": GOLD, "x1": TEAL, "r": TEAL}
        regs = {TEAL: "R1", GOLD: "R2", BLUE: "R3"}

        def paint(names):
            def go():
                for name in names:
                    painted = node(name, *self.new_pos[name], colours[name], radius=0.36)
                    tag = centered(regs[colours[name]], self.new_pos[name][0], self.new_pos[name][1] - 0.58, 18,
                                   colours[name], bold=True)
                    self.swap(self.new_nodes[name], painted)
                    self.new_nodes[name] = painted
                    self.reveal(tag)
            return go

        self.cue("assign", self.steps((0.0, paint(["a"])), (1.1, paint(["b"])), (2.1, paint(["c"])),
                                      (3.4, paint(["s", "t"])), (5.4, paint(["x2", "x1", "r"]))), at_fraction=0.20)

        def final():
            self.clear_board()
            listing = code(["LI   R1, 10", "ST   -4(fp), R1     ; spill x", "LI   R1, 1          ; a",
                            "LI   R2, 2          ; b", "LI   R3, 3          ; c", "ADD  R1, R1, R2     ; s = a + b",
                            "MUL  R1, R1, R3     ; t = s * c", "LD   R2, -4(fp)     ; reload x",
                            "ADD  R1, R1, R2     ; r = t + x = 19"], -6.0, 1.95, 22, gap=0.45)
            listing[1].set_color(GOLD)
            listing[7].set_color(GOLD)
            self.reveal(listing, chip("9 instructions, was 21", 3.6, 0.6, 4.2, TEAL, size=23),
                        chip("2 memory accesses, was 14", 3.6, -0.2, 4.2, GOLD, size=23))

        self.cue("final", final, at_fraction=0.08)

    # ---- 12 · bytecode -------------------------------------------------------------------------
    def bytecode(self):
        self.chapter(11)
        self.cue("vm", lambda: self.reveal(
            row("Stack VM  ·  used in the course", "PUSH 3; PUSH 4; ADD  → 7", -3.05, 1.4, w=5.9, color=TEAL, size=24),
            row("Trade-off", "portable, no allocation, slower", 3.15, 1.4, w=5.9, color=GOLD, size=24),
        ), at_fraction=0.25)
        parts = ["code array", "PC", "operand stack", "locals / frames", "constant pool"]
        self.cue("parts", self.steps(*((i * 1.0, (lambda i=i, t=t: self.reveal(
            chip(t, -4.95 + i * 2.48, 0.05, 2.3, INK if i != 2 else TEAL, size=21, mono=False))))
            for i, t in enumerate(parts))), at_fraction=0.18)
        self.cue("set", lambda: self.reveal(
            left("PUSH n   LOAD i   STORE i   ADD SUB MUL DIV NEG", -6.0, -0.9, 22, INK, mono=True),
            left("LT LE EQ NE (push 1 or 0)   JMP   JZ (jump if top = 0)   JNZ   CALL RET", -6.0, -1.45, 22, GOLD,
                 mono=True, width=12.0),
        ), at_fraction=0.20)
        self.clear_board()
        self.cue("map", lambda: self.reveal(
            left("x = y + z   →   LOAD y; LOAD z; ADD; STORE x", -6.0, 1.8, 26, TEAL, mono=True),
            left("slots:  x 0   a 1   b 2   c 3   s 4   t 5   r 6", -6.0, 1.15, 23, MUTED, mono=True),
        ), at_fraction=0.20)
        self.reveal(left("OPERAND STACK  ·  TOP ON THE RIGHT", -6.0, 0.4, 19, GOLD, bold=True),
                    box(7.2, 0.9, -2.3, -0.4, fill_color=PANEL),
                    left("LOCALS", 1.95 + 0.0, 0.4, 19, TEAL, bold=True))
        slots = {"a": "1", "b": "2", "c": "3", "x": "10"}
        self.reveal(*(chip(f"{k}={v}", 2.55 + i * 1.0, -0.4, 0.92, INK, h=0.56, size=19) for i, (k, v) in enumerate(slots.items())))
        state = {"tiles": [], "op": None}

        def show(stack, op):
            def go():
                if state["tiles"]:
                    self.clear(*state["tiles"])
                state["tiles"] = [chip(v, -5.3 + i * 1.15, -0.4, 1.0, GOLD if i == len(stack) - 1 else INK, h=0.66, size=26)
                                  for i, v in enumerate(stack)]
                note = left(op, -6.0, -1.5, 26, TEAL, mono=True)
                if state["op"]:
                    self.swap(state["op"], note)
                else:
                    self.reveal(note)
                state["op"] = note
                if state["tiles"]:
                    self.reveal(*state["tiles"])
            return go

        self.cue("run1", self.steps((0.0, show(["1"], "LOAD 1")), (1.3, show(["1", "2"], "LOAD 2")),
                                    (2.6, show(["3"], "ADD")), (4.2, show([], "STORE 4   → s = 3"))), at_fraction=0.10)
        self.cue("run_predict", self.steps((0.0, show(["3"], "LOAD 4")), (1.0, show(["3", "3"], "LOAD 3   then MUL ?"))),
                 at_fraction=0.30, hold=3.2)
        self.cue("run2", self.steps((0.0, show(["9"], "MUL")), (1.8, show(["9", "10"], "LOAD 5; LOAD 0")),
                                    (3.0, show(["19"], "ADD → STORE 6 → LOAD 6; RET  returns 19"))), at_fraction=0.10)

        def loop():
            self.clear_board()
            listing = code([" 0  LOAD i", " 1  LOAD n", " 2  LT", " 3  JZ   __", " 4  LOAD s", " 5  LOAD i", " 6  ADD",
                            " 7  STORE s", " 8  LOAD i", " 9  PUSH 1", "10  ADD", "11  STORE i", "12  JMP  0", "13  …"],
                           -6.0, 2.05, 21, gap=0.305)
            self.reveal(listing, left("while (i < n) { s = s + i; i = i + 1; }", -0.6, 1.9, 21, MUTED, mono=True))
            self.wait(2.2)
            hole = outline(listing[3].get_width() + 0.3, 0.32, *listing[3].get_center()[:2])
            self.reveal(hole, left("hole: L2's address unknown yet", -0.6, 1.0, 24, GOLD))
            self.wait(2.0)
            patched = left("3  JZ   13", -6.0 + char_width(21), 2.05 - 3 * 0.305, 21, TEAL, mono=True)
            self.play(FadeOut(listing[3]), FadeIn(patched), run_time=0.35)
            self.scene_items.append(patched)
            self.reveal(left("backpatch: fill in 13 when L2 is reached", -0.6, 0.35, 24, TEAL))

        self.cue("jz", loop, at_fraction=0.05)

    # ---- 13 · checklist ----------------------------------------------------------------------
    def checklist(self):
        self.chapter(12)
        items = [("Frames", "count calls not yet returned, including main"),
                 ("Parameters", "reference writes change the real variable at once"),
                 ("Assembly", "LD, LD, op, ST  ·  loop test inverted, J back"),
                 ("Registers", "liveness ↑, edges at each def, colour with k, spill"),
                 ("Bytecode", "operands, operation, STORE  ·  JZ + backpatch")]
        rows = [VGroup(left(a, -5.9, 1.75 - i * 0.78, 26, TEAL if i < 2 else GOLD, bold=True),
                       left(b, -3.5, 1.75 - i * 0.78, 26, INK)) for i, (a, b) in enumerate(items)]
        self.cue("recap1", self.steps((0.0, lambda: self.reveal(rows[0])), (2.8, lambda: self.reveal(rows[1]))),
                 at_fraction=0.10)
        self.cue("recap2", self.steps((0.0, lambda: self.reveal(rows[2])), (2.6, lambda: self.reveal(rows[3])),
                                      (6.5, lambda: self.reveal(rows[4]))), at_fraction=0.05)
        self.cue("finish", hold=2.0)
