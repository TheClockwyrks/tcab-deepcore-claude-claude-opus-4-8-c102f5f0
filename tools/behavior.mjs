// behavior.mjs — exercise core systems through the debug API and assert outcomes.
import { chromium } from "playwright";
const URL = process.argv[2] || "http://localhost:5177/runs/testrun/build/";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on("pageerror", (e) => errs.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
await page.goto(URL, { waitUntil: "networkidle" });
await page.waitForFunction(() => !!window.__deepcore);

const results = await page.evaluate(() => {
  const d = window.__deepcore;
  const out = {};
  const eq = (k, got, want) => { out[k] = (got === want ? "OK" : `FAIL got=${JSON.stringify(got)} want=${JSON.stringify(want)}`); };
  const truthy = (k, v, note) => { out[k] = v ? "OK" : `FAIL ${note} (${JSON.stringify(v)})`; };

  // determinism: same seed -> same first material position
  d.reset({ seed: 111 }); d.startExpedition("standard", "standard");
  const m1 = d.findTile("material");
  d.reset({ seed: 111 }); d.startExpedition("standard", "standard");
  const m2 = d.findTile("material");
  eq("determinism", JSON.stringify(m1), JSON.stringify(m2));

  // world sizes
  d.reset({ seed: 5 }); d.startExpedition("standard", "quick");
  const core = d.findTile("core");
  truthy("quick-core", core && core.row >= 245 && core.row <= 251, "quick core ~250");

  // selling + credits
  d.reset({ seed: 5 }); d.startExpedition("standard", "standard");
  d.addCargo("ferron", 5);
  const beforeSell = d.snapshot().cargo.slotsUsed;
  d.sell();
  const s = d.snapshot();
  eq("sell-empties", s.cargo.slotsUsed, 0);
  eq("sell-credits", s.credits, 140); // 5*28
  truthy("sell-had-cargo", beforeSell === 5, "cargo before sell");

  // upgrade grants capacity immediately
  d.grantCredits(1000); d.setFuel(30);
  const f0 = d.snapshot().miner.fuel, mf0 = d.snapshot().miner.maxFuel;
  d.buyUpgrade("fuel");
  const s2 = d.snapshot();
  eq("fuel-upgrade-max", s2.miner.maxFuel, 175);
  truthy("fuel-upgrade-grant", Math.abs(s2.miner.fuel - (f0 + 75)) < 1, "fuel +75 on buy");

  // overload + drop
  d.reset({ seed: 5 }); d.startExpedition("standard", "standard");
  d.addCargo("adamite", 15); // heavy, tier1 lift 350; 15*84=1260 > 350
  truthy("overload", d.snapshot().miner.overloaded, "overloaded with heavy haul");
  d.dropOre("adamite");
  truthy("drop-reduces", d.snapshot().cargo.slotsUsed === 14, "dropped one");

  // gas detonation damages hull
  d.reset({ seed: 5 }); d.startExpedition("standard", "standard");
  d.grantGear({ drill: 5, hull: 5 });
  d.teleport(15, 200); d.setTile(15, 200, { kind: "tunnel" }); d.setTile(15, 201, { kind: "tunnel" });
  d.setTile(15, 202, { kind: "gas" });
  d.teleport(15, 201);
  const hullBefore = d.snapshot().miner.hull;
  d.keyDown("KeyS"); d.step(120); d.keyUp("KeyS");
  const hullAfter = d.snapshot().miner.hull;
  truthy("gas-damage", hullAfter < hullBefore, `hull ${hullBefore}->${hullAfter}`);

  // lava drill lump damages hull, radiator reduces
  d.reset({ seed: 5 }); d.startExpedition("standard", "standard");
  d.grantGear({ drill: 5, hull: 5, radiator: 1 });
  d.teleport(15, 300); d.setTile(15, 300, { kind: "tunnel" }); d.setTile(15, 301, { kind: "lava" });
  d.teleport(15, 300);
  const lh0 = d.snapshot().miner.hull;
  d.keyDown("KeyS"); d.step(120); d.keyUp("KeyS");
  const lh1 = d.snapshot().miner.hull;
  truthy("lava-damage", lh1 < lh0, `lava hull ${lh0}->${lh1}`);

  // core run: extract -> timer -> fabricate ignition -> launch -> victory
  d.reset({ seed: 5 }); d.startExpedition("standard", "standard");
  d.grantCredits(100000); d.giveMaterial("resonite"); d.giveMaterial("cryenite");
  d.fabricate(); d.fabricate(); d.fabricate(); d.fabricate(); // 4 comps
  d.spawnCoreSample();
  truthy("core-timer", d.snapshot().coreTimer !== null && d.snapshot().coreTimer <= 90, "core timer running");
  d.fabricate(); // ignition
  eq("ignition-installed", d.snapshot().rocket.installed.length, 5);
  eq("core-timer-stopped", d.snapshot().coreTimer, null);
  d.launch();
  eq("victory", d.snapshot().screen, "victory");
  truthy("victory-summary", !!d.snapshot().summary, "summary present");

  // save blocked while core sample live
  d.reset({ seed: 5 }); d.startExpedition("standard", "standard");
  d.spawnCoreSample();
  const saved = d.save();
  eq("save-blocked-core", saved, false);

  // death -> game over, hardcore deletes save
  d.reset({ seed: 5 }); d.startExpedition("hardcore", "standard");
  d.setHull(1); d.teleport(15, 200); d.setTile(15, 200, { kind: "tunnel" }); d.setTile(15, 201, { kind: "gas" }); d.teleport(15, 200);
  d.grantGear({ drill: 5 });
  d.keyDown("KeyS"); d.step(120); d.keyUp("KeyS");
  eq("hardcore-death", d.snapshot().screen, "game-over");

  // fall impact: a long plunge onto solid ground costs hull; a short drop does not
  d.reset({ seed: 5 }); d.startExpedition("standard", "standard");
  d.grantGear({ hull: 3 });
  for (let r = 40; r <= 60; r++) d.setTile(15, r, { kind: "tunnel" });
  d.setTile(15, 61, { kind: "rock" });
  d.teleport(15, 41); d.setHull(220);
  d.step(120); // fall ~20 tiles then land
  truthy("fall-impact", d.snapshot().miner.hull < 220, `hull after plunge ${d.snapshot().miner.hull}`);

  // short drop is safe
  d.reset({ seed: 5 }); d.startExpedition("standard", "standard");
  for (let r = 40; r <= 42; r++) d.setTile(15, r, { kind: "tunnel" });
  d.setTile(15, 43, { kind: "rock" });
  d.teleport(15, 41); const sh = d.snapshot().miner.hull;
  d.step(60);
  truthy("short-drop-safe", d.snapshot().miner.hull === sh, "no chip damage on a short drop");

  // jetpack climb: gains height (row decreases) and burns fuel
  d.reset({ seed: 5 }); d.startExpedition("standard", "standard");
  for (let r = 20; r <= 40; r++) d.setTile(15, r, { kind: "tunnel" });
  d.teleport(15, 38); d.setFuel(100);
  const jr0 = d.snapshot().miner.row, jf0 = d.snapshot().miner.fuel;
  d.keyDown("KeyW"); d.step(90); d.keyUp("KeyW");
  const sJ = d.snapshot();
  truthy("jetpack-climb", sJ.miner.row < jr0, `row ${jr0}->${sJ.miner.row}`);
  truthy("jetpack-fuel", sJ.miner.fuel < jf0, `fuel ${jf0}->${sJ.miner.fuel}`);

  // manual step determinism: after reset autoStep false
  d.reset({ seed: 1 });
  eq("reset-autostep", d.snapshot().autoStep, false);

  return out;
});

for (const [k, v] of Object.entries(results)) console.log((v === "OK" ? "  ok " : "FAIL ") + k + (v === "OK" ? "" : " :: " + v));
const fails = Object.values(results).filter((v) => v !== "OK").length;
console.log(errs.length ? "\nERRORS:\n" + errs.join("\n") : "\nno runtime errors");
console.log(fails ? `\n${fails} FAILURES` : "\nall behavior checks passed");
await browser.close();
process.exit(fails ? 1 : 0);
