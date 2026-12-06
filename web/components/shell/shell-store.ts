"use client";

// Small client-only preferences owned by the shell, kept outside the shared
// progress keys (they are UI state, not study progress):
//   study:search-recent:v1  last 5 palette items opened
//   study:search-used:v1    "1" once the palette has been opened
//   study:onboarding:v1     { at, subject, level } after onboarding (or skip)
// Each is read through useSyncExternalStore so server and first client render agree.

import { useSyncExternalStore } from "react";

export const RECENT_KEY = "study:search-recent:v1";
export const SEARCH_USED_KEY = "study:search-used:v1";
export const ONBOARDING_KEY = "study:onboarding:v1";

export type StudyLevel = "zero" | "some" | "revising";

export interface OnboardingRecord {
  at: number;
  subject: string | null;
  level: StudyLevel | null;
  skipped?: boolean;
}

export interface RecentItem {
  id: string;
  title: string;
  href: string;
  kind: string;
  chip?: string;
}

const EVENT = "study:shell-store";

function rawGet(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

export function setItem(key: string, value: string): void {
  try { window.localStorage.setItem(key, value); } catch { /* storage unavailable */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/** Raw localStorage value; null on the server and during hydration. */
export function useStoredValue(key: string): string | null {
  return useSyncExternalStore(subscribe, () => rawGet(key), () => null);
}

/** True only on the client after hydration. */
export function useMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

export function readRecent(): RecentItem[] {
  try {
    const list = JSON.parse(rawGet(RECENT_KEY) ?? "[]") as unknown;
    return Array.isArray(list) ? (list as RecentItem[]).filter((r) => r && typeof r.href === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function pushRecent(item: RecentItem): void {
  const next = [item, ...readRecent().filter((r) => r.id !== item.id)].slice(0, 5);
  setItem(RECENT_KEY, JSON.stringify(next));
}

export function readOnboarding(): OnboardingRecord | null {
  try {
    const v = JSON.parse(rawGet(ONBOARDING_KEY) ?? "null") as OnboardingRecord | null;
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

/** Ask the shell to open a dialog it owns (used by palette actions). */
export const OPEN_BACKUP_EVENT = "study:open-backup";
export function openBackupDialog(): void {
  window.dispatchEvent(new Event(OPEN_BACKUP_EVENT));
}
