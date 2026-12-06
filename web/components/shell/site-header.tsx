"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";

import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

import { href, parsePath, TIER_LABEL, type ReviseTier, type Section } from "./routes";
import { SearchCommand } from "./search-command";
import type { NavSubject } from "./shell-data";
import { ThemeToggle } from "./theme-toggle";

const SECTION_LABEL: Record<Section, string> = {
  today: "Today", learn: "Learn", walkthroughs: "Walkthroughs", notes: "Notes", practice: "Practice",
  revise: "Revise", papers: "Past papers", order: "Best order", lab: "Grammar lab",
};

function sectionHref(subject: string, section: Section): string | undefined {
  switch (section) {
    case "order": return href.order(subject);
    case "papers": return href.papers(subject);
    case "lab": return href.lab(subject);
    case "walkthroughs": return href.walkthroughs(subject);
    case "learn": return href.order(subject);
    case "practice": return href.practice(subject, "mixed");
    case "revise": return href.revise(subject, "day");
    default: return undefined;
  }
}

function practiceLabel(scope: string): string {
  if (scope === "mixed") return "Mixed";
  if (scope === "weak") return "Weak topics";
  if (scope === "review") return "Review";
  const block = /^block-(\d\d)$/.exec(scope);
  return block ? `Block ${block[1]}` : scope;
}

/** One 48px line: sidebar toggle, breadcrumb, search trigger, theme toggle. */
export function SiteHeader({ subjects }: { subjects: NavSubject[] }) {
  const parsed = parsePath(usePathname());
  const subject = subjects.find((s) => s.id === parsed.subject);
  const crumbs: { label: string; to?: string; mono?: string }[] = [];
  if (subject) {
    crumbs.push({ label: subject.title, to: href.subject(subject.id) });
    if (parsed.section && parsed.section !== "today") {
      crumbs.push({ label: SECTION_LABEL[parsed.section], to: sectionHref(subject.id, parsed.section) });
      if (parsed.arg) {
        const block = subject.blocks.find((b) => b.slug === parsed.arg);
        if (block) crumbs.push({ label: block.title, mono: block.id });
        else crumbs.push({
          label: parsed.section === "practice" ? practiceLabel(parsed.arg)
            : parsed.section === "revise" ? TIER_LABEL[parsed.arg as ReviseTier] ?? parsed.arg
            : parsed.arg,
        });
      }
    }
  } else {
    crumbs.push({ label: "Study hub" });
  }

  return (
    <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 rounded-t-xl border-b bg-card px-3">
      <SidebarTrigger className="-ml-1 text-muted-foreground" aria-label="Toggle sidebar (⌘B)" />
      <Separator orientation="vertical" className="mr-1 h-4! self-center!" />
      <Breadcrumb className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap text-[0.8125rem]">
          {crumbs.map((c, i) => (
            <Fragment key={`${c.label}-${i}`}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem className={i < crumbs.length - 1 ? "hidden min-w-0 md:inline-flex" : "min-w-0"}>
                {c.to && i < crumbs.length - 1 ? (
                  <BreadcrumbLink asChild><Link href={c.to} className="truncate">{c.label}</Link></BreadcrumbLink>
                ) : (
                  <BreadcrumbPage className="truncate">
                    {c.mono && <span className="mr-1.5 font-mono text-xs text-muted-foreground tabular-nums">{c.mono}</span>}
                    {c.label}
                  </BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="flex w-full max-w-[28rem] min-w-0 shrink justify-end">
        <SearchCommand subjects={subjects} />
      </div>
      <ThemeToggle />
    </header>
  );
}
