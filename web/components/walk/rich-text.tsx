"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { parseInline, type Inline, type MarkKind } from "@/lib/walk/markup";
import { glossaryKey } from "@/lib/walk/model";
import { cn } from "@/lib/utils";

/** The walk's glossary, for the hover card on **terms**. */
export const GlossaryContext = createContext<Record<string, string>>({});

/** The four meanings plus a new term (spec §4). Fills come from globals.css tokens. */
export const MARK_CLASS: Record<Exclude<MarkKind, "term">, string> = {
  look: "bg-focus-mark text-foreground shadow-[inset_0_-2px_0_var(--focus-border)]",
  reason: "bg-reason-mark text-foreground shadow-[inset_0_-2px_0_var(--reason-border)]",
  trap: "bg-trap-mark text-foreground shadow-[inset_0_-2px_0_var(--trap-border)]",
  exam: "bg-exam-mark text-foreground shadow-[inset_0_-2px_0_var(--exam-border)]",
};

const CODE = "rounded-[4px] bg-muted px-[.28em] py-[.04em] font-mono text-[1em] font-medium text-foreground [font-variant-ligatures:none]";

function Term({ children, raw }: { children: ReactNode; raw: string }) {
  const glossary = useContext(GlossaryContext);
  const key = glossaryKey(glossary, raw);
  const strong = <strong className="font-semibold text-foreground" data-term={raw}>{children}</strong>;
  if (!key) return strong;
  return (
    <HoverCard openDelay={150} closeDelay={80}>
      <HoverCardTrigger asChild>
        <strong
          tabIndex={0}
          data-term={raw}
          className="cursor-help rounded-[3px] font-semibold text-foreground underline decoration-muted-foreground/60 decoration-dotted decoration-[1.5px] underline-offset-[.22em] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {children}
        </strong>
      </HoverCardTrigger>
      <HoverCardContent side="top" className="w-72 p-3 text-[15px] leading-normal" data-testid="term-card">
        <p className="mb-1 text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">{key}</p>
        <p>{glossary[key]}</p>
      </HoverCardContent>
    </HoverCard>
  );
}

function render(nodes: Inline[], keyPrefix = ""): ReactNode[] {
  return nodes.map((n, i) => {
    const key = `${keyPrefix}${i}`;
    if (n.t === "text") return <span key={key}>{n.text}</span>;
    if (n.t === "code") return <code key={key} className={CODE}>{n.text}</code>;
    const inner = render(n.children, `${key}.`);
    if (n.kind === "term") return <Term key={key} raw={n.raw}>{inner}</Term>;
    return (
      <mark key={key} data-mark={n.kind} className={cn("rounded-[4px] px-[.18em] py-[.02em] [box-decoration-break:clone]", MARK_CLASS[n.kind])}>
        {inner}
      </mark>
    );
  });
}

/** markdown-lite text (spec §7). */
export function RichText({ text, className }: { text: string; className?: string }) {
  const nodes = useMemo(() => parseInline(text), [text]);
  return <span className={className}>{render(nodes)}</span>;
}
