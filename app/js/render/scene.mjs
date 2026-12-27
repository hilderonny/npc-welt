// Everything that stands on the ground: trees, crops, houses, wells, signposts. Pure logic, no DOM.
// Positions are world pixels (16 per tile). foot = lower edge on the ground: what stands further
// down covers what is behind it. still = never changes, may be drawn into a cached picture.
import { hash32, hashString } from '../core/rng.mjs';
import { CHUNK_SIZE, OBJECTS } from '../world/tiles.mjs';
import { regionOf } from '../world/village.mjs';

const T = 16;
// Tiles searched around the area, so that nothing pops up at the edge (trees reach up, roofs too)
const MARGIN_X = 2;
const MARGIN_Y = 5;

export const ROOF_COLORS = ['red', 'blue', 'gold', 'plum'];

export const byFoot = (a, b) => a.foot - b.foot || a.x - b.x;

// Look of a house that the world data does not know, from its building id
export function houseStyle(id) {
  const h = hash32(hashString(id), 904);
  return {
    roof: ROOF_COLORS[h % ROOF_COLORS.length],
    chimneyLeft: ((h >>> 8) & 1) === 1,
    smoke: (h >>> 12) % 3 > 0,
  };
}

// Tile of an object that stands alone, null for parts of buildings and harvested herbs.
// stage of plants: see sim/food.mjs
export function tileOf(object, stage = 'ripe') {
  if (object.startsWith('tree_')) return object;
  if (object.startsWith('crop_')) return `${object}_${stage}`;
  if (object.startsWith('bush_')) return stage === 'ripe' ? object : 'bush_empty';
  if (object.startsWith('herb_')) return stage === 'ripe' ? object : null;
  return null;
}

function single(object, x, y, stage) {
  const tile = tileOf(object, stage);
  if (!tile) return null;
  if (object.startsWith('tree_'))
    return {
      tile,
      still: true,
      x: x * T - 8,
      y: y * T - 31,
      foot: y * T + 15,
      shadows: [{ tile: 'shadow_tree', x: x * T - 6, y: y * T + 5 }],
    };
  // phase: neighbours sway in turn
  // Ripe crops are two tiles high, everything else one
  const high = object.startsWith('crop_') && stage === 'ripe';
  return { tile, x: x * T, y: y * T - (high ? 18 : 2), foot: y * T + 13, phase: x };
}

// House from the building list, with its smoke; wall = material from the world data
export function houseItems(b, wall) {
  const { roof, chimneyLeft, smoke } = houseStyle(b.id);
  const x = b.x * T;
  const y = b.y * T;
  const roofRows = b.h - 1; // starts one row above the footprint, the wall takes two rows
  const wallY = y + (b.h - 2) * T;
  const door = b.door.x - b.x;
  const parts = [];
  const add = (tile, px, py) => parts.push({ tile, x: px, y: py });
  for (let c = 0; c < b.w; c++) {
    const col = c === 0 ? 'l' : c === b.w - 1 ? 'r' : 'c';
    const px = x + c * T;
    for (let r = 0; r < roofRows; r++) {
      const row = r === 0 ? 't' : r === roofRows - 1 ? 'b' : 'm';
      add(`roof_${roof}_${row}${col}`, px, y + (r - 1) * T);
    }
    add(`wall_${wall}_0${col}`, px, wallY);
    add(`wall_${wall}_1${col}`, px, wallY + T);
    add('shadow_under', px, wallY);
  }
  add('door', x + door * T, wallY);
  for (const c of [1, b.w - 2]) if (c !== door) add('window', x + c * T, wallY + 5);
  if (b.w >= 5) add(`dormer_${roof}`, x + (chimneyLeft ? b.w * T - 46 : 14), wallY - 36);
  const chimneyX = x + (chimneyLeft ? 14 : b.w * T - 32);
  add('chimney', chimneyX, y - 27);
  const shadows = [];
  for (let r = 0; r < b.h; r++)
    shadows.push({ tile: r ? 'shadow_side' : 'shadow_side_t', x: x + b.w * T, y: y + r * T });
  const foot = y + b.h * T - 1;
  const box = { x, y: y - 27, w: b.w * T, h: b.h * T + 27 };
  const items = [{ id: b.id, tile: 'house', still: true, x, y: y - T, foot, parts, shadows, box }];
  // Rises above the roof: same foot line, therefore drawn after the house
  if (smoke) items.push({ tile: 'smoke', x: chimneyX, y: y - 36, foot });
  return items;
}

function villageItems(world, village, near) {
  const items = [];
  for (const b of village.buildings) {
    if (!near(b.x, b.y, b.w, b.h)) continue;
    if (b.type === 'house') {
      const wall = world.tile(b.door.x, b.door.y).object.split('_')[1];
      items.push(...houseItems(b, wall));
    } else if (b.type === 'well') {
      const y = b.y * T;
      items.push({ id: b.id, tile: 'well', x: b.x * T, y: y - T, foot: y + 3 * T - 1 });
    }
  }
  const { sign } = village;
  if (near(sign.x, sign.y, 1, 1))
    items.push({
      tile: 'sign',
      still: true,
      x: sign.x * T,
      y: sign.y * T - 17,
      foot: sign.y * T + 13,
    });
  return items;
}

// Calls fn(object, x, y) for every tile with an object. Runs in every frame, therefore directly over
// the chunks
function eachObject(world, area, fn) {
  const chunkOf = (c) => Math.floor(c / CHUNK_SIZE);
  for (let cy = chunkOf(area.y0); cy <= chunkOf(area.y1); cy++)
    for (let cx = chunkOf(area.x0); cx <= chunkOf(area.x1); cx++) {
      const { objects } = world.chunk(cx, cy);
      const ox = cx * CHUNK_SIZE;
      const oy = cy * CHUNK_SIZE;
      const xEnd = Math.min(area.x1, ox + CHUNK_SIZE - 1);
      const yEnd = Math.min(area.y1, oy + CHUNK_SIZE - 1);
      for (let y = Math.max(area.y0, oy); y <= yEnd; y++)
        for (let x = Math.max(area.x0, ox); x <= xEnd; x++) {
          const id = objects[(y - oy) * CHUNK_SIZE + x - ox];
          if (id) fn(OBJECTS[id], x, y);
        }
    }
}

// Objects that can be seen in the area { x0, y0, x1, y1 } (tiles, inclusive), sorted by foot line.
// still: true = only what never changes, false = only the rest, left out = everything.
// stageAt(object, x, y): how far a plant has grown, left out = everything ripe
export function objectsIn(world, area, still, stageAt = () => 'ripe') {
  const x0 = area.x0 - MARGIN_X;
  const x1 = area.x1 + MARGIN_X;
  const y0 = area.y0 - MARGIN_Y;
  const y1 = area.y1 + MARGIN_Y;
  const items = [];
  eachObject(world, { x0, y0, x1, y1 }, (object, x, y) => {
    if (still !== undefined && object.startsWith('tree_') !== still) return;
    const item = single(object, x, y, stageAt(object, x, y));
    if (item) items.push(item);
  });
  const near = (x, y, w, h) => x <= x1 && x + w > x0 && y <= y1 && y + h > y0;
  for (let ry = regionOf(y0); ry <= regionOf(y1); ry++)
    for (let rx = regionOf(x0); rx <= regionOf(x1); rx++) {
      const village = world.village(rx, ry);
      if (village) items.push(...villageItems(world, village, near));
    }
  const wanted = still === undefined ? items : items.filter((i) => Boolean(i.still) === still);
  return wanted.sort(byFoot);
}
