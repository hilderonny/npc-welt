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
  mood: 'good',
};
const person = { personality: { sociability: 50, curiosity: 50, patience: 50, courage: 50 } };

test('jeder Sprechakt hat mindestens 4 Varianten ohne Bedingung', () => {
  for (const [act, list] of Object.entries(ACTS))
    assert.ok(list.filter((x) => !x.when).length >= 4, act);
});

test('say ersetzt alle Platzhalter, in jeder Variante', () => {
  const rng = new Rng(1);
  for (const act of Object.keys(ACTS))
    for (let i = 0; i < 60; i++) {
      for (const mood of ['good', 'bad']) {
        const text = say(act, { ...VARS, mood }, rng, person);
        assert.ok(text.length > 0);
        assert.doesNotMatch(text, /[{}]/, `${act}: ${text}`);
      }
    }
});

test('Bedingungen: Stimmung, Merkmal, Bedürfnis', () => {
  const rng = new Rng(2);
  const texts = (act, vars, p = person) =>
    new Set(Array.from({ length: 200 }, () => say(act, { ...VARS, ...vars }, rng, p)));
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

test('say ist deterministisch (gleicher Rng-Zustand → gleicher Text)', () => {
  const a = new Rng(7);
  const b = new Rng(7);
  for (const act of Object.keys(ACTS))
    assert.equal(say(act, VARS, a, person), say(act, VARS, b, person));
});
