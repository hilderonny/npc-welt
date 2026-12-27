// Villages: at most one per region (REGION_CHUNKS × REGION_CHUNKS chunks), deterministic from
// seed + region coordinates. The result is a grid around the village centre that the generator
// stamps into the chunks. Overrides from app/config/villages.json (key = village id).
import { Rng, hash32 } from '../core/rng.mjs';
import { biomeAt } from './biome.mjs';
import { BUSHES, HERBS, treeAt } from './nature.mjs';
import {
  CHUNK_SIZE,
  GROUND,
  KEEP,
  OBJECTS,
  ROOF_STYLES,
  WALL_STYLES,
  isWalkable,
} from './tiles.mjs';

export const REGION_CHUNKS = 3;
export const REGION_SIZE = REGION_CHUNKS * CHUNK_SIZE;
export const VILLAGE_RADIUS = 30; // half the edge length of the village grid
const SIZE = 2 * VILLAGE_RADIUS + 1;
const MARGIN = VILLAGE_RADIUS + 12; // distance of the village centre to the region border
const CHANCE = 75; // percentage of suitable regions that get a village
const ROAD_HALF = 1; // main roads are 3 tiles wide
const PLAZA_HALF = 3;
const PLANT_DISTANCE = 10; // wild food keeps this distance from the village centre

const G = Object.fromEntries(GROUND.map((n, i) => [n, i]));
const O = Object.fromEntries(OBJECTS.map((n, i) => [n, i]));
const GRID9 = ['nw', 'n', 'ne', 'w', 'c', 'e', 'sw', 's', 'se'];

const NAME_START = [
  'Eichen',
  'Moos',
  'Birken',
  'Linden',
  'Tannen',
  'Stein',
  'Mühl',
  'Rosen',
  'Wolfs',
  'Hasel',
  'Bären',
  'Falken',
  'Kalten',
  'Grün',
  'Roth',
  'Weiden',
  'Ahorn',
  'Fuchs',
  'Sonnen',
  'Nebel',
  'Erlen',
  'Buchen',
  'Kirsch',
  'Hirsch',
  'Lerchen',
  'Wiesen',
  'Schwarz',
  'Silber',
];
const NAME_END = [
  'dorf',
  'bach',
  'brunn',
  'feld',
  'hausen',
  'heim',
  'tal',
  'au',
  'berg',
  'wald',
  'stedt',
  'ingen',
  'rode',
  'hof',
  'furt',
  'see',
  'winkel',
  'grund',
];

export const villageId = (rx, ry) => `village:${rx}:${ry}`;
export const regionOf = (tileCoord) => Math.floor(tileCoord / REGION_SIZE);

export function villageName(seed, rx, ry) {
  const h = hash32(seed, 606, rx, ry);
  return NAME_START[h % NAME_START.length] + NAME_END[(h >>> 12) % NAME_END.length];
}

const LAND = new Set(['meadow', 'forest', 'beach', 'desert']);

// Suitable: centre on meadow, forest or desert, whole village area is land without mountains (sampled)
function suitable(seed, x, y) {
  const mid = biomeAt(seed, x, y);
  if (mid === 'beach' || !LAND.has(mid)) return false;
  const r = VILLAGE_RADIUS;
  for (let dy = -r; dy <= r; dy += 10) {
    for (let dx = -r; dx <= r; dx += 10) {
      if (!LAND.has(biomeAt(seed, x + dx, y + dy))) return false;
    }
  }
  return true;
}

// Location of a region's village (cheap, without grid), e.g. for the global view
export function villageSite(seed, rx, ry, overrides = {}) {
  const id = villageId(rx, ry);
  const o = overrides[id] || {};
  if (o.remove) return null;
  const h = hash32(seed, 404, rx, ry);
  const span = REGION_SIZE - 2 * MARGIN;
  if (o.add || h % 100 < CHANCE) {
    for (let k = 0; k < 8; k++) {
      const hk = hash32(h, k);
      const x = rx * REGION_SIZE + MARGIN + (hk % span);
      const y = ry * REGION_SIZE + MARGIN + ((hk >>> 16) % span);
      if (suitable(seed, x, y))
        return { id, rx, ry, x, y, name: o.name || villageName(seed, rx, ry) };
    }
  }
  if (!o.add) return null;
  const half = REGION_SIZE >> 1;
  const x = rx * REGION_SIZE + half;
  const y = ry * REGION_SIZE + half;
  return { id, rx, ry, x, y, name: o.name || villageName(seed, rx, ry) };
}

// Bushes fill the gap between the estimated demand (17 per house and tick) and the fields
// (nourishes / regrows, see sim/food.mjs: crop 25/24, bush 10/3); in the desert 20 % fewer
function bushCount(houses, crops, desert) {
  const n = Math.max(6, Math.ceil(((17 * 24 * houses - 25 * crops) * 3) / 240));
  return desert ? Math.ceil((n * 4) / 5) : n;
}

const AROUND = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
]; // clockwise, so that neighbours in the list touch

// Bushes in groups of 3–7 of one colour, herbs one by one. Bushes block: they only stand where all
// ways stay open. herbs = [min, max] or null
function plantFood({ rng, objects, bushes, herbs, open, room }) {
  const reach = new Uint8Array(SIZE * SIZE); // walkable from the plaza
  const at = (x, y) => y * SIZE + x;
  const start = VILLAGE_RADIUS + PLAZA_HALF;
  const queue = [[start, start]];
  reach[at(start, start)] = 1;
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of AROUND) {
      if (dx && dy) continue;
      const [nx, ny] = [x + dx, y + dy];
      if (!open(nx, ny) || reach[at(nx, ny)]) continue;
      reach[at(nx, ny)] = 1;
      queue.push([nx, ny]);
    }
  }
  const spots = [];
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) if (reach[at(x, y)] && room(x, y)) spots.push([x, y]);
  if (!spots.length) return;

  const sides = (x, y) =>
    AROUND.filter(([dx, dy]) => !(dx && dy) && reach[at(x + dx, y + dy)]).length;
  const isBush = (x, y) => BUSHES.includes(objects[at(x, y)]);
  // Its walkable sides stay connected around it, and no bush beside it loses its last side
  const fits = (x, y) => {
    if (!reach[at(x, y)] || !room(x, y)) return false;
    const ring = AROUND.map(([dx, dy]) => reach[at(x + dx, y + dy)]);
    let runs = 0;
    for (let i = 0; i < 8; i += 2) if (ring[i] && !(ring[i + 1] && ring[(i + 2) % 8])) runs++;
    const closed = ring.every(Boolean);
    if (runs !== 1 && !closed) return false;
    return AROUND.every(
      ([dx, dy]) => (dx && dy) || !isBush(x + dx, y + dy) || sides(x + dx, y + dy) > 1,
    );
  };
  const set = (x, y, id) => {
    objects[at(x, y)] = id;
    reach[at(x, y)] = 0;
  };

  let left = bushes;
  for (let attempt = 0; attempt < 400 && left > 0; attempt++) {
    // Never leave a rest of 1 or 2
    let size = left <= 7 ? left : Math.min(3 + rng.int(5), left - 3);
    size = Math.max(3, size);
    const color = BUSHES[rng.int(BUSHES.length)];
    const [cx, cy] = spots[rng.int(spots.length)];
    if (!fits(cx, cy)) continue;
    const before = objects[at(cx, cy)];
    const group = [[cx, cy, before]];
    set(cx, cy, color);
    for (let k = 0; k < 40 && group.length < size; k++) {
      const [gx, gy] = group[rng.int(group.length)];
      const [dx, dy] = AROUND[rng.int(8)];
      if (!fits(gx + dx, gy + dy)) continue;
      group.push([gx + dx, gy + dy, objects[at(gx + dx, gy + dy)]]);
      set(gx + dx, gy + dy, color);
    }
    if (group.length < 3) {
      for (const [x, y, id] of group) {
        objects[at(x, y)] = id;
        reach[at(x, y)] = 1;
      }
      continue;
    }
    left -= group.length;
  }
  if (!herbs) return;
  left = herbs[0] + rng.int(herbs[1] - herbs[0] + 1);
  for (let attempt = 0; attempt < 400 && left > 0; attempt++) {
    const [x, y] = spots[rng.int(spots.length)];
    if (!reach[at(x, y)] || HERBS.includes(objects[at(x, y)])) continue;
    objects[at(x, y)] = HERBS[rng.int(HERBS.length)];
    left--;
  }
}

// Complete village: grid (ground/objects, KEEP = unchanged), list of buildings, tile of the signpost
export function villageLayout(seed, rx, ry, overrides = {}) {
  const site = villageSite(seed, rx, ry, overrides);
  if (!site) return null;
  const o = overrides[site.id] || {};
  const rng = new Rng(hash32(seed, 505, rx, ry));
  const R = VILLAGE_RADIUS;
  const x0 = site.x - R;
  const y0 = site.y - R;
  const ground = new Uint8Array(SIZE * SIZE).fill(KEEP);
  const objects = new Uint8Array(SIZE * SIZE).fill(KEEP);
  // Occupancy: 0 free, 1 road/plaza/path, 2 building/field, 3 reserved (in front of the door)
  const used = new Uint8Array(SIZE * SIZE);
  const idx = (lx, ly) => ly * SIZE + lx;
  const inside = (lx, ly, pad = 0) => lx >= pad && ly >= pad && lx < SIZE - pad && ly < SIZE - pad;
  const landCache = new Int8Array(SIZE * SIZE).fill(-1);
  const land = (lx, ly) => {
    const i = idx(lx, ly);
    if (landCache[i] < 0) landCache[i] = LAND.has(biomeAt(seed, x0 + lx, y0 + ly)) ? 1 : 0;
    return landCache[i] === 1;
  };
  const setGround = (lx, ly, g, mark = 1) => {
    ground[idx(lx, ly)] = g;
    used[idx(lx, ly)] = mark;
  };
  const buildings = [];

  // Plaza with well
  for (let dy = -PLAZA_HALF; dy <= PLAZA_HALF; dy++)
    for (let dx = -PLAZA_HALF; dx <= PLAZA_HALF; dx++) setGround(R + dx, R + dy, G.cobble);
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++)
      objects[idx(R + dx, R + dy)] = O[`well_${GRID9[(dy + 1) * 3 + dx + 1]}`];
  buildings.push({ id: `${site.id}:well`, type: 'well', x: site.x - 1, y: site.y - 1, w: 3, h: 3 });

  // Main roads in four directions, ending before water
  const DIRS = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  const roads = DIRS.map(([dx, dy]) => {
    const want = 8 + rng.int(14);
    let len = 0;
    for (let t = PLAZA_HALF + 1; t <= PLAZA_HALF + want; t++) {
      const cx = R + dx * t;
      const cy = R + dy * t;
      if (!inside(cx, cy, 3) || !land(cx, cy)) break;
      for (let s = -ROAD_HALF; s <= ROAD_HALF; s++) setGround(cx + dy * s, cy + dx * s, G.dirt);
      len = t;
    }
    return { dx, dy, len };
  });
  // Signpost at the first road (if there is no room: placed after the paths)
  let sign = null;
  const setSign = (lx, ly) => {
    objects[idx(lx, ly)] = O.sign;
    used[idx(lx, ly)] = 2;
    sign = { x: x0 + lx, y: y0 + ly };
  };
  const first = roads.find((r) => r.len > PLAZA_HALF + 2);
  if (first) {
    const sx = R + first.dx * (PLAZA_HALF + 2) + first.dy * (ROAD_HALF + 1);
    const sy = R + first.dy * (PLAZA_HALF + 2) + first.dx * (ROAD_HALF + 1);
    if (inside(sx, sy) && land(sx, sy)) setSign(sx, sy);
  }

  const rectFree = (lx, ly, w, h, pad) => {
    for (let y = ly - pad; y < ly + h + pad; y++)
      for (let x = lx - pad; x < lx + w + pad; x++)
        if (!inside(x, y, 1) || used[idx(x, y)]) return false;
    const corners = [
      [lx, ly],
      [lx + w - 1, ly],
      [lx, ly + h - 1],
      [lx + w - 1, ly + h - 1],
      [lx + (w >> 1), ly + (h >> 1)],
    ];
    return corners.every(([x, y]) => land(x, y));
  };

  // Houses along the roads; door always at the bottom, with a free tile in front for the path
  const desert = biomeAt(seed, site.x, site.y) === 'desert';
  const style = rng.int(ROOF_STYLES.length * WALL_STYLES.length);
  const houseTarget = o.houses ?? 4 + rng.int(7);
  let houses = 0;
  for (let attempt = 0; attempt < 300 && houses < houseTarget; attempt++) {
    const road = roads[rng.int(4)];
    if (road.len < PLAZA_HALF + 3) continue;
    const w = 4 + rng.int(3);
    const h = 4 + rng.int(2);
    const t = PLAZA_HALF + 2 + rng.int(road.len - PLAZA_HALF);
    const side = rng.int(2) ? 1 : -1;
    // Beside the road: one tile distance to the road (or the tile in front of the door)
    const near = R - ROAD_HALF - 1;
    const far = R + ROAD_HALF + 2;
    const lx = road.dx ? R + road.dx * t - (w >> 1) : side < 0 ? near - w : far;
    const ly = road.dy ? R + road.dy * t - (h >> 1) : side < 0 ? near - h : far;
    const doorX = lx + (w >> 1);
    const doorY = ly + h - 1;
    if (!rectFree(lx, ly, w, h, 1) || !inside(doorX, doorY + 1, 1)) continue;
    const s = (style + rng.int(2)) % (ROOF_STYLES.length * WALL_STYLES.length);
    // Light roofs would hardly be visible on sand
    const roof = desert ? 'brown' : ROOF_STYLES[s % ROOF_STYLES.length];
    const wall = WALL_STYLES[Math.floor(s / ROOF_STYLES.length)];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = x === 0 ? 0 : x === w - 1 ? 2 : 1;
        let name;
        if (y < h - 1) {
          const row = y === 0 ? 0 : y === h - 2 ? 2 : 1;
          name = `roof_${roof}_${GRID9[row * 3 + col]}`;
        } else if (lx + x === doorX) name = `wall_${wall}_door`;
        else if ((x === 1 || (x === w - 2 && w >= 5)) && x !== doorX - lx)
          name = `wall_${wall}_window`;
        else name = `wall_${wall}_${['w', 'c', 'e'][col]}`;
        objects[idx(lx + x, ly + y)] = O[name];
        used[idx(lx + x, ly + y)] = 2;
      }
    }
    used[idx(doorX, doorY + 1)] = 3;
    buildings.push({
      id: `${site.id}:house${houses}`,
      type: 'house',
      x: x0 + lx,
      y: y0 + ly,
      w,
      h,
      door: { x: x0 + doorX, y: y0 + doorY },
    });
    houses++;
  }

  // Fields at the edge of the village: rows of crops on dirt
  const fieldTarget = o.fields ?? 1 + rng.int(3);
  let fields = 0;
  for (let attempt = 0; attempt < 100 && fields < fieldTarget; attempt++) {
    const w = 5 + rng.int(4);
    const h = 4 + rng.int(3);
    const lx = 2 + rng.int(SIZE - w - 4);
    const ly = 2 + rng.int(SIZE - h - 4);
    const dist = Math.max(Math.abs(lx + (w >> 1) - R), Math.abs(ly + (h >> 1) - R));
    if (dist < 12 || !rectFree(lx, ly, w, h, 2)) continue;
    const crop = rng.int(2) ? O.crop_a : O.crop_b;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        setGround(lx + x, ly + y, G.dirt, 2);
        objects[idx(lx + x, ly + y)] = y % 2 === 0 ? crop : 0;
      }
    }
    buildings.push({
      id: `${site.id}:field${fields}`,
      type: 'field',
      x: x0 + lx,
      y: y0 + ly,
      w,
      h,
    });
    fields++;
  }

  // Paths from every door to the nearest road (breadth-first search, deterministic order)
  for (const b of buildings) {
    if (b.type !== 'house') continue;
    const start = idx(b.door.x - x0, b.door.y - y0 + 1);
    const prev = new Int32Array(SIZE * SIZE).fill(-1);
    prev[start] = start;
    const queue = [start];
    let goal = -1;
    for (let q = 0; q < queue.length && goal < 0; q++) {
      const cur = queue[q];
      const cx = cur % SIZE;
      const cy = (cur - cx) / SIZE;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!inside(nx, ny)) continue;
        const n = idx(nx, ny);
        if (prev[n] >= 0 || !land(nx, ny)) continue;
        if (used[n] === 1) {
          prev[n] = cur;
          goal = n;
          break;
        }
        if (used[n] !== 0) continue;
        prev[n] = cur;
        queue.push(n);
      }
    }
    for (let p = goal >= 0 ? prev[goal] : -1; p >= 0; p = p === start ? -1 : prev[p]) {
      ground[p] = G.dirt;
      used[p] = 1;
    }
  }

  // Every village has a signpost: free land nearest to the plaza, else a corner of the plaza
  for (let r = PLAZA_HALF + 1; r < R && !sign; r++)
    for (let dy = -r; dy <= r && !sign; dy++)
      for (let dx = -r; dx <= r && !sign; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (!used[idx(R + dx, R + dy)] && land(R + dx, R + dy)) setSign(R + dx, R + dy);
      }
  if (!sign) setSign(R + PLAZA_HALF, R + PLAZA_HALF);

  // Remove trees in the village and around all structures
  for (let ly = 0; ly < SIZE; ly++) {
    for (let lx = 0; lx < SIZE; lx++) {
      if (!used[idx(lx, ly)]) continue;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const i = inside(lx + dx, ly + dy) ? idx(lx + dx, ly + dy) : -1;
          if (i >= 0 && objects[i] === KEEP) objects[i] = 0;
        }
    }
  }

  // Last step, with its own random numbers: nothing else moves because of the plants
  const crops = objects.filter((id) => id === O.crop_a || id === O.crop_b).length;
  plantFood({
    rng: new Rng(hash32(seed, 506, rx, ry)),
    objects,
    bushes: bushCount(houses, crops, desert),
    herbs: desert ? null : [8, 14],
    // Walkable at the start; 0 = trees were removed here
    open: (lx, ly) =>
      inside(lx, ly) &&
      land(lx, ly) &&
      (objects[idx(lx, ly)] === KEEP
        ? !treeAt(seed, x0 + lx, y0 + ly)
        : isWalkable({ object: OBJECTS[objects[idx(lx, ly)]] })),
    // Room for plants: natural ground, away from structures and the centre
    room: (lx, ly) => {
      if (!inside(lx, ly, 2) || !land(lx, ly)) return false;
      if (Math.max(Math.abs(lx - R), Math.abs(ly - R)) < PLANT_DISTANCE) return false;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) if (used[idx(lx + dx, ly + dy)]) return false;
      return true;
    },
  });

  return { ...site, x0, y0, size: SIZE, ground, objects, buildings, sign };
}
