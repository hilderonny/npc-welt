// Biomes from two noise maps (height, moisture). Separate file, used by generator and villages.
import { hash32 } from '../core/rng.mjs';
import { fractalNoise } from './noise.mjs';

export const BIOMES = ['ocean', 'beach', 'meadow', 'forest', 'desert', 'mountains'];

// Biome of a tile from height and moisture
export function biomeAt(seed, x, y) {
  const height = fractalNoise(hash32(seed, 101), x, y, 2048, 8);
  if (height < 26000) return 'ocean';
  if (height < 28500) return 'beach';
  if (height > 46000) return 'mountains';
  const moisture = fractalNoise(hash32(seed, 202), x, y, 3072, 6);
  if (moisture < 25000) return 'desert';
  if (moisture > 37000) return 'forest';
  return 'meadow';
}
