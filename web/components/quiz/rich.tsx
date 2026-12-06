// Quiz prompts, options and explanations are authored HTML in subjects/*/quiz/*.js
// (code, pre, table, b, br), rendered as-is the way hub.js does. The content comes
// from the repo at build time, never from the learner.

import { cn } from "@/lib/utils";

export const RICH = cn(
  "[&_b]:font-semibold [&_strong]:font-semibold",
  "[&_code]:rounded-sm [&_code]:bg-muted [&_code]:px-[.35em] [&_code]:py-[.1em] [&_code]:text-[.9em]",
  "[&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:bg-muted [&_pre]:px-4 [&_pre]:py-3 [&_pre]:text-[.9em] [&_pre]:leading-relaxed",
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_table]:my-3 [&_table]:border-collapse [&_table]:font-mono [&_table]:text-sm [&_table]:tabular-nums",
  "[&_th]:border-b [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-muted-foreground",
  "[&_td]:border-b [&_td]:px-3 [&_td]:py-1.5",
);

export function Rich({ html, className, as: Tag = "div", id }: { html: string; className?: string; as?: "div" | "span" | "p"; id?: string }) {
  return <Tag id={id} className={cn(RICH, className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Plain text of a prompt, for compact lists. */
export function plainText(html: string, max = 140): string {
  const text = html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
