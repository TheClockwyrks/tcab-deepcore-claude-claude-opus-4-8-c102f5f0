// serve.mjs — static server that mounts dist/ under a per-run sub-path, to verify the
// build works at a non-root base. Usage: node tools/serve.mjs [port] [prefix]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const PORT = Number(process.argv[2] || 5177);
const PREFIX = process.argv[3] || "/runs/testrun/build/";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json", ".wav": "audio/wav", ".svg": "image/svg+xml", ".mid": "audio/midi" };

const server = createServer(async (req, res) => {
  try {
    let url = decodeURIComponent((req.url || "/").split("?")[0]);
    if (url.startsWith(PREFIX)) url = url.slice(PREFIX.length - 1);
    if (url === "/" || url === "") url = "/index.html";
    const p = normalize(join(DIST, url));
    if (!p.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    const s = await stat(p).catch(() => null);
    if (!s || s.isDirectory()) { res.writeHead(404); return res.end("not found"); }
    const buf = await readFile(p);
    res.writeHead(200, { "Content-Type": MIME[extname(p)] || "application/octet-stream" });
    res.end(buf);
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
server.listen(PORT, () => console.log(`serving dist at http://localhost:${PORT}${PREFIX}`));
