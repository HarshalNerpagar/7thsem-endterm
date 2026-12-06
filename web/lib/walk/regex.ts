// Course-syntax regular expressions, matched against the WHOLE string (anchored).
//
//   r|s   union          rs    concatenation      r*  zero or more
//   r+    one or more    r?    zero or one        ( ) grouping
//   [0-9] [a-z] [A-Za-z_]  character classes (ranges and single characters)
//   ε     the empty string    \x  a literal x (\. \* \+ \? \| \( \) \[ \] \\ \ε)
//
// Unescaped spaces are ignored, so "a | b" equals "a|b". Matching runs a Thompson
// NFA over the input, so no pattern can blow up. No imports (runs under node --test).

type Node =
  | { t: "eps" }
  | { t: "chars"; test: (c: string) => boolean; label: string }
  | { t: "cat"; a: Node; b: Node }
  | { t: "alt"; a: Node; b: Node }
  | { t: "star"; a: Node }
  | { t: "plus"; a: Node }
  | { t: "opt"; a: Node };

export class RegexError extends Error {
  readonly at: number;
  constructor(message: string, at: number) { super(message); this.at = at; }
}

function parse(pattern: string): Node {
  // Drop unescaped spaces, keeping positions for errors.
  const chars: { c: string; at: number; esc: boolean }[] = [];
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i]!;
    if (c === "\\") {
      const next = pattern[i + 1];
      if (next === undefined) throw new RegexError("A backslash needs a character after it", i);
      chars.push({ c: next, at: i, esc: true });
      i++;
    } else if (c !== " " && c !== "\t") chars.push({ c, at: i, esc: false });
  }
  let pos = 0;
  const peek = () => chars[pos];
  const isMeta = (k: { c: string; esc: boolean } | undefined, c: string) => k !== undefined && !k.esc && k.c === c;

  function alt(): Node {
    let left = cat();
    while (isMeta(peek(), "|")) {
      pos++;
      left = { t: "alt", a: left, b: cat() };
    }
    return left;
  }
  function cat(): Node {
    let node: Node | null = null;
    while (pos < chars.length && !isMeta(peek(), "|") && !isMeta(peek(), ")")) {
      const next = post();
      node = node ? { t: "cat", a: node, b: next } : next;
    }
    return node ?? { t: "eps" };
  }
  function post(): Node {
    let node = atom();
    for (;;) {
      const k = peek();
      if (isMeta(k, "*")) { pos++; node = { t: "star", a: node }; }
      else if (isMeta(k, "+")) { pos++; node = { t: "plus", a: node }; }
      else if (isMeta(k, "?")) { pos++; node = { t: "opt", a: node }; }
      else return node;
    }
  }
  function atom(): Node {
    const k = peek()!;
    if (!k.esc && (k.c === "*" || k.c === "+" || k.c === "?")) throw new RegexError(`"${k.c}" needs something before it`, k.at);
    if (!k.esc && k.c === "]") throw new RegexError(`"]" without a matching "["`, k.at);
    pos++;
    if (!k.esc && k.c === "(") {
      const inner = alt();
      if (!isMeta(peek(), ")")) throw new RegexError(`"(" is never closed`, k.at);
      pos++;
      return inner;
    }
    if (!k.esc && k.c === "[") return charClass(k.at);
    if (!k.esc && k.c === "ε") return { t: "eps" };
    const c = k.c;
    return { t: "chars", test: (x) => x === c, label: c };
  }
  function charClass(open: number): Node {
    const ranges: [string, string][] = [];
    let label = "[";
    while (pos < chars.length && !isMeta(peek(), "]")) {
      const lo = chars[pos++]!;
      if (chars[pos] && !chars[pos]!.esc && chars[pos]!.c === "-" && chars[pos + 1] && !isMeta(chars[pos + 1], "]")) {
        const hi = chars[pos + 1]!;
        if (hi.c < lo.c) throw new RegexError(`Range ${lo.c}-${hi.c} runs backwards`, lo.at);
        ranges.push([lo.c, hi.c]);
        label += `${lo.c}-${hi.c}`;
        pos += 2;
      } else {
        ranges.push([lo.c, lo.c]);
        label += lo.c;
      }
    }
    if (!isMeta(peek(), "]")) throw new RegexError(`"[" is never closed`, open);
    pos++;
    if (!ranges.length) throw new RegexError("An empty class [] matches nothing", open);
    return { t: "chars", test: (x) => ranges.some(([a, b]) => x >= a && x <= b), label: `${label}]` };
  }

  const tree = alt();
  if (pos < chars.length) {
    const k = chars[pos]!;
    throw new RegexError(k.c === ")" ? `")" without a matching "("` : `Unexpected "${k.c}"`, k.at);
  }
  return tree;
}

// ---------------------------------------------------------------- Thompson NFA

interface State { eps: number[]; test?: (c: string) => boolean; next?: number }

function compile(node: Node): { states: State[]; start: number; accept: number } {
  const states: State[] = [];
  const add = (): number => { states.push({ eps: [] }); return states.length - 1; };
  const build = (n: Node): [number, number] => {
    switch (n.t) {
      case "eps": { const s = add(); const e = add(); states[s]!.eps.push(e); return [s, e]; }
      case "chars": { const s = add(); const e = add(); states[s]!.test = n.test; states[s]!.next = e; return [s, e]; }
      case "cat": { const [s1, e1] = build(n.a); const [s2, e2] = build(n.b); states[e1]!.eps.push(s2); return [s1, e2]; }
      case "alt": {
        const s = add(); const [s1, e1] = build(n.a); const [s2, e2] = build(n.b); const e = add();
        states[s]!.eps.push(s1, s2); states[e1]!.eps.push(e); states[e2]!.eps.push(e); return [s, e];
      }
      case "star": case "plus": case "opt": {
        const s = add(); const [s1, e1] = build(n.a); const e = add();
        states[s]!.eps.push(s1);
        if (n.t !== "plus") states[s]!.eps.push(e);
        states[e1]!.eps.push(e);
        if (n.t !== "opt") states[e1]!.eps.push(s1);
        return [s, e];
      }
    }
  };
  const [start, accept] = build(node);
  return { states, start, accept };
}

export interface CompiledRegex {
  /** Anchored, full-string match. */
  test: (input: string) => boolean;
}

/** Compile a course regex. Throws RegexError (with `at`, the pattern index) on bad syntax. */
export function compileRegex(pattern: string): CompiledRegex {
  const { states, start, accept } = compile(parse(pattern));
  const closure = (set: Set<number>) => {
    const stack = [...set];
    while (stack.length) {
      const s = stack.pop()!;
      for (const t of states[s]!.eps) if (!set.has(t)) { set.add(t); stack.push(t); }
    }
    return set;
  };
  return {
    test(input) {
      let cur = closure(new Set([start]));
      for (const c of input) {
        const next = new Set<number>();
        for (const s of cur) {
          const st = states[s]!;
          if (st.test && st.next !== undefined && st.test(c)) next.add(st.next);
        }
        cur = closure(next);
        if (!cur.size) return false;
      }
      return cur.has(accept);
    },
  };
}

/** Test strings are written as typed; "ε" (or an empty test) stands for the empty string. */
export const testInput = (s: string) => (s === "ε" ? "" : s);
