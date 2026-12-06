// "Next in Best order" for the end of a lesson: the block after this one in the subject's
// recommendedOrder, or the next block by number when the subject has no order.
// Pure (no fs), so pages call it with data they already loaded.

import type { Block, Subject } from "../content/types.ts";

export function nextBlockInOrder(subject: Subject, block: Block): Block | null {
  const order = subject.recommendedOrder.map((step) => step.block);
  const ids = order.length ? order : subject.blocks.map((b) => b.id);
  const at = ids.indexOf(block.id);
  if (at < 0) return null;
  for (const id of ids.slice(at + 1)) {
    const next = subject.blocks.find((b) => b.id === id);
    if (next) return next;
  }
  return null;
}
