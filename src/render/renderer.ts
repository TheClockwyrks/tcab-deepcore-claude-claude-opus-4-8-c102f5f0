import { Game } from "../sim/game";
import { Particles } from "../particles";
import { img } from "../assets";
import { snapshot } from "../sim/snapshot";
import { Kind } from "../sim/types";
import {
  TILE, COLS, STATUS_H, VIEW_W, VIEW_H, PAL, MINERALS, MINERAL_INDEX, BAND_HEALTH,
  ITEMS, ROCKET, UPGRADE_PRICES, SCANNER_PRICE, FUEL_MAX, HULL_MAX, CARGO_SLOTS,
  DRILL_DMG, JETPACK, RADIATOR_EFF, SCANNER_RANGE, TRACKS, Track, CORE_TIMER,
} from "../sim/constants";
import { bandForRow, CAVE_COL } from "../sim/world";
import { hash2 } from "../sim/rng";
import { Region, roundRect, panel, button, text, bar } from "./ui";

const BANDS = ["topsoil", "rockbed", "deepstone", "coreshell"] as const;
const FRAMES: Record<string, { n: number; fps: number }> = {
  idle: { n: 4, fps: 3.5 }, walk: { n: 6, fps: 11 }, "drill-down": { n: 4, fps: 15 },
  "drill-side": { n: 4, fps: 15 }, jetpack: { n: 4, fps: 16 }, fall: { n: 3, fps: 8 },
  hurt: { n: 3, fps: 14 }, "fuel-out": { n: 2, fps: 3 },
};

export class Renderer {
  regions: Region[] = [];
  camX = 0; camY = 0; shakeX = 0; shakeY = 0;
  debug = false;
  mouse = { x: 0, y: 0 };
  private seepIndex = 0;

  constructor(public ctx: CanvasRenderingContext2D, public game: Game, public particles: Particles) {}

  sxw(x: number) { return x - this.camX + this.shakeX; }
  syw(y: number) { return y - this.camY + STATUS_H + this.shakeY; }

  render() {
    const ctx = this.ctx;
    this.regions = [];
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 1280, 720);
    ctx.fillStyle = PAL.void; ctx.fillRect(0, 0, 1280, 720);

    const g = this.game;
    if (g.world && (g.screen === "in-mine" || g.screen === "paused" || g.screen === "victory")) {
      this.camX = g.camX; this.camY = g.camY;
      const s = g.shakeMag;
      this.shakeX = s > 0.5 ? (Math.random() - 0.5) * s : 0;
      this.shakeY = s > 0.5 ? (Math.random() - 0.5) * s : 0;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, STATUS_H, VIEW_W, VIEW_H); ctx.clip();
      this.renderWorld();
      this.renderMiner();
      this.particles.draw(ctx, (x) => this.sxw(x), (y) => this.syw(y));
      ctx.restore();
      this.renderScanner();
      this.renderCoreTimer();
      this.renderHUD();
      this.renderTip();
      if (g.noteTimer > 0) this.renderNote();
    }

    switch (g.screen) {
      case "title": this.title(); break;
      case "mode-select": this.modeSelect(); break;
      case "size-select": this.sizeSelect(); break;
      case "how-to-play": this.howTo(); break;
      case "paused": this.pause(); break;
      case "victory": this.victory(); break;
      case "game-over": this.gameOver(); break;
    }
    if (g.screen === "in-mine" && g.panel) this.renderPanel();

    if (this.debug) this.debugOverlay();
  }

  // ---------------- world ----------------
  renderWorld() {
    const ctx = this.ctx, g = this.game;
    // sky
    const grad = ctx.createLinearGradient(0, STATUS_H, 0, this.syw(TILE));
    grad.addColorStop(0, PAL.void); grad.addColorStop(1, PAL.sky);
    const groundScreenY = this.syw(TILE);
    ctx.fillStyle = grad; ctx.fillRect(0, STATUS_H, VIEW_W, Math.max(0, Math.min(VIEW_H + STATUS_H, groundScreenY) - STATUS_H));
    if (groundScreenY < STATUS_H) { ctx.fillStyle = PAL.void; ctx.fillRect(0, STATUS_H, VIEW_W, 1); }

    // faint stars in the sky
    if (groundScreenY > STATUS_H + 10) {
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      for (let i = 0; i < 40; i++) {
        const sx = ((i * 137) % VIEW_W);
        const sy = STATUS_H + ((i * 89) % Math.max(1, Math.floor(groundScreenY - STATUS_H - 4)));
        ctx.fillRect(sx, sy, 1, 1);
      }
    }

    // ground camp strip + surface
    this.renderSurface(groundScreenY);

    const c0 = Math.max(0, Math.floor(this.camX / TILE));
    const c1 = Math.min(COLS - 1, Math.ceil((this.camX + VIEW_W) / TILE));
    const r0 = Math.max(1, Math.floor(this.camY / TILE));
    const r1 = Math.min(g.world.rows - 1, Math.ceil((this.camY + VIEW_H) / TILE));

    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        this.drawCell(c, r);
      }
    }
    // grid
    ctx.strokeStyle = PAL.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = c0; c <= c1 + 1; c++) { const x = Math.round(this.sxw(c * TILE)) + 0.5; ctx.moveTo(x, this.syw(r0 * TILE)); ctx.lineTo(x, this.syw((r1 + 1) * TILE)); }
    for (let r = r0; r <= r1 + 1; r++) { const y = Math.round(this.syw(r * TILE)) + 0.5; ctx.moveTo(this.sxw(c0 * TILE), y); ctx.lineTo(this.sxw((c1 + 1) * TILE), y); }
    ctx.stroke();

    // ground items (jettisoned core sample)
    if (g.coreGround) {
      const cx = this.sxw(g.coreGround.col * TILE + TILE / 2), cy = this.syw(g.coreGround.row * TILE + TILE / 2);
      const im = img("materials/core_sample");
      if (im) ctx.drawImage(im, cx - 20, cy - 20, 40, 40);
      text(ctx, Math.ceil(g.coreGround.timer) + "s", cx, cy - 26, PAL.coreSample, 16, "center", true);
    }
  }

  private open(c: number, r: number) { return this.game.kindAt(c, r) === Kind.Tunnel; }

  drawCell(c: number, r: number) {
    const ctx = this.ctx, g = this.game;
    const i = r * COLS + c;
    const k = g.world.kind[i] as Kind;
    const x = Math.round(this.sxw(c * TILE)), y = Math.round(this.syw(r * TILE));
    const band = BANDS[bandForRow(r, g.world.coreRow)];
    const dirtKey = `tiles/${band}_${hash2(c, r) % 3}`;
    const dirt = img(dirtKey);

    if (k === Kind.Tunnel) { this.drawTunnel(c, r, x, y, dirt, band); return; }
    if (k === Kind.Bedrock) { const b = img("tiles/bedrock"); if (b) ctx.drawImage(b, x, y, TILE, TILE); return; }
    if (k === Kind.Stone) { const st = img(`tiles/stone_${hash2(c, r) % 2}`); if (dirt) ctx.drawImage(dirt, x, y, TILE, TILE); if (st) ctx.drawImage(st, x, y, TILE, TILE); return; }
    if (k === Kind.Lava) { this.drawLava(c, r, x, y, dirt); this.drawDamage(i, x, y); return; }
    if (k === Kind.Core) { const co = img("materials/core"); if (co) ctx.drawImage(co, x, y, TILE, TILE); return; }

    // rock / ore / gas / material — all share band dirt base
    if (dirt) ctx.drawImage(dirt, x, y, TILE, TILE);
    if (k === Kind.Ore) {
      const mi = g.world.ore[i];
      if (mi >= 0) {
        const m = MINERALS[mi];
        const ov = img(m.isGem ? `gems/${m.name}` : `ore/${m.name}`);
        if (ov) ctx.drawImage(ov, x, y, TILE, TILE);
      }
    } else if (k === Kind.Material) {
      const mv = img(g.world.matType[i] === 1 ? "materials/cryenite" : "materials/resonite");
      if (mv) ctx.drawImage(mv, x, y, TILE, TILE);
    }
    // gas is drawn as plain band rock (hidden) — no overlay
    this.drawDamage(i, x, y);
  }

  drawDamage(i: number, x: number, y: number) {
    const g = this.game;
    const k = g.world.kind[i] as Kind;
    const maxH = k === Kind.Core ? BAND_HEALTH[3] : BAND_HEALTH[bandForRow((i / COLS) | 0, g.world.coreRow)];
    const h = g.world.health[i];
    if (h < maxH && h > 0) {
      const frac = 1 - h / maxH;
      const fr = Math.min(3, Math.floor(frac * 4));
      const cr = img(`hazards/crack/f${fr}`);
      if (cr) this.ctx.drawImage(cr, x, y, TILE, TILE);
    }
  }

  drawTunnel(c: number, r: number, x: number, y: number, dirt: HTMLImageElement | undefined, band: string) {
    const ctx = this.ctx;
    if (dirt) ctx.drawImage(dirt, x, y, TILE, TILE);
    const m = 11;
    const oL = this.open(c - 1, r), oR = this.open(c + 1, r), oU = this.open(c, r - 1), oD = this.open(c, r + 1);
    const x0 = x + (oL ? 0 : m), x1 = x + TILE - (oR ? 0 : m);
    const y0 = y + (oU ? 0 : m), y1 = y + TILE - (oD ? 0 : m);
    const fill = img("tiles/tunnel");
    ctx.save();
    roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 9);
    ctx.clip();
    if (fill) ctx.drawImage(fill, x, y, TILE, TILE); else { ctx.fillStyle = PAL.tunnel; ctx.fillRect(x, y, TILE, TILE); }
    ctx.restore();
    // soft inner shadow lip
    ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 2; roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 9); ctx.stroke();
  }

  drawLava(c: number, r: number, x: number, y: number, dirt: HTMLImageElement | undefined) {
    const ctx = this.ctx;
    if (dirt) ctx.drawImage(dirt, x, y, TILE, TILE);
    const m = 8;
    const oL = this.game.kindAt(c - 1, r) === Kind.Lava, oR = this.game.kindAt(c + 1, r) === Kind.Lava;
    const oU = this.game.kindAt(c, r - 1) === Kind.Lava, oD = this.game.kindAt(c, r + 1) === Kind.Lava;
    const x0 = x + (oL ? 0 : m), x1 = x + TILE - (oR ? 0 : m);
    const y0 = y + (oU ? 0 : m), y1 = y + TILE - (oD ? 0 : m);
    const fr = Math.floor(this.game.animTime * 8 + (c + r)) % 6;
    const lv = img(`hazards/lava/f${fr}`);
    ctx.save();
    roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 7); ctx.clip();
    if (lv) ctx.drawImage(lv, x, y, TILE, TILE); else { ctx.fillStyle = PAL.lava; ctx.fillRect(x, y, TILE, TILE); }
    ctx.restore();
    ctx.fillStyle = "rgba(255,106,42,0.10)"; roundRect(ctx, x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8, 8); ctx.fill();
  }

  renderSurface(groundScreenY: number) {
    const ctx = this.ctx, g = this.game;
    if (groundScreenY > STATUS_H + VIEW_H + 40) return; // surface far above
    // camp ground strip at the ground line
    ctx.fillStyle = PAL.ground;
    ctx.fillRect(0, groundScreenY - 6, VIEW_W, 12);
    ctx.fillStyle = "#241f19";
    for (let x = 0; x < VIEW_W; x += 12) if ((x / 12) % 3 === 0) ctx.fillRect(x, groundScreenY - 3, 6, 4);
    // cave mouth
    const cave = img("surface/cave-mouth");
    if (cave) ctx.drawImage(cave, this.sxw(CAVE_COL * TILE - 20), groundScreenY - 24, 120, 60);
    // buildings
    for (let bi = 0; bi < g.buildings.length; bi++) {
      const b = g.buildings[bi];
      const im = img(`surface/${b.id}`);
      const bx = this.sxw(b.x), by = this.syw(b.y);
      if (im) ctx.drawImage(im, bx, by, b.w, b.h);
      // label + hint + clickable region
      text(ctx, this.buildingLabel(b.id), bx + b.w / 2, by - 8, PAL.text3, 12, "center");
      if (!g.underground && g.buildingAt() === bi) {
        text(ctx, "[E]", bx + b.w / 2, by - 24, PAL.credits, 15, "center", true);
      }
      if (g.screen === "in-mine" && !g.panel) this.regions.push({ x: bx, y: by, w: b.w, h: b.h, action: `building:${b.id}` });
    }
    // rocket on the pad
    const pad = g.buildings[5];
    const stage = g.installed.length;
    const rk = img(`rocket/stage${stage}`);
    if (rk && g.screen !== "victory") {
      const rw = 110, rh = 220;
      ctx.drawImage(rk, this.sxw(pad.x + pad.w / 2 - rw / 2) - 6, this.syw(pad.y + pad.h) - rh + 8, rw, rh);
    }
    if (g.screen === "victory") {
      const rw = 110, rh = 220;
      const rise = Math.min(700, (g.simTime % 100) * 0); // handled in victory anim below
      ctx.drawImage(img("rocket/stage5")!, this.sxw(pad.x + pad.w / 2 - rw / 2) - 6, this.syw(pad.y + pad.h) - rh + 8 - this.victoryRise, rw, rh);
    }
  }

  victoryRise = 0;

  buildingLabel(id: string): string {
    return ({ "fuel-depot": "FUEL", "ore-market": "MARKET", "save-pad": "SAVE", "upgrade-shop": "UPGRADES", "supply-depot": "SUPPLY", "launch-pad": "LAUNCH PAD" } as Record<string, string>)[id] || "";
  }

  // ---------------- miner ----------------
  renderMiner() {
    const ctx = this.ctx, g = this.game;
    if (g.screen === "victory") return; // miner has boarded
    const st = g.mstate;
    const f = FRAMES[st] || FRAMES.idle;
    let fi: number;
    if (st === "hurt") fi = Math.min(f.n - 1, Math.floor((0.35 - g.hurtTimer) * f.fps));
    else fi = Math.floor(g.animTime * f.fps) % f.n;
    const key = `miner/${st}/f${fi}`;
    const im = img(key) || img("miner/idle/f0");
    if (!im) return;
    const sx = this.sxw(g.mx - 17), sy = this.syw(g.my - 6);
    ctx.save();
    if (g.facing === "west") {
      ctx.translate(sx + 40, 0); ctx.scale(-1, 1); ctx.translate(-(sx + 40), 0);
    }
    ctx.drawImage(im, Math.round(sx), Math.round(sy), 80, 80);
    ctx.restore();
  }

  // ---------------- scanner ----------------
  renderScanner() {
    const g = this.game; const s = g.scanner();
    if (!s.locked) return;
    const ctx = this.ctx;
    const cx = this.sxw(g.minerCenterX), cy = this.syw(g.minerCenterY);
    const ang = Math.atan2(s.dirY, s.dirX);
    const rad = 74;
    const ax = cx + Math.cos(ang) * rad, ay = cy + Math.sin(ang) * rad;
    const col = s.target === "cryenite" ? PAL.cryenite : PAL.resonite;
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 0.5; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, rad, ang - 0.3, ang + 0.3); ctx.stroke();
    ctx.globalAlpha = 1;
    text(ctx, `${s.target?.toUpperCase()} ${s.distanceTiles}m`, ax + Math.cos(ang) * 8, ay + Math.sin(ang) * 8 - 14, col, 13, "center", true);
  }

  renderCoreTimer() {
    const g = this.game;
    if (g.coreTimer === null) return;
    const ctx = this.ctx;
    const t = g.coreTimer;
    const pulse = t < 20 ? (Math.sin(g.simTime * 10) * 0.5 + 0.5) : 0;
    const col = t < 20 ? PAL.alert : t < 45 ? PAL.flame : PAL.coreSample;
    const w = 260, x = 640 - w / 2, y = 68;
    roundRect(ctx, x, y, w, 46, 8); ctx.fillStyle = `rgba(20,10,8,${0.8 + pulse * 0.2})`; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2 + pulse * 2; roundRect(ctx, x, y, w, 46, 8); ctx.stroke();
    text(ctx, "CORE SAMPLE UNSTABLE", 640, y + 18, col, 13, "center", true);
    text(ctx, `${t.toFixed(1)}s`, 640, y + 40, PAL.text, 22, "center", true);
    text(ctx, "[J] jettison", x + w + 12, y + 30, PAL.text3, 12, "left");
  }

  renderTip() {
    const g = this.game;
    if (!g.tip || g.tip.delay > 0) return;
    const ctx = this.ctx;
    const alpha = Math.min(1, g.tip.t / 2);
    const lines = g.tip.kind === "gas"
      ? ["GAS POCKET!", "Gas hides as ordinary rock — watch for the faint green seep.", "Buy HULL to survive the blast; it scales deadlier with depth."]
      : ["LAVA BURN!", "Lava burns on contact and burns badly if you drill through it.", "Route around it; a RADIATOR upgrade softens the burn."];
    const x = 320, y = 560, w = 640, h = 92;
    ctx.globalAlpha = alpha;
    roundRect(ctx, x, y, w, h, 8); ctx.fillStyle = "rgba(20,26,32,0.95)"; ctx.fill();
    ctx.strokeStyle = PAL.alert; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 8); ctx.stroke();
    text(ctx, lines[0], x + 18, y + 26, PAL.alert, 16, "left", true);
    text(ctx, lines[1], x + 18, y + 48, PAL.text2, 13);
    text(ctx, lines[2], x + 18, y + 68, PAL.text2, 13);
    text(ctx, "[click / space] dismiss", x + w - 16, y + h - 10, PAL.text3, 11, "right");
    ctx.globalAlpha = 1;
    this.regions.push({ x, y, w, h, action: "tip:dismiss" });
  }

  renderNote() {
    const g = this.game;
    text(this.ctx, g.note, 640, 130, PAL.text, 16, "center", true);
  }

  // ---------------- HUD ----------------
  renderHUD() {
    const ctx = this.ctx, g = this.game;
    ctx.fillStyle = "#0d1218"; ctx.fillRect(0, 0, 1280, STATUS_H);
    ctx.strokeStyle = "#2c343e"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, STATUS_H + 0.5); ctx.lineTo(1280, STATUS_H + 0.5); ctx.stroke();

    const icon = (key: string, x: number, y: number, s = 22) => { const im = img(key); if (im) ctx.drawImage(im, x, y, s, s); };
    let x = 16;
    // fuel
    icon("icons/fuel", x, 16); x += 28;
    const fFrac = g.fuel / g.maxFuel();
    bar(ctx, x, 20, 120, 16, fFrac, fFrac < 0.2 ? PAL.alert : PAL.fuel);
    text(ctx, `${Math.ceil(g.fuel)}/${g.maxFuel()}`, x + 60, 32, PAL.text, 11, "center", true);
    x += 136;
    // hull
    icon("icons/hull", x, 16); x += 28;
    const hFrac = g.hull / g.maxHull();
    bar(ctx, x, 20, 120, 16, hFrac, hFrac < 0.25 ? PAL.alert : PAL.hull);
    text(ctx, `${Math.ceil(g.hull)}/${g.maxHull()}`, x + 60, 32, PAL.text, 11, "center", true);
    x += 136;
    // cargo
    icon("icons/cargo", x, 16); x += 28;
    const used = g.slotsUsed(), cap = g.slotCap();
    const cargoCol = g.overloaded() ? PAL.alert : used >= cap ? PAL.alert : PAL.cargo;
    text(ctx, `${used}/${cap}`, x, 26, cargoCol, 15, "left", true);
    text(ctx, `${Math.round(g.loadKg())}kg`, x, 42, PAL.text2, 12);
    if (g.overloaded()) text(ctx, "OVERLOAD", x + 54, 30, PAL.alert, 13, "left", true);
    x += 118;
    // credits
    icon("icons/credits", x, 16); x += 28;
    text(ctx, `${g.credits}`, x, 34, PAL.credits, 17, "left", true);
    x += 100;
    // depth
    icon("icons/depth", x, 16); x += 26;
    text(ctx, `${g.depthMeters}m`, x, 34, PAL.text, 16, "left", true);
    x += 92;
    // satchel
    if (g.satchel.resonite > 0) { icon("icons/resonite", x, 17, 20); x += 24; }
    if (g.satchel.cryenite > 0) { icon("icons/cryenite", x, 17, 20); x += 24; }
    if (g.satchel.coreSample) { const im = img("materials/core_sample"); if (im) ctx.drawImage(im, x, 16, 22, 22); x += 26; }

    // right-side controls
    const bag = 1280 - 120, ps = 1280 - 80, mt = 1280 - 42;
    this.hudBtn("BAG", bag, 14, 96, 28, "toggle:inventory");
    this.hudBtn("II", ps, 14, 30, 28, "pause");
    this.hudBtn(g.muted ? "🔇" : "♪", mt, 14, 30, 28, "mute");
  }

  hudBtn(label: string, x: number, y: number, w: number, h: number, action: string) {
    const ctx = this.ctx;
    roundRect(ctx, x, y, w, h, 5); ctx.fillStyle = "#1b232c"; ctx.fill();
    ctx.strokeStyle = "#2c343e"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, 5); ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 5, PAL.text2, 14, "center");
    this.regions.push({ x, y, w, h, action });
  }

  // ---------------- screens ----------------
  private titleBg() {
    // dim slice of mine behind menus
    const ctx = this.ctx;
    ctx.fillStyle = PAL.void; ctx.fillRect(0, 0, 1280, 720);
    const g = ctx.createLinearGradient(0, 0, 0, 720);
    g.addColorStop(0, "#0b1420"); g.addColorStop(0.5, "#1a0e0a"); g.addColorStop(1, "#2a0f0c");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
    // faint rock texture
    for (let i = 0; i < 120; i++) { ctx.fillStyle = `rgba(255,106,42,${Math.random() * 0.03})`; ctx.fillRect(Math.random() * 1280, 400 + Math.random() * 320, 3, 3); }
  }

  title() {
    const ctx = this.ctx; const g = this.game;
    this.titleBg();
    text(ctx, "DEEPCORE", 640, 220, PAL.text, 92, "center", true);
    ctx.fillStyle = PAL.coreGlow; ctx.font = "bold 92px monospace"; ctx.textAlign = "center";
    ctx.globalAlpha = 0.25; ctx.fillText("DEEPCORE", 640, 218); ctx.globalAlpha = 1; ctx.textAlign = "left";
    text(ctx, "dig down · get rich · gear up · fly home", 640, 262, PAL.text2, 18, "center");

    const items: Array<[string, string]> = [];
    if (g.hasSave) items.push(["CONTINUE", "menu:continue"]);
    items.push(["NEW EXPEDITION", "menu:new"]);
    items.push(["HOW TO PLAY", "menu:howto"]);
    this.menuList(items, 360);
    text(ctx, "A dead mining world. A wrecked dropship. Build the escape rocket and lift off.", 640, 680, PAL.text3, 14, "center");
  }

  menuList(items: Array<[string, string]>, y0: number) {
    const ctx = this.ctx; const g = this.game;
    g.menuIndex = Math.max(0, Math.min(items.length - 1, g.menuIndex));
    for (let i = 0; i < items.length; i++) {
      const [label, action] = items[i];
      const y = y0 + i * 58, w = 420, x = 640 - w / 2;
      const hot = i === g.menuIndex;
      roundRect(ctx, x, y, w, 46, 8); ctx.fillStyle = hot ? "#243040" : "rgba(20,26,32,0.7)"; ctx.fill();
      ctx.strokeStyle = hot ? PAL.credits : "#2c343e"; ctx.lineWidth = hot ? 2 : 1; roundRect(ctx, x, y, w, 46, 8); ctx.stroke();
      text(ctx, label, 640, y + 30, hot ? PAL.text : PAL.text2, 22, "center", true);
      this.regions.push({ x, y, w, h: 46, action });
      this.regions.push({ x, y, w, h: 46, action: `hover:${i}` });
    }
  }

  modeSelect() {
    const ctx = this.ctx; this.titleBg();
    text(ctx, "SELECT MODE", 640, 150, PAL.text, 44, "center", true);
    const cards: Array<[string, string, string]> = [
      ["STANDARD", "A death lets you restore from your last save and keep going.", "mode:standard"],
      ["HARDCORE", "A death deletes your save and ends the expedition.", "mode:hardcore"],
    ];
    const g = this.game;
    for (let i = 0; i < cards.length; i++) {
      const [t, d, action] = cards[i];
      const x = 240 + i * 420, y = 250, w = 380, h = 220;
      const hot = i === g.menuIndex;
      roundRect(ctx, x, y, w, h, 12); ctx.fillStyle = hot ? "#20303c" : PAL.panel; ctx.fill();
      ctx.strokeStyle = hot ? (i === 0 ? PAL.hull : PAL.alert) : "#2c343e"; ctx.lineWidth = hot ? 3 : 1; roundRect(ctx, x, y, w, h, 12); ctx.stroke();
      text(ctx, t, x + w / 2, y + 60, i === 0 ? PAL.hull : PAL.alert, 32, "center", true);
      this.wrap(d, x + 24, y + 110, w - 48, 20, PAL.text2, 16);
      this.regions.push({ x, y, w, h, action });
      this.regions.push({ x, y, w, h, action: `hover:${i}` });
    }
    this.backButton("back:title");
  }

  sizeSelect() {
    const ctx = this.ctx; this.titleBg();
    text(ctx, "SELECT WORLD SIZE", 640, 130, PAL.text, 40, "center", true);
    text(ctx, "Size scales only how deep the mine goes, not the difficulty.", 640, 168, PAL.text3, 15, "center");
    const cards: Array<[string, string, string]> = [
      ["QUICK", "Core ~1250 m — a short expedition.", "size:quick"],
      ["STANDARD", "Core 2500 m — the reference mine.", "size:standard"],
      ["MARATHON", "Core ~5000 m — a long haul.", "size:marathon"],
    ];
    const g = this.game;
    for (let i = 0; i < cards.length; i++) {
      const [t, d, action] = cards[i];
      const x = 130 + i * 350, y = 250, w = 320, h = 200;
      const hot = i === g.menuIndex;
      roundRect(ctx, x, y, w, h, 12); ctx.fillStyle = hot ? "#20303c" : PAL.panel; ctx.fill();
      ctx.strokeStyle = hot ? PAL.credits : "#2c343e"; ctx.lineWidth = hot ? 3 : 1; roundRect(ctx, x, y, w, h, 12); ctx.stroke();
      text(ctx, t, x + w / 2, y + 60, PAL.text, 30, "center", true);
      this.wrap(d, x + 20, y + 100, w - 40, 20, PAL.text2, 15);
      this.regions.push({ x, y, w, h, action });
      this.regions.push({ x, y, w, h, action: `hover:${i}` });
    }
    this.backButton("back:mode");
  }

  howTo() {
    const ctx = this.ctx; this.titleBg();
    panel(ctx, 140, 60, 1000, 600, "HOW TO PLAY");
    const lines = [
      "GOAL  Build the five-part escape rocket at the Launch Pad and lift off.",
      "",
      "MOVE   A/D or ←/→ walk & drill sideways · S/↓ drill down · W/↑/Space jetpack up",
      "DIG    You drill DOWN, LEFT and RIGHT — never up. Falling is free; the climb burns fuel.",
      "FUEL   Bought at the Fuel Depot. Run dry underground and you are stranded (a death).",
      "CARGO  Slots limit how much you carry; WEIGHT limits whether the jetpack can lift it.",
      "       Overloaded? Open the BAG [I] and drop ore to fly out.",
      "SELL   Sell ore at the Ore Market for Credits; spend on upgrades, supplies and the rocket.",
      "",
      "HAZARDS  Gas hides as rock (watch the seep) — buy HULL.  Lava burns — buy the RADIATOR.",
      "         Long falls hurt; feather the jetpack to land soft.",
      "MATERIALS  Resonite (rockbed) and Cryenite (deepstone) are hidden — buy a SCANNER to find them.",
      "CORE RUN   Drill to the Core, grab the sample, and reach the pad within 90s before it detonates.",
      "",
      "MODES   Standard — a death restores your last save.   Hardcore — a death ends the run.",
      "SAVE    Only at the surface Save Pad.   Pause with Esc.   Mute with M.",
    ];
    let y = 130;
    for (const l of lines) { text(ctx, l, 168, y, l.startsWith(" ") ? PAL.text2 : PAL.text, l === "" ? 8 : 16); y += l === "" ? 12 : 27; }
    this.backButton("back:title", "BACK TO MENU");
  }

  pause() {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(5,7,10,0.6)"; ctx.fillRect(0, 0, 1280, 720);
    text(ctx, "PAUSED", 640, 220, PAL.text, 54, "center", true);
    this.menuList([["RESUME", "pause:resume"], ["RESTART", "pause:restart"], ["QUIT TO MENU", "pause:quit"]], 300);
  }

  victory() {
    const ctx = this.ctx;
    // rocket rises
    this.victoryRise = Math.min(760, this.victoryRise + 3.2);
    ctx.fillStyle = "rgba(5,7,10,0.55)"; ctx.fillRect(0, 0, 1280, 720);
    text(ctx, "ESCAPE VELOCITY", 640, 160, PAL.credits, 52, "center", true);
    text(ctx, "You lifted off Vhera Deep.", 640, 205, PAL.text, 20, "center");
    this.summaryBox();
    this.menuList([["PLAY AGAIN", "end:again"], ["MENU", "end:menu"]], 520);
  }

  gameOver() {
    const ctx = this.ctx; const g = this.game;
    ctx.fillStyle = "rgba(5,7,10,0.7)"; ctx.fillRect(0, 0, 1280, 720);
    text(ctx, "EXPEDITION LOST", 640, 150, PAL.alert, 50, "center", true);
    const cause = g.deathCause === "fuel-out" ? "Stranded — out of fuel" : g.deathCause === "core-detonation" ? "The Core Sample detonated" : "Hull destroyed";
    text(ctx, cause, 640, 195, PAL.text2, 20, "center");
    this.summaryBox();
    if (g.mode === "standard" && g.hasSave) this.menuList([["CONTINUE FROM SAVE", "end:continue"], ["MENU", "end:menu"]], 520);
    else this.menuList([["PLAY AGAIN", "end:again"], ["MENU", "end:menu"]], 520);
  }

  summaryBox() {
    const ctx = this.ctx; const g = this.game;
    const x = 390, y = 250, w = 500, h = 210;
    roundRect(ctx, x, y, w, h, 10); ctx.fillStyle = PAL.panel; ctx.fill(); ctx.strokeStyle = "#2c343e"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
    const rows: Array<[string, string]> = [
      ["Deepest depth", `${Math.round(g.deepestDepthMeters)} m`],
      ["Credits earned", `${g.creditsEarned}`],
      ["Time", `${this.fmtTime(g.elapsed)}`],
      ["Mode", g.mode],
      ["Rocket components", `${g.installed.length} / 5`],
    ];
    let yy = y + 44;
    for (const [k, v] of rows) { text(ctx, k, x + 30, yy, PAL.text2, 17); text(ctx, v, x + w - 30, yy, PAL.text, 17, "right", true); yy += 32; }
  }

  fmtTime(s: number) { const m = Math.floor(s / 60), sec = Math.floor(s % 60); return `${m}:${sec.toString().padStart(2, "0")}`; }

  backButton(action: string, label = "BACK") {
    const ctx = this.ctx;
    button(ctx, this.regions, 60, 640, 160, 44, label, action, { color: PAL.text2 });
  }

  wrap(s: string, x: number, y: number, w: number, lh: number, color: string, size: number) {
    const ctx = this.ctx; ctx.font = `${size}px monospace`;
    const words = s.split(" "); let line = ""; let yy = y;
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > w && line) { text(ctx, line, x, yy, color, size); line = word; yy += lh; }
      else line = test;
    }
    if (line) text(ctx, line, x, yy, color, size);
    return yy;
  }

  // ---------------- panels (imported) ----------------
  renderPanel() { require_panels(this); }

  // ---------------- debug overlay ----------------
  debugOverlay() {
    const ctx = this.ctx; const s = snapshot(this.game);
    const lines = [
      `screen=${s.screen} panel=${s.panel} auto=${s.autoStep}`,
      `mode=${s.mode} size=${s.worldSize} simT=${s.simTime.toFixed(2)}`,
      `miner x=${s.miner.x.toFixed(1)} y=${s.miner.y.toFixed(1)} vx=${s.miner.vx.toFixed(0)} vy=${s.miner.vy.toFixed(0)}`,
      `state=${s.miner.state} facing=${s.miner.facing} grounded=${s.miner.grounded} col=${s.miner.col} row=${s.miner.row}`,
      `fuel=${s.miner.fuel.toFixed(1)}/${s.miner.maxFuel} hull=${s.miner.hull.toFixed(1)}/${s.miner.maxHull} overload=${s.miner.overloaded}`,
      `credits=${s.credits} depth=${s.depthMeters}m deepest=${s.deepestDepthMeters}m`,
      `cargo=${s.cargo.slotsUsed}/${s.cargo.slotCap} ${s.cargo.loadKg.toFixed(0)}kg lift=${s.cargo.liftLimitKg}`,
      `drill=${s.miner.drilling ? `${s.miner.drilling.dir}@${s.miner.drilling.col},${s.miner.drilling.row} ${(s.miner.drilling.progress * 100).toFixed(0)}%` : "-"}`,
      `tiers f${s.tiers.fuel} d${s.tiers.drill} c${s.tiers.cargo} h${s.tiers.hull} j${s.tiers.jetpack} r${s.tiers.radiator} s${s.tiers.scanner}`,
      `satchel R${s.satchel.resonite} C${s.satchel.cryenite} core=${s.satchel.coreSample} coreTimer=${s.coreTimer === null ? "-" : s.coreTimer.toFixed(1)}`,
      `scanner lock=${s.scanner.locked} target=${s.scanner.target} dist=${s.scanner.distanceTiles}`,
    ];
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.72)"; ctx.fillRect(8, 64, 460, lines.length * 16 + 12);
    ctx.strokeStyle = "#2c8"; ctx.strokeRect(8, 64, 460, lines.length * 16 + 12);
    ctx.fillStyle = "#8affda"; ctx.font = "12px monospace"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    let y = 80; for (const l of lines) { ctx.fillText(l, 16, y); y += 16; }
    ctx.restore();
  }
}

// Panels are attached from panels.ts to avoid one giant file.
let panelsRenderer: ((r: Renderer) => void) | null = null;
export function registerPanels(fn: (r: Renderer) => void) { panelsRenderer = fn; }
function require_panels(r: Renderer) { if (panelsRenderer) panelsRenderer(r); }
