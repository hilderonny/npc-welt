import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { BIOMES, CHUNK_SIZE, chunkBiome, generateChunk } from '../app/js/world/generator.mjs';
import { World } from '../app/js/world/world.mjs';

const digest = (c) => createHash('sha256').update(c.ground).update(c.objects).digest('hex');

test('same seed → exactly the same chunk', () => {
  assert.equal(digest(generateChunk(123, -2, 5)), digest(generateChunk(123, -2, 5)));
  assert.notEqual(digest(generateChunk(123, 0, 0)), digest(generateChunk(124, 0, 0)));
});

test('reference chunk is unchanged (generator change → check the intent, adjust the value)', () => {
  assert.equal(digest(generateChunk(20261204, 0, 0)), REF);
});

test('world contains several biomes', () => {
  const seen = new Set();
  for (let y = -40; y < 40; y += 4) for (let x = -40; x < 40; x += 4) seen.add(chunkBiome(7, x, y));
  assert.ok(seen.size >= 4, [...seen].join());
  for (const b of seen) assert.ok(BIOMES.includes(b));
});

test('World: tile access across chunk borders and cache limit', () => {
  const w = new World(5, { maxChunks: 2 });
  const t = w.tile(-1, CHUNK_SIZE);
  assert.equal(typeof t.ground, 'string');
  w.tile(500, 500);
  w.tile(-500, -500);
  assert.equal(w.chunks.size, 2);
  assert.deepEqual(w.tile(-1, CHUNK_SIZE), t);
  const p = w.findWalkable(0, 0);
  assert.ok(p && w.tile(p.x, p.y).ground !== 'water');
});

const REF = 'c799765ab101f0e2891aa57f09478dbb2454db8fd2f5520abd2719b08e522fdb';
