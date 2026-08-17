// contact.mjs — render a scaled contact sheet of produced sprites and screenshot it
// with the project-local Playwright, so the art can be inspected. Not part of the build.
import { chromium } from "playwright";
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (p.endsWith(".png")) out.push(p);
  }
  return out;
}

const group = process.argv[2] || "";
const files = walk(ASSETS).filter((f) => f.includes(group)).sort();
const cells = files.map((f) => {
  const rel = relative(ROOT, f);
  return `<div class="c"><img src="file://${f}"><div class="l">${rel.replace("assets/", "")}</div></div>`;
}).join("");
const html = `<!doctype html><html><head><style>
body{background:#141a20;margin:0;padding:12px;font-family:monospace;color:#93a2b2}
.grid{display:flex;flex-wrap:wrap;gap:10px}
.c{background:#0a0d12;border:1px solid #2c343e;padding:4px;text-align:center}
img{image-rendering:pixelated;width:96px;height:96px;object-fit:contain;background:linear-gradient(45deg,#20242c 25%,transparent 25%,transparent 75%,#20242c 75%),linear-gradient(45deg,#20242c 25%,#141a20 25%,#141a20 75%,#20242c 75%);background-size:16px 16px;background-position:0 0,8px 8px}
.l{font-size:9px;margin-top:2px;color:#5d6b7a;max-width:96px;word-break:break-all}
</style></head><body><div class="grid">${cells}</div></body></html>`;
const out = join(ROOT, "tools/.contact.html");
writeFileSync(out, html);

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
await page.goto("file://" + out);
await page.waitForTimeout(300);
await page.screenshot({ path: join(ROOT, "tools/.contact.png"), fullPage: true });
await browser.close();
console.log("wrote tools/.contact.png for", files.length, "files");
