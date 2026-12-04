// Weltgenerator: erzeugt Chunks aus Startwert + Koordinaten. Gleiche Eingaben → exakt gleiche
// Inhalte (nur Ganzzahlen, eigener Hash). Konfigurierte Überschreibungen kommen später dazu.
import { hash32 } from '../core/rng.mjs';
import { fractalNoise } from './noise.mjs';

export const CHUNK_SIZE = 64;

// Reihenfolge = gespeicherte Ids, nur hinten anfügen (sonst Schema-Version erhöhen)
export const GROUND = ['water', 'grass', 'dirt', 'stone', 'sand'];
export const OBJECTS = [
  null,
  'tree_oak',
  'tree_autumn',
  'tree_round',
  'tree_pine',
  'tree_pine_dark',
];
export const BIOMES = ['ocean', 'beach', 'meadow', 'forest', 'desert', 'mountains'];

const G = Object.fromEntries(GROUND.map((n, i) => [n, i]));
const O = Object.fromEntries(OBJECTS.map((n, i) => [n, i]));

// Biom einer Kachel aus Höhe und Feuchte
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

const BIOME_TILES = {
  ocean: { ground: G.water, trees: [], density: 0 },
  beach: { ground: G.sand, trees: [], density: 0 },
  meadow: { ground: G.grass, trees: [O.tree_oak, O.tree_round, O.tree_autumn], density: 3 },
  forest: { ground: G.grass, trees: [O.tree_pine, O.tree_pine_dark, O.tree_oak], density: 40 },
  desert: { ground: G.sand, trees: [], density: 0 },
  mountains: { ground: G.stone, trees: [O.tree_pine_dark], density: 2 },
};

export function generateChunk(seed, cx, cy) {
  const ground = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
  const objects = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
  const treeSeed = hash32(seed, 303);
  for (let ty = 0; ty < CHUNK_SIZE; ty++) {
    for (let tx = 0; tx < CHUNK_SIZE; tx++) {
      const x = cx * CHUNK_SIZE + tx;
      const y = cy * CHUNK_SIZE + ty;
      const tiles = BIOME_TILES[biomeAt(seed, x, y)];
      const i = ty * CHUNK_SIZE + tx;
      ground[i] = tiles.ground;
      const roll = hash32(treeSeed, x, y);
      if (tiles.density && roll % 100 < tiles.density) {
        objects[i] = tiles.trees[(roll >>> 8) % tiles.trees.length];
      }
    }
  }
  return { cx, cy, ground, objects };
}

// Für die globale Zoomstufe: ein Biom je Chunk (Chunkmitte), ohne den Chunk zu erzeugen
export function chunkBiome(seed, cx, cy) {
  const half = CHUNK_SIZE >> 1;
  return biomeAt(seed, cx * CHUNK_SIZE + half, cy * CHUNK_SIZE + half);
}
