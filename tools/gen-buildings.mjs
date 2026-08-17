// gen-buildings.mjs — the six surface structures, the assembling rocket, HUD icons.
import { Painter, renderSprite, withAlpha, mix, shade, ASSETS } from "./artlib.mjs";
import { join } from "node:path";

const GROUND = "#2c2620", GROUND_D = "#1c1712";
const METAL = "#4c5360", METAL_D = "#31363d", METAL_L = "#69707c";
const RUST = "#7a4a2a";

// buildings drawn on a 140x160 canvas, base resting at y=158
function panelBase(P, w, h) {
  // small ground shadow strip
  P.rect(6, h - 4, w - 12, 4, withAlpha("#05070a", 120));
}

function fuelDepot(out) {
  const w = 140, h = 160, P = new Painter();
  panelBase(P, w, h);
  // platform
  P.rect(14, 132, 112, 24, GROUND_D);
  P.rect(14, 130, 112, 4, GROUND);
  // big tank
  P.rect(30, 40, 60, 92, METAL_D);
  P.rect(33, 42, 54, 88, METAL);
  P.rect(36, 44, 12, 84, METAL_L);
  P.strokeRect(30, 40, 60, 92, shade(METAL_D, -0.3));
  // amber band + label
  P.rect(33, 74, 54, 20, "#a8791f");
  P.rect(33, 78, 54, 12, "#ffcf4a");
  P.rect(40, 80, 8, 8, GROUND_D); P.rect(52, 80, 8, 8, GROUND_D); P.rect(64, 80, 8, 8, GROUND_D);
  // pump head + hose
  P.rect(92, 60, 26, 40, METAL_D);
  P.rect(95, 63, 20, 22, "#141a20");
  P.rect(97, 65, 16, 8, "#ffcf4a");
  // hose
  P.line(104, 100, 110, 120, "#1c1712");
  P.line(105, 100, 111, 120, "#1c1712");
  P.rect(108, 118, 6, 10, METAL_L);
  // rivets
  for (let y = 48; y < 128; y += 16) { P.circle(35, y, 1.5, METAL_D); P.circle(85, y, 1.5, METAL_D); }
  // warm glow
  P.circle(60, 84, 30, withAlpha("#ffcf4a", 18));
  renderSprite(out, w, h, P, "transparent");
}

function oreMarket(out) {
  const w = 140, h = 160, P = new Painter();
  panelBase(P, w, h);
  P.rect(14, 132, 112, 24, GROUND_D);
  P.rect(14, 130, 112, 4, GROUND);
  // stall posts + awning
  P.rect(20, 60, 6, 72, RUST);
  P.rect(114, 60, 6, 72, RUST);
  P.rect(14, 48, 112, 16, "#3a1512");
  for (let x = 16; x < 126; x += 16) P.rect(x, 48, 8, 16, "#7a1e0c"); // striped awning
  P.rect(14, 46, 112, 4, METAL_D);
  // counter
  P.rect(24, 108, 92, 24, "#3c2814");
  P.rect(24, 106, 92, 4, GROUND);
  // ore piles / scale
  P.circle(44, 104, 8, "#b8794a"); P.circle(40, 106, 5, "#c9a24a");
  P.circle(96, 104, 8, "#4fb0a0"); P.circle(100, 105, 5, "#5a8cff");
  // balance scale
  P.rect(68, 78, 4, 30, METAL_L);
  P.line(56, 82, 84, 82, METAL_D);
  P.rect(52, 82, 10, 4, METAL); P.rect(78, 82, 10, 4, METAL);
  P.circle(70, 78, 3, "#ffd23a");
  renderSprite(out, w, h, P, "transparent");
}

function savePad(out) {
  const w = 140, h = 160, P = new Painter();
  panelBase(P, w, h);
  // low dais
  P.rect(30, 128, 80, 20, METAL_D);
  P.rect(34, 124, 72, 8, METAL);
  P.rect(38, 122, 64, 4, METAL_L);
  // glowing ring
  P.strokeCircle(70, 126, 30, withAlpha("#46d6e6", 120));
  P.strokeCircle(70, 126, 24, withAlpha("#46d6e6", 90));
  // beacon pillar of light
  for (let i = 0; i < 6; i++) {
    P.rect(64, 40 + i * 14, 12, 12, withAlpha("#46d6e6", 120 - i * 14));
  }
  P.rect(66, 30, 8, 100, withAlpha("#8affda", 90));
  P.rect(68, 24, 4, 106, withAlpha("#e8eef5", 120));
  // beacon top
  P.circle(70, 26, 5, "#8affda");
  P.circle(70, 26, 3, "#ffffff");
  // floppy-disk save glyph on the dais face
  P.rect(60, 108, 20, 16, "#141a20");
  P.rect(63, 108, 14, 6, "#46d6e6");
  P.rect(65, 116, 10, 6, shade("#46d6e6", -0.3));
  renderSprite(out, w, h, P, "transparent");
}

function upgradeShop(out) {
  const w = 140, h = 160, P = new Painter();
  panelBase(P, w, h);
  P.rect(14, 128, 112, 28, GROUND_D);
  P.rect(14, 126, 112, 4, GROUND);
  // workshop hut
  P.rect(24, 60, 92, 66, METAL_D);
  P.rect(27, 62, 86, 62, "#20242c");
  // corrugated roof
  P.rect(18, 50, 104, 14, METAL);
  for (let x = 20; x < 120; x += 8) P.rect(x, 50, 4, 14, shade(METAL, -0.2));
  P.rect(18, 48, 104, 4, METAL_L);
  // door
  P.rect(58, 88, 24, 38, "#141a20");
  P.rect(60, 90, 20, 34, shade("#141a20", 0.2));
  // gear sign (upgrade)
  P.circle(46, 78, 12, "#ffd23a");
  P.circle(46, 78, 7, "#20242c");
  for (let a = 0; a < 8; a++) { const an = a / 8 * Math.PI * 2; P.rect(46 + Math.cos(an) * 12 - 2, 78 + Math.sin(an) * 12 - 2, 4, 4, "#ffd23a"); }
  // anvil hint
  P.rect(90, 100, 20, 6, METAL_L); P.rect(96, 106, 8, 10, METAL_D);
  // upward arrows
  P.line(96, 74, 100, 68, "#8affda"); P.line(100, 68, 104, 74, "#8affda");
  renderSprite(out, w, h, P, "transparent");
}

function supplyDepot(out) {
  const w = 140, h = 160, P = new Painter();
  panelBase(P, w, h);
  P.rect(14, 130, 112, 26, GROUND_D);
  P.rect(14, 128, 112, 4, GROUND);
  // reinforced container
  P.rect(24, 66, 92, 62, "#33383f");
  P.rect(27, 69, 86, 56, "#454b54");
  // ribs
  for (let x = 30; x < 116; x += 14) P.rect(x, 69, 5, 56, shade("#454b54", -0.22));
  // hazard stripes top
  P.rect(24, 58, 92, 10, "#141a20");
  for (let x = 26; x < 116; x += 16) P.rect(x, 58, 8, 10, "#ffcf4a");
  // door + lock
  P.rect(64, 78, 12, 44, "#20242c");
  P.circle(70, 100, 3, "#ff5a52");
  // corner bolts
  for (const [bx, by] of [[28, 70], [110, 70], [28, 120], [110, 120]]) { P.circle(bx, by, 2, "#20242c"); P.circle(bx, by, 1, METAL_L); }
  // crate icon
  P.rect(90, 88, 16, 16, "#7a4a2a"); P.line(90, 96, 106, 96, "#3c2814"); P.line(98, 88, 98, 104, "#3c2814");
  renderSprite(out, w, h, P, "transparent");
}

function launchPad(out) {
  // The pad + gantry tower; the rocket is layered separately.
  const w = 160, h = 200, P = new Painter();
  panelBase(P, w, h);
  // concrete pad
  P.rect(20, 176, 120, 20, "#20242c");
  P.rect(20, 174, 120, 4, "#2c343e");
  P.rect(46, 168, 68, 8, METAL_D); // launch ring base
  // flame trench
  P.rect(64, 176, 32, 12, "#05070a");
  // gantry tower (east side)
  P.rect(118, 70, 10, 108, METAL_D);
  P.rect(120, 72, 6, 104, METAL);
  for (let y = 78; y < 176; y += 14) P.line(118, y, 128, y + 10, shade(METAL, -0.2));
  for (let y = 78; y < 176; y += 14) P.line(128, y, 118, y + 10, shade(METAL, -0.2));
  // gantry arms
  P.rect(104, 96, 16, 4, METAL_L);
  P.rect(104, 130, 16, 4, METAL_L);
  // top light
  P.circle(123, 68, 3, "#ff5a52");
  renderSprite(out, w, h, P, "transparent");
}

// ---- assembling rocket: stage frames, transparent, growing ----
function rocketStage(out, stage) {
  const w = 120, h = 240, P = new Painter();
  const cx = 60;
  // stage 0: bare scaffold only
  if (stage >= 1) {
    // Hull Frame — skeletal body
    P.rect(cx - 20, 70, 40, 130, shade(METAL, -0.35));
    P.rect(cx - 17, 72, 34, 126, stage >= 2 ? "#5a626e" : "#3a3f47");
    // ribs
    for (let y = 80; y < 196; y += 16) P.line(cx - 17, y, cx + 17, y, shade(METAL, -0.25));
    // nose
    P.line(cx - 20, 70, cx, 30, shade(METAL, -0.3));
    P.line(cx + 20, 70, cx, 30, shade(METAL, -0.3));
    P.rect(cx - 2, 30, 4, 40, "#e8eef5");
  } else {
    // scaffolding hint
    P.rect(cx - 22, 150, 4, 50, METAL_D);
    P.rect(cx + 18, 150, 4, 50, METAL_D);
  }
  if (stage >= 2) {
    // Fuel Cells — side tanks
    P.rect(cx - 30, 110, 12, 74, METAL);
    P.rect(cx + 18, 110, 12, 74, METAL);
    P.rect(cx - 28, 112, 4, 70, METAL_L);
    P.rect(cx + 20, 112, 4, 70, METAL_L);
    P.circle(cx - 24, 110, 6, shade(METAL, -0.2));
    P.circle(cx + 24, 110, 6, shade(METAL, -0.2));
  }
  if (stage >= 3) {
    // Guidance Unit — nose cone + fins detail + window
    P.line(cx - 20, 70, cx, 26, "#93a2b2");
    P.line(cx + 20, 70, cx, 26, "#93a2b2");
    P.rect(cx - 3, 26, 6, 20, "#cdd6e0");
    P.circle(cx, 96, 6, "#46d6e6");
    P.circle(cx, 96, 4, "#8affda");
    // antenna
    P.line(cx, 26, cx, 14, "#93a2b2"); P.circle(cx, 13, 2, "#ff5a52");
  }
  if (stage >= 4) {
    // Thruster Assembly — engine bell
    P.rect(cx - 16, 196, 32, 8, METAL_D);
    P.line(cx - 16, 204, cx - 22, 224, METAL);
    P.line(cx + 16, 204, cx + 22, 224, METAL);
    P.rect(cx - 22, 222, 44, 6, METAL_D);
    P.rect(cx - 10, 200, 20, 20, "#20242c");
    // fins
    P.line(cx - 20, 184, cx - 34, 208, shade(METAL, -0.2));
    P.line(cx - 20, 200, cx - 34, 208, shade(METAL, -0.2));
    P.rect(cx - 34, 206, 6, 6, METAL_D);
    P.line(cx + 20, 184, cx + 34, 208, shade(METAL, -0.2));
    P.line(cx + 20, 200, cx + 34, 208, shade(METAL, -0.2));
    P.rect(cx + 28, 206, 6, 6, METAL_D);
  }
  if (stage >= 5) {
    // Ignition Core — lit, launch-ready
    P.circle(cx, 210, 7, withAlpha("#ff8a3a", 200));
    P.circle(cx, 212, 4, "#ffd23a");
    P.rect(cx - 16, 66, 32, 6, "#ffcf4a");
    // body sheen
    P.rect(cx - 15, 74, 5, 120, withAlpha("#ffffff", 40));
    // running lights
    for (let y = 96; y < 190; y += 22) P.circle(cx - 12, y, 1.6, "#8affda");
    P.circle(cx, 96, 4, "#ffffff");
  }
  renderSprite(out, w, h, P, "transparent");
}

function icon(out, size, draw) {
  const P = new Painter();
  draw(P);
  renderSprite(out, size, size, P, "transparent");
}

export function genBuildings() {
  fuelDepot(join(ASSETS, "surface/fuel-depot.png"));
  oreMarket(join(ASSETS, "surface/ore-market.png"));
  savePad(join(ASSETS, "surface/save-pad.png"));
  upgradeShop(join(ASSETS, "surface/upgrade-shop.png"));
  supplyDepot(join(ASSETS, "surface/supply-depot.png"));
  launchPad(join(ASSETS, "surface/launch-pad.png"));
  // cave mouth
  {
    const P = new Painter();
    P.circle(60, 30, 40, "#0a0d12");
    P.circle(60, 26, 34, "#05070a");
    for (let i = 0; i < 10; i++) { const a = Math.PI + i / 10 * Math.PI; P.rect(60 + Math.cos(a) * 38, 30 + Math.sin(a) * 30, 4, 6, "#171b22"); }
    renderSprite(join(ASSETS, "surface/cave-mouth.png"), 120, 60, P, "transparent");
  }
  for (let s = 0; s <= 5; s++) rocketStage(join(ASSETS, `rocket/stage${s}.png`), s);

  const IC = 24;
  icon(join(ASSETS, "icons/fuel.png"), IC, (P) => { P.circle(12, 14, 8, "#a8791f"); P.circle(12, 13, 6, "#ffcf4a"); P.line(12, 4, 12, 8, "#ffcf4a"); P.rect(11, 3, 2, 4, "#ffcf4a"); P.circle(10, 11, 2, "#fff2d6"); });
  icon(join(ASSETS, "icons/hull.png"), IC, (P) => { P.rect(5, 4, 14, 10, "#2a6d76"); P.rect(6, 5, 12, 8, "#46d6e6"); P.line(12, 4, 12, 20, "#2a6d76"); P.line(5, 14, 12, 20, "#46d6e6"); P.line(19, 14, 12, 20, "#46d6e6"); P.rect(10, 7, 4, 4, "#e8eef5"); });
  icon(join(ASSETS, "icons/cargo.png"), IC, (P) => { P.rect(4, 8, 16, 12, "#7a4a2a"); P.rect(4, 8, 16, 3, "#c48a52"); P.line(4, 14, 20, 14, "#3c2814"); P.line(12, 8, 12, 20, "#3c2814"); });
  icon(join(ASSETS, "icons/credits.png"), IC, (P) => { P.circle(12, 12, 9, "#a8791f"); P.circle(12, 12, 7, "#ffd23a"); P.circle(12, 12, 4, "#ffcf4a"); P.rect(11, 7, 2, 10, "#a8791f"); });
  icon(join(ASSETS, "icons/depth.png"), IC, (P) => { P.line(12, 3, 12, 18, "#93a2b2"); P.line(12, 18, 7, 13, "#93a2b2"); P.line(12, 18, 17, 13, "#93a2b2"); P.rect(6, 20, 12, 2, "#5d6b7a"); });
  icon(join(ASSETS, "icons/resonite.png"), IC, (P) => { P.circle(12, 12, 8, withAlpha("#4ad0ff", 60)); P.line(12, 4, 12, 20, "#4ad0ff"); P.line(6, 8, 18, 16, "#8affda"); P.line(18, 8, 6, 16, "#8affda"); P.rect(11, 10, 2, 2, "#ffffff"); });
  icon(join(ASSETS, "icons/cryenite.png"), IC, (P) => { P.circle(12, 12, 8, withAlpha("#b98cff", 60)); P.line(12, 4, 12, 20, "#b98cff"); P.line(6, 8, 18, 16, "#d0b8ff"); P.line(18, 8, 6, 16, "#d0b8ff"); P.rect(11, 10, 2, 2, "#ffffff"); });
  console.log("buildings/rocket/icons done");
}
