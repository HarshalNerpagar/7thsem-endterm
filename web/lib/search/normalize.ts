// Text normalisation shared by the index build (Node) and the palette (browser).
// research/ux-v2/learning-ux.md §2: lower-case, strip HTML, fold → / ->, ε / epsilon,
// ′ / '. Plain TypeScript with no imports, so Node's type stripping can run it.

const ENTITIES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " ",
  "&rarr;": "→", "&epsilon;": "ε",
};

/** HTML -> plain text on one line. */
export function plainText(html: string): string {
  return String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|li|td|th|tr|div|h\d|pre|table|aside)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalised search text: lower case, `ε` -> `epsilon`, `LR(0)` -> `lr0`,
 * `S′` -> `s'`, arrows and punctuation become spaces. Tokens are runs of letters/digits.
 */
export function normalize(text: string): string {
  return String(text)
    .toLowerCase()
    .replace(/[′’]/g, "'")
    .replace(/ε|ϵ/g, " epsilon ")
    .replace(/\beps\b/g, "epsilon")
    .replace(/→|->|⇒|=>/g, " ")
    // LR(0), LL(1), SLR(1), LR(k) -> lr0, ll1, slr1, lrk
    .replace(/\b([a-z]{2,4})\s*\(\s*([0-9k])\s*\)/g, "$1$2")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  const n = normalize(text);
  return n ? n.split(" ") : [];
}

/** Unique tokens, order kept. */
export function uniqueTokens(text: string): string[] {
  return [...new Set(tokenize(text))];
}

/** First sentence of plain text, at most `max` characters, cut at a word boundary. */
export function firstSentence(text: string, max = 140): string {
  const t = text.trim();
  const end = t.search(/[.!?](\s|$)/);
  const sentence = end > 20 ? t.slice(0, end + 1) : t;
  return clip(sentence, max);
}

export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–—-]+$/, "")}…`;
}

/** Aliases added to a document's keywords when its title matches (learning-ux.md §2). */
const ALIASES: [RegExp, string][] = [
  [/\bslr\b|slr\s*\(1\)/i, "slr simple lr"],
  [/lalr/i, "lalr lookahead"],
  [/\bclr\b|clr\s*\(1\)|canonical lr|\blr\s*\(1\)/i, "clr lr1 canonical"],
  [/\blr\s*\(0\)/i, "lr0 items"],
  [/\bll\s*\(1\)|predictive/i, "ll1 predictive top down"],
  [/\bfirst\b|\bfollow\b/i, "first follow sets"],
  [/ε|epsilon|empty string|nullable/i, "epsilon eps empty"],
  [/\bnfa\b/i, "nfa nondeterministic automaton"],
  [/\bdfa\b/i, "dfa deterministic automaton"],
  [/subset construction|nfa\s*(→|->|to)\s*dfa/i, "subset construction powerset"],
  [/\blex\b|flex|lexical|lexer|scanner/i, "lex flex lexer lexical scanner"],
  [/regular expression|regex/i, "regex regular expression"],
  [/three.address|\btac\b|quadruple|triple/i, "tac three address code"],
  [/yacc|bison/i, "yacc bison"],
  [/turing/i, "tm turing machine"],
  [/pushdown|\bpda\b/i, "pda pushdown automaton"],
  [/context.free|\bcfg\b/i, "cfg context free grammar"],
  [/ambigu/i, "ambiguity ambiguous two parse trees"],
  [/left recursion/i, "left recursion eliminate"],
  [/left factor/i, "left factoring"],
  [/shift.reduce/i, "shift reduce conflict"],
  [/reduce.reduce/i, "reduce reduce conflict"],
  [/closure/i, "closure"],
  [/\bgoto\b/i, "goto"],
  [/\bdag\b/i, "dag directed acyclic graph"],
  [/basic block|flow graph/i, "basic block flow graph leaders"],
  [/activation record|stack frame/i, "activation record frame"],
  [/decidab|halting/i, "decidable undecidable halting"],
  [/syntax.directed|\bsdt\b|\bsdd\b/i, "sdt sdd syntax directed"],
];

export function aliasKeywords(text: string): string[] {
  const out = new Set<string>();
  for (const [re, words] of ALIASES) if (re.test(text)) for (const w of tokenize(words)) out.add(w);
  return [...out];
}

/** "Compiler Design" -> "CD": the subject chip in search rows. */
export function shortName(title: string): string {
  const words = title.split(/\s+/).filter((w) => /^[A-Z]/.test(w));
  return (words.length ? words : title.split(/\s+/)).map((w) => w[0]).join("").slice(0, 3).toUpperCase();
}
