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

test('Bildschirmpunkt → Kachel und Figur antippen', async () => {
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
});
