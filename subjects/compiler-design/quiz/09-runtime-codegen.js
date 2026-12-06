window.QUIZ_BANK = window.QUIZ_BANK || [];
window.QUIZ_BANK.push(
  {
    id: 'cd-09-01', block: '09', topic: 'Memory layout — text, data, heap, stack segments', skill: 'recognize',
    type: 'mcq',
    prompt: 'A C program calls <code>malloc(100)</code>. In which segment does the returned block live?',
    options: ['Text (code) segment', 'Static / global data segment', 'Heap', 'Stack'],
    answer: 2,
    why: 'Memory requested at run time with malloc/new comes from the heap, which grows upward toward the stack.',
    wrong: {
      0: 'The text segment holds the machine instructions, and it is usually read-only.',
      1: 'The data segment holds globals whose size is fixed at compile time, but malloc sizes are chosen at run time.',
      3: 'The stack holds call frames that are popped on return. A malloc block outlives the call that made it.'
    },
    source: 'Notebook §5.9'
  },
  {
    id: 'cd-09-02', block: '09', topic: 'Stack frame structure — return address, saved registers, locals', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which is most likely stored in a function\'s stack frame?',
    options: ['Return address', 'Entire executable code', 'Heap allocator metadata', 'Global data section'],
    answer: 0,
    why: 'The saved machine status field of the activation record holds the return address (and saved registers), so control can go back to the caller.',
    wrong: {
      1: 'The executable code lives once in the text segment. It is not copied into every frame.',
      2: 'Allocator metadata (block sizes, free lists) lives in the heap itself.',
      3: 'Globals live in the static data segment for the whole run, not in a per-call frame.'
    },
    source: 'Contest 2 Set B Section A Q8'
  },
  {
    id: 'cd-09-03', block: '09', topic: 'Stack frame structure — return address, saved registers, locals', skill: 'produce',
    type: 'input',
    prompt: '<code>main()</code> calls <code>A()</code>, <code>A()</code> calls <code>B()</code>, <code>B()</code> calls <code>C()</code>. No function has returned yet. How many active stack frames are present? (number)',
    accept: ['4'],
    why: 'One frame per call that has started and not returned: main, A, B, C = 4. main counts too.',
    source: 'Contest 2 Set B Section B Q1'
  },
  {
    id: 'cd-09-04', block: '09', topic: 'Heap organization and dynamic allocation', skill: 'explain',
    type: 'mcq',
    prompt: 'Why does Lecture 22 call heap allocation both the <b>most flexible</b> and the <b>most inefficient</b> strategy?',
    options: [
      'Its size is fixed at compile time, but it cannot hold arrays',
      'Blocks can be allocated and freed in any order (not LIFO), but this needs true dynamic memory management (free lists, fragmentation)',
      'It is used only for recursion, which is slow',
      'It stores only global variables, which are accessed by direct addressing'
    ],
    answer: 1,
    why: 'Heap blocks need not follow the call/return LIFO order, so values can outlive a call. Tracking free blocks and handling fragmentation costs time and space.',
    wrong: {
      0: 'That describes static allocation, where size is fixed at compile time.',
      2: 'Recursion is handled by stack allocation, with one frame per call.',
      3: 'Globals are placed in the static data segment, not on the heap.'
    },
    source: 'Lecture 22 p. 14'
  },
  {
    id: 'cd-09-05', block: '09', topic: 'Static memory and global variable placement', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which is a limitation of <b>static allocation</b>?',
    options: [
      'Names are bound to storage only at run time',
      'Recursive procedures cannot be implemented',
      'Every call gets a fresh copy of its locals',
      'Storage is freed in any order'
    ],
    answer: 1,
    why: 'Static allocation binds each name to one fixed location at compile time, so a recursive call has nowhere to keep a second copy of its locals.',
    wrong: {
      0: 'Static allocation binds names at compile time, not at run time.',
      2: 'A fresh copy of the locals for each call is what stack allocation gives.',
      3: 'Freeing blocks in any order is a property of heap allocation.'
    },
    source: 'Lecture 22 p. 7'
  },
  {
    id: 'cd-09-06', block: '09', topic: 'Instruction format — opcode and operand fields', skill: 'produce',
    type: 'input',
    prompt: 'A MIPS-style R-format instruction has 5-bit register fields. What is the maximum number of registers such a field can name? (number)',
    accept: ['32'],
    why: '2⁵ = 32. The field size caps k, the number of registers the allocator can use (some are reserved).',
    source: 'Lecture 26 p. 2'
  },
  {
    id: 'cd-09-07', block: '09', topic: 'Addressing modes — immediate, register, memory', skill: 'recognize',
    type: 'mcq',
    prompt: 'In <code>LD R1, -4(fp)</code>, the source operand uses which addressing mode?',
    options: ['Immediate', 'Register', 'Memory, base + offset', 'Memory, direct (absolute)'],
    answer: 2,
    why: 'The address is the frame pointer plus the constant −4. That is base + offset, the mode used for locals and spilled variables in a frame.',
    wrong: {
      0: 'Immediate would put the operand value itself inside the instruction, e.g. ADDI R1, R1, 5.',
      1: 'Register mode would name a register as the operand. Here memory is read at fp−4.',
      3: 'Direct mode writes a fixed address or symbol, e.g. LD R1, y for a global. There is no base register.'
    },
    source: 'Lecture 26 p. 3'
  },
  {
    id: 'cd-09-08', block: '09', topic: 'Calling convention — argument passing', skill: 'produce',
    type: 'input',
    prompt: 'What are the final values of n and m after the <code>revise(&amp;n, m)</code> call finishes?<pre>void revise(int *x, int y)\n{ *x = *x + y; y = y * 2; *x = *x - y; }\n\nint main()\n{ int n = 9, m = 4; revise(&amp;n, m); return 0; }</pre>Give the final values as <code>n,m</code> (e.g. <code>1,2</code>).',
    accept: ['5,4'],
    why: 'x points to n, but y is a copy of m. n = 9 + 4 = 13. Then y = 8 (only the copy changes). n = 13 − 8 = 5. m stays 4.',
    source: 'Contest 2 Set A Section B Q3'
  },
  {
    id: 'cd-09-09', block: '09', topic: 'Calling convention — argument passing', skill: 'recognize',
    type: 'mcq',
    prompt: '<code>int *dangle() { int i = 2; return &amp;i; }</code> What problem does the caller face?',
    options: [
      'Infinite recursion',
      'A dangling reference: the pointer refers to i, whose activation record was de-allocated on return',
      'A type error at compile time',
      'i is stored in the static area, so it is shared by every call'
    ],
    answer: 1,
    why: 'i lives in dangle\'s frame, which is popped when dangle returns. The returned address points to freed stack storage.',
    wrong: {
      0: 'There is no recursive call here.',
      2: 'Returning &i as int* is type-correct. The bug appears only at run time.',
      3: 'i is an automatic (stack) local. If it were static, the pointer would stay valid.'
    },
    source: 'Lecture 22 p. 13 (related: Contest 2 Set A Section A Q10)'
  },
  {
    id: 'cd-09-10', block: '09', topic: 'Calling convention — caller-saved vs. callee-saved registers', skill: 'explain',
    type: 'mcq',
    prompt: 'A function keeps a loop counter in a register and makes a call inside the loop. Which register class lets it keep the value with <b>no</b> save/restore code in the caller?',
    options: [
      'A caller-saved register, because the callee must preserve it',
      'A callee-saved register, because any callee that uses it must save it at entry and restore it before returning',
      'Any register, because calls never change registers',
      'The return-value register (rax / eax)'
    ],
    answer: 1,
    why: 'Callee-saved registers are guaranteed unchanged across a call, so a value that must survive the call belongs there.',
    wrong: {
      0: 'Caller-saved registers may be destroyed by the callee. The caller must save them itself if it needs them after the call.',
      2: 'A callee freely overwrites caller-saved registers.',
      3: 'rax is caller-saved and is overwritten by the callee\'s return value.'
    },
    source: 'new'
  },
  {
    id: 'cd-09-11', block: '09', topic: 'IR-to-assembly mapping — arithmetic ops', skill: 'recognize',
    type: 'mcq',
    prompt: 'Which is the naive MIPS-like translation of the TAC <code>x = y + 5</code>? (x and y are variables in memory; <code>LD</code> loads, <code>ST</code> stores, <code>ADDI</code> adds a constant.)',
    options: [
      '<pre>LD   R1, y\nADDI R1, R1, 5\nST   x, R1</pre>',
      '<pre>LD   R1, y\nLD   R2, 5\nADD  R1, R1, R2\nST   x, R1</pre>',
      '<pre>ADDI x, y, 5</pre>',
      '<pre>LD   R1, y\nADDI R1, R1, 5\nLD   x, R1</pre>'
    ],
    answer: 0,
    why: 'Load y into a register, add the constant with the immediate form ADDI, then store the result into x.',
    wrong: {
      1: '5 is a constant, not a memory address. LD R2, 5 would read memory, and ADDI saves a register.',
      2: 'On RISC, arithmetic works only on registers and immediates. x and y are in memory and need LD/ST.',
      3: 'The last step must store R1 into x (ST x, R1). LD would read x instead of writing it.'
    },
    source: 'Lecture 26 p. 3'
  },
  {
    id: 'cd-09-12', block: '09', topic: 'IR-to-assembly mapping — branch and jump', skill: 'produce',
    type: 'mcq',
    prompt: 'With i in R1 and n in R2, the loop <code>while (i &lt; n) { ... }</code> has TAC <code>L1: if i &gt;= n goto L2</code>. Which instruction implements that line?',
    options: ['<code>BLT R1, R2, L2</code>', '<code>BGE R1, R2, L2</code>', '<code>J L2</code>', '<code>BGE R2, R1, L1</code>'],
    answer: 1,
    why: 'The loop test uses the inverted condition (i >= n) to branch out of the loop to L2: BGE R1, R2, L2.',
    wrong: {
      0: 'BLT exits when i < n, which is exactly when the loop should keep running.',
      2: 'J is unconditional, so it would always skip the loop.',
      3: 'The operands are swapped (this tests n >= i) and the target is L1 instead of the exit label L2.'
    },
    source: 'Lecture 26 p. 4'
  },
  {
    id: 'cd-09-13', block: '09', topic: 'Live range analysis', skill: 'produce',
    type: 'input',
    prompt: 'Block: <pre>1: x = 10\n2: a = 1\n3: b = 2\n4: c = 3\n5: s = a + b\n6: t = s * c\n7: r = t + x\n8: return r</pre>Write the set of variables live <b>after</b> statement 5 (comma-separated).',
    accept: ['s, c, x'],
    set: true,
    why: 'Working backwards: live-in(7) = {t, x}, so live-in(6) = {s, c, x}. That is live-out(5). a and b died at statement 5, their last use.',
    source: 'Lecture 26 p. 5'
  },
  {
    id: 'cd-09-14', block: '09', topic: 'Interference graph construction', skill: 'produce',
    type: 'input',
    prompt: 'Lecture 26 running example:<pre>1: x = 10\n2: a = 1\n3: b = 2\n4: c = 3\n5: s = a + b\n6: t = s * c\n7: r = t + x\n8: return r</pre>Build the interference graph: at each statement <code>v = …</code>, join v to every other variable that is live after that statement. How many edges does the graph have? Type a number.',
    accept: ['9'],
    why: 'x, a, b and c are all live after line 4, which gives 6 edges. s–x and s–c come from line 5 and t–x from line 6. Total 9; s is not joined to a or b.',
    source: 'Lecture 26 p. 5'
  },
  {
    id: 'cd-09-15', block: '09', topic: 'Graph coloring — k-colorability and register assignment', skill: 'explain',
    type: 'mcq',
    prompt: 'Lecture 26 running example:<pre>1: x = 10\n2: a = 1\n3: b = 2\n4: c = 3\n5: s = a + b\n6: t = s * c\n7: r = t + x\n8: return r</pre>After line 4 (<code>c = 3</code>), x, a, b and c are all live at the same time, so they are all joined to each other in the interference graph. With k = 3 registers, what follows?',
    options: [
      'The graph is 3-colourable, because each node has degree at most 5',
      'The graph is not 3-colourable, because x, a, b, c form a 4-clique, so one variable must be spilled',
      'k-colourability is decidable in linear time, so the compiler finds an exact answer',
      'Each variable needs its own register, so 7 registers are required'
    ],
    answer: 1,
    why: 'Four mutually joined nodes need four different colours. With only 3 registers, one value must be spilled to memory.',
    wrong: {
      0: 'Degree alone does not prove colourability. A clique of size 4 needs 4 colours.',
      2: 'k-colourability is NP-complete for k ≥ 3, which is why compilers use heuristics.',
      3: 'Variables whose live ranges do not overlap can share a register (e.g. s reuses a\'s). The minimum is 4, not 7.'
    },
    source: 'Lecture 26 p. 5'
  },
  {
    id: 'cd-09-16', block: '09', topic: 'Spill candidate selection', skill: 'explain',
    type: 'mcq',
    prompt: 'Which variable is the best spill candidate?',
    options: [
      'A variable used many times inside an inner loop',
      'A variable with few uses, a long live range and many interference edges',
      'A variable with degree 0',
      'The variable defined most recently'
    ],
    answer: 1,
    why: 'Spilling should cost the least (few uses means few extra loads/stores) and help the most (long range and high degree frees many neighbours).',
    wrong: {
      0: 'Every use in a loop becomes a memory load on every iteration. That is the most expensive choice.',
      2: 'A degree-0 node can always be coloured, so spilling it frees nothing.',
      3: 'How recently a variable was defined says nothing about its cost or benefit.'
    },
    source: 'Lecture 26 p. 5'
  },
  {
    id: 'cd-09-17', block: '09', topic: 'Bytecode virtual machine model', skill: 'recognize',
    type: 'mcq',
    prompt: 'In a stack-based VM, what does <code>PUSH 3; PUSH 4; ADD</code> leave?',
    options: ['3 and 4 on the stack', '7 on top of the stack', '7 stored in local slot 0', 'Nothing; ADD needs register operands'],
    answer: 1,
    why: 'ADD pops its two inputs (3, 4) and pushes the result 7. The operand stack holds the temporaries.',
    wrong: {
      0: 'ADD consumes (pops) both operands.',
      2: 'Only STORE writes a local slot, and no STORE was executed.',
      3: 'Stack-machine ADD has no operand fields. It works on the top of the stack.'
    },
    source: 'Lecture 26 p. 5'
  },
  {
    id: 'cd-09-18', block: '09', topic: 'Bytecode instruction set design', skill: 'recognize',
    type: 'mcq',
    prompt: 'In the course\'s small stack instruction set, each instruction has a <b>stack effect</b> written <code>(before → after)</code>: the values it takes off the top of the stack, then the values it puts back. For example ADD is <code>(a b → a+b)</code>. What is the stack effect of <code>LT</code> (less than)?',
    options: ['(a b → a+b)', '(a b → 1 if a &lt; b else 0)', '(a → ), jumps if a is 0', '( → n), pushes a constant'],
    answer: 1,
    why: 'Comparison instructions LT, LE, EQ, NE pop two values and push 1 or 0.',
    wrong: {
      0: 'That is the stack effect of ADD.',
      2: 'That is JZ, a control-flow instruction.',
      3: 'That is PUSH n.'
    },
    source: 'Lecture 26 p. 6'
  },
  {
    id: 'cd-09-19', block: '09', topic: 'IR-to-bytecode mapping', skill: 'produce',
    type: 'mcq',
    prompt: 'Which stack bytecode correctly implements the TAC <code>x = y - z</code>?',
    options: [
      '<pre>LOAD z\nLOAD y\nSUB\nSTORE x</pre>',
      '<pre>LOAD y\nLOAD z\nSUB\nSTORE x</pre>',
      '<pre>SUB y, z\nSTORE x</pre>',
      '<pre>LOAD y\nLOAD z\nSTORE x\nSUB</pre>'
    ],
    answer: 1,
    why: 'Push the operands left to right, apply the operation, store the result: LOAD y; LOAD z; SUB; STORE x.',
    wrong: {
      0: 'The operands are pushed in the wrong order, so SUB computes z − y.',
      2: 'Stack-machine SUB has no operand fields. Operands must be pushed first.',
      3: 'STORE runs before SUB, so it would store z into x.'
    },
    source: 'Lecture 26 p. 6'
  }
);
