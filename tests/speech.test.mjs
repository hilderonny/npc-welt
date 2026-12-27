import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, say } from '../app/js/sim/speech.mjs';
import { Rng } from '../app/js/core/rng.mjs';

const VARS = {
  name: 'Alma',
  target: 'Bruno',
  need: 'Durst',
  needKey: 'thirst',
  activity: 'auf dem Weg zum Brunnen',
  place: 'am Brunnen',
  village: 'Eichental',
  called: 'Agnes',
  direction: 'Norden',
  mood: 'good',
};
const person = { personality: { sociability: 50, curiosity: 50, patience: 50, courage: 50 } };

test('every speech act has at least 4 variants without a condition', () => {
  for (const [act, list] of Object.entries(ACTS)) {
    const free = list.filter((x) => !x.when);
    const intro = free.filter((x) => x.t.includes('{name}'));
    // Greetings need both kinds, the others are always or never an introduction
    if (act === 'greet' || act === 'greet_back') assert.ok(free.length - intro.length >= 4, act);
    if (intro.length || act === 'greet' || act === 'greet_back') assert.ok(intro.length >= 4, act);
    assert.ok(free.length >= 4, act);
  }
});

test('say replaces all placeholders in every variant', () => {
  const rng = new Rng(1);
  for (const act of Object.keys(ACTS))
    for (let i = 0; i < 60; i++) {
      for (const mood of ['good', 'bad']) {
        for (const intro of [false, true]) {
          if (!ACTS[act].some((x) => x.t.includes('{name}') === intro)) continue;
          for (const target of ['Bruno', null]) {
            // Only used when the name is known
            if (!target && act === 'greet' && !intro) continue;
            const { text, called } = say(act, { ...VARS, mood, intro, target }, rng, person);
            assert.ok(text.length > 0);
            assert.doesNotMatch(text, /[{}]|null/, `${act}: ${text}`);
            assert.equal(called, text.includes('Bruno') ? 'Bruno' : null);
            assert.equal(text.includes('Alma'), intro);
          }
        }
      }
    }
});

test('conditions: mood, trait, need', () => {
  const rng = new Rng(2);
  const texts = (act, vars, p = person) =>
    new Set(Array.from({ length: 200 }, () => say(act, { ...VARS, ...vars }, rng, p).text));
  assert.ok(!texts('farewell', { mood: 'good' }).has('Na dann.'));
  assert.ok(texts('farewell', { mood: 'bad' }).has('Na dann.'));
  const bold = { personality: { ...person.personality, courage: 90 } };
  assert.ok(!texts('greet', {}).has('Heda, Bruno! Komm mal her!'));
  assert.ok(texts('greet', {}, bold).has('Heda, Bruno! Komm mal her!'));
  const hungry = texts('tell_need', { needKey: 'hunger', need: 'Hunger' });
  assert.ok(hungry.has('Mir knurrt der Magen.'));
  assert.ok(![...hungry].some((t) => /Brunnen|Kehle/.test(t)));
  assert.throws(() => say('gibtsnicht', VARS, rng, person), /Sprechakt/);
});

test('say is deterministic (same Rng state → same text)', () => {
  const a = new Rng(7);
  const b = new Rng(7);
  for (const act of Object.keys(ACTS)) {
    const vars = { ...VARS, intro: act === 'introduce' || act === 'correct_name' };
    assert.deepEqual(say(act, vars, a, person), say(act, vars, b, person));
  }
});
