// Dialogue bar: which sentence is shown
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentLine } from '../app/js/sim/dialog.mjs';
import { speechTicks } from '../app/js/sim/speech.mjs';

const TEXT = 'x'.repeat(28); // 8 ticks
const ev = (tick, speaker, target, seq = 0) => ({ tick, seq, speaker, target, text: TEXT });
const all = () => true;

// Shown speakers for the ticks 0..until
function play(events, until, visible = all) {
  const names = [];
  let shown = null;
  for (let t = 0; t <= until; t++) {
    const recent = events.filter((e) => e.tick <= t);
    shown = currentLine(shown, recent, t, (id) => visible(id, t));
    names.push(shown?.ev.speaker ?? '-');
  }
  return names.join('');
}

test('speaking time follows the length of the text', () => {
  assert.equal(speechTicks(TEXT), 8);
  assert.equal(speechTicks('Stimmt.'), 2);
});

test('the bar stays with one conversation and then changes to another', () => {
  const events = [ev(0, 'a', 'b'), ev(2, 'c', 'd'), ev(12, 'b', 'a'), ev(20, 'd', 'c')];
  assert.equal(play(events, 45), 'a'.repeat(12) + 'b'.repeat(16) + 'd'.repeat(16) + '--');
});

test('sentences of one conversation at the same time are shown one after the other', () => {
  assert.equal(play([ev(0, 'a', 'b', 0), ev(0, 'b', 'a', 1)], 24), 'b'.repeat(16) + '-'.repeat(9));
});

test('a speaker out of sight disappears at once, without an older sentence', () => {
  const events = [ev(0, 'a', 'b'), ev(9, 'b', 'a')];
  const visible = (id, t) => id !== 'b' || t < 11;
  assert.equal(play(events, 12, visible), 'a'.repeat(9) + 'bb--');
});
