// World generator: creates chunks from seed + coordinates. Same input → exactly the same content
// (integers only, own hash). Villages come from village.mjs and are stamped in.
import { hash32 } from '../core/rng.mjs';
import { BIOMES, biomeAt } from './biome.mjs';
import { CHUNK_SIZE, GROUND, KEEP, OBJECTS } from './tiles.mjs';
import { REGION_CHUNKS, villageLayout } from './village.mjs';

export { BIOMES, CHUNK_SIZE, GROUND, OBJECTS, biomeAt };

const G = Object.fromEntries(GROUND.map((n, i) => [n, i]));
const O = Object.fromEntries(OBJECTS.map((n, i) => [n, i]));

const BIOME_TILES = {
  ocean: { ground: G.water, trees: [], density: 0 },
  beach: { ground: G.sand, trees: [], density: 0 },
  meadow: { ground: G.grass, trees: [O.tree_oak, O.tree_round, O.tree_autumn], density: 3 },
  forest: { ground: G.grass, trees: [O.tree_pine, O.tree_pine_dark, O.tree_oak], density: 40 },
  desert: { ground: G.sand, trees: [], density: 0 },
  mountains: { ground: G.stone, trees: [O.tree_pine_dark], density: 2 },
};

// villageAt(rx, ry) returns the village of a region (or null); World passes a cached version
export function generateChunk(seed, cx, cy, villageAt = (rx, ry) => villageLayout(seed, rx, ry)) {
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
  const village = villageAt(Math.floor(cx / REGION_CHUNKS), Math.floor(cy / REGION_CHUNKS));
  if (village) stampVillage(village, cx, cy, ground, objects);
  return { cx, cy, ground, objects, village: village ? village.id : null };
}

// Copies the part of the village grid that lies in this chunk
function stampVillage(v, cx, cy, ground, objects) {
  const ox = cx * CHUNK_SIZE;
  const oy = cy * CHUNK_SIZE;
  for (let ly = 0; ly < v.size; ly++) {
    const ty = v.y0 + ly - oy;
    if (ty < 0 || ty >= CHUNK_SIZE) continue;
    for (let lx = 0; lx < v.size; lx++) {
      const tx = v.x0 + lx - ox;
      if (tx < 0 || tx >= CHUNK_SIZE) continue;
      const src = ly * v.size + lx;
      const dst = ty * CHUNK_SIZE + tx;
      if (v.ground[src] !== KEEP) ground[dst] = v.ground[src];
      if (v.objects[src] !== KEEP) objects[dst] = v.objects[src];
    }
  }
}

// For the global zoom level: one biome per chunk (its centre) without generating the chunk
export function chunkBiome(seed, cx, cy) {
  const half = CHUNK_SIZE >> 1;
  return biomeAt(seed, cx * CHUNK_SIZE + half, cy * CHUNK_SIZE + half);
}
