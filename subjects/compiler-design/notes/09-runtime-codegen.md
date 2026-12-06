# 09 · Runtime and code generation

> Sources: Lecture 22 (Run-Time Environments Part 2: activation records, storage allocation, parameter passing), Lecture 26 (Code Generation Back End: instruction format, addressing modes, IR→assembly, live ranges, interference graph, colouring, spilling, bytecode), The Compiler Notebook §5.9 (memory, stack, calling convention) and §5.10 (code generation, graph colouring). Lectures 27–28 (target code generation, register allocation, spilling) had no uploaded notes, so those parts follow Lecture 26 and the Notebook and are marked "(new example)" where invented.
> Exam weight evidence: Contest 2 Set A Q10 (dangling reference, 1 mark) and Section B Q3 (call-by-reference trace, 2.5 marks); Contest 2 Set B Q3 (environment maps names to locations, 1 mark), Q8 (what is in a stack frame, 1 mark), Q9 (what lets beta return to alpha, 1 mark), Section B Q1 (count active stack frames, 2.5 marks), Section B Q3 (call-by-reference trace, 2.5 marks), Section C row B (dangling pointer fix, 1 mark). Register allocation and bytecode were taught after Contest 2 (Lecture 26, 30 Nov), so no past question exists yet. End-semester weights are unknown.

## Big picture

The front end turned the program into three-address code (TAC). This block answers two questions. First, **where does every value live while the program runs?** (code area, global area, heap, and a stack of function "frames"). Second, **how does TAC become instructions a machine can run?** Either real assembly (few registers, so we must decide which value goes in which register) or bytecode for a virtual machine (a stack, no register limit). Lecture 26's overview gives the order: instruction format → addressing modes → map TAC to assembly → live ranges → interference graph → colouring → spilling → bytecode [Lecture 26 p. 1].

> **Analogy:** A restaurant kitchen. The recipe book is the code (text) segment. The pantry shelves that never move are the static/global data. Each order gets a tray (stack frame) put on top of a pile and removed when the dish leaves. The big storeroom where you grab containers of any size whenever you like is the heap. The chef's two hands are the registers: very fast but very few, so the chef must decide what to hold and what to put down (spill).

## Concepts

### Memory layout — text, data, heap, stack segments

**Plain meaning.** When a program runs, the operating system gives it one block of memory split into four areas, each for a different kind of thing.

| Segment | What lives there | Size known when? |
|---|---|---|
| Text (code) | the machine instructions | compile time, fixed, usually read-only |
| Data (static / global) | global and `static` variables | compile time, fixed |
| Heap | memory asked for at run time (`malloc`, `new`) | run time; grows **up** |
| Stack | one frame per active function call: locals, parameters, return address | run time; grows **down** |

```text
 high address
 +------------------------+
 |  Stack  (grows down ↓) |  locals, calls
 |           ↓            |
 |      free space        |
 |           ↑            |
 |  Heap   (grows up ↑)   |  malloc / new
 +------------------------+
 |  Static / global data  |
 +------------------------+
 |  Code (text)           |
 +------------------------+
 low address
```
[Notebook §5.9, "Typical memory layout"]

Heap and stack grow toward each other so the free space between them can be used by whichever needs it.

> **Yaad rakho:** Code neeche, globals uske upar, heap upar badhta hai, stack neeche aata hai.

**Exam tip:** Contest 2 Set B Q8 offered "heap allocator metadata", "global data section", "entire executable code" as wrong answers for "what is stored in a stack frame". Know which segment owns what.

### Stack frame structure — return address, saved registers, locals

**Plain meaning.** Every time a function is called, a fresh block of storage is pushed on the stack for that one call. It holds everything that call needs. When the call returns, the block is popped.

**Exam name.** This block is the **activation record** (also called **stack frame**). "Information needed by a single execution of a procedure is managed using a contiguous block of storage called activation record. It is allocated when a procedure is entered and de-allocated when that procedure exits" [Lecture 22 p. 2].

The instructor's field list, top to bottom [Lecture 22 p. 3]:

| Field | Purpose |
|---|---|
| return value | the called procedure puts its result here for the caller |
| actual parameters | the caller puts the arguments here |
| optional control link | points to the activation record of the **caller** |
| optional access link | used to reach non-local data held in other activation records |
| saved machine status | state of the machine before the call: **return address**, saved registers |
| local data | the procedure's local variables |
| temporaries | temporary values (e.g. `t1`, `t2`) |

The size of each field is known at compile time, except a local array whose size depends on a parameter; that variable-length data is placed after the temporaries, with a pointer from the local data area [Lecture 22 pp. 2, 12].

> **Analogy:** A hotel check-in card for one stay: who sent you (control link), where to go back to (return address), what you brought (parameters), your room items (locals), and scratch notes (temporaries). Check out → card thrown away.

**Why recursion works:** each call gets its own frame, so `q(3)`, `q(2)` and `q(1)` each have their own copy of `a` [Lecture 22 p. 5; Notebook §5.9].

**Exam tip:** "Active stack frames" = calls that have started and not yet returned. Count `main` too (Contest 2 Set B Section B Q1).

### Heap organization and dynamic allocation

**Plain meaning.** The heap is a big pool of memory from which the program asks for blocks of any size, at any time, and gives them back in any order.

**Instructor's points** [Lecture 22 p. 14]: heap allocation "allocates and de-allocates storage as needed at runtime from a data area known as heap". It is the **most flexible** strategy (activations no longer need to be LIFO, a value can outlive the function that made it) and the **most inefficient** (needs true dynamic memory management).

How a heap is organised (standard explanation, new to these notes):
- The allocator keeps a **free list**: a list of unused blocks. `malloc(n)` finds a free block that is big enough (first fit = first one that fits; best fit = the smallest one that fits), splits it, and returns its address. `free(p)` puts the block back and joins it with free neighbours.
- **Fragmentation**: after many allocations and frees, free memory is broken into small scattered holes, so a big request may fail even though enough total memory is free.
- Freeing is done by the programmer (C: `free`) or automatically by a **garbage collector** (Java, Python), which reclaims blocks nothing points to any more.
- Each heap block has a small header (its size, used/free bit): this is the "heap allocator metadata". It lives in the heap, not in a stack frame.

> **Analogy:** A parking lot without marked bays. Cars of any size come and go in any order; after a while there are gaps too small for a bus even though the total empty space is large (fragmentation).

### Static memory and global variable placement

**Plain meaning.** A global variable (or a `static` local) exists for the whole run of the program, so the compiler gives it one fixed address in the data segment.

**Static allocation** [Lecture 22 p. 7]: names are bound to storage at **compile time**; a name always refers to the same location. Limitations: (1) size must be known at compile time; (2) **recursive procedures cannot be implemented** (there is only one copy of each local); (3) no data structure can be created dynamically.

Three storage allocation strategies: **static, stack, heap** [Lecture 22 p. 6].

Placement detail (standard, new to these notes): initialised globals go in `.data`, zero/uninitialised globals in `.bss`, constants and string literals in a read-only data area. The code reaches a global by **direct (absolute) addressing**, e.g. `LD R1, y` [Lecture 26 p. 3]; it reaches a local by **base + offset** from the frame pointer, e.g. `LD R1, -4(fp)`.

> **Yaad rakho:** Global = ek hi pakka address, poore program ke liye. Local = har call ka naya address, frame ke andar.

### Instruction format — opcode and operand fields

**Plain meaning.** A machine instruction is just a row of bits cut into boxes. The first box says **what to do**, the other boxes say **what to do it to**.

**Exam definition** [Lecture 26 p. 1–2]:
- **Opcode**: which operation (ADD, LD, BEQ, …).
- **Operand fields**: registers, an immediate value, a memory address, or a jump target.
- Picture: `[ opcode | operand 1 | operand 2 | operand 3 ]`. The opcode decides how many operand fields follow and what they mean.

MIPS-style 32-bit formats:

| Format | Fields (bits) | Used for | Example |
|---|---|---|---|
| R | opcode 6, src reg 5, src reg 5, dest reg 5, shift 5, function 6 | arithmetic on registers | `ADD R1, R2, R3` |
| I | opcode 6, reg 5, reg 5, immediate 16 | immediate arithmetic, load/store, conditional branch | `ADDI R1, R1, 5` |
| J | opcode 6, jump address 26 | unconditional jump | `J L` |

Number of operands: **3-operand** (RISC: `ADD R1, R2, R3`), **2-operand** (x86: `add eax, ebx` means eax = eax + ebx), **0-operand** (stack machine: `ADD` pops two, pushes sum). Length: **fixed** (RISC, 4 bytes, easy to decode) or **variable** (x86, 1–15 bytes, compact, harder to decode).

**Why the compiler cares:** a 5-bit register field ⇒ at most 2⁵ = 32 registers ⇒ caps k for register allocation. A 16-bit immediate holds only about −32768 to 32767; bigger constants need extra instructions.

### Addressing modes — immediate, register, memory

**Plain meaning.** An addressing mode tells the CPU **where to find an operand**: inside the instruction itself, in a register, or out in memory.

| Mode | Operand is | MIPS-like | x86 | Speed |
|---|---|---|---|---|
| Immediate | a constant inside the instruction | `ADDI R1, R1, 5` | `add eax, 5` | fast, no memory access |
| Register | in a register | `ADD R1, R2, R3` | `add eax, ebx` | fast, no memory access |
| Memory | at an address in memory | `LD R1, y` or `LD R1, -4(fp)` | `mov eax, [y]` / `mov eax, [ebp-4]` | slower, needs memory access |

[Lecture 26 pp. 2–3]

Memory sub-modes: **direct/absolute** (`LD R1, y` for a global), **base + offset** (`-4(fp)` for a local in the frame, or a struct field), **indexed** for arrays: address of `a[i]` = base of a + i × element size (x86: `[base + index*4]`).

RISC rule: arithmetic uses only register and immediate modes; **only LD and ST touch memory**. x86 can do `add eax, [z]` directly.

> **Analogy:** Immediate = the money is in your hand. Register = it's in your pocket. Memory = it's in the bank; you must go and fetch it.

### Calling convention — argument passing

**Plain meaning.** A calling convention is the agreement between the function that calls (caller) and the function being called (callee): who puts the arguments where, where the answer comes back, and who cleans up [Notebook §5.9].

**Instructor's calling sequence** [Lecture 22 p. 10]:
1. Caller evaluates the actual parameters and places them in the callee's activation record.
2. Caller stores a return address and the old `stack_top` in the callee's record.
3. Caller increments `stack_top` past the callee's temporaries and locals.
4. Caller branches to the callee's code.
5. Callee saves all needed register values and status.
6. Callee initialises its locals and begins execution.

**Return sequence** [Lecture 22 p. 11]: callee places the return value in its slot; restores `stack_top` and other registers from saved status; branches to the return address.

Real example: on 64-bit Linux (System V AMD64) the first six integer arguments go in `rdi, rsi, rdx, rcx, r8, r9`, and the result returns in `rax` (`eax` for an int) [Notebook §5.9].

**Parameter-passing methods** (how actuals are tied to formals) [Lecture 22 pp. 15–20]:

| Method | What is passed | Effect on caller's variable |
|---|---|---|
| Call-by-value | the r-value (a copy) | never changed |
| Call-by-reference | the address (l-value) | changed immediately through the pointer |
| Copy-restore (value-result) | a copy in; on return, the formal's final value is copied back | changed only at return |
| Call-by-name (Algol) | the actual text is substituted into the body | re-evaluated at each use |

**l-value** = the location (address) of a variable; **r-value** = the value stored there. The **environment** maps a name to a storage location (l-value); the **state** maps a location to its value (Contest 2 Set B Q3).

### Calling convention — caller-saved vs. callee-saved registers

**Plain meaning.** Registers are shared by every function. If a function needs a value in a register to survive a call, someone must save it to memory first. The convention splits registers into two groups so the work is shared. (Standard explanation, new to these notes; Lecture 22 p. 10 only says "callee saves all needed register values".)

| | Caller-saved (volatile, "scratch") | Callee-saved (non-volatile, "preserved") |
|---|---|---|
| Who saves | the **caller**, before the call, only if it needs the value afterwards | the **callee**, at entry, only if it wants to use that register; restores before return |
| After the call | value may have been destroyed | value is guaranteed unchanged |
| Good for | short-lived temporaries not needed across a call | values that must live across calls |
| x86-64 SysV | rax, rcx, rdx, rsi, rdi, r8–r11 | rbx, rbp, r12–r15 |
| MIPS | $t0–$t9 | $s0–$s7 |

> **Analogy:** Shared office desk. Caller-saved: "If you care about your papers, put them in your drawer before the next person sits down." Callee-saved: "Whoever sits down must put back the papers exactly as they found them."

**Exam tip:** In the Notebook's gcc output, `push rbp` … `pop rbp` is the callee saving and restoring the callee-saved frame pointer [Notebook §5.9].

### IR-to-assembly mapping — arithmetic ops

**Plain meaning.** Each TAC line becomes one or a few machine instructions. On RISC, operands must be in registers, so values come from memory with `LD` and go back with `ST` [Lecture 26 p. 3].

Naive mapping (every variable in memory):

| TAC | MIPS-like | x86-style |
|---|---|---|
| `x = y + z` | `LD R1, y; LD R2, z; ADD R1, R1, R2; ST x, R1` | `mov eax, [y]; add eax, [z]; mov [x], eax` |
| `x = y + 5` | `LD R1, y; ADDI R1, R1, 5; ST x, R1` | `mov eax, [y]; add eax, 5; mov [x], eax` |
| `x = 10` | `LI R1, 10; ST x, R1` | `mov dword [x], 10` |
| `x = y * z` | `LD R1, y; LD R2, z; MUL R1, R1, R2; ST x, R1` | `mov eax, [y]; imul eax, [z]; mov [x], eax` |

Notation: `ADD dest, src1, src2`; `ST x, R1` means store R1 into x (destination written first).

Better mapping: once y and z are kept in registers by the allocator, `x = y + z` becomes a single `ADD R3, R1, R2`. Special cases: multiply/divide by a power of 2 → shift (`x * 8` → `SLL R1, R1, 3`); `x = x + 1` → increment; constant operand → immediate form `ADDI` (saves a register) [Lecture 26 p. 3].

### IR-to-assembly mapping — branch and jump

**Plain meaning.** TAC labels stay as labels. `goto L` becomes an unconditional jump. `if x relop y goto L` becomes a compare-and-branch [Lecture 26 p. 4].

| Relation | MIPS-like | x86 (after `cmp a, b`) |
|---|---|---|
| < | `BLT R1, R2, L` | `jl L` |
| <= | `BLE R1, R2, L` | `jle L` |
| > | `BGT R1, R2, L` | `jg L` |
| >= | `BGE R1, R2, L` | `jge L` |
| == | `BEQ R1, R2, L` | `je L` |
| != | `BNE R1, R2, L` | `jne L` |

- `goto L` → `J L` (x86 `jmp L`).
- `if x goto L` (boolean test) → compare with zero: `BNE R1, R0, L` (R0 is always 0), or `test eax, eax; jne L`.
- Loops: the test **branches out with the inverted condition** (`while (i < n)` → `if i >= n goto L2`) and a `J` at the bottom jumps back.

### Live range analysis

**Plain meaning.** A variable is **live** at a point if its current value may still be read later (before being overwritten). Its **live range** runs from where the value is defined to its last use [Lecture 26 p. 5]. A register is needed only while the value is live, so two values whose ranges do not overlap can share one register.

**How to compute on one basic block** (work **backwards**, bottom to top):
- live-out of the last statement = variables needed after the block (for `return r`, nothing).
- For each statement `d = u1 op u2`: **live-in = (live-out − {d}) ∪ {u1, u2}**.
- live-out of a statement = live-in of the next one.

> **Analogy:** Keep a book on your desk only from the moment you get it until the last time you will open it. After the last read, the desk space is free for another book.

### Interference graph construction

**Plain meaning.** A picture of which values are needed at the same time. **Node** = a variable (live range). **Edge** = the two are live at the same time, so they cannot share a register [Lecture 26 p. 5].

**Instructor's rule:** at each definition `x = …`, join x to **every other variable that is live after that statement** [Lecture 26 p. 5]. Write the result as an **adjacency list** and give the degree (number of neighbours) of each node.

Important detail: if `s = a + b` is the last use of a and b, then a and b are **not** live after the statement, so s is not joined to them and s may reuse a's or b's register.

### Graph coloring — k-colorability and register assignment

**Plain meaning.** Give each node a colour so that no two joined nodes have the same colour. **Colours = registers.** With k registers we need a **k-colouring** [Lecture 26 p. 5].

- **k-colourability** is the yes/no question "can this graph be coloured with k colours?". It is **NP-complete for k ≥ 3**, so compilers use a heuristic (Chaitin-style) instead of an exact method [Lecture 26 p. 5].
- Quick lower bound: if some point has m variables live at once, they are all pairwise joined (a clique), so at least m registers are needed.

**Chaitin-style simplify heuristic** (standard method, new to these notes):
1. **Simplify:** repeatedly remove a node with degree < k and push it on a stack (it can always be coloured later, because at most k−1 neighbours can block colours).
2. If every remaining node has degree ≥ k, choose a **spill candidate**, remove it, and continue.
3. **Select:** pop nodes one by one and give each the lowest colour not used by its already-coloured neighbours.

### Spill candidate selection

**Plain meaning.** A **spill** keeps a value in memory instead of a register; it is stored after it is defined and loaded just before each use [Lecture 26 p. 5]. Goal: pick the variable whose spilling **costs the least and helps the most**.

Rule of thumb (new to these notes, consistent with the lecture goal): spill cost ≈ (number of uses + defs, weighted ×10 for each loop level it sits in) ÷ (degree). Pick the **lowest** value:
- few uses ⇒ few extra loads/stores (cheap);
- high degree / long live range ⇒ removing it frees many neighbours (helpful);
- never spill a value used inside a hot loop if a cheaper one exists.

Spilled variables are reached with **base + offset** from the frame pointer, e.g. `-4(fp)` [Lecture 26 p. 3].

### Bytecode virtual machine model

**Plain meaning.** Bytecode = instructions for a **virtual machine** (a program that pretends to be a CPU), not a real CPU. The same bytecode runs on any hardware that has the VM, so it is **portable** (Java's JVM, Python's CPython) [Lecture 26 p. 5; Notebook intro].

- **Stack-based VM** (used in the course): operands are pushed on an operand stack; each instruction pops its inputs and pushes its result. `3 + 4` → `PUSH 3; PUSH 4; ADD` leaves 7.
- **Register-based VM**: instructions name virtual registers (closer to TAC): fewer instructions, wider encodings.
- Trade-off: no register allocation needed, but running through a VM is slower than native code.
- **VM components:** code array (the bytecode), **PC** (index of next instruction), **operand stack** (temporaries), **locals / frames** (variable slots, a call stack of frames), optional **constant pool** (large constants, strings) [Lecture 26 p. 5].

> **Analogy:** A calculator in RPN mode: type 3, ENTER, 4, then +. The numbers wait on a stack; the operator uses the top two.

### Bytecode instruction set design

**Plain meaning.** Choosing which instructions the VM will have and how each is laid out [Lecture 26 p. 6].

Layout: one opcode, then zero or more operand fields. Stack arithmetic like `ADD` has **no** operand fields.

Design questions: stack or register machine? Opcode size (1 byte ⇒ 256 opcodes)? Operands as immediate bytes (`PUSH 10`) or constant-pool index? Fixed or variable length? Typed (`IADD`, `FADD`) or untyped? Jump targets absolute or relative?

The course's small instruction set:

| Group | Instructions |
|---|---|
| Constants | `PUSH n` |
| Variables | `LOAD i`, `STORE i` (local slot i) |
| Arithmetic | `ADD, SUB, MUL, DIV, NEG` |
| Comparison | `LT, LE, EQ, NE` (push 1 or 0) |
| Control flow | `JMP addr`, `JZ addr` (jump if top is 0), `JNZ addr` |
| Functions | `CALL addr`, `RET` |
| Other | `PRINT, HALT` |

Design tips: keep the set small, decoding simple, and give every instruction a clear **stack effect**, e.g. `ADD: (a b → a+b)`.

### IR-to-bytecode mapping

**Rule:** push the operands, apply the operation, store the result. Variables become local slot numbers [Lecture 26 pp. 6–7].

| TAC | Stack bytecode |
|---|---|
| `x = 5` | `PUSH 5; STORE x` |
| `x = y + z` | `LOAD y; LOAD z; ADD; STORE x` |
| `goto L` | `JMP L` |
| `ifFalse x goto L` | `LOAD x; JZ L` |
| `if x < y goto L` | `LOAD x; LOAD y; LT; JNZ L` |
| `return x` | `LOAD x; RET` |

- Labels → addresses: two passes, or leave a hole and **backpatch** the jump target when the label's address is known.
- From the AST: a **post-order** traversal emits operands first, then the operator, so expression temporaries need no names.
- Slot assignment: each variable gets a slot number in the symbol table.

## Worked examples

### Example 1 — Activation records for a recursive call [Lecture 22 p. 5]

```text
program main;
  procedure p;
    function q(a:integer):integer;
      begin
        if (a=1) then q := 1;
        else q := a+q(a-1);
      end;
    begin q(3); end;
  begin p; end;
```

**Step 1. Order of calls.** main calls p; p calls q(3); q(3) calls q(2); q(2) calls q(1). q(1) hits the base case.

**Step 2. Draw the control stack at the deepest point** (when q(1) is running). The instructor draws the stack growing downwards, newest frame at the bottom:

```text
 +-----------+
 |   main    |
 +-----------+
 |    p      |
 +-----------+
 |   q(3)    |  a: 3   ret val: ?
 +-----------+
 |   q(2)    |  a: 2   ret val: ?
 +-----------+
 |   q(1)    |  a: 1   ret val: 1   <- top of stack (SP)
 +-----------+
```

**Step 3. Count.** 5 activation records are live at once (main, p, q(3), q(2), q(1)). Each q frame has its **own** `a`; that is why recursion needs stack allocation and cannot be done with static allocation [Lecture 22 p. 7].

**Step 4. Unwind (return sequence).**

| Returns | Computation | Value placed in return-value field | Frames left |
|---|---|---|---|
| q(1) | base case | 1 | 4 |
| q(2) | 2 + q(1) = 2 + 1 | 3 | 3 |
| q(3) | 3 + q(2) = 3 + 3 | 6 | 2 |
| p | — | — | 1 |

### Example 2 — Counting active stack frames [Contest 2 Set B, Section B Q1, 2.5 marks]

main() calls A(), A() calls B(), B() calls C(); none has returned.

```text
 | main | <- bottom
 |  A   |
 |  B   |
 |  C   | <- top
```

**Answer: 4** active stack frames. One frame per call that has started and not returned; `main` counts.

### Example 3 — Call-by-reference traces [Contest 2 Set A Section B Q3; Set B Section B Q3, 2.5 marks each]

**Set A.** `void revise(int *x, int y) { *x = *x + y; y = y * 2; *x = *x - y; }` with `n = 9, m = 4; revise(&n, m);`

x holds the address of n (reference); y is a **copy** of m (value).

| Step | *x (= n) | y | m |
|---|---|---|---|
| start | 9 | 4 | 4 |
| `*x = *x + y` | 13 | 4 | 4 |
| `y = y * 2` | 13 | 8 | 4 |
| `*x = *x - y` | 5 | 8 | 4 |

**Answer: n = 5, m = 4.** (m unchanged: only its copy y was doubled.)

**Set B.** `void adjust(int *x, int *y) { *x = *x * 3; *y = *x - *y; }` with `p = 4, q = 5; adjust(&p, &q);`

| Step | p | q |
|---|---|---|
| start | 4 | 5 |
| `*x = *x * 3` | 12 | 5 |
| `*y = *x - *y` | 12 | 12 − 5 = 7 |

**Answer: p = 12, q = 7.** The second line uses the **new** p (12), because both pointers act on the real variables.

### Example 4 — Dangling reference [Lecture 22 p. 13; Contest 2 Set A Q10, Set B Section C row B]

```text
main () { int *p;  p = dangle(); }
int *dangle() { int i = 2;  return &i; }
```

`i` lives in dangle's activation record. When dangle returns, its record is popped, but p still holds the address of `i`. p now points to freed storage: a **dangling reference**. Fix (Set B Section C, B → 4): do not return a pointer to automatic (stack) storage; return the value, or use long-lived storage (static or heap).

### Example 5 — Arithmetic TAC → assembly [Lecture 26 running example, pp. 1, 3]

```text
int f() {
    int x = 10, a = 1, b = 2, c = 3;
    int s = a + b;
    int t = s * c;
    return t + x;
}
```

TAC (one basic block):

```text
1: x = 10
2: a = 1
3: b = 2
4: c = 3
5: s = a + b
6: t = s * c
7: r = t + x
8: return r
```

**Naive MIPS-like code** (every variable in memory, table rows from Lecture 26 p. 3):

```text
1: LI  R1, 10      ; ST x, R1
2: LI  R1, 1       ; ST a, R1
3: LI  R1, 2       ; ST b, R1
4: LI  R1, 3       ; ST c, R1
5: LD  R1, a       ; LD R2, b ; ADD R1, R1, R2 ; ST s, R1
6: LD  R1, s       ; LD R2, c ; MUL R1, R1, R2 ; ST t, R1
7: LD  R1, t       ; LD R2, x ; ADD R1, R1, R2 ; ST r, R1
8: LD  R1, r       ; (return value in R1)
```

That is 21 instructions, 14 of them memory accesses (LD or ST). Example 7 shows the version after register allocation.

### Example 6 — Branch TAC → assembly [Lecture 26 p. 4]

`while (i < n) { s = s + i; i = i + 1; }` with i in R1, n in R2, s in R3:

```text
TAC                          MIPS-like
L1: if i >= n goto L2        L1: BGE  R1, R2, L2
    s = s + i                    ADD  R3, R3, R1
    i = i + 1                    ADDI R1, R1, 1
    goto L1                      J    L1
L2:                          L2:
```

Notice: the source condition `i < n` is **inverted** to `i >= n` to leave the loop; `i = i + 1` uses the immediate form `ADDI`; `goto L1` becomes `J L1`.

**(new example) if–else.** `if (a < b) m = a; else m = b;` with a in R1, b in R2, m in R3.

```text
TAC                          MIPS-like               x86-style (a=eax, b=ebx, m=ecx)
    if a < b goto L1             BLT  R1, R2, L1         cmp eax, ebx
    m = b                        ADDI R3, R2, 0          jl  L1
    goto L2                      J    L2                 mov ecx, ebx
L1: m = a                    L1: ADDI R3, R1, 0          jmp L2
L2:                          L2:                     L1: mov ecx, eax
                                                     L2:
```

(`ADDI R3, R2, 0` copies R2 into R3.)

### Example 7 — Liveness, interference graph, 3-colouring and spill [Lecture 26 pp. 5, running example; colouring and spill steps are (new example) work on her fragment]

**Step 1. Liveness, bottom to top.** live-in = (live-out − {def}) ∪ uses.

| # | Statement | def | uses | live-out | live-in |
|---|---|---|---|---|---|
| 8 | return r | – | r | { } | {r} |
| 7 | r = t + x | r | t, x | {r} | {t, x} |
| 6 | t = s * c | t | s, c | {t, x} | {s, c, x} |
| 5 | s = a + b | s | a, b | {s, c, x} | {a, b, c, x} |
| 4 | c = 3 | c | – | {a, b, c, x} | {a, b, x} |
| 3 | b = 2 | b | – | {a, b, x} | {a, x} |
| 2 | a = 1 | a | – | {a, x} | {x} |
| 1 | x = 10 | x | – | {x} | { } |

Live ranges: x 1–7, a 2–5, b 3–5, c 4–6, s 5–6, t 6–7, r 7–8.

**Step 2. Interference edges** (at each def, join it to the others in its live-out):

| Def at | live-out | New edges |
|---|---|---|
| 1 x | {x} | none |
| 2 a | {a, x} | a–x |
| 3 b | {a, b, x} | b–a, b–x |
| 4 c | {a, b, c, x} | c–a, c–b, c–x |
| 5 s | {s, c, x} | s–c, s–x |
| 6 t | {t, x} | t–x |
| 7 r | {r} | none |

**9 edges**, matching the lecture: 6 among x, a, b, c; plus s–x, s–c, t–x. s is **not** joined to a or b (their last use is statement 5).

**Adjacency list:**

```text
x : a, b, c, s, t     degree 5
a : x, b, c           degree 3
b : x, a, c           degree 3
c : x, a, b, s        degree 4
s : x, c              degree 2
t : x                 degree 1
r : (none)            degree 0
```

**Step 3. Is it 3-colourable?** After statement 4, x, a, b, c are all live: they form a 4-clique, so **4 registers are needed**. With k = 3 the answer is **no**: something must be spilled.

**Step 4. Chaitin simplify with k = 3.**

| Action | Reason | Degrees afterwards |
|---|---|---|
| remove r | degree 0 < 3 | unchanged |
| remove t | degree 1 < 3 | x 4 |
| remove s | degree 2 < 3 | x 3, c 3 |
| stuck | x, a, b, c all have degree 3 ≥ 3 | spill needed |

**Step 5. Choose the spill.** Each of x, a, b, c has 1 def + 1 use (cost 2, no loop). Tie-break on "helps the most": x has the **longest live range (1–7)** and the **highest degree (5)**, so it is the best candidate. Spill **x**.

**Step 6. Rewrite with x in memory** (store right after the def, reload right before the use):

```text
1:  x1 = 10 ; ST -4(fp), x1     (x1 dies immediately)
2:  a = 1
3:  b = 2
4:  c = 3
5:  s = a + b
6:  t = s * c
7a: x2 = LD -4(fp)
7:  r = t + x2
8:  return r
```

New edges: a–b, a–c, b–c, c–s, t–x2 (5 edges). Now at most 3 values are live at once.

**Step 7. 3-colouring (register assignment):**

| Variable | Register | Why allowed |
|---|---|---|
| x1 | R1 | nothing else live at line 1 |
| a | R1 | x1 already dead |
| b | R2 | joined to a |
| c | R3 | joined to a, b |
| s | R1 | joined only to c; reuses a's register (a died at 5) |
| t | R1 | joined only to x2; reuses s's register (s died at 6) |
| x2 | R2 | joined to t |
| r | R1 | joined to nothing |

Check every edge: a–b R1/R2 ✓, a–c R1/R3 ✓, b–c R2/R3 ✓, c–s R3/R1 ✓, t–x2 R1/R2 ✓.

**Step 8. Final code** (9 instructions instead of 21):

```text
LI   R1, 10
ST   -4(fp), R1      ; spill x
LI   R1, 1           ; a
LI   R2, 2           ; b
LI   R3, 3           ; c
ADD  R1, R1, R2      ; s = a + b
MUL  R1, R1, R3      ; t = s * c
LD   R2, -4(fp)      ; reload x
ADD  R1, R1, R2      ; r = t + x  (= 19)
```

(Verified with a liveness/colouring script: chromatic number 4 before the spill, 3 after.)

### Example 8 — Notebook's 2-colour example [Notebook §5.10]

```text
1 a = 1
2 b = 2
3 c = a + b     a dies here
4 d = c * 2     c dies here
5 e = b + d     b, d die here
6 print e
```

Edges: a–b (lines 2–3), b–c (3–4), b–d (4–5). Adjacency: b: a, c, d; a: b; c: b; d: b; e: none. **Two colours suffice**: b → R1; a, c, d, e → R2.

### Example 9 — TAC → stack bytecode [Lecture 26 pp. 5–7 rules; slots and trace are (new example) work on her running example]

Slots: x = 0, a = 1, b = 2, c = 3, s = 4, t = 5, r = 6.

| TAC | Bytecode | Stack after (bottom → top) |
|---|---|---|
| x = 10 | `PUSH 10` / `STORE 0` | [10] / [ ] |
| a = 1 | `PUSH 1` / `STORE 1` | [1] / [ ] |
| b = 2 | `PUSH 2` / `STORE 2` | [2] / [ ] |
| c = 3 | `PUSH 3` / `STORE 3` | [3] / [ ] |
| s = a + b | `LOAD 1` `LOAD 2` `ADD` `STORE 4` | [1] [1 2] [3] [ ] |
| t = s * c | `LOAD 4` `LOAD 3` `MUL` `STORE 5` | [3] [3 3] [9] [ ] |
| r = t + x | `LOAD 5` `LOAD 0` `ADD` `STORE 6` | [9] [9 10] [19] [ ] |
| return r | `LOAD 6` `RET` | [19] → returns 19 |

**Loop to bytecode with addresses (new example)** — `while (i < n) { s = s + i; i = i + 1; }`. The course set has `LT` but not `GE`, so write the test as `ifFalse i < n goto L2`:

```text
addr  instruction      comment
 0    LOAD i           L1:
 1    LOAD n
 2    LT               push 1 if i < n else 0
 3    JZ   13          leave loop if 0  (hole, backpatched to 13)
 4    LOAD s
 5    LOAD i
 6    ADD
 7    STORE s          s = s + i
 8    LOAD i
 9    PUSH 1
10    ADD
11    STORE i          i = i + 1
12    JMP  0           goto L1
13    ...              L2:
```

When `JZ` is emitted at address 3, L2's address is unknown: leave a hole, record "patch address 3", and fill in 13 once L2 is reached (backpatching). Simulated with i = 0, n = 3: ends with s = 3, i = 3.

**Expression straight from the AST (post-order)** — `x = (a + b) * (c - d)`:

```text
LOAD a ; LOAD b ; ADD ; LOAD c ; LOAD d ; SUB ; MUL ; STORE x
```

No temporaries are named: the partial results wait on the stack.

## How it is asked

- **Contest 2 (Nov 2026), Section A MCQs, 1 mark each:**
  - Set A Q10: "What causes a dangling reference?" → B, returning a pointer/reference to a local whose activation record is de-allocated.
  - Set B Q3: "What does the environment map to storage locations (l-values)?" → B, variable names.
  - Set B Q8: "Which is most likely stored in a function's stack frame?" → A, return address.
  - Set B Q9: "alpha calls beta; which structure ensures return to alpha?" → C, stack frame.
- **Section B puzzles, 2.5 marks each, answer only in a blank:**
  - Set B Q1: count active stack frames (main→A→B→C) → 4.
  - Set A Q3: call-by-reference/value trace → n = 5, m = 4.
  - Set B Q3: call-by-reference trace → p = 12, q = 7.
- **Section C match-the-column, 1 mark per row:** Set B row B "a returning function leaves a pointer to its expired local variable" → 4 "avoid returning a pointer to automatic storage".
- **Not yet asked** (taught after Contest 2): instruction format, addressing modes, IR→assembly, liveness, interference, colouring, spilling, bytecode. Predicted formats from Lecture 26's emphasis: MCQs on addressing mode names and k-colourability being NP-complete; a puzzle such as "how many edges in the interference graph?" or "minimum registers needed?"; a written question "translate this TAC to assembly / stack bytecode", or "compute live ranges, draw the interference graph, colour with k registers and say what to spill".

## Exam recipe

**A. Draw the stack for nested/recursive calls**
1. List calls in order; mark which have not returned.
2. Draw one box per active call, oldest at the bottom of the pile (or top, as the instructor draws), label each with its parameter values.
3. Count boxes (include main). On returns, fill return values from the newest frame outward.

**B. Trace a parameter-passing question**
1. For each formal, write "value (copy)" or "reference (address of …)".
2. Make a table: one column per real variable and per copy.
3. Execute line by line; a write through `*x` changes the real variable at once; a write to a value parameter changes only the copy.

**C. TAC → assembly**
1. Arithmetic: `LD` operands (or use registers already holding them) → op (`ADDI` for constants, shift for ×2ⁿ) → `ST` result if needed later.
2. Branch: keep labels; `goto L` → `J L`; `if a relop b goto L` → `B<relop> Ra, Rb, L`; loops test the inverted condition at the top and `J` back at the bottom.

**D. Register allocation on one block**
1. Liveness table bottom-up: live-in = (live-out − def) ∪ uses.
2. Edges: at each def, join def to every other variable in its live-out.
3. Adjacency list with degrees; note the largest set live at one point (lower bound on registers).
4. Simplify: remove nodes with degree < k; if stuck, spill the lowest cost/degree (few uses, long range, high degree, not in a loop).
5. Insert ST after the spilled def and LD before each use; redo edges; assign colours = registers; check every edge.

**E. TAC → stack bytecode**
1. Give each variable a slot number.
2. `x = y op z` → `LOAD y; LOAD z; OP; STORE x`; constants use `PUSH`.
3. `ifFalse c goto L` → code for c; `JZ L`. `goto L` → `JMP L`. `return x` → `LOAD x; RET`.
4. Number instructions; backpatch forward jumps.

## Traps

- Forgetting to count **main** as an active frame. Fix: every started-but-not-returned call, including main, has a frame.
- Treating a value parameter as changed (Set A: m stays 4). Fix: only pointer/reference writes reach the caller.
- Using the **old** value after a reference write (Set B: `*y = *x - *y` uses the new p = 12). Fix: update your table after every line.
- Saying the return address is in the heap or global data. Fix: it is in the callee's stack frame (saved machine status).
- Mixing up stack and heap growth or contents. Fix: stack = calls and locals (LIFO, automatic); heap = `malloc`/`new` (any order).
- Joining s to a and b when `s = a + b` is their last use. Fix: use live-**out** of the statement, not live-in.
- Computing liveness top-down. Fix: always go bottom-up.
- Claiming a graph is 3-colourable without checking for a 4-clique. Fix: look for the point where most variables are live together.
- Spilling a variable used in a loop when a cheaper one exists. Fix: weigh uses inside loops heavily.
- Writing `GE` in bytecode when the set has only `LT, LE, EQ, NE`. Fix: use `LT` with `JZ` (jump when the condition is false).
- Forgetting `STORE` after a bytecode expression, or pushing operands in the wrong order for `SUB`/`DIV`. Fix: left operand first.
- Saying graph colouring is solved exactly by compilers. Fix: k-colourability is NP-complete (k ≥ 3), so they use heuristics.

## Practice

**Q1.** main calls f(4). `int f(int n) { if (n <= 1) return 1; return n * f(n-1); }`. (a) How many activation records are on the stack at the deepest point? (b) Draw them. (c) What value does f(4) return?

<details><summary>Answer</summary>

(a) main, f(4), f(3), f(2), f(1) → **5** frames.

(b)
```text
| main |
| f(4) | n=4
| f(3) | n=3
| f(2) | n=2
| f(1) | n=1, returns 1  <- top
```

(c) f(1)=1, f(2)=2, f(3)=6, f(4)=**24**.

</details>

**Q2.** `void g(int *a, int b) { b = b + *a; *a = b * 2; }` with `u = 3, v = 5; g(&u, v);`. Final u and v?

<details><summary>Answer</summary>

| Step | u (*a) | b | v |
|---|---|---|---|
| start | 3 | 5 | 5 |
| b = b + *a | 3 | 8 | 5 |
| *a = b * 2 | 16 | 8 | 5 |

**u = 16, v = 5.**

</details>

**Q3.** Translate to MIPS-like code with i in R1, n in R2, s in R3: `L1: if i > n goto L2; s = s * 2; i = i + 1; goto L1; L2:`

<details><summary>Answer</summary>

```text
L1: BGT  R1, R2, L2
    SLL  R3, R3, 1      ; s * 2 as a shift (MUL R3, R3, 2 also acceptable)
    ADDI R1, R1, 1
    J    L1
L2:
```

</details>

**Q4.** (new example) For the block below: (a) liveness table, (b) interference graph as an adjacency list, (c) minimum registers, (d) with k = 2, what do you spill?

```text
1 p = 5
2 q = p + 1
3 r = p * 2
4 s = q + r
5 u = s - p
6 return u
```

<details><summary>Answer</summary>

(a)

| # | live-out | live-in |
|---|---|---|
| 6 | { } | {u} |
| 5 | {u} | {s, p} |
| 4 | {s, p} | {p, q, r} |
| 3 | {p, q, r} | {p, q} |
| 2 | {p, q} | {p} |
| 1 | {p} | { } |

(b) Edges: q–p (def 2), r–p, r–q (def 3), s–p (def 4). Adjacency: p: q, r, s (deg 3); q: p, r (deg 2); r: p, q (deg 2); s: p (deg 1); u: none.

(c) p, q, r are live together after line 3 (triangle) → **3 registers** (e.g. p R1, q R2, r R3, s R2, u R1).

(d) k = 2: remove u, s (degree < 2); p, q, r all have degree 2 → stuck. Spill **p**: it has the longest range (1–5) and the highest degree (3), so removing it breaks the triangle. After spilling (store after line 1, reload before lines 2, 3 and 5), the remaining graph (q–r, plus short reload temps) is 2-colourable.

</details>

**Q5.** Write stack bytecode for `y = a * (b - c)` and show the stack with a = 2, b = 9, c = 4.

<details><summary>Answer</summary>

```text
LOAD a   [2]
LOAD b   [2 9]
LOAD c   [2 9 4]
SUB      [2 5]
MUL      [10]
STORE y  [ ]      y = 10
```

</details>

**Q6.** Name the addressing mode of each operand: (a) the `5` in `ADDI R1, R1, 5`; (b) `R2` in `ADD R1, R2, R3`; (c) `-8(fp)` in `LD R4, -8(fp)`; (d) global `y` in `LD R1, y`. Which of these need a memory access?

<details><summary>Answer</summary>

(a) immediate; (b) register; (c) memory, base + offset (a local or spilled variable); (d) memory, direct/absolute (a global). Only (c) and (d) access memory.

</details>

## One-day revision

**Memory layout:** code (text) at the bottom → static/global data → heap (grows up, `malloc`/`new`) → free space → stack (grows down, one frame per call).

**Storage strategies** [L22]: static (bound at compile time; no recursion, no dynamic data), stack (frame pushed on call, popped on return; locals fresh per call), heap (any order; most flexible, most inefficient).

**Activation record fields** (top → bottom): return value, actual parameters, control link (→ caller's frame), access link (→ non-local data), saved machine status (return address, registers), local data, temporaries.

**Calling sequence:** caller evaluates args into callee's AR → stores return address and old stack_top → bumps stack_top → jumps; callee saves registers → initialises locals. **Return sequence:** callee stores return value → restores stack_top and registers → jumps to return address.

**Parameter passing:** value (copy), reference (address; changes visible at once), copy-restore (copied back at return), name (text substituted). Environment: name → l-value; state: l-value → r-value.

**Caller- vs callee-saved:** caller saves volatile registers it still needs before a call; callee saves non-volatile registers it uses and restores them before returning.

**Dangling reference:** pointer to a local of a function that has returned. Fix: return by value or use heap/static storage.

**Instruction format:** `[opcode | operands]`. MIPS R (6,5,5,5,5,6), I (6,5,5,16), J (6,26). 3-, 2-, 0-operand styles. 5-bit register field → 32 registers.

**Addressing modes:** immediate (`ADDI R1,R1,5`), register (`ADD R1,R2,R3`), memory (direct `LD R1,y`; base+offset `LD R1,-4(fp)`; indexed for arrays).

**TAC → asm:** `x = y + z` → `LD R1,y; LD R2,z; ADD R1,R1,R2; ST x,R1`. Branch: `goto L` → `J L`; `if a<b goto L` → `BLT Ra,Rb,L`. Loops invert the test.

**Liveness:** bottom-up, live-in = (live-out − def) ∪ uses. **Interference:** at each def, join to others in live-out. **Colouring:** colours = registers; k-colourable is NP-complete for k ≥ 3 → Chaitin heuristic (remove degree < k, else spill, then pop and colour). **Spill:** lowest (uses+defs)/degree; reload with base+offset.

Mini example (L26): x,a,b,c live together after `c = 3` → 4-clique → needs 4 registers; 9 edges; with k = 3, spill x.

**Bytecode VM:** code array, PC, operand stack, locals/frames, constant pool. Stack VM: `3+4` → `PUSH 3; PUSH 4; ADD`. Instruction set: PUSH, LOAD/STORE slot, ADD SUB MUL DIV NEG, LT LE EQ NE, JMP JZ JNZ, CALL RET, PRINT HALT. Mapping: `x = y + z` → `LOAD y; LOAD z; ADD; STORE x`; `ifFalse x goto L` → `LOAD x; JZ L`; forward jumps are backpatched.

- **Exam:** Contest 2 puzzles (2.5 marks, answer only): count active frames (main→A→B→C gives 4) and trace call-by-reference/value results.
- **Exam:** Register allocation: liveness bottom-up, edges at each def, degrees, simplify or spill, insert ST/LD, assign colours, check every edge.
- **Trap:** Forgetting main: every started-but-not-returned call, including main, has a frame.
- **Trap:** After a reference write use the new value: Set B `*y = *x - *y` uses the new p = 12.

## Two-hour revision

- Activation record = one frame per call: return value, params, control link, access link, saved status (return address, registers), locals, temporaries.
- Count frames = calls started but not returned, **including main**. Recursion q(3) → 5 frames with main and p.
- Reference parameter writes change the caller's variable immediately; value parameters never do.
- Dangling reference = returning `&local`. Stack frame holds the return address that brings control back to the caller.
- Addressing: immediate / register / memory (direct, base+offset). Only LD/ST touch memory on RISC.
- Arithmetic: LD, LD, OP, ST. Branch: `B<rel> R1, R2, L`; loop test inverted at the top, `J` back.
- Liveness bottom-up; interference: join each def to its live-out; colour with k; spill low-cost, high-degree, long-range.
- k-colourability NP-complete for k ≥ 3 → heuristics.
- Stack bytecode: operands, op, STORE; `JZ` for "if false"; backpatch.
- **Exam:** Parameter trace: label each formal "value (copy)" or "reference", keep one column per real variable and per copy, run line by line.
- **Trap:** Joining s to a and b when `s = a + b` is their last use: use the statement's live-out, not live-in.
- **Trap:** Bytecode has only `LT, LE, EQ, NE`: for `GE` use `LT` with `JZ`; push the left operand first for `SUB`/`DIV`.

## Thirty-minute revision

- Memory: code | globals | heap ↑ … ↓ stack.
- Frame = return value, params, control link, access link, saved status (return address), locals, temps.
- Active frames = unfinished calls + main.
- By-reference changes the caller's variable now; by-value never.
- Dangling = pointer to a dead frame's local.
- Live-in = (live-out − def) ∪ uses, bottom-up. Edge = def to every live-out variable.
- Colours = registers; can't colour with k → spill (few uses, long range, many edges).
- `x = y + z` → `LD R1,y; LD R2,z; ADD R1,R1,R2; ST x,R1` | bytecode `LOAD y; LOAD z; ADD; STORE x`.
- **Exam:** TAC → assembly: `if a relop b goto L` → `B<relop> Ra, Rb, L`; loops test the inverted condition at the top and `J` back.
- **Trap:** Don't claim a graph is 3-colourable without checking for a 4-clique: find where most variables are live together.
