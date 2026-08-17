// gen-audio.mjs — sound effects (sfx-synth) and the descent music bed (music),
// rendered to WAV under assets/audio/.
import { makeSfx, makeMusic, ASSETS } from "./artlib.mjs";
import { join } from "node:path";

const sfx = (name, spec) => makeSfx(join(ASSETS, `audio/${name}.wav`), spec);

export function genAudio() {
  // Drill loop — grinding while digging. Short, meant to be looped in-game.
  sfx("drill", {
    maxMs: 400, seed: 31,
    voices: [
      { name: "grind", wave: "saw", freq: 90, gain: 0.32, start: 0, dur: 400, env: { attack: 6, decay: 40, sustain: 0.8, release: 40 }, filter: { type: "lowpass", cutoff: 1400, sweepTo: 900 }, drive: 0.3 },
      { name: "buzz", wave: "square", freq: 62, gain: 0.18, start: 0, dur: 400, env: { attack: 4, decay: 30, sustain: 0.7, release: 30 }, bitcrush: { bits: 6, rate: 9000 } },
      { name: "hiss", wave: "noise", freq: 800, gain: 0.14, start: 0, dur: 400, env: { attack: 4, decay: 20, sustain: 0.6, release: 40 }, filter: { type: "bandpass", cutoff: 2600 } },
    ],
    bus: [{ compressor: { threshold: -14, ratio: 4 } }],
  });

  // Jetpack thrust loop — a burner.
  sfx("thrust", {
    maxMs: 500, seed: 32,
    voices: [
      { name: "roar", wave: "noise", freq: 500, gain: 0.28, start: 0, dur: 500, env: { attack: 20, decay: 60, sustain: 0.85, release: 60 }, filter: { type: "lowpass", cutoff: 900, sweepTo: 1300 } },
      { name: "body", wave: "triangle", freq: 120, gain: 0.16, start: 0, dur: 500, env: { attack: 20, decay: 40, sustain: 0.8, release: 60 } },
    ],
    bus: [{ reverb: { size: 0.3, mix: 0.15 } }],
  });

  // Ore pickup blip.
  sfx("pickup", {
    maxMs: 320, seed: 33,
    voices: [
      { name: "blip", wave: "sine", freq: 660, gain: 0.5, start: 0, dur: 180, env: { name: "pluck" }, slideTo: 1040, slideOver: 150 },
      { name: "spark", wave: "triangle", freq: 1320, gain: 0.2, start: 20, dur: 120, env: { name: "pluck" } },
    ],
  });

  // Material chime — richer, for a Resonite/Cryenite find.
  sfx("material", {
    maxMs: 1400, seed: 34,
    voices: [
      { name: "bell1", wave: "sine", freq: 523, gain: 0.4, start: 0, dur: 900, env: { attack: 4, decay: 400, sustain: 0.2, release: 400 }, fm: { modulator: 3.5, index: 4 } },
      { name: "bell2", wave: "sine", freq: 784, gain: 0.3, start: 60, dur: 900, env: { attack: 4, decay: 400, sustain: 0.2, release: 400 }, fm: { modulator: 2.0, index: 3 } },
      { name: "shimmer", wave: "triangle", freq: 1568, gain: 0.16, start: 120, dur: 700, env: { name: "swell" }, vibrato: { rate: 6, depth: 0.3 } },
    ],
    bus: [{ reverb: { size: 0.8, mix: 0.4 } }],
  });

  // Gas explosion.
  sfx("explosion", {
    maxMs: 1200, seed: 35,
    voices: [
      { name: "boom", wave: "sine", freq: 120, gain: 0.6, start: 0, dur: 500, env: { name: "punch" }, slideTo: 40, slideOver: 400 },
      { name: "blast", wave: "noise", freq: 400, gain: 0.5, start: 0, dur: 700, env: { attack: 2, decay: 300, sustain: 0.1, release: 300 }, filter: { type: "lowpass", cutoff: 2400, sweepTo: 300 }, drive: 0.5 },
      { name: "crack", wave: "noise", freq: 900, gain: 0.3, start: 0, dur: 120, env: { name: "pluck" }, filter: { type: "highpass", cutoff: 1200 } },
    ],
    bus: [{ drive: 0.3, compressor: { threshold: -18, ratio: 6 }, reverb: { size: 0.6, mix: 0.25 } }],
  });

  // Lava sizzle.
  sfx("sizzle", {
    maxMs: 700, seed: 36,
    voices: [
      { name: "hiss", wave: "noise", freq: 3000, gain: 0.3, start: 0, dur: 700, env: { attack: 20, decay: 100, sustain: 0.6, release: 200 }, filter: { type: "bandpass", cutoff: 3200 } },
      { name: "bubble", wave: "sine", freq: 180, gain: 0.14, start: 0, dur: 600, env: { name: "swell" }, vibrato: { rate: 9, depth: 1.2 } },
    ],
  });

  // Impact thud — hard landing.
  sfx("impact", {
    maxMs: 500, seed: 37,
    voices: [
      { name: "thud", wave: "sine", freq: 100, gain: 0.6, start: 0, dur: 260, env: { name: "punch" }, slideTo: 45, slideOver: 220 },
      { name: "dust", wave: "noise", freq: 600, gain: 0.24, start: 0, dur: 240, env: { name: "pluck" }, filter: { type: "lowpass", cutoff: 1400 } },
    ],
    bus: [{ compressor: { threshold: -16, ratio: 5 } }],
  });

  // Purchase / fabricate confirm.
  sfx("confirm", {
    maxMs: 600, seed: 38,
    voices: [
      { name: "n1", wave: "square", freq: 523, gain: 0.28, start: 0, dur: 120, env: { name: "pluck" } },
      { name: "n2", wave: "square", freq: 659, gain: 0.28, start: 90, dur: 120, env: { name: "pluck" } },
      { name: "n3", wave: "square", freq: 880, gain: 0.3, start: 180, dur: 260, env: { name: "pluck" } },
      { name: "sub", wave: "sine", freq: 220, gain: 0.2, start: 180, dur: 220, env: { name: "pluck" } },
    ],
    bus: [{ reverb: { size: 0.4, mix: 0.18 } }],
  });

  // Launch roar.
  sfx("launch", {
    maxMs: 2600, seed: 39,
    voices: [
      { name: "rumble", wave: "noise", freq: 300, gain: 0.5, start: 0, dur: 2500, env: { attack: 200, decay: 400, sustain: 0.8, release: 500 }, filter: { type: "lowpass", cutoff: 500, sweepTo: 1400 }, drive: 0.4 },
      { name: "sub", wave: "sine", freq: 55, gain: 0.4, start: 0, dur: 2500, env: { attack: 300, decay: 400, sustain: 0.7, release: 600 } },
      { name: "whine", wave: "saw", freq: 220, gain: 0.14, start: 200, dur: 2200, env: { name: "swell" }, slideTo: 520, slideOver: 2000 },
    ],
    bus: [{ compressor: { threshold: -20, ratio: 6 }, reverb: { size: 0.7, mix: 0.3 } }],
  });

  // Death cue.
  sfx("death", {
    maxMs: 1600, seed: 40,
    voices: [
      { name: "fall", wave: "saw", freq: 400, gain: 0.34, start: 0, dur: 1200, env: { attack: 6, decay: 500, sustain: 0.3, release: 500 }, slideTo: 70, slideOver: 1100, filter: { type: "lowpass", cutoff: 1800, sweepTo: 300 } },
      { name: "sub", wave: "sine", freq: 90, gain: 0.4, start: 100, dur: 1200, env: { name: "swell" }, slideTo: 40, slideOver: 1000 },
    ],
    bus: [{ reverb: { size: 0.75, mix: 0.35 } }],
  });

  // Low-fuel warning alarm (short, looped in-game).
  sfx("alarm-fuel", {
    maxMs: 500, seed: 41,
    voices: [
      { name: "beep", wave: "square", freq: 880, gain: 0.3, start: 0, dur: 160, env: { name: "gate" } },
      { name: "beep2", wave: "square", freq: 660, gain: 0.24, start: 240, dur: 160, env: { name: "gate" } },
    ],
  });

  // Core-timer countdown beep (single tick, sequenced in-game to escalate).
  sfx("alarm-core", {
    maxMs: 260, seed: 42,
    voices: [
      { name: "tick", wave: "square", freq: 1046, gain: 0.34, start: 0, dur: 120, env: { name: "pluck" } },
      { name: "sub", wave: "sine", freq: 523, gain: 0.16, start: 0, dur: 120, env: { name: "pluck" } },
    ],
  });

  // Menu/UI blip (navigation).
  sfx("ui", {
    maxMs: 160, seed: 43,
    voices: [{ name: "t", wave: "triangle", freq: 720, gain: 0.22, start: 0, dur: 90, env: { name: "pluck" } }],
  });

  // ---- Music: a lonely, industrial descent bed (loops in-game) ----
  // A slow minor drone with sparse plucks. D minor-ish. 8 bars @ 60bpm.
  const bass = [];
  const pad = [];
  const pluck = [];
  const roots = [50, 50, 48, 53]; // D3, D3, C3, F3 (midi)
  for (let bar = 0; bar < 8; bar++) {
    const r = roots[bar % 4];
    bass.push({ p: r - 12, t: bar * 4, d: 4, v: 70 });
    pad.push({ p: r, t: bar * 4, d: 4, v: 46 });
    pad.push({ p: r + 7, t: bar * 4, d: 4, v: 38 });
    pad.push({ p: r + 15, t: bar * 4 + 2, d: 2, v: 30 });
    // sparse melodic plucks
    if (bar % 2 === 0) {
      pluck.push({ p: r + 12, t: bar * 4 + 1, d: 1, v: 54 });
      pluck.push({ p: r + 10, t: bar * 4 + 3, d: 1, v: 44 });
    } else {
      pluck.push({ p: r + 15, t: bar * 4 + 2, d: 1.5, v: 48 });
    }
  }
  makeMusic(join(ASSETS, "audio/music-descent.wav"), join(ASSETS, "audio/music-descent.mid"), {
    maxMs: 34000, bpm: 60, seed: 51, bank: "default",
    tracks: [
      { name: "bass", instrument: "sine", fx: { gain: 0.5, reverb: 0.2 }, notes: bass },
      { name: "pad", instrument: "triangle", fx: { gain: 0.3, reverb: 0.5, pan: -0.1 }, notes: pad },
      { name: "pluck", instrument: "square", fx: { gain: 0.22, reverb: 0.55, pan: 0.2 }, notes: pluck },
    ],
  });

  console.log("audio done");
}
