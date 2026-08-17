import {
  TILE, COLS, DT, MINER_W, MINER_H, WALK_SPEED, GRAVITY, EMPTY_FALL_TERMINAL,
  FULL_FALL_TERMINAL, THRUST_BURN_FULL, THRUST_BURN_CRUISE, LATERAL_AIR_BURN,
  LIFE_SUPPORT_BURN, DRILL_FUEL_PER_HIT, DRILL_HIT_CADENCE, LAVA_DRAIN_PER_S,
  LAVA_DRILL_LUMP, SAFE_FALL_SPEED, CORE_TIMER, CORE_BLAST_TILES, FUEL_MAX, DRILL_DMG,
  CARGO_SLOTS, HULL_MAX, JETPACK, RADIATOR_EFF, SCANNER_RANGE, SCANNER_PRICE,
  UPGRADE_PRICES, MINERALS, MINERAL_INDEX, ITEMS, ROCKET, gasDamage, BAND_HEALTH,
  WORLD_SIZES, TRACKS, VIEW_W, VIEW_H, Track, WorldSize,
} from "./constants";
import { Kind, World, Building, Screen, Panel, Mode, MinerState, DeathCause, SaveData } from "./types";
import { Rng } from "./rng";
import { genWorld, buildingLayout, bandForRow, fracForRow, CAVE_COL } from "./world";

const SAVE_KEY = "deepcore.save.v1";
const WORLD_W = COLS * TILE;

interface FxReq { name: string; x: number; y: number; }

export class Game {
  version = 1;
  screen: Screen = "title";
  panel: Panel = null;
  mode: Mode = "standard";
  size: WorldSize = "standard";
  seed = 1;
  autoStep = true;
  muted = false;
  simTime = 0;
  elapsed = 0;

  world!: World;
  buildings: Building[] = buildingLayout();

  // miner
  mx = 0; my = 0; mvx = 0; mvy = 0;
  facing: "east" | "west" = "east";
  mstate: MinerState = "idle";
  grounded = false;
  fuel = 100; hull = 100;
  animTime = 0;
  hurtTimer = 0;
  drilling: { col: number; row: number; dir: "down" | "left" | "right"; anchorY: number } | null = null;
  drillTimer = 0;
  drillProgress = 0;

  // economy
  credits = 0; creditsEarned = 0;
  tiers: Record<Track, number> = { fuel: 1, drill: 1, cargo: 1, hull: 1, jetpack: 1, radiator: 1, scanner: 1 };
  cargo = new Map<string, number>();
  satchel = { resonite: 0, cryenite: 0, coreSample: false };
  items: Record<string, number> = Object.fromEntries(ITEMS.map((i) => [i.id, 0]));
  installed: string[] = [];

  // core sample
  coreTimer: number | null = null;
  coreGround: { col: number; row: number; timer: number } | null = null;

  // run
  deepestDepthMeters = 0;
  deathCause: DeathCause = null;
  hasSave = false;

  // ui bits
  menuIndex = 0;
  cargoFullTimer = 0;
  note = "";
  noteTimer = 0;
  tip: { kind: "gas" | "lava"; t: number; delay: number } | null = null;
  gasTipShown = false;
  lavaTipShown = false;

  // camera
  camX = 0; camY = 0; leadY = 0;
  shakeMag = 0;

  // input
  held = new Set<string>();

  // outputs consumed by host each frame
  pendingFx: FxReq[] = [];
  pendingSfx: string[] = [];

  // hover for buildings (mouse)
  hoverBuilding = -1;

  constructor() {
    this.hasSave = this.loadHasSave();
  }

  // ---------------- helpers ----------------
  idx(c: number, r: number) { return r * COLS + c; }
  kindAt(c: number, r: number): Kind {
    if (c < 0 || c >= COLS) return Kind.Bedrock;
    if (r < 0) return Kind.Tunnel;
    if (!this.world || r >= this.world.rows) return Kind.Bedrock;
    return this.world.kind[this.idx(c, r)] as Kind;
  }
  isSolid(c: number, r: number): boolean {
    const k = this.kindAt(c, r);
    return k !== Kind.Tunnel;
  }
  minable(k: Kind): boolean {
    return k === Kind.Rock || k === Kind.Ore || k === Kind.Material || k === Kind.Gas || k === Kind.Lava || k === Kind.Core;
  }
  get minerCenterX() { return this.mx + MINER_W / 2; }
  get minerCenterY() { return this.my + MINER_H / 2; }
  get minerRow() { return Math.floor((this.my + MINER_H / 2) / TILE); }
  get minerCol() { return Math.floor(this.minerCenterX / TILE); }
  get feetRow() { return Math.floor((this.my + MINER_H + 0.5) / TILE); }
  get depthMeters() { return Math.max(0, 5 * this.minerRow); }
  get underground() { return this.minerRow >= 1; }
  bandName(r: number): "topsoil" | "rockbed" | "deepstone" | "coreshell" {
    return (["topsoil", "rockbed", "deepstone", "coreshell"] as const)[bandForRow(r, this.world.coreRow)];
  }

  slotsUsed(): number { let s = 0; for (const v of this.cargo.values()) s += v; return s; }
  slotCap(): number { return CARGO_SLOTS[this.tiers.cargo - 1]; }
  loadKg(): number { let s = 0; for (const [k, v] of this.cargo) s += MINERALS[MINERAL_INDEX[k]].weight * v; return s; }
  liftLimit(): number { return JETPACK[this.tiers.jetpack - 1].lift; }
  overloaded(): boolean { return this.loadKg() > this.liftLimit(); }
  maxFuel(): number { return FUEL_MAX[this.tiers.fuel - 1]; }
  maxHull(): number { return HULL_MAX[this.tiers.hull - 1]; }
  radiatorEff(): number { return RADIATOR_EFF[this.tiers.radiator - 1]; }
  scannerRange(): number { return SCANNER_RANGE[this.tiers.scanner - 1]; }
  drillDmg(): number { return DRILL_DMG[this.tiers.drill - 1]; }

  fx(name: string, x: number, y: number) { this.pendingFx.push({ name, x, y }); }
  sfx(name: string) { this.pendingSfx.push(name); }
  shake(m: number) { this.shakeMag = Math.min(40, this.shakeMag + m); }
  setNote(s: string, t = 2.5) { this.note = s; this.noteTimer = t; }

  // ---------------- lifecycle ----------------
  reset(options?: { seed?: number }) {
    if (options && typeof options.seed === "number") this.seed = options.seed >>> 0;
    this.screen = "title";
    this.panel = null;
    this.autoStep = false;
    this.menuIndex = 0;
    this.simTime = 0;
    this.hasSave = this.loadHasSave();
  }

  startExpedition(mode: Mode, size: WorldSize) {
    this.mode = mode;
    this.size = size;
    this.world = genWorld(this.seed, size);
    this.buildings = buildingLayout();
    this.credits = 0; this.creditsEarned = 0;
    this.tiers = { fuel: 1, drill: 1, cargo: 1, hull: 1, jetpack: 1, radiator: 1, scanner: 1 };
    this.cargo.clear();
    this.satchel = { resonite: 0, cryenite: 0, coreSample: false };
    this.items = Object.fromEntries(ITEMS.map((i) => [i.id, 0]));
    this.installed = [];
    this.coreTimer = null; this.coreGround = null;
    this.fuel = this.maxFuel(); this.hull = this.maxHull();
    this.deepestDepthMeters = 0; this.deathCause = null;
    this.elapsed = 0;
    this.gasTipShown = false; this.lavaTipShown = false; this.tip = null;
    this.note = ""; this.noteTimer = 0; this.cargoFullTimer = 0; this.hurtTimer = 0; this.shakeMag = 0;
    this.spawnAtSurface();
    this.screen = "in-mine";
    this.panel = null;
    this.drilling = null;
    this.camSnap();
  }

  spawnAtSurface() {
    this.mx = CAVE_COL * TILE + (TILE - MINER_W) / 2;
    this.my = TILE - MINER_H; // feet at ground line (top of row 1)
    this.mvx = 0; this.mvy = 0;
    this.grounded = true;
    this.facing = "east";
    this.mstate = "idle";
  }

  camSnap() {
    this.camX = this.clampCamX(this.minerCenterX - VIEW_W / 2);
    this.camY = this.clampCamY(this.minerCenterY - VIEW_H / 2);
    this.leadY = 0;
  }
  clampCamX(x: number) { return Math.max(0, Math.min(WORLD_W - VIEW_W, x)); }
  clampCamY(y: number) {
    const worldH = this.world.rows * TILE;
    return Math.max(-1600, Math.min(worldH - VIEW_H, y));
  }

  // ---------------- main step ----------------
  step(ticks: number) {
    if (!Number.isInteger(ticks) || ticks < 0) throw new Error("step(ticks): ticks must be a non-negative integer");
    this.autoStep = false;
    for (let i = 0; i < ticks; i++) this.tick();
  }
  setAutoStep(enabled: boolean) { this.autoStep = !!enabled; }

  tick() {
    if (this.screen !== "in-mine") return;
    this.simTime += DT;
    this.elapsed += DT;
    // notes / tip timers advance with time
    if (this.noteTimer > 0) this.noteTimer -= DT;
    if (this.cargoFullTimer > 0) this.cargoFullTimer -= DT;
    if (this.tip) { if (this.tip.delay > 0) this.tip.delay -= DT; else this.tip.t -= DT; if (this.tip.t <= 0) this.tip = null; }
    if (this.hurtTimer > 0) this.hurtTimer -= DT;
    this.shakeMag *= 0.86;

    const frozen = this.panel !== null;
    // core timer runs even with a panel open (but not while paused — paused screen won't tick)
    this.updateCoreTimer();

    if (!frozen) {
      this.physics();
    }
    this.updateCamera();
    this.animTime += DT;
  }

  // ---------------- physics ----------------
  physics() {
    const left = this.held.has("left");
    const right = this.held.has("right");
    const thrust = this.held.has("thrust");
    const down = this.held.has("down");
    if (left && !right) this.facing = "west";
    else if (right && !left) this.facing = "east";
    const dir = right && !left ? 1 : left && !right ? -1 : 0;

    // ---- try drilling first (only while grounded) ----
    this.grounded = this.checkGrounded();
    let didDrill = false;

    if (this.grounded) {
      // down drill has priority
      if (down) {
        const sc = this.minerCol, sr = this.feetRow;
        if (this.minable(this.kindAt(sc, sr))) {
          didDrill = this.drillDown(sc, sr);
        }
      }
      if (!didDrill && dir !== 0) {
        // side drill: front cell at the miner's body row
        const midRow = this.minerRow;
        const frontCol = dir > 0 ? Math.floor((this.mx + MINER_W + 1) / TILE) : Math.floor((this.mx - 1) / TILE);
        if (this.minable(this.kindAt(frontCol, midRow)) && this.flushToSide(dir)) {
          didDrill = this.drillSide(frontCol, midRow, dir > 0 ? "right" : "left");
        }
      }
    }

    if (!didDrill) {
      this.drilling = null;
      this.drillProgress = 0;
      this.moveAndCollide(dir, thrust, left, right);
    }

    // ---- hazards ----
    this.lavaContact();
    this.updateGroundItems();

    // ---- state ----
    this.computeState(dir, thrust);

    // ---- death checks ----
    if (this.hull <= 0) this.die("hull-destroyed");
    else if (this.fuel <= 0 && this.underground && !this.grounded) {
      // stranded in the air with no fuel
      this.die("fuel-out");
    } else if (this.fuel <= 0 && this.underground && this.grounded && this.mstate !== "drill-down") {
      // grounded but no fuel and no way up — stranded
      this.die("fuel-out");
    }

    if (this.depthMeters > this.deepestDepthMeters) this.deepestDepthMeters = this.depthMeters;
  }

  flushToSide(dir: number): boolean {
    // leading edge within a few px of the front tile boundary
    if (dir > 0) {
      const boundary = Math.floor((this.mx + MINER_W) / TILE + 0.0001) * TILE;
      return this.mx + MINER_W - boundary >= -3 && this.mx + MINER_W - boundary <= 6;
    } else {
      const col = Math.floor((this.mx - 0.0001) / TILE);
      const boundary = (col + 1) * TILE;
      return this.mx - boundary >= -6 && this.mx - boundary <= 3;
    }
  }

  drillDown(col: number, row: number): boolean {
    if (!this.drilling || this.drilling.dir !== "down" || this.drilling.col !== col || this.drilling.row !== row) {
      this.drilling = { col, row, dir: "down", anchorY: this.my };
      this.drillTimer = 0;
      // lock x to column center for a clean shaft
      this.mx = col * TILE + (TILE - MINER_W) / 2;
    }
    this.mvx = 0; this.mvy = 0;
    return this.doDrill(col, row);
  }
  drillSide(col: number, row: number, dir: "left" | "right"): boolean {
    if (!this.drilling || this.drilling.dir !== dir || this.drilling.col !== col || this.drilling.row !== row) {
      this.drilling = { col, row, dir, anchorY: this.my };
      this.drillTimer = 0;
    }
    this.mvx = 0;
    // gravity still keeps it grounded; keep y stable
    return this.doDrill(col, row);
  }

  doDrill(col: number, row: number): boolean {
    const i = this.idx(col, row);
    const k = this.world.kind[i] as Kind;
    const band = this.bandName(row);
    const maxH = k === Kind.Core ? BAND_HEALTH[3] : BAND_HEALTH[bandForRow(row, this.world.coreRow)];
    this.drillTimer += DT;
    // drilling burns fuel per hit; if empty, cannot drill
    while (this.drillTimer >= DRILL_HIT_CADENCE) {
      this.drillTimer -= DRILL_HIT_CADENCE;
      if (this.fuel <= 0) { this.drilling = null; return false; }
      this.fuel = Math.max(0, this.fuel - DRILL_FUEL_PER_HIT);
      this.world.health[i] -= this.drillDmg();
    }
    this.drillProgress = Math.max(0, Math.min(1, 1 - this.world.health[i] / maxH));

    // sink for down drilling
    if (this.drilling && this.drilling.dir === "down") {
      this.my = this.drilling.anchorY + this.drillProgress * TILE;
    }

    // debris fx at bit + drill loop keyed by state
    const bx = this.drilling!.dir === "down" ? this.minerCenterX : this.minerCenterX + (this.drilling!.dir === "right" ? MINER_W / 2 : -MINER_W / 2);
    const by = this.drilling!.dir === "down" ? this.my + MINER_H : this.minerCenterY;
    if (Math.random() < 0.5) this.fx("drill-debris", bx, by);

    if (this.world.health[i] <= 0) {
      this.breakTile(col, row, k, band);
      this.drilling = null;
      this.drillProgress = 0;
    }
    return true;
  }

  breakTile(col: number, row: number, k: Kind, band: string) {
    const i = this.idx(col, row);
    const cx = col * TILE + TILE / 2, cy = row * TILE + TILE / 2;
    if (k === Kind.Core) {
      // inexhaustible: reset health, extract a sample if none live
      this.world.health[i] = BAND_HEALTH[3];
      if (!this.satchel.coreSample && !this.coreGround) {
        this.satchel.coreSample = true;
        this.coreTimer = CORE_TIMER;
        this.fx("core-extract", cx, cy);
        this.sfx("material");
        this.setNote("CORE SAMPLE EXTRACTED — get to the launch pad!", 4);
      }
      return;
    }
    // clear to tunnel
    this.world.kind[i] = Kind.Tunnel;
    this.world.health[i] = 0;
    if (k === Kind.Ore) {
      const mi = this.world.ore[i];
      this.world.ore[i] = -1;
      this.collectOre(mi, cx, cy);
    } else if (k === Kind.Material) {
      const mt = this.world.matType[i];
      this.world.matType[i] = -1;
      const name = mt === 0 ? "resonite" : "cryenite";
      (this.satchel as any)[name] += 1;
      this.fx("material-shimmer", cx, cy);
      this.sfx("material");
      this.setNote(`${name.toUpperCase()} collected`, 3);
    } else if (k === Kind.Gas) {
      this.detonateGas(col, row);
    } else if (k === Kind.Lava) {
      const lump = band === "coreshell" ? LAVA_DRILL_LUMP.coreshell : LAVA_DRILL_LUMP.deepstone;
      this.damage(lump * (1 - this.radiatorEff()), "lava");
      this.fx("lava-embers", cx, cy);
      this.sfx("sizzle");
      this.maybeLavaTip();
    }
  }

  collectOre(mi: number, cx: number, cy: number) {
    if (mi < 0) return;
    const name = MINERALS[mi].name;
    if (this.slotsUsed() < this.slotCap()) {
      this.cargo.set(name, (this.cargo.get(name) || 0) + 1);
      this.fx("ore-sparkle", cx, cy);
      this.sfx("pickup");
    } else {
      this.cargoFullTimer = 2;
      this.setNote("CARGO FULL", 1.5);
    }
  }

  detonateGas(col: number, row: number) {
    const i = this.idx(col, row);
    this.world.kind[i] = Kind.Tunnel;
    this.world.health[i] = 0;
    const cx = col * TILE + TILE / 2, cy = row * TILE + TILE / 2;
    this.fx("gas-explosion", cx, cy);
    this.sfx("explosion");
    this.shake(24);
    // damage scales with depth fraction
    const f = fracForRow(row, this.world.coreRow);
    const dmg = gasDamage(f);
    // adjacent to miner? drilling it means adjacent
    const dist = Math.hypot(this.minerCenterX - cx, this.minerCenterY - cy);
    if (dist < TILE * 1.8) {
      this.damage(dmg, "gas");
      // knockback
      const ux = (this.minerCenterX - cx) || 1, uy = (this.minerCenterY - cy) || -1;
      const ul = Math.hypot(ux, uy) || 1;
      this.mvx += (ux / ul) * 420;
      this.mvy += (uy / ul) * 420 - 200;
      this.grounded = false;
      this.maybeGasTip();
    }
    // chain neighbouring gas pockets
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (this.kindAt(col + dc, row + dr) === Kind.Gas) this.detonateGas(col + dc, row + dr);
    }
  }

  damage(amount: number, cause: "gas" | "lava" | "impact" | "core") {
    if (amount <= 0) return;
    this.hull = Math.max(0, this.hull - amount);
    this.hurtTimer = 0.35;
  }

  maybeGasTip() {
    if (!this.gasTipShown) { this.gasTipShown = true; this.tip = { kind: "gas", t: 9, delay: 0.8 }; }
  }
  maybeLavaTip() {
    if (!this.lavaTipShown) { this.lavaTipShown = true; this.tip = { kind: "lava", t: 9, delay: 0.8 }; }
  }

  checkGrounded(): boolean {
    // solid tile directly below feet, and not moving up
    if (this.mvy < -1) return false;
    const y = this.my + MINER_H + 1;
    const r = Math.floor(y / TILE);
    const c1 = Math.floor((this.mx + 2) / TILE);
    const c2 = Math.floor((this.mx + MINER_W - 2) / TILE);
    for (let c = c1; c <= c2; c++) if (this.isSolid(c, r)) return true;
    return false;
  }

  moveAndCollide(dir: number, thrust: boolean, left: boolean, right: boolean) {
    const loadFrac = Math.max(0, this.loadKg() / this.liftLimit());
    const jet = JETPACK[this.tiers.jetpack - 1];
    const empties = jet.climb, emptyAccel = jet.accel;

    // horizontal
    this.mvx = dir * WALK_SPEED;
    // vertical
    let thrusting = false;
    if (thrust && this.fuel > 0) {
      thrusting = true;
      const thrustForce = GRAVITY + emptyAccel * (1 - loadFrac);
      this.mvy += (GRAVITY - thrustForce) * DT;
      const climbCap = empties * (1 - 0.42 * Math.min(1, loadFrac));
      if (this.mvy < -climbCap) this.mvy = -climbCap;
    } else {
      this.mvy += GRAVITY * DT;
    }
    // fall terminal (weight scaled)
    const term = EMPTY_FALL_TERMINAL + (FULL_FALL_TERMINAL - EMPTY_FALL_TERMINAL) * Math.min(1, loadFrac);
    if (this.mvy > term) this.mvy = term;

    // fuel burn
    if (thrusting) {
      const up = Math.max(0, -this.mvy);
      const cruiseThreshold = empties * 0.9;
      const rate = THRUST_BURN_FULL + (THRUST_BURN_CRUISE - THRUST_BURN_FULL) * Math.min(1, up / cruiseThreshold);
      this.fuel = Math.max(0, this.fuel - rate * WORLD_SIZES[this.size].thrustMul * DT);
      this.fx("jet-exhaust", this.minerCenterX, this.my + MINER_H);
    }
    if ((left || right) && !this.grounded) {
      this.fuel = Math.max(0, this.fuel - LATERAL_AIR_BURN * DT);
    }
    if (this.underground) this.fuel = Math.max(0, this.fuel - LIFE_SUPPORT_BURN * DT);

    // integrate + collide, axis by axis
    const wasGrounded = this.grounded;
    this.moveX(this.mvx * DT);
    const landed = this.moveY(this.mvy * DT);
    // fall impact
    if (!wasGrounded && this.grounded && landed > SAFE_FALL_SPEED) {
      const excess = landed - SAFE_FALL_SPEED;
      const dmg = excess * 0.1 * (1 + excess / 1800);
      this.damage(dmg, "impact");
      this.fx("impact-dust", this.minerCenterX, this.my + MINER_H);
      this.sfx("impact");
      this.shake(Math.min(22, excess / 40));
    }
  }

  moveX(dx: number) {
    if (dx === 0) return;
    let nx = this.mx + dx;
    const top = Math.floor((this.my + 2) / TILE);
    const bot = Math.floor((this.my + MINER_H - 2) / TILE);
    if (dx > 0) {
      const c = Math.floor((nx + MINER_W) / TILE);
      for (let r = top; r <= bot; r++) if (this.isSolid(c, r)) { nx = c * TILE - MINER_W - 0.01; this.mvx = 0; break; }
    } else {
      const c = Math.floor(nx / TILE);
      for (let r = top; r <= bot; r++) if (this.isSolid(c, r)) { nx = (c + 1) * TILE + 0.01; this.mvx = 0; break; }
    }
    this.mx = nx;
  }
  moveY(dy: number): number {
    if (dy === 0) { this.grounded = this.checkGrounded(); return 0; }
    let ny = this.my + dy;
    const left = Math.floor((this.mx + 2) / TILE);
    const right = Math.floor((this.mx + MINER_W - 2) / TILE);
    let hitSpeed = 0;
    if (dy > 0) {
      const r = Math.floor((ny + MINER_H) / TILE);
      for (let c = left; c <= right; c++) if (this.isSolid(c, r)) { ny = r * TILE - MINER_H - 0.01; hitSpeed = this.mvy; this.mvy = 0; this.grounded = true; break; }
      if (hitSpeed === 0) this.grounded = false;
    } else {
      const r = Math.floor(ny / TILE);
      for (let c = left; c <= right; c++) if (this.isSolid(c, r)) { ny = (r + 1) * TILE + 0.01; this.mvy = 0; break; }
      this.grounded = false;
    }
    this.my = ny;
    if (dy > 0 && this.grounded) return hitSpeed;
    return 0;
  }

  lavaContact() {
    // inflate box slightly; if it overlaps a lava tile (not the one being drilled), drain
    const drillingLava = this.drilling && this.kindAt(this.drilling.col, this.drilling.row) === Kind.Lava;
    const x0 = Math.floor((this.mx - 1) / TILE), x1 = Math.floor((this.mx + MINER_W + 1) / TILE);
    const y0 = Math.floor((this.my - 1) / TILE), y1 = Math.floor((this.my + MINER_H + 1) / TILE);
    for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) {
      if (this.kindAt(c, r) !== Kind.Lava) continue;
      if (drillingLava && this.drilling!.col === c && this.drilling!.row === r) continue;
      this.damage(LAVA_DRAIN_PER_S * (1 - this.radiatorEff()) * DT, "lava");
      if (Math.random() < 0.25) this.fx("lava-embers", c * TILE + TILE / 2, r * TILE + TILE / 2);
      if (Math.random() < 0.3) this.sfx("sizzle");
      this.maybeLavaTip();
      return;
    }
  }

  updateCoreTimer() {
    if (this.coreTimer !== null) {
      this.coreTimer -= DT;
      if (this.coreTimer <= 0) {
        // detonate while carried: kills the miner
        this.coreTimer = null;
        this.satchel.coreSample = false;
        this.fx("core-detonation", this.minerCenterX, this.minerCenterY);
        this.sfx("explosion");
        this.shake(40);
        this.hull = 0;
        this.die("core-detonation");
      }
    }
    if (this.coreGround) {
      this.coreGround.timer -= DT;
      if (this.coreGround.timer <= 0) {
        const cx = this.coreGround.col * TILE + TILE / 2, cy = this.coreGround.row * TILE + TILE / 2;
        this.fx("core-detonation", cx, cy);
        this.sfx("explosion");
        this.shake(40);
        const dist = Math.hypot(this.minerCenterX - cx, this.minerCenterY - cy);
        this.coreGround = null;
        if (dist <= CORE_BLAST_TILES * TILE) { this.hull = 0; this.die("core-detonation"); }
      }
    }
  }
  updateGroundItems() { /* placeholder for future ground items */ }

  computeState(dir: number, thrust: boolean) {
    if (this.hurtTimer > 0.05 && this.mstate !== "fuel-out") { this.mstate = "hurt"; return; }
    if (this.drilling) { this.mstate = this.drilling.dir === "down" ? "drill-down" : "drill-side"; return; }
    if (thrust && this.fuel > 0 && this.mvy < 5) { this.mstate = "jetpack"; return; }
    if (!this.grounded && this.mvy > 5) { this.mstate = "fall"; return; }
    if (this.grounded && dir !== 0) { this.mstate = "walk"; return; }
    this.mstate = "idle";
  }

  die(cause: DeathCause) {
    if (this.screen !== "in-mine") return;
    this.deathCause = cause;
    this.satchel.coreSample = false;
    this.coreTimer = null;
    this.fx("death-burst", this.minerCenterX, this.minerCenterY);
    this.sfx("death");
    this.shake(20);
    this.panel = null;
    this.screen = "game-over";
    if (this.mode === "hardcore") { this.deleteSave(); }
  }

  updateCamera() {
    const worldH = this.world.rows * TILE;
    this.camX = this.clampCamX(this.minerCenterX - VIEW_W / 2);
    const maxLead = VIEW_H / 2 - 72;
    let target = 0;
    if (this.mvy > 40) target = maxLead; // descending: look below
    else if (this.mvy < -40) target = -maxLead; // climbing: look above
    // ease; faster on reversal
    const reversing = Math.sign(target) !== 0 && Math.sign(target) !== Math.sign(this.leadY) && this.leadY !== 0;
    const rate = (target === 0 ? maxLead / 1.2 : reversing ? maxLead * 1.6 : maxLead / 2) * DT;
    if (this.leadY < target) this.leadY = Math.min(target, this.leadY + rate);
    else if (this.leadY > target) this.leadY = Math.max(target, this.leadY - rate);
    const desiredY = this.minerCenterY - VIEW_H / 2 + this.leadY;
    // smooth per-frame ease toward desired
    this.camY += (this.clampCamY(desiredY) - this.camY) * Math.min(1, 8 * DT);
  }

  // ---------------- economy / shops ----------------
  sell() {
    let total = 0;
    for (const [k, v] of this.cargo) total += MINERALS[MINERAL_INDEX[k]].value * v;
    if (total > 0) { this.credits += total; this.creditsEarned += total; this.cargo.clear(); this.sfx("confirm"); this.setNote(`Sold for ${total} Cr`, 2.5); }
  }
  buyUpgrade(track: Track): boolean {
    const cur = this.tiers[track];
    const maxTier = track === "scanner" ? 3 : 5;
    if (cur >= maxTier) return false;
    const price = track === "scanner" ? SCANNER_PRICE[cur] : UPGRADE_PRICES[cur];
    if (this.credits < price) return false;
    this.credits -= price;
    this.tiers[track] = cur + 1;
    // fuel/hull capacity grants
    if (track === "fuel") this.fuel += FUEL_MAX[cur] - FUEL_MAX[cur - 1];
    if (track === "hull") this.hull += HULL_MAX[cur] - HULL_MAX[cur - 1];
    this.sfx("confirm");
    return true;
  }
  buyFuel(units: number) {
    const need = Math.min(units, this.maxFuel() - this.fuel);
    const cost = Math.ceil(need);
    if (need <= 0 || this.credits < 1) return;
    const afford = Math.min(cost, this.credits);
    this.credits -= afford; this.fuel = Math.min(this.maxFuel(), this.fuel + afford);
    this.sfx("confirm");
  }
  buyRepair(points: number) {
    const need = Math.min(points, this.maxHull() - this.hull);
    if (need <= 0 || this.credits < 1) return;
    const afford = Math.min(Math.ceil(need), this.credits);
    this.credits -= afford; this.hull = Math.min(this.maxHull(), this.hull + afford);
    this.sfx("confirm");
  }
  fuelFill() { this.buyFuel(this.maxFuel() - this.fuel); }
  repairFull() { this.buyRepair(this.maxHull() - this.hull); }

  buyItem(id: string): boolean {
    const def = ITEMS.find((i) => i.id === id); if (!def) return false;
    if (this.credits < def.price) return false;
    this.credits -= def.price; this.items[id] += 1; this.sfx("confirm"); return true;
  }
  useItem(id: string): boolean {
    if ((this.items[id] || 0) <= 0) { this.setNote("None held", 1.2); return false; }
    let consumed = true;
    switch (id) {
      case "dynamite": this.blast(1); break;
      case "plastic-explosives": this.blast(2); break;
      case "quantum-teleporter": this.teleportSurface(true); break;
      case "matter-transmitter": this.teleportSurface(false); break;
      case "nanobots":
        if (this.hull >= this.maxHull()) { this.setNote("Hull already full", 1.5); consumed = false; }
        else { this.hull = Math.min(this.maxHull(), this.hull + 20); this.sfx("confirm"); }
        break;
      case "emergency-fuel":
        if (this.fuel >= this.maxFuel()) { this.setNote("Fuel already full", 1.5); consumed = false; }
        else { this.fuel = Math.min(this.maxFuel(), this.fuel + 30); this.sfx("confirm"); }
        break;
    }
    if (consumed) this.items[id] -= 1;
    return consumed;
  }
  blast(radius: number) {
    const col = this.minerCol, row = this.minerRow;
    this.fx("gas-explosion", this.minerCenterX, this.minerCenterY);
    this.sfx("explosion"); this.shake(radius === 2 ? 30 : 20);
    const gasHit: Array<[number, number]> = [];
    for (let dr = -radius; dr <= radius; dr++) for (let dc = -radius; dc <= radius; dc++) {
      const c = col + dc, r = row + dr;
      if (c < 1 || c >= COLS - 1 || r < 1 || r >= this.world.rows) continue;
      const i = this.idx(c, r); const k = this.world.kind[i] as Kind;
      if (k === Kind.Bedrock || k === Kind.Material || k === Kind.Core) continue;
      if (k === Kind.Gas) { gasHit.push([c, r]); continue; }
      this.world.kind[i] = Kind.Tunnel; this.world.health[i] = 0; this.world.ore[i] = -1;
    }
    for (const [c, r] of gasHit) this.detonateGas(c, r);
  }
  teleportSurface(risky: boolean) {
    if (risky) {
      const h = 1 + Math.floor(Math.random() * 8);
      this.mx = CAVE_COL * TILE + (TILE - MINER_W) / 2;
      this.my = TILE - MINER_H - h * TILE;
      this.mvy = 150 + Math.random() * 550;
      this.mvx = 0; this.grounded = false;
    } else {
      this.spawnAtSurface();
    }
    this.drilling = null;
    this.sfx("confirm");
    this.camSnap();
  }

  fabricate(): boolean {
    const next = this.nextComponent(); if (!next) return false;
    const def = ROCKET.find((r) => r.id === next)!;
    if (this.credits < def.credits) return false;
    if (def.material === "resonite" && this.satchel.resonite < 1) return false;
    if (def.material === "cryenite" && this.satchel.cryenite < 1) return false;
    if (def.material === "core-sample" && !this.satchel.coreSample) return false;
    this.credits -= def.credits;
    if (def.material === "resonite") this.satchel.resonite -= 1;
    if (def.material === "cryenite") this.satchel.cryenite -= 1;
    if (def.material === "core-sample") { this.satchel.coreSample = false; this.coreTimer = null; }
    this.installed.push(def.id);
    this.sfx("confirm");
    this.setNote(`${def.name} installed`, 3);
    return true;
  }
  nextComponent(): string | null {
    for (const r of ROCKET) if (!this.installed.includes(r.id)) return r.id;
    return null;
  }
  launch() {
    if (this.installed.length < 5) return;
    this.fx("launch-exhaust", this.buildings[5].x + this.buildings[5].w / 2, this.buildings[5].y + this.buildings[5].h);
    this.sfx("launch");
    this.shake(24);
    this.screen = "victory";
    this.panel = null;
    this.deleteSave();
  }

  jettison() {
    if (!this.satchel.coreSample || this.coreTimer === null) return;
    this.coreGround = { col: this.minerCol, row: this.minerRow, timer: this.coreTimer };
    this.satchel.coreSample = false;
    this.coreTimer = null;
    this.setNote("CORE SAMPLE JETTISONED", 2.5);
  }

  // ---------------- surface activation ----------------
  buildingAt(): number {
    if (this.underground) return -1;
    const cx = this.minerCenterX;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (cx >= b.x - 30 && cx <= b.x + b.w + 30 && Math.abs(this.my + MINER_H - TILE) < TILE) return i;
    }
    return -1;
  }
  activate() {
    const b = this.buildingAt();
    if (b < 0) return;
    const id = this.buildings[b].id;
    if (id === "save-pad") { this.save(); return; }
    const map: Record<string, Panel> = { "fuel-depot": "fuel-depot", "ore-market": "ore-market", "upgrade-shop": "upgrade-shop", "supply-depot": "supply-depot", "launch-pad": "launch-pad" };
    this.panel = map[id];
    this.menuIndex = 0;
  }

  // ---------------- save ----------------
  save(): boolean {
    if (this.coreTimer !== null || this.coreGround !== null) { this.setNote("Cannot save — Core Sample is unstable", 3); return false; }
    if (this.underground) { this.setNote("Can only save at the Save Pad", 2.5); return false; }
    const dug: number[] = [];
    // record all cells that were originally minable but are now tunnel (approx by comparing to a fresh gen would be heavy;
    // instead store every tunnel cell in playable region so the mine restores exactly)
    for (let r = 1; r < this.world.rows; r++) for (let c = 1; c < COLS - 1; c++) {
      if (this.world.kind[this.idx(c, r)] === Kind.Tunnel) dug.push(r * COLS + c);
    }
    const data: SaveData = {
      version: 1, mode: this.mode, size: this.size, seed: this.seed,
      credits: this.credits, creditsEarned: this.creditsEarned, tiers: { ...this.tiers },
      installed: [...this.installed], items: { ...this.items },
      cargo: Object.fromEntries(this.cargo), satchel: { resonite: this.satchel.resonite, cryenite: this.satchel.cryenite },
      fuel: this.fuel, hull: this.hull, minerCol: this.minerCol, minerRow: this.minerRow,
      deepestDepthMeters: this.deepestDepthMeters, elapsed: this.elapsed, dug,
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); this.hasSave = true; this.setNote("Progress saved", 2.5); this.sfx("confirm"); return true; }
    catch { this.setNote("Save unavailable", 2.5); return false; }
  }
  loadHasSave(): boolean { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } }
  deleteSave() { try { localStorage.removeItem(SAVE_KEY); } catch {} this.hasSave = false; }
  loadSave(): SaveData | null { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch { return null; } }
  continueSave(): boolean {
    const data = this.loadSave(); if (!data) return false;
    this.seed = data.seed; this.mode = data.mode; this.size = data.size;
    this.world = genWorld(data.seed, data.size);
    this.buildings = buildingLayout();
    for (const cell of data.dug) { this.world.kind[cell] = Kind.Tunnel; this.world.health[cell] = 0; this.world.ore[cell] = -1; this.world.matType[cell] = -1; }
    this.credits = data.credits; this.creditsEarned = data.creditsEarned;
    this.tiers = { ...data.tiers }; this.installed = [...data.installed]; this.items = { ...data.items };
    this.cargo = new Map(Object.entries(data.cargo)); this.satchel = { resonite: data.satchel.resonite, cryenite: data.satchel.cryenite, coreSample: false };
    this.fuel = data.fuel; this.hull = data.hull;
    this.deepestDepthMeters = data.deepestDepthMeters; this.elapsed = data.elapsed;
    this.coreTimer = null; this.coreGround = null; this.deathCause = null;
    this.spawnAtSurface();
    this.gasTipShown = false; this.lavaTipShown = false; this.tip = null;
    this.screen = "in-mine"; this.panel = null; this.drilling = null;
    this.camSnap();
    return true;
  }

  // ---------------- debug control ops ----------------
  teleport(col: number, row: number) {
    this.mx = col * TILE + (TILE - MINER_W) / 2;
    this.my = row * TILE + (TILE - MINER_H) / 2;
    this.mvx = 0; this.mvy = 0; this.drilling = null;
    this.camSnap();
  }
  setFuel(v: number) { this.fuel = Math.max(0, Math.min(this.maxFuel(), v)); }
  setHull(v: number) { this.hull = Math.max(0, Math.min(this.maxHull(), v)); }
  grantCredits(a: number) { this.credits += a; }
  grantGear(tiers: number | Partial<Record<Track, number>>) {
    const apply = (t: Track, v: number) => {
      const maxT = t === "scanner" ? 3 : 5;
      const nv = Math.max(1, Math.min(maxT, Math.floor(v)));
      const old = this.tiers[t];
      this.tiers[t] = nv;
      if (t === "fuel" && nv > old) this.fuel = FUEL_MAX[nv - 1];
      if (t === "hull" && nv > old) this.hull = HULL_MAX[nv - 1];
    };
    if (typeof tiers === "number") { for (const t of TRACKS) apply(t, tiers); }
    else { for (const t of Object.keys(tiers) as Track[]) apply(t, tiers[t]!); }
  }
  addCargo(ore: string, count: number) {
    const mi = MINERAL_INDEX[ore]; if (mi == null) return;
    for (let i = 0; i < count; i++) { if (this.slotsUsed() >= this.slotCap()) break; this.cargo.set(ore, (this.cargo.get(ore) || 0) + 1); }
  }
  giveMaterial(kind: "resonite" | "cryenite") { (this.satchel as any)[kind] += 1; }
  dropOre(ore: string) {
    const c = this.cargo.get(ore) || 0; if (c <= 0) return;
    if (c === 1) this.cargo.delete(ore); else this.cargo.set(ore, c - 1);
  }
  spawnCoreSample() { if (!this.satchel.coreSample) { this.satchel.coreSample = true; this.coreTimer = CORE_TIMER; } }
  setTile(col: number, row: number, spec: { kind: string; ore?: string; material?: string }) {
    if (col < 1 || col >= COLS - 1 || row < 1 || row >= this.world.rows) return;
    const i = this.idx(col, row);
    const map: Record<string, Kind> = { rock: Kind.Rock, ore: Kind.Ore, material: Kind.Material, gas: Kind.Gas, lava: Kind.Lava, stone: Kind.Stone, tunnel: Kind.Tunnel, core: Kind.Core };
    const k = map[spec.kind]; if (k == null) return;
    this.world.kind[i] = k; this.world.ore[i] = -1; this.world.matType[i] = -1;
    if (k === Kind.Ore && spec.ore) this.world.ore[i] = MINERAL_INDEX[spec.ore] ?? 0;
    if (k === Kind.Material && spec.material) this.world.matType[i] = spec.material === "cryenite" ? 1 : 0;
    this.world.health[i] = this.minable(k) ? BAND_HEALTH[bandForRow(row, this.world.coreRow)] : 0;
  }
  openPanel(p: Panel) { this.panel = p; this.menuIndex = 0; }
  openInventory() { this.panel = "inventory"; }
  closePanel() { this.panel = null; }
  setMuted(m: boolean) { this.muted = m; }

  // ---------------- scanner ----------------
  scanner(): { locked: boolean; target: "resonite" | "cryenite" | null; dirX: number; dirY: number; distanceTiles: number | null } {
    const range = this.scannerRange();
    if (range <= 0 || !this.world) return { locked: false, target: null, dirX: 0, dirY: 0, distanceTiles: null };
    const need: Array<"resonite" | "cryenite"> = [];
    if (this.satchel.resonite < 1) need.push("resonite");
    if (this.satchel.cryenite < 1) need.push("cryenite");
    let best: { d: number; c: number; r: number; t: "resonite" | "cryenite" } | null = null;
    const mc = this.minerCol, mr = this.minerRow;
    for (let r = 1; r < this.world.rows; r++) for (let c = 1; c < COLS - 1; c++) {
      const i = this.idx(c, r); if (this.world.kind[i] !== Kind.Material) continue;
      const t = this.world.matType[i] === 1 ? "cryenite" : "resonite";
      if (!need.includes(t as any)) continue;
      const d = Math.hypot(c - mc, r - mr);
      if (d <= range && (!best || d < best.d)) best = { d, c, r, t: t as any };
    }
    if (!best) return { locked: false, target: null, dirX: 0, dirY: 0, distanceTiles: null };
    const dx = (best.c * TILE + TILE / 2) - this.minerCenterX;
    const dy = (best.r * TILE + TILE / 2) - this.minerCenterY;
    const l = Math.hypot(dx, dy) || 1;
    return { locked: true, target: best.t, dirX: dx / l, dirY: dy / l, distanceTiles: Math.round(best.d) };
  }
}
