// Minimal static server for out/ (no dependencies): folder/index.html for
// trailing-slash routes, 404.html for misses, and byte ranges so videos seek.
// Usage: npm run serve [-- --port 4173]
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "out");
const portArg = process.argv.indexOf("--port");
const port = Number(portArg > -1 ? process.argv[portArg + 1] : process.env.PORT ?? 4173);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".mp4": "video/mp4",
};

function resolve(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]);
  const file = path.normalize(path.join(out, clean));
  if (!file.startsWith(out)) return null;
  if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  const index = path.join(file, "index.html");
  if (fs.existsSync(index)) return index;
  return null;
}

http.createServer((req, res) => {
  const url = req.url ?? "/";
  const pathname = url.split("?")[0];
  // trailingSlash: true -> redirect /x to /x/ when /x/index.html exists
  if (!pathname.endsWith("/") && !path.extname(pathname) && fs.existsSync(path.join(out, decodeURIComponent(pathname), "index.html"))) {
    res.writeHead(308, { Location: pathname + "/" + url.slice(pathname.length) }).end();
    return;
  }
  let file = resolve(url);
  let status = 200;
  if (!file) { file = path.join(out, "404.html"); status = 404; }
  const stat = fs.statSync(file);
  const type = types[path.extname(file)] ?? "application/octet-stream";
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range && status === 200) {
    const start = range[1] ? Number(range[1]) : stat.size - Number(range[2]);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
    res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(status, { "Content-Type": type, "Content-Length": stat.size, "Accept-Ranges": "bytes" });
  if (req.method === "HEAD") res.end(); else fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Serving ${out} at http://localhost:${port}/`));
