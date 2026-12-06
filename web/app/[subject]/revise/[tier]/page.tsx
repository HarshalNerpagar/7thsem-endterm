import type { Metadata } from "next";

import { revisionHtml } from "@/components/hub/data";
import { ReviseSheet, type SheetBlock } from "@/components/hub/revise-sheet";
import { REVISE_TIERS, TIER_LABEL, type ReviseTier } from "@/components/shell/routes";
import { getSubject, getSubjects, loadNotes } from "@/lib/content";

export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects().flatMap((s) => REVISE_TIERS.map((tier) => ({ subject: s.id, tier })));
}

export async function generateMetadata({ params }: PageProps<"/[subject]/revise/[tier]">): Promise<Metadata> {
  const { tier } = await params;
  return { title: `Revise · ${TIER_LABEL[tier as ReviseTier]}` };
}

// Copy from hub.js TIERS. The 1-day plan names Compiler Design blocks, so it is shown only there.
const TIERS: Record<ReviseTier, { title: string; lead: string; plan?: string[]; subjectPlan?: Record<string, string[]> }> = {
  full: {
    title: "Full syllabus notes",
    lead: "One chapter per syllabus block: plain-English concepts, analogies, her worked examples, how each is asked, recipes, traps and practice.",
  },
  day: {
    title: "Last day: one-day revision",
    lead: "Every definition and every recipe, each with a mini example.",
    subjectPlan: {
      "compiler-design": [
        "Morning: blocks 06, 05 and 04, the procedures worth the most marks. Rework one past-paper table on paper.",
        "Afternoon: blocks 02, 03 and 07. Do the block practice after each one.",
        "Evening: blocks 08, 09, 10 and 01, then the mixed test. Re-read your weak topics before sleeping.",
      ],
    },
  },
  hours: {
    title: "Last 2 hours",
    lead: "Only what is most likely to earn marks. About 10 minutes a block, then:",
    plan: ["Spend the last 20 minutes on your weak topics list on Today."],
  },
  minutes: { title: "Last 30 minutes", lead: "Read these lines once, calmly. No new material now." },
};

export default async function RevisePage({ params }: PageProps<"/[subject]/revise/[tier]">) {
  const { subject: id, tier: rawTier } = await params;
  const tier = rawTier as ReviseTier;
  const subject = getSubject(id);
  const notes = new Map(loadNotes(id).map((n) => [n.slug, n]));
  const t = TIERS[tier];
  const plan = t.subjectPlan?.[id] ?? t.plan;
  const lead = t.subjectPlan?.[id] ? `${t.lead} Work through it in this order:` : t.lead;
  const blocks: SheetBlock[] = subject.blocks.map((b) => {
    const note = notes.get(b.slug);
    return {
      block: { id: b.id, slug: b.slug, title: b.title, priority: b.priority, evidence: b.evidence, hasNotes: Boolean(note) },
      html: tier === "full" || !note ? null : revisionHtml(note, tier),
    };
  });
  return <ReviseSheet subject={id} tier={tier} title={t.title} lead={lead} plan={plan} blocks={blocks} />;
}
