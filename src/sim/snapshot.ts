import { Game } from "./game";
import { Kind } from "./types";
import { COLS, TILE, MINERALS, BAND_HEALTH, ROCKET } from "./constants";
import { bandForRow } from "./world";

export function snapshot(g: Game) {
  const cargoObj: Record<string, number> = {};
  for (const [k, v] of g.cargo) cargoObj[k] = v;
  const s = g.scanner();
  const inMine = g.screen === "in-mine" || g.screen === "paused";
  const summary = (g.screen === "victory" || g.screen === "game-over") ? {
    deepestDepthMeters: g.deepestDepthMeters, creditsEarned: g.creditsEarned,
    elapsedSeconds: g.elapsed, mode: g.mode, componentsInstalled: g.installed.length,
    deathCause: g.deathCause,
  } : null;
  return {
    version: 1,
    screen: g.screen,
    panel: g.panel,
    mode: g.mode,
    worldSize: g.size,
    autoStep: g.autoStep,
    muted: g.muted,
    simTime: g.simTime,
    hasSave: g.hasSave,
    credits: g.credits,
    creditsEarned: g.creditsEarned,
    depthMeters: inMine ? g.depthMeters : 0,
    deepestDepthMeters: g.deepestDepthMeters,
    coreTimer: g.coreTimer,
    coreGround: g.coreGround ? { col: g.coreGround.col, row: g.coreGround.row } : null,
    camera: { x: g.camX, y: g.camY },
    miner: {
      x: g.mx, y: g.my, vx: g.mvx, vy: g.mvy,
      col: g.minerCol, row: g.minerRow,
      facing: g.facing, state: g.mstate, grounded: g.grounded,
      fuel: g.fuel, maxFuel: g.maxFuel(),
      hull: g.hull, maxHull: g.maxHull(),
      overloaded: g.overloaded(),
      drilling: g.drilling ? { col: g.drilling.col, row: g.drilling.row, dir: g.drilling.dir, progress: g.drillProgress } : null,
    },
    cargo: {
      slotsUsed: g.slotsUsed(), slotCap: g.slotCap(),
      loadKg: g.loadKg(), liftLimitKg: g.liftLimit(),
      ore: cargoObj,
    },
    satchel: { resonite: g.satchel.resonite, cryenite: g.satchel.cryenite, coreSample: g.satchel.coreSample },
    tiers: { ...g.tiers },
    items: { ...g.items },
    rocket: { installed: [...g.installed], nextComponent: g.nextComponent() },
    scanner: { locked: s.locked, target: s.target, dirX: s.dirX, dirY: s.dirY, distanceTiles: s.distanceTiles },
    summary,
  };
}

const kindStr: Record<number, string> = {
  [Kind.Tunnel]: "tunnel", [Kind.Rock]: "rock", [Kind.Ore]: "ore", [Kind.Material]: "material",
  [Kind.Gas]: "gas", [Kind.Lava]: "lava", [Kind.Stone]: "stone", [Kind.Bedrock]: "bedrock", [Kind.Core]: "core",
};

export function tileAt(g: Game, col: number, row: number) {
  if (!g.world || col < 0 || col >= COLS || row < 0 || row >= g.world.rows) {
    return { kind: "bedrock", band: "topsoil", ore: null, material: null, health: null, maxHealth: null };
  }
  const i = row * COLS + col;
  const k = g.world.kind[i] as Kind;
  const band = (["topsoil", "rockbed", "deepstone", "coreshell"] as const)[bandForRow(row, g.world.coreRow)];
  const oreIdx = g.world.ore[i];
  const minable = k === Kind.Rock || k === Kind.Ore || k === Kind.Material || k === Kind.Gas || k === Kind.Lava || k === Kind.Core;
  return {
    kind: kindStr[k],
    band,
    ore: k === Kind.Ore && oreIdx >= 0 ? MINERALS[oreIdx].name : null,
    material: k === Kind.Material ? (g.world.matType[i] === 1 ? "cryenite" : "resonite") : null,
    health: minable ? g.world.health[i] : null,
    maxHealth: minable ? (k === Kind.Core ? BAND_HEALTH[3] : BAND_HEALTH[bandForRow(row, g.world.coreRow)]) : null,
  };
}

export function findTile(g: Game, kind: string): { col: number; row: number } | null {
  if (!g.world) return null;
  const target: Record<string, Kind> = { rock: Kind.Rock, ore: Kind.Ore, material: Kind.Material, gas: Kind.Gas, lava: Kind.Lava, stone: Kind.Stone, bedrock: Kind.Bedrock, tunnel: Kind.Tunnel, core: Kind.Core };
  const tk = target[kind]; if (tk == null) return null;
  let best: { col: number; row: number; d: number } | null = null;
  const mc = g.minerCol, mr = g.minerRow;
  for (let r = 0; r < g.world.rows; r++) for (let c = 0; c < COLS; c++) {
    if (g.world.kind[r * COLS + c] === tk) {
      const d = Math.abs(c - mc) + Math.abs(r - mr);
      if (!best || d < best.d) best = { col: c, row: r, d };
    }
  }
  return best ? { col: best.col, row: best.row } : null;
}
