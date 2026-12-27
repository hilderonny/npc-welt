// Look of a figure as one cell per layer, deterministic from the seed. The cells are ids: which
// colours and shapes they stand for is decided by render/figure.mjs. Saves contain them.
import { Rng } from '../core/rng.mjs';

export const LAYER_ORDER = ['body', 'legs', 'torso', 'hair', 'hat'];

// catalog = tiles.json → characterLayers; result: cells [column, row] per layer
export function appearanceFromSeed(seed, catalog) {
  const rng = new Rng(seed);
  const look = {};
  for (const layer of LAYER_ORDER) {
    const optional = layer === 'hat' || layer === 'hair';
    const chance = layer === 'hat' ? 4 : 8; // out of 10
    if (optional && rng.int(10) >= chance) continue;
    look[layer] = rng.pick(catalog[layer]);
  }
  return look;
}
