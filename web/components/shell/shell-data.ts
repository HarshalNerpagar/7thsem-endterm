// Server-side data for the shell: P1's sidebar slice plus what the shell's own
// features need (Best order, each block's lesson for "Continue", the chip label).
import "server-only";

import { getSubjects, lessonForBlock } from "@/lib/content";
import { getShellSubjects, type ShellSubject } from "@/lib/content/shell";
import { shortName } from "@/lib/search/normalize";

export interface NavSubject extends ShellSubject {
  short: string;
  /** Block ids in Best order (recommendedOrder first, then the rest). */
  order: string[];
  /** Block id -> its primary lesson (legacy topic id and step count). */
  lessons: Record<string, { topic: string; steps: number }>;
}

export function getNavSubjects(): NavSubject[] {
  const full = new Map(getSubjects().map((s) => [s.id, s]));
  return getShellSubjects().map((shell) => {
    const subject = full.get(shell.id)!;
    const lessons: NavSubject["lessons"] = {};
    for (const block of subject.blocks) {
      const lesson = lessonForBlock(block);
      if (lesson) lessons[block.id] = { topic: lesson.topic, steps: lesson.steps.length };
    }
    return {
      ...shell,
      short: shortName(subject.title),
      order: [...new Set([...subject.recommendedOrder.map((r) => r.block), ...subject.blocks.map((b) => b.id)])],
      lessons,
    };
  });
}
