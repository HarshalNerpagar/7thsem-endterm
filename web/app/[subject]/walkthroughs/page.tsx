import type { Metadata } from "next";

import { getWalkthroughSubject } from "@/components/walkthroughs/data";
import { WalkthroughsPage } from "@/components/walkthroughs/walkthroughs-page";
import { getSubjects } from "@/lib/content";

export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects().map((s) => ({ subject: s.id }));
}

export const metadata: Metadata = { title: "Walkthroughs" };

// Every block's walkthrough with the learner's position; each card opens /learn/[block]?stage=walk.
export default async function Walkthroughs({ params }: PageProps<"/[subject]/walkthroughs">) {
  const { subject } = await params;
  return <WalkthroughsPage subject={getWalkthroughSubject(subject)} />;
}
