import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPath } from '../app/js/sim/path.mjs';
import { agoText, describeMemory } from '../app/js/sim/describe.mjs';
import { npcId, residents } from '../app/js/sim/residents.mjs';
import { Simulation, liveArea } from '../app/js/sim/simulation.mjs';
import { createSave, parseSave, serializeSave } from '../app/js/core/savegame.mjs';
import { World } from '../app/js/world/world.mjs';
import { characterLayers } from './layers.mjs';

const SEED = 20261204;

function setup(npcOverrides = {}) {
  const world = new World(SEED);
  const v = world.nearestVillage(0, 0);
  return {
    world,
    v,
    sim: new Simulation(world, { npcOverrides, characterLayers }),
    live: liveArea(v.x, v.y),
  };
}

test('path finding avoids obstacles and reports unreachable targets', () => {
  const wall = (x, y) => !(x === 5 && y > -10 && y < 10);
  const path = findPath(wall, 0, 0, 10, 0);
  assert.equal(path.at(-1).join(), '10,0');
  assert.ok(path.length > 10 && path.every(([x, y]) => wall(x, y)));
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1];
    const [bx, by] = path[i];
    assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1);
  }
  assert.equal(
    findPath((x) => x !== 5, 0, 0, 5, 0),
    null,
  );
  assert.deepEqual(
    findPath(() => true, 3, 3, 3, 3),
    [],
  );
});

test('residents: deterministic, unique ids, with home and personality', () => {
  const { world, v } = setup();
  const layout = world.village(v.rx, v.ry);
  const a = residents(SEED, layout);
  assert.deepEqual(a, residents(SEED, layout));
  assert.ok(a.length >= layout.buildings.filter((b) => b.type === 'house').length);
  assert.equal(new Set(a.map((p) => p.id)).size, a.length);
  assert.equal(new Set(a.map((p) => p.name)).size, a.length);
  for (const p of a) {
    assert.ok(layout.buildings.some((b) => b.id === p.home && b.type === 'house'));
    assert.equal(Object.keys(p.personality).length, 4);
  }
});

test('residents are the same as before M13 (random numbers of field work are still drawn)', () => {
  const { world, v } = setup();
  const list = residents(SEED, world.village(v.rx, v.ry));
  assert.deepEqual(
    list.map((p) => `${p.name} ${Object.values(p.rates).join('/')}`),
    RESIDENTS,
  );
  assert.equal(list[0].id, npcId(v.id, 0));
});

test('overrides for NPCs: name, personality, removal', () => {
  const { world, v } = setup();
  const [first, second] = residents(SEED, world.village(v.rx, v.ry));
  const list = residents(SEED, world.village(v.rx, v.ry), {
    [first.id]: { name: 'Alma', personality: { curiosity: 100 } },
    [second.id]: { remove: true },
  });
  assert.equal(list[0].name, 'Alma');
  assert.equal(list[0].personality.curiosity, 100);
  assert.ok(!list.some((p) => p.id === second.id));
});

test('NPCs act: drink, eat, sleep; log and needs stay within bounds', () => {
  const { sim, live, v } = setup();
  for (let i = 0; i < 3000; i++) sim.step(live);
  const mine = [...sim.npcs()].filter((n) => n.person.village === v.id);
  assert.ok(mine.length > 0);
  const text = mine.flatMap((n) => n.state.log.map((l) => l.text)).join('\n');
  for (const word of ['Getrunken', 'Bin satt', 'Ausgeschlafen'])
    assert.match(text, new RegExp(word));
  for (const { state } of mine)
    for (const val of Object.values(state.needs)) assert.ok(val >= 0 && val <= 10000);
});

test('everything outside the live area is frozen', () => {
  const { sim, live, v } = setup();
  for (let i = 0; i < 50; i++) sim.step(live);
  const before = JSON.stringify(sim.toSave().npcs);
  const far = liveArea(v.x + 100000, v.y);
  for (let i = 0; i < 50; i++) sim.step(far);
  // Distant villages are added, the existing NPCs stay unchanged
  const ids = new Set(JSON.parse(before).map((n) => n.id));
  const after = sim.toSave().npcs.filter((n) => ids.has(n.id));
  assert.equal(JSON.stringify(after), before);
});

test('same course for the same live area; a save resumes exactly', () => {
  const a = setup();
  const b = setup();
  for (let i = 0; i < 600; i++) {
    a.sim.step(a.live);
    b.sim.step(b.live);
  }
  assert.deepEqual(a.sim.toSave(), b.sim.toSave());
  // Export → import (as on another device) → continue
  const save = parseSave(serializeSave(createSave({ seed: SEED, ...a.sim.toSave() })));
  const world = new World(SEED);
  const c = new Simulation(world, { saved: save, characterLayers });
  for (let i = 0; i < 600; i++) {
    a.sim.step(a.live);
    c.step(a.live);
  }
  assert.deepEqual(c.toSave(), a.sim.toSave());
});

test('removed NPCs are dropped from the save on load', () => {
  const { sim, live } = setup();
  for (let i = 0; i < 5; i++) sim.step(live);
  const saved = sim.toSave();
  const gone = saved.npcs[0].id;
  const c = new Simulation(new World(SEED), {
    saved,
    npcOverrides: { [gone]: { remove: true } },
    characterLayers,
  });
  assert.ok(!c.toSave().npcs.some((n) => n.id === gone));
  assert.equal(c.toSave().npcs.length, saved.npcs.length - 1);
});

test('detail view: texts, percentages, newest log first; thinking bubble after a decision', async () => {
  const { describeNpc, activityText } = await import('../app/js/sim/describe.mjs');
  const { sim, live, v, world } = setup();
  for (let i = 0; i < 300; i++) sim.step(live);
  const { person, state } = [...sim.npcs()].find((n) => n.state.log.length > 2);
  const village = world.village(v.rx, v.ry);
  const d = describeNpc(person, state, { village, tick: sim.tick, logLimit: 2 });
  assert.equal(d.name, person.name);
  assert.deepEqual(
    d.needs.map((n) => n.label),
    ['Durst', 'Hunger', 'Müdigkeit', 'Geselligkeit', 'Ruhebedarf'],
  );
  for (const n of d.needs) assert.ok(n.percent >= 0 && n.percent <= 100);
  assert.equal(d.traits.length, 4);
  assert.equal(d.log.length, 2);
  assert.ok(d.log[0].t >= d.log[1].t);
  assert.equal(typeof activityText(state), 'string');
  assert.equal(activityText({ ...state, goal: null, wait: 0, inside: false }), 'Überlegt');
  // Thinking bubble: right after a new goal
  const s2 = setup();
  s2.sim.step(s2.live);
  const thinking = [...s2.sim.npcs()].filter((n) => s2.sim.isThinking(n.person.id));
  assert.ok(thinking.length > 0);
  for (let i = 0; i < 10; i++) s2.sim.step(far(s2.v));
  assert.ok(!s2.sim.isThinking(thinking[0].person.id));
});

const far = (v) => liveArea(v.x + 100000, v.y);

test('memory: only the household is known at the start; sleep empties the short-term memory', () => {
  const { sim, live, v } = setup();
  sim.step(new Set());
  sim.activateVillage(v.rx, v.ry);
  for (const { person, state } of sim.npcs()) {
    const mates = [...sim.people.values()].filter((p) => p.home === person.home && p !== person);
    assert.deepEqual(
      state.memory.persons.map((p) => p.name).sort(),
      mates.map((p) => p.name).sort(),
    );
    assert.deepEqual(
      state.memory.places.map((p) => p.place),
      [person.home, `${person.village}:well`],
    );
  }
  const slept = [];
  const logged = new Map();
  for (let i = 0; i < 4000; i++) {
    sim.step(live);
    for (const { person, state } of sim.npcs()) {
      const last = state.log.at(-1);
      if (
        !/^Im Schlaf verarbeitet: \d+ Erinnerung(en)? gefestigt, \d+ vergessen\.$/.test(last.text)
      )
        continue;
      if (logged.get(person.id) === last.t) continue;
      logged.set(person.id, last.t);
      assert.equal(state.memory.short.length, 0);
      slept.push(person.id);
    }
  }
  assert.ok(slept.length > 0);
  // Names are learned from others
  const learned = [...sim.npcs()].flatMap((n) =>
    n.state.memory.persons.filter((p) => !p.household && p.name),
  );
  assert.ok(learned.length > 0);
});

test('a removed partner ends the saved conversation', () => {
  const { sim, live } = setup();
  sim.step(live);
  const saved = sim.toSave();
  const [a, b] = saved.npcs;
  a.goal = { action: 'reply', phase: 'act', path: [], partner: b.id, partnerName: null };
  a.heard = [{ act: 'greet', speaker: b.id, understood: true, intro: false, called: null }];
  const load = (npcOverrides) =>
    new Simulation(new World(SEED), { saved, npcOverrides, characterLayers }).states.get(a.id);
  assert.equal(load({}).goal.partner, b.id);
  assert.equal(load({}).heard.length, 1);
  const alone = load({ [b.id]: { remove: true } });
  assert.equal(alone.goal, null);
  assert.deepEqual(alone.heard, []);
});

test('detail view: memories as text', () => {
  const look = { body: [0, 0] };
  const person = { home: 'village:0:0:house0' };
  const village = {
    id: 'village:0:0',
    name: 'Testdorf',
    x: 0,
    y: 0,
    buildings: [{ id: 'village:0:0:field0', type: 'field', x: 10, y: -2, w: 4, h: 4 }],
  };
  const known = (o) => ({ look, household: false, place: 'village:0:0:well', seen: 0, ...o });
  const entry = (o) => ({ look: null, name: null, place: 'village:0:0:field0', ...o });
  const m = describeMemory(
    person,
    {
      persons: [
        known({ name: 'Agnes', strength: 900 }),
        known({ name: null, strength: 3000 }),
        known({ name: 'Karl', strength: 9000, household: true, seen: 480 }),
      ],
      places: [
        { place: 'village:0:0:field0', seen: 0, strength: 5000, from: 'self' },
        { place: person.home, seen: 480, strength: 9000, from: 'self' },
        { place: 'bush:-1:-4', seen: 720, strength: 800, from: { look, name: 'Berta' } },
      ],
      short: [
        entry({ kind: 'did', action: 'work' }),
        entry({ kind: 'did', action: 'eat', place: 'herb:3:0' }),
        entry({ kind: 'empty' }),
        entry({ kind: 'found', place: 'herb:3:0' }),
        entry({ kind: 'told', place: 'bush:-1:-4', from: { look, name: 'Berta' } }),
        entry({ kind: 'seen', look }),
        entry({ kind: 'noise', place: 'village:0:0:well' }),
        entry({ kind: 'named', look, name: 'Gerda' }),
        entry({ kind: 'talked', look, name: 'Gerda', place: 'village:0:0' }),
      ],
    },
    village,
    1440,
  );
  assert.deepEqual(
    m.persons.map((p) => [p.name, p.text, p.dots]),
    [
      ['Karl', 'wohnt im selben Haus · vor 4 min', 5],
      ['Unbekannt', 'am Brunnen · vor 6 min', 2],
      ['Agnes?', 'am Brunnen · vor 6 min', 1],
    ],
  );
  assert.deepEqual(
    m.places.map((p) => p.name),
    ['Zuhause', 'Feld im Osten', 'Beeren im Norden'],
  );
  assert.equal(m.places[2].text, 'von Berta gehört · vor 3 min');
  assert.deepEqual(m.short, [
    'Mit Gerda in Testdorf geredet',
    'Gerda kennengelernt',
    'Lärm am Brunnen',
    'Jemand Unbekanntes auf dem Feld gesehen',
    'Von Berta gehört: Beeren im Norden',
    'Kräuter im Osten entdeckt',
    'Auf dem Feld nichts gefunden',
    'Bei den Kräutern gegessen',
    'Auf dem Feld gearbeitet',
  ]);
  assert.deepEqual([0, 239, 240, 14399, 14400].map(agoText), [
    'gerade eben',
    'gerade eben',
    'vor 1 min',
    'vor 59 min',
    'vor 1 h',
  ]);
});

const RESIDENTS = [
  'Erna 10/5/6',
  'Karl 8/7/3',
  'Gerda 8/6/4',
  'Edgar 11/6/6',
  'Lotte 14/6/5',
  'Jakob 12/7/3',
  'Agnes 10/7/6',
  'Clara 14/8/4',
  'Selma 9/8/6',
  'Tilda 12/7/5',
  'Walter 11/9/3',
  'Wilma 13/9/5',
];
