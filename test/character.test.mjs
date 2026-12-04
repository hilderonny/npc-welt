import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appearanceFromSeed } from '../app/js/world/character.mjs';

const tiles = JSON.parse(readFileSync(new URL('../app/assets/tiles.json', import.meta.url)));

test('Aussehen ist deterministisch und nutzt nur Zellen aus dem Katalog', () => {
  for (let seed = 0; seed < 50; seed++) {
    const look = appearanceFromSeed(seed, tiles.characterLayers);
    assert.deepEqual(look, appearanceFromSeed(seed, tiles.characterLayers));
    assert.ok(look.body && look.legs && look.torso);
    for (const [layer, cell] of Object.entries(look)) {
      assert.ok(tiles.characterLayers[layer].some(([c, r]) => c === cell[0] && r === cell[1]));
    }
  }
});
