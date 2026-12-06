"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { href, REVISE_TIERS, type ReviseTier } from "@/components/shell/routes";

import { LAST_SUBJECT_KEY } from "./keys";

/**
 * Map a v1 hub hash (`#/<id>/<view>/<arg>/<anchor>`, assets/hub.js `route`) to its v2 path.
 * Unknown subjects fall back to the first one, as in v1.
 */
export function legacyHashToPath(hash: string, subjectIds: string[]): string | null {
  if (!hash.startsWith("#/")) return null;
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map((p) => {
    try { return decodeURIComponent(p); } catch { return p; }
  });
  const [rawId, view, arg, anchor] = parts;
  const id = rawId && subjectIds.includes(rawId) ? rawId : subjectIds[0];
  if (!id) return null;
  switch (view) {
    case undefined: return href.subject(id);
    case "notes": return arg ? href.notes(id, arg, anchor) : href.subject(id);
    case "revise": return href.revise(id, REVISE_TIERS.includes(arg as ReviseTier) ? (arg as ReviseTier) : "day");
    case "papers": return `${href.papers(id)}${arg ? `#${arg}` : ""}`;
    case "quiz": return href.practice(id, arg || "mixed");
    case "order": return href.order(id);
    default: return href.subject(id);
  }
}

/** On `/`: honour old hash links, then go to the only (or last used) subject. */
export function HomeRedirect({ subjectIds }: { subjectIds: string[] }) {
  const router = useRouter();
  useEffect(() => {
    const legacy = legacyHashToPath(window.location.hash, subjectIds);
    if (legacy) { router.replace(legacy); return; }
    let last: string | null = null;
    try { last = window.localStorage.getItem(LAST_SUBJECT_KEY); } catch { /* ignore */ }
    const target = subjectIds.length === 1 ? subjectIds[0] : last && subjectIds.includes(last) ? last : null;
    if (target) router.replace(href.subject(target));
  }, [router, subjectIds]);
  return null;
}
