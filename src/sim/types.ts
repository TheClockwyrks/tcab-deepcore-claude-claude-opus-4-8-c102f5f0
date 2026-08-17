import type { WorldSize, Track } from "./constants";

export enum Kind {
  Tunnel = 0,
  Rock = 1,
  Ore = 2, // covers gems too (distinguished by ore index)
  Material = 3,
  Gas = 4,
  Lava = 5,
  Stone = 6,
  Bedrock = 7,
  Core = 8,
}

export type Screen =
  | "title" | "mode-select" | "size-select" | "how-to-play"
  | "in-mine" | "paused" | "victory" | "game-over";
export type Panel =
  | null | "fuel-depot" | "ore-market" | "upgrade-shop"
  | "supply-depot" | "launch-pad" | "inventory";
export type Mode = "standard" | "hardcore";
export type MinerState =
  | "idle" | "walk" | "drill-down" | "drill-side"
  | "jetpack" | "fall" | "hurt" | "fuel-out";
export type DeathCause = "fuel-out" | "hull-destroyed" | "core-detonation" | null;

export interface World {
  size: WorldSize;
  cols: number;
  rows: number; // total rows incl core row (0..coreRow)
  coreRow: number;
  kind: Uint8Array;
  ore: Int8Array; // mineral index for Ore tiles, material index (0/1) uses matType
  matType: Int8Array; // 0 resonite, 1 cryenite for Material tiles; else -1
  health: Float32Array; // remaining health for minable tiles
  seepWisped: Set<number>;
}

export interface Building {
  id: string;
  x: number; y: number; w: number; h: number;
}

export interface SaveData {
  version: number;
  mode: Mode;
  size: WorldSize;
  seed: number;
  credits: number;
  creditsEarned: number;
  tiers: Record<Track, number>;
  installed: string[];
  items: Record<string, number>;
  cargo: Record<string, number>;
  satchel: { resonite: number; cryenite: number };
  fuel: number;
  hull: number;
  minerCol: number;
  minerRow: number;
  deepestDepthMeters: number;
  elapsed: number;
  dug: number[]; // list of cell indices dug out (to rebuild the mine at its size+seed)
}
