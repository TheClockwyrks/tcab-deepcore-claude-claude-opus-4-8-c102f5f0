// constants.ts — the fixed numeric contract from the specs. Values here are pinned.

export const TILE = 80;
export const COLS = 32;
export const DT = 1 / 60;
export const STATUS_H = 56;
export const VIEW_W = 1280;
export const VIEW_H = 720 - STATUS_H; // 664

// Miner collision box (fits within one tile; tunnels are slightly narrower than a tile).
export const MINER_W = 46;
export const MINER_H = 62;

// Movement / physics
export const WALK_SPEED = 250;
export const GRAVITY = 1500;
export const EMPTY_FALL_TERMINAL = 950;
export const FULL_FALL_TERMINAL = 1600;

// Fuel
export const THRUST_BURN_FULL = 5.0;
export const THRUST_BURN_CRUISE = 2.0;
export const LATERAL_AIR_BURN = 2.0;
export const LIFE_SUPPORT_BURN = 0.4;
export const DRILL_FUEL_PER_HIT = 0.25;
export const DRILL_HIT_CADENCE = 0.125;

// Hull / hazards
export const LAVA_DRAIN_PER_S = 32;
export const LAVA_DRILL_LUMP = { deepstone: 60, coreshell: 100 } as const;
export const SAFE_FALL_SPEED = 700; // ~2 tiles of free fall; above this, impact hurts
export const IMPACT_MAX_REF = 380; // hull at empty-terminal slam on starting hull (~quarter+)
export const CORE_TIMER = 90; // seconds
export const CORE_BLAST_TILES = 3;

// Bands
export const BAND_NAMES = ["topsoil", "rockbed", "deepstone", "coreshell"] as const;
export type BandName = (typeof BAND_NAMES)[number];
export const BAND_HEALTH = [4, 8, 12, 16];

// World size
export const WORLD_SIZES = {
  quick: { scale: 0.5, coreRow: 250, thrustMul: 2.0 },
  standard: { scale: 1, coreRow: 500, thrustMul: 1.0 },
  marathon: { scale: 2, coreRow: 1000, thrustMul: 0.67 },
} as const;
export type WorldSize = keyof typeof WORLD_SIZES;

// Minerals (10 ores + 3 gems). Depth curves keyed to fraction of descent [0,1].
export interface Mineral {
  name: string;
  value: number;
  weight: number;
  isGem: boolean;
  minF: number;
  peakF: number;
  halfWidth: number;
  peak: number;
}
export const MINERALS: Mineral[] = [
  { name: "ferron", value: 28, weight: 10, isGem: false, minF: 0.0, peakF: 0.008, halfWidth: 0.26, peak: 1.0 },
  { name: "marlite", value: 46, weight: 14, isGem: false, minF: 0.0, peakF: 0.08, halfWidth: 0.3, peak: 1.0 },
  { name: "cuprite", value: 65, weight: 18, isGem: false, minF: 0.02, peakF: 0.19, halfWidth: 0.32, peak: 1.0 },
  { name: "argenite", value: 150, weight: 24, isGem: false, minF: 0.18, peakF: 0.36, halfWidth: 0.3, peak: 0.9 },
  { name: "cobaltine", value: 240, weight: 31, isGem: false, minF: 0.28, peakF: 0.49, halfWidth: 0.3, peak: 0.8 },
  { name: "voltite", value: 380, weight: 39, isGem: false, minF: 0.4, peakF: 0.61, halfWidth: 0.28, peak: 0.72 },
  { name: "halcite", value: 560, weight: 48, isGem: false, minF: 0.5, peakF: 0.72, halfWidth: 0.28, peak: 0.62 },
  { name: "pyronium", value: 820, weight: 58, isGem: false, minF: 0.66, peakF: 0.87, halfWidth: 0.28, peak: 0.56 },
  { name: "cindrite", value: 1250, weight: 70, isGem: false, minF: 0.72, peakF: 0.94, halfWidth: 0.26, peak: 0.5 },
  { name: "adamite", value: 1900, weight: 84, isGem: false, minF: 0.72, peakF: 0.98, halfWidth: 0.5, peak: 0.12 },
  { name: "verdite", value: 450, weight: 48, isGem: true, minF: 0.25, peakF: 0.37, halfWidth: 0.22, peak: 0.02 },
  { name: "roselite", value: 1140, weight: 78, isGem: true, minF: 0.5, peakF: 0.62, halfWidth: 0.22, peak: 0.02 },
  { name: "aurite", value: 2460, weight: 116, isGem: true, minF: 0.75, peakF: 0.87, halfWidth: 0.22, peak: 0.02 },
];
export const MINERAL_INDEX: Record<string, number> = Object.fromEntries(MINERALS.map((m, i) => [m.name, i]));

export function mineralWeight(f: number, m: Mineral): number {
  if (f < m.minF) return 0;
  const w = 1 - Math.abs(f - m.peakF) / m.halfWidth;
  return w > 0 ? w * m.peak : 0;
}

// Upgrade tracks
export const UPGRADE_PRICES = [0, 300, 750, 1900, 4100]; // index = tier-1 (price to reach tier idx+1)
export const FUEL_MAX = [100, 175, 275, 400, 550];
export const DRILL_DMG = [1, 1.5, 2.5, 3.5, 5];
export const CARGO_SLOTS = [15, 25, 40, 70, 120];
export const HULL_MAX = [100, 150, 220, 320, 450];
export const JETPACK = [
  { lift: 350, climb: 950, accel: 1200 },
  { lift: 1100, climb: 1010, accel: 1270 },
  { lift: 2850, climb: 1080, accel: 1350 },
  { lift: 7400, climb: 1150, accel: 1440 },
  { lift: 12700, climb: 1230, accel: 1540 },
];
export const RADIATOR_EFF = [0, 0.25, 0.45, 0.65, 0.8];
export const SCANNER_RANGE = [0, 10, 32]; // tiles; tier1(index0)=none
export const SCANNER_PRICE = [0, 300, 750];

export type Track = "fuel" | "drill" | "cargo" | "hull" | "jetpack" | "radiator" | "scanner";
export const TRACKS: Track[] = ["fuel", "drill", "cargo", "hull", "jetpack", "radiator", "scanner"];

// Field supplies
export interface ItemDef { id: string; name: string; price: number; }
export const ITEMS: ItemDef[] = [
  { id: "dynamite", name: "Dynamite", price: 300 },
  { id: "plastic-explosives", name: "Plastic Explosives", price: 1000 },
  { id: "quantum-teleporter", name: "Quantum Teleporter", price: 1500 },
  { id: "matter-transmitter", name: "Matter Transmitter", price: 8000 },
  { id: "nanobots", name: "Regenerative Nanobots", price: 4000 },
  { id: "emergency-fuel", name: "Emergency Fuel", price: 2000 },
];

// Rocket components
export interface RocketComp { id: string; name: string; credits: number; material: string | null; }
export const ROCKET: RocketComp[] = [
  { id: "hull-frame", name: "Hull Frame", credits: 4000, material: null },
  { id: "fuel-cells", name: "Fuel Cells", credits: 7500, material: null },
  { id: "guidance", name: "Guidance Unit", credits: 3000, material: "resonite" },
  { id: "thruster", name: "Thruster Assembly", credits: 6000, material: "cryenite" },
  { id: "ignition", name: "Ignition Core", credits: 5000, material: "core-sample" },
];

// Gas damage: max(60, 60 + 0.182*(depth_m - 630)), keyed to fraction of descent.
export const GAS_FIRST_F = 630 / 2500; // fraction where gas first appears (rockbed top)
export function gasDamage(depthFraction: number): number {
  // map fraction to equivalent standard depth for the envelope
  const dm = depthFraction * 2500;
  return Math.max(60, 60 + 0.182 * (dm - 630));
}

// Palette (shared with renderer)
export const PAL = {
  void: "#05070a", sky: "#1b2536", ground: "#2c2620",
  topsoil: "#3a2c1f", rockbed: "#3a3d44", deepstone: "#20242c", coreshell: "#3a1512",
  coreGlow: "#ff6a2a", bedrock: "#0c0f14", stone: "#4c5360",
  tunnel: "#0a0d12", lip: "#171b22", grid: "#ffffff14",
  fuel: "#ffcf4a", hull: "#46d6e6", cargo: "#c48a52", credits: "#ffd23a",
  suit: "#ffcf9a", flame: "#ffa63a", alert: "#ff5a52", panel: "#141a20",
  text: "#e8eef5", text2: "#93a2b2", text3: "#5d6b7a", lava: "#ff5220", gas: "#9ad24a",
  resonite: "#4ad0ff", cryenite: "#b98cff", coreSample: "#ff4a2a",
};
