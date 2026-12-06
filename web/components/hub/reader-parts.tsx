"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type RefObject } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { TocEntry } from "@/lib/content/types";
import { cn } from "@/lib/utils";

import type { ChapterOption } from "./types";

/**
 * Scroll-spy: the id of the last heading (h2/h3 with an id, inside `root`) whose top
 * has passed `offset` px from the viewport top. Null before the first heading.
 */
export function useScrollSpy(root: RefObject<HTMLElement | null>, selector = "h2[id], h3[id]", offset = 112): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const headings = Array.from(el.querySelectorAll<HTMLElement>(selector));
    let frame = 0;
    const update = () => {
      frame = 0;
      let current: string | null = null;
      for (const h of headings) {
        if (h.getBoundingClientRect().top - offset > 0) break;
        current = h.id;
      }
      // At the very bottom, the last heading wins even if it never reaches the offset.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 && headings.length) {
        current = headings.at(-1)!.id;
      }
      setActive((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [root, selector, offset]);
  return active;
}

/** Scroll to a heading, open any closed <details> around it and flash it once. */
export function revealAnchor(id: string, behavior: ScrollBehavior = "auto"): boolean {
  const el = document.getElementById(id);
  if (!el) return false;
  for (let d = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
  el.scrollIntoView({ block: "start", behavior });
  el.classList.remove("flash");
  void el.offsetWidth; // restart the animation
  el.classList.add("flash");
  window.setTimeout(() => el.classList.remove("flash"), 1300);
  return true;
}

/** Flash (and reveal) the hash target on load and on every hash change. */
export function useHashReveal() {
  useEffect(() => {
    const go = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (id) revealAnchor(id);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
}

// ------------------------------------------------------------------ rail

const railLink = "block rounded-sm py-1 pr-2 leading-snug transition-colors duration-100";

/** Right-side contents: ## sections, with the ### children of the section in view. */
export function PageRail({
  sections, active, label = "On this page", lead, children,
}: {
  sections: TocEntry[];
  active: string | null;
  label?: string;
  lead?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const current = sections.find((s) => s.id === active || s.children.some((c) => c.id === active)) ?? null;
  return (
    <nav aria-label={label} className="sticky top-6 flex max-h-[calc(100svh-5rem)] flex-col text-[13px] np-noprint" data-testid="page-rail">
      <p className="mb-2 text-[11px] font-semibold tracking-[.07em] text-muted-foreground uppercase">{label}</p>
      {lead}
      <ol className="-mr-2 min-h-0 flex-1 space-y-px overflow-y-auto border-l pr-2 [scrollbar-width:thin]">
        {sections.map((s) => {
          const isSection = s === current;
          const here = s.id === active;
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={here ? "location" : undefined}
                className={cn(
                  railLink, "-ml-px border-l-2 pl-3",
                  here ? "border-foreground font-medium text-foreground"
                    : isSection ? "border-transparent font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {s.title}
              </a>
              {isSection && s.children.length > 0 && (
                <ol className="mb-1.5 space-y-px">
                  {s.children.map((c) => (
                    <li key={c.id}>
                      <a
                        href={`#${c.id}`}
                        aria-current={c.id === active ? "location" : undefined}
                        className={cn(
                          railLink, "-ml-px border-l-2 pl-6",
                          c.id === active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {c.title}
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
      {children && <div className="mt-4 space-y-3 border-t pt-4">{children}</div>}
    </nav>
  );
}

// ------------------------------------------------------------------ switchers

export function Segmented({ items, label }: { items: { label: string; href: string; active?: boolean }[]; label: string }) {
  return (
    <nav aria-label={label} className="inline-flex h-8 items-center rounded-lg bg-muted p-[3px] text-sm np-noprint">
      {items.map((i) => (
        <Link
          key={i.label}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          className={cn(
            "flex h-full items-center rounded-md px-2.5 font-medium whitespace-nowrap transition-colors duration-100",
            i.active ? "bg-card text-foreground shadow-xs dark:bg-accent dark:shadow-none" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function ChapterSwitcher({ options, value }: { options: ChapterOption[]; value: string }) {
  const router = useRouter();
  return (
    <Select
      value={value}
      onValueChange={(v) => {
        const o = options.find((x) => x.value === v);
        if (o) router.push(o.href);
      }}
    >
      <SelectTrigger size="sm" className="max-w-[22rem] min-w-[14rem] np-noprint" aria-label="Chapter">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
