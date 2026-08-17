// gen-env.mjs — environment sprites: band rock tiles, bedrock, unbreakable stone,
// tunnel fill, ore/gem overlays, material nodes, lava, crack overlay, HUD icons.
import { Painter, renderSprite, mulberry32, mix, shade, withAlpha, hex, parseHex, ASSETS } from "./artlib.mjs";
import { join } from "node:path";

const T = 80;

// ---- band rock tiles: fine, even grain across the whole tile ----
function rockTile(out, fill, opts, seed) {
  const P = new Painter();
  P.bg(fill);
  const rnd = mulberry32(seed);
  const flecks = opts.flecks ?? 340;
  for (let i = 0; i < flecks; i++) {
    const x = Math.floor(rnd() * T);
    const y = Math.floor(rnd() * T);
    const s = 1 + Math.floor(rnd() * 2);
    const t = (rnd() - 0.5) * (opts.grain ?? 0.36);
    P.rect(x, y, s, s, shade(fill, t));
  }
  // a few clumps for natural variation (kept small so grain stays even)
  const clumps = opts.clumps ?? 10;
  for (let i = 0; i < clumps; i++) {
    const x = 4 + rnd() * (T - 8);
    const y = 4 + rnd() * (T - 8);
    const r = 2 + rnd() * 3;
    P.circle(x, y, r, withAlpha(shade(fill, (rnd() - 0.5) * 0.3), 90));
  }
  // subtle cracks
  for (let i = 0; i < (opts.cracks ?? 3); i++) {
    let x = rnd() * T, y = rnd() * T;
    const dx = (rnd() - 0.5) * 24, dy = (rnd() - 0.5) * 24;
    P.line(x, y, x + dx, y + dy, withAlpha(shade(fill, -0.4), 70));
  }
  if (opts.glow) {
    for (let i = 0; i < (opts.glowSpecks ?? 22); i++) {
      const x = Math.floor(rnd() * T), y = Math.floor(rnd() * T);
      const a = 40 + Math.floor(rnd() * 90);
      P.rect(x, y, 1 + Math.floor(rnd() * 2), 1 + Math.floor(rnd() * 2), withAlpha(opts.glow, a));
    }
  }
  renderSprite(out, T, T, P, "transparent");
}

// ---- unbreakable stone: cold steely boulder, distinct silhouette ----
function stoneTile(out, seed) {
  const P = new Painter();
  const base = "#4c5360";
  const rnd = mulberry32(seed);
  // rounded boulder body filling most of the tile
  P.circle(40, 42, 36, shade(base, -0.15));
  P.circle(40, 40, 33, base);
  // top-left light, bottom-right shadow
  P.circle(30, 30, 20, shade(base, 0.18));
  P.circle(52, 54, 20, withAlpha(shade(base, -0.35), 150));
  // smooth cold flecks (sparse, not grainy dirt)
  for (let i = 0; i < 60; i++) {
    const x = 8 + rnd() * 64, y = 8 + rnd() * 64;
    if ((x - 40) ** 2 + (y - 42) ** 2 > 33 * 33) continue;
    P.rect(x, y, 1, 1, withAlpha(shade(base, (rnd() - 0.5) * 0.4), 120));
  }
  // rivets
  for (const [rx, ry] of [[24, 24], [56, 26], [22, 54], [58, 56], [40, 20], [40, 62]]) {
    P.circle(rx, ry, 2.4, shade(base, -0.4));
    P.circle(rx - 0.5, ry - 0.5, 1.1, shade(base, 0.35));
  }
  P.strokeCircle(40, 40, 33, shade(base, -0.45));
  renderSprite(out, T, T, P, "transparent");
}

function bedrockTile(out, seed) {
  const P = new Painter();
  const base = "#0c0f14";
  P.bg(base);
  const rnd = mulberry32(seed);
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(rnd() * T), y = Math.floor(rnd() * T);
    P.rect(x, y, 1, 1, withAlpha(shade(base, rnd() * 0.5), 120));
  }
  P.strokeRect(0, 0, T, T, "#05070a");
  renderSprite(out, T, T, P, "transparent");
}

function tunnelFill(out, seed) {
  const P = new Painter();
  const base = "#0a0d12";
  P.bg(base);
  const rnd = mulberry32(seed);
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rnd() * T), y = Math.floor(rnd() * T);
    const c = rnd() < 0.5 ? shade(base, 0.25) : shade(base, -0.4);
    P.rect(x, y, 1 + Math.floor(rnd() * 2), 1, withAlpha(c, 90));
  }
  renderSprite(out, T, T, P, "transparent");
}

// ---- ore smear overlay: mineral run through the dirt, reaching edges ----
function oreOverlay(out, spec, seed) {
  const P = new Painter();
  const rnd = mulberry32(seed);
  const col = spec.color;
  // main smear: a broad diagonal band of feathered flecks reaching the edges
  const flecks = spec.dense ?? 240;
  for (let i = 0; i < flecks; i++) {
    // bias toward a diagonal vein but spread wide and reach edges
    const u = rnd();
    const along = u * 96 - 8;
    const across = (rnd() - 0.5) * 70;
    let x = along + across * 0.5;
    let y = along - across * 0.5;
    x = Math.max(0, Math.min(79, x));
    y = Math.max(0, Math.min(79, y));
    const edgeFade = 1; // reach edges; alpha varies for feathering
    const a = (40 + rnd() * 150) * edgeFade;
    const s = 1 + Math.floor(rnd() * (spec.chunk ?? 2));
    const c = rnd() < 0.35 ? shade(col, 0.25) : rnd() < 0.5 ? shade(col, -0.25) : col;
    P.rect(x, y, s, s, withAlpha(c, Math.min(230, a)));
  }
  // glints — bright specks of the ore's character
  for (let i = 0; i < (spec.glints ?? 10); i++) {
    const x = 8 + rnd() * 64, y = 8 + rnd() * 64;
    P.rect(x, y, 1, 1, withAlpha(shade(col, 0.55), 230));
    if (spec.glow) P.circle(x, y, 2, withAlpha(col, 60));
  }
  renderSprite(out, T, T, P, "transparent");
}

// ---- gemstone: cut faceted jewel ----
function gemOverlay(out, color, seed) {
  const P = new Painter();
  const cx = 40, cy = 42, w = 20, h = 24;
  // pavilion (lower) darker, crown (upper) lighter
  const dark = shade(color, -0.4), lite = shade(color, 0.35), mid = color;
  // outline diamond
  const top = cy - h / 2, bot = cy + h / 2;
  // fill body as stacked horizontal spans approximating a brilliant cut
  for (let y = top; y <= bot; y++) {
    const ty = (y - top) / h;
    let halfW;
    if (ty < 0.28) halfW = (ty / 0.28) * w; // crown widening to girdle
    else halfW = (1 - (ty - 0.28) / 0.72) * w; // pavilion narrowing to point
    if (halfW < 1) halfW = 1;
    const base = ty < 0.28 ? mix(lite, mid, ty / 0.28) : mix(mid, dark, (ty - 0.28) / 0.72);
    P.rect(cx - halfW, y, halfW * 2, 1, base);
  }
  // table facet
  P.rect(cx - 8, top + 1, 16, 4, shade(color, 0.5));
  // facet lines
  P.line(cx - w, cy - 3, cx, top + 5, withAlpha("#ffffff", 120));
  P.line(cx + w, cy - 3, cx, top + 5, withAlpha("#ffffff", 120));
  P.line(cx - w, cy - 3, cx, bot, withAlpha(dark, 200));
  P.line(cx + w, cy - 3, cx, bot, withAlpha(dark, 200));
  P.line(cx - 8, top + 5, cx - w + 1, cy - 3, withAlpha("#ffffff", 90));
  P.line(cx + 8, top + 5, cx + w - 1, cy - 3, withAlpha("#ffffff", 90));
  // bright glint
  P.rect(cx - 5, top + 2, 3, 2, "#ffffff");
  P.circle(cx - 4, top + 3, 2, withAlpha("#ffffff", 150));
  renderSprite(out, T, T, P, "transparent");
}

// ---- material node: raw crystal cluster embedded in rock ----
function materialNode(out, color, seed) {
  const P = new Painter();
  const rnd = mulberry32(seed);
  // glow halo
  P.circle(40, 42, 30, withAlpha(color, 40));
  P.circle(40, 42, 22, withAlpha(color, 55));
  // cluster of angular crystals
  const shards = [
    [40, 20, 40, 52, 10],
    [28, 30, 34, 56, 8],
    [52, 30, 46, 56, 8],
    [34, 26, 38, 50, 6],
    [48, 26, 44, 50, 6],
  ];
  for (const [tx, ty, bx, by, w] of shards) {
    // shard as tapered column
    const len = Math.hypot(bx - tx, by - ty);
    const steps = Math.ceil(len);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = tx + (bx - tx) * t, y = ty + (by - ty) * t;
      const hw = (w / 2) * t;
      const c = mix(shade(color, 0.45), shade(color, -0.35), t);
      P.rect(x - hw, y - 0.5, hw * 2, 1.5, c);
    }
    // bright edge
    P.line(tx, ty, bx - w / 3, by, withAlpha("#ffffff", 150));
  }
  // sparkle glints
  for (let i = 0; i < 6; i++) {
    const x = 26 + rnd() * 28, y = 22 + rnd() * 24;
    P.rect(x, y, 1, 1, "#ffffff");
  }
  renderSprite(out, T, T, P, "transparent");
}

function coreTile(out) {
  const P = new Painter();
  // glowing molten pit
  P.bg("#1a0805");
  P.circle(40, 40, 38, "#3a1512");
  P.circle(40, 42, 30, "#7a1e0c");
  P.circle(40, 44, 22, "#ff5220");
  P.circle(40, 46, 14, "#ff8a3a");
  P.circle(40, 47, 8, "#ffd23a");
  P.circle(40, 48, 4, "#ffffff");
  const rnd = mulberry32(99);
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 34;
    P.rect(40 + Math.cos(a) * r, 42 + Math.sin(a) * r, 1, 1, withAlpha("#ffcf4a", 120));
  }
  renderSprite(out, T, T, P, "transparent");
}

function coreSampleIcon(out) {
  const P = new Painter();
  // small unstable shard, 40x40 canvas
  P.circle(20, 20, 16, withAlpha("#ff4a2a", 60));
  const shards = [[20, 6, 20, 32, 9], [12, 12, 16, 30, 6], [28, 12, 24, 30, 6]];
  for (const [tx, ty, bx, by, w] of shards) {
    const steps = Math.ceil(Math.hypot(bx - tx, by - ty));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = tx + (bx - tx) * t, y = ty + (by - ty) * t, hw = (w / 2) * (0.4 + t * 0.6);
      P.rect(x - hw, y, hw * 2, 1.5, mix("#ffd23a", "#ff4a2a", t));
    }
  }
  P.rect(19, 8, 2, 2, "#ffffff");
  renderSprite(out, 40, 40, P, "transparent");
}

// ---- lava shimmer frames (molten interior) ----
function lavaFrames(dir, frames) {
  for (let f = 0; f < frames; f++) {
    const P = new Painter();
    const rnd = mulberry32(1000 + f);
    P.bg("#7a1e0c");
    // molten cells that churn between frames
    for (let i = 0; i < 60; i++) {
      const x = rnd() * T, y = rnd() * T, r = 3 + rnd() * 7;
      const phase = Math.sin((f / frames) * Math.PI * 2 + i);
      const c = phase > 0 ? mix("#ff5220", "#ff8a3a", phase) : "#c23410";
      P.circle(x, y, r, withAlpha(c, 200));
    }
    // bright hot veins
    for (let i = 0; i < 8; i++) {
      const x = rnd() * T, y = rnd() * T;
      P.circle(x, y, 2 + rnd() * 2, withAlpha("#ffd23a", 200));
    }
    // crust flecks
    for (let i = 0; i < 20; i++) {
      P.rect(rnd() * T, rnd() * T, 2, 2, withAlpha("#3a1512", 160));
    }
    renderSprite(join(dir, `f${f}.png`), T, T, P, "transparent");
  }
}

// ---- crack overlay frames (hairline -> shattered) ----
function crackFrames(dir, frames) {
  const rnd = mulberry32(42);
  // build a fixed crack tree, reveal more branches per frame
  const branches = [];
  for (let i = 0; i < 14; i++) {
    const x0 = 10 + rnd() * 60, y0 = 10 + rnd() * 60;
    const ang = rnd() * Math.PI * 2, len = 8 + rnd() * 20;
    branches.push([x0, y0, x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len, i]);
  }
  for (let f = 0; f < frames; f++) {
    const P = new Painter();
    const reveal = Math.ceil(((f + 1) / frames) * branches.length);
    const darkA = 90 + f * 45;
    for (let i = 0; i < reveal; i++) {
      const [x0, y0, x1, y1] = branches[i];
      P.line(x0, y0, x1, y1, withAlpha("#05070a", Math.min(230, darkA)));
      P.line(x0 + 1, y0, x1 + 1, y1, withAlpha("#ffffff", 30));
    }
    if (f >= frames - 1) {
      // shattered face: chunks
      for (let i = 0; i < 10; i++) {
        const x = 8 + rnd() * 64, y = 8 + rnd() * 64;
        P.strokeRect(x, y, 4 + rnd() * 8, 4 + rnd() * 8, withAlpha("#05070a", 180));
      }
    }
    renderSprite(join(dir, `f${f}.png`), T, T, P, "transparent");
  }
}

export function genEnv() {
  const bands = [
    { key: "topsoil", fill: "#3a2c1f", opts: { grain: 0.34, clumps: 12 } },
    { key: "rockbed", fill: "#3a3d44", opts: { grain: 0.32, clumps: 10 } },
    { key: "deepstone", fill: "#20242c", opts: { grain: 0.4, clumps: 9 } },
    { key: "coreshell", fill: "#3a1512", opts: { grain: 0.34, clumps: 9, glow: "#ff6a2a", glowSpecks: 26 } },
  ];
  for (const b of bands) {
    for (let v = 0; v < 3; v++) rockTile(join(ASSETS, `tiles/${b.key}_${v}.png`), b.fill, b.opts, 100 + v * 7 + b.key.length * 13);
  }
  bedrockTile(join(ASSETS, "tiles/bedrock.png"), 3);
  stoneTile(join(ASSETS, "tiles/stone_0.png"), 11);
  stoneTile(join(ASSETS, "tiles/stone_1.png"), 29);
  tunnelFill(join(ASSETS, "tiles/tunnel.png"), 5);

  const ores = {
    ferron: { color: "#b8794a", chunk: 2, glints: 8 },
    marlite: { color: "#c9a24a", chunk: 2, glints: 9 },
    cuprite: { color: "#4fb0a0", chunk: 3, glints: 10 },
    argenite: { color: "#cdd6e0", chunk: 2, glints: 14, dense: 200 },
    cobaltine: { color: "#5566b8", chunk: 2, glints: 12 },
    voltite: { color: "#5a8cff", chunk: 2, glints: 14, glow: true },
    halcite: { color: "#b6e04a", chunk: 3, glints: 11 },
    pyronium: { color: "#ff8a3a", chunk: 2, glints: 14, glow: true },
    cindrite: { color: "#ff5236", chunk: 2, glints: 14, glow: true },
    adamite: { color: "#8affda", chunk: 2, glints: 18, glow: true, dense: 150 },
  };
  let s = 200;
  for (const [k, v] of Object.entries(ores)) oreOverlay(join(ASSETS, `ore/${k}.png`), v, s++);

  gemOverlay(join(ASSETS, "gems/verdite.png"), "#3ad07a", 1);
  gemOverlay(join(ASSETS, "gems/roselite.png"), "#ff4a6a", 2);
  gemOverlay(join(ASSETS, "gems/aurite.png"), "#ffd23a", 3);

  materialNode(join(ASSETS, "materials/resonite.png"), "#4ad0ff", 7);
  materialNode(join(ASSETS, "materials/cryenite.png"), "#b98cff", 8);
  coreTile(join(ASSETS, "materials/core.png"));
  coreSampleIcon(join(ASSETS, "materials/core_sample.png"));

  lavaFrames(join(ASSETS, "hazards/lava"), 6);
  crackFrames(join(ASSETS, "hazards/crack"), 4);

  console.log("env sprites done");
}
