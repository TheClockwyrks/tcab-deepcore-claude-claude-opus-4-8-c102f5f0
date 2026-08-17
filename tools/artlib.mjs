// artlib.mjs — helpers that author the on-PATH asset tools' operation logs and
// invoke the real `draw` / `draw-sheet` / `particle-2d` / `sfx-synth` / `music`
// binaries to rasterize/emit the finished files. Every pixel and sample is produced
// by the tools; this library only assembles their documented operation vocabulary.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, "..");
export const ASSETS = join(ROOT, "assets");
const SCRATCH = join(HERE, ".scratch");

export function ensureDir(p) {
  mkdirSync(p, { recursive: true });
}
function freshScratch() {
  if (existsSync(SCRATCH)) rmSync(SCRATCH, { recursive: true, force: true });
  ensureDir(SCRATCH);
}
freshScratch();

let scratchN = 0;
function scratchDir() {
  const d = join(SCRATCH, `s${scratchN++}`);
  ensureDir(d);
  return d;
}

function run(bin, args, cwd) {
  return execFileSync(bin, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

// ---------- deterministic tiny RNG for procedural texture ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- color helpers ----------
export function hex(r, g, b, a = 255) {
  const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}${h(a)}`;
}
export function parseHex(s) {
  s = s.replace("#", "");
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16), s.length >= 8 ? parseInt(s.slice(6, 8), 16) : 255];
}
export function mix(a, b, t) {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  return hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}
export function shade(c, amt) {
  // amt in [-1,1]; negative darkens, positive lightens
  const [r, g, b, a] = parseHex(c);
  const t = amt < 0 ? 0 : 255;
  const k = Math.abs(amt);
  return hex(r + (t - r) * k, g + (t - g) * k, b + (t - b) * k, a);
}
export function withAlpha(c, a) {
  const [r, g, b] = parseHex(c);
  return hex(r, g, b, a);
}

// ---------- op-log painter (draw / draw-sheet vocabulary) ----------
export class Painter {
  constructor() {
    this.ops = [];
  }
  bg(color) { this.ops.push({ op: "fill_background", color }); return this; }
  rect(x, y, width, height, color) { this.ops.push({ op: "fill_rect", x: r(x), y: r(y), width: r(width), height: r(height), color }); return this; }
  strokeRect(x, y, width, height, color) { this.ops.push({ op: "stroke_rect", x: r(x), y: r(y), width: r(width), height: r(height), color }); return this; }
  circle(cx, cy, rad, color) { this.ops.push({ op: "fill_circle", cx: r(cx), cy: r(cy), r: r(rad), color }); return this; }
  strokeCircle(cx, cy, rad, color) { this.ops.push({ op: "stroke_circle", cx: r(cx), cy: r(cy), r: r(rad), color }); return this; }
  line(x0, y0, x1, y1, color) { this.ops.push({ op: "line", x0: r(x0), y0: r(y0), x1: r(x1), y1: r(y1), color }); return this; }
  px(x, y, color) { this.ops.push({ op: "set_pixel", x: r(x), y: r(y), color }); return this; }
  mirror(axisX) { this.ops.push({ op: "mirror_horizontal", axis_x: r(axisX) }); return this; }
  // filled polygon-ish helpers built from primitives
  dot(x, y, color) { this.ops.push({ op: "fill_rect", x: r(x), y: r(y), width: 1, height: 1, color }); return this; }
}
function r(n) { return Math.round(n); }

// Render an op array to a PNG via the real `draw` binary.
export function renderSprite(outPath, width, height, painter, background = "transparent") {
  const d = scratchDir();
  const acts = join(d, "acts.json");
  writeFileSync(acts, JSON.stringify(painter.ops));
  ensureDir(dirname(outPath));
  run("draw", ["render", "--actions", acts, "--out", outPath, "--width", String(width), "--height", String(height), "--background", background], d);
  return outPath;
}

// ---------- particle-2d ----------
// spec: { width, height, durationMs, fps, loop, forces:{...}, emitters:[{name,shape,...,particle:{...},forces:{...}}] }
export function makeParticleSystem(outPath, spec) {
  const d = scratchDir();
  const cfg = {
    width: spec.width,
    height: spec.height,
    duration_ms: spec.durationMs,
    fps: spec.fps ?? 30,
    seed: spec.seed ?? 1,
    log: "log.json",
    preview: "prev.gif",
    system: "system.json",
  };
  writeFileSync(join(d, "particle-2d.config.json"), JSON.stringify(cfg));
  const P = (args) => run("particle-2d", args, d);
  P(["init"]);
  for (const e of spec.emitters) {
    const a = ["add-emitter", "--name", e.name, "--shape", e.shape, "--x", String(e.x), "--y", String(e.y), "--lifetime", String(e.lifetime), "--speed", String(e.speed)];
    if (e.radius != null) a.push("--radius", String(e.radius));
    if (e.sizeX != null) a.push("--size-x", String(e.sizeX));
    if (e.sizeY != null) a.push("--size-y", String(e.sizeY));
    if (e.rate != null) a.push("--rate", String(e.rate));
    if (e.burst != null) a.push("--burst", String(e.burst));
    if (e.at != null) a.push("--at", String(e.at));
    if (e.lifetimeSpread != null) a.push("--lifetime-spread", String(e.lifetimeSpread));
    if (e.speedSpread != null) a.push("--speed-spread", String(e.speedSpread));
    if (e.dirX != null) a.push("--dir-x", String(e.dirX));
    if (e.dirY != null) a.push("--dir-y", String(e.dirY));
    if (e.coneAngle != null) a.push("--cone-angle", String(e.coneAngle));
    if (e.seed != null) a.push("--seed", String(e.seed));
    P(a);
    if (e.particle) {
      const p = e.particle;
      const pa = ["set-particle", "--emitter", e.name];
      if (p.sizeCurve) pa.push("--size-curve", p.sizeCurve);
      if (p.sizeFrom != null) pa.push("--size-from", String(p.sizeFrom));
      if (p.sizeTo != null) pa.push("--size-to", String(p.sizeTo));
      if (p.opacityCurve) pa.push("--opacity-curve", p.opacityCurve);
      if (p.opacityFrom != null) pa.push("--opacity-from", String(p.opacityFrom));
      if (p.opacityTo != null) pa.push("--opacity-to", String(p.opacityTo));
      if (p.color) pa.push("--color-gradient", p.color);
      if (p.rotation != null) pa.push("--rotation", String(p.rotation));
      if (p.stretch != null) pa.push("--stretch", String(p.stretch));
      P(pa);
    }
    if (e.forces) applyForces(P, e.name, e.forces);
  }
  if (spec.forces) applyForces(P, null, spec.forces);
  P(["set-timeline", "--loop", spec.loop ? "true" : "false"]);
  P(["render"]);
  ensureDir(dirname(outPath));
  execFileSync("cp", [join(d, "system.json"), outPath]);
  return outPath;
}
function applyForces(P, emitter, f) {
  const a = ["set-forces"];
  if (emitter) a.push("--emitter", emitter);
  if (f.gravity != null) a.push("--gravity", String(f.gravity));
  if (f.gravityDir) a.push("--gravity-dir", f.gravityDir);
  if (f.drag != null) a.push("--drag", String(f.drag));
  if (f.radial != null) a.push("--radial", String(f.radial));
  if (f.vortex != null) a.push("--vortex", String(f.vortex));
  if (f.turbulence) a.push("--turbulence", f.turbulence);
  if (f.wind) a.push("--wind", f.wind);
  P(a);
}

// ---------- sfx-synth ----------
export function makeSfx(outPath, spec) {
  const d = scratchDir();
  const cfg = {
    sample_rate: 44100,
    channels: "mono",
    max_duration_ms: spec.maxMs ?? 2000,
    seed: spec.seed ?? 7,
    log: "log.json",
    preview: "prev.png",
    wav: "out.wav",
  };
  writeFileSync(join(d, "sfx-synth.config.json"), JSON.stringify(cfg));
  const S = (args) => run("sfx-synth", args, d);
  S(["init"]);
  for (const v of spec.voices) {
    const a = ["add-voice", "--name", v.name, "--wave", v.wave, "--freq", String(v.freq), "--gain", String(v.gain ?? 0.5)];
    if (v.pan != null) a.push("--pan", String(v.pan));
    if (v.start != null) a.push("--start", String(v.start));
    if (v.dur != null) a.push("--dur", String(v.dur));
    S(a);
    if (v.env) {
      const e = v.env;
      const ea = ["set-envelope", "--voice", v.name];
      if (e.name) ea.push("--env", e.name);
      if (e.attack != null) ea.push("--attack", String(e.attack));
      if (e.decay != null) ea.push("--decay", String(e.decay));
      if (e.sustain != null) ea.push("--sustain", String(e.sustain));
      if (e.release != null) ea.push("--release", String(e.release));
      S(ea);
    }
    if (v.slideTo != null) S(["set-pitch", "--voice", v.name, "--slide-to", String(v.slideTo), "--over", String(v.slideOver ?? v.dur ?? 200)]);
    if (v.vibrato) S(["add-vibrato", "--voice", v.name, "--rate", String(v.vibrato.rate), "--depth", String(v.vibrato.depth)]);
    if (v.fm) S(["add-fm", "--voice", v.name, "--modulator", String(v.fm.modulator), "--index", String(v.fm.index)]);
    if (v.filter) {
      const fa = ["add-filter", "--voice", v.name, "--type", v.filter.type ?? "lowpass", "--cutoff", String(v.filter.cutoff)];
      if (v.filter.sweepTo != null) fa.push("--sweep-to", String(v.filter.sweepTo));
      S(fa);
    }
    if (v.drive != null) S(["add-distortion", "--voice", v.name, "--drive", String(v.drive)]);
    if (v.bitcrush) S(["add-bitcrush", "--voice", v.name, "--bits", String(v.bitcrush.bits), "--rate", String(v.bitcrush.rate ?? 8000)]);
    if (v.ringmod != null) S(["add-ringmod", "--voice", v.name, "--freq", String(v.ringmod)]);
  }
  for (const fx of spec.bus ?? []) {
    if (fx.reverb) S(["add-reverb", "--bus", "master", "--size", String(fx.reverb.size ?? 0.6), "--mix", String(fx.reverb.mix ?? 0.25)]);
    if (fx.delay) S(["add-delay", "--bus", "master", "--time", String(fx.delay.time), "--feedback", String(fx.delay.feedback ?? 0.35), "--mix", String(fx.delay.mix ?? 0.3)]);
    if (fx.compressor) S(["add-compressor", "--bus", "master", "--threshold", String(fx.compressor.threshold ?? -12), "--ratio", String(fx.compressor.ratio ?? 4)]);
    if (fx.drive != null) S(["add-distortion", "--bus", "master", "--drive", String(fx.drive)]);
  }
  S(["render"]);
  ensureDir(dirname(outPath));
  execFileSync("cp", [join(d, "out.wav"), outPath]);
  return outPath;
}

// ---------- music ----------
export function makeMusic(outWav, outMid, spec) {
  const d = scratchDir();
  const cfg = {
    sample_rate: 44100,
    channels: "mono",
    max_duration_ms: spec.maxMs ?? 32000,
    seed: spec.seed ?? 5,
    bank: spec.bank ?? "default",
    log: "log.json",
    preview: "prev.png",
    wav: "out.wav",
    mid: "out.mid",
  };
  writeFileSync(join(d, "music.config.json"), JSON.stringify(cfg));
  const M = (args) => run("music", args, d);
  M(["init"]);
  M(["set-tempo", "--bpm", String(spec.bpm ?? 70)]);
  for (const t of spec.tracks) {
    M(["define-track", "--name", t.name, "--instrument", t.instrument]);
    if (t.fx) {
      const fa = ["set-track-fx", "--track", t.name];
      if (t.fx.gain != null) fa.push("--gain", String(t.fx.gain));
      if (t.fx.pan != null) fa.push("--pan", String(t.fx.pan));
      if (t.fx.reverb != null) fa.push("--reverb", String(t.fx.reverb));
      if (t.fx.env) fa.push("--env", t.fx.env);
      M(fa);
    }
    for (const n of t.notes) {
      M(["add-note", "--track", t.name, "--pitch", String(n.p), "--t", String(n.t), "--dur", String(n.d), "--velocity", String(n.v ?? 80)]);
    }
  }
  M(["render"]);
  ensureDir(dirname(outWav));
  execFileSync("cp", [join(d, "out.wav"), outWav]);
  if (outMid) execFileSync("cp", [join(d, "out.mid"), outMid]);
  return outWav;
}

export function cleanup() {
  if (existsSync(SCRATCH)) rmSync(SCRATCH, { recursive: true, force: true });
}
