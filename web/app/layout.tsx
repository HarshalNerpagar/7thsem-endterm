import type { Metadata } from "next";

import { AppShell } from "@/components/shell/app-shell";
import { getNavSubjects } from "@/components/shell/shell-data";
import { ThemeProvider } from "@/components/shell/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ProgressHydrator } from "@/lib/progress/store";

import { inter, jetbrains } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Study hub", template: "%s · Study hub" },
  description: "Notes, lessons, practice and past papers for end-semester revision.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const subjects = getNavSubjects();
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${jetbrains.variable} antialiased`}>
      <body className="min-h-svh">
        <ThemeProvider>
          <TooltipProvider delayDuration={300}>
            <ProgressHydrator subjectIds={subjects.map((s) => s.id)} />
            <AppShell subjects={subjects}>{children}</AppShell>
            <Toaster position="bottom-right" duration={2000} />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
