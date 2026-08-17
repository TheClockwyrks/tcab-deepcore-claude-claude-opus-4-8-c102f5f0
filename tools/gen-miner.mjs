// gen-miner.mjs — the animated prospector, drawn facing east (+x). The game mirrors
// it to face west. One PNG per frame, produced by the `draw` renderer, grouped by
// state under assets/miner/<state>/. A shared core keeps the silhouette consistent.
import { Painter, renderSprite, withAlpha, mix, shade, ASSETS } from "./artlib.mjs";
import { join } from "node:path";

const C = {
  suit: "#d9a066", suitDark: "#9c6430", suitLite: "#f0c890",
  helmet: "#2b303a", helmetLite: "#3f4652",
  visor: "#ffcf9a", visorHot: "#fff2d6",
  jet: "#4c5360", jetDark: "#31363d", jetLite: "#69707c",
  boot: "#5a3d22", bootDark: "#3c2814",
  drill: "#9aa2ad", drillDark: "#5f6570", bit: "#c6ccd6",
  pack: "#3a1512",
};

// The consistent core: back jetpack (west side), torso, helmet with lamp visor (east).
function drawCore(P, dx, dy, o = {}) {
  const visor = o.visor ?? C.visor;
  const lean = o.lean ?? 0; // forward lean in px (positive = east)
  const sx = (x) => x + dx;
  const sy = (y) => y + dy;
  // ---- jetpack on the back (west/left) ----
  P.rect(sx(20), sy(30), 10, 20, C.jetDark);
  P.rect(sx(21), sy(31), 8, 17, C.jet);
  P.rect(sx(22), sy(32), 3, 14, C.jetLite);
  P.rect(sx(20), sy(29), 10, 3, shade(C.jet, -0.3));
  // twin nozzles
  P.rect(sx(21), sy(49), 3, 4, C.jetDark);
  P.rect(sx(26), sy(49), 3, 4, C.jetDark);
  // ---- legs handled by caller ----
  // ---- torso (suit) ----
  P.rect(sx(30 + lean), sy(31), 16, 22, C.suitDark);
  P.rect(sx(31 + lean), sy(32), 14, 20, C.suit);
  P.rect(sx(32 + lean), sy(33), 5, 18, C.suitLite);
  // chest plate + control light
  P.rect(sx(38 + lean), sy(36), 6, 8, shade(C.suit, -0.25));
  P.rect(sx(39 + lean), sy(37), 2, 2, "#46d6e6");
  // belt
  P.rect(sx(31 + lean), sy(50), 14, 3, C.bootDark);
  // ---- shoulder / pack straps ----
  P.rect(sx(29 + lean), sy(32), 3, 14, C.pack);
  // ---- helmet ----
  P.circle(sx(40 + lean), sy(24), 11, C.helmetLite);
  P.circle(sx(40 + lean), sy(24), 10, C.helmet);
  P.rect(sx(31 + lean), sy(22), 18, 6, C.helmet); // neck seal region trim
  P.circle(sx(40 + lean), sy(24), 10, C.helmet);
  // visor facing east
  P.rect(sx(43 + lean), sy(20), 6, 9, shade(visor, -0.1));
  P.rect(sx(44 + lean), sy(21), 5, 7, visor);
  P.rect(sx(46 + lean), sy(22), 2, 3, C.visorHot);
  // lamp glow cast forward
  if (o.lamp !== false) {
    P.circle(sx(50 + lean), sy(24), 4, withAlpha(visor, 70));
    P.circle(sx(53 + lean), sy(24), 6, withAlpha(visor, 30));
  }
  // helmet top light + antenna
  P.rect(sx(37 + lean), sy(15), 6, 3, C.helmetLite);
  P.line(sx(34 + lean), sy(16), sx(31 + lean), sy(10), C.jetDark);
  P.rect(sx(30 + lean), sy(9), 2, 2, "#ff5a52");
}

function leg(P, dx, dy, x, kneeShift, footShift, color = C.boot) {
  const sx = (v) => v + dx, sy = (v) => v + dy;
  P.rect(sx(x), sy(52), 5, 8, shade(color, -0.1));
  P.rect(sx(x + kneeShift), sy(58), 5, 7, color);
  P.rect(sx(x + kneeShift + footShift), sy(64), 8, 4, C.bootDark); // boot
}

// drill held in the east arm, angle: 'down' | 'side' | 'rest'
function arm(P, dx, dy, mode, shake = 0, lean = 0) {
  const sx = (v) => v + dx + shake, sy = (v) => v + dy;
  const shoulderX = 45 + lean, shoulderY = 35;
  if (mode === "side") {
    // arm extends east, drill pointing east
    P.rect(sx(shoulderX), sy(shoulderY), 10, 5, C.suitDark);
    P.rect(sx(shoulderX + 1), sy(shoulderY), 9, 4, C.suit);
    // drill body
    P.rect(sx(shoulderX + 9), sy(shoulderY - 2), 12, 9, C.drillDark);
    P.rect(sx(shoulderX + 10), sy(shoulderY - 1), 10, 7, C.drill);
    // bit pointing east
    P.rect(sx(shoulderX + 21), sy(shoulderY + 1), 8, 3, C.bit);
    P.line(sx(shoulderX + 29), sy(shoulderY + 2), sx(shoulderX + 33), sy(shoulderY + 2), C.drillDark);
  } else if (mode === "down") {
    // arm angles down, drill pointing down in front
    P.rect(sx(shoulderX - 1), sy(shoulderY), 6, 10, C.suitDark);
    P.rect(sx(shoulderX), sy(shoulderY), 5, 9, C.suit);
    P.rect(sx(shoulderX - 2), sy(shoulderY + 9), 9, 12, C.drillDark);
    P.rect(sx(shoulderX - 1), sy(shoulderY + 10), 7, 10, C.drill);
    // bit pointing down
    P.rect(sx(shoulderX + 0), sy(shoulderY + 21), 3, 8, C.bit);
    P.line(sx(shoulderX + 1), sy(shoulderY + 29), sx(shoulderX + 1), sy(shoulderY + 33), C.drillDark);
  } else if (mode === "up") {
    // arms up / thrusting: drill tucked
    P.rect(sx(shoulderX - 2), sy(shoulderY - 4), 6, 8, C.suitDark);
    P.rect(sx(shoulderX - 1), sy(shoulderY - 4), 5, 7, C.suit);
    P.rect(sx(shoulderX + 2), sy(shoulderY - 6), 8, 8, C.drillDark);
    P.rect(sx(shoulderX + 3), sy(shoulderY - 5), 6, 6, C.drill);
  } else if (mode === "trail") {
    // falling: arm trails up-east
    P.rect(sx(shoulderX), sy(shoulderY - 6), 5, 9, C.suit);
    P.rect(sx(shoulderX + 3), sy(shoulderY - 12), 8, 8, C.drillDark);
    P.rect(sx(shoulderX + 4), sy(shoulderY - 11), 6, 6, C.drill);
    P.rect(sx(shoulderX + 5), sy(shoulderY - 16), 3, 6, C.bit);
  } else {
    // rest / idle: drill held at side pointing down-east
    P.rect(sx(shoulderX), sy(shoulderY), 6, 8, C.suit);
    P.rect(sx(shoulderX + 4), sy(shoulderY + 6), 8, 10, C.drillDark);
    P.rect(sx(shoulderX + 5), sy(shoulderY + 7), 6, 8, C.drill);
    P.rect(sx(shoulderX + 6), sy(shoulderY + 16), 3, 6, C.bit);
  }
}

function flame(P, dx, dy, amt) {
  if (amt <= 0) return;
  const sx = (v) => v + dx, sy = (v) => v + dy;
  const len = 6 + amt * 16;
  for (const nx of [22.5, 27.5]) {
    P.circle(sx(nx), sy(54 + len * 0.4), 3 + amt * 2, withAlpha("#ffa63a", 200));
    P.rect(sx(nx - 2), sy(53), 4, len, withAlpha("#ffa63a", 180));
    P.rect(sx(nx - 1), sy(53), 2, len * 0.7, withAlpha("#ffd23a", 220));
    P.circle(sx(nx), sy(53 + len), 2, withAlpha("#fff2d6", 230));
    // sparks
    P.rect(sx(nx - 3), sy(53 + len * 0.8), 1, 1, "#ffd23a");
    P.rect(sx(nx + 3), sy(53 + len * 0.6), 1, 1, "#ffa63a");
  }
}

function frame(state, i, build) {
  const P = new Painter();
  build(P);
  renderSprite(join(ASSETS, `miner/${state}/f${i}.png`), 80, 80, P, "transparent");
}

export function genMiner() {
  // ---- idle: gentle breathing bob + lamp flicker ----
  const idleBob = [0, -1, -1, 0];
  const idleVisor = [C.visor, C.visorHot, C.visor, shade(C.visor, -0.08)];
  for (let i = 0; i < 4; i++) {
    frame("idle", i, (P) => {
      const dy = idleBob[i];
      leg(P, 0, dy, 32, 0, 0);
      leg(P, 0, dy, 40, 0, 1);
      drawCore(P, 0, dy, { visor: idleVisor[i] });
      arm(P, 0, dy, "rest");
    });
  }

  // ---- walk: 6 frames, legs alternate, drill swings ----
  const gait = [
    { front: 3, frontFoot: 2, back: -3, backFoot: -1, bob: 0 },
    { front: 5, frontFoot: 3, back: -2, backFoot: 0, bob: -1 },
    { front: 2, frontFoot: 1, back: -4, backFoot: -2, bob: 0 },
    { front: -3, frontFoot: -1, back: 3, backFoot: 2, bob: 0 },
    { front: -2, frontFoot: 0, back: 5, backFoot: 3, bob: -1 },
    { front: -4, frontFoot: -2, back: 2, backFoot: 1, bob: 0 },
  ];
  for (let i = 0; i < 6; i++) {
    const g = gait[i];
    frame("walk", i, (P) => {
      const dy = g.bob;
      leg(P, 0, dy, 32, g.back, g.backFoot, shade(C.boot, -0.12));
      leg(P, 0, dy, 40, g.front, g.frontFoot);
      drawCore(P, 0, dy, {});
      arm(P, 0, dy, "rest", g.front * 0.3);
    });
  }

  // ---- drill-down: 4 frames, body shake, bit biting floor ----
  for (let i = 0; i < 4; i++) {
    const shake = [0, 1, -1, 0][i];
    frame("drill-down", i, (P) => {
      leg(P, shake, 0, 32, 0, 0);
      leg(P, shake, 0, 40, 0, 1);
      drawCore(P, shake, 0, {});
      arm(P, shake, 0, "down", 0);
      // impact sparks at bit
      const sx = 46 + shake;
      P.circle(sx, 70, 2 + (i % 2), withAlpha("#ffd23a", 160 + i * 20));
      P.rect(sx - 4, 68, 1, 1, "#fff2d6");
      P.rect(sx + 4, 69, 1, 1, "#ffa63a");
    });
  }

  // ---- drill-side: 4 frames, drill biting wall east ----
  for (let i = 0; i < 4; i++) {
    const shake = [0, 1, 2, 0][i];
    frame("drill-side", i, (P) => {
      leg(P, 0, 0, 32, 0, 0);
      leg(P, 0, 0, 40, 0, 1);
      drawCore(P, 0, 0, { lean: 1 });
      arm(P, 0, 0, "side", shake, 1);
      const bx = 78 + shake;
      P.circle(Math.min(bx, 79), 37, 2 + (i % 2), withAlpha("#ffd23a", 170));
      P.rect(74, 33, 1, 1, "#fff2d6");
    });
  }

  // ---- jetpack: 4 frames, flame flicker, body lifted ----
  const flick = [0.6, 1.0, 0.75, 1.0];
  for (let i = 0; i < 4; i++) {
    frame("jetpack", i, (P) => {
      const dy = -1;
      flame(P, 0, dy, flick[i]);
      leg(P, 0, dy, 33, 2, 1); // legs tucked back
      leg(P, 0, dy, 40, 3, 2);
      drawCore(P, 0, dy, {});
      arm(P, 0, dy, "up");
    });
  }

  // ---- fall: 3 frames, limbs trailing ----
  for (let i = 0; i < 3; i++) {
    frame("fall", i, (P) => {
      const wob = [0, 1, -1][i];
      // legs trailing up-behind
      leg(P, wob, 0, 32, -3, -2, shade(C.boot, -0.1));
      leg(P, wob, 0, 39, -4, -2);
      drawCore(P, wob, 0, { lean: -1 });
      arm(P, wob, 0, "trail");
    });
  }

  // ---- hurt: 3 frames, recoil + red flash ----
  for (let i = 0; i < 3; i++) {
    frame("hurt", i, (P) => {
      const back = [-2, -3, -1][i];
      leg(P, back, 0, 31, -2, -1);
      leg(P, back, 0, 41, 3, 2);
      drawCore(P, back, 0, { lean: -2, visor: "#ff5a52" });
      arm(P, back, 0, "trail");
      // impact spark marks around the head, kept light so the flinch still reads
      const flash = i === 0 ? 150 : 70;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + i;
        P.rect(40 + back + Math.cos(a) * 18, 30 + Math.sin(a) * 16, 2, 2, withAlpha("#ff5a52", flash));
      }
      P.strokeCircle(40 + back, 32, 22, withAlpha("#ff5a52", i === 0 ? 70 : 30));
    });
  }

  // ---- fuel-out: 2 frames, slumped powerless ----
  for (let i = 0; i < 2; i++) {
    frame("fuel-out", i, (P) => {
      const dy = 4 + i;
      // slumped: knees bent, head forward-down
      P.rect(30, 58 + i, 6, 8, C.bootDark);
      P.rect(44, 58 + i, 6, 8, C.bootDark);
      // jetpack dead (dark)
      P.rect(20, 34 + dy, 10, 18, C.jetDark);
      P.rect(22, 36 + dy, 5, 12, shade(C.jet, -0.3));
      // torso hunched
      P.rect(30, 36 + dy, 16, 20, C.suitDark);
      P.rect(31, 37 + dy, 13, 17, shade(C.suit, -0.15));
      // head down
      P.circle(44, 34 + dy, 10, C.helmet);
      P.rect(46, 32 + dy, 5, 7, shade(C.visor, -0.5)); // dim visor
      // limp arm + drill down
      P.rect(46, 44 + dy, 6, 10, shade(C.suit, -0.2));
      P.rect(48, 52 + dy, 7, 9, C.drillDark);
      // little "z" / no-power flicker mark
      if (i === 0) P.rect(30, 30 + dy, 2, 2, withAlpha("#5d6b7a", 200));
    });
  }

  console.log("miner frames done");
}
