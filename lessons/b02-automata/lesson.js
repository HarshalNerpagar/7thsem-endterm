(() => {
  "use strict";

  // Block 02 · DFA and NFA. Built fresh from blueprint.md (same folder).
  // Authoring rules: research/ux-council/unified-spec.md §8 (is-focus / is-evidence /
  // is-done / is-clash / is-hidden, no inline style, captions ≤ 2 sentences).
  // Every computed answer below was checked with a throwaway script (see blueprint.md).

  const board = (content) => '<div class="study-diagram">' + content + '</div>';
  const side = (...parts) => '<div class="cd-side">' + parts.map((p) => '<div>' + p + '</div>').join('') + '</div>';
  const span = (cls, text) => '<span class="' + cls + '">' + text + '</span>';
  const code = (text, cls) => cls ? '<code class="' + cls + '">' + text + '</code>' : '<code>' + text + '</code>';
  const tiles = (symbols, marks = {}) => '<div class="study-tiles">' + symbols.split(' ').map((s, i) =>
    '<span' + (marks[i] ? ' class="' + marks[i] + '"' : '') + '>' + s + '</span>').join('') + '</div>';
  const flow = (items) => '<div class="study-flow">' + items.map(([text, cls]) =>
    '<span' + (cls ? ' class="' + cls + '"' : '') + '>' + text + '</span>').join('') + '</div>';
  // A cell is a string or [value, class].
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

  // ---------- automaton drawing (SVG, currentColor only; classes carry the meaning) ----------
  const fmt = (n) => Math.round(n * 10) / 10;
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
  /**
   * fa({ w, h, r, states: { name: [x, y, accepting] }, edges: [[src, dst, label, opts]], start: [name, angleDeg],
   *      mark: { name or "src>dst": class }, aria })
   * opts: bend (px, + = right of travel), loop (deg, screen angles: -90 is up), nudge (px), side ('r' puts the
   * label right of travel), dx/dy label shift.
   */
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
        [lx, ly] = at(a, r + 46);
      } else {
        const [ux, uy] = norm([qx - px, qy - py]);
        const [rx, ry] = [-uy, ux]; // right of travel (SVG y points down)
        const nudge = o.nudge || 0;
        const p = [px + rx * nudge, py + ry * nudge], q = [qx + rx * nudge, qy + ry * nudge];
        const bend = o.bend || 0;
        const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const ctrl = [mid[0] + rx * bend, mid[1] + ry * bend];
        const sd = norm([ctrl[0] - p[0], ctrl[1] - p[1]]), td2 = norm([ctrl[0] - q[0], ctrl[1] - q[1]]);
        const s = [p[0] + sd[0] * r, p[1] + sd[1] * r];
        const t = [q[0] + td2[0] * (r + 1), q[1] + td2[1] * (r + 1)];
        path = 'M' + fmt(s[0]) + ' ' + fmt(s[1]) + ' Q' + fmt(ctrl[0]) + ' ' + fmt(ctrl[1]) + ' ' + fmt(t[0]) + ' ' + fmt(t[1]);
        tip = t; dir = [t[0] - ctrl[0], t[1] - ctrl[1]];
        const bm = [0.25 * s[0] + 0.5 * ctrl[0] + 0.25 * t[0], 0.25 * s[1] + 0.5 * ctrl[1] + 0.25 * t[1]];
        const sgn = bend ? Math.sign(bend) : (o.side === 'r' ? 1 : -1);
        lx = bm[0] + rx * sgn * 13; ly = bm[1] + ry * sgn * 13;
      }
      out.push('<g' + cls(src + '>' + dst) + '><path d="' + path + '" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
        head(tip, dir) + text(lx + (o.dx || 0), ly + (o.dy || 0), lab, 15) + '</g>');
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
        text(x, y, name, name.length > 3 ? 12 : 15) + '</g>');
    }
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" role="img" aria-label="' + aria +
      '" font-family="ui-monospace, Menlo, monospace">' + out.join('') + '</svg>';
  };

  // ---------- the machines used in this lesson ----------
  const tinyDfa = (mark, full = true) => fa({
    w: 340, h: 150, states: { q0: [80, 85, false], q1: [250, 85, full] },
    edges: full ? [['q0', 'q1', 'a', { bend: -28 }], ['q1', 'q0', 'b', { bend: -28 }], ['q0', 'q0', 'b'], ['q1', 'q1', 'a']]
      : [['q0', 'q1', 'a']],
    start: ['q0', 180], mark,
    aria: full ? 'DFA ending in a: q0 loops on b and goes to q1 on a; q1 loops on a and returns to q0 on b; q1 accepts.'
      : 'Two states: q0 goes to q1 on a.',
  });
  const abbDfa = (mark, names = ['q0', 'q1', 'q2', 'q3']) => {
    const [a, b, c, d] = names;
    return fa({
      w: 520, h: 240, states: { [a]: [55, 105, false], [b]: [185, 105, false], [c]: [315, 105, false], [d]: [445, 105, true] },
      edges: [[a, a, 'b'], [a, b, 'a'], [b, b, 'a', { loop: -125 }], [b, c, 'b'], [c, d, 'b'],
        [c, b, 'a', { bend: -30 }], [d, b, 'a', { bend: 78 }], [d, a, 'b', { bend: -105 }]],
      start: [a, 180], mark,
      aria: 'DFA for strings ending in abb: ' + a + ' loops on b and goes to ' + b + ' on a; ' + b + ' loops on a and goes to ' + c +
        ' on b; ' + c + ' goes to ' + d + ' on b and back to ' + b + ' on a; ' + d + ' accepts, goes to ' + b + ' on a and ' + a + ' on b.',
    });
  };
  const identDfa = (mark) => fa({
    w: 420, h: 205, states: { S: [70, 100, false], ID: [250, 50, true], dead: [250, 160, false] },
    edges: [['S', 'ID', 'letter'], ['S', 'dead', 'digit', { side: 'r' }], ['ID', 'ID', 'letter, digit', { loop: 0, dx: 42 }],
      ['dead', 'dead', 'any', { loop: 0, dx: 10 }]],
    start: ['S', 180], mark,
    aria: 'Identifier DFA: S goes to accepting ID on a letter and to dead on a digit; ID loops on letters and digits; dead loops on any symbol.',
  });
  const smallNfa = (mark) => fa({
    w: 520, h: 150, states: { p0: [60, 95, false], p1: [190, 95, false], p2: [320, 95, false], p3: [450, 95, true] },
    edges: [['p0', 'p0', 'a, b'], ['p0', 'p1', 'a'], ['p1', 'p2', 'b'], ['p2', 'p3', 'b']],
    start: ['p0', 180], mark,
    aria: 'NFA for strings ending in abb: p0 loops on a and b, p0 goes to p1 on a, p1 to p2 on b, p2 to accepting p3 on b.',
  });
  const epsNfa = (mark) => fa({
    w: 400, h: 110, states: { r0: [70, 60, false], r1: [210, 60, false], r2: [350, 60, true] },
    edges: [['r0', 'r1', 'ε'], ['r1', 'r2', 'a']], start: ['r0', 180], mark,
    aria: 'r0 goes to r1 by epsilon, r1 goes to accepting r2 on a.',
  });
  const TH = { 6: [58, 140], 4: [128, 140], 0: [198, 95], 1: [268, 95], 2: [198, 185], 3: [268, 185], 5: [338, 140],
    7: [408, 140], 8: [483, 140], 9: [558, 140], 10: [633, 140] };
  const thompson = (mark, upTo = 10) => {
    const keep = (n) => Number(n) <= upTo;
    const states = {};
    for (const [n, [x, y]] of Object.entries(TH)) if (keep(n)) states[n] = [x, y, Number(n) === upTo];
    const all = [['6', '4', 'ε'], ['4', '0', 'ε'], ['4', '2', 'ε', { side: 'r' }], ['0', '1', 'a'], ['2', '3', 'b'],
      ['1', '5', 'ε'], ['3', '5', 'ε', { side: 'r' }], ['5', '7', 'ε'], ['7', '8', 'a'], ['8', '9', 'b'], ['9', '10', 'b'],
      ['6', '7', 'ε', { bend: -190 }], ['5', '4', 'ε', { bend: -190 }]];
    return fa({
      w: 665, h: 275, r: 18, states, edges: all.filter(([s, d]) => keep(s) && keep(d)), start: ['6', 180], mark,
      aria: 'Thompson NFA for (a|b)*abb with the instructor\'s numbering: 6 is the start, epsilon arrows 6 to 4 and 7, 4 to 0 and 2, 1 and 3 to 5, 5 to 4 and 7; 0 to 1 on a, 2 to 3 on b' +
        (upTo === 10 ? '; 7 to 8 on a, 8 to 9 on b, 9 to accepting 10 on b.' : '; state 7 accepts.'),
    });
  };
  const subsetDfa = (mark) => fa({
    w: 600, h: 330, states: { A: [60, 170, false], B: [220, 95, false], C: [220, 245, false], D: [380, 95, false], E: [540, 170, true] },
    edges: [['A', 'B', 'a'], ['A', 'C', 'b', { side: 'r' }], ['B', 'B', 'a'], ['B', 'D', 'b', { bend: -22 }], ['D', 'B', 'a', { bend: -22 }],
      ['C', 'B', 'a', { side: 'r' }], ['C', 'C', 'b', { loop: 90 }], ['D', 'E', 'b'], ['E', 'B', 'a', { bend: -42 }], ['E', 'C', 'b', { side: 'r' }]],
    start: ['A', 180], mark,
    aria: 'Five-state DFA from subset construction: A goes to B on a and C on b; B loops on a and goes to D on b; C goes to B on a and loops on b; D goes to B on a and E on b; E accepts, goes to B on a and C on b.',
  });
  const contestNfa = (mark) => fa({
    w: 400, h: 260, states: { q1: [70, 130, false], q2: [200, 48, false], q3: [200, 212, false], q4: [330, 130, true] },
    edges: [['q1', 'q2', 'ε'], ['q1', 'q3', 'ε', { side: 'r' }], ['q2', 'q3', 'a', { nudge: 9, side: 'r' }],
      ['q3', 'q2', 'ε', { nudge: 9, side: 'r' }], ['q2', 'q4', 'ε'], ['q3', 'q4', 'a', { side: 'r' }]],
    start: ['q1', 180], mark,
    aria: 'Contest 1 Q2 NFA: start q1; epsilon q1 to q2 and q3; q2 to q3 on a; epsilon q3 to q2; epsilon q2 to accepting q4; q3 to q4 on a.',
  });
  const contestDfa = (mark) => fa({
    w: 400, h: 120, states: { 1234: [80, 62, true], 234: [270, 62, true] },
    edges: [['1234', '234', 'a'], ['234', '234', 'a', { loop: 0 }]], start: ['1234', 180], mark,
    aria: 'DFA: start 1234 is accepting and goes to accepting 234 on a; 234 loops on a.',
  });
  const scannerDfa = (mark) => fa({
    w: 540, h: 270, r: 25, states: { START: [75, 135, false], ID: [265, 45, true], NUM: [265, 135, true], GT: [265, 225, true], GE: [430, 225, true] },
    edges: [['START', 'ID', 'letter'], ['START', 'NUM', 'digit'], ['START', 'GT', '>', { side: 'r' }], ['GT', 'GE', '='],
      ['ID', 'ID', 'letter | digit', { loop: 0, dx: 50 }], ['NUM', 'NUM', 'digit', { loop: 0, dx: 14 }],
      ['START', 'START', 'space', { loop: 90 }]],
    start: ['START', 180], mark,
    aria: 'Combined scanner: START loops on space, goes to ID on a letter, NUM on a digit, GT on >; ID loops on letters and digits; NUM loops on digits; GT goes to GE on =. ID, NUM, GT and GE accept.',
  });
  const paperNfa = fa({
    w: 520, h: 175, states: { q1: [60, 85, false], q2: [190, 85, false], q3: [320, 85, false], q4: [450, 85, true] },
    edges: [['q1', 'q1', 'a, b'], ['q1', 'q2', 'ε'], ['q2', 'q3', 'a'], ['q3', 'q4', 'b'], ['q3', 'q4', 'ε', { bend: 38 }]],
    start: ['q1', 180],
    aria: 'Paper NFA: start q1 loops on a and b; epsilon q1 to q2; q2 to q3 on a; q3 to accepting q4 on b and also by epsilon.',
  });

  const trace = (rows, start = 1) => table(['Step', 'State', 'Read', 'Next'],
    rows.map((r, i) => [String(start + i), ...r]));
  const thompsonKeep = '<p><strong>Thompson NFA</strong> · start <code>6</code> · accept <code>10</code> · ε: <code>6→4, 6→7, 4→0, 4→2, 1→5, 3→5, 5→4, 5→7</code> · a: <code>0→1, 7→8</code> · b: <code>2→3, 8→9, 9→10</code></p>';
  const subsetRows = (marks = {}) => [
    [marks.A0 || '→ A', '{0,2,4,6,7}', marks.Aa || '{1,8} → B', marks.Ab || '{3} → C'],
    ['B', '{0,1,2,4,5,7,8}', '{1,8} → B', marks.Bb || '{3,9} → D'],
    ['C', '{0,2,3,4,5,7}', '{1,8} → B', '{3} → C'],
    ['D', '{0,2,3,4,5,7,9}', '{1,8} → B', marks.Db || '{3,10} → E'],
    [marks.E0 || '+ E', '{0,2,3,4,5,7,10}', '{1,8} → B', '{3} → C'],
  ];
  const subsetHead = ['DFA state', 'NFA set', 'a: move → state', 'b: move → state'];

  window.courseLesson = {
    title: "DFA and NFA",
    intro: "Start from one circle and one arrow, and end by solving Contest 1 Q2 in the instructor's layout. One example, (a|b)*abb, threads through Thompson's construction, subset construction, minimization and a hand-written scanner.",
    sources: [
      { name: "TOC & Compiler Design Syllabus 2026(1).md", detail: "Lines 11–19 list the block: states, transitions and acceptance; DFA tracing for token recognition; NFA and ε transitions; NFA tracing; DFA/NFA/regex equivalence; Thompson construction (base, union, concatenation, star); subset construction; DFA minimization; manual scanner layout." },
      { name: "Lecture 04 - Notes.pdf", detail: "p. 4 Thompson idea; pp. 5–8 the four fragments (concatenation merges states, p. 7); pp. 9–10 (a|b)*abb with states 0–10; p. 12 the four subset steps; pp. 13–16 the ε-NFA worked example (01, 0124, 0134); p. 17 the (a+b)*abb exercise; p. 19 the partition method; pp. 20–21 minimization examples; pp. 23–25 combined scanner, maximal munch, retract and switch code." },
      { name: "references/NFA_to_DFA.pdf (handwritten handout)", detail: "pp. 1–3: her written layout — NFA table with an ε (closure of state) column, DFA table States | a | b with – start and + accepting, ∅ dead state with a, b loops, digit names such as 0123." },
      { name: "CD Contest 1 Subjective_2023.pdf · Q2", detail: "p. 2: the ε-NFA q1–q4 (6 marks). Construct an equivalent DFA, describe L, write the regex. Answer: 1234 →a 234 ⟲a, both accepting, L = a*." },
      { name: "The Compiler Notebook.html §§1.7–1.10, 1.15", detail: "DFA and NFA definitions, the ends-in-a DFA (Fig. 1.2), the identifier DFA, NFA tracing with sets. The lecture slides start at Thompson, so these definitions come from the Notebook." },
      { name: "subjects/compiler-design/notes/02-automata.md", detail: "Verified notes; worked answers for every example used here were re-checked by script for this lesson." },
    ],
    chapters: [
    { title: "By the end: Contest 1 Q2", time: 0, step: 1 },
    { title: "One state, one symbol, one arrow", time: 54.0, step: 4 },
    { title: "Trace a DFA to the last symbol", time: 151.7, step: 9 },
    { title: "NFA: choices and free ε moves", time: 250.6, step: 15 },
    { title: "Trace an NFA with a set of states", time: 333.1, step: 20 },
    { title: "Regex = NFA = DFA in power", time: 399.4, step: 24 },
    { title: "Thompson: regex → NFA", time: 448.4, step: 26 },
    { title: "Subset construction: NFA → DFA", time: 548.7, step: 33 },
    { title: "Minimize: merge twin states", time: 670.5, step: 42 },
    { title: "From DFA to a hand-written scanner", time: 748.5, step: 47 },
    { title: "Contest 1 Q2 in her layout", time: 822.1, step: 51 },
    { title: "What to write in the exam", time: 905.2, step: 55 }
  ],
    steps: [
      // ---------- 1 · hook and recap ----------
      {
        title: "The question you will solve",
        board: board(side(contestNfa({}),
          '<p class="is-focus">2. Construct an equivalent DFA for the provided non-deterministic machine, describe the language L recognized by it, and write the corresponding regular expression. <strong>(6 Marks)</strong></p>' +
          '<p>Contest 1 · Sep 2026 · 25 minutes · 15 marks</p>')),
        caption: "This is " + span('is-focus', "Contest 1 Q2") + ", worth 6 of 15 marks. By step 54 you will answer all three parts in the instructor's layout, starting from one circle and one arrow.",
        more: "Circles are states, arrows are transitions and ε arrows are free moves. Every one of these words is explained from scratch in the next chapter.",
      },
      {
        title: "Recap: alphabet, string, ε and one regex",
        board: board(table(['Word', 'Meaning', 'Example'], [
          ['Alphabet Σ', 'the symbols we may use', code('Σ = {a, b}')],
          ['String', 'a row of symbols', code('a b b')],
          ['ε', 'the empty string, zero symbols', code('|ε| = 0')],
          ['Regex', 'a rule for which strings belong', code('(a|b)*abb', 'is-focus')],
        ]) + tiles('b a b b', { 1: 'is-evidence', 2: 'is-evidence', 3: 'is-evidence' }) +
          '<p><code>a b b</code>: ' + span('is-hidden', 'matches, (a|b)* takes nothing') + '</p>'),
        caption: "The " + span('is-evidence', "fixed tail abb") + " must close the string, and (a|b)* allows any mix of a and b before it, even none. So " + span('is-focus', "(a|b)*abb") + " means every string over {a, b} that ends in abb.",
        predict: {
          prompt: "Which string matches <code>(a|b)*abb</code>?",
          options: ["a b b", "a b b a", "a b", "b a b"],
          correct: 0,
          explain: "(a|b)* may take zero symbols, and then abb matches the whole string.",
          wrong: { 1: "Its last symbol is a; the pattern must end with the three symbols a b b.", 2: "It has only two symbols; the fixed tail abb alone needs three.", 3: "It ends in a b, one b short of the tail abb." },
        },
      },
      {
        title: "The chain this block follows",
        board: board(flow([['(a|b)*abb', 'is-focus'], ['Thompson →'], ['NFA'], ['subset →'], ['DFA'], ['minimize →'], ['min DFA'], ['code →'], ['scanner']])),
        caption: "Each arrow is one procedure from " + span('is-evidence', "Lecture 04") + ". We follow " + span('is-focus', "(a|b)*abb") + " through every link, then finish with Contest 1 Q2.",
        more: "We write with the regex, build with the NFA, and run with the DFA.",
      },
      // ---------- 2 · states, transitions, acceptance ----------
      {
        title: "One state, one symbol, one arrow",
        keep: '',
        board: board(side(tinyDfa({ q1: 'is-focus', 'q0>q1': 'is-evidence', q0: 'is-done' }, false),
          tiles('a', { 0: 'is-evidence' }) + '<p>Before: on <code>q0</code>, read 0 / 1</p><p>After: on <code>q1</code>, read 1 / 1</p>')),
        caption: "The " + span('is-evidence', "input symbol a") + " matches the arrow q0 –a→ q1. The marker moves to " + span('is-focus', "q1") + " and the read count becomes 1 of 1, together.",
        more: "A <strong>state</strong> (circle) is what the machine remembers about the input so far. A <strong>transition</strong> (arrow) says: in this state, reading this symbol, go there.",
      },
      {
        title: "The whole “ends in a” machine",
        board: board(side(tinyDfa({ q1: 'is-focus', 'q1>q0': 'is-evidence' }),
          tiles('a b', { 0: 'is-done', 1: 'is-evidence' }) + '<p>Marker on <code>q1</code>; next symbol <code>b</code> goes to ' + span('is-hidden', 'q0') + '</p>')),
        caption: "Every state here has exactly " + span('is-evidence', "one arrow per symbol") + ", so the next state is never a guess. The double ring on " + span('is-focus', "q1") + " means accept if the input ends there.",
        more: "A DFA is like a board game where each dice face allows exactly one legal move. Source: Notebook Fig. 1.2; it is also the result of Lecture 04 p. 20.",
        predict: {
          prompt: "The marker is on <code>q1</code> and the next symbol is <code>b</code>. Where does it go?",
          options: ["q0", "q1", "Nowhere: the machine is stuck", "A dead state"],
          correct: 0,
          explain: "The only b arrow leaving q1 is q1 –b→ q0, so the marker goes back to q0.",
          wrong: { 1: "The loop on q1 is labelled a, not b.", 2: "Every state of this DFA has a b arrow; q1 –b→ q0 is drawn below the states.", 3: "This machine has no dead state; the b arrow from q1 leads to q0." },
        },
      },
      {
        title: "Start, accept and the δ table",
        board: board(side(tinyDfa({ q1: 'is-evidence' }),
          table(['δ', 'a', 'b'], [['→ q0', 'q1', 'q0'], [['+ q1', 'is-focus'], 'q1', 'q0']]) +
          '<p><code>M = (Q, Σ, δ, q0, F)</code></p>')),
        caption: "The arrow from nowhere marks the start and the " + span('is-evidence', "double ring") + " marks accepting. On paper write the δ table with → on the start row and " + span('is-focus', "+ on accepting rows") + ".",
        more: "Q = {q0, q1}, Σ = {a, b}, δ : Q × Σ → Q gives exactly one state, q0 = start, F = {q1}. Her handwritten notes mark the start with –.",
      },
      {
        title: "A missing arrow means a dead state",
        board: board(side(identDfa({ dead: 'is-focus', 'S>dead': 'is-clash' }),
          '<p><code>identifier = letter (letter | digit)*</code></p><p>' + code('dead') + ': not accepting, loops on every symbol</p>')),
        caption: "A " + span('is-evidence', "digit first") + " breaks letter(letter|digit)*. That arrow goes to the " + span('is-focus', "dead state") + ", which loops on every symbol and never accepts.",
        more: "In her handout the dead state is written ∅ with an a, b self-loop (NFA_to_DFA p. 2). Many textbooks leave it undrawn, but the arrow is still there.",
      },
      {
        title: "Exam card: what a DFA is",
        board: board(examCard({
          question: "Likely form (no past paper asks this alone): “Define a DFA. Draw a DFA over {a, b} that accepts strings ending in a, and give its transition table.”",
          recipe: ["Write M = (Q, Σ, δ, q0, F) and say δ gives exactly one state.", "Name each state by what it remembers.", "Draw one arrow per symbol from every state.", "Send missing arrows to a dead state.", "Mark → start and + accepting in the table."],
          layout: "5-tuple, diagram with a start arrow and double rings, then a table <code>state | a | b</code>.",
          traps: ["Leaving a state without an arrow for some symbol.", "Drawing the dead state as accepting.", "Accepting because the path touched a double ring mid-string."],
        })),
        caption: "A DFA has " + span('is-evidence', "one arrow per symbol per state") + ". " + span('is-focus', "Write the 5-tuple, the diagram and the table") + ", with the dead state where the pattern says no.",
      },
      // ---------- 3 · DFA tracing ----------
      {
        title: "Meet the abb DFA",
        keep: '<p><strong>abb DFA</strong> · <code>q0</code> nothing useful · <code>q1</code> just read a · <code>q2</code> just read ab · <code>q3</code> just read abb (accepting)</p>',
        board: board(abbDfa({ q3: 'is-focus' })),
        caption: "Each state stores " + span('is-evidence', "how much of abb was just read") + ": none, a, ab or abb. Only " + span('is-focus', "q3") + " is accepting, so this DFA accepts strings ending in abb.",
        more: "You will derive this exact machine yourself in chapter 9, by minimizing the subset-construction DFA.",
      },
      {
        title: "Trace aabb: loops still read",
        board: board(side(abbDfa({ 'q1>q1': 'is-done', 'q0>q1': 'is-done', 'q1>q2': 'is-evidence' }),
          tiles('a a b b', { 0: 'is-done', 1: 'is-done', 2: 'is-evidence' }) +
          trace([['q0', 'a', 'q1'], ['q1', 'a', 'q1'], ['q1', ['b', 'is-evidence'], ['q2', 'is-hidden is-focus']]]))),
        caption: "The " + span('is-evidence', "loop on q1") + " consumed the second a, so two of four symbols are read. The third symbol b is read from " + span('is-focus', "q1") + ".",
        predict: {
          prompt: "The marker is on <code>q1</code> and the next symbol is <code>b</code>. Type the next state.",
          answer: ["q2"],
          ignoreCase: true,
          explain: "q1 –b→ q2: the machine has now just read ab, and the last b then gives q3, so aabb is accepted.",
        },
      },
      {
        title: "abba: passing through q3 is not enough",
        board: board(side(abbDfa({ 'q3>q1': 'is-evidence' }),
          tiles('a b b a', { 0: 'is-done', 1: 'is-done', 2: 'is-done', 3: 'is-evidence' }) +
          trace([['q0', 'a', 'q1'], ['q1', 'b', 'q2'], ['q2', 'b', 'q3'], ['q3', ['a', 'is-evidence'], ['q1', 'is-hidden is-focus']]]) +
          '<p>Verdict: ' + span('is-hidden', 'reject') + '</p>')),
        caption: "After " + span('is-evidence', "abb") + " the marker is on the double ring q3, but one a is still unread. Only the " + span('is-focus', "state after the last symbol") + " decides acceptance.",
        predict: {
          prompt: "Is <code>abba</code> accepted?",
          options: ["Reject: the last a ends on q1", "Accept: it reached q3 after abb", "Accept: it contains abb", "Reject: the DFA gets stuck on the last a"],
          correct: 0,
          explain: "q3 –a→ q1, and q1 is a single ring, so the string is rejected.",
          wrong: { 1: "Acceptance is judged after the last symbol; the final a moves q3 –a→ q1.", 2: "The language is strings that end in abb, not strings that contain it.", 3: "q3 has an a arrow (q3 –a→ q1); a complete DFA never gets stuck." },
        },
      },
      {
        title: "Token recognition: count2 and 2count",
        keep: '',
        board: board(side(identDfa({ dead: 'is-focus', 'S>dead': 'is-evidence' }),
          '<p>' + code('count2') + ': S –letter→ ID, then ID loops → <strong>accept</strong></p>' +
          tiles('2 c o u n t', { 0: 'is-evidence' }) + '<p>' + code('2count') + ': ' + span('is-hidden', 'reject: S –digit→ dead, dead loops') + '</p>')),
        caption: "count2 starts with a " + span('is-evidence', "letter") + " and loops on ID, so it is an identifier. 2count starts with a digit, so its first move is S –digit→ " + span('is-focus', "dead") + ".",
        predict: {
          prompt: "What happens to <code>2count</code>?",
          options: ["Reject: 2 sends S to dead, and dead loops", "Accept: the rest, count, is a valid identifier", "Reject: the DFA has no arrow for 2", "Accept: it ends on a letter"],
          correct: 0,
          explain: "The first move is S –digit→ dead, and dead loops on every symbol, so the string ends on a non-accepting state.",
          wrong: { 1: "The DFA cannot skip the 2; S –digit→ dead happens first and dead never leaves.", 2: "A complete DFA has the arrow: S –digit→ dead. Missing arrows go to the dead state.", 3: "Once in dead, letters loop back to dead; the last symbol does not rescue it." },
        },
      },
      {
        title: "Describe the language from the state meanings",
        keep: '<p><strong>abb DFA</strong> · <code>q0</code> nothing useful · <code>q1</code> just read a · <code>q2</code> just read ab · <code>q3</code> just read abb (accepting)</p>',
        board: board(table(['State', 'Meaning', 'Accepting?'], [
          ['q0', 'nothing useful yet', 'no'], ['q1', 'just read a', 'no'], ['q2', 'just read ab', 'no'],
          [['q3', 'is-evidence'], ['just read abb', 'is-evidence'], 'yes'],
        ]) + '<p class="is-focus"><code>L = { w ∈ {a, b}* : w ends in abb }</code></p>'),
        caption: "Only " + span('is-evidence', "q3, just read abb") + ", is accepting. So " + span('is-focus', "L = all strings over {a, b} ending in abb") + ", the same set as (a|b)*abb.",
        more: "This is how Contest 1 Q2 wants L: name each DFA state by what it means, then read the language off the accepting ones (Lecture 04 p. 16 does this for 01 / 0124 / 0134).",
      },
      {
        title: "Exam card: trace a DFA",
        keep: '',
        board: board(examCard({
          question: "Likely form: “Trace abba and aabb on the given DFA. State whether each is accepted, and describe L.”",
          recipe: ["Put the marker on the start state.", "Read one symbol, follow its single arrow.", "Count every step, loops included.", "After the last symbol, check for a double ring.", "Name each state's meaning; read L from the accepting ones."],
          layout: "Table <code>Step | State | Read | Next</code>, then “accept, q3 ∈ F” or “reject”, then L in words.",
          traps: ["Accepting because the path passed through an accepting state.", "Skipping a step on a loop.", "Describing “contains abb” instead of “ends in abb”."],
        })),
        caption: "A trace has " + span('is-evidence', "one row per symbol") + ". " + span('is-focus', "Judge only the final state") + ", then describe L from what each state means.",
      },
      // ---------- 4 · NFA and ε ----------
      {
        title: "Same language, fewer arrows: an NFA",
        board: board(smallNfa({ 'p0>p0': 'is-evidence', 'p0>p1': 'is-evidence', p1: 'is-focus' })),
        caption: "From p0, " + span('is-evidence', "a has two arrows") + ": the loop and p0 –a→ p1. And " + span('is-focus', "p1 has no a arrow") + " at all, which a DFA never allows.",
        more: "Picture cloning yourself at every fork: one clone per arrow. A clone with no arrow to follow vanishes. If any clone ends on an accepting state, the string is accepted.",
      },
      {
        title: "The three freedoms of an NFA",
        board: board(table(['', 'DFA', 'NFA'], [
          ['Arrows per (state, symbol)', 'exactly one', ['zero, one or many', 'is-evidence']],
          ['ε arrows', 'not allowed', ['allowed', 'is-evidence']],
          ['Tracing keeps', 'one state', 'a set of states'],
          ['Accept when', 'the single path ends in F', 'at least one path ends in F'],
          ['δ', code('Q × Σ → Q'), code('Q × (Σ ∪ {ε}) → P(Q)', 'is-focus')],
        ])),
        caption: "An NFA may have " + span('is-evidence', "many, one or no arrows per symbol, plus ε arrows") + ". So its δ returns a " + span('is-focus', "set of states") + ", possibly empty.",
        more: "P(Q) is the set of all subsets of Q. NFAs are easy to build from a regex (Thompson); DFAs are fast to run.",
      },
      {
        title: "An ε arrow reads nothing",
        board: board(side(epsNfa({ r1: 'is-focus', 'r0>r1': 'is-evidence', r0: 'is-done' }),
          tiles('a') + '<p>After r0 –ε→ r1: read ' + span('is-hidden', '0 / 1') + '</p>')),
        caption: "The " + span('is-evidence', "ε label") + " means the empty string, a free teleport. The marker moves r0 → " + span('is-focus', "r1") + " before any symbol is read.",
        predict: {
          prompt: "After the marker follows <code>r0 –ε→ r1</code>, what is the read count?",
          options: ["Still 0 of 1", "1 of 1", "1 of 1, but only because r1 is the next state", "ε arrows can only be used after a symbol is read"],
          correct: 0,
          explain: "ε is the empty string, so following it consumes no input; only the later a raises the count to 1.",
          wrong: { 1: "That would mean the ε arrow consumed the a; ε reads nothing.", 2: "Which state you land on never changes the count; only reading a symbol does.", 3: "ε moves are free at any time, including before the first symbol." },
        },
      },
      {
        title: "ε-closure includes the state itself",
        board: board(side(epsNfa({ 'r0>r1': 'is-evidence' }),
          table(['State', 'ECLOSE'], [['r0', '{r0, r1}'], ['r1', ['{r1}', 'is-hidden is-focus']], ['r2', '{r2}']]))),
        caption: "Follow " + span('is-evidence', "only ε arrows") + ", any number of times, including zero. ECLOSE(r0) = {r0, r1}; now find " + span('is-focus', "ECLOSE(r1)") + ".",
        more: "Her slide name for ε-closure is ECLOSE (Lecture 04 p. 12).",
        predict: {
          prompt: "Type <code>ECLOSE(r1)</code> as a set, e.g. <code>{r0,r1}</code>.",
          answer: ["{r1}", "r1"],
          ignoreCase: true,
          explain: "r1 has no ε arrows, but zero ε moves is allowed, so r1 itself is the whole closure.",
        },
      },
      {
        title: "Exam card: NFA and ε",
        board: board(examCard({
          question: "Likely form: “Differentiate DFA and NFA. Find the ε-closure of every state of the given NFA.”",
          recipe: ["DFA: δ gives exactly one state; NFA: δ gives a set, and ε is allowed.", "For each state, start the closure with the state itself.", "Follow ε arrows repeatedly, adding each state reached.", "Stop when nothing new is added.", "Write the closure as a set in the NFA table's ε-closure column."],
          layout: "A DFA/NFA comparison table, then <code>state | a | b | ε-closure</code>.",
          traps: ["Leaving the state itself out of its own closure.", "Treating ε as a symbol that uses up input.", "Following a real symbol arrow while computing a closure."],
        })),
        caption: "An NFA allows " + span('is-evidence', "choice, missing arrows and ε") + ". " + span('is-focus', "ECLOSE starts with the state itself") + " and follows ε arrows only.",
      },
      // ---------- 5 · NFA tracing ----------
      {
        title: "Track the set of current states",
        board: board(side(smallNfa({ p0: 'is-evidence', p1: 'is-done', 'p0>p1': 'is-evidence', 'p0>p0': 'is-evidence' }),
          tiles('a a b b', { 0: 'is-done', 1: 'is-evidence' }) +
          table(['Read', 'Set of current states'], [['start', '{p0}'], ['a', '{p0, p1}'], [['a', 'is-evidence'], ['{p0, p1}', 'is-hidden is-focus']]]))),
        caption: "From the set {p0, p1}, only " + span('is-evidence', "p0 has a arrows") + ": the loop and p0 –a→ p1. The clone on p1 vanishes, giving the " + span('is-focus', "new set") + ".",
        predict: {
          prompt: "The set is <code>{p0, p1}</code> and the next symbol is <code>a</code>. What is the new set?",
          options: ["{p0, p1}", "{p0, p1, p2}", "{p1}", "{p0}"],
          correct: 0,
          explain: "p0 –a→ p0 and p0 –a→ p1 give {p0, p1}; the clone on p1 has no a arrow and vanishes.",
          wrong: { 1: "p2 is reached only on b (p1 –b→ p2), and the next symbol is a.", 2: "The NFA does not commit to one path; the clone on p0 also takes its a-loop and stays.", 3: "p0 –a→ p1 still fires from p0, so a fresh clone lands on p1." },
        },
      },
      {
        title: "Finish aabb: one accepting clone is enough",
        board: board(side(smallNfa({ p0: 'is-done', p3: 'is-evidence' }),
          table(['Read', 'Set of current states'], [['start', '{p0}'], ['a', '{p0, p1}'], ['a', '{p0, p1}'], ['b', '{p0, p2}'],
            [['b', 'is-evidence'], ['{p0, p3} → accept', 'is-focus']]]))),
        caption: "The final set contains the accepting state " + span('is-evidence', "p3") + ". One accepting clone is enough, so " + span('is-focus', "aabb is accepted") + "; an empty set would mean reject.",
      },
      {
        title: "With ε: move, then close",
        board: board(table(['state', 'a', 'b', 'ε-closure'], [
          ['q0', 'q0', 'q0, q2', ['q0, q1', 'is-evidence']], ['q1', '–', 'q2, q4', 'q1'], ['q2', 'q3', '–', 'q2'],
          ['q3', '–', '–', 'q3, q4'], ['q4', 'q3', '–', 'q4'],
        ]) + table(['Read', 'move', 'ε-closure = new set'], [
          ['start', '–', ['{q0, q1}', 'is-hidden is-focus']], ['a', '{q0}', '{q0, q1}'], ['b', '{q0, q2, q4}', '{q0, q1, q2, q4} → accept (q4)'],
        ])),
        caption: "The arrow " + span('is-evidence', "q0 –ε→ q1") + " fires before any symbol is read. So the trace starts from " + span('is-focus', "ECLOSE(q0)") + ", and each symbol is a move followed by a closure.",
        more: "This is her Lecture 04 p. 13 NFA (accepting q3 and q4) and her p. 14 table. Her slide says: “Before reading the first symbol, the NFA already sits in ECLOSE(q0) — not just q0 itself.”",
        predict: {
          prompt: "Type the start set of this trace, e.g. <code>{q0,q2}</code>.",
          answer: ["{q0,q1}", "q0,q1", "{q1,q0}", "01"],
          ignoreCase: true,
          explain: "ECLOSE(q0) = {q0, q1}: q0 itself plus q1 by the ε arrow.",
        },
      },
      {
        title: "Exam card: trace an NFA",
        board: board(examCard({
          question: "Likely form: “Is the string ab accepted by the given NFA? Show the set of states after each symbol.”",
          recipe: ["Start set = ECLOSE(start).", "For the next symbol, take move(set, symbol).", "Close the result under ε.", "Repeat for every symbol.", "Accept if the final set contains any accepting state; ∅ means reject."],
          layout: "Table <code>Read | move | ε-closure</code>, last row marked accept or reject with the reason.",
          traps: ["Following one path only, as if the NFA must choose.", "Forgetting to close after each move.", "Starting from {q0} instead of ECLOSE(q0)."],
        })),
        caption: "An NFA trace keeps a " + span('is-evidence', "set") + ". " + span('is-focus', "Move, then ε-close, every symbol") + "; accept if any state in the final set accepts.",
      },
      // ---------- 6 · equivalence ----------
      {
        title: "Regex, NFA and DFA have the same power",
        board: board(flow([['(a|b)*abb', 'is-evidence'], ['Thompson →'], ['NFA'], ['subset →'], ['DFA'], ['read L back →'], ['regex']]) +
          table(['Form', 'Example for “ends in abb”', 'Good for'], [
            ['Regex', code('(a|b)*abb'), 'writing'], ['NFA', 'p0–p3 (4 states)', 'building'],
            ['DFA', 'q0–q3 (4 states)', 'running'],
            ['Size', ['n NFA states → up to 2ⁿ DFA states', 'is-focus'], 'the only price'],
          ]) + '<p>Languages only an NFA can accept: ' + span('is-hidden', 'none') + '</p>'),
        caption: "The regex, the NFA and the DFA all define " + span('is-evidence', "strings ending in abb") + ". All three describe exactly the regular languages; only their " + span('is-focus', "size") + " can differ.",
        predict: {
          prompt: "Can an NFA accept a language that no DFA accepts?",
          options: ["No: every NFA has an equivalent DFA", "Yes: NFAs can guess", "Yes: ε arrows add power", "No, but only for NFAs without ε arrows"],
          correct: 0,
          explain: "Subset construction builds a DFA with one state per set of NFA states, so nothing an NFA accepts is out of reach.",
          wrong: { 1: "Guessing is simulated exactly by tracking the set of possible states.", 2: "ε arrows are absorbed by ε-closure inside subset construction; they add convenience, not power.", 3: "The equivalence holds for ε-NFAs too; Contest 1 Q2 converts one." },
        },
      },
      {
        title: "Exam card: equivalence",
        board: board(examCard({
          question: "Likely MCQ: “Which is true? (a) DFA ⊂ NFA in power (b) every NFA has an equivalent DFA (c) some regex has no NFA (d) subset construction always reduces states.”",
          recipe: ["Regex → NFA: Thompson's construction.", "NFA → DFA: subset construction.", "DFA → smaller DFA: minimization.", "DFA → language/regex: read the state meanings."],
          layout: "One line: regex ≡ NFA ≡ DFA (all describe the regular languages); state the 2ⁿ bound if asked.",
          traps: ["Thinking nondeterminism adds power.", "Thinking subset construction shrinks the machine (it can blow up to 2ⁿ).", "Forgetting that ε-NFAs are included."],
        })),
        caption: "Answer (b): " + span('is-evidence', "every NFA has an equivalent DFA") + ". " + span('is-focus', "Regex, NFA and DFA are equal in power") + "; the DFA may be larger.",
      },
      // ---------- 7 · Thompson ----------
      {
        title: "Thompson base cases",
        keep: '<p><strong>Build</strong> <code>(a|b)*abb</code> inside out: <code>a</code>, <code>b</code>, <code>a|b</code>, <code>(a|b)*</code>, then concatenate <code>a</code>, <code>b</code>, <code>b</code>. Precedence: * before concatenation before |.</p>',
        board: board(side(
          '<p><strong>N(ε)</strong></p>' + fa({ w: 230, h: 90, states: { i: [50, 45, false], f: [180, 45, true] }, edges: [['i', 'f', 'ε']], start: ['i', 180], aria: 'N(epsilon): i to accepting f by epsilon.' }),
          '<p><strong>N(a)</strong></p>' + fa({ w: 230, h: 90, states: { i: [50, 45, false], f: [180, 45, true] }, edges: [['i', 'f', 'a']], start: ['i', 180], mark: { 'i>f': 'is-focus' }, aria: 'N(a): i to accepting f on a.' }))),
        caption: "Every fragment has " + span('is-evidence', "one start and one accept state") + ". The base pieces are i –ε→ f and " + span('is-focus', "i –a→ f") + ", two states each.",
        more: "Lecture 04 p. 4: fragments plug into each other like Lego, using ε-transitions, and larger fragments never modify smaller ones.",
      },
      {
        title: "Union N(s | t): wrap both pieces",
        board: board(table(['Piece', 'What it adds'], [
          [['new start i', 'is-focus'], 'i –ε→ start(N(s)), i –ε→ start(N(t))'],
          ['new accept f', 'accept(N(s)) –ε→ f, accept(N(t)) –ε→ f'],
          [['N(s), N(t)', 'is-evidence'], 'unchanged, only wrapped'],
        ]) + '<p>Count: <strong>+2 states, 4 ε arrows</strong></p>'),
        caption: "The pieces " + span('is-evidence', "N(s) and N(t)") + " are never changed, so a " + span('is-focus', "new start i and new accept f") + " wrap them with four ε arrows.",
        more: "The new start “guesses” which alternative to try (Lecture 04 p. 6).",
      },
      {
        title: "Concatenation N(st): merge, add nothing",
        board: board(flow([['N(s)'], [span('is-evidence', 'accept(s) = start(t)') + ' · ' + span('is-hidden', 'merged into one state')], ['N(t)']]) +
          '<p>New states added: ' + span('is-hidden is-focus', '0') + '</p>'),
        caption: "Her slide draws " + span('is-evidence', "accept(N(s)) and start(N(t))") + " as one shared state. Count the " + span('is-focus', "new states") + " concatenation adds.",
        predict: {
          prompt: "How many new states does her concatenation fragment add?",
          options: ["0", "1", "2", "4"],
          correct: 0,
          explain: "accept(N(s)) and start(N(t)) are merged into one state, so no state and no ε arrow is added (Lecture 04 p. 7).",
          wrong: { 1: "There is no new junction state; accept(s) itself becomes start(t).", 2: "A new i and f is what union and star add; concatenation reuses the ends of s and t.", 3: "Four is the number of ε arrows union adds, not states." },
        },
      },
      {
        title: "Star N(s*): skip and repeat",
        board: board(table(['Arrow', 'Why'], [
          ['i –ε→ start(N(s))', 'enter s'],
          ['accept(N(s)) –ε→ f', 'leave after a copy of s'],
          [['i –ε→ f (skip)', 'is-focus'], 'zero copies, so ε ∈ L(s*)'],
          [['accept(N(s)) –ε→ start(N(s)) (repeat)', 'is-evidence'], 'one more copy'],
        ]) + '<p>Count: <strong>+2 states, 4 ε arrows</strong></p>'),
        caption: "The " + span('is-focus', "skip arrow i –ε→ f") + " gives zero repeats, so s* accepts ε. The " + span('is-evidence', "repeat arrow") + " from accept(s) back to start(s) allows another copy.",
      },
      {
        title: "Build (a|b)*: states 0–7",
        board: board(thompson({ 6: 'is-new', 7: 'is-focus', 0: 'is-done', 1: 'is-done', 2: 'is-done', 3: 'is-done', '6>7': 'is-evidence', '5>4': 'is-evidence' }, 7)),
        caption: "Pieces " + span('is-evidence', "0–1 (a) and 2–3 (b)") + " join in union 4–5. The star adds " + span('is-focus', "6 and 7") + ": 6 –ε→ 4, 5 –ε→ 7, the skip 6 –ε→ 7 and the repeat 5 –ε→ 4.",
        more: "This is her Lecture 04 p. 9 figure. State 7 is, for now, the accept state of (a|b)*.",
      },
      {
        title: "Append abb: states 8–10",
        board: board(thompson({ 7: 'is-evidence', 10: 'is-focus', 8: 'is-new', 9: 'is-new' }) +
          '<p>Total states: ' + span('is-hidden', '11 (0–10)') + ' · start 6 · accept only 10</p>'),
        caption: span('is-evidence', "State 7") + " becomes the junction, so it stops being accepting. The tail adds 7 –a→ 8 –b→ 9 –b→ " + span('is-focus', "10") + ", the only accepting state.",
        predict: {
          prompt: "How many states does the finished NFA for <code>(a|b)*abb</code> have? Type a number.",
          answer: ["11"],
          explain: "States 0–7 build (a|b)*, and the tail adds 8, 9 and 10, because concatenation reuses 7 as the start of the a piece.",
        },
      },
      {
        title: "Exam card: Thompson's construction",
        board: board(examCard({
          question: "Likely form (Lecture 04 pp. 9–10, p. 17): “Construct an NFA for (a|b)*abb using Thompson's construction.”",
          recipe: ["Bracket the regex: * before concatenation before |.", "Base piece for each symbol, numbered in order (0–1, 2–3, …).", "Union: new i, f; 4 ε arrows.", "Star: new i, f; enter, leave, skip and repeat.", "Concatenation: merge accept(s) with start(t).", "Check: one start, one accept."],
          layout: "One diagram with every state numbered and every arrow labelled; state the start and accept.",
          traps: ["Adding an ε arrow (and a state) for concatenation.", "Forgetting the skip arrow, so s* rejects ε.", "Leaving 7 marked accepting after appending abb."],
        })),
        caption: "Each operator has " + span('is-evidence', "one fixed fragment") + ". " + span('is-focus', "Union and star add 2 states; concatenation merges") + "; (a|b)*abb gives 11 states.",
      },
      // ---------- 8 · subset construction ----------
      {
        title: "Subset construction: her four steps",
        keep: thompsonKeep,
        board: board(table(['#', 'Step', 'Meaning'], [
          ['1', 'ECLOSE(T)', 'every NFA state reachable from set T using only ε'],
          ['2', 'move(T, a)', 'every NFA state reachable from T on one a arrow'],
          ['3', ['Start state', 'is-evidence'], 'ECLOSE({NFA start})'],
          ['4', ['Build & repeat', 'is-focus'], 'for each new T and symbol a: ECLOSE(move(T, a)); accepting iff T holds an NFA accept'],
        ])),
        caption: "Each DFA state is a " + span('is-evidence', "set of NFA states") + ", the whole team of clones. Her four steps end with " + span('is-focus', "build and repeat until no new set appears") + ".",
        more: "Lecture 04 p. 12, “From Many Guesses to One Deterministic Path”.",
      },
      {
        title: "Start state A = ECLOSE(6)",
        board: board(thompson({ 6: 'is-evidence', '6>4': 'is-evidence', '6>7': 'is-evidence', '4>0': 'is-evidence', '4>2': 'is-evidence' }) +
          '<p><code>A = ECLOSE(6) = </code>' + span('is-hidden is-focus', '{0, 2, 4, 6, 7}') + '</p>'),
        caption: "From " + span('is-evidence', "6") + ", ε arrows reach 4 and 7, and from 4 they reach 0 and 2. Write this closure as the start state " + span('is-focus', "A") + ".",
        predict: {
          prompt: "Type <code>ECLOSE(6)</code>, the DFA start state A, e.g. <code>{0,1,2}</code>.",
          answer: ["{0,2,4,6,7}", "0,2,4,6,7", "02467"],
          explain: "6 itself, then 4 and 7 by ε, then 0 and 2 from 4; 7 has no ε arrow, so A = {0, 2, 4, 6, 7}.",
        },
      },
      {
        title: "A on a → B",
        board: board(thompson({ '0>1': 'is-evidence', '7>8': 'is-evidence', 1: 'is-new', 8: 'is-new' }) +
          table(subsetHead, [subsetRows({ Aa: ['{1,8} → B', 'is-focus'] })[0]])),
        caption: "In A, only " + span('is-evidence', "0 –a→ 1 and 7 –a→ 8") + " read a, so move(A, a) = {1, 8}. Closing it gives " + span('is-focus', "B = {0,1,2,4,5,7,8}") + ", a new row.",
        more: "Closure of {1, 8}: 1 → 5 → 4 and 7, then 4 → 0 and 2.",
      },
      {
        title: "A on b → C",
        board: board(thompson({ '2>3': 'is-evidence', 3: 'is-new' }) +
          table(subsetHead, [subsetRows({ Ab: [span('is-hidden', '{3} → C = {0,2,3,4,5,7}'), 'is-focus'] })[0]])),
        caption: "In A, only " + span('is-evidence', "2 –b→ 3") + " reads b, so move(A, b) = {3}. Find the " + span('is-focus', "entry") + " for row A, column b: the closure of that move.",
        predict: {
          prompt: "Type the entry for row A, column b as a set (the closure of the move).",
          answer: ["{0,2,3,4,5,7}", "0,2,3,4,5,7", "023457"],
          explain: "3 –ε→ 5, 5 –ε→ 4 and 7, 4 –ε→ 0 and 2, giving {0,2,3,4,5,7} = C, a new set.",
        },
      },
      {
        title: "Row B: a new set D",
        board: board(thompson({ '2>3': 'is-evidence', '8>9': 'is-evidence', 9: 'is-new' }) +
          table(subsetHead, subsetRows({ Bb: ['{3,9} → D', 'is-focus'] }).slice(0, 2))),
        caption: "From B, " + span('is-evidence', "2 –b→ 3 and 8 –b→ 9") + " fire, so move(B, b) = {3, 9}. Its closure {0,2,3,4,5,7,9} is new: " + span('is-focus', "D") + ".",
        more: "B on a: 0 –a→ 1 and 7 –a→ 8 again, so {1, 8} closes back to B.",
      },
      {
        title: "Rows C and D: reaching 10",
        board: board(thompson({ '9>10': 'is-evidence', 10: 'is-new' }) +
          table(subsetHead, subsetRows({ Db: ['{3,10} → E', 'is-focus'] }).slice(0, 4))),
        caption: "From D, " + span('is-evidence', "9 –b→ 10") + " reaches the NFA accept state. So move(D, b) = {3, 10} closes to a new set " + span('is-focus', "E") + ".",
        more: "C on a → B and C on b → C, because C contains 0, 2 and 7 like A does.",
      },
      {
        title: "Row E, and which rows accept",
        board: board(table(subsetHead, subsetRows({ E0: [span('is-hidden', '+ E'), 'is-focus'] })) +
          '<p>NFA accept state: ' + code('10', 'is-evidence') + '</p>'),
        caption: "E's moves give " + span('is-evidence', "B and C") + ", which already exist, so no new set appears. Now mark the " + span('is-focus', "accepting rows") + ".",
        predict: {
          prompt: "Which DFA states are accepting?",
          options: ["Only E", "D and E", "All five", "None until the DFA is minimized"],
          correct: 0,
          explain: "A DFA state accepts iff its set contains an NFA accept state, and only E = {0,2,3,4,5,7,10} contains 10.",
          wrong: { 1: "D = {0,2,3,4,5,7,9} has no 10; it is one b short.", 2: "Accepting requires the NFA accept state 10 in the set, and only E has it.", 3: "Acceptance is marked now, in the subset table; minimization comes later." },
        },
      },
      {
        title: "The DFA in her layout",
        board: board(side(table(['States', 'a', 'b'], [
          [['→ A', 'is-evidence'], 'B', 'C'], ['B', 'B', 'D'], ['C', 'B', 'C'], ['D', 'B', 'E'], [['+ E', 'is-evidence'], 'B', 'C'],
        ]), subsetDfa({ E: 'is-focus' }))),
        caption: "Mark " + span('is-evidence', "→ on A and + on E") + ", then draw the " + span('is-focus', "5-state DFA") + ". An empty move would become ∅, a dead state with a, b self-loops.",
        more: "Her names concatenate digits (01, 0124, 0134). Here the state 10 would make digit names ambiguous, so letters A–E stand for the sets, as in the Notebook §1.12 solution of her p. 17 exercise.",
      },
      {
        title: "Exam card: subset construction",
        keep: '',
        board: board(examCard({
          question: "As printed (Contest 1 Q2): “Construct an equivalent DFA for the provided non-deterministic machine…” (6 marks).",
          recipe: ["NFA table: <code>state | a | b | ε-closure</code>.", "Start = ECLOSE(NFA start).", "Each entry = ECLOSE(move(T, x)); a new set opens a new row.", "Empty move → ∅ dead state with self-loops.", "+ on every set containing an NFA accept state.", "Draw the DFA."],
          layout: "ε-closure table, DFA table <code>States | a | b</code> with – or → and +, then the diagram.",
          traps: ["Starting from {q0} instead of its ε-closure.", "Writing the move set without closing it.", "Marking a set accepting only if all its states accept."],
        })),
        caption: "Every entry is " + span('is-evidence', "the closure of a move") + ". " + span('is-focus', "Start from ECLOSE(start), mark + on any set with an accept state") + ", and stop when no new set appears.",
      },
      // ---------- 9 · minimization ----------
      {
        title: "Twins, and the first split",
        keep: '<p><strong>DFA</strong> · <code>→A: a→B, b→C</code> · <code>B: a→B, b→D</code> · <code>C: a→B, b→C</code> · <code>D: a→B, b→E</code> · <code>+E: a→B, b→C</code></p>',
        board: board(table(['Group', 'States', 'Reason'], [
          ['G₁ accepting', ['{E}', 'is-evidence'], 'accepts the empty rest of input'],
          ['G₂ non-accepting', ['{A, B, C, D}', 'is-evidence'], 'rejects the empty rest of input'],
        ]) + '<p class="is-focus">Pass 0: <code>{A, B, C, D} | {E}</code></p>'),
        caption: "On the empty rest of input, " + span('is-evidence', "E accepts and A–D reject") + ", so they can never merge. Pass 0 is " + span('is-focus', "{A, B, C, D} | {E}") + ".",
        more: "Twins are states that give the same answer for every possible rest of the input, like two rooms that behave identically. Lecture 04 p. 19, step 1.",
      },
      {
        title: "Pass 1: which state splits?",
        board: board(table(['State', 'a → group', 'b → group'], [
          ['A', 'B ∈ G₂', 'C ∈ G₂'], ['B', 'B ∈ G₂', 'D ∈ G₂'], ['C', 'B ∈ G₂', 'C ∈ G₂'],
          [['D', 'is-focus'], 'B ∈ G₂', ['E ∈ ' + span('is-hidden', 'G₁'), 'is-evidence']],
        ])),
        caption: "Write " + span('is-evidence', "the group each symbol leads to") + ", not the state. A state whose pattern differs from the rest of its group must " + span('is-focus', "split off") + ".",
        predict: {
          prompt: "Type the state that splits off from {A, B, C, D} in pass 1.",
          answer: ["D"],
          ignoreCase: true,
          explain: "D –b→ E lands in G₁, while A, B and C go to G₂ on both symbols.",
        },
      },
      {
        title: "Pass 2 splits B; pass 3 changes nothing",
        board: board(table(['Pass', 'Groups', 'Deciding pattern'], [
          ['1', '{A, B, C} {D} {E}', ['B –b→ D (D is its own group now)', 'is-evidence']],
          ['2', '{A, C} {B} {D} {E}', 'A and C: a → B, b → {A, C}'],
          ['3', ['no split: stop', 'is-focus'], 'merge A and C'],
        ])),
        caption: "With D alone, " + span('is-evidence', "B –b→ D") + " differs from A and C, so B splits. A and C both go to B on a and to {A, C} on b, so " + span('is-focus', "nothing splits: stop") + ".",
      },
      {
        title: "Read off the minimum DFA",
        board: board(abbDfa({ AC: 'is-focus', E: 'is-evidence' }, ['AC', 'B', 'D', 'E']) +
          '<p><code>AC = q0 · B = q1 · D = q2 · E = q3</code></p>'),
        caption: "The group holding A is the start and the group holding " + span('is-evidence', "E") + " accepts. The " + span('is-focus', "4-state result") + " is exactly the q0–q3 machine you traced in step 9.",
      },
      {
        title: "Exam card: minimization",
        keep: '',
        board: board(examCard({
          question: "Likely form (Lecture 04 pp. 20–21): “Minimize the given DFA. Show the partitions.”",
          recipe: ["Remove unreachable states; add ∅ if a move is missing.", "Pass 0: accepting | non-accepting.", "For each state, write the GROUP each symbol leads to.", "Split states whose group patterns differ.", "Repeat until a pass splits nothing.", "Merge each group; start = group with old start, + = groups with old accepting."],
          layout: "Partition lines (Pass 0, 1, …), then the minimized table and diagram.",
          traps: ["Merging an accepting state with a non-accepting one.", "Splitting because targets are different states in the same group.", "Stopping before a full pass splits nothing."],
        })),
        caption: "Minimization starts from " + span('is-evidence', "accepting against non-accepting") + ". " + span('is-focus', "Split by target group until stable, then merge") + ".",
      },
      // ---------- 10 · scanner ----------
      {
        title: "One combined scanner",
        board: board(side(scannerDfa({ START: 'is-evidence' }),
          '<p class="is-focus"><strong>Maximal munch:</strong> take the longest match. <code>int8</code> is one ID; <code>&gt;=</code> is one token.</p>')),
        caption: "The token DFAs share " + span('is-evidence', "one START state") + ", branching on the first character. " + span('is-focus', "Maximal munch") + " takes the longest match, so int8 is one ID and >= one token.",
        more: "Lecture 04 pp. 23–24. Keywords are usually read as identifiers and then looked up in a keyword table (Notebook §1.15).",
      },
      {
        title: "Trace count>=10",
        board: board(side(scannerDfa({ GT: 'is-focus', 'GT>GE': 'is-evidence' }),
          tiles('c o u n t > = 1 0', { 0: 'is-done', 1: 'is-done', 2: 'is-done', 3: 'is-done', 4: 'is-done', 5: 'is-done', 6: 'is-evidence' }) +
          '<p>Emitted: <code>ID(count)</code> · ' + span('is-hidden', 'GE') + ' · …</p>')),
        caption: "The scanner is in " + span('is-focus', "GT") + " after reading '>', and the next character is " + span('is-evidence', "'='") + ". Decide whether to stop at GT.",
        predict: {
          prompt: "In GT the next character is <code>=</code>. What does the scanner do?",
          options: ["Consume '=' and emit GE", "Emit GT, then start a new token at '='", "Report a lexical error", "Emit ID again"],
          correct: 0,
          explain: "GT has an arrow on '=' (GT –=→ GE), so maximal munch keeps going and emits the longer token GE.",
          wrong: { 1: "That splits >= into two tokens; maximal munch continues while an arrow exists.", 2: "'=' is legal here, because GT has an arrow on '='.", 3: "ID(count) was already emitted when '>' arrived; the scanner is now in GT." },
        },
      },
      {
        title: "Retract, and states as cases",
        board: board('<pre><code>case IN_ID:\n    if is_letter(c) or is_digit(c): consume()\n    else: emit(ID); state = START   ' + span('is-focus', '// retract: no consume') +
          '\ncase SEEN_GT:\n    if c == \'=\': consume(); emit(GE); state = START\n    ' + span('is-evidence', 'else:') + '         emit(GT); state = START   // retract</code></pre>' +
          '<p><code>count&gt;1</code> → <code>ID GT NUM</code>: SEEN_GT sees <code>1</code>, emits GT and leaves <code>1</code> unread.</p>'),
        caption: "In SEEN_GT, any character " + span('is-evidence', "other than '='") + " means GT is complete. The scanner emits GT and " + span('is-focus', "does not consume") + " that character: the retract.",
        more: "Lecture 04 p. 25: each state becomes a case, each accepting branch ends with emit(...), and “don't consume” is the retract.",
      },
      {
        title: "Exam card: manual scanner",
        board: board(examCard({
          question: "Likely form: “Draw a combined DFA for identifiers, numbers, > and >=, and list the tokens for count>=10. Where does the scanner retract?”",
          recipe: ["One START state; one branch per token class by first character.", "Loop in ID on letter|digit and in NUM on digit.", "Two-character operators: GT –=→ GE.", "Over-read: emit the token, do not consume the character.", "Code: each state a case; accepting branches emit."],
          layout: "Combined diagram, then a trace table <code>Char | State | Action | Emitted</code>.",
          traps: ["Consuming the over-read character.", "Emitting > and = as two tokens.", "Reading int8 as int followed by 8."],
        })),
        caption: "The scanner is " + span('is-evidence', "one combined DFA") + ". " + span('is-focus', "Longest match wins, and an over-read character is retracted") + ".",
      },
      // ---------- 11 · Contest 1 Q2 ----------
      {
        title: "Contest 1 Q2: the ε-closure table",
        keep: '<p><strong>Contest 1 Q2 NFA</strong> · start <code>q1</code> · accept <code>q4</code> · <code>q1 –ε→ q2, q1 –ε→ q3, q2 –a→ q3, q3 –ε→ q2, q2 –ε→ q4, q3 –a→ q4</code></p>',
        board: board(side(contestNfa({ 'q3>q2': 'is-evidence', 'q2>q4': 'is-evidence' }),
          table(['state', 'a', 'ε-closure'], [['– q1', '–', 'q1, q2, q3, q4'], ['q2', 'q3', 'q2, q4'],
            ['q3', 'q4', ['q2, q3, q4', 'is-hidden is-focus']], ['+ q4', '–', 'q4']]))),
        caption: "Follow " + span('is-evidence', "q3 –ε→ q2, then q2 –ε→ q4") + ", and keep q3 itself. Write the " + span('is-focus', "ε-closure of q3") + ".",
        predict: {
          prompt: "Type <code>ECLOSE(q3)</code>, e.g. <code>{q1,q2}</code>.",
          answer: ["{q2,q3,q4}", "q2,q3,q4", "234", "{2,3,4}"],
          ignoreCase: true,
          explain: "q3 itself, q2 by the upward ε arrow, and q4 from q2: {q2, q3, q4}.",
        },
      },
      {
        title: "Contest 1 Q2: the DFA rows",
        board: board(side(contestNfa({ 'q2>q3': 'is-evidence', 'q3>q4': 'is-evidence' }),
          table(['States', 'a'], [[['– + 1234', 'is-evidence'], '234'], [['+ 234', 'is-focus'], '234']]) +
          '<p>move(1234, a) = {q3, q4} → ECLOSE = 234; move(234, a) = {q3, q4} → 234</p>')),
        caption: "Start = " + span('is-evidence', "ECLOSE(q1) = 1234") + ", which holds q4, so it is – and +. Its move on a, {q3, q4}, closes to " + span('is-focus', "234") + ", which maps to itself.",
      },
      {
        title: "Contest 1 Q2: draw, state L, write the regex",
        board: board(side(contestDfa({ 234: 'is-evidence', 1234: 'is-evidence' }),
          '<p>L = ' + span('is-hidden', '{ε, a, aa, aaa, …}: all strings of a, ε included') + '</p><p>Regex: ' + span('is-hidden is-focus', 'a*') + '</p>')),
        caption: "Both DFA states accept and " + span('is-evidence', "234 loops on a") + ", so every string of a's is accepted. Choose the " + span('is-focus', "regex") + ", checking ε first.",
        predict: {
          prompt: "Which regular expression describes L?",
          options: ["a*", "a⁺", "a", "(aa)*"],
          correct: 0,
          explain: "The start state 1234 is accepting, so ε ∈ L, and the a-loop on 234 accepts every length.",
          wrong: { 1: "The start state 1234 is accepting, so ε ∈ L; a⁺ excludes ε.", 2: "234 loops on a, so aa, aaa, … are accepted too.", 3: "234 –a→ 234 accepts every length, odd lengths included." },
        },
      },
      {
        title: "Exam card: the full 6-mark answer",
        keep: '',
        board: board(examCard({
          question: "As printed: “Construct an equivalent DFA for the provided non-deterministic machine, describe the language L recognized by it, and write the corresponding regular expression. (6 Marks)”",
          recipe: ["ε-closure table (q1: 1234, q2: 24, q3: 234, q4: 4).", "DFA table: – + 1234 →a 234; + 234 →a 234.", "DFA diagram with two double rings.", "L = all strings of a's, including ε.", "Regex: a*."],
          layout: "(i) closure table + DFA table + diagram, (ii) L in words, (iii) regex. The mark split is not printed; a fair split is 3 / 1.5 / 1.5.",
          traps: ["Start state {q1} instead of 1234.", "Writing a⁺ because ε was missed.", "Marking only 234 as accepting."],
        })),
        caption: "Write " + span('is-evidence', "three labelled parts") + ". " + span('is-focus', "DFA 1234 →a 234 ⟲a, both accepting; L = all strings of a's; regex a*") + ".",
      },
      // ---------- 12 · recap ----------
      {
        title: "What to write in the exam",
        board: board(callout('exam', 'Recap', '<ul>' +
          '<li><strong>DFA</strong>: one arrow per symbol per state; judge after the last symbol; missing arrow → dead.</li>' +
          '<li><strong>NFA</strong>: trace a set; move, then ε-close; accept if any state accepts.</li>' +
          '<li><strong>Thompson</strong>: base 2 states; union and star +2 with ε; concatenation merges.</li>' +
          '<li class="is-focus"><strong>Subset</strong>: start = ECLOSE(start); entry = ECLOSE(move); + on any set with an accept state; ∅ dead.</li>' +
          '<li><strong>Minimize</strong>: accepting | non-accepting; split by target group; until stable.</li>' +
          '<li><strong>Scanner</strong>: longest match; emit, then retract; each state a case.</li></ul>')),
        caption: "The " + span('is-evidence', "subset construction") + " is the procedure with a past 6-mark question. " + span('is-focus', "Practise it on paper next") + ", then try the checks.",
      },
    ],
    checks: [
      {
        skill: "Recognise a complete DFA",
        step: 7,
        prompt: "Which statements are true of a complete DFA over {a, b}? Select all.",
        options: ["Every state has exactly one a arrow and one b arrow.", "A symbol the pattern forbids leads to a dead state.", "It may use ε arrows between states.", "It accepts as soon as the marker touches a double ring."],
        correct: [0, 1],
        feedback: "δ : Q × Σ → Q gives exactly one next state, and forbidden symbols go to a non-accepting dead state. ε arrows belong to NFAs, and acceptance is judged only after the last symbol.",
      },
      {
        skill: "Describe the language of a DFA",
        step: 5,
        prompt: "DFA: q0 –a→ q1, q0 –b→ q0, q1 –a→ q1, q1 –b→ q0. Start q0, accepting q1. What is L?",
        options: ["Strings over {a, b} that end in a", "Strings that contain an a", "Strings that start with a", "Strings with exactly one a"],
        correct: 0,
        feedback: "Every a leads to q1 and every b leads to q0, so q1 means “the last symbol was a”. baa…b is rejected even though it contains a.",
      },
      {
        skill: "Trace a DFA to the last symbol",
        step: 11,
        prompt: "On the abb DFA (q0–q3, accepting q3), trace <code>abbab</code>. Type the final state.",
        correct: ["q2"],
        ignoreCase: true,
        feedback: "q0 –a→ q1 –b→ q2 –b→ q3 –a→ q1 –b→ q2. It passed through q3 but ends on q2, so it is rejected.",
      },
      {
        skill: "Describe L from state meanings",
        step: 13,
        prompt: "Lecture 04 p. 21 DFA: 1: a→2, b→3; 2: a→2, b→3; 3: a→4, b→3; 4: a→2, b→3. Start 1, accepting 4. What is L?",
        options: ["Strings over {a, b} that end in ba", "Strings that end in ab", "Strings that contain ba", "Strings that end in a"],
        correct: 0,
        feedback: "Every b leads to 3 (just read b), and a from 3 leads to 4 (just read ba). From 4, any symbol leaves, so the string must end exactly in ba.",
      },
      {
        skill: "Recognise what an NFA allows",
        step: 16,
        prompt: "Which are allowed in an NFA but not in a DFA? Select all.",
        options: ["Two arrows leaving one state on the same symbol", "An ε arrow", "No arrow for some symbol from some state", "More than one accepting state"],
        correct: [0, 1, 2],
        feedback: "Many, missing and ε arrows are the NFA freedoms. A DFA may also have several accepting states, so that is not NFA-only.",
      },
      {
        skill: "An ε move reads no input",
        step: 17,
        prompt: "An NFA has q0 –ε→ q1, q1 –ε→ q2 and q2 –b→ q3. On input <code>b</code>, how many symbols have been read when a clone reaches q3?",
        options: ["1", "3", "0", "2"],
        correct: 0,
        feedback: "The two ε moves read nothing; only q2 –b→ q3 reads the single b.",
      },
      {
        skill: "Compute an ε-closure",
        step: 18,
        prompt: "NFA: s0 –ε→ s1, s1 –ε→ s2, s2 –a→ s0, s3 –ε→ s1. Type <code>ECLOSE(s1)</code> as a set.",
        correct: ["{s1,s2}", "s1,s2", "{s2,s1}", "s2,s1"],
        ignoreCase: true,
        feedback: "Start with s1 itself, follow s1 –ε→ s2, and stop: s2 –a→ s0 is a symbol arrow, and s3 –ε→ s1 points into s1, not out of it.",
      },
      {
        skill: "Trace an NFA with a set",
        step: 20,
        prompt: "On the NFA p0 ⟲a,b, p0 –a→ p1 –b→ p2 –b→ p3, type the set of current states after reading <code>aab</code>.",
        correct: ["{p0,p2}", "p0,p2", "{p2,p0}", "p2,p0"],
        ignoreCase: true,
        feedback: "{p0} → a → {p0, p1} → a → {p0, p1} → b → {p0, p2}. The clone on p1 survives only on b.",
      },
      {
        skill: "Equivalence of regex, NFA and DFA",
        step: 24,
        prompt: "Which statement is true?",
        options: ["Every ε-NFA has an equivalent DFA, which may need up to 2ⁿ states", "DFAs recognise more languages than NFAs", "Some regular expressions have no equivalent NFA", "Subset construction always reduces the number of states"],
        correct: 0,
        feedback: "The three forms are equal in power. Subset construction can grow the machine, one DFA state per subset in the worst case.",
      },
      {
        skill: "Count Thompson states",
        step: 31,
        prompt: "Using the instructor's Thompson rules (concatenation merges states), how many states does the NFA for <code>(a|b)*a</code> have? Type a number.",
        correct: ["9"],
        feedback: "(a|b)* uses states 0–7 (2 + 2 + 2 for union + 2 for star). Appending a adds one state, because the star's accept is merged with the a piece's start.",
      },
      {
        skill: "Explain the Thompson star fragment",
        step: 29,
        prompt: "In the star fragment N(s*), which arrow makes s* accept ε?",
        options: ["The skip arrow i –ε→ f", "The repeat arrow accept(s) –ε→ start(s)", "The arrow i –ε→ start(s)", "No arrow: s* never accepts ε"],
        correct: 0,
        feedback: "The skip arrow reaches f without entering s, which is zero repetitions. The repeat arrow only allows more copies.",
      },
      {
        skill: "Find the subset-construction start state",
        step: 34,
        prompt: "Lecture 04 p. 13 NFA: q0 –ε→ q1 is the only ε arrow out of q0. Type the DFA start state in her digit naming.",
        correct: ["01", "{q0,q1}", "q0,q1", "{0,1}"],
        ignoreCase: true,
        feedback: "The start state is ECLOSE(q0) = {q0, q1}, written 01, not just q0.",
      },
      {
        skill: "Move, then close",
        step: 36,
        prompt: "In the (a|b)*abb construction, move(A, a) = {1, 8}. What goes in row A, column a?",
        options: ["{0,1,2,4,5,7,8} = B", "{1,8}", "{0,2,4,6,7} = A", "{1,5,8}"],
        correct: 0,
        feedback: "The entry is ECLOSE(move): 1 → 5 → 4 and 7, then 4 → 0 and 2. Writing the bare move set, or stopping after one ε step, loses states.",
      },
      {
        skill: "Mark accepting subset states",
        step: 39,
        prompt: "Lecture 04 p. 13 NFA has accepting states q3 and q4. Which DFA states are accepting? Select all.",
        options: ["01 = {q0, q1}", "0124 = {q0, q1, q2, q4}", "0134 = {q0, q1, q3, q4}"],
        correct: [1, 2],
        feedback: "A set accepts if it contains ANY NFA accept state: 0124 holds q4, and 0134 holds q3 and q4. It does not need all its states to accept.",
      },
      {
        skill: "Run a minimization pass",
        step: 43,
        prompt: "Lecture 04 p. 21 DFA: 1: a→2, b→3; 2: a→2, b→3; 3: a→4, b→3; +4: a→2, b→3. After Pass 0 = {1,2,3} | {4}, which state splits off first? Type it.",
        correct: ["3"],
        feedback: "3 –a→ 4 lands in the accepting group; 1 and 2 go to {1,2,3} on both symbols. Result: {1,2} {3} {4}.",
      },
      {
        skill: "Explain what minimization may merge",
        step: 42,
        prompt: "In the same DFA, states 2 and 4 both go a→2 and b→3. Can they be merged?",
        options: ["No: 4 is accepting and 2 is not", "Yes: they have the same target states", "Yes, after pass 1", "No: their names differ"],
        correct: 0,
        feedback: "Pass 0 separates accepting from non-accepting states, and they never rejoin. Equal targets matter only inside one group, and the test is the target's group, not the target state.",
      },
      {
        skill: "Scan with maximal munch and retract",
        step: 49,
        prompt: "Using her combined scanner (ID, NUM, GT, GE), type the tokens for <code>count&gt;1</code>, separated by spaces.",
        correct: ["ID GT NUM", "ID, GT, NUM", "ID,GT,NUM"],
        ignoreCase: true,
        whitespace: "tokens",
        feedback: "ID(count) is emitted when '>' arrives (retract '>'). In SEEN_GT, '1' is not '=', so GT is emitted and '1' is retracted, then read as NUM(1).",
      },
      {
        skill: "Include ε in the language",
        step: 53,
        prompt: "Why is the Contest 1 Q2 regex <code>a*</code> and not <code>a⁺</code>?",
        options: ["The DFA start state 1234 contains q4, so ε is accepted", "Because the NFA has ε arrows", "Because 234 loops on a", "Both are correct answers"],
        correct: 0,
        feedback: "ε ∈ L exactly when the DFA start state accepts. ECLOSE(q1) reaches q4 without reading anything, so a⁺ would miss ε.",
      },
    ],
    paper: {
      prompt: '<p>On a blank page, in the Contest 1 layout. NFA over {a, b}: start <code>q1</code>, accepting <code>q4</code>. ' +
        '<code>q1 –a→ q1</code>, <code>q1 –b→ q1</code>, <code>q1 –ε→ q2</code>, <code>q2 –a→ q3</code>, <code>q3 –b→ q4</code>, <code>q3 –ε→ q4</code>. (new example)</p>' +
        paperNfa +
        '<ol><li>Write the NFA transition table with an ε-closure column.</li>' +
        '<li>Construct the equivalent DFA by subset construction (table and diagram, – start, + accepting).</li>' +
        '<li>Describe the language L in words.</li><li>Write a regular expression for L.</li>' +
        '<li>Is your DFA minimal? Justify with one partition pass.</li></ol>',
      solution: '<p><strong>8 practice marks</strong> (parts 1–4 mirror the 6-mark contest question; part 5 adds 2).</p>' +
        '<p><strong>1 · NFA table · 1 mark</strong></p>' +
        table(['state', 'a', 'b', 'ε-closure'], [['– q1', 'q1', 'q1', 'q1, q2'], ['q2', 'q3', '–', 'q2'], ['q3', '–', 'q4', 'q3, q4'], ['+ q4', '–', '–', 'q4']]) +
        '<p><strong>2 · DFA · 2 marks</strong> (1 for the start state 12, 1 for the rows and + marks)</p>' +
        table(['States', 'a', 'b'], [
          ['– 12', '13 → ECLOSE = 1234', '1 → ECLOSE = 12'],
          ['+ 1234', '13 → 1234', '14 → ECLOSE = 124'],
          ['+ 124', '13 → 1234', '1 → 12'],
        ]) +
        '<p>Start = ECLOSE(q1) = {q1, q2} = 12, not accepting. 1234 and 124 contain q4, so both are +. No ∅ is needed: q1 loops on both symbols, so no move is empty. Diagram: 12 ⟲b, 12 –a→ 1234 ⟲a, 1234 –b→ 124, 124 –a→ 1234, 124 –b→ 12.</p>' +
        '<p><strong>3 · Language · 1 mark</strong> L = all strings over {a, b} that end in <code>a</code> or in <code>ab</code>. ε ∉ L because the start state 12 is not accepting. State meanings: 12 = “no useful progress”, 1234 = “just read a”, 124 = “just read ab”.</p>' +
        '<p><strong>4 · Regex · 1 mark</strong> <code>(a+b)*(a + ab)</code>, equivalently <code>(a|b)*a(b|ε)</code>. (Checked against the DFA on every string up to length 8.)</p>' +
        '<p><strong>5 · Minimal? · 2 marks</strong> Pass 0: {12} | {1234, 124}. 1234: a→1234 (acc), b→124 (acc); 124: a→1234 (acc), b→12 (non-acc). Their b-groups differ, so they split (1 mark). Every group is a single state, so the 3-state DFA is minimal (1 mark).</p>' +
        '<p><strong>Common losses.</strong> Starting at {q1} instead of 12; writing the move {q1, q3} as the entry instead of its closure 1234; forgetting that q3 –ε→ q4 makes 1234 accepting (so “a” is accepted).</p>',
    },
  };
})();
