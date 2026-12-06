// Helpers for the grammar widget's trace tab (tab "trace"): split a typed input into
// the grammar's terminals, and name the parsers. No imports, so `node --test` runs it.

import type { Parser } from "./types.ts";

export const PARSER_LABEL: Record<Parser, string> = { ll1: "LL(1)", slr: "SLR(1)", clr: "CLR(1)", lalr: "LALR(1)" };

/**
 * The engine reads space-separated tokens. Input typed with spaces is used as is;
 * input without spaces ("id+id*id") is split by longest match against the terminals.
 * A character no terminal starts with becomes its own token (the trace then reports
 * the error at that token). A trailing "$" is dropped: the engine adds its own.
 */
export function tokenizeInput(input: string, terminals: readonly string[]): string[] {
  const trimmed = input.trim().replace(/\s*\$$/, "");
  if (!trimmed) return [];
  if (/\s/.test(trimmed)) return trimmed.split(/\s+/);
  const terms = [...terminals].filter(Boolean).sort((a, b) => b.length - a.length);
  const out: string[] = [];
  let i = 0;
  while (i < trimmed.length) {
    const hit = terms.find((t) => trimmed.startsWith(t, i));
    const tok = hit ?? Array.from(trimmed.slice(i))[0]!;
    out.push(tok);
    i += tok.length;
  }
  return out;
}

/** The top of a trace row's stack (its last space-separated symbol): the instructor writes it on the right. */
export function stackTop(stack: string): string {
  const parts = stack.trim().split(/\s+/);
  return parts[parts.length - 1] ?? "";
}
