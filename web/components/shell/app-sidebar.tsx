"use client";

import {
  BookOpen, Check, ChevronsUpDown, DatabaseBackup, FileText, FlaskConical, Footprints, GraduationCap, House, ListChecks, ListOrdered,
  NotebookText,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarRail,
} from "@/components/ui/sidebar";
import type { ShellBlock } from "@/lib/content/shell";
import { daysLeft } from "@/lib/days";
import type { HubState, LegacyProgress } from "@/lib/progress/keys";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { cn } from "@/lib/utils";

import { href, parsePath } from "./routes";
import type { NavSubject } from "./shell-data";
import { openBackupDialog } from "./shell-store";
import { continueLesson, nextInOrder } from "./study-state";

export type BlockStatus = "none" | "read" | "ok" | "weak";

/** hub.js row status at block level: tried ? (>=70% first-try ? ok : weak) : read ? read : none. */
export function blockStatus(block: ShellBlock, hub: HubState | undefined, legacy: LegacyProgress): BlockStatus {
  if (!hub) return "none";
  const tried = block.questionIds.filter((id) => hub.answers[id]);
  if (tried.length) {
    const right = tried.filter((id) => hub.answers[id]?.first).length;
    return right / tried.length >= 0.7 ? "ok" : "weak";
  }
  const read = Boolean(hub.read[block.slug]) || block.legacy.some((t) => legacy.completed[t]);
  return read ? "read" : "none";
}

const STATUS_LABEL: Record<BlockStatus, string> = { none: "Not started", read: "Read", ok: "70%+ first try", weak: "Weak: below 70%" };
const STATUS_DOT: Record<BlockStatus, string> = {
  none: "border border-chart-5/70 bg-transparent",
  read: "bg-chart-2",
  ok: "bg-chart-1",
  weak: "bg-chart-4",
};

function StatusDot({ status }: { status: BlockStatus }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden>
      <span className={cn("size-2 rounded-full transition-colors duration-300", STATUS_DOT[status])} />
    </span>
  );
}

function DaysLeft({ subject, short = false }: { subject: string; short?: boolean }) {
  const hydrated = useHydrated();
  const date = useProgress((s) => s.hubs[subject]?.examDate ?? "");
  const days = hydrated ? daysLeft(date) : null;
  if (!hydrated) return <span className="text-muted-foreground">&nbsp;</span>;
  if (days === null) return <span className="text-muted-foreground">{short ? "No date" : "No exam date set"}</span>;
  if (days < 0) return <span className="text-muted-foreground">Exam passed</span>;
  return <span className="tabular-nums text-muted-foreground">{days === 0 ? "Exam today" : `${days} day${days === 1 ? "" : "s"} left`}</span>;
}

export function AppSidebar({ subjects }: { subjects: NavSubject[] }) {
  const pathname = usePathname();
  const parsed = parsePath(pathname);
  const subject = subjects.find((s) => s.id === parsed.subject) ?? subjects[0];
  const hydrated = useHydrated();
  const hub = useProgress((s) => (subject ? s.hubs[subject.id] : undefined));
  const legacy = useProgress((s) => s.legacy);
  if (!subject) return null;

  const firstOrdered = subject.blocks.find((b) => b.id === subject.order[0]) ?? subject.blocks[0];
  // Learn opens the lesson in progress, else the next block in Best order (after hydration).
  const learnBlock = (hydrated ? continueLesson(subject, legacy)?.block ?? nextInOrder(subject, hub, legacy) : null) ?? firstOrdered;
  const notesBlock = subject.blocks[0]?.slug ?? "";
  const practiceBlock = /^block-(\d\d)$/.exec(parsed.section === "practice" ? parsed.arg ?? "" : "")?.[1];
  const activeBlock = parsed.section === "notes" || parsed.section === "learn" ? parsed.arg
    : practiceBlock ? subject.blocks.find((b) => b.id === practiceBlock)?.slug ?? null : null;

  const nav = [
    { label: "Today", icon: House, to: href.subject(subject.id), active: parsed.section === "today" },
    { label: "Learn", icon: GraduationCap, to: learnBlock ? href.learn(subject.id, learnBlock.slug) : href.order(subject.id), active: parsed.section === "learn" },
    { label: "Walkthroughs", icon: Footprints, to: href.walkthroughs(subject.id), active: parsed.section === "walkthroughs" },
    { label: "Notes", icon: NotebookText, to: href.notes(subject.id, notesBlock), active: parsed.section === "notes" },
    { label: "Practice", icon: ListChecks, to: href.practice(subject.id, "mixed"), active: parsed.section === "practice" },
    { label: "Revise", icon: BookOpen, to: href.revise(subject.id, "day"), active: parsed.section === "revise" },
    { label: "Papers", icon: FileText, to: href.papers(subject.id), active: parsed.section === "papers" },
    { label: "Best order", icon: ListOrdered, to: href.order(subject.id), active: parsed.section === "order" },
    ...(subject.hasLab ? [{ label: "Lab", icon: FlaskConical, to: href.lab(subject.id), active: parsed.section === "lab" }] : []),
  ];

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent" aria-label={`Subject: ${subject.title}. Switch subject`} tooltip={subject.title}>
                  <span className="flex aspect-square size-8 items-center justify-center rounded-md bg-sidebar-primary font-mono text-xs font-semibold text-sidebar-primary-foreground">
                    {subject.mark}
                  </span>
                  <span className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{subject.title}</span>
                    <span className="truncate text-xs"><DaysLeft subject={subject.id} /></span>
                  </span>
                  <ChevronsUpDown className="ml-auto text-muted-foreground" aria-hidden />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-60" align="start" side="bottom">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Subjects</DropdownMenuLabel>
                {subjects.map((s) => (
                  <DropdownMenuItem key={s.id} asChild>
                    <Link href={href.subject(s.id)} className="gap-2">
                      <span className="flex size-6 items-center justify-center rounded-sm border font-mono text-[10px]">{s.mark}</span>
                      <span className="flex-1 truncate">{s.title}</span>
                      <span className="text-xs"><DaysLeft subject={s.id} short /></span>
                      {s.id === subject.id && <Check className="size-3.5" aria-label="current" />}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton asChild isActive={item.active} tooltip={item.label}>
                    <Link href={item.to} aria-current={item.active ? "page" : undefined}>
                      <item.icon aria-hidden />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Blocks</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {subject.blocks.map((block) => {
                const status = hydrated ? blockStatus(block, hub, legacy) : "none";
                const active = activeBlock === block.slug;
                return (
                  <SidebarMenuItem key={block.id}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={`${block.id} ${block.title} · ${STATUS_LABEL[status]}`}
                      className="group-data-[collapsible=icon]:justify-center"
                    >
                      <Link href={href.notes(subject.id, block.slug)} aria-label={`${block.id} ${block.title}, ${STATUS_LABEL[status]}`} data-status={status}>
                        <StatusDot status={status} />
                        <span className="w-5 shrink-0 font-mono text-xs tabular-nums text-muted-foreground">{block.id}</span>
                        <span className="truncate">{block.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {active && parsed.section === "notes" && block.topics.length > 0 && (
                      <SidebarMenuSub>
                        {block.topics.map((topic) => (
                          <SidebarMenuSubItem key={topic.slug}>
                            <SidebarMenuSubButton asChild size="sm">
                              <Link href={href.notes(subject.id, block.slug, topic.slug)}>
                                <span className="truncate">{topic.title}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={openBackupDialog} tooltip="Progress backup" className="text-muted-foreground">
              <DatabaseBackup aria-hidden />
              <span>Progress backup</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <p className="px-2 pb-1 text-[11px] leading-4 text-muted-foreground group-data-[collapsible=icon]:hidden">
          Progress stays in this browser. <kbd className="font-mono">⌘B</kbd> hides the sidebar.
        </p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
