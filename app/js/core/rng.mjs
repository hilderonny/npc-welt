// Deterministic randomness: 32-bit integer arithmetic only, so that every platform produces exactly
// the same values. Never use Math.random() for world or simulation.

// Hash over any number of integers (e.g. seed + coordinates) → uint32
export function hash32(...values) {
  let h = 0x811c9dc5;
  for (const v of values) {
    h = Math.imul(h ^ (v | 0), 0x01000193);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12;
    h = Math.imul(h, 0x297a2d39);
    h ^= h >>> 15;
  }
  return h >>> 0;
}

// Word → uint32 (for named seeds, e.g. "npc:Alma")
export function hashString(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return hash32(h);
}

// Random generator sfc32 with storable state (for the save)
export class Rng {
  constructor(seed) {
    this.s = [hash32(seed, 1), hash32(seed, 2), hash32(seed, 3), hash32(seed, 4)];
    for (let i = 0; i < 12; i++) this.nextUint();
  }

  static fromState(state) {
    const rng = Object.create(Rng.prototype);
    rng.s = state.map((v) => v >>> 0);
    return rng;
  }

  state() {
    return [...this.s];
  }

  nextUint() {
    let [a, b, c, d] = this.s;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    this.s = [a >>> 0, b >>> 0, c >>> 0, d >>> 0];
    return t >>> 0;
  }

  // Integer in [0, n)
  int(n) {
    return this.nextUint() % n;
  }

  pick(list) {
    return list[this.int(list.length)];
  }
}
