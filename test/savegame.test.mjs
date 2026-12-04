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
  assert.equal(save.version, 2);
  assert.deepEqual(save.npcs, []);
});
