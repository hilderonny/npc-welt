// Ground of a tile as a list of tiles from bottom to top, derived from the world while drawing.
// Pure logic, no DOM.
import { hash32 } from '../core/rng.mjs';
import { valueNoise } from '../world/noise.mjs';
import { autoLayer, visibleLayers } from './autotile.mjs';

// Named seeds: the look of a tile depends only on its coordinates
const [VARIANT, MEADOW, FLOWER] = [901, 902, 903];
const FLOWERS = ['flower_r', 'flower_y', 'flower_w'];
const AROUND = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy]));
const ON_SAND = new Set(['dirt', 'cobble', 'stone', 'field']);

// Tile access for groundLayers: like world.tile, but the ground of a field is called 'field'
export function tileView(world) {
  return (x, y) => {
    const t = world.tile(x, y);
    if (t.ground !== 'dirt') return t;
    const site = world.villageAt(x, y);
    const fields = site ? world.village(site.rx, site.ry).buildings : [];
    const inField = fields.some(
      (b) => b.type === 'field' && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h,
    );
    return inField ? { ...t, ground: 'field' } : t;
  };
}

function grass(tile, x, y) {
  const roll = hash32(VARIANT, x, y) % 1000;
  const meadow = valueNoise(MEADOW, x, y, 4);
  if (tile.ground === 'grass' && !tile.object) {
    if (meadow > 40600 && roll < 400)
      return [{ tile: FLOWERS[((valueNoise(FLOWER, x, y, 8) * 6) >> 16) % 3] }];
    if (meadow < 26200 && roll > 965) return [{ tile: 'grass0' }, { tile: 'pebble', over: true }];
  }
  return [
    { tile: roll < 550 ? 'grass0' : roll < 740 ? 'grass1' : roll < 930 ? 'grass2' : 'grass3' },
  ];
}

export function groundLayers(tileAt, x, y) {
  const tile = tileAt(x, y);
  const { ground } = tile;
  if (ground === 'field') return [{ tile: 'field' }];
  const is = (names) => (dx, dy) => names.includes(tileAt(x + dx, y + dy).ground);
  // Sand reaches under water and under everything that touches sand or water
  const isShore = (ax, ay) => ['sand', 'water'].includes(tileAt(ax, ay).ground);
  const sandy = (dx, dy) => {
    const [ax, ay] = [x + dx, y + dy];
    return (
      isShore(ax, ay) ||
      (ON_SAND.has(tileAt(ax, ay).ground) && AROUND.some(([ex, ey]) => isShore(ax + ex, ay + ey)))
    );
  };
  const onSand = sandy(0, 0);
  const layers = grass(tile, x, y);
  if (onSand) layers.push(autoLayer('sand', sandy));
  if (ground === 'dirt')
    // The path runs up to the door
    layers.push(
      autoLayer(onSand ? 'dirt_sand' : 'dirt', (dx, dy) => {
        const t = tileAt(x + dx, y + dy);
        return t.ground === 'dirt' || t.ground === 'cobble' || Boolean(t.object?.endsWith('_door'));
      }),
    );
  else if (ground !== 'grass' && ground !== 'sand') layers.push(autoLayer(ground, is([ground])));
  return visibleLayers(layers);
}
