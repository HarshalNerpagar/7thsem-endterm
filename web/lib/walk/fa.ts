// Step a DFA one symbol at a time (the dfa widget and its tests).
// A missing arrow means the machine is stuck: the string is rejected there.

import type { Machine } from "./types.ts";

export interface FaStep {
  /** Symbols read so far. */
  read: number;
  /** Current state, or null once stuck. */
  state: string | null;
  /** The edge just taken, `from->to`, if any. */
  edge: string | null;
  /** The symbol that had no arrow (set when stuck). */
  stuckOn?: string;
}

export function transition(machine: Machine, state: string, symbol: string): string | null {
  const edge = machine.edges.find(([f, s]) => f === state && s === symbol);
  return edge ? edge[2] : null;
}

/** Every configuration from the start (read 0) to the end of the input or the stuck point. */
export function runDfa(machine: Machine, input: string): FaStep[] {
  const steps: FaStep[] = [{ read: 0, state: machine.start, edge: null }];
  let state: string | null = machine.start;
  const symbols = [...input];
  for (let i = 0; i < symbols.length && state !== null; i++) {
    const sym = symbols[i]!;
    const next = transition(machine, state, sym);
    if (next === null) {
      steps.push({ read: i, state: null, edge: null, stuckOn: sym });
      break;
    }
    steps.push({ read: i + 1, state: next, edge: `${state}->${next}` });
    state = next;
  }
  return steps;
}

export function accepts(machine: Machine, input: string): boolean {
  const steps = runDfa(machine, input);
  const last = steps[steps.length - 1]!;
  return last.state !== null && last.read === [...input].length && machine.accept.includes(last.state);
}

/** Symbols the machine has arrows for (ε excluded). */
export function alphabet(machine: Machine): string[] {
  return [...new Set(machine.edges.map(([, s]) => s).filter((s) => s !== "ε"))].sort();
}
