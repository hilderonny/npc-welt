import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Food, PLANTS, isFoodPlace, plantOf, stage } from '../app/js/sim/food.mjs';
import { foodStrengths, initialMemory, remember, consolidate } from '../app/js/sim/memory.mjs';
import { residents } from '../app/js/sim/residents.mjs';
import { Simulation, liveArea } from '../app/js/sim/simulation.mjs';
import { createSave, parseSave, serializeSave } from '../app/js/core/savegame.mjs';
import { biomeAt } from '../app/js/world/biome.mjs';
import { KEEP, OBJECTS, isWalkable } from '../app/js/world/tiles.mjs';
import { villageLayout } from '../app/js/world/village.mjs';
import { World } from '../app/js/world/world.mjs';
import { characterLayers } from './layers.mjs';

const SEED = 20261204;
const chunkOf = ({ x, y }) => `${Math.floor(x / 64)},${Math.floor(y / 64)}`;
const field = (plants) => ({ tile: (x, y) => ({ object: plants[`${x},${y}`] ?? null }) });

// Villages of the regions −r…r
function villages(seed, r) {
  const list = [];
  for (let ry = -r; ry <= r; ry++)
    for (let rx = -r; rx <= r; rx++) {
      const v = villageLayout(seed, rx, ry);
      if (v) list.push(v);
    }
  return list;
}

// ---------- plants ----------

test('stages while a plant regrows', () => {
  assert.deepEqual(
    [undefined, 2400, 1201, 1200, 1].map((left) => stage('crop_a', left)),
    ['ripe', 'bare', 'bare', 'sprout', 'sprout'],
  );
  assert.equal(stage('bush_red', 5), 'empty');
  assert.equal(stage('herb_white', 5), 'gone');
  assert.deepEqual(['crop_b', 'bush_blue', 'herb_violet', 'tree_oak', null].map(plantOf), [
    'crop',
    'bush',
    'herb',
    null,
    null,
  ]);
});

test('harvest: used up, regrows only in live chunks, saved in a fixed order', () => {
  const world = field({ '1,1': 'bush_red', '100,1': 'herb_white', '0,0': 'tree_oak' });
  const food = new Food(world);
  assert.equal(food.harvest(1, 1), PLANTS.bush.nourishes);
  assert.equal(food.harvest(1, 1), 0, 'nothing left');
  assert.equal(food.harvest(0, 0), 0);
  assert.equal(food.harvest(100, 1), PLANTS.herb.nourishes);
  assert.equal(food.stageAt('bush_red', 1, 1), 'empty');
  assert.equal(food.at(1, 1).ripe, false);
  const live = new Set(['0,0']); // the herb lies in chunk 1,0
  for (let i = 1; i < PLANTS.bush.regrows; i++) food.grow(live);
  assert.deepEqual(food.toSave(), [
    [1, 1, 1],
    [100, 1, PLANTS.herb.regrows],
  ]);
  assert.deepEqual(new Food(world, food.toSave()).toSave(), food.toSave());
  food.grow(live);
  assert.ok(food.at(1, 1).ripe);
});

// ---------- distribution ----------

test('scarcity: fields alone are not enough, everything together just is (0040)', () => {
  const share = { field: [], all: [] };
  for (const seed of [SEED, 42])
    for (const v of villages(seed, 5)) {
      const supply = { crop: 0, bush: 0, herb: 0 };
      for (const id of v.objects) {
        const kind = id !== KEEP && plantOf(OBJECTS[id]);
        if (kind) supply[kind] += PLANTS[kind].nourishes / PLANTS[kind].regrows;
      }
      const desert = biomeAt(seed, v.x, v.y) === 'desert';
      if (desert) assert.equal(supply.herb, 0);
      const demand = residents(seed, v).reduce((sum, p) => sum + p.rates.hunger, 0);
      share.field.push(supply.crop / demand);
      if (!desert) share.all.push((supply.crop + supply.bush + supply.herb) / demand);
    }
  const part = (list, ok) => list.filter(ok).length / list.length;
  assert.ok(share.all.length > 20, `${share.all.length} villages outside the desert`);
  assert.ok(part(share.field, (s) => s < 1) >= 0.95);
  assert.ok(Math.min(...share.all) >= 0.9);
  assert.ok(part(share.all, (s) => s >= 1.1) >= 0.85);
});

test('houses, fields, ids, ground and signposts are as before M13', () => {
  const h = createHash('sha256');
  for (const v of villages(SEED, 5))
    h.update(JSON.stringify([v.id, v.name, v.buildings, v.sign])).update(v.ground);
  assert.equal(h.digest('hex'), '99e285728392ff36fe63f48f09b939ee79737da99b3a9d93f132f6df7749dff5');
});

test('plants block nothing: all ways stay open, every bush can be reached', () => {
  // seed 42: villages in the forest, where trees leave little room
  for (const seed of [SEED, 42]) {
    const world = new World(seed);
    for (const { rx, ry } of villages(seed, 5).slice(0, 25)) {
      const v = world.village(rx, ry);
      const sides = (x, y) => [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ];
      // Tiles reachable from the plaza; through = as if there were no bushes
      const reach = (through) => {
        const free = (x, y) => {
          if (Math.abs(x - v.x) > 30 || Math.abs(y - v.y) > 30) return false;
          const tile = world.tile(x, y);
          return isWalkable(tile) || (through && plantOf(tile.object) === 'bush');
        };
        const seen = new Set([`${v.x + 3},${v.y + 3}`]);
        const queue = [[v.x + 3, v.y + 3]];
        while (queue.length)
          for (const [x, y] of sides(...queue.pop())) {
            if (seen.has(`${x},${y}`) || !free(x, y)) continue;
            seen.add(`${x},${y}`);
            queue.push([x, y]);
          }
        return seen;
      };
      const seen = reach(false);
      // Exactly the bushes are missing, nothing behind them. (Trees can enclose a field: seed 42,
      // village:3:-2:field0)
      for (const k of reach(true))
        if (!seen.has(k))
          assert.equal(plantOf(world.tile(...k.split(',').map(Number)).object), 'bush');
      for (const b of v.buildings) {
        if (b.type === 'house') assert.ok(seen.has(`${b.door.x},${b.door.y + 1}`), b.id);
      }
      v.objects.forEach((id, i) => {
        if (id === KEEP || plantOf(OBJECTS[id]) !== 'bush') return;
        const [x, y] = [v.x0 + (i % v.size), v.y0 + Math.floor(i / v.size)];
        assert.ok(
          sides(x, y).some((p) => seen.has(p.join())),
          `${v.id}: bush ${x},${y}`,
        );
        assert.ok(Math.max(Math.abs(x - v.x), Math.abs(y - v.y)) >= 10);
      });
    }
  }
});

// ---------- memory ----------

test('told places stay hearsay until the own experience', () => {
  const from = { look: { body: [0, 0] }, name: 'Berta' };
  const m = initialMemory({ tick: 0, home: 'h', housemates: [], places: ['h'] });
  remember(m, { t: 1, kind: 'told', place: 'bush:1:1', from });
  assert.deepEqual([...foodStrengths(m)], [['bush:1:1', 800]]);
  consolidate(m);
  const place = () => m.places.find((p) => p.place === 'bush:1:1');
  assert.deepEqual(place().from, from);
  assert.equal(place().strength, 800);
  remember(m, { t: 2, kind: 'found', place: 'bush:1:1' });
  remember(m, { t: 3, kind: 'told', place: 'bush:1:1', from });
  consolidate(m);
  assert.equal(place().from, 'self');
});

test('a full short-term memory keeps food places, an empty one is not strengthened', () => {
  const m = initialMemory({ tick: 0, home: 'h', housemates: [], places: [] });
  for (let i = 0; i < 20; i++)
    remember(m, { t: i, kind: 'talked', place: 'p', look: { body: [i, 0] } });
  for (let i = 0; i < 10; i++) {
    remember(m, { t: 30 + i, kind: 'found', place: `bush:${i}:0` });
    assert.ok(foodStrengths(m).has(`bush:${i}:0`), 'known right after discovering it');
  }
  assert.equal(m.short.length, 20);
  assert.equal(foodStrengths(m).size, 8);
  m.short = [];
  m.places = [{ place: 'bush:1:1', seen: 0, strength: 1000, from: 'self' }];
  remember(m, { t: 50, kind: 'empty', place: 'bush:1:1' });
  consolidate(m);
  assert.equal(m.places[0].strength, 700);
});

// ---------- behaviour in the world ----------

function setup(region) {
  const world = new World(SEED);
  const v = region ? world.village(...region) : world.nearestVillage(0, 0);
  const sim = new Simulation(world, { characterLayers });
  const mine = () => [...sim.npcs()].filter((n) => n.person.village === v.id);
  return { world, v, sim, live: liveArea(v.x, v.y), mine };
}

test('nobody knows food at the start; everybody finds some, eats and gets hungry again', () => {
  // meadow and desert
  for (const region of [[-3, -4], null]) {
    const { sim, live, mine } = setup(region);
    sim.step(new Set());
    for (const { state } of mine()) assert.equal(foodStrengths(state.memory).size, 0);
    const ate = new Set();
    for (let i = 0; i < 3000; i++) {
      sim.step(live);
      for (const { person, state } of mine())
        if (!ate.has(person.id) && state.log.some((l) => l.text.startsWith('Esse '))) {
          assert.ok(foodStrengths(state.memory).size > 0);
          ate.add(person.id);
        }
    }
    assert.equal(ate.size, mine().length);
    assert.ok(sim.toSave().food.length > 0);
  }
});

// One NPC alone at a place of the test's choice, hungry and without other needs
function alone() {
  const s = setup();
  s.sim.activateVillage(s.v.rx, s.v.ry);
  const [first, ...others] = [...s.sim.states.keys()].sort();
  for (const id of others) s.sim.states.delete(id);
  const state = s.sim.states.get(first);
  state.needs = { thirst: 0, hunger: 9000, fatigue: 0, social: 0, quiet: 0 };
  return { ...s, state, texts: () => state.log.map((l) => l.text).join('\n') };
}

test('hungry without knowledge: search, discover, eat, remember', () => {
  const { sim, state, live, texts } = alone();
  for (let i = 0; i < 1500 && !/Esse /.test(texts()); i++) {
    sim.step(live);
    state.needs.thirst = 0;
  }
  const order = [/Weiß nicht, wo es Essen gibt, suche\./, /Entdecke /, /Esse /].map((r) =>
    texts().search(r),
  );
  assert.ok(order[0] >= 0 && order[0] < order[1] && order[1] < order[2], texts());
  assert.ok(state.needs.hunger < 9000);
  assert.ok(state.memory.short.some((e) => e.action === 'eat' && isFoodPlace(e.place)));
});

test('an empty place is remembered as empty and skipped for 600 ticks', () => {
  const { sim, state, live, v, texts } = alone();
  const layout = sim.world.village(v.rx, v.ry);
  const i = layout.objects.findIndex((id) => id !== KEEP && plantOf(OBJECTS[id]) === 'bush');
  const at = {
    x: layout.x0 + (i % layout.size),
    y: layout.y0 + Math.floor(i / layout.size),
    kind: 'bush',
  };
  const place = sim.food.placeOf(at);
  // Everything in the village is harvested
  layout.objects.forEach((id, k) => {
    if (id !== KEEP && plantOf(OBJECTS[id]))
      sim.food.harvest(layout.x0 + (k % layout.size), layout.y0 + Math.floor(k / layout.size));
  });
  remember(state.memory, {
    t: 0,
    kind: 'told',
    place,
    from: { look: { body: [0, 0] }, name: 'Berta' },
  });
  const goals = [];
  let since = null;
  for (let k = 0; k < 850; k++) {
    sim.step(live);
    state.needs.thirst = 0;
    if (since === null && state.skip.length) since = sim.tick;
    else if (since && sim.tick < since + 600) goals.push(state.goal?.action);
  }
  assert.ok(since, texts());
  assert.match(texts(), /Hier ist alles abgeerntet\./);
  assert.ok(goals.includes('search') && !goals.includes('eat'));
  assert.ok(state.memory.short.some((e) => e.kind === 'empty' && e.place === place));
});

test('at the border of the live area nobody waits forever on the way to food', () => {
  const { sim, v, mine } = setup();
  const shifted = liveArea(v.x + 96, v.y);
  const still = new Map();
  for (let i = 0; i < 4000; i++) {
    sim.step(shifted);
    for (const { person, state } of mine()) {
      const [x, y, n] = still.get(person.id) ?? [];
      const g = state.goal;
      const same = g?.action === 'eat' && g.phase === 'walk' && x === state.x && y === state.y;
      still.set(person.id, [state.x, state.y, same ? n + 1 : 0]);
      assert.ok(!same || n < 20 || !shifted.has(chunkOf(state)), person.id);
    }
  }
});

test('save in the middle of a meal: the same course afterwards', () => {
  const { sim, live, mine } = setup();
  const eating = () =>
    mine().some(({ state: { goal: g } }) => g?.action === 'eat' && g.phase === 'act');
  for (let i = 0; i < 3000 && !(eating() && sim.food.left.size > 3); i++) sim.step(live);
  assert.ok(eating());
  const save = parseSave(serializeSave(createSave({ seed: SEED, ...sim.toSave() })));
  const other = new Simulation(new World(SEED), { saved: save, characterLayers });
  for (let i = 0; i < 500; i++) {
    sim.step(live);
    other.step(live);
  }
  assert.deepEqual(other.toSave(), sim.toSave());
});
