// smoke.mjs — load the built game at a sub-path, check no 404s/console errors,
// drive the debug API, and screenshot the title.
import { chromium } from "playwright";

const URL = process.argv[2] || "http://localhost:5177/runs/testrun/build/";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("requestfailed", (r) => errors.push("404/fail: " + r.url()));

await page.goto(URL, { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await page.waitForFunction(() => !!window.__deepcore, null, { timeout: 5000 }).catch(() => errors.push("no __deepcore"));

const title = await page.evaluate(() => {
  const d = window.__deepcore;
  d.reset({ seed: 12345 });
  const s0 = d.snapshot();
  d.startExpedition("standard", "standard");
  const b = d.buildings();
  d.step(120); // 2s
  const s1 = d.snapshot();
  return { screen0: s0.screen, screen1: s1.screen, depth: s1.depthMeters, buildings: b.length, minerRow: s1.miner.row, fuel: s1.miner.fuel };
});
console.log("title/state:", JSON.stringify(title));
await page.screenshot({ path: "tools/.smoke-title.png" });

// dig test: teleport to open cell, drill down
const dig = await page.evaluate(() => {
  const d = window.__deepcore;
  d.reset({ seed: 7 });
  d.startExpedition("standard", "standard");
  d.teleport(15, 30);
  d.setTile(15, 30, { kind: "tunnel" });
  d.step(30); // fall
  d.keyDown("KeyS");
  d.step(120); // drill down ~2s
  d.keyUp("KeyS");
  const s = d.snapshot();
  return { row: s.miner.row, state: s.miner.state, drilling: s.miner.drilling, fuel: s.miner.fuel };
});
console.log("dig:", JSON.stringify(dig));

console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no console errors / 404s");
await browser.close();
