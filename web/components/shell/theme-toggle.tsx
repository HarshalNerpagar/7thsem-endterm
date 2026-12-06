"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { THEMES, type ThemeMode } from "@/lib/progress/keys";

import { useMounted } from "./shell-store";

const LABEL: Record<ThemeMode, string> = { system: "System", light: "Light", dark: "Dark" };
const ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/** System / Light / Dark, stored raw under `study:theme` by next-themes (same as v1). */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // The stored theme is unknown on the server; show the neutral System state until mounted.
  const mounted = useMounted();
  const mode: ThemeMode = mounted && THEMES.includes(theme as ThemeMode) ? (theme as ThemeMode) : "system";
  const Icon = ICON[mode];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Colour theme: ${LABEL[mode]}`}
          data-theme-mode={mode}
          className="gap-1.5 px-2 text-muted-foreground"
        >
          <Icon aria-hidden />
          <span className="hidden lg:inline">{LABEL[mode]}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={mode} onValueChange={(v) => setTheme(v)}>
          {THEMES.map((t) => {
            const ItemIcon = ICON[t];
            return (
              <DropdownMenuRadioItem key={t} value={t} className="gap-2">
                <ItemIcon className="size-4 text-muted-foreground" aria-hidden />
                {LABEL[t]}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
