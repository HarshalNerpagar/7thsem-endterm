// Route builders for the v2 IA (research/ux-v2/learning-ux.md §1). Trailing slashes
// match `trailingSlash: true`, so links point straight at folder/index.html.

export const REVISE_TIERS = ["full", "day", "hours", "minutes"] as const;
export type ReviseTier = (typeof REVISE_TIERS)[number];
export const TIER_LABEL: Record<ReviseTier, string> = { full: "Full notes", day: "1-day", hours: "2-hour", minutes: "30-minute" };

export const href = {
  subject: (s: string) => `/${s}/`,
  notes: (s: string, block: string, anchor?: string) => `/${s}/notes/${block}/${anchor ? `#${anchor}` : ""}`,
  learn: (s: string, block: string) => `/${s}/learn/${block}/`,
  walkthroughs: (s: string) => `/${s}/walkthroughs/`,
  practice: (s: string, scope: string) => `/${s}/practice/${scope}/`,
  revise: (s: string, tier: ReviseTier) => `/${s}/revise/${tier}/`,
  papers: (s: string) => `/${s}/papers/`,
  order: (s: string) => `/${s}/order/`,
  lab: (s: string) => `/${s}/lab/`,
};

export type Section = "today" | "learn" | "walkthroughs" | "notes" | "practice" | "revise" | "papers" | "order" | "lab";

export interface ParsedPath {
  subject: string | null;
  section: Section | null;
  /** block slug for notes/learn, scope for practice, tier for revise */
  arg: string | null;
}

export function parsePath(pathname: string): ParsedPath {
  const [subject = null, section = null, arg = null] = pathname.split("/").filter(Boolean);
  if (!subject) return { subject: null, section: null, arg: null };
  if (!section) return { subject, section: "today", arg: null };
  const known: Section[] = ["learn", "walkthroughs", "notes", "practice", "revise", "papers", "order", "lab"];
  return { subject, section: known.includes(section as Section) ? (section as Section) : null, arg };
}
