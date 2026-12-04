import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZOOM_LEVELS, createCamera, pan, visibleTiles, zoom } from '../app/js/render/camera.mjs';

test('drei Zoomstufen, Grenzen werden eingehalten', () => {
  assert.equal(ZOOM_LEVELS.length, 3);
  let c = createCamera();
  c = zoom(c, -1);
  assert.equal(c.level, 0);
  c = zoom(zoom(zoom(c, 1), 1), 1);
  assert.equal(c.level, 2);
});

test('Verschieben folgt dem Finger', () => {
  const c = pan(createCamera(10, 10, 0), 64, -32);
  assert.deepEqual([c.x, c.y], [8, 11]);
});

test('sichtbarer Bereich umfasst den Bildschirm', () => {
  const v = visibleTiles(createCamera(0, 0, 0), 320, 640);
  assert.deepEqual(v, { x0: -5, y0: -10, x1: 5, y1: 10 });
});
