import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TILESET, buildTileset } from '../scripts/gen-tiles.mjs';
import { decodePng } from '../scripts/tiles/png.mjs';
import { tileOf } from '../app/js/render/scene.mjs';
import { GROUND, OBJECTS, WALL_STYLES } from '../app/js/world/tiles.mjs';

const png = readFileSync(new URL('tileset.png', TILESET));
const json = readFileSync(new URL('tileset.json', TILESET), 'utf8');
const { tileSize, tiles, colors } = JSON.parse(json);
const image = decodePng(png);

test('committed tile set equals the generator output (otherwise: npm run tiles)', () => {
  const built = buildTileset();
  assert.equal(json, built.json);
  assert.deepEqual(image, decodePng(built.png));
});

test('every ground and object id has a tile and a colour', () => {
  for (const name of GROUND) {
    if (name === 'grass') assert.ok(tiles.grass0);
    else
      for (const c of ['full', 'inner', 'hor', 'ver', 'outer'])
        assert.ok(tiles[`${name}_${c}`], `${name}_${c}`);
  }
  for (const id of OBJECTS.slice(1)) {
    const tile = tileOf(id);
    if (tile) assert.ok(tiles[tile], tile);
    // Parts of buildings: drawn from the building list
    else assert.match(id, /^(roof|wall|well)_|^sign$/);
  }
  for (const w of WALL_STYLES) assert.ok(tiles[`wall_${w}_0c`], w);
  for (const name of [...GROUND, ...OBJECTS.slice(1)]) assert.match(colors[name], /^#[0-9a-f]{6}$/);
});

test('plants for M13 are prepared', () => {
  const stages = ['crop_a', 'crop_b'].flatMap((c) =>
    ['bare', 'sprout', 'ripe'].map((s) => `${c}_${s}`),
  );
  const wild = ['bush_red', 'bush_blue', 'bush_empty', 'herb_violet', 'herb_white'];
  for (const name of [...stages, ...wild]) assert.ok(tiles[name], name);
});

test('no tile is stored twice, the sheet has the right size', () => {
  const columns = image.width / tileSize;
  const pixels = (col, row) => {
    const lines = [];
    for (let y = row * tileSize; y < (row + 1) * tileSize; y++) {
      const from = y * (image.width + 1) + 1 + col * tileSize; // + 1: filter byte of each line
      lines.push(image.rows.subarray(from, from + tileSize).toString('hex'));
    }
    return lines.join();
  };
  const used = new Set();
  for (const [name, t] of Object.entries(tiles))
    for (const cells of t.frames) {
      assert.equal(cells.length, t.w * t.h, name);
      for (const cell of cells) if (cell) used.add(cell.join());
    }
  const seen = new Set([...used].map((c) => pixels(...c.split(',').map(Number))));
  assert.equal(seen.size, used.size);
  assert.equal(image.height, Math.ceil(used.size / columns) * tileSize);
  // The well: 9 fixed tiles, 3 water tiles in 4 frames
  assert.equal(new Set(tiles.well.frames.flat().map(String)).size, 9 + 3 * 4);
});
