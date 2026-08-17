// audio.ts — Web Audio playback of produced WAVs. Loops for drill/thrust/music,
// one-shots for events. No autostart before user interaction; mute toggle.
import { WAV_URLS } from "./assets";

export class Audio {
  ctx: AudioContext | null = null;
  buffers: Record<string, AudioBuffer> = {};
  master: GainNode | null = null;
  muted = false;
  private loops: Record<string, { src: AudioBufferSourceNode; gain: GainNode } | null> = {};
  private started = false;
  private lastCoreBeep = 0;

  async init() {
    // decode all buffers up-front from an offline context if possible; lazy ctx on first play
  }

  ensureCtx() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  async decodeAll() {
    this.ensureCtx();
    await Promise.all(Object.entries(WAV_URLS).map(async ([k, url]) => {
      try {
        const res = await fetch(url);
        const buf = await res.arrayBuffer();
        this.buffers[k] = await this.ctx!.decodeAudioData(buf);
      } catch { /* ignore */ }
    }));
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }

  play(name: string, vol = 1) {
    if (!this.ctx || !this.buffers[name] || this.muted) return;
    this.ensureCtx();
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g); g.connect(this.master!);
    src.start();
  }

  startLoop(name: string, vol = 1) {
    if (!this.ctx || !this.buffers[name] || this.loops[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g); g.connect(this.master!);
    src.start();
    this.loops[name] = { src, gain: g };
  }
  stopLoop(name: string) {
    const l = this.loops[name];
    if (l) { try { l.src.stop(); } catch {} this.loops[name] = null; }
  }
  setLoopVol(name: string, v: number) {
    const l = this.loops[name];
    if (l) l.gain.gain.value = v;
  }

  // music
  startMusic() {
    if (this.started) return;
    this.started = true;
    this.startLoop("music-descent", 0.5);
  }
  stopMusic() { this.stopLoop("music-descent"); this.started = false; }

  coreBeep(secondsLeft: number, now: number) {
    // escalating cadence
    const interval = secondsLeft < 10 ? 0.3 : secondsLeft < 30 ? 0.6 : 1.0;
    if (now - this.lastCoreBeep >= interval) { this.lastCoreBeep = now; this.play("alarm-core", 0.7); }
  }
}
