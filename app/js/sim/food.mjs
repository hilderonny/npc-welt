// Food plants (pure, integers only): crops, berry bushes, herbs. The world knows where they stand,
// this state only what was harvested and is still growing.
import { CHUNK_SIZE } from '../world/tiles.mjs';
import { regionOf } from '../world/village.mjs';

// nourishes: hunger that one plant takes away; regrows: ticks until it is ripe again
export const PLANTS = {
  crop: { nourishes: 2500, regrows: 2400 },
  bush: { nourishes: 3000, regrows: 900 },
  herb: { nourishes: 1000, regrows: 1500 },
};
export const CELL = 8; // wild plants of one kind in 8×8 tiles are one place

// Kind of plant of a world object, or null
export function plantOf(object) {
  const kind = object?.slice(0, 4);
  return Object.hasOwn(PLANTS, kind) ? kind : null;
}

// left: ticks until ripe, undefined = ripe
export function stage(object, left) {
  if (!left) return 'ripe';
  const kind = plantOf(object);
  if (kind === 'crop') return left > PLANTS.crop.regrows / 2 ? 'bare' : 'sprout';
  return kind === 'bush' ? 'empty' : 'gone';
}

export const isWild = (place) => place.startsWith('bush:') || place.startsWith('herb:');
export const isFoodPlace = (place) => isWild(place) || place.includes(':field');

// Tiles of a wild place { x, y, w, h }
export function wildArea(place) {
  const [, gx, gy] = place.split(':').map(Number);
  return { x: gx * CELL, y: gy * CELL, w: CELL, h: CELL };
}

const contains = (b, x, y) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

export class Food {
  // saved: [[x, y, left], …]
  constructor(world, saved = []) {
    this.world = world;
    this.left = new Map(saved.map(([x, y, left]) => [`${x},${y}`, left]));
  }

  // One tick: plants grow only in live chunks
  grow(live) {
    for (const [key, left] of this.left) {
      const [x, y] = key.split(',').map(Number);
      if (!live.has(`${Math.floor(x / CHUNK_SIZE)},${Math.floor(y / CHUNK_SIZE)}`)) continue;
      if (left > 1) this.left.set(key, left - 1);
      else this.left.delete(key);
    }
  }

  stageAt(object, x, y) {
    return stage(object, this.left.get(`${x},${y}`));
  }

  // Plant on a tile: { x, y, kind, ripe } or null
  at(x, y) {
    const kind = plantOf(this.world.tile(x, y).object);
    return kind && { x, y, kind, ripe: !this.left.has(`${x},${y}`) };
  }

  // Take a plant; returns how much it nourishes, 0 = nothing ripe there
  harvest(x, y) {
    const plant = this.at(x, y);
    if (!plant?.ripe) return 0;
    const { nourishes, regrows } = PLANTS[plant.kind];
    this.left.set(`${x},${y}`, regrows);
    return nourishes;
  }

  // Ripe plants within r tiles, nearest first
  ripeNear(x, y, r) {
    const list = [];
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const d = dx * dx + dy * dy;
        const plant = d <= r * r && this.at(x + dx, y + dy);
        if (plant?.ripe) list.push({ ...plant, d });
      }
    return list.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
  }

  // Id under which a plant is remembered: its field or its cell
  placeOf({ x, y, kind }) {
    if (kind !== 'crop') return `${kind}:${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`;
    const village = this.world.village(regionOf(x), regionOf(y));
    return village.buildings.find((b) => b.type === 'field' && contains(b, x, y)).id;
  }

  // Area of a food place { x, y, w, h }; null = field that no longer exists (configuration)
  area(place) {
    if (isWild(place)) return wildArea(place);
    const [, rx, ry] = place.split(':').map(Number);
    return this.world.village(rx, ry)?.buildings.find((b) => b.id === place) ?? null;
  }

  // All plants of a place, ripe or not: where they stand is known, what is ripe has to be seen
  plantsOf(place) {
    const a = this.area(place);
    const list = [];
    if (!a) return list;
    for (let y = a.y; y < a.y + a.h; y++)
      for (let x = a.x; x < a.x + a.w; x++) {
        const plant = this.at(x, y);
        if (plant && this.placeOf(plant) === place) list.push(plant);
      }
    return list;
  }

  // Sorted, so that equal states give equal saves
  toSave() {
    return [...this.left]
      .map(([key, left]) => [...key.split(',').map(Number), left])
      .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  }
}
