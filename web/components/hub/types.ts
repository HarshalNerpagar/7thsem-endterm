// Serialisable slices of subject content that the hub's client components need.
// Built on the server by ./data.ts and passed as props, so pages prerender with the
// content and only progress is read on the client.

import type { Priority, RecommendedStep, TocEntry } from "@/lib/content/types";

export interface HubTopic {
  title: string;
  /** Heading id of the topic's `###` in the block's notes (hub.js slugify). */
  slug: string;
}

export interface HubBlock {
  id: string;
  slug: string;
  title: string;
  priority: Priority;
  evidence: string;
  topics: HubTopic[];
  hasNotes: boolean;
  /** Minutes to read the full chapter at ~200 words a minute. */
  readMinutes: number;
  /** Legacy topic ids of every lesson link (v1 counts any `completed` one as studied). */
  legacy: string[];
  /** The block's primary lesson, served at /[s]/learn/[block]. */
  lesson: { topic: string; title: string; steps: number; hasVideo: boolean; walkMinutes: number } | null;
}

export interface HubQuestion {
  id: string;
  block: string;
  topic: string;
}

export interface HubSubject {
  id: string;
  title: string;
  goal: string;
  recommendedOrder: RecommendedStep[];
  blocks: HubBlock[];
  questions: HubQuestion[];
  /** Minutes of the shortest past paper, for the "do a timed paper" estimate. */
  paperMinutes: number | null;
  hasPapers: boolean;
}

/** A notes document ready for the reader: links rewritten, practice links inserted. */
export interface ReaderDoc {
  slug: string;
  title: string;
  html: string;
  sections: TocEntry[];
}

export interface ChapterOption {
  value: string;
  label: string;
  href: string;
}
