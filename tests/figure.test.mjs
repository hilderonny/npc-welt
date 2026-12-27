import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DIRECTIONS,
  STEPS,
  directionOf,
  figureOf,
  paintFigure,
  paletteOf,
  walkStep,
} from '../app/js/render/figure.mjs';

const read = (name) => JSON.parse(readFileSync(new URL(`../app/assets/${name}`, import.meta.url)));
const { characterLayers, figureColors } = read('tiles.json');
const templates = read('tileset.json').figures;

const LOOK = { body: [0, 0], legs: [3, 5], torso: [6, 5], hair: [20, 0], hat: [28, 1] };
const front = (look) => paintFigure(templates, figureOf(look, figureColors), 'down', 0).toString();

test('every cell of the catalogue has colours and a valid figure', () => {
  for (const [layer, cells] of Object.entries(characterLayers))
    for (const cell of cells) {
      const colors = figureColors[layer][cell.join()];
      assert.ok(colors?.length > 0, `${layer} ${cell}`);
      for (const c of colors) assert.match(c, /^#[0-9a-f]{6}$/);
      const palette = paletteOf(figureOf({ ...LOOK, [layer]: cell }, figureColors));
      for (const [ch, color] of Object.entries(palette)) {
        assert.equal(color.length, 3, ch);
        assert.ok(
          color.every((v) => Number.isInteger(v) && v >= 0 && v <= 255),
          `${ch} ${color}`,
        );
      }
    }
});

test('look decides hair, beard, hat and ears', () => {
  const figure = (change) => figureOf({ ...LOOK, ...change }, figureColors);
  assert.deepEqual(figure({}), figure({}));
  assert.equal(figure({ body: [1, 3] }).green, true);
  assert.equal(figure({ body: [1, 2] }).green, false);
  const style = (column) => {
    const { hairStyle, beard } = figure({ hair: [column, 0] });
    return [hairStyle, beard];
  };
  assert.deepEqual([19, 20, 21, 22].map(style), [
    ['short', true],
    ['long', false],
    ['short', true],
    ['short', false],
  ]);
  const bare = figureOf({ body: [0, 0], legs: [3, 0], torso: [6, 0] }, figureColors);
  assert.deepEqual([bare.hairStyle, bare.beard, bare.hat], ['bald', false, null]);
  assert.deepEqual(
    [28, 29, 30, 31].map((column) => figure({ hat: [column, 0] }).hat),
    ['band', 'straw', 'pointed', 'hood'],
  );
  // The most colourful colour of the cell, not the most frequent one (light grey)
  assert.equal(figure({ hat: [28, 1] }).hatColor, '#37aaa5');
});

test('every layer that recognition compares stays visible, also under every hat', () => {
  for (const hat of [undefined, [28, 0], [29, 0], [30, 0], [31, 0]])
    for (const [layer, cells] of Object.entries(characterLayers)) {
      const byFigure = new Map();
      for (const cell of cells) {
        const look = { ...LOOK, hat, [layer]: cell };
        byFigure.set(JSON.stringify(figureOf(look, figureColors)), front(look));
      }
      assert.ok(byFigure.size > 3, layer);
      assert.equal(new Set(byFigure.values()).size, byFigure.size, `${layer}, hat ${hat}`);
    }
});

test('hair in the colour of the skin does not look bald', () => {
  const look = { ...LOOK, body: [0, 2], hair: [22, 0], hat: undefined };
  const palette = paletteOf(figureOf(look, figureColors));
  assert.ok(palette.s[0] - palette.h[0] > 40);
});

test('directions and steps are different pictures, left mirrors right', () => {
  const figure = figureOf(LOOK, figureColors);
  const pictures = DIRECTIONS.flatMap((d) =>
    [...Array(STEPS).keys()].map((s) => paintFigure(templates, figure, d, s)),
  );
  assert.equal(new Set(pictures.map(String)).size, DIRECTIONS.length * STEPS);
  const { width, height } = templates;
  const pixel = (data, x, y) => data.slice((y * width + x) * 4, (y * width + x) * 4 + 4).join();
  const right = paintFigure(templates, figure, 'right', 1);
  const left = paintFigure(templates, figure, 'left', 1);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) assert.equal(pixel(left, x, y), pixel(right, width - 1 - x, y));
});

test('viewing direction and steps from the movement', () => {
  assert.deepEqual(
    [directionOf(1, 0), directionOf(-1, 0), directionOf(0, 1), directionOf(0, -1)],
    ['right', 'left', 'down', 'up'],
  );
  assert.deepEqual([0, 0.3, 0.5, 0.8, 1].map(walkStep), [0, 1, 0, 2, 0]);
});
