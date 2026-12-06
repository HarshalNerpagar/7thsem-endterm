// Copies lessons/<folder>/video/*.{mp4,jpg} to web/public/media/<folder>/.
// Runs before `dev` and `build`. public/media is gitignored.
// Unchanged files (same size and mtime) are skipped. Locally a hard link is tried
// first to save disk; any failure falls back to a plain copy. Never reads sources/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.resolve(web, "..");
const lessons = path.join(root, "lessons");
const target = path.join(web, "public", "media");
const wanted = /\.(mp4|jpg)$/i;
const link = !process.env.VERCEL && !process.env.CI;

let copied = 0, linked = 0, skipped = 0, bytes = 0;
const expected = new Set();

for (const folder of fs.readdirSync(lessons).sort()) {
  const video = path.join(lessons, folder, "video");
  if (!fs.existsSync(video) || !fs.statSync(video).isDirectory()) continue;
  for (const name of fs.readdirSync(video).filter((n) => wanted.test(n))) {
    const from = path.join(video, name);
    const to = path.join(target, folder, name);
    expected.add(to);
    const src = fs.statSync(from);
    bytes += src.size;
    if (fs.existsSync(to)) {
      const dst = fs.statSync(to);
      if (dst.size === src.size && (dst.ino === src.ino || Math.abs(dst.mtimeMs - src.mtimeMs) < 1)) { skipped++; continue; }
      fs.rmSync(to);
    }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (link) {
      try { fs.linkSync(from, to); linked++; continue; } catch { /* different volume: copy */ }
    }
    fs.copyFileSync(from, to);
    fs.utimesSync(to, src.atime, src.mtime);
    copied++;
  }
}

// Remove media whose source is gone.
let removed = 0;
if (fs.existsSync(target)) {
  for (const folder of fs.readdirSync(target)) {
    const dir = path.join(target, folder);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir, name);
      if (!expected.has(file)) { fs.rmSync(file); removed++; }
    }
    if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
  }
}

console.log(`sync-media: ${expected.size} files (${(bytes / 1e6).toFixed(0)} MB): ${linked} linked, ${copied} copied, ${skipped} unchanged, ${removed} removed`);
