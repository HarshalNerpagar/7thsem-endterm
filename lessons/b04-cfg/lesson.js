(() => {
  "use strict";

  // Block 04 · CFG, ambiguity and PDA. Built fresh from blueprint.md (same folder).
  // Authoring rules: research/ux-council/unified-spec.md §8 (is-focus / is-evidence /
  // is-done / is-clash / is-hidden, no inline style, captions ≤ 2 sentences).
  // Stack convention: top at the RIGHT, as in the instructor's own LL(1)/LR traces.
  // Every derivation, tree count, CNF result and PDA trace was checked by script (see blueprint.md).

  const board = (content) => '<div class="study-diagram">' + content + '</div>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((p) => '<div>' + p + '</div>').join('') + '</div>';
  const span = (cls, text) => '<span class="' + cls + '">' + text + '</span>';
  const code = (text, cls) => cls ? '<code class="' + cls + '">' + text + '</code>' : '<code>' + text + '</code>';
  const tiles = (symbols, marks = {}) => '<div class="study-tiles">' + symbols.split(' ').map((s, i) =>
    '<span' + (marks[i] ? ' class="' + marks[i] + '"' : '') + '>' + s + '</span>').join('') + '</div>';
  const flow = (items) => '<div class="study-flow">' + items.map(([text, cls]) =>
    '<span' + (cls ? ' class="' + cls + '"' : '') + '>' + text + '</span>').join('') + '</div>';
  const td = (c, tag = 'td') => Array.isArray(c) ? '<' + tag + ' class="' + c[1] + '">' + c[0] + '</' + tag + '>'
    : '<' + tag + '>' + c + '</' + tag + '>';
  const table = (headers, rows, cls) => '<table' + (cls ? ' class="' + cls + '"' : '') + '><thead><tr>' +
    headers.map((h) => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(([head, ...cells]) => '<tr>' + td(head, 'th') + cells.map((c) => td(c)).join('') + '</tr>').join('') +
    '</tbody></table>';
  const callout = (kind, labelText, html) =>
    '<div class="callout callout--' + kind + '"><p class="callout-label">' + labelText + '</p>' + html + '</div>';
  const examCard = ({ question, recipe, layout, traps }) => side(
    callout('exam', 'Exam card', '<p>' + question + '</p><ol>' + recipe.map((r) => '<li>' + r + '</li>').join('') +
      '</ol><p class="is-focus"><strong>Answer layout.</strong> ' + layout + '</p>'),
    callout('trap', 'Top traps', '<ul>' + traps.map((t) => '<li>' + t + '</li>').join('') + '</ul>'),
  );
  // A derivation as rows: [[form, cls?, note?], ...]; the first row has no ⇒.
  const deriv = (rows, title = 'Derivation') => table(['#', title, 'Rule used'],
    rows.map(([form, cls, why], i) => [String(i), [(i ? '⇒ ' : '') + form, cls || ''], why || (i ? '' : 'start symbol')]));
  const ids = (rows, start = 0) => table(['Move', '(state, unread input, stack) · stack top at right', 'Transition used'],
    rows.map(([id, cls, why], i) => [String(start + i), [(start + i ? '⊢ ' : '') + id, cls || ''], why]));

  // ---------- parse trees (SVG, currentColor only; a label "X|is-focus" carries a class) ----------
  const fmt = (n) => Math.round(n * 10) / 10;
  const tree = (spec, { aria, dx = 44, dy = 50 }) => {
    let leaf = 0;
    const nodes = [];
    const lay = (n, depth) => {
      const isLeaf = typeof n === 'string';
      const [lab, cls] = (isLeaf ? n : n[0]).split('|');
      const kids = isLeaf ? [] : n.slice(1).map((c) => lay(c, depth + 1));
      const x = isLeaf ? 28 + dx * leaf++ : (kids[0].x + kids[kids.length - 1].x) / 2;
      const node = { lab, cls, x, y: 24 + depth * dy, kids, isLeaf };
      nodes.push(node);
      return node;
    };
    lay(spec, 0);
    const w = 28 * 2 + dx * (leaf - 1), h = Math.max(...nodes.map((n) => n.y)) + 26;
    const out = [];
    for (const n of nodes) {
      for (const k of n.kids) {
        out.push('<line x1="' + fmt(n.x) + '" y1="' + fmt(n.y + 11) + '" x2="' + fmt(k.x) + '" y2="' + fmt(k.y - 13) +
          '" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>');
      }
    }
    for (const n of nodes) {
      out.push('<text x="' + fmt(n.x) + '" y="' + fmt(n.y + 6) + '" text-anchor="middle" font-size="18"' +
        (n.isLeaf ? ' font-weight="700"' : '') + ' fill="currentColor"' + (n.cls ? ' class="' + n.cls + '"' : '') + '>' + n.lab + '</text>');
    }
    return '<svg viewBox="0 0 ' + fmt(w) + ' ' + fmt(h) + '" width="' + fmt(w) + '" role="img" aria-label="' + aria +
      '" font-family="ui-monospace, Menlo, monospace">' + out.join('') + '</svg>';
  };

  // ---------- automaton drawing (copied from the Block 02 lesson; SVG, currentColor only) ----------
  const norm = ([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
  const head = ([tx, ty], [dx, dy]) => {
    const [ux, uy] = norm([dx, dy]);
    const [nx, ny] = [-uy, ux];
    const bx = tx - ux * 10, by = ty - uy * 10;
    return '<path d="M' + fmt(tx) + ' ' + fmt(ty) + ' L' + fmt(bx + nx * 4.5) + ' ' + fmt(by + ny * 4.5) + ' L' +
      fmt(bx - nx * 4.5) + ' ' + fmt(by - ny * 4.5) + ' Z" fill="currentColor" stroke="none"/>';
  };
  const text = (x, y, value, size = 15) => '<text x="' + fmt(x) + '" y="' + fmt(y + size * 0.35) +
    '" text-anchor="middle" font-size="' + size + '" fill="currentColor" stroke="none">' + value + '</text>';
  const fa = ({ w, h, r = 22, states, edges, start, mark = {}, aria }) => {
    const out = [];
    const cls = (key) => mark[key] ? ' class="' + mark[key] + '"' : '';
    for (const [src, dst, lab, o = {}] of edges) {
      const [px, py] = states[src], [qx, qy] = states[dst];
      let path, tip, dir, lx, ly;
      if (src === dst) {
        const a = (o.loop ?? -90) * Math.PI / 180;
        const at = (t, d) => [px + Math.cos(t) * d, py + Math.sin(t) * d];
        const s = at(a - 0.5, r), t = at(a + 0.5, r), c1 = at(a - 0.42, r + 40), c2 = at(a + 0.42, r + 40);
        path = 'M' + fmt(s[0]) + ' ' + fmt(s[1]) + ' C' + fmt(c1[0]) + ' ' + fmt(c1[1]) + ' ' + fmt(c2[0]) + ' ' +
          fmt(c2[1]) + ' ' + fmt(t[0]) + ' ' + fmt(t[1]);
        tip = t; dir = [t[0] - c2[0], t[1] - c2[1]];
        [lx, ly] = at(a, r + 52);
      } else {
        const [ux, uy] = norm([qx - px, qy - py]);
        const [rx, ry] = [-uy, ux];
        const bend = o.bend || 0;
        const mid = [(px + qx) / 2, (py + qy) / 2];
        const ctrl = [mid[0] + rx * bend, mid[1] + ry * bend];
        const sd = norm([ctrl[0] - px, ctrl[1] - py]), td2 = norm([ctrl[0] - qx, ctrl[1] - qy]);
        const s = [px + sd[0] * r, py + sd[1] * r];
        const t = [qx + td2[0] * (r + 1), qy + td2[1] * (r + 1)];
        path = 'M' + fmt(s[0]) + ' ' + fmt(s[1]) + ' Q' + fmt(ctrl[0]) + ' ' + fmt(ctrl[1]) + ' ' + fmt(t[0]) + ' ' + fmt(t[1]);
        tip = t; dir = [t[0] - ctrl[0], t[1] - ctrl[1]];
        const bm = [0.25 * s[0] + 0.5 * ctrl[0] + 0.25 * t[0], 0.25 * s[1] + 0.5 * ctrl[1] + 0.25 * t[1]];
        const sgn = bend ? Math.sign(bend) : -1;
        lx = bm[0] + rx * sgn * 14; ly = bm[1] + ry * sgn * 14;
      }
      out.push('<g' + cls(src + '>' + dst) + '><path d="' + path + '" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
        head(tip, dir) + text(lx + (o.dx || 0), ly + (o.dy || 0), lab, 14) + '</g>');
    }
    if (start) {
      const [name, deg] = start;
      const [x, y] = states[name];
      const a = deg * Math.PI / 180;
      const from = [x + Math.cos(a) * (r + 30), y + Math.sin(a) * (r + 30)];
      const to = [x + Math.cos(a) * (r + 1), y + Math.sin(a) * (r + 1)];
      out.push('<g><path d="M' + fmt(from[0]) + ' ' + fmt(from[1]) + ' L' + fmt(to[0]) + ' ' + fmt(to[1]) +
        '" stroke="currentColor" stroke-width="1.8"/>' + head(to, [to[0] - from[0], to[1] - from[1]]) + '</g>');
    }
    for (const [name, [x, y, acc]] of Object.entries(states)) {
      out.push('<g' + cls(name) + '><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="currentColor" stroke-width="2"/>' +
        (acc ? '<circle cx="' + x + '" cy="' + y + '" r="' + (r - 4.5) + '" fill="none" stroke="currentColor" stroke-width="1.6"/>' : '') +
        text(x, y, name, 15) + '</g>');
    }
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" role="img" aria-label="' + aria +
      '" font-family="ui-monospace, Menlo, monospace">' + out.join('') + '</svg>';
  };

  // aⁿbⁿ PDA (Lecture 09 ex. 3 machine, drawn in the Notebook §2.7 δ-notation). Labels write the push top-first.
  const anbnPda = (mark = {}, emptyMode = false) => fa({
    w: 560, h: 190, r: 24,
    states: { q0: [70, 120, false], q1: [280, 120, false], q2: [490, 120, !emptyMode] },
    edges: emptyMode
      ? [['q0', 'q0', 'a, Z0 / aZ0 · a, a / aa'], ['q0', 'q1', 'b, a / ε'], ['q1', 'q1', 'b, a / ε · ε, Z0 / ε']]
      : [['q0', 'q0', 'a, Z0 / aZ0 · a, a / aa'], ['q0', 'q1', 'b, a / ε'], ['q1', 'q1', 'b, a / ε'], ['q1', 'q2', 'ε, Z0 / Z0']],
    start: ['q0', 180], mark,
    aria: emptyMode
      ? 'Empty-stack PDA for a^n b^n: q0 pushes an a for each a, q0 goes to q1 on b popping an a, q1 pops an a per b and finally pops Z0 by epsilon.'
      : 'Final-state PDA for a^n b^n: q0 pushes an a for each a, q0 to q1 on b popping an a, q1 pops an a per b, q1 to accepting q2 by epsilon when Z0 is on top.',
  });
  const q3Pda = (mark = {}) => fa({
    w: 430, h: 170, r: 26, states: { q: [80, 120, false] }, edges: [['q', 'q', '']], start: ['q', 180], mark,
    aria: 'One-state PDA q for Contest 1 Q3, with a self-loop carrying all four moves.',
  }).replace('</svg>', text(270, 40, 'ε, S / (S)S', 16) + text(270, 70, 'ε, S / ()', 16) + text(270, 100, '(, ( / ε', 16) +
    text(270, 130, '), ) / ε', 16) + text(270, 160, 'all four on the loop at q', 12) + '</svg>');

  // ---------- trees used more than once ----------
  const aabTree = (m = {}) => tree(['S' + (m.S || ''), ['X' + (m.X || ''), ['X' + (m.X1 || ''), 'a'], ['X' + (m.X2 || ''), 'a']],
    ['Y' + (m.Y || ''), 'b' + (m.b || '')]], { aria: 'Parse tree of aab: S has children X and Y; X has two X children, each deriving a; Y derives b.' });
  const treeLeft = (m = '') => tree(['S', ['X', ['X' + m, ['X', 'a'], ['X', 'a']], ['X', 'a']], ['Y', 'b']],
    { aria: 'Tree 1 for aaab: the left X child splits again, grouping (aa)a.' });
  const treeRight = (m = '') => tree(['S', ['X', ['X', 'a'], ['X' + m, ['X', 'a'], ['X', 'a']]], ['Y', 'b']],
    { aria: 'Tree 2 for aaab: the right X child splits again, grouping a(aa).' });

  const q1Keep = '<p><strong>Contest 1 Q1 grammar</strong> · <code>S → XY</code> · <code>X → XX | a</code> · <code>Y → YY | b</code></p>';
  const etfKeep = '<p><strong>Unambiguous expression grammar</strong> (Lecture 13 p. 43) · <code>E → E + T | T</code> · <code>T → T * F | F</code> · <code>F → ( E ) | id</code></p>';
  const anbnKeep = '<p><strong>PDA for aⁿbⁿ, n ≥ 1</strong> · <code>a, Z0 / aZ0</code> · <code>a, a / aa</code> · <code>b, a / ε</code> (q0→q1, then q1 loop) · <code>ε, Z0 / Z0</code> (q1→q2, accepting) · label = read, pop / push, top written first</p>';
  const q3Keep = '<p><strong>Contest 1 Q3</strong> · <code>S → (S)S | ()</code> · PDA moves <code>ε, S / (S)S</code> · <code>ε, S / ()</code> · <code>(, ( / ε</code> · <code>), ) / ε</code> · start stack <code>S</code> · accept by empty stack</p>';

  window.courseLesson = {
    title: "CFG, ambiguity and PDA",
    intro: "Start from one rewriting rule and end by answering Contest 1 Q1 (prove a grammar ambiguous, 5 marks) and Q3 (build a PDA from a grammar, 4 marks) in full. Derivations, parse trees, ambiguity and its fixes, left recursion, CNF, statement grammars and the PDA are built one move at a time.",
    sources: [
      { name: "TOC & Compiler Design Syllabus 2026(1).md", detail: "Lines 35–48: CFG definition, start symbol and language, leftmost and rightmost derivation, parse trees, ambiguity and its sources, CNF, toy grammar sketch; PDA model, acceptance by final state and empty stack, CFG–PDA equivalence, grammars for assignment, arithmetic, Boolean and control-flow statements, toy grammar consolidation. Lines 53–55: direct and indirect left recursion, elimination, left factoring." },
      { name: "CD Contest 1 Subjective_2023.pdf · Q1 and Q3", detail: "p. 1: Q1 “Prove that the following grammar is ambiguous: S→XY, X→XX | a, Y→YY | b” (5 marks). Q3 “Construct a Pushdown Automaton (PDA) that accepts the language generated by the given context-free grammar (CFG). S→(S) S | ()” (4 marks)." },
      { name: "Lecture 08 - Lecture_12.png (handwritten)", detail: "“Q. Convert into CNF”: Example 1 S → A | bb, A → B | b, B → S | a (unit chains); Example 2 S → aSa | bSb | a | b | aa | bb; Λ-removal exercise list (exercise 1: S → aX | bX, X → a | b | Λ); “Revisiting: CFG examples” such as aⁿbaⁿ." },
      { name: "Lecture 09 - PDA.png (handwritten)", detail: "“Every CFG has an equivalent PUSHDOWN AUTOMATA”; Γ = stack alphabet, Σ = tape alphabet; START, READ, PUSH, POP, ACCEPT, REJECT flowcharts; the aⁿbⁿ machine; HOMEWORK aⁿbᵐaᵐbⁿ and aⁿb²ⁿ." },
      { name: "Lecture 11 - Lec16.pptx.pdf", detail: "p. 3 “Disambiguating the Dangling Else”: the matchedstmt / unmatchedstmt rewrite, the “else goes to the nearest if” convention and explicit delimiters." },
      { name: "Lecture 13 - Lecture19.pdf", detail: "p. 43: ambiguous E → E+E | E*E | (E) | id and its unambiguous E/T/F version." },
      { name: "Lecture 10 - Lecture 15.pptx.pdf", detail: "p. 1 top-down parsing finds a leftmost derivation; p. 3 eliminate left recursion, then left factor; p. 25 a left-recursive, non-left-factored or ambiguous grammar cannot be LL(1)." },
      { name: "Lecture 15 - Lec22_Lex_and_Yacc.pptx.pdf", detail: "pp. 11–12: BNF, terminals are tokens from lex, and ambiguity shows up as shift-reduce / reduce-reduce conflicts fixed by %left / %right; p. 18 the MiniLang grammar for statements and expressions." },
      { name: "The Compiler Notebook.html §§2.2–2.11", detail: "CFG 4-tuple, derivations, parse trees, ambiguity, CNF, the PDA 7-tuple, IDs (written there with the stack top on the LEFT), acceptance modes, the one-state CFG → PDA construction, left recursion (§2.10) and left factoring (§2.11)." },
      { name: "research/teacher-style.md §§4, 8", detail: "Her own LL(1) and LR traces write the stack top on the right (for example $E′T); this lesson writes PDA IDs the same way." },
    ],
    chapters: [
      { title: "By the end: Contest 1 Q1 and Q3", time: 0, step: 1 },
      { title: "A grammar is a set of replacement rules", time: 47.2, step: 3 },
      { title: "Leftmost and rightmost derivations", time: 136.0, step: 7 },
      { title: "Parse trees", time: 195.7, step: 11 },
      { title: "Ambiguity: Contest 1 Q1", time: 242.3, step: 14 },
      { title: "Removing ambiguity", time: 347.9, step: 21 },
      { title: "Left recursion and left factoring", time: 436.7, step: 27 },
      { title: "Simplify, then Chomsky Normal Form", time: 499.9, step: 32 },
      { title: "Grammars for real statements", time: 570.6, step: 38 },
      { title: "PDA: an NFA plus a stack", time: 602.0, step: 42 },
      { title: "Final state vs empty stack", time: 680.0, step: 46 },
      { title: "CFG → PDA: Contest 1 Q3", time: 722.1, step: 48 },
      { title: "What to write in the exam", time: 807.1, step: 54 },
    ],
    steps: [
      // ---------- 1 · hook and recap ----------
      {
        title: "The two questions you will solve",
        keep: '',
        board: board(side(
          '<p class="is-focus">1. Prove that the following grammar is ambiguous:<br><code>S → XY</code><br><code>X → XX | a</code><br><code>Y → YY | b</code> <strong>(5 Marks)</strong></p>',
          '<p class="is-evidence">3. Construct a Pushdown Automaton (PDA) that accepts the language generated by the given context-free grammar (CFG).<br><code>S → (S) S | ()</code> <strong>(4 Marks)</strong></p>') +
          '<p>Contest 1 · Sep 2026 · 25 minutes · 15 marks: these two questions were 9 of them.</p>'),
        caption: "These are " + span('is-focus', "Contest 1 Q1") + " and " + span('is-evidence', "Q3") + ", worth 9 of 15 marks. By step 53 you will write both answers in full, starting from one rewriting rule.",
        more: "Every word in these questions (grammar, ambiguous, PDA, context-free) is explained from zero in the next steps.",
      },
      {
        title: "Recap: why a regex is not enough",
        board: board(table(['From earlier blocks', 'Meaning'], [
          ['string, ε', 'a row of symbols; ε is the empty row'],
          ['DFA', 'a fixed number of states, no extra memory'],
          [['aⁿbⁿ = ab, aabb, aaabbb, …', 'is-focus'], 'the b count must equal the a count'],
        ]) + tiles('a a a b b b', { 0: 'is-evidence', 1: 'is-evidence', 2: 'is-evidence' }) +
          '<p>Can a DFA check this for every n? ' + span('is-hidden', 'No: it would need unbounded memory') + '</p>'),
        caption: "Matching " + span('is-evidence', "the a's against the b's") + " needs a count with no upper limit. A DFA has only finitely many states, so " + span('is-focus', "aⁿbⁿ") + " needs a stronger tool: a grammar, and a machine with a stack.",
        more: "The same problem appears in code: brackets inside brackets and if inside if. The parser, phase 2 of the compiler, uses a context-free grammar for exactly this reason.",
        predict: {
          prompt: "Can any DFA accept exactly aⁿbⁿ (n ≥ 1) for every n?",
          options: ["No: it has finitely many states, so it cannot count without limit", "Yes, with one state per a", "Yes, if it has a dead state", "Only an NFA can"],
          correct: 0,
          explain: "A DFA with k states cannot tell aᵏ⁺¹ from some shorter run of a's, so it cannot match every count. A stack fixes that.",
          wrong: { 1: "One state per a needs infinitely many states for every n; a DFA must be finite.", 2: "A dead state only rejects bad prefixes; it adds no memory for counting.", 3: "An NFA has exactly the power of a DFA (Block 02), so it cannot count either." },
        },
      },
      // ---------- 2 · grammar = replacement rules ----------
      {
        title: "A grammar is a set of replacement rules",
        board: board(side(
          '<p>Rule: ' + code('S → aSb | ab', 'is-evidence') + '</p><p>“S may be replaced by aSb, or by ab.” The bar | means “or”.</p>',
          deriv([['S'], ['ab', '', 'S → ab']], 'Shortest') + deriv([['S'], ['aSb', '', 'S → aSb'], ['aabb', '', 'S → ab']], 'Next') +
          deriv([['S'], ['aSb', '', 'S → aSb'], ['aaSbb', '', 'S → aSb'], ['aaabbb', 'is-hidden is-focus', 'S → ab']], 'Third'))),
        caption: "Each " + span('is-evidence', "S → aSb") + " wraps one more a…b around the middle, and S → ab ends the work. The third string adds one more wrap before ending: " + span('is-focus', "a three-a string") + ".",
        more: "Analogy: a grammar is a recipe book, and using it to build one string is cooking one dish. The instructor's “Revisiting: CFG examples” (Lecture 08) use this outside-in pattern: aⁿbaⁿ is S → aSa | aba.",
        predict: {
          prompt: "Type the string the third derivation produces (no spaces needed).",
          answer: ["aaabbb"],
          explain: "S ⇒ aSb ⇒ aaSbb ⇒ aaabbb: two wraps, then S → ab in the middle.",
          wrong: { aabb: "That is the second string; the third derivation uses S → aSb twice before S → ab.", aaabb: "Every wrap adds one a and one b, so the counts stay equal." },
        },
      },
      {
        title: "The four parts: G = (V, T, P, S)",
        keep: q1Keep,
        board: board(table(['Part', 'Meaning', 'In the Contest 1 Q1 grammar'], [
          ['V (or N)', 'non-terminals: placeholders still to be replaced', code('{ S, X, Y }')],
          ['T (or Σ)', 'terminals: real symbols of the final string (tokens)', code('{ a, b }')],
          ['P', 'productions A → α, one non-terminal on the left', [span('is-hidden', '5: S → XY, X → XX, X → a, Y → YY, Y → b'), 'is-focus']],
          ['S', 'the start symbol, where every derivation begins', code('S')],
        ])),
        caption: "Each " + span('is-evidence', "bar |") + " separates two productions with the same left side. So " + span('is-focus', "P") + " lists every alternative separately, and the left side is always one non-terminal: that is what context-free means.",
        more: "Non-terminals are the blanks on a form; terminals are the ink you finally write. The instructor's handwritten CNF notes (Cohen) write the empty string as Λ; the slides write ε.",
        predict: {
          prompt: "How many productions does the Contest 1 Q1 grammar have? Type a number.",
          answer: ["5", "five"],
          explain: "S → XY (1), X → XX and X → a (2), Y → YY and Y → b (2): five in all.",
          wrong: { 3: "That counts lines, not productions; each | starts another production.", 6: "There are only two alternatives for X and two for Y." },
        },
      },
      {
        title: "The language of a grammar",
        board: board(side(
          table(['Word', 'Meaning', 'Example'], [
            ['sentential form', 'anything reachable from S, non-terminals allowed', code('XXY')],
            ['sentence', 'a sentential form with terminals only', code('aab')],
            [['L(G)', 'is-focus'], 'every sentence: { w ∈ T* | S ⇒* w }', code('a⁺b⁺')],
          ]),
          '<p>Strings in L(G): ' + code('ab') + ', ' + code('aab') + ', ' + code('abbb') + ', ' + span('is-hidden', 'aabbb') + ', …</p><p class="is-evidence">X makes one or more a, Y one or more b, and S puts them in that order.</p>')),
        caption: "Because " + span('is-evidence', "X gives only a's and Y only b's") + ", every sentence is a block of a's followed by a block of b's. So " + span('is-focus', "L(G) = a⁺b⁺") + ": at least one a, then at least one b.",
        predict: {
          prompt: "Which string is in L(G) for S → XY, X → XX | a, Y → YY | b?",
          options: ["aabbb", "ba", "abab", "aXb"],
          correct: 0,
          explain: "aabbb is two a's then three b's, which X and Y can make.",
          wrong: { 1: "S → XY puts X's a's first; no rule can put b before a.", 2: "After the b block starts, no rule can produce another a.", 3: "aXb still contains the non-terminal X: it is a sentential form, not a sentence." },
        },
      },
      {
        title: "Exam card: what a CFG is",
        board: board(examCard({
          question: "Likely forms: “Define a CFG and identify V, T, P, S” or “Write a CFG for aⁿbⁿ (n ≥ 1)” (Lecture 08–09 homework style).",
          recipe: ["Write G = (V, T, P, S).", "List V and T as sets.", "Split every | into its own production.", "State the start symbol.", "For aⁿbⁿ-type languages, build outside-in: S → aSb | ab."],
          layout: "The 4-tuple, then the numbered productions, then L(G) in set notation.",
          traps: ["Counting lines instead of productions.", "Putting a non-terminal in L(G).", "Calling aⁿbⁿcⁿ context-free: one stack cannot compare three counts."],
        })),
        caption: "A CFG is " + span('is-evidence', "four parts") + " with one non-terminal on every left side. " + span('is-focus', "Write the 4-tuple, the productions and L(G)") + " as sets.",
      },
      // ---------- 3 · leftmost and rightmost derivations ----------
      {
        title: "One step at a time: the leftmost choice",
        board: board(side(
          deriv([['S'], ['XY', '', 'S → XY'], [span('is-evidence', 'X') + 'XY', '', 'X → XX'], [span('is-hidden', 'aXY'), 'is-focus', 'X → a']], 'Leftmost derivation of aab'),
          '<p>Target string: ' + code('aab') + '</p><p>⇒ means “derives in one step”: replace exactly one non-terminal.</p>')),
        caption: "In XXY the " + span('is-evidence', "leftmost non-terminal is the first X") + ". A leftmost derivation always replaces that one, so X → a turns XXY into " + span('is-focus', "the next form") + ".",
        predict: {
          prompt: "Leftmost derivation of aab: type the form after XXY when the first X becomes a.",
          answer: ["aXY"],
          explain: "Only the leftmost X is replaced: XXY ⇒ aXY.",
          wrong: { xaY: "That replaced the second X; a leftmost step must replace the first one.", aaY: "One step replaces exactly one non-terminal." },
        },
      },
      {
        title: "The complete leftmost derivation",
        board: board(deriv([['S'], ['XY', '', 'S → XY'], ['XXY', '', 'X → XX'], ['aXY', '', 'X → a'], ['aaY', '', 'X → a'], ['aab', 'is-focus', 'Y → b']], 'S ⇒lm … ⇒lm aab')),
        caption: "Every row replaces " + span('is-evidence', "the first non-terminal from the left") + ". After five steps no non-terminal is left, so " + span('is-focus', "aab") + " is a sentence of the grammar.",
        more: "Written on one line: S ⇒lm XY ⇒lm XXY ⇒lm aXY ⇒lm aaY ⇒lm aab. Underline the replaced symbol in each form on paper; it shows the examiner you know which one is leftmost.",
      },
      {
        title: "The rightmost derivation of the same string",
        board: board(side(
          deriv([['S'], ['XY', '', 'S → XY'], [span('is-hidden', 'Xb'), 'is-focus', 'Y → b'], ['XXb', '', 'X → XX'], ['Xab', '', 'X → a'], ['aab', '', 'X → a']], 'S ⇒rm … ⇒rm aab'),
          '<p class="is-evidence">Rightmost: always replace the last non-terminal.</p>')),
        caption: "In XY the " + span('is-evidence', "rightmost non-terminal is Y") + ", so a rightmost derivation expands it first. Y → b gives " + span('is-focus', "the second form") + ", and the X part is finished last.",
        predict: {
          prompt: "Rightmost derivation of aab. What comes right after S ⇒ XY?",
          options: ["Xb", "XXY", "aY", "ab"],
          correct: 0,
          explain: "Y is the rightmost non-terminal, and Y → b is the only way to end with a single b.",
          wrong: { 1: "XXY expands X, the leftmost non-terminal; that is the leftmost derivation's step.", 2: "aY replaces X first, which is a leftmost choice.", 3: "ab would need two replacements in one step, and X must still make aa." },
        },
      },
      {
        title: "Exam card: leftmost and rightmost",
        board: board(examCard({
          question: "Likely form: “For the string w, give a leftmost and a rightmost derivation” (2–3 marks).",
          recipe: ["Number each row; write ⇒lm or ⇒rm.", "LMD: replace the first non-terminal each time.", "RMD: replace the last non-terminal each time.", "Name the rule used beside each row."],
          layout: "Two columns or two chains, one rule per ⇒, ending in the exact string w.",
          traps: ["Replacing two non-terminals in one step.", "Mixing left and right choices in one chain.", "Forgetting: LL parsers trace an LMD; LR parsers trace an RMD in reverse."],
        })),
        caption: "The two derivations differ only in " + span('is-evidence', "which non-terminal is replaced") + ". " + span('is-focus', "Top-down (LL) builds the leftmost one; bottom-up (LR) builds the rightmost one in reverse") + ".",
      },
      // ---------- 4 · parse trees ----------
      {
        title: "Grow the parse tree",
        board: board(side(aabTree({ X: '|is-focus' }),
          '<p>Root = start symbol ' + code('S') + '.</p><p class="is-evidence">Children of a node = the right side of the rule used, in order.</p><p>Leaves read left to right = the yield ' + code('aab') + '.</p>')),
        caption: "The rule " + span('is-evidence', "X → XX") + " gives the node " + span('is-focus', "X") + " two X children, side by side. Reading the leaves left to right gives aab, the string we derived.",
        more: "A parse tree is the picture of a derivation. Inner nodes are non-terminals; leaves are terminals (or ε).",
      },
      {
        title: "Both derivations give the same tree",
        board: board(side(aabTree({ S: '|is-focus' }),
          table(['Derivation', 'Order of replacement'], [['LMD', 'X, then X, then X, then Y'], ['RMD', 'Y, then X, then X, then X']]) +
          '<p class="is-evidence">Same rules, same places, different order.</p><p>Proof of ambiguity? ' + span('is-hidden', 'No') + '</p>')),
        caption: "The LMD and RMD of aab use " + span('is-evidence', "the same rules at the same nodes") + ", only in a different order. A tree forgets the order, so " + span('is-focus', "both give this one tree") + ".",
        predict: {
          prompt: "aab has a leftmost and a rightmost derivation that look different. Does that prove the grammar is ambiguous?",
          options: ["No: both build the same parse tree", "Yes: two different derivations", "Yes, because the rightmost starts with Y", "Only if the string is longer than three symbols"],
          correct: 0,
          explain: "Ambiguity needs two different trees (or two different leftmost derivations). An LMD and an RMD of one tree are the same structure.",
          wrong: { 1: "Every string with two non-terminals in a form has an LMD and an RMD; that says nothing about ambiguity.", 2: "Starting with Y only changes the order, not the tree.", 3: "Length is not the test; the number of distinct trees is." },
        },
      },
      {
        title: "Exam card: parse trees",
        board: board(examCard({
          question: "Likely form: “Draw the parse tree for w” (1–2 marks, often with the LMD/RMD).",
          recipe: ["Root = start symbol.", "Expand a node with the children of its rule, left to right.", "Leaves are terminals or ε.", "Check that the yield spells w."],
          layout: "A tree with straight edges; under it, write “yield = w”.",
          traps: ["Children in the wrong order.", "A terminal with children.", "Treating LMD vs RMD of one tree as two trees."],
        })),
        caption: "A tree records " + span('is-evidence', "which rule was used at each node") + ", not the order. " + span('is-focus', "Root S, children in order, check the yield") + ".",
      },
      // ---------- 5 · ambiguity: Contest 1 Q1 ----------
      {
        title: "Why ambiguity matters",
        keep: '<p><strong>Ambiguous expression grammar</strong> (Lecture 13 p. 43) · <code>E → E + E | E * E | ( E ) | id</code></p>',
        board: board(side(
          tree(['E', ['E', 'id'], '+', ['E|is-evidence', ['E', 'id'], '*', ['E', 'id']]], { aria: 'Tree A: plus at the root, star below: id + (id * id).' }) + '<p>2 + (3 × 4) = <strong>14</strong></p>',
          tree(['E', ['E|is-focus', ['E', 'id'], '+', ['E', 'id']], '*', ['E', 'id']], { aria: 'Tree B: star at the root, plus below: (id + id) * id.' }) + '<p>(2 + 3) × 4 = <strong>20</strong></p>')),
        caption: "With id = 2, 3, 4, the " + span('is-evidence', "tree with * below") + " computes 14. The " + span('is-focus', "tree with + below") + " computes 20: one string, two meanings, and a compiler must never guess.",
        more: "Analogy: “I saw the man with the telescope.” One sentence, two readings. In Yacc an ambiguous grammar shows up as shift-reduce or reduce-reduce conflicts (Lex & Yacc guide p. 12).",
      },
      {
        title: "Definition, and choosing the witness",
        keep: q1Keep,
        board: board(side(
          callout('exam', 'Definition', '<p>G is <strong>ambiguous</strong> if some one string has two different parse trees. Equivalently: two different leftmost derivations, or two different rightmost derivations.</p>'),
          table(['Witness', 'Trees'], [['ab', '1'], ['aab', '1'], [['aaab', 'is-focus'], span('is-hidden', '2')]]) +
          '<p class="is-evidence">X → XX must be used twice so the three X\'s can group two ways.</p>')),
        caption: "Ambiguity needs " + span('is-evidence', "three X's") + ", so XX can group as (XX)X or X(XX). The shortest such string is " + span('is-focus', "aaab") + ": two trees for one string.",
        predict: {
          prompt: "Which string proves the Contest 1 Q1 grammar ambiguous?",
          options: ["aaab", "aab", "ab", "abab"],
          correct: 0,
          explain: "aaab needs three X's. Two X's (aab) can only be grouped one way.",
          wrong: { 1: "aab uses X → XX once; two X's have only one grouping, so it has one tree.", 2: "ab uses no X → XX at all: one tree.", 3: "abab is not in L(G) = a⁺b⁺, so it has no tree." },
        },
      },
      {
        title: "Leftmost derivation 1: split the left X again",
        board: board(deriv([['S'], ['XY', '', 'S → XY'], ['XXY', '', 'X → XX'], [span('is-focus', 'XX') + 'XY', '', 'X → XX on the first X'], ['aXXY', '', 'X → a'], ['aaXY', '', 'X → a'], ['aaaY', '', 'X → a'], ['aaab', 'is-evidence', 'Y → b']], 'LMD 1 of aaab')),
        caption: "At row 3 the " + span('is-focus', "first X splits again") + ", so the first two a's form one group. Every row is still leftmost, and the chain ends in " + span('is-evidence', "aaab") + ".",
      },
      {
        title: "Leftmost derivation 2: end the left X early",
        board: board(side(
          deriv([['S'], ['XY', '', 'S → XY'], ['XXY', '', 'X → XX'], [span('is-evidence', 'a') + 'XY', '', 'X → a on the first X'], [span('is-hidden', 'aXXY'), 'is-focus', 'X → XX on the leftmost X'], ['aaXY', '', 'X → a'], ['aaaY', '', 'X → a'], ['aaab', '', 'Y → b']], 'LMD 2 of aaab'),
          '<p>LMD 1 row 3: <code>XXXY</code></p><p>LMD 2 row 3: <code>aXY</code></p><p>They first differ at row 3.</p>')),
        caption: "Here " + span('is-evidence', "the first X becomes a at once") + ", so the leftmost non-terminal is now the second X. It splits with X → XX, giving " + span('is-focus', "row 4") + ".",
        predict: {
          prompt: "LMD 2: after aXY, the leftmost X uses X → XX. Type row 4.",
          answer: ["aXXY"],
          explain: "aXY ⇒ aXXY: the X after the a splits into two X's, so the last two a's will group together.",
          wrong: { aaY: "That uses X → a; this derivation splits the X so that three a's appear.", XXXY: "That is LMD 1's row 3; in LMD 2 the first X has already become a." },
        },
      },
      {
        title: "The two trees, side by side",
        board: board(side(treeLeft('|is-focus') + '<p>Tree 1: (aa)a · yield <code class="is-evidence">aaab</code></p>',
          treeRight() + '<p>Tree 2: a(aa) · yield <code>aaab</code></p>')),
        caption: "Both trees have " + span('is-evidence', "the same yield, aaab") + ". In tree 1 the " + span('is-focus', "left X child splits") + "; in tree 2 the right one does, so the trees differ.",
        more: "Lay the same leaves a a a b under both trees, as in the film. Same leaves, different branches above them: that is exactly what ambiguity means.",
      },
      {
        title: "Writing the conclusion",
        board: board(callout('exam', 'Full-marks answer · Contest 1 Q1 · 5 marks',
          '<ol><li>Witness: <code>w = aaab</code> ∈ L(G). <em>(1)</em></li><li>LMD 1: S ⇒ XY ⇒ XXY ⇒ XXXY ⇒ aXXY ⇒ aaXY ⇒ aaaY ⇒ aaab, and tree 1. <em>(1.5)</em></li>' +
          '<li>LMD 2: S ⇒ XY ⇒ XXY ⇒ aXY ⇒ aXXY ⇒ aaXY ⇒ aaaY ⇒ aaab, and tree 2. <em>(1.5)</em></li>' +
          '<li class="is-focus">' + span('is-hidden', 'Since aaab has two distinct parse trees (two different leftmost derivations), G is ambiguous.') + ' <em>(1)</em></li></ol>') +
          '<p class="is-evidence">Both derivations are leftmost and both end in the same string.</p>'),
        caption: "Two leftmost derivations of " + span('is-evidence', "one string") + " with different trees are the whole proof. " + span('is-focus', "One sentence of conclusion") + " collects the mark; the split here is a practice estimate.",
        predict: {
          prompt: "Which sentence correctly finishes the proof?",
          options: ["Since aaab has two distinct parse trees, G is ambiguous.", "Since aaab has a leftmost and a rightmost derivation, G is ambiguous.", "Since aab and aaab have different trees, G is ambiguous.", "Since X → XX is recursive, G is ambiguous."],
          correct: 0,
          explain: "The claim must be about one string with two different trees (or two different LMDs).",
          wrong: { 1: "Every string has an LMD and an RMD; they can share one tree, as aab did.", 2: "Two different strings always have different trees; the witness must be one string.", 3: "Recursion alone is not ambiguity: X → aX | a is recursive and unambiguous." },
        },
      },
      {
        title: "Exam card: prove ambiguity",
        board: board(examCard({
          question: "Contest 1 Q1 (5 marks): “Prove that the following grammar is ambiguous.”",
          recipe: ["Find the rule that can group two ways (X → XX, E → E + E, if-then).", "Take the shortest string that uses it twice.", "Write two leftmost derivations; mark where they differ.", "Draw both trees with the same yield.", "Conclude in one sentence."],
          layout: "Witness, LMD 1 + tree 1, LMD 2 + tree 2, conclusion. aaab or abbb both work for Q1.",
          traps: ["A witness with one tree (aab).", "An LMD and an RMD of the same tree.", "Trees whose yields differ."],
        })),
        caption: "One witness with " + span('is-evidence', "two different trees") + " is a complete proof. " + span('is-focus', "Witness, two LMDs, two trees, one conclusion") + ".",
        more: "Optional extra line that shows understanding: L(G) = a⁺b⁺, and X → aX | a, Y → bY | b generates the same language with one tree per string.",
      },
      // ---------- 6 · removing ambiguity ----------
      {
        title: "Precedence: one non-terminal per level",
        keep: etfKeep,
        board: board(side(
          table(['Level', 'Non-terminal', 'Operator'], [['lowest, nearest S', 'E', '+'], ['middle', 'T', '*'], [['highest, deepest', 'is-focus'], 'F', '( ) and id']]),
          '<p class="is-evidence">An operator introduced deeper in the grammar sits lower in the tree, so it is applied first.</p>')),
        caption: "E can only reach * through T, so " + span('is-evidence', "* always sits below +") + " in the tree. Lower precedence goes nearer the start symbol; " + span('is-focus', "higher precedence goes deeper") + ".",
        more: "Lecture 13 p. 43 gives exactly this pair: the ambiguous E → E+E | E*E | (E) | id and the unambiguous E/T/F version. Deeper in the tree means done first, like inner brackets.",
      },
      {
        title: "id + id * id now has one tree",
        board: board(side(
          tree(['E', ['E', ['T', ['F', 'id']]], '+', ['T|is-focus', ['T', ['F', 'id']], '*', ['F', 'id']]], { aria: 'E/T/F tree for id + id * id: E → E + T at the root, and T → T * F below it.' }),
          '<p class="is-evidence">E → E + T is the only way to make a +.</p><p>Applied first: ' + span('is-hidden', '*') + '</p>')),
        caption: "The " + span('is-evidence', "+ must come from E → E + T") + " at the top. The " + span('is-focus', "T on its right") + " makes id * id, so * is grouped first: 2 + (3 × 4) = 14.",
        predict: {
          prompt: "In the E/T/F tree for id + id * id, which operator is applied first?",
          options: ["*", "+", "Either: both trees exist", "Neither: the grammar is ambiguous"],
          correct: 0,
          explain: "* is made inside T, below the +, so it is grouped first.",
          wrong: { 1: "+ is at the root, so it is applied last.", 2: "The E/T/F grammar has exactly one tree for this string (checked).", 3: "E/T/F is the unambiguous version; there is only one tree." },
        },
      },
      {
        title: "Associativity: which way the recursion leans",
        board: board(side(
          table(['Grammar', '8 − 3 − 2 groups as', 'Value'], [['E → E − E | id', 'two trees', '3 or 7 ✕'], [['E → E − T | T, T → id', 'is-focus'], '(8 − 3) − 2', span('is-hidden', '3')]]),
          '<p class="is-evidence">E − T: the recursive E is on the LEFT, so the tree grows down the left side.</p>')),
        caption: "In E → E − T the " + span('is-evidence', "recursion is on the left") + ", so the earlier subtraction is deeper and done first. The " + span('is-focus', "left-recursive grammar") + " gives (8 − 3) − 2.",
        predict: {
          prompt: "Using E → E − T | T, T → id, what is 8 − 3 − 2? Type the number.",
          answer: ["3"],
          explain: "Left recursion groups (8 − 3) − 2 = 5 − 2 = 3, the usual left-associative meaning.",
          wrong: { 7: "7 is 8 − (3 − 2), the right-associative grouping; that needs right recursion." },
        },
      },
      {
        title: "Right associativity, and fixing Contest 1 Q1",
        board: board(side(
          table(['Want', 'Rule shape', 'Example'], [['left-assoc (+ − * /)', 'A → A op B | B', '(8 − 3) − 2'], [['right-assoc (^ and =)', 'is-focus'], 'A → B op A | B', '2^3^2 = 2^(3^2) = 512']]),
          '<p class="is-evidence">Contest 1 Q1 fix: X → aX | a, Y → bY | b.</p><p>Same language a⁺b⁺; every string now has one tree.</p>')),
        caption: "Power is " + span('is-focus', "right-associative") + ", so its rule puts the recursion on the right: P → F ^ P | F. The same idea repairs Q1: " + span('is-evidence', "X → aX | a") + " can only grow one way.",
        more: "Mid-Sem A Q2 required exactly this: right recursion for ^. The Lex & Yacc guide declares the same thing with %right '^'.",
      },
      {
        title: "Dangling else",
        board: board(side(
          '<p>' + code('stmt → if E then stmt | if E then stmt else stmt | other') + '</p><p>' + code('if E1 then if E2 then S1 else S2') + '</p>' +
          table(['Reading', 'else belongs to'], [['A', [span('is-hidden', 'the inner if (nearest)'), 'is-focus']], ['B', ['the outer if', 'is-clash']]]),
          '<p class="is-evidence">Fix (Lecture 11 p. 3): only a matched statement may sit between then and else.</p><p><code>stmt → matched | unmatched</code><br><code>matched → if E then matched else matched | other</code><br><code>unmatched → if E then stmt | if E then matched else unmatched</code></p>')),
        caption: "Between then and else the " + span('is-evidence', "fixed grammar allows only a matched statement") + ". So the inner if must take the else, and " + span('is-focus', "each else goes to the nearest unmatched if") + ".",
        predict: {
          prompt: "Under the matched/unmatched grammar, which if owns the else in if E1 then if E2 then S1 else S2?",
          options: ["The inner if (E2)", "The outer if (E1)", "Both, so it is still ambiguous", "Neither: the string is rejected"],
          correct: 0,
          explain: "The part before else must be matched, so the inner if-then-else is matched and the outer if stays unmatched.",
          wrong: { 1: "Then the inner 'if E2 then S1' would sit before else, but it is unmatched, which the fix forbids.", 2: "The rewrite gives exactly one tree (checked on every string up to length 13).", 3: "The string is in the language; it has exactly one tree." },
        },
      },
      {
        title: "Exam card: removing ambiguity",
        board: board(examCard({
          question: "Likely form: “Rewrite the grammar so that * binds tighter than + and both are left-associative” or “Resolve the dangling else.”",
          recipe: ["One non-terminal per precedence level.", "Lowest precedence nearest the start symbol.", "Left-assoc: A → A op B. Right-assoc: A → B op A.", "Dangling else: matched / unmatched split.", "Show the single tree for the old witness."],
          layout: "The new grammar, then the one tree for the string that used to have two.",
          traps: ["Putting * nearer the start than +.", "Using right recursion for − (gives 8 − (3 − 2) = 7).", "Saying the fix changes the language: it must not."],
        })),
        caption: "Three sources: " + span('is-evidence', "missing precedence, missing associativity, dangling else") + ". " + span('is-focus', "Layer the grammar, lean the recursion, split matched from unmatched") + ".",
        more: "Other resolutions from Lecture 11 p. 3: always prefer the non-ε choice (Yacc's shift over reduce), or require closing keywords like endif or braces.",
      },
      // ---------- 7 · left recursion and left factoring ----------
      {
        title: "Left recursion traps a top-down parser",
        board: board(side(
          '<pre>void E() {\n  E();        /* E → E + T: calls itself first */\n  match(\'+\');\n  T();\n}</pre>',
          table(['Kind', 'Shape', 'Example'], [[['direct', 'is-focus'], 'A → A α', 'E → E + T | T'], ['indirect', 'A ⇒⁺ A α in several steps', 'S → Aa | b, A → Sc | d']]) +
          '<p class="is-evidence">E calls E before reading any token.</p>')),
        caption: "A top-down parser for E → E + T " + span('is-evidence', "calls E again before reading anything") + ", forever. That is " + span('is-focus', "direct left recursion") + "; indirect recursion returns to A after a few steps.",
        more: "Analogy: a shopkeeper who answers every question with “ask me again first”. Lecture 10 p. 25: a left-recursive grammar can never be LL(1).",
      },
      {
        title: "The removal formula",
        board: board(side(
          '<pre>A → A α | β        becomes\nA  → β A′\nA′ → α A′ | ε</pre>',
          table(['Rule', 'α', 'β', 'Result'], [['E → E + T | T', '+ T', 'T', [span('is-hidden', 'E → T E′, E′ → + T E′ | ε'), 'is-focus']], ['T → T * F | F', '* F', 'F', 'T → F T′, T′ → * F T′ | ε']]) +
          '<p class="is-evidence">A makes β, then any number of α.</p>')),
        caption: "A → Aα | β makes " + span('is-evidence', "one β followed by any number of α's") + ". So write the β first, then a new " + span('is-focus', "A′ that adds α's or stops with ε") + ".",
        predict: {
          prompt: "For E → E + T | T, the new E is E → T E′. Type the E′ rule.",
          answer: ["E'→+TE'|ε", "E′→+TE′|ε", "E'->+TE'|ε", "E'->+TE'|epsilon", "E′→+TE′|epsilon", "E'→+TE'|epsilon", "E'->+TE'|e"],
          explain: "α = + T, so E′ → + T E′ | ε: add another + T, or stop.",
          wrong: { "E'→+TE'": "Without the ε, E′ can never stop, so no string would be finished.", "E'→E'+T|ε": "That is still left recursive; the A′ goes at the right end." },
          hint: "α is what follows E in E → E + T.",
        },
      },
      {
        title: "Indirect left recursion: substitute, then remove",
        board: board(deriv([['S → Aa | b, A → Sc | d', '', 'order S, A'], ['A → Aac | bc | d', '', 'put S’s rules into A → Sc'], ['A → bcA′ | dA′', 'is-focus', 'β = bc, d'], ['A′ → acA′ | ε', '', 'α = ac']], 'Algorithm (Notebook §2.10)')),
        caption: "S ⇒ Aa ⇒ Sca returns to S, so substitute " + span('is-evidence', "S's rules into A → Sc") + " to expose A → Aac. The formula then gives " + span('is-focus', "A → bcA′ | dA′") + ", A′ → acA′ | ε.",
        more: "Order the non-terminals, replace each Ai → Aj γ (j < i) by Aj's current alternatives, then remove direct recursion from Ai. Language equality was checked on every string up to length 9.",
      },
      {
        title: "Left factoring: delay the choice",
        board: board(side(
          '<p>' + code('stmt → if E then stmt else stmt | if E then stmt') + '</p>',
          '<pre>stmt  → if E then stmt S′\nS′    → else stmt | ε</pre>') +
          '<p>Common prefix α = ' + span('is-hidden is-focus', 'if E then stmt') + '</p><p class="is-evidence">A → αβ1 | αβ2 becomes A → αA′, A′ → β1 | β2.</p>'),
        caption: "Both alternatives start with the " + span('is-evidence', "same longest prefix") + ", so one lookahead token cannot choose. Pull out " + span('is-focus', "the common prefix") + " and decide after it.",
        more: "Analogy: two bus routes share the first stops; board first and choose at the fork. Re-Mid B Q1 shows the instructor doing this: “Using left factoring, we restate these rules.”",
        predict: {
          prompt: "What is the common prefix α to pull out?",
          options: ["if E then stmt", "if", "if E", "else stmt"],
          correct: 0,
          explain: "Take the longest common prefix: both alternatives agree up to and including the first stmt.",
          wrong: { 1: "That is a common prefix, but not the longest; after factoring only if, the two alternatives would still share E then stmt.", 2: "Still too short: then stmt is shared too.", 3: "else stmt is where the alternatives differ, so it goes into S′." },
        },
      },
      {
        title: "Exam card: left recursion and left factoring",
        board: board(examCard({
          question: "Likely form (Lecture 10 order): “Remove left recursion and left factor the grammar.”",
          recipe: ["Direct: A → Aα | β ⇒ A → βA′, A′ → αA′ | ε.", "Several α and β: one A′ alternative per α, one A alternative per β.", "Indirect: order, substitute earlier rules, then remove direct.", "Left factor by the longest common prefix.", "Repeat until no two alternatives share a prefix."],
          layout: "Name α and β, then write the new rules; for factoring, name α.",
          traps: ["Forgetting A′ → ε.", "Putting A′ at the front (still left recursive).", "Factoring a shorter prefix than the longest."],
        })),
        caption: "Top-down parsing needs " + span('is-evidence', "no left recursion and no shared prefixes") + ". " + span('is-focus', "Name α and β, apply the formula, factor the longest prefix") + ".",
      },
      // ---------- 8 · simplify, then CNF ----------
      {
        title: "Chomsky Normal Form: the target shape",
        keep: '',
        board: board(side(
          table(['Allowed in CNF', 'Example'], [['A → B C (exactly two non-terminals)', code('S → XY')], ['A → a (one terminal)', code('X → a')]]),
          table(['Rule', 'CNF?'], [['S → AB', '✓'], ['B → b', '✓'], [['A → aB', 'is-focus'], span('is-hidden', '✗ terminal mixed with a non-terminal')], ['S → ABC', '✗ three symbols']]))),
        caption: "CNF allows only " + span('is-evidence', "two non-terminals, or one terminal") + ", on every right side. So a rule like " + span('is-focus', "A → aB") + " must be repaired.",
        more: "Every parse tree in CNF is binary, so a string of length n always takes 2n − 1 steps. Cohen's CFG → PDA construction (the course textbook) starts by converting to CNF.",
        predict: {
          prompt: "Which rule is NOT in Chomsky Normal Form?",
          options: ["A → aB", "S → AB", "B → b", "X → YZ"],
          correct: 0,
          explain: "A → aB mixes a terminal with a non-terminal; CNF needs A → BC or A → a.",
          wrong: { 1: "S → AB is two non-terminals: allowed.", 2: "B → b is one terminal: allowed.", 3: "X → YZ is two non-terminals: allowed." },
        },
      },
      {
        title: "Step 1: remove Λ (ε) productions",
        board: board(side(
          flow([['1 remove Λ', 'is-evidence'], ['2 remove units'], ['3 remove useless'], ['4 isolate terminals'], ['5 binarize']]),
          table(['', 'Before (Lecture 08 ex. 1)', 'After'], [['S', 'aX | bX', [span('is-hidden', 'aX | bX | a | b'), 'is-focus']], ['X', 'a | b | Λ', 'a | b']]))),
        caption: "Because " + span('is-evidence', "X → Λ makes X nullable") + ", every rule with an X gets a copy with that X left out. Then delete X → Λ: S gains " + span('is-focus', "a and b") + ".",
        predict: {
          prompt: "Type the new S rules after removing X → Λ from S → aX | bX.",
          answer: ["S→aX|bX|a|b", "S->aX|bX|a|b", "aX|bX|a|b", "S→aX|bX|b|a", "S->aX|bX|b|a", "S→a|b|aX|bX", "S->a|b|aX|bX"],
          explain: "Keep aX and bX, and add each with the nullable X dropped: a and b.",
          wrong: { "S→aX|bX": "Deleting X → Λ alone loses the strings a and b; add the copies without X.", "S->aX|bX": "Deleting X → Λ alone loses the strings a and b; add the copies without X." },
        },
      },
      {
        title: "Step 2: remove unit productions",
        board: board(side(
          '<p>Lecture 08 Example 1: ' + code('S → A | bb') + ', ' + code('A → B | b') + ', ' + code('B → S | a') + '</p>' +
          table(['Non-terminal', 'Reaches by units', 'Non-unit right sides collected'], [[['S', 'is-focus'], 'A, B', 'bb, b, a'], ['A', 'B, S', 'b, a, bb'], ['B', 'S, A', 'a, bb, b']]),
          '<p class="is-evidence">A unit production A → B renames, it makes nothing.</p><p>New: S → a | b | bb (A, B now unreachable)</p>')),
        caption: "S reaches " + span('is-evidence', "A and B through unit rules") + ", so S collects their non-unit right sides. " + span('is-focus', "S → a | b | bb") + ", and A and B are no longer needed.",
        more: "She draws the chains S → A → B, A → B → S, B → S → A. Finishing to CNF: isolate b in bb, giving S → a | b | BB, B → b (the old B was dropped, so the name is free).",
      },
      {
        title: "Step 3: remove useless symbols",
        board: board(side(
          '<p>(new example) ' + code('S → AB | a') + ', ' + code('A → aA | a') + ', ' + code('B → bB') + ', ' + code('C → c') + '</p>',
          table(['Symbol', 'Problem', 'Action'], [[['B', 'is-focus'], 'never finishes: every B rule has a B', 'delete B and S → AB'], ['A', 'unreachable once S → AB is gone', 'delete'], ['C', 'unreachable from S', 'delete']]) +
          '<p class="is-evidence">Result: S → a, L = { a }.</p>')),
        caption: "Every B rule " + span('is-evidence', "contains B again") + ", so B never produces a terminal string. Delete " + span('is-focus', "B") + " and the rules using it; then A and C cannot be reached.",
        more: "Check non-generating symbols first, then unreachable ones; doing it the other way round can leave A behind.",
      },
      {
        title: "Steps 4 and 5: isolate terminals, then binarize",
        board: board(deriv([['S → (S)S | ()', '', 'Contest 1 Q3 grammar'], [span('is-hidden', 'S → ASBS | AB'), 'is-focus', 'A → (, B → )'], ['S → AX | AB', '', 'X → SY, Y → BS'], ['S → AX | AB, X → SY, Y → BS, A → (, B → )', 'is-evidence', 'every rule is BC or a']], 'CNF of S → (S)S | ()')),
        caption: "In right sides of length two or more, " + span('is-evidence', "each terminal gets its own rule") + ": A → (, B → ). Then ASBS is cut into pairs, giving " + span('is-focus', "the CNF grammar") + ".",
        more: "Check: S ⇒ AX ⇒ (X ⇒ (SY ⇒ (SBS ⇒ (S)S. The CNF and the original generate the same strings (checked up to length 12).",
        predict: {
          prompt: "After A → ( and B → ), type the new S rules (before binarizing).",
          answer: ["S→ASBS|AB", "S->ASBS|AB", "ASBS|AB", "S→AB|ASBS", "S->AB|ASBS"],
          explain: "Replace every ( by A and every ) by B: (S)S becomes ASBS and () becomes AB.",
          wrong: { "S→AXB|AB": "Binarizing comes after isolating; first just replace the brackets." },
        },
      },
      {
        title: "Exam card: CNF",
        board: board(examCard({
          question: "Lecture 08: “Q. Convert into CNF.” Likely 4–5 marks.",
          recipe: ["Remove Λ: find nullable non-terminals, add copies without them.", "Remove units: collect non-unit right sides along each chain.", "Remove useless: non-generating first, then unreachable.", "Isolate terminals in right sides of length ≥ 2.", "Binarize: A → BCD ⇒ A → BR, R → CD."],
          layout: "One block per step, then the final grammar with every rule checked as BC or a.",
          traps: ["Units before Λ (Λ removal can create new units).", "Isolating a lone terminal (A → a is already CNF).", "Keeping S → Λ when ε is not in the language."],
        })),
        caption: "The order is " + span('is-evidence', "Λ, unit, useless, isolate, binarize") + ", because each step can create work for the next. " + span('is-focus', "Show every step, then check every rule") + ".",
      },
      // ---------- 9 · grammars for real statements ----------
      {
        title: "Assignment and arithmetic",
        board: board(side(
          '<pre>assign → id = expr ;\nexpr   → expr + term | expr - term | term\nterm   → term * power | term / power | power\npower  → factor ^ power | factor\nfactor → ( expr ) | id | num</pre>',
          '<p class="is-evidence">Terminals here are the lexer\'s tokens: id, num, =, +, ;</p><p class="is-focus">Deeper = tighter: + −, then * /, then ^, then brackets.</p>')),
        caption: "Each " + span('is-evidence', "precedence level is one non-terminal") + ", and only ^ uses right recursion. This is the " + span('is-focus', "E/T/F idea grown to the full operator list") + " in the MiniLang grammar of the Lex and Yacc guide.",
      },
      {
        title: "Boolean expressions and control flow",
        board: board(side(
          '<pre>bexpr   → bexpr || bterm | bterm\nbterm   → bterm &amp;&amp; bfactor | bfactor\nbfactor → ! bfactor | ( bexpr ) | expr relop expr</pre>',
          '<pre>stmt → matched | unmatched\nmatched → if ( bexpr ) matched else matched\n        | while ( bexpr ) matched | assign | { list }\nunmatched → if ( bexpr ) stmt\n          | if ( bexpr ) matched else unmatched</pre>') +
          '<p>Binds tighter: ' + span('is-hidden is-focus', '&amp;&amp;') + '</p>'),
        caption: "The " + span('is-evidence', "&& rules sit one level deeper than ||") + ", exactly as * sits below +. So " + span('is-focus', "&& groups first") + ", and the if rules reuse the matched / unmatched fix.",
        predict: {
          prompt: "In this Boolean grammar, which operator binds tighter?",
          options: ["&&", "||", "They are equal", "!"],
          correct: 0,
          explain: "Strictly between the two binary operators, && is deeper (bterm) so it binds tighter; ! is deeper still, but it is unary.",
          wrong: { 1: "|| is in bexpr, nearest the start symbol: it binds loosest.", 2: "They are on different levels, bexpr and bterm.", 3: "! is the tightest of all, but the question compares the two binary operators && and ||; of those, && is tighter." },
        },
      },
      {
        title: "Toy language: the whole program",
        board: board(side(
          '<pre>program → list\nlist    → stmt list | ε\nstmt    → assign | if … | while … | { list }</pre>',
          deriv([['stmt'], ['matched'], ['while ( bexpr ) matched', '', 'while rule'], ['while ( id < id ) matched', '', 'bexpr ⇒* id < id'], ['while ( id < id ) assign', 'is-focus', 'matched → assign'], ['while ( id < id ) id = id + num ;', 'is-evidence', 'assign ⇒* …']], 'LMD sketch, ⇒* collapses chains'))),
        caption: "A program is a " + span('is-evidence', "list of statements") + ", and each statement kind starts with its own keyword. A leftmost derivation unfolds " + span('is-focus', "one statement") + " into the lexer's tokens.",
        more: "Sketch checklist: start symbol for the whole program; recursion for lists; one alternative per statement kind; precedence levels for expressions; terminals = the lexer's tokens (the link back to Block 03). (new example sentence, grammar distilled from the MiniLang grammar)",
      },
      {
        title: "Exam card: statement grammars",
        board: board(examCard({
          question: "Likely form: “Write a grammar for assignment, if-else and while statements with arithmetic and Boolean expressions.”",
          recipe: ["program → list; list → stmt list | ε.", "One alternative per statement kind.", "Expressions: one level per precedence.", "Boolean: || above && above !.", "If-else: matched / unmatched."],
          layout: "Grouped rule blocks, lowest precedence first, with the tokens named as terminals.",
          traps: ["A single E → E op E rule (ambiguous).", "Forgetting the dangling else.", "Lists with no ε (an empty program cannot be written)."],
        })),
        caption: "Real grammars reuse " + span('is-evidence', "precedence layers and the matched / unmatched split") + ". " + span('is-focus', "Write one block per construct") + ", terminals as tokens.",
      },
      // ---------- 10 · PDA: NFA plus a stack ----------
      {
        title: "A PDA is an NFA with a stack",
        keep: anbnKeep,
        board: board(side(
          table(['Part', 'Meaning'], [['Q, q0, F', 'states, start, accepting (as in an NFA)'], ['Σ', 'input (tape) alphabet'], [['Γ, Z0', 'is-focus'], 'stack alphabet, and the bottom marker'], ['δ', 'moves: read a or ε, pop X, push γ']]),
          '<p class="is-evidence">The stack is the only extra memory: you see, pop and push at the top.</p><p>P = (Q, Σ, Γ, δ, q0, Z0, F)</p>')),
        caption: "A PDA is an NFA plus " + span('is-evidence', "one stack") + ", touched only at its top. The new parts are " + span('is-focus', "Γ, the stack alphabet, and Z0") + ", the marker that shows the stack's bottom.",
        more: "Analogy: a reader with a stack of plates; only the top plate can be seen or taken. Lecture 09 writes Γ = stack alphabet and Σ = tape alphabet, and draws PDAs as START, READ, PUSH, POP, ACCEPT and REJECT boxes (Cohen).",
      },
      {
        title: "The aⁿbⁿ machine",
        board: board(anbnPda({ 'q0>q0': 'is-focus', 'q0>q1': 'is-evidence' }) +
          '<p>Label <code>a, Z0 / aZ0</code> = read a, pop Z0, push aZ0 (the a goes on top).</p>' +
          callout('trap', 'Stack direction', '<p>This lesson writes the stack top at the RIGHT, as in her LL(1) and LR traces: after reading a, the stack is <code>Z0a</code>. The Notebook §2.7 writes the same stack top-left, as <code>aZ0</code>. Say which in your column heading.</p>')),
        caption: "The " + span('is-focus', "q0 loop pushes one a per a") + ". The " + span('is-evidence', "b, a / ε move pops one a per b") + ", so the a's run out exactly when the counts match.",
        more: "Same machine as Lecture 09's flowchart: READ a → PUSH a; on b, POP must give a; at the end of the tape (Δ), POP must give Δ → ACCEPT.",
      },
      {
        title: "Trace aabb with instantaneous descriptions",
        board: board(ids([['(q0, aabb, Z0)', '', 'start'], ['(q0, abb, Z0a)', '', 'a, Z0 / aZ0'], [span('is-hidden', '(q0, bb, Z0aa)'), 'is-focus', 'a, a / aa'], ['(q1, b, Z0a)', '', 'b, a / ε'], ['(q1, ε, Z0)', '', 'b, a / ε'], ['(q2, ε, Z0)', 'is-evidence', 'ε, Z0 / Z0 → accept']])),
        caption: "An ID is a snapshot: " + span('is-evidence', "(state, unread input, stack)") + ", and ⊢ means one move. Reading the second a pushes another a, so " + span('is-focus', "the stack grows to two a's") + ".",
        predict: {
          prompt: "From (q0, abb, Z0a), the machine reads a. Type the stack, top at the right.",
          answer: ["Z0aa", "Zaa"],
          explain: "a, a / aa replaces the top a by aa, so Z0a becomes Z0aa (top at the right).",
          wrong: { aaZ0: "That is the Notebook's top-left order; in this lesson the top is on the right.", Z0a: "The a is pushed, not ignored: one more a on top." },
        },
      },
      {
        title: "Exam card: PDA model and trace",
        board: board(examCard({
          question: "Likely form: “Design a PDA for aⁿbⁿ and trace aabb and aab.”",
          recipe: ["Write P = (Q, Σ, Γ, δ, q0, Z0, F).", "Push one symbol per a; pop one per b.", "Accept when Z0 is back on top and the input is done.", "Trace with IDs and ⊢, one move per row.", "Show one rejection: aab ends (q1, ε, Z0a), no move."],
          layout: "Diagram or δ list, then the ID table with “stack top at right” in the heading.",
          traps: ["Not saying which end is the top.", "Pushing on b or popping on a.", "Accepting with input still unread."],
        })),
        caption: "A trace is " + span('is-evidence', "one ID per move") + ", ending when the input and the stack agree. " + span('is-focus', "Head the column “stack top at right”") + " and show one rejection.",
        more: "Rejections, both checked by simulation: aab stops at (q1, ε, Z0a) with an a left over; abb stops at (q1, b, Z0) with a b unread and no b, Z0 move.",
      },
      // ---------- 11 · final state vs empty stack ----------
      {
        title: "Two ways to accept",
        board: board(side(
          table(['Mode', 'Accept when', 'aabb ends'], [['final state', 'input read AND state ∈ F', span('is-hidden', '(q2, ε, Z0): Z0 may stay')], [['empty stack', 'is-focus'], 'input read AND stack empty', '(q1, ε, ε) via ε, Z0 / ε']]),
          anbnPda({ 'q1>q1': 'is-evidence' }, true))),
        caption: "Final-state mode checks " + span('is-evidence', "the state") + " and ignores what is left on the stack. Empty-stack mode replaces the last move with " + span('is-focus', "ε, Z0 / ε") + " and ignores the states.",
        predict: {
          prompt: "A final-state PDA has read all its input and is in an accepting state, with Z0 still on the stack. Is the string accepted?",
          options: ["Yes: final-state mode does not need an empty stack", "No: the stack must be empty", "Only if Z0 is popped next", "No: Z0 means the input was rejected"],
          correct: 0,
          explain: "Final-state acceptance needs only: input finished and state in F.",
          wrong: { 1: "That is the empty-stack condition, a different mode.", 2: "No extra pop is needed in final-state mode.", 3: "Z0 is just the bottom marker; it says nothing about rejection." },
        },
      },
      {
        title: "Exam card: acceptance and power",
        board: board(examCard({
          question: "Likely MCQs: acceptance modes, NPDA vs DPDA, where PDAs sit in the hierarchy.",
          recipe: ["Final state: input read and state ∈ F.", "Empty stack: input read and stack empty.", "The two modes are equally powerful.", "Nondeterministic PDAs are MORE powerful than deterministic ones (wwᴿ needs a guess).", "DFA ⊂ PDA ⊂ TM; CFG = PDA."],
          layout: "Write the acceptance condition beside every PDA you draw.",
          traps: ["“NPDA = DPDA” (true only for finite automata).", "Requiring an empty stack in final-state mode.", "Calling aⁿbⁿcⁿ context-free."],
        })),
        caption: "The two modes are " + span('is-evidence', "equally powerful") + ", but unlike finite automata, nondeterminism adds power. " + span('is-focus', "State your acceptance mode") + " every time.",
        more: "Even-length palindromes wwᴿ need a PDA that guesses the middle; with a centre marker, wcwᴿ, a deterministic PDA suffices. Programming languages are designed to be deterministic so LL and LR parsers work (Notebook §2.7).",
      },
      // ---------- 12 · CFG → PDA: Contest 1 Q3 ----------
      {
        title: "Read the language before building",
        keep: q3Keep,
        board: board(table(['String', 'In L(G)?', 'Why'], [
          ['()', '✓', 'S → ()'], ['(())()', '✓', 'S → (S)S with both S → ()'],
          [['()()', 'is-focus'], span('is-hidden', '✗'), 'every S → (S)S needs something inside its brackets'], ['(())', '✗', 'the trailing S cannot be ε'],
        ]) + '<p class="is-evidence">There is no ε rule: each S makes at least ().</p>'),
        caption: "The grammar has " + span('is-evidence', "no ε rule") + ", so the inner S of (S)S is never empty. That rules out " + span('is-focus', "()()") + ", which a plain bracket counter would accept.",
        predict: {
          prompt: "Is ()() in the language of S → (S)S | ()?",
          options: ["No", "Yes: brackets balance", "Yes: S → (S)S with S = ε", "Only with an empty-stack PDA"],
          correct: 0,
          explain: "(S)S needs a non-empty S inside, and S → () makes exactly one pair, so ()() cannot be produced.",
          wrong: { 1: "Balance is not enough; the grammar decides the language.", 2: "The grammar has no S → ε rule, so S is never empty.", 3: "The acceptance mode cannot change the grammar's language." },
        },
      },
      {
        title: "Build the PDA from the grammar",
        board: board(side(q3Pda({ q: 'is-focus' }),
          table(['#', 'Move', 'Meaning'], [['1', 'ε, S / (S)S', 'expand S → (S)S'], ['2', 'ε, S / ()', 'expand S → ()'], ['3', '(, ( / ε', 'match ('], ['4', '), ) / ε', 'match )']]) +
          '<p class="is-evidence">P = ({q}, {(, )}, {S, (, )}, δ, q, S, ∅): start stack S, accept by empty stack.</p>')),
        caption: "One " + span('is-evidence', "expand move per production") + " and one match move per terminal: four moves in " + span('is-focus', "a single state q") + ". This is CFG–PDA equivalence in action.",
        more: "Lecture 09: “Every CFG has an equivalent PUSHDOWN AUTOMATA (PDA).” The reverse also holds, so a language is context-free exactly when some PDA accepts it. The stack holds what we still expect to see.",
      },
      {
        title: "First move: expand S",
        board: board(ids([['(q, (())(), S )', '', 'start'], [span('is-hidden', '(q, (())(), S)S( )'), 'is-focus', '1: ε, S / (S)S']]) +
          tiles('S ) S (', { 3: 'is-evidence' }) + '<p>bottom … top →</p>'),
        caption: "The move puts (S)S in place of S with " + span('is-evidence', "( on top") + ". With the top on the right, the stack reads " + span('is-focus', "backwards") + ": S, ), S, (.",
        more: "This is the same reversal as her LL(1) trace: expanding E → TE′ makes the stack $E′T, top at the right.",
        predict: {
          prompt: "Expand S → (S)S on stack S. Type the new stack, top at the right.",
          answer: ["S)S("],
          ignoreCase: false,
          explain: "(S)S must read from the top as ( S ) S, so with the top on the right it is written S)S(.",
          wrong: { "(S)S": "That is the top-left order (the Notebook's); with the top on the right, ( must be the last symbol.", "S(S)": "Read it from the right: the top must be (, then S, then ), then S." },
        },
      },
      {
        title: "Match, then choose the next expansion",
        board: board(ids([['(q, ())(), S)S )', 'is-evidence', '3: match ('], ['(q, ())(), S))( )', 'is-focus', span('is-hidden', '2: ε, S / ()')]], 2) +
          '<p>Unread input starts <code>()</code>: the inner part of <code>(())</code>.</p>'),
        caption: "After matching (, the " + span('is-evidence', "top is S and the input starts ()") + ". This inner S must make exactly one pair, so the PDA chooses " + span('is-focus', "S → ()") + ".",
        more: "Both expansions begin with (, so one look at the input cannot decide: the PDA is nondeterministic and the trace shows the correct guess. Choosing (S)S here would demand a third ( that never comes.",
        predict: {
          prompt: "At (q, ())(), S)S) with S on top, which expansion leads to acceptance?",
          options: ["S → ()", "S → (S)S", "Match ( first", "Pop S with no input"],
          correct: 0,
          explain: "The inner part is just (), so this S must make a single pair.",
          wrong: { 1: "(S)S would need another ( inside before the ), but the input has only ().", 2: "The top is S, not (; a match move needs the same terminal on top.", 3: "There is no move that pops S without replacing it." },
        },
      },
      {
        title: "Finish the trace",
        board: board(ids([['(q, (())(), S )', '', 'start'], ['(q, (())(), S)S( )', '', 'expand (S)S'], ['(q, ())(), S)S )', '', 'match ('], ['(q, ())(), S))( )', '', 'expand ()'], ['(q, ))(), S)) )', '', 'match ('], ['(q, )(), S) )', '', 'match )'], ['(q, (), S )', '', 'match )'], ['(q, (), )( )', '', 'expand ()'], ['(q, ), ) )', '', 'match ('], ['(q, ε, ε)', 'is-focus', 'match ) → accept']])),
        caption: "Each match removes " + span('is-evidence', "one input symbol and the same symbol on top") + ". The trace ends at " + span('is-focus', "(q, ε, ε)") + ": input finished and stack empty, so (())() is accepted.",
        more: "Every row was produced by a simulator, which also confirmed that this PDA accepts exactly L(G) on every bracket string up to length 10, rejecting ()() and (()).",
      },
      {
        title: "Exam card: CFG → PDA",
        board: board(examCard({
          question: "Contest 1 Q3 (4 marks): “Construct a PDA that accepts the language generated by the given CFG. S → (S)S | ()”",
          recipe: ["P = ({q}, Σ, V ∪ T, δ, q, S, ∅); accept by empty stack. (1)", "One ε, A / α move per production. (1)", "One a, a / ε move per terminal. (1)", "Trace one string to (q, ε, ε), stack top at right. (1)"],
          layout: "The tuple, the four numbered moves, a one-state diagram, then the ID trace (practice mark split shown).",
          traps: ["A push-(/pop-) counter: it accepts ()() and (()), which are not in L(G).", "Stack direction not stated, or α pushed the wrong way round.", "No acceptance condition."],
        })),
        caption: "Build " + span('is-evidence', "from the grammar, not from the look of the strings") + ". " + span('is-focus', "Tuple, four moves, diagram, trace") + ", with the acceptance mode written out.",
        more: "Cohen's version (the course textbook, Lecture 09 style): convert to CNF (S → AX | AB, X → SY, Y → BS, A → (, B → )), then START → PUSH S → a central POP; for X → YZ push Z then Y; for X → a, READ a; POP Δ → READ Δ → ACCEPT. Either method is a valid answer.",
      },
      // ---------- 13 · what to write ----------
      {
        title: "What to write in the exam",
        keep: '',
        board: board(table(['Question', 'Write'], [
          ['Define a CFG', 'G = (V, T, P, S); L(G) = { w ∈ T* | S ⇒* w }'],
          ['LMD / RMD / tree', 'one non-terminal per step; root S, children in order, check the yield'],
          [['Prove ambiguity', 'is-focus'], 'witness, two LMDs, two trees, one-line conclusion'],
          ['Remove ambiguity', 'one level per precedence; left recursion = left-assoc; matched / unmatched'],
          ['Left recursion / factoring', 'A → βA′, A′ → αA′ | ε; factor the longest prefix'],
          ['CNF', 'Λ → unit → useless → isolate → binarize'],
          ['CFG → PDA', 'ε, A / α per rule; a, a / ε per terminal; start S; empty stack; trace top at right'],
        ]) + '<p class="is-evidence">Next: the practice set, then the blank-page paper question.</p>'),
        caption: "The two contest answers are " + span('is-focus', "witness-plus-two-trees") + " and " + span('is-evidence', "four moves plus a trace") + ". Practise both on paper next.",
      },
    ],
    checks: [
      {
        skill: "Identify V and T",
        step: 4,
        prompt: "Grammar: A → aAb | B, B → bB | c. Which pair is (V, T)?",
        options: ["V = {A, B}, T = {a, b, c}", "V = {a, b, c}, T = {A, B}", "V = {A}, T = {a, b, B, c}", "V = {A, B, c}, T = {a, b}"],
        correct: 0,
        feedback: "Non-terminals (V) are the symbols with rules: A and B. Terminals (T) are the symbols that end up in strings: a, b, c.",
      },
      {
        skill: "Generate strings of a grammar",
        step: 3,
        prompt: "S → aSbb | abb (Lecture 09 homework, aⁿb²ⁿ). Type the second-shortest string.",
        correct: ["aabbbb"],
        feedback: "S ⇒ aSbb ⇒ aabbbb: one wrap of a…bb around abb.",
      },
      {
        skill: "Write a leftmost step",
        step: 7,
        prompt: "Grammar S → AB, A → aA | a, B → b. Leftmost derivation of aab: S ⇒ AB ⇒ ? Type the next form.",
        correct: ["aAB"],
        ignoreCase: false,
        feedback: "The leftmost non-terminal in AB is A, and aab needs two a's, so A → aA: AB ⇒ aAB.",
      },
      {
        skill: "Derivations and parsers",
        step: 10,
        prompt: "Which pairing is correct?",
        options: ["LL (top-down) builds a leftmost derivation; LR (bottom-up) builds a rightmost derivation in reverse", "LL builds a rightmost derivation; LR builds a leftmost one", "Both build leftmost derivations", "Parsers build parse trees, never derivations"],
        correct: 0,
        feedback: "Top-down expands the leftmost non-terminal first (Lecture 10 p. 1); bottom-up reduces handles, which replays a rightmost derivation backwards.",
      },
      {
        skill: "Choose an ambiguity witness",
        step: 15,
        prompt: "E → E − E | id. Which string proves the grammar ambiguous?",
        options: ["id − id − id", "id − id", "id", "id id"],
        correct: 0,
        feedback: "Two minus signs can group as (id − id) − id or id − (id − id): two trees. One minus has only one tree.",
      },
      {
        skill: "Recognise a valid ambiguity proof",
        step: 19,
        prompt: "Select all arguments that prove a grammar ambiguous.",
        options: ["One string with two different parse trees", "One string with a leftmost and a rightmost derivation", "One string with two different leftmost derivations", "Two different strings with different parse trees"],
        correct: [0, 2],
        feedback: "Two trees for one string, or equivalently two different LMDs. An LMD and an RMD can describe the same tree, and different strings always have different trees.",
      },
      {
        skill: "Precedence in a grammar",
        step: 21,
        prompt: "Which grammar makes * bind tighter than + (unambiguously)?",
        options: ["E → E + T | T, T → T * F | F, F → id", "E → E * T | T, T → T + F | F, F → id", "E → E + E | E * E | id", "E → T + E | T * E | T, T → id"],
        correct: 0,
        feedback: "* must be introduced deeper (in T) than + (in E). The second option inverts the levels; the third is the ambiguous original; the fourth puts both on one level.",
      },
      {
        skill: "Evaluate with associativity",
        step: 24,
        prompt: "With P → F ^ P | F, F → num, what is 2 ^ 3 ^ 2? Type the number.",
        correct: ["512"],
        feedback: "Right recursion groups 2 ^ (3 ^ 2) = 2 ^ 9 = 512. Left grouping would give (2 ^ 3) ^ 2 = 64.",
      },
      {
        skill: "Explain the dangling-else fix",
        step: 25,
        prompt: "Why does the matched / unmatched grammar remove the dangling-else ambiguity?",
        options: ["Only a matched statement may appear between then and else, so each else pairs with the nearest unmatched if", "It deletes the if-then form without else", "It forces every if to have an else", "It makes else bind to the outermost if"],
        correct: 0,
        feedback: "Lecture 11 p. 3: matchedstmt → if expr then matchedstmt else matchedstmt. The language is unchanged (if-then still exists via unmatchedstmt), but the grouping is forced.",
      },
      {
        skill: "Remove direct left recursion",
        step: 28,
        prompt: "A → Ab | c becomes A → cA′. Type the A′ rule.",
        correct: ["A'→bA'|ε", "A′→bA′|ε", "A'->bA'|ε", "A'->bA'|epsilon", "A′→bA′|epsilon", "A'→bA'|epsilon", "A'->bA'|e"],
        feedback: "α = b, β = c, so A′ → bA′ | ε. Without ε, A′ could never finish.",
      },
      {
        skill: "Left factor",
        step: 30,
        prompt: "Left factor S → abA | abB | c.",
        options: ["S → abS′ | c, S′ → A | B", "S → aS′ | c, S′ → bA | bB", "S → abA | abB, S′ → c", "S → S′A | S′B | c, S′ → ab"],
        correct: 0,
        feedback: "The longest common prefix is ab. Factoring only a leaves bA | bB still sharing b; the last option keeps two alternatives that both start with S′.",
      },
      {
        skill: "Recognise CNF",
        step: 32,
        prompt: "Select all rules that are already in Chomsky Normal Form.",
        options: ["S → AB", "A → a", "B → bB", "C → ABC", "D → d"],
        correct: [0, 1, 4],
        feedback: "CNF allows exactly A → BC or A → a. B → bB mixes a terminal with a non-terminal; C → ABC has three symbols.",
      },
      {
        skill: "Order of the CNF steps",
        step: 33,
        prompt: "Why must Λ (ε) productions be removed before unit productions?",
        options: ["Removing Λ can create new unit productions, such as A → B from A → BC with C nullable", "Unit productions cannot be removed while Λ exists", "The order does not matter", "Λ removal deletes all unit productions"],
        correct: 0,
        feedback: "Dropping a nullable symbol from a right side of length two leaves one symbol, which may be a non-terminal: a new unit rule. So Λ first, then units.",
      },
      {
        skill: "Statement grammar precedence",
        step: 39,
        prompt: "In bexpr → bexpr || bterm | bterm, bterm → bterm && bfactor | bfactor, how is a || b && c grouped?",
        options: ["a || (b && c)", "(a || b) && c", "It is ambiguous", "Left to right, so (a || b) && c"],
        correct: 0,
        feedback: "&& is introduced one level deeper (bterm), so it is grouped first, exactly like * under +.",
      },
      {
        skill: "Trace a PDA move",
        step: 44,
        prompt: "aⁿbⁿ PDA, stack top at right. From (q0, bb, Z0aa) the machine reads b using b, a / ε. Type the new stack.",
        correct: ["Z0a", "Za"],
        feedback: "b, a / ε pops the top a: Z0aa becomes Z0a, and the state moves to q1.",
      },
      {
        skill: "Acceptance modes and power",
        step: 46,
        prompt: "Which statement is true?",
        options: ["Acceptance by final state and by empty stack are equally powerful, but nondeterministic PDAs are more powerful than deterministic ones", "Empty-stack PDAs are more powerful than final-state PDAs", "Deterministic and nondeterministic PDAs are equally powerful, as for DFAs and NFAs", "A DFA can do anything a PDA can"],
        correct: 0,
        feedback: "The two modes convert into each other. Unlike finite automata, NPDAs beat DPDAs (wwᴿ needs a guess). A DFA cannot even do aⁿbⁿ.",
      },
      {
        skill: "Build a PDA move from a rule",
        step: 50,
        prompt: "One-state PDA for S → aSb | ab, stack top at right. Start stack S; type the stack after expanding S → aSb.",
        correct: ["bSa"],
        ignoreCase: false,
        feedback: "aSb must read a, S, b from the top, so with the top on the right it is written bSa. Then a, a / ε matches the a.",
      },
      {
        skill: "Explain why Q3 needs the grammar",
        step: 48,
        prompt: "Why is “push on (, pop on ), accept when empty” a wrong answer to Contest 1 Q3?",
        options: ["It accepts ()() and (()), which S → (S)S | () cannot generate", "It cannot accept (())()", "A PDA cannot push brackets", "It needs two stacks"],
        correct: 0,
        feedback: "The question asks for L(G), not all balanced strings. Without an ε rule the grammar excludes ()() and (()); build the PDA from the productions.",
      },
    ],
    paper: {
      prompt: '<p>On a blank page, in the Contest 1 layout. Grammar G (new example):</p><p><code>S → SS | aSb | ab</code></p>' +
        '<ol><li>Prove that G is ambiguous. <strong>(5 marks)</strong></li>' +
        '<li>Construct a pushdown automaton that accepts L(G). State its acceptance condition and trace it on <code>abab</code>, with the stack top at the right. <strong>(4 marks)</strong></li></ol>',
      solution: '<p><strong>9 practice marks</strong> (the split mirrors Contest 1 Q1 + Q3; it is an estimate, not the instructor\'s scheme).</p>' +
        '<p><strong>(a) Ambiguity · 5 marks</strong></p>' +
        '<p>Witness <code>w = ababab</code> ∈ L(G) <em>(1)</em>. Three copies of <code>ab</code> joined by S → SS can be grouped two ways. (<code>abab</code> has only one tree, so it is not a witness.)</p>' +
        '<p>LMD 1 (split the first S again): S ⇒ SS ⇒ SSS ⇒ abSS ⇒ ababS ⇒ ababab <em>(1.5, with tree 1: (ab ab) ab)</em></p>' +
        '<p>LMD 2 (end the first S at once): S ⇒ SS ⇒ abS ⇒ abSS ⇒ ababS ⇒ ababab <em>(1.5, with tree 2: ab (ab ab))</em></p>' +
        '<p>They differ at row 2 (SSS vs abS); both are leftmost and both yield ababab. <strong>Since ababab has two distinct parse trees, G is ambiguous.</strong> <em>(1)</em></p>' +
        '<p><strong>(b) PDA · 4 marks</strong></p>' +
        '<p>P = ({q}, {a, b}, {S, a, b}, δ, q, S, ∅), accept by empty stack <em>(1)</em>. Expand moves <em>(1)</em>: <code>ε, S / SS</code>, <code>ε, S / aSb</code>, <code>ε, S / ab</code>. Match moves <em>(1)</em>: <code>a, a / ε</code>, <code>b, b / ε</code>.</p>' +
        table(['Move', '(state, unread input, stack) · top at right', 'Transition'], [
          ['0', '(q, abab, S)', 'start'], ['1', '⊢ (q, abab, SS)', 'ε, S / SS'], ['2', '⊢ (q, abab, Sba)', 'ε, S / ab'],
          ['3', '⊢ (q, bab, Sb)', 'a, a / ε'], ['4', '⊢ (q, ab, S)', 'b, b / ε'], ['5', '⊢ (q, ab, ba)', 'ε, S / ab'],
          ['6', '⊢ (q, b, b)', 'a, a / ε'], ['7', '⊢ (q, ε, ε)', 'b, b / ε → accept'],
        ]) + '<p><em>(1 for the trace ending in (q, ε, ε))</em></p>' +
        '<p><strong>Common losses.</strong> Using abab as the witness (it has one tree); an LMD and an RMD of the same tree; writing the pushed <code>ab</code> as <code>ab</code> with the top on the right (the top must be a, so it is written <code>ba</code>); no acceptance condition. Here L(G) happens to be every non-empty balanced a/b string, so a push-a/pop-b counter is also correct if you justify that; the grammar-based PDA needs no extra argument. Every line was checked by script: ababab has exactly two LMDs, and the PDA accepts exactly L(G) on every string up to length 8.</p>',
    },
  };
})();
