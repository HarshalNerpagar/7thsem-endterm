// Walkthrough v2 data model: lessons/<folder>/walk.json.
// The binding schema is research/walkthrough-v2/spec.md §7. Everything below that
// is not in §7 is marked EXTENSION; each is optional, so a file written only
// against §7 is still valid. lib/walk/schema.ts validates files against these types.
//
// No imports: this file is shared by Next, the check script and `node --test`.

export type SceneKind = "why" | "picture" | "build" | "name" | "watchout" | "try" | "check" | "recap" | "exam";

export const SCENE_KINDS: readonly SceneKind[] = ["why", "picture", "build", "name", "watchout", "try", "check", "recap", "exam"];

export type Tone = "ink" | "look" | "reason" | "trap" | "exam" | "muted";

export type ElType = "text" | "code" | "chip" | "box" | "slot" | "label" | "char";

/**
 * One element on an `elements` stage. Coordinates are in a 1000×600 box.
 * (x, y) is the element's CENTRE; `w` overrides its default width (see elSize in model.ts).
 */
export interface El {
  id: string;
  type: ElType;
  text: string;
  x: number;
  y: number;
  w?: number;
  tone?: Tone;
  hidden?: boolean;
}

/** A finite automaton named by `ref` (EXTENSION: §7 names refs but does not define them). */
export interface Machine {
  states: string[];
  start: string;
  accept: string[];
  /** [from, symbol, to]. Symbols are single characters, or "ε". */
  edges: [string, string, string][];
  /** State centres in the 1000×600 box. */
  layout?: Record<string, [number, number]>;
}

/** A table named by `ref` (EXTENSION). Cell ids are `<head>:<col>`, row ids are `<head>`, column ids `col:<col>`. */
export interface Table {
  cols: string[];
  rows: { head: string; cells: string[] }[];
  /** Columns before this index are ACTION, the rest GOTO: a heavier rule is drawn at the split. */
  split?: number;
  /** Header of the row-head column (default ""). */
  corner?: string;
}

/** A tree named by `ref` (EXTENSION). Node ids default to their path: "n", "n.0", "n.0.1", ... */
export interface TreeNode {
  id?: string;
  label: string;
  children?: TreeNode[];
}

/** Named data for refs (EXTENSION): inline in walk.json as `data`, and/or in a sibling walk-data.json. */
export interface WalkData {
  machines?: Record<string, Machine>;
  tables?: Record<string, Table>;
  trees?: Record<string, TreeNode>;
  /** Grammar text in the grammar-engine syntax ("E -> T E'\nE' -> + T E' | ε"). */
  grammars?: Record<string, string>;
}

export type Stage =
  | { kind: "elements"; items: El[] }
  | {
      kind: "automaton";
      ref: string;
      layout?: Record<string, [number, number]>;
      /** EXTENSION: an input tape drawn under the machine; each trace transition reads one symbol. */
      input?: string;
      /** EXTENSION: state or edge ids hidden until an `appear` move. */
      hidden?: string[];
    }
  | { kind: "table"; ref: string; hidden?: string[] }
  | { kind: "tree"; ref: string; hidden?: string[] };

export type Move =
  | { do: "appear" | "dim" | "undim" | "mark" | "unmark" | "hide"; ids: string[] }
  | { do: "group"; ids: string[]; into: string }
  | { do: "fly"; id: string; to: string }
  | { do: "trace"; path: string[] }
  | { do: "arrow"; from: string; to: string; label?: string }
  | { do: "set"; id: string; text: string };

export interface Reveal {
  /** markdown-lite: **term**, ==look==, ++reason++, !!trap!!, [[exam]], `code` */
  text: string;
  hinglish?: string;
  moves?: Move[];
}

export interface Check {
  prompt: string;
  options?: string[];
  /** Option index when `options` is given, else the typed answer. */
  answer: number | string;
  why: string;
  /** Option index (as a string) or a typed wrong answer -> its reason. */
  wrong?: Record<string, string>;
}

export type Widget =
  | { kind: "tokenizer"; start: string }
  | { kind: "regex"; pattern: string; tests: string[] }
  | { kind: "dfa"; ref: string; start: string }
  | { kind: "grammar"; ref: string; tab: string };

export interface Scene {
  id: string;
  kind: SceneKind;
  title: string;
  stage: Stage;
  reveals: Reveal[];
  check?: Check;
  widget?: Widget;
  source?: string;
  legacyStep?: number;
}

export interface Concept {
  id: string;
  title: string;
  examLine: string;
  scenes: Scene[];
}

export interface Walk {
  version: 2;
  title: string;
  glossary: Record<string, string>;
  concepts: Concept[];
  data?: WalkData;
}

/** A scene with its position, for flat navigation. */
export interface ScenePos {
  concept: number;
  scene: number;
  /** Index in the flat list of all scenes. */
  flat: number;
}

/** `compiler-design:<topic>:walk2` */
export interface Walk2Position {
  /** Concept id. */
  concept: string;
  /** Scene id. */
  scene: string;
  /** 0-based reveal index. */
  reveal: number;
}
