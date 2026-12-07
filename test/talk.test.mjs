// Gespräche zwischen NPCs (Stufe 4): kleines Testfeld ohne Welt, Zustellung wie in der Simulation
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, step } from '../app/js/sim/brain.mjs';
import { deliver } from '../app/js/sim/events.mjs';
import { Simulation, liveArea } from '../app/js/sim/simulation.mjs';
import { createSave, parseSave, serializeSave } from '../app/js/core/savegame.mjs';
import { Rng } from '../app/js/core/rng.mjs';
import { World } from '../app/js/world/world.mjs';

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

// Zwei NPCs nebeneinander: Alma will reden, Bruno ruht sich lange aus
function duo({ noisyBruno = false } = {}) {
  const people = [person('npc:0:0:0', 'Alma', { sociability: 100 }), person('npc:0:0:1', 'Bruno')];
  const rngs = people.map((p, i) => new Rng(100 + i));
  const states = people.map((p, i) => initialState(p, { x: i, y: 0 }, rngs[i]));
  for (const s of states) s.needs = { thirst: 0, hunger: 0, fatigue: 0, social: 0, quiet: 0 };
  states[0].needs.social = 10000;
  states[1].goal = { action: 'rest', phase: 'act', path: [], started: 0, until: 10000 };
  const village = { x: 50, y: 50, name: 'Testdorf', buildings: [] };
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
          canEnter: () => true,
          village,
          home: { door: { x: 0, y: -1 } },
          fields: [],
          emit: (ev) => events.push({ ...ev, seq: events.length, tick }),
          peer: (id) => (frozen.has(index(id)) ? null : info(index(id))),
          nearby: () => [0, 1].filter((j) => !frozen.has(j)).map(info),
          nameOf: (id) => people[index(id)].name,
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
  return { states, run, text, frozen, spoken };
}

test('zwei NPCs führen ein Gespräch bis zum Abschied (Log beider)', () => {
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
  // Abstand zwischen eigenen Sprechakten
  for (const who of ['npc:0:0:0', 'npc:0:0:1']) {
    const ticks = d.spoken.filter((e) => e.speaker === who).map((e) => e.tick);
    for (let i = 1; i < ticks.length; i++) assert.ok(ticks[i] - ticks[i - 1] >= 6);
  }
  // Geselligkeit gesunken
  assert.ok(d.states[0].needs.social < 10000);
});

test('Zeitüberschreitung: eingefrorener Partner antwortet nicht', () => {
  const d = duo();
  d.run(2); // Alma entscheidet sich fürs Reden und grüßt
  d.frozen.add(1);
  assert.equal(d.spoken.at(-1).act, 'greet');
  d.run(30);
  assert.match(d.text(0), /Bruno antwortet nicht/);
  assert.equal(d.states[0].goal?.action === 'talk', false);
});

test('Lärm: „Wie bitte?“, undeutlich Gehörtes, Sprecher wird lauter', () => {
  const d = duo({ noisyBruno: true });
  d.run(200);
  assert.match(d.text(1), /nur undeutlich \(Lärm/);
  assert.ok(d.spoken.some((e) => e.act === 'ask_repeat' && e.speaker === 'npc:0:0:1'));
  assert.match(d.text(0), /rede lauter/);
  assert.ok(d.spoken.some((e) => e.speaker === 'npc:0:0:0' && e.volume === 3));
});

test('Spielstand mitten im Gespräch setzt exakt fort', () => {
  const world = new World(20261204);
  const v = world.nearestVillage(0, 0);
  const live = liveArea(v.x, v.y);
  const a = new Simulation(world);
  let found = false;
  for (let i = 0; i < 5000 && !found; i++) {
    a.step(live);
    found = [...a.npcs()].some(
      (n) => n.state.goal?.action === 'talk' && n.state.goal.phase === 'act',
    );
  }
  assert.ok(found, 'kein Gespräch zustande gekommen');
  const save = parseSave(serializeSave(createSave({ seed: world.seed, ...a.toSave() })));
  const b = new Simulation(new World(world.seed), { saved: save });
  for (let i = 0; i < 400; i++) {
    a.step(live);
    b.step(live);
  }
  assert.deepEqual(b.toSave(), a.toSave());
});
