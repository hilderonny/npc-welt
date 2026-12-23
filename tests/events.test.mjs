import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANGE, deliver, isqrt, missChance, obstacles } from '../app/js/sim/events.mjs';
import { Rng } from '../app/js/core/rng.mjs';

const open = () => true;
let seq = 0;
const ev = (o) => ({
  seq: seq++,
  tick: 1,
  kind: 'speech',
  act: 'greet',
  speaker: 'a',
  name: 'A',
  target: null,
  x: 0,
  y: 0,
  inside: false,
  home: null,
  volume: 2,
  text: 'Hallo',
  topic: null,
  ...o,
});
const listener = (id, x, y, o = {}) => ({
  id,
  x,
  y,
  inside: false,
  home: null,
  asleep: false,
  partner: null,
  state: { noise: 0, noiseAt: null, heard: [] },
  ...o,
});
const run = (events, ls, isFree = open) => {
  const rngs = new Map(ls.map((l) => [l.id, new Rng(l.id.length)]));
  deliver(events, ls, { isFree, rngOf: (id) => rngs.get(id) });
  return ls;
};

test('isqrt and Bresenham obstacles', () => {
  assert.deepEqual([0, 1, 3, 4, 15, 16, 17].map(isqrt), [0, 1, 1, 2, 3, 4, 4]);
  const wall = (x) => x !== 3;
  assert.equal(obstacles(wall, 0, 0, 6, 0), 1);
  assert.equal(obstacles(wall, 0, 0, 3, 0), 0); // the end point does not count
  assert.equal(obstacles(open, 0, 0, 5, 7), 0);
  assert.equal(obstacles(open, 2, 3, 2, 3), 0); // same tile
});

test('range per volume; own speech act is not heard', () => {
  for (const volume of [1, 2, 3]) {
    const r = RANGE[volume];
    const [me, near, far] = run(
      [ev({ volume })],
      [listener('a', 0, 0), listener('b', r, 0), listener('c', r + 1, 0)],
    );
    assert.equal(me.state.heard.length, 0);
    assert.equal(me.state.noise, 0);
    assert.equal(near.state.heard.length, 1, `volume ${volume}`);
    assert.equal(far.state.heard.length, 0);
  }
});

test('house separates from outside; obstacles dampen; sleepers hear nothing', () => {
  const [out, inA, inB] = run(
    [ev({ inside: true, home: 'h1' })],
    [
      listener('b', 0, 1),
      listener('c', 0, 0, { inside: true, home: 'h1' }),
      listener('d', 0, 0, { inside: true, home: 'h2' }),
    ],
  );
  assert.deepEqual(
    [out, inA, inB].map((l) => l.state.heard.length),
    [0, 1, 0],
  );
  const wall = (x) => x !== 2;
  const [b, c] = run([ev({ volume: 1 })], [listener('b', 4, 0), listener('c', 0, 4)], wall);
  assert.equal(b.state.heard.length, 0);
  assert.equal(c.state.heard.length, 1);
  const [z] = run([ev({})], [listener('z', 1, 0, { asleep: true })]);
  assert.equal(z.state.heard.length, 0);
});

test('noise: smoothed, own conversation does not count, centre', () => {
  const [bystander, addressed, partner] = run(
    [ev({ target: 'c' })],
    [listener('b', 1, 0), listener('c', 0, 1), listener('d', 1, 1, { partner: 'a' })],
  );
  assert.ok(bystander.state.noise > 0);
  assert.deepEqual(bystander.state.noiseAt, [0, 0]);
  assert.equal(addressed.state.noise, 0);
  assert.equal(partner.state.noise, 0);
  // without new events the noise fades
  const before = bystander.state.noise;
  run([], [bystander]);
  assert.ok(bystander.state.noise < before);
  for (let i = 0; i < 100; i++) run([], [bystander]);
  assert.equal(bystander.state.noise, 0);
  assert.equal(bystander.state.noiseAt, null);
});

test('understanding drops with noise; ring buffer is limited', () => {
  assert.equal(missChance(3000), 0);
  assert.equal(missChance(6300), 23);
  assert.equal(missChance(10000), 60);
  const l = listener('b', 1, 0);
  l.state.noise = 9000;
  const events = Array.from({ length: 12 }, (_, i) => ev({ speaker: `s${i}`, volume: 3 }));
  run(events, [l]);
  assert.equal(l.state.heard.length, 8);
  assert.ok(l.state.heard.some((h) => !h.understood));
  // quiet surroundings: everything understood
  const q = listener('q', 1, 0);
  run([ev({})], [q]);
  assert.equal(q.state.heard[0].understood, true);
});

test('delivery is deterministic', () => {
  const make = () => [listener('b', 2, 0), listener('c', 0, 3)];
  const events = Array.from({ length: 6 }, (_, i) => ev({ speaker: `s${i}`, x: i, volume: 3 }));
  const a = run(events, make());
  const b = run(events, make());
  assert.deepEqual(
    a.map((l) => l.state),
    b.map((l) => l.state),
  );
});
