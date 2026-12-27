// World map (global level): one chunk = one tile. Pure logic, no DOM. Positions of items are map
// pixels (16 per chunk).
import { hash32 } from '../core/rng.mjs';
import { CHUNK_SIZE } from '../world/tiles.mjs';
import { autoLayer, visibleLayers } from './autotile.mjs';
import { byFoot } from './scene.mjs';

const T = 16;
const [TREES, PINES, JITTER] = [911, 912, 913];
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

// Tiles of a chunk from bottom to top; biomeAt(cx, cy) → name of the biome
export function mapLayers(biomeAt, cx, cy) {
  const biome = biomeAt(cx, cy);
  const is = (names) => (dx, dy) => names.includes(biomeAt(cx + dx, cy + dy));
  const trees = biome !== 'forest' && hash32(TREES, cx, cy) % 100 < 30;
  const layers = [{ tile: trees ? 'm_grass1' : 'm_grass0' }];
  if (['beach', 'desert', 'ocean'].includes(biome))
    layers.push(autoLayer('sand', is(['beach', 'desert', 'ocean'])));
  if (biome === 'ocean') layers.push(autoLayer('water', is(['ocean'])));
  if (biome === 'forest') {
    const kind = hash32(PINES, cx >> 1, cy >> 1) % 100 < 35 ? 'm_forest1' : 'm_forest';
    const dense = SIDES.every(([dx, dy]) => is(['forest'])(dx, dy));
    // The edge of a forest is open, the grass shows through
    layers.push(dense ? { tile: kind } : { tile: `${kind}e`, over: true });
  }
  return visibleLayers(layers);
}

// Villages at their real position, from north to south
export function villageItems(sites) {
  return sites
    .map((s) => {
      const x = Math.round((s.x / CHUNK_SIZE) * T);
      const y = Math.round((s.y / CHUNK_SIZE) * T);
      return { tile: 'm_village', name: s.name, x: x - T, y: y - T, foot: y + 11 };
    })
    .sort(byFoot);
}

// Villages and, on every second chunk, mountains, sorted by foot line
export function mapItems(biomeAt, sites, area) {
  const villages = villageItems(sites);
  const items = [...villages];
  for (let cy = area.y0; cy <= area.y1; cy++)
    for (let cx = area.x0; cx <= area.x1; cx++) {
      if (((cx + cy) & 1) === 0 || biomeAt(cx, cy) !== 'mountains') continue;
      const x = cx * T - 8;
      const y = cy * T - 14 + (hash32(JITTER, cx, cy) % 3);
      if (villages.some((v) => Math.abs(v.x - x) < 24 && Math.abs(v.y - y) < 24)) continue;
      items.push({ tile: 'm_mountain', x, y, foot: cy * T + 8 });
    }
  return items.sort(byFoot);
}

// Names that do not cover each other; boxes { x, y, w, h } with x = centre, in order of priority
export function freeLabels(boxes) {
  const free = [];
  for (const b of boxes) {
    const covered = free.some(
      (f) => Math.abs(f.x - b.x) < (f.w + b.w) / 2 && Math.abs(f.y - b.y) < (f.h + b.h) / 2,
    );
    if (!covered) free.push(b);
  }
  return free;
}
