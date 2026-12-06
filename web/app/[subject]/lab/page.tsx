import type { Metadata } from "next";

import { LabLoader } from "@/components/lab/lab-loader";
import { getSubjects } from "@/lib/content";

// Only subjects whose blocks link to the grammar lab get a /lab page.
export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects()
    .filter((s) => s.blocks.some((b) => b.lessons.some((l) => l.href.startsWith("grammar-lab.html"))))
    .map((s) => ({ subject: s.id }));
}

export const metadata: Metadata = { title: "Grammar lab" };

// Grammar lab (?tab=ff|ll1|lr0|slr|lr1|clr|lalr|trace), a port of grammar-lab.html.
export default function LabPage() {
  return <LabLoader />;
}
