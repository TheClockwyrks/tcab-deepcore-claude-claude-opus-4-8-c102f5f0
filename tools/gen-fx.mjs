// gen-fx.mjs — particle systems authored with particle-2d, played live in-game via
// @test-cabinet/particle-runtime. Landed under assets/fx/*.json.
//
// Conventions (particle-2d is planar, field is y-up; the canvas player flips y so
// field +y renders UP on screen): every system is authored around the FIELD CENTER,
// and the game composites each system so the field center sits at the spawn point.
// dirY>0 flows up on screen; gravity>0 pulls down on screen (default gravityDir).
import { makeParticleSystem, ASSETS } from "./artlib.mjs";
import { join } from "node:path";

const fx = (name, spec) => makeParticleSystem(join(ASSETS, `fx/${name}.json`), spec);

export function genFx() {
  // Gas seep: subtle pale-green wisp rising. Field 80x120, center (40,60).
  fx("gas-seep", {
    width: 80, height: 120, durationMs: 1600, fps: 30, loop: true, seed: 11,
    emitters: [{
      name: "wisp", shape: "box", x: 40, y: 40, sizeX: 44, sizeY: 6, rate: 5,
      lifetime: 1300, lifetimeSpread: 300, speed: 26, speedSpread: 10, dirX: 0, dirY: 1, coneAngle: 22,
      particle: { sizeCurve: "ease-out", sizeFrom: 0.5, sizeTo: 1.4, opacityCurve: "ease-in-out", opacityFrom: 0.0, opacityTo: 0.0, color: "#cdeeaa@0,#9ad24a@0.4,#6a9a2a@1" },
    }],
    forces: { drag: 0.6, turbulence: "6,0.05", wind: "0,6" },
  });

  // Drill debris: spray of chips DOWN/outward off the bit + rising dust.
  fx("drill-debris", {
    width: 90, height: 90, durationMs: 500, fps: 30, loop: true, seed: 12,
    emitters: [{
      name: "chips", shape: "disc", x: 45, y: 45, radius: 3, rate: 42,
      lifetime: 420, lifetimeSpread: 160, speed: 150, speedSpread: 80, dirX: 0, dirY: -1, coneAngle: 120,
      particle: { sizeCurve: "linear", sizeFrom: 1.1, sizeTo: 0.2, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#c9a27a@0,#8a6a44@0.6,#3a2c1f@1" },
    }, {
      name: "dust", shape: "disc", x: 45, y: 45, radius: 4, rate: 16,
      lifetime: 560, speed: 40, speedSpread: 20, dirX: 0, dirY: 0.5, coneAngle: 180,
      particle: { sizeCurve: "ease-out", sizeFrom: 0.6, sizeTo: 1.8, opacityCurve: "ease-out", opacityFrom: 0.55, opacityTo: 0, color: "#b09878@0,#6a5a44@1" },
    }],
    forces: { gravity: 260, drag: 1.2 },
  });

  // Jetpack exhaust: downward plume + sparks under the jetpack.
  fx("jet-exhaust", {
    width: 90, height: 130, durationMs: 600, fps: 30, loop: true, seed: 13,
    emitters: [{
      name: "plume", shape: "edge", x: 45, y: 90, sizeX: 12, rate: 60,
      lifetime: 420, lifetimeSpread: 120, speed: 220, speedSpread: 60, dirX: 0, dirY: -1, coneAngle: 16,
      particle: { sizeCurve: "ease-out", sizeFrom: 1.3, sizeTo: 0.3, opacityCurve: "ease-out", opacityFrom: 0.95, opacityTo: 0, color: "#fff2d6@0,#ffd23a@0.3,#ffa63a@0.7,#7a1e0c@1" },
    }, {
      name: "sparks", shape: "point", x: 45, y: 88, rate: 22,
      lifetime: 520, speed: 300, speedSpread: 120, dirX: 0, dirY: -1, coneAngle: 40,
      particle: { sizeCurve: "linear", sizeFrom: 0.7, sizeTo: 0.1, opacityCurve: "linear", opacityFrom: 1, opacityTo: 0, color: "#ffd23a@0,#ff8a3a@1" },
    }],
    forces: { gravity: 120, drag: 0.7 },
  });

  // Ore sparkle: brief bright glint burst.
  fx("ore-sparkle", {
    width: 80, height: 80, durationMs: 600, fps: 30, loop: false, seed: 14,
    emitters: [{
      name: "glint", shape: "disc", x: 40, y: 40, radius: 6, burst: 18, at: 0,
      lifetime: 460, lifetimeSpread: 140, speed: 90, speedSpread: 50, dirX: 0, dirY: 0, coneAngle: 360,
      particle: { sizeCurve: "ease-out", sizeFrom: 1.2, sizeTo: 0.1, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#ffffff@0,#ffe6a0@0.4,#c9a24a@1", stretch: 1.5 },
    }],
    forces: { drag: 2.2 },
  });

  // Material shimmer: richer, ringed prize shimmer.
  fx("material-shimmer", {
    width: 100, height: 100, durationMs: 900, fps: 30, loop: false, seed: 15,
    emitters: [{
      name: "ring", shape: "disc", x: 50, y: 50, radius: 4, burst: 28, at: 0,
      lifetime: 700, lifetimeSpread: 150, speed: 70, speedSpread: 20, dirX: 0, dirY: 0, coneAngle: 360,
      particle: { sizeCurve: "ease-out", sizeFrom: 0.8, sizeTo: 0.1, opacityCurve: "ease-in-out", opacityFrom: 1, opacityTo: 0, color: "#ffffff@0,#8affda@0.4,#4ad0ff@1" },
    }, {
      name: "core", shape: "point", x: 50, y: 50, burst: 12, at: 0,
      lifetime: 500, speed: 20, speedSpread: 10, dirX: 0, dirY: 1, coneAngle: 90,
      particle: { sizeCurve: "ease-out", sizeFrom: 1.6, sizeTo: 0.2, opacityFrom: 0.9, opacityTo: 0, color: "#e0ffff@0,#4ad0ff@1" },
    }],
    forces: { drag: 1.6, radial: 30 },
  });

  // Gas explosion: hard flash + shockwave ring + shell + debris.
  fx("gas-explosion", {
    width: 260, height: 260, durationMs: 900, fps: 30, loop: false, seed: 16,
    emitters: [{
      name: "flash", shape: "point", x: 130, y: 130, burst: 1, at: 0,
      lifetime: 180, speed: 0, dirX: 0, dirY: 0,
      particle: { sizeCurve: "ease-out", sizeFrom: 9, sizeTo: 14, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#ffffff@0,#eaffd0@1" },
    }, {
      name: "ring", shape: "disc", x: 130, y: 130, radius: 6, burst: 46, at: 0,
      lifetime: 460, lifetimeSpread: 80, speed: 420, speedSpread: 60, dirX: 0, dirY: 0, coneAngle: 360,
      particle: { sizeCurve: "linear", sizeFrom: 1.6, sizeTo: 0.2, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#ffffff@0,#c8ff7a@0.3,#9ad24a@0.7,#3a5510@1", stretch: 1.4 },
    }, {
      name: "shell", shape: "disc", x: 130, y: 130, radius: 10, burst: 40, at: 20,
      lifetime: 620, lifetimeSpread: 160, speed: 200, speedSpread: 100, dirX: 0, dirY: 0, coneAngle: 360,
      particle: { sizeCurve: "ease-out", sizeFrom: 2.2, sizeTo: 0.6, opacityCurve: "ease-out", opacityFrom: 0.9, opacityTo: 0, color: "#d8f0a0@0,#7a9a2a@0.6,#20240a@1" },
    }, {
      name: "debris", shape: "disc", x: 130, y: 130, radius: 8, burst: 30, at: 10,
      lifetime: 800, lifetimeSpread: 200, speed: 320, speedSpread: 140, dirX: 0, dirY: 0.3, coneAngle: 360,
      particle: { sizeCurve: "linear", sizeFrom: 1.2, sizeTo: 0.3, opacityCurve: "linear", opacityFrom: 1, opacityTo: 0, color: "#8a6a44@0,#3a2c1f@1" },
    }],
    forces: { gravity: 380, drag: 1.4 },
  });

  // Lava embers: sizzle of embers + smoke at contact.
  fx("lava-embers", {
    width: 90, height: 100, durationMs: 700, fps: 30, loop: true, seed: 17,
    emitters: [{
      name: "embers", shape: "disc", x: 45, y: 45, radius: 6, rate: 30,
      lifetime: 640, lifetimeSpread: 160, speed: 150, speedSpread: 70, dirX: 0, dirY: 1, coneAngle: 60,
      particle: { sizeCurve: "linear", sizeFrom: 1, sizeTo: 0.1, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#fff2d6@0,#ffd23a@0.3,#ff5220@0.8,#7a1e0c@1" },
    }, {
      name: "smoke", shape: "disc", x: 45, y: 47, radius: 8, rate: 10,
      lifetime: 900, speed: 40, speedSpread: 20, dirX: 0, dirY: 1, coneAngle: 40,
      particle: { sizeCurve: "ease-out", sizeFrom: 0.8, sizeTo: 2.4, opacityCurve: "ease-out", opacityFrom: 0.5, opacityTo: 0, color: "#3a2c26@0,#141014@1" },
    }],
    forces: { gravity: 220, drag: 0.9, turbulence: "20,0.08" },
  });

  // Impact dust: puff on hard landing (spreads sideways/up along the floor).
  fx("impact-dust", {
    width: 140, height: 80, durationMs: 700, fps: 30, loop: false, seed: 18,
    emitters: [{
      name: "puff", shape: "edge", x: 70, y: 40, sizeX: 30, burst: 26, at: 0,
      lifetime: 620, lifetimeSpread: 160, speed: 160, speedSpread: 80, dirX: 0, dirY: 0.2, coneAngle: 170,
      particle: { sizeCurve: "ease-out", sizeFrom: 0.8, sizeTo: 2.2, opacityCurve: "ease-out", opacityFrom: 0.8, opacityTo: 0, color: "#b09878@0,#6a5a44@0.6,#2c2620@1" },
    }],
    forces: { gravity: 120, drag: 1.8 },
  });

  // Core extraction: ominous pulse of energy off the core.
  fx("core-extract", {
    width: 160, height: 160, durationMs: 1200, fps: 30, loop: false, seed: 19,
    emitters: [{
      name: "pulse", shape: "disc", x: 80, y: 80, radius: 6, burst: 40, at: 0,
      lifetime: 1000, lifetimeSpread: 200, speed: 120, speedSpread: 30, dirX: 0, dirY: 0, coneAngle: 360,
      particle: { sizeCurve: "ease-out", sizeFrom: 1.8, sizeTo: 0.2, opacityCurve: "ease-in-out", opacityFrom: 1, opacityTo: 0, color: "#ffffff@0,#ffd23a@0.3,#ff5220@0.7,#7a1e0c@1", stretch: 1.3 },
    }, {
      name: "swirl", shape: "disc", x: 80, y: 80, radius: 30, rate: 30,
      lifetime: 800, speed: 20, dirX: 0, dirY: 0, coneAngle: 360,
      particle: { sizeCurve: "linear", sizeFrom: 0.8, sizeTo: 0.1, opacityFrom: 0.8, opacityTo: 0, color: "#ff8a3a@0,#ff4a2a@1" },
    }],
    forces: { drag: 1.0, vortex: 120 },
  });

  // Core detonation: huge violent explosion, larger than gas.
  fx("core-detonation", {
    width: 420, height: 420, durationMs: 1400, fps: 30, loop: false, seed: 20,
    emitters: [{
      name: "flash", shape: "point", x: 210, y: 210, burst: 1, at: 0,
      lifetime: 260, speed: 0, dirX: 0, dirY: 0,
      particle: { sizeCurve: "ease-out", sizeFrom: 16, sizeTo: 26, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#ffffff@0,#ffe6c0@1" },
    }, {
      name: "ring", shape: "disc", x: 210, y: 210, radius: 8, burst: 70, at: 0,
      lifetime: 700, lifetimeSpread: 120, speed: 620, speedSpread: 90, dirX: 0, dirY: 0, coneAngle: 360,
      particle: { sizeCurve: "linear", sizeFrom: 2.2, sizeTo: 0.3, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#ffffff@0,#ffd23a@0.25,#ff5220@0.6,#3a1512@1", stretch: 1.6 },
    }, {
      name: "fire", shape: "disc", x: 210, y: 210, radius: 14, burst: 60, at: 20,
      lifetime: 1000, lifetimeSpread: 260, speed: 320, speedSpread: 160, dirX: 0, dirY: 0, coneAngle: 360,
      particle: { sizeCurve: "ease-out", sizeFrom: 3.2, sizeTo: 0.8, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#ffd23a@0,#ff5220@0.5,#7a1e0c@1" },
    }, {
      name: "debris", shape: "disc", x: 210, y: 210, radius: 10, burst: 44, at: 10,
      lifetime: 1200, lifetimeSpread: 300, speed: 480, speedSpread: 200, dirX: 0, dirY: 0.2, coneAngle: 360,
      particle: { sizeCurve: "linear", sizeFrom: 1.6, sizeTo: 0.3, opacityFrom: 1, opacityTo: 0, color: "#5a3020@0,#20120a@1" },
    }],
    forces: { gravity: 300, drag: 1.1 },
  });

  // Launch exhaust: roaring column of exhaust + smoke under the rocket (downward).
  fx("launch-exhaust", {
    width: 200, height: 300, durationMs: 2200, fps: 30, loop: true, seed: 21,
    emitters: [{
      name: "column", shape: "edge", x: 100, y: 240, sizeX: 26, rate: 120,
      lifetime: 900, lifetimeSpread: 220, speed: 340, speedSpread: 90, dirX: 0, dirY: -1, coneAngle: 22,
      particle: { sizeCurve: "ease-out", sizeFrom: 1.6, sizeTo: 0.4, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#fff2d6@0,#ffd23a@0.25,#ffa63a@0.6,#7a1e0c@1" },
    }, {
      name: "smoke", shape: "edge", x: 100, y: 220, sizeX: 40, rate: 70,
      lifetime: 1600, lifetimeSpread: 400, speed: 150, speedSpread: 80, dirX: 0, dirY: -1, coneAngle: 90,
      particle: { sizeCurve: "ease-out", sizeFrom: 1.2, sizeTo: 3.6, opacityCurve: "ease-out", opacityFrom: 0.7, opacityTo: 0, color: "#c8c0b0@0,#6a6258@0.5,#26221c@1" },
    }],
    forces: { drag: 0.6, turbulence: "40,0.04" },
  });

  // Death burst: suit venting + debris.
  fx("death-burst", {
    width: 160, height: 160, durationMs: 900, fps: 30, loop: false, seed: 22,
    emitters: [{
      name: "vent", shape: "disc", x: 80, y: 80, radius: 6, burst: 30, at: 0,
      lifetime: 600, lifetimeSpread: 150, speed: 260, speedSpread: 120, dirX: 0, dirY: 0, coneAngle: 360,
      particle: { sizeCurve: "linear", sizeFrom: 1.2, sizeTo: 0.2, opacityCurve: "ease-out", opacityFrom: 1, opacityTo: 0, color: "#fff2d6@0,#46d6e6@0.5,#20242c@1", stretch: 1.4 },
    }, {
      name: "debris", shape: "disc", x: 80, y: 80, radius: 5, burst: 22, at: 0,
      lifetime: 800, lifetimeSpread: 200, speed: 220, speedSpread: 120, dirX: 0, dirY: 0.3, coneAngle: 360,
      particle: { sizeCurve: "linear", sizeFrom: 1, sizeTo: 0.3, opacityFrom: 1, opacityTo: 0, color: "#d9a066@0,#5a3d22@1" },
    }],
    forces: { gravity: 340, drag: 1.2 },
  });

  console.log("fx systems done");
}
