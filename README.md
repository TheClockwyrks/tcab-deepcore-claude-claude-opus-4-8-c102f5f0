# Deepcore

A subterranean dig-and-build game that runs entirely in the browser. You are a lone
prospector stranded on Vhera Deep, a dead mining world. Your dropship is wrecked on the
surface and the only way off the rock is to build an escape rocket at the derelict launch
pad. Dig ore out of the ground, sell it for Credits, gear up, delve deeper for the buried
exotic materials, cut the unstable Core Sample from the planet's molten heart, fabricate
the rocket's five components, and fly home.

The loop that drives the whole game is a fuel-budgeted descent: **dig down, fill your
cargo with ore, jetpack back to the surface, sell, upgrade, and dig deeper.** Digging
down is cheap — you drill through a tile and fall through the tunnel you carve. Climbing
back up burns jetpack fuel, and a heavy haul climbs slowly and burns far more, so every
trip is a gamble on depth.

Everything the game draws and plays — the animated miner, the band tiles, ore and
materials, the buildings and the assembling rocket, the particle VFX, and all the sound
and music — was produced during the build with the on-`PATH` asset tools and committed
to `assets/`. See **Producing the assets** below.

## Controls

| Action | Keys |
| --- | --- |
| Move / drill left · right | `A` `D` or `←` `→` |
| Drill down | `S` or `↓` |
| Jetpack thrust (up) | `W`, `↑`, or `Space` |
| Activate a surface building | `E` / `Enter` (or click the building) |
| Inventory (cargo hold) | `I` (or the **BAG** button) |
| Field supplies 1–6 | `1` … `6` |
| Jettison the Core Sample | `J` |
| Pause | `Esc` |
| Mute | `M` (or the ♪ button) |
| Debug overlay | `` ` `` (backtick) |

You drill **down, left and right — never up**. The only way to gain height is the
jetpack, through tunnels you already carved. Menus are navigable by mouse (click) and
keyboard (`↑`/`↓`, `Enter`, `Esc`).

## Goal

Fabricate and install the five components of the escape rocket at the Launch Pad, then
**LAUNCH**. Two components are bought with Credits alone; two need an exotic material
mined from a specific depth band (Resonite in the rockbed, Cryenite in the deepstone);
the last needs the Core Sample from the very bottom — extracted with a live 90-second
destabilization timer that you must beat back to the surface. There is no combat and no
enemies: the mine itself is the adversary (gas pockets, lava, long falls, the unstable
core).

Choose **Standard** (a death restores your last save) or **Hardcore** (a death ends the
run) and a **world size** (Quick / Standard / Marathon — this only scales how deep the
mine goes).

## Running it

Requirements: Node.js and npm. No backend, accounts, database, network calls, or API
keys of any kind are needed to build, run, or play — the game is fully self-contained.

```sh
npm ci          # install pinned dependencies
npm run dev     # start the Vite dev server, then open the printed URL
```

### Production build

```sh
npm ci
npm run build   # type-checks, then bundles the static site into dist/
npm run preview # optionally serve the built dist/ locally
```

`npm run build` produces a complete static site in `dist/` with `index.html` at its
root. It bundles the already-committed assets and **does not** invoke the asset-generation
tools. The output is built with a relative base (`base: './'`), so it runs correctly when
served from any sub-path, not just the origin root.

## Producing the assets (one-time step, already committed)

There is no pre-made art in this repository; every asset was produced with the six
on-`PATH` asset tools (`draw`, `draw-sheet`, `particle-2d`, `sfx-synth`, `sfx-sample`,
`music`) and committed under `assets/`. The generators live in `tools/`:

```sh
npm run gen-assets        # regenerate everything under assets/ (requires the tools on PATH)
node tools/gen-assets.mjs miner   # regenerate just one category
```

`tools/artlib.mjs` assembles each tool's documented operation vocabulary and invokes the
real binary to rasterize/emit the finished file — so every pixel and sample traces back
to one of the tools. This is a one-time authoring step: the tools are **not** needed to
build or run the game.

- `assets/tiles/`, `assets/ore/`, `assets/gems/`, `assets/materials/`, `assets/hazards/`,
  `assets/surface/`, `assets/rocket/`, `assets/icons/` — `draw` / `draw-sheet` sprites.
- `assets/miner/<state>/` — the animated prospector's cycles (idle, walk, drill-down,
  drill-side, jetpack, fall, hurt, fuel-out), one PNG per frame.
- `assets/fx/*.json` — `particle-2d` systems, played live via
  `@test-cabinet/particle-runtime`'s canvas binding.
- `assets/audio/*.wav` — `sfx-synth` sound effects and the `music` descent bed, played
  through the Web Audio API.

## Debug & automation

The build exposes `window.__deepcore` (a deterministic, fixed-timestep, steppable core)
and a read-only debug overlay (toggle with `` ` ``), as specified in
`specs/instrumentation.md`. The API can reset with a seed, step the simulation in whole
ticks, read a JSON snapshot, place the miner and terrain, drive input, and reach every
shop/rocket action — used both to iterate on the game and to capture the proof artifacts
in `proof/`.

## Project layout

```
src/sim/      deterministic simulation core (world gen, physics, drilling, economy, save)
src/render/   Canvas 2D renderer, HUD, menus, and building panels
src/          audio, particles, input, asset manifest, debug API, bootstrap
assets/       produced sprites, animation frames, particle systems, audio (committed)
tools/        one-time asset generators and Playwright validation/proof scripts
specs/        the authoritative specification this build implements
proof/        proof-of-implementation screenshots and clips
```

## Tech

Plain TypeScript + Canvas 2D, bundled with Vite. Monospace system fonts only (no web-font
download), so the game renders identically offline. The simulation runs at a fixed 60 Hz
logic tick decoupled from rendering.
