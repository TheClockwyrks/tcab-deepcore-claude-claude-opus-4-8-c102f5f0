// proof.mjs — capture the required proof-of-implementation artifacts from the built
// game, using the project-local Playwright and the __deepcore automation surface.
import { chromium } from "playwright";
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";

const URL = process.argv[2] || "http://localhost:5177/runs/testrun/build/";
mkdirSync("proof", { recursive: true });

const browser = await chromium.launch({ args: ["--no-sandbox"] });

async function newPage(ctx) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 720 });
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.__deepcore);
  return page;
}

// ---------- screenshots ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await newPage(ctx);

  // title
  await page.waitForTimeout(400);
  await page.screenshot({ path: "proof/title.png" });

  // mine — band transition, ore, material node, scanner, live drilling with debris
  await page.evaluate(() => {
    const d = window.__deepcore;
    d.reset({ seed: 24 }); d.startExpedition("standard", "standard");
    d.grantCredits(20000); d.grantGear({ drill: 4, scanner: 3, jetpack: 3, fuel: 4, hull: 3 });
    // carve a shaft crossing the topsoil->rockbed boundary (row 125/126) so both bands show
    for (let r = 118; r <= 128; r++) { d.setTile(15, r, { kind: "tunnel" }); }
    d.setTile(14, 126, { kind: "tunnel" }); d.setTile(16, 126, { kind: "tunnel" });
    // ore veins (both bands) + a gem + a material node in view
    d.setTile(16, 124, { kind: "ore", ore: "ferron" });
    d.setTile(14, 127, { kind: "ore", ore: "argenite" });
    d.setTile(13, 127, { kind: "ore", ore: "verdite" });
    d.setTile(17, 127, { kind: "material", material: "resonite" });
    d.teleport(15, 125);
    d.setAutoStep(true);
    d.keyDown("KeyS");
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: "proof/mine.png" });
  await page.evaluate(() => window.__deepcore.keyUp("KeyS"));

  // surface — six buildings, miner, rocket partway, a panel open
  await page.evaluate(() => {
    const d = window.__deepcore;
    d.reset({ seed: 24 }); d.startExpedition("standard", "standard");
    d.grantCredits(60000); d.giveMaterial("resonite");
    d.fabricate(); d.fabricate(); // hull frame + fuel cells installed
    d.teleport(11, 0);
    d.setAutoStep(true);
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__deepcore.openPanel("launch-pad"));
  await page.waitForTimeout(200);
  await page.screenshot({ path: "proof/surface.png" });

  // game-over — Victory with summary
  await page.evaluate(() => {
    const d = window.__deepcore;
    d.reset({ seed: 24 }); d.startExpedition("standard", "standard");
    d.step(1500); // ~25s of elapsed time on the surface for the summary clock
    // earn some credits and register real depth so the summary reads a genuine run
    d.grantGear(5); d.addCargo("pyronium", 40); d.sell();
    d.addCargo("adamite", 20); d.sell();
    d.teleport(15, 480); d.step(20); d.teleport(15, 60);
    d.grantCredits(100000); d.giveMaterial("resonite"); d.giveMaterial("cryenite");
    d.fabricate(); d.fabricate(); d.fabricate(); d.fabricate();
    d.spawnCoreSample(); d.fabricate();
    d.launch();
    d.setAutoStep(true);
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: "proof/game-over.png" });

  await ctx.close();
}

// ---------- loop.webm ----------
async function record(name, script) {
  const dir = join("proof", ".vid-" + name);
  rmSync(dir, { recursive: true, force: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
  const page = await newPage(ctx);
  await script(page);
  const vpath = await page.video().path();
  await ctx.close();
  renameSync(vpath, join("proof", name + ".webm"));
  rmSync(dir, { recursive: true, force: true });
}

await record("loop", async (page) => {
  await page.evaluate(() => {
    const d = window.__deepcore;
    d.reset({ seed: 31 }); d.startExpedition("standard", "standard");
    d.grantGear({ drill: 4, jetpack: 3, fuel: 4, cargo: 3, scanner: 2 });
    // a shaft with ore in the side wall
    for (let r = 8; r <= 20; r++) d.setTile(15, r, { kind: "tunnel" });
    d.setTile(16, 16, { kind: "ore", ore: "cuprite" });
    d.setTile(16, 17, { kind: "ore", ore: "marlite" });
    d.setTile(15, 21, { kind: "rock" });
    d.teleport(15, 14);
    d.setAutoStep(true);
  });
  await page.waitForTimeout(500);
  // drill down
  await page.evaluate(() => window.__deepcore.keyDown("KeyS"));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__deepcore.keyUp("KeyS"));
  // drill sideways into ore
  await page.evaluate(() => window.__deepcore.keyDown("KeyD"));
  await page.waitForTimeout(1400);
  await page.evaluate(() => window.__deepcore.keyUp("KeyD"));
  // jetpack back up
  await page.evaluate(() => window.__deepcore.keyDown("KeyW"));
  await page.waitForTimeout(1800);
  await page.evaluate(() => window.__deepcore.keyUp("KeyW"));
  await page.waitForTimeout(300);
  // surface: sell + buy upgrade
  await page.evaluate(() => { const d = window.__deepcore; d.teleport(6, 0); d.addCargo("cuprite", 6); });
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__deepcore.openPanel("ore-market"));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__deepcore.sell());
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__deepcore.openPanel("upgrade-shop"));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__deepcore.buyUpgrade("drill"));
  await page.waitForTimeout(900);
});

await record("core-run", async (page) => {
  await page.evaluate(() => {
    const d = window.__deepcore;
    d.reset({ seed: 31 }); d.startExpedition("standard", "standard");
    d.grantCredits(100000); d.grantGear(5);
    d.giveMaterial("resonite"); d.giveMaterial("cryenite");
    d.fabricate(); d.fabricate(); d.fabricate(); d.fabricate(); // 4 installed
    const core = d.findTile("core");
    // carve a stand above the core and a shaft up past a lava tile
    for (let r = core.row - 6; r < core.row; r++) d.setTile(core.col, r, { kind: "tunnel" });
    d.setTile(core.col, core.row - 4, { kind: "lava" });
    d.teleport(core.col, core.row - 1);
    d.setAutoStep(true);
    window.__core = core;
  });
  await page.waitForTimeout(500);
  // drill the core -> extraction VFX + countdown
  await page.evaluate(() => window.__deepcore.keyDown("KeyS"));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__deepcore.keyUp("KeyS"));
  await page.waitForTimeout(700);
  // ascend past lava
  await page.evaluate(() => window.__deepcore.keyDown("KeyW"));
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.__deepcore.keyUp("KeyW"));
  // surface: fabricate ignition + launch
  await page.evaluate(() => { const d = window.__deepcore; d.teleport(20, 0); });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__deepcore.openPanel("launch-pad"));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__deepcore.fabricate()); // ignition
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__deepcore.launch());
  await page.waitForTimeout(1800);
});

await browser.close();
console.log("proof captured");
