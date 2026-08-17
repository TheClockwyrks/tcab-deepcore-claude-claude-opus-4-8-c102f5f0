import { Kind, World, Building } from "./types";
import { Rng } from "./rng";
import {
  COLS, TILE, WORLD_SIZES, WorldSize, BAND_HEALTH, MINERALS, MINERAL_INDEX,
  mineralWeight,
} from "./constants";

export function bandForRow(row: number, coreRow: number): number {
  if (row < 1) return 0;
  const t = (row - 1) / (coreRow - 1);
  return Math.max(0, Math.min(3, Math.floor(t * 4)));
}
export function fracForRow(row: number, coreRow: number): number {
  return Math.max(0, Math.min(1, row / coreRow));
}

export const CAVE_COL = 18;

export function buildingLayout(): Building[] {
  const surface = TILE; // ground line = top of row 1
  const mk = (id: string, cx: number, w: number, h: number): Building => ({ id, x: cx - w / 2, y: surface - h, w, h });
  return [
    mk("fuel-depot", 260, 118, 138),
    mk("ore-market", 520, 118, 138),
    mk("save-pad", 780, 116, 138),
    mk("upgrade-shop", 1040, 118, 138),
    mk("supply-depot", 1300, 118, 138),
    mk("launch-pad", 1640, 150, 176),
  ];
}

export function genWorld(seed: number, size: WorldSize): World {
  const cfg = WORLD_SIZES[size];
  const coreRow = cfg.coreRow;
  const rows = coreRow + 1;
  const n = COLS * rows;
  const kind = new Uint8Array(n);
  const ore = new Int8Array(n).fill(-1);
  const matType = new Int8Array(n).fill(-1);
  const health = new Float32Array(n);
  const rng = new Rng(seed ^ 0x9e3779b9);
  const idx = (c: number, r: number) => r * COLS + c;

  // base fill
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = idx(c, r);
      if (c === 0 || c === COLS - 1) { kind[i] = Kind.Bedrock; continue; }
      if (r === 0) { kind[i] = Kind.Tunnel; continue; }
      if (r === coreRow) { kind[i] = Kind.Bedrock; continue; }
      kind[i] = Kind.Rock;
    }
  }

  const bandHealth = (r: number) => BAND_HEALTH[bandForRow(r, coreRow)];

  // stone (rockbed down), grows with depth
  for (let r = 1; r < coreRow; r++) {
    const band = bandForRow(r, coreRow);
    if (band < 1) continue;
    const t = (r - 1) / (coreRow - 1);
    const p = Math.min(0.13, 0.03 + 0.1 * t);
    for (let c = 1; c < COLS - 1; c++) {
      if (rng.next() < p) kind[idx(c, r)] = Kind.Stone;
    }
  }

  // lava pools (deepstone down): grow small blobs
  const lavaStart = Math.floor(coreRow * 0.5) + 1;
  const lavaSeeds = Math.floor((coreRow - lavaStart) * 0.09);
  for (let s = 0; s < lavaSeeds; s++) {
    let c = 1 + rng.int(COLS - 2);
    let r = lavaStart + rng.int(coreRow - lavaStart - 1);
    const blob = 2 + rng.int(5);
    for (let b = 0; b < blob; b++) {
      if (r > 0 && r < coreRow && c > 0 && c < COLS - 1) kind[idx(c, r)] = Kind.Lava;
      c += rng.int(3) - 1;
      r += rng.int(3) - 1;
      c = Math.max(1, Math.min(COLS - 2, c));
      r = Math.max(lavaStart, Math.min(coreRow - 1, r));
    }
  }

  // gas pockets (rockbed down): rare, a little denser deep
  for (let r = 1; r < coreRow; r++) {
    const band = bandForRow(r, coreRow);
    if (band < 1) continue;
    const t = (r - 1) / (coreRow - 1);
    const p = 0.006 + 0.02 * t;
    for (let c = 1; c < COLS - 1; c++) {
      const i = idx(c, r);
      if (kind[i] === Kind.Rock && rng.next() < p) kind[i] = Kind.Gas;
    }
  }

  // ore/gem scatter: constant density roll, then weighted depth curve
  const DENSITY = 0.12;
  for (let r = 4; r < coreRow; r++) {
    const f = fracForRow(r, coreRow);
    // precompute weights at this row
    const weights = MINERALS.map((m) => mineralWeight(f, m));
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) continue;
    for (let c = 1; c < COLS - 1; c++) {
      const i = idx(c, r);
      if (kind[i] !== Kind.Rock) continue;
      if (rng.next() >= DENSITY) continue;
      let roll = rng.next() * total;
      let mi = 0;
      for (let k = 0; k < weights.length; k++) { roll -= weights[k]; if (roll <= 0) { mi = k; break; } }
      kind[i] = Kind.Ore;
      ore[i] = mi;
    }
  }

  // material nodes: one per band, random reachable-ish rock cell
  const placeMaterial = (bandIndex: number, mt: number) => {
    for (let tries = 0; tries < 4000; tries++) {
      const r = bandRowStart(bandIndex, coreRow) + rng.int(bandRowCount(bandIndex, coreRow));
      const c = 1 + rng.int(COLS - 2);
      const i = idx(c, r);
      if (kind[i] === Kind.Rock || kind[i] === Kind.Ore) {
        kind[i] = Kind.Material; matType[i] = mt; ore[i] = -1; return { c, r };
      }
    }
    return null;
  };
  const resPos = placeMaterial(1, 0);
  const cryPos = placeMaterial(2, 1);

  // core chamber
  const coreCol = 6 + rng.int(COLS - 12);
  kind[idx(coreCol, coreRow)] = Kind.Core;
  // open a small pocket just above the core so it reads as a chamber
  for (let c = coreCol - 1; c <= coreCol + 1; c++) {
    if (c > 0 && c < COLS - 1) kind[idx(c, coreRow - 1)] = Kind.Rock;
  }

  // health for minable cells
  for (let r = 1; r < rows; r++) {
    for (let c = 1; c < COLS - 1; c++) {
      const i = idx(c, r);
      const k = kind[i];
      if (k === Kind.Rock || k === Kind.Ore || k === Kind.Material || k === Kind.Gas || k === Kind.Lava || k === Kind.Core) {
        health[i] = bandHealth(r);
      }
    }
  }

  // The spawn column stays solid rock so the miner stands on the surface; the cave
  // mouth is decorative and the player drills their own shaft down through it.

  const w: World = { size, cols: COLS, rows, coreRow, kind, ore, matType, health, seepWisped: new Set() };

  // connectivity repair: ensure spawn can dig to each material and the core
  const targets: Array<{ c: number; r: number } | null> = [resPos, cryPos, { c: coreCol, r: coreRow }];
  for (const t of targets) if (t) ensureReachable(w, CAVE_COL, 1, t.c, t.r);

  return w;
}

function bandRowStart(band: number, coreRow: number): number {
  return Math.max(1, Math.round((band / 4) * (coreRow - 1)) + 1);
}
function bandRowCount(band: number, coreRow: number): number {
  const start = bandRowStart(band, coreRow);
  const end = Math.round(((band + 1) / 4) * (coreRow - 1)) + 1;
  return Math.max(1, end - start);
}

// Passable-for-digging: rock/ore/material/gas/core and tunnel. Stone/bedrock/lava are walls.
function diggable(w: World, c: number, r: number): boolean {
  if (c < 1 || c >= COLS - 1 || r < 0 || r >= w.rows) return false;
  const k = w.kind[r * COLS + c];
  return k === Kind.Rock || k === Kind.Ore || k === Kind.Material || k === Kind.Gas || k === Kind.Core || k === Kind.Tunnel;
}

// BFS reachability; if target not reachable via diggable cells, carve a corridor of rock.
function ensureReachable(w: World, sc: number, sr: number, tc: number, tr: number) {
  if (bfsReach(w, sc, sr, tc, tr)) return;
  // carve an L-shaped corridor from a reachable point toward the target, converting walls to rock
  // Simple: walk from target up to surface, and horizontally to a known-open column, converting Stone/Lava to Rock.
  let c = tc, r = tr;
  // vertical up to row 1
  while (r > 1) {
    const i = r * COLS + c;
    if (w.kind[i] === Kind.Stone || w.kind[i] === Kind.Lava || w.kind[i] === Kind.Bedrock) {
      if (r !== w.coreRow) { w.kind[i] = Kind.Rock; w.health[i] = BAND_HEALTH[bandForRow(r, w.coreRow)]; }
    }
    r--;
  }
  // horizontal toward cave col at row 1
  const dir = tc < CAVE_COL ? 1 : -1;
  c = tc;
  while (c !== CAVE_COL) {
    const i = 1 * COLS + c;
    if (w.kind[i] === Kind.Stone || w.kind[i] === Kind.Lava) { w.kind[i] = Kind.Rock; w.health[i] = BAND_HEALTH[0]; }
    c += dir;
  }
}

function bfsReach(w: World, sc: number, sr: number, tc: number, tr: number): boolean {
  const seen = new Uint8Array(w.cols * w.rows);
  const stack = [sr * COLS + sc];
  seen[sr * COLS + sc] = 1;
  const target = tr * COLS + tc;
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === target) return true;
    const c = cur % COLS, r = (cur / COLS) | 0;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = c + dc, nr = r + dr;
      const ni = nr * COLS + nc;
      if (nc < 1 || nc >= COLS - 1 || nr < 0 || nr >= w.rows) continue;
      if (seen[ni]) continue;
      if (!diggable(w, nc, nr)) continue;
      seen[ni] = 1;
      stack.push(ni);
    }
  }
  return false;
}
