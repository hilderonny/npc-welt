// Camera: centre in tile coordinates + zoom level. Pure logic, no DOM.
import { CHUNK_SIZE } from '../world/generator.mjs';

// Screen points (CSS pixels) per tile for each zoom level
export const ZOOM_LEVELS = [
  { id: 'normal', label: 'Normal', pxPerTile: 32 },
  { id: 'chunk', label: 'Chunkübersicht', pxPerTile: 4 },
  { id: 'global', label: 'Global', pxPerTile: 32 / CHUNK_SIZE },
];

export function createCamera(x = 0, y = 0, level = 0) {
  return { x, y, level };
}

export function pxPerTile(cam) {
  return ZOOM_LEVELS[cam.level].pxPerTile;
}

// Pan by screen pixels (finger moves right → world moves right)
export function pan(cam, dxPx, dyPx) {
  const s = pxPerTile(cam);
  return { ...cam, x: cam.x - dxPx / s, y: cam.y - dyPx / s };
}

// +1 = further away, −1 = closer; the centre stays
export function zoom(cam, step) {
  const level = Math.min(ZOOM_LEVELS.length - 1, Math.max(0, cam.level + step));
  return { ...cam, level };
}

// Visible area in tiles (integers, including the border)
export function visibleTiles(cam, widthPx, heightPx) {
  const s = pxPerTile(cam);
  const halfW = widthPx / 2 / s;
  const halfH = heightPx / 2 / s;
  return {
    x0: Math.floor(cam.x - halfW),
    y0: Math.floor(cam.y - halfH),
    x1: Math.ceil(cam.x + halfW),
    y1: Math.ceil(cam.y + halfH),
  };
}

// Screen position of a tile coordinate
export function toScreen(cam, x, y, widthPx, heightPx) {
  const s = pxPerTile(cam);
  return { x: (x - cam.x) * s + widthPx / 2, y: (y - cam.y) * s + heightPx / 2 };
}

// Tile coordinate of a screen point (inverse of toScreen)
export function toWorld(cam, sx, sy, widthPx, heightPx) {
  const s = pxPerTile(cam);
  return { x: (sx - widthPx / 2) / s + cam.x, y: (sy - heightPx / 2) / s + cam.y };
}

// Offset (tiles) from a followed figure to the camera, so that the figure stands in the middle of the
// area the detail view leaves free: left of a panel in full height, else the upper half of the screen.
// Whole sprite pixels (1/16 tile), otherwise the figure would tremble against the ground.
export function freeCentreShift(cam, heightPx, panel) {
  if (!panel) return { x: 0, y: 0 };
  const s = pxPerTile(cam);
  const whole = (tiles) => Math.round(tiles * 16) / 16;
  return panel.offsetHeight > heightPx * 0.75
    ? { x: whole(panel.offsetWidth / 2 / s), y: 0 }
    : { x: 0, y: whole(heightPx / 4 / s) };
}

// Figure under a world point (a figure covers [x, x+1) × [y, y+1), with some slack for fingers;
// rise = tiles it reaches further up). If there are several: a direct hit counts more than the
// slack, then the one drawn in front, then the nearest centre
export function pickFigure(figures, wx, wy, slack = 0.25) {
  const hits = [];
  for (const f of figures) {
    const top = f.y - (f.rise ?? 0);
    const within = (s) => wx >= f.x - s && wx < f.x + 1 + s && wy >= top - s && wy < f.y + 1 + s;
    if (!within(slack)) continue;
    const d = (f.x + 0.5 - wx) ** 2 + ((top + f.y + 1) / 2 - wy) ** 2;
    hits.push({ f, d, front: within(0) ? f.y : -Infinity });
  }
  hits.sort((a, b) => (a.front === b.front ? a.d - b.d : b.front - a.front));
  return hits[0]?.f ?? null;
}
