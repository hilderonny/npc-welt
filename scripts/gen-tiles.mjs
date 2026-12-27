// Generates app/assets/tileset.png and tileset.json from the drawing code in scripts/tiles/.
// After changes there: npm run tiles (part of npm run fix; a test compares the files).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildingTiles } from './tiles/buildings.mjs';
import { overviewColors } from './tiles/colors.mjs';
import { effectTiles } from './tiles/effects.mjs';
import { FIGURES } from './tiles/figures.mjs';
import { groundTiles } from './tiles/ground.mjs';
import { mapTiles } from './tiles/map.mjs';
import { natureTiles } from './tiles/nature.mjs';
import { encodePng } from './tiles/png.mjs';
import { PALETTE, TILE, TileSheet } from './tiles/sheet.mjs';

export const TILESET = new URL('../app/assets/', import.meta.url);

export function buildTileset() {
  const sheet = new TileSheet();
  const def = sheet.def.bind(sheet);
  for (const paint of [groundTiles, natureTiles, buildingTiles, effectTiles, mapTiles]) paint(def);
  const line = ([name, value]) => `    ${JSON.stringify(name)}: ${JSON.stringify(value)}`;
  const block = (o) => `{\n${Object.entries(o).map(line).join(',\n')}\n  }`;
  return {
    png: encodePng(sheet.image(), PALETTE),
    json: `{\n  "tileSize": ${TILE},\n  "tiles": ${block(sheet.tiles)},\n  "colors": ${block(overviewColors())},\n  "figures": ${block(FIGURES)}\n}\n`,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { png, json } = buildTileset();
  writeFileSync(new URL('tileset.png', TILESET), png);
  writeFileSync(new URL('tileset.json', TILESET), json);
  console.log('app/assets/tileset.png and tileset.json written');
}
