// Aussehen einer Figur aus Schichten des Kenney-Charaktersatzes, deterministisch aus dem Startwert.
import { Rng } from '../core/rng.mjs';

export const LAYER_ORDER = ['body', 'legs', 'torso', 'hair', 'hat'];

// catalog = tiles.json → characterLayers; Ergebnis: Zellen [Spalte, Zeile] je Schicht
export function appearanceFromSeed(seed, catalog) {
  const rng = new Rng(seed);
  const look = {};
  for (const layer of LAYER_ORDER) {
    const optional = layer === 'hat' || layer === 'hair';
    const chance = layer === 'hat' ? 4 : 8; // von 10
    if (optional && rng.int(10) >= chance) continue;
    look[layer] = rng.pick(catalog[layer]);
  }
  return look;
}
