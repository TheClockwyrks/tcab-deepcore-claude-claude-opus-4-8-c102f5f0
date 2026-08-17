// rng.ts — a small seedable PRNG so mine generation and gameplay randomness are
// reproducible for the debug/automation surface.
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = (seed >>> 0) || 1;
  }
  next(): number {
    // mulberry32
    let a = (this.s = (this.s + 0x6d2b79f5) | 0);
    a = Math.imul(a ^ (a >>> 15), 1 | a);
    a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
  range(lo: number, hi: number): number {
    return lo + this.next() * (hi - lo);
  }
  pick<T>(arr: T[]): T {
    return arr[this.int(arr.length)];
  }
}

// A stable hash for choosing tile variants per cell (not part of the sim RNG stream).
export function hash2(col: number, row: number): number {
  let h = (col * 374761393 + row * 668265263) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
