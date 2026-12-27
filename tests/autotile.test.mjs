import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoLayer, quarterCase } from '../app/js/render/autotile.mjs';
import { groundLayers } from '../app/js/render/ground.mjs';
import { mapItems, mapLayers, freeLabels } from '../app/js/render/worldmap.mjs';

const GROUNDS = {
  '.': 'grass',
  w: 'water',
  s: 'sand',
  d: 'dirt',
  c: 'cobble',
  F: 'field',
  '#': 'grass',
};
// Small map as text; '#' = door on grass, outside = like the nearest edge
const view = (rows) => (x, y) => {
  const row = rows[Math.min(rows.length - 1, Math.max(0, y))];
  const ch = row[Math.min(row.length - 1, Math.max(0, x))];
  return { ground: GROUNDS[ch], object: ch === '#' ? 'wall_beige_door' : null };
};
const names = (layers) => layers.map((l) => l.tile);

test('a quarter knows five cases', () => {
  assert.equal(quarterCase(true, true, true), 'full');
  assert.equal(quarterCase(true, true, false), 'inner');
  assert.equal(quarterCase(true, false, true), 'hor');
  assert.equal(quarterCase(false, true, false), 'ver');
  assert.equal(quarterCase(false, false, true), 'outer');
  assert.deepEqual(
    autoLayer('water', (dx) => dx < 0),
    { tile: 'water', cases: ['hor', 'outer', 'hor', 'outer'] },
  );
});

test('water lies on sand, inside it hides everything below', () => {
  const at = view(['sssss', 'swwws', 'swwws', 'swwws', 'sssss']);
  assert.deepEqual(names(groundLayers(at, 2, 2)), ['water_full']);
  const [sand, water] = groundLayers(at, 1, 1);
  assert.equal(sand.tile, 'sand_full');
  assert.deepEqual(water.cases, ['outer', 'hor', 'ver', 'full']);
});

test('dirt has a green rim on grass and a brown one on sand', () => {
  assert.equal(groundLayers(view(['...', '.d.', '...']), 1, 1).at(-1).tile, 'dirt');
  const layers = groundLayers(view(['sss', 'sds', 'sss']), 1, 1);
  assert.deepEqual(names(layers), ['sand_full', 'dirt_sand']);
});

test('the path runs up to the door, fields keep their own tile', () => {
  const path = groundLayers(view(['.#.', '.d.', '.d.']), 1, 1).at(-1);
  assert.deepEqual(path.cases, ['ver', 'ver', 'ver', 'ver']);
  assert.deepEqual(names(groundLayers(view(['ddd', 'dFd', 'ddd']), 1, 1)), ['field']);
});

test('the same coordinates give the same tiles, also negative ones', () => {
  const at = view(['.']);
  const seen = new Set();
  for (let y = -20; y < 20; y++)
    for (let x = -20; x < 20; x++) {
      const layers = groundLayers(at, x, y);
      assert.deepEqual(layers, groundLayers(at, x, y));
      seen.add(layers.at(-1).tile);
    }
  for (const t of ['grass0', 'grass1', 'grass2', 'grass3', 'pebble']) assert.ok(seen.has(t), t);
  assert.ok([...seen].some((t) => t.startsWith('flower_')));
});

test('world map: coast, open forest edge, mountains keep away from villages', () => {
  const rows = ['ooooo', 'bbbbb', 'fffff', 'fffff', 'fffff', 'mmmmm', 'mmmmm'];
  const NAMES = { o: 'ocean', b: 'beach', f: 'forest', m: 'mountains' };
  const biomeAt = (x, y) => NAMES[rows[Math.min(6, Math.max(0, y))][0]];
  assert.deepEqual(mapLayers(biomeAt, 2, 0).at(-1).cases, ['full', 'full', 'hor', 'hor']);
  assert.match(mapLayers(biomeAt, 2, 2).at(-1).tile, /^m_forest1?e$/);
  assert.match(mapLayers(biomeAt, 2, 3)[0].tile, /^m_forest1?$/);
  const area = { x0: 0, y0: 5, x1: 9, y1: 8 };
  assert.equal(mapItems(biomeAt, [], area).length, 20);
  const site = { name: 'Dorf', x: 5 * 64, y: 7 * 64 };
  const items = mapItems(biomeAt, [site], area);
  assert.ok(items.length < 20 && items.some((i) => i.name === 'Dorf'));
});

test('names that would cover another one are left out', () => {
  const box = (name, x, y) => ({ name, x, y, w: 40, h: 14 });
  const free = freeLabels([box('a', 0, 0), box('b', 30, 10), box('c', 30, 20), box('d', 50, 0)]);
  assert.deepEqual(names(free.map((b) => ({ tile: b.name }))), ['a', 'c', 'd']);
});
