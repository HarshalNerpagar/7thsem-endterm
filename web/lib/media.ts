// Every media URL goes through here, so moving the videos to Blob/R2 later is
// one environment variable: NEXT_PUBLIC_MEDIA_BASE (default "/media").
// Files are copied from lessons/<folder>/video/ by scripts/sync-media.mjs.
export function mediaUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_MEDIA_BASE ?? "/media").replace(/\/$/, "");
  return `${base}/${path.replace(/^\//, "")}`;
}
