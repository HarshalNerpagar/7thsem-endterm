"use client";

// The practice scopes: Mixed, Weak topics, Review (with the due count) and a block picker.

import Link from "next/link";
import { useRouter } from "next/navigation";

import { href } from "@/components/shell/routes";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ProgressCatalog } from "@/lib/progress/catalog";
import { useReviewDue, useWeakTopics } from "@/lib/progress/selectors";
import { cn } from "@/lib/utils";

export function ScopeNav({ catalog, scope }: { catalog: ProgressCatalog; scope: string }) {
  const router = useRouter();
  const review = useReviewDue(catalog);
  const weak = useWeakTopics(catalog);
  const blockScope = /^(block|topic)-(\d\d)/.exec(scope)?.[2];
  const items = [
    { scope: "mixed", label: "Mixed", count: null },
    { scope: "weak", label: "Weak topics", count: weak.hydrated ? weak.topics.length : null },
    { scope: "review", label: "Review", count: review.hydrated ? review.due.length : null },
  ];
  return (
    <nav aria-label="Practice sets" className="flex flex-wrap items-center gap-1 border-b pb-3">
      {items.map((it) => {
        const active = it.scope === scope;
        return (
          <Link
            key={it.scope}
            href={href.practice(catalog.id, it.scope)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              active && "bg-muted font-medium text-foreground",
            )}
          >
            {it.label}
            {it.count ? (
              <span className="rounded-full bg-background px-1.5 text-xs tabular-nums text-muted-foreground ring-1 ring-border" data-testid={`count-${it.scope}`}>
                {it.count}{it.scope === "review" ? " due" : ""}
              </span>
            ) : null}
          </Link>
        );
      })}
      <div className="ml-auto">
        <Select value={blockScope ?? ""} onValueChange={(id) => router.push(href.practice(catalog.id, `block-${id}`))}>
          <SelectTrigger aria-label="Practice one block" className="w-56" size="sm">
            <SelectValue placeholder="One block…" />
          </SelectTrigger>
          <SelectContent align="end">
            {catalog.blocks.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">{b.id}</span> {b.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </nav>
  );
}
