import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SHORT_MAX,
  consolidate,
  dots,
  initialMemory,
  recognise,
  remember,
  similarity,
} from '../app/js/sim/memory.mjs';

const look = (i, o = {}) => ({ body: [0, i], legs: [3, i], torso: [6, i], ...o });
const empty = () => initialMemory({ tick: 0, home: 'h', housemates: [], places: [] });
const person = (l, name, strength, o = {}) => ({
  look: l,
  name,
  household: false,
  place: 'p',
  seen: 0,
  strength,
  from: 'self',
  ...o,
});
const seen = (m, l, t, name = null) => remember(m, { t, kind: 'seen', place: 'p', look: l, name });

test('initial memory: household with names, home and well', () => {
  const m = initialMemory({
    tick: 5,
    home: 'h',
    housemates: [{ look: look(1), name: 'Karl' }],
    places: ['h', 'w'],
  });
  assert.deepEqual(m.persons, [
    person(look(1), 'Karl', 8000, { household: true, place: 'h', seen: 5 }),
  ]);
  assert.deepEqual(
    m.places.map((p) => p.place),
    ['h', 'w'],
  );
});

test('the same experience is merged, at most 5 times', () => {
  const m = empty();
  for (let t = 1; t <= 7; t++) seen(m, look(1), t);
  seen(m, look(2), 8);
  remember(m, { t: 9, kind: 'did', place: 'p', action: 'eat' });
  remember(m, { t: 10, kind: 'did', place: 'p', action: 'work' });
  seen(m, look(1), 11, 'Karl');
  assert.deepEqual(
    m.short.map((e) => [e.t, e.kind, e.n, e.name]),
    [
      [8, 'seen', 1, null],
      [9, 'did', 1, null],
      [10, 'did', 1, null],
      [11, 'seen', 5, 'Karl'],
    ],
  );
});

test('a full short-term memory drops the least important, the oldest first', () => {
  const m = empty();
  remember(m, { t: 0, kind: 'talked', place: 'p', look: look(0) });
  for (let i = 1; i < SHORT_MAX; i++) seen(m, look(i), i);
  seen(m, look(1), 50); // counts twice now
  seen(m, look(99), 51);
  assert.equal(m.short.length, SHORT_MAX);
  assert.ok(!m.short.some((e) => e.t === 2));
  assert.ok(m.short.some((e) => e.kind === 'talked'));
  assert.ok(m.short.some((e) => e.t === 50));
  // The new entry counts too: too unimportant for a memory full of conversations
  const busy = empty();
  for (let i = 0; i < SHORT_MAX; i++)
    remember(busy, { t: i, kind: 'talked', place: 'p', look: look(i) });
  seen(busy, look(99), 60);
  assert.ok(!busy.short.some((e) => e.kind === 'seen'));
});

test('similarity counts equal layers, missing ones too', () => {
  assert.equal(similarity(look(1), look(1)), 10);
  assert.equal(similarity(look(1), look(2)), 5); // hair and hat missing in both
  assert.equal(similarity(look(1, { hat: [1, 1] }), look(1)), 8);
});

test('recognition: exact before similar, only faded persons are mixed up', () => {
  const m = empty();
  assert.equal(recognise(m, look(1)), null);
  m.persons = [person(look(2), 'Agnes', 1900), person(look(3), 'Berta', 9000)];
  assert.equal(recognise(m, look(3)).name, 'Berta');
  assert.deepEqual(recognise(m, look(4)), { look: look(2), name: 'Agnes' });
  // Ties: stronger first; more similar beats stronger
  m.persons.push(person(look(5), 'Clara', 1950));
  assert.equal(recognise(m, look(4)).name, 'Clara');
  m.persons.push(person(look(4, { torso: [6, 9] }), 'Dora', 400));
  assert.equal(recognise(m, look(4)).name, 'Dora');
  // A face without a name can still be mixed up, with a name no more
  seen(m, look(4), 1);
  assert.equal(recognise(m, look(4)).name, 'Dora');
  remember(m, { t: 2, kind: 'named', place: 'p', look: look(4), name: 'Emma' });
  assert.equal(recognise(m, look(4)).name, 'Emma');
  // Too strong, nameless or too different: a stranger
  m.short = [];
  m.persons = [person(look(2), 'Agnes', 2000), person(look(3), null, 500)];
  assert.equal(recognise(m, look(4)), null);
  seen(m, look(4), 3);
  assert.deepEqual(recognise(m, look(4)), { look: look(4), name: null });
  m.short = [];
  m.persons = [person(look(2, { hat: [1, 1] }), 'Agnes', 500)];
  assert.equal(recognise(m, look(4)), null);
});

test('consolidation strengthens, fades and forgets; the household stays', () => {
  const m = initialMemory({
    tick: 0,
    home: 'h',
    housemates: [{ look: look(1), name: 'Karl' }],
    places: ['h', 'w'],
  });
  m.persons[0].strength = 310;
  m.persons.push(person(look(2), 'Agnes', 9900), person(look(3), 'Berta', 310));
  remember(m, { t: 3, kind: 'talked', place: 'w', look: look(2), name: 'Agnes' });
  remember(m, { t: 4, kind: 'named', place: 'w', look: look(4), name: 'Dora' });
  seen(m, look(5), 5); // too weak to stay
  remember(m, { t: 6, kind: 'did', place: 'w', action: 'drink' });
  const result = consolidate(m);
  assert.deepEqual(
    m.persons.map((p) => [p.name, p.strength, p.seen]),
    [
      ['Karl', 217, 0],
      ['Agnes', 10000, 3],
      ['Dora', 800, 4],
    ],
  );
  assert.deepEqual(
    m.places.map((p) => [p.place, p.strength]),
    [
      ['h', 5600],
      ['w', 8600],
    ],
  );
  assert.deepEqual(result, { strengthened: 3, forgotten: 2 });
  assert.deepEqual(m.short, []);
});

test('long-term capacity: the weakest go, never the household', () => {
  const m = empty();
  m.persons = Array.from({ length: 22 }, (_, i) => person(look(i), `N${i}`, 1000 + i));
  m.persons.push(person(look(50), 'Karl', 10, { household: true }));
  consolidate(m);
  assert.equal(m.persons.length, 20);
  assert.equal(m.persons[0].name, 'N3');
  assert.equal(m.persons.at(-1).name, 'Karl');
});

test('dots', () => {
  assert.deepEqual([0, 1, 2000, 2001, 8000, 8001, 10000].map(dots), [1, 1, 1, 2, 4, 5, 5]);
});
