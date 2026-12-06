// markdown-lite for walk.json text (spec §7):
//   **term**  new term (bold ink, glossary hover)   ==look==  amber
//   ++reason++  teal   !!trap!!  rose   [[exam]]  blue   `code`  mono
// Marks may contain `code`; code is literal. Unclosed markers stay as plain text.
// Pure (no imports), so it is unit-tested.

export type MarkKind = "term" | "look" | "reason" | "trap" | "exam";

export type Inline =
  | { t: "text"; text: string }
  | { t: "code"; text: string }
  | { t: "mark"; kind: MarkKind; children: Inline[]; raw: string };

const OPENERS: { open: string; close: string; kind: MarkKind | "code" }[] = [
  { open: "`", close: "`", kind: "code" },
  { open: "**", close: "**", kind: "term" },
  { open: "==", close: "==", kind: "look" },
  { open: "++", close: "++", kind: "reason" },
  { open: "!!", close: "!!", kind: "trap" },
  { open: "[[", close: "]]", kind: "exam" },
];

export function parseInline(text: string, allowMarks = true): Inline[] {
  const out: Inline[] = [];
  let buf = "";
  let i = 0;
  const flush = () => { if (buf) { out.push({ t: "text", text: buf }); buf = ""; } };
  outer: while (i < text.length) {
    for (const o of OPENERS) {
      if (!allowMarks && o.kind !== "code") continue;
      if (!text.startsWith(o.open, i)) continue;
      const from = i + o.open.length;
      // For code, the first closing backtick; for marks, the first close not inside code.
      let end = -1;
      if (o.kind === "code") end = text.indexOf(o.close, from);
      else {
        let j = from;
        while (j < text.length) {
          if (text[j] === "`") {
            const k = text.indexOf("`", j + 1);
            if (k < 0) break;
            j = k + 1;
            continue;
          }
          if (text.startsWith(o.close, j)) { end = j; break; }
          j++;
        }
      }
      if (end <= from) continue;
      flush();
      const inner = text.slice(from, end);
      if (o.kind === "code") out.push({ t: "code", text: inner });
      else out.push({ t: "mark", kind: o.kind, children: parseInline(inner, false), raw: inner });
      i = end + o.close.length;
      continue outer;
    }
    buf += text[i];
    i++;
  }
  flush();
  return out;
}

/** The text with every marker removed (for aria labels and word counts). */
export function plainText(text: string): string {
  const walk = (nodes: Inline[]): string => nodes.map((n) => (n.t === "mark" ? walk(n.children) : n.text)).join("");
  return walk(parseInline(text));
}
