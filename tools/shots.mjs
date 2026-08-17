// shots.mjs — capture a few in-situ screenshots to eyeball the game.
import { chromium } from "playwright";
const URL = process.argv[2] || "http://localhost:5177/runs/testrun/build/";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("pageerror:", e.message));
await page.goto(URL, { waitUntil: "networkidle" });
await page.waitForFunction(() => !!window.__deepcore);

// title
await page.waitForTimeout(300);
await page.screenshot({ path: "tools/.shot-title.png" });

// surface with a building panel + a couple rocket parts
await page.evaluate(() => {
  const d = window.__deepcore;
  d.reset({ seed: 42 });
  d.startExpedition("standard", "standard");
  d.grantCredits(50000);
  d.grantGear({ scanner: 2 });
  d.fabricate(); // hull frame
  d.step(2);
  d.openPanel("upgrade-shop");
  d.step(1);
});
await page.waitForTimeout(200);
await page.screenshot({ path: "tools/.shot-surface.png" });

// live mine mid-dig
await page.evaluate(() => {
  const d = window.__deepcore;
  d.reset({ seed: 3 });
  d.startExpedition("standard", "standard");
  d.grantGear({ drill: 3, scanner: 3, jetpack: 3, fuel: 3 });
  d.closePanel();
  d.teleport(15, 180);
  for (let c = 12; c <= 18; c++) { d.setTile(c, 180, { kind: "tunnel" }); d.setTile(c, 181, { kind: "tunnel" }); }
  d.setTile(19, 180, { kind: "ore", ore: "voltite" });
  d.setTile(11, 180, { kind: "ore", ore: "argenite" });
  d.setTile(16, 181, { kind: "rock" });
  d.teleport(15, 179);
  d.step(20);
  d.keyDown("KeyD");
  d.step(40);
});
await page.waitForTimeout(200);
await page.screenshot({ path: "tools/.shot-mine.png" });

// deep with lava + drilling down
await page.evaluate(() => {
  const d = window.__deepcore;
  d.reset({ seed: 9 });
  d.startExpedition("standard", "standard");
  d.grantGear(4);
  d.teleport(15, 300);
  d.setTile(15, 300, { kind: "tunnel" });
  d.setTile(15, 301, { kind: "tunnel" });
  d.step(20);
  d.keyDown("KeyS");
  d.step(30);
});
await page.waitForTimeout(150);
await page.screenshot({ path: "tools/.shot-deep.png" });

await browser.close();
console.log("shots captured");
