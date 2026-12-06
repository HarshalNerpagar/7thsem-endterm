import type { Priority } from "@/lib/content/types";

interface WalkTiming {
  /** Expected total, rounded to 5 minutes (lib/content/walk-time.ts). */
  minutes: number;
  /** Seconds per scene (flat order) or per classic step, for "time left". */
  parts: number[];
}

export type BlockWalk =
  | ({ kind: "new"; topic: string; concepts: { id: string; title: string; scenes: string[] }[] } & WalkTiming)
  | ({ kind: "classic"; topic: string; steps: number } & WalkTiming);

export interface WalkthroughBlock {
  id: string;
  slug: string;
  title: string;
  priority: Priority;
  walk: BlockWalk | null;
}

export interface WalkthroughSubject {
  id: string;
  title: string;
  blocks: WalkthroughBlock[];
  /** Block ids in Best order (recommendedOrder first, then the rest). */
  order: string[];
}
