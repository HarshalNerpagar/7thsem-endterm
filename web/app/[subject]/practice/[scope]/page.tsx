import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PracticeSession } from "@/components/quiz/practice-session";
import { ProgressTransfer } from "@/components/quiz/progress-transfer";
import { ScopeNav } from "@/components/quiz/scope-nav";
import { subjectQuestions, topicScope } from "@/lib/analytics";
import { getSubject, getSubjects, loadQuestions, type Question, type Subject } from "@/lib/content";
import { getProgressCatalog } from "@/lib/progress/server";

// Scopes (hub.js `#/<id>/quiz/<scope>`): mixed | weak | review | block-NN | topic-NN-<slug>.
// mixed, weak and review are picked on the client from stored progress, so they
// receive the whole bank; block and topic pages receive only their own questions.
const FIXED = ["mixed", "weak", "review"] as const;

function topicScopes(subject: Subject): Map<string, { block: string; topic: string }> {
  const map = new Map<string, { block: string; topic: string }>();
  for (const q of subjectQuestions(subject, loadQuestions(subject.id))) {
    const scope = topicScope(q.block, q.topic);
    if (!map.has(scope)) map.set(scope, { block: q.block, topic: q.topic });
  }
  return map;
}

interface Resolved { title: string; pool: Question[] }

function resolve(subject: Subject, scope: string): Resolved | null {
  const all = subjectQuestions(subject, loadQuestions(subject.id));
  if ((FIXED as readonly string[]).includes(scope)) {
    const title = scope === "mixed" ? "Mixed test · all blocks" : scope === "weak" ? "Weak topics" : "Review";
    return { title, pool: all };
  }
  const blockId = /^block-(\d\d)$/.exec(scope)?.[1];
  if (blockId) {
    const block = subject.blocks.find((b) => b.id === blockId);
    return block ? { title: `Block ${block.id} · ${block.title}`, pool: all.filter((q) => q.block === block.id) } : null;
  }
  const topic = topicScopes(subject).get(scope);
  if (topic) {
    const block = subject.blocks.find((b) => b.id === topic.block);
    return { title: `${block ? `${block.id} · ` : ""}${topic.topic}`, pool: all.filter((q) => topicScope(q.block, q.topic) === scope) };
  }
  return null;
}

export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects().flatMap((s) =>
    [...FIXED, ...s.blocks.map((b) => `block-${b.id}`), ...topicScopes(s).keys()].map((scope) => ({ subject: s.id, scope })));
}

export async function generateMetadata({ params }: PageProps<"/[subject]/practice/[scope]">): Promise<Metadata> {
  const { subject, scope } = await params;
  return { title: `Practice · ${resolve(getSubject(subject), scope)?.title ?? scope}` };
}

export default async function PracticePage({ params }: PageProps<"/[subject]/practice/[scope]">) {
  const { subject: id, scope } = await params;
  const subject = getSubject(id);
  const resolved = resolve(subject, scope);
  if (!resolved) notFound();
  const catalog = getProgressCatalog(id);
  return (
    <div className="mx-auto w-full max-w-[44rem] space-y-6 pb-10">
      <ScopeNav catalog={catalog} scope={scope} />
      <PracticeSession catalog={catalog} scope={scope} title={resolved.title} pool={resolved.pool} />
      <ProgressTransfer compact className="border-t pt-4" />
    </div>
  );
}
