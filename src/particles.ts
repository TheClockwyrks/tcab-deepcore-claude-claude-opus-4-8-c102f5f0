// particles.ts — plays produced particle systems live via @test-cabinet/particle-runtime.
// Each instance renders onto its own offscreen canvas sized to the system field, which
// the renderer composites at the effect's world position.
import { ParticleCanvasPlayer } from "@test-cabinet/particle-runtime/canvas";
import { FX } from "./assets";

const SMOKE = new Set(["drill-debris", "impact-dust"]);

interface Instance {
  name: string;
  canvas: HTMLCanvasElement;
  player: ParticleCanvasPlayer;
  x: number; y: number; // world center
  fw: number; fh: number;
  age: number; ttl: number;
}

export class Particles {
  instances: Instance[] = [];
  private throttle: Record<string, number> = {};
  private seed = 1234;

  private ttlFor(name: string): number {
    const sys = FX[name];
    const d = (sys?.durationMs ?? 800) / 1000;
    if (sys?.loop) {
      // continuous systems get a short life and are re-spawned by callers while active
      return name === "launch-exhaust" ? 2.4 : 0.5;
    }
    return d + 0.25;
  }

  spawn(name: string, x: number, y: number) {
    const sys = FX[name];
    if (!sys) return;
    const fw = sys.field?.width ?? 100, fh = sys.field?.height ?? 100;
    const canvas = document.createElement("canvas");
    canvas.width = fw; canvas.height = fh;
    const ctx = canvas.getContext("2d")!;
    const player = new ParticleCanvasPlayer(sys, ctx, {
      seed: (this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff),
      composite: SMOKE.has(name) ? "source-over" : "lighter",
      clear: true,
      pixelRadius: Math.max(fw, fh) / 24,
    });
    this.instances.push({ name, canvas, player, x, y, fw, fh, age: 0, ttl: this.ttlFor(name) });
  }

  // throttled continuous emit (drill/jet)
  emit(name: string, x: number, y: number, interval: number, now: number) {
    if ((this.throttle[name] ?? -1) + interval <= now) {
      this.throttle[name] = now;
      this.spawn(name, x, y);
    }
  }

  update(dt: number) {
    for (const it of this.instances) { it.player.update(dt); it.age += dt; }
    this.instances = this.instances.filter((it) => it.age < it.ttl);
  }

  // draw all instances; toScreen maps world->screen
  draw(ctx: CanvasRenderingContext2D, toScreenX: (x: number) => number, toScreenY: (y: number) => number) {
    for (const it of this.instances) {
      const sx = toScreenX(it.x) - it.fw / 2;
      const sy = toScreenY(it.y) - it.fh / 2;
      ctx.drawImage(it.canvas, Math.round(sx), Math.round(sy));
    }
  }

  clear() { this.instances = []; }
}
