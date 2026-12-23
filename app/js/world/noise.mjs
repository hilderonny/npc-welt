// Value noise with integers only (result 0..65535), deterministic on every platform.
import { hash32 } from '../core/rng.mjs';

const ONE = 65536;

// Smoothing 3t² − 2t³ in fixed point (t in 0..65535)
function fade(t) {
  // All intermediate values < 2^53 → exact
  return Math.trunc((Math.trunc((t * t) / ONE) * (3 * ONE - 2 * t)) / ONE);
}

function lerp(a, b, t) {
  return a + Math.trunc(((b - a) * t) / ONE);
}

// One noise octave: grid spacing `cell` tiles
export function valueNoise(seed, x, y, cell) {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const tx = fade(Math.trunc(((x - gx * cell) * ONE) / cell));
  const ty = fade(Math.trunc(((y - gy * cell) * ONE) / cell));
  const v = (ix, iy) => hash32(seed, ix, iy) & 0xffff;
  const top = lerp(v(gx, gy), v(gx + 1, gy), tx);
  const bottom = lerp(v(gx, gy + 1), v(gx + 1, gy + 1), tx);
  return lerp(top, bottom, ty);
}

// Several octaves, coarse → fine, weights halve
export function fractalNoise(seed, x, y, cell, octaves) {
  let sum = 0;
  let weight = 0;
  for (let o = 0, w = 1 << (octaves - 1); o < octaves; o++, w >>= 1) {
    sum += valueNoise(hash32(seed, o), x, y, Math.max(1, cell >> o)) * w;
    weight += w;
  }
  return Math.trunc(sum / weight);
}
