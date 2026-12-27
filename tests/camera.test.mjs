import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ZOOM_LEVELS,
  createCamera,
  freeCentreShift,
  pan,
  pxPerTile,
  visibleTiles,
  zoom,
} from '../app/js/render/camera.mjs';

test('three zoom levels, bounds are respected', () => {
  assert.equal(ZOOM_LEVELS.length, 3);
  let c = createCamera();
  c = zoom(c, -1);
  assert.equal(c.level, 0);
  c = zoom(zoom(zoom(c, 1), 1), 1);
  assert.equal(c.level, 2);
});

test('global level: a chunk is a map tile of 32 CSS pixels', () => {
  assert.equal(pxPerTile(createCamera(0, 0, 2)) * 64, 32);
});

test('panning follows the finger', () => {
  const c = pan(createCamera(10, 10, 0), 64, -32);
  assert.deepEqual([c.x, c.y], [8, 11]);
});

test('visible area covers the screen', () => {
  const v = visibleTiles(createCamera(0, 0, 0), 320, 640);
  assert.deepEqual(v, { x0: -5, y0: -10, x1: 5, y1: 10 });
});

test('screen point → tile, and tapping a figure', async () => {
  const { toScreen, toWorld, pickFigure } = await import('../app/js/render/camera.mjs');
  const cam = createCamera(10.5, -4, 0);
  const p = toScreen(cam, 12, 3, 390, 844);
  const w = toWorld(cam, p.x, p.y, 390, 844);
  assert.ok(Math.abs(w.x - 12) < 1e-9 && Math.abs(w.y - 3) < 1e-9);
  const figures = [
    { id: 'a', x: 5, y: 5 },
    { id: 'b', x: 5.8, y: 5 },
  ];
  assert.equal(pickFigure(figures, 5.3, 5.5).id, 'a');
  assert.equal(pickFigure(figures, 6.6, 5.5).id, 'b');
  assert.equal(pickFigure(figures, 9, 9), null);
  // A signpost reaches half a tile into the tile above
  assert.equal(pickFigure([{ id: 's', x: 5, y: 5 }], 5.5, 4.4), null);
  assert.equal(pickFigure([{ id: 's', x: 5, y: 5, rise: 0.5 }], 5.5, 4.4).id, 's');
  // The head of a figure reaches into the tile above, also if somebody stands there
  const column = [
    { id: 'behind', x: 5, y: 4, rise: 0.5 },
    { id: 'front', x: 5, y: 5, rise: 0.5 },
  ];
  assert.equal(pickFigure(column, 5.5, 4.8).id, 'front');
  assert.equal(pickFigure(column, 5.5, 4.55).id, 'front');
  assert.equal(pickFigure(column, 5.5, 4.4).id, 'behind');
});

test('followed figure stands in the middle of the area the detail view leaves free', () => {
  const cam = createCamera();
  assert.deepEqual(freeCentreShift(cam, 800, null), { x: 0, y: 0 });
  const below = { offsetWidth: 382, offsetHeight: 400 };
  assert.deepEqual(freeCentreShift(cam, 800, below), { x: 0, y: 6.25 });
  const right = { offsetWidth: 480, offsetHeight: 792 };
  assert.deepEqual(freeCentreShift(cam, 800, right), { x: 7.5, y: 0 });
  // Whole sprite pixels, so that the figure does not tremble against the ground
  assert.equal((freeCentreShift(cam, 777, below).y * 16) % 1, 0);
});
