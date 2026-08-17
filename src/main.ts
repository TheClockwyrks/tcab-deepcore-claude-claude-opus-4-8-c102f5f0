import "./render/panels";
import { Game } from "./sim/game";
import { Renderer } from "./render/renderer";
import { Particles } from "./particles";
import { Audio } from "./audio";
import { Input } from "./input";
import { loadImages } from "./assets";
import { installDebug } from "./debug";
import { DT, TILE, COLS, MINER_W, MINER_H, VIEW_W, VIEW_H, STATUS_H } from "./sim/constants";
import { Kind } from "./sim/types";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

const game = new Game();
const particles = new Particles();
const audio = new Audio();
const renderer = new Renderer(ctx, game, particles);

let audioReady = false;
const onInteract = () => {
  audio.ensureCtx();
  if (!audioReady) { audioReady = true; audio.decodeAll(); }
};
const input = new Input(game, renderer, audio, onInteract);
installDebug(game, input);

// ---- canvas sizing (fit + center, preserve 16:9) ----
function resize() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.round(1280 * scale)}px`;
  canvas.style.height = `${Math.round(720 * scale)}px`;
}
window.addEventListener("resize", resize);
resize();

function toLogical(e: { clientX: number; clientY: number }) {
  const rect = canvas.getBoundingClientRect();
  return { x: ((e.clientX - rect.left) / rect.width) * 1280, y: ((e.clientY - rect.top) / rect.height) * 720 };
}
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  input.keyDown(e.code);
});
window.addEventListener("keyup", (e) => input.keyUp(e.code));
canvas.addEventListener("mousedown", (e) => { const p = toLogical(e); input.click(p.x, p.y); });
canvas.addEventListener("mousemove", (e) => { const p = toLogical(e); input.move(p.x, p.y); });

// ---- fx / audio orchestration ----
let seepTimer = 0;
let seepIdx = 0;
let lowFuelTimer = 0;

function orchestrate(now: number) {
  // drain one-shot fx/sfx from the sim
  for (const f of game.pendingFx) particles.spawn(f.name, f.x, f.y);
  game.pendingFx.length = 0;
  for (const s of game.pendingSfx) audio.play(s);
  game.pendingSfx.length = 0;

  if (game.screen !== "in-mine" && game.screen !== "victory") {
    audio.stopLoop("drill"); audio.stopLoop("thrust");
    return;
  }

  // continuous particles + loops
  const drilling = game.mstate === "drill-down" || game.mstate === "drill-side";
  const thrusting = game.mstate === "jetpack";
  if (drilling && game.drilling) {
    const dir = game.drilling.dir;
    const bx = dir === "down" ? game.minerCenterX : game.minerCenterX + (dir === "right" ? MINER_W / 2 : -MINER_W / 2);
    const by = dir === "down" ? game.my + MINER_H : game.minerCenterY;
    particles.emit("drill-debris", bx, by, 0.06, now);
    audio.startLoop("drill", 0.5);
  } else audio.stopLoop("drill");
  if (thrusting) {
    particles.emit("jet-exhaust", game.minerCenterX, game.my + MINER_H, 0.045, now);
    audio.startLoop("thrust", 0.4);
  } else audio.stopLoop("thrust");

  // gas seep round-robin over on-screen pockets
  seepTimer -= DT;
  if (seepTimer <= 0 && game.world) {
    seepTimer = 0.55;
    const pockets: Array<[number, number]> = [];
    const c0 = Math.max(0, Math.floor(game.camX / TILE)), c1 = Math.min(COLS - 1, Math.ceil((game.camX + VIEW_W) / TILE));
    const r0 = Math.max(1, Math.floor(game.camY / TILE)), r1 = Math.min(game.world.rows - 1, Math.ceil((game.camY + VIEW_H) / TILE));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (game.world.kind[r * COLS + c] === Kind.Gas) pockets.push([c, r]);
    if (pockets.length) {
      const [c, r] = pockets[seepIdx % pockets.length]; seepIdx++;
      particles.spawn("gas-seep", c * TILE + TILE / 2, r * TILE + TILE / 2 - 20);
    }
  }

  // low-fuel alarm
  if (game.underground && game.fuel / game.maxFuel() < 0.2 && game.fuel > 0) {
    lowFuelTimer -= DT;
    if (lowFuelTimer <= 0) { lowFuelTimer = 1.4; audio.play("alarm-fuel", 0.5); }
  }
  // core timer beep
  if (game.coreTimer !== null) audio.coreBeep(game.coreTimer, now);
}

// ---- main loop ----
let acc = 0;
let last = performance.now();
function frame(t: number) {
  let dt = (t - last) / 1000;
  last = t;
  if (dt > 0.25) dt = 0.25;
  const now = t / 1000;

  if (game.autoStep) {
    acc += dt;
    let steps = 0;
    while (acc >= DT && steps < 8) { game.tick(); orchestrate(now); acc -= DT; steps++; }
  } else {
    // manual-step mode: still orchestrate fx/audio for what the driver produced
    orchestrate(now);
  }

  particles.update(dt);
  renderer.render();
  requestAnimationFrame(frame);
}

loadImages().then(() => {
  game.reset();
  game.autoStep = true;
  requestAnimationFrame(frame);
});
