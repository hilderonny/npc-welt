import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSave, parseSave, serializeSave } from '../app/js/core/savegame.mjs';

test('export and import give the same save', () => {
  const save = createSave({
    seed: 99,
    tick: 12,
    camera: { x: 1.5, y: -3, level: 1 },
    rng: { sim: [1, 2, 3, 4] },
  });
  assert.deepEqual(parseSave(serializeSave(save)), save);
});

test('invalid files are rejected', () => {
  assert.throws(() => parseSave('kein json'), /keine JSON/);
  assert.throws(() => parseSave('{"format":"anders"}'), /Dateiformat/);
  const newer = { ...createSave({ seed: 1 }), version: 999 };
  assert.throws(() => parseSave(JSON.stringify(newer)), /neuer/);
  const broken = { ...createSave({ seed: 1 }), camera: null };
  assert.throws(() => parseSave(JSON.stringify(broken)), /Kamera/);
  const badNpc = { ...createSave({ seed: 1 }), npcs: [{ id: 'npc:0:0:1', x: 1.5 }] };
  assert.throws(() => parseSave(JSON.stringify(badNpc)), /NPC 1/);
});

test('save version 1 is migrated', () => {
  const v1 = { ...createSave({ seed: 5 }), version: 1 };
  const save = parseSave(JSON.stringify(v1));
  assert.equal(save.version, 4);
  assert.deepEqual(save.npcs, []);
});

test('save version 2 is migrated (M4: speaking)', () => {
  const npc = {
    id: 'npc:0:0:1',
    x: 3,
    y: 4,
    inside: false,
    needs: { thirst: 1, hunger: 2, fatigue: 3 },
    goal: null,
    wait: 0,
    weights: { drink: 900 },
    rng: [1, 2, 3, 4],
    log: [],
  };
  const v2 = { ...createSave({ seed: 5 }), version: 2, npcs: [npc] };
  const [n] = parseSave(JSON.stringify(v2)).npcs;
  assert.deepEqual(n.needs, { thirst: 1, hunger: 2, fatigue: 3, social: 0, quiet: 0 });
  assert.equal(n.weights.drink, 900);
  assert.equal(n.weights.talk, 1000);
  assert.equal(n.noise, 0);
  assert.deepEqual(n.heard, []);
  // stored as version 3 but never migrated (faulty version): gets repaired
  const unmigrated = { ...npc, needs: { ...npc.needs, social: null, quiet: null } };
  const [r] = parseSave(
    JSON.stringify({ ...createSave({ seed: 5 }), version: 3, npcs: [unmigrated] }),
  ).npcs;
  assert.deepEqual(r.needs, { thirst: 1, hunger: 2, fatigue: 3, social: 0, quiet: 0 });
  assert.deepEqual([r.noise, r.noiseAt, r.heard, r.weights.hush], [0, null, [], 1000]);
  const bad = { ...createSave({ seed: 5 }), npcs: [{ ...n, noiseAt: 'hier' }] };
  assert.throws(() => parseSave(JSON.stringify(bad)), /NPC 1: Lärm/);
});

test('save version 3 is migrated (M5a: memory)', () => {
  const npc = {
    id: 'npc:0:0:1',
    x: 3,
    y: 4,
    inside: false,
    needs: { thirst: 1, hunger: 2, fatigue: 3, social: 4, quiet: 5 },
    noise: 0,
    noiseAt: null,
    heard: [{ act: 'greet', speaker: 'npc:0:0:2', name: 'Berta', understood: true }],
    said: 7,
    hushed: -100,
    goal: null,
    wait: 0,
    weights: {},
    rng: [1, 2, 3, 4],
    log: [],
  };
  const v3 = { ...createSave({ seed: 5 }), version: 3, npcs: [npc] };
  const [n] = parseSave(JSON.stringify(v3)).npcs;
  assert.equal(n.memory, null);
  assert.deepEqual([n.heard[0].intro, n.heard[0].called], [false, null]);
  assert.equal(n.said, 7);
  const load = (memory) =>
    parseSave(JSON.stringify({ ...createSave({ seed: 5 }), npcs: [{ ...n, memory }] }));
  load({ short: [], persons: [], places: [] });
  assert.throws(() => load({ short: [], persons: [] }), /NPC 1: Gedächtnis/);
  assert.throws(() => load({ short: [], persons: [{ name: 'A' }], places: [] }), /Gedächtnis/);
});
