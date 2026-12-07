import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSave, parseSave, serializeSave } from '../app/js/core/savegame.mjs';

test('Export und Import ergeben denselben Spielstand', () => {
  const save = createSave({
    seed: 99,
    tick: 12,
    camera: { x: 1.5, y: -3, level: 1 },
    rng: { sim: [1, 2, 3, 4] },
  });
  assert.deepEqual(parseSave(serializeSave(save)), save);
});

test('ungültige Dateien werden abgelehnt', () => {
  assert.throws(() => parseSave('kein json'), /keine JSON/);
  assert.throws(() => parseSave('{"format":"anders"}'), /Dateiformat/);
  const newer = { ...createSave({ seed: 1 }), version: 999 };
  assert.throws(() => parseSave(JSON.stringify(newer)), /neuer/);
  const broken = { ...createSave({ seed: 1 }), camera: null };
  assert.throws(() => parseSave(JSON.stringify(broken)), /Kamera/);
  const badNpc = { ...createSave({ seed: 1 }), npcs: [{ id: 'npc:0:0:1', x: 1.5 }] };
  assert.throws(() => parseSave(JSON.stringify(badNpc)), /NPC 1/);
});

test('Spielstand Version 1 wird migriert', () => {
  const v1 = { ...createSave({ seed: 5 }), version: 1 };
  const save = parseSave(JSON.stringify(v1));
  assert.equal(save.version, 3);
  assert.deepEqual(save.npcs, []);
});

test('Spielstand Version 2 wird migriert (Stufe 4: Sprechen)', () => {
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
  // als Version 3 gespeichert, aber nie migriert (fehlerhafte Version): wird repariert
  const unmigrated = { ...npc, needs: { ...npc.needs, social: null, quiet: null } };
  const [r] = parseSave(JSON.stringify({ ...createSave({ seed: 5 }), npcs: [unmigrated] })).npcs;
  assert.deepEqual(r.needs, { thirst: 1, hunger: 2, fatigue: 3, social: 0, quiet: 0 });
  assert.deepEqual([r.noise, r.noiseAt, r.heard, r.weights.hush], [0, null, [], 1000]);
  const bad = { ...createSave({ seed: 5 }), npcs: [{ ...n, noiseAt: 'hier' }] };
  assert.throws(() => parseSave(JSON.stringify(bad)), /NPC 1: Lärm/);
});
