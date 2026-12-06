"use client";

import "@/styles/notes.css";

import { Check, Printer } from "lucide-react";
import Link from "next/link";
import { memo, useRef } from "react";

import { href, REVISE_TIERS, type ReviseTier } from "@/components/shell/routes";
import { Button } from "@/components/ui/button";

import { PRIORITY_LABEL } from "./analytics";
import { PageRail, Segmented, useHashReveal, useScrollSpy } from "./reader-parts";
import type { HubBlock } from "./types";
import { useHub } from "./use-hub";

const TIER_TAB: Record<ReviseTier, string> = { full: "Full", day: "1 day", hours: "2 hours", minutes: "30 min" };

export interface SheetBlock {
  block: Pick<HubBlock, "id" | "slug" | "title" | "priority" | "evidence" | "hasNotes">;
  html: string | null;
}

const SheetBody = memo(function SheetBody({ subject, blocks }: { subject: string; blocks: SheetBlock[] }) {
  return (
    <>
      {blocks.map(({ block, html }) => (
        <section key={block.id} className="mt-12 first:mt-0" aria-labelledby={block.slug}>
          <div className="mb-4 flex items-baseline justify-between gap-4 border-b pb-3">
            <h2 id={block.slug} className="scroll-mt-6 text-xl font-semibold tracking-tight">
              <span className="mr-2 font-mono text-base font-normal text-muted-foreground tabular-nums">{block.id}</span>
              {block.title}
            </h2>
            {block.hasNotes && (
              <Link href={href.notes(subject, block.slug)} className="shrink-0 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline np-noprint">
                Full chapter →
              </Link>
            )}
          </div>
          {html ? (
            <div className="notes-prose" dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <p className="text-muted-foreground">Not written yet.</p>
          )}
        </section>
      ))}
    </>
  );
});

export function ReviseSheet({
  subject, tier, title, lead, plan, blocks,
}: {
  subject: string;
  tier: ReviseTier;
  title: string;
  lead: string;
  plan?: string[];
  blocks: SheetBlock[];
}) {
  const body = useRef<HTMLDivElement>(null);
  const active = useScrollSpy(body, "h2[id]");
  const { hydrated, hub } = useHub(subject);
  useHashReveal();

  const header = (
    <header className="mb-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Revision depth"
          items={REVISE_TIERS.map((t) => ({ label: TIER_TAB[t], href: href.revise(subject, t), active: t === tier }))}
        />
        {tier !== "full" && (
          <Button variant="ghost" size="sm" className="text-muted-foreground np-noprint" onClick={() => window.print()}>
            <Printer aria-hidden />Print
          </Button>
        )}
      </div>
      <p className="mb-2 text-xs font-semibold tracking-[.07em] text-muted-foreground uppercase">Revise</p>
      <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
      <p className="mt-3 max-w-[62ch] text-[15px] leading-relaxed text-muted-foreground">{lead}</p>
      {plan && (
        <ol className="mt-3 max-w-[62ch] list-decimal space-y-1 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:text-muted-foreground">
          {plan.map((p) => <li key={p}>{p}</li>)}
        </ol>
      )}
    </header>
  );

  if (tier === "full") {
    return (
      <div className="mx-auto w-full max-w-[56rem] pb-24">
        {header}
        <ul className="grid grid-cols-2 gap-3">
          {blocks.map(({ block }) => (
            <li key={block.id}>
              <Link
                href={href.notes(subject, block.slug)}
                className="flex h-full flex-col rounded-lg border bg-card p-4 transition-colors duration-100 hover:border-ring hover:bg-accent/40"
              >
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-mono tabular-nums">{block.id}</span>
                  <span>·</span>
                  <span>{PRIORITY_LABEL[block.priority]}</span>
                  {hydrated && hub.read[block.slug] && <span className="ml-auto inline-flex items-center gap-1 text-reason"><Check className="size-3.5" aria-hidden />read</span>}
                </span>
                <span className="mt-1.5 font-semibold tracking-tight">{block.title}</span>
                <span className="mt-1 text-sm leading-snug text-muted-foreground">{block.hasNotes ? block.evidence : "Notes coming"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-[64rem] grid-cols-[minmax(0,44rem)_13rem] justify-center gap-x-14 pb-24 xl:grid-cols-[minmax(0,44rem)_14rem]">
      <article className="min-w-0">
        {header}
        <div ref={body}><SheetBody subject={subject} blocks={blocks} /></div>
      </article>
      <aside className="min-w-0">
        <PageRail
          label="Blocks"
          active={active}
          sections={blocks.map(({ block }) => ({ id: block.slug, title: `${block.id} ${block.title}`, children: [] }))}
        />
      </aside>
    </div>
  );
}
