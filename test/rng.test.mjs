import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng, hash32, hashString } from '../app/js/core/rng.mjs';

test('hash32 ist deterministisch und hängt von allen Werten ab', () => {
  assert.equal(hash32(1, 2, 3), hash32(1, 2, 3));
  assert.notEqual(hash32(1, 2, 3), hash32(1, 3, 2));
  assert.equal(hashString('Alma'), hashString('Alma'));
});

test('feste Referenzwerte (dürfen sich nie ändern, sonst sehen Welten anders aus)', () => {
  assert.equal(hash32(0), 3391487368);
  const r = new Rng(42);
  assert.deepEqual([r.nextUint(), r.nextUint()], [1842283391, 978666569]);
});

test('Zustand speichern und fortsetzen ergibt dieselbe Folge', () => {
  const a = new Rng(7);
  a.nextUint();
  const b = Rng.fromState(JSON.parse(JSON.stringify(a.state())));
  for (let i = 0; i < 100; i++) assert.equal(a.nextUint(), b.nextUint());
});
