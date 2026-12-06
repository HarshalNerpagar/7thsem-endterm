// Search index format: one JSON file per subject at public/search/<subject>.json,
// plus public/search/manifest.json. Built by scripts/build-search-index.ts.
// Fields follow research/ux-v2/learning-ux.md §2.

export type SearchKind = "topic" | "heading" | "step" | "quiz" | "paper";

export interface SearchDoc {
  id: string;
  kind: SearchKind;
  subject: string;
  /** Block id ("06"), or "" when the entry spans blocks. */
  block: string;
  title: string;
  /** Breadcrumb, e.g. ["06 Bottom-up parsing", "Concepts"]. */
  path: string[];
  /** Plain one-line snippet, at most 140 characters. Never an answer. */
  snippet: string;
  keywords?: string[];
  href: string;
  /** Quiz/syllabus topic string, used for weak-topic boosting. */
  topic?: string;
  /** Extra plain text for body matching (not shown except as a match window). */
  text?: string;
}

/** A document as stored in the JSON file: the subject comes from the file and the id is the href. */
export type StoredDoc = Omit<SearchDoc, "subject" | "id">;

export interface SearchBlockMeta {
  id: string;
  slug: string;
  title: string;
  /** Legacy topic id of the block's lesson, when there is one (walk-step key). */
  lesson?: string;
  steps?: number;
}

export interface SearchIndexFile {
  version: 1;
  subject: string;
  title: string;
  /** Short chip label, e.g. "CD". */
  short: string;
  builtAt: string;
  /** Block ids in Best order (recommendedOrder), for tie-breaking. */
  order: string[];
  blocks: SearchBlockMeta[];
  hasLab: boolean;
  docs: StoredDoc[];
}

export interface SearchManifest {
  version: 1;
  subjects: { id: string; title: string; short: string; docs: number; bytes: number }[];
}
