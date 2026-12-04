import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { BIOMES, CHUNK_SIZE, chunkBiome, generateChunk } from '../app/js/world/generator.mjs';
import { World } from '../app/js/world/world.mjs';

const digest = (c) => createHash('sha256').update(c.ground).update(c.objects).digest('hex');

test('gleicher Startwert → exakt gleicher Chunk', () => {
  assert.equal(digest(generateChunk(123, -2, 5)), digest(generateChunk(123, -2, 5)));
  assert.notEqual(digest(generateChunk(123, 0, 0)), digest(generateChunk(124, 0, 0)));
});

test('Referenz-Chunk ist unverändert (Generator-Änderung → Absicht prüfen, Wert anpassen)', () => {
  assert.equal(digest(generateChunk(20261204, 0, 0)), REF);
});

test('Welt enthält mehrere Biome', () => {
  const seen = new Set();
  for (let y = -40; y < 40; y += 4) for (let x = -40; x < 40; x += 4) seen.add(chunkBiome(7, x, y));
  assert.ok(seen.size >= 4, [...seen].join());
  for (const b of seen) assert.ok(BIOMES.includes(b));
});

test('World: Kachelzugriff über Chunkgrenzen und Cache-Grenze', () => {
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
