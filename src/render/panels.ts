import { Renderer, registerPanels } from "./renderer";
import { panel, button, text, roundRect, bar } from "./ui";
import {
  PAL, MINERALS, MINERAL_INDEX, ITEMS, ROCKET, TRACKS, Track, UPGRADE_PRICES,
  SCANNER_PRICE, FUEL_MAX, HULL_MAX, CARGO_SLOTS, DRILL_DMG, JETPACK, RADIATOR_EFF,
  SCANNER_RANGE,
} from "../sim/constants";

function itemIcon(ctx: CanvasRenderingContext2D, id: string, x: number, y: number) {
  // small code-drawn icons for the six field supplies
  const s = 22;
  ctx.save();
  ctx.translate(x, y);
  switch (id) {
    case "dynamite":
      ctx.fillStyle = "#b8342a"; roundRect(ctx, 4, 6, 14, 12, 2); ctx.fill();
      ctx.strokeStyle = "#3a1512"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(11, 2); ctx.stroke();
      ctx.fillStyle = "#ffd23a"; ctx.fillRect(10, 0, 2, 2); break;
    case "plastic-explosives":
      ctx.fillStyle = "#c9a24a"; roundRect(ctx, 3, 7, 16, 10, 3); ctx.fill();
      ctx.fillStyle = "#ff5a52"; ctx.fillRect(9, 9, 4, 4); break;
    case "quantum-teleporter":
      ctx.strokeStyle = "#8affda"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(11, 11, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#4ad0ff"; ctx.fillRect(9, 9, 4, 4); break;
    case "matter-transmitter":
      ctx.strokeStyle = "#46d6e6"; ctx.lineWidth = 2; ctx.strokeRect(4, 4, 14, 14); ctx.beginPath(); ctx.arc(11, 11, 4, 0, Math.PI * 2); ctx.fillStyle = "#e8eef5"; ctx.fill(); break;
    case "nanobots":
      ctx.fillStyle = "#46d6e6"; ctx.beginPath(); ctx.moveTo(11, 3); ctx.lineTo(19, 11); ctx.lineTo(11, 19); ctx.lineTo(3, 11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#0a0d12"; ctx.fillRect(10, 7, 2, 8); ctx.fillRect(7, 10, 8, 2); break;
    case "emergency-fuel":
      ctx.fillStyle = "#ffcf4a"; roundRect(ctx, 5, 4, 12, 15, 2); ctx.fill();
      ctx.fillStyle = "#a8791f"; ctx.fillRect(9, 2, 4, 3); break;
  }
  ctx.restore();
}

function fuelDepot(r: Renderer) {
  const ctx = r.ctx, g = r.game;
  panel(ctx, 300, 90, 680, 500, "FUEL DEPOT");
  text(ctx, "Nothing refills on its own — pay to restore fuel and hull.", 324, 90 + 78, PAL.text2, 15);
  // fuel
  let y = 210;
  text(ctx, "FUEL", 340, y - 8, PAL.fuel, 18, "left", true);
  bar(ctx, 340, y, 360, 22, g.fuel / g.maxFuel(), PAL.fuel);
  text(ctx, `${Math.ceil(g.fuel)} / ${g.maxFuel()}`, 520, y + 16, PAL.text, 13, "center", true);
  button(ctx, r.regions, 720, y - 4, 110, 30, "+25 (25 Cr)", "buyfuel:25", { enabled: g.credits >= 1 && g.fuel < g.maxFuel() });
  button(ctx, r.regions, 838, y - 4, 110, 30, "FILL", "buyfuel:fill", { enabled: g.credits >= 1 && g.fuel < g.maxFuel(), color: PAL.fuel });
  // hull
  y = 300;
  text(ctx, "HULL", 340, y - 8, PAL.hull, 18, "left", true);
  bar(ctx, 340, y, 360, 22, g.hull / g.maxHull(), PAL.hull);
  text(ctx, `${Math.ceil(g.hull)} / ${g.maxHull()}`, 520, y + 16, PAL.text, 13, "center", true);
  button(ctx, r.regions, 720, y - 4, 110, 30, "+25 (25 Cr)", "buyrepair:25", { enabled: g.credits >= 1 && g.hull < g.maxHull() });
  button(ctx, r.regions, 838, y - 4, 110, 30, "REPAIR", "buyrepair:full", { enabled: g.credits >= 1 && g.hull < g.maxHull(), color: PAL.hull });
  text(ctx, `Credits: ${g.credits}`, 340, 420, PAL.credits, 18, "left", true);
  text(ctx, "1 Credit = 1 fuel unit / 1 hull point. You pay only for the missing amount.", 340, 452, PAL.text3, 13);
  button(ctx, r.regions, 300 + 680 - 130, 90 + 500 - 56, 106, 36, "CLOSE", "panel:close", { color: PAL.text2 });
}

function oreMarket(r: Renderer) {
  const ctx = r.ctx, g = r.game;
  panel(ctx, 300, 70, 680, 560, "ORE MARKET");
  let y = 150, total = 0;
  const entries = [...g.cargo.entries()];
  if (entries.length === 0) text(ctx, "Cargo bay is empty.", 340, y, PAL.text3, 16);
  for (const [name, count] of entries) {
    const m = MINERALS[MINERAL_INDEX[name]];
    const sub = m.value * count; total += sub;
    text(ctx, name, 340, y, m.isGem ? PAL.credits : PAL.text, 16, "left", m.isGem);
    text(ctx, `x${count}`, 560, y, PAL.text2, 15, "right");
    text(ctx, `${m.value}/ea`, 680, y, PAL.text3, 13, "right");
    text(ctx, `${sub} Cr`, 900, y, PAL.credits, 15, "right", true);
    y += 26;
    if (y > 470) break;
  }
  text(ctx, `TOTAL`, 340, 520, PAL.text, 20, "left", true);
  text(ctx, `${total} Cr`, 900, 520, PAL.credits, 20, "right", true);
  button(ctx, r.regions, 340, 548, 200, 44, "SELL ALL", "sell", { enabled: total > 0, color: PAL.credits });
  button(ctx, r.regions, 300 + 680 - 130, 70 + 560 - 56, 106, 36, "CLOSE", "panel:close", { color: PAL.text2 });
}

function upgradeShop(r: Renderer) {
  const ctx = r.ctx, g = r.game;
  panel(ctx, 160, 50, 960, 620, "UPGRADE SHOP");
  text(ctx, `Credits: ${g.credits}`, 1120 - 24, 50 + 40, PAL.credits, 18, "right", true);
  const info: Record<Track, (t: number) => string> = {
    fuel: (t) => `Max fuel ${FUEL_MAX[t - 1]} → ${FUEL_MAX[Math.min(4, t)]}`,
    drill: (t) => `Power ${t} → ${Math.min(5, t + 1)} (dmg ${DRILL_DMG[t - 1]} → ${DRILL_DMG[Math.min(4, t)]})`,
    cargo: (t) => `Slots ${CARGO_SLOTS[t - 1]} → ${CARGO_SLOTS[Math.min(4, t)]}`,
    hull: (t) => `Max hull ${HULL_MAX[t - 1]} → ${HULL_MAX[Math.min(4, t)]}`,
    jetpack: (t) => `Lift ${JETPACK[t - 1].lift}kg → ${JETPACK[Math.min(4, t)].lift}kg`,
    radiator: (t) => `Lava resist ${Math.round(RADIATOR_EFF[t - 1] * 100)}% → ${Math.round(RADIATOR_EFF[Math.min(4, t)] * 100)}%`,
    scanner: (t) => t >= 3 ? "Full width" : `Range ${SCANNER_RANGE[t - 1]} → ${SCANNER_RANGE[t]} tiles`,
  };
  const labels: Record<Track, string> = { fuel: "Fuel Tank", drill: "Drill", cargo: "Cargo Bay", hull: "Hull", jetpack: "Jetpack", radiator: "Radiator", scanner: "Scanner" };
  let y = 120;
  for (const track of TRACKS) {
    const cur = g.tiers[track];
    const maxT = track === "scanner" ? 3 : 5;
    const maxed = cur >= maxT;
    const price = track === "scanner" ? SCANNER_PRICE[cur] : UPGRADE_PRICES[cur];
    const afford = g.credits >= price;
    text(ctx, labels[track], 200, y + 4, PAL.text, 18, "left", true);
    text(ctx, `TIER ${cur}${maxT === 3 ? "/3" : "/5"}`, 200, y + 26, PAL.text3, 13);
    text(ctx, maxed ? "MAXED" : info[track](cur), 400, y + 16, maxed ? PAL.text3 : PAL.text2, 15);
    if (maxed) { text(ctx, "MAX", 1000, y + 16, PAL.text3, 16, "center", true); }
    else button(ctx, r.regions, 940, y - 6, 140, 40, `BUY ${price}`, `buy:${track}`, { enabled: afford, color: afford ? PAL.credits : undefined });
    y += 68;
  }
  button(ctx, r.regions, 160 + 960 - 130, 50 + 620 - 54, 106, 36, "CLOSE", "panel:close", { color: PAL.text2 });
}

function supplyDepot(r: Renderer) {
  const ctx = r.ctx, g = r.game;
  panel(ctx, 200, 60, 880, 600, "SUPPLY DEPOT");
  text(ctx, `Credits: ${g.credits}`, 1080 - 24, 60 + 40, PAL.credits, 18, "right", true);
  let y = 130;
  for (const it of ITEMS) {
    itemIcon(ctx, it.id, 236, y - 4);
    text(ctx, it.name, 270, y + 6, PAL.text, 17, "left", true);
    text(ctx, `held: ${g.items[it.id]}`, 270, y + 26, PAL.text3, 13);
    text(ctx, `${it.price} Cr`, 760, y + 12, PAL.credits, 16, "right", true);
    button(ctx, r.regions, 800, y - 4, 120, 36, "BUY", `buyitem:${it.id}`, { enabled: g.credits >= it.price, color: g.credits >= it.price ? PAL.credits : undefined });
    y += 78;
  }
  button(ctx, r.regions, 200 + 880 - 130, 60 + 600 - 54, 106, 36, "CLOSE", "panel:close", { color: PAL.text2 });
}

function launchPad(r: Renderer) {
  const ctx = r.ctx, g = r.game;
  panel(ctx, 260, 50, 760, 620, "LAUNCH PAD — ESCAPE ROCKET");
  text(ctx, `Credits: ${g.credits}`, 1020 - 24, 50 + 40, PAL.credits, 18, "right", true);
  let y = 130;
  for (let i = 0; i < ROCKET.length; i++) {
    const c = ROCKET[i];
    const installed = g.installed.includes(c.id);
    const isNext = g.nextComponent() === c.id;
    const box = installed ? "[x]" : isNext ? "[ ]" : "[ ]";
    const col = installed ? PAL.hull : isNext ? PAL.text : PAL.text3;
    text(ctx, `${box} ${i + 1}. ${c.name}`, 300, y, col, 19, "left", installed || isNext);
    let req = `${c.credits} Cr`;
    if (c.material === "resonite") req += ` + 1 Resonite (${g.satchel.resonite})`;
    if (c.material === "cryenite") req += ` + 1 Cryenite (${g.satchel.cryenite})`;
    if (c.material === "core-sample") req += ` + Core Sample (${g.satchel.coreSample ? "held" : "none"})`;
    text(ctx, installed ? "INSTALLED" : req, 300, y + 24, installed ? PAL.hull : PAL.text2, 14);
    if (isNext) {
      const matOk = !c.material || (c.material === "resonite" && g.satchel.resonite > 0) || (c.material === "cryenite" && g.satchel.cryenite > 0) || (c.material === "core-sample" && g.satchel.coreSample);
      const ok = g.credits >= c.credits && matOk;
      button(ctx, r.regions, 780, y - 18, 200, 44, "FABRICATE", "fabricate", { enabled: ok, color: ok ? PAL.credits : undefined });
    }
    y += 84;
  }
  if (g.installed.length >= 5) {
    button(ctx, r.regions, 380, 600, 500, 52, "▲  LAUNCH  ▲", "launch", { color: PAL.credits });
  } else {
    text(ctx, `Total remaining spend: some of ${ROCKET.reduce((a, c) => a + c.credits, 0)} Cr`, 300, 600, PAL.text3, 13);
  }
  button(ctx, r.regions, 260 + 760 - 130, 50 + 620 - 46, 106, 34, "CLOSE", "panel:close", { color: PAL.text2 });
}

function inventory(r: Renderer) {
  const ctx = r.ctx, g = r.game;
  panel(ctx, 220, 40, 840, 640, "CARGO HOLD");
  text(ctx, `Slots ${g.slotsUsed()}/${g.slotCap()}   Load ${Math.round(g.loadKg())}kg / lift ${g.liftLimit()}kg`, 250, 40 + 78, PAL.text2, 15);
  if (g.overloaded()) text(ctx, "OVERLOAD — drop ore to lift off", 250, 40 + 100, PAL.alert, 15, "left", true);
  let y = 180;
  const entries = [...g.cargo.entries()];
  if (entries.length === 0) text(ctx, "No ore carried.", 260, y, PAL.text3, 15);
  for (const [name, count] of entries) {
    const m = MINERALS[MINERAL_INDEX[name]];
    text(ctx, name, 260, y, m.isGem ? PAL.credits : PAL.text, 16, "left", m.isGem);
    text(ctx, `x${count}`, 470, y, PAL.text2, 15, "right");
    text(ctx, `${m.weight * count}kg`, 590, y, PAL.text3, 13, "right");
    button(ctx, r.regions, 620, y - 18, 90, 26, "DROP", `drop:${name}`, { color: PAL.alert });
    y += 32;
    if (y > 430) break;
  }
  // materials satchel
  text(ctx, "SATCHEL", 760, 180, PAL.text2, 14, "left", true);
  text(ctx, `Resonite: ${g.satchel.resonite}`, 760, 206, PAL.resonite, 14);
  text(ctx, `Cryenite: ${g.satchel.cryenite}`, 760, 228, PAL.cryenite, 14);
  if (g.satchel.coreSample) {
    text(ctx, `Core Sample: LIVE`, 760, 250, PAL.coreSample, 14, "left", true);
    button(ctx, r.regions, 760, 262, 160, 30, "JETTISON", "jettison", { color: PAL.alert });
  }
  // field supplies
  text(ctx, "FIELD SUPPLIES", 260, 470, PAL.text2, 14, "left", true);
  let fx = 260, fy = 496;
  for (const it of ITEMS) {
    const held = g.items[it.id];
    itemIcon(ctx, it.id, fx, fy);
    text(ctx, `${it.name.split(" ")[0]}`, fx + 30, fy + 8, held > 0 ? PAL.text : PAL.text3, 13);
    text(ctx, `x${held}`, fx + 30, fy + 24, PAL.text2, 12);
    button(ctx, r.regions, fx + 100, fy - 2, 60, 26, "USE", `use:${it.id}`, { enabled: held > 0 });
    fx += 268; if (fx > 260 + 268 * 2) { fx = 260; fy += 52; }
  }
  button(ctx, r.regions, 220 + 840 - 130, 40 + 640 - 50, 106, 36, "CLOSE", "panel:close", { color: PAL.text2 });
}

registerPanels((r: Renderer) => {
  switch (r.game.panel) {
    case "fuel-depot": fuelDepot(r); break;
    case "ore-market": oreMarket(r); break;
    case "upgrade-shop": upgradeShop(r); break;
    case "supply-depot": supplyDepot(r); break;
    case "launch-pad": launchPad(r); break;
    case "inventory": inventory(r); break;
  }
});
