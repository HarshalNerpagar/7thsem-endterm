// A tiny lexer for the block 01 subset (Lecture 01 p. 25, Lecture 03 pp. 20-22),
// matching lessons/b01-foundations/verify.py: longest match, keyword priority over id,
// whitespace read and dropped, one bad character = one lexical error.
//
//   id    letter (letter | digit)*            ⟨id, n⟩ with n the symbol-table entry
//   num   digit+ (. digit+)? (E (+|-)? digit+)?  ⟨num, 12⟩
//   if then else                             keywords (rule priority beats id)
//   = assign · + add · - sub · * mul · / div · ( lparen · ) rparen · ; semi
//   < <= <> > >= relop (LT LE NE GT GE)
//
// `=` is the assignment token, as in the anchor `newval = oldval + 12`.

export type TokenKind =
  | "id" | "num" | "keyword" | "assign" | "add" | "sub" | "mul" | "div"
  | "lparen" | "rparen" | "semi" | "relop" | "ws" | "error";

export interface Lexeme {
  kind: TokenKind;
  /** Token name as written in the course: id, num, if, assign, relop, ... */
  token: string;
  /** Attribute: symbol-table entry for id, the value for num, LE/LT/... for relop, "–" otherwise. */
  attr: string;
  text: string;
  start: number;
  end: number;
}

export const KEYWORDS = new Set(["if", "then", "else"]);

const SINGLE: Record<string, [TokenKind, string]> = {
  "=": ["assign", "assign"], "+": ["add", "add"], "-": ["sub", "sub"], "*": ["mul", "mul"], "/": ["div", "div"],
  "(": ["lparen", "lparen"], ")": ["rparen", "rparen"], ";": ["semi", "semi"],
};
const RELOP: Record<string, string> = { "<": "LT", "<=": "LE", "<>": "NE", ">": "GT", ">=": "GE" };

const isLetter = (c: string | undefined) => c !== undefined && /[A-Za-z]/.test(c);
const isDigit = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";
const isSpace = (c: string | undefined) => c === " " || c === "\t" || c === "\n" || c === "\r";

/** Length of the longest num match at i (0 when none). Optional parts count only when complete. */
function numLength(s: string, i: number): number {
  let j = i;
  while (isDigit(s[j])) j++;
  if (j === i) return 0;
  if (s[j] === "." && isDigit(s[j + 1])) { j += 2; while (isDigit(s[j])) j++; }
  if (s[j] === "E") {
    let k = j + 1;
    if (s[k] === "+" || s[k] === "-") k++;
    if (isDigit(s[k])) { while (isDigit(s[k])) k++; j = k; }
  }
  return j - i;
}

export interface LexResult {
  /** Every lexeme in order, including whitespace runs and errors. */
  lexemes: Lexeme[];
  /** Symbol table: identifier names in order of first appearance (entry n = index + 1). */
  symbols: string[];
  errors: Lexeme[];
}

export function lex(text: string): LexResult {
  const lexemes: Lexeme[] = [];
  const symbols: string[] = [];
  let i = 0;
  const push = (kind: TokenKind, token: string, attr: string, end: number) => {
    lexemes.push({ kind, token, attr, text: text.slice(i, end), start: i, end });
    i = end;
  };
  while (i < text.length) {
    const c = text[i];
    if (isSpace(c)) {
      let j = i;
      while (isSpace(text[j])) j++;
      push("ws", "ws", "–", j);
    } else if (isLetter(c)) {
      let j = i;
      while (isLetter(text[j]) || isDigit(text[j])) j++;
      const word = text.slice(i, j);
      if (KEYWORDS.has(word)) push("keyword", word, "–", j);
      else {
        if (!symbols.includes(word)) symbols.push(word);
        push("id", "id", String(symbols.indexOf(word) + 1), j);
      }
    } else if (isDigit(c)) {
      const n = numLength(text, i);
      push("num", "num", text.slice(i, i + n), i + n);
    } else if (c === "<" || c === ">") {
      const two = text.slice(i, i + 2);
      if (RELOP[two]) push("relop", "relop", RELOP[two]!, i + 2);
      else push("relop", "relop", RELOP[c]!, i + 1);
    } else if (c !== undefined && SINGLE[c]) {
      const [kind, token] = SINGLE[c]!;
      push(kind, token, "–", i + 1);
    } else {
      push("error", "error", "–", i + 1);
    }
  }
  return { lexemes, symbols, errors: lexemes.filter((l) => l.kind === "error") };
}

/** "⟨id, 1⟩", "⟨num, 12⟩", "⟨assign, –⟩", "⟨if, –⟩" */
export function tokenText(l: Lexeme): string {
  return `⟨${l.token}, ${l.attr}⟩`;
}
