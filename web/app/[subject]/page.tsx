import type { Metadata } from "next";

import { getHubSubject } from "@/components/hub/data";
import { Today } from "@/components/hub/today";
import { getSubject, getSubjects } from "@/lib/content";

export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects().map((s) => ({ subject: s.id }));
}

export async function generateMetadata({ params }: PageProps<"/[subject]">): Promise<Metadata> {
  const { subject } = await params;
  return { title: `Today · ${getSubject(subject).title}` };
}

// Today: Do this now, readiness, weak topics and the syllabus blocks (hub.js renderDashboard).
export default async function TodayPage({ params }: PageProps<"/[subject]">) {
  const { subject } = await params;
  return <Today subject={getHubSubject(subject)} />;
}
