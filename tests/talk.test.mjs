// Conversations between NPCs (M4): small test field without a world, delivery as in the simulation
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, step } from '../app/js/sim/brain.mjs';
import { initialMemory, recognise } from '../app/js/sim/memory.mjs';
import { speechTicks } from '../app/js/sim/speech.mjs';
import { deliver } from '../app/js/sim/events.mjs';
import { Food } from '../app/js/sim/food.mjs';
import { Simulation, liveArea } from '../app/js/sim/simulation.mjs';
import { createSave, parseSave, serializeSave } from '../app/js/core/savegame.mjs';
import { Rng } from '../app/js/core/rng.mjs';
import { World } from '../app/js/world/world.mjs';
import { characterLayers } from './layers.mjs';

const person = (id, name, traits = {}) => ({
  id,
  village: 'village:0:0',
  name,
  lookSeed: 1,
  personality: { sociability: 50, curiosity: 0, patience: 50, courage: 50, ...traits },
  skills: {},
  rates: { thirst: 1, hunger: 1, fatigue: 1 },
  home: 'house:0:0:0',
});

const LOOKS = [
  { body: [0, 0], hair: [19, 0], legs: [3, 0] },
  { body: [1, 1], torso: [6, 0] },
];
const entry = (look, name, o = {}) => ({
  look,
  name,
  household: false,
  place: 'village:0:0',
  seen: 0,
  strength: 8000,
  from: 'self',
  ...o,
});

// Two NPCs side by side: Alma wants to talk, Bruno rests for a long time.
// known: persons in the long-term memory of Alma and Bruno (default: they know each other)
// plants: object per tile 'x,y'
function duo({ noisyBruno = false, known, seed = 0, plants = {} } = {}) {
  const food = new Food({ tile: (x, y) => ({ object: plants[`${x},${y}`] ?? null }) });
  const people = [person('npc:0:0:0', 'Alma', { sociability: 100 }), person('npc:0:0:1', 'Bruno')];
  const rngs = people.map((p, i) => new Rng(100 + i + 10 * seed));
  const states = people.map((p, i) => initialState(p, { x: i, y: 0 }, rngs[i]));
  for (const s of states) s.needs = { thirst: 0, hunger: 0, fatigue: 0, social: 0, quiet: 0 };
  const persons = known ?? [[entry(LOOKS[1], 'Bruno')], [entry(LOOKS[0], 'Alma')]];
  states.forEach((s, i) => {
    s.memory = initialMemory({ tick: 0, home: people[i].home, housemates: [], places: [] });
    s.memory.persons = persons[i];
  });
  states[0].needs.social = 10000;
  states[1].goal = { action: 'rest', phase: 'act', path: [], started: 0, until: 10000 };
  const village = { id: 'village:0:0', x: 50, y: 50, name: 'Testdorf', buildings: [] };
  const frozen = new Set();
  const spoken = [];
  const info = (i) => {
    const s = states[i];
    const g = s.goal;
    const talking = g && (g.action === 'talk' || g.action === 'reply');
    return {
      id: people[i].id,
      name: people[i].name,
      x: s.x,
      y: s.y,
      inside: s.inside,
      home: people[i].home,
      asleep: false,
      talkingWith: talking ? g.partner : null,
      partner: talking ? g.partner : null,
    };
  };
  const index = (id) => people.findIndex((p) => p.id === id);
  let tick = 0;
  const run = (n) => {
    for (let k = 0; k < n; k++) {
      tick++;
      const events = [];
      for (let i = 0; i < 2; i++) {
        if (frozen.has(i)) continue;
        step(people[i], states[i], {
          tick,
          rng: rngs[i],
          isFree: () => true,
          isClear: () => true,
          canEnter: () => true,
          village,
          home: { door: { x: 0, y: -1 } },
          food,
          emit: (ev) => events.push({ ...ev, seq: events.length, tick }),
          peer: (id) => (frozen.has(index(id)) ? null : info(index(id))),
          nearby: () => [0, 1].filter((j) => !frozen.has(j)).map(info),
          lookOf: (id) => LOOKS[index(id)],
          placeOf: () => 'village:0:0',
        });
      }
      if (noisyBruno) states[1].noise = 10000;
      const listeners = [0, 1]
        .filter((i) => !frozen.has(i))
        .map((i) => ({ ...info(i), state: states[i] }));
      deliver(events, listeners, { isFree: () => true, rngOf: (id) => rngs[index(id)] });
      spoken.push(...events);
    }
  };
  const text = (i) => states[i].log.map((l) => l.text).join('\n');
  return { states, run, text, frozen, spoken, food };
}

test('two NPCs hold a conversation until the farewell (log of both)', () => {
  const d = duo();
  d.run(120);
  const [alma, bruno] = [d.text(0), d.text(1)];
  assert.match(alma, /Möchte mit Bruno reden/);
  assert.match(alma, /Sage zu Bruno: „/);
  assert.match(alma, /Höre Bruno: „/);
  assert.match(alma, /Gespräch mit Bruno beendet/);
  assert.match(bruno, /Ausruhen unterbrochen: Alma spricht mich an/);
  assert.match(bruno, /Sage zu Alma: „/);
  assert.match(bruno, /Gespräch mit Alma beendet/);
  const acts = d.spoken.map((e) => e.act);
  assert.equal(acts[0], 'greet');
  assert.equal(acts[1], 'greet_back');
  assert.ok(acts.filter((a) => a === 'farewell').length >= 2);
  // Gap between own speech acts
  for (const who of ['npc:0:0:0', 'npc:0:0:1']) {
    const ticks = d.spoken.filter((e) => e.speaker === who).map((e) => e.tick);
    for (let i = 1; i < ticks.length; i++) assert.ok(ticks[i] - ticks[i - 1] >= 6);
  }
  // Need for company went down
  assert.ok(d.states[0].needs.social < 10000);
});

test('an answer waits until the sentence is said and read, also the farewell', () => {
  for (let seed = 0; seed < 8; seed++) {
    const d = duo({ seed });
    while (d.spoken.filter((e) => e.act === 'farewell').length < 2) d.run(1);
    for (let i = 1; i < d.spoken.length; i++) {
      const [a, b] = [d.spoken[i - 1], d.spoken[i]];
      assert.notEqual(a.speaker, b.speaker);
      const pause = b.tick - a.tick - speechTicks(a.text);
      assert.ok(pause >= 3 && pause <= 5, `pause ${pause}`);
    }
    // Both stand still until the last sentence is said
    const at = d.states.map((s) => [s.x, s.y]);
    d.run(speechTicks(d.spoken.at(-1).text));
    assert.deepEqual(
      d.states.map((s) => [s.x, s.y]),
      at,
    );
  }
});

test('timeout: a frozen partner does not answer', () => {
  const d = duo();
  d.run(2); // Alma decides to talk and greets
  d.frozen.add(1);
  assert.equal(d.spoken.at(-1).act, 'greet');
  d.run(30);
  assert.match(d.text(0), /Bruno antwortet nicht/);
  assert.equal(d.states[0].goal?.action === 'talk', false);
});

test('noise: „Wie bitte?“, unclear speech, speaker gets louder', () => {
  const d = duo({ noisyBruno: true });
  d.run(200);
  assert.match(d.text(1), /nur undeutlich \(Lärm/);
  assert.ok(d.spoken.some((e) => e.act === 'ask_repeat' && e.speaker === 'npc:0:0:1'));
  assert.match(d.text(0), /rede lauter/);
  assert.ok(d.spoken.some((e) => e.speaker === 'npc:0:0:0' && e.volume === 3));
});

test('a save in the middle of a conversation resumes exactly', () => {
  const world = new World(20261204);
  const v = world.nearestVillage(0, 0);
  const live = liveArea(v.x, v.y);
  const a = new Simulation(world, { characterLayers });
  let found = false;
  for (let i = 0; i < 5000 && !found; i++) {
    a.step(live);
    found = [...a.npcs()].some(
      (n) => n.state.goal?.action === 'talk' && n.state.goal.phase === 'act',
    );
  }
  assert.ok(found, 'no conversation took place');
  const save = parseSave(serializeSave(createSave({ seed: world.seed, ...a.toSave() })));
  const b = new Simulation(new World(world.seed), { saved: save, characterLayers });
  for (let i = 0; i < 400; i++) {
    a.step(live);
    b.step(live);
  }
  assert.deepEqual(b.toSave(), a.toSave());
});

const nameIn = (d, i, look) => recognise(d.states[i].memory, look)?.name ?? null;
const acts = (d) => d.spoken.map((e) => `${e.name[0]}:${e.act}`);

test('strangers introduce themselves and know the names afterwards', () => {
  const d = duo({ known: [[], []] });
  d.run(120);
  assert.deepEqual(acts(d).slice(0, 2), ['A:greet', 'B:greet_back']);
  assert.ok(d.spoken[0].intro && d.spoken[1].intro);
  assert.ok(!acts(d).some((a) => a.endsWith(':introduce')));
  assert.match(d.text(0), /Möchte mit jemand Unbekanntem reden/);
  assert.match(d.text(1), /Höre jemand Unbekanntes: „.*Alma/);
  assert.match(d.text(1), /Merke mir den Namen Alma\./);
  assert.equal(nameIn(d, 0, LOOKS[1]), 'Bruno');
  assert.equal(nameIn(d, 1, LOOKS[0]), 'Alma');
  for (const s of d.states) {
    assert.equal(s.memory.short.filter((e) => e.kind === 'named').length, 1);
    const [talk] = s.memory.short.filter((e) => e.kind === 'talked');
    assert.equal(talk.n, 1); // both farewells are one conversation
  }
});

test('one-sided acquaintance: the initiator introduces itself afterwards', () => {
  const d = duo({ known: [[entry(LOOKS[1], 'Bruno')], []] });
  d.run(120);
  assert.deepEqual(acts(d).slice(0, 4), [
    'A:greet',
    'B:greet_back',
    'A:introduce',
    'B:introduce_reply',
  ]);
  assert.equal(d.spoken[0].called, 'Bruno');
  assert.equal(nameIn(d, 1, LOOKS[0]), 'Alma');
  assert.match(acts(d)[4], /^A:(ask_activity|smalltalk|tell_need)$/);
});

test('a missed introduction leaves the name unknown', () => {
  const d = duo({ known: [[], []] });
  d.run(1);
  while (!d.spoken.length) d.run(1);
  d.states[1].heard[0].understood = false;
  d.run(5);
  assert.match(d.text(1), /Höre jemand Unbekanntes nur undeutlich/);
  assert.equal(nameIn(d, 1, LOOKS[0]), null);
  // The repetition is an introduction again
  d.run(40);
  assert.equal(d.spoken.filter((e) => e.act === 'greet' && e.intro).length, 2);
  assert.equal(nameIn(d, 1, LOOKS[0]), 'Alma');
});

test('a wrong name after a mix-up is corrected', () => {
  // Agnes looks similar to Bruno (only the torso differs) and is almost forgotten
  const agnes = { body: [1, 1], torso: [6, 1] };
  const d = duo({
    known: [[entry(agnes, 'Agnes', { strength: 1500 })], [entry(LOOKS[0], 'Alma')]],
  });
  d.run(120);
  assert.equal(d.spoken[0].called, 'Agnes');
  assert.equal(d.spoken[1].act, 'correct_name');
  assert.match(d.spoken[1].text, /Bruno/);
  assert.equal(nameIn(d, 0, LOOKS[1]), 'Bruno');
  assert.ok(
    d.spoken
      .filter((e) => e.speaker === 'npc:0:0:0')
      .slice(1)
      .every((e) => e.called !== 'Agnes'),
  );
  assert.ok(acts(d).filter((a) => a.endsWith('farewell')).length >= 2);
});

test('the initiator corrects a wrong name in the answer', () => {
  const agnes = { body: [0, 0], hair: [19, 0], legs: [3, 1] };
  let corrected = 0;
  for (let k = 0; k < 8; k++) {
    const d = duo({
      seed: k,
      known: [[entry(LOOKS[1], 'Bruno')], [entry(agnes, 'Agnes', { strength: 1500 })]],
    });
    d.run(120);
    if (d.spoken[1].called !== 'Agnes') continue; // variant without a name
    corrected++;
    assert.deepEqual(acts(d).slice(2, 4), ['A:correct_name', 'B:introduce_reply']);
    assert.equal(nameIn(d, 1, LOOKS[0]), 'Alma');
  }
  assert.ok(corrected > 0);
});

test('mutual greeting of strangers: both learn the name, the conversation goes on', () => {
  const d = duo({ known: [[], []] });
  d.run(1);
  const { goal } = d.states[0];
  assert.equal(goal.action, 'talk');
  d.states[1].goal = { ...structuredClone(goal), partner: 'npc:0:0:0' };
  d.run(120);
  assert.deepEqual(acts(d).slice(0, 2).sort(), ['A:greet', 'B:greet']);
  assert.equal(nameIn(d, 0, LOOKS[1]), 'Bruno');
  assert.equal(nameIn(d, 1, LOOKS[0]), 'Alma');
  assert.ok(acts(d).filter((a) => a.endsWith('farewell')).length >= 2);
});

// Alma is hungry and knows nothing; Bruno remembers `places`
function hungryDuo({ places = [], seed = 0, plants = { '-20,0': 'bush_red' } } = {}) {
  const d = duo({ seed, plants });
  d.states[0].needs = { thirst: 0, hunger: 8000, fatigue: 0, social: 0, quiet: 0 };
  d.states[1].memory.places = places.map((place) => ({
    place,
    seen: 0,
    strength: 5000,
    from: 'self',
  }));
  return d;
}

test('whoever searches food asks; the answer names a place, the asker remembers it and goes', () => {
  for (let seed = 0; seed < 6; seed++) {
    const d = hungryDuo({ places: ['bush:-3:0'], seed });
    d.run(1);
    while (!d.spoken.some((e) => e.act === 'farewell') && d.spoken.length < 20) d.run(1);
    if (d.spoken[0].speaker !== 'npc:0:0:0') continue;
    assert.match(d.text(0), /Weiß nicht, wo es Essen gibt, suche\.\nFrage Bruno nach Essen\./);
    assert.deepEqual(acts(d).slice(0, 5), [
      'A:greet',
      'B:greet_back',
      'A:tell_need',
      'B:tell_food',
      'A:farewell',
    ]);
    const answer = d.spoken[3];
    assert.equal(answer.place, 'bush:-3:0');
    assert.match(answer.text, /Westen/); // seen from the speaker
    const [told] = d.states[0].memory.short.filter((e) => e.kind === 'told');
    assert.equal(told.place, 'bush:-3:0');
    assert.deepEqual(told.from, { look: LOOKS[1], name: 'Bruno' });
    for (let k = 0; k < 300 && !/Esse Beeren/.test(d.text(0)); k++) d.run(1);
    assert.match(d.text(0), /Esse Beeren\. Hunger 5\d %\./);
    return;
  }
  assert.fail('Alma never searched');
});

test('a food place that disappeared between save and load is not told', () => {
  const d = hungryDuo({ places: ['bush:-3:0'] });
  while (d.states[1].goal?.respond !== 'tell_food') d.run(1);
  d.food.area = () => null;
  d.run(60);
  assert.ok(d.spoken.some((e) => e.act === 'comment_need'));
  assert.ok(!d.spoken.some((e) => e.act === 'tell_food'));
});

test('nobody knows food: no help, nothing is invented, not asked again at once', () => {
  const d = hungryDuo({ plants: {} });
  d.run(150);
  assert.ok(d.spoken.some((e) => e.act === 'comment_need'));
  assert.ok(!d.spoken.some((e) => e.act === 'tell_food'));
  assert.ok(!d.states[0].memory.short.some((e) => e.kind === 'told'));
  assert.equal(d.text(0).match(/Frage Bruno nach Essen/g).length, 1);
});
