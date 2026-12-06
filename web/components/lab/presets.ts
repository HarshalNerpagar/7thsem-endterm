// Example grammars and tabs, copied from grammar-lab.html so results match the old lab.

export type LabTab = "ff" | "ll1" | "lr0" | "slr" | "lr1" | "clr" | "lalr" | "trace";
export type TraceKind = "ll1" | "slr" | "clr" | "lalr";

export const TABS: { id: LabTab; label: string; short: string }[] = [
  { id: "ff", label: "FIRST & FOLLOW", short: "FIRST & FOLLOW" },
  { id: "ll1", label: "LL(1) table", short: "LL(1)" },
  { id: "lr0", label: "LR(0) items", short: "LR(0) items" },
  { id: "slr", label: "SLR(1) table", short: "SLR(1)" },
  { id: "lr1", label: "LR(1) items", short: "LR(1) items" },
  { id: "clr", label: "CLR(1) table", short: "CLR(1)" },
  { id: "lalr", label: "LALR(1)", short: "LALR(1)" },
  { id: "trace", label: "Parse trace", short: "Trace" },
];

export const isTab = (t: string | null): t is LabTab => TABS.some((x) => x.id === t);

export interface Preset {
  name: string;
  g: string;
  input: string;
  tab?: LabTab;
}

export const PRESETS: Preset[] = [
  { name: "Mid-Sem A Q1 (CLR)", g: "S -> 0 T | E 2 | F 1\nT -> E 1 | F 2\nE -> A\nF -> A\nA -> ε", input: "0 1", tab: "clr" },
  { name: "Re-Mid B Q1 (SLR)", g: "S -> M | O\nM -> i M e M | u\nO -> i T\nT -> M e O | S", input: "i u e u", tab: "slr" },
  { name: "Expression (LR)", g: "E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id", input: "id + id * id" },
  { name: "Expression (LL(1))", g: "E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id", input: "id + id * id" },
  { name: "S → aBa (Lec 10)", g: "S -> a B a\nB -> b B | ε", input: "a b b a" },
  { name: "CLR classic", g: "S -> C C\nC -> c C | d", input: "c d d" },
  { name: "SLR conflict (L = R)", g: "S -> L = R | R\nL -> * R | id\nR -> L", input: "id = id" },
  { name: "Dangling else", g: "S -> i E t S | i E t S e S | a\nE -> b", input: "i b t a" },
];
