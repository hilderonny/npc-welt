import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OBJECTS, GROUND, KEEP, isWalkable } from '../app/js/world/tiles.mjs';
import {
  REGION_SIZE,
  VILLAGE_RADIUS,
  villageLayout,
  villageSite,
} from '../app/js/world/village.mjs';
import { World } from '../app/js/world/world.mjs';

const SEED = 20261204;
const tiles = JSON.parse(readFileSync(new URL('../app/assets/tiles.json', import.meta.url)));

function someVillages(seed, n) {
  const list = [];
  for (let ry = -6; ry < 6 && list.length < n; ry++)
    for (let rx = -6; rx < 6 && list.length < n; rx++) {
      const v = villageLayout(seed, rx, ry);
      if (v) list.push(v);
    }
  return list;
}

test('every tile id has a catalogue entry', () => {
  for (const name of [...GROUND, ...OBJECTS.slice(1)]) assert.ok(tiles.terrain[name], name);
});

test('villages are deterministic, lie in their region and have stable ids', () => {
  const villages = someVillages(SEED, 6);
  assert.ok(villages.length >= 3, 'too few villages');
  for (const v of villages) {
    const again = villageLayout(SEED, v.rx, v.ry);
    assert.deepEqual(again.buildings, v.buildings);
    assert.deepEqual(again.objects, v.objects);
    assert.equal(v.id, `village:${v.rx}:${v.ry}`);
    assert.ok(v.x0 >= v.rx * REGION_SIZE && v.x0 + v.size <= (v.rx + 1) * REGION_SIZE);
    assert.ok(v.y0 >= v.ry * REGION_SIZE && v.y0 + v.size <= (v.ry + 1) * REGION_SIZE);
    assert.match(v.name, /^[A-ZÄÖÜ][a-zäöüß]+$/);
    const types = v.buildings.map((b) => b.type);
    assert.equal(types.filter((t) => t === 'well').length, 1);
    assert.ok(types.includes('house'));
    assert.equal(new Set(v.buildings.map((b) => b.id)).size, v.buildings.length);
  }
});

test('houses do not overlap and every door reaches the road', () => {
  for (const v of someVillages(SEED, 6)) {
    const w = new World(SEED);
    const houses = v.buildings.filter((b) => b.type === 'house');
    for (const a of houses)
      for (const b of houses)
        if (a !== b)
          assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
    // Breadth-first search over walkable tiles from the door to the well plaza
    for (const h of houses) {
      const start = `${h.door.x},${h.door.y + 1}`;
      const seen = new Set([start]);
      const queue = [[h.door.x, h.door.y + 1]];
      let found = false;
      while (queue.length && !found) {
        const [x, y] = queue.shift();
        if (Math.abs(x - v.x) <= 3 && Math.abs(y - v.y) <= 3) found = true;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const k = `${x + dx},${y + dy}`;
          if (seen.has(k) || Math.abs(x + dx - v.x) > VILLAGE_RADIUS) continue;
          if (Math.abs(y + dy - v.y) > VILLAGE_RADIUS) continue;
          seen.add(k);
          const t = w.tile(x + dx, y + dy);
          if (isWalkable(t) && (t.ground === 'dirt' || t.ground === 'cobble'))
            queue.push([x + dx, y + dy]);
        }
      }
      assert.ok(found, `${h.id}: kein Weg zum Platz`);
    }
  }
});

test('grid uses only valid ids', () => {
  for (const v of someVillages(SEED, 4)) {
    for (const g of v.ground) assert.ok(g === KEEP || g < GROUND.length);
    for (const o of v.objects) assert.ok(o === KEEP || o < OBJECTS.length);
  }
});

test('every village has exactly one signpost, beside the roads', () => {
  const sign = OBJECTS.indexOf('sign');
  const check = (v) => {
    const at = [...v.objects.keys()].filter((i) => v.objects[i] === sign);
    assert.deepEqual(at, [(v.sign.y - v.y0) * v.size + v.sign.x - v.x0], v.id);
  };
  const natural = someVillages(SEED, 60);
  natural.forEach(check);
  // Forced villages may lie at the coast or in the sea, where the usual place is missing
  const taken = new Set(natural.map((v) => v.id));
  let forced = 0;
  for (let ry = -6; ry < 6; ry++)
    for (let rx = -6; rx < 6; rx++) {
      const id = `village:${rx}:${ry}`;
      if (taken.has(id)) continue;
      check(villageLayout(SEED, rx, ry, { [id]: { add: true } }));
      forced++;
    }
  assert.ok(forced > 10);
});

test('overrides: name, number of houses, remove, add', () => {
  const [v] = someVillages(SEED, 1);
  const id = v.id;
  const named = villageLayout(SEED, v.rx, v.ry, { [id]: { name: 'Testhausen', houses: 2 } });
  assert.equal(named.name, 'Testhausen');
  assert.equal(named.buildings.filter((b) => b.type === 'house').length, 2);
  assert.equal(villageSite(SEED, v.rx, v.ry, { [id]: { remove: true } }), null);
  let empty;
  for (let rx = 0; !empty; rx++) if (!villageSite(SEED, rx, 50)) empty = rx;
  const added = villageSite(SEED, empty, 50, { [`village:${empty}:50`]: { add: true } });
  assert.equal(added.id, `village:${empty}:50`);
});

test('World finds the nearest village and the village under a tile', () => {
  const w = new World(SEED);
  const v = w.nearestVillage(0, 0);
  assert.ok(v);
  assert.equal(w.villageAt(v.x, v.y).id, v.id);
  const c = w.chunk(Math.floor(v.x / 64), Math.floor(v.y / 64));
  assert.equal(c.village, v.id);
  assert.equal(w.tile(v.x, v.y).object, 'well_c');
});
