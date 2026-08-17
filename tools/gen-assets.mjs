// gen-assets.mjs — one-time asset production. Runs the on-PATH tools to produce every
// sprite, animation frame, particle system, sound, and music track the game plays,
// writing committed files under assets/. The build (`npm run build`) bundles these
// committed files and never invokes the tools.
import { ensureDir, ASSETS, cleanup } from "./artlib.mjs";
import { genEnv } from "./gen-env.mjs";
import { genMiner } from "./gen-miner.mjs";
import { genBuildings } from "./gen-buildings.mjs";
import { genFx } from "./gen-fx.mjs";
import { genAudio } from "./gen-audio.mjs";
import { join } from "node:path";

for (const d of ["tiles", "ore", "gems", "materials", "hazards/lava", "hazards/crack", "surface", "rocket", "icons", "fx", "audio",
  "miner/idle", "miner/walk", "miner/drill-down", "miner/drill-side", "miner/jetpack", "miner/fall", "miner/hurt", "miner/fuel-out"]) {
  ensureDir(join(ASSETS, d));
}

const only = process.argv[2];
const t0 = Date.now();
if (!only || only === "env") genEnv();
if (!only || only === "miner") genMiner();
if (!only || only === "buildings") genBuildings();
if (!only || only === "fx") genFx();
if (!only || only === "audio") genAudio();
cleanup();
console.log(`assets produced in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
