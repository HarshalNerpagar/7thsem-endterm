// Grammar engine for the grammar lab: FIRST/FOLLOW, LL(1), LR(0)/SLR(1), LR(1)/CLR(1), LALR(1)
// and table-driven parse traces. Pure functions, no DOM. Exposed as window.GrammarEngine.
(() => {
  'use strict';
  const EPS = 'ε';
  const END = '$';

  // "E -> E + T | T" (also →, ::=). Symbols are space-separated. ε, eps, epsilon or nothing = empty.
  function parse(text) {
    const prods = [];
    const errors = [];
    let lastLhs = null;
    text.split('\n').forEach((raw, n) => {
      const line = raw.replace(/#.*$/, '').trim();
      if (!line) return;
      let lhs, rhs;
      const m = line.match(/^(\S+)\s*(?:->|→|::=)\s*(.*)$/);
      if (m) { [, lhs, rhs] = m; lastLhs = lhs; }
      else if (line.startsWith('|') && lastLhs) { lhs = lastLhs; rhs = line.slice(1); }
      else { errors.push(`Line ${n + 1}: write it as  A -> x y | z`); return; }
      for (const alt of rhs.split('|')) {
        const body = alt.trim().split(/\s+/).filter((s) => s && !['ε', 'eps', 'epsilon', "''"].includes(s));
        prods.push({ lhs, rhs: body });
      }
    });
    if (!prods.length) errors.push('Type at least one production.');
    const nonterminals = [...new Set(prods.map((p) => p.lhs))];
    const ntSet = new Set(nonterminals);
    const terminals = [];
    for (const p of prods) for (const s of p.rhs) if (!ntSet.has(s) && !terminals.includes(s)) terminals.push(s);
    const start = nonterminals[0];
    let aug = start + "'";
    while (ntSet.has(aug)) aug += "'";
    return { prods, nonterminals, terminals, start, aug, errors, isNT: (s) => ntSet.has(s) };
  }

  function firstFollow(g) {
    const first = {}, follow = {};
    for (const A of g.nonterminals) { first[A] = new Set(); follow[A] = new Set(); }
    const firstOfSeq = (seq) => {
      const out = new Set();
      for (const s of seq) {
        if (!g.isNT(s)) { out.add(s); return out; }
        for (const x of first[s]) if (x !== EPS) out.add(x);
        if (!first[s].has(EPS)) return out;
      }
      out.add(EPS);
      return out;
    };
    let changed = true;
    while (changed) {
      changed = false;
      for (const p of g.prods) {
        const before = first[p.lhs].size;
        for (const x of firstOfSeq(p.rhs)) first[p.lhs].add(x);
        if (first[p.lhs].size !== before) changed = true;
      }
    }
    follow[g.start].add(END);
    changed = true;
    while (changed) {
      changed = false;
      for (const p of g.prods) {
        p.rhs.forEach((B, i) => {
          if (!g.isNT(B)) return;
          const before = follow[B].size;
          const rest = firstOfSeq(p.rhs.slice(i + 1));
          for (const x of rest) if (x !== EPS) follow[B].add(x);
          if (rest.has(EPS)) for (const x of follow[p.lhs]) follow[B].add(x);
          if (follow[B].size !== before) changed = true;
        });
      }
    }
    return { first, follow, firstOfSeq };
  }

  function ll1(g, ff) {
    const table = {};
    const conflicts = [];
    for (const A of g.nonterminals) table[A] = {};
    g.prods.forEach((p, i) => {
      const f = ff.firstOfSeq(p.rhs);
      const cols = [...f].filter((x) => x !== EPS);
      if (f.has(EPS)) cols.push(...ff.follow[p.lhs]);
      for (const a of new Set(cols)) {
        (table[p.lhs][a] ||= []).push(i);
        if (table[p.lhs][a].length === 2) conflicts.push({ row: p.lhs, col: a });
      }
    });
    return { table, conflicts };
  }

  // ---- LR ----
  // Production 0 is the augmented S' -> S. User productions are 1..n (r1..rn).
  function lrGrammar(g) { return [{ lhs: g.aug, rhs: [g.start] }, ...g.prods]; }

  function itemKey(it) { return it.p + '.' + it.d + (it.la ? '/' + it.la : ''); }

  function lr0Collection(g) {
    const P = lrGrammar(g);
    const closure = (items) => {
      const out = [...items];
      const seen = new Set(out.map(itemKey));
      for (let i = 0; i < out.length; i++) {
        const { p, d } = out[i];
        const B = P[p].rhs[d];
        if (B && g.isNT(B)) P.forEach((q, k) => {
          if (q.lhs !== B) return;
          const it = { p: k, d: 0 };
          if (!seen.has(itemKey(it))) { seen.add(itemKey(it)); out.push(it); }
        });
      }
      return out;
    };
    return buildCollection(P, closure([{ p: 0, d: 0 }]), closure, (items) => items.filter((it) => !it.closureOnly));
  }

  function lr1Collection(g, ff) {
    const P = lrGrammar(g);
    const closure = (items) => {
      const out = [...items];
      const seen = new Set(out.map(itemKey));
      for (let i = 0; i < out.length; i++) {
        const { p, d, la } = out[i];
        const B = P[p].rhs[d];
        if (!B || !g.isNT(B)) continue;
        const looks = ff.firstOfSeq([...P[p].rhs.slice(d + 1), la]);
        P.forEach((q, k) => {
          if (q.lhs !== B) return;
          for (const b of looks) {
            if (b === EPS) continue;
            const it = { p: k, d: 0, la: b };
            if (!seen.has(itemKey(it))) { seen.add(itemKey(it)); out.push(it); }
          }
        });
      }
      return out;
    };
    return buildCollection(P, closure([{ p: 0, d: 0, la: END }]), closure);
  }

  // Canonical collection in the textbook order: states are numbered as they are discovered,
  // taking each state's GOTO symbols in the order they appear after the dot in its items.
  function buildCollection(P, startItems, closure) {
    const states = [{ items: startItems, from: null }];
    const keyOf = (items) => items.map(itemKey).sort().join(' ');
    const index = new Map([[keyOf(startItems), 0]]);
    const edges = [];
    for (let s = 0; s < states.length; s++) {
      const symbols = [];
      for (const it of states[s].items) {
        const X = P[it.p].rhs[it.d];
        if (X && !symbols.includes(X)) symbols.push(X);
      }
      for (const X of symbols) {
        const kernel = states[s].items.filter((it) => P[it.p].rhs[it.d] === X).map((it) => ({ ...it, d: it.d + 1 }));
        const items = closure(kernel);
        const k = keyOf(items);
        let t = index.get(k);
        if (t === undefined) {
          t = states.length;
          index.set(k, t);
          states.push({ items, from: { state: s, symbol: X }, kernelSize: kernel.length });
        }
        edges.push({ from: s, symbol: X, to: t });
      }
    }
    states[0].kernelSize = 1;
    return { P, states, edges };
  }

  function lalrFrom(lr1) {
    const coreOf = (st) => [...new Set(st.items.map((it) => it.p + '.' + it.d))].sort().join(' ');
    const groups = new Map();
    const order = [];
    lr1.states.forEach((st, i) => {
      const c = coreOf(st);
      if (!groups.has(c)) { groups.set(c, []); order.push(c); }
      groups.get(c).push(i);
    });
    const newIndex = {};
    const states = order.map((c, n) => {
      const members = groups.get(c);
      members.forEach((m) => { newIndex[m] = n; });
      const items = [];
      const seen = new Set();
      for (const m of members) for (const it of lr1.states[m].items) {
        const k = itemKey(it);
        if (!seen.has(k)) { seen.add(k); items.push(it); }
      }
      return { items, members, name: members.join(members.some((m) => m > 9) ? '/' : '') };
    });
    const edgeSet = new Set();
    const edges = [];
    for (const e of lr1.edges) {
      const ne = { from: newIndex[e.from], symbol: e.symbol, to: newIndex[e.to] };
      const k = ne.from + ' ' + ne.symbol + ' ' + ne.to;
      if (!edgeSet.has(k)) { edgeSet.add(k); edges.push(ne); }
    }
    return { P: lr1.P, states, edges, merged: states.some((s) => s.members.length > 1) };
  }

  // kind: 'slr' uses FOLLOW; 'lr1' uses item lookaheads.
  function lrTable(g, ff, coll, kind) {
    const action = coll.states.map(() => ({}));
    const goto_ = coll.states.map(() => ({}));
    const conflicts = [];
    const put = (s, a, v) => {
      const cell = (action[s][a] ||= []);
      if (!cell.includes(v)) cell.push(v);
      if (cell.length === 2) conflicts.push({ state: s, symbol: a, kind: cell.some((x) => x[0] === 's') ? 'shift-reduce' : 'reduce-reduce' });
    };
    for (const e of coll.edges) {
      if (g.isNT(e.symbol)) goto_[e.from][e.symbol] = e.to;
      else put(e.from, e.symbol, 's' + e.to);
    }
    coll.states.forEach((st, s) => {
      for (const it of st.items) {
        const prod = coll.P[it.p];
        if (it.d < prod.rhs.length) continue;
        if (it.p === 0) { put(s, END, 'acc'); continue; }
        const looks = kind === 'slr' ? [...ff.follow[prod.lhs]] : [it.la];
        for (const a of looks) put(s, a, 'r' + it.p);
      }
    });
    return { action, goto: goto_, conflicts };
  }

  function lrTrace(g, coll, table, input, limit = 200) {
    const tokens = [...input.trim().split(/\s+/).filter(Boolean), END];
    const stack = [0];
    const symbols = [];
    let pos = 0;
    const rows = [];
    for (let step = 0; step < limit; step++) {
      const s = stack[stack.length - 1];
      const a = tokens[pos];
      const cell = table.action[s][a];
      const row = { stack: stack.map((st, i) => (i ? symbols[i - 1] + ' ' : '') + st).join(' '), input: tokens.slice(pos).join(' ') };
      if (!cell) { rows.push({ ...row, action: `error: no entry in ACTION[${s}, ${a}]`, kind: 'error' }); return rows; }
      if (cell.length > 1) { rows.push({ ...row, action: `conflict in ACTION[${s}, ${a}]: ${cell.join(' / ')}`, kind: 'error' }); return rows; }
      const act = cell[0];
      if (act === 'acc') { rows.push({ ...row, action: 'accept', kind: 'acc' }); return rows; }
      if (act[0] === 's') {
        const t = Number(act.slice(1));
        rows.push({ ...row, action: `shift ${a}, go to ${t}`, kind: 'shift', cell: [s, a] });
        stack.push(t); symbols.push(a); pos++;
      } else {
        const k = Number(act.slice(1));
        const prod = coll.P[k];
        const n = prod.rhs.length;
        stack.splice(stack.length - n, n);
        symbols.splice(symbols.length - n, n);
        const top = stack[stack.length - 1];
        const t = table.goto[top][prod.lhs];
        rows.push({ ...row, action: `reduce r${k}: ${prod.lhs} → ${prod.rhs.join(' ') || EPS}; GOTO[${top}, ${prod.lhs}] = ${t}`, kind: 'reduce', cell: [s, a] });
        if (t === undefined) { rows.push({ stack: '', input: '', action: 'error: empty GOTO', kind: 'error' }); return rows; }
        stack.push(t); symbols.push(prod.lhs);
      }
    }
    rows.push({ stack: '', input: '', action: 'stopped after 200 steps', kind: 'error' });
    return rows;
  }

  function ll1Trace(g, ll, input, limit = 200) {
    const tokens = [...input.trim().split(/\s+/).filter(Boolean), END];
    const stack = [END, g.start];
    let pos = 0;
    const rows = [];
    for (let step = 0; step < limit; step++) {
      const X = stack[stack.length - 1];
      const a = tokens[pos];
      const row = { stack: stack.join(' '), input: tokens.slice(pos).join(' ') };
      if (X === END && a === END) { rows.push({ ...row, action: 'accept', kind: 'acc' }); return rows; }
      if (!g.isNT(X)) {
        if (X === a) { rows.push({ ...row, action: `match ${a}`, kind: 'shift' }); stack.pop(); pos++; continue; }
        rows.push({ ...row, action: `error: top ${X} does not match ${a}`, kind: 'error' }); return rows;
      }
      const cell = ll.table[X][a];
      if (!cell) { rows.push({ ...row, action: `error: M[${X}, ${a}] is empty`, kind: 'error' }); return rows; }
      if (cell.length > 1) { rows.push({ ...row, action: `conflict in M[${X}, ${a}]`, kind: 'error' }); return rows; }
      const p = g.prods[cell[0]];
      rows.push({ ...row, action: `apply ${p.lhs} → ${p.rhs.join(' ') || EPS}`, kind: 'reduce', cell: [X, a] });
      stack.pop();
      for (let i = p.rhs.length - 1; i >= 0; i--) stack.push(p.rhs[i]);
    }
    rows.push({ stack: '', input: '', action: 'stopped after 200 steps', kind: 'error' });
    return rows;
  }

  function analyse(text) {
    const g = parse(text);
    if (g.errors.length) return { g, errors: g.errors };
    const ff = firstFollow(g);
    const ll = ll1(g, ff);
    const lr0 = lr0Collection(g);
    const slr = lrTable(g, ff, lr0, 'slr');
    const lr1 = lr1Collection(g, ff);
    const clr = lrTable(g, ff, lr1, 'lr1');
    const lalrC = lalrFrom(lr1);
    const lalr = lrTable(g, ff, lalrC, 'lr1');
    return { g, ff, ll, lr0, slr, lr1, clr, lalrC, lalr, errors: [] };
  }

  window.GrammarEngine = { EPS, END, parse, analyse, lrTrace, ll1Trace };
})();
