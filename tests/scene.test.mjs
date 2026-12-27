import { test } from 'node:test';
import assert from 'node:assert/strict';
import { houseItems, houseStyle, objectsIn } from '../app/js/render/scene.mjs';
import { World } from '../app/js/world/world.mjs';

const world = new World(20261204);
const site = world.nearestVillage(-3778, -1449); // Weidenheim, in the forest
const village = world.village(site.rx, site.ry);
const around = (r) => ({ x0: site.x - r, y0: site.y - r, x1: site.x + r, y1: site.y + r });

test('sorted by foot line: what stands further down covers what is behind it', () => {
  const items = objectsIn(world, around(30));
  for (let i = 1; i < items.length; i++) assert.ok(items[i - 1].foot <= items[i].foot);
});

test('one house per building, one well, one signpost, crops of the fields', () => {
  const items = objectsIn(world, around(30));
  const ids = items.filter((i) => i.tile === 'house').map((i) => i.id);
  const houses = village.buildings.filter((b) => b.type === 'house').map((b) => b.id);
  assert.deepEqual(ids.sort(), houses.sort());
  assert.equal(items.filter((i) => i.tile === 'well').length, 1);
  assert.equal(items.filter((i) => i.tile === 'sign').length, 1);
  assert.ok(items.some((i) => /^crop_[ab]_ripe$/.test(i.tile)));
});

test('the margin finds a tree whose crown reaches into the view from below', () => {
  const tree = objectsIn(world, around(40)).find((i) => i.tile.startsWith('tree_'));
  const x = (tree.x + 8) / 16;
  const y = (tree.y + 31) / 16;
  const view = { x0: x - 3, y0: y - 6, x1: x + 3, y1: y - 2 };
  assert.ok(objectsIn(world, view).some((i) => i.x === tree.x && i.y === tree.y));
});

test('still and changing objects together are all objects', () => {
  const area = around(30);
  const [all, still, rest] = [undefined, true, false].map((s) => objectsIn(world, area, s));
  assert.equal(still.length + rest.length, all.length);
  assert.ok(still.every((i) => i.still) && !rest.some((i) => i.still));
  assert.ok(
    rest.some((i) => i.tile.startsWith('crop_')),
    'crops change',
  );
});

test('plants: every stage has its tile, a harvested herb is not there', () => {
  const area = around(30);
  const plants = (stage) =>
    objectsIn(world, area, false, () => stage).filter((i) => /^(crop|bush|herb)_/.test(i.tile));
  const tiles = (stage) => new Set(plants(stage).map((i) => i.tile.replace(/_[ab]_/, '_')));
  assert.ok(['crop_ripe', 'bush_red', 'herb_white'].every((t) => tiles('ripe').has(t)));
  assert.ok(tiles('sprout').has('crop_sprout') && tiles('bare').has('crop_bare'));
  assert.ok(tiles('empty').has('bush_empty') && !tiles('empty').has('bush_red'));
  assert.ok(![...tiles('gone')].some((t) => t.startsWith('herb_')));
  // Ripe crops reach into the tile above, all stages stand on the same line
  const foot = (stage) => plants(stage).find((i) => i.tile.startsWith('crop_')).foot;
  assert.equal(foot('ripe'), foot('bare'));
});

test('house: one row above its footprint, dormer from width 5, look from its id', () => {
  const b = { id: 'village:1:2:house3', x: 10, y: 20, w: 4, h: 4, door: { x: 12, y: 23 } };
  const [house] = houseItems(b, 'wood');
  const tiles = house.parts.map((p) => p.tile);
  assert.equal(
    Math.min(...house.parts.filter((p) => /^roof/.test(p.tile)).map((p) => p.y)),
    19 * 16,
  );
  assert.equal(house.foot, 24 * 16 - 1);
  assert.equal(tiles.filter((t) => t.startsWith('wall_wood_')).length, 8);
  assert.ok(!tiles.some((t) => t.startsWith('dormer_')));
  const [wide] = houseItems({ ...b, w: 5 }, 'wood');
  assert.ok(wide.parts.some((p) => p.tile === `dormer_${houseStyle(b.id).roof}`));
  assert.deepEqual(houseStyle(b.id), houseStyle(b.id));
});
