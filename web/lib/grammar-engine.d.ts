// Types for assets/grammar-engine.js (imported unchanged; it sets window.GrammarEngine).
// Shapes read from the engine source: parse, analyse, lrTrace, ll1Trace, EPS, END.

export interface Production {
  lhs: string;
  rhs: string[];
}

export interface Grammar {
  prods: Production[];
  nonterminals: string[];
  terminals: string[];
  start: string;
  /** Augmented start symbol, e.g. "E'". */
  aug: string;
  errors: string[];
  isNT: (symbol: string) => boolean;
}

export interface FirstFollow {
  first: Record<string, Set<string>>;
  follow: Record<string, Set<string>>;
  firstOfSeq: (seq: string[]) => Set<string>;
}

export interface LL1Table {
  /** table[A][a] = production indexes into g.prods (0-based). */
  table: Record<string, Record<string, number[] | undefined>>;
  conflicts: { row: string; col: string }[];
}

/** p = production index in P (0 is S' -> S), d = dot position, la = lookahead (LR(1) only). */
export interface Item {
  p: number;
  d: number;
  la?: string;
}

export interface LRState {
  items: Item[];
  from: { state: number; symbol: string } | null;
  kernelSize?: number;
}

export interface Edge {
  from: number;
  symbol: string;
  to: number;
}

export interface Collection {
  /** Augmented productions: P[0] = S' -> S, P[k] = g.prods[k - 1]. */
  P: Production[];
  states: LRState[];
  edges: Edge[];
}

export interface LALRState {
  items: Item[];
  /** The CLR states merged into this one. */
  members: number[];
  /** "36", or "10/11" when a member is above 9. */
  name: string;
}

export interface LALRCollection {
  P: Production[];
  states: LALRState[];
  edges: Edge[];
  merged: boolean;
}

export interface LRTable {
  /** action[state][terminal] = ["s4"] | ["r2"] | ["acc"] | several on a conflict. */
  action: Record<string, string[] | undefined>[];
  goto: Record<string, number | undefined>[];
  conflicts: { state: number; symbol: string; kind: "shift-reduce" | "reduce-reduce" }[];
}

export interface TraceRow {
  stack: string;
  input: string;
  action: string;
  kind: "shift" | "reduce" | "acc" | "error";
  cell?: [number | string, string];
}

export interface AnalysisOk {
  g: Grammar;
  ff: FirstFollow;
  ll: LL1Table;
  lr0: Collection;
  slr: LRTable;
  lr1: Collection;
  clr: LRTable;
  lalrC: LALRCollection;
  lalr: LRTable;
  errors: [];
}

export interface AnalysisError {
  g: Grammar;
  errors: string[];
}

export type Analysis = AnalysisOk | AnalysisError;

export interface GrammarEngine {
  EPS: "ε";
  END: "$";
  parse(text: string): Grammar;
  analyse(text: string): Analysis;
  lrTrace(g: Grammar, coll: Collection | LALRCollection, table: LRTable, input: string, limit?: number): TraceRow[];
  ll1Trace(g: Grammar, ll: LL1Table, input: string, limit?: number): TraceRow[];
}

declare global {
  interface Window {
    GrammarEngine?: GrammarEngine;
  }
}
