// Topic id -> lessons/<folder>, copied from assets/course-topic.js (`folders`).
// `npm run check` asserts that every `?topic=` link in subjects/*/subject.js resolves
// here to a folder that has a lesson file. Keep in step with the old player until v2 replaces it.

export const LEGACY_TOPICS = {
  lexer: "02-lexer",
  cfg: "03-cfg",
  predictive: "04-predictive",
  "automata-basics": "01-automata",
  bottomup: "05-bottom-up",
  tac: "06-ast-tac",
  turing: "07-turing",
  runtime: "08-runtime",
  optimization: "09-optimization",
  b01: "b01-foundations",
  b02: "b02-automata",
  b03: "b03-lexer",
  b04: "b04-cfg",
  b05: "b05-predictive",
  phases: "10-phases",
  thompson: "11-thompson",
  scanner: "12-scanner",
  grammars: "13-grammars",
  llfull: "14-ll1-full",
} as const satisfies Record<string, string>;

export type LegacyTopic = keyof typeof LEGACY_TOPICS;

/** `automata-basics` is the warm-up; the old player loads basics-lesson.js instead of lesson.js. */
export const LESSON_FILE: Partial<Record<LegacyTopic, string>> = {
  "automata-basics": "basics-lesson.js",
};

/** "Continue to ..." links at the end of a lesson, copied from course-topic.js (`nextTopics`). */
export const NEXT_TOPICS: Partial<Record<LegacyTopic, [LegacyTopic, string]>> = {
  lexer: ["cfg", "Continue to CFG and PDA"],
  cfg: ["predictive", "Continue to Predictive parsing"],
  predictive: ["bottomup", "Continue to Bottom-up parsing"],
  bottomup: ["tac", "Continue to AST, types and TAC"],
  tac: ["turing", "Continue to Turing machines"],
  turing: ["runtime", "Continue to Runtime and code generation"],
  runtime: ["optimization", "Continue to Optimization"],
  b01: ["b02", "Continue to DFA and NFA"],
  b02: ["b03", "Continue to Lexical analysis"],
  b03: ["b04", "Continue to CFG and PDA"],
  b04: ["b05", "Continue to Predictive parsing"],
  b05: ["bottomup", "Continue to Bottom-up parsing"],
};

/** Topics the old progress store accepts (assets/study-progress.js `topics`). */
export const PROGRESS_TOPICS = [
  "regex", "automata", "lexer", "cfg", "predictive", "bottomup", "tac", "turing", "runtime",
  "optimization", "phases", "thompson", "scanner", "grammars", "llfull", "b01", "b02", "b03", "b04", "b05",
] as const;

export function isLegacyTopic(topic: string): topic is LegacyTopic {
  return Object.hasOwn(LEGACY_TOPICS, topic);
}

export function lessonFile(topic: LegacyTopic): string {
  return `${LEGACY_TOPICS[topic]}/${LESSON_FILE[topic] ?? "lesson.js"}`;
}

/** Extract X from `lessons/course-topic.html?topic=X&...`; null for other links. */
export function topicFromHref(href: string): string | null {
  const match = /course-topic\.html\?(.*)$/.exec(href);
  if (!match) return null;
  return new URLSearchParams(match[1]).get("topic");
}
