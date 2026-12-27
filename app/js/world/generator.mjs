// World generator: creates chunks from seed + coordinates. Same input → exactly the same content
// (integers only, own hash). Villages come from village.mjs and are stamped in.
import { BIOMES, biomeAt } from './biome.mjs';
import { CHUNK_SIZE, GROUND, KEEP, OBJECTS } from './tiles.mjs';
import { natureAt } from './nature.mjs';
import { REGION_CHUNKS, villageLayout } from './village.mjs';

export { BIOMES, CHUNK_SIZE, GROUND, OBJECTS, biomeAt };

// villageAt(rx, ry) returns the village of a region (or null); World passes a cached version
export function generateChunk(seed, cx, cy, villageAt = (rx, ry) => villageLayout(seed, rx, ry)) {
  const ground = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
  const objects = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
  const wild = []; // indices of wild food plants
  for (let ty = 0; ty < CHUNK_SIZE; ty++) {
    for (let tx = 0; tx < CHUNK_SIZE; tx++) {
      const i = ty * CHUNK_SIZE + tx;
      const n = natureAt(seed, cx * CHUNK_SIZE + tx, cy * CHUNK_SIZE + ty);
      ground[i] = n.ground;
      objects[i] = n.object;
      if (n.wild) wild.push(i);
    }
  }
  const village = villageAt(Math.floor(cx / REGION_CHUNKS), Math.floor(cy / REGION_CHUNKS));
  if (village) {
    // A village brings its own plants, counted for its residents
    for (const i of wild)
      if (
        inVillage(
          village,
          cx * CHUNK_SIZE + (i % CHUNK_SIZE),
          cy * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE),
        )
      )
        objects[i] = 0;
    stampVillage(village, cx, cy, ground, objects);
  }
  return { cx, cy, ground, objects, village: village ? village.id : null };
}

const inVillage = (v, x, y) => x >= v.x0 && y >= v.y0 && x < v.x0 + v.size && y < v.y0 + v.size;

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
