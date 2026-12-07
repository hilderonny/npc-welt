import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPath } from '../app/js/sim/path.mjs';
import { residents } from '../app/js/sim/residents.mjs';
import { Simulation, liveArea } from '../app/js/sim/simulation.mjs';
import { createSave, parseSave, serializeSave } from '../app/js/core/savegame.mjs';
import { World } from '../app/js/world/world.mjs';

const SEED = 20261204;

function setup(npcOverrides = {}) {
  const world = new World(SEED);
  const v = world.nearestVillage(0, 0);
  return { world, v, sim: new Simulation(world, { npcOverrides }), live: liveArea(v.x, v.y) };
}

test('Wegfindung umgeht Hindernisse und meldet Unerreichbares', () => {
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

test('Bewohner: deterministisch, eindeutige Ids, mit Zuhause und Persönlichkeit', () => {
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

test('Überschreibungen für NPCs: Name, Persönlichkeit, entfernen', () => {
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

test('NPCs handeln: trinken, essen, schlafen; Log und Bedürfnisse bleiben im Rahmen', () => {
  const { sim, live, v } = setup();
  for (let i = 0; i < 3000; i++) sim.step(live);
  const mine = [...sim.npcs()].filter((n) => n.person.village === v.id);
  assert.ok(mine.length > 0);
  const text = mine.flatMap((n) => n.state.log.map((l) => l.text)).join('\n');
  for (const word of ['Getrunken', 'Satt', 'Ausgeschlafen']) assert.match(text, new RegExp(word));
  for (const { state } of mine)
    for (const val of Object.values(state.needs)) assert.ok(val >= 0 && val <= 10000);
});

test('Außerhalb des Live-Bereichs ist alles eingefroren', () => {
  const { sim, live, v } = setup();
  for (let i = 0; i < 50; i++) sim.step(live);
  const before = JSON.stringify(sim.toSave().npcs);
  const far = liveArea(v.x + 100000, v.y);
  for (let i = 0; i < 50; i++) sim.step(far);
  // Ferne Dörfer kommen hinzu, die bisherigen NPCs bleiben unverändert
  const ids = new Set(JSON.parse(before).map((n) => n.id));
  const after = sim.toSave().npcs.filter((n) => ids.has(n.id));
  assert.equal(JSON.stringify(after), before);
});

test('gleicher Verlauf bei gleichem Live-Bereich; Spielstand setzt exakt fort', () => {
  const a = setup();
  const b = setup();
  for (let i = 0; i < 600; i++) {
    a.sim.step(a.live);
    b.sim.step(b.live);
  }
  assert.deepEqual(a.sim.toSave(), b.sim.toSave());
  // Export → Import (wie auf einem anderen Gerät) → weiter
  const save = parseSave(serializeSave(createSave({ seed: SEED, ...a.sim.toSave() })));
  const world = new World(SEED);
  const c = new Simulation(world, { saved: save });
  for (let i = 0; i < 600; i++) {
    a.sim.step(a.live);
    c.step(a.live);
  }
  assert.deepEqual(c.toSave(), a.sim.toSave());
});

test('entfernte NPCs fallen beim Laden aus dem Spielstand', () => {
  const { sim, live } = setup();
  for (let i = 0; i < 5; i++) sim.step(live);
  const saved = sim.toSave();
  const gone = saved.npcs[0].id;
  const c = new Simulation(new World(SEED), { saved, npcOverrides: { [gone]: { remove: true } } });
  assert.ok(!c.toSave().npcs.some((n) => n.id === gone));
  assert.equal(c.toSave().npcs.length, saved.npcs.length - 1);
});

test('Detailansicht: Texte, Prozentwerte, Log neueste zuerst; Denkblase nach Entscheidung', async () => {
  const { describeNpc, activityText } = await import('../app/js/sim/describe.mjs');
  const { sim, live } = setup();
  for (let i = 0; i < 300; i++) sim.step(live);
  const { person, state } = [...sim.npcs()].find((n) => n.state.log.length > 2);
  const d = describeNpc(person, state, { villageName: 'Testdorf', logLimit: 2 });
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
  // Denkblase: direkt nach einem neuen Ziel
  const s2 = setup();
  s2.sim.step(s2.live);
  const thinking = [...s2.sim.npcs()].filter((n) => s2.sim.isThinking(n.person.id));
  assert.ok(thinking.length > 0);
  for (let i = 0; i < 10; i++) s2.sim.step(far(s2.v));
  assert.ok(!s2.sim.isThinking(thinking[0].person.id));
});

const far = (v) => liveArea(v.x + 100000, v.y);
