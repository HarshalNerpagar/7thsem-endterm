"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, type CSSProperties } from "react";

import { SidebarInset, SidebarProvider, useSidebar } from "@/components/ui/sidebar";

import { AppSidebar } from "./app-sidebar";
import { Onboarding } from "./onboarding";
import { ProgressBackupDialog, useBackupDialog } from "./progress-backup";
import { parsePath } from "./routes";
import { recordWalkOpen } from "./shell-store";
import type { NavSubject } from "./shell-data";
import { SiteHeader } from "./site-header";

/** The lesson player wants the full width: collapse on entering /learn, restore on leaving. */
function CollapseForLessons() {
  const { open, setOpen, isMobile } = useSidebar();
  const inLesson = parsePath(usePathname()).section === "learn";
  const restore = useRef<boolean | null>(null);
  useEffect(() => {
    if (isMobile) return;
    if (inLesson && restore.current === null) {
      restore.current = open;
      if (open) setOpen(false);
    } else if (!inLesson && restore.current !== null) {
      if (restore.current) setOpen(true);
      restore.current = null;
    }
  }, [inLesson, isMobile, open, setOpen]);
  return null;
}

/** Remember the last walkthrough opened (any route into ?stage=walk), for "Continue" on /walkthroughs. */
function RecordWalkOpen() {
  const { subject, section, arg } = parsePath(usePathname());
  const stage = useSearchParams().get("stage");
  const walk = section === "learn" && arg !== null && arg !== "topic" && (stage === "walk" || stage === "walkthrough");
  useEffect(() => {
    if (walk && subject && arg) recordWalkOpen(subject, arg);
  }, [walk, subject, arg]);
  return null;
}

/** Inset sidebar shell (shadcn sidebar-08): 15rem sidebar on `background`, content on a raised card. */
export function AppShell({ subjects, children }: { subjects: NavSubject[]; children: React.ReactNode }) {
  const [backupOpen, setBackupOpen] = useBackupDialog();
  return (
    <SidebarProvider style={{ "--sidebar-width": "15rem" } as CSSProperties}>
      <CollapseForLessons />
      <Suspense fallback={null}><RecordWalkOpen /></Suspense>
      <AppSidebar subjects={subjects} />
      <SidebarInset className="min-w-0 bg-card md:peer-data-[variant=inset]:border md:peer-data-[variant=inset]:shadow-xs dark:md:peer-data-[variant=inset]:shadow-none">
        <SiteHeader subjects={subjects} />
        <div className="flex-1 p-6">{children}</div>
      </SidebarInset>
      <ProgressBackupDialog open={backupOpen} onOpenChange={setBackupOpen} />
      <Onboarding subjects={subjects} />
    </SidebarProvider>
  );
}
