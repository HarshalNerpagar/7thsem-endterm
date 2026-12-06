"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

import { THEME_KEY } from "@/lib/progress/keys";

// Same storage key and raw values as v1 (system | light | dark), so a theme chosen
// in either app applies to both on the same origin. next-themes' pre-paint script
// replaces v1's inline one. `.dark` drives the tokens; `data-theme` mirrors v1.
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      storageKey={THEME_KEY}
      attribute={["class", "data-theme"]}
      themes={["light", "dark"]}
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
