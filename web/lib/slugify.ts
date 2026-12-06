// Same as assets/hub.js `slugify`: topic text -> heading id in the notes HTML.
export function slugify(text: string): string {
  return String(text)
    .replace(/<[^>]+>/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_\s-]/gu, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
